import * as T from 'three'

// Local coordinates and material regions are calibrated to the three scans.
// UV noise supplies submillimetre detail. Let mip levels take it out again
// before it could turn to speckle at the gameplay camera distance.
export function skinTile() {
  let seed = 34256
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const width = 256
  const height = new Float32Array(width * width)
  const spots = new Float32Array(width * width)
  const pixel = (x, y) => (x & 255) + (y & 255) * width
  for (let k = 0; k < height.length; k++) height[k] = rand() * 0.19
  // Dimpled pores with raised edges and irregular patches of pigmentation.
  for (let i = 0; i < 3900; i++) {
    const u = rand() * width,
      v = rand() * width
    const pigment = i < 90
    const r = pigment ? 1.4 + rand() * 2.3 : 1.05 + rand() * 1.4
    const strength = 0.26 + rand() * 0.74
    for (let y = Math.floor(v - r); y <= v + r; y++)
      for (let x = Math.floor(u - r); x <= u + r; x++) {
        const d = ((x - u) ** 2 + (y - v) ** 2) / (r * r)
        if (d >= 1) continue
        if (pigment) spots[pixel(x, y)] = Math.max(spots[pixel(x, y)], strength * (1 - d))
        else height[pixel(x, y)] += strength * (d - 0.32) * (1 - d) * 2.4
      }
  }
  const data = new Uint8ClampedArray(width * width * 4)
  for (let y = 0, k = 0; y < width; y++)
    for (let x = 0; x < width; x++) {
      data[k++] = 128 + 146 * (height[pixel(x - 1, y)] - height[pixel(x + 1, y)])
      data[k++] = 128 + 146 * (height[pixel(x, y - 1)] - height[pixel(x, y + 1)])
      data[k++] = 128 + 200 * height[pixel(x, y)]
      data[k++] = 255 * spots[pixel(x, y)]
    }
  const t = new T.DataTexture(new Uint8Array(data.buffer), width, width)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.magFilter = T.LinearFilter
  t.minFilter = T.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}

export const regions = `
  float x=abs(rest.x), y=rest.y, z=rest.z;
  float face=smoothstep(1.39,1.46,y);
  float neck=smoothstep(1.33,1.39,y)*(1.-smoothstep(.082,.11,x))*smoothstep(.005,.032,base.r-base.b);
  float arms=smoothstep(.23,.28,x)*(1.-smoothstep(.953,1.02,y-.925*x))*smoothstep(.72,.8,y);
  if(riderIndex==2) arms=smoothstep(.54,.61,x);
  if(riderIndex==1) arms=smoothstep(.141,.186,x)*(1.-smoothstep(1.085,1.131,y-.84*x))*smoothstep(.921,.987,y);
  float exposed=max(max(face,neck),arms);
  if(riderIndex==1) exposed=max(exposed,smoothstep(.964,.993,y)*(1.-smoothstep(1.114,1.14,y)));
  float shoe=1.-smoothstep(.133,.216,y);
  float hat=0.;
  float hair=0.;
  // Kai's backward cap has a cutout above the strap. Follow the colour
  // boundary instead of applying a horizontal cut across his forehead.
  if(riderIndex==0) {
    float capLine=mix(1.58,1.658,smoothstep(-.02,.09,z));
    hat=smoothstep(capLine,capLine+.018,y)*(1.-smoothstep(.012,.09,base.r-base.b));
    hair=face*(1.-hat)*smoothstep(1.447,1.531,y)*(1.-smoothstep(.009,.089,base.r))*(1.-smoothstep(.056,.104,z));
  } else if(riderIndex==1){
    float braid=smoothstep(1.32,1.41,y)*(1.-smoothstep(-.05,.018,z));
    hair=max(braid,smoothstep(1.51,1.63,y))*(1.-smoothstep(.014,.081,base.r));
  } else {
    hat=smoothstep(1.602,1.63,y)*smoothstep(.014,.085,base.g-base.b);
    hair=face*smoothstep(1.436,1.51,y)*(1.-hat)*(1.-smoothstep(.018,.103,base.r-base.b))*
      (1.-smoothstep(.025,.091,z))*smoothstep(.084,.24,base.g);
  }
  float skin=exposed*(1.-hair)*(1.-hat)*smoothstep(.006,.036,base.r-base.b)*smoothstep(.003,.02,base.g);
  float fabric=max(hat,1.-exposed)*(1.-shoe)*(1.-hair);
  float frontFace=face*smoothstep(.025,.087,z);
  float mouthY=riderIndex==0?1.551:1.493;
  float lips=frontFace*(1.-smoothstep(.66,1.12,length(vec2(x/.033,(y-mouthY)/.012))));
  float nose=frontFace*(1.-smoothstep(.3,1.1,length(vec2(x/.024,(y-mouthY-.047)/.042))));
  float cheek=frontFace*(1.-smoothstep(.32,1.15,length(vec2((x-.046)/.044,(y-mouthY-.042)/.033))));
  float oil=skin*max(max(.75*cheek,nose),.64*smoothstep(mouthY+.096,mouthY+.115,y));
  float ear=face*smoothstep(.078,.102,x)*(1.-smoothstep(.045,.075,abs(z-.025)));
  float thinSkin=skin*max(ear,max(.44*nose,smoothstep(.51,.59,x)*.66));
`

export const surface = `
  skin*=1.-cornea;
  vec4 fiber=texture2D(grain,vMapUv*25.)-.5;
  vec4 fleck=texture2D(grain,vMapUv*8.1)-.5;
  vec4 pores=texture2D(dermis,vMapUv*21.);
  vec4 pigmentNoise=texture2D(dermis,vMapUv*5.16);
  vec4 strand=texture2D(grain,vMapUv*vec2(13.,2.9))-.5;
  // A pigment layer underneath a much finer normal layer. Small variations
  // in blood flow and melanin stay independent of the specular highlights.
  float mottle=(pigmentNoise.b-.5)*.19+fleck.a*.09;
  base*=1.+skin*(mottle*vec3(.68,1.1,1.17)+(pores.b-.5)*.21);
  base*=1.-skin*pigmentNoise.a*(.15+.44*cheek);
  base*=1.+skin*(cheek*vec3(.056,-.047,-.044)+lips*vec3(.083,-.082,-.028));
  float beard=0.;
  if(riderIndex==0){
    float jaw=(1.-smoothstep(1.507,1.53,y-.38*x))*smoothstep(1.471,1.502,y)*(1.-smoothstep(.066,.098,x));
    float moustache=1.-smoothstep(.62,1.1,length(vec2(x/.049,(y-1.564+.19*x)/.012)));
    beard=frontFace*max(jaw,moustache)*(1.-lips);
    float hairs=texture2D(grain,vec2(x+.56*y,y)*vec2(10.,2.3)).a;
    base*=1.-beard*(.125+strand.a*.48+pores.a*.44+.59*smoothstep(.57,.96,hairs));
  }
  base+=hair*(riderIndex==1?.023:.013);
  base*=1.+hair*(strand.a*.52+fleck.w*.33);
`

// Add a small, shadow-aware lobe to the standard GGX lighting. Red light
// travels farther under skin than blue. A separate broad sheen at grazing
// incidence is strongest on the cloth fibres and along the hair shafts.
export const lighting = `
vec3 riderScatter(vec3 lightDir, vec3 lightRGB, vec3 N, vec3 V, vec3 diffuse,
    float skin, float thin, float fabric, float hair, vec3 strandAxis) {
  float nl=dot(N,lightDir);
  vec3 width=vec3(.37,.19,.11);
  vec3 wrap=max(vec3(0.),vec3(nl)+width)/((1.+width)*(1.+width));
  float back=pow(saturate(dot(V,-lightDir)),3.)*saturate(.32-nl);
  vec3 scatter=diffuse*(skin*.68*(wrap-max(nl,0.))+thin*back*vec3(.6,.135,.046))*RECIPROCAL_PI;
  vec3 H=normalize(V+lightDir);
  float nh=saturate(dot(N,H));
  float nv=saturate(dot(N,V));
  float grazing=pow(1.-nv,3.);
  float nap=(.32+.68*grazing)*(1.-nh*nh)*saturate(nl+.24);
  vec3 clothLight=fabric*nap*(.042+.085*sqrt(diffuse));
  vec3 T=normalize(strandAxis-N*dot(N,strandAxis)+.0001);
  float th=dot(T,H);
  float streak=exp(-28.*(th+.09)*(th+.09));
  vec3 highlight=hair*(.038+.112*streak)*(.25+.75*grazing)*saturate(nl+.4)*(.54+sqrt(diffuse));
  return lightRGB*(scatter+clothLight+highlight);
}
`

// Signed change in surface normal between adjacent vertices. Wash the raised
// edges of denim, darken the valleys of folds, leave skin and print alone.
export function wearMap(geo) {
  const { position: p, normal: n } = geo.attributes
  const curve = new Float32Array(p.count),
    count = new Uint16Array(p.count)
  const triangles = geo.index.array
  for (let k = 0; k < triangles.length; k++) {
    const a = triangles[k],
      b = triangles[k % 3 === 2 ? k - 2 : k + 1]
    const x = p.getX(a) - p.getX(b),
      y = p.getY(a) - p.getY(b),
      z = p.getZ(a) - p.getZ(b)
    const d = Math.sqrt(x * x + y * y + z * z)
    if (d < 0.0001) continue
    const bend = (x * (n.getX(a) - n.getX(b)) + y * (n.getY(a) - n.getY(b)) + z * (n.getZ(a) - n.getZ(b))) / d
    curve[a] += bend
    curve[b] += bend
    count[a]++
    count[b]++
  }
  for (let k = 0; k < p.count; k++) curve[k] = T.MathUtils.clamp((3.4 * curve[k]) / (count[k] || 1), -1, 1)
  geo.setAttribute('wear', new T.BufferAttribute(curve, 1))
}

export const tailoring = `
  float hem=y-(riderIndex==0?.79:riderIndex==1?1.139:.807);
  float crease=clamp(ridge,-1.,1.);
  float denim=1.-smoothstep(-.105,-.036,hem);
  base*=1.+fabric*crease*(.21+.22*denim);
  base+=fabric*max(0.,crease)*vec3(.011,.012,.013)*(.45+denim);
  // Twin lines of topstitching around each shirt's hem. Measure the pixel
  // footprint before repeating the thread so distant riders don't crawl.
  float hemAA=max(.0004,fwidth(y));
  float stitches=1.-smoothstep(.0006,.0011+hemAA,min(abs(hem),abs(hem-.005)));
  stitches*=1.-smoothstep(.001,.006,hemAA);
  float thread=.7+.3*sin(rest.x*1285.);
  base+=.056*fabric*stitches*thread*(1.-smoothstep(.17,.22,x));

  // The sleeve patterns run perpendicular to the upper arm in the bind pose.
  float seam=riderIndex==0 ? y-.93*x-1.003 : y-.84*x-1.128;
  float cuff=smoothstep(.18,.211,x)*fabric;
  float aa=max(.0007,fwidth(seam)*.58);
  float band=1.-smoothstep(.006,.006+aa,abs(seam-.015));
  float piping=1.-smoothstep(.0017,.0017+aa,abs(seam-.031));
  if(persona==1){
    float jersey=smoothstep(.054,.19,base.r-base.b);
    float stripe=1.-smoothstep(.029,.029+aa,abs(seam-.044));
    // Plum raglan panels and a cream chevron follow the rounded shoulder.
    float raglan=x-.48*(1.44-y)-.088;
    float edge=max(.001,fwidth(raglan)*.52);
    float shoulder=smoothstep(.079,.087,x)*smoothstep(1.34,1.38,y)*(1.-smoothstep(1.45,1.47,y));
    float body=max(fabric,shoulder)*jersey*smoothstep(1.133,1.15,y)*(1.-smoothstep(1.46,1.48,y));
    float contrast=max(stripe*cuff,body*smoothstep(0.,edge,raglan));
    base=mix(base,vec3(.046,.013,.078)*(.74+.36*base.r+.25*crease),contrast);
    float trim=min(abs(raglan+.009),abs(hem-.021));
    base=mix(base,vec3(.99,.83,.6)*(.81+.2*crease),body*(1.-smoothstep(.004,.004+edge,trim)));
    base=mix(base,vec3(.99,.83,.6)*(.74+.31*base.r),jersey*cuff*(.97*band+.85*piping));
    float wash=(1.-smoothstep(.32,.882,y))*fabric;
    base=mix(base,base*vec3(.23,.25,.43)+.012*max(0.,ridge),wash*.94);
  } else if(riderIndex==0){
    float edge=abs(seam-.057);
    float stripe=1.-smoothstep(.017,.017+aa,edge);
    base=mix(base,vec3(.95,.136,.015)*(.9+.2*crease),cuff*stripe);
    base=mix(base,vec3(.92,.76,.53),cuff*piping*.87);
  } else if(riderIndex==2) {
    float ribbing=(1.-smoothstep(.016,.024,abs(hem-.005)))*(1.-smoothstep(.002,.005,fwidth(rest.x)));
    base*=1.+ribbing*fabric*.17*sin(rest.x*1520.);
    // Curved, staggered racing stripes wrap each arm above the elbow.
    float sleeve=x-.42*(y-1.29)+.08*(z+.08);
    float filterW=max(.0007,.58*fwidth(sleeve));
    float outer=smoothstep(.26,.284,x)*smoothstep(1.06,1.11,y)*fabric;
    float pair=min(abs(sleeve-.385),abs(sleeve-.415)+.009);
    float trims=1.-smoothstep(.016,.016+filterW,pair);
    base=mix(base,vec3(.55,.96,.082)*(.78+.2*crease),outer*trims);
    float shadow=1.-smoothstep(.017,.017+filterW,abs(sleeve-.344));
    base=mix(base,vec3(.053,.098,.83)*(.79+.28*crease),outer*shadow*.87);
  }
`
