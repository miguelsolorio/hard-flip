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
  if (process.env.SNAP) await page.screenshot({path:'review/multiplayer/' + name + '.jpg', quality:93})
}
const waitCount = (p,n) => p.waitForSelector('#parkStatus[data-state="online"][data-count="'+n+'"]')
const waitState = (p,state) => p.waitForSelector('#parkStatus[data-state="'+state+'"]')
async function open(rider, mode, mobile = false) {
  const browser = await chromium.launch(options)
  browsers.push(browser)
  const page = await browser.newPage({
    viewport:mobile ? {width:390,height:844} : {width:1152,height:720},
    hasTouch:mobile,isMobile:mobile,
  })
  page.setDefaultTimeout(60000)
  page.on('websocket',ws=>ws.on('framesent',({payload})=>{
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
        window.sockets.push(this)
        this.addEventListener('message',e=>{
          if (e.data !== 'pong') window.received.push(JSON.parse(e.data))
        })
        this.addEventListener('close', e => console.log('socket close', e.code))
      }
      send(msg) {
        if (msg !== 'ping') window.framesSent.push(JSON.parse(msg))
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
  await shot(page, mobile?'menu-touch':'menu')
  await page.click('[data-action=start]')
  await page.waitForSelector('#world:visible')
  await page.keyboard.down('s')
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
  console.log('Two-way poses across modes, third player isolated')
  await b.keyboard.up('s')
  await b.keyboard.down('w')
  await b.keyboard.down('d')
  await b.waitForFunction(()=>Math.abs(window.framesSent.at(-1)?.pose.q[1])>0.19)
  await b.keyboard.up('d')
  await a.waitForFunction(()=>Math.abs(window.received.filter(m=>m.pose).at(-1)?.pose.x-window.framesSent.at(-1)?.pose.x)>1.25)
  await b.keyboard.up('w')
  await b.keyboard.down('s')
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
  await a.keyboard.press('m')
  await a.waitForSelector('.mapSnapshot')
  await waitCount(b,1)
  await a.waitForTimeout(350)
  await shot(a,'paused-map')
  await a.keyboard.press('Escape')
  await waitCount(b,2)
  await a.keyboard.press('r')
  await b.waitForFunction(()=>window.received.some(m=>m.pose?.epoch>1))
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
  console.log('Map snapshot, reset, photo, pause and saved Solo passed')
  await a.evaluate(()=>window.fill(7,0))
  await waitCount(a,8)
  await b.click('#onlineToggle')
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
    console.error(await p.evaluate(()=>[document.querySelector('#parkStatus')?.outerHTML,document.querySelector('dialog[open]')?.innerText,window.received?.slice(-1),window.framesSent?.slice(-1)]))
  }
  throw error
} finally {
  await Promise.all(browsers.map(b=>b.close()))
  server.close()
}
