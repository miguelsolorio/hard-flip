// A giant pinball table. The rollover inserts are pressure switches, so a
// skipped insert or a touch in mid-air cannot complete the bank.
import { protectSightline } from './localLines.js'

const { abs, sin, cos, PI, hypot } = Math
const sides = [-1,1], tau = 2*PI
const cherry = 0xff364f, amber = 0xffbd28, teal = 0x24eddb, ivory = 0xfff8cc
const dark = 0x111530, silver = 0x94a5b9
const lampInk = [cherry,amber,teal]
const switchZ = [10,2,-6], radius = 2.35

export function tiltLines(k) {
  const { ride, spot, addRail, light, metal, rod, rect, box } = k
  let last = -20, bankX, bankZ
  const actuators = []
  Object.assign(ride,{clock:0,lights:0,points:0})
  ride.reset = () => { ride.lights=0; last=-20; actuators.fill(-20) }
  ride.bankAge = () => ride.clock-last
  ride.getFrame = () => [ride.clock,ride.lights,ride.points,last,...actuators]
  ride.setFrame = frame => {
    ;[ride.clock,ride.lights,ride.points,last]=frame
    for (let i=0; i<actuators.length; i++) actuators[i]=frame[i+4]
  }
  ride.act = (s,dt,{add,jump,onEvent}) => {
    ride.clock = s.time
    ride.points = s.score
    if (s.time-last > 4) ride.lights = 0
    if (s.mode !== 'ride' && s.mode !== 'manual') return
    const next = [0,1,3].indexOf(ride.lights)
    if (next < 0 || hypot(s.x-bankX, s.z-bankZ-switchZ[next]) > radius) return
    ride.lights |= 1<<next
    last = s.time
    onEvent('rollover',{step:next})
    if (next === 2) {
      jump(12.6,false)
      add('Jackpot',750)
    }
  }
  function jackpot(x,z) {
    bankX=x
    bankZ=z
    // Only the housings need the camera cutaway. Keep the shared playfield
    // materials intact, including the ramp copings and support hardware.
    const drums={...k,metal:k.register(metal.clone()),light:k.register(light.clone())}
    drums.metal.userData.castShadow=true
    const fittings=[drums.metal,drums.light]
    switchZ.forEach((v,i) => {
      const lamp = k.unlit(null)
      fittings.push(lamp)
      const pressed = () => (ride.lights & 1<<i)!==0
      const phase = () => Math.max(0,ride.bankAge())
      const pulse = () => pressed() && (ride.lights===7 || ride.lights===((2<<i)-1))
        ? Math.exp(-phase()*7)*sin(phase()*19) : 0
      const ink = lampInk[i]
      const graphic = k.unlit(k.canvas(384,384,(g,w,h)=>{
        g.translate(w/2,h/2)
        g.fillStyle='#'+ink.toString(16)
        g.beginPath(); g.arc(0,0,190,0,tau); g.fill()
        g.lineWidth=8
        g.strokeStyle='#191733'
        g.beginPath(); g.arc(0,0,175,0,tau); g.stroke()
        // A narrow starburst in the lacquer under each lamp.
        g.fillStyle='#fffadd'
        for(let j=0;j<24;j++){
          g.rotate(tau/24)
          g.beginPath(); g.moveTo(-6,161);g.lineTo(0,131);g.lineTo(6,161);g.fill()
        }
        g.font='italic 226px Anton, sans-serif'
        g.textAlign='center';g.textBaseline='middle'
        g.fillStyle='#171632';g.fillText(1+i,-5,12)
      }),{alphaTest:.45})
      rect(x,.029,z+v,radius*2,radius*2,0xffffff,graphic)
      for(const sign of sides) {
        const u=x+sign*8.7
        const id = actuators.push(-20)-1
        bumper(drums,u,z+v,ink,lamp,pulse,actuators,id)
        for(let j=0;j<4;j++) {
          const a=x+sign*(2.64+.68*j)
          rect(a,.017,z+v,.4,1.48-j*.29,ink,lamp)
        }
      }
      k.animated.push(()=>{
        const active=pressed()
        const gain = active && phase()>3 ? 1.24+.6*cos((phase()-3)*tau*2) : 1.84
        lamp.color.setScalar(active ? gain+2*pulse() : .63+.21*cos(5*ride.clock-i))
        graphic.color.setScalar(active ? gain : 1)
      })
    })
    const cut=protectSightline(fittings)
    // The shoulder stays above 2.89 m even at maximum compression.
    // Once the rider is above it, keep the entire rideable dome intact.
    const aboveBank={x,y:1000,z}
    ride.cutaway=rider=>cut(rider.y>2.8 ? aboveBank : rider)
    for (const s of sides) {
      const u=x+s*14
      k.road(u,5.5,[[z-16,0],[z-8,1.25],[z+11,1.25],[z+16,0]],dark,k.slab,teal)
      addRail([u,1.84,z+10],[u,1.84,z-7])
      for (const v of [10,1.5,-7]) box(u,1.52,z+v,.14,.54,.14,silver,metal)
      for (let i=0;i<13;i++) {
        const width = .78+.26*cos(i*.9)
        rect(x+s*3.54,.013,z+14-2.3*i,.11,1.96,amber,light)
        rect(x+s*(3.77+width/2),.013,z+14-2.3*i,width,.17,teal,light)
      }
    }
    for(const v of [14,6,-2,-10,-12]) k.chevron(x,.024,z+v,ivory,light,.87)
    return spot('jackpot',x,z,0,6)
  }

  // Flippers are tapered rubber-clad platforms. A flush ramp on each end
  // meets the pivot deck. Grinding the long chrome spine works either way.
  function flipper(x,z) {
    const first = k.rails.length
    for (const s of sides) {
      const angle = .32*s, cx=x+s*7.1
      const p=(u,h,v)=>[cx+u*cos(angle)-v*sin(angle),h,z+u*sin(angle)+v*cos(angle)]
      const width=v=>2.15-.058*v
      const shape=[[-15,0],[-10,1.34],[10,1.34],[15,0]]
      for(let i=1;i<shape.length;i++) {
        const [a,lo]=shape[i-1], [b,hi]=shape[i]
        const strip=(u,v,c,m)=>k.poly([p(u*width(a),lo,a),p(u*width(b),hi,b),
          p(v*width(b),hi,b),p(v*width(a),lo,a)],c,m)
        strip(-.79,.79,ivory,k.slab)
        for(const side of sides) {
          strip(side*.79,side,cherry,light)
          const edge=(v,h)=>p(side*width(v),h,v)
          for (let j=0;j<3;j++) {
            const d=[0,.14,.84,1][j], e=[0,.14,.84,1][j+1]
            k.poly([edge(a,lo*d),edge(a,lo*e),edge(b,hi*e),edge(b,hi*d)],j===1 ? cherry : dark,j===1 ? light : metal)
          }
        }
      }
      k.registerHeight(cx,z,6.2,30,angle,(u,v)=>abs(u)<=width(v) ? 1.34*Math.min(1,(15-abs(v))/5) : 0)
      addRail(p(0,1.95,9.5),p(0,1.95,-9.5))
      for(const v of [0,-9,9]) rod(p(0,1.34,v),p(0,1.9,v),.098,silver,metal)
      for (const v of [-8.2,7.7]) {
        const w=width(v)*.7
        rod(p(0,1.34,v),p(0,1.36,v),w,dark,metal,28,w-.15)
        rod(p(0,1.36,v),p(0,1.37,v),w-.15,teal,light,28,0)
      }
    }
    return {...spot('flipper',x,z,0,-7),goalRails:k.rails.slice(first)}
  }

  // The wireform turns the rider through 180°. Twin lower strings and the
  // U-shaped brackets are scenery; the upper spine is the grind spline.
  function orbit(x,z) {
    const first=k.rails.length, samples=52, r=7.25
    const P=(i,side=0,h=0)=>{
      const a=PI*Math.max(0,Math.min(1,(i-12)/28))
      const extra=i<12 ? 12-i : i>40 ? i-40 : 0
      return [x+.66+r-(r+side)*cos(a),.53+3.65*sin(PI*i/samples)**2+h,
        z+2.7+extra-(r+side)*sin(a)]
    }
    for(let i=0;i<samples;i++){
      addRail(P(i),P(i+1))
      for(const s of sides) {
        const u=s*.47
        rod(P(i,u,-.33),P(i+1,u,-.33),.068,silver,metal,8)
        rod(P(i,u,-.44),P(i+1,u,-.44),.049,i%6<3?teal:amber,light,6)
        if(i%2===0) rod(P(i,u,-.33),P(i,0,-.114),.04,silver,metal,6)
      }
    }
    for(const i of [0,8,14,21,26,31,38,44,52]){
      const [u,h,v]=P(i)
      rod([u,0,v],[u,h-.15,v],.19,cherry,metal,10,.127)
      rod([u,0,v],[u,.1,v],.43,amber,light,12,.22)
      if(h>1) k.solids.push({x:u,z:v,w:.31,d:.31,h:h-.32})
    }
    for(let i=0;i<9;i++) k.chevron(x+.66,.02,z+14-i*1.6,teal)
    return {...spot('orbit',x,z,.66,9),goalRails:k.rails.slice(first+22,first+30)}
  }
  return {jackpot,orbit,flipper}
}

function bumper(k,x,z,ink,lamp,pulse,actuators,id) {
  const {rod,light,metal,animated}=k
  const shell=(lo,hi,a,b,c,m=metal)=>rod([x,lo,z],[x,hi,z],a,c,m,36,b)
  const cap = [[3.03,3.28,ivory,light],[2.78,3.38,cherry,metal],[2.54,3.64,ink,lamp],
    [1.8,3.94,dark,metal]]
  // Ease onto the broad crown, keeping both the metal rings and the height
  // sampler on the same parabola. A hard lip here can trigger a second pop.
  for (const r of [1.67,1.42,1.17,.92,.67,.42,.2,0])
    cap.push([r,4.11-.17*(r/1.8)**2,ivory,light])
  const lift = () => {
    const age=k.ride.clock-actuators[id]
    const hit=age>=0 && age<1 ? Math.exp(-age*6)*sin(age*17) : 0
    return -.5*Math.min(.77,hit+pulse())
  }
  // Stop the side wall at the shoulder. An aerial over the rim can land
  // on the moving crown instead of being ejected at full barrel radius.
  k.solids.push({x,z,w:6.06,d:6.06,get h(){ return cap[0][1]+lift() },radius:3.03,
    onBump:()=>{actuators[id]=k.ride.clock}})
  k.registerHeight(x,z,6.06,6.06,0,(u,v)=>{
    const a = Math.abs(Math.atan2(v,u)) % (tau/36) - PI/36
    const r = hypot(u,v)*cos(a)/cos(PI/36)
    if (r>cap[0][0]) return 0
    for (let i=1; i<cap.length; i++) {
      const [inner,top]=cap[i], [outer,h]=cap[i-1]
      if (r>=inner) return h+(top-h)*(outer-r)/(outer-inner)+lift()
    }
    return 0
  })
  shell(0,.21,3,2.78,dark)
  shell(.21,.4,2.78,2.78,ivory,light)
  shell(.4,.72,2.78,1.98,silver)
  shell(.72,.82,1.98,1.67,dark)
  shell(.82,2.7,1.67,1.67,ink,lamp)
  for(let j=0;j<14;j++){
    const a=j*tau/14
    const p=(r,y)=>[x+r*cos(a),y,z+r*sin(a)]
    rod(p(2.5,.5),p(2.17,2.84),.085,silver,metal,6)
    rod(p(2.17,1.48),p(2.17,2.1),.095,ivory,lamp,6)
  }
  const head=k.group(()=>{
    shell(2.59,2.62,1.6,3.03,dark)
    shell(2.62,2.88,3.03,3.03,silver)
    shell(2.88,3.28,3.03,3.03,ink,lamp)
    for(let i=1;i<cap.length;i++){
      const [a,lo,c,m]=cap[i-1], [b,hi]=cap[i]
      shell(lo,hi,a,b,c,m)
    }
  })
  animated.push(()=>{head.position.y=lift()})
}
