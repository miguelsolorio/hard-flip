// Play the packaged file offline. Capture the opening lines in gameplay quality,
// sampling consecutive scenes during a push from spot 13.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const folder = 'review/locations'
await mkdir(folder,{recursive:true})
const browser = await chromium.launch({args:['--enable-unsafe-swiftshader']})
const errors = []
try {
  const selected = process.argv.slice(2).map(Number)
  for (const i of selected.length ? selected : [3,4,5]) {
    const p = await browser.newPage({ viewport:{width:1100,height:660},offline:true })
    p.on('pageerror', e=>errors.push(e.message))
    p.on('console', m=>{
      if (['error','warning'].includes(m.type()) && !m.text().includes('GPU stall due to ReadPixels'))
        errors.push(m.text().slice(0,500))
    })
    p.on('request', r=>{if (/^https?:/.test(r.url())) errors.push(r.url())})
    await p.addInitScript(()=>{
      localStorage.setItem('hf:setup','[0,0,1]')
      localStorage.setItem('hf:scores','[[110,200,330],[400,500,600]]')
    })
    const snap = name=>p.screenshot({path:folder+'/'+i+'-'+name+'.jpg',quality:92})
    await p.goto(new URL('../Hard-Flip.html',import.meta.url).href)
    await p.click('.pick[data-idx="1"]')
    assert.equal(await p.locator('.locations .card').count(),11)
    await p.waitForTimeout(240)
    if (i === 3) {
      await snap('picker')
      for (const [width,height] of [[393,852],[844,390]]) {
        await p.setViewportSize({width,height})
        await p.waitForTimeout(160)
        await snap('picker-'+width)
        assert(await p.locator('.panel').evaluate(el=>el.scrollWidth<=el.clientWidth))
      }
      await p.setViewportSize({width:1100,height:660})
    }
    await p.click('.card[data-value="'+i+'"]')
    await p.click('[data-action=start]')
    await p.waitForSelector('#game:visible',{timeout:60000})
    await p.keyboard.down('s')
    await p.waitForTimeout(500)
    await p.keyboard.up('s')
    await p.keyboard.press('r')
    await p.keyboard.down('w')
    await snap('start')
    await p.keyboard.press('m')
    await p.waitForSelector('#parkMap')
    await p.keyboard.up('w')
    await p.locator('#mapPreview').evaluate(img=>img.decode())
    await p.waitForTimeout(220)
    await snap('map')
    await p.click('.mapSpot[data-idx="12"]')
    await p.click('[data-action=travel]')
    await p.keyboard.down('w')
    for (let n=0; n<9; n++) {
      if (n===4) await p.keyboard.down('d')
      if (n===5) await p.keyboard.up('d')
      await snap('motion-'+n)
    }
    await p.keyboard.up('w')
    await p.keyboard.press('m')
    await p.waitForSelector('#parkMap')
    const spot=[18,5,2][i-3]
    await p.click('.mapSpot[data-idx="'+spot+'"]')
    const kind=await p.locator('#mapTerrain').textContent()
    assert.equal(kind,['Ball court','Conveyor','Subway'][i-3])
    await p.click('[data-action=travel]')
    assert.equal(await p.locator('#miniMap b').textContent(),kind)
    await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    await snap('exclusive')
    await p.keyboard.down('w')
    for (let n=0; n<3; n++) await snap('approach-'+n)
    await p.keyboard.up('w')
    await p.keyboard.press('c')
    await p.waitForSelector('#photo')
    await snap('photo')
    await p.keyboard.press('Escape')
    await p.keyboard.press('Escape')
    await p.click('[data-action=end]')
    await p.click('[data-action=home]')
    await p.click('[data-action=features]')
    await p.waitForFunction(()=>[...document.querySelectorAll('.featureCard img')].every(e=>e.naturalWidth>0))
    await p.waitForTimeout(220)
    if(i===3)await snap('features')
    console.log(i,kind,'offline travel, photo mode and gallery',errors)
    await p.close()
  }
  assert.deepEqual(errors,[])
} finally { await browser.close() }
