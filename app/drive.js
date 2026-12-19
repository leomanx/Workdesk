// Base Container Engine: Stores Workdesk's own records separated by Sidebar Module inside OneDrive / Google Drive
// Supports BOTH Direct Local Bridge (/api/container) and Browser File System Access API fallback.
const moduleFolders=[
 {
  slot:'workspace',
  dir:'01_Workspace',
  group:'Workspace',
  label:'Inbox, My Day & Weekly Review',
  mapsTo:'Inbox captures (inbox.json) · Weekly focus & reflections (weekly_reviews.json)'
 },
 {
  slot:'work',
  dir:'02_Work_Management',
  group:'Work Management',
  label:'Tasks, Schedule & Coordination',
  mapsTo:'tasks/T-xx.json (+ attachments/) · schedule/timeline.json · coordination/issues/, meetings/, rfi_decisions/, source_register.json'
 },
 {
  slot:'brain',
  dir:'03_Second_Brain',
  group:'Second Brain',
  label:'Knowledge Notes, Library & Graph',
  mapsTo:'notes/N-xx.json (+ attachments/) · lessons_library.json'
 },
 {
  slot:'growth',
  dir:'04_Personal_Development',
  group:'Personal Development',
  label:'Goals, Learning, Habits & Contacts',
  mapsTo:'goals_habits.json (G-xx, L-xx, H-xx) · contacts.json (People, Teams, Companies)'
 },
 {
  slot:'system',
  dir:'05_System_Snapshots',
  group:'System',
  label:'Project Manifest & Recovery Snapshot',
  mapsTo:'project_meta.json · restore_snapshot.json (atomic 1-file recovery)'
 }
]
const cloudProviders=['OneDrive','Google Drive','SharePoint','Local Folder']
let driveDB=null,rootDirHandle=null,projectDirHandle=null,activeFolderSlot='work',folderInventory={},syncTimer=null,syncChain=Promise.resolve(),lastSyncedAt=''
let serverBridge={checked:false,active:false,basePath:'',projects:[]},containerBootstrapped=false

function openDriveHandleDB(){
 if(driveDB)return Promise.resolve(driveDB)
 return new Promise((ok,bad)=>{
  const req=indexedDB.open('architect-os-drive-v1',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('handles')
  req.onerror=()=>bad(req.error)
  req.onsuccess=()=>{driveDB=req.result;ok(driveDB)}
 }).catch(()=>null)
}
async function getSavedHandle(k){
 const hdb=await openDriveHandleDB()
 if(!hdb)return null
 return new Promise(ok=>{
  const tr=hdb.transaction('handles','readonly'),r=tr.objectStore('handles').get(k)
  r.onsuccess=()=>ok(r.result||null);r.onerror=()=>ok(null)
 })
}
async function putSavedHandle(k,handle){
 const hdb=await openDriveHandleDB()
 if(!hdb)return
 return new Promise(ok=>{
  const tr=hdb.transaction('handles','readwrite')
  if(handle)tr.objectStore('handles').put(handle,k)
  else tr.objectStore('handles').delete(k)
  tr.oncomplete=()=>ok(true);tr.onerror=()=>ok(false)
 })
}
function cleanFolderName(s){
 return String(s||'').trim().replace(/[<>:"/\\|?*\x00-\x1F]+/g,'-').replace(/\s+/g,'_').slice(0,80)||'Project'
}
function projectRootFolderName(meta=project){
 return cleanFolderName(meta.code)+'_'+cleanFolderName(meta.name)
}
function driveConfig(){
 if(!details.drive||!Array.isArray(details.drive.folders)||details.drive.folders.length!==moduleFolders.length||details.drive.folders[0]?.dir!=='01_Workspace'){
  const prev=details.drive||{}
  details.drive={
   provider:prev.provider||'OneDrive',
   webUrl:prev.webUrl||'',
   rootName:prev.rootName||projectRootFolderName(),
   autoBackup:prev.autoBackup!==false,
   folders:moduleFolders.map(f=>({slot:f.slot,dir:f.dir,label:f.label,webUrl:''}))
  }
 }
 return details.drive
}
function validCloudUrl(u){
 if(!u)return true
 return /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/\S*)?$/i.test(u.trim())
}
function detectProviderFromUrl(u){
 if(/drive\.google\.com|docs\.google\.com/i.test(u))return 'Google Drive'
 if(/sharepoint\.com/i.test(u))return 'SharePoint'
 if(/onedrive\.live\.com|1drv\.ms/i.test(u))return 'OneDrive'
 return ''
}
async function verifyHandlePermission(handle,write=false,promptUser=false){
 if(!handle)return false
 if(typeof handle.queryPermission!=='function')return true
 try{
  const opts={mode:write?'readwrite':'read'}
  const st=await handle.queryPermission(opts)
  if(st==='granted')return true
  if(promptUser&&(await handle.requestPermission(opts))==='granted')return true
  return false
 }catch(e){
  if(e?.name==='TypeError'||e?.name==='NotSupportedError')return true
  return false
 }
}

// Build partitioned payload (shared by BOTH Server Bridge and Browser FileSystemDirectoryHandle!)
function buildContainerPayload(){
 const cfg=driveConfig(),snap=structuredClone(currentData())
 const updated=new Date().toISOString()
 const files=[]
 files.push({
  path:'_CONTAINER_MAP.txt',
  text:[
   `${snap.project.code} · ${snap.project.name} — Workdesk Base Container`,
   `Last synced: ${updated}`,
   'This folder stores Workdesk data partitioned by module so records never pile into one flat file.',
   'Official CAD/BIM/Server files remain on your Office Server and are referenced by path/link only.',
   '',
   ...moduleFolders.map(m=>`${m.dir}/  →  [${m.group}] ${m.label}`)
  ].join('\r\n')
 })
 // 01_Workspace
 files.push({path:'01_Workspace/inbox.json',json:{project:snap.project.code,updated,items:snap.inbox,metadata:snap.details.inboxMeta||[]}})
 files.push({path:'01_Workspace/weekly_reviews.json',json:{project:snap.project.code,updated,weeks:snap.details.weeks||{}}})

 // 02_Work_Management
 const slots=[]
 for(let i=0;i<snap.cards.length;i++){
  const c=snap.cards[i]
  if(!c){slots.push(null);continue}
  const id=code(i),fileRefs=[]
  for(const [k,f] of (c.files||[]).entries()){
   const diskName=taskDiskName(i,f,k)
   const mime=(f.data.match(/^data:([^;]+);/)||[])[1]||'application/octet-stream'
   const b64=String(f.data||'').split(',')[1]||''
   files.push({path:`02_Work_Management/tasks/attachments/${diskName}`,base64:b64})
   fileRefs.push({originalName:f.name,diskName,size:f.size,mime})
  }
  const cardRecord={id,index:i,...c,files:undefined,attachmentFiles:fileRefs}
  const cardFile=`${id}.json`
  files.push({path:`02_Work_Management/tasks/${cardFile}`,json:cardRecord})
  slots.push({index:i,id,file:cardFile,title:c.title,status:states[c.status],archived:!!c.archived})
 }
 files.push({path:'02_Work_Management/tasks/_task_index.json',json:{project:snap.project.code,updated,totalSlots:snap.cards.length,slots}})

 const timeline=snap.cards.map((c,i)=>c&&!c.archived?{id:code(i),title:c.title,status:states[c.status],start:c.start,due:c.due,originalDue:c.originalDue||{},locked:!!c.locked,milestone:!!c.milestone,hours:c.hours,requires:c.requires.map(code)}:null).filter(Boolean)
 files.push({path:'02_Work_Management/schedule/timeline.json',json:{project:snap.project.code,updated,totalHours:hours(),items:timeline}})

 const co=snap.details.coordination||{entries:[],docs:[]}
 for(const r of co.entries){
  const fname=`${cleanFolderName(r.id)}.json`
  const sub=r.t===1?'meetings':r.t===0?'issues':'rfi_decisions'
  files.push({path:`02_Work_Management/coordination/${sub}/${fname}`,json:r})
 }
 files.push({path:'02_Work_Management/coordination/source_register.json',json:{project:snap.project.code,updated,docs:(co.docs||[]).map(d=>({...d,file:d.file?{name:d.file.name}:undefined}))}})
 for(const [index,doc] of (co.docs||[]).entries()){
  if(doc?.file?.data)files.push({path:'02_Work_Management/coordination/attachments/'+(index+1)+'_'+cleanFolderName(doc.file.name),base64:doc.file.data.split(',')[1]})
 }
 const coordPanels={}
 for(const k of ['CL-02','A-101','D-03','RFI-08'])if(snap.details[k])coordPanels[k]=snap.details[k]
 files.push({path:'02_Work_Management/coordination/checklists.json',json:{project:snap.project.code,updated,panels:coordPanels}})

 // 03_Second_Brain
 for(const n of snap.details.notebook||[]){
  const fileRefs=[]
  for(const [k,f] of (n.files||[]).entries()){
   const diskName=`${n.id}_${k+1}_${cleanFolderName(f.name)}`
   const mime=(f.data.match(/^data:([^;]+);/)||[])[1]||'application/octet-stream'
   const b64=String(f.data||'').split(',')[1]||''
   files.push({path:`03_Second_Brain/notes/attachments/${diskName}`,base64:b64})
   fileRefs.push({originalName:f.name,diskName,size:f.size,mime})
  }
  files.push({path:`03_Second_Brain/notes/${cleanFolderName(n.id)}.json`,json:{...n,files:undefined,attachmentFiles:fileRefs}})
 }
 const brainPanels={}
 for(const k of ['K-04','W-01','REF-02','W51'])if(snap.details[k])brainPanels[k]=snap.details[k]
 files.push({path:'03_Second_Brain/lessons_library.json',json:{project:snap.project.code,updated,panels:brainPanels}})

 // 04_Personal_Development
 const growthPanels={}
 for(const [k,v] of Object.entries(snap.details))if(/^(G|L|H)-\d+$/.test(k))growthPanels[k]=v
 files.push({path:'04_Personal_Development/goals_habits.json',json:{project:snap.project.code,updated,items:snap.details.growth||[],panels:growthPanels}})
 files.push({path:'04_Personal_Development/contacts.json',json:{project:snap.project.code,updated,contacts:snap.details.contacts||[],crm:snap.details.CRM||null}})

 // 05_System_Snapshots
 for(const item of snap.details.deletedFiles||[]){
  files.push({path:`05_System_Snapshots/recently_deleted/${item.id}_${cleanFolderName(item.file.name)}`,base64:item.file.data.split(',')[1]})
 }
 files.push({path:'05_System_Snapshots/project_meta.json',json:{format:'architect-os-container',version:1,updated,project:snap.project,drive:cfg}})
 files.push({path:'05_System_Snapshots/restore_snapshot.json',json:{format:'architect-os',version:1,created:updated,...snap}})

 return {projectFolder:cfg.rootName||projectRootFolderName(snap.project),files,cfg}
}

let driveBinding=null,driveError='',driveGeneration=0
function linkedHere(){
 return !!driveBinding&&driveBinding.folder===driveConfig().rootName&&(driveBinding.base?serverBridge.active&&serverBridge.basePath===driveBinding.base:!!projectDirHandle)
}
async function disconnectDrive(){
 await syncChain
 clearTimeout(syncTimer)
 const key=workspaceKey
 if(driveBinding)await putSavedHandle('paused_'+key,driveBinding)
 driveGeneration++;driveBinding=null;projectDirHandle=null;folderInventory={};lastSyncedAt=driveError=''
 await putSavedHandle('binding_'+key,null)
 await putSavedHandle('proj_'+key,null)
 render()
}
async function probeServerBridge(){
 if(isDemo()||location.protocol==='file:')return false
 const requested=workspaceKey
 const folder=driveConfig().rootName||projectRootFolderName()
 try{
  const res=await fetch('/api/container/status?project='+encodeURIComponent(folder))
  if(!res.ok)return false
  const data=await res.json()
  if(!data?.ok||workspaceKey!==requested)return false
  serverBridge={checked:true,active:true,version:data.bridgeVersion,basePath:data.basePath,projects:data.projects||[]}
  folderInventory=data.inventory||{}
  return true
 }catch{
  serverBridge.checked=true;serverBridge.active=false
  return false
 }
}

async function bootstrapFromServerContainer(){
 if(containerBootstrapped||isDemo()||!db)return
 containerBootstrapped=true
 if(!await probeServerBridge())return
 try{
  const res=await fetch('/api/container/load-all')
  if(!res.ok)return
  const {items=[]}=await res.json()
  if(!items.length)return
  const existingCodes=new Set(Object.values(catalog).map(c=>c.code))
  let importedFirstKey=''
  for(const raw of items){
   try{
    const clean=validateBackup(raw)
    if(raw.folderName&&clean.details.drive)clean.details.drive.rootName=raw.folderName
    clean.project.name=raw.project.name
    if(!existingCodes.has(clean.project.code)){
     const k=await addWorkspace(clean)
     if(!importedFirstKey)importedFirstKey=k
     existingCodes.add(clean.project.code)
    }
   }catch(e){console.warn('Skipped container item',e)}
  }
  // If user is sitting on an empty default MY-01 workspace and we imported real container projects, switch to the first container project!
  if(importedFirstKey&&project.code==='MY-01'&&total()===0&&(coordItems().length===0)){
   if(!inbox.length&&!details.notebook?.length&&!details.contacts?.length)await switchWorkspace(importedFirstKey)
  }else{
   await probeServerBridge()
   render()
  }
 }catch{}
}

async function syncProjectDriveHandle(){
 const key=workspaceKey,gen=++driveGeneration
 clearTimeout(syncTimer)
 driveBinding=null;projectDirHandle=null;folderInventory={};lastSyncedAt=driveError=''
 if(isDemo()||!key)return
 const [binding,handle,root]=await Promise.all(['binding_'+key,'proj_'+key,'master_root'].map(getSavedHandle))
 if(gen!==driveGeneration)return
 rootDirHandle=root
 driveBinding=binding
 if(binding&&!binding.base&&handle){
  projectDirHandle=handle
  if(await verifyHandlePermission(handle))await scanDriveFolders(handle,false)
  else driveError='Folder permission needed. Click Sync to reconnect.'
 }
 if(!projectDirHandle&&await probeServerBridge()&&!containerBootstrapped)bootstrapFromServerContainer()
 if(gen===driveGeneration&&page===14&&!document.querySelector('dialog[open]'))render()
}

async function ensureNestedDir(root,parts,create=true){
 let cur=root
 for(const p of parts)cur=await cur.getDirectoryHandle(p,{create})
 return cur
}
async function writeDataUrlBytes(fh,b64){
 const bin=atob(b64),bytes=new Uint8Array(bin.length)
 for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i)
 const w=await fh.createWritable();await w.write(bytes);await w.close()
}


async function writeBrowserFiles(dir,files,expected,token){
 const sys=await ensureNestedDir(dir,['05_System_Snapshots'])
 const state=await readJsonFile(sys,'sync_state.json')
 if((state?.token||'')!==expected)throw Error('Folder changed. Open the latest project as a copy.')
 const hashes=state?.hashes||{},pending=[]
 const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')
 for(const item of files){
  const parts=item.path.split('/'),name=parts.pop(),parent=await ensureNestedDir(dir,parts)
  const raw=item.base64!==undefined?Uint8Array.from(atob(item.base64),c=>c.charCodeAt(0)):new TextEncoder().encode(item.text??JSON.stringify(item.json,null,2))
  const digest=await hash(raw)
  let fh
  try{fh=await parent.getFileHandle(name)}catch(e){if(e.name!=='NotFoundError')throw e}
  if(fh){
   const actual=await hash(await (await fh.getFile()).arrayBuffer())
   if(actual===digest){hashes[item.path]=digest;continue}
   if(actual!==hashes[item.path])throw Error('Existing or edited file: '+item.path+'. Choose an empty folder.')
  }else if(hashes[item.path])throw Error('Missing file: '+item.path)
  hashes[item.path]=digest
  pending.push({parent,name,raw,digest})
 }
 pending.push({parent:sys,name:'sync_state.json',raw:JSON.stringify({token,hashes,active:files.map(item=>item.path)})})
 for(const {parent,name,raw,digest} of pending){
  const stream=await (await parent.getFileHandle(name,{create:true})).createWritable()
  await stream.write(raw);await stream.close()
  if(digest&&await hash(await (await (await parent.getFileHandle(name)).getFile()).arrayBuffer())!==digest)throw Error('Write verification failed: '+name)
 }
}
function syncProjectToContainer(dir=projectDirHandle,prompt=false){
 if(isDemo()||!workspaceKey||writeFailed)return Promise.resolve(false)
 const key=workspaceKey,gen=driveGeneration,payload=buildContainerPayload()
 const base=dir?'':serverBridge.basePath
 const run=async()=>{
  if(key!==workspaceKey||gen!==driveGeneration||writeFailed)return false
  const paused=await getSavedHandle('paused_'+key)
  const resume=paused&&paused.folder===payload.projectFolder&&paused.base===base
  const token=crypto.randomUUID(),expected=linkedHere()&&dir===projectDirHandle?driveBinding.token:resume?paused.token:''
  try{
   if(!dir){
    if(serverBridge.version!==2)throw Error('Restart the local Workdesk server before syncing.')
    const res=await fetch('/api/container/sync',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({basePath:base,token,expected,projectFolder:payload.projectFolder,files:payload.files})})
    const out=await res.json()
    if(!out.ok)throw Error(out.error||'Sync failed')
    if(gen===driveGeneration)folderInventory=out.inventory
   }else{
    if(!await verifyHandlePermission(dir,true,prompt))throw Error('Folder access required. Click Sync to reconnect.')
    await writeBrowserFiles(dir,payload.files,expected,token)
   }
   const binding={base,folder:payload.projectFolder,token,signature:await contentDigest(payload.files.at(-1).json),at:new Date().toISOString()}
   if(dir&&!await putSavedHandle('proj_'+key,dir))throw Error('Folder permissions could not be saved.')
   if(!await putSavedHandle('binding_'+key,binding))throw Error('Could not save folder link.')
   if(gen===driveGeneration){
    driveBinding=binding;projectDirHandle=dir;driveError=''
    lastSyncedAt=new Date().toLocaleTimeString()
    if(pendingWrites===1)storageLabel.textContent='✓ Saved to folder'
    if(dir)await scanDriveFolders(dir,false)
   }
   return true
  }catch(e){
   if(gen===driveGeneration){driveError=e.message;storageLabel.textContent='Folder sync paused · Files & Drive'}
   return false
  }finally{if(gen===driveGeneration&&page===14&&!document.querySelector('dialog[open]'))render()}
 }
 pendingWrites++
 syncChain=syncChain.then(run,run).finally(()=>{pendingWrites--})
 return syncChain
}
function scheduleDriveAutoBackup(){
 if(isDemo()||!linkedHere()||driveConfig().autoBackup===false||writeFailed)return
 clearTimeout(syncTimer)
 syncProjectToContainer()
}

async function readJsonFile(dirHandle,fileName){
 try{
  const fh=await dirHandle.getFileHandle(fileName,{create:false})
  const f=await fh.getFile()
  return JSON.parse(await f.text())
 }catch{return null}
}
async function readBinaryAsDataUrl(dirHandle,fileName,mime='application/octet-stream'){
 const fh=await dirHandle.getFileHandle(fileName,{create:false})
 const f=await fh.getFile()
 const buf=new Uint8Array(await f.arrayBuffer())
 let bin=''
 for(let i=0;i<buf.length;i++)bin+=String.fromCharCode(buf[i])
 const guessed=f.type||(/\.(png)$/i.test(fileName)?'image/png':/\.(jpe?g)$/i.test(fileName)?'image/jpeg':/\.(webp)$/i.test(fileName)?'image/webp':/\.(pdf)$/i.test(fileName)?'application/pdf':mime)
 return {name:fileName,size:buf.length,data:`data:${guessed};base64,${btoa(bin)}`}
}

async function readProjectFromContainer(dirHandle){
 const dSys=await dirHandle.getDirectoryHandle('05_System_Snapshots',{create:false}).catch(()=>null)
 if(dSys&&await readJsonFile(dSys,'sync_state.json')){
  const raw=await readJsonFile(dSys,'restore_snapshot.json')
  const clean=validateBackup(raw)
  clean.project.name=raw.project.name
  return clean
 }
 const metaFile=dSys?await readJsonFile(dSys,'project_meta.json'):null
 const dWorkspace=await dirHandle.getDirectoryHandle('01_Workspace',{create:false}).catch(()=>null)
 const dWork=await dirHandle.getDirectoryHandle('02_Work_Management',{create:false}).catch(()=>null)
 if(!metaFile||!dWorkspace||!dWork){
  const snap=dSys?await readJsonFile(dSys,'restore_snapshot.json'):null
  if(snap)return validateBackup(snap)
  throw Error('This folder is not a valid Workdesk Base Container.')
 }
 const inboxObj=await readJsonFile(dWorkspace,'inbox.json')||{items:[]}
 const weeksObj=await readJsonFile(dWorkspace,'weekly_reviews.json')||{weeks:{}}

 const dTasks=await dWork.getDirectoryHandle('tasks',{create:false})
 const dTaskAtt=await dTasks.getDirectoryHandle('attachments',{create:false}).catch(()=>null)
 const taskIdx=await readJsonFile(dTasks,'_task_index.json')||{totalSlots:0,slots:[]}
 const rebuiltCards=Array.from({length:taskIdx.totalSlots||0},()=>null)
 for(const slot of taskIdx.slots||[]){
  if(!slot)continue
  const rec=await readJsonFile(dTasks,slot.file)
  if(!rec)continue
  const files=[]
  if(dTaskAtt&&Array.isArray(rec.attachmentFiles)){
   for(const af of rec.attachmentFiles){
    const loaded=await readBinaryAsDataUrl(dTaskAtt,af.diskName,af.mime)
    files.push({name:af.originalName,size:loaded.size,data:loaded.data})
   }
  }
  const {id:_,index:__,attachmentFiles:___,...cleanCard}=rec
  cleanCard.files=files
  rebuiltCards[slot.index]=cleanCard
 }

 const dCoord=await dWork.getDirectoryHandle('coordination',{create:false})
 const entries=[]
 for(const subName of ['issues','meetings','rfi_decisions']){
  const sub=await dCoord.getDirectoryHandle(subName,{create:false}).catch(()=>null)
  if(!sub)continue
  for await(const [name,entry] of sub.entries()){
   if(entry.kind==='file'&&name.endsWith('.json')){
    const r=await readJsonFile(sub,name)
    if(r)entries.push(r)
   }
  }
 }
 entries.sort((a,b)=>a.id.localeCompare(b.id))
 const docsObj=await readJsonFile(dCoord,'source_register.json')||{docs:[]}
 const snapFallback=dSys?await readJsonFile(dSys,'restore_snapshot.json'):null
 const snapDocs=snapFallback?.details?.coordination?.docs||[]
 const docs=(docsObj.docs||[]).map((d,k)=>({...d,file:snapDocs[k]?.file}))
 const coordCheck=await readJsonFile(dCoord,'checklists.json')||{panels:{}}

 const dBrain=await dirHandle.getDirectoryHandle('03_Second_Brain',{create:false}).catch(()=>null)
 const notebook=[]
 if(dBrain){
  const dNotes=await dBrain.getDirectoryHandle('notes',{create:false}).catch(()=>null)
  const dNoteAtt=dNotes?await dNotes.getDirectoryHandle('attachments',{create:false}).catch(()=>null):null
  if(dNotes){
   for await(const [name,entry] of dNotes.entries()){
    if(entry.kind==='file'&&name.endsWith('.json')){
     const n=await readJsonFile(dNotes,name)
     if(!n)continue
     const files=[]
     if(dNoteAtt&&Array.isArray(n.attachmentFiles)){
      for(const af of n.attachmentFiles){
       const loaded=await readBinaryAsDataUrl(dNoteAtt,af.diskName,af.mime)
       files.push({name:af.originalName,size:loaded.size,data:loaded.data})
      }
     }
     const {attachmentFiles:_,...cleanNote}=n
     cleanNote.files=files
     notebook.push(cleanNote)
    }
   }
  }
 }
 notebook.sort((a,b)=>a.id.localeCompare(b.id))
 const brainPanels=dBrain?(await readJsonFile(dBrain,'lessons_library.json'))?.panels||{}:{}

 const dGrowth=await dirHandle.getDirectoryHandle('04_Personal_Development',{create:false}).catch(()=>null)
 const growthObj=dGrowth?await readJsonFile(dGrowth,'goals_habits.json')||{items:[],panels:{}}: {items:[],panels:{}}
 const contactsObj=dGrowth?await readJsonFile(dGrowth,'contacts.json')||{contacts:[],crm:null}:{contacts:[],crm:null}

 const rebuiltDetails={
  inboxMeta:inboxObj.metadata||[],
  ...coordCheck.panels,
  ...brainPanels,
  ...growthObj.panels,
  ...(contactsObj.crm?{CRM:contactsObj.crm}:{}),
  weeks:weeksObj.weeks||{},
  notebook,
  growth:growthObj.items||[],
  contacts:contactsObj.contacts||[],
  coordination:{entries,docs},
  drive:metaFile.drive
 }
 const validated=validateBackup({format:'architect-os',version:1,project:metaFile.project,inbox:inboxObj.items||[],cards:rebuiltCards,details:rebuiltDetails})
 validated.project.name=metaFile.project.name
 return validated
}

async function openProjectFromDriveDialog(local=false){
 if(serverBridge.active&&!local){
  await probeServerBridge()
  detail.className='coordModal'
  detail.innerHTML=`<div class="flex"><h2>Open project folder</h2><button onclick="detail.close()">Cancel</button></div>
  <p><code>${esc(serverBridge.basePath)}</code></p><p>Choose a project to open as a copy.</p>
  ${window.showDirectoryPicker?'<button onclick="openProjectFromDriveDialog(true)">Browse another synced folder</button>':''}
  ${serverBridge.projects.map((p,i)=>`<button class="row" onclick="importServerContainerProject(serverBridge.projects[${i}])"><div><b>${uiIcon('folder')}${esc(p)}</b></div>Load →</button>`).join('')||'<p class="muted">No project folders found in Base Container yet.</p>'}`
  detail.showModal()
  return
 }
 if(!window.showDirectoryPicker)return alert('Opening a Base Container folder requires Chrome or Microsoft Edge.')
 try{
  const picked=await window.showDirectoryPicker({mode:'read'})
  const data=await readProjectFromContainer(picked)
  detail.close()
  if(Object.values(catalog).some(c=>c.code===data.project.code))data.project.name+=' (copy)'
  await saveQueue
  const key=await addWorkspace(data)
  // Imported copies never inherit write permission.
  await switchWorkspace(key)
  ganttMessage('✓ Opened project from Base Container: '+picked.name)
 }catch(e){if(e?.name!=='AbortError')alert('Could not open container: '+e.message)}
}
async function importServerContainerProject(folderName){
 try{
  const res=await fetch('/api/container/load?project='+encodeURIComponent(folderName))
  const out=await res.json()
  if(!out.ok)throw Error(out.error||'Failed to load')
  const clean=validateBackup(out.data)
  if(clean.details.drive)clean.details.drive.rootName=folderName
  clean.project.name=out.data.project.name
  detail.close()
  await saveQueue
  if(writeFailed)throw Error('Export unsaved changes first.')
  if(Object.values(catalog).some(c=>c.code===clean.project.code))clean.project.name+=' (copy)'
  await switchWorkspace(await addWorkspace(clean))
  ganttMessage('Opened a local copy. Link a new folder to enable backup.')
 }catch(e){alert(e.message)}
}
function editServerBasePathModal(){
 detail.className='coordModal'
 detail.innerHTML=`<form><div class="flex"><h2>Base Container Directory Path</h2><button type="button" onclick="detail.close()">Cancel</button></div>
 <label>Local OneDrive / Google Drive synced directory<input name="basePath" required value="${attr(serverBridge.basePath)}"></label>
 <p class="muted">Changing the base pauses links to the previous directory. Existing files stay in place.</p>
 <button class="primary">Save Base Container path</button></form>`
 detail.querySelector('form').onsubmit=async e=>{
  e.preventDefault()
  const bp=new FormData(e.target).get('basePath').trim()
  const res=await fetch('/api/container/config',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({basePath:bp})})
  const out=await res.json()
  if(!out.ok)return alert(out.error)
  serverBridge.basePath=out.basePath
  serverBridge.projects=[]
  detail.close();await probeServerBridge();render()
  ganttMessage('✓ Base Container updated')
 }
 detail.showModal()
}

async function listFilesRecursive(dirHandle,prefix=''){
 const out=[]
 for await(const [name,entry] of dirHandle.entries()){
  if(entry.kind==='file'){
   const f=await entry.getFile()
   out.push({name:prefix+name,bytes:f.size,modified:f.lastModified})
  }else if(entry.kind==='directory'){
   const nested=await listFilesRecursive(entry,prefix+name+'/')
   out.push(...nested)
  }
 }
 return out
}
async function scanDriveFolders(dirHandle=projectDirHandle,rerender=true){
 if(serverBridge.active&&!dirHandle){
  await probeServerBridge()
  if(rerender&&page===14)render()
  return
 }
 if(!dirHandle||!await verifyHandlePermission(dirHandle,false,false))return
 const next={}
 for(const m of moduleFolders){
  let files=[]
  try{
   const sub=await dirHandle.getDirectoryHandle(m.dir,{create:false})
   files=await listFilesRecursive(sub)
  }catch{}
  files.sort((a,b)=>a.name.localeCompare(b.name))
  next[m.slot]=files
 }
 if(dirHandle!==projectDirHandle)return
 folderInventory=next
 if(rerender&&page===14)render()
}
async function connectMasterDriveRoot(){
 if(serverBridge.active&&serverBridge.version===2)return editServerBasePathModal()
 if(!window.showDirectoryPicker)return alert('Folder selection requires Chrome or Microsoft Edge.')
 try{
  const h=await window.showDirectoryPicker({mode:'readwrite'})
  rootDirHandle=h
  await putSavedHandle('master_root',h)
  ganttMessage('✓ Base Container set: '+h.name)
  render()
 }catch(e){if(e?.name!=='AbortError')alert(e.message)}
}
async function connectOrScaffoldProjectFolder(useMaster=false,meta=project,pickLocal=false){
 if(isDemo())return
 const key=workspaceKey,cfg=driveConfig(),old=cfg.rootName
 try{
  let target=projectDirHandle
  if(!target&&serverBridge.active&&serverBridge.version!==2)pickLocal=true
  if(!target&&!linkedHere()&&cfg.provider==='Google Drive'&&/onedrive/i.test(serverBridge.basePath)){
   pickLocal=true;useMaster=false
  }
  if(!target&&(!serverBridge.active||pickLocal)){
   if(!window.showDirectoryPicker&&!rootDirHandle)throw Error('Select a folder in Chrome or Edge.')
   const root=useMaster&&rootDirHandle?rootDirHandle:await window.showDirectoryPicker({mode:'readwrite'})
   if(!await verifyHandlePermission(root,true,true))throw Error('Write permission required.')
   if(key!==workspaceKey)return
   let name=projectRootFolderName(meta)
   target=root.name===name?root:await root.getDirectoryHandle(name,{create:true})
   const paused=await getSavedHandle('paused_'+key)
   const system=await target.getDirectoryHandle('05_System_Snapshots').catch(()=>null)
   if(system&&paused?.folder!==name&&!projectDirHandle){
    if(target===root)throw Error('Existing project protected. Choose a new parent folder.')
    const alternate=prompt('Existing project protected. Name a new backup folder:',name+'_copy')
    if(!alternate?.trim())return
    name=cleanFolderName(alternate)
    target=await root.getDirectoryHandle(name,{create:true})
   }
   cfg.rootName=target.name
  }else if(!linkedHere()){
   cfg.rootName=projectRootFolderName(meta)
   const paused=await getSavedHandle('paused_'+key)
   if(paused?.base===serverBridge.basePath&&paused.folder===old)cfg.rootName=old
   else if(serverBridge.projects.includes(cfg.rootName)){
    const name=prompt('Existing project protected. Name a new backup folder:',cfg.rootName+'_copy')
    if(!name?.trim()){cfg.rootName=old;return}
    cfg.rootName=cleanFolderName(name)
   }
  }
  if(key!==workspaceKey)return
  const ok=await syncProjectToContainer(target,true)
  if(!ok){cfg.rootName=old;if(key===workspaceKey){if(page!==14)go(14);else render()}return}
  if(key===workspaceKey){
   if(old!==cfg.rootName)save()
   ganttMessage('Saved all five modules to '+cfg.rootName)
   render()
  }
 }catch(e){cfg.rootName=old;if(e.name!=='AbortError')alert(e.message)}
}
function formatBytes(b){
 if(!b)return '0 KB'
 if(b>=1024*1024)return (b/(1024*1024)).toFixed(1)+' MB'
 return Math.max(1,Math.ceil(b/1024))+' KB'
}
function editCloudLinksModal(slot=''){
 const cfg=driveConfig(),sub=slot?cfg.folders.find(f=>f.slot===slot):null,mod=slot?moduleFolders.find(m=>m.slot===slot):null
 detail.className='coordModal'
 detail.innerHTML=`<form><div class="flex"><h2>${sub?'Subfolder link · '+esc(sub.dir):'Auto backup & links'}</h2><button type="button" onclick="detail.close()">Cancel</button></div>
 ${sub?`<p>${esc(mod?.group||'')} · ${esc(sub.label)}</p><label>Direct OneDrive / Google Drive URL for ${esc(sub.dir)}<input type="url" name="subUrl" placeholder="https://…" value="${attr(sub.webUrl||'')}"></label>`:`
 <label>Provider<select name="provider">${cloudProviders.map(p=>`<option ${cfg.provider===p?'selected':''}>${p}</option>`).join('')}</select></label>
 <label>Cloud folder URL (optional)<input type="url" name="webUrl" placeholder="https://…sharepoint.com/… or https://drive.google.com/drive/folders/…" value="${attr(cfg.webUrl||'')}"></label>
 <label><input type="checkbox" name="autoBackup" ${cfg.autoBackup!==false?'checked':''}> Back up changes automatically</label>`}
 <button class="primary">Save</button></form>`
 const form=detail.querySelector('form')
 if(!sub){
  form.elements.webUrl.oninput=e=>{
   const detected=detectProviderFromUrl(e.target.value)
   if(detected)form.elements.provider.value=detected
  }
 }
 form.onsubmit=e=>{
  e.preventDefault()
  const fd=new FormData(form)
  if(sub){
   const u=fd.get('subUrl').trim()
   if(!validCloudUrl(u))return alert('Enter a valid HTTPS URL.')
   sub.webUrl=u
  }else{
   const u=fd.get('webUrl').trim()
   if(!validCloudUrl(u))return alert('Enter a valid HTTPS URL.')
   cfg.provider=fd.get('provider');cfg.webUrl=u;cfg.autoBackup=fd.has('autoBackup')
  }
  detail.close();save()
 }
 detail.showModal()
}
function liveRecordSummary(slot){
 const co=coordItems()
 if(slot==='workspace')return [
  ['inbox.json',`${inbox.length} inbox captures`,'go(6)'],
  ['weekly_reviews.json',`${Object.keys(details.weeks||{}).length} weekly focus/review entries`,'go(13)']
 ]
 if(slot==='work')return [
  ['tasks/*.json',`${activeIds().length} active cards (${cards.filter(c=>c?.archived).length} archived) · ${cards.filter(Boolean).reduce((n,c)=>n+c.files.length,0)} card attachments`,'go(1)'],
  ['schedule/timeline.json',`${activeIds().filter(i=>cards[i].start||cards[i].due).length} scheduled tasks · ${hours()} h logged`,'go(2)'],
  ['coordination/issues/*.json',`${co.filter(r=>r.t===0).length} issue files`,'go(3,0)'],
  ['coordination/meetings/*.json',`${co.filter(r=>r.t===1).length} meeting files`,'go(3,1)'],
  ['coordination/rfi_decisions/*.json',`${co.filter(r=>[2,5].includes(r.t)).length} RFI & decision files`,'go(3,5)'],
  ['coordination/source_register.json',`${coordStore().docs.length} official document references (pointers only, no duplicate files)`,'go(3,3)']
 ]
 if(slot==='brain')return [
  ['notes/*.json',`${notes().length} note files · ${notes().reduce((n,x)=>n+(x.files?.length||0),0)} note screenshots`,'go(4,4)'],
  ['lessons_library.json',`Lessons learned & reference notes`,'go(4,0)']
 ]
 if(slot==='growth')return [
  ['goals_habits.json',`${growthItems().length} goals, learning topics & habits`,'go(5,0)'],
  ['contacts.json',`${contacts().length} contacts`,'go(5,2)']
 ]
 return [
  ['project_meta.json',`${project.code} · ${project.name}`,'go(12)'],
  ['restore_snapshot.json',`Atomic recovery snapshot`,'go(11)']
 ]
}
function drivePage(){
 const cfg=driveConfig()
 if(!moduleFolders.some(f=>f.slot===activeFolderSlot))activeFolderSlot='work'
 const mod=moduleFolders.find(f=>f.slot===activeFolderSlot)
 const subCfg=cfg.folders.find(f=>f.slot===activeFolderSlot)||cfg.folders[0]
 const diskFiles=folderInventory[mod.slot]||[]
 const expected=liveRecordSummary(mod.slot)
 const connected=linkedHere()
 const activeRootLabel=rootDirHandle?.name||serverBridge.basePath||''
 const projectFolderLabel=cfg.rootName||projectRootFolderName()
 const cloudLink=subCfg?.webUrl||cfg.webUrl
 const expanded=id=>document.getElementById(id)?.open?'open':''
 const folderPath=connected?(projectDirHandle?projectDirHandle.name:serverBridge.basePath+'\\'+projectFolderLabel):''
 const saved=connected?new Date(driveBinding.at).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Bangkok'}):''
 return `<div class="driveHome">
 <section class="box driveMain"><div class="flex"><div><small>${esc(project.code)} · ${isDemo()?'Demo':driveError?'Sync paused':connected?'Folder connected':'Browser only'}</small>
 <h2>${esc(project.name)}</h2>
 <p>${connected?'Last saved to folder '+esc(saved)+' · Auto backup '+(cfg.autoBackup?'on':'off'):isDemo()?'Changes are temporary.':'Choose a OneDrive, Google Drive or local folder.'}</p></div>
 <div class="tools">${isDemo()?'<a href="index.html">Exit demo</a>':`<button class="primary" onclick="connectOrScaffoldProjectFolder(false)">${uiIcon(connected?'sync':'folder')}${connected?'Sync now':'Connect folder'}</button>${connected?'<button onclick="verifyFolder(this)">Verify folder</button>':''}`}</div></div>
 ${driveError?'<p role="alert">'+esc(driveError)+'</p>':''}
 ${connected?`<div class="drivePath">${uiIcon('folder')} ${esc(folderPath)} · Check cloud upload in your drive app.</div>`:''}
 </section>
 <div class="driveTiles">${dataPage()}${recyclePanel()}</div>
 <details class="box driveFold" id="driveSettings" ${expanded('driveSettings')}><summary>Folder settings</summary>
 <p>Default parent folder · ${esc(activeRootLabel||'Optional')}</p>
 <div class="tools"><button onclick="editCloudLinksModal()">Auto backup & links</button><button onclick="connectMasterDriveRoot()">Set default folder</button>${serverBridge.version===2&&!connected&&window.showDirectoryPicker?'<button onclick="connectOrScaffoldProjectFolder(false,project,true)">Choose another folder</button>':''}${cfg.webUrl?`<a href="${attr(cfg.webUrl)}" target="_blank" rel="noopener noreferrer">Open cloud folder ↗</a>`:''}${connected?'<button onclick="disconnectDrive()">Disconnect</button>':''}</div>
 <p>Backups include private data and are not encrypted.</p></details>
 <details class="box driveFold" id="driveModules" ${expanded('driveModules')}><summary>Browse files by module</summary>
 <div class="driveGrid"><section class="box"><h3>Modules</h3>${moduleFolders.map(m=>`<button class="folderBtn ${m.slot===mod.slot?'chosen':''}" onclick="activeFolderSlot='${m.slot}';render()"><div><b>${esc(m.dir)}</b><small>${esc(m.label)}</small></div><span>${folderInventory[m.slot]?.length??'—'}</span></button>`).join('')}</section>
 <section class="box"><h3>${esc(mod.dir)}</h3><button onclick="editCloudLinksModal('${mod.slot}')">Folder URL</button>${cloudLink?` <a href="${attr(cloudLink)}" target="_blank" rel="noopener noreferrer">Open cloud ↗</a>`:''}${expected.map(([pathName,desc,jump])=>`<button class="row" onclick="${jump}"><div><b>${esc(pathName)}</b><p>${esc(desc)}</p></div>Open →</button>`).join('')}${diskFiles.map(f=>`<div class="fileRow"><div><b>${esc(f.name)}</b><p>${formatBytes(f.bytes)}</p></div></div>`).join('')}</section></div></details></div>`
}
