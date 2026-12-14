import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const server = await createServer({server:{host:'127.0.0.1',hmr:false}})
await server.listen()
const browser = await chromium.launch({args:['--enable-unsafe-swiftshader']})
try {
  const page=await browser.newPage()
  await page.goto(server.resolvedUrls.local[0])
  const result = await page.evaluate(async()=>{
    const {createPark}=await import('/src/parks.js')
    const {loadMaps}=await import('/src/lighting.js')
    const {createGame}=await import('/src/physics.js')
    const {spotAt}=await import('/src/districts.js')
    const {earnsIssue}=await import('/src/issues.js')
    const {Group,PerspectiveCamera}=await import('/tests/three.js')
    const park=createPark(10,await loadMaps(10))
    const errors=[]
    for (let i=0;i<25;i++){
      const {spawn,star}=park.spots[i]
      if (spotAt(spawn.x,spawn.z)!==i || spotAt(...star)!==i ||
          park.heightAt(spawn.x,spawn.z)!==48-12*Math.floor(i/5)) errors.push(['spot',i])
    }
    for(const r of park.rails) for(let i=0;i<=12;i++){
      const at=a=>r[a+'1']+(r[a+'2']-r[a+'1'])*i/12
      const collision = park.solids.find(b=>at('y')<b.h && abs(at('x')-b.x)<b.w/2+.43 && abs(at('z')-b.z)<b.d/2+.43)
      if (collision) errors.push(['blocked rail',at('x'),at('z')])
      if (!(at('y')+.08>=park.heightAt(at('x'),at('z')))){
        errors.push(['buried rail',at('x'),at('y'),at('z')])
        break
      }
    }
    const runs=[]
    for (let rider=0;rider<5;rider++){
      const camera=new PerspectiveCamera(62,16/9,.08,490)
      const events=[]
      let cover=false
      const game=createGame(park,{root:new Group(),update(){}},camera,rider,(name,d)=>{
        if(name==='bank') {
          events.push(d.tricks.join(' + '))
          if(earnsIssue(10,park,game.state))cover=true
        }
      })
      const s=game.state
      const drive=(...keys)=>game.update(1/60,new Set(keys))
      let liftFrames=0, flipped=false, replay=false
      for(let i=0;i<1700 && s.z>-119;i++){
        const input=['KeyW']
        if (s.mode==='air' && s.z<98 && !flipped) {
          input.push('KeyJ')
          flipped=true
        }
        if(s.z<0 && s.z>-46) input.push('KeyL')
        drive(...input)
        if (s.carryLine){
          liftFrames++
          if(game.localPose().p.push!==0)throw Error('Pushing on lift')
          if(abs(s.y-park.heightAt(s.x,s.z))>.01) throw Error('Separated from lift')
          if (liftFrames===60){
            const frame=park.getFrame()
            park.setFrame([0,0])
            park.setFrame(frame)
            replay=abs(s.y-park.heightAt(s.x,s.z))<.01
          }
        }
        if(!Number.isFinite(s.x+s.y+s.z+camera.position.y))throw Error('Invalid pose')
      }
      runs.push({rider,events,cover,liftFrames,replay,goals:[...s.cleared],bails:s.bails,z:s.z,y:s.y})
      game.resetPosition({x:0,z:48})
      for(let i=0;i<75;i++)drive('KeyW')
      if(!s.carryLine || game.setMarker())errors.push(['boarding',rider])
      game.resetPosition(park.spots[2].spawn)
      drive()
      if(s.carryLine || s.y!==48 || park.getFrame()[1]!==0)errors.push(['reset',rider])
      game.resetPosition({x:3,z:-99,yaw:Math.PI})
      for(let i=0;i<1350 && s.z<120;i++) drive('KeyW')
      if(s.z<120 || s.y>.1 || s.bails)errors.push(['descent',rider,s.x,s.y,s.z])
      for (const side of [-1,1]) {
        game.resetPosition({x:side*2.5,z:43.98,yaw:.45*side})
        for(let j=0;j<138;j++){
          drive('KeyW')
          if(!s.carryLine || s.x!==side*2.5 || s.yaw!==.45*side ||
              abs(s.z-park.scene.getObjectByName('Sky Ferry').position.z+.02)>.001)
            throw Error('Board drift on ferry')
        }
      }
      for(const [z,floor,transfer] of [[104,12,'Pulse Launch'],[-76,48,'Roof Boost']]){
        for(const yaw of [0,2*Math.PI,-2*Math.PI]) {
          game.resetPosition({x:0,z:z+4,yaw})
          for(let j=0;j<65 && s.mode!=='air';j++)drive('KeyW')
          if (s.mode!=='air' || s.tricks.includes(transfer))throw Error('Premature transfer')
          for(let j=0;j<180 && s.mode==='air';j++)drive('KeyW')
          if (s.y!==floor || s.z>z-22 || !s.tricks.includes(transfer))
            errors.push(['landing',rider,z,yaw,s.y,s.z,s.tricks])
        }
      }
      game.dispose()
    }
    park.dispose()
    return {runs,errors}
    function abs(x){return Math.abs(x)}
  })
  console.log(JSON.stringify(result))
  assert.deepEqual(result.errors,[])
  for (const r of result.runs){
    assert.equal(r.bails,0)
    assert.ok(r.cover && r.replay && r.liftFrames>=140 && r.y===48 && r.z<=-119)
    assert.deepEqual(r.goals,[22,17,12,7])
    assert.deepEqual(r.events,['Heelflip + Pulse Launch','Sky Lift','Nosegrind + Mag Climb','Roof Boost'])
  }
} finally { await browser.close();await server.close() }
