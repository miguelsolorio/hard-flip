import { NoColorSpace } from 'three'

// Concentrate a uniform grid of light rays with a periodic wave field.
// Opposing ripples form bright, broken focal lines. Bake once at load so
// the live material only needs two filtered reads and a slow phase shift.
function focusMap(canvas) {
  const size = 384, tau = 2*Math.PI
  const waves = [[3,2,0],[2,-4,.4],[-4,3,2.1],[5,1,3.4],[-2,6,5.3],[1,7,1.83],[7,4,.8],[8,-3,1.2]]
  return canvas(size, size, (g, w) => {
    const bins = new Float32Array(w*w)
    const lut = Float32Array.from({ length: 4096 }, (_, i) => Math.sin(tau*i/4096))
    for (let i = 0; i < w*3; i++) {
      for (let j = 0; j < w*3; j++) {
        let u = i/3, v = j/3
        for (const [a,b,t] of waves) {
          const phase = (i*a+j*b)*4096/(3*w) + t*630
          const slope = 21*lut[Math.floor(phase)&4095]/(a*a+b*b)
          u += a*slope
          v += b*slope
        }
        const x = Math.floor(u), y = Math.floor(v), du = u-x, dv = v-y
        const left = (x+w)%w, right = (left+1)%w
        const row = ((y+w)%w)*w, next = (row+w)%(w*w)
        bins[row+left] += (1-du)*(1-dv)
        bins[row+right] += du*(1-dv)
        bins[next+left] += (1-du)*dv
        bins[next+right] += du*dv
      }
    }
    const pixels = g.createImageData(w, w)
    for (const [i, n] of bins.entries()) {
      const c = Math.max(0, (n-5)*8.5)
      pixels.data.set([c,c,c,255], i*4)
    }
    g.putImageData(pixels,0,0)
  }, true)
}

// This gradient is also the reflection map in polished handrails and decks.
export function underwaterAtlas(g, w, h) {
  const water = g.createLinearGradient(0,0,0,h)
  for (const [p,c] of [[0,'#a6fbf6'],[.21,'#30deeb'],[.36,'#0ab9cd'],[.47,'#07628a'],[.51,'#063856'],[1,'#031729']])
    water.addColorStop(p,c)
  g.fillStyle = water
  g.fillRect(0,0,w,h)
  for (let i=0; i<210; i++) {
    const x = w*(i+.5)/210
    g.fillStyle = 'rgba(199,255,246,' + (.036+.034*Math.cos(i*2.1)) + ')'
    g.beginPath()
    g.moveTo(x,h*.16)
    g.lineTo(x+9+8*Math.sin(i*7),h*.16)
    g.lineTo(x-42,h*.52)
    g.closePath()
    g.fill()
  }
}

// Looking up through the vault. The pools and sun shafts share the noise
// used by the outdoor sky but stay below the moving surface of the lagoon.
export const underWater = `
    vec3 d = normalize(ray);
    float y = max(0.,d.y);
    vec2 p = (d.xz + cameraPosition.xz*.001) / (.28+y);
    vec2 drift = .009*seconds*vec2(1.,-.5);
    vec2 waterUV = p*vec2(.87, 2.3) + drift;
    float wave = texture2D(noiseField,waterUV).r;
    float ripple = texture2D(noiseField,waterUV*1.4 - drift*2.3 + .2*wave).r;
    vec2 uv = vec2(turn+atan(d.x,-d.z)/6.2831853,.5+asin(clamp(d.y,-1.,1.))/3.14159265);
    vec3 col = textureLod(panorama,uv,0.).rgb;
    float glint = smoothstep(.41,.72,.51*ripple+.49*wave);
    float crown = smoothstep(.04,.77,y);
    col *= mix(1.,.48+.88*glint,crown);
    vec3 sun = normalize(vec3(-.22,.54,-.82));
    vec3 east = normalize(cross(sun,vec3(0.,1.,0.)));
    vec2 bearing = normalize(vec2(dot(d,east),dot(d,cross(sun,east)))+.00001);
    float band = texture2D(noiseField,bearing*.93 + drift*.43 + .06*y).r;
    float radius = distance(sun,d);
    float rays = smoothstep(.32,.78,band)*smoothstep(.03,.25,radius);
    col += vec3(.64,1.,.91) * (rays*.29+.072) * exp(-1.9*radius) * smoothstep(-.1,.37,d.y);
    col += vec3(.84,1.,.95) * (.85+.8*glint) * exp(-radius*8.);
    col = mix(haze,col,smoothstep(-.035,.15,d.y));
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
`

export function rippleLight({ canvas, floor, slab, pipeWall, solid, metal, stripes, mural, skyUniforms }) {
  const tex = focusMap(canvas)
  tex.colorSpace = NoColorSpace
  for (const material of [floor,slab,pipeWall,solid,metal,stripes,mural]) {
    const gain = material === metal || material === mural ? .5 : 1
    const key = material.customProgramCacheKey(), compile = material.onBeforeCompile
    material.customProgramCacheKey = () => key+'-lagoon-'+gain
    material.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer)
      shader.uniforms.reefTime = skyUniforms.seconds
      shader.uniforms.caustics = { value: tex }
      shader.fragmentShader = 'uniform sampler2D caustics; uniform float reefTime;\n'+shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        vec2 pool = (surfacePoint.xz + vec2(.34,.56)*surfacePoint.y)*.053;
        vec2 tide = reefTime * vec2(.009,.005);
        float glint = ${gain.toFixed(1)}*min(texture2D(caustics, pool + tide).r,texture2D(caustics, pool.yx*1.29 - tide).r);
        float beam = .5 + .5*sin(pool.x*3.5+pool.y*1.23+reefTime*.21);
        diffuseColor.rgb *= vec3(.69,.94,1.) + vec3(.38,1.55,1.63)*glint*(.65+beam);
        diffuseColor.rgb += vec3(.016,.087,.115)*glint;
        `)
    }
  }
}
