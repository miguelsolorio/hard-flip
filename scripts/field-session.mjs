// Timed soak using the unmodified offline file. Run the same input schedule
// against both builds. The game's 120-second clock and adaptive tiers stay live.
import { chromium } from 'playwright'
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { locations } from '../src/locations.js'
const [label = 'soak', file = 'Hard-Flip.html', ...parks] = process.argv.slice(2)
if(!parks.length)parks.push(...locations.map((_,index)=>String(index)))
for(const id of parks)assert.ok(/^\d+$/.test(id)&&locations[Number(id)],'Unknown park '+id)
const dir='review/fieldwork/'+label
await mkdir(dir,{recursive:true})
const version=createHash('sha256').update(await readFile(file)).digest('hex')
// The Foldout renders pages from the player's actual covers. The other
// locations can run on a clean checkout without a prior career capture.
const progress=parks.map(Number).includes(9)
  ? JSON.parse(await readFile('review/after-hours/career.json','utf8').catch(error=>{
    if(error.code==='ENOENT')throw Error('Run CAPTURE=1 node tests/after-career.mjs before testing The Foldout')
    throw error
  }))
  : {}
const browser=await chromium.launch({channel:'chromium',args:['--enable-gpu','--use-angle=metal']})
const viewport={width:1280,height:720}
const errors=[]
try {
  for (const id of parks.map(Number)) {
    const path=dir+'/'+id+'.json'
    await rm(path,{force:true})
    const rider=id%5
    const p=await browser.newPage({viewport,offline:true})
    const issues=[]
    p.on('pageerror',e=>issues.push(e.message))
    p.on('console',m=>{if(['error','warning'].includes(m.type())&&!/ReadPixels/.test(m.text()))issues.push(m.text().slice(0,200))})
    p.on('request',r=>{if(/^https?:/.test(r.url()))issues.push('network '+r.url())})
    await p.addInitScript(({id,rider,progress})=>{
      if (localStorage.getItem('hf:setup')) return
      for(const [key,val] of Object.entries(progress)) {
        if(id===9&&key.startsWith('hf:cover')||/^hf:(negative|echo|shift)/.test(key)) localStorage.setItem(key,val)
      }
      localStorage.setItem('hf:shift3','1')
      localStorage.setItem('hf:shift4','1')
      localStorage.setItem('hf:echo','1')
      for (let i=0;i<6;i++)localStorage.setItem('hf:negative'+i,'1')
      localStorage.setItem('hf:setup',JSON.stringify([rider,id,0]))
      localStorage.setItem('hf:online','off')
      localStorage.setItem('hf:music','false')
      localStorage.setItem('hf:comboLearned','true')
    },{id,rider,progress})
    try {
      const start=Date.now()
      console.log(new Date().toISOString(),'Starting',id,locations[id].name)
      await p.goto(pathToFileURL(file).href)
      await p.waitForSelector('.pick')
      const menu=Date.now()-start
      assert((await p.locator('.pick').nth(1).textContent()).includes(locations[id].name))
      const shot=name=>p.screenshot({path:dir+'/'+id+'-'+name+'.jpg',quality:93})
      await p.locator('[data-action=start]').click()
      await p.waitForSelector('#world:visible')
      const load=Date.now()-start-menu
      const time=Date.now()
      await p.evaluate(id=>{
        const canvas=document.querySelector('#world'), gl=canvas.getContext('webgl2')
        const gpu=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
        const keys=new Set(), intervals=[], sizes={},events=[]
        let offset,previous,segment=-1
        const press=(code,down)=>{
          if(keys.has(code)===down) return
          if(down)keys.add(code)
          else keys.delete(code)
          window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true,cancelable:true}))
        }
        const tick=t=>{
          if(document.querySelector('dialog[open] [data-action=home]'))return
          offset??=t
          const seconds=(t-offset)/1000
          if(previous!=null)intervals.push(t-previous)
          previous=t
          const size=canvas.width+'x'+canvas.height
          sizes[size]=(sizes[size]||0)+1
          const n=Math.floor(seconds/15), u=seconds-15*n
          if(n!==segment) {
            segment=n
            events.push({at:seconds,score:document.querySelector('#score').textContent,clock:document.querySelector('#clock').textContent,size})
          }
          press('KeyR',n>0&&u<.18&&seconds<115)
          press('KeyW',u<12&&seconds<117)
          press('KeyL',id===11&&u<2.9||n%2===1&&u>5.4&&u<7)
          press('Space',u>4.6&&u<5.15)
          press('KeyJ',u>5.19&&u<5.38||u>10&&u<10.15)
          press('KeyK',u>8.4&&u<8.64)
          press('KeyU',n>0&&u>11.1&&u<11.3)
          press('KeyD',n%3===0&&u>6&&u<6.95)
          press('KeyA',n%3!==0&&u>6.5&&u<8)
          press('KeyI',u>11.8&&u<12.52)
          requestAnimationFrame(tick)
        }
        window.samples={gpu,intervals,sizes,events}
        requestAnimationFrame(tick)
      },id)
      for(const [second,name] of [[1.75,'ride'],[5.45,'flip'],[28,'coast'],[66,'route'],[104,'late']]){
        await p.waitForTimeout(Math.max(1,time+second*1000-Date.now()))
        await shot(name)
      }
      await p.waitForSelector('dialog[open] [data-action=home]',{timeout:45000})
      const duration=Date.now()-time
      await shot('finish')
      const {gpu,intervals,sizes,events}=await p.evaluate(()=>window.samples)
      intervals.sort((a,b)=>a-b)
      const q=n=>Number(intervals[Math.floor(intervals.length*n)].toFixed(2))
      const score=await p.locator('#score').textContent()
      const summary=await p.locator('dialog').innerText()
      const record=()=>p.evaluate(id=>{
        const stored=JSON.parse(localStorage.getItem('hf:scores')||'[]')
        return {points:stored[0]?.[id],setup:localStorage.getItem('hf:setup'),
          bytes:Object.entries(localStorage).reduce((n,[key,v])=>n+2*(key.length+v.length),0)}
      },id)
      const storage=[await record()]
      const cover=await p.evaluate(i=>localStorage.getItem('hf:cover'+i)||'',id)
      if(cover.startsWith('data:image/webp'))await writeFile(dir+'/'+id+'-issue.webp',Buffer.from(cover.split(',')[1],'base64'))
      await p.locator('[data-action=home]').click()
      storage.push(await record())
      await p.reload()
      await p.waitForSelector('.pick')
      storage.push(await record())
      const saved=await p.locator('#recordScore').textContent()
      const sampledMs=intervals.reduce((total,dt)=>total+dt,0)
      const report={version,location:locations[id].name,id,rider,gpu,menu,load,duration,viewport,sizes,frames:intervals.length,sampledMs,
        fps:Math.round(intervals.length*100000/sampledMs)/100,wallFps:Math.round(intervals.length*100000/duration)/100,
        median:q(.5),p95:q(.95),p99:q(.99),over50:intervals.filter(ms=>ms>50).length,
        summary,score,saved,storage,printed:!!cover,events,issues}
      console.log(new Date().toISOString(),id,score,saved,report.fps,report.p95,sizes,issues)
      assert.notEqual(score,'0')
      assert.equal(score,saved)
      for(const entry of storage) assert.equal(entry.points,Number(score.replaceAll(',','')))
      assert.deepEqual(issues,[])
      if(id>=11)assert.ok(cover,'No issue printed for '+id)
      await writeFile(path,JSON.stringify({...report,ok:true},null,2))
    }catch(e){
      console.error(id,e.message,issues)
      errors.push([id,e.message,issues])
      await p.screenshot({path:dir+'/'+id+'-error.jpg'}).catch(()=>{})
    }finally{await p.close()}
  }
}finally{await browser.close()}
assert.deepEqual(errors,[])
