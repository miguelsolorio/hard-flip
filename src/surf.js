import { Mesh, PlaneGeometry, ShaderMaterial } from 'three'

// Both surfaces sample one run-up line so the wet band follows the retreating
// water. Coordinates are metres, with open water towards negative X.
const coast = `
  uniform sampler2D noiseField;
  uniform float seconds;
  float shoreDistance(vec2 p) {
    return -p.x-161.8 + 1.8*sin(p.y*.083) + .6*sin(p.y*.241);
  }
  float runup(vec2 p) {
    float ripple = texture2D(noiseField, p*.049+seconds*.008).r;
    return shoreDistance(p) + 1.31*sin(seconds*1.31+p.y*.13+1.57*sin(.32*p.y))
      + .59*sin(.39*p.y+seconds*1.74) + (ripple-.5)*1.8;
  }
`

const swells = `
  uniform float seconds;
  varying vec3 world;
  varying vec3 wave;
  void main() {
    vec2 p=position.xz;
    float d=-p.x-161.8;
    float shelf=smoothstep(-4.,8.,d);
    float a=d*.67+seconds*1.69+1.47*sin(p.y*.096+seconds*.26)+.5*sin(p.y*.29);
    float b=d*1.08+seconds*2.31-p.y*.17;
    float c=d*.34+seconds*1.12+.082*p.y;
    float crest=.5+.5*sin(a);
    float swell=.49*crest*crest*crest+.094*sin(b)+.13*sin(c);
    world=position;
    // Keep troughs above the sand until the seabed drops away.
    float floorLimit = -.215*smoothstep(8.5,15.,d);
    world.y=-.35+shelf*max(floorLimit,.018+swell);
    // Slopes of the three crossing swells give continuous lighting over the mesh.
    float slope=.735*crest*crest*cos(a);
    wave=vec3(.67*slope+.102*cos(b)+.044*cos(c),
      .017*cos(b)-.011*cos(c)-slope*(.141*cos(p.y*.096+seconds*.26)+.145*cos(p.y*.29)),crest);
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }
`
const ocean =
  coast +
  `
  uniform vec3 lightDir;
  varying vec3 world;
  varying vec3 wave;
  void main() {
    vec2 p=world.xz;
    float d=runup(p);
    if(d<0.) discard;
    vec3 view=normalize(cameraPosition-world);
    float range=length(cameraPosition-world);
    float deep=smoothstep(0.,52.,d);
    vec2 wind=seconds*vec2(-.037,.013);
    float chop=texture2D(noiseField,p*vec2(.116,.043)+wind).r;
    float crosswind=texture2D(noiseField,p.yx*vec2(.076,.18)-wind.yx*.74).r;
    float variation=texture2D(noiseField,p*.012+wind*.18).r;
    vec2 ripple=vec2(chop-.5,crosswind-.5);
    vec2 slope=wave.xy*smoothstep(.0,7.,d)+ripple*.84;
    vec3 normal=normalize(vec3(slope.x,1.,slope.y));
    float facing=clamp(dot(normal,view),.0,1.);
    float fresnel=.04+.68*pow(1.-facing,5.);
    vec3 shallow=mix(vec3(.29,.58,.52),vec3(.019,.408,.416),smoothstep(.0,6.,d));
    vec3 water=mix(shallow,vec3(.008,.089,.19),deep);
    water*=.65+.66*variation+.3*wave.z;
    vec3 sky=mix(vec3(.315,.534,.695),vec3(.039,.21,.46),smoothstep(.0,.68,reflect(-view,normal).y));
    vec3 color=mix(water,sky,fresnel*.66);
    float sparkle=max(.0,dot(normal,normalize(lightDir+view)));
    color+=vec3(1.,.89,.72)*(1.55*pow(sparkle,172.)+.15*pow(sparkle,23.));
    // Let the crest break in patches. The thin receding sheet of foam
    // persists on the shore between successive wave fronts.
    float lace=texture2D(noiseField,p*.34+wind*1.6).r;
    float whitecap=smoothstep(.96,1.16,wave.z+.45*(chop-.39)+.41*(variation-.45));
    float breaker=whitecap*(1.-smoothstep(7.,33.,d)) * smoothstep(.5,4.,d);
    float fringe=1.-smoothstep(.12,1.85,d+1.67*(lace-.5));
    float froth=clamp(breaker+fringe+.21*(1.-deep)*smoothstep(.66,.83,lace),.0,1.);
    color=mix(color,vec3(.91,.985,.99)*(.77+.4*lace),froth);
    float sunPath=distance(normalize(view.xz),-normalize(lightDir.xz));
    vec3 farSea=vec3(.119,.262,.375)+vec3(1.,.84,.61)*.31*exp(-sunPath*12.);
    color=mix(color,farSea,smoothstep(72.,420.,range));
    gl_FragColor=vec4(color,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export function addSurf({ rect, scene, lit, register, assets, skyUniforms }) {
  const { seconds, noiseField, lightDir } = skyUniforms
  const sand = lit(assets.grit)
  sand.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { seconds, noiseField })
    shader.vertexShader =
      'varying vec2 beach;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nbeach=position.xz;')
    shader.fragmentShader =
      coast +
      'varying vec2 beach;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      float grain=texture2D(map,beach*.12).r;
      float dune=texture2D(noiseField,beach*.013).r;
      float streak=texture2D(noiseField,beach*vec2(.15,.028)).r;
      float ripple=sin(18.*beach.x+streak*13.+dune*29.);
      float wet=smoothstep(-5.7,-.3,shoreDistance(beach)+streak);
      vec3 sandColor=mix(vec3(.69,.485,.277),vec3(.335,.218,.125),wet);
      sandColor*=.58+.39*grain+.30*dune+.20*streak+.055*ripple;
      float gloss=smoothstep(-2.8,.0,runup(beach));
      diffuseColor.rgb=mix(sandColor,vec3(.44,.53,.55),.53*gloss);
    `,
      )
  }
  rect(165, -0.37, 0, 670, 1200, 0xffffff, sand)

  // Concentrate vertices on the breakers. Expand both axes towards the
  // horizon where the wave relief is subpixel.
  const grid = new PlaneGeometry(1, 1, 124, 206)
  const pos = grid.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) + 0.5,
      v = pos.getY(i) * 2
    pos.setXYZ(i, -154 - 60 * u - 448 * u ** 6, 0, 224 * v + 446 * v ** 11)
  }
  const sea = new Mesh(
    grid,
    register(
      new ShaderMaterial({
        uniforms: { seconds, noiseField, lightDir },
        vertexShader: swells,
        fragmentShader: ocean,
      }),
    ),
  )
  sea.name = 'Pacific surf'
  scene.add(sea)
}
