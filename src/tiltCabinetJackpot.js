// A second set of lamps behind the glass. Draw the lettering, the
// captain's wink and both comet bursts together in one transparent pass.
import * as T from 'three'
import { jackpotPrint } from './tiltCabinetArt.js'

export function jackpotLights({scene,canvas,unlit,ride,animated}) {
  const map=canvas(1536,384,jackpotPrint)
  const material=unlit(map,{
    side:T.FrontSide, vertexColors:true, transparent:true, depthWrite:false, fog:false,
    // Keep the two prints coincident, including in an oblique photo.
    polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-2,
  })
  const geo=new T.BufferGeometry()
  // Title, wink, two edge glints, two sets of 12 comets and a highlight.
  const limit=29
  function attribute(name,n) {
    const attr=new T.BufferAttribute(new Float32Array(limit*4*n),n)
    attr.setUsage(T.DynamicDrawUsage)
    geo.setAttribute(name,attr)
    return attr
  }
  const pos=attribute('position',3), uv=attribute('uv',2), tint=attribute('color',4)
  for(let i=0;i<pos.count;i++) pos.setXYZ(i,0,36.5,-171.9)
  const index=[]
  for(let i=0;i<4*limit;i+=4) index.push(i,i+2,i+1,i,i+3,i+2)
  geo.setIndex(index)
  // The whole light show stays inside the backglass on the north wall.
  geo.boundingSphere=new T.Sphere(new T.Vector3(0,36.5,-171.9),117)
  const show=new T.Mesh(geo,material)
  show.name='Jackpot • backglass'
  // Submit one zero-area triangle with the opening frame. A zero-count
  // draw still stalls the first jump on drivers that compile lazily.
  const warmup=3
  geo.setDrawRange(0,warmup)
  show.frustumCulled=false
  show.onAfterRender=()=>{
    show.frustumCulled=true
    show.onAfterRender=T.Mesh.prototype.onAfterRender
    if(geo.drawRange.count===warmup) show.visible=false
  }
  scene.add(show)

  // One local unit is one pixel on the original 3072 × 768 print.
  let count=0
  function cutout(x,y,w,h,angle,u,v,du,dv,a=1) {
    const c=Math.cos(angle), s=Math.sin(angle)
    for(let i=0;i<4;i++){
      const col=i===1||i===2?1:0, row=i>1?1:0
      const dx=(col-.5)*w, dy=(row-.5)*h
      pos.setXYZ(count,(x+dx*c-dy*s-1536)*226/3072,62.5-(y+dy*c+dx*s)*52/768,-171.9)
      uv.setXY(count,(u+du*col)/1536,1-(v+dv*row)/384)
      tint.setXYZW(count,1,1,1,a)
      count++
    }
  }
  function print(x,y,w,h) {
    cutout(x,y,w,h,0,(x-w/2)/2,(y-h/2)/2,w/2,h/2)
  }
  const glint=(x,y,w,a)=>cutout(x,y,w,w,0,497,258,126,126,a)
  const smooth=t=>T.MathUtils.smoothstep(t,0,1)
  animated.push(()=>{
    const age=ride.bankAge()
    if(ride.lights!==7 || age<0 || age>=1.85) {
      if(geo.drawRange.count!==warmup) show.visible=false
      return
    }
    show.visible=true
    count=0
    const open=smooth(age/.32)*smooth((1.85-age)/.36)
    print(1536,235,1744,470)
    if(age>.09 && age<.78) print(485,331,324,208)
    for(const sign of [-1,1]){
      // Flashes on the two leading edges of the illuminated marquee.
      if(open<1) glint(1536+sign*(96+722*open),339-187*open,231,Math.sin(open*Math.PI))
      const x=1536+sign*1144
      for(let i=0;i<12;i++){
        const t=(age-.06-(i%3)*.055-(sign>0?.08:0))/1.22
        if(t<=0 || t>=1) continue
        const radius=211+103*(1-(1-t)**3)
        const a=i*Math.PI/6+.21+.37*t
        const u=x+radius*Math.cos(a), v=347+.82*radius*Math.sin(a)+84*t*t
        const size=(i%3===0?136:96)*Math.sin(Math.PI*t)**.53
        if(i%3===2) glint(u,v,size*1.22,.96)
        else {
          const star=i%3===0 ? 0 : sign>0 ? 2 : 1
          cutout(u,v,size,size*.82,a+Math.PI,12+158*star,257,147,123)
        }
      }
    }
    // A travelling highlight picks out the top bevels.
    const phase=(age-.2)/1.15
    if(phase>0 && phase<1) glint(854+1369*phase,136-46*phase,172,Math.sin(phase*Math.PI))
    pos.needsUpdate=uv.needsUpdate=tint.needsUpdate=true
    geo.setDrawRange(0,count*1.5)
  })
}
