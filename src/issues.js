// Park order is also the permanent issue number. Keep assignments separate
// from single-run goals so a repeat attempt can still earn a cover.
export const issues = [
  ['Salt air', 'Boardwalk', 12, 'Bank a 3× combo at the starting halfpipe.'],
  ['Mind the gap', 'Glassworks', 2, 'Clear the roof gap at speed or with a trick.'],
  ['High voltage', 'Light Rail', 6, 'Grind the rainbow rail and ride away.'],
  ['Lunch money', 'Lunch Break', 12, 'Grind a lunch table, flip out and land in a manual.'],
  ['Heavy metal', 'Flywheel', 7, 'Exit the loop with a flip or grab.'],
  ['Going under', 'Broad Street', 2, 'Grind a subway handrail and bank it.'],
  ['Night tide', 'Wonder Wheel', 12, 'Ride the gondola and grind the coaster to the beach in one line.'],
  ['All aboard', 'Change Trains', 12, 'Push over the striped ramp and land on the passing train.'],
  ['Needle drop', 'Side A', 12, 'Catch the moving tonearm to the right of the record label.'],
  ['Final cut', 'Centerfold', 12, 'Push up the center fold and tear through your cover.'],
  ['Liftoff', 'Ignition', 22, 'Ride the pulse pad to the next floor and land.'],
  ['Slipstream', 'Manta Run', 12, 'Grind up to the crest of the glowing rail and bank your line.'],
  ['First light', 'Dawn Patrol', 12, 'Push up the striped ramp and sail through the gold ring.'],
  ['Extra ball', 'Jackpot', 12, 'Push straight over all three numbered lights and land the launch.'],
]
export const rooms = ['Riptide','Pirate Radio','Afterglow','Detention','Night Shift','Record Shop']
export function earnsIssue(i, park, s) {
  if (!issues[i]) return false
  const spot = park.spots[issues[i][2]]
  if (i === 0 && (Math.abs(s.x - spot.x) > 25 || Math.abs(s.z - spot.z) > 30)) return false
  if (!spot.meetsGoal(s)) return false
  if (i === 3) {
    // A rotation is scored during the flip. It doesn't break the line.
    const line = s.tricks.filter(name => !/^(FS|BS) \d+°$/.test(name)).join('|')
    return /(?:50-50|slide|Edge|Nosegrind|5-0)\|(?:Kickflip|Heelflip|Hardflip|Pop Shove-It|Varial Flip)\|(?:Nose )?Manual/i.test(line)
  }
  // Roof and loop bonuses can occur at more than one spot.
  if (i === 1 || i === 4)
    return s.trickPositions.some(({x,z},n) => s.tricks[n] === (i===1?'Roof Transfer':'Full Loop') &&
      Math.abs(x - spot.x) <= 25 && Math.abs(z - spot.z) <= 30)
  return true
}

export function darkroom() {
  const pending = new Map()
  const read = key => {
    if (pending.has(key)) return pending.get(key)
    try { return localStorage.getItem('hf:' + key) } catch { return null }
  }
  function write(key, value) {
    try {
      localStorage.setItem('hf:' + key, value)
      pending.delete(key)
    } catch { pending.set(key, value) }
  }
  const covers = issues.map((_, i) => {
    const data = read('cover' + i)
    return /^data:image\/(webp|png);base64,[a-zA-Z0-9+/]+=*$/.test(data) ? data : ''
  })
  const negatives = rooms.map((_, i) => read('negative' + i) === '1')
  const shifts = [3,4].map(i => read('shift'+i) === '1')
  const press = {
    covers, negatives, shifts,
    get temporary() { return pending.size > 0 },
    get echo() { return read('echo') === '1' && negatives.every(Boolean) },
    get luz() { return shifts.every(Boolean) },
    get foldout() { return covers.slice(0,6).every(Boolean) },
    develop() { if (negatives.every(Boolean)) write('echo','1') },
    collect(i) { negatives[i] = true; write('negative'+i, '1') },
    shift(i) { shifts[i-3] = true; write('shift'+i,'1') },
    publish(i, data) {
      covers[i] = data
      write('cover'+i, data)
      return !pending.has('cover'+i)
    },
    locked(row, id) {
      if (row === 1 && id === 9 && !press.foldout) return 'Print issues 01–06'
      if (row === 0 && id === 3 && !press.luz) return 'Finish both night shifts'
      if (row === 0 && id === 4 && !press.echo) return 'Develop six negatives'
      return ''
    },
  }
  return press
}

export function canvas2D(width, height) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  return c.getContext('2d')
}

export function crop(g, src, x, y, w, h) {
  const scale = Math.max(w / src.width, h / src.height)
  g.drawImage(src, (src.width-w/scale)/2, (src.height-h/scale)/2, w/scale, h/scale, x, y, w, h)
}

const colors = ['#f9fa62','#ff7239','#42fff8','#ffcb42','#ff683e','#d2ff77','#ff82ba','#ffd659','#53ffd9','#ff8862','#69faff','#64ffe2','#ffbc40','#ffe551']
export function printIssue(src, i, rider, park) {
  const g = canvas2D(600,800)
  crop(g,src,0,0,600,800)
  const fade = g.createLinearGradient(0,0,0,800)
  for (const [stop,color] of [[0,'#000b'],[.32,'#0000'],[.59,'#0000'],[1,'#000e']])
    fade.addColorStop(stop,color)
  g.fillStyle = fade
  g.fillRect(0,0,600,800)
  const ink = colors[i]
  function type(str,x,y,font,color='#fff',width=550){
    g.fillStyle = color
    g.font = font
    g.fillText(str.toUpperCase(),x,y,width)
  }
  const condensed = 'bold 23px "Barlow Condensed"'
  const number = String(i+1).padStart(2,'0')
  const heading = 'NO. '+number+'    +    AFTER HOURS    /    '+park
  const credit = rider+'  /  '+issues[i][1]
  if (i%3===1) {
    g.fillStyle=ink
    g.fillRect(0,0,72,800)
    g.save()
    g.translate(58,772)
    g.rotate(-Math.PI/2)
    type(heading,0,0,'bold 37px "Barlow Condensed"','#17151a',750)
    g.restore()
    type('HARD FLIP',89,151,'158px Anton','#fff',484)
    g.fillStyle=ink
    g.fillRect(77,638,523,86)
    type(issues[i][0],92,701,'65px Anton','#151515',484)
    type(credit,92,774,condensed)
    return g.canvas.toDataURL('image/webp',.89)
  }
  if (i%3===2) {
    g.fillStyle='#101014'
    g.fillRect(0,0,600,135)
    type('HARD FLIP',16,110,'113px Anton',ink,401)
    type(number,440,110,'105px Anton','#fff',141)
    type(park,20,175,'bold 30px "Barlow Condensed"')
    g.save()
    g.translate(18,699)
    g.rotate(-.14)
    g.fillStyle=ink
    g.fillRect(-15,-50,600,91)
    type(issues[i][0],12,21,'68px "Permanent Marker"','#131313',530)
    g.restore()
    type(credit,22,774,'34px Anton')
    return g.canvas.toDataURL('image/webp',.89)
  }
  g.fillStyle = ink
  g.fillRect(19,18,562,35)
  type(heading,29,43,condensed,'#111')
  g.save()
  g.transform(1,-.045,-.1,1,21,0)
  type('HARD FLIP',18,213,'169px Anton','#151515',551)
  type('HARD FLIP',15,207,'169px Anton',i%2 ? ink : 'white',551)
  g.restore()
  g.save()
  g.translate(23,685)
  g.rotate([-.07,.035,-.055,.025,-.08,-.045,-.065,0,0,-.015][i] ?? -.045)
  type(issues[i][0],0,0,'77px "Permanent Marker"',ink,540)
  g.restore()
  type(rider+'  /  '+issues[i][1],23,756,'43px Anton','#fff',452)
  g.fillStyle = '#fff'
  g.fillRect(490,709,88,56)
  g.fillStyle = '#101010'
  for (let n=0;n<25;n++) g.fillRect(496+3*n,714,1+((i*3+n*n)%3),45)
  return g.canvas.toDataURL('image/webp',.89)
}
