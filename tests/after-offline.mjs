// Run CAPTURE=1 node tests/after-career.mjs first for the six earned covers.
import { chromium } from 'playwright'
import { mkdirSync,readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
const dir='review/after-hours/standalone'
const progress=JSON.parse(readFileSync('review/after-hours/career.json','utf8'))
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
const errors=[]
try {
  const indices=process.argv.slice(2).map(Number)
  for(const i of indices.length?indices:[10,9,8,2,6,7,11,12,13]){
    const p=await browser.newPage({viewport:{width:1100,height:660},offline:true})
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(['error','warning'].includes(m.type())&&!/ReadPixels/.test(m.text())) errors.push(m.text().slice(0,300))})
    p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
    await p.addInitScript(({i,progress})=>{
      for(const [k,v] of Object.entries(progress)) if(k!=='hf:echo')localStorage.setItem(k,v)
      localStorage.setItem('hf:setup',JSON.stringify([i===6?3:0,i,1]))
      localStorage.setItem('hf:music','false')
      localStorage.setItem('hf:comboLearned','true')
    },{i,progress})
    const click=a=>p.click('[data-action="'+a+'"]:visible')
    const shot=async label=>{await p.screenshot({path:dir+'/'+i+'-'+label+'.jpg',quality:92})}
    await p.goto(new URL('../Hard-Flip.html',import.meta.url).href)
    await p.waitForSelector('.pick')
    if(i===9) {
      await click('press')
      await p.waitForTimeout(260)
      await shot('covers')
      await click('volume')
      await p.waitForTimeout(260)
      await shot('bonus')
      await click('unlocks')
      await click('develop')
      await p.waitForTimeout(1550)
      await shot('reveal')
      await p.keyboard.press('Escape')
      await p.keyboard.press('Escape')
      await p.click('.pick[data-idx="0"]')
      await p.waitForTimeout(230)
      assert.equal(await p.locator('.locked').count(),0)
      await shot('roster')
      await click('close')
      await p.click('.pick[data-idx="1"]')
      await p.waitForTimeout(230)
      assert.equal(await p.locator('.locations button').count(),14)
      assert.equal(await p.locator('.locations [data-value="10"] strong').textContent(),'Ion Spire')
      assert.equal(await p.locator('.locations [data-value="11"] strong').textContent(),'Glass Reef')
      assert.equal(await p.locator('.locations [data-value="12"] strong').textContent(),'Sky Fair')
      assert.equal(await p.locator('.locations [data-value="13"] strong').textContent(),'Tilt City')
      await shot('parks')
      await click('close')
    }
    await click('start')
    await p.waitForSelector('#world:visible',{timeout:60000})
    await p.keyboard.down('w')
    if(i===6)await p.keyboard.down('l')
    for(let j=0;j<4;j++){
      await p.evaluate(()=>new Promise(requestAnimationFrame))
      await shot('chase-'+j)
    }
    await p.keyboard.press('f')
    await p.waitForSelector('#filmer')
    await p.keyboard.press('ArrowLeft')
    await shot('replay')
    await p.keyboard.press('Escape')
    await p.keyboard.press('m')
    await p.waitForSelector('#mapPreview')
    await p.locator('#mapPreview').evaluate(el=>el.decode())
    await shot('map')
    console.log(i,await p.locator('#mapName').innerText(),errors)
    await p.close()
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
