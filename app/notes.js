let noteKey='',noteQuery='',noteFilter='',noteDraftFiles=[]
const notes=()=>details.notebook||[]
const noteTasks=n=>activeIds().filter(i=>cards[i].refs.includes(n.id))
const noteSearch=n=>[n.id,n.title,n.text,n.source,...n.tags,...(n.files||[]).map(f=>f.name),...n.issues.flatMap(id=>[id,findCoord(id)?.title]),...noteTasks(n).flatMap(i=>[code(i),cards[i].title])].join(' ')
function showNote(id){noteKey=id;noteFilter=noteQuery='';go(4,4)}
function issueNotes(id){
 return `<details><summary>Knowledge notes (${notes().filter(n=>n.issues.includes(id)).length})</summary><button onclick="writeNote('','${id}')">＋ Note</button>${notes().filter(n=>n.issues.includes(id)).map(n=>`<button class="row" onclick="showNote('${n.id}')">${esc(n.title)} ↗</button>`).join('')}</details>`
}
function noteHome(){
 return `<div class="flex"><h2>My notes</h2><button class="primary" onclick="writeNote()">＋ New note</button></div><div class="tools"><input placeholder="Search notes, tags, sources, tasks or issues" aria-label="Search notes" value="${attr(noteQuery)}" oninput="noteQuery=this.value;document.getElementById('notebook').innerHTML=noteContent()"><select aria-label="Note filter" onchange="noteFilter=this.value;document.getElementById('notebook').innerHTML=noteContent()">${[['','All notes'],['pinned','★ Pinned'],['sources','With sources']].map(([v,label])=>`<option value="${v}" ${v===noteFilter?'selected':''}>${label}</option>`).join('')}</select></div><div id="notebook" class="coordLayout">${noteContent()}</div>`
}
function noteContent(){
 const list=notes().filter(n=>(!noteFilter||(noteFilter==='pinned'?n.pin:!!n.source))&&noteSearch(n).toLowerCase().includes(noteQuery.toLowerCase().trim())).sort((a,b)=>Number(b.pin)-Number(a.pin)||b.time-a.time)
 const n=list.find(r=>r.id===noteKey)||list[0]
 if(!n)return notes().length?'<p class="box">No matching notes. Try a different search or filter.</p>':`<section class="box" style="grid-column:1/-1"><small>Quick capture</small><h2>Save something worth remembering</h2><form onsubmit="event.preventDefault();quickNote(this)"><textarea name="body" required aria-label="Quick note" placeholder="Paste a useful detail or jot down a lesson. The first line becomes the title."></textarea><div class="flex"><p>Add tags and links later.</p><button class="primary">Save note</button></div></form></section>`
 const url=/^https?:\/\//i.test(n.source),nFiles=n.files||[],nImgs=nFiles.filter(f=>isImageData(f.data)),nDocs=nFiles.filter(f=>!isImageData(f.data))
 return `<div class="box">${list.map(r=>`<button class="recordPick ${r===n?'chosen':''}" onclick="noteKey='${r.id}';render()"><small>${r.pin?'★ ':''}${r.id}</small><b>${esc(r.title)}</b><p>${esc(r.tags.map(x=>'#'+x).join(' '))}${(r.files||[]).length?' · '+r.files.length+' files':''}</p></button>`).join('')}</div>
 <section class="box" style="overflow-wrap:anywhere"><div class="flex"><small>${n.id} · ${new Date(n.time).toLocaleDateString('en-GB')}</small><div class="tools"><button onclick="pinNote('${n.id}')">${n.pin?'★ Unpin':'☆ Pin'}</button><button onclick="writeNote('${n.id}')">Edit</button></div></div><h2>${esc(n.title)}</h2>
 ${n.tags.map(t=>badge('#'+esc(t),1)).join(' ')}<div style="white-space:pre-wrap;margin:18px 0">${esc(n.text)}</div>
 ${nImgs.length?`<div class="thumbGrid">${nImgs.map(f=>`<div class="thumbItem"><button type="button" class="thumbBtn" onclick="previewImage(this.firstElementChild.src,this.firstElementChild.alt)"><img src="${f.data}" alt="${attr(f.name)}"></button><small>${esc(f.name)}</small></div>`).join('')}</div>`:''}
 ${nDocs.map((f,k)=>`<div class="entry"><a download="${attr(f.name)}" href="${f.data}">↓ ${esc(f.name)} · ${Math.ceil(f.size/1024)} KB</a></div>`).join('')}
 ${n.source?'<p>Source · '+(url?`<a href="${attr(n.source)}" target="_blank" rel="noopener noreferrer">${esc(n.source)}</a>`:esc(n.source))+'</p>':''}
 <h2>Related issues</h2>${n.issues.map(id=>`<button class="row" onclick="openCoord('${id}')">${id} · ${esc(findCoord(id)?.title||'')} ↗</button>`).join('')||'<p>No issues linked</p>'}
 <div class="flex"><h2>Tasks</h2><button onclick="task(-1,0,-1,'${n.id}')">＋ Create task</button></div>${noteTasks(n).map(row).join('')||'<p>No active tasks linked</p>'}</section>`
}
function addNote(){
 const n={id:'N-'+String(notes().length+1).padStart(2,'0'),issues:[],tags:[],files:[],source:'',pin:false,time:Date.now()}
 ;(details.notebook??=[]).push(n)
 return n
}
function previewNoteFile(noteId,fileName){
 const f=(notes().find(x=>x.id===noteId)?.files||[]).find(x=>x.name===fileName)
 if(f)previewImage(f.data,f.name)
}
function renderNoteFiles(){
 const box=document.getElementById('noteFiles')
 if(!box)return
 box.innerHTML=noteDraftFiles.length?`<div class="thumbGrid">${noteDraftFiles.map((f,i)=>`<div class="thumbItem">${isImageData(f.data)?`<button type="button" class="thumbBtn" onclick="previewImage(noteDraftFiles[${i}].data,noteDraftFiles[${i}].name)"><img src="${f.data}" alt="${attr(f.name)}"></button>`:''}<div class="flex"><small>${esc(f.name)} · ${Math.max(1,Math.ceil(f.size/1024))} KB</small><button type="button" onclick="noteDraftFiles.splice(${i},1);renderNoteFiles()">×</button></div></div>`).join('')}</div>`:''
}
async function pasteNoteImages(files){
 if(!files.length)return
 const stamp=new Date().toISOString().slice(0,19).replace(/[T:]/g,'-')
 const added=await Promise.all(files.map((f,k)=>prepareAttachment(f,`note-${stamp}-${k+1}.jpg`)))
 if([...noteDraftFiles,...added].reduce((s,f)=>s+f.size,0)>20*1024*1024)return alert('Files exceed 20 MB')
 noteDraftFiles.push(...added);renderNoteFiles()
}
function quickNote(form){
 const text=form.elements.body.value.trim()
 if(!text)return
 const n=addNote();n.title=text.split('\n')[0].slice(0,75);n.text=text
 noteKey=n.id;noteFilter=noteQuery='';save()
}
function pinNote(id){const n=notes().find(n=>n.id===id);n.pin=!n.pin;noteKey=id;save()}
function writeNote(id='',issue='',library=false,capture=-1){
 const n=notes().find(x=>x.id===id)||{title:'',text:'',source:'',tags:[],files:[],issues:issue?[issue]:[]}
 noteDraftFiles=structuredClone(n.files||[])
 detail.className='coordModal'
 const choice=(field,key,title,on)=>`<label><input type="checkbox" name="${field}" value="${key}" ${on?'checked':''}>${esc(title)}</label>`
 detail.innerHTML=`<form><div class="flex"><h2>${id?'Edit':'New'} note</h2><button type="button" onclick="detail.close()">Cancel</button></div><label>Title<input name="subject" value="${attr(n.title)}" placeholder="Optional · defaults to first line"></label><label>Note<textarea name="body" required style="min-height:140px">${esc(n.text)}</textarea></label><label>Tags<input name="tags" value="${attr(n.tags.join(', '))}" placeholder="BIM, doors"></label><label>Source<input name="source" value="${attr(n.source)}" placeholder="Official server path, link, drawing no. or page"></label>
 <label class="drop" style="border:1px dashed #97aed4;padding:10px;text-align:center;border-radius:8px;cursor:pointer">＋ Attach screenshot/snippet or press Ctrl + V (saved under 03_Second_Brain/notes/)<input type="file" hidden multiple onchange="pasteNoteImages([...this.files]);this.value=''"></label><div id="noteFiles"></div>
 <details ${issue?'open':''}><summary>Link tasks and issues</summary><div class="choices">${coordItems().filter(r=>r.t!==1).map(r=>choice('issues',r.id,r.id+' · '+r.title,n.issues.includes(r.id))).join('')}${activeIds().map(i=>choice('tasks',i,code(i)+' · '+cards[i].title,cards[i].refs.includes(id))).join('')}</div></details><button class="primary">Save note</button></form>`
 renderNoteFiles()
 if(library)detail.querySelector('[name=source]').required=true
 detail.querySelector('form').onsubmit=e=>{
  e.preventDefault()
  const f=new FormData(e.target),text=f.get('body').trim()
  if(!text||library&&!f.get("source").trim())return
  const target=id?n:addNote()
  Object.assign(target,{title:f.get('subject').trim()||text.split('\n')[0].slice(0,75),text,tags:[...new Set(f.get('tags').split(',').map(x=>x.trim().replace(/^#+/,'')).filter(Boolean))],source:f.get('source').trim(),files:noteDraftFiles,issues:f.getAll('issues'),time:Date.now()})
  const ids=f.getAll('tasks').map(Number)
  for(const i of activeIds()){
   const c=cards[i];c.refs=c.refs.filter(v=>v!==target.id)
   if(ids.includes(i))c.refs.push(target.id)
  }

  detail.close();noteKey=target.id;noteFilter=noteQuery='';save()
  if(capture>=0)askCapture(capture,'Note')
 }
 detail.showModal()
}
window.addEventListener('hashchange',()=>{if(location.hash==='#knowledge')go(4)})
