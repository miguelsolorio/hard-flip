import { baseRig, shiftGear, tailorLuz } from './riderAfterHours.js'
import { addAccessories } from './riderAccessories.js'
import { groom } from './riderHair.js'
import { tuneMaterial } from './riderMaterial.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js'
import { riderUrl } from './riderAssets.js'

const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const boneFlip = new T.Quaternion().setFromAxisAngle(vec(0, 0, 1), Math.PI)
const sole = new T.Quaternion().setFromRotationMatrix(
  new T.Matrix4().makeBasis(vec(-1), vec(0, 0, 1), vec(0, 1, 0)),
)

function prepareMesh(mesh, index) {
  if (index === 3) tailorLuz(mesh)
  tuneMaterial(mesh.material, mesh, baseRig(index), index)
  if (index < 3) addAccessories(mesh, index)
}

// The Blender rig has an ordinary parented rest pose for editing. In play the
// solver supplies absolute joint frames, so drive each loaded bone in rider
// space directly. A parent's length correction must not stretch its children.
export function bindRider(scene, index, prepared = false, closeUp = true) {
  const mesh = scene.getObjectByProperty('isSkinnedMesh', true)
  const { skeleton } = mesh
  const bind = {},
    restRotation = {},
    bones = {}
  skeleton.bones.forEach((bone, i) => {
    const transform = skeleton.boneInverses[i].clone().invert()
    bind[bone.name] = vec().setFromMatrixPosition(transform)
    restRotation[bone.name] = new T.Quaternion().setFromRotationMatrix(transform)
    bones[bone.name] = bone
  })
  if (!bones.lumbar || !bones.neck || !bones.twistL || !bones.kneeR || !bones.clavicleL)
    throw new Error('Skater armature is incomplete')
  const frames = new T.Group()
  scene.add(frames)
  frames.add(...skeleton.bones)
  mesh.frustumCulled = false
  mesh.castShadow = mesh.receiveShadow = true
  if (!prepared) prepareMesh(mesh, index)
  if (closeUp && index !== 4) groom(mesh, baseRig(index), index === 3)
  const gear = index === 3 ? shiftGear(bones) : null
  const length = (a, b) => bind[a].distanceTo(bind[b])
  const armWidth = bind.armL.x
  const shoulderRise = bind.armL.y - bind.pelvis.y
  const heightScale = 0.456 / shoulderRise
  const rise = (key) => (bind[key].y - bind.pelvis.y) * heightScale
  const shoeScale = 0.104 / bind.footL.y
  const braid = bones.braid && new T.Object3D()
  function set(key, pos, q, sy = 1, xz = 1) {
    const b = bones[key]
    b.position.copy(pos)
    b.quaternion.copy(q)
    b.scale.set(xz, sy, xz)
  }
  // Keep each vertebral segment attached at both ends. Its swing follows the
  // curved centreline, while axial rotation spreads from belt to rib cage.
  function back(key, next, start, end, orient, width = 1) {
    const axis = end.clone().sub(start)
    const scale = axis.length() / length(key, next)
    const swing = new T.Quaternion().setFromUnitVectors(vec(0, 1).applyQuaternion(orient), axis.normalize())
    set(key, start, swing.multiply(orient), scale, width)
  }
  function drive({ body, head, sides, pelvis, hipTilt = 0, breath }) {
    const q = body.quaternion
    const up = vec(0, 1).applyQuaternion(q)
    const local = (y) => up.clone().multiplyScalar(y).add(body.position)
    // Flex about the line joining the two hip sockets. Pitch therefore
    // cannot override the yaw or tilt solved for the supporting leg.
    const hips = new T.Quaternion().setFromEuler(new T.Euler(0, pelvis, hipTilt, 'YZX'))
    const flex = 0.56 * up.dot(vec(0, 0, 1).applyQuaternion(hips))
    hips.multiply(new T.Quaternion().setFromAxisAngle(vec(1), flex))
    // Round the back between the hip hinge and the fixed shoulder target.
    // The offset returns to zero at the neck to preserve the gaze anchor.
    const bow = vec(0, 1).applyQuaternion(hips).sub(up).multiplyScalar(rise('lumbar'))
    const waist = local(rise('lumbar')).add(bow)
    const middle = local(rise('spine')).addScaledVector(bow, 1.2)
    const chest = local(rise('chest')).addScaledVector(bow, 1.09)
    const gaze = q.clone().multiply(head.quaternion)
    const neck = local(rise('neck'))
    const cervical = q.clone().slerp(gaze, 0.49)
    const skull = vec(0, rise('head') - rise('neck'), bind.head.z - bind.neck.z)
      .applyQuaternion(cervical)
      .add(neck)
    set('pelvis', body.position, hips, heightScale)
    back('lumbar', 'spine', waist, middle, hips.clone().slerp(q, 0.34))
    back('spine', 'chest', middle, chest, hips.clone().slerp(q, 0.69))
    back('chest', 'neck', chest, neck, q, 1 + 0.012 * breath)
    set('neck', neck, cervical.clone().multiply(restRotation.neck), heightScale)
    set('head', skull, gaze)
    if (braid) {
      const root = bind.braid.clone().sub(bind.head).applyQuaternion(gaze).add(skull)
      const swing = gaze.clone().multiply(braid.quaternion).multiply(restRotation.braid)
      set('braid', root, swing)
    }
    for (const { s, arm, leg, ankle } of sides) {
      const side = s === 1 ? 'L' : 'R'
      const segment = (name, next, joint, start = joint.position, end) => {
        const orient = joint.quaternion.clone().multiply(boneFlip)
        const dist = joint.scale.y
        if (end) {
          const desired = end.clone().sub(start)
          const swing = new T.Quaternion().setFromUnitVectors(
            vec(0, 1, 0).applyQuaternion(orient),
            desired.clone().normalize(),
          )
          orient.premultiply(swing)
        }
        set(
          name + side,
          start,
          orient,
          (end ? start.distanceTo(end) : dist) / length(name + side, next + side),
        )
      }
      segment('thigh', 'shin', leg.upper)
      segment('shin', 'foot', leg.lower)
      const shin = bones['shin' + side],
        thigh = bones['thigh' + side]
      set(
        'knee' + side,
        leg.lower.position,
        thigh.quaternion.clone().slerp(shin.quaternion, 0.5),
        (shin.scale.y + thigh.scale.y) * 0.5,
      )
      set('foot' + side, ankle, leg.foot.quaternion.clone().multiply(sole), 1, shoeScale)
      // Use the moving IK shoulder, preserving each rider's own frame width.
      const shoulder = vec(s * (armWidth - 0.192), 0.026, 0)
        .applyQuaternion(q)
        .add(arm.upper.position)
      const key = 'clavicle' + side
      const start = bind[key].clone().sub(bind.chest).multiply(bones.chest.scale)
        .applyQuaternion(bones.chest.quaternion).add(chest)
      const collar = q.clone().multiply(restRotation[key])
      const target = shoulder.clone().sub(start)
      collar.premultiply(
        new T.Quaternion().setFromUnitVectors(vec(0, 1).applyQuaternion(collar), target.clone().normalize()),
      )
      set(key, start, collar, target.length() / length(key, 'arm' + side))
      segment('arm', 'forearm', arm.upper, shoulder, arm.lower.position)
      segment('forearm', 'hand', arm.lower)
      const palm = arm.hand.quaternion.clone().multiply(boneFlip)
      // Share palm rotation across the wrist and forearm. Twisting only
      // at the cuff collapses the mesh when a hand turns to grasp the deck.
      const lower = bones['forearm' + side].quaternion
      const twist = lower.clone().invert().multiply(palm)
      const roll = 2 * Math.atan2(twist.y, twist.w)
      const turn = Math.atan2(Math.sin(roll), Math.cos(roll))
      const radius = bones['forearm' + side]
      const along = arm.lower.position.clone().lerp(arm.hand.position, 0.5)
      const rotate = (amount) => new T.Quaternion().setFromAxisAngle(vec(0, 1), amount * Math.sin(turn))
      set('twist' + side, along, lower.clone().multiply(rotate(0.79)), radius.scale.y)
      lower.multiply(rotate(0.26))
      const handScale = [0.8, 0.96, 0.84][baseRig(index)]
      const joint = vec(0, length('hand' + side, 'grip' + side) * handScale, 0)
        .applyQuaternion(palm)
        .add(arm.hand.position)
      set('hand' + side, arm.hand.position, palm, handScale)
      const bend = new T.Quaternion().setFromAxisAngle(vec(1), arm.curl[0] * 1.08)
      set('grip' + side, joint, palm.multiply(bend), handScale)
    }
  }
  return { scene, drive, braid, gear, closeUp }
}

async function loadTemplate(index) {
  const url = riderUrl(index)
  if (!url) return null
  return (await new GLTFLoader().loadAsync(url)).scene
}

// One template per choice per session. The expensive surface analysis and
// accessory projection run only once. Bones, pose state and fade are private.
export function createRiderPool(load = loadTemplate) {
  const templates = new Map()
  const shared = new Set()
  let disposed = false
  async function prepare(index) {
    const scene = await load(index)
    if (!scene) return null
    const mesh = scene.getObjectByProperty('isSkinnedMesh', true)
    if (!disposed) prepareMesh(mesh, index)
    scene.traverse((part) => {
      if (!part.isMesh) return
      shared.add(part.geometry)
      shared.add(part.material)
      for (const t of Object.values(part.material)) if (t?.isTexture) shared.add(t)
    })
    if (disposed) dispose() // The park closed while this file was loading.
    return scene
  }
  async function acquire(index, closeUp = false) {
    if (disposed) return null
    try {
      if (!templates.has(index)) templates.set(index, prepare(index))
      const template = await templates.get(index)
      if (!template || disposed) return null
      const scene = cloneSkeleton(template)
      scene.traverse((part) => {
        if (!part.isMesh) return
        const source = part.material
        part.material = source.clone()
        part.material.onBeforeCompile = source.onBeforeCompile
      })
      return { ...bindRider(scene, index, true, closeUp), shared }
    } catch (error) {
      templates.delete(index)
      console.warn('Could not load skater mesh.', error.name)
      return null
    }
  }
  function dispose() {
    disposed = true
    templates.clear()
    for (const resource of shared) {
      resource.image?.close?.()
      resource.dispose()
    }
    shared.clear()
  }
  return { acquire, dispose }
}
