import * as T from 'three'

// One mipmapped sheet per outfit. The top square is the back print, and
// the smaller squares underneath it follow the outside of each trouser leg.
export function silkscreen(index) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 768
  const g = canvas.getContext('2d')
  // Store linear values in the drawing buffer. WebGL multiplies the encoded
  // bytes by alpha on upload, so doing that to sRGB would darken the edges
  // once decoded. Linear pigment and coverage now shrink together in mips.
  const dye = (hex) => '#' + new T.Color(hex).getHexString(T.LinearSRGBColorSpace)
  const bone = dye(0xfff0cc),
    ink = dye(0x1a102a),
    orange = dye(0xff6621),
    amber = dye(0xffae27)
  const lime = dye(0xc8fe47),
    blue = dye(0x4684ff),
    ice = dye(0x95f6ff),
    violet = dye(0x975dfa)

  function shape(color, d, outline, weight) {
    const path = new Path2D(d)
    if (outline) {
      g.lineWidth = weight
      g.strokeStyle = outline
      g.stroke(path)
    }
    g.fillStyle = color
    g.fill(path, 'evenodd')
  }
  function label(color, word, size, y, width, outline, weight) {
    g.font = 'italic 900 ' + size + 'px Arial, sans-serif'
    g.textAlign = 'center'
    if (outline) {
      g.strokeStyle = outline
      g.lineWidth = weight
      g.strokeText(word, 0, y, width)
    }
    g.fillStyle = color
    g.fillText(word, 0, y, width)
  }
  function ring(color, width, rx, ry = rx, angle = 0) {
    g.beginPath()
    g.ellipse(0, 0, rx, ry, angle, 0, 2 * Math.PI)
    g.lineWidth = width
    g.strokeStyle = color
    g.stroke()
  }
  function star(x, y, r, color, tilt = 0) {
    g.save()
    g.translate(x, y)
    g.rotate(tilt)
    g.scale(r / 50, r / 50)
    shape(color, 'M0 -50 Q5 -6 45 0 Q5 5 0 50 Q-6 5 -45 0 Q-6 -6 0 -50Z')
    g.restore()
  }
  function mirrored(draw) {
    g.save()
    draw()
    g.scale(-1, 1)
    draw()
    g.restore()
  }
  function checks(color, n, s, y) {
    g.fillStyle = color
    for (let j = 0; j < n; j++) g.fillRect((j - n / 2) * s, y + (j % 2) * s, s, s)
  }
  g.save()
  g.translate(256, 256)
  if (index === 0) {
    // Kai. A burning wheel, hand-cut wings and a chipped bone-white skull.
    g.rotate(-0.085)
    ring(orange, 31, 146)
    ring(amber, 5, 167)
    mirrored(() => {
      shape(
        orange,
        'M46 107 Q209 67 218 -58 Q184 -20 171 -41 Q243 -91 216 -174 Q190 -117 157 -132 Q171 -172 127 -223 Q151 -146 90 -148 L49 -60Z',
      )
      shape(amber, 'M94 30 Q161 19 196 -16 L166 -17 Q200 -56 207 -111 Q170 -63 136 -100 L87 -77Z')
      shape(bone, 'M101 -69 L223 -107 173 -60 203 -63 126 -16Z M123 -3 L183 -26 140 11Z')
    })
    label(bone, 'HARD FLIP', 77, -115, 388, ink, 13)
    shape(orange, 'M35 53 L-93 165 -26 154 -83 237 104 108 37 114 82 59Z', ink, 13)
    shape(amber, 'M4 84 L-53 144 1 133 -44 203 76 120 22 126 56 78Z')
    shape(
      bone,
      'M-101 -77 Q-76 -111 -14 -106 Q73 -112 99 -79 L120 -28 99 13 96 41 65 50 45 89 25 91 19 63 11 96 -7 96 -10 62 -19 93 -39 85 -40 64 -50 79 -62 53 -94 45 -96 21 -119 -24Z',
      ink,
      15,
    )
    mirrored(() => {
      shape(ink, 'M91 -45 L23 -18 Q12 12 58 10 Q93 7 91 -45 M67 27 L40 34 29 51Z')
      shape(orange, 'M79 -29 L29 -14 Q65 4 79 -29Z')
    })
    shape(ink, 'M0 1 L15 39 0 32 -16 39Z')
    shape(orange, 'M-12 -105 L28 -104 9 -83 35 -83 -19 -38 -3 -69 -35 -69Z')
    star(-171, 104, 45, bone)
    star(157, 121, 30, amber)
  } else if (index === 1) {
    // Nova. Offset varsity tackle twill with a racing stripe behind the number.
    shape(ink, 'M-238 -127 L238 -95 237 -28 -238 -61Z')
    shape(bone, 'M-238 -143 L238 -111 238 -105 -238 -137Z M-238 -49 L237 -16 237 -10 -238 -42Z')
    label(ink, 'NOVA', 112, -118, 301, bone, 9)
    for (const s of [-1, 1]) star(s * 191, -156, 38, bone, 0.13)
    g.transform(0.93, 0, -0.1, 1, 0, 0)
    for (const d of [
      'M-194 -79 L-33 -79 -3 -47 -3 160 -35 193 -195 193 -222 165 -222 -48Z M-144 -16 L-144 129 -84 129 -84 -16Z',
      'M23 -79 H214 V-24 L117 193 H29 L131 -12 H23Z',
    ]) {
      g.save()
      g.translate(5, 16)
      shape(ink, d, ink, 18)
      g.restore()
      shape(bone, d, ink, 19)
      shape(bone, d, amber, 6)
    }
  } else if (index === 2) {
    // Axel. A gas giant with an eye cut through its cloud bands.
    g.rotate(-0.26)
    ring(ice, 4, 159)
    ring(lime, 7, 145)
    g.save()
    g.beginPath()
    g.arc(0, 0, 134, 0, Math.PI * 2)
    g.clip()
    g.fillStyle = blue
    g.fillRect(-140, -140, 280, 280)
    for (let j = -4; j <= 4; j++) {
      g.save()
      g.translate(0, 32 * j)
      shape(j % 2 ? violet : ice, 'M-170 1 C-62 -58 86 31 160 -16 L160 -7 C86 49 -62 -22 -170 9Z')
      g.restore()
    }
    g.restore()
    ring(bone, 11, 228, 38, -0.13)
    shape(
      lime,
      'M-196 31 Q-144 25 -108 -33 Q-114 -8 -78 -23 Q-40 -120 71 -92 Q36 -80 39 -52 Q97 -83 151 -54 Q119 -45 106 -16 L198 -11 Q101 -5 68 57 Q50 29 31 77 Q14 53 -10 83 Q-92 65 -95 24Z',
      ink,
      10,
    )
    shape(ink, 'M-94 10 Q-7 -66 99 -18 Q12 61 -94 10Z')
    star(5, -6, 56, bone)
    star(-175, 68, 40, ice)
    star(166, -87, 54, bone)
    star(-144, -119, 28, lime)
    label(lime, 'ORBITAL', 56, 210, 238, ink, 8)
  } else if (index === 3) {
    // Luz. The overnight maintenance crew's reflective uniform patch.
    shape(ink, 'M-181 -154 H181 V104 L0 209 -181 104Z', orange, 21)
    shape(bone, 'M-62 -136 A65 65 0 0 0 63 -136 Q0 -77 -62 -136Z')
    star(8, -144, 40, amber)
    mirrored(() => {
      shape(orange, 'M71 -80 L155 -131 V-111 L71 -71Z M83 -66 L156 -96 V-79Z')
    })
    label(orange, 'NIGHT', 94, 6, 311)
    label(bone, 'SHIFT', 89, 79, 299)
    checks(orange, 15, 13, 93)
    shape(amber, 'M-18 125 H20 L9 148 H39 L-15 191 0 159 -33 159Z')
  } else {
    // Echo. Double-exposed film winding through an iris.
    g.rotate(-0.17)
    ring(ice, 10, 182)
    for (let j = 0; j < 7; j++) {
      shape(j % 2 ? ice : bone, 'M0 -169 Q69 -171 127 -110 L-42 -109Z')
      g.rotate((Math.PI * 2) / 7)
    }
    shape(ink, 'M-229 -74 H229 V82 H-229Z')
    label(violet, 'ECHO', 123, 58, 419)
    label(bone, 'ECHO', 123, 43, 419)
    for (const y of [-71, 65]) {
      g.fillStyle = ice
      for (let x = -217; x <= 212; x += 27) g.fillRect(x, y, 14, 10)
    }
    star(-157, -130, 53, ice)
    star(168, 140, 34, bone)
  }
  g.restore()

  for (const side of [0, 1]) {
    g.save()
    g.translate(128 + side * 256, 640)
    if (index === 0) {
      if (side === 0) {
        shape(ink, 'M-87 -75 Q-97 -112 -47 -115 L69 -114 Q92 -105 87 -75 L53 -18 Q-24 -10 -76 -23Z')
        checks(bone, 10, 14, -104)
        shape(
          orange,
          'M-72 -68 Q12 -36 -7 89 Q-19 36 -68 21 Q20 46 -76 -18 Q-32 -14 -45 -51Z M-30 -68 Q36 -58 20 -8 Q69 2 35 72 Q31 101 49 118 Q-7 85 9 40 Q24 -2 -30 -68Z M35 -68 H75 Q91 -43 66 -19 Q45 -8 84 18 Q41 6 47 -25Z',
          ink,
          7,
        )
      } else {
        checks(ink, 10, 12, -105)
      }
    } else if (index === 1) {
      // The shooting-star embroidery trails from the pocket to the cuff.
      g.scale(side ? -1 : 1, 0.34)
      shape(orange, 'M-35 -165 Q88 -11 -36 304 Q120 48 -16 -165Z', ink, 9)
      shape(amber, 'M-11 -157 Q101 -2 7 198 Q120 29 9 -164Z')
      star(-24, -178, 116, ink, -0.18)
      star(-24, -178, 100, bone, -0.18)
      star(-24, -178, 65, orange, -0.18)
      star(61, -249, 39, amber)
      star(67, -124, 30, bone)
      star(-46, 231, 55, bone)
      star(-12, 307, 25, amber)
    } else if (index === 2) {
      star(8, -77, 40, lime, 0.09)
      star(-43, -59, 22, ice)
      shape(blue, 'M-13 -46 Q-69 -9 11 92 Q-13 8 61 -65 Q-8 -31 -23 7Z')
      shape(lime, 'M33 -45 Q-23 29 63 116 Q-11 73 -7 5Z')
    } else if (index === 3) {
      shape(ink, 'M-88 -96 H88 V22 L0 63 -88 22Z', orange, 11)
      label(bone, side ? '88' : 'HF', 96, -9, 134)
      checks(amber, 8, 11, 6)
    } else {
      g.rotate(side ? 0.11 : -0.11)
      shape(ink, 'M-55 -117 H55 V117 H-55Z')
      for (let j = -1; j < 2; j++) {
        g.fillStyle = j ? ice : violet
        g.fillRect(-39, j * 75 - 34, 78, 68)
        star(0, j * 75, 31, ink)
      }
      g.fillStyle = bone
      for (let j = -110; j < 110; j += 16) {
        for (const x of [-51, 44]) g.fillRect(x, j, 7, 9)
      }
    }
    g.restore()
  }

  // Fine cracks, worn pigment and pulls across the grain.
  let seed = 2083
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  g.globalCompositeOperation = 'destination-out'
  for (let j = 0; j < 8700; j++) {
    g.globalAlpha = rand() * 0.86
    g.fillRect(rand() * canvas.width, rand() * canvas.height, 1 + rand() ** 4 * 9, 0.5 + rand() * 2)
  }
  const print = new T.CanvasTexture(canvas)
  print.colorSpace = T.LinearSRGBColorSpace
  print.premultiplyAlpha = true
  print.anisotropy = 4
  return print
}

// The leg axes differ between the three scans. Project each
// applique obliquely, onto just the outward-facing half of the trouser leg.
// Use a single atlas lookup for either panel. All coordinates are in metres
// before skinning so no image moves over the body as the solver twists it.
export const applyInks = /* glsl */ `
  vec2 panelUV=vec2(-rest.x,y-panel.x)/panel.yz+.5;
  float pane=1.-smoothstep(panel.w-.048,panel.w,z);
  if(riderIndex==1) pane*=1.-hair;
  vec2 size=vec2(1.,2./3.);
  vec2 offset=vec2(0.,1./3.);
  if(y<.81) {
    vec2 axis=vec2(.112,-.008);
    if(riderIndex==1) axis=vec2(.171-.22*(y-.61),.005);
    if(riderIndex==2) axis=vec2(.134-.13*(y-.61),-.042);
    vec2 radial=vec2(x,z)-axis;
    float outseam=dot(radial,vec2(.86,-.51));
    float across=dot(radial,vec2(.51,.86));
    panelUV=vec2(-sign(rest.x)*across/.195,(y-.607)/.316)+.5;
    if(riderIndex==1) {
      across=dot(radial,vec2(-.09,.996));
      outseam=radial.x;
      panelUV=vec2(-sign(rest.x)*(across-.018)/.12,(y-.602)/.143)+.5;
      if(persona==1) {
        across=dot(vec2(radial.x,z+.06-.12*y),vec2(.34,.94));
        panelUV=vec2(-sign(rest.x)*across/.209,(y-.494)/.622)+.5;
      }
    }
    pane=smoothstep(.024,.062,outseam);
    size=vec2(.5,1./3.);
    offset=vec2(.5*step(0.,rest.x),0.);
  }
  vec4 mark=texture2D(silk,offset+panelUV*size);
  float border=max(abs(panelUV.x-.5),abs(panelUV.y-.5));
  float coverage=pane*(1.-smoothstep(.475,.5,border));
  float printMask=mark.a*coverage;
  vec3 pigment=mark.rgb*(.78+.36*sqrt(max(base.r,base.b))+.18*crease);
  base=base*(1.-.96*printMask)+pigment*(.96*coverage);
`
