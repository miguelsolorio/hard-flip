import * as T from 'three'

// Project millimetre landmarks onto each scan once, in its bind pose.
// Each link inherits the skin weights beneath its centre. No per-frame fitting.
export function addAccessories(mesh, index) {
  if (typeof document === 'undefined') return
  const g = mesh.geometry,
    attr = g.attributes
  const pos = attr.position
  const vertices = [],
    colors = [],
    indices = [],
    weights = [],
    triangles = []
  const point = (x, y, z) => new T.Vector3(x, y, z)
  const a = point(),
    b = point(),
    c = point(),
    p = point(),
    bary = point()
  // Bin front-facing landmarks by height to avoid a full scan for every link.
  const faces = []
  for (let k = 0; k < g.index.count; k += 3) {
    const i = g.index.getX(k),
      y = pos.getY(i)
    if (y < (index === 2 ? 1.08 : 1.25) || pos.getZ(i) < -0.05 || Math.abs(pos.getX(i)) > 0.133) continue
    const y1 = pos.getY(g.index.getX(k + 1)),
      y2 = pos.getY(g.index.getX(k + 2))
    const low = Math.floor(100 * Math.min(y, y1, y2)),
      high = Math.floor(100 * Math.max(y, y1, y2))
    for (let j = low; j <= high; j++) (faces[j] ??= []).push(k)
  }
  function anchor(x, y, offset = 0) {
    p.set(x, y, 0)
    let top = -Infinity,
      face
    for (const k of faces[Math.floor(y / 10)] ?? []) {
      a.fromBufferAttribute(pos, g.index.getX(k)).multiplyScalar(1000)
      b.fromBufferAttribute(pos, g.index.getX(k + 1)).multiplyScalar(1000)
      c.fromBufferAttribute(pos, g.index.getX(k + 2)).multiplyScalar(1000)
      if (
        x < Math.min(a.x, b.x, c.x) ||
        x > Math.max(a.x, b.x, c.x) ||
        y < Math.min(a.y, b.y, c.y) ||
        y > Math.max(a.y, b.y, c.y)
      )
        continue
      const za = a.z,
        zb = b.z,
        zc = c.z
      a.z = b.z = c.z = 0
      if (!T.Triangle.getBarycoord(p, a, b, c, bary) || Math.min(bary.x, bary.y, bary.z) < -1e-6) continue
      const z = za * bary.x + zb * bary.y + zc * bary.z
      if (z > top) {
        top = z
        face = [k, bary.toArray()]
      }
    }
    if (!face) return null
    const influences = new Map()
    face[1].forEach((f, j) => {
      const v = g.index.getX(face[0] + j)
      for (let t = 0; t < 4; t++) {
        const id = attr.skinIndex.getComponent(v, t)
        influences.set(id, (influences.get(id) || 0) + f * attr.skinWeight.getComponent(v, t))
      }
    })
    const valid = [...influences].sort((a, b) => b[1] - a[1]).slice(0, 4)
    const sum = valid.reduce((s, e) => s + e[1], 0)
    const ids = [0, 0, 0, 0],
      mix = [0, 0, 0, 0]
    valid.forEach(([id, w], j) => {
      ids[j] = id
      mix[j] = w / sum
    })
    return { origin: point(x, y, top + offset), ids, mix }
  }
  function piece(geometry, at, tint, rotation, shift) {
    if (!at) return
    if (rotation) geometry.applyQuaternion(rotation)
    if (shift) geometry.translate(...shift)
    const color = new T.Color(tint)
    const base = vertices.length / 3,
      points = geometry.attributes.position
    for (let j = 0; j < points.count; j++) {
      p.fromBufferAttribute(points, j).add(at.origin).multiplyScalar(0.001)
      vertices.push(p.x, p.y, p.z)
      colors.push(color.r, color.g, color.b)
      indices.push(...at.ids)
      weights.push(...at.mix)
    }
    const idx = geometry.index
    for (let j = 0; j < (idx?.count ?? points.count); j++) triangles.push(base + (idx ? idx.getX(j) : j))
  }
  const turn = (x, y, z) => new T.Quaternion().setFromEuler(new T.Euler(x, y, z))
  const silver = 0xadb0b4,
    gold = 0xf4b64d
  if (index === 0 || index === 1) {
    const kai = index === 0
    const samples = []
    for (let i = -22; i <= 22; i++) {
      const s = i / 22
      const x = s * (kai ? 81 : 67)
      const y = kai ? 1356 + 131 * Math.pow(Math.abs(s), 1.36) : 1433 + 43 * s * s
      const at = anchor(x, y, 2.7)
      if (at) samples.push(at.origin)
    }
    const path = new T.CatmullRomCurve3(samples)
    const n = Math.round(path.getLength() / (kai ? 6.2 : 4.7))
    for (let j = 0; j <= n; j++) {
      const u = j / n,
        pt = path.getPointAt(u)
      const at = anchor(pt.x, pt.y, kai ? 3.3 : 2.4)
      if (at) at.origin.z -= Math.max(0, 1 - Math.min(n - j, j) / 3) * 5.6
      const q = new T.Quaternion().setFromUnitVectors(point(1, 0, 0), path.getTangentAt(u))
      q.multiply(turn(j % 2 ? 0.91 : -0.64, 0, 0))
      const size = kai ? 1 : 0.76
      piece(new T.TorusGeometry(2.6, 1.03, 6, 12).scale(1.68 * size, size, size), at, kai ? silver : gold, q)
    }
    if (kai) {
      const hook = anchor(0, 1350, 5)
      piece(new T.TorusGeometry(4.3, 1.3, 7, 14).scale(1, 1.5, 1), hook, silver, turn(-0.3, 0.52, 0))
      const bolt = new T.Shape()
      bolt.moveTo(-1, 16)
      for (const xy of [
        [10, 16],
        [2, 2],
        [8, 2],
        [-9, -17],
        [-3, -2],
        [-10, -2],
      ])
        bolt.lineTo(...xy)
      bolt.closePath()
      piece(
        new T.ExtrudeGeometry(bolt, { depth: 1.6, bevelThickness: 0.7, bevelSize: 0.65, bevelSegments: 2 }),
        anchor(0, 1330, 3),
        silver,
        turn(-0.32, 0.13, 0),
      )
      const clip = anchor(42, 1682, 0.8)
      piece(new T.TorusGeometry(7.2, 1.3, 6, 18).scale(1.15, 1.36, 1), clip, silver, turn(0.03, 0.37, 0))
      for (let j = 0; j < 5; j++) {
        const hole = anchor(22 - j * 10, 1683, 1)
        piece(new T.TorusGeometry(2, 0.62, 5, 10), hole, 0x665e54)
        piece(new T.CircleGeometry(2, 10), hole, 0x121114)
      }
    } else {
      for (let s of [-1, 1]) {
        const stud = anchor(s === 1 ? 75 : -83, 1562, 2)
        piece(new T.SphereGeometry(3.7, 12, 8), stud, gold)
        piece(new T.IcosahedronGeometry(2.9), stud, 0xfff6e7, null, [0, 0, 2])
      }
      for (let j = -3; j <= 3; j++) {
        const x = j * 10
        piece(new T.SphereGeometry(j === 0 ? 4 : 2.9, 10, 8), anchor(x, 1429 + 43 * (x / 67) ** 2, 3), gold)
      }
    }
  } else {
    // Tipped drawcords and a stitched star label.
    for (const [x, y] of [
      [-46.5, 1143],
      [61, 1140],
    ]) {
      const tip = anchor(x, y, -5)
      piece(new T.CylinderGeometry(6.6, 6.4, 23, 12), tip, 0x281c39)
      for (const dy of [-8, 6, 8]) {
        piece(new T.CylinderGeometry(6.8, 6.8, 1.4, 12), tip, 0xd2ff88, null, [0, dy, 0])
      }
    }
    const patch = anchor(-27, 1646, 1.18)
    const rot = turn(-0.26, -0.417, 0.04)
    piece(new T.BoxGeometry(39, 26, 3), patch, 0x211c30, rot)
    const mark = new T.Shape()
    mark.moveTo(0, 10)
    for (let i = 1; i < 8; i++) {
      const r = i % 2 ? 3 : 10,
        angle = (i * Math.PI) / 4
      mark.lineTo(r * Math.sin(angle), r * Math.cos(angle))
    }
    mark.closePath()
    const logo = new T.ExtrudeGeometry(mark, { depth: 0.45, bevelEnabled: false })
    logo.translate(0, 0, 1.75)
    piece(logo, patch, 0xc6ff65, rot)
    for (let s of [-1, 1])
      for (let j = 0; j < 6; j++) {
        piece(new T.BoxGeometry(0.8, 2, 0.7).translate(s * 17, j * 3.5 - 8.75, 1.6), patch, 0xbeb6b5, rot)
      }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('skinIndex', new T.Uint16BufferAttribute(indices, 4))
  geometry.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4))
  geometry.setIndex(triangles)
  geometry.computeVertexNormals()
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: index === 2 ? 0.02 : 0.56,
    roughness: index === 2 ? 0.76 : 0.24,
  })
  // Narrow sky reflections and a dark horizon keep the polished metal
  // legible even in a park lit only by a hemisphere and a sun.
  if (index !== 2)
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 reflected = inverseTransformDirection(reflect(-geometryViewDir,normal),viewMatrix);
      float shine=smoothstep(.01,.49,reflected.y);
      float fresnel=pow(1.-saturate(dot(geometryViewDir,normal)),3.);
      outgoingLight+=diffuseColor.rgb*(.052+.26*shine)+vec3(.11)*fresnel;
      outgoingLight+=vec3(.75,.74,.68)*smoothstep(.87,1.,dot(reflected,normalize(vec3(-.36,.46,.80))));
      #include <opaque_fragment>
    `,
      )
    }
  const details = new T.SkinnedMesh(geometry, material)
  details.frustumCulled = false
  details.receiveShadow = true
  details.bind(mesh.skeleton, mesh.bindMatrix)
  mesh.add(details)
}
