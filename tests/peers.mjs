import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PerspectiveCamera, Scene, Texture } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { parsePose } from '../relay/src/protocol.js'
import { createGame } from '../src/physics.js'
import { createPeers, poseBuffer } from '../src/peers.js'
import { createRiderPool } from '../src/riderModel.js'
import { createSkater } from '../src/skater.js'

globalThis.self = globalThis
globalThis.ProgressEvent ??= class {}
globalThis.innerWidth = 1152
globalThis.innerHeight = 720

// Exercise the real skeletons without requiring a browser image decoder.
let loads = 0
async function template(index) {
  loads++
  const name = ['kai', 'nova', 'axel'][index]
  const b = readFileSync(new URL('../src/models/' + name + '.glb', import.meta.url))
  const n = b.readUInt32LE(12)
  const gltf = JSON.parse(b.toString('utf8', 20, 20 + n))
  delete gltf.images
  delete gltf.textures
  delete gltf.materials
  delete gltf.meshes[0].primitives[0].material
  gltf.buffers[0].uri = 'data:application/octet-stream;base64,' + b.subarray(n + 28).toString('base64')
  const { scene } = await new GLTFLoader().parseAsync(JSON.stringify(gltf), '')
  scene.getObjectByProperty('isSkinnedMesh', true).material.map = new Texture()
  return scene
}

for (const index of [0, 1, 2]) {
  const park = {
    scene: new Scene(), heightAt: () => 0, spawn: { x: 0, z: 0 },
    bounds: { minX: -125, maxX: 125, minZ: -152, maxZ: 152 }, rails: [],
  }
  const camera = new PerspectiveCamera(65, innerWidth / innerHeight, 0.08, 490)
  const pool = createRiderPool(template)
  const [first, second] = await Promise.all([pool.acquire(index, true), pool.acquire(index)])
  assert.equal(loads, index + 1)
  const local = createSkater(index, first)
  const remote = createSkater(index, second)
  const a = first.scene.getObjectByProperty('isSkinnedMesh', true)
  const b = second.scene.getObjectByProperty('isSkinnedMesh', true)
  assert.notEqual(a.skeleton, b.skeleton)
  assert.notEqual(a.skeleton.bones[0], b.skeleton.bones[0])
  assert.notEqual(a.material, b.material)
  assert.equal(a.geometry, b.geometry)
  assert.equal(a.material.map, b.material.map)
  let released = 0
  for (const asset of [a.geometry, a.material.map]) asset.addEventListener('dispose', () => released++)

  const game = createGame(park, local, camera, index)
  const pose = () => {
    const data = game.localPose()
    assert.ok(parsePose(JSON.stringify({ type: 'pose', seq: 1, pose: data })))
    return data
  }
  const start = pose()
  for (let i = 0; i < 70; i++) {
    game.update(1 / 60, new Set(i === 0 ? ['KeyJ', 'KeyS'] : []))
    pose()
  }
  const after = pose()
  assert.equal(after.p.switched, true)
  remote.update(0, after.p)
  assert.equal(remote.switched, true, 'Late arrival lost the reversed deck')
  assert.ok(remote.rig.axis.quaternion.angleTo(local.rig.axis.quaternion) < 0.01)
  remote.update(0, { ...start.p, mode: 'air', trick: 'Indy', trickProgress: 0.45 })
  assert.equal(local.switched, true)
  remote.dispose()
  assert.equal(released, 0, 'Disconnect released shared resources')

  const buffer = poseBuffer()
  buffer.push({ ...start, p: { ...start.p, push: 0.94 } }, 1000)
  buffer.push({ ...start, q: [0, 0, 0, -1], x: 2, p: { ...start.p, time: 0.1, push: 0.06 } }, 1100)
  const midpoint = buffer.sample(1170)
  assert.ok(Math.abs(midpoint.position.x - 1) < 1e-6)
  assert.ok(Math.abs(midpoint.rotation.w) > 0.9999)
  assert.ok(midpoint.p.push < 0.1 || midpoint.p.push > 0.9)
  game.resetPosition({ x: 41, z: -36 })
  assert.ok(buffer.push(pose(), 1200))
  assert.equal(buffer.sample(1200).position.x, 41, 'Fast travel crossed the park')
  game.resetPosition()
  const before = park.scene.children.length
  const peers = createPeers(park, camera, local.root, pool)
  const peer = { ...pose(), x: 1.5, z: -3 }
  peers.peerPose(2, index, peer)
  peers.update(performance.now(), 0)
  peers.removePeer(2)
  await new Promise(setImmediate)
  assert.equal(park.scene.children.length, before, 'Late model returned after disconnect')
  peers.peerPose(2, index, peer)
  peers.update(performance.now(), 0)
  await new Promise(setImmediate)
  peers.update(performance.now(), 2)
  assert.equal(park.scene.children.length, before + 2)
  assert.ok(park.scene.children[before].visible)
  assert.ok(peers.peerMarkers()[0].visible)
  peers.update(performance.now() + 4100, 2)
  assert.equal(peers.peerMarkers().length, 0)
  assert.equal(park.scene.children[before].visible, false)
  peers.dispose()
  assert.equal(park.scene.children.length, before)
  assert.equal(released, 0)
  game.dispose()
  local.dispose()
  pool.dispose()
  assert.equal(released, 2)
}
console.log('All three peer models pass relay, stance, interpolation, stale pose and disposal checks')
