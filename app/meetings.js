const meetingDemo=new URLSearchParams(location.search).get('demo')==='meetings'
function seedMeetings(entries){
 const [door,first]=entries
 Object.assign(first,{title:'Weekly design coordination',owner:'PM',status:1,agendas:[{name:'Access & circulation',ids:['I-12','I-13']},{name:'MEP interfaces',ids:['I-14','I-15']}]})
 const second={...blankCoord(1),title:first.title,id:'M-08',owner:'PM',meetingDate:'2026-12-22',people:first.people,status:2,agendas:[{name:first.agendas[0].name,ids:['I-12']},{name:first.agendas[1].name,ids:['I-14']}]}
 entries.push(second)
 const add=(id,title,owner)=>{const r={...blankCoord(0),id,title,owner,meetings:['M-07']};entries.push(r);return r}
 door.owner='Architecture';door.status=2;door.due='2026-12-18';door.meetings.push('M-08')
 logIssue(door,first,'MEP to confirm the service clearance before the door swings are revised.')
 const route=add('I-13','Delivery route width','Logistics')
 route.status=3;logIssue(route,first,'Clear width verified against the latest equipment schedule.')
 const tray=add('I-14','Cable tray above service door','Electrical')
 tray.due='2026-12-22';tray.meetings.push('M-08')
 logIssue(tray,first,'Check tray elevation in the federated model.')
 const shaft=add('I-15','Shaft opening dimensions','Structure')
 shaft.status=3;logIssue(shaft,first,'Structural team accepted the revised opening.')
 door.status=1;door.due='2026-12-29';door.summary='Review the revised door swing with the MEP lead.'
 logIssue(door,second,'Clearance confirmed. Architecture to submit the revised door swing for review.')
 tray.status=3;logIssue(tray,second,'Model updated and checked. Clash resolved.')
}
function logIssue(r,m,note){
 const agenda=m?.agendas?.find(a=>a.ids.includes(r.id))
 ;(r.history??=[]).push({meeting:m?.id||'',agenda:agenda?.name||'',date:m?.meetingDate||new Date().toLocaleDateString('sv-SE'),owner:r.owner,due:r.due,status:r.status,note})
}
function coordNav(){
 return `<div class="tabs coNav">${groups[3].map((x,i)=>`<button class="${tab===i?'active':''}" onclick="go(3,${i})">${x}</button>`).join('')}<a href="${meetingDemo?'index.html#coordination':'?demo=meetings#coordination'}">${meetingDemo?'Exit demo':'Try 2 meetings'} ↗</a></div>`
}
function simpleRecord(){
 const [id,title,desc,...links]=records[3][tab]
 if(!project.legacy)return projectRecord(id,groups[3][tab])
 return `<section class="box"><small>${id}</small><h2>${esc(title)}</h2><p>${esc(desc)}</p></section>${coordinationFields(id)}${connections(id)}<details class="box"><summary>Checklist, notes & links</summary>${recordPanel(id,'')}${links.filter(x=>x.includes(',')).map(x=>{const [label,v]=x.split('|');return `<button onclick="go(${v})">${label} ↗</button>`}).join('')}</details>`
}
function issueHistory(r){
 return `<div class="flex"><h3>History</h3><button onclick="updateIssue('${r.id}')">＋ Update</button></div>
 <div class="trail">${[...(r.history||[])].reverse().sort((a,b)=>b.date.localeCompare(a.date)).map(h=>`<div><small>${calendarFmt(h.date)} · ${h.meeting||'Direct update'} · ${esc(h.agenda)}</small>
 <p>${esc(h.note)}</p>${badge((phases[r.t]||phases[0])[h.status],[1,4,3,2][h.status])} ${esc(h.owner||'No contact')} · ${calendarFmt(h.due)}</div>`).join('')||'<p>No updates recorded yet.</p>'}</div>`
}
function meetingGroups(m){
 const linked=linkedIds(m)
 const groups=(m.agendas||[]).map(a=>({...a,ids:a.ids.filter(id=>linked.includes(id))}))
 const extra=linked.filter(id=>!groups.some(a=>a.ids.includes(id)))
 if(extra.length)groups.push({name:'General discussion',ids:extra})
 return groups
}
function placeIssue(m,index,r){
 const list=meetingGroups(m)
 if(!list[index])return
 list.forEach(a=>a.ids=a.ids.filter(id=>id!==r.id))
 list[index].ids.push(r.id)
 m.agendas=list
 if(!r.meetings.includes(m.id))r.meetings.push(m.id)
}
const meetingList=()=>coordItems().filter(r=>r.t===1).sort((a,b)=>b.meetingDate.localeCompare(a.meetingDate))
function copyMeetingSummary(id){
 const m=findCoord(id);if(!m)return
 const groups=meetingGroups(m),open=linkedIds(m).filter(i=>findCoord(i)?.status!==3)
 const blocks=groups.map((a,k)=>`${String(k+1).padStart(2,'0')}. ${a.name}\n`+(a.ids.map(i=>{
  const r=findCoord(i),h=r.history?.filter(x=>x.meeting===id).at(-1),st=(phases[r.t]||phases[0])[h?.status??r.status]
  return `  • [${r.id}] ${r.title} — ${st} · ${h?.owner||r.owner||'No contact'}${r.due?' (Follow-up '+calendarFmt(r.due)+')':''}${h?.note?'\n    Note: '+h.note:''}`
 }).join('\n')||'  • (No items)')).join('\n')
 const tasksText=linkedTasks(m).map(i=>`  • [${code(i)}] ${cards[i].title} — ${states[cards[i].status]}${cards[i].assignee?' · '+cards[i].assignee:''}${cards[i].due?' · Due '+calendarFmt(cards[i].due):''}`).join('\n')
 const out=[`[${project.code} / ${m.id}] ${m.title} · ${calendarFmt(m.meetingDate)}`,`Open follow-ups: ${open.length}`,m.summary?'Summary: '+m.summary:'',blocks,tasksText?'Action items:\n'+tasksText:''].filter(Boolean).join('\n\n')
 copySummary(out,m.id+' · '+m.title)
}
function meetingPage(){
 if(!meetingList().length)return '<section class="box"><h2>No meetings yet</h2><button class="primary" onclick="editCoord(&quot;&quot;,1)">＋ New meeting</button></section>'
 const m=findCoord(coordSelected[1])||meetingList()[0],id=m.id
 const groups=meetingGroups(m),open=linkedIds(m).filter(i=>findCoord(i).status!==3)
 const lines=groups.map((a,k)=>`<section class="agendaBlock"><div class="flex"><h3><small>0${k+1}</small> ${esc(a.name)}</h3><div class="tools"><button onclick="agendaEdit('${id}',${k})">Edit agenda</button><button onclick="editCoord('',0,'${id}',${k})">＋ Issue</button></div></div>
 ${a.ids.map(i=>{
   const r=findCoord(i),h=r.history?.filter(x=>x.meeting===id).at(-1),stList=phases[r.t]||phases[0]
   return `<div class="agendaLine"><button onclick="openCoord('${i}')"><small>${i} · ${esc(h?.owner||r.owner||'No contact')}</small><b>${esc(r.title)}</b><p>${esc(h?.note||'Awaiting meeting update')}</p></button>
   <div><small>${h?'At meeting':'Current'}</small><br>${badge(stList[h?.status??r.status],[1,4,3,2][h?.status??r.status])}</div>
   <div class="tools"><button onclick="updateIssue('${i}','${id}')">Update</button><button onclick="coordTask('${i}')">＋ Task</button></div></div>`
 }).join('')||'<p>Edit agenda to add existing issues or create a new issue.</p>'}</section>`).join('')
 return `<div class="flex meetingBar"><select aria-label="Meeting" onchange="openCoord(this.value)">${meetingList().map(x=>`<option value="${x.id}" ${x===m?'selected':''}>${x.id} · ${calendarFmt(x.meetingDate)} · ${esc(x.title)}</option>`).join('')}</select><div class="tools"><button onclick="copyMeetingSummary('${id}')">${uiIcon('copy')}Copy minutes</button><button onclick="reviewCoord()">Review & export</button><button onclick="editCoord('',1)">＋ Meeting</button></div></div>
 <section class="box meetingBody"><div class="flex"><div><small>${id} · ${calendarFmt(m.meetingDate)} · ${phases[1][m.status]}</small><h2>${esc(m.title)}</h2><p>${groups.length} agenda items · Current status: ${open.length} open / ${linkedIds(m).length-open.length} closed</p></div><div class="tools"><button onclick="editCoord('${id}')">Edit meeting</button><button onclick="agendaEdit('${id}')">＋ Agenda</button><button class="primary" onclick="carryForward('${id}')" ${open.length?'':'disabled'}>Carry forward (${open.length}) →</button></div></div>
 ${m.summary?`<p class="teamNote">${esc(m.summary)}</p>`:''}
 ${m.invite?.join?`<a href="${attr(m.invite.join)}" target="_blank" rel="noopener noreferrer">Open Teams meeting ↗</a>`:''}
 ${lines||'<p>Add an agenda only if you need to group issues.</p>'}
 <details><summary>Meeting details & sources</summary><div class="tools"><button onclick="inviteReference('${id}')">${m.invite?'Invite · '+m.invite.direction:'Link invite'}</button><button onclick="sourceLibrary('${id}')">Attach source</button></div><p>${esc(m.people)} · ${esc(m.owner)}</p><p>Internal · ${esc(m.privateNote)}</p>${m.sources.map((s,i)=>`<div class="row">${esc(sourceText(s))}${sourceDownload(s.key)}<button onclick="findCoord('${id}').sources.splice(${i},1);save()">Unlink</button></div>`).join('')}${recordPanel(id,'')}</details>
 <details open><summary>Meeting tasks (${linkedTasks(m).length})</summary><button onclick="coordTask('${id}')">＋ Task</button> <button onclick="connectTask('${id}')">Link existing</button>${linkedTasks(m).map(row).join('')}</details></section>`
}
function meetingForm(title,fields,submit,action='Save'){
 detail.className='coordModal'
 detail.innerHTML=`<form><div class="flex"><h2>${title}</h2><button type="button" onclick="detail.close()">Cancel</button></div>${fields}<button class="primary">${action}</button></form>`
 const f=detail.querySelector('form')
 f.onsubmit=e=>{e.preventDefault();submit(new FormData(f))}
 detail.showModal()
 return f
}
function agendaEdit(id,k=-1){
 const m=findCoord(id),list=meetingGroups(m),a=list[k]||{name:'',ids:[]}
 meetingForm(k<0?'New agenda item':'Edit agenda',`<label>Topic<input name="topic" required value="${attr(a.name)}"></label><p>Choose existing issues, RFIs or decisions. Selecting a record moves it to this topic within this meeting.</p><div class="choices">${coordItems().filter(r=>r.t!==1).map(r=>`<label><input type="checkbox" name="issue" value="${r.id}" ${a.ids.includes(r.id)?'checked':''}>${r.id} · ${esc(r.title)}</label>`).join('')}</div>`,data=>{
   const ids=data.getAll('issue')
   a.name=data.get('topic').trim()
   if(!a.name)return
   if(k<0)k=list.push(a)-1
   for(const i of a.ids)if(!ids.includes(i)){const r=findCoord(i);r.meetings=r.meetings.filter(v=>v!==id)}
   m.agendas=list
   for(const i of ids)placeIssue(m,k,findCoord(i))
   detail.close();save()
 })
}

function updateIssue(id,mid=''){
 const r=findCoord(id)
 meetingForm('Update '+id,`<label>Meeting<select name="meeting"><option value="">Direct update</option>${r.meetings.map(k=>`<option value="${k}" ${k===mid?'selected':''}>${k} · ${esc(findCoord(k).title)}</option>`).join('')}</select></label>
 <label>Discussion or decision · internal history<textarea name="note" required></textarea></label>
 <label>Current status<select name="state">${options(phases[r.t]||phases[0],r.status)}</select></label><div class="coFields">${assignField('owner',r)}<label>Next follow-up<input type="date" name="due" value="${r.due}"></label></div><p>Updates the current record and adds a dated entry. Earlier entries stay unchanged.</p>`,f=>{
  if(!f.get('note').trim())return
  r.status=+f.get('state');Object.assign(r,relationFields(f.getAll('owner'),'owner'));r.due=f.get('due')
  const m=findCoord(f.get('meeting'))
  if(m)m.agendas=meetingGroups(m)
  logIssue(r,m,f.get('note').trim())
  detail.close();save()
 },'Save update')
}
function carryForward(id){
 const m=findCoord(id),groups=meetingGroups(m),choices=meetingList().filter(x=>x!==m&&(!x.meetingDate||x.meetingDate>=m.meetingDate))
 const nextDate=m.meetingDate?isoDay(dateInRange(dayNo(m.meetingDate)+7)):today
 const f=meetingForm('Carry forward from '+id,`<label>Destination<select name="dest"><option value="">New meeting</option>${choices.map(x=>`<option value="${x.id}">${x.id} · ${calendarFmt(x.meetingDate)} · ${esc(x.title)}</option>`).join('')}</select></label>
 <div class="coFields"><label>Title<input name="title" value="${attr(m.title)}" required></label><label>Meeting date<input name="date" value="${nextDate}" min="${m.meetingDate}" type="date" required></label></div>
 <p>Only currently open issues are shown. Existing links and tasks are kept.</p>
 ${groups.map(a=>`<h3>${esc(a.name)}</h3>${a.ids.filter(i=>findCoord(i).status!==3).map(i=>`<label><input type="checkbox" checked name="issue" value="${i}">${i} · ${esc(findCoord(i).title)}</label>`).join('')||'<p>All closed</p>'}`).join('')}<p id="carryHint"></p>`,data=>{
   const ids=data.getAll('issue')
   if(!ids.length)return
   let target=findCoord(data.get('dest'))
   if(!target){
    if(!data.get('title').trim())return
    const number=Math.max(0,...meetingList().map(x=>Number(x.id.replace(/^\D+/,''))||0))+1
    target={...blankCoord(1),id:'M-'+String(number).padStart(2,'0'),title:data.get('title').trim(),meetingDate:data.get('date'),owner:m.owner,people:m.people,agendas:[]}
    coordItems().push(target)
   }
   for(const a of groups)for(const i of a.ids){
    const r=findCoord(i)
    if(!ids.includes(i)||r.meetings.includes(target.id))continue
    target.agendas=meetingGroups(target)
    let k=target.agendas.findIndex(x=>x.name===a.name)
    if(k<0)k=target.agendas.push({name:a.name,ids:[]})-1
    placeIssue(target,k,r)
   }
   openCoord(target.id);save()
 },'Carry selected issues')
 function preview(){
  const dest=f.elements.dest.value
  f.querySelector('.coFields').hidden=!!dest
  f.elements.title.disabled=f.elements.date.disabled=!!dest
  let n=0
  for(const cb of f.querySelectorAll('[name=issue]')){
   cb.disabled=findCoord(cb.value).meetings.includes(dest)
   cb.parentElement.style.opacity=cb.disabled?.45:1
   if(!cb.disabled&&cb.checked)n++
  }
  f.querySelector('#carryHint').textContent=n+' to carry · Already linked issues are disabled'
  f.querySelector('.primary').disabled=n===0
 }
 f.onchange=preview;preview()
}
function inviteReference(id){
 const m=findCoord(id),v=m.invite||{}
 const form=meetingForm('Calendar invite · '+id,`<p>Manual reference only. No invitations are sent or synchronized.</p>
 <label>Teams meeting link<input type="url" name="join" placeholder="https://teams.microsoft.com/…" value="${attr(v.join)}"></label><details class="coOptional"><summary>Invite details (optional)</summary><label>Direction<select name="direction"><option>Received</option><option>Sent</option></select></label>
 <label>Organizer<input name="organizer" value="${attr(v.organizer)}"></label>

 <label>Calendar UID for this occurrence (optional)<input name="uid" value="${attr(v.uid)}"></label>
 <p>Use a separate meeting for each occurrence. Invite details stay out of review exports.</p></details>`,data=>{
  const invite=Object.fromEntries(data)
  for(const key of ['organizer','join','uid'])invite[key]=invite[key].trim()
  if(invite.join&&!/^https:\/\/(teams\.microsoft\.com|teams\.live\.com|teams\.cloud\.microsoft)\//i.test(invite.join))return alert('Use an HTTPS Teams meeting URL.')
  const duplicate=meetingList().find(x=>invite.uid&&x.id!==id&&x.invite?.uid===invite.uid)
  if(duplicate)return alert('This calendar occurrence is already linked to '+duplicate.id)
  m.invite=invite;detail.close();save()
 },'Save reference')
 form.elements.direction.value=v.direction||'Received'
}
