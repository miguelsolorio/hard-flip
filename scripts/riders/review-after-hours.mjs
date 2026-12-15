// Reproduce the two roster photographs and the engineering contact sheets.
// node scripts/riders/review-after-hours.mjs [baseline|portraits|review|park|vault|park-vault]
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const mode = process.argv[2] || 'review'
const out = 'review/after-hours/riders'
await mkdir(out, { recursive: true })
const server = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false } })
await server.listen()
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const failures = []
try {
  const page = await browser.newPage()
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type()) && !m.text().includes('GPU stall due to ReadPixels')) {
      console.error(m.text())
      failures.push(m.text())
    }
  })
  page.on('pageerror', (e) => failures.push(e.message))
  await page.route('**/riders.html', (r) => r.fulfill({ contentType: 'text/html', body: '<body></body>' }))
  await page.goto(server.resolvedUrls.local[0] + 'riders.html')
  await page.exposeFunction('saveCapture', async (path, url) => {
    const file = path.startsWith('src/') ? path : out + '/' + path
    await writeFile(file, Buffer.from(url.split(',')[1], 'base64'))
    console.log(file)
  })
  await page.evaluate(async (mode) => {
    const dep = (await (await fetch('/src/skater.js')).text()).match(
      /import \* as T from ['"]([^'"]+)['"]/,
    )[1]
    const T = await import(dep)
    const { createRiderPool } = await import('/src/riderModel.js')
    const { createSkater } = await import('/src/skater.js')
    await (await import('/src/deckArt.js')).loadDeckArt()
    const scene = new T.Scene()
    const light = (color, power, x, y, z) => {
      const sun = new T.DirectionalLight(color, power)
      sun.position.set(x, y, z)
      scene.add(sun)
    }
    scene.add(new T.HemisphereLight(0xdbeafa, 0xffdccf, 1.48))
    light(0xfff6df, 2.5, 5, 6, -3)
    light(0x9efaff, 3.4, -4, 3, 5)
    const camera = new T.PerspectiveCamera(38, 1, 0.025, 100)
    const renderer = new T.WebGLRenderer({ antialias: true })
    renderer.toneMapping = T.NeutralToneMapping
    renderer.toneMappingExposure = 1.04
    const pool = createRiderPool()
    const canvas = renderer.domElement
    const paint = (size, pos, target, fov) => {
      renderer.setSize(size, size)
      camera.fov = fov
      camera.updateProjectionMatrix()
      camera.position.set(...pos)
      camera.lookAt(...target)
      renderer.render(scene, camera)
    }
    const V = (...xyz) => new T.Vector3(...xyz)
    function grid(n, rows, size) {
      const dest = document.createElement('canvas')
      dest.width = size * n
      dest.height = size * rows
      const ctx = dest.getContext('2d')
      let i = 0
      return {
        add(label) {
          const x = (i % n) * size,
            y = Math.floor(i / n) * size
          ctx.drawImage(canvas, x, y, size, size)
          ctx.fillStyle = '#101927d9'
          ctx.fillRect(x, y + size - 22, size, 22)
          ctx.fillStyle = '#fff'
          ctx.font = '13px monospace'
          ctx.fillText(label, x + 6, y + size - 6)
          i++
        },
        save: (name) => window.saveCapture(name, dest.toDataURL('image/jpeg', 0.95)),
      }
    }
    if (mode === 'vault') {
      const { createGame } = await import('/src/physics.js')
      const model = await pool.acquire(3, true)
      const actor = createSkater(3, model)
      scene.background = new T.Color(0x546878)
      const game = createGame(
        {
          scene,
          heightAt: () => 0,
          bounds: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 },
          rails: [],
          spawn: { x: 0, z: 20 },
        },
        actor,
        camera,
        3,
      )
      const sequence = grid(4, 3, 400)
      game.state.special = 1
      for (let f = 1; f <= 14; f++) {
        game.update(1 / 60, new Set(['KeyU']))
        if (f < 3) continue
        const focus = actor.rig.axis.localToWorld(new T.Vector3(0.125, 0.15, 0))
        const pos = focus.clone().add(V(1.35, 0.13, 0.57))
        paint(400, pos.toArray(), focus.toArray(), 36)
        sequence.add('Luz • Clock Out / 60 Hz / f' + f)
      }
      await sequence.save('review-Luz-vault.jpg')
      game.dispose()
      actor.dispose()
      pool.dispose()
      renderer.dispose()
      return
    }
    if (mode === 'park' || mode === 'park-vault') {
      const { createGame } = await import('/src/physics.js')
      const { createPark } = await import('/src/parks.js')
      const { createFinish } = await import('/src/finish.js')
      const { loadMaps } = await import('/src/lighting.js')
      const { puddles } = await import('/src/surfaces.js')
      const chase = new T.PerspectiveCamera(62, 16 / 9, 0.08, 490)
      const side = new T.PerspectiveCamera(42, 16 / 9, 0.08, 490)
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = T.PCFShadowMap
      renderer.setSize(640, 360)
      for (const [id, parkName] of ['Pacific', 'Skyline', 'Neon'].entries()) {
        const park = createPark(id, await loadMaps(id))
        const finish = createFinish(renderer, id)
        park.sun.shadow.mapSize.set(1024, 1024)
        const wet = id === 2 ? puddles(renderer, park) : null
        wet?.reduce(true)
        for (const index of mode === 'park-vault' ? [3] : id === 0 ? [0, 1, 2, 3, 4] : [3, 4]) {
          const name = ['Kai', 'Nova', 'Axel', 'Luz', 'Echo'][index]
          const model = await pool.acquire(index, true)
          if (!model) throw Error('Model fallback')
          const actor = createSkater(index, model)
          const game = createGame(park, actor, chase, index)
          game.state.special = 1
          const strip = document.createElement('canvas')
          strip.width = 1280
          strip.height = 360 * 5
          const ctx = strip.getContext('2d')
          let j = 0
          for (let frame = 0; frame <= 78; frame++) {
            game.update(1 / 60, new Set(frame === 7 ? ['KeyU'] : []))
            park.update(1 / 60, game.state)
            if (![4, 14, 27, 42, 78].includes(frame)) continue
            const root = actor.root.position
            side.position.copy(root).add(new T.Vector3(3.4, 1, -0.45))
            side.lookAt(root.x, root.y + 0.83, root.z)
            for (const [column, lens] of [chase, side].entries()) {
              wet?.render(lens)
              if (finish) finish.render(park.scene, lens, 2)
              else renderer.render(park.scene, lens)
              const x = column * 640,
                y = j * 360
              ctx.drawImage(canvas, x, y)
              ctx.fillStyle = '#101927db'
              ctx.fillRect(x, y + 337, 640, 23)
              ctx.fillStyle = '#fff'
              ctx.font = '13px monospace'
              ctx.fillText(
                [
                  parkName,
                  name,
                  column ? 'side' : 'chase',
                  game.state.trick || game.state.mode,
                  'f' + frame + ' @60 Hz',
                  'tier 2',
                ].join(' | '),
                x + 9,
                y + 353,
              )
            }
            j++
          }
          await window.saveCapture(
            'park-' + parkName + '-' + name + '.jpg',
            strip.toDataURL('image/jpeg', 0.94),
          )
          game.dispose()
          actor.dispose()
        }
        finish?.dispose()
        wet?.dispose()
        park.dispose()
      }
      pool.dispose()
      renderer.dispose()
      return
    }
    for (const index of mode === 'baseline' ? [0, 1, 2] : mode === 'portraits' ? [3, 4] : [0, 1, 2, 3, 4]) {
      const name = ['Kai', 'Nova', 'Axel', 'Luz', 'Echo'][index]
      const model = await pool.acquire(index, true)
      if (!model || !model.scene.getObjectByName('head')) throw Error('Missing rig for ' + name)
      const skater = createSkater(index, model)
      scene.add(skater.root)
      scene.background = new T.Color(index === 4 ? 0x1c2441 : 0x75c5d3)
      const portrait = (size, angle, y = -0.044) => {
        const bone = model.scene.getObjectByName('head')
        const target = bone.localToWorld(V(0, 0.115 + y, 0.035))
        const offset = V(1.045 * Math.sin(angle), 0.06, 1.045 * Math.cos(angle))
        offset.applyQuaternion(bone.getWorldQuaternion(new T.Quaternion()))
        paint(size, target.clone().add(offset).toArray(), target.toArray(), 28)
      }
      skater.update(0, { mode: 'ride', speed: 8, time: 0.62 })
      if (mode === 'portraits') {
        portrait(640, index === 3 ? -0.43 : 0.42)
        await window.saveCapture('src/maps/rider' + index + '.webp', canvas.toDataURL('image/webp', 0.94))
      } else {
        scene.background = new T.Color(0x546878)
        const prefix = mode + '-' + name
        const sheet = grid(3, 2, 450)
        for (const a of [0, -0.65, Math.PI / 2]) {
          portrait(450, a, -0.024)
          sheet.add(name + ' | neutral | head ' + Math.round((a * 180) / Math.PI) + ' deg')
        }
        for (const [x, z] of [
          [0.1, -3],
          [3, 0],
          [-1.75, 2.4],
        ]) {
          paint(450, [x, 1, z], [0, 0.83, 0], 40)
          sheet.add(name + ' | coast | x=' + x + ' z=' + z)
        }
        await sheet.save(prefix + '-views.jpg')
        const moves = grid(4, 3, 350)
        for (const [label, pose] of [
          ['Push', { push: 0.4 }],
          ['Crouch', { crouch: 1 }],
          ['Takeoff', { mode: 'air', airTime: 0.105, airProgress: 0.12 }],
          [
            'Kickflip',
            { mode: 'air', airTime: 0.26, airProgress: 0.34, trick: 'Kickflip', trickProgress: 0.38 },
          ],
          ['Indy', { mode: 'air', airTime: 0.32, airProgress: 0.37, trick: 'Indy', trickProgress: 0.56 }],
          ['Bolts', { landingQuality: 'Bolts', impactAge: 0.15 }],
          ['Sketchy', { landingQuality: 'Sketchy', impactAge: 0.17 }],
          ['Saved it', { landingQuality: 'Saved it', impactAge: 0.18 }],
          ['Recovery', { landingQuality: 'Saved it', impactAge: 0.55 }],
          ['Darkslide', { mode: 'grind', trick: 'Darkslide', darkslide: 1 }],
          ['Wallride', { mode: 'wallride', trick: 'Wallride' }],
          [
            'Special',
            {
              mode: 'air',
              airTime: 0.37,
              airProgress: 0.47,
              trick: ['Laser Flip', 'Rocket Air', 'Impossible', 'Clock Out', 'Afterimage'][index],
              trickProgress: 0.52,
            },
          ],
        ]) {
          skater.update(0, { speed: 8, time: 1, ...pose })
          paint(350, [2.63, 1, -1.58], [0, 0.823, 0], 41)
          moves.add(name + ' | ' + label + ' | neutral')
        }
        await moves.save(prefix + '-pose.jpg')
        if (mode === 'review') {
          const motion = grid(5, 3, 296)
          for (let f = 0; f <= 42; f++) {
            const p = f / 42
            const trick = ['Laser Flip', 'Rocket Air', 'Impossible', 'Clock Out', 'Afterimage'][index]
            skater.root.position.set(0, 0, -f * 0.111)
            skater.update(f ? 1 / 60 : 0, {
              speed: 6.66,
              time: f / 60,
              mode: 'air',
              airTime: f / 60,
              airProgress: 0.82 * p,
              trick,
              trickProgress: p,
            })
            if (f % 3 === 0) {
              paint(296, [3, 0.96, -f * 0.111 - 1], [0, 0.767, -f * 0.111], 43)
              motion.add(trick + ' | 60 Hz f' + f)
            }
          }
          await motion.save(prefix + '-special.jpg')
        }
      }
      skater.dispose()
    }
    pool.dispose()
    renderer.dispose()
  }, mode)
  if (failures.length) throw Error('Browser errors or warnings: ' + failures.join('\n'))
} finally {
  await browser.close()
  await server.close()
}
