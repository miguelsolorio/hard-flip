// Exercise every destination, including the four After Hours sets.
import { strict as assert } from 'node:assert'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { locations } from '../src/locations.js'

const server = await createServer({ server: { host: '127.0.0.1', hmr: false } })
await server.listen()
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  await page.goto(server.resolvedUrls.local[0])
  for (const [id, { name }] of locations.entries()) {
    const result = await page.evaluate(async (id) => {
      const { createPark } = await import('/src/parks.js')
      const { loadMaps } = await import('/src/lighting.js')
      const { createObstacles } = await import('/src/obstacles.js')
      const park = createPark(id, await loadMaps(id))
      const { sites, rooms, stacks, tables } = park.props
      const furniture = park.solids.filter((b) => b.furnishing)
      const scenery = [...park.solids.filter((b) => !b.furnishing), ...rooms, ...stacks, ...tables]
      const hits = []
      const near = (a, b, pad) =>
        Math.abs(a.x - b.x) < (a.w + b.w) / 2 + pad && Math.abs(a.z - b.z) < (a.d + b.d) / 2 + pad
      for (const a of furniture) {
        if (![a.x, a.z, a.w, a.d, a.h].every(Number.isFinite)) hits.push(['invalid', a])
        if (!sites.some((b) => near(a, b, 0))) hits.push(['outside site', a])
        if (scenery.some((b) => near(a, b, 1))) hits.push(['overlapping scenery', a])
        if (a.h < 1.5 && park.heightAt(a.x, a.z) + 0.001 < a.h) hits.push(['missing surface', a])
        for (const { spawn, star } of park.spots) {
          if (near(a, { ...spawn, w: 0, d: 0 }, 2.5) || near(a, { x: star[0], z: star[1], w: 0, d: 0 }, 2))
            hits.push(['drop-in or pickup', a])
        }
        if (id === 7 && a.x + a.w / 2 > -20 && a.x - a.w / 2 < 32) hits.push(['moving track', a])
      }
      // Approach each seat from its unobstructed side and check real board contact.
      const obstacles = createObstacles(park)
      const benches = furniture.filter((b) => Math.abs(b.h - 0.466) < 0.001)
      for (const b of benches) {
        const site = sites.find((a) => near(a, b, 0))
        const dx = site.along ? site.side : 0,
          dz = site.along ? 0 : site.side
        const x = b.x + dx * 0.73,
          z = b.z + dz * 0.73
        const s = { mode: 'ride', x: x + dx * 0.04, z: z + dz * 0.04, y: 0 }
        if (!obstacles.contact(s, x, z, false, false, 0)) hits.push(['missed bench', b])
      }
      let leaves = 0,
        paint = 0
      park.scene.traverse((o) => {
        if (!o.isMesh) return
        if (o.material.name === 'Planting') leaves += o.geometry.attributes.position.count / 3
        if (o.material.userData.vehicle) paint += o.geometry.attributes.position.count / 3
      })
      // Compare the actual visible triangles against wheel heights on
      // rounded corners, raked windscreens and the shoulder of the bus hood.
      const probes = {
        0: [
          54,
          -64,
          [
            [2.24, 0],
            [0.65, 0.7],
            [-1.55, 0.1],
            [0.1, 0.91],
            [0, 0],
            [1.415, .965],
          ],
        ],
        3: [
          25,
          62,
          [
            [0, 0],
            [0, 5.1],
            [1, 5.1],
            [1.2, 5.1],
            [1.315, 4.538],
          ],
        ],
        5: [
          -73.15,
          -110.7,
          [
            [0.85, -1.4],
            [0.83, 1.27],
            [0, 2.38],
            [0, 0],
            [.27, .1],
          ],
        ],
      }[id]
      if (probes) {
        const { Raycaster, Vector3 } = await import('/node_modules/.vite/deps/three.js')
        const [cx, cz, points] = probes,
          body = []
        park.scene.updateMatrixWorld(true)
        park.scene.traverse((o) => {
          if (o.isMesh && !o.material.transparent) body.push(o)
        })
        for (const [u, v] of points) {
          const x = cx + u,
            z = cz + v,
            h = park.heightAt(x, z)
          const ray = new Raycaster(new Vector3(x, 4, z), new Vector3(0, -1, 0))
          const y = ray.intersectObjects(body, false)[0]?.point.y
          if (!(h > 0.4 && Math.abs(h - y) < 0.0001)) hits.push(['wheel height', x, z, h, y])
          if (obstacles.contact({ mode: 'ride', x, z, y: h }, x + 0.002, z, false, false, h))
            hits.push(['body blocks its own deck', x, z])
        }
      }
      // Ion Spire has a terraced deck and airborne traffic instead of
      // ground-level furniture. Verify each car moves and rewinds with replay.
      if (id === 10) {
        const traffic = park.scene.children.filter(o => o.name === 'Ion commuter')
        const rider = {x: 0, y: 0, z: 142}
        park.update(0, rider)
        const frame = park.getFrame()
        const origins = traffic.map(o => o.position.clone())
        park.update(.25, rider)
        for (const [i, car] of traffic.entries()) {
          if (!(car.position.distanceTo(origins[i]) > 1 && car.position.y > 48))
            hits.push(['invalid traffic motion', i])
        }
        park.setFrame(frame)
        for (const [i, car] of traffic.entries())
          if (!car.position.equals(origins[i])) hits.push(['traffic replay drift', i])
        const result = { traffic: traffic.length, sites: sites.length, paint, hits }
        park.dispose()
        return result
      }
      const cars = park.spots.some((s) => s.type === 'car')
      const districts = new Set(sites.map((a) => a.district)).size
      park.dispose()
      return { districts, sites: sites.length, benches: benches.length, leaves, paint, cars, hits }
    }, id)
    console.log(name, JSON.stringify(result))
    assert.deepEqual(result.hits, [])
    if (id === 10) {
      assert.equal(result.traffic, 7)
      assert.equal(result.sites, 0)
      assert(result.paint > 0)
      continue
    }
    assert(result.districts >= 24 && result.sites >= 40)
    if (id !== 7) assert(result.benches >= 8 && result.leaves > 0)
    if (result.cars || [3, 4, 5].includes(id)) assert(result.paint > 0)
  }
} finally {
  await browser.close()
  await server.close()
}
