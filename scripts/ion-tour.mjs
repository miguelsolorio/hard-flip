// Reproduce chase-camera evidence. Run with "baseline" before course changes.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'

const server = await createServer({server:{host:'127.0.0.1',hmr:false}})
await server.listen()
const browser = await chromium.launch({args:['--enable-unsafe-swiftshader']})
const variant = process.argv[2] || 'candidate'
const folder = 'review/ion-spire/' + variant
await mkdir(folder,{recursive:true})
try {
  const page = await browser.newPage({viewport:{width:1280,height:720}})
  page.on('pageerror', e=>console.error(e))
  page.on('console', m=>{if(['error','warning'].includes(m.type()))console.warn(m.text())})
  await page.goto(server.resolvedUrls.local[0])
  const metrics = []
  for (const index of variant==='baseline'?[0,1,2]:variant==='candidate'?[0,1,2,10]:[10]) {
    const {shots, ...data} = await page.evaluate(async index=>{
      const {createSession}=await import('/src/session.js')
      await document.fonts.ready
      const canvas=document.querySelector('#world')
      const start=performance.now()
      const session=await createSession(canvas,[0,index],()=>{})
      const s=session.state
      const shots={}
      const snap=name=>{shots[index+'-'+name]=canvas.toDataURL('image/jpeg',.94).split(',')[1]}
      snap('spawn')
      const load=performance.now()-start
      const keys=new Set(['KeyW'])
      const tick=n=>{for(let i=0;i<n;i++)session.update(1/12,keys)}
      const times=[]
      for(let i=0;i<10;i++){
        const t=performance.now()
        tick(1)
        canvas.toDataURL('image/jpeg',.5)
        times.push(Math.round(performance.now()-t))
      }
      snap('push')
      if(index===10) {
        for(const [name,x,z,key] of [['pulse',0,108],['lift',0,48],['rail',0,0,'KeyL'],['boost',0,-70],['roof',0,-100],['down',0,-103]]) {
          session.resetPosition({x,z,yaw:name==='down'?Math.PI:0})
          if(key)keys.add(key)
          const last = {lift:8,rail:10}[name] ?? 6
          for(let i=0;i<=last;i++){
            if(i)tick(5)
            snap(name+i)
            if(name==='lift' && [1,3,5,7].includes(i)) {
              session.photo(1.37,.15,-10,50)
              snap('side'+i)
              session.endPhoto()
            }
          }
          if(key)keys.delete(key)
        }
        session.resetPosition({x:0,z:110})
        session.photo(.74,.35,-40,55)
        snap('detail')
      }
      session.dispose()
      return {index,load,times,shots}
    },index)
    metrics.push(data)
    console.log(data)
    for(const [name,data] of Object.entries(shots))await writeFile(folder+'/'+name+'.jpg',Buffer.from(data,'base64'))
  }
  await writeFile(folder+'/metrics.json',JSON.stringify(metrics,null,2))
} finally {await browser.close();await server.close()}
