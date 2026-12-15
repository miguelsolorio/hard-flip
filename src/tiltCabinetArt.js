// Original screen prints for the backglass and coin-op aisle. Coordinates
// are artwork pixels. The title and the cut segments use drawn paths so
// their spacing and bevels hold up at the small chase-camera scale.
const ink = '#0a102b', cyan = '#27e7da', blue = '#125a9a', red = '#fb2442'
const orange = '#ff7318', gold = '#ffca20', ivory = '#fff9d2'
const turn = 2 * Math.PI

function path(g, d, fill, stroke, w = 1) {
  const p = new Path2D(d)
  if (fill) {
    g.fillStyle = fill
    g.fill(p)
  }
  if (stroke) {
    g.strokeStyle = stroke
    g.lineWidth = w
    g.stroke(p)
  }
}

function oval(g, x, y, a, b, c, rot = 0) {
  g.fillStyle = c
  g.beginPath()
  g.ellipse(x, y, a, b, rot, 0, turn)
  g.fill()
}

function gradient(g, x, y, u, v, colors) {
  const grad = g.createLinearGradient(x, y, u, v)
  colors.forEach((c,i) => grad.addColorStop(i / (colors.length - 1), c))
  return grad
}

function spark(g, x, y, r, c) {
  g.save()
  g.translate(x, y)
  g.scale(r, r)
  path(g, 'M0 -1 Q.07 -.1 .75 0 Q.07 .08 0 1 Q-.07 .08 -.75 0 Q-.07 -.1 0 -1', c)
  g.restore()
}

function title(g,win) {
  const type = {
    J: 'M104 0 H179 V220 L140 260 H36 L0 224 V137 H70 V195 H104Z',
    A: 'M0 260 L29 0 H160 L190 260 H118 L114 211 H76 L72 260Z M82 153 H108 L101 67 H89Z',
    K: 'M0 0 H75 V93 L116 0 H194 L135 125 L191 260 H110 L75 166 V260 H0Z',
    P: 'M0 0 H152 L191 36 V136 L150 179 H75 V260 H0Z M75 64 V117 H115 V64Z',
    O: 'M0 39 L38 0 H153 L192 39 V221 L153 260 H38 L0 221Z M76 65 V195 H116 V65Z',
    '!': 'M0 0 H82 L71 172 H9Z M2 190 H79 V260 H2Z',
    T: 'M0 0 H190 L180 67 H125 V260 H49 V67 H0Z',
    I: 'M0 0 H78 V260 H0Z',
    L: 'M0 0 H77 V195 H162 L150 260 H0Z',
    C: 'M193 111 H116 V67 H77 V195 H116 V151 H193 V222 L155 260 H40 L0 222 V38 L40 0 H155 L193 38Z',
    Y: 'M0 0 H80 L106 83 L134 0 H212 L144 156 V260 H68 V156Z',
  }
  g.save()
  g.translate(win?846:826,119)
  g.transform(win ? .955 : 1.036,-.034,-.235,1,0,0)
  const letters = new Path2D()
  let x=0
  for (const letter of win ? 'JACKPOT!' : 'TILT CITY') {
    if (letter !== ' ') letters.addPath(new Path2D(type[letter]), new DOMMatrix().translate(x,0))
    x += {T:202,I:94,L:164,C:210,Y:212,' ':62,J:194,A:204,K:204,P:202,O:206,'!':94}[letter]
  }
  g.lineJoin='round'
  const border=(y,w,color) => {
    g.save()
    g.translate(-y*.46,y)
    g.strokeStyle = color
    g.lineWidth = w
    g.stroke(letters)
    g.restore()
  }
  border(35,69,ink)
  border(30,58,win?gold:cyan)
  for(let y=26;y>=0;y-=6) border(y,49,ink)
  for(let y=25;y>=0;y-=6) border(y,29,y>15?'#a30946':red)
  border(0,15,ink)
  border(0,5,ivory)
  g.fillStyle = gradient(g,0,0,0,260,win?['white',ivory,cyan,'#159dee']:[ivory,'#ffec6a',gold,orange])
  g.fill(letters,'evenodd')
  g.clip(letters,'evenodd')
  path(g,'M-70 -12 H1530 V67 Q1180 102 800 83 T-70 114Z','#fffad79e')
  g.restore()
  spark(g,1039,108,65,'white')
  spark(g,2104,73,46,'white')
}

// The ring passes behind the top of the pilot and in front of its chin.
function captain(g,win) {
  g.save()
  g.translate(415,344)
  g.rotate(-.12)
  const ring = 'M-307 186 C-582 48 459 -333 388 -115 C367 -46 188 100 32 144 Q-190 226 -307 186Z'
  path(g,ring,gold,ink,28)
  path(g,'M-304 152 C-468 59 430 -285 334 -104 Q290 -17 50 81 Q-221 192 -304 152Z',ink)
  // Aerial and head shell
  path(g,'M-106 -150 L-211 -271',null,ink,31)
  path(g,'M-106 -150 L-211 -271',null,cyan,13)
  oval(g,-216,-277,40,40,ink)
  oval(g,-216,-277,31,31,red)
  oval(g,-225,-287,11,9,ivory)
  oval(g,0,0,264,264,ink)
  oval(g,0,0,250,250,gradient(g,-170,-162,130,210,[ivory,gold,orange,red]))
  path(g,'M-197 -87 Q-175 -237 29 -230 Q-116 -202 -149 -95Z',ivory)
  path(g,'M-59 -248 Q-141 -228 -153 -145 Q-83 -230 21 -249Z',red)
  path(g,'M-102 -201 L-40 -242 L-51 -212 L-5 -228 L-83 -151 L-69 -188Z',red)
  // Curved smoked windscreen and cheek guard
  path(g,'M-157 -60 Q-145 -119 131 -144 Q260 -154 253 -34 Q248 108 76 104 Q-142 139 -157 -60Z',ink,ink,17)
  path(g,'M-123 -64 Q-111 -106 131 -132 Q244 -137 238 -38 Q223 -98 132 -77 Q1 -41 -123 -64Z',blue)
  path(g,'M-118 -78 Q-60 -111 56 -115 L-48 -93 L-64 -71Z',cyan)
  if(win) {
    path(g,'M-66 19 Q-9 -40 51 17 Q-9 -8 -66 42Z',ivory,ivory,7)
    path(g,'M140 -79 L157 -31 L207 -26 L168 4 L180 53 L140 24 L97 53 L111 4 L72 -26 L122 -31Z',gold,ivory,7)
  } else for(const [x,y] of [[-3,7],[139,-8]]) {
    oval(g,x,y,38,69,ivory,.09)
    oval(g,x+15,y+7,20,45,ink,.09)
    oval(g,x+19,y-9,9,15,'#fff')
  }
  path(g,'M-46 124 Q34 164 163 93 Q75 278 -46 124Z',ivory,ink,10)
  path(g,'M-59 139 Q-56 106 -30 115 M144 85 Q178 79 175 110',null,ink,11)
  for(let i=0;i<3;i++) oval(g,-84+i*17,99-i*6,6,6,red)
  oval(g,-183,22,86,106,ink,-.24)
  oval(g,-183,22,73,93,cyan,-.24)
  oval(g,-183,22,63,81,blue,-.24)
  oval(g,-172,19,52,70,ink,-.24)
  path(g,'M-207 28 L-171 -28 H-138 L-164 6 H-137 L-186 66 L-172 28Z',gold)
  // Sweeping front lip. Outer keyline, enamel, reflected stripe.
  const front='M-364 118 C-349 270 212 196 375 -88 Q403 -121 387 -158 Q314 15 14 111 Q-273 206 -364 118Z'
  path(g,front,gradient(g,-152,165,268,-16,[orange,gold,ivory,gold,orange]),ink,15)
  path(g,'M-327 172 C-157 255 272 98 367 -84 Q92 219 -327 172Z',red)
  spark(g,-237,173,68,'#fff')
  spark(g,272,39,44,'#fff')
  g.restore()
}

function rocket(g) {
  g.save()
  g.translate(2623,301)
  g.rotate(-.68)
  path(g,'M-121 -36 L-425 -12 L-350 12 L-550 67 L-210 58 L-295 85 L-107 47Z',red,ink,18)
  path(g,'M-115 -24 L-344 0 L-291 13 L-446 50 L-126 29Z',gold)
  path(g,'M-107 -5 L-268 24 L-101 16Z',ivory)
  for(const s of [-1,1]) {
    g.scale(1,s)
    path(g,'M-124 37 Q-256 117 -252 225 Q-117 127 15 105 L83 44Z',red,ink,15)
    path(g,'M-187 150 L-91 81 L-21 95Z',gold)
    g.scale(1,s)
  }
  path(g,'M-151 -48 Q75 -226 324 0 Q75 226 -151 48Z',gradient(g,0,-100,0,116,[ivory,'#fff5bf',cyan,blue]),ink,18)
  path(g,'M178 -86 Q211 0 178 86 Q240 71 324 0 Q240 -71 178 -86Z',red,ink,10)
  path(g,'M-175 -53 H-122 V53 H-175Z',cyan,ink,14)
  path(g,'M-206 7 Q-160 -25 10 12 Q-162 39 -206 7Z',red,ink,9)
  oval(g,84,-18,63,63,ink)
  oval(g,84,-18,51,51,gold)
  oval(g,84,-18,42,42,blue)
  oval(g,71,-36,22,14,ivory,-.44)
  spark(g,223,-42,57,'#fff')
  g.restore()
}

export function backglass(g,w,h,win=false) {
  g.fillStyle = gradient(g,0,0,0,h,['#041127','#074d83','#2678a7','#f82143'])
  g.fillRect(0,0,w,h)
  let state=1832
  const rand=()=>(state=Math.imul(state,1664525)+1013904223>>>0)/4294967296
  for (let i=0; i<51; i++) {
    const a = i*.124
    const q = b => [w/2+2800*Math.cos(b),493+2800*Math.sin(b)]
    path(g,'M1536 493 L'+q(a)+' L'+q(a+rand()*.075)+'Z',i%3?'#00faf631':'#07082f55')
  }
  for(let i=0;i<324;i++) {
    const x=rand()*w, y=rand()*h, r=rand()**3*4+1
    if(i%9===0) spark(g,x,y,r*7,ivory)
    else oval(g,x,y,r,r,i%3?cyan:ivory)
  }
  for (let y=420;y<h;y+=14) for(let x=y%28?6:0;x<w;x+=14) oval(g,x,y,4,4,'#1f153e48')
  // Stepped downtown skyline, with the two radio masts rising over the lake.
  for(let i=-2;i<90;i++) {
    const x=i*36, y=h-55-rand()*117
    g.fillStyle=ink
    g.fillRect(x,y,48,h-y)
    g.fillRect(x+11,y-17,23,20)
    for(let j=0;j<8;j++) for(let l=0;l<3;l++) if(rand()>.65) {
      g.fillStyle=rand()>.5?gold:cyan
      g.fillRect(x+8+10*l,y+11+j*14,5,7)
    }
  }
  path(g,'M2815 768 V543 H2843 V451 H2860 V345 H2878 V206 H2886 V345 H2916 V206 H2924 V345 H2940 V436 H2962 V768Z',ink)
  for(let j=0;j<7;j++) {
    g.fillStyle='#2376a1'
    g.fillRect(2867+j*11,366,5,228)
  }
  for(const x of [2882,2920]) spark(g,x,200,20,gold)
  if(win) {
    path(g,'M682 281 L839 207 L683 62 L999 139 L1074 14 L1221 154 L1423 16 L1545 147 L1734 9 L1841 142 L2083 5 L2080 113 L2403 28 L2205 216 L2404 319 L2210 320 L2356 438 L2103 360 L1955 444 L1770 350 L1619 437 L1497 326 L1255 444 L1215 362 L936 452 L976 363 L676 442 L751 337Z',red,ink,13)
  }
  captain(g,win)
  rocket(g)
  title(g,win)
  path(g,'M644 586 L781 471 H2300 L2437 586 L2300 695 H781Z',red,ink,29)
  path(g,'M688 586 L807 489 H2272 L2386 586 L2272 675 H807Z',ink,gold,9)
  // The glass catches a soffit reflection above the art.
  path(g,'M0 0 H3072 V33 Q1258 13 0 127Z','#fffeff19')
  if(win) return // Speckling from the base print is below the lamp mask.
  for(let i=0;i<16000;i++){
    g.fillStyle=i%2?'#04062f25':'#fffcc636'
    g.fillRect(rand()*w,rand()*h,1+rand()*3,2)
  }
}

// Alternate lamp print above a strip of die-cut comets. The art under
// the wink and the title has exactly the same registration as the glass.
export function jackpotPrint(g) {
  g.save()
  g.scale(.5,.5)
  backglass(g,3072,768,true)
  g.restore()
  g.clearRect(0,250,1536,134)
  for(const [i,c] of [gold,cyan,red].entries()) {
    g.save()
    g.translate(104+i*158,319)
    path(g,'M-86 -4 L-23 -19 L-15 -57 L10 -25 L48 -26 L25 6 L41 44 L0 33 L-35 55 L-31 19Z',c,ink,8)
    path(g,'M-56 -4 L-15 -13 L-11 -39 L3 -16 L28 -17 L14 5 L25 29 L0 20 L-22 35 L-18 10Z',ivory)
    g.restore()
  }
  const glow=g.createRadialGradient(560,321,0,560,321,58)
  glow.addColorStop(0,'white')
  glow.addColorStop(1,'#ffc51c00')
  oval(g,560,321,58,58,glow)
  spark(g,560,321,62,'white')
}

// Cache the gas-discharge glow once. Each cell includes a dark gutter
// so replacing a digit while seeking also clears its previous halo.
function segments(g) {
  const masks=[0x3f,6,0x5b,0x4f,0x66,0x6d,0x7d,7,0x7f,0x6f]
  g.fillStyle=ink
  g.fillRect(0,0,800,128)
  for(let digit=0;digit<10;digit++) {
    g.save()
    g.beginPath()
    g.rect(80*digit,0,80,128)
    g.clip()
    g.translate(13+80*digit,8)
    g.transform(1,0,-.09,1,0,0)
    for(let i=0;i<7;i++) {
      g.save()
      const h = i===0||i===3||i===6
      const x = h?32:i===1||i===2?57:7
      const y = h?i===0?7:i===6?56:105:i===1||i===5?31.5:80.5
      g.translate(x,y)
      if(!h) g.rotate(Math.PI/2)
      const active = (1<<i)&masks[digit]
      g.shadowColor='#ff3b0a'
      g.shadowBlur=active?14:0
      path(g,'M-23 0 L-16 -7 H16 L23 0 L16 7 H-16Z',active?'#ffdb61':'#462033')
      g.restore()
    }
    g.restore()
  }
}

export function scoreboard(canvas) {
  const strip=canvas(800,128,segments).image
  const texture=canvas(1200,128,g=>{
    g.fillStyle=ink
    g.fillRect(0,0,1200,128)
    g.fillStyle=gold
    g.font='76px Anton, Impact, sans-serif'
    g.textBaseline='middle'
    g.textAlign='center'
    g.fillText('SCORE',105,69,185)
  })
  const g=texture.image.getContext('2d')
  let points=-1, previous='', lanes=-1
  function updatePanel(bank,lights) {
    if(bank===points && lights===lanes) return
    if(bank!==points) {
      const digits=String(Math.floor(bank)).padStart(8,'0').slice(-8)
      for(let i=0;i<digits.length;i++) {
        if(previous[i]!==digits[i]) g.drawImage(strip,80*digits[i],0,80,128,240+i*80,0,80,128)
      }
      previous=digits
      points=bank
    }
    for(let i=0;i<3;i++) {
      if(lanes>=0 && !((lanes^lights)&(1<<i))) continue
      const color=['#ff364f','#ffbd28','#24eddb'][i], x=932+i*106
      const lit=lights&(1<<i)
      g.fillStyle=ink
      g.fillRect(x-50,14,100,100)
      oval(g,x,64,49,49,color)
      oval(g,x,64,44,44,lit?ivory:ink)
      g.fillStyle=lit?ink:color
      g.fillText(i+1,x,68)
    }
    lanes=lights
    texture.needsUpdate=true
  }
  return {texture,updatePanel}
}

// Equirectangular reflection card. The marquee, pendants, tungsten bulbs
// and warm/cold rails read in the convex chrome at any viewing angle.
export function reflections(g,w,h,glass,venue) {
  g.fillStyle=gradient(g,0,0,0,h,['#10192c','#233267','#99d3e6','#0e2740','#3e3258','#070913','#3a556f'])
  g.fillRect(0,0,w,h)
  for(let i=0;i<14;i++) {
    const x=i*w/14
    g.fillStyle=i%2?'#ffffff':'#72ebff'
    g.fillRect(x,105,40,46)
    g.fillStyle='#132040'
    g.fillRect(x,123,40,6)
  }
  g.fillStyle=gradient(g,0,214,0,261,['#0c1126','#106179','#071820'])
  g.fillRect(0,214,w,56)
  for(let i=0;i<27;i++) {
    const x=i*w/27
    g.fillStyle=['#dd373c','#1cdacc','#ff9216'][i%3]
    g.fillRect(x,219,31,9)
    g.fillRect(x,239,31,2)
    g.fillStyle='#03070e'
    g.fillRect(x,250,36,22)
  }
  // equirectUv uses atan(z,x). The cabinet faces +Z from the north
  // wall (u=.25), opposite the neon sign on the south wall (u=.75).
  g.drawImage(glass,.25*w-95,147,190,94)
  g.drawImage(venue,.75*w-73,175,146,66)
  for(let y of [258,284]) {
    g.fillStyle= y===258?'#fffadc':'#00b7b5'
    g.fillRect(0,y,w,6)
    for(let i=0;i<73;i++) oval(g,i*w/73,y+15,4,5,ivory)
  }
  for(let i=0;i<26;i++) {
    g.fillStyle=i%2?'#ee3f39':'#14aebb'
    g.fillRect(i*40,312,28,i%3===0?32:12)
  }
}

// Die-stamped lamp escutcheon, five metres between socket centres.
export function sockets(g,w,h) {
  g.fillStyle=gradient(g,0,0,0,h,['#257477','#143041','#104956','#10374a','#071829'])
  g.fillRect(0,0,w,h)
  g.fillStyle='#061020'
  g.fillRect(0,0,4,h)
  g.fillStyle='#7fbfb1'
  g.fillRect(5,0,2,h)
  for (let i=0;i<6;i++) {
    const y=61+i*25
    g.fillStyle='#5aa997'
    g.fillRect(96,y+10,87,6)
    g.fillStyle=ink
    g.fillRect(96,y,87,10)
  }
  for (const x of [34,w-34]) for(const y of [33,h-33]) {
    oval(g,x,y+2,15,15,'#07101c')
    oval(g,x,y,12,12,gradient(g,0,y-11,0,y+12,['#c8e4d7','#567386','#344451','#cad4b8']))
    oval(g,x,y,10,2,ink,.41+x*y)
  }
  for (const [r,c] of [
    [120,ink],
    [113,gradient(g,0,26,0,233,['#cce8f3','#7a8793','#19232c','#6b4f2b','#fece81'])],
    [101,ink],
    [90,gradient(g,0,26,0,233,['#8a7569','#271f26','#464c52','#fef2cf'])],
    [77,'#351b1c'],
  ]) oval(g,320,128,r,r,c)
  path(g,'M463 184L540 128L463 72H508L586 128L508 184Z','#d3a84c')
  path(g,'M463 155L502 128L463 101Z',red)
}
