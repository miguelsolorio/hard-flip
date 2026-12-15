// Top half of the game texture is a strip from the local wildlife atlas.
// The other wall carries a matching four-ink sign, printed in the canvas
// space of the ramp. Fasteners and worn patches sit above both in the shader.
const prints = [
  ['PACIFIC', 'LOS ANGELES', '#083344', '#01c5b5', '#ff6129', '#ffd45d'],
  ['SKYLINE', 'NEW YORK CITY', '#18213b', '#e84f36', '#ed9560', '#ffc848'],
  ['NEON', 'TOKYO', '#11133f', '#00ddff', '#ff378f', '#fff198'],
]

export function halfpipeArt(canvas, fauna, index) {
  const [title, city, ink, sea, red, yellow] = prints[index]
  const bone = '#ffefd4'
  return canvas(1536,1024,(g,w,h) => {
    const src = fauna.image, strip = src.height/3
    g.drawImage(src,0,strip*index+1,src.width,strip-2,0,0,w,h/2)
    g.beginPath()
    g.rect(0,h/2,w,h/2)
    g.clip()
    g.translate(w/2,h*.75)
    g.fillStyle = ink
    g.fillRect(-w/2,-h/4,w,h/2)
    g.save()
    g.rotate(-.09)
    for (let i=-10;i<=10;i++) {
      g.fillStyle = [sea,red,yellow,ink][(i+10)%4]
      g.fillRect(-900,38*i,1800, i%4 ? 13 : 33)
    }
    g.restore()
    for (const s of [-1,1]) {
      g.save()
      g.translate(565*s,0)
      g.rotate(s*.27)
      for(let i=0;i<18;i++) {
        g.rotate(Math.PI/9)
        g.fillStyle = i%3 ? red : yellow
        g.beginPath()
        g.moveTo(-61,54)
        g.lineTo(0,i%3 ? 203 : 322)
        g.lineTo(58,60)
        g.fill()
      }
      for (const [r,c] of [[141,ink],[123,bone],[102,sea],[87,ink]]) {
        g.fillStyle = c
        g.beginPath()
        g.arc(0,0,r,0,Math.PI*2)
        g.fill()
      }
      g.restore()
    }
    g.transform(1,-.046,-.16,1,0,0)
    g.lineJoin = 'round'
    g.textAlign = 'center'
    g.font = '330px Anton, Impact, sans-serif'
    const text = (x,y,color,line=0) => {
      g.strokeStyle = g.fillStyle = color
      if(line) {
        g.lineWidth = line
        g.strokeText(title,x,y,975)
      }
      g.fillText(title,x,y,975)
    }
    text(-29,128,ink,49)
    text(-21,121,sea,29)
    text(-5,102,ink,41)
    text(0,96,red,12)
    text(0,90,bone)
    g.fillStyle = ink
    g.fillRect(-276,122,570,85)
    g.font = 'bold 69px "Barlow Condensed", sans-serif'
    g.fillStyle = yellow
    g.fillText(city,8,185,489)
  })
}
