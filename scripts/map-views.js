import * as T from 'three'
import { loadMaps } from '../src/lighting.js'
import { createPark } from '../src/parks.js'
import { puddles } from '../src/surfaces.js'
import { createFinish } from '../src/finish.js'

// Camera offsets for the spot photos. Look down the approach, turning sideways
// for obstacles whose silhouette is easier to recognize from across the line.
const views = {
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
  const finish = createFinish(renderer, index)
  const wet = index === 2 ? puddles(renderer, park) : null
  const sheet = document.createElement('canvas')
  const width = 560, height = 280
  sheet.width = width * 5
  sheet.height = height * 5
  const ctx = sheet.getContext('2d')
  renderer.setSize(width, height)
  const lens = new T.PerspectiveCamera(48, width / height, 0.1, 490)
  park.spots.forEach(({ x, z, type, spawn }, i) => {
    const cross = type === 'pipe' && park.features.some(f => f.x === x && f.z === z && f.angle)
    const [dx, y, dz, aim] = index >= 3 && (cross || type === 'loop') ? [18, 10, 13, 3] : cross ? [24, 11, 5, 1.5] : views[type] || [9, 10, 20, 1.5]
    park.update(0, { x, z })
    const c = Math.cos(spawn.yaw), s = Math.sin(spawn.yaw)
    lens.position.set(x + dx * c - dz * s, y, z + dx * s + dz * c)
    lens.lookAt(x, aim, z)
    wet?.render(lens)
    if (finish) finish.render(park.scene, lens, 0)
    else renderer.render(park.scene, lens)
    ctx.drawImage(renderer.domElement, (i % 5) * width, Math.floor(i / 5) * height)
  })
  const photos = { spots: sheet.toDataURL('image/webp', 0.79) }
  if (index >= 3) {
    // Menu photography is captured from the same scene as the drop-in.
    renderer.setSize(720, 500)
    const cover = new T.PerspectiveCamera(56, 720/500, .1, 490)
    const [x, y, z, u, h, v] = [
      [-6, 3.5, 12, -4, 4.6, -23],
      [-6, 4.7, 16, 1, 6.1, -12],
      [-7, 3.3, 11, 1, 5.7, -15],
    ][index - 3]
    park.update(0, { x, z })
    cover.position.set(x,y,z)
    cover.lookAt(u,h,v)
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
  if (index === 2) {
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
  camera.position.set(0, 40, 0)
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
