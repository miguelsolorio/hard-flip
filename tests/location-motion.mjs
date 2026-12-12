// Capture every presented game view in sequence without entering photo mode.
// Assemble frames live in Chromium, before the WebGL drawing buffer is cleared.
import { chromium } from 'playwright'
import { writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const selected = process.argv.slice(2).map(Number)
  for (const id of selected.length ? selected : [5, 3, 4]) {
    const page = await browser.newPage({viewport: {width: 960, height: 576}, offline: true})
    await page.addInitScript(id => localStorage.setItem('hf:setup', JSON.stringify([0,id,1])),id)
    await page.goto(new URL('../Hard-Flip.html', import.meta.url).href)
    await page.click('[data-action=start]')
    await page.waitForSelector('#game:visible',{timeout:60000})
    const sample = async (name, total, turn) => {
      const { overview, last, frames } = await page.evaluate(async ({total,turn}) => {
        const world = document.querySelector('#world')
        const sheet = document.createElement('canvas')
        sheet.width = 5*320
        sheet.height = Math.ceil(total/5)*192
        const ctx = sheet.getContext('2d')
        const frames = []
        const key = (code, down) => window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code}))
        key('KeyW',true)
        for (let i=0; i<total; i++) {
          await new Promise(requestAnimationFrame)
          ctx.drawImage(world, i%5*320, Math.floor(i/5)*192,320,192)
          if (turn && i===14) key('KeyD',true)
          if (turn && i===16) key('KeyD',false)
          frames.push(world.toDataURL('image/jpeg',.9))
        }
        key('KeyW',false)
        return { overview: sheet.toDataURL('image/jpeg',.91), last: frames.at(-1), frames }
      }, {total,turn})
      const save = (file,url) => writeFile('review/locations/'+id+'-'+file+'.jpg', Buffer.from(url.split(',')[1],'base64'))
      assert(last.length>5000)
      await save(name,overview)
      if(name==='north') {
        for(let n=0; n<frames.length; n++) await save('north-'+n,frames[n])
      }
      console.log(id,name,total)
    }
    await page.keyboard.press('r')
    await sample('sequence',30,true)
    if(id===5) {
      await page.keyboard.press('m')
      await page.waitForSelector('#parkMap')
      await page.click('.mapSpot[data-idx="2"]')
      await page.click('[data-action=travel]')
      await sample('north',45,false)
    }
    await page.close()
  }
} finally { await browser.close() }
