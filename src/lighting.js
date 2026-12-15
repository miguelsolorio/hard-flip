import { underwaterAtlas, underWater } from './reefLight.js'
import { locations } from './locations.js'
import * as T from 'three'

const maps = {
  front: ['/horizon0.webp', '/horizon1.webp', '/horizon2.webp'],
  wood: '/wood.webp',
  timber: '/timber.webp',
  back: '/rear.webp',
  palms: '/palms.webp',
  paint: '/paint.webp',
  fauna: '/fauna.webp',
  grit: '/grit.webp',
  concrete: '/slab-diff.webp',
  normal: '/slab-nor_gl.webp',
  rough: '/slab-rough.webp',
}
const images = new Map()
export async function loadMaps(location) {
  const index = locations[location].light
  const assets = {}
  // Signs and embroidered prints bake text into bitmaps on first load.
  // Wait for the bundled typefaces even on a cold, direct feature link.
  const lettering = document.fonts.load('76px Anton')
  await Promise.all(
    Object.entries(maps).map(async ([name, paths]) => {
      if ((location===11 || location===13) && (name==='front' || name==='back')) return
      if (index !== 0 && name === 'palms') return
      if (location >= 3 && name === 'fauna') return
      if (index !== 1 && (name === 'timber' || name === 'wood')) return
      const path = Array.isArray(paths) ? paths[index] : paths
      if (!images.has(path)) {
        const image = new Image()
        image.src = path.startsWith('/') ? import.meta.env.BASE_URL + path.slice(1) : path
        images.set(path, image)
      }
      const image = images.get(path)
      await image.decode()
      const texture = new T.Texture(image)
      if (!['timber', 'normal', 'rough', 'grit'].includes(name)) texture.colorSpace = T.SRGBColorSpace
      texture.wrapS = texture.wrapT = T.RepeatWrapping
      texture.anisotropy = name === 'concrete' ? 8 : 4
      texture.needsUpdate = true
      assets[name] = texture
    }),
  )
  await lettering
  return assets
}

// Tileable multi-scale density field for high cloud. Bake it once so every sky
// fragment only has to read a couple of filtered samples each frame.
function cloudNoise(canvas) {
  const noise = canvas(512, 512, (g, w, h) => {
    const layer = document.createElement('canvas')
    const c = layer.getContext('2d')
    let seed = 193
    for (let n = 8; n <= 512; n *= 2) {
      // Duplicate the border texels for bilinear interpolation across tile edges.
      layer.width = layer.height = n + 2
      const pixels = c.createImageData(n + 2, n + 2)
      const grid = new Uint8Array(n * n)
      for (let i = 0; i < grid.length; i++) {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
        grid[i] = seed >>> 24
      }
      for (let y = 0, k = 0; y < n + 2; y++) {
        for (let x = 0; x < n + 2; x++, k += 4) {
          pixels.data[k] = grid[((y + n - 1) % n) * n + ((x + n - 1) % n)]
          pixels.data[k + 3] = 255
        }
      }
      c.putImageData(pixels, 0, 0)
      g.globalAlpha = n === 8 ? 1 : 0.39 * (16 / n) ** 0.55
      g.drawImage(layer, -w / n, -h / n, w + (2 * w) / n, h + (2 * h) / n)
    }
  }, true)
  noise.colorSpace = T.NoColorSpace
  return noise
}

export function lightPark({ scene, index, location, canvas, register, assets, style, animated }) {
  const night = index === 2
  // The second direction points through the sun already in the river panorama.
  const lightVector = new T.Vector3(
    ...[
      [-66, 40, -4],
      [-38, 9.4, -74],
      [38, 48, -54],
    ][index],
  )
  // High windows throw warm light down the loading aisles. Give the street
  // enough elevation for sunlight to clear the tenement blocks.
  if (location === 4) lightVector.set(-22, 63, -34)
  if (location === 5) lightVector.set(-38, 42, -60)
  const seconds = { value: 0 }
  animated.push((dt) => (seconds.value += dt))
  // Place each photo on the sphere at its own measured horizon and angular scale.
  const atlas = canvas(4096, 2048, location === 11 ? underwaterAtlas : (g, w, h) => {
    if (location === 13) {
      const wall = g.createLinearGradient(0,0,0,h)
      for (const [p,color] of [[0,'#02051a'],[.38,'#14132e'],[.5,'#381551'],[.58,'#071132'],[1,'#060814']])
        wall.addColorStop(p,color)
      g.fillStyle=wall
      g.fillRect(0,0,w,h)
      return
    }
    const skyGradient = g.createLinearGradient(0, 0, 0, h / 2)
    skyGradient.addColorStop(0, ['#0e4a90', '#283c6a', '#010517'][index])
    skyGradient.addColorStop(0.58, ['#2377c5', '#627dad', '#041647'][index])
    skyGradient.addColorStop(1, ['#e7e3d6', '#f9b898', '#162c64'][index])
    g.fillStyle = skyGradient
    g.fillRect(0, 0, w, h / 2)
    g.fillStyle = ['#baaf94', '#614030', '#202032'][index]
    g.fillRect(0, h / 2, w, h / 2)
    function project(image, start, rows, left, height, horizon) {
      const layer = document.createElement('canvas')
      layer.width = 2240
      layer.height = height
      const c = layer.getContext('2d')
      // Avoid slicing through nearby facades where the front and rear horizons overlap.
      const margin = index === 1 ? (left === 0 ? 0.095 : 0.131) : 0
      c.drawImage(
        image,
        image.width * margin,
        start,
        image.width * (1 - 2 * margin),
        rows,
        0,
        0,
        layer.width,
        height,
      )
      if (left && night) {
        // Match the rear skyline's sky exposure to the blue-hour front plate.
        const blue = c.createLinearGradient(0, 0, 0, height * horizon)
        blue.addColorStop(0, '#030e39c8')
        blue.addColorStop(0.43, '#030e3988')
        blue.addColorStop(0.76, '#030e3900')
        c.fillStyle = blue
        c.fillRect(0, 0, layer.width, height)
      }
      c.globalCompositeOperation = 'destination-in'
      const fade = c.createLinearGradient(0, 0, 0, height)
      fade.addColorStop(0, '#fff0')
      fade.addColorStop(0.18, '#fff')
      fade.addColorStop(0.94, '#fff')
      fade.addColorStop(1, '#fff0')
      c.fillStyle = fade
      c.fillRect(0, 0, layer.width, height)
      // Broad feathering in the sky, a short crossfade between buildings near
      // the horizon. The rear edges also need feathering above the front photo.
      const overlap = layer.width - w / 2
      const mask = document.createElement('canvas')
      mask.width = overlap
      mask.height = height
      const m = mask.getContext('2d')
      const pixels = m.createImageData(overlap, height)
      const seams = [
        [96, 146],
        [61, 138],
        [68, 106],
      ][index]
      for (const [side, seam] of seams.entries()) {
        const shoreline = !left && !side && index === 0
        const skyline = index === 1 && !side ? 60 : 144
        for (let y = 0, k = 3; y < height; y++) {
          const altitude = height * horizon - y
          const air = T.MathUtils.smoothstep(altitude, skyline, 220)
          let spread = left ? 16 : 12 + 68 * air
          let center = left ? 16 : T.MathUtils.lerp(seam, 88, air)
          if (shoreline) {
            // Follow the receding waterline below the horizon.
            const sea = T.MathUtils.smoothstep(altitude, -8, 21)
            spread = T.MathUtils.lerp(24, 76, sea)
            center = T.MathUtils.lerp(T.MathUtils.clamp(36 - 1.95 * altitude, 36, 158), 88, sea)
          }
          for (let x = 0; x < overlap; x++, k += 4) {
            pixels.data[k] = 255 * T.MathUtils.smoothstep(x, center - spread, center + spread)
          }
        }
        m.putImageData(pixels, 0, 0)
        c.save()
        if (side) c.setTransform(-1, 0, 0, 1, layer.width, 0)
        c.beginPath()
        c.rect(0, 0, overlap, height)
        c.clip()
        c.drawImage(mask, 0, 0)
        c.restore()
      }
      for (const dx of [0, -w, w]) g.drawImage(layer, left + dx - overlap / 2, h / 2 - height * horizon)
    }
    project(
      assets.back.image,
      [2, 354, 691][index],
      [346, 331, 330][index],
      2048,
      [475, 540, 565][index],
      [0.833, 0.68, 0.76][index],
    )
    project(
      assets.front.image,
      0,
      assets.front.image.height,
      0,
      [675, 630, 570][index],
      [0.66, 0.692, 0.639][index],
    )
  })
  atlas.wrapS = T.RepeatWrapping
  atlas.generateMipmaps = false
  atlas.minFilter = T.LinearFilter
  const env = canvas(1024, 512, (g) => g.drawImage(atlas.image, 0, 0, 1024, 512))
  env.mapping = T.EquirectangularReflectionMapping
  scene.environment = env
  scene.environmentIntensity = [0.5, 0.48, 0.67][index]
  const yaw = [0.484, 0.39, 0.41][index]
  scene.environmentRotation.y = (yaw - 0.5) * Math.PI
  scene.fog = new T.FogExp2([0xc1d3db, 0xc28d80, 0x242d5b][index], [0.0039, 0.00355, 0.00435][index])
  const skyMat = register(
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      defines: { PARK: index },
      uniforms: {
        panorama: { value: atlas },
        turn: { value: yaw * 0.5 },
        seconds,
        noiseField: { value: cloudNoise(canvas) },
        lightDir: { value: lightVector.clone().normalize() },
        cloudColor: { value: new T.Color([0xfffbef, 0xffb597, 0x46568f][index]) },
        haze: { value: scene.fog.color },
        distanceScale: { value: [0.00074, 0.00019, 0.00034][index] },
      },
      vertexShader: `varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;
      }`,
      fragmentShader: `varying vec3 ray;
      uniform sampler2D panorama;
      uniform sampler2D noiseField;
      uniform float turn,distanceScale,seconds;
      uniform vec3 lightDir,cloudColor,haze;
      void main(){
        ${location === 11 ? underWater : location === 13 ? `
        vec3 d = normalize(ray);
        gl_FragColor=vec4(textureLod(panorama,vec2(.5,.5+asin(clamp(d.y,-1.,1.))/3.14159265),0.).rgb,1.);
        #include <colorspace_fragment>
        ` : `
        // Intersect a fixed distant sphere so verticals stay rigid as we move.
        vec3 viewDir = normalize(ray);
        vec3 eye = cameraPosition * distanceScale;
        float along = dot(eye,viewDir);
        vec3 d = eye + viewDir*(sqrt(1.-dot(eye,eye)+along*along)-along);
        d = normalize(mix(d,viewDir,smoothstep(.29,.78,viewDir.y)));
        vec2 uv = vec2(turn+atan(d.x,-d.z)/6.2831853,.5+asin(d.y)/3.14159265);
        vec3 col = textureLod(panorama,uv,0.).rgb;
        #if PARK == 0
          // Only keep the high cloud layer over the physical pier and shops.
          // A hazy ridge runs inland, leaving an open horizon to the west.
          float coast = smoothstep(-.16,.62,d.x-.35*d.z);
          vec2 bearing = d.xz/max(.01,length(d.xz));
          float hills = textureLod(noiseField,bearing*.38,2.5).r;
          float crags = textureLod(noiseField,bearing*1.6,1.5).r;
          float ridge = coast*(.022 + .163*hills + .022*crags);
          float rear = smoothstep(-.48,.24,d.z);
          float cloudY = max(uv.y, .579+.08*rear+.231*d.y);
          vec3 high = textureLod(panorama,vec2(uv.x,cloudY),0.).rgb;
          vec3 air = mix(vec3(.78,.87,.94), high, smoothstep(-.06,.235,d.y));
          float rock = texture2D(noiseField, bearing*.94+vec2(d.y*.7,d.y*1.3)).r;
          vec3 mountain = mix(vec3(.057,.12,.23),vec3(.31,.448,.55),rock);
          air = mix(air,mountain,coast*(1.-smoothstep(ridge-.003,ridge+.003,d.y)));
          col = mix(air,mountain*.59,coast*.71*(1.-smoothstep(.62*ridge,.62*ridge+.004,d.y)));
        #endif
        // Ease the lower edge of the panorama into the air over the 3D blocks.
        float horizon = 1.-smoothstep(-.02,.22,d.y);
        col = mix(col,haze,.36*horizon+.64*(1.-smoothstep(-.06,.025,d.y)));

        // Project across a high, curved layer, avoiding a pinch at the zenith.
        vec2 p = viewDir.xz / (.27 + max(viewDir.y,0.));
        vec2 wind = seconds * vec2(.00097, .00035);
        vec2 drift = p * vec2(.24, .54) + wind;
        float shape = texture2D(noiseField,drift).r;
        float detail = texture2D(noiseField,drift*2.7 + shape*.15 - wind*.36).r;
        float cirrus = smoothstep(.43,.84,shape*.64 + detail*.36);
        float veil = smoothstep(.32,.72,viewDir.y) * cirrus;
        col = mix(col, cloudColor, veil*.36);

        #if PARK == 0
          // Marine haze and forward scattering around the sun over the water.
          float r = distance(viewDir,lightDir);
          vec3 warmth = vec3(1.,.84,.61);
          col += warmth*(.29*exp(-r*2.3) + .78*exp(-r*16.) + .85*exp(-r*60.));
          col = mix(col,vec3(1.0,.998,.956),1.-smoothstep(.012,.016,r));
          // Continue the sea beyond the far clip plane, including on high jumps.
          float horizonWidth = max(.00055, fwidth(viewDir.y));
          float ocean = smoothstep(.03,.45,-viewDir.x) *
            (1.-smoothstep(-horizonWidth,horizonWidth,viewDir.y));
          col = mix(col,vec3(.119,.262,.375),ocean);
          // Glitter path directly below the disk on the distant sea.
          float sea = distance(d.xz,normalize(lightDir.xz));
          col += warmth*.31 * exp(-sea*12.-abs(d.y)*14.);
          float mist = (1.-smoothstep(.0,.39,abs(d.y))) * smoothstep(-.36,.43,d.z);
          col = mix(col,vec3(.85,.87,.92),mist*.15);
        #elif PARK == 1
          float r = distance(d,lightDir);
          col += vec3(1.,.49,.14)*(.17*exp(-r*6.)+.32*exp(-r*31.));
        #else
          // Silver moon, scattered by a thin veil of moving cloud.
          float r = distance(viewDir,lightDir);
          vec3 moon = vec3(.68,.84,1.);
          float transmission = 1.-veil*.64;
          col += transmission * moon * (.082*exp(-r*6.) + .26*exp(-r*40.));
          col = mix(col,moon,transmission * (1.-smoothstep(.014,.016,r)));
          // Slow aviation beacon pulses, restricted to red points on the skyline.
          float beacon = smoothstep(.13,.18,d.y) * smoothstep(.14,.51,col.r-max(col.g,col.b));
          col.r += beacon*.22*sin(seconds*3.5 + floor(uv.x*32.));
        #endif
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
        `}
      }`,
    }),
  )
  const sky = new T.Mesh(new T.SphereGeometry(80, 48, 22), skyMat)
  sky.frustumCulled = false
  sky.renderOrder = 10000 // Let opaque geometry reject hidden sky fragments.
  sky.onBeforeRender = (_, __, camera) => {
    sky.position.copy(camera.position)
    sky.updateMatrixWorld()
  }
  scene.add(sky)
  scene.background = new T.Color(style.horizon)
  const sun = new T.DirectionalLight([0xffedd1, 0xffae64, 0xa8dbff][index], [4.3, 5.5, 2.04][index])
  if (location === 4) {
    sun.color.set(0xffe3bc)
    sun.intensity = 3.15
    scene.fog = new T.FogExp2(0x757d88, 0.005)
    scene.environmentIntensity = 0.36
  }
  sun.position.copy(lightVector)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -37, right: 37, top: 37, bottom: -37, near: 0.15, far: 165 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.00017
  sun.shadow.normalBias = 0.019
  sun.shadow.radius = 1.35

  // Keep the moving shadow frustum aligned with its own texels. The rider
  // crosses a lot of concrete seams and rails where even sub-pixel jitter shows.
  const shadowCamera = sun.shadow.camera
  const right = new T.Vector3().crossVectors(sun.up, lightVector).normalize()
  const up = new T.Vector3().crossVectors(lightVector, right).normalize()
  const axes = [right, up]
  function aimSun(x, y, z) {
    const texel = (shadowCamera.right - shadowCamera.left) / sun.shadow.mapSize.x
    const target = sun.target.position.set(x, y, z)
    for (const axis of axes) {
      const projection = target.dot(axis)
      target.addScaledVector(axis, Math.round(projection / texel) * texel - projection)
    }
    sun.position.copy(target).add(lightVector)
  }
  const fill = new T.HemisphereLight(
    [0xc9dfff, 0xbdceff, 0xb3bfff][index],
    [0xdac3ad, 0xe1ae9b, 0xd765aa][index],
    [1.25, 1.29, 0.86][index],
  )
  scene.add(sun, sun.target, fill)
  // Soft, reflected light from behind the player complements the low sun.
  if (!night) {
    const bounce = new T.DirectionalLight(index === 1 ? 0xffdbc9 : 0xffedd6, index === 1 ? 0.86 : 0.52)
    bounce.position.set(4, 1, 9)
    scene.add(bounce)
  }
  if (night) {
    const rim = new T.DirectionalLight(0xff317f, 1.55)
    rim.position.set(-20, 8, 16)
    scene.add(rim)
    for (const [x, z, col] of [
      [-13, -11, 0xff1467],
      [13, 15, 0x16eaff],
      [-11, 22, 0xff317f],
      [12, -22, 0x2469ff],
    ]) {
      const point = new T.PointLight(col, 135, 28, 1.85)
      point.position.set(x, 5.6, z)
      scene.add(point)
    }
  }
  return { sun, aimSun, skyUniforms: skyMat.uniforms }
}

// Ambient occlusion at the foot of the ramps, baked once per park in world space.
export function bakeContact(canvas, heightAt, rails) {
  return canvas(1040, 1240, (g, w, h) => {
    const mask = document.createElement('canvas')
    mask.width = w
    mask.height = h
    const c = mask.getContext('2d')
    c.fillStyle = '#000'
    const pixels = c.createImageData(w, h)
    for (let z = 0, k = 3; z < h; z++)
      for (let x = 0; x < w; x++, k += 4) {
        const u = (x - w / 2) / 4,
          v = (z - h / 2) / 4
        pixels.data[k] = Math.abs(u) > 125 || Math.abs(v) > 152 || heightAt(u, v) > 0.014 ? 255 : 0
      }
    c.putImageData(pixels, 0, 0)
    for (const r of rails) {
      c.strokeStyle = '#0008'
      c.lineWidth = 3
      c.beginPath()
      c.moveTo(w / 2 + 4 * r.x1, h / 2 + 4 * r.z1)
      c.lineTo(w / 2 + 4 * r.x2, h / 2 + 4 * r.z2)
      c.stroke()
    }
    g.fillStyle = '#fff'
    g.fillRect(0, 0, w, h)
    for (const [blur, opacity] of [
      [5.3, 0.27],
      [1, 0.31],
    ]) {
      g.filter = 'blur(' + blur + 'px)'
      g.globalAlpha = opacity
      g.drawImage(mask, 0, 0)
    }
  })
}
