const demo=new Image(),stageBox=$('#stage'),picture=$('#frame'),line=$('#divider'),before=$('#original')
let source,base,z=1,x=0,y=0,split=50,job,timer,version=0
function layout(){
 if(!source)return
 const ratio=Math.min((stageBox.clientWidth-24)/source.width,(stageBox.clientHeight-24)/source.height)*z
 const w=source.width*ratio,h=source.height*ratio
 const clamp=(v,m)=>Math.max(-m,Math.min(m,v))
 x=clamp(x,Math.max(0,(w-stageBox.clientWidth)/2));y=clamp(y,Math.max(0,(h-stageBox.clientHeight)/2))
 Object.assign(picture.style,{width:w+'px',height:h+'px',left:((stageBox.clientWidth-w)/2+x)+'px',top:((stageBox.clientHeight-h)/2+y)+'px',cursor:z>1?'grab':'default'})
 $('#scale').textContent=Math.round(ratio*100)+'%'
 $('#less').disabled=z<=1;$('#more').disabled=z>=8
 before.style.clipPath='inset(0 '+(line.hidden?100:100-split)+'% 0 0)'
 line.style.left=split+'%';line.firstChild.setAttribute('aria-valuenow',split)
 $('#compare').setAttribute('aria-pressed',!line.hidden)
}
function fitView(){z=1;x=y=0;layout()}
$('#fit').onclick=fitView
$('#more').onclick=()=>{z=Math.min(8,z*1.4);layout()}
$('#less').onclick=()=>{z=Math.max(1,z/1.4);layout()}
$('#compare').onclick=()=>{line.hidden=!line.hidden;split=50;layout()}
line.firstChild.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();split=Math.max(0,Math.min(100,split+(e.key==='ArrowLeft'?-2:2)));layout()}}
stageBox.onpointerdown=e=>{
 const drag=line.contains(e.target);let a=e.clientX,b=e.clientY
 if(drag)line.firstChild.focus()
 stageBox.setPointerCapture(e.pointerId)
 stageBox.onpointermove=m=>{
 if(!stageBox.hasPointerCapture(m.pointerId))return
 if(drag)split=Math.max(0,Math.min(100,100*(m.clientX-picture.getBoundingClientRect().left)/picture.clientWidth))
 else{x+=m.clientX-a;y+=m.clientY-b;a=m.clientX;b=m.clientY}
 layout()
 }
}
if(window.ResizeObserver)new ResizeObserver(layout).observe(stageBox)
else window.onresize=layout
function preview(fast=false){
 if(!source)return
 cancelAnimationFrame(job);clearTimeout(timer)
 job=requestAnimationFrame(()=>{
 $('#result').replaceChildren(processImage(source,state.stack,fast?600:1320))
 $('#status').textContent=source.width+' × '+source.height+' пкс / Активных слоёв: '+state.stack.filter(e=>e.on).length
 })
 if(fast)timer=setTimeout(()=>preview(),180)
}
function loadImage(img,name){
 const canvas=processImage(img,[],1320)
 source=img;base=name;before.replaceChildren(canvas);line.hidden=true;fitView();preview()
}
async function openImage(file){
 if(!file)return
 const id=++version,url=URL.createObjectURL(file)
 try{
 if(!/^image\/(png|jpeg|webp)$/.test(file.type))throw Error()
 const img=new Image();img.src=url;await img.decode()
 if(id===version)loadImage(img,file.name.replace(/\.[^.]+$/,''))
 }catch{alert('Не удалось открыть изображение. Выберите файл JPEG, PNG или WebP.')}finally{URL.revokeObjectURL(url)}
}
$('#openFile').onclick=()=>$('#file').click()
$('#file').onchange=e=>{openImage(e.target.files[0]);e.target.value=''}
window.ondragover=e=>e.preventDefault()
window.ondrop=e=>{e.preventDefault();openImage(e.dataTransfer.files[0])}
$('#save').onclick=()=>{
 popup('Экспорт')
 const format=add(panel,'select');format.setAttribute('aria-label','Формат файла')
 for(const v of ['PNG','JPEG'])add(format,'option',v)
 let limit=Infinity
 const download=btn(panel,'Скачать',async()=>{
 const jpg=format.value==='JPEG'
 download.disabled=format.disabled=true;msg.textContent='Обработка…'
 await new Promise(r=>setTimeout(r,60))
 try{
 if(limit===Infinity&&(source.width*source.height>20000000||Math.max(source.width,source.height)>16384))throw Error()
 const c=processImage(source,state.stack,limit)
 if(jpg){const ctx=c.getContext('2d');ctx.globalCompositeOperation='destination-over';ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height)}
 const blob=await new Promise(r=>c.toBlob(r,jpg?'image/jpeg':'image/png',.95))
 if(!blob)throw Error()
 const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=base+'_misprint.'+(jpg?'jpg':'png');link.click();setTimeout(()=>URL.revokeObjectURL(link.href),60000);modal.close()
 }catch{limit=Math.min(2048,Math.max(source.width,source.height),limit/2);msg.textContent='Не удалось экспортировать в этом размере. Нажмите «Скачать» ещё раз, чтобы сохранить изображение с длинной стороной до '+limit+' пкс.'}
 finally{download.disabled=format.disabled=false}
 })
 const msg=add(panel,'p',source.width+' × '+source.height+' пкс')
}
demo.onload=()=>{if(!source)loadImage(demo,'portrait');render();tab(false)}
demo.onerror=()=>alert('Демо-изображение недоступно. Откройте свой файл, чтобы начать.')
demo.src=portrait
