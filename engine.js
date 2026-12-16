const inks=[['#050505','#ffffff'],['#000d32','#a5deff'],['#0625cb','#e3f6ff'],['#34000d','#ff795d'],['#00261c','#caff32'],['#390380','#eacfff']]
const registry=[
['Экспозиция','Соляризация',{Threshold:54,Amount:86}],
['Зерно','Дизеринг',{Scale:3,Contrast:55}],
['Сканер','Сдвиг строк',{Distortion:32,Frequency:17,Direction:'Horizontal'}],
['Рентген','Рентгенограмма',{'Edge Strength':55,Contrast:52,Glow:40}],
['Движение','Шлейф',{Copies:6,Distance:45,Fade:38,Angle:0}],
['Совмещение','Сдвиг RGB',{Offset:25,Angle:0}],
['Цвет','Дуотон',{Shadows:inks[1][0],Highlights:inks[1][1],Amount:100}]
]
function layer(id,...values){
 const params={...registry[id][2]}
 Object.keys(params).forEach((k,i)=>params[k]=values[i]??params[k])
 return {id,params,on:true}
}
const tone=i=>layer(6,...inks[i])
const recipes=[
 ['Синий негатив',[layer(0,12,97),layer(2,5,12),layer(6,'#00105c','#b9edff')]],
 ['Ксерокс',[layer(1,2,72)]],['Сбой сканера',[layer(2,64,77),layer(1,2,36)]],
 ['Призрачный след',[layer(4,10,84,12,174),tone(2)]],
 ['Рентген',[layer(3,80,61,67),tone(1)]],['Сдвиг печати',[tone(0),layer(5,47,159)]]]
function accident(seed){
 let n=seed
 const rand=m=>Math.floor(((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)*m)
 const patterns=[[2,4,6],[0,1,6],[3,4,6],[2,6,5],[1,4,5],[0,2,3,6],[4,5]]
 return patterns[rand(patterns.length)].map(i=>[()=>layer(0,20+rand(50),68+rand(32)),()=>layer(1,1+rand(5),25+rand(54)),()=>layer(2,10+rand(45),rand(90),rand(2)?'Vertical':'Horizontal'),()=>layer(3,rand(90),30+rand(40),rand(75)),()=>layer(4,2+rand(8),15+rand(52),20+rand(60),rand(360)),()=>layer(5,8+rand(42),rand(360)),()=>tone(rand(6))][i]())
}
function processImage(img,stack,limit=Infinity){
 const c=document.createElement('canvas'),s=Math.min(1,limit/Math.max(img.width,img.height))
 const w=c.width=Math.max(1,Math.round(img.width*s)),h=c.height=Math.max(1,Math.round(img.height*s)),u=Math.max(w,h)/1200
 const ctx=c.getContext('2d',{willReadFrequently:true})
 ctx.drawImage(img,0,0,w,h)
 const frame=ctx.getImageData(0,0,w,h),d=frame.data
 const at=(x,y)=>4*(Math.min(h-1,Math.max(0,Math.round(y)))*w+Math.min(w-1,Math.max(0,Math.round(x))))
 const bayer=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5]
 for(const {id,params:p,on} of stack){
 if(!on)continue
 const a=d.slice(),lum=i=>a[i]*.299+a[i+1]*.587+a[i+2]*.114
 const angle=p.Angle*Math.PI/180,dx=Math.cos(angle),dy=Math.sin(angle),mix=p.Amount/100
 const [lo,hi]=[p.Shadows,p.Highlights].map(v=>v?.match(/\w\w/g).map(x=>parseInt(x,16)))
 const step=Math.max(1,Math.round(p.Scale*u)),r=Math.max(1,Math.round(u*1.6))
 const trail=Array.from({length:p.Copies||0},(_,i)=>[(i+1)*u*p.Distance*2/p.Copies,Math.exp(-p.Fade*.06*i/p.Copies)])
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
 const l=lum(i)
 switch(id){
 case 0:if(l>p.Threshold*2.55)for(let k=i;k<i+3;k++)d[k]+=mix*(255-2*a[k]);break
 case 1:d[i]=d[i+1]=d[i+2]=(l-127)*(0.45+p.Contrast*.027)+127>(bayer[(y/step&3)*4+(x/step&3)]+.5)*16?255:0;break
 case 2:{
 const hor=p.Direction==='Horizontal',t=(hor?y/h:x/w)*(4+p.Frequency*.85),v=u*p.Distortion*(Math.sin(t)+.43*Math.sin(t*2.71)+.24*Math.sin(t*7.2))
 const j=hor?at(x+v,y):at(x,y+v)
 for(let k=0;k<4;k++)d[i+k]=a[j+k];break}
 case 3:{
 const edge=q=>Math.abs(lum(at(x-q,y))-lum(at(x+q,y)))+Math.abs(lum(at(x,y-q))-lum(at(x,y+q)))
 const v=(128-l)*(.55+p.Contrast*.018)+98+edge(r)*p['Edge Strength']*.018+(edge(r*5)+edge(r*10))*p.Glow*.003
 d[i]=d[i+1]=d[i+2]=v;break}
 case 4:{
 let R=a[i],G=a[i+1],B=a[i+2],sum=1
 for(const [v,f] of trail){const j=at(x-dx*v,y-dy*v),weight=f*a[j+3]/255
 R+=a[j]*weight;G+=a[j+1]*weight;B+=a[j+2]*weight;sum+=weight}
 d[i]=R/sum;d[i+1]=G/sum;d[i+2]=B/sum;break}
 case 5:{const v=p.Offset*u*.85;d[i]=a[at(x+dx*v,y+dy*v)];d[i+2]=a[at(x-dx*v,y-dy*v)+2];break}
 case 6:for(let k=0;k<3;k++)d[i+k]+=mix*(lo[k]+(hi[k]-lo[k])*l/255-a[i+k])
 }
 }
 }
 ctx.putImageData(frame,0,0);return c
}
