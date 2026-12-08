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
registry.forEach(([category,name],i)=>{
 const b=btn($('nav'),category,()=>{state.stack.push(layer(i));change(state.stack.length-1)},'Add '+name)
 b.prepend(add(document.createDocumentFragment(),'b','◐ ▦ ≋ ✳ ≫ ◉ ◒'.split(' ')[i]))
})
function move(i,j){
 const s=state.stack;s.splice(j,0,s.splice(i,1)[0]);change(j,false)
}
function menu(i){
 const s=state.stack;popup(registry[s[i].id][1])
 const action=(label,fn)=>btn(panel,label,()=>{modal.close();fn()})
 action('Duplicate',()=>{s.splice(i+1,0,copy(s[i]));change(i+1,false)})
 action('Move Up',()=>move(i,i-1)).disabled=!i
 action('Move Down',()=>move(i,i+1)).disabled=i===s.length-1
 action('Delete',()=>{s.splice(i,1);change(i,false)})
}
function render(){
 buttons();listBox.replaceChildren();$('small').textContent=state.stack.length
 if(!state.stack.length)add(listBox,'p','Choose an effect above to begin.')
 state.stack.forEach((e,i)=>{
 const row=add(listBox,'div','','row'+(state.index===i?' active':''));row.dataset.index=i
 const grip=add(row,'span','⠿','grip')
 grip.onpointerdown=ev=>{
 grip.setPointerCapture(ev.pointerId)
 grip.onpointermove=a=>{row.style.opacity='.5';if(a.clientY<listBox.getBoundingClientRect().top+15)listBox.scrollTop-=10;if(a.clientY>listBox.getBoundingClientRect().bottom-15)listBox.scrollTop+=10}
 grip.onpointercancel=()=>row.style.opacity=''
 grip.onpointerup=a=>{row.style.opacity='';const j=document.elementFromPoint(a.clientX,a.clientY)?.closest('[data-index]')?.dataset.index;if(j!=null&&+j!==i)move(i,+j)}
 }
 const name=btn(row,registry[e.id][1],()=>{state.index=i;last.index=i;render();tab(true)})
 if(!e.on)name.style.opacity='.45'
 btn(row,e.on?'◉':'○',()=>{e.on=!e.on;change(i,false)},e.on?'Disable':'Enable')
 btn(row,'•••',()=>menu(i),'Layer actions')
 })
 properties();preview()
}
function properties(){
 const e=state.stack[state.index];propsBox.replaceChildren();$('#reset').disabled=!e
 if(!e)return
 const p=e.params
 $('#reset').onclick=()=>{e.params=layer(e.id).params;change()}
 const gradient=()=> 'linear-gradient(90deg,'+p.Shadows+','+p.Highlights+')'
 const swatch=add(propsBox,'div')
 if(e.id===6)swatch.style.cssText='height:24px;background:'+gradient()
 for(const [key,value] of Object.entries(p)){
 const label=add(propsBox,'label',key),row=add(label,'div','','row')
 if(key==='Direction'){
 for(const dir of ['Horizontal','Vertical'])btn(row,dir,()=>{p[key]=dir;change()}).classList.toggle('active',dir===value)
 continue
 }
 const input=add(row,'input');input.setAttribute('aria-label',key)
 if(typeof value==='number'){
 input.type='range';input.min=['Scale','Copies'].includes(key)?1:0;input.max=({Angle:360,Copies:16,Scale:14})[key]||100;input.value=value
 const out=add(row,'output')
 const show=()=>out.value=input.value+(key==='Angle'?'°':['Copies','Scale'].includes(key)?'':'%')
 show();input.oninput=()=>{p[key]=+input.value;show();preview(true)}
 }else{
 input.type='color';input.value=value
 const hex=add(row,'input');hex.type='text';hex.value=value;hex.maxLength=7;hex.setAttribute('aria-label',key+' HEX')
 input.oninput=()=>{hex.value=p[key]=input.value;swatch.style.background=gradient();preview(true)}
 hex.onchange=()=>{if(/^#[\da-f]{6}$/i.test(hex.value)){p[key]=hex.value;change()}else hex.value=p[key]}
 }
 input.onchange=()=>{commit();preview()}
 }
 if(e.id===6)inks.forEach(([a,b],i)=>{
 const button=btn(propsBox,'',()=>{p.Shadows=a;p.Highlights=b;change()},['Black / White','Navy / Ice','Ultramarine / Pale Blue','Red / Coral','Green / Acid','Violet / Lilac'][i])
 button.className='palette';button.style.background='linear-gradient(115deg,'+a+' 50%,'+b+' 50%)'
 })
}
let custom=[]
try{custom=JSON.parse(localStorage.getItem('misprint-v1')||'[]')}catch{}
function store(next){
 try{localStorage.setItem('misprint-v1',JSON.stringify(next));custom=next;library()}catch{alert('Local storage unavailable.')}
}
function library(){
 popup('Recipes')
 const grid=add(panel,'div','','grid')
 recipes.forEach(([name,stack],i)=>{
 const b=btn(grid,'0'+(i+1)+' / '+name,()=>apply(stack))
 b.prepend(processImage(demo,stack,260))
 })
 custom.forEach(([name,stack,seed],i)=>{
 const row=add(panel,'div','','row')
 btn(row,name,()=>apply(stack,seed));btn(row,'×',()=>store(custom.filter((_,j)=>i!==j)),'Delete recipe')
 })
 btn(panel,'＋ Save recipe',()=>{const name=prompt('Recipe name')?.trim();if(name)store([...custom,[name.slice(0,32),state.stack,state.seed]])}).disabled=!state.stack.length
 btn(panel,'Use demo image',()=>{modal.close();loadImage(demo,'portrait')})
}
$('#book').onclick=library
$('#info').onclick=()=>{
 popup('MISPRINT.')
 for(const t of ['Experimental Image Processing Lab.','Make mistakes on purpose.','MISPRINT is a digital laboratory for controlled accidents. Inspired by analogue photography, printing imperfections and optical distortions, it transforms images through a sequence of experimental processing techniques.','Build your own effect stack, explore unexpected combinations and turn imperfections into visual language.','All image processing happens locally in your browser.','Designed by Helen Uvarova.','MISPRINT — веб-инструмент экспериментальной обработки растровых изображений. В основе лежат алгоритмы, вдохновлённые аналоговой фотографией, ошибками печати и оптическими искажениями. Все вычисления выполняются локально в браузере.'])add(panel,'p',t)
}
