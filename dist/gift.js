let ink=[]
function drawInk(canvas,paths=ink){
 const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height)
 ctx.strokeStyle='#123d91';ctx.lineWidth=5;ctx.lineCap=ctx.lineJoin='round'
 for(const line of paths){
 if(!line.length)continue
 ctx.beginPath();ctx.moveTo(...line[0])
 for(let i=1;i<line.length;i++){
 const [a,b]=line[i-1],[x,y]=line[i]
 ctx.quadraticCurveTo(a,b,(a+x)/2,(b+y)/2)
 }
 const [x,y]=line.at(-1);ctx.lineTo(x+.1,y);ctx.stroke()
 }
}
// Reduce points along straight strokes before encoding the gift URL.
function simplify(line,tol){
 if(line.length<3)return line
 const keep=new Set([0,line.length-1]),stack=[[0,line.length-1]]
 while(stack.length){
 const [i,j]=stack.pop(),[a,b]=line[i],dx=line[j][0]-a,dy=line[j][1]-b
 let best=tol,idx=-1
 for(let k=i+1;k<j;k++){
 const x=line[k][0]-a,y=line[k][1]-b
 const f=Math.max(0,Math.min(1,(x*dx+y*dy)/(dx*dx+dy*dy||1)))
 const dist=Math.hypot(x-f*dx,y-f*dy)
 if(dist>best){idx=k;best=dist}
 }
 if(idx>0){keep.add(idx);stack.push([i,idx],[idx,j])}
 }
 return line.filter((_,i)=>keep.has(i))
}
function pack(){

 let tol=1.8,paths=ink
 do{paths=paths.map(line=>simplify(line,tol));tol*=1.5}while(paths.reduce((sum,line)=>sum+line.length,0)>850)

 const out=[]
 for(const line of paths){
 let prev
 for(const [x,y] of line){
 const a=Math.round(x/4),b=Math.round(y/4)
 if(prev&&prev[0]===a&&prev[1]===b)continue
 out.push(a,b);prev=[a,b]
 }
 out.push(255)
 }
 return btoa(String.fromCharCode(...out))
}
function unpack(str){
 if(!str||typeof str!=='string'||str.length>24000)return []
 let paths=[],line=[],bytes=atob(str)
 for(let i=0;i<bytes.length;i++){
 let a=bytes.charCodeAt(i)
 if(a===255){if(line.length)paths.push(line);line=[];continue}
 let b=bytes.charCodeAt(++i)
 if(a>250||!(b<=90))return []
 line.push([a*4,b*4])
 }
 return paths
}
const padHTML='<canvas width="1000" height="360" class="ink"></canvas>'
function writeNote(){
 dlg.innerHTML='<h2>'+t('写下祝福','A little note')+'</h2><textarea maxlength="240" rows="3" placeholder="'+t('写几句话，送给远方的朋友…','Write a message for your friend…')+'"></textarea><div class="inkbar">picked by: '+btn(t('撤销','Undo'),'ink.pop();drawInk(dlg.querySelector("canvas"))'.replaceAll('"','&quot;'))+btn(t('清除','Clear'),'ink=[];drawInk(dlg.querySelector("canvas"))'.replaceAll('"','&quot;'))+'</div>'+padHTML+'<small>'+t('用手指或鼠标签名','Sign with your finger or mouse')+'</small><br>'+btn(t('继续制作','Keep editing'),'dlg.close()')+btn(t('生成分享链接','Create link'),'shareGift()','btn')
 const c=dlg.querySelector('canvas');drawInk(c)
 let stroke
 function add(p){
 const b=c.getBoundingClientRect(),x=Math.min(1000,Math.max(0,(p.clientX-b.left)*1000/b.width)),y=Math.min(360,Math.max(0,(p.clientY-b.top)*360/b.height))
 const last=stroke.at(-1)
 if(last&&Math.hypot(x-last[0],y-last[1])<4)return
 stroke.push([x,y]);drawInk(c)
 }
 c.onpointerdown=p=>{if(!p.isPrimary)return;c.setPointerCapture(p.pointerId);stroke=[];ink.push(stroke);add(p)}
 c.onpointermove=p=>{if(c.hasPointerCapture(p.pointerId))add(p)}
 c.onpointerup=p=>{if(c.hasPointerCapture(p.pointerId))add(p)}
 $('textarea').value=note;$('textarea').oninput=p=>note=p.target.value;dlg.showModal()
}

let savingGift=false,lastShare='',shortStatus=''
const homeURL=()=>location.protocol==='file:'?'https://www.collectseashell.space/':location.origin+'/'
function longGiftURL(gift){
 return homeURL()+'#gift='+btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(gift)))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
}
async function shareGift(){
 if(savingGift)return
 if(ink.length>400){dlg.querySelector('small').textContent=t('笔画太多，请清除后重新签名','Too many strokes. Please clear and sign again.');return}
 const gift=[wood,lines.map(row=>[...row]),note,signature.trim(),levels.map(row=>[...row]),pack()]
 const fallback=longGiftURL(gift)
 savingGift=true
 dlg.innerHTML='<h2>'+t('正在保存礼物','Saving your gift')+'</h2><p role="status">'+t('正在生成短链接…','Creating a short link…')+'</p>'
 try{
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000)
 let response
 try{response=await fetch('/api/gifts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({gift}),signal:controller.signal})}finally{clearTimeout(timeout)}
 if(!response.ok)throw Error()
 const data=await response.json()
 if(!/^[A-Za-z0-9_-]{22}$/.test(data.id))throw Error()
 lastShare=homeURL()+'g/'+data.id
 shortStatus=''
 }catch{
 lastShare=fallback
 shortStatus=t('短链接暂时无法保存。下面是可直接分享的完整备用链接，礼物内容都在链接里。','Short-link saving is unavailable. This complete backup link includes your gift and is ready to share.')
 }finally{savingGift=false}
 showShare()
}
function previewGift(){
 const url=new URL(lastShare)
 if(url.pathname.startsWith('/g/'))url.searchParams.set('preview','1')
 else url.hash=url.hash.replace('#gift=','#preview=')
 window.open(url.href,'_blank','noopener')
}
function showShare(){
 dlg.innerHTML='<h2>'+t('送给你','For you')+'</h2>'+(shortStatus?'<p class="save-warning" role="status"></p>':'')+'<input readonly aria-label="'+t('礼物链接','Gift link')+'">'+btn(t('返回','Back'),'writeNote()')+btn(t('预览礼物','Preview gift'),'previewGift()')+btn(t('复制链接','Copy link'),'copyLink(this)','btn')+(shortStatus?btn(t('重试短链接','Retry short link'),'shareGift()'):'')+(navigator.share?btn(t('分享','Share'),'sendGift()'):'')
 $('input').value=lastShare
 if(shortStatus)$('.save-warning').textContent=shortStatus
}
async function copyLink(el){let i=$('input');i.select();try{await navigator.clipboard.writeText(i.value);el.textContent=t('已复制','Copied')}catch{el.textContent=document.execCommand('copy')?t('已复制','Copied'):t('请手动复制','Select and copy')}}
function sendGift(){navigator.share({title:t('海风送来的礼物','A gift from the sea'),url:$('input').value}).catch(()=>{})}
function fresh(){history.replaceState(null,'',homeURL());cueStep=0;lines=[[],[],[]];note='';ink=[];folded=true;signature='';levels=[[],[],[]];wood=39;beach()}
let loadGeneration=0
async function start(){
 const generation=++loadGeneration
 dlg.close()
 audition=true;preview=location.hash.startsWith('#preview=')||new URLSearchParams(location.search).has('preview');muted=false;blocked=false
 const shortID=location.pathname.match(/^\/g\/([A-Za-z0-9_-]{22})\/?$/)?.[1]
 let stored
 if(shortID){
 reset('loading','<div class="center"><img class="spin" src="38.webp" alt=""></div>')
 try{
 const response=await fetch('/api/gifts?id='+shortID,{signal:AbortSignal.timeout(15000)})
 if(!response.ok)throw Error()
 stored=(await response.json()).gift
 if(generation!==loadGeneration)return
 }catch{
 if(generation!==loadGeneration)return
 reset('cover','<div class="center"><div><p>'+t('礼物暂时无法读取，请稍后重试。链接没有被删除。','Your gift could not be loaded. Please try again shortly.')+'</p>'+btn(t('重试','Retry'),'start()','btn')+btn(t('制作自己的风铃','Make your own chime'),'fresh()')+'</div></div>')
 return
 }
 }
 if(stored||preview||location.hash.startsWith('#gift=')){
 try{
 let [color,arr,msg,by,heights,strokes]=stored||JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(location.hash.slice(location.hash.startsWith('#preview=')?9:6).replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))))
 if(![39,40].includes(color)||typeof msg!=='string'||msg.length>240||!Array.isArray(arr)||arr.length!==3||!arr.every(a=>Array.isArray(a)&&a.length<=30&&a.every(i=>Number.isInteger(i)&&i>=0&&i<=36)))throw Error()
 if(arr.flat().length>30)throw Error()
 signature=typeof by==='string'?by.slice(0,36):''
 levels=Array.isArray(heights)&&heights.length===3&&heights.every((r,j)=>Array.isArray(r)&&r.length===arr[j].length&&r.every(v=>Number.isInteger(v)&&v>=0&&v<=1000))?heights:defaults(arr)
 prepareMedia();ink=unpack(strokes);wood=color;lines=arr;note=msg;
 reset('cover','<header><span></span>'+lang()+'</header><div class="center"><button class="letter" onclick="openGift(this)"><span class="rim"></span>'+pic(38)+'<span class="credit">'+(ink.length||signature?'picked by:':t('寄给你','For you'))+'</span>'+(ink.length?padHTML:'<span class="legacy"></span>')+'<span class="reveal">'+t('轻触打开','Tap to open')+'</span></button></div>')
 if(ink.length)drawInk($('.letter canvas'))
 else $('.legacy').textContent=signature
 return
 }catch{alert(t(''+t('礼物链接','Gift link')+'不完整，请重新复制。','This gift link is incomplete. Please copy it again.'))}
 }
 beach()
}
function openGift(el){el.disabled=true;unlock();let e=epoch;el.classList.add('open');setTimeout(()=>{if(epoch===e)studio(true,{},true)},850)}
window.onhashchange=start
let delay
window.onresize=()=>{clearTimeout(delay);delay=setTimeout(()=>{if(dlg.open)return;if(mode==='scene')beach();else if($('.rig'))studio(mode==='gift')},180)}
let preload=[...order,39,40].map(i=>{let im=new Image;im.src=i+'.webp';return im.decode().catch(()=>{})})
let sand=new Image();sand.src='sand.png';preload.push(sand.decode().catch(()=>{}))
if(location.pathname.startsWith('/g/')||/^#(gift|preview)=/.test(location.hash))start();else Promise.all([Promise.all(preload),new Promise(r=>setTimeout(r,1350))]).then(start)
