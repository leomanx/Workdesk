let contactFocus='',contactQuery='',onlyPending=false
const contacts=()=>details.contacts??=[]
const personById=id=>contacts().find(c=>c.id===id)
const contactName=id=>personById(id)?.name||''
const normName=s=>s.trim().toLowerCase().replace(/\s+/g,' ')
function hasOldData(id){
 const d=details[id]
 return !!(d?.note||d?.items?.length||cards.some(c=>c.refs.includes(id)))
}
function syncContacts(){
 const people=contacts()
 function migrate(item,key){
  if(!item.contactId&&item[key]?.trim()){
   const name=item[key].trim()
   let match=people.find(c=>normName(c.name)===normName(name))
   if(!match){
    match={id:'C'+(people.length+1),name,email:'',type:'Contact'}
    people.push(match)
   }
   item.contactId=match.id
  }
  if(item.contactId&&personById(item.contactId))Object.assign(item,relationFields(relationIds(item),key))
 }
 cards.forEach(c=>migrate(c,'assignee'))
 coordItems().filter(r=>r.t!==1).forEach(r=>migrate(r,'owner'))
}
function relationIds(item){
 return [...new Set([item.contactId,...(item.contactIds||[])].filter(Boolean))]
}
function relationFields(ids,key){
 const contactIds=[...new Set(ids.filter(personById))]
 return {contactIds,contactId:contactIds[0]||'',[key]:contactIds.map(contactName).join(', ')}
}
function relationPill(item,people=contacts()){
 const names=relationIds(item).map(id=>people.find(c=>c.id===id)?.name).filter(Boolean)
 if(!names.length&&(item.assignee||item.owner))names.push(item.assignee||item.owner)
 return names.length?`<span class="ownerPill relatedPill" title="${attr(names.join(' · '))}"><span>${esc(names[0])}</span>${names.length>1?'<b>+'+(names.length-1)+'</b>':''}</span>`:''
}
function relationOptions(ids){
 return ids.map(id=>`<option selected value="${attr(id)}">${esc(contactName(id))}</option>`).join('')
}
function relationPicker(ids){
 return `<div class="relatedChips">${ids.map((id,i)=>`<button type="button" title="${attr(personById(id)?.email||contactName(id))}" onclick="changeRelations(this,'',${i})">${esc(contactName(id))} ×</button>`).join('')}</div><select aria-label="Add related contact" onchange="changeRelations(this,this.value)"><option value="">${ids.length?'Add another…':'Choose people, teams or companies'}</option>${contacts().filter(c=>!ids.includes(c.id)).sort((a,b)=>a.name.localeCompare(b.name)).map(c=>`<option value="${attr(c.id)}">${esc(c.name)} · ${esc(c.type)}${c.email?' · '+esc(c.email):''}</option>`).join('')}</select>`
}
function setRelations(selector,ids){
 selector.innerHTML=relationOptions(ids)
 selector.nextElementSibling.innerHTML=relationPicker(ids)
}
function changeRelations(el,id,index){
 const selector=el.closest('.assignedField').querySelector('[multiple]')
 const ids=Array.from(selector.selectedOptions,o=>o.value)
 if(id)ids.push(id)
 if(index!==undefined)ids.splice(index,1)
 setRelations(selector,ids)
}
function assignField(name,item){
 const ids=relationIds(item)
 return `<div class="assignedField"><div>Related to<select hidden multiple name="${name}">${relationOptions(ids)}${contacts().filter(c=>!ids.includes(c.id)).map(c=>'<option value="'+attr(c.id)+'"></option>').join('')}</select><div>${relationPicker(ids)}</div></div><button type="button" title="Add contact" aria-label="Add contact" onclick="editContact('',this.parentElement.querySelector('select'))">＋</button></div>`
}
function editContact(id='',selector=null){
 const c=personById(id)||{name:'',type:'Person',email:''}
 const modal=document.createElement('dialog')
 modal.className='coordModal contactDialog'
 modal.innerHTML=`<form><div class="flex"><h2>${id?'Edit':'New'} contact</h2><button type="button">Cancel</button></div>
 <label>Type<select name="kind">${['Person','Team','Company',...(c.type==='Contact'?['Contact']:[])].map(t=>`<option ${c.type===t?'selected':''}>${t}</option>`).join('')}</select></label>
 <label>Name<input name="display" required maxlength="120" value="${attr(c.name)}" autofocus></label>
 <label>Email (optional)<input type="email" name="email" maxlength="254" value="${attr(c.email)}"></label>
 <p role="alert"></p><button class="primary">Save contact</button></form>`
 document.body.append(modal)
 modal.onclose=()=>modal.remove()
 modal.querySelector('button').onclick=()=>modal.close()
 modal.querySelector('form').onsubmit=e=>{
  e.preventDefault()
  const f=new FormData(e.target),name=f.get('display').trim(),email=f.get('email').trim(),type=f.get('kind')
  const msg=modal.querySelector('[role=alert]')
  if(!name){msg.textContent='Enter a name.';return}
  if(contacts().some(p=>p.id!==id&&normName(p.name)===normName(name)&&p.email.toLowerCase()===email.toLowerCase())){
   msg.textContent='This contact already exists. Choose it from the list.';return
  }
  if(!id){c.id='C'+(contacts().length+1);contacts().push(c)}
  Object.assign(c,{name,email,type})
  modal.close()
  if(selector){
   changeRelations(selector,c.id)
   save(false)
  }else{
   contactFocus=c.id;contactQuery='';onlyPending=false;save()
  }
 }
 modal.showModal()
}
function assignments(){
 const all=[]
 for(const i of activeIds()){
  const c=cards[i]
  if(c.status!==3)for(const contact of (c.contactId?relationIds(c):['']))all.push({contact,label:code(i),title:c.title,date:c.due,status:states[c.status],action:'task('+i+')',type:'Task'})
 }
 for(const r of coordItems())if(r.t!==1&&r.status!==3)for(const contact of (r.contactId?relationIds(r):['']))all.push({contact,label:r.id,title:r.title,date:r.due,status:(phases[r.t]||phases[0])[r.status],action:"openCoord('"+r.id+"')",type:types[r.t]||'Issue'})
 return all.sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999'))
}
function copyContactFollowUp(id){
 const name=id?contactName(id):'No contact'
 const rows=assignments().filter(w=>w.contact===id)
 if(!rows.length)return ganttMessage('No open items for '+name)
 const lines=[`[${project.code} · Follow-up for ${name}] (${calendarFmt(today)})`,...rows.map(w=>{
  const late=w.date&&w.date<today?` · Overdue ${Math.round(dayNo(today)-dayNo(w.date))}d`:''
  return `• [${w.label}] ${w.title} — ${w.status}${w.date?' · '+calendarFmt(w.date):''}${late}`
 })].join('\n')
 copySummary(lines,name+' ('+rows.length+')')
}
function openContact(id){contactQuery='';onlyPending=false;contactFocus=id;go(5,2)}
function contactsPage(){
 return `<div class="flex"><h2>Contacts</h2><button class="primary" onclick="editContact()">＋ Add contact</button></div>
 <div class="tools"><input type="search" aria-label="Find contacts" placeholder="Search by name, team or email" value="${attr(contactQuery)}" oninput="contactQuery=this.value;contactRefresh()"><button id="pendingOnly" aria-pressed="${onlyPending}" onclick="onlyPending=!onlyPending;this.setAttribute('aria-pressed',onlyPending);contactRefresh()">Open work only</button></div>
 <div id="directory" class="coordLayout">${directoryContent()}</div>${hasOldData('CRM')?'<details class="box"><summary>Earlier contact notes</summary>'+recordPanel('CRM','')+connections('CRM')+'</details>':''}`
}
function contactRefresh(){document.getElementById('directory').innerHTML=directoryContent()}
function directoryContent(){
 const list=assignments(),work=id=>list.filter(w=>w.contact===id)
 const q=contactQuery.trim().toLowerCase()
 const all=[...contacts(),...(work('').length?[{id:'',name:'No contact',type:'',email:''}]:[])]
 const filtered=all.filter(c=>(!onlyPending||work(c.id).length)&&[c.name,c.type,c.email].join(' ').toLowerCase().includes(q))
 if(!filtered.length)return '<p class="box">No matching contacts</p>'
 const withOpen=filtered.filter(c=>work(c.id).length>0).sort((a,b)=>!a.id?1:!b.id?-1:work(b.id).length-work(a.id).length||a.name.localeCompare(b.name))
 const refOnly=filtered.filter(c=>!work(c.id).length).sort((a,b)=>a.name.localeCompare(b.name))
 const ordered=[...withOpen,...refOnly]
 const chosen=(contactFocus==='none'?ordered.find(c=>!c.id):ordered.find(c=>contactFocus===c.id&&c.id))||ordered[0]
 const pending=work(chosen.id)
 const cardHtml=(c,showCount)=>`<button data-contact="${c.id}" class="recordPick ${c===chosen?'chosen':''}" onclick="contactFocus='${c.id||'none'}';contactRefresh()"><div class="flex"><b>${esc(c.name)}</b>${showCount?badge(work(c.id).length+' open',1):`<span class="muted" style="font-size:11px">${esc(c.type||'Contact')}</span>`}</div><p>${esc(showCount?[c.type,c.email].filter(Boolean).join(' · '):c.email||'No email')}</p></button>`
 return `<section class="box contactDirBox">
 ${withOpen.length?`<div class="dirGroup"><small>With open work · ${withOpen.length}</small>${withOpen.map(c=>cardHtml(c,true)).join('')}</div>`:''}
 ${refOnly.length?`<div class="dirGroup"><small>Project directory · ${refOnly.length}</small>${refOnly.map(c=>cardHtml(c,false)).join('')}</div>`:''}
 </section>
 <section class="box contactWork"><div class="flex"><div><h3>${esc(chosen.name)}</h3><p>${esc([chosen.type,chosen.email||'No email recorded'].filter(Boolean).join(' · '))}</p></div><div class="tools">${chosen.email?`<button onclick="copySummary('${attr(chosen.email)}','Email copied')">${uiIcon('copy')}Copy email</button>`:''}${chosen.id?`<button onclick="editContact('${chosen.id}')">Edit</button>`:''}</div></div>
 ${!contacts().length?'<p>Add a person, team or company. Link a contact here or from a task or issue.</p>':''}
 ${chosen.id?'<div class="tools"><button onclick="newAssignedTask()">＋ Task</button><button onclick="newAssignedIssue()">＋ Issue</button>'+(pending.length?`<button onclick="copyContactFollowUp('${chosen.id}')">${uiIcon('copy')}Copy follow-up</button>`:'')+'</div>':(pending.length?`<div class="tools"><button onclick="copyContactFollowUp('')">${uiIcon('copy')}Copy list without contacts</button></div>`:'')}
 <h2>${pending.length?'Open work · '+pending.length:'Directory contact'}</h2>
 ${pending.map(w=>`<button class="row" onclick="${w.action}"><div><small>${w.type} · ${w.label}</small><b>${esc(w.title)}</b><p>${w.type==='Task'?'Due':'Follow-up'} · ${calendarFmt(w.date)}</p></div>${badge(w.status,w.type==='Task'?1:3)} ›</button>`).join('')||'<p class="muted">No open tasks or issues. Kept here for project contact & email reference.</p>'}</section>`
}
function currentContact(){return document.querySelector('#directory .chosen')?.dataset.contact||''}
function newAssignedTask(){const id=currentContact();task(-1);setRelations(editorForm.elements.assignee,id?[id]:[])}
function newAssignedIssue(){const id=currentContact();editCoord('',0);setRelations(detail.querySelector('form').elements.owner,id?[id]:[])}
window.addEventListener('hashchange',()=>{if(location.hash==='#contacts')openContact('')})

