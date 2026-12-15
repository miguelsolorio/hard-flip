// Real chase and orbit cameras. Inspect every two frames of a moving kickflip.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const dir='review/fieldwork/'+(process.argv[2]||'final')+'/flip'
await mkdir(dir,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',hmr:false}})
await server.listen()
const browser=await chromium.launch({channel:'chromium',args:['--enable-gpu','--use-angle=metal']})
const issues = [], transitions = []
try {
  const page=await browser.newPage({viewport:{width:1152,height:720}})
  page.on('pageerror',e=>issues.push(e.message))
  page.on('console',m=>{if(['error','warning'].includes(m.type())&&!/ReadPixels/.test(m.text()))issues.push(m.text().slice(0,300))})
  await page.addInitScript(()=>localStorage.setItem('hf:online','off'))
  await page.goto(server.resolvedUrls.local[0])
  await page.exposeFunction('capture',async (name,jpg)=>writeFile(dir+'/'+name+'.jpg',Buffer.from(jpg.split(',')[1],'base64')))
  for (const [player,name] of ['Kai','Nova','Axel','Luz','Echo'].entries()) {
    const trace=await page.evaluate(async ({player,name})=>{
      const {createSession}=await import('/src/session.js')
      const canvas=document.querySelector('#world')
      await document.fonts.ready
      const session=await createSession(canvas,[player,0],()=>{})
      if(!session.park.scene.getObjectByName('head'))throw Error('Missing GLB '+name)
      session.resetPosition({x:-25,z:51})
      const trace=[]
      let previous=''
      for (let f=0;f<160;f++){
        const input=f>=18&&f<=47?['KeyW']:f>=56&&f<=86?['Space']:f===88?['KeyJ']:[]
        session.update(1/60,new Set(input))
        const s=session.state, state=s.trick||s.mode
        if(previous!==state){trace.push([f,state]);previous=state}
        if(f%2===0 && f>=86 && f<=132 || [12,33,81,141,159].includes(f)){
          const snap = view => window.capture(name+'-'+view+'-'+f,canvas.toDataURL('image/jpeg',.945))
          await snap('chase')
          session.photo(1.25,.033,50,46)
          await snap('side')
          if(f>=90&&f<=120) {
            session.photo(1.39,-.23,102,4)
            await snap('detail')
          }
          session.endPhoto()
        }
      }
      session.dispose()
      return trace
    },{name,player})
    console.log(name,trace)
    assert(trace.some(([,mode])=>mode==='Kickflip'))
    transitions.push({name,trace})
  }
  assert.deepEqual(issues,[])
  await writeFile(dir+'/frames.json',JSON.stringify({park:0,step:60,chase:'gameplay',side:'photo',detail:'photo',transitions},null,2))
} finally {
  await browser.close()
  await server.close()
}
