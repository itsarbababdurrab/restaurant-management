import {randomUUID} from 'node:crypto';

export const uuid=randomUUID;
export const text=(value,max=120)=>typeof value==='string'?value.trim().slice(0,max):'';
export const dateKey=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const methods=['Cash','Card','Bank transfer'];
export const integer=(value,min=0,max=10000000)=>Number.isSafeInteger(value)&&value>=min&&value<=max;
export function need(value,message){if(!value)throw new Error(message);}
export const ended=order=>['served','collected','delivered','cancelled','rejected'].includes(order.stage);
export const orderValue=order=>order.lines.reduce((sum,line)=>sum+line.unit*line.qty,0);
const billable=order=>!['pending','cancelled','rejected'].includes(order.stage);
const subjectOrders=(s,subject)=>s.orders.filter(order=>order.visit===subject||(!order.visit&&order.id===subject));
export function bill(s,subject){
 const total=subjectOrders(s,subject).filter(billable).reduce((sum,order)=>sum+orderValue(order),0);
 const payments=s.payments.filter(payment=>payment.subject===subject);
 const paid=payments.reduce((sum,payment)=>sum+payment.amount,0);
 return {total,paid,due:total-paid,payments};
}
export function seed(sample){
 const menu=sample?[
  ['smash','Classic smash burger','Burgers',850,50,'Double smash patty, cheddar, pickles and house sauce.',[['Extra cheese',100],['Extra patty',250]]],
  ['crispy','Crispy chicken burger','Burgers',740,30,'Crispy chicken, slaw and a toasted bun.',[['Extra cheese',100],['Spicy sauce',0]]],
  ['fries','Seasoned fries','Sides',320,35,'Golden fries with our house seasoning.',[['Peri-peri',40]]],
  ['wings','Sticky wings','Sides',590,24,'Crispy wings tossed in a tangy glaze.',[]],
  ['lemon','Mint lemonade','Drinks',240,40,'Fresh lemon, mint and soda.',[['Less ice',0]]],
  ['brownie','Warm brownie','Desserts',420,12,'Chocolate brownie with vanilla ice cream.',[]]
 ].map(([id,name,category,price,stock,description,options])=>({id,name,category,price,stock,description,options,on:true})):[];
 return {tables:Array.from({length:8},(_,i)=>({number:i+1,status:'available',visit:null})),menu,visits:[],orders:[],payments:[],stockLog:[],employees:[],shifts:[],attendance:[],payroll:[],expenses:[],reconciliations:[],audit:[]};
}
export function byOrder(s,id){const order=s.orders.find(row=>row.id===id);need(order,'Order not found.');return order;}
function byTable(s,number){const table=s.tables.find(row=>row.number===number);need(table,'Table not found.');return table;}
export function currentVisit(s,number){const table=s.tables.find(row=>row.number===number);return table?.visit?s.visits.find(visit=>visit.id===table.visit):undefined;}
function addLog(list,detail){list.unshift({id:uuid(),at:new Date().toISOString(),...detail});}
export function audit(s,actor,action,subject){addLog(s.audit,{actor:actor.name,action,subject:String(subject??'')});}
function stock(s,item,delta,reason,actor){
 need(integer(item.stock+delta,0,100000),'The resulting stock must be from 0 to 100,000.');
 item.stock+=delta;
 if(delta)addLog(s.stockLog,{item:item.name,delta,remaining:item.stock,reason,actor});
}
function orderLines(s,input){
 need(Array.isArray(input)&&input.length>0&&input.length<=25,'Select between 1 and 25 order lines.');
 return input.map(row=>{
  const item=s.menu.find(candidate=>candidate.id===row?.item);
  need(item?.on&&integer(row.qty,1,40),'An item is unavailable or its quantity is invalid.');
  const names=Array.isArray(row.extras)?[...new Set(row.extras)]:[];
  need(names.every(name=>item.options.some(option=>option[0]===name)),'An add-on has changed. Update your order.');
  const unit=item.price+item.options.filter(option=>names.includes(option[0])).reduce((sum,option)=>sum+option[1],0);
  return {item:item.id,name:item.name,qty:row.qty,unit,extras:names,note:text(row.note,150)};
 });
}
function acceptOrder(s,order,actor){
 const qty=new Map();
 for(const row of order.lines)qty.set(row.item,(qty.get(row.item)??0)+row.qty);
 for(const [id,count] of qty){
  const item=s.menu.find(item=>item.id===id);
  need(item?.on&&item.stock>=count,(item?.name??'An item')+' no longer has enough servings. Revise or reject this order.');
 }
 for(const [id,count] of qty)stock(s,s.menu.find(item=>item.id===id),-count,'Order #'+order.number,actor);
 order.stage='accepted';
 order.approvedBy=actor;
}
export function makeOrder(s,a,{channel,visit=null,device=null,actor,auto=false}){
 const request=text(a.request,80);
 need(request.length>=12,'Missing order reference. Try again.');
 const previous=s.orders.find(o=>o.request===request&&o.device===device&&o.visit===visit&&o.channel===channel&&(device||o.createdBy===actor));
 if(previous)return previous;
 const lines=orderLines(s,a.lines);
 const order={id:uuid(),request,number:(s.orders[0]?.number??1000)+1,channel,visit,device,lines,stage:'pending',createdBy:actor,
  at:new Date().toISOString(),customer:channel==='table'?'':text(a.customer,80),address:channel==='delivery'?text(a.address,250):'',phone:channel==='delivery'?text(a.phone,30):'',rider:null,collection:0,settled:false};
 if(channel==='delivery')need(order.customer&&order.address&&order.phone,'Enter a customer name, phone number, and delivery address.');
 if(auto)acceptOrder(s,order,actor);
 s.orders.unshift(order);
 return order;
}
function finishVisit(s,visitId){
 const visit=s.visits.find(row=>row.id===visitId);
 if(!visit||visit.closed)return;
 const history=subjectOrders(s,visitId), account=bill(s,visitId);
 if(!account.payments.some(p=>p.amount>0)||account.due!==0||history.some(order=>billable(order)&&!ended(order)))return;
 visit.closed=new Date().toISOString();
 visit.devices=[];
 const table=byTable(s,visit.table);
 table.status='cleaning';
 table.visit=null;
 for(const order of history)if(order.stage==='pending')order.stage='rejected';
}
const transitions={accepted:'preparing',preparing:'ready'};
export function staffOrderAction(s,a,actor){
 const who=actor.name;
 switch(a.type){
  case 'seat':{
   const table=byTable(s,a.table);
   need(table.status==='available','Only an available table can be seated.');
   const visit={id:uuid(),table:table.number,devices:[],opened:new Date().toISOString(),closed:null,waiter:who};
   s.visits.unshift(visit);table.visit=visit.id;table.status='seated';return visit.id;
  }
  case 'clean':{
   const table=byTable(s,a.table);need(table.status==='cleaning','This table is not awaiting cleaning.');
   table.status='available';return table.number;
  }
  case 'empty-close':{
   const table=byTable(s,a.table),visit=currentVisit(s,a.table);
   need(visit&&!s.orders.some(order=>order.visit===visit.id&&billable(order)),'Only a visit without accepted orders can be closed here.');
   visit.closed=new Date().toISOString();visit.devices=[];table.status='cleaning';table.visit=null;
   for(const order of subjectOrders(s,visit.id))if(order.stage==='pending')order.stage='rejected';
   return visit.id;
  }
  case 'staff-order':{
   need(['table','takeaway','delivery'].includes(a.channel),'Select an order channel.');
   const visit=a.channel==='table'?currentVisit(s,a.table):null;
   need(a.channel!=='table'||visit,'Seat guests before placing a table order.');
   return makeOrder(s,a,{channel:a.channel,visit:visit?.id??null,actor:who,auto:true}).id;
  }
  case 'approve':
  case 'reject':{
   const order=byOrder(s,a.id);
   const visit=s.visits.find(visit=>visit.id===order.visit&&!visit.closed);
   need(order.stage==='pending'&&visit,'This request is no longer awaiting approval.');
   if(a.type==='reject')order.stage='rejected';
   else{
    acceptOrder(s,order,who);
    if(!visit.devices.includes(order.device))visit.devices.push(order.device);
   }
   return order.id;
  }
  case 'advance':{
   const order=byOrder(s,a.id);
   const next=transitions[order.stage]??(order.stage==='ready'?{table:'served',takeaway:'collected'}[order.channel]:null);
   const roleAllowed=actor.role==='kitchen'?['preparing','ready']:actor.role==='waiter'?['served']:actor.role==='cashier'?['collected']:['preparing','ready','served','collected'];
   need(next&&roleAllowed.includes(next),'This order cannot advance from its current stage.');
   order.stage=next;if(order.visit)finishVisit(s,order.visit);return order.id;
  }
  case 'cancel':{
   const order=byOrder(s,a.id);
   need(['accepted','preparing','ready'].includes(order.stage)&&!order.rider,'This order cannot be cancelled at this stage.');
   const subject=order.visit??order.id, account=bill(s,subject);
   need(account.due>=orderValue(order),'A finance approver must record the refund before cancellation.');
   const reason=text(a.reason,160);need(reason,'Enter a cancellation or waste reason.');
   if(order.stage==='accepted')for(const line of order.lines)stock(s,s.menu.find(item=>item.id===line.item),line.qty,'Cancellation #'+order.number,who);
   else addLog(s.stockLog,{item:'Order #'+order.number,delta:0,remaining:null,reason:'Waste · '+reason,actor:who});
   order.stage='cancelled';order.cancelReason=reason;
   if(order.visit)finishVisit(s,order.visit);return order.id;
  }
  case 'pay':{
   const account=bill(s,a.subject), orders=subjectOrders(s,a.subject);
   need(!(s.reconciliations??[]).some(row=>row.cashier===actor.id&&row.date===dateKey())||a.method!=='Cash','Your cash register has been closed for today. Another cashier can record cash.');
   need(orders.some(billable)&&!orders.some(order=>order.collection&&!order.settled),'There is no payable bill, or a rider handover is outstanding.');
   need(integer(a.amount,1)&&a.amount<=account.due&&methods.includes(a.method),'Enter a valid amount up to the outstanding balance.');
   addLog(s.payments,{subject:a.subject,amount:a.amount,method:a.method,actor:who,actorId:actor.id});
   finishVisit(s,a.subject);return a.subject;
  }
  case 'refund':{
   const account=bill(s,a.subject),reason=text(a.reason,160);
   need(integer(a.amount,1)&&a.amount<=account.paid&&methods.includes(a.method)&&reason,'Enter an amount up to the amount paid and a reason.');
   addLog(s.payments,{subject:a.subject,amount:-a.amount,method:a.method,actor:who,actorId:actor.id,reason});
   return a.subject;
  }
  case 'assign':{
   const order=byOrder(s,a.id), rider=s.employees.find(row=>row.id===a.rider&&row.active&&row.role==='rider');
   need(order.channel==='delivery'&&order.stage==='ready'&&rider,'Select an active rider for a ready delivery.');
   need(!s.orders.some(other=>other.id!==order.id&&other.rider===rider.id&&['ready','picked-up'].includes(other.stage)),'That rider is already on a delivery.');
   order.rider=rider.id;order.riderName=rider.name;return order.id;
  }
  case 'delivery-step':{
   const order=byOrder(s,a.id);
   need(order.channel==='delivery'&&order.rider===actor.id,'This delivery is assigned to another rider.');
   if(order.stage==='ready'){order.stage='picked-up';return order.id;}
   need(order.stage==='picked-up','This delivery cannot be updated.');
   const due=bill(s,order.id).due;
   need(integer(a.collection,0)&&a.collection===due,'Record the full outstanding cash amount before marking delivered.');
   order.stage='delivered';order.collection=a.collection;return order.id;
  }
  case 'handover':{
   const order=byOrder(s,a.id);
   need(order.stage==='delivered'&&order.collection>0&&!order.settled,'This delivery has no outstanding rider handover.');
   need(bill(s,order.id).due===order.collection,'Reconcile the bill before confirming the handover.');
   addLog(s.payments,{subject:order.id,amount:order.collection,method:'Cash',actor:who,actorId:actor.id,via:'Rider handover'});
   order.settled=true;return order.id;
  }
  default: throw new Error('Unknown order action.');
 }
}
export function settingsAction(s,a,actor){
 switch(a.type){
  case 'table':{
   need(integer(a.table,1,9999)&&!s.tables.some(row=>row.number===a.table),'Use an unused table number from 1 to 9,999.');
   s.tables.push({number:a.table,status:'available',visit:null});s.tables.sort((x,y)=>x.number-y.number);return a.table;
  }
  case 'menu':{
   const item=s.menu.find(row=>row.id===a.id),name=text(a.name,70),category=text(a.category,40);
   need(!a.id||item,'Menu item not found.');
   need(name&&category&&integer(a.price,0,100000),'Enter an item name, category and price.');
   need(Array.isArray(a.options)&&a.options.length<=12,'Add at most 12 options.');
   const options=a.options.map(([label,price])=>[text(label,40),price]);
   need(options.every(([label,price])=>label&&integer(price,0,10000))&&new Set(options.map(option=>option[0])).size===options.length,'Use unique add-on names and valid prices.');
   const fields={name,category,price:a.price,description:text(a.description,220),options,on:a.on===true};
   if(item)Object.assign(item,fields);else s.menu.push({id:uuid(),stock:0,...fields});
   return name;
  }
  case 'stock':{
   const item=s.menu.find(row=>row.id===a.id),reason=text(a.reason,100);
   need(item&&integer(a.delta,-100000,100000)&&a.delta&&reason,'Enter a quantity adjustment and reason.');
   stock(s,item,a.delta,reason,actor.name);return item.name;
  }
  case 'shift':{
   const employee=s.employees.find(row=>row.id===a.id&&row.active);
   need(employee&&/^\d{4}-\d{2}-\d{2}$/.test(a.date)&&!Number.isNaN(Date.parse(a.date))&&/^([01]\d|2[0-3]):[0-5]\d$/.test(a.start)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(a.end)&&a.start!==a.end,'Enter an employee, date and valid start and end times.');
   need(!s.shifts.some(row=>row.employee===a.id&&row.date===a.date),'This employee already has a shift that day.');
   addLog(s.shifts,{employee:a.id,name:employee.name,date:a.date,start:a.start,end:a.end});return employee.name;
  }
  case 'clock':{
   const open=s.attendance.find(row=>row.employee===actor.id&&!row.out);
   if(open)open.out=new Date().toISOString();
   else addLog(s.attendance,{employee:actor.id,name:actor.name,out:null});
   return actor.id;
  }
  case 'expense':{
   const name=text(a.name,120);
   need(name&&integer(a.amount,1),'Enter an expense description and amount.');
   addLog(s.expenses,{name,amount:a.amount,actor:actor.name,status:'Pending',approvedBy:null});return name;
  }
  case 'expense-review':{
   const row=s.expenses.find(row=>row.id===a.id);
   need(row?.status==='Pending'&&['Approved','Rejected'].includes(a.status),'This expense is no longer pending.');
   Object.assign(row,{status:a.status,approvedBy:actor.name,reviewedAt:new Date().toISOString()});return row.name;
  }
  case 'cash-close': {
   need(integer(a.counted,0),'Enter the cash counted at the register.');
   const date=dateKey();
   s.reconciliations??=[];
   need(!s.reconciliations.some(row=>row.cashier===actor.id&&row.date===date),'Cash has already been counted for this account today.');
   const expected=s.payments.filter(row=>row.actorId===actor.id&&row.method==='Cash'&&new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(row.at))===date).reduce((sum,row)=>sum+row.amount,0);
   addLog(s.reconciliations,{cashier:actor.id,name:actor.name,date,expected,counted:a.counted,difference:a.counted-expected,reviewedBy:null});
   return date;
  }
  case 'cash-review': {
   const row=(s.reconciliations??[]).find(row=>row.id===a.id);
   need(row&&!row.reviewedBy,'This cash count is unavailable or already reviewed.');
   row.reviewedBy=actor.name;return row.date;
  }
  case 'payroll':{
   const employee=s.employees.find(row=>row.id===a.id);
   need(employee&&/^\d{4}-(0[1-9]|1[0-2])$/.test(a.period)&&integer(a.amount,1)&&methods.includes(a.method),'Enter an employee, month, amount and method.');
   need(!s.payroll.some(row=>row.employee===a.id&&row.period===a.period),'Salary is already recorded for this employee and month.');
   addLog(s.payroll,{employee:a.id,name:employee.name,period:a.period,amount:a.amount,method:a.method,actor:actor.name});return employee.name;
  }
  default: throw new Error('Unknown settings action.');
 }
}
