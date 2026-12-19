const projectPaint=['#4984ed','#129c88','#d77b27','#9864cf','#bc5980','#71809b']
function combinedWork(projects,tasks){
 const board=page===1,calendar=!board&&tab===3
 const paint=p=>'--project:'+projectPaint[p%projectPaint.length]
 const label=p=>esc(projects.find(x=>x.p===p).meta.code)
 const tabs=(board?[0,1,2]:[0,3,1,2]).map(i=>`<button class="${tab===i?'active':''}" onclick="go(${page},${i})">${groups[page][i]}</button>`).join('')
 const pick=p=>'changeScope(projectKeys()['+p+'])'
 const legend=projects.map(x=>`<button style="${paint(x.p)}" onclick="${pick(x.p)}"><i></i>${label(x.p)} · ${esc(x.meta.name)}</button>`).join('')
 const action=t=>`portfolioAction(${t.p},'task',${t.i})`
 const range=t=>(t.start&&t.start!==t.due?fmt(t.start)+' – ':'')+fmt(t.due)
 const tooltip=t=>attr(projects.find(x=>x.p===t.p).meta.name+' · '+code(t.i)+' · '+t.title+' · '+states[t.status]+' · '+range(t))
 const card=(t,compact=false,drag=false)=>{
  const late=!compact&&overdueDays(t),slip=!compact&&t.status!==3?slipInfo(t):null
  return `<button class="workCard" ${drag?`draggable="true" ondragstart="workDrag={p:${t.p},i:${t.i}};event.dataTransfer.setData('text/plain','${t.p}:${t.i}')" ondragend="workDrag=null;document.querySelectorAll('.over').forEach(el=>el.classList.remove('over'))"`:''} style="${paint(t.p)}" title="${tooltip(t)}" onclick="${action(t)}"><small>${label(t.p)} · ${compact?states[t.status]:code(t.i)}</small><b>${esc(t.title)}</b>${compact?'':relationPill(t,t.related)}${compact?'':cardFileNames(t)+'<small>'+range(t)+(late?' · <span class="lateText">Overdue '+late+'d</span>':'')+(slip?' · ↻ +'+slip.days+'d':'')+'</small>'}</button>`
 }
 const group=(x,list)=>`<section class="box workList"><h3 style="${paint(x.p)}"><i></i>${esc(x.meta.name)} · ${list.length}</h3>${list.map(t=>`<button class="row" onclick="${action(t)}"><small>${code(t.i)}</small><div>${esc(t.title)} ${relationPill(t,t.related)}</div><small>${range(t)}</small>${badge(states[t.status],[0,1,3,2][t.status])}</button>`).join('')}</section>`
 const add=`<div class="tools portfolioCapture"><select aria-label="Destination project" id="workTarget">${projects.map(x=>`<option value="${x.p}" ${x.key===workspaceKey?'selected':''}>${label(x.p)} · ${esc(x.meta.name)}</option>`).join('')}</select><button class="primary" onclick="portfolioAction(+document.getElementById('workTarget').value,'${calendar&&calMode==='day'?'dated':'task'}',${calendar&&calMode==='day'?calDate:-1})">＋ Task</button></div>`
 const top=`<div class="flex"><h1>${board?'Tasks':calendar?'Calendar':'Gantt'}</h1>${add}</div><div class="tabs">${tabs}</div><div class="workKey">${legend}</div>`
 if(board){
  if(tab===1)return top+projects.map(x=>group(x,x.tasks)).join('')
  return top+'<div class="workBoard">'+states.map((name,s)=>{
   const list=tasks.filter(t=>t.status===s)
   return `<section ondragover="event.preventDefault();this.classList.add('over')" ondragleave="this.classList.remove('over')" ondrop="dropWorkCard(event,${s})"><h3>${name} · ${list.length}</h3>${list.map(t=>card(t,false,true)).join('')||'<p>—</p>'}</section>`
  }).join('')+'</div><p class="muted" style="margin-top:10px">Drag cards across columns to update status directly in any project</p>'
 }
 const scheduled=tasks.filter(t=>t.start||t.due)
 const from=t=>dayNo(t.start||t.due),until=t=>dayNo(t.due||t.start)
 const on=n=>scheduled.filter(t=>from(t)<=n&&until(t)>=n)
 const mode=calendar?calMode:'gantt',start=mode==='month'?weekStart(monthStart(calDate)):mode==='day'?calDate:weekStart(calDate)
 const days=mode==='gantt'?14:mode==='month'?Math.ceil((monthStart(calDate,1)-start)/7)*7:mode==='week'?7:1
 const dates=Array.from({length:days},(_,i)=>start+i)
 const heading=mode==='month'?asDate(calDate).toLocaleDateString('en-GB',{month:'long',year:'numeric',timeZone:'UTC'}):mode==='day'?calendarFmt(isoDay(start)):shortDay(start)+' – '+calendarFmt(isoDay(start+days-1))
 const modes=calendar?['month','week','day'].map(m=>`<button class="${m===mode?'primary':''}" onclick="showCalendar('${m}')">${m[0].toUpperCase()+m.slice(1)}</button>`).join(''):''
 const tools=`<div class="flex workDates"><h2>${heading}</h2><div class="tools">${modes}<button aria-label="Previous" onclick="showCalendar(calMode,${calendar?nextCal(-1):calDate-14})">‹</button><button onclick="showCalendar(calMode,sampleDay)">Today</button><button aria-label="Next" onclick="showCalendar(calMode,${calendar?nextCal(1):calDate+14})">›</button></div></div>`
 const day=n=>`<button class="datePick ${n===sampleDay?'currentDate':''}" onclick="showCalendar('day',${n})">${asDate(n).getUTCDate()}</button>`
 let body=''
 if(!calendar){
  const rows=projects.map(x=>{
   const list=x.tasks.filter(t=>(t.start||t.due)&&from(t)<=start+13&&until(t)>=start).sort((a,b)=>from(a)-from(b))
   if(!list.length)return ''
   return `<details open style="${paint(x.p)}"><summary><i></i>${label(x.p)} · ${esc(x.meta.name)} (${list.length})</summary>${list.map(t=>{
    const left=Math.max(0,from(t)-start),right=Math.min(14,until(t)-start+1)
    return `<button class="workGRow" onclick="${action(t)}" title="${tooltip(t)}"><span>${t.status===3?'✓ ':''}${esc(t.title)}</span><span class="workTrack"><b style="grid-column:${left+1}/${right+1};opacity:${t.status===3?.86:1}">${t.milestone?'◆':code(t.i)}</b></span></button>`
   }).join('')}</details>`
  }).join('')
  body=`<div class="workScroll"><div class="workGantt" style="--now:${(sampleDay-start)*100/14}%"><div class="workGRow"><strong>Task</strong><div class="workTrack">${dates.map(n=>`<small class="${n===sampleDay?'currentDate':''}">${shortNames[n-start<7?n-start:n-start-7]}<br>${asDate(n).getUTCDate()}</small>`).join('')}</div></div>${rows||'<p>No scheduled tasks in this period.</p>'}</div></div><p>Open a task to edit dates. Select a project for drag, resize and dependencies.</p>`
 }else if(mode==='day'){
  body=projects.map(x=>{const list=on(start).filter(t=>t.p===x.p);return list.length?group(x,list):''}).join('')||'<p>No scheduled tasks.</p>'
 }else{
  body='<div class="workScroll"><div class="workCalendar">'+weekdays.map(w=>'<strong>'+w.slice(0,3)+'</strong>').join('')+dates.map(n=>{
   const list=on(n)
   const crowded=list.length>(mode==='month'?2:4)
   const items=crowded?projects.map(x=>{
    const count=list.filter(t=>t.p===x.p).length
    if(mode==='week'&&count)return `<details class="weekStack" style="${paint(x.p)}"><summary><i></i>${label(x.p)} · ${count}</summary>${list.filter(t=>t.p===x.p).map(t=>card(t,true)).join('')}</details>`
    return count?`<button class="dayCount" style="${paint(x.p)}" onclick="showCalendar('day',${n})"><i></i>${label(x.p)} <b>${count}</b></button>`:''
   }).join(''):list.map(t=>card(t,true)).join('')
   return `<section class="${n===sampleDay?'workToday':''}"><div class="flex">${day(n)}${list.length?'<small>'+list.length+' tasks</small>':''}</div>${items}</section>`
  }).join('')+'</div></div>'
 }
 return top+tools+body
}
