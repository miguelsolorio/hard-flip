// Render the frozen scene only when the composition changes. No simulation
// frames elapse while composing or saving a shot.
export function openPhoto(engine, resume) {
  const game = document.getElementById('game')
  const hud = document.getElementById('hud')
  const canvas = document.getElementById('world')
  const events = new AbortController()
  const on = (target, event, fn) => target.addEventListener(event, fn, { signal: events.signal })
  const bar = document.createElement('div')
  bar.id = 'photo'
  bar.innerHTML = `<div>Photo mode <small>Drag to orbit</small></div>
    <div><label>Zoom <input type="range" min="0" max="100" value="45"></label>
    <label>Height <input type="range" min="0" max="100" value="50"></label></div>
    <div><button>Save PNG</button><button aria-pressed="false">Portrait</button><button>Resume</button></div>`
  const [zoom, height] = bar.querySelectorAll('input')
  const [save, portrait, exit] = bar.querySelectorAll('button')
  hud.hidden = true
  game.append(bar)
  let angle = 2.14,
    elevation = 0.16,
    framing,
    pointer,
    frame
  function draw() {
    frame = 0
    engine.photo(angle, elevation, +zoom.value, +height.value, Boolean(framing))
  }
  function refresh() {
    if (!frame) frame = requestAnimationFrame(draw)
  }
  function close() {
    events.abort()
    cancelAnimationFrame(frame)
    bar.remove()
    hud.hidden = false
    engine.endPhoto()
    resume()
  }
  on(bar, 'input', refresh)
  on(portrait, 'click', () => {
    if (framing) {
      ;[angle, elevation, zoom.value, height.value] = framing
      framing = null
    } else {
      framing = [angle, elevation, zoom.value, height.value]
      angle = 0.31
      elevation = 0.015
      zoom.value = 76
      height.value = 50
    }
    portrait.setAttribute('aria-pressed', String(Boolean(framing)))
    refresh()
  })
  on(window, 'resize', refresh)
  on(canvas, 'wheel', (e) => {
    zoom.value = +zoom.value - e.deltaY * 0.043
    refresh()
  })
  on(canvas, 'pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId)
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY }
  })
  on(canvas, 'lostpointercapture', () => (pointer = null))
  on(canvas, 'pointermove', (e) => {
    if (e.pointerId !== pointer?.id) return
    angle -= (e.clientX - pointer.x) * 0.009
    elevation = Math.max(-1.12, Math.min(1.42, elevation + (e.clientY - pointer.y) * 0.007))
    pointer.x = e.clientX
    pointer.y = e.clientY
    refresh()
  })
  on(exit, 'click', close)
  on(save, 'click', () => {
    cancelAnimationFrame(frame)
    draw()
    const a = document.createElement('a')
    a.href = canvas.toDataURL('image/png')
    a.download = 'Hard-Flip-' + Date.now() + '.png'
    a.click()
  })
  draw()
  return (code) => {
    if (['KeyC', 'Escape', 'KeyK'].includes(code)) close()
    else if (code === 'ArrowLeft' || code === 'ArrowRight') {
      angle += code === 'ArrowLeft' ? 0.18 : -0.18
      refresh()
    }
  }
}
