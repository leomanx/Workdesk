let coordSelected=['I-12','M-07','D-03','','','RFI-08'],recordQuery='',recordFilter='',docQuery=''
const types={0:'Issue',1:'Meeting',2:'Decision',5:'RFI'},prefixes={0:'I-',1:'M-',2:'D-',5:'RFI-'}
const phases={0:['Open','In review','Waiting','Closed'],1:['Planned','Held','Follow-up','Closed'],2:['Proposed','In review','Approved','Closed'],5:['Draft','Submitted','Answered','Closed']}
const blankCoord=t=>({t,title:'',owner:'',due:'',status:0,summary:'',privateNote:'',meetingDate:'',people:'',priority:'Normal',sources:[],meetings:[]})
function coordAge(r){
 return r.t!==1&&r.status!==3&&r.due&&r.due<today?Math.round(dayNo(today)-dayNo(r.due)):0
}
function coordStore(){
 if(!details.coordination){
  const entries=records[3].slice(0,2).map(([id,title,summary],t)=>({...blankCoord(t),id,title,summary,...coordData(id),sources:[{key:0,location:'Item 4.2'}]}))
  entries[0].meetings=['M-07'];entries[0].priority='High'
  entries[1].meetingDate='2026-12-15';entries[1].people='Architecture, MEP'
  if(meetingDemo)seedMeetings(entries)
  if(project.legacy){
   const [did,dtitle,dsum]=records[3][2],[rid,rtitle,rsum]=records[3][5]
   entries.push({...blankCoord(2),id:did,title:dtitle,summary:dsum,...coordData(did)})
   entries.push({...blankCoord(5),id:rid,title:rtitle,summary:rsum,owner:'Team MEP',status:1,due:'2026-12-18',meetings:['M-07'],...coordData(rid)})
  }
  details.coordination={entries,docs:[{origin:'PM',ref:'MOM-07',revision:'01',name:'Coordination minutes',issuer:'Project management',received:'2026-12-15'}]}
 }
 return details.coordination
}
const coordItems=()=>coordStore().entries
const findCoord=id=>coordItems().find(r=>r.id===id)
const coordRefs=()=>notes().map(n=>({id:n.id,name:n.title,p:4,t:4})).concat(growthItems().map(g=>({id:g.id,name:g.name,p:5,t:g.t})),refs.filter(r=>!coordItems().some(x=>x.id===r.id)&&(!['CRM','W-01','REF-02'].includes(r.id)||hasOldData(r.id))&&(r.p!==3||[3,4].includes(r.t)||(project.legacy&&r.t>=2))&&!(r.p===5&&[0,1,4].includes(r.t))).concat(coordItems().map(r=>({id:r.id,name:r.title,p:3,t:r.t}))))
function followRef(id){if(growthItems().some(g=>g.id===id))return openGrowth(id);if(id.startsWith("N-"))return showNote(id);const r=coordRefs().find(r=>r.id===id);if(findCoord(id))openCoord(id);else if(r)go(r.p,r.t)}
function openCoord(id){
 const r=findCoord(id);if(!r)return
 coordSelected[r.t]=id;recordFilter=recordQuery='';go(3,r.t)
}
function jumpCoord(id){if(growthItems().some(g=>g.id===id)){if(confirm("Leave the task without saving changes?"))openGrowth(id);return}if(id.startsWith("N-")){if(confirm("Leave the task without saving changes?"))showNote(id);return}if(confirm('Leave the task without saving changes?'))openCoord(id)}
const linkedIds=r=>r.t===1?coordItems().filter(i=>i.meetings.includes(r.id)).map(i=>i.id):r.meetings
const linkedTasks=r=>activeIds().filter(i=>cards[i].refs.includes(r.id))
const sourceText=s=>{
 const d=coordStore().docs[s.key]
 return [d.origin,d.issuer,d.ref,d.revision?'Rev '+d.revision:'',s.location].filter(Boolean).join(' · ')
}
const sourceNames=r=>r.sources.map(sourceText).join('; ')
const attr=v=>esc(String(v??'')).replaceAll('"','&quot;')
function filteredCoords(){
 return coordItems().filter(r=>r.t===tab&&(recordFilter===''||r.status===+recordFilter)&&[r.id,r.title,r.owner,r.summary,r.people,sourceNames(r)].join(' ').toLowerCase().includes(recordQuery.toLowerCase().trim()))
}
function registerList(){
 return filteredCoords().map(r=>{const age=coordAge(r);return `<button class="recordPick ${r.id===coordSelected[tab]?'chosen':''}" onclick="coordSelected[tab]='${r.id}';render()"><div class="flex"><small>${r.id}</small>${badge(phases[tab][r.status],[1,4,3,2][r.status])}</div><b>${esc(r.title)}</b><p>${relationPill(r)||'No contact'} · ${linkedTasks(r).length} tasks${age?' · <span class="lateText">Overdue '+age+'d</span>':''}</p></button>`}).join('')||'<p>No matching records</p>'
}
function updateRegister(){
 const matches=filteredCoords()
 if(!matches.some(r=>r.id===coordSelected[tab]))coordSelected[tab]=matches[0]?.id
 document.getElementById('coordList').innerHTML=registerList()
 document.getElementById('coordPanel').innerHTML=coordPanel(findCoord(coordSelected[tab]))
}
function coordinationHome(top){
 const selection=filteredCoords(),titles={0:'Issue tracker',2:'Decision log',5:'RFI register'}
 if(!selection.some(r=>r.id===coordSelected[tab]))coordSelected[tab]=selection[0]?.id
 return top+`<div class="flex coHead"><b>${titles[tab]||'Coordination'}</b><div class="tools"><button onclick="sourceLibrary()">Sources (${coordStore().docs.length})</button><button onclick="reviewCoord()">Review & export</button><button class="primary" onclick="editCoord('',${tab})">＋ New ${types[tab]}</button></div></div>
 <div class="coordLayout"><section class="box"><input aria-label="Search records" placeholder="Search IDs, people, sources…" value="${attr(recordQuery)}" oninput="recordQuery=this.value;updateRegister()"><select aria-label="Status filter" onchange="recordFilter=this.value;updateRegister()"><option value="">All statuses</option>${options(phases[tab],recordFilter)}</select><div id="coordList">${registerList()}</div></section>
 <section id="coordPanel" class="box">${coordPanel(findCoord(coordSelected[tab]))}</section></div>`
}
function copyCoordSummary(id){
 const r=findCoord(id);if(!r)return
 const age=coordAge(r),tasksList=linkedTasks(r).map(i=>`  - [${code(i)}] ${cards[i].title} (${states[cards[i].status]}${cards[i].due?' · Due '+calendarFmt(cards[i].due):''})`).join('\n')
 const lines=[
  `[${project.code} / ${r.id}] ${r.title}`,
  `Status: ${phases[r.t][r.status]}${r.t!==1&&r.priority?' · Priority: '+r.priority:''}${age?' · Overdue '+age+'d':''}`,
  `${r.t===1?'Organizer':'Related to'}: ${r.owner||'No contact'}${r.due?' · Follow-up: '+calendarFmt(r.due):''}`,
  r.summary?`Summary: ${r.summary}`:'',
  r.sources.length?`Reference: ${sourceNames(r)}`:'',
  tasksList?`Action items:\n${tasksList}`:''
 ].filter(Boolean).join('\n')
 copySummary(lines,r.id+' · '+r.title)
}
function coordPanel(r){
 if(!r)return '<p>Select or create a record.</p>'
 const id=r.id,isMeet=r.t===1,age=coordAge(r)
 return `<div class="flex"><small>${esc(project.code)} / ${id} · ${phases[r.t][r.status]}${age?' · Overdue '+age+'d':''}</small><div class="tools"><button onclick="copyCoordSummary('${id}')">${uiIcon('copy')}Copy for Teams</button><button onclick="editCoord('${id}')">Edit</button></div></div>
 <h2>${esc(r.title)}</h2><div class="coFacts"><div><small>${isMeet?'Organizer':'Related to'}</small>${esc(r.owner||'No contact')}</div><div><small>${isMeet?'Meeting date':'Priority'}</small>${isMeet?calendarFmt(r.meetingDate):r.priority}</div><div><small>Follow-up</small>${calendarFmt(r.due)}${age?` <span class="lateFlag">${uiIcon('alert')}+${age}d</span>`:''}</div></div>
 ${isMeet?'<p>Participants · '+esc(r.people||'—')+'</p>':''}
 ${r.summary?`<p class="copy teamNote">${esc(r.summary)}</p>`:''}
 ${issueHistory(r)}<details><summary>Notes for myself</summary>
 <div class="coPrivate"><small>Excluded from review exports</small><p class="copy">${esc(r.privateNote||'Add context for your team in Edit.')}</p></div>
 </details><div class="flex"><h3>${isMeet?'Items discussed':'Discussed in'}</h3>${isMeet?`<button onclick="editCoord('',0,'${id}')">＋ Raise issue</button>`:`<button onclick="editCoord('${id}')">Link meeting</button>`}</div>
 ${linkedIds(r).map(k=>`<button class="row" onclick="openCoord('${k}')"><small>${k}</small>${esc(findCoord(k)?.title||k)} ↗</button>`).join('')||'<p>No linked records</p>'}
 <div class="flex"><h3>Action items</h3><div class="tools"><button onclick="connectTask('${id}')">Link existing</button><button class="primary" onclick="coordTask('${id}')">＋ Create task</button></div></div>
 ${linkedTasks(r).map(row).join('')||'<p>No active tasks</p>'}
 <details><summary>Sources & checklist</summary><div class="flex"><h3>Source references</h3><button onclick="sourceLibrary('${id}')">＋ Attach source</button></div>
 ${r.sources.map((s,i)=>`<div class="row"><div>${esc(sourceText(s))}<p>${esc(coordStore().docs[s.key].name)}</p></div>${sourceDownload(s.key)}<button onclick="findCoord('${id}').sources.splice(${i},1);save()">Unlink</button></div>`).join('')||'<p>Link a document revision and pinpoint a page, sheet or comment.</p>'}
 ${recordPanel(id,'')}</details>${issueNotes(id)}`
}
function editCoord(id,t=0,parent='',agendaIndex=-1,capture=-1){
 const r=findCoord(id)||blankCoord(t)
 t=r.t
 const isMeet=t===1
 const oldState=JSON.stringify([r.status,r.owner,r.due,r.summary])
 if(parent){const m=findCoord(parent);r.meetings=[parent];r.sources=structuredClone(m.sources);r.due=m.due}
 const field=(name,label,type='text')=>`<label>${label}<input name="${name}" type="${type}" value="${attr(r[name])}"></label>`
 const peers=coordItems().filter(p=>isMeet?p.t!==1:p.t===1)
 detail.className='coordModal'
 detail.innerHTML=`<form><div class="flex"><h2>${id?'Edit '+id:'New '+types[t]}</h2><button type="button" onclick="detail.close()">Cancel</button></div>
 ${!id&&!isMeet?`<label>Record kind<select name="kind" onchange="this.form.elements.status.innerHTML=options(phases[+this.value],0)">${[0,5,2].map(k=>`<option value="${k}" ${k===t?'selected':''}>${types[k]} (${prefixes[k]}xx)</option>`).join('')}</select></label>`:''}
 ${field('title',isMeet?'Meeting topic':'What needs attention?')}
 ${isMeet?field('meetingDate','Meeting date','date'):`<div class="coFields">${assignField('owner',r)}${field('due','Follow up on','date')}</div>`}
 <label>Team summary · included in exports<textarea name="summary" placeholder="What was agreed? What happens next?">${esc(r.summary)}</textarea></label>
 <details class="coOptional"><summary>More details (optional)</summary>
 <label>Notes for myself · excluded from review exports<textarea name="privateNote">${esc(r.privateNote)}</textarea></label>
 <label>Status<select name="status">${options(phases[t],r.status)}</select></label>
 ${isMeet?field('owner','Organizer')+field('people','Attendees')+field('due','Follow up on','date'):'<label>Priority<select name="priority">'+['Low','Normal','High','Critical'].map(p=>'<option '+(r.priority===p?'selected':'')+'>'+p+'</option>').join('')+'</select></label>'}
 <h3>Link ${isMeet?'records':'meetings'}</h3><div class="choices">${peers.map(p=>`<label><input type="checkbox" name="peer" value="${p.id}" ${linkedIds(r).includes(p.id)?'checked':''}>${p.id} · ${esc(p.title)}</label>`).join('')}</div>
 </details><button class="primary">Save</button></form>`
 const f=detail.querySelector('form')
 f.elements.title.required=true
 if(isMeet&&!id)f.elements.meetingDate.value=new Date().toLocaleDateString("sv-SE",{timeZone:"Asia/Bangkok"})
 f.onsubmit=e=>{
  e.preventDefault()
  const data=new FormData(f)
  if(!data.get('title').trim())return
  if(!id&&!isMeet&&data.has('kind'))r.t=t=+data.get('kind')
  if(!id){
   const nextNo=1+Math.max(0,...coordItems().filter(p=>p.t===t).map(p=>Number(p.id.replace(/^\D+/,''))||0))
   r.id=prefixes[t]+String(nextNo).padStart(2,'0');coordItems().push(r)
  }
  for(const k of ['title','owner','due','people','meetingDate','summary','priority','privateNote'])if(data.has(k))r[k]=data.get(k).trim()
  if(t!==1){Object.assign(r,relationFields(data.getAll('owner'),'owner'))}
  r.status=+data.get('status')
  const links=data.getAll('peer')
  if(parent&&!links.includes(parent))links.push(parent)
  if(t!==1)r.meetings=links
  else peers.forEach(p=>{p.meetings=p.meetings.filter(x=>x!==r.id);if(links.includes(p.id))p.meetings.push(r.id)})
  if(t!==1&&id&&JSON.stringify([r.status,r.owner,r.due,r.summary])!==oldState)logIssue(r,null,r.summary||(types[t]+' updated'))

  if(parent&&agendaIndex>=0){placeIssue(findCoord(parent),agendaIndex,r);openCoord(parent)}
  else if(capture>=0)detail.close()
  else openCoord(r.id)
  save()
  if(capture>=0)askCapture(capture,"Issue")
 }
 detail.showModal()
}
function coordTask(id){
 const r=findCoord(id);task(-1,0,-1,id)
 const f=editorForm.elements
 f.heading.value=r.title;setRelations(f.assignee,r.t===1?[]:relationIds(r));f.description.value=r.summary
 if(r.due){f.deadline.value=r.due;if(f.startDate.value>r.due)f.startDate.value=r.due;validateDates()}
 for(const input of editorForm.querySelectorAll('[name=ref]'))if(r.meetings.includes(input.value))input.checked=true
 f.heading.select()
}
function connectTask(id){
 const r=findCoord(id)
 detail.className='coordModal'
 detail.innerHTML=`<h2>Link tasks to ${id}</h2><form>${activeIds().map(i=>`<label><input type="checkbox" value="${i}" name="link" ${cards[i].refs.includes(id)?'checked':''}>${code(i)} · ${esc(cards[i].title)}</label>`).join('')}<button class="primary">Save links</button> <button type="button" onclick="detail.close()">Cancel</button></form>`
 detail.querySelector('form').onsubmit=e=>{e.preventDefault();const links=new FormData(e.target).getAll('link');for(const i of activeIds()){cards[i].refs=cards[i].refs.filter(x=>x!==id);if(links.includes(String(i)))cards[i].refs.push(id)}detail.close();save()}
 detail.showModal()
}

function sourceDownload(k){
 const d=coordStore().docs[k],loc=d.serverPath||d.webUrl||''
 const isUrl=/^https?:\/\//i.test(loc)
 return (loc?(isUrl?`<a href="${attr(loc)}" target="_blank" rel="noopener noreferrer"><button type="button">Server / Cloud ↗</button></a>`:`<button type="button" onclick="copySummary(coordStore().docs[${k}].serverPath,'Server path')">${uiIcon('copy')}Copy path</button>`):'')+
 (d.file?`<button type="button" onclick="downloadSource(${k})">Download</button>`:'')
}
function downloadSource(k){const file=coordStore().docs[k].file,a=document.createElement('a');a.download=file.name;a.href=file.data;a.click()}
function sourceLibrary(id=''){
 const docs=coordStore().docs
 detail.className='coordModal'
 detail.innerHTML=`<div class="flex"><h2>Source library ${id?'· '+id:''}</h2><button onclick="detail.close()">Close</button></div>
 <form><label>Document revision<select name="key"><option value="">＋ Register new source</option>${docs.map((d,k)=>`<option value="${k}">${esc(d.ref+' · '+d.revision+' · '+d.name)}</option>`).join('')}</select></label>
 <fieldset><div class="coFields"><label>Origin<select name="origin"><option>PM</option><option>Designer</option><option>Internal</option><option>Other</option></select></label><label>Issuer / team<input name="issuer"></label><label>Document number<input name="ref" required></label><label>Revision<input name="revision" required></label><label>Document title<input name="name" required></label><label>Received<input type="date" name="received"></label></div>
 <label>Official Server path or Cloud URL (pointer only — avoids duplicating server files)<input name="serverPath" placeholder="\\\\fileserver\\Projects\\DC-001\\A-101.pdf or https://…"></label>
 <label>Small excerpt / reference copy (optional, up to 20 MB)<input name="attachment" type="file"></label></fieldset>
 ${id?'<label>Exact reference<input name="location" required placeholder="PDF p. 4 / Sheet A, row 18 / Email item 2"></label>':''}
 <button class="primary">${id?'Attach reference':'Register source'}</button></form>
 <h3>Revisions and linked records</h3>${docs.map((d,k)=>`<div class="row"><div><b>${esc(d.ref)} · Rev ${esc(d.revision)}</b> ${esc(d.name)}<p>${esc(d.origin+' · '+d.issuer+' · '+d.received)}</p>${coordItems().filter(r=>r.sources.some(s=>s.key===k)).map(r=>`<button onclick="openCoord('${r.id}')">${r.id}</button>`).join('')}</div>${sourceDownload(k)}</div>`).join('')}`
 const form=detail.querySelector('form'),set=form.querySelector('fieldset'),btn=form.querySelector('.primary')
 form.elements.key.onchange=e=>{set.disabled=set.hidden=!!e.target.value;btn.hidden=!id&&set.hidden}
 form.onsubmit=async e=>{
  e.preventDefault()
  const f=new FormData(form)
  let k=f.get('key')
  if(!k){
    const d={}
    for(const field of ['ref','revision','origin','name','issuer','received','serverPath'])d[field]=(f.get(field)||'').trim()
    if(docs.some(x=>x.ref===d.ref&&x.revision===d.revision&&x.issuer===d.issuer))return alert('This revision already exists. Select it from the list.')
    const file=f.get('attachment')
    if(file?.name){
      if(file.size>20971520)return alert('File exceeds 20 MB. Reference large CAD/BIM files on your Official Server via path or link above.')
      btn.disabled=true
      try{const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file)});d.file={name:file.name,data}}
      catch{btn.disabled=false;return alert('Unable to read file')}
      if(!detail.open||!form.isConnected)return
    }
    k=docs.push(d)-1
  }
  if(id)findCoord(id).sources.push({key:Number(k),location:f.get('location').trim()})
  detail.close();save()
 }
 detail.showModal()
}

function documentsPage(top){
 const docs=coordStore().docs,q=docQuery.toLowerCase().trim()
 const rows=docs.map((d,k)=>[d,k]).filter(([d])=>!q||[d.ref,d.revision,d.name,d.origin,d.issuer,d.received].join(' ').toLowerCase().includes(q))
 return top+`<div class="flex coHead"><b>Document & revision register</b><div class="tools"><input aria-label="Filter documents" placeholder="Search doc no., title or issuer…" value="${attr(docQuery)}" oninput="docQuery=this.value;render()"><button class="primary" onclick="sourceLibrary()">＋ Register document</button></div></div>
 <section class="box">${rows.map(([d,k])=>{
  const refs=coordItems().filter(r=>r.sources.some(s=>s.key===k))
  return `<div class="row"><div><b>${esc(d.ref)} · Rev ${esc(d.revision)}</b> — ${esc(d.name)}<p>${esc([d.origin,d.issuer,d.received?calendarFmt(d.received):''].filter(Boolean).join(' · '))}</p>${refs.length?`<div class="tools">${refs.map(r=>`<button onclick="openCoord('${r.id}')">${r.id} · ${esc(r.title)}</button>`).join('')}</div>`:''}</div>${sourceDownload(k)}</div>`
 }).join('')||'<p>No registered documents yet. Register drawings, minutes or specs to link exact pages and revisions to issues and RFIs.</p>'}</section>
 ${(project.legacy||hasOldData('A-101'))?`<details class="box"><summary>Drawing A-101 checklist & linked tasks</summary>${connections('A-101')}${recordPanel('A-101',project.legacy?records[3][3][2]:'')}</details>`:''}`
}
function reviewRows(filter='all'){
 const typeset=coordItems().filter(r=>filter==='all'||filter==='active'&&r.status!==3||String(r.t)===filter)
 return typeset.map(r=>[r.id+' · '+types[r.t],r.title,r.t===1?r.meetingDate:r.priority,phases[r.t][r.status],r.owner,r.due,r.summary,linkedIds(r).join(', '),linkedTasks(r).map(i=>{
  const c=cards[i]
  return [code(i),c.title,states[c.status],c.assignee,c.due].filter(Boolean).join(' · ')
 }).join('\n'),sourceNames(r)])
}
const reviewHeaders=['Record','Subject','Priority / date','Status','Related to / Organizer','Follow-up','Review summary','Related IDs','Actions · status · contact · due','Source references']
function reviewCoord(){
 detail.className='coordReview'
 detail.innerHTML=`<div class="flex"><h2>${esc(project.code)} · Coordination review</h2><button onclick="detail.close()">Close</button></div>
 <p>Review the visible content before sharing. Internal notes, participant lists, file contents and task descriptions are excluded.</p>
 <div class="tools"><select id="reviewScope"><option value="all">All coordination records</option><option value="active">Not closed</option><option value="0">Issues only</option><option value="5">RFIs only</option><option value="2">Decisions only</option><option value="1">Meetings only</option></select><button class="primary" id="excelOut">Excel (.xlsx)</button><button onclick="window.print()">Print / Save PDF</button></div><div id="reviewContent"></div>`
 const select=detail.querySelector('select')
 function refresh(){
  const rows=reviewRows(select.value)
  document.getElementById('reviewContent').innerHTML=`<h2>${esc(project.code)} · Coordination review · ${rows.length} records</h2>`+rows.map(a=>`<section><h3>${esc(a[0])} · ${esc(a[1])}</h3><p>${esc([a[2],a[3],a[4]||'No contact','Follow-up '+(a[5]||'—')].filter(Boolean).join(' · '))}</p><div>${esc(a[6])}</div><p>Related · ${esc(a[7]||'—')}</p><div>${esc(a[8]||'No active tasks')}</div><p>Sources · ${esc(a[9]||'—')}</p></section>`).join('')
 }
 select.onchange=refresh;refresh()
 document.getElementById('excelOut').onclick=async()=>{
  const data=await reviewExcel(reviewRows(select.value))
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));a.download=project.code+'-review.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 }
 detail.showModal()
}
async function reviewExcel(rows){
 const wb=new ExcelJS.Workbook(),sheet=wb.addWorksheet('Coordination',{views:[{state:'frozen',ySplit:1,xSplit:1}],pageSetup:{orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0}})
 const widths=[21,33,17,16,22,16,48,20,50,42]
 sheet.columns=reviewHeaders.map((header,i)=>({header,width:widths[i]}))
 sheet.addRows(rows);sheet.autoFilter='A1:J1'
 sheet.eachRow((row,n)=>{
  let lines=1
  row.eachCell((cell,i)=>{
    lines=Math.max(lines,String(cell.value).split('\n').reduce((sum,v)=>sum+Math.max(1,Math.ceil(v.length/(widths[i-1]*.72))),0))
    cell.alignment={vertical:'middle',wrapText:true}
    cell.font={name:'Calibri',size:11,bold:n===1||i===1,color:{argb:n===1?'FFFFFFFF':'FF193459'}}
    cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:n===1?'FF193459':n%2?'FFF1F6FD':'FFFFFFFF'}}
  })
  row.height=n===1?38:Math.min(409,lines*18+16)
 })
 return wb.xlsx.writeBuffer()
}
window.addEventListener('beforeprint',()=>{
 const content=document.getElementById('reviewContent')
 if(!content||!detail.open)return
 const paper=document.createElement('div')
 paper.id='printReview';paper.append(content.cloneNode(true));document.body.append(paper)
})
window.addEventListener('afterprint',()=>document.getElementById('printReview')?.remove())
