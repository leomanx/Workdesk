let reviewMonday=null
function weeklyData(offset=0){
 const start=(reviewMonday??weekStart(sampleDay))+offset*7
 const key=isoDay(start),end=isoDay(start+6)
 const ids=activeIds().sort((a,b)=>(cards[a].due||'9999').localeCompare(cards[b].due||'9999'))
 const due=ids.filter(i=>cards[i].due>=key&&cards[i].due<=end)
 const done=due.filter(i=>cards[i].status===3)
 const carried=ids.filter(i=>cards[i].due&&cards[i].due<key&&cards[i].status!==3)
 const state=details.weeks?.[key]||{focus:[],note:''}
 return {key,start,end,ids,due,done,carried,focus:state.focus.filter(i=>ids.includes(i)),note:state.note}
}
function changeWeek(delta){
 const start=weeklyData().start
 reviewMonday=delta===0?null:start+delta*7
 render()
}
function chooseFocus(next=false){
 const w=weeklyData(next?1:0)
 if(next)w.ids=w.ids.filter(i=>cards[i].status!==3||w.focus.includes(i))
 detail.className='coordModal'
 detail.innerHTML=`<form><div class="flex"><h2>Focus for ${next?"next":"this"} week</h2><button type="button" onclick="detail.close()">Cancel</button></div><p>Select up to three tasks. Their dates stay the same.</p><div class="choices" style="max-height:48vh">${w.ids.map(i=>`<label><input type="checkbox" name="focus" value="${i}" ${w.focus.includes(i)?'checked':''}>${code(i)} · ${esc(cards[i].title)} <small>${states[cards[i].status]}</small></label>`).join('')||'No active tasks'}</div><button class="primary">Save focus</button></form>`
 const f=detail.querySelector('form')
 f.onchange=()=>{
  const full=f.querySelectorAll(':checked').length>=3
  f.querySelectorAll('input').forEach(el=>el.disabled=full&&!el.checked)
 }
 f.onchange()
 f.onsubmit=e=>{
  e.preventDefault()
  const focus=new FormData(f).getAll('focus').map(Number)
  ;(details.weeks??={})[w.key]={focus,note:w.note}
  detail.close();save()
 }
 detail.showModal()
}
function keepReflection(value){
 const {key,focus}=weeklyData()
 ;(details.weeks??={})[key]={focus,note:value}
}
function convertCapture(i,issue){
 if(issue)editCoord('',0,'',-1,i)
 else writeNote('','',false,i)
 const input=detail.querySelector('form').elements[issue?'title':'body']
 input.value=inbox[i];input.focus()
}
let previousDates=[]
function rememberDates(){previousDates=cards.map(c=>c.due)}
function trackDates(){
 cards.forEach((c,i)=>{
  const old=previousDates[i]
  if(!old||old===c.due)return
  const key=isoDay(weekStart(dayNo(old)))
  const dates=c.originalDue??={}
  dates[key]??=old
  if(dates[key]===c.due)delete dates[key]
 })
 rememberDates()
}
function waitingIssues(){
 return coordItems().filter(r=>[0,5].includes(r.t)&&r.status!==3&&(r.status===2||r.t===5&&r.status===1||r.owner)).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'))
}
function waitingList(items){
 return items.map(r=>issueLine(r)+(linkedTasks(r).length?'<div class="tools">'+linkedTasks(r).map(i=>'<button onclick="task('+i+')">'+code(i)+' · '+states[cards[i].status]+'</button>').join('')+'</div>':'')).join('')
}
function daily(){
 const ids=activeIds(),open=ids.filter(i=>cards[i].status!==3)
 const late=open.filter(i=>cards[i].due&&cards[i].due<today)
 const now=open.filter(i=>cards[i].due>=today&&(cards[i].due===today||cards[i].start&&cards[i].start<=today))
 const later=open.filter(i=>cards[i].due>today&&!now.includes(i)).sort((a,b)=>cards[a].due.localeCompare(cards[b].due))
 const finished=ids.filter(i=>cards[i].status===3&&cards[i].completedOn===today)
 const waiting=waitingIssues()
 const fold=(label,list)=>list.length?'<details class="box"><summary>'+label+' · '+list.length+'</summary>'+list.map(i=>row(i)).join('')+'</details>':''
 return `<div class="weekLayout"><div>
 ${late.length?'<section class="box"><h3>Overdue · '+late.length+'</h3>'+late.map(i=>row(i)).join('')+'</section>':''}
 <section class="box"><div class="flex"><h3>Today · ${fmt(today)}</h3><button class="primary" onclick="task(-1)">＋ Task</button></div>${now.map(i=>row(i)).join('')||'<p>No other tasks due today.</p>'}</section>
 ${fold('Completed today',finished)}${fold('Upcoming',later)}${fold('Unscheduled',open.filter(i=>!cards[i].due))}
 </div><div>${waiting.length?'<section class="box"><h3>Follow up with · '+waiting.length+'</h3>'+waitingList(waiting)+'</section>':''}
 <div class="tools"><button onclick="go(6)">Inbox · ${pendingCaptures(inbox,details.inboxMeta)}</button><button onclick="go(13)">Weekly Review →</button></div></div></div>`
}
function reviewStats(w){
 const finished=w.ids.filter(i=>cards[i].status===3&&cards[i].completedOn>=w.key&&cards[i].completedOn<=w.end)
 const moved=w.ids.filter(i=>cards[i].originalDue?.[w.key]&&cards[i].due>w.end)
 const late=w.ids.filter(i=>cards[i].status!==3&&cards[i].due&&cards[i].due<today)
 return {finished,moved,late}
}
function weeklyReview(){
 const w=weeklyData(),{finished,moved,late}=reviewStats(w),waiting=waitingIssues()
 const list=(ids,sub)=>ids.map(i=>`<button class="row" onclick="task(${i})"><div><b>${esc(cards[i].title)}</b><p>${code(i)} · ${esc(sub?sub(cards[i]):fmt(cards[i].due))}</p></div>${badge(states[cards[i].status],[0,1,3,2][cards[i].status])}</button>`).join('')
 const section=(title,n,content,open=false)=>`<details class="reviewGroup" ${n&&open?'open':''}><summary>${title} · ${n}</summary>${content||'<p>None</p>'}</details>`
 const next=isoDay(w.start+7),focus=(details.weeks?.[next]?.focus||[]).filter(i=>w.ids.includes(i))
 return `<div class="flex weekNav"><h2>${shortDay(w.start)} – ${calendarFmt(w.end)}</h2><div class="tools"><button aria-label="Previous week" onclick="changeWeek(-1)">‹</button><button onclick="liveWeek()">This week</button><button aria-label="Next week" onclick="changeWeek(1)">›</button></div></div>
 <div class="weekLayout"><div><section class="box">
 ${section('Completed this week',finished.length,list(finished,c=>'Done '+fmt(c.completedOn)))}
 ${section('Rescheduled to later weeks',moved.length,list(moved,c=>fmt(c.originalDue[w.key])+' → '+fmt(c.due)),true)}
 ${section('Due this week',w.due.length,list(w.due))}
 </section><section class="box"><h3>Open now</h3>
 ${section('Overdue',late.length,list(late),true)}
 ${section('Follow up with',waiting.length,waitingList(waiting),true)}
 <button class="row" onclick="go(6)">Unprocessed Inbox · ${pendingCaptures(inbox,details.inboxMeta)} →</button></section></div>
 <div><section class="box"><div class="flex"><h3>Next week focus</h3><button onclick="chooseFocus(true)">Choose tasks</button></div>${list(focus)||'<p>Choose up to three priorities.</p>'}
 <details><summary>This week’s focus · ${w.focus.length}</summary>${list(w.focus)}<button onclick="chooseFocus()">Edit focus</button></details></section>
 <section class="box"><h3>Weekly note</h3><textarea aria-label="Weekly note" rows="4" placeholder="What needs attention next week?" oninput="keepReflection(this.value)" onchange="save(false)">${esc(w.note)}</textarea></section>${growthReview(w)}</div></div>
 <details class="box"><summary>Related cards & earlier notes</summary>${connections('W51')}${recordPanel('W51','')}</details>`
}
window.addEventListener('hashchange',()=>{if(location.hash==='#weekly-review')go(13);if(location.hash==='#productivity')go(5)})

function pendingCaptures(items,meta){
 return items.filter((_,i)=>!meta?.[i]?.done).length
}
function addCapture(text){
 inbox.unshift(text)
 ;(details.inboxMeta??=[]).unshift({createdAt:new Date().toISOString(),done:false})
 save()
}
function removeCapture(i){
 inbox.splice(i,1)
 details.inboxMeta?.splice(i,1)
 save()
}
function reopenCapture(i){
 details.inboxMeta[i].done=false
 save()
}
function captureText(text,meta){
 const stamp=meta?.createdAt?new Date(meta.createdAt).toLocaleString('en-GB',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Bangkok'}):'Date unknown'
 return `<div class="captureText">${meta?.done?'<s>'+esc(text)+'</s>':esc(text)}<small>${stamp}${meta?.done?' · Handled':''}</small></div>`
}
function askCapture(i,type){
 const dialog=document.createElement('dialog')
 dialog.className='captureDecision'
 dialog.innerHTML=`<h2>${type} created</h2><p>What should happen to the original Inbox message?</p><blockquote>${esc(inbox[i])}</blockquote><div class="tools"><button class="primary" data-done>Mark as handled</button><button data-keep>Keep as is</button><button data-remove>Remove from Inbox</button></div>`
 document.body.append(dialog)
 dialog.onclose=()=>dialog.remove()
 dialog.querySelector('[data-keep]').onclick=()=>dialog.close()
 dialog.querySelector('[data-remove]').onclick=()=>{dialog.close();removeCapture(i)}
 dialog.querySelector('[data-done]').onclick=()=>{
  const meta=details.inboxMeta??=[]
  meta[i]={...meta[i],done:true}
  dialog.close();save()
 }
 dialog.showModal()
}
