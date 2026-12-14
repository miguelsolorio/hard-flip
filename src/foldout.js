// A playable issue of the player's magazine. Rendering a local career cover
// is optional: the print underneath it also works for the offline map export.
import { locations } from './locations.js'
const { PI, cos, sin, abs, min, max } = Math
const sides=[-1,1], cream=0xfff4d1, orange=0xff4b18, ink=0x192439, blue=0x17adbb
const palette=['#08b3c9','#ff5f20','#bf3187','#ffc836','#117c74','#385bd7']

function cover(k,index) {
  const map=k.canvas(600,800,(g,w,h)=>{
    g.fillStyle=palette[index]
    g.fillRect(0,0,w,h)
    g.fillStyle='#ffedcc'
    g.beginPath();g.arc(340,386,209,0,PI*2);g.fill()
    for(let y=25;y<740;y+=11) for(let x=0;x<w;x+=11){
      g.fillStyle='#111b32'
      g.beginPath();g.arc(x,y,1.3+1.3*cos(x*.029+y*.013),0,PI*2);g.fill()
    }
    g.fillStyle='#111b32'
    g.fillRect(0,654,w,146)
    g.fillRect(0,0,w,133)
    g.textAlign='center'
    g.font='italic 113px Anton, Impact, sans-serif'
    g.fillStyle='#ffefd5'
    g.fillText('HARD FLIP',w/2,112,554)
    g.font='italic 64px Anton, Impact, sans-serif'
    g.fillText(locations[index].name.toUpperCase(),w/2,736,540)
    g.font='bold 21px sans-serif'
    g.fillText('AFTER HOURS     /     PHOTO ANNUAL',w/2,772,530)
    g.fillStyle='#111b32';g.font='italic 338px Anton, Impact, sans-serif'
    g.fillText('0'+(index+1),w/2-13,538,405)
  })
  try {
    const url=k.covers?.[index] || localStorage.getItem('hf:cover'+index)
    if (url && /^data:image\/(?:webp|png|jpeg);base64,/.test(url)) {
      const photo=new Image()
      photo.onload=()=>{
        map.image.getContext('2d').drawImage(photo,0,0,600,800)
        map.needsUpdate=true
      }
      photo.src=url
    }
  } catch { /* Local storage can be disabled on file URLs. */ }
  return k.lit(map)
}

export function pressLines(k){
  const {spot, road, addRail, rod, metal, ride, rect, box, chevron}=k
  const news=k.lit(k.canvas(1024,1024,(g,w,h)=>{
    g.fillStyle='#fff2d4';g.fillRect(0,0,w,h)
    for(let j=0;j<47;j++) for(let i=0;i<3;i++){
      g.fillStyle=j%12===0?'#342e28':'#736962'
      g.fillRect(50+i*317,35+j*20,j%12===0?118:201+(j*23)%79,j%12===0?12:6)
    }
    g.save()
    g.translate(528,550);g.rotate(-.16)
    g.fillStyle='#ff4d19';g.fillRect(-515,-142,1030,205)
    g.fillStyle='#132238';g.font='italic 163px Anton, Impact, sans-serif'
    g.textAlign='center';g.fillText('AFTER HOURS',0,27,914)
    g.restore()
    g.fillStyle='#131c32';g.fillRect(0,976,1024,48)
  },true))
  function paper(x,z){
    const profile=[[z+16,0],[z+8,3.2],[z+1,0],[z-9,4],[z-16,0]]
    for (let i=-1;i<=1;i++){
      const u=x+i*10.15
      road(u,10,profile,i<0?orange:i>0?blue:0xffffff,news,ink)
      for(let j=1;j<profile.length;j++){
        const [a,h]=profile[j-1], [b,f]=profile[j]
        for(let n=0;n<4;n++) rod([u+4.98,h-.03*n,a],[u+4.98,f-.03*n,b],.025,n%2?ink:cream)
      }
    }
    return spot('paper',x,z,0,-9)
  }
  function staple(x,z){
    for(let i=-2;i<=2;i++) {
      const u=x+i*5.4, h=.7+abs(i)*.51, a=z+13-abs(i)*2, b=z-13+abs(i)*2
      addRail([u,h,a],[u,h,b])
      box(u,h-.11,z,.32,.19,a-b,0x809199,metal)
      for(const v of [a,b]) {
        box(u,h*.5,v,.32,h,.19,0x687786,metal)
        rect(u,.008,v,1.16,.51,ink)
        for(const s of sides) rod([u,.075,v],[u+s*.73,0,v-.52],.052,cream)
      }
    }
    return spot('staple',x,z,0,0)
  }
  function tear(x,z){
    // The spine curls upward. Layer every strip of the paper stack along
    // the same arc used by the board, preserving a continuous printed page.
    const p=(s,t,n=0)=>[s*(6+n*.046),3.96*t*t-n*.053,14.5-11*t]
    k.registerHeight(0,9,12,11,0,(_,v)=>3.96*(.5-v/11)**2)
    for(let i=0;i<22;i++){
      const a=i/22,b=(i+1)/22
      k.poly([p(-1,a),p(1,a),p(1,b),p(-1,b)],0xffffff,news,[[0,a],[1,a],[1,b],[0,b]])
      for(const s of sides){
        for(let n=0;n<10;n++) {
          const c=n===0?orange:n%3===0?blue:n%2?cream:ink
          k.poly([p(s,a,n),p(s,b,n),p(s,b,n+1),p(s,a,n+1)],c)
        }
      }
    }
    road(0,16,[[-3.5,2.89],[-17,0]],0xffffff,news,blue)
    for(const s of sides) {
      for(let j=0;j<9;j++){
        const x=s*(6+j*1.21), h=4.8+j%3
        k.poly([[x,0,2.1],[x+s*1.21,0,2.1],[x,h,2.1]],j%2 ? orange:blue)
      }
    }
    for(let v=16;v<22;v+=1.42) chevron(0,.032,v,orange,k.solid)
    return spot('tear',x,z,0,-12)
  }
  return {paper,staple,tear}
}

export function presses(k) {
  const { box, rect, rod, panel, canvas, lit, unlit, animated, scene, group, floorArt, surface, surround, rand, ride, sign }=k
  const pages=Array.from({length:6},(_,i)=>cover(k,i))
  const paper=floorArt((g,w,h)=>{
    g.fillStyle='#f2e9d7';g.fillRect(0,0,w,h)
    for(let i=0;i<3;i++) for(let j=0;j<53;j++){
      g.fillStyle=j%13===0?'#c6a992':'#c3bcb1'
      g.fillRect(i*327+40,j*18+42,j%13===0 ? 104:248+rand()*42,6)
    }
    g.strokeStyle='#977964';g.lineWidth=7
    g.strokeRect(0,0,w,h)
    g.fillStyle='#3e3732'
    for (const n of [13,1009]) for (const m of [14,1010]) {
      g.fillRect(n-11,m,22,3);g.fillRect(n,m-11,3,22)
    }
  })
  surface(0,0,252,306,paper,20)
  surround(ink,orange)
  scene.fog.color.setHex(0xdec8ab)
  scene.fog.density=.0061
  // Staggered pages and folded spreads follow the edges of the book.
  for (const s of sides) {
    for(let i=-4;i<=4;i++){
      const idx=(i+5+(s===1?2:0))%6
      const x=16.8*s, z=i*32, y=8.4+(i%2)*1.78
      if(abs(i)<=1) {
        const page=group(()=>{
          panel(0,0,0,12.7,16.9,0,0xffffff,pages[idx])
          box(0,0,-.12,13.42,17.5,.18,cream)
          for(const t of sides) box(4.4*t,8.39,.12,1.84,.93,.07,0xddbd80)
        })
        page.rotation.set(0,-s*.53,s*.19)
        page.position.set(x,y+2.7,z-9)
        const leg = x - s
        box(leg,1.6,z-9,.42,3.2,.45,ink)
        k.posts.push({x:leg,z:z-9})
      }
      const u=135*s
      panel(u,18,z,29.88,39.84,s*PI/2,0xffffff,pages[idx])
      panel(u+s*.1,18,z,31.1,41.2,s*PI/2,cream)
    }
    for (let i=-3;i<=3;i++) {
      const x=i*35, h=22+rand()*28
      const idx=(i+5+(s===1?3:0))%6
      const P=(axis,v)=>[x+axis*17.42,v*h,(155+v*14)*s]
      // Both rows of printed covers face into the book. Screen right is
      // world -X when looking south toward the landmark cutouts.
      k.poly([P(s,0),P(-s,0),P(-s,1),P(s,1)],0xffffff,pages[idx])
      rod(P(-1,0),P(-1,1),.36,ink)
    }
  }
  // Three-dimensional die cuts from each issue sit on the spread behind
  // the corresponding terrain. Their center seams stay out of the run-ins.
  for(const [i,x,z] of [[0,-100,146],[1,-50,146],[2,0,146],[3,50,146],[4,100,146],[5,-100,86]]) {
    const icon=group(()=>{
      const stroke=(x1,y1,x2,y2,c=ink,r=.19)=>rod([x1,y1,0],[x2,y2,0],r,c)
      const block=(a,b,w,h,c)=>box(a,b,0,w,h,.45,c)
      const trim=0xffb626
      if(i===0) {
        for(let j=0;j<20;j++){
          const p=t=>[6*cos(t*PI/10),7.5+6*sin(t*PI/10)]
          stroke(...p(j),...p(j+1),orange,.29)
          if(j%2===0) {stroke(0,7.5,...p(j),ink,.09);block(...p(j),1.6,.97,blue)}
        }
        for(const s of sides)stroke(0,7.5,4*s,.1,ink,.26)
      } else if(i===1) {
        block(0,8,6.5,5,0xac5545)
        for(const s of sides) {stroke(s*3,5.5,s*3.6,.1);stroke(s*3,5.5,-s*3.6,.1)}
        rod([0,10.5,0],[0,13,0],5,ink,k.solid,12,0)
      } else if(i===2) {
        for(const s of sides)block(s*5,5,1,10,orange)
        block(0,10,16,1.3,ink);block(0,8,14,.71,orange)
        for(const s of sides)stroke(s*7.8,10,s*10,11,ink,.6)
      } else if(i===3) {
        block(0,3,17,5,trim)
        for(let j=-3;j<=3;j++)box(j*2.2,4,.29,1.7,1.8,.18,ink)
        for(const s of sides)box(s*5,1,.1,2.5,2,.62,ink)
      } else if(i===4) {
        for(const s of sides)block(s*6,4,11.8,8,s>0?orange:blue)
        for(let j=-11;j<=11;j++)box(j,4,.26,.1,7,.13,cream)
      } else {
        for(const s of sides)block(s*8,3,1,6,ink)
        block(0,6,24,.73,ink);block(0,9,22,5,blue)
        for(let j=-4;j<=4;j++)box(j*2.3,9.3,.3,1.69,1.89,.3,ink)
      }
      panel(0,15,0,13,2.7,0,0xffffff,sign(locations[i].name.toUpperCase(),'#151c2a','#ffdc58',5))
    })
    icon.position.set(x,0,z)
    icon.rotation.y=PI
    k.solids.push({x,z,w:i===0?12:20,d:.56,h:12})
  }
  // Inked stars, doodles and a hand-drawn arrow floating over the spread.
  const doodle=unlit(canvas(512,512,(g,w,h)=>{
    g.translate(256,256)
    g.lineWidth=20;g.lineJoin='round'
    for(let j=0;j<4;j++){
      g.strokeStyle=['#102435','#ff4b18','#fff2cc','#102435'][j]
      g.beginPath()
      for(let i=0;i<=10;i++){
        const a=i*PI/5-PI/2, r=(i%2 ? 104:216)-j*7
        g.lineTo(cos(a)*r+rand()*17,sin(a)*r+rand()*17)
      }
      g.stroke()
    }
  }),{alphaTest:.42})
  for(let i=-4;i<=4;i++){
    const star=group(()=>panel(0,0,0,3.6,3.6,0,0xffffff,doodle))
    const x=i*6.2,y=14+.38*i*i
    animated.push(dt=>{
      star.rotation.z=ride.time*(i%2?-.25:.31)
      star.position.set(x,y+sin(ride.time*1.8+i),-18.2)
    })
  }
  ride.time=0
  const exit=sign('BACK   PAGE   /   06','#172337','#ffc828',6)
  panel(0,5.4,-20,12,2.1,0,0xffffff,exit)
  for(const s of sides) {
    box(s*5.92,2.58,-20,.2,5.16,.2,ink)
    k.posts.push({x:s*5.92,z:-20})
  }
  // Cut the actual photo along a jagged center seam, then hinge the torn
  // halves away independently. UVs still line up when they close again.
  const halves=sides.map(s=>{
    const page=group(()=>{
      const edge=(i)=>[s*6,16*i/22,0]
      const rip=(i)=>[.39*sin(63.57*i)+.33*sin(i*3),16*i/22,0]
      for(let i=0;i<22;i++){
        const pts=[edge(i),rip(i),rip(i+1),edge(i+1)]
        k.poly(pts.map(([x,y,z])=>[x-6*s,y,z]),0xffffff,pages[0],pts.map(([x,y])=>[x/12+.5,y/16]))
      }
      box(0,8,0,.19,16,.17,cream)
    })
    page.position.set(6*s,0,0)
    return page
  })
  const scraps=group(()=>{
    for(let j=0;j<48;j++){
      const x=(rand()-.5)*9, y=(rand()-.5)*6
      k.poly([[x,y,0],[x+rand()*.65,y,.04],[x,y+rand()*.8,.33]], [cream,orange,ink,blue][j%4])
    }
  })
  scraps.visible=false
  let burst=-10, passed=false
  animated.push(()=>{
    const t=ride.time-burst
    const f=min(1,t*3.6,max(0,(3.6-t)*2.8))
    halves.forEach((p,i)=>{p.rotation.y=-sides[i]*f*PI*.55})
    scraps.visible=t>=0 && t<1.34
    if(scraps.visible) {
      scraps.position.set(0,6+3*t-7*t*t,-11*t)
      scraps.rotation.set(.6*t,-.45*t,t)
      scraps.scale.setScalar(.44+1.7*t)
    }
  })
  ride.getFrame=()=>[ride.time,burst]
  ride.setFrame=frame=>{ ride.time=frame[0]; burst=frame[1] }
  ride.act=(s,dt,{add,jump})=>{
    ride.time=s.time
    if(abs(s.x)>6.1 || s.mode==='bail' || abs(s.z)>24) passed=false
    if (s.z<3.91 && s.z>3.5 && abs(s.x)<6 && s.mode==='ride' && cos(s.yaw)>.72 && s.speed>5.3) {
      jump(8.65,false)
    }
    if (abs(s.x)<6 && abs(s.z)<.72 && ride.time-burst>2.5) {
      burst=ride.time
      passed=s.mode==='air' && s.y>3.8 && cos(s.yaw)>.58
    }
    if (passed && s.mode!=='air') {
      if (s.z< -3.3 && s.mode!=='bail') add('Cover Story',1700)
      passed=false
    }
  }
}
