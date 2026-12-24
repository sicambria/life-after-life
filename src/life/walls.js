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
const { sin, cos, PI, abs, min, max, floor } = Math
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
const WORN = {
  coat(k, x, y, { c = 0x54483e, m = 'wool', s = 1, long = 0.86, buttons = 0x2a1f1a, trim } = {}) {
    const w = 0.92 * s, L = long * s,
      cut = (t, wide, deep, fold) => Array.from({ length: 44 }, (_, i) => {
        const a = (i / 44) * PI * 2, f = sin(a) > -0.2 ? fold * (sin(a * 7 + x * 9) + 0.5 * sin(a * 11 + 1)) : 0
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
    for (let i = 0; i < 3; i++) k.rod('gloss', 0.01 * s, 0.006, x + 0.016, y - (0.42 + i * 0.15) * L, 0.156 * s, buttons, { axis: 'z', seg: 10 })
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
    k.tube('linen', [[x - 0.04, y - 0.26, 0.07], [x - 0.03, y - 0.02, 0.07], [x + 0.03, y - 0.02, 0.07], [x + 0.04, y - 0.26, 0.07]], 0.009, tint(c, 0.7), { steps: 14 })
  },
  apron(k, x, y, { c = 0xe9e2d0, stripe = 0x963030, long = 0.8 } = {}) {
    const S = new T.Color(stripe).lerp(new T.Color(0xffffff), 0.25).toArray()
    k.tube('linen', [[x - 0.09, y - 0.13, 0.045], [x - 0.03, y - 0.02, 0.07], [x + 0.03, y - 0.02, 0.07], [x + 0.09, y - 0.13, 0.045]], 0.006, c, { steps: 14, seg: 6 })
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
    k.tube('metal', [[x, y - 0.035, 0.05], [x, y + 0.01, 0.05], [x + 0.012, y + 0.02, 0.05]], 0.003, STEEL, { steps: 8 })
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
    c.fillStyle = g, c.fillRect(0, 0, 192, 256), (c.filter = 'blur(1.4px)')
    c.fillStyle = '#efe7d6', c.fillRect(24, 74, 62, 78), (c.fillStyle = { day: '#c3dcea', dawn: '#e9cdb8', dusk: '#e0a987', night: '#27345a' }[w.scene.sky]), c.fillRect(30, 80, 50, 66), (c.fillStyle = '#efe7d6'), c.fillRect(53, 80, 4, 66)
    c.fillStyle = 'rgba(255,214,150,.55)', c.beginPath(), c.arc(142, 92, 26, 0, 7), c.fill(), (c.fillStyle = '#fff0cf'), c.beginPath(), c.arc(142, 92, 10, 0, 7), c.fill()
    c.fillStyle = ink(0.3), c.fillRect(104, 172, 74, 44), (c.filter = 'none')
    const v = c.createLinearGradient(0, 0, 192, 256)
    v.addColorStop(0.3, 'rgba(255,255,255,0)'), v.addColorStop(0.42, 'rgba(255,255,255,.13)'), v.addColorStop(0.55, 'rgba(255,255,255,0)'), (c.fillStyle = v), c.fillRect(0, 0, 192, 256)
  })
  return new T.MeshStandardMaterial({ map, metalness: 0, roughness: 0.16, vertexColors: true })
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
const back = (k, w, y0, y1, deep, wall, lum, floorInk = 0x6a5a4a) => {
  // Side walls lean out so that a slanting look never finds the end of the room.
  const W = w / 2 + deep * 0.9, z = -0.15 - deep
  const shade = (x, y) => lum * (0.55 + 0.45 * Math.exp(-((x / (w * 0.6)) ** 2)) * mix(0.7, 1.1, min(1, max(0, (y - 0.4) / 2))))
  k.add('glow', new T.PlaneGeometry(W * 2, 2.9, 24, 12), [0, 1.35, z], wall, { dim: shade })
  for (const s of [-1, 1]) k.sheet('glow', 6, 6, (u, v) => [s * mix(w / 2 + 0.02, W, u), 2.8 - v * 2.9, mix(-0.145, z, u)], wall, { dim: () => lum * 0.5 })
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
  k.sheet('glow', 6, 6, (u, v) => [mix(-W, W, u), 0.02, mix(-0.145, z, v)], floorInk, { dim: () => lum * 0.7 })
  k.sheet('glow', 6, 6, (u, v) => [mix(-W, W, u), 2.75, mix(-0.145, z, v)], 0xe9e3d6, { dim: () => lum * 0.75 })
}
function lit(k, lum) { return (w, h, d, x, y, z, c, up = 1) => k.box('glow', w, h, d, x, y, z, c, { r: 0, dim: (a, b, e) => lum * (b > h * 0.49 ? 1.15 * up : e > d * 0.49 ? 0.8 : 0.5) }) }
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
    b(w + 1.6, 0.05, 0.6, 0, 0.93, -1.72, 0xd9cdb8), b(w + 1.6, 0.86, 0.5, 0, 0.47, -1.76, 0x8f5f78), b(w + 1.4, 0.5, 0.28, 0, 1.86, -1.9, 0xe9dfd4)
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
  /** A corridor going by, with a far window at its end. */
  corridor: (k, w, y0, y1, lum) => {
    back(k, w, y0, y1, 1.5, 0xc9d4d2, lum * 0.9, 0x9fa9a4)
    const b = lit(k, lum)
    b(w + 3, 0.95, 0.01, 0, 0.55, -1.63, 0x7fa39a), b(w + 3, 0.05, 0.03, 0, 1.04, -1.62, 0xe9e3d6)
    b(0.9, 2.1, 0.03, w * 0.2, 1.05, -1.62, 0xcfa877), b(1.02, 0.06, 0.04, w * 0.2, 2.13, -1.62, 0xe9e3d6), b(0.14, 0.6, 0.01, w * 0.2 + 0.26, 1.5, -1.6, 0x8fa8ac)
    k.box('glow', 0.5, 0.02, 1.1, -w * 0.2, 2.72, -0.9, new T.Color(1.4, 1.42, 1.4).multiplyScalar(lum), { r: 0 })
    k.box('glow', 0.4, 0.5, 0.004, -w * 0.28, 1.6, -1.632, dimmed(0xeadcc0, lum), { r: 0 }), b(0.46, 0.03, 0.02, -w * 0.28, 1.86, -1.62, 0xb98a5c), b(0.46, 0.03, 0.02, -w * 0.28, 1.34, -1.62, 0xb98a5c)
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
    pictures: (o, w) => [[`view:${w.scene.sky}:${o.what ?? 'trees'}`, null, true]],
    make: (k, w, o) => {
      const W = o.w ?? 1.1, [a, b] = o.y ?? [0.95, 2.15], sky = w.scene.sky
      casement(k, W, a, b, o.c ?? 0xe9e2d2, { bars: o.bars ?? [1, 1] })
      const g = art(`view:${sky}:${o.what ?? 'trees'}`), power = o.power ?? { day: 1.0, dawn: 0.95, dusk: 0.85, night: 0.5 }[sky]
      k.add(once('view lit ' + g.uuid, () => new T.MeshBasicMaterial({ map: g.map, vertexColors: true })), new T.PlaneGeometry(W + 1.5, b - a + 1.3), [0, (a + b) / 2 + 0.05, -0.75], new T.Color(1, 1, 1).multiplyScalar(power), { uv: 'keep' })
      // Beyond the glass: a ledge with pots, near enough to move against the view.
      if (o.pots !== false && !w.care) for (const [x, c] of [[-0.24, 0xb9673f], [0.2, 0xa85a3a]]) THINGS.plantpot(k, x * W, a + 0.02, -0.26, c)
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
      if (o.band) k.box('glass', o.w - 0.1, 0.24, 0.003, 0, mix(o.y[0], o.y[1], 0.42), -0.1, 0xffffff, { r: 0 }), k.box('matte', o.w - 0.1, 0.012, 0.002, 0, mix(o.y[0], o.y[1], 0.42) + 0.13, -0.098, 0xe9f0f0, { r: 0 }), k.box('matte', o.w - 0.1, 0.012, 0.002, 0, mix(o.y[0], o.y[1], 0.42) - 0.13, -0.098, 0xe9f0f0, { r: 0 })
      if (o.blind) for (let y = o.y[1] - 0.04; y > mix(o.y[1], o.y[0], o.blind); y -= 0.034) k.box('satin', o.w - 0.1, 0.0022, 0.028, 0, y, -0.05, 0xd9dcd8, { r: 0, rx: 0.6 })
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
      k.lathe(once('wallshade' + (o.shade ?? 0xf3dcb4), () => new T.MeshStandardMaterial({ color: o.shade ?? 0xf3dcb4, emissive: 0xffa04a, emissiveIntensity: 1.05, roughness: 0.9, side: T.DoubleSide, vertexColors: true })), [[0.088, 0.03], [0.055, 0.165]], 0, Y, 0.115, 0xffffff, { seg: 32, dim: (x, y) => 0.75 + 0.5 * Math.exp(-(((y - 0.09) / 0.05) ** 2)) })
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
      for (const x of [-0.62, 0.02, 0.52]) k.ball('metal', 0.007, x, 1.93 - (x > 0.4 ? 0.16 : 0), 0.02, BRASS, { seg: 8, rows: 6 })
    },
  },
  bunting: {
    span: (o) => [o.w / 2, 1.9, 2.4],
    make: (k, w, o) => {
      const n = Math.round(o.w / 0.17), inks = o.colours ?? [0xd9654a, 0xe9b93c, 0x5f9fc0, 0x86a77a, 0xe58ab0], y = (x) => (o.y ?? 2.3) - 0.14 * (1 - abs(((x / o.w + 0.5) * 2) % 1 * 2 - 1) ** 2)
      k.tube('linen', Array.from({ length: 25 }, (_, i) => { const x = (i / 24 - 0.5) * o.w; return [x, y(x), 0.022] }), 0.003, 0xf0e8d6, { steps: 60, seg: 4 })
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
      o.list.forEach(([kind, more], i) => k.at((i - (o.list.length - 1) / 2) * ((W - 0.3) / max(1, o.list.length - 1)), 0, 0.14 + (i % 2) * 0.02, [0.95 + 0.12 * sin(i * 3)], () => WORN[kind](k, 0, 1.85, more)))
      ;(o.low ?? []).forEach(([n, x, ink]) => keep(k, n, x, 0.146, 0.3, ink)), (o.top ?? []).forEach(([n, x, ink]) => keep(k, n, x, 2.04, 0.2, ink))
    },
  },
  /** The porter's own order: each tool on its hook. */
  brooms: {
    span: () => [0.62, 0.1, 1.95],
    make: (k) => {
      k.box('satin', 1.1, 0.09, 0.02, 0, 1.62, 0.01, 0xdfe3e0, { r: 0.005 })
      ;[[-0.42, 0x3f7f8c], [-0.16, 0xd9a441]].forEach(([x, c], i) => {
        k.rod('wood', 0.0125, 1.32, x, 1.06, 0.06, 0xc99a62), k.box('satin', 0.03, 0.05, 0.05, x, 1.62, 0.045, IRON)
        k.box('wood', 0.3, 0.035, 0.055, x, 0.4, 0.06, 0x8a5a34, { r: 0.01 })
        for (let j = 0; j < 22; j++) k.box('matte', 0.011, 0.085, 0.045, x - 0.138 + j * 0.0131, 0.342, 0.06, tint(c, 0.8 + k.r() * 0.35), { r: 0, rz: (j / 21 - 0.5) * -0.2 })
      })
      k.box('satin', 0.24, 0.018, 0.2, 0.12, 0.98, 0.05, 0x4a7f9a, { r: 0.006, rx: PI / 2 }), k.box('satin', 0.24, 0.05, 0.02, 0.12, 0.89, 0.06, 0x4a7f9a), k.rod('satin', 0.011, 0.44, 0.12, 1.3, 0.05, 0x4a7f9a), k.box('satin', 0.03, 0.05, 0.05, 0.12, 1.62, 0.045, IRON)
      WORN.towel(k, 0.4, 1.6, { c: 0xe9e2c8, band: 0x4a7f9a }), WORN.keys(k, 0.52, 1.6, { n: 5 })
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
  /** Fence pickets waiting to go up, a level, a saw. */
  fence: {
    deep: 0.26,
    span: () => [0.66, 0, 1.7],
    make: (k) => {
      for (let i = 0; i < 6; i++) k.at(-0.42 + i * 0.125, 0, 0.17 - (i % 2) * 0.03, [0, -0.09, (k.r() - 0.5) * 0.05], () => { k.box('wood', 0.09, 1.42, 0.02, 0, 0.71, 0, tint(0xd9b482, 0.85 + k.r() * 0.3), { r: 0.003 }); k.add('wood', new T.CylinderGeometry(0.045, 0.045, 0.02, 3).rotateX(PI / 2), [0, 1.44, 0], 0xd9b482) })
      k.at(0.42, 0.5, 0.1, [0, -0.06, 0.05], () => (k.box('gloss', 0.055, 0.95, 0.026, 0, 0.42, 0, 0xe0a63a, { r: 0.004 }), [0.2, 0.62].forEach((y) => k.rod('glass', 0.012, 0.045, 0, y, 0.014, 0xd9f08a, { axis: 'x' }))))
      k.at(0.56, 1.24, 0.03, [0, 0, 0.12], () => (k.sheet('metal', 1, 1, (u, v) => [mix(-0.02 - v * 0.045, 0.045, u) , -v * 0.44, 0], 0xb9bec3), k.box('wood', 0.09, 0.12, 0.022, 0.0, 0.05, 0, 0x8a4f2c, { r: 0.012, seg: 2 })))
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
        k.add('linen', new T.TorusGeometry(0.014, 0.004, 5, 12), [x, 1.88, 0.07], 0xd9c49a, { rx: PI / 2 })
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
      ['pegs', 'E', 0.62, { wide: 0.66, list: [['bag', { c: 0xd9c49a }], ['towel', { band: 0xb9654a }]] }],
    ],
    [
      ['pegs', 'W', 0.35, { wide: 1.2, shelf: [['hatbox', -0.36, 0x6f8f86], ['tin', 0.05, 0x9a3f36]], list: [['coat', { c: 0x7a5a48, m: 'tweed' }], ['scarf', { c: 0xb9654a }], ['umbrella', {}], ['bag', {}]] }],
      ['frames', 'W', 1.72, { list: [pic(0, 1.62, 0.34, 0.44, photo('ana', 'sisters', 'steps', [[0.8, '#d9b45a', DARK, 1], [0.72, '#b5506b', DARK, 1]]), 0x8a5a34, { mount: 0.04 })] }],
      ['ghost', 'W', 2.28, { w: 0.36, h: 0.46, y: 1.62 }],
      ['sconce', 'W', 2.86],
      ['mirror', 'E', -1.5, { w: 0.5, h: 0.8, shelf: [['bowl', -0.12, 0x7fa0c8], ['photo', 0.14, 'snapshot']] }],
      ['frames', 'E', -2.55, { list: [[0, 1.62, 0.62, 0.46, 'hills:5', 0xb8904a, { metal: true }]] }],
      ['pegs', 'E', 1.22, { wide: 0.44, y: 1.6, list: [['keys', {}], ['keys', { n: 1 }]] }],
      ['sconce', 'E', 2.98],
      ['frames', 'S', -1.05, { list: [pic(0, 1.72, 0.26, 0.2, photo('ana', 'house', 'garden', [[0.7, '#7a5a48', DARK]]), 0x8a5a34), pic(0, 1.42, 0.26, 0.2, photo('ana', 'son', 'sea', [[0.6, '#3a6fb0', DARK], [0.96, '#9a4a3a', DARK, 1]]), 0x3a2a20)] }],
    ],
    null,
  ],
  samuel: [
    [
      ['brooms', 'E', 4.72],
      ['window', 'W', 3.35, { w: 1.2, y: [1.22, 2.2], blind: 0.3 }],
      ['sheet', 'W', 1.75, { name: 'names', w: 0.95, h: 0.68, y: 1.62, bare: true, shine: 0.25, tray: true }],
      ['window', 'E', 1.35, { w: 1.2, y: [1.22, 2.2], blind: 0.45 }],
      ['string', 'W', -0.85, { w: 1.3, s: 0.2, y: 1.95, n: 5, list: [['drawn:lion'], ['poster', undefined, 0.75], ['drawn:boat'], ['sea:3']] }],
      ['window', 'W', -4.4, { w: 1.2, y: [1.22, 2.2], blind: 0.2 }],
      ['frames', 'E', -1.2, { list: [[0, 1.62, 0.7, 0.5, 'leaf:0', 0xd9b98c, { mount: 0.05 }]] }],
      ['frames', 'S', -1.18, { list: [[0, 1.62, 0.36, 0.5, 'poster', 0xd9b98c]] }],
      ['frames', 'S', 1.18, { list: [[0, 1.62, 0.36, 0.28, 'leaf:2', 0xd9b98c]] }],
      ['rails'],
    ],
    null,
    [
      ['pegs', 'S', -1.55, { wide: 1.5, shelf: [['tin', -0.5, 0x5d86a0], ['shoebox', 0.05], ['tomatoes', 0.5]], list: [['coat', { c: 0x2f4a6a, trim: 0x22364e, long: 0.72 }], ['keys', { n: 6 }], ['coat', { c: 0xd9743a, s: 0.62, buttons: 0xf0e0b0 }], ['satchel', { c: 0x3c8a5a }]] }],
      ['frames', 'S', 0.35, { list: [pic(-0.3, 1.66, 0.42, 0.32, photo('samuel', 'wedding', 'steps', [[1, '#23262e', DARK], [0.94, '#f4ecdc', DARK, 1]]), 0x8a5a34, { mount: 0.03 }), pic(0.16, 1.78, 0.28, 0.21, photo('samuel', 'crew', 'steps', [[1, '#2f5a7a', DARK], [0.95, '#2f5a7a', DARK], [1, '#5f8f8a', GREY], [0.92, '#5f8f8a', DARK, 1]]), 0x3a2a20), pic(0.16, 1.5, 0.28, 0.22, ['drawn:bus'], 0xe0b040)] }],
      ['pins', 'E', 0.72, { list: [[-0.26, 1.66, 0.3, 0.24, 'drawn:fractions'], [0.12, 1.78, 0.26, 0.2, 'drawn:football'], [0.1, 1.5, 0.24, 0.19, 'drawn:sweep']] }],
      ['sideboard', 'E', -0.75, { w: 1.3, c: 0x9a5f38, list: [['radio', -0.4], ['pots', 0.02, 0xd9d2bc], ['photo', 0.3, 'snapshot'], ['photo', 0.5, 'postcard']] }],
      ['shelves', 'E', -0.75, { wide: 1.2, c: 0xc98f58, rows: [[1.5, null, [['pots', -0.42, 0x4a7a8c], ['pots', -0.16, 0xc9563a], ['pots', 0.1, 0xe0b040], ['jug', 0.38]]]] }],
      ['window', 'W', -0.75, { w: 1.1, what: 'garden' }],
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
      ['window', 'W', -1.1, { w: 1.1, y: [1.45, 2.25], bars: [2, 0], blind: 0.02 }],
      ['shelves', 'W', 1.2, { wide: 1.3, deep: 0.2, c: 0xc9a878, rows: [[1.52, [-0.6, 0.3, FULL], [['blocks', 0.42]]]] }],
      ['string', 'E', -0.4, { w: 1.5, s: 0.22, y: 1.98, list: [['drawn:rainbow'], ['drawn:birds'], ['certificate'], ['drawn:kite']] }],
    ],
    [
      ['sheet', 'S', -1.55, { name: 'cities', w: 1.25, h: 0.85, y: 1.62, c: 0x7a4a2e }],
      ['pegs', 'S', 0.55, { wide: 2.1, shelf: [['blankets', -0.72], ['roll', -0.1], ['slippers', 0.42, 0x7a3f3a], ['slippers', 0.68, 0x3a5a6a], ['slippers', 0.92, 0x9a7a3a]], list: [['coat', { c: 0x6d5a48, m: 'tweed' }], ['coat', { c: 0x3f5a6a, s: 0.9 }], ['coat', { c: 0xb0503a, s: 0.62, buttons: 0xf0e0b0 }], ['scarf', { c: 0x3a3f75 }], ['keys', { n: 7 }], ['bag', {}]] }],
      ['frames', 'W', -0.75, { list: [pic(-0.34, 1.6, 0.4, 0.3, photo('ibrahim', 'table', 'room', [[1, '#4a4a58', GREY], [0.9, '#8a5a3a', DARK, 1], [0.95, '#3f6a5a', DARK], [0.6, '#b5506b', DARK, 1]]), 0x7a4a2e, { mount: 0.03 }), pic(0.12, 1.78, 0.28, 0.2, photo('ibrahim', 'two', 'steps', [[0.98, '#5a6a8a', DARK], [0.9, '#d9b45a', DARK, 1]]), 0xb8904a, { metal: true }), pic(0.12, 1.5, 0.28, 0.2, photo('ibrahim', 'family', 'street', [[1, '#6a4a3a', DARK], [0.9, '#3a6f7a', DARK, 1], [0.5, '#c9563a', DARK], [0.42, '#e0b040', DARK]]), 0x3a2a20), pic(0.46, 1.64, 0.24, 0.32, photo('ibrahim', 'one', 'street', [[1, '#8a3f3f', DARK]]), 0x7a4a2e)] }],
      ['frames', 'E', -1.45, { list: [[0, 1.6, 0.3, 0.4, 'drawn:door', 0x7a4a2e]] }],
      ['frames', 'E', 1.35, { list: [[0, 1.6, 0.6, 0.44, 'hills:8', 0xb8904a, { metal: true }]] }],
    ],
  ],
  peter: [
    [
      ['glazing', 'S', -0.7, { w: 3.6, y: [0.95, 2.5], room: 'floor', lum: 1, bars: [2, 0], c: 0x3a4450, band: true }],
      ['frames', 'S', 2.55, { list: [[0, 1.62, 0.84, 0.52, 'plan', 0x23272f, { mount: 0.05, metal: true }]] }],
      ['sheet', 'W', 1.2, { name: 'skyline', w: 1.9, h: 0.6, y: 1.72, c: 0x23272f }],
      ['shelves', 'W', -0.95, { wide: 1.0, c: 0x4a2f20, rows: [[1.3, null, [['model', -0.14], ['helmet', 0.33]]], [1.86, [-0.46, 0.1], [['award', 0.24], ['trophy', 0.38]]]] }],
      ['frames', 'E', -1.05, { list: [[-0.3, 1.62, 0.5, 0.34, 'wing', 0x23272f, { mount: 0.04, metal: true }], [0.24, 1.62, 0.34, 0.26, 'certificate', 0xb08d4a, { metal: true }]] }],
      ['frames', 'N', 0, { list: [[0, 2.35, 1.0, 0.5, 'plan', 0x23272f, { metal: true }]] }],
    ],
    [
      ['window', 'W', 4.35, { w: 1.2, y: [1.22, 2.2], what: 'garden' }],
      ['window', 'E', 0.6, { w: 1.3, y: [1.22, 2.2], what: 'garden' }],
      ['frames', 'W', 2, { list: [[0, 1.68, 0.9, 0.62, 'hills:3', 0xb98a5c, { mount: 0.05 }]] }],
      ['frames', 'W', -0.6, { list: [[0, 1.9, 0.6, 0.44, 'sea:4', 0xb98a5c, { mount: 0.04 }]] }],
      ['frames', 'E', -1.4, { list: [[0, 1.65, 0.8, 0.56, 'wheat:2', 0xb98a5c, { mount: 0.05 }]] }],
      ['memory', 'E', -3.4, { list: [photo('peter', 'boy', 'garden', [[0.98, '#5a6470', GREY], [0.6, '#b04a3a', SANDY]]), ['wing'], ['skyline']], things: [['glasses', 0.02, 1.43]] }],
      ['memory', 'W', -3.7, { list: [photo('peter', 'neighbour', 'sea', [[0.95, '#d9b45a', GREY, 1]]), ['leaf:1'], ['drawn:dog']], things: [['yarn', 0.05, 1.43]] }],
      ['frames', 'S', -1.1, { list: [[0, 1.62, 0.4, 0.3, 'leaf:2', 0xb98a5c]] }],
      ['frames', 'S', 1.1, { list: [[0, 1.62, 0.4, 0.3, 'leaf:0', 0xb98a5c]] }],
      ['rails'],
    ],
    [
      ['glazing', 'S', -0.4, { w: 1.9, y: [1.22, 2.2], room: 'corridor', lum: 0.9, bars: [1, 0], blind: 0.24 }],
      ['frames', 'S', 1.75, { list: [[0, 1.65, 0.5, 0.66, 'leaf:1', 0xd9b98c, { mount: 0.06 }]] }],
      ['wardcurtain', 'W', -1.1, { w: 2.2, open: 0.36 }],
      ['frames', 'W', 0.95, { list: [[0, 1.65, 0.95, 0.66, 'sea:4', 0xd9b98c, { mount: 0.05 }]] }],
      ['pegs', 'E', 0.35, { wide: 0.6, list: [['coat', { c: 0x23282f, long: 1.0 }], ['scarf', { c: 0x4b5a70, band: 0x8b929c }]] }],
      ['frames', 'E', -0.85, { list: [[0, 1.65, 0.7, 0.5, 'hills:3', 0xd9b98c, { mount: 0.05 }]] }],
    ],
  ],
  tomas: [
    [
      ['instruments', 'S', -0.35],
      ['sheet', 'S', 1.9, { name: 'weddings', w: 1.35, h: 0.95, y: 1.6, c: 0x9a6340 }],
      ['pins', 'S', -2.35, { list: [[-0.28, 1.62, 0.44, 0.62, 'gig'], [0.24, 1.7, 0.4, 0.55, 'playbill']] }],
      ['pegs', 'W', 0.45, { wide: 1.15, list: [['coat', { c: 0x1f2126, trim: 0x3a2630 }], ['hat', { c: 0x2a2624, felt: true, band: 0x8a3f3f }], ['scarf', { c: 0x8a3f3f, band: 0xc79a4a }]] }],
      ['frames', 'W', -0.95, { list: [pic(0, 1.7, 0.46, 0.34, photo('tomas', 'band', 'stage', [[1, '#8a3f3f', DARK], [0.98, '#2f4a6a', SANDY], [0.94, '#d9b45a', DARK, 1], [1.02, '#3f5a4a', DARK]]), 0x3a2a20)] }],
      ['window', 'E', 0.1, { w: 1.2, what: 'roofs' }],
      ['shelves', 'W', 1.75, { wide: 0.8, rows: [[1.5, null, [['records', -0.2], ['trophy', 0.14], ['tin', 0.3, 0x8a3f3f]]]] }],
    ],
    [
      ['sheet', 'S', -0.45, { name: 'stars', w: 1.25, h: 0.78, y: 1.55, bare: true }],
      ['bunting', 'S', 0, { w: 4.1, y: 2.38 }],
      ['sheet', 'S', 0.72, { name: 'growth', w: 0.17, h: 0.95, y: 1.28, bare: true, c: 0xd9a85c }],
      ['pegs', 'E', 0.35, { wide: 0.96, y: 1.6, c: 0xe9e1d0, list: [['dress', { c: 0xd9a441, long: 0.62 }], ['satchel', { c: 0x7a5a9a }], ['coat', { c: 0xc9563a, s: 0.66, buttons: 0xf6e0b0 }]] }],
      ['frames', 'W', -0.75, { list: [[-0.36, 1.55, 0.42, 0.33, 'drawn:guitar', 0xe0b040], pic(0.12, 1.72, 0.3, 0.22, photo('tomas', 'lena', 'garden', [[1, '#59708c', DARK], [0.6, '#e0a040', DARK, 1]]), 0xf0ece2), [0.12, 1.42, 0.3, 0.23, 'drawn:cat', 0x8fb0c8]] }],
      ['shelves', 'E', -0.75, { wide: 0.7, paint: true, c: 0xe9e1d0, rows: [[1.45, [-0.33, 0.05, BOOKS], [['bear', 0.2]]]] }],
    ],
    [
      ['attic'],
      ['wardrobe', 'S', -1.5, { w: 1.3, c: 0x7a4a2c, list: [['coat', { c: 0x6a1f2a, trim: 0xc79a4a, buttons: 0xe0b040, long: 0.76 }], ['coat', { c: 0x22252c }], ['dress', { c: 0x4f6a8a }], ['coat', { c: 0x8a7a5a, m: 'tweed' }]], low: [['shoes', -0.36], ['hatbox', 0.24, 0x8a3f3f]], top: [['shoebox', -0.36], ['hatbox', 0.24, 0x59708c]] }],
      ['frames', 'S', 0.35, { list: [[0, 1.5, 0.42, 0.58, 'gig', 0x3a2a20]] }],
      ['frames', 'S', 1.6, { list: [[0, 1.5, 0.42, 0.58, 'playbill', 0x3a2a20]] }],
      ['shelves', 'W', -0.45, { wide: 1.1, c: 0x8a6038, rows: [[1.18, null, [['records', -0.36], ['shoebox', 0.0], ['tin', 0.34, 0x4f6a8a]]], [1.58, [-0.5, -0.1], [['radio', 0.14], ['trophy', 0.42]]]] }],
      ['frames', 'W', 0.72, { list: [pic(0, 1.5, 0.44, 0.33, photo('tomas', 'young', 'stage', [[1, '#c9563a', DARK]]), 0x5a3a26)] }],
      ['pegs', 'E', -0.2, { wide: 1.0, y: 1.6, c: 0x8a6038, list: [['hat', { c: 0x3a2a24, felt: true, band: 0xc79a4a }], ['scarf', { c: 0x8a3f3f, band: 0xc79a4a }], ['bag', { c: 0x9a7a4a }]] }],
    ],
  ],
  nina: [
    [
      ['glazing', 'S', 0.7, { w: 3.2, y: [0.95, 2.45], room: 'party', lum: 0.85, bars: [2, 0], c: 0xe9e6ea }],
      ['sheet', 'S', -2.35, { name: 'seating', w: 0.95, h: 0.68, y: 1.62, bare: true, tray: true, shine: 0.25 }],
      ['pins', 'W', -0.95, { list: [[-0.52, 1.8, 0.24, 0.18, 'sea:1'], [-0.22, 1.78, 0.26, 0.2, 'street:3'], [0.1, 1.82, 0.22, 0.17, 'leaf:1'], [0.4, 1.78, 0.26, 0.2, 'abstract:1'], [-0.44, 1.5, 0.3, 0.23, 'fruit:2'], [-0.08, 1.48, 0.24, 0.32, 'leaf:2'], [0.26, 1.5, 0.28, 0.21, 'city:4'], [0.55, 1.5, 0.18, 0.24, 'wheat:1']] }],
      ['frames', 'W', 1.4, { list: [-0.66, 0, 0.66].map((x, i) => pic(x, 1.66, 0.52, 0.38, photo('nina', 'party' + i, ['room', 'stage', 'garden'][i], [[[0.98, '#e58ab0', DARK, 1], [1, '#3a3f55', DARK], [0.94, '#e0b060', SANDY, 1]], [[1, '#7d74a8', DARK], [0.96, '#b5506b', DARK, 1], [1.02, '#2f4a5a', SANDY], [0.95, '#8fd0c8', DARK, 1]], [[0.95, '#f4ecdc', DARK, 1], [1, '#23262e', DARK]]][i]), 0xf0ece6, { mount: 0.04 })) }],
      ['pegs', 'E', 1.02, { wide: 0.7, c: 0xe0bd92, list: [['passes'], ['coat', { c: 0xb5506b, long: 0.9 }]] }],
      ['sheet', 'E', -1.5, { name: 'abstract:1', w: 1.0, h: 0.72, y: 1.66, c: 0xf0ece6 }],
    ],
    [
      ['frames', 'S', 0, { list: [[-0.4, 1.6, 0.42, 0.56, 'leaf:1', 0x23242c, { mount: 0.07, metal: true }], [0.4, 1.6, 0.42, 0.56, 'leaf:2', 0x23242c, { mount: 0.07, metal: true }]] }],
      ['pegs', 'W', 0.15, { wide: 0.7, y: 1.66, c: 0x23242c, list: [['passes'], ['coat', { c: 0x2a2c3a, long: 0.72 }]] }],
      ['mirror', 'E', -1.05, { w: 0.5, h: 1.1, y: 1.5, c: 0x23242c }],
      ['ghost', 'W', 1.2, { w: 0.5, h: 0.4, y: 1.62 }],
    ],
    null,
  ],
  esther: [
    [
      ['glazing', 'S', -1.9, { w: 2.2, y: [1.22, 2.2], room: 'station', lum: 0.62, bars: [1, 0], blind: 0.18 }],
      ['sheet', 'S', 1.35, { name: 'names', w: 0.95, h: 0.68, y: 1.62, bare: true, tray: true, shine: 0.25 }],
      ['frames', 'S', 2.8, { list: [[0, 1.62, 0.5, 0.66, 'poster', 0xd9b98c]] }],
      ['wardcurtain', 'W', -1.6, { w: 2.5, open: 0.3, c: 0x9cc0c4 }],
      ['wardcurtain', 'E', -1.6, { w: 2.5, open: 0.55, c: 0x9cc0c4 }],
      ['window', 'W', 1.1, { w: 1.2, y: [1.22, 2.2], blind: 0.35 }],
      ['frames', 'E', 0.65, { list: [[0, 1.64, 0.85, 0.6, 'wheat:2', 0xd9b98c, { mount: 0.05 }]] }],
    ],
    [
      ['lockers', 'S', -0.55, { n: 5, colours: [0x7fa0a4, 0x86a890, 0x7fa0a4, 0xd9b870, 0x7fa0a4], own: 3, top: [['hatbox', -0.5, 0xd9654a], ['plantpot', 0.1], ['shoebox', 0.55]] }],
      ['pegs', 'S', 1.55, { wide: 0.7, list: [['coat', { c: 0x4f7f8a, long: 0.8 }], ['bag', { c: 0xe6c25a }]] }],
      ['window', 'W', -0.9, { w: 1.05, y: [1.22, 2.1], what: 'garden' }],
      ['pins', 'W', 0.6, { list: [[-0.36, 1.68, 0.34, 0.26, 'hills:2'], [0.02, 1.76, 0.28, 0.2, 'drawn:sunflower'], [0.36, 1.66, 0.26, 0.36, 'poster'], [0.0, 1.48, 0.26, 0.2, 'leaf:0']] }],
      ['shelves', 'E', 0.05, { wide: 0.95, deep: 0.17, c: 0xd0a070, rows: [[1.42, null, [['mug', -0.38, 0xd9654a], ['mug', -0.24, 0xe6c25a], ['mug', -0.1, 0x5c8f6b], ['mug', 0.05, 0xf0ece2], ['mug', 0.2, 0x4f7f9a], ['tin', 0.37, 0x5c8f6b]]], [1.76, null, [['plantpot', -0.3], ['jar', -0.05], ['jar', 0.08], ['canister', 0.28, 0xe6c25a]]]] }],
    ],
    null,
  ],
  david: [
    [
      ['pegboard', 'S', 1.1, { w: 1.5 }],
      ['shelves', 'S', -1.0, { wide: 1.3, deep: 0.36, rows: [[1.3, null, [['computer', -0.42], ['computer', 0.02, 0xb9bcae], ['robot', 0.4], ['cube', 0.55]]], [1.86, [-0.62, 0.2, TOOLS], [['globe', 0.42]]]] }],
      ['sheet', 'E', -0.55, { name: 'sketch', w: 1.15, h: 0.68, y: 1.55, bare: true, tray: true, shine: 0.2 }],
      ['frames', 'W', 0.95, { list: [[0, 1.65, 0.6, 0.43, 'forest:2', 0x2a2c31, { mount: 0.04 }]] }],
      ['sconce', 'W', 1.75, { y: 1.7 }],
    ],
    [
      ['glazing', 'S', -0.7, { w: 3.6, y: [0.95, 2.4], room: 'office', lum: 0.8, bars: [2, 0], band: true, c: 0x4a5866 }],
      ['frames', 'S', 2.3, { list: [[0, 1.62, 0.7, 0.5, 'city:9', 0x4a5866, { mount: 0.05, metal: true }]] }],
      ['sheet', 'W', 0.45, { name: 'incident', w: 1.7, h: 0.88, y: 1.55, bare: true, tray: true, shine: 0.18 }],
      ['sheet', 'E', -0.4, { name: 'sketch', w: 1.2, h: 0.71, y: 1.6, bare: true, tray: true, shine: 0.2 }],
    ],
    null,
  ],
  ben: [
    [
      ['sheet', 'S', -0.75, { name: 'map', w: 1.35, h: 0.93, y: 1.6, pins: 9, c: 0x7a5232 }],
      ['longclock', 'S', -2.1],
      ['window', 'S', 1.3, { w: 1.2, what: 'garden' }],
      ['frames', 'W', 0, { list: [pic(0, 1.62, 0.3, 0.4, photo('ben', 'two', 'garden', [[1, '#5a6b55', SANDY], [0.92, '#8a7fae', '#9a6a3a', 1]]), 0x7a5232)] }],
      ['frames', 'E', 0.6, { list: [[-0.14, 1.72, 0.44, 0.32, 'forest:3', 0x7a5232, { mount: 0.03 }], [0.24, 1.44, 0.26, 0.2, 'hills:2', 0x3a2a20], [-0.18, 1.4, 0.34, 0.24, 'route', 0x3a2a20]] }],
      ['pegs', 'W', 2.02, { wide: 0.5, list: [['stick'], ['hat', { c: 0x8a7a5a, felt: true, band: 0x4a3a2a }]] }],
    ],
    [
      ['frames', 'W', 2.75, { list: [pic(-0.3, 1.62, 0.4, 0.3, photo('ben', 'walk', 'garden', [[1, '#5a6b55', SANDY], [0.92, '#8a7fae', '#9a6a3a', 1]]), 0x7a5232, { mount: 0.03 }), pic(0.14, 1.78, 0.26, 0.2, photo('ben', 'sea', 'sea', [[0.92, '#d9b45a', '#9a6a3a', 1]]), 0xb8904a, { metal: true }), [0.14, 1.48, 0.26, 0.2, 'forest:4', 0x3a2a20]] }],
      ['pegs', 'E', 2.55, { wide: 1.1, list: [['coat', { c: 0x5a6b55, m: 'tweed' }], ['stick'], ['coat', { c: 0x8a7fae, s: 0.94, long: 0.96 }]] }],
      ['mirror', 'E', 1.2, { w: 0.46, h: 0.7, shelf: [['bowl', -0.1, 0x8a7fae], ['photo', 0.12, 'snapshot']] }],
      ['window', 'E', -0.5, { w: 1.0, y: [1.0, 2.1], what: 'garden' }],
      ['sconce', 'W', -0.15],
      ['frames', 'W', -1.2, { list: [[0, 1.65, 0.72, 0.5, 'hills:7', 0xb8904a, { metal: true }]] }],
      ['frames', 'W', -2.5, { list: [[0, 1.65, 0.4, 0.52, 'leaf:0', 0x7a5232, { mount: 0.04 }]] }],
      ['frames', 'S', -1.05, { list: [[0, 1.62, 0.3, 0.4, 'leaf:2', 0x7a5232]] }],
    ],
    [
      ['ghost', 'W', 1.0, { w: 1.24, h: 2.18, y: 1.09, nail: false }],
      ['frames', 'W', 1.0, { list: [[0, 1.6, 0.34, 0.26, 'route', 0x3a2a20]] }],
      ['ghost', 'S', -0.75, { w: 1.41, h: 0.99, y: 1.6, name: 'map', pins: 9 }],
      ['longclock', 'S', -1.85],
      ['window', 'S', 1.75, { w: 1.2, what: 'garden' }],
      ['fence', 'S', 0.42],
      ['pegs', 'E', 0.45, { wide: 0.7, list: [['coat', { c: 0x5a6b55, m: 'tweed' }], ['stick']] }],
    ],
  ],
  julia: [
    [
      ['heap', 'W', 1.25],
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
      ['window', 'W', -0.6, { w: 1.3, y: [1.22, 2.2], what: 'garden', blind: 0.18 }],
      ['frames', 'W', 1.25, { list: [[0, 1.65, 0.7, 0.5, 'leaf:1', 0xd9b98c, { mount: 0.05 }]] }],
      ['frames', 'E', -1.05, { list: [[-0.32, 1.65, 0.5, 0.66, 'poster', 0xd9b98c], [0.34, 1.65, 0.5, 0.36, 'wheat:1', 0xd9b98c, { mount: 0.04 }]] }],
      ['pegs', 'E', 1.7, { wide: 0.75, list: [['coat', { c: 0xc98a4a }], ['scarf', { c: 0x7a5a78 }]] }],
    ],
    [
      ['string', 'S', 0.85, { w: 2.5, rows: 2, n: 13, s: 0.21, y: 2.12, list: [['fruit:2', undefined, 0.76], ['drawn:cake'], ['leaf:1', undefined, 0.76], ['sea:2'], ['abstract:1', undefined, 0.8], ['hills:4'], ['drawn:hat']] }],
      ['wardrobe', 'S', -1.75, { w: 1.5, list: [['dress', { c: 0xc9563a, shine: true }], ['dress', { c: 0xd9a441 }], ['dress', { c: 0x3f6a8a, long: 1.12 }], ['dress', { c: 0xb5506b, shine: true }], ['coat', { c: 0xe9c6b0 }], ['dress', { c: 0x4f7f5a }]], low: [['shoes', -0.4, 0x8a2f3a], ['shoes', -0.1, 0xc79a4a], ['shoes', 0.2, 0x22242a]], top: [['hatbox', -0.42, 0xd97a5a], ['hatbox', 0.0, 0xe9c6b0], ['shoebox', 0.45]] }],
      ['mirror', 'E', 0.1, { w: 0.6, h: 0.95, c: 0xb9853e, tucked: [[photo('julia', 'party0', 'room', [[0.96, '#c9563a', '#7a4a2a', 1], [1, '#33405a', DARK]]), -0.22, 0.36], [photo('julia', 'party2', 'stage', [[0.98, '#d9a441', '#7a4a2a', 1]]), 0.22, 0.3]] }],
      ['frames', 'W', -1.05, { list: [[0, 1.66, 0.7, 0.5, 'fruit:5', 0xb8904a, { metal: true }]] }],
      ['pegs', 'E', -1.15, { wide: 0.62, list: [['hat', { c: 0xe0b878, band: 0xc9563a }], ['scarf', { c: 0xd97a5a, band: 0xf4dcc0 }]] }],
    ],
  ],
  olga: [
    [
      ['window', 'S', -0.7, { w: 1.6, y: [0.85, 2.15], bars: [2, 0], what: 'roofs' }],
      ['frames', 'S', 1.3, { list: [pic(-0.24, 1.62, 0.36, 0.48, photo('olga', 'wedding', 'steps', [[1, '#23262e', DARK], [0.92, '#f4ecdc', SANDY, 1]]), 0x5a3a26, { mount: 0.04 }), pic(0.22, 1.62, 0.36, 0.27, photo('olga', 'sisters', 'garden', [[0.78, '#7c8fb5', SANDY, 1], [0.72, '#c98a8a', SANDY, 1]]), 0xb8904a, { metal: true })] }],
      ['sheet', 'W', 1.35, { name: 'tapestry', w: 1.35, h: 0.89, y: 1.6, cloth: true }],
      ['frames', 'E', 0.4, { list: [[-0.46, 1.62, 0.62, 0.44, 'sea:6', 0xb8904a, { metal: true }], pic(0.12, 1.74, 0.28, 0.2, photo('olga', 'husband', 'sea', [[1, '#5a6470', GREY]]), 0x5a3a26), pic(0.12, 1.44, 0.28, 0.21, photo('olga', 'work', 'street', [[0.95, '#7a8a6a', DARK, 1], [0.98, '#a88f9e', DARK, 1], [0.94, '#5f7a9a', SANDY, 1]]), 0x3a2a20), [0.52, 1.6, 0.3, 0.4, 'leaf:2', 0x5a3a26, { mount: 0.04 }]] }],
      ['sconce', 'E', -1.35],
    ],
    null,
    [
      ['window', 'S', -0.35, { w: 1.6, y: [0.85, 2.15], bars: [2, 0], what: 'roofs' }],
      ['frames', 'S', 1.45, { list: [pic(-0.24, 1.62, 0.36, 0.48, photo('olga', 'wedding', 'steps', [[1, '#23262e', DARK], [0.92, '#f4ecdc', SANDY, 1]]), 0x5a3a26, { mount: 0.04 }), [0.22, 1.62, 0.34, 0.26, 'drawn:tower', 0xe0b040]] }],
      ['sconce', 'S', 2.2],
      ['sheet', 'E', -0.85, { name: 'tapestry', w: 1.35, h: 0.89, y: 1.6, cloth: true }],
      ['frames', 'W', -0.65, { list: [[-0.4, 1.62, 0.62, 0.44, 'sea:6', 0xb8904a, { metal: true }], pic(0.22, 1.62, 0.36, 0.27, photo('olga', 'sisters', 'garden', [[0.78, '#7c8fb5', SANDY, 1], [0.72, '#c98a8a', SANDY, 1]]), 0xb8904a, { metal: true })] }],
    ],
  ],
  rosa: [
    null,
    [
      ['string', 'S', 0.35, { w: 2.0, s: 0.23, y: 2.0, list: [['drawn:garden'], ['leaf:4'], ['drawn:goat'], ['drawn:round']] }],
      ['pegs', 'S', -1.55, { wide: 1.05, list: [['hat', { c: 0xe0bd7a, band: 0xc98bb0 }], ['apron', { c: 0x9ab08a, stripe: 0xe9e2d0 }], ['bag', { c: 0xc9b083 }]] }],
      ['bunches', 'W', 1.3, { w: 0.95 }],
      ['frames', 'E', -0.45, { list: [[-0.4, 1.65, 0.46, 0.34, 'fruit:6', 0xcf9a6c, { mount: 0.03 }], pic(0.06, 1.78, 0.28, 0.21, photo('rosa', 'son', 'street', [[1, '#4f6a8a', DARK]]), 0x3a2a20), pic(0.06, 1.48, 0.28, 0.21, photo('rosa', 'yard', 'garden', [[0.9, '#c98bb0', DARK, 1], [0.6, '#e0a040', DARK], [0.55, '#4f8fa8', DARK, 1], [0.62, '#c9563a', DARK]]), 0xcf9a6c), pic(0.44, 1.63, 0.3, 0.4, photo('rosa', 'small', 'steps', [[0.9, '#86a77a', DARK, 1], [0.5, '#4f6a8a', DARK]]), 0xcf9a6c)] }],
    ],
    [
      ['window', 'W', -0.2, { w: 1.2, what: 'garden' }],
      ['bunches', 'W', 1.55, { w: 0.95 }],
      ['string', 'S', -0.95, { w: 2.1, s: 0.23, y: 1.98, list: [['drawn:cans'], ['leaf:4'], ['drawn:letter'], ['drawn:swing']] }],
      ['pegs', 'S', 1.0, { wide: 1.15, list: [['coat', { c: 0x86a77a }], ['hat', { c: 0xe0bd7a, band: 0xc98bb0 }], ['coat', { c: 0x4f6a8a, long: 0.78 }]] }],
      ['frames', 'E', -0.3, { list: [pic(-0.3, 1.65, 0.4, 0.3, photo('rosa', 'yard', 'garden', [[0.9, '#c98bb0', DARK, 1], [0.6, '#e0a040', DARK], [0.55, '#4f8fa8', DARK, 1], [0.62, '#c9563a', DARK]]), 0xcf9a6c, { mount: 0.03 }), pic(0.18, 1.65, 0.3, 0.4, photo('rosa', 'small', 'steps', [[0.9, '#86a77a', DARK, 1], [0.5, '#4f6a8a', DARK]]), 0xcf9a6c)] }],
    ],
  ],
}
// The same kitchen, some years on: the pans have been handed down, the pictures have company.
PLAN.ana[2] = PLAN.ana[0].filter(([t]) => t !== 'pegs').concat([['frames', 'W', -1.75, { list: [pic(0, 1.6, 0.3, 0.38, photo('ana', 'again', 'garden', [[0.9, '#9a4a3a', GREY, 1], [0.92, '#d9b45a', GREY, 1]]), 0xb8904a, { metal: true })] }]])
PLAN.david[2] = PLAN.david[0].filter(([t, side]) => t !== 'sheet' && side !== 'W').concat([
  ['frames', 'W', 0.95, { list: [pic(-0.2, 1.65, 0.36, 0.27, photo('david', 'mother', 'garden', [[0.92, '#7a5a78', GREY, 1], [1.02, '#3f6f7d', DARK]]), 0xb58358, { mount: 0.03 }), pic(0.22, 1.65, 0.3, 0.4, photo('david', 'small', 'steps', [[0.95, '#c98a4a', DARK, 1], [0.55, '#4f8fa8', DARK]]), 0x2a2c31)] }],
  ['sheet', 'E', -0.55, { name: 'forest:2', w: 0.8, h: 0.57, y: 1.62, mount: 0.05, c: 0x2a2c31 }],
])

// Corners and window walls that would otherwise show nothing but plaster to someone turning round.
const more = (life, place, ...list) => PLAN[life][place - 1].push(...list)
more('ana', 1, ['frames', 'N', -2.5, { list: [[0, 1.75, 0.34, 0.44, 'fruit:3', 0x9db09a, { mount: 0.03 }]] }])
more('peter', 2, ['frames', 'E', 4.75, { list: [[0, 1.72, 0.6, 0.44, 'forest:1', 0xb98a5c, { mount: 0.04 }]] }])
more('tomas', 1, ['frames', 'N', -0.95, { list: [pic(0, 1.66, 0.62, 0.46, photo('tomas', 'dance', 'stage', [[1, '#23262e', DARK], [0.95, '#fbf7f0', SANDY, 1]]), 0x9a6340, { mount: 0.04 })] }])
more('tomas', 2, ['frames', 'S', 1.5, { list: [[0, 1.68, 0.46, 0.36, 'drawn:moon', 0xe0b040], [0.02, 1.32, 0.34, 0.26, 'drawn:van', 0x8fb0c8]] }])
more('samuel', 3, ['frames', 'S', 1.95, { list: [[0, 1.66, 0.72, 0.52, 'sea:2', 0xc98f58, { mount: 0.04 }]] }])
more('nina', 1, ['frames', 'N', -2.3, { list: [pic(-0.34, 1.68, 0.56, 0.41, photo('nina', 'team', 'garden', [[1, '#7d74a8', DARK], [0.94, '#e0b060', DARK, 1], [1.03, '#3a3f55', SANDY], [0.95, '#b5506b', DARK, 1]]), 0xf0ece6, { mount: 0.04 }), [0.32, 1.68, 0.42, 0.41, 'sea:1', 0xf0ece6, { mount: 0.04 }]] }])
more('nina', 2, ['frames', 'S', 1.55, { list: [[0, 1.6, 0.56, 0.42, 'abstract:1', 0x23242c, { metal: true }]] }], ['sheet', 'N', -1.55, { name: 'forest:5', w: 0.86, h: 0.6, y: 1.66, c: 0x23242c }])
more('esther', 2, ['frames', 'S', -1.98, { list: [[0, 1.64, 0.46, 0.62, 'poster', 0xd0a070]] }], ['frames', 'W', 1.7, { list: [[0, 1.66, 0.56, 0.42, 'wheat:4', 0xd0a070, { mount: 0.04 }]] }])
more('david', 2, ['frames', 'N', -1.95, { list: [[0, 1.75, 0.9, 0.62, 'forest:2', 0x4a5866, { mount: 0.05, metal: true }]] }])
more('ibrahim', 2, ['frames', 'N', -1.1, { list: [[-0.4, 1.68, 0.44, 0.6, 'school', 0x8a5f3c], [0.22, 1.68, 0.62, 0.46, 'certificate', 0x8a5f3c, { mount: 0.03 }]] }])
more('julia', 1, ['sheet', 'N', -1.5, { name: 'street:6', w: 1.25, h: 0.89, y: 1.68, c: 0x4a2f20, bar: 0.035 }], ['sconce', 'N', -2.75], ['sconce', 'N', -0.3])
more('julia', 2, ['frames', 'S', 2.1, { list: [[0, 1.66, 0.7, 0.5, 'hills:3', 0xd9b98c, { mount: 0.05 }]] }])
more('julia', 3, ['frames', 'N', 1.4, { list: [[0, 1.66, 0.62, 0.45, 'street:6', 0xb8904a, { metal: true }]] }])
more('ben', 2, ['frames', 'E', 3.7, { list: [[0, 1.66, 0.56, 0.4, 'wheat:5', 0x7a5232, { mount: 0.04 }]] }])
more('olga', 1, ['frames', 'N', -1.95, { list: [[0, 1.68, 0.66, 0.48, 'wheat:3', 0x5a3a26, { mount: 0.04 }]] }])
more('rosa', 2, ['frames', 'S', 1.9, { list: [[0, 1.64, 0.5, 0.36, 'hills:3', 0xcf9a6c, { mount: 0.03 }]] }])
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
/** The passage behind an open door, seen from the room: a picture, a lamp, a skirting. Drawn in the frame of the door. */
export const passage = (ctx) => {
  const w = room(ctx), k = new Kit(w.seed + 'passage'), wood = w.home.wood
  hangFor(w.life)
  k.box('painted', 2.5, 0.12, 0.018, 0, 0.06, -2.46, 0xf1ebdf)
  for (const s of [-1, 1]) k.box('painted', 0.018, 0.12, 2.2, s * 1.262, 0.06, -1.36, 0xf1ebdf)
  k.at(0, 0, -2.468, 0, () => {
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
      k.at(local(side, u), 0, 0, 0, () => piece.make(k, w, more))
      yield 'wall ' + type
    }
    put(side, yield* k.merging())
    yield 'wall ' + side
  }
}
