// Reproduce rider-height views of the printed skyline and silent beat cues.
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
const dir='review/after-hours/landmarks/'
mkdirSync(dir,{recursive:true})
const save=JSON.parse(readFileSync('review/after-hours/career.json'))
const server=await createServer({server:{host:'127.0.0.1',hmr:false,watch:null}})
await server.listen()
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try {
  const p=await browser.newPage({viewport:{width:960,height:600}})
  await p.goto(server.resolvedUrls.local[0])
  p.on('pageerror',e=>console.error(e))
  const shots=await p.evaluate(async save=>{
    const { createSession }=await import('/src/session.js')
    const { darkroom }=await import('/src/issues.js')
    for(const [k,v] of Object.entries(save))localStorage.setItem(k,v)
    const canvas=document.getElementById('world')
    const photos={}
    const take=name=>photos[name]=canvas.toDataURL('image/jpeg',.94)
    const book=await createSession(canvas,[0,9],()=>{},null,darkroom())
    await new Promise(r=>setTimeout(r,300))
    for(const [i,x,z] of [[0,-100,146],[1,-50,146],[2,0,146],[3,50,146],[4,100,146],[5,-100,86]]) {
      book.resetPosition({x:x+19,z:z-18,yaw:Math.PI+.815})
      book.update(1/60,new Set())
      take('cutout-'+i)
    }
    book.dispose()
    const booth=await createSession(canvas,[0,8],()=>{},null,darkroom())
    booth.resetPosition({x:0,z:-8,yaw:0,speed:0})
    for(let i=0;i<10;i++){
      booth.update(.1,new Set(['KeyS']))
      take('muted-'+i)
    }
    booth.dispose()
    return photos
  },save)
  for (const [name,src] of Object.entries(shots)) writeFileSync(dir+name+'.jpg',Buffer.from(src.split(',')[1],'base64'))
  console.log(Object.keys(shots))
} finally {await browser.close();await server.close()}
