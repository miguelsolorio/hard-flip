// One repeating 3.2 m square of glazed clay pantiles, shared by the coast and campus.
export function roofTiles({ lit, canvas }) {
  return lit(canvas(256, 256, g => {
    for (let i = 0; i < 16; i++) {
      const glaze = g.createLinearGradient(i * 16, 0, i * 16 + 16, 0)
      glaze.addColorStop(0, '#753d2b')
      glaze.addColorStop(.22, '#f6af76')
      glaze.addColorStop(.65, '#cb6949')
      glaze.addColorStop(1, '#994834')
      g.fillStyle = glaze
      g.fillRect(i * 16, 0, 16, 256)
    }
    for (let j = 0; j < 8; j++) {
      g.fillStyle = '#49201277'
      g.fillRect(0, 32 * j, 256, 3)
      for (let i = 0; i < 16; i++) {
        g.fillStyle = 'rgba(76,32,16,' + (.09 + .085 * Math.sin(11 * i + 8 * j)) + ')'
        g.fillRect(16 * i, 32 * j, 16, 32)
      }
    }
  }, true))
}
