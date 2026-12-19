const prefKey='architect-os-ui-v1'
const uiPrefs={theme:'System',font:'System',size:'Default',order:{}}
const fonts={System:'"Segoe UI",Tahoma,sans-serif',Tahoma:'Tahoma,sans-serif',Arial:'Arial,Tahoma,sans-serif',Sarabun:'Sarabun,Tahoma,sans-serif'}
const scales={Default:14,Large:16,Small:13}
const darkQuery=matchMedia('(prefers-color-scheme: dark)')
try{
 const saved=JSON.parse(localStorage.getItem(prefKey))
 if(saved&&typeof saved==='object'){
  if(['System','Light','Dark'].includes(saved.theme))uiPrefs.theme=saved.theme
  if(Object.hasOwn(fonts,saved.font))uiPrefs.font=saved.font
  if(Object.hasOwn(scales,saved.size))uiPrefs.size=saved.size
  if(saved.order&&typeof saved.order==='object')uiPrefs.order=saved.order
 }
}catch{}
function toggleTheme(){
 updateAppearance('theme',document.body.classList.contains('darkUI')?'Light':'Dark')
}
function applyAppearance(){
 document.body.classList.toggle('darkUI',uiPrefs.theme==='Dark'||uiPrefs.theme==='System'&&darkQuery.matches)
 const toggle=document.getElementById('themeToggle'),dark=document.body.classList.contains('darkUI')
 toggle.title=dark?'Switch to light theme':'Switch to dark theme'
 toggle.setAttribute('aria-label',toggle.title)
 toggle.innerHTML='<svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none">'+(dark?'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>':'<path d="M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z"/>')+'</svg>'
 const field=document.querySelector('.appearanceFields select')
 if(field)field.value=uiPrefs.theme
 document.body.style.fontFamily=fonts[uiPrefs.font]
 document.body.style.fontSize=scales[uiPrefs.size]+'px'
}
function updateAppearance(key,value){
 uiPrefs[key]=value
 applyAppearance()
 if(!isDemo())try{localStorage.setItem(prefKey,JSON.stringify(uiPrefs))}catch{alert('Preferences apply to this session only.')}
}
darkQuery.addEventListener('change',applyAppearance)
applyAppearance()
function appearancePanel(){
 const select=(key,title,options)=>`<label>${title}<select onchange="updateAppearance('${key}',this.value)">${options.map(x=>`<option ${uiPrefs[key]===x?'selected':''}>${x}</option>`).join('')}</select></label>`
 return `<section class="box"><h3>Appearance</h3><div class="appearanceFields">${select('theme','Theme',['System','Light','Dark'])}${select('font','Font',Object.keys(fonts))}${select('size','Text size',Object.keys(scales))}</div><p>Applies immediately to all projects in this browser. Unavailable fonts fall back to a system font.</p>
 <div class="flex"><div><b>Sidebar order</b><p>Drag the dots within a section or focus a menu item and press Alt + ↑ / ↓.</p></div><button onclick="updateAppearance('order',{});refreshSidebar()">Reset order</button></div></section>`
}
function filterProjects(input){
 let count=0
 for(const row of input.parentElement.querySelectorAll('.row')){
  row.hidden=!row.querySelector('div').textContent.toLowerCase().includes(input.value.trim().toLowerCase())
  if(!row.hidden)count++
 }
 input.nextElementSibling.hidden=count>0
}
function sidebarItems(){
 document.body.classList.toggle('smallCards',!!project.smallCards)
 return sections.map(([group,...ids],g)=>{
  const items=ids.map(i=>({key:String(i),label:names[i],action:'go('+i+')',icon:i>=13?i+1:i,active:page===i}))
  if(ids.includes(8)&&!isDemo()){
   const recent=Object.entries(catalog).sort(([a,x],[b,y])=>Number(b===workspaceKey)-Number(a===workspaceKey)||String(y.updated).localeCompare(String(x.updated)))
   for(const [key,c] of recent.slice(0,3)){
    if(!/^[\w-]+$/.test(key))continue
    items.push({key,label:c.code+' · '+c.name,action:key===workspaceKey?'singleOverview()':"switchWorkspace('"+key+"')",current:key===workspaceKey})
   }
  }
  const order=Array.isArray(uiPrefs.order[g])?uiPrefs.order[g]:[]
  const rank=x=>order.includes(x.key)?order.indexOf(x.key):999
  items.sort((a,b)=>rank(a)-rank(b))
  return '<small>'+group+'</small>'+items.map(x=>`<button data-group="${g}" data-key="${x.key}" class="${x.active?'active':x.current?'currentProject':''}" onclick="${x.action}" title="${attr(x.label)}">${x.icon!=null?icon(x.icon):'<span class="projectDot">'+(x.current?'●':'○')+'</span>'}<span class="menuName">${esc(x.label)}</span>${items.length>1?'<span class="menuGrip" title="Drag to reorder" aria-hidden="true">⠿</span>':''}</button>`).join('')
 }).join('')
}
function refreshSidebar(){
 const top=nav.scrollTop,left=nav.scrollLeft
 nav.querySelectorAll('small,[data-group]').forEach(e=>e.remove())
 nav.querySelector('.wdCredit').insertAdjacentHTML('beforebegin',sidebarItems())
 nav.scrollTop=top;nav.scrollLeft=left
}
function menuPeers(button){return [...nav.querySelectorAll('[data-group="'+button.dataset.group+'"]')]}
function moveMenu(button,target){
 if(!target||target===button||button.dataset.group!==target.dataset.group)return
 const items=menuPeers(button),g=button.dataset.group
 const at=items.indexOf(target)
 items.splice(items.indexOf(button),1)
 items.splice(at,0,button)
 updateAppearance('order',{...uiPrefs.order,[g]:items.map(x=>x.dataset.key)})
 if(button.compareDocumentPosition(target)&Node.DOCUMENT_POSITION_FOLLOWING)target.after(button)
 else target.before(button)
 button.focus()
}
nav.addEventListener('keydown',e=>{
 const b=e.target.closest('[data-group]')
 if(!b||!e.altKey||!['ArrowUp','ArrowDown'].includes(e.key))return
 e.preventDefault()
 const peers=menuPeers(b)
 moveMenu(b,peers[peers.indexOf(b)+(e.key==='ArrowUp'?-1:1)])
})
nav.addEventListener('click',e=>{if(e.target.closest('.menuGrip'))e.stopPropagation()},true)
nav.addEventListener('pointerdown',e=>{
 const menuGrip=e.target.closest('.menuGrip')
 if(!menuGrip||e.button!==0)return
 e.preventDefault()
 const button=menuGrip.parentElement
 menuGrip.setPointerCapture(e.pointerId)
 const clear=()=>menuPeers(button).forEach(b=>b.classList.remove('dropHere'))
 function hit(ev){
  const b=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('[data-group]')
  return b&&b!==button&&b.dataset.group===button.dataset.group?b:null
 }
 menuGrip.onpointermove=ev=>{clear();hit(ev)?.classList.add('dropHere')}
 menuGrip.onpointerup=ev=>{clear();moveMenu(button,hit(ev))}
 menuGrip.onlostpointercapture=()=>{clear();menuGrip.onpointermove=menuGrip.onpointerup=null}
})

