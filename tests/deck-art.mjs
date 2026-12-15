// Browser-level checks on the actual texture submitted to WebGL. Force a
// decode rejection to test an unavailable print without breaking the GLBs.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const standalone = new URL('../Hard-Flip.html',import.meta.url)
const atlas = (await readFile('src/models/decks.webp')).toString('base64')
assert((await readFile(standalone,'utf8')).includes(atlas), 'Missing standalone board prints')
const browser = await chromium.launch({args:['--enable-unsafe-swiftshader']})
const server = await createServer({server:{host:'127.0.0.1',hmr:false,watch:null}})
const issues = []
try {
  await server.listen()
  const open = async (offline,fail=false) => {
    const page = await browser.newPage({offline,viewport:{width:840,height:540}})
    page.on('pageerror',e=>issues.push(e.message))
    page.on('console',m=>{
      if (['warning','error'].includes(m.type())&&!m.text().includes('ReadPixels')) issues.push(m.text().slice(0,200))
    })
    if (offline) page.on('request',r=>{ if(/^https?:/.test(r.url()))issues.push('External request '+r.url()) })
    await page.addInitScript(({prefix,fail})=>{
      localStorage.setItem('hf:online','off')
      localStorage.setItem('hf:setup','[0,0,1]')
      window.deckUploads=[]
      window.decodeFailures=0
      const decode=HTMLImageElement.prototype.decode
      HTMLImageElement.prototype.decode = function(){
        if (fail && (this.src.includes('decks.webp') || this.src.startsWith(prefix))) {
          window.decodeFailures++
          return Promise.reject(new DOMException('Test image unavailable','EncodingError'))
        }
        return decode.call(this)
      }
      for(const fn of ['texImage2D','texSubImage2D']){
        const original=WebGL2RenderingContext.prototype[fn]
        WebGL2RenderingContext.prototype[fn]=function(...args){
          const source=args.at(-1)
          if (!window.skipSamples && source instanceof HTMLCanvasElement && source.width===1024 && source.height===268) {
            const pixels=source.getContext('2d').getImageData(0,0,1024,268).data
            const colors=new Set()
            let opaque=true
            for (let i=0;i<pixels.length;i+=4*37) {
              if (pixels[i+3]!==255) opaque=false
              colors.add((pixels[i]<<16)+(pixels[i+1]<<8)+pixels[i+2])
            }
            window.deckUploads.push({opaque,distinct:colors.size,first:[...colors][0]})
          }
          return original.apply(this,args)
        }
      }
    },{prefix:'data:image/webp;base64,'+atlas.slice(0,128), fail})
    await page.goto(offline?standalone.href:server.resolvedUrls.local[0])
    await page.waitForSelector('.pick')
    return page
  }
  for(const [offline,fail] of [[true,false],[true,true],[false,true]]){
    const p=await open(offline,fail)
    await p.click('[data-action=start]')
    await p.waitForSelector('#world:visible')
    await p.waitForFunction(()=>window.deckUploads.length)
    const {sample,rejections}=await p.evaluate(()=>({sample:window.deckUploads.at(-1),rejections:window.decodeFailures}))
    assert.equal(rejections,Number(fail))
    assert(sample.opaque)
    if(fail) {
      assert.equal(sample.distinct,1)
      assert.equal(sample.first,0x1f1e20)
    } else assert(sample.distinct>500)
    console.log({offline,fail,sample,rejections})
    await p.close()
  }
  const p=await open(false)
  const result=await p.evaluate(async()=>{
    window.skipSamples=true // The churn pass counts textures without CPU readback.
    const {createSkater}=await import('/src/skater.js')
    const {loadDeckArt,deckPrint}=await import('/src/deckArt.js')
    const T=await import('/tests/three.js')
    const cold=deckPrint(0,0x1f1e20)
    const fallback=Array.from(cold.image.getContext('2d').getImageData(2,2,1,1).data)
    if(!await loadDeckArt()||!cold.userData.painted)throw Error('Pending print was never populated')
    const scene=new T.Scene(), renderer=new T.WebGLRenderer()
    renderer.setSize(224,112)
    const cam=new T.PerspectiveCamera(43,2,.08,200)
    cam.position.set(0,-1,0)
    cam.lookAt(0,0,0)
    scene.add(new T.HemisphereLight(0xffffff,0xffffff,2))
    let baseline
    const counts=[], maps=new Set()
    for(let i=0;i<25;i++){
      const rider=createSkater(i%5), board=rider.rig.axis.children[0]
      scene.add(board)
      board.position.set(0,0,0)
      board.rotation.set(0,0,0)
      const map=deckPrint(i%5,0)
      const print=board.children.find(c=>c.material?.map===map)
      if(!print) throw Error('Board replaced shared print')
      if(!i) {
        // Measure the identical assembly with its underside hidden. This
        // isolates the prints from resources used by the other materials.
        print.visible=false
        renderer.render(scene,cam)
        baseline=renderer.info.memory.textures
        print.visible=true
      }
      maps.add(map)
      renderer.render(scene,cam)
      rider.rig.axis.add(board)
      rider.dispose()
      counts.push(renderer.info.memory.textures-baseline)
    }
    for(const map of maps)map.dispose()
    if(renderer.info.memory.textures!==baseline)throw Error('Unexpected retained deck resources')
    renderer.dispose()
    return {fallback,baseline,unique:maps.size,counts}
  })
  assert.deepEqual(result.fallback,[31,30,32,255])
  assert.equal(result.unique,5)
  assert.deepEqual(result.counts,Array.from({length:25},(_,i)=>Math.min(i+1,5)))
  assert.deepEqual(issues,[])
  console.log('Cold load and twenty repeat rider changes',result)
} finally {
  await browser.close()
  await server.close()
}
