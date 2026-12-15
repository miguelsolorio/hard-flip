import * as T from 'three'

// Scatter small, tapered locks on the *surface* of the scan. The colour sample
// distinguishes a hat from the hair underneath it and keeps stray fibres off
// the skin. All points on a lock share its root's skin weights.
export function groom(mesh, index, workCap = false) {
  if (typeof document === 'undefined') return
  const map = mesh.material.map
  const strip = document.createElement('canvas')
  strip.width = strip.height = 512
  const c = strip.getContext('2d')
  c.drawImage(map.image, 0, 0, 512, 512)
  const image = c.getImageData(0, 0, 512, 512).data
  const { position, normal, uv, skinIndex, skinWeight } = mesh.geometry.attributes
  const head = mesh.skeleton.bones.findIndex((b) => b.name === 'head')
  const braid = mesh.skeleton.bones.findIndex((b) => b.name === 'braid')
  let seed = 31961
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const positions = [],
    normals = [],
    colors = [],
    joints = [],
    weights = [],
    tri = []
  const v = () => new T.Vector3()
  const root = v(),
    N = v(),
    tangent = v(),
    width = v(),
    tip = v(),
    tint = new T.Color()
  const ids = new T.Vector4(),
    influence = new T.Vector4()
  const strand = (length, radius, arch, shadow, shine) => {
    const start = positions.length / 3
    tangent.addScaledVector(N, -tangent.dot(N)).normalize()
    width.crossVectors(tangent, N).normalize()
    const sweep = (rand() - 0.5) * length * 0.43
    for (let i = 0; i < 3; i++) {
      const t = i * 0.5
      tip
        .copy(root)
        .addScaledVector(tangent, t * length)
        .addScaledVector(N, 0.00016 + arch * t * (2.8 - 2.2 * t))
        .addScaledVector(width, t * t * sweep)
      const f = shadow + (shine - shadow) * t
      for (const s of [-1, 1]) {
        const d = s * radius * (1 - t * t * 0.97)
        positions.push(tip.x + width.x * d, tip.y + width.y * d, tip.z + width.z * d)
        normals.push(N.x, N.y, N.z)
        colors.push(tint.r * f, tint.g * f, tint.b * f)
        ids.toArray(joints, joints.length)
        influence.toArray(weights, weights.length)
      }
    }
    for (const j of [start, start + 2]) tri.push(j, j + 1, j + 2, j + 1, j + 3, j + 2)
  }
  for (let k = 0; k < position.count; k++) {
    if (position.getY(k) < 1.4) continue
    ids.fromBufferAttribute(skinIndex, k)
    influence.fromBufferAttribute(skinWeight, k)
    if (ids.x !== head && ids.x !== braid) continue
    const offset = 4 * ((Math.floor(uv.getY(k) * 512) & 511) * 512 + (Math.floor(uv.getX(k) * 512) & 511))
    const r = image[offset],
      g = image[offset + 1],
      b = image[offset + 2]
    const x = position.getX(k),
      y = position.getY(k),
      z = position.getZ(k),
      side = Math.sign(x)
    const ax = Math.abs(x)
    const hair =
      index === 0
        ? z < 0.052 && y < 1.636 && r < 103 && (z < -0.03 || ax > 0.076)
        : index === 1
          ? r < 70 && (z < 0.014 || y > 1.614)
          : y < 1.611 &&
            y > 1.456 &&
            z < 0.064 &&
            (ax > 0.075 || z < -0.018) &&
            g > 85 &&
            r - b < 52 &&
            g - r < 30
    if (!hair) continue
    // Keep flyaways below the sweatband and in the middle of the ponytail opening.
    if (workCap && y > 1.6 && (y > 1.71 || z > -0.03 || x < 0.064 || x > 0.091)) continue
    N.fromBufferAttribute(normal, k)
    const count = index === 1 ? 1 : 2
    for (let j = 0; j < count; j++) {
      root.fromBufferAttribute(position, k)
      width.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(0.0026)
      root.add(width.addScaledVector(N, -width.dot(N)))
      if (index === 1) {
        tangent.set((rand() - 0.5) * 0.44, z < 0.012 && y < 1.65 ? -1 : 1, -0.94)
        tint.setHex(0x302229)
      } else {
        tangent.set(side * (0.41 + rand() * 0.58), -0.24 - rand() * 0.63, -1.04)
        tint.setHex(index === 2 ? 0xe3d8bc : 0x38211a)
      }
      const factor = 0.68 + rand() * 0.68
      const len = (0.006 + rand() * 0.017) * (index === 1 ? 0.68 : 1)
      strand(len, 0.00016 + rand() * 0.00023, len * (0.057 + 0.17 * rand()), 0.6 * factor, 1.15 * factor)
    }
  }
  if (!tri.length) return
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(joints, 4))
  geo.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4))
  geo.setIndex(tri)
  const material = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
  })
  material.forceSinglePass = true
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      outgoingLight+=.18*diffuseColor.rgb;
      #include <opaque_fragment>
    `,
    )
  }
  const hair = new T.SkinnedMesh(geo, material)
  hair.name = 'Fine hair'
  hair.bind(mesh.skeleton, mesh.bindMatrix)
  hair.frustumCulled = false
  // Below the width of a pixel the scan already supplies the average colour.
  const center = v(),
    drawCount = tri.length
  hair.onBeforeRender = (_renderer, _scene, camera) => {
    const distance = mesh.skeleton.bones[head].getWorldPosition(center).distanceTo(camera.position)
    const fade = 1 - T.MathUtils.smoothstep(distance, 1.23, 2.9)
    material.opacity = 0.62 * fade
    geo.setDrawRange(0, fade > 0 ? drawCount : 0)
  }
  mesh.add(hair)
}
