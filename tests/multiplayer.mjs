import { parsePose } from '../relay/src/protocol.js'
import { chromium } from 'playwright'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { serve, prefix } from '../scripts/serve.mjs'

// Exercise built files under the production path with the actual local Worker.
// Separate foreground browser processes avoid the game's automatic blur pause.
const server = serve(0)
await once(server, 'listening')
const base = 'http://127.0.0.1:' + server.address().port + prefix
const errors = [], browsers = []
const options = process.platform === 'darwin' && !process.env.SOFTWARE
  ? { channel:'chromium', args:['--use-angle=metal','--ignore-gpu-blocklist'] }
  : { args:['--enable-unsafe-swiftshader'] }
const shot = async (page, name) => {
  if (!process.env.SNAP) return
  await page.waitForTimeout(250)
  await page.screenshot({path:'review/multiplayer/' + name + '.jpg', quality:93})
}
const waitCount = (p,n) => p.waitForSelector('#parkStatus[data-state="online"][data-count="'+n+'"]')
const waitState = (p,state) => p.waitForSelector('#parkStatus[data-state="'+state+'"]')
async function open(rider, mode, mobile = false) {
  const browser = await chromium.launch(options)
  browsers.push(browser)
  const page = await browser.newPage({
    viewport:mobile ? {width:390,height:844} : {width:1152,height:720},
    // Keep both viewports, but reduce the CPU drawing cost on hosted Linux.
    deviceScaleFactor:process.env.CI && process.platform === 'linux' ? 0.5 : 1,
    hasTouch:mobile,isMobile:mobile,
  })
  page.setDefaultTimeout(60000)
  page.on('websocket',ws=>ws.on('framesent',({payload})=>{
    if (ws.url().endsWith('/v1/presence') && payload === 'counts') return
    if (payload !== 'ping' && !parsePose(payload)) {
      console.error('Invalid frame:',payload)
      errors.push('Invalid pose')
    }
  }))
  page.on('pageerror',e => { errors.push(e.message); console.error(e) })
  page.on('response',r => { if(r.status() >= 400) errors.push(r.status()+' '+r.url()) })
  page.on('console',m => {
    if (m.text().startsWith('socket close')) console.log(new Date(),m.text())
    if (/Shader Error|VALIDATE_STATUS|Could not load skater mesh|GL_INVALID_OPERATION/.test(m.text())) {
      errors.push(m.text().slice(0,450))
      console.error(errors.at(-1))
    }
  })
  await page.addInitScript(([rider,mode])=>{
    localStorage.setItem('hf:setup', JSON.stringify([rider,0,mode]))
    localStorage.setItem('hf:comboLearned','true')
    const timeout=window.setTimeout
    // Exercise the real full-park timer in CI without waiting half a minute.
    window.setTimeout=(fn,ms,...args)=>timeout(fn,(ms>=27000&&ms<=33000)?3000:ms,...args)
    window.framesSent = []
    window.received = []
    window.sockets = []
    const Original = WebSocket
    window.WebSocket = class extends Original {
      constructor(url) {
        super(url)
        if (url.endsWith('/v1/presence')) {
          window.directory = this
          return
        }
        window.sockets.push(this)
        this.addEventListener('message',e=>{
          if (e.data !== 'pong') window.received.push(JSON.parse(e.data))
        })
        this.addEventListener('close', e => console.log('socket close', e.code))
      }
      send(msg) {
        if (msg !== 'ping' && msg !== 'counts') window.framesSent.push(JSON.parse(msg))
        super.send(msg)
      }
    }
    window.fill = async (n,park) => {
      window.fillers ??= []
      for (let i=0;i<n;i++) {
        const s = new Original('ws://127.0.0.1:8787/v1/parks/'+park+'?rider='+i%3)
        await new Promise((resolve,reject)=>{
          s.onmessage=e=>{ if(JSON.parse(e.data).type==='welcome')resolve() }
          s.onclose=()=>reject(new Error('filler not admitted'))
        })
        window.fillers.push(s)
      }
    }
  }, [rider,mode])
  await page.goto(base)
  await page.waitForSelector('#onlineToggle[aria-pressed=true]')
  await page.waitForSelector('#onlineTotal:visible')
  assert.equal(await page.textContent('#onlineTotal'),mobile?'2 players':'0 players')
  assert.equal(await page.textContent('.pick .occupancy'),mobile?'1 / 8':'0 / 8')
  await shot(page, mobile?'menu-touch':'menu')
  await page.click('.pick[data-idx="1"]')
  await page.waitForSelector('.locations .occupancy:visible')
  const cards = page.locator('.locations .occupancy')
  assert.equal(await cards.count(),14)
  assert.equal(await cards.nth(3).textContent(),mobile?'1 / 8':'0 / 8')
  if (!mobile) {
    // An older directory can only report the first eleven parks. Its
    // response should preserve navigation and leave newer counts unknown.
    const hidden = await page.evaluate(() => {
      const data = JSON.stringify({type:'presence', counts:Array(11).fill(0)})
      window.directory.dispatchEvent(new MessageEvent('message', { data }))
      return [...document.querySelectorAll('.locations .occupancy')].map(el=>el.hidden)
    })
    assert.deepEqual(hidden, Array.from({length:14}, (_,i)=>i>=11))
    assert.equal(await page.evaluate(()=>window.directory.readyState),1)
    await page.evaluate(()=>window.fill(1,13))
    await page.waitForFunction(()=>document.querySelector('#onlineTotal').textContent==='1 player')
    assert.equal(await cards.nth(13).textContent(),'1 / 8')
    assert(await cards.nth(13).isVisible())
    assert.equal(await cards.nth(10).textContent(),'0 / 8')
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.value),'0')
    await page.evaluate(()=>window.fillers.pop().close())
    await page.waitForFunction(()=>document.querySelector('#onlineTotal').textContent==='0 players')
  }
  await shot(page, mobile?'parks-touch':'parks')
  await page.keyboard.press('Escape')
  await page.click('[data-action=change][data-idx="1"][data-step="1"]')
  assert.equal(await page.textContent('.pick .occupancy'),'0 / 8')
  await page.click('[data-action=change][data-idx="1"][data-step="-1"]')
  await page.click('[data-action=start]')
  await page.waitForSelector('#world:visible')
  await page.keyboard.down('s')
  assert.equal(await page.evaluate(()=>window.directory.readyState),3)
  return page
}
try {
  const a = await open(0,1)
  await waitCount(a,1)
  await a.evaluate(()=>window.fill(1,3))
  const b = await open(1,0,true)
  await Promise.all([waitCount(a,2),waitCount(b,2)])
  assert.equal(await a.locator('#clock').innerText().then(t=>t.toLowerCase()), 'free skate')
  await Promise.all([a,b].map(p=>p.waitForFunction(()=>window.received.some(e=>e.type==='pose'))))
  for (const page of [a,b]) {
    const first = await page.evaluate(()=>window.received.find(e=>e.type==='pose').pose.p)
    assert.equal(typeof first.darkslide, 'number')
    assert.equal(typeof first.landingQuality, 'string')
  }
  console.log('Two-way poses across modes, third player isolated')
  // On a slow startup the observer can coast past the guest before the
  // first brake input. Reset with the brake held to frame the same drop-in.
  await a.keyboard.press('r')
  // Release steering in the rider's own browser on a simulation frame.
  // Waiting for the observing browser to acknowledge each input can send a
  // rider up and over the wall on CPU WebGL before the brake arrives.
  await b.evaluate(async () => {
    const key = (code,down) => dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', {code}))
    const frame = () => new Promise(requestAnimationFrame)
    const epoch = window.framesSent.at(-1).pose.epoch
    key('KeyS',false)
    key('KeyR',true)
    key('KeyR',false)
    key('KeyD',true)
    let turning = true
    for (let i=0; i<140; i++) {
      await frame()
      const pose = window.framesSent.at(-1).pose
      if (pose.epoch === epoch) continue
      if (turning && Math.abs(pose.q[1])>0.17) {
        key('KeyD',false)
        turning=false
      }
      if (!turning && pose.x>1.1) {
        key('KeyS',true)
        return
      }
    }
    throw Error('Failed to steer away from the drop-in')
  })
  await a.waitForSelector('#guestLabels [data-guest]:visible')
  await a.waitForTimeout(1800)
  await waitCount(a,2)
  await a.waitForFunction(()=>Math.abs(window.received.filter(m=>m.pose).at(-1)?.pose.x-window.framesSent.at(-1)?.pose.x)>0.75)
  await shot(a,'two-riders')
  await shot(b,'two-touch')
  // A slow renderer can carry the steering input all the way up the wall.
  // Reset to a known flat takeoff for the cross-client kickflip assertion.
  await b.keyboard.press('r')
  await b.keyboard.up('s')
  await b.keyboard.press('j')
  await b.waitForFunction(()=>window.framesSent.some(m=>m.pose?.p.trick==='Kickflip'))
  await a.waitForFunction(()=>window.received.some(m=>m.pose?.p.trick==='Kickflip'))
  // The timed session uses wall time, including time spent waiting for the
  // other browser to render. Use Free Skate for the remaining lifecycle tests.
  await b.keyboard.press('Escape')
  await waitCount(a,1)
  await b.waitForFunction(()=>document.querySelector('dialog [data-total]')?.textContent==='2 players')
  assert.equal(await b.textContent('dialog .occupancy'),'1 / 8','exclude the paused rider')
  await shot(b,'pause-counts')
  const departed = await a.evaluate(()=>window.received.length)
  await b.click('dialog [data-action=end]')
  await b.click('dialog [data-action=home]')
  await b.click('[data-action=change][data-idx="2"][data-step="1"]')
  await b.click('#home [data-action=start]')
  await Promise.all([waitCount(a,2),waitCount(b,2)])
  await a.waitForFunction(mark=>window.received.slice(mark).some(m=>m.type==='pose'),departed)
  assert.equal((await b.locator('#clock').innerText()).toLowerCase(),'free skate')
  console.log('Cross-mode kickflip and timed to free transition passed')
  await a.keyboard.press('m')
  await a.waitForSelector('.mapSnapshot')
  await waitCount(b,1)
  await a.waitForTimeout(350)
  await shot(a,'paused-map')
  await a.keyboard.press('Escape')
  await waitCount(b,2)
  const beforeReset = await a.evaluate(()=>window.framesSent.at(-1).pose.epoch)
  await a.keyboard.press('r')
  await b.waitForFunction(epoch=>window.received.some(m=>m.pose?.epoch>epoch),beforeReset)
  await b.keyboard.press('c')
  await waitCount(a,1)
  await b.keyboard.press('c')
  await waitCount(a,2)
  await b.keyboard.press('Escape')
  await b.click('dialog [data-action=online]')
  await b.click('dialog [data-action=resume]')
  await waitState(b,'solo')
  await waitCount(a,1)
  await b.reload()
  await b.waitForSelector('#onlineToggle[aria-pressed=false]')
  assert.equal(await b.evaluate(()=>window.directory),undefined,'saved Solo never opens the directory')
  assert.equal(await b.locator('#onlineTotal').isVisible(),false)
  console.log('Map snapshot, reset, photo, pause and saved Solo passed')
  await a.evaluate(()=>window.fill(7,0))
  await waitCount(a,8)
  await b.click('#onlineToggle')
  await b.waitForFunction(()=>document.querySelector('#onlineTotal').textContent==='9 players')
  assert.equal(await b.textContent('.pick .occupancy'),'Full')
  await b.click('[data-action=start]')
  await waitState(b,'full')
  await shot(b,'full-touch')
  await a.evaluate(()=>window.fillers.pop().close())
  await waitCount(b,8)
  console.log('Ninth player sees Full and automatically joins the open seat')
  await a.evaluate(()=>window.fillers.forEach(s=>s.close()))
  await waitCount(b,2)
  await b.evaluate(()=>window.sockets.at(-1).close(1000))
  await waitState(b,'offline')
  await waitCount(b,2)
  assert.deepEqual(errors,[])
  console.log('Network interruption and recovery passed')
} catch(error) {
  console.error(errors)
  for(const b of browsers) for(const p of b.contexts()[0]?.pages() || []) {
    console.error(await p.evaluate(()=>[document.querySelector('#parkStatus')?.outerHTML,document.querySelector('dialog[open]')?.innerText,JSON.stringify(window.received?.slice(-1)),JSON.stringify(window.framesSent?.slice(-1))]))
  }
  throw error
} finally {
  await Promise.all(browsers.map(b=>b.close()))
  server.close()
}
