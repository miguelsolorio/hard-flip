import * as T from 'three'
import { sonarEcho } from './reefEcho.js'

const { sin, cos, PI, pow } = Math
const tau = 2 * PI
const sides = [-1, 1]

// One continuous foil per ray. Broad pectoral fins taper into the body,
// then sweep aft at the tips. The stroke travels from the shoulders out,
// lagging on the trailing edge. The tail follows a separate travelling wave.
function manta(k, phase) {
  const { poly, rod, group, unlit, skyUniforms } = k
  const skin = unlit(null)
  skin.customProgramCacheKey = () => 'manta'
  skin.onBeforeCompile = shader => {
    shader.uniforms.clock = skyUniforms.seconds
    shader.uniforms.phase = { value: phase }
    shader.vertexShader = 'uniform float clock, phase;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `
      #include <begin_vertex>
      float t = clock * 1.28 + phase;
      float u = abs(position.x) / 10.;
      float angle = .244 * u * sin(t - 1.9*u - .13*position.z);
      transformed.x *= cos(angle);
      transformed.y += abs(position.x)*sin(angle) - u*u*.28;
      float tail = max(0.,position.z-4.);
      transformed.x += tail*.088*sin(.88*t-.53*tail);
      transformed.y += tail*.052*cos(t-.42*tail);
    `)
  }
  const animal = group(() => {
    for (const s of sides) {
      function wing(u, v, side) {
        const head = -3.5 + 4.55*pow(u,1.35)
        const tail = 4.67 - 4.74*pow(u,.68) + 1.12*u*u
        const z = head + (tail-head)*v
        const mass = (1.09*pow(1-u,6) + .46*(1-u)) * pow(Math.max(0,sin(PI*v)),.67)
        return [s*u*10, .08 - v*.31 + side*mass, z]
      }
      for (const face of sides) {
        for (let i = 0; i < 28; i++) {
          for (let j = 0; j < 16; j++) {
            const P = (a,b) => wing((i+a)/28, (j+b)/16, face)
            const rim = i >= 26 || j === 15 || j === 0
            const ink = face === 1 ? (j < 4 && i < 5 ? 0x407c92 : 0x0a304c) :
              rim ? 0x0a4359 : i>19 || j>12 ? 0x39788c : 0x99dfdb
            poly([P(0,0), P(1,0), P(1,1), P(0,1)],ink,skin)
          }
        }
      }
      // Paired rolled cephalic lobes, eyes and five gill slits.
      const horn = t => [s*(1.16+.26*sin(PI*t)),.11-.38*sin(PI*t),-2.5-2.9*t]
      for (let i=0;i<9;i++) {
        const r = j => .57-.052*j
        rod(horn(i/9),horn((i+1)/9),r(i),0x163f57,skin,10,r(i+1))
      }
      const eye = [s*1.63,.02,-2.89]
      rod([s*1.15,.05,-2.84],eye,.41,0x07394d,skin,10,.29)
      rod(eye,[s*1.77,.02,-2.89],.27,0xbbe8ca,skin,10,.12)
      rod([s*1.77,.02,-2.89],[s*1.79,.02,-2.89],.125,0x071e37,skin,10,0)
      for (let j=0; j<5; j++) {
        const v = .24 + j*.061
        const gill = t => {
          const p = wing(.038+.135*t,v+.036*sin(PI*t),-1)
          p[1] -= .04
          return p
        }
        for(let i=0;i<6;i++) rod(gill(i/6),gill((i+1)/6),.045,0x0c5363,skin,4)
      }
      // Pale photophores mark the leading edge, still readable in silhouette.
      for(let i=0; i<13; i++) {
        const u = .2 + i*.053
        const a = wing(u,.16,-1), b = wing(u,.16,1)
        rod([a[0],a[1]-.056,a[2]],[b[0],b[1]+.056,b[2]],.089,0x8effeb,skin,7)
      }
    }
    for (let j=0; j<18; j++)
      rod([0,-.16,3.5+j*.58],[0,-.16,3.5+(j+1)*.58],.14-.0069*j,0x062f41,skin,6,.14-.0069*(j+1))
  })
  animal.name = 'Overhead'
  animal.children.forEach(mesh => mesh.geometry.boundingSphere = new T.Sphere(new T.Vector3(),17))
  return animal
}

function shoal(k, n) {
  const { poly, rand } = k
  const light = k.unlit(null)
  light.onBeforeCompile = shader => {
    shader.uniforms.clock = k.skyUniforms.seconds
    shader.vertexShader = 'uniform float clock;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `
      #include <begin_vertex>
      // uv.x stores the distance along each fish, uv.y its swimming phase.
      transformed.x += .19*uv.x*uv.x*sin(clock*7.6 + uv.y - uv.x*2.8);
    `)
  }
  const school = k.group(() => {
    for (let i=0; i<42; i++) {
      const t = rand()*tau, r = Math.sqrt(rand())
      const z = 30*(rand()-.5), x = 4.3*cos(t)*r+3*sin(.18*z), y = 3.3*r*sin(t)+.13*z
      const size = .57+rand()*.84
      const P = (a,b,c) => [x+a*size,y+b*size,z+c*size]
      const fin = (points, ink) => poly(points,ink,light,
        points.map(p => [((p[2]-z)/size+1)/2.17,t]))
      const nose = P(0,0,-1), tail = P(0,0,.65)
      const color = (n+i)%4 === 0 ? 0xffb344 : n%2 ? 0x0b415b : 0x86e8e1
      for(const s of sides) {
        const gill = P(s*.16,0,-.3)
        fin([nose,P(0,.32,-.23),tail,gill],color)
        fin([nose,P(0,-.29,-.32),tail,gill],0x328ea2)
        fin([tail,P(0,.27*s,1.17),P(0,0,.99)],color)
      }
    }
  })
  school.name = 'Overhead'
  return school
}

export function reefLife(k) {
  // Elliptical paths are entirely outside the glass. The north circuit
  // crosses the central run at the start and returns over the deep basin.
  const paths = [
    [manta(k,1), 0,-117, 60,24, 30,2.08, .074, -.1],
    [manta(k,3), 0,-123, 67,24, 31,1.22, .074, -.62],
    [manta(k,5), 20,88, 72,43, 28,1.38, -.063,.52],
  ]
  sonarEcho(k,paths[0][0])
  for (let i=0;i<9;i++) {
    const x = (i%3-1)*87, z = Math.floor(i/3)*92-92
    paths.push([shoal(k,i),x,z,52,35,28+i%3*3,1,(i%2?-.1:.1),i*1.53])
  }
  k.animated.push(() => {
    const t = k.ride.clock
    for (const [part,x,z,w,d,h,scale,speed,phase] of paths) {
      const a = t*speed + phase
      part.position.set(x+w*sin(a), h+1.68*cos(3*a), z+d*cos(a))
      part.rotation.set(.08*sin(t*.68+phase), Math.atan2(-w*cos(a)*speed,d*sin(a)*speed),
        .071*cos(a)+.049*sin(t*.72+phase), 'YXZ')
      part.scale.setScalar(scale)
    }
  })
}
