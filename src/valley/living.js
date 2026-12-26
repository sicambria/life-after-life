import { figure, loadCast } from '../shared/figure.js'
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
  // Two independent readers per island. Only the approaching pair needs a live rig.
  const cast = [
    ['Female_Adult_14', 'Female_Adult_11'],
    ['Male_Adult_03', 'Female_Adult_01'],
    ['Business_Female_02', 'Male_Adult_08'],
    ['Female_Adult_07', 'Male_Adult_12'],
    ['Male_Adult_02', 'Business_Female_03'],
    ['Female_Adult_15', 'Male_Adult_10'],
    ['Business_Male_06', 'Female_Adult_09'],
    ['Male_Adult_05', 'Business_Female_01'],
  ]
  const readers = hubs.flatMap(h => cast[h.i].map((face, index) => {
    const side = index ? 1 : -1
    const x = h.x + side * 6, z = h.z + 40
    let person, pending, greeted = false
    return (p, t, dt) => {
      const distance = Math.hypot(p.x - x, p.y - deck - 1.6, p.z - z)
      if (!person && !pending && distance < 95) {
        pending = loadCast([face]).then(() => {
          person = figure({ face, floor: deck, turns: true, ...(face === 'Female_Adult_11' ? { silver: 1, years: 1.2 } : {}) })
          person.root.userData.host = face
          person.root.position.set(x, deck, z)
          person.root.rotation.y = -side * 0.48
          person.root.visible = false
          person.hands(index ? 'clasp' : null, side * 0.4)
          scene.add(person.root)
        }).catch(error => console.warn('Reading circle', face, error))
      }
      if (!person) return
      person.root.visible = distance < 80
      if (distance > 5) greeted = false
      if (distance > 25) return
      if (distance < 3 && !greeted) {
        greeted = true
        person.nod(true)
      }
      person.smile(greeted ? 0.5 : 0.16)
      person.update(t, p, dt)
    }
  }))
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
    update(p, t, dt) {
      for (const reader of readers) reader(p, t, dt)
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
