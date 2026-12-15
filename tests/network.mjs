// Run the dev client with virtual time and a silent transport. The live tests
// exercise real sockets. This one needs a half-open connection with no events.
import assert from 'node:assert/strict'
import { createServer } from 'vite'
Object.defineProperty(globalThis, 'localStorage', { value: { getItem:()=>null, setItem:()=>{} }, configurable:true })
const vite = await createServer({ configFile:false, server:{middlewareMode:true,hmr:false,watch:null}, optimizeDeps:{noDiscovery:true} })
const { joinPark, leavePark, setOnline, publishPose, watchPresence } = await vite.ssrLoadModule('/src/network.js')
await vite.close()
let now = 0, tick, retry, state
const sockets = [], removed = []
const engine = {localPose:()=>({p:{mode:'ride',trick:'',darkslide:0,landingQuality:''}}),removePeer:id=>removed.push(id)}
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
const shared={...roster,players:[...roster.players,{id:2,rider:1}]}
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
  s.receive(shared)
  assert.equal(JSON.parse(s.sent[1]).type,'pose')
  assert.deepEqual(JSON.parse(s.sent[1]).pose.p,{mode:'ride',trick:''})
  now+=250
  engine.localPose=()=>({p:{trick:'Kickflip'}})
  publishPose()
  publishPose()
  assert.equal(s.sent.length,3)
  assert.equal(JSON.parse(s.sent.at(-1)).pose.p.trick,'Kickflip')
  for (const [mode,trick,oldMode,oldTrick] of [
    ['wallride','Wallride','ride',''], ['grind','Darkslide','grind','Boardslide'],
    ['air','Clock Out','air',''], ['air','Afterimage','air',''],
  ]) {
    const p=Object.freeze({mode,trick,darkslide:0.5,landingQuality:'Bolts'})
    engine.localPose=()=>({p})
    now+=110
    publishPose()
    assert.deepEqual(JSON.parse(s.sent.at(-1)).pose.p,{mode:oldMode,trick:oldTrick})
  }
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
  recovered.receive({type:'welcome',id:1,poseVersion:2})
  recovered.receive(roster)
  assert.equal(state,'online')
  s.receive({type:'full'})
  assert.equal(state,'online','stale transport must not change this run')
  recovered.receive(shared)
  assert.deepEqual(JSON.parse(recovered.sent[0]).pose,engine.localPose())
  now+=15100
  tick()
  assert.equal(recovered.sent.at(-1),'ping')
  recovered.onmessage({data:'pong'})
  recovered.onclose({code:1006})
  assert.ok(retry.ms<=2751,'stable connection resets backoff')
  for (let i=0;i<2;i++) {
    retry.fn()
    const legacy=sockets.at(-1)
    legacy.receive({type:'welcome',id:1})
    legacy.receive(shared)
    assert.deepEqual(JSON.parse(legacy.sent[0]).pose.p,{mode:'air',trick:''})
    legacy.onclose({code:1008})
    assert.ok(retry.ms>=4500*2**i,'short-lived roster must not reset backoff')
  }
  retry.fn()
  const silent=sockets.at(-1)
  silent.receive({type:'welcome',id:1})
  silent.receive(roster)
  now+=15100
  tick()
  now+=10000
  tick()
  assert.equal(state,'offline')
  assert.ok(retry.ms>=18000,'an unanswered ping must not reset backoff')
  retry.fn()
  const active=sockets.at(-1)
  setOnline(false)
  assert.equal(active.readyState,3)
  assert.equal(tick,null)
  assert.equal(retry,null)
  setOnline(true)
  let counts
  const stop=watchPresence(2, value=>counts=value)
  const menu=sockets.at(-1)
  menu.receive({type:'presence',counts:[0,8]})
  assert.deepEqual(counts,[0,8])
  const refresh=tick
  for (let i=1;i<=4;i++) {
    menu.receive({type:'presence',counts:[i,8]})
    assert.equal(tick,refresh,'busy parks must not defer the snapshot timer')
  }
  tick()
  assert.deepEqual(menu.sent,['counts'])
  retry.fn()
  assert.equal(counts,null,'silence clears the previous counts')
  assert.equal(tick,null)
  retry.fn()
  for(const invalid of [[1], [1,-1], [1,9], [0,1.5], ['1',2]]) {
    sockets.at(-1).receive({type:'presence',counts:invalid})
    assert.equal(counts,null)
    assert.equal(sockets.at(-1).readyState,3)
    retry.fn()
  }
  sockets.at(-1).receive({type:'presence',counts:[1,2]})
  menu.receive({type:'presence',counts:[0,0]})
  assert.deepEqual(counts,[1,2],'ignore an old menu socket')
  stop()
  assert.equal(counts,null)
  assert.equal(sockets.at(-1).readyState,3)
  assert.equal(retry,null)
  const original = Array(11).fill(0)
  const extended = watchPresence(14,value=>counts=value)
  const directory = sockets.at(-1)
  directory.receive({type:'presence',counts:original})
  assert.deepEqual(counts,original,'unknown rooms on a legacy relay stay absent')
  directory.receive({type:'presence',counts:original,extraCounts:[2,1,8]})
  assert.deepEqual(counts,[...original,2,1,8])
  for (const extraCounts of [[0],null,[2,9,0],[1,2,'3']]) {
    sockets.at(-1).receive({type:'presence',counts:original,extraCounts})
    assert.equal(counts,null)
    assert.equal(sockets.at(-1).readyState,3)
    retry.fn()
  }
  extended()
  const originalClient=watchPresence(11,value=>counts=value)
  sockets.at(-1).receive({type:'presence',counts:original,extraCounts:[2,1,8]})
  assert.deepEqual(counts,original)
  originalClient()
  console.log('Menu presence validation, expiry, reconnect and teardown passed')
  console.log('Legacy and extended poses, heartbeat expiry, bounded backoff, solo suppression, recovery and teardown passed')
} finally {
  leavePark()
  for(const [key,desc] of saved) {
    if(desc) Object.defineProperty(globalThis,key,desc)
    else delete globalThis[key]
  }
}
