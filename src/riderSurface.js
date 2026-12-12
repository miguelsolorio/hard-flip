import * as T from 'three'

// The material channel is constant over each triangle, including the small
// pieces baked into the joint meshes. No extra draw calls for the different
// surface finishes, and grain stays anchored in bind space.
export const finish = { fabric: 0, skin: 1, hair: 2, metal: 3, grip: 4, suede: 5, eye: 6, paint: 7 }

export function riderMaterial(options, surface) {
  const m = new T.MeshStandardMaterial(options)
  const merged = surface === undefined
  // Limb meshes use one bind-space unit per bone, the torso uses metres.
  const yScale = options.map?.isDataTexture ? '0.39' : '1.0'
  const code = merged ? 'finishCode' : finish[surface].toFixed(1)
  m.customProgramCacheKey = () => 'rider:' + code + ':' + yScale
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `
      #include <common>
      ${merged ? 'attribute float finishCode;' : ''}
      varying vec4 vRider;
    `,
      )
      .replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vRider=vec4(position * vec3(1., ${yScale}, 1.), ${code});
    `,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `
      #include <common>
      varying vec4 vRider;
      float grain(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z)-.5;
      }
      float mottling(vec2 p) {
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(grain(i),grain(i+vec2(1.,0.)),f.x),
          mix(grain(i+vec2(0.,1.)),grain(i+1.),f.x),f.y);
      }
    `,
      )
      .replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      int coating=int(vRider.w+.5);
      bool textile=coating==0||coating==5;
      bool skinSurface=coating==1;
      bool hairSurface=coating==2;
      vec2 p=vRider.xy+vRider.z*vec2(.68,-.49);
      float footprint=length(fwidth(vRider.xyz));
      float nearDetail=1.-smoothstep(.0008,.0046,footprint);
      float midDetail=1.-smoothstep(.003,.022,footprint);
      float pores=grain(floor(p*830.))*nearDetail;
      float fleck=mottling(87.*p)*midDetail;
      float patchiness=mottling(19.*p);
      float thread=sin(1740.*p.x+1260.*p.y)*nearDetail;
      if(textile) {
        diffuseColor.rgb*=1.+.13*patchiness+.17*fleck+.13*pores+.052*thread;
      } else if(skinSurface) {
        diffuseColor.rgb*=1.+.075*patchiness+.078*fleck+.075*pores;
        diffuseColor.gb*=1.-.053*fleck;
      } else if(hairSurface) {
        float strands=sin(1470.*p.x+95.*p.y+13.*patchiness);
        diffuseColor.rgb*=1.+.3*nearDetail*strands+.3*fleck+.12*pores;
      } else if(coating==4) {
        diffuseColor.rgb*=1.+.31*patchiness+.36*fleck+.82*pores;
      }
    `,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `
      #include <roughnessmap_fragment>
      if(skinSurface) roughnessFactor=.64+.12*fleck+.08*pores;
      if(hairSurface) roughnessFactor=.69+.14*fleck;
      if(coating==3) roughnessFactor=.32+.14*fleck;
      if(coating==6) roughnessFactor=.23;
      if(coating==7) roughnessFactor=.52+.23*fleck;
    `,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `
      #include <metalnessmap_fragment>
      if(coating==3) metalnessFactor=.62;
    `,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `
      #include <normal_fragment_maps>
      float bump=coating==4?.42:(skinSurface?.036:.092);
      normal=normalize(normal+bump*vec3(pores+fleck,(textile?thread*.29:0.)-fleck,pores*.46));
    `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
      float grazing=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      if(textile) outgoingLight+=grazing*(.032+diffuseColor.rgb*.18);
      if(hairSurface) outgoingLight+=grazing*vec3(.024,.023,.02);
      if(skinSurface) outgoingLight+=vec3(1.,.44,.25)*diffuseColor.rgb*(.047+.135*grazing);
      #include <opaque_fragment>
    `,
      )
  }
  return m
}
