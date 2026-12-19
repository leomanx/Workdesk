const scopePages=[0,6,7,10,13],portfolioDemo=new URLSearchParams(location.search).get('demo')==='portfolio'
let allProjects=false,portfolioCache={},demoStore={},workDrag=null
function singleOverview(){allProjects=false;go(0)}
function startPortfolioDemo(){
 const specs=[
 ['DC-001','Bangkok Data Center','Check cable tray clearance','Review generator access','Confirm equipment dimensions','Send model to MEP','Confirm equipment access','Nok','Request revised MEP model'],
 ['OF-002','Riverside Office','Issue reflected ceiling plan','Check door D12','Confirm door opening','Revise lobby detail','Confirm door opening','Nok','PM requested a cost breakdown'],
 ['HT-003','Seaside Hotel','Review guestroom mockup','Approve tile sample','Check lighting spec','Issue finish schedule','Confirm tile delivery','Beam','Review new quotation']]
 specs.forEach(([code,name,a,b,c,d,title,owner,note],j)=>{
  const key='sample'+j,data=blankWorkspace({code,name,legacy:false})
  data.inbox=[note]
  data.details.contacts=[{id:'C1',name:owner,email:owner.toLowerCase()+'@example.org',type:'Person'}]
  data.details.coordination.entries.push({...blankCoord(0),title,id:'I-01',owner,contactId:'C1',status:2,due:today})
  data.cards=[a,b,c,d].map((title,i)=>{
   const date=[17,[16,15,16][j],17,[18,21,22][j]][i]
   return {...fresh()[0],title,desc:'',tags:[],links:[],refs:i===2?['I-01']:[],contactId:i===2?'C1':'',assignee:i===2?owner:'',start:'2026-12-'+date,due:'2026-12-'+date,status:i===1&&j!==1?3:i===0?1:0,completedOn:i===1&&j!==1?today:'',requires:i===3?[2]:[],originalDue:i===3&&j?{'2026-12-14':'2026-12-18'}:{},hours:0}
  })
  data.cards[0].start='2026-12-'+(15+j)
  data.cards[3].start='2026-12-18'
  data.cards.push({...data.cards[0],title:['Check riser section','Mark up furniture plan','Send sample photos'][j],start:today,due:today,status:2})
  if(j===0){
   const extra=['Pim','BIM Team','MEP Team','Atlas Studio','River Design'].map((name,i)=>({id:'C'+(i+2),name,type:['Person','Team','Team','Company','Company'][i],email:''}))
   data.details.contacts.push(...extra)
   for(const r of [data.cards[2],data.details.coordination.entries[0]]){
    r.contactIds=data.details.contacts.map(c=>c.id)
    r[r.t===0?'owner':'assignee']=data.details.contacts.map(c=>c.name).join(', ')
   }
  }
  demoStore[key]=data;catalog[key]=summaryOf(data);portfolioCache[key]=data
 })
 allProjects=true;activate('sample0',demoStore.sample0);storageLabel.textContent='Demo · Not saved'
}
function lightProject(data){
 return {project:data.project,cards:data.cards.map(c=>c&&({...c,files:(c.files||[]).map(f=>({name:f.name}))})),inbox:data.inbox,details:{inboxMeta:data.details?.inboxMeta,coordination:{entries:data.details?.coordination?.entries||[]},contacts:data.details?.contacts||[]},revision:data.revision}
}
function projectKeys(){return Object.keys(catalog)}
function hasScope(){return scopePages.includes(page)||page===1&&tab!==2||page===2&&[0,3].includes(tab)}
function scopePicker(){
 if(!hasScope()||!workspaceKey)return ''
 return `<div class="scopeLine"><label>View <select id="scopeFilter" onchange="changeScope(this.value)"><option value="*" ${allProjects?'selected':''}>All projects (${projectKeys().length})</option>${projectKeys().map(k=>`<option value="${attr(k)}" ${!allProjects&&k===workspaceKey?'selected':''}>${esc(k===workspaceKey?project.code+' · '+project.name:catalog[k].code+' · '+catalog[k].name)}</option>`).join('')}</select></label>${allProjects&&!isDemo()?'<button onclick="changeScope(\'*\')">Refresh</button>':''}${portfolioDemo?'<a href="index.html">Exit demo</a>':''}</div>`
}
async function changeScope(key){
 const control=document.getElementById('scopeFilter')
 if(control)control.disabled=true
 try{
  if(key==='*'){
   if(!portfolioDemo){
    await saveQueue
    const latest=await loadKey('catalog'),cache={}
    for(const k of Object.keys(latest))if(k!==workspaceKey)cache[k]=lightProject(await loadKey(k))
    catalog=latest;portfolioCache=cache
   }
   allProjects=true
  }else{
   if(key!==workspaceKey&&!await switchWorkspace(key,true))return
   allProjects=false
  }
  render()
 }catch(e){alert('Could not load projects. '+e.message)}
 finally{if(control)control.disabled=false}
}
function portfolioRows(){
 return projectKeys().map((key,p)=>{
  const data=key===workspaceKey?currentData():portfolioCache[key]
  if(!data)return null
  const related=r=>relationIds(r).map(id=>data.details.contacts?.find(c=>c.id===id)).filter(Boolean)
  const tasks=data.cards.flatMap((c,i)=>c&&!c.archived?[{...c,p,i,related:related(c)}]:[])
  const issues=data.details.coordination?.entries.filter(r=>[0,5].includes(r.t)&&r.status!==3).map(r=>({...r,p,related:related(r),email:data.details.contacts?.find(c=>c.id===r.contactId)?.email}))||[]
  return {key,p,meta:data.project||catalog[key],tasks,issues,inbox:data.inbox,metaInbox:data.details?.inboxMeta}
 }).filter(Boolean)
}
async function portfolioAction(p,action,i=-1,value=''){
 const key=projectKeys()[p]
 if(!key)return
 if(key!==workspaceKey){
  const before=portfolioCache[key]
  if(!await switchWorkspace(key,true))return
  if(!portfolioDemo&&(before.revision||0)!==revision)return alert('This project changed. Check the refreshed list and try again.')
 }
 if(action==='task')task(i)
 if(action==='dated')newCalTask(i)
 if(action==='issue')openCoord(coordItems().filter(r=>[0,5].includes(r.t)&&r.status!==3)[i].id)
 if(action==='capture')addCapture(value)
 if(action==='card')task(-1,0,i)
 if(action==='question'||action==='note')convertCapture(i,action==='question')
 if(action==='remove')removeCapture(i)
 if(action==='reopen')reopenCapture(i)
}
async function dropWorkCard(e,nextStatus){
 e.preventDefault()
 document.querySelectorAll('.over').forEach(el=>el.classList.remove('over'))
 if(!workDrag)return
 const {p,i}=workDrag;workDrag=null
 const key=projectKeys()[p]
 if(!key)return
 if(key!==workspaceKey){
  const before=portfolioCache[key]
  if(!await switchWorkspace(key,true))return
  if(!portfolioDemo&&(before.revision||0)!==revision)return alert('This project changed. Check the refreshed list and try again.')
 }
 const moved=cards[i]
 if(!moved||moved.archived||moved.status===nextStatus)return
 setCompletionDate(moved,moved.status,nextStatus)
 moved.status=nextStatus
 if(portfolioDemo){demoStore[workspaceKey]=currentData();portfolioCache[workspaceKey]=currentData()}
 save()
 if(!portfolioDemo)portfolioCache[workspaceKey]=lightProject(currentData())
 warnEarly(moved)
}
function byContact(r){
 const people=r.related?.length?r.related:[{name:r.assignee||r.owner||'',email:r.email}]
 return people.map(c=>({...r,owner:c.name,who:c.name||'No contact',email:c.email,k:c.email?.trim().toLowerCase()||(c.name?normName(c.name):'unassigned')}))
}
function copyCrossProjectFollowUp(personKey){
 const projects=portfolioRows(),label=p=>projects.find(x=>x.p===p)?.meta.code||''
 const tasks=projects.flatMap(p=>p.tasks.filter(t=>t.status!==3).flatMap(byContact)).filter(t=>t.k===personKey)
 const issues=projects.flatMap(p=>p.issues.flatMap(byContact)).filter(r=>r.k===personKey)
 const who=issues[0]?.who||tasks[0]?.who||'No contact'
 const lines=[`[Cross-project follow-up · ${who}] (${calendarFmt(today)})`,
  ...issues.map(r=>`• [${label(r.p)} / ${r.id}] ${r.title} — ${(phases[r.t]||phases[0])[r.status]}${r.due?' · Follow-up '+calendarFmt(r.due):''}`),
  ...tasks.map(t=>`• [${label(t.p)} / ${code(t.i)}] ${t.title} — ${states[t.status]}${t.due?' · Due '+calendarFmt(t.due):''}${overdueDays(t)?' (Overdue '+overdueDays(t)+'d)':''}`)
 ]
 if(lines.length<=1)return ganttMessage('No open items')
 copySummary(lines.join('\n'),who)
}
function portfolioAnalytics(projects,tasks,issues){
 const open=tasks.filter(t=>t.status!==3),late=open.filter(t=>t.due&&t.due<today),dueToday=open.filter(t=>t.due===today)
 const slipped=open.filter(t=>slipInfo(t)).sort((a,b)=>slipInfo(b).days-slipInfo(a).days)
 const label=p=>esc(projects.find(x=>x.p===p).meta.code),pick=p=>`changeScope(projectKeys()[${p}])`
 const days=Array.from({length:7},(_,i)=>{const n=sampleDay+i,d=isoDay(n);return {n,d,count:open.filter(t=>t.due===d).length}})
 const max=Math.max(1,...days.map(x=>x.count))
 const people=new Map()
 const addPerson=(k,name,field)=>{if(!people.has(k))people.set(k,{name,Task:0,Coord:0,projects:new Set()});people.get(k)[field]++}
 for(const [type,rows] of [['Task',open],['Coord',issues]])for(const r of rows.flatMap(byContact)){
  addPerson(r.k,r.who,type);people.get(r.k).projects.add(projects.find(x=>x.p===r.p).meta.code)
 }
 return `<h1>Analytics · All projects</h1>
 <div class="pulse">${[['Open tasks',open.length,'#2555b4'],['Overdue',late.length,'#b33d38'],['Due today',dueToday.length,'#976204'],['Rescheduled',slipped.length,'#8b5704'],['Open issues & RFIs',issues.length,'#007c74']].map(([t,n,c])=>`<div class="box" style="padding:15px 17px;--tone:${c}"><span>${t}</span><b style="display:block;font-size:26px;color:${c}">${n}</b></div>`).join('')}</div>
 <div class="dashGrid">
 <section class="box"><h3>Deadlines across projects · next 7 days</h3><p>${days.reduce((n,x)=>n+x.count,0)} tasks due across ${projects.length} projects</p>
 <div class="weekBars">${days.map(x=>`<button onclick="calMode='day';calDate=${x.n};go(2,3)" title="Open cross-project day view"><b>${x.count}</b><i style="height:${4+110*x.count/max}px"></i>${shortDay(x.n)}</button>`).join('')}</div></section>
 <section class="box" style="--c:#2472ce"><h3>Health by project</h3>${projects.map(x=>{
  const pOpen=open.filter(t=>t.p===x.p).length,pLate=late.filter(t=>t.p===x.p).length,pSlip=slipped.filter(t=>t.p===x.p).length,pct=Math.round(100*x.tasks.filter(t=>t.status===3).length/(x.tasks.length||1))
  return `<button class="row" onclick="${pick(x.p)}"><div><small>${label(x.p)}</small><b>${esc(x.meta.name)}</b>${bar(pct)}<p>${pOpen} open · ${pLate} overdue · ${pSlip} slipped · ${x.issues.length} issues/RFIs</p></div>${pct}% ›</button>`
 }).join('')}</section>
 <section class="box"><h3>Work by contact across projects</h3>${[...people.entries()].sort((a,b)=>(b[1].Task+b[1].Coord)-(a[1].Task+a[1].Coord)).map(([k,v])=>`<div class="focusedTask"><div class="row" style="cursor:default"><div><b>${esc(v.name)}</b><p>${v.Task} tasks · ${v.Coord} issues/RFIs · ${[...v.projects].map(esc).join(', ')}</p></div><b>${v.Task+v.Coord}</b></div><button data-person="${attr(k)}" onclick="copyCrossProjectFollowUp(this.dataset.person)">${uiIcon('copy')}Copy</button></div>`).join('')||'<p>No open work.</p>'}</section>
 <section class="box"><h3>Schedule slippage across projects · ${slipped.length}</h3>${slipped.map(t=>{const sl=slipInfo(t);return `<button class="row" onclick="portfolioAction(${t.p},'task',${t.i})"><small>${label(t.p)}</small><div><b>${esc(t.title)}</b><p>${code(t.i)} · ${fmt(sl.first)} → ${fmt(t.due)}</p></div><span class="slipFlag">↻ +${sl.days}d</span> ›</button>`}).join('')||'<p>No slipped tasks across projects.</p>'}</section>
 </div>`
}
function portfolioView(){
 const projects=portfolioRows(),tasks=projects.flatMap(p=>p.tasks),issues=projects.flatMap(p=>p.issues.map((r,i)=>({...r,i})))
 if(page===1||page===2)return combinedWork(projects,tasks)
 if(page===10)return portfolioAnalytics(projects,tasks,issues)
 const open=tasks.filter(t=>t.status!==3).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'))
 const late=open.filter(t=>t.due&&t.due<today),now=open.filter(t=>t.due===today||t.start&&t.start<=today&&t.due>today)
 const waiting=issues.filter(r=>r.status===2||r.t===5&&r.status===1||r.owner),count=projects.reduce((n,p)=>n+pendingCaptures(p.inbox,p.metaInbox),0)
 const label=p=>esc(projects.find(x=>x.p===p).meta.code)
 const jump=(p,action,i)=>`portfolioAction(${p},'${action}',${i})`
 const lines=(list,stamp=t=>fmt(t.due))=>list.map(t=>`<button class="row" onclick="${jump(t.p,'task',t.i)}"><small>${label(t.p)}</small><div><b>${esc(t.title)}</b><p>${code(t.i)} · ${esc(stamp(t))}${(t.refs||[]).filter(id=>issues.some(r=>r.p===t.p&&r.id===id)).map(id=>' · ↔ '+esc(id)).join('')}</p></div>${badge(states[t.status],[0,1,3,2][t.status])}</button>`).join('')
 const group=(title,list,expanded=true,stamp)=>`<details class="reviewGroup" ${expanded&&list.length?'open':''}><summary>${title} · ${list.length}</summary>${lines(list,stamp)}</details>`
 const grouped=waiting.flatMap(byContact)
 const follow=()=>[...new Set(grouped.map(r=>r.k))].map(key=>{
  const rows=grouped.filter(r=>r.k===key)
  const copyKey=key
  return `<div class="flex" style="margin-top:8px"><h4>${esc(rows[0].owner||'No contact')} · ${rows.length}</h4><button data-person="${attr(copyKey)}" onclick="copyCrossProjectFollowUp(this.dataset.person)" title="Copy follow-up for Teams">${uiIcon('copy')}Copy</button></div>${rows.map(r=>`<button class="row" onclick="${jump(r.p,'issue',r.i)}"><div><b>${esc(r.title)}</b><p>${label(r.p)} · ${r.id} · ${fmt(r.due)}</p></div>›</button>`).join('')}`
 }).join('')||'<p>No follow-ups</p>'
 const title=`<h1>${names[page]}</h1>`,options=projects.map(x=>`<option value="${x.p}" ${x.key===workspaceKey?'selected':''}>${label(x.p)} · ${esc(x.meta.name)}</option>`).join('')
 const pick=(p)=>`changeScope(projectKeys()[${p}])`
 if(page===0)return `<section class="hero">${art}<div><small>COMMAND CENTER · ${calendarFmt(today)}</small><h1>All projects</h1><p>${projects.length} projects · ${open.length} open tasks · ${late.length} overdue</p><button onclick="go(7)">My Day · ${now.length} active today</button> <button onclick="go(6)">Inbox · ${count}</button></div></section>
 <section class="box" style="--c:#5499eb"><h3>Workload by project</h3>${projects.map(x=>`<button class="row" onclick="${pick(x.p)}"><div><small>${label(x.p)}</small><h3>${esc(x.meta.name)}</h3>${bar(Math.round(100*x.tasks.filter(t=>t.status===3).length/(x.tasks.length||1)))}</div><span>${open.filter(t=>t.p===x.p).length} open · ${late.filter(t=>t.p===x.p).length} overdue · ${x.issues.length} issue${x.issues.length===1?"":"s"}</span> ›</button>`).join('')}</section><div class="tools"><button onclick="go(13)">Weekly Review →</button></div>`
 if(page===6)return title+`<form class="box tools portfolioCapture" onsubmit="event.preventDefault();if(this.note.value.trim())portfolioAction(+this.targetProject.value,'capture',-1,this.note.value.trim())"><select name="targetProject" aria-label="Destination project">${options}</select><input name="note" maxlength="180" required placeholder="Capture a thought…"><button class="primary">Add to Inbox</button></form><div class="box">${projects.map(x=>x.inbox.map((n,i)=>`<div class="row captureRow"><small>${label(x.p)}</small><div>${captureText(n,x.metaInbox?.[i])}</div>${x.metaInbox?.[i]?.done?`<button onclick="${jump(x.p,'reopen',i)}">Reopen</button>`:''}${['card','question','note','remove'].map((a,j)=>`<button onclick="${jump(x.p,a,i)}">${['Task','Issue','Note','Remove'][j]}</button>`).join('')}</div>`).join('')).join('')||'Inbox empty'}</div>`
 const side=`<div><details class="box" ${page===7?'open':''}><summary>Follow up with · ${waiting.length}</summary>${follow()}</details><button onclick="go(6)">Inbox · ${count} →</button></div>`
 if(page===7)return title+`<div class="tools portfolioCapture"><select id="newTaskProject" aria-label="New task project">${options}</select><button onclick="portfolioAction(+document.getElementById('newTaskProject').value,'task')">＋ Task</button></div><div class="weekLayout"><section class="box">${group('Overdue',late)}${group('Today',now)}${group('Completed today',tasks.filter(t=>t.status===3&&t.completedOn===today),false)}${group('Upcoming',open.filter(t=>t.due>today&&!now.includes(t)),false)}${group('Unscheduled',open.filter(t=>!t.due),false)}</section>${side}</div>`
 const w=weeklyData(),inside=d=>d>=w.key&&d<=w.end
 return title+`<div class="flex weekNav"><h2>${shortDay(w.start)} – ${calendarFmt(w.end)}</h2><div class="tools"><button onclick="changeWeek(-1)">‹</button><button onclick="liveWeek()">This week</button><button onclick="changeWeek(1)">›</button></div></div><div class="weekLayout"><div><section class="box">${group('Completed this week',tasks.filter(t=>t.status===3&&inside(t.completedOn)),true,t=>'Done '+fmt(t.completedOn))}${group('Rescheduled to later weeks',tasks.filter(t=>t.originalDue?.[w.key]&&t.due>w.end),true,t=>fmt(t.originalDue[w.key])+' → '+fmt(t.due))}${group('Due this week',tasks.filter(t=>inside(t.due)),false)}${group('Overdue now',late)}</section><section class="box"><h3>Notes & focus by project</h3><div class="tools">${projects.map(x=>`<button onclick="${pick(x.p)}">${label(x.p)} →</button>`).join('')}</div></section></div>${side}</div>`
}
