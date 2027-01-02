import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { outdoor, planting } from './outdoors.js'
import { still } from './shore.js'
import { surface } from '../shared/store.js'
import { keepsake } from './keepsakes.js'
import { arches, ashlar, laid, paving, cloth, hanging, jars, joined, pegs, lantern, lime, oak, once, pool, random, shaft, shine, smooth, stone, terrace, veil, farWindow, glowing } from './forms.js'

// [INVENTED] The places farther along the way (after.js), built like the nearer ones in forms.js: a water garden, the edge of
// the fog, two mornings side by side, a gate above the water, and a path that winds to its own middle.
const { PI, sin, cos, hypot, abs, min, max, atan2 } = Math
const tree = (group, ctx, i, x, z, s) => {
  const { group: g } = outdoor('tree', { ...ctx, size: [12, 9, 3], kind: 'yard', life: 'far' + i, at: [i, 4] })
  g.position.set(x, 0, z), g.scale.setScalar(s), (g.rotation.y = i * 1.9)
  group.add(g)
}

/** One stem of reed, a metre high: it leans a little, three long leaves fold over, and last year's plume is still on it. */
function reedOf() {
  const parts = [], bend = (y) => 0.1 * y * y
  const strip = (path, wide, low, high) => {
    const n = path.length, at = new Float32Array(n * 6), hue = new Float32Array(n * 6), ix = [], a = new T.Color(low), b = new T.Color(high), c = new T.Color()
    path.forEach(([x, y, z], i) => {
      const k = i / (n - 1), w = wide * Math.sin(Math.PI * Math.min(1, 0.12 + k * 0.88)) ** 0.7
      at.set([x - w, y, z, x + w, y + w * 0.3, z], i * 6), c.lerpColors(a, b, k), hue.set([c.r, c.g, c.b, c.r, c.g, c.b], i * 6)
      if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1)
    })
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(at, 3)), g.setAttribute('color', new T.BufferAttribute(hue, 3)), g.setIndex(ix), g.computeVertexNormals()
    parts.push(g)
  }
  for (const a of [0, 1.57]) strip(Array.from({ length: 9 }, (_, i) => { const y = i / 8; return [0.001 * a + bend(y), y, 0.001 * a] }), 0.0045, 0x5f6a4c, 0x9a9468)
  for (const [from, out, turn] of [[0.22, 0.34, 0.6], [0.42, 0.3, 3.4], [0.6, 0.24, 5.1]]) strip(Array.from({ length: 8 }, (_, i) => { const k = i / 7, r = out * k; return [bend(from) + r * Math.cos(turn), from + 0.34 * k - 0.42 * k * k, r * Math.sin(turn)] }), 0.011, 0x68774e, 0xa39a6a)
  for (let i = 0; i < 11; i++) { const a = i * 2.4, y = 0.86 + 0.012 * i; strip(Array.from({ length: 5 }, (_, j) => { const k = j / 4, r = 0.045 * k * (1.3 - i / 14); return [bend(y) + 0.05 * k * k + r * Math.cos(a), y + 0.1 * k - 0.05 * k * k, r * Math.sin(a)] }), 0.006, 0x8c7a62, 0xc4b69c) }
  return mergeGeometries(parts)
}
// What one did somewhere earlier is still to be seen: wet hands on one's own table, wet feet on the floor of the mornings.
const print = (draw) => once(() => {
  const c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), g = c.getContext('2d')
  g.fillStyle = '#fff', g.strokeStyle = '#fff', (g.lineCap = 'round'), (g.filter = 'blur(3px)'), draw(g)
  return new T.MeshStandardMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, roughness: 0.12, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })
})
const round = (g, x, y, a, b, turn = 0) => (g.beginPath(), g.ellipse(x, y, a, b, turn, 0, 7), g.fill())
const handOf = print((g) => {
  round(g, 128, 168, 46, 50)
  for (const [x, y, u, v, wide] of [[92, 138, 74, 58, 22], [115, 126, 108, 30, 24], [139, 126, 144, 34, 23], [162, 140, 180, 66, 20], [88, 184, 42, 142, 25]]) (g.lineWidth = wide), g.beginPath(), g.moveTo(x, y), g.lineTo(u, v), g.stroke()
})
const footOf = print((g) => {
  round(g, 128, 212, 27, 33), round(g, 120, 100, 42, 40, 0.2), (g.lineWidth = 30), g.beginPath(), g.moveTo(141, 205), g.quadraticCurveTo(160, 160, 142, 110), g.stroke()
  for (const [x, y, r] of [[148, 45, 17], [122, 38, 12], [102, 43, 11], [85, 53, 10], [72, 67, 9]]) round(g, x, y, r, r * 1.15)
})
/** One print, lying flat: `size` metres square, `turn` where it points, mirrored for the other side. */
function printed(mat, size, [x, y, z], turn, other, tint, opacity) {
  const m = new T.Mesh(new T.PlaneGeometry(size, size).rotateX(-PI / 2), Object.assign(mat.clone(), { color: new T.Color(tint), opacity, side: T.DoubleSide }))
  m.position.set(x, y, z), (m.rotation.y = turn), (m.scale.x = other ? -1 : 1), (m.renderOrder = 2), (m.receiveShadow = true)
  return m
}
/** A handful of light, before anybody has thought of something. */
export function handful() {
  const g = new T.Group(), core = new T.Mesh(new T.SphereGeometry(0.035, 24, 16), glowing(2.6, 2.1, 1.3)), glow = shine(0xffd9a0, 0.5, 0.8)
  core.position.y = glow.position.y = 0.07
  g.add(core, glow)
  return g
}
/** What somebody at the pools has between their hands: a pear that is nearly one, or something that was meant to be a horse. */
export function plaything(kind) {
  const light = new T.MeshStandardMaterial({ color: 0xffe2ac, emissive: 0xffb45e, emissiveIntensity: 0.55, roughness: 0.35, transparent: true, opacity: 0.94 })
  const lump = (x, y, z, a, b, c, lean = 0) => { const m = new T.Mesh(new T.SphereGeometry(1, 24, 16), light); m.position.set(x, y, z), m.scale.set(a, b, c), (m.rotation.z = lean); return m }
  const it = new T.Group()
  if (kind === 'book') {
    // An old book, open at the same page since Tuesday.
    const paper = new T.MeshStandardMaterial({ color: 0xf3ead6, roughness: 0.9 }), cover = new T.MeshStandardMaterial({ color: 0x6d2f2a, roughness: 0.7 }), ink = new T.MeshStandardMaterial({ color: 0x8d8272, roughness: 1 })
    for (const s of [-1, 1]) {
      const half = new T.Group(), part = (m, w, h, d, x, y, z = 0) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(s * x, y, z), (b.castShadow = true), half.add(b) }
      part(cover, 0.122, 0.005, 0.178, 0.061, 0), part(paper, 0.112, 0.013, 0.166, 0.057, 0.009)
      for (let i = 0; i < 12; i++) part(ink, i % 5 === 4 ? 0.05 : 0.084, 0.0006, 0.0022, i % 5 === 4 ? 0.04 : 0.057, 0.0158, -0.062 + i * 0.011)
      half.rotation.z = s * 0.2, it.add(half)
    }
  } else if (kind === 'pear') it.add(new T.Mesh(new T.LatheGeometry([[0, -0.055], [0.03, -0.053], [0.05, -0.032], [0.054, -0.005], [0.042, 0.028], [0.026, 0.055], [0.019, 0.076], [0.008, 0.086], [0, 0.086]].map(([x, y]) => new T.Vector2(x, y)), 32).scale(1.1, 1, 0.9), light), lump(0.006, 0.098, 0, 0.0035, 0.018, 0.0035, -0.4), shine(0xffc987, 0.34, 0.4))
  else it.add(lump(0, 0, 0, 0.085, 0.044, 0.04), lump(0.078, 0.052, 0, 0.026, 0.058, 0.022, -0.5), lump(0.118, 0.092, 0, 0.042, 0.021, 0.019, -0.35), lump(0.094, 0.118, 0.01, 0.006, 0.017, 0.005), lump(0.094, 0.118, -0.01, 0.006, 0.017, 0.005), lump(-0.098, -0.004, 0, 0.014, 0.05, 0.012, -0.45), ...[[0.052, 0.02], [0.05, -0.02], [-0.05, 0.021], [-0.058, -0.02]].map(([x, z], i) => lump(x, -0.064 + 0.006 * (i % 3), z, 0.0125, 0.05, 0.0125, 0.12 * (i - 1.5))), shine(0xffc987, 0.42, 0.35))
  it.userData.stir = (t) => (kind === 'book' ? (it.rotation.x = 0.55) : kind === 'pear' ? it.rotation.set(0.1 * sin(t * 1.7), it.rotation.y, 0.16 + 0.12 * sin(t * 1.1)) : (it.rotation.z = 0.08 * sin(t * 2.3)))
  return it
}
/** What a thought makes of it. Neither is quite right, and both work. */
/** Somebody's fish: square, and quite content. */
/** A fish somebody has thought of, and thought of as square: a small lit box of scales, with fins like folded paper. */
const square = () => {
  const fish = new T.Group(), W = 0.36, H = 0.25, D = 0.13, body = new T.BoxGeometry(W, H, D, 18, 14, 8), p = body.attributes.position, q = new T.Vector3(), core = new T.Vector3(), soft = 0.035
  for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i), core.set(T.MathUtils.clamp(q.x, soft - W / 2, W / 2 - soft), T.MathUtils.clamp(q.y, soft - H / 2, H / 2 - soft), T.MathUtils.clamp(q.z, soft - D / 2, D / 2 - soft)), q.sub(core).setLength(soft).add(core), p.setXYZ(i, q.x, q.y, q.z) }
  body.computeVertexNormals()
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 360 }), g = c.getContext('2d'), sheen = g.createLinearGradient(0, 0, 0, 360)
  for (const [k, hue] of [[0, '#1f8fb0'], [0.45, '#58d3da'], [0.8, '#d9f6ec'], [1, '#f7efd6']]) sheen.addColorStop(k, hue)
  g.fillStyle = sheen, g.fillRect(0, 0, 512, 360)
  for (let y = 0; y < 13; y++) for (let x = 0; x < 15; x++) { const u = x * 36 + (y % 2) * 18 - 10, v = y * 29; g.strokeStyle = 'rgba(16,84,112,.34)', (g.lineWidth = 2.4), g.beginPath(), g.arc(u, v, 19, 0.1, PI - 0.1), g.stroke(), (g.fillStyle = `rgba(255,255,255,${0.05 + 0.1 * ((x * 7 + y * 3) % 4) / 3})`), g.beginPath(), g.arc(u, v, 16, 0, PI), g.fill() }
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  const skin = new T.MeshStandardMaterial({ map, roughness: 0.28, metalness: 0.12, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.16, fog: false }), web = new T.MeshStandardMaterial({ color: 0x4bb9c9, emissive: 0x2f9fb4, emissiveIntensity: 0.3, roughness: 0.4, side: T.DoubleSide, transparent: true, opacity: 0.86, fog: false })
  // Each fin is folded like a fan, `n` folds from one point.
  const fan = (long, wide, n) => { const at = [], col = []; for (let i = 0; i < n; i++) for (const k of [0, i, i + 1]) { const a = (k / n - 0.5) * wide; k === 0 && at.length % 9 === 0 ? at.push(0, 0, 0) : at.push(-long * cos(a), long * sin(a), 0.016 * (k % 2 ? 1 : -1)) } const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(at, 3)), geo.computeVertexNormals(); return new T.Mesh(geo, web) }
  const tail = fan(0.17, 1.5, 7), back = fan(0.13, 1.1, 5), fins = [-1, 1].map((k) => { const f = fan(0.1, 0.9, 4); f.position.set(0.02, -0.03, k * 0.066), (f.rotation.y = k * 0.7); return f })
  tail.position.x = -0.165, back.position.set(0.05, 0.11, 0), (back.rotation.z = -1.1)
  for (const k of [-1, 1]) { const white = new T.Mesh(new T.SphereGeometry(0.027, 20, 14).scale(1, 1, 0.45), new T.MeshStandardMaterial({ color: 0xfff8e6, roughness: 0.2 })), dark = new T.Mesh(new T.SphereGeometry(0.0155, 16, 12).scale(1, 1, 0.5), new T.MeshStandardMaterial({ color: 0x14242c, roughness: 0.08 })); white.position.set(0.115, 0.035, k * 0.064), dark.position.set(0.118, 0.036, k * 0.0735), fish.add(white, dark) }
  const mouth = new T.Mesh(new T.TorusGeometry(0.02, 0.0045, 8, 18, 2.4).rotateZ(-PI / 2 - 1.2 + 0.0).rotateY(PI / 2), web)
  mouth.position.set(0.181, -0.035, 0)
  fish.add(new T.Mesh(body, skin), tail, back, ...fins, mouth, shine(0x8fe6f2, 0.7, 0.16))
  fish.userData.swim = (t) => { tail.rotation.y = 0.5 * sin(t * 6); fins.forEach((f, i) => (f.rotation.x = (i ? 1 : -1) * 0.35 * sin(t * 4 + i))) }
  return fish
}
/** What each life's bird is made of, by its colour: `draw` paints one wing (256 by 128, the shoulder at the left), `wing` cuts it. */
const lines = (x, tint, n, wide, from = 0) => { x.strokeStyle = tint, (x.lineWidth = wide); for (let i = 0; i < n; i++) x.beginPath(), x.moveTo(from, ((i + 0.5) * 128) / n), x.lineTo(256, ((i + 0.5) * 128) / n), x.stroke() }
const MADE = {
  0x5f86b8: { draw: (x) => { x.fillStyle = '#f6f3ea', x.beginPath(), x.moveTo(92, 20), x.lineTo(122, 58), x.lineTo(140, 50), x.lineTo(152, 66), x.lineTo(186, 20), x.fill(), (x.strokeStyle = '#24508c'), (x.lineWidth = 5), x.stroke() } },
  0x8a93a3: { upright: 0.5, draw: (x) => { lines(x, '#6c7484', 9, 3), (x.fillStyle = '#f4f4f0'), x.fillRect(0, 0, 34, 128) } },
  0xc98a45: { draw: (x) => { const g = x.createRadialGradient(40, 64, 10, 40, 64, 230); g.addColorStop(0, '#e2b064'), g.addColorStop(0.6, '#b8742f'), g.addColorStop(1, '#4a2413'), (x.fillStyle = g), x.fillRect(0, 0, 256, 128), lines(x, '#f1dcae', 6, 2) } },
  0xf4f2ec: { draw: (x) => { x.fillStyle = '#a9c3cf'; for (let i = 0; i < 9; i++) x.beginPath(), x.ellipse(30 + i * 25, 46 + 34 * (i % 2), 9, 6, 0.3, 0, 7), x.fill() } },
  0xf0cf52: { wing: [[0, 0.07], [0.3, 0.07], [0.34, 0.03], [0.32, -0.07], [0, -0.07]], curl: 0.05, draw: (x) => { lines(x, '#b58f2a', 5, 2, 20), (x.strokeStyle = '#4a4438'), (x.lineWidth = 5), x.beginPath(), x.moveTo(40, 52); for (let i = 0; i < 16; i++) x.lineTo(46 + i * 10, 52 + (i % 2 ? 9 : -7)); x.stroke() } },
  0xe4eccf: { draw: (x) => { for (let i = 5; i > 0; i--) (x.fillStyle = i % 2 ? '#fbfaf0' : '#c3d59e'), x.beginPath(), x.ellipse(20, 64, i * 48, i * 15, 0, 0, 7), x.fill() } },
  0x63c088: { blinks: true, draw: (x) => { x.fillStyle = '#0c1f16', x.fillRect(0, 0, 256, 128), (x.fillStyle = '#7df0ab'), (x.font = '700 30px monospace'); for (let i = 0; i < 4; i++) x.fillText('10110100101101'.slice(i * 2, i * 2 + 14 - i), 4, 28 + i * 31) } },
  0xc9483e: { wing: [[0, 0.1], [0.3, 0.1], [0.3, -0.08], [0, -0.08]], string: true, draw: (x) => { x.fillStyle = '#f2c14e', x.beginPath(), x.moveTo(0, 0), x.lineTo(256, 128), x.lineTo(0, 128), x.fill(), (x.strokeStyle = '#5a2a22'), (x.lineWidth = 6), x.strokeRect(3, 3, 250, 122) } },
  0xd9c48e: { draw: (x) => { x.strokeStyle = '#6f5f40', (x.lineWidth = 4), x.setLineDash([26, 7, 13, 7, 34, 7]); for (let i = 0; i < 5; i++) x.beginPath(), x.moveTo(8, 18 + i * 22), x.lineTo(250, 18 + i * 22), x.stroke(); x.setLineDash([]), (x.strokeStyle = '#a8352c'), (x.lineWidth = 6), x.beginPath(), x.moveTo(8, 72), x.lineTo(150, 70), x.stroke() } },
  0x3b3550: { hat: true, draw: (x) => { x.fillStyle = '#e9d9a0'; for (let i = 0; i < 46; i++) x.beginPath(), x.arc((i * 67) % 256, (i * 41) % 128, 1.6 + (i % 3), 0, 7), x.fill() } },
  0xb5698a: { draw: (x) => { for (const [i, c] of ['#b5698a', '#5f8f9c', '#d9a650', '#b5698a'].entries()) { x.fillStyle = c, x.fillRect(i * 64, 0, 64, 128); for (let a = 0; a < 5; a++) for (let b = 0; b < 9; b++) (x.strokeStyle = 'rgba(255,255,255,.4)'), (x.lineWidth = 2.5), x.beginPath(), x.moveTo(i * 64 + a * 13, b * 15), x.lineTo(i * 64 + a * 13 + 6, b * 15 + 9), x.lineTo(i * 64 + a * 13 + 12, b * 15), x.stroke() } } },
  0x6fae4a: { draw: (x) => { x.fillStyle = '#f09a3c', x.fillRect(0, 0, 256, 128), (x.strokeStyle = '#4f9a35'), (x.lineWidth = 7), x.beginPath(), x.moveTo(0, 0); for (let i = 0; i < 44; i++) x.lineTo(i * 6.4, i % 2 ? 124 - (i % 5) * 9 : (i % 4) * 9); x.stroke() } },
}
const painted = {}
const wingOf = (colour) => (painted[colour] ??= (() => {
  const c = Object.assign(document.createElement('canvas'), { width: 256, height: 128 }), x = c.getContext('2d')
  x.fillStyle = '#' + new T.Color(colour).getHexString(), x.fillRect(0, 0, 256, 128), MADE[colour].draw(x)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  return map
})())
export const bird = (colour) => {
  const g = new T.Group(), made = MADE[colour], m = new T.MeshBasicMaterial({ color: colour ? new T.Color(colour).multiplyScalar(0.8) : new T.Color(2.2, 1.7, 1.0), side: T.DoubleSide, transparent: true, opacity: 0.95, fog: false }), feather = made ? new T.MeshBasicMaterial({ map: wingOf(colour), side: T.DoubleSide, fog: false }) : m, wings = [1, 0.72].map((k, i) => {
    const s = new T.Shape(), d = i ? -1 : 1
    if (made?.wing) for (const [n, [x, y]] of made.wing.entries()) n ? s.lineTo(x * d * k, y) : s.moveTo(x * d * k, y)
    else s.moveTo(0, 0.05), s.quadraticCurveTo(0.16 * d * k, 0.1, 0.34 * d * k, 0.01), s.quadraticCurveTo(0.17 * d * k, 0.01, 0, -0.07)
    const geo = new T.ShapeGeometry(s, 10), p = geo.attributes.position
    if (made) for (let n = 0; n < p.count; n++) { const x = Math.abs(p.getX(n)) / 0.34; geo.attributes.uv.setXY(n, x, (p.getY(n) + 0.08) / 0.18), made.curl && p.setZ(n, made.curl * Math.max(0, x - 0.5)) }
    const w = new T.Mesh(geo.rotateX(-PI / 2), feather)
    g.add(w)
    return w
  })
  const body = new T.Mesh(new T.SphereGeometry(0.045, 18, 12).scale(0.75, 0.7, 2.2), m), tail = new T.Mesh(new T.ConeGeometry(0.045, 0.13, 3).rotateX(PI / 2), m)
  tail.position.z = 0.14
  g.add(body, tail, shine(colour ?? 0xffd08a, 0.7, colour ? 0.22 : 0.5)) // one of a known colour keeps it, by day as well
  const plain = (c) => new T.MeshBasicMaterial({ color: c, side: T.DoubleSide, fog: false })
  if (made) { // a small head with a beak and an eye, so that it is a bird from near by as well
    const head = new T.Mesh(new T.SphereGeometry(0.032, 18, 12), m), beak = new T.Mesh(new T.ConeGeometry(0.011, 0.04, 10).rotateX(-PI / 2), plain(0xe0a040))
    const up = made.upright ? 0.045 : 0, near = made.upright ? 0.016 : 0
    head.position.set(0, 0.022 + up, -0.1 + near), beak.position.set(0, 0.018 + up, -0.145 + near), g.add(head, beak)
    for (const x of [-1, 1]) { const eye = new T.Mesh(new T.SphereGeometry(0.0055, 10, 8), plain(0x14181c)); eye.position.set(x * 0.027, 0.03 + up, -0.115 + near), g.add(eye) }
  }
  if (made?.hat) { const hat = new T.Group(), felt = plain(0x14121c); hat.add(new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.005, 24), felt), new T.Mesh(new T.CylinderGeometry(0.03, 0.033, 0.026, 24).translate(0, 0.014, 0), felt), new T.Mesh(new T.CylinderGeometry(0.0345, 0.0345, 0.008, 24).translate(0, 0.006, 0), plain(0xb04a5a))), hat.position.set(0, -0.045, 0.02), (hat.rotation.z = 0.2), g.add(hat) }
  if (made?.string) { const at = (i) => new T.Vector3(0.03 * sin(i * 1.4), -0.02 * i, 0.16 + i * 0.07); g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([0, 1, 2, 3, 4, 5].map(at)), 30, 0.003, 5), plain(0xf0e4c8))); for (let i = 1; i < 6; i++) { const bow = new T.Mesh(new T.ConeGeometry(0.022, 0.05, 4).rotateZ(PI / 2), plain(i % 2 ? 0xf2c14e : 0x4a7fb0)); bow.position.copy(at(i)), g.add(bow) } }
  const poised = made?.upright ?? 0
  g.userData.fly = (t) => { wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * 0.75 * sin(t * 7) }), made?.blinks && feather.color.setScalar(sin(t * 2.2) > -0.55 ? 1 : 0.35) } // it blinks slowly, as a cursor does
  if (poised) body.rotation.x = poised
  return g
}
const boat = () => {
  const g = new T.Group(), hull = new T.Mesh(new T.SphereGeometry(0.16, 28, 14, 0, 7, PI / 2, PI / 2).scale(0.62, 0.62, 1.5), new T.MeshBasicMaterial({ color: new T.Color(1.7, 1.1, 0.6), side: T.DoubleSide, fog: false })), s = new T.Shape()
  s.moveTo(0, 0), s.quadraticCurveTo(0.2, 0.12, 0.02, 0.38), s.lineTo(0, 0.38)
  const sail = new T.Mesh(new T.ShapeGeometry(s, 12).rotateY(PI / 2), new T.MeshBasicMaterial({ color: new T.Color(2.2, 1.9, 1.4), side: T.DoubleSide, fog: false }))
  hull.position.y = 0.05, sail.position.y = 0.07
  g.add(hull, sail, shine(0xffd08a, 0.8, 0.4))
  return g
}

/** The sky of one of the two mornings, the sea (0) or the roofs (1), for the inside of a shell. `side` is the arch it is seen through; 0 for any window. */
const morning = (i, side, hour = 0) => {
  const [a, b, c, up] = HOURS[hour], mix = (x, y, k) => new T.Color(x).lerp(new T.Color(y), k).getHex(),
    [top, low, sun, far] = i ? [a, b, [1.6, 3.1 + up], c] : [mix(a, 0x7fb0c8, 0.35), mix(b, 0xffe9c4, 0.35), [-2.2, 1.7 + up], mix(c, 0x3f7f90, 0.7)]
  return new T.ShaderMaterial({ side: T.BackSide, fog: false, uniforms: { side: { value: side }, top: { value: new T.Color(top) }, low: { value: new T.Color(low) }, far: { value: new T.Color(far) }, sun: { value: new T.Vector2(...sun) }, k: { value: 0.75 }, time: { value: 0 }, sea: { value: i ? 0 : 1 } },
    vertexShader: 'varying vec3 p,w;void main(){p=position;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 p,w;uniform float side;uniform vec3 top,low,far;uniform vec2 sun;uniform float k,time,sea;
    float h(float x){return fract(sin(floor(x)*91.7)*4371.);}
    void main(){// Each morning is seen through its own arch only: where the line of sight leaves the room decides which.
    vec2 c0=cameraPosition.xz,dd=w.xz-c0;float A=dot(dd,dd),B=dot(c0,dd),C=dot(c0,c0)-17.6;if(side!=0.&&((C<0.?c0+dd*((-B+sqrt(max(0.,B*B-A*C)))/A):c0).x)*side<0.)discard;
    float r=9.-length(p.xz),x=atan(p.x,-p.z)*9.,y=p.y+3.5-(r>.1?r*.9:0.);vec3 c=mix(low,top,smoothstep(.9,4.6,y));float d=length(vec2(x,y)-sun);c+=vec3(1.,.72,.4)*(exp(-d*d*9.)*2.+.3*exp(-d*1.1));
    float cl=sin(x*.7+time*.02)*sin(x*1.9+y*2.)*.5+sin(x*.31+y*3.-time*.015)*.5;c=mix(c,vec3(1.,.93,.86),smoothstep(.35,.95,cl)*.45*smoothstep(1.,3.,y));
    if(sea>.5){float hill=1.02+.16*smoothstep(-.2,1.,sin(x*.8+1.)+.4*sin(x*2.3))+.03*sin(x*5.);if(y>=1.02&&y<hill)c=mix(low,far,.5);if(y<1.02){float q=1.02-y;float w=sin(x*9./(q+.25)+time*.7)*sin(y*70.+time*1.1);float path=exp(-pow((x-sun.x)/(.35+q*.9),2.));c=mix(far*.72,low*.78,exp(-q*4.6))+vec3(1.,.8,.5)*path*(.35+.65*smoothstep(.1,.9,w));}}
    else{for(int j=0;j<3;j++){float f=float(j),s=1.5-f*.35,b=1.55-f*.42+h(x*s+f*31.)*.75;float roof=abs(fract(x*s)-.5)*.5*step(.5,h(x*s+f*7.));if(y<b-roof){float n=floor(x*s),q=fract(x*s);vec3 w=mix(far,low,.42-f*.24)*(.9-.1*f)*(.88+.2*h(n*3.+f*5.))*(1.-.13*smoothstep(.66,.68,q));vec2 g=vec2(q*7.,y*(7.-f));float lit=step(.6,h(floor(g.x)+n*13.+floor(g.y)*17.+f))*step(.34,fract(g.x))*step(.42,fract(g.y))*step(.5,g.x)*step(g.x,6.6);w=mix(w,vec3(1.,.85,.55),lit*.5*step(1.,f)*smoothstep(.0,.5,y));c=mix(mix(low,far,.3),w,smoothstep(-.5,.75+.2*f,y)*.75+.25*step(0.,y));}}}
    gl_FragColor=vec4(c*k,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` })
}

/** Twelve mornings: the top of the sky, the light along the ground, what stands far off, and how high the sun is. */
const HOURS = [[0x8fb9e6, 0xffd9ae, 0xd8a98c, 0], [0x6f9fd6, 0xe6eef4, 0x8d9db8, 0.7], [0xb59bd0, 0xffc2b0, 0xb98a9c, -0.35], [0x5a6fa6, 0xf6b48e, 0x6c6f92, -0.6], [0x74bfea, 0xfff0c8, 0xd9a878, 1.1], [0x7f86b8, 0xf9cdb8, 0x94809c, -0.2], [0x76b6b0, 0xf6eabc, 0x7d9a8c, 0.4], [0xa88fb8, 0xffb070, 0xb8694c, -0.45], [0xaebbc2, 0xf6eedc, 0xa9a698, 0.5], [0x8a7fc0, 0xffcfc4, 0xa57a94, 0.1], [0x86c4e0, 0xfffae2, 0xc4b49c, 1.3], [0x94c6a6, 0xffe49e, 0xa9a060, 0.3]]
/** A pear with a dent on one side. */
/** Somebody small, awake before anyone else, seen against the lamp: elbows on the sill, chin on the hands, hair as it was slept on. */
const small = once(() => {
  const c = document.createElement('canvas'), w = (c.width = 496), h = (c.height = 576), x = c.getContext('2d')
  const shape = (blur, colour, dx = 0) => {
    x.filter = `blur(${blur}px)`, (x.fillStyle = x.strokeStyle = colour), x.save(), x.translate(dx, 0)
    // shoulders in a nightshirt, a neck, a round head
    x.beginPath(), x.moveTo(168, h), x.bezierCurveTo(170, 486, 214, 456, 264, 446), x.lineTo(268, 404), x.lineTo(318, 404), x.lineTo(322, 446), x.bezierCurveTo(372, 456, 414, 486, 416, h), x.fill()
    x.beginPath(), x.ellipse(292, 362, 52, 60, 0.05, 0, 7), x.fill()
    // ears, and hair that has been slept on: thick, and up on one side
    x.beginPath(), x.ellipse(240, 368, 9, 14, 0.2, 0, 7), x.ellipse(345, 368, 9, 14, -0.2, 0, 7), x.fill()
    for (const [a, b, r, q] of [[292, 330, 62, 42], [256, 326, 30, 32], [328, 326, 31, 33], [276, 300, 30, 20], [312, 298, 30, 22], [338, 300, 17, 13], [246, 340, 19, 30], [342, 340, 18, 28]]) x.beginPath(), x.ellipse(a, b, r, q, (a - 292) * 0.012, 0, 7), x.fill()
    // one arm up, and the cheek in the hand
    x.lineCap = 'round', (x.lineWidth = 34), x.beginPath(), x.moveTo(404, 566), x.quadraticCurveTo(398, 486, 340, 414), x.stroke()
    x.restore()
  }
  shape(7, 'rgba(255,214,150,.85)', -7), shape(1.6, '#5a3a26'), (x.globalCompositeOperation = 'source-atop'), shape(12, 'rgba(122,80,50,.55)', 16)
  const t = new T.CanvasTexture(c)
  return (t.colorSpace = T.SRGBColorSpace), t
})

export function pear() {
  const g = new T.Group(), body = new T.LatheGeometry([[0, 0], [0.018, 0.001], [0.034, 0.01], [0.041, 0.028], [0.037, 0.05], [0.025, 0.069], [0.018, 0.083], [0.011, 0.093], [0, 0.096]].map(([x, y]) => new T.Vector2(x, y)), 40), p = body.attributes.position
  for (let i = 0; i < p.count; i++) { const d = hypot(p.getX(i) - 0.045, p.getY(i) - 0.036, p.getZ(i)); if (d < 0.024) p.setX(i, p.getX(i) - 0.35 * (0.024 - d)) }
  body.computeVertexNormals()
  const skin = new T.Mesh(body, new T.MeshPhysicalMaterial({ color: 0xc9b445, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.5, emissive: 0xffb04a, emissiveIntensity: 0.16 })), stalk = new T.Mesh(new T.CylinderGeometry(0.0016, 0.0024, 0.03, 8), new T.MeshStandardMaterial({ color: 0x5c4029, roughness: 0.9 }))
  stalk.position.set(0.003, 0.106, 0), (stalk.rotation.z = -0.25), (skin.castShadow = true)
  g.add(skin, stalk)
  return g
}

export const farther = {
  /** Where one wakes, small: a room under the roof, seen from a cot. The window is round, and has the morning in it that one stood in. */
  *cradle({ group, add, block, lamp, gentle, size: [w, d], sea, colour, hour = 0 }) {
    const W = w / 2, D = d / 2, low = 1.1, top = 3.5, slope = atan2(top - low, W), long = hypot(top - low, W)
    const paint = lime(sea ? 0xdcebea : 0xf6dfbd, 3, 2), wood = oak(sea ? 0xd9d2c0 : 0xc99a66), board = surface('plank', { u: 2, v: 2.6, tint: sea ? 0xe6e4d8 : 0xe9cda0, rough: 0.8 })
    const floor = add(new T.PlaneGeometry(w, d).rotateX(-PI / 2), surface('plank', { u: 2.2, v: 2.4, tint: sea ? 0xc9c2b0 : 0xb98a58, rough: 0.7 }), 0, 0, 0)
    for (const s of [-1, 1]) {
      add(new T.BoxGeometry(0.2, low, d), paint, s * (W + 0.1), low / 2, 0)
      add(new T.BoxGeometry(long + 0.15, 0.12, d + 0.3), board, (s * W) / 2, (low + top) / 2 + 0.06, 0).rotation.z = -s * slope
      for (let i = 0; i < 6; i++) add(new T.BoxGeometry(long, 0.13, 0.09), wood, (s * W) / 2, (low + top) / 2 - 0.05, -D + 0.35 + (i * (d - 0.7)) / 5).rotation.z = -s * slope
    }
    add(new T.BoxGeometry(0.16, 0.2, d), wood, 0, top - 0.14, 0)
    yield 'roof'
    // Two gables: the round window in one, the way out in the other.
    const gable = (cut) => {
      const g = new T.Shape([[-W - 0.2, 0], [W + 0.2, 0], [W + 0.2, low], [0, top + 0.1], [-W - 0.2, low]].map(([x, y]) => new T.Vector2(x, y)))
      g.holes.push(cut)
      const m = new T.Mesh(new T.ExtrudeGeometry(g, { depth: 0.26, bevelEnabled: false, curveSegments: 48 }), paint)
      m.castShadow = m.receiveShadow = true
      group.add(m)
      return m
    }
    const eyeAt = [0.35, 1.85], R = 0.92, hole = new T.Path().absarc(...eyeAt, R, 0, 2 * PI), way = new T.Path()
    way.moveTo(0.95, 0.001), way.lineTo(1.85, 0.001), way.lineTo(1.85, 1.55), way.absarc(1.4, 1.55, 0.45, 0, PI), way.lineTo(0.95, 0.001)
    gable(hole).position.z = -D - 0.26, gable(way).position.z = D
    add(new T.TorusGeometry(R, 0.05, 14, 72), wood, ...eyeAt, -D)
    add(new T.CylinderGeometry(0.018, 0.018, 2 * R, 10), wood, ...eyeAt, -D - 0.1), add(new T.CylinderGeometry(0.018, 0.018, 2 * R, 10).rotateZ(PI / 2), wood, ...eyeAt, -D - 0.1)
    const sky = add(new T.CylinderGeometry(9, 9, 16, 48, 1, true, PI - 1.15, 2.3), morning(sea ? 0 : 1, 0, hour), 0, 4, 0)
    sky.castShadow = sky.receiveShadow = false
    // Beyond the door a lamp has been left on, on the stairs.
    add(new T.BoxGeometry(2.4, 3, 0.1), lime(0xf3d2a0), 1.4, 1.5, D + 1.7), add(new T.BoxGeometry(2.4, 0.08, 1.7), wood, 1.4, -0.04, D + 0.9)
    lamp(1.4, 1.9, D + 0.9, { colour: 0xffc27a, power: 5, range: 4 })
    yield 'gables'
    // The cot, and somebody's blanket over its end.
    const [cx, cz, cw, cl] = [-0.95, 1.05, 1.0, 1.75], bar = new T.CylinderGeometry(0.014, 0.014, 0.56, 10)
    add(new T.BoxGeometry(cw, 0.12, cl), cloth(0xfdf8ec), cx, 0.45, cz), add(new T.BoxGeometry(cw + 0.06, 0.07, cl + 0.06), wood, cx, 0.36, cz)
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(new T.CylinderGeometry(0.028, 0.034, 1.02, 14), wood, cx + (x * cw) / 2, 0.51, cz + (z * cl) / 2), add(new T.SphereGeometry(0.042, 18, 12), wood, cx + (x * cw) / 2, 1.05, cz + (z * cl) / 2)
    for (const s of [-1, 1]) {
      add(new T.CylinderGeometry(0.022, 0.022, cw, 12).rotateZ(PI / 2), wood, cx, 0.95, cz + (s * cl) / 2), add(new T.CylinderGeometry(0.022, 0.022, cl, 12).rotateX(PI / 2), wood, cx + (s * cw) / 2, 0.95, cz)
      for (let i = 1; i < 8; i++) add(bar, wood, cx - cw / 2 + (i * cw) / 8, 0.67, cz + (s * cl) / 2)
      for (let i = 1; i < 14; i++) add(bar, wood, cx + (s * cw) / 2, 0.67, cz - cl / 2 + (i * cl) / 14)
    }
    add(new T.BoxGeometry(cw - 0.1, 0.09, 0.95), cloth(sea ? 0x9fc3cf : 0xe7a981), cx, 0.54, cz - 0.36)
    block(cx - cw / 2 - 0.05, cz - cl / 2 - 0.05, cx + cw / 2 + 0.05, cz + cl / 2 + 0.05)
    yield 'cot'
    // Small things on low pegs by the door, a shelf that is far too high, and paper flags from beam to beam.
    const near = pegs(sea ? [0x5f8fa6, 0xf0d27a, 0xd9705a] : [0xd98a5a, 0x86a886, 0xf3dfae], { long: 0.95, fall: 0.4, small: 0.95 }), high = jars(sea ? [0xf0d27a, 0x5f8fa6, 0xd9705a] : [0x86a886, 0xd98a5a, 0xf1e6d2], { long: 0.8, herb: 0xe0b04e })
    near.position.set(0.05, 1.1, D - 0.005), (near.rotation.y = PI), high.position.set(-0.55, 1.85, D - 0.005), (high.rotation.y = PI), group.add(near, high)
    const bits = new T.Group()
    // Stars cut from paper, stuck to the boards where somebody lying down would see them.
    const star = new T.ShapeGeometry(new T.Shape([...Array(10)].map((_, i) => { const r = i % 2 ? 0.045 : 0.1, a = (i / 10) * 2 * PI; return new T.Vector2(r * sin(a), r * cos(a)) }))), foil = new T.MeshStandardMaterial({ color: 0xffe2a0, roughness: 0.6, side: T.DoubleSide }), scatter = random(23)
    for (const s of [-1, 1]) for (let i = 0; i < 15; i++) {
      const x = s * (0.5 + 1.8 * scatter()), at = new T.Mesh(star, foil)
      at.position.set(x - s * 0.012, low + ((W - abs(x)) / W) * (top - low) - 0.022, -D + 0.55 + ((i + 0.15 + 0.7 * scatter()) / 15) * (d - 0.9)), at.rotation.set(0, 0, 0), at.scale.setScalar(0.6 + 0.6 * scatter())
      at.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(-s * sin(slope), -cos(slope), 0)), at.rotateZ(scatter() * 6), bits.add(at)
    }
    const flag = new T.Shape([new T.Vector2(-0.075, 0), new T.Vector2(0.075, 0), new T.Vector2(0, -0.17)]), paper = (sea ? [0x5f9fb8, 0xfdf6e6, 0xe98a62, 0xf2cf6a] : [0xe98a62, 0xfdf6e6, 0x86a886, 0xf2cf6a]).map((c) => new T.MeshStandardMaterial({ color: c, roughness: 0.9, side: T.DoubleSide }))
    for (const s of [-1, 1]) {
      const from = new T.Vector3(s * 1.95, 1.72, -D + 0.5), to = new T.Vector3(s * 1.35, 2.35, D - 0.4), at = (k) => from.clone().lerp(to, k).add(new T.Vector3(0, -0.5 * k * (1 - k), 0)), n = 15
      const line = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map(at)), 40, 0.004, 5), wood)
      bits.add(line)
      for (let i = 0; i < n; i++) { const f = new T.Mesh(new T.ShapeGeometry(flag), paper[i % 4]); f.position.copy(at((i + 0.5) / n)), f.rotation.set(0, PI / 2 + 0.15 * sin(i * 2.3), 0.05 * sin(i * 1.7)), (f.castShadow = true), bits.add(f) }
    }
    group.add(joined(bits))
    // What turns above it was made by somebody who has been at the water garden: birds, boats and a square fish, none of them quite right.
    const mobile = new T.Group(), thread = new T.MeshStandardMaterial({ color: 0x9a8a74, roughness: 1 }), hung = [bird(colour), boat(), square(), bird(colour), boat()]
    mobile.position.set(cx + 0.15, 1.95, cz - 1.35)
    const hoop = new T.Mesh(new T.TorusGeometry(0.42, 0.012, 8, 60).rotateX(PI / 2), wood), up = new T.Mesh(new T.CylinderGeometry(0.004, 0.004, 1.0, 6), thread)
    up.position.y = 0.5, mobile.add(hoop, up)
    hung.forEach((it, i) => {
      const a = (i / hung.length) * 2 * PI, far = 0.2 + 0.09 * (i % 3), string = new T.Mesh(new T.CylinderGeometry(0.003, 0.003, far, 5), thread)
      string.position.set(0.42 * cos(a), -far / 2, 0.42 * sin(a)), it.position.set(0.42 * cos(a), -far - 0.05, 0.42 * sin(a)), it.scale.setScalar(it.userData.fly ? 0.75 : it.userData.swim ? 0.5 : 0.6), (it.rotation.y = -a)
      mobile.add(string, it)
    })
    group.add(mobile)
    // The morning on the slope of the ceiling: water, or washing on a line.
    const play = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, uniforms: { time: { value: 0 }, k: { value: 0.5 }, sea: { value: sea ? 1 : 0 } },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 u;uniform float time,k,sea;void main(){vec2 p=u*vec2(5.,7.);float c;
        if(sea>.5){vec2 q=p;q+=.35*vec2(sin(q.y*2.1+time*.7),cos(q.x*1.7-time*.6));float a=abs(sin(q.x*2.3+time*.4)+sin(q.y*2.7-time*.5)+sin((q.x+q.y)*1.6+time*.3));c=pow(1.-min(1.,a*.75),3.);}
        else{float x=p.y+.12*sin(time*.5+p.x);c=smoothstep(.12,.2,abs(fract(x*.55)-.5))*smoothstep(.0,.6,p.x)*.55;}
        float edge=smoothstep(0.,.25,u.x)*smoothstep(1.,.6,u.x)*smoothstep(0.,.2,u.y)*smoothstep(1.,.6,u.y);gl_FragColor=vec4(mix(vec3(1.,.72,.38),vec3(.75,.95,1.),sea)*c*edge*k,1.);}` })
    for (const s of [-1, 1]) { const m = add(new T.PlaneGeometry(long - 0.1, d - 0.3).rotateX(PI / 2), play, (s * W) / 2 - s * 0.05, (low + top) / 2 - 0.02, 0); m.rotation.z = -s * slope, (m.castShadow = m.receiveShadow = false) }
    const dawn = lamp(0.35, 1.9, -D + 0.9, { colour: sea ? 0xd9f1ff : 0xffd29a, power: 11, range: 8, key: true }), base = dawn.intensity
    let warm = 0, shown = 0
    return {
      inside: (x, z) => (abs(x) < W - 0.9 && abs(z) < D - 0.25) || (abs(x - 1.4) < 0.3 && z > 0 && z < D + 0.9),
      floor,
      answer: () => (warm = 1),
      update: (t) => {
        shown += (warm - shown) * 0.01
        const q = gentle ? 0 : t
        play.uniforms.time.value = q, (play.uniforms.k.value = 0.5 + 0.5 * shown), (sky.material.uniforms.time.value = q), (sky.material.uniforms.k.value = 0.8 + 0.35 * shown), (dawn.intensity = base * (0.8 + 0.6 * shown))
        mobile.rotation.y = q * 0.16, hung.forEach((it) => (it.userData.fly?.(q * 0.35), it.userData.swim?.(q)))
      },
    }
  },

  /** The landing: a jetty with the light one came through behind it, and the garden shore ahead. */
  *landing({ group, add, block, lamp, sky, gentle, place }) {
    const pale = stone(0xe2d4bc, 7, 5), deck = oak(0xb79c7a, 1.4, 9)
    const floor = terrace(add, 6.4, [0, 0, 3.4], { tint: 0xe2d4bc, seed: 12 })
    add(new T.CylinderGeometry(6.38, 6.5, 0.36, 80, 1, true), pale, 0, -0.2, 3.4)
    for (let i = 0; i < 3; i++) add(new T.CylinderGeometry(6.6 + i * 0.35, 6.6 + i * 0.35, 0.2, 80), pale, 0, -0.3 - i * 0.16, 3.4)
    // No two boards alike: sawn by hand, some greyer, some longer, each held by four nails.
    { const q = random(41), tones = [0xa89a86, 0x988d7e, 0xb5a48c, 0x8d857a].map((c) => oak(c, 1.4, 1)), nails = new T.InstancedMesh(new T.CylinderGeometry(0.008, 0.008, 0.006, 8), new T.MeshStandardMaterial({ color: 0x4a4440, roughness: 0.6, metalness: 0.5 }), 104), o = new T.Object3D()
      for (let i = 0; i < 26; i++) {
        const long = 2.06 + q() * 0.16, x = (q() - 0.5) * 0.05, turn = (q() - 0.5) * 0.014, z = -2.75 - i * 0.325
        add(laid(new T.BoxGeometry(long, 0.065, 0.29 + q() * 0.022), 1.6, i * 0.37), tones[(q() * 4) | 0], x, -0.018 - q() * 0.005, z, [0, turn, (q() - 0.5) * 0.004])
        for (let k = 0; k < 4; k++) o.position.set((k < 2 ? -0.95 : 0.95) + (q() - 0.5) * 0.02, 0.0155, z + (k % 2 ? 0.08 : -0.08)), o.updateMatrix(), nails.setMatrixAt(i * 4 + k, o.matrix)
      }
      group.add(nails)
      // Under it: a beam across from post to post, and a brace on each side.
      for (let i = 0; i < 5; i++) add(new T.BoxGeometry(2.1, 0.13, 0.1), oak(0x7d6850), 0, -0.3, -3.3 - i * 1.85), i < 4 && [-1.02, 1.02].forEach((x) => (add(new T.BoxGeometry(0.05, 0.09, 1.9), oak(0x7d6850), x, -0.34, -4.22 - i * 1.85).rotation.x = i % 2 ? 0.16 : -0.16))
      // Rope: wound round two of the posts, and the rest of it lying in a coil where nobody trips over it.
      const rope = surface('linen', { plain: true, u: 14, v: 1, tint: 0xc9b184, rough: 1 })
      for (const [x, z, y, n] of [[1.02, -6.99, 0.1, 4], [-1.02, -5.14, 0.12, 3]]) for (let i = 0; i < n; i++) add(new T.TorusGeometry(0.088, 0.013, 8, 28).rotateX(PI / 2 + 0.05), rope, x, y + i * 0.025, z)
      for (let i = 0; i < 9; i++) add(new T.TorusGeometry(0.07 + (i % 4) * 0.027, 0.0135, 8, 36).rotateX(PI / 2), rope, 0.72, 0.03 + ((i / 4) | 0) * 0.024, -10.35)
    }
    // Behind the terrace a low wall to sit on, dry-laid, open toward the way inland. Thyme and lavender have found the joints.
    { const q = random(58), courses = [], caps = [], tufts = [], low = [], at = new T.Object3D(), R = 6.72
      const set = (list, w, h, d, a, y, out, tilt) => { const g = laid(new T.BoxGeometry(w, h, d), 2.1, q() * 5); at.position.set((R + out) * sin(a), y, 3.4 + (R + out) * cos(a)), at.rotation.set(0, a + tilt, 0), at.updateMatrix(), list.push(g.applyMatrix4(at.matrix)) }
      for (const side of [-1, 1]) {
        for (let c = 0; c < 3; c++) for (let a = 0.27 + (c % 2) * 0.03; a < 1.7;) { const w = min(0.3 + q() * 0.34, (1.72 - a) * R), k = w / R; set(courses, w - 0.012, 0.125, 0.4 + q() * 0.05, side * (a + k / 2), -0.03 + c * 0.13, (q() - 0.5) * 0.03, (q() - 0.5) * 0.04), (a += k) }
        for (let a = 0.26; a < 1.7;) { const w = min(0.62 + q() * 0.3, (1.725 - a) * R), k = w / R; set(caps, w - 0.014, 0.075, 0.5, side * (a + k / 2), 0.345, 0, (q() - 0.5) * 0.015), (a += k) }
        for (let i = 0; i < 46; i++) { const a = side * (0.32 + q() * 1.4), w = R + 0.5 + q() * 0.9; low.push([w * sin(a), -0.03, 3.4 + w * cos(a), 0.16 + q() * 0.26, q() * 7, new T.Color().setHSL(0.24 + q() * 0.5 * (q() > 0.55 ? 1 : 0.1), 0.24, 0.72 + q() * 0.2)]) }
        for (let i = 0; i < 90; i++) { const a = side * (0.3 + q() * 1.42), w = q() > 0.4 ? R + 0.3 + q() * 0.9 : R - 0.28; tufts.push([w * sin(a), -0.03, 3.4 + w * cos(a), 0.9 + q() * 1.3, q() * 7, new T.Color().setHSL(0.2 + q() * 0.06, 0.34, 0.2 + q() * 0.1), 0.8 + q() * 0.6]) }
      }
      add(mergeGeometries(courses), stone(0xcdbd9f, 1, 1), 0, 0, 0), add(mergeGeometries(caps), stone(0xe4d6bc, 1, 1), 0, 0, 0)
      group.add(planting('bush', sky, low), planting('grass', sky, tufts))
    }
    yield 'wall'
    for (const x of [-0.95, 0.95]) add(new T.BoxGeometry(0.12, 0.16, 8.4), deck, x, -0.16, -6.9)
    for (let i = 0; i < 5; i++) for (const x of [-1.02, 1.02]) add(new T.CylinderGeometry(0.075, 0.085, i === 4 ? 1.9 : 1.15, 14), oak(0x8a7258), x, i === 4 ? 0.1 : -0.25, -3.3 - i * 1.85)
    yield 'jetty'
    // A post with a small shelf for each: the lamp by the shore, and the light, far out.
    for (const [x, z] of [[0.86, -3.3], [-0.86, -8.85]]) add(new T.CylinderGeometry(0.055, 0.065, 1.3, 14), oak(0x8a7258), x, 0.31, z), add(new T.CylinderGeometry(0.15, 0.12, 0.04, 24), oak(0xb79c7a), x, 0.955, z)
    lamp(0.6, 1.5, -3.2, { colour: 0xffbf7a, power: 5, range: 6 })
    lamp(0.4, 2.7, 1.6, { colour: 0xffe2c0, power: 8, range: 9 }) // what the pale quay gives back to the faces
    for (const [i, x, z, h] of [[4, -6.9, 7.2, 1.5], [5, 6.7, 7.9, 1.6], [6, -9.1, 1.9, 1.35]]) { tree(group, { sky, place }, i, x, z, h); yield 'tree' }
    // The other lamp, on a post on the shore. It goes up when ours does.
    const other = lantern(1.15), halo = shine(0xffc27a, 1.6, 0.3)
    add(new T.CylinderGeometry(0.045, 0.06, 2.3, 14), oak(0x8a7258), 2.25, 1.15, 4.6), add(new T.CylinderGeometry(0.014, 0.014, 0.34, 8).rotateZ(PI / 2), oak(0x6d4e33), 2.08, 2.2, 4.6)
    group.add(other, halo), block(2.15, 4.5, 2.35, 4.7)
    let up = 0, lifted = false
    // The light: a tall soft opening over the water, with its path on the lake.
    const tall = shine(0xffe9c4, 15, 0.55), core = shine(0xfff6e2, 6, 0.8), path = pool(0xffe0ae, 11, 0.4)
    tall.position.set(0, 4.6, -31), core.position.set(0, 3.8, -30), path.position.set(0, -0.42, -20)
    path.scale.set(0.35, 1, 2)
    group.add(tall, core, path)
    // A boat, a long way out until somebody has waited for it.
    const g = new T.Group(), hull = new T.Mesh(new T.SphereGeometry(0.95, 36, 16, 0, 7, PI / 2, PI / 2).scale(0.62, 0.62, 2), Object.assign(oak(0x9a7450, 2, 1), { side: T.DoubleSide })), l = lantern(1.1)
    hull.position.y = 0.42, l.position.set(0, 0.75, 1.3)
    for (const z of [-0.6, 0.5]) { const b = new T.Mesh(new T.BoxGeometry(1, 0.05, 0.26), oak(0xb58a5c, 1, 0.3)); b.position.set(0, 0.26, z), g.add(b) }
    g.add(hull, l, shine(0xffc27a, 2.2, 0.5)), g.position.set(9, -0.5, -40)
    group.add(g)
    let near = 0, shown = 0, called = null, now = 0
    return {
      inside: (x, z) => hypot(x, z - 3.4) < 5.9 || (abs(x) < 0.78 && z < -2 && z > -10.6),
      floor,
      answer: (k) => { if (k === 'lifted') lifted = true; if (k === 'light') near = 1; if (k === 'boat') called = now },
      update: (t) => {
        now = t
        shown += (near - shown) * 0.02, (up += ((lifted ? 1 : 0) - up) * 0.025)
        other.position.set(1.93, 1.05 + 0.72 * up, 4.6), halo.position.set(1.93, 1.2 + 0.72 * up, 4.6), (halo.material.opacity = 0.3 + 0.55 * up)
        const beat = gentle ? 1 : 1 + 0.04 * sin(t * 0.7)
        tall.material.opacity = (0.5 + 0.35 * shown) * beat, (core.material.opacity = (0.65 + 0.35 * shown) * beat), (path.material.opacity = 0.35 + 0.6 * shown)
        tall.scale.setScalar(15 + 21 * shown), core.scale.setScalar(6 + 11 * shown)
        const k = called === null ? 0 : smooth(t - called, 0, 9)
        g.position.set(9 - 7.2 * k, -0.5 + (gentle ? 0 : 0.03 * sin(t * 0.9)), -40 + 32.2 * k)
        g.rotation.set(0, 0.25 * (1 - k), gentle ? 0 : 0.025 * sin(t * 0.7))
      },
    }
  },

  /** A small house of one's own: low beams, a hearth, deep windows on a garden, and a stair whose third step creaks. */
  *home({ group, add, block, lamp, sky, gentle, place, washed, size: [w, d] }) {
    if (washed) for (const s of [-1, 1]) group.add(printed(handOf(), 0.23, [0.6, 0.806, 0.2 + s * 0.17], -PI / 2 + s * 0.12, s < 0, 0x2a1a10, 0.62))
    const H = 2.75, wall = lime(0xf0dfc2, 5, 2), inner = lime(0xe9d3b0, 3, 2), beam = oak(0x6d4e33, 3, 0.4), tile = surface('tile', { u: 5, v: 3.4, tint: 0xc98f6a, rough: 0.8 })
    const floor = add(new T.PlaneGeometry(w + 0.6, d + 0.6).rotateX(-PI / 2), tile, 0, 0, 0)
    // The water side: three deep windows with sills to put things on.
    const front = arches(w + 0.6, H, 0.5, [[-3, 1.25, 2.15], [-0.4, 1.25, 2.15], [2.2, 1.25, 2.15]], wall)
    front.position.set(0, 0, -d / 2 - 0.25), (front.castShadow = front.receiveShadow = true), group.add(front)
    for (const x of [-3, -0.4, 2.2]) {
      add(new T.BoxGeometry(1.25, 0.86, 0.5), wall, x, 0.43, -d / 2 - 0.25), add(new T.BoxGeometry(1.36, 0.05, 0.62), beam, x, 0.88, -d / 2 - 0.2)
      add(new T.BoxGeometry(0.045, 1.25, 0.05), beam, x, 1.5, -d / 2 - 0.35), add(new T.BoxGeometry(1.2, 0.045, 0.05), beam, x, 1.55, -d / 2 - 0.35)
    }
    const side = arches(d + 0.6, H, 0.4, [[-1.0, 1.1, 2.15]], wall)
    side.position.set(w / 2 + 0.2, 0, 0), (side.rotation.y = PI / 2), group.add(side)
    add(new T.BoxGeometry(0.4, H, d + 0.6), inner, -w / 2 - 0.2, H / 2, 0), add(new T.BoxGeometry(w + 0.8, H, 0.4), inner, 0, H / 2, d / 2 + 0.2)
    add(new T.BoxGeometry(w + 1, 0.14, d + 1.2), lime(0xf3e6cd, 6, 4), 0, H + 0.07, 0)
    for (let x = -4; x <= 4; x += 1.35) add(new T.BoxGeometry(0.17, 0.2, d + 0.4), beam, x, H - 0.1, 0)
    yield 'walls'
    for (const [what, x, z, turn, ground, thread, W, Q] of [['tree', -3.0, d / 2 - 0.01, PI, '#dfcfa9', '#6f7f4c', 1.3, 1.5], ['birds', w / 2 - 0.01, 2.25, -PI / 2, '#8c5a48', '#efd9ae', 1.0, 1.35], ['lamps', w / 2 - 0.01, -0.75, -PI / 2, '#b98a55', '#5a3b2c', 1.4, 1.6], ['water', 3.65, -d / 2 + 0.01, 0, '#5f7f8c', '#e8e0c8', 0.95, 1.4]]) { const it = hanging(what, ground, thread, W, Q); it.position.set(x, 1.75, z), (it.rotation.y = turn), group.add(it) }
    // The hearth, between the bed and the shelf.
    const brick = stone(0xb9785a, 3, 3)
    add(new T.BoxGeometry(1.7, 0.22, 0.75), brick, -0.7, 0.11, d / 2 - 0.36)
    for (const s of [-1, 1]) add(new T.BoxGeometry(0.3, 1.15, 0.6), inner, -0.7 + s * 0.68, 0.57, d / 2 - 0.3)
    add(new T.BoxGeometry(1.9, 0.12, 0.72), beam, -0.7, 1.2, d / 2 - 0.34), add(new T.BoxGeometry(1.35, H - 1.2, 0.5), inner, -0.7, (H + 1.2) / 2, d / 2 - 0.25)
    add(new T.BoxGeometry(1.06, 0.95, 0.04), lime(0x3a2a22), -0.7, 0.68, d / 2 - 0.05)
    for (const [x, r] of [[-0.9, 0.3], [-0.62, -0.25], [-0.76, 0.05]]) add(new T.CylinderGeometry(0.05, 0.06, 0.52, 12).rotateZ(PI / 2), oak(0x4b3322), x + 0.02, 0.29 + abs(r) * 0.12, d / 2 - 0.34 - r * 0.3, [0, r, 0])
    const flames = [0, 1, 2, 3].map((i) => { const f = shine([0xff9a3c, 0xffc05a, 0xff7a2c, 0xffd890][i], 0.55 - i * 0.06, 0.85); f.position.set(-0.98 + i * 0.18, 0.5, d / 2 - 0.36), group.add(f); return f }), fire = lamp(-0.7, 0.75, d / 2 - 0.75, { colour: 0xff9a4a, power: 9, range: 7 }), heat = fire.intensity
    const glow = pool(0xff9a4a, 3.4, 0.4)
    glow.position.set(-0.7, 0.012, d / 2 - 1.3), group.add(glow)
    block(-1.6, d / 2 - 0.8, 0.2, d / 2)
    yield 'hearth'
    // A stair along the far wall, up to where one has not been yet.
    for (let i = 0; i < 9; i++) add(new T.BoxGeometry(0.85, 0.06, 0.3), beam, -w / 2 + 0.44, 0.2 + i * 0.2, 0.2 - i * 0.27), add(new T.BoxGeometry(0.85, 0.2 + i * 0.2 - 0.03, 0.03), inner, -w / 2 + 0.44, (0.17 + i * 0.2) / 2, 0.33 - i * 0.27)
    for (let i = 0; i < 9; i += 2) add(new T.CylinderGeometry(0.02, 0.02, 0.85, 10), beam, -w / 2 + 0.86, 0.62 + i * 0.2, 0.2 - i * 0.27)
    const rail = add(new T.CylinderGeometry(0.03, 0.03, 2.75, 12), beam, -w / 2 + 0.86, 1.86, -0.88)
    rail.rotation.x = -(PI / 2 - atan2(0.2, 0.27))
    block(-w / 2, -2.3, -w / 2 + 0.9, 0.4)
    lamp(0.8, 2.25, 0.2, { colour: 0xffd2a0, power: 8, range: 8, key: true })
    for (const [i, x, z, h] of [[7, -5.4, -6.4, 1.3], [8, 4.4, -6.8, 1.35], [9, 8, 1.6, 1.5]]) { tree(group, { sky, place }, i, x, z, h); yield 'tree' }
    // It comes by the open door every so often, a little above the ground.
    const fish = square()
    group.add(fish)
    return {
      inside: (x, z) => (abs(x) < w / 2 - 0.25 && abs(z) < d / 2 - 0.25) || (abs(z - 1) < 0.4 && x > 0 && x < w / 2 + 1),
      floor,
      update: (t) => {
        const way = t * (gentle ? 0.2 : 0.5)
        fish.position.set(w / 2 + 1.1, 1.5 + (gentle ? 0 : 0.05 * sin(t * 1.3)), 1 + 1.3 * sin(way)), (fish.rotation.y = cos(way) > 0 ? -PI / 2 : PI / 2), fish.userData.swim(gentle ? 0 : t)
        const f = gentle ? 1 : 0.92 + 0.08 * sin(t * 9.1) * sin(t * 5.3) + 0.05 * sin(t * 2.3)
        fire.intensity = heat * f, (glow.material.opacity = 0.36 * f)
        flames.forEach((m, i) => { const k = gentle ? 1 : 1 + 0.16 * sin(t * (6 + i * 1.7) + i * 2); m.scale.set((0.5 - i * 0.05) * k, (0.72 - i * 0.07) * k, 1) })
      },
    }
  },

  /** Round pools, each a little lower than the last, and wide steps down to the lake. */
  *terraces({ group, add, block, sky, gentle, place, colour }) {
    const pale = stone(0xe6dac3, 7, 7), pools = [[-2.9, 2.0, 1.05, 0.66], [-0.5, 0.1, 1.3, 0.42], [2.2, -2.0, 1.6, 0.2]], waters = []
    const slab = Object.assign(stone(0xe6d8bd, 1, 1), { vertexColors: true }), cut = ashlar(0xf0e1c4)
    add(new T.CylinderGeometry(7.3, 7.3, 0.2, 80), stone(0x9c8c6e, 7, 7), 0, -0.125, 1.2) // the bed the slabs lie in, seen in the joints
    const floor = add(paving([[0.03, 0.75, 5], [0.75, 1.5, 10, 0.3], [1.5, 2.35, 15, 0.7], [2.35, 3.2, 20, 0.2], [3.2, 4.1, 25, 0.5], [4.1, 5, 30, 0.1], [5, 5.95, 35, 0.6], [5.95, 6.95, 40, 0.3], [6.95, 7.4, 52, 0.8]], { seed: 31, joint: 0.022, worn: 0.016 }), slab, 0, 0, 1.2)
    { const at = floor.geometry.attributes.position; for (let i = 0; i < at.count; i++) at.setZ(i, max(-5.78, at.getZ(i))) }
    floor.castShadow = false
    for (const k of [0, 1]) for (let i = 0; i < 10; i++) add(laid(new T.BoxGeometry(1.13, 0.3, 0.57), 1.9, i * 0.37 + k * 0.6), [pale, stone(0xddcfb2, 1, 1), stone(0xe9dec6, 1, 1)][(i * 2 + k) % 3], (i - 4.5) * 1.15 + k * 0.3, -0.15 - 0.003 * ((i * 3 + k) % 3), -4.89 - k * 0.59).castShadow = false
    yield 'terrace'
    const flow = { time: { value: 0 }, k: { value: -1 }, tint: { value: new T.Color(0xffb46e) } }
    const run = (a, b, wide, y0, y1) => {
      const long = hypot(b[0] - a[0], b[1] - a[1]), sheet = new T.PlaneGeometry(wide, 1, 8, 40), p = sheet.attributes.position
      // Level with the trough first, then over the lip and down in a curve, a little narrower as it falls.
      for (let i = 0; i < p.count; i++) { const s = 0.5 - p.getY(i), lip = 0.8, k = max(0, (s - lip) / (1 - lip)), along = s < lip ? (s / lip) * (long - 0.17) : long - 0.17 + 0.13 * k ** 0.8; p.setXYZ(i, p.getX(i) * (1 - 0.18 * k), (s < lip ? y0 + (y1 - y0) * (s / lip) : y1 - 0.075 * k * k) - 0.006 * (p.getX(i) / wide) ** 2 * 4, along) }
      sheet.computeVertexNormals()
      const m = new T.Mesh(sheet, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...flow, from: { value: waters.length * 0.3 } }, vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 q;uniform float time,k,from;uniform vec3 tint;void main(){float a=sin(q.x*31.+sin(q.y*9.+time*2.)*2.)*.5+.5,b=sin(q.y*26.+time*7.+q.x*4.)*.5+.5;float s=a*b;float band=smoothstep(.16,0.,abs((from+(1.-q.y)*.3)-k));gl_FragColor=vec4(mix(vec3(.55,.78,.84),vec3(1.),s*.7)+tint*band*1.3,.42+.4*s+.3*band);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }))
      m.position.set(a[0], 0, a[1]), (m.rotation.y = atan2(b[0] - a[0], b[1] - a[1]))
      m.renderOrder = 5
      group.add(m)
    }
    // Seen from the sun these are what keeps the light out below the kerb.
    const bed = Object.assign(stone(0xa39474), { shadowSide: T.DoubleSide })
    for (const [i, [x, z, r, y]] of pools.entries()) {
      // A wall of cut stone in courses, and on it a kerb of single stones, worn where people have sat.
      add(new T.CylinderGeometry(r + 0.17, r + 0.19, y - 0.07, 72, 1, true), ashlar(0xf0e1c4, Math.round(((r + 0.18) * 2 * PI) / 2.4), (y - 0.07) / 2.4), x, (y - 0.07) / 2, z)
      add(paving([[r - 0.01, r + 0.25, Math.round(r * 11), i * 0.3]], { seed: 40 + i, joint: 0.01, tall: 0.15, worn: 0.032 }), slab, x, y + 0.02, z)
      add(new T.CircleGeometry(r + 0.05, 60).rotateX(-PI / 2), stone(0x5a8a8c), x, y - 0.13, z)
      add(new T.RingGeometry(r + 0.004, r + 0.24, 72).rotateX(-PI / 2), bed, x, y - 0.06, z)
      const w = still(r + 0.02, { deep: 0x2f8794, low: 0xf4e3c8, high: 0x9fd0e2 })
      w.mesh.position.set(x, y - 0.03, z)
      group.add(w.mesh)
      waters.push(w)
      w.glow = shine(0xffae62, r * 3.6, 0), w.glow.position.set(x, y + 0.3, z), group.add(w.glow) // the warmth of a hand, seen as it gets there
      const b = (r + 0.2) * 0.72
      block(x - b, z - b, x + b, z + b)
      const [nx, nz, nr, ny] = pools[i + 1] ?? [3.4, -6.6, 0.1, -0.5], long = hypot(nx - x, nz - z), ux = (nx - x) / long, uz = (nz - z) / long
      if (pools[i + 1]) { // what carries the water over: a trough of stone on two blocks
        const from = r + 0.12, to = long - nr - 0.12, mid = (from + to) / 2, span = to - from + 0.3, turn = atan2(ux, uz)
        for (const [side, w, h, dy] of [[0, 0.5, 0.08, -0.05], [-0.23, 0.07, 0.17, 0.015], [0.23, 0.07, 0.17, 0.015]]) {
          const m = add(laid(new T.BoxGeometry(w, h, span), 2.4, i * 0.3 + side), cut, x + ux * mid + uz * side, (y + ny) / 2 + dy, z + uz * mid - ux * side)
          m.rotation.order = 'YXZ', (m.rotation.y = turn), (m.rotation.x = Math.asin((y - ny) / long))
        }
        add(laid(new T.BoxGeometry(0.42, (y + ny) / 2 - 0.05, 0.3), 2.4, i), cut, x + ux * mid, ((y + ny) / 2 - 0.05) / 2, z + uz * mid).rotation.y = turn
      }
      if (pools[i + 1]) run([x + ux * (r - 0.03), z + uz * (r - 0.03)], [nx - ux * (nr - 0.16), nz - uz * (nr - 0.16)], 0.36, y + 0.034, ny + 0.034)
      yield 'pool'
    }
    // Where it springs: a low spout, and rings going out from it.
    const spring = shine(0xe8f6ff, 0.5, 0.5)
    spring.position.set(-2.9, 0.78, 2.0)
    const clear = new T.MeshPhysicalMaterial({ color: 0xeaf7fb, roughness: 0.05, transparent: true, opacity: 0.42, envMapIntensity: 1.6, depthWrite: false })
    const jet = new T.Mesh(new T.LatheGeometry([[0.011, 0], [0.012, 0.16], [0.015, 0.27], [0.024, 0.335], [0.038, 0.352], [0.05, 0.34], [0.062, 0.31], [0.078, 0.24]].map(([x, y]) => new T.Vector2(x, y)), 28), clear)
    jet.position.set(-2.9, 0.62, 2), (jet.renderOrder = 6), group.add(jet)
    add(new T.LatheGeometry([[0.075, 0], [0.07, 0.1], [0.05, 0.13], [0.03, 0.15], [0.016, 0.155]].map(([x, y]) => new T.Vector2(x, y)), 32), stone(0xd8c9a8, 1, 1), -2.9, 0.5, 2)
    const drops = new T.InstancedMesh(new T.SphereGeometry(0.0062, 8, 6), new T.MeshStandardMaterial({ color: 0xf2fbff, roughness: 0.1, transparent: true, opacity: 0.66 }), 150), o = new T.Object3D()
    drops.frustumCulled = false
    group.add(spring, drops)
    for (const [i, x, z, s] of [[0, -7.4, -1.5, 1.4], [1, 6.9, 3.6, 1.55], [2, -5.9, 7.2, 1.6], [3, 1.6, 9.6, 1.7]]) { tree(group, { sky, place }, i, x, z, s); yield 'tree' }
    // Round the edge somebody has planted, and has let it grow over the stone a little. Lilies in the lowest pool.
    { const q = random(17), low = [], tufts = [], pads = []
      for (let i = 0; i < 34; i++) { const a = 0.95 * PI * (q() * 2 - 1), w = 7.75 + q() * 0.9, x = w * sin(a), z = 1.2 + w * cos(a); if (z > -3.6) low.push([x, -0.05, z, 0.3 + q() * 0.38, q() * 7, new T.Color().setHSL(0.2 + q() * 0.14, 0.3, 0.7 + q() * 0.2)]) }
      for (let i = 0; i < 620; i++) { const a = 0.95 * PI * (q() * 2 - 1), w = 7.46 + q() ** 1.6 * 1.5, x = w * sin(a), z = 1.2 + w * cos(a); if (z > -3.8) tufts.push([x, -0.04, z, 1.7 + q() * 1.9, q() * 7, new T.Color().setHSL(0.19 + q() * 0.07, 0.42, 0.17 + q() * 0.1), 1 + q() * 0.8]) }
      group.add(planting('bush', sky, low), planting('grass', sky, tufts))
      const pad = new T.CircleGeometry(1, 26, 0.2, 5.9).rotateX(-PI / 2), leaves = new T.InstancedMesh(pad, new T.MeshStandardMaterial({ roughness: 0.55 }), 15), petals = new T.InstancedMesh(new T.SphereGeometry(1, 10, 6).scale(0.34, 0.16, 1).translate(0, 0.1, 0.8), new T.MeshStandardMaterial({ color: 0xfbeef2, roughness: 0.6 }), 36), o = new T.Object3D()
      for (let i = 0; i < 15; i++) { const a = 2.2 + i * 0.19 + q() * 0.3, w = 1.6 * (0.5 + 0.42 * q()); o.position.set(2.2 + w * sin(a - 1), 0.184 + i * 0.0006, -2 + w * cos(a - 1)), o.rotation.set(0, q() * 7, 0), o.scale.setScalar(0.1 + 0.09 * q()), o.updateMatrix(), leaves.setMatrixAt(i, o.matrix), leaves.setColorAt(i, new T.Color().setHSL(0.26 + q() * 0.05, 0.42, 0.2 + q() * 0.1)), i % 5 === 1 && pads.push(o.position.clone()) }
      pads.forEach((at, k) => { for (let i = 0; i < 12; i++) o.position.copy(at), o.rotation.set(i < 6 ? -0.5 : -1, (i * PI) / 3 + (i > 5 ? 0.5 : 0), 0, 'YXZ'), o.scale.setScalar(i < 6 ? 0.055 : 0.042), o.updateMatrix(), petals.setMatrixAt(k * 12 + i, o.matrix) })
      leaves.receiveShadow = petals.castShadow = true
      group.add(leaves, petals)
    }
    const made = { bird: bird(colour), boat: boat(), pear: pear(), first: handful() }, born = {}
    for (const m of Object.values(made)) (m.visible = false), group.add(m)
    const fish = square()
    group.add(fish)
    // And somebody's bird, one wing shorter, that likes to come round.
    const lone = bird()
    lone.scale.setScalar(1.5), group.add(lone)
    // A rail goes down on either side, and every step has a dark edge, so that one sees where the ground is before one is on it.
    const oak = new T.MeshStandardMaterial({ color: 0x8a5f3c, roughness: 0.6 }), nose = new T.MeshStandardMaterial({ color: 0x7d6a55, roughness: 0.9 }), foot = [[-4.95, 0], [-6.1, -0.13], [-7.3, -0.37]]
    for (const x of [-1.2, 0.9]) {
      for (const [z, y] of foot) add(new T.CylinderGeometry(0.028, 0.034, 0.92, 16), oak, x, y + 0.44, z)
      add(new T.TubeGeometry(new T.CatmullRomCurve3([[x, 0.86, -4.7], [x, 0.9, -4.95], [x, 0.77, -6.1], [x, 0.53, -7.3], [x, 0.42, -7.5]].map((p) => new T.Vector3(...p))), 40, 0.036, 12), oak, 0, 0, 0)
    }
    for (const [z, y] of [[-5.93, 0], [-6.48, -0.13], [-7.03, -0.26]]) add(new T.BoxGeometry(2.1, 0.012, 0.055), nose, -0.15, y + 0.004, z)
    // Three steps go down into the open water. Rings go out from whoever stands on the last one.
    const rings = [0, 1, 2].map(() => { const m = new T.Mesh(new T.RingGeometry(0.93, 1, 60).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: 0xfff3d8, transparent: true, opacity: 0, depthWrite: false })); m.position.set(-0.15, -0.325, -7.6); group.add(m); return m })
    for (const [i, x, z, s] of [[4, -8.4, 2.6, 1.7], [5, 8.3, -0.6, 1.6], [6, -3.2, 8.7, 1.5], [7, 5.8, 7.6, 1.6]]) { tree(group, { sky, place }, i, x, z, s); yield 'tree' }
    let sent = null, now = 0, stood = false
    return {
      inside: (x, z) => hypot(x, z - 1.2) < 6.4 && z > -5 || (abs(x + 0.15) < 0.85 && z <= -4.8 && z > -7.45),
      depth: (x, z) => -0.37 * smooth(-z, 5.7, 7.1),
      floor,
      answer: (k) => { if (k === 'feet') stood = true; if (k === 'water') sent = now; if (made[k]) (born[k] = now), (made[k].visible = true); if (k === 'pear') made.first.visible = true },
      update: (t) => {
        now = t
        if (stood) rings.forEach((m, i) => { const q = (t * (gentle ? 0.08 : 0.2) + i / 3) % 1; m.scale.setScalar(0.3 + 2.4 * q), (m.material.opacity = 0.55 * (1 - q) * min(1, q * 6)) })
        flow.time.value = gentle ? t * 0.2 : t
        flow.k.value = sent === null ? -1 : (t - sent) * 0.13
        waters.forEach((w, i) => { w.time.value = gentle ? 0 : t; w.warm.value += ((sent !== null && t - sent > 1.5 + i * 2 ? 1.7 : 0.1) - w.warm.value) * 0.03; w.glow.material.opacity = 0.75 * max(0, w.warm.value - 0.1) })
        jet.scale.set(1, 1 + (gentle ? 0 : 0.04 * sin(t * 7.3) + 0.03 * sin(t * 11.1)), 1)
        for (let i = 0; i < 150; i++) { const a = i * 2.4, w = 0.14 + 0.2 * ((i * 0.618) % 1), q = (t * 0.95 + i * 0.137) % 1; o.position.set(-2.9 + cos(a) * (0.04 + q * w), 0.96 + 0.05 * q - 0.36 * q * q, 2 + sin(a) * (0.04 + q * w)), o.scale.set(1, 1 + 1.8 * q, 1).multiplyScalar(0.6 + 0.7 * ((i * 0.37) % 1)), o.updateMatrix(), drops.setMatrixAt(i, o.matrix) }
        drops.instanceMatrix.needsUpdate = true
        { const a = (gentle ? 0.35 : 1) * t * 0.22; fish.position.set(-2.2 + 3 * sin(a), 1.25 + 0.12 * sin(t * 1.3), -7 - 0.8 * cos(a)), (fish.rotation.y = cos(a) > 0 ? 0 : PI), fish.userData.swim(gentle ? 0 : t); const b = (gentle ? 0.4 : 1) * t * 0.3; lone.position.set(-1.6 + 4.6 * cos(b), 2.5 + 0.3 * sin(t * 0.9), -8 + 2.4 * sin(b)), (lone.rotation.y = -b + PI), lone.userData.fly(gentle ? 0 : t)
          lone.visible = !made.bird.visible
          if (made.bird.visible) {
            // One's own hangs over the table first, where it was thought of, and then takes the round of the other.
            const s = t - born.bird, k = smooth(s, 6, 10), g = made.bird
            g.position.set(2.6, 1.42 + 0.05 * sin(t * 2.1), 2.3).lerp(lone.position, k), (g.position.y += 0.9 * sin(PI * k))
            g.rotation.set(0, lone.rotation.y * k + 0.7 * (1 - k), 0), g.scale.setScalar(smooth(s, 0, 1.2) * (0.62 + 0.88 * k)), g.userData.fly(gentle ? 0 : t)
          }
        }
        if (made.pear.visible) {
          // The first try rolls off the stone and away over the ground. The second stays.
          const s = t - born.pear, f = made.first, q = min(1, s / 1.1), on = max(0, s - 1.1)
          f.position.set(2.75 - 0.32 * q - 0.55 * on, max(0.06, 0.8 - 3.2 * on * on), 0.7 + 0.12 * q + 0.35 * on), f.scale.setScalar(1 - smooth(s, 3, 4.4)), (f.visible = s < 4.4)
          made.pear.position.set(2.75, 0.765, 0.7), made.pear.scale.setScalar(max(0.001, 1.5 * smooth(s, 4.6, 7))), (made.pear.rotation.y = 0.9)
        }
        if (made.boat.visible) { const s = t - born.boat, g = made.boat, k = smooth(s, 2, 34); g.position.set(2.2 + 0.7 * sin(s * 0.4) * (1 - k) + k * 1.4, s < 9 ? 0.2 : -0.36, s < 9 ? -2 + 0.6 * cos(s * 0.4) : -8 - (s - 9) * 0.32); g.scale.setScalar(smooth(s, 0, 1.4) * (s > 8 && s < 10 ? abs(s - 9) : 1)); g.rotation.set(0.04 * sin(t * 1.4), s < 9 ? s * 0.4 : 0.1, 0.06 * sin(t)) }
      },
    }
  },

  /** A causeway into the fog. Posts with lamps lead as far as anybody has gone; the lamp one carries does the rest. */
  *mist({ group, add, lamp, gentle, sun }) {
    const grey = stone(0x8d8f90, 3, 8), r = random(41), lamps = [], sheets = []
    const marsh = new T.CircleGeometry(19, 90).rotateX(-PI / 2), edge = marsh.attributes.position, mud = stone(0x7c8079, 12, 12), green = new T.Color(0x7f9a5c), dull = mud.color.clone()
    for (let i = 0; i < edge.count; i++) edge.setZ(i, max(-10.6, edge.getZ(i)))
    const floor = add(marsh, mud, 0, -0.02, 0)
    lamp(0.2, 2.4, -3.4, { colour: 0xffd9b0, power: 5, range: 7 })
    for (let i = 0; i < 24; i++) for (const row of [-0.62, 0.62]) add(new T.BoxGeometry(1.2, 0.06, 0.62), grey, row + 0.03 * (r() - 0.5), 0.005 + 0.012 * r(), 6.5 - i * 0.66).rotation.y = 0.03 * (r() - 0.5)
    yield 'causeway'
    const post = new T.MeshStandardMaterial({ color: 0x4a4f50, roughness: 0.7 })
    for (const [i, z] of [5, 1.8, -1.4].entries()) {
      add(new T.CylinderGeometry(0.045, 0.06, 1.7, 14), post, -1.55, 0.85, z)
      const l = lantern(1.6), on = pool(0xffb765, 4.4, 0.5)
      l.position.set(-1.55, 1.7, z), on.position.set(-1.1, 0.045, z)
      group.add(l, on)
      lamps.push([l, on, i])
    }
    // Bare reeds, and stones that somebody has set down to sit on.
    const reed = new T.InstancedMesh(reedOf(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: T.DoubleSide }), 420), o = new T.Object3D()
    for (let i = 0; i < 420; i++) { const s = r() < 0.5 ? -1 : 1; o.position.set(s * (2 + r() * 6.5), -0.02, 7 - r() * 19), o.rotation.set((r() - 0.5) * 0.3, r() * 6, (r() - 0.5) * 0.3), o.scale.set(1.1, 0.55 + r() * 1.05, 1.1), o.updateMatrix(), reed.setMatrixAt(i, o.matrix) }
    reed.castShadow = true
    group.add(reed)
    for (const [x, z] of [[1.02, -5.16], [-0.42, -6.62]]) { const s = add(new T.DodecahedronGeometry(0.42, 2).scale(1.1, 0.72, 0.9), grey, x, 0.17, z); s.rotation.y = x * 2 }
    yield 'reeds'
    // The fog: a grey all round, and sheets of it that drift. It thins from where the lamp is.
    const veil = new T.Mesh(new T.SphereGeometry(11, 40, 20), new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, fog: false, uniforms: { k: { value: 1 }, time: { value: 0 } }, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform float k,time;void main(){vec3 n=normalize(p);float h=clamp(n.y,0.,1.);float w=.5+.5*sin(n.x*5.+time*.05+sin(n.z*4.+time*.07)*2.);float open=smoothstep(1.,-.2,k);float hole=smoothstep(.2,1.,n.z*.5+.5+open);gl_FragColor=vec4(mix(vec3(.36,.39,.43),vec3(.52,.55,.6),h*.7+w*.18),clamp(k*1.25-h*.25*(1.-k)-hole*open*.6,0.,1.));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }))
    veil.renderOrder = -1
    group.add(veil)
    const puff = pool(0xffffff, 1).material.map
    for (let i = 0; i < 46; i++) {
      const s = new T.Sprite(new T.SpriteMaterial({ map: puff, color: 0x9da4ab, transparent: true, opacity: 0.3, depthWrite: false, fog: false })), size = 4 + r() * 5
      s.scale.set(size * 1.6, size * 0.7, 1)
      s.position.set((r() - 0.5) * 17, 0.5 + r() * 1.7, 3 - r() * 17)
      s.userData.from = [s.position.x, s.position.z, r() * 6, 0.24 + r() * 0.2]
      group.add(s)
      sheets.push(s)
    }
    let answered = 0, shown = 0
    const near = new T.Vector3(), dim = sun.intensity, grey0 = sun.color.clone(), gold = new T.Color(0xffd08a), high = sun.position.y
    return {
      inside: (x, z) => abs(x) < 1.15 && z > -7.2 && z < 6.4,
      floor,
      light: () => 1 + 0.45 * smooth(shown, 0.4, 1),
      answer: (k) => (answered = max(answered, k)),
      update: (t, eye) => {
        shown += (answered - shown) * 0.007
        veil.material.uniforms.k.value = 1 - shown * 0.92
        veil.position.set(eye.x, 0, eye.z)
        mud.color.lerpColors(dull, green, shown)
        { const k = smooth(shown, 0.4, 1); (sun.intensity = dim * (1 + 3 * k)), sun.color.lerpColors(grey0, gold, k), (sun.position.y = high * (1 + 0.8 * k)) }
        veil.material.uniforms.time.value = gentle ? 0 : t
        for (const s of sheets) {
          const [x, z, a, on] = s.userData.from
          s.position.x = x + (gentle ? 0 : 1.6 * sin(t * 0.06 + a))
          // None of it hangs right before the eyes.
          s.material.opacity = on * (1 - 0.93 * shown) * smooth(near.copy(s.position).distanceTo(eye), 2.2, 5.5)
        }
        lamps.forEach(([l, on, i]) => { const k = 0.8 + 0.2 * sin(t * 1.3 + i); l.userData.burn(k), (on.material.opacity = 0.5 * k) })
        const fog = group.parent?.fog
        if (fog) (fog.near = 3 + 57 * shown), (fog.far = 15 + 405 * shown)
      },
    }
  },

  /** A round hall at the blue hour. Two wide arches, and a whole morning in each. */
  *mornings({ group, add, block, lamp, gentle, colour = 0x6fa6bd, hour = 0, stepped, tipped }) {
    const wall = lime(0x7c86a4, 6, 2), pale = stone(0xaab0c2, 5, 5), r = random(63), R = 4.6, H = 4
    const floor = add(new T.CircleGeometry(R + 0.4, 72).rotateX(-PI / 2), pale, 0, 0, 0)
    // A round wall with two gaps; the arches stand in the gaps.
    const mid = [-0.62, 0.62], half = 0.36
    for (const [a, b] of [[mid[1] + half, PI - 0.19], [PI + 0.19, 2 * PI + mid[0] - half], [mid[0] + half, mid[1] - half]]) add(new T.CylinderGeometry(R, R, H, 60, 1, true, PI + a, b - a), Object.assign(wall.clone(), { side: T.DoubleSide }), 0, H / 2, 0)
    add(new T.CylinderGeometry(R + 0.25, R + 0.25, 0.3, 72), lime(0x55607e, 5, 5), 0, H + 0.15, 0)
    for (const [a, what] of [[PI - 0.62, 'water'], [PI + 0.62, 'lamps']]) { const it = hanging(what, '#4b5878', '#c4cbe0', 1.7, 2.2); it.position.set(-(R - 0.16) * sin(a), 1.95, -(R - 0.16) * cos(a)), (it.rotation.y = a), group.add(it) }
    const worlds = [], halves = []
    for (const [i, a] of mid.entries()) {
      const g = new T.Group()
      halves.push(g)
      g.rotation.y = -a
      group.add(g)
      const arch = arches(3.5, H, 0.3, [[0, 2.7, 3.3]], wall)
      arch.position.z = -R * cos(half) + 0.02
      arch.castShadow = arch.receiveShadow = true
      g.add(arch)
      const put = (geo, m, x, y, z, turn) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z), turn && o.rotation.set(...turn), (o.castShadow = o.receiveShadow = true), g.add(o); return o }
      // The sky of that morning, painted on the inside of a shell behind the arch, and its sun.
      const sky = put(new T.CylinderGeometry(9, 9, 16, 48, 1, true, PI - 1.15, 2.3), morning(i, i ? 1 : -1, hour), 0, 4, 0)
      sky.castShadow = sky.receiveShadow = false
      // It goes on underfoot: water, or the haze over the streets, from the edge of the ground to the far side.
      put(new T.RingGeometry(R + 0.35, 9.02, 48, 1, -PI / 2 - 1.15, 2.3).rotateX(PI / 2).translate(0, -3.997, 0), sky.material, 0, 4, 0).castShadow = false
      // A few steps of ground to stand on, with the things of that place.
      if (i) {
        put(new T.BoxGeometry(6.4, 0.2, 2.6), stone(0xc7a184, 3, 2), 0, -0.09, -R - 1.1)
        put(new T.BoxGeometry(6.4, 0.55, 0.22), lime(0xf2dcc0), 0, 0.27, -R - 2.35)
        const brick = lime(0xc27d5c)
        // The roof two along, with a parapet of its own, for whoever waves from there.
        put(new T.BoxGeometry(3, 0.3, 1.7), stone(0xb98f74, 2, 1), -0.9, -0.14, -8.1), put(new T.BoxGeometry(3, 0.34, 0.16), lime(0xe9cfae), -0.9, 0.17, -8.9)
        put(new T.BoxGeometry(0.6, 1.5, 0.5), brick, -1.15, 0.7, -R - 2.0)
        for (const q of [-0.15, 0.15]) put(new T.CylinderGeometry(0.09, 0.11, 0.35, 16), lime(0xa5583c), -1.15 + q, 1.6, -R - 2.0)
        put(new T.CylinderGeometry(0.012, 0.012, 3.4, 8).rotateZ(PI / 2), oak(), 0.6, 2.05, -R - 1.75)
        for (const [x, w, c] of [[0.2, 0.5, 0xf6f1e4], [0.85, 0.42, colour], [1.35, 0.3, 0xe9b8a0], [1.75, 0.34, colour]].slice(0, 3 + (hour % 2))) { const v = veil(w, 0.7, c); v.position.set(x, 1.7, -R - 1.75), g.add(v), worlds.push((t) => v.userData.stir(t + x, gentle)) }
      } else {
        const lit = (m, k = 0.4) => ((m.emissive = new T.Color(0xffffff)), (m.emissiveMap = m.map), (m.emissiveIntensity = k), m), deck = [0xc2a684, 0xb3967a, 0xccb492, 0xa98d70].map((c) => lit(oak(c, 0.25, 3)))
        // The grain of this wood runs along v, and has to run along each board.
        const along = (g) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i), u.getX(i)); return g }
        for (let q = 0; q < 12; q++) put(along(new T.BoxGeometry(6.4 + 0.12 * sin(q * 5), 0.06, 0.205)), deck[(q * 3) % 4], 0.05 * sin(q * 3), -0.02 + 0.004 * sin(q * 7), -R + 0.1 - q * 0.217)
        put(along(new T.BoxGeometry(6.3, 0.16, 0.12)), deck[1], 0, -0.12, -R - 2.36)
        for (const x of [-1.6, 1.5]) put(new T.CylinderGeometry(0.09, 0.1, 1.5, 14), oak(0x7e6a54), x, 0.4, -R - 2.2)
        // Strake over strake, each lapping the next, ribs and two seats inside, and a rope to the post.
        const hull = new T.Group(), form = (v, t) => { const wide = 0.62 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.6)), 0.75), rise = 0.2 * t * t; return [wide * Math.pow(v, 0.55), -0.42 + 0.46 * v + rise * (0.4 + v), t * 1.5] }
        const skin = (v0, v1, out, m) => { const at = [], ix = []; for (const s of [-1, 1]) { const from = at.length / 3; for (let i = 0; i <= 40; i++) for (const [v, o] of [[v0, 0], [v1, out]]) { const [x, y, z] = form(v, i / 20 - 1); at.push(s * (x + o), y, z) } for (let i = 0; i < 40; i++) { const k = from + i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(at, 3)), g.setAttribute('uv', new T.Float32BufferAttribute(at.flatMap((_, i) => (i % 3 ? [] : [at[i + 1], at[i + 2] * 0.7])), 2)), g.setIndex(ix), g.computeVertexNormals(); const o = new T.Mesh(g, m); (o.castShadow = o.receiveShadow = true), hull.add(o) }
        const paint = new T.Color(colour), tone = (k) => { const c = paint.clone().lerp(new T.Color(0xffffff), k); return Object.assign(surface('oak', { u: 1, v: 1, tint: c.getHex(), plain: true, rough: 0.8, normal: 0.6 }), { side: T.DoubleSide, emissive: c, emissiveIntensity: 0.3 }) }
        for (let q = 0; q < 6; q++) skin(q / 6 + 0.001, (q + 1) / 6, 0.016, tone(q === 5 ? 0.75 : 0.12 + 0.05 * (q % 2)))
        const inner = lit(oak(0xc9a777, 0.3, 1), 0.36)
        skin(0, 1, -0.006, Object.assign(inner.clone(), { side: T.DoubleSide })) // the planking seen from within, and no light between the strakes
        for (const s of [-1, 1]) hull.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({ length: 21 }, (_, i) => { const [x, y, z] = form(1, i / 10 - 1); return new T.Vector3(s * (x + 0.01), y + 0.012, z) })), 50, 0.021, 8), inner))
        for (const z of [-0.55, 0.45]) { const b = new T.Mesh(new T.BoxGeometry(1.06, 0.035, 0.24), inner); b.position.set(0, -0.12, z), hull.add(b) }
        for (const z of [-1, -0.7, -0.35, 0, 0.35, 0.7, 1]) hull.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([-1, -0.8, -0.45, -0.1, 0.1, 0.45, 0.8, 1].map((s) => { const v = Math.pow(Math.abs(s), 1.6), [x, y] = form(v, z / 1.5); return new T.Vector3(Math.sign(s) * x * 0.97, y + 0.012, z) })), 24, 0.013, 6), inner))
        for (const x of [-0.24, -0.08, 0.08, 0.24]) { const b = new T.Mesh(new T.BoxGeometry(0.15, 0.02, x * x > 0.03 ? 1.5 : 2), inner); b.position.set(x, -0.29, 0), hull.add(b) }
        const oar = new T.Group(); oar.add(new T.Mesh(new T.CylinderGeometry(0.02, 0.022, 1.9, 12).rotateX(PI / 2), inner)); const blade = new T.Mesh(new T.BoxGeometry(0.12, 0.014, 0.44), inner); blade.position.z = 1.05, oar.add(blade), oar.position.set(0.2, 0.0, 0.05), (oar.rotation.y = 0.1), hull.add(oar)
        hull.position.set(0.9, 0.36, -R - 3.35), hull.rotation.set(0, 1.32, 0.05), g.add(hull)
        g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([[1.5, 0.95, -R - 2.2], [1.75, 0.45, -R - 2.5], [2.1, 0.3, -R - 2.8], [2.3, 0.42, -R - 3.0]].map((p) => new T.Vector3(...p))), 24, 0.014, 7), lit(oak(0xd8c298), 0.3)))
        worlds.push((t) => gentle || ((hull.position.y = 0.36 + 0.03 * sin(t * 0.9)), (hull.rotation.z = 0.05 + 0.03 * sin(t * 0.7))))
        for (let q = 0; q < 3; q++) put(new T.TorusGeometry(0.2 - q * 0.02, 0.022, 8, 30).rotateX(PI / 2), oak(0xcdb48a), -1.05, 0.04 + q * 0.04, -R - 0.9)
      }
      // Beside whoever stands there, something they will know again.
      const by = 0.62
      put(new T.CylinderGeometry(0.2, 0.23, 0.9, 32), i ? lime(0xe6c9a4, 1, 1) : oak(0x94785a, 1, 1), by, 0.45, -6.5)
      const l = lamp(-sin(-a) * (R - 0.9), 2.0, -cos(a) * (R - 0.9), { colour: i ? 0xffc794 : 0xffe2b0, power: 8, range: 7 }), base = l.intensity, on = pool(i ? 0xffc794 : 0xffe2b0, 5, 0.4)
      on.position.set(0, 0.02, -R + 0.9)
      g.add(on)
      worlds.push((t, shown) => { sky.material.uniforms.time.value = gentle ? 0 : t; sky.material.uniforms.k.value = 0.72 + 0.22 * shown[i]; l.intensity = base * (0.7 + 1.1 * shown[i]); on.material.opacity = 0.34 + 0.4 * shown[i] })
      yield 'morning'
    }
    // Somebody has come in here from the lake with wet feet, and gone to look at the sea. And the light that was tipped out
    // over the lavender has run as far as this floor.
    if (stepped) for (let i = 0; i < 12; i++) { const q = i / 11, s = i % 2 ? 1 : -1, a = 0.66; group.add(printed(footOf(), 0.4, [0.2 - 2.75 * q + s * 0.1 * cos(a), 0.012, 0.75 - 3.95 * q - s * 0.1 * sin(a)], a - 0.08 * s, s > 0, 0x10162c, 0.85 - 0.2 * q)) }
    const streaks = tipped ? [[0, 0.5, 0.8], [1, 1.5, 0.42]].map(([i, wide, on]) => { const m = pool(0xffc069, 1, on); m.scale.set(wide, 1, 6.4), m.position.set(1.15, 0.02 + i * 0.004, -1.15), (m.rotation.y = -0.62), group.add(m); return [m, on] }) : []
    // A bench between the two, from which both can be seen.
    add(new T.BoxGeometry(1.7, 0.4, 0.5), stone(0xc9cddb, 1, 1), 0, 0.2, 1.55)
    block(-0.95, 1.2, 0.95, 1.9)
    // The way out, at the back.
    for (const s of [-1, 1]) add(shaft(0.11, 2.5), lime(0xd8dcea, 1, 1), s * 0.75, 0, R - 0.25)
    const want = [0, 0], shown = [0, 0]
    return {
      inside: (x, z) => hypot(x, z) < R - 0.45 || (abs(x) < 0.65 && z > 0 && z < R + 0.8) || mid.some((a) => abs(x * cos(a) + z * sin(a)) < 1.05 && x * sin(a) - z * cos(a) > 3 && hypot(x, z) < R + 1.5),
      floor,
      answer: (k) => { if (k === 'sea') want[0] = 1; if (k === 'roofs') want[1] = 1 },
      // Whoever stands in one of them sees only that one: nothing of the other looks in round the edge.
      update: (t, eye) => { for (const i of [0, 1]) shown[i] += (want[i] - shown[i]) * 0.02; worlds.forEach((f) => f(t, shown)); streaks.forEach(([m, on], i) => (m.material.opacity = on * (gentle ? 1 : 0.9 + 0.1 * sin(t * 0.8 + i)))); const deep = eye && hypot(eye.x, eye.z) > R - 1 && eye.z < 0; halves.forEach((g, i) => (g.visible = !deep || (eye.x > 0) === (i === 1))) },
    }
  },

  /** An arch above the water, where one stands before setting out. A boat is tied up below. */
  *gate({ group, add, block, lamp, sky, gentle, place, path, bird: known, before, sign, pear: kept, spring, hushed, laid, visited }) {
    const pale = stone(0xe3d6c0, 7, 5), white = lime(0xf7efe2, 3, 2)
    const floor = terrace(add, 6, [0, 0, 0.6], { tint: 0xe3d6c0, seed: 14 })
    add(new T.CylinderGeometry(5.98, 6, 0.26, 72, 1, true), pale, 0, -0.15, 0.6)
    const arch = arches(9, 3.9, 0.55, [[0, 2.6, 3.2], [-3.1, 1.3, 2.1], [3.1, 1.3, 2.1]], white)
    arch.position.set(0, 0, -2.7)
    arch.castShadow = arch.receiveShadow = true
    group.add(arch)
    for (const x of [-3.1, 3.1]) add(new T.BoxGeometry(1.4, 0.8, 0.5), white, x, 0.4, -2.7)
    add(new T.BoxGeometry(9.3, 0.14, 0.8), stone(0xeadfc9, 6, 0.4), 0, 3.95, -2.7)
    block(-5, -3.1, -1.25, -2.3), block(1.25, -3.1, 5, -2.3)
    for (let i = 0; i < 5; i++) add(new T.BoxGeometry(3 + i * 0.5, 0.18, 0.5), pale, 0, -0.1 - i * 0.13, -3.4 - i * 0.48)
    yield 'arch'
    lamp(0.2, 2.8, 2.9, { colour: 0xffe0bd, power: 9, range: 9 }) // what the pale ground gives back to the faces
    // A round table with room for three things on it.
    add(new T.CylinderGeometry(0.62, 0.6, 0.07, 56), stone(0xf2e8d6, 1, 1), 0, 0.765, 0.2)
    add(shaft(0.13, 0.74), white, 0, 0, 0.2)
    block(-0.55, -0.35, 0.55, 0.75)
    add(new T.BoxGeometry(1.7, 0.42, 0.46), pale, -1.9, 0.21, 3).rotation.y = 0.35
    block(-2.7, 2.6, -1.1, 3.4)
    const climb = new T.InstancedMesh(new T.CircleGeometry(0.06, 6), new T.MeshStandardMaterial({ color: 0x6f9152, roughness: 0.8, side: T.DoubleSide }), 3400), o = new T.Object3D(), r = random(12), bloom = new T.InstancedMesh(new T.SphereGeometry(0.035, 8, 6), new T.MeshStandardMaterial({ color: 0xf6d9e2, roughness: 0.7 }), 260)
    for (let i = 0; i < 3660; i++) {
      const u = r(), side = i % 2 ? 1 : -1, strand = Math.floor(r() * 9), long = [1.1, 2.3, 0.7, 1.6, 2.7, 0.9, 1.9, 0.6, 1.3][strand], x = side * (1.75 + strand * 0.31 + 0.13 * (r() - 0.5) * (1.6 - u) + 0.07 * sin(u * 9 + strand)), y = i % 5 ? 4 - u * long : 4.04 + 0.05 * r(), z = -2.4 + 0.07 * r() - (i % 5 ? 0 : 0.5 * r())
      o.position.set(x, y, z), o.rotation.set(r() * 6, r() * 6, r() * 6), o.scale.setScalar(0.7 + r() * 0.8), o.updateMatrix()
      i < 3400 ? climb.setMatrixAt(i, o.matrix) : bloom.setMatrixAt(i - 3400, o.matrix)
    }
    climb.castShadow = true
    group.add(climb, bloom)
    yield 'leaves'
    // What one gave away earlier has found its way here: water from the lowest pool, still warm and giving light; the bowl
    // that rang, beside whoever sat in the quiet round it; and on the table the place one laid, eaten from twice.
    const warm = []
    if (spring) {
      add(new T.LatheGeometry([[0, 0], [0.24, 0], [0.2, 0.08], [0.13, 0.2], [0.14, 0.42], [0.36, 0.56], [0.44, 0.68], [0.46, 0.7], [0.42, 0.7], [0.34, 0.62], [0, 0.6]].map(([a, b]) => new T.Vector2(a, b)), 56), stone(0xf0e6d2, 1, 1), -1.95, 0, -1.72)
      const w = still(0.42, { deep: 0xd98a3c, low: 0xffdca4, high: 0xffc27a }), g = shine(0xffa348, 1.9, 0.75)
      w.warm.value = 1.6, w.mesh.position.set(-1.95, 0.665, -1.72), g.position.set(-1.95, 0.85, -1.72), (g.material.blending = T.NormalBlending), group.add(w.mesh, g), warm.push([w, g])
      block(-2.35, -2.2, -1.55, -1.3)
    }
    if (hushed) {
      add(new T.CylinderGeometry(0.2, 0.24, 0.46, 32), pale, -2.4, 0.23, -0.6)
      const it = keepsake('bowl')
      it.position.set(-2.4, 0.47, -0.6), it.scale.setScalar(1.5), group.add(it), block(-2.65, -0.85, -2.15, -0.35)
    }
    if (laid) { const it = keepsake('dish'); it.position.set(0.36, 0.8, -0.08), group.add(it); const r2 = random(5), crumb = new T.InstancedMesh(new T.DodecahedronGeometry(0.006), new T.MeshStandardMaterial({ color: 0xb98046, roughness: 1 }), 22), q = new T.Object3D(); for (let i = 0; i < 22; i++) { const a = r2() * 7, d = 0.02 + 0.14 * r2(); q.position.set(0.36 + d * cos(a), 0.815, -0.08 + d * sin(a)), q.scale.setScalar(0.6 + r2()), q.updateMatrix(), crumb.setMatrixAt(i, q.matrix) } group.add(crumb) }
    if (visited) {
      // That house has an island of its own, with a beach round it.
      const isle = (m, a, b, c, y, seed) => { const g = new T.SphereGeometry(1, 64, 24), p = g.attributes.position, r = random(seed), f = [r() * 7, r() * 7]; for (let i = 0; i < p.count; i++) { const t = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.12 * sin(3 * t + f[0]) + 0.07 * sin(7 * t + f[1]); p.setXYZ(i, p.getX(i) * a * k, p.getY(i) * b, p.getZ(i) * c * k) } g.computeVertexNormals(); const o = new T.Mesh(g, m); o.position.set(-12.5, y, -27.3), group.add(o) }
      isle(stone(0xd9c7a2, 6, 3), 4.6, 0.5, 3.1, -0.62, 5), isle(new T.MeshStandardMaterial({ color: 0x6f8a48, roughness: 1 }), 3.9, 0.72, 2.5, -0.58, 6)
      for (const [x, z, k] of [[-15.1, -27.4, 1], [-10, -28.2, 0.8], [-9.6, -26.9, 0.5], [-14.4, -26.1, 0.45]]) for (let i = 0; i < 4; i++) { const b = new T.Mesh(new T.IcosahedronGeometry(0.62 * k, 2), new T.MeshStandardMaterial({ color: [0x4f6f38, 0x5d7f40][i % 2], roughness: 1 })); b.position.set(x + 0.34 * k * cos(i * 2.1), 0.3 * k + 0.32 * k * (i === 3 ? 2.2 : 1), z + 0.3 * k * sin(i * 2.1)), group.add(b) }
      group.add(farWindow(-12.5, 1.5, -27, 1.5))
    }
    const hull = new T.Group(), wood = Object.assign(oak(0xa97f56, 2, 1), { side: T.DoubleSide }), shell = new T.Mesh(new T.SphereGeometry(0.7, 34, 16, 0, 7, PI / 2, PI / 2).scale(0.62, 0.62, 2.1), wood)
    hull.add(shell)
    for (const z of [-0.5, 0.45]) { const b = new T.Mesh(new T.BoxGeometry(0.8, 0.05, 0.24), wood); b.position.set(0, -0.06, z), hull.add(b) }
    const boards = new T.Mesh(new T.CircleGeometry(0.413, 68).rotateX(-PI / 2).scale(1, 1, 3.39), wood) // a dry floor to it, as far as the bows
    boards.position.y = -0.125, hull.add(boards)
    const l = lantern(1.4)
    l.position.set(0, -0.02, -1.3), hull.add(l)
    const rest = new T.Vector3(0.7, 0.06, -8.7), berth = 0.95
    hull.position.copy(rest), hull.scale.setScalar(2.1), (hull.rotation.y = 0.95)
    l.userData.burn(0)
    const lit0 = shine(0xffa646, 2.4, 0), wake = pool(0xffb765, 6, 0)
    lit0.position.set(0.7 - 2.1 * 1.3 * sin(0.95), 0.4, -8.7 - 2.1 * 1.3 * cos(0.95)), wake.position.set(0.2, -0.32, -9)
    lit0.material.blending = T.NormalBlending // by daylight a glow has to be seen against bright water
    group.add(hull, lit0, wake)
    let sent = sign ? 1 : 0, gone = sent // whoever comes back finds the lantern lit, and what they laid there
    // Someone's small light, set on the water one evening. It has got a long way ahead of the others.
    if (before) for (const [x, z, k] of [[-1.4, -30, 1.5], [-3.6, -17, 0.5], [2.8, -15, 0.45], [4.6, -19, 0.45]]) { const s = shine(0xffc98a, 1.5 * k, 0.95); s.position.set(x, -0.1, z), group.add(s) }
    for (const [i, x, z, s] of [[0, -6.6, 0.6, 1.5], [1, 6.8, 1.4, 1.5], [2, 3.4, 7.4, 1.7]]) { tree(group, { sky, place }, i, x, z, s); yield 'tree' }
    const rays = shine(0xffd9a8, 9, 0)
    rays.position.set(0.4, 1.6, -9)
    group.add(rays)
    // What one sees on looking through: a window, very early, with a lamp behind it and somebody small awake.
    const pane = new T.Group(), lit = [], dark = new T.MeshBasicMaterial({ color: 0x5b3a22, transparent: true, opacity: 0, fog: false })
    for (const [a, b] of [[-0.31, 0.36], [0.31, 0.36], [-0.31, -0.36], [0.31, -0.36]]) { const m = new T.Mesh(new T.PlaneGeometry(0.56, 0.66), new T.MeshBasicMaterial({ color: new T.Color(1.9, 1.35, 0.75), transparent: true, opacity: 0, fog: false })); m.position.set(a, b, 0), pane.add(m), lit.push(m.material) }
    dark.map = small(), dark.color.set(0xffffff), (dark.depthWrite = false)
    const child = new T.Mesh(new T.PlaneGeometry(1.24, 1.44), dark), sill = new T.Mesh(new T.BoxGeometry(1.5, 0.07, 0.12), new T.MeshBasicMaterial({ color: 0xb98a5c, transparent: true, opacity: 0, fog: false })), halo = shine(0xffc98a, 5, 0)
    lit.push(sill.material), child.position.z = 0.02, (child.renderOrder = 3), lit.forEach((m) => (m.depthWrite = false)), sill.position.set(0, -0.74, 0.05), pane.add(child, sill, halo), pane.position.set(0.5, 2.6, -23)
    group.add(pane)
    // What one lit on the winding path burns on, down on the grass, one light at each bend.
    if (path) for (let i = 0; i < 40; i++) { const q = (i / 40) * 11, w = 0.5 + q * 0.27, c = new T.Mesh(new T.SphereGeometry(0.045, 10, 8), glowing(3, 1.8, 0.8)), s = shine(0xffb765, 0.6, 0.55); c.position.set(-8.6 + w * cos(q), 0.12, -0.5 + w * sin(q)), s.position.copy(c.position), group.add(c, s) }
    const flown = known ? bird(known) : null
    if (flown) flown.scale.setScalar(1.3), group.add(flown)
    if (kept) { const it = pear(); it.position.set(-0.12, 0.8, 0.52), it.scale.setScalar(1.4), group.add(it) }
    let answered = 0, shown = 0, away = -1, out = 0, now = 0
    const bow = [lit0, wake].map((m) => [m, m.position.clone()]), seat = new T.Vector3()
    const along = (v) => v.sub(rest).applyAxisAngle(new T.Vector3(0, 1, 0), hull.rotation.y - berth).add(hull.position)
    return {
      // Whoever sits in the boat goes a little way out with it, toward the light. Standing up brings both back.
      board: (on = true) => ((away = on ? now : -1), (out = on && gentle ? 1 : 0), hull.position.copy(rest), (hull.rotation.y = berth), berth),
      afloat: () => ({ at: along(seat.set(rest.x + 0.9 * sin(berth), 0.98, rest.z + 0.9 * cos(berth))), turn: hull.rotation.y }),
      along,
      inside: (x, z) => (hypot(x, z - 0.6) < 5.4 && z > -2.2) || (abs(x) < 1.05 && z > -3.3 && z < 0),
      floor,
      answer: (k) => (k === 'boat' ? (sent = 1) : (answered = max(answered, k))),
      update: (t) => { now = t; warm.forEach(([w, g]) => { w.time.value = gentle ? 0 : t, (g.material.opacity = 0.62 + (gentle ? 0 : 0.1 * sin(t * 1.1))) }); if (away >= 0 && !gentle) out = smooth(t - away, 2, 22); hull.rotation.y = berth * (1 - smooth(out, 0, 0.6)) + 0.03 * out, (hull.position.x = rest.x - 0.35 * out), (hull.position.z = rest.z - 5.2 * out), bow.forEach(([m, v]) => along(m.position.copy(v))); gone += (sent - gone) * 0.012, l.userData.burn(gone * (0.94 + 0.06 * sin(t * 2.3))), (lit0.material.opacity = 0.8 * gone), (wake.material.opacity = 0.7 * gone); if (flown) { const a = (gentle ? 0.4 : 1) * t * 0.42; flown.position.set(0.1 + 2.9 * sin(a), 2.9 + 0.35 * sin(a * 1.7), -2.6 + 2.3 * cos(a)), (flown.rotation.y = a + PI / 2 + PI), flown.userData.fly(gentle ? 0 : t) } shown += (answered - shown) * 0.01; rays.material.opacity = 0.42 * shown; { const k = smooth(shown, 0.4, 0.95); lit.forEach((m) => (m.opacity = k)), (dark.opacity = k), (halo.material.opacity = 0.55 * k), pane.scale.setScalar(2.2 + 0.8 * k) } hull.position.y = 0.06 + (gentle ? 0 : 0.01 * sin(t * 0.8)); hull.rotation.z = gentle ? 0 : 0.008 * sin(t * 0.6) },
    }
  },

  /** One path, no forks, that comes to its own middle. */
  *coil({ group, add, block, sun, gentle, sky, place, visited }) {
    if (visited) group.add(farWindow(-3.4, 1.9, -19, 1.5))
    const R = 6.8, inner = 1.15, turns = 1.75, all = turns * 2 * PI, start = PI / 2 // from the south, going round
    const rad = (q) => R + (inner - R) * (q / all), spot = (q) => [rad(q) * cos(start + q), rad(q) * sin(start + q)]
    const r = random(87), slabs = [], o = new T.Object3D()
    for (let q = 0; q < all; q += 0.5 / rad(q)) for (const s of [-0.3, 0.3]) { const w = rad(q) + s; slabs.push([w * cos(start + q), w * sin(start + q), -(start + q), 0.9 + 0.2 * r()]) }
    const path = new T.InstancedMesh(new T.BoxGeometry(0.56, 0.05, 0.46), stone(0xd9ccb2, 0.6, 0.6), slabs.length)
    slabs.forEach(([x, z, turn, k], i) => { o.position.set(x, 0.006 + 0.01 * r(), z), o.rotation.set(0, turn, 0), o.scale.set(k, 1, 0.95), o.updateMatrix(), path.setMatrixAt(i, o.matrix) })
    path.receiveShadow = true
    group.add(path)
    yield 'path'
    // Lavender between the turns, knee high: one can see where one is going, and cannot take the short way.
    const n = 11000, stalk = new T.InstancedMesh(new T.ConeGeometry(0.007, 0.42, 3).translate(0, 0.21, 0), new T.MeshStandardMaterial({ color: 0x7f9470, roughness: 1 }), n), head = new T.InstancedMesh(new T.SphereGeometry(0.0125, 5, 4).scale(1, 3.6, 1), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), n)
    for (let i = 0; i < n; i++) {
      const q = Math.sqrt(r()) * all, back = all - q, w = rad(back) + ((R - inner) / turns) * 0.5 + (r() - 0.5) * 0.5, a = start + back
      o.position.set(w * cos(a), 0, w * sin(a)), o.rotation.set((r() - 0.5) * 0.5, r() * 6, (r() - 0.5) * 0.5), o.scale.setScalar(0.75 + r() * 0.6), o.updateMatrix()
      stalk.setMatrixAt(i, o.matrix)
      const up = new T.Vector3(0, 0.44, 0).applyMatrix4(o.matrix)
      o.position.copy(up), o.updateMatrix(), head.setMatrixAt(i, o.matrix), head.setColorAt(i, new T.Color(0x9b8cc9).offsetHSL((r() - 0.5) * 0.05, 0, (r() - 0.5) * 0.14))
    }
    stalk.castShadow = head.castShadow = true
    group.add(stalk, head)
    yield 'lavender'
    // One small light at every bend, for each who came this way before.
    const lights = []
    for (let i = 0; i < 26; i++) {
      const q = all - (i / 26) * all, a = start + q, w = rad(q) + 0.78, c = new T.Mesh(new T.CylinderGeometry(0.05, 0.036, 0.075, 18), new T.MeshStandardMaterial({ color: 0xf0d9b8, emissive: 0xff9a4a, emissiveIntensity: 0, roughness: 0.6 })), s = shine(0xffb765, 0.8, 0), on = pool(0xffb765, 1.7, 0)
      c.position.set(w * cos(a), 0.04, w * sin(a)), s.position.set(w * cos(a), 0.12, w * sin(a)), on.position.set(w * cos(a), 0.05, w * sin(a))
      group.add(c, s, on)
      lights.push([c, s, on, i])
    }
    // The middle: a level stone to sit on, and a shallow dish.
    add(new T.CylinderGeometry(1.0, 1.05, 0.1, 56), stone(0xe9dec8, 1.4, 1.4), 0, 0.03, 0)
    add(new T.CylinderGeometry(0.36, 0.4, 0.4, 40), stone(0xf0e6d2, 1, 1), 0, 0.26, 0.42)
    add(new T.LatheGeometry([[0, 0.05], [0.16, 0.055], [0.24, 0.1], [0.27, 0.15], [0.285, 0.15], [0.26, 0.08], [0.17, 0.02], [0.12, 0], [0, 0]].map(([a, b]) => new T.Vector2(a, b)), 56), stone(0xd6c6a8, 1, 1), 0, 0.36, -0.42)
    add(new T.CylinderGeometry(0.1, 0.13, 0.3, 24), stone(0xe9dec8, 1, 1), 0, 0.2, -0.42)
    const flame = shine(0xffb765, 1.1, 0), core = new T.Mesh(new T.SphereGeometry(0.02, 14, 10).scale(1, 2, 1), glowing(3.4, 2.1, 0.9))
    flame.position.set(0, 0.52, -0.42), core.position.set(0, 0.47, -0.42), (core.visible = false)
    group.add(flame, core)
    for (const [i, x, z, s] of [[0, -10, -1, 1.7], [1, 10.2, 1.5, 1.8], [2, -7.5, 9, 1.9], [3, 8, 9.6, 1.7]]) { tree(group, { sky, place }, i, x, z, s); yield 'tree' }
    // Two tall stones at the edge, and a gap for the first light of the day.
    const tall = stone(0xcdbfa6, 1.2, 1.6)
    for (const s of [-1, 1]) {
      const m = new T.BoxGeometry(1.05, 3.1, 0.5, 5, 12, 3), p = m.attributes.position
      for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 3.1 + 0.5; p.setX(i, p.getX(i) * (1 - 0.22 * y) + s * 0.1 * y * (1 - y) + 0.02 * sin(i * 7.1 + y * 9)), p.setZ(i, p.getZ(i) * (1 - 0.3 * y) + 0.02 * sin(i * 3.7)) }
      m.computeVertexNormals()
      const it = add(m, tall, s * 0.62, 1.5, -8.6)
      it.castShadow = it.receiveShadow = true
    }
    const ray = new T.Mesh(new T.PlaneGeometry(1, 8, 1, 1).rotateX(-PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 q;uniform float k;void main(){float d=1.-q.y,w=.16+.2*d,a=smoothstep(w,w*.35,abs(q.x-.5))*step(1.-q.y,k*1.02)*smoothstep(k*1.02+.001,k*1.02-.12,1.-q.y);gl_FragColor=vec4(vec3(1.,.68,.34)*a*(.75-.3*d)*min(1.,k*3.),1.);}' })), dawn = shine(0xffc27a, 3.4, 0), rise = shine(0xfff0d0, 1.1, 0)
    ray.position.set(0, 0.5, -4.5), (ray.renderOrder = 6)
    group.add(ray, dawn, rise)
    // What lies in a pair of hands held out to it, and then runs on over the lavender.
    const lap = shine(0xffd08a, 0.7, 0), run = pool(0xffc27a, 2.6, 0)
    group.add(lap, run)
    let lit = 0, sat = 0, glow = 0, shown = 0, held = -1, was = 0
    const from = sun.position.clone(), low = sun.intensity
    return {
      inside: (x, z) => {
        const d = hypot(x, z)
        if (d < 1.15) return true
        if (d > R - 0.7 && z > R - 0.9 && abs(x) < 0.7 && z < R + 1.4) return true
        const a = ((atan2(z, x) - start) % (2 * PI) + 2 * PI) % (2 * PI)
        for (let q = a; q <= all + 0.2; q += 2 * PI) if (abs(d - rad(min(q, all))) < 0.62) return true
        return false
      },
      ground: true,
      light: () => 0.5 + 0.55 * shown,
      // A hand lights the dish, and the lights go round the path. The morning is not lit by anybody: it comes while one sits.
      answer: (k) => (k === 1 ? (lit = 1) : k === 'tipped' ? (held = 0) : (sat = 1)),
      update: (t) => {
        glow += (lit - glow) * 0.009
        shown += (sat - shown) * 0.0035
        core.visible = lit > 0
        flame.material.opacity = 0.8 * min(1, glow * 8) * (0.94 + 0.06 * sin(t * 3))
        lights.forEach(([c, s, on, i]) => { const k = smooth(glow, 0.05 + i * 0.022, 0.12 + i * 0.022) * (0.9 + 0.1 * sin(t * 1.4 + i)); c.material.emissiveIntensity = k * 1.4, (s.material.opacity = 0.6 * k), (on.material.opacity = 0.34 * k) })
        // At its hour the sun stands in the gap, and its light comes in along the ground to the middle.
        const k = smooth(shown, 0.12, 0.85)
        ray.material.uniforms.k.value = k
        dawn.position.set(0, 0.7 + 1.0 * k, -12), rise.position.set(0, 0.7 + 1.0 * k, -11.8), (dawn.material.opacity = 0.75 * k), (rise.material.opacity = k)
        if (held >= 0) {
          held += min(0.1, t - was)
          const go = smooth(held, 3.5, 13)
          lap.position.set(-6.4 * go, 1.02 - 0.3 * go, -1.3 - 6.2 * go), (lap.material.opacity = smooth(held, 0, 1.6)), lap.scale.setScalar(0.5 + 0.3 * smooth(held, 0, 3) + 5.5 * go)
          run.position.set(-6.4 * go, 0.5, -1.3 - 6.2 * go), run.scale.setScalar(1 + 3.5 * go), (run.material.opacity = 0.85 * smooth(go, 0, 0.1))
        }
        was = t
        // It gets light while one sits there.
        sun.intensity = low * (0.3 + 1.2 * shown)
        sun.position.set(from.x, from.y * (0.5 + 0.75 * shown), from.z)
      },
    }
  },
}
