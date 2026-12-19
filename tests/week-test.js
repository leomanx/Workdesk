async function runWeek(){
 const check=(x,msg)=>{if(!x)throw Error(msg)}
 for(let i=0;i<100&&!workspaceKey;i++)await new Promise(r=>setTimeout(r,10))
 const day=+today.slice(-2),date=n=>'2026-12-'+n
 check(db&&workspaceKey&&dayNo(today)===sampleDay,'clock')
 function capture(title){
  go(6);const f=view.querySelector('form');f.elements.note.value=title;f.requestSubmit()
 }
 function card(title,end,start=day,dep=[]){
  if(title){capture(title);view.querySelector('.row button').click()}
  const f=editorForm.elements
  f.deadline.value=date(end);f.startDate.value=date(start);validateDates();draft.requires=dep
  editorForm.requestSubmit();document.querySelector(".captureDecision [data-remove]")?.click()
  check(!detail.open,'card not saved')
 }
 function done(i){
  task(i);editorForm.elements.progress.value='3';editorForm.requestSubmit()
  check(cards[i].status===3&&cards[i].completedOn===today,'status')
 }
 function issue(title,end,id=''){
  view.querySelectorAll(".row button")[1].click();let f=detail.querySelector('form')
  check(f.elements.title.value===title,'auto issue');f.elements.owner.value='C1';f.elements.due.value=date(end);f.elements.status.value=id?'3':'2';f.requestSubmit()
 }
 const question='ยืนยันระยะช่องเปิด D12'
 let observations=[]
 switch(day){
 case 14:
  project.name='Riverside Office · Pilot';project.code='SIM-01'
  contacts().push({id:'C1',name:'Nok · Designer',email:'nok@example.org',type:'Person'})
  card('ตรวจแบบชั้น 2',15);card('ส่งความเห็นให้ PM',16,16,[0]);capture(question)
  chooseFocus();detail.querySelectorAll('[name=focus]').forEach(x=>x.checked=true);detail.querySelector('form').requestSubmit()
  break
 case 15:
  done(0);go(6);check(inbox[0]===question,'capture')
  issue(inbox[0],17);document.querySelector('.captureDecision [data-remove]').click();go(6);check(inbox.length===0,'issue inbox')
  check(findCoord('I-01').title===question,'issue')
  coordTask('I-01');check(editorForm.elements.deadline.value===date(17)&&editorForm.elements.assignee.value==='C1','issue defaults')
  card('',17);card('แก้แบบ D12',18,18,[2]);break
 case 16:
  card('แก้เลขแบบด่วน',16);card('ตรวจไฟล์ IFC',16);card('ส่งรูปหน้างาน',16)
  go(2,3);observations.push('same due '+weeklyData().due.filter(i=>cards[i].due===today).length)
  done(1);done(4);done(6);go(7);check(view.querySelector('details:not([open])').textContent.includes(cards[4].title),'collapse');check(view.innerText.includes('Follow up with'),'waiting');break
 case 17:
  done(5);go(2);requestShift(2,4);detail.querySelector('[name=scope][value="1"]').click();detail.querySelector('#applyBatch').click()
  check(cards[2].due===date(21)&&cards[3].due===date(22),'shift '+cards[2].due+cards[3].due)
  replay(false);check(!reviewStats(weeklyData()).moved.length,'undo')
  replay(true);check(reviewStats(weeklyData()).moved.length===2,'redo')
  observations.push('issue '+findCoord('I-01').due)
  break
 case 18:
  card('สรุปต้นทุนเพิ่ม',18);card('เตรียมประชุมวันจันทร์',21,21)
  done(8);capture('รอข้อมูลวัสดุจาก PM');break
 case 19:
  card('บันทึกผลตรวจไซต์',19);done(9);break
 case 20:
  nav.querySelector('[onclick="go(13)"]').click();check(view.querySelector('[aria-label="Weekly note"]'),'review')
  const stats=reviewStats(weeklyData())
  check(stats.finished.length===7&&stats.moved.length===2&&stats.late.length===1&&waitingIssues().length===1,'stats '+JSON.stringify(stats))
  chooseFocus(true);detail.querySelector('[name=focus]').checked=true;detail.querySelector('form').requestSubmit()
  check(weeklyData(1).focus.length===1&&weeklyData().focus.length===2,'focus')
  keepReflection('จันทร์ตาม D12 และปิดต้นทุนที่ค้าง');save()
  observations.push('next week done '+cards.filter(c=>c.status===3&&c.due>today).length)
  changeWeek(1);observations.push('carry '+weeklyData().carried.map(code));changeWeek(0)
  break
 }
 await saveQueue
 check(!writeFailed,'write')
 const w=weeklyData(),s=rollup()
 const data=JSON.stringify({format:'architect-os',version:1,...currentData()})
 validateBackup(JSON.parse(data))
 let el=document.createElement('script');el.id='snapshot';el.type='application/json';el.textContent=data;document.body.append(el)
 el=document.createElement('pre');el.id='metrics';el.textContent=[cards.length,s.open.length,s.late.length,s.issues.length,inbox.length,w.done.length+'/'+w.due.length,...observations].join(' | ');document.body.append(el)
}
runWeek().then(()=>document.title='PASS').catch(e=>document.title='FAIL '+e.message+' '+e.stack.slice(0,170))

