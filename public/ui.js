'use strict';
const app=document.querySelector('#app'),dialog=document.querySelector('#dialog');
const tableRoute=location.pathname.match(/^\/table\/(\d+)\/?$/);
const guest=Boolean(tableRoute),tableNumber=guest?Number(tableRoute[1]):null;
const roleName={admin:'Super Admin',owner:'Owner',manager:'Manager',waiter:'Waiter',kitchen:'Kitchen',cashier:'Cashier',rider:'Rider'};
const icons={flame:'M12 22c-4 0-7-3-7-7 0-4 3-6 5-9 0 3 1 4 2 5 2-3 3-5 3-9 3 4 5 8 5 12 0 5-3 8-8 8Z',dash:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',table:'M3 6h18v4H3z M6 10v9m12-9v9',chef:'M6 14a4 4 0 1 1 3-7 4 4 0 0 1 7 0 4 4 0 1 1 3 7v5H5v-5',cash:'M3 6h18v12H3z M8 12h.01m8 0h.01 M12 10v4',menu:'M4 5h16M4 12h16M4 19h16',people:'M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2 M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M18 8a3 3 0 1 1 0 6m1 1a3 3 0 0 1 3 3v3',bike:'M6 19a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm12 0a4 4 0 1 1 0-8 4 4 0 0 1 0 8ZM6 15l4-7 4 7m4 0-3-9h3',plus:'M5 12h14m-7-7v14',close:'M6 6l12 12M18 6 6 18',time:'M12 7v5l3 2 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',qr:'M3 3h6v6H3z M15 3h6v6h-6z M3 15h6v6H3z M15 15h3v3h3v3h-6z'};
const navIcons={Overview:'dash',Tables:'table',Kitchen:'chef',Bills:'cash',Deliveries:'bike',Menu:'menu',Team:'people',Finance:'cash',Payroll:'cash',Shift:'time'};
const labels={'available':'Available','seated':'Seated','cleaning':'Needs cleaning','pending':'Waiting for confirmation','accepted':'Accepted','preparing':'Preparing','ready':'Ready','served':'Served','collected':'Collected','picked-up':'Picked up','delivered':'Delivered','cancelled':'Cancelled','rejected':'Rejected'};
const pillColor={available:'green',seated:'blue',cleaning:'gold',pending:'gold',accepted:'blue',preparing:'gold',ready:'green',served:'green',collected:'green',delivered:'green','picked-up':'blue',rejected:'red',cancelled:'red',Active:'green',Inactive:'red',Approved:'green',Rejected:'red',Pending:'gold'};
const navigation={admin:['Overview','Tables','Kitchen','Bills','Deliveries','Menu','Team','Finance','Payroll','Shift'],
 owner:['Overview','Tables','Kitchen','Bills','Deliveries','Finance','Shift'],
 manager:['Overview','Tables','Kitchen','Bills','Deliveries','Menu','Team','Finance','Shift'],
 waiter:['Tables','Kitchen','Shift'],kitchen:['Kitchen','Shift'],cashier:['Bills','Deliveries','Shift'],rider:['Deliveries','Shift']};
const icon=(name)=>`<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]??icons.dash}"/></svg>`;
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=value=>'PKR '+Number(value).toLocaleString('en-PK');
const pill=value=>`<span class="pill ${pillColor[value]??''}">${esc(labels[value]??value)}</span>`;
const when=value=>value?new Intl.DateTimeFormat('en-PK',{timeZone:'Asia/Karachi',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(value)):'';
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const dataId=id=>`data-id="${esc(id)}"`;
const btn=(label,action,kind='',attrs='')=>`<button type="button" class="btn ${kind}" data-action="${action}" ${attrs}>${label}</button>`;
const opt=(name,value=name,current)=>`<option value="${esc(value)}" ${String(value)===String(current)?'selected':''}>${esc(name)}</option>`;
const select=(name,options)=>`<select name="${name}" required>${options}</select>`;
const field=(label,element)=>`<label class="field">${label}${element}</label>`;
const input=(name,attrs='')=>`<input name="${name}" ${attrs}>`;
const reqInput=(name,value='',attrs='')=>input(name,`required value="${esc(value)}" ${attrs}`);
const check=(label,name,checked)=>`<label class="field check"><input type="checkbox" name="${name}" ${checked?'checked':''}>${label}</label>`;
const paymentMethods=()=>select('method',['Cash','Card','Bank transfer'].map(x=>opt(x)).join(''));
const lead=(title,description,actions='')=>`<div class="lead"><div><h1>${title}</h1><p class="muted">${description}</p></div>${actions?`<div class="actions">${actions}</div>`:''}</div>`;
const panel=(title,body,action='')=>`<section class="panel"><div class="panel-head"><h2>${title}</h2>${action}</div>${body}</section>`;
const empty=message=>`<p class="empty">${esc(message)}</p>`;
const grid=(items,message,extra='')=>items.length?`<div class="grid ${extra}">${items.join('')}</div>`:`<section class="panel">${empty(message)}</section>`;
const wrapRows=items=>`<div class="rows">${items.join('')}</div>`;
const row=(name,meta,right='')=>`<div class="row"><div><strong>${name}</strong>${meta?`<p class="meta">${meta}</p>`:''}</div>${right}</div>`;
const metric=(label,value,symbol)=>`<article class="metric"><span>${label}${icon(symbol)}</span><strong>${value}</strong></article>`;
const seg=(items,selected,action)=>`<div class="seg">${items.map(value=>`<button data-action="${action}" ${dataId(value)} aria-pressed="${value===selected}">${esc(value)}</button>`).join('')}</div>`;
let data=null,page=null,guestPage='Menu',category='All',teamPage='Employees',billFilter='Open',kitchenFilter='Active',working=false,polling=false;
let cart=[],guestRequest='',staffDraft=null,toastTimer,revision=0;
const activeOrders=()=>data.orders.filter(order=>['accepted','preparing','ready','picked-up','pending'].includes(order.stage));
const byId=id=>data.orders.find(order=>order.id===id);
const boss=()=>['admin','manager'].includes(data.user.role);
const tableLabel=visit=>data.visits.find(row=>row.id===visit)?.table;
const labelFor=order=>order.channel==='table'?'Table '+(tableLabel(order.visit)??'—'):order.channel==='delivery'?'Delivery':'Takeaway';
const quantity=lines=>lines.reduce((sum,line)=>sum+line.qty,0);
const cost=lines=>lines.reduce((sum,line)=>sum+line.unit*line.qty,0);
function brand(subtitle){return `<div class="brand"><span class="brandmark">${icon('flame')}</span><div>Ember Table<small>${subtitle}</small></div></div>`;}
function note(message){const el=document.querySelector('#toast');el.textContent=message;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.textContent='',3500);}
async function api(action){
 const query=new URLSearchParams({scope:guest?'guest':'staff',...(guest?{table:tableNumber}:{})});
 const response=await fetch('/api/restaurant?'+query,{...(action?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(action)}:{})});
 const result=await response.json().catch(()=>({error:'The restaurant server is unavailable.'}));
 if(!response.ok)throw Object.assign(new Error(result.error),{status:response.status});
 return result;
}
function showAuth(message=''){
 app.innerHTML=`<header class="darkbar"><div class="dark-inner">${brand('Restaurant management')}</div></header><main class="auth-wrap">
 <section class="panel auth-panel"><h1>Staff sign-in</h1><p class="muted">Use your restaurant account to open your workspace.</p>
 <form class="form" data-form="login">${field('Work email',input('email','type="email" required autocomplete="username" maxlength="254"'))}${field('Password',input('password','type="password" required autocomplete="current-password" maxlength="256"'))}<p class="error" role="alert">${esc(message)}</p><button type="submit" class="btn primary">Sign in</button></form></section></main>`;
}
function openDialog(title,body){
 dialog.innerHTML=`<div class="dialog-top"><h2 id="dialog-title">${esc(title)}</h2>${btn(icon('close'),'close','small','aria-label="Close dialog"')}</div><div class="dialog-body">${body}</div>`;
 if(!dialog.open)dialog.showModal();
}
const form=(type,id,fields,submit)=>`<form class="form" data-form="${type}" ${id?dataId(id):''}>${fields}<p class="error" role="alert"></p><div class="dialog-end">${btn('Cancel','close')}<button type="submit" class="btn primary">${submit}</button></div></form>`;
function listTable(headers,rows,none){
 return rows.length?`<div class="scroll"><table><thead><tr>${headers.map(header=>`<th scope="col">${header}</th>`).join('')}</tr></thead><tbody>${rows.map(cells=>`<tr>${cells.map(cell=>`<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:empty(none);
}
function overview(){
 const open=data.tables.filter(table=>table.status==='seated').length;
 const orders=activeOrders(),pending=orders.filter(order=>order.stage==='pending');
 const outs=data.menu.filter(item=>item.on&&!item.stock);
 const todayIncome=data.ledger.filter(entry=>dayOf(entry.at)===data.today).reduce((sum,entry)=>sum+entry.amount,0);
 return lead('Overview','Service, sales, and the floor at a glance.')+
 `<section class="hero"><div><p class="meta">${data.today}</p><h2>${open} seated ${open===1?'table':'tables'}</h2><p>${pending.length} QR requests waiting for a waiter.</p></div>${btn(icon('table')+' View tables','nav','',dataId('Tables'))}</section>
 <div class="metrics">${metric('Tables available',data.tables.filter(table=>table.status==='available').length,'table')}${metric('Kitchen in progress',orders.filter(order=>['accepted','preparing'].includes(order.stage)).length,'chef')}${metric('Sold out items',outs.length,'menu')}${metric('Net sales today',money(todayIncome),'cash')}</div>
 <div class="cols">${panel('Service queue',orders.length?wrapRows(orders.slice(0,8).map(order=>row('#'+order.number+' · '+esc(labelFor(order)),esc(when(order.at)),pill(order.stage)))):empty('No active orders.'),btn('Open kitchen','nav','small',dataId('Kitchen')))}
 ${panel('Sold out',outs.length?wrapRows(outs.map(item=>row(esc(item.name),esc(item.category)))):empty('All listed menu items are in stock.'))}</div>`;
}
function tables(){
 const role=data.user.role,service=boss()||role==='waiter';
 const pending=data.orders.filter(order=>order.stage==='pending');
 return lead('Tables','Seating, first-order confirmations, and reusable table QR codes.',boss()?btn(icon('plus')+' Add table','table-form','primary'):'')+
 (pending.length?panel('QR orders awaiting confirmation','<p class="empty">Match the order number with the guest at their table before accepting.</p>'+grid(pending.map(order=>orderCard(order,service?[
  btn('Accept at table','approve','small primary',dataId(order.id)),btn('Reject','reject','small danger',dataId(order.id))]:[])),'', 'pending-grid')):'')+
 grid(data.tables.map(table=>{
  const visit=data.visits.find(row=>row.id===table.visit);
  const count=data.orders.filter(order=>order.visit&&order.visit===table.visit&&!['rejected','cancelled'].includes(order.stage)).length;
  const changes=service?(table.status==='available'?btn('Seat guests','seat','small primary',dataId(table.number)):
   table.status==='cleaning'?btn('Mark clean','clean','small primary',dataId(table.number)):
   btn('Take order','new-order','small primary',dataId(table.number))+(count===0?btn('End empty visit','empty-close','small',dataId(table.number)):'')):'';
  return `<article class="card"><div class="card-top"><span class="table-n">${table.number}</span>${pill(table.status)}</div><h3>Table ${table.number}</h3><p class="meta">${visit?esc(visit.waiter)+' · '+count+' orders':'Tap the QR button to view the menu link.'}</p><div class="actions">${changes}${btn(icon('qr')+' QR','qr','small',dataId(table.number))}</div></article>`;
 }), 'No tables configured.','tablegrid');
}
function linesView(lines){
 return `<ul>${lines.map(line=>`<li>${line.qty} × ${esc(line.name)}${line.extras.length||line.note?`<p class="meta">${esc([...line.extras,line.note].filter(Boolean).join(' · '))}</p>`:''}</li>`).join('')}</ul>`;
}
function orderCard(order,actions=[]){
 return `<article class="card"><div class="card-top"><div><h3>#${order.number} · ${esc(labelFor(order))}</h3><p class="meta">${esc(when(order.at))}</p></div>${pill(order.stage)}</div>${linesView(order.lines)}
 ${order.approvedBy?`<p class="meta">Accepted by ${esc(order.approvedBy)}</p>`:''}${actions.length?`<div class="actions">${actions.join('')}</div>`:''}</article>`;
}
function kitchen(){
 const role=data.user.role;
 const choices=['Active','Completed','All'];
 const orders=data.orders.filter(order=>!['pending','rejected'].includes(order.stage)&&(kitchenFilter==='All'||(kitchenFilter==='Active'?['accepted','preparing','ready'].includes(order.stage):!['accepted','preparing','ready'].includes(order.stage))));
 return lead('Kitchen','Prepare, hand off, and track accepted orders.')+seg(choices,kitchenFilter,'kitchen-filter')+
 grid(orders.map(order=>{
  const actions=[];
  const label={accepted:'Start preparing',preparing:'Mark ready'}[order.stage];
  if(label&&(boss()||role==='kitchen'))actions.push(btn(label,'advance','small primary',dataId(order.id)));
  if(order.stage==='ready'&&order.channel==='table'&&(boss()||role==='waiter'))actions.push(btn('Mark served','advance','small primary',dataId(order.id)));
  if(order.stage==='ready'&&order.channel==='takeaway'&&(boss()||role==='cashier'))actions.push(btn('Mark collected','advance','small primary',dataId(order.id)));
  if(boss()&&['accepted','preparing','ready'].includes(order.stage)&&!order.rider)actions.push(btn('Cancel order','cancel-form','small danger',dataId(order.id)));
  return orderCard(order,actions);
 }),'No orders in this view.');
}
function subjectLabel(subject){
 const visit=data.visits.find(row=>row.id===subject);
 const order=byId(subject);
 return visit?'Table '+visit.table:order?(labelFor(order)+' #'+order.number):'Order bill';
}
function bills(){
 const subjects=Object.entries(data.bills).filter(([,bill])=>bill.total>0||bill.paid>0);
 const items=subjects.filter(([,account])=>billFilter==='All'||(billFilter==='Open'?account.due>0:account.due===0));
 const cashier=data.user.role==='cashier'||boss();
 return lead('Bills','Record counter payments in PKR and print receipts.',cashier?btn(icon('plus')+' New order','new-order','primary'):'')+
 seg(['Open','Paid','All'],billFilter,'bill-filter')+
 panel('Order bills',listTable(['Bill','Total','Paid','Balance','Actions'],items.map(([id,bill])=>{
  const blocked=data.orders.some(order=>order.id===id&&order.collection&&!order.settled);
  return [esc(subjectLabel(id)),money(bill.total),money(bill.paid),money(bill.due),`<div class="actions">${cashier&&bill.due>0&&!blocked?btn('Record payment','payment-form','small primary',dataId(id)):''}${bill.paid>0?btn('Receipt','receipt','small',dataId(id)):''}${data.user.finance&&bill.paid>0?btn('Refund','refund-form','small',dataId(id)):''}</div>`];
 }),'No bills in this view.'));
}
function deliveries(){
 const role=data.user.role,orders=data.orders.filter(order=>order.channel==='delivery'&&!['cancelled','rejected'].includes(order.stage));
 if(role==='rider')return lead('My deliveries','Update pickup, delivery and any cash collected.')+deliveryCards(orders);
 return lead('Deliveries','Assign riders and track pickup, drop-off, and cash handover.',role==='cashier'||boss()?btn(icon('plus')+' New delivery','new-delivery','primary'):'')+deliveryCards(orders);
}
function deliveryCards(orders){
 return grid(orders.map(order=>{
  const actions=[];
  if(boss()&&order.stage==='ready')actions.push(btn(order.rider?'Reassign rider':'Assign rider','assign-form','small primary',dataId(order.id)));
  if(data.user.role==='rider'&&order.stage==='ready')actions.push(btn('Mark picked up','delivery-step','small primary',dataId(order.id)));
  if(data.user.role==='rider'&&order.stage==='picked-up')actions.push(btn('Mark delivered','delivery-form','small primary',dataId(order.id)));
  if(data.user.finance&&order.collection&&!order.settled)actions.push(btn('Confirm cash handover','handover','small primary',dataId(order.id)));
  return `<article class="card"><div class="card-top"><h3>Delivery #${order.number}</h3>${pill(order.stage)}</div><p>${esc(order.customer)} · ${esc(order.phone)}</p><p class="meta">${esc(order.address)}</p><p class="meta">${esc(order.riderName??'Unassigned')}${order.collection?' · '+money(order.collection)+(order.settled?' handed over':' to hand over'):''}</p>
  ${data.user.role==='rider'&&['ready','picked-up'].includes(order.stage)?`<strong>Collect ${money(data.bills[order.id]?.due??0)}</strong>`:''}${linesView(order.lines)}<div class="actions">${actions.join('')}</div></article>`;
 }),'No deliveries to show.');
}
function menus(){
 return lead('Menu & stock','Set prices, add-ons, and the number of servings you can sell.',btn(icon('plus')+' Add menu item','menu-form','primary'))+
 grid(data.menu.map(item=>`<article class="card"><div class="card-top"><div><h3>${esc(item.name)}</h3><p class="meta">${esc(item.category)}</p></div>${pill(!item.on?'Hidden':item.stock?'Available':'Sold out')}</div><p class="meta">${esc(item.description)}</p><strong>${item.stock} servings · ${money(item.price)}</strong>
 <div class="actions">${btn('Adjust stock','stock-form','small primary',dataId(item.id))}${btn('Edit item','menu-form','small',dataId(item.id))}</div></article>`),'Add your first menu item.')+
 panel('Stock activity',listTable(['Item','Change','Remaining','Reason','By','Time'],data.stockLog.map(log=>[esc(log.item),(log.delta>0?'+':'')+log.delta,log.remaining??'—',esc(log.reason),esc(log.actor),esc(when(log.at))]),'No stock adjustments recorded.'));
}
function team(){
 const tabs=['Employees','Schedule','Attendance'];
 let content;
 if(teamPage==='Employees'){
  content=grid(data.employees.map(employee=>{
   const mayEdit=data.user.role==='admin'||['waiter','kitchen','cashier','rider'].includes(employee.role);
   return `<article class="card"><div class="card-top"><h3>${esc(employee.name)}</h3>${pill(employee.active?'Active':'Inactive')}</div><p class="meta">${esc(roleName[employee.role])} · ${esc(employee.email)}</p>
   ${data.user.payroll?`<strong>${money(employee.salary)} / month</strong>`:''}
   <div class="actions">${mayEdit?btn('Edit employee','employee-form','small',dataId(employee.id)):''}${data.user.payroll?btn('Record salary','payroll-form','small',dataId(employee.id)):''}</div></article>`;
  }),'No employee accounts yet.');
 }else if(teamPage==='Schedule'){
  content=panel('Scheduled shifts',listTable(['Employee','Date','Starts','Ends'],data.shifts.map(shift=>[esc(shift.name),esc(shift.date),esc(shift.start),esc(shift.end)]),'No scheduled shifts.'),btn('Schedule shift','shift-form','small primary'));
 }else{
  content=panel('Attendance',listTable(['Employee','Clocked in','Clocked out'],data.attendance.map(record=>[esc(record.name),esc(when(record.at)),record.out?esc(when(record.out)):'On shift']),'No attendance entries.'));
 }
 return lead('Team','Manage employee accounts, schedules and attendance.',teamPage==='Employees'?btn(icon('plus')+' Add employee','employee-form','primary'):'')+seg(tabs,teamPage,'team-tab')+content;
}
const dayOf=value=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value));
function finance(){
 const todayRows=data.ledger.filter(entry=>dayOf(entry.at)===data.today);
 const sales=todayRows.filter(entry=>entry.amount>0).reduce((sum,entry)=>sum+entry.amount,0);
 const refunds=-todayRows.filter(entry=>entry.amount<0).reduce((sum,entry)=>sum+entry.amount,0);
 const expenses=data.expenses.filter(entry=>entry.status==='Approved'&&dayOf(entry.reviewedAt)===data.today).reduce((sum,entry)=>sum+entry.amount,0);
 const demand=new Map();
 for(const order of data.orders.filter(order=>['accepted','preparing','ready','served','collected','delivered','picked-up'].includes(order.stage)&&dayOf(order.at)===data.today)){
  for(const line of order.lines)demand.set(line.name,(demand.get(line.name)??0)+line.qty);
 }
 const popular=[...demand.entries()].sort((left,right)=>right[1]-left[1]).slice(0,5);
 return lead('Finance','Sales, refunds, operating expenses, and payment records.',boss()?btn('Log expense','expense-form','primary'):'')+
 `<div class="metrics">${metric('Sales today',money(sales),'cash')}${metric('Refunds today',money(refunds),'cash')}${metric('Approved expenses today',money(expenses),'cash')}${metric('Net operating movement',money(sales-refunds-expenses),'dash')}</div>`+
 panel('Payment ledger',listTable(['Time','Bill','Amount','Method','Recorded by'],data.ledger.slice(0,100).map(entry=>[esc(when(entry.at)),esc(subjectLabel(entry.subject)),money(entry.amount),esc(entry.method),esc(entry.actor)]),'No payments yet.'))+
 panel('Expenses',listTable(['Description','Amount','Status','Entered by','Reviewed by','Actions'],data.expenses.map(entry=>[esc(entry.name),money(entry.amount),pill(entry.status),esc(entry.actor),esc(entry.approvedBy??'—'),data.user.finance&&entry.status==='Pending'?btn('Approve','expense-approve','small primary',dataId(entry.id))+' '+btn('Reject','expense-reject','small',dataId(entry.id)):'']),'No expenses recorded.'))+
 panel('Popular today',popular.length?wrapRows(popular.map(([name,count])=>row(esc(name),'',count+' servings'))):empty('No accepted orders today.'))+
 panel('Register counts',registerCounts(data.reconciliations))+
 panel('Activity log',listTable(['Time','Action','Recorded by'],data.audit.map(entry=>[esc(when(entry.at)),esc(entry.action.replaceAll('-',' ')),esc(entry.actor)]),'No recent staff actions.'));
}
function payroll(){
 return lead('Payroll','Review salary payments and record each employee’s monthly salary.',btn('Record salary','payroll-form','primary'))+
 panel('Salary history',listTable(['Employee','Pay period','Amount','Method','Recorded by','Time'],data.payroll.map(entry=>[esc(entry.name),esc(entry.period),money(entry.amount),esc(entry.method),esc(entry.actor),esc(when(entry.at))]),'No salary payments recorded.'));
}
function registerCounts(records){
 return listTable(['Cashier','Date','Expected','Counted','Difference','Review'],(records??[]).map(entry=>[esc(entry.name),esc(entry.date),money(entry.expected),money(entry.counted),money(entry.difference),entry.reviewedBy?esc(entry.reviewedBy):data.user.finance?btn('Confirm count','cash-review','small primary',dataId(entry.id)):'Awaiting review']),'No end-of-day cash counts.');
}
function shift(){
 const open=data.attendance.find(entry=>entry.employee===data.user.id&&!entry.out);
 const own=data.shifts.filter(row=>row.employee===data.user.id);
 const closeButton=data.user.role==='cashier'&&!data.reconciliations?.some(row=>row.date===data.today)?btn('Close cash register','cash-close-form',''):'';
 return lead('My shift',open?'You are currently clocked in.':'You are currently clocked out.',btn(icon('time')+(open?' Clock out':' Clock in'),'clock','primary')+closeButton)+
 (data.user.role==='cashier'?panel('My register counts',registerCounts(data.reconciliations)):'')+
 panel('My schedule',listTable(['Date','Starts','Ends'],own.map(row=>[esc(row.date),esc(row.start),esc(row.end)]),'No shifts scheduled.'))+
 panel('My attendance',listTable(['Clocked in','Clocked out'],data.attendance.filter(row=>row.employee===data.user.id).map(row=>[esc(when(row.at)),row.out?esc(when(row.out)):'On shift']),'No attendance logged.'));
}
const pages={Overview:overview,Tables:tables,Kitchen:kitchen,Bills:bills,Deliveries:deliveries,Menu:menus,Team:team,Finance:finance,Payroll:payroll,Shift:shift};
function staffRender(){
 const user=data.user,links=[...navigation[user.role]];
 if(user.role==='manager'&&user.payroll)links.splice(links.indexOf('Shift'),0,'Payroll');
 if(!links.includes(page))page=links[0];
 app.innerHTML=`<div class="shell"><aside class="sidebar">${brand('Restaurant management')}<nav class="nav" aria-label="Workspace">${links.map(name=>`<button data-action="nav" ${dataId(name)} ${page===name?'aria-current="page"':''}>${icon(navIcons[name])}${name==='Menu'?'Menu & stock':name}</button>`).join('')}</nav><div class="sidebar-bottom">${esc(roleName[user.role])}</div></aside>
 <main><header class="top"><div><span class="meta">Workspace / </span><strong>${page}</strong></div><div class="actions"><span class="meta">${esc(user.name)}</span>${user.role==='cashier'?btn('Log expense','expense-form','small'):''}${btn('Sign out','logout','small')}</div></header><div class="wrap">${pages[page]()}</div></main></div>`;
}
function guestRender(){
 const categories=['All',...new Set(data.menu.map(item=>item.category))];
 if(!categories.includes(category))category='All';
 const menu=data.menu.filter(item=>category==='All'||item.category===category);
 const content=guestPage==='My orders'?grid(data.orders.map(order=>`<article class="card"><div class="card-top"><h3>Order #${order.number}</h3>${pill(order.stage)}</div>${linesView(order.lines)}<strong>${money(cost(order.lines))}</strong></article>`),'Your orders will appear after you place them.')+
 (data.orders.some(order=>order.stage==='pending')?'<p class="status-text">Your waiter will confirm your first order at the table.</p>':''):
 seg(categories,category,'category')+grid(menu.map(item=>`<article class="card menu-card"><div class="card-top"><h3>${esc(item.name)}</h3><strong>${money(item.price)}</strong></div><p class="muted">${esc(item.description)}</p>
 <div class="actions">${item.available?btn(icon('plus')+' Add','guest-item','small primary',dataId(item.id)+(data.visit?'':' disabled')):pill('Sold out')}</div></article>`),'The menu is currently empty.');
 app.innerHTML=`<header class="darkbar"><div class="dark-inner">${brand('Table menu')}<span class="pill gold">Table ${tableNumber}</span></div></header><main class="mobile-wrap">
 <section class="hero"><div><h2>Order from your table</h2><p>Choose what you’d like and pay at the counter.</p></div></section>
 ${data.visit?'':'<p class="status-text">You can browse the menu. Ask your waiter to open the table when you’re seated.</p>'}
 <br>${seg(['Menu','My orders'],guestPage,'guest-page')}${content}
 ${cart.length?`<div class="cart-bar"><div><strong>${quantity(cart)} items</strong><p class="meta">${money(cost(cart))}</p></div>${btn('Review order','cart','primary')}</div>`:''}</main>`;
}
function qrDialog(id){
 const url=new URL('/table/'+Number(id),location.origin).href;
 openDialog('Table '+id+' QR code',`<div class="form"><p>Print this code for Table ${id}. Customers use it for every visit.</p><div class="qr" id="qr-code" role="img" aria-label="Permanent QR code for Table ${id}"></div><p class="meta">${esc(url)}</p><div class="dialog-end"><a class="btn" target="_blank" rel="noopener" href="${esc(url)}">Open menu</a>${btn('Print QR','print','primary')}</div></div>`);
 if(window.makeGuestQr)document.querySelector('#qr-code').innerHTML=window.makeGuestQr(url);
}
function itemOptions(item){
 return item?.options.map(([label,price])=>`<label class="field check"><input type="checkbox" name="extra" value="${esc(label)}">${esc(label)}${price?' · +'+money(price):''}</label>`).join('')??'';
}
function cartLine(item,fields){
 const extras=fields.getAll('extra');
 return {item:item.id,name:item.name,qty:Number(fields.get('qty')),extras,note:fields.get('note')??'',unit:item.price+item.options.filter(option=>extras.includes(option[0])).reduce((sum,option)=>sum+option[1],0)};
}
function guestItem(id){
 const item=data.menu.find(row=>row.id===id);
 openDialog(item.name,form('guest-add',id,`<p>${esc(item.description)}</p><strong>${money(item.price)}</strong>${field('Quantity',reqInput('qty',1,'type="number" min="1" max="40"'))}${itemOptions(item)}${field('Special instructions',input('note','maxlength="150"'))}`,'Add to order'));
}
function draftLines(lines,remove){
 return lines.map((line,index)=>`<div class="cart-line"><div><strong>${line.qty} × ${esc(line.name)}</strong><p class="meta">${esc([...line.extras,line.note].filter(Boolean).join(' · '))}</p></div><div><strong class="no-wrap">${money(line.unit*line.qty)}</strong><br>${btn('Remove',remove,'small',dataId(index))}</div></div>`).join('');
}
function cartDialog(){
 if(!cart.length){dialog.close();return;}
 openDialog('Review order',form('guest-order','',draftLines(cart,'remove-guest')+`<strong>Total · ${money(cost(cart))}</strong><p class="meta">${data.approved?'This order goes straight to the kitchen.':'Your waiter will confirm your first order.'}</p>`,'Place order'));
}
function buildDraft(id='',delivery=false){
 staffDraft={request:crypto.randomUUID(),lines:[],channel:id?'table':delivery?'delivery':'takeaway',table:id,customer:'',phone:'',address:'',item:''};
 staffDialog();
}
function staffDialog(){
 const draft=staffDraft;
 const selectable=data.menu.filter(item=>item.on&&item.stock>0);
 const item=selectable.find(row=>row.id===draft.item)??selectable[0];
 const tableOptions=data.tables.filter(row=>row.status==='seated').map(row=>opt('Table '+row.number,row.number,draft.table)).join('');
 const channels=data.user.role==='waiter'?['table']:['table','takeaway','delivery'];
 openDialog('New staff order',`<form class="form" data-form="staff-order">
 ${field('Order type',select('channel',channels.map(channel=>opt(channel==='table'?'Dine-in':channel==='delivery'?'Delivery':'Takeaway',channel,draft.channel)).join('')))}
 ${draft.channel==='table'?field('Table',select('table',opt('Select seated table','',draft.table)+tableOptions)):field('Customer name',input('customer',`maxlength="80" value="${esc(draft.customer)}"`))}
 ${draft.channel==='delivery'?field('Phone',input('phone',`maxlength="30" value="${esc(draft.phone)}"`))+field('Delivery address',input('address',`maxlength="250" value="${esc(draft.address)}"`)):''}
 <div class="inline-editor">
 ${selectable.length?field('Menu item',select('item',selectable.map(product=>opt(product.name+' · '+product.stock+' left',product.id,item?.id)).join('')))+field('Quantity',reqInput('qty',1,'type="number" min="1" max="40"'))+
 `<div id="line-extras">${itemOptions(item)}</div>`+field('Special instructions',input('note','maxlength="150"'))+btn('Add line','staff-add','small'):'<p class="muted">No menu items in stock.</p>'}</div>
 ${draftLines(draft.lines,'remove-staff')}<strong>Total · ${money(cost(draft.lines))}</strong><p class="error" role="alert"></p>
 <div class="dialog-end">${btn('Cancel','close')}<button class="btn primary" type="submit" ${draft.lines.length?'':'disabled'}>Send to kitchen</button></div></form>`);
}
function preserveDraft(fields){
 const values=Object.fromEntries(fields);
 for(const key of ['channel','table','customer','phone','address','item'])if(values[key]!==undefined)staffDraft[key]=values[key];
}
function employeeModal(id){
 const employee=data.employees.find(row=>row.id===id);
 const admin=data.user.role==='admin';
 const roleOptions=Object.entries(roleName).filter(([role])=>admin||['waiter','cashier','kitchen','rider'].includes(role));
 openDialog(employee?'Edit '+employee.name:'Add employee',form('employee',id,
 field('Full name',reqInput('name',employee?.name,'maxlength="80"'))+
 field('Work email',reqInput('email',employee?.email,'type="email" maxlength="254"'))+
 field('Employee role',select('role',roleOptions.map(([role,name])=>opt(name,role,employee?.role??'waiter')).join('')))+
 field(employee?'New password (optional)':'Initial password',input('password',`type="password" autocomplete="new-password" minlength="14" maxlength="256" ${employee?'':'required'}`))+
 (data.user.payroll?field('Monthly salary in PKR',reqInput('salary',employee?.salary??0,'type="number" min="0" max="10000000"')):'')+
 check('Sign-in enabled','active',employee?.active??true)+
 (admin?`<div id="manager-grants" ${employee?.role==='manager'?'':'hidden'}>${check('Allow manager to approve finance actions','finance',employee?.finance)}${check('Allow manager to view salaries and record payroll','payroll',employee?.payroll)}</div>`:''),
 employee?'Save employee':'Add employee'));
}
function payrollModal(id){
 const employee=data.employees.find(row=>row.id===id);
 openDialog('Record salary payment',form('payroll','',
 field('Employee',select('employee',opt('Select employee','',employee?.id)+data.employees.map(row=>opt(row.name,row.id,employee?.id)).join('')))+
 field('Pay period',reqInput('period',today().slice(0,7),'type="month"'))+
 field('Amount in PKR',reqInput('amount',employee?.salary||'','type="number" min="1" max="10000000"'))+
 field('Payment method',paymentMethods()),'Record payment'));
}
function shiftModal(){
 openDialog('Schedule a shift',form('shift','',
 field('Employee',select('employee',opt('Select employee','')+data.employees.filter(row=>row.active).map(row=>opt(row.name,row.id)).join('')))+
 field('Date',reqInput('date',today(),'type="date"'))+`<div class="form-grid">${field('Start',reqInput('start','12:00','type="time"'))}${field('End',reqInput('end','20:00','type="time"'))}</div>`,'Save shift'));
}
function menuModal(id){
 const item=data.menu.find(row=>row.id===id);
 openDialog(item?'Edit '+item.name:'Add menu item',form('menu',id,
 field('Name',reqInput('name',item?.name,'maxlength="70"'))+
 `<div class="form-grid">${field('Category',reqInput('category',item?.category,'placeholder="e.g. Burgers" maxlength="40"'))}${field('Price in PKR',reqInput('price',item?.price??0,'type="number" min="0" max="100000"'))}</div>`+
 field('Description',`<textarea name="description" rows="2" maxlength="220">${esc(item?.description)}</textarea>`)+
 field('Add-ons (one per line, e.g. Extra cheese:100)',`<textarea name="options" rows="3" maxlength="800">${esc(item?.options.map(option=>option.join(':')).join('\n'))}</textarea>`)+
 check('Show on the menu','on',item?.on??true),'Save item'));
}
function stockModal(id){
 const item=data.menu.find(row=>row.id===id);
 openDialog('Adjust stock · '+item.name,form('stock',id,`<p>${item.stock} servings available. Use a positive quantity to restock or a negative quantity to remove servings.</p>`+
 field('Quantity change',reqInput('delta','','type="number" min="-100000" max="100000"'))+
 field('Reason',reqInput('reason','Restock','maxlength="100"')),'Save stock'));
}
function paymentModal(id,refund=false){
 const account=data.bills[id];
 openDialog((refund?'Record refund · ':'Record payment · ')+subjectLabel(id),form(refund?'refund':'pay',id,
 `<p>${refund?'Recorded payments':'Balance due'} · <strong>${money(refund?account.paid:account.due)}</strong></p>`+
 field('Amount in PKR',reqInput('amount',refund?'':account.due,`type="number" min="1" max="${refund?account.paid:account.due}"`))+
 field('Payment method',paymentMethods())+(refund?field('Reason',reqInput('reason','','maxlength="160"')):''),'Save'));
}
function receipt(id){
 const account=data.bills[id];
 const items=data.orders.filter(order=>(order.visit??order.id)===id&&!['cancelled','pending','rejected'].includes(order.stage)).flatMap(order=>order.lines);
 openDialog('Receipt · '+subjectLabel(id),`<div class="form">${linesView(items)}<p>Total · <strong>${money(account.total)}</strong></p><p>Paid · <strong>${money(account.paid)}</strong></p><p>Balance · <strong>${money(account.due)}</strong></p><div class="dialog-end">${btn('Print receipt','print','primary')}</div></div>`);
}
async function apply(action,message){
 const result=await api(action);
 revision++;
 if(action.type==='logout'){data=null;page=null;showAuth();return;}
 data=result;
 if(dialog.open)dialog.close();
 if(guest)guestRender();else staffRender();
 if(message)note(message);
}
const quick=(type,field='id',parse=value=>value)=>id=>apply({type,[field]:parse(id)},'Saved.');
const actions={
 nav:name=>{page=name;staffRender();window.scrollTo(0,0);},
 'team-tab':name=>{teamPage=name;staffRender();},
 'bill-filter':name=>{billFilter=name;staffRender();},
 'kitchen-filter':name=>{kitchenFilter=name;staffRender();},
 'guest-page':name=>{guestPage=name;guestRender();},
 category:name=>{category=name;guestRender();},
 qr:qrDialog,close:()=>dialog.close(),print:()=>window.print(),
 logout:()=>apply({type:'logout'}),
 clock:()=>apply({type:'clock'},'Shift attendance updated.'),
 seat:quick('seat','table',Number),clean:quick('clean','table',Number),'empty-close':quick('empty-close','table',Number),
 approve:quick('approve'),reject:quick('reject'),advance:quick('advance'),handover:quick('handover'),
 'delivery-step':id=>apply({type:'delivery-step',id},'Pickup recorded.'),
 'expense-approve':id=>apply({type:'expense-review',id,status:'Approved'},'Expense approved.'),
 'expense-reject':id=>apply({type:'expense-review',id,status:'Rejected'},'Expense rejected.'),
 'guest-item':guestItem,cart:cartDialog,
 'remove-guest':index=>{cart.splice(Number(index),1);guestRequest='';guestRender();cartDialog();},
 'new-order':id=>buildDraft(id),'new-delivery':()=>buildDraft('',true),
 'staff-add':()=>{
  const fields=new FormData(dialog.querySelector('form'));
  preserveDraft(fields);
  const item=data.menu.find(row=>row.id===staffDraft.item);
  const line=item?cartLine(item,fields):null;
  if(!line||!Number.isInteger(line.qty)||line.qty<1||line.qty>40){note('Enter a quantity from 1 to 40.');return;}
  staffDraft.lines.push(line);staffDialog();
 },
 'remove-staff':index=>{preserveDraft(new FormData(dialog.querySelector('form')));staffDraft.lines.splice(Number(index),1);staffDialog();},
 'table-form':()=>openDialog('Add a table',form('table','',field('Table number',reqInput('table','','type="number" min="1" max="9999"')),'Add table')),
 'menu-form':menuModal,'stock-form':stockModal,'employee-form':employeeModal,'payroll-form':payrollModal,'shift-form':shiftModal,
 'payment-form':id=>paymentModal(id),'refund-form':id=>paymentModal(id,true),receipt,
 'cancel-form':id=>openDialog('Cancel order #'+byId(id).number,form('cancel',id,field('Cancellation or waste reason',reqInput('reason','','maxlength="160"')),'Cancel order')),
 'assign-form':id=>{
  const order=byId(id);
  const riders=data.employees.filter(row=>row.active&&row.role==='rider');
  openDialog('Assign delivery #'+order.number,form('assign',id,field('Rider',select('rider',opt('Select rider','')+riders.map(row=>opt(row.name,row.id,order.rider)).join(''))),'Assign rider'));
 },
 'delivery-form':id=>{
  const due=data.bills[id]?.due??0;
  openDialog('Confirm delivery #'+byId(id).number,form('delivery-step',id,field('Cash collected in PKR',reqInput('collection',due,`type="number" min="0" max="${due}"`)),'Mark delivered'));
 },
 'cash-review':quick('cash-review'),
 'cash-close-form':()=>openDialog('Close cash register',form('cash-close','', '<p>Enter the cash taken for this account today, excluding the opening float. Closing locks additional cash payments for this account today.</p>'+field('Cash counted in PKR',reqInput('counted','','type="number" min="0" max="10000000"')),'Submit count')),
 'expense-form':()=>openDialog('Log an expense',form('expense','',field('Description',reqInput('name','','maxlength="120"'))+
  field('Amount in PKR',reqInput('amount','','type="number" min="1" max="10000000"')),'Submit expense'))
};
document.addEventListener('click',async event=>{
 const button=event.target.closest('button[data-action]');
 if(!button||button.disabled||working)return;
 const handler=actions[button.dataset.action];
 if(!handler)return;
 working=true;
 try{await handler(button.dataset.id);}catch(error){note(error.message);}finally{working=false;}
});
document.addEventListener('change',event=>{
 const element=event.target,form=element.form;
 if(!form)return;
 if(form.dataset.form==='staff-order'){
  if(element.name==='channel'){preserveDraft(new FormData(form));staffDialog();}
  if(element.name==='item')document.querySelector('#line-extras').innerHTML=itemOptions(data.menu.find(row=>row.id===element.value));
 }
 if(form.dataset.form==='employee'&&element.name==='role'){
  const grants=document.querySelector('#manager-grants');
  if(grants)grants.hidden=element.value!=='manager';
 }
 if(form.dataset.form==='payroll'&&element.name==='employee'){
  const employee=data.employees.find(row=>row.id===element.value);
  form.elements.amount.value=employee?.salary||'';
 }
});
document.addEventListener('submit',async event=>{
 const element=event.target;
 if(!element.matches('[data-form]'))return;
 event.preventDefault();
 if(working)return;
 working=true;
 const {form:type,id}=element.dataset;
 const fields=new FormData(element), values=Object.fromEntries(fields);
 const submit=element.querySelector('[type=submit]');
 if(submit)submit.disabled=true;
 try{
  if(type==='guest-add'){
   const item=data.menu.find(row=>row.id===id);
   cart.push(cartLine(item,fields));guestRequest='';
   dialog.close();guestRender();note('Added to your order.');return;
  }
  if(type==='guest-order'){
   guestRequest||=crypto.randomUUID();
   const result=await api({type,visit:data.visit,lines:cart,request:guestRequest});
   data=result;revision++;cart=[];guestRequest='';guestPage='My orders';dialog.close();guestRender();
   note(data.approved?'Order sent to the kitchen.':'Waiting for staff confirmation.');return;
  }
  if(type==='staff-order'){
   preserveDraft(fields);
   await apply({type,request:staffDraft.request,lines:staffDraft.lines,channel:staffDraft.channel,table:Number(staffDraft.table),customer:staffDraft.customer,phone:staffDraft.phone,address:staffDraft.address},'Order sent to the kitchen.');
   staffDraft=null;return;
  }
  const params={type,id,...values};
  for(const key of ['table','price','delta','salary','amount','collection','counted'])if(Object.hasOwn(params,key))params[key]=Number(params[key]);
  if(['pay','refund'].includes(type))params.subject=id;
  if(['shift','payroll'].includes(type))params.id=values.employee;
  if(type==='employee')for(const key of ['active','finance','payroll'])params[key]=fields.has(key);
  if(type==='menu'){
   params.on=fields.has('on');
   params.options=values.options.split('\n').filter(line=>line.trim()).map(line=>{
    const index=line.lastIndexOf(':');
    if(index<1||!line.slice(index+1).trim())throw new Error('Use Name:Price for each add-on.');
    return [line.slice(0,index),Number(line.slice(index+1))];
   });
  }
  await apply(params,type==='login'?'':'Saved.');
 }catch(error){element.querySelector('.error').textContent=error.message;}
 finally{working=false;if(submit)submit.disabled=false;}
});
async function init(){
 try{data=await api();if(guest)guestRender();else staffRender();}
 catch(error){
  if(guest)app.innerHTML=`<main class="loading"><h1>Menu unavailable</h1><p class="muted">${esc(error.message)}</p></main>`;
  else showAuth(error.status===401?'':error.message);
 }
 setInterval(async()=>{
  if(!data||working||polling||dialog.open||document.hidden||document.activeElement?.matches('input,textarea,select'))return;
  polling=true;
  const previous=revision;
  try{
   const next=await api();
   if(working||dialog.open||previous!==revision||JSON.stringify(data)===JSON.stringify(next))return;
   if(guest&&data.visit!==next.visit){cart=[];guestRequest='';guestPage='Menu';}
   data=next;
   if(guest)guestRender();else staffRender();
  }catch(error){if(!guest&&error.status===401){data=null;page=null;showAuth(error.message);}}
  finally{polling=false;}
 },4000);
}
init();
