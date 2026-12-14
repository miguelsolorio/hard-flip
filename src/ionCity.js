// Neo Seoul, seen from the five terraces. The curb tracks the actual deck
// profile. The tower facades sit outside the collision boundary.
import { coachwork } from './vehicles.js'
import { Group, Color } from 'three'

const { PI, sin, cos, abs } = Math
const sides = [-1, 1], tau = PI * 2
const pink = 0xff2766, ice = 0x39f8ff, amber = 0xffab39, purple = 0x917aff
const ink = 0x0a0d23, steel = 0x252b49
const luminous = c => new Color(c).multiplyScalar(2.1)

function curtainWall({ unlit, canvas, rand }) {
  // Vertical reflections, recessed mullions, desk lights and blinds. Repeat
  // in metres, with a different offset on every face of a building.
  return unlit(canvas(768, 1536, (g,w,h) => {
    g.fillStyle = '#0b1024'
    g.fillRect(0,0,w,h)
    for (let row=0; row<48; row++) {
      const y = row*32
      const color = ['#64dafe','#bca4ff','#6092fe','#ffb67e','#83fff9'][Math.floor(rand()*5)]
      const office = rand()
      for (let x=0; x<w; x+=12) {
        const intensity = .16 + .23*cos(x*.055) + .22*sin(x*.022)
        g.fillStyle = '#303c6d'
        g.globalAlpha = .24 + Math.max(0,intensity)
        g.fillRect(x+1,y+3,11,26)
        if (row%8 === 0 || rand() > office*.72) continue
        g.fillStyle = color
        g.globalAlpha = .07 + rand()**3*.86
        const shade = Math.floor(rand()*10)
        g.fillRect(x+1,y+6+shade,10,20-shade)
        g.fillRect(x+1,y+6+shade,10,3)
        g.fillStyle = '#04051d'
        g.fillRect(x+1,y+24-rand()*6,4,7)
      }
      g.globalAlpha = 1
      g.fillStyle = row%8 ? '#1f2f50' : '#05071b'
      g.fillRect(0,y,w,row%8 ? 1 : 12)
    }
  }, true))
}

// One atlas with a hand-drawn tiger, a waveform and the ion beam.
function screens({ unlit, canvas }) {
  return unlit(canvas(1536, 1024, (g) => {
    for (let i=0; i<3; i++) {
      g.save()
      g.translate(512*i,0)
      const color = ['#ff316f','#42fff1','#ffc535'][i]
      const grad = g.createLinearGradient(0,0,0,1024)
      grad.addColorStop(0,'#090833')
      grad.addColorStop(.67,['#900d64','#006089','#a62c4d'][i])
      grad.addColorStop(1,'#100832')
      g.fillStyle=grad
      g.fillRect(0,0,512,1024)
      g.strokeStyle=g.fillStyle=g.shadowColor=color
      g.shadowBlur=14
      g.lineWidth=6
      g.strokeRect(14,14,484,996)
      g.textAlign='center'
      g.font='44px Anton, sans-serif'
      g.fillText(['NIGHT  //  CLUB','HI-FI    98.8','NEO  SEOUL'][i],256,97)
      g.lineWidth=18
      g.lineJoin='round'
      const trace=(...points)=>{
        g.beginPath()
        for (const [x,y] of points) g.lineTo(x,y)
        g.stroke()
      }
      g.translate(256,364)
      if (!i) {
        for (const s of sides) {
          g.save()
          g.scale(s,1)
          trace([0,-128],[90,-110],[174,-167],[152,-34],[191,54],[85,143],[0,176])
          trace([8,-46],[62,-91])
          trace([55,-26],[135,-62])
          trace([131,79],[85,58],[154,35])
          trace([0,85],[36,62],[0,62])
          g.strokeStyle='#fffad4'
          trace([25,30],[79,13],[115,-14])
          g.restore()
        }
      } else if (i===1) {
        for (let j=-6; j<=6; j++) {
          const r=25+136*cos(j*1.23)**2
          trace([j*29,-r],[j*29,r])
        }
      } else {
        for (let j=0; j<3; j++) {
          g.beginPath()
          g.ellipse(0,0,66,165,PI*j/3,0,tau)
          g.stroke()
        }
        g.fillRect(-18,-18,36,36)
      }
      g.fillStyle='#fffcf3'
      g.font='178px Anton, sans-serif'
      g.fillText(['TIGER','PULSE','ION'][i],0,391,440)
      g.font='73px Anton, sans-serif'
      g.fillText(['AFTER  DARK','RADIO','SPIRE'][i],0,490,425)
      g.fillStyle=color
      for (let j=0; j<44; j++) g.fillRect(-215+10*j,545,j%3?4:8,45)
      g.restore()
    }
    g.fillStyle='#09063230'
    for (let y=1;y<1024;y+=6) g.fillRect(0,y,1536,2)
  }))
}

export function ionCity(k) {
  const { poly, panel, box, rod, light, glow, rand, deckHeight } = k
  const glass = curtainWall(k), ads = screens(k)
  // Draw the neon tubing for 서울 explicitly so that local font coverage
  // cannot change the lettering in the offline build.
  const seoul = k.unlit(k.canvas(256,768,g=>{
    g.fillStyle='#100822'
    g.fillRect(0,0,256,768)
    g.strokeStyle=g.shadowColor='#ff275f'
    g.shadowBlur=20
    g.lineWidth=6
    g.strokeRect(9,9,238,750)
    g.lineWidth=18
    g.lineCap='round'
    g.lineJoin='round'
    g.strokeStyle='#ffb2c5'
    g.beginPath()
    g.moveTo(100,103)
    g.quadraticCurveTo(100,222,43,278)
    g.moveTo(89,195)
    g.lineTo(151,273)
    g.moveTo(207,83)
    g.lineTo(207,312)
    g.moveTo(207,176)
    g.lineTo(149,176)
    g.stroke()
    g.shadowColor='#37cfff'
    g.strokeStyle='#a2fffd'
    g.beginPath()
    g.ellipse(128,421,62,37,0,0,tau)
    g.moveTo(38,500)
    g.lineTo(218,500)
    g.moveTo(128,500)
    g.lineTo(128,539)
    g.moveTo(58,575)
    g.lineTo(198,575)
    g.lineTo(198,621)
    g.lineTo(58,621)
    g.lineTo(58,667)
    g.lineTo(198,667)
    g.stroke()
  }))
  const palette = [pink,ice,purple,amber,ice]
  function tower(x,z,w,d,h,i,near) {
    const color = palette[i % palette.length]
    const cut = Math.min(w,d)*[.25,.145,.32,.19][i%4]
    const corners = [
      [-w/2+cut,d/2],[w/2-cut,d/2],[w/2,d/2-cut],[w/2,-d/2+cut],
      [w/2-cut,-d/2],[-w/2+cut,-d/2],[-w/2,-d/2+cut],[-w/2,d/2-cut],
    ]
    const bottom = -100, offset = rand()
    for (let j=0; j<8; j++) {
      const a = corners[j], b = corners[(j+1)%8]
      const A = (y,f=1) => [x+a[0]*f,y,z+a[1]*f]
      const B = (y,f=1) => [x+b[0]*f,y,z+b[1]*f]
      const u = offset + Math.hypot(b[0]-a[0],b[1]-a[1])/92
      const v = (h-bottom)/157
      poly([A(bottom),B(bottom),B(h),A(h)],j%2 ? 0x9291d9 : 0xffffff,glass,
        [[offset,0],[u,0],[u,v],[offset,v]])
      poly([A(h),B(h),[x,h,z]],steel,light)
      const band = (lo,hi,c) => poly([A(lo,1.005),B(lo,1.005),B(hi,1.005),A(hi,1.005)],c,light)
      band(h-1,h,color)
      if (!near) continue
      for (let y=h-7; y>bottom+19; y-=24) {
        // A projecting slab with a dark soffit gives each mechanical
        // storey real parallax. Stop short of the illuminated billboards.
        poly([A(y),B(y),B(y,1.011),A(y,1.011)],ink,light)
        poly([A(y,1.011),B(y,1.011),B(y+1.94,1.011),A(y+1.94,1.011)],ink,light)
        poly([A(y+1.94,1.011),B(y+1.94,1.011),B(y+2),A(y+2)],0x40577c,light)
        if (!(j%2)) for (const lift of [.35,.94,1.51])
          poly([A(y+lift,1.012),B(y+lift,1.012),B(y+lift+.13,1.012),A(y+lift+.13,1.012)],steel,light)
        if (j%2) band(y+2,y+2.5,color)
      }
      if (j%2) {
        const p = (f,y,r=1.01) => [x+(a[0]*(1-f)+b[0]*f)*r,y,z+(a[1]*(1-f)+b[1]*f)*r]
        poly([p(.36,-25),p(.64,-25),p(.64,h),p(.36,h)],ink,light)
        poly([p(.47,h*.35,1.015),p(.53,h*.35,1.015),p(.53,h-2,1.015),p(.47,h-2,1.015)],luminous(color),light)
      }
    }
    // The crown is a sequence of glazing rings. Shear some profiles
    // sideways and cut others on a slope so towers read across the valley.
    // Leave the forked solar transmitter in its original clear airspace.
    if (x!==0 || z!==-201) {
      const form = Math.floor(w*17+abs(z))%4
      const lean = x<0 ? 1 : -1
      const rise = (near ? 16 : 11)+i%5*2.4
      // height, footprint, lateral shift, roof slope
      const rings = [
        [[0,.98,0,0],[.31,.91,0,0],[1,.56,.14,.44]],
        [[0,.86,0,0],[.56,.86,0,0],[.59,.61,0,0],[.86,.61,0,0],[1,.33,0,0]],
        [[0,1,0,0],[.53,.82,-.06,0],[1.33,.24,-.24,0]],
        [[0,.94,0,0],[.22,.79,.04,0],[.58,.79,.04,-.31]],
      ][form]
      const point = ([a,b],[height,scale,shift,slope],dy=0) =>
        [x+a*scale+shift*w*lean,h+rise*(height+slope*lean*a/w)+dy,z+b*scale]
      const last=rings.at(-1)
      const center=point([0,0],last)
      for(let j=0;j<8;j++) {
        const a=corners[j], b=corners[(j+1)%8]
        const span=Math.hypot(b[0]-a[0],b[1]-a[1])/92
        for(let m=1;m<rings.length;m++) {
          const l=rings[m-1], r=rings[m]
          const A=point(a,l), B=point(b,l), C=point(b,r), D=point(a,r)
          const ledge=m===rings.length-1 || form===1
          const sill=ledge ? .45 : .12
          // Project by elevation so the lit floors stay level beneath
          // diagonal coping. Recess the glass behind the luminous rim.
          if (form===1 && m===2) poly([A,B,C,D],steel,light)
          else poly([A,B,C,D],j%2 ? 0x9291d9 : 0xffffff,glass,
            [[offset,A[1]/157],[offset+span,B[1]/157],[offset+span,C[1]/157],[offset,D[1]/157]])
          const rim = m===rings.length-1 ? r : [r[0],r[1]+.008,r[2],r[3]]
          poly([point(a,rim),point(b,rim),point(b,rim,sill),point(a,rim,sill)],ledge ? color : steel,light)
          if (near && j%2 && form!==1) rod(A,D,.195,steel,light,4)
        }
        poly([point(a,last,.45),point(b,last,.45),[center[0],center[1]+.45,z]],ink,light)
      }
      if (form===1 || form===2) {
        const [u,base]=center
        const y=base+9+i%4*3
        rod(center,[u,y,z],1.24,steel,light,6,.19)
        box(u,y,z,.74,1,.74,luminous(pink),light)
        panel(u,y,z,8,8,0,pink,glow)
      }
    }
    if (!near) return
    const side = abs(x)>140 && abs(z)<158
    const angle = side ? Math.sign(x)*PI/2 : z>0 ? PI : 0
    const width = Math.min(23,(side?d:w)*.7)
    const id = (i + (x>0 ? 1 : 0))%3
    const px= x-sin(angle)*((side?w:d)/2+.63), pz=z+cos(angle)*((side?w:d)/2+.63)
    // Carry the flat screen across chamfers on a solid, recessed backplate.
    const screenWidth=i%3===1 ? 13 : width
    const screenHeight=i%3===1 ? 39 : width*2
    const screenY=i%3===1 ? h-23 : h-width-5
    box(px+sin(angle)*.48,screenY,pz-cos(angle)*.48,
      side ? .82 : screenWidth+.46,screenHeight+.52,side ? screenWidth+.46 : .82,ink,light)
    if (i%3===1) {
      panel(px,h-23,pz,13,39,angle,luminous(0xffffff),seoul)
      return
    }
    panel(px,h-width-5,pz,width,width*2,angle,0xffffff,ads,
      [[id/3,0],[(id+1)/3,0],[(id+1)/3,1],[id/3,1]])
    panel(px-sin(angle)*.14,h-width-5,pz+cos(angle)*.14,width*2.3,width*4,angle,[pink,ice,amber][id],glow)
  }
  for (const s of sides) {
    for (let i=-3; i<=3; i++) {
      const z = i*45
      tower(s*(162+rand()*17),z,28+rand()*15,32+rand()*10,deckHeight(z)+26+rand()*77,i+4+s,true)
    }
    for (let i=-2; i<=2; i++) {
      if (s===-1 && !i) continue
      tower(i*52,s*(192+rand()*24),37+rand()*10,30+rand()*17,deckHeight(s*150)+18+rand()*76,i+6-s,true)
    }
  }
  for (let i=0; i<49; i++) {
    const a=tau*i/49, r=265+rand()*34
    tower(cos(a)*r, sin(a)*r, 18+14*rand(),24+10*rand(),24+rand()**2*137,i,false)
  }

  // Broadcast mast with a striped artificial sun suspended between its forks.
  const z=-201
  tower(0,z,44,38,65,3,false)
  for (const s of sides) {
    rod([s*16,61,z],[s*25,121,z],4,steel,light,8,1)
    rod([s*16,62,z+4],[s*25,121,z+1],.57,luminous(ice),light,8,.26)
    rod([s*25,121,z],[s*25,155,z],.9,steel,light,6,.12)
    panel(s*25,155,z,12,12,0,pink,glow)
    rod([s*25,147,z],[s*25,155,z],.29,luminous(pink),light)
  }
  const sun=k.unlit(k.canvas(640,640,g=>{
    const gradient=g.createLinearGradient(0,0,0,640)
    gradient.addColorStop(0,'#fff090')
    gradient.addColorStop(.42,'#ff692c')
    gradient.addColorStop(.8,'#ff0862')
    gradient.addColorStop(1,'#ff39ff')
    g.fillStyle=gradient
    g.beginPath()
    g.arc(320,320,313,0,tau)
    g.fill()
    for(let j=0; j<12; j++) g.clearRect(0,285+30*j,640,j*1.8+2)
  }), {alphaTest:.4})
  panel(0,90,z,39,39,0,luminous(0xffffff),sun)
  panel(0,90,z+1,94,94,0,0xff423b,glow)
  for(let j=0;j<96;j++) {
    const p=i=>[21.5*cos(tau*i/96),90+21.5*sin(tau*i/96),z]
    if (j%8!==7) rod(p(j),p(j+1),.24,amber,light,4)
  }

  for (const s of sides) {
    const y = deckHeight(s*152)
    box(0,y-46,s*152.53,252,93,1,ink,light)
    box(0,y+.49,s*152.53,252,.08,1.01,s===1?pink:ice,light)
    for(let j=-152;j<152;j++) {
      const p=(a,b,h)=>[s*(125+a),deckHeight(j+b)+h,j+b]
      poly([p(0,0,-.2),p(0,1,-.2),p(0,1,.48),p(0,0,.48)],steel,light)
      poly([p(0,0,.48),p(0,1,.48),p(0,1,.56),p(0,0,.56)], j%12?ice:pink,light)
      poly([p(0,0,.56),p(0,1,.56),p(1,1,.56),p(1,0,.56)],ink,light)
      poly([p(1,0,-120),p(1,1,-120),p(1,1,.56),p(1,0,.56)],ink,light)
    }
  }
  k.flush()
  // The traffic lanes close on themselves high above the deck. Bank the cars
  // slightly on their turns, with paired thruster trails in the slipstream.
  const { shell, finish } = coachwork(k)
  const point = (u,y,v) => [u,y,v]
  for (let i=0;i<7;i++) {
    const car = new Group(), color = i%2 ? amber : ice
    car.name = 'Ion commuter'
    const paint = [0x738aa9,0xd4a261,0x93709d][i%3]
    // Taper both ends of the hull and close the belly seen from below.
    shell(point,[
      [-.39,-2.12,2,.62,.46,-1.4],[-.31,-2.41,2.54,.877,.5,-.83],
      [-.08,-2.58,2.83,1.018,.63,-.08],[.042,-2.62,2.855,1.033,.657,.18],
      [.193,-2.579,2.627,.96,.587,.65],[.278,-2.43,2.21,.83,.56,1.42],
    ],j=>j===1||j===3 ? steel : paint)
    // Close the underside on the same quarter-circle tangents as shell().
    const belly = []
    for (let corner=0;corner<4;corner++) for (let j=0;j<=4;j++) {
      const a = (corner+j/4)*PI/2
      belly.push([(corner===0||corner===3 ? 1.54 : -1.66)+.46*cos(a),
        -.39, (corner<2 ? .16 : -.16)+.46*sin(a)])
    }
    for (let j=0;j<belly.length;j++) poly([[0,-.39,0],belly[j],belly[(j+1)%belly.length]],steel,light)
    shell(point,[
      [.265,-2.06,1.94,.858,.508,.29],[.32,-1.92,1.82,.826,.485,.38],
      [.76,-1.029,.886,.673,.39,.89],[.831,-.84,.731,.581,.341,1.34],
      [.88,-.62,.495,.392,.23,1.56],
    ],(level,j)=>level===2 && j!==2 ? 0x172c43 : level===1 ? ink : paint)
    for (const s of sides) {
      const p = (x,y,z) => [x,y,s*z]
      rod(p(-.21,.31,.83),p(-.27,.775,.67),.038,steel,finish,5)
      rod(p(-1.45,.314,.835),p(1.34,.314,.835),.023,color,light,5)
      // Lightning strips follow the belt line into the raked nose.
      const path = [[-1.91,1.058],[2.198,1.058]]
      for (let j=1;j<=4;j++) path.push([2.198+.682*sin(j*PI/8),.376+.682*cos(j*PI/8)])
      for (let j=1;j<path.length;j++) {
        const pt = (n,t) => p(path[n][0],.009+t*.058,path[n][1])
        poly([pt(j-1,-1),pt(j,-1),pt(j,1),pt(j-1,1)],j>2?luminous(ice):color,light)
      }
      // Ringed propulsion ducts, vanes and rear position lights.
      const nozzle = x => p(x,-.034,.81)
      rod(nozzle(-1.061),nozzle(-2.53),.142,paint,finish,16,.379)
      rod(nozzle(-2.53),nozzle(-2.8),.379,steel,finish,16,.331)
      rod(nozzle(-2.8),nozzle(-2.84),.331,0xb4bfd2,finish,16,.302)
      rod(nozzle(-2.84),nozzle(-2.768),.302,ink,light,16,.217)
      rod(nozzle(-2.769),nozzle(-2.787),.217,luminous(pink),light,16,.14)
      rod(nozzle(-2.787),nozzle(-2.726),.14,0x78204d,light,16,0)
      for (let j=0;j<5;j++) {
        const u = -2.12+j*.142
        rod(p(u,.161,1.003),p(u+.132,.249,.803),.039,ink,finish,5)
      }
      rod(p(-2.642,.161,0),p(-2.642,.161,.51),.041,pink,light,6)
      panel(-4,0,s*.84,9,1.65,0,pink,glow)
    }
    k.flush(car)
    car.scale.setScalar(1.4)
    k.scene.add(car)
    let time=0
    k.animated.push(dt=>{
      time+=dt
      const dir=i%2?1:-1
      const a=i*tau/7+dir*(.115+.009*i)*(k.ride.clock??time)
      car.position.set(134*cos(a),66+4*i+4*sin(2*a),163*sin(a))
      car.rotation.y=Math.atan2(-163*dir*cos(a),-134*dir*sin(a))
      car.rotation.z=.09*dir*cos(a*2)
    })
  }
}
