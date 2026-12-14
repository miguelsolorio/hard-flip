import { guide, firstSpot } from './districts.js'

// Use the same frames as the fast travel picker for the location-exclusive spots.
const sheets = import.meta.glob('./maps/spots*.webp', { eager: true, query: '?url', import: 'default' })
const images = import.meta.glob('./previews/*.jpg', { eager: true, query: '?url', import: 'default' })
export const highlights = [
  ['pipe', 0],
  ['loop', 2],
  ['wheel', 6],
  ['convoy', 7],
  ['vinyl', 8],
  ['tear', 9],
  ['pulse', 10],
  ['ferry', 10],
  ['flux', 10],
  ['booster', 10],
  ['bleachers', 3],
  ['conveyor', 4],
  ['subway', 5],
  ['surf', 6],
  ['boxcar', 7],
  ['woofer', 8],
  ['paper', 9],
  ['hurdles', 3],
  ['girders', 4],
  ['curb', 5],
  ['arcade', 6],
  ['fader', 8],
  ['staple', 9],
  ['court', 3],
  ['pallets', 4],
  ['hydrants', 5],
  ['cable', 8],
  ['rooftop', 1],
  ['snake', 0],
  ['rainbow', 2],
  ['mega', 1],
  ['car', 0],
  ['fountain', 1],
  ['cradle', 0],
  ['container', 2],
  ['pump', 0],
  ['ditch', 2],
  ['bowl', 0],
  ['stairs', 1],
  ['pyramid', 2],
  ['volcano', 0],
  ['deck', 1],
  ['picnic', 0],
  ['spine', 2],
  ['wave', 1],
]

// Side A is the tonearm assignment. Side B is the first record in map order.
export function featuredSpot(park, type) {
  return park === 8 && type === 'vinyl' ? 12 : firstSpot(park, type)
}

export function featureGallery(names, press) {
  const cards = highlights.map(([type, park], i) => {
    const [title, hint] = guide[type]
    const n = featuredSpot(park, type)
    const gate = press.locked(1, park)
    const preview = park < 3 ? `<img src="${images['./previews/' + type + '.jpg']}" alt="">` :
      `<span class="featureCrop"><img data-sheet="${park}" alt=""
        style="translate:${-20*(n%5)}% ${-20*Math.floor(n/5)}%"></span>`
    return `<button class="featureCard${gate ? ' gated' : ''}" data-action="dropIn" data-idx="${i}" title="${gate || hint}">
      ${preview}
      <small>${names[park]}</small><strong>${title}</strong>
      ${gate ? `<span class="featureLock">${gate}</span>` : ''}
    </button>`
  })
  return `<div class="featureGrid">${cards.join('')}</div>`
}

export function loadFeatureSheets() {
  for (const img of document.querySelectorAll('.featureCrop img'))
    img.src = sheets['./maps/spots' + img.dataset.sheet + '.webp']
}

export function navigateGallery(code) {
  const grid = document.querySelector('.featureGrid')
  const cards = [...grid.children]
  const at = cards.indexOf(document.activeElement)
  const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length
  const move = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[code]
  if (!move) return false
  const i = at === -1 ? 0 : (at + move + cards.length) % cards.length
  cards[i].focus({ preventScroll: true })
  cards[i].scrollIntoView({ block: 'nearest' })
  return true
}
