// Um único canvas leve. O relógio para quando a última faísca some.
export function rastro(){
  const layer=document.createElement('canvas')
  layer.setAttribute('aria-hidden','true')
  layer.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:100;pointer-events:none;display:none'
  document.body.append(layer)
  const ctx=layer.getContext('2d'), sparks=[]
  if(!ctx)return
  const dot=document.createElement('canvas')
  dot.width=dot.height=128
  const ink=dot.getContext('2d'), gradient=ink.createRadialGradient(64,64,0,64,64,64)
  gradient.addColorStop(0,'#ffd9c8')
  gradient.addColorStop(.14,'#ff6a4a89')
  gradient.addColorStop(.48,'#d9281f34')
  gradient.addColorStop(1,'#ba101000')
  ink.fillStyle=gradient
  ink.fillRect(0,0,128,128)
  const toque=matchMedia('(pointer: coarse)').matches
  const resize=()=>{layer.width=innerWidth;layer.height=innerHeight;ctx.globalCompositeOperation='lighter'}
  resize();addEventListener('resize',resize)
  let busy=false,last=0
  function paint(now){
    ctx.clearRect(0,0,layer.width,layer.height)
    for(let i=sparks.length-1;i>=0;i--){
      const p=sparks[i],age=Math.max(0,(now-p.t)/p.life)
      if(age>=1){sparks.splice(i,1);continue}
      const a=p.angle+age*2.4,r=p.speed*age,size=p.size*(1-age*.64)
      ctx.globalAlpha=p.alpha*(1-age)**2
      ctx.drawImage(dot,p.x+r*Math.cos(a)-size/2,p.y+r*Math.sin(a)-size/2-26*age,size,size)
    }
    busy=!!sparks.length
    if(busy)requestAnimationFrame(paint)
    else layer.style.display='none' // parada, a camada não custa nada à placa
  }
  function emit(x,y,burst=false){
    const t=performance.now()
    if(document.documentElement.classList.contains('abrindo')||(!burst&&t-last<15))return
    last=t
    sparks.push({x,y,t,angle:0,speed:0,life:burst?540:320,size:burst?228:100,alpha:burst?.54:.15})
    for(let i=0;i<(burst?(toque?14:35):4);i++)sparks.push({x,y,t,angle:Math.random()*6.28,speed:(burst?150:54)*Math.random(),life:340+Math.random()*410,size:4+Math.random()*11,alpha:.8})
    if(sparks.length>210)sparks.splice(0,sparks.length-210)
    if(!busy){busy=true;layer.style.display='block';requestAnimationFrame(paint)}
  }
  // com o dedo, arrastar é rolar a página: nada pode disputar a placa com a rolagem
  if(toque)addEventListener('click',e=>{if(e.detail)emit(e.clientX,e.clientY,true)},{passive:true})
  else{
    addEventListener('pointermove',e=>emit(e.clientX,e.clientY),{passive:true})
    addEventListener('pointerdown',e=>emit(e.clientX,e.clientY,true),{passive:true})
  }
  addEventListener('focusin',e=>{
    if(!e.target.matches(':focus-visible'))return
    const box=e.target.getBoundingClientRect()
    emit(box.left+box.width/2,box.top+box.height/2,true)
  })
}
