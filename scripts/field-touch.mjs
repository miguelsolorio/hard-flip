// Play the cover assignments in the built game using native Chromium touch.
import { chromium } from 'playwright'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { locations } from '../src/locations.js'

const file=new URL('../Hard-Flip.html', import.meta.url)
const build=createHash('sha256').update(await readFile(file)).digest('hex')
const folder='review/fieldwork/'+(process.argv[2]||'touch')
await mkdir(folder,{recursive:true})
const browser=await chromium.launch({channel:'chromium',args:['--enable-gpu','--use-angle=metal']})
const issues=[], results=[]
try {
  for (const [width,height] of [[390,844],[844,390],[320,568],[1024,768]]) for(const id of [11,12,13]){
    const p=await browser.newPage({hasTouch:true,isMobile:true,offline:true,viewport:{width,height}})
    p.on('pageerror',e=>issues.push(e.message))
    p.on('request',r=>{if(/^https?:/.test(r.url())) issues.push(r.url())})
    p.on('console',m=>{if(['error','warning'].includes(m.type()))issues.push(m.text().slice(0,200))})
    const c=await p.context().newCDPSession(p)
    const touch=(type,...touchPoints)=>c.send('Input.dispatchTouchEvent',{type,touchPoints})
    const prefix=folder+'/'+id+'-'+width+'-'
    const snap=name=>p.screenshot({path:prefix+name+'.jpg',quality:93})
    await p.goto(file.href)
    await p.tap('[data-action=features]')
    const lead=p.locator('.featureCard:has(small b)').nth(id-11)
    assert.match(await lead.textContent(),new RegExp(locations[id].name,'i'))
    await lead.tap()
    await p.waitForSelector('#world:visible')
    const center=async(selector,id)=>{
      const b=await p.locator(selector).boundingBox()
      assert(b.x>=0 && b.y>=0 && b.x+b.width<=width+1 && b.y+b.height<=height+1)
      assert(b.width>=44&&b.height>=44)
      return {id,x:b.x+.5*b.width,y:b.y+.5*b.height}
    }
    const base=await center('#joystick',1)
    const up={...base,y:base.y-45}
    const grind=await center('#touch [data-code="KeyL"]',2)
    const extra=id===11?[grind]:[]
    await p.evaluate(()=>{
      window.landingSamples=[]
      const sample=()=>{
        const combo=document.querySelector('#combo'), quality=document.querySelector('#quality')
        if(!quality.hidden && !combo.hidden) {
          const a=quality.getBoundingClientRect(), b=combo.getBoundingClientRect()
          window.landingSamples.push({grade:quality.textContent, gap:a.top-b.bottom})
        }
        requestAnimationFrame(sample)
      }
      requestAnimationFrame(sample)
    })
    const start=Date.now()
    await touch('touchStart',base,...extra)
    await touch('touchMove',up,...extra)
    await p.waitForTimeout(640)
    assert.equal(await p.locator('#touch .held').count(),extra.length+1)
    await snap('approach')
    await p.waitForTimeout(Math.max(0,start+2100-Date.now()))
    await snap('line')
    if(id===11) {
      await p.waitForTimeout(Math.max(0,start+2580-Date.now()))
      await touch('touchEnd',grind)
    }
    await p.waitForTimeout(Math.max(0,start+2980-Date.now()))
    await snap('flight')
    await touch('touchEnd')
    assert.equal(await p.locator('#touch .held').count(),0)
    await p.waitForFunction(i=>localStorage.getItem('hf:cover'+i),id,{timeout:6000})
    await snap('bank')
    const gaps=await p.evaluate(()=>window.landingSamples)
    assert(gaps.length,'No landing sample')
    const gap=Math.min(...gaps.map(r=>r.gap))
    assert(gap>=0,'Landing grade overlapped combo by '+(-gap)+' pixels')
    const score=await p.locator('#score').innerText()
    const cover=await p.evaluate(i=>localStorage.getItem('hf:cover'+i),id)
    assert.match(cover,/^data:image\/webp;base64,/)
    await writeFile(prefix+'print.webp',Buffer.from(cover.split(',')[1],'base64'))
    await p.tap('#miniMap')
    await p.waitForSelector('#mapName:visible')
    await p.evaluate(async()=>{
      await Promise.all(document.getAnimations().filter(a=>Number.isFinite(a.effect.getComputedTiming().endTime))
        .map(a=>a.finished.catch(()=>{})))
    })
    await snap('map')
    await p.tap('.mapSpot[data-idx="0"]')
    const destination=await p.locator('#mapName').textContent()
    await p.tap('[data-action=travel]')
    await p.waitForSelector('dialog[open]',{state:'hidden'})
    assert.equal(await p.locator('#miniMap span').textContent(),destination)
    await snap('arrival')
    await p.tap('#miniMap')
    await p.waitForSelector('#mapName:visible')
    await p.tap('dialog[open] .close')
    await p.waitForSelector('dialog[open]',{state:'hidden'})
    assert.equal(await p.locator('#miniMap span').textContent(),destination)
    await p.reload()
    await p.waitForSelector('.pick')
    assert.equal(await p.evaluate(i=>localStorage.getItem('hf:cover'+i),id),cover)
    const row={width,height,id,park:locations[id].name,score,gap,print:cover.length,destination}
    console.log(row)
    results.push(row)
    await writeFile(folder+'/results.json',JSON.stringify({build,results,issues},null,2))
    await p.close()
  }
  assert.deepEqual(issues,[])
} finally {
  await browser.close()
}
