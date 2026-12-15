import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Work from the unposed metric scans. Uses the established Nova and Axel
// joint layouts, so existing shoulder, braid and ankle correction still apply.
export const baseRig = (index) => (index === 3 ? 1 : index === 4 ? 2 : index)

// The ponytail sits off-centre. A high U-shaped cut in the sweatband
// lets it swing through the cap. Angles start on the rear centre line.
const capOffset = [-0.002, 0.196, 0.001]
const capRadii = new T.Vector3(0.108, 0.121, 0.149)
function capEdge(angle) {
  const s = T.MathUtils.smoothstep(Math.abs(angle - 0.84), 0.117, 0.512)
  return 0.773 + 1.056 * s
}

export function tailorLuz(mesh) {
  const points = mesh.geometry.attributes.position
  const head = mesh.skeleton.bones.findIndex((b) => b.name === 'head')
  const center = new T.Vector3(...capOffset).applyMatrix4(mesh.skeleton.boneInverses[head].clone().invert())
  const root = new T.Vector3()
  const falloff = (a, b) => Math.exp(-((a * a) / (b * b)))
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      y = points.getY(i),
      z = points.getZ(i)
    if (y > 1.604 && z < 0.016) {
      // Set the roots under the crown in the unposed scan. Leave the hair
      // below the opening free to swing with its original skin weights.
      root.set(x, y, z).sub(center).divide(capRadii)
      const radius = root.length()
      if (radius > 0.926) {
        const bound = capEdge(Math.atan2(root.x, -root.z))
        const t = Math.acos(root.y / radius)
        const tuck = 1 - T.MathUtils.smoothstep(t - bound, -0.03, 0.18)
        root.multiplyScalar(1 - tuck * (1 - 0.926 / radius))
        root.multiply(capRadii).add(center)
        points.setXYZ(i, root.x, root.y, root.z)
      }
    } else if (y > 1.445 && y < 1.615 && z > 0.032) {
      const face = falloff(x, 0.085) * T.MathUtils.smoothstep(z, 0.032, 0.12)
      const cheek = falloff(y - 1.533, 0.019),
        jaw = falloff(y - 1.482, 0.023)
      const bridge = falloff(x + 0.005, 0.016) * falloff(y - 1.537, 0.034)
      points.setXYZ(
        i,
        x * (1 + face * (0.18 * cheek + 0.23 * jaw)),
        y,
        z + face * (0.006 * cheek + 0.005 * jaw - 0.009 * bridge),
      )
    } else if (y > 0.96 && y < 1.18 && Math.abs(x) < 0.193) {
      // Tailor the waist into the top of the cargo trousers.
      const weight = falloff(y - 1.093, 0.057)
      points.setXYZ(i, x * (1 + 0.103 * weight), y, z + (z - 0.06) * 0.175 * weight)
    }
  }
  points.needsUpdate = true
}

// High visibility tape is anchored to garment space and filtered at distance.
// Preserve the underlying cloth's normals, wear, and light response.
export const workwear = /* glsl */ `
  float tape=0.;
  if (persona==3) {
    float torso=(1.-smoothstep(1.399,1.405,y))*(1.-smoothstep(.203,.22,x));
    float pony = smoothstep(.1,.113,-z)*smoothstep(1.255,1.288,y);
    float sleeves=smoothstep(.18,.219,x)*(1.-smoothstep(.305,.325,x))*
      smoothstep(-.012,.006,y-.84*x-1.128);
    float trousers=(1.-smoothstep(1.022,1.03,y))*(1.-smoothstep(.4,.43,x));
    float suit=max(max(torso,sleeves),trousers)*(1.-shoe)*(1.-pony);
    float value=dot(base,vec3(.3,.54,.16));
    vec3 canvas=vec3(.012,.074,.092)*(.58+.79*sqrt(value)+.22*ridge);
    canvas+=vec3(.009,.021,.023)*max(0.,ridge);
    float yoke=y-1.338-.23*x;
    float guard=1.-smoothstep(.084,.094,abs(y-.516));
    canvas*=1.-.6*guard;
    float panel=max(abs(y-.625)-.089,abs(z-.024)-.081);
    float pouch=smoothstep(.22,.243,x)*(1.-smoothstep(-.001,.002+.4*fwidth(panel),panel));
    float orangeBlock=max(smoothstep(-.004,.004,yoke),pouch);
    canvas=mix(canvas,vec3(1.,.154,.019)*(.78+.23*ridge),orangeBlock);
    canvas*=1.-pouch*.56*(1.-smoothstep(.003,.005+.45*fwidth(panel),abs(panel+.007)));
    float insignia=smoothstep(.31,.53,base.g/max(.06,base.r))*smoothstep(1.248,1.277,y)*
        (1.-smoothstep(1.384,1.397,y))*smoothstep(.058,.084,z)*(1.-smoothstep(.057,.069,x));
    canvas=mix(canvas,vec3(.77,.87,.84)*(.63+.4*value),insignia);
    float waist=1.-smoothstep(.027,.035,abs(y-1.012));
    canvas*=1.-waist*.72;
    float chevron=y-.31-.51*abs(z+.044);
    float tapeDist=min(abs(chevron), abs(chevron-.067)+.005);
    tapeDist=min(tapeDist,abs(y-1.182));
    tapeDist=min(tapeDist,max(abs(x-.103-.018*(y-1.2))*1.2,1.199-y));
    tapeDist=min(tapeDist,abs(y-.84*x-1.166)+(1.-sleeves));
    float filterWidth=max(.001,fwidth(tapeDist)*.65);
    tape=suit*(1.-smoothstep(.014,.014+filterWidth,tapeDist));
    float highVis=1.-smoothstep(.029,.029+filterWidth,tapeDist);
    canvas=mix(canvas,vec3(.97,.186,.013)*(.8+.22*ridge),highVis);
    canvas=mix(canvas,vec3(.68,.78,.72)*(.73+.24*ridge),tape);
    // Stitched zipper and overlocked breast pockets.
    float seamLine=(1.-smoothstep(.003,.005+fwidth(x),x))*smoothstep(1.01,1.04,y)*smoothstep(.08,.11,z);
    float pocket=max(abs(x-.066)-.036,abs(y-1.286)-.035);
    float stitches=1.-smoothstep(.001,.002+fwidth(pocket),abs(pocket));
    canvas+=vec3(.27,.25,.21)*(seamLine+.68*stitches*smoothstep(.07,.10,z));
    base=mix(base,canvas,suit);
    skin*=1.-suit;
    fabric=max(fabric,suit);
    base=mix(base,vec3(.049,.032,.023)+.095*base+.06*max(ridge,0.),shoe);
    base=mix(base,base*vec3(1.19,1.30,1.27),skin);
    base=mix(base,base*vec3(1.46,.6,.43),hair);
    base=mix(base,vec3(.031,.016,.015)+base*.36,pony);
    fabric*=1.-pony;
    hair=max(hair,pony);
    // Sun freckles across the cheeks and a warmer lower lip.
    base*=1.-.44*skin*cheek*smoothstep(.35,.65,pigmentNoise.a);
    base*=1.+lips*vec3(.21,-.15,-.06);
  }
`
export const spectralLight = /* glsl */ `
  if(persona==3) outgoingLight+=tape*vec3(.24,.26,.19)*(.46+.54*pow(saturate(dot(normal,geometryViewDir)),4.));
  if(persona==4){
    float grey=dot(outgoingLight,vec3(.27,.55,.18));
    float silver=sqrt(max(grey,0.));
    // Cyan highlights, violet half-tones and a thin opalescent edge. Use
    // the viewing angle so the colour travels naturally over the cloth.
    float glancing=1.-saturate(dot(normal,geometryViewDir));
    float rim=glancing*glancing;
    float exposure=smoothstep(.06,.92,silver);
    vec3 halide=mix(vec3(.019,.022,.105),vec3(.45,.93,1.),exposure);
    float split=smoothstep(.21,.7,glancing);
    vec3 emulsion=mix(vec3(.10,.025,.32),vec3(.50,.095,.36),split);
    halide+=emulsion*(1.-exposure)*(.58+split);
    outgoingLight=halide+rim*vec3(.12,1.08,1.26)+vec3(.01,.045,.079);
    outgoingLight+=vec3(.18,.67,.91)*cornea;
    diffuseColor.a*=.79+.20*rim;
  }
`

// Group small hard-surface details per rigid attachment, independent of the
// skeleton's mesh. Offsets are measured from bind-pose head / pelvis pivots.
function hardware(parent, label, tint, metalness, build) {
  const parts = []
  function place(g, x, y, z, rx = 0, ry = 0, rz = 0) {
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z)
    g.deleteAttribute('uv')
    parts.push(g.index ? g.toNonIndexed() : g)
  }
  build(place)
  const result = new T.Mesh(
    mergeGeometries(parts),
    new T.MeshStandardMaterial({
      color: tint,
      metalness,
      roughness: metalness ? 0.31 : 0.74,
    }),
  )
  result.name = label
  result.castShadow = result.receiveShadow = true
  parent.add(result)
  for (const g of parts) g.dispose()
  return result
}
export function shiftGear(bones) {
  const head = bones.head
  const frame = (x, y, z) => new T.BoxGeometry(x, y, z)
  const oval = (x, y, z) => new T.SphereGeometry(1, 12, 6).scale(x, y, z)
  const ring = (r, tube) => new T.TorusGeometry(r, tube, 6, 30)
  // Curve the inner edge around the brow. Retain the full overhang in front.
  function bill(width, thickness) {
    const g = new T.SphereGeometry(1, 32, 8).scale(width, thickness, 0.078)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      if (p.getZ(i) >= 0) continue
      const u = p.getX(i) / width
      p.setZ(i, p.getZ(i) * (0.105 + 0.9 * u * u))
    }
    g.computeVertexNormals()
    return g
  }
  // Curve the bound edge up over the ponytail. Its root is left of centre,
  // so the raised section belongs between the back two side seams.
  const cuts = 72,
    layers = 12
  function panel(angle, f) {
    const t = f * capEdge(angle)
    return new T.Vector3(Math.sin(angle) * Math.sin(t), Math.cos(t), -Math.cos(angle) * Math.sin(t)).multiply(
      capRadii,
    )
  }
  const edge = Array.from({ length: cuts }, (_, i) => panel(Math.PI - (2 * Math.PI * i) / cuts, 1))
  hardware(head, 'Luz • work cap', 0x124650, 0, (put) => {
    // Each gore ends at the binding. Keep the same smooth ellipsoid normals
    // around the curved opening without averaging the edges of the cut.
    const crown = new T.SphereGeometry(1, cuts, layers, 0, Math.PI * 2, 0, capEdge(Math.PI))
    const { position, normal } = crown.attributes
    const n = new T.Vector3()
    for (let i = 0; i < position.count; i++) {
      const a = Math.PI - (2 * Math.PI * (i % (cuts + 1))) / cuts
      const p = panel(a, Math.floor(i / (cuts + 1)) / layers)
      position.setXYZ(i, p.x, p.y, p.z)
      n.copy(p).divide(capRadii).divide(capRadii).normalize()
      normal.setXYZ(i, n.x, n.y, n.z)
    }
    put(crown, ...capOffset)
    put(bill(0.101, 0.0065), -0.005, 0.165, 0.147, 0.115)
    put(oval(0.008, 0.004, 0.008), -0.002, 0.317, 0.006)
  })
  hardware(head, 'Reflective brim', 0xff7422, 0, (put) => {
    const band = new T.CatmullRomCurve3(edge, true)
    put(new T.TubeGeometry(band, 96, 0.0038, 5, true), ...capOffset)
    put(bill(0.099, 0.003), -0.005, 0.161, 0.149, 0.115)
    put(frame(0.009, 0.033, 0.004), -0.015, 0.208, 0.1495, -0.106, 0, -0.34)
    put(frame(0.009, 0.033, 0.004), 0.001, 0.208, 0.1495, -0.106, 0, -0.34)
  })
  hardware(head, 'Rims', 0x202425, 0.22, (put) => {
    // Face the inside of the cut with dark fabric down to the scalp.
    const lining = new T.PlaneGeometry(1, 1, cuts, 1)
    const p = lining.attributes.position
    for (let j = 0; j <= cuts; j++) {
      const v = edge[j % cuts]
      p.setXYZ(j, v.x, v.y, v.z)
      p.setXYZ(j + cuts + 1, 0.72 * v.x, 0.72 * v.y, 0.72 * v.z)
    }
    lining.computeVertexNormals()
    put(lining, ...capOffset)
    // Six-panel construction follows the crown ellipsoid.
    for (let j = 0; j < 6; j++) {
      const angle = ((j - 2.5) * Math.PI) / 3
      const seam = Array.from({ length: 13 }, (_, i) => panel(angle, i / 12))
      put(new T.TubeGeometry(new T.CatmullRomCurve3(seam), 12, 0.0013, 4), ...capOffset)
    }
    // Fit the rims to Luz's eye centres. Tuck the outer edges toward the
    // temples, with a little extra clearance over the brow at the top.
    for (const s of [-1, 1]) {
      const x = -0.006 + s * 0.034
      const rim = ring(0.0188, 0.00185).scale(1.31, 1, 1)
      const p = rim.attributes.position
      for (let i = 0; i < p.count; i++) {
        const d = p.getX(i) + s * 0.034
        p.setZ(i, p.getZ(i) - d * d * 4.9 + p.getY(i) * 0.22)
      }
      rim.computeVertexNormals()
      put(rim, x, 0.114, 0.1325)
      // The bridge of the scanned nose slopes slightly toward her right.
      put(oval(0.0024, 0.006, 0.006), -0.006 + s * 0.01, 0.11, s < 0 ? 0.1278 : 0.126)
      const arm = new T.CatmullRomCurve3([
        new T.Vector3(x + s * 0.024, 0.117, 0.1165),
        new T.Vector3(x + s * 0.035, 0.117, 0.111),
        new T.Vector3(x + s * 0.049, 0.132, 0.051),
        new T.Vector3(x + s * 0.05, 0.135, 0.024),
        new T.Vector3(x + s * 0.042, 0.114, -0.002),
      ])
      put(new T.TubeGeometry(arm, 12, 0.002, 6), 0, 0, 0)
    }
    put(frame(0.02, 0.003, 0.004), -0.006, 0.117, 0.1325)
  })
  const fob = new T.Group()
  bones.pelvis.add(fob)
  fob.position.set(0.179, 0.114, 0.063)
  hardware(fob, 'Split ring', 0xc2c6c5, 0.56, (put) => {
    put(ring(0.024, 0.003), 0, -0.019, 0, 0, 0.91)
    for (const [j, a] of [-0.43, 0.24, 0.65].entries()) {
      const y = -0.05 - 0.005 * j
      put(ring(0.013, 0.0036), 0, y, 0, 0, a)
      put(frame(0.008, 0.054, 0.004), 0.031 * Math.sin(a), y - 0.031 * Math.cos(a), 0, 0, 0, a)
      for (const t of [0.047, 0.055])
        put(frame(0.014, 0.006, 0.005), t * Math.sin(a) - 0.004, y - t * Math.cos(a), 0, 0, 0, a)
    }
  })
  hardware(fob, 'Locker tag', 0xff6518, 0, (put) =>
    put(frame(0.022, 0.058, 0.008), 0.006, -0.062, 0.011, 0, 0.64, 0.12),
  )
  return (clock, push, turn, jump) => {
    fob.rotation.x = 0.22 * Math.sin(8 * clock) - 0.66 * jump + 0.39 * push
    fob.rotation.z = 0.64 + 0.16 * Math.sin(6 * clock) + 0.21 * turn
  }
}

// A single dynamic ribbon travels behind each truck. During the special,
// three frozen exposures share the skin geometry but keep independent bones.
export function silverTrail(root, axis, model) {
  const mesh = model.scene.getObjectByProperty('isSkinnedMesh', true)
  // Depth-only pass prevents the back of the hood and fingers showing
  // through the face without losing transparency to the park behind it.
  const surface = new T.SkinnedMesh(
    mesh.geometry,
    new T.MeshBasicMaterial({
      colorWrite: false,
      transparent: true,
    }),
  )
  surface.bind(mesh.skeleton, mesh.bindMatrix)
  surface.name = 'Silver Ghost • surface depth'
  surface.frustumCulled = false
  surface.renderOrder = 1
  mesh.renderOrder = 2
  mesh.add(surface)
  const size = 18
  const ribbon = new T.BufferGeometry()
  const p = new T.BufferAttribute(new Float32Array(size * 12), 3)
  const colors = [],
    indices = []
  for (let i = 0; i < size; i++) {
    const life = (1 - i / size) ** 2
    for (let edge = 0; edge < 2; edge++) {
      const k = i * 4 + edge * 2
      colors.push(0.36, 0.9, 1, life, 0.56, 0.66, 1, 0.44 * life)
      if (i > 0) indices.push(k - 4, k - 3, k, k - 3, k + 1, k)
    }
  }
  ribbon.setAttribute('position', p.setUsage(T.DynamicDrawUsage))
  ribbon.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
  ribbon.setIndex(indices)
  const streak = new T.Mesh(
    ribbon,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      forceSinglePass: true,
    }),
  )
  root.add(streak)
  streak.renderOrder = 3
  streak.frustumCulled = false
  streak.name = 'Silver Ghost • wheel trails'
  const matrix = new T.Matrix4(),
    inverse = new T.Matrix4()
  const v = new T.Vector3(),
    last = new T.Vector3()
  const path = Array.from({ length: size * 4 }, () => new T.Vector3())
  let count = 0,
    elapsed = 0,
    next = 0
  function exposure(color) {
    const figure = new T.SkinnedMesh(
      mesh.geometry,
      new T.MeshBasicMaterial({
        color,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    const bones = mesh.skeleton.bones.map(() => new T.Bone())
    figure.bind(new T.Skeleton(bones, mesh.skeleton.boneInverses), mesh.bindMatrix)
    figure.name = 'Frozen negative'
    figure.renderOrder = 3
    figure.frustumCulled = figure.visible = false
    figure.matrixAutoUpdate = false
    root.add(figure)
    return { figure, age: 1 }
  }
  // These share the depth pass's skinned shader program but need independent
  // opacity, colour and bone textures. Allocate the latter with the first draw.
  // The skater's root traversal disposes their skeletons and materials together.
  const traces = [0x8edfff, 0xbb9aff, 0xffecc9].map(exposure)
  surface.onBeforeRender = (renderer) => {
    for (const { figure } of traces) {
      if (!figure.skeleton.boneTexture) figure.skeleton.computeBoneTexture()
      renderer.initTexture(figure.skeleton.boneTexture)
    }
    delete surface.onBeforeRender
  }
  // Each exposure is immutable. Pocket Filmer frames can share one pose
  // while retaining their own fade and up to 864 bytes of wheel history.
  function capture() {
    return {
      root: root.matrix.clone(),
      points: p.array.slice(0, 12 * count),
      opacity: streak.material.opacity,
      images: traces.map(({ age, image }) => age < .59 ? { age, image } : null),
    }
  }
  function drawExposure(sample, frame) {
    const { figure } = sample
    figure.visible = !!frame && frame.age < .59
    if (!figure.visible) return
    const { image, age } = frame
    if (sample.drawn !== image) {
      image.bones.forEach((matrix, i) => figure.skeleton.bones[i].matrixWorld.copy(matrix))
      sample.drawn = image
    }
    figure.material.opacity = .24 * (1 - age / .59)
    figure.matrix.multiplyMatrices(inverse, image.world)
    figure.matrixWorldNeedsUpdate = true
  }
  function drawRibbon(n) {
    p.needsUpdate = true
    streak.visible = n > 1
    ribbon.setDrawRange(0, 12 * Math.max(0, n - 1))
  }
  function update(dt, progress, special, frame) {
    root.updateMatrix()
    inverse.copy(root.matrix).invert()
    if (frame) {
      // Render a scrubbed frame without advancing any of the live history.
      p.array.set(frame.points)
      // A doubles partner can be between recorded poses. Only the four
      // truck anchors move with that interpolated root, never its history.
      if (!root.matrix.equals(frame.root)) {
        matrix.multiplyMatrices(inverse, frame.root)
        for (let i = 4; i < frame.points.length / 3; i++) {
          v.fromBufferAttribute(p, i).applyMatrix4(matrix)
          p.setXYZ(i, v.x, v.y, v.z)
        }
      }
      streak.material.opacity = frame.opacity
      drawRibbon(frame.points.length / 12)
      traces.forEach((sample, i) => drawExposure(sample, frame.images[i]))
      return
    }
    const travel = root.position.distanceToSquared(last)
    const reset = dt > 0.18 || travel > 8 || (!dt && travel > 1e-6)
    if (dt) streak.material.opacity = T.MathUtils.smoothstep(Math.sqrt(travel) / dt, 0.03, 1.5)
    last.copy(root.position)
    if (reset) count = elapsed = 0
    elapsed += dt
    if (elapsed >= 1 / 60 || !count) {
      elapsed %= 1 / 60
      count = Math.min(size, count + 1)
      for (let i = 4 * count - 1; i >= 4; i--) path[i].copy(path[i - 4])
    }
    // Keep the live attachment on the truck between 60 Hz history samples.
    axis.parent.updateMatrix()
    axis.updateMatrix()
    matrix.multiplyMatrices(root.matrix, axis.parent.matrix).multiply(axis.matrix)
    for (let i = 0; i < 4; i++)
      path[i].set(i < 2 ? 0.103 : -0.103, -0.037 + (i % 2) * 0.018, 0.283).applyMatrix4(matrix)
    for (let i = 0; i < count * 4; i++) {
      v.copy(path[i]).applyMatrix4(inverse)
      p.setXYZ(i, v.x, v.y, v.z)
    }
    drawRibbon(count)
    if (!special || reset) next = 0
    if (!reset && special && progress >= 0.12 + next * 0.26 && next < 3) {
      const sample = traces[next]
      mesh.updateWorldMatrix(true, false)
      sample.age = 0
      sample.image = {
        world: mesh.matrixWorld.clone(),
        bones: mesh.skeleton.bones.map(bone => {
          bone.updateWorldMatrix(true, false)
          return bone.matrixWorld.clone()
        }),
      }
      next++
    }
    for (const sample of traces) {
      sample.age = reset ? 1 : sample.age + dt
      drawExposure(sample, sample)
    }
  }
  function layer(base) {
    surface.renderOrder = base + 1
    mesh.renderOrder = base + 2
    streak.renderOrder = base + 3
    for (const { figure } of traces) figure.renderOrder = base + 3
  }
  return { capture, update, layer }
}
