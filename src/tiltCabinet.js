// Tilt City • Chicago after dark. All geometry beyond the end stops is
// scenery. Motion samples the same replay clock as the playable flippers.
import * as T from 'three'
import { arcade } from './tiltCabinetArcade.js'
import { jackpotLights } from './tiltCabinetJackpot.js'
import { backglass, scoreboard, reflections, sockets } from './tiltCabinetArt.js'

const { PI, sin, cos } = Math
const sides = [-1,1]
const enamel = 0x0b787b, cherry = 0xf62438, ink = 0x10122a
const ivory = 0xffeaba, gold = 0xffbd28, cyan = 0x24eddb

export function tiltCabinet(k) {
  const { scene } = k
  scene.fog.color.setHex(0x14102c)
  scene.fog.density=.0027
  for(const light of scene.children) {
    if(light.isHemisphereLight) {
      light.color.setHex(0xc1edff)
      light.groundColor.setHex(0xe38868)
      light.intensity=1.05
    }
    if(light.isDirectionalLight) light.color.setHex(light.castShadow?0xc7fcff:0xfc4158)
    if(light.isPointLight) light.color.setHex(light.position.x>0?0x30e6f6:0xff6426)
  }
  k.surface(0,0,252,306,k.floor)
  k.surround(ink,gold)
  const lamp=chase(k)
  const print=k.canvas(3072,768,backglass)
  const venue=arcade(k)
  const room=k.canvas(1024,512,(g,w,h)=>reflections(g,w,h,print.image,venue))
  room.mapping=T.EquirectangularReflectionMapping
  scene.environment=room
  scene.environmentRotation.y=0
  backbox(k,lamp,print)
  jackpotLights(k)
  solenoids(k)
  wireform(k)
  apron(k,lamp)
}

// Each lamp spans one UV cell. The shader carries a soft incandescent
// pulse around the light string without changing geometry or textures.
function chase({unlit,animated,ride,panel}) {
  const time = {value:0}
  animated.push(()=>{time.value=ride.clock})
  const bulbs=unlit(null,{
    fog:false, transparent:true, depthWrite:false, blending:T.AdditiveBlending,
  })
  bulbs.onBeforeCompile=shader=>{
    shader.uniforms.playTime=time
    shader.vertexShader='varying vec2 bulb;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n bulb=uv;')
    shader.fragmentShader='uniform float playTime; varying vec2 bulb;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>', `
      #include <color_fragment>
      // Fifteen complete waves across the 134 bulbs on the backbox.
      float lit=.48+.52*cos(floor(bulb.x)*(15.*PI2/134.)-5.2*playTime);
      float r=length(fract(bulb)-.5)*2.;
      float w=clamp(fwidth(r)*.5,.015,.23);
      float core=1.-smoothstep(.29-w,.29+w,r);
      float glow=pow(max(0.,1.-r),3.);
      diffuseColor.rgb*=(.52+1.5*lit)*(core+glow);
      diffuseColor.rgb+=core*lit*vec3(.7,.5,.3);
    `)
  }
  return (x,y,z,size,i,a=0,c=0xff9a27) =>
    panel(x,y,z,size,size,a,c,bulbs,[[i,0],[i+1,0],[i+1,1],[i,1]])
}

function backbox(k,lamp,print) {
  const { box, canvas, panel, rod, light, metal, unlit, animated, ride }=k
  const art=unlit(print,{fog:false})
  const digits=scoreboard(canvas)
  const meter=unlit(digits.texture,{fog:false})
  meter.name='Player 1 • bank'
  const update=()=>digits.updatePanel(ride.points,ride.lights)
  update()
  animated.push(update)
  box(0,29,-185,255,77,20,ink)
  box(0,36.5,-174,244,61,3,cherry,metal)
  box(0,36.5,-172.25,237,59,.5,ink,metal)
  panel(0,36.5,-171.9,226,52,0,0xffffff,art)
  panel(0,22.82,-171.78,107,10.55,0,0xffffff,meter)
  for(const s of sides) {
    for(const [offset,r,c,m] of [[0,.94,0xd4e0df,metal],[1,.34,cyan,light],[5.9,.69,gold,metal]]) {
      const dx=119-offset, dy=32-offset
      rod([-dx,36.5+s*dy,-171],[dx,36.5+s*dy,-171],r,c,m,10)
      rod([dx*s,36.5-dy,-171],[dx*s,36.5+dy,-171],r,c,m,10)
    }
    // Clockwise from the top left. The rows include the corner bulbs.
    for(let i=0;i<55;i++) lamp((i-27)*4.26,36.5+s*28.6,-170.6,6,s>0?i:121-i)
    for(let i=0;i<12;i++) lamp(115.35*s,36.5+(i-5.5)*4.35,-170.6,6,s>0?66-i:122+i)
  }
}

// Parallel wireforms and the ball all use the same arc-length sample.
// A local normal keeps the steel sphere seated on both wires on slopes.
function wireform(k) {
  const {scene,register,metal,rod,light,poly,animated,ride}=k
  const knots = [
    [-100,4,-162],[-48,3,-162],[30,3,-162],[98,4,-162],[123,6,-161],
    [135,9,-152],[137,12,-129],[137,27,-70],[137,20,-27],[137,8,36],
    [137,8,62],[137,16,97],[137,20,134],[134,21,152],[123,21,161],
    [104,20,162],[66,12,162],[22,7,162],[-42,9,162],[-79,18,162],
    [-115,21,162],[-130,20,158],[-137,19,142],[-137,12,85],[-137,11,58],
    [-137,18,26],[-137,30,-20],[-137,17,-72],[-137,8,-113],
    [-137,7,-143],[-134,6,-155],[-124,5,-161],
  ]
  const path = new T.CatmullRomCurve3(knots.map(p=>new T.Vector3(...p)),true)
  path.arcLengthDivisions=960
  const tangent=new T.Vector3(), side=new T.Vector3(), up=new T.Vector3(), point=new T.Vector3()
  function station(t) {
    path.getPointAt(t,point)
    path.getTangentAt(t,tangent)
    side.set(tangent.z,0,-tangent.x).normalize()
    up.crossVectors(tangent,side)
  }
  const pos=(u,v)=>point.clone().addScaledVector(side,u).addScaledVector(up,v)
  const chrome=register(new T.MeshStandardMaterial({metalness:1,roughness:.087,envMapIntensity:2.12}))
  const n=224, spacing=2.24, radius=5.25, wire=.43
  const rails=[[],[]]
  for(let i=0;i<n;i++){
    station(i/n)
    rails[0].push(pos(-spacing,0))
    rails[1].push(pos(spacing,0))
    if(i%4!==0) continue
    const foot=pos(0,-.64)
    const A=(u,v)=>pos(u,v).toArray()
    rod(A(-3,-.65),A(3,-.65),.29,ink,metal,8)
    for(const s of sides) rod(A(2.79*s,-.65),A(3.14*s,-.65),.36,gold,light,6,.1)
    rod([foot.x,-.18,foot.z],foot.toArray(),.53,0xe8f2ff,metal,8)
    rod([foot.x,0,foot.z],[foot.x,.58,foot.z],1.44,ink,metal,12,.89)
    if(foot.y>3.2){
      const p=y=>[foot.x,y,foot.z]
      rod(p(.56),p(foot.y*.42),.94,cherry,metal,10,.83)
      rod(p(foot.y*.42),p(foot.y*.42+.44),1.05,gold,light,10)
      for(const s of sides) rod(p(foot.y-2),A(s*2.5,-.68),.21,enamel,metal)
    }
  }
  for(const rail of rails){
    const curve=new T.CatmullRomCurve3(rail,true)
    curve.arcLengthDivisions=960
    scene.add(new T.Mesh(new T.TubeGeometry(curve,n,wire,8,true),chrome))
    for(let i=0;i<n;i++) {
      const a=rail[i], b=rail[(i+1)%n]
      const at=(p,h)=>[p.x,p.y-h,p.z]
      poly([at(a,.26),at(a,.86),at(b,.86),at(b,.26)],i%12===0?ink:rail===rails[0]?cyan:cherry,light)
    }
  }
  const ball=new T.Mesh(new T.SphereGeometry(radius,36,22),chrome)
  ball.name='Silver strike'
  scene.add(ball)
  const lift=Math.sqrt((radius+wire)**2-spacing**2)
  const race=()=>{
    station((ride.clock/16+.062)%1)
    ball.position.copy(point).addScaledVector(up,lift)
  }
  animated.push(race)
  race()
}

function apron(k,lamp) {
  const {box,metal,rect,panel,canvas,lit}=k
  const bezel=lit(canvas(640,256,sockets,true))
  const repeat=n=>[[0,0],[n,0],[n,1],[0,1]]
  for(const s of sides) {
    box(137.5*s,-1.63,0,24,3.15,344,ink,metal)
    box(0,-1.65,161*s,255,3.14,18,ink,metal)
    box(133*s,1.14,0,2,2.5,316,enamel,metal)
    box(0,1.14,157*s,265,2.5,2,enamel,metal)
    box(132*s,2.36,0,.49,.4,316,0xd2edf1,metal)
    box(0,2.36,156*s,264,.4,.49,0xd2edf1,metal)
    panel(131.95*s,1.3,0,310,2,PI/2,0xffffff,bezel,repeat(62))
    panel(0,1.3,155.95*s,260,2,0,0xffffff,bezel,repeat(52))
    box(126.54*s,.25,0,1.22,.7,304,cherry,metal)
    box(0,.25,153.54*s,252,.7,1.22,cherry,metal)
    box(127.1*s,.61,0,.49,.12,305,0xb9dad7,metal)
    box(0,.61,154.1*s,254,.12,.49,0xb9dad7,metal)
    for(let i=0;i<62;i++) {
      const z=(i-30.5)*5
      lamp(131.86*s,1.3,z,3.57,i,PI/2,s===1?cyan:gold)
      rect(129*s,-.03,z,4.9,3.8,i%3===2?cherry:ink,metal)
    }
    for(let i=0;i<52;i++) lamp((i-25.5)*5,1.3,155.86*s,3.57,i)
  }
}

// The two exposed coils belong to the backbox. Their fluted acrylic
// beacon domes turn up with the bank, then fade to their idle colour.
function solenoids(k) {
  const {scene,metal,box,rod,register,unlit,canvas,poly,animated,ride,panel,glow,light}=k
  const copper=register(new T.MeshStandardMaterial({
    color:0xff9d46,metalness:.84,roughness:.24,envMapIntensity:1.4,
  }))
  const lens=unlit(canvas(512,128,(g,w,h)=>{
    const fill=g.createLinearGradient(0,0,0,h)
    for(const [stop,color] of [[0,'#ffb64d'],[.2,'#ff2832'],[.68,'#e31321'],[1,'#8c012e']])
      fill.addColorStop(stop,color)
    g.fillStyle=fill
    g.fillRect(0,0,w,h)
    for(let i=0;i<64;i++){
      g.fillStyle='#ffc98c46'
      g.fillRect(8*i,0,3,h)
    }
    g.fillStyle='#ffffcebf'
    g.beginPath()
    g.roundRect(94,17,10,67,5)
    g.fill()
    g.fillRect(116,26,4,45)
  }))
  const power={value:1}
  lens.onBeforeCompile=shader=>{
    shader.uniforms.power=power
    shader.fragmentShader='uniform float power;\n'+shader.fragmentShader.replace(
      '#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb*=power;')
  }
  animated.push(()=>{
    // The bank only fills in order (0, 1, 3, 7). Fade completely by
    // the four-second reset so replay seeks match forward playback.
    const steps=Math.log2(ride.lights+1)
    const age=ride.bankAge()
    const flash=.42*steps*Math.exp(-1.2*age)*Math.max(0,1-age/4)
    power.value=1+.24*sin(ride.clock*4)+flash
  })
  for(const s of sides) {
    const x=s*141,z=-182
    const shell=(y,Y,r,R,c,m=metal)=>rod([x,y,z],[x,Y,z],r,c,m,24,R)
    box(135*s,3,-183,37,18,28,ink)
    box(135*s,9,-183,37,2.7,29,enamel,metal)
    shell(10,13,15,15,cherry)
    shell(13,14,15,12,ivory,light)
    shell(14,15,12,7,ink)
    shell(15,38,7,7,0xb3d9f3)
    const coil=Array.from({length:101},(_,i)=>{
      const a=PI*i/10
      return new T.Vector3(x+10*cos(a),14+i*.24,z+10*sin(a))
    })
    scene.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(coil),100,1.34,8),copper))
    shell(37.5,38,11,14,ink)
    shell(38,41.5,14,14,enamel)
    shell(41.5,42.5,14,13,cyan,light)
    shell(42.5,44,13,11,0xe1fcfb)
    const dome=[[11,44],[10,51],[8,53],[5,54],[0,54.4]]
    const p=(i,j)=>[x+dome[j][0]*cos(i*PI/16),dome[j][1],z+dome[j][0]*sin(i*PI/16)]
    const uv=(i,j)=>[i/32,(dome[j][1]-44)/10.4]
    for(let j=0;j<4;j++) for(let i=0;i<32;i++) {
      poly([p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1)],0xffffff,lens,
        [uv(i,j),uv(i+1,j),uv(i+1,j+1),uv(i,j+1)])
    }
    panel(x,50,z+11.1,46,38,0,0xfe2a19,glow)
    for(const sign of sides){
      const u=x+12*sign
      rod([u,10,z],[u,40,z],.67,0xcfecff,metal,8)
      rod([u,9,z],[u,15,z],1.24,cyan,metal,8)
    }
  }
}
