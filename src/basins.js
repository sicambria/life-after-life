import { hypot, abs, min, max } from './base.js'
// The same island footprints drive terrain, promenade geometry and navigation.
export const hubs = [
  [0, 0, 'The Crown', 'Welcome', 0x176560, 108],
  [-355, 170, 'Orchard', 'Nourishment', 0x98603a, 24],
  [-725, -80, 'The Lyceum', 'Learning', 0x265372, 60],
  [-350, -365, 'Cascade', 'Rest and care', 0x41756d, 36],
  [352, -310, 'Solarium', 'Listening', 0x98512c, 48],
  [735, -45, 'Wildwood', 'Garden keeping', 0x417145, 72],
  [390, 195, 'Music quay', 'Music', 0x4f426a, 84],
  [0, 455, 'Lantern shore', 'Gathering', 0x975137, 120],
].map(([x, z, name, role, color, seats], i) => ({
  x: Number(x),
  z: Number(z),
  name: String(name),
  role: String(role),
  color: Number(color),
  seats: Number(seats),
  i,
}))
export const roads = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [0, 4],
  [4, 5],
  [5, 6],
  [6, 0],
  [6, 7],
  [7, 1],
  [7, 0],
].map(([u, v]) => {
  const a = hubs[u],
    b = hubs[v],
    dx = b.x - a.x,
    dz = b.z - a.z,
    length = hypot(dx, dz)
  return { x: a.x, z: a.z, length, s: dx / length, c: dz / length, yaw: Math.atan2(dx, dz) }
})
export const deck = 4
export function onDeck(x, z, margin = 0) {
  for (const h of hubs) if (abs(x - h.x) <= 68 + margin && abs(z - h.z) <= 67 + margin) return true
  for (const r of roads) {
    const a = x - r.x,
      b = z - r.z,
      l = a * r.s + b * r.c
    if (l > -margin && l < r.length + margin && abs(a * r.c - b * r.s) < 4.7 + margin) return true
  }
  return false
}
export function nearby(x, z) {
  return hubs.reduce((a, b) => (hypot(x - b.x, z - b.z) < hypot(x - a.x, z - a.z) ? b : a))
}
