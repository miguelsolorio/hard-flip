// The booth is scaled to a six-inch skater. The audio analyser and the
// silent metronome both feed the same phase, in beats, into this set.
const {PI, abs, cos, sin, hypot, max, min, exp} = Math
const aqua=0x3afdd3, pink=0xff2874, citron=0xe5ff42, black=0x131321, steel=0xa2a4ae
const sides=[-1,1]
const beat = ride => ride.beat ?? ride.clock*1.88
const offset = phase => 7.25*sin(phase*PI/8 - 1.56)

export function studioLines(k) {
  const {spot, box, rod, rect, panel, poly, metal, light, addRail, registerHeight, sign, ride, wall, chevron}=k
  ride.discs=[]
  ride.faders=[]
  ride.woofers=[]
  ride.wires=[]
  ride.clock=0
  function vinyl(x,z) {
    const label=x===0 ? aqua:pink
    const point={x,z,label}
    ride.discs.push(point)
    // A chamfered turntable platter, with an LP on top.
    rod([x,0,z],[x,.41,z],17.35,steel,metal,96,16.37)
    rod([x,.41,z],[x,.49,z],16.37,label,light,96,16.13)
    registerHeight(x,z,34.7,34.7,0,(u,v)=>min(.49,max(0,(17.35-hypot(u,v))*.405)))
    for(let i=0;i<132;i++){
      const a=i*PI/66
      rod([x+16.58*cos(a),.32,z+16.58*sin(a)],[x+17.12*cos(a),.11,z+17.12*sin(a)],.063,i%4 ? black:label,light)
    }
    const base=x+13, corner=x+10.6, tip=x+4
    const arm=[[base,1.49,z+13],[corner,1.38,z-.7],[tip,1.22,z-5]]
    const railStart=k.rails.length
    const armGroup=k.group(()=>{
      for(let i=1;i<3;i++){
      const a=arm[i-1],b=arm[i]
      addRail(a,b)
      rod([a[0],a[1]-.2,a[2]],[b[0],b[1]-.2,b[2]],.17,steel,metal,12)
    }
    box(tip,.92,z-5,1.44,.46,1.6,black)
    box(tip,.68,z-5,1.03,.21,.93,label,light)
    })
    point.armGroup=armGroup
    point.rails=k.rails.slice(railStart)
    const initial=point.rails.map(r=>[r.x1,r.x2])
    point.head={x:tip,z:z-5,w:1.44,d:1.6,h:1.15}
    point.move=dx=>{
      armGroup.position.x=dx
      point.head.x=tip+dx
      point.rails.forEach((rail,i)=>{
        rail.x1=initial[i][0]+dx
        rail.x2=initial[i][1]+dx
      })
    }
    rod([base,0,z+13],[base,1.05,z+13],1.17,black,metal,24)
    rod([base,1.05,z+13],[base,1.13,z+13],1.23,label,light,24)
    rod([base,1.13,z+13],[base,1.15,z+13],1.23,steel,metal,24,0)
    registerHeight(base,z+13,2.45,2.45,0,(u,v)=>hypot(u,v)<1.2 ? 1.15:0)
    k.solids.push(point.head)
    registerHeight(tip,z-5,2.87,1.6,0,u=>abs(u-armGroup.position.x)<.72?1.15:0)
    for(let i=0;i<4;i++) chevron(base,.022,z+15.4+i*1.36,label)
    return spot('vinyl',x,z,0,.3)
  }
  function fader(x,z) {
    ride.faders.push({x,z})
    rect(x,.012,z,34,9,0x080911)
    for (let j=-18;j<=18;j++) {
      const u=x+j*.78
      rect(u,.018,z+3,.093,j%3?.64:1.34,aqua,light)
      rect(u,.018,z-3,.093,j%3?.64:1.34,pink,light)
    }
    rect(x,.019,z,29,.47,steel,metal)
    const title=sign('CROSSFADE','#171525','#55fdeb',7)
    rect(x,.022,z+8,12,1.85,0xffffff,title)
    registerHeight(x,z,24,6,0,(u,v)=>abs(u-offset(beat(ride)))<3.8 ? 1.8*(.5-v/6) : 0)
    return spot('fader',x,z,0,-10)
  }
  function woofer(x,z) {
    ride.woofers.push({x,z})
    rod([x,0,z],[x,.46,z],13,0x222536,metal,72,12.1)
    rod([x,.46,z],[x,.459,z],12.1,black,metal,72,0)
    for(let i=0;i<64;i++) {
      const a=PI*i/32,b=a+PI/32
      const p=t=>[x+cos(t)*11.76,.47,z+sin(t)*11.76]
      rod(p(a),p(b),.15,i%4 ? pink:aqua,light)
    }
    registerHeight(x,z,26,26,0,(u,v)=>{
      const r=hypot(u,v)
      return min(.46,max(0,(13-r)*.51)) + max(0,1-r/10)*(.45+1.25*exp(-6*(beat(ride)%1)))
    })
    return spot('woofer',x,z,0,-4)
  }
  function cable(x,z) {
    const P=t=>[x+7.8*sin(2*PI*t),.61+1.23*sin(PI*t)**4,z+15-32*t]
    ride.wires.push(P)
    for(let j=0;j<52;j++){
      const a=P(j/52),b=P((j+1)/52)
      addRail(a,b)
      rod([a[0],a[1]-.27,a[2]],[b[0],b[1]-.27,b[2]],.25,black,metal,9)
      if(j%4===0) rod([a[0],0,a[2]],a,.082,steel,metal)
    }
    for (const t of [0,1]) {
      const [u,y,v]=P(t)
      rod([u,y-.29,v],[u,y-.29,v+(t?-2:2)],.29,citron,metal,12)
      rod([u,y-.29,v],[u,y-.29,v+(t?-3:3)],.138,steel,metal,12)
    }
    return spot('cable',x,z,0,-1)
  }
  return { vinyl, fader, woofer, cable }
}

export function studio(k) {
  const { scene, ride, box, panel, rod, rect, group, metal, light, sign, animated, canvas, unlit, lit, floorArt, surface, surround, glow }=k
  scene.fog.color.setHex(0x392459)
  scene.fog.density=.009
  const panelArt=floorArt((g,w,h)=>{
    g.fillStyle='#37384a'
    g.fillRect(0,0,w,h)
    g.strokeStyle='#171c29'
    g.lineWidth=9
    g.strokeRect(0,0,w,h)
    for(const x of [32,w-32]) for(const y of [32,h-32]){
      g.fillStyle='#161524'
      g.beginPath();g.arc(x,y,12,0,2*PI);g.fill()
      g.fillStyle='#757281';g.fillRect(x-9,y-1,18,3)
    }
    for(let j=0;j<25;j++){
      g.fillStyle='#9aa3c1'
      g.fillRect(j*37+66,60,4,j%4===0?42:15)
      g.fillStyle='#212638'
      g.fillRect(j*37+66,863,14,97)
    }
  })
  surface(0,0,252,306,panelArt,13)
  surround(black,aqua)
  const discArt=(label,i)=>lit(canvas(1536,1536,(g,w,h)=>{
    const r=w/2
    g.translate(r,r)
    g.fillStyle='#060714';g.fillRect(-r,-r,w,h)
    for (let j=4;j<r;j+=3){
      g.strokeStyle=j%22===1?'#050513':j%9===1?'#505067':'#21263d'
      g.beginPath();g.arc(0,0,j,0,PI*2);g.stroke()
    }
    for (const a of [0,PI]){
      for (let j=0;j<120;j++) {
        g.fillStyle='rgba(155,181,255,'+(.29*(1-j/120)**2)+')'
        g.beginPath();g.moveTo(0,0);g.arc(0,0,r,a+.4+j*.005,a+.405+j*.005);g.fill()
      }
    }
    g.fillStyle=i?'#ff375d':'#24f0cc';g.beginPath();g.arc(0,0,260,0,PI*2);g.fill()
    g.textAlign='center';g.fillStyle='#151220';g.font='italic 84px Anton, Impact, sans-serif'
    g.fillText('DEAD AIR',0,-63)
    g.font='56px Anton, Impact, sans-serif';g.fillText(i?'SIDE B':'SIDE A',0,112)
    g.font='28px sans-serif';g.fillText('HF  •  88.0 FM',0,158)
    for (const x of [-111,111]) g.fillRect(x-66,-8,132,10)
    g.beginPath();g.arc(0,0,20,0,PI*2);g.fill()
    g.fillStyle='#fcefcf';g.fillRect(-9,-r,18,r-274)
  }))
  ride.discs.forEach(({x,z,label},i)=>{
    const mat = discArt(label,Number(x!==0))
    const turntable=group(()=>{
      const P=a=>[16.13*cos(a),.492,16.13*sin(a)]
      const uv=([u,y,v])=>[u/32.26+.5,.5-v/32.26]
      for(let j=0;j<96;j++){
        const pts=[[0,.492,0],P(2*PI*(j+1)/96),P(2*PI*j/96)]
        k.poly(pts,0xffffff,mat,pts.map(uv))
      }
    },part=>{part.rotation.y=beat(ride)*.32})
    turntable.position.set(x,0,z)
  })
  for (const {x,z} of ride.faders) {
    const slider=group(()=>{
      k.poly([[-3.8,.03,3],[3.8,.03,3],[3.8,1.8,-3],[-3.8,1.8,-3]],steel,metal)
      for(const s of sides) k.poly([[s*3.8,0,3],[s*3.8,0,-3],[s*3.8,1.8,-3]],pink,light)
      panel(0,.9,-3,7.6,1.8,0,black)
      box(0,1.81,-3,7.6,.05,.13,aqua,light)
      for(let j=0;j<6;j++) box(0,.07+j*.291,3-j,6.9,.09,.14,j===3?pink:black,j===3?light:metal)
    },p=>{p.position.x=x+offset(beat(ride))})
    slider.position.set(x+offset(0),0,z)
  }
  for(const {x,z} of ride.woofers) {
    const cone=group(()=>{
      rod([0,0,0],[0,1,0],10,black,metal,64,0)
      for(let i=1;i<9;i++){
        const r=i*1.12, y=1-r/10
        rod([0,y,0],[0,y+.024,0],r,i===4?aqua:0x545971,i===4?light:metal,64,r-.2)
      }
    },p=>{p.scale.y=.45+1.25*exp(-6*(beat(ride)%1))})
    cone.position.set(x,.47,z)
  }
  for(const P of ride.wires) {
    for(let i=0;i<6;i++){
      group(()=>{
        rod([0,-.2,0],[0,.2,0],.22,citron,light,8)
        panel(0,0,0,2.8,2.8,0,citron,glow)
      },part=>{part.position.set(...P(((beat(ride)+i)%6)/6))})
    }
  }
  const billboard=sign('DEAD AIR    /    88.0 FM','#180f2b','#54ffdd',6)
  // The booth display sits overhead. Leave a full-height passage beneath it.
  for(const s of sides) {
    const x=19.9*s
    k.wall(x,-28,.78,15,.8,black)
    box(x,11,-28,.88,7,.87,pink,light)
  }
  box(0,11.7,-28,40,9.2,.83,black)
  panel(0,13.34,-27.55,29,5.1,0,0xffffff,billboard)
  for(let i=-18;i<=18;i++) {
    const bar=group(()=>{
      box(0,.5,0,.72,1,.16,i%4?pink:aqua,light)
    },p=>{p.scale.y=.36+2.62*abs(sin(.41*i+beat(ride)*.8))**2})
    bar.position.set(i,7.54,-27.45)
  }
  const speaker = unlit(canvas(512,512,(g,w,h)=>{
    const grad=g.createRadialGradient(256,256,0,256,256,256)
    for (const [n,c] of [[0,'#222234'],[.32,'#0f101d'],[.34,'#42ebef'],[.36,'#121125'],[.72,'#47477b'],[.8,'#151528'],[.89,'#17152b'],[.9,'#ea2a71'],[.94,'#121326']]) grad.addColorStop(n,c)
    g.fillStyle=grad;g.fillRect(0,0,w,h)
  }))
  for(const s of sides) for(let i=-3;i<=3;i++) {
    const x=i*35, z=166*s
    box(x,21,z,33,42,12,black)
    panel(x,18,z-s*6.05,31,31,0,0xffffff,speaker)
    for(let j=-4;j<=4;j++) box(x+j*3.2,37,z-6.08*s,2.67,1,.18,j<2 ? aqua:pink,light)
  }
  // Acoustic foam, recording lights and a truss ceiling enclose the full
  // miniature booth. The overhead map camera remains under the ceiling.
  scene.fog.color.setHex(0x241536)
  scene.fog.density=.0068
  const foam=lit(canvas(512,512,(g,w,h)=>{
    for(let j=0;j<16;j++) for(let i=0;i<16;i++){
      const a=32*i,b=32*j
      const v=g.createLinearGradient(a,b,a+(j%2?32:0),b+(j%2?0:32))
      v.addColorStop(0,'#080817')
      v.addColorStop(.57,'#343147')
      v.addColorStop(1,'#131021')
      g.fillStyle=v
      g.fillRect(a,b,32,32)
    }
  },true))
  const uv=[[0,0],[11,0],[11,2],[0,2]]
  rect(0,63,0,296,366,0x130f25,light)
  for(const side of sides) {
    panel(side*144,30,0,364,67,PI/2,0xffffff,foam,uv)
    panel(0,30,side*180,291,67,0,0xffffff,foam,uv)
    for(let i=-4;i<=4;i++) {
      const z=i*36
      box(side*136,21,z,9,42,34,black)
      panel(side*131.36,18,z,31,31,PI/2,0xffffff,speaker)
      box(side*131.2,37,z,.24,.38,30,i%2?aqua:pink,light)
    }
    for(let j=0;j<4;j++) {
      box(side*139,44+j*3,0,.3,.28,350,j%2?pink:aqua,light)
      box(0,44+j*3,side*173,278,.28,.3,j%2?pink:aqua,light)
    }
  }
  for(let i=-5;i<=5;i++) {
    const z=i*32
    for(const a of [55,59]) box(0,a,z,282,.61,.59,black)
    for(let j=-14;j<14;j++){
      rod([j*10,55,z],[j*10+5,59,z],.24,black,metal)
      rod([j*10+5,59,z],[j*10+10,55,z],.24,black,metal)
      box(j*10+5,54.6,z,7.5,.45,.74,i%2?pink:aqua,light)
    }
  }
  const onAir=sign('●   RECORDING','#bd1044','#fff5de',6)
  panel(0,46,-150,75,12.5,0,0xffffff,onAir)
  let cooldown=0
  ride.getFrame=()=>[ride.clock,ride.beat,...ride.discs.map(d=>d.armGroup.position.x)]
  ride.setFrame=frame=>{
    ride.clock=frame[0]
    ride.beat=frame[1]
    ride.discs.forEach((d,i)=>d.move(frame[i+2]))
  }
  ride.act=(s,dt,{add,jump})=>{
    ride.clock=s.time
    const phase=beat(ride)
    for (const disc of ride.discs) {
      if (s.mode==='grind' && disc.rails.some(r=>s.grindRails.has(r))) continue
      const dx=disc.armGroup.position.x
      disc.move(dx+(.65*sin(phase*.73)-dx)*min(1,6*dt))
    }
    cooldown-=dt
    if (s.mode!=='ride' && s.mode!=='manual') return
    for(const disc of ride.discs){
      const x=s.x-disc.x,z=s.z-disc.z
      if(hypot(x,z)<16.08) {
        const a=.32*1.88*dt
        s.x+=z*a
        s.z-=x*a
        s.yaw-=a*.24
      }
    }
    if (cooldown>0) return
    for(const p of ride.woofers) {
      if(hypot(s.x-p.x,s.z-p.z)<7.5 && phase%1<.23){
        jump(13.7,false)
        add('Bass Drop',350)
        cooldown=1.5
      }
    }
    for(const p of ride.faders) {
      if(abs(s.x-p.x-offset(phase))<3.8 && abs(s.z-p.z+2.74)<.21 && cos(s.yaw)>.4) {
        jump(10.2,false)
        add('Crossfade',650)
        cooldown=1
      }
    }
  }
}
