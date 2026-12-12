// Calibrated in the unposed mesh, in millimetres. Each pair has a different
// center, corner slant and lid opening. Both eyes follow the head skinning.
export const eyeColor = /* glsl */ `
  float cornea=0., tearLine=0.;
  vec2 eyeMM=vec2(0.);
  float eyePixel=max(.18,length(fwidth(rest.xy))*410.);
  float eyeFade=1.-smoothstep(1.3,6.5,eyePixel);
  vec2 eyeDx=dFdx(rest.xy)*1000., eyeDy=dFdy(rest.xy)*1000.;
  if(rest.z>.075 && abs(rest.x)<.07 && rest.y>1.545 && rest.y<1.645){
    float side=sign(rest.x);
    // XY iris center, Z half-width, W upper lid height.
    vec4 fit=riderIndex==0
      ? (side<0.?vec4(-30.2,1623.8,14.3,3.6):vec4(38.,1624.5,13.9,3.8))
      : riderIndex==1
      ? (side<0.?vec4(-41.5,1569.4,14.,3.4):vec4(28.3,1570.,13.6,3.3))
      : (side<0.?vec4(-31.,1570.2,13.9,4.2):vec4(35.,1570.8,14.8,4.1));
    eyeMM=rest.xy*1000.-fit.xy;
    float u=eyeMM.x*side/fit.z;
    float h=eyeMM.y-u*(riderIndex==0?1.1:2.45);
    float shape=max(0.,1.-u*u);
    float upper=fit.w*shape+.23;
    float lower=-(riderIndex==2?6.9:6.1)*shape-.45;
    float rim=min((1.-abs(u))*fit.z,min(upper-h,h-lower));
    float aa=.58+min(4.,eyePixel);
    cornea=smoothstep(-aa,aa,rim);
    if(riderIndex==2) {
      // Neutralize electric blue on the scan before blending the lid edge.
      float blue=smoothstep(.004,.075,base.b-base.r);
      base=mix(base,vec3(.138,.073,.057),blue);
    }
    tearLine=exp(-abs(h-lower+.42)*1.95)*shape*eyeFade;
    // Dark lash roots above, narrow warm waterline below.
    float lash=exp(-.7*abs(upper-h+1.))*shape*eyeFade;
    base*=1.-.52*lash;
    base+=vec3(.038,.01,.006)*tearLine;
    if(cornea>0.) {
      float r=length(eyeMM);
      float theta=atan(eyeMM.y,eyeMM.x+.00001);
      vec3 pigment=riderIndex==0?vec3(.082,.04,.017):
                    riderIndex==1?vec3(.071,.024,.011):vec3(.078,.132,.152);
      // Irregular radial fibres fade before they become smaller than a pixel.
      float strands=sin(theta*33.+sin(theta*7.+r*.63))
                   +.75*sin(theta*57.+2.6*sin(theta*11.-r*.37));
      vec3 iris=pigment*(1.+strands*.19*(1.-smoothstep(.12,.61,eyePixel)));
      iris*=.89-.25*eyeMM.y/6.;
      iris=mix(iris,vec3(.013,.009,.009),.85*smoothstep(4.3,6.,r));
      iris=mix(vec3(.004,.002,.003),iris,smoothstep(2.45-aa,2.65+aa,r));
      vec3 white=mix(vec3(.23,.113,.092),vec3(.391,.35,.318),smoothstep(0.,5.,rim));
      vec3 globe=mix(iris,white,smoothstep(6.15-aa,6.25+aa,r));
      globe*=(.48+.52*smoothstep(0.,5.,upper-h))*(riderIndex==1?.72:.94);
      float coverage=riderIndex==2?1.:.6+.37*eyeFade;
      base=mix(base,globe,coverage*cornea);
    }
    if(riderIndex==2) {
      // The scan lost most of the outer brow. The roots grow diagonally
      // at the bridge, flatten along the arch and taper at the temples.
      float t=clamp((eyeMM.x*side+23.)/51.,0.,1.);
      float arch=7.4+8.1*sin(t*2.31)+.48*side;
      float v=eyeMM.y-arch;
      float ends=smoothstep(0.,.16,t)*(1.-smoothstep(.69,1.,t));
      float wave=sin(t*74.+side*2.)*.26+sin(t*19.)*.34;
      float width=3.1-1.3*t;
      float brow=ends*(1.-smoothstep(.15,width+1.,abs(v+wave)));
      float hair=t*195.-v*(3.1+4.7*t)+.14*v*v;
      float tuft=sin(hair+sin(t*104.+v*.3))+.64*cos(hair*.51+side+v*.8+sin(hair*.9));
      brow*=.56+.135*tuft*(1.-smoothstep(.14,.6,eyePixel));
      base=mix(base,vec3(.115,.064,.035),brow*eyeFade);
    }
  }
`

// In the view frame, project the park light onto the corneal cap. Keep one
// narrow glint and a diffuse cool reflection of the sky above the iris.
export const eyeLight = /* glsl */ `
  if(cornea>0. && eyeFade>0.) {
    outgoingLight=max(vec3(0.),outgoingLight-.87*cornea*(reflectedLight.directSpecular+reflectedLight.indirectSpecular));
    vec3 eyeSource=vec3(-.4,.53,.76);
    vec3 eyeRadiance=vec3(1.);
    #if NUM_DIR_LIGHTS > 0
      eyeSource=directionalLights[0].direction;
      eyeRadiance=directionalLights[0].color;
    #endif
    vec2 projected=eyeDx*eyeSource.x+eyeDy*eyeSource.y;
    vec2 glint=projected*(3.8/max(.001,max(length(eyeDx),length(eyeDy))));
    glint.y=clamp(glint.y+.8,.45,2.4);
    float d=length(eyeMM-glint);
    float width=.66+eyePixel;
    float catchlight=exp(-d*d/(width*width))*.55/width;
    float sky=exp(-.55*abs(eyeMM.y-1.2))*(1.-smoothstep(3.,6.,length(eyeMM)));
    vec3 tint=mix(vec3(1.),eyeRadiance/max(.1,max(eyeRadiance.r,max(eyeRadiance.g,eyeRadiance.b))),.61);
    outgoingLight+=cornea*eyeFade*(tint*catchlight*.64+sky*vec3(.011,.016,.023));
  }
  outgoingLight+=tearLine*vec3(.023,.022,.018);
`
