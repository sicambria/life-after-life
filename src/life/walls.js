import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { paint } from '../base.js'
import { surface } from '../shared/store.js'
import { art, hangFor, views } from './pictures.js'
import { BRASS, FULL, IRON, Kit, LEATHER, mat, noise, once, pillow, pull, seeded, shaker, STEEL, THINGS, WARM, WHITE, world } from './fixtures.js'

// [INVENTED] The walls of the life glimpses, place by place (PLAN below): what this person hung, leaned, pinned, wore out
// or took down. Each piece is drawn round its own middle on the floor line, facing +z, into one kit per wall, so a whole
// wall costs one mesh per material. Windows and glazing are true openings in the wall with something behind them, and
// nobody can take them for a way out: the way on is the only door that opens.
const { sin, cos, exp, PI, abs, min, max, floor } = Math
const mix = T.MathUtils.lerp
const tint = (c, k) => new T.Color(c).multiplyScalar(k)

// ---------- light that falls on a wall ----------
/** A pool of lamplight: added to the wall, brightest beside the lamp. Costs one quad and no light. */
const pool = () => once('mat pool', () => new T.MeshBasicMaterial({
  map: paint(256, 256, (c) => {
    // Eased by hand and lightly speckled, so that a long soft fall shows no bands.
    const d = c.createImageData(256, 256), r = seeded('pool')
    for (let i = 0; i < 65536; i++) {
      const x = (i % 256) / 127.5 - 1, y = floor(i / 256) / 127.5 - 1,
        k = max(0, 1 - Math.hypot(x, y)) ** 2.1 * 255 + (r() - 0.5) * 1.6
      d.data.set([k, k, k, 255], i * 4)
    }
    c.putImageData(d, 0, 0)
  }),
  blending: T.AdditiveBlending, transparent: true, depthWrite: false, vertexColors: true, fog: false,
}))
const glowOn = (k, wall, x, y, w, h, power = 0.5, warm = 0xffa84a) => k.add(pool(), new T.PlaneGeometry(w, h), [x, y, 0.004], new T.Color(warm).multiply(new T.Color(wall)).multiplyScalar(power * 2.2), { uv: 'keep' })
const shadeOf = (c) => once('wallshade' + c, () => new T.MeshStandardMaterial({ color: c, emissive: 0xffa04a, emissiveIntensity: 1.05, roughness: 0.9, side: T.DoubleSide, vertexColors: true }))
/** Things on the far side of a glass: their light is painted on, for no lamp of this room reaches them. */
const dimmed = (c, k) => new T.Color(c).multiplyScalar(k)

// ---------- small parts ----------
/** A framed picture. */
function framed(k, x, y, w, h, name, c = 0x4a2f20, { mount = 0, bar = 0.022, z = 0, metal = false, given, rz = 0, gloss = true } = {}) {
  k.at(x, y, z, [0, 0, rz], () => {
    const m = metal ? 'metal' : 'wood'
    for (const s of [-1, 1]) {
      k.box(m, w + bar * 2, bar, 0.024, 0, s * (h / 2 + bar / 2), 0.012, c, { r: 0.005, seg: 2 })
      k.box(m, bar, h, 0.024, s * (w / 2 + bar / 2), 0, 0.012, c, { r: 0.005, seg: 2 })
    }
    if (mount) k.box('matte', w, h, 0.004, 0, 0, 0.004, 0xe9e1cf, { r: 0 })
    k.add(art(name, {}, given), new T.PlaneGeometry(w - mount * 2, h - mount * 2), [0, 0, 0.0072], 0xffffff, { uv: 'keep' })
    if (gloss && mount) k.box('glass', w, h, 0.001, 0, 0, 0.013, 0xffffff, { r: 0 })
  })
}
/** A loose sheet with a pin or tape, curling off the wall. */
function pinned(k, x, y, w, h, name, { rz = 0, z = 0.003, pin = 0xc23f2c, curl = 0.05, given } = {}) {
  const g = new T.PlaneGeometry(w, h, 6, 8), p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setZ(i, curl * h * (max(0, -p.getY(i) / h) ** 2 * 1.6 + (abs(p.getX(i)) / w) ** 4 * 1.2) + 0.002)
  g.computeVertexNormals()
  k.add(art(name, {}, given), g, [x, y, z], 0xffffff, { uv: 'keep', rz })
  if (pin !== null) k.ball('gloss', 0.007, x - sin(rz) * h * 0.46, y + cos(rz) * h * 0.46, z + 0.006, pin, { seg: 8, rows: 6 })
}
const hook = (k, x, y, c = BRASS) => {
  k.box('metal', 0.022, 0.06, 0.005, x, y, 0.024, c, { r: 0.002 })
  k.tube('metal', [[x, y - 0.012, 0.026], [x, y - 0.026, 0.055], [x, y - 0.01, 0.078], [x, y + 0.012, 0.08]], 0.005, c, { steps: 12 })
  k.ball('metal', 0.0085, x, y + 0.014, 0.08, c, { seg: 8, rows: 6 })
}
// What hangs from a hook at (x, y).
/** A dressing gown's cloth: a woven herringbone, soft and a little pilled. One tile is ten centimetres. */
const herring = () => once('mat herring', () => {
  const map = paint(256, 256, (c) => {
    c.fillStyle = '#c4c4c4', c.fillRect(0, 0, 256, 256), (c.lineWidth = 3)
    for (let col = 0; col < 8; col++) for (let y = -32; y < 288; y += 8) c.strokeStyle = (y / 8 + col) % 2 ? '#e6e6e6' : '#a4a4a4', c.beginPath(), c.moveTo(col * 32, y + (col % 2 ? 24 : 0)), c.lineTo(col * 32 + 32, y + (col % 2 ? 0 : 24)), c.stroke()
    for (let i = 0; i < 1400; i++) c.fillStyle = i % 2 ? 'rgba(255,255,255,.28)' : 'rgba(40,40,40,.2)', c.fillRect((i * 97.3) % 256, (i * 57.7) % 256, 1.6, 1.6)
  })
  map.wrapS = map.wrapT = T.RepeatWrapping, map.repeat.set(10, 10), (map.anisotropy = 8)
  return new T.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 1.2, roughness: 0.95, vertexColors: true, side: T.DoubleSide })
})
const WORN = {
  coat(k, x, y, { c = 0x54483e, m = 'wool', s = 1, long = 0.86, buttons = 0x2a1f1a, trim } = {}) {
    const w = 0.92 * s, L = long * s,
      cut = (t, wide, deep, fold) => Array.from({ length: 44 }, (_, i) => {
        const a = (i / 44) * PI * 2, f = sin(a) > -0.2 ? fold * (1.5 * sin(a * 7 + x * 9) + 0.8 * sin(a * 11 + 1) + 0.35 * sin(a * 19 + t * 5)) : 0
        return [x + (wide * w + f) * cos(a), y - t * L, 0.042 + max(-0.024, (deep * s + f) * sin(a))]
      })
    k.loft(m, [cut(1, 0.2, 0.1, 0.013), cut(0.97, 0.203, 0.103, 0.013), cut(0.74, 0.186, 0.098, 0.01), cut(0.5, 0.172, 0.095, 0.007), cut(0.3, 0.17, 0.09, 0.004), cut(0.16, 0.155, 0.08, 0.002), cut(0.08, 0.105, 0.062, 0.001), cut(0.03, 0.05, 0.046, 0), cut(0, 0.03, 0.036, 0)], c, { caps: [0] })
    for (const e of [-1, 1]) {
      const arm = (t) => {
        const py = y - mix(0.11, 0.8, t) * L, px = x + e * mix(0.105, 0.2, min(1, max(0, t * 2.4))) * w, r = mix(0.056, 0.043, t) * s * mix(0.35, 1, min(1, t * 7 + 0.1))
        return Array.from({ length: 14 }, (_, i) => [px + r * cos((i / 14) * PI * 2) * (1 + 0.07 * sin(t * 28)), py + r * 0.25 * sin((i / 14) * PI * 2), 0.08 + 0.03 * sin(t * 2.4) + r * sin((i / 14) * PI * 2)])
      }
      k.loft(m, Array.from({ length: 13 }, (_, i) => arm((1 - i / 12) ** 1.3)), c, { caps: [0, 1] })
      k.sheet(m, 4, 7, (u, v) => [x + e * mix(0.012 + u * 0.062, 0.004 + u * 0.022, v) * s, y - mix(0.05, 0.36, v) * L + u * 0.02 * (1 - v), 0.12 * s + 0.026 * sin(v * 2.1) - u * 0.024 + 0.01], trim ?? tint(c, 0.78))
    }
    // Where it closes: one front laid over the other, its edge stitched; pocket flaps; real buttons, rimmed and sewn.
    const front = (q) => 0.042 + mix(0.09, 0.105, q) * s
    k.sheet(m, 2, 14, (u, v) => [x + (0.036 - u * 0.012) * s, y - mix(0.36, 0.985, v) * L, front(v) + 0.012 + 0.003 * sin(v * 9)], tint(c, 0.62))
    for (const e of [-1, 1]) k.sheet(m, 8, 2, (u, v) => [x + e * mix(0.062, 0.142, u) * s, y - (0.6 + v * 0.06 + u * 0.012) * L, front(0.5) + 0.017 - u * u * 0.05 * s + v * 0.004], tint(c, 0.8))
    for (let i = 0; i < 4; i++) {
      const Y = y - (0.4 + i * 0.13) * L, z = front(i / 4) + 0.018 * s
      k.rod('gloss', 0.0125 * s, 0.005, x + 0.014, Y, z - 0.002, buttons, { axis: 'z', seg: 18 }), k.rod('gloss', 0.0085 * s, 0.0056, x + 0.014, Y, z - 0.0016, tint(buttons, 0.6), { axis: 'z', seg: 16 })
      for (const p of [-1, 1]) k.rod('matte', 0.0014, 0.007, x + 0.014 + p * 0.003, Y, z, tint(c, 0.5), { axis: 'z', seg: 5 })
    }
  },
  scarf(k, x, y, { c = 0xb9654a, band = 0xf0e4cc, long = 0.6 } = {}) {
    const B = new T.Color(band).toArray()
    for (const [dx, l, z] of [[-0.022, long, 0.095], [0.026, long * 0.8, 0.082]])
      k.sheet('wool', 5, 18, (u, v) => [x + dx * min(1, v * 5) + (u - 0.5) * (0.05 + 0.055 * min(1, v * 2)), y + 0.02 - v * l, z * min(1, 0.4 + v * 9) + 0.008 * sin(u * 9 + v * 3) - 0.01 * v], c, { dim: (a, b) => (abs((((b * 7) % 1) + 1) % 1 - 0.5) < 0.12 ? B : 1) })
  },
  bag(k, x, y, { c = 0xe3d6b9, s = 1 } = {}) {
    k.sheet('linen', 12, 12, (u, v) => [x + (u - 0.5) * (0.26 + 0.04 * v) * s, y - 0.26 - v * 0.36 * s, 0.03 + 0.06 * sin(u * PI) * (0.35 + v * 0.65) * (v > 0.94 ? 0.6 : 1) + 0.005 * sin(u * 14 + v * 6)], c)
    k.sheet('linen', 1, 1, (u, v) => [x + (u - 0.5) * 0.3 * s, y - 0.26 - v * 0.36 * s, 0.014], tint(c, 0.86))
    for (const z of [0.022, 0.056]) k.tube('linen', [[x - 0.07 * s, y - 0.25, z], [x - 0.03, y - 0.09, z + 0.02], [x, y + 0.004, 0.056], [x + 0.03, y - 0.09, z + 0.02], [x + 0.07 * s, y - 0.25, z]], 0.006, c, { steps: 18, seg: 6 })
  },
  satchel(k, x, y, { c = 0x3a6fb0 } = {}) {
    k.box('linen', 0.27, 0.34, 0.11, x, y - 0.42, 0.075, c, { r: 0.035, seg: 3 })
    k.box('linen', 0.21, 0.15, 0.05, x, y - 0.49, 0.142, tint(c, 0.8), { r: 0.02, seg: 2 })
    k.box('metal', 0.16, 0.007, 0.004, x, y - 0.425, 0.168, STEEL)
    k.tube('linen', [[x - 0.04, y - 0.26, 0.07], [x - 0.022, y - 0.05, 0.06], [x, y - 0.003, 0.057], [x + 0.022, y - 0.05, 0.06], [x + 0.04, y - 0.26, 0.07]], 0.009, tint(c, 0.7), { steps: 14 })
  },
  apron(k, x, y, { c = 0xe9e2d0, stripe = 0x963030, long = 0.8 } = {}) {
    const S = new T.Color(stripe).lerp(new T.Color(0xffffff), 0.25).toArray()
    k.tube('linen', [[x - 0.09, y - 0.13, 0.045], [x - 0.03, y - 0.045, 0.058], [x, y - 0.006, 0.057], [x + 0.03, y - 0.045, 0.058], [x + 0.09, y - 0.13, 0.045]], 0.006, c, { steps: 14, seg: 6 })
    k.sheet('linen', 20, 16, (u, v) => { const w = v < 0.32 ? 0.2 + v * 0.1 : 0.36 + 0.06 * v; return [x + (u - 0.5) * w, y - 0.12 - v * long, 0.045 + 0.02 * sin(u * 17 + v * 2) * v + 0.012 * sin(u * PI)] }, c, { dim: (a) => (abs((((a * 22) % 1) + 1) % 1 - 0.5) < 0.16 ? S : 1) })
  },
  hat(k, x, y, { c = 0xd9b878, band = 0x8a4a5a, felt = false } = {}) {
    k.at(x, y - 0.045, 0.045, [0, PI / 2 - 0.12, 0], () => {
      k.lathe(felt ? 'wool' : 'linen', [[0.19, 0], [0.186, 0.006], [0.1, 0.014], [0.094, 0.03], [0.09, 0.09], [0.07, 0.112], [0, 0.118]], 0, 0, 0, c, { seg: 32 })
      k.lathe('linen', [[0.097, 0.018], [0.0955, 0.045]], 0, 0, 0, band, { seg: 32 })
    })
  },
  dress(k, x, y, { c = 0xb5506b, long = 1.0, shine = false } = {}) {
    k.tube('metal', [[x - 0.17, y - 0.1, 0.05], [x, y - 0.035, 0.05], [x + 0.17, y - 0.1, 0.05]], 0.004, STEEL, { steps: 12, tension: 0 })
    k.tube('metal', [[x, y - 0.035, 0.05], [x - 0.013, y - 0.022, 0.054], [x - 0.009, y - 0.008, 0.056], [x + 0.004, y - 0.006, 0.056], [x + 0.012, y - 0.016, 0.056]], 0.003, STEEL, { steps: 8 })
    for (const back of [0, 1]) k.sheet(shine ? 'gloss' : 'linen', 24, 18, (u, v) => { const w = v < 0.36 ? mix(0.32, 0.2, v / 0.36) : mix(0.2, 0.44, (v - 0.36) / 0.64); return [x + (u - 0.5) * w, y - 0.09 - v * long - (v < 0.05 ? sin(u * PI) * 0.07 * (1 - v * 20) : 0), 0.05 + (back ? -0.03 : 0.03) * sin(u * PI) + 0.016 * sin(u * 25) * v] }, tint(c, back ? 0.6 : 1))
  },
  umbrella(k, x, y, { c = 0x2f4a6a } = {}) {
    k.loft('linen', [0, 0.04, 0.3, 0.52, 0.56].map((t, i) => Array.from({ length: 16 }, (_, j) => { const r = [0.006, 0.014, 0.036, 0.026, 0.012][i] * (1 + 0.16 * (j % 2)); return [x + r * cos((j / 16) * PI * 2), y - 0.78 + t, 0.066 + r * sin((j / 16) * PI * 2)] })), c, { caps: [0, 1] })
    k.rod('metal', 0.005, 0.12, x, y - 0.17, 0.066, STEEL, { seg: 8 })
    k.tube('wood', [[x, y - 0.12, 0.066], [x, y - 0.02, 0.066], [x + 0.03, y + 0.016, 0.066], [x + 0.06, y - 0.02, 0.066], [x + 0.06, y - 0.045, 0.066]], 0.0095, 0x6a4028, { steps: 20 })
  },
  passes(k, x, y) {
    ;[0xe58ab0, 0x7d9cff, 0x8fd0c8, 0xe0b060, 0xd9483a].forEach((c, i) => {
      const a = (i - 2) * 0.034, l = 0.34 + (i % 3) * 0.05
      for (const s of [-1, 1]) k.tube('linen', [[x, y - 0.004, 0.07], [x + a + s * 0.018, y - l * 0.5, 0.05 + i * 0.004], [x + a * 1.5, y - l, 0.04 + i * 0.005]], 0.0028, c, { steps: 8, seg: 4 })
      k.box('gloss', 0.07, 0.1, 0.003, x + a * 1.5, y - l - 0.05, 0.04 + i * 0.006, i % 2 ? 0xf4f1ea : c, { r: 0.001, rz: a })
      k.box('matte', 0.05, 0.02, 0.001, x + a * 1.5, y - l - 0.04, 0.0425 + i * 0.006, 0x3a3340, { r: 0, rz: a })
    })
  },
  keys(k, x, y, { n = 3 } = {}) {
    k.add('metal', new T.TorusGeometry(0.016, 0.0014, 6, 18), [x, y - 0.03, 0.06], STEEL)
    // Worn brass and dull steel: polished metal this small only sparkles.
    const BRASS = 0x8f6f38, DULL = 0x74787c
    for (let i = 0; i < n; i++) k.at(x, y - 0.045, 0.058 + i * 0.003, [0, 0, (i - (n - 1) / 2) * 0.22], () => (k.rod('satin', 0.011, 0.002, 0, -0.012, 0, i % 2 ? BRASS : DULL, { axis: 'z', seg: 14 }), k.box('satin', 0.0055, 0.042, 0.002, 0, -0.04, 0, i % 2 ? BRASS : DULL, { r: 0 }), k.box('satin', 0.01, 0.009, 0.002, 0.005, -0.055, 0, i % 2 ? BRASS : DULL, { r: 0 })))
  },
  towel(k, x, y, { c = 0xf0ece0, band = 0x6f8f86 } = {}) {
    const B = new T.Color(band).toArray()
    k.sheet('linen', 12, 14, (u, v) => [x + (u - 0.5) * (0.05 + 0.24 * min(1, v * 2.4)), y - v * 0.5, 0.075 - 0.03 * v + 0.014 * sin(u * 16) * (1 - v * 0.3)], c, { dim: (a, b) => (abs(b - y + 0.42) < 0.02 ? B : 1) })
  },
  stick(k, x, y) {
    k.tube('wood', [[x, y - 0.86, 0.066], [x, y - 0.04, 0.066], [x + 0.02, y + 0.022, 0.066], [x + 0.07, y + 0.022, 0.066], [x + 0.095, y - 0.03, 0.066]], 0.011, 0x7a4a2c, { steps: 26 })
    k.rod('matte', 0.0135, 0.03, x, y - 0.87, 0.066, 0x222222)
  },
}
/** Someone's own objects for shelves, beyond the ones every shelf knows. (kit, x, y, z, colour) */
const KEPT = {
  pots: (k, x, y, z, c = 0x4a7a8c) => {
    k.lathe('gloss', [[0, 0], [0.085, 0], [0.09, 0.008], [0.092, 0.1], [0.097, 0.104], [0.09, 0.108], [0, 0.128]], x, y, z, c)
    k.lathe('gloss', [[0.0925, 0.098], [0.098, 0.104], [0.0915, 0.109]], x, y, z, 0x22303a)
    k.ball('gloss', 0.014, x, y + 0.136, z, 0x22303a, { seg: 10, rows: 7 })
  },
  shoes: (k, x, y, z, c = 0x2a2420) => {
    for (const s of [-1, 1]) k.loft('leather', [0, 0.012, 0.045, 0.075].map((h, i) => Array.from({ length: 18 }, (_, j) => { const a = (j / 18) * PI * 2, w = [0.036, 0.04, 0.036, 0.026][i], l = [0.12, 0.126, 0.1, 0.045][i]; return [x + s * 0.05 + w * cos(a) * (1 - 0.16 * sin(a)), y + h, z + (i > 1 ? -0.02 * i : 0) + l * sin(a)] })), c, { caps: [0, 1] })
  },
  slippers: (k, x, y, z, c = 0x7a3f3a) => {
    for (const s of [-1, 1]) {
      k.box('wool', 0.078, 0.012, 0.23, x + s * 0.05, y + 0.006, z, tint(c, 0.6), { r: 0.005 })
      k.sheet('wool', 10, 6, (u, v) => [x + s * 0.05 + (u - 0.5) * 0.086, y + 0.008 + 0.052 * sin(u * PI) ** 0.6 * (0.45 + 0.55 * v), z + 0.115 - v * 0.12], c)
    }
  },
  blankets: (k, x, y, z, c = 0x6d5a48) => {
    ;[c, 0x8f9aa8, 0xb9a27a, 0x7a3f3a, 0x5f7a6a].forEach((ink, i) => {
      k.box('wool', 0.4 - (i % 2) * 0.012, 0.05, 0.25, x, y + 0.025 + i * 0.05, z, ink, { r: 0.022, seg: 3 })
      k.box('wool', 0.396, 0.006, 0.12, x, y + 0.025 + i * 0.05, z + 0.068, tint(ink, 0.55), { r: 0 })
    })
  },
  roll: (k, x, y, z, c = 0x7f8f8a) => {
    k.rod('linen', 0.095, 0.56, x, y + 0.095, z, c, { axis: 'x', seg: 24 })
    for (const s of [-1, 1]) k.add('leather', new T.TorusGeometry(0.097, 0.006, 6, 28), [x + s * 0.16, y + 0.095, z], 0x5a3a26, { ry: PI / 2 }), k.add('linen', new T.TorusGeometry(0.05, 0.012, 6, 20), [x + s * 0.279, y + 0.095, z], tint(c, 0.7), { ry: PI / 2 })
  },
  helmet: (k, x, y, z, c = 0xf0c23a) => {
    k.lathe('gloss', [[0.135, 0], [0.128, 0.006], [0.112, 0.014], [0.108, 0.06], [0.082, 0.112], [0.03, 0.134], [0, 0.136]], x, y, z, c, { seg: 36 })
    for (const s of [-1, 0, 1]) k.tube('gloss', [[x + s * 0.035, y + 0.06, z + 0.108], [x + s * 0.03, y + 0.118, z + 0.06], [x + s * 0.026, y + 0.138, z], [x + s * 0.03, y + 0.118, z - 0.06]], 0.007, c, { steps: 14 })
  },
  model: (k, x, y, z) => {
    k.box('wood', 0.46, 0.02, 0.24, x, y + 0.01, z, 0x4a2f20)
    ;[[-0.13, 0.1, 0.24], [0.02, 0.12, 0.34], [0.15, 0.09, 0.16]].forEach(([a, w, h]) => {
      k.box('matte', w, h, 0.13, x + a, y + 0.02 + h / 2, z, 0xece6d8, { r: 0.002 })
      for (let i = 1; i < h / 0.028; i++) k.box('satin', w + 0.004, 0.009, 0.134, x + a, y + 0.02 + i * 0.028, z, 0x6f8797, { r: 0 })
    })
    for (let i = 0; i < 7; i++) k.ball('matte', 0.014, x - 0.2 + i * 0.066, y + 0.036, z + 0.095, 0x7f9a6a, { seg: 7, rows: 5 })
  },
  computer: (k, x, y, z, c = 0xd8cdb4) => {
    k.box('satin', 0.3, 0.26, 0.24, x, y + 0.15, z - 0.02, c, { r: 0.016, seg: 2 })
    k.box('satin', 0.23, 0.17, 0.008, x - 0.012, y + 0.172, z + 0.102, 0x20262a, { r: 0.004 })
    k.box('glow', 0.05, 0.006, 0.001, x - 0.08, y + 0.22, z + 0.107, new T.Color(0.14, 0.7, 0.32), { r: 0 })
    k.box('satin', 0.32, 0.03, 0.12, x, y + 0.015, z + 0.15, tint(c, 0.9), { r: 0.006, rx: 0.06 })
    for (let i = 0; i < 4; i++) k.box('satin', 0.27, 0.006, 0.019, x, y + 0.033 - i * 0.0014, z + 0.112 + i * 0.024, 0x5a5044, { r: 0.002 })
  },
  cushions: (k, x, y, z) => [0x7a3f3a, 0x3f5a6a, 0xb98a3a].forEach((c, i) => k.lathe('linen', [[0, 0], [0.15, 0], [0.175, 0.03], [0.175, 0.055], [0.15, 0.085], [0, 0.092]], x + (i - 1) * 0.008, y + i * 0.082, z, c, { seg: 30 })),
  bottles: (k, x, y, z) => [[-0.16, 0x2f5a3a, 1], [-0.06, 0x4a2a1c, 0.9], [0.03, 0xc9a24a, 1.04], [0.13, 0x6a1f2a, 0.96]].forEach(([a, c, s]) => (k.lathe('gloss', [[0, 0], [0.036, 0], [0.038, 0.01], [0.038, 0.17 * s], [0.013, 0.22 * s], [0.013, 0.29 * s], [0, 0.29 * s]], x + a, y, z + abs(a) * 0.1, c, { seg: 18 }), k.lathe('matte', [[0.0388, 0.05], [0.0388, 0.13]], x + a, y, z + abs(a) * 0.1, 0xefe6d0, { seg: 18 }))),
  figure: (k, x, y, z) => THINGS.figurine(k, x, y, z),
  /** A fortnight's flowers after the fortnight: heads down, water gone brown, the card still on. */
  spent: (k, x, y, z, c = 0xc98f86) => {
    k.lathe('glass', [[0, 0], [0.03, 0], [0.036, 0.07], [0.045, 0.15], [0.043, 0.15], [0.034, 0.07], [0, 0.006]], x, y, z, 0xffffff, { seg: 24 })
    k.rod('matte', 0.031, 0.035, x, y + 0.024, z, 0x8a7a4a, { seg: 18 })
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, d = 0.05 + (i % 3) * 0.022, H = 0.2 + (i % 4) * 0.026, X = x + cos(a) * d * 1.5, Z = z + max(-0.03, sin(a) * d * 0.7)
      k.tube('matte', [[x - cos(a) * 0.012, y + 0.015, z], [x + cos(a) * 0.02, y + 0.15, z + sin(a) * 0.02], [x + cos(a) * d, y + H, z + sin(a) * d * 0.5], [X, y + H - 0.012, Z], [X * 1.0 + cos(a) * 0.012, y + H - 0.05, Z]], 0.0024, 0x7f7a4a, { steps: 14, seg: 5 })
      const hue = tint(c, 0.62 + (i % 3) * 0.16)
      for (let j = 0; j < 6; j++) k.ball('matte', 0.014, X + cos(a) * 0.012 + cos(j * 1.05) * 0.011, y + H - 0.066 + (j % 2) * 0.006, Z + sin(j * 1.05) * 0.011, hue, { s: [0.8, 1.35, 0.45], seg: 7, rows: 5 })
    }
    for (const [i, a] of [0.4, 1.9, 3.3].entries()) k.ball('matte', 0.011, x + cos(a) * (0.09 + i * 0.02), y + 0.003, z + sin(a) * 0.035, tint(c, 0.7), { s: [1.5, 0.22, 1], seg: 7, rows: 4 })
    k.box('sheet', 0.07, 0.048, 0.0012, x + 0.03, y + 0.17, z + 0.05, 0xf2ead8, { r: 0, rx: -0.3, rz: 0.16 })
  },
  /** A document case, shut, strap down. */
  /** What somebody carried up twice a day: a tray, a tumbler of water, a spoon, a cloth folded small. */
  caretray: (k, x, y, z) => {
    k.box('wood', 0.4, 0.012, 0.27, x, y + 0.008, z, 0x9a6a40, { r: 0.004 })
    for (const s of [-1, 1]) k.box('wood', 0.4, 0.028, 0.012, x, y + 0.02, z + s * 0.13, 0x8a5c36, { r: 0.004 }), k.box('wood', 0.012, 0.036, 0.27, x + s * 0.196, y + 0.022, z, 0x8a5c36, { r: 0.004 })
    k.lathe('glass', [[0, 0], [0.03, 0], [0.034, 0.1], [0.032, 0.1], [0.028, 0.006], [0, 0.006]], x - 0.09, y + 0.014, z - 0.04, 0xffffff, { seg: 24 }), k.rod('glass', 0.029, 0.04, x - 0.09, y + 0.041, z - 0.04, 0xcfe0e4, { seg: 20 })
    for (let i = 0; i < 3; i++) k.box('linen', 0.12 - i * 0.004, 0.009, 0.085, x + 0.115, y + 0.019 + i * 0.008, z + 0.065, i % 2 ? 0xe6dcc8 : 0xd3dde0, { r: 0.004 })
    k.rod('metal', 0.0022, 0.13, x - 0.05, y + 0.018, z + 0.075, STEEL, { axis: 'x', seg: 6 }), k.ball('metal', 0.012, x - 0.12, y + 0.018, z + 0.075, STEEL, { s: [1.5, 0.3, 1], seg: 12 })
  },
  /** Small wrapped things and a fan of place cards: a table that is always half laid. */
  party: (k, x, y, z) => {
    for (const [a, h, px, py, c, b, ry] of [[0.2, 0.09, -0.18, 0, 0xd9a441, 0xf4ecdf, 0.1], [0.13, 0.07, -0.17, 0.09, 0x3f6a8a, 0xf0d890, -0.3], [0.1, 0.13, 0, 0, 0xb5506b, 0xf4ecdf, 0.3]]) k.at(x + px, y + py, z - 0.02, ry, () => (k.box('satin', a, h, a * 0.8, 0, h / 2, 0, c, { r: 0.003 }), k.box('gloss', 0.014, h + 0.002, a * 0.8 + 0.003, 0, h / 2, 0, b, { r: 0.001 }), k.box('gloss', a + 0.003, h + 0.002, 0.014, 0, h / 2, 0, b, { r: 0.001 }), [-1, 1].forEach((s) => k.ball('gloss', 0.02, s * 0.018, h + 0.009, 0, b, { s: [1.2, 0.45, 0.7], seg: 10 }))))
    for (let i = 0; i < 6; i++) k.page('card', 0.075, 0.045, x + 0.12 + i * 0.032, y + 0.003 + i * 0.001, z + 0.06 - i * 0.012, { rx: -PI / 2, rz: 0.5 - i * 0.2 })
    k.lathe('gloss', [[0, 0], [0.04, 0], [0.012, 0.02], [0.01, 0.1], [0.03, 0.12], [0.026, 0.12], [0, 0.108]], x + 0.24, y, z - 0.07, 0xd9b064, { seg: 24 }), k.rod('matte', 0.011, 0.13, x + 0.24, y + 0.18, z - 0.07, 0xf4ecdc, { seg: 14 })
  },
  shut: (k, x, y, z, c = 0x4a2f22) => {
    k.box('leather', 0.4, 0.29, 0.1, x, y + 0.15, z, c, { r: 0.018, seg: 3 }), k.box('leather', 0.405, 0.17, 0.012, x, y + 0.215, z + 0.052, tint(c, 0.86), { r: 0.005 })
    for (const s of [-1, 1]) k.box('leather', 0.026, 0.2, 0.006, x + s * 0.11, y + 0.19, z + 0.061, tint(c, 0.7), { r: 0.002 }), k.box('metal', 0.034, 0.026, 0.006, x + s * 0.11, y + 0.115, z + 0.065, BRASS, { r: 0.002 })
    k.tube('leather', [[x - 0.075, y + 0.29, z], [x - 0.06, y + 0.335, z], [x + 0.06, y + 0.335, z], [x + 0.075, y + 0.29, z]], 0.009, tint(c, 0.75), { steps: 18, seg: 8 })
  },
  tomatoes: (k, x, y, z) => {
    THINGS.plantpot(k, x, y, z)
    for (let i = 0; i < 5; i++) k.ball('gloss', 0.017, x + cos(i * 1.4) * 0.06, y + 0.14 + (i % 3) * 0.035, z + sin(i * 1.4) * 0.05, i % 4 ? 0xc9382a : 0xd98a2e, { seg: 12, rows: 8 })
  },
  shoebox: (k, x, y, z, c = 0xc9a884) => (k.box('matte', 0.32, 0.11, 0.18, x, y + 0.055, z, c, { r: 0.003 }), k.box('matte', 0.328, 0.035, 0.188, x, y + 0.108, z, tint(c, 0.86), { r: 0.004 })),
  kettle: (k, x, y, z) => THINGS.kettle(k, x, y, z, 0xc9ccd0),
}
const keep = (k, name, x, y, z, c) => (KEPT[name] ?? THINGS[name])(k, x, y, z, c)

/** Old silvered glass: the room behind one, softly, for nothing here can truly mirror it. */
const silver = (w) => once('mirror ' + w.wall + w.scene.sky, () => {
  const c0 = new T.Color(w.wall), ink = (k) => '#' + c0.clone().multiplyScalar(k).lerp(new T.Color(0xc8d4d8), 0.16).getHexString()
  const map = paint(192, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256)
    for (const [t, k] of [[0, 1.25], [0.2, 1.2], [0.23, 0.92], [0.75, 0.7], [0.78, 0.4], [1, 0.34]]) g.addColorStop(t, ink(k))
    c.fillStyle = g, c.fillRect(0, 0, 192, 256), (c.filter = 'blur(4px)')
    c.fillStyle = ink(w.scene.sky === 'night' ? 1.05 : 1.3), c.fillRect(24, 74, 62, 78), (c.fillStyle = { day: '#c3dcea', dawn: '#e9cdb8', dusk: '#e0a987', night: '#27345a' }[w.scene.sky]), c.fillRect(30, 80, 50, 66), (c.fillStyle = ink(w.scene.sky === 'night' ? 0.9 : 1.25)), c.fillRect(53, 80, 4, 66)
    c.fillStyle = 'rgba(255,214,150,.55)', c.beginPath(), c.arc(142, 92, 26, 0, 7), c.fill(), (c.fillStyle = '#fff0cf'), c.beginPath(), c.arc(142, 92, 10, 0, 7), c.fill()
    c.fillStyle = ink(0.3), c.fillRect(104, 172, 74, 44), (c.filter = 'none')
    const v = c.createLinearGradient(0, 0, 192, 256)
    v.addColorStop(0.3, 'rgba(255,255,255,0)'), v.addColorStop(0.42, 'rgba(255,255,255,.13)'), v.addColorStop(0.55, 'rgba(255,255,255,0)'), (c.fillStyle = v), c.fillRect(0, 0, 192, 256)
  })
  return new T.MeshStandardMaterial({ map, metalness: 0, roughness: 0.4, vertexColors: true })
})
/** The leaded or barred frame of an opening: reveal, frame, bars, sill. */
function casement(k, w, y0, y1, c, { bars = [1, 1], sill = true, deep = 0.14 } = {}) {
  const H = y1 - y0, Y = (y0 + y1) / 2
  for (const s of [-1, 1]) {
    k.box('matte', 0.012, H, deep, s * (w / 2 - 0.006), Y, -deep / 2, 0xe9e3d6, { r: 0 })
    k.box('painted', 0.05, H, 0.05, s * (w / 2 - 0.03), Y, -deep + 0.04, c)
    k.box('painted', 0.07, H + 0.14, 0.022, s * (w / 2 + 0.03), Y, 0.011, c, { r: 0.005, seg: 2 })
  }
  k.box('matte', w, 0.012, deep, 0, y1 - 0.006, -deep / 2, 0xe9e3d6, { r: 0 })
  k.box('matte', w, 0.012, deep, 0, y0 + 0.006, -deep / 2, 0xe9e3d6, { r: 0 })
  for (const y of [y0 + 0.03, y1 - 0.03]) k.box('painted', w - 0.1, 0.05, 0.05, 0, y, -deep + 0.04, c)
  k.box('painted', w + 0.13, 0.07, 0.022, 0, y1 + 0.035, 0.012, c, { r: 0.005, seg: 2 })
  if (sill) k.box('painted', w + 0.2, 0.034, 0.17, 0, y0 - 0.012, 0.06, c, { r: 0.01, seg: 2 })
  else k.box('painted', w + 0.13, 0.07, 0.022, 0, y0 - 0.035, 0.012, c, { r: 0.005 })
  for (let i = 1; i <= bars[0]; i++) k.box('painted', 0.036, H - 0.1, 0.04, -w / 2 + (i * w) / (bars[0] + 1), Y, -deep + 0.04, c)
  for (let i = 1; i <= bars[1]; i++) k.box('painted', w - 0.1, 0.024, 0.03, 0, y0 + (i * H) / (bars[1] + 1), -deep + 0.04, c)
  k.box('glass', w - 0.08, H - 0.08, 0.004, 0, Y, -deep + 0.03, 0xffffff, { r: 0 })
}
const curtain = (k, x0, x1, top, low, z, c, { folds = 7, tied = 0 } = {}) =>
  k.sheet('linen', 40, 12, (u, v) => {
    const pinch = tied ? 1 - 0.45 * Math.exp(-(((v - 0.62) / 0.2) ** 2)) : 1,
      side = tied < 0 ? 0 : 1
    return [mix(x0, x1, tied ? (side ? 1 - (1 - u) * pinch : u * pinch) : u), mix(top, low, v), z + sin(u * PI * 2 * folds + sin(v * 3)) * (0.018 + 0.012 * v)]
  }, c)

// ---------- the rooms seen through glass: shallow, still, lit by their own lamps ----------
/** Unseen, but it throws a shadow. */
const stop = () => once('mat stop', () => new T.MeshStandardMaterial({ colorWrite: false, depthWrite: false, side: T.DoubleSide }))
// They carry their own light, so what they are made of has to be drawn: grain, plaster and tiles, one small picture each for the whole game.
const made = (kind) => once('mat beyond ' + kind, () => {
  const map = paint(256, 256, (c) => {
    const r = seeded(kind)
    c.fillStyle = kind === 'wood' ? '#d6d6d6' : '#efefef'
    c.fillRect(0, 0, 256, 256)
    if (kind === 'wood') for (let x = 0; x < 256; x += 1 + r() * 4) { const q = r(); c.strokeStyle = q > 0.5 ? `rgba(255,255,255,${r() * 0.6})` : `rgba(40,20,8,${r() * 0.42})`; c.lineWidth = 0.6 + r() * 2.4; const b = r() * 6; c.beginPath(), c.moveTo(x, -2), c.bezierCurveTo(x + b, 85, x - b, 170, x, 258), c.stroke() }
    else {
      for (let i = 0; i < 900; i++) (c.fillStyle = r() > 0.5 ? `rgba(255,255,255,${r() * 0.05})` : `rgba(60,44,30,${r() * 0.025})`), c.beginPath(), c.ellipse(r() * 256, r() * 256, 3 + r() * 26, 3 + r() * 16, r() * 3, 0, 7), c.fill()
      for (let i = 0; i < 2600; i++) (c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.28)' : 'rgba(50,36,24,.13)'), c.fillRect(r() * 256, r() * 256, 1.4, 1.4)
    }
    if (kind === 'tile') for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      c.fillStyle = `rgba(${r() > 0.5 ? '255,250,235' : '110,90,70'},${r() * 0.16})`, c.fillRect(i * 64, j * 64, 64, 64)
      c.fillStyle = 'rgba(80,66,54,.55)', c.fillRect(i * 64, j * 64, 64, 3), c.fillRect(i * 64, j * 64, 3, 64)
      c.fillStyle = 'rgba(255,255,255,.7)', c.fillRect(i * 64 + 6, j * 64 + 6, 46, 2.4), c.fillRect(i * 64 + 6, j * 64 + 6, 2.4, 46)
    }
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.setScalar(kind === 'tile' ? 2.2 : kind === 'wood' ? 1.6 : 0.9)
  map.anisotropy = 8
  return new T.MeshBasicMaterial({ map, vertexColors: true, color: kind === 'wood' ? 0xffffff : 0xffffff })
})
const _hsl = {}
/** What a thing of this colour is most likely made of. */
const stuff = (c) => (new T.Color(c).getHSL(_hsl), _hsl.h > 0.03 && _hsl.h < 0.13 && _hsl.s > 0.25 && _hsl.l < 0.7 ? made('wood') : made('plaster'))
/** A picture or a notice in there: the same drawings as on this side, lit by that room. */
const shown = (name) => once('mat shown ' + name + art(name).uuid, () => new T.MeshBasicMaterial({ map: art(name).map, vertexColors: true }))
const hung = (k, name, w, h, x, y, z, lum, frame = 0xb98a5c) => {
  frame !== null && lit(k, lum)(w + 0.05, h + 0.05, 0.02, x, y, z - 0.012, frame)
  k.add(shown(name), new T.PlaneGeometry(w, h), [x, y, z], new T.Color(1, 1, 1).multiplyScalar(lum * 0.85), { uv: 'keep' })
}
const back = (k, w, y0, y1, deep, wall, lum, floorInk = 0x6a5a4a) => {
  // That room has walls of its own: the sun outside must not reach this one through it.
  k.add(stop(), new T.PlaneGeometry(w + 0.5, y1 - y0 + 0.5), [0, (y0 + y1) / 2, -0.17])
  // Side walls (each seen from within, hence the turn) lean out so that a slanting look never finds the end of the room.
  const W = w / 2 + deep * 0.9, z = -0.15 - deep
  const shade = (x, y) => lum * 1.06 * (0.8 + 0.2 * min(1, (y + 1.45) / 0.5)) * (0.36 + 0.64 * Math.exp(-((x / (w * 0.5)) ** 2)) * mix(0.7, 1.1, min(1, max(0, (y - 0.4) / 2))))
  k.add(made('plaster'), new T.PlaneGeometry(W * 2, 2.9, 24, 12), [0, 1.35, z], wall, { dim: shade })
  for (const s of [-1, 1]) k.sheet('glow', 6, 6, (p, v) => { const u = s > 0 ? 1 - p : p; return [s * mix(w / 2 + 0.02, W, u), 2.8 - v * 2.9, mix(-0.145, z, u)] }, wall, { dim: (x, y, q) => lum * (0.36 + 0.24 * exp(-(((y - 1.7) / 1.1) ** 2))) * mix(1.1, 0.72, (q + 0.145) / (z + 0.145)) })
  // Someone looking in at a slant sees mostly these two walls: a door further on, a board of notices, a picture.
  const L = Math.hypot(W - w / 2, deep), turn = Math.atan2(-deep, w / 2 - W)
  for (const s of [-1, 1]) k.at(s * (w / 2 + W) / 2, 0, (-0.145 + z) / 2, s * turn, () => {
    const b = lit(k, lum * 0.8), at = (t) => -s * t * L // further in
    b(L, 0.1, 0.02, 0, 0.07, 0.012, 0xf1ebdf)
    if (L > 2) b(1, 2.14, 0.03, at(0.26), 1.07, 0.012, 0xe9e3d6), b(0.84, 2.04, 0.02, at(0.26), 1.04, 0.022, 0xb98a5c), b(0.2, 0.7, 0.01, at(0.26) + 0.22, 1.5, 0.034, 0xcfdcdc)
    const x = at(L > 2 ? -0.16 : 0.05)
    b(0.82, 0.62, 0.02, x, 1.62, 0.012, 0xa87a4e)
    ;[[-0.26, 0.14, 0xf4f1e8], [0, 0.16, 0xd9ecf0], [0.25, 0.12, 0xf4e0b0], [-0.24, -0.14, 0xf0c9c0], [0.02, -0.13, 0xf4f1e8], [0.26, -0.15, 0xc9dcc4]].forEach(([a, c, ink], i) => b(0.18, 0.22 - (i % 3) * 0.03, 0.004, x + a, 1.62 + c, 0.026, ink))
  })
  k.sheet(made('wood'), 20, 10, (u, v) => [mix(-W, W, u), 0.02, mix(-0.145, z, v)], floorInk, { dim: (x, y, q) => lum * (0.34 + 0.52 * exp(-((x / (w * 0.55)) ** 2) - (((q - z * 0.5) / (deep * 0.55)) ** 2))) })
  k.sheet('glow', 20, 10, (u, v) => [mix(-W, W, u), 2.75, mix(-0.145, z, v)], 0xe9e3d6, { dim: (x, y, q) => lum * (0.5 + 0.36 * exp(-((x / (w * 0.6)) ** 2) - (((q - z * 0.5) / (deep * 0.6)) ** 2))) })
}
/** Soft shade in there: under what stands on the floor, and on the wall below what hangs. */
const dusky = () => once('mat dusky', () => new T.MeshBasicMaterial({ map: paint(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 32); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(0,0,0,${0.62 * (1 - i / 8) ** 1.6})`); c.fillStyle = g, c.fillRect(0, 0, 64, 64) }), transparent: true, depthWrite: false }))
function lit(k, lum) {
  return (w, h, d, x, y, z, c, up = 1, m = stuff(c)) => {
    const foot = y - h / 2
    if (foot < 0.12 && h > 0.3 && d > 0.03) k.add(dusky(), new T.PlaneGeometry(w * 1.3 + 0.16, d * 1.4 + 0.3).rotateX(-PI / 2), [x, 0.03, z + 0.04], 0xffffff, { uv: 'keep' })
    if (foot > 1.2 && d > 0.14 && w > 0.3) k.add(dusky(), new T.PlaneGeometry(w * 1.05, 0.5), [x, foot - 0.02, z - d / 2 - 0.02], 0xffffff, { uv: 'keep' })
    // Upright faces lose the ceiling's light towards the floor.
    k.box(m, w, h, d, x, y, z, c, { r: 0, dim: (a, b, e) => lum * (b > h * 0.49 ? 1.15 * up : (e > d * 0.49 ? 0.8 : 0.5) * (h > 0.3 ? (b < 0 ? 0.66 : 1.06) : 1)) })
  }
}
const BEYOND = {
  /** The dark floor of an office at eleven at night: rows of empty desks, a green exit light. */
  floor: (k, w, y0, y1, lum) => {
    back(k, w, y0, y1, 3.4, 0x5a6478, lum * 0.32, 0x3a4250)
    const b = lit(k, lum * 0.4)
    for (let r = 0; r < 3; r++)
      for (let i = -3; i <= 3; i++) {
        const x = i * 1.5 + (r % 2) * 0.4, z = -0.9 - r * 1.05
        if (abs(x) > w / 2 + 0.6 * r + 0.4) continue
        b(1.3, 0.03, 0.6, x, 0.74, z, 0x8a8f99), b(0.5, 0.32, 0.02, x, 1.02, z - 0.14, 0x171b24), b(1.3, 0.42, 0.02, x, 1.0, z - 0.32, 0x4f5a70)
        b(0.42, 0.5, 0.06, x + 0.1, 0.78, z + 0.42, 0x23272f)
        if ((i + r * 3) % 5 === 0) k.box('glow', 0.46, 0.28, 0.004, x, 1.02, z - 0.126, new T.Color(0x35507a).multiplyScalar(lum * 1.4), { r: 0 })
      }
    k.box('glow', 0.36, 0.14, 0.02, w * 0.3, 2.28, -3.45, new T.Color(0.12, 0.8, 0.4).multiplyScalar(lum), { r: 0 })
    for (const x of [-w * 0.32, w * 0.06]) k.box('glow', 1, 2.1, 0.02, x, 1.3, -3.53, new T.Color(0x22304c).multiplyScalar(lum * 0.9), { r: 0 })
  },
  /** The office kitchen on a Friday: bottles open, paper lanterns, glasses waiting. */
  party: (k, w, y0, y1, lum) => {
    back(k, w, y0, y1, 1.9, 0xe0a878, lum, 0x8a6a50)
    const b = lit(k, lum)
    b(w + 1.6, 0.05, 0.6, 0, 0.93, -1.72, 0xd9cdb8), b(w + 1.6, 0.86, 0.5, 0, 0.47, -1.76, 0x8f5f78), b(w + 1.4, 0.5, 0.28, 0, 1.86, -1.9, 0xc9a894)
    // Cupboard doors, a tiled strip, an urn, a stack of cartons, a cake nobody has cut, a jacket left on a stool.
    for (let i = -4; i <= 4; i++) b(0.012, 0.48, 0.012, i * 0.52, 1.86, -1.758, 0x7a5a50), b(0.09, 0.012, 0.018, i * 0.52 + 0.1, 1.68, -1.75, 0xd9b064), b(0.012, 0.8, 0.012, i * 0.52, 0.46, -1.505, 0x6a4258)
    b(w + 1.4, 0.02, 0.24, 0, 1.6, -1.88, 0x6a4a40)
    k.add(made('tile'), new T.PlaneGeometry(w + 1.6, 0.62, 16, 4), [0, 1.28, -2.03], 0xe6c8b0, { dim: (x) => lum * (0.34 + 0.5 * exp(-((x / (w * 0.4)) ** 2))) })
    k.lathe('glow', [[0, 0], [0.12, 0], [0.12, 0.3], [0.1, 0.36], [0.02, 0.4], [0, 0.42]], w * 0.02, 0.955, -1.74, dimmed(0xb9bdc4, lum), { seg: 24, dim: (x) => 0.55 + x * 3 })
    b(0.4, 0.3, 0.3, -w * 0.56, 1.11, -1.72, 0xb98a5c), b(0.34, 0.24, 0.28, -w * 0.55, 1.38, -1.72, 0xa87a4e)
    k.lathe('glow', [[0, 0], [0.17, 0], [0.17, 0.012], [0.13, 0.014], [0.13, 0.11], [0, 0.115]], w * 0.42, 0.955, -1.5, dimmed(0xf0dcd0, lum), { seg: 28, dim: (x, y) => 0.6 + y * 3 })
    for (let i = 0; i < 7; i++) k.rod('glow', 0.004, 0.06, w * 0.42 + cos(i * 0.9) * 0.08, 1.1, -1.5 + sin(i * 0.9) * 0.08, dimmed([0xe58ab0, 0x7d74a8, 0xe0b060][i % 3], lum), { seg: 5 })
    k.lathe('glow', [[0, 0], [0.17, 0], [0.18, 0.03], [0, 0.05]], -w * 0.2, 0.7, -0.75, dimmed(0x4a3a50, lum), { seg: 20 }), k.rod('glow', 0.02, 0.7, -w * 0.2, 0.35, -0.75, dimmed(0x8a8f95, lum)), k.sheet(made('plaster'), 12, 8, (u, v) => [-w * 0.2 + (u - 0.5) * 0.4, 0.78 - v * 0.46, -0.55 + 0.02 * sin(u * 17) + 0.05 * sin(v * 3)], 0x4f6a8a, { dim: (x, y) => lum * (0.4 + 0.12 * sin(x * 40) + y * 0.3) })
    for (let i = 0; i < 9; i++) k.lathe('glow', [[0, 0], [0.036, 0], [0.038, 0.17], [0.013, 0.22], [0.013, 0.29], [0, 0.29]], -w * 0.42 + i * 0.13, 0.955, -1.62 + (i % 2) * 0.1, dimmed([0x2f5a3a, 0x7a2a34, 0xc9a24a][i % 3], lum), { seg: 12, dim: (x, y) => 0.5 + y * 2.4 })
    for (let i = 0; i < 10; i++) k.lathe('glow', [[0.02, 0], [0.003, 0.01], [0.003, 0.07], [0.03, 0.1], [0.032, 0.16]], w * 0.16 + (i % 5) * 0.1, 0.955, -1.6 + floor(i / 5) * 0.1, dimmed(0xe9e2ea, lum), { seg: 12, dim: (x, y) => 0.5 + y * 3 })
    for (let i = 0; i < 7; i++) { const x = (i - 3) * (w / 5.4), y = 2.42 - 0.16 * cos((i - 3) * 0.5); k.ball('glow', 0.085, x, y, -1.0 - (i % 2) * 0.24, new T.Color([0xffc070, 0xff8fa8, 0xffe0a0][i % 3]).multiplyScalar(lum * 1.9), { seg: 16, rows: 10, dim: (a, c) => 0.8 + c * 3 }) }
    k.tube('glow', Array.from({ length: 9 }, (_, i) => [(i - 4) * (w / 5), 2.56 - 0.1 * cos((i - 4) * 0.5), -1.1]), 0.004, dimmed(0x3a2a2a, lum), { steps: 24, seg: 4 })
  },
  /** An ordinary bright office in the daytime. */
  office: (k, w, y0, y1, lum) => {
    back(k, w, y0, y1, 2.8, 0xc9d3dc, lum * 0.9, 0x8f98a0)
    const b = lit(k, lum * 0.85)
    for (let r = 0; r < 2; r++) for (let i = -2; i <= 2; i++) { const x = i * 1.7 + r * 0.6, z = -1 - r * 1.1; b(1.4, 0.03, 0.62, x, 0.74, z, 0xe4dccb), b(0.52, 0.32, 0.02, x, 1.04, z - 0.12, 0x23272f), b(0.06, 0.2, 0.04, x, 0.84, z - 0.14, 0x8d9298), b(0.42, 0.55, 0.07, x + 0.12, 0.8, z + 0.44, [0x3f6f7d, 0x7a5a48][(i + r) & 1]) }
    for (const x of [-1.5, 0, 1.5]) k.box('glow', 0.9, 1.25, 0.02, x, 1.65, -2.94, new T.Color(0xd9ecfa).multiplyScalar(lum * 1.5), { r: 0 }), b(0.05, 1.3, 0.04, x, 1.65, -2.9, 0xf0ede4), b(0.98, 0.05, 0.1, x, 1.0, -2.9, 0xf0ede4)
    k.lathe('glow', [[0, 0], [0.13, 0], [0.17, 0.3], [0, 0.3]], w * 0.4, 0, -2.4, dimmed(0xe6e3dc, lum)), Array.from({ length: 14 }, (_, i) => k.ball('glow', 0.15, w * 0.4 + cos(i * 2.4) * 0.2, 0.62 + (i % 5) * 0.16, -2.4 + sin(i * 2.4) * 0.18, dimmed(0x5f8f55, lum), { seg: 8, rows: 6, dim: (x, y) => 0.6 + y * 3 }))
  },
  /** The sister's room or the reception: files, a lamp, somebody's cardigan over the chair. */
  station: (k, w, y0, y1, lum) => {
    back(k, w, y0, y1, 1.7, 0xd9c9a4, lum, 0x7f8a86)
    const b = lit(k, lum)
    b(w + 1.2, 0.04, 0.66, 0, 1.0, -0.56, 0xcfae84), b(w + 1.2, 0.9, 0.03, 0, 0.5, -0.26, 0xa8b4b0)
    for (let s = 0; s < 3; s++) { b(w * 0.62, 0.03, 0.3, -w * 0.16, 1.22 + s * 0.42, -1.7, 0xb98a5c); for (let i = 0; i < 13; i++) (i * 7 + s * 5) % 6 && b(0.055, 0.29, 0.22, -w * 0.44 + i * 0.066, 1.38 + s * 0.42, -1.68, [0x3f7f8c, 0x8a4a3f, 0xd9dcd8, 0x4f6a8a][(i + s) % 4]) }
    b(0.44, 0.52, 0.07, w * 0.26, 1.16, -1.16, 0x3a4a52), k.sheet('glow', 10, 8, (u, v) => [w * 0.26 + (u - 0.5) * 0.5, 1.46 - v * 0.42, -1.1 + 0.02 * sin(u * 14)], dimmed(0xb5566a, lum), { dim: () => 0.85 })
    k.lathe('glow', [[0, 0], [0.07, 0], [0.012, 0.02], [0.01, 0.24]], w * 0.02, 1.02, -0.72, dimmed(0x7a5a30, lum)), k.lathe('glow', [[0.13, 0], [0.075, 0.16]], w * 0.02, 1.24, -0.72, new T.Color(0xffd596).multiplyScalar(lum * 1.9), { seg: 24 })
    k.box('glow', 0.24, 0.17, 0.004, w * 0.26, 1.72, -1.83, dimmed(0xf2ead6, lum), { r: 0 }), k.box('glow', 0.2, 0.26, 0.004, w * 0.4, 1.68, -1.83, dimmed(0xa9c8d0, lum), { r: 0 })
    k.lathe('glow', [[0, 0], [0.036, 0], [0.039, 0.088], [0, 0.088]], -w * 0.24, 1.02, -0.5, dimmed(0xd9654a, lum), { seg: 14 })
  },
  /** Ana's kitchen from the hall: the lamp left on over a cleared table, one chair pulled out. */
  kitchen: (k, w, y0, y1, lum) => {
    back(k, w, y0, y1, 2.2, 0xf2ae5a, lum * 0.8, 0x8f5c34)
    const b = lit(k, lum * 0.8)
    b(w + 2, 0.05, 0.6, 0, 0.92, -2.02, 0x5a3420), b(w + 2, 0.86, 0.5, 0, 0.46, -2.08, 0xb89a58), b(w + 0.4, 0.03, 0.22, 0.34, 1.62, -2.22, 0xb89a58)
    for (let i = -3; i <= 3; i++) b(0.014, 0.7, 0.01, i * 0.42, 0.48, -1.825, 0x8f7840), b(0.1, 0.012, 0.02, i * 0.42 + 0.2, 0.78, -1.82, 0xc9a45a)
    // An enamel kettle: lit from the lamp before it, a bright place on its shoulder, its far side in shade.
    const full = (r) => (x, y, z) => { const t = (z * 0.72 - x * -0.35) / r; return 0.42 + 0.5 * max(0, t) + 1.3 * max(0, t - 0.7) ** 1.5 * (y > 0.05 ? 3 : 0.6) }
    ;[0x8a3a2a, 0xf0cf90, 0x6f8a3a, 0x4a7f9a, 0xf0cf90, 0xb98a3a].forEach((c, i) => k.lathe('glow', [[0, 0], [0.045, 0], [0.048, 0.12], [0.03, 0.14], [0, 0.15]], -0.42 + i * 0.16, 1.635, -2.2, dimmed(c, lum * 0.9), { seg: 28, dim: full(0.046) }))
    k.at(-0.4, 0.945, -1.94, -0.5, () => {
      const blue = dimmed(0x2f5f9a, lum), steel = dimmed(0xb9b4a4, lum), dark = dimmed(0x2a211c, lum)
      k.lathe('glow', [[0, 0], [0.088, 0], [0.098, 0.01], [0.102, 0.035], [0.097, 0.075], [0.08, 0.108], [0.056, 0.128], [0.05, 0.131]], 0, 0, 0, blue, { seg: 40, dim: full(0.1) })
      k.lathe('glow', [[0.057, 0.129], [0.054, 0.136], [0.03, 0.146], [0, 0.149]], 0, 0, 0, blue, { seg: 32, dim: full(0.06) }), k.ball('glow', 0.012, 0, 0.158, 0, dark, { dim: full(0.012) }), k.lathe('glow', [[0.0985, 0.008], [0.1005, 0.014], [0.0985, 0.02]], 0, 0, 0, steel, { seg: 40, dim: full(0.1) })
      k.loft('glow', [[0.085, 0.045, 0.026], [0.12, 0.07, 0.019], [0.143, 0.108, 0.013], [0.158, 0.128, 0.011]].map(([x, y, r]) => Array.from({ length: 16 }, (_, j) => { const a = (j / 16) * PI * 2; return [x + r * 0.7 * cos(a), y - r * 0.55 * cos(a), r * sin(a)] })), blue, { dim: (x, y, z) => 0.55 + z * 16 })
      k.tube('glow', [[-0.075, 0.105, 0], [-0.085, 0.18, 0], [-0.03, 0.226, 0], [0.035, 0.222, 0], [0.078, 0.17, 0], [0.072, 0.11, 0]], 0.0055, steel, { steps: 30, dim: (x, y, z) => 0.7 + z * 60 }), k.rod('glow', 0.011, 0.075, 0, 0.227, 0, dark, { axis: 'x', dim: (x, y, z) => 0.8 + y * 30 })
    })
    // Tiles behind the counter, pans and a cloth on hooks, a calendar, plates put away wet.
    k.add(made('tile'), new T.PlaneGeometry(w + 2, 0.66, 12, 4), [0, 1.27, -2.338], 0xf0dcb0, { dim: (x) => lum * (0.42 + 0.5 * exp(-((x / 1.1) ** 2))) })
    k.rod('glow', 0.007, 1.3, 0.3, 1.5, -2.3, dimmed(0x8a8074, lum), { seg: 6, rz: PI / 2 })
    ;[[0.0, 0.1], [0.24, 0.08], [0.46, 0.065]].forEach(([x, r]) => (k.add(made('plaster'), new T.CircleGeometry(r, 28), [x, 1.42 - r - 0.03, -2.29], 0x9a5a34, { dim: (p, q) => lum * (0.62 + (q - p) * 3) }), k.add('glow', new T.RingGeometry(r * 0.9, r, 28), [x, 1.42 - r - 0.03, -2.288], dimmed(0xe0a060, lum)), b(0.016, 0.1, 0.008, x, 1.45, -2.29, 0x5a4030)))
    k.sheet(made('plaster'), 12, 6, (u, v) => [0.66 + u * 0.24, 1.49 - v * 0.42, -2.27 + 0.014 * sin(u * 16)], 0xe8e0cc, { dim: (x, y) => lum * (0.72 + 0.14 * sin((x - 0.66) * 67)) * (y < 1.2 && y > 1.14 ? 0.55 : 1) })
    hung(k, 'leaf:1', 0.3, 0.4, -1.02, 1.72, -2.33, lum * 0.8)
    for (let i = 0; i < 6; i++) k.lathe('glow', [[0.1, 0], [0.108, 0.006], [0.1, 0.012]], 0.72, 0.95 + i * 0.013, -1.96, dimmed(i % 2 ? 0xf2e6cc : 0xc9d2d4, lum * 0.8), { seg: 24, dim: (x, y, z) => 0.7 + z * 3 })
    b(0.3, 0.05, 0.22, 1.2, 0.965, -1.96, 0x9c6a3e), k.ball('glow', 0.085, 1.2, 1.03, -1.96, dimmed(0xc98a48, lum), { s: [1.4, 0.8, 1], seg: 18, rows: 12, dim: (x, y) => 0.7 + y * 4 })
    b(1.15, 0.04, 0.7, 0.12, 0.76, -1.05, 0xe0984a), b(0.05, 0.74, 0.05, -0.38, 0.37, -0.78, 0xb9854f), b(0.05, 0.74, 0.05, 0.62, 0.37, -0.78, 0xb9854f)
    b(0.4, 0.04, 0.4, -0.72, 0.46, -0.92, 0x9c6a3e), b(0.04, 0.5, 0.36, -0.92, 0.74, -0.92, 0x9c6a3e)
    k.lathe('glow', [[0, 0], [0.036, 0], [0.039, 0.07], [0.034, 0.07], [0, 0.012]], 0.3, 0.78, -0.95, dimmed(0x4a6a9a, lum), { seg: 32, dim: full(0.038) }), k.add('glow', new T.TorusGeometry(0.021, 0.0045, 8, 20), [0.342, 0.817, -0.95], dimmed(0x4a6a9a, lum), { dim: (x, y, z) => 0.7 + z * 60 + y * 9 })
    k.rod('glow', 0.004, 0.75, 0.12, 2.36, -1.05, dimmed(0x2a2420, lum), { seg: 6 })
    k.lathe('glow', [[0.2, 0], [0.17, 0.07], [0.06, 0.15], [0.02, 0.19]], 0.12, 1.8, -1.05, dimmed(0x9a8a4a, lum), { seg: 28, dim: (x, y) => 0.7 + y * 3 })
    k.ball('glow', 0.05, 0.12, 1.82, -1.05, new T.Color(2.6, 1.9, 1.1).multiplyScalar(lum), { seg: 14, rows: 10 })
  },
  /** A corridor going by, with a far window at its end. */
  corridor: (k, w, y0, y1, lum) => {
    back(k, w, y0, y1, 1.5, 0xc9d4d2, lum * 0.9, 0x9fa9a4)
    const b = lit(k, lum)
    b(w + 3, 0.95, 0.01, 0, 0.55, -1.63, 0x7fa39a), b(w + 3, 0.05, 0.03, 0, 1.04, -1.62, 0xe9e3d6)
    b(0.9, 2.1, 0.03, w * 0.2, 1.05, -1.62, 0xcfa877), b(1.02, 0.06, 0.04, w * 0.2, 2.13, -1.62, 0xe9e3d6), b(0.14, 0.6, 0.01, w * 0.2 + 0.26, 1.5, -1.6, 0x8fa8ac)
    k.box('glow', 0.5, 0.02, 1.1, -w * 0.2, 2.72, -0.9, new T.Color(1.4, 1.42, 1.4).multiplyScalar(lum), { r: 0 })
    const door = w * 0.2
    for (const s of [-1, 1]) b(0.07, 2.12, 0.05, door + s * 0.485, 1.06, -1.615, 0xe9e3d6)
    // The door has a wired pane with a lit room behind it, a kick plate, a lever, a closer and a number; a rail runs by for whoever needs it.
    k.add('glow', new T.PlaneGeometry(0.115, 0.56, 1, 8), [door + 0.26, 1.5, -1.594], 0xf4e6c4, { dim: (x, y) => lum * (0.75 + y * 0.8) })
    for (let i = -3; i <= 3; i++) b(0.115, 0.0025, 0.002, door + 0.26, 1.5 + i * 0.075, -1.592, 0x6a7478)
    b(0.86, 0.24, 0.004, door, 0.16, -1.6, 0x8b9498), b(0.13, 0.018, 0.03, door + 0.36, 1.02, -1.585, 0xaeb4b6), b(0.24, 0.05, 0.045, door - 0.28, 2.02, -1.585, 0x9aa2a4)
    b(0.15, 0.09, 0.008, door - 0.2, 1.72, -1.6, 0x35506a), b(0.05, 0.035, 0.004, door - 0.22, 1.72, -1.594, 0xf0f0ea), b(0.03, 0.035, 0.004, door - 0.17, 1.72, -1.594, 0xf0f0ea)
    k.rod(made('wood'), 0.021, w + 3, 0, 0.9, -1.56, dimmed(0xb98a5c, lum), { seg: 10, rz: PI / 2 })
    hung(k, 'leaf:1', 0.4, 0.5, -w * 0.28, 1.66, -1.61, lum)
    // A clock, a hand-gel bottle on its bracket, the shadow line under the ceiling.
    k.add('glow', new T.CircleGeometry(0.14, 32), [-w * 0.02, 2.24, -1.6], dimmed(0xf4f2ea, lum)), k.add('glow', new T.RingGeometry(0.132, 0.152, 32), [-w * 0.02, 2.24, -1.596], dimmed(0x3a4246, lum))
    b(0.008, 0.075, 0.003, -w * 0.02 - 0.012, 2.27, -1.594, 0x22262a), b(0.006, 0.11, 0.003, -w * 0.02, 2.19, -1.594, 0x22262a)
    b(0.09, 0.2, 0.07, -w * 0.52, 1.34, -1.6, 0xe6eaea), b(0.07, 0.09, 0.075, -w * 0.52, 1.32, -1.598, 0x8fb8c4)
    b(w + 3, 0.06, 0.05, 0, 2.7, -1.62, 0xd9d4c8), b(w + 3, 0.09, 0.02, 0, 0.05, -1.615, 0x4a5a58)
  },
}

/**
 * The pieces. Each takes (kit, room, options). `span` gives [half width, from, to] in metres, so that the plainer
 * dressing (radiators, clocks, bins) keeps clear; `hole` cuts the wall behind it.
 */
// How a sheet takes the light: cloth not at all, a bare board as much as it shines. Asked for in the warm-up too, so it is painted once.
const SHEEN = (o) => (o.cloth ? { roughness: 1 } : o.bare ? { roughness: o.shine ?? 0.6 } : {})
const PIECES = {
  frames: { span: (o) => [max(...o.list.map(([x, , w]) => abs(x) + w / 2)) + 0.03, min(...o.list.map(([, y, , h]) => y - h / 2)), 2.2], pictures: (o) => o.list.map((f) => [f[4], f[6]?.given]), make: (k, w, o) => o.list.forEach(([x, y, a, b, name, c, more]) => framed(k, x, y, a, b, name, c, more)) },
  pins: {
    span: (o) => [max(...o.list.map(([x, , w]) => abs(x) + w / 2)) + 0.03, min(...o.list.map(([, y, , h]) => y - h / 2)), 2.2],
    pictures: (o) => o.list.map((f) => [f[4], f[5]?.given]),
    make: (k, w, o) => o.list.forEach(([x, y, a, b, name, more], i) => pinned(k, x, y, a, b, name, { rz: ((i * 37) % 7 - 3) * 0.018, pin: [0xc23f2c, 0x2f6fc0, 0xe0b13c, 0x3c8a5a][i % 4], ...more })),
  },
  /** A rail with pegs and what hangs from them. */
  pegs: {
    span: (o) => [(o.wide ?? o.list.length * 0.32) / 2 + 0.04, 0.72, 1.85],
    make: (k, w, o) => {
      const n = o.list.length, wide = o.wide ?? n * 0.32, Y = o.y ?? 1.72, c = o.c ?? w.home.wood
      for (const [name, x, ink] of o.under ?? []) keep(k, name, x, 0.002, 0.17, ink)
      k.box(w.care ? 'satin' : 'wood', wide, 0.1, 0.022, 0, Y, 0.011, w.care ? 0xdfe3e0 : c, { r: 0.006, seg: 2 })
      if (o.shelf) {
        k.box('wood', wide + 0.06, 0.022, 0.24, 0, Y + 0.12, 0.12, c, { r: 0.006, seg: 2 })
        for (const s of [-1, 1]) k.box('wood', 0.022, 0.13, 0.17, s * (wide / 2 - 0.08), Y + 0.05, 0.09, c)
        o.shelf.forEach(([name, x, ink]) => keep(k, name, x, Y + 0.131, 0.12, ink))
      }
      o.list.forEach((it, i) => {
        const x = -wide / 2 + (wide / n) * (i + 0.5)
        hook(k, x, Y, w.care ? STEEL : BRASS)
        it && WORN[it[0]](k, x, Y - 0.01, it[1])
      })
    },
  },
  /** Boards on brackets: o.rows [y, books?, [[thing, x, colour]…]]. */
  shelves: {
    span: (o) => [(o.wide ?? 1) / 2 + 0.03, min(...o.rows.map((r) => r[0])) - 0.2, max(...o.rows.map((r) => r[0])) + 0.32],
    make: (k, w, o) => {
      const wide = o.wide ?? 1, c = o.c ?? w.home.wood, D = o.deep ?? 0.22, m = o.paint ? 'painted' : 'wood'
      o.rows.forEach(([y, books, list]) => {
        k.box(m, wide, 0.026, D, 0, y - 0.013, D / 2, c, { r: 0.005, seg: 2 })
        if (!o.sides) for (const s of [-1, 1]) k.tube('metal', [[s * (wide / 2 - 0.12), y - 0.17, 0.008], [s * (wide / 2 - 0.12), y - 0.12, 0.034], [s * (wide / 2 - 0.12), y - 0.03, D * 0.75]], 0.006, 0x3a332c, { steps: 12 })
        if (books) k.row(books[0], books[1], y, D - 0.03, 0.28, books[2] ?? WARM, { fill: 0.9, depth: D - 0.06 })
        list.forEach(([name, x, ink, z]) => keep(k, name, x, y, z ?? D / 2, ink))
      })
      if (o.sides) {
        const lo = min(...o.rows.map((r) => r[0])) - 0.04, hi = o.top ?? max(...o.rows.map((r) => r[0])) + 0.34
        for (const s of [-1, 1]) k.box(m, 0.024, hi - lo, D, s * (wide / 2 + 0.01), (hi + lo) / 2, D / 2, c, { r: 0.004 })
        k.box(m, wide + 0.06, 0.026, D + 0.02, 0, hi, D / 2, c, { r: 0.006, seg: 2 }), k.box(m, wide, hi - lo, 0.008, 0, (hi + lo) / 2, 0.004, tint(c, 0.62), { r: 0 })
      }
    },
  },
  /** A window in a side wall, the evening or the garden out of focus behind it. */
  window: {
    span: (o) => [(o.w ?? 1.1) / 2 + 0.3, (o.y ?? [0.95, 2.15])[0] - 0.1, 2.4],
    hole: (o) => [o.w ?? 1.1, ...(o.y ?? [0.95, 2.15])],
    make: (k, w, o) => {
      const W = o.w ?? 1.1, [a, b] = o.y ?? [0.95, 2.15]
      casement(k, W, a, b, o.c ?? 0xe9e2d2, { bars: o.bars ?? [1, 1] })
      // What lies beyond is this place's own view, painted from the modelled one when the room is made ready (sets.js).
      const glazed = new T.MeshBasicMaterial({ color: 0x8a94a0, vertexColors: true })
      glazed.userData.outlook = [W + 1.5, b - a + 1.3]
      k.add(glazed, new T.PlaneGeometry(W + 1.5, b - a + 1.3), [0, (a + b) / 2 + 0.05, -0.75], 0xffffff, { uv: 'keep' })
      // The moon stands so steep to these windows that all it sends through them is a stray blue splinter low on the next wall.
      if (w.scene?.sky === 'night') k.add(stop(), new T.PlaneGeometry(W + 0.5, b - a + 0.5), [0, (a + b) / 2, -0.17])
      for (const [name, x, ink] of o.sill ?? []) keep(k, name, x, a + 0.016, 0.05, ink)
      // Beyond the glass: a ledge with pots, near enough to move against the view.
      if (o.pots !== false && !w.care && !w.office) for (const [x, c] of [[-0.24, 0xb9673f], [0.2, 0xa85a3a]]) THINGS.plantpot(k, x * W, a + 0.02, -0.26, c)
      const cloth = o.cloth ?? new T.Color(w.home.cloth).lerp(new T.Color(0xfff6e6), 0.6)
      if (o.blind) {
        const low = mix(b, a, o.blind)
        for (let y = b - 0.03; y > low; y -= 0.032) k.box('satin', W - 0.1, 0.0022, 0.027, 0, y, -0.045, 0xe6e2d6, { r: 0, rx: 0.5 })
        k.box('satin', W - 0.08, 0.035, 0.04, 0, b - 0.03, -0.045, 0xe6e2d6), k.box('satin', W - 0.1, 0.014, 0.024, 0, low - 0.01, -0.045, 0xe6e2d6)
        k.rod('matte', 0.0012, 0.5, W / 2 - 0.1, b - 0.28, -0.026, 0xf4f1e8, { seg: 4 })
      } else {
        k.rod(w.care ? 'metal' : 'wood', 0.0125, W + 0.62, 0, b + 0.17, 0.09, w.care ? STEEL : w.home.wood, { axis: 'x' })
        for (const s of [-1, 1]) {
          k.ball('metal', 0.022, s * (W / 2 + 0.32), b + 0.17, 0.09, BRASS, { seg: 12, rows: 8 }), k.box('metal', 0.016, 0.03, 0.09, s * (W / 2 + 0.24), b + 0.165, 0.045, BRASS)
          curtain(k, s < 0 ? -W / 2 - 0.29 : W / 2 - 0.05, s < 0 ? -W / 2 + 0.05 : W / 2 + 0.29, b + 0.16, a - 0.34, 0.09, cloth, { folds: 5 })
        }
      }
    },
  },
  /** An inside window: glass between two rooms, the far one lit by itself. */
  glazing: {
    span: (o) => [o.w / 2 + 0.1, o.y[0] - 0.08, o.y[1] + 0.1],
    hole: (o) => [o.w, ...o.y],
    make: (k, w, o) => {
      BEYOND[o.room](k, o.w, o.y[0], o.y[1], o.lum ?? 1)
      casement(k, o.w, o.y[0], o.y[1], o.c ?? 0xe9e2d2, { bars: o.bars ?? [2, 0], sill: !!o.sill })
      for (const [name, x, c] of o.on ?? []) keep(k, name, x, o.y[0] + 0.006, 0.07, c)
      if (o.band) k.box('glass', o.w - 0.1, 0.24, 0.003, 0, mix(o.y[0], o.y[1], 0.42), -0.1, 0xffffff, { r: 0 }), k.box('matte', o.w - 0.1, 0.012, 0.002, 0, mix(o.y[0], o.y[1], 0.42) + 0.13, -0.098, 0xe9f0f0, { r: 0 }), k.box('matte', o.w - 0.1, 0.012, 0.002, 0, mix(o.y[0], o.y[1], 0.42) - 0.13, -0.098, 0xe9f0f0, { r: 0 })
      if (o.blind) for (let y = o.y[1] - 0.04; y > mix(o.y[1], o.y[0], o.blind); y -= 0.034) k.box('satin', o.w - 0.1, 0.0022, 0.028, 0, y, -0.05, 0xd9dcd8, { r: 0, rx: 0.6 })
    },
  },
  /** Where a hand has rested, year after year: the paint darker, a greasy rim, and a few separate touches beside it. */
  worn: {
    span: () => [0.2, 0.8, 1.5],
    make: (k, w, o) => {
      const rubbed = once('mat rubbed', () => new T.MeshStandardMaterial({
        map: paint(192, 192, (c) => {
          const d = c.createImageData(192, 192), touches = [[0.52, -0.5, 0.1], [0.64, -0.3, 0.085], [0.7, -0.08, 0.075], [-0.56, 0.42, 0.09], [0.3, -0.72, 0.08]]
          for (let i = 0; i < 36864; i++) {
            const x = (i % 192) / 95.5 - 1, y = floor(i / 192) / 95.5 - 1, q = Math.hypot(x * 1.25, y) / 0.6 + 0.2 * noise(x * 3 + 5, y * 3) + 0.08 * noise(x * 11, y * 11)
            const rim = Math.exp(-(((q - 0.84) / 0.13) ** 2)), body = min(1, max(0, (1.02 - q) * 5))
            let a = 0.36 * body + 0.12 * rim
            for (const [tx, ty, r] of touches) a = max(a, 0.3 * min(1, max(0, (1 - Math.hypot((x - tx) * 1.2, y - ty) / r) * 3)))
            a *= 0.8 + 0.25 * noise(x * 26, y * 9)
            d.data.set([255, 255, 255, 255 * a], i * 4)
          }
          c.putImageData(d, 0, 0)
        }),
        roughness: 0.6, transparent: true, depthWrite: false, vertexColors: true,
      }))
      k.add(rubbed, new T.PlaneGeometry(0.36, 0.42), [0, o.y, 0.002], new T.Color(w.wall).lerp(new T.Color(0x3a2614), 0.62).multiplyScalar(0.55), { uv: 'keep', rz: 0.12 })
    },
  },
  /** A small lamp on the wall and the light it lays there. */
  sconce: {
    span: () => [0.14, 1.35, 2.1],
    make: (k, w, o) => {
      const Y = o.y ?? 1.78, c = o.c ?? BRASS, power = o.power ?? { day: 0.12, dawn: 0.24, dusk: 0.34, night: 0.5 }[w.scene?.sky ?? 'day']
      glowOn(k, w.wall, 0, Y + 0.12, 2.3, 2.5, power, o.warm)
      k.at(0, Y - 0.06, 0, [0, PI / 2], () => k.lathe('metal', [[0, 0], [0.052, 0], [0.05, 0.012], [0.02, 0.02], [0, 0.021]], 0, 0, 0, c, { seg: 24 }))
      k.tube('metal', [[0, Y - 0.06, 0.018], [0, Y - 0.085, 0.07], [0, Y - 0.05, 0.11], [0, Y + 0.01, 0.115]], 0.006, c, { steps: 16 })
      k.lathe('metal', [[0, 0], [0.026, 0.004], [0.02, 0.018], [0.013, 0.03], [0, 0.03]], 0, Y, 0.115, c, { seg: 18 })
      k.lathe(shadeOf(o.shade ?? 0xf3dcb4), [[0.088, 0.03], [0.055, 0.165]], 0, Y, 0.115, 0xffffff, { seg: 32, dim: (x, y) => 0.75 + 0.5 * Math.exp(-(((y - 0.09) / 0.05) ** 2)) })
      k.ball('glow', 0.022, 0, Y + 0.075, 0.115, new T.Color(2.6, 1.8, 0.95), { seg: 10, rows: 8 })
    },
  },
  /** Where something hung for years: the paint kept its colour, the nail stayed. */
  ghost: {
    span: (o) => [o.w / 2, o.y - o.h / 2, o.y + o.h / 2],
    make: (k, w, o) => {
      const c = new T.Color(w.wall), top = o.y + o.h / 2
      k.box('matte', o.w, o.h, 0.0012, 0, o.y, 0.0004, c.clone().multiplyScalar(1.07), { r: 0 })
      // The outline is dust: heavier along the top, where it settled on the frame.
      for (const s of [-1, 1]) k.box('matte', 0.005, o.h, 0.0014, s * (o.w / 2), o.y, 0.0006, c.clone().multiplyScalar(0.82), { r: 0 }), k.box('matte', o.w, s > 0 ? 0.012 : 0.005, 0.0014, 0, o.y + (s * o.h) / 2, 0.0006, c.clone().multiplyScalar(s > 0 ? 0.74 : 0.84), { r: 0 })
      if (o.nail !== false) k.rod('metal', 0.0022, 0.03, 0, top - 0.05, 0.014, 0x8a8f95, { axis: 'z', seg: 6, rx: -0.25 }), k.box('matte', 0.004, 0.05, 0.0016, 0.004, top - 0.085, 0.0008, c.clone().multiplyScalar(0.7), { r: 0 })
      if (o.pins) {
        // The same holes the pins made when the map hung here; two pins stayed, with an end of red thread and a torn corner of paper.
        const r = seeded('pins' + o.name), at = Array.from({ length: o.pins }, () => [(r() - 0.5) * o.w * 0.8, o.y + (r() - 0.5) * o.h * 0.76])
        at.forEach(([x, y], i) => (i % 4 ? k.rod('matte', 0.0032, 0.0008, x, y, 0.0014, c.clone().multiplyScalar(0.22), { axis: 'z', seg: 8 }) : (k.rod('metal', 0.0014, 0.024, x, y, 0.012, STEEL, { axis: 'z', seg: 5 }), k.ball('gloss', 0.008, x, y, 0.026, [0xc23f2c, 0xe0b13c, 0x3c8a5a][i % 3], { seg: 10, rows: 7 }))))
        const [x, y] = at[0]
        k.tube('linen', [[x, y, 0.018], [x + 0.03, y - 0.1, 0.012], [x + 0.012, y - 0.2, 0.01], [x + 0.05, y - 0.27, 0.008]], 0.0016, 0xb8382e, { steps: 14, seg: 4 })
        for (const s of [-1, 1]) k.box('matte', 0.05, 0.034, 0.0012, s * (o.w / 2 - 0.05), top - 0.045, 0.003, 0xdfe6e4, { r: 0, rz: s * 0.5 }), k.rod('metal', 0.006, 0.002, s * (o.w / 2 - 0.052), top - 0.044, 0.005, BRASS, { axis: 'z', seg: 10 })
      }
    },
  },
  mirror: {
    span: (o) => [(o.w ?? 0.6) / 2 + 0.04, 1.0, 2.1],
    make: (k, w, o) => {
      const W = o.w ?? 0.6, H = o.h ?? 0.9, Y = o.y ?? 1.62, c = o.c ?? w.home.wood
      k.add(silver(w), new T.PlaneGeometry(W, H), [0, Y, 0.012], 0xffffff, { uv: 'keep' })
      for (const s of [-1, 1]) k.box('wood', 0.05, H + 0.1, 0.034, s * (W / 2 + 0.02), Y, 0.017, c, { r: 0.012, seg: 3 }), k.box('wood', W, 0.05, 0.034, 0, Y + s * (H / 2 + 0.02), 0.017, c, { r: 0.012, seg: 3 })
      ;(o.tucked ?? []).forEach(([n, x, y], i) => pinned(k, x, Y + y, 0.1, 0.075, n[0], { given: n[1], pin: null, z: 0.016, rz: (i % 2 ? -1 : 1) * 0.09 }))
      if (o.shelf) k.box('wood', W + 0.14, 0.024, 0.14, 0, Y - H / 2 - 0.1, 0.07, c, { r: 0.006, seg: 2 }), o.shelf.forEach(([n, x, ink]) => keep(k, n, x, Y - H / 2 - 0.088, 0.075, ink))
    },
  },
  /** Cards or drawings pegged to a string. */
  string: {
    span: (o) => [o.w / 2, 1.2, 2.2],
    pictures: (o) => o.list.map((n) => [n[0], n[1]]),
    make: (k, w, o) => {
      const rows = o.rows ?? 1, n = o.n ?? o.list.length, s = o.s ?? 0.2, each = Math.ceil(n / rows)
      for (let r = 0; r < rows; r++) {
        const Y = (o.y ?? 2.0) - r * (s * 1.25 + 0.08), sag = (x) => Y - 0.1 * (1 - (x / (o.w / 2)) ** 2)
        k.tube('linen', Array.from({ length: 9 }, (_, i) => { const x = (i / 8 - 0.5) * o.w; return [x, sag(x), 0.02] }), 0.0022, 0xe6dcc6, { steps: 30, seg: 4 })
        for (const e of [-1, 1]) k.ball('metal', 0.008, (e * o.w) / 2, Y, 0.018, BRASS, { seg: 8, rows: 6 })
        for (let i = 0; i < each && r * each + i < n; i++) {
          const x = ((i + 0.5) / each - 0.5) * (o.w - 0.16), [name, given, wide = 1.28] = o.list[(r * each + i) % o.list.length]
          pinned(k, x, sag(x) - s / 2 + 0.004, s * wide, s, name, { given, pin: null, z: 0.022, rz: (k.r() - 0.5) * 0.09, curl: 0.09 })
          k.box('wood', 0.009, 0.036, 0.011, x, sag(x) - 0.004, 0.03, 0xd9b98a, { r: 0.002 })
        }
      }
    },
  },
  /** One large thing under glass or on canvas: a map with pins, a moon for a child, a hanging carpet. */
  sheet: {
    span: (o) => [o.w / 2 + 0.05, o.y - o.h / 2, o.y + o.h / 2 + 0.05],
    pictures: (o) => [[o.name, o.given, SHEEN(o)]],
    make: (k, w, o) => {
      if (o.cloth) {
        k.sheet(art(o.name, SHEEN(o)), 30, 16, (u, v) => [(u - 0.5) * o.w, o.y + o.h / 2 - v * o.h, 0.02 + 0.008 * sin(u * 15 + 1) * v], 0xffffff, { uv: 'keep' })
        k.rod('wood', 0.013, o.w + 0.14, 0, o.y + o.h / 2 + 0.006, 0.022, w.home.wood, { axis: 'x' })
        for (let i = 0; i < 46; i++) k.rod('wool', 0.0024, 0.06, (i / 45 - 0.5) * (o.w - 0.02), o.y - o.h / 2 - 0.028, 0.026, 0xe0cda0, { seg: 4, rz: (k.r() - 0.5) * 0.3 })
        return
      }
      if (o.bare) k.box('matte', o.w + 0.03, o.h + 0.03, 0.01, 0, o.y, 0.005, o.c ?? 0xd9dcd8, { r: 0.003 }), k.add(art(o.name, SHEEN(o)), new T.PlaneGeometry(o.w, o.h), [0, o.y, 0.0112], 0xffffff, { uv: 'keep' })
      else framed(k, 0, o.y, o.w, o.h, o.name, o.c ?? w.home.wood, { mount: o.mount ?? 0, bar: o.bar ?? 0.03, given: o.given })
      if (o.pins) {
        const r = seeded('pins' + o.name), at = Array.from({ length: o.pins }, () => [(r() - 0.5) * o.w * 0.8, o.y + (r() - 0.5) * o.h * 0.76])
        at.forEach(([x, y], i) => (k.rod('metal', 0.0014, 0.024, x, y, 0.024, STEEL, { axis: 'z', seg: 5 }), k.ball('gloss', 0.008, x, y, 0.038, [0xc23f2c, 0xe0b13c, 0x3c8a5a][i % 3], { seg: 10, rows: 7 }), i && k.tube('linen', [[...at[i - 1], 0.03], [(x + at[i - 1][0]) / 2, (y + at[i - 1][1]) / 2 - 0.012, 0.03], [x, y, 0.03]], 0.0016, 0xb8382e, { steps: 10, seg: 4 })))
      }
      if (o.tray) k.box('metal', o.w * 0.7, 0.012, 0.055, 0, o.y - o.h / 2 - 0.02, 0.03, 0xb9bdc1), [0x2f6fb0, 0xc23f2c, 0x3c8a5a, 0x22242a].forEach((c, i) => k.rod('satin', 0.008, 0.12, -0.24 + i * 0.13, o.y - o.h / 2 - 0.005, 0.034, c, { axis: 'x', seg: 10 })), k.box('matte', 0.12, 0.035, 0.045, 0.34, o.y - o.h / 2 + 0.004, 0.032, 0x3a4450, { r: 0.006 })
    },
  },
  /** Copper and iron over a stretch of tiles, onions and garlic beside them. */
  panrail: {
    span: () => [0.82, 1.02, 2.1],
    make: (k) => {
      const Y = 1.96
      k.rod('metal', 0.0095, 1.5, 0, Y, 0.085, 0x3a3a3c, { axis: 'x' })
      for (const s of [-1, 0, 1]) k.box('metal', 0.02, 0.05, 0.08, s * 0.66, Y, 0.042, 0x3a3a3c)
      ;[[-0.56, 0.135, 0xc9804a], [-0.24, 0.115, 0xc9804a], [0.04, 0.098, 0xb8bcc0], [0.27, 0.085, 0x2c2d30]].forEach(([x, r, c]) => {
        k.tube('metal', [[x, Y - 0.03, 0.09], [x + 0.008, Y + 0.016, 0.09], [x, Y + 0.014, 0.075], [x - 0.006, Y - 0.02, 0.08]], 0.003, IRON, { steps: 10, seg: 5 })
        k.box('metal', 0.022, 0.2, 0.007, x, Y - 0.13, 0.082, c === 0x2c2d30 ? c : 0x6a5a4a, { r: 0.003 })
        k.at(x, Y - 0.22 - r, 0.03, [0, PI / 2], () => (k.lathe('metal', [[0, 0], [r * 0.86, 0], [r * 0.96, 0.008], [r, 0.05], [r + 0.004, 0.052], [r - 0.004, 0.048], [r * 0.9, 0.014], [0, 0.007]], 0, 0, 0, c, { seg: 36, dim: (a, b, d) => (Math.hypot(a, d) < r * 0.7 && b > 0.004 ? 0.55 + 0.2 * noise(a * 40, d * 40) : 1) })))
      })
      const plait = (x, c, n, s) => {
        k.tube('linen', [[x, Y, 0.09], [x, Y - 0.1, 0.07], [x, Y - 0.12 - n * s * 0.72, 0.06]], 0.006, 0xc9b27a, { steps: 12, seg: 5 })
        for (let i = 0; i < n; i++) k.lathe('satin', [[0, 0], [s * 0.5, s * 0.16], [s * 0.62, s * 0.46], [s * 0.42, s * 0.82], [s * 0.1, s * 1.05], [s * 0.06, s * 1.4], [0, s * 1.42]], x + (i % 2 ? 1 : -1) * s * 0.42, Y - 0.2 - i * s * 0.72, 0.075 + (i % 3) * 0.012, c, { seg: 14, rz: (i % 2 ? -1 : 1) * 0.5 })
      }
      plait(0.48, 0xb9703a, 9, 0.058), plait(0.66, 0xeee6d4, 10, 0.042)
    },
  },
  /** Oak boarding to shoulder height, all along a wall except where a door stands. o.skip [centre, half][]. */
  wainscot: {
    span: () => [0, 0, 0],
    make: (k, w, o) => {
      const H = o.h ?? 1.42, c = 0x5e3a22, n = Math.round(o.w / 0.74), t = o.w / n
      const gaps = (o.skip ?? []).map(([m, h]) => [m - h, m + h]).sort((a, b) => a[0] - b[0])
      let x = -o.w / 2
      for (const [a, b] of [...gaps, [o.w / 2, o.w / 2]]) {
        const L = a - x, m = max(1, Math.round(L / t))
        if (L > 0.12) {
          k.box('wood', L, H, 0.014, x + L / 2, H / 2, 0.008, tint(c, 0.82), { r: 0 }), k.box('wood', L, 0.17, 0.034, x + L / 2, 0.085, 0.018, c, { r: 0.006 }), k.box('wood', L, 0.1, 0.03, x + L / 2, H - 0.06, 0.018, c, { r: 0.004 }), k.box('wood', L, 0.036, 0.07, x + L / 2, H + 0.012, 0.035, c, { r: 0.012, seg: 3 }), k.box('wood', L, 0.07, 0.028, x + L / 2, 0.52, 0.016, c, { r: 0.004 })
          for (let i = 0; i <= m; i++) k.box('wood', 0.085, H - 0.1, 0.028, x + min(L - 0.043, max(0.043, (i * L) / m)), H / 2, 0.0165, c, { r: 0.004 })
        }
        x = b
      }
    },
  },
  /** The rail that hands follow along a ward corridor. */
  handrail: {
    span: () => [0, 0, 0],
    make: (k, w, o) => {
      let x = -o.w / 2 + 0.1
      for (const [m, h] of [...(o.skip ?? []).sort((a, b) => a[0] - b[0]), [o.w / 2 - 0.1, 0]]) {
        const L = m - h - x
        if (L > 0.3) {
          k.rod('wood', 0.021, L - 0.05, x + L / 2, 0.93, 0.075, 0xc99a68, { axis: 'x', seg: 16 })
          for (const e of [0, 1]) k.ball('wood', 0.0225, x + 0.025 + e * (L - 0.05), 0.93, 0.075, 0xc99a68, { seg: 12, rows: 8 })
          for (let i = 0, n = max(1, Math.round(L / 1.1)); i <= n; i++) k.tube('metal', [[x + 0.12 + (i * (L - 0.24)) / n, 0.88, 0.004], [x + 0.12 + (i * (L - 0.24)) / n, 0.88, 0.05], [x + 0.12 + (i * (L - 0.24)) / n, 0.912, 0.074]], 0.007, STEEL, { steps: 8 })
        }
        x = m + h
      }
    },
  },
  lockers: {
    deep: 0.47,
    span: (o) => [o.n * 0.17 + 0.02, 0, 1.95],
    make: (k, w, o) => {
      for (let i = 0; i < o.n; i++) {
        const x = (i - (o.n - 1) / 2) * 0.34, c = o.colours[i % o.colours.length]
        k.box('satin', 0.336, 1.8, 0.44, x, 0.98, 0.22, tint(c, 0.8), { r: 0.004 }), k.box('satin', 0.318, 1.74, 0.012, x, 0.98, 0.447, c, { r: 0.005 })
        for (let j = 0; j < 5; j++) k.box('satin', 0.17, 0.007, 0.004, x, 1.62 + j * 0.024, 0.4535, tint(c, 0.4), { r: 0 })
        k.box('metal', 0.018, 0.09, 0.012, x + 0.118, 1.02, 0.458, STEEL), k.page('plain', 0.09, 0.035, x, 1.52, 0.4545)
        if (o.own === i) pinned(k, x - 0.02, 1.32, 0.13, 0.1, 'hills:2', { z: 0.4545, pin: 0x3c8a5a, rz: 0.05 }), pinned(k, x + 0.05, 1.2, 0.1, 0.09, 'drawn:nurse', { z: 0.4555, pin: 0xe0b13c, rz: -0.08 }), k.sheet('linen', 6, 8, (u, v) => [x - 0.09 + u * 0.05, 0.82 - v * 0.18, 0.458], w.home.soft)
      }
      k.box('satin', o.n * 0.34, 0.08, 0.4, 0, 0.04, 0.2, 0x33363b), (o.top ?? []).forEach(([n, x, ink]) => keep(k, n, x, 1.88, 0.22, ink))
    },
  },
  /** Fiddle, mandolin, tambourine, and the pale shape where the guitar belongs. */
  instruments: {
    span: () => [0.95, 1.0, 2.2],
    make: (k) => {
      const body = (x, y, s, waist, c) => {
        const out = (d) => Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * PI * 2, v = cos(a), r = s * (0.62 + 0.09 * -v - waist * Math.exp(-(((v - 0.12) / 0.26) ** 2))); return [x + sin(a) * r * (1 - d * 6), y + v * s * (1 - d * 3), 0] })
        k.loft('gloss', [out(0.004), out(0), out(0), out(0.004)].map((l, i) => l.map(([a, b]) => [a, b, 0.03 + [0, 0.006, 0.038, 0.046][i] * (s / 0.18)])), c, { caps: [0, 1] })
      }
      const neck = (x, y, l, z) => (k.box('wood', 0.026, l, 0.016, x, y + l / 2, z, 0x2a1a14, { r: 0.004 }), k.box('wood', 0.034, 0.09, 0.016, x, y + l + 0.03, z - 0.004, 0x6a3a22, { r: 0.005 }), [-1, 1].forEach((s) => [0, 1].forEach((j) => k.rod('wood', 0.0045, 0.05, x + s * 0.025, y + l + 0.012 + j * 0.034, z - 0.004, 0x1d1210, { axis: 'x', seg: 8 }))), [-1.5, -0.5, 0.5, 1.5].forEach((i) => k.rod('metal', 0.0006, l + 0.24, x + i * 0.0055, y + l / 2 - 0.08, z + 0.013, 0xe6e6e2, { seg: 3 })))
      body(-0.62, 1.42, 0.18, 0.13, 0x9a4a1e), neck(-0.62, 1.57, 0.27, 0.075)
      k.box('wood', 0.045, 0.04, 0.008, -0.62, 1.38, 0.082, 0xd9b98a), [-1, 1].forEach((s) => k.tube('matte', [[-0.62 + s * 0.045, 1.46, 0.0775], [-0.62 + s * 0.037, 1.43, 0.0775], [-0.62 + s * 0.048, 1.39, 0.0775]], 0.0022, 0x120c0a, { steps: 10, seg: 4 }))
      k.tube('wood', [[-0.36, 1.2, 0.03], [-0.345, 1.55, 0.034], [-0.35, 1.9, 0.03]], 0.004, 0x5a2a1a, { steps: 12 }), k.box('linen', 0.002, 0.68, 0.009, -0.338, 1.55, 0.034, 0xf2ead6, { r: 0 })
      body(0.02, 1.42, 0.16, 0, 0xc98a3e), neck(0.02, 1.55, 0.26, 0.07), k.rod('matte', 0.03, 0.002, 0.02, 1.46, 0.0725, 0x1a100c, { axis: 'z', seg: 24 })
      k.at(0.52, 1.62, 0.03, [0, PI / 2], () => (k.lathe('wood', [[0.135, 0], [0.142, 0], [0.142, 0.045], [0.135, 0.045]], 0, 0, 0, 0xb9783a, { seg: 40 }), k.lathe('matte', [[0, 0.043], [0.136, 0.043]], 0, 0, 0, 0xeadfc8, { seg: 40, dim: (x, y, z) => 0.8 + 0.2 * min(1, Math.hypot(x + 0.03, z) * 11) })))
      for (let i = 0; i < 8; i++) k.at(0.52 + cos(i * 0.785 + 0.3) * 0.139, 1.62 + sin(i * 0.785 + 0.3) * 0.139, 0.05, [0, PI / 2, 0], () => k.lathe('metal', [[0, 0], [0.018, 0.002], [0.018, 0.004], [0, 0.005]], 0, 0, 0, BRASS, { seg: 14 }))
      // Each neck rests in a padded yoke just under its head; the bow and the tambourine hang on a pin.
      for (const [x, y, z] of [[-0.62, 1.818, 0.075], [0.02, 1.788, 0.07]]) k.box('wood', 0.07, 0.09, 0.016, x, y - 0.01, 0.008, 0x6a4a30, { r: 0.006, seg: 2 }), k.rod('metal', 0.006, z - 0.03, x, y - 0.016, z / 2 - 0.007, IRON, { axis: 'z', seg: 8 }), k.tube('leather', [[x - 0.02, y + 0.008, z + 0.018], [x - 0.02, y - 0.002, z - 0.012], [x, y - 0.014, z - 0.022], [x + 0.02, y - 0.002, z - 0.012], [x + 0.02, y + 0.008, z + 0.018]], 0.0055, 0x2a211c, { steps: 22, seg: 7 })
      for (const [x, y] of [[-0.35, 1.893], [0.52, 1.748]]) k.rod('metal', 0.004, 0.05, x, y, 0.026, BRASS, { axis: 'z', seg: 8 }), k.ball('metal', 0.007, x, y, 0.052, BRASS, { seg: 8, rows: 6 })
    },
  },
  bunting: {
    span: (o) => [o.w / 2, 1.9, 2.4],
    make: (k, w, o) => {
      const n = Math.round(o.w / 0.17), inks = o.colours ?? [0xd9654a, 0xe9b93c, 0x5f9fc0, 0x86a77a, 0xe58ab0], y = (x) => (o.y ?? 2.3) - 0.14 * (1 - abs(((x / o.w + 0.5) * 2) % 1 * 2 - 1) ** 2)
      k.tube('linen', Array.from({ length: 25 }, (_, i) => { const x = (i / 24 - 0.5) * o.w; return [x, y(x), 0.022] }), 0.003, 0xf0e8d6, { steps: 60, seg: 4 })
      for (const x of [-0.5, 0, 0.5]) k.ball('metal', 0.0085, x * o.w, y(x * o.w), 0.02, BRASS, { seg: 8, rows: 6 })
      for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * o.w; k.sheet('linen', 4, 5, (u, v) => [x + (u - 0.5) * 0.14 * (1 - v), y(x) - v * 0.17, 0.024 + 0.012 * v * sin(i * 2 + u * 3)], inks[i % inks.length]) }
    },
  },
  /** A long rail of clothes. */
  wardrobe: {
    deep: 0.48,
    span: (o) => [o.w / 2 + 0.05, 0, 2.0],
    make: (k, w, o) => {
      const W = o.w, c = o.c ?? w.home.wood
      k.box('wood', W, 0.05, 0.42, 0, 0.12, 0.23, c, { r: 0.008 }), k.box('wood', W + 0.06, 0.035, 0.46, 0, 2.02, 0.23, c, { r: 0.01, seg: 2 }), k.box('wood', W, 1.9, 0.012, 0, 1.07, 0.012, tint(c, 0.45), { r: 0 })
      for (const s of [-1, 1]) k.box('wood', 0.034, 2.0, 0.44, s * (W / 2), 1.0, 0.23, c, { r: 0.006 })
      k.rod('metal', 0.011, W - 0.04, 0, 1.86, 0.2, BRASS, { axis: 'x' })
      o.list.forEach(([kind, more], i) => {
        // The hanger's hook goes over the rail, and the collar sits right beneath it.
        const x = (i - (o.list.length - 1) / 2) * ((W - 0.3) / max(1, o.list.length - 1)), a = 0.95 + 0.12 * sin(i * 3)
        k.tube('metal', [[x, 1.8, 0.2], [x, 1.838, 0.2], [x, 1.852, 0.2145], [x, 1.8735, 0.206], [x, 1.873, 0.192], [x, 1.856, 0.185]], 0.0032, STEEL, { steps: 20, seg: 6 })
        k.at(x - 0.05 * sin(a), 0, 0.2 - 0.05 * cos(a), [a], () => WORN[kind](k, 0, 1.84, more))
      })
      ;(o.low ?? []).forEach(([n, x, ink]) => keep(k, n, x, 0.146, 0.3, ink)), (o.top ?? []).forEach(([n, x, ink]) => keep(k, n, x, 2.04, 0.2, ink))
    },
  },
  /** The porter's own order: each tool on its hook. */
  brooms: {
    span: () => [0.62, 0.1, 2.02],
    make: (k, w) => {
      k.box('satin', 1.1, 0.09, 0.02, 0, 1.62, 0.01, 0xdfe3e0, { r: 0.005 })
      ;[[-0.42, 0x3f7f8c], [-0.16, 0xd9a441]].forEach(([x, c], i) => {
        k.rod('wood', 0.0125, 1.32, x, 1.06, 0.06, 0xc99a62), k.box('satin', 0.03, 0.05, 0.05, x, 1.62, 0.045, IRON)
        k.box('wood', 0.3, 0.035, 0.055, x, 0.4, 0.06, 0x8a5a34, { r: 0.01 })
        for (let j = 0; j < 22; j++) k.box('matte', 0.011, 0.085, 0.045, x - 0.138 + j * 0.0131, 0.342, 0.06, tint(c, 0.8 + k.r() * 0.35), { r: 0, rz: (j / 21 - 0.5) * -0.2 })
      })
      k.box('satin', 0.24, 0.018, 0.2, 0.12, 0.98, 0.05, 0x4a7f9a, { r: 0.006, rx: PI / 2 }), k.box('satin', 0.24, 0.05, 0.02, 0.12, 0.89, 0.06, 0x4a7f9a), k.rod('satin', 0.011, 0.58, 0.12, 1.31, 0.055, 0x4a7f9a)
      // Its handle ends in an eye, and the eye hangs on the hook; so do the cloth and the keys.
      k.add('satin', new T.TorusGeometry(0.02, 0.0065, 8, 20), [0.12, 1.616, 0.057], 0x4a7f9a)
      for (const x of [0.12, 0.33, 0.51]) hook(k, x, 1.645, STEEL)
      WORN.towel(k, 0.33, 1.638, { c: 0xe9e2c8, band: 0x4a7f9a }), WORN.keys(k, 0.51, 1.635, { n: 5 })
      if (w.life === 'samuel') {
        // His own corner of the wall: the week's scores in pencil for one listener, and a card somebody made for him.
        const slip = (x, y, a, b, rz, pin, mat) => { const g = new T.PlaneGeometry(a, b, 5, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.002 + 0.12 * b * max(0, -p.getY(i) / b) ** 2); g.computeVertexNormals(), k.add(mat, g, [x, y, 0.002], 0xffffff, { uv: 'keep', rz }), k.ball('gloss', 0.0075, x, y + b * 0.45, 0.008, pin, { seg: 8, rows: 6 }) }
        slip(-0.3, 1.86, 0.17, 0.235, 0.03, 0x2f6fc0, once('mat scores', () => new T.MeshStandardMaterial({ roughness: 0.95, vertexColors: true, map: paint(384, 512, (c) => {
          const r = seeded('scores')
          c.fillStyle = '#f3ecd6', c.fillRect(0, 0, 384, 512), (c.strokeStyle = 'rgba(90,130,170,.35)'), (c.lineWidth = 2)
          for (let y = 70; y < 512; y += 44) c.beginPath(), c.moveTo(0, y), c.lineTo(384, y), c.stroke()
          c.fillStyle = 'rgba(52,50,54,.88)', c.font = '600 46px "Segoe Print","Comic Sans MS",cursive'
          ;['2 – 1', '0 – 0', '3 – 2', '1 – 1', '4 – 0', '2 – 0'].forEach((t, i) => { c.save(), c.translate(96 + r() * 26, 108 + i * 66), c.rotate((r() - 0.5) * 0.09), c.fillText(t, 0, 0), c.restore() })
          c.strokeStyle = 'rgba(52,50,54,.8)', c.lineWidth = 4, c.beginPath(), c.ellipse(168, 424, 104, 36, -0.05, 0.3, 6.7), c.stroke()
          c.lineWidth = 3, c.beginPath(), c.arc(312, 150, 24, 0, 7), c.stroke(), c.beginPath()
          for (let i = 0; i < 5; i++) { const a = i * 1.2566 - 1.57; c.moveTo(312 + cos(a) * 9, 150 + sin(a) * 9), c.lineTo(312 + cos(a) * 24, 150 + sin(a) * 24) }
          c.stroke(), (c.fillStyle = 'rgba(120,84,44,.2)'), c.fillRect(0, 498, 384, 14)
        }) })))
        slip(-0.02, 1.87, 0.25, 0.18, -0.05, 0xc23f2c, once('mat thanks', () => new T.MeshStandardMaterial({ roughness: 0.85, vertexColors: true, map: paint(512, 368, (c) => {
          c.fillStyle = '#fbf4e2', c.fillRect(0, 0, 512, 368), (c.strokeStyle = '#d9654a'), (c.lineWidth = 9), c.strokeRect(16, 16, 480, 336)
          c.fillStyle = '#2f5f9a', c.textAlign = 'center', c.font = '700 92px "Segoe Print","Comic Sans MS",cursive', c.fillText('Samuel', 256, 146)
          ;[[132, '#e0a03c'], [256, '#d9654a'], [380, '#4a9a6a']].forEach(([x, ink], i) => {
            c.strokeStyle = '#5d8f4a', c.lineWidth = 7, c.beginPath(), c.moveTo(x, 330), c.quadraticCurveTo(x + (i - 1) * 9, 290, x, 246), c.stroke(), (c.fillStyle = ink)
            for (let j = 0; j < 6; j++) c.beginPath(), c.ellipse(x + cos(j * 1.047) * 22, 232 + sin(j * 1.047) * 22, 17, 12, j * 1.047, 0, 7), c.fill()
            c.fillStyle = '#fff0b8', c.beginPath(), c.arc(x, 232, 12, 0, 7), c.fill()
          })
        }) })))
      }
    },
  },
  /** The track and drawn-back curtain beside a bed. */
  wardcurtain: {
    span: (o) => [o.w / 2, 0.3, 2.45],
    make: (k, w, o) => {
      k.rod('metal', 0.012, o.w, 0, 2.38, 0.16, STEEL, { axis: 'x' }), [-1, 1].forEach((s) => k.box('metal', 0.02, 0.02, 0.16, (s * o.w) / 2.05, 2.38, 0.08, STEEL))
      curtain(k, -o.w / 2 + 0.05, -o.w / 2 + 0.05 + o.w * (o.open ?? 0.45), 2.36, 0.36, 0.16, o.c ?? 0x9cc0b8, { folds: 9 })
      for (let i = 0; i < 9; i++) k.add('metal', new T.TorusGeometry(0.018, 0.002, 5, 12), [-o.w / 2 + 0.08 + (i / 8) * o.w * (o.open ?? 0.45), 2.372, 0.16], STEEL, { ry: PI / 2 })
    },
  },
  /** By each resident's door, a small lit case of what they would like you to know. */
  memory: {
    span: () => [0.24, 1.15, 1.9],
    pictures: (o) => o.list.map((n) => [n[0], n[1]]),
    make: (k, w, o) => {
      k.box('wood', 0.44, 0.6, 0.012, 0, 1.52, 0.006, 0x3a2a1e, { r: 0 })
      for (const s of [-1, 1]) k.box('wood', 0.022, 0.62, 0.1, s * 0.22, 1.52, 0.05, 0xb98a5c, { r: 0.003 }), k.box('wood', 0.44, 0.022, 0.1, 0, 1.52 + s * 0.3, 0.05, 0xb98a5c, { r: 0.003 })
      k.box('glass', 0.42, 0.58, 0.003, 0, 1.52, 0.094, 0xffffff, { r: 0 }), k.box('wood', 0.42, 0.012, 0.08, 0, 1.42, 0.05, 0xb98a5c)
      o.list.forEach(([n, given], i) => pinned(k, [-0.1, 0.1, 0][i], [1.7, 1.66, 1.55][i], [0.17, 0.16, 0.18][i], [0.12, 0.2, 0.09][i], n, { given, z: 0.016, rz: (i - 1) * 0.06 }))
      ;(o.things ?? []).forEach(([n, x, y, ink]) => keep(k, n, x, y, 0.05, ink))
    },
  },
  leaflets: {
    span: () => [0.42, 0.95, 1.95],
    make: (k) => {
      k.box('satin', 0.76, 0.92, 0.02, 0, 1.46, 0.01, 0xd9dcd8, { r: 0.004 })
      for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) {
        const x = (i - 2) * 0.146, y = 1.78 - r * 0.3
        for (let j = 0; j < 3; j++) (i * 3 + r + j) % 7 && k.page(['notice', 'poster', 'postcard', 'notice', 'chart'][(i + r) % 5], 0.115, 0.2, x, y - 0.005 * j, 0.03 + j * 0.006, { rx: -0.1, colour: [0xffffff, 0xf4e0d0, 0xd9ecf0][(i + r) % 3] })
        k.box('glass', 0.13, 0.12, 0.003, x, y - 0.07, 0.056, 0xffffff, { r: 0 }), k.box('satin', 0.13, 0.008, 0.045, x, y - 0.13, 0.036, 0xb9bdc1, { r: 0 })
      }
    },
  },
  /** Cables, drivers, a soldering iron, headphones: each outlined where it hangs. */
  pegboard: {
    span: (o) => [o.w / 2 + 0.03, 1.0, 2.1],
    make: (k, w, o) => {
      const W = o.w, H = 0.95, Y = 1.56
      k.box('painted', W, H, 0.012, 0, Y, 0.012, 0xb9b39f, { r: 0.004 })
      const hole = new T.CircleGeometry(0.0055, 6), holes = []
      for (let i = 0; i < W / 0.075 - 1; i++) for (let j = 0; j < 12; j++) holes.push(hole.clone().translate(i * 0.075, j * 0.076, 0))
      k.add('matte', mergeGeometries(holes), [-W / 2 + 0.055, Y - H / 2 + 0.06, 0.0186], 0x3a352c, { uv: 'keep' })
      ;[0x2a2c31, 0x2f6fb0, 0xd9743a].forEach((c, i) => { for (let r = 0; r < 4; r++) k.add('satin', new T.TorusGeometry(0.07 + r * 0.007, 0.0042, 6, 30), [-W / 2 + 0.17 + i * 0.2, Y + 0.24, 0.032 + r * 0.004], c, { rz: r }), k.rod('metal', 0.004, 0.06, -W / 2 + 0.17 + i * 0.2, Y + 0.31, 0.045, STEEL, { axis: 'z', seg: 6 }) })
      for (let i = 0; i < 6; i++) k.rod('gloss', 0.0105, 0.1, W * 0.04 + i * 0.05, Y - 0.16, 0.045, [0xc23f2c, 0xe0b13c, 0x2f6fb0][i % 3], { seg: 12 }), k.rod('metal', 0.0034, 0.12, W * 0.04 + i * 0.05, Y - 0.26, 0.045, STEEL, { seg: 6 })
      k.box('metal', 0.36, 0.014, 0.035, W * 0.04 + 0.125, Y - 0.15, 0.036, IRON)
      k.tube('satin', Array.from({ length: 13 }, (_, i) => [W * 0.32 + cos((i / 12) * PI) * 0.085, Y + 0.19 + sin((i / 12) * PI) * 0.1, 0.06]), 0.009, 0x24262b, { steps: 26 }), [-1, 1].forEach((s) => k.rod('leather', 0.044, 0.036, W * 0.32 + s * 0.088, Y + 0.16, 0.06, 0x3a3d44, { axis: 'x', seg: 20 }))
      k.rod('metal', 0.0045, 0.07, W * 0.32, Y + 0.275, 0.05, STEEL, { axis: 'z', seg: 8 }), k.ball('metal', 0.008, W * 0.32, Y + 0.277, 0.086, STEEL, { seg: 8, rows: 6 })
      k.box('wood', 0.42, 0.018, 0.13, -W * 0.24, Y - 0.27, 0.08, w.home.wood), THINGS.robot(k, -W * 0.36, Y - 0.26, 0.08), THINGS.cube(k, -W * 0.2, Y - 0.26, 0.085)
    },
  },
  /** Bare studs and rafters of an attic wall, and what has been hung between them. */
  studs: {
    span: () => [0, 0, 0],
    make: (k, w, o) => {
      const c = 0x8a6038, n = Math.round(o.w / 0.62)
      for (let i = 0; i <= n; i++) { const x = -o.w / 2 + 0.04 + (i * (o.w - 0.08)) / n; if (!(o.skip ?? []).some(([m, h]) => abs(x - m) < h)) k.box('wood', 0.07, w.h - 0.06, 0.09, x, w.h / 2, 0.046, tint(c, 0.86 + k.r() * 0.28), { r: 0.005 }) }
      if (!o.nobeam) k.box('wood', o.w, 0.1, 0.11, 0, w.h - 0.12, 0.056, c, { r: 0.008 })
    },
  },
  /** A door that was propped open every Sunday: the wedge kicked aside, the arc it wore into the floor, an empty slot where a name was. */
  propped: {
    span: () => [0, 0, 0],
    make: (k) => {
      const worn = once('mat swept', () => new T.MeshStandardMaterial({ map: paint(256, 256, (c) => {
        const r = seeded('swept')
        c.clearRect(0, 0, 256, 256)
        for (let i = 0; i < 70; i++) { const q = 214 + (r() - 0.5) * 44, a = r() * 0.5, b = a + 0.3 + r() * 0.8; c.strokeStyle = r() > 0.4 ? `rgba(70,78,74,${0.06 + r() * 0.16})` : `rgba(250,252,248,${0.08 + r() * 0.2})`; c.lineWidth = 0.7 + r() * 2.6; c.beginPath(), c.arc(0, 256, q, -min(1.5, b), -a), c.stroke() }
      }), transparent: true, depthWrite: false, roughness: 0.75, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2 }))
      k.add(worn, new T.PlaneGeometry(0.98, 0.98).rotateX(-PI / 2), [0.08, 0.004, 0.52], 0xffffff, { uv: 'keep' })
      k.sheet('wood', 1, 1, (u, v) => [0.56 + u * 0.05, 0.004 + 0.036 * v, 0.16 + v * 0.13], 0xb07a4a)
      for (const s of [0, 1]) k.sheet('wood', 1, 1, (u, v) => [0.56 + s * 0.05, 0.004 + 0.036 * v * u, 0.16 + v * 0.13], 0x8a5c36)
      k.sheet('wood', 1, 1, (u, v) => [0.56 + u * 0.05, 0.004 + 0.036 * v, 0.29], 0x7a5030)
    },
  },
  /** Fence pickets waiting to go up, a level, a saw. */
  fence: {
    deep: 0.26,
    span: () => [0.66, 0, 1.7],
    make: (k) => {
      for (let i = 0; i < 6; i++) k.at(-0.42 + i * 0.125, 0, 0.17 - (i % 2) * 0.03, [0, -0.09, (k.r() - 0.5) * 0.05], () => { k.box('wood', 0.09, 1.42, 0.02, 0, 0.71, 0, tint(0xd9b482, 0.85 + k.r() * 0.3), { r: 0.003 }); k.add('wood', new T.CylinderGeometry(0.052, 0.052, 0.02, 3).rotateX(-PI / 2), [0, 1.446, 0], 0xd9b482) })
      k.at(0.42, 0.057, 0.1, [0, -0.06, 0.05], () => (k.box('gloss', 0.055, 0.95, 0.026, 0, 0.42, 0, 0xe0a63a, { r: 0.004 }), [0.2, 0.62].forEach((y) => k.rod('glass', 0.012, 0.045, 0, y, 0.014, 0xd9f08a, { axis: 'x' }))))
      k.at(0.56, 1.24, 0.03, [0, 0, 0.12], () => (k.sheet('metal', 1, 1, (u, v) => [mix(-0.02 - v * 0.045, 0.045, u) , -v * 0.44, 0], 0xb9bec3), k.box('wood', 0.09, 0.12, 0.022, 0.0, 0.05, 0, 0x8a4f2c, { r: 0.012, seg: 2 }), k.tube('leather', [[-0.018, 0.1, 0.012], [-0.012, 0.15, 0.006], [0, 0.174, 0.002], [0.012, 0.15, 0.006], [0.018, 0.1, 0.012]], 0.003, 0x4a3020, { steps: 14, seg: 5 })))
      k.rod('metal', 0.0045, 0.06, 0.54, 1.407, 0.03, IRON, { axis: 'z', seg: 8 }), k.ball('metal', 0.008, 0.54, 1.407, 0.061, IRON, { seg: 8, rows: 6 })
    },
  },
  /** A long-case clock. */
  longclock: {
    deep: 0.29,
    span: () => [0.25, 0, 2.15],
    make: (k, w) => {
      const c = 0x5e3320
      k.box('wood', 0.46, 0.46, 0.24, 0, 0.23, 0.13, c, { r: 0.008 }), k.box('wood', 0.34, 1.02, 0.19, 0, 0.96, 0.11, c, { r: 0.006 }), k.box('wood', 0.46, 0.5, 0.24, 0, 1.72, 0.13, c, { r: 0.008 }), k.box('wood', 0.52, 0.04, 0.28, 0, 1.985, 0.14, c, { r: 0.012, seg: 2 }), k.box('wood', 0.5, 0.035, 0.27, 0, 0.475, 0.135, c, { r: 0.01 })
      k.box('satin', 0.2, 0.8, 0.004, 0, 0.98, 0.206, 0x150d0a, { r: 0 }), k.rod('metal', 0.0035, 0.56, 0.01, 1.06, 0.213, BRASS, { seg: 6 }), k.rod('metal', 0.052, 0.01, 0.012, 0.77, 0.214, BRASS, { axis: 'z', seg: 26 })
      k.rod('gloss', 0.17, 0.008, 0, 1.73, 0.254, 0xefe6cf, { axis: 'z', seg: 44 })
      for (let i = 0; i < 12; i++) k.box('matte', i % 3 ? 0.006 : 0.01, 0.026, 0.001, sin((i * PI) / 6) * 0.143, 1.73 + cos((i * PI) / 6) * 0.143, 0.259, 0x1f1712, { r: 0, rz: (-i * PI) / 6 })
      for (const [a, l, t] of [[-3.5, 0.085, 0.009], [-4.2, 0.125, 0.006]]) k.at(0, 1.73, 0.262, [0, 0, a], () => k.box('matte', t, l, 0.002, 0, l / 2 - 0.012, 0, 0x1f1712, { r: 0 }))
      k.add('metal', new T.TorusGeometry(0.172, 0.006, 8, 44), [0, 1.73, 0.257], BRASS)
    },
  },
  /** Sideboard with glasses, a lamp's pool behind it. */
  sideboard: {
    deep: 0.43,
    span: (o) => [o.w / 2 + 0.03, 0, 1.5],
    make: (k, w, o) => {
      const W = o.w, c = o.c ?? w.home.wood, D = 0.4, n = Math.round(W / 0.45)
      k.box('wood', W, 0.03, D + 0.02, 0, 0.885, D / 2, c, { r: 0.008, seg: 2 }), k.box('wood', W - 0.04, 0.7, D - 0.03, 0, 0.51, D / 2 - 0.01, tint(c, 0.9), { r: 0.004 })
      for (const s of [-1, 1]) for (const z of [0.05, D - 0.05]) k.rod('wood', 0.017, 0.17, s * (W / 2 - 0.08), 0.085, z, c, { top: 0.024 })
      for (let i = 0; i < n; i++) shaker(k, 'wood', (W - 0.08) / n - 0.012, 0.6, ((i + 0.5) / n - 0.5) * (W - 0.08), 0.52, D - 0.008, c), k.ball('metal', 0.012, ((i + 0.5) / n - 0.5) * (W - 0.08) + (i % 2 ? -0.14 : 0.14), 0.56, D + 0.012, BRASS, { seg: 10, rows: 7 })
      o.list.forEach(([name, x, ink, z]) => keep(k, name, x, 0.901, z ?? 0.2, ink))
      if (o.lamp !== undefined) {
        // A small lamp left on for whoever comes in: its light on the wall is painted, like the sconces'.
        glowOn(k, w.wall, o.lamp, 1.32, 2.5, 2.3, 0.62)
        k.lathe('gloss', [[0, 0], [0.056, 0], [0.058, 0.012], [0.03, 0.028], [0.044, 0.075], [0.05, 0.105], [0.036, 0.15], [0.013, 0.17], [0.011, 0.215], [0, 0.215]], o.lamp, 0.9, 0.17, 0xc08a3a, { seg: 28 })
        k.lathe(shadeOf(0xf3dcb4), [[0.115, 0], [0.066, 0.15]], o.lamp, 1.085, 0.17, 0xffffff, { seg: 32, dim: (x, y) => 0.75 + 0.5 * Math.exp(-(((y - 1.145) / 0.05) ** 2)) })
        k.ball('glow', 0.02, o.lamp, 1.14, 0.17, new T.Color(2.6, 1.8, 0.95), { seg: 10, rows: 8 })
      }
    },
  },
  /** Pencil marks up a door frame: a child, year after year. */
  heights: {
    span: () => [0.1, 0.8, 1.9],
    make: (k) => { for (let i = 0; i < 11; i++) k.box('matte', 0.045 + (i % 3) * 0.008, 0.003, 0.001, 0, 0.86 + i * 0.088 - (i ** 1.4) * 0.004, 0.0375, [0x2f3f6a, 0x8a3a30, 0x3a3a3c][i % 3], { r: 0 }), k.box('matte', 0.018, 0.007, 0.001, 0.012, 0.873 + i * 0.088 - (i ** 1.4) * 0.004, 0.0375, 0x5a5a60, { r: 0 }) },
  },
  /** Garden beans and herbs drying in bunches. */
  bunches: {
    span: (o) => [o.w / 2, 1.3, 2.1],
    make: (k, w, o) => {
      k.rod('wood', 0.012, o.w, 0, 2.0, 0.07, 0x9a7048, { axis: 'x' }), [-1, 1].forEach((s) => k.box('metal', 0.014, 0.03, 0.07, s * (o.w / 2 - 0.05), 2.0, 0.035, IRON))
      const n = Math.round(o.w / 0.2)
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) / n - 0.5) * o.w, ink = [0x7f8f5a, 0xa8925a, 0x9a7a9a, 0xb5654a][i % 4]
        for (let j = 0; j < 16; j++) { const a = j * 2.4, s = 0.022 + 0.05 * k.r(); k.tube('matte', [[x, 1.98, 0.07], [x + cos(a) * 0.01, 1.88, 0.07], [x + cos(a) * s, 1.72 - k.r() * 0.08, 0.075 + abs(sin(a)) * s]], 0.0022, 0x8a8455, { steps: 5, seg: 4 }), k.ball('matte', 0.013, x + cos(a) * s, 1.7 - k.r() * 0.1, 0.075 + abs(sin(a)) * s, tint(ink, 0.8 + k.r() * 0.4), { seg: 7, rows: 5, s: [1, 1.7, 1] }) }
        k.add('linen', new T.TorusGeometry(0.014, 0.004, 5, 12), [x, 1.88, 0.07], 0xd9c49a, { rx: PI / 2 }), k.tube('linen', [[x, 1.88, 0.084], [x, 1.985, 0.086], [x, 2.0145, 0.07], [x, 1.985, 0.054], [x, 1.88, 0.056]], 0.0024, 0xd9c49a, { steps: 14, seg: 5 })
      }
    },
  },
  /** Coats of a dozen guests on six hooks. */
  heap: {
    span: () => [0.95, 0.6, 1.95],
    make: (k) => {
      k.box('wood', 1.8, 0.11, 0.024, 0, 1.76, 0.012, 0x6a3a22, { r: 0.006 })
      ;[[-0.72, 0x2c313b], [-0.42, 0x8a3f3f, 'tweed'], [-0.12, 0xb9986a], [0.2, 0x3f5a4a, 'tweed'], [0.5, 0x23262e], [0.76, 0x7a5a78]].forEach(([x, c, m], i) => (hook(k, x, 1.76), WORN.coat(k, x, 1.75, { c, m: m ?? 'wool', long: 0.8 + (i % 3) * 0.1 }), i % 2 && k.at(0, 0, 0.055, 0, () => WORN.scarf(k, x + 0.03, 1.76, { c: [0xd9a441, 0x5f8fa8, 0xb5506b][i >> 1], long: 0.72 }))))
      WORN.hat(k, -0.58, 1.86, { c: 0x3a3230, felt: true }), WORN.hat(k, 0.36, 1.88, { c: 0x6a4a3a, felt: true, band: 0x22242a })
    },
  },
}

// ---------- who hung what ----------
const skins = { ana: '#b98058', peter: '#d3a582', tomas: '#cf9c76', samuel: '#6a4530', nina: '#c08a66', esther: '#8a5a40', david: '#d9ac8a', ibrahim: '#a8744c', ben: '#d6aa8a', julia: '#dcb090', olga: '#dcb394', rosa: '#a06c4a' }
/** Photograph entries: [height, clothes, hair, skirt]. */
const photo = (life, key, where, who, more = {}) => [`snap:${life}:${key}`, { given: { where, who, skin: skins[life], ...more } }]
const pic = (x, y, w, h, [name, more], c, o) => [x, y, w, h, name, c, { ...more, ...o }]
const DARK = '#2a1f1a', GREY = '#b9b4ac', SANDY = '#a8784a'
const BOOKS = [9, 11, 14, 24, 26, 27, 28, 29, 13],
  TOOLS = [24, 25, 26, 27, 28, 29, 30, 19]
const PLAN = {
  ana: [
    [
      ['shelves', 'W', -0.45, { wide: 1.15, deep: 0.17, paint: true, c: 0x9db09a, rows: [[1.42, null, [['jar', -0.46], ['jar', -0.34, 0x8a3a2a], ['jar', -0.22, 0x6f8a3a], ['jar', -0.1, 0xb98a3a], ['tin', 0.1, 0x4a7f9a], ['jug', 0.36, 0x7fa0c8]]], [1.76, null, [['canister', -0.42, 0xe6d9bd], ['canister', -0.26, 0xe6d9bd], ['tin', -0.05, 0x9a3f36], ['plantpot', 0.2], ['bowl', 0.42, 0xb9654a]]]] }],
      ['panrail', 'S', -1.75],
      ['sideboard', 'S', -1.72, { w: 1.15, c: 0xb87f52, list: [['canister', -0.42, 0x4a7a8c], ['bowl', -0.12, 0xe0b060], ['radio', 0.3]] }],
      ['heights', 'S', 0.655],
      ['frames', 'S', 1.95, { list: [pic(-0.34, 1.62, 0.5, 0.36, photo('ana', 'table', 'room', [[0.94, '#9a4a3a', GREY, 1], [1, '#51617d', DARK], [0.8, '#c9853e', DARK, 1], [0.6, '#5f8f6a', DARK]]), 0x8a5a34, { mount: 0.03 }), pic(0.22, 1.78, 0.26, 0.2, photo('ana', 'boy', 'garden', [[0.62, '#3a6fb0', DARK]]), 0xb8904a, { metal: true }), pic(0.22, 1.46, 0.26, 0.3, ['drawn:table'], 0x3a2a20), pic(0.54, 1.62, 0.22, 0.28, photo('ana', 'school', 'steps', [[0.8, '#51617d', DARK]]), 0x8a5a34)] }],
      ['window', 'E', -0.55, { w: 1.1 }],
      ['pegs', 'E', 0.72, { wide: 0.66, list: [['bag', { c: 0xd9c49a }], ['towel', { band: 0xb9654a }]] }],
    ],
    [
      ['pegs', 'W', 0.2, { wide: 1.0, shelf: [['hatbox', -0.3, 0x6f8f86], ['tin', 0.05, 0x9a3f36]], list: [['coat', { c: 0x7a5a48, m: 'tweed' }], ['scarf', { c: 0xb9654a }], ['umbrella', {}], ['bag', {}]] }],
      // Where she stands with the receiver in her hand and does not dial.
      ['worn', 'W', -0.98, { y: 1.1 }],
      ['frames', 'W', 1.0, { list: [pic(0, 1.62, 0.5, 0.64, photo('ana', 'sisters', 'steps', [[0.8, '#d9b45a', DARK, 1], [0.72, '#b5506b', DARK, 1]]), 0x8a5a34, { mount: 0.04 })] }],
      ['ghost', 'W', 1.5, { w: 0.36, h: 0.46, y: 1.62 }],
      ['window', 'W', 2.58, { w: 1.0, y: [0.95, 2.05] }],
      ['sconce', 'S', 1.2],
      ['mirror', 'E', -1.5, { w: 0.5, h: 0.8, shelf: [['bowl', -0.12, 0x7fa0c8], ['photo', 0.14, 'snapshot']] }],
      ['glazing', 'E', 2.0, { w: 1.2, y: [0.9, 2.1], room: 'kitchen', lum: 0.8, bars: [1, 1], sill: true, on: [['plantpot', -0.42], ['jug', 0.4, 0x7fa0c8]] }],
      ['pegs', 'E', 1.0, { wide: 0.4, y: 1.6, list: [['keys', {}], ['keys', { n: 1 }]] }],
      ['sconce', 'E', 2.98],
      ['frames', 'S', -1.05, { list: [pic(0, 1.72, 0.26, 0.2, photo('ana', 'house', 'garden', [[0.7, '#7a5a48', DARK]]), 0x8a5a34), pic(0, 1.42, 0.26, 0.2, photo('ana', 'son', 'sea', [[0.6, '#3a6fb0', DARK], [0.96, '#9a4a3a', DARK, 1]]), 0x3a2a20)] }],
    ],
    null,
  ],
  samuel: [
    [
      ['brooms', 'E', 4.72],
      ['window', 'W', 4.3, { w: 1.3, y: [1.22, 2.2], blind: 0.2 }],
      ['sheet', 'W', 1.75, { name: 'names', w: 0.95, h: 0.68, y: 1.62, bare: true, shine: 0.62, tray: true }],
      ['window', 'E', 2.95, { w: 1.3, y: [1.22, 2.2], blind: 0.3 }],
      ['string', 'W', -0.85, { w: 1.3, s: 0.2, y: 1.95, n: 5, list: [['drawn:lion'], ['poster', undefined, 0.75], ['drawn:boat'], ['sea:3']] }],
      // Mrs Okafor’s tomatoes ripen beside her door; opposite Mr Lindqvist’s, a football scarf, in case he is listening.
      ['window', 'W', -4.4, { w: 1.2, y: [1.22, 2.2], blind: 0.2, sill: [['tomatoes', 0.22], ['tomatoes', -0.12]] }],
      ['pegs', 'E', -2.85, { wide: 0.34, y: 1.75, list: [['scarf', { c: 0x2f5f9a, band: 0xf0ede2 }]] }],
      ['frames', 'E', -1.2, { list: [[0, 1.62, 0.7, 0.5, 'leaf:0', 0xd9b98c, { mount: 0.05 }]] }],
      ['frames', 'S', -1.18, { list: [[0, 1.62, 0.36, 0.5, 'poster', 0xd9b98c]] }],
      ['frames', 'S', 1.18, { list: [[0, 1.62, 0.36, 0.28, 'leaf:2', 0xd9b98c]] }],
      ['rails'],
    ],
    null,
    [
      ['pegs', 'S', -1.55, { wide: 1.5, shelf: [['tin', -0.5, 0x5d86a0], ['shoebox', 0.05], ['tomatoes', 0.5]], list: [['coat', { c: 0x2f4a6a, trim: 0x22364e, long: 0.72 }], ['keys', { n: 6 }], ['coat', { c: 0xd9743a, s: 0.62, buttons: 0xf0e0b0 }], ['satchel', { c: 0x3c8a5a }]] }],
      ['frames', 'S', 0.35, { list: [pic(-0.3, 1.66, 0.42, 0.32, photo('samuel', 'wedding', 'steps', [[1, '#23262e', DARK], [0.94, '#f4ecdc', DARK, 1]]), 0x8a5a34, { mount: 0.03 }), pic(0.16, 1.78, 0.28, 0.21, photo('samuel', 'crew', 'steps', [[1, '#2f5a7a', DARK], [0.95, '#2f5a7a', DARK], [1, '#5f8f8a', GREY], [0.92, '#5f8f8a', DARK, 1]]), 0x3a2a20), pic(0.16, 1.5, 0.28, 0.22, ['drawn:bus'], 0xe0b040)] }],
      ['window', 'E', 0.9, { w: 1.0 }],
      ['pins', 'E', 2.1, { list: [[-0.26, 1.66, 0.3, 0.24, 'drawn:fractions'], [0.12, 1.78, 0.26, 0.2, 'drawn:football'], [0.1, 1.5, 0.24, 0.19, 'drawn:sweep']] }],
      ['sideboard', 'E', -0.75, { w: 1.3, c: 0x9a5f38, list: [['radio', -0.4], ['pots', 0.02, 0xd9d2bc], ['photo', 0.3, 'snapshot'], ['photo', 0.5, 'postcard']] }],
      ['shelves', 'E', -0.75, { wide: 1.2, c: 0xc98f58, rows: [[1.5, null, [['pots', -0.42, 0x4a7a8c], ['pots', -0.16, 0xc9563a], ['pots', 0.1, 0xe0b040], ['jug', 0.38]]]] }],
      ['window', 'W', -0.75, { w: 1.1 }],
      ['shelves', 'W', 2.0, { wide: 0.8, c: 0xc98f58, rows: [[1.45, [-0.36, -0.05], [['trophy', 0.08], ['photo', 0.26, 'snapshot']]]] }],
    ],
  ],
  ibrahim: [
    [
      ['wainscot', 'E', 0, { w: 7.96, skip: [[3, 0.57]] }], ['wainscot', 'W', 0, { w: 7.96 }], ['wainscot', 'S', 0, { w: 8.96, skip: [[0, 0.53]] }], ['wainscot', 'N', 0, { w: 8.96 }],
      ['sheet', 'N', 0, { name: 'scales', w: 0.9, h: 0.9, y: 2.75, bar: 0.06, c: 0x4a2e1c }],
      ['window', 'W', -1.6, { w: 1.3, y: [1.95, 3.3], bars: [1, 2], pots: false, blind: 0.02 }], ['window', 'W', 1.2, { w: 1.3, y: [1.95, 3.3], bars: [1, 2], pots: false, blind: 0.02 }],
      ['frames', 'E', -1.6, { list: [[0, 2.2, 0.62, 0.82, 'judge:1', 0xb8904a, { metal: true, bar: 0.05 }]] }], ['frames', 'E', 0, { list: [[0, 2.2, 0.62, 0.82, 'judge:2', 0xb8904a, { metal: true, bar: 0.05 }]] }], ['ghost', 'E', 1.45, { w: 0.7, h: 0.9, y: 2.2 }],
      ['sconce', 'S', -1.5, { y: 2.1, power: 0.7 }], ['sconce', 'S', 1.5, { y: 2.1, power: 0.7 }],
      ['shelves', 'S', -3.1, { wide: 1.7, c: 0x5e3a22, sides: true, top: 2.72, rows: [[1.5, [-0.8, 0.8, LEATHER], []], [1.9, [-0.8, 0.8, LEATHER], []], [2.3, [-0.8, 0.5, LEATHER], []]] }],
      ['shelves', 'S', 3.1, { wide: 1.7, c: 0x5e3a22, sides: true, top: 2.72, rows: [[1.5, [-0.8, 0.8, LEATHER], []], [1.9, [-0.8, 0.2, LEATHER], [['binders', 0.4]]], [2.3, [-0.8, 0.8, LEATHER], []]] }],
    ],
    [
      ['glazing', 'S', -0.9, { w: 1.9, y: [1.22, 2.15], room: 'station', lum: 1.1, blind: 0.25 }],
      ['pins', 'S', 1.75, { list: [[-0.3, 1.62, 0.42, 0.58, 'poster'], [0.24, 1.72, 0.36, 0.28, 'drawn:hands'], [0.24, 1.4, 0.3, 0.22, 'drawn:train']] }],
      ['window', 'W', 0.95, { w: 1.2, y: [1.4, 2.25], bars: [2, 0], blind: 0.02 }],
      ['shelves', 'W', -1.05, { wide: 1.3, deep: 0.2, c: 0xc9a878, rows: [[1.52, [-0.6, 0.3, FULL], [['blocks', 0.42]]]] }],
      ['string', 'E', -0.4, { w: 1.5, s: 0.22, y: 1.98, list: [['drawn:rainbow'], ['drawn:birds'], ['certificate'], ['drawn:kite']] }],
    ],
    [
      ['sheet', 'S', -1.55, { name: 'cities', w: 1.25, h: 0.85, y: 1.62, c: 0x7a4a2e }],
      ['pegs', 'S', 0.55, { wide: 2.1, shelf: [['blankets', -0.72], ['roll', -0.1], ['slippers', 0.42, 0x7a3f3a], ['slippers', 0.68, 0x3a5a6a], ['slippers', 0.92, 0x9a7a3a]], list: [['coat', { c: 0x6d5a48, m: 'tweed' }], ['coat', { c: 0x3f5a6a, s: 0.9 }], ['coat', { c: 0xb0503a, s: 0.62, buttons: 0xf0e0b0 }], ['scarf', { c: 0x3a3f75 }], ['keys', { n: 7 }], ['bag', {}]] }],
      ['frames', 'W', -0.75, { list: [pic(-0.34, 1.6, 0.4, 0.3, photo('ibrahim', 'table', 'room', [[1, '#4a4a58', GREY], [0.9, '#8a5a3a', DARK, 1], [0.95, '#3f6a5a', DARK], [0.6, '#b5506b', DARK, 1]]), 0x7a4a2e, { mount: 0.03 }), pic(0.12, 1.78, 0.28, 0.2, photo('ibrahim', 'two', 'steps', [[0.98, '#5a6a8a', DARK], [0.9, '#d9b45a', DARK, 1]]), 0xb8904a, { metal: true }), pic(0.12, 1.5, 0.28, 0.2, photo('ibrahim', 'family', 'street', [[1, '#6a4a3a', DARK], [0.9, '#3a6f7a', DARK, 1], [0.5, '#c9563a', DARK], [0.42, '#e0b040', DARK]]), 0x3a2a20), pic(0.46, 1.64, 0.24, 0.32, photo('ibrahim', 'one', 'street', [[1, '#8a3f3f', DARK]]), 0x7a4a2e)] }],
      ['frames', 'E', -1.45, { list: [[0, 1.6, 0.3, 0.4, 'drawn:door', 0x7a4a2e]] }],
      ['window', 'E', 1.5, { w: 1.0 }],
    ],
  ],
  peter: [
    [
      ['glazing', 'S', -0.7, { w: 3.6, y: [0.95, 2.5], room: 'floor', lum: 1, bars: [2, 0], c: 0x3a4450, band: true }],
      ['frames', 'S', 2.55, { list: [[0, 1.62, 0.84, 0.52, 'plan', 0x23272f, { mount: 0.05, metal: true }]] }],
      ['window', 'W', 1.25, { w: 1.6, y: [1.0, 2.3], bars: [1, 0], c: 0x3a4450 }],
      ['shelves', 'W', -0.95, { wide: 1.0, c: 0x4a2f20, rows: [[1.3, null, [['model', -0.14], ['helmet', 0.33]]], [1.86, [-0.46, 0.1], [['award', 0.24], ['trophy', 0.38]]]] }],
      ['frames', 'E', -1.05, { list: [[-0.3, 1.62, 0.5, 0.34, 'wing', 0x23272f, { mount: 0.04, metal: true }], [0.24, 1.62, 0.34, 0.26, 'certificate', 0xb08d4a, { metal: true }]] }],
      ['frames', 'N', 0, { list: [[0, 2.35, 1.0, 0.5, 'plan', 0x23272f, { metal: true }]] }],
    ],
    [
      // Every fortnight another arrangement came, and nobody liked to throw the last ones out.
      ['window', 'W', 4.35, { w: 1.2, y: [1.22, 2.2] }],
      ['window', 'E', 0.6, { w: 1.3, y: [1.22, 2.2], sill: [['spent', 0.16], ['spent', -0.2, 0xb9a878]] }],
      ['propped', 'E', -4.4],
      ['frames', 'W', 2, { list: [[0, 1.68, 0.9, 0.62, 'hills:3', 0xb98a5c, { mount: 0.05 }]] }],
      ['frames', 'W', -0.6, { list: [[0, 1.9, 0.6, 0.44, 'sea:4', 0xb98a5c, { mount: 0.04 }]] }],
      ['frames', 'E', -1.4, { list: [[0, 1.65, 0.8, 0.56, 'wheat:2', 0xb98a5c, { mount: 0.05 }]] }],
      ['memory', 'E', -3.4, { list: [photo('peter', 'boy', 'garden', [[0.98, '#5a6470', GREY], [0.6, '#b04a3a', SANDY]]), ['wing'], ['skyline']], things: [['mug', 0.04, 1.43, 0x5a6f86]] }],
      ['memory', 'W', -3.7, { list: [photo('peter', 'neighbour', 'sea', [[0.95, '#d9b45a', GREY, 1]]), ['leaf:1'], ['drawn:dog']], things: [['yarn', 0.05, 1.43]] }],
      ['frames', 'S', -1.1, { list: [[0, 1.62, 0.4, 0.3, 'leaf:2', 0xb98a5c]] }],
      ['frames', 'S', 1.1, { list: [[0, 1.62, 0.4, 0.3, 'leaf:0', 0xb98a5c]] }],
      ['rails'],
    ],
    [
      ['glazing', 'S', -0.4, { w: 1.9, y: [1.22, 2.2], room: 'corridor', lum: 0.9, bars: [1, 0], blind: 0.24 }],
      ['frames', 'S', 1.75, { list: [[0, 1.65, 0.5, 0.66, 'leaf:1', 0xd9b98c, { mount: 0.06 }]] }],
      ['wardcurtain', 'W', -1.1, { w: 2.2, open: 0.36, c: 0xa9bccb }],
      ['frames', 'W', 0.95, { list: [[0, 1.65, 0.95, 0.66, 'sea:4', 0xd9b98c, { mount: 0.05 }]] }],
      ['pegs', 'E', 0.35, { wide: 0.6, list: [['coat', { c: 0x23282f, long: 1.0 }], ['scarf', { c: 0x4b5a70, band: 0x8b929c }]], under: [['shoes', -0.17, 0x1c1614], ['shut', 0.2]] }],
      ['window', 'E', -0.95, { w: 1.1, y: [1.22, 2.2] }],
    ],
  ],
  tomas: [
    [
      ['instruments', 'S', -0.35],
      ['sheet', 'S', 1.9, { name: 'weddings', w: 1.35, h: 0.95, y: 1.6, c: 0x9a6340 }],
      ['pins', 'S', -2.35, { list: [[-0.28, 1.62, 0.44, 0.62, 'gig'], [0.24, 1.7, 0.4, 0.55, 'playbill']] }],
      ['window', 'W', 1.15, { w: 1.2 }],
      ['pegs', 'W', -0.35, { wide: 1.15, list: [['coat', { c: 0x1f2126, trim: 0x3a2630 }], ['hat', { c: 0x2a2624, felt: true, band: 0x8a3f3f }], ['scarf', { c: 0x8a3f3f, band: 0xc79a4a }]] }],
      ['frames', 'W', -1.3, { list: [pic(0, 1.7, 0.46, 0.34, photo('tomas', 'band', 'stage', [[1, '#8a3f3f', DARK], [0.98, '#2f4a6a', SANDY], [0.94, '#d9b45a', DARK, 1], [1.02, '#3f5a4a', DARK]]), 0x3a2a20)] }],
      ['window', 'E', 0.1, { w: 1.2 }],
      ['shelves', 'W', 2.5, { wide: 0.8, rows: [[1.5, null, [['records', -0.2], ['trophy', 0.14], ['tin', 0.3, 0x8a3f3f]]]] }],
    ],
    [
      ['window', 'S', 0.2, { w: 0.9, y: [0.95, 2.05] }],
      ['sheet', 'S', -1.32, { name: 'stars', w: 1.25, h: 0.78, y: 1.55, bare: true }],
      ['bunting', 'S', 0, { w: 4.1, y: 2.38 }],
      ['sheet', 'S', 1.09, { name: 'growth', w: 0.17, h: 0.95, y: 1.28, bare: true, c: 0xd9a85c }],
      ['pegs', 'E', 0.35, { wide: 0.96, y: 1.6, c: 0xe9e1d0, list: [['dress', { c: 0xd9a441, long: 0.62 }], ['satchel', { c: 0x7a5a9a }], ['coat', { c: 0xc9563a, s: 0.66, buttons: 0xf6e0b0 }]] }],
      ['frames', 'W', -0.75, { list: [[-0.36, 1.55, 0.42, 0.33, 'drawn:guitar', 0xe0b040], pic(0.12, 1.72, 0.3, 0.22, photo('tomas', 'lena', 'garden', [[1, '#59708c', DARK], [0.6, '#e0a040', DARK, 1]]), 0xf0ece2), [0.12, 1.42, 0.3, 0.23, 'drawn:cat', 0x8fb0c8]] }],
      ['shelves', 'E', -0.75, { wide: 0.7, paint: true, c: 0xe9e1d0, rows: [[1.45, [-0.33, 0.05, BOOKS], [['bear', 0.2]]]] }],
    ],
    [
      ['attic'],
      ['wardrobe', 'S', -1.5, { w: 1.3, c: 0x7a4a2c, list: [['coat', { c: 0x6a1f2a, trim: 0xc79a4a, buttons: 0xe0b040, long: 0.76 }], ['coat', { c: 0x22252c }], ['dress', { c: 0x4f6a8a }], ['coat', { c: 0x8a7a5a, m: 'tweed' }]], low: [['shoes', -0.36], ['hatbox', 0.24, 0x8a3f3f]], top: [['shoebox', -0.36], ['hatbox', 0.24, 0x59708c]] }],
      ['window', 'S', 0.1, { w: 0.9, y: [0.95, 1.85] }],
      ['frames', 'E', -1.55, { list: [[0, 1.5, 0.42, 0.58, 'gig', 0x3a2a20]] }],
      ['window', 'E', -0.2, { w: 0.9, y: [0.95, 1.85] }],
      ['frames', 'S', 1.6, { list: [[0, 1.5, 0.42, 0.58, 'playbill', 0x3a2a20]] }],
      ['shelves', 'W', -0.45, { wide: 1.1, c: 0x8a6038, rows: [[1.18, null, [['records', -0.36], ['shoebox', 0.0], ['tin', 0.34, 0x4f6a8a]]], [1.58, [-0.5, -0.1], [['radio', 0.14], ['trophy', 0.42]]]] }],
      ['frames', 'W', 0.72, { list: [pic(0, 1.5, 0.44, 0.33, photo('tomas', 'young', 'stage', [[1, '#c9563a', DARK]]), 0x5a3a26)] }],
      ['pegs', 'W', 1.55, { wide: 1.0, y: 1.6, c: 0x8a6038, list: [['hat', { c: 0x3a2a24, felt: true, band: 0xc79a4a }], ['scarf', { c: 0x8a3f3f, band: 0xc79a4a }], ['bag', { c: 0x9a7a4a }]] }],
    ],
  ],
  nina: [
    [
      ['glazing', 'S', 0.7, { w: 3.2, y: [0.95, 2.45], room: 'party', lum: 0.85, bars: [2, 0], c: 0xe9e6ea }],
      ['sheet', 'S', -2.35, { name: 'seating', w: 0.95, h: 0.68, y: 1.62, bare: true, tray: true, shine: 0.62 }],
      ['pins', 'W', -0.95, { list: [[-0.52, 1.8, 0.24, 0.18, 'sea:1'], [-0.22, 1.78, 0.26, 0.2, 'street:3'], [0.1, 1.82, 0.22, 0.17, 'leaf:1'], [0.4, 1.78, 0.26, 0.2, 'abstract:1'], [-0.44, 1.5, 0.3, 0.23, 'fruit:2'], [-0.08, 1.48, 0.24, 0.32, 'leaf:2'], [0.26, 1.5, 0.28, 0.21, 'city:4'], [0.55, 1.5, 0.18, 0.24, 'wheat:1']] }],
      ['window', 'W', 1.3, { w: 1.4 }],
      ['pegs', 'E', 1.02, { wide: 0.7, c: 0xe0bd92, list: [['passes'], ['coat', { c: 0xb5506b, long: 0.9 }]] }],
      ['sheet', 'E', -1.5, { name: 'abstract:1', w: 1.0, h: 0.72, y: 1.66, c: 0xf0ece6 }],
    ],
    [
      ['window', 'S', 0, { w: 1.3 }],
      ['frames', 'W', -1.0, { list: [[-0.3, 1.6, 0.42, 0.56, 'leaf:1', 0x23242c, { mount: 0.07, metal: true }], [0.3, 1.6, 0.42, 0.56, 'leaf:2', 0x23242c, { mount: 0.07, metal: true }]] }],
      ['pegs', 'W', 0.15, { wide: 0.7, y: 1.66, c: 0x23242c, list: [['passes'], ['coat', { c: 0x2a2c3a, long: 0.72 }]] }],
      ['mirror', 'E', -1.05, { w: 0.5, h: 1.1, y: 1.5, c: 0x23242c }],
      ['ghost', 'W', 1.2, { w: 0.5, h: 0.4, y: 1.62 }],
    ],
    null,
  ],
  esther: [
    [
      ['glazing', 'S', -1.9, { w: 2.2, y: [1.22, 2.2], room: 'station', lum: 0.62, bars: [1, 0], blind: 0.18 }],
      ['sheet', 'S', 1.35, { name: 'names', w: 0.95, h: 0.68, y: 1.62, bare: true, tray: true, shine: 0.62 }],
      ['frames', 'S', 2.8, { list: [[0, 1.62, 0.5, 0.66, 'poster', 0xd9b98c]] }],
      ['wardcurtain', 'W', -1.6, { w: 2.5, open: 0.3, c: 0x9cc0c4 }],
      ['wardcurtain', 'E', -1.6, { w: 2.5, open: 0.55, c: 0x9cc0c4 }],
      ['window', 'W', 1.1, { w: 1.2, y: [1.22, 2.2], blind: 0.35 }],
      ['frames', 'E', 0.22, { list: [[0, 1.64, 0.85, 0.6, 'wheat:2', 0xd9b98c, { mount: 0.05 }]] }],
    ],
    [
      ['lockers', 'S', -0.55, { n: 5, colours: [0x7fa0a4, 0x86a890, 0x7fa0a4, 0xd9b870, 0x7fa0a4], own: 3, top: [['hatbox', -0.5, 0xd9654a], ['plantpot', 0.1], ['shoebox', 0.55]] }],
      ['pegs', 'S', 1.55, { wide: 0.7, list: [['coat', { c: 0x4f7f8a, long: 0.8 }], ['bag', { c: 0xe6c25a }]] }],
      ['window', 'W', 0.8, { w: 1.05, y: [1.22, 2.1] }],
      ['pins', 'W', -0.8, { list: [[-0.36, 1.68, 0.34, 0.26, 'hills:2'], [0.02, 1.76, 0.28, 0.2, 'drawn:sunflower'], [0.36, 1.66, 0.26, 0.36, 'poster'], [0.0, 1.48, 0.26, 0.2, 'leaf:0']] }],
      ['shelves', 'E', 0.05, { wide: 0.95, deep: 0.17, c: 0xd0a070, rows: [[1.42, null, [['mug', -0.38, 0xd9654a], ['mug', -0.24, 0xe6c25a], ['mug', -0.1, 0x5c8f6b], ['mug', 0.05, 0xf0ece2], ['mug', 0.2, 0x4f7f9a], ['tin', 0.37, 0x5c8f6b]]], [1.76, null, [['plantpot', -0.3], ['jar', -0.05], ['jar', 0.08], ['canister', 0.28, 0xe6c25a]]]] }],
    ],
    null,
  ],
  david: [
    [
      ['pegboard', 'S', 1.1, { w: 1.5 }],
      ['shelves', 'S', -1.0, { wide: 1.3, deep: 0.36, rows: [[1.3, null, [['computer', -0.42], ['computer', 0.02, 0xb9bcae], ['robot', 0.4], ['cube', 0.55]]], [1.86, [-0.62, 0.2, TOOLS], [['globe', 0.42]]]] }],
      ['sheet', 'E', -0.55, { name: 'sketch', w: 1.15, h: 0.68, y: 1.55, bare: true, tray: true, shine: 0.62 }],
      ['window', 'W', 1.0, { w: 0.95 }],
      ['sconce', 'W', 1.98, { y: 1.7 }],
    ],
    [
      ['glazing', 'S', -0.7, { w: 3.6, y: [0.95, 2.4], room: 'office', lum: 0.8, bars: [2, 0], band: true, c: 0x4a5866 }],
      ['pins', 'S', 2.3, { list: [[-0.22, 1.64, 0.32, 0.41, 'month'], [0.22, 1.7, 0.34, 0.26, 'drawn:rocket'], [0.2, 1.42, 0.2, 0.15, 'forest:9']] }],
      ['window', 'W', 1.5, { w: 1.2, y: [1.0, 2.2], c: 0x4a5866, blind: 0.15 }],
      ['sheet', 'W', -0.5, { name: 'incident', w: 1.7, h: 0.88, y: 1.55, bare: true, tray: true, shine: 0.62 }],
      // What he brought down with him from his own desk: his coat, his bag, the robot. The mug from home stands on the table (review).
      ['pegs', 'E', -0.32, { wide: 1.15, y: 1.6, c: 0x4a5866, shelf: [['robot', -0.4], ['cube', -0.18], ['photo', 0.4, 'snapshot']], list: [['coat', { c: 0x3f6f7d }], ['scarf', { c: 0x7f8a94, band: 0x43b0a8 }], ['bag', { c: 0x4a5866 }]] }],
    ],
    null,
  ],
  ben: [
    [
      ['sheet', 'S', -0.75, { name: 'map', w: 1.35, h: 0.93, y: 1.6, pins: 9, c: 0x7a5232 }],
      ['longclock', 'S', -2.1],
      ['window', 'S', 1.3, { w: 1.2 }],
      ['window', 'W', 1.45, { w: 0.95 }],
      ['frames', 'N', -1.75, { list: [pic(0, 1.62, 0.3, 0.4, photo('ben', 'two', 'garden', [[1, '#5a6b55', SANDY], [0.92, '#8a7fae', '#9a6a3a', 1]]), 0x7a5232)] }],
      ['frames', 'E', 0.6, { list: [[-0.14, 1.72, 0.44, 0.32, 'forest:3', 0x7a5232, { mount: 0.03 }], [0.24, 1.44, 0.26, 0.2, 'hills:2', 0x3a2a20], [-0.18, 1.4, 0.34, 0.24, 'route', 0x3a2a20]] }],
      ['pegs', 'N', -2.5, { wide: 0.5, list: [['stick'], ['hat', { c: 0x8a7a5a, felt: true, band: 0x4a3a2a }]] }],
    ],
    [
      ['window', 'W', 3.4, { w: 1.1 }],
      ['frames', 'W', 2.06, { list: [pic(-0.3, 1.62, 0.4, 0.3, photo('ben', 'walk', 'garden', [[1, '#5a6b55', SANDY], [0.92, '#8a7fae', '#9a6a3a', 1]]), 0x7a5232, { mount: 0.03 }), pic(0.14, 1.78, 0.26, 0.2, photo('ben', 'sea', 'sea', [[0.92, '#d9b45a', '#9a6a3a', 1]]), 0xb8904a, { metal: true }), [0.14, 1.48, 0.26, 0.2, 'forest:4', 0x3a2a20]] }],
      ['pegs', 'E', 2.55, { wide: 1.1, list: [['coat', { c: 0x5a6b55, m: 'tweed' }], ['stick'], ['coat', { c: 0x8a7fae, s: 0.94, long: 0.96, m: herring() }]] }],
      ['mirror', 'E', -0.5, { w: 0.46, h: 0.7, shelf: [['bowl', -0.1, 0x8a7fae], ['photo', 0.12, 'snapshot']] }],
      ['window', 'E', 1.1, { w: 1.0, y: [1.0, 2.1] }],
      ['sconce', 'W', -0.15],
      ['frames', 'W', -1.2, { list: [[0, 1.65, 0.72, 0.5, 'hills:7', 0xb8904a, { metal: true }]] }],
      ['window', 'W', -2.45, { w: 0.86, y: [1.0, 2.15] }],
      ['frames', 'S', -1.05, { list: [[0, 1.62, 0.3, 0.4, 'leaf:2', 0x7a5232]] }],
    ],
    [
      ['window', 'W', 1.45, { w: 0.95 }],
      ['ghost', 'W', -0.05, { w: 1.24, h: 2.18, y: 1.09, nail: false }],
      ['frames', 'W', -0.05, { list: [[0, 1.6, 0.34, 0.26, 'route', 0x3a2a20]] }],
      ['ghost', 'S', -0.75, { w: 1.41, h: 0.99, y: 1.6, name: 'map', pins: 9 }],
      ['longclock', 'S', -1.85],
      ['window', 'S', 1.75, { w: 1.2 }],
      ['fence', 'S', 0.42],
      ['pegs', 'E', 0.45, { wide: 0.7, list: [['coat', { c: 0x5a6b55, m: 'tweed' }], ['stick']] }],
    ],
  ],
  julia: [
    [
      ['heap', 'W', 1.25],
      ['window', 'W', -0.66, { w: 0.9 }],
      ['frames', 'S', 0.5, { list: [[-0.62, 1.62, 0.52], [-0.04, 1.74, 0.4], [0.5, 1.66, 0.46], [-0.04, 1.36, 0.34]].map(([x, y, a], i) => pic(x, y, a, a * 0.73, photo('julia', 'party' + i, ['room', 'garden', 'stage', 'room'][i], [[[0.96, '#c9563a', '#7a4a2a', 1], [1, '#33405a', DARK], [0.95, '#d9a441', GREY, 1], [1, '#5f7a5a', DARK]], [[0.96, '#b5506b', '#7a4a2a', 1], [0.94, '#4f8f8a', DARK, 1]], [[0.98, '#d9a441', '#7a4a2a', 1], [1, '#23262e', GREY], [0.94, '#7a5a78', SANDY, 1]], [[0.96, '#3f6a8a', '#7a4a2a', 1], [1, '#8a5a3a', DARK], [0.96, '#c98a4a', DARK]]][i]), [0xb8904a, 0x4a2f20, 0xb8904a, 0x4a2f20][i], { metal: i % 2 === 0, mount: i ? 0 : 0.03 })) }],
      ['mirror', 'S', -1.9, { w: 0.95, h: 0.75, y: 1.62, c: 0xb9853e, tucked: [[photo('julia', 'party1', 'garden', [[0.96, '#b5506b', '#7a4a2a', 1], [0.94, '#4f8f8a', DARK, 1]]), -0.36, -0.28]] }],
      ['sconce', 'S', -2.85], ['sconce', 'S', 2.1],
      ['sideboard', 'E', -0.35, { w: 1.7, list: [['bottles', -0.5], ['decanter', -0.12], ['glasses', 0.16], ['vase', 0.48], ['bowl', 0.7, 0xd9a441]] }],
      ['frames', 'E', -0.35, { list: [[0, 1.7, 1.0, 0.7, 'fruit:5', 0xb8904a, { metal: true, bar: 0.035 }]] }],
      ['sconce', 'E', 1.25],
    ],
    [
      ['glazing', 'S', -1.55, { w: 1.9, y: [1.22, 2.15], room: 'station', lum: 1.05, bars: [1, 0], sill: true }],
      ['leaflets', 'S', 0.75],
      ['window', 'W', -0.6, { w: 1.3, y: [1.22, 2.2], blind: 0.18 }],
      ['frames', 'W', 1.25, { list: [[0, 1.65, 0.7, 0.5, 'leaf:1', 0xd9b98c, { mount: 0.05 }]] }],
      ['frames', 'E', -1.05, { list: [[-0.32, 1.65, 0.5, 0.66, 'poster', 0xd9b98c], [0.34, 1.65, 0.5, 0.36, 'wheat:1', 0xd9b98c, { mount: 0.04 }]] }],
      // Marguerite’s coat beside hers, and the bag that has held the letter for nine days.
      ['pegs', 'E', 1.72, { wide: 1.0, list: [['coat', { c: 0xc98a4a }], ['coat', { c: 0x5d6f8f }], ['bag', { c: 0xb5506b }]] }],
    ],
    [
      ['window', 'S', -0.08, { w: 1.0 }],
      ['string', 'S', 1.52, { w: 1.5, rows: 2, n: 8, s: 0.21, y: 2.12, list: [['fruit:2', undefined, 0.76], ['drawn:cake'], ['leaf:1', undefined, 0.76], ['sea:2'], ['abstract:1', undefined, 0.8], ['hills:4'], ['drawn:hat']] }],
      ['wardrobe', 'S', -1.75, { w: 1.5, list: [['dress', { c: 0xc9563a, shine: true }], ['dress', { c: 0xd9a441 }], ['dress', { c: 0x3f6a8a, long: 1.12 }], ['dress', { c: 0xb5506b, shine: true }], ['coat', { c: 0xe9c6b0 }], ['dress', { c: 0x4f7f5a }]], low: [['shoes', -0.4, 0x8a2f3a], ['shoes', -0.1, 0xc79a4a], ['shoes', 0.2, 0x22242a]], top: [['hatbox', -0.42, 0xd97a5a], ['hatbox', 0.0, 0xe9c6b0], ['shoebox', 0.45]] }],
      ['mirror', 'E', 0.1, { w: 0.6, h: 0.95, c: 0xb9853e, tucked: [[photo('julia', 'party0', 'room', [[0.96, '#c9563a', '#7a4a2a', 1], [1, '#33405a', DARK]]), -0.22, 0.36], [photo('julia', 'party2', 'stage', [[0.98, '#d9a441', '#7a4a2a', 1]]), 0.22, 0.3]] }],
      ['window', 'E', -1.15, { w: 0.9 }],
      ['pegs', 'W', -1.05, { wide: 0.62, list: [['hat', { c: 0xe0b878, band: 0xc9563a }], ['scarf', { c: 0xd97a5a, band: 0xf4dcc0 }]] }],
    ],
  ],
  olga: [
    [
      ['window', 'S', -0.7, { w: 1.6, y: [0.85, 2.15], bars: [2, 0] }],
      ['frames', 'S', 1.3, { list: [pic(-0.2, 1.64, 0.28, 0.21, photo('olga', 'wedding', 'steps', [[1, '#3a4256', DARK], [0.92, '#f4ecdc', SANDY, 1]]), 0xb8904a, { metal: true }), pic(0.22, 1.62, 0.36, 0.27, photo('olga', 'sisters', 'garden', [[0.78, '#7c8fb5', SANDY, 1], [0.72, '#c98a8a', SANDY, 1]]), 0xb8904a, { metal: true })] }],
      ['sheet', 'W', 1.35, { name: 'tapestry', w: 1.35, h: 0.89, y: 1.6, cloth: true }],
      ['frames', 'E', 0.4, { list: [[-0.46, 1.62, 0.62, 0.44, 'sea:6', 0xb8904a, { metal: true }], pic(0.12, 1.74, 0.28, 0.2, photo('olga', 'husband', 'sea', [[1, '#5a6470', GREY]]), 0x5a3a26), pic(0.12, 1.44, 0.28, 0.21, photo('olga', 'work', 'street', [[0.95, '#7a8a6a', DARK, 1], [0.98, '#a88f9e', DARK, 1], [0.94, '#5f7a9a', SANDY, 1]]), 0x3a2a20), [0.52, 1.6, 0.3, 0.4, 'leaf:2', 0x5a3a26, { mount: 0.04 }]] }],
      ['sconce', 'E', -1.35],
    ],
    null,
    [
      ['window', 'S', -0.35, { w: 1.6, y: [0.85, 2.15], bars: [2, 0] }],
      ['frames', 'S', 1.45, { list: [[-0.26, 1.72, 0.46, 0.34, 'wheat:3', 0x5a3a26, { mount: 0.03 }], pic(-0.26, 1.42, 0.2, 0.15, photo('olga', 'wedding', 'steps', [[1, '#3a4256', DARK], [0.92, '#f4ecdc', SANDY, 1]]), 0xb8904a, { metal: true }), [0.22, 1.62, 0.34, 0.26, 'drawn:tower', 0xe0b040]] }],
      ['sconce', 'S', 2.2],
      ['sheet', 'E', -0.95, { name: 'tapestry', w: 1.35, h: 0.89, y: 1.6, cloth: true }],
      ['window', 'E', 0.75, { w: 1.2 }],
      ['worn', 'N', -1.02, { y: 1.08 }],
      // The two sisters hang where the telephone is.
      ['frames', 'N', -1.2, { list: [pic(0, 1.55, 0.36, 0.27, photo('olga', 'sisters', 'garden', [[0.78, '#7c8fb5', SANDY, 1], [0.72, '#c98a8a', SANDY, 1]]), 0xb8904a, { metal: true })] }],
    ],
  ],
  rosa: [
    null,
    [
      ['window', 'S', -0.05, { w: 1.2 }],
      ['string', 'S', 1.66, { w: 1.4, s: 0.2, y: 1.9, list: [['drawn:garden'], ['leaf:4'], ['drawn:goat'], ['drawn:round']] }],
      ['pegs', 'S', -1.55, { wide: 1.05, list: [['hat', { c: 0xe0bd7a, band: 0xc98bb0 }], ['apron', { c: 0x9ab08a, stripe: 0xe9e2d0 }], ['bag', { c: 0xc9b083 }]] }],
      ['bunches', 'W', 1.3, { w: 0.95 }],
      ['frames', 'E', -0.45, { list: [[-0.4, 1.65, 0.46, 0.34, 'fruit:6', 0xcf9a6c, { mount: 0.03 }], pic(0.06, 1.78, 0.28, 0.21, photo('rosa', 'son', 'street', [[1, '#4f6a8a', DARK]]), 0x3a2a20), pic(0.06, 1.48, 0.28, 0.21, photo('rosa', 'yard', 'garden', [[0.9, '#c98bb0', DARK, 1], [0.6, '#e0a040', DARK], [0.55, '#4f8fa8', DARK, 1], [0.62, '#c9563a', DARK]]), 0xcf9a6c), pic(0.44, 1.63, 0.3, 0.4, photo('rosa', 'small', 'steps', [[0.9, '#86a77a', DARK, 1], [0.5, '#4f6a8a', DARK]]), 0xcf9a6c)] }],
    ],
    [
      ['window', 'W', -0.2, { w: 1.2 }],
      ['window', 'S', 0.95, { w: 1.1 }],
      ['window', 'E', -1.6, { w: 0.9 }],
      ['string', 'S', -0.95, { w: 2.1, s: 0.23, y: 1.98, list: [['drawn:cans'], ['leaf:4'], ['drawn:letter'], ['drawn:swing']] }],
      ['pegs', 'W', 1.4, { wide: 1.15, list: [['coat', { c: 0x86a77a }], ['hat', { c: 0xe0bd7a, band: 0xc98bb0 }], ['coat', { c: 0x4f6a8a, long: 0.78 }]] }],
      ['frames', 'E', -0.3, { list: [pic(-0.3, 1.65, 0.4, 0.3, photo('rosa', 'yard', 'garden', [[0.9, '#c98bb0', DARK, 1], [0.6, '#e0a040', DARK], [0.55, '#4f8fa8', DARK, 1], [0.62, '#c9563a', DARK]]), 0xcf9a6c, { mount: 0.03 }), pic(0.18, 1.65, 0.3, 0.4, photo('rosa', 'small', 'steps', [[0.9, '#86a77a', DARK, 1], [0.5, '#4f6a8a', DARK]]), 0xcf9a6c)] }],
    ],
  ],
}
// The same kitchen, some years on: the pans have been handed down, the pictures have company.
PLAN.ana[2] = PLAN.ana[0].filter(([t]) => t !== 'pegs').concat([['frames', 'W', -1.75, { list: [pic(0, 1.6, 0.3, 0.38, photo('ana', 'again', 'garden', [[0.9, '#9a4a3a', GREY, 1], [0.92, '#d9b45a', GREY, 1]]), 0xb8904a, { metal: true })] }]])
PLAN.david[2] = PLAN.david[0].filter(([t, side]) => t !== 'sheet' && side !== 'W').concat([
  ['window', 'W', 1.0, { w: 0.95 }],
  ['frames', 'E', 0.26, { list: [pic(-0.2, 1.65, 0.36, 0.27, photo('david', 'mother', 'garden', [[0.92, '#7a5a78', GREY, 1], [1.02, '#3f6f7d', DARK]]), 0xb58358, { mount: 0.03 }), pic(0.22, 1.65, 0.3, 0.4, photo('david', 'small', 'steps', [[0.95, '#c98a4a', DARK, 1], [0.55, '#4f8fa8', DARK]]), 0x2a2c31)] }],
  ['sheet', 'E', -0.75, { name: 'forest:2', w: 0.8, h: 0.57, y: 1.62, mount: 0.05, c: 0x2a2c31 }],
])

// Corners and window walls that would otherwise show nothing but plaster to someone turning round.
const more = (life, place, ...list) => PLAN[life][place - 1].push(...list)
// What each of them brought in, or was given there: kept to what their own day says of it.
more('esther', 1, ['shelves', 'N', 2.45, { wide: 1.1, deep: 0.16, c: 0xd0a070, rows: [[1.72, null, [['jar', -0.42], ['vase', -0.12], ['plantpot', 0.2], ['jar', 0.42]]]] }], ['pins', 'N', 2.45, { list: [[-0.32, 1.46, 0.28, 0.22, 'drawn:nurse'], [0.02, 1.44, 0.2, 0.26, 'leaf:0'], [0.34, 1.46, 0.28, 0.22, 'drawn:sunflower']] }], ['frames', 'E', 2.85, { list: [[0, 1.64, 0.4, 0.5, 'month', 0xd9b98c]] }])
more('samuel', 1, ['shelves', 'W', -3.35, { wide: 0.6, deep: 0.17, c: 0xc98f58, rows: [[1.45, null, [['tomatoes', 0]]]] }], ['pins', 'E', -3.2, { list: [[-0.14, 1.68, 0.32, 0.25, 'drawn:football'], [0.16, 1.62, 0.2, 0.26, 'month']] }])
more('nina', 2, ['frames', 'E', 1.32, { list: [pic(0, 1.62, 0.44, 0.33, photo('nina', 'fair', 'stage', [[0.96, '#8a5a78', DARK, 1], [0.55, '#e0b060', DARK, 1]]), 0xf0ece6)] }])
more('nina', 1, ['pins', 'S', -1.38, { list: [[-0.02, 1.7, 0.32, 0.41, 'month'], [0.06, 1.34, 0.26, 0.2, 'drawn:balloons']] }])
more('ibrahim', 2, ['pegs', 'S', 0.7, { wide: 0.56, list: [['coat', { c: 0x6d5a48, m: 'tweed' }], ['scarf', { c: 0x3a3f75 }]] }])
more('peter', 3, ['frames', 'N', 1.75, { list: [[0, 1.66, 0.5, 0.36, 'wing', 0xd9b98c, { mount: 0.04 }]] }], ['frames', 'E', 2.32, { list: [pic(0, 1.62, 0.24, 0.32, photo('peter', 'boy', 'garden', [[0.98, '#5a6470', GREY], [0.6, '#b04a3a', SANDY]]), 0xb08d4a, { metal: true })] }])
more('peter', 1, ['frames', 'W', 2.45, { list: [pic(0, 1.6, 0.26, 0.34, photo('peter', 'boy', 'garden', [[0.98, '#5a6470', GREY], [0.6, '#b04a3a', SANDY]]), 0xb08d4a, { metal: true })] }])
more('ana', 1, ['frames', 'N', -2.5, { list: [[0, 1.75, 0.34, 0.44, 'fruit:3', 0x9db09a, { mount: 0.03 }]] }])
more('peter', 2, ['window', 'E', 4.65, { w: 1.2, y: [1.22, 2.2] }])
more('tomas', 1, ['frames', 'N', -0.95, { list: [pic(0, 1.66, 0.62, 0.46, photo('tomas', 'dance', 'stage', [[1, '#23262e', DARK], [0.95, '#fbf7f0', SANDY, 1]]), 0x9a6340, { mount: 0.04 })] }])
// Where he stands with his hand on the wall, listening to her sleep.
more('tomas', 2, ['worn', 'E', 1.06, { y: 1.22 }], ['frames', 'S', 1.6, { list: [[0, 1.68, 0.46, 0.36, 'drawn:moon', 0xe0b040], [0.02, 1.32, 0.34, 0.26, 'drawn:van', 0x8fb0c8]] }])
more('samuel', 3, ['frames', 'S', 1.95, { list: [[0, 1.66, 0.72, 0.52, 'sea:2', 0xc98f58, { mount: 0.04 }]] }])
more('nina', 1, ['frames', 'N', -2.3, { list: [pic(-0.34, 1.68, 0.56, 0.41, photo('nina', 'team', 'garden', [[1, '#7d74a8', DARK], [0.94, '#e0b060', DARK, 1], [1.03, '#3a3f55', SANDY], [0.95, '#b5506b', DARK, 1]]), 0xf0ece6, { mount: 0.04 }), [0.32, 1.68, 0.42, 0.41, 'sea:1', 0xf0ece6, { mount: 0.04 }]] }])
more('nina', 2, ['frames', 'S', 1.55, { list: [[0, 1.6, 0.56, 0.42, 'abstract:1', 0x23242c, { metal: true }]] }], ['sheet', 'N', -1.55, { name: 'forest:5', w: 0.86, h: 0.6, y: 1.66, c: 0x23242c }])
more('esther', 2, ['frames', 'S', -1.98, { list: [[0, 1.64, 0.46, 0.62, 'poster', 0xd0a070]] }])
more('david', 2, ['sheet', 'N', -1.85, { name: 'eleven', w: 1.45, h: 0.88, y: 1.62, bare: true, tray: true, shine: 0.62 }])
more('ibrahim', 2, ['frames', 'N', -1.1, { list: [[-0.4, 1.68, 0.44, 0.6, 'school', 0x8a5f3c], [0.22, 1.68, 0.62, 0.46, 'certificate', 0x8a5f3c, { mount: 0.03 }]] }])
more('julia', 1, ['sheet', 'N', -1.5, { name: 'street:6', w: 1.25, h: 0.89, y: 1.68, c: 0x4a2f20, bar: 0.035 }], ['sconce', 'N', -2.75], ['sconce', 'N', -0.3])
more('julia', 2, ['frames', 'N', 1.75, { list: [[-0.3, 1.7, 0.42, 0.56, 'poster', 0xd9b98c], [0.3, 1.7, 0.56, 0.42, 'fruit:4', 0xd9b98c, { mount: 0.04 }]] }], ['frames', 'S', 1.86, { list: [[0, 1.66, 0.7, 0.5, 'hills:3', 0xd9b98c, { mount: 0.05 }]] }])
more('julia', 3, ['frames', 'N', 1.4, { list: [[0, 1.66, 0.62, 0.45, 'street:6', 0xb8904a, { metal: true }]] }])
// Beside the sickroom door, where one stops before knocking.
more('ben', 2, ['worn', 'E', 2.9, { y: 1.18 }], ['frames', 'E', 3.74, { list: [[-0.12, 1.72, 0.5, 0.36, 'wheat:5', 0x7a5232, { mount: 0.04 }], pic(0.3, 1.56, 0.2, 0.26, photo('ben', 'father', 'garden', [[1, '#6a5a48', GREY], [0.62, '#8a7fae', '#9a6a3a']]), 0xb8904a, { metal: true })] }], ['sideboard', 'E', 3.76, { w: 0.9, c: 0x7a5232, list: [['caretray', -0.17], ['blankets', 0.24]] }], ['frames', 'E', -2.75, { list: [[0, 1.62, 0.5, 0.36, 'leaf:3', 0x7a5232, { mount: 0.04 }]] }])
more('olga', 1, ['frames', 'N', -1.95, { list: [[0, 1.68, 0.66, 0.48, 'wheat:3', 0x5a3a26, { mount: 0.04 }]] }])
more('rosa', 3, ['frames', 'S', 2.12, { list: [[0, 1.64, 0.46, 0.34, 'fruit:6', 0xcf9a6c, { mount: 0.03 }]] }], ['frames', 'N', 1.1, { list: [[0, 1.75, 0.44, 0.34, 'drawn:beans', 0xe0b040]] }])

const planOf = (w) => PLAN[w.life]?.[w.at] ?? null
const room = (ctx) => {
  const w = world(ctx)
  w.wall = ctx.wall
  return w
}
const local = (side, u) => (side === 'E' || side === 'N' ? u : -u)
/** Whether this place has a wall plan of its own; the plain filler pictures stay away then. */
export const planned = (ctx) => !!planOf(room(ctx))
/** Openings to cut in a wall: [centre along the wall, width, bottom, top]. */
export const openingsIn = (ctx, side) => (planOf(room(ctx)) ?? []).filter(([t, s]) => s === side && PIECES[t]?.hole).map(([t, , u, o = {}]) => [local(side, u), ...PIECES[t].hole(o)])
/** What the plan already takes of each wall: [side, from, to, bottom, top]. */
export const taken = (ctx) => (planOf(room(ctx)) ?? []).filter(([t]) => PIECES[t]).map(([t, side, u, o = {}]) => ((s) => [side, u - s[0], u + s[0], s[1], s[2]])(PIECES[t].span(o))).filter((r) => r[4] > 0)
/** What stands on the floor against the walls: [x0, z0, x1, z1]. */
export const standing = (ctx) => {
  const [W, D] = ctx.size
  return (planOf(room(ctx)) ?? []).filter(([t]) => PIECES[t]?.deep).map(([t, side, u, o = {}]) => {
    const h = PIECES[t].span(o)[0], q = PIECES[t].deep
    return side === 'S' ? [u - h, D / 2 - q, u + h, D / 2] : side === 'E' ? [W / 2 - q, u - h, W / 2, u + h] : [-W / 2, u - h, -W / 2 + q, u + h]
  })
}
// ---------- things that stand on the floor and belong to somebody ----------
// So that no view is only wall: something near, something between, and a way on. Placed by presets.js like any other furniture.
/** A sheet somebody has written on by hand, struck out and written again. Strokes only: nobody is asked to read it. */
const jotted = (name) => once('mat jotted ' + name, () => new T.MeshStandardMaterial({ roughness: 0.94, vertexColors: true, side: T.DoubleSide, map: paint(384, 544, (c) => {
  const r = seeded('jotted' + name), blue = '#26406e', plain = name === 'begun'
  c.fillStyle = plain ? '#f1e8d4' : '#f0ecdf', c.fillRect(0, 0, 384, 544), c.lineCap = c.lineJoin = 'round'
  if (!plain) for (let y = 62; y < 530; y += 30) (c.fillStyle = 'rgba(90,140,170,.32)'), c.fillRect(0, y, 384, 1.6)
  const words = (x, y, end, ink = blue, w = 2.6) => {
    c.strokeStyle = ink, c.lineWidth = w
    while (x < end - 12) {
      const to = min(end, x + 16 + r() * 46)
      c.beginPath(), c.moveTo(x, y)
      for (; x < to; x += 5.5) c.quadraticCurveTo(x + 1, y - (r() < 0.2 ? 21 : 7 + r() * 6), x + 5.5, y + (r() < 0.12 ? 8 : (r() - 0.5) * 2))
      c.stroke(), (x += 11)
    }
  }
  const strike = (x, y, end, n = 1) => { for (let i = 0; i < n; i++) c.strokeStyle = blue, c.lineWidth = 2.8, c.beginPath(), c.moveTo(x - 6, y - 7 + (r() - 0.5) * 8), c.quadraticCurveTo((x + end) / 2, y - 7 + (r() - 0.5) * 14, end + 6, y - 7 + (r() - 0.5) * 8), c.stroke() }
  if (plain) {
    // A name, and twice a first line that would not do. Then the rest of the page.
    for (const [y, a, b] of [[70, 40, 122], [128, 40, 330], [160, 40, 214], [222, 40, 296]]) words(a, y, b, '#2a2f45'), y > 80 && strike(a, y, b, y > 200 ? 2 : 1)
    words(40, 284, 128, '#2a2f45')
    for (const y of [272]) (c.fillStyle = 'rgba(90,70,40,.12)'), c.fillRect(0, y, 384, 2.5)
  } else if (name === 'lines') {
    // Eleven, stepped as such lines are; the one over them, for a name, is left empty and ringed.
    c.strokeStyle = blue, c.lineWidth = 2, c.beginPath(), c.moveTo(60, 58), c.lineTo(226, 57), c.stroke()
    c.strokeStyle = '#c23f2c', c.lineWidth = 3, c.beginPath(), c.ellipse(144, 46, 112, 25, -0.03, 0, 7), c.stroke()
    ;[0, 1, 1, 2, 2, 3, 2, 1, 1, 1, 0].forEach((n, i) => { const x = 44 + n * 26; words(x, 118 + i * 30, min(350, x + 90 + r() * 150)) })
  } else {
    for (const [y, b, n] of [[60, 320, 2], [90, 230, 2], [150, 340, 1], [180, 300, 1], [210, 150, 3], [270, 280, 2], [330, 330, 1], [360, 190, 2]]) words(36, y, b), strike(36, y, b, n)
    c.strokeStyle = blue, c.lineWidth = 2.4
    for (let i = 0; i < 46; i++) c.lineTo(60 + ((i * 37) % 120) + r() * 20, 420 + (i % 2) * 34 + r() * 10)
    c.stroke(), words(36, 508, 118)
  }
}) }))
/** Wood that sleeves have polished: a pale, dry patch that fades into the varnish. */
const rubbedWood = () => once('mat rubbedwood', () => new T.MeshStandardMaterial({ roughness: 0.42, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, vertexColors: true, map: paint(128, 64, (c) => {
  const d = c.createImageData(128, 64)
  for (let i = 0; i < 8192; i++) {
    const x = (i % 128) / 63.5 - 1, y = floor(i / 128) / 31.5 - 1, q = Math.hypot(x, y) + 0.16 * noise(x * 2.4 + 9, y * 2) + 0.06 * noise(x * 3, y * 22)
    d.data.set([205, 158, 108, 165 * min(1, max(0, (0.94 - q) * 1.9)) * (0.82 + 0.18 * noise(x * 4, y * 30))], i * 4)
  }
  c.putImageData(d, 0, 0)
}) }))
/** A sheet crumpled in the hand and let go. */
const crumpled = (k, x, y, z, r, seed) => {
  const g = new T.IcosahedronGeometry(r, 3), p = g.attributes.position, v = new T.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).divideScalar(r)
    const d = 0.86 + 0.2 * abs(noise(v.x * 2.6 + seed * 7, v.y * 2.6 + v.z * 3.1)) - 0.2 * abs(noise(v.z * 4.4 + seed * 3, v.x * 4.2 - v.y * 3.7))
    v.multiplyScalar(r * d), p.setXYZ(i, v.x, max(-r * 0.72, v.y * 0.9), v.z)
  }
  g.computeVertexNormals()
  k.add('matte', g, [x, y + r * 0.72, z], 0xeee8d8, { ry: seed })
}
const STANDING = {
  /** A coat stand by a door, with what this person hangs on it. */
  coatstand: (k, w) => {
    const wood = tint(w.home.wood, 0.72), own = {
      nina: [['coat', { c: 0x4a2a3c, long: 0.8 }], ['coat', { c: 0x2f3548, long: 0.66 }], null],
      julia: [['dress', { c: 0xc9563a, shine: true }], ['coat', { c: 0x4a6a5a, long: 0.84, m: 'tweed' }], ['bag', { c: 0xd9a441, s: 0.8 }]],
      rosa: [['coat', { c: 0x9a5a78, long: 0.86 }], ['coat', { c: 0x6a7a4a, long: 0.62, m: 'tweed' }], ['bag', { c: 0xe3d6b9 }]],
    }[w.life] ?? [['coat', { c: 0x54483e }], ['coat', { c: 0x3a4450, long: 0.7 }], null]
    k.lathe('wood', [[0, 0], [0.16, 0], [0.17, 0.02], [0.05, 0.05], [0.024, 0.09], [0, 0.09]], 0, 0, 0, wood, { seg: 28 })
    k.lathe('wood', [[0.02, 0.08], [0.024, 0.5], [0.017, 0.9], [0.022, 1.3], [0.016, 1.76], [0.03, 1.79], [0.022, 1.83], [0, 1.845]], 0, 0, 0, wood, { seg: 20 })
    own.forEach((it, i) => {
      const a = i * 2.09 + 0.3
      k.tube('wood', [[sin(a) * 0.01, 1.62, cos(a) * 0.01], [sin(a) * 0.09, 1.63, cos(a) * 0.09], [sin(a) * 0.13, 1.7, cos(a) * 0.13]], 0.009, wood, { steps: 10, seg: 8 })
      if (it) k.at(sin(a) * 0.05, 0, cos(a) * 0.05, a, () => WORN[it[0]](k, 0, 1.66, { s: 0.94, ...it[1] }))
    })
    // The hat hangs low on its own peg: set on top, stand and coat together look like somebody waiting.
    k.tube('wood', [[0.01, 1.2, 0.01], [0.09, 1.21, 0.09], [0.12, 1.26, 0.12]], 0.008, wood, { steps: 8, seg: 8 })
    return [0.2, 0.2]
  },
  /** A coat or a cardigan thrown over the back of a chair that stands in the same place (seat). */
  drape: (k, w, own) => {
    const c = own ?? { nina: 0xb5506b, ana: 0x9aa58c, ben: 0x6a5a48, ibrahim: 0x2c2a30, esther: 0x6f8f78 }[w.life] ?? 0x5a6470, wool = w.life === 'ana' || w.life === 'esther' ? 'wool' : 'tweed'
    const line = [[0.52, -0.045, 0.21], [0.7, -0.07, 0.225], [0.84, -0.105, 0.235], [0.93, -0.155, 0.237], [0.968, -0.255, 0.235], [0.93, -0.335, 0.24], [0.84, -0.352, 0.245], [0.66, -0.31, 0.25], [0.4, -0.285, 0.262], [0.22, -0.28, 0.25]]
    const at = (v) => { const q = v * (line.length - 1), i = min(line.length - 2, floor(q)), f = q - i; return line[i].map((p, j) => mix(p, line[i + 1][j], f)) }
    k.sheet(wool, 26, 30, (u, v) => { const [y, z, half] = at(v), e = (u - 0.5) * 2; return [e * half + 0.004 * sin(v * 13), y - 0.05 * e * e * (v > 0.3 && v < 0.6 ? 1 : 0.3) - (v > 0.95 ? 0.012 * sin(u * 21) : 0), z + (v > 0.55 ? -0.011 : 0.006) * sin(u * 19 + v * 3) - (v > 0.5 ? 0.012 : -0.01)] }, c)
    // One sleeve hangs down behind.
    k.loft(wool, Array.from({ length: 9 }, (_, i) => Array.from({ length: 12 }, (_, j) => { const a = (j / 12) * PI * 2, r = 0.05 - i * 0.0016; return [0.19 + 0.02 * sin(i * 0.7) + r * cos(a), 0.86 - i * 0.068, -0.325 + r * 0.5 * sin(a)] })).reverse(), tint(c, 0.92), { caps: [0, 1] })
    return null
  },
  /** What Mr Aldous has about his bed (the prop stands where the bed stands): his dressing gown
   * over the chair his daughter sits in, slippers side by side, his glasses on an open book. */
  aldous: (k, w) => {
    k.at(-1.05, 0, -0.62, PI / 2 - 0.25, () => STANDING.drape(k, w, 0x7a3f42))
    k.at(0.7, 0.004, -0.15, 0.16, () => KEPT.slippers(k, 0, 0, 0, 0x6a4a36))
    // On his locker, clear of the glass and of the place where the flowers may stand.
    const y = 0.722, x = 1.4, z = -0.68
    k.at(x, y, z, 0.35, () => {
      for (const s of [-1, 1]) k.sheet('sheet', 10, 4, (u, v) => [s * (0.002 + u * 0.095), 0.006 + 0.012 * sin(min(1, u * 1.5 + 0.12) * PI) * (1 - u * 0.5), (v - 0.5) * 0.15], 0xf0e6cf)
      k.box('leather', 0.205, 0.005, 0.158, 0, 0.0028, 0, 0x4f6a5a, { r: 0.002 })
      for (const s of [-1, 1]) k.add('metal', new T.TorusGeometry(0.019, 0.0013, 6, 26), [0.03 + s * 0.023, 0.024, 0.01], 0x8a6a3a, { rx: PI / 2 - 0.15 }), k.tube('metal', [[0.03 + s * 0.042, 0.024, 0.01], [0.03 + s * 0.044, 0.026, -0.04], [0.03 + s * 0.03, 0.02, -0.075]], 0.0012, 0x8a6a3a, { steps: 10, seg: 5 })
      k.tube('metal', [[0.026, 0.026, 0.01], [0.03, 0.03, 0.008], [0.034, 0.026, 0.01]], 0.0013, 0x8a6a3a, { steps: 6, seg: 5 })
    })
    return null
  },
  /** His lamp, on the wall beside the bed. */
  bedlight: (k) => {
    // The lamp: a plate on the wall, a jointed arm, a shade that keeps the light on the pillow and off the rest of the ward.
    const steel = 0xb8bcb8, X = 0.36
    k.at(X, 1.42, -1.392, [0, PI / 2], () => k.lathe('metal', [[0, 0], [0.05, 0], [0.048, 0.014], [0.02, 0.022], [0, 0.022]], 0, 0, 0, steel, { seg: 28 }))
    k.tube('metal', [[X, 1.42, -1.38], [X + 0.02, 1.5, -1.3], [X - 0.04, 1.6, -1.18]], 0.008, steel, { steps: 18, tension: 0.1 })
    k.ball('metal', 0.014, X - 0.04, 1.6, -1.18, steel), k.tube('metal', [[X - 0.04, 1.6, -1.18], [X - 0.1, 1.58, -1.06], [X - 0.14, 1.54, -1.02]], 0.007, steel, { steps: 14 })
    k.lathe('matte', [[0.016, 0.12], [0.034, 0.112], [0.05, 0.085], [0.088, 0.012], [0.09, 0], [0.086, 0.004], [0.048, 0.08], [0.014, 0.106]], X - 0.14, 1.42, -1.02, 0xe6d9b4, { seg: 40 })
    k.lathe('glow', [[0.0, 0.0], [0.082, 0.0], [0.05, 0.05], [0, 0.07]], X - 0.14, 1.424, -1.02, new T.Color(2.3, 1.55, 0.8), { seg: 32 })
    return { foot: null, lamps: [{ at: [X - 0.14, 1.4, -1.02], colour: 0xffb868, power: 6.5, range: 6.5, key: true, shade: 2 }] }
  },
  /** Esther's end of the desk at night: a lamp bent low over the chart, her knitted jacket on the chair. */
  nightdesk: (k, w) => {
    const Y = 0.8, x = -0.62, z = -0.26, c = 0x3f6f5a
    k.lathe('satin', [[0, 0], [0.075, 0], [0.078, 0.008], [0.06, 0.018], [0.014, 0.026], [0, 0.026]], x, Y, z, c, { seg: 32 })
    k.tube('metal', [[x, Y + 0.02, z], [x, Y + 0.2, z - 0.01], [x + 0.03, Y + 0.33, z + 0.03], [x + 0.09, Y + 0.355, z + 0.12]], 0.007, BRASS, { steps: 26 })
    k.at(x + 0.1, Y + 0.3, z + 0.15, 0, () => {
      k.lathe('gloss', [[0.012, 0.085], [0.04, 0.08], [0.085, 0.045], [0.115, 0], [0.112, 0.001], [0.08, 0.04], [0.036, 0.073], [0.01, 0.078]], 0, 0, 0, c, { seg: 40 })
      k.lathe('glow', [[0, 0.012], [0.1, 0.012], [0.07, 0.036], [0, 0.05]], 0, 0, 0, new T.Color(2.2, 1.6, 0.95), { seg: 32 })
    })
    return { foot: null, lamps: [{ at: [x + 0.1, Y + 0.29, z + 0.15], colour: 0xffc27a, power: 3.2, range: 5, shade: 2 }] }
  },
  /** Samuel's bench by the wall: working shoes polished for tomorrow, the boy's ball and school bag beneath and beside. */
  bootbench: (k, w) => {
    const c = tint(w.home.wood, 0.85)
    k.box('wood', 1.15, 0.035, 0.32, 0, 0.43, 0, c, { r: 0.008, seg: 2 }), k.box('wood', 1.0, 0.025, 0.26, 0, 0.14, 0, tint(c, 0.9), { r: 0.005 })
    for (const s of [-1, 1]) k.box('wood', 0.035, 0.42, 0.28, s * 0.52, 0.21, 0, c, { r: 0.006 })
    k.at(-0.3, 0.448, 0.02, 0.1, () => KEPT.shoes(k, 0, 0, 0, 0x1d1a1a)), k.box('satin', 0.09, 0.03, 0.06, -0.12, 0.463, 0.05, 0x8a2f24, { r: 0.012, seg: 3, ry: 0.4 }), k.box('wood', 0.17, 0.025, 0.05, -0.05, 0.46, -0.06, 0xb98a5c, { r: 0.01, seg: 2, ry: -0.3 }), k.box('matte', 0.16, 0.022, 0.044, -0.05, 0.483, -0.06, 0x2a2420, { r: 0.004, ry: -0.3 })
    k.at(0.33, 0.448 + 0.59, -0.05, 0, () => WORN.satchel(k, 0, 0, { c: 0x3a6fb0 }))
    k.ball('satin', 0.105, 0.2, 0.258, 0.02, 0xece6da, { seg: 28, rows: 18 })
    for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 1 - (i + 0.5) / 4.5, q = Math.sqrt(1 - y * y); k.ball('satin', 0.034, 0.2 + cos(a) * q * 0.076, 0.258 + y * 0.076, 0.02 + sin(a) * q * 0.076, 0x25282e, { seg: 12, rows: 8 }) }
    k.at(-0.28, 0.153, 0, -0.1, () => KEPT.slippers(k, 0, 0, 0, 0x7a3f3a))
    return [0.6, 0.18]
  },
  /** Esther's deckchair, turned to the evening, with a rug over it and her work shoes kicked off beside it. */
  deckchair: (k) => {
    const c = 0xb58a5a, bar = (a, b) => k.tube('wood', [a, a.map((p, i) => (p + b[i]) / 2), b], 0.016, c, { steps: 4, seg: 8 })
    for (const s of [-0.29, 0.29]) bar([s, 0.02, 0.5], [s, 0.95, -0.42]), bar([s * 0.9, 0.02, -0.48], [s * 0.9, 0.42, 0.42]), bar([s * 0.9, 0.02, -0.48], [s, 0.6, -0.08])
    for (const [y, z, h] of [[0.94, -0.41, 0.3], [0.42, 0.42, 0.28], [0.03, -0.47, 0.27]]) k.rod('wood', 0.016, h * 2, 0, y, z, c, { axis: 'x', seg: 10 })
    for (let i = 0; i < 9; i++) k.sheet('linen', 2, 16, (u, v) => [-0.25 + (i + u) * 0.0556, 0.93 - 0.52 * v - 0.17 * sin(v * PI) * (0.6 + 0.5 * v), -0.4 + 0.82 * v - 0.03 * sin(v * PI)], i % 2 ? 0xf0e6d0 : 0x4f7f78)
    k.sheet('wool', 16, 10, (u, v) => { const d = abs(v - 0.45) * 2; return [0.14 + (u - 0.5) * 0.24 + 0.012 * sin(v * 9), 0.955 - d * (v < 0.45 ? 0.36 : 0.5) + 0.006 * sin(u * 16), -0.42 + (v < 0.45 ? 0.05 + d * 0.27 : -0.03 - d * 0.03) + 0.01 * sin(u * 13)] }, 0xc98a8a, { dim: (x) => (floor((x + 2) * 26) % 3 ? 1 : 0.7) })
    k.at(0.5, 0.01, 0.36, 0.5, () => KEPT.shoes(k, 0, 0, 0, 0xe6e4de))
    return [0.4, 0.5]
  },
  /** By Esther's wall: the barrow with earth for the last seedlings, and the folding table where her radio keeps her company, tea beside it. */
  barrow: (k) => {
    const g = 0x4f7a5a, wood = 0xb58a5a
    k.at(-0.1, 0, 0.45, 0.5, () => {
      k.box('satin', 0.5, 0.012, 0.62, 0, 0.33, 0, g, { r: 0.005 })
      for (const s of [-1, 1]) k.box('satin', 0.012, 0.24, 0.72, s * 0.29, 0.43, 0, g, { r: 0.005, rz: -s * 0.36 })
      k.box('satin', 0.6, 0.24, 0.012, 0, 0.43, -0.35, g, { r: 0.005, rx: -0.36 }), k.box('satin', 0.6, 0.26, 0.012, 0, 0.44, 0.36, g, { r: 0.005, rx: 0.5 })
      k.ball('matte', 0.3, 0, 0.42, 0, 0x4a3424, { s: [0.95, 0.42, 1.12], seg: 24, rows: 12 })
      for (const [x, z] of [[-0.1, -0.12], [0.1, -0.02], [-0.04, 0.14]]) { THINGS.plantpot(k, x, 0.515, z) }
      k.add('matte', new T.TorusGeometry(0.15, 0.035, 12, 32).rotateY(PI / 2), [0, 0.186, -0.56], 0x2a2826), k.rod('metal', 0.012, 0.2, 0, 0.186, -0.56, 0x8a8f95, { axis: 'x', seg: 12 }), k.rod('satin', 0.1, 0.02, 0, 0.186, -0.56, 0xc9a24a, { axis: 'x', seg: 24 })
      for (const s of [-1, 1]) k.tube('wood', [[s * 0.09, 0.186, -0.56], [s * 0.2, 0.31, -0.2], [s * 0.25, 0.32, 0.3], [s * 0.27, 0.5, 0.92]], 0.017, wood, { steps: 16, seg: 10 }), k.tube('satin', [[s * 0.22, 0.32, 0.12], [s * 0.24, 0.02, 0.24], [s * 0.24, 0.02, 0.36], [s * 0.24, 0.32, 0.4]], 0.012, 0x3a3f42, { steps: 16, seg: 8 })
    })
    k.at(0.1, 0, -0.6, 0.2, () => {
      for (let i = 0; i < 6; i++) k.box('wood', 0.56, 0.016, 0.066, 0, 0.6, -0.19 + i * 0.076, tint(wood, 0.94 + (i % 3) * 0.05), { r: 0.004, seg: 2 })
      for (const s of [-1, 1]) k.tube('wood', [[s * 0.24, 0.59, -0.2], [s * 0.24, 0.01, 0.2]], 0.013, wood, { steps: 2, seg: 8 }), k.tube('wood', [[s * 0.22, 0.59, 0.2], [s * 0.22, 0.01, -0.2]], 0.013, wood, { steps: 2, seg: 8 })
      THINGS.radio(k, -0.08, 0.608, -0.04, 0x4f7f78)
      k.lathe('gloss', [[0, 0], [0.03, 0], [0.037, 0.08], [0.033, 0.08], [0.028, 0.008], [0, 0.008]], 0.17, 0.608, 0.06, 0xf0e6d0), k.add('gloss', new T.TorusGeometry(0.022, 0.005, 8, 20), [0.21, 0.65, 0.06], 0xf0e6d0)
    })
    return [0.55, 1.05]
  },
  /** Left by the children on their way for water: small wellingtons in a row on a plank, and the two cans too heavy to run with. */
  wellies: (k) => {
    k.box('wood', 0.3, 0.035, 1.5, 0, 0.05, 0, 0xa8824e, { r: 0.006, seg: 2 }), [-0.6, 0.6].forEach((z) => k.box('wood', 0.28, 0.035, 0.07, 0, 0.018, z, 0x8a6a40, { r: 0.005 }))
    const boot = (z, turn, c, s, fall) => k.at(0.02, 0.068 + (fall ? 0.05 * s : 0), z, [turn, 0, fall ? PI / 2 : 0], () => {
      const ring = (y, a, b, o) => Array.from({ length: 20 }, (_, j) => { const t = (j / 20) * PI * 2; return [a * s * cos(t), y * s, (o + b * sin(t)) * s] })
      k.loft('gloss', [ring(0.016, 0.04, 0.1, 0.045), ring(0.045, 0.042, 0.1, 0.045), ring(0.075, 0.04, 0.078, 0.022), ring(0.1, 0.037, 0.05, -0.004), ring(0.15, 0.04, 0.047, -0.008), ring(0.225, 0.046, 0.052, -0.008), ring(0.23, 0.043, 0.049, -0.008), ring(0.14, 0.035, 0.042, -0.008)], c)
      k.loft('matte', [ring(0, 0.041, 0.102, 0.045), ring(0.018, 0.043, 0.104, 0.045)], 0x2a2826, { caps: [0, 1] })
      k.loft('matte', [ring(0.205, 0.0462, 0.0522, -0.008), ring(0.217, 0.0468, 0.0528, -0.008)], 0xf4ecdc)
    })
    ;[[0xd9483a, 0.9], [0x3a7ab0, 1], [0xe0b040, 0.82], [0x5f9a5a, 0.95]].forEach(([c, s], i) => { const z = -0.56 + i * 0.37; boot(z - 0.055, PI / 2 + 0.1 - i * 0.09, c, s), boot(z + 0.05, PI / 2 - 0.12 + i * 0.05, c, s, i === 2) })
    const can = (x, z, turn, c) => k.at(x, 0.008, z, turn, () => {
      k.lathe('satin', [[0, 0], [0.115, 0], [0.12, 0.006], [0.12, 0.2], [0.123, 0.206], [0.116, 0.212], [0.07, 0.225], [0.066, 0.22], [0, 0.17]], 0, 0, 0, c)
      k.tube('satin', [[0.1, 0.05, 0], [0.2, 0.12, 0], [0.32, 0.27, 0]], 0.017, c, { steps: 16, seg: 12 })
      k.at(0.32, 0.27, 0, [0, 0, -0.75], () => k.lathe('metal', [[0.016, 0], [0.045, 0.05], [0.044, 0.054], [0, 0.056]], 0, 0, 0, 0xc9a24a))
      k.tube('satin', [[-0.11, 0.05, 0], [-0.21, 0.14, 0], [-0.15, 0.29, 0], [0.03, 0.3, 0], [0.09, 0.21, 0]], 0.0095, c, { steps: 28, seg: 10 })
    })
    can(0.42, -0.28, 0.6, 0x4f8f7a), can(0.5, 0.3, -0.5, 0xc9d0d2)
    return [0.45, 0.8]
  },
  /** Rosa's: bean canes tied at the top, and the low stumps seven children sit on to sing, each with its own small can. */
  wigwam: (k) => {
    for (let i = 0; i < 8; i++) { const a = i * PI / 4; k.tube('wood', [[cos(a) * 0.42, 0, sin(a) * 0.42], [cos(a) * 0.2, 0.95, sin(a) * 0.2], [-cos(a) * 0.06, 2.05, -sin(a) * 0.06]], 0.011, 0xa8824e, { steps: 4, seg: 6 }) }
    for (const [y, r] of [[0.55, 0.3], [1.1, 0.17], [1.78, 0.03]]) k.tube('linen', Array.from({ length: 17 }, (_, i) => [cos(i * PI / 8) * r, y + 0.01 * sin(i * 2.1), sin(i * PI / 8) * r]), y > 1.5 ? 0.02 : 0.004, 0xd9c8a0, { steps: 32, seg: 5 })
    for (let i = 0; i < 8; i++) {
      const a = i * PI / 4, top = 0.7 + ((i * 5) % 7) * 0.13, at = (t) => { const r = 0.42 - t * 0.235, b = t * 16 + i; return [cos(a) * r + cos(b) * 0.022, t, sin(a) * r + sin(b) * 0.022] }
      k.tube('matte', Array.from({ length: 24 }, (_, j) => at((j / 23) * top)), 0.004, 0x4f7a34, { steps: 60, seg: 5 })
      for (let j = 1; j < 11; j++) { const [x, y, z] = at((j / 11) * top), b = j * 2.4 + i; k.ball('matte', 0.055, x + cos(b) * 0.05, y, z + sin(b) * 0.05, j % 3 ? 0x5f8f3c : 0x7aa84e, { s: [0.9, 0.16, 1.1], seg: 8, rows: 5 }); if (j % 4 === 2) k.ball('matte', 0.014, x - cos(b) * 0.03, y + 0.03, z - sin(b) * 0.03, 0xd9483a, { seg: 8, rows: 6 }) }
    }
    for (let i = 0; i < 7; i++) {
      const a = 2.3 + i * 0.62, x = cos(a) * 1.05, z = sin(a) * 0.95
      k.rod('wood', 0.125, 0.22, x, 0.11, z, 0x7a5a3a, { seg: 18 }), k.rod('wood', 0.112, 0.004, x, 0.222, z, 0xd3b384, { seg: 18 })
      k.at(x + cos(a) * 0.24, 0, z + sin(a) * 0.24, a * 2, () => (k.lathe('gloss', [[0, 0], [0.05, 0], [0.056, 0.1], [0.05, 0.1], [0.046, 0.01], [0, 0.01]], 0, 0.01, 0, [0xd9483a, 0x3a7ab0, 0xe0b040, 0x4f8f5a][i % 4], { seg: 18 }), k.tube('gloss', [[0.05, 0.03, 0], [0.09, 0.06, 0], [0.12, 0.12, 0]], 0.008, [0xd9483a, 0x3a7ab0, 0xe0b040, 0x4f8f5a][i % 4], { steps: 6, seg: 8 })))
    }
    return [0.45, 0.45]
  },
  /** What David has put by the door for Saturday: an overnight bag, and a tin with a ribbon. */
  packed: (k) => {
    k.box('linen', 0.52, 0.27, 0.25, 0, 0.145, 0, 0x3f6f7d, { r: 0.075, seg: 5 }), k.box('leather', 0.53, 0.05, 0.256, 0, 0.045, 0, 0x4a3324, { r: 0.02, seg: 3 })
    k.box('metal', 0.4, 0.006, 0.008, 0, 0.282, 0, BRASS), k.box('linen', 0.24, 0.13, 0.02, 0, 0.14, 0.126, 0x355f6b, { r: 0.012, seg: 2 })
    for (const s of [-1, 1]) k.tube('leather', [[-0.13, 0.24, s * 0.09], [-0.1, 0.36, s * 0.06], [0, 0.4, s * 0.045], [0.1, 0.36, s * 0.06], [0.13, 0.24, s * 0.09]], 0.009, 0x4a3324, { steps: 22, seg: 8 })
    k.at(0.44, 0, 0.04, 0, () => (k.lathe('gloss', [[0, 0], [0.12, 0], [0.12, 0.1], [0.125, 0.102], [0.125, 0.135], [0, 0.14]], 0, 0, 0, 0xb5506b, { seg: 32 }), k.box('satin', 0.254, 0.142, 0.018, 0, 0.0715, 0, 0xf0e2c4, { r: 0.002 }), k.box('satin', 0.018, 0.142, 0.254, 0, 0.0715, 0, 0xf0e2c4, { r: 0.002 }), k.ball('satin', 0.03, -0.03, 0.155, 0, 0xf0e2c4, { s: [1.3, 0.5, 0.7] }), k.ball('satin', 0.03, 0.03, 0.155, 0, 0xf0e2c4, { s: [1.3, 0.5, 0.7] })))
    return [0.28, 0.16]
  },
  /** Tomas's wedding amplifier, a carnation in its handle, and a crate of song sheets. */
  amp: (k) => {
    k.box('leather', 0.52, 0.46, 0.24, 0, 0.25, 0, 0x2a2624, { r: 0.018, seg: 3 }), k.box('linen', 0.45, 0.27, 0.006, 0, 0.18, 0.121, 0xa08a62), k.box('satin', 0.45, 0.09, 0.006, 0, 0.4, 0.121, 0xd9cdb0, { r: 0.002 })
    for (let i = 0; i < 6; i++) k.rod('gloss', 0.015, 0.02, -0.17 + i * 0.06, 0.4, 0.133, 0x1c1a1a, { axis: 'z', seg: 14 })
    k.tube('leather', [[-0.12, 0.48, 0], [-0.09, 0.515, 0], [0.09, 0.515, 0], [0.12, 0.48, 0]], 0.011, 0x15110f, { steps: 18, seg: 8 })
    for (const s of [-1, 1]) for (const y of [0.04, 0.46]) k.ball('metal', 0.028, s * 0.245, y, 0.105, STEEL, { seg: 12 })
    for (let i = 0; i < 9; i++) k.ball('linen', 0.018, 0.1 + cos(i * 2.4) * 0.014, 0.525 + (i % 3) * 0.006, 0.03 + sin(i * 2.4) * 0.014, 0xf4ecdf, { s: [1, 0.6, 1], seg: 8, rows: 6 })
    k.rod('matte', 0.0025, 0.1, 0.05, 0.512, 0.03, 0x4f7a34, { axis: 'x', seg: 6 })
    k.at(0.5, 0, 0.05, 0.25, () => { for (const s of [-1, 1]) for (const y of [0.05, 0.15, 0.25]) k.box('wood', 0.38, 0.075, 0.012, 0, y, s * 0.14, 0xb98f5c, { r: 0.002 }), k.box('wood', 0.012, 0.075, 0.28, s * 0.185, y, 0, 0xb98f5c, { r: 0.002 }); for (let i = 0; i < 12; i++) k.page(i % 3 ? 'music' : 'letter', 0.21, 0.29, -0.15 + i * 0.027, 0.19 + 0.02 * sin(i * 2.7), 0, { ry: PI / 2, rx: 0, rz: 0.05 * sin(i * 1.9) }) })
    return [0.3, 0.16]
  },
  /** Round boxes with Julia's party hats, the top one open. */
  hatboxes: (k) => {
    for (const [r, h, y, x, c] of [[0.2, 0.19, 0, 0, 0xc9563a], [0.17, 0.15, 0.2, 0.015, 0xe9c6b0]]) k.lathe('satin', [[0, 0], [r, 0], [r, h * 0.8], [r + 0.006, h * 0.8], [r + 0.006, h], [0, h + 0.002]], x, y, 0, c, { seg: 40 }), k.lathe('satin', [[r + 0.002, h * 0.36], [r + 0.002, h * 0.5]], x, y, 0, 0xf4e4c8, { seg: 40 })
    k.at(0.015, 0.355, 0, 0, () => (k.lathe('linen', [[0.185, 0.004], [0.18, 0.012], [0.09, 0.012], [0.084, 0.08], [0.06, 0.1], [0, 0.104]], 0, 0, 0, 0xd9a441, { seg: 36 }), k.lathe('satin', [[0.091, 0.014], [0.0885, 0.042]], 0, 0, 0, 0x7a2f3a, { seg: 36 }), k.ball('satin', 0.032, 0.08, 0.032, 0.04, 0x7a2f3a, { s: [1, 0.8, 0.5] })))
    k.at(-0.02, 0, 0.27, 0.5, () => (k.box('leather', 0.075, 0.012, 0.22, -0.05, 0.006, 0, 0xc9563a, { r: 0.005 }), k.box('leather', 0.075, 0.012, 0.22, 0.05, 0.006, 0.02, 0xc9563a, { r: 0.005 }), k.box('leather', 0.07, 0.05, 0.075, -0.05, 0.035, 0.065, tint(0xc9563a, 0.8), { r: 0.018, seg: 3 }), k.box('leather', 0.07, 0.05, 0.075, 0.05, 0.035, 0.085, tint(0xc9563a, 0.8), { r: 0.018, seg: 3 })))
    return [0.2, 0.2]
  },
  /** Ibrahim kept notes on everyone: forty years of bench books, tied by the decade. */
  casebooks: (k) => {
    let y = 0
    for (let i = 0; i < 9; i++) { const t = 0.022 + ((i * 7) % 4) * 0.004; k.box('leather', 0.19 + (i % 3) * 0.008, t, 0.26, 0.008 * sin(i * 2.3), y + t / 2, 0, [0x2f2a3a, 0x5a2a24, 0x24342e][floor(i / 3)], { r: 0.003, ry: 0.1 * sin(i * 1.7) }), k.box('matte', 0.18, t * 0.7, 0.262, 0.008 * sin(i * 2.3) + 0.006, y + t / 2, 0.001, 0xe0d3b4, { r: 0, ry: 0.1 * sin(i * 1.7) }), (y += t); if (i % 3 === 2) k.box('linen', 0.212, 0.09, 0.012, 0, y - 0.043, 0, 0xb5506b, { r: 0.002 }), k.box('linen', 0.012, 0.09, 0.282, 0, y - 0.043, 0, 0xb5506b, { r: 0.002 }) }
    k.at(0, y, 0, 0.25, () => (k.box('leather', 0.17, 0.02, 0.23, 0, 0.01, 0, 0x5a2a24, { r: 0.004 }), k.rod('gloss', 0.006, 0.14, 0.03, 0.027, 0, 0x15171c, { axis: 'z', seg: 12 })))
    return [0.13, 0.16]
  },
  /** Peter's briefcase, set down and not opened, his good shoes beside it. */
  briefcase: (k) => {
    k.box('leather', 0.42, 0.3, 0.11, 0, 0.155, 0, 0x4a2c1c, { r: 0.02, seg: 3 }), k.box('leather', 0.424, 0.17, 0.012, 0, 0.22, 0.056, 0x5a3622, { r: 0.006 })
    for (const s of [-1, 1]) k.box('leather', 0.035, 0.2, 0.008, s * 0.12, 0.2, 0.064, 0x3a2216, { r: 0.003 }), k.box('metal', 0.045, 0.03, 0.01, s * 0.12, 0.13, 0.068, BRASS, { r: 0.004 })
    k.tube('leather', [[-0.07, 0.3, 0], [-0.055, 0.345, 0], [0.055, 0.345, 0], [0.07, 0.3, 0]], 0.01, 0x3a2216, { steps: 18, seg: 8 })
    k.page('plain', 0.09, 0.045, 0.02, 0.09, 0.0575, { rz: 0.03 }), k.at(-0.08, 0, 0.26, 0.25, () => KEPT.shoes(k, 0, 0, 0, 0x2a1a12))
    return [0.22, 0.12]
  },
  /** For Lena, eleven tonight. */
  birthday: (k) => {
    for (const [a, h, d, x, y, z, ry, c, b] of [[0.3, 0.16, 0.24, 0, 0, 0, 0.1, 0x3f6a8a, 0xf0d890], [0.19, 0.12, 0.17, 0.01, 0.16, 0, 0.5, 0xd97a5a, 0xf4ecdf]]) k.at(x, y, z, ry, () => { k.box('satin', a, h, d, 0, h / 2, 0, c, { r: 0.004 }), k.box('gloss', 0.022, h + 0.003, d + 0.004, 0, h / 2, 0, b, { r: 0.001 }), k.box('gloss', a + 0.004, h + 0.003, 0.022, 0, h / 2, 0, b, { r: 0.001 }); for (const s of [-1, 1]) k.ball('gloss', 0.032, s * 0.03, h + 0.014, 0, b, { s: [1.2, 0.45, 0.7], seg: 14 }) })
    k.at(-0.02, 0, 0.27, 0.7, () => KEPT.slippers(k, 0, 0, 0, 0x7d74a8))
    return [0.17, 0.14]
  },
  /** On counsel's table: bundles in tape, a pad with nothing on it yet, spectacles folded. */
  counsel: (k) => {
    const Y = 0.782
    k.at(0.5, Y, 0.2, 0.12, () => { for (let i = 0; i < 4; i++) k.box('matte', 0.22, 0.03, 0.31, 0.006 * sin(i * 2), 0.015 + i * 0.031, 0, i % 2 ? 0xe6dcc4 : 0xd9cdb0, { r: 0.002, ry: 0.04 * sin(i * 3) }); k.box('linen', 0.23, 0.127, 0.012, 0, 0.0625, 0, 0xc9566a, { r: 0.001 }), k.box('linen', 0.012, 0.127, 0.32, 0, 0.0625, 0, 0xc9566a, { r: 0.001 }) })
    k.box('matte', 0.2, 0.012, 0.28, 0.12, Y + 0.006, 0.25, 0xe9dfa8, { r: 0.002, ry: -0.08 }), k.rod('gloss', 0.005, 0.14, 0.2, Y + 0.018, 0.25, 0x1c2a4a, { axis: 'z', seg: 10 })
    for (const s of [-1, 1]) k.tube('metal', Array.from({ length: 13 }, (_, i) => [-0.3 + s * 0.028 + cos(i * PI / 6) * 0.022, Y + 0.024 + sin(i * PI / 6) * 0.018, 0.28]), 0.0014, 0x6a5a3a, { steps: 24, seg: 5 }), k.tube('metal', [[-0.3 + s * 0.05, Y + 0.03, 0.28], [-0.3 + s * 0.052, Y + 0.012, 0.2], [-0.3 + s * 0.02, Y + 0.003, 0.17]], 0.0013, 0x6a5a3a, { steps: 10, seg: 5 })
    return null
  },
  /** On the bench in court three, on the judge's own side: a notebook he writes questions in, his pen, his glasses, and his son's
   * drawing of a kite in a small frame. On the table before the young man: water poured, a box of tissues, a sharpened pencil and paper. */
  ownbench: (k) => {
    const Y = 1.25
    k.at(0.02, Y, 0.3, PI + 0.12, () => {
      k.box('leather', 0.2, 0.008, 0.27, 0, 0.004, 0, 0x2f3a52, { r: 0.003 })
      for (const s of [-1, 1]) k.sheet('matte', 10, 4, (u, v) => [s * (0.002 + u * 0.094), 0.01 + 0.01 * sin(min(1, u * 1.6 + 0.1) * PI) * (1 - u * 0.4), (v - 0.5) * 0.255], 0xf3ecda)
      for (let i = 0; i < 9; i++) k.box('matte', 0.05 + ((i * 7) % 4) * 0.008, 0.0006, 0.0018, 0.05, 0.0165, -0.1 + i * 0.021, 0x2a3350, { r: 0 })
      k.rod('gloss', 0.0055, 0.13, -0.05, 0.022, 0.02, 0x1c2a3a, { axis: 'z', seg: 14 }), k.rod('metal', 0.0058, 0.008, -0.05, 0.022, 0.0, BRASS, { axis: 'z', seg: 14 })
    })
    // Karim's own drawing of the kite faces whoever stands before the bench; tucked under the frame, a letter begun, struck out and begun again.
    k.at(0.66, Y, 0.32, 0.3, () => THINGS.photo(k, 0, 0.003, 0, art('drawn:kite'), 1.15, true))
    k.sheet(jotted('begun', 1), 10, 8, (u, v) => { const x = (u - 0.5) * 0.148, z = (v - 0.5) * 0.21, a = 0.34; return [0.7 + x * cos(a) + z * sin(a), Y + 0.0016 + 0.012 * max(0, v - 0.45) ** 2 * (1 + u) + 0.0012 * exp(-(((v - 0.5) / 0.05) ** 2)), 0.42 - x * sin(a) + z * cos(a)] }, 0xffffff, { uv: 'keep' })
    // Two paler places along the edge of the bench, where his forearms have rested for years.
    for (const s of [-1, 1]) k.sheet(rubbedWood(), 6, 4, (u, v) => [s * 0.27 + (u - 0.5) * 0.4, Y + 0.0025, 0.1 + (v - 0.5) * 0.2], 0xffffff, { uv: 'keep' })
    k.at(-2, 0.8, 2.4, 0, () => {
      k.lathe('glass', [[0, 0.003], [0.029, 0], [0.034, 0.1]], -0.18, 0, 0.18, 0xffffff, { seg: 28 }), k.rod('glass', 0.0305, 0.062, -0.18, 0.035, 0.18, 0xffffff, { seg: 28 })
      k.box('matte', 0.2, 0.07, 0.11, 0.24, 0.035, 0.16, 0x7f97a4, { r: 0.004, ry: 0.2 }), k.sheet('linen', 8, 6, (u, v) => [0.24 + (u - 0.5) * 0.07 + 0.01 * sin(v * 5), 0.068 + v * 0.05 + 0.008 * sin(u * 9), 0.16 + (v - 0.5) * 0.03 + 0.008 * sin(u * 7 + 1)], 0xf6f4ee)
      k.box('matte', 0.21, 0.004, 0.297, 0.02, 0.002, 0.22, 0xf4f0e6, { r: 0.0005, ry: 0.1 }), k.rod('satin', 0.0036, 0.16, 0.06, 0.008, 0.22, 0xd9a441, { axis: 'z', seg: 6, ry: 0.5 })
    })
    return null
  },
  /** At his own place in the meeting room: the notebook with his eleven lines and the drafts he crossed out, the mug from home
   * with a piece gone from its rim, and what he tried to write to her and crumpled. */
  review: (k) => {
    const Y = 0.8
    k.at(-0.5, Y, -0.23, -1.28, () => {
      k.box('leather', 0.302, 0.007, 0.214, 0, 0.0035, 0, 0x2b5560, { r: 0.003 })
      for (const s of [-1, 1]) {
        k.sheet(jotted(s < 0 ? 'lines' : 'drafts', 1), 14, 4, (u, v) => { const q = s < 0 ? 1 - u : u; return [s * (0.001 + q * 0.144), 0.0122 + 0.0075 * sin(min(1, q * 1.5 + 0.12) * PI) * (1 - q * 0.35) + 0.003 * q * v, (v - 0.5) * 0.204] }, 0xffffff, { uv: 'keep' })
        k.box('matte', 0.142, 0.006, 0.202, s * 0.073, 0.0085, 0, 0xe6dfcd, { r: 0.0004 })
      }
      for (let i = 0; i < 15; i++) k.add('metal', new T.TorusGeometry(0.0062, 0.0007, 5, 14), [0, 0.012, -0.092 + i * 0.0131], 0x9aa0a4)
      k.rod('gloss', 0.0042, 0.128, 0.07, 0.0245, 0.03, 0x1f3f7a, { axis: 'z', seg: 12, ry: 0.7 }), k.rod('metal', 0.0044, 0.012, 0.07 + 0.035 * sin(0.7), 0.0245, 0.03 + 0.035 * cos(0.7), 0xb9bdc0, { axis: 'z', seg: 12, ry: 0.7 })
    })
    k.at(-0.2, Y, -0.32, -1.35, () => {
      // Its rim dips where the piece is missing, and there the pale clay shows.
      const c = 0xefeadd, n = 72, gone = (i) => { const d = Math.atan2(sin((i / n) * 2 * PI - 0.95), cos((i / n) * 2 * PI - 0.95)); return 0.0125 * exp(-((d / 0.17) ** 4)) + 0.004 * exp(-(((d - 0.24) / 0.1) ** 2)) }
      const ring = (r, y, lip) => Array.from({ length: n }, (_, i) => [r * cos((i / n) * 2 * PI), y - (lip ? gone(i) : 0), r * sin((i / n) * 2 * PI)])
      k.loft('gloss', [ring(0.034, 0), ring(0.0385, 0.004), ring(0.0402, 0.05), ring(0.0402, 0.092, 1)], c)
      k.loft('matte', [ring(0.0402, 0.092, 1), ring(0.0365, 0.0925, 1)], 0xd8b48c)
      k.loft('gloss', [ring(0.0365, 0.0925, 1), ring(0.0362, 0.05), ring(0.034, 0.007)], c)
      k.lathe('gloss', [[0.0355, 0.052], [0, 0.052]], 0, 0, 0, 0x3a2416)
      k.add('gloss', new T.TorusGeometry(0.0245, 0.0055, 10, 20, PI), [0.039, 0.047, 0], c, { rz: -PI / 2 })
      // The joke on its side: a very small drawing, and a good deal of explanation.
      for (let i = 0; i < 6; i++) for (let j = 0; j < 7; j++) { const a = 1.25 + j * 0.105 + (i % 2) * 0.03; if ((i * 5 + j * 3) % 7) k.add('matte', new T.PlaneGeometry(0.0034, 0.0016), [0.0404 * sin(a - PI / 2 + 0.6), 0.072 - i * 0.0058, 0.0404 * cos(a - PI / 2 + 0.6)], 0x2f6f7a, { ry: a - PI / 2 + 0.6 }) }
    })
    for (const [x, y, z, r, q] of [[-0.68, Y, -0.38, 0.026, 1], [-0.98, 0, 0.46, 0.036, 2], [-1.16, 0, 0.3, 0.031, 3]]) crumpled(k, x, y, z, r, q)
    return null
  },
  /** On the visiting table: an engine the young man has drawn for him, part by part, and ten drafts folded small, a pen on top. */
  brought: (k) => {
    const engine = once('mat engine', () => new T.MeshStandardMaterial({ roughness: 0.95, vertexColors: true, side: T.DoubleSide, map: paint(512, 724, (c) => {
      const r = seeded('engine')
      c.fillStyle = '#f1ecdd', c.fillRect(0, 0, 512, 724), c.lineCap = 'round'
      const pen = (f, w = 2.2, a = 0.8) => { for (let i = 0; i < 2; i++) c.save(), c.translate(r() * 1.4, r() * 1.4), (c.strokeStyle = `rgba(52,54,64,${a * (i ? 0.45 : 1)})`), (c.lineWidth = w), c.beginPath(), f(), c.stroke(), c.restore() }
      const ring = (x, y, q) => () => c.arc(x, y, q, 0, 6.3)
      for (const x of [150, 256, 362]) {
        pen(() => c.rect(x - 40, 150, 80, 150)), pen(() => c.rect(x - 36, 196 + (x % 3) * 18, 72, 44), 3)
        for (let i = 0; i < 3; i++) pen(() => (c.moveTo(x - 36, 204 + (x % 3) * 18 + i * 9), c.lineTo(x + 36, 204 + (x % 3) * 18 + i * 9)), 1.2)
        pen(() => (c.moveTo(x - 9, 240 + (x % 3) * 18), c.lineTo(x - 20 + (x % 5) * 8, 400), c.moveTo(x + 9, 240 + (x % 3) * 18), c.lineTo(x + 6 + (x % 5) * 8, 400)))
        pen(ring(x - 6 + (x % 5) * 8, 408, 20)), pen(ring(x, 408, 44)), pen(() => (c.moveTo(x - 14, 150), c.lineTo(x - 14, 108), c.lineTo(x + 14, 108), c.lineTo(x + 14, 150)))
        for (let i = 0; i < 14; i++) pen(() => (c.moveTo(x - 40, 160 + i * 10), c.lineTo(x - 40 + 10, 152 + i * 10)), 1, 0.4)
      }
      pen(() => (c.moveTo(80, 408), c.lineTo(440, 408)), 4), pen(() => c.rect(92, 300, 328, 170), 2.6), pen(ring(442, 408, 52), 3), pen(ring(442, 408, 44), 1.4)
      for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283; pen(() => (c.moveTo(442 + cos(a) * 52, 408 + sin(a) * 52), c.lineTo(442 + cos(a) * 58, 408 + sin(a) * 58)), 2) }
      for (const [x, y, X, Q] of [[150, 126, 70, 80], [362, 218, 460, 190], [256, 408, 210, 540]]) pen(() => (c.moveTo(x, y), c.lineTo(X, Q), c.lineTo(X + 44, Q)), 1.2, 0.6)
      c.fillStyle = 'rgba(70,70,80,.10)'
      for (let i = 0; i < 26; i++) c.beginPath(), c.ellipse(60 + r() * 400, 120 + r() * 480, 10 + r() * 34, 6 + r() * 16, r() * 3, 0, 7), c.fill()
      c.strokeStyle = 'rgba(120,110,90,.35)', c.lineWidth = 2, c.beginPath(), c.moveTo(0, 362), c.lineTo(512, 362), c.stroke()
    }) }))
    k.at(0.5, 0.8, -0.24, 0.3, () => k.add(engine, (() => { const g = new T.PlaneGeometry(0.21, 0.297, 14, 18).rotateX(-PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, 0.0012 + 0.011 * Math.exp(-((z / 0.03) ** 2)) + 0.02 * max(0, x / 0.105 - 0.55) ** 2 * (0.5 + z * 2)) } g.computeVertexNormals(); return g })(), [0, 0, 0], 0xffffff, { uv: 'keep' }))
    k.at(0.42, 0.8, 0.2, -0.35, () => {
      for (let i = 0; i < 10; i++) k.box('matte', 0.152, 0.0022, 0.078, 0.003 * sin(i * 2.3), 0.0012 + i * 0.0029, 0.003 * sin(i * 3.1), i % 3 ? 0xf1ead9 : 0xe6dcc6, { r: 0.0008, ry: 0.05 * sin(i * 1.7) })
      k.rod('gloss', 0.0055, 0.13, 0.01, 0.036, 0.004, 0x1c2a3a, { axis: 'x', seg: 14, ry: 0.25 }), k.rod('metal', 0.0058, 0.008, 0.012, 0.036, 0.003, BRASS, { axis: 'x', seg: 14, ry: 0.25 })
    })
    return null
  },
  /** Julia dressed for the clinic as she would for a dinner: her straw hat with the red band, and a scarf, on the chair beside her. */
  finery: (k) => {
    const Y = 0.475
    // The hat leans on the chair back, crown to the room.
    k.at(-0.02, Y + 0.2, -0.1, [0, 1.2], () => {
      k.lathe('linen', [[0.2, 0], [0.196, 0.008], [0.1, 0.008], [0.094, 0.024], [0.09, 0.089], [0.07, 0.109], [0, 0.114]], 0, 0, 0, 0xe0b878, { seg: 40 }), k.lathe('satin', [[0.101, 0.01], [0.0975, 0.046]], 0, 0, 0, 0xc9563a, { seg: 40 })
      for (const s of [-1, 1]) k.ball('satin', 0.034, 0.1, 0.03, 0.03 + s * 0.035, 0xc9563a, { s: [0.5, 0.7, 1], seg: 12 })
    })
    k.sheet('wool', 24, 8, (u, v) => [0.24 + (v - 0.5) * 0.16 + 0.012 * sin(u * 7), Y + 0.012 + (u > 0.62 ? -((u - 0.62) ** 2) * 2.6 : 0) + 0.004 * sin(v * 12), -0.18 + min(u, 0.7) * 0.62 + (u > 0.7 ? (u - 0.7) * 0.12 : 0)], 0xd97a5a, { dim: (x, y, z) => (floor((z - y + 2) * 18) % 3 ? 1 : 1.5) })
    return null
  },
  /** Two sisters on one bicycle, in a frame that stands by the telephone and faces whoever comes along the hall. */
  sisters: (k, w) => {
    k.at(0, 0.72, 0, [0, -0.14], () => (k.box('wood', 0.25, 0.2, 0.014, 0, 0.1, -0.008, 0xe6d6b4, { r: 0.004, seg: 2 }), k.page('snapshot', 0.2, 0.15, 0, 0.1, 0.0002, { colour: new T.Color(2.4, 2.2, 1.9) })))
    k.box('wood', 0.05, 0.13, 0.006, 0, 0.782, -0.055, 0x7a4a2a, { rx: 0.35 })
    return null
  },
  /** Julia's bag on the bench, open: a lipstick, place cards for people who are not here. Nina's in the shelter, with a scarf. */
  handbag: (k, w) => {
    const Y = w.scene?.kind === 'yard' || w.scene?.kind === 'road' ? 0.55 : 0.475, c = w.life === 'nina' ? 0x3a3f55 : 0x7a2f3a
    k.box('leather', 0.32, 0.22, 0.13, 0, Y + 0.115, 0, c, { r: 0.035, seg: 4 }), k.box('leather', 0.3, 0.1, 0.012, 0, Y + 0.17, 0.066, tint(c, 0.82), { r: 0.006 }), k.box('metal', 0.03, 0.022, 0.01, 0, Y + 0.125, 0.074, BRASS, { r: 0.004 })
    for (const z of [-0.035, 0.035]) k.tube('leather', [[-0.09, Y + 0.215, z], [-0.075, Y + 0.33, z * 1.3], [0, Y + 0.37, z * 1.5], [0.075, Y + 0.33, z * 1.3], [0.09, Y + 0.215, z]], 0.007, tint(c, 0.7), { steps: 24, seg: 8 })
    if (w.life === 'nina') {
      k.sheet('wool', 30, 8, (u, v) => [-0.24 + u * 0.62, Y + 0.012 + (v - 0.5) * 0.004 + 0.2 * exp(-(((u - 0.4) / 0.17) ** 2)) + 0.05 * exp(-(((u - 0.4) / 0.3) ** 2)), 0.02 + (v - 0.5) * 0.17 + 0.012 * sin(u * 9)], 0xe0b060, { dim: (x) => (floor((x + 1) * 22) % 3 ? 1 : 0.62) })
    } else {
      k.rod('metal', 0.008, 0.045, 0.24, Y + 0.01, 0.06, BRASS, { axis: 'x', seg: 14 }), k.rod('gloss', 0.007, 0.02, 0.272, Y + 0.01, 0.06, 0xb0283a, { axis: 'x', seg: 14 })
      for (let i = 0; i < 4; i++) k.at(0.24 + i * 0.075, Y, -0.06 + (i % 2) * 0.05, 0.3 - i * 0.24, () => (k.page('card', 0.07, 0.04, 0, 0.018, 0.011, { rx: -0.5 }), k.page('card', 0.07, 0.04, 0, 0.018, -0.011, { rx: 0.5, ry: PI })))
    }
    return null
  },
}
export function furnish(type, ctx) {
  if (!Object.hasOwn(STANDING, type)) return null
  const w = room(ctx), k = new Kit(w.seed + type + (ctx.index ?? 0)), foot = STANDING[type](k, w)
  k.levels = { aldous: [0.722], nightdesk: [0.8], handbag: [0.475], ownbench: [1.25, 0.8], brought: [0.8], review: [0.8], counsel: [0.782] }[type]
  const out = k.done(foot?.lamps ? foot.foot : foot, foot?.lamps ?? [], null)
  // A lamp whose light sits inside its own shade: the shade would throw giant shadows over the walls.
  if (foot?.lamps) for (const m of out.group.children) m.castShadow = false
  return out
}
// Over Mr Aldous's bed: his daughter with him, long ago, and what the family has sent.
more('esther', 1, ['pins', 'N', -2.95, { list: [[-0.3, 1.66, 0.26, 0.2, 'drawn:sunflower'], [0.04, 1.72, 0.22, 0.29, 'leaf:0'], [-0.12, 1.4, 0.3, 0.23, ...photo('esther', 'aldous', 'garden', [[1, '#5a6b7a', DARK], [0.62, '#d9b45a', DARK, 1]])]] }])
// His own coat and scarf, behind the bench: he hangs them there himself, and wears them again in the other two rooms.
more('ibrahim', 1, ['pegs', 'N', -1.45, { wide: 0.7, y: 1.95, c: 0x5e3a22, list: [['coat', { c: 0x6d5a48, m: 'tweed' }], ['scarf', { c: 0x3a3f75 }]] }])
more('julia', 1, ['sideboard', 'S', -0.98, { w: 0.78, c: 0x8a4a2e, list: [['party', 0.02]] }])
more('ben', 2, ['sideboard', 'W', -3.72, { w: 0.84, c: 0x7a5232, lamp: -0.24, list: [['radio', 0.16]] }], ['pegs', 'W', -3.72, { wide: 0.76, y: 1.78, c: 0x7a5232, list: [['hat', { c: 0x5a5244, band: 0x2f2a24, felt: true }], ['scarf', { c: 0x5a6b55, band: 0xc08a3a }]] }])
/** Where a story says what lies beyond its open door, that is what one sees there: [place, kind]. */
const BEHIND = { ben: [/sickroom/i, 'father'], olga: [/sitting room/i, 'landing'], esther: [/staff room/i, 'morning'] }
export const behind = (ctx) => (BEHIND[ctx.life]?.[0].test(ctx.place) ? BEHIND[ctx.life][1] : null)
const ROOMS = {
  /** A father's bedroom at dusk: he lies on his side under a made blanket, turned to the window. A chair is drawn up, the lamp is low. */
  father(k, w) {
    const wood = 0x6a4630, wool = 0x6f7f9a, Z = -1.94, top = 0.53
    // The window he looks to: the last of the day over a hedge.
    const dusk = once('mat fatherwindow', () => new T.MeshBasicMaterial({ vertexColors: true, map: paint(192, 256, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 256), r = seeded('fatherwindow')
      g.addColorStop(0, '#6f7fa6'), g.addColorStop(0.45, '#c99a94'), g.addColorStop(0.72, '#e9b98a'), g.addColorStop(1, '#c98f6a'), (c.fillStyle = g), c.fillRect(0, 0, 192, 256)
      c.fillStyle = '#3c4a44'
      for (let i = 0; i < 60; i++) c.beginPath(), c.arc(r() * 192, 236 - r() * 22, 8 + r() * 14, 0, 7), c.fill()
      for (let i = 0; i < 26; i++) c.beginPath(), c.arc(140 + (r() - 0.5) * 56, 132 + (r() - 0.5) * 62, 7 + r() * 11, 0, 7), c.fill()
      c.fillRect(137, 150, 6, 90)
    }) }))
    k.add(dusk, new T.PlaneGeometry(0.8, 1.0), [-0.12, 1.6, -2.462], 0xc4bcb4, { uv: 'keep' })
    for (const s of [-1, 1]) k.box('painted', 0.06, 1.12, 0.05, -0.12 + s * 0.42, 1.6, -2.445, 0xe9e2d2), k.box('painted', 0.9, 0.06, 0.05, -0.12, 1.6 + s * 0.53, -2.445, 0xe9e2d2)
    k.box('painted', 0.026, 1.0, 0.03, -0.12, 1.6, -2.45, 0xe9e2d2), k.box('painted', 0.8, 0.026, 0.03, -0.12, 1.72, -2.45, 0xe9e2d2), k.box('painted', 0.98, 0.03, 0.12, -0.12, 1.06, -2.42, 0xe9e2d2)
    k.rod('wood', 0.012, 1.42, -0.12, 2.24, -2.38, wood, { axis: 'x' })
    for (const s of [-1, 1]) k.sheet('linen', 26, 6, (u, v) => [-0.12 + s * (0.4 + u * 0.28), 2.235 - v * 1.28, -2.385 + 0.022 * sin(u * 28)], 0xc4a88a)
    // Bed: its foot runs on into the corner; pillow and head lie where the door looks in.
    k.box('wood', 0.045, 0.98, 0.98, 0.47, 0.49, Z, wood, { r: 0.012, seg: 2 }), k.box('wood', 1.74, 0.2, 0.035, -0.4, 0.3, Z + 0.445, wood, { r: 0.006 }), k.box('linen', 1.72, 0.24, 0.9, -0.42, 0.41, Z, 0xf1ebe0, { r: 0.05, seg: 3 })
    k.box('wood', 0.05, 0.3, 0.05, 0.44, 0.15, Z + 0.44, wood)
    pillow(k, 0.24, 0.515, Z, 0.42, 0.66, 0.2, 0xf4efe4, 'linen')
    // Knees a little drawn up, one shoulder high: the blanket keeps the shape of him.
    const high = (x) => 0.25 * Math.exp(-(((x + 0.1) / 0.17) ** 2)) + 0.185 * Math.exp(-(((x + 0.36) / 0.2) ** 2)) + 0.235 * Math.exp(-(((x + 0.62) / 0.2) ** 2)) + 0.14 * Math.exp(-(((x + 1.0) / 0.22) ** 2)),
      over = (x, z, lift) => {
        const e = abs(z) - 0.45, mid = -0.1 * Math.exp(-(((x + 0.8) / 0.25) ** 2))
        return top + lift + high(x) * Math.exp(-(((z - mid) / 0.19) ** 2)) + 0.006 * sin(x * 21 + z * 13) - (e > 0 ? e * 4.2 : 0)
      },
      spread = (m, x0, x1, half, lift, c) => k.sheet(m, 40, 40, (u, v) => { const z = (v * 2 - 1) * half; return [mix(x0, x1, u), over(mix(x0, x1, u), z, lift), Z + Math.sign(z) * min(abs(z), 0.487 + lift * 0.4)] }, c)
    spread('wool', -1.27, -0.05, 0.515, 0.012, wool), spread('linen', -0.17, 0.02, 0.51, 0.034, 0xf4efe4), spread('tweed', -1.27, -0.86, 0.52, 0.036, 0xb59a72)
    // Shoulder in striped flannel, neck, and grey hair on the pillow; his face is toward the window.
    k.ball('linen', 0.11, 0.02, 0.635, Z - 0.005, 0xb4c0cc, { s: [1.05, 0.95, 1.45], seg: 24, rows: 16, dim: (x) => (abs((((x * 38) % 1) + 1) % 1 - 0.5) < 0.12 ? 0.62 : 1) })
    k.rod('matte', 0.046, 0.12, 0.115, 0.672, Z - 0.01, 0xc79a80, { axis: 'x', seg: 16 })
    k.ball('matte', 0.079, 0.205, 0.684, Z - 0.022, 0xcfa288, { s: [1.22, 0.95, 1.12], seg: 28, rows: 20 })
    k.ball('matte', 0.02, 0.172, 0.756, Z - 0.012, 0xc48f78, { s: [1.3, 0.5, 0.8] })
    k.ball('matte', 0.078, 0.226, 0.687, Z + 0.004, 0x9c9a96, { s: [1.2, 0.97, 1.1], seg: 28, rows: 20 })
    for (let i = 0; i < 110; i++) {
      // Combed once this morning and slept on since: short strands lying round the back of the head.
      const a = k.r() * PI * 2, t0 = 0.15 + k.r() * 1.35, turn = 0.25 + k.r() * 0.5, p = (t, b) => [0.226 + 0.0955 * cos(t) - 0.004 * t, 0.687 + 0.078 * sin(t) * sin(b), Z + 0.006 + 0.088 * sin(t) * cos(b)]
      if (cos(a) < -0.25 && t0 > 0.7) continue
      k.tube('matte', [p(t0, a), p(t0 + 0.2, a + turn * 0.4), p(t0 + 0.42, a + turn)], 0.0058, tint(0xb4b2ac, 0.88 + k.r() * 0.24), { steps: 4, seg: 4 })
    }
    // Bedside: the lamp turned low, a glass of water.
    k.box('wood', 0.34, 0.03, 0.34, 0.68, 0.6, -2.2, wood, { r: 0.006, seg: 2 }), k.box('wood', 0.3, 0.16, 0.3, 0.68, 0.51, -2.2, tint(wood, 0.9)), k.ball('metal', 0.012, 0.68, 0.51, -2.04, BRASS, { seg: 10, rows: 7 })
    for (const s of [-1, 1]) for (const z of [-1, 1]) k.rod('wood', 0.014, 0.44, 0.68 + s * 0.14, 0.22, -2.2 + z * 0.14, wood)
    k.at(0.62, 0.615, -2.26, 0, () => {
      k.lathe('gloss', [[0, 0], [0.045, 0], [0.047, 0.01], [0.02, 0.022], [0.034, 0.07], [0.012, 0.13], [0.009, 0.16], [0, 0.16]], 0, 0, 0, 0x8a9aa0, { seg: 24 })
      k.lathe(once('wallshade low', () => new T.MeshStandardMaterial({ color: 0xe9cfa0, emissive: 0xff9a40, emissiveIntensity: 0.55, roughness: 0.9, side: T.DoubleSide, vertexColors: true })), [[0.1, 0], [0.056, 0.13]], 0, 0.14, 0, 0xffffff, { seg: 28 })
    })
    k.at(0, 0, -2.468, 0, () => glowOn(k, w.wall, 0.62, 0.95, 1.3, 1.2, 0.42))
    k.lathe('glass', [[0, 0.003], [0.027, 0.003], [0.031, 0.1], [0.033, 0.1], [0.029, 0], [0, 0]], 0.755, 0.615, -2.12, 0xffffff, { seg: 20 }), k.lathe('glass', [[0, 0.004], [0.027, 0.004], [0.03, 0.07], [0, 0.07]], 0.755, 0.615, -2.12, 0xdcecf0, { seg: 18 })
    // The chair, drawn up close and turned to him.
    k.at(0.62, 0, -1.02, [0.42], () => {
      k.box('wood', 0.42, 0.03, 0.4, 0, 0.44, 0, wood, { r: 0.01, seg: 2 }), k.box('wool', 0.38, 0.045, 0.36, 0, 0.475, 0, 0x8a5a4a, { r: 0.018, seg: 3 })
      for (const s of [-1, 1]) k.rod('wood', 0.016, 0.44, s * 0.18, 0.22, -0.17, wood), k.rod('wood', 0.016, 0.9, s * 0.18, 0.45, 0.18, wood)
      for (const y of [0.62, 0.75, 0.87]) k.box('wood', 0.36, 0.05, 0.016, 0, y, 0.18, wood, { r: 0.005 })
    })
    k.box('wool', 1.0, 0.012, 0.62, 0.05, 0.006, -1.05, 0x6a5a58, { r: 0.004 })
    k.at(1.268, 0, -1.3, -PI / 2, () => framed(k, 0.1, 1.55, 0.5, 0.38, 'leaf:3', wood, { mount: 0.04 }))
    k.at(-1.268, 0, -1.3, PI / 2, () => framed(k, 0, 1.55, 0.4, 0.3, 'hills:5', wood, { mount: 0.03 }))
  },
  /** The landing of a block of flats: the lift, and the stairs going up beside it. */
  landing(k, w) {
    k.at(-0.18, 0, -2.468, 0, () => {
      for (const s of [-1, 1]) k.box('satin', 0.37, 1.96, 0.02, s * 0.187, 0.98, 0.012, 0xa9b0b2, { r: 0.002 }), k.box('satin', 0.07, 2.08, 0.05, s * 0.415, 1.04, 0.025, 0x6f8a80, { r: 0.004 })
      k.box('satin', 0.9, 0.1, 0.05, 0, 2.03, 0.025, 0x6f8a80, { r: 0.004 }), k.box('matte', 0.006, 1.96, 0.003, 0, 0.98, 0.0235, 0x24282a, { r: 0 })
      k.box('glass', 0.1, 0.5, 0.004, -0.17, 1.45, 0.024, 0xffffff, { r: 0 }), k.box('glow', 0.085, 0.48, 0.002, -0.17, 1.45, 0.0225, new T.Color(1.25, 1.0, 0.66), { r: 0 })
      k.box('metal', 0.075, 0.13, 0.008, 0.54, 1.12, 0.006, STEEL, { r: 0.003 }), k.rod('glow', 0.013, 0.006, 0.54, 1.14, 0.012, new T.Color(1.9, 0.75, 0.25), { axis: 'z', seg: 16 })
      for (let i = 0; i < 5; i++) k.rod(i === 3 ? 'glow' : 'matte', 0.012, 0.004, -0.12 + i * 0.06, 2.03, 0.052, i === 3 ? new T.Color(1.9, 0.9, 0.3) : 0x3a4442, { axis: 'z', seg: 12 })
      glowOn(k, w.wall, -0.17, 1.4, 1.5, 1.5, 0.2)
    })
    // Stairs climb away to the right, each step a solid block, with a rail one has held for years.
    for (let i = 0; i < 5; i++) k.box('matte', 0.24, 0.17 * (i + 1), 0.86, 0.6 + i * 0.16, 0.085 * (i + 1), -1.96, 0xb9b2a6, { r: 0.006 }), k.rod('metal', 0.009, 0.86, 0.6 + i * 0.16, 0.17 * (i + 1) + 0.43, -1.55, 0x3f5a52)
    k.tube('wood', [[0.46, 0.98, -1.55], [0.6, 1.04, -1.55], [1.24, 1.72, -1.55]], 0.021, 0x8a5a34, { steps: 16 })
    k.box('matte', 0.62, 0.014, 0.4, -0.02, 0.007, -0.5, 0x6a5a42, { r: 0.004 })
    k.at(-1.268, 0, -1.3, PI / 2, () => { for (let i = 0; i < 6; i++) k.box('satin', 0.2, 0.13, 0.05, -0.22 + (i % 3) * 0.22, 1.5 - (i > 2 ? 0.15 : 0), 0.026, 0x6f8a80, { r: 0.004 }), k.box('matte', 0.13, 0.009, 0.003, -0.22 + (i % 3) * 0.22, 1.53 - (i > 2 ? 0.15 : 0), 0.052, 0x24302c, { r: 0 }) })
  },
  /** The way out at the end of a night's work: a glazed door, and morning behind it. */
  morning(k, w) {
    k.at(0, 0, -2.468, 0, () => {
      const day = once('mat morningdoor', () => new T.MeshBasicMaterial({ vertexColors: true, map: paint(192, 384, (c) => {
        const g = c.createLinearGradient(0, 0, 0, 384), r = seeded('morningdoor')
        g.addColorStop(0, '#bcd6ea'), g.addColorStop(0.5, '#f6e2bc'), g.addColorStop(0.62, '#f0d2a0'), g.addColorStop(0.63, '#8fa87a'), g.addColorStop(1, '#b9b39f'), (c.fillStyle = g), c.fillRect(0, 0, 192, 384), (c.filter = 'blur(3px)')
        for (let i = 0; i < 40; i++) (c.fillStyle = i % 2 ? '#7f9a68' : '#94ad78'), c.beginPath(), c.arc(r() * 192, 236 - r() * 30, 8 + r() * 14, 0, 7), c.fill()
        c.fillStyle = '#cfc6b0', c.beginPath(), c.moveTo(74, 384), c.lineTo(90, 250), c.lineTo(104, 250), c.lineTo(150, 384), c.fill()
      }) }))
      k.add(day, new T.PlaneGeometry(0.72, 1.56), [0, 1.2, 0.012], 0xf0ece4, { uv: 'keep' })
      for (const s of [-1, 1]) k.box('painted', 0.11, 2.04, 0.04, s * 0.41, 1.02, 0.022, 0x5f8a80, { r: 0.004 }), k.box('painted', 0.06, 2.14, 0.06, s * 0.5, 1.07, 0.03, 0xe9ebe6, { r: 0.004 })
      k.box('painted', 0.72, 0.1, 0.04, 0, 1.99, 0.022, 0x5f8a80), k.box('painted', 0.72, 0.42, 0.04, 0, 0.21, 0.022, 0x5f8a80), k.box('painted', 0.72, 0.05, 0.036, 0, 1.12, 0.022, 0x5f8a80), k.box('painted', 1.06, 0.07, 0.06, 0, 2.1, 0.03, 0xe9ebe6)
      k.rod('metal', 0.014, 0.74, 0, 1.0, 0.085, STEEL, { axis: 'x' }), [-1, 1].forEach((s) => k.box('metal', 0.03, 0.05, 0.075, s * 0.36, 1.0, 0.055, STEEL))
    })
    k.box('matte', 0.96, 0.014, 0.6, 0, 0.007, -2.1, 0x4a4f4c, { r: 0.004 })
    const spill = once('mat morningfloor', () => new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexColors: true, map: paint(64, 128, (c) => { const g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(255,226,178,.55)'), g.addColorStop(1, 'rgba(255,226,178,0)'), (c.fillStyle = g), c.fillRect(6, 0, 52, 128) }) }))
    k.add(spill, new T.PlaneGeometry(0.8, 1.6).rotateX(-PI / 2), [0, 0.016, -1.64], 0xffffff, { uv: 'keep' })
  },
}
/** The passage behind an open door, seen from the room: a picture, a lamp, a skirting. Drawn in the frame of the door. */
export const passage = (ctx) => {
  const w = room(ctx), k = new Kit(w.seed + 'passage'), wood = w.home.wood
  hangFor(w.life)
  k.box('painted', 2.5, 0.12, 0.018, 0, 0.06, -2.46, 0xf1ebdf)
  for (const s of [-1, 1]) k.box('painted', 0.018, 0.12, 2.2, s * 1.262, 0.06, -1.36, 0xf1ebdf)
  const kind = behind(ctx)
  if (kind) ROOMS[kind](k, w)
  if (kind === 'father' || kind === 'landing') return k.done().group
  if (!kind) k.at(0, 0, -2.468, 0, () => {
    if (w.care) framed(k, 0.1, 1.62, 0.62, 0.45, 'hills:3', 0xd9b98c, { mount: 0.05 }), k.rod('wood', 0.021, 2.4, 0, 0.93, 0.075, 0xc99a68, { axis: 'x' })
    else framed(k, -0.08, 1.6, 0.5, 0.37, w.home.art + ':3', wood, { mount: 0.03 }), k.at(0.46, 0, 0, 0, () => PIECES.sconce.make(k, w, { y: 1.72 }))
  })
  // Its side walls, for whoever looks in at a slant: on one side what people take down on their way out, on the other what they pass.
  k.at(-1.268, 0, -1.3, PI / 2, () => {
    if (w.care || w.office) return framed(k, 0.35, 1.62, 0.5, 0.36, w.care ? 'leaf:7' : 'abstract:7', 0xd9b98c, { mount: 0.04 }), k.box('satin', 0.62, 0.86, 0.02, -0.45, 1.5, 0.01, 0xb9895a, { r: 0.004 }), [[-0.6, 1.72], [-0.36, 1.7], [-0.58, 1.38], [-0.32, 1.34]].forEach(([x, y], i) => k.page(['notice', 'rota', 'poster', 'calendar'][i], 0.2, 0.25, x, y, 0.024 + i * 0.001, { rz: (i - 1.5) * 0.02 }))
    k.box('wood', 1.1, 0.09, 0.022, 0, 1.72, 0.011, wood, { r: 0.006, seg: 2 })
    ;[-0.38, 0, 0.38].forEach((x) => hook(k, x, 1.72))
    WORN.coat(k, -0.38, 1.71, { c: tint(w.home.cloth, 0.75) }), WORN.scarf(k, 0, 1.71, { c: w.home.soft }), WORN.bag(k, 0.38, 1.71, { c: tint(w.home.accent, 0.9) })
  })
  k.at(1.268, 0, -1.3, -PI / 2, () => {
    if (w.care || w.office) return framed(k, 0, 1.62, 0.7, 0.5, w.care ? 'sea:7' : 'city:7', 0xd9b98c, { mount: 0.05 })
    k.box('wood', 0.8, 0.028, 0.2, 0.1, 0.92, 0.1, wood, { r: 0.006, seg: 2 })
    for (const s of [-1, 1]) k.box('wood', 0.028, 0.18, 0.16, 0.1 + s * 0.3, 0.82, 0.085, wood, { r: 0.004 })
    keep(k, 'bowl', -0.12, 0.934, 0.1, w.home.accent), keep(k, 'plantpot', 0.32, 0.934, 0.1)
    framed(k, 0.1, 1.55, 0.62, 0.46, (w.home.art === 'street' ? 'hills' : 'street') + ':7', wood, { mount: 0.04 })
  })
  if (!w.care && !w.office) {
    // A runner that keeps clear of the threshold.
    k.box('wool', 0.8, 0.012, 1.5, 0.12, 0.006, -1.5, tint(w.home.soft, 0.6), { r: 0.004 })
    for (const s of [-1, 1]) k.box('wool', 0.045, 0.0125, 1.5, 0.12 + s * 0.33, 0.0066, -1.5, 0xa89c84, { r: 0.004 })
  }
  return k.done().group
}
/** Builds the walls of a place, one group each: yields between pieces, and gives { side, group } when a wall is done. */
export function* wallwork(ctx, put) {
  const w = room(ctx), plan = planOf(w)
  if (!plan) return
  const [W, D] = ctx.size,
    doors = (side) => {
      const out = w.scene.props.filter((p) => p[0] === 'doorway').map(([, x, z]) => [x, z]), way = w.scene.door ?? w.scene.entry
      if (way) out.push(way)
      return out.filter(([x, z]) => (side === 'E' ? x > W / 2 - 0.6 : side === 'W' ? x < -W / 2 + 0.6 : z > D / 2 - 0.75 && abs(x) < W / 2 - 0.6)).map(([x, z]) => [local(side, side === 'S' ? x : z), 0.56])
    }
  const all = plan.flatMap((p) => (p[0] === 'rails' ? [['handrail', 'E', 0, { w: D - 0.1 }], ['handrail', 'W', 0, { w: D - 0.1 }]] : p[0] === 'attic' ? [['studs', 'E', 0, { w: D }], ['studs', 'W', 0, { w: D }], ['studs', 'S', 0, { w: W }]] : [p]))
  for (const side of 'NESW') {
    const mine = all.filter((p) => p[1] === side)
    if (!mine.length) continue
    const k = new Kit(`${w.life}|${w.place}|${side}`)
    for (const [type, , u, o = {}] of mine) {
      const piece = PIECES[type]
      if (o.name === 'cities') for (const view of views) view(), yield 'picture'
      for (const [name, given, sheen] of piece.pictures?.(o, w) ?? []) hangFor(w.life), art(name, sheen === true ? {} : sheen, given), yield 'picture'
      const more = ['handrail', 'studs'].includes(type) ? { ...o, skip: [...doors(side), ...(type === 'studs' ? mine.filter((p) => PIECES[p[0]].hole).map((p) => [local(side, p[2]), PIECES[p[0]].hole(p[3])[0] / 2 + 0.05]) : [])] } : o
      hangFor(w.life)
      // Between bare studs nothing can lie flat on the boards: it is fixed to the studs' faces.
      k.at(local(side, u), 0, plan.some((q) => q[0] === 'attic') && !['studs', 'window', 'ghost'].includes(type) ? 0.092 : 0, 0, () => piece.make(k, w, more))
      yield 'wall ' + type
    }
    put(side, yield* k.merging())
    yield 'wall ' + side
  }
}
// The corner each of them faces from the last seat, left of the window: what they put where they would see it.
more('ana', 3, ['frames', 'W', 1.75, { list: [pic(-0.3, 1.56, 0.44, 0.34, photo('ana', 'table', 'room', [[0.94, '#9a4a3a', GREY, 1], [1, '#51617d', DARK], [0.8, '#c9853e', DARK, 1], [0.6, '#5f8f6a', DARK]]), 0x8a5a34, { mount: 0.03 }), [0.16, 1.7, 0.3, 0.38, 'fruit:3', 0x9db09a, { mount: 0.03 }], [0.14, 1.3, 0.26, 0.2, 'drawn:table', 0xb8904a]] }])
more('peter', 3, ['shelves', 'N', -2.24, { wide: 0.56, deep: 0.16, c: 0xd9b98c, rows: [[1.42, null, [['photo', -0.13, 'snapshot'], ['plantpot', 0.14]]]] }], ['frames', 'N', -2.24, { list: [[0, 1.98, 0.36, 0.28, 'hills', 0xd9b98c, { mount: 0.04 }]] }])
more('ibrahim', 3, ['shelves', 'N', -2.26, { wide: 0.62, deep: 0.19, c: 0x7a4a2e, rows: [[1.18, [-0.28, 0.1, LEATHER], [['photo', 0.2, 'snapshot']]], [1.56, [-0.02, 0.28, LEATHER], [['plantpot', -0.17]]]] }], ['frames', 'W', -2.0, { list: [[0, 1.5, 0.4, 0.3, 'drawn:kite', 0x7a4a2e, { mount: 0.03 }]] }])
more('julia', 3, ['shelves', 'N', -2.38, { wide: 0.72, deep: 0.19, c: 0xe9d6c6, rows: [[1.3, null, [['photo', -0.22, 'postcard'], ['vase', 0.02, 0xc9563a], ['jar', 0.23, 0xd9a441]]], [1.68, null, [['hatbox', 0, 0x6f8f86]]]] }], ['frames', 'W', -1.95, { list: [[0, 1.6, 0.44, 0.58, 'abstract:1', 0xb8904a, { metal: true, mount: 0.03 }]] }])
more('rosa', 3, ['shelves', 'N', -2.26, { wide: 0.6, deep: 0.17, c: 0xcf9a6c, rows: [[1.32, null, [['plantpot', -0.18], ['jar', 0, 0x6f8a3a], ['plantpot', 0.18]]], [1.68, null, [['jug', -0.14, 0x86a77a], ['tin', 0.12, 0xc98bb0]]]] }], ['frames', 'W', -1.85, { list: [[0, 1.6, 0.36, 0.46, 'leaf:0', 0xcf9a6c, { mount: 0.04 }]] }])
more('samuel', 3, ['shelves', 'N', 2.2, { wide: 1.0, deep: 0.17, c: 0xc98f58, rows: [[1.42, null, [['canister', -0.36, 0xd9743a], ['canister', -0.2, 0xe6d9bd], ['jar', -0.02, 0x8a3a2a], ['jar', 0.12, 0xb98a3a], ['tomatoes', 0.34]]]] }], ['pins', 'N', 2.2, { list: [[-0.22, 1.82, 0.3, 0.24, 'drawn:bus'], [0.16, 1.84, 0.22, 0.29, 'month']] }])
// Ben's father's hall by the outer door: his few books, read many times, and the walk they both knew.
more('ben', 2, ['shelves', 'E', -3.78, { wide: 0.66, deep: 0.16, c: 0x7a5232, rows: [[1.24, [-0.3, 0.06, LEATHER], [['photo', 0.2, 'snapshot']]], [1.6, null, [['tin', -0.2, 0x8a7fae], ['plantpot', 0.02], ['jug', 0.22, 0xd9c9a4]]]] }], ['frames', 'N', 1.12, { list: [[0, 1.62, 0.42, 0.32, 'forest:4', 0xb8904a, { metal: true }]] }])
