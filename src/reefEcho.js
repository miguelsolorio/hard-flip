import * as T from 'three'

// A sonar sweep lifts the chart's emblem off the floor. Borrow the animal's
// actual foil, horns and tail, replacing its pigments with a luminous scan.
export function sonarEcho(k, animal) {
  const { ride } = k
  const ghost = animal.clone()
  ghost.name = 'Manta projection'
  const age = { value:0 }
  const material = k.unlit(null, {
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    side:T.DoubleSide, forceSinglePass:true, fog:false, toneMapped:false,
  })
  material.customProgramCacheKey = () => 'sonar-echo'
  material.onBeforeCompile = shader => {
    shader.uniforms.ping = age
    const header = 'uniform float ping; varying vec3 foil;\n'
    shader.vertexShader = header + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      foil = position;
      float u = abs(position.x)*.1;
      float t = 6.2*ping - .13*position.z;
      float angle = .46*u*sin(t-1.9*u);
      transformed.x *= cos(angle);
      transformed.y += abs(position.x)*sin(angle)-u*u*.28;
      float tail = max(0., position.z-4.);
      transformed.x += tail*.13*sin(.88*t-.53*tail);
      transformed.y += tail*.11*cos(t-.42*tail);
    `)
    shader.fragmentShader = header + shader.fragmentShader.replace('#include <color_fragment>', `
      float u = abs(foil.x)*.1;
      float bow = foil.z+3.5-4.55*pow(u,1.35);
      float edge = 1.-smoothstep(.04,.48,bow);
      float ribs = 1.-smoothstep(.03,.14,abs(fract(.83*bow-.66*ping)-.5));
      float sweep = exp(-1.4*abs(foil.z+4.-8.*ping));
      float tail = smoothstep(3.,4.,foil.z);
      vec3 glow = mix(vec3(.012,.49,.72),vec3(.17,1.,.64),sweep+.36*u);
      diffuseColor.rgb = glow + vec3(.4,.52,.55)*edge;
      diffuseColor.a *= .22 + .62*edge + .17*ribs + .27*sweep + .48*tail;
    `)
  }
  // Submit one transparent frame at startup. The program is compiled before
  // the first grind, even if a featured drop-in points away from this rail.
  let cold = true
  material.opacity = 0
  ghost.traverse(mesh => {
    if (!mesh.isMesh) return
    mesh.material = material
    mesh.castShadow = mesh.receiveShadow = mesh.frustumCulled = false
    mesh.onAfterRender = () => {
      mesh.frustumCulled = true
      mesh.onAfterRender = T.Mesh.prototype.onAfterRender
      cold = false
      if (!material.opacity) ghost.visible = false
    }
  })
  k.scene.add(ghost)
  k.animated.push(dt => {
    const t = ride.clock - ride.ping
    if (t < 0 || t >= 2.25) {
      // Physics-only checks never draw a startup frame.
      if (dt > 0) cold = false
      ghost.visible = cold
      return
    }
    ghost.visible = true
    age.value = t
    const up = T.MathUtils.smoothstep(t,0,1.5)
    const fade = T.MathUtils.smoothstep(t,1.53,2.25)
    material.opacity = .59*T.MathUtils.smoothstep(t,0,.27)*(1-fade)
    ghost.scale.setScalar(.31+.072*up)
    ghost.position.set(-3.15*Math.sin(t*1.45),.65+4.05*up,-ride.direction*(.5+14*t))
    ghost.rotation.set(.22+.23*Math.sin(t*2.8), ride.direction>0 ? .1 : Math.PI-.1,
      -.29*Math.sin(t*4.3), 'YXZ')
  })
}
