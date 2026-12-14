import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const dir='review/ion-spire/offline'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
const errors=[]
try {
  for(const mobile of [false,true]){
    const p=await browser.newPage({offline:true,viewport:mobile ? {width:390,height:844} : {width:1280,height:720},hasTouch:mobile,isMobile:mobile})
    p.setDefaultTimeout(60000)
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(['warning','error'].includes(m.type())&&!/ReadPixels/.test(m.text()))errors.push(m.text().slice(0,200))})
    p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
    p.on('websocket',ws=>errors.push(ws.url()))
    await p.addInitScript(()=>localStorage.setItem('hf:music','false'))
    const click=selector=>mobile?p.tap(selector):p.click(selector)
    const action=a=>click('[data-action="'+a+'"]:visible')
    const shot=async name=>{
      await p.waitForTimeout(270)
      await p.screenshot({path:dir+'/'+(mobile?'touch':'desktop')+'-'+name+'.jpg',quality:94})
    }
    await p.goto(new URL('../Hard-Flip.html',import.meta.url).href)
    await click('.pick[data-idx="1"]')
    const card='.locations [data-value="10"]'
    await p.locator(card+' img').evaluate(img=>img.decode())
    await p.locator(card).scrollIntoViewIfNeeded()
    await shot('picker')
    await click(card)
    await shot('home')
    assert.match(await p.locator('.pick[data-idx="1"]').textContent(),/Ion Spire/)
    if(!mobile){
      await action('press')
      await action('volume')
      const issue='[data-action="issue"][data-idx="10"]'
      await p.locator(issue).scrollIntoViewIfNeeded()
      await shot('issues')
      await click(issue)
      await shot('briefing')
      await action('assignment')
    }else await action('start')
    await p.waitForSelector('#world:visible')
    await shot('start')
    assert.match(await p.locator('#miniMap span').textContent(),/F1 · Ignition/)
    if(!mobile){
      await p.keyboard.down('w')
      await p.waitForFunction(()=>localStorage.getItem('hf:cover10')?.length>5000,null,{timeout:90000})
      await p.keyboard.up('w')
      await shot('earned')
      await p.keyboard.press('f')
      await p.waitForSelector('#filmer')
      await shot('replay')
      await p.keyboard.press('Escape')
    }
    await action('map')
    await p.locator('#mapPreview').evaluate(img=>img.decode())
    assert.equal(await p.locator('.mapSpot').count(),25)
    await click('.mapSpot[data-idx="2"]')
    await shot('map')
    assert.match(await p.locator('#mapNumber').textContent(),/F5/)
    await action('travel')
    await shot('roof')
    assert.match(await p.locator('#miniMap span').textContent(),/F5 · Solar Crown/)
    console.log(mobile?'Touch':'Desktop','offline park, map and roof passed',errors)
    await p.close()
  }
  assert.deepEqual(errors,[])
} finally {await browser.close()}
