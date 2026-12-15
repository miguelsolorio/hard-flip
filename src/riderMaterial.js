import { silkscreen, applyInks } from './riderPrints.js'
import { workwear, spectralLight } from './riderAfterHours.js'
import { eyeColor, eyeLight } from './riderEyes.js'
import { skinTile, regions, surface, lighting, wearMap, tailoring } from './riderDetail.js'
import * as T from 'three'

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
      [1.14, 0.425, 0.491, -0.046],
      [1.271, 0.263, 0.239, 0.012],
      [1.104, 0.418, 0.418, -0.08],
      [1.294, 0.197, 0.194, 0.012],
      [1.104, 0.409, 0.418, -0.08],
    ][persona],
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
        ${applyInks}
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
        roughnessFactor=mix(roughnessFactor,.58+.08*fleck.w,printMask*.81);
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
