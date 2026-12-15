// Transparent screen print on the playfield. Metres in the builder correspond
// to metres on the illustration. Sample before applying skate marks and AO.
const tau = 2*Math.PI
const cream = '#fff6bd', ruby = '#ff314f', sun = '#ffbd28', blue = '#32ead6'
const ink = '#130e36', plum = '#512453'
export function tiltLacquer(canvas) {
  return canvas(1536,2048,(g,w,h)=>{
    g.translate(w/2,h/2)
    g.scale(w/48,h/64)
    const shape=(color,commands)=>{
      g.fillStyle=color
      g.fill(new Path2D(commands))
    }
    const stroke=(color,width,path)=>{
      g.strokeStyle=color
      g.lineWidth=width
      g.stroke(new Path2D(path))
    }
    const bead=(x,y,r,color)=>{
      g.fillStyle=color
      g.beginPath()
      g.arc(x,y,r,0,tau)
      g.fill()
    }
    const star=(x,y,size,c)=>{
      g.save()
      g.translate(x,y)
      g.scale(size,size)
      shape(c,'M0 -1 Q.06 -.1 .75 0 Q.06 .1 0 1 Q-.06 .1 -.75 0 Q-.06 -.1 0 -1Z')
      g.restore()
    }
    // Rocket exhaust and the converging flight lane.
    for (const s of [-1,1]) {
      g.save()
      g.scale(s,1)
      const launch='M2 -22 L5 -16 Q5.5 -15 5.5 -12 L5.5 13 Q5.5 15 6.8 16 L17.6 24 L9.4 15 Q9 14.5 9 13 L9 -10 L13 -15 L8 -14Z'
      shape(plum,launch)
      stroke(sun,.21,launch)
      stroke(ink,.26,'M2 -22 L6.4 -16 L6.5 14 L14.4 21')
      shape(ruby,'M5 -17 L7.8 -14 L7.8 12 Q7.8 14 10.9 18 L7.2 15 L7 2Z')
      stroke(blue,.19,'M20 23 Q8 11 8 6 L8 -9 Q8 -14 17 -16')
      for(let i=0;i<16;i++)bead(5.97,12-i*1.6,.132,cream)
      for(const [i,z] of [10,2,-6].entries()){
        const color=[ruby,sun,blue][i]
        bead(8.7,z,4,ink)
        bead(8.7,z,3.82,color)
        bead(8.7,z,3.59,plum)
        bead(8.7,z,3.35,cream)
        bead(8.7,z,3.27,ink)
        for (let j=-3; j<=3; j++) {
          const a=j*.24
          bead(8.7-3.46*Math.cos(a),z+3.46*Math.sin(a),.09,cream)
        }
        star(2.62*s,z-2.12,.45,cream)
      }
      for (let j=0;j<68;j++) {
        const x=9+12*(.5+.5*Math.cos(j*21.25))
        const y=25*Math.cos(j*3.7)
        star(x,y,.16+.4*Math.sin(j*19)**6,[cream,blue,sun][j%3])
      }
      // Checker flags at the back of the launch, folded over the tails.
      for(let i=0;i<14;i++)for (let j=0; j<3;j++){
        const x=4.35+.54*i, y=18+.54*j+Math.sin(i*.38)-.3*j+i*.24
        g.save()
        g.translate(x,y)
        g.transform(.54,.24+.38*Math.cos(i*.38),0,.56,0,0)
        g.fillStyle=(i+j)%2 ? cream : ink
        g.fillRect(0,0,1.04,1.04)
        g.restore()
      }
      g.restore()
    }
    // Three target bezels. The illuminated numbered glass is separate.
    for(const v of [10,2,-6]) {
      bead(0,v,2.84,ink)
      bead(0,v,2.68,cream)
      bead(0,v,2.57,plum)
      bead(0,v,2.38,ink)
    }
    g.save()
    g.translate(0,-17)
    g.rotate(-.07)
    for(let j=0;j<16;j++){
      g.rotate(tau/16)
      shape(j%2?sun:ruby,'M0 -6 L-.64 -1.6 H.64Z')
    }
    bead(0,0,3,ink)
    g.font='italic 2.56px Anton, sans-serif'
    g.textAlign='center'
    g.textBaseline='middle'
    g.lineJoin='round'
    g.lineWidth=.32
    g.strokeStyle=ink
    g.strokeText('JACKPOT',0,0,12)
    g.fillStyle=cream
    g.fillText('JACKPOT',0,0,12)
    g.restore()
  })
}
