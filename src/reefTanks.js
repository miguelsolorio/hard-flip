// Four sealed specimens on the shoulders of the northbound line. The glass,
// base and collision share a centre. The cap flex and tendrils run on the
// same clock as the rays, including a backwards scrub in Pocket Filmer.
import { AdditiveBlending, FrontSide } from 'three'
const { PI, cos, sin } = Math
const tau = 2*PI

function medusa(k, pigment, phase) {
  const body = k.unlit(null)
  body.customProgramCacheKey = () => 'medusa'
  body.onBeforeCompile = shader => {
    shader.uniforms.clock = k.skyUniforms.seconds
    shader.uniforms.phase = {value:phase}
    shader.vertexShader = 'uniform float clock,phase;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', `
      #include <begin_vertex>
      float t = clock*2.3 + phase;
      float tip = max(0.,-position.y);
      float pulse = pow(.5+.5*cos(t+.72*position.y),2.);
      transformed.xz *= 1.-pulse*.20;
      transformed.y += .22*sin(t) + pulse*.12;
      transformed.xz += tip*vec2(.116*sin(.77*t+tip*1.85),.13*cos(.49*t+tip));
      `)
  }
  return k.group(() => {
    const cap=(t,a) => {
      const r=1.72*sin(t*1.74)*(1+.041*cos(12*a))
      return [cos(a)*r,1.16*cos(t*1.6)+t**4*.12*sin(12*a),sin(a)*r]
    }
    for(let i=0;i<48;i++) {
      const a=tau*i/48, b=tau*(i+1)/48
      for(let j=0;j<10;j++) {
        const hi=j/10,lo=(j+1)/10
        const color=j===9 ? 0xffe9b0 : j===8 ? pigment[2] : i%4===0 ? pigment[1] : pigment[0]
        k.poly([cap(hi,a),cap(lo,a),cap(lo,b),cap(hi,b)],color,body)
      }
      const p=cap(1,a),q=cap(1,b)
      k.poly([p,q,[0,.45,0]],pigment[2],body)
      if (i%2) continue
      const r=i%4 ? .53 : 1.43
      const len=2.1+(1+cos(i*31))*.85
      const strand = t => {
        const w = r*(1-t*.49)+.13*sin(a+t*12)
        return [w*cos(a)+t*.23*sin(t*11+i),.35-t*len,w*sin(a)]
      }
      for(let j=0;j<12;j++) {
        const width=i%4 ? .114 : .034
        k.rod(strand(j/12),strand((j+1)/12),width*(1-j/13),
          i%4 ? pigment[j%3] : 0xfff2c4,body,4,width*(1-(j+1)/13))
      }
    }
    k.rod([0,.33,0],[0,-.64,0],.77,pigment[1],body,18,.12)
  })
}

export function specimenTanks(k) {
  const { box, rect, poly, rod, light, metal, decal, unlit, canvas, ride, animated } = k
  const glass = unlit(null, {transparent:true,blending:AdditiveBlending,depthWrite:false,side:FrontSide})
  glass.userData.facade = true
  glass.onBeforeCompile = shader => {
    shader.vertexShader='varying vec3 sight, axis;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      sight = -mvPosition.xyz;
      axis = normalMatrix * vec3(cos(uv.x*6.2831853),0.,sin(uv.x*6.2831853));
    `)
    shader.fragmentShader='varying vec3 sight, axis;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float fresnel=1.-abs(dot(normalize(sight),normalize(axis)));
      diffuseColor.a *= .035+.7*pow(fresnel,3.);
      #include <opaque_fragment>
    `)
  }
  const marks = n => unlit(canvas(512,96,(g,w,h) => {
    g.fillStyle='#112339'; g.fillRect(0,0,w,h)
    g.fillStyle='#a6fff5'
    g.font='italic 55px Anton, sans-serif'
    g.textAlign='center'
    g.fillText('MEDUSA   /   0'+n,256,69,426)
    for (const x of [14,484]) g.fillRect(x,12,14,72)
  }))
  const steel=0x16334a, brass=0xc47533
  for(const [i, [x,z]] of [[-14,-22.8],[14,-22.8],[-15,-82.8],[15,-82.8]].entries()) {
    const warm = i===0 || i===3
    const tint = warm ? 0xff805c : 0xff76c1
    const color = warm ? [0xff643c,0xffb934,0xff3961] : [0xff48a6,0xff98e0,0xb438fb]
    const shell = (a,b,y,h,c,m) => rod([x,y,z],[x,h,z],a,c,m,36,b)
    const p=(a,h,r=2.35) => [x+r*cos(a),h,z+r*sin(a)]
    k.solids.push({x,z,w:5.56,d:5.56,h:11.5,radius:2.78})
    rect(x,.008,z,11.2,11.2,0x071424,decal)
    for(const [y,s] of [[0,1],[11.5,-1]]) {
      const Y=t=>y+t*s
      shell(2.78,2.78,Y(0),Y(.33),steel,metal)
      shell(2.78,2.48,Y(.33),Y(.68),brass,metal)
      shell(2.48,2.48,Y(.68),Y(1.42),steel,metal)
      shell(2.48,2.36,Y(1.42),Y(1.62),tint,light)
      shell(2.36,0,Y(1.62),Y(1.621),0x053a55,light)
      for(let j=0;j<24;j++) rod(p(tau*j/24,Y(.59),2.59),p(tau*j/24,Y(.27),2.79),.07,steel,metal,5)
    }
    shell(2.78,0,11.5,11.501,steel,metal)
    for (let j=0;j<36;j++) {
      const a=j/36,b=(j+1)/36
      poly([p(a*tau,1.6),p(a*tau,9.9),p(b*tau,9.9),p(b*tau,1.6)],0x96efff,glass,
        [[a,0],[a,1],[b,1],[b,0]])
      if ((j+4)%9) continue
      rod(p(a*tau,1.6),p(a*tau,9.9),.071,steel,metal)
      rod(p(a*tau,1.6,2.42),p(a*tau,9.9,2.42),.038,0x62eada,light)
    }
    box(x,1.05,z+2.4,3.18,.68,.25,steel,metal)
    k.panel(x,1.05,z+2.54,3.08,.61,0,0xffffff,marks(i+1))
    const jelly = medusa(k,color,i*2.65)
    animated.push(()=>{
      jelly.position.set(x,6.9+.85*sin(ride.clock*.79+i),z)
      jelly.rotation.y=ride.clock*.21+i
    })
  }
}
