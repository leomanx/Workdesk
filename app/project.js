// Workspace records use independent keys. The original v0.17 key is retained.
const isDemo=()=>['busy','meetings','overview','portfolio'].includes(new URLSearchParams(location.search).get('demo'))
const appDate=()=>isDemo()?'2026-12-17':new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Bangkok'})
const legacyMeta={name:'Bangkok Data Center',code:'DC-001',legacy:true,compact:false}
let project={...legacyMeta},workspaceKey='',catalog={},revision=0,saveQueue=Promise.resolve(),writeFailed=false
const blankWorkspace=meta=>({project:meta,cards:[],inbox:[],details:{growth:[],coordination:{entries:[],docs:[]}}})
const currentData=()=>({project,cards,inbox,details})
const summaryOf=data=>({...data.project,count:data.cards.filter(c=>c&&!c.archived).length,updated:new Date().toISOString()})
function databaseAction(mode,action){
 return new Promise((resolve,reject)=>{
  const tr=db.transaction('workspace',mode),store=tr.objectStore('workspace')
  let value,error
  tr.oncomplete=()=>resolve(value)
  tr.onabort=()=>reject(error||tr.error||new Error('Storage operation failed'))
  action(store,v=>value=v,msg=>{error=new Error(msg);tr.abort()})
 })
}
const loadKey=key=>databaseAction('readonly',(s,done)=>{const r=s.get(key);r.onsuccess=()=>done(r.result)})
let pendingWrites=0
window.addEventListener('beforeunload',event=>{
 if(!isDemo()&&(pendingWrites>0||writeFailed)){
  event.preventDefault()
  event.returnValue=true
 }
})
function persistProject(){
 if(!db||!workspaceKey||writeFailed){writeFailed=true;storageLabel.textContent='Not saved · Export backup';return}
 const data=structuredClone(currentData()),key=workspaceKey
 pendingWrites++
 storageLabel.textContent='Saving…'
 saveQueue=saveQueue.then(async()=>{
  if(writeFailed)return
  await databaseAction('readwrite',(s,done,abort)=>{
   const old=s.get(key)
   old.onsuccess=()=>{
    if((old.result?.revision||0)!==revision)return abort('Another tab saved first')
    const cat=s.get('catalog')
    cat.onsuccess=()=>{
     const next={...cat.result,[key]:summaryOf(data)}
     s.put({...data,revision:revision+1},key);s.put(next,'catalog');done(next)
    }
   }
  }).then(next=>{catalog=next;revision++;if(pendingWrites===1)storageLabel.textContent='✓ Saved locally';if(typeof scheduleDriveAutoBackup==='function')scheduleDriveAutoBackup()})
 }).catch(e=>{writeFailed=true;storageLabel.textContent='Not saved · Export backup';ganttMessage(e.message+' · Export before reloading')}).finally(()=>{pendingWrites--;if(!pendingWrites&&!writeFailed)storageLabel.textContent='✓ Saved locally'})
}
async function addWorkspace(data){
 const key='p-'+crypto.randomUUID()
 await databaseAction('readwrite',(s,done)=>{
  const r=s.get('catalog')
  r.onsuccess=()=>{
   const next={...r.result,[key]:summaryOf(data)}
   s.add({...data,revision:1},key);s.put(next,'catalog');s.put(key,'current');done(next)
  }
 }).then(next=>catalog=next)
 return key
}
function activate(key,data){
 workspaceKey=key;revision=data.revision||0;project=data.project||{...legacyMeta}
 cards=data.cards.map(c=>c?{steps:[],logs:[],requires:[],...c,start:c.start??c.due??''}:null)
 cards.forEach((c,i)=>{if(!c)delete cards[i]})
 inbox=data.inbox;details=data.details||initialDetails()
 if(!project.legacy){details.growth??=[];details.coordination??={entries:[],docs:[]}}
 coordSelected=['I-12','M-07','D-03','','','RFI-08'];contactFocus=contactQuery=recordQuery=recordFilter=noteKey=noteQuery=noteFilter=filter=tagFilter=toneFilter=quickFilter=assigneeFilter=''
 reviewMonday=null;calDate=sampleDay;resetShiftHistory();focusId=1;writeFailed=false
 for(const ref of refs)ref.name=project.legacy?records[ref.p][ref.t][1]:groups[ref.p][ref.t]
 storageLabel.textContent='Local · '+calendarFmt(today)
 if(typeof syncProjectDriveHandle==='function')syncProjectDriveHandle()
 sync()
}
async function switchWorkspace(key,retain=false){
 const screen=page,screenTab=tab,screenDate=calDate,weekView=reviewMonday
 if(portfolioDemo)demoStore[workspaceKey]=currentData()
 await saveQueue
 if(typeof syncChain!=='undefined')await syncChain
 if(writeFailed)return alert('Export your unsaved changes before switching projects.')
 const data=portfolioDemo?demoStore[key]:await loadKey(key)
 if(!data)return
 if(!portfolioDemo)await databaseAction('readwrite',s=>s.put(key,'current'))
 if(allProjects)portfolioCache[workspaceKey]=lightProject(currentData())
 if(!retain)allProjects=false
 detail.close();page=retain?screen:0;tab=retain?screenTab:0;activate(key,data)
 if(retain){calDate=screenDate;reviewMonday=weekView;render()}else window.scrollTo(0,0)
 if(portfolioDemo)storageLabel.textContent='Demo · Not saved'
 return true
}
async function startWorkspace(){
 const routes={'#analytics':10,'#data':14,'#settings':12,'#projects':8,'#drive':14,'#files':14}
 if(routes[location.hash])page=routes[location.hash]
 try{
  db=await new Promise((ok,bad)=>{
   const req=indexedDB.open('architect-os-cards-v3',1)
   req.onupgradeneeded=()=>req.result.createObjectStore('workspace')
   req.onerror=req.onblocked=()=>bad(new Error('Storage unavailable'))
   req.onsuccess=()=>ok(req.result)
  })
  catalog=await loadKey('catalog')||{}
  const legacy=await loadKey('demo')
  if(legacy&&!catalog.demo){
   catalog.demo=summaryOf({...legacy,project:legacy.project||legacyMeta})
   await databaseAction('readwrite',s=>s.put(catalog,'catalog'))
  }
  let key=await loadKey('current')||Object.keys(catalog)[0]
  if(!key)key=await addWorkspace(blankWorkspace({name:'My workspace',code:'MY-01',legacy:false}))
  activate(key,await loadKey(key))
 }catch(e){
  db=null;workspaceKey=''
  activate('',blankWorkspace({name:'Temporary workspace',code:'TEMP',legacy:false}))
  storageLabel.textContent='Storage unavailable · Temporary only'
  console.error(e)
 }
}
function renderModuleFolderPreview(){
 return moduleFolders.map(f=>`<div class="templateItem"><b>${uiIcon('folder')}${esc(f.dir)}</b><span>[${esc(f.group)}] ${esc(f.label)}</span></div>`).join('')
}
function projectForm(newProject=false){
 const c=newProject?{name:'',code:'',compact:false}:project
 const driveFields=newProject?`
 <hr style="border:0;border-top:1px solid #353c4a44;margin:8px 0">
 <h3>Base Container & Module Subfolders</h3>
 <p class="muted">Link a desktop-synced folder to enable backup. A URL alone only opens the folder in your browser.</p>
 <label>Base Container provider<select name="provider">${cloudProviders.map(p=>`<option>${p}</option>`).join('')}</select></label>
 <label>OneDrive / SharePoint / Google Drive container URL (optional)<input type="url" name="cloudUrl" placeholder="https://…sharepoint.com/… or https://drive.google.com/drive/folders/…" oninput="const p=detectProviderFromUrl(this.value);if(p)this.form.elements.provider.value=p"></label>
 <div class="templateList">${renderModuleFolderPreview()}</div>
 <label><input type="checkbox" name="scaffoldDisk" ${rootDirHandle?'checked':''}> Create project folder & module subfolders in my OneDrive / Google Drive Base Container now${rootDirHandle?' ('+esc(rootDirHandle.name)+')':''}</label>`:''
 return `<form class="settingsForm" onsubmit="event.preventDefault();configureProject(this,${newProject})"><label>Project name<input required name="title" maxlength="90" value="${attr(c.name)}" placeholder="Project name"></label><label>Project code<input required name="code" maxlength="24" value="${attr(c.code)}" placeholder="PRJ-01"></label>${driveFields}<label><input type="checkbox" name="compact" ${c.compact?'checked':''}> Compact lists · Reduce spacing in rows and panels</label><label><input type="checkbox" name="smallCards" ${c.smallCards?"checked":""}> Compact Kanban cards · Reduce padding and gaps</label><button class="primary">${newProject?'Create project':'Save settings'}</button></form>`
}
async function configureProject(f,create){
 const fields=new FormData(f),name=fields.get('title').trim(),code=fields.get('code').trim()
 if(!name||!code)return alert('Enter a project name and code.')
 const meta={name,code,compact:fields.has('compact'),smallCards:fields.has('smallCards')}
 if(!create){Object.assign(project,meta);save();return}
 const cloudUrl=(fields.get('cloudUrl')||'').trim()
 if(!validCloudUrl(cloudUrl))return alert('Enter a valid HTTPS OneDrive or Google Drive folder URL.')
 f.querySelector('button').disabled=true
 try{
  await saveQueue;if(writeFailed)throw Error('Export unsaved changes first')
  const ws=blankWorkspace({...meta,legacy:false})
  ws.details.drive={provider:fields.get('provider')||'OneDrive',webUrl:cloudUrl,rootName:projectRootFolderName(meta),autoBackup:true,folders:moduleFolders.map(x=>({slot:x.slot,dir:x.dir,label:x.label,webUrl:''}))}
  const key=await addWorkspace(ws)
  await switchWorkspace(key)
  if(fields.has('scaffoldDisk')){
   await probeServerBridge()
   await connectOrScaffoldProjectFolder(!!rootDirHandle&&fields.get('provider')!=='Google Drive',meta)
  }
 }
 catch(e){alert(e.message);f.querySelector('button').disabled=false}
}
function newProject(){
 detail.className='coordModal'
 detail.innerHTML='<div class="flex"><h2>New project</h2><button onclick="detail.close()">Cancel</button></div><p>Start empty. All existing projects stay available.</p>'+projectForm(true)
 detail.showModal()
}
function projectPage(){
 if(isDemo())return demoExit()
 return `<div class="flex"><h2>Local projects</h2><div class="tools"><button onclick="openProjectFromDriveDialog()" ${db?'':'disabled'}>${uiIcon('folderOpen')}Open project folder</button><button class="primary" onclick="newProject()" ${db?'':'disabled'}>＋ New project</button></div></div><div class="box"><input type="search" placeholder="Find a project by name or code" oninput="filterProjects(this)"><p hidden>No matching projects</p>${Object.entries(catalog).map(([key,c])=>`<button class="row" onclick="switchWorkspace('${key}')"><div><small>${esc(c.code)}</small><h3>${esc(c.name)}</h3><p>${c.count} active cards · ${c.legacy?'Original workspace':'Local project'}</p></div>${workspaceKey===key?badge('Current',2):'Open →'}</button>`).join('')}</div><p>Each project keeps its own tasks, notes, contacts and module folders.</p>${demoLinks()}`
}
function demoLinks(){return '<div class="box"><h3>Try sample data</h3><p>Changes in a demo are temporary and separate from your saved projects.</p><div class="tabs"><a href="?demo=portfolio">3 projects</a><a href="?demo=overview">Overview</a><a href="?demo=busy#calendar">Busy calendar</a><a href="?demo=meetings#coordination">Meetings</a></div></div>'}
function demoExit(){return '<div class="box"><h3>Demo mode</h3><p>Changes are not saved.</p><a href="index.html">Return to local projects →</a></div>'}
function settingsPage(){return `${appearancePanel()}<section class="box"><h3>Project settings</h3>${projectForm()}<p>Dates use Bangkok time. Settings apply to this project only.</p></section>${isDemo()?demoExit():demoLinks()}`}
function projectRecord(id,title){
 return `<section class="box"><h3>${esc(title)}</h3>${recordPanel(id,'')}</section>${connections(id)}`
}
function projectLesson(){return projectRecord('K-04','Lessons learned')}
window.addEventListener('hashchange',()=>{
 const viewId={'#analytics':10,'#data':14,'#settings':12,'#projects':8,'#drive':14,'#files':14}[location.hash]
 if(viewId)go(viewId)
})

function inventory(data){
 const rows=data.cards.filter(Boolean),d=data.details
 return [rows.length+' cards',rows.filter(c=>c.archived).length+' archived',(d.contacts||[]).length+' contacts',(d.coordination?.entries||[]).length+' coordination records',(d.notebook||[]).length+' notes',(rows.reduce((n,c)=>n+c.files.length,0)+(d.coordination?.docs||[]).filter(x=>x.file).length+(d.notebook||[]).reduce((n,x)=>n+(x.files?.length||0),0))+' attachments'].join(' · ')
}
function exportFile(){
 const payload={format:'architect-os',version:1,created:new Date().toISOString(),...currentData()}
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(payload)],{type:'application/json'}))
 a.download='Workdesk-'+project.code.replace(/[^a-zA-Z0-9_-]/g,'_')+'-'+today+'.json'
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
function dataPage(){
 return `<section class="box driveTile"><h3>${uiIcon('backup')} Backup & Restore</h3>
 <p>Save a private copy with all attachments.</p>
 <div class="tools"><button onclick="exportFile()">Download backup</button>${isDemo()?'':`<button onclick="document.getElementById('restoreOptions').showModal()">Restore…</button>`}</div>
 <dialog id="restoreOptions" class="coordModal"><div class="flex"><h2>Restore a project</h2><button onclick="this.closest('dialog').close()">Close</button></div>
 <p>Opens a new copy. Your current project stays intact.</p>
 <button onclick="this.closest('dialog').close();openProjectFromDriveDialog()">Open a project folder</button>
 <label>Or choose a JSON backup<input aria-label="Choose backup" type="file" accept=".json,application/json" onchange="previewRestore(this.files[0])" ${db?'':'disabled'}></label><div id="importResult" role="status"></div></dialog></section>`
}
function validateBackup(raw){
 const check=(ok,reason='Invalid project data')=>{if(!ok)throw Error(reason)}
 const arr=Array.isArray,str=v=>typeof v==='string',num=v=>Number.isInteger(v)&&v>=0
 const validDate=v=>v===''||str(v)&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(dayNo(v))&&dayNo(v)>=minDay&&isoDay(dayNo(v))===v
 const legacy=raw&&raw.format===undefined&&raw.project==='DC-001'&&raw.records&&arr(raw.states)
 check(legacy||raw?.format==='architect-os'&&raw.version===1,'Unsupported backup format or version.')
 const {cards:list,inbox,details:d}=raw,meta=legacy?{...legacyMeta}:raw.project
 check(str(meta?.name)&&str(meta.code)&&meta.name.trim()&&meta.code.trim()&&arr(list)&&arr(inbox)&&inbox.every(str)&&d&&typeof d==='object'&&!arr(d))
 function checkTree(v){
  if(!v||typeof v!=='object')return
  for(const [k,value] of Object.entries(v)){
   check(!['__proto__','prototype','constructor'].includes(k))
   if(['id','meeting','contactId','goal'].includes(k)&&value)check(str(value)&&/^[a-zA-Z0-9_-]+$/.test(value),'Invalid record ID')
   if(['start','due','meetingDate','completedOn','date'].includes(k)&&value)check(validDate(value),'Invalid date')
   if(['status','tone','t','key','target'].includes(k))check(num(value))
   if(k==='join'&&value)check(str(value)&&/^https:\/\/(teams\.microsoft\.com|teams\.live\.com|teams\.cloud\.microsoft)\//i.test(value),'Invalid meeting link')
   if(k==='priority')check(['Low','Normal','High','Critical'].includes(value))
   if(k==='type')check(['Company','Team','Person','Contact'].includes(value))
   if(k==='contactIds')check(arr(value)&&value.every(id=>str(id)&&/^[a-zA-Z0-9_-]+$/.test(id)))
   if(k==='id')check(value)
   checkTree(value)
  }
 }
 checkTree({cards:list,details:d})
 if(d.inboxMeta!==undefined)check(arr(d.inboxMeta)&&d.inboxMeta.length<=inbox.length&&d.inboxMeta.every(m=>m==null||typeof m==='object'&&(!m.createdAt||str(m.createdAt)&&Number.isFinite(Date.parse(m.createdAt)))&&typeof m.done==='boolean'))
 function file(f){
  check(str(f?.name)&&str(f.data)&&/^data:[^,]*;base64,[a-zA-Z0-9+/]*={0,2}$/.test(f.data),'Invalid attachment')
  const size=atob(f.data.split(',')[1]).length
  if(f.size!==undefined)check(f.size===size,'Attachment length mismatch')
 }
 if(d.deletedFiles){check(arr(d.deletedFiles));for(const x of d.deletedFiles){check(str(x.id)&&str(x.title)&&num(x.card)&&str(x.deletedAt));file(x.file)}}
 const seen=new Set(),index=new Map(),queue=[]
 list.forEach((c,i)=>{
  if(c===null)return
  check(str(c.title)&&str(c.desc)&&num(c.status)&&c.status<4&&num(c.tone)&&Number.isFinite(c.hours)&&c.hours>=0,'Invalid card '+code(i))
  c.start??=c.due||'';c.due??='';c.steps??=[];c.logs??=[];c.requires??=[]
  check(validDate(c.start)&&validDate(c.due)&&(!c.start||!c.due||c.start<=c.due),'Invalid task dates')
  for(const k of ['steps','logs','requires','refs','links','tags','files'])check(arr(c[k]))
  check(c.steps.every(s=>str(s.text))&&c.logs.every(l=>l&&validDate(l.date)&&str(l.note))&&c.tags.every(str)&&c.refs.every(str))
  c.files.forEach(file)
  for(const j of [...c.links,...c.requires])check(num(j)&&j!==i&&list[j],'Broken link from '+code(i))
  check(c.links.every(j=>list[j].links?.includes(i)),'Missing reverse link')
  index.set(i,c.requires.length)
  if(!c.requires.length)queue.push(i)
 })
 const children=new Map()
 list.forEach((c,i)=>c?.requires.forEach(j=>{if(!children.has(j))children.set(j,[]);children.get(j).push(i)}))
 for(const i of queue)for(const j of children.get(i)||[]){index.set(j,index.get(j)-1);if(!index.get(j))queue.push(j)}
 check(queue.length===index.size,'Circular dependency')
 const co=d.coordination||{entries:[],docs:[]}
 for(const group of [d.contacts||[],d.notebook||[],d.growth||[],co.entries]){
  check(arr(group))
  group.forEach(item=>{check(item.id&&!seen.has(item.id),'Duplicate or missing ID');seen.add(item.id)})
 }
 check(arr(co.docs))
 co.docs.forEach(doc=>{if(doc.file)file(doc.file)})
 for(const r of co.entries){
  check([0,1,2,5].includes(r.t)&&str(r.title)&&num(r.status)&&r.status<4&&arr(r.meetings)&&arr(r.sources)&&r.sources.every(s=>num(s.key)&&co.docs[s.key]))
  check(r.meetings.every(id=>co.entries.some(m=>m.id===id&&m.t===1)))
  for(const a of r.agendas||[])check(str(a.name)&&arr(a.ids)&&a.ids.every(x=>seen.has(x)))
 }
 for(const n of d.notebook||[]){check(str(n.title)&&str(n.source)&&str(n.text)&&arr(n.tags)&&n.tags.every(str)&&arr(n.issues)&&n.issues.every(x=>seen.has(x)));if(n.files){check(arr(n.files));n.files.forEach(file)}}
 if(d.labels)check(arr(d.labels)&&d.labels.length>0&&d.labels.every(l=>l&&str(l.name)&&l.name.trim()&&/^#[0-9a-f]{6}$/i.test(l.color)))
 if(d.drive)check(validCloudUrl(d.drive.webUrl)&&typeof d.drive==='object'&&arr(d.drive.folders)&&d.drive.folders.every(f=>validCloudUrl(f.webUrl)&&str(f.slot)&&str(f.dir)&&str(f.label)))
 for(const p of d.contacts||[])check(str(p.name)&&str(p.email)&&str(p.type))
 for(const g of d.growth||[])check(str(g.name)&&[0,1,4].includes(g.t)&&num(g.target)&&g.checks)
 for(const w of Object.values(d.weeks||{}))check(arr(w.focus)&&w.focus.every(num)&&str(w.note))
 for(const x of Object.values(d))if(x?.items)check(arr(x.items)&&x.items.every(a=>arr(a)&&str(a[0])))
 return {project:{name:meta.name+' (restored)',code:meta.code,legacy:!!meta.legacy,compact:!!meta.compact,smallCards:!!meta.smallCards},inbox,cards:list,details:d}
}
async function previewRestore(file){
 const box=document.getElementById('importResult')
 box.textContent=''
 if(!file)return
 const token=box.dataset.check=crypto.randomUUID()
 try{
  const data=validateBackup(JSON.parse(await file.text()))
  if(token!==box.dataset.check||!box.isConnected)return
  box.innerHTML=`<h3>${esc(data.project.name)}</h3><p>${inventory(data)}</p><button class="primary">Restore as copy</button>`
  const b=box.querySelector('button')
  b.onclick=async()=>{
   b.disabled=true
   try{
    await saveQueue
    if(writeFailed)throw Error('Export unsaved changes and reload first.')
    const key=await addWorkspace(data)
    await switchWorkspace(key)
    ganttMessage('Restored as a separate project')
   }catch(e){box.textContent='Restore failed. '+e.message}
  }
 }catch(e){if(token===box.dataset.check)box.textContent='Cannot import. '+e.message}
}
function rollup(){
 const ids=activeIds(),open=ids.filter(i=>cards[i].status!==3).sort((a,b)=>(cards[a].due||'9999').localeCompare(cards[b].due||'9999'))
 const late=open.filter(i=>cards[i].due&&cards[i].due<today)
 const due=open.filter(i=>cards[i].due===today)
 const blocked=open.filter(i=>pending(cards[i]).length)
 const issues=coordItems().filter(r=>[0,5].includes(r.t)&&r.status!==3)
 const slipped=open.filter(i=>slipInfo(cards[i]))
 const end=isoDay(sampleDay+6)
 const next=open.filter(i=>cards[i].due>=today&&cards[i].due<=end)
 return {ids,open,late,due,blocked,issues,slipped,next}
}
function statCards(s){
 return `<div class="pulse">${[['Open tasks',s.open.length,'open','#2555b4'],['Overdue',s.late.length,'late','#b33d38'],['Due today',s.due.length,'due','#976204'],['Waiting on tasks',s.blocked.length,'blocked','#6946af'],['Open issues & RFIs',s.issues.length,'issues','#007c74']].map(([label,n,k,color])=>`<button style="--tone:${color}" onclick="drill('${k}','${label}')"><span>${label}</span><b>${n}</b></button>`).join('')}</div>`
}
function issueLine(r){const age=coordAge(r);return `<button class="row" onclick="openCoord('${r.id}')"><div><b>${esc(r.title)}</b><p>${r.id} · ${relationPill(r)||'No contact'} · ${calendarFmt(r.due)}${age?` · <span class="lateText">Overdue ${age}d</span>`:''}</p></div>${badge((phases[r.t]||phases[0])[r.status],[1,4,3,2][r.status])}</button>`}
function drill(k,label){
 const s=rollup()
 const list=k==='issues'?s.issues.map(issueLine):s[k].map(row)
 detail.className='dayList'
 detail.innerHTML=`<div class="flex"><h2>${label} · ${list.length}</h2><button onclick="detail.close()">Close</button></div>${list.join('')||'<p>Nothing here right now.</p>'}`
 detail.showModal()
}
function overview(){
 const s=rollup(),w=weeklyData()
 const attention=[...new Set([...s.late,...s.due,...w.focus.filter(i=>cards[i].status!==3),...s.open])].slice(0,5)
 const drv=details.drive
 const shortcutItems=[[2,3,'Calendar','Project & Time'],[3,1,'Meetings','Coordination'],[3,5,'RFI','Coordination'],[5,2,'Contacts','Productivity'],[2,2,'Time log','Project & Time']]
 const shortcutBar=`<nav class="shortcutStrip" aria-label="Shortcuts"><small>Shortcuts</small>${shortcutItems.map(([p,t,n,grp])=>`<button onclick="go(${p},${t})" title="${grp} → ${n}">${n} ↗</button>`).join('')}</nav>`
 return `<section class="hero">${art}<div><small>${isDemo()?'DEMO':'COMMAND CENTER'}　/　${esc(project.code)}　·　${calendarFmt(today)}</small><h1>${esc(project.name)}</h1><p>${done()} of ${total()} tasks complete · ${percent()}% · ${hours()} h logged</p><button onclick="task(-1)">＋ New task</button> <button onclick="go(2,3)">Calendar ↗</button> <button onclick="go(14)">${uiIcon('folder')}Files & Drive ↗</button>${drv?.webUrl?` <a href="${attr(drv.webUrl)}" target="_blank" rel="noopener noreferrer"><button type="button">↗ ${esc(drv.provider)}</button></a>`:''}</div></section>
 ${isDemo()?'<div class="demoStrip">Temporary demo · Changes are not saved. <a href="index.html">Exit demo →</a></div>':''}
 ${statCards(s)}
 ${shortcutBar}
 ${!total()&&!isDemo()?'<div class="box"><h3>Start with a task, connect your cloud folder or restore a project</h3><div class="tools"><button onclick="go(14)">Connect OneDrive / Google Drive</button><button onclick="go(12)">Name this workspace</button><button onclick="go(11)">Restore a backup</button><a href="?demo=overview">Explore sample data →</a></div></div>':''}
 <div class="dashGrid"><div><section class="box"><div class="flex"><h3>Up next</h3><button onclick="go(1)">Board ↗</button></div>${attention.map(row).join('')||'<p>No open tasks.</p>'}</section></div>
 <div><section class="box"><div class="flex"><h3>Follow-ups</h3><button onclick="go(3)">Issues ↗</button></div>${s.issues.sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999')).slice(0,3).map(issueLine).join('')||'<p>No open issues.</p>'}</section></div></div>`
}
function analyticsPage(){
 const s=rollup(),people=assignments()
 const who=new Map()
 for(const row of people){
  const key=row.contact||'none'
  if(!who.has(key))who.set(key,{Task:0,Coord:0})
  who.get(key)[row.type==='Task'?'Task':'Coord']++
 }
 const days=Array.from({length:7},(_,i)=>{const d=isoDay(sampleDay+i);return {d,ids:s.next.filter(j=>cards[j].due===d)}})
 const max=Math.max(1,...days.map(x=>x.ids.length))
 const slipRows=[...s.slipped].sort((a,b)=>slipInfo(cards[b]).days-slipInfo(cards[a]).days)
 return `${statCards(s)}<div class="dashGrid">
 <section class="box"><h3>Open deadlines · next 7 days</h3><p>${s.next.length} tasks due · ${s.open.filter(i=>!cards[i].due).length} undated</p>
 <div class="weekBars">${days.map(({d,ids})=>`<button onclick="dayTasks(dayNo('${d}'),1)" title="View all scheduled tasks"><b>${ids.length}</b><i style="height:${4+110*ids.length/max}px"></i>${shortDay(dayNo(d))}</button>`).join('')}</div></section>
 <section class="box" style="--c:#2472ce"><h3>Task status</h3><p>${percent()}% complete · ${hours()} hours logged</p>${states.map((name,k)=>{const count=s.ids.filter(i=>cards[i].status===k).length;return `<div class="stage" style="--c:${gColors[k]}">${name} · ${count}${bar(count*100/(total()||1))}</div>`}).join('')}</section>
 <section class="box"><h3>Work by contact</h3>${[...who].sort((a,b)=>b[1].Task+b[1].Coord-a[1].Task-a[1].Coord).map(([id,n])=>`<div class="focusedTask"><button class="row" onclick="openContact('${id}')"><div><b>${esc(contactName(id)||'No contact')}</b><p>${n.Task} tasks · ${n.Coord} coordination items</p></div>${n.Task+n.Coord} ›</button><button onclick="copyContactFollowUp('${id==='none'?'':id}')" title="Copy follow-up for Teams">${uiIcon('copy')}Copy</button></div>`).join('')||'<p>No open work.</p>'}</section>
 <section class="box"><h3>Waiting on predecessors</h3>${s.blocked.map(row).join('')||'<p>No blocked tasks.</p>'}</section>
 <section class="box" style="grid-column:1/-1"><h3>Schedule slippage & aging · ${slipRows.length} rescheduled</h3><p>Tasks pushed past their first committed due date.</p>${slipRows.map(i=>{const sl=slipInfo(cards[i]);return `<button class="row" onclick="task(${i})"><small>${code(i)}</small><div><b>${esc(cards[i].title)}</b><p>Original ${fmt(sl.first)} → Current ${fmt(cards[i].due)} · Rescheduled ${sl.count}×</p></div><span class="slipFlag">↻ +${sl.days}d</span> ›</button>`}).join('')||'<p>No schedule slippage recorded.</p>'}</section></div>`
}
