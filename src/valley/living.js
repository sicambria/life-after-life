import { reef } from '../meditate/reef.js'
import { time } from '../light.js'
import * as T from 'three'
import { batch, ball, mat, scene } from '../base.js'
import { hubs, onDeck, deck } from '../basins.js'
import { height } from '../land.js'

export const wrap = (x) => x - 3600 * Math.floor((x + 1800) / 3600)
const bark = new T.CylinderGeometry(0.55, 1, 1, 6)
const crown = new T.DodecahedronGeometry()
const pigment = mat(0xffffff, { flatShading: true })
function tree(group, x, y, z, h, type) {
  const put = (shape, dx, dy, dz, w, size, color, tilt = 0) =>
    group.place(shape, pigment, x + dx * h, y + dy * h, z + dz * h, w * h, size * h, w * h, 0, 0, tilt, color)
  put(bark, 0, 0.31, 0, 0.032, 0.72, type === 1 ? 0xb5a385 : 0x654736)
  const colors = [
    [0x577749, 0x799351, 0x92ab5c],
    [0x668456, 0x91ad6b, 0xb7bf79],
    [0xae6740, 0xd89547, 0xffc969],
    [0x9a5761, 0xdb8d89, 0xffcabe],
  ][type]
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4 + x,
      w = type === 1 ? 0.09 : 0.21
    const r = i === 4 ? 0 : w
    put(
      crown,
      r * Math.sin(a),
      0.57 + i * 0.068,
      r * Math.cos(a),
      w * 1.16,
      type === 1 ? 0.24 : 0.18,
      colors[i >> 1],
      0.25 * Math.sin(a),
    )
  }
}

export function living() {
  // Spatial batches let the camera and shadow pass skip distant hillsides.
  const stands = new Map()
  let seed = 143
  const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
  for (let i = 0; i < 24000; i++) {
    const x = random() * 2400 - 1200,
      z = random() * 1800 - 900,
      y = height(x, z)
    if (
      y < 1 ||
      y > 155 ||
      onDeck(x, z, 7) ||
      Math.abs(height(x + 3, z) - y) > 3 ||
      (x < -145 && x > -220 && z < -35 && z > -215)
    )
      continue
    const type = Math.floor(2 + Math.sin(x * 0.037) + Math.cos(z * 0.045) + random() * 0.45) % 4
    const tile = Math.floor(x / 300) + 10 * Math.floor(z / 300)
    if (!stands.has(tile)) stands.set(tile, batch(scene))
    tree(stands.get(tile), x, y, z, 5 + random() * 9, type)
  }
  for (const stand of stands.values()) stand.done()
  const grove = batch(scene)
  // Fictional neighbors stand beside the path. No collision or forced approach.
  for (const h of hubs)
    for (const side of [-1, 1]) {
      const x = h.x + side * 6,
        z = h.z + 40
      if (!onDeck(x, z)) continue
      const skin = [0x9f6046, 0xd09775, 0x764935, 0xe7b58e][h.i % 4]
      // Layer the tunic, waist sash and mantle over a tapered silhouette.
      const hair = [0x322525, 0x513627, 0xd4cac1, 0x392e34][(h.i + (side + 1)) % 4]
      const angle = -side * 0.48,
        c = Math.cos(angle),
        s = Math.sin(angle)
      const gold = 0xe8b868
      const part = (dx, y, dz, w, size, depth, color, tilt = 0, shape = ball) =>
        grove.place(
          shape,
          pigment,
          x + c * dx + s * dz,
          deck + y,
          z - s * dx + c * dz,
          w,
          size,
          depth,
          angle,
          0,
          tilt,
          color,
        )
      part(0, 0.54, 0, 0.273, 1, 0.211, h.color, 0, bark)
      part(0, 0.085, 0, 0.271, 0.035, 0.21, gold, 0, bark)
      part(0, 1.142, 0, 0.221, 0.31, 0.149, h.color)
      part(0, 1.015, 0, 0.198, 0.063, 0.159, gold)
      part(0, 1.35, 0, 0.086, 0.13, 0.083, skin)
      part(0, 1.54, 0, 0.136, 0.183, 0.146, skin)
      part(0, 1.596, -0.049, 0.152, 0.177, 0.136, hair)
      for (let i = 0; i < 8; i++) {
        const a = i * 0.79
        part(
          0.102 * Math.sin(a),
          1.676 + 0.019 * Math.sin(i * 4),
          0.082 * Math.cos(a),
          0.065,
          0.069,
          0.074,
          hair,
        )
      }
      if (side > 0) part(0, 1.658, -0.16, 0.092, 0.103, 0.095, hair)
      part(0, 1.514, 0.139, 0.019, 0.033, 0.025, skin)
      part(0, 1.463, 0.132, 0.033, 0.007, 0.009, 0x853e38)
      for (const d of [-1, 1]) {
        part(d * 0.135, 1.523, -0.01, 0.023, 0.043, 0.026, skin)
        part(d * 0.14, 1.468, 0.008, 0.014, 0.027, 0.014, gold)
        part(d * 0.051, 1.554, 0.135, 0.024, 0.012, 0.008, 0xffecc9)
        part(d * 0.051, 1.554, 0.142, 0.011, 0.012, 0.006, 0x312326)
        part(d * 0.055, 1.59, 0.132, 0.035, 0.007, 0.009, hair, -0.11 * d)
        part(d * 0.217, 1.14, 0, 0.089, 0.24, 0.105, h.color, d * 0.19)
        part(d * 0.246, 0.874, 0.037, 0.083, 0.177, 0.087, h.color, -d * 0.19)
        part(d * 0.218, 0.717, 0.058, 0.051, 0.089, 0.044, skin)
        part(d * 0.081, 1.299, 0.098, 0.134, 0.024, 0.048, gold, d * 0.62)
        part(d * 0.097, 0.052, 0.063, 0.078, 0.05, 0.134, 0x403234)
      }
      part(0, 1.21, 0.15, 0.032, 0.043, 0.021, gold)
    }
  grove.done()
  let reefUpdate
  const school = new T.Group()
  scene.add(school)
  function turtles() {
    for (let i = 0; i < 6; i++) {
      const turtle = new T.Group()
      school.add(turtle)
      turtle.scale.setScalar(1.5 + (i % 3) * 0.29)
      const b = batch(turtle)
      function part(x, y, z, w, h, d, tint, tilt = 0) {
        b.place(ball, pigment, x, y, z, w, h, d, 0, tilt, 0, tint)
      }
      part(0, -0.04, 0, 0.44, 0.093, 0.33, 0xe2b75c)
      part(0, 0.012, 0, 0.43, 0.17, 0.319, 0x35452d)
      for (let j = -2; j <= 2; j++)
        for (let k = -1; k <= 1; k++) {
          const r = j * j * 0.131 + k * k * 0.29
          part(
            j * 0.14,
            0.163 - 0.098 * r,
            k * 0.156,
            0.088,
            0.033,
            0.092,
            (j + k + i) % 2 ? 0x968641 : 0x607032,
          )
        }
      part(0.444, 0.013, 0, 0.17, 0.096, 0.107, 0x92ad5b)
      for (const d of [-1, 1]) {
        part(0.529, 0.051, 0.081 * d, 0.022, 0.024, 0.022, 0x071f26)
        part(-0.335, -0.053, 0.215 * d, 0.153, 0.03, 0.071, 0x869e5e, 0.45 * d)
        const fin = new T.Group()
        fin.position.set(0.211, -0.03, 0.208 * d)
        turtle.add(fin)
        const flipper = batch(fin)
        flipper.place(ball, pigment, -0.081, 0, d * 0.186, 0.102, 0.036, 0.286, 0, -0.39 * d, 0, 0x97aa52)
        flipper.done()
      }
      b.done()
    }
  }
  const props = new T.Group()
  scene.add(props)
  function plant(items) {
    for (const mesh of props.children) mesh.dispose()
    props.clear()
    const group = batch(props)
    for (const [x, z, h, type] of items) tree(group, x, height(x, z), z, h, type)
    group.done()
  }
  return {
    plant,
    update(p, t) {
      if (!reefUpdate && p.y < 0) {
        reefUpdate = reef(scene, time, height, false)
        turtles()
      }
      reefUpdate?.(p)
      school.visible = p.y < 0 && Math.hypot(p.x - 95, p.z - 213) < 80
      if (!school.visible) return
      school.children.forEach((fish, i) => {
        const angle = t * 0.106 + i * 1.047,
          r = 8 + i * 0.73
        const x = 95 + r * Math.sin(angle),
          z = 208 + r * Math.cos(angle)
        fish.position.set(x, -4.72 - (i % 3) + 0.79 * Math.sin(angle * 2), z)
        fish.visible = height(x, z) < fish.position.y - 1
        fish.rotation.y = angle
        fish.children[0].rotation.x = Math.sin(1.67 * t + i) * 0.69
        fish.children[1].rotation.x = -fish.children[0].rotation.x
      })
    },
  }
}
