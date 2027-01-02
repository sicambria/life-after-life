// Route through actual walk clearance, including doors and newly furnished rooms.
// Always the shortest way: then every step leaves less to go, and the lights never lead to and fro between two detours.
// Track the next visible marker to avoid cutting corners.
const STEPS = [[0, -1], [1, 0], [0, 1], [-1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]
export function route(p, goal, clear) {
  const start = [Math.round(p.x), Math.round(p.z)]
  if (!clear(...start)) {
    const neighbors = []
    for (let x = start[0] - 1; x <= start[0] + 1; x++)
      for (let z = start[1] - 1; z <= start[1] + 1; z++) if (clear(x, z)) neighbors.push([x, z])
    const d = ([x, z]) => Math.hypot(x - p.x, z - p.z)
    neighbors.sort((a, b) => d(a) - d(b))
    if (neighbors.length) start.splice(0, 2, ...neighbors[0])
  }
  const key = (x, z) => (x + 64) * 140 + z + 70
  const ahead = (x, z) => { const a = Math.abs(x - goal[0]), b = Math.abs(z - goal[1]); return Math.max(a, b) + 0.414 * Math.min(a, b) }
  const radius = clear(...goal) ? 0.75 : 1.45
  const open = [[ahead(...start), ...start]], gone = new Map([[key(...start), 0]]), from = new Map(), done = new Set()
  while (open.length) {
    const [, x, z] = open.pop(), here = key(x, z)
    if (done.has(here)) continue
    done.add(here)
    if (Math.hypot(x - goal[0], z - goal[1]) <= radius) {
      const nodes = [[x, z]]
      while (from.has(key(...nodes[0]))) nodes.unshift(from.get(key(...nodes[0])))
      return nodes
    }
    for (const [dx, dz] of STEPS) {
      const u = x + dx, v = z + dz, next = key(u, v), cost = gone.get(here) + (dx && dz ? 1.414 : 1)
      if (Math.abs(u) > 63 || Math.abs(v) > 66 || done.has(next) || cost >= (gone.get(next) ?? Infinity)) continue
      if (!clear(u, v) || !clear(x + dx * 0.5, z + dz * 0.5)) continue
      gone.set(next, cost)
      from.set(next, [x, z])
      const score = cost + ahead(u, v)
      let a = 0, b = open.length
      while (a < b) { const m = (a + b) >> 1; open[m][0] > score ? (a = m + 1) : (b = m) }
      open.splice(a, 0, [score, u, v])
    }
  }
  return []
}
const straight = (p, [x, z], clear, n) => { for (let j = 1; j <= n; j++) if (!clear(p.x + ((x - p.x) * j) / n, p.z + ((z - p.z) * j) / n)) return false; return true }
/** What is left of a way once one has come to `p`: nothing if one has left it, and then a new one is looked for. */
export function onward(p, trail, clear) {
  let best = -1, near = 1.5
  for (let i = 0; i < Math.min(9, trail.length); i++) { const d = Math.hypot(p.x - trail[i][0], p.z - trail[i][1]); if (d <= near) (near = d), (best = i) }
  if (best < 0 || (near > 0.6 && !straight(p, trail[best], clear, 5))) return []
  return best ? trail.slice(best) : trail
}
export function bearing(p, trail, clear) {
  for (let i = Math.min(6, trail.length - 1); i > 0; i--) if (straight(p, trail[i], clear, 32)) return trail[i]
  // Standing on the first step already, one is shown the second, not one's own feet.
  return trail[1] && Math.hypot(trail[0][0] - p.x, trail[0][1] - p.z) < 0.75 ? trail[1] : trail[0]
}
