import { guide, firstSpot } from './districts.js'

// Use the same frames as the fast travel picker for the location-exclusive spots.
const sheets = import.meta.glob('./maps/spots*.webp', { eager: true, query: '?url', import: 'default' })
const images = import.meta.glob('./previews/*.jpg', { eager: true, query: '?url', import: 'default' })
export const highlights = [
  ['pipe', 0],
  ['loop', 2],
  ['bleachers', 3],
  ['conveyor', 4],
  ['subway', 5],
  ['hurdles', 3],
  ['girders', 4],
  ['curb', 5],
  ['court', 3],
  ['pallets', 4],
  ['hydrants', 5],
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

export function featureGallery(names) {
  const cards = highlights.map(([type, park], i) => {
    const [title, hint] = guide[type]
    const n = firstSpot(park, type)
    const preview = park < 3 ? `<img src="${images['./previews/' + type + '.jpg']}" alt="">` :
      `<span class="featureCrop"><img data-sheet="${park}" alt=""
        style="translate:${-20*(n%5)}% ${-20*Math.floor(n/5)}%"></span>`
    return `<button class="featureCard" data-action="dropIn" data-idx="${i}" title="${hint}">
      ${preview}
      <small>${names[park]}</small><strong>${title}</strong>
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
