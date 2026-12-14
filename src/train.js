// Everything is measured relative to the player's train. The desert goes by
// at 100 mph. The transfer car oscillates in this frame and carries a rider.
const { PI, abs, sin, cos, max, min } = Math
const rust=0xb94727, ink=0x202831, white=0xf5edcf, yellow=0xffb524, green=0x11776a
const sides=[-1,1]
const speed = 44.704
const distance = t => 22*cos(.57*t + .89)
const ready = z => abs(z)<10
const deckY=3.6, deckX=13.5, half=5

export function freightLines(k) {
  const { box, rect, panel, rod, wall, spot, chevron, sign, metal, light, road, addRail, registerHeight }=k
  function convoy(x,z) {
    const feature=spot('convoy',x,z,0,-10)
    feature.spawn={x:-3.6,z:10.4,yaw:.66}
    road(x,10,[[29,0],[22,deckY],[-22,deckY],[-29,0]],0xd5aa7f,metal)
    for (const s of sides) {
      for (let j=-21;j<=21;j++) box(4.97*s,deckY/2,j,.22,deckY,.18,rust)
      panel(5.1*s,1.78,0,12,2.25,-s*PI/2,0xffffff,sign('RED ROCK  /  88','#ba381b','#ffecb3',5))
      box(s*4.95,deckY-.19,0,.25,.31,44,ink)
      box(s*4.95,.15,0,.25,.3,44,ink)
    }
    for(let j=-21;j<=21;j++) rect(0,deckY+.004,j,9.93,.087,0x944c32)
    // Transverse launch wedge across the car roof. Visual and sample use
    // the same cross-section. Crossing does not require a second jump.
    const bank=(x,z)=>[x,deckY+.012+max(0,x-1)*.235,z]
    k.poly([bank(1,13),bank(5,13),bank(5,-13),bank(1,-13)],yellow,metal)
    for(let v=-13;v<=12;v++) k.poly([bank(1,v),bank(5,v),bank(5,v+.46),bank(1,v+.46)].map(([x,y,z])=>[x,y+.01,z]),ink)
    registerHeight(3,0,4,26,0,u=>deckY+.012+(u+2)*.235)
    for(const s of sides) {
      addRail([-4.1,deckY+.48,21*s],[-4.1,deckY+.48,.08*s])
      for(let j=0;j<=5;j++) box(-4.1,deckY+.21,j*4*s,.082,.45,.082,ink)
    }
    for(let i=0;i<4;i++) chevron(-2.7+i*1.02,deckY+.026,9.4-i*1.31,yellow,light,.85,.66)
    return feature
  }

  function boxcar(x,z) {
    for(const s of sides){
      const u=x+4.8*s
      wall(u,z,.29,5.7,33,rust,metal)
      for(let j=-16;j<=16;j++) {
        box(u,2.87,z+j,.43,5.74,.12,0x81362a)
        if(j%4===0) box(x,5.56,z+j,9.5,.32,.16,ink)
      }
      box(u,3.02,z,.48,.82,33,yellow)
      panel(u-s*.26,3.15,z,11,1.88,-s*PI/2,0xffffff,sign('ARIZONA    /    WEST','#232831','#ffd942',6))
      addRail([x+s*2,.64,z+15],[x+s*2,.64,z-15])
      for(let j=-14;j<=14;j+=4) box(x+s*2,.28,z+j,.1,.57,.1,ink)
      for (const v of [z-17,z+17]) {
        box(u,2.89,v,.52,5.78,.34,ink)
        for(let i=0;i<7;i++) box(u,.29+i*.8,v,.54,.41,.36,yellow)
        box(x,5.32,v,9.7,.8,.3,ink)
      }
      for(let j=-12;j<=12;j+=6) box(x+s*2,5.32,z+j,2.3,.09,.36,white,light)
    }
    box(x,5.87,z,10,.33,33.8,rust)
    rect(x,.012,z,9.15,33.99,0xba9174)
    for(let i=-16;i<=16;i++) rect(x,.018,z+i,9.15,.052,ink)
    return spot('boxcar',x,z,2,0)
  }
  return { convoy, boxcar }
}

export function freight(k) {
  const { ride, scene, box, rect, panel, rod, poly, group, sign, light, metal, floorArt, surface, rand, registerHeight, skyUniforms, surround } = k
  // Replace only the sky's distant photographic skyline. Keep the physical
  // sun, sunset environment map and atmosphere lighting the moving stock.
  const sky = skyUniforms.panorama.value
  const g=sky.image.getContext('2d'), w=sky.image.width, h=sky.image.height
  const gradient=g.createLinearGradient(0,0,0,h*.61)
  for(const [t,c] of [[0,'#32416e'],[.45,'#7987a1'],[.66,'#e88660'],[.79,'#ffc268'],[.86,'#ef7d45'],[1,'#a13528']]) gradient.addColorStop(t,c)
  g.fillStyle=gradient
  g.fillRect(0,0,w,h)
  for(let i=0;i<480;i++){
    g.fillStyle=i%2?'#ffdfa239':'#f7946538'
    g.fillRect(rand()*w,h*(.29+rand()*.2),rand()*350,rand()*8)
  }
  sky.needsUpdate=true
  scene.fog.color.setHex(0xdb8256)
  scene.fog.density=.0067
  // Keep the paint wear and trackside vegetation independent of the shared
  // terrain seed so adding a scratch doesn't move a whole canyon wall.
  let seed=732
  const detail=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  const top = floorArt((g,w,h)=>{
    g.fillStyle='#756f70'
    g.fillRect(0,0,w,h)
    for(let i=0;i<32;i++) {
      g.fillStyle='#48403e'
      g.fillRect(0,32*i,w,4)
      g.fillStyle='#c6b39f'
      g.fillRect(0,32*i+5,w,3)
    }
    for (let i=0;i<4200;i++) {
      g.fillStyle=i%2?'#3e221220':'#debb7133'
      g.fillRect(detail()*w,detail()*h,2+detail()**4*62,detail()*4)
    }
    for (const x of [10,w-22]) {
      g.fillStyle='#e3ae38'
      g.fillRect(x,0,14,h)
      g.fillStyle='#4b372e'
      for(let j=0;j<32;j++) g.fillRect(x+5,32*j+9,5,7)
    }
  })
  for(let i=-12;i<=12;i++) {
    const x=i*10, c=[ink,rust,green,0x6b392e][(i+12)%4]
    surface(x,0,9.96,305,top,10)
    for(let j=-5;j<=5;j++) {
      const z=j*28
      box(x,-1.8,z,10,3.56,27.9,c,metal)
      box(x,-.27,z,10.12,.48,27.9,ink)
      rect(x,.001,z+13.95,10,.11,ink)
      for(const s of sides) {
        const u=x+4.37*s
        rect(u,.004,z+13.5,.59,.49,yellow)
        if(abs(i)<=2 || abs(i)===12) {
          for(const d of [-10,-8,8,10]) rod([u,-3.68,z+d],[u+.45*s,-3.68,z+d],.78,ink,metal,8)
        }
      }
    }
  }
  surround(ink,yellow)

  // The near lanes have exposed sleepers and running rails below the roofs.
  // Their UV motion and the canyon use the same speed and reference frame.
  // All four tracks share one UV strip. Their gauges follow the wheel
  // centres, so the long highlight on each rail cannot flicker over a tie.
  const track=k.lit(k.canvas(2048,512,(g,w,h)=>{
    g.fillStyle='#4c3126';g.fillRect(0,0,w,h)
    const scale=w/48
    for(const [x,width] of [[-13.7,8],[0,10],[deckX,10],[25.6,8]]) {
      const center=(x+18)*scale
      for(let i=0;i<16;i++) {
        const start=center-scale*(width/2+.22)
        g.fillStyle=i%2?'#805d45':'#674734';g.fillRect(start,i*32,scale*(width+.44),17)
        g.fillStyle='#2e2220';g.fillRect(start,i*32+15,scale*(width+.44),4)
      }
      for(const s of sides){
        const u=center+s*(width/2-.33)*scale
        g.fillStyle='#201e20';g.fillRect(u-11,0,22,h)
        g.fillStyle='#a7a39c';g.fillRect(u-5,0,10,h)
        g.fillStyle='#ddd3b9';g.fillRect(u-5,0,2,h)
      }
    }
    for(let i=0;i<25000;i++){
      g.fillStyle=i%2?'#291e2033':'#ffeed829'
      g.fillRect(rand()*w,rand()*h,1+rand()*4,1+rand()*3)
    }
  },true))
  rect(6,.007,0,48,305,0xffffff,track,[[0,0],[1,0],[1,305/12],[0,305/12]])
  // Recess the chassis behind pairs of flanged steel wheels. The same
  // wheel centres serve the moving flatbeds and the taller fixed cars.
  function trucks(x,z,width) {
    const rim=0x958d80, iron=0x383534, span=8
    // Reserve fine hardware for the transfer and its immediate neighbours.
    const near=z===0
    box(x,.91,z,width-1.32,.58,span*2+5.8,ink)
    for (const s of sides) {
      const u=x+s*(width/2-.13)
      const point=(a,y,v)=>[u+s*a,y,z+v]
      const axle=(a,v)=>point(a,.59,v)
      for(const end of sides) {
        const v=end*span
        for (const d of [v-1,v+1]) {
          const n=near?16:12
          rod(axle(-.55,d),axle(0,d),.58,iron,k.solid,n)
          rod(axle(0,d),axle(.055,d),.58,rim,k.solid,n,near ? .46 : 0)
          if (near) {
            rod(axle(.055,d),axle(.06,d),.46,ink,k.solid,n,0)
            rod(axle(.06,d),axle(.2,d),.206,iron,k.solid,8)
            rod(axle(.2,d),axle(.23,d),.157,rim,k.solid,8,.02)
          }
        }
        // Cast side frame and three compression springs.
        box(...point(.07,.79,v),.18,.17,2.43,0x5c5752)
        if (!near) continue
        box(...point(.11,.36,v),.12,.105,1.07,iron)
        for (const a of sides) rod(point(.11,.36,v+a*.47),axle(.11,v+a),.091,iron)
        for (let j=-1;j<=1;j++) rod(point(.11,.41,v+.23*j),point(.11,.71,v+.23*j),.085,0x928477)
      }
      box(...point(-.01,1.16,0),.28,.29,span*2+5,ink)
      for(let j=-3;j<=3;j++) panel(u+s*.14,1.17,z+3*j,.85,.11,PI/2,j%2?yellow:white)
      if(!near) continue
      const reservoir=v=>point(-.28,.81,v)
      rod(reservoir(-1.9),reservoir(1.9),.29,iron,k.solid,10)
      for (const d of sides) {
        rod(reservoir(1.9*d),reservoir(2.13*d),.29,iron,k.solid,10,.05)
        rod(reservoir(1.15*d),reservoir(1.25*d),.3,rim,k.solid,10)
      }
    }
  }

  // Sun-bleached enamel, rust running below fasteners and bonded ID plates.
  const sheet=k.lit(k.canvas(1024,256,(g,w,h)=>{
    const wash=g.createLinearGradient(0,0,0,h)
    for(const [t,c] of [[0,'#6c6058'],[.09,'#fffbf0'],[.76,'#e8dbc6'],[1,'#836452']])wash.addColorStop(t,c)
    g.fillStyle=wash
    g.fillRect(0,0,w,h)
    for(let i=0;i<1550;i++) {
      g.fillStyle=i%2?'#5a341c20':'#ffe9cb40'
      g.fillRect(detail()*w,detail()*h,detail()*4,detail()**4*110)
    }
    for(let i=0;i<64;i++) for(const y of [13,h-12]) {
      g.fillStyle='#4c3b2b';g.fillRect(i*16,y,4,4)
      g.fillStyle='#cdba9d';g.fillRect(i*16,y,4,2)
    }
  }))
  const limits=sign('LD LMT   142300    •    LT WT   57700','#242930','#e0dfca',8)
  function ladder(x,y,z,h) {
    for(const d of sides)box(x,y+h/2,z+.34*d,.09,h,.066,0x9e9482)
    for(let j=.1;j<h;j+=.41)box(x,y+j,z,.097,.054,.68,white)
  }
  // Loaded container trains flank the express. Gaps between their cars
  // act as crossing paths. The exterior sheets share the roof boundaries.
  const badges=['NORTHWEST','CANYON   /   53','H F   FREIGHT'].map((t,i)=>
    sign(t,['#343a46','#992e19','#014a54'][i],'#ffe5aa',6))
  for (const side of sides) for(let j=-3;j<=3;j++) {
    const x=side===1 ? 25.6:-13.7, z=j*28, h=side===1 && j%3===0 ? 7.8:4.9
    const i=(j+6)%3, c=[0x454d51,rust,0x136a73][i], w=8
    const sill=1.26
    trucks(x,z,w)
    box(x,(h+sill)/2,z,w,h-sill,23.5,c)
    registerHeight(x,z,w,23.5,0,()=>h)
    surface(x,z,w,23.5,top,8,h+.003)
    for(const s of sides){
      const mid=(h+sill)/2, rise=h-sill
      box(x,mid,z+11.77*s,w*.98,rise,.09,ink)
      for(const q of sides) {
        box(x+1.93*q,mid,z+11.86*s,3.65,rise-.31,.091,c)
        box(x+1.93*q,mid,z+11.97*s,.12,rise-.26,.093,0xb4aa9e)
        for(const y of [mid-rise*.29,mid+rise*.29])
          box(x+1.93*q,y,z+11.99*s,.4,.12,.14,0x5a554b)
      }
      const u=x+s*4.02
      panel(u,mid,z,23.5,rise,PI/2,c,sheet)
      for(let d=-11;d<=11;d++)box(u,mid,z+d,.17,rise-.19,.13,0x342936)
      box(u,h-.2,z,.25,.29,23.5,ink)
      box(u,1.43,z,.23,.22,23.5,yellow)
      panel(u+s*.15,mid,z,11.4,1.8,-s*PI/2,0xffffff,badges[i])
      panel(u+s*.15,1.94,z+7.8*s,3.55,.44,-s*PI/2,0xffffff,limits)
      ladder(u+s*.148,1.27,z-10.5*s,rise-.21)
    }
  }
  const mark=sign('88   /   DESERT   EXPRESS','#01403a','#fff3c2',6)
  const target=group(()=>{
    // The green high car is the only scoring landing. Lower coupled flatbeds
    // ahead and behind it give a missed transfer a visible recovery route.
    for(let j=-3;j<=3;j++) if(j!==0) {
      const z=j*24
      trucks(0,z,9.93)
      box(0,1.42,z,9.93,.52,22,j%2 ? rust:ink)
      box(0,1.52,z,10.12,.25,22.05,ink)
      surface(0,z,9.9,21.92,top,10,1.687)
      const link=z-12*Math.sign(j)
      box(0,.8,link,.7,.4,2.2,ink)
      box(0,.79,link,.93,.48,.48,0x604638)
      for(const s of sides) {
        const hose=v=>[s*1.43,.38+.42*v*v,link+1.15*v]
        for(let v=-1;v<1;v+=.5)rod(hose(v),hose(v+.5),.06,ink)
      }
      for(const s of sides){
        box(5*s,1.15,z,.13,.15,22,yellow)
        box(0,1.73,z+10.85*s,10,.1,.26,yellow)
      }
    }
    trucks(0,0,10)
    box(0,2.4,0,half*2,2.4,22,green)
    box(0,3.44,0,10.14,.25,22.12,ink)
    surface(0,0,9.92,21.94,top,10,3.605)
    for(const s of sides) {
      const x=s*half
      panel(x+.012*s,2.38,0,22,2.36,PI/2,green,sheet)
      for(let j=-10;j<=10;j++) box(x,2.36,j,.14,2.1,.19,0x064c47)
      panel(x+s*.1,2.32,0,10.8,1.78,-s*PI/2,0xffffff,mark)
      ladder(x+.12*s,1.23,9.5*s,2.18)
      panel(x+s*.1,1.77,-7.79*s,3.52,.44,-s*PI/2,0xffffff,limits)
      box(0,3.64,s*10.9,10,.09,.26,yellow,light)
    }
    for(let i=-8;i<=8;i+=4) k.chevron(-3.6,3.63,i,0x76ffd2,light,1,PI/2)
  })
  const jumpSign=sign('TRANSFER    →','#004b42','#89ffd0')
  const waitSign=sign('STAND   BY','#6f3016','#ffca4c')
  const go=group(()=>{
    panel(0,5.91,-14,8,1.55,0,0xffffff,jumpSign)
    box(4.92,4.6,0,.23,.1,26,0x54ffb8,light)
  })
  const wait=group(()=>{
    panel(0,5.91,-14,8,1.55,0,0xffffff,waitSign)
    box(4.92,4.6,0,.23,.1,26,0xff6430,light)
  })
  for(const s of [-1]) {
    box(4.5,4.9,14*s,.18,2.6,.18,ink)
    box(.29,6.67,14*s,8.62,.1,.12,ink)
  }
  let center=distance(0)
  registerHeight(deckX,0,10,305,0,(_,v)=>{
    const dz=v-center, j=Math.round(dz/24)
    return abs(j)<=3 && abs(dz-j*24)<=11 ? (j===0 ? deckY : 1.68) : 0
  })
  function pose(){
    target.position.set(deckX,0,center)
    go.visible=ready(center)
    wait.visible=!go.visible
  }
  pose()
  k.animated.push(pose)
  // Repeating desert strata and tunnel portals pass the stationary
  // reference frame. Independent periods avoid suddenly resetting scenery.
  // A moving strip of alluvial sand, cactus stands and telegraph poles
  // between the outermost track and the canyon. The ground scrolls at the
  // track speed, including during Pocket Filmer scrubbing.
  const sand=k.lit(k.canvas(512,512,(g,w,h)=>{
    g.fillStyle='#b56c41'; g.fillRect(0,0,w,h)
    for(let j=0;j<8200;j++){
      g.fillStyle=j%2?'#5a331f44':'#ffc68777'
      g.fillRect(detail()*w,detail()*h,detail()*6,detail()*4)
    }
  },true))
  k.animated.push(dt=>{sand.map.offset.y=track.map.offset.y=(track.map.offset.y+dt*speed/12)%1})
  const ground=-1.28
  for(const s of sides) {
    surface(s*190,0,120,960,sand,12,ground)
    poly([[125*s,-4.46,480],[130*s,ground,480],[130*s,ground,-480],[125*s,-4.46,-480]],
      0xffffff,sand,[[0,0],[.5,0],[.5,80],[0,80]])
  }
  function verge(s,part) {
    for(let j=0;j<4;j++) {
      const x=137*s, z=j*40-80, h=8.7
      rod([x,ground,z],[x,h,z],.23,0x573b30,k.solid,7,.14)
      box(x,h-.62,z,4,.18,.23,0x392d2a)
      for(const a of [-1.6,1.6]){
        box(x+a,h-.37,z,.15,.4,.15,0x7d8d81)
        const cable=t=>[x+a,h-.19-4.1*t*(1-t),z+40*t]
        for(let t=0;t<1;t+=.25)rod(cable(t),cable(t+.25),.046,ink,k.solid,3)
      }
    }
    for(let j=0;j<13;j++){
      const x=s*(132+detail()*5), z=j*12-75+detail()*7
      const p=(u,y,v=0)=>[x+u,ground+y,z+v]
      const tall=4.5+detail()*3, c=[0x5b6440,0x637444,0x516542][(j+part)%3]
      if(j%3===part%3) {
        rod(p(0,0),p(0,tall),.39,c,k.solid,7,.29)
        rod(p(0,tall),p(0,tall+.24),.29,c,k.solid,7,.03)
        for(const a of sides) {
          const y=tall*(.4+.13*a), d=(1+detail()*.56)*a
          rod(p(0,y),p(d,y+.31),.22,c)
          rod(p(d,y+.17),p(d,y+1.98),.23,c)
          rod(p(d,y+1.98),p(d,y+2.16),.23,c,k.solid,6,.04)
        }
      }
      const r=.57+detail()*1.79
      rod(p(0,0,2.1),p(.29,r*.62,2.1),r,0x96432c,k.solid,6,.49*r)
      rod(p(.29,r*.62,2.1),p(.35,r*.78,2.1),r*.49,0xbc7041,k.solid,6,.01)
      for(let a=0;a<9;a++) {
        const u=sin(2.4*a), v=cos(2.4*a)
        poly([p(.33*u,0,.33*v),p(1.6*u,.55+detail()*1.2,1.6*v),p(.62*u+.34*v,0,.62*v-.34*u)],
          a%2?0xc39a4a:0x868047)
      }
    }
  }
  const passing=[]
  for(const s of sides) {
    for (let i=0;i<4;i++) {
      const rock=group(()=>{
        verge(s,i)
        for(let j=0;j<7;j++){
          const center=148+rand()*51, z=j*23-80, height=18+rand()*42, r=12+rand()*24
          const x=max(140+r,center)*s
          const tint=[0xa74a32,0xb0543b,0x803132,0xc4643a][(i+j)%4]
          rod([x,-21,z],[x,height*.67,z],r,tint,k.solid,9,r*.59)
          rod([x,height*.67,z],[x,height*.71,z],r*.59,0xf1a864,k.solid,9,r*.6)
          rod([x,height*.71,z],[x,height,z],r*.59,tint,k.solid,9,r*.45)
          rod([x,height,z],[x,height+.1,z],r*.45,0xffae5b,k.solid,9,0)
        }
      },(part,dt)=>{part.position.z=(part.position.z+320+speed*dt)%640-320})
      rock.position.z=-240+160*i
      passing.push(rock)
    }
  }
  const tunnel=group(()=>{
    for (const s of sides) {
      box(20.6*s,15,0,1.13,30,8,ink)
      box(20.6*s,16,0,1.15,.54,8.05,yellow,light)
      for(let j=0;j<8;j++) box(20.6*s,j*1.7+.7,0,1.15,.85,8.08,yellow)
      for(const x of [6,11,16]) box(x*s,19,0,2,.29,6,white,light)
    }
    box(0,20,0,41,1.72,8,ink)
    box(0,20,4.08,41,.43,.1,yellow,light)
    for(const s of sides) box(0,25,s*3.7,36,.38,.18,ink)
    for(const s of sides) for(let i=-4;i<=4;i++) rod([4*i,20,s*3.7],[4*i+3.9,25,s*3.7],.17,rust,metal)
  },(part,dt)=>{part.position.z=(part.position.z+328+speed*dt)%656-328})
  tunnel.position.z=-133
  passing.push(tunnel)
  ride.getFrame = () => [center, track.map.offset.y, ...passing.map(p=>p.position.z)]
  ride.setFrame = frame => {
    center=frame[0]
    sand.map.offset.y=track.map.offset.y=frame[1]
    passing.forEach((p,i)=>{p.position.z=frame[i+2]})
  }
  let jumped=false, carried=false
  ride.act=(s,dt,{add,jump,bail})=>{
    const last=center
    center=distance(s.time)
    const onRoof = abs(s.x-deckX)<=half && abs(s.z-last)<=11 && s.y>=deckY-.01
    if(!onRoof && s.y===1.68 && abs(s.x-deckX)<=half && (s.mode==='ride'||s.mode==='manual')) s.z+=center-last
    if (onRoof && (s.mode==='ride'||s.mode==='manual')) {
      s.z+=center-last
      if (jumped && !carried) {
        add('Change Trains',1200)
        jumped=false
      }
      carried=true
    } else carried=false
    if (s.mode==='ride' && s.x>4.72 && s.x<=5 && abs(s.z)<13 && sin(s.yaw)>.35 && s.y>4.3) {
      jump(6.6,false)
    }
    if (s.mode==='air' && s.x>4.15 && s.x<6 && s.y>deckY && abs(s.z)<13 && sin(s.yaw)>.35) jumped=true
    if (jumped && s.mode!=='air' && !onRoof) {
      if (s.y<2 && s.mode==='ride' && s.x>5) bail('Missed the express')
      jumped=false
    }
  }
}
