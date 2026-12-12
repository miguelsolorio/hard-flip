import * as T from 'three'

// Keep the park, sky and moving skater in linear light until the final resolve.
// A matched pair of depth samples cancels on flat slopes. Paired samples that
// face each other darken concave joints, seams, and the ground under objects.
export function createFinish(renderer, location) {
  if (!renderer.extensions.has('EXT_color_buffer_float')) return
  const gl = renderer.getContext()
  const counts = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)
  const samples = counts?.find((n) => n <= 4) || 0
  const size = new T.Vector2()
  const target = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    samples,
  })
  const uniforms = {
    picture: { value: target.texture },
    depthMap: { value: target.depthTexture },
    texel: { value: new T.Vector2() },
    planes: { value: new T.Vector2() },
    scale: { value: 1 },
    night: { value: location === 2 ? 1 : 0 },
  }
  const pass = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying vec2 st;
      void main(){
        st=uv;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader: `
      varying vec2 st;
      uniform sampler2D picture,depthMap;
      uniform float scale,night;
      uniform vec2 texel,planes;
      float depthAt(vec2 uv) {
        float z=texture2D(depthMap,uv).x;
        return planes.x*planes.y/mix(planes.y,planes.x,z);
      }
      float horizon(vec2 d, float z, float r, float limit) {
        float h=z-depthAt(st+d);
        // Ignore unrelated distant silhouettes at depth discontinuities.
        return h*inversesqrt(h*h+r*r)*(1.-smoothstep(limit*.32,limit,abs(h)));
      }
      float shade(vec2 d, float z){
        float r=length(d)*scale*z;
        vec2 uv=d*texel;
        float limit=.18+r*4.;
        return max(0.,horizon(uv,z,r,limit)+horizon(-uv,z,r,limit)-.079);
      }
      vec3 glare(vec2 v) {
        vec3 s=texture2D(picture,st+texel*v).rgb;
        float peak=max(max(s.r,s.g),s.b);
        return min(s,vec3(4.))*smoothstep(.74,1.65,peak);
      }
      void main(){
        float z=depthAt(st);
        vec3 col=texture2D(picture,st).rgb;
        float occlusion=0.;
        if(z<36.){
          float r=clamp(.07/(z*scale),2.,16.);
          occlusion+=shade(vec2(1.,0.)*r,z);
          occlusion+=shade(vec2(0.,1.)*r,z);
          occlusion+=shade(vec2(.32,.32)*r,z);
          occlusion+=shade(vec2(-.32,.32)*r,z);
          occlusion+=shade(vec2(1.4,.62)*r,z);
          occlusion+=shade(vec2(-.62,1.4)*r,z);
          col*=1.-min(.37,.093*occlusion)*(1.-smoothstep(18.,36.,z));
        }
        vec3 glow=glare(vec2(2.,0.))+glare(vec2(-2.,0.))+glare(vec2(0.,2.))+glare(vec2(0.,-2.));
        glow+=glare(vec2(4.,3.))+glare(vec2(-4.,-3.))+glare(vec2(3.,-4.))+glare(vec2(-3.,4.));
        col+=glow*mix(.008,.019,night);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), pass)
  quad.frustumCulled = false
  const lens = new T.Camera()
  return {
    render(scene, camera, tier) {
      if (tier >= 2) {
        renderer.render(scene, camera)
        return
      }
      renderer.getDrawingBufferSize(size)
      target.setSize(size.x, size.y)
      uniforms.texel.value.set(1 / size.x, 1 / size.y)
      uniforms.planes.value.set(camera.near, camera.far)
      uniforms.scale.value = 2 / (size.y * camera.projectionMatrix.elements[5])
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
      renderer.render(quad, lens)
    },
    dispose() {
      quad.geometry.dispose()
      pass.dispose()
      target.dispose()
    },
  }
}
