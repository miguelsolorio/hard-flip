// Match the portfolio's subdirectory. Deliberately return 404 on root-relative asset mistakes.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'

export const prefix = '/projects/hard-flip/'
const types = {
  '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.webp':'image/webp',
  '.glb':'model/gltf-binary', '.woff2':'font/woff2', '.svg':'image/svg+xml', '.jpg':'image/jpeg',
  '.mp3':'audio/mpeg', '.txt':'text/plain',
}
export function serve(port = 4178) {
  const dir = resolve('dist')
  return createServer(async (req, res) => {
    try {
      const path = new URL(req.url, 'http://localhost').pathname
      const file = resolve(dir, path.slice(prefix.length) || 'index.html')
      if (path.startsWith(prefix) && file.startsWith(dir + sep)) {
        const data = await readFile(file)
        res.writeHead(200, {'Content-Type': types[extname(file)] || 'application/octet-stream'})
        return res.end(data)
      }
    } catch { /* Missing file */ }
    res.writeHead(404).end()
  }).listen(port, '127.0.0.1')
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  serve()
  console.log('http://127.0.0.1:4178' + prefix)
}
