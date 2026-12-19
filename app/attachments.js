const taskFileDir='02_Work_Management/tasks/attachments/'
function assignFileSlots(c){
 let seq=Number.isSafeInteger(c.fileSequence)?c.fileSequence:0
 const used=new Set()
 c.files.forEach((f,i)=>{
  if(!Number.isSafeInteger(f.slot)||f.slot<1||used.has(f.slot))f.slot=Math.max(i+1,seq+1)
  used.add(f.slot);seq=Math.max(seq,f.slot)
 })
 if(seq)c.fileSequence=seq
}
function taskDiskName(id,f,i){
 const slot=Number.isSafeInteger(f.slot)&&f.slot>0?f.slot:i+1
 let name=cleanFolderName(f.name).replace(/[. ]+$/,'')
 const ext=f.name.match(/\.[a-z0-9]{1,12}$/i)?.[0]
 if(ext&&!name.endsWith(ext))name=name.slice(0,80-ext.length)+ext
 return code(id)+'_'+slot+'_'+(name||'file')
}
function cardFileNames(c){
 if(!c.files?.length)return ''
 return `<span class="cardFileNames" title="${attr(c.files.map(f=>f.name).join(' · '))}">${c.files.length} file${c.files.length===1?'':'s'} · ${esc(c.files[0].name)}${c.files.length>1?' +'+(c.files.length-1):''}</span>`
}
function fileList(){
 const linked=linkedHere()
 document.getElementById('attachments').innerHTML=draft.files.map((f,i)=>{
  const rel=taskFileDir+taskDiskName(editId<0?cards.length:editId,f,i)
  const path=linked?(driveBinding.base?(driveBinding.base+'/'+driveBinding.folder+'/'+rel).replaceAll('/','\\'):driveBinding.folder+'/'+rel):''
  const saved=editId>=0&&cards[editId].files.some((v,k)=>v.data===f.data&&taskDiskName(editId,v,k)===taskDiskName(editId,f,i))
  return `<section class="attached"><div class="flex"><button type="button" class="fileName" onclick="previewCardFile(${i})">${isImageData(f.data)?'<img alt="" src="'+attr(f.data)+'">':''}<b>${esc(f.name)}</b></button><div class="tools"><button type="button" onclick="previewCardFile(${i})">Preview</button><button type="button" onclick="renameCardAttachment(${i})">Rename</button><button type="button" onclick="downloadFile(${i})">Download</button><button type="button" aria-label="Remove file" onclick="removeDraftAttachment(${i})">×</button></div></div>
  <small>${formatBytes(f.size??rawBytes(f).length)} · ${!saved?'Save card first':linked?'Destination':'Workdesk only · Link a folder in Files & Drive'}</small>
  ${path?`<details><summary>Folder location${driveBinding.base?'':' · relative to selected folder'}</summary><code>${esc(path)}</code><div class="tools"><button type="button" onclick="copySummary(this.closest('details').querySelector('code').textContent,'File location')">Copy path</button>${saved?`<button type="button" onclick="checkAttachment(this,${i})">Verify file</button>`:''}</div><output></output></details>`:''}</section>`
 }).join('')
}
function removeDraftAttachment(i){
 const file=draft.files[i]
 if(file)removedDraftFiles.push(structuredClone(file))
 draft.files.splice(i,1);fileList()
}
function renameCardAttachment(i){
 const file=draft?.files[i],row=document.querySelectorAll('#attachments .attached')[i]
 if(!file||!row)return
 const box=document.createElement('div')
 box.className='renameAttachment'
 box.innerHTML=`<label>File name<input type="text" maxlength="240" aria-label="File name" value="${attr(file.name)}"></label><div class="tools"><button type="button" class="primary">Apply name</button><button type="button">Cancel</button></div><small>Save the card to keep this change.</small><p role="alert"></p>`
 row.append(box)
 const input=box.querySelector('input'),buttons=box.querySelectorAll('button')
 const apply=()=>{
  const clean=input.value.trim()
  if(!clean||/[\\/:*?"<>|\x00-\x1f]/.test(clean)||/[. ]$/.test(clean)){box.querySelector('[role=alert]').textContent='Enter a valid file name.';input.focus();return}
  file.name=clean;fileList()
 }
 buttons[0].onclick=apply
 buttons[1].onclick=()=>box.remove()
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();apply()}else if(e.key==='Escape'){e.preventDefault();box.remove()}}
 input.focus();const dot=input.value.lastIndexOf('.');input.setSelectionRange(0,dot>0?dot:input.value.length)
}
const rawBytes=f=>Uint8Array.from(atob(f.data.split(',')[1]),c=>c.charCodeAt(0))
const sha256=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')
async function linkedFile(rel){
 const parts=rel.split('/'),name=parts.pop()
 const parent=await ensureNestedDir(projectDirHandle,parts,false)
 return (await parent.getFileHandle(name)).getFile()
}
async function bridgeReport(){
 const r=await fetch('/api/container/verify?project='+encodeURIComponent(driveBinding.folder))
 const report=await r.json()
 if(!report.ok||report.token!==driveBinding.token)throw Error('Folder changed. Check Files & Drive.')
 return report
}
async function checkAttachment(button,i){
 const output=button.closest('details').querySelector('output'),f=draft.files[i],rel=taskFileDir+taskDiskName(editId,f,i)
 button.disabled=true;output.textContent='Checking…'
 try{
  await saveQueue;await syncChain
  if(!linkedHere())throw Error('Reconnect the project folder.')
  const digest=projectDirHandle?await sha256(await (await linkedFile(rel)).arrayBuffer()):(await bridgeReport()).actual[rel]
  output.textContent=digest===await sha256(rawBytes(f))?'✓ Folder file matches this attachment · SHA-256':'File missing or different. Check Files & Drive.'
 }catch(e){output.textContent='Could not verify · '+e.message}
 finally{button.disabled=false}
}
function contentDigest(snapshot){
 const {project,cards,inbox,details}=snapshot
 return sha256(new TextEncoder().encode(JSON.stringify({project,cards,inbox,details})))
}
async function verifyFolder(button){
 const dlg=document.createElement('dialog')
 dlg.innerHTML='<div class="flex"><h2>Verify folder</h2><button>Close</button></div><div class="fileReport">Reading local files…</div>'
 document.body.append(dlg);dlg.onclose=()=>dlg.remove();dlg.querySelector('button').onclick=()=>dlg.close();dlg.showModal()
 const out=dlg.querySelector('.fileReport')
 try{
  await saveQueue;await syncChain
  if(!linkedHere())throw Error('Reconnect the project folder.')
  const state=projectDirHandle?JSON.parse(await (await linkedFile('05_System_Snapshots/sync_state.json')).text()):await bridgeReport()
  if(state.token!==driveBinding.token)throw Error('Folder version changed.')
  const paths=state.active||Object.keys(state.actual||state.hashes),bad=[],counts={}
  for(const path of paths){
   let actual
   try{actual=state.actual?state.actual[path]:await sha256(await (await linkedFile(path)).arrayBuffer())}catch{actual=null}
   const mod=path.split('/')[0]
   if(!actual||actual!==state.hashes[path])bad.push(path)
   else counts[mod]=(counts[mod]||0)+1
  }
  const current=buildContainerPayload().files.map(item=>item.path)
  const missing=current.filter(p=>!paths.includes(p))
  const old=Object.keys(state.hashes).filter(p=>!paths.includes(p))
  const status=!driveBinding.signature?'Sync once to compare with current project data.':driveBinding.signature===await contentDigest(currentData())?'Current project matches the last write.':'Project data differs from the last write. Sync again after checking conflicts.'
  out.innerHTML=`<h3>${paths.length-bad.length} / ${paths.length} files match the last folder write</h3><p>${status}</p>${moduleFolders.map(m=>`<p>${esc(m.dir)} · ${counts[m.dir]||0} verified</p>`).join('')}${bad.map(p=>'<p>Missing or modified · '+esc(p)+'</p>').join('')}${missing.map(p=>'<p>Not yet saved · '+esc(p)+'</p>').join('')}${old.length?`<details><summary>${old.length} earlier files excluded from this backup</summary>${old.map(p=>'<p>'+esc(p)+'</p>').join('')}</details>`:''}<p>Includes the folder map. Checks local files only. Cloud upload is reported by your drive app.</p>`
 }catch(e){out.textContent=e.message}
}
function csvRows(text){
 const sep=text.split(/\r?\n/,1)[0].includes('\t')?'\t':','
 let quoted=false,v='',row=[],rows=[]
 for(let i=0;i<=text.length&&rows.length<100;i++){
  const c=text[i]
  if(c==='"'){
   if(quoted&&text[i+1]==='"'){v+='"';i++}else quoted=!quoted
  }else if(i===text.length||!quoted&&(c===sep||c==='\n'||c==='\r')){
   if(row.length<30)row.push(v);v=''
   if(c!==sep){if(c==='\r'&&text[i+1]==='\n')i++;rows.push(row);row=[]}
  }else v+=c
 }
 return rows
}
function fileTable(rows){
 return '<table>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+esc(String(v).slice(0,500))+'</td>').join('')+'</tr>').join('')+'</table>'
}
async function previewCardFile(i){
 const f=draft.files[i],ext=f.name.split('.').pop().toLowerCase()
 const dlg=document.createElement('dialog')
 dlg.className='filePopup'
 dlg.innerHTML=`<div class="flex"><b>${esc(f.name)}</b><div class="tools"><button>Download</button><button>Close ×</button></div></div><p class="previewInfo">Card attachment · ${formatBytes(f.size)}</p><div class="fileStage"></div>`
 const panel=dlg.querySelector('.fileStage'),info=dlg.querySelector('.previewInfo')
 const [download,close]=dlg.querySelectorAll('button')
 let url
 close.onclick=()=>dlg.close();download.onclick=()=>downloadFile(i)
 dlg.onclose=()=>{if(url)URL.revokeObjectURL(url);dlg.remove()}
 document.body.append(dlg);dlg.showModal()
 try{
  const bytes=rawBytes(f)
  if(isImageData(f.data)){const img=new Image();img.src=f.data;img.alt=f.name;panel.append(img)}
  else if(ext==='pdf'&&new TextDecoder().decode(bytes.slice(0,5))==='%PDF-'&&navigator.pdfViewerEnabled!==false){
   url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}))
   const frame=document.createElement('iframe');frame.title=f.name;frame.src=url;panel.append(frame)
   info.textContent+=' · If the PDF viewer is unavailable, use Download.'
  }else if(['txt','csv','tsv','log','md','json'].includes(ext)){
   const text=new TextDecoder(bytes[0]===255&&bytes[1]===254?'utf-16le':'utf-8').decode(bytes.slice(0,262144))
   if(bytes.length>262144)info.textContent+=' · First 256 KB'
   if(['csv','tsv'].includes(ext)){info.textContent+=' · Up to 100 rows × 30 columns';panel.innerHTML=fileTable(csvRows(text))}
   else{const pre=document.createElement('pre');pre.textContent=text;panel.append(pre)}
  }else if(ext==='xlsx'){
   panel.textContent='Reading workbook…'
   const book=new ExcelJS.Workbook()
   await book.xlsx.load(bytes)
   if(!book.worksheets.length)throw Error()
   const select=document.createElement('select')
   select.setAttribute('aria-label','Worksheet')
   book.worksheets.forEach((s,j)=>select.add(new Option(s.name,String(j))))
   info.textContent+=' · First 100 rows × 30 columns · Saved values only '
   info.append(select)
   select.onchange=()=>{
    const s=book.worksheets[+select.value],n=Math.min(30,s.columnCount)
    panel.innerHTML=fileTable(Array.from({length:Math.min(100,s.rowCount)},(_,r)=>Array.from({length:n},(_,c)=>s.getCell(r+1,c+1).text)))
   }
   select.onchange()
  }else panel.textContent='No built-in preview for this file. Download to open it in a compatible app.'
 }catch{panel.textContent='Preview unavailable. Download the original file to open it.'}
}
function recycledFiles(){return details.deletedFiles??=[]}
function recycleCardFiles(card,files,title){
 for(const file of files)recycledFiles().push({id:crypto.randomUUID(),card,title,deletedAt:new Date().toISOString(),file:structuredClone(file)})
}
function recyclePanel(){
 const items=details.deletedFiles||[]
 return `<section class="box driveTile"><h3>${uiIcon('trash')} Recently deleted files <span class="driveCount">${items.length}</span></h3>
 <p>Keep files until you choose to delete them.</p>
 <div class="tools"><button onclick="openDeletedFiles()">Manage files</button><button onclick="openDeletedFolder()">Open folder</button></div></section>`
}
function openDeletedFiles(){
 const entries=recycledFiles()
 detail.className='coordModal'
 detail.innerHTML=`<div class="flex"><h2>Recently deleted files</h2><button onclick="detail.close()">Close</button></div><p>Restore a file or delete it from Workdesk. Backup copies may remain.</p><button onclick="openDeletedFolder()">Open folder</button><div>${entries.map((x,i)=>`<section class="box"><div class="flex"><div><b>${esc(x.file.name)}</b><p>${code(x.card)} · ${esc(x.title)} · ${esc(new Date(x.deletedAt).toLocaleString())}</p></div><div class="tools"><button onclick="restoreDeletedFile(${i})">Restore</button><button class="danger" onclick="deleteRecycledFile(${i})">Delete permanently</button></div></div></section>`).join('')||'<p>No deleted files.</p>'}</div>`
 detail.showModal()
}
async function openDeletedFolder(){
 if(!linkedHere()){
  const dlg=document.createElement('dialog');dlg.className='coordModal'
  dlg.innerHTML='<div class="flex"><h2>Recently deleted folder</h2><button type="button">Close</button></div><p>This project does not have a connected backup folder yet. Deleted files are currently kept in Workdesk.</p><p>Connect a project folder in Files &amp; Drive and sync it to create the folder.</p><button type="button" class="primary">Go to Files &amp; Drive</button>'
  document.body.append(dlg);dlg.onclose=()=>dlg.remove()
  const buttons=dlg.querySelectorAll('button');buttons[0].onclick=()=>dlg.close();buttons[1].onclick=()=>{dlg.close();detail.close();go(14)}
  dlg.showModal();return
 }
 const key=workspaceKey,handle=projectDirHandle,folder=driveBinding.folder,base=driveBinding.base
 const dlg=document.createElement('dialog');dlg.className='coordModal'
 dlg.innerHTML='<div class="flex"><h2>Recently deleted folder</h2><button type="button">Close</button></div><p class="folderLocation"></p><p>Files in the backup folder. Restored or permanently deleted items may still have copies here.</p><div class="folderContents" role="status">Opening…</div>'
 document.body.append(dlg);dlg.onclose=()=>dlg.remove();dlg.querySelector('button').onclick=()=>dlg.close();dlg.showModal()
 const out=dlg.querySelector('.folderContents')
 const copy=document.createElement('button');copy.textContent='Copy path';copy.onclick=()=>copySummary(dlg.querySelector('.folderLocation').textContent,'Folder path');dlg.querySelector('.folderLocation').after(copy)
 dlg.querySelector('.folderLocation').textContent=(base?base+'\\':'')+folder+'/05_System_Snapshots/recently_deleted/'
 try{
  let rows=[]
  if(handle){
   if(!await verifyHandlePermission(handle,false,true))throw Error('Folder permission was not granted.')
   let dir
   try{dir=await ensureNestedDir(handle,['05_System_Snapshots','recently_deleted'],false)}catch(e){if(e.name!=='NotFoundError')throw e}
   if(dir)for await(const [name,entry] of dir.entries())if(entry.kind==='file')rows.push({name,entry})
  }else{
   const res=await fetch('/api/container/status?project='+encodeURIComponent(folder))
   if(!res.ok)throw Error('Unable to read the folder.')
   const data=await res.json()
   rows=(data.inventory?.system||[]).filter(f=>f.name.startsWith('recently_deleted/')&&!f.name.slice(17).includes('/')).map(f=>({name:f.name.slice(17),bytes:f.bytes}))
  }
  if(workspaceKey!==key)throw Error('Project changed. Open the folder again.')
  rows.sort((a,b)=>a.name.localeCompare(b.name));out.textContent=''
  if(!rows.length){out.textContent='No files in this folder yet. Sync the project after deleting a file.';return}
  for(const item of rows){
   const row=document.createElement('div');row.className='row'
   const label=document.createElement('span');label.textContent=item.name;row.append(label)
   if(item.entry){
    const button=document.createElement('button');button.type='button';button.textContent='Download'
    button.onclick=async()=>{try{const file=await item.entry.getFile(),url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)}catch(e){alert('Could not open file: '+e.message)}}
    row.append(button)
   }
   out.append(row)
  }
 }catch(e){out.textContent='Could not open folder · '+e.message}
}
function restoreDeletedFile(i){
 const item=recycledFiles()[i];if(!item)return
 const available=activeIds().sort((a,b)=>Number(b===item.card)-Number(a===item.card))
 detail.innerHTML=`<form><div class="flex"><h2>Restore ${esc(item.file.name)}</h2><button type="button" onclick="openDeletedAgain()">Back</button></div><p>Select a card in this project.</p><label>Task<select name="card" required>${available.includes(item.card)?'':'<option value="">Choose a card</option>'}${available.map(j=>`<option value="${j}" ${j===item.card?'selected':''}>${code(j)} · ${esc(cards[j].title)}${j===item.card?' · original':''}</option>`).join('')}</select></label><button class="primary" ${available.length?'':'disabled'}>Restore file</button></form>`
 detail.querySelector('form').onsubmit=e=>{
  e.preventDefault();const value=e.target.elements.card.value,j=Number(value),card=cards[j]
  if(value===''||!card||card.archived)return
  if(card.files.reduce((n,f)=>n+(f.size||0),0)+(item.file.size||0)>20*1024*1024)return alert('This card would exceed the 20 MB attachment limit.')
  const restored=structuredClone(item.file);delete restored.slot
  assignFileSlots(card);card.files.push(restored);assignFileSlots(card)
  recycledFiles().splice(i,1);detail.close();save();openDeletedFiles()
 }
}
function openDeletedAgain(){detail.close();openDeletedFiles()}
function deleteRecycledFile(i){
 const item=recycledFiles()[i];if(!item)return
 if(!confirm('Permanently remove '+item.file.name+' from Recently deleted files? Previous backups and files already saved to disk may still contain a copy.'))return
 recycledFiles().splice(i,1);detail.close();save();openDeletedFiles()
}
