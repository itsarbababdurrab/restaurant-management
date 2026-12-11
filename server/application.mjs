import {access,hashPassword,roles,verifyPassword} from './access.mjs';
import {audit,bill,dateKey,integer,makeOrder,need,currentVisit,seed,settingsAction,staffOrderAction,text,uuid} from './domain.mjs';

const key='restaurant';
const allowed={
 waiter:['seat','clean','empty-close','staff-order','approve','reject','advance'],
 kitchen:['advance'],
 cashier:['staff-order','advance','pay','expense','cash-close'],
 manager:['seat','clean','empty-close','staff-order','approve','reject','advance','cancel','pay','assign','expense','table','menu','stock','shift','employee'],
 rider:['delivery-step'],
 admin:['seat','clean','empty-close','staff-order','approve','reject','advance','cancel','pay','assign','expense','table','menu','stock','shift','employee'],
 owner:[]
};
const financeActions=['refund','expense-review','handover','cash-review'];
const reply=(data,status=200,cookie)=>Response.json(data,{status,headers:{'Cache-Control':'no-store',...(cookie?{'Set-Cookie':cookie}:{})}});
const permissions=actor=>({finance:actor.role==='admin'||(actor.role==='manager'&&actor.finance===true),
 payroll:actor.role==='admin'||(actor.role==='manager'&&actor.payroll===true)});
const cleanEmail=value=>text(value,254).toLowerCase();
const orderSettings=new Set(['table','menu','stock','shift','clock','expense','expense-review','payroll','cash-close','cash-review']);
const capabilities=actor=>({role:actor.role,name:actor.name,id:actor.id,...permissions(actor)});

async function load(store,env){
 const stored=await store.get(key);
 if(stored)return stored;
 const created={state:seed(env.RESTAURANT_SAMPLE_DATA==='1'),revision:0};
 if(await store.create(key,created))return created;
 const result=await store.get(key);
 if(!result)throw new Error('Could not initialize restaurant data.');
 return result;
}
function staffAccount(auth,req,state){
 const session=auth.read(req,'staff');
 const account=session?.id===auth.bootstrap.id?auth.bootstrap:state.employees.find(person=>person.id===session?.id);
 return account?.active&&account.version===session?.version?account:null;
}
function editEmployee(s,a,actor,auth,passwordHash){
 const existing=s.employees.find(employee=>employee.id===a.id);
 const name=text(a.name,80),email=cleanEmail(a.email);
 const isAdmin=actor.role==='admin';
 const staffRoles=['waiter','kitchen','cashier','rider'];
 need(!a.id||existing,'Employee not found.');
 need(isAdmin||((!existing||staffRoles.includes(existing.role))&&staffRoles.includes(a.role)),'Only Super Admin can manage owner or manager accounts.');
 need(name&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)&&roles.includes(a.role),'Enter a name, email, and employee role.');
 need(email!==auth.bootstrap.email&&!s.employees.some(person=>person.email===email&&person.id!==existing?.id),'This email is already registered.');
 need(existing||passwordHash,'Set an initial password.');
 const data={name,email,role:a.role,active:a.active===true};
 if(isAdmin)Object.assign(data,{finance:a.role==='manager'&&a.finance===true,payroll:a.role==='manager'&&a.payroll===true});
 if(permissions(actor).payroll&&a.salary!==undefined){
  need(integer(a.salary,0),'Enter a valid monthly salary.');
  data.salary=a.salary;
 }
 if(existing){
  if(passwordHash||['email','role','active','finance','payroll'].some(field=>Object.hasOwn(data,field)&&existing[field]!==data[field]))existing.version+=1;
  Object.assign(existing,data,passwordHash?{passwordHash}:{});
 }else{
  s.employees.push({id:uuid(),version:1,salary:0,finance:false,payroll:false,...data,passwordHash});
 }
 return name;
}
function canAct(actor,type){
 if(type==='clock')return true;
 const grants=permissions(actor);
 if(financeActions.includes(type))return grants.finance;
 if(type==='payroll')return grants.payroll;
 return allowed[actor.role]?.includes(type)??false;
}
const orderPublic=order=>({
 id:order.id,number:order.number,stage:order.stage,at:order.at,lines:order.lines,
 channel:order.channel,visit:order.visit,riderName:order.riderName,approvedBy:order.approvedBy
});
function guestView(s,table,device){
 const tableState=s.tables.find(row=>row.number===table);
 if(!tableState)return null;
 const visit=currentVisit(s,table);
 return {table,status:tableState.status,visit:visit?.id??null,approved:visit?.devices.includes(device)??false,
  menu:s.menu.filter(item=>item.on).map(({stock,...item})=>({...item,available:stock>0})),
  orders:!visit||!device?[]:s.orders.filter(order=>order.visit===visit.id&&order.device===device).map(orderPublic)};
}
function workView(s,actor){
 const user=capabilities(actor),role=actor.role;
 const elevated=['admin','manager','owner'].includes(role);
 const staffDirectory=['admin','manager'].includes(role);
 const view={user,today:dateKey(),tables:[],visits:[],menu:[],orders:[],bills:{},
  attendance:s.attendance.filter(row=>row.employee===actor.id).slice(0,10),
  shifts:s.shifts.filter(row=>row.employee===actor.id).slice(0,15)};
 if(role!=='rider'){
  view.tables=s.tables;
  view.visits=s.visits.slice(0,120).map(({devices,...visit})=>visit);
 }
 if(elevated||['waiter','cashier'].includes(role))view.menu=s.menu;
 const orders=s.orders.filter(order=>{
  if(role==='rider')return order.rider===actor.id;
  if(role==='waiter')return order.channel==='table';
  if(role==='kitchen')return !['pending','rejected'].includes(order.stage);
  if(role==='cashier')return !['pending','rejected'].includes(order.stage);
  return true;
 }).filter(order=>['admin','manager','owner'].includes(role)||['ready','accepted','preparing','picked-up','pending'].includes(order.stage)||s.visits.some(visit=>!visit.closed&&visit.id===order.visit)||order.at.slice(0,10)>=new Date(Date.now()-3*864e5).toISOString().slice(0,10));
 view.orders=orders.map(order=>{
  const base=orderPublic(order);
  if(elevated||['cashier','rider'].includes(role)){
   Object.assign(base,{rider:order.rider,customer:order.customer,phone:order.phone,address:order.address,collection:order.collection,settled:order.settled});
  }
  return base;
 });
 if(elevated||['cashier','rider'].includes(role)){
  for(const subject of new Set(orders.map(order=>order.visit??order.id))){
   const account=bill(s,subject);
   view.bills[subject]=role==='rider'?{due:account.due}:{total:account.total,paid:account.paid,due:account.due};
  }
 }
 if(staffDirectory){
  view.employees=s.employees.map(({id,name,email,role,active,salary,finance,payroll})=>({id,name,email,role,active,...(user.payroll?{salary}:{}),...(actor.role==='admin'?{finance,payroll}:{})}));
  view.attendance=s.attendance.slice(0,100);view.shifts=s.shifts.slice(0,100);view.stockLog=s.stockLog.slice(0,100);
 }
 if(user.payroll)view.payroll=s.payroll;
 if(role==='cashier')view.reconciliations=(s.reconciliations??[]).filter(row=>row.cashier===actor.id);
 if(elevated){
  view.ledger=s.payments;
  view.expenses=s.expenses;
  view.reconciliations=s.reconciliations??[];
  view.audit=s.audit.slice(0,75).filter(row=>row.action!=='payroll'||user.payroll);
 }
 return view;
}

export async function restaurantApplication(req,store,env,client){
 const auth=access(env),url=new URL(req.url);
 const scope=url.searchParams.get('scope')==='guest'?'guest':'staff';
 const action=req.method==='POST'?await req.json().catch(()=>null):null;
 if(req.method==='POST'&&(!action||typeof action.type!=='string'))return reply({error:'Invalid request.'},400);
 if(scope==='staff'&&action?.type==='logout')return reply({},200,auth.cookie('staff',null));
 if(scope==='staff'&&action?.type==='login'){
  if(await store.attempt(auth.attemptKey('login',client))>20)return reply({error:'Too many sign-in attempts. Try again later.'},429);
  const {state}=await load(store,env);
  const email=cleanEmail(action.email),password=action.password;
  if(typeof password!=='string'||password.length>256||!password)return reply({error:'Email or password is incorrect.'},401);
  const account=email===auth.bootstrap.email?auth.bootstrap:state.employees.find(person=>person.email===email);
  const valid=account?.id===auth.bootstrap.id?auth.bootstrapMatches(password):await verifyPassword(password,account?.passwordHash);
  if(!account?.active||!valid)return reply({error:'Email or password is incorrect.'},401);
  return reply(workView(state,account),200,auth.cookie('staff',{id:account.id,version:account.version}));
 }
 if(scope==='staff'&&!auth.read(req,'staff'))return reply({error:'Sign in to continue.'},401);
 const guestClaim=scope==='guest'?auth.read(req,'guest'):null;
 const table=scope==='guest'?Number(url.searchParams.get('table')):null;
 const device=guestClaim?.id??(scope==='guest'?uuid():null);
 let passwordHash;
 for(let attempt=0;attempt<10;attempt++){
  const record=await load(store,env),s=record.state;
  let staff;
  let result;
  if(scope==='guest'){
   const view=guestView(s,table,device);
   if(!view)return reply({error:'Table not found.'},404);
   if(req.method==='GET')return reply(view,200,guestClaim?undefined:auth.cookie('guest',{id:device}));
   if(!guestClaim)return reply({error:'Reload the menu before placing an order.'},409);
   if(action.type!=='guest-order')return reply({error:'That action is unavailable.'},403);
   try{
    const visit=currentVisit(s,table);
    need(visit&&visit.id===action.visit,'This visit is closed. Scan the table QR again when seated.');
    const duplicate=s.orders.find(order=>order.request===action.request&&order.device===device&&order.visit===visit.id);
    if(duplicate)return reply(view);
    const auto=visit.devices.includes(device);
    if(!auto){
     need(!s.orders.some(order=>order.visit===visit.id&&order.device===device&&order.stage==='pending'),'Your first order is awaiting confirmation.');
     need(s.orders.filter(order=>order.visit===visit.id&&order.stage==='pending').length<12,'Please ask your waiter to take your order.');
    }
    result=makeOrder(s,action,{channel:'table',visit:visit.id,device,actor:auto?'Approved table phone':'QR guest',auto}).id;
    if(auto)audit(s,{name:'Approved table phone'},'guest-order',result);
   }catch(error){return reply({error:error.message},400);}
  }else{
   staff=staffAccount(auth,req,s);
   if(!staff)return reply({error:'Your session has ended. Sign in again.'},401,auth.cookie('staff',null));
   if(req.method==='GET')return reply(workView(s,staff));
   if(!canAct(staff,action.type))return reply({error:'Your account cannot perform this action.'},403);
   try{
    if(action.type==='employee'){
     if(action.password){
      need(typeof action.password==='string'&&action.password.length>=14&&action.password.length<=256,'Use a password of 14–256 characters.');
      passwordHash??=await hashPassword(action.password);
     }
     result=editEmployee(s,action,staff,auth,passwordHash);
    }else if(orderSettings.has(action.type)){
     result=settingsAction(s,action,staff);
    }else{
     if(action.type==='staff-order')need(staff.role!=='waiter'||action.channel==='table','Waiters can submit table orders.');
     result=staffOrderAction(s,action,staff);
    }
    audit(s,staff,action.type,result);
   }catch(error){return reply({error:error.message},400);}
  }
  if(await store.save(key,record.revision,{state:s,revision:record.revision+1})){
   return reply(scope==='guest'?guestView(s,table,device):workView(s,staff));
  }
 }
 return reply({error:'Another update is being saved. Try again.'},409);
}
