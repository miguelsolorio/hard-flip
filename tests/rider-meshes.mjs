import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Vector3, Texture, Scene, PerspectiveCamera } from 'three'
import { createGame } from '../src/physics.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createSkater } from '../src/skater.js'
import { bindRider } from '../src/riderModel.js'

// Run the actual exported rig and weights in Node. Browser tests cover the
// texture decoders, while these measurements run entirely on the CPU.
globalThis.self = globalThis
globalThis.ProgressEvent ??= class {}

// Capture bind lengths before bindRider flattens the Blender hierarchy.
function torsoChecks(mesh) {
  const { bones } = mesh.skeleton
  const find = (key) => mesh.skeleton.getBoneByName(key)
  const chain = ['pelvis', 'lumbar', 'spine', 'chest', 'neck'].map(find)
  const lengths = chain.slice(1).map((child, i) => {
    assert.equal(child.parent.name, chain[i].name)
    return child.position.length()
  })
  const { skinIndex, skinWeight } = mesh.geometry.attributes
  const lumbar = bones.indexOf(find('lumbar'))
  let weighted = 0
  for (let i = 0; i < skinIndex.array.length; i++) {
    if (skinIndex.array[i] === lumbar && skinWeight.array[i] > 0.5) weighted++
  }
  assert.ok(weighted > 100, 'Lumbar bone must drive the waist mesh')
  return (pose) => {
    lengths.forEach((length, i) => {
      const { position, scale, quaternion } = chain[i]
      const tip = new Vector3(0, length * scale.y, 0).applyQuaternion(quaternion).add(position)
      assert.ok(tip.distanceTo(chain[i + 1].position) < 0.0001, pose + ' detached ' + chain[i].name)
    })
    const across = find('thighL').position.clone().sub(find('thighR').position).normalize()
    const belt = new Vector3(1, 0, 0).applyQuaternion(chain[0].quaternion)
    assert.ok(across.angleTo(belt) < 0.005, pose + ' pelvis out of line with hip sockets')
    if (pose.endsWith(' crouch')) {
      const up = find('neck').position.clone().sub(chain[0].position).normalize()
      const bend = find('spine').position.clone().sub(chain[0].position).cross(up).length()
      assert.ok(bend > 0.015 && bend < 0.085, pose + ' lower back is rigid or overextended')
    }
  }
}

// Compare consecutive bone frames in rider space. Translation of the board
// through the park is intentional, an abrupt change of joint direction isn't.
function transitions(index, rider, mesh) {
  const park = {
    scene: new Scene(),
    heightAt: (x, z) => {
      if (Math.abs(x - 30) < 3 && z >= 52) return 4.4
      if (Math.abs(x - 40) < 3 && z >= 58) return 3.8
      return 0
    },
    bounds: { minX: -200, maxX: 200, minZ: -200, maxZ: 200 },
    spawn: { x: 0, z: 60 },
    rails: [
      { x1: 0, y1: 0.64, z1: 65, x2: 0, y2: 0.64, z2: 0 },
      { x1: 40, y1: 4, z1: 61, x2: 40, y2: 4, z2: 0 },
    ],
  }
  const game = createGame(park, rider, new PerspectiveCamera(), index)
  const bones = mesh.skeleton.bones
  const poses = bones.map((b) => b.quaternion.clone())
  const hip = bones.find((b) => b.name === 'pelvis')
  const prev = new Vector3()
  const cases = [
    ['Indy', (t) => (t < 0.08 ? ['KeyK'] : [])],
    ['turn to pop', (t) => (t < 0.7 ? ['KeyD'] : t < 0.76 ? ['KeyK'] : [])],
    ['push to brake', (t) => (t < 0.21 ? ['KeyW'] : ['KeyS'])],
    ['manual to bail', (t) => (t < 0.7 ? ['KeyI', 'KeyD'] : [])],
    ['late grab', (t) => (t < 0.05 ? ['KeyJ'] : t > 0.6 && t < 0.67 ? ['KeyK', 'KeyD'] : [])],
    ['push to Lipslide', (t) => (t < 0.25 ? ['KeyW'] : t < 0.72 ? ['KeyL', 'KeyD'] : [])],
    ['tall drop', () => [], 30],
    ['high rail fall', (t) => (t < 0.8 ? ['KeyL', 'KeyD'] : []), 40, ['KeyL']],
  ]
  for (const fps of [30, 60, 120])
    for (const [label, keys, x = 0, approach = []] of cases) {
      game.resetPosition({ x, z: park.spawn.z })
      const seen = new Set()
      for (let frame = -fps; frame < 3 * fps; frame++) {
        game.update(1 / fps, new Set(frame < 0 ? approach : keys(frame / fps)))
        seen.add(game.state.trick)
        seen.add(game.state.mode)
        if (frame >= 0)
          assert.ok(hip.position.distanceTo(prev) * fps < 4.6, label + ' pelvis snapped at ' + fps + ' Hz')
        prev.copy(hip.position)
        bones.forEach((bone, j) => {
          if (frame >= 0)
            assert.ok(
              poses[j].angleTo(bone.quaternion) * fps < 47,
              label + ' ' + bone.name + ' snapped at ' + fps + ' Hz',
            )
          poses[j].copy(bone.quaternion)
        })
      }
      if (label === 'push to Lipslide') assert.ok(seen.has('Lipslide'))
      if (label === 'Indy') assert.ok(seen.has('Indy'))
      if (label === 'tall drop') assert.ok(seen.has('air') && !seen.has('bail'))
      if (label === 'high rail fall') assert.ok(seen.has('grind') && seen.has('bail'))
      if (label === 'tall drop' || label === 'high rail fall') assert.equal(game.state.mode, 'ride')
    }
  game.dispose()
}

for (const [index, name] of ['kai', 'nova', 'axel'].entries()) {
  const b = readFileSync(new URL('../src/models/' + name + '.glb', import.meta.url))
  const n = b.readUInt32LE(12),
    json = JSON.parse(b.toString('utf8', 20, 20 + n))
  assert.ok(json.images.length >= 3)
  assert.equal(json.skins[0].joints.length, index === 1 ? 27 : 26)
  delete json.images
  delete json.textures
  delete json.materials
  delete json.meshes[0].primitives[0].material
  json.buffers[0].uri = 'data:application/octet-stream;base64,' + b.subarray(n + 28).toString('base64')
  const { scene } = await new GLTFLoader().parseAsync(JSON.stringify(json), '')
  let mesh
  scene.traverse((o) => {
    if (o.isSkinnedMesh) mesh = o
  })
  mesh.material.map = new Texture()
  const checkTorso = torsoChecks(mesh)
  const rider = createSkater(index, bindRider(scene, index))
  const p = mesh.geometry.attributes.position,
    idx = mesh.geometry.index.array
  const ao = mesh.geometry.attributes.color
  assert.equal(ao.count, p.count)
  assert.ok(restMinimum(ao) < 0.95, 'Missing occlusion bake')
  const rest = Array.from({ length: p.count }, (_, k) => new Vector3().fromBufferAttribute(p, k))
  const deformed = rest.map((x) => x.clone())
  let max = 0
  const poses = ['ride', 'crouch', 'Indy', 'Method', 'Rocket Air', 'Nosegrab', 'Kickflip', 'push', 'bail', 'flail']
  for (const trick of poses) {
    const mode = ['ride', 'push', 'crouch'].includes(trick)
      ? 'ride'
      : ['bail', 'flail'].includes(trick) ? 'bail' : 'air'
    rider.update(0, {
      mode,
      trick,
      airProgress: 0.32,
      trickProgress: 0.5,
      bailProgress: trick === 'flail' ? 0 : 0.42,
      flail: trick === 'flail' ? 1 : 0,
      fallTime: 0.55,
      clearance: 3,
      push: trick === 'push' ? 0.4 : 0,
      crouch: trick === 'crouch' ? 1 : 0,
    })
    checkTorso(name + ' ' + trick)
    rider.root.updateMatrixWorld(true)
    mesh.skeleton.update()
    for (let k = 0; k < p.count; k++) mesh.applyBoneTransform(k, deformed[k].copy(rest[k]))
    for (let k = 0; k < idx.length; k++) {
      const a = idx[k],
        b = idx[k % 3 === 2 ? k - 2 : k + 1]
      const extra = deformed[a].distanceTo(deformed[b]) - rest[a].distanceTo(rest[b])
      max = Math.max(max, extra)
    }
    assert.ok(max < 0.065, name + ' ' + trick + ' stretched a mesh edge by ' + max + ' m')
  }
  console.log(name, 'maximum edge stretch in', poses.length, 'poses', Math.round(max * 1000), 'mm')
  transitions(index, rider, mesh)
  rider.dispose()
}

function restMinimum(color) {
  let min = 1
  for (let k = 0; k < color.count; k++) min = Math.min(min, color.getX(k))
  return min
}
