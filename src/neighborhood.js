import { roofTiles } from './roofTiles.js'
import { addShore } from './beach.js'
import { Group } from 'three'

// The last row of buildings and the waterline disappear into the same haze
// as the far skyline. All dimensions and UV repeats here are in world space.
const sides = [-1, 1]
const { PI, sin, cos } = Math
const tile = (u, v) => [
  [0, 0],
  [u, 0],
  [u, v],
  [0, v],
]

function facades({ index, canvas, lit, rand, pick }) {
  const night = index === 2
  const coast = index === 0
  const rooms = Array.from({ length: 144 }, () => ({
    light:
      rand() < [0, 0.17, 0.58][index]
        ? pick(night ? ['#ffe1a1', '#c0e9ff', '#fff1dd', '#6a8bb4', '#ffd2ab'] : ['#ffa661', '#ffe0aa'])
        : null,
    blind: rand() < 0.43 ? Math.floor(rand() * 56) : 0,
    reflection: pick(['#62869c', '#466589', '#334659', '#91a8b5']),
  }))
  function paint(emission) {
    return canvas(
      1152,
      1152,
      (g, w, h) => {
        g.fillStyle = emission ? '#000' : '#dedad1'
        g.fillRect(0, 0, w, h)
        if (!emission) {
          for (let y = 0; y < h; y += 6) {
            for (let x = (y % 12) - 12; x < w; x += 14) {
              g.fillStyle = 'rgba(55,35,25,' + rand() * (index === 1 ? 0.28 : 0.08) + ')'
              g.fillRect(x, y, 13, 5)
            }
          }
        }
        rooms.forEach(({ light, blind, reflection }, i) => {
          const x = (i % 12) * 96,
            y = Math.floor(i / 12) * 96
          const gap = coast ? 13 : night ? 5 : 16
          const width = 96 - 2 * gap
          g.save()
          g.translate(x + gap, y + 13)
          if (!emission) {
            g.fillStyle = '#3025345c'
            g.fillRect(-gap, -13, 96, 5)
            g.fillRect(-4, 70, width + 8, 10)
            g.fillStyle = '#282636'
            g.fillRect(-3, -4, width + 6, 74)
            g.fillStyle = '#f5ede1'
            g.fillRect(-5, 69, width + 10, 4)
          }
          if (!emission || light) {
            const glass = g.createLinearGradient(0, 0, 0, 68)
            glass.addColorStop(0, emission ? light : reflection)
            glass.addColorStop(1, emission ? '#794535' : '#11182b')
            g.fillStyle = glass
            g.fillRect(0, 0, width, 68)
            g.fillStyle = emission ? '#000' : '#25212c'
            for (let j = 1; j < 3; j++) g.fillRect((width * j) / 3 - 1, 0, 2, 68)
            g.fillRect(0, 19, width, 3)
            g.fillStyle = emission ? '#070409bc' : '#beb6a897'
            g.fillRect(0, 0, width, blind)
            // Alternate curtains, blinds and low furniture in the lit rooms.
            g.fillStyle = '#100d2380'
            if (i % 3 === 1) {
              g.fillRect(0,0,width*.14,68)
              g.fillRect(width*.84,0,width*.16,68)
            }
            if (i % 4 !== 1) {
              g.fillRect(3,60,width*.56,8)
              g.fillRect(7,49,13,11)
              g.fillRect(width-16,54,8,14)
            }
            for (let k=2;k<blind;k+=4) g.fillRect(0,k,width,1)
            g.fillStyle = '#090a1644'
            g.fillRect(0, 0, width, 7)
          }
          g.restore()
        })
      },
      true,
    )
  }
  const walls = lit(paint(false))
  if (!coast) {
    walls.emissiveMap = paint(true)
    walls.emissive.setScalar(night ? 1.25 : 0.72)
  }
  return walls
}

export function addNeighborhood(kit) {
  const { index, box, rod, panel, rect, lit, light, canvas, glow, rand, pick } = kit
  const night = index === 2,
    coast = index === 0
  const walls = facades(kit)
  const clay = coast && roofTiles(kit)
  const trim = lit(null)
  const lobby = coast && lit(canvas(1536,256,g => {
    const sky = g.createLinearGradient(0,0,0,256)
    sky.addColorStop(0,'#142330')
    sky.addColorStop(.3,'#6699af')
    sky.addColorStop(.61,'#234155')
    sky.addColorStop(1,'#132230')
    g.fillStyle = sky
    g.fillRect(0,0,1536,256)
    for (let i=0;i<12;i++) {
      const x=i*128
      g.fillStyle = '#fff0c9'
      g.fillRect(x,0,5,256)
      g.fillRect(x+21,31,85,5)
      g.fillRect(x,61,128,5)
      if (i===5 || i===6) {
        g.fillRect(x+1,236,126,17)
        g.fillRect(x+(i===5?107:18),129,6,51)
      } else if (i===3 || i===10) {
        g.fillStyle = '#fff2d5'
        g.fillRect(x+18,85,94,111)
        g.fillStyle = i===3?'#bb5736':'#267483'
        g.fillRect(x+24,91,82,99)
        g.fillStyle = '#ffe199'
        g.beginPath()
        g.arc(x+65,129,25,0,2*PI)
        g.fill()
        g.fillRect(x+34,166,62,6)
      } else {
        g.fillStyle = '#9b8060'
        g.fillRect(x+2,197,126,59)
        for (let n=0;n<5;n++) {
          g.fillStyle = ['#386059','#f5e2ac','#c95e32','#162942'][(i+n)%4]
          g.fillRect(x+10+22*n,156+n*5,16,41-n*5)
        }
        g.fillStyle = '#c3e2f424'
        g.beginPath()
        g.moveTo(x+6,0)
        g.lineTo(x+51,0)
        g.lineTo(x+126,127)
        g.lineTo(x+126,202)
        g.fill()
      }
    }
  },true))
  const palette = [
    [0xffefcb, 0x9addd5, 0xffad88, 0xe9bc74, 0xf1e7d8],
    [0x854e44, 0x9e6350, 0x814737, 0x866f63, 0x485261, 0x5f6973],
    [0x434570, 0x353756, 0x576487, 0x404a63, 0x525062],
  ][index]
  const roof = [0x876d61, 0x3f3840, 0x24273e][index]
  const neons = [0xff4066, 0x28d9ff, 0xffab41, 0xff409d]
  let lastSign = -1
  const signage =
    night &&
    kit.unlit(
      canvas(512, 512, (g) => {
        g.font = 'bold 79px sans-serif'
        g.textAlign = 'center'
        g.fillStyle = '#fff'
        ;['音楽', '映画', '百貨店', 'ホテル'].forEach((word, i) => {
          for (let j = 0; j < word.length; j++) g.fillText(word[j], i * 128 + 64, 113 + j * 136, 108)
        })
      }),
      { alphaTest: 0.4 },
    )

  // Orient each block towards the park, keeping the side elevations and
  // parapets visible as the chase camera moves past the ends of the streets.
  function block(x, z, angle, w, d, top, distant) {
    const c = cos(angle),
      s = sin(angle)
    const p = (u, y, v) => [x + u * c - v * s, y, z + v * c + u * s]
    const beam = (u, y, v, a, h, b, color, mat = trim) =>
      box(...p(u, y, v), Math.abs(c) > 0.5 ? a : b, h, Math.abs(c) > 0.5 ? b : a, color, mat)
    const base = coast ? -0.4 : -26
    const tint = pick(palette)
    const floors = Math.max(1, Math.round((top - base) / 3.45))
    const spacing = (coast ? 2.65 : 2.1) + rand() * 1.32
    const u = Math.floor(rand() * 12) / 12,
      v = Math.floor(rand() * 12) / 12
    const windows = (width) =>
      tile(Math.round(width / spacing) / 12, floors / 12).map(([a, b]) => [a + u, b + v])
    const step = (top-base)/floors
    const style = Math.floor(w*71) % 5
    const hand = Math.floor(d*37) % 2 ? -1 : 1
    const edge = coast ? 0xffefd2 : night ? 0x647699 : 0xc59e7e
    const accent = neons[Math.floor(d*13)%neons.length]

    // Follow one continuous outline for the glass, slab edges, eaves and
    // railing. Each curved corner is a quarter circle tangent to both walls.
    function wing(cx, cz, width, depth, lo, hi, color, radius, segments, balcony, hip = 0) {
      const outline = []
      for (let j=0; j<4; j++) {
        const sx = j===0 || j===3 ? -1 : 1, sz = j<2 ? 1 : -1
        for (let i=0; i<=segments; i++) {
          const a = (2-j-i/segments)*PI/2
          outline.push([sx*(width/2-radius),sz*(depth/2-radius),cos(a),sin(a)])
        }
      }
      const courses = Math.max(1, Math.round((hi-lo)/step))
      const pitch = (hi-lo)/courses
      const coping = coast ? 0xfff3d7 : night ? 0x586388 : edge
      const cap = hip ? (coast ? 0xbc5235 : 0x544754) : roof
      const apex = p(cx,hi+.32+hip,cz)
      let column = u
      for (let j=0; j<outline.length; j++) {
        const at = ([a,b,n,m]) => (y,out=0) => p(cx+a+n*(radius+out),y,cz+b+m*(radius+out))
        const A = at(outline[j]), B = at(outline[(j+1)%outline.length])
        const face = (y,h,out,c,mat=trim,uv) =>
          kit.poly([A(y,out),B(y,out),B(y+h,out),A(y+h,out)],c,mat,uv)
        const slab = (y,out,c) => kit.poly([A(y),B(y),B(y,out),A(y,out)],c,trim)
        const front = j===segments
        const length = Math.hypot(A(0)[0]-B(0)[0], A(0)[2]-B(0)[2])
        const bays = Math.max(1, Math.round(length/spacing))
        const span = j%(segments+1)===segments ? bays/12 : Math.ceil(radius*PI/(2*spacing))/(12*segments)
        const uv = tile(span,courses/12).map(([a,b]) => [column+a,v+b])
        face(lo,hi-lo,0,color,walls,uv)
        column += span
        const lip = hip ? .74 : .37
        slab(hi-.15,lip,roof)
        face(hi-.15,.25,lip,coping)
        face(hi+.1,.22,lip,hip ? cap : color)
        const eave = [A(hi+.32,lip),B(hi+.32,lip),apex]
        if (coast && hip) {
          // Planar UVs keep the tiles at the same scale across rounded hips.
          const [ax,,az]=eave[0], [bx,,bz]=eave[1]
          const len=Math.hypot(bx-ax,bz-az)
          const u=((apex[0]-ax)*(bx-ax)+(apex[2]-az)*(bz-az))/len
          const run=Math.hypot(apex[0]-ax,apex[2]-az,hip)
          kit.poly(eave,0xffffff,clay,[[0,0],[len/3.2,0],[u/3.2,Math.sqrt(run*run-u*u)/3.2]])
        } else kit.poly(eave,cap,trim)
        if (night && style!==2) face(hi-.12,.11,lip+.022,accent,light)
        if (distant) continue
        if (front || j===2*segments+1 || j===4*segments+3) {
          for (let b=0;b<=bays;b++) {
            const [ax,,az]=A(0,.067), [bx,,bz]=B(0,.067)
            const foot = (t,y) => [ax+(bx-ax)*t,y,az+(bz-az)*t]
            const l=b/bays, t=.11/length
            const low=Math.max(lo,-7)
            if (low<hi) kit.poly([foot(l-t,low),foot(l+t,low),foot(l+t,hi),foot(l-t,hi)],edge,trim)
          }
        }
        if (!balcony) {
          for(let i=1;i<courses;i++) {
            const y=lo+i*pitch
            if (y < -6) continue
            slab(y,.21,roof)
            face(y,.18,.21,night ? roof : coping)
          }
          continue
        }
        // Wrap each promenade around both shoulders, returning at the
        // rear corners. The supports meet the slab below at each joint.
        if (j===3*segments+2) continue
        for (let i=1;i<courses;i++) {
          const y=lo+i*pitch
          slab(y,1.22,coping)
          face(y-.18,.18,1.22,coping)
          slab(y-.18,1.22,0xb49d83)
          face(y+.92,.1,1.22,balcony)
          face(y+.31,.055,1.22,coping)
          const a=A(y,1.22), b=B(y,1.22)
          const count=Math.max(1,Math.round(Math.hypot(a[0]-b[0],a[2]-b[2])/.82))
          for(let k=0;k<count;k++) {
            const r=k/count
            const pt=(t,h)=>[a[0]+t*(b[0]-a[0]),y+h,a[2]+t*(b[2]-a[2])]
            kit.poly([pt(r,0),pt(r+.08/count,0),pt(r+.08/count,.96),pt(r,.96)],coping,trim)
          }
        }
      }
    }

    if (coast) {
      const awning = pick([0xe75b38, 0x1b7280, 0xffbd44, 0x366690])
      const penthouse = rand()<.55
      const tileRoof = style===0 || style===3
      const radius = Math.min(w,d)*(style===1 || style===4 ? .39 : .18)
      const face = d/2
      wing(0,0,w,d,base,top,tint,radius,style===0 ? 1 : 4,awning,tileRoof ? 2.35 : 0)
      // Recess the striped storefronts beneath the first balcony, with
      // a pitched fabric canopy and a drop valance following the shop.
      // Stone apron and a recessed joint at the foot of each storefront.
      beam(0,-.29,0,w+1.84,.22,d+3.92,0xcab7a1)
      beam(0,-.14,face+1.88,w+1.77,.091,.17,edge)
      for (let j=-2;j<=2;j++) beam(j*w/5,-.17,face+1,.034,.021,1.95,roof)
      const shop=w-2*radius
      panel(...p(0,1.34,face+.045),shop,2.89,angle,0xffffff,lobby,tile(1,1))
      const count = 2*Math.ceil(shop/1.5)+1
      for (let j=0;j<count;j++) {
        const a=shop*(j/count-.5), b=a+shop/count, color=j%2 ? 0xfff3d4 : awning
        const y=base+step-.24
        kit.poly([p(a,y,face),p(b,y,face),p(b,y-.39,face+1.56),p(a,y-.39,face+1.56)],color,trim)
        panel(...p((a+b)/2,y-.52,face+1.56),b-a,.27,angle,color,trim)
      }
      if (tileRoof) {
        // A separate stair turret projects through the tile roof.
        wing(hand*w*.24,d*.15,w*.33,d*.49,top+.18,top+step+.85,edge,w*.115,2,0,1.58)
      } else {
        const cap = top+step*(penthouse ? 2 : 1)
        wing(hand*w*.13,-d*.06,w*.61,d*.68,top+.22,cap,tint,w*.105,3,0)
        for (let j=-1;j<=1;j++) {
          const a=hand*w*.13+j*.49
          beam(a,cap-.51,d*.28+.19,.21,3.8,.49,edge)
          beam(a,cap+1.44,d*.28+.19,.23,.14,.51,awning)
        }
      }
      return
    }

    // On the city blocks a taller end bay meets a lower brick or glass
    // wing. Keep the middle frontage straight for stairs and projecting signs.
    const lot=w
    const depth = d*(style===1 ? .76 : .92)
    const end = lot*(style===2 ? .5 : .39)
    const rise = step*(distant ? [3,1,4,2,5] : [1,3,2,1,2])[style]
    // Retain the low shoulder below the sunset and the landmark spire.
    const lowView = z < -170 && x < 52 && x > -137
    const crown = top+(lowView ? step : rise)
    const center = hand*(lot-end)/2
    const inset = d*.5-depth*.5+(distant ? .75 : 2.12)
    const radius = Math.min(end,depth)*(night || style===1 ? .39 : .22)
    wing(center,inset,end,depth,base,crown,tint,radius,style%2 ? 4 : 1,0,
      !night && style===3 ? 2.69 : 0)
    const setback = !lowView && (style===0 || style===2 || night && style===4)
    if (setback) {
      wing(center,inset,end*.72,depth*.69,crown+.2,crown+step*2,night ? 0x7884aa : tint,
        radius*.63,2,0,!night && style===2 ? 3.19 : 0)
    }
    if (distant) {
      wing(-hand*end*.45,0,lot-end*.84,d,base,top,tint,Math.min(lot-end*.84,d)*.23,1,0)
      const mast = rand()<.58
      if (mast) {
        const peak=crown+(setback ? step*2 : 0)
        const h=peak+4+rand()*8
        rod(p(center,peak,inset),p(center,h,inset),.24,edge,trim,5,.055)
        beam(center,h,inset,.31,.4,.31,0xff4247,light)
      }
      return
    }
    w=lot-end*.82
    const offset=-hand*(lot-w)/2
    x+=offset*c
    z+=offset*s
    for (const k of sides) {
      panel(...p(0, (top + base) / 2, (k * d) / 2), w, top - base, angle, tint, walls, windows(w))
      panel(...p((k * w) / 2, (top + base) / 2, 0), d, top - base, angle + PI / 2, tint, walls, windows(d))
    }
    beam(0, top, 0, w + 0.55, 0.5, d + 0.55, roof)
    beam(0, top + 0.34, 0, w + 0.8, 0.21, d + 0.8, tint)
    const bays = Math.round(w/spacing), bay = w/bays
    const variant = Math.floor(w*11)%3
    {
      // Model the relief on the park side. Keep the distant elevations
      // inexpensive and let the sill shadows in the atlas carry across them.
      const face = d/2, edge = night ? 0x4e5477 : 0xab8b79
      const blade = (u,y,length,depth) => {
        const pt = (k,b) => p(u+k*length/2,y,face+b)
        kit.poly([pt(-1,0),pt(1,0),pt(1,depth),pt(-1,depth)],edge,trim)
        panel(...p(u,y-.068,face+depth),length,.138,angle,edge,trim)
      }
      for (let j=0;j<floors;j++) {
        const y = top-step*(j+1)
        if (y < -6) continue
        if (night) blade(0,y+step*.114,w,.67)
        else for (let i=0;i<bays;i++)
          blade((i+.5)*bay-w/2,y+step*.14,bay*.781,.32)
      }
      for (let j=1;j<bays;j++) {
        const bottom = Math.max(base,-8)
        beam(j*bay-w/2,(top+bottom)/2,face+.12,night?.16:.23,top-bottom,night?.83:.37,edge)
      }
      if (variant!==1) {
        const u = -Math.min(.21*w,w/2-2.6), level = top + 3.11
        for (const k of sides) for (const t of sides)
          beam(u+k*2.47,(level+top)/2,t*2,.136,level-top,.136,edge)
        for (let j=-3;j<=3;j++) beam(u+j*.82,level,0,.345,.15,4.87,edge)
        for (const k of sides) beam(u,level-.129,k*2,5.75,.17,.195,edge)
      }
    }
    const steel = night ? 0x495675 : 0x867c71
    beam(-w * 0.17, top + 1.48, 0, w * 0.37, 2.2, d * 0.48, steel)
    if (rand() < 0.58) {
      const h = 3 + rand() * 8
      const mast = w * 0.24
      beam(mast, top + h / 2, 0, 0.16, h, 0.16, roof)
      beam(mast, top + h, 0, 0.26, 0.3, 0.26, 0xff3535, light)
      for (const k of sides)
        rod(p(mast, top + h * 0.78, 0), p(mast, top + 0.4, k * 3.5), 0.037, steel, trim, 4)
    }
    // Vented lift plant, cap flashing and pairs of roof exhausts.
    beam(-w*.17,top+2.61,0,w*.39,.143,d*.5,roof)
    for (let j=0;j<5;j++)
      beam(-w*.17,top+.817+j*.331,d*.24,w*.31,.164,.142,roof)
    for (const k of sides) {
      const vent = (y) => p(w*.27,top+y,k*2)
      rod(vent(1.97),vent(2.68),.782,roof,trim,10,.554)
      rod(vent(2.68),vent(2.79),.81,steel,trim,10,.01)
    }
    const front = d / 2 + 0.18
    for (const k of sides) {
      beam(k * (w / 2 - 0.2), (top + base) / 2, front, 0.48, top - base, 0.41, tint)
      beam(w * 0.27, top + 1.2, k * 2, 2.8, 1.6, 2.35, steel)
    }
    if (night && rand() < 0.67) {
      const choice = Math.floor(rand() * neons.length)
      const id = choice === lastSign ? (choice + 1) % neons.length : choice
      lastSign = id
      const color = neons[id]
      const u = -hand * w * 0.28
      beam(u, top - 2, front, 2.72, 10.1, 0.88, roof)
      beam(u, top - 2, front + 0.46, 2.42, 9.8, 0.1, color, light)
      const a = (id + 0.02) / 4,
        b = a + 0.24
      panel(...p(u, top - 2, front + 0.6), 2.36, 9.6, angle, 0xffffff, signage, [
        [a, 0],
        [b, 0],
        [b, 1],
        [a, 1],
      ])
      panel(...p(u, top - 2, front + 0.73), 7.2, 16, angle, color, glow)
      beam(0, top - 0.23, front, w, 0.09, 0.25, color, light)
    } else if (!night && rand() < 0.67) {
      // Steel fire escape landings and downpipes on the brick buildings.
      for (let y = top - 3.3; y > -6; y -= 3.45) {
        beam(0, y, front + 0.5, 5.4, 0.17, 1.6, roof)
        beam(0, y + 1, front + 1.25, 5.4, 0.085, 0.085, roof)
        for (let j = -4; j <= 4; j++) beam(j * 0.66, y + 0.5, front + 1.25, 0.06, 1, 0.06, roof)
        for (const k of [.32,1.12])
          rod(p(-2.3,y,front+k),p(2.3,y-3.45,front+k),.091,roof,trim,4)
        for (let j=1;j<15;j++) {
          const a = -2.3+4.6*j/15, v = y-3.45*j/15
          const pt = (k,t) => p(a+.18*k,v,front+t)
          kit.poly([pt(-1,.26),pt(1,.26),pt(1,1.19),pt(-1,1.19)],steel,trim)
        }
      }
    } else {
      const step = (top - base) / floors
      for (let j = 1; j < floors; j += 2) {
        beam(0, top - j * step, front, w, 0.28, 0.66, steel)
      }
      for (let j = -1; j <= 1; j++) beam(j * w * 0.24, (top + base) / 2, front, 0.21, top - base, 0.92, tint)
    }
  }

  if (coast) {
    addShore(kit)
    pier(kit)
  } else rect(0, -25.9, 0, 920, 920, roof, trim)
  for (const side of sides) {
    for (const across of [false, true]) {
      if (coast && !across && side < 0) continue
      for (const far of coast ? [false] : [false, true]) {
        const limit = (across ? 142 : 180) + (far ? 63 : 0)
        let start = coast && across ? 27 : -limit
        while (start < limit - 10) {
          const w = 12 + rand() * (far ? 24 : 13),
            d = 12 + rand() * 8
          const t = start + w / 2
          start += w + 2 + rand() * (far ? 15 : 8)
          const depth = (across ? 152 : 125) + d / 2 + (far ? 67 : coast ? 29 : 23) + rand() * (far ? 24 : 9)
          const x = across ? t : side * depth,
            z = across ? side * depth : t
          const angle = across ? (side < 0 ? 0 : PI) : (side * PI) / 2
          let top = coast
            ? 6 + Math.floor(rand() * 3) * 3.2
            : far
              ? 10 + rand() ** 2 * (night ? 58 : 43)
              : -3 + rand() * (night ? 30 : 20)
          // Keep the river sunset and landmark towers visible down the central avenue.
          if (across && side < 0 && !coast && t < 52 && t > -137) top *= far ? 0.35 : 0.55
          block(x, z, angle, w, d, top, far)
        }
      }
    }
  }
}

// The wheel, its support frame and the undulating track sit on a real pier.
// Rotate the rim about its hub and counter-rotate each suspended cabin.
function pier({ box, rod, poly, scene, flush, animated, lit }) {
  const frame = lit(null)
  const steel = 0xe8e2d2,
    red = 0xdb3e28,
    blue = 0x235670
  const beam = (a, b, r, color = steel) => rod(a, b, r, color, frame, 5)
  const hub = [-64, 29, -201]
  box(-46, 2.1, -202, 153, 1.4, 28, 0x6d5744, frame)
  for (let i = -120; i < 30; i += 5) {
    beam([i, -0.4, -189], [i, 2.6, -189], 0.42, 0x41322a)
    beam([i, -0.4, -189], [i + 5, 2.6, -189], 0.13, 0x41322a)
  }
  for (const s of sides) {
    for (const k of sides) beam([-64 + s * 12, 2.6, -201 + k * 5.6], [-64, 29, -201 + k * 2.4], 0.56)
    // Glazed ticket pavilions with radial canvas roofs beside the wheel.
    const x=-64+s*28, peak=[x,12,-195]
    const ring=(i,y,r=1) => [x+7*r*cos(i*PI/8),y,-195+4.5*r*sin(i*PI/8)]
    for(let i=0;i<16;i++) {
      const band=(a,b,c) => poly([ring(i,a),ring(i+1,a),ring(i+1,b),ring(i,b)],c,frame)
      band(2.69,4.23,blue)
      band(4.23,8.54,i%4 ? 0x244867 : 0x122646)
      band(8.54,9.03,red)
      beam(ring(i,2.74),ring(i,9.08),.114)
      beam(ring(i,6.95),ring(i+1,6.95),.071)
      poly([ring(i,9,1.12),ring(i+1,9,1.12),peak],i%2 ? red : steel,frame)
      beam(ring(i,9,1.12),ring(i+1,9,1.12),.093,red)
    }
    beam(peak,[x,14.6,-195],.09)
    poly([[x,14.6,-195],[x,13.39,-195],[x+2.45,14.25,-195]],red,frame)
  }
  const track = (j, v = 0) => {
    const a = (j * PI) / 48
    return [-22 + 48 * cos(a), 12 + 4 * sin(a * 3) + 3.8 * cos(2 * a) + 2.5 * sin(a) + v, -205 + 8 * sin(a)]
  }
  for (let j = 0; j < 96; j++) {
    const [x, , z] = track(j)
    beam(track(j), track(j + 1), 0.28, red)
    beam(track(j, -1.1), track(j + 1, -1.1), 0.14, 0xffb24b)
    beam(track(j), track(j + 1, -1.1), 0.1)
    if (j % 2 === 0) beam([x, 2.7, z], track(j), 0.22, blue)
  }
  flush()
  const wheel = new Group()
  wheel.position.set(...hub)
  scene.add(wheel)
  const point = (i, z, r = 22.4) => [cos((i * PI) / 12) * r, sin((i * PI) / 12) * r, z]
  beam([0, 0, -3], [0, 0, 3], 1.6, red)
  for (let i = 0; i < 24; i++) {
    beam(point(i, -1.55), point(i, 1.55), 0.13)
    for (const z of [-1.55, 1.55]) {
      beam(point(i, z), point(i + 1, z), 0.21)
      beam(point(i, z, 20.5), point(i + 1, z, 20.5), 0.135, red)
      beam(point(i, z), point(i + 1, z, 20.5), 0.083)
      beam([0, 0, z], point(i, z), 0.097)
    }
  }
  flush(wheel)
  const cabins = []
  for (let i = 0; i < 24; i++) {
    const cabin = new Group()
    cabin.position.set(...point(i, 0))
    box(0, -1.63, 0, 2.75, 1.32, 2.7, i % 3 ? red : 0xff9b32, frame)
    box(0, -0.67, 0, 2.56, 0.88, 2.55, blue, frame)
    box(0, -0.13, 0, 2.89, 0.27, 2.79, steel, frame)
    flush(cabin)
    wheel.add(cabin)
    cabins.push(cabin)
  }
  animated.push((dt) => {
    wheel.rotation.z += dt * 0.047
    for (const cabin of cabins) cabin.rotation.z = -wheel.rotation.z
  })
}
