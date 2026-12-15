// Transparent riders each have a depth pass. Check both orderings as the
// still camera rotates across the two lanes, then restore the chase eye.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'

const server=await createServer({server:{host:'127.0.0.1',hmr:false,watch:null}})
await server.listen()
const browser=await chromium.launch(process.platform==='darwin'
  ? {channel:'chromium',args:['--enable-gpu','--use-angle=metal']}
  : {args:['--enable-unsafe-swiftshader']})
const issues=[]
try {
  const page=await browser.newPage({viewport:{width:960,height:540}})
  page.on('pageerror',e=>issues.push(e.message))
  page.on('console',m=>{
    if(['error','warning'].includes(m.type())&&!m.text().includes('ReadPixels'))issues.push(m.text().slice(0,300))
  })
  await page.addInitScript(()=>localStorage.setItem('hf:online','off'))
  await page.goto(server.resolvedUrls.local[0])
  const {shots,orders,spacing,failedJoin}=await page.evaluate(async()=>{
    const {createSession}=await import('/src/session.js')
    const canvas=document.querySelector('#world')
    const session=await createSession(canvas,[4,0],()=>{})
    const {park,film}=session
    session.resetPosition({x:0,z:20,yaw:0})
    const empty=new Set()
    for(let i=0;i<55;i++)session.update(1/60,empty)
    film.enter()
    if (!await film.doubles())throw Error('No doubles take')
    session.update(1/60,empty)
    const riders=park.scene.children.filter(r=>r.getObjectByName('Silver Ghost • surface depth'))
    if(riders.length!==2)throw Error('Missing Echo model')
    riders.sort((a,b)=>a.position.x-b.position.x)
    const spacing=riders[0].position.distanceTo(riders[1].position)
    const layers=()=>riders.map(r=>{
      const depth=r.getObjectByName('Silver Ghost • surface depth')
      const trail=r.getObjectByName('Silver Ghost • wheel trails')
      return [depth.renderOrder,depth.parent.renderOrder,trail.renderOrder]
    })
    const orders={initial:layers()},shots={}
    for(const [view,sign] of [['left',-1],['right',1]]){
      session.photo(sign*1.42,.035,0,50)
      orders[view]=layers()
      shots[view]=canvas.toDataURL('image/jpeg',.94)
    }
    session.endPhoto()
    orders.resume=layers()
    // The status, Resume button and keyboard must survive a rejected load.
    film.doubles=async()=>{throw Error('Synthetic lookup failure')}
    let resumed=false
    const input=session.openFilmer(session,()=>{resumed=true},true)
    const bar=document.getElementById('filmer')
    const button=[...bar.querySelectorAll('button')].find(b=>b.textContent==='Skate doubles')
    await button.onclick()
    const failedJoin={inert:bar.inert,message:bar.querySelector('small').textContent}
    input('Escape')
    failedJoin.closed=resumed&&!bar.isConnected
    session.dispose()
    return {shots,orders,spacing,failedJoin}
  })
  if(process.env.SNAP){
    const path='review/fieldwork/doubles/'
    await mkdir(path,{recursive:true})
    for(const [view,url] of Object.entries(shots))
      await writeFile(path+view+'.jpg',Buffer.from(url.split(',')[1],'base64'))
  }
  console.log(JSON.stringify({orders,spacing,failedJoin,issues}))
  assert.ok(spacing>1)
  assert.deepEqual(orders.left,[[4,5,6],[1,2,3]])
  assert.deepEqual(orders.right,[[1,2,3],[4,5,6]])
  assert.deepEqual(orders.resume,orders.initial)
  assert.deepEqual(failedJoin,{inert:false,message:'Couldn’t load partner',closed:true})
  assert.deepEqual(issues,[])
}finally{
  await browser.close()
  await server.close()
}
