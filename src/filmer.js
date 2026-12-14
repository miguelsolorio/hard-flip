import * as T from 'three'
import { createSkater } from './skater.js'
import { canvas2D, crop } from './issues.js'

// Store solved poses, never a stream of full-resolution framebuffers. A
// teleport starts a new take. We play the same rig at the recorded instant.
export function createFilmer({park, camera, game, skater, pool, player, renderer, draw, shadow, event}) {
  const frames = []
  const lens = camera.clone()
  const s = game.state
  let partner, take, timer = 0, ghostFrame, synced, lastMatched, frozen
  let fish, frameTexture
  function pose(actor, f, dt = 0) {
    actor.root.position.set(f.x,f.y,f.z)
    actor.root.quaternion.fromArray(f.q)
    actor.update(dt,f.p)
  }
  function stop() {
    take = ghostFrame = synced = null
    if (partner) partner.root.visible = false
  }
  function record() {
    const f = game.localPose()
    if (f.epoch !== frames.at(-1)?.epoch) frames.length = 0
    if (s.time - (frames.at(-1)?.p.time ?? -1) < 1/60 - .001) return
    f.yaw = s.yaw
    f.eye = camera.position.clone()
    f.rotation = camera.quaternion.clone()
    f.fov = camera.fov
    f.set = park.getFrame?.()
    f.partner = ghostFrame ? {...ghostFrame,partner:null} : null
    frames.push(f)
    while (frames[0].p.time < s.time-15) frames.shift()
  }
  function follow(dt) {
    if (!take) return
    timer += dt
    const elapsed = timer + take[0].p.time
    if (elapsed > take.at(-1).p.time) {
      take = ghostFrame = null
      partner.root.visible = false
      return
    }
    ghostFrame = take.find(f => f.p.time >= elapsed)
    pose(partner, ghostFrame,dt)
    partner.root.visible = true
    const dist = Math.hypot(s.x-ghostFrame.x,s.y-ghostFrame.y,s.z-ghostFrame.z)
    const trick = ghostFrame.p.trick
    if (!trick) lastMatched = ''
    if (s.trick && s.trick === trick && trick !== lastMatched && dist < 12 && dist > .45 &&
        Math.abs(ghostFrame.p.trickProgress - game.localPose().p.trickProgress) < .45) {
      synced = s.tricks
      lastMatched = trick
    }
  }
  function bank() {
    if (synced !== s.tricks) return
    synced = null
    s.score += 750
    event('doubles',{points:750})
  }
  function enter() {
    frozen = game.localPose()
    frozen.set = park.getFrame?.()
    frozen.shadow = shadow.visible
    frozen.position = shadow.position.clone()
    frozen.rotation = shadow.quaternion.clone()
    const {lift,manual,plant} = shadow.material.uniforms
    frozen.contact = [lift.value,manual.value,plant.value.clone()]
  }
  function leave() {
    pose(skater, frozen)
    if (partner) {
      partner.root.visible = !!ghostFrame
      if (ghostFrame) pose(partner, ghostFrame)
    }
    park.setFrame?.(frozen.set)
    shadow.visible = frozen.shadow
    shadow.position.copy(frozen.position)
    shadow.quaternion.copy(frozen.rotation)
    const {lift,manual,plant} = shadow.material.uniforms
    lift.value = frozen.contact[0]
    manual.value = frozen.contact[1]
    plant.value.copy(frozen.contact[2])
    frozen = null
    park.props.cutaway(s,camera.position)
  }
  function distort() {
    const size = renderer.getDrawingBufferSize(new T.Vector2())
    if (!fish) {
      fish = new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
        uniforms:{image:{value:null},aspect:{value:1}},
        depthTest:false,depthWrite:false,
        vertexShader:'varying vec2 st; void main(){ st=uv; gl_Position=vec4(position.xy,0.,1.); }',
        fragmentShader:`uniform sampler2D image; uniform float aspect; varying vec2 st;
          void main(){
            vec2 v=st-.5;
            vec2 d=v*vec2(aspect,1.);
            float r=dot(d,d);
            vec2 src=.5+v*(.8+.65*r);
            vec3 col=texture2D(image,src).rgb;
            gl_FragColor=vec4(col*(1.-smoothstep(.55,1.,r))*(1.-step(.5,max(abs(src.x-.5),abs(src.y-.5)))),1.);
          }`,
      }))
      fish.frustumCulled = false
    }
    if (frameTexture?.image.width !== size.x || frameTexture?.image.height !== size.y) {
      frameTexture?.dispose()
      frameTexture = new T.FramebufferTexture(size.x,size.y)
      fish.material.uniforms.image.value = frameTexture
      fish.material.uniforms.aspect.value = size.x/size.y
    }
    renderer.copyFramebufferToTexture(frameTexture)
    renderer.render(fish,lens)
  }
  function show(i, view, still = false) {
    const f = frames[i]
    park.setFrame?.(f.set)
    // Rebuild Echo’s fading exposures by running a short history in order,
    // even when the playhead jumps backward.
    if (player === 4) {
      let start = i
      while (start>0 && f.p.time-frames[start-1].p.time < .75 && i-start<46) start--
      for (let n=start;n<=i;n++)
        pose(skater,frames[n],n===start ? 0 : Math.min(.17,frames[n].p.time-frames[n-1].p.time))
    } else pose(skater,f)
    shadow.visible = !['wallride','loop','bail'].includes(f.p.mode)
    shadow.position.set(f.x,park.heightAt(f.x,f.z)+.024,f.z)
    shadow.rotation.set(f.p.slope,-f.yaw,0,'YXZ')
    shadow.material.uniforms.lift.value = Math.max(0,f.y-shadow.position.y)
    shadow.material.uniforms.manual.value = f.p.mode==='manual' ? (f.p.trick==='Nose Manual'?-1:1) : 0
    shadow.material.uniforms.plant.value.set(0,0,0)
    if (partner) {
      partner.root.visible = !!f.partner
      if (f.partner) pose(partner,f.partner)
    }
    lens.aspect = camera.aspect
    if (view === 0) {
      lens.position.copy(f.eye)
      lens.quaternion.copy(f.rotation)
      lens.fov = f.fov
    } else {
      const t = f.p.time
      const yaw = (view === 1 ? 1.23 : view === 2 ? 2.1 : -.95) - f.yaw
      const r = (view === 1 ? 1.55 : view === 2 ? 3.45 : 2.5) * Math.max(1,.88/lens.aspect)
      const sway = view === 3 ? Math.sin(t*9)*.055 : 0
      lens.position.set(f.x + r*Math.sin(yaw), f.y + (view === 1 ? .19 : view === 2 ? 1.25 : .7+sway), f.z + r*Math.cos(yaw))
      lens.position.y = Math.max(lens.position.y,park.heightAt(lens.position.x,lens.position.z)+.12)
      lens.lookAt(f.x,f.y+.82+sway*.4,f.z)
      if (view === 3) lens.rotateZ(sway*.45)
      lens.fov = [0,95,48,61][view]
    }
    lens.updateProjectionMatrix()
    park.props.cutaway(f,lens.position)
    draw(lens,still)
    if (view === 1) distort()
    return renderer.domElement
  }
  async function doubles() {
    const start = frames.findIndex(f=> f.p.mode==='ride')
    if (start < 0 || s.time - frames[start].p.time < .65) return false
    if (!partner) {
      const model = await pool.acquire(player)
      if (!model) return false
      partner = createSkater(player,model)
      partner.root.traverse(o=>{
        if (!o.isMesh) return
        o.castShadow = false
        o.material.transparent = true
        o.material.opacity = .54
        o.material.emissive?.setHex(0x006477)
      })
      park.scene.add(partner.root)
    }
    const clip = frames.slice(start)
    leave()
    stop()
    take = clip
    lastMatched = ''
    timer = 0
    const f = take[0]
    // Start in a parallel lane on flat ground. Preserve the recorded start
    // when a curb, wall, height change or park edge blocks either side.
    const spawn = {x:f.x,z:f.z,yaw:f.yaw,speed:f.p.speed}
    for (const side of [1.6,-1.6]) {
      const x = f.x+Math.cos(f.yaw)*side, z = f.z+Math.sin(f.yaw)*side
      if (Math.abs(x)>123 || Math.abs(z)>150 || Math.abs(park.heightAt(x,z)-f.y)>.09) continue
      if (park.solids.some(o => Math.abs(o.x-x)<o.w/2+.85 && Math.abs(o.z-z)<o.d/2+.85)) continue
      if (park.props.rooms.some(o => Math.abs(o.x-x)<o.w/2+1 && Math.abs(o.z-z)<o.d/2+1)) continue
      if (park.rails.some(r => Math.abs(x-(r.x1+r.x2)/2)<Math.abs(r.x1-r.x2)/2+.64 &&
        Math.abs(z-(r.z1+r.z2)/2)<Math.abs(r.z1-r.z2)/2+.64)) continue
      spawn.x=x
      spawn.z=z
      break
    }
    game.resetPosition(spawn)
    follow(0)
    record()
    return true
  }
  function dispose() {
    partner?.dispose()
    frameTexture?.dispose()
    fish?.geometry.dispose()
    fish?.material.dispose()
  }
  record()
  return { frames, record, follow, bank, enter, leave, show, doubles, stop, dispose,
    get active() { return !!take } }
}

export function download(src, name) {
  const link = document.createElement('a')
  link.download = 'Hard-Flip-'+name+'.'+(src.startsWith('data:image/webp')?'webp':'png')
  link.href = src
  link.click()
}

export function openFilmer(engine, resume, free, replace) {
  const film = engine.film
  const frames = film.frames
  const hud = document.getElementById('hud')
  const bar = document.createElement('div')
  bar.id = 'filmer'
  bar.innerHTML = `<div><strong>● Pocket filmer</strong><output></output><input type="range" aria-label="Scrub replay" min="0" max="${frames.length-1}" value="${frames.length-1}"></div>
    <div><button>Play</button><button>Chase</button><button>Save PNG</button><button>Sequence</button>
    ${replace?'<button>Use as cover</button>':''}${free?'<button>Skate doubles</button>':''}<button>Resume</button></div><small role="status"></small>`
  document.getElementById('game').append(bar)
  hud.hidden = true
  const range = bar.querySelector('input'), status = bar.querySelector('small')
  const buttons = [...bar.querySelectorAll('button')]
  let view = 0, raf, busy = false, focus = 0
  const current = () => frames[+range.value]
  const draw = (still=false) => {
    const f = current()
    bar.querySelector('output').textContent = (f.p.time - frames.at(-1).p.time).toFixed(2)+'s'
    return film.show(+range.value,view,still)
  }
  const repaint = () => draw()
  function pause() {
    cancelAnimationFrame(raf)
    raf = 0
    buttons[0].textContent = 'Play'
  }
  function close(doubles=false) {
    pause()
    window.removeEventListener('resize',repaint)
    bar.remove()
    hud.hidden = false
    if (!doubles) film.leave()
    resume(doubles)
  }
  buttons[0].onclick = () => {
    if (raf) return pause()
    if (+range.value === frames.length-1) range.value = 0
    const start = performance.now(), time = current().p.time
    const play = now => {
      while (+range.value < frames.length-1 && current().p.time < time+(now-start)/1000)
        range.stepUp()
      draw()
      if (+range.value === frames.length-1) pause()
      else raf = requestAnimationFrame(play)
    }
    buttons[0].textContent = 'Pause'
    raf = requestAnimationFrame(play)
  }
  buttons[1].onclick = () => {
    view = (view+1)%4
    buttons[1].textContent = ['Chase','Fisheye','Cinema','Handheld'][view]
    draw()
  }
  buttons[2].onclick = () => { pause(); download(draw(true).toDataURL(),'frame') }
  buttons[3].onclick = () => {
    pause()
    const g = canvas2D(1620,780)
    g.fillStyle = '#121213'
    g.fillRect(0,0,1620,780)
    const end = Math.min(frames.at(-1).p.time,Math.max(frames[0].p.time + 1.25,current().p.time+.625))
    for (let n=0;n<6;n++) {
      const time = end - Math.min(1.25,end-frames[0].p.time)*(5-n)/5
      const i = Math.max(0,frames.findIndex(f=>f.p.time >= time-1e-6))
      const x = 12+n%3*536, y = 12+Math.floor(n/3)*380
      crop(g,film.show(i,view,true),x,y,524,336)
      g.fillStyle = '#ffaf47'
      g.font = '18px monospace'
      g.fillText('HF  /  0'+(n+1)+'     '+frames[i].p.time.toFixed(2)+' s', x,y+360)
    }
    download(g.canvas.toDataURL(),'sequence')
    draw()
  }
  if (replace) buttons[4].onclick = () => {
    pause()
    replace(draw(true))
    status.textContent = 'Cover updated'
  }
  if (free) buttons.at(-2).onclick = async () => {
    busy = true
    bar.inert = true
    pause()
    if (await film.doubles()) return close(true)
    busy = bar.inert = false
    status.textContent = 'Record at least a second starting on the ground'
  }
  buttons.at(-1).onclick = () => close()
  range.oninput = () => { pause(); draw() }
  window.addEventListener('resize',repaint)
  film.enter()
  draw()
  // A tap steps one captured frame. Holding a direction seeks by elapsed
  // replay time, so lower capture rates do not change the scrub speed.
  let seeking
  function control(code, pad = false) {
    seeking = null
    if (busy) return
    if (['Escape','KeyF','KeyK'].includes(code)) close()
    else if (code === 'ArrowLeft' || code === 'ArrowRight') {
      if (code==='ArrowLeft') range.stepDown()
      else range.stepUp()
      range.oninput()
      if (pad) seeking = { direction:code==='ArrowLeft' ? -1 : 1, time:current().p.time, start:performance.now()+270 }
    } else if (code === 'ArrowUp' || code === 'ArrowDown') {
      focus = (focus + (code==='ArrowUp'?-1:1) + buttons.length)%buttons.length
      buttons[focus].focus()
    } else if (code === 'Space' || code === 'Enter') (bar.querySelector('button:focus') || buttons[focus]).click()
  }
  control.hold = direction => {
    if (!seeking) return
    if (busy || direction !== seeking.direction || raf) {
      seeking = null
      return
    }
    const elapsed = performance.now() - seeking.start
    if (elapsed <= 0) return
    const target = seeking.time + direction * elapsed * .003
    let i = +range.value
    while (frames[i+direction] && direction * (frames[i+direction].p.time-target) <= 0) i += direction
    if (i !== +range.value) {
      range.value = i
      draw()
    }
  }
  return control
}
