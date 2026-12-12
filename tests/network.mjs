// Run the dev client with virtual time and a silent transport. The live tests
// exercise real sockets. This one needs a half-open connection with no events.
import assert from 'node:assert/strict'
import { createServer } from 'vite'
Object.defineProperty(globalThis, 'localStorage', { value: { getItem:()=>null, setItem:()=>{} }, configurable:true })
const vite = await createServer({ configFile:false, server:{middlewareMode:true,hmr:false,watch:null}, optimizeDeps:{noDiscovery:true} })
const { joinPark, leavePark, setOnline, publishPose } = await vite.ssrLoadModule('/src/network.js')
await vite.close()
let now = 0, tick, retry, state
const sockets = [], removed = []
const engine = {localPose:()=>({}),removePeer:id=>removed.push(id)}
const saved = new Map()
function mock(key, value) {
  saved.set(key, Object.getOwnPropertyDescriptor(globalThis,key))
  Object.defineProperty(globalThis,key,{configurable:true, value})
}
mock('performance',{now:()=>now})
mock('WebSocket',class {
  static OPEN=1
  readyState=1
  sent=[]
  constructor(){ sockets.push(this) }
  send(msg){ this.sent.push(msg) }
  receive(msg){this.onmessage?.({data:JSON.stringify(msg)})}
  close(){this.readyState=3}
})
mock('setInterval',fn=>tick=fn)
mock('clearInterval',()=>{tick=null})
mock('setTimeout',(fn,ms)=>retry={fn,ms})
mock('clearTimeout',()=>{retry=null})
const roster={type:'roster',players:[{id:1,rider:0}]}
try {
  joinPark(engine,0,0,s=>{ state=s.state })
  assert.equal(state,'connecting')
  now+=10100
  tick()
  assert.equal(state,'offline')
  assert.equal(sockets[0].readyState,3)
  retry.fn()
  const s=sockets.at(-1)
  s.receive({type:'welcome',id:1})
  s.receive(roster)
  now+=15100
  tick()
  assert.deepEqual(s.sent,['ping'],'no pose traffic while alone')
  s.receive({...roster,players:[...roster.players,{id:2,rider:1}]})
  assert.equal(JSON.parse(s.sent[1]).type,'pose')
  now+=250
  engine.localPose=()=>({p:{trick:'Kickflip'}})
  publishPose()
  publishPose()
  assert.equal(s.sent.length,3)
  assert.equal(JSON.parse(s.sent.at(-1)).pose.p.trick,'Kickflip')
  now+=25100
  tick()
  assert.equal(state,'offline')
  assert.deepEqual(removed,[2])
  assert.equal(s.readyState,3)
  for(let i=0;i<10;i++){
    assert.ok(retry.ms<=132001)
    retry.fn()
    sockets.at(-1).onclose({code:1006})
  }
  retry.fn()
  const recovered=sockets.at(-1)
  recovered.receive({type:'welcome',id:1})
  recovered.receive(roster)
  assert.equal(state,'online')
  s.receive({type:'full'})
  assert.equal(state,'online','stale transport must not change this run')
  setOnline(false)
  assert.equal(recovered.readyState,3)
  assert.equal(tick,null)
  assert.equal(retry,null)
  console.log('Silent connection and heartbeat expiry, bounded backoff, solo suppression, recovery and teardown passed')
} finally {
  leavePark()
  for(const [key,desc] of saved) {
    if(desc) Object.defineProperty(globalThis,key,desc)
    else delete globalThis[key]
  }
}
