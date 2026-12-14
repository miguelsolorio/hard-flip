import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Line3, Matrix4, PerspectiveCamera, Scene, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createSkater } from '../src/skater.js'
import { createGame } from '../src/physics.js'
import { bindRider } from '../src/riderModel.js'

// Exercise the actual five skinned meshes, including the two modified at
// runtime. Browser portraits cover textures, this checks bone transforms.
globalThis.self = globalThis
globalThis.ProgressEvent ??= class {}
async function load(name, index) {
  const b = readFileSync(new URL('../src/models/' + name + '.glb', import.meta.url))
  const n = b.readUInt32LE(12)
  const json = JSON.parse(b.toString('utf8', 20, 20 + n))
  delete json.images
  delete json.textures
  delete json.materials
  delete json.meshes[0].primitives[0].material
  json.buffers[0].uri = 'data:application/octet-stream;base64,' + b.subarray(n + 28).toString('base64')
  const { scene } = await new GLTFLoader().parseAsync(JSON.stringify(json), '')
  return bindRider(scene, index)
}
// Measure the hand surface in deck coordinates after skinning. A wrist
// transform alone does not tell us whether the fingers actually made contact.
function handClearance(mesh, axis) {
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes
  const fromMesh = new Matrix4().copy(axis.matrixWorld).invert().multiply(mesh.matrixWorld)
  const point = new Vector3()
  let distance = Infinity
  for (let i = 0; i < position.count; i++) {
    for (let j = 0; j < 4; j++) {
      if (skinWeight.getComponent(i, j) <= 0.4) continue
      const bone = mesh.skeleton.bones[skinIndex.getComponent(i, j)]
      if (bone.name !== 'handR' && bone.name !== 'gripR') continue
      mesh.applyBoneTransform(i, point.fromBufferAttribute(position, i)).applyMatrix4(fromMesh)
      const dx = Math.max(0, Math.abs(point.x) - 0.123)
      const dy = Math.max(0, Math.abs(point.y - 0.0135) - 0.0075)
      const dz = Math.max(0, Math.abs(point.z) - 0.455)
      distance = Math.min(distance, Math.hypot(dx, dy, dz))
      break
    }
  }
  return distance
}

for (const [index, source] of ['kai', 'nova', 'axel', 'nova', 'axel'].entries()) {
  const model = await load(source, index)
  const mesh = model.scene.getObjectByProperty('isSkinnedMesh', true)
  const skater = createSkater(index, model)
  const { axis, sides } = skater.rig
  const game = createGame(
    {
      scene: new Scene(),
      heightAt: () => 0,
      bounds: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 },
      rails: [{ x1: 0, y1: 0.75, z1: 18, x2: 0, y2: 0.75, z2: -18 }],
      spawn: { x: 0, z: 20 },
    },
    skater,
    new PerspectiveCamera(),
    index,
  )
  function step(...keys) {
    game.update(1 / 60, new Set(keys))
    skater.root.updateMatrixWorld()
    mesh.skeleton.update()
    assert.ok(mesh.skeleton.boneMatrices.every(Number.isFinite), 'Nonfinite joint transform')
    for (const s of sides) {
      const calf = s.leg.lower
      const end = new Vector3(0, -calf.scale.y, 0).applyQuaternion(calf.quaternion).add(calf.position)
      assert.ok(s.ankle.distanceTo(end) < 0.001, 'Detached ankle')
    }
  }
  for (let i = 0; i < 60; i++) step('KeyJ', 'KeyL')
  assert.equal(game.state.trick, 'Darkslide')
  assert.ok(
    axis.localToWorld(new Vector3(0, 0.022, 0)).distanceTo(new Vector3(game.state.x, 0.764, game.state.z)) <
      0.001,
    'Grip tape left the rail',
  )
  for (const s of sides) {
    const sole = axis.worldToLocal(s.leg.foot.localToWorld(new Vector3()))
    assert.ok(Math.abs(sole.y - 0.006) < 0.004, 'Darkslide shoe off the board')
    assert.ok(Math.abs(sole.z) < 0.2, 'Shoe intersects inverted truck')
  }
  for (let i = 0; i < 55; i++) step()
  assert.equal(game.state.mode, 'ride')
  game.resetPosition({ x: 6, z: 20 })
  game.state.special = 1
  let plant, ghost
  for (let i = 0; i < 90; i++) {
    step('KeyU')
    if (index === 3 && i >= 4 && i <= 6) {
      const sole = sides[0].leg.foot.localToWorld(new Vector3())
      assert.ok(Math.abs(sole.y) < 0.014, 'Clock Out lead foot missed the pavement')
      if (plant) assert.ok(sole.distanceTo(plant) < 0.015, 'Clock Out foot slipped')
      plant = sole
    }
    if (index === 3 && i >= 4 && i <= 11) {
      const gap = handClearance(mesh, axis)
      if (i < 10) {
        assert.ok(gap < 0.009, 'Clock Out lost its hold at frame ' + (i + 1) + ', gap ' + gap)
        const { upper, lower, hand } = sides[1].arm
        for (const { leg } of sides) {
          for (const [a, b] of [
            [upper, lower],
            [lower, hand],
          ]) {
            const pt = new Line3(a.position, b.position).closestPointToPoint(
              leg.lower.position,
              true,
              new Vector3(),
            )
            assert.ok(pt.distanceTo(leg.lower.position) > 0.09, 'Vault arm crossed knee')
          }
        }
      } else assert.ok(gap > 0.05, 'Clock Out started the flip before releasing the board')
    }
    if (index === 4 && i === 26) {
      const negatives = skater.root.children.filter((o) => o.name === 'Frozen negative' && o.visible)
      assert.ok(negatives.length >= 2)
      ghost = negatives[0].getWorldPosition(new Vector3())
    }
    if (index === 4 && i === 30)
      assert.ok(
        ghost.distanceTo(skater.root.getObjectByName('Frozen negative').getWorldPosition(new Vector3())) <
          0.001,
      )
  }
  assert.equal(game.state.mode, 'ride')
  for (const label of ['Bolts', 'Sketchy', 'Saved it']) {
    let lowest = Infinity
    for (let i = 0; i < 40; i++) {
      skater.update(1 / 60, { mode: 'ride', impact: 1, impactAge: i / 60, landingQuality: label })
      lowest = Math.min(lowest, sides[0].arm.hand.position.y)
    }
    assert.ok(label === 'Saved it' ? lowest < 0.09 : lowest > 0.15, 'Unexpected hand height: ' + label)
  }
  console.log('Skinned rider', index, 'passed Darkslide, special, and landing checks')
  game.dispose()
  skater.dispose()
}
