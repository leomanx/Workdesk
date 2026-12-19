function columnWidth(value){
 const width=Math.min(720,Math.max(135,Math.round(value)))
 document.documentElement.style.setProperty('--taskWidth',width+'px')
 try{localStorage.setItem('taskWidth',String(width))}catch{}
}
try{if(+localStorage.taskWidth)columnWidth(+localStorage.taskWidth)}catch{}
document.addEventListener('pointerdown',e=>{
 const grip=e.target.closest('#columnGrip')
 if(!grip||e.button!==0)return
 const start=e.clientX,w=grip.parentElement.offsetWidth
 grip.setPointerCapture(e.pointerId)
 grip.onpointermove=p=>columnWidth(w+p.clientX-start)
 grip.onlostpointercapture=()=>grip.onpointermove=null
})
document.addEventListener('dblclick',e=>{if(e.target.id==='columnGrip')columnWidth(260)})
document.addEventListener('keydown',e=>{
 if(e.target.id!=='columnGrip'||!['ArrowLeft','ArrowRight'].includes(e.key))return
 e.preventDefault()
 columnWidth(e.target.parentElement.offsetWidth+(e.key==='ArrowRight'?20:-20))
})
const coordStates=['Open','In review','Waiting','Closed']
const coordData=id=>details[id]?.coord||{owner:'',due:'',status:0}
let coordFilter=''
function coordinationRegister(){
 const rows=records[3].map(([id,title],i)=>{if(i<2)return ''
  const c=coordData(id)
  if(coordFilter!==''&&+coordFilter!==c.status)return ''
  return `<button class="coordRow" onclick="go(3,${i});document.getElementById('coordForm').scrollIntoView({block:'center'})"><b>${id}</b><span>${esc(title)}</span><span>${esc(c.owner||'No contact')}</span><span>${c.due?calendarFmt(c.due):'—'}</span>${badge(coordStates[c.status],[1,4,3,2][c.status])}</button>`
 }).join('')
 return `<section class="box"><div class="flex"><h3>Coordination register</h3><select aria-label="Filter by status" onchange="coordFilter=this.value;render()"><option value="">All statuses</option>${options(coordStates,coordFilter)}</select></div><div style="overflow:auto"><div class="coordRow"><small>ID</small><small>Record</small><small>Contact</small><small>Follow-up</small><small>Status</small></div>${rows||'<p>No matching records</p>'}</div></section>`
}
function coordinationFields(id){
 const c=coordData(id)
 return `<form id="coordForm" class="box" onsubmit="event.preventDefault();saveCoord(this,'${id}')"><b>${id}</b><label>Contact<input name="owner" value="${esc(c.owner).replaceAll('"','&quot;')}" placeholder="No contact"></label><label>Follow-up date<input type="date" name="due" value="${c.due}"></label><label>Status<select name="status">${options(coordStates,c.status)}</select></label><button class="primary">Save record</button></form>`
}
function saveCoord(form,id){
 const f=new FormData(form)
 const d=details[id]??={}
 d.coord={owner:f.get('owner').trim(),due:f.get('due'),status:+f.get('status')}
 save();ganttMessage(id+' updated')
}

