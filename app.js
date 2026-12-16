const $=s=>document.querySelector(s),copy=x=>JSON.parse(JSON.stringify(x))
function add(parent,tag,text='',cls=''){
 const el=document.createElement(tag);el.textContent=text;el.className=cls;parent.append(el);return el
}
function btn(parent,text,fn,title=text){
 const b=add(parent,'button',text);b.title=title;b.onclick=fn;return b
}
const modal=$('dialog'),panel=$('#body'),sidebar=$('aside'),listBox=$('#list'),propsBox=$('#props')
function popup(title){
 $('dialog span').textContent=title;panel.replaceChildren();if(!modal.open)modal.showModal()
}
let state={stack:copy(recipes[0][1]),index:0,seed:null},past=[],future=[],last=copy(state)
function commit(){
 if(JSON.stringify(last)===JSON.stringify(state))return
 past.push(last);if(past.length>70)past.shift();future=[];last=copy(state);buttons()
}
function buttons(){$('#undo').disabled=!past.length;$('#redo').disabled=!future.length}
function travel(from,to){
 if(!from.length)return
 to.push(copy(state));state=from.pop();last=copy(state);render()
}
$('#undo').onclick=()=>travel(past,future)
$('#redo').onclick=()=>travel(future,past)
document.addEventListener('keydown',e=>{
 if(modal.open||e.target.type==='text'||!(e.metaKey||e.ctrlKey))return
 const key=e.key.toLowerCase()
 if(['z','y'].includes(key)){e.preventDefault();$(key==='y'||e.shiftKey?'#redo':'#undo').click()}
})
function tab(edit){
 sidebar.classList.toggle('edit',edit)
 document.querySelectorAll('#tabs button').forEach((b,i)=>b.classList.toggle('active',i===+edit))
}
$('#tabs button').onclick=()=>tab(false);$('#tabs button:last-child').onclick=()=>tab(true)
function change(index=state.index,edit=true){
 state.index=Math.max(0,Math.min(index,state.stack.length-1));commit();render();tab(edit&&!!state.stack.length)
 listBox.children[state.index]?.scrollIntoView({block:'nearest'})
}
function apply(stack,seed=null){state.stack=copy(stack);state.seed=seed;modal.close();change(0,false)}
$('#clear').onclick=()=>apply([])
$('#randomize').onclick=()=>{const seed=crypto.getRandomValues(new Uint32Array(1))[0];apply(accident(seed),seed)}
const categoryButtons=registry.map(([category,name],i)=>{
 const b=btn($('nav'),category,()=>openCategory(i),name)
 b.prepend(add(document.createDocumentFragment(),'b','◐ ▦ ≋ ✳ ≫ ◉ ◒'.split(' ')[i]))
 b.firstChild.setAttribute('aria-hidden','true')
 return b
})
function selectLayer(index){
 state.index=index
 last.index=index
 render()
 tab(true)
 listBox.children[index]?.scrollIntoView({block:'nearest'})
}
function openCategory(id){
 const {stack,index}=state
 if(stack[index]?.id===id){
  tab(true)
  return
 }
 const existing=stack.findIndex(entry=>entry.id===id)
 if(existing>=0){
  selectLayer(existing)
  return
 }
 stack.push(layer(id))
 change(stack.length-1)
}
function move(i,j){
 const s=state.stack;s.splice(j,0,s.splice(i,1)[0]);change(j,false)
}
function menu(i){
 const s=state.stack;popup(registry[s[i].id][1])
 const action=(label,fn)=>btn(panel,label,()=>{modal.close();fn()})
 action('Дублировать',()=>{s.splice(i+1,0,copy(s[i]));change(i+1,false)})
 action('Переместить вверх',()=>move(i,i-1)).disabled=!i
 action('Переместить вниз',()=>move(i,i+1)).disabled=i===s.length-1
 action('Удалить',()=>{s.splice(i,1);change(i,false)})
}
function render(){
 const currentCategory=state.stack[state.index]?.id
 categoryButtons.forEach((button,i)=>{
  if(i===currentCategory)button.setAttribute('aria-current','true')
  else button.removeAttribute('aria-current')
 })
 const activeButton=categoryButtons[currentCategory]
 if(activeButton){
  const nav=$('nav'),bar=nav.getBoundingClientRect(),item=activeButton.getBoundingClientRect()
  if(item.left<bar.left)nav.scrollLeft+=item.left-bar.left-6
  if(item.right>bar.right)nav.scrollLeft+=item.right-bar.right+6
 }
 buttons();listBox.replaceChildren();$('small').textContent=state.stack.length
 if(!state.stack.length)add(listBox,'p','Выберите эффект в меню.')
 state.stack.forEach((e,i)=>{
 const row=add(listBox,'div','','row'+(state.index===i?' active':''));row.dataset.index=i
 const grip=add(row,'span','⠿','grip')
 grip.onpointerdown=ev=>{
 grip.setPointerCapture(ev.pointerId)
 grip.onpointermove=a=>{row.style.opacity='.5';if(a.clientY<listBox.getBoundingClientRect().top+15)listBox.scrollTop-=10;if(a.clientY>listBox.getBoundingClientRect().bottom-15)listBox.scrollTop+=10}
 grip.onpointercancel=()=>row.style.opacity=''
 grip.onpointerup=a=>{row.style.opacity='';const j=document.elementFromPoint(a.clientX,a.clientY)?.closest('[data-index]')?.dataset.index;if(j!=null&&+j!==i)move(i,+j)}
 }
 const name=btn(row,registry[e.id][1],()=>selectLayer(i))
 if(!e.on)name.style.opacity='.45'
 btn(row,e.on?'◉':'○',()=>{e.on=!e.on;change(i,false)},e.on?'Выключить эффект':'Включить эффект')
 btn(row,'•••',()=>menu(i),'Действия со слоем')
 })
 properties();preview()
}
const parameterLabels={
 Threshold:'Порог',Amount:'Интенсивность',Scale:'Масштаб',Contrast:'Контраст',
 Distortion:'Искажение',Frequency:'Частота',Direction:'Направление',
 'Edge Strength':'Чёткость контуров',Glow:'Свечение',Copies:'Копии',
 Distance:'Длина шлейфа',Fade:'Затухание',Angle:'Угол',Offset:'Смещение',
 Shadows:'Цвет теней',Highlights:'Цвет светов'
}
const directionLabels={Horizontal:'По горизонтали',Vertical:'По вертикали'}
function properties(){
 const e=state.stack[state.index];propsBox.replaceChildren();$('#reset').disabled=!e
 if(!e)return
 const p=e.params
 $('#reset').onclick=()=>{e.params=layer(e.id).params;change()}
 const isDuotone=Object.hasOwn(p,'Shadows')
 let updatePalette=()=>{}
 if(isDuotone){
  add(propsBox,'h4',registry[e.id][1],'color-heading')
  add(propsBox,'p','Два цвета заменяют тёмные и светлые тона. В полутонах цвета смешиваются.','color-help')
  const swatch=add(propsBox,'div','','color-ramp')
  const ends=add(propsBox,'div','','color-ends')
  add(ends,'span','Тёмные тона')
  add(ends,'span','Светлые тона')
  const palette=add(propsBox,'div','','color-palette')
  add(palette,'span','Готовые палитры')
  const options=add(palette,'div','','color-options')
  const names=['Чёрный / белый','Тёмно-синий / ледяной голубой','Ультрамарин / голубой','Красный / коралловый','Зелёный / лаймовый','Фиолетовый / сиреневый']
  const choices=inks.map(([dark,bright],i)=>{
   const button=btn(options,'',()=>{
    p.Shadows=dark
    p.Highlights=bright
    change()
   },names[i])
   button.setAttribute('aria-label',names[i])
   button.style.background=`linear-gradient(115deg,${dark} 50%,${bright} 50%)`
   return button
  })
  updatePalette=()=>{
   swatch.style.background=`linear-gradient(90deg,${p.Shadows},${p.Highlights})`
   choices.forEach((button,i)=>{
    const [dark,bright]=inks[i]
    button.setAttribute('aria-pressed',p.Shadows.toLowerCase()===dark&&p.Highlights.toLowerCase()===bright)
   })
  }
  updatePalette()
 }
 for(const [key,value] of Object.entries(p)){
 const caption=isDuotone&&key==='Amount'?'Степень окрашивания':parameterLabels[key]
 const label=add(propsBox,'label',caption),row=add(label,'div','','row')
 if(key==='Direction'){
 for(const dir of ['Horizontal','Vertical'])btn(row,directionLabels[dir],()=>{p[key]=dir;change()}).classList.toggle('active',dir===value)
 continue
 }
 const input=add(row,'input');input.setAttribute('aria-label',caption)
 if(typeof value==='number'){
 input.type='range';input.min=['Scale','Copies'].includes(key)?1:0;input.max=({Angle:360,Copies:16,Scale:14})[key]||100;input.value=value
 const out=add(row,'output')
 const show=()=>out.value=input.value+(key==='Angle'?'°':['Copies','Scale'].includes(key)?'':'%')
 show();input.oninput=()=>{p[key]=+input.value;show();preview(true)}
 if(isDuotone){
  const help=add(label,'small','0% — без окрашивания · 100% — полный дуотон','color-help')
  help.id='duotone-blend-help'
  input.setAttribute('aria-describedby',help.id)
 }
 }else{
 input.type='color';input.value=value
 const hex=add(row,'input');hex.type='text';hex.value=value;hex.maxLength=7;hex.setAttribute('aria-label',caption+' (HEX)')
 input.oninput=()=>{hex.value=p[key]=input.value;updatePalette();preview(true)}
 hex.onchange=()=>{if(/^#[\da-f]{6}$/i.test(hex.value)){p[key]=hex.value;change()}else hex.value=p[key]}
 }
 input.onchange=()=>{commit();preview()}
 }
}
let custom=[]
try{custom=JSON.parse(localStorage.getItem('misprint-v1')||'[]')}catch{}
function store(next){
 try{localStorage.setItem('misprint-v1',JSON.stringify(next));custom=next;library()}catch{alert('Не удалось сохранить рецепт. Хранилище браузера недоступно.')}
}
function library(){
 popup('Рецепты')
 const grid=add(panel,'div','','grid')
 recipes.forEach(([name,stack],i)=>{
 const b=btn(grid,'0'+(i+1)+' / '+name,()=>apply(stack))
 b.prepend(processImage(demo,stack,260))
 })
 custom.forEach(([name,stack,seed],i)=>{
 const row=add(panel,'div','','row')
 btn(row,name,()=>apply(stack,seed));btn(row,'×',()=>store(custom.filter((_,j)=>i!==j)),'Удалить рецепт')
 })
 btn(panel,'＋ Сохранить рецепт',()=>{const name=prompt('Название рецепта')?.trim();if(name)store([...custom,[name.slice(0,32),state.stack,state.seed]])}).disabled=!state.stack.length
 btn(panel,'Вернуть демо-изображение',()=>{modal.close();loadImage(demo,'portrait')})
}
$('#book').onclick=library
$('#info').onclick=()=>{
 popup('MISPRINT.')
 for(const t of ['Лаборатория обработки изображений.','Ошибайся намеренно.','MISPRINT — веб-инструмент экспериментальной обработки растровых изображений. В основе лежат алгоритмы, вдохновлённые аналоговой фотографией, ошибками печати и оптическими искажениями. Все вычисления выполняются локально в браузере.','Собирайте слои эффектов, пробуйте случайные сочетания и сохраняйте удачные находки как рецепты.','Дизайн — Helen Uvarova.'])add(panel,'p',t)
}
