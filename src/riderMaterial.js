import { workwear, spectralLight } from './riderAfterHours.js'
import { eyeColor, eyeLight } from './riderEyes.js'
import { skinTile, regions, surface, lighting, wearMap, tailoring } from './riderDetail.js'
import * as T from 'three'

// Printed in bind space. A point on the shirt keeps its ink even when the
// shoulders twist, and the print gets the same lighting and occlusion as the folds.
function silkscreen(index) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const g = canvas.getContext('2d')
  const bone = '#ffeac0',
    ink = '#231931',
    orange = '#ff7527',
    lime = '#c0f94d'
  g.translate(256, 256)
  function shape(color, path) {
    g.fillStyle = color
    g.fill(new Path2D(path))
  }
  function text(color, label, size, y, width) {
    g.font = 'italic 900 ' + size + 'px Arial, sans-serif'
    g.textAlign = 'center'
    g.fillStyle = color
    g.fillText(label, 0, y, width)
  }
  if (index === 3) {
    shape(ink, 'M-169 -93 H169 V70 L0 155 -169 70Z')
    text(orange, 'NIGHT', 87, -12, 274)
    text(bone, 'SHIFT', 87, 61, 274)
    shape(orange, 'M-32 79 H12 L0 99 H32 L-13 139 0 111 -28 111Z')
  } else if (index === 4) {
    for (let j=0;j<3;j++) text(j===0?bone:'#74e8ff', 'ECHO', 147, 154-j*118, 447)
  } else if (index === 0) {
    // Match the small skull and bolt on Kai's chest.
    g.rotate(-0.09)
    text(orange, 'HARD FLIP', 84, -139, 412)
    for (let sign of [-1, 1]) {
      g.save()
      g.scale(sign, 1)
      shape(orange, 'M113 -84 L232 -141 178 -68 213 -75 137 11 156 -34 116 -18Z')
      shape(bone, 'M133 -77 L204 -116 151 -60Z M127 18 L206 -34 154 29Z')
      g.restore()
    }
    shape(orange, 'M18 65 L-66 162 -5 150 -59 246 82 116 22 127 64 65Z')
    shape(
      bone,
      'M-87 -78 Q-38 -138 63 -102 Q130 -84 112 -4 L93 10 94 43 63 55 47 89 24 91 21 65 14 96 -5 98 -9 62 -16 96 -37 91 -38 67 -47 86 -56 54 -88 45 -91 21 -110 -17Z',
    )
    shape(
      ink,
      'M-85 -40 L-21 -17 Q-19 21 -58 12 Q-90 6 -85 -40 M85 -47 L18 -18 Q20 20 64 6 Q92 -3 85 -47 M-5 2 L12 39 0 32 -15 39Z M-66 31 L-40 36 -27 56Z M64 25 L40 34 28 52Z',
    )
    shape(orange, 'M-20 -114 L20 -118 3 -90 33 -96 -12 -50 -5 -78 -32 -71Z')
  } else if (index === 1) {
    // Nova's cropped jersey.
    text(ink, 'NOVA', 109, -103, 354)
    g.transform(0.93, 0, -0.1, 1, 0, 0)
    for (const d of [
      'M-194 -62 L-33 -62 -3 -34 -3 176 -35 209 -195 209 -224 180 -224 -32Z M-144 2 L-144 146 -84 146 -84 2Z',
      'M23 -62 H214 V-7 L117 209 H29 L131 5 H23Z',
    ]) {
      const p = new Path2D(d)
      g.lineWidth = 19
      g.strokeStyle = ink
      g.stroke(p)
      g.fillStyle = bone
      g.fill(p, 'evenodd')
    }
  } else {
    g.rotate(-0.28)
    for (const r of [146, 162]) {
      g.beginPath()
      g.arc(0, 0, r, 0, Math.PI * 2)
      g.strokeStyle = lime
      g.lineWidth = r === 146 ? 8 : 3
      g.stroke()
    }
    shape(
      lime,
      'M-130 -16 Q-118 -106 -38 -123 Q-83 -87 -22 -18 Q-78 -97 29 -130 Q-16 -95 19 -15 Q19 -72 107 -70 Q44 -33 56 8 Q84 33 181 10 Q70 84 1 27 Q59 72 136 48 Q112 104 20 121 Q55 85 -22 40 Q19 89 -73 118 Q-26 78 -89 36 Q-121 25 -178 41 Q-124 4 -61 8 Q-103 -38 -114 -16Z',
    )
    g.beginPath()
    g.ellipse(0, 0, 232, 38, -0.12, 0, Math.PI * 2)
    g.strokeStyle = bone
    g.lineWidth = 11
    g.stroke()
    shape(
      bone,
      'M152 -134 L163 -93 201 -82 163 -78 151 -41 143 -79 107 -87 143 -95Z M-175 62 L-164 96 -130 105 -164 113 -177 144 -182 113 -220 103 -181 96Z',
    )
    text(lime, 'ORBITAL', 48, 216, 245)
  }

  // Fine cracks, worn pigment and pulls across the grain.
  let seed = 2083
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  g.resetTransform()
  g.globalCompositeOperation = 'destination-out'
  for (let j = 0; j < 6900; j++) {
    g.globalAlpha = rand() * 0.86
    g.fillRect(rand() * 512, rand() * 512, 1 + rand() ** 4 * 9, 0.5 + rand() * 2)
  }
  const print = new T.CanvasTexture(canvas)
  print.colorSpace = T.SRGBColorSpace
  print.anisotropy = 4
  return print
}

// A mipmapped detail tile. The first two channels are tangent-space slopes,
// the third follows the twill diagonal and the fourth is irregular skin grain.
function microtexture() {
  const size = 128
  const data = new Uint8ClampedArray(size * size * 4)
  let seed = 8249
  const noise = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296 - 0.5
  for (let y = 0, i = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const weave = ((x + 2 * y) * Math.PI) / 8
      const cross = ((x - y) * Math.PI) / 4
      data[i++] = 128 + 68 * Math.sin(weave) + 36 * Math.cos(cross) + noise() * 70
      data[i++] = 128 + 76 * Math.sin(weave) - 36 * Math.cos(cross) + noise() * 70
      data[i++] = 128 + 48 * Math.cos(weave) + 24 * Math.sin(cross) + noise() * 138
      data[i++] = 128 + noise() * 240
    }
  }
  const tile = new T.DataTexture(new Uint8Array(data.buffer), size, size)
  tile.wrapS = tile.wrapT = T.RepeatWrapping
  tile.magFilter = T.LinearFilter
  tile.minFilter = T.LinearMipmapLinearFilter
  tile.generateMipmaps = true
  tile.anisotropy = 4
  tile.needsUpdate = true
  return tile
}

export function tuneMaterial(material, mesh, index, persona = index) {
  if (typeof document === 'undefined' || !material.map || !mesh.geometry.attributes.uv) return
  for (const t of [material.map, material.normalMap, material.roughnessMap]) if (t) t.anisotropy = 4
  material.normalScale.setScalar(0.94)
  material.metalness = 0.02
  wearMap(mesh.geometry)
  material.dermis = skinTile()
  // Keep custom textures on the material so the normal rider disposal frees them.
  material.print = silkscreen(persona)
  if (persona === 4) material.transparent = true
  material.grain = microtexture()
  // Center Y, width, height and back-plane limit in the unposed scan.
  const panel = new T.Vector4(
    ...[
      [1.165, 0.38, 0.45, -0.046],
      [1.271, 0.229, 0.227, 0.012],
      [1.105, 0.436, 0.403, -0.08],
    ][index],
  )
  material.onBeforeCompile = (shader) => {
    shader.uniforms.dermis = { value: material.dermis }
    shader.uniforms.silk = { value: material.print }
    shader.uniforms.grain = { value: material.grain }
    shader.uniforms.panel = { value: panel }
    shader.uniforms.riderIndex = { value: index }
    shader.uniforms.persona = { value: persona }
    shader.vertexShader =
      'attribute float wear; varying float ridge; varying vec3 rest, strandAxis;\n' +
      shader.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n rest=position; ridge=wear;')
        .replace(
          '#include <skinnormal_vertex>',
          `
        #include <skinnormal_vertex>
        vec3 shaft=vec3(position.x*.94,-.84,.28);
        #ifdef USE_SKINNING
          shaft=mat3(skinMatrix)*shaft;
        #endif
        strandAxis=normalMatrix*shaft;
        `,
        )
    shader.fragmentShader =
      `
      varying float ridge; varying vec3 rest, strandAxis;
      uniform sampler2D silk,grain,dermis;
      uniform vec4 panel;
      uniform int riderIndex, persona;
    ` +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
        #include <map_fragment>
        vec3 base=diffuseColor.rgb;
        float closeUp=1.-smoothstep(.0009,.004,length(fwidth(vMapUv)));
        vec3 broad=texture2D(map,vMapUv,1.75).rgb;
        base=max(vec3(0.),base+(base-broad)*(.64*closeUp));

        ${regions}
        ${eyeColor}
        ${surface}
        ${tailoring}
        ${workwear}
        vec2 uv=vec2(-rest.x,rest.y-panel.x)/panel.yz+.5;
        vec4 mark=texture2D(silk,uv);
        float rear=1.-smoothstep(panel.w-.048,panel.w,rest.z);
        if(persona==1)rear*=smoothstep(.08,.23,base.r);
        float border=max(abs(uv.x-.5),abs(uv.y-.5));
        float printMask=mark.a*rear*(1.-smoothstep(.49,.5,border));
        // Preserve the cloth's tonal variation underneath the ink.
        vec3 pigment=mark.rgb*(.67+.48*sqrt(max(base.r,base.b)));
        base=mix(base,pigment,.92*printMask);
        base+=fabric*.005*(1.-smoothstep(.01,.065,max(base.r,base.b)));
        base*=1.+fabric*(fiber.z*.47+fleck.w*.21)+shoe*fleck.w*.08;
        diffuseColor.rgb=base;
      `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
        #include <normal_fragment_maps>
        #ifdef USE_NORMALMAP_TANGENTSPACE
          vec2 slope=fiber.xy*(.34*fabric+.14*shoe)+(pores.xy-.5)*(.37*skin+.25*beard);
          slope+=strand.xy*(.28*hair+.13*beard);
          normal=normalize(normal+tbn*vec3(slope,0.));
        #endif
        roughnessFactor=mix(roughnessFactor,.81+fleck.w*.12,fabric*.84);
        roughnessFactor=mix(roughnessFactor,.535+fleck.w*.12+(pores.b-.5)*.14,skin*.82);
        roughnessFactor-=.135*oil+.124*lips*skin;
        roughnessFactor=mix(roughnessFactor,.54+strand.a*.19,hair);
        roughnessFactor=mix(roughnessFactor,.61,shoe*.63);
        roughnessFactor=mix(roughnessFactor,.36,cornea);
      `,
        )
        .replace(
          '#include <lights_physical_pars_fragment>',
          '#include <lights_physical_pars_fragment>\n' + lighting,
        )
        .replace(
          '#include <lights_fragment_begin>',
          T.ShaderChunk.lights_fragment_begin.replaceAll(
            'RE_Direct( directLight,',
            `reflectedLight.directDiffuse += riderScatter(directLight.direction, directLight.color, normal, geometryViewDir, diffuseColor.rgb, skin, thinSkin, fabric, hair, strandAxis);
            RE_Direct( directLight,`,
          ),
        )
        .replace(
          '#include <opaque_fragment>',
          `
        float edge=pow(1.-saturate(dot(normal,geometryViewDir)),3.);
        outgoingLight+=skin*reflectedLight.indirectDiffuse*vec3(.44,.34,.305);
        if(riderIndex==1) outgoingLight+=(.28*frontFace*skin+.34*hair)*reflectedLight.indirectDiffuse;
        outgoingLight+=edge*fabric*(.011+.1*diffuseColor.rgb);
        outgoingLight+=edge*skin*vec3(.025,.013,.009);
        if(riderIndex==2)outgoingLight+=.042*printMask*diffuseColor.rgb;
        ${eyeLight}
        ${spectralLight}
        #include <opaque_fragment>
      `,
        )
  }
}
