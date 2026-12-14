// Five setbacks on a single tower. Each landing has a full 44 m of flat
// floor. The exposed banks between them work in both directions.
import { Color, Group } from 'three'
import { createTerrain } from './terrain.js'
import { createFlow } from './flow.js'
import { guide, spirePlan } from './districts.js'

const { abs, cos, sin, PI, max, min } = Math
const sides = [-1, 1]
const clamp = t => min(1, max(0, t))
const ease = t => clamp(t) ** 2 * (3 - 2 * clamp(t))
const ink = 0x10142d, ice = 0x34fff4, pink = 0xff2468, gold = 0xffb733
const tints = [ice, gold, 0xcb7aff, pink, 0x9cfc59]
const floors = ['IGNITION', 'SKY FERRY', 'MAG LINE', 'AFTERBURN', 'SOLAR CROWN']
const hot = color => new Color(color).multiplyScalar(2.6)
const transfers = new Map([['Pulse Launch',22], ['Sky Lift',17], ['Mag Climb',12], ['Roof Boost',7]])

export function deckHeight(z) {
  const row = min(4, max(0, Math.floor((142 - z) / 60)))
  return row === 4 ? 48 : row * 12 + 12 * clamp((98 - 60 * row - z) / 16)
}

// Build existing park pieces in floor space. Translate vertices, grind
// endpoints and the contact sampler together, without moving their normals.
function onFloor(k, base) {
  const point = ([x,y,z]) => [x,y+base,z]
  const local = {
    ...k,
    poly: (p,...rest) => k.poly(p.map(point),...rest),
    rod: (a,b,...rest) => k.rod(point(a),point(b),...rest),
    addRail: (a,b) => k.addRail(point(a),point(b)),
    registerHeight: (x,z,w,d,a,sample) =>
      k.registerHeight(x,z,w,d,a,(u,v) => base + sample(u,v)),
  }
  return { ...createTerrain(local), ...createFlow(local) }
}

function strip(k, x, w, a, b, y, color, material = k.light) {
  const p = (s,z) => [x+s*w/2, deckHeight(z)+y, z]
  k.poly([p(-1,a),p(1,a),p(1,b),p(-1,b)],color,material,
    [[0,0],[w/6,0],[w/6,(a-b)/6],[0,(a-b)/6]])
}

function track(k, x, a, b, color) {
  const rail = []
  const breaks = [a, ...[98,82,38,22,-22,-38,-82,-98].filter(z=>z<a && z>b), b]
  const p = (z,h) => [x,deckHeight(z)+h,z]
  for (let i=1;i<breaks.length;i++) {
    const u = breaks[i-1], v = breaks[i]
    k.addRail(p(u,.73),p(v,.73))
    rail.push(k.rails.at(-1))
    k.rod(p(u,.675),p(v,.675),.066,hot(color),k.light)
    for(let j=u-.35;j>v;j-=2.8) {
      k.rod(p(j,0),p(j,.66),.062,ink,k.metal)
      k.rod(p(j,0),p(j,.14),.12,color,k.light,6,.065)
    }
  }
  return rail
}

function arrows(k,x,z,y,color,size) {
  for (const s of sides) {
    const p = (u,v) => [x+s*u*size,y,z+(v+u*.54)*size]
    k.poly([p(0,0),p(1,0),p(1,.25),p(0,.25)],hot(color),k.light)
  }
}

function pad(k,z,color) {
  const y = deckHeight(z)
  k.rect(0,y+.012,z,7.8,7.7,ink,k.metal)
  k.rect(0,y+.024,z,7.1,7.15,color,k.glow)
  for(const s of sides) {
    k.rect(s*3.6,y+.024,z,.12,7.7,hot(color),k.light)
    for (let j=0;j<9;j++) k.rect(s*3.22,y+.028,z+3.2-j*.8,.37,.46,color,k.light)
  }
  for(let i=0;i<3;i++) arrows(k,0,z+1.1-i*1.75,y+.038,color,2.5)
}

// The lift rises first, then its magnetic sled shoots across the bank.
// The moving plate is part of heightAt so wheels, shadow and replay agree.
function transport(k, magnet) {
  const { ride, animated } = k
  k.flush()
  const sled = new Group()
  sled.name = 'Sky Ferry'
  k.box(0,-.22,0,6.6,.44,5.4,ink,k.metal)
  k.box(0,-.15,0,6.7,.09,5.5,hot(gold),k.light)
  for(const s of sides) {
    k.rect(3*s,.012,0,.21,5.2,gold,k.light)
    k.rect(0,.012,2.55*s,6,.13,gold,k.light)
    for (const r of sides) {
      k.rod([2.63*s,-.35,1.8*r],[2.63*s,-.97,1.8*r],.55,ink,k.metal,10,.39)
      k.rod([2.63*s,-.96,1.8*r],[2.63*s,-1.05,1.8*r],.41,hot(ice),k.light,10)
    }
  }
  arrows(k,0,-1,.027,gold,2.2)
  arrows(k,0,.2,.027,gold,2.2)
  k.flush(sled)
  k.scene.add(sled)
  let progress = 0, elapsed = 0, boardingZ = 0, launch = null
  ride.clock = 0
  function pose(t) {
    progress = t
    const z = 44 - 27 * ease((t-.19)/.81)
    const y = 12.006 + 12*ease(t/.58) + 2.7*sin(PI*t)
    sled.position.set(0,y,z)
  }
  pose(0)
  k.registerHeight(0,30,6.6,34,0,(_,v) =>
    abs(v+30-sled.position.z)<=2.7 ? sled.position.y : 0)
  ride.getFrame = () => [ride.clock,progress]
  ride.setFrame = frame => { ride.clock = frame[0]; pose(frame[1]) }
  animated.push(dt => { ride.clock += dt })
  ride.reset = () => { launch = null; elapsed = 0; pose(0) }
  // Award a pad transfer only when the board actually lands upstairs. A
  // bail, a rail catch, or a tight aerial turn can all abort the crossing.
  ride.land = (s,add) => {
    if (launch && s.z <= launch.edge && s.y >= launch.floor) add(launch.name,launch.points)
    launch = null
  }
  ride.goalSpot = s => {
    for (const trick of s.tricks) if (transfers.has(trick)) return transfers.get(trick)
  }
  ride.act = (s,dt,{add,jump}) => {
    if (s.mode!=='air') launch = null
    if (s.carryLine) {
      elapsed += dt
      const t = min(1,elapsed/2.35)
      pose(t)
      s.z = sled.position.z + boardingZ
      s.y = sled.position.y
      if (t === 1) {
        s.speed = 12
        s.carryLine = false
        add('Sky Lift',550)
      }
      return true
    }
    // Keep the platform docked until the back truck leaves it.
    if (progress && (progress < 1 || abs(s.z-17)>3.4 || abs(s.x)>3.9))
      pose(max(0,progress-dt*.92))
    if (s.mode === 'grind' && s.grindRails.has(magnet[0]) && s.grindRails.has(magnet.at(-1)) &&
        s.z < -38.2 && cos(s.yaw) > .9 && !s.tricks.includes('Mag Climb')) add('Mag Climb',850)
    if (abs(s.x)>2.8 || cos(s.yaw)<.82 || s.speed<1 || s.mode!=='ride' && s.mode!=='manual') return
    if (s.z>=43.75 && s.z<=44 && !progress && s.mode==='ride') {
      elapsed = 0
      boardingZ = s.z - sled.position.z
      s.carryLine = true
      s.speed = 0
      return true
    }
    for (const [z,name] of [[104,'Pulse Launch'],[-76,'Roof Boost']]) {
      if (s.z < z-.25 || s.z > z) continue
      s.speed = max(s.speed,14.5)
      s.yaw = Math.atan2(sin(s.yaw),cos(s.yaw))*.32
      launch = {name, edge:z-22, floor:z>0 ? 12 : 48, points:z>0 ? 650 : 950}
      jump(z>0 ? 25 : 26,false)
    }
  }
}

export function buildSpire(k) {
  const { features, registerHeight, rails } = k
  k.scene.fog.density = .00325
  k.scene.fog.color.set(0x32265e)
  registerHeight(0,0,252,306,0,(_,z)=>deckHeight(z))
  const names = spirePlan.names.join('|').split('|')
  const spots = []
  let magnet
  for(let level=0;level<5;level++) {
    const z = 120-level*60, y = level*12, color = tints[level]
    const terrain = onFloor(k,y)
    const south = level ? z+22 : 153, north = level===4 ? -153 : z-22
    strip(k,0,252,south,north,-.003,0xd2d5ed,k.floor)
    if (level<4) {
      strip(k,0,252,north,north-16,0,0x969fb9,k.slab)
      for(let x=-100;x<=100;x+=50) {
        for (const s of sides) {
          const u=x+14*s
          strip(k,u,1.4,north,north-16,.01,ink,k.metal)
          strip(k,u,.17,north,north-16,.03,hot(color))
          for(let j=0;j<8;j++) strip(k,u+s*.4,.24,north-j*2,north-j*2-1,.022,color)
          track(k,x+(x===0 ? 11.5 : 9)*s,north+2,north-18,s===1 ? ice : pink)
          // Inlaid lights draw the eye through each climb, even at the toe
          // where most of the skyline is hidden by the bank.
          for(let j=0;j<6;j++) {
            const v=north-j*2.55-1.12
            const p=(a,b)=>[x+s*(3.5+a),deckHeight(v+b)+.024,v+b]
            k.poly([p(0,0),p(2,.8),p(2,1.02),p(0,.22)],color,k.light)
          }
        }
      }
    }
    for(let col=0;col<5;col++) {
      const i=(4-level)*5+col, x=(col-2)*50
      const type=spirePlan.plan[4-level][col]
      const [kind,hint,goal,check]=guide[type]
      const first=rails.length
      let feature
      if (col===2 && level<4) {
        feature={x,z,type,w:16,d:38,angle:0,star:[0,z-5]}
        if (type==='flux') magnet=track(k,.8,z-12,z-42,pink)
        if (type==='pulse' || type==='booster') pad(k,z-16,color)
        for(const s of sides) {
          track(k,s*6,z+11,z-10,s===1 ? color : ice)
          k.rect(s*3.77,y+.012,z, .1,32,color,k.light)
          for(let j=0;j<12;j++) k.rect(s*3.5,y+.016,z+14-j*2.4,.2,.68,color,k.light)
        }
        for(let j=0;j<3;j++) arrows(k,0,z+9-j*1.1,y+.02,color,1.22)
      } else if (['bowl','pipe','wave','stairs','deck'].includes(type)) {
        const [w,d,h] = {
          bowl:[29,34,3], pipe:[32,36,level===4 ? 4.8 : 3.6], wave:[17,32,1.85],
          stairs:[18,24,2.2], deck:[15,30,2.4],
        }[type]
        terrain[type](x,z,w,d,h)
        feature = {type,x,z,w,d,h,angle:0,star:[x,z]}
        for (const s of sides) track(k,x+s*18,z+9,z-9,color)
      } else feature=terrain[type](x,z)
      features.push(feature)
      const targets={features:[feature],rails:rails.slice(first)}
      spots[i]={ x,z,type,name:names[i],kind,hint,goal,star:feature.star,
        spawn:{x,z:z+21,yaw:0},meetsGoal:s=>check(s,targets) }
    }
  }
  transport(k,magnet)
  return spots
}

// Mechanical cores divide the ramps into five open routes. The lightbox
// artwork is generated from the same floor order as the ride surfaces.
export function dressSpire(k) {
  const { box, panel, rod, canvas, unlit, glow, light, metal, solids } = k
  const signs = floors.map((title,i) => unlit(canvas(1024,512,(g,w,h)=>{
    const color = '#' + tints[i].toString(16).padStart(6,'0')
    g.fillStyle='#080e25'
    g.fillRect(0,0,w,h)
    g.fillStyle=color
    for(let j=0;j<9;j++) g.fillRect(48+j*104,38,90,6)
    g.fillRect(48,460,920,9)
    g.font='333px Anton, sans-serif'
    g.fillText('0'+(i+1),39,390,329)
    g.font='bold 48px "Barlow Condensed", sans-serif'
    g.fillText('ION  /  SPIRE     +'+i*12+' M',419,132,542)
    g.fillStyle='#fff9e6'
    g.font='135px Anton, sans-serif'
    g.fillText(title,410,303,551)
    g.fillStyle=color
    g.font='bold 51px "Barlow Condensed", sans-serif'
    g.fillText(['PULSE PAD','AUTO LIFT','HOLD GRIND','ROOF BOOST','SUMMIT'][i],420,392,492)
    for(let j=0;j<h;j+=5) {
      g.fillStyle='#11103032'
      g.fillRect(0,j,w,1)
    }
  })))
  const facade = unlit(canvas(768,384,(g,w,h)=>{
    g.fillStyle='#10142d'
    g.fillRect(0,0,w,h)
    for(let j=0;j<6;j++) for(let i=0;i<24;i++) {
      const intensity = sin(i*173.8+j*77)
      g.fillStyle=intensity>.79 ? '#6fb5ee' : intensity<-.7 ? '#5b437e' : '#202c4b'
      g.fillRect(i*32+1,j*64+4,29,39)
      g.fillStyle='#0c122d88'
      g.fillRect(i*32+1,j*64+12,29,10+14*intensity)
      g.fillStyle='#000819'
      g.fillRect(i*32,j*64+45,32,11)
    }
  }))
  for(let level=0;level<5;level++) {
    const z=120-level*60, y=12*level, color=tints[level]
    for(const s of sides) {
      // Route markers with an open centre to frame the rider and the skyline.
      const x=s*(level===4 ? 20 : 8.6)
      const v=z-9
      const h = level===4 ? 17 : 7.6
      box(x,y+h/2,v,.95,h,1.1,ink,metal)
      solids.push({x,z:v,w:.95,d:1.1,h:y+h})
      box(x,y+h*.5,v+.58,.25,h-.22,.09,hot(color),light)
      box(x,y+h-.5,v,1.17,.25,1.27,hot(color),light)
      panel(x,y+h-1,v+.75,4,8,0,color,glow)
      const u=x+s*3.33
      box(u,y+h-2.1,v,6,.23,1.2,ink,metal)
      box(u,y+h-.34,v,6,.23,.91,ink,metal)
      panel(u,y+h-1.3,v+.65,6.1,3.05,0,0xffffff,signs[level])
      panel(u,y+h-1.3,v-.65,6.1,3.05,PI,0xffffff,signs[level])
      if (level===4) continue
      for (const a of [25,75]) {
        const b= a*s, width=15+(level+a/25)%3*1.7
        const height=14+((level*3+a/25+(s>0?3:0))%5)*2
        const mid=z-30
        box(b,y+height/2,mid,width,height,15,ink,metal)
        solids.push({x:b,z:mid,w:width,h:y+height,d:15})
        k.registerHeight(b,mid,width,15,0,()=>y+height)
        for(const r of sides) {
          panel(b,y+height/2,mid+r*7.52,width-.25,height-.2,0,0xffffff,facade)
          panel(b+r*(width/2+.02),y+height/2,mid,14.9,height-.19,PI/2,0xffffff,facade)
          box(b+r*(width/2-.32),y+height/2,mid+7.58,.3,height,.22,hot(color),light)
          box(b,y+height-.25,mid+r*7.61,width,.23,.23,hot(color),light)
        }
        if (s>0 && a===25 || s<0 && a===75) {
          // Rooftop aerials and recessed mechanical cladding alternate
          // with the neighbouring route boards.
          for (let j=0;j<3;j++) {
            const u=b-3+j*3
            box(u,y+height/2,mid+7.68,1.7,height,.33,ink,metal)
            for (let n=0;n<5;n++)
              box(u,y+height-1-j*1.3-n*.74,mid+7.88,1.36,.36,.08,hot(color),light)
          }
          continue
        }
        const boardY=y+height*.55
        box(b,boardY,mid+7.71,width*.84,width*.43,.4,ink,metal)
        panel(b,boardY,mid+7.94,width*.82,width*.41,0,0xffffff,signs[level+1])
        panel(b,boardY,mid+8,width*1.6,width,0,tints[level+1],glow)
      }
      // Broken rings form a gateway over each transfer, with no crossbar
      // in the rider's flight path.
      for(let j=0;j<19;j++) {
        const p=n=>[s*(2+7*cos(n*.069)),y+1+10*sin(n*.069),z-21]
        if(j%5===4) continue
        rod(p(j),p(j+1),.21,ink,metal,6)
        const lamp = n => { const a=p(n); a[2]+=.2; return a }
        rod(lamp(j),lamp(j+1),.095,hot(color),light,6)
      }
      solids.push({x:9*s,z:z-21,w:1,d:1,h:y+2})
      box(9*s,y+.6,z-21,1,1.2,1,ink,metal)
    }
  }
}
