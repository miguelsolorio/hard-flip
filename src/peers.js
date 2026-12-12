import { Frustum, Line3, MathUtils, Matrix4, Quaternion, Sphere, Vector3 } from 'three'
import { createSkater } from './skater.js'
import { boardShadow } from './boardShadow.js'
import { footPlant, pushWeight } from './stride.js'

const { lerp, smoothstep, clamp } = MathUtils
const delay = 120 // One 10 Hz sample plus a small allowance for network jitter.
const numeric = ['time', 'speed', 'vy', 'turn', 'crouch', 'clearance', 'slope', 'balance', 'flail']

// Interpolate the solved world frame, then replay animation inputs. Each sender
// has a different simulation clock, so align its deltas to local arrival times.
export function poseBuffer() {
  const frames = []
  const position = new Vector3()
  const rotation = new Quaternion()
  let arrived = 0
  function push(pose, now) {
    const last = frames.at(-1)
    const delta = last ? (pose.p.time - last.p.time) * 1000 : 0
    const reset = !last || last.epoch !== pose.epoch || delta < 0 || delta > 500 || now - arrived > 500
    arrived = now
    if (reset) frames.length = 0
    const at = reset ? now : Math.max(last.at + 1, clamp(last.at + delta, now - 65, now + 65))
    frames.push({
      at, epoch: pose.epoch, p: pose.p,
      position: new Vector3(pose.x, pose.y, pose.z),
      rotation: new Quaternion().fromArray(pose.q).normalize(),
    })
    if (frames.length > 6) frames.shift()
    return reset
  }
  function sample(now) {
    const at = now - delay
    while (frames.length > 1 && frames[1].at <= at) frames.shift()
    const [a, b = a] = frames
    const t = b === a ? 0 : clamp((at - a.at) / (b.at - a.at), 0, 1)
    position.lerpVectors(a.position, b.position, t)
    rotation.slerpQuaternions(a.rotation, b.rotation, t)
    const from = a.p, to = b.p
    const p = { ...(t < 0.5 ? from : to) }
    for (const k of numeric) p[k] = lerp(from[k], to[k], t)
    // Never run a flip backwards when a new trick begins. Likewise, don't
    // replay a full push in reverse when a skater stops pushing.
    if (from.trick === to.trick && from.trickProgress <= to.trickProgress)
      p.trickProgress = lerp(from.trickProgress, to.trickProgress, t)
    if (from.push <= to.push) p.push = lerp(from.push, to.push, t)
    else if (from.push > 0.75) p.push = lerp(from.push, 1 + to.push, t) % 1
    if (from.mode === to.mode) {
      for (const k of ['airProgress', 'airTime', 'fallTime', 'bailProgress', 'impactAge', 'landing'])
        if (k === 'landing' || from[k] <= to[k]) p[k] = lerp(from[k], to[k], t)
    }
    return { p, position, rotation, fresh: 1 - smoothstep(now - arrived, 3500, 4000) }
  }
  return { push, sample }
}

function contact(shadow, position, rotation, p, h) {
  shadow.position.set(position.x, h + 0.024, position.z)
  shadow.quaternion.copy(rotation)
  const uniforms = shadow.material.uniforms
  uniforms.lift.value = Math.max(0, position.y - h)
  uniforms.manual.value = p.mode === 'manual' ? (p.trick === 'Nose Manual' ? -1 : 1) : 0
  const step = footPlant(p.push, p.speed)
  uniforms.plant.value.set(0.29, step.z, p.mode === 'ride' ? step.weight * pushWeight(p.slope) : 0)
}

export function createPeers(park, camera, player, pool, software = false) {
  const peers = new Map()
  const frustum = new Frustum(), projection = new Matrix4(), sphere = new Sphere(new Vector3(), 1.7)
  const sight = new Line3(), closest = new Vector3(), anchor = new Vector3()
  const up = new Vector3(0, 0.9, 0)

  function removePeer(id) {
    const peer = peers.get(id)
    if (!peer) return
    peers.delete(id)
    peer.skater?.dispose()
    if (peer.shadow) {
      peer.shadow.removeFromParent()
      peer.shadow.geometry.dispose()
      peer.shadow.material.dispose()
    }
  }
  function peerPose(id, rider, pose) {
    let peer = peers.get(id)
    if (!peer || peer.rider !== rider) {
      removePeer(id)
      peer = { id, rider, buffer: poseBuffer(), marker: { id }, loading: false, lastUpdate: 0 }
      peers.set(id, peer)
    }
    if (peer.buffer.push(pose, performance.now())) peer.lastUpdate = 0
    Object.assign(peer.marker, { x: pose.x, z: pose.z })
  }
  async function load(peer) {
    peer.loading = true
    const model = await pool.acquire(peer.rider)
    if (!model) {
      peer.retryAt = performance.now() + 10000
      peer.loading = false
      return
    }
    if (peers.get(peer.id) !== peer) {
      model.scene.traverse((part) => {
        part.skeleton?.dispose()
        part.material?.dispose()
      })
      return
    }
    const skater = createSkater(peer.rider, model)
    const materials = new Set()
    skater.root.traverse((o) => {
      if (o.isMesh) {
        materials.add(o.material)
        // Keep depth writing for partially faded riders, including their boards.
        o.material.transparent = true
      }
    })
    peer.materials = materials
    peer.skater = skater
    peer.shadow = boardShadow()
    skater.root.visible = peer.shadow.visible = false
    park.scene.add(skater.root, peer.shadow)
    peer.loading = false
  }

  function update(now, tier) {
    if (!peers.size) return
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    sight.start.copy(camera.position)
    sight.end.copy(player.position).add(up)
    const range = [92, 68, 46][tier]
    let requested = false
    // CPU WebGL can spend hundreds of milliseconds drawing every skeleton.
    // Prioritize two nearby visible guests there, keeping everyone on the map.
    // Give already-visible riders a small bias to avoid swaps at equal distances.
    let bodies = 0
    const priority = ({marker, skater}) =>
      Math.hypot(marker.x - player.position.x, marker.z - player.position.z) - (skater?.root.visible ? 1 : 0)
    const candidates = software && peers.size > 2
      ? [...peers.values()].sort((a, b) => priority(a) - priority(b))
      : peers.values()
    for (const peer of candidates) {
      const { position, rotation, p, fresh } = peer.buffer.sample(now)
      const { skater, shadow, marker } = peer
      const distance = camera.position.distanceTo(position)
      marker.x = position.x
      marker.z = position.z
      marker.fresh = fresh
      marker.visible = false
      if (skater) skater.root.visible = shadow.visible = false
      sphere.center.copy(position).add(up)
      if (!fresh || distance > range || !frustum.intersectsSphere(sphere)) {
        peer.lastUpdate = 0
        continue
      }
      // Keep a label at a shared spawn even if the models coincide. Hide the
      // body on the sight line from the chase camera to the local rider.
      sight.closestPointToPoint(sphere.center, true, closest)
      const alpha = fresh * smoothstep(closest.distanceTo(sphere.center), 0.42, 0.88)
        * (1 - smoothstep(distance, range - 9, range))
      anchor.copy(position)
      anchor.y += 2.05 - 0.38 * p.crouch
      marker.alpha = fresh * (1 - smoothstep(distance, 18, 35))
      if (marker.alpha > 0) {
        // Occlude labels behind bowls and ramps without raycasting scenery.
        for (let t = 0.1; t < 1; t += 0.1) {
          const eye = camera.position
          if (park.heightAt(lerp(eye.x, anchor.x, t), lerp(eye.z, anchor.z, t)) > lerp(eye.y, anchor.y, t)) {
            marker.alpha = 0
            break
          }
        }
        anchor.project(camera)
        marker.screenX = (anchor.x + 1) * innerWidth / 2
        marker.screenY = (1 - anchor.y) * innerHeight / 2
        marker.visible = marker.alpha > 0 && Math.abs(anchor.x) < 1 && Math.abs(anchor.y) < 1 && Math.abs(anchor.z) < 1
      }
      if (software && (alpha <= 0.01 || bodies++ >= 2)) {
        if (alpha > 0.01) marker.visible = false
        peer.lastUpdate = 0
        continue
      }
      if (!skater) {
        if (!requested && !peer.loading && !(peer.retryAt > now)) {
          requested = true
          load(peer)
        }
        continue
      }
      if (alpha <= 0.01) {
        peer.lastUpdate = 0
        continue
      }
      skater.root.visible = true
      skater.root.position.copy(position)
      skater.root.quaternion.copy(rotation)
      for (const material of peer.materials) material.opacity = alpha
      const elapsed = now - peer.lastUpdate
      const interval = distance > 30 ? 80 : distance > 15 || tier === 2 ? 32 : 0
      if (!peer.lastUpdate || elapsed >= interval) {
        skater.update(!peer.lastUpdate || elapsed > 250 ? 0 : elapsed / 1000, p)
        peer.lastUpdate = now
      }
      const cast = !software && alpha > 0.88 && distance < (tier === 2 ? 8 : 22)
      if (peer.cast !== cast) {
        peer.cast = cast
        skater.root.traverse((part) => { if (part.isMesh) part.castShadow = cast })
      }
      shadow.visible = alpha > 0.5 && distance < 30 && p.mode !== 'loop' && p.mode !== 'bail'
      if (shadow.visible) contact(shadow, position, rotation, p, park.heightAt(position.x, position.z))
    }
  }

  return {
    peerPose, removePeer, update,
    peerMarkers: () => Array.from(peers.values(), ({ marker }) => marker).filter((m) => m.fresh !== 0),
    dispose() {
      for (const id of peers.keys()) removePeer(id)
    },
  }
}
