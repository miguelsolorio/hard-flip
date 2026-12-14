// Pacific After Dark. Board the open gondola at six o'clock, follow it
// through half a turn and roll off the top directly onto the coaster.
const { PI, cos, sin, abs, max, min } = Math
const cyan = 0x45faff, rose = 0xff386d, gold = 0xffb329, navy = 0x15294a
const sides = [-1, 1]
const radius = 6.75, seatZ = 10

export function pierLines(k) {
  const { spot, box, rod, rect, panel, sign, wall, light, metal, addRail, road, chevron } = k
  function wheel(x,z) {
    return spot('wheel',x,z,0,-11)
  }
  function surf(x,z) {
    const s = spot('surf',x,z,0,6)
    // The run-in for this spot faces the surf gap, just south of the sand.
    s.spawn = { x, z: -30.3, yaw: 0 }
    return s
  }
  function arcade(x,z) {
    const header = sign('PIXEL   PALACE', '#372050', '#57fff2')
    const games = ['RACE', 'DASH', 'WAVE'].map((name, i) => sign(name, ['#12365d','#6f214d','#313774'][i], '#ffd84c', 1.65))
    for (const s of sides) {
      wall(x+6*s,z, .5, 5.8, 29, navy)
      for (let j=-5;j<=5;j++) {
        const u=x+5.02*s, v=z+j*2.42, accent=[rose,cyan,gold][(j+5)%3]
        wall(u,v,1.43,2.66,2.08,0x231937)
        box(u-s*.7,1.05,v,.61,.33,1.88,accent)
        panel(u-s*.725,1.87,v,1.85,1.13,-s*PI/2,0xffffff,games[(j+5)%3])
        for (const q of sides) {
          box(u-.76*s,1.77,v+.998*q,.12,1.69,.06,accent,light)
          rod([u-.89*s,1.18,v+.38*q],[u-.89*s,1.4,v+.38*q],.052,rose,light)
        }
      }
      addRail([x+2.7*s,.55,z+13],[x+2.7*s,.55,z-13])
      for (const v of [-12,-6,0,6,12]) box(x+2.7*s,.25,z+v,.1,.5,.1,navy)
    }
    box(x,5.87,z,12.5,.27,29,navy)
    for (let i=-6;i<=6;i++) box(x,5.71,z+2.25*i,11.5,.08,.18,i%2 ? rose : cyan,light)
    panel(x,5.55,z+14.6,12.5,2.4,0,0xffffff,header)
    return spot('arcade',x,z)
  }
  return { wheel, surf, arcade }
}

export function pier(k) {
  const { ride, scene, box, panel, rect, rod, metal, light, group, sign, chevron, floorArt, surface, animated, addRail, road, surround, rand, glow } = k
  // Open the city panorama out into a moonlit ocean behind the beach.
  const atlas=k.skyUniforms.panorama.value, sky=atlas.image.getContext('2d')
  const night=sky.createLinearGradient(0,600,0,1170)
  night.addColorStop(0,'#05123b')
  night.addColorStop(.56,'#362375')
  night.addColorStop(.735,'#b04685')
  night.addColorStop(.736,'#102963')
  night.addColorStop(1,'#103465')
  sky.fillStyle=night
  sky.fillRect(0,600,4096,650)
  for (let i=0;i<800;i++){
    sky.fillStyle=i%3?'#fff3ce80':'#8755b8'
    sky.fillRect(rand()*4096,650+rand()*310,1.7,1.7)
    sky.fillStyle=i%2?'#47accb59':'#82f8ee30'
    sky.fillRect(rand()*4096,1020+rand()*160,rand()*40,2)
  }
  atlas.needsUpdate=true
  scene.fog.color.setHex(0x24215a)
  const planks = floorArt((g,w,h) => {
    for(let i=0;i<32;i++) {
      g.fillStyle=['#856560','#967365','#835d59','#936e64','#a97c6b'][i%5]
      g.fillRect(0,i*32,w,32)
      g.fillStyle='#423236'
      g.fillRect(0,i*32,w,1.7)
      const p = 80+(i*317)%810
      g.fillRect(p,i*32,2,32)
      for(const u of [p-10,p+10]) for(const v of [7,25]) g.fillRect(u,i*32+v,2,2)
      for(let n=0;n<100;n++){
        g.fillStyle=n%2?'#dfc6bb24':'#2d172338'
        g.fillRect(rand()*w,i*32+rand()*32,rand()*160,1)
      }
    }
  })
  const water = floorArt((g,w,h) => {
    g.fillStyle='#08385f'
    g.fillRect(0,0,w,h)
    for(let n=0;n<1600;n++){
      g.fillStyle=['#146894','#3babc2','#167c98','#51e7ed'][n%4]
      g.fillRect(rand()*w,rand()*h,rand()*74,rand()*3)
    }
  })
  animated.push(dt => {water.map.offset.y += dt*.065})
  surface(0,0,760,760,water,18,-1.7)
  surface(0,59,252,190,planks,9)
  surface(0,-98,252,112,planks,9)
  for(const s of sides) surface(s*70,-39,112,6,planks,9)
  for(const z of [-36,-42]){
    box(0,-.8,z,28,1.56,.12,navy)
    box(0,-.16,z,28,.08,.21,cyan,light)
    for (let i=-4;i<=4;i++) rod([3*i,-2,z],[3*i,-.04,z],.18,navy,metal)
  }
  const sand = floorArt((g,w,h)=>{g.fillStyle='#e1b886';g.fillRect(0,0,w,h)})
  surface(0,-61,39,36,sand,5,.001)
  surround(navy,cyan)
  const rideProfile = [[9,13.5],[1,13.5],[-13,7.4],[-28,2.15],[-32,2.15],[-36,3.22]]
  road(0,7.2,rideProfile,0xc64a61,metal,cyan)
  box(0,6.72,5,7.18,13.44,7.95,navy)
  for(const s of sides) {
    for(let j=0;j<5;j++){
      box(s*3.61,1.3+j*2.55,5,.08,.13,7.9,j%2 ? cyan : rose,light)
      box(0,1.3+j*2.55,8.995,7.2,.14,.03,j%2 ? rose : cyan,light)
    }
  }
  for (let i=1;i<rideProfile.length;i++) {
    const [a,h]=rideProfile[i-1], [b,f]=rideProfile[i]
    for(const x of [-2.97,0,2.97]) addRail([x,h+.49,a],[x,f+.49,b])
    const steps = Math.ceil((a-b)/1.35)
    for(let j=0;j<steps;j++) {
      const t=j/steps, z=a+(b-a)*t, y=h+(f-h)*t
      box(0,y+.06,z,7,.09,.145,navy)
      for(const x of [-2.97,0,2.97]) box(x,y+.24,z,.09,.44,.11,rose)
      if(j%3===0) for (const s of sides) {
        const x = s*3.65
        rod([x,0,z],[x,y,z],.14,navy,metal)
        rod([x,0,z],[x,y,z-2.7],.07,rose,metal)
        box(x,y,z,.2,.2,.2,gold,light)
      }
    }
  }
  for(const s of sides) {
    for (const v of [10.8,13.4]) rod([s*6,0,v],[0,radius,v],.28,0x992969,metal,12)
    rod([s*6,.2,10.8],[s*6,.2,13.4],.22,navy)
  }
  const wheel = group(()=>{
    for(let i=0;i<48;i++){
      const a=i*PI/24
      const p=(a,r,z)=>[r*sin(a),-r*cos(a),z]
      for (const r of [radius, radius-.58,2.4]) {
        rod(p(a,r,0),p(a+PI/24,r,0),.068,i%2?cyan:rose,light)
        rod(p(a,r,.31),p(a+PI/24,r,.31),.087,navy,metal)
      }
      if (i%3===0) {
        rod([0,0,.2],p(a,radius,.2),.062,0xa9326b)
        rod(p(a,2.4,.22),p(a+PI/4,radius,.22),.036,gold,light)
      }
      panel(...p(a,radius,-.02),1.45,1.45,0,i%2?cyan:rose,glow)
    }
    rod([0,0,.14],[0,0,1.4],.72,rose,metal,16)
    rod([0,0,1.42],[0,0,1.43],.67,gold,light,20,0)
  })
  const seats = Array.from({length:12},(_,i)=>group(()=>{
    box(0,-.16,0,2.46,.32,1.95,i%2?rose:cyan)
    for (const s of sides) {
      box(1.17*s,.31,0,.1,.61,1.93,navy)
      box(1.17*s,.66,0,.12,.055,1.94,i%2?gold:cyan,light)
    }
    box(0,-.13,.985,2.46,.086,.04,i%2?rose:gold,light)
  }))
  const entry = sign('BOARD  HERE', '#20103b','#ffcc42')
  rect(0,.018,16,5.1,1.35,0xffffff,entry)
  for (const v of [12.5,13.9,18,20]) chevron(0,.016,v,cyan)
  {
    const deck = sign('PACIFIC   ✦   MIDWAY', '#31174b','#ffad38')
    panel(0,5.55,9.02,6.85,1.48,0,0xffffff,deck)
  }
  for(const s of sides){
    const x=s*16
    for(let v=-126;v<=145;v+=30) {
      if(abs(v)<30 || abs(v+36)<15) continue
      for (let j=0;j<=24;j++){
        const X = s*(22+50*Math.floor(j/25))
        const u = X + s*j*4
        const h=8.1-1.85*abs(sin(j*PI/12))
        if (j%12===0) {
          rod([u,0,v],[u,h,v],.12,navy)
          k.posts.push({x:u,z:v})
        }
        if(j<24) rod([u,h,v],[u+s*4,8.1-1.85*abs(sin((j+1)*PI/12)),v],.03,navy)
        box(u,h-.21,v,.26,.34,.26,[cyan,rose,gold][j%3],light)
        panel(u,h-.21,v,1.74,1.74,0,[cyan,rose,gold][j%3],glow)
      }
    }
    for(let j=0;j<4;j++) {
      const z=-58-j*4, u=x+s*(j%2)*2
      rod([u,0,z],[u,3,z],.07,0xd6b988)
      rod([u,2.46,z],[u,3.3,z],1.91,j%2?rose:cyan,metal,12,.08)
      k.posts.push({x:u,z})
    }
  }
  const beach = sign('SANTA   MONICA   /   BEACH', '#41114e','#56fff9',6)
  panel(0,5.65,-52,19,2.65,0,0xffffff,beach)
  for(const s of sides) {
    box(s*9,2.6,-52,.21,5.2,.21,navy)
    k.posts.push({x:s*9,z:-52})
  }

  let angle=0, boarded=-1, afloat=false, start=0
  function pose(){
    wheel.position.set(0,radius,11.14)
    wheel.rotation.z=angle
    seats.forEach((seat,i)=>{
      const a=angle+i*PI/6
      seat.position.set(radius*sin(a), radius*(1-cos(a)),seatZ)
    })
  }
  pose()
  animated.push(pose)
  ride.getFrame = () => [angle, water.map.offset.y]
  ride.setFrame = frame => { angle=frame[0]; water.map.offset.y=frame[1] }
  ride.act = (s,dt,{ add, jump, bail, onEvent }) => {
    if (boarded>=0 && (!s.carryLine || abs(s.z-seatZ)>.1)) boarded=-1
    if (boarded<0 && s.mode==='ride' && abs(s.x)<1.25 && s.z>=9.6 && s.z<=10.65 && cos(s.yaw)>.4) {
      angle=0
      start=boarded=s.time
      s.carryLine=true
      s.speed=0
      s.yaw=0
      s.z=seatZ
    }
    if (boarded>=0) {
      const t=min(1,(s.time-boarded)/4.6)
      angle=PI*t*t*(3-2*t)
      s.x=radius*sin(angle)
      s.y=radius*(1-cos(angle))
      if (t>=1) {
        boarded=-1
        s.z=8.94
        s.speed=12
        add('Wonder Wheel',450)
      }
      return true
    }
    if (s.carryLine && (s.mode==='bail' || abs(s.x)>3.7 || s.z>10.2 || s.time - start>17 || s.z < -65)) s.carryLine=false
    if (s.z<=-35.62 && s.z>=-36 && abs(s.x)<3.6 && cos(s.yaw)>.65 && (s.mode==='manual'||s.mode==='ride'||s.mode==='grind')) {
      jump(8.7,false)
    }
    if (s.mode==='air' && s.z>-42 && s.z<-35.5 && abs(s.x)<4.8) afloat=true
    if (s.mode==='bail'||s.z>-32||s.z<-65) afloat=false
    if (afloat && s.z<=-42 && s.mode!=='air' && s.mode!=='bail') {
      afloat=false
      add('Surf Transfer',700)
      if(s.carryLine && s.tricks.includes('Wonder Wheel')) {
        add('Pier to Beach',1650)
        if (!s.cleared.has(12)) {
          s.cleared.add(12)
          s.score += 1000
          onEvent('goal',{ spot: 12, points: 1000 })
        }
      }
      s.carryLine=false
    }
    if (s.mode==='ride' && s.z < -36 && s.z > -42 && abs(s.x)<14) {
      s.z = -42.6
      s.carryLine=false
      bail('Into the surf')
    }
  }
}
