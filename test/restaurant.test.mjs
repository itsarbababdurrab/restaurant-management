import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {restaurantApplication} from '../server/application.mjs';
import {memoryStore} from '../server/memory.mjs';

function setup(){
 const storage=memoryStore();
 const env={RESTAURANT_ADMIN_EMAIL:'admin@example.test',RESTAURANT_ADMIN_PASSWORD:'test-admin-password-000',RESTAURANT_SESSION_SECRET:'test-only-long-session-secret-value',RESTAURANT_SAMPLE_DATA:'1',VERCEL:'1'};
 async function call(action=null,cookie='',table=null){
  const url=new URL('https://local.test/api/restaurant');
  if(table!==null){url.searchParams.set('scope','guest');url.searchParams.set('table',table);}
  const request=new Request(url,{method:action?'POST':'GET',headers:{cookie},...(action?{body:JSON.stringify(action)}:{})});
  const response=await restaurantApplication(request,storage,env,'local-test');
  return {code:response.status,data:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};
 }
 const login=(email,password)=>call({type:'login',email,password});
 const ok=async(...args)=>{const response=await call(...args);assert.equal(response.code,200,JSON.stringify(response.data));return response;};
 const admin=()=>login(env.RESTAURANT_ADMIN_EMAIL,env.RESTAURANT_ADMIN_PASSWORD);
 const newStaff=async(cookie,role,flags={})=>{
  const email=role+'@local.test',password='test-password-long-'+role;
  const result=await ok({type:'employee',name:role,email,password,role,active:true,...flags},cookie);
  const employee=result.data.employees.find(person=>person.email===email);
  return {employee,...await login(email,password)};
 };
 return {call,ok,admin,newStaff,storage};
}
const lines=(qty=1)=>[{item:'smash',qty,extras:[]}];
const guestOrder=(visit,qty=1,request=randomUUID())=>({type:'guest-order',visit,request,lines:lines(qty)});
const stock=view=>view.menu.find(item=>item.id==='smash').stock;

test('a saved QR photo cannot use stock before confirmation; the same table serves a fresh visit',async()=>{
 const {admin,call,ok}=setup();
 const staff=(await admin()).cookie;
 await ok({type:'stock',id:'smash',delta:-48,reason:'Demo stock'},staff);
 const first=await ok(null,'',4);
 const remote=await ok(null,'',4);
 assert.equal((await call(guestOrder('none'),remote.cookie,4)).code,400);
 await ok({type:'seat',table:4},staff);
 const {data:{visit}}=await ok(null,first.cookie,4);
 const request=randomUUID();
 await ok(guestOrder(visit,1,request),first.cookie,4);
 await ok(guestOrder(visit,1,request),first.cookie,4);
 await ok(guestOrder(visit),remote.cookie,4);
 let overview=(await ok(null,staff)).data;
 assert.equal(overview.orders.length,2);assert.equal(stock(overview),2);
 const order=overview.orders.find(row=>row.stage==='pending'&&row.number===1001);
 overview=(await ok({type:'approve',id:order.id},staff)).data;
 assert.equal(stock(overview),1);
 const second=(await ok(guestOrder(visit),first.cookie,4)).data.orders[0];
 assert.equal(second.stage,'accepted');
 overview=(await ok(null,staff)).data;assert.equal(stock(overview),0);
 assert.equal((await call(guestOrder(visit),first.cookie,4)).code,400);
 await ok({type:'pay',subject:visit,amount:850,method:'Card'},staff);
 assert.equal((await ok(null,staff)).data.tables[3].status,'seated');
 await ok({type:'pay',subject:visit,amount:850,method:'Card'},staff);
 assert.equal((await ok(null,staff)).data.tables[3].status,'seated');
 for(const id of [order.id,second.id])for(let step=0;step<3;step++)await ok({type:'advance',id},staff);
 overview=(await ok(null,staff)).data;
 assert.equal(overview.tables[3].status,'cleaning');
 assert.equal(overview.orders.find(row=>row.number===1002).stage,'rejected');
 await ok({type:'clean',table:4},staff);await ok({type:'seat',table:4},staff);
 const reopened=(await ok(null,first.cookie,4)).data;
 assert.notEqual(reopened.visit,visit);assert.equal(reopened.approved,false);
 assert.equal((await call(guestOrder(visit),first.cookie,4)).code,400);
 await ok({type:'stock',id:'smash',delta:2,reason:'Restock'},staff);
 assert.equal((await ok(null,first.cookie,4)).data.menu.find(row=>row.id==='smash').available,true);
 assert.equal((await ok(guestOrder(reopened.visit),first.cookie,4)).data.orders[0].stage,'pending');
});

test('concurrent approvals cannot oversell the last serving, with cancellation and waste handled distinctly',async()=>{
 const {admin,call,ok}=setup();
 const staff=(await admin()).cookie;
 await ok({type:'stock',id:'smash',delta:-49,reason:'Last serving'},staff);
 for(const table of [1,2]){
  await ok({type:'seat',table},staff);
  const guest=await ok(null,'',table);
  await ok(guestOrder(guest.data.visit),guest.cookie,table);
 }
 const pending=(await ok(null,staff)).data.orders;
 const results=await Promise.all(pending.map(order=>call({type:'approve',id:order.id},staff)));
 assert.deepEqual(results.map(outcome=>outcome.code).sort(),[200,400]);
 let view=(await ok(null,staff)).data;assert.equal(stock(view),0);
 const accepted=view.orders.find(order=>order.stage==='accepted');
 view=(await ok({type:'cancel',id:accepted.id,reason:'Guest changed mind'},staff)).data;
 assert.equal(stock(view),1);
 const remaining=view.orders.find(order=>order.stage==='pending');
 await ok({type:'approve',id:remaining.id},staff);await ok({type:'advance',id:remaining.id},staff);
 view=(await ok({type:'cancel',id:remaining.id,reason:'Item discarded'},staff)).data;
 assert.equal(stock(view),0);assert.match(view.stockLog[0].reason,/Waste/);
});

test('role grants isolate payroll, refunds and management and revoke old staff sessions',async()=>{
 const {admin,call,ok,newStaff}=setup();
 const staff=(await admin()).cookie;
 const manager=await newStaff(staff,'manager',{finance:true,payroll:false});
 const owner=await newStaff(staff,'owner');
 const cashier=await newStaff(staff,'cashier',{salary:25000});
 const pay={type:'payroll',id:cashier.employee.id,period:'2026-12',method:'Bank transfer',amount:25000};
 await ok(pay,staff);
 assert.equal((await call(pay,manager.cookie)).code,403);
 assert.equal((await call(null,manager.cookie)).data.payroll,undefined);
 assert.equal((await call(null,manager.cookie)).data.employees[0].salary,undefined);
 assert.equal((await call(null,owner.cookie)).data.employees,undefined);
 assert.equal((await call({type:'stock',id:'smash',delta:1,reason:'not allowed'},cashier.cookie)).code,403);
 const logged=(await ok({type:'expense',name:'Cooking oil',amount:1800},cashier.cookie));
 assert.equal(logged.data.expenses,undefined);
 const id=(await ok(null,manager.cookie)).data.expenses[0].id;
 assert.equal((await call({type:'expense-review',id,status:'Approved'},owner.cookie)).code,403);
 await ok({type:'expense-review',id,status:'Approved'},manager.cookie);
 await ok({type:'employee',...manager.employee,finance:false,payroll:true},staff);
 assert.equal((await call(null,manager.cookie)).code,401);
});

test('rider handover records COD once and the cashier can submit a register count',async()=>{
 const {admin,newStaff,ok,call}=setup();
 const staff=(await admin()).cookie;
 const rider=await newStaff(staff,'rider');
 const cashier=await newStaff(staff,'cashier');
 const created=await ok({type:'staff-order',channel:'delivery',request:randomUUID(),customer:'Demo Guest',phone:'03000000000',address:'Demo street',lines:lines()},cashier.cookie);
 const order=created.data.orders[0];
 assert.equal((await ok(null,rider.cookie)).data.orders.length,0);
 await ok({type:'advance',id:order.id},staff);await ok({type:'advance',id:order.id},staff);
 await ok({type:'assign',id:order.id,rider:rider.employee.id},staff);
 await ok({type:'delivery-step',id:order.id},rider.cookie);
 assert.equal((await call({type:'delivery-step',id:order.id,collection:0},rider.cookie)).code,400);
 await ok({type:'delivery-step',id:order.id,collection:850},rider.cookie);
 assert.equal((await call({type:'pay',subject:order.id,amount:850,method:'Cash'},cashier.cookie)).code,400);
 await ok({type:'handover',id:order.id},staff);
 assert.equal((await call({type:'handover',id:order.id},staff)).code,400);
 const take=(await ok({type:'staff-order',channel:'takeaway',request:randomUUID(),lines:lines()},cashier.cookie)).data.orders[0];
 await ok({type:'pay',subject:take.id,amount:850,method:'Cash'},cashier.cookie);
 const cash=(await ok({type:'cash-close',counted:830},cashier.cookie)).data.reconciliations[0];
 assert.equal(cash.expected,850);assert.equal(cash.difference,-20);
 assert.equal((await call({type:'cash-close',counted:850},cashier.cookie)).code,400);
 await ok({type:'cash-review',id:cash.id},staff);
});
