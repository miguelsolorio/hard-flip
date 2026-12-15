import * as T from 'three'
import { loadMaps } from '../src/lighting.js'
import { createPark } from '../src/parks.js'
import { puddles } from '../src/surfaces.js'
import { createFinish } from '../src/finish.js'

// Camera offsets for the spot photos. Look down the approach, turning sideways
// for obstacles whose silhouette is easier to recognize from across the line.
const views = {
  rayrail: [-7, 6, 22, 4], vent: [7, 9, 13, 1], hull: [12, 6, 16, 1.6],
  thermal: [7, 6, 19, 3], tether: [7, 4, 18, 2], silk: [9, 7, 17, 1.5],
  jackpot: [10, 9, 23, 2], orbit: [10, 9, 21, 2], flipper: [10, 9, 19, 1.2],
  pulse: [-7, 5, 7, 3], ferry: [8, 7, 4, 3], flux: [-7, 5, 1, 3], booster: [6, 6, 4, 3],
  wheel: [-14, 8, 28, 6.1], surf: [11, 10, 17, 2], convoy: [-15, 12, 19, 3.2],
  vinyl: [-9, 15, 21, .5], woofer: [10, 13, 16, 1], tear: [-10, 8, 22, 7],
  arcade: [1, 3.1, 23, 2.6], boxcar: [1.5, 3, 24, 1.8],
  bleachers: [12, 7, 14, 1], court: [12, 10, 16, 1], hurdles: [11, 6, 17, 1],
  conveyor: [10, 7, 16, 1], pallets: [8, 6, 13, 1], girders: [10, 6, 17, 1.5],
  curb: [6, 5, 14, .5], subway: [8, 5, 15, 1], hydrants: [12, 5, 16, .5],
  loop: [22, 6, 10, 4], mega: [19, 9, 18, 2], car: [11, 4, 10, 1],
  rooftop: [18, 9, 14, 2], picnic: [9, 5, 12, 1], fountain: [12, 6, 14, 1],
  container: [14, 6, 15, 1.5], spine: [8, 5, 13, 1], rainbow: [12, 6, 19, 1.4],
  bowl: [9, 13, 17, 1], pump: [12, 15, 18, 1], snake: [6, 13, 24, 1],
  pipe: [2, 7, 23, 1.7], ditch: [5, 10, 23, 1.5], wave: [9, 10, 21, 1],
  stairs: [10, 6, 18, 1], volcano: [8, 9, 16, 1], pyramid: [13, 12, 22, 1],
}

export async function renderMap(index) {
  const park = createPark(index, await loadMaps(index))
  const renderer = new T.WebGLRenderer({ antialias: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.toneMapping = T.NeutralToneMapping
  renderer.toneMappingExposure = 1.04
  const finish = createFinish(renderer, park.lightPreset)
  const wet = index === 2 ? puddles(renderer, park) : null
  const sheet = document.createElement('canvas')
  const width = 560, height = 280
  sheet.width = width * 5
  sheet.height = height * 5
  const ctx = sheet.getContext('2d')
  renderer.setSize(width, height)
  const lens = new T.PerspectiveCamera(48, width / height, 0.1, 490)
  park.spots.forEach(({ x, z, type, spawn }, i) => {
    const base = park.deckHeight?.(z) ?? 0
    if (['pulse','ferry','flux','booster'].includes(type)) z -= 14
    const cross = type === 'pipe' && park.features.some(f => f.x === x && f.z === z && f.angle)
    const [dx, y, dz, aim] = index >= 3 && (cross || type === 'loop') ? [18, 10, 13, 3] : cross ? [24, 11, 5, 1.5] : views[type] || [9, 10, 20, 1.5]
    park.update(0, { x, z })
    const a = type === "convoy" ? 0 : spawn.yaw
    const c = Math.cos(a), s = Math.sin(a)
    lens.position.set(x + dx * c - dz * s, base + y, z + dx * s + dz * c)
    lens.lookAt(x, base + aim, z)
    wet?.render(lens)
    if (finish) finish.render(park.scene, lens, 0)
    else renderer.render(park.scene, lens)
    ctx.drawImage(renderer.domElement, (i % 5) * width, Math.floor(i / 5) * height)
  })
  const photos = { spots: sheet.toDataURL('image/webp', 0.79) }
  {
    // Menu photography is captured from the same scene as the drop-in.
    renderer.setSize(720, 500)
    const cover = new T.PerspectiveCamera(56, 720/500, .1, 490)
    const [x, y, z, u, h, v] = [
      [-3, 3.45, 12, 4, 6.2, -19],
      [3.4, 3.3, 6, -3.2, 6.45, -20],
      [-2.3, 3.3, 6, 2, 6.6, -20],
      [-6, 3.5, 12, -4, 4.6, -23],
      [-6, 4.7, 16, 1, 6.1, -12],
      [-7, 3.3, 11, 1, 5.7, -15],
      [-13, 5.6, 31, 1, 6, 6],
      [-9, 8, 14, 11, 3.4, -6],
      [-10, 15, 23, 1, 3.1, -6],
      [-10, 6.7, 22, 1, 6, -4],
      [-3, 5.8, 129, 1, 9.5, 91],
      [-5, 4, 19, 3, 6.8, -10],
      [2, 5, 28, 0, 10, -13],
      [-3.5, 5, 20, 0, 8, -20],
    ][index]
    park.update(0, { x, z })
    cover.position.set(x,y,z)
    cover.lookAt(u,h,v)
    wet?.render(cover)
    if (finish) finish.render(park.scene, cover, 0)
    else renderer.render(park.scene, cover)
    photos.cover = renderer.domElement.toDataURL('image/webp', .89)
  }
  wet?.dispose()
  finish?.dispose()
  // One north-up orthographic frame at five pixels per metre. Extend the
  // directional shadow frustum to cover the entire park without seams.
  park.update(0, { x: 0, z: 0 })
  const { scene, sun, bounds, surfaces } = park
  scene.fog = null
  scene.traverse(o => { if (o.name === 'Overhead') o.visible = false })
  // Gameplay moves the four local lamps to the rider's district. Repeat
  // their light in camera space across all districts for the aerial photo.
  const lights = T.ShaderChunk.lights_pars_begin
  if (park.lightPreset === 2) {
    T.ShaderChunk.lights_pars_begin = lights.replace(
      'vec3 lVector = pointLight.position - geometryPosition;',
      `vec3 lVector = pointLight.position - geometryPosition;
       // North-up camera maps (x,z) to (x,-z). Match the lamp offsets in parks.js.
       vec2 cell = round(lVector.xy / vec2(-50.,60.));
       lVector.xy += vec2(50.,-60.) * cell;
       lVector.x += 5. * sin(2.3 * cell.y - 0.12 * pointLight.position.y * cell.x);
       lVector.y -= 7. * sin(1.7 * cell.x - 0.16 * pointLight.position.x * cell.y);`,
    )
    renderer.toneMappingExposure = 1.48
  }
  const { maxX, maxZ } = bounds
  const camera = new T.OrthographicCamera(-maxX, maxX, maxZ, -maxZ, 0.1, 80)
  camera.position.set(0, park.deckHeight ? 75 : 40, 0)
  camera.up.set(0, 0, -1)
  camera.lookAt(0, 0, 0)
  sun.position.y = Math.max(sun.position.y, 38)
  sun.position.setLength(300)
  sun.shadow.map?.dispose()
  sun.shadow.map = null
  sun.shadow.mapSize.set(4096, 4096)
  Object.assign(sun.shadow.camera, { left: -202, right: 202, top: 202, bottom: -202, far: 600 })
  sun.shadow.camera.updateProjectionMatrix()
  renderer.setSize(maxX * 10, maxZ * 10)
  surfaces.reflection.value = null
  renderer.getDrawingBufferSize(surfaces.screen.value)
  renderer.render(scene, camera)
  T.ShaderChunk.lights_pars_begin = lights
  const plan = renderer.domElement.toDataURL('image/webp', 0.94)
  park.dispose()
  renderer.dispose()
  return { plan, ...photos }
}
