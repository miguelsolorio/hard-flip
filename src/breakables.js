import * as T from 'three'

// The painted bolt marks both loose crates and the stacks hiding loading bays.
function crateArt(g) {
  g.fillStyle = '#57311f'
  g.fillRect(0, 0, 256, 256)
  function plank(x, y, length, width, color) {
    g.fillStyle = color
    g.fillRect(x, y, length, width)
    g.fillStyle = '#fff3bb9a'
    g.fillRect(x, y, length, 2)
    g.fillStyle = '#643514a0'
    g.fillRect(x, y + width - 4, length, 4)
    for (let i = 0; i < 110; i++) {
      g.fillStyle = i % 2 ? '#54260024' : '#ffefb52b'
      g.fillRect(x + ((i * 47) % (length - 42)), y + ((i * 3.83) % width), 8 + (i % 34), 1.4)
    }
  }
  for (let i = 0; i < 6; i++) plank(0, 42 * i, 256, 40, i % 2 ? '#b27342' : '#cf8b4a')
  g.save()
  g.translate(128, 128)
  g.rotate(-Math.PI / 4)
  plank(-165, -18, 330, 36, '#ecb671')
  g.rotate(Math.PI / 2)
  plank(-165, -18, 330, 36, '#e4a55e')
  g.restore()
  for (let i = 0; i < 4; i++) {
    plank(2, 2, 252, 25, '#ffcc80')
    g.fillStyle = '#373133'
    for (const x of [10, 236]) g.fillRect(x, 10, 7, 7)
    g.translate(256, 0)
    g.rotate(Math.PI / 2)
  }
  g.translate(128, 128)
  g.rotate(Math.PI / 4)
  g.fillStyle = '#251e22'
  g.fillRect(-52, -52, 104, 104)
  g.strokeStyle = '#ff7922'
  g.lineWidth = 6
  g.strokeRect(-47, -47, 94, 94)
  g.rotate(-Math.PI / 4)
  g.fillStyle = '#ffdf55'
  g.fill(new Path2D('M4 -43 L-27 6 H-5 L-15 43 L29 -10 H7 L22 -43 Z'))
}

export function addBreakables({ scene, canvas, lit, animated }, stacks) {
  const crates = new T.InstancedMesh(
    new T.BoxGeometry(1.08, 1.08, 1.08),
    lit(canvas(256, 256, crateArt)),
    stacks.reduce((n, stack) => n + stack.rows * stack.cols, 0),
  )
  crates.castShadow = crates.receiveShadow = true
  scene.add(crates)
  const temp = new T.Object3D()
  let count = 0
  for (const stack of stacks) {
    stack.start = count
    for (let i = 0; i < stack.cols; i++)
      for (let j = 0; j < stack.rows; j++) {
        temp.position.set(stack.x + (i - (stack.cols - 1) / 2) * 1.1, 0.54 + 1.08 * j, stack.z)
        temp.updateMatrix()
        crates.setMatrixAt(count++, temp.matrix)
      }
  }
  // Reuse a bounded number of flying splinters and glass shards across impacts.
  const material = lit(null)
  material.emissive.setHex(0x211827)
  const wood = new T.InstancedMesh(new T.BoxGeometry(), material, 96)
  const glass = new T.InstancedMesh(new T.TetrahedronGeometry(), material, 96)
  for (const mesh of [wood, glass]) {
    mesh.count = 0
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(mesh)
  }
  const pieces = []
  const random = Math.random
  const color = new T.Color()
  const zero = new T.Matrix4().makeScale(0, 0, 0)
  function smash(target, rider) {
    const pane = !!target.pane
    if (pane) target.pane.visible = false
    else {
      for (let i = 0; i < target.cols * target.rows; i++) crates.setMatrixAt(target.start + i, zero)
      crates.instanceMatrix.needsUpdate = true
    }
    const amount = pane ? 80 : Math.min(60, 18 * target.rows * target.cols)
    for (let i = 0; i < amount; i++) {
      const size = 0.08 + random() * 0.23
      pieces.push({
        mesh: pane ? glass : wood,
        tint: (pane ? [0xd5feff, 0x5bdcff, 0xffffff] : [0xa35421, 0xffcd82, 0xda883e])[i % 3],
        x: target.x + (random() - 0.5) * target.w,
        y: random() * target.h,
        z: target.z,
        vx: 4 * Math.sin(rider.yaw) + (random() - 0.5) * 10,
        vy: random() * 6 + 0.5,
        vz: -4 * Math.cos(rider.yaw) + (random() - 0.5) * 8,
        spin: random() * 24 - 12,
        size,
        life: 0.62 + random() * 0.6,
      })
    }
    if (pieces.length > 96) pieces.splice(0, pieces.length - 96)
  }
  animated.push((dt) => {
    if (!pieces.length && !wood.count && !glass.count) return
    wood.count = glass.count = 0
    for (let i = pieces.length - 1; i >= 0; i--) {
      const p = pieces[i]
      p.life -= dt
      if (p.life <= 0) {
        pieces.splice(i, 1)
        continue
      }
      p.x += dt * p.vx
      p.z += dt * p.vz
      p.vy -= dt * 19
      p.y += dt * p.vy
      if (p.y < 0.035) {
        p.y = 0.035
        p.vy *= -0.26
        p.vx *= 0.6
        p.vz *= 0.6
      }
      const size = p.size * Math.min(1, p.life * 4)
      temp.position.set(p.x, p.y, p.z)
      temp.rotation.set(p.spin * p.life, p.spin, p.life * 7)
      temp.scale.set(size * 1.6, size * (p.mesh === glass ? 0.86 : 0.42), size * 0.14)
      temp.updateMatrix()
      p.mesh.setMatrixAt(p.mesh.count, temp.matrix)
      p.mesh.setColorAt(p.mesh.count++, color.setHex(p.tint))
    }
    for (const mesh of [wood, glass])
      if (mesh.count) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true
  })
  return {
    smash,
    dispose() {
      for (const mesh of [crates, wood, glass]) mesh.dispose()
    },
  }
}
