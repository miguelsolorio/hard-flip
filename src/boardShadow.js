import * as T from 'three'

// Contact fades much faster than the broad ambient shadow when an ollie
// separates the trucks from the ground. Dimensions are in board-local metres.
export function boardShadow() {
  const material = new T.ShaderMaterial({
    uniforms: { lift: { value: 0 }, plant: { value: new T.Vector3() }, manual: { value: 0 } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 local;
      void main(){
        local=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 local;
      uniform float lift,manual;
      uniform vec3 plant;
      float falloff(vec2 d,vec2 radius){
        vec2 q=d/radius;
        return exp(-dot(q,q));
      }
      void main(){
        vec2 p=local;
        vec2 patchUV=abs(p)-vec2(.099,.283);
        float wheels=falloff(patchUV,vec2(.035,.048))*exp(-lift*34.);
        wheels*=1.-smoothstep(.0,.24,-manual*p.y);
        float deck=falloff(vec2(p.x,max(0.,abs(p.y)-.25)),vec2(.153,.158));
        float body=falloff(p,vec2(.41,.54));
        float shoe=plant.z*falloff(p-plant.xy,vec2(.086,.183));
        float alpha=.22*body*exp(-lift*1.3)+(.31*deck+.51*shoe)*exp(-lift*6.)+.41*wheels;
        gl_FragColor=vec4(.006,.005,.019,min(.88,alpha));
        #include <colorspace_fragment>
      }`,
  })
  return new T.Mesh(new T.PlaneGeometry(2, 2.8).rotateX(-Math.PI / 2), material)
}
