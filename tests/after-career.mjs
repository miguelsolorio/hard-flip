import { strict as assert } from 'node:assert'
import { mkdirSync,writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { createServer } from 'vite'
const server = await createServer({server:{host:'127.0.0.1',hmr:false,watch:null}})
await server.listen()
const browser = await chromium.launch({args:['--enable-unsafe-swiftshader']})
try {
  const page = await browser.newPage()
  await page.goto(server.resolvedUrls.local[0])
  const result = await page.evaluate(async capture=>{
    const { createGame } = await import('/src/physics.js')
    const { loadMaps } = await import('/src/lighting.js')
    const { createPark } = await import('/src/parks.js')
    const { createNegative } = await import('/src/contact.js')
    const { darkroom, issues, earnsIssue, printIssue } = await import('/src/issues.js')
    const { PerspectiveCamera, Group } = await import('/tests/three.js')
    const press = darkroom(), stats = []
    const { createFilmer } = await import('/src/filmer.js')
    const { createSkater } = await import('/src/skater.js')
    const { createRiderPool } = await import('/src/riderModel.js')
    const T = await import('/node_modules/.vite/deps/three.js')
    const pool = createRiderPool()
    let renderer
    if (capture) {
      renderer = new T.WebGLRenderer({antialias:true})
      renderer.setSize(780,840)
      renderer.shadowMap.enabled=true
      renderer.shadowMap.type=T.PCFShadowMap
      renderer.toneMapping=T.NeutralToneMapping
      renderer.toneMappingExposure=1.04
    }
    for (let i=0;i<6;i++) {
      const park = createPark(i,await loadMaps(i))
      const spot = park.spots[issues[i][2]]
      const stat = { park:i, spot:spot.name, negative:false, cover:false, tricks:[] }
      const negative = createNegative(park,i,()=>{stat.negative=true; press.collect(i)})
      const model = capture ? await pool.acquire(0,true) : null
      if (capture && !model) throw Error('Missing Kai mesh')
      const skater = model ? createSkater(0,model) : {root:new Group(),update(){}}
      const camera = new PerspectiveCamera(62,780/840,.08,490)
      const game = createGame(park,skater,camera,0,(name,d)=>{
        if (name==='bank') {
          stat.tricks.push(...d.tricks)
          if (earnsIssue(i,park,game.state)) {
            stat.cover=true
            if (i === 3 && d.tricks.includes('BS 180°')) stat.spinCover=true
          }
          if (i===3 && [...game.state.grindRails].some(r=>park.props.indoorRails.has(r))) press.shift(i)
        }
        if (name==='glass' && i===4) press.shift(i)
      })
      const film = capture && createFilmer({park,camera,game,skater,pool,player:0,renderer,shadow:game.shadow,
        draw(lens){renderer.render(park.scene,lens)}})
      const ride = (count,...keys)=>{
        const input = new Set(keys)
        while (count-->0) {
          game.update(1/60,input)
          if (film && !stat.cover) film.record()
          negative.update(game.state)
        }
      }
      game.resetPosition(spot.spawn)
      if (i===0) { ride(55,'KeyJ','KeyI'); ride(1,'KeyK') }
      if (i===1) ride(200,'KeyW')
      if (i===2) ride(165,'KeyL')
      if (i===3) {ride(94,'KeyL'); ride(65,'KeyJ','KeyI')}
      if (i===4) {
        let n=500
        while(n-->0 && !game.state.tricks.includes('Full Loop')) ride(1,'KeyW')
        ride(1,'KeyK')
      }
      if (i===5) {
        game.resetPosition({x:spot.x+2.82,z:spot.z+16})
        ride(64,'KeyL')
      }
      ride(100)
      if (stat.cover) {
        const img=document.createElement('canvas')
        img.width=600;img.height=800
        let shot=img
        if (capture) {
          const rank=f=>(f.p.trick?4:0)+(f.p.mode==='air'?2:0)+Math.min(1,f.p.clearance)-Math.abs(f.p.trickProgress-.5)
          const best=film.frames.reduce((m,f,n)=>rank(f)>rank(film.frames[m])?n:m,0)
          film.enter()
          shot=film.show(best,2)
        }
        press.publish(i,printIssue(shot,i,'Kai Reyes',(await import('/src/locations.js')).locations[i].name))
        if (capture) film.leave()
      }
      if (i === 3) {
        if (!stat.cover) throw new Error('Straight Bellwood line did not earn the cover')
        game.resetPosition(spot.spawn)
        ride(94,'KeyL'); ride(1,'KeyJ','KeyI'); ride(26,'KeyD','KeyI'); ride(39,'KeyI'); ride(100)
        if (!stat.spinCover) throw new Error('Spinning Bellwood line did not earn the cover')
      }
      const room=park.props.rooms[0]
      game.resetPosition({x:room.x,z:room.z+15})
      ride(181)
      ride(1,'KeyJ')
      ride(163)
      if (i===3) {
        game.resetPosition({x:room.x+1.9,z:room.z+8})
        ride(50,'KeyL')
        ride(100)
      }
      stats.push(stat)
      negative.dispose()
      if (capture) { film.dispose(); skater.dispose() }
      game.dispose()
      park.dispose()
    }
    pool.dispose()
    renderer?.dispose()
    const before=press.echo
    press.develop()
    const loaded=darkroom()
    return {stats,shifts:loaded.shifts,before,echo:loaded.echo,luz:loaded.luz,foldout:loaded.foldout}
  },!!process.env.CAPTURE)
  if (process.env.CAPTURE) {
    const save = await page.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(([k])=>/^hf:(cover|negative|shift|echo)/.test(k))))
    mkdirSync('review/after-hours',{recursive:true})
    writeFileSync('review/after-hours/career.json',JSON.stringify(save))
  }
  console.log(JSON.stringify(result))
  assert.ok(!result.before && result.echo && result.luz && result.foldout)
} finally {await browser.close();await server.close()}
