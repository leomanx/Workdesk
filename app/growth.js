const growthTypes=[{t:0,name:'Goal',prefix:'G'},{t:1,name:'Learning topic',prefix:'L'},{t:4,name:'Habit',prefix:'H'}]
function growthHash(){return growthTypes.find(x=>location.hash==='#'+groups[5][x.t].toLowerCase())}
window.addEventListener('hashchange',()=>{if(growthHash())go(5,growthHash().t);if(location.hash==='#library')go(4,1)})
function setCompletionDate(c,old,status){
 if(old===status)return
 c.completedOn=status===3?appDate():''
}
function growthItems(){
 if(!details.growth){
  const checks={}
  details['H-01'].items.slice(0,5).forEach((item,i)=>{if(item[1])checks[isoDay(weekStart(sampleDay)+i)]=true})
  details.growth=growthTypes.map(({t})=>({t,id:records[5][t][0],name:records[5][t][1],goal:t===1?'G-01':'',checks:t===4?checks:{},target:5}))
 }
 return details.growth
}
function growthById(id){return growthItems().find(g=>g.id===id)}
function openGrowth(id){
 const g=growthById(id)
 if(!g)return
 go(5,g.t)
 document.getElementById('growth'+id)?.scrollIntoView({block:'center'})
}
const relatedCards=g=>activeIds().filter(i=>cards[i].refs.includes(g.id))
function progressData(g){
 const parts=[g,...growthItems().filter(x=>x.t===1&&x.goal===g.id)]
 const ids=[...new Set(parts.flatMap(relatedCards))]
 const steps=parts.flatMap(x=>details[x.id]?.items||[])
 const n=ids.length+steps.length,k=ids.filter(i=>cards[i].status===3).length+steps.filter(x=>x[1]).length
 return {ids,n,k,pct:n?Math.round(100*k/n):0}
}
function growthMini(){
 const g=growthItems()[0],p=progressData(g)
 return `<b>${esc(g.name)}</b>${bar(p.pct)}${p.k} of ${p.n} complete`
}
function habitDays(g,w){
 const dates=new Set(relatedCards(g).map(i=>cards[i]).filter(c=>c.status===3&&c.completedOn).map(c=>c.completedOn))
 return Array.from({length:7},(_,i)=>{
  const date=isoDay(w.start+i)
  return {date,auto:dates.has(date),checked:dates.has(date)||!!g.checks[date]}
 })
}
function habitStrip(g,w){
 const days=habitDays(g,w),count=days.filter(d=>d.checked).length
 return `<div class="dailyDots">${days.map((d,i)=>`<button title="${calendarFmt(d.date)}${d.auto?' · From completed task':''}" aria-label="${weekdays[i]}" aria-pressed="${d.checked}" ${d.auto?'disabled':''} onclick="toggleDay('${g.id}','${d.date}')">${shortNames[i]}<b>${d.checked?'✓':asDate(dayNo(d.date)).getUTCDate()}</b></button>`).join('')}</div><p class="muted">${count} / ${g.target} days ${count>=g.target?'· Target reached':''}</p>`
}
function toggleDay(id,date){const g=growthById(id);g.checks[date]=!g.checks[date];save()}
function growthReview(w){
 const weekIds=new Set([...w.due,...w.focus])
 const items=growthItems().filter(g=>g.t===4||progressData(g).ids.some(i=>weekIds.has(i)))
 if(!items.length)return ''
 return `<section class="box growthSummary"><h3>Weekly check-in</h3>${items.map(g=>{
 const p=progressData(g)
 return `<button class="row" onclick="openGrowth('${g.id}')"><div><small>${groups[5][g.t]}</small><b>${esc(g.name)}</b></div>${g.t===4?'':p.k+' / '+p.n} ›</button>${g.t===4?habitStrip(g,w):''}`
 }).join('')}</section>`
}
function focusFromGrowth(i){
 const w=weeklyData(),ids=new Set(w.focus)
 if(ids.has(i))ids.delete(i)
 else if(ids.size===3)return ganttMessage('Three priorities already selected. Remove one in Weekly review first.')
 else ids.add(i)
 ;(details.weeks??={})[w.key]={focus:[...ids],note:w.note}
 save()
 ganttMessage('Weekly focus · '+shortDay(w.start)+' – '+shortDay(w.start+6))
}
function growthPage(t){
 const w=weeklyData(),type=growthTypes.find(x=>x.t===t)
 return `<div class="flex growthTop"><p>${['Track progress from tasks and learning steps.','Link a topic to a goal. Completed tasks count automatically.','','','Check a day here or in Weekly review. Linked tasks count on the day marked Done.'][t]}</p><button class="primary" onclick="editGrowth(${t})">＋ ${type.name}</button></div>
 ${t===4?`<div class="tools"><button onclick="changeWeek(-1)">‹</button><b>${shortDay(w.start)} – ${calendarFmt(w.end)}</b><button onclick="changeWeek(1)">›</button><button onclick="liveWeek()">This week</button><button onclick="go(5,3)">Weekly review ↗</button></div>`:''}
 ${growthItems().filter(g=>g.t===t).map(g=>{
 const p=progressData(g),ids=relatedCards(g),parent=growthById(g.goal)
 const topics=growthItems().filter(x=>x.goal===g.id)
 return `<section class="box growthBox" id="growth${g.id}"><div class="flex"><h3>${esc(g.name)}</h3><button onclick="editGrowth(${t},'${g.id}')">Edit & link tasks</button></div>
 ${parent?`<button class="parentGoal" onclick="openGrowth('${parent.id}')">Goal · ${esc(parent.name)} ↗</button>`:''}
 ${t===4?habitStrip(g,w):`<div class="progressBlock">${bar(p.pct)}${p.k} of ${p.n} complete · ${p.pct}%</div>`}
 ${topics.map(x=>`<button class="row" onclick="openGrowth('${x.id}')"><small>Learning</small><div>${esc(x.name)}</div>›</button>`).join('')}
 ${ids.map(i=>`<div class="focusedTask">${row(i)}<button aria-pressed="${w.focus.includes(i)}" onclick="focusFromGrowth(${i})">${w.focus.includes(i)?'★ In focus':'☆ Focus'}</button></div>`).join('')}
 <div class="tools"><button onclick="task(-1,0,-1,'${g.id}')">＋ Task</button>${project.legacy&&g.id==='L-01'?'<button onclick="go(4,0)">Lesson K-04 ↗</button>':''}</div>
 ${t===4?`<details><summary>Earlier checklist & notes</summary>${recordPanel(g.id,'')}</details>`:`<details ${t===1?'open':''}><summary>Steps & notes</summary>${recordPanel(g.id,'')}</details>`}
 </section>`
 }).join('')}`
}

function editGrowth(t,id=''){
 const g=growthById(id)||{t,name:'',target:5,goal:''}
 const type=growthTypes.find(x=>x.t===t)
 detail.className='coordModal'
 detail.innerHTML=`<form><div class="flex"><h2>${id?'Edit':'New'} ${type.name.toLowerCase()}</h2><button type="button" onclick="detail.close()">Cancel</button></div>
 <label>Name<input name="title" maxlength="150" value="${attr(g.name)}" required></label>
 ${t===1?`<label>Goal<select name="goal"><option value="">No goal</option>${growthItems().filter(x=>x.t===0).map(x=>`<option value="${x.id}" ${x.id===g.goal?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label>`:''}
 ${t===4?`<label>Target days per week<input type="number" min="1" max="7" name="target" value="${g.target}" required></label>`:''}
 <label>Use existing tasks</label><div class="choices" style="max-height:250px">${activeIds().map(i=>`<label><input name="linked" type="checkbox" value="${i}" ${cards[i].refs.includes(id)?'checked':''}>${code(i)} · ${esc(cards[i].title)}</label>`).join('')||'No tasks'}</div>
 <button class="primary">Save</button></form>`
 detail.querySelector('form').onsubmit=e=>{
  e.preventDefault()
  const f=new FormData(e.target)
  if(!f.get('title').trim())return
  if(!id){
   g.id=type.prefix+'-'+String(1+growthItems().filter(x=>x.t===t).length).padStart(2,'0')
   g.checks={};growthItems().push(g)
  }
  g.name=f.get('title').trim();g.goal=f.get('goal')||'';g.target=Number(f.get('target'))||5
  const linked=f.getAll('linked').map(Number)
  activeIds().forEach(i=>{
   cards[i].refs=cards[i].refs.filter(ref=>ref!==g.id)
   if(linked.includes(i))cards[i].refs.push(g.id)
  })
  detail.close();save();document.getElementById('growth'+g.id)?.scrollIntoView({block:'nearest'})
 }
 detail.showModal()
}
function liveWeek(){
 reviewMonday=weekStart(dayNo(appDate()))
 render()
}
function libraryPage(){
 const sources=notes().filter(n=>n.source)
 return `<section class="box"><div class="flex"><h3>Library</h3><button onclick="writeNote('','',true)">＋ Note with source</button></div>
 ${sources.map(n=>`<button class="row" onclick="showNote('${n.id}')"><div><b>${esc(n.title)}</b><p>${esc(n.source)}</p></div>↗</button>`).join('')||'<p>Notes with a source appear here automatically.</p>'}
 ${records[4].slice(1,3).filter(([id])=>hasOldData(id)).map(([id,name,desc,...links])=>`<details class="libItem"><summary>${esc(name)}</summary>${recordPanel(id,desc)}${connections(id)}<div class="tools">${links.filter(s=>!s.endsWith('|4,1')).map(s=>{const [label,v]=s.split('|');return `<button onclick="go(${v})">${esc(label)} ↗</button>`}).join('')}</div></details>`).join('')}</section>`
}
