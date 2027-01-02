// One step on foot. Where the way ahead is closed, the step turns along whatever closes it (a wall, a table, the bend of a
// path), as little as it has to. Trying the two axes of the room alone holds a walker fast at every round or slanting edge.
const { hypot, sin, cos, PI } = Math
const TURNS = [0, 12, -12, 24, -24, 36, -36, 48, -48, 60, -60, 72, -72, 82, -82].map((a) => (a * PI) / 180)
/** Where a step of (dx, dz) from (x, z) leads, over whatever `free(x, z)` allows. */
export function glide(free, x, z, dx, dz) {
  const long = hypot(dx, dz)
  if (long < 1e-6) return [x, z, 0]
  if (!free(x, z)) {
    // Something has come to stand here, or one was set down too close: out of it by the shortest way, never held.
    for (let r = 0.05; r < 1.2; r += 0.05)
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * 2 * PI
        if (free(x + r * sin(a), z + r * cos(a))) return [x + Math.min(long, r) * sin(a), z + Math.min(long, r) * cos(a), long]
      }
  }
  for (const a of TURNS) {
    const k = cos(a), u = k * (dx * cos(a) - dz * sin(a)), v = k * (dx * sin(a) + dz * cos(a))
    if (free(x + u, z + v)) return [x + u, z + v, hypot(u, v)]
  }
  return [x, z, 0]
}
