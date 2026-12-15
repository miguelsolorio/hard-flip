import { build } from 'vite'
import { readFileSync, writeFileSync } from 'node:fs'

const result = await build({
  mode: 'standalone',
  define: { 'import.meta.env.VITE_RELAY_URL': JSON.stringify('') },
  build: {
    write: false,
    modulePreload: false,
    assetsInlineLimit: (path, content) => path.endsWith('.webp') || path.endsWith('.glb') || path.endsWith('.mp3') || content.length < 1_000_000,
    rolldownOptions: { output: { codeSplitting: false } },
  },
})
const files = result.output
const pick = (suffix) => files.find((f) => f.fileName.endsWith(suffix))
const js = pick('.js').code.replaceAll('</script', '<\\/script')
const css = pick('.css').source
const tracks = JSON.parse(readFileSync('src/radio/tracks.json', 'utf8'))
const radioCredits = [
  'Hard Flip FM · Free Music Archive',
  'Creative Commons Attribution 4.0 International · https://creativecommons.org/licenses/by/4.0/',
  'Radio edits include excerpts, fades, level adjustments and MP3 encoding.',
  ...Object.values(tracks).map(({ artist, title, producer, source, start, end, speed }) =>
    `${artist} — ${title}${producer ? ' · Produced by ' + producer : ''}\n` +
    `${source}\n${start}–${end} s · ${speed}× playback speed`,
  ),
].join('\n\n')
const softwareCredits = [
  'three',
  'lucide',
  '@fontsource/anton',
  '@fontsource/barlow',
  '@fontsource/barlow-condensed',
  '@fontsource/permanent-marker',
]
  .map((pkg) => pkg + '\n' + readFileSync('node_modules/' + pkg + '/LICENSE', 'utf8'))
  .join('\n\n')
const credits = radioCredits + '\n\n' + softwareCredits
const html = pick('.html')
  .source.replace(/<link rel="(preload|icon)"[^>]*>/g, '')
  .replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + css + '</style>')
  .replace(/<script type="module"[^>]*><\/script>/, () => '<script type="module">' + js + '</script>')
  .replace(
    /\/(kick.webp|hardflip.webp|roster.webp|grain.svg|wood.webp|timber.webp|grit.webp|horizon[012].webp|paint.webp|palms.webp|fauna.webp|rear.webp|slab-[a-z_]+.webp)/g,
    (_, file) => {
      const type = file.endsWith('svg') ? 'svg+xml' : 'webp'
      return 'data:image/' + type + ';base64,' + readFileSync('public/' + file).toString('base64')
    },
  )
  .replace(
    '</body>',
    () =>
      '<template id="licenses">' + credits.replaceAll('&', '&amp;').replaceAll('<', '&lt;') + '</template></body>',
  )
writeFileSync('Hard-Flip.html', html)
writeFileSync('dist/licenses.txt', credits)
console.log('Created Hard-Flip.html')
