// Isolate the complete in-game board assembly without rebuilding the meshes.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const exportCards = process.argv.includes('--cards')
const dir = 'review/fieldwork/' + (process.argv[2] || 'final')
await mkdir(dir,{recursive:true})
const server = await createServer({server:{host:'127.0.0.1',hmr:false}})
await server.listen()
const browser = await chromium.launch({args:['--enable-unsafe-swiftshader']})
try {
  const page = await browser.newPage()
  await page.addInitScript(() => localStorage.setItem('hf:online','off'))
  const issues = []
  page.on('console', m => {
    if (['error','warning'].includes(m.type()) && !/ReadPixels/.test(m.text())) issues.push(m.text())
  })
  page.on('pageerror', e=>issues.push(e.message))
  await page.goto(server.resolvedUrls.local[0])
  const images = await page.evaluate(async exportCards => {
    const {createSkater} = await import('/src/skater.js')
    if (!await (await import('/src/deckArt.js')).loadDeckArt()) throw Error('Missing deck print atlas')
    const T = await import('/node_modules/.vite/deps/three.js')
    const renderer = new T.WebGLRenderer({antialias:true,alpha:exportCards})
    renderer.setSize(320,1024)
    renderer.toneMapping = T.NeutralToneMapping
    const scene = new T.Scene()
    if (!exportCards) scene.background = new T.Color(0x8497a5)
    scene.add(new T.HemisphereLight(0xffffff,0xfff5de,1.73))
    const camera = new T.OrthographicCamera(-.16,.16,.512,-.512,.01,4)
    camera.up.set(0,0,-1)
    const lamp = new T.DirectionalLight(0xfff8ec,2.02)
    scene.add(lamp)
    await document.fonts.ready
    const sheets = []
    for (const sign of (exportCards ? [-1] : [-1,1])) {
      const sheet = document.createElement('canvas')
      sheet.width=1600
      sheet.height=1024
      const g=sheet.getContext('2d')
      lamp.position.set(.7,sign,-.22)
      camera.position.set(0,sign,0)
      camera.lookAt(0,0,0)
      for (let i=0;i<5;i++) {
        const rider=createSkater(i)
        const board=rider.rig.axis.children[0]
        scene.add(board)
        board.position.set(0,0,0)
        board.rotation.set(0,0,0)
        renderer.render(scene,camera)
        g.drawImage(renderer.domElement,i*320,0)
        rider.rig.axis.add(board)
        rider.dispose()
      }
      if (exportCards) {
        const print = document.createElement('canvas')
        print.width = 600
        print.height = 384
        const ctx = print.getContext('2d')
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(sheet,0,0,600,384)
        sheets.push(print.toDataURL('image/webp',.94))
      } else sheets.push(sheet.toDataURL('image/jpeg',.96))
    }
    renderer.dispose()
    return sheets
  }, exportCards)
  assert.deepEqual(issues,[])
  for (const [i, image] of images.entries()) {
    const path = exportCards ? 'src/maps/boards.webp' : dir+'/'+(i ? 'grip' : 'decks')+'.jpg'
    await writeFile(path,Buffer.from(image.split(',')[1],'base64'))
    console.log(path)
  }
} finally {
  await browser.close()
  await server.close()
}
