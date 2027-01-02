// Can a place be walked? Every built place is asked this under ?test (see audit in prologue.js), so a bad placing is
// reported the first time anybody opens it. checks/routes.mjs opens all of them. Limits in metres.
const { hypot, atan2, PI, min, floor } = Math
const C = 0.1, SIDES = 12
export const LIMITS = { gap: 0.6, floor: 5, thing: 1.35, person: 1.7, seat: 1.45, door: 1.2 }
/** All the open floor that connects to (sx, sz), as cells of C. */
function flood(free, sx, sz) {
  const seen = new Set(), queue = []
  // One may be set down close to something: the nearest open cell counts as the start.
  let from = null
  for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) if (free(sx + a * C, sz + b * C) && (!from || hypot(a, b) < hypot(...from))) from = [a, b]
  if (!from) return queue
  seen.add(from + ''), queue.push(from)
  for (let q = 0; q < queue.length && q < 60000; q++)
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = [queue[q][0] + a, queue[q][1] + b], k = n + ''
      if (!seen.has(k) && free(sx + n[0] * C, sz + n[1] * C)) seen.add(k), queue.push(n)
    }
  return queue.map(([a, b]) => [sx + a * C, sz + b * C])
}
/** From how many of twelve directions a place on the floor can be come up to, and how near. */
function round(open, x, z, reach) {
  const sides = new Set()
  let near = Infinity
  for (const [a, b] of open) {
    const d = hypot(a - x, b - z)
    near = min(near, d)
    if (d <= reach) sides.add(floor(((atan2(a - x, b - z) + PI) / (2 * PI)) * SIDES) % SIDES)
  }
  return { near, sides: sides.size }
}
/** What is wrong with a place, in words; an empty list when nothing is.
 *  `spots`: everything to be reached, as [name, x, z, kind, sides]; `starts`: everywhere the game may set somebody down. */
export function audit(free, [sx, sz], spots, starts = []) {
  const bad = [], open = flood((x, z) => free(x, z), sx, sz), wide = flood((x, z) => free(x, z, LIMITS.gap / 2), sx, sz)
  if (!free(sx, sz)) bad.push('one arrives inside something')
  if (open.length * C * C < LIMITS.floor) bad.push(`only ${(open.length * C * C).toFixed(1)} m² to walk on`)
  for (const [name, x, z, kind, sides = 3] of spots) {
    const at = round(open, x, z, LIMITS[kind]), easy = round(wide, x, z, LIMITS[kind])
    if (at.near > LIMITS[kind]) bad.push(`${name}: nobody gets nearer than ${at.near.toFixed(2)} m (${LIMITS[kind]})`)
    else if (easy.near > LIMITS[kind]) bad.push(`${name}: the way there is narrower than ${LIMITS.gap} m`)
    else if (at.sides < sides) bad.push(`${name}: can be come up to from ${at.sides} of ${SIDES} sides only (${sides})`)
  }
  for (const [name, x, z] of starts) if (round(open, x, z, 0.45).near > 0.45) bad.push(`${name}: set down where one cannot walk on (${round(open, x, z, 1).near.toFixed(2)} m)`)
  return bad
}
