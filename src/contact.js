import { railSound } from './railSound.js'
import * as T from 'three'
import {spotAt} from './districts.js'

// Rideable contact surfaces. The centre of a district can be a ramp while
// its perimeter is plain pavement.
export function contactAt(park, location, s) {
  const type = park.spots[spotAt(s.x,s.z)].type
  if (s.mode === 'grind') return railSound.get(s.railContact) || 'metal'
  if (location === 2 && s.y < .04) return 'water'
  if (location === 6) {
    if (Math.abs(s.x)<=3.6 && s.z>=-36 && s.z<=9) return 'steel'
    if (Math.abs(s.x)<=19.5 && s.z>=-79 && s.z<=-43) return 'sand'
    return s.y>.1?'pavement':'wood'
  }
  if (location === 7 || (s.y > .08 && ['container','girders','conveyor'].includes(type))) return 'steel'
  if (park.lightPreset === 1 && location !== 5 && s.y > .02) return 'wood'
  return 'pavement'
}

export function createSpray(scene) {
  const data = new T.BufferAttribute(new Float32Array(72*3),3)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position',data)
  const mat = new T.PointsMaterial({color:0xbfe3fa,size:.054,transparent:true,opacity:.67,depthWrite:false})
  const spray = new T.Points(geometry,mat)
  spray.frustumCulled = false
  scene.add(spray)
  const drops = []
  return {
    update(dt,s) {
      if (s.surface === 'water' && (s.mode==='ride' || s.mode==='manual') && s.speed>2) {
        const c = Math.cos(s.yaw), u = Math.sin(s.yaw)
        for (let i=0;i<Math.min(24,dt*11*s.speed)&&drops.length<72;i++) {
          const side = (i%2?1:-1)*(.25+Math.random()*1.3)
          drops.push({x:s.x-u*.25+c*side*.08,z:s.z+c*.25+u*side*.08,
            dx:side*c-u*1.4,dz:side*u+c*1.4,y:.04,dy:.85+Math.random()*s.speed*.18})
        }
      }
      let n=0
      for (let i=drops.length-1;i>=0;i--) {
        const p = drops[i]
        // Distribute newly emitted drops across a long frame, too.
        const step = p.y===.04 ? Math.random()*dt : dt
        p.x += p.dx*step
        p.z += p.dz*step
        p.y += p.dy*step - 4.9*step*step
        p.dy -= 9.8*step
        if (p.y<=0) drops.splice(i,1)
        else data.setXYZ(n++,p.x,p.y,p.z)
      }
      spray.visible = n>0
      geometry.setDrawRange(0,n)
      data.needsUpdate = true
    },
    dispose() { geometry.dispose(); mat.dispose() },
  }
}

export function createNegative(park,i,event) {
  const room = park.props.rooms[0]
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 180
  const g = canvas.getContext('2d')
  g.fillStyle = '#081926'
  g.fillRect(0,0,256,180)
  g.fillStyle = '#62ffec'
  for (let x=8;x<250;x+=22) for (const y of [6,160]) g.fillRect(x,y,15,13)
  g.fillRect(10,26,236,126)
  g.fillStyle = '#113444'
  g.font = '82px Anton'
  g.fillText('HF / 0'+(i+1),22,128,212)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const strip = new T.Sprite(new T.SpriteMaterial({map,toneMapped:false}))
  strip.scale.set(1.3,.92,1)
  strip.position.set(room.x,1.2,room.z+3)
  park.scene.add(strip)
  return {
    update(s) {
      if (!strip.visible) return
      strip.position.y = 1.14+.15*Math.sin(3*s.time)
      strip.material.rotation = -.14+.08*Math.sin(s.time)
      if (s.room===room && s.mode!=='bail' && Math.abs(s.z-strip.position.z)<1.7 && Math.abs(s.x-room.x)<1.6) {
        strip.visible=false
        event('negative',{})
      }
    },
    dispose(){ map.dispose(); strip.material.dispose() },
  }
}
