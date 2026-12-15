// Run from the project root after changing the parks, lighting or materials.
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { locations } from '../src/locations.js'

const server = await createServer({ server: { host: '127.0.0.1', hmr: false } })
await server.listen()
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  await mkdir('src/maps', { recursive: true })
  const selected = process.argv.slice(2).map(Number)
  for (const index of selected.length ? selected : locations.keys()) {
    const page = await browser.newPage()
    page.on('console', (m) => { if (m.type() === 'error') console.error(m.text()) })
    await page.addInitScript(() => localStorage.setItem('hf:online','off'))
    await page.goto(server.resolvedUrls.local[0])
    const views = await page.evaluate(async (index) => {
      const { renderMap } = await import('/scripts/map-views.js')
      return renderMap(index)
    }, index)
    for (const [name, url] of Object.entries(views)) {
      const file = 'src/maps/' + name + index + '.webp'
      if (!url.startsWith('data:image/webp;base64,')) throw Error('Failed to encode ' + file)
      await writeFile(file, Buffer.from(url.split(',')[1], 'base64'))
      console.log(file)
    }
    await page.close()
  }
} finally {
  await browser.close()
  await server.close()
}
