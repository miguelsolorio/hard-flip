import { tiltLacquer } from './tiltLacquer.js'
import * as T from 'three'
import { halfpipeArt } from './halfpipeArt.js'

// A repeatable 12m square of paired wheel tracks. The mask affects roughness
// as well as color, so rub marks remain visible looking towards the sun.
function wheelMask(canvas) {
  let seed = 413
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const mask = canvas(
    1024,
    1024,
    (g, w) => {
      g.fillStyle = 'black'
      g.fillRect(0, 0, w, w)
      g.strokeStyle = 'white'
      g.lineCap = 'round'
      for (let i = 0; i < 172; i++) {
        const x = random() * w,
          y = random() * w
        const radius = ((2 + random() * 7) * w) / 12
        const length = ((random() ** 2 * 1.8 + 0.14) * w) / 12 / radius
        const a = (random() - 0.5) * 2.3
        g.globalAlpha = 0.1 + random() ** 3 * 0.39
        g.lineWidth = 0.8 + random() * 2.4
        for (const ox of [-w, 0, w])
          for (const oy of [-w, 0, w]) {
            for (const r of [radius, radius + (w * 0.16) / 12]) {
              g.beginPath()
              g.arc(x + ox - radius * Math.cos(a), y + oy - radius * Math.sin(a), r, a, a + length)
              g.stroke()
            }
          }
      }
    },
    true,
  )
  mask.colorSpace = T.NoColorSpace
  return mask
}

// One ink mask per park, printed through the ramp shader under the fasteners.
function stencil(canvas, index, title) {
  return canvas(768, 288, (g, w, h) => {
    g.translate(w / 2, h / 2)
    g.transform(1, 0, -0.22, 1, 0, 0)
    g.fillStyle = '#fff'
    for (let i = 0; i < 5; i++) g.fillRect(-100 + i * 42, -121, 29, 58)
    g.textAlign = 'center'
    g.font = 'bold 132px Anton, Impact, sans-serif'
    g.fillText(title || ['PACIFIC', 'SKYLINE', 'NEON YARD'][index], 0, 85, 606)
    g.fillRect(-306, 108, 612, 9)
  })
}

// Screen-space coverage keeps narrow saw cuts and screw heads from flickering.
const jointFunctions = `
float panelTone(vec2 cell){
  vec3 a=fract(cell.xyx*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z)-.5;
}
float coverage(float distanceToCenter,float radius,float pixel){
  return (1.-smoothstep(radius-pixel,radius+pixel,distanceToCenter))*min(1.,radius*1.85/pixel);
}
`
const paving = `
vec2 cellSize=vec2(3.8,4.4);
vec2 cell=(p+vec2(.54,1.85))/cellSize+.5;
float castTone=panelTone(floor(cell));
vec2 local=(fract(cell)-.5)*cellSize;
vec2 gap=cellSize*.5-abs(local);
float edge=min(gap.x,gap.y);
vec2 filterSize=max(fwidth(p)*.48,vec2(.0005));
float aa=gap.x<gap.y ? filterSize.x : filterSize.y;
float cut=coverage(edge,.009+.011*max(0.,.55-scratch),aa);
float spall=exp(-edge*21.)*(.56+max(0.,.49-stain)*3.);
float bevel=coverage(abs(edge-.016),.006,aa)*sign(gap.x<gap.y ? local.x : local.y);
float tracks=texture2D(wheels,vec2(p.y,p.x)/12.).r;
// A few panels have chipped, fractured corners. Vary the length with the panel.
float breakLine=abs(gap.x+gap.y*(1.6-castTone)-.42-castTone-.16*(scratch-.45)-.23*(stain-.41));
float fractured=coverage(breakLine,.005,aa)*smoothstep(.14,.32,castTone)*step(0.,local.x*local.y);
diffuseColor.rgb*=1.-fractured*.54;
diffuseColor.rgb*=vec3(1.)+vec3(.15,.114,.09)*castTone;
diffuseColor.rgb*=1.-.6*cut-.27*spall+.2*bevel;
diffuseColor.rgb*=1.-tracks*.67-.13*(1.-smoothstep(.25,.5,stain));
diffuseColor.rgb*=texture2D(contact,vec2(.5)+p*vec2(1./260.,-1./310.)).r;
abrasion = tracks*.35 - cut*.25;
`
const transition = `
// uv measured in metres along the tube and up the curve respectively
vec2 q=vMapUv*4.;
vec2 sheetSize=vec2(2.44,1.22);
vec2 cell=q/sheetSize;
vec2 joint=(.5-abs(fract(cell)-.5))*sheetSize;
vec2 aa=max(fwidth(q)*.5,vec2(.0005));
float seam=max(coverage(joint.x,.006,aa.x),coverage(joint.y,.006,aa.y));
float tone=panelTone(floor(cell));
float tracks=texture2D(wheels,q/12.).r;
#ifdef OPENING
// The two halves of the print face each other across the starting lane.
// Keep the filtering footprint away from the neighbouring panel.
vec2 graphic=vec2((wallArt.x-.5)*.79+.5,(wallArt.y-.038)*1.125);
vec2 sampleAt=clamp(graphic,.03,.97);
sampleAt.y = .5*sampleAt.y + (surfacePoint.x<0. ? .5 : 0.);
vec3 ink=texture2D(graffiti,sampleAt).rgb;
vec2 edgeDistance=min(graphic,1.-graphic);
float fringe=min(edgeDistance.x*2.7,edgeDistance.y);
float spray=smoothstep(.005,.094,fringe+.11*(scratch-.48)+.18*(stain-.44));
spray*=smoothstep(0.,.012,fringe);
float opacity=spray*smoothstep(.0,.26,scratch*.64+.36*stain)*(.99-tracks*.27);
diffuseColor.rgb=mix(diffuseColor.rgb,ink*1.32,opacity);
#else
vec2 graphic=vec2(wallArt.x,(wallArt.y-.055)*1.36);
vec3 ink=texture2D(graffiti,clamp(graphic,.001,.999)).rgb;
vec2 border=min(graphic,1.-graphic);
float fringe=min(border.x*2.4,border.y);
float spray=smoothstep(.026,.19,fringe+.28*(scratch-.48)+.4*(stain-.44));
float pigment=smoothstep(.05,.32,scratch*.67+.33*stain);
float opacity=spray*pigment*(.91-tracks*.4);
diffuseColor.rgb=mix(diffuseColor.rgb,ink*.87,opacity);
vec2 badgeUV=vec2((wallArt.x-.5-sign(wallArt.x-.5)*.62)*5.,(wallArt.y-.54)*6.)+.5;
float stamp=texture2D(crest,clamp(badgeUV,.0,1.)).a;
stamp*=smoothstep(.24,.48,stain*.4+scratch*.6);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.019,.026,.038),stamp*.76);
#endif
diffuseColor.rgb*=1.+tone*.22-.7*tracks;
diffuseColor.rgb*=1.-.63*seam-.18*exp(-min(joint.x,joint.y)*26.);
float plate=1.-smoothstep(.267-aa.y,.272+aa.y,q.y);
float boltRow=mix(.054,.138,plate);
float spacing=mix(.61,.305,plate);
vec2 offset=vec2((fract(q.x/spacing)-.5)*spacing,joint.y-boltRow);
float pixel=max(aa.x,aa.y);
float washer=coverage(length(offset),.019,pixel);
float highlight=coverage(length(offset-vec2(.002,.003)),.014,pixel);
float socket=coverage(length(offset),.007,pixel);
float polish=texture2D(grime,vec2(q.x*.22,q.y*6.)).r;
vec3 steel=vec3(.285,.293,.295)*(.6+polish-.49*seam);
steel*=1.-.49*coverage(abs(q.y-.244),.005,aa.y);
diffuseColor.rgb=mix(diffuseColor.rgb,steel,plate);
diffuseColor.rgb*=1.-.22*exp(-abs(q.y-.27)*12.);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.034),washer);
diffuseColor.rgb+=vec3(.34)*highlight-vec3(.245)*socket;
abrasion=tracks*.42+opacity*.085+plate*.24+washer*.25;
hardware=max(plate,washer);
`
const puddleLight = `
vec2 screenUV=gl_FragCoord.xy/screen;
vec2 jitter=(texture2D(grime,p*.81).rg-vec2(.5))*.016;
float grazing=1.-abs(dot(normalize(vViewPosition),normal));
vec2 warped=vec2(screenUV.x,1.-screenUV.y)+jitter+vec2(0.,(stain-.46)*.055);
float softness=1.2+(1.-wet)*3.2;
vec3 reflected=textureLod(reflection,warped,softness).rgb;
outgoingLight+=reflected*(.064+.49*wet)*(.23+.88*grazing*grazing);
`

export function materialsFor(index, assets, register, canvas, title) {
  const night = index === 2
  const contact = { value: null },
    reflection = { value: null },
    screen = { value: new T.Vector2() }
  const wheels = { value: wheelMask(canvas) }
  const crest = { value: stencil(canvas, index, title) }
  function surface(kind, print) {
    const ground = kind === 'floor',
      strip = kind === 'paint',
      ramp = kind === 'pipe'
    const wood = index === 1 && (ramp || kind === 'planks')
    const solid = kind === 'solid',
      metal = kind === 'steel',
      object = solid || metal
    const mural = kind === 'mural'
    const mirror = night && ground
    const lacquer = ground && title === 'TILT CITY' ? tiltLacquer(canvas) : null
    const strength = wood ? 0.38 : night ? 0.32 : 0.48
    const mat = register(
      new T.MeshStandardMaterial({
        map: object ? null : mural ? assets.paint : wood ? assets.wood : assets.concrete,
        normalMap: object || mural ? null : wood ? assets.timber : assets.normal,
        roughnessMap: object || wood || mural ? null : assets.rough,
        normalScale: new T.Vector2(strength, strength),
        roughness: metal ? 0.34 : solid || mural ? 0.81 : wood ? 0.56 : night ? 0.48 : 1.06,
        metalness: metal ? 0.59 : strip ? 0.26 : 0.035,
        side: T.DoubleSide,
        color: new T.Color().setScalar(
          object || mural ? 1 : wood ? 1.3 : ground ? [3.7, 3.18, 1.3][index] : strip ? 5.7 : 4.65,
        ),
      }),
    )
    // The closed banks now have consistent outward winding. Shadow only their
    // far face so grazing sun does not stripe the bottom of the transition.
    if (ramp) mat.shadowSide = T.BackSide
    mat.customProgramCacheKey = () => kind + index + (print ? '-opening' : lacquer ? '-lacquer' : '')
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        grime: { value: assets.grit },
        graffiti: { value: print || assets.paint },
        wheels,
        crest,
        contact,
        reflection,
        screen,
      })
      if (print) shader.defines.OPENING = 1
      if (lacquer) shader.uniforms.lacquer = { value: lacquer }
      shader.vertexShader =
        'varying vec3 surfacePoint;\n' +
        (ramp ? 'attribute vec2 artwork; varying vec2 wallArt;\n' : '') +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nsurfacePoint=position;\n' + (ramp ? 'wallArt=artwork;' : ''),
        )
      shader.fragmentShader =
        `
      varying vec3 surfacePoint;
      uniform sampler2D grime,contact,reflection,graffiti,wheels,crest;
      ${lacquer ? 'uniform sampler2D lacquer;' : ''}
      uniform vec2 screen;
      ${ramp ? 'varying vec2 wallArt;' : ''}
      ${ramp || ground ? jointFunctions : ''}
      ` +
        shader.fragmentShader
          .replace(
            '#include <color_fragment>',
            `
        #include <color_fragment>
        vec2 p=surfacePoint.xz+vec2(.55,.32)*surfacePoint.y;
        float stain=texture2D(grime,p*.081).g;
        float scratch=texture2D(grime,p*.39+vec2(.4,.2)).r;
        float wear=texture2D(grime,p*.025).g;
        float wet=smoothstep(.34,.65,wear+.35*stain-.1);
        float hardware=0.;
        float abrasion=0.;
        diffuseColor.rgb*=max(.32,1.+(stain-.43)*.72+(scratch-.47)*.55+(wear-.43)*.6);
        ${
          strip
            ? `
          float chip=smoothstep(.24,.36,scratch*.72+stain*.28);
          diffuseColor.rgb=mix(vec3(.13),diffuseColor.rgb,chip);
        `
            : ''
        }
        ${
          object
            ? `
          vec2 grain=vec2(surfacePoint.x+surfacePoint.z*.77,surfacePoint.y);
          float chips=texture2D(grime,grain*vec2(1.8,.77)).r;
          float dust=exp(-abs(surfacePoint.y)*3.);
          diffuseColor.rgb*=.97+.65*(chips-.47)-.27*dust;
          diffuseColor.rgb+=vec3(.028,.015,.008)*dust;
          abrasion=(chips-.47)*.42;
        `
            : ''
        }
        ${
          metal
            ? `
          // Trucks grind off paint at the crown of the horizontal tube.
          float faceUp=(vNormal*mat3(viewMatrix)).y;
          float scrape=texture2D(grime,grain*vec2(.56,19.)).r;
          float exposed=smoothstep(.76,1.0,faceUp*.92+scrape*.33+(chips-.47)*.7);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.54,.52,.49)*(.55+scrape),exposed);
          abrasion+=exposed*.09;
          hardware=exposed;
        `
            : ''
        }
        ${lacquer ? `
          vec4 silk = texture2D(lacquer,vec2(.5)+p*vec2(1./48.,-1./64.));
          float chip = smoothstep(.19,.33,scratch)*.95;
          diffuseColor.rgb *= vec3(.31,.48,.79);
          diffuseColor.rgb = mix(diffuseColor.rgb, silk.rgb*(.67+.6*wear), chip*silk.a);
        ` : ''}
        ${ground ? paving : ramp ? transition : ''}
        ${mirror ? 'diffuseColor.rgb*=mix(1.,.4,wet);' : ''}
      `,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `
         #include <roughnessmap_fragment>
         roughnessFactor=clamp(roughnessFactor+(scratch-.47)*.36-abrasion,${metal || night ? '.17' : '.30'},.97);
      `,
          )
          .replace(
            '#include <metalnessmap_fragment>',
            '#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.69,hardware);',
          )
          .replace('#include <opaque_fragment>', (mirror && !title ? puddleLight : '') + '\n#include <opaque_fragment>')
    }
    return mat
  }
  const slab = surface('slab')
  return {
    solid: surface('solid'),
    slab,
    planks: index === 1 ? surface('planks') : slab,
    pipeWall: surface('pipe'),
    openingWall: !title && assets.fauna && surface('pipe', halfpipeArt(canvas, assets.fauna, index)),
    mural: surface('mural'),
    floor: surface('floor'),
    stripes: surface('paint'),
    metal: surface('steel'),
    contact,
    reflection,
    screen,
  }
}

export function puddles(renderer, park) {
  const { scene, surfaces } = park
  const mirror = new T.WebGLRenderTarget(640, 384, {
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  })
  const eye = new T.PerspectiveCamera()
  const dir = new T.Vector3()
  const hidden = scene.children.filter((o) => o.material === surfaces.floor || o.material?.transparent)
  surfaces.reflection.value = mirror.texture
  return {
    reduce(low) {
      mirror.setSize(low ? 320 : 640, low ? 192 : 384)
    },
    render(camera) {
      renderer.getDrawingBufferSize(surfaces.screen.value)
      eye.copy(camera)
      camera.getWorldDirection(dir)
      eye.position.y *= -1
      dir.y *= -1
      eye.lookAt(dir.add(eye.position))
      for (const o of hidden) o.visible = false
      renderer.shadowMap.autoUpdate = false
      renderer.setRenderTarget(mirror)
      renderer.render(scene, eye)
      renderer.setRenderTarget(null)
      renderer.shadowMap.autoUpdate = true
      for (const o of hidden) o.visible = true
    },
    dispose() {
      mirror.dispose()
    },
  }
}
