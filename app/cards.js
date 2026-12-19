const esc=escapeText, code=j=>'T-'+String(j+1).padStart(2,'0')
const defaultLabels=[
 {color:'#dc2626',name:'Urgent'},
 {color:'#d97706',name:'Watch'},
 {color:'#16a34a',name:'Normal'}
]
const palette=defaultLabels.map(l=>l.color)
const cardLabels=()=>{
 if(!Array.isArray(details.labels)||!details.labels.length)details.labels=defaultLabels.map(l=>({...l}))
 return details.labels
}
const labelOf=i=>cardLabels()[i]||cardLabels()[0]||defaultLabels[0]
const labelColor=i=>labelOf(i).color
const labelName=i=>labelOf(i).name
const tonePill=i=>`<span class="tonePill" style="--tone:${labelColor(i)}"><i></i>${esc(labelName(i))}</span>`
const refs=Object.entries(records).flatMap(([p,list])=>list.flatMap((item,t)=>item?[{id:item[0],name:item[1],p:+p,t}]:[]))
const today=appDate(),fmt=d=>d?new Date(d+'T12:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'2-digit'}):'No date'
const fresh=()=>tasks.map((title,i)=>({title,start:'2026-12-'+[14,17,18,16,14][i],requires:[[],[0],[1],[],[]][i],steps:i===1?[{text:"Check the federated model for clashes",done:true},{text:"Adjust door D-12",done:false},{text:"Send views to MEP for review",done:false}]:[],status:initial[i],due:'2026-12-'+dates[i],tone:[2,1,0,1,2][i],tags:[['D-12','Doors'],['D-12','BIM'],['BIM','Drawing'],['QA'],['Meeting']][i],desc:['Check service access against door swing','Adjust door D-12 and review clashes with MEP','Revise plans after confirming door position','Review drawing checklist','Send decisions to design team'][i],links:[[1],[0,2],[1],[],[]][i],refs:[['I-12'],['I-12','M-07','D-03','A-101','K-04','CL-02','L-01'],['A-101'],['CL-02'],['M-07']][i],files:[],hours:[1,2,0,0,1][i]}))
let cards=fresh(),db,filter='',toneFilter='',tagFilter='',quickFilter='',assigneeFilter='',dragId=-1,focusId=1,week=0
const activeIds=()=>cards.flatMap((c,i)=>c.archived?[]:[i])
const total=()=>activeIds().length
const featured=()=>cards[1]&&!cards[1].archived?1:activeIds()[0]
const percent=()=>Math.round(100*done()/(total()||1)),hours=()=>+cards.filter(c=>!c.archived).reduce((v,c)=>v+c.hours,0).toFixed(2)
const dayCap=()=>Number(project.dailyCapacity)>0?Number(project.dailyCapacity):8
const timeUnit=()=>project.timeUnit==='days'?'days':'hours'
const fmtDuration=(hrs,unit=timeUnit())=>{
 const h=+(Number(hrs)||0).toFixed(2)
 if(unit==='days')return `${+(h/dayCap()).toFixed(2)} d`
 return `${h} h`
}
const storageLabel=document.getElementById('storage')
function sync(){rememberDates();syncContacts();statusList=cards.map(c=>c.archived?-1:c.status);if(!cards[focusId]||cards[focusId].archived)focusId=featured();render()}
function save(refresh=true){
 trackDates()
 if(refresh)sync()
 if(!isDemo())persistProject()
}
function boot(){if(location.hash==='#contacts'){page=5;tab=2}else if(growthHash()){page=5;tab=growthHash().t}else if(location.hash==='#library'){page=4;tab=1}else if(location.hash==='#weekly-review'){page=13;tab=0}else if(location.hash==='#productivity'){page=5;tab=0}else if(location.hash==='#knowledge'){page=4;tab=4}else if(location.hash==='#coordination')page=3;else if(location.hash==='#tasks')page=1;else if(location.hash==='#gantt')page=2
 else if(location.hash.startsWith('#calendar')){page=2;tab=3}
 if(portfolioDemo){startPortfolioDemo();return}
 if(meetingDemo){page=3;tab=1;storageLabel.textContent='Meeting demo · Not saved';sync();return}
 if(busyDemo){cards=makeBusyCards();storageLabel.textContent='Demo 8 tasks · Not saved';sync();return}
 if(isDemo()){storageLabel.textContent='Demo · Not saved';sync();return}
 startWorkspace()
}
const searchText=c=>[c.title,c.assignee,c.desc,...c.steps.map(step=>step.text),...(c.logs||[]).map(l=>l.note),...c.tags,...c.refs,...c.files.map(f=>f.name)].join(' ').toLowerCase()
const isImageData=d=>typeof d==='string'&&/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(d)
function previewImage(data,name){
 const dlg=document.createElement('dialog')
 dlg.className='imgLightbox'
 dlg.innerHTML=`<div class="flex"><b style="overflow-wrap:anywhere">${esc(name)}</b><div class="tools"><a download="${attr(name)}" href="${data}"><button type="button">↓ Download</button></a><button type="button" class="closeImg">Close ×</button></div></div><div class="imgStage"><img src="${data}" alt="${attr(name)}"></div>`
 document.body.append(dlg)
 dlg.onclose=()=>dlg.remove()
 dlg.querySelector('.closeImg').onclick=()=>dlg.close()
 dlg.onclick=e=>{if(e.target===dlg)dlg.close()}
 dlg.showModal()
}
function readDataUrl(f){
 return new Promise((ok,fail)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=fail;r.readAsDataURL(f)})
}
async function prepareAttachment(f,fallbackName=''){
 const raw=await readDataUrl(f),rawSize=atob(raw.split(',')[1]||'').length
 const baseName=(f.name&&f.name!=='image.png'?f.name:fallbackName)||('paste-'+new Date().toISOString().slice(0,19).replace(/[T:]/g,'-')+'.png')
 if(!/^image\/(png|jpe?g|webp)$/i.test(f.type)||rawSize<220*1024&&!/^paste-|^screenshot-/i.test(baseName))return {name:baseName,size:rawSize,data:raw}
 try{
  const img=await new Promise((ok,bad)=>{const el=new Image();el.onload=()=>ok(el);el.onerror=bad;el.src=raw})
  const maxSide=1600,scale=Math.min(1,maxSide/Math.max(img.naturalWidth||1,img.naturalHeight||1))
  if(scale===1&&rawSize<380*1024)return {name:baseName,size:rawSize,data:raw}
  const canvas=document.createElement('canvas')
  canvas.width=Math.max(1,Math.round(img.naturalWidth*scale))
  canvas.height=Math.max(1,Math.round(img.naturalHeight*scale))
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.drawImage(img,0,0,canvas.width,canvas.height)
  const compressed=canvas.toDataURL('image/jpeg',0.85)
  const compSize=atob(compressed.split(',')[1]||'').length
  if(compSize>=rawSize)return {name:baseName,size:rawSize,data:raw}
  const jpgName=baseName.replace(/\.(png|webp|jpe?g)$/i,'')+'.jpg'
  return {name:jpgName,size:compSize,data:compressed}
 }catch{return {name:baseName,size:rawSize,data:raw}}
}
const related=(a,b)=>a.tags.some(t=>b.tags.some(u=>t.toLowerCase()===u.toLowerCase()))
const tags=c=>c.tags.map(t=>`<span class="chip" style="--tone:${labelColor(c.tone)}">#${esc(t)}</span>`).join('')
const options=(arr,val)=>arr.map((n,i)=>`<option value="${i}" ${+val===i&&val!==''?'selected':''}>${esc(n)}</option>`).join('')
const colorsTH=defaultLabels.map(l=>l.name)
function assigneePill(name){
 return name?`<span class="ownerPill" title="Related to ${attr(name)}">Related to · ${esc(name)}</span>`:''
}
function row(j){let c=cards[j],flags=statusFlags(c),prog=progressBar(c);return `<button class="row" onclick="task(${j})"><small>${code(j)}</small><div><b>${esc(c.title)}</b><p>${fmt(c.due)} · ${esc(project.code)}</p><div class="metaRow">${tags(c)}${tonePill(c.tone)}${relationPill(c)}${flags}</div>${prog}</div>${badge(states[c.status],[0,1,3,2][c.status])} ›</button>`}
function slipInfo(c){
 const list=Object.values(c.originalDue||{}).filter(Boolean).sort()
 if(!list.length||!c.due||c.due<=list[0])return null
 return {first:list[0],days:Math.round(dayNo(c.due)-dayNo(list[0])),count:list.length}
}
function overdueDays(c){
 return c.status!==3&&c.due&&c.due<today?Math.round(dayNo(today)-dayNo(c.due)):0
}
function matchesQuickFilter(c,qf=quickFilter){
 if(!qf)return true
 if(qf==='overdue')return overdueDays(c)>0
 if(qf==='today')return c.status!==3&&(c.due===today||!!(c.start&&c.start<=today&&c.due>=today))
 if(qf==='blocked')return c.status!==3&&pending(c).length>0
 if(qf==='week')return c.status!==3&&!!c.due&&c.due>=today&&c.due<=isoDay(sampleDay+6)
 if(qf==='slipped')return c.status!==3&&!!slipInfo(c)
 if(qf==='unassigned')return c.status!==3&&!c.contactId&&!c.assignee
 return true
}
const quickDefs=[['','All'],['overdue','Overdue'],['today','Today'],['blocked','Blocked'],['week','Due 7d'],['slipped','Slipped'],['unassigned','No contact']]
function board(){
 if(tab===2)return archivePage()
 let all=[...new Set(cards.flatMap(c=>c.tags.map(t=>t.toLowerCase())))]
 const active=activeIds().map(j=>cards[j])
 const chips=quickDefs.map(([k,label])=>{
  const n=k?active.filter(c=>matchesQuickFilter(c,k)).length:active.length
  return `<button type="button" class="filterChip ${quickFilter===k?'active':''}" onclick="quickFilter=quickFilter==='${k}'?'':'${k}';render()">${label} <small>${n}</small></button>`
 }).join('')
 const noOwnerCount=active.filter(c=>!c.contactId&&!c.assignee).length
 const peopleOpts=contacts().map(p=>{
  const cnt=active.filter(c=>relationIds(c).includes(p.id)).length
  const role=p.type&&p.type!=='Contact'?` (${p.type})`:''
  return `<option value="${attr(p.id)}" ${p.id===assigneeFilter?'selected':''}>${esc(p.name+role)} · ${cnt}</option>`
 }).join('')
 const labelOpts=cardLabels().map((l,i)=>{
  const cnt=active.filter(c=>c.tone===i).length
  return `<option value="${i}" ${toneFilter!==''&&+toneFilter===i?'selected':''}>${esc(l.name)} · ${cnt}</option>`
 }).join('')
 return `<div class="tools"><input aria-label="Find cards" placeholder="Search tasks, logs, descriptions or files" oninput="filter=this.value;refreshBoard()" id="findCard" value="${esc(filter).replaceAll('"','&quot;')}"><select aria-label="Related to" onchange="assigneeFilter=this.value;refreshBoard()"><option value="">All contacts</option><option value="__none__" ${assigneeFilter==='__none__'?'selected':''}>No contact · ${noOwnerCount}</option>${peopleOpts}</select><select aria-label="Label" onchange="toneFilter=this.value;refreshBoard()"><option value="">Label: All</option>${labelOpts}</select><select aria-label="Tag" onchange="tagFilter=this.value;refreshBoard()"><option value="">Tag: All</option>${all.map(t=>`<option ${t===tagFilter?'selected':''}>${esc(t)}</option>`).join('')}</select><button onclick="clearFilters()">Clear filters</button><button class="primary" onclick="task(-1)">＋ Add card</button></div><div class="quickChips">${chips}</div><div id="tickets">${tickets()}</div><p class="muted" style="margin-top:12px">Drag cards between columns to change status · Open a card for attachments, Ctrl+V screenshots and logs</p>`
}
function clearFilters(){filter=tagFilter=toneFilter=quickFilter=assigneeFilter='';render()}
function refreshBoard(){document.getElementById('tickets').innerHTML=tickets()}
function tickets(){
 let ids=cards.map((_,j)=>j).filter(j=>{let c=cards[j];return !c.archived&&matchesQuickFilter(c)&&(!assigneeFilter||(assigneeFilter==='__none__'?!c.contactId&&!c.assignee:relationIds(c).includes(assigneeFilter)))&&(toneFilter===''||+toneFilter===c.tone)&&(!tagFilter||c.tags.some(t=>t.toLowerCase()===tagFilter))&&(code(j)+' '+searchText(c)).toLowerCase().includes(filter.toLowerCase().trim())})
 if(tab)return '<div class="box">'+(ids.map(row).join('')||'No tasks found')+'</div>'
 return '<div class="board">'+states.map((s,k)=>{
 let items=ids.filter(j=>cards[j].status===k)
 return `<section class="lane" ondragover="event.preventDefault();this.classList.add('over')" ondragleave="this.classList.remove('over')" ondrop="moveCard(event,${k})"><div class="flex"><b><i style="background:${colors[[0,1,3,2][k]]}"></i>${s}</b><small>${items.length}</small></div>${items.map(j=>{
 let c=cards[j],imgs=c.files.filter(f=>isImageData(f.data))
 return `<button class="ticket" draggable="true" ondragstart="dragId=${j};event.dataTransfer.setData('text/plain','${code(j)}')" ondragend="dragId=-1;document.querySelectorAll('.over').forEach(el=>el.classList.remove('over'))" onclick="task(${j})"><div class="flex"><small>${code(j)}</small>${tonePill(c.tone)}</div><b>${esc(c.title)}</b>${imgs.length?`<div class="ticketImgs">${imgs.slice(0,2).map(f=>`<img src="${f.data}" alt="${attr(f.name)}">`).join('')}${imgs.length>2?`<span>+${imgs.length-2}</span>`:''}</div>`:''}${cardFileNames(c)}<p>${esc(c.desc)}</p><div class="metaRow">${tags(c)}${relationPill(c)}${statusFlags(c)}</div>${progressBar(c)}<footer>${fmt(c.due)}${c.files.length?' · '+c.files.length+' files':''}${c.logs?.length?' · '+uiIcon('chat')+c.logs.length:''}${c.links.length?' · ↔ '+c.links.length:''}</footer></button>`
 }).join('')}<button class="add" onclick="task(-1,${k})">＋ Add card</button></section>`
 }).join('')+'</div>'
}
function moveCard(e,k){e.preventDefault();if(dragId<0)return;const moved=cards[dragId];setCompletionDate(moved,moved.status,k);moved.status=k;dragId=-1;save();warnEarly(moved)}

let draft,editId,sourceInbox,editorForm,removedDraftFiles=[]
detail.addEventListener('close',()=>{if(!detail.open)detail.className=''})
function task(j=-1,k=0,from=-1,ref=''){
 if(j>=0&&(!cards[j]||cards[j].archived))return go(1,2)
 editId=j;sourceInbox=from;removedDraftFiles=[]
 draft=j<0?{start:today,steps:[],logs:[],requires:[],title:from>=0?inbox[from]:'',desc:'',due:today,status:k,tone:2,files:[],links:[],refs:ref?[ref]:[],tags:[],hours:0}:structuredClone({logs:[],...cards[j]})
 let c=draft
 draftNext=successors(j)
 detail.className='editor'
 detail.innerHTML=`<form id="editorForm"><div class="flex"><small>${esc(project.code)}　 /　 ${j<0?'NEW CARD':code(j)}</small><button type="button" onclick="detail.close()">Close ×</button></div>
 <input class="titleinput" name="heading" aria-label="Card title" placeholder="Card title" required maxlength="200">
 <div class="editgrid"><div>
 ${assignField('assignee',c)}
 <label>Description<textarea name="description" placeholder="Scope and deliverables"></textarea></label>
 <section class="stepPanel">
 <div class="flex"><b>Subtask / Checklist</b><span id="countSteps"></span></div>
 <div id="checkRows"></div>
 <div class="newstep"><input id="newStep" maxlength="200" placeholder="Type a subtask and press Enter" aria-label="New subtask"><button type="button" onclick="appendCheck()">＋ Add</button></div>
 </section>
 <section class="stepPanel">
 <div class="flex"><b>Progress log</b><small id="countLogs"></small></div>
 <div class="newstep"><input id="newLog" maxlength="280" placeholder="Add a dated update and press Enter" aria-label="New progress update"><button type="button" onclick="appendLog()">＋ Log</button></div>
 <div id="logRows"></div>
 </section>
 <label>Tags · Comma separated<input name="labels" placeholder="Example BIM, D-12, QA" oninput="showMatches()"></label><div id="tagPreview"></div>
 <span class="field">Color label · Card and tag color</span><div class="tools" id="swatches"></div>
 <label class="drop">＋ Attach card files or press Ctrl + V to paste screenshot<input type="file" id="cardFileInput" hidden multiple onchange="attach(this)"></label><p class="muted">20 MB per card · Pasted images may be compressed. Save the card to keep changes.</p><div id="attachments"></div>
 <div class="timeSpendField"><label>Time spent<div class="timeInputRow"><input name="spent" type="number" min="0" step="${timeUnit()==='days'?'0.25':'0.01'}" value="${timeUnit()==='days'?+(c.hours/dayCap()).toFixed(2):c.hours}" required oninput="updateTimeHint()"><select name="spentUnit" aria-label="Time unit" onchange="switchEditorTimeUnit(this.value)"><option value="hours" ${timeUnit()==='hours'?'selected':''}>Hours</option><option value="days" ${timeUnit()==='days'?'selected':''}>Days</option></select></div></label><small id="timeHint" class="muted"></small></div>
 </div><div><label>Status<select name="progress">${options(states,c.status)}</select></label>
 <div class="dateFields"><label>Start date<input type="date" max="9999-12-31" name="startDate" value="${c.start}"></label><label>Due date<input type="date" max="9999-12-31" name="deadline" value="${c.due}"></label></div>
 <p id="dateHint" class="muted"></p>
 <div class="dateFlags"><label><input type="checkbox" name="locked" ${c.locked?'checked':''}>${uiIcon('lock')}Lock dates</label><label><input type="checkbox" name="milestone" ${c.milestone?'checked':''}>◆ Milestone</label></div>
 <section class="stepPanel"><b>Dependencies</b><p class="muted">Optional, warnings only</p>
 <div id="dependencies"></div><div id="cycleWarning" role="alert"></div></section>
 <span class="field">↔ Related cards</span><p class="muted">Select multiple cards · Suggested by matching tags</p><input aria-label="Find related cards" placeholder="Search by name or ID" name="pair" oninput="showMatches()"><div id="pairs" class="choices"></div>
 <div class="tools">${coordItems().concat(notes(),growthItems()).filter(r=>c.refs.includes(r.id)).map(r=>`<button type="button" onclick="jumpCoord('${r.id}')">${r.id} ↗</button>`).join('')}</div><span class="field">Link other modules</span><div class="choices">${coordRefs().map(r=>`<label class="choice"><input type="checkbox" name="ref" value="${r.id}" ${c.refs.includes(r.id)?'checked':''}>${r.id} · ${esc(r.name)}</label>`).join('')}</div></div></div>
 <footer class="flex"><div>${j>=0?`<button name="next" value="graph">Save and view graph ↗</button> <button type="button" onclick="confirmAction(${j},false)">Archive</button> <button class="danger" type="button" onclick="confirmAction(${j},true)">Delete permanently</button>`:''}</div><div class="tools"><button type="button" onclick="detail.close()">Cancel</button><button class="primary" id="commit">Save card</button></div></footer></form>`
 editorForm=document.getElementById('editorForm')

 editorForm.elements.heading.value=c.title
 editorForm.elements.description.value=c.desc
 editorForm.elements.labels.value=c.tags.join(', ')
 editorForm.onsubmit=commitCard
 wireDateFlags()
 editorForm.elements.progress.onchange=drawDeps
 editorForm.onkeydown=e=>{
   if(e.key==='Enter'&&!e.isComposing&&e.target.tagName==='INPUT'){
     e.preventDefault()
     if(e.target.id==='newStep')appendCheck()
     else if(e.target.id==='newLog')appendLog()
     else e.target.blur()
   }
 }
 drawSteps();drawLogs();drawDeps()
 setTone(c.tone);assignFileSlots(draft);fileList();updateTimeHint();detail.showModal();detail.scrollTop=0
}
function switchEditorTimeUnit(next){
 const input=editorForm.elements.spent,prev=editorForm.dataset.unit||timeUnit()
 const val=Number(input.value)||0,cap=dayCap()
 const asHours=prev==='days'?val*cap:val
 editorForm.dataset.unit=next
 input.step=next==='days'?'0.25':'0.01'
 input.value=+(next==='days'?asHours/cap:asHours).toFixed(2)
 updateTimeHint()
}
function updateTimeHint(){
 const el=document.getElementById('timeHint')
 if(!el||!editorForm)return
 const unit=editorForm.elements.spentUnit?.value||timeUnit()
 const val=Number(editorForm.elements.spent?.value)||0,cap=dayCap()
 editorForm.dataset.unit=unit
 el.textContent=unit==='days'?`= ${+(val*cap).toFixed(2)} h (based on ${cap} h/day)`:`= ${+(val/cap).toFixed(2)} d (based on ${cap} h/day)`
}
function setTone(i){
 const list=cardLabels()
 if(!list[i])i=0
 draft.tone=i
 document.getElementById('swatches').innerHTML=list.map((l,j)=>`<button type="button" class="labelChip ${i===j?'on':''}" style="--tone:${l.color}" aria-pressed="${i===j}" onclick="setTone(${j})"><i></i>${esc(l.name)}</button>`).join('')+`<button type="button" class="labelChip addLabelBtn" onclick="manageLabels()">＋ Custom / Edit</button>`
 showMatches()
}
function manageLabels(){
 const list=cardLabels()
 const dlg=document.createElement('dialog')
 dlg.className='coordModal labelDialog'
 const draw=()=>{
  const cur=cardLabels()
  dlg.innerHTML=`<div class="flex"><h2>Customize color labels</h2><button type="button" class="closeLbl">Done</button></div>
  <p class="muted">Give each color a clear meaning for this project, pick any custom hex color, or add new labels.</p>
  <div class="labelRows">${cur.map((l,i)=>`<div class="labelRow"><input type="color" value="${attr(l.color)}" aria-label="Color ${i+1}" onchange="updateLabel(${i},'color',this.value)"><input type="text" maxlength="28" value="${attr(l.name)}" aria-label="Label name ${i+1}" onchange="updateLabel(${i},'name',this.value)"><small>${activeIds().filter(k=>cards[k].tone===i).length} cards</small>${i>=defaultLabels.length?`<button type="button" class="danger" onclick="removeLabel(${i})">×</button>`:'<span style="width:28px"></span>'}</div>`).join('')}</div>
  <form class="newLabelForm"><input type="color" name="color" value="#0ea5e9" aria-label="New label color"><input type="text" name="name" required maxlength="28" placeholder="New label (e.g. Client, Cost, Site Visit)"><button class="primary">＋ Add label</button></form>
  <div class="tools" style="margin-top:12px"><button type="button" class="resetLbl">Reset default names & colors</button></div>`
  dlg.querySelector('.closeLbl').onclick=()=>dlg.close()
  dlg.querySelector('.resetLbl').onclick=()=>{
   details.labels=defaultLabels.map(x=>({...x}))
   cards.forEach(c=>{if(c&&c.tone>=defaultLabels.length)c.tone=2})
   if(draft&&draft.tone>=defaultLabels.length)draft.tone=2
   draw();if(document.getElementById('swatches'))setTone(draft.tone);save(false)
  }
  dlg.querySelector('.newLabelForm').onsubmit=e=>{
   e.preventDefault()
   const fd=new FormData(e.target),name=fd.get('name').trim(),color=fd.get('color')
   if(!name||!/^#[0-9a-f]{6}$/i.test(color))return
   const idx=cardLabels().push({color,name})-1
   if(draft)draft.tone=idx
   draw();if(document.getElementById('swatches'))setTone(draft.tone);save(false)
  }
  dlg.querySelectorAll('.labelRow button.danger').forEach((btn,k)=>{
   const idx=k+defaultLabels.length
   btn.onclick=()=>{
    cardLabels().splice(idx,1)
    cards.forEach(c=>{if(!c)return;if(c.tone===idx)c.tone=2;else if(c.tone>idx)c.tone--})
    if(draft){if(draft.tone===idx)draft.tone=2;else if(draft.tone>idx)draft.tone--}
    draw();if(document.getElementById('swatches'))setTone(draft.tone);save(false)
   }
  })
 }
 window.updateLabel=(i,key,val)=>{
  if(key==='name'&&!val.trim())return
  cardLabels()[i][key]=key==='name'?val.trim():val
  if(document.getElementById('swatches'))setTone(draft.tone)
  save(false)
 }
 document.body.append(dlg)
 dlg.onclose=()=>{dlg.remove();render()}
 draw();dlg.showModal()
}
function showMatches(){
 draft.tags=[...new Set(editorForm.elements.labels.value.split(',').map(t=>t.trim().replace(/^#+/,'')).filter(Boolean))]
 document.getElementById('tagPreview').innerHTML=tags(draft)
 const q=editorForm.elements.pair.value.toLowerCase()
 document.getElementById('pairs').innerHTML=cards.map((c,i)=>({i,c,match:related(draft,c)})).filter(({c,i})=>!c.archived&&i!==editId&&(code(i)+' '+c.title).toLowerCase().includes(q)).sort((a,b)=>b.match-a.match).map(({i,c,match})=>`<label class="choice"><input type="checkbox" ${draft.links.includes(i)?'checked':''} onchange="toggleLink(${i},this.checked)"><span>${code(i)} · ${esc(c.title)} ${match?badge('Matching tags',2):''}</span></label>`).join('')||'No cards'
}
function toggleLink(i,on){draft.links=on?[...draft.links,i]:draft.links.filter(j=>j!==i)}
async function attachFiles(files,pasted=false){
 if(!files.length||!draft||!editorForm)return
 let target=draft,submit=document.getElementById('commit'),input=document.getElementById('cardFileInput')
 submit.disabled=true;if(input)input.disabled=true;editorForm.querySelectorAll('[name=next]').forEach(b=>b.disabled=true);submit.textContent='Reading files…'
 try{
  const stamp=new Date().toLocaleString('sv-SE',{timeZone:'Asia/Bangkok'}).replace(' ','_').replaceAll(':','-')
  if(files.reduce((sum,f)=>sum+f.size,0)>20*1024*1024&&!pasted)return alert('Files exceed 20 MB')
  let added=await Promise.all(files.map(async(f,k)=>pasted?prepareAttachment(f,`screenshot_${stamp}_${k+1}.jpg`):{name:f.name,size:f.size,data:await readDataUrl(f)}))
  if([...target.files,...added].reduce((n,f)=>n+f.size,0)>20*1024*1024)return alert('Files exceed 20 MB')
  if(target===draft&&detail.open){target.files.push(...added);assignFileSlots(target);fileList()}
 }catch{alert('Could not read files. Try again.')}
 finally{if(input)input.disabled=false;submit.disabled=false;editorForm.querySelectorAll('[name=next]').forEach(b=>b.disabled=false);submit.textContent='Save card'}
}
async function attach(input){
 const files=[...input.files];input.value=''
 await attachFiles(files)
}
document.addEventListener('paste',e=>{
 if(!detail.open)return
 const imgs=[...(e.clipboardData?.items||[])].filter(x=>x.type.startsWith('image/')).map(x=>x.getAsFile()).filter(Boolean)
 if(!imgs.length)return
 if(detail.classList.contains('editor')&&draft){e.preventDefault();attachFiles(imgs,true)}
 else if(typeof pasteNoteImages==='function'&&document.getElementById('noteFiles')){e.preventDefault();pasteNoteImages(imgs)}
})
function downloadFile(i){let f=draft.files[i],a=document.createElement('a');a.download=f.name;a.href=f.data;a.click()}
function commitCard(e){
 e.preventDefault()
 let f=new FormData(editorForm),j=editId<0?cards.length:editId
 if(!f.get('heading').trim())return alert('Enter a card title')
 if(!validateDates())return
 const rawSpent=Number(f.get('spent'))||0,spentUnit=f.get('spentUnit')||timeUnit()
 const spentHours=+(spentUnit==='days'?rawSpent*dayCap():rawSpent).toFixed(2)
 Object.assign(draft,{...relationFields(f.getAll('assignee'),'assignee'),locked:f.has('locked'),milestone:editorForm.elements.milestone.checked,start:f.get('startDate'),title:f.get('heading').trim(),desc:f.get('description'),status:+f.get('progress'),due:f.get('deadline'),hours:spentHours,refs:f.getAll('ref')})
 if(draft.steps.some(step=>!step.text.trim()))return alert('Name or remove empty subtasks')
 appendCheck(false);appendLog(false)
 draft.steps.forEach(step=>step.text=step.text.trim())
 const changed=cards[j]?.status!==draft.status
 setCompletionDate(draft,cards[j]?.status,draft.status)
 if(cards[j]?.refs.includes("MAP"))draft.refs.push("MAP")
 if(editId>=0){
  const previous=structuredClone(cards[j]);assignFileSlots(previous)
  const remaining=new Set(draft.files.map(f=>f.slot))
  recycleCardFiles(j,previous.files.filter(f=>!remaining.has(f.slot)).map(f=>removedDraftFiles.find(x=>x.slot===f.slot)||f),cards[j].title)
 }
 cards[j]=draft
 cards.forEach((other,i)=>{
   if(i===j)return
   other.requires=other.requires.filter(n=>n!==j)
   if(draftNext.includes(i))other.requires.push(j)
 })
 cards.forEach((c,i)=>{if(j!==i){c.links=c.links.filter(n=>n!==j);if(draft.links.includes(i))c.links.push(j)}})


 if(e.submitter?.value==='graph'){focusId=j;page=9;tab=0}filter=tagFilter=toneFilter=quickFilter=assigneeFilter='';detail.close();save();if(changed)warnEarly(draft)
 if(sourceInbox>=0)askCapture(sourceInbox,"Task")
}
function openGraph(i){focusId=i;go(9)}
function connections(id){
 return `<div class="box"><div class="flex"><b>Cards linked to ${id}</b><button class="primary" onclick="task(-1,0,-1,'${id}')">＋ Create linked card</button></div>${cards.map((c,j)=>!c.archived&&c.refs.includes(id)?row(j):'').join('')||'<p>No linked cards</p>'}</div>`
}
let graphMode='flow'
function graph(){
 if(!total())return '<div class="box">No active tasks <button onclick="go(1,2)">Archive</button></div>'
 let c=cards[focusId]
 const nodes=(ids)=>ids.filter(i=>!cards[i].archived).map(i=>`<button onclick="openGraph(${i})"><small>${code(i)} · ${states[cards[i].status]}</small><b>${esc(cards[i].title)}</b><br>${summaryFor(cards[i])}${tags(cards[i])}</button>`).join('')||'<p class="muted">None</p>'
 const linkedCoords=coordItems().filter(r=>c.refs.includes(r.id))
 const viaMeetings=[...new Set([...linkedCoords.filter(r=>r.t===1).map(r=>r.id),...linkedCoords.filter(r=>r.t!==1).flatMap(r=>r.meetings||[])])].map(findCoord).filter(Boolean)
 const docKeys=[...new Set(linkedCoords.flatMap(r=>(r.sources||[]).map(s=>s.key)))]
 const linkedIssues=linkedCoords.filter(r=>r.t!==1)
 const linkedNotes=notes().filter(n=>c.refs.includes(n.id)||n.issues.some(id=>c.refs.includes(id)))
 const linkedGrowth=growthItems().filter(g=>c.refs.includes(g.id))
 const otherRefs=coordRefs().filter(r=>c.refs.includes(r.id)&&!linkedCoords.some(x=>x.id===r.id)&&!linkedNotes.some(x=>x.id===r.id)&&!linkedGrowth.some(x=>x.id===r.id))
 const trace=`<div class="traceBoard">
  <section class="traceCol"><h3>1 · Origins (Meetings & Docs)</h3>
   ${viaMeetings.map(m=>`<button onclick="openCoord('${m.id}')"><small>Meeting · ${m.id} · ${calendarFmt(m.meetingDate)}</small><b>${esc(m.title)}</b></button>`).join('')}
   ${docKeys.map(k=>{const d=coordStore().docs[k];return d?`<button onclick="go(3,3)"><small>Doc · ${esc(d.ref)} Rev ${esc(d.revision)}</small><b>${esc(d.name)}</b></button>`:''}).join('')}
   ${!viaMeetings.length&&!docKeys.length?'<p class="muted">No meeting or document origin linked</p>':''}
  </section>
  <section class="traceCol"><h3>2 · Issues, RFIs & Notes</h3>
   ${linkedIssues.map(r=>`<button onclick="openCoord('${r.id}')"><small>${types[r.t]} · ${r.id} · ${(phases[r.t]||phases[0])[r.status]}</small><b>${esc(r.title)}</b>${coordAge(r)?`<div class="metaRow"><span class="lateFlag">${uiIcon('alert')}Overdue ${coordAge(r)}d</span></div>`:''}</button>`).join('')}
   ${linkedNotes.map(n=>`<button onclick="showNote('${n.id}')"><small>Note · ${n.id}</small><b>${esc(n.title)}</b></button>`).join('')}
   ${otherRefs.map(r=>`<button onclick="followRef('${r.id}')"><small>${groups[r.p][r.t]} · ${r.id}</small><b>${esc(r.name)}</b></button>`).join('')}
   ${!linkedIssues.length&&!linkedNotes.length&&!otherRefs.length?'<p class="muted">No issues, RFIs or notes linked</p>':''}
  </section>
  <section class="traceCol"><h3>3 · Execution Chain</h3>
   <small>Predecessors (${c.requires.filter(i=>!cards[i]?.archived).length})</small>${nodes(c.requires)}
   <div class="traceFocus"><small>Focused task · ${code(focusId)} · ${states[c.status]}</small><b>${esc(c.title)}</b><p>${fmt(c.start)} – ${fmt(c.due)} · ${c.hours} hr.${c.assignee?' · '+relationPill(c):''}</p>${summaryFor(c)}<div class="tools"><button class="primary" onclick="task(${focusId})">Edit task</button></div></div>
   <small>Successors (${successors(focusId).filter(i=>!cards[i]?.archived).length})</small>${nodes(successors(focusId))}
  </section>
  <section class="traceCol"><h3>4 · Outcomes & Related</h3>
   ${linkedGrowth.map(g=>`<button onclick="openGrowth('${g.id}')"><small>${groups[5][g.t]} · ${g.id}</small><b>${esc(g.name)}</b></button>`).join('')}
   <button onclick="go(2,2)"><small>Time logged</small><b>${c.hours} hr. on ${esc(project.code)}</b></button>
   <small>↔ Paired cards (${c.links.filter(i=>!cards[i]?.archived).length})</small>${nodes(c.links)}
  </section>
 </div>`
 return `<div class="box"><div class="tools"><select style="max-width:100%" onchange="openGraph(+this.value)">${activeIds().map(i=>`<option value="${i}" ${focusId===i?'selected':''}>${code(i)} · ${esc(cards[i].title)}</option>`).join('')}</select><button class="${graphMode==='flow'?'active':''}" onclick="graphMode='flow';render()">Flow trace</button><button class="${graphMode==='radial'?'active':''}" onclick="graphMode='radial';render()">Radial map</button><button class="primary" onclick="task(${focusId})">Edit links</button></div>
 ${graphMode==='flow'?trace:`<div class="depGraph"><div><h3>Predecessors</h3>${nodes(c.requires)}</div><b>→ ${code(focusId)} →</b><div><h3>Successors</h3>${nodes(successors(focusId))}</div></div>${network(c)}`}
 <h2>Suggested by matching tags</h2><div class="nodegrid">${nodes(cards.map((_,i)=>i).filter(i=>!cards[i].archived&&i!==focusId&&!c.links.includes(i)&&related(c,cards[i])))}</div></div>`
}


function schedule(){
 if(tab===3)return calendarView()
 if(tab===1)return daily()
 if(tab===2)return timeLogPage()
 return gantt()
}
function timeLogPage(){
 const cap=dayCap(),unit=timeUnit()
 const ids=activeIds()
 const totalHrs=hours()
 const loggedTasks=ids.filter(i=>cards[i].hours>0)
 const avgHrs=loggedTasks.length?(totalHrs/loggedTasks.length):0
 const byDay=new Map()
 for(const i of ids){
  const c=cards[i],key=c.due||c.start||'undated'
  if(!byDay.has(key))byDay.set(key,[])
  byDay.get(key).push(i)
 }
 const dayKeys=[...byDay.keys()].sort((a,b)=>a==='undated'?1:b==='undated'?-1:a.localeCompare(b))
 const daySum=list=>+list.reduce((s,i)=>s+(Number(cards[i].hours)||0),0).toFixed(2)
 const overloaded=dayKeys.filter(k=>k!=='undated'&&daySum(byDay.get(k))>cap).length
 const todaySum=daySum(byDay.get(today)||[])
 const dayFlag=sum=>{
  if(sum<=0)return ''
  const diff=+(sum-cap).toFixed(2)
  if(diff>0)return `<span class="lateFlag">${uiIcon('alert')}Over +${fmtDuration(diff,unit)}</span>`
  if(sum>=cap*0.85)return `<span class="waitFlag">${uiIcon('clock')}Tight</span>`
  return `<span class="readyFlag">OK</span>`
 }
 const timeRow=i=>{
  const c=cards[i],hrs=+(Number(c.hours)||0).toFixed(2)
  const span=c.start&&c.due&&c.start!==c.due?`${shortDay(dayNo(c.start))} – ${shortDay(dayNo(c.due))}`:fmt(c.due||c.start)
  return `<button class="row timeRow" onclick="task(${i})"><small>${code(i)}</small><div><b>${esc(c.title)}</b><p>${span}</p><div class="metaRow">${tags(c)}${tonePill(c.tone)}${relationPill(c)}</div></div><span class="hrsBadge ${hrs>0?'hasHrs':''}" title="${hrs} h / ${+(hrs/cap).toFixed(2)} d">${fmtDuration(hrs,unit)}</span>${badge(states[c.status],[0,1,3,2][c.status])} ›</button>`
 }
 const groupsHtml=dayKeys.map(k=>{
  const list=byDay.get(k),sum=daySum(list),pct=Math.min(100,Math.round(sum*100/cap))
  const label=k==='undated'?'No date':asDate(dayNo(k)).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
  const tone=sum>cap?'#dc2626':sum>=cap*0.85?'#d97706':'#16a34a'
  return `<section class="box timeGroup"><div class="timeGroupHead"><div><h3>${label}${k===today?' <span class="tag" style="--c:#2563eb">Today</span>':''}</h3><p class="muted">${list.length} task${list.length===1?'':'s'}${k==='undated'?' · Not counted in daily load':''}</p></div><div class="timeGroupMeta">${k!=='undated'?dayFlag(sum):''}<b class="tabular">${fmtDuration(sum,unit)}${k!=='undated'?' / '+fmtDuration(cap,unit):''}</b></div></div>${k!=='undated'?`<div class="track" style="--c:${tone}"><i style="width:${pct}%"></i></div>`:''}${list.map(timeRow).join('')}</section>`
 }).join('')
 return `<div class="pulse timePulse">
  <div class="box" style="--tone:#2563eb"><span>Total logged</span><b>${fmtDuration(totalHrs,unit)}</b></div>
  <div class="box" style="--tone:${todaySum>cap?'#dc2626':todaySum>=cap*0.85?'#d97706':'#16a34a'}"><span>Today</span><b>${fmtDuration(todaySum,unit)} / ${fmtDuration(cap,unit)}</b></div>
  <div class="box" style="--tone:${overloaded?'#dc2626':'#16a34a'}"><span>Overloaded days</span><b>${overloaded}</b></div>
  <div class="box" style="--tone:#7c3aed"><span>Avg per task</span><b>${fmtDuration(avgHrs,unit)}</b></div>
 </div>
 <div class="timeCapBar"><div class="tools"><div class="calModes unitSwitch" role="group" aria-label="Display unit"><button type="button" aria-pressed="${unit==='hours'}" onclick="project.timeUnit='hours';save()">Hours</button><button type="button" aria-pressed="${unit==='days'}" onclick="project.timeUnit='days';save()">Days</button></div><label>1 day =<input type="number" min="0.5" max="24" step="0.5" value="${cap}" onchange="const v=+this.value;if(v>=0.5&&v<=24){project.dailyCapacity=v;save()}">h</label></div><p class="muted">Grouped by due date (never double-counted). Click any row to edit.</p></div>
 ${groupsHtml||'<section class="box"><p class="muted">No active tasks to log time against.</p></section>'}`
}
function initialDetails(){
 return {'CL-02':{items:[['Check door number',true],['Verify door swing',false],['Compare drawing A-101 with model',false]]},'L-01':{items:[['Review lesson K-04',true],['Test model changes',false]]},'H-01':{items:['Mon','Tue','Wed','Thu','Fri'].map((x,i)=>[x,i<3])}}
}
let details=initialDetails()
function learning(){
 const list=details['L-01'].items,n=list.filter(x=>x[1]).length
 return bar(Math.round(100*n/list.length))+'Reviewed '+n+' of '+list.length+' topics'
}
function recordPanel(id,desc){
 const d=details[id]||{},items=d.items||[]
 return `<div style="--c:#078676">${id==='G-01'?'':['CL-02','L-01','H-01'].includes(id)?'':'<p>'+desc+'</p>'}
 ${items.map(([x,on],i)=>`<label class="row"><input style="width:auto" type="checkbox" ${on?'checked':''} onchange="details['${id}'].items[${i}][1]=this.checked;save()"><span style="${on?'text-decoration:line-through;color:#688093':''}">${esc(x)}</span></label>`).join('')}
 <form class="tools" style="margin-top:12px" onsubmit="event.preventDefault();addStep('${id}',this.elements.step.value)"><input name="step" required placeholder="Add a checklist item" maxlength="200"><button>＋ Add</button></form>
 <details ${d.note?'open':''}><summary style="cursor:pointer;margin:12px 0">Notes · ${id}</summary><form onsubmit="event.preventDefault();(details['${id}']??={}).note=this.elements.memo.value;save()"><textarea name="memo" placeholder="Decisions and details">${esc(d.note||'')}</textarea><button>Save notes</button></form></details></div>`
}
function addStep(id,value){if(!value.trim())return;let d=details[id]??={};(d.items??=[]).push([value.trim(),false]);save()}
function network(c){
 const items=[['Project',esc(project.code),'go(8)'],...c.links.filter(i=>!cards[i].archived).map(i=>['Task',code(i),'openGraph('+i+')']),...coordRefs().filter(r=>c.refs.includes(r.id)).map(r=>[groups[r.p][r.t],r.id,`followRef('${r.id}')`]),['Time Entry',c.hours+' hr.','go(2,2)']]
 const points=items.slice(0,10).map(([a,b,f],i,arr)=>{let rad=i*2*Math.PI/arr.length;return {a,b,f,x:50+37*Math.sin(rad),y:50-40*Math.cos(rad)}})
 return `<div class="graph"><svg>${points.map(({x,y})=>`<line x1="50%" y1="50%" x2="${x}%" y2="${y}%" stroke="#a4b8d7" stroke-width="2"/>`).join('')}</svg>${points.map(({a,b,f,x,y})=>`<button style="left:${x}%;top:${y}%;width:21%;padding:6px 0" onclick="${f}">${a}<span>${b}</span></button>`).join('')}<button class="primary" style="left:50%;top:50%" onclick="task(${focusId})">Task · ${code(focusId)}<span>Edit card</span></button></div>${items.length>10?'<p>Showing 10 nodes. All records below.</p>':''}`
}


let draftNext=[],noticeTimer
function successors(j){return cards.flatMap((c,i)=>c.requires.includes(j)?[i]:[])}
function pending(c){return c.requires.filter(i=>!cards[i].archived&&cards[i].status!==3)}
function warnEarly(c){
 const waiting=pending(c)
 if(!waiting.length||!c.status)return
 document.getElementById('earlyNotice')?.remove()
 const el=document.createElement('div')
 el.id='earlyNotice';el.setAttribute('role','status')
 el.textContent='Saved · Unfinished predecessors '+waiting.map(code).join(', ')
 document.body.append(el)
 clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>el.remove(),5000)
}
function progressFor(c){
 const n=c.steps.length,done=c.steps.filter(s=>s.done).length
 return {n,done,pct:n?Math.round(100*done/n):0}
}
function progressBar(c){
 const {n,done,pct}=progressFor(c)
 return n?`<div class="tinySteps">☑ ${done} / ${n}<progress max="100" value="${pct}"></progress>${pct}%</div>`:''
}
function statusFlags(c){
 const waiting=pending(c),late=overdueDays(c),slip=c.status!==3?slipInfo(c):null
 return (late?`<span class="lateFlag">${uiIcon('alert')}Overdue ${late}d</span>`:'')+
 (slip?`<span class="slipFlag" title="Original due ${fmt(slip.first)}">↻ +${slip.days}d</span>`:'')+
 (waiting.length?`<span class="waitFlag">${uiIcon('clock')}Waiting on · ${waiting.map(code).join(', ')}</span>`:c.requires.some(i=>!cards[i].archived)?'<span class="readyFlag">✓ Predecessors complete</span>':'')
}
function summaryFor(c){
 const flags=statusFlags(c)
 return progressBar(c)+(flags?`<div class="metaRow">${flags}</div>`:'')
}
function appendCheck(redraw=true){
 const input=document.getElementById('newStep')
 if(!input.value.trim())return
 draft.steps.push({text:input.value.trim(),done:false})
 input.value=''
 if(redraw){drawSteps();input.focus()}
}
function appendLog(redraw=true){
 const input=document.getElementById('newLog')
 if(!input||!input.value.trim())return
 ;(draft.logs??=[]).unshift({date:today,note:input.value.trim()})
 input.value=''
 if(redraw){drawLogs();input.focus()}
}
function drawLogs(){
 const panel=document.getElementById('logRows'),list=draft.logs||[]
 const counter=document.getElementById('countLogs')
 if(counter)counter.textContent=list.length?list.length+' entries':''
 if(!panel)return
 panel.innerHTML=list.map((l,i)=>`<div class="edge"><div><small>${calendarFmt(l.date)}</small><br>${esc(l.note)}</div><button type="button" aria-label="Remove log ${i+1}" onclick="draft.logs.splice(${i},1);drawLogs()">×</button></div>`).join('')
}
function updateCount(){
 const {n,done,pct}=progressFor(draft)
 document.getElementById('countSteps').textContent=done+' / '+n+' · '+pct+'%'
 document.getElementById('stepProgress').value=pct
}
function drawSteps(){
 const panel=document.getElementById('checkRows')
 panel.innerHTML='<progress aria-label="Subtask progress" max="100" id="stepProgress"></progress>'
 draft.steps.forEach((step,i)=>{
   const row=document.createElement('div')
   row.className='checkRow'
   row.innerHTML=`<input type="checkbox" aria-label="Complete ${i+1}"><input type="text" maxlength="200" aria-label="Subtask name ${i+1}"><button type="button" aria-label="Remove subtask ${i+1}">×</button>`
   const [check,text,remove]=row.children
   check.checked=step.done;text.value=step.text
   check.onchange=()=>{step.done=check.checked;updateCount()}
   text.oninput=()=>step.text=text.value
   remove.onclick=()=>{draft.steps.splice(i,1);drawSteps()}
   panel.append(row)
 })
 updateCount()
}
// A new cycle through the edited card must connect one successor to one prerequisite.
function hasCycle(before=draft.requires,after=draftNext,edited=editId){
 const seen=new Set(),stack=[...before]
 while(stack.length){
   const i=stack.pop()
   if(i===edited||seen.has(i))continue
   if(after.includes(i))return true
   seen.add(i)
   stack.push(...cards[i].requires)
 }
 return false
}
function addEdge(side,id){
 if(id==='')return
 const list=side==='before'?draft.requires:draftNext
 list.push(+id)
 const invalid=hasCycle()
 if(invalid)list.pop()
 drawDeps()
 if(invalid)document.getElementById('cycleWarning').textContent='This would create a dependency cycle.'
}
function drawDeps(){
 const waiting=pending(draft)
 const group=(side,label,items)=>`<label>${label}<select onchange="addEdge('${side}',this.value)"><option value="">＋ Select a card</option>${cards.map((c,i)=>c.archived||i===editId||items.includes(i)?'':`<option value="${i}">${code(i)} · ${esc(c.title)}</option>`).join('')}</select></label>${items.map((i,k)=>`<div class="edge"><div>${code(i)} · ${esc(cards[i].title)}<br>${cards[i].archived?badge('Archive',5):badge(states[cards[i].status],[0,1,3,2][cards[i].status])}</div><button type="button" aria-label="Unlink ${code(i)}" onclick="${side==='before'?'draft.requires':'draftNext'}.splice(${k},1);drawDeps()">×</button></div>`).join('')}`
 document.getElementById('cycleWarning').textContent=''
 document.getElementById('dependencies').innerHTML=group('before','Predecessors',draft.requires)+
 (waiting.length?`<div class="waitFlag">${waiting.map(code).join(', ')} incomplete · ${+editorForm.elements.progress.value?'You can still save':'You can still start'}</div>`:draft.requires.some(i=>!cards[i].archived)?'<span class="readyFlag">✓ All predecessors complete</span>':'')+
 group('after','Successors',draftNext)
}
function validateDates(){
 const a=editorForm.elements.startDate.value,b=editorForm.elements.deadline.value
 const bad=a&&b&&a>b
 editorForm.elements.deadline.setCustomValidity(bad?'Due date cannot precede start':'')
 document.getElementById('dateHint').textContent=bad?'Due date cannot precede start':a&&b?'Duration '+(dayNo(b)-dayNo(a)+1)+' days · Inclusive':'Set both dates to show on Gantt'
 return !bad
}
function archivePage(){
 const rows=cards.map((c,i)=>!c.archived?'':`<div class="row"><div><small>${code(i)} · ${states[c.status]}</small><h3>${esc(c.title)}</h3><p>${c.files.length} files · ${c.steps.length} subtasks</p></div><button onclick="restoreCard(${i})">Restore</button><button class="danger" onclick="confirmAction(${i},true)">Delete permanently</button></div>`).join('')
 return `<div class="box"><h3>Archive · Archived tasks</h3><p>Archived tasks are excluded from schedules and dependencies. Restoring brings back remaining links.</p><br>${rows||'No cards in Archive'}</div>`
}
function restoreCard(i){cards[i].archived=false;tab=0;filter=tagFilter=toneFilter='';save()}
function confirmAction(i,remove){
 const c=cards[i],dlg=document.createElement('dialog')
 const label=remove?'Delete permanently':'Move to Archive'
 dlg.innerHTML=`<small>${code(i)}</small><h2 style="overflow-wrap:anywhere">${label} · ${esc(c.title)}?</h2><p>${remove?'Delete this card, its subtasks, '+c.files.length+' files and links? Recovery from Archive is unavailable':'Keep the last saved version under Tasks → Archive You can restore it later.'}</p><div class="tools" style="margin-top:22px"><button autofocus>Cancel</button><button class="${remove?'danger':'primary'}">${label}</button></div>`
 document.body.append(dlg)
 dlg.onclose=()=>dlg.remove()
 const [cancel,confirmButton]=dlg.querySelectorAll('button')
 cancel.onclick=()=>dlg.close()
 confirmButton.onclick=()=>{
   if(remove){
     recycleCardFiles(i,c.files,c.title)
     // Array positions are permanent IDs. Leave a hole so no surviving reference changes.
     delete cards[i]
     cards.forEach(other=>{
       other.links=other.links.filter(v=>v!==i)
       other.requires=other.requires.filter(v=>v!==i)
     })
   }else c.archived=true
   dlg.close();detail.close();detail.replaceChildren();draft=null;editorForm=null
   save()
 }
 dlg.showModal()
}
const dayNo=d=>Date.parse(d+'T00:00:00Z')/86400000
const asDate=n=>new Date(n*86400000)
const shortDay=n=>asDate(n).toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'})
let scaleMode=0
function gantt(){
 const ids=activeIds(),ordered=ids.filter(i=>cards[i].start&&cards[i].due).sort((a,b)=>cards[a].start.localeCompare(cards[b].start)||cards[a].due.localeCompare(cards[b].due)||a-b)
 // Keep each dependency chain together, even when dates overlap.
 const planned=[],seen=new Set(),children=new Map(ordered.map(i=>[i,[]]))
 for(const i of ordered)for(const j of cards[i].requires)children.get(j)?.push(i)
 function visit(i){
   if(seen.has(i))return
   seen.add(i)
   for(const j of cards[i].requires)if(children.has(j))visit(j)
   planned.push(i)
   for(const j of children.get(i))visit(j)
 }
 for(const i of ordered)visit(i)
 const missing=ids.filter(i=>!cards[i].start||!cards[i].due)
 const first=planned.length?dayNo(cards[ordered[0]].start):dayNo(today)
 const last=planned.reduce((v,i)=>Math.max(v,dayNo(cards[i].due)),first)
 const unit=scaleMode||([1,7,30,90,365].find(n=>(last-first)/n<32)||Math.ceil((last-first)/30))
 const step=Math.max(unit,Math.ceil((last-first+1)/500))
 const start=Math.max(dayNo("0001-01-01"),first-1),cols=Math.max(10,Math.ceil((last-start+2)/step))
 const cell=step===1?76:96,width=cols*cell+20,H=70,height=planned.length*H
 const x=d=>(dayNo(d)-start)*cell/step
 const coords=new Map(planned.map((i,r)=>{
   const c=cards[i],left=Math.max(16,x(c.start)+7)
   return [i,{left,right:Math.max(left+12,x(c.due)+cell/step-7),y:r*H+H/2}]
 }))
 let links=[],conflicts=0
 for(const i of planned){
   const b=coords.get(i)
   for(const j of cards[i].requires){
     const a=coords.get(j)
     if(!a)continue
     const conflict=cards[j].due>=cards[i].start
     if(conflict)conflicts++
     const from=a.right,to=b.left,Y=a.y+(b.y>a.y?1:-1)*H/2
     const path=to-from>=14?`M${from} ${a.y} H${(from+to)/2} V${b.y} H${to-1}`:
       `M${from} ${a.y} h10 V${Y} H${to-10} V${b.y} H${to-1}`
     const ink=conflict?'#c75917':'#375b98'
     const label=`Select Dependency ${code(j)} → ${code(i)}`
     links.push(`<g class="edgeControl" role="button" tabindex="0" aria-label="${label}" aria-pressed="false" data-from="${j}" data-to="${i}" onclick="chooseEdge(this)" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();chooseEdge(this)}">
       <title>${label}</title>
       <path class="edgeHit" d="${path}" stroke="transparent" stroke-width="16" stroke-linejoin="round" fill="none"/>
       <path class="dependency" d="${path}" stroke="${ink}" stroke-width="2" stroke-linejoin="round" fill="none" ${conflict?'stroke-dasharray="5 3"':''} marker-end="url(#${conflict?'late':'normal'})"/></g>`)
   }
 }
 const byDay=Array.from({length:cols},(_,k)=>{
   const n=start+k*step
   return planned.filter(i=>dayNo(cards[i].start)<n+step&&dayNo(cards[i].due)>=n)
 })
 const days=Array.from({length:cols},(_,i)=>{
   const n=start+i*step,weekend=step===1&&[0,6].includes(asDate(n).getUTCDay()),current=n<=dayNo(today)&&dayNo(today)<n+step
   const list=byDay[i]
   return `<button type="button" onclick="dayTasks(${n},${step})" ${list.length?'':'disabled'} class="gDay ${current?'now':weekend?'weekend':''}" style="width:${cell}px"><small>${step===1?asDate(n).toLocaleDateString('en-GB',{weekday:'short',timeZone:'UTC'}):asDate(n).getUTCFullYear()}</small><b>${shortDay(n)}</b><span class="dayTotal">${list.length?list.length+' tasks':'–'}</span>${showLoad?`<span class="loadStack">${list.slice(0,2).map(j=>`<span style="--ink:${gColors[cards[j].status]}">${code(j)}</span>`).join('')}${list.length>2?`<em>+${list.length-2} tasks</em>`:''}</span>`:''}</button>`
 }).join('')
 const labels=planned.map(i=>{
   const c=cards[i],prev=c.requires.filter(j=>!cards[j].archived)
   return `<button class="gTask ${selectedTasks.has(i)?'multiPicked':''}" data-task="${i}" onclick="if(!event.detail||!this.dataset.dragged)task(${i})"><i class="rowGrip" title="Drag to the next row">↗</i><b>${c.locked?uiIcon('lock'):''}${c.milestone?'<span class="labelDiamond" aria-label="Milestone"></span>':''}${code(i)}　${esc(c.title)}</b><span>${shortDay(dayNo(c.start))} – ${shortDay(dayNo(c.due))}${prev.length?'　← '+prev.map(code).join(', '):''}</span></button>`
 }).join('')
 const bars=planned.map(i=>{
   const c=cards[i],a=coords.get(i),w=a.right-a.left
   return `<button class="gBar ${selectedTasks.has(i)?'multiPicked':''} ${c.milestone?'gMark':''} ${c.locked?'gLock':''} ${w<42?'slim':''}" data-task="${i}" aria-label="${code(i)}" style="left:${a.left}px;top:${a.y-14}px;width:${w}px;background:${gColors[c.status]}" title="${code(i)} · ${esc(c.title).replaceAll('"','&quot;')} · ${fmt(c.start)} – ${fmt(c.due)}" onclick="if(!event.detail||!this.dataset.dragged)task(${i})"><span class="grip leftGrip" data-mode="start" title="Drag to change start"></span>${c.milestone?'<span class="goldDiamond" aria-hidden="true"></span>':''}${w>49?code(i):''}<span class="grip rightGrip" data-mode="due" title="Drag to change due date"></span><span class="wireGrip" data-mode="link" title="Drag to successor">↗</span></button>`
 }).join('')
 const marker=(id,color)=>`<marker id="${id}" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0 L7 3.5 L0 7Z" fill="${color}"/></marker>`
 return `<section class="box ganttBox ${showLoad?'expanded':''}"><div class="flex"><div><h3>Gantt Chart · ${esc(project.code)}</h3><p>${planned.length} tasks · ${links.length} links ${planned.length?' · '+fmt(cards[ordered[0]].start)+' – '+fmt(asDate(last).toISOString().slice(0,10)):''}</p></div><div class="tools"><button aria-pressed="${showLoad}" onclick="toggleLoad()">${showLoad?'Collapse':'Daily load'}</button><select aria-label="Dates" onchange="scaleMode=+this.value;render()">${[[0,'Auto'],[1,'Daily'],[7,'Every 7 days'],[30,'Every 30 days']].map(([n,t])=>`<option value="${n}" ${scaleMode===n?'selected':''}>${t}</option>`).join('')}</select><button class="primary" onclick="task(-1)">＋ Add card</button></div></div>
 ${shiftToolbar()}<div class="key">${states.map((s,i)=>badge(s,[0,1,4,2][i])).join('')}<span>→ Predecessor to successor</span><span style="color:#ac490e">⇢ Overlap (${conflicts})</span></div>
 ${planned.length?`<div class="gScroll" data-day="${start}" data-step="${step}" data-cell="${cell}"><div class="gLabels"><strong>Task / Dates<div id="columnGrip" tabindex="0" role="separator" aria-orientation="vertical" aria-label="Resize task column" title="Drag to resize · Double-click to reset"></div><span>Click a date to see all tasks</span></strong>${labels}</div><div class="gPlot" style="--cell:${cell}px;width:${width}px"><div class="gDays">${days}</div><div class="gRows" style="height:${height}px">${dayNo(today)>=start&&dayNo(today)<start+cols*step?`<div style="position:absolute;inset:0 auto 0 ${Math.floor((dayNo(today)-start)/step)*cell}px;width:${cell}px;background:#2462de0a"></div>`:''}${bars}<svg width="${width}" height="${height}"><defs>${marker('normal','#375b98')}${marker('late','#c75917')}</defs>${links.join('')}</svg></div></div></div>`:'<p>No scheduled tasks</p>'}
 <p class="muted">Drag center to move · Drag edges to resize · Drag ↗ between tasks to link · Select a line and press Delete to unlink · Esc to cancel</p>
 ${missing.length?'<h2>Missing dates</h2>'+missing.map(row).join(''):''}</section>`
}

const gColors=['#627595','#2864d9','#9960bb','#098471']
const isoDay=n=>asDate(n).toISOString().slice(0,10)
let showLoad=true,gesture=null
function dayTasks(n,step){
 const ids=activeIds().filter(i=>{let c=cards[i];return c.start&&c.due&&dayNo(c.start)<n+step&&dayNo(c.due)>=n})
 detail.className='dayList'
 detail.innerHTML=`<div class="flex"><small>${esc(project.code)} · ${ids.length} tasks</small><button onclick="detail.close()">Close ×</button></div><h2>${fmt(isoDay(n))}${step>1?' – '+fmt(isoDay(n+step-1)):''}</h2>${ids.map(i=>`<button class="row" onclick="detail.close();task(${i})"><small>${code(i)}</small><div><b>${esc(cards[i].title)}</b><p>${fmt(cards[i].start)} – ${fmt(cards[i].due)}</p></div>${badge(states[cards[i].status],[0,1,4,2][cards[i].status])}</button>`).join('')}`
 detail.showModal()
}
function refreshTimeline(persist=false){
 const old=document.querySelector('.gScroll')
 const y=old?.scrollTop||0,x=old?.scrollLeft||0
 if(persist)save();else render()
 const next=document.querySelector('.gScroll')
 if(next&&old){
  next.scrollTop=y
  next.scrollLeft=x+(Number(old.dataset.day)-Number(next.dataset.day))*Number(next.dataset.cell)/Number(next.dataset.step)
 }
}
function toggleLoad(){showLoad=!showLoad;refreshTimeline()}
function edgeError(from,to){
 if(from===to)return 'Cannot link a task to itself'
 if(cards[to].requires.includes(from))return 'Already linked'
 if(hasCycle([from],[to],-1))return 'Dependency cycle detected'
 return ''
}
function clearEdge(){
 document.querySelector('.edgeControl[aria-pressed="true"]')?.setAttribute('aria-pressed','false')
 document.getElementById('edgeSelection')?.remove()
}
function chooseEdge(edge){
 clearEdge()
 document.getElementById('earlyNotice')?.remove()
 edge.setAttribute('aria-pressed','true')
 edge.focus({preventScroll:true})
 const hint=document.createElement('div')
 hint.id='edgeSelection'
 hint.innerHTML='<span>Select '+code(+edge.dataset.from)+' → '+code(+edge.dataset.to)+'</span><button class="danger">Remove link (Delete)</button><button>Cancel (Esc)</button>'
 hint.querySelector('button').onclick=()=>deleteEdge(edge)
 hint.lastElementChild.onclick=clearEdge
 edge.closest('.ganttBox').append(hint)
}
function deleteEdge(edge){
 if(!edge.isConnected||edge.getAttribute('aria-pressed')!=='true')return
 clearEdge()
 unlinkTasks(+edge.dataset.from,+edge.dataset.to)
}
document.addEventListener('keydown',e=>{
 const edge=document.querySelector('.edgeControl[aria-pressed="true"]')
 if(!edge||gesture||document.querySelector('dialog[open]')||e.isComposing||e.repeat)return
 if(e.key==='Escape')clearEdge()
 if(e.key==='Delete'&&e.target===edge){
   e.preventDefault()
   deleteEdge(edge)
 }
})
document.addEventListener('focusin',e=>{
 if(!e.target.closest('.edgeControl[aria-pressed="true"],#edgeSelection'))clearEdge()
})
function unlinkTasks(from,to){
 if(gesture||!cards[to]?.requires.includes(from))return
 const source=cards[from],target=cards[to],index=target.requires.indexOf(from)
 target.requires.splice(index,1)
 refreshTimeline(true)
 const pair=code(from)+' → '+code(to)
 ganttMessage('Dependency '+pair+' removed',()=>{
   if(cards[from]!==source||cards[to]!==target||source.archived||target.archived)
     return ganttMessage('Card changed. Check before reconnecting.')
   const reason=edgeError(from,to)
   if(reason)return ganttMessage(reason)
   target.requires.splice(index,0,from)
   refreshTimeline(true)
   ganttMessage('Restored '+pair+' removed')
 })
}
function ganttMessage(text,undo,btnText='Undo'){
 document.getElementById('earlyNotice')?.remove()
 const notice=document.createElement('div')
 notice.id='earlyNotice';notice.setAttribute('role','status');notice.textContent=text
 if(undo){
   const button=document.createElement('button')
   button.textContent=btnText
   button.onclick=undo
   notice.append(button)
 }
 document.body.append(notice)
 setTimeout(()=>notice.remove(),undo?10000:3500)
}
function showCopyModal(text,title='Summary for Teams / chat'){
 const dlg=document.createElement('dialog')
 dlg.className='coordModal'
 dlg.innerHTML=`<div class="flex"><h2>${esc(title)}</h2><button type="button" class="closeCopy">Close ×</button></div><p>Ready to paste into Microsoft Teams, Slack, LINE or email.</p><textarea rows="10" style="font-family:Consolas,monospace;font-size:13px">${esc(text)}</textarea><div class="tools" style="margin-top:10px"><button type="button" class="primary doCopy">Copy text</button></div>`
 document.body.append(dlg)
 dlg.onclose=()=>dlg.remove()
 dlg.querySelector('.closeCopy').onclick=()=>dlg.close()
 const box=dlg.querySelector('textarea')
 dlg.querySelector('.doCopy').onclick=async()=>{
  box.select()
  try{await navigator.clipboard.writeText(box.value)}catch{document.execCommand('copy')}
  dlg.close();ganttMessage('✓ Copied to clipboard')
 }
 dlg.showModal();box.select()
}
async function copySummary(text,title='Follow-up'){
 try{
  if(!navigator.clipboard)throw Error('clipboard')
  await navigator.clipboard.writeText(text)
  ganttMessage('✓ Copied for Teams · '+title,()=>showCopyModal(text,title),'View / edit')
 }catch{showCopyModal(text,title)}
}
document.addEventListener('pointerdown',e=>{
 if(!e.target.closest('.edgeControl,#edgeSelection'))clearEdge()
 const bar=e.target.closest('.gBar,.gTask')
 if(e.ctrlKey||e.metaKey||e.shiftKey)return
 if(!bar||!e.isPrimary||e.button!==0||gesture)return
 const grid=bar.closest('.gScroll'),id=+bar.dataset.task
 delete bar.dataset.dragged
 gesture={bar,grid,id,pointer:e.pointerId,x:e.clientX,y:e.clientY,scroll:grid.scrollLeft,limit:grid.scrollWidth-grid.clientWidth,mode:bar.matches('.gTask')?'link':e.target.dataset.mode||'move',
   first:dayNo(cards[id].start),last:dayNo(cards[id].due),scale:+grid.dataset.cell/grid.dataset.step,origin:+grid.dataset.day,
   style:bar.style.cssText,active:false}
 bar.setPointerCapture(e.pointerId)
})
function startPreview(g){
 g.active=true
 g.bar.dataset.dragged='1'
 g.bar.classList.add('dragging')
 g.grid.classList.add('editing')
 const tip=document.createElement('div')
 tip.className='gTip';document.body.append(tip);g.tip=tip
 if(g.mode==='link'){
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
   svg.classList.add('wireOverlay')
   document.body.append(svg)
   g.overlay=svg
   g.line=document.createElementNS('http://www.w3.org/2000/svg','path')
   g.line.setAttribute('fill','none');g.line.setAttribute('stroke-width','2.5')
   g.line.setAttribute('marker-end','url(#normal)')
   svg.append(g.line)
 }
}
function updatePreview(g){
 if(!g.grid.isConnected)return finishGesture(false)
 const {cx,cy,grid,bar,tip}=g
 let label=''
 if(g.mode==='link'){
   const to=document.elementFromPoint(cx,cy)?.closest('.gBar,.gTask')
   g.target?.classList.remove('goodTarget','badTarget')
   g.target=to
   g.error=to?edgeError(g.id,+to.dataset.task):'Drop on another row or bar'
   if(to)to.classList.add(g.error?'badTarget':'goodTarget')
   const rect={left:0,top:0},a=bar.querySelector('.rowGrip,.wireGrip').getBoundingClientRect()
   const x=a.left+a.width/2,y=a.top+a.height/2
   g.line.setAttribute('d',`M${x},${y} L${cx-rect.left},${cy-rect.top}`)
   g.line.setAttribute('stroke',to&&g.error?'#c24938':'#2255ba')
   label=g.error||code(g.id)+' → '+code(+to.dataset.task)
 }else{
   const delta=Math.round((cx-g.x+grid.scrollLeft-g.scroll)/g.scale)
   const min=dayNo('0001-01-01'),max=dayNo('9999-12-31')
   const shift=Math.max(min-g.first,Math.min(max-g.last,delta))
   g.a=g.mode==='move'?g.first+shift:g.mode==='start'?Math.max(min,Math.min(g.last,g.first+delta)):g.first
   g.b=g.mode==='move'?g.last+shift:g.mode==='due'?Math.min(max,Math.max(g.first,g.last+delta)):g.last
   const left=Math.max(16,(g.a-g.origin)*g.scale+7)
   bar.style.left=left+'px'
   bar.style.width=Math.max(12,(g.b+1-g.origin)*g.scale-7-left)+'px'
   bar.classList.toggle('slim',bar.offsetWidth<42)
   label=fmt(isoDay(g.a))+' – '+fmt(isoDay(g.b))+' · '+(g.b-g.a+1)+' days'
 }
 tip.textContent=label
 tip.style.left=Math.max(5,Math.min(cx+12,innerWidth-tip.offsetWidth-8))+'px'
 tip.style.top=Math.max(5,cy-54)+'px'
}
function scrollPreview(){
 const g=gesture
 if(!g?.active)return
 const rect=g.grid.getBoundingClientRect(),left=g.grid.querySelector('.gLabels').getBoundingClientRect().right
 const {scrollLeft,scrollTop}=g.grid
 if(g.cx>rect.right-22)g.grid.scrollLeft=Math.min(g.limit,g.grid.scrollLeft+8)
 if(g.cx>=left&&g.cx<left+22)g.grid.scrollLeft-=8
 if(g.mode==='link'){
   if(g.cy>rect.bottom-24)g.grid.scrollTop+=8
   if(g.cy<g.grid.querySelector('.gDays').getBoundingClientRect().bottom+20)g.grid.scrollTop-=8
 }
 if(g.grid.scrollLeft!==scrollLeft||g.grid.scrollTop!==scrollTop)updatePreview(g)
 if(gesture===g)g.frame=requestAnimationFrame(scrollPreview)
}
document.addEventListener('pointermove',e=>{
 const g=gesture
 if(!g||g.pointer!==e.pointerId)return
 if(!g.active){
  if(Math.hypot(e.clientX-g.x,e.clientY-g.y)<5)return
  startPreview(g);g.frame=requestAnimationFrame(scrollPreview)
 }
 g.cx=e.clientX;g.cy=e.clientY;updatePreview(g)
})
function finishGesture(commit){
 const g=gesture
 if(!g)return
 gesture=null
 if(g.bar.hasPointerCapture(g.pointer))g.bar.releasePointerCapture(g.pointer)
 if(!g.active)return
 cancelAnimationFrame(g.frame)
 g.bar.classList.remove('dragging','badTarget','goodTarget')
 g.grid.classList.remove('editing')
 g.target?.classList.remove('badTarget','goodTarget')
 g.bar.style.cssText=g.style;g.bar.classList.toggle('slim',g.bar.offsetWidth<42)
 g.tip.remove();g.overlay?.remove()
 if(!commit||!g.grid.isConnected)return
 if(g.mode==='link'){
   if(g.error)return ganttMessage(g.error)
   const next=+g.target.dataset.task
   cards[next].requires.push(g.id)
   refreshTimeline(true)
   ganttMessage('Linked '+code(g.id)+' → '+code(next)+' removed'+(cards[g.id].due>=cards[next].start?' · Overlap':''))
 }else if(g.a!==g.first||g.b!==g.last){
   if(g.mode==='move')requestShift(g.id,g.a-g.first)
   else if(!cards[g.id].locked&&!cards[g.id].milestone)confirmResize(g.id,isoDay(g.a),isoDay(g.b))
 }
}
document.addEventListener('pointerup',e=>{
 if(e.pointerId!==gesture?.pointer)return
 if(gesture.active){gesture.cx=e.clientX;gesture.cy=e.clientY;updatePreview(gesture)}
 finishGesture(true)
})
for(const name of ['pointercancel','lostpointercapture'])document.addEventListener(name,e=>{if(e.pointerId===gesture?.pointer)finishGesture(false)})
window.addEventListener('blur',()=>finishGesture(false))
document.addEventListener('keydown',e=>{if(e.key==='Escape')finishGesture(false)})







