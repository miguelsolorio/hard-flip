import * as T from 'three'

// Use linear HDR colours for the park lighting pass. The same shaders also
// resolve directly to the canvas when adaptive quality disables that pass.
export function starGlow() {
  const time = { value: 0 }
  const gold = new T.ShaderMaterial({
    uniforms: { time },
    vertexShader: `
      varying vec2 local;
      varying vec3 facet;
      varying float phase;
      uniform float time;
      void main() {
        local = position.xy;
        facet = normal;
        phase = time * 2.6 + modelMatrix[3].x;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 local;
      varying vec3 facet;
      varying float phase;
      void main() {
        // Fold the five points onto one edge to follow both contours.
        float angle = mod(atan(local.x, local.y) + .62832, 1.25664) - .62832;
        float edge = length(local) * dot(vec2(sin(abs(angle)), cos(angle)), vec2(.902, .431));
        float band = smoothstep(.142, .284, edge);
        vec3 gold = mix(vec3(1.1, .21, .002), vec3(1.6, 1.29, .016), band);
        float reflection = .5 + .5 * dot(facet.xy, vec2(sin(phase), cos(phase)));
        vec3 bevel = mix(vec3(.85, .084, .003), vec3(1.9, .92, .04), reflection);
        vec3 light = abs(facet.z) > .99 ? gold : bevel;
        float rim = 1. - smoothstep(.001, .013, min(abs(edge - .142), abs(edge - .284)));
        light += rim * vec3(2.2, 2., .93);
        float sweep = local.x - .45 * local.y - 1.24 * sin(phase * .63);
        light += vec3(3., 2.7, 1.5) * exp(-85. * sweep * sweep);
        gl_FragColor = vec4(light, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })

  const plane = new T.PlaneGeometry(4, 4)
  const halo = new T.ShaderMaterial({
    uniforms: { time },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      uniform float time;
      varying float phase;
      varying float fade;
      varying vec2 p;
      void main() {
        // Expand in view space so the glow never turns edge-on with the bevel.
        vec4 center = modelViewMatrix[3];
        p = position.xy;
        phase = time * 2.6 + modelMatrix[3].x;
        fade = smoothstep(.45, 2., -center.z) * (1. - smoothstep(40., 95., -center.z));
        float scale = length(modelMatrix[0].xyz);
        center.xy += p * scale;
        // Keep the additive plane just behind the tilted face, preserving
        // its screen position and the contrast of the gold edges.
        center.xyz *= 1. + .39 * scale / max(.45, -center.z);
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader: `
      varying float phase;
      varying float fade;
      varying vec2 p;
      float glint(vec2 d) {
        d = abs(d);
        return exp(-12. * (d.x + d.y) - 480. * d.x * d.y);
      }
      void main() {
        float r2 = dot(p,p);
        float pulse = .86 + .14 * sin(phase);
        float glow = .65 * exp(-2.1 * r2) + .26 * exp(-7. * r2);
        float sparks = glint(p) * 2.4;
        for (int i = 0; i < 6; i++) {
          float a = float(i) * 2.4 + phase * .19;
          float beat = .5 + .5 * sin(phase * 1.8 + float(i) * 3.8);
          vec2 pos = vec2(cos(a), sin(a)) * (.81 + .18 * sin(phase + float(i)));
          sparks += 2.8 * beat * beat * glint((p - pos) * (1.55 + .42 * sin(float(i) * 4.)));
        }
        vec3 color = vec3(1.85, .72, .014) * glow * pulse + vec3(3., 2.55, 1.45) * sparks;
        gl_FragColor = vec4(color, fade);
        // The direct path blends after sRGB conversion, which otherwise
        // makes even the very faint tails of the halo look opaque.
        #ifdef TONE_MAPPING
          gl_FragColor.a *= .54 + .4 * smoothstep(.0, .8, sparks);
        #endif
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  return { time, gold, plane, halo }
}
