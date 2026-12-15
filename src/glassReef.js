import { specimenTanks } from './reefTanks.js'
import { reefLife } from './reefLife.js'
import { rippleLight } from './reefLight.js'
// Ocean observatory under a shallow tropical lagoon. All scenery is local
// geometry. A single park clock drives the light, schools and rail response.
const mint = 0x55ffda, paint = 0x123e51, white = 0xb2d6da
const { PI, sin, cos } = Math

export function glassReef(k) {
  const { scene, surface, floor, surround, ride, skyUniforms, animated } = k
  scene.fog.color.setHex(0x075072)
  scene.fog.density = .0074
  for (const light of scene.children) {
    if (light.isHemisphereLight) {
      light.color.setHex(0xb6fcff)
      light.groundColor.setHex(0x6c9cc9)
      light.intensity = 1.18
    }
    if (light.isDirectionalLight && !light.castShadow) light.color.setHex(0x54ede2)
    if (light.isPointLight) light.color.setHex(light.position.x > 0 ? 0xff9354 : 0x34ffca)
  }
  animated.push(() => { skyUniforms.seconds.value = ride.clock })
  rippleLight(k)
  surface(0,0,252,306,floor)
  surround(paint, mint)
  vault(k)
  nursery(k)
  sonar(k)
  reefLife(k)
  specimenTanks(k)
}

// The arch feet sit beyond the chase camera at full reach. Fine mullions
// connect them in perspective, leaving the animal silhouettes uninterrupted.
function vault(k) {
  const { rod, box, light, metal, group } = k
  const sides = [-1,1]
  const frame = 0x071d34
  const canopy = group(() => {
    for (let i=-4;i<=4;i++) {
      const z = 41*i
      const arch = (x, dz=0, h=0) => [x, 18-8*(x/137)**4+h,z+dz]
      for(let j=-10; j<10; j++) {
        const a = j*13.7, b = (j+1)*13.7
        if (i!==-1 || j < -2 || j >= 2) {
          rod(arch(a),arch(b),.23,frame,metal,8)
          rod(arch(a,0,-.16),arch(b,0,-.16),.083,j%4?0x147a8c:mint,light)
        }
        if(i%2 === 0) {
          rod(arch(a,0,.66),arch(b,0,.66),.11,paint,metal)
          for(const s of sides) rod(arch(a+6.85,.0,.66),arch(a+6.85+s*6.85),.045,white,metal)
        }
        if (i<4 && j%2) {
          let from=0, to=41
          if (Math.abs(j)===1) {
            const rim=34*Math.sqrt(.75)
            if (i===-2) to=41-rim
            if (i===-1) from=rim
          }
          rod(arch(a,from),arch(a,to),.051,paint,metal)
        }
      }
    }
    // An oval observation window interrupts the central roof beam. Let
    // the rider see the ray's silhouette through it on the initial run.
    const rim = (j,h=0) => {
      const t = j*PI/48, x=27.4*cos(t)
      return [x,18-8*(x/137)**4+h,-41+34*sin(t)]
    }
    for(let j=0;j<96;j++) {
      rod(rim(j),rim(j+1),.24,frame,metal,8)
      rod(rim(j,-.2),rim(j+1,-.2),.078,j%8?0x147a8c:mint,light)
    }
    for (const s of sides) rod([0,18,-41+34*s],[0,18,-41+41*s],.16,paint,metal)
  })
  canopy.name='Overhead'
  for(const s of sides) {
    for(let j=-10;j<=10;j++) {
      const x=13.7*j
      const h=18-8*(x/137)**4
      box(x,h/2-1,164*s,.46,h+2,.58,paint,metal)
      box(x,h*.5,163.68*s,.087,h*.76,.08,mint,light)
    }
    for (let j=-8;j<=8;j++) {
      const z=j*20.5
      box(137*s,4,z,.6,12,.68,paint,metal)
      box(136.65*s,5,z,.09,8,.12,mint,light)
    }
    for(const y of [1.5,3,9]) {
      box(0,y,164*s,274,.17,.18,frame,metal)
      box(137*s,y,0,.17,.17,328,frame,metal)
    }
  }
}

function nursery(k) {
  const { rand, poly, rod, solid, light, box, rect } = k
  const kelp = k.unlit(null)
  kelp.onBeforeCompile = shader => {
    shader.uniforms.clock = k.skyUniforms.seconds
    shader.vertexShader = 'uniform float clock;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `
      #include <begin_vertex>
      float a = clock*.89 + position.x*.21 + position.z*.09 - uv.y*2.7;
      transformed.xz += uv.y*uv.y*vec2(1.17*sin(a),.81*cos(.7*a));
    `)
  }
  // Large coral heads are clusters of overlapping shelf plates. Kelp and
  // sea fans break their edges against the sunlit water beyond the windows.
  for (const s of [-1,1]) {
    rect(0,-2.03,192*s,380,80,0x074057,solid)
    rect(151*s,-2,0,51,304,0x103a51,solid)
    for(let j=0; j<60; j++) {
      const across=j%2, u=rand()*358-179, d=rand()*32
      const x=across ? u : (142+d)*s, z=across ? (168+d)*s : u
      const h=3+rand()**2*21, r=3+rand()*7
      const point = (a,b) => {
        const w = r*(1.1-.36*b+.14*sin(a*5+h)+.057*cos(11*a))
        return [x+w*cos(a)+2*b, -2.2+b*h+.57*b*sin(3*a), z+w*sin(a)]
      }
      for (let i=0;i<13;i++) {
        const a = 2*PI*i/13, b=2*PI*(i+1)/13
        poly([point(a,0),point(b,0),point(b,1),point(a,1)],i%3 ? 0x123955 : 0x0d344b)
        poly([point(a,1),point(b,1),[x,h-1,z]],0x0b566a)
      }
      for (let n=0;n<6;n++) {
        const a=rand()*2*PI, p=point(a,rand()*.7+.23)
        const w=rand()*1.7+.6
        const top=[p[0],p[1]+.28,p[2]]
        rod(p,top,.25,0x80334e,solid,8,w)
        rod(top,[top[0],top[1]+.06,top[2]],w,n%3 ? 0xe0575b : 0xff9a51,light,8,0)
      }
      for (let n=0;n<6;n++) {
        const H=4+rand()*13, offset=rand()*5, width=.27+rand()*.48
        const leaf=(t,side) => [x+offset+sin(5*t+offset)+side*width*(1-t*t),h-2.4+t*H,z+1.7*sin(t*3+offset)]
        for(let m=0;m<7;m++) poly([leaf(m/7,-1),leaf(m/7,1),leaf((m+1)/7,1),leaf((m+1)/7,-1)],
          n%2 ? 0x168977 : 0x0d5556,kelp,[[0,m/7],[1,m/7],[1,(m+1)/7],[0,(m+1)/7]])
      }
    }
    // Service bridges at the end windows.
    for (const x of [-110,-50,50,110]) {
      box(x,3,161*s,21,.87,4,paint,solid)
      box(x,3.04,158.92*s,20,.16,.2,0xff8352,light)
      for (const a of [-1,1]) box(x+a*7,.35,161*s,1.6,5.3,2,paint)
    }
  }
}

function sonar(k) {
  const { canvas, unlit, rect, light, metal, rod } = k
  const chart = unlit(canvas(1024,1024,(g,w,h) => {
    g.translate(w/2,h/2)
    const circle=(r,c,width=1) => {
      g.strokeStyle=c
      g.lineWidth=width
      g.beginPath(); g.arc(0,0,r,0,PI*2); g.stroke()
    }
    for(let n=1;n<=6;n++) circle(n*72,'#8bfdea88',n%2 ? 1 : 3)
    circle(449,'#bafaff',8)
    circle(486,'#51d8e0',2)
    for(let j=0;j<120;j++) {
      g.rotate(PI/60)
      g.fillStyle=j%5 ? '#c4fffa' : '#ffaa52'
      g.fillRect(-1.5,452,3,j%5 ? 11 : 28)
      if(j%15===0) g.fillRect(-1,36,2,375)
    }
    g.setLineDash([7,11])
    for(let i=0;i<5;i++) circle(130+66*i,'#68d1d7',3)
    g.fillStyle='#76f7c6'
    g.beginPath()
    g.moveTo(-321,39)
    g.bezierCurveTo(-171,29,-117,-103,-61,-99)
    g.lineTo(-46,-142);g.lineTo(-31,-97);g.lineTo(31,-97);g.lineTo(46,-142);g.lineTo(61,-99)
    g.bezierCurveTo(117,-103,171,29,321,39)
    g.bezierCurveTo(112,39,60,99,9,122)
    g.lineTo(0,290);g.lineTo(-9,122)
    g.bezierCurveTo(-60,99,-112,39,-321,39);g.fill()
  }),{transparent:true,depthWrite:false,opacity:.52})
  rect(0,.02,0,16,16,0xffffff,chart)
  k.animated.push(() => {
    const t = k.ride.clock - k.ride.ping
    chart.opacity = .52 + .46 * Math.exp(-3.5*t)
  })
  for(const s of [-1,1]) {
    for (const z of [-90,-30,30,90]) {
      for(let j=0;j<30;j++) rect((j+.5)*s*3.98,.006,z,2.22,.09,0x288995,light)
    }
    for(let j=0;j<14;j++) {
      rect(7*s,.012,13-j*2,.094,1.56,0x119999,light)
      rect(7.29*s,.011,13-j*2,.38,.09,j%3 ? 0x62a6b3 : 0xff9853,light)
    }
    // Brass instrument housings at each side of the main viewing gallery.
    const x=20*s
    for(const z of [-13,13]) {
      const r=.77
      k.solids.push({x,z,w:1.45,d:1.45,h:7})
      rod([x,0,z],[x,1.2,z],r,paint,metal,14,.53)
      rod([x,1.2,z],[x,7,z],.5,0xff752b,metal,14)
      for(const y of [1.24,5.78,6.32]) rod([x,y,z],[x,y+.17,z],.53,mint,light,16)
      rect(x,.015,z,4,4,0x031322,k.decal)
    }
  }
  const gallery = k.group(() => {
    for (const z of [-13,13]) {
      const P = (t,dy=0) => [20*cos(PI*t),7+8*sin(PI*t)+dy,z]
      for(let j=0;j<48;j++) {
        const a=j/48,b=(j+1)/48
        rod(P(a),P(b),.44,paint,metal,10)
        rod(P(a,-.423),P(b,-.423),.155,j%4?0xffad53:0x084758,light,8)
        rod(P(a,.44),P(b,.44),.12,0xff804c,metal,8)
      }
    }
    for(const s of [-1,1]) rod([20*s,7,-13],[20*s,7,13],.27,paint,metal,8)
  })
  gallery.name='Overhead'
}
