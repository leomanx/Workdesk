const assert=(condition,message)=>{if(!condition)throw Error(message)}
async function verify(){
 const scenario=new URLSearchParams(location.search).get('test')
 for(let i=0;i<100&&!workspaceKey&&!isDemo();i++)await new Promise(r=>setTimeout(r,10))
 if(portfolioDemo){
  assert(!db&&portfolioRows().length===3,'demo data')
  updateAppearance('theme','Dark')
  if(['board3','list3','gantt3','month3','week3','single3'].includes(scenario)){
   for(const [i,j] of [[1,0],[1,1],[2,0],[2,3]]){
    go(i,j)
    assert(view.querySelectorAll('.workKey button').length===3,'legend')
    await changeScope('sample2')
    assert(tab===j&&!view.innerText.includes('${esc')&&view.innerText.includes('HT-003'),'filter '+i+j)
    await changeScope('*')
   }
   assert(view.querySelectorAll('.workToday .dayCount').length===3,'crowded')
   view.querySelector('.workToday .dayCount').click()
   assert(view.querySelectorAll('.workList .row').length===9,'day')
   await portfolioAction(1,'task',0)
   assert(tab===3&&calMode==='day'&&editorForm.elements.heading.value==='Issue reflected ceiling plan','calendar edit')
   detail.close()
   showCalendar(scenario==='week3'?'week':'month',sampleDay)
   if(scenario==='week3'){
    assert(view.querySelectorAll('.workToday .weekStack').length===3,'stack')
    view.querySelector('.workToday summary').click()
    assert(view.querySelectorAll('.workToday details[open] button').length===3,'expand')
   }
   if(scenario==='board3'||scenario==='single3')go(1)
   if(scenario==='single3'){await changeScope('sample0');cards[0].tags=['BIM','QA'];render()}
   if(scenario==='list3')go(1,1)
   if(['board3','list3'].includes(scenario))assert(view.innerText.includes('+5'),'compact names')
   if(scenario==='gantt3')go(2)
   return
  }
  for(const i of [0,6,7,13]){
   go(i)
   assert(view.innerText.includes('OF-002')&&!view.innerText.includes('undefined'),'all '+i)
   await changeScope('sample1')
   assert(page===i&&!allProjects&&project.code==='OF-002','filter '+i)
   await changeScope('*')
  }
  go(7);assert(view.innerText.includes('Nok · 2'),'waiting')
  await portfolioAction(2,'task',0)
  assert(editorForm.elements.heading.value==='Review guestroom mockup','target')
  detail.close()
  go(scenario==='portfolio'?0:scenario==='day3'?7:13)
  return
 }
 if(scenario==='quotes'){
  contacts().push({id:'C1',name:"O'Neil",type:'Person',email:''})
  task(-1);editorForm.elements.heading.value='Call';editorForm.elements.assignee.value='C1';editorForm.requestSubmit();await saveQueue
  await changeScope('*');go(10)
  let copied=''
  copySummary=text=>{copied=text}
  view.querySelector('[data-person]').click()
  assert(copied.includes("O'Neil")&&copied.includes('Call'),'contact copy')
  details.notebook=[{id:'N-01',title:'Sample',tags:[],issues:[],text:'Review',source:'',files:[{name:"O'Neil.png",data:document.createElement('canvas').toDataURL()}]}]
  go(4,4);view.querySelector('.thumbBtn').click()
  assert(document.querySelector('.imgLightbox img').alt==="O'Neil.png",'note preview')
  return
 }
 if(scenario==='heavyReload'){
  assert(cards.length===400&&cards[399].title==='Edit 39','save burst lost')
  assert(Object.keys(catalog).length===6,'catalog reload')
  const external=await loadKey(workspaceKey)
  external.revision++
  external.cards[0].title='Other tab'
  await databaseAction('readwrite',s=>s.put(external,workspaceKey))
  cards[0].title='Stale';save(false);await saveQueue
  assert(writeFailed&&(await loadKey(workspaceKey)).cards[0].title==='Other tab','stale write')
  return
 }
 if(scenario==='heavy'){
  const metrics=[],start=performance.now()
  const people=Array.from({length:60},(_,i)=>({id:'C'+i,type:['Person','Team','Company'][i%3],name:'Contact '+i,email:'person'+i+'@example.org'}))
  const model=fresh()[0]
  for(let j=0;j<5;j++){
   const data=blankWorkspace({code:'QA'+j,name:'Stress '+j,legacy:false})
   data.details.contacts=people
   data.cards=Array.from({length:400},(_,i)=>({...model,title:'งาน '+j+' / '+i,start:today,due:isoDay(sampleDay+i%14),status:i%4,requires:i%20?[i-1]:[],links:[],refs:[],steps:[{text:'ตรวจแบบ',done:false}],logs:[],contactId:'C1',contactIds:['C1','C2','C3'],assignee:'Contact 1, Contact 2, Contact 3'}))
   data.details.coordination.entries=Array.from({length:50},(_,i)=>({...blankCoord(0),id:'I-'+i,title:'Issue '+i,contactId:'C1',owner:'Contact 1'}))
   data.inbox=Array.from({length:100},(_,i)=>'Inbox '+i)
   validateBackup(JSON.parse(JSON.stringify({format:'architect-os',version:1,...data})))
   await addWorkspace(data)
  }
  await switchWorkspace(projectKeys().at(-1))
  for(let i=0;i<40;i++){cards[399].title='Edit '+i;save(false)}
  assert(!window.dispatchEvent(new Event('beforeunload',{cancelable:true})),'guard')
  await saveQueue
  assert(window.dispatchEvent(new Event('beforeunload',{cancelable:true})),'guard cleared')
  assert(!writeFailed&&!pendingWrites,'burst')
  await changeScope('*')
  assert(portfolioRows().flatMap(x=>x.tasks).length===2000,'aggregate')
  for(const [i,t] of [[0,0],[1,0],[1,1],[2,0],[2,3],[7,0],[13,0],[10,0],[6,0]]){
   const at=performance.now();go(i,t);const text=view.innerText
   assert(!/undefined|NaN|\[object Object\]/.test(text),'render '+i)
   metrics.push(i+'/'+t+'='+Math.round(performance.now()-at))
  }
  document.body.dataset.metrics=metrics.join(' ')+' total='+Math.round(performance.now()-start)
  return
 }
 if(scenario==='multi'){
  const first=workspaceKey
  for(const code of ['SECOND','THIRD'])await addWorkspace(blankWorkspace({name:code,code,legacy:false}))
  await changeScope('*')
  go(6)
  await portfolioAction(1,'capture',-1,'Only second')
  assert((await saveQueue)||inbox.length===1,'capture')
  await changeScope(first);assert(!inbox.length,'cross project')
  await changeScope('*')
  await portfolioAction(1,'card',0)
  editorForm.requestSubmit();await saveQueue
  assert(cards.length===1&&project.code==='SECOND'&&allProjects,'conversion')
  await changeScope(first);assert(!cards.length,'wrong project')
  return
 }
 if(scenario==='v023'){
  contacts().push({id:'C1',type:'Person',name:'Nok',email:'nok@example.org'})
  // 1. Unified RFI, Decision & Meeting + Documents register
  editCoord('',1);let cf=detail.querySelector('form');cf.elements.title.value='BIM Sync';cf.requestSubmit()
  editCoord('',5);cf=detail.querySelector('form');cf.elements.title.value='Check shaft clearance';cf.elements.owner.value='C1';cf.elements.due.value='2026-12-10';cf.requestSubmit()
  editCoord('',2);cf=detail.querySelector('form');cf.elements.title.value='Relocate riser';cf.requestSubmit()
  assert(findCoord('M-01')&&findCoord('RFI-01')&&findCoord('D-01'),'rfi and decision ids')
  findCoord('RFI-01').meetings=['M-01'];coordStore().docs.push({origin:'PM',ref:'A-201',revision:'02',name:'Shaft Plan',issuer:'Arch',received:today});findCoord('RFI-01').sources=[{key:0,location:'p.3'}]
  go(3,3);assert(view.innerText.includes('A-201')&&view.innerText.includes('RFI-01'),'documents register')
  assert(reviewRows('5').length===1&&reviewRows('2').length===1,'export rfi decision')
  // 2. Image attachment compression + thumbnail + task progress log + slippage & quick filters
  const cnv=document.createElement('canvas');cnv.width=80;cnv.height=60;const ctx=cnv.getContext('2d');ctx.fillStyle='#245ed4';ctx.fillRect(0,0,80,60)
  const blob=await new Promise(r=>cnv.toBlob(r,'image/png'))
  const imgAtt=await prepareAttachment(new File([blob],'clash.png',{type:'image/png'}))
  assert(isImageData(imgAtt.data)&&imgAtt.size===atob(imgAtt.data.split(',')[1]).length,'image size match')
  task(-1,0,-1,'RFI-01');editorForm.elements.heading.value='Fix clash';editorForm.elements.assignee.value='C1';editorForm.elements.startDate.value='2026-12-10';editorForm.elements.deadline.value='2026-12-12'
  document.getElementById('newLog').value='Sent clash screenshot to MEP';appendLog()
  draft.files.push(imgAtt);editorForm.requestSubmit()
  assert(cards[0].logs.length===1&&cards[0].files.length===1,'logs and image saved')
  // Reschedule forward to trigger slippage
  cards[0].due='2026-12-16';save()
  assert(slipInfo(cards[0])?.days===4&&overdueDays(cards[0])>0,'slippage and overdue')
  go(1,0);assert(view.querySelectorAll('.ticketImgs img').length===1&&view.innerText.includes('Overdue'),'kanban image & overdue')
  quickFilter='slipped';render();assert(view.querySelectorAll('.ticket').length===1,'slipped chip')
  quickFilter='';render()
  // 3. Flow graph traceability
  openGraph(0);assert(view.querySelectorAll('.traceCol').length===4&&view.innerText.includes('M-01')&&view.innerText.includes('RFI-01')&&view.innerText.includes('A-201'),'flow trace')
  // 4. Note image + Backup validation
  writeNote();await pasteNoteImages([new File([blob],'before.png',{type:'image/png'})]);detail.querySelector('[name=body]').value='Before-after note';detail.querySelector('form').requestSubmit()
  assert(notes()[0].files.length===1,'note image')
  const validated=validateBackup(JSON.parse(JSON.stringify({format:'architect-os',version:1,...currentData()})))
  assert(validated.cards[0].logs.length===1&&validated.details.coordination.entries.length===3,'backup valid')
  // 5. Cross-project Kanban drag-drop & Portfolio Analytics
  const secondKey=await addWorkspace(blankWorkspace({name:'Tower B',code:'TW-02',legacy:false}))
  await switchWorkspace(secondKey)
  task(-1);editorForm.elements.heading.value='Tower task';editorForm.requestSubmit();await saveQueue
  await changeScope('*')
  go(1,0);workDrag={p:1,i:0};await dropWorkCard(new Event('drop'),2);await saveQueue
  assert(allProjects&&cards[0].status===2,'cross project drag drop')
  go(10);assert(view.innerText.includes('Analytics · All projects')&&view.innerText.includes('Nok'),'portfolio analytics')
  return
 }
 if(scenario==='inboxFlow'){
  go(6)
  for(const message of ['same','same']){
   const f=view.querySelector('form');f.elements.note.value=message;f.requestSubmit()
  }
  assert(view.querySelector('.captureText small').textContent.includes(':'),'timestamp')
  task(-1,0,1);editorForm.requestSubmit()
  document.querySelector('dialog[open] [data-done]').click()
  assert(inbox.length===2&&view.querySelectorAll('s').length===1&&pendingCaptures(inbox,details.inboxMeta)===1,'done')
  convertCapture(0,true);detail.querySelector('form').requestSubmit()
  document.querySelector('dialog[open] [data-keep]').click()
  assert(inbox.length===2&&coordItems().length===1,'keep')
  convertCapture(0,false);detail.querySelector('form').requestSubmit()
  document.querySelector('dialog[open] [data-remove]').click()
  await saveQueue
  const stored=validateBackup(JSON.parse(JSON.stringify({format:'architect-os',version:1,...await loadKey(workspaceKey)})))
  assert(stored.inbox.length===1&&stored.details.inboxMeta[0].done&&notes().length===1,'stored')
  await changeScope('*')
  assert(view.querySelector('.captureText s'),'combined')
  await portfolioAction(0,'reopen',0)
  assert(!details.inboxMeta[0].done,'reopen')
  return
 }
 if(scenario==='related'){
  contacts().push(...['Person','Team','Company'].map((type,i)=>({id:'C'+(i+1),name:type,type,email:''})))
  editCoord('',0)
  detail.querySelector('form').elements.title.value='Review'
  for(const id of ['C1','C2','C3']){
   const select=detail.querySelector('.relatedChips + select')
   select.value=id;select.dispatchEvent(new Event('change'))
  }
  detail.querySelector('form').requestSubmit()
  coordTask('I-01')
  assert(detail.querySelectorAll('.relatedChips button').length===3,'transfer')
  editorForm.requestSubmit();await saveQueue
  assert(assignments().length===6&&total()===1,'counts')
  task(0);detail.querySelectorAll('.relatedChips button')[1].click();editorForm.requestSubmit();await saveQueue
  const data=validateBackup(JSON.parse(JSON.stringify({format:'architect-os',version:1,...await loadKey(workspaceKey)})))
  assert(data.cards[0].contactIds.join()==='C1,C3'&&assignments().length===5,'persist')
  return
 }
 if(scenario==='folder_unlinked'){
  task(-1);editorForm.elements.heading.value='Sample';await attachFiles([new File(['hello'],'zzz.jpg')]);editorForm.requestSubmit();await saveQueue
  task(0);removeDraftAttachment(0);editorForm.requestSubmit();await saveQueue
  go(14);openDeletedFiles();assert(detail.innerText.includes('Open folder'),'missing folder button')
  await openDeletedFolder();const popup=[...document.querySelectorAll('dialog[open]')].find(x=>x!==detail)
  assert(popup.innerText.includes('does not have a connected backup folder'),'missing explanation');popup.close();detail.close();return
 }
 if(scenario==='folder_view'){
  projectDirHandle=await (await navigator.storage.getDirectory()).getDirectoryHandle('folder-test',{create:true})
  task(-1);editorForm.elements.heading.value='Folder';await attachFiles([new File(['hello'],'test.txt')]);editorForm.requestSubmit();await saveQueue
  assert(await syncProjectToContainer(),'connect')
  task(0);removeDraftAttachment(0);editorForm.requestSubmit();await saveQueue;await syncChain
  go(14);assert(view.innerText.includes('Open folder'),'button')
  await openDeletedFolder()
  let popup=[...document.querySelectorAll('dialog[open]')].find(x=>x.querySelector('.folderContents'))
  assert(popup.querySelector('.folderContents').textContent.includes('test.txt'),'file listing')
  assert(popup.querySelector('.folderContents button')?.textContent==='Download','download')
  popup.close();return
 }
 if(scenario==='rename_delete'){
  task(-1);editorForm.elements.heading.value='Test';await attachFiles([new File(['abc'],'original.txt')]);editorForm.requestSubmit();await saveQueue
  task(0);renameCardAttachment(0);let input=document.querySelector('.renameAttachment input');input.value='test.txt';document.querySelector('.renameAttachment .primary').click();removeDraftAttachment(0);editorForm.requestSubmit();await saveQueue
  assert(details.deletedFiles[0].file.name==='test.txt','rename before remove')
  task(0);await attachFiles([new File(['xyz'],'other.txt')]);editorForm.requestSubmit();await saveQueue
  task(0);renameCardAttachment(0);input=document.querySelector('.renameAttachment input');input.value='saved.txt';document.querySelector('.renameAttachment .primary').click();editorForm.requestSubmit();await saveQueue
  task(0);removeDraftAttachment(0);editorForm.requestSubmit();await saveQueue
  assert(details.deletedFiles[1].file.name==='saved.txt','rename then save then remove')
  return
 }
 if(scenario==='recycle'){
  task(-1);editorForm.elements.heading.value='Earlier';editorForm.requestSubmit();await saveQueue
  task(-1);editorForm.elements.heading.value='Source';await attachFiles([new File(['abc'],'a.txt')]);editorForm.requestSubmit();await saveQueue
  task(1);draft.files.splice(0,1);detail.close();assert(!details.deletedFiles?.length,'cancel deletion')
  task(1);draft.files.splice(0,1);editorForm.requestSubmit();await saveQueue
  assert(details.deletedFiles.length===1,'trash')
  let restored=validateBackup(JSON.parse(JSON.stringify({format:'architect-os',version:1,...currentData()})))
  assert(restored.details.deletedFiles[0].file.name==='a.txt','backup trash')
  task(-1);editorForm.elements.heading.value='Target';editorForm.requestSubmit();await saveQueue
  go(14);openDeletedFiles();restoreDeletedFile(0);assert(detail.querySelector('select').options[0].value==='1','original first');detail.querySelector('select').value='0';detail.querySelector('form').requestSubmit();await saveQueue
  assert(cards[0].files[0].name==='a.txt'&&!details.deletedFiles.length,'restore other')
  detail.close();confirmAction(0,true);document.querySelector('dialog[open]:not(#detail) .danger').click();await saveQueue
  assert(details.deletedFiles.length===1,'delete card trash')
  openDeletedFiles();restoreDeletedFile(0);assert(detail.querySelector('select').value==='','deleted original')
  detail.querySelector('select').value='1';detail.querySelector('form').requestSubmit();await saveQueue
  assert(cards[1].files.length===1,'restore deleted card file')
  detail.close();task(1);draft.files=[];editorForm.requestSubmit();await saveQueue
  go(14);openDeletedFiles();window.confirm=()=>true;deleteRecycledFile(0);await saveQueue
  assert(!details.deletedFiles.length,'permanent deletion')
  return
 }
 if(scenario==='attachments'||scenario==='bridgeFiles'){
  const bridge=scenario==='bridgeFiles'
  project.code='FILE-01';project.name='File test';driveConfig().rootName='FILE-01_File_test'
  if(bridge){
   for(let k=0;k<100&&!serverBridge.active;k++)await new Promise(r=>setTimeout(r,15))
   assert(serverBridge.version===2,'bridge')
  }else projectDirHandle=await (await navigator.storage.getDirectory()).getDirectoryHandle('FILE-01_File_test',{create:true})
  const book=new ExcelJS.Workbook()
  book.addWorksheet('Cost').addRow(['Price',450])
  book.addWorksheet('รายการ').addRow(['Door',7])
  let pdf='%PDF-1.4\n',xref=[]
  const objs=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 300] /Resources << >> >>']
  objs.forEach((o,i)=>{xref.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+o+'\nendobj\n'})
  const offset=pdf.length
  pdf+='xref\n0 4\n0000000000 65535 f \n'+xref.map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n'+offset+'\n%%EOF'
  const files=[new File(['ชื่อ,Qty\n"Door, steel",4'],'ข้อมูล.csv'),new File(['hello <b>ไทย</b>'],'read me.txt'),new File([pdf],'sample.pdf',{type:'application/pdf'}),new File([await book.xlsx.writeBuffer()],'cost.xlsx'),new File(['second'],'read me.txt'),new File([new Uint8Array([0,255])],'model.bin')]
  task(-1);editorForm.elements.heading.value='First draft'
  document.getElementById('newStep').value='Verify drawings';appendCheck()
  await attachFiles(files)
  for(let i=0;i<files.length;i++){
   await previewCardFile(i)
   const dlg=document.querySelector('.filePopup[open]'),stage=dlg.querySelector('.fileStage')
   if(i===0)assert(stage.querySelectorAll('td')[2]?.textContent==='Door, steel','csv')
   if(i===1)assert(stage.innerText.includes('hello <b>ไทย</b>')&&!stage.querySelector('b'),'txt')
   if(i===2)assert(stage.querySelector('iframe')?.src.startsWith('blob:')||!navigator.pdfViewerEnabled,'pdf')
   if(i===3){
    assert(stage.innerText.includes('450'),'xlsx')
    const sel=dlg.querySelector('select');sel.value='1';sel.onchange();assert(stage.innerText.includes('Door'),'sheet 2')
   }
   if(i===5)assert(stage.innerText.includes('Download'),'fallback')
   dlg.close();dlg.remove()
  }
  editorForm.requestSubmit();await saveQueue
  assert(await syncProjectToContainer(),driveError||'initial')
  go(1);assert(view.querySelector('.cardFileNames')?.textContent.includes('ข้อมูล.csv'),'board')
  task(0);editorForm.elements.heading.value='Final revision'
  renameCardAttachment(0);let rename=document.querySelector('.renameAttachment input');rename.value='renamed.csv';rename.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));assert(draft.files[0].name==='renamed.csv','rename')
  draft.steps[0].done=true
  document.getElementById('newStep').value='Second check';appendCheck()
  draft.files.splice(1,1);fileList();editorForm.requestSubmit()
  await saveQueue;await syncChain
  assert(!driveError,driveError)
  const read=async()=>bridge?(await (await fetch('/api/container/load?project=FILE-01_File_test')).json()).data:await readProjectFromContainer(projectDirHandle)
  const restored=(await read()).cards[0]
  assert(restored.files[0].name==='renamed.csv'&&restored.steps[0].done&&restored.steps.length===2&&restored.title==='Final revision'&&restored.files.length===5,'edited task')
  task(0)
  for(const [i,f] of restored.files.entries()){
   const btn=document.querySelectorAll('.attached details')[i].querySelectorAll('button')[1]
   await checkAttachment(btn,i)
   assert(btn.closest('details').querySelector('output').textContent.includes('SHA-256'),'verify '+f.name)
   assert(await sha256(rawBytes(f))===await sha256(await files[i?i+1:0].arrayBuffer()),'original '+f.name)
  }
  assert(taskDiskName(0,restored.files[3],3)==='T-01_5_read_me.txt','stable slot')
  if(!bridge){
   const rec=JSON.parse(await (await linkedFile('02_Work_Management/tasks/T-01.json')).text())
   assert(rec.steps.length===2&&rec.steps[0].done&&rec.attachmentFiles.length===5,'task json')
  }
  detail.close();await verifyFolder()
  const report=document.querySelector('.fileReport')
  assert(report.innerText.includes('files match')&&report.innerText.includes('Current project matches')&&report.textContent.includes('earlier files'),'folder verification '+report.innerText.slice(0,120))
  report.closest('dialog').close()
  inbox.push('unsynced')
  await verifyFolder()
  assert(document.querySelector('.fileReport').textContent.includes('Project data differs'),'stale folder')
  return
 }
 if(scenario==='bridge'){
  for(let k=0;k<100&&!serverBridge.active;k++)await new Promise(r=>setTimeout(r,15))
  assert(serverBridge.version===2,'bridge version')
  go(14)
  const key=workspaceKey
  project.name='Test';project.code='QA-01';driveConfig().rootName='QA-01_Test'
  inbox.push('Before');save();await saveQueue
  assert(!linkedHere(),'not linked')
  await connectOrScaffoldProjectFolder()
  assert(linkedHere(),driveError||'link')
  inbox.push('After');save();await saveQueue;await syncChain
  const response=await fetch('/api/container/load?project=QA-01_Test')
  const data=(await response.json()).data
  assert(data.inbox.length===2,'auto backup')
  await importServerContainerProject('QA-01_Test')
  assert(workspaceKey!==key&&inbox.length===2,'safe import')
  await switchWorkspace(key)
  for(let k=0;k<50&&!linkedHere();k++)await new Promise(r=>setTimeout(r,15))
  assert(linkedHere(),'relink')
  await disconnectDrive()
  assert(!linkedHere(),'unlink')
  return
 }
 if(scenario==='onedrive'){
  for(let k=0;k<200&&!serverBridge.active;k++)await new Promise(r=>setTimeout(r,25))
  assert(serverBridge.active,'local bridge unavailable')
  assert(project.code && Object.keys(catalog).length,'missing project')
  go(14)
  assert(!/undefined|NaN/.test(view.innerText),'invalid drive display')
  return
 }
 if(scenario==='v024'){
  // 1. Verify Files & Drive lives under System group (group index 5)
  assert(nav.querySelector('[data-key="14"]')?.dataset.group==='5','files & drive in System')
  // 2. Create New Project with Google Drive Base Container URL & 5 module-aligned subfolders
  newProject()
  const nf=detail.querySelector('form')
  nf.elements.title.value='Airport Terminal';nf.elements.code.value='AP-01'
  nf.elements.cloudUrl.value='https://drive.google.com/drive/folders/1AbCdEfGhIjK'
  nf.elements.cloudUrl.dispatchEvent(new Event('input'))
  assert(nf.elements.provider.value==='Google Drive','auto detect gdrive')
  nf.requestSubmit()
  for(let k=0;k<50&&project.code!=='AP-01';k++)await new Promise(r=>setTimeout(r,15))
  assert(project.code==='AP-01'&&details.drive.folders.length===5&&details.drive.folders[0].dir==='01_Workspace','5 module folders')
  // 3. Populate data across ALL modules (Inbox, Contact, Issue, Meeting, RFI, Official Server path, Task + screenshot, Note + screenshot)
  inbox.push('Follow up lighting layout')
  contacts().push({id:'C1',type:'Person',name:'Beam',email:'beam@example.org'})
  editCoord('',1);let f=detail.querySelector('form');f.elements.title.value='Design Review';f.requestSubmit()
  editCoord('',0);f=detail.querySelector('form');f.elements.title.value='Ceiling height';f.elements.owner.value='C1';f.requestSubmit()
  editCoord('',5);f=detail.querySelector('form');f.elements.title.value='Duct clearance RFI';f.elements.owner.value='C1';f.requestSubmit()
  coordStore().docs.push({origin:'Designer',ref:'A-301',revision:'02',name:'Ceiling Plan',issuer:'Arch',received:today,serverPath:'\\\\fileserver\\Projects\\AP-01\\CAD\\A-301.dwg'})
  const cnv=document.createElement('canvas');cnv.width=40;cnv.height=30;const ctx=cnv.getContext('2d');ctx.fillStyle='#10b981';ctx.fillRect(0,0,40,30)
  const blob=await new Promise(r=>cnv.toBlob(r,'image/png'))
  const imgAtt=await prepareAttachment(new File([blob],'ceiling.png',{type:'image/png'}))
  task(-1,0,-1,'RFI-01');editorForm.elements.heading.value='Revise ceiling grid';editorForm.elements.assignee.value='C1'
  document.getElementById('newLog').value='Checked against official server A-301';appendLog()
  draft.files.push(imgAtt);editorForm.requestSubmit()
  writeNote();await pasteNoteImages([new File([blob],'note.png',{type:'image/png'})]);detail.querySelector('[name=body]').value='Ceiling lesson';detail.querySelector('form').requestSubmit()
  await saveQueue
  // 4. Sync to Base Container & verify module separation on disk
  const opfs=await navigator.storage.getDirectory()
  projectDirHandle=await opfs.getDirectoryHandle('AP-01_Airport_Terminal',{create:true})
  const ok=await syncProjectToContainer(projectDirHandle,false)
  assert(ok,'container synced')
  assert(folderInventory.workspace.some(x=>x.name==='inbox.json'),'01_Workspace separated')
  assert(folderInventory.work.some(x=>x.name==='tasks/T-01.json')&&folderInventory.work.some(x=>x.name.startsWith('tasks/attachments/T-01_')),'02_Work_Management tasks & attachments separated')
  assert(folderInventory.work.some(x=>x.name==='coordination/issues/I-01.json')&&folderInventory.work.some(x=>x.name==='coordination/meetings/M-01.json')&&folderInventory.work.some(x=>x.name==='coordination/rfi_decisions/RFI-01.json'),'02_Work_Management coordination separated')
  assert(folderInventory.brain.some(x=>x.name==='notes/N-01.json')&&folderInventory.brain.some(x=>x.name.startsWith('notes/attachments/N-01_')),'03_Second_Brain notes separated')
  assert(folderInventory.growth.some(x=>x.name==='contacts.json')&&folderInventory.growth.some(x=>x.name==='goals_habits.json'),'04_Personal_Development separated')
  // 5. Reconstruct entire project back from the partitioned Base Container folders!
  const rebuilt=await readProjectFromContainer(projectDirHandle)
  assert(rebuilt.project.code==='AP-01'&&rebuilt.inbox[0]==='Follow up lighting layout','rebuilt inbox')
  assert(rebuilt.cards[0].title==='Revise ceiling grid'&&rebuilt.cards[0].files.length===1&&rebuilt.cards[0].logs.length===1,'rebuilt task + image + log')
  assert(rebuilt.details.coordination.entries.length===3&&rebuilt.details.coordination.docs[0].serverPath.includes('A-301.dwg'),'rebuilt coord + official server pointer')
  const ws=await projectDirHandle.getDirectoryHandle('01_Workspace')
  const manual=await ws.getFileHandle('manual.txt',{create:true})
  const out=await manual.createWritable();await out.write('keep');await out.close()
  inbox.push('extra');save();await saveQueue;await syncChain
  assert((await readProjectFromContainer(projectDirHandle)).inbox.length===2,'browser auto backup')
  assert(await (await manual.getFile()).text()==='keep','user files')
  const handle=await ws.getFileHandle('inbox.json')
  const ext=await handle.createWritable();await ext.write('external');await ext.close()
  assert(!await syncProjectToContainer()&&driveError.includes('inbox.json'),'browser conflict')
  assert(await (await handle.getFile()).text()==='external','browser external file')
  assert(rebuilt.details.notebook[0].files.length===1&&rebuilt.details.contacts[0].name==='Beam','rebuilt notes & contacts')
  go(14);document.querySelector('#driveModules summary').click();view.querySelectorAll('.folderBtn')[1].click();assert(view.innerText.includes('02_Work_Management')&&view.innerText.includes('tasks/T-01.json'),'drive inspector UI')
  return
 }
 if(isDemo()){
  assert(!db,'demo opened db')
  const data=validateBackup(JSON.parse(JSON.stringify({format:'architect-os',version:1,...currentData()})))
  assert(data.cards.length>0,'empty sample')
  if(scenario==='analytics')go(10)
  else go(0)
  return
 }
 assert(db&&workspaceKey,'no storage')
 if(scenario==='appearance'||scenario==='preferences'){
  go(12)
  const item=i=>nav.querySelector('[data-key="'+i+'"]')
  const drag=(a,b)=>{
   const handle=item(a).querySelector('.menuGrip'),rect=item(b).getBoundingClientRect()
   handle.dispatchEvent(new PointerEvent('pointerdown',{pointerId:1,bubbles:true}))
   handle.dispatchEvent(new PointerEvent('pointerup',{pointerId:1,bubbles:true,clientX:rect.x+20,clientY:rect.y+10}))
  }
  if(scenario==='appearance'){
   const controls=view.querySelectorAll('.appearanceFields select')
   for(const [i,value] of ['Dark','Tahoma','Large'].entries()){
    controls[i].value=value;controls[i].dispatchEvent(new Event('change'))
   }
   const f=view.querySelector('.settingsForm')
   f.elements.compact.checked=true;f.elements.smallCards.checked=true;f.requestSubmit()
   await saveQueue
   drag(7,6)
   drag(7,8)
  }
  assert(item(7).nextElementSibling===item(6),'sidebar order')
  assert(uiPrefs.theme==='Dark'&&uiPrefs.font==='Tahoma'&&uiPrefs.size==='Large'&&project.smallCards&&project.compact,'prefs')
  const theme=document.getElementById('themeToggle')
  theme.click();assert(!document.body.classList.contains('darkUI')&&view.querySelector('.appearanceFields select').value==='Light','light switch')
  theme.click();assert(document.body.classList.contains('darkUI')&&document.title.includes('Workdesk'),'dark switch')
  if(scenario==='preferences'){
   view.querySelector('.box button').click()
   assert(item(6).nextElementSibling===item(7),'reset')
  }
  return
 }
 if(scenario==='reload'){
  assert(project.name.endsWith('(restored)')&&cards[0].files[0].name==='test.txt'&&cards[1].requires[0]===0,'reload')
  assert(Object.keys(catalog).length===2,'duplicate projects')
  assert(personById(cards[0].contactId).email==='test@example.org'&&findCoord('I-01').owner==='Tester'&&notes()[0].issues.includes('I-01'),'people and notes')
  for(const [hash,i] of Object.entries({'#projects':8,'#analytics':10,'#data':14,'#settings':12})){
    location.hash=hash;await new Promise(r=>window.addEventListener('hashchange',r,{once:true}));assert(page===i,hash)
  }
  go(5,2);go(4,4);go(8)
  const input=view.querySelector('input[type=search]')
  input.value='restored';filterProjects(input)
  assert(view.querySelectorAll('.row:not([hidden])').length===1,'search projects')
  assert(nav.querySelectorAll('[data-group="1"]').length===3,'project links')
  return
 }
 if(scenario==='legacy'){
  const old={project:'DC-001',states,records,cards:fresh(),inbox:seed,details:initialDetails()}
  const migrated=validateBackup(JSON.parse(JSON.stringify(old)))
  assert(migrated.project.legacy,'old format')
  go(6);inbox.unshift('Pilot note');render()
  convertCapture(0,true);detail.close();convertCapture(0,false);detail.close()
  assert(inbox[0]==='Pilot note','cancel')
  convertCapture(0,false);detail.querySelector('form').requestSubmit()
  document.querySelector('.captureDecision [data-remove]').click()
  assert(inbox[0]!=='Pilot note'&&notes().some(n=>n.text==='Pilot note'),'note conversion')
  go(11);return
 }
 assert(total()===0&&coordItems().length===0&&!inbox.length,'samples mixed')
 for(let i=0;i<13;i++)for(let t=0;t<(groups[i]?.length||1);t++){
   go(i,t)
   assert(!/undefined|NaN|D-12|Bangkok Data Center|M-07/.test(view.innerText),'leak '+i+'/'+t)
 }
 go(12)
 const config=view.querySelector('form')
 config.elements.title.value='Pilot · Structure';config.elements.code.value='TEST-01';config.requestSubmit()
 editCoord('',0)
 let f=detail.querySelector('form')
 f.elements.title.value='ตรวจแบบ';f.requestSubmit()
 coordTask('I-01')
 editorForm.elements.heading.value='ตรวจแบบ A'
 draft.files.push({name:'test.txt',size:5,data:'data:text/plain;base64,aGVsbG8='})
 editorForm.requestSubmit()
 task(-1);editorForm.elements.heading.value='Review A';draft.requires=[0];editorForm.requestSubmit()
 await saveQueue
 assert(cards.length===2&&cards[0].refs.includes('I-01'),'links')
 contacts().push({id:'C1',type:'Person',name:'Tester',email:'test@example.org'})
 cards[0].contactId=findCoord('I-01').contactId='C1'
 details.notebook=[{id:'N-01',title:'Pilot',text:'Review',source:'Plan',tags:[],issues:['I-01']}]
 syncContacts();save();await saveQueue
 const original=workspaceKey
 const json=JSON.stringify({format:'architect-os',version:1,...currentData()})
 const invalid=JSON.parse(json);invalid.cards[0].requires=[1]
 let rejected=false
 try{validateBackup(invalid)}catch{rejected=true}
 assert(rejected,'dependency cycle')
 go(11)
 view.querySelector('.driveTile .tools button:nth-child(2)').click()
 assert(view.querySelector('#restoreOptions').open,'restore dialog')
 await previewRestore(new File([json],'backup.json'))
 const button=view.querySelector('#importResult button')
 assert(button,view.innerText)
 await button.onclick()
 assert(workspaceKey!==original,'copy not created')
 const copy=workspaceKey
 assert(cards[0].files[0].data.endsWith('aGVsbG8=')&&linkedTasks(findCoord('I-01')).includes(0),'lost files or links')
 cards[0].title='copy only';save();await saveQueue
 await switchWorkspace(original)
 assert(cards[0].title==='ตรวจแบบ A','original modified')
 await switchWorkspace(copy)
 assert(cards[0].title==='copy only','copy not saved')
}
verify().then(()=>document.body.dataset.result=document.title='PASS').catch(e=>document.body.dataset.result=document.title='FAIL '+e.message).finally(()=>fetch('/finished'))
