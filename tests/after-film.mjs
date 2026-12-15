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
    let hz=60, observe
    const step=(n,...keys)=>{
      const input=new Set(keys)
      for(let i=0;i<n;i++){
        game.update(1/hz,input)
        film.follow(1/hz)
        park.update(1/hz,game.state)
        film.record()
        observe?.()
      }
    }
    game.state.special=1
    step(29,'KeyU')
    const traces=count()
    const still=()=>renderer.domElement.toDataURL('image/jpeg',.94)
    renderer.render(park.scene,camera)
    const live=still()
    const lightsAt = () => park.sun.target.position.toArray()
    const initialLights = lightsAt()
    film.enter()
    film.show(0,0)
    film.leave()
    const resumed = count()
    step(62)
    const endLights = lightsAt()
    const pos=skater.root.position.clone(), s=game.state
    const time=s.time, score=s.score
    film.enter()
    film.show(29,0)
    const replay=still(), recorded=count()
    film.show(28,0)
    const replayLights = lightsAt()
    film.leave()
    const restoredLights = lightsAt()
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
    function effects(root) {
      root.updateMatrixWorld(true)
      const figures=root.children.filter(o=>o.visible && o.name==='Frozen negative')
      const trail=root.getObjectByName('Silver Ghost • wheel trails')
      const active=root.getObjectByProperty('isSkinnedMesh',true)
      const sample = {
        joints:active.skeleton.bones.flatMap(b=>b.matrixWorld.elements),
        images:figures.map(o=>[o.material.opacity,...o.matrixWorld.elements,
          ...o.skeleton.bones.flatMap(b=>b.matrixWorld.elements)]),
        length:trail.geometry.drawRange.count,
        ribbon:Array.from(trail.geometry.attributes.position.array.slice(0,trail.geometry.drawRange.count+12)),
      }
      if (![sample.joints,sample.ribbon,...sample.images].every(a=>a.every(Number.isFinite)))
        throw Error('Non-finite element in Echo capture')
      return sample
    }
    const checks=[]
    for(hz of [60,120,144,75]){
      film.stop()
      game.resetPosition({x:0,z:20,yaw:0})
      let early
      observe=()=>{
        if (film.frames.length===66 && !early) early=effects(skater.root)
      }
      step(hz)
      game.state.special=1
      step(Math.round(.48*hz),'KeyU')
      const before=effects(skater.root)
      const n=film.frames.length
      observe=undefined
      let active=true
      for(let trial=0;trial<3;trial++){
        film.enter()
        film.show(film.frames.length-1,0)
        active &&= JSON.stringify(effects(skater.root))===JSON.stringify(before)
        for(const i of [0,n-2,n-2,n-1,1])film.show(i,2)
        film.show(65,0)
        active &&= JSON.stringify(effects(skater.root))===JSON.stringify(early)
        film.leave()
      }
      const after=effects(skater.root)
      checks.push({hz,n,images:before.images.length,active,restored:JSON.stringify(before)===JSON.stringify(after)})
    }
    const doubles=[]
    for(const display of [60,75,144]) {
      // Play a 60 Hz take on a higher refresh monitor, including ticks
      // between recorded frames. Fixed ribbon history must stay in world space.
      film.stop()
      hz=60
      game.resetPosition({x:0,z:20,yaw:0})
      step(60)
      game.state.special=1
      step(29,'KeyU')
      step(40)
      film.enter()
      if(!await film.doubles())throw Error('Missing second take')
      const partner=park.scene.children.find(o=>o!==skater.root && o.getObjectByName('Silver Ghost • wheel trails'))
      const trail=partner.getObjectByName('Silver Ghost • wheel trails')
      hz=display
      let previous,previousZ,held=0,drift=0,index,partnerLive
      for(let i=1;i<1.7*hz;i++){
        const priorCount=film.frames.length
        step(1)
        const frame=Math.floor(60*i/hz+1e-7)
        if(i>.4*hz && i<.9*hz){
          const point=trail.localToWorld(new T.Vector3().fromBufferAttribute(trail.geometry.attributes.position,36))
          if(previous?.frame===frame){
            held++
            drift=Math.max(drift,point.distanceTo(previous.point))
          }
          if(previousZ!==undefined && partner.position.z>=previousZ)throw Error('Partner stopped on a straight')
          previous={frame,point}
          previousZ=partner.position.z
        }
        if(i/hz>1.48 && !partnerLive && film.frames.length>priorCount &&
            (display===60 || Math.abs(i*60/hz-frame)>.001)){
          partnerLive=effects(partner)
          index=film.frames.length-1
        }
      }
      if (!partnerLive) throw Error('Missing fractional capture at '+hz+' Hz')
      film.enter()
      film.show(0,0)
      film.show(index,0)
      const partnerReplay=effects(partner)
      film.leave()
      doubles.push({display,held,drift,images:partnerLive.images.length,restored:JSON.stringify(partnerLive)===JSON.stringify(partnerReplay)})
    }
    return {live,replay,traces,resumed,recorded,bonus,scoreDelta,duration,
      initialLights,endLights,replayLights,restoredLights,checks,doubles}
  })
  const {live,replay,...metrics}=result
  mkdirSync('review/after-hours/riders',{recursive:true})
  for (const [name,src] of Object.entries({live,replay})) writeFileSync('review/after-hours/riders/echo-'+name+'.jpg',Buffer.from(src.split(',')[1],'base64'))
  console.log(metrics)
  assert.ok(result.traces>=2 && result.recorded>=2)
  assert.notDeepEqual(result.initialLights,result.endLights)
  assert.deepEqual(result.replayLights,result.initialLights)
  assert.deepEqual(result.restoredLights,result.endLights)
  assert.equal(result.resumed,result.traces)
  for (const check of result.checks) {
    assert.ok(check.images >= 2 && check.restored && check.active,'Echo continuity at '+check.hz+' Hz')
    assert.ok(Math.abs(check.n - .48*60 - 60) < 2,'Uneven capture cadence at '+check.hz+' Hz')
  }
  for(const row of result.doubles) {
    assert.ok(row.display===60 || row.held>0)
    assert.ok(row.drift<.001 && row.images===3 && row.restored,'Partner drift at '+row.display+' Hz')
  }
  assert.equal(result.recorded,result.traces)
  assert.equal(result.bonus,750)
  assert.equal(result.scoreDelta,1190)
  assert.ok(result.duration>14.95 && result.duration<=15)
} finally{await browser.close();await server.close()}
