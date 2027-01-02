import { streams, fountain as splash } from './water.js'
import * as T from 'three'
import {
  scene,
  tex,
  mat,
  batch,
  pi,
  tau,
  cos,
  sin,
  rnd,
  paint,
  card,
  cube,
  ball,
  column,
  abs,
  hypot,
  clamp,
} from './base.js'
import { hubs, roads, deck } from './basins.js'
import { wetSurface } from './light.js'
export const rooms = [],
  blocks = [],
  beds = [], // raised lawns: centre x and z, half width and depth, height above the paving
  districts = []
const shapes = {},
  m = {},
  archCache = new Map()
export { m as materials }
function arch(w, h) {
  const id = w + '-' + h
  if (!archCache.has(id)) {
    const line = new T.Shape(),
      r = w / 2
    line.moveTo(-r, 0)
    line.absarc(0, 0, r, pi, 0, true)
    line.lineTo(r, h)
    line.lineTo(-r, h)
    line.closePath()
    const g = new T.ExtrudeGeometry(line, { depth: 1, bevelEnabled: false, curveSegments: 10 })
    g.translate(0, 0, -0.5)
    archCache.set(id, g)
  }
  return archCache.get(id)
}
function finish() {
  const surface = (name, scale, color, r) => {
    const a = tex[name + '_Diffuse'].clone(),
      n = tex[name + '_nor_gl'].clone()
    for (const t of [a, n]) t.repeat.setScalar(scale)
    return mat(color, { map: a, normalMap: n, roughness: r, normalScale: new T.Vector2(0.32, 0.32) })
  }
  m.stone = surface('white_plaster_02', 3, 0xfff4e3, 0.74)
  m.lawn = mat(0x99b678, { map: tex.turf })
  m.blossom = mat(0xffffff, {
    map: paint(256, 256, (g) => {
      for (let j = 0; j < 26; j++) {
        const u = rnd() * 192 + 32,
          v = rnd() * 166 + 29
        g.strokeStyle = '#58804c'
        g.lineWidth = 3
        g.beginPath()
        g.moveTo(127, 256)
        g.lineTo(u, v)
        g.stroke()
        g.save()
        g.translate(u, v)
        g.scale(0.5 + rnd(), 0.32 + rnd() * 0.47)
        for (let i = 0; i < 15; i++) {
          g.rotate(0.418879)
          g.fillStyle = i % 3 ? '#ffefd0' : '#ffccad'
          g.beginPath()
          g.ellipse(0, 8, 3, 9, 0, 0, tau)
          g.fill()
        }
        g.fillStyle = '#aa4619'
        g.beginPath()
        g.arc(0, 0, 5, 0, tau)
        g.fill()
        g.restore()
      }
    }),
    alphaTest: 0.42,
    side: T.DoubleSide,
  })
  m.glass = mat(0x56868f, { metalness: 0.41, roughness: 0.12 })
  m.pool = mat(0x419791, {
    roughness: 0.115,
    metalness: 0.3,
    normalMap: tex.normal.clone(),
    normalScale: new T.Vector2(0.14, 0.14),
  })
  m.pool.normalMap.repeat.set(4, 4)
  m.water = streams(m.pool)
  shapes.jet = new T.PlaneGeometry(1, 1, 80, 10)
  shapes.jet.boundingSphere = new T.Sphere(new T.Vector3(0, 1.6, 2.5), 3.5)
  m.window = mat(0x233536, { metalness: 0.54, roughness: 0.12 })
  m.jade = mat(0x164945, { roughness: 0.38, metalness: 0.28 })
  m.mosaic = mat(0xffffff, {
    map: paint(512, 512, (g, w, h) => {
      g.fillStyle = '#20524d'
      g.fillRect(0, 0, w, h)
      for (let x = 0; x <= 512; x += 64)
        for (let y = 0; y <= 512; y += 64) {
          g.save()
          g.translate(x, y)
          for (let i = 0; i < 8; i++) {
            g.rotate(pi / 4)
            g.strokeStyle = '#ecb96b'
            g.lineWidth = 1.7
            g.fillStyle = i % 2 ? '#326868' : '#244550'
            g.beginPath()
            g.moveTo(0, 0)
            g.lineTo(12, 18)
            g.lineTo(0, 38)
            g.lineTo(-12, 18)
            g.closePath()
            g.fill()
            g.stroke()
          }
          g.restore()
        }
    }),
    roughness: 0.44,
  })
  m.lime = mat(0xfff5e6, { map: tex.rock, roughness: 0.77 })
  m.trim = surface('marble_01', 2, 0xfff6e4, 0.28)
  m.wood = surface('herringbone_parquet', 3, 0xd9b38d, 0.42)
  m.gold = mat(0xd6a057, { roughness: 0.31, metalness: 0.69 })
  m.bronze = mat(0x56432d, { roughness: 0.4, metalness: 0.53 })
  m.roof = mat(0xffffff, {
    metalness: 0.53,
    roughness: 0.32,
    normalMap: tex.normal,
    normalScale: new T.Vector2(0.12, 0.12),
  })
  // Opal glass round a flame: brightest where one looks through to it, amber and dimmer toward the edge.
  m.glow = mat(0x9a7444, { emissive: 0xffb150, emissiveIntensity: 4, roughness: 0.2 })
  m.glow.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      float through=saturate(dot(normalize(normal),normalize(vViewPosition)));
      // The flame stands a little below the middle; the glass around it carries only what it can spread.
      vec2 off=normalize(normal).xy-normalize(vViewPosition).xy+vec2(0.,.2);
      float flame=exp(-(off.x*off.x*16.+off.y*off.y*5.));
      totalEmissiveRadiance*=mix(vec3(.05,.03,.02),vec3(.2,.21,.3),pow(through,1.6))+vec3(.95,1.15,1.7)*flame;`,
    )
  }
  m.velvet = mat(0xffffff, { roughness: 0.9 })
  m.dark = mat(0x4a281b)
  m.leaves = mat(0xffffff, { map: tex.fern, alphaMap: tex.mask, alphaTest: 0.46, side: T.DoubleSide })
  m.leaves.userData.noShadow = false
  m.leaves.emissive.set(0x111909)
  m.flame = new T.SpriteMaterial({
    map: paint(128, 128, (c) => {
      const gradient = c.createRadialGradient(64, 64, 1, 64, 64, 64)
      gradient.addColorStop(0, '#fff4b4ea')
      gradient.addColorStop(0.15, '#ffa0396e')
      gradient.addColorStop(0.46, '#f2782324')
      gradient.addColorStop(1, '#ee8c2500')
      c.fillStyle = gradient
      c.fillRect(0, 0, 128, 128)
    }),
    depthWrite: false,
    blending: T.AdditiveBlending,
    transparent: true,
    opacity: 0.45,
  })
  m.ao = new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map: paint(128, 128, (c) => {
      const gradient = c.createRadialGradient(64, 64, 6, 64, 64, 64)
      gradient.addColorStop(0, '#160d06d5')
      gradient.addColorStop(0.56, '#20120979')
      gradient.addColorStop(1, '#170f0500')
      c.fillStyle = gradient
      c.fillRect(0, 0, 128, 128)
    }),
  })
  const a = tex.path.clone(),
    n = tex.normal.clone()
  a.repeat.set(23, 23)
  n.repeat.copy(a.repeat)
  m.paving = wetSurface(mat(0xfff1da, { map: a, normalMap: n, normalScale: new T.Vector2(0.6, 0.6) }))
  shapes.dome = new T.SphereGeometry(1, 40, 16, 0, tau, 0, pi / 2)
  shapes.rib = new T.TorusGeometry(1, 0.009, 5, 32, pi)
  shapes.cornice = new T.TorusGeometry(1, 0.036, 6, 48)
  shapes.crown = new T.ConeGeometry(1, 1, 14)
}
function kit(parent) {
  const b = batch(parent),
    p = b.place
  const box = (...q) => p(cube, ...q)
  const drum = (material, x, y, z, r, h) => p(column, material, x, y, z, r, h, r)
  const ao = (x, y, z, w, d, a = 0) => p(card, m.ao, x, y + 0.016, z, w, d, 1, a, -pi / 2)
  function col(x, z, h, r = 0.29) {
    drum(m.trim, x, h / 2, z, r, h)
    for (const y of [0.14, h - 0.15]) drum(m.trim, x, y, z, r * 1.55, 0.27)
    for (const y of [0.36, h - 0.38]) drum(m.gold, x, y, z, r * 1.16, 0.13)
    ao(x, 0, z, 2, 2)
  }
  function dome(x, y, z, r, h, tint, detail) {
    drum(m.trim, x, y + 0.12, z, r * 1.09, 0.48)
    drum(m.gold, x, y + 0.48, z, r * 1.04, 0.22)
    p(shapes.dome, m.roof, x, y + 0.48, z, r, h, r, 0, 0, 0, tint)
    if (detail)
      for (let j = 0; j < 12; j++)
        p(shapes.rib, m.gold, x, y + 0.48, z, r * 1.006, h * 1.003, r, (j * pi) / 12)
    drum(m.gold, x, y + h + 0.6, z, r * 0.09, 0.44)
    p(shapes.crown, m.gold, x, y + h + 1.67, z, 0.21, 2.1, 0.21)
  }
  function garden(x, z, s) {
    drum(m.lime, x, 0.32, z, s, 0.65)
    drum(m.gold, x, 0.65, z, s + 0.03, 0.07)
    drum(m.dark, x, 0.68, z, s * 0.94, 0.08)
    ao(x, 0, z, s * 3, s * 3)
    drum(m.dark, x, 2.25, z, 0.145, 4)
    for (let j = 0; j < 7; j++) {
      const a = j * 2.4,
        r = s * (0.23 + 0.5 * rnd()),
        k = 0.54 + rnd() * 0.6
      p(column, m.dark, x + cos(a) * r * 0.52, 3.27, z - sin(a) * r * 0.52, 0.066, 2.36, 0.066, a, 0, -0.56)
      for (let i = 0; i < 12; i++) {
        const f = i * 2.4
        p(
          card,
          m.leaves,
          x + cos(a) * r + cos(f) * k,
          4.1 + sin(i * 2) * 0.75 + k,
          z - sin(a) * r + sin(f) * k,
          3.03,
          2.54,
          1,
          f,
          0.76 * sin(f * 3),
          0,
          j % 4 === 0 ? 0xffc3d5 : 0xe0efae,
        )
      }
    }
    for (let i = 0; i < 50; i++) {
      const a = i * 2.4
      p(card, m.leaves, x + cos(a) * s * 0.8, 1.13, z + sin(a) * s * 0.8, 1.7, 1.45, 1, a, rnd(), 0, 0xc8d390)
    }
  }
  return { ...b, p, box, drum, ao, col, dome, garden }
}
function shell(room) {
  const { w, d, h, hall, x, z, yaw, hub } = room
  const parent = new T.Group()
  parent.position.set(x, deck, z)
  parent.rotation.y = yaw
  scene.add(parent)
  room.root = parent
  const { box, p, done, col, dome, drum, ao } = kit(parent)
  const X = w / 2,
    Z = d / 2,
    entry = hall ? 6 : 3,
    shoulder = hall ? 4.8 : 2.75
  // Both leaves of the portal are permanently open.
  for (const side of [-1, 1]) {
    box(m.stone, (side * (X + entry / 2)) / 2, h / 2, Z, X - entry / 2, h, 0.56)
    box(m.trim, side * (entry / 2 + 0.16), shoulder / 2, Z + 0.14, 0.31, shoulder, 0.64)
  }
  p(arch(entry, h - shoulder), m.stone, 0, shoulder, Z, 1, 1, 0.56)
  box(m.stone, 0, h * 0.5, -Z, w, h, 0.54)
  for (const side of [-1, 1]) {
    const bays = hall ? 6 : 3,
      gap = d / bays - 0.6,
      y = hall ? 4.6 : 2.6
    for (let i = 0; i < bays; i++) {
      const v = -Z + ((i + 0.5) * d) / bays
      p(arch(gap, h - y), m.stone, side * X, y, v, 1, 1, 0.6, pi / 2)
      box(m.stone, side * X, h / 2, v - (d / bays) * 0.5, 0.6, h, 0.61)
      box(m.trim, side * X, 1, v, 0.64, 2, gap)
      box(m.trim, side * X, 2, v, 0.8, 0.12, gap)
    }
  }
  box(m.wood, 0, 0.018, 0, w, 0.03, d)
  box(m.dark, 0, h, 0, w, 0.32, d)
  box(m.trim, 0, h + 0.22, 0, w + 1.3, 0.34, d + 1)
  box(m.gold, 0, h + 0.47, 0, w + 1.6, 0.14, d + 1.26)
  box(m.stone, 0, h + 0.65, 0, w + 0.88, 0.27, d + 0.8)
  const count = hall ? 6 : 4,
    bay = w / count
  for (let i = 0; i <= count; i++) {
    const u = -X + i * bay
    if (!u) continue
    col(u, Z + 2.7, h - 0.33, hall ? 0.38 : 0.23)
  }
  box(m.trim, 0, h - 0.23, Z + 1.62, w + 1.3, 0.48, 3.84)
  box(m.gold, 0, h + 0.07, Z + 3.43, w + 1.44, 0.12, 0.23)
  for (let i = 0; i < count; i++) {
    if (i === count / 2 || i === count / 2 - 1) continue
    p(arch(bay, bay * 0.55), m.stone, -X + (i + 0.5) * bay, h - 0.4 - bay * 0.55, Z + 2.7, 1, 1, 0.43)
  }
  for (const side of [-1, 1]) {
    box(m.gold, side * (entry / 2 + 0.64), 2.47, Z + 0.43, 0.22, 1.7, 0.3)
    p(ball, m.glow, side * (entry / 2 + 0.64), 2.64, Z + 0.71, 0.21, 0.42, 0.21)
  }
  // Arcade glazing, inset mosaic spandrels and a projecting cornice.
  const signH = hall ? 8.8 : 5
  for (const sign of [-1, 1]) {
    const span = X - entry / 2
    for (const v of [-1, 1]) {
      const depth = Z * v
      for (const y of [0.38, 1.04, h - 1.21, h - 0.73]) {
        box(
          y === 0.38 ? m.trim : m.gold,
          sign * (entry / 2 + span * 0.5),
          y,
          depth + 0.325 * v,
          span,
          y === 0.38 ? 0.73 : 0.117,
          0.21,
        )
      }
      for (let j = 0; j < (hall ? 3 : 2); j++) {
        const rad = hall ? 1.37 : 0.77,
          cx = sign * (entry / 2 + (span * (j + 0.5)) / (hall ? 3 : 2))
        const head = hall ? 6.92 : 3.83
        box(m.window, cx, (head + 1.23) / 2, depth + v * 0.34, rad * 2, head - 1.23, 0.09)
        p(ball, m.window, cx, head, depth + v * 0.35, rad, rad, 0.045)
        p(shapes.rib, m.gold, cx, head, depth + v * 0.44, rad, rad, 2)
        for (const k of [-1, 1]) {
          box(m.trim, cx + k * rad, head * 0.5 + 0.5, depth + v * 0.43, 0.155, head - 1, 0.18)
          box(m.gold, cx + k * rad * 0.41, head * 0.5 + 0.66, depth + v * 0.43, 0.048, head - 1, 0.064)
        }
        for (let k = 0; k < 4; k++)
          box(m.gold, cx, 1.27 + ((head - 1.27) * k) / 3, depth + v * 0.45, rad * 2, 0.051, 0.12)
        box(m.trim, cx, 1.1, depth + v * 0.45, rad * 2.28, 0.18, 0.43)
      }
    }
    for (const side of [-1, 1]) box(m.mosaic, side * X, h - 1.02, 0, 0.68, 0.69, d)
  }
  box(m.mosaic, 0, h - 0.45, Z + 3.52, w + 1.4, 0.67, 0.11)
  box(m.gold, 0, h - 0.86, Z + 3.54, w + 1.64, 0.12, 0.24)
  box(m.trim, 0, h + 0.27, Z + 3.51, w + 1.83, 0.33, 0.38)
  const seal = hall ? 1.07 : 0.55
  p(ball, m.jade, 0, signH, Z + 0.37, seal, seal, 0.11)
  p(shapes.cornice, m.gold, 0, signH, Z + 0.44, seal, seal, 0.6)
  for (let i = 0; i < 10; i++)
    p(cube, m.gold, 0, signH, Z + 0.5, 0.036, seal * 1.66, 0.04, 0, 0, (i * pi) / 10)
  if (hall) {
    const r = 8.6 + (hub.i % 3),
      drumH = hub.i === 0 ? 10 : 4 + (hub.i % 4)
    drum(m.stone, 0, h + drumH / 2, 0, r, drumH)
    for (let i = 0; i < 28; i++) {
      const a = (i * tau) / 28
      drum(m.trim, sin(a) * r, h + drumH * 0.5, cos(a) * r, 0.23, drumH)
      box(m.bronze, sin(a + 0.11) * r, h + drumH * 0.5, cos(a + 0.11) * r, 0.95, drumH * 0.66, 0.15, a + 0.11)
    }
    dome(0, h + drumH, 0, r + 0.5, r * (hub.i === 0 ? 1.36 : 0.86), hub.color, true)
    for (const side of [-1, 1])
      for (const t of [-1, 1]) {
        const y = h + 2 + (hub.i % 2) * 3
        drum(m.stone, side * (X - 1), h + (y - h) / 2, t * (Z - 1), 2.56, y - h)
        dome(side * (X - 1), y, t * (Z - 1), 2.72, 3, hub.i % 2 ? 0xab6233 : hub.color, false)
      }
  } else if (room.name === 'Conservatory') {
    for (let j = -8; j <= 8; j += 4) {
      p(shapes.dome, m.glass, j * 0.84, h + 0.7, 0, 2.4, 3, 7)
      p(shapes.rib, m.gold, j * 0.84, h + 0.79, 0, 7, 3, 7, pi / 2)
    }
    for (let i = -3; i <= 3; i++) box(m.gold, 0, h + 1.25 + 2.52 * cos(i * 0.38), i * 1.94, 15, 0.095, 0.092)
  } else if (room.name === 'Reading room') {
    const radius = 4
    for (const dir of [-1, 1]) {
      drum(m.stone, dir * 4.2, h + 1.6, 0, radius, 2.4)
      for (let n = 0; n < 18; n++)
        drum(
          m.gold,
          dir * 4.2 + sin((n * tau) / 18) * radius,
          h + 1.6,
          cos((n * tau) / 18) * radius,
          0.07,
          2.4,
        )
      dome(dir * 4.2, h + 2.7, 0, radius, 3.9, hub.color, true)
    }
  } else if (room.name === 'Quiet room') dome(0, h + 0.7, 0, 5, 3.6, hub.color, true)
  else {
    for (let j = -1; j <= 1; j++)
      dome(4.7 * j, h + 0.74, 0, 2.4, 2.25, room.slot === 2 ? 0xad6537 : hub.color, false)
  }
  ao(0, 0.035, -Z + 0.14, w * 1.8, 3.7)
  done()
}
const jobs = [
  ['Welcome', 'Light the welcome lantern', 'A low amber light marks the way back to the water.'],
  ['Nourishment', 'Lay a place', 'A place is ready for a late arrival.'],
  ['Learning', 'Open the atlas', 'Follow the ring of islands from Orchard to the Lyceum.'],
  ['Rest and care', 'Lower the lights', 'The lamps soften. Take a moment here.'],
  ['Listening', 'Place a listening stone', 'The stone holds a pause. No answer is expected.'],
  ['Garden keeping', 'Water the seedlings', 'New leaves unfold by the basin.'],
  ['Music', 'Sound the chime', 'Listen as the last note fades.'],
  ['Gathering', 'Set the circle', 'The lamp is lit for the next meeting.'],
  ['Tea room', 'Pour tea', 'Two cups rest on the low table.'],
  ['Reading room', 'Open a book', '“The water remembers the color of every sky.”'],
  ['Conservatory', 'Tend the flowers', 'The flowers turn toward the light.'],
  ['Quiet room', 'Light a candle', 'A single light settles beside the chair.'],
]
export function city() {
  finish()
  for (const hub of hubs) {
    const parent = new T.Group()
    parent.position.set(hub.x, deck, hub.z)
    scene.add(parent)
    const { box, p, done, garden, drum } = kit(parent)
    const far = new T.Group()
    far.position.copy(parent.position)
    scene.add(far)
    const proxy = kit(far)
    proxy.box(m.trim, 0, -3.51, 0, 136, 7, 134)
    proxy.box(m.paving, 0, -0.085, 0, 136, 0.17, 134)
    for (let j = -3; j <= 3; j++)
      for (const k of [-1, 1]) {
        const x = k * (j >= 0 ? 15 : 25),
          z = j * 17 + 5
        proxy.p(ball, m.lawn, x, 4.15, z, 2.8, 2.6, 2.8)
      }
    districts.push({ parent, far, hub })
    box(m.lime, 0, -3.6, 0, 136, 7, 134)
    for (let j = -1; j <= 1; j += 2)
      for (let i = -1; i <= 1; i += 2) {
        const x = j * 48,
          z = i * 56
        for (let k = 0; k < 5; k++) {
          const xp = x + (k - 2) * 6
          garden(xp, z, 2.44)
          blocks.push([hub.x + xp, hub.z + z, 2.6])
        }
      }
    for (const a of [0, pi / 2, pi, pi * 1.5]) {
      for (let j = -10; j <= 10; j++) {
        const x = 6.32 * j * cos(a) + 67 * sin(a),
          z = 67 * cos(a) - 6.32 * j * sin(a)
        p(arch(6.32, 3.37), m.trim, x, -3.72, z, 1, 1, 2.76, a)
        box(m.trim, x + 3.16 * cos(a), -2.2, z - 3.16 * sin(a), 0.67, 4.1, 3.15, a)
      }
      box(m.gold, 67 * sin(a), -0.3, 67 * cos(a), 136, 0.18, 3, a)
    }
    box(m.paving, 0, -0.1, 0, 136, 0.2, 134)
    for (const side of [-1, 1]) {
      const x = side * 21,
        z = 49
      drum(m.trim, x, 0.3, z, 5.9, 0.63)
      drum(m.gold, x, 0.64, z, 5.73, 0.075)
      drum(m.pool, x, 0.69, z, 5.51, 0.047)
      p(shapes.cornice, m.trim, x, 0.767, z, 5.67, 5.67, 1.72, 0, pi / 2)
      p(shapes.cornice, m.gold, x, 0.49, z, 5.88, 5.88, 0.74, 0, pi / 2)
      drum(m.trim, x, 1.04, z, 1.26, 0.84)
      drum(m.mosaic, x, 1.58, z, 0.87, 0.63)
      p(ball, m.gold, x, 2.01, z, 0.58, 0.58, 0.58)
      for (let i = 0; i < 16; i++) p(shapes.jet, m.water, x, 0, z, 1, 1, 1, (i * tau) / 16)
      blocks.push([x + hub.x, z + hub.z, 6.1])
    }
    for (const side of [-1, 1]) {
      for (let j = 0; j < 12; j++) {
        const x = side * 10.5,
          z = -13 + j * 6.5
        drum(m.trim, x, 0.27, z, 1.29, 0.54)
        drum(m.gold, x, 0.55, z, 1.35, 0.09)
        drum(m.dark, x, 0.63, z, 1.23, 0.13)
        for (let k = 0; k < 16; k++) {
          const t = k * 2.4
          p(card, m.leaves, x + cos(t) * 0.72, 1.22, z + sin(t) * 0.72, 1.64, 1.35, 1, t, cos(t), 0, 0xb9d48c)
        }
        for (let k = 0; k < 14; k++) {
          const a = k * 2.4
          p(
            card,
            m.blossom,
            x + cos(a) * 0.99,
            1.38 + rnd() * 0.47,
            z + sin(a) * 0.99,
            0.77,
            0.83,
            1,
            a,
            0.24,
            0,
            [0xffb297, 0xe36759, 0xffe4ac][k % 3],
          )
        }
        blocks.push([hub.x + x, hub.z + z, 1.54])
      }
      for (let j = 0; j < 4; j++) {
        const x = side * 5.4,
          z = -13 + j * 19
        drum(m.bronze, x, 1.75, z, 0.08, 3.5)
        drum(m.gold, x, 0.4, z, 0.24, 0.8)
        drum(m.gold, x, 3.47, z, 0.3, 0.17)
        p(ball, m.glow, x, 3.81, z, 0.235, 0.38, 0.235)
        p(shapes.crown, m.bronze, x, 4.22, z, 0.35, 0.36, 0.35)
      }
      for (let j = 0; j < 6; j++) {
        const x = side * 29,
          z = -9 + j * 10
        box(m.trim, x, 0.24, z, 10, 0.46, 9.8)
        box(m.lawn, x, 0.534, z, 9.6, 0.19, 9.5)
        beds.push([hub.x + x, hub.z + z, 4.8, 4.75, 0.63])
        garden(x, z, 2.6)
        blocks.push([hub.x + x, hub.z + z, 2.86])
      }
    }

    for (let j = -5; j <= 5; j++) {
      box(m.trim, j * 12, 0.009, 0, 0.36, 0.015, 134)
      box(m.trim, 0, 0.01, j * 12, 135, 0.01, 0.36)
    }
    for (const side of [-1, 1]) {
      for (const u of [6.4, 7, 22.8]) box(m.gold, side * u, 0.027, 0, 0.103, 0.023, 134)
      for (let j = -3; j <= 3; j++) {
        const x = side * (j >= 0 ? 15 : 25),
          z = j * 17 + 5
        garden(x, z, 2.34)
        blocks.push([x + hub.x, z + hub.z, 2.63])
      }
    }
    for (const [slot, dx, dz, a] of [
      [0, 0, -36, 0],
      [1, -45, -32, 0],
      [2, 45, -32, 0],
      [3, -44, 25, pi / 2],
      [4, 44, 25, -pi / 2],
    ]) {
      const hall = slot === 0,
        id = hub.i * 5 + slot
      const job = jobs[hall ? hub.i : 8 + ((slot - 1 + hub.i) % 4)]
      const room = {
        id,
        slot,
        hub,
        x: hub.x + dx,
        z: hub.z + dz,
        yaw: a,
        hall,
        w: hall ? 36 : 18,
        d: hall ? 30 : 15,
        h: hall ? 11.2 : 6.4,
        job,
        name: hall ? job[0] + ' hall' : job[0],
      }
      rooms.push(room)
      shell(room)
      proxy.box(m.stone, dx, room.h * 0.5, dz, room.w, room.h, room.d, a)
      proxy.box(m.trim, dx, room.h, dz, room.w + 1, 0.86, room.d + 1, a)
      const y = hall ? (hub.i === 0 ? 10 : 4 + (hub.i % 4)) : 0,
        rad = hall ? 9 : 5
      if (hall) proxy.drum(m.stone, dx, room.h + y * 0.5, dz, rad, y)
      proxy.p(
        ball,
        m.roof,
        dx,
        room.h + y,
        dz,
        rad,
        hall ? (hub.i === 0 ? 13 : 8) : 4,
        rad,
        0,
        0,
        0,
        hub.color,
      )
    }
    proxy.done()
    done()
  }
  const { p, box, done } = kit(scene)
  for (const r of roads) {
    const segments = Math.ceil(r.length / 11),
      width = r.length / segments
    for (let i = 0; i < segments; i++) {
      const t = width * (i + 0.5),
        x = r.x + t * r.s,
        z = r.z + t * r.c
      if (hubs.some((h) => abs(h.x - x) < 58 && abs(h.z - z) < 58)) continue
      box(m.trim, x, 3.49, z, 10, 0.98, width + 0.012, r.yaw)
      p(arch(width, 5.8), m.lime, x, -2.8, z, 1, 1, 9.85, r.yaw + pi / 2)
      for (const d of [-1, 1]) {
        const X = x + d * 4.68 * r.c,
          Z = z - d * 4.68 * r.s
        box(m.trim, X, 4.34, Z, 0.4, 0.73, width + 0.02, r.yaw)
        box(m.gold, X, 4.74, Z, 0.49, 0.09, width + 0.03, r.yaw)
        if (i % 2 === 0) {
          box(m.bronze, X, 5.36, Z, 0.22, 1.38, 0.22)
          p(ball, m.glow, X, 6.1, Z, 0.28, 0.36, 0.28)
        }
      }
    }
  }
  done()
}
export function local(room, x, z) {
  const c = cos(room.yaw),
    s = sin(room.yaw)
  return [(x - room.x) * c - (z - room.z) * s, (x - room.x) * s + (z - room.z) * c]
}
export function world(room, x, z) {
  const c = cos(room.yaw),
    s = sin(room.yaw)
  return [room.x + x * c + z * s, room.z - x * s + z * c]
}
function carpet(color) {
  const map = paint(512, 768, (g, w, h) => {
    g.fillStyle = color
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 12; i++) {
      g.strokeStyle = i % 3 ? '#efc886' : '#412917'
      g.lineWidth = i === 6 ? 6 : 1
      g.strokeRect(i * 4, i * 4, w - i * 8, h - i * 8)
    }
    g.translate(w / 2, h / 2)
    for (let j = -4; j <= 4; j++)
      for (let k = -6; k <= 6; k++) {
        g.save()
        g.translate(j * 43, k * 50)
        g.strokeStyle = '#d8a35c'
        g.globalAlpha = 0.68
        for (let i = 0; i < 8; i++) {
          g.rotate(pi / 4)
          g.beginPath()
          g.ellipse(0, 9, 4, 10, 0, 0, tau)
          g.stroke()
        }
        g.restore()
      }
    for (let i = 0; i < 3; i++) {
      g.strokeStyle = '#d89960'
      g.lineWidth = 2
      g.beginPath()
      g.ellipse(0, 0, 92 + i * 12, 143 + i * 19, 0, 0, tau)
      g.stroke()
    }
    g.scale(1, 1.51)
    for (let i = 0; i < 32; i++) {
      g.rotate(tau / 32)
      g.strokeStyle = '#edbf80'
      g.fillStyle = i % 2 ? '#673e2a' : '#194249'
      g.beginPath()
      g.moveTo(0, 73)
      g.lineTo(-10, 111)
      g.lineTo(0, 144)
      g.lineTo(10, 111)
      g.closePath()
      g.fill()
      g.stroke()
    }
  })
  const grain = tex.turf.clone()
  grain.repeat.set(7, 8)
  const fabric = mat(0xffffff, { map, roughness: 1, bumpMap: grain, bumpScale: 0.02 })
  fabric.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
 diffuseColor.rgb*=.71+texture2D(bumpMap,vBumpMapUv).r*.85;`,
    )
  }
  return fabric
}
const palettes = ['#87472d', '#1c595a', '#73322a', '#283a56']
const rugs = []
function furnish(r) {
  const group = new T.Group()
  group.position.y = 0.039
  const { box, drum, model, p, done, ao } = kit(group)
  const { w, d, h, hall, hub } = r,
    X = w / 2,
    Z = d / 2
  // Fit a deep reveal around each arch, with a dark wood sill and brass lattice.
  const bays = hall ? 6 : 3,
    bay = d / bays,
    rad = bay * 0.5 - 0.3
  for (const side of [-1, 1]) {
    const edge = side * (X - 0.34),
      head = hall ? 4.6 : 2.6
    for (let i = 0; i < bays; i++) {
      const z = -Z + (i + 0.5) * bay
      p(shapes.rib, m.gold, edge, head, z, rad, rad, rad, pi / 2)
      box(m.dark, edge, 2, z, 0.44, 0.15, bay - 0.48)
      for (const dir of [-1, 1]) box(m.gold, edge, head * 0.5 + 1, z + dir * rad, 0.11, head - 2, 0.08)
      if (r.name !== 'Conservatory') box(m.gold, edge, head, z, 0.093, 0.085, rad * 2)
      if (r.name !== 'Conservatory')
        for (let k = -4; k <= 4; k++) {
          const t = k * 0.44,
            y = Math.sqrt(rad * rad - t * t)
          box(m.bronze, edge, head + y * 0.5, z + t, 0.049, y, 0.048)
        }
    }
    if (side < 0) box(m.dark, 0, 0.19, side * (Z - 0.3), w, 0.31, 0.16)
    if (side < 0) box(m.gold, 0, 0.36, side * (Z - 0.3), w, 0.05, 0.18)
    box(m.dark, 0, h - 0.64, side * (Z - 0.4), w, 0.31, 0.27)
    box(m.gold, 0, h - 0.83, side * (Z - 0.4), w, 0.06, 0.28)
  }
  // Floor and plaster meet through a graduated occlusion band.
  for (let k = 0; k < 4; k++) {
    const dx = k % 2 === 0 ? 0 : (k < 2 ? 1 : -1) * X,
      dz = k % 2 === 0 ? (k === 0 ? Z : -Z) : 0
    ao(dx, 0.006, dz, dx ? 3 : w * 1.9, dx ? d * 1.92 : 3)
  }

  const obstacles = [],
    chairs = []
  function haze(x, y, z, r) {
    const flare = new T.Sprite(m.flame)
    flare.position.set(x, y, z)
    flare.scale.setScalar(r)
    group.add(flare)
  }
  const prop = (name, x, z, height, a = 0, y = 0) => {
    const [w, d] = model(name, x, y, z, height, a)
    if (!y) {
      ao(x, 0, z, w * 1.64, d * 1.55, a)
      obstacles.push([
        x,
        z,
        abs(cos(a)) * w * 0.4 + abs(sin(a)) * d * 0.4,
        abs(sin(a)) * w * 0.4 + abs(cos(a)) * d * 0.4,
      ])
    }
  }
  const style = r.id % 4
  const rug = (rugs[style] ??= carpet(palettes[style]))
  p(card, rug, 0, 0.009, 0, hall ? 7 : 7.6, hall ? 26 : 9, 1, 0, -pi / 2)
  const books = (x, z, width) => {
    box(m.dark, x, 1.45, z, width, 2.9, 0.38)
    for (let j = 0; j < 5; j++) {
      for (let k = 0; k <= 4; k++)
        box(m.dark, x + width * (k * 0.25 - 0.5), 0.46 + j * 0.54, z + 0.18, 0.062, 0.55, 0.26)
      box(m.gold, x, 0.23 + j * 0.54, z + 0.11, width, 0.049, 0.48)
      for (let i = 0; i < width / 0.124 - 1; i++) {
        const b = 0.24 + rnd() * 0.22
        box(m.gold, x - width / 2 + i * 0.124 + 0.11, 0.3 + j * 0.54, z + 0.302, 0.096, 0.013, 0.018)
        p(
          cube,
          m.velvet,
          x - width / 2 + i * 0.124 + 0.11,
          0.26 + j * 0.54 + b / 2,
          z + 0.16,
          0.108,
          b,
          0.27,
          0,
          0,
          0,
          [0x473428, 0x9e522d, 0x324343, 0x927041, 0x3d5048][Math.floor(rnd() * 5)],
        )
      }
    }
    obstacles.push([x, z, width / 2, 0.44])
  }
  // Framed silk panels and a coffered soffit.
  for (let j = -2; j <= 2; j++) {
    box(m.dark, j * X * 0.37, h - 0.34, 0, 0.28, 0.4, d)
    box(m.gold, j * X * 0.37, h - 0.55, 0, 0.11, 0.06, d)
    box(m.dark, 0, h - 0.3, j * Z * 0.375, w, 0.35, 0.24)
    const y = hall ? 5.88 : 4.12
    box(m.gold, j * X * 0.37, y, -Z + 0.38, w * 0.142, h * 0.395, 0.12)
    if (j !== 0) {
      const a = j > 0 ? 1 : -1
      box(m.dark, j * X * 0.37 - a * w * 0.079, y, -Z + 0.44, 0.11, h * 0.52, 0.12)
      drum(m.gold, j * X * 0.37 - a * w * 0.079, y, -Z + 0.6, 0.079, 0.95)
      p(ball, m.glow, j * X * 0.37 - a * w * 0.079, y + 0.245, -Z + 0.61, 0.12, 0.22, 0.12)
    }
    p(cube, m.velvet, j * X * 0.37, y, -Z + 0.47, w * 0.136, h * 0.376, 0.09, 0, 0, 0, hub.color)
    p(shapes.cornice, m.gold, j * X * 0.37, y, -Z + 0.55, h * 0.13, h * 0.13, 0.44)
    const petals = 6 + ((hub.i + r.slot) % 6)
    for (let i = 0; i < petals; i++) {
      const a = (i * tau) / petals
      p(
        shapes.cornice,
        m.gold,
        j * X * 0.37 + sin(a) * h * 0.062,
        y + cos(a) * h * 0.062,
        -Z + 0.57,
        h * 0.029,
        h * 0.062,
        0.42,
        0,
        0,
        -a,
      )
    }
    p(ball, m.gold, j * X * 0.37, y, -Z + 0.59, h * 0.025, h * 0.025, 0.09)
  }
  for (const side of [-1, 1]) {
    for (const z of [-Z * 0.65, 0, Z * 0.65]) {
      const x = side * X * 0.83
      prop(z === 0 ? 'palm' : 'vine', x, z, 1.8 + rnd() * 0.66)
    }
    for (let i = 0; i < 3; i++) {
      const x = side * (hall ? 9 : 3.6),
        z = (i - 1) * Z * 0.55
      drum(m.bronze, x, h - 1.2, z, 0.027, 2.4)
      p(shapes.cornice, m.gold, x, h - 2.4, z, 0.64, 0.64, 0.74, 0, pi / 2)
      p(ball, m.glow, x, h - 2.6, z, 0.32, 0.43, 0.32)
      haze(x, h - 2.6, z, 2.65)
    }
  }
  const chandelier = hall ? 3.55 : 1.23,
    cy = hall ? 6.4 : 4.3
  drum(m.bronze, 0, (h + cy) / 2, 0, 0.057, h - cy)
  for (let j = 0; j < 2; j++) {
    const ring = chandelier * (1 - 0.41 * j),
      count = hall ? 18 : 9
    p(shapes.cornice, m.gold, 0, cy - j * 0.59, 0, ring, ring, 1.5, 0, pi / 2)
    for (let i = 0; i < count; i++) {
      const a = (tau * i) / count,
        x = sin(a) * ring,
        z = cos(a) * ring
      drum(m.gold, x, cy + 0.15 - j * 0.59, z, 0.047, 0.38)
      p(ball, m.glow, x, cy + 0.39 - j * 0.59, z, 0.105, 0.16, 0.105)
      if (i % 2 === 0) haze(x, cy + 0.39 - j * 0.59, z, 1.47)
      if (i % 3 === 0)
        p(
          column,
          m.bronze,
          x * 0.5,
          cy + ring * 0.51 - j * 0.59,
          z * 0.5,
          0.022,
          ring * 1.414,
          0.022,
          a,
          -pi / 4,
        )
    }
  }
  let tz = hall ? -10 : 0
  if (hall) {
    const rows = hub.seats / 12
    for (let j = 0; j < rows; j++)
      for (const side of [-1, 1])
        for (let i = 0; i < 6; i++) {
          const x = side * (3.4 + i * 1.25),
            z = -6.3 + j * 1.75
          prop('seat', x, z, 1.07, pi)
          chairs.push([x, z, 0])
        }
    for (const side of [-1, 1]) {
      if (hub.i === 6) {
        for (let j = 0; j < 23; j++) {
          const x = side * (2.12 + j * 0.46),
            height = 3 + 2.31 * (1 + sin(j * 0.292))
          drum(m.gold, x, height / 2, -Z + 0.98, 0.194, height)
          drum(m.bronze, x, height - 0.14, -Z + 0.98, 0.206, 0.14)
          box(m.dark, x, 1.8, -Z + 1.176, 0.196, 0.4, 0.023)
        }
      } else if ([1, 3, 5].includes(hub.i)) {
        for (let j = 0; j < 7; j++)
          prop(j % 2 ? 'palm' : 'vine', side * (1.88 + j * 1.94), -Z + 1.7, 2 + rnd() * 2)
      } else books(side * 7, -Z + 0.52, 7)
      if ([1, 4, 7].includes(hub.i))
        for (let j = 0; j < rows; j++) {
          const x = side * 6.55,
            z = -6.96 + j * 1.75
          box(m.dark, x, 0.7, z, 7.1, 0.084, 0.65)
          for (let k = -3; k <= 3; k += 2) drum(m.gold, x + k, 0.35, z, 0.044, 0.7)
          obstacles.push([x, z, 3.55, 0.35])
        }
      for (let i = -1; i <= 1; i++) {
        const z = i * 7.85
        prop('sofa', side * 15, z, 1, (-side * pi) / 2)
      }
    }
  } else {
    for (const side of [-1, 1]) {
      if (r.name !== 'Conservatory') books(side * 4.3, -Z + 0.58, 4.8)
      else
        for (let j = 0; j < 4; j++) prop(j % 2 ? 'palm' : 'plant', side * (2 + j * 1.23), -5.8, 1.5 + rnd())
      prop('chair', side * 2.37, 1.51, 1.1, -side * 2.19)
      chairs.push([side * 2.37, 1.51, side * 0.99])
      prop('sofa', side * 5.7, -2.2, 0.98, (-side * pi) / 2)
      prop('plant', side * 3.84, -3.34, 2.25)
      prop('table', side * 4.37, -2, 0.61)
      prop('vase', side * 4.37, -2, 0.42, 0, 0.61)
      p(card, m.blossom, side * 4.37, 1.26, -2, 0.56, 0.58, 1, -side * 0.96)
    }
    prop('sofa', 0, -2.48, 1.08)
    if (r.name === 'Conservatory') {
      for (let i = 0; i < 4; i++) {
        const x = (i - 1.5) * 1.6
        prop('flower', x, -3.97, 0.69, 0)
      }
    }
    if (r.name === 'Tea room') {
      for (const side of [-1, 1]) {
        for (let j = 0; j < 3; j++) {
          const x = side * (1.4 + j * 0.69)
          drum(m.gold, x, 0.045, 3.7, 0.27, 0.085)
          p(ball, m.velvet, x, 0.19, 3.7, 0.34, 0.13, 0.34, 0, 0, 0, r.hub.color)
          obstacles.push([x, 3.7, 0.29, 0.29])
        }
      }
    }
    if (r.name === 'Quiet room') {
      for (let i = 0; i < 3; i++)
        for (const side of [-1, 1]) {
          const x = side * (2.68 + i * 0.46)
          drum(m.gold, x, 0.35, -4.4, 0.18, 0.68)
          p(ball, m.glow, x, 0.76, -4.4, 0.052, 0.127, 0.052)
        }
    }
    if (r.name === 'Reading room')
      for (let i = 0; i < 5; i++) {
        p(
          cube,
          m.velvet,
          0.34,
          0.787 + i * 0.068,
          0.12,
          0.37,
          0.062,
          0.24,
          i * 0.15,
          0,
          0,
          [0x296351, 0x6a3626, 0xdfb584][i % 3],
        )
      }
  }
  prop('table', 0, tz, 0.74)
  prop('vase', -0.29, tz, 0.38, 0, 0.74)
  p(card, m.blossom, -0.29, 1.275, tz, 0.42, 0.5, 1, 0.4)
  p(card, m.blossom, -0.29, 1.275, tz, 0.43, 0.49, 1, -0.97)
  const signal = new T.Group()
  group.add(signal)
  signal.position.set(0.28, 0.76, tz)
  const { p: s, done: end, model: extra } = kit(signal)
  const job = r.job[0]
  if (['Conservatory', 'Garden keeping'].includes(job)) extra('fern', 0, 0, 0, 0.74)
  else if (['Reading room', 'Learning'].includes(job)) {
    for (const sign of [-1, 1]) s(cube, m.trim, 0.128 * sign, 0.045, 0, 0.26, 0.058, 0.32, 0, 0, sign * 0.098)
  } else if (['Tea room', 'Nourishment'].includes(job)) {
    for (const sign of [-1, 1]) s(column, m.trim, 0, 0.08, sign * 0.18, 0.1, 0.16, 0.1)
  } else if (job === 'Listening') {
    for (let i = 0; i < 4; i++)
      s(ball, m.lime, 0, 0.069 + i * 0.127, 0, 0.19 - i * 0.025, 0.093, 0.15 - i * 0.019, i)
  } else if (job === 'Music') {
    for (let j = -2; j <= 2; j++) s(column, m.gold, j * 0.076, 0.24, 0, 0.027, 0.4 + j * 0.056, 0.027)
  } else if (job === 'Gathering') {
    for (let j = 0; j < 8; j++)
      s(ball, m.glow, 0.15 * sin((j * pi) / 4), 0.05, 0.15 * cos((j * pi) / 4), 0.029, 0.056, 0.029)
  } else {
    s(column, m.gold, 0, 0.12, 0, 0.09, 0.23, 0.09)
    s(ball, m.glow, 0, 0.28, 0, 0.088, 0.163, 0.088)
  }
  end()
  done()
  r.obstacles = obstacles
  r.chairs = chairs
  r.tz = tz
  r.signal = signal
  r.detail = group
  r.root.add(group)
}
const light = new T.PointLight(0xffb663, 0, 19, 1.65)
const hearth = new T.PointLight(0xffb35e, 0, 10, 1.72)
let lastRoom,
  revision = 0
export function fountain() {
  return splash(m.pool)
}
export function show(p, acts) {
  if (!light.parent) {
    light.castShadow = true
    light.shadow.mapSize.set(1024, 1024)
    light.shadow.radius = 3
    light.shadow.camera.near = 1.7 // the chandelier it hangs in throws no bars across the walls
    light.shadow.normalBias = 0.027
    light.shadow.bias = -0.001
    light.shadow.camera.far = 20
    scene.add(light, hearth)
  }
  let inside = null
  for (const { parent, far, hub } of districts) {
    const wide = hypot(hub.x - p.x, hub.z - p.z) > 335
    parent.visible = !wide
    far.visible = wide
  }
  for (const room of rooms) {
    const dist = hypot(room.x - p.x, room.z - p.z, p.y - deck)
    room.root.visible = !districts[room.hub.i].far.visible
    const close = dist < (room.hall ? 91 : 34) && (p.y < 21 || dist < 32)
    if (close && !room.detail) {
      furnish(room)
      revision++
    }
    if (room.detail) {
      if (room.detail.visible !== close) revision++
      room.detail.visible = close
      room.signal.visible = acts.has(room.id)
    }
    const [x, z] = local(room, p.x, p.z)
    if (abs(x) < room.w / 2 && abs(z) < room.d / 2 && p.y < room.h + deck) inside = room
  }
  if (inside !== lastRoom) {
    lastRoom = inside
    revision++
  }
  if (inside) {
    const r = inside,
      [u, v] = world(r, 0, r.tz)
    light.position.set(r.x, deck + (r.hall ? 6 : 4), r.z)
    light.intensity = (r.hall ? 105 : 34) * (r.job[0] === 'Rest and care' && acts.has(r.id) ? 0.2 : 1)
    hearth.position.set(u, deck + 1.55, v)
    hearth.intensity = acts.has(r.id) ? 8 : 1.1
  } else {
    const h = districts.reduce((best, d) =>
      hypot(d.hub.x - p.x, d.hub.z - p.z) < hypot(best.hub.x - p.x, best.hub.z - p.z) ? d : best,
    ).hub
    light.position.set(h.x, 9, h.z - 16.6)
    hearth.position.set(h.x, 8, h.z - 25)
    light.intensity = 42
    hearth.intensity = 56
  }
  return { inside, revision }
}
export function clear(x, z) {
  for (const [u, v, r] of blocks) if (hypot(x - u, z - v) < r) return false
  for (const r of rooms) {
    if (abs(x - r.x) > 25 || abs(z - r.z) > 25) continue
    const [u, v] = local(r, x, z),
      a = abs(u),
      X = r.w / 2,
      Z = r.d / 2
    if (
      a < X + 0.51 &&
      abs(v) < Z + 0.51 &&
      (a > X - 0.51 || v < -Z + 0.51 || (v > Z - 0.51 && a > (r.hall ? 2.6 : 1.14)))
    )
      return false
    if (
      abs(v - Z - 2.7) < 0.72 &&
      a > 0.8 &&
      a < X + 0.7 &&
      abs(a - Math.round(a / (r.hall ? 6 : 4.5)) * (r.hall ? 6 : 4.5)) < 0.68
    )
      return false
    if (r.obstacles?.some(([px, pz, w, d]) => abs(u - px) < w + 0.2 && abs(v - pz) < d + 0.2)) return false
  }
  return true
}
