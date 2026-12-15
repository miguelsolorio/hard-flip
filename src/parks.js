import { ionCity } from './ionCity.js'
import { buildSpire, deckHeight, dressSpire } from './ionSpire.js'
import { afterPark, afterLines } from './afterParks.js'
import { addWalls } from './walls.js'
import { school } from './school.js'
import { warehouse } from './warehouse.js'
import { city } from './city.js'
import { locations } from './locations.js'
import { createLocalLines, protectSightline } from './localLines.js'
import { createStunts } from './stunts.js'
import { createStreet } from './street.js'
import { createFlow } from './flow.js'
import { createTerrain, createTransitions } from './terrain.js'
import { buildDistricts } from './districts.js'
import { addLandmarks } from './landmarks.js'
import { windArt } from './windArt.js'
import { addNeighborhood } from './neighborhood.js'
import { addPromenade } from './promenade.js'
import { createPedestrians } from './pedestrians.js'
import { addDetails } from './details.js'
import { addParkLife } from './parkLife.js'
import { addProps } from './props.js'
import { lightPark, bakeContact } from './lighting.js'
import { materialsFor } from './surfaces.js'
import * as T from 'three'

// Local dimensions are in metres. The ramp descriptors drive both art and collision.
const palettes = [
  {
    name: 'PACIFIC PARK',
    horizon: 0xbeeefb,
    deck: 0xdedbd3,
    edge: 0x447683,
    accent: 0xe15424,
    line: 0xd5973c,
    iron: 0x4f5057,
  },
  {
    name: 'SKYLINE',
    horizon: 0xff934b,
    deck: 0xfffffc,
    edge: 0x2f4257,
    accent: 0xc8341c,
    line: 0xe7ba5c,
    iron: 0x383348,
  },
  {
    name: 'NEON YARD',
    horizon: 0x5e2c93,
    deck: 0xaab4ca,
    edge: 0x151b4a,
    accent: 0xc7376f,
    line: 0x26baca,
    iron: 0x161735,
  },
]
const PI = Math.PI,
  TAU = 2 * PI
const vec = (p) => new T.Vector3(...p)
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
const add = (a, b) => a.map((v, i) => v + b[i])
const clamp = (x) => Math.min(1, Math.max(0, x))
const flatUV = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
]

const destinations = { 3: school, 4: warehouse, 5: city, 10: ionCity }
const colors = [
  { edge: 0x134370, accent: 0xe87b18, line: 0xf3bf38, iron: 0x304459 },
  { edge: 0x24535c, accent: 0xe45a25, line: 0xf6be38, iron: 0x292d32 },
  { edge: 0x344755, accent: 0xc9371d, line: 0xfcd651, iron: 0x202d37 },
  { edge: 0x272057, accent: 0xf63666, line: 0xfbba48, iron: 0x25203b },
  { edge: 0x35505b, accent: 0xcd3e1c, line: 0xfabb44, iron: 0x33292c },
  { edge: 0x303569, accent: 0xff1a71, line: 0x28ffc9, iron: 0x17152a },
  { edge: 0x142436, accent: 0xfa4720, line: 0x009eb5, iron: 0x0f1524 },
  { edge: 0x222544, accent: 0xff3864, line: 0x46faff, iron: 0x181935 },
  { edge: 0x08384b, accent: 0xff6043, line: 0x55ffda, iron: 0x102736 },
  { edge: 0x12515c, accent: 0xef4d31, line: 0xffbd37, iron: 0x382a40 },
  { edge: 0x242059, accent: 0xf6324b, line: 0xffd645, iron: 0x192647 },
]
export function createPark(location, assets, covers) {
  const index = locations[location].light
  const destination = destinations[location] ?? (location >= 6 ? afterPark : null)
  const spire = destination === ionCity
  const scene = new T.Scene(),
    style = destination
      ? { ...palettes[index], ...colors[location - 3], name: locations[location].name.toUpperCase() }
      : palettes[index],
    night = index === 2
  const bounds = { minX: -125, maxX: 125, minZ: -152, maxZ: 152 },
    spawn = { x: 0, y: 0, z: 20, yaw: 0 }
  const grid = new Map(),
    posts = [],
    solids = [],
    features = [],
    tables = [],
    rails = [],
    animated = [],
    batches = new Map(),
    materials = [],
    textures = []
  let seed = 443243 + index
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const pick = (a) => a[Math.floor(rand() * a.length)]
  const register = (m) => {
    materials.push(m)
    return m
  }
  function canvas(w, h, paint, wrap = false) {
    const el = document.createElement('canvas')
    el.width = w
    el.height = h
    paint(el.getContext('2d'), w, h)
    const t = new T.CanvasTexture(el)
    t.colorSpace = T.SRGBColorSpace
    t.anisotropy = 4
    if (wrap) t.wrapS = t.wrapT = T.RepeatWrapping
    textures.push(t)
    return t
  }
  textures.push(...Object.values(assets))
  const lit = (map) => register(new T.MeshLambertMaterial({ map, side: T.DoubleSide }))
  const unlit = (map, extra = {}) => register(new T.MeshBasicMaterial({ map, side: T.DoubleSide, ...extra }))
  const surfaces = materialsFor(location === 5 ? 0 : index, assets, register, canvas, destination && style.name)
  const { solid, slab, floor, metal, stripes, planks, pipeWall, openingWall, mural } = surfaces
  const light = unlit(null)
  // Emit static faces into per-material batches, avoiding one draw call per detail.
  const paint = new T.Color()
  function poly(points, color, mat = solid, uv = flatUV, normals, artwork) {
    // Split dense geometry into spatial chunks so distant triangles can be culled.
    const [x, , z] = points[0]
    const key =
      mat.transparent || mat === floor ? mat.id : mat.id + ':' + Math.round(x / 55) + ':' + Math.round(z / 65)
    let b = batches.get(key)
    if (!b) {
      b = { mat, p: [], c: [], u: [], smooth: [], artwork: [] }
      batches.set(key, b)
      mat.vertexColors = true
    }
    paint.set(color)
    for (const i of points.length === 3 ? [0, 1, 2] : [0, 1, 2, 0, 2, 3]) {
      if (normals) b.smooth.push(b.p.length, normals[i])
      if (artwork) b.artwork.push(...artwork[i])
      b.p.push(...points[i])
      b.c.push(paint.r, paint.g, paint.b)
      b.u.push(...uv[i])
    }
  }
  function flush(parent = scene) {
    for (const b of batches.values()) {
      const { mat } = b
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(b.p, 3))
      geo.setAttribute('color', new T.Float32BufferAttribute(b.c, 3))
      geo.setAttribute('uv', new T.Float32BufferAttribute(b.u, 2))
      if (!mat.isMeshBasicMaterial) geo.computeVertexNormals()
      // Override the geometric face normals only for curved steel and bent sheet surfaces.
      for (let i = 0; i < b.smooth.length; i += 2)
        geo.attributes.normal.array.set(b.smooth[i + 1], b.smooth[i])
      if (b.artwork.length) geo.setAttribute('artwork', new T.Float32BufferAttribute(b.artwork, 2))
      const mesh = new T.Mesh(geo, mat)
      mesh.receiveShadow = !mat.isMeshBasicMaterial
      mesh.castShadow =
        mat.userData.castShadow === true ||
        mat.userData.vehicle === true ||
        mat.name === 'Planting' ||
        mat === solid ||
        mat === slab ||
        mat === pipeWall ||
        mat === openingWall ||
        mat === planks ||
        mat === metal ||
        mat === stripes ||
        (index === 0 && mat.map === assets.palms)
      parent.add(mesh)
    }
    batches.clear()
  }
  const rect = (x, y, z, w, d, c, m = solid, uv) =>
    poly(
      [
        [x - w / 2, y, z + d / 2],
        [x + w / 2, y, z + d / 2],
        [x + w / 2, y, z - d / 2],
        [x - w / 2, y, z - d / 2],
      ],
      c,
      m,
      uv,
    )
  function panel(x, y, z, w, h, a, c, m = solid, uv) {
    const dx = (Math.cos(a) * w) / 2,
      dz = (Math.sin(a) * w) / 2
    poly(
      [
        [x - dx, y - h / 2, z - dz],
        [x + dx, y - h / 2, z + dz],
        [x + dx, y + h / 2, z + dz],
        [x - dx, y + h / 2, z - dz],
      ],
      c,
      m,
      uv,
    )
  }
  function box(x, y, z, w, h, d, c, m = solid) {
    rect(x, y + h / 2, z, w, d, c, m)
    rect(x, y - h / 2, z, w, d, c, m)
    for (const s of [-1, 1]) {
      panel(x, y, z + (s * d) / 2, w, h, 0, c, m)
      panel(x + (s * w) / 2, y, z, d, h, PI / 2, c, m)
    }
  }
  function rod(A, B, r, c, m = solid, n = 6, r2 = r, onFace) {
    const a = vec(A),
      b = vec(B),
      axis = b.clone().sub(a).normalize()
    const u = axis
      .clone()
      .cross(Math.abs(axis.y) < 0.98 ? new T.Vector3(0, 1, 0) : new T.Vector3(1, 0, 0))
      .normalize()
    const v = axis.clone().cross(u)
    let prevA, prevB, prevNormal
    for (let i = 0; i <= n; i++) {
      const angle = (i * TAU) / n,
        dir = u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(v, Math.sin(angle))
      const p = a.clone().addScaledVector(dir, r).toArray(),
        q = b.clone().addScaledVector(dir, r2).toArray()
      const smooth = m === metal && n >= 8 && r === r2
      const normal = smooth ? dir.toArray() : null
      if (i) {
        const face = [prevA, p, q, prevB]
        poly(face, c, m, flatUV, smooth ? [prevNormal, normal, normal, prevNormal] : null)
        onFace?.(face)
      }
      prevNormal = normal
      prevA = p
      prevB = q
    }
  }
  const uvTile = (u, v) => [
    [0, 0],
    [u, 0],
    [u, v],
    [0, v],
  ]
  const decal = unlit(
    canvas(128, 128, (g, w, h) => {
      const gradient = g.createRadialGradient(64, 64, 0, 64, 64, 64)
      gradient.addColorStop(0, '#ffffff')
      gradient.addColorStop(0.28, '#ffffffaa')
      gradient.addColorStop(1, '#ffffff00')
      g.fillStyle = gradient
      g.fillRect(0, 0, w, h)
    }),
    { transparent: true, depthWrite: false, opacity: 0.54 },
  )
  const halo = canvas(128, 128, (g) => {
    const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    fade.addColorStop(0, '#fff')
    fade.addColorStop(0.22, '#ffffff6b')
    fade.addColorStop(0.52, '#ffffff17')
    fade.addColorStop(1, '#ffffff00')
    g.fillStyle = fade
    g.fillRect(0, 0, 128, 128)
  })
  const glow = unlit(halo, {
    blending: T.AdditiveBlending,
    fog: false,
    transparent: true,
    depthWrite: false,
  })

  const { sun, aimSun, skyUniforms } = lightPark({ scene, index, location, canvas, register, assets, style, animated })
  if (location < 5) rect(0, -0.002, 0, 254, 308, 0xffffff, floor, uvTile(254 / 6, 308 / 6))
  function fun(x, z, width, length, height, run, angle = 0, rail = false, accent = false) {
    const cs = Math.cos(angle),
      sn = Math.sin(angle),
      w = width / 2,
      l = length / 2
    const P = (u, y, v) => [x + u * cs - v * sn, y, z + u * sn + v * cs]
    const side = height * 1.6,
      edge = accent ? style.accent : style.edge
    features.push({ x, z, w: width + 2 * side, d: length + 2 * run, angle, type: 'bank' })
    registerHeight(
      x,
      z,
      width + 2 * side,
      length + 2 * run,
      angle,
      (u, v) => height * clamp(1 - Math.max(0, (Math.abs(u) - w) / side, (Math.abs(v) - l) / run)),
    )
    const W = w + side,
      L = l + run
    poly(
      [P(-w, height, l), P(w, height, l), P(w, height, -l), P(-w, height, -l)],
      style.deck,
      planks,
      uvTile(width / 6, length / 6),
    )
    for (const s of [-1, 1]) {
      const q = (a, b) => P(a * (w + side * b), height * (1 - b) + 0.006, s * (l + run * b))
      const v = (a, b) => P(s * (w + side * b), height * (1 - b) + 0.006, a * (l + run * b))
      poly([q(-1, 1), q(1, 1), q(1, 0), q(-1, 0)], style.deck, planks, uvTile(W / 3, run / 6))
      poly([v(-1, 1), v(1, 1), v(1, 0), v(-1, 0)], edge, slab, uvTile(L / 3, side / 5))
      // Riveted steel transition strip. The plates follow the incline of the rideable mesh.
      const toe = (a, b, dy = 0.015) => add(q(a, b), [0, dy, 0])
      const lip = 1 - 0.118 / run
      poly([toe(-1, 1), toe(1, 1), toe(1, lip), toe(-1, lip)], 0x898886, metal)
      const bolts = Math.ceil((W * 2) / 0.52)
      for (let j = 0; j < bolts; j++) {
        const u = ((j + 0.5) / bolts) * 2 - 1
        const mid = toe(u, 1 - 0.058 / run, 0.021)
        rod(mid, add(mid, [0, 0.008, 0]), 0.021, 0x343333, metal, 6)
        box(...add(mid, [0, 0.009, 0]), 0.025, 0.004, 0.025, 0x555457, metal)
      }
      // Distressed caution chevrons along the bank.
      for (let k = 0; k < 5; k++) {
        const A = (u, t) => add(v((k - 2) * 0.17 + u - (t - 0.5) * 0.18, t), [0, 0.014, 0])
        poly(
          [A(-0.044, 0.67), A(0.044, 0.67), A(0.044, 0.39), A(-0.044, 0.39)],
          accent ? 0xffe1a3 : style.line,
          stripes,
        )
      }
      for (const f of [v, q]) {
        const p = (a, b) => add(f(a, b), [0, 0.009, 0])
        poly([p(-1, 0.072), p(1, 0.072), p(1, 0), p(-1, 0)], style.line, stripes)
        poly([p(-1, 0.141), p(1, 0.141), p(1, 0.072), p(-1, 0.072)], style.iron, metal)
      }
      rod(P(s * w, height, l), P(s * w, height, -l), 0.048, 0xbabbbc, metal, 12)
      poly(
        [P(s * W, 0.02, L), P(s * W, 0.02, -L), P(s * (W + 0.12), 0.02, -L), P(s * (W + 0.12), 0.02, L)],
        style.iron,
      )
      for (const k of [-1, 1]) {
        const F = (a, b) => add(q(a * k, b), [0, 0.012, 0])
        poly([F(0.9, 0.15), F(1, 0.15), F(1, 0.99), F(0.9, 0.99)], edge, stripes)
        for (const b of [0.44, 0.65]) {
          poly([F(0, b), F(0.22, b + 0.13), F(0.22, b + 0.22), F(0, b + 0.09)], edge, stripes)
        }
      }
    }
    if (rail) bar(x, z, length + run * 0.62, angle, height)
  }
  // An oriented footprint visits only the cells covered by its bounding box.
  function registerHeight(x, z, w, d, angle, sample) {
    const c = Math.cos(angle),
      s = Math.sin(angle)
    const rx = (Math.abs(w * c) + Math.abs(d * s)) / 2,
      rz = (Math.abs(d * c) + Math.abs(w * s)) / 2
    function ramp(a, b) {
      const u = (a - x) * c + (b - z) * s,
        v = (b - z) * c - (a - x) * s
      return Math.abs(u) <= w / 2 && Math.abs(v) <= d / 2 ? sample(u, v) : 0
    }
    for (let i = Math.floor((x - rx) / 10); i <= Math.floor((x + rx) / 10); i++)
      for (let j = Math.floor((z - rz) / 10); j <= Math.floor((z + rz) / 10); j++) {
        const key = i + j * 64
        if (!grid.has(key)) grid.set(key, [])
        grid.get(key).push(ramp)
      }
  }
  const heightAt = (x, z) => {
    const ramps = grid.get(Math.floor(x / 10) + Math.floor(z / 10) * 64)
    if (!ramps) return 0
    let result = 0
    for (const ramp of ramps) result = Math.max(result, ramp(x, z))
    return result
  }
  function bar(x, z, len, angle = 0, y = 0) {
    const h = y + 0.75,
      dx = (-Math.sin(angle) * len) / 2,
      dz = (Math.cos(angle) * len) / 2
    const a = [x - dx, h - 0.065, z - dz],
      b = [x + dx, h - 0.065, z + dz]
    rails.push({ x1: a[0], y1: h, z1: a[2], x2: b[0], y2: h, z2: b[2] })
    if (Math.abs(x) < 21 && Math.abs(z) < 30) originalRails.push(rails.at(-1))
    const color = night ? 0x399fa5 : style.accent
    rod(a, b, 0.072, color, metal, 16)
    rod(
      add(a, [0, 0.057, 0]),
      add(b, [0, 0.057, 0]),
      0.021,
      night ? 0x32ddff : 0xc1beb8,
      night ? light : metal,
      8,
    )
    const n = Math.ceil(len / 3)
    for (let i = 0; i <= n; i++) {
      const pos = mix(a, b, 0.05 + (0.9 * i) / n)
      const ground = heightAt(pos[0], pos[2]),
        base = [pos[0], ground, pos[2]]
      rod(base, pos, 0.056, style.iron, metal, 10)
      rod(mix(base, pos, 0.66), pos, 0.061, color, metal, 10)
      box(pos[0], ground + 0.02, pos[2], 0.32, 0.05, 0.32, style.iron)
      rect(pos[0], ground + 0.012, pos[2], 1.3, 1.3, 0x231431, decal)
    }
    for (const p of [a, b]) {
      const end = (t) => mix(p, [x, h - 0.065, z], t / len)
      rod(end(0.52), p, 0.079, style.iron, metal, 12)
      rod(end(0.67), end(0.52), 0.079, 0xb6b6b6, metal, 12)
      rod(end(0.89), end(0.78), 0.079, style.iron, metal, 12)
      rod(end(1.05), end(0.95), 0.079, style.iron, metal, 12)
      // Rolled steel end cap, with an inset plug instead of an open cylinder.
      rod(p, end(-0.018), 0.079, 0x92928e, metal, 12, 0.068)
      rod(end(-0.018), end(-0.019), 0.068, style.iron, metal, 12, 0)
      rod(end(-0.019), end(-0.025), 0.032, 0x9a9899, metal, 6, 0.026)
      rod(end(-0.025), end(-0.026), 0.026, 0xc6bfb6, metal, 6, 0)
    }
  }
  function addRail(a, b) {
    rails.push({ x1: a[0], y1: a[1], z1: a[2], x2: b[0], y2: b[1], z2: b[2] })
    rod(add(a, [0, -0.054, 0]), add(b, [0, -0.054, 0]), 0.055, style.edge, metal, 8)
    rod(a, b, 0.015, night ? 0x4aeaff : 0xd0c7b9, night ? light : metal, 5)
  }
  const originalRails = []
  function vert(axis, sign, center, width, tag = 0) {
    const D = axis ? 152 : 125,
      w = width / 2,
      run = 5
    const curve = (t) => 2.8 * t * t * (0.6 + 0.4 * t)
    const P = (u, t, dy = 0) =>
      axis
        ? [center + u, curve(t) + dy, sign * (D - run + run * t)]
        : [sign * (D - run + run * t), curve(t) + dy, center + u]
    // Share the actual riding face with the air solver. The outer deck
    // is closed, so pushing through this lip must still turn back in.
    function transition(x, z, dx, dz, popping) {
      const room = D - sign * (axis ? z : x)
      if (room > (popping ? run * 0.8 : 1.18) || room < 0 ||
          sign * (axis ? dz : dx) <= 0 || Math.abs((axis ? x : z) - center) > w) return
      return { nx: axis ? 0 : sign, nz: axis ? sign : 0, room: Math.max(0, room - 0.45),
        rise: clamp((run - room) / (run - 1.18)), radius: Infinity, boundary: true }
    }
    const mid = sign * (D - run / 2)
    const x = axis ? center : mid,
      z = axis ? mid : center,
      angle = axis ? 0 : PI / 2
    features.push({ x, z, w: width, d: run, angle, type: 'quarter', transition })
    registerHeight(x, z, width, run, angle, (_, v) => curve(clamp(0.5 + (v * (axis ? sign : -sign)) / run)))
    for (let i = 0; i < 20; i++) {
      const a = i / 20,
        b = (i + 1) / 20
      const c = i === 19 ? style.edge : i === 18 ? style.line : style.deck
      poly([P(-w, a), P(w, a), P(w, b), P(-w, b)], c, i > 17 ? stripes : planks, [
        [0, a],
        [width / 6, a],
        [width / 6, b],
        [0, b],
      ])
      for (const k of [-w, w]) {
        poly([P(k, a), P(k, b), P(k, b, -curve(b)), P(k, a, -curve(a))], style.edge)
        poly(
          [P(k, a, 0.01), P(k, b, 0.01), P(k * 0.95, b, 0.01), P(k * 0.95, a, 0.01)],
          style.accent,
          stripes,
        )
      }

      if (i >= 3 && i < 18) {
        const u = sign * (axis ? -1 : 1) * Math.min(w * 0.95, 8.45)
        const offset = tag % 2 ? 0.004 : 0.996
        const end = 1 - offset
        poly([P(-u, a, 0.014), P(u, a, 0.014), P(u, b, 0.014), P(-u, b, 0.014)], 0xdedede, mural, [
          [offset, (i - 3) / 15],
          [end, (i - 3) / 15],
          [end, (i - 2) / 15],
          [offset, (i - 2) / 15],
        ])
      }
    }
    rod(P(-w, 1), P(w, 1), 0.085, 0xa5a3a0, metal, 12)
    const ext = axis ? [0, 0, sign * 1.3] : [sign * 1.3, 0, 0]
    const p = add(P(0, 1, -0.12), ext)
    box(...p, axis ? width : 2.6, 0.23, axis ? 2.6 : width, style.edge)
    poly([P(-w, 1), P(w, 1), P(w, 1, -2.8), P(-w, 1, -2.8)], style.iron)
  }
  const ride = {}
  const kit = {
    ride, scene, flush, animated, covers, register, decal,
    index,
    location,
    rails,
    style,
    poly,
    rect,
    rod,
    box,
    panel,
    solid,
    metal,
    planks,
    pipeWall,
    openingWall,
    mural,
    slab,
    stripes,
    light,
    registerHeight,
    addRail,
    features,
    solids,
    tables,
    canvas,
    lit,
    unlit,
  }
  const startAnimations = animated.length
  const terrain = spire ? null : { ...createTerrain(kit), ...createFlow(kit), ...createStunts(kit), ...createStreet(kit), ...createLocalLines(kit), ...afterLines(kit) }
  const spots = spire ? buildSpire({ ...kit, floor, glow }) : buildDistricts(kit, terrain, rails, fun, bar)
  if (!spire) for (const s of [-1, 1])
    for (let i = -2; i <= 2; i++) {
      const j = (i + index + 3 + s) % 5
      vert(1, s, i * 50 + [1, -4, 6, -2, 3][j], [40, 25, 30, 44, 21][j], (i + index + 3) % 5)
      vert(0, s, i * 60 + [-6, 3, 8, -4, 1][j], [31, 47, 28, 39, 50][j], (i + index + 4) % 5)
    }
  function originalScenery() {
    addLandmarks({
      index,
      style,
      spots,
      posts,
      box,
      rod,
      poly,
      panel,
      rect,
      solid,
      metal,
      slab,
      planks,
      light,
      glow,
      mural,
      canvas,
      lit,
      unlit,
      rand,
      pick,
      addRail,
      registerHeight,
    })
    // Painted course lines and worn block lettering on the concrete.
    const lines = canvas(1536, 2304, (g, w, h) => {
      g.translate(w / 2, h / 2)
      g.scale(w / 50, h / 76)
      g.strokeStyle = night ? '#ed33aa' : '#fffbe5'
      g.lineWidth = 0.105
      g.strokeRect(-24, -37, 48, 74)
      g.strokeRect(-23.65, -36.65, 47.3, 73.3)
      g.strokeStyle = night ? '#34fffe' : '#fff8eb'
      g.setLineDash([1.1, 0.6])
      for (let i = -1; i <= 1; i += 2) {
        g.beginPath()
        g.moveTo(i * 5.2, -32)
        g.lineTo(i * 5.2, 32)
        g.stroke()
      }
      g.setLineDash([])
      g.beginPath()
      g.arc(0, 0, 10, 0, TAU)
      g.stroke()
      g.beginPath()
      g.arc(0, 0, 9.7, 0, TAU)
      g.stroke()
      g.fillStyle = night ? '#fc8bc6' : '#fffdf3'
      g.textAlign = 'center'
      g.font = 'bold 2px Anton, Impact, sans-serif'
      for (let sign of [-1, 1]) {
        g.save()
        g.rotate((sign * PI) / 2)
        for (let k of [1, -1]) g.fillText('///  ' + style.name + '  ///', k * 20, 21)
        g.restore()
      }
      for (const [x, z, dir] of [
        [0, 24, 0],
        [-16, -10, PI],
        [15, -29, PI],
        [0, -31, PI],
      ]) {
        g.save()
        g.translate(x, z)
        g.rotate(dir)
        g.lineWidth = 0.2
        for (let k = 0; k < 3; k++) {
          g.beginPath()
          g.moveTo(-1, k * 0.6)
          g.lineTo(0, k * 0.6 - 0.42)
          g.lineTo(1, k * 0.6)
          g.stroke()
        }
        g.restore()
      }
      g.resetTransform()
      // Paired wheel scuffs concentrate across the center lines and rail approaches.
      g.save()
      for (let i = 0; i < 375; i++) {
        const x = rand() * w,
          y = rand() * h,
          a = rand() * TAU,
          r = rand() * 360 + 80,
          arc = rand() * 0.43 + 0.085
        g.strokeStyle = 'rgba(36,29,21,' + (rand() * 0.135 + 0.035) + ')'
        g.lineWidth = 0.5 + rand() * 1.4
        for (const k of [0, 4.8]) {
          g.beginPath()
          g.arc(x, y, r + k, a, a + arc)
          g.stroke()
        }
      }
      g.restore()
      g.globalCompositeOperation = 'destination-out'
      for (let i = 0; i < 50000; i++) g.fillRect(rand() * w, rand() * h, rand() * 8, rand() * 6)
    })
    const mark = night ? unlit(lines) : lit(lines)
    mark.transparent = true
    mark.opacity = 0.74
    mark.depthWrite = false
    rect(0, 0.005, 0, 50, 76, 0xffffff, mark)
    // Perimeter and low retaining walls. Taller objects are set back for the chase camera.
    for (const s of [-1, 1]) {
      box(s * 125.65, 0.36, 0, 1.1, 0.88, 306, style.edge)
      box(0, 0.36, s * 152.65, 252, 0.88, 1.1, style.edge)
      box(s * 125.65, 0.84, 0, 1.17, 0.08, 306, style.line, stripes)
      box(0, 0.84, s * 152.65, 252, 0.08, 1.17, style.line, stripes)

      for (let i = -17; i <= 17; i++) {
        if ((i + index) % 3 === 0) continue
        const t = (i + 4) * 0.39
        panel(125.084 * s, 0.41, i * 8.44, 8.43, 0.77, (s * PI) / 2, 0xc7c7c7, mural, [
          [t, 0.3],
          [t + 0.82, 0.3],
          [t + 0.82, 0.6],
          [t, 0.6],
        ])
      }
      for (let i = -17; i <= 17; i++) {
        if ((i + index) % 3 === 0) continue
        const t = (i + 3) * 0.17
        panel(i * 7.1, 0.41, 152.08 * s, 7.09, 0.77, s === -1 ? 0 : PI, 0xd0d0d0, mural, [
          [t, 0.44],
          [t + 0.66, 0.44],
          [t + 0.66, 0.74],
          [t, 0.74],
        ])
      }
    }
    addDetails({
      index,
      style,
      box,
      rod,
      poly,
      panel,
      rect,
      solid,
      light,
      slab,
      glow,
      decal,
      heightAt,
      rails: originalRails,
      canvas,
      lit,
      rand,
      pick,
    })
    if (index === 0) {
      const tree = unlit(assets.palms, { alphaTest: 0.47 })
      // Bring the tree line part-way into the haze. A full scene fog mix
      // would turn distant silhouettes white against the photographic pier.
      tree.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader.replace(
          '#include <fog_vertex>',
          '#include <fog_vertex>\n#ifdef USE_FOG\nvFogDepth*=.65;\n#endif',
        )
      }
      function palm(x, z, h, i) {
        const u = (i % 3) / 3
        const flip = i % 2 ? 1 / 3 : 0
        // The three tree photos have transparent margins and off-centre trunks.
        // Ground the trunks in planters on the boardwalk or the adjacent beach.
        const base = Math.abs(z) > 165 ? -0.37 : -0.12
        const yaw = Math.atan2(x, -z)
        const offset = ((i % 3 === 1 ? 212 : 176) / 512 - 0.5) * h * 0.45 * (flip ? -1 : 1)
        box(x, base + 0.24, z, 1.48, 0.5, 1.48, 0x8c7c6b)
        rect(x, base + 0.5, z, 1.26, 1.26, 0x422c24)
        rect(x, base + 0.015, z, 3.8, 3.8, 0x241f24, decal)
        panel(
          x - offset * Math.cos(yaw),
          h * 0.5 + base - 0.6,
          z - offset * Math.sin(yaw),
          h * 0.45,
          h,
          yaw,
          0xf0ebdc,
          tree,
          [
            [u + flip, 0],
            [u + 1 / 3 - flip, 0],
            [u + 1 / 3 - flip, 1],
            [u + flip, 1],
          ],
        )
      }
      let i = 0
      for (const s of [-1, 1]) {
        for (let z = -156; z <= 156; z += 6 + rand() * 18)
          palm(s * (133 + rand() * 3.2), z, 11 + rand() * 10, i++)
        for (let x = -125; x <= 125; x += 6 + rand() * 18) palm(x, s * (166 + rand() * 4), 10 + rand() * 9, i++)
      }
    }
    addNeighborhood({ ...kit, scene, flush, assets, register, skyUniforms, animated, decal, glow, rand, pick })
    if (location < 3) windArt({ ...kit, glow, skyUniforms }, location)
    return addPromenade({ ...kit, bounds, glow })
  }
  let pedestrians, sightline
  if (destination) {
    Object.assign(spawn, spots[spire ? 22 : 12].spawn)
    flush()
    const first = scene.children.length
    if (spire) dressSpire({ ...kit, glow })
    destination({ ...kit, deckHeight, scene, floor, flush, assets, register, animated, decal, glow, rand, pick,
      posts, spots, rails, heightAt, bounds, skyUniforms })
    flush()
    // The same material can appear on a wall and a launch ramp. Isolate
    // architecture so the camera cutaway can never carve a hole in the course.
    const facades = new Map()
    for (const root of scene.children.slice(first)) root.traverse(mesh => {
      if (!mesh.isMesh || (mesh.material.transparent && !mesh.material.userData.facade)) return
      const base = mesh.material
      if (!facades.has(base)) {
        const mat = register(base.clone())
        mat.onBeforeCompile = base.onBeforeCompile
        mat.customProgramCacheKey = base.customProgramCacheKey
        facades.set(base, mat)
      }
      mesh.material = facades.get(base)
    })
    sightline = protectSightline(facades.values())
  } else {
    const path = originalScenery()
    flush()
    pedestrians = createPedestrians({ index, scene, lit, decal, path })
  }
  const endAnimations = animated.length
  const props = addProps({ ...kit, scene, spots, flush, rails, animated })
  const walls = location < 6 ? addWalls({ ...kit, props, scene, flush, spots, rails, heightAt, bounds }) : []
  const plantingStart = materials.length
  props.sites = spire ? [] : addParkLife({ ...kit, posts, spots, props, heightAt })
  const leaves = protectSightline(materials.slice(plantingStart))
  const cutaway = props.cutaway
  props.cutaway = (rider, eye) => {
    ride.cutaway?.(rider, eye)
    sightline?.(rider, eye)
    leaves(rider, eye)
    cutaway(rider, eye)
  }
  surfaces.contact.value = bakeContact(canvas, spire ? (x, z) => heightAt(x, z) - deckHeight(z) : heightAt, rails)
  const lamps = scene.children.filter((o) => o.isPointLight).map((o) => [o, o.position.clone(), o.intensity])
  function focusLights({ x, z }) {
    aimSun(Math.round(x / 4) * 4, spire ? deckHeight(z) : 0, Math.round(z / 4) * 4)
    for (const [lamp, base, power] of lamps) {
      // Stagger the pools of light. Fade at the original cell boundary
      // so a lamp is dark before it moves to the next block.
      const col = Math.round((x - base.x) / 50), row = Math.round((z - base.z) / 60)
      const cx = base.x + 50 * col, cz = base.z + 60 * row
      lamp.position.x = cx + 5 * Math.sin(2.3 * row + 0.12 * base.z * col)
      lamp.position.z = cz + 7 * Math.sin(1.7 * col - 0.16 * base.x * row)
      if (spire) lamp.position.y = base.y + deckHeight(lamp.position.z)
      const fade = clamp(Math.min(25 - Math.abs(cx - x), 30 - Math.abs(cz - z)) / 6)
      lamp.intensity = power * fade * fade * (3 - 2 * fade)
    }
  }
  const geometry = []
  scene.traverse((o) => {
    if (o.geometry) geometry.push(o.geometry)
  })
  return {
    scene,
    location,
    act: ride.act,
    resetRide: ride.reset,
    land: ride.land,
    goalSpot: ride.goalSpot,
    deckHeight: spire ? deckHeight : undefined,
    getFrame: ride.getFrame && (() => ride.getFrame()),
    setFrame: ride.setFrame && (frame => {
      if (!frame) return
      ride.setFrame(frame)
      for (let j=startAnimations; j<endAnimations; j++) animated[j](0)
    }),
    walls,
    set beat(value) { ride.beat = value },
    lightPreset: index,
    surfaces,
    sun,
    spots,
    props,
    features,
    posts,
    solids,
    bounds,
    spawn,
    heightAt,
    rails,
    transitionAt: createTransitions(features),
    focusLights,
    update(dt, rider) {
      pedestrians?.update(dt, rider)
      focusLights(rider)
      for (const tick of animated) tick(dt)
    },
    dispose() {
      pedestrians?.dispose()
      props.dispose()
      for (const asset of [...geometry, ...materials, ...textures]) asset.dispose()
      sun.shadow.dispose()
      scene.clear()
    },
  }
}
