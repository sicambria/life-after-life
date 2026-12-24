// Route through actual walk clearance, including doors and newly furnished rooms.
// Search toward the goal first. Track the next visible marker to avoid cutting corners.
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
  const queue = [start],
    from = new Map([[start.join(), null]])
  const cost = ([x, z]) => Math.hypot(x - goal[0], z - goal[1])
  const radius = clear(...goal) ? 0 : 1.45
  while (queue.length) {
    const point = queue.pop(),
      [x, z] = point
    if (cost(point) <= radius) {
      const nodes = []
      for (let at = point; at; at = from.get(at.join())) nodes.push(at)
      return nodes.reverse()
    }
    for (const [dx, dz] of [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      const u = x + dx,
        v = z + dz,
        next = [u, v]
      if (Math.abs(u) > 63 || Math.abs(v) > 66 || from.has(next.join())) continue
      if (!clear(u, v) || !clear(x + dx * 0.5, z + dz * 0.5)) continue
      from.set(next.join(), point)
      const score = cost(next)
      let i = queue.length
      while (i && cost(queue[i - 1]) < score) i--
      queue.splice(i, 0, next)
    }
  }
  return []
}
export function bearing(p, trail, clear) {
  for (let i = Math.min(6, trail.length - 1); i > 0; i--) {
    const [x, z] = trail[i]
    let clearLine = true
    for (let j = 1; j <= 32; j++) {
      if (!clear(p.x + ((x - p.x) * j) / 32, p.z + ((z - p.z) * j) / 32)) {
        clearLine = false
        break
      }
    }
    if (clearLine) return trail[i]
  }
  return trail[0]
}
