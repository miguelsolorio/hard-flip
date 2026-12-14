import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Work from the unposed metric scans. Uses the established Nova and Axel
// joint layouts, so existing shoulder, braid and ankle correction still apply.
export const baseRig = (index) => (index === 3 ? 1 : index === 4 ? 2 : index)

export function tailorLuz(mesh) {
  const points = mesh.geometry.attributes.position
  const falloff = (a, b) => Math.exp(-((a * a) / (b * b)))
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      y = points.getY(i),
      z = points.getZ(i)
    if (y > 1.445 && y < 1.615 && z > 0.032) {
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
    float waist=1.-smoothstep(.027,.035,abs(y-1.012));
    canvas*=1.-waist*.72;
    float tapeDist=min(abs(y-.327), abs(y-.406)+.01);
    tapeDist=min(tapeDist,abs(y-1.182));
    tapeDist=min(tapeDist,abs(x-.103-.018*(y-1.2))*1.2+.36*max(1.203-y,0.));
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
    vec3 halide=mix(vec3(.018,.049,.111),vec3(.64,.89,1.),smoothstep(.04,.96,silver));
    float rim=pow(1.-saturate(dot(normal,geometryViewDir)),1.72);
    outgoingLight=halide+rim*vec3(.26,.71,.81)+vec3(.07,.12,.21);
    outgoingLight+=vec3(.25,.45,.58)*cornea;
    diffuseColor.a*=.69+.29*rim;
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
  const oval = (x, y, z) => new T.SphereGeometry(1, 32, 16).scale(x, y, z)
  const ring = (r, tube) => new T.TorusGeometry(r, tube, 6, 30)
  hardware(head, 'Luz • work cap', 0x124650, 0, (put) => {
    put(oval(0.103, 0.109, 0.149), -0.002, 0.196, 0.001)
    put(oval(0.101, 0.0065, 0.078), -0.005, 0.165, 0.147, 0.115)
    put(oval(0.008, 0.004, 0.008), -0.002, 0.305, 0.006)
  })
  hardware(head, 'Reflective brim', 0xff7422, 0, (put) => {
    put(ring(0.094, 0.004).scale(1.052, 1.48, 1), -0.002, 0.169, 0.006, Math.PI / 2)
    put(oval(0.099, 0.003, 0.078), -0.005, 0.161, 0.149, 0.115)
    put(frame(0.009, 0.033, 0.004), -0.015, 0.208, 0.147, -0.18, 0, -0.34)
    put(frame(0.009, 0.033, 0.004), 0.001, 0.208, 0.147, -0.18, 0, -0.34)
  })
  hardware(head, 'Rims', 0x202425, 0.22, (put) => {
    for (const s of [-1, 1]) {
      put(ring(0.0238, 0.0021).scale(1.24, 1, 1), -0.006 + s * 0.037, 0.116, 0.136, 0, s * 0.23)
      put(frame(0.004, 0.004, 0.107), -0.006 + s * 0.077, 0.12, 0.077, 0, -s * 0.22)
    }
    put(frame(0.018, 0.003, 0.004), -0.006, 0.12, 0.143)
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
  streak.frustumCulled = false
  streak.name = 'Silver Ghost • wheel trails'
  const traces = []
  const matrix = new T.Matrix4(),
    inverse = new T.Matrix4()
  const v = new T.Vector3(),
    last = new T.Vector3()
  const path = Array.from({ length: size * 4 }, () => new T.Vector3())
  let count = 0,
    elapsed = 0,
    next = 0
  function exposure() {
    const figure = new T.SkinnedMesh(
      mesh.geometry,
      new T.MeshBasicMaterial({
        color: 0x8edfff,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    const bones = mesh.skeleton.bones.map(() => new T.Bone())
    figure.bind(new T.Skeleton(bones, mesh.skeleton.boneInverses), mesh.bindMatrix)
    figure.name = 'Frozen negative'
    figure.frustumCulled = figure.visible = false
    figure.matrixAutoUpdate = false
    root.add(figure)
    return { figure, world: new T.Matrix4(), age: 1 }
  }
  return (dt, progress, special) => {
    const reset = !dt || dt > 0.18 || root.position.distanceToSquared(last) > 8
    last.copy(root.position)
    root.updateMatrix()
    inverse.copy(root.matrix).invert()
    if (reset) count = 0
    elapsed += dt
    if (elapsed >= 1 / 60 || !count) {
      elapsed %= 1 / 60
      count = Math.min(size, count + 1)
      for (let i = 4 * count - 1; i >= 4; i--) path[i].copy(path[i - 4])
      axis.parent.updateMatrix()
      axis.updateMatrix()
      matrix.multiplyMatrices(root.matrix, axis.parent.matrix).multiply(axis.matrix)
      for (let i = 0; i < 4; i++)
        path[i].set(i < 2 ? 0.103 : -0.103, -0.037 + (i % 2) * 0.018, 0.283).applyMatrix4(matrix)
    }
    for (let i = 0; i < count * 4; i++) {
      v.copy(path[i]).applyMatrix4(inverse)
      p.setXYZ(i, v.x, v.y, v.z)
    }
    p.needsUpdate = true
    streak.visible = count > 1
    ribbon.setDrawRange(0, 12 * Math.max(0, count - 1))
    if (!special || reset) next = 0
    if (special && progress >= 0.12 + next * 0.26 && next < 3) {
      const sample = (traces[next] ??= exposure())
      mesh.updateWorldMatrix(true, false)
      sample.world.copy(mesh.matrixWorld)
      sample.age = 0
      for (const [i, bone] of mesh.skeleton.bones.entries()) {
        bone.updateWorldMatrix(true, false)
        sample.figure.skeleton.bones[i].matrixWorld.copy(bone.matrixWorld)
      }
      next++
    }
    for (const sample of traces) {
      const { figure } = sample
      sample.age = reset ? 1 : sample.age + dt
      figure.visible = sample.age < 0.59
      if (!figure.visible) continue
      figure.material.opacity = 0.24 * (1 - sample.age / 0.59)
      figure.matrix.multiplyMatrices(inverse, sample.world)
      figure.matrixWorldNeedsUpdate = true
    }
  }
}
