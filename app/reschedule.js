const selectedTasks=new Set(),past=[],future=[]
let lastPick=null
function resetShiftHistory(){past.length=future.length=0;selectedTasks.clear();lastPick=null}
function taskMarks(c){return (c.locked?uiIcon('lock'):'')+(c.milestone?'◆ ':'')}
function wireDateFlags(){
 const {locked,milestone,startDate:a,deadline:b}=editorForm.elements
 function update(e){
  if(milestone.checked){
   const d=e?.target===a?a.value:b.value||a.value||today
   a.value=b.value=d
  }
  a.required=milestone.checked
  a.readOnly=locked.checked;b.readOnly=locked.checked||milestone.checked
  milestone.disabled=locked.checked
  validateDates()
 }
 a.oninput=b.oninput=locked.onchange=milestone.onchange=update
 update()
}
function shiftToolbar(){
 for(const i of selectedTasks)if(!cards[i]||cards[i].archived)selectedTasks.delete(i)
 return `<div class="shiftTools"><button onclick="requestShift([...selectedTasks][0]??featured(),1)" ${total()?'':'disabled'}>↔ Reschedule ${selectedTasks.size?'('+selectedTasks.size+')':''}</button><button onclick="replay(false)" ${past.length?'':'disabled'}>↶ Undo</button><button onclick="replay(true)" ${future.length?'':'disabled'}>↷ Redo</button>${selectedTasks.size?'<button onclick="selectedTasks.clear();lastPick=null;refreshTimeline()">Clear selection</button>':''}<small>Ctrl / Shift + Click to select multiple tasks</small></div>`
}
document.addEventListener('click',e=>{
 const el=e.target.closest('.gBar,.gTask,.calTask')
 if(!el||!(e.ctrlKey||e.metaKey||e.shiftKey))return
 e.preventDefault();e.stopImmediatePropagation()
 const id=+ (el.dataset.task??el.dataset.id)
 const order=[...new Set([...document.querySelectorAll('.gTask,.calTask')].map(b=>Number(b.dataset.task??b.dataset.id)))]
 const a=order.indexOf(lastPick),b=order.indexOf(id)
 if(e.shiftKey&&a>=0)order.slice(Math.min(a,b),Math.max(a,b)+1).forEach(i=>selectedTasks.add(i))
 else if(selectedTasks.has(id))selectedTasks.delete(id)
 else selectedTasks.add(id)
 lastPick=id;refreshTimeline()
},true)
function datesOf(i){const {start,due}=cards[i];return {start,due}}
function commitBatch(rows,day){
 if(!rows.length)return
 const batch=rows.map(({i,start,due})=>({i,before:datesOf(i),after:{start,due},locked:!!cards[i].locked,milestone:!!cards[i].milestone}))
 batch.forEach(r=>Object.assign(cards[r.i],r.after))
 past.push(batch);future.length=0
 selectedTasks.clear();lastPick=null
 if(day!=null)calDate=day
 detail.close();refreshTimeline(true);ganttMessage('Updated '+batch.length+' tasks · Use Undo to undo')
}
function replay(redo){
 const src=redo?future:past,batch=src.at(-1)
 if(!batch)return
 const from=redo?'before':'after',to=redo?'after':'before'
 if(batch.some(r=>{
  const c=cards[r.i]
  return !c||c.archived||!!c.locked!==r.locked||!!c.milestone!==r.milestone||c.start!==r[from].start||c.due!==r[from].due
 }))return ganttMessage('Cannot restore this batch because dates or card status changed')
 batch.forEach(r=>Object.assign(cards[r.i],r[to]))
 src.pop();(redo?past:future).push(batch)
 refreshTimeline(true);ganttMessage((redo?'Redo':'Undo')+' batch · '+batch.length+' tasks')
}
document.addEventListener('keydown',e=>{
 if(page!==2||![0,3].includes(tab)||detail.open||gesture||calDrag||e.target.matches('input,textarea,select')||!(e.ctrlKey||e.metaKey))return
 const key=e.key.toLowerCase()
 if(key==='z'||key==='y'){e.preventDefault();replay(key==='y'||e.shiftKey)}
})
const modes=['This task only','Successors by Dependency','Predecessors by Dependency','Starting on or after this date','Starting on or before this date','Entire project','Custom selection']
function scopeIds(root,m,custom){
 const ids=activeIds(),day=cards[root].start
 if(m===0)return [root]
 if(m===6)return ids.filter(i=>custom.has(i))
 if(m===5)return ids
 if(m>=3)return ids.filter(i=>i===root||day&&cards[i].start&&(m===3?cards[i].start>=day:cards[i].start<=day))
 const seen=new Set([root])
 for(const i of seen)for(const j of m===1?successors(i):cards[i].requires)if(cards[j]&&!cards[j].archived)seen.add(j)
 return [...seen]
}
function planFor(s){
 return scopeIds(s.root,s.mode,s.custom).map(i=>{
  const c=cards[i],anchor=c.start||c.due
  let reason=!anchor?'No date':s.lock&&c.locked?'Dates locked':s.done&&c.status===3?'Completed':''
  let delta=s.delta
  if(!reason&&s.weekend&&delta)while([0,6].includes(asDate(dayNo(anchor)+delta).getUTCDay()))delta+=Math.sign(delta)
  const shift=d=>!d?'':dateInRange(dayNo(d)+delta)===dayNo(d)+delta?isoDay(dayNo(d)+delta):null
  const start=shift(c.start),due=shift(c.due)
  if(!reason&&(start===null||due===null))reason='Out of range'
  return {i,start,due,reason,delta}
 })
}
function conflicts(rows){
 const changes=new Map(rows.map(r=>[r.i,r])),out=[]
 for(const i of activeIds())for(const j of cards[i].requires){
  if(cards[j].archived||(!changes.has(j)&&!changes.has(i)))continue
  const a=changes.get(j)||cards[j],b=changes.get(i)||cards[i]
  if(a.due&&b.start&&a.due>=b.start)out.push(code(j)+' → '+code(i))
 }
 return out
}
function rangeText(c){return c.start&&c.start===c.due?calendarFmt(c.start):[c.start?calendarFmt(c.start):'—',c.due?calendarFmt(c.due):'—'].join(' – ')}
function previewRows(plan){
 const rows=plan.filter(r=>!r.reason),risk=conflicts(rows)
 return `<div class="batchTotal">Move ${rows.length} tasks · Skip ${plan.length-rows.length} tasks · Conflicts ${risk.length} links</div>${risk.length?'<div class="waitFlag">'+risk.join(' / ')+'</div>':''}<div class="shiftList"><div class="shiftRow shiftHead"><b>tasks</b><b>Original dates</b><b>New dates</b></div>${plan.map(r=>`<div class="shiftRow"><div><small>${code(r.i)} · ${states[cards[r.i].status]}</small><br>${taskMarks(cards[r.i])}${esc(cards[r.i].title)}</div><span>${rangeText(cards[r.i])}</span><strong>${r.reason||rangeText(r)}</strong></div>`).join('')}</div>`
}
function confirmResize(i,start,due){
 const rows=[{i,start,due}]
 detail.className='shiftDialog'
 detail.innerHTML='<h2>Resize this task</h2>'+previewRows(rows)+'<div class="shiftBtns"><button onclick="detail.close()">Cancel</button><button class="primary">Apply</button></div>'
 detail.querySelector('.primary').onclick=()=>commitBatch(rows)
 detail.showModal()
}
function requestShift(root,delta,dropDay){
 if(!delta||!cards[root])return
 const s={root,delta,mode:selectedTasks.has(root)?6:0,custom:new Set([...selectedTasks,root]),lock:true,done:cards[root].status!==3,weekend:false}
 detail.className='batchDialog'
 detail.innerHTML=`<div class="flex"><h2>Reschedule tasks</h2><button onclick="detail.close()">Close ×</button></div>
 <div class="batchHead"><label>Reference task<select id="baseTask">${activeIds().map(i=>`<option value="${i}" ${i===root?'selected':''}>${code(i)} · ${esc(cards[i].title)}</option>`).join('')}</select></label><label>Days (+ / −)<input type="number" step="1" id="offsetDays" value="${delta}"></label></div>
 <div class="batchBody"><section><b>Scope</b>${modes.map((name,i)=>`<label><input type="radio" name="scope" value="${i}" ${s.mode===i?'checked':''}>${name}</label>`).join('')}
 <div id="customList">${activeIds().map(i=>`<label><input type="checkbox" value="${i}" ${s.custom.has(i)?'checked':''}>${code(i)} · ${esc(cards[i].title)}</label>`).join('')}</div>
 <hr><label><input type="checkbox" id="done" ${s.done?'checked':''}>Skip completed tasks</label><label><input type="checkbox" id="lock" checked>Skip locked tasks</label><label><input type="checkbox" id="weekend">Avoid weekend starts</label>
 <p class="muted">Duration is preserved. Weekend starts shift in the direction of travel to the next weekday.</p></section>
 <section><b>Preview · Review changes</b><div id="batchPreview"></div></section></div>
 <div class="shiftBtns"><button onclick="detail.close()">Cancel</button><button class="primary" id="applyBatch">Apply</button></div>`
 const q=id=>detail.querySelector('#'+id)
 function update(){
   s.root=+q('baseTask').value
   s.delta=Number(q('offsetDays').value)
   s.mode=+detail.querySelector('input[name=scope]:checked').value
   for(const key of ['lock','done','weekend'])s[key]=q(key).checked
   s.custom=new Set([...q('customList').querySelectorAll(':checked')].map(x=>+x.value))
   q('customList').hidden=s.mode!==6
   const error=!Number.isSafeInteger(s.delta)||!s.delta||Math.abs(s.delta)>3652058?'Enter a nonzero whole number':(s.mode===3||s.mode===4)&&!cards[s.root].start?'Reference task needs a start date':''
   const plan=error?[]:planFor(s),rows=plan.filter(r=>!r.reason)
   q('batchPreview').innerHTML=error||previewRows(plan)
   const apply=q('applyBatch')
   apply.disabled=!rows.length||plan.some(r=>r.reason==='Out of range')
   apply.textContent='Apply '+rows.length+' tasks'
   apply.onclick=()=>{
     const anchor=rows.find(r=>r.i===root)
     commitBatch(rows,dropDay!=null&&anchor?dateInRange(dropDay-delta+anchor.delta):null)
   }
 }
 detail.querySelector('.batchHead').oninput=update
 detail.querySelector('.batchBody').onchange=update
 update();detail.showModal();detail.scrollTop=0
}
