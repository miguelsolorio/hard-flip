// Exercise navigation, controller scrubbing and new feature spawns in the actual offline file.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { earnsIssue } from '../src/issues.js'

const table = { spots: {12: {meetsGoal: s => s.table}} }
const earns = (tricks, target = true) => earnsIssue(3,table,{tricks,table:target})
assert.ok(earns(['Darkslide','Heelflip','FS 180°','FS 360°','Nose Manual']))
assert.ok(!earns(['50-50','BS 180°','Manual']))
assert.ok(!earns(['50-50','Manual','Kickflip']))
assert.ok(!earns(['50-50','Kickflip','Manual'],false))
assert.ok(!earns(['50-50','Kickflip','Indy','Manual']))
console.log('Bellwood accepts rotational bonuses and requires the table, flip and manual in sequence')

const out = 'review/feedback/verified/'
if (process.env.SNAP) mkdirSync(out,{recursive:true})
const b = await chromium.launch({args:['--enable-unsafe-swiftshader']})
try {
  const p = await b.newPage({viewport:{width:960,height:600},offline:true})
  p.setDefaultTimeout(60000)
  const errors = []
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if (['error','warning'].includes(m.type()) && !/ReadPixels/.test(m.text())) errors.push(m.text().slice(0,200))})
  p.on('request',r=>{if (/^https?:/.test(r.url())) errors.push(r.url())})
  await p.addInitScript(()=>{
    const pad = {id:'Xbox',mapping:'standard',connected:true,axes:[0,0],buttons:[]}
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]})
    window.padFrame = async button => {
      pad.buttons = []
      if (button != null) pad.buttons[button] = {pressed:true}
      await new Promise(requestAnimationFrame)
    }
    localStorage.setItem('hf:music','false')
    localStorage.setItem('hf:comboLearned','true')
  })
  const shot = async name=>{
    if (!process.env.SNAP) return
    await p.waitForTimeout(220)
    await p.screenshot({path:out+name+'.jpg',quality:92})
  }
  const click = action=>p.click('[data-action="'+action+'"]:visible')
  const tap = key=>p.evaluate(async key=>{await padFrame(key); await padFrame()},key)
  const focused = selector=>p.evaluate(s=>document.activeElement.matches(s),selector)
  const checkFocus = async s=>assert.ok(await focused(s),'Expected focus on '+s)
  const title = ()=>p.locator('dialog h2').textContent()
  await p.goto(new URL('../Hard-Flip.html',import.meta.url).href)
  await p.waitForSelector('.pick')
  const fits = async selector => {
    for (const [width,height] of [[320,568],[390,844],[844,390]]) {
      await p.setViewportSize({width,height})
      await p.waitForTimeout(200)
      const ok = await p.locator(selector).evaluateAll(buttons => buttons.length && buttons.every(b=>{
        const panel = b.closest('.panel')?.getBoundingClientRect()
        const r = b.getBoundingClientRect()
        return r.height >= 44 && r.top >= (panel?.top ?? 0) && r.bottom <= (panel?.bottom ?? innerHeight)
          && r.left >= 0 && r.right <= innerWidth
      }))
      assert.ok(ok,selector+' visible and tappable at '+width+'×'+height)
    }
    await p.setViewportSize({width:960,height:600})
  }
  await tap(7)
  await fits('.volumes button')
  await checkFocus('.rack [data-idx="0"]')
  await tap(0)
  assert.equal(await title(),'Salt air')
  await tap(1)
  await checkFocus('.rack [data-idx="0"]')
  await tap(15)
  await tap(0)
  assert.equal(await title(),'Mind the gap')
  await tap(1)
  await checkFocus('.rack [data-idx="1"]')
  await shot('cover-focus')
  await click('volume')
  await checkFocus('.rack [data-idx="6"]')
  await click('unlocks')
  await tap(1)
  await checkFocus('.rack [data-idx="6"]')
  await tap(1)
  for (const [row,value] of [[0,3],[0,4],[1,9]]) {
    await p.click('.pick[data-idx="'+row+'"]')
    const card = '.card[data-value="'+value+'"]'
    await p.click(card)
    assert.equal(await title(),'Darkroom')
    await tap(1)
    await checkFocus(card)
    await tap(1)
  }
  await p.evaluate(()=>{for(let i=0;i<6;i++)localStorage.setItem('hf:negative'+i,'1')})
  await p.reload()
  await p.click('.pick[data-idx="0"]')
  await p.click('.card.locked[data-value="4"]')
  await click('develop')
  assert.equal(await title(),'Echo')
  await tap(1)
  await checkFocus('.card:not(.locked)[data-value="4"]')
  await tap(1)
  console.log('Controller selects and restores issues, volumes, skaters, parks and newly developed Echo')
  const field = p.locator('#filmer input')
  const position = async ()=>Number(await field.inputValue())
  const hints = ()=>p.locator('[data-action=marker] small, [data-action=film] small').allTextContents()
  for (const [feature,spot] of [['Ferris wheel','Wonder Wheel'],['Train transfer','Change Trains'],['Turntable','Side A'],['Cover jump','Centerfold']]) {
    if (feature==='Cover jump') {
      // Simulate the six published images in a fresh browser context, earned in after-career.
      await p.evaluate(()=>{
        const img=document.createElement('canvas').toDataURL()
        for(let i=0;i<6;i++) localStorage.setItem('hf:cover'+i,img)
      })
      await p.reload()
    }
    await click('features')
    const card=p.locator('.featureCard').filter({hasText:feature})
    assert.equal(await card.locator('.featureLock').count(),0)
    await card.click()
    await p.waitForSelector('#world:visible')
    assert.equal(await p.locator('#miniMap span').textContent(),spot)
    await shot('feature-'+feature.replace(' ','-'))
    if(feature==='Ferris wheel'){
      await p.waitForTimeout(3400)
      await p.keyboard.press('Escape')
      await fits('dialog .options button')
      assert.deepEqual(await hints(),['Q','F'])
      await tap(13)
      assert.deepEqual(await hints(),['RT',''])
      await shot('pad-hints')
      await p.keyboard.press('ArrowUp')
      assert.deepEqual(await hints(),['Q','F'])
      await p.keyboard.press('f')
      await fits('#filmer button')
      const end=await position()
      assert.ok(end>5)
      await tap(14)
      assert.equal(await position(),end-1,'Tap steps one frame')
      await p.evaluate(async()=>{
        await padFrame(14)
        const start=performance.now()
        while (performance.now()-start < 1100) await padFrame(14)
        await padFrame()
      })
      const held=await position()
      const time=parseFloat(await p.locator('#filmer output').textContent())
      assert.ok(held < end-2 && time < -1.4,'Hold seeks across replay seconds')
      await p.waitForTimeout(420)
      assert.equal(await position(),held,'Release stops scrubbing')
      await tap(15)
      assert.equal(await position(),held+1)
      await tap(1)
      await p.waitForSelector('#filmer',{state:'detached'})
      console.log('Pause input hints and replay tap, hold and release passed', {end,held,time})
    }
    await p.keyboard.press('Escape')
    await click('end')
    await click('home')
    assert.match(await p.locator('.pick[data-idx="1"]').innerText(),/Pacific Park/i)
    console.log(feature,'→',spot,'and back')
  }
  // The first confirm should enter the highlighted feature directly.
  await tap(11)
  await checkFocus('.featureCard[data-idx="0"]')
  await tap(0)
  await p.waitForSelector('#world:visible')
  assert.equal(await p.locator('#miniMap b').textContent(), 'Halfpipe')
  await click('pause')
  await click('end')
  await click('home')
  // Reject only this cover write. It remains downloadable in this session.
  await p.evaluate(()=>{
    const set=Storage.prototype.setItem
    Storage.prototype.setItem=function(key,value){
      if(key==='hf:cover12') throw new DOMException('Full','QuotaExceededError')
      return set.call(this,key,value)
    }
  })
  await click('features')
  await p.locator('.featureCard:has-text("Sun ring")').click()
  await p.waitForSelector('#world:visible')
  await p.keyboard.down('w')
  await p.waitForFunction(()=>document.querySelector('#banner').textContent.includes('Temporary cover'))
  await p.keyboard.up('w')
  await click('pause')
  await click('film')
  await p.click('#filmer button:has-text("Use as cover")')
  assert.match(await p.locator('#filmer [role=status]').textContent(),/Temporary cover · Save before leaving/)
  await p.click('#filmer button:has-text("Resume")')
  await click('pause')
  await click('press')
  assert.match(await p.locator('dialog').innerText(),/temporary/i)
  await p.click('[data-action="issue"][data-idx="12"]')
  const [file]=await Promise.all([p.waitForEvent('download'),click('saveIssue')])
  assert.equal(file.suggestedFilename(),'Hard-Flip-13.webp')
  assert.equal(await file.failure(),null)
  assert.equal(await p.evaluate(()=>localStorage.getItem('hf:cover12')),null)
  console.log('Controller quick launch and temporary cover download passed')
  assert.deepEqual(errors,[])
} finally { await b.close() }
