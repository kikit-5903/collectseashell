const $=q=>document.querySelector(q),main=$('main'),dlg=$('dialog'),pic=i=>'<img draggable="false" src="'+i+'.webp">',btn=(t,f,c='')=>'<button class="'+c+'" onclick="'+f+'">'+t+'</button>'
let audition=true,preview=false,lines=[[],[],[]],wood=39,note='',muted=false,mode='',epoch=0
const total=()=>lines.flat().length
function reset(m,html){
 cancelDrag?.()
 epoch++;mode=m;main.className=m;main.innerHTML=html;main.onpointermove=null;main.onpointerdown=null;quiet()
}
const speaker=()=>btn('<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M3 9H7L12 5V19L7 15H3Z"/><path id="waves" d="'+waves()+'"/></svg>','mute()','sound')
function waves(){return muted||blocked?'M16 9L22 15M22 9L16 15':'M16 8Q19 12 16 16M19 5Q25 12 19 19'}
let openingSound,audio,master,buffers=[],sounds=['seashell-wind-chime','seashell-clatter-short-preview','shellchimes3-preview'],bed,last=-999,steady=0
let motionLevel=0,voices=[],media=[],blocked=false,sessionType=null,attempt=0
function showSound(){
 const button=$('.sound')
 if(!button)return
 $('#waves').setAttribute('d',waves())
 button.ariaLabel=button.title=muted||blocked?t('开启声音','Enable sound'):t('静音','Mute')
 button.classList.toggle('blocked',blocked)
}
function auditionToggle(){
 audition=!audition||blocked
 muted=!audition;blocked=false
 if(audition)unlock();else quiet()
 showSound()
}
function mute(){
 muted=blocked?false:!muted;blocked=false
 if(muted)quiet()
 else unlock()
 showSound()
}
function prepareMedia(){
 if(media.length)return
 media=sounds.map(name=>{
 const el=new Audio();el.preload='auto';el.src=name+'.mp3';el.setAttribute('playsinline','');return el
 })
}
function unlock(){
 if(muted)return
 prepareMedia()
 try{
 if(navigator.audioSession&&sessionType===null){
 sessionType=navigator.audioSession.type
 navigator.audioSession.type='playback'
 }
 }catch{}
 if(!audio||audio.state==='closed'){
 try{
 const Context=window.AudioContext||window.webkitAudioContext
 const context=new Context()
 master=context.createGain();master.connect(context.destination);audio=context
 const decoding=sounds.map(async(n,i)=>{
 if(location.protocol==='file:')return
 const response=await fetch(n+'.mp3')
 if(!response.ok)return
 const data=await response.arrayBuffer()
 const buffer=await new Promise((ok,fail)=>context.decodeAudioData(data,ok,fail))
 if(audio===context)buffers[i]=buffer
 })
 openingSound=decoding[0]
 Promise.allSettled(decoding)
 }catch{openingSound=Promise.resolve()}
 }
 if(audio){
 master.gain.value=1
 if(audio.state!=='running')audio.resume().catch(()=>{})
 }
}
function play(i,v){
 if(total()<2||motionLevel<.025||(mode!=='gift'&&!audition)||muted)return
 const token=++attempt
 let src,g
 if(!buffers[i]||audio?.state!=='running'){
 prepareMedia()
 const el=media[i]
 el.loop=i===2;el.volume=v
 try{el.currentTime=0}catch{}
 el.play().then(()=>{if(token===attempt){blocked=false;showSound()}}).catch(()=>{
 if(token===attempt&&(mode==='gift'||audition)&&!muted){blocked=true;showSound()}
 })
 src={media:el,stop:()=>el.pause()}
 }else{
 g=audio.createGain();g.connect(master);g.gain.value=v
 src=audio.createBufferSource();src.buffer=buffers[i];src.loop=i===2;src.connect(g);src.start()
 if(i!==2){g.gain.setTargetAtTime(0,audio.currentTime+.65,.25);src.stop(audio.currentTime+2)}
 if(blocked){blocked=false;showSound()}
 }
 const voice={src,g,base:v}
 voices.push(voice)
 if(g)src.onended=()=>{voices=voices.filter(other=>other!==voice);g.disconnect()}
 return voice
}
function stopVoices(){
 for(const voice of voices){try{voice.src.stop()}catch{}}
 voices=[];media.forEach(el=>el.pause());bed=null;steady=0
}
function quiet(){
 motionLevel=0;stopVoices()
 attempt++;if(master)master.gain.value=0
 bed?.src.stop();bed=null;steady=0;last=-999
 media.forEach(el=>el.pause())
 if(mode!=='gift'&&!audition&&sessionType!==null){
 try{navigator.audioSession.type=sessionType}catch{}
 sessionType=null
 }
}
function hit(v){let now=performance.now();if(v<.09||now-last<290||muted)return;last=now;play(v>1.35?1:0,Math.min(.95,.21+v*.34))}
function sustain(v,dt){
 motionLevel=total()>=2?v:0
 const level=Math.min(1,Math.max(0,(motionLevel-.025)/.5))
 if(master)master.gain.setTargetAtTime(!muted?level:0,audio.currentTime,.075)
 // The HTML media fallback needs its own volume envelope on mobile.
 for(const voice of voices)if(voice.src.media)voice.src.media.volume=voice.base*level
 if(muted||motionLevel<.025){stopVoices();return}
 steady=v>.105?steady+dt:0
 if(!bed&&steady>.65&&!blocked)bed=play(2,.16)
}

const order=[18,10,6,7,12,2,11,0,4,35,3,16,20,5,21,15,29,1,22,8,19,36,13,17,14,9,30,23,28,25,32,24,27,31,26,33,34]
let en=(localStorage.lang||'en')==='en'
document.documentElement.lang=en?'en':'zh'
const t=(zh,eng)=>en?eng:zh
const lang=()=>btn(t('EN','中文'),'toggleLang()','lang')
function toggleLang(){
 en=!en;localStorage.lang=en?'en':'zh';document.documentElement.lang=localStorage.lang
 if(mode==='scene')beach();else if($('.letter'))start();else studio(mode==='gift')
}
const factor=i=>i>=31&&i<=34?.39:[7,8,13,17,5,16,23,25,27,29].includes(i)?.69:[6,11,18,12,21,3].includes(i)?1.12:[24,26,28,30,14].includes(i)?.81:.93
const scatter=[18,32,6,7,12,2,24,10,5,11,28,0,34,4,35,23,3,16,20,8,21,31,15,29,1,22,25,19,36,13,17,14,9,30,27,33,26]
let folded=false,rigVersion=0
const icon=d=>'<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>'
let cueStep=0,secondCue=2
function showCue(){
 $('.cue')?.remove()
 if(cueStep>=2)return
 const index=cueStep===0?0:secondCue
 const shell=document.querySelectorAll('.pick')[index]
 const label=cueStep===0?t('收 集 贝 壳','Collect seashells'):t('再 捡 一 枚','Pick another one')
 const size=Math.min(shell.offsetWidth*1.82,$('.field').clientWidth*.31)
 shell.insertAdjacentHTML('beforeend','<svg class="cue" width="'+size+'" height="'+size+'" viewBox="0 0 160 160" aria-hidden="true"><defs><path id="arc" d="M19 95 A63 63 0 1 1 141 95"/></defs><text fill="currentColor"><textPath href="#arc" startOffset="50%" text-anchor="middle">'+label+'</textPath></text></svg>')
}
function beach(){
 muted=!audition
 reset('scene','<canvas></canvas><section class="field">'+lang()+'</section><aside class="dock"></aside>')
 const field=$('.field'),w=field.clientWidth,h=field.clientHeight
 const rows=w/h>1.46?[3,7,7,6,7,7]:w/h<.85?[3,5,5,5,5,5,5,4]:[3,6,6,5,6,5,6]
 let n=0
 const top=Math.min(160,h*.22)
 const bands=rows.length-1
 rows.forEach((count,row)=>{for(let col=0;col<count;col++){
 const i=n++,id=scatter[i];let x=w*(.03+.94*(col+.5+.13*Math.sin(i*13.2))/count),y=top+(h-top)*.97*(row-.5+.13*Math.cos(i*4))/bands
 let size=Math.min(w*.84/Math.max(...rows),(h-top)*.76/bands)*factor(id)
 if(row===0){x=w*[.32,.58,.81][i];y=top*[.61,.69,.64][i];size=Math.min(top*.55,w*.16)*factor(id)}
 const b=document.createElement('button');b.className='pick';b.ariaLabel=t('捡贝壳','Pick shell')+' '+(i+1)
 b.style.cssText='left:'+x+'px;top:'+y+'px;--a:'+Math.round(Math.sin(i*39-1)*55)+'deg;--w:'+Math.max(30,size)+'px'
 b.innerHTML=pic(id);b.firstChild.style.width=size+'px'
 b.onpointerdown=p=>pick(b,id,p);b.onclick=e=>{if(!e.detail)collect(b,id)}
 b.dataset.x=x;b.dataset.y=y
 field.append(b)
 }})
 const listen=document.createElement('div')
 listen.className='listen';listen.innerHTML=speaker();field.append(listen)
 $('.sound').onclick=auditionToggle;showSound()
 if(audition&&master)master.gain.value=1
 showCue();studio()
 const c=$('canvas'),ctx=c.getContext('2d'),e=epoch;c.width=main.clientWidth;c.height=main.clientHeight
 let dust=[];main.style.setProperty('--sand-x','0px')
 main.onpointermove=p=>{main.style.setProperty('--sand-x',((p.clientX/c.width-.5)*9)+'px')
 if(p.target.closest('.field'))for(let j=0;j<6;j++)dust.push({x:p.clientX+Math.random()*14-7,y:p.clientY+Math.random()*12-6,v:Math.random()*5-2.5,t:1})}
 function frame(){if(epoch!==e)return;ctx.clearRect(0,0,c.width,c.height);dust=dust.slice(-300).filter(d=>d.t>0);for(let d of dust){ctx.fillStyle=d.v>0?'#bb7939':'#fff8dc';ctx.globalAlpha=d.t;ctx.fillRect(d.x+=d.v,d.y+=1-d.t*2,2,2);d.t-=.035;d.v*=.93}requestAnimationFrame(frame)}frame()
}
function burst(x,y,count=38){
 for(let i=0;i<count;i++){
 const s=document.createElement('i');s.className='grain';s.style.left=x+'px';s.style.top=y+'px'
 main.append(s);const dx=(Math.random()-.5)*94,dy=-Math.random()*42
 s.animate([{opacity:1},{transform:'translate('+dx+'px,'+dy+'px)',opacity:.9,offset:.36},{transform:'translate('+dx*1.5+'px,42px)',opacity:0}],{duration:380+Math.random()*330}).onfinish=()=>s.remove()
 }
}
// Move the actual shell. Only a matching pointerup can commit the drop.
let cancelDrag
function dragShell(el,p,drop){
 if(!p.isPrimary||p.button!==0||el.disabled)return
 cancelDrag?.()
 p.stopPropagation()
 const id=p.pointerId,dock=$('.dock'),group=new AbortController()
 const listen=(target,event,handler)=>target.addEventListener(event,handler,{signal:group.signal})
 const inside=q=>{
 const d=dock.getBoundingClientRect()
 return q.clientX>=d.left&&q.clientX<=d.right&&q.clientY>=d.top&&q.clientY<=d.bottom
 }
 let moved=false
 function finish(){
 group.abort()
 cancelDrag=null
 el.classList.remove('dragging')
 el.style.translate=''
 dock.classList.remove('over')
 if(el.hasPointerCapture(id))el.releasePointerCapture(id)
 }
 el.setPointerCapture(id)
 cancelDrag=finish
 listen(el,'pointermove',q=>{
 if(q.pointerId!==id)return
 if(!q.buttons)return finish()
 const dx=q.clientX-p.clientX,dy=q.clientY-p.clientY
 if(Math.hypot(dx,dy)>6)moved=true
 if(!moved)return
 q.stopPropagation()
 el.classList.add('dragging')
 el.style.translate=dx+'px '+dy+'px'
 if(el.classList.contains('pick'))dock.classList.toggle('over',inside(q))
 })
 listen(el,'pointerup',q=>{
 if(q.pointerId!==id)return
 finish()
 if(q.clientX<0||q.clientY<0||q.clientX>=innerWidth||q.clientY>=innerHeight)return
 drop(q,moved||Math.hypot(q.clientX-p.clientX,q.clientY-p.clientY)>8,inside(q))
 })
 for(const event of ['lostpointercapture','pointercancel'])listen(el,event,q=>{if(q.pointerId===id)finish()})
 listen(window,'blur',finish)
 listen(window,'pagehide',finish)
 listen(document,'visibilitychange',finish)
 listen(window,'keydown',e=>{if(e.key==='Escape')finish()})
}
function pick(b,id,p){
 dragShell(b,p,(q,moved,inside)=>{
 if(inside)collect(b,id,q)
 else if(!moved)collect(b,id)
 })
}
function collect(b,id,q){
 if(total()>=30){$('.guide').textContent=t('最多 30 枚','30 shells maximum');return}
 if(!cueStep)secondCue=id===scatter[2]?0:2
 cueStep++;showCue();b.disabled=true;setTimeout(()=>b.disabled=false,950)

 const rect=$('.rig').getBoundingClientRect()
 let j=[1,0,2].sort((a,b)=>lines[a].length-lines[b].length)[0],y
 if(q&&q.clientY>=rect.top&&q.clientY<=rect.bottom){
 j=Math.max(0,Math.min(2,Math.floor(3*(q.clientX-rect.left)/rect.width)))
 y=1000*((q.clientY-rect.top)/rect.height-.065)/(j===1?.86:.76)
 }else{
 const bounds=[0,...levels[j],1000];let at=0
 for(let i=1;i<bounds.length-1;i++)if(bounds[i+1]-bounds[i]>bounds[at+1]-bounds[at])at=i
 y=(bounds[at]+bounds[at+1])/2
 }
 const k=levels[j].filter(v=>v<y).length
 lines[j].splice(k,0,id);levels[j].splice(k,0,Math.round(Math.max(100,Math.min(980,y))));spaceRow(j)
 studio(false,{[j+'-'+k]:0})
 const el=document.querySelectorAll('.hung')[lines.slice(0,j).flat().length+k],r=el.getBoundingClientRect()
 burst(q?.clientX??r.left+r.width/2,q?.clientY??r.top+r.height/2)
}

let signature='',levels=[[],[],[]]
function defaults(arr){
 const count=Math.max(2,...arr.map(a=>a.length))
 return arr.map(a=>a.map((_,k)=>Math.round(1000*(k+.91)/count)))
}
function clearChime(){
 lines=[[],[],[]];levels=[[],[],[]];studio()
}
function moveShell(j,k,to,y){
 const id=lines[j].splice(k,1)[0]
 levels[j].splice(k,1)
 const row=levels[to],at=row.filter(v=>v<y).length
 row.splice(at,0,Math.max(35,Math.min(1000,Math.round(y))))
 lines[to].splice(at,0,id)
 // Keep a small gap when dropping directly on another shell.
 spaceRow(to);studio()
}
function spaceRow(to){
 const row=levels[to],count=Math.max(2,...lines.map(a=>a.length))
 const radii=lines[to].map(i=>Math.min(.56,factor(i)/2)*970/count)
 const scale=Math.min(1,980/(2*radii.reduce((a,b)=>a+b,0)))
 const gap=n=>Math.round((radii[n]+radii[n-1])*scale)
 for(let n=1;n<row.length;n++)row[n]=Math.max(row[n],row[n-1]+gap(n))
 row[row.length-1]=Math.min(1000,row.at(-1))
 for(let n=row.length-2;n>=0;n--)row[n]=Math.min(row[n],row[n+1]-gap(n+1))
}
function spreadBeach(dock){
 const field=$('.field')
 if(field.classList.contains('spread')===folded)return
 const mini=dock.getBoundingClientRect()
 const w=field.clientWidth,h=field.clientHeight
 const portrait=matchMedia('(max-width:760px) and (orientation:portrait)').matches
 const fullW=main.clientWidth,fullH=main.clientHeight
 field.querySelectorAll('.pick').forEach(b=>{
 const x=Number(b.dataset.x),y=Number(b.dataset.y)
 let left=x,top=y
 if(folded){
 if(portrait){
 top=y*fullH/h
 if(y<=Math.min(160,h*.22)||top<mini.bottom+b.offsetHeight*.6)left=x*(mini.left-10)/w
 }else{
 const free=y<mini.bottom+b.offsetHeight*.6?mini.left-8:fullW
 left=x*free/w
 }
 }
 b.style.left=left+'px';b.style.top=top+'px'
 })
 field.classList.toggle('spread',folded)
}
function toggleDock(){
 folded=!folded;studio()
 const dock=$('.dock')
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
 dock.animate([{transform:'scale(.88)',opacity:.72},{transform:'scale(1)',opacity:1}],{duration:320,easing:'ease-out'})
}
function studio(gift=false,seq={},reveal=false){
 quiet()
 cancelDrag?.()
 const frameHTML='<div class="rig">'+pic(wood).replace('<img','<img class="wood"')+'<svg></svg></div>'
 if(gift){
 reset('gift','<header><span></span>'+lang()+speaker()+'</header>'+frameHTML+'<div class="tools"><div class="message"></div><div class="hint">'+t('轻拨细绳，听听海风','Brush the strings to hear the sea.')+'</div>'+btn(t('制作自己的贝壳风铃','Make your own seashell wind chime'),'fresh()','own')+'</div>')
 }else{
 const dock=$('.dock')
 dock.classList.toggle('folded',folded)
 dock.innerHTML='<div class="bar"><span>'+t('我的风铃','Your chime')+'</span><output aria-live="polite">'+total()+'</output>'+btn(icon('M6 9l6 6 6-6'),'toggleDock()','fold')+'</div>'+frameHTML+
 '<div class="controls"><div class="choices">'+[39,40].map(i=>btn(pic(i),'wood='+i+';studio()',wood===i?'active':'')).join('')+'</div><div class="commands">'+btn(icon('M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7'),'clearChime()','clear')+'<span class="guide">'+(total()?t('拖动调整，拖出取下','Drag to move or pull out'):t('拖入贝壳，串成风铃','Drag shells here to make a chime'))+'</span>'+btn(icon('M21 3L3 10l8 3 3 8 7-18ZM11 13L21 3'),'writeNote()','share')+'</div></div>'
 for(const [s,label] of [['.fold',folded?t('展开','Expand'):t('收起','Collapse')],['.clear',t('全部删掉','Clear all')],['.share',t('分享','Share')],['.choices button:first-child',t('棕木','Brown wood')],['.choices button:last-child',t('白木','White wood')]]){
 const el=$(s);el.ariaLabel=el.title=label
 }
 $('.clear').disabled=$('.share').disabled=!total()
 }
 const version=++rigVersion
 if(!gift){
 spreadBeach($('.dock'))
 if(folded) $('.rig').inert=true
 }
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 const arrivals=reveal?levels.flatMap((row,j)=>row.map((v,k)=>({v,key:j+'-'+k}))).sort((a,b)=>a.v-b.v):[]

 if(gift)$('.message').textContent=note
 if(gift){showSound();if(audio)master.gain.value=muted?0:1}
 const rig=$('.rig'),svg=$('.rig svg'),e=epoch,w=rig.clientWidth,h=rig.clientHeight,N=30
 const max=Math.max(2,...lines.map(a=>a.length)),size=Math.min(w*.21,h*.74/max)
 const ropes=lines.map((a,j)=>{
 const x=w*[.23,.5,.77][j],len=h*(j===1?.86:.76),path=document.createElementNS('http://www.w3.org/2000/svg','path')
 path.setAttribute('stroke',gift?'#725035':'#ffedc9');path.setAttribute('stroke-width','1.45');path.setAttribute('fill','none');svg.append(path)
 const items=a.map((id,k)=>{
 let el=document.createElement('button');el.className='hung';el.innerHTML=pic(id);el.ariaLabel=gift?t('拨动','Pluck'):t('调整贝壳','Edit shell')
 let radius=size*factor(id)*.5
 el.style.setProperty('--size',Math.max(26,2*radius)+'px');el.firstChild.style.width=2*radius+'px';el.firstChild.style.margin='auto'
 rig.append(el)
 const delay=seq[j+'-'+k]
 if(delay!==undefined)el.firstChild.animate([{transform:'scale(0)'},{transform:'scale(1.13)',offset:.78},{transform:'scale(1)'}],{duration:360,delay:delay*135,fill:'backwards',easing:'ease-out'})
 if(reveal&&!reduced){
 const start=arrivals.findIndex(a=>a.key===j+'-'+k)*Math.min(145,1650/arrivals.length)
 el.firstChild.animate([
 {transform:'translateY(-16px) scale(.05) rotate(-9deg)',opacity:0},
 {transform:'translateY(3px) scale(1.14) rotate(3deg)',opacity:1,offset:.62},
 {transform:'scale(.96)',offset:.84},{transform:'scale(1)'}],
 {duration:470,delay:start,fill:'backwards',easing:'ease-out'})
 setTimeout(()=>{
 if(epoch!==e||version!==rigVersion)return
 const r=el.getBoundingClientRect()
 burst(r.left+r.width/2,r.top+r.height*.62,Math.max(12,Math.min(30,Math.floor(220/arrivals.length))))
 },start+135)
 }
 const level=levels[j][k]/1000,index=Math.max(1,Math.round(N*level))
 if(!gift){
 el.onpointerdown=p=>dragShell(el,p,(q,moved,inside)=>{
 if(!moved){if(audition){unlock();pluck(ropes[j],index,.82)}return}
 if(!inside){lines[j].splice(k,1);levels[j].splice(k,1);studio();return}
 const b=rig.getBoundingClientRect(),to=Math.max(0,Math.min(2,Math.floor((q.clientX-b.left)*3/w)))
 moveShell(j,k,to,(q.clientY-b.top-h*.065)*1000/ropes[to].len)
 })
 el.onkeydown=p=>{
 const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-40],ArrowDown:[0,40]}[p.key]
 if(!dir)return
 p.preventDefault();moveShell(j,k,Math.max(0,Math.min(2,j+dir[0])),levels[j][k]+dir[1])
 }
 }
 return {el,index,radius,level}
 })
 return {x,len,items,path,u:new Float64Array(N+1),v:new Float64Array(N+1)}
 })
 let prev,active=false
 if(reveal&&!reduced){
 active=true
 for(const r of ropes){
 r.last=performance.now()
 for(let i=1;i<=N;i++)r.v[i]=w*.32*Math.sin(i/N*Math.PI)
 }
 }
 function pluck(r,n,strength){
 r.last=performance.now()
 if((gift||audition)&&!muted){active=true;motionLevel=Math.max(motionLevel,Math.abs(strength));hit(Math.abs(strength))}
 for(let i=1;i<=N;i++)r.v[i]+=w*2.35*strength*Math.exp(-((i-n)**2)/7)
 }
 function flick(p,tap){

 if((gift||audition)&&tap)unlock()
 let b=rig.getBoundingClientRect(),x=p.clientX-b.left,y=p.clientY-b.top-h*.065
 let dx=prev?x-prev.x:0,dt=prev?Math.max(8,p.timeStamp-prev.t):16
 let old=prev;prev={x,y,t:p.timeStamp}
 if(y<0||(!tap&&(!old||Math.abs(dx)<.5)))return
 for(let r of ropes){
 let n=Math.max(1,Math.min(N,Math.round(y*N/r.len))),cx=r.x+r.u[n]
 if(y>r.len+18||Math.abs(x-cx)>(tap?Math.max(30,size*.6):15)&&!(old&&(old.x-cx)*(x-cx)<=0))continue
 if(!tap&&p.timeStamp-(r.last??-500)<220)continue
 r.last=p.timeStamp;pluck(r,n,tap?.82:Math.sign(dx)*Math.min(3,Math.max(.3,Math.abs(dx/dt)*1.7)))
 }
 }
 rig.onpointerup=p=>{
 if(muted||p.pointerType==='mouse')return
 if(blocked||audio?.state!=='running'){
 unlock()

 }
 }
 rig.onpointerdown=p=>flick(p,true);rig.onpointermove=p=>flick(p,false);rig.onpointerleave=()=>prev=null
 let then=performance.now()
 function frame(now){
 if(epoch!==e||version!==rigVersion)return
 const dt=Math.min(.04,(now-then)/1000);then=now
 let energy=0
 for(let r of ropes){
 const {u,v,x,len}=r
 // Discrete tension wave with a fixed top and free lower end.
 for(let pass=0;pass<6;pass++){
 for(let i=1;i<=N;i++)v[i]+=dt/6*(3100*(u[i-1]+u[Math.min(i+1,N)]-2*u[i])-2.9*u[i]-6.8*v[i])
 for(let i=1;i<=N;i++){u[i]+=v[i]*dt/6;if(Math.abs(u[i])>w*.28){u[i]=Math.sign(u[i])*w*.28;v[i]*=-.25}}
 }
 if(now-Math.max(r.last??0,r.contact??0)>1550){v.fill(0);u.fill(0)}
 let path='M'+x+' '+h*.065
 for(let i=1;i<=N;i++){
 path+='L'+(x+u[i])+' '+(h*.065+len*i/N)
 energy=Math.max(energy,Math.abs(v[i])/w,Math.abs(u[i])*4/w)
 }
 r.path.setAttribute('d',path)
 for(let o of r.items){
 let i=o.index;o.x=x+u[i];o.y=h*.065+len*o.level
 o.el.style.left=o.x+'px';o.el.style.top=o.y+'px';o.el.style.transform='translate(-50%,-50%) rotate('+(-Math.atan2(u[i]-u[i-1],len/N)*.56)+'rad)'
 }
 }
 for(let j=1;j<3;j++){
 let a=ropes[j-1],b=ropes[j]
 for(let o of a.items)for(let z of b.items){
 const dy=o.y-z.y,R=(o.radius+z.radius)*.92
 if(Math.abs(dy)>=R)continue
 const overlap=Math.sqrt(R*R-dy*dy)-(z.x-o.x)
 if(overlap<=0)continue
 const speed=a.v[o.index]-b.v[z.index]
 const share=z.radius**2/(o.radius**2+z.radius**2)
 const impulse=1.64*Math.max(0,speed)
 for(let offset=-3;offset<=3;offset++){
 const f=Math.exp(-offset*offset/4),i=o.index+offset,k=z.index+offset
 if(i>0&&i<=N){a.u[i]-=overlap*f*share;a.v[i]-=impulse*f*share}
 if(k>0&&k<=N){b.u[k]+=overlap*f*(1-share);b.v[k]+=impulse*f*(1-share)}
 }
 a.contact=b.contact=now
 if((gift||audition)&&active&&speed>0)hit(speed*3/w)
 }
 }
 if((gift||audition)&&active)sustain(energy*2,dt)
 if(gift||!folded)requestAnimationFrame(frame)
 }frame(then)
}
