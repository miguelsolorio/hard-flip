// The murals on both secret sheds face the street. Use the shed's actual
// footprint for contact so an artist can move the whole line in one place.
export function addWalls({ props, style, box, rod, poly, light, metal, addRail, flush, heightAt, solids, rails }) {
  const walls = []
  for (const room of props.rooms) {
    for (const wall of room.walls.filter((w) => w.part)) {
      const side = Math.sign(wall.x - room.x)
      const face = wall.x + side * 0.23
      // Catch the high rail on the way back down from a wallie. Cantilever
      // it from the shed, keeping the lower passage open to street traffic.
      const outer = face + 2.56 * side
      const z = room.z
      const end = z - 10.4, entry = z - 0.5
      const clear = !solids.some((b) =>
        Math.abs(b.x - outer) < b.w / 2 + 0.6 && Math.abs(b.z - (z - 5.5)) < b.d / 2 + 5.6)
      const route = { x: wall.x, z: wall.z, w: wall.w, d: wall.d, h: 6.6, side, face, outer }
      walls.push(route)
      if (!clear || [end, z - 5, entry].some((v) => heightAt(outer, v) > 0.05)) continue
      // Keep the launch lane clear of an existing low grind. Otherwise
      // holding Grind on the way in would lock onto that instead of the wall.
      const launch = face + side * 2.18
      const busy = rails.some(r =>
        Math.min(r.x1,r.x2) <= launch + 1.25 && Math.max(r.x1,r.x2) >= launch - 1.25 &&
        Math.min(r.z1,r.z2) <= z + 11 && Math.max(r.z1,r.z2) >= z + 4)
      if (busy) continue
      const height = 2.94
      addRail([outer, height, entry], [outer, height, end])
      route.transfer = rails.at(-1)
      for (const v of [entry - 0.13, z - 5.4, end + 0.13]) {
        box(face, height - 0.35, v, 0.16, 0.85, 0.29, style.iron, metal)
        rod([face, height - 0.12, v], [outer, height - 0.12, v], 0.074, style.accent, metal, 8)
        rod([face, height - 0.65, v], [outer - side * 1.4, height - 0.12, v], 0.057, style.iron, metal)
      }
      // Arrows start on the approach lane and converge on the mural.
      for (let i = 0; i < 4; i++) {
        const tx = face + side * (2.25 - i * 0.43), tz = z + 12.6 - i * 1.34
        const point = (a, b) => [tx + a + b * side * 0.34, 0.036, tz + b - a * side * 0.34]
        for (const k of [-1, 1]) {
          poly([point(0,-.4),point(k*.54,.16),point(k*.54,.39),point(0,-.17)], 0xffdc57, light)
        }
      }
    }
  }
  flush()
  return walls
}
