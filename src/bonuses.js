import * as T from 'three'
import { starGlow } from './starGlow.js'

function starShape(radius) {
  const shape = new T.Shape()
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5,
      r = radius * (i % 2 ? 0.49 : 1)
    shape[i ? 'lineTo' : 'moveTo'](r * Math.sin(a), r * Math.cos(a))
  }
  shape.closePath()
  return shape
}
export function createBonuses(park, index, state, event) {
  const group = new T.Group()
  park.scene.add(group)
  state.stars = 0
  const outer = starShape(0.66)
  outer.holes.push(starShape(0.33))
  const geo = new T.ExtrudeGeometry(outer, {
    depth: 0.085,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelThickness: 0.033,
    bevelSize: 0.047,
  })
  geo.translate(0, 0, -geo.parameters.options.depth / 2)
  const { time, gold, plane, halo } = starGlow()
  // One short-range light shared between pickups keeps the shader's light
  // count constant even when the last star is collected.
  const intensity = [33, 23, 14][park.lightPreset ?? index]
  const light = new T.PointLight(0xffb125, 0, 4)
  group.add(light)
  const stars = park.spots.map(({ star: [x, z] }) => {
    const star = new T.Mesh(geo, gold)
    star.add(new T.Mesh(plane, halo))
    const y = park.heightAt(x, z) + 1.5
    star.position.set(x, y, z)
    group.add(star)
    return { star, x, y, z, taken: false }
  })

  state.pickups = stars

  // A single dynamic line buffer for rail sparks and bursts when picking up stars.
  const capacity = 100
  const positions = new T.BufferAttribute(new Float32Array(capacity * 6), 3)
  const colors = new T.BufferAttribute(new Float32Array(capacity * 6), 3)
  const lines = new T.BufferGeometry()
  lines.setAttribute('position', positions)
  lines.setAttribute('color', colors)
  const sparkMat = new T.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const sparks = new T.LineSegments(lines, sparkMat)
  sparks.frustumCulled = false
  group.add(sparks)
  const particles = Array.from({ length: capacity }, () => ({ life: 0 }))
  let k = 0,
    carry = 0
  function spray(x, y, z, burst) {
    const p = particles[k++ % capacity]
    const speed = burst ? 10 : 6
    p.life = burst ? 0.45 : 0.23
    p.x = x
    p.y = y
    p.z = z
    p.vx = (Math.random() - 0.5) * speed
    p.vy = Math.random() * (burst ? 9 : 4)
    p.vz = (Math.random() - 0.5) * speed
  }
  function update(dt, camera) {
    time.value = state.time
    let nearest = 14
    light.intensity = 0
    for (const pickup of stars) {
      const { star, x, y, z } = pickup
      if (!star.visible) continue
      star.position.y = y + 0.14 * Math.sin(state.time * 3 + x)
      star.quaternion.copy(camera.quaternion)
      star.rotateY(0.48 * Math.sin(state.time * 1.8 + x))
      const distance = Math.hypot(x - state.x, z - state.z)
      if (state.mode !== 'bail' && distance < 1.55 && Math.abs(state.y + 0.95 - y) < 1.85) {
        star.visible = false
        pickup.taken = true
        state.stars++
        const points = state.stars % 5 === 0 ? 3000 : 500
        state.score += points
        event('pickup', { points })
        for (let i = 0; i < 55; i++) spray(x, y, z, true)
      } else if (distance < nearest) {
        nearest = distance
        light.position.copy(star.position)
        const pulse = 0.86 + 0.14 * Math.sin(state.time * 2.6 + x)
        light.intensity = intensity * pulse * (1 - T.MathUtils.smoothstep(distance, 8, 14))
      }
    }
    if (state.mode === 'grind') {
      carry += dt * 100
      while (carry >= 1) {
        carry--
        spray(state.x, state.y + 0.014, state.z, false)
      }
    }
    let i = 0
    for (const p of particles) {
      if (p.life <= 0) continue
      p.life -= dt
      p.vy -= 19 * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.z += p.vz * dt
      positions.setXYZ(i, p.x, p.y, p.z)
      colors.setXYZ(i, 1, 0.91, 0.36)
      i++
      positions.setXYZ(i, p.x - p.vx * 0.045, p.y - p.vy * 0.045, p.z - p.vz * 0.045)
      colors.setXYZ(i, 0.95, 0.12, 0.01)
      i++
    }
    sparks.visible = i > 0
    lines.setDrawRange(0, i)
    if (i) positions.needsUpdate = colors.needsUpdate = true
  }
  return {
    update,
    dispose() {
      park.scene.remove(group)
      for (const item of [geo, gold, plane, halo, lines, sparkMat]) item.dispose()
    },
  }
}
