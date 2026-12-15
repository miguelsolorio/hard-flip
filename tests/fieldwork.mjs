import { chromium } from 'playwright'
import { createServer } from 'vite'
import assert from 'node:assert/strict'

const server = await createServer({ server: { host: '127.0.0.1', hmr: false } })
await server.listen()
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const errors = []
try {
  for (const id of [11, 12, 13]) {
    const page = await browser.newPage()
    page.on('pageerror', e => errors.push(e.message))
    await page.addInitScript(() => localStorage.setItem('hf:online', 'off'))
    await page.goto(server.resolvedUrls.local[0])
    const result = await page.evaluate(async id => {
      const { createGame } = await import('/src/physics.js')
      const { createBonuses } = await import('/src/bonuses.js')
      const { loadMaps } = await import('/src/lighting.js')
      const { createPark } = await import('/src/parks.js')
      const { spotAt } = await import('/src/districts.js')
      const { issues, earnsIssue } = await import('/src/issues.js')
      const { Group, PerspectiveCamera } = await import('/tests/three.js')
      const park = createPark(id, await loadMaps(id))
      const camera = new PerspectiveCamera(62, 1.8, .08, 490)
      const chimes=[], failures = [], tricks = new Set(), goals = [], covers = []
      const drive = rider => createGame(park, {root:new Group(), update() {}}, camera, rider, (type, detail) => {
        if (type === 'rollover') chimes.push(detail.step)
        if (type !== 'bank') return
        for (const t of detail.tricks) tricks.add(t)
        if (earnsIssue(id, park, game.state)) covers.push(game.state.time)
      })
      let game = drive(0), s = game.state
      const bonus = createBonuses(park, id, s, () => {})
      const run = (frames, ...buttons) => {
        const input = new Set(buttons)
        for (let j = 0; j < frames; j++) {
          game.update(1/60, input)
          park.update(1/60, s)
          if (s.pickups) bonus.update(1/60, camera)
          if (!Number.isFinite(s.x + s.y + s.z + camera.position.length())) throw Error('Nonfinite pose')
        }
      }
      if (park.spots.length !== 25 || park.props.rooms.length !== 2 || park.spots[12].name !== issues[id][1] ||
          park.spawn.z !== park.spots[12].spawn.z) failures.push('layout')
      const advertised={
        11:{hull:[2,15],vent:[8,21],rayrail:[13]},
        12:{silk:[8,20],tether:[12,23],thermal:[13]},
        13:{orbit:[8,23],flipper:[12,19],jackpot:[13]}
      }
      for(const [type,spots] of Object.entries(advertised[id]))
        for(const number of spots)if(park.spots[number-1].type!==type)failures.push(['map label',number,type])
      const first = park.getFrame()
      run(120)
      if (JSON.stringify(first) === JSON.stringify(park.getFrame())) failures.push('clock stopped')
      park.setFrame(first)
      if (JSON.stringify(first) !== JSON.stringify(park.getFrame())) failures.push('rewind')
      for (const [i, spot] of park.spots.entries()) {
        const { x, z } = spot.spawn
        game.resetPosition(spot.spawn)
        if (s.y > .01 || spotAt(x,z)!==i || spotAt(...spot.star)!==i) failures.push([i,'spawn or star'])
        tricks.clear()
        run(430,'KeyW')
        const expected = {loop:'Full Loop', mega:'Mega Gap', vent:'Blowhole', thermal:'Dawn Patrol', jackpot:'Jackpot'}[spot.type]
        if (expected && !tricks.has(expected)) failures.push([i,spot.type,'missing',expected,...tricks])
        if (i >= 5 && spot.z-s.z < 31) failures.push([i,spot.type,'obstruction',s.x,s.z])
        const star = s.pickups[i]
        star.star.visible = true
        star.taken = false
        game.resetPosition({x:star.x,z:star.z+2.5})
        run(30)
        if (!star.taken) failures.push([i,'unreachable star'])
      }
      for (const r of park.rails) {
        for (let j=0;j<=10;j++) {
          const at = axis => r[axis+'1'] + j/10*(r[axis+'2']-r[axis+'1'])
          const x = at('x'), y = at('y'), z = at('z')
          if (!Number.isFinite(x+y+z) || park.heightAt(x,z) > y+.08) {
            failures.push(['buried rail',x,y,z])
            break
          }
          if (!park.props.indoorRails.has(r) && park.props.rooms.some(room =>
            Math.abs(x-room.x)<room.w/2+.4 && Math.abs(z-room.z)<room.d/2+1)) {
            failures.push(['rail through room',x,z])
            break
          }
        }
      }
      if (id === 13) {
        // A short opening carve can put the lens behind two adjacent bumpers.
        // Guard against sudden camera jumps and losing the rider below frame.
        const aspect=camera.aspect
        for (camera.aspect of [1280/720,390/844]) {
          camera.updateProjectionMatrix()
          for (const key of ['KeyA','KeyD']) for (const start of [0,40]) {
            game.resetPosition(park.spawn)
            const previous=camera.position.clone()
            const first=start ? 153 : 117
            for (let i=0;i<=first+25;i++) {
              run(1,'KeyW',...(i>=start && i<start+12 ? [key] : []))
              if (i>=first) {
                camera.updateMatrixWorld()
                const body=previous.clone().set(s.x,s.y+.91,s.z).project(camera)
                if (Math.abs(body.x)>=1 || Math.abs(body.y)>=1 || body.z>=1)
                  failures.push(['rider out of frame',camera.aspect,start,key,i,body.toArray()])
                if (camera.position.distanceTo(previous)>2.4)
                  failures.push(['camera jump',camera.aspect,start,key,i])
              }
              previous.copy(camera.position)
            }
          }
        }
        // On a long portrait boom at 30 Hz, a head-on rebound used to
        // swing the eye more than five metres in a single reduced-motion frame.
        game.setCameraOptions(1.5,true)
        camera.aspect=390/844
        camera.updateProjectionMatrix()
        for (const key of ['KeyA','KeyD']) for (let start=0;start<=30;start+=2) {
          game.resetPosition(park.spawn)
          const previous=camera.position.clone()
          for(let i=0;i<=125;i++){
            game.update(1/30,new Set(i>=start&&i<start+6?['KeyW',key]:['KeyW']))
            park.update(1/30,s)
            if(i>25 && Math.abs(s.x)<15 && Math.abs(s.z)<15){
              const travel=camera.position.distanceTo(previous)
              camera.updateMatrixWorld()
              const center=previous.clone().set(s.x,s.y+.91,s.z).project(camera)
              if(travel>2.4 || Math.max(Math.abs(center.x),Math.abs(center.y))>=.85)
                failures.push(['portrait rebound',key,start,i,travel,center.toArray()])
            }
            previous.copy(camera.position)
          }
        }
        game.setCameraOptions(1,false)
        camera.aspect=aspect
        camera.updateProjectionMatrix()
        for (const side of [-1,1]) {
          const x = 14*side
          for (const dir of [-1,1]) {
            for (const speed of [6.2,15]) {
              const z = dir>0 ? -6.5 : 9.5
              game.resetPosition({x,z,speed,yaw:dir>0?Math.PI:0})
              // Enter at platform height, then ride off the actual rail end.
              let grind=false, landed=false
              for(let i=0;i<280;i++){
                run(1,'KeyW','KeyL')
                if (s.mode==='grind') grind=true
                if (grind && s.mode==='ride') {landed=true;break}
                if (s.y+.013<park.heightAt(s.x,s.z)) failures.push(['rail seam',x,s.z,s.y])
              }
              if (!grind||!landed) failures.push(['rail runout',side,dir,speed,s.mode])
            }
          }
          // Enter the top of the middle drum obliquely from the raised
          // platform. Crossing the shoulder must not eject the rider sideways.
          for (const yaw of [.52,.55,.58,.61,.64]) {
            game.resetPosition({x:side*15.95,z:11,yaw:-side*yaw,speed:10})
            s.special=1
            let longest=0, peak=0, onDrum=false
            for(let step=0;step<160;step++){
              const {x,z}=s
              game.update(1/120,new Set(step===0?['KeyW','KeyU']:['KeyW']))
              park.update(1/120,s)
              longest=Math.max(longest,Math.hypot(s.x-x,s.z-z))
              peak=Math.max(peak,s.y)
              if (s.mode==='ride' && s.y>3.2) onDrum=true
            }
            if (longest>.19 || peak<4.1 || yaw===.58&&!onDrum) failures.push(['drum air',side,yaw,longest,peak,onDrum])
          }
          // Strike the spring at different points in its rebound, then
          // land from the neighbouring rail platform at racing speed.
          const drum=park.solids.find(d=>d.onBump && d.x===side*8.7 && d.z===2)
          for (let hit=30;hit<=130;hit+=4) {
            game.resetPosition({x:side*15.95,z:11,yaw:-side*.58,speed:10})
            s.special=1
            let longest=0, crown=false, extra=false
            for(let step=0;step<164;step++){
              const {x,z}=s
              if(step===hit) drum.onBump()
              game.update(1/120,new Set(step===0?['KeyW','KeyU']:['KeyW']))
              park.update(1/120,s)
              longest=Math.max(longest,Math.hypot(s.x-x,s.z-z))
              if(s.mode==='ride' && s.y>3)crown=true
              if(crown && s.mode==='air' && Math.hypot(s.x-drum.x,s.z-drum.z)<2.75)extra=true
            }
            if(longest>.19 || extra) failures.push(['drum rebound',side,hit,longest,extra])
          }
          game.resetPosition({x:side*8.7,z:18,speed:9})
          run(50,'KeyW')
          const frame=park.getFrame()
          if (!frame.slice(4).some(t=>t>0) || Math.abs(s.yaw)<.25) failures.push(['drum contact',side,s.x,s.z])
          run(45,'KeyW')
          park.setFrame(frame)
          if (JSON.stringify(park.getFrame())!==JSON.stringify(frame)) failures.push('drum rewind')
        }
        for(const spot of park.spots.filter(spot=>spot.type==='orbit')){
          const star=s.pickups[park.spots.indexOf(spot)]
          star.taken=false
          star.star.visible=true
          game.resetPosition(spot.spawn)
          run(100,'KeyW','KeyL')
          if(!star.taken || s.mode!=='grind') failures.push('wireform pickup')
        }
      }
      game.dispose()
      bonus.dispose()
      covers.length = 0
      for (let rider = 0; rider < 5; rider++) {
        game = drive(rider)
        s = game.state
        for (const [i, spot] of park.spots.entries()) {
          const { type } = spot
          if (!['rayrail','vent','hull','thermal','tether','silk','jackpot','orbit','flipper'].includes(type)) continue
          const fault = reason => failures.push([rider, i, type, reason, ...tricks, s.mode, s.x, s.z])
          const start = (dx=0, speed=6.5) => {
            game.resetPosition({...spot.spawn,x:spot.spawn.x+dx,speed})
            s.cleared.delete(i)
            tricks.clear()
          }
          start()
          if (spot.meetsGoal({grindRails:new Set([{}]),tricks:['Indy','Manual'],trickPositions:[s,s]})) fault('flat trick counted')
          if (type === 'rayrail' || type === 'tether') {
            run(62,'KeyW','KeyL')
            if (s.mode!=='grind' || spot.meetsGoal(s)) fault('early contact')
            for (const dx of [-.5, 0, .5]) {
              start(dx)
              run(139,'KeyW','KeyL')
              if (s.mode!=='grind' || !spot.meetsGoal(s)) fault('missed crest at '+dx)
              if (type==='rayrail') {
                const projection=park.scene.getObjectByName('Manta projection')
                if(!projection?.visible) fault('missing sonar')
                const f=park.getFrame(), pos=projection.position.clone()
                park.setFrame(first)
                if(projection.visible) fault('stuck sonar')
                park.setFrame(f)
                if(!projection.visible||!pos.equals(projection.position)) fault('sonar rewind')
              }
            }
          }
          if (type === 'jackpot') {
            // A missing pressure switch, or a bypass down the side, is no jackpot.
            start(3.2)
            run(220,'KeyW')
            if (tricks.has('Jackpot') || park.getFrame()[1]) fault('bypass')
            game.resetPosition({...spot.spawn,z:4})
            run(185,'KeyW')
            if (tricks.has('Jackpot') || park.getFrame()[1]) fault('skipped first light')
            // A charged ollie over the middle switch must not count as a touch.
            start()
            run(50,'KeyW')
            run(30,'KeyW','Space')
            run(22,'KeyW')
            if(s.mode!=='air' || Math.abs(s.z-2)>2.35)fault('missed airborne pass')
            run(80,'KeyW')
            if(park.getFrame()[1]!==1 || tricks.has('Jackpot'))fault('airborne switch')
            // Brake after lighting 1. Even a rider who coasts onto 2 must time out.
            start()
            run(74,'KeyW')
            if(park.getFrame()[1]!==1)fault('missing initial light')
            run(360,'KeyS')
            if(park.getFrame()[1]!==0)fault('stale lamp')
            run(120,'KeyW')
            if(tricks.has('Jackpot'))fault('expired sequence')
            for (const dx of [-1.6,0,1.6]) {
              start(dx,15)
              run(90,'KeyW')
              const frame=park.getFrame()
              run(55,'KeyW')
              if (park.getFrame()[1]!==7 || spot.meetsGoal(s)!==true) fault('missed launch '+dx)
              park.setFrame(frame)
              if (frame[1]!==3 || JSON.stringify(park.getFrame())!==JSON.stringify(frame)) fault('lamp rewind')
            }
            start()
            if (park.getFrame()[1]) fault('lights after retry')
            chimes.length=0
            run(170,'KeyW')
            if (chimes.join()!=='0,1,2') fault('bells '+chimes.join())
          }
          if (type === 'orbit') {
            run(66,'KeyW','KeyL')
            if (s.mode!=='grind'||spot.meetsGoal(s)) fault('early contact')
            run(106,'KeyW','KeyL')
            if (s.mode!=='grind'||!spot.meetsGoal(s)) fault('missed turn')
          }
          if (type === 'flipper') {
            for (const side of [-1,1]) {
              // Fast travel points between the flippers. A short steer
              // should line up either chrome spine from the actual drop.
              start()
              run(10,'KeyW','KeyL',side<0?'KeyA':'KeyD')
              run(96,'KeyW','KeyL')
              if (s.mode!=='grind'||!spot.meetsGoal(s)) fault('flipper from map '+side)
              const yaw = .32*side
              start()
              game.resetPosition({x:spot.x+side*7.1-21*Math.sin(yaw),z:spot.z+21*Math.cos(yaw),yaw})
              run(108,'KeyW','KeyL')
              if (s.mode!=='grind'||!spot.meetsGoal(s)) fault('missed flipper '+side)
            }
          }
          if (type === 'silk') {
            run(80,'KeyW')
            run(24,'KeyK')
          }
          if (type==='vent') {
            // A rider who brakes on the grate should get one launch. The
            // vent must wait for an exit before firing on the next approach.
            let launches=0, prev='ride'
            game.resetPosition({x:spot.x,z:spot.z+2.8,speed:2})
            for(let j=0;j<360;j++) {
              run(1,'KeyS')
              if(s.mode==='air' && prev!=='air') launches++
              prev=s.mode
            }
            if(launches!==1 || s.mode!=='ride')fault('repeat vent '+launches)
          }
          if (type==='thermal') {
            // Sweep the substep phase around the lip. A generic pop should
            // never steal the thermal, even at the maximum approach speed.
            const push=new Set(['KeyW'])
            for(const speed of [10,12.5,14,15])for(let n=0;n<=25;n++){
              game.resetPosition({x:spot.x,z:spot.z+4.201+n*.01,speed})
              for(let j=0;j<140 && s.z>spot.z-6;j++) game.update(1/120,push)
              if(s.tricks.filter(t=>t==='Dawn Patrol').length!==1) fault('thermal lip '+speed+'/'+n)
            }
          }
          if (type==='thermal' && !rider) {
            // Turn beyond the launch yaw during flight. The trajectory
            // passes just inside the ring at .288, just outside at .293.
            for(const sign of [-1,1])for(const aim of [.288,.293]){
              game.resetPosition({x:spot.x-sign*2.645,z:spot.z+3.75,yaw:sign*aim,speed:10.4})
              game.update(1/120,new Set(['KeyW']))
              const input=new Set(['KeyW',sign>0?'KeyD':'KeyA'])
              for(let j=0;j<160 && s.z>spot.z-6;j++)game.update(1/120,input)
              if(s.tricks.includes('Dawn Patrol')!==(aim===.288))fault('hoop edge '+sign+'/'+aim)
            }
          }
          if (type === 'thermal' || type === 'vent') {
            // Rewind a live plume or lit gate, then retry without waiting for cooldown.
            start(0,15)
            const busy = () => type === 'vent' ? s.tricks.includes('Blowhole') : s.tricks.includes('Dawn Patrol')
            for(let j=0;j<180 && !busy();j++) run(1,'KeyW')
            if (!busy()) fault('high-speed trigger')
            const active = park.getFrame()
            run(30,'KeyW')
            park.setFrame(active)
            if (JSON.stringify(active)!==JSON.stringify(park.getFrame())) fault('active rewind')
            start()
            if (JSON.stringify(park.getFrame().slice(1))!==JSON.stringify(first.slice(1))) fault('reset left active effect')
            for(let j=0;j<180 && !busy();j++) run(1,'KeyW')
            if (!busy()) fault('retry trigger')
            run(20, type==='vent' ? 'KeyK' : 'KeyW')
          }
          if (type === 'hull') {
            // A tap entirely on deck should not count as a balanced run.
            s.cleared.delete(i)
            game.resetPosition({x:spot.x,z:spot.z+5,speed:12})
            run(1,'KeyI')
            run(90)
            if (s.cleared.has(i)) fault('one frame manual')
            // Carry the line into a neighbour's cell. Travel south to keep
            // even the northernmost sub away from the perimeter wall.
            s.cleared.delete(i)
            game.resetPosition({x:spot.x,z:spot.z+.5,speed:14,yaw:Math.PI})
            run(150,'KeyI')
            if (spotAt(s.x,s.z)===i || s.mode!=='manual') fault('manual did not leave district')
            run(80)
            if(!s.cleared.has(i)) fault('delayed bank lost sub')
            // The player may set the manual before reaching the approach.
            // Credit actual contact, never the parallel lane or a stale retry.
            for (const dx of [0,5.5]) {
              s.cleared.delete(i)
              game.resetPosition({x:spot.x+dx,z:spot.z+16.4,speed:12})
              run(70,'KeyI')
              if (!dx && s.y < 2.04) fault('never reached sub deck')
              run(100)
              if (s.cleared.has(i)!==(dx===0)) fault('manual from approach '+dx)
            }
            start()
            run(76,'KeyW')
            run(29,'KeyI')
          }
          run(148)
          if (!s.cleared.has(i)) fault('goal')
          else if (!rider) goals.push(type)
        }
        game.dispose()
      }
      if (covers.length!==5) failures.push(['cover count',covers.length])
      const rails = park.rails.length
      park.dispose()
      return {id, failures, rails, goals, covers}
    }, id)
    console.log(result)
    errors.push(...result.failures)
    await page.close()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
