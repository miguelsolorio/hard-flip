import { loom, windClock } from './windArt.js'

const navy='#0c253e', teal='#087b80', gold='#ffb223', paper='#fff2cd'
const { sin, cos, PI }=Math

// Two seamed homecoming banners. Both fit one square print and one
// dynamic cloth buffer. The upper hem stays fixed to the six brass loops.
function homecoming(g) {
  const painted=(d,c,b,w=0)=>{
    const path=new Path2D(d)
    if(w){
      g.lineWidth=w
      g.strokeStyle=b
      g.stroke(path)
    }
    g.fillStyle=c
    g.fill(path)
  }
  function star(x,y,r,c) {
    g.fillStyle=c
    g.beginPath()
    for(let i=0;i<10;i++){
      const a=i*PI/5, k=i%2?r*.44:r
      g.lineTo(x+k*sin(a),y-k*cos(a))
    }
    g.closePath()
    g.fill()
  }
  for(const right of [false,true]){
    g.save()
    g.translate(right?512:0,0)
    g.beginPath()
    g.rect(0,0,512,1024)
    g.clip()
    const base=right?gold:navy, ink=right?navy:gold
    g.fillStyle=base
    g.fillRect(0,0,512,1024)
    g.lineJoin='round'
    // Double piping, folded corners and lockstitch.
    for(const x of [18,482]){
      g.fillStyle=ink
      g.fillRect(x,0,12,1024)
      g.fillStyle=paper
      g.fillRect(x+(x===18?17:-10),0,5,1024)
    }
    for (let i=0;i<3;i++){
      const y=730+49*i
      painted(`M34 ${y} L256 ${y+96} L478 ${y} v25 L256 ${y+121} L34 ${y+25} Z`,i===1?paper:ink)
    }
    for(let i=-1;i<=1;i++)star(256+i*84,95, i?21:35,ink)
    for(const y of [145,680]){
      g.fillStyle=ink
      g.fillRect(57,y,398,8)
    }
    g.textAlign='center'
    g.font='108px Anton, sans-serif'
    g.fillStyle=right?navy:paper
    if(right){
      g.fillText('CLASS OF',256,273,390)
      // Varsity numerals drawn as cut twill with a dark inset and cream edge.
      const numbers='M64 398V345L99 310H195L232 347V454L129 534V556H175V525H232V620H64V499L169 422V373H125V398Z '+
        'M276 586V347L313 310H411L447 347V395H383V373H340V431H411L447 466V586L411 620H313Z M340 495V557H383V495Z'
      const path=new Path2D(numbers)
      g.lineWidth=21
      g.strokeStyle=paper
      g.stroke(path)
      g.fillStyle=navy
      g.fill(path,'evenodd')
      g.strokeStyle=navy
      g.lineWidth=4
      g.stroke(path)
    } else {
      g.fillText('HAWKS',256,274,386)
      // The hooked beak, swept brow and three long nape feathers
      // are a custom crest for the school's existing varsity team.
      g.save()
      g.translate(256,9)
      g.scale(.88,1)
      g.translate(-256,0)
      painted('M30 319L156 333Q252 257 370 334L399 386Q501 420 458 537Q420 483 375 481L228 648L224 600L89 654L146 566L38 590L120 478L66 468L142 399Z',navy,gold,16)
      painted('M77 341L209 371Q252 302 349 353L382 392L341 409L128 364L234 426L146 430L166 413Z',paper)
      painted('M176 454L293 456L249 487L116 535L195 478L155 484Z',teal)
      painted('M186 536L332 455L272 554L284 505L156 604Z',paper)
      painted('M275 428L342 426Q322 478 275 428Z',gold)
      painted('M303 429L324 427L316 446Z',navy)
      painted('M358 421Q464 388 451 499Q404 453 333 480L379 447L340 452Z',gold)
      painted('M358 486L296 561L321 503Z',gold)
      painted('M368 430Q410 416 435 447L402 435Z',paper)
      g.restore()
    }
    g.lineWidth=2
    g.strokeStyle='#fff0ca8c'
    g.setLineDash([6,5])
    g.strokeRect(10,15,492,989)
    g.strokeRect(11,23,490,972)
    // Weft and fixed folds in the canvas under the vibrating loose edge.
    for(let i=0;i<512;i++){
      const u=i/512
      g.fillStyle='rgba(6,15,26,'+(.08+.045*cos(27*u)+.025*sin(56*u))+')'
      g.fillRect(i,0,1,1024)
    }
    g.fillStyle='#22120720'
    for(let y=0;y<1024;y+=4)g.fillRect(0,y,512,1)
    g.restore()
  }
}

export function schoolHawks(k) {
  const sheet=k.canvas(1024,1024,homecoming)
  const cloth=loom(k,k.scene,'Homecoming • Class of 26',sheet,[0,10.5,-45.5],30)
  const motions=[]
  for(const side of [-1,1]){
    const x=25*side, y=16.46, z=-45.52
    const point=u=>[x+5.66*(u-.5),y,z]
    k.rod(point(-.09),point(1.09),.069,0xe4c885,k.metal)
    for(const u of [-.065,1.065]){
      const [a]=point(u)
      k.box(a,y,-45.97,.16,.18,1.12,0x193b49,k.metal)
      k.rod([a,y-.84,-46.44],[a,y,z],.06,0x193b49,k.metal)
    }
    for(let i=0;i<6;i++){
      const [a]=point(i/5)
      k.rod([a,y,z],[a,y-.16,z],.076,0xfbb330,k.metal,8)
    }
    const cols=16, rows=20
    const vertex=cloth.patch(cols,rows,(u,v)=>[(side===1?.5:0)+.006+u*.488,.006+.988*v])
    motions.push(time=>{
      for(let j=0;j<=rows;j++){
        const v=j/rows, phase=3.1*time-5.3*v+side
        for(let i=0;i<=cols;i++){
          const u=i/cols
          const wave=.124*sin(phase+6*u)+.052*cos(2.3*phase+11*u)
          const notch=Math.max(0,1-5*(1-v))*Math.abs(2*u-1)*1.83
          // The loose edge gathers as the crest of a fold crosses it.
          const width=5.66*(1-.033*v*v*(1+sin(phase+6*u)))
          vertex(i,j,x+width*(u-.5)+.065*v*v*sin(phase),
            y-.105-11.45*v+notch+.052*v*v*sin(phase+4*u),
            z+.065*sin(10*PI*u)*sin(PI*v)+v*v*(.083+wave))
        }
      }
    })
  }
  const upload=cloth.weave()
  windClock(k,time=>{
    for(const pose of motions)pose(time)
    upload()
  })
}
