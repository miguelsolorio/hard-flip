// The room beyond the playfield. Four embossed coin-op marquees and
// their attract screens share one atlas. The Chicago sign faces north.
const games = [
  ['FAST LANE',0xff4e54],
  ['REEF DIVE',0x26ebd6],
  ['THE KEEP',0xffad32],
  ['ION WING',0xda52df],
]
const black=0x0a0a1c
const sides=[-1,1]

function coinArt(g) {
  function rect(x,y,w,h,c) {
    g.fillStyle=c
    g.fillRect(x,y,w,h)
  }
  function sprite(a,b,rows,c,size=5) {
    rows.forEach((row,y)=>[...row].forEach((p,x)=>{
      if(p!=='.') rect(a+x*size,b+y*size,size,size,c[+p])
    }))
  }
  const shot = (x,y,r,c) => {
    g.fillStyle=c
    g.beginPath()
    g.arc(x,y,r,0,2*Math.PI)
    g.fill()
  }
  for(const [i,[title,col]] of games.entries()) {
    const tone='#'+col.toString(16)
    g.save()
    g.translate(i*512,0)
    rect(0,0,512,640,'#060613')
    rect(4,4,504,152,tone)
    rect(8,8,496,144,'#110e2d')
    for(let j=0;j<8;j++) {
      g.fillStyle=tone
      for(const s of sides) {
        g.globalAlpha=.8-j*.09
        g.beginPath()
        const x=256+s*(210-j*36)
        g.moveTo(x,8)
        g.lineTo(x+s*59,152)
        g.lineTo(x+s*21,152)
        g.closePath()
        g.fill()
      }
    }
    g.globalAlpha=1
    g.save()
    g.transform(1,0,-.21,1,14,0)
    g.font='113px Anton, Impact, sans-serif'
    g.textAlign='center'
    g.textBaseline='middle'
    g.strokeStyle='#060613'
    g.lineWidth=19
    g.strokeText(title,256,88,438)
    g.fillStyle=tone
    g.fillText(title,252,92,438)
    g.fillStyle='#fffcc4'
    g.fillText(title,257,84,438)
    g.restore()
    const shine = g.createLinearGradient(0,0,0,160)
    shine.addColorStop(0,'#000420bb')
    shine.addColorStop(.15,'#fff4cb19')
    shine.addColorStop(.82,'#fff4cb01')
    shine.addColorStop(1,'#000417db')
    rect(0,0,512,160,shine)
    g.translate(0,169)
    g.beginPath()
    g.roundRect(29,26,454,411,39)
    g.clip()
    const sky=g.createLinearGradient(0,41,0,437)
    sky.addColorStop(0,'#0e0e32')
    sky.addColorStop(1,['#761856','#024890','#163f76','#39215d'][i])
    rect(0,0,512,455,sky)
    for(let j=1;j<=71;j++) shot((j*59)%447+30,(j*97)%406+26,j%6?2:4,j%3?'#618bbb':tone)
    if(i===0) {
      shot(256,204,97,'#ffd01c')
      for(let j=0;j<6;j++) rect(148,192+j*14,217,2+j*2,'#ee3462')
      for(let j=0;j<25;j++) {
        const y=264-45*Math.cos(j*.8)**4
        rect(j*20,y,22,420,'#361e41')
      }
      for(let j=0;j<23;j++) {
        const w=j*13+10
        rect(256-w,240+j*10,w*2,10,j%5<2?'#ff747a':'#ffea97')
        rect(256-w*.86,240+j*10,w*1.72,10,'#142049')
        if(j%6<3) rect(253,240+j*10,6,10,'#fff9be')
      }
      sprite(202,336,['...000000...','..02222220..','.0111111110.','000000000000','033300003330','000011110000','11........11'],[tone,'#080927','#baf3ee','#ffdd80'],9)
    } else if(i===1) {
      sprite(171,142,['....0000....','..00011000..','.0011111100.','.0000000000.','000210012000','000210012000','000000000000','.00.0000.00.','00.00..00.00','0..0....0..0','00.00..00.00'],[tone,'#fff299','#131032'],14)
      for(let j=0;j<11;j++) sprite(30+j*40,366+(j%4)*9,['01...','.00.1','..0.0','0100.','.00..','..0..'],['#18b0a0','#62df70'],10)
    } else if(i===2) {
      shot(356,154,78,'#ffe9b6')
      for(let j=0;j<3;j++) {
        const x=100+j*110, y=j===1?120:200
        rect(x,y,90,270,'#212040')
        for(let l=0;l<3;l++) rect(x+l*37,y-22,18,27,'#212040')
        rect(x+33,y+37,24,42,tone)
        rect(x+35,y+109,19,28,'#fa6144')
      }
      rect(52,347,411,105,'#1a1629')
      sprite(211,335,['..1111...','.111111..','.1200201.','..1111.1.','01111101.','001111000','..0..0.1.'],[tone,'#f6f2e7','#061622'],10)
    } else {
      for(let j=0;j<15;j++) sprite(58+(j%5)*83,96+Math.floor(j/5)*56,['..000..','.01110.','0000000','..000..','00...00'],[j%2?tone:'#4388f9','#ffeed2'],8)
      sprite(197,307,['.....0.....','....000....','...00100...','0..00100..0','00000100000','00000200000','..22...22..'],['#29cdff','#f6f3ca',tone],11)
      rect(255,267,7,23,'#fdef84')
    }
    g.fillStyle='#ffeeab'
    g.font='29px monospace'
    g.fillText('1UP  0'+(84+15*i)+'00        HI',57,72)
    for(let j=0;j<451;j+=6) rect(0,j,512,2,'#06061a59')
    const vignette=g.createRadialGradient(256,228,96,256,228,264)
    vignette.addColorStop(0,'#00092300')
    vignette.addColorStop(.77,'#07092422')
    vignette.addColorStop(1,'#00021bcb')
    rect(0,0,512,455,vignette)
    g.fillStyle='#90c8ff19'
    g.beginPath()
    g.moveTo(44,304)
    g.quadraticCurveTo(70,151,289,31)
    g.lineTo(401,31)
    g.quadraticCurveTo(205,103,44,304)
    g.fill()
    g.restore()
  }
}

function neon(g,w,h) {
  g.fillStyle='#120e29'
  g.fillRect(0,0,w,h)
  g.lineJoin='round'
  g.textAlign='center'
  g.textBaseline='middle'
  // Block-outlined venue lettering, bent glass, separate coloured bloom.
  const tube=(d,c)=>{
    g.shadowColor=c
    for(const width of [15,11,4]){
      g.shadowBlur=width*2.5
      g.strokeStyle=width===4?'#fffcdc':c
      g.lineWidth=width
      d()
    }
  }
  tube(()=>{
    g.beginPath()
    g.roundRect(29,29,w-58,h-58,52)
    g.stroke()
  },'#108de1')
  g.save()
  g.transform(1,0,-.17,1,36,0)
  g.font='286px Anton, Impact, sans-serif'
  tube(()=>g.strokeText('MOONLIGHT',w*.5,193,w-200),'#fe2360')
  g.restore()
  g.font='89px Anton, Impact, sans-serif'
  g.fillStyle='#ffeb84'
  g.shadowBlur=20
  g.shadowColor='#ff8212'
  g.fillText('C H I C A G O     ★     A R C A D E',w*.5,398,w-330)
}

// Local coordinates are +u along the counter, +v towards the player.
// A second skirt tucks under the control panel and the CRT leans back.
function machine(k,atlas,x,z,angle,index) {
  const {poly,light,metal,rod}=k
  const c=Math.cos(angle),s=Math.sin(angle)
  const at=(u,h,v)=>[x+c*u-s*v,h,z+s*u+c*v]
  const color=games[index][1]
  const face=(w,y,v,Y,V,tint,m=light,uv)=>poly([at(-w,y,v),at(w,y,v),at(w,Y,V),at(-w,Y,V)],tint,m,uv)
  const decal=(a,b)=>[[index/4,1-b/640],[(index+1)/4,1-b/640],[(index+1)/4,1-a/640],[index/4,1-a/640]]
  const edge=[[-62,6],[4,6],[7,4],[8,-10],[47,-19],[51,-2],[68,0],[72,-38],[-62,-38]]
  for(let i=1;i<edge.length;i++){
    const [a,b]=edge[i-1], [d,e]=edge[i]
    face(36,a,b,d,e,i===2?color:i===3?0x24253b:i===5?0x170e27:black)
    for(const sign of sides) {
      const u=36*sign
      poly([at(u,a,b),at(u,d,e),at(u,d,-38),at(u,a,-38)],0x1c1637,light)
      if(i<8) rod(at(u,a,b),at(u,d,e),.57,color,light,5)
    }
  }
  face(34,51,-1.65,67,.3,0xd8d8de,atlas,decal(1,159))
  face(31,8,-9.4,47,-18.4,0xcacad5,atlas,decal(170,639))
  face(34,47,-18.9,48.5,-12.25,color)
  face(36,67.5,.3,68.4,.4,0x535773,metal)
  face(35,50.4,-1.2,51.2,-1.18,0x68738a,metal)
  face(36,5,5.6,6,5.25,0xc9c5ba,metal)
  for(const side of sides) {
    const lip=(u,h)=>at(side*u,h,-9.7-(h-8)*9/39)
    poly([lip(31,8),lip(32,8),lip(32,46),lip(31,46)],0x3b4455,light)
  }
  const stick=at(-16,12,0)
  rod(at(-16,7,0),stick,1,0x99c2cd,metal)
  rod(at(-16,7,0),at(-16,8,0),4.8,black,metal,10,2.2)
  rod(stick,at(-16,13.95,0),1.29,color,metal,10,2.91)
  rod(at(-16,13.95,0),at(-16,16,0),2.91,color,light,10,2.7)
  rod(at(-16,16,0),at(-16,17.5,0),2.7,color,light,10,.87)
  rod(at(-16,17.5,0),at(-16,17.8,0),.87,0xffefac,light,10,0)
  for(let j=0;j<3;j++) {
    const u=4+7*j
    rod(at(u,7,0),at(u,9,0),2.7,j===1?0xffda72:color,metal,9)
    rod(at(u,9,0),at(u,9.4,0),2.6,j===1?0xffda72:color,light,9,0)
  }
}

export function arcade(k) {
  const {canvas,unlit,panel,box,light,rod,glow}=k
  const atlas=unlit(canvas(2048,640,coinArt))
  // A soft scan rolls over the recessed CRTs. The marquees are steady.
  const scan={value:0}
  k.animated.push(()=>{scan.value=k.ride.clock})
  atlas.onBeforeCompile=shader=>{
    shader.uniforms.scan=scan
    shader.fragmentShader='uniform float scan;\n'+shader.fragmentShader.replace(
      '#include <map_fragment>', `
      #include <map_fragment>
      if (vMapUv.y<.72) {
        float line=fract(vMapUv.y*1.44+scan*.63+floor(vMapUv.x*4.)*.32);
        diffuseColor.rgb*=1.0+.37*smoothstep(.7,1.,line);
      }
    `)
  }
  for(const sign of sides) {
    const a=sign*Math.PI/2
    for(let j=0;j<5;j++) {
      const row=sign===1?[3,2,0,1,3]:[0,1,3,2,0]
      const offset=[0,3,6,2,12][j]
      machine(k,atlas,(224+offset)*sign,(j-2)*84,a,row[j])
    }
    machine(k,atlas,162*sign,242,Math.PI-sign*.36,sign===1?2:1)
    // Rows of incandescent shades on suspended rails.
    box(203*sign,121,0,6,6,570,black,light)
    box(289*sign,67,0,4,252,593,0x19122e,light)
    box(0,67,286*sign,574,252,4,0x19122e,light)
    for(const [y,col] of [[71,0x631d63],[79,0x854041],[86,0x2c5078]]) {
      box(286*sign,y,0,1,4,568,col,light)
      box(0,y,283*sign,574,4,1,col,light)
    }
    for(let j=-2;j<=2;j++) {
      const p=y=>[sign*203,y,j*100]
      rod(p(93),p(122),.48,black,light)
      rod(p(93),p(85),5,0x14355a,light,12,12)
      rod(p(85),p(83),12,0xffc461,light,12,0)
      panel(...p(83),55,55,a,0xff9c36,glow)
    }
  }
  box(0,55,267,244,92,7,black,light)
  const venue=canvas(1536,512,neon)
  panel(0,55,263,236,82,Math.PI,0xffffff,unlit(venue))
  for(const s of sides){
    box(s*105,117,267,3,54,4,0x132039,light)
    box(0,143,s*267,580,11,6,black,light)
  }
  return venue.image
}
