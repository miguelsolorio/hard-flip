import { loadDeckArt } from './deckArt.js'
import { featuredSpot } from './gallery.js'
import { createFilmer, openFilmer } from './filmer.js'
import { contactAt, createNegative, createSpray } from './contact.js'
import { audio } from './sound.js'
import { createFinish } from './finish.js'
import { loadMaps } from './lighting.js'
import { puddles } from './surfaces.js'
import * as THREE from 'three'
import { createGame } from './physics.js'
import { createSkater } from './skater.js'
import { createRiderPool } from './riderModel.js'
import { createPeers } from './peers.js'
import { createPark } from './parks.js'
import { createStarGuide } from './starGuide.js'
import { createBonuses } from './bonuses.js'
let renderer
export async function createSession(canvas, [player, location], event, featuredType, press) {
  if (!renderer) {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
  }
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 1.04
  const pool = createRiderPool()
  const [maps, model] = await Promise.all([loadMaps(location), pool.acquire(player, true), loadDeckArt()])
  const park = createPark(location, maps, press?.covers)
  if (featuredType) park.spawn = park.spots[featuredSpot(location, featuredType)].spawn
  const wet = location === 2 ? puddles(renderer, park) : null
  const finish = createFinish(renderer, park.lightPreset)
  const skater = createSkater(player, model)
  const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.08, 490)
  // Measure sustained frame time after shader warmup. The UI always stays full resolution.
  const gl = renderer.getContext()
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const software =
    info && /SwiftShader|llvmpipe|software rasterizer/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
  let tier = software ? 2 : 0,
    frames = -10,
    elapsed = 0,
    quickWindows = 0
  const shadow = park.sun.shadow
  if (software) {
    shadow.mapSize.set(1024, 1024)
    wet?.reduce(true)
  }
  function adapt(dt) {
    if (++frames <= 0) return
    elapsed += dt
    if (frames < 24) return
    const mean = elapsed / frames
    frames = elapsed = 0
    quickWindows = mean < 0.019 ? quickWindows + 1 : 0
    let next = tier
    if (mean > 0.039) next = Math.min(2, tier + 1)
    else if (quickWindows >= 5) next = Math.max(0, tier - 1)
    if (tier === next) return
    quickWindows = 0
    tier = next
    const resolution = tier === 2 ? 1024 : 2048
    if (shadow.mapSize.x !== resolution) {
      shadow.mapSize.set(resolution, resolution)
      shadow.map?.dispose()
      shadow.map = null
      wet?.reduce(tier === 2)
    }
    size()
  }
  function render() {
    if (finish) finish.render(park.scene, camera, tier)
    else renderer.render(park.scene, camera)
  }
  let composing = false
  function size() {
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    const maxRatio = Math.min(1.75, devicePixelRatio, Math.sqrt(2900000 / (innerWidth * innerHeight)))
    renderer.setPixelRatio(maxRatio * (composing ? 1 : [1, 0.84, 0.67][tier]))
    renderer.setSize(innerWidth, innerHeight, false)
  }
  size()
  const lens = camera.clone()
  const skull = model?.scene.getObjectByName('head') ?? skater.rig.head
  const game = createGame(park, skater, camera, player, event)
  const spray = location === 2 ? createSpray(park.scene) : null
  const negative = location < 6 && !press?.negatives[location] ? createNegative(park,location,event) : null
  const film = createFilmer({
    park, game, camera, skater, player, pool, renderer, shadow:game.shadow, event,
    draw(cam,still) {
      wet?.render(cam)
      if (finish) finish.render(park.scene,cam,still ? 0 : tier)
      else renderer.render(park.scene,cam)
    },
  })
  const peers = import.meta.env?.MODE === 'standalone' ? null : createPeers(park, camera, skater.root, pool, software)
  const bonus = createBonuses(park, location, game.state, event)
  const guide = createStarGuide(camera, game.state)
  function resize() {
    size()
    guide.resize()
  }
  window.addEventListener('resize', resize)
  park.update(0, game.state)
  bonus.update(0, camera)
  guide.update()
  wet?.render(camera)
  render()
  return {
    park,
    state: game.state,
    film, openFilmer,
    setCameraOptions: game.setCameraOptions,
    setMarker: game.setMarker,
    cancelCharge: game.cancelCharge,
    localPose: game.localPose,
    peerPose: peers?.peerPose,
    removePeer: peers?.removePeer,
    peerMarkers: peers?.peerMarkers ?? (() => []),
    resetPosition(target) {
      film.stop()
      game.resetPosition(target)
      film.record()
      // Present the destination with its new HUD. The first update after
      // closing the map only sets the clock origin, which can leave the old
      // camera on screen for several frames on slower GPUs.
      park.update(0, game.state)
      guide.update()
      peers?.update(performance.now(), tier)
      wet?.render(camera)
      render()
    },
    photo(angle, elevation, zoom, height, portrait = false) {
      if (!composing) {
        peers?.dispose()
        composing = true
        size()
      }
      // Frame the posed head, even if the rider is crouching or mid-spin.
      const subject = portrait
        ? skull.localToWorld(new THREE.Vector3(0, model ? [0.115, 0.123, 0.126, 0.123, 0.126][player] : 0, 0.038))
        : skater.root.position.clone()
      subject.y += portrait ? (height - 50) * 0.006 : 0.88 + (height - 50) * 0.014
      const yaw = portrait ? angle : angle - game.state.yaw
      const radius =
        (portrait ? 3.04 : 6.3) * Math.exp(-0.015 * zoom) * Math.max(1, Math.min(1.8, 0.86 / camera.aspect))
      const offset = new THREE.Vector3().setFromSphericalCoords(radius, Math.PI / 2 - elevation, yaw)
      if (portrait) offset.applyQuaternion(skull.getWorldQuaternion(new THREE.Quaternion()))
      lens.aspect = camera.aspect
      lens.fov = portrait ? 27 : 42
      lens.updateProjectionMatrix()
      lens.position.copy(subject).add(offset)
      lens.position.y = Math.max(park.heightAt(lens.position.x, lens.position.z) + 0.15, lens.position.y)
      lens.lookAt(subject)
      film.layers(lens.position)
      park.props?.cutaway(game.state, lens.position)
      wet?.render(lens)
      if (finish) finish.render(park.scene, lens, 0)
      else renderer.render(park.scene, lens)
    },
    endPhoto() {
      composing = false
      size()
      film.layers(camera.position)
      park.props?.cutaway(game.state, camera.position)
    },
    update(dt, keys) {
      adapt(dt)
      if (location === 8) park.beat = audio.beat(dt)
      game.update(dt, keys)
      game.state.surface = contactAt(park, location, game.state)
      spray?.update(dt,game.state)
      negative?.update(game.state)
      film.follow(dt)
      park.update(dt, game.state)
      film.record()
      peers?.update(performance.now(), tier)
      bonus.update(dt, camera)
      guide.update()
      if (tier < 2 || frames % 2 === 0) wet?.render(camera)
      render()
    },
    dispose() {
      window.removeEventListener('resize', resize)
      finish?.dispose()
      wet?.dispose()
      bonus.dispose()
      spray?.dispose()
      negative?.dispose()
      film.dispose()
      game.dispose()
      peers?.dispose()
      skater.dispose()
      pool.dispose()
      park.dispose()
      renderer.renderLists.dispose()
    },
  }
}
