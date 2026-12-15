// node scripts/after-tour.mjs [6 7 8 9]
// Exercise the routes against the real input and terrain solvers, then render
// chase and wide frames at gameplay quality. No changes to player progress.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { mkdir,writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const server=await createServer({server:{host:'127.0.0.1',hmr:false}})
await server.listen()
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
const errors=[]
try {
  const folder='review/after-parks'
  await mkdir(folder,{recursive:true})
  const indices=process.argv.slice(2).map(Number)
  for (const index of indices.length ? indices:[6,7,8,9]){
    const page=await browser.newPage({viewport:{width:1120,height:630}})
    page.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.type(),m.text().slice(0,300))})
    page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
    await page.addInitScript(()=>localStorage.setItem('hf:online','off'))
    await page.goto(server.resolvedUrls.local[0])
    const result=await page.evaluate(async({index,quick})=>{
      const {createPark}=await import('/src/parks.js')
      const {loadMaps}=await import('/src/lighting.js')
      const {createGame}=await import('/src/physics.js')
      const {earnsIssue}=await import('/src/issues.js')
      const {spotAt}=await import('/src/districts.js')
      const {PerspectiveCamera,Group}=await import('/tests/three.js')
      const park=createPark(index,await loadMaps(index))
      const camera=new PerspectiveCamera(61,16/9,.08,490)
      const problems=[],events=[],frames=[],stills=[]
      const check=(b,m)=>{if(!b)problems.push(m)}
      let model,pool,renderer
      let rider={root:new Group(),update(){}}
      if (!quick) {
        const T=await import('/node_modules/.vite/deps/three.js')
        const {createSkater}=await import('/src/skater.js')
        const {createRiderPool}=await import('/src/riderModel.js')
        pool=createRiderPool()
        model=await pool.acquire(0,true)
        check(model?.scene?.getObjectByName('head'),'Kai missing')
        rider=createSkater(0,model)
        renderer=new T.WebGLRenderer({antialias:true})
        renderer.shadowMap.enabled=true
        renderer.shadowMap.type=T.PCFShadowMap
        renderer.toneMapping=T.NeutralToneMapping
        renderer.toneMappingExposure=1.04
        renderer.setSize(1120,630)
      }
      let cover=false
      const game=createGame(park,rider,camera,0,(type,d)=>{
        if(type==='bank' && earnsIssue(index,park,game.state)) cover=true
        if(['bail','goal','bank','trick'].includes(type))events.push([type,d.name||d.tricks||d.reason||d.spot])
      })
      const s=game.state
      check(park.spots.length===25,'spot count')
      for(const [i,p] of park.spots.entries()) {
        check(spotAt(p.spawn.x,p.spawn.z)===i,'spawn '+i)
        check(spotAt(...p.star)===i,'star '+i)
      }
      for(const r of park.rails) {
        for(let j=0;j<=8;j++) {
          const dim=a=>r[a+'1']+(r[a+'2']-r[a+'1'])*j/8
          if(park.heightAt(dim('x'),dim('z'))>dim('y')+.085){problems.push(['buried rail',r]);break}
        }
      }
      function shot(name){
        if(!renderer)return
        renderer.render(park.scene,camera)
        stills.push([name,renderer.domElement.toDataURL('image/jpeg',.91)])
      }
      const initial=park.getFrame()
      const n=[660,168,252,198][index-6]
      const times=[[0,77,164,292,337,355,431,533,554,594],[0,36,58,77,88,100,134],[0,45,90,135,160,190],[0,43,87,107,124,145]][index-6]
      for(let j=0;j<n;j++) {
        const keys=new Set(['KeyW'])
        if(index===6) {
          keys.add('KeyL')
          if(s.mode==='grind' && s.balance>.16)keys.add('KeyA')
          if(s.mode==='grind' && s.balance<-.16)keys.add('KeyD')
        }
        if(index===8 && j===118) keys.add('KeyJ')
        game.update(1/60,keys)
        park.update(1/60,s)
        if(j%30===0)frames.push([j,s.mode,...[s.x,s.y,s.z].map(n=>+n.toFixed(1)),s.trick])
        if(times.includes(j))shot('chase-'+String(j).padStart(3,'0'))
        check(Number.isFinite(s.x+s.y+s.z),'position')
      }
      if(index===8) {
        game.resetPosition({x:13,z:13.9,yaw:-.16})
        for(let j=0;j<136;j++){
          game.update(1/60,new Set(['KeyL']))
          park.update(1/60,s)
          if(j===59)shot('grind-059')
        }
        for(let i=0;i<100;i++)game.update(1/60,new Set())
        check(events.some(e=>e[1]==='50-50'),'Tonearm grind')
        const woofer=park.spots.find(p=>p.type==='woofer')
        game.resetPosition(woofer.spawn)
        for(let j=0;j<166;j++){
          game.update(1/60,new Set(['KeyW']))
          park.update(1/60,s)
          if(j===109)shot('woofer-109')
        }
      }
      const target=['Pier to Beach','Change Trains','Bass Drop','Cover Story'][index-6]
      check(events.some(e=>e[1]===target),'Missing '+target)
      check(cover,'Bonus issue missing')
      const current=park.getFrame()
      park.setFrame(initial)
      check(JSON.stringify(park.getFrame())===JSON.stringify(initial),'Unable to rewind set')
      park.setFrame(current)
      check(JSON.stringify(park.getFrame())===JSON.stringify(current),'Unable to restore set')
      const score=s.score
      game.dispose();rider.dispose?.();pool?.dispose();park.dispose();renderer?.dispose()
      return {index,frames,score,cover,events,problems,stills}
    },{index,quick:!!process.env.QUICK})
    const {stills,...report}=result
    console.log(JSON.stringify(report))
    for (const [name,png] of stills) await writeFile(folder+'/'+index+'-kai-'+name+'.jpg',Buffer.from(png.split(',')[1],'base64'))
    if (stills.length) await writeFile(folder+'/'+index+'-report.json',JSON.stringify(report,null,2))
    errors.push(...result.problems)
    await page.close()
  }
}finally{
  await browser.close()
  await server.close()
}
assert.deepEqual(errors,[])
