import { strict as assert } from 'node:assert'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { mkdirSync,writeFileSync } from 'node:fs'
const server = await createServer({server:{host:'127.0.0.1',hmr:false,watch:null}})
await server.listen()
const browser = await chromium.launch({args:['--enable-unsafe-swiftshader']})
try {
  const page = await browser.newPage()
  await page.goto(server.resolvedUrls.local[0])
  const result = await page.evaluate(async()=>{
    const { createGame } = await import('/src/physics.js')
    const { loadMaps } = await import('/src/lighting.js')
    const { createPark } = await import('/src/parks.js')
    const { createFilmer } = await import('/src/filmer.js')
    const { createSkater } = await import('/src/skater.js')
    const { createRiderPool } = await import('/src/riderModel.js')
    const T = await import('/node_modules/.vite/deps/three.js')
    const park = createPark(0,await loadMaps(0))
    const pool = createRiderPool(), player=4
    const model = await pool.acquire(player,true)
    if (!model) throw Error('Missing Echo mesh')
    const skater = createSkater(player,model)
    const camera = new T.PerspectiveCamera(62,16/9,.08,490)
    const renderer = new T.WebGLRenderer({antialias:true})
    renderer.setSize(960,540)
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFShadowMap
    renderer.toneMapping=T.NeutralToneMapping
    renderer.toneMappingExposure=1.04
    const game = createGame(park,skater,camera,player,(event)=>{if(event==='bank') film.bank()})
    let bonus = 0
    const film = createFilmer({park,camera,game,skater,pool,player,renderer,shadow:game.shadow,
      event(name,d){if(name==='doubles')bonus+=d.points}, draw(lens){renderer.render(park.scene,lens)}})
    const count = ()=>skater.root.children.filter(o=>o.visible && o.name==='Frozen negative').length
    const step=(n,...keys)=>{
      const input=new Set(keys)
      for(let i=0;i<n;i++){
        game.update(1/60,input)
        film.follow(1/60)
        film.record()
      }
    }
    game.state.special=1
    step(29,'KeyU')
    const traces=count()
    const still=()=>renderer.domElement.toDataURL('image/jpeg',.94)
    renderer.render(park.scene,camera)
    const live=still()
    step(62)
    const pos=skater.root.position.clone(), s=game.state
    const time=s.time, score=s.score
    film.enter()
    film.show(29,0)
    const replay=still(), recorded=count()
    film.leave()
    if (pos.distanceTo(skater.root.position)>.0001 || s.time!==time || score!==s.score) throw Error('Replay changed run')
    game.resetPosition()
    film.record()
    step(18)
    step(1,'KeyJ')
    step(100)
    film.enter()
    if(!await film.doubles()) throw Error('No partner')
    step(18)
    step(1,'KeyJ')
    step(100)
    const scoreDelta=s.score-score
    step(930,'KeyS')
    const duration=film.frames.at(-1).p.time-film.frames[0].p.time
    return {live,replay,traces,recorded,bonus,scoreDelta,duration}
  })
  const {live,replay,...metrics}=result
  mkdirSync('review/after-hours/riders',{recursive:true})
  for (const [name,src] of Object.entries({live,replay})) writeFileSync('review/after-hours/riders/echo-'+name+'.jpg',Buffer.from(src.split(',')[1],'base64'))
  console.log(metrics)
  assert.ok(result.traces>=2 && result.recorded>=2)
  assert.equal(result.recorded,result.traces)
  assert.equal(result.bonus,750)
  assert.equal(result.scoreDelta,1190)
  assert.ok(result.duration>14.95 && result.duration<=15)
} finally{await browser.close();await server.close()}
