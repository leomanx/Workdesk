// The demo is isolated: it never opens the user's IndexedDB store.
const busyDemo=new URLSearchParams(location.search).get('demo')==='busy'
const calendarFmt=d=>d?new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):'No date'
const sampleDay=dayNo(today),minDay=dayNo('0001-01-01'),maxDay=dayNo('9999-12-31')
const dateInRange=n=>Math.max(minDay,Math.min(n,maxDay))
let calDate=sampleDay,calMode=({ '#calendar-week':'week','#calendar-day':'day' })[location.hash]||'month'
function makeBusyCards(){
 const result=fresh()
 result[2].milestone=true
 result[4].locked=true
 const extra=['Check ducts MEP','Review RFI-08','Revise details','Design review','Send report','Summarize changes']
 extra.forEach((title,i)=>result.push({title,start:today,due:today,status:[0,2,1,3,0,1][i],tone:i,desc:'Calendar demo task',requires:[],tags:['Demo'],links:[],refs:[],files:[],steps:[],hours:0}))
 return result
}
const weekStart=n=>n-(asDate(n).getUTCDay()+6)%7
const shortNames=['Mo.','Tu.','We.','Th.','Fr.','Sa.','Su.']
const weekdays=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']
function monthStart(n,offset=0){
 const d=asDate(n)
 d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+offset)
 return d.getTime()/86400000
}
function nextCal(n){
 if(calMode!=='month')return calDate+n*(calMode==='day'?1:7)
 return Math.min(monthStart(calDate,n)+asDate(calDate).getUTCDate()-1,monthStart(calDate,n+1)-1)
}
function showCalendar(mode,n=calDate){
 calMode=mode;calDate=dateInRange(n);render()
}
function newCalTask(n){
 task(-1)
 const f=editorForm.elements
 f.startDate.value=f.deadline.value=isoDay(n)
 validateDates()
}
function idsForDate(n){
 return activeIds().filter(i=>{
  const c=cards[i]
  return (c.start||c.due)&&dayNo(c.start||c.due)<=n&&dayNo(c.due||c.start)>=n
 })
}
function calendarTask(i,n,mode){
 const c=cards[i],first=c.start&&dayNo(c.start)<n,last=c.due&&dayNo(c.due)>n
 const label=code(i)+' · '+c.title
 return `<button class="calTask ${selectedTasks.has(i)?'multiPicked':''}" style="--tone:${gColors[c.status]}" data-id="${i}" data-grab="${n}" title="${esc(label).replaceAll('"','&quot;')}" onclick="if(!event.detail||!this.dataset.moved)task(${i})"><span class="calTitle">${taskMarks(c)}${first?'‹ ':''}${esc(c.title)}${last?' ›':''}</span>${mode!=='month'?`<span class="calMeta">${code(i)} · ${states[c.status]}</span>`:''}${mode==='day'?`<span class="calDuration">${calendarFmt(c.start)} – ${calendarFmt(c.due)}</span>`:''}</button>`
}
function calCell(n,mode){
 if(n<minDay||n>maxDay)return '<div></div>'
 const ids=idsForDate(n),month=mode==='month',limit=month?2:ids.length
 return `<div class="calCell ${month&&monthStart(n)!==monthStart(calDate)?'outside':''} ${n===sampleDay?'todayCell':''} ${n===calDate?'picked':''}" data-day="${n}">
 <div class="cellHead"><button class="calNum" onclick="showCalendar('day',${n})">${month?asDate(n).getUTCDate():shortDay(n)}</button>
 <button class="calPlus" aria-label="Add task ${shortDay(n)}" onclick="newCalTask(${n})">＋</button></div>
 ${month?'':`<div class="weekCount">${ids.length} tasks</div>`}
 ${ids.slice(0,limit).map(i=>calendarTask(i,n,mode)).join('')}
 ${ids.length>limit?`<button class="calMore" onclick="showCalendar('day',${n})">+${ids.length-limit} tasks</button>`:''}</div>`
}
function calendarView(){
 const first=calMode==='month'?weekStart(monthStart(calDate)):weekStart(calDate)
 const count=calMode==='month'?Math.ceil((monthStart(calDate,1)-first)/7)*7:7
 const caption=calMode==='month'?asDate(calDate).toLocaleDateString('en-GB',{month:'long',year:'numeric',timeZone:'UTC'}):calMode==='week'?shortDay(first)+' – '+calendarFmt(isoDay(dateInRange(first+6))):calendarFmt(isoDay(calDate))
 const dayIds=idsForDate(calDate)
 const body=calMode==='day'?`<div class="dayStrip">${Array.from({length:7},(_,k)=>{
    const n=first+k
    if(n<minDay||n>maxDay)return '<div></div>'
    return `<button class="${n===calDate?'currentDay':''}" data-day="${n}" onclick="showCalendar('day',${n})"><span>${shortNames[k]}</span><b>${asDate(n).getUTCDate()}</b><span>${idsForDate(n).length} tasks</span></button>`
 }).join('')}</div>
 <div class="dayHeading"><b>All tasks · ${dayIds.length}</b><span>Drop on a date above</span></div>
 <div class="dayAgenda" data-day="${calDate}">${dayIds.map(i=>calendarTask(i,calDate,'day')).join('')||'<p>No tasks today</p>'}</div>`:
 `<div class="calScroll"><div class="calGrid ${calMode}">${weekdays.map(x=>`<b class="calWeekday">${x}</b>`).join('')}${Array.from({length:count},(_,k)=>calCell(first+k,calMode)).join('')}</div></div>`
 const unscheduled=activeIds().filter(i=>!cards[i].start&&!cards[i].due)
 return `<section class="box calendarBox">
 <div class="calHeader"><div class="period"><button data-day="${dateInRange(nextCal(-1))}" onclick="showCalendar(calMode,nextCal(-1))" aria-label="Previous">‹</button><h3>${caption}</h3><button data-day="${dateInRange(nextCal(1))}" onclick="showCalendar(calMode,nextCal(1))" aria-label="Next">›</button></div>
 <div class="calModes">${['month','week','day'].map((m,i)=>`<button aria-pressed="${m===calMode}" onclick="showCalendar('${m}')">${['Month','Week','Day'][i]}</button>`).join('')}</div>
 <div class="calTools"><input type="date" aria-label="Go to date" value="${isoDay(calDate)}" onchange="if(this.value)showCalendar(calMode,dayNo(this.value))"><button class="primary" onclick="newCalTask(calDate)">＋ Add task</button></div></div>
 ${shiftToolbar()}<div class="calKey">${states.map((s,i)=>`<span style="--tone:${gColors[i]}">${s}</span>`).join('')}
 <a href="${busyDemo?'index.html':'?demo=busy'}#calendar">${busyDemo?'Return to my data':'Try a day with 8 tasks ↗'}</a></div>
 ${body}
 <p class="muted">Drag to another date or drop on ‹ › to change periods · Click to edit</p>
 ${unscheduled.length?'<details><summary>Unscheduled ('+unscheduled.length+')</summary>'+unscheduled.map(row).join('')+'</details>':''}</section>`
}

let calDrag=null
document.addEventListener('pointerdown',e=>{
 const button=e.target.closest('.calTask')
 if(e.ctrlKey||e.metaKey||e.shiftKey)return
 if(!button||e.button!==0||!e.isPrimary||calDrag)return
 delete button.dataset.moved
 calDrag={button,id:+button.dataset.id,from:+button.dataset.grab,pointer:e.pointerId,x:e.clientX,y:e.clientY}
 button.setPointerCapture(e.pointerId)
})
function locateDrop(g){
 const zone=document.elementFromPoint(g.cx,g.cy)?.closest('.calendarBox [data-day]')
 g.zone?.classList.remove('calDrop')
 g.zone=zone
 let dest=zone?Number(zone.dataset.day):null
 if(zone?.closest('.period')){
   const dir=zone===zone.parentElement.firstElementChild?-1:1
   dest=calMode==='month'?Math.min(monthStart(g.from,dir)+asDate(g.from).getUTCDate()-1,monthStart(g.from,dir+1)-1):g.from+dir*(calMode==='week'?7:1)
   dest=dateInRange(dest)
 }
 g.dest=dest
 zone?.classList.add('calDrop')
 g.tip.textContent=code(g.id)+' · '+(dest===null?'Drop on a date':calendarFmt(isoDay(dest)))
 g.tip.style.left=Math.max(4,Math.min(innerWidth-g.tip.offsetWidth-6,g.cx+10))+'px'
 g.tip.style.top=Math.max(5,g.cy-53)+'px'
}
function calPan(g){
 if(calDrag!==g)return
 const scroller=g.button.closest('.calScroll')
 if(scroller){
   const rect=scroller.getBoundingClientRect()
   if(g.cx>rect.right-22)scroller.scrollLeft+=8
   if(g.cx<rect.left+22)scroller.scrollLeft-=8
 }
 if(g.cy<44)window.scrollBy(0,-10)
 if(g.cy>innerHeight-44)window.scrollBy(0,10)
 locateDrop(g)
 g.frame=requestAnimationFrame(()=>calPan(g))
}
document.addEventListener('pointermove',e=>{
 const g=calDrag
 if(!g||g.pointer!==e.pointerId)return
 g.cx=e.clientX;g.cy=e.clientY
 if(g.tip||Math.hypot(g.cx-g.x,g.cy-g.y)<5)return
 g.button.dataset.moved='1'
 g.button.classList.add('lifting')
 g.tip=document.createElement('div')
 g.tip.className='gTip';document.body.append(g.tip)
 calPan(g)
})
function stopCalDrag(e){
 const g=calDrag
 if(!g)return
 calDrag=null
 if(g.button.hasPointerCapture(g.pointer))g.button.releasePointerCapture(g.pointer)
 if(!g.tip)return
 cancelAnimationFrame(g.frame)
 if(e){g.cx=e.clientX;g.cy=e.clientY;locateDrop(g)}
 g.zone?.classList.remove('calDrop')
 g.tip.remove();g.button.classList.remove('lifting')
 if(e&&g.button.isConnected&&g.dest!==null)requestShift(g.id,g.dest-g.from,g.dest)
}
document.addEventListener('pointerup',e=>{if(e.pointerId===calDrag?.pointer)stopCalDrag(e)})
for(const event of ['pointercancel','lostpointercapture'])document.addEventListener(event,e=>{if(e.pointerId===calDrag?.pointer)stopCalDrag()})
window.addEventListener('blur',()=>stopCalDrag())
document.addEventListener('keydown',e=>{if(e.key==='Escape')stopCalDrag()})
window.addEventListener('hashchange',()=>{
 if(location.hash.startsWith('#calendar')){
   calMode=location.hash==='#calendar-day'?'day':location.hash==='#calendar-week'?'week':'month'
   go(2,3)
 }else if(location.hash==='#gantt')go(2)
 else if(location.hash==='#coordination')go(3);else if(location.hash==='#tasks')go(1)
})
boot()

