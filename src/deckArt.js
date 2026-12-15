import { CanvasTexture, SRGBColorSpace } from 'three'

// Page-local, shared across the player's board, the ghost and nearby guests.
// Keep five small crops for mip isolation. Release the full atlas after decode.
const prints = []
let pending, attempted = false
export const isDeckPrint = texture => prints.includes(texture)

function surface(index) {
  if (!prints[index]) {
    const canvas = document.createElement('canvas')
    canvas.width = 1024
    canvas.height = 268
    const map = new CanvasTexture(canvas)
    map.colorSpace = SRGBColorSpace
    map.anisotropy = 4
    prints[index] = map
  }
  return prints[index]
}

export function loadDeckArt() {
  if (!pending) {
    attempted = true
    const image = new Image()
    image.src = new URL('./models/decks.webp', import.meta.url).href
    pending = image.decode().then(() => {
      for (let i=0; i<5; i++) paint(image,i)
      return true
    }).catch(() => {
      // A cosmetic decode failure should never prevent a new session.
      // Leave all boards opaque and allow a retry on the next session.
      pending = null
      return false
    })
  }
  return pending
}

export function deckPrint(index, color) {
  const map = surface(index)
  if (!map.userData.painted) {
    const ctx = map.image.getContext('2d')
    ctx.fillStyle = '#' + color.toString(16).padStart(6,'0')
    ctx.fillRect(0,0,1024,268)
    map.needsUpdate = true
    if (!attempted) loadDeckArt() // Standalone studies can skip createSession.
  }
  return map
}

function paint(atlas,index) {
  const map = surface(index)
  const ctx = map.image.getContext('2d')
  const w = atlas.naturalWidth / 5
  const h = (w-6)*1024/268
  ctx.save()
  // The nose is -Z. Match the board's aspect, leaving a 3 px ink gutter.
  ctx.setTransform(0,1,1,0,0,0)
  ctx.drawImage(atlas,w*index+3,(atlas.naturalHeight-h)/2,w-6,h,0,0,268,1024)
  let seed = 75 + index
  const rand = () => ((seed = Math.imul(seed,1664525)+1013904223 >>> 0) / 4294967296)
  ctx.lineCap = 'round'
  // Map the worn maple crescents onto the rounded ends of the actual deck.
  for (const end of [1,-1]) {
    const y = end===1 ? 0 : 1024
    const count = end===1 ? 85 : 180
    for (let i=0;i<count;i++) {
      const x = 134 + (rand()-.5)*210
      const edge = y + end * 125*(1-Math.sqrt(1-((x-134)/134)**2))
      const start = edge + end*(rand()**3*27-2)
      ctx.lineWidth = 1+3*rand()
      ctx.strokeStyle = i%4 ? '#ecc18d99' : '#54322173'
      ctx.beginPath()
      ctx.moveTo(x,start)
      ctx.lineTo(x+rand()*9,start+end*rand()**3*(end===1 ? 24 : 49))
      ctx.stroke()
    }
  }
  // Feather two clusters of slide wear just inside the trucks. Keep the
  // centre of each illustration intact, even in the smallest board cards.
  for (const y of [308,716]) {
    for (let i=0;i<86;i++) {
      const x = -38+rand()*284
      const start = y+(rand()+rand()+rand()-1.5)*37
      ctx.lineWidth = i%6 ? .7+rand()*1.8 : 4+rand()*5
      ctx.strokeStyle = i%6===0 ? '#e7bb8330' : i%4 ? '#ecc7975e' : '#42242155'
      ctx.beginPath()
      ctx.moveTo(x,start)
      ctx.lineTo(x+18+rand()*115,start+rand()*8-3)
      ctx.stroke()
    }
  }
  ctx.restore()
  map.userData.painted = true
  map.needsUpdate = true
}

// Coordinates on the top of the board in millimetres, nose up. The tiny
// die cuts are merged with the existing hardware batch, including for guests.
export function gripCuts(index, ink, chalk, polygon) {
  const cut = points => polygon(ink, points)
  switch (index) {
    case 0: // Split bolt
      cut([[4,-58],[31,-58],[9,-11],[28,-11],[-20,60],[-6,10],[-25,10]])
      polygon(chalk,[[-22,-36],[-15,-36],[-30,-5]])
      break
    case 1: // Checkerboard star
      cut(Array.from({length:10},(_,j)=>{
        const r=j%2 ? 17 : 49, a=j*Math.PI/5+.28
        return [r*Math.sin(a),-r*Math.cos(a)]
      }))
      for(const side of [-1,1]){
        const x=38*side, z=36*side
        polygon(chalk,[[x,z-13],[x+6,z],[x,z+13],[x-6,z]])
      }
      break
    case 2: // Three claw marks
      for(let j=-1;j<=1;j++){
        const x=20*j
        polygon(j ? ink : chalk,[[x+25,-62+12*j],[x,25],[x-26,56-9*j],[x-8,-5]])
      }
      break
    case 3: // Clock hands
      for(let j=0;j<12;j++){
        const point=(r,t)=>[r*Math.sin((j+t)*Math.PI/6),-r*Math.cos((j+t)*Math.PI/6)]
        const a=j%3 ? 38 : 31
        polygon(j%3 ? ink : chalk,[point(a,-.132),point(46,-.132),point(46,.132),point(a,.132)])
      }
      cut([[-23,-11],[-19,-18],[0,-5],[18,-26],[25,-21],[1,7]])
      break
    case 4: // Repeated frame
      for(const j of [-1,0,1]){
        const z=j*29
        polygon(j ? ink : chalk,[[-44,z+10],[0,z-16],[44,z+10],[0,z-4]])
      }
  }
}
