// Development renderer at gameplay quality. Record at 60 Hz and encode
// every second original frame at 30 fps. LOW uses native 30 Hz updates to
// sustain the software tier. FFMPEG points to a VP9 encoder.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { writeFile, mkdir, readFile, readdir, stat } from 'node:fs/promises'
import { join, sep } from 'node:path'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { locations } from '../src/locations.js'

const routes = [
  ['coast',0,0,13],['junction',1,1,13],['koi',2,2,13],
  ['hawks',3,3,13,130],['freight',4,4,13],['mercer',5,1,13],
  ['manta',11,3,13,155],['plume',11,1,8],['sub',11,2,2],
  ['dawn',12,0,13],['cable',12,4,12,157],['balloon',12,3,8],
  ['jackpot',13,2,13],['return',13,0,8,198],['flipper',13,1,12,128],
]
const [label='reel',...names]=process.argv.slice(2)
const dir='review/fieldwork/'+label
const software=!!process.env.LOW
await mkdir(dir,{recursive:true})
const digest=createHash('sha256')
for(const name of (await readdir('src',{recursive:true})).sort())if(name.endsWith('.js'))digest.update(await readFile('src/'+name))
const hash=digest.digest('hex')
async function fingerprint(){
  const paths=['index.html','package.json','package-lock.json','scripts/standalone.mjs']
  for(const dir of ['src','public']){
    for(const file of await readdir(dir,{recursive:true})){
      const path=join(dir,file)
      if(!file.split(sep).at(-1).startsWith('.')&&(await stat(path)).isFile())
        paths.push(path.split(sep).join('/'))
    }
  }
  paths.push(...(await readdir('.')).filter(name=>name.startsWith('vite.config.')))
  const files={}
  for(const path of paths.sort())files[path]=createHash('sha256').update(await readFile(path)).digest('hex')
  return createHash('sha256').update(JSON.stringify(files)).digest('hex')
}
const inputs=await fingerprint()
const manifest=dir+'/manifest.json'
const step=software?30:60
let results=[]
for(const wanted of names)assert.ok(routes.some(([n])=>n===wanted),'Unknown route '+wanted)
if(names.length){
  const old=await readFile(manifest,'utf8').catch(e=>{if(e.code!=='ENOENT')throw e})
  if(old){
    const previous=JSON.parse(old)
    assert.equal(previous.hash,hash,'Use a fresh directory for a new build')
    assert.equal(previous.inputs,inputs,'Use a fresh directory for different assets')
    assert.equal(previous.step,step)
    assert.deepEqual(previous.issues,[])
    results=previous.results.filter(r=>!names.includes(r.name))
  }
}
const issues=[]
const publish=()=>writeFile(manifest,JSON.stringify({hash,inputs,step,rate:30,issues,results},null,2))
await publish()
const server=await createServer({server:{host:'127.0.0.1',hmr:false,watch:null}})
await server.listen()
const browser=await chromium.launch(software ? {args:['--enable-unsafe-swiftshader']} :
  {channel:'chromium',args:['--enable-gpu','--use-angle=metal']})
try {
  for(const [name,id,player,spot,grind=0] of routes) {
    if(names.length&&!names.includes(name)) continue
    assert.equal(await fingerprint(),inputs,'Inputs changed before '+name)
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    page.on('request',r=>{
      if(/^https?:/.test(r.url())&&new URL(r.url()).hostname!=='127.0.0.1')issues.push(r.url())
    })
    page.on('console',m=>{if(['warning','error'].includes(m.type())&&!m.text().includes('ReadPixels'))issues.push(m.text().slice(0,400))})
    page.on('pageerror',e=>issues.push(e.message))
    await page.addInitScript(()=>localStorage.setItem('hf:online','off'))
    await page.goto(server.resolvedUrls.local[0])
    const encoder=spawn(process.env.FFMPEG||'ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate','30',
      '-c:v','mjpeg','-i','pipe:0','-c:v','libvpx-vp9','-threads','4','-speed','5','-deadline','realtime',
      '-pix_fmt','yuv420p','-b:v',software?'3200k':'6300k',dir+'/'+name+'.webm'],{stdio:['pipe','ignore','inherit']})
    const done=once(encoder,'close')
    await page.exposeFunction('saveImage',async (view,frame,uri)=>{
      const jpg=Buffer.from(uri.split(',')[1],'base64')
      if(view==='chase'&&!encoder.stdin.write(jpg))await once(encoder.stdin,'drain')
      if(view!=='chase'||frame%30===0||frame>=114&&frame<=126)
        await writeFile(dir+'/'+name+'-'+view+'-'+frame+'.jpg',jpg)
    })
    const data=await page.evaluate(async ({name,id,player,spot,grind,step})=>{
      const {createSession}=await import('/src/session.js')
      await document.fonts.ready
      const canvas=document.querySelector('#world')
      const events=[]
      const session=await createSession(canvas,[player,id],(kind,d)=>{
        if (['goal','bank','trick','rollover','bail','bump'].includes(kind)) events.push([kind,d])
      })
      const {state:s,park,film}=session
      if(!park.scene.getObjectByName('head'))throw Error('Missing skinned rider')
      const spawn=park.spots[spot-1].spawn
      if(name==='flipper'){
        const {x,z}=park.spots[spot-1]
        session.resetPosition({x:x+7.1-21*Math.sin(.32),z:z+21*Math.cos(.32),yaw:.32})
      }else session.resetPosition(spawn)
      const trace=[], live=[]
      const tag={
        0:'West Coast • giant octopus',1:'Junction • roof pigeons',2:'Central 13 • koinobori',
        3:'Homecoming • Class of 26',4:'Exhaust L',5:'Mercer express',
        11:'Manta projection',12:'Dawn balloon 1',13:'Silver strike',
      }[id]
      const object=park.scene.getObjectByName(tag)
      if(!object)throw Error('Missing installation '+tag)
      // Compare what actually moved, including vertex animation on the four
      // cloth installations. An unchanged ride clock alone cannot tell us.
      function signature(){
        if(!object.visible)return 'hidden'
        if(id>3)return JSON.stringify([...object.position,...object.quaternion,...object.scale])
        const xyz=object.geometry.getAttribute('position').array
        const bits=new Uint32Array(xyz.buffer,xyz.byteOffset,xyz.length)
        let hash=0
        for(const n of bits) hash=Math.imul(hash^n,16777619)
        return hash
      }
      function lights(){
        const target=park.sun.target.position
        return [target.x,target.y,target.z].map(x=>x.toFixed(4)).join()
      }
      const width=canvas.width, height=canvas.height
      const gl=canvas.getContext('webgl2')
      const gpu=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
      const save=(v,f)=>window.saveImage(v,f,canvas.toDataURL('image/jpeg',.946))
      for(let i=0;i<300;i+=step){
        const keys=new Set(['KeyW'])
        if(i<grind)keys.add('KeyL')
        if(name==='plume'&&i>104&&i<128||name==='balloon'&&i>79&&i<104)keys.add('KeyK')
        if(name==='sub'&&i>=76&&i<120)keys.add('KeyI')
        if(name==='jackpot'&&i===146)keys.add('KeyJ')
        if(id<3&&i===102||id===3&&i===134||id===4&&i===108)keys.add('KeyJ')
        if(i)session.update(step/60,keys)
        if(canvas.width!==width||canvas.height!==height)throw Error('Quality change')
        live.push({state:JSON.stringify(park.getFrame()),pose:signature(),lights:lights()})
        if(i%2===0)await save('chase',i)
        if(i%10===0)trace.push([i,s.mode,s.trick,s.x,s.y,s.z,s.score])
      }
      const end=park.getFrame()
      film.enter()
      const count=film.frames.length
      if(count!==live.length)throw Error('Missing samples '+count+' vs '+live.length)
      const poses=new Set(live.map(f=>f.pose)).size
      if(poses<2&&!(id===11&&name!=='manta'))throw Error('Static installation '+tag)
      function verify(index){
        const sample=live[index]
        if(JSON.stringify(film.frames[index].set)!==sample.state || JSON.stringify(park.getFrame())!==sample.state)
          throw Error('Frame state changed at '+index)
        if(sample.pose!==signature())throw Error('Incorrect pose '+tag+' at '+index)
        if(sample.lights!==lights())throw Error('Light mismatch '+lights()+' vs '+sample.lights+' at '+index)
      }
      for(const i of [128,130,132,134,136,138,140,142,144,146,148,150,152,154,156,158,160,162,164,166,168,170,172,174,176,178,180,210,240,95,70,45,15,0]){
        const index=Math.min(Math.round(i/step),count-1)
        film.show(index,2)
        verify(index)
        await save('side',i)
      }
      film.leave()
      verify(count-1)
      const score=s.score, goals=[...s.cleared]
      session.update(step/60,new Set())
      if(Math.abs(park.getFrame()[0]-end[0]-step/60)>1e-6)throw Error('Resume clock step')
      session.dispose()
      return {width,height,gpu,count,events,trace,score,goals,tag,poses}
    },{id,player,spot,name,grind,step:software?2:1})
    encoder.stdin.end()
    const [code]=await done
    assert.equal(code,0)
    assert.ok(data.events.some(([type])=>type==='bank'),name+' did not bank a trick')
    assert.ok(!data.events.some(([type])=>type==='bail'),name+' bailed')
    if(id>=11)assert.ok(data.goals.includes(spot-1),name+' did not clear its line')
    console.log(name,data.width,data.count,data.score,data.goals,issues.slice(-1))
    await page.close()
    assert.deepEqual(issues,[])
    if(software)assert.match(data.gpu,/SwiftShader|llvmpipe|software rasterizer/i)
    assert.equal(await fingerprint(),inputs,'Inputs changed during '+name)
    results.push({name,location:locations[id].name,player,spot,hash,inputs,...data})
    await publish()
  }
  assert.deepEqual(issues,[])
}catch(error){
  issues.push(String(error))
  await publish()
  throw error
}finally{
  await browser.close()
  await server.close()
}
