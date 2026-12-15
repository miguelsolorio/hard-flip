// Capture the actual picker, career and feature menus on desktop and touch.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

const [label = 'menus', source] = process.argv.slice(2)
const dir = 'review/fieldwork/' + label
await mkdir(dir,{recursive:true})
const server = source ? null : await createServer({server:{host:'127.0.0.1',hmr:false}})
await server?.listen()
const browser = await chromium.launch({channel:'chromium',args:['--enable-gpu','--use-angle=metal']})
const issues = [], layout = []
try {
  for (const [width,height] of [[1440,900],[1280,720],[1024,628],[844,390],[390,844],[320,568]]) {
    const page=await browser.newPage({viewport:{width,height},hasTouch:width<1000})
    await page.addInitScript(()=>localStorage.setItem('hf:online','off'))
    if (source) await page.context().setOffline(true)
    page.on('pageerror',e=>issues.push(e.message))
    page.on('console',m=>{if(['error','warning'].includes(m.type())) issues.push(m.text().slice(0,200))})
    await page.goto(source ? pathToFileURL(resolve(source)).href : server.resolvedUrls.local[0])
    await page.waitForSelector('.pick')
    async function shot(name) {
      await page.evaluate(async()=>{
        await document.fonts.ready
        await Promise.all([...document.images].map(i=>i.decode()))
      })
      const row=await page.evaluate(()=>{
        const grid=document.querySelector('dialog[open] .panel')
        const dimensions = grid && [grid.clientHeight,grid.scrollHeight,grid.clientWidth,grid.scrollWidth]
        const clips=[...document.querySelectorAll('dialog[open] :is(strong,small,.card,button,em)')]
          .filter(b=>b.scrollWidth>b.clientWidth+2||b.scrollHeight>b.clientHeight+2)
          .map(b=>b.innerText.slice(0,28))
        return {dimensions, clips}
      })
      layout.push({width,height,name,...row})
      if (row.dimensions && row.dimensions[3]>row.dimensions[2]) issues.push('Horizontal overflow '+name+' '+width)
      await page.screenshot({path:dir+'/'+name+'-'+width+'.jpg',quality:93,animations:'disabled'})
    }
    const click=action=>page.locator('[data-action="'+action+'"]:visible').first().click()
    await shot('home')
    await click('records')
    await shot('records')
    for(let i=0;i<6;i++) await page.keyboard.press('ArrowDown')
    await shot('end-scores')
    await page.keyboard.press('Escape')
    for(const [i,name] of ['riders','locations'].entries()) {
      await page.locator('.pick').nth(i).click()
      await shot(name)
      if (i===1) {
        const cards = page.locator('.locations .card')
        await page.keyboard.press('ArrowLeft')
        assert.ok(await cards.last().evaluate(c=>c.matches(':focus-visible')))
        await shot('tilt')
        if (await cards.count()>=13) {
          await cards.nth(11).click()
          assert.match(await page.locator('.pick').nth(1).innerText(),/Glass Reef/i)
          await page.locator('.pick').nth(1).click()
          await shot('reef')
        }
      }
      await page.keyboard.press('Escape')
    }
    await click('press')
    await click('volume')
    await shot('annual')
    await page.locator('[data-action="issue"]').last().click()
    await shot('brief')
    const actions=page.locator('.briefing button')
    assert.ok(await actions.count())
    const count=await actions.count()
    for(let turn=1;turn<=count;turn++){
      const j=turn%count
      await page.keyboard.press('ArrowDown')
      const action=actions.nth(j)
      assert.ok(await action.evaluate(el=>el===document.activeElement))
      const box=await action.boundingBox()
      assert.ok(box.y>=0 && box.y+box.height<=height+1)
      await shot('brief-focus-'+j)
    }
    await page.keyboard.press("Escape")
    await page.keyboard.press('Escape')
    await click('features')
    await shot('gallery')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    const focused=page.locator('.featureCard:focus-visible')
    assert.match(await focused.innerText(),/Glass Reef/i)
    await shot('gallery-focus')
    console.log(width,layout.filter(r=>r.width===width&&r.clips.length).map(r=>r.name),issues)
    await page.close()
  }
  await writeFile(dir+'/layout.json',JSON.stringify(layout,null,2))
  assert.deepEqual(issues,[])
} finally {
  await browser.close()
  await server?.close()
}
