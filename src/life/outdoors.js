import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { tex, paint } from '../base.js'
import { surface } from '../shared/store.js'

// [INVENTED] Everything beyond the walls: sky, gardens, streets, views from windows and the evening
// neighbourhood of the drifting part. Static geometry is merged per material by `kit`, so a whole street
// costs about as many draw calls as one chair. Seeded randomness only: a place looks the same on each visit.
// `clock` drives every cloud, leaf and cloth; advance it once per frame (any `userData.time` is this object).
const { sin, cos, min, max, abs, hypot, PI, floor, sqrt, pow, exp } = Math
const clock = { value: 0 },
  sway = { value: 1 }
const V3 = (...a) => new T.Vector3(...a)
const lerp = (a, b, k) => a + (b - a) * k
const clamp = (v, a = 0, b = 1) => min(b, max(a, v))
const random = (seed) => () => {
  let t = (seed = (seed + 0x6d2b79f5) | 0)
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const seedOf = (text) => {
  let h = 2166136261
  for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return h | 0
}
const once = (make) => {
  let v
  return () => (v ??= make())
}
const lattice = (x, y, z = 0) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
/** Smooth value noise, 0..1. `wrap` makes it repeat. */
const noise = (x, y, wrap = 0, z = 0) => {
  const i = floor(x),
    j = floor(y),
    a = x - i,
    b = y - j,
    u = a * a * (3 - 2 * a),
    v = b * b * (3 - 2 * b),
    m = (n) => (wrap ? ((n % wrap) + wrap) % wrap : n)
  return lerp(lerp(lattice(m(i), m(j), z), lattice(m(i + 1), m(j), z), u), lerp(lattice(m(i), m(j + 1), z), lattice(m(i + 1), m(j + 1), z), u), v)
}
const fbm = (x, y, octaves = 4, wrap = 0, z = 0) => {
  let s = 0,
    a = 0.5,
    f = 1
  for (let i = 0; i < octaves; i++, a /= 2, f *= 2) s += a * noise(x * f, y * f, wrap * f, z + i)
  return s
}

// ---------- textures made here ----------
/** Repeating cloud and stain noise: R soft, G billowed, B fine, A ridged. */
const cloudNoise = once(() => {
  const n = 256,
    data = new Uint8Array(n * n * 4),
    cells = (x, y, k, z) => {
      let best = 9
      const i = floor(x),
        j = floor(y)
      for (let a = -1; a < 2; a++)
        for (let b = -1; b < 2; b++) {
          const p = (((i + a) % k) + k) % k,
            q = (((j + b) % k) + k) % k,
            dx = i + a + lattice(p, q, z) - x,
            dy = j + b + lattice(p, q, z + 1) - y
          best = min(best, dx * dx + dy * dy)
        }
      return 1 - min(1, sqrt(best))
    }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = x / n,
        v = y / n,
        i = (y * n + x) * 4
      data[i] = 255 * clamp(fbm(u * 4, v * 4, 6, 4, 3) * 1.02)
      data[i + 1] = 255 * clamp(cells(u * 6, v * 6, 6, 20) * 0.6 + cells(u * 13, v * 13, 13, 30) * 0.27 + cells(u * 27, v * 27, 27, 40) * 0.13)
      data[i + 2] = 255 * clamp(fbm(u * 24, v * 24, 3, 24, 9) * 1.14)
      data[i + 3] = 255 * clamp(1 - abs(fbm(u * 8, v * 8, 5, 8, 50) * 2.06 - 1) * 2)
    }
  const t = new T.DataTexture(data, n, n)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.magFilter = T.LinearFilter
  t.minFilter = T.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
})
/** Tangent-space normals from the brightness of a canvas texture. */
function relief(texture, strength = 2) {
  const { width: w, height: h } = texture.image,
    s = texture.image.getContext('2d').getImageData(0, 0, w, h).data,
    t = paint(w, h, (c) => {
      const out = c.createImageData(w, h),
        at = (x, y) => s[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const dx = (at(x - 1, y) - at(x + 1, y)) * strength,
            dy = (at(x, y + 1) - at(x, y - 1)) * strength,
            l = 1 / hypot(dx, dy, 1),
            i = (y * w + x) * 4
          out.data[i] = (dx * l * 0.5 + 0.5) * 255
          out.data[i + 1] = (dy * l * 0.5 + 0.5) * 255
          out.data[i + 2] = (l * 0.5 + 0.5) * 255
          out.data[i + 3] = 255
        }
      c.putImageData(out, 0, 0)
    })
  t.colorSpace = T.NoColorSpace
  return tiled(t)
}
const tiled = (t, u = 1, v = u) => {
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.repeat.set(u, v)
  t.anisotropy = 8
  return t
}
const canvas = (w, h, draw) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d', { willReadFrequently: true }))
  return c
}
/** A cut-out texture whose coverage survives mip-mapping, so far crowns do not thin out. `draw(colour, shape)`. */
function cutout(n, base, draw, threshold = 0.4) {
  const colour = document.createElement('canvas'),
    shape = document.createElement('canvas')
  colour.width = colour.height = shape.width = shape.height = n
  const c = colour.getContext('2d', { willReadFrequently: true }),
    a = shape.getContext('2d', { willReadFrequently: true })
  c.fillStyle = base
  c.fillRect(0, 0, n, n)
  a.fillStyle = '#000'
  a.fillRect(0, 0, n, n)
  draw(c, a)
  const rgb = c.getImageData(0, 0, n, n).data,
    cut = a.getImageData(0, 0, n, n).data
  let level = new Float32Array(n * n * 4)
  // Canvas rows run downward, texture rows upward.
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let k = 0; k < 4; k++) level[((n - 1 - y) * n + x) * 4 + k] = k < 3 ? rgb[(y * n + x) * 4 + k] : cut[(y * n + x) * 4]
  const cover = (d, gain) => {
    let s = 0
    for (let i = 3; i < d.length; i += 4) if (d[i] * gain > threshold * 255) s++
    return s / (d.length / 4)
  }
  const wanted = cover(level, 1),
    mipmaps = []
  for (let m = n; ; m >>= 1) {
    let lo = 1,
      hi = 6
    if (m < n) for (let i = 0; i < 9; i++) cover(level, (lo + hi) / 2) < wanted ? (lo = (lo + hi) / 2) : (hi = (lo + hi) / 2)
    const gain = m < n ? hi : 1,
      out = new Uint8Array(m * m * 4)
    for (let i = 0; i < out.length; i++) out[i] = i % 4 === 3 ? min(255, level[i] * gain) : level[i]
    mipmaps.push({ data: out, width: m, height: m })
    if (m === 1) break
    const h = m >> 1,
      next = new Float32Array(h * h * 4)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < h; x++)
        for (let k = 0; k < 4; k++) next[(y * h + x) * 4 + k] = (level[(y * 2 * m + x * 2) * 4 + k] + level[(y * 2 * m + x * 2 + 1) * 4 + k] + level[((y * 2 + 1) * m + x * 2) * 4 + k] + level[((y * 2 + 1) * m + x * 2 + 1) * 4 + k]) / 4
    level = next
  }
  const t = new T.DataTexture(mipmaps[0].data, n, n)
  t.mipmaps = mipmaps
  t.colorSpace = T.SRGBColorSpace
  t.magFilter = T.LinearFilter
  t.minFilter = T.LinearMipmapLinearFilter
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}
function leafPath(c, l, w) {
  c.beginPath()
  c.moveTo(0, 0)
  c.bezierCurveTo(w * 0.75, -l * 0.18, w * 0.62, -l * 0.7, 0, -l)
  c.bezierCurveTo(-w * 0.62, -l * 0.7, -w * 0.75, -l * 0.18, 0, 0)
}
/** A spray of overlapping leaves on a twig. */
const spray = (seed, { count = 46, long = 92, wide = 0.62, hues = [78, 104], light = [22, 40], sat = [34, 52] } = {}) =>
  cutout(512, `hsl(${(hues[0] + hues[1]) / 2},${sat[0]}%,${light[0] + 4}%)`, (c, a) => {
    const r = random(seed),
      twigs = [[256, 500, 256, 60], [256, 380, 90, 170], [256, 340, 420, 150], [256, 250, 130, 60], [256, 230, 380, 50], [256, 430, 70, 330], [256, 420, 440, 310]]
    for (const g of [c, a]) {
      g.lineCap = 'round'
      g.strokeStyle = g === c ? '#5b4a2c' : '#fff'
      for (const [x, y, p, q] of twigs) {
        g.lineWidth = 5
        g.beginPath()
        g.moveTo(x, y)
        g.quadraticCurveTo((x + p) / 2, (y + q) / 2 - 24, p, q)
        g.stroke()
      }
    }
    for (let i = 0; i < count; i++) {
      const [x, y, p, q] = twigs[i % twigs.length],
        k = 0.12 + 0.88 * pow(r(), 0.75),
        side = i % 2 ? 1 : -1,
        l = long * (0.7 + 0.5 * r()),
        w = l * wide,
        ang = Math.atan2(p - x, y - q) + side * (0.35 + 0.9 * r()),
        hue = lerp(hues[0], hues[1], r()),
        s = lerp(sat[0], sat[1], r()),
        li = lerp(light[0], light[1], (i / count) * 0.6 + 0.4 * r())
      for (const g of [c, a]) {
        g.save()
        g.translate(lerp(x, p, k), lerp(y, q, k) - 24 * 2 * k * (1 - k))
        g.rotate(ang)
        leafPath(g, l, w)
        if (g === a) g.fillStyle = '#fff'
        else {
          const f = g.createLinearGradient(-w / 2, 0, w / 2, 0)
          f.addColorStop(0, `hsl(${hue},${s}%,${li * 0.82}%)`)
          f.addColorStop(0.49, `hsl(${hue},${s}%,${li}%)`)
          f.addColorStop(0.51, `hsl(${hue - 5},${s}%,${li * 1.2}%)`)
          f.addColorStop(1, `hsl(${hue - 3},${s}%,${li * 1.04}%)`)
          g.fillStyle = f
        }
        g.fill()
        if (g === c) {
          g.strokeStyle = `hsla(${hue - 12},${s}%,${li * 1.55}%,.6)`
          g.lineWidth = 1.6
          g.beginPath()
          g.moveTo(0, 0)
          g.lineTo(0, -l * 0.94)
          for (let v = 1; v < 5; v++) for (const e of [-1, 1]) (g.moveTo(0, -l * v * 0.17), g.lineTo(e * w * 0.3, -l * (v * 0.17 + 0.15)))
          g.stroke()
        }
        g.restore()
      }
    }
  })
const leafMaps = { tree: once(() => spray(11)), hedge: once(() => spray(23, { count: 96, long: 52, wide: 0.6, hues: [92, 118], light: [18, 33], sat: [28, 42] })), ivy: once(() => spray(37, { count: 60, long: 74, wide: 0.95, hues: [100, 128], light: [15, 30], sat: [26, 38] })) }

/** Slender leaves for the young willow in the valley. */
export const willow = once(() => spray(57, { count: 84, long: 118, wide: 0.24, hues: [72, 96], light: [27, 47], sat: [26, 42] }))

/** Pale five-petalled blossom, tinted per card. */
const blossom = once(() =>
  cutout(256, '#e9e4dc', (c, a) => {
    const r = random(41)
    for (let i = 0; i < 17; i++) {
      const x = 34 + r() * 188,
        y = 34 + r() * 188,
        s = 17 + r() * 13,
        turn = r() * 6
      for (let p = 0; p < 5; p++)
        for (const g of [c, a]) {
          g.save()
          g.translate(x, y)
          g.rotate(turn + p * 1.257)
          g.fillStyle = g === a ? '#fff' : `hsl(30,20%,${84 + r() * 14}%)`
          g.beginPath()
          g.ellipse(0, -s * 0.55, s * 0.4, s * 0.55, 0, 0, 7)
          g.fill()
          g.restore()
        }
      c.fillStyle = '#d8b04a'
      c.beginPath()
      c.arc(x, y, s * 0.2, 0, 7)
      c.fill()
    }
  }),
)
/** Fills a slab shape with a photographed stone crop, so painted paving keeps real grain. */
const photo = (c, image, x, y, w, h, r) => {
  const s = 180 + r() * 300
  c.drawImage(image, r() * (image.width - s), r() * (image.height - s), s, s * (h / w), x, y, w, h)
}
const pavingParts = once(() => {
  const n = 1024,
    r = random(5),
    slabs = []
  // Courses of 4 × 25 cm-module slabs over a repeating 3 m field.
  for (let j = 0; j < 5; j++) {
    let x = -r() * 120
    const y = (j * n) / 5
    while (x < n) {
      const w = [150, 205, 256, 300][floor(r() * 4)]
      slabs.push([x, y, w, n / 5, r()])
      x += w
    }
  }
  const gap = 2.6
  const draw = (height) => (c) => {
    c.fillStyle = height ? '#2c2c2c' : '#5a5346'
    c.fillRect(0, 0, n, n)
    const q = random(77)
    if (!height)
      for (let i = 0; i < 2600; i++) {
        c.fillStyle = `hsla(${70 + q() * 40},${20 + q() * 22}%,${14 + q() * 16}%,.7)`
        c.fillRect(q() * n, q() * n, 2 + q() * 6, 2 + q() * 5)
      }
    for (const [x, y, w, h, k] of slabs)
      for (const ox of [0, n]) {
        if (x + ox > n || x + ox + w < 0) continue
        c.save()
        c.beginPath()
        c.roundRect(x + ox + gap, y + gap, w - gap * 2, h - gap * 2, 7)
        c.clip()
        if (height) {
          c.fillStyle = `hsl(0,0%,${62 + k * 14}%)`
          c.fillRect(x + ox, y, w, h)
          c.globalAlpha = 0.28
          photo(c, tex.rock.image, x + ox, y, w, h, random(k * 1e6))
        } else {
          c.fillStyle = `hsl(${32 + k * 14},${7 + k * 7}%,${38 + k * 13}%)`
          c.fillRect(x + ox, y, w, h)
          c.globalCompositeOperation = 'luminosity'
          c.globalAlpha = 0.42
          photo(c, tex.rock.image, x + ox, y, w, h, random(k * 1e6))
          c.globalCompositeOperation = 'source-over'
          c.globalAlpha = 0.5
          c.fillStyle = `hsl(${32 + k * 14},${7 + k * 7}%,${42 + k * 12}%)`
          c.fillRect(x + ox, y, w, h)
          c.globalAlpha = 1
          c.strokeStyle = 'rgba(40,36,26,.35)'
          c.lineWidth = 6
          c.strokeRect(x + ox + gap, y + gap, w - gap * 2, h - gap * 2)
        }
        c.restore()
      }
    if (!height)
      for (let i = 0; i < 260; i++) {
        const s = slabs[floor(q() * slabs.length)],
          x = s[0] + (q() < 0.5 ? 0 : q() * s[2]),
          y = s[1] + (q() < 0.6 ? 0 : q() * s[3])
        c.fillStyle = `hsla(${74 + q() * 30},30%,${22 + q() * 12}%,.22)`
        c.beginPath()
        c.ellipse(x, y, 6 + q() * 20, 4 + q() * 9, q() * 3, 0, 7)
        c.fill()
      }
  }
  return { colour: once(() => paint(n, n, draw(false))), height: once(() => paint(n / 2, n / 2, (c) => (c.scale(0.5, 0.5), draw(true)(c)))) }
})
const paving = once(() => ({ map: tiled(pavingParts().colour()), normalMap: relief(pavingParts().height(), 3) }))
const tarmac = once(() => {
  const n = 512,
    grain = (light) => (c) => {
      c.fillStyle = light ? '#808080' : '#54555a'
      c.fillRect(0, 0, n, n)
      const r = random(9)
      for (let i = 0; i < 15000; i++) {
        const v = light ? r() * 100 : 18 + r() * 34
        c.fillStyle = light ? `hsla(0,0%,${v}%,.6)` : `hsla(${200 + r() * 60},${r() * 7}%,${v}%,.6)`
        c.beginPath()
        c.arc(r() * n, r() * n, 0.8 + r() * 2, 0, 7)
        c.fill()
      }
    }
  return { map: tiled(paint(n, n, grain(false))), normalMap: relief(paint(n, n, grain(true)), 1.3) }
})
const roofing = once(() => {
  const n = 512,
    draw = (height) => (c) => {
      const r = random(31),
        rows = 8,
        cols = 8,
        a = n / cols,
        b = n / rows
      c.fillStyle = height ? '#000' : '#555'
      c.fillRect(0, 0, n, n)
      for (let j = 0; j < rows; j++)
        for (let i = -1; i <= cols; i++) {
          const x = (i + (j % 2) / 2) * a,
            y = j * b,
            v = lattice((i + cols) % cols, j, 4)
          const g = c.createLinearGradient(0, y, 0, y + b)
          if (height) {
            g.addColorStop(0, `hsl(0,0%,${20 + v * 12}%)`)
            g.addColorStop(0.92, `hsl(0,0%,${76 + v * 20}%)`)
            g.addColorStop(1, '#111')
          } else {
            const l = 60 + v * 24
            g.addColorStop(0, `hsl(24,6%,${l * 0.62}%)`)
            g.addColorStop(0.25, `hsl(24,5%,${l}%)`)
            g.addColorStop(0.93, `hsl(24,5%,${l * 1.04}%)`)
            g.addColorStop(1, 'hsl(24,5%,24%)')
          }
          c.fillStyle = g
          c.beginPath()
          c.roundRect(x + 1.5, y, a - 3, b, [0, 0, 5, 5])
          c.fill()
        }
      if (!height)
        for (let i = 0; i < 160; i++) {
          c.fillStyle = `hsla(${50 + r() * 50},24%,40%,.13)`
          c.beginPath()
          c.ellipse(r() * n, r() * n, 4 + r() * 22, 3 + r() * 9, 0, 0, 7)
          c.fill()
        }
    }
  return { map: tiled(paint(n, n, draw(false))), normalMap: relief(paint(n, n, draw(true)), 2.6) }
})
const soil = once(() => {
  const n = 512,
    draw = (height) => (c) => {
      const r = random(17)
      c.fillStyle = height ? '#555' : '#3a2718'
      c.fillRect(0, 0, n, n)
      for (let i = 0; i < 5200; i++) {
        const s = 1 + pow(r(), 3) * 9,
          v = r()
        c.fillStyle = height ? `hsla(0,0%,${v * 100}%,.5)` : `hsla(${22 + v * 10},${26 + r() * 20}%,${8 + v * 17}%,.75)`
        c.beginPath()
        c.ellipse(r() * n, r() * n, s, s * (0.5 + r() * 0.5), r() * 3, 0, 7)
        c.fill()
      }
    }
  return { map: tiled(paint(n, n, draw(false))), normalMap: relief(paint(n, n, draw(true)), 3) }
})

// ---------- places: one set of uniforms per scene, shared by all its materials ----------
const LAMPS = 44,
  MIRRORS = 26,
  CARS_MAX = 12
const PALETTE = {
  //      zenith            middle            sunward horizon   far horizon       lit cloud         shaded cloud      cover
  day: [[0.06, 0.165, 0.5], [0.2, 0.41, 0.83], [0.86, 0.9, 0.94], [0.66, 0.79, 0.95], [1.5, 1.42, 1.3], [0.36, 0.43, 0.56], 0.52],
  dawn: [[0.1, 0.18, 0.4], [0.38, 0.38, 0.5], [1.3, 0.66, 0.34], [0.42, 0.36, 0.46], [1.35, 0.76, 0.54], [0.24, 0.24, 0.34], 0.52],
  dusk: [[0.05, 0.095, 0.25], [0.24, 0.21, 0.31], [1.5, 0.5, 0.12], [0.3, 0.2, 0.26], [1.5, 0.58, 0.25], [0.12, 0.105, 0.17], 0.56],
  night: [[0.003, 0.006, 0.0175], [0.008, 0.0155, 0.04], [0.06, 0.047, 0.055], [0.017, 0.028, 0.058], [0.05, 0.06, 0.1], [0.008, 0.013, 0.032], 0.4],
}
const horizon = (sky) => {
  const [, m, a, b] = PALETTE[sky] ?? PALETTE.day
  return new T.Color(...[0, 1, 2].map((i) => a[i] * 0.12 + b[i] * 0.62 + m[i] * 0.26))
}
const NIGHT = { day: 0, dawn: 0.35, dusk: 0.6, night: 1 }
function place(sky) {
  const fill = (n) => Array.from({ length: n }, () => new T.Vector4())
  const [zenith] = PALETTE[sky] ?? PALETTE.day
  return {
    sky,
    dark: NIGHT[sky] ?? 0,
    made: {},
    lampCount: 0,
    mirrorCount: 0,
    u: {
      uL: { value: fill(LAMPS) },
      uLn: { value: 0 },
      uR: { value: fill(MIRRORS) },
      uRn: { value: 0 },
      uWarm: { value: new T.Color(1, 0.62, 0.27) },
      uSun: { value: V3(0.7, 0.55, 0.45).normalize() },
      uSunC: { value: new T.Color(0, 0, 0) },
      uTop: { value: new T.Color(...zenith) },
      uLow: { value: horizon(sky) },
      uFade: { value: new T.Vector2(1e4, 1e5) },
      uWet: { value: 0 },
      uCar: { value: fill(CARS_MAX) },
      uCarn: { value: 0 },
      time: clock,
      sway,
    },
    /** A warm light that costs no real light: every material of this place adds it analytically. */
    lamp(x, y, z, power = 30) {
      if (this.lampCount >= LAMPS) return
      this.u.uL.value[this.lampCount++].set(x, y, z, power)
      this.u.uLn.value = this.lampCount
    },
    /** Something bright that wet ground mirrors. */
    mirror(x, y, z, power = 1) {
      if (this.mirrorCount >= MIRRORS) return
      this.u.uR.value[this.mirrorCount++].set(x, y, z, power)
      this.u.uRn.value = this.mirrorCount
    },
  }
}
const STREET = `
uniform vec4 uL[${LAMPS}];uniform int uLn;uniform vec3 uWarm,uSun,uSunC;
vec3 street(vec3 P,vec3 N,float wrap){float s=0.;for(int i=0;i<uLn;i++){vec3 d=uL[i].xyz-P;float r=dot(d,d);if(r>420.)continue;float k=1.-r*r/176400.;s+=uL[i].w*k*k*max((dot(N,d)*inversesqrt(r)+wrap)/(1.+wrap),0.)/(r+4.);}
return uWarm*s+uSunC*max((dot(N,uSun)+wrap)/(1.+wrap),0.);}`
const COMMON = `
uniform vec4 uR[${MIRRORS}];uniform int uRn;uniform vec4 uCar[${CARS_MAX}];uniform int uCarn;uniform vec3 uTop,uLow;uniform vec2 uFade;uniform float uWet,time;varying vec3 vW;`
/** Adds analytic lamps, wind, translucency, ground stains and puddles to a standard material. */
function outside(material, P, { leaf = 0, wind = 0, wet = false, stain = 0, field = '' } = {}) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, P.u, { uNoise: { value: cloudNoise() } })
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;uniform float time,sway;attribute float aFlex;' + (leaf ? 'varying vec3 vLamp;' + STREET : ''))
      .replace(
        '#include <begin_vertex>',
        `vec3 transformed=position;
        #ifdef USE_INSTANCING
        vec3 w0=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
        #else
        vec3 w0=(modelMatrix*vec4(position,1.)).xyz;
        #endif
        ${wind ? `{float g=sin(time*.9+w0.x*.31+w0.z*.23)*.6+sin(time*2.3+w0.x*1.1+w0.z*.8+w0.y*1.3)*.28+sin(time*5.1+w0.x*4.7+w0.z*3.9)*.1;transformed+=aFlex*sway*${wind.toFixed(3)}*vec3(g+.25,-.18*abs(g),.7*sin(time*1.3+w0.x*.7-w0.z*.5)*.5);}` : ''}`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        #ifdef USE_INSTANCING
        vW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
        #else
        vW=(modelMatrix*vec4(transformed,1.)).xyz;
        #endif
        ${leaf ? `// Foliage is lit per vertex: its normals are smooth and its overdraw is high.
        {vec3 N=normal;
        #ifdef USE_INSTANCING
        N=mat3(instanceMatrix)*N;
        #endif
        vLamp=street(vW,normalize(mat3(modelMatrix)*N),.45);}` : ''}`,
      )
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uNoise;' + (leaf ? 'varying vec3 vLamp;' : STREET) + COMMON)
    if (leaf && material.alphaTest) f = f.replace('#include <alphatest_fragment>', '{vec3 g=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));diffuseColor.a*=smoothstep(.04,.34,abs(dot(g,normalize(vViewPosition))));}\n#include <alphatest_fragment>')
    if (leaf) f = f.replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
    if (stain)
      f = f.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {float a=texture2D(uNoise,vW.xz*.043+vW.y*.06).r,b=texture2D(uNoise,vW.xz*.31+vW.y*.27).r;diffuseColor.rgb*=1.+${stain.toFixed(2)}*((a-.5)*1.5+(b-.5)*.8);}`,
      )
    if (field) f = f.replace('#include <color_fragment>', '#include <color_fragment>\n' + field)
    if (wet)
      f = f
        .replace('#include <color_fragment>', '#include <color_fragment>\nfloat under=1.,shut=1e4,hid=0.;vec3 look=reflect(normalize(vW-cameraPosition),vec3(0.,1.,0.));if(uWet>0.)for(int i=0;i<uCarn;i++){vec2 c=vW.xz-uCar[i].xy,h=uCar[i].zw;vec2 q=abs(c)-h;float e=length(max(q,0.))+min(max(q.x,q.y),0.);under*=mix(.06,1.,smoothstep(-.42,.3,e));vec2 k=1./(abs(look.xz)+1e-4),n=-c*sign(look.xz+1e-6)*k-h*k,f=n+2.*h*k;float t0=max(max(n.x,n.y),0.),t1=min(f.x,f.y);float a=smoothstep(0.,1.6,t1-t0)*(1.-smoothstep(.7,1.5,look.y*t0));if(a>hid){hid=a;shut=t0;}}float pool=0.;if(uWet>0.)pool=uWet*smoothstep(.53,.62,texture2D(uNoise,vW.xz*.052+.31).r*.8+texture2D(uNoise,vW.xz*.21).r*.22);diffuseColor.rgb*=(1.-.45*uWet-.25*pool)*under;')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(roughnessFactor,.36,uWet*.85),.07,pool);')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(mix(normal,nonPerturbedNormal,pool*.96+uWet*.35));')
    // Leaves are no mirrors: a low sun behind them must not turn them white.
    if (leaf) f = f.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor*=.2;material.specularColorBlended*=.2;material.specularF90=.12;')
    f = f.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      {vec3 N=inverseTransformDirection(normal,viewMatrix);
      totalEmissiveRadiance+=diffuseColor.rgb*RECIPROCAL_PI*${leaf ? 'vLamp' : 'street(vW,N,0.)'};
      ${leaf ? `
      #if NUM_DIR_LIGHTS>0
      vec3 V=normalize(vViewPosition);float thru=pow(max(dot(-V,directionalLights[0].direction),0.),4.)+.12;
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.05,1.15,.5)*directionalLights[0].color*thru*${leaf.toFixed(2)}*vColor.g;
      #endif` : ''}
      ${wet ? `
      if(uWet>0.){vec3 V=normalize(vW-cameraPosition);vec3 R=reflect(V,normalize(mix(N,vec3(0.,1.,0.),.8)));float rough=mix(.022,.0025,pool),s=0.;
      for(int i=0;i<uRn;i++){vec3 d=uR[i].xyz-vW;float b=dot(d,R);if(b<=0.)continue;vec3 o=d-R*b;float up=o.y;o.y=0.;float w=.05+b*b*rough;s+=(b>shut+1.?1.-hid:1.)*uR[i].w*exp(-(dot(o,o)*3.4+up*up*.12)/w)*(.3+.7*pool)/(1.+w*.3);}
      float fr=.05+.95*pow(1.-max(dot(-V,vec3(0.,1.,0.)),0.),4.);s*=fr*uWet*1.5*under;totalEmissiveRadiance+=vec3(1.,.66,.32)*1.7*s/(1.+s)+uLow*fr*uWet*(.35+.5*pool)*under*(1.-.6*hid);}` : ''}}`,
    )
    // Ground dissolves into the air before its edge can show.
    if (field || wet || stain) f = f.replace('#include <fog_fragment>', '#include <fog_fragment>\n#ifdef USE_FOG\ngl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,smoothstep(uFade.x,uFade.y,length(vW.xz)));\n#endif')
    s.fragmentShader = f
  }
  material.customProgramCacheKey = () => ['outside', leaf, !!material.alphaTest, wind, wet, stain, field.length].join()
  return material
}
const standard = (o) => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, ...o })
const onlyRelief = (name, k, more) => surface(name, { u: k, plain: true, vertexColors: true, ...more })
const DAMP = (k) => `{float a=texture2D(uNoise,vW.xz*.31+vW.y*.27).r;diffuseColor.rgb*=1.+${k}*(a-.5)*2.;}`
const KINDS = {
  brick: (P) => outside(surface('brick', { u: 0.62, vertexColors: true, normal: 1.2 }), P, { field: 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.4,.4,.2)))*vec3(1.55,1.28,1.05),.5)*.92;' + DAMP(0.35) }),
  render: (P) => outside(onlyRelief('plaster', 0.5, { rough: 1 }), P, { stain: 0.22 }),
  // Fired clay hardly shines: with an ordinary gloss, a low sun behind the houses turned one side of a hipped roof white.
  roof: (P) => outside(new T.MeshPhysicalMaterial({ vertexColors: true, map: tiled(roofing().map.clone(), 0.42), normalMap: tiled(roofing().normalMap.clone(), 0.42), roughness: 0.92, specularIntensity: 0.15 }), P, { stain: 0.4 }),
  paint: (P) => outside(standard({ roughness: 0.55 }), P),
  gloss: (P) => outside(standard({ roughness: 0.22, metalness: 0.25 }), P),
  metal: (P) => outside(standard({ roughness: 0.42, metalness: 0.65 }), P),
  wood: (P) => outside(surface('oak', { u: 0.8, tint: 0xffffff, vertexColors: true }), P, { field: 'diffuseColor.rgb=vColor.rgb*(.35+3.2*dot(sampledDiffuseColor.rgb,vec3(.33)));' + DAMP(0.3) }),
  bark: (P) => outside(standard({ map: tex.rock, normalMap: tex.normal, normalScale: new T.Vector2(1.6, 1.6), roughness: 1 }), P, { field: 'diffuseColor.rgb=vColor.rgb*(.12+1.75*dot(sampledDiffuseColor.rgb,vec3(.33)));' }),
  clay: (P) => outside(standard({ roughness: 0.92, normalMap: tiled(tex.normal.clone(), 2), normalScale: new T.Vector2(0.25, 0.25) }), P, { stain: 0.5 }),
  soil: (P) => outside(standard({ map: tiled(soil().map.clone(), 1.6), normalMap: tiled(soil().normalMap.clone(), 1.6), normalScale: new T.Vector2(1.4, 1.4), roughness: 1 }), P),
  slab: (P) => outside(standard({ map: tiled(paving().map.clone(), 1 / 3), normalMap: tiled(paving().normalMap.clone(), 1 / 3), roughness: 0.92 }), P, { wet: true, stain: 0.4 }),
  tarmac: (P) => outside(standard({ map: tiled(tarmac().map.clone(), 0.7), normalMap: tiled(tarmac().normalMap.clone(), 0.7), roughness: 0.85 }), P, { wet: true, stain: 0.4 }),
  lawn: (P) => outside(standard({ map: tiled(tex.turf.clone(), 0.4), roughness: 1 }), P, { field: 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.33)))*vec3(.55,1.05,.27),.86);{float a=texture2D(uNoise,vW.xz*.037).r,b=texture2D(uNoise,vW.xz*.23).r;diffuseColor.rgb*=.62+.75*a+.35*(b-.5);diffuseColor.r*=.9+.5*b;}' }),
  leaf: (P) => outside(standard({ map: leafMaps.tree(), alphaTest: 0.4, side: T.DoubleSide, roughness: 0.95 }), P, { leaf: 0.2, wind: 0.07 }),
  shrub: (P) => outside(standard({ map: leafMaps.hedge(), alphaTest: 0.4, side: T.DoubleSide, roughness: 0.95 }), P, { leaf: 0.12, wind: 0.018 }),
  bloom: (P) => outside(standard({ map: blossom(), alphaTest: 0.4, side: T.DoubleSide, roughness: 0.9 }), P, { leaf: 0.16, wind: 0.018 }),
  ivy: (P) => outside(standard({ map: leafMaps.ivy(), alphaTest: 0.4, side: T.DoubleSide, roughness: 0.5 }), P, { leaf: 0.1, wind: 0.02 }),
  plant: (P) => outside(standard({ side: T.DoubleSide, roughness: 0.62 }), P, { leaf: 0.22, wind: 0.03 }),
  grass: (P) => outside(standard({ side: T.DoubleSide, roughness: 1 }), P, { leaf: 0.16, wind: 0.02 }),
  cloth: (P) => outside(standard({ side: T.DoubleSide, roughness: 0.95 }), P, { leaf: 0.16, wind: 0.16 }),
  glow: () => new T.MeshBasicMaterial({ vertexColors: true }),
  glass: () => new T.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.1, side: T.DoubleSide, depthWrite: false }),
  shade: () => {
    const map = paint(256, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 6, 64, 64, 62)
      for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(0,0,0,${pow(1 - i / 8, 1.5) * 0.72})`)
      c.fillStyle = g
      c.fillRect(0, 0, 128, 128)
      for (let i = 0; i < 22; i++) (c.fillStyle = 'rgba(0,0,0,.055)', c.beginPath(), c.roundRect(129 + i, 1 + i, 126 - i * 2, 126 - i * 2, 24), c.fill())
    })
    return new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  },
  window: (P) => interior(P),
}
const material = (P, k) => (P.made[k] ??= KINDS[k](P))

// ---------- lived-in windows: a small room behind every pane, drawn by the shader ----------
function interior(P) {
  return new T.ShaderMaterial({
    fog: true,
    uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), uTop: P.u.uTop, uLow: P.u.uLow, uDay: { value: 1 - P.dark } },
    vertexShader: `attribute vec2 aSize;attribute vec4 aRoom;varying vec2 vUv,vS;varying vec4 vA;varying vec3 vD,vN,vV;
    #include <fog_pars_vertex>
    void main(){vUv=uv;vS=aSize;vA=aRoom;vec4 w=modelMatrix*vec4(position,1.);vN=normalize(mat3(modelMatrix)*normal);vec3 t=cross(vec3(0.,1.,0.),vN);vV=w.xyz-cameraPosition;vD=vec3(dot(vV,t),vV.y,dot(vV,vN));vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
    }`,
    fragmentShader: `varying vec2 vUv,vS;varying vec4 vA;varying vec3 vD,vN,vV;uniform vec3 uTop,uLow;uniform float uDay;
    #include <common>
    #include <fog_pars_fragment>
    float h1(float n){return fract(sin(n*91.7)*4373.5);}
    float bx(vec2 p,vec2 c,vec2 b){vec2 q=abs(p-c)-b;return length(max(q,0.))+min(max(q.x,q.y),0.);}
    float cp(vec2 p,vec2 a,vec2 b,float r){vec2 q=p-a,e=b-a;return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.))-r;}
    float in_(float d,float w){return 1.-smoothstep(-w,w,d);}
    void main(){float sd=vA.x,on=vA.y,kind=vA.z,open=vA.w;bool man=kind>9.5;if(man)kind-=10.;
    vec3 d=normalize(vD);float iz=max(-d.z,.03);d.x=abs(d.x)<1e-3?1e-3:d.x;d.y=abs(d.y)<1e-3?1e-3:d.y;
    vec2 q=(vUv-.5)*vS;vec3 hs=vec3(max(vS.x*.5+.8,1.75),1.28,2.7+1.5*h1(sd+3.));float side=h1(sd+7.)>.5?1.:-1.;
    vec3 o=vec3(q.x-(h1(sd+1.)-.5)*.7,q.y+.12,0.);
    float tx=(sign(d.x)*hs.x-o.x)/d.x,ty=(sign(d.y)*hs.y-o.y)/d.y,tz=hs.z/iz,t=min(tz,min(tx,ty));vec3 p=o+d*t,n,alb;
    float aa=fwidth(q.x)+fwidth(q.y)+.004;float hue=h1(sd+11.);
    vec3 wall=hue<.3?vec3(.78,.62,.42):hue<.52?vec3(.62,.66,.5):hue<.75?vec3(.8,.55,.42):vec3(.72,.66,.56);
    float ax=kind>1.5&&kind<2.5?0.:side*hs.x*.5;vec3 lp=vec3(ax,kind>1.5&&kind<2.5?.42:-.2,-hs.z*.62);
    if(t==tz){n=vec3(0.,0.,1.);alb=wall;
      vec2 c=vec2(-side*hs.x*.38,.28);float f=bx(p.xy,c,vec2(.34,.25));alb=mix(alb,vec3(.16,.1,.06),in_(f,aa));alb=mix(alb,mix(vec3(.5,.6,.62),vec3(.7,.5,.3),smoothstep(-.1,.15,p.y-c.y+.08*sin(p.x*9.))),in_(f+.045,aa));
      if(kind>.5&&kind<1.5){vec2 b=p.xy-vec2(side*hs.x*.55,-.1);float s=bx(b,vec2(0.),vec2(.62,1.));vec2 g=vec2(b.x*17.,b.y*3.1);float bk=h1(floor(g.x)+floor(g.y)*31.+sd);vec3 book=mix(vec3(.4,.14,.09),vec3(.2,.32,.34),bk);book=mix(book,vec3(.62,.5,.3),step(.7,bk));book*=step(.12,fract(g.x))*.6+.4;book=mix(book,vec3(.18,.1,.05),max(step(fract(g.y),.14),step(.62+.3*h1(bk*7.),fract(g.y))));alb=mix(alb,book,in_(s,aa));}
      if(kind>1.5&&kind<2.5){float s=bx(p.xy,vec2(0.,.62),vec2(hs.x*.8,.3));alb=mix(alb,vec3(.6,.62,.56)*(.8+.2*step(.04,abs(fract(p.x*1.6)-.5))),in_(s,aa));s=bx(p.xy,vec2(0.,-.86),vec2(hs.x*.8,.42));alb=mix(alb,vec3(.55,.5,.42),in_(s,aa));}
      if(kind>2.5){float s=bx(p.xy,vec2(side*.5,-.3),vec2(.42,1.));alb=mix(alb,vec3(1.25,1.05,.75),in_(s,aa));}
      alb*=.72+.28*smoothstep(-1.28,-.7,p.y);}
    else if(t==ty){n=vec3(0.,-sign(d.y),0.);alb=d.y<0.?vec3(.4,.25,.14)*(.78+.3*h1(floor(p.x*7.)+sd))*(.6+.4*smoothstep(0.,.05,abs(fract(p.x*7.)-.5)*-1.+.5)):vec3(.86,.8,.7);if(d.y<0.)alb=mix(alb,vec3(.5,.2,.14),in_(bx(p.xz,vec2(0.,-hs.z*.5),vec2(hs.x*.55,hs.z*.25)),.02));}
    else{// A slanting look meets this wall: paper with a faint stripe, a picture, a door further in, a skirting.
      n=vec3(-sign(d.x),0.,0.);vec2 s=vec2(-p.z,p.y);float sa=aa*2.;alb=wall*(.9+.06*step(.5,fract(s.x*5.))+.05*sin(s.x*3.+s.y*2.+sd));
      float f=bx(s,vec2(.95+.2*h1(sd+31.),.34),vec2(.24,.3));alb=mix(alb,vec3(.17,.1,.055),in_(f,sa));alb=mix(alb,vec3(.8,.76,.66),in_(f+.03,sa));alb=mix(alb,mix(vec3(.3,.4,.36),vec3(.62,.46,.32),smoothstep(-.12,.14,s.y-.34+.07*sin(s.x*14.))),in_(f+.075,sa));
      f=bx(s,vec2(hs.z*.5+.62,-.28),vec2(.42,1.));alb=mix(alb,vec3(.74,.68,.56),in_(f-.07,sa));alb=mix(alb,vec3(.42,.27,.16),in_(f,sa));f=min(bx(s,vec2(hs.z*.5+.62,.2),vec2(.28,.36)),bx(s,vec2(hs.z*.5+.62,-.78),vec2(.28,.32)));alb=mix(alb,vec3(.33,.2,.11),in_(f,sa)*.8);
      alb=mix(alb,vec3(.82,.76,.64),in_(p.y+1.14,sa));alb*=.7+.3*smoothstep(-1.28,-.6,p.y);}
    vec3 L=lp-p;float r2=dot(L,L);vec3 warm=h1(sd+5.)>.9?vec3(.5,.72,1.15):vec3(1.75,.82,.27);
    float li=(.3+.7*max(dot(normalize(L),n),0.))/(.3+r2)*1.1+.24;
    float day=(.4+.6*uDay)*(.06+.34/(1.+1.6*p.z*p.z));vec3 amb=mix(uLow,uTop,.3)*(1.+2.2*(1.-uDay));
    vec3 c=alb*(warm*li*on+amb*day);
    // furniture and the lamp, on two planes inside the room
    float z1=-hs.z*.62;vec2 a=(o+d*(-z1/iz)).xy;
    if(-z1/iz<t){vec2 b=a-vec2(ax,0.);float dark=1e3;
      if(kind>1.5&&kind<2.5){float cord=bx(b,vec2(0.,.95),vec2(.008,.36));c=mix(c,vec3(.05),in_(cord,aa)*.8);float s=max(abs(b.x)-mix(.2,.07,clamp((b.y-.42)/.2,0.,1.)),abs(b.y-.52)-.1);c=mix(c,warm*on*(1.6+.4*smoothstep(.62,.42,b.y))+amb*day*.3,in_(s,aa));dark=min(bx(b,vec2(0.,-.5),vec2(.75,.03)),min(bx(b,vec2(-.66,-.9),vec2(.03,.4)),bx(b,vec2(.66,-.9),vec2(.03,.4))));}
      else{float s=max(abs(b.x)-mix(.19,.11,clamp((b.y+.2)/.26,0.,1.)),abs(b.y+.07)-.13);dark=min(bx(b,vec2(0.,-.36),vec2(.018,.18)),min(bx(b,vec2(0.,-.56),vec2(.3,.03)),bx(b,vec2(0.,-.92),vec2(.24,.36))));c+=warm*on*.5*exp(-dot(b-vec2(0.,-.07),b-vec2(0.,-.07))*5.);c=mix(c,warm*on*1.75+amb*day*.4,in_(s,aa));}
      c=mix(c,vec3(.13,.07,.035)*(warm*on*.5+amb*day*2.),in_(dark,aa));}
    float z2=-hs.z*.42;a=(o+d*(-z2/iz)).xy;
    if(-z2/iz<t){vec2 b=vec2((a.x+side*hs.x*.28)*side,a.y);float s=1e3;
      if(man){vec2 m=b-vec2(-.05,-.08);s=length((m-vec2(.045,.055))*vec2(1.1,.96))-.108;s=min(s,length(m-vec2(-.005,.085))-.118);if(h1(sd+29.)>.5)s=min(s,length(m-vec2(-.12,.1))-.055);else s=min(s,cp(m,vec2(-.05,.05),vec2(-.07,-.12),.07));s=min(s,cp(m,vec2(.0,-.02),vec2(-.03,-.16),.07));s=min(s,cp(m,vec2(-.045,-.2),vec2(-.03,-.24),.135));s=min(s,cp(m,vec2(-.05,-.26),vec2(-.09,-.66),.155));s=min(s,cp(m,vec2(-.02,-.18),vec2(.17,-.42),.055));s=min(s,cp(m,vec2(.17,-.42),vec2(.36,-.36),.045));s=min(s,cp(m,vec2(-.06,-.72),vec2(.34,-.7),.09));s=min(s,cp(m,vec2(-.3,-.05),vec2(-.24,-.95),.045));}
      else if(h1(sd+13.)>.45){s=min(bx(b,vec2(0.,-.72),vec2(.42,.2))-.06,bx(b,vec2(-.4,-.45),vec2(.07,.4))-.06);}
      else{s=bx(b,vec2(.1,-1.),vec2(.12,.13));s=min(s,cp(b,vec2(.1,-.9),vec2(.1,-.6),.015));for(int i=0;i<9;i++){float g=float(i);vec2 k=vec2(.1+.2*sin(g*2.4),-.5+.2*cos(g*2.4)*(.6+.4*h1(g)));vec2 v=b-k;float w=g*1.3;v=mat2(cos(w),-sin(w),sin(w),cos(w))*v;s=min(s,length(v*vec2(1.,1.9))-.1);}}
      vec3 tone=man?mix(vec3(.2,.09,.05),vec3(.1,.12,.15),h1(sd+2.)):vec3(.11,.075,.045);c=mix(c,tone*(warm*on*.75+amb*day*2.),in_(s,aa));}
    // curtains or a blind, just behind the glass
    vec2 e=(o+d*(.12/iz)).xy;float ex=abs(q.x+d.x/iz*.12)/(vS.x*.5);float fold=.72+.28*sin((q.x+d.x/iz*.12)*34.+3.*sin(sd));float cl=mix(-.02,.82,open);
    float cur=smoothstep(cl-.015-aa,cl+.015+aa,ex);if(h1(sd+17.)>.78){fold=.86+.14*step(.25,fract(q.y*14.));cur=smoothstep(-.02,.02,(vUv.y)-(1.-.85*(1.-open)));}
    vec3 cc=mix(vec3(.95,.72,.48),mix(vec3(.85,.5,.36),vec3(.72,.76,.6),step(.5,h1(sd+23.))),h1(sd+19.));
    c=mix(c,cc*fold*(warm*on*.52+amb*.4),cur);
    vec3 N=normalize(vN),R=reflect(normalize(vV),N);float fr=.05+.95*pow(1.-clamp(-dot(normalize(vV),N),0.,1.),5.);
    vec3 sky=mix(uLow,uTop,smoothstep(-.05,.55,R.y));sky*=1.+1.6*(1.-uDay);sky*=R.y<0.?.35:.75+.25*smoothstep(.0,.03,R.y-.1*sin(R.x*9.+sd));
    c=mix(c,sky,clamp(fr+.1*uDay,0.,1.));
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
    }`,
  })
}

// ---------- merged geometry ----------
const cube = new T.BoxGeometry(),
  can = new T.CylinderGeometry(1, 1, 1, 14),
  orb = new T.SphereGeometry(1, 14, 10),
  bead = new T.SphereGeometry(1, 6, 4),
  soft = once(() => new RoundedBoxGeometry(1, 1, 1, 2, 0.06))
const _p = V3(),
  _n = V3(),
  _m = new T.Matrix4(),
  _q = new T.Quaternion(),
  _e = new T.Euler(),
  _s = V3(),
  _nm = new T.Matrix3(),
  _c = new T.Color()
/** Collects transformed pieces per material. `fine` false swaps rounded blocks for plain boxes. */
function kit(fine = true) {
  const bins = new Map(),
    stack = []
  let M = new T.Matrix4()
  const bin = (k) => (bins.has(k) || bins.set(k, { p: [], n: [], u: [], c: [], f: [], i: [], s: [], r: [] }), bins.get(k))
  const K = {
    bins,
    push(x, y, z, ry = 0, s = 1, rx = 0, rz = 0) {
      stack.push(M)
      M = M.clone().multiply(new T.Matrix4().compose(V3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), V3(s, s, s)))
      return K
    },
    pop: () => ((M = stack.pop()), K),
    at: (x, y, z) => V3(x, y, z).applyMatrix4(M),
    turn: (v) => v.transformDirection(M),
    /** uv: metres per tile box mapping when true, own uv times [a, b] when an array. shade(p) darkens per vertex. */
    add(k, g, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, colour = 0xffffff, { rx = 0, ry = 0, rz = 0, uv = true, flex = 0, shade } = {}) {
      const b = bin(k),
        base = b.p.length / 3,
        a = g.attributes
      _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz)).premultiply(M)
      _nm.getNormalMatrix(_m)
      _c.set(colour)
      for (let i = 0; i < a.position.count; i++) {
        _p.fromBufferAttribute(a.position, i)
        const f = typeof flex === 'function' ? flex(_p) : flex,
          d = shade ? shade(_p) : 1
        _p.applyMatrix4(_m)
        _n.fromBufferAttribute(a.normal, i).applyMatrix3(_nm).normalize()
        b.p.push(_p.x, _p.y, _p.z)
        b.n.push(_n.x, _n.y, _n.z)
        if (uv === true) {
          const X = abs(_n.x),
            Y = abs(_n.y),
            Z = abs(_n.z)
          Y > X && Y > Z ? b.u.push(_p.x, _p.z) : X > Z ? b.u.push(_p.z, _p.y) : b.u.push(_p.x, _p.y)
        } else b.u.push(a.uv.getX(i) * uv[0], a.uv.getY(i) * uv[1])
        const own = a.color
        b.c.push(_c.r * d * (own ? own.getX(i) : 1), _c.g * d * (own ? own.getY(i) : 1), _c.b * d * (own ? own.getZ(i) : 1))
        b.f.push(f)
      }
      const ix = g.index
      if (ix) for (let i = 0; i < ix.count; i++) b.i.push(base + ix.getX(i))
      else for (let i = 0; i < a.position.count; i++) b.i.push(base + i)
      return K
    },
    box: (k, x, y, z, w, h, d, colour, more) => K.add(k, cube, x, y, z, w, h, d, colour, more),
    block: (k, x, y, z, w, h, d, colour, more) => K.add(k, fine ? soft() : cube, x, y, z, w, h, d, colour, more),
    rod: (k, x, y, z, r, h, colour, more) => K.add(k, can, x, y, z, r, h, r, colour, more),
    /** Flat polygon a-b-c(-d), counter-clockwise from its front. `cs` colours each corner; uv in metres along the plane unless `box`. */
    face(k, pts, colour = 0xffffff, { dim = [1, 1, 1, 1], box = true, uv, normal, flex } = {}) {
      const b = bin(k),
        base = b.p.length / 3,
        P = pts.map((p) => V3(...p).applyMatrix4(M)),
        n = normal ? V3(...normal).transformDirection(M) : P[1].clone().sub(P[0]).cross(P[P.length - 1].clone().sub(P[0])).normalize(),
        t = P[1].clone().sub(P[0]).normalize(),
        s = n.clone().cross(t)
      _c.set(colour)
      P.forEach((p, i) => {
        b.p.push(p.x, p.y, p.z)
        b.n.push(n.x, n.y, n.z)
        if (uv) b.u.push(...uv[i])
        else if (box) abs(n.y) > 0.8 ? b.u.push(p.x, p.z) : abs(n.x) > abs(n.z) ? b.u.push(p.z, p.y) : b.u.push(p.x, p.y)
        else b.u.push(p.clone().sub(P[0]).dot(t), p.clone().sub(P[0]).dot(s))
        b.c.push(_c.r * dim[i], _c.g * dim[i], _c.b * dim[i])
        b.f.push(flex?.[i] ?? 0)
      })
      for (let i = 2; i < P.length; i++) b.i.push(base, base + i - 1, base + i)
      return K
    },
    /** Soft contact shade on the ground, round (0) or square (1) in outline. */
    shadow(x, z, w, d, square = 0, y = 0.012) {
      const u = square / 2
      return K.face('shade', [[x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2]], 0xffffff, { uv: [[u, 0], [u + 0.5, 0], [u + 0.5, 1], [u, 1]] })
    },
    pane(x, y, z, w, h, room) {
      const b = bin('window')
      K.face('window', [[x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z]], 0xffffff, { uv: [[0, 0], [1, 0], [1, 1], [0, 1]] })
      for (let i = 0; i < 4; i++) (b.s.push(w, h), b.r.push(...room))
      return K
    },
    build(P, { cast = true, receive = true, only } = {}) {
      for (const c of K.cars ?? []) if (P.u.uCarn.value < CARS_MAX) P.u.uCar.value[P.u.uCarn.value++].set(...c)
      K.cars = null
      const group = new T.Group()
      for (const [k, b] of bins) {
        if (!b.i.length || (only && !only.includes(k))) continue
        const mesh = new T.Mesh(solid(b), material(P, k)),
          unlit = ['window', 'glow', 'glass', 'shade'].includes(k)
        mesh.name = k
        mesh.castShadow = cast && !unlit
        mesh.receiveShadow = receive && !unlit
        group.add(mesh)
      }
      return group
    },
  }
  return K
}
function solid(b) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(b.u, 2))
  g.setAttribute('color', new T.Float32BufferAttribute(b.c, 3))
  g.setAttribute('aFlex', new T.Float32BufferAttribute(b.f, 1))
  if (b.s.length) {
    g.setAttribute('aSize', new T.Float32BufferAttribute(b.s, 2))
    g.setAttribute('aRoom', new T.Float32BufferAttribute(b.r, 4))
  }
  g.setIndex(b.i)
  return g
}
/** One merged geometry per material, for instancing. */
const parts = (draw) => {
  const K = kit()
  draw(K)
  return Object.fromEntries([...K.bins].map(([k, b]) => [k, solid(b)]))
}
function scatter(P, geometries, spots, { cast = true, receive = true } = {}) {
  const group = new T.Group(),
    o = new T.Object3D()
  for (const [k, g] of Object.entries(geometries)) {
    if (!spots.length) continue
    const m = new T.InstancedMesh(g, material(P, k), spots.length)
    spots.forEach(([x, y, z, s = 1, ry = 0, tint, sy = 1], i) => {
      o.position.set(x, y, z)
      o.rotation.y = ry
      o.scale.set(s, s * sy, s)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      if (tint !== undefined) m.setColorAt(i, _c.set(tint))
    })
    m.castShadow = cast
    m.receiveShadow = receive
    m.computeBoundingSphere()
    group.add(m)
  }
  return group
}
/** Tapered tube through points. */
function tube(points, radii, sides = 7, close = false) {
  const g = new T.BufferGeometry(),
    p = [],
    n = [],
    u = [],
    ix = [],
    up = V3(0.31, 0.2, 0.93).normalize()
  let run = 0
  points.forEach((a, i) => {
    const t = (points[i + 1] ?? a).clone().sub(points[i - 1] ?? a).normalize(),
      x = up.clone().cross(t).normalize(),
      y = t.clone().cross(x)
    if (i) run += a.distanceTo(points[i - 1])
    for (let j = 0; j <= sides; j++) {
      const w = (j / sides) * PI * 2,
        q = x.clone().multiplyScalar(cos(w)).addScaledVector(y, sin(w))
      p.push(a.x + q.x * radii[i], a.y + q.y * radii[i], a.z + q.z * radii[i])
      n.push(q.x, q.y, q.z)
      u.push(j / sides, run)
      if (i && j < sides) {
        const b = i * (sides + 1) + j,
          c = b - sides - 1
        ix.push(c, c + 1, b, c + 1, b + 1, b)
      }
    }
  })
  if (close) for (let j = 1; j < sides - 1; j++) ix.push((points.length - 1) * (sides + 1), (points.length - 1) * (sides + 1) + j, (points.length - 1) * (sides + 1) + j + 1)
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(n, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(u, 2))
  g.setIndex(ix)
  return g
}
const wire = (K, k, pts, r, colour, sides = 5) => K.add(k, tube(pts.map((p) => V3(...p)), pts.map(() => r), sides), 0, 0, 0, 1, 1, 1, colour)

// ---------- plants ----------
/** Folded leaf card. Its normal follows the crown, not the card, so the mass shades as one soft body. */
function leafCard(K, k, at, size, normal, r, tint, flex, { up = 0.5, flat = false } = {}) {
  const b = K.bins.get(k) ?? (K.add(k, cube, 0, 0, 0, 0, 0, 0), K.bins.get(k).i.splice(0), K.bins.get(k)),
    base = b.p.length / 3,
    a = r() * PI * 2,
    dir = V3(cos(a), (r() - 0.5) * 1.3, sin(a)).addScaledVector(normal, 0.55).add(V3(0, up * (r() - 0.35), 0)).normalize(),
    side = dir.clone().cross(V3(r() - 0.5, r() - 0.5, r() - 0.5)).normalize(),
    fold = side.clone().cross(dir).multiplyScalar(size * 0.16)
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 3; i += flat ? 2 : 1) {
      const p = at.clone().addScaledVector(dir, (j - 0.35) * size).addScaledVector(side, (i - 1) * size * 0.5)
      if (i === 1) p.add(fold)
      const n = K.turn(normal.clone().addScaledVector(side, (i - 1) * 0.35)),
        w = K.at(p.x, p.y, p.z)
      b.p.push(w.x, w.y, w.z)
      b.n.push(n.x, n.y, n.z)
      b.u.push(i / 2, j)
      b.c.push(tint[0], tint[1], tint[2])
      b.f.push(flex * (j ? 1.25 : 0.8))
    }
  if (flat) return void b.i.push(base, base + 1, base + 3, base, base + 3, base + 2)
  b.i.push(base, base + 1, base + 4, base, base + 4, base + 3, base + 1, base + 2, base + 5, base + 1, base + 5, base + 4)
}
/** A small garden tree: trunk, three orders of branches, crown of leaf sprays. */
function growTree(K, seed, { height = 4.4, cards = 950, size = 0.5, sides = 8, leaf = 'leaf', bark = 0x8f8a80, hue = 0 } = {}) {
  const r = random(seed),
    tips = [],
    trunk = height * (0.3 + r() * 0.06),
    gauss = () => r() + r() + r() - 1.5
  const grow = (from, dir, length, radius, order) => {
    const pts = [from],
      rad = [radius],
      steps = sides < 6 ? 3 : order ? 4 : 6
    let p = from.clone(),
      d = dir.clone()
    for (let i = 1; i <= steps; i++) {
      d.add(V3(gauss() * 0.16, order ? 0.07 : 0.03, gauss() * 0.16)).normalize()
      p = p.clone().addScaledVector(d, length / steps)
      pts.push(p)
      rad.push(radius * (1 - (i / steps) * (order < 2 ? 0.42 : 0.72)))
      if (order >= 2 || (order === 1 && i > (sides < 6 ? 1 : 2))) tips.push([p, order])
    }
    if (order === 0) rad[0] = radius * 1.55
    K.add('bark', tube(pts, rad, order ? max(sides < 6 ? 3 : 4, sides - 2 - order) : sides), 0, 0, 0, 1, 1, 1, bark, { uv: [1.2, 0.8], shade: (q) => (q.y < 0.25 ? 0.7 : 1) })
    if (order >= 3 || (order === 2 && sides < 6) || (order === 1 && sides < 5)) return
    const n = order === 0 ? 5 : order === 1 ? 4 : 2,
      spin = r() * PI * 2
    for (let i = 0; i < n; i++) {
      const k = order === 0 ? 0.72 + 0.28 * (i / (n - 1)) : 0.4 + 0.6 * ((i + 0.6 * r()) / n),
        j = min(steps - 1, floor(k * steps)),
        q = pts[j].clone().lerp(pts[j + 1], k * steps - j),
        a = spin + i * 2.4,
        lean = order === 0 ? (i === n - 1 ? 0.25 : 0.6 + r() * 0.34) : 0.65 + r() * 0.4,
        next = d.clone().multiplyScalar(cos(lean)).add(V3(cos(a), order ? gauss() * 0.4 : 0.05, sin(a)).multiplyScalar(sin(lean))).normalize()
      grow(q, next, length * (order === 0 ? (i === n - 1 ? 1.12 : 0.9) : 0.62) * (0.8 + 0.4 * r()), rad[j] * (order === 0 ? (i === n - 1 ? 0.92 : 0.6) : 0.55), order + 1)
    }
  }
  grow(V3(0, -0.06, 0), V3(gauss() * 0.08, 1, gauss() * 0.08).normalize(), trunk, height * 0.027, 0)
  const top = max(...tips.map(([p]) => p.y)),
    k = (height - 0.3) / top,
    centre = V3()
  tips.forEach(([p]) => centre.add(p))
  centre.divideScalar(tips.length)
  const reach = max(...tips.map(([p]) => hypot(p.x - centre.x, p.z - centre.z))) + 0.35,
    rise = top - centre.y + 0.45
  for (let i = 0; i < cards; i++) {
    const [p, order] = tips[floor(r() * tips.length)],
      s = order > 1 ? 0.34 : 0.26,
      q = p.clone().add(V3(gauss() * s, gauss() * s * 0.8, gauss() * s)),
      o = q.clone().sub(centre)
    o.set(o.x / reach, o.y / rise, o.z / reach)
    const deep = o.length(),
      n = o.clone().normalize().multiplyScalar(0.8).add(V3(gauss() * 0.32, 0.22 + gauss() * 0.25, gauss() * 0.32)).normalize(),
      light = lerp(0.42, 1.08, clamp(deep * 0.85 + o.y * 0.22)) * (0.85 + 0.3 * r()),
      gold = r() < 0.06 ? 0.35 : 0
    leafCard(K, leaf, q, size * (0.75 + 0.5 * r()), n, r, [light * (1 + hue + gold), light * (1 + gold * 0.2), light * (0.92 - hue)], 0.4 + 0.9 * clamp(deep), { flat: sides < 6 })
  }
  return k
}
const TREES = {
  near: [4, 19, 33].map((s, i) => once(() => parts((K) => growTree(K, s, { height: [4.7, 4.2, 5][i], hue: [0, 0.1, -0.06][i] })))),
  far: [7, 27, 41].map((s, i) => once(() => parts((K) => growTree(K, s, { height: [5, 4.4, 5.6][i], cards: 230, size: 0.98, sides: 5, hue: [0.03, 0.12, -0.08][i] })))),
  distant: [9, 29, 43].map((s, i) => once(() => parts((K) => growTree(K, s, { height: [5, 4.4, 5.6][i], cards: 54, size: 1.85, sides: 4, hue: [0.03, 0.1, -0.08][i] })))),
}
const tree = (P, pick, far) => {
  const g = new T.Group()
  for (const [k, geo] of Object.entries(TREES[far ? 'far' : 'near'][abs(pick) % 3]())) {
    const m = new T.Mesh(geo, material(P, k))
    m.castShadow = m.receiveShadow = true
    g.add(m)
  }
  return g
}
function growHedge(K, length, seed, { height = 1.1, depth = 0.7, density = 92, size = 0.29 } = {}) {
  const r = random(seed),
    hw = length / 2,
    top = (x) => height - 0.12 + 0.09 * noise(x * 1.1, 3, 0, seed) + 0.04 * noise(x * 4, 8)
  K.shadow(0, 0, length + 0.6, depth + 0.9, 1)
  K.box('soil', 0, height * 0.4, 0, length - 0.2, height * 0.8, depth * 0.48, 0x3c4a2c)
  const face = (area, at) => {
    for (let i = 0; i < area * density; i++) {
      const [p, n] = at(r(), r()),
        v = 0.55 + 0.5 * clamp(p.y / height) + 0.18 * (noise(p.x * 1.7, p.y * 2 + p.z, 0, 5) - 0.5),
        t = v * (0.8 + 0.4 * r())
      leafCard(K, 'shrub', p, size * (0.7 + 0.6 * r()), n.add(V3(r() - 0.5, r() * 0.5, r() - 0.5).multiplyScalar(0.7)).normalize(), r, [t * (0.94 + 0.2 * r()), t, t * 0.9], clamp(p.y / height) * 0.8, { flat: size > 0.32 })
    }
  }
  // A darker inner layer, so gaps show depth and never the core.
  for (let i = 0; i < length * height * density * 0.45; i++) {
    const s = r() < 0.5 ? -1 : 1,
      t = 0.2 + 0.2 * r()
    leafCard(K, 'shrub', V3((r() - 0.5) * (length - 0.1), 0.05 + r() * (height - 0.22), s * depth * 0.3), size * 1.25, V3(r() - 0.5, 0.5, s).normalize(), r, [t, t, t * 0.9], 0.2, { flat: true })
  }
  const bulge = (x, y) => 0.09 * (noise(x * 1.3, y * 1.6, 0, 11) - 0.4)
  for (const s of [-1, 1]) face(length * height, (a, b) => [V3((a - 0.5) * length, 0.04 + b * (top((a - 0.5) * length) - 0.06), s * (depth / 2 - 0.07 + bulge(a * length, b))), V3(0, 0.25, s)])
  face(length * depth * 1.15, (a, b) => [V3((a - 0.5) * length, top((a - 0.5) * length), (b - 0.5) * (depth - 0.08)), V3(0, 1, (b - 0.5) * 0.8)])
  for (const s of [-1, 1]) face(height * depth, (a, b) => [V3(s * (hw - 0.04), a * height, (b - 0.5) * depth), V3(s, 0.2, 0)])
}
const bladeOf = once(() => {
  // A tuft: a dozen leaning blades, dark at the root and pale at the tip.
  const K = kit(),
    b = (K.add('plant', cube, 0, 0, 0, 0, 0, 0), K.bins.get('plant'))
  b.i.length = 0
  const r = random(3)
  for (let i = 0; i < 10; i++) {
    const base = b.p.length / 3,
      a = r() * 6.28,
      x = (r() - 0.5) * 0.17,
      z = (r() - 0.5) * 0.17,
      h = 0.045 + r() * 0.06,
      w = 0.0032 + r() * 0.0022,
      l = h * (0.25 + r() * 0.7),
      f = r() * 6.28,
      t = 0.8 + 0.4 * r()
    for (const [k, e] of [[0, -1], [0, 1], [0.55, -0.8], [0.55, 0.8], [1, 0]]) {
      b.p.push(x + cos(a) * w * e + cos(f) * l * k * k, h * k, z + sin(a) * w * e + sin(f) * l * k * k)
      b.n.push(cos(f) * 0.3, 1, sin(f) * 0.3)
      b.u.push(0, 0)
      const v = t * lerp(0.42, 1.12, k)
      b.c.push(v * lerp(0.75, 1.12, k), v, v * 0.8)
      b.f.push(k * k)
    }
    b.i.push(base, base + 1, base + 3, base, base + 3, base + 2, base + 2, base + 3, base + 4)
  }
  return { grass: solid(b) }
})
/** Lance or oval leaf that arches outward. */
function blade(K, root, angle, length, width, droop, colour, { segs = 4, rise = 0.9, tip = 1.15, flex = 0.4, cup = 0.18, round = false } = {}) {
  const b = K.bins.get('plant') ?? (K.add('plant', cube, 0, 0, 0, 0, 0, 0), (K.bins.get('plant').i.length = 0), K.bins.get('plant')),
    base = b.p.length / 3,
    dx = cos(angle),
    dz = sin(angle),
    M = (x, y, z) => K.at(x, y, z)
  _c.set(colour)
  const col = [_c.r, _c.g, _c.b]
  for (let i = 0; i <= segs; i++) {
    const k = i / segs,
      out = length * (k * cos(rise) + k * k * droop * 0.35),
      y = length * (k * sin(rise) - k * k * droop),
      w = width * 0.5 * (round ? sqrt(max(0, 1 - pow(k * 1.75 - 0.78, 2))) : pow(sin(PI * min(1, k * 0.86 + 0.1)), 0.8)) * (i === segs ? 0.12 : 1),
      slope = (sin(rise) - 2 * k * droop) / max(0.2, cos(rise) + k * droop * 0.7),
      n = V3(-dx * slope, 1, -dz * slope).normalize()
    for (const e of [-1, 0, 1]) {
      const p = M(root[0] + dx * out - dz * w * e, root[1] + y + abs(e) * w * cup * 2, root[2] + dz * out + dx * w * e)
      b.p.push(p.x, p.y, p.z)
      b.n.push(n.x - -dz * e * 0.25, n.y, n.z - dx * e * 0.25)
      b.u.push(0, 0)
      const v = lerp(0.72, tip, k) * (e ? 1 : 0.86)
      b.c.push(col[0] * v, col[1] * v, col[2] * v)
      b.f.push(flex * k)
    }
    if (i)
      for (const e of [0, 1]) {
        const a = base + (i - 1) * 3 + e
        b.i.push(a, a + 1, a + 4, a, a + 4, a + 3)
      }
  }
}
const stalk = (K, a, b, r, colour) => {
  const mid = V3((a[0] + b[0]) / 2 + (b[0] - a[0]) * -0.18, lerp(a[1], b[1], 0.55), (a[2] + b[2]) / 2 + (b[2] - a[2]) * -0.18)
  K.add('plant', tube([V3(...a), mid, V3(...b)], [r, r * 0.85, r * 0.7], 5), 0, 0, 0, 1, 1, 1, colour)
}
const flower = {
  daisy(K, r, h, petal = 0xf6f1e4) {
    for (let i = 0; i < 16; i++) blade(K, [0, 0.005, 0], i * 2.4 + r(), h * (0.35 + 0.25 * r()), 0.034, 0.75, [0x5a7d3a, 0x4c7034, 0x6b8d45][i % 3], { rise: 1 })
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4 + r(),
        k = i ? 0.35 + 0.25 * r() : 0,
        top = [cos(a) * h * k, h * (0.8 + 0.3 * r()), sin(a) * h * k]
      stalk(K, [cos(a) * 0.008, 0, sin(a) * 0.008], top, 0.0035, 0x5f8240)
      K.push(...top, a, 1, 0.15 + 0.3 * r(), 0.25 * (r() - 0.5))
      for (let j = 0; j < 15; j++) blade(K, [0, 0, 0], (j / 15) * PI * 2, 0.034, 0.0125, 0.25, petal, { rise: 0.32, segs: 2, flex: 0, tip: 1.05 })
      K.add('plant', bead, 0, 0.002, 0, 0.0115, 0.007, 0.0115, 0xd99a1c)
      K.pop()
    }
  },
  geranium(K, r, h, petal = 0xc42a33) {
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4,
        k = 0.2 + 0.8 * (i / 22),
        q = [cos(a) * h * 0.38 * k, h * (0.62 - 0.36 * k + 0.12 * r()), sin(a) * h * 0.38 * k]
      stalk(K, [0, 0, 0], q, 0.0028, 0x6d8a48)
      for (const s of [-1, 0, 1]) blade(K, q, a + s * 0.95, 0.055, 0.056, 0.3, [0x4f7a38, 0x5f8a42, 0x43692f][i % 3], { rise: 0.35, round: true, segs: 3, flex: 0.2 })
    }
    for (let i = 0; i < 5; i++) {
      const a = i * 2.51 + 0.6,
        k = i ? 0.3 : 0,
        top = [cos(a) * h * k, h * (0.92 + 0.14 * r()), sin(a) * h * k]
      stalk(K, [0, h * 0.2, 0], top, 0.0032, 0x7a9150)
      for (let j = 0; j < 15; j++) {
        const u = 1 - (j + 0.5) / 11,
          s = sqrt(max(0, 1 - u * u)),
          b = j * 2.4,
          n = [cos(b) * s, max(-0.25, u), sin(b) * s]
        K.push(top[0] + n[0] * 0.03, top[1] + n[1] * 0.026, top[2] + n[2] * 0.03, -b, 1, 0, -Math.acos(clamp(n[1], -1, 1)))
        for (let p = 0; p < 5; p++) blade(K, [0, 0, 0], (p / 5) * 6.283, 0.0155, 0.014, 0.1, petal, { rise: 0.35, segs: 2, flex: 0, round: true, tip: 1.25 })
        K.pop()
      }
    }
  },
  lavender(K, r, h, petal = 0x7466b4) {
    for (let i = 0; i < 34; i++) blade(K, [0, 0, 0], i * 2.4, h * (0.4 + 0.3 * r()), 0.007, 0.35, 0x7f927a, { rise: 1.15, segs: 3 })
    for (let i = 0; i < 17; i++) {
      const a = i * 2.4,
        k = 0.1 + 0.34 * sqrt(i / 17),
        top = [cos(a) * h * k, h * (0.8 + 0.3 * r()), sin(a) * h * k]
      stalk(K, [0, 0, 0], top, 0.002, 0x76906a)
      for (let j = 0; j < 7; j++) K.add('plant', bead, top[0] + cos(a) * j * 0.0016 + (j % 2 ? 0.003 : -0.003), top[1] + j * 0.0085, top[2] + sin(a) * j * 0.0016, 0.0062 - j * 0.0005, 0.0062, 0.0062 - j * 0.0005, petal, { shade: () => 0.75 + 0.4 * ((j * 7 + i * 3) % 5) * 0.2, flex: 0.3 })
    }
  },
  rose(K, r, h, petal = 0xf4efe3) {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        k = 0.12 + 0.3 * r(),
        top = [cos(a) * h * k, h * (0.55 + 0.45 * r()), sin(a) * h * k]
      stalk(K, [cos(a) * 0.012, 0, sin(a) * 0.012], top, 0.0045, 0x5d6b3a)
      for (let j = 1; j < 8; j++) {
        const u = j / 8
        blade(K, [top[0] * u, top[1] * u, top[2] * u], a + j * 2.2, 0.06, 0.036, 0.35, [0x3f6530, 0x4d7538, 0x365a2a][j % 3], { rise: 0.45, segs: 3 })
      }
      if (i % 4 === 3) continue
      K.push(...top, a, 1, 0.25, 0)
      for (let ring = 0; ring < 4; ring++)
        for (let j = 0; j < 5; j++) blade(K, [cos(j * 1.257 + ring * 0.7) * ring * 0.0045, 0.002 - ring * 0.001, sin(j * 1.257 + ring * 0.7) * ring * 0.0045], j * 1.257 + ring * 0.7, 0.026 + ring * 0.0035, 0.03 + ring * 0.004, 0.15 + ring * 0.14, petal, { rise: 1.45 - ring * 0.34, segs: 3, round: true, flex: 0, cup: 0.5, tip: 1.06 })
      K.pop()
    }
  },
  seedling(K, r, h) {
    stalk(K, [0, 0, 0], [0.004, h * 0.75, 0], 0.0022, 0x8fae5c)
    for (let i = 0; i < 4; i++) blade(K, [0.002, h * (i < 2 ? 0.45 : 0.75), 0], i * PI + (i > 1 ? 1.5 : 0) + r(), h * (i < 2 ? 0.55 : 0.75), h * 0.34, 0.45, [0x7aa548, 0x88b552][i % 2], { rise: 0.6, segs: 3 })
  },
  bean(K, r, h) {
    stalk(K, [0, 0, 0], [0.01, h, 0], 0.003, 0x7d9c50)
    for (let j = 1; j < 6; j++) for (const s of [-0.8, 0, 0.8]) blade(K, [0.01 * (j / 5), h * (j / 5.4), 0], j * 2.4 + s, h * 0.34, h * 0.23, 0.5, [0x5d8c3a, 0x6c9a45, 0x50802f][j % 3], { rise: 0.5, segs: 3 })
  },
  stick(K, r, h) {
    for (let i = 0; i < 3; i++) stalk(K, [0.01 * i, 0, 0], [cos(i * 2.2) * h * 0.25, h * (0.5 + 0.3 * r()), sin(i * 2.2) * h * 0.25], 0.0026, 0x8a7350)
  },
}
const potShape = once(() => new T.LatheGeometry([[0, 0], [0.7, 0], [0.72, 0.03], [0.93, 0.76], [1.03, 0.77], [1.05, 0.8], [1.06, 0.97], [1.03, 1], [0.97, 1], [0.94, 0.97], [0.9, 0.86], [0, 0.86]].map(([x, y]) => new T.Vector2(x, y)), 28))
function pot(K, x, z, r0, h, kind, seed, { tint = 0xb4653f, y = 0, plant = 0.26 } = {}) {
  const r = random(seed)
  K.add('clay', new T.CylinderGeometry(1, 0.86, 1, 28), x, y + 0.011, z, r0 * 1.12, 0.022, r0 * 1.12, tint, { shade: () => 0.82 })
  K.add('clay', potShape(), x, y + 0.014, z, r0, h, r0, tint, { uv: [2, 1], shade: (p) => 0.82 + 0.2 * p.y })
  const earth = new T.CircleGeometry(1, 24)
  K.add('soil', new T.SphereGeometry(1, 20, 6, 0, 6.3, 0, PI / 2), x, y + h * 0.86, z, r0 * 0.92, 0.022, r0 * 0.92, 0xffffff)
  earth.dispose()
  if (kind) {
    K.push(x, y + h * 0.88 + 0.012, z, r() * 6)
    flower[kind[0]](K, r, plant, kind[1])
    K.pop()
  }
}
function growBed(K, seed, beans) {
  const r = random(seed),
    w = 2.2,
    d = 0.9
  for (const s of [-1, 1]) {
    K.block('wood', 0, 0.125, s * (d / 2), w + 0.05, 0.25, 0.045, 0x9a8468)
    K.block('wood', s * (w / 2), 0.125, 0, 0.045, 0.25, d - 0.04, 0x8f7a60)
    for (const e of [-1, 1]) K.block('wood', s * (w / 2 - 0.05), 0.14, e * (d / 2 - 0.05), 0.06, 0.28, 0.06, 0x84705a)
  }
  const g = new T.PlaneGeometry(w - 0.04, d - 0.04, 66, 27).rotateX(-PI / 2),
    a = g.attributes.position,
    lift = (x, z) => 0.205 + 0.03 * fbm(x * 9 + 40, z * 9 + 40, 3) + 0.016 * cos(z * 15.7) - 0.02 * pow(abs(z) / 0.45, 6)
  for (let i = 0; i < a.count; i++) a.setY(i, lift(a.getX(i), a.getZ(i)))
  g.computeVertexNormals()
  K.add('soil', g)
  const crumb = new T.IcosahedronGeometry(1, 0)
  for (let i = 0; i < 150; i++) {
    const x = (r() - 0.5) * 2.05,
      z = (r() - 0.5) * 0.78,
      s = 0.004 + pow(r(), 3) * 0.013
    K.add('soil', crumb, x, lift(x, z) + s * 0.3, z, s, s * 0.8, s, 0xd8c8b8, { ry: r() * 6 })
  }
  for (const [row, z] of [[0, -0.27], [1, 0], [2, 0.27]])
    for (let i = 0; i < 9; i++) {
      const x = -0.94 + i * 0.235 + (r() - 0.5) * 0.05,
        q = z + (r() - 0.5) * 0.04
      if (row === 1 && abs(x) < 0.17) continue // room for a trowel laid down
      K.push(x, lift(x, q) - 0.004, q, r() * 6)
      if (row === 0) i % 2 ? flower.lavender(K, r, 0.24) : flower.daisy(K, r, 0.2, [0xf6f1e4, 0xf0c64a, 0xe9a0b0][i % 3])
      else if (row === 1 && beans) flower.bean(K, r, 0.12 + 0.07 * r())
      else flower.seedling(K, r, 0.05 + 0.035 * r())
      K.pop()
    }
  for (const s of [-1, 1]) K.box('wood', s * 0.99, 0.31, 0.27, 0.05, 0.07, 0.006, 0xe8dcc0).rod('wood', s * 0.99, 0.24, 0.27, 0.005, 0.12, 0xcbb58e)
}

// ---------- street furniture ----------
function postLamp(K, on, { height = 4.2, reach = 0.5, detail = 14 } = {}) {
  const iron = 0x23282b,
    round = new T.CylinderGeometry(1, 1, 1, detail)
  K.add('metal', round, 0, 0.32, 0, 0.085, 0.64, 0.085, iron)
  for (const [y, r, h] of [[0.02, 0.13, 0.05], [0.66, 0.1, 0.05], [0.72, 0.07, 0.05]]) K.add('metal', round, 0, y, 0, r, h, r, iron)
  K.add('metal', tube([V3(0, 0.6, 0), V3(0, 2.4, 0), V3(0, height - 0.12, 0)], [0.055, 0.045, 0.036], detail), 0, 0, 0, 1, 1, 1, iron)
  const arc = []
  for (let i = 0; i <= 8; i++) arc.push(V3(reach * (1 - cos((i / 8) * PI * 0.5)), height - 0.14 + 0.2 * sin((i / 8) * PI * 0.5), 0))
  K.add('metal', tube(arc, arc.map(() => 0.024), max(6, detail - 6)), 0, 0, 0, 1, 1, 1, iron)
  // Shade and a bowl of light.
  K.add('metal', new T.LatheGeometry([[0.03, 0.17], [0.045, 0.1], [0.12, 0.055], [0.19, 0.0], [0.2, -0.02], [0.185, -0.02], [0.02, 0.09]].map(([x, y]) => new T.Vector2(x, y)), detail + 6), reach, height - 0.1, 0, 1, 1, 1, iron)
  const bowl = new T.SphereGeometry(1, detail + 2, 8, 0, 6.3, PI / 2, PI / 2)
  on ? K.add('glow', bowl, reach, height - 0.115, 0, 0.165, 0.095, 0.165, new T.Color(3.4 * on, 2.05 * on, 0.86 * on)) : K.add('paint', bowl, reach, height - 0.115, 0, 0.165, 0.095, 0.165, 0xd9d6cc)
}
const timetable = once(() =>
  paint(256, 384, (c) => {
    const r = random(2)
    c.fillStyle = '#f2efe6'
    c.fillRect(0, 0, 256, 384)
    c.fillStyle = '#23506b'
    c.fillRect(0, 0, 256, 54)
    c.fillStyle = '#f2efe6'
    c.font = 'bold 34px sans-serif'
    c.fillText('7', 18, 40)
    c.font = '15px sans-serif'
    c.fillText('05:55 – 23:40', 60, 34)
    c.fillStyle = '#2c2f36'
    c.font = '10px sans-serif'
    for (let h = 5; h < 24; h++) {
      const y = 76 + (h - 5) * 11.6
      c.fillText(String(h).padStart(2, '0'), 14, y)
      for (let m = 0; m < 5; m++) c.fillText(String((h * 7 + m * 12) % 60).padStart(2, '0'), 44 + m * 24, y)
    }
    c.strokeStyle = '#23506b'
    c.lineWidth = 4
    c.beginPath()
    c.moveTo(190, 80)
    for (let i = 1; i < 9; i++) c.lineTo(190 + (r() - 0.5) * 50, 80 + i * 26)
    c.stroke()
    c.fillStyle = '#c2572f'
    for (let i = 0; i < 6; i++) (c.beginPath(), c.arc(190 + (i % 3) * 8 - 8, 92 + i * 36, 5, 0, 7), c.fill())
    c.fillStyle = '#8f9aa0'
    c.fillRect(14, 320, 228, 3)
    for (let i = 0; i < 4; i++) c.fillRect(14, 332 + i * 10, 150 + r() * 70, 4)
  }),
)
function busShelter(K, on) {
  const steel = 0x59636a,
    dark = 0x2b3136
  for (const x of [-1.5, 0, 1.5]) K.block('metal', x, 1.2, -0.5, 0.06, 2.4, 0.06, steel)
  for (const x of [-1.5, 1.5]) K.block('metal', x, 1.2, 0.3, 0.06, 2.4, 0.06, steel)
  for (const y of [0.32, 2.08]) K.box('metal', 0, y, -0.5, 3, 0.04, 0.035, steel).box('metal', -1.5, y, -0.1, 0.035, 0.04, 0.8, steel).box('metal', 1.5, y, -0.1, 0.035, 0.04, 0.8, steel)
  for (const x of [-0.75, 0.75]) K.box('glass', x, 1.2, -0.5, 1.42, 1.72, 0.012, 0xc4dcd8)
  for (const x of [-1.5, 1.5]) K.box('glass', x, 1.2, -0.1, 0.012, 1.72, 0.74, 0xc4dcd8)
  // A band of small dots at eye height, so the glass is never walked into.
  for (let i = 0; i < 44; i++) K.box('paint', -1.4 + i * 0.065, 1.42, -0.492, 0.02, 0.02, 0.002, 0xdfe6e4)
  const arch = new T.CylinderGeometry(3.4, 3.4, 3.3, 18, 1, true, -0.19, 0.38)
  K.add('metal', arch, 0, -0.96, -0.08, 1, 1, 1, dark, { rz: PI / 2, ry: 0, rx: PI / 2 })
  K.block('metal', 0, 2.4, -0.1, 3.3, 0.06, 1.26, dark).block('metal', 0, 2.42, 0.53, 3.34, 0.12, 0.04, 0x23506b)
  K.box('glow', 0, 2.362, -0.1, 2.7, 0.018, 0.09, new T.Color(2.1 * on, 2.2 * on, 2.15 * on))
  K.block('metal', 0, 2.375, -0.1, 2.86, 0.03, 0.15, 0x9aa3a8)
  for (let i = 0; i < 4; i++) K.block('wood', 0, 0.535, -0.3 + i * 0.092, 2.1, 0.03, 0.08, 0xb08a60)
  for (const x of [-0.85, 0.85]) K.block('metal', x, 0.27, -0.16, 0.05, 0.5, 0.05, steel).block('metal', x, 0.51, -0.16, 0.05, 0.03, 0.36, steel)
  K.block('metal', 1.05, 1.35, -0.455, 0.62, 0.92, 0.035, dark)
  K.push(-2.05, 0, 0.35).rod('metal', 0, 1.3, 0, 0.03, 2.6, steel).block('gloss', 0, 2.45, 0, 0.42, 0.42, 0.03, 0x23506b)
  K.box('paint', 0, 2.47, 0.018, 0.26, 0.17, 0.004, 0xf2efe6).box('paint', 0, 2.495, 0.021, 0.22, 0.06, 0.004, 0x23506b)
  for (const x of [-0.07, 0.07]) K.add('paint', can, x, 2.375, 0.019, 0.026, 0.006, 0.026, 0xf2efe6, { rx: PI / 2 })
  K.pop()
}

// ---------- outdoor() ----------
const shared = new Map()
const common = (sky) => (shared.has(sky) || shared.set(sky, place(sky)), shared.get(sky))
/** One thing that stands outdoors, centred on x = z = 0. ctx: { kind, sky, size, place, life, at?, things?, rest? }.
 *  Pass `at: [x, z]` so two trees in one scene differ, and the scene's `things` so pots leave a clear stand under a keepsake. */
export function outdoor(type, ctx = {}) {
  const { sky = 'day', size = [10, 9, 4] } = ctx,
    P = common(sky),
    K = kit(),
    lamps = [],
    seed = seedOf(`${ctx.life}${ctx.place}${type}`) + (ctx.at ? Math.round(ctx.at[0] * 31 + ctx.at[1] * 57) : 0),
    on = sky === 'night' ? 1 : sky === 'dusk' ? 0.8 : sky === 'dawn' ? 0.5 : 0,
    balcony = size[0] * size[1] < 25 && ctx.kind === 'yard',
    group = new T.Group()
  let foot = null
  if (type === 'tree') {
    const g = tree(P, seed)
    g.rotation.y = seed % 6.28
    g.scale.setScalar(0.94 + (abs(seed) % 7) * 0.02)
    group.add(g)
    foot = [0.25, 0.25]
  } else if (type === 'hedge') {
    if (balcony) {
      // Four floors up a hedge becomes a trough of ivy hung on the railing.
      const r = random(seed),
        w = size[0] - 0.3
      K.block('clay', 0, 0.95, 0.05, w, 0.16, 0.18, 0x9a5c42).box('soil', 0, 1.03, 0.05, w - 0.04, 0.01, 0.16, 0xffffff)
      for (let i = 0; i < 620; i++) {
        const x = (r() - 0.5) * w,
          fall = pow(r(), 2) * (0.35 + 0.5 * noise(x * 2, 1)),
          t = 0.6 + 0.5 * r()
        leafCard(K, 'ivy', V3(x, 1.07 - fall, fall > 0.06 ? (r() < 0.45 ? -0.08 : 0.17) : (r() - 0.35) * 0.2), 0.12 + 0.08 * r(), V3(r() - 0.5, 0.7, r() - 0.4).normalize(), r, [t, t, t * 0.9], 0.6)
      }
    } else growHedge(K, size[0] + 6, seed)
  } else if (type === 'pots') {
    const near = ctx.at && ctx.things?.find((t) => hypot(t.at[0] - ctx.at[0], t.at[2] - ctx.at[1]) < 0.4),
      rest = ctx.rest ?? near?.at[1] ?? (ctx.things ? 0 : { 'Your garden, evening': 0.5, 'The balcony': 0.45 }[ctx.place])
    const bare = balcony,
      white = ctx.place === 'Your garden, evening',
      pick = [['geranium'], ['lavender'], ['daisy'], ['geranium', 0xe58aa0], ['daisy', 0xf0c040], ['rose', 0xf0b0a0]],
      k = abs(seed),
      kinds = [bare ? ['stick'] : pick[k % 6], bare ? null : pick[(k + 2) % 6], bare ? null : white ? ['rose', 0xf4efe3] : pick[(k + 3) % 6]]
    pot(K, -0.5, 0, 0.165, 0.27, kinds[0], seed + 1, { plant: 0.27 })
    pot(K, 0.5, 0.05, 0.19, 0.3, kinds[2], seed + 2, { tint: 0xa85c3a, plant: white ? 0.42 : 0.3 })
    pot(K, -0.22, 0.2, 0.095, 0.15, bare ? null : ['daisy', 0xe9a0b0], seed + 3, { tint: 0xc27a52, plant: 0.13 })
    if (rest) {
      // A slatted stand keeps one clear surface for whatever is set down here.
      for (const x of [-0.17, 0.17]) for (const z of [-0.13, 0.13]) K.block('wood', x, rest / 2 - 0.015, z, 0.035, rest - 0.03, 0.035, 0xa88a66)
      for (let i = 0; i < 5; i++) K.block('wood', 0, rest - 0.012, -0.144 + i * 0.072, 0.42, 0.022, 0.062, 0xb99a72)
      K.box('wood', 0, rest * 0.35, 0.13, 0.34, 0.03, 0.02, 0xa88a66).box('wood', 0, rest * 0.35, -0.13, 0.34, 0.03, 0.02, 0xa88a66)
    } else pot(K, 0.02, -0.06, 0.15, 0.24, kinds[1] ?? ['stick'], seed + 4, { tint: 0xbb6e48, plant: 0.3 })
    foot = [0.75, 0.25]
  } else if (type === 'bed0') growBed(K, seed, true)
  else if (type === 'streetlamp') {
    postLamp(K, on)
    if (on) {
      lamps.push({ at: [0.5, 4, 0], colour: 0xffc98a, power: 34 * on, range: 18, key: true })
      const halo = new T.Sprite(glowSprite())
      halo.position.set(0.5, 4.04, 0)
      halo.scale.setScalar(1.7 * on)
      group.add(halo)
    }
    foot = [0.1, 0.1]
  } else if (type === 'shelter') {
    busShelter(K, sky === 'day' ? 0.25 : 1)
    const board = new T.Mesh(new T.PlaneGeometry(0.54, 0.82), new T.MeshStandardMaterial({ map: timetable(), roughness: 0.35, emissive: 0xffffff, emissiveMap: timetable(), emissiveIntensity: sky === 'day' ? 0 : 0.35 }))
    board.position.set(1.05, 1.35, -0.435)
    group.add(board)
    // The tube lights the lining above it along its whole length; a single lamp would only burn a round spot there.
    const lining = new T.Mesh(new T.PlaneGeometry(3.26, 1.22).rotateX(PI / 2), new T.MeshBasicMaterial({ color: new T.Color(0.42, 0.47, 0.49).multiplyScalar(sky === 'day' ? 0.5 : 1), map: shelterLining() }))
    lining.position.set(0, 2.3672, -0.1)
    group.add(lining)
    lamps.push({ at: [0, 2.32, 0.02], colour: 0xe8f2ee, power: sky === 'day' ? 1.5 : 9.5, range: 8 }) // up at the lining: lower, it burns out what is held near it
    foot = [1.1, 0.24]
  } else if (type === 'bench') {
    const teak = 0xa3876a
    for (let i = 0; i < 5; i++) K.block('wood', 0, 0.535 - (i === 4 ? 0.004 : 0), -0.17 + i * 0.094, 1.6, 0.028, 0.08, i % 2 ? teak : 0x9a7f64)
    for (let i = 0; i < 15; i++) K.block('wood', -0.67 + i * 0.0957, 0.79, -0.262 - 0.0, 0.05, 0.4, 0.018, i % 3 ? teak : 0x957a60, { rx: -0.12 })
    K.block('wood', 0, 1.0, -0.29, 1.6, 0.085, 0.036, teak, { rx: -0.12 }).block('wood', 0, 0.6, -0.236, 1.5, 0.05, 0.03, teak, { rx: -0.12 })
    for (const x of [-0.765, 0.765]) {
      K.block('wood', x, 0.28, -0.215, 0.06, 0.56, 0.06, teak).block('wood', x, 0.79, -0.262, 0.06, 0.5, 0.05, teak, { rx: -0.12 })
      K.block('wood', x, 0.38, 0.215, 0.06, 0.76, 0.06, teak).block('wood', x, 0.775, -0.01, 0.075, 0.032, 0.56, teak)
      K.block('wood', x, 0.46, 0, 0.04, 0.09, 0.4, teak).block('wood', x, 0.17, 0, 0.035, 0.05, 0.4, teak)
    }
    K.block('wood', 0, 0.475, 0.2, 1.5, 0.075, 0.03, teak).block('wood', 0, 0.475, -0.2, 1.5, 0.075, 0.03, teak)
    foot = [0.82, 0.24]
  } else if (type === 'grasspatch') {
    const r = random(seed),
      spots = []
    for (let i = 0; i < 46; i++) {
      const a = r() * 6.28,
        q = pow(r(), 0.7) * 0.42
      spots.push([cos(a) * q, 0, sin(a) * q, 1.2 + r() * 1.1 * (1 - q), r() * 6, new T.Color().setHSL(0.22 + r() * 0.05, 0.42, 0.24 + r() * 0.08)])
    }
    group.add(scatter(P, bladeOf(), spots))
    for (let i = 0; i < 3; i++) (K.push((r() - 0.5) * 0.4, 0, (r() - 0.5) * 0.4), flower.daisy(K, r, 0.11), K.pop())
  } else if (type === 'bin') {
    for (let i = 0; i < 18; i++) K.block('wood', cos((i / 18) * 6.283) * 0.215, 0.42, sin((i / 18) * 6.283) * 0.215, 0.062, 0.68, 0.02, 0x8d7052, { ry: -(i / 18) * 6.283 + PI / 2 })
    K.add('metal', new T.CylinderGeometry(0.2, 0.19, 0.7, 20, 1, true), 0, 0.42, 0, 1, 1, 1, 0x2c3230)
    for (const y of [0.1, 0.76]) K.add('metal', new T.TorusGeometry(0.225, 0.014, 6, 26), 0, y, 0, 1, 1, 1, 0x39423f, { rx: PI / 2 })
    K.add('metal', new T.LatheGeometry([[0.02, 0.1], [0.12, 0.085], [0.21, 0.03], [0.24, 0]].map(([x, y]) => new T.Vector2(x, y)), 22), 0, 0.98, 0, 1, 1, 1, 0x39423f)
    for (let i = 0; i < 3; i++) K.rod('metal', cos(i * 2.09) * 0.2, 0.88, sin(i * 2.09) * 0.2, 0.01, 0.24, 0x39423f)
    K.rod('metal', 0, 0.04, 0, 0.17, 0.08, 0x2c3230)
    foot = [0.25, 0.25]
  }
  if (K.bins.size) group.add(K.build(P))
  group.userData.time = clock
  return { group, foot, lamps }
}
const shelterLining = once(() => paint(512, 192, (c) => {
  const d = c.createImageData(512, 192), r = random(8)
  for (let i = 0; i < 512 * 192; i++) {
    const x = abs((i % 512) - 255.5) / 256, z = abs(floor(i / 512) - 95.5) / 96,
      seam = i % 128 < 1.5 ? 0.72 : 1,
      v = 255 * seam * (0.09 + 0.8 / (1 + (z * 3.1) ** 2)) * (1 - 0.72 * pow(max(0, (x - 0.74) / 0.26), 1.6)) + r()
    d.data.set([v, v, v, 255], i * 4)
  }
  c.putImageData(d, 0, 0)
}))
const glowSprite = once(
  () =>
    new T.SpriteMaterial({
      map: paint(256, 256, (c) => {
        // Written point by point and scattered by half a step, so the glow fades without rings.
        const d = c.createImageData(256, 256), r = random(5)
        for (let i = 0; i < 65536; i++) d.data.set([255, 190, 110, floor(107 * pow(max(0, 1 - hypot((i % 256) - 127.5, floor(i / 256) - 127.5) / 126), 2.6) + r())], i * 4)
        c.putImageData(d, 0, 0)
      }),
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
)

// ---------- sky ----------
const SKY = `varying vec3 vD;uniform vec3 sunDir,moonDir,uTint,uHaze;uniform vec3 uA[6],uB[6];uniform float night,cover,time,moon;uniform sampler2D uNoise;
float hash(vec3 p){p=fract(p*vec3(.1031,.11369,.13787));p+=dot(p,p.yzx+19.19);return fract((p.x+p.y)*p.z);}
vec3 pick(int i){return mix(uA[i],uB[i],night);}
float field(vec2 p,float fine){float big=texture2D(uNoise,p*.11).r;big-=.9*(1.-smoothstep(.44,.6,big));float m=texture2D(uNoise,p*.27+.4).g,s=texture2D(uNoise,p*.9).b;return big*1.1+m*.5+(texture2D(uNoise,p*.71+.2).g-.5)*.3+(s-.5)*.34*fine-.68;}
vec3 stars(vec3 d,float scale,float keep,float size){vec3 q=d*scale,c=floor(q);vec3 s=vec3(0.);for(int x=0;x<2;x++)for(int y=0;y<2;y++)for(int z=0;z<2;z++){vec3 o=c+vec3(x,y,z)-step(fract(q),vec3(.5))*1.;float h=hash(o);if(h<keep)continue;vec3 at=normalize((o+.5+.35*(vec3(hash(o+7.),hash(o+13.),hash(o+29.))-.5))/scale);float a=length(at-d);float mag=pow(fract(h*977.),7.)*2.2+.07;float k=hash(o+3.);vec3 tint=k<.2?vec3(1.,.78,.58):k<.6?vec3(1.,.96,.9):vec3(.76,.86,1.);s+=tint*mag*exp(-a*a/(size*size*(.7+mag*.6)))*(.9+.1*sin(time*2.+h*900.));}return s;}
void main(){vec3 d=normalize(vD);float h=max(d.y,0.),mu=dot(d,sunDir);
float side=.5+.5*dot(normalize(d.xz+1e-5),normalize(sunDir.xz+1e-5));side=pow(clamp(side,0.,1.),2.4);
vec3 hor=mix(pick(3),pick(2),side);
vec3 c=mix(hor,pick(1),1.-exp(-h*7.));c=mix(c,pick(0),smoothstep(.04,.72,h));
vec3 glow=uTint*pick(4);float low=1.-smoothstep(0.,.5,sunDir.y);
c+=glow*(1.-night)*(.05*pow(max(mu,0.),5.)+.22*pow(max(mu,0.),48.)*(1.+low)+.5*pow(max(mu,0.),420.));
float open=1.;
if(night>.01){vec3 pole=normalize(vec3(.62,.38,.48));float band=dot(d,pole);float haze=texture2D(uNoise,d.xz/(1.2+d.y)*.5).r,rift=texture2D(uNoise,d.xz/(1.2+d.y)*1.3+.2).a;float milk=exp(-band*band*22.)*(.45+.9*haze)*(1.-.45*rift);
 float up=smoothstep(.02,.4,d.y)*night;c+=vec3(.021,.023,.036)*milk*up*1.2;
 vec3 s=stars(d,110.,.93,.00085)*.32+stars(d,34.,.955,.00115)*1.1;c+=s*up*(.75+milk);
 float md=length(d-moonDir),R=.0165;vec3 z=(d-moonDir)/R;c+=vec3(.16,.19,.28)*(.55*exp(-md*9.)+.9*exp(-md*42.))*night*moon;
 if(md<R*1.06){vec3 n=normalize(z-moonDir*sqrt(max(0.,1.-dot(z,z))));vec3 ml=normalize(-moonDir*.55+vec3(.75,.3,.1));float lit=smoothstep(-.05,.3,dot(n,ml));vec2 w=z.xy+z.zy*.7;float sea=smoothstep(.42,.6,texture2D(uNoise,w*.13+.17).r)*.42+.2*texture2D(uNoise,w*.6).b;float e=1.-smoothstep(R*.94,R*1.04,md);c=mix(c,vec3(1.5,1.42,1.24)*(1.-sea)*lit+c*.3,e*night*moon);}}
// Clouds: a shallow marched layer, lit from the sun's side.
if(d.y>.015){float fade=smoothstep(.015,.17,d.y);vec2 drift=vec2(time*.0045,time*.0018);
 float hi=texture2D(uNoise,(d.xz/(d.y+.35))*vec2(.32,.13)+drift*.4).a*texture2D(uNoise,(d.xz/(d.y+.35))*.14+.6).r;c=mix(c,mix(pick(1),pick(4),.55),smoothstep(.2,.56,hi)*.26*fade);
 vec2 toSun=normalize(sunDir.xz+1e-4)*.09/(.25+max(sunDir.y,.05));float jit=.5*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
 float T0=1.,lum=0.;vec3 base=vec3(0.);float need=1.02-cover;
 for(int i=0;i<12;i++){float k=(float(i)+jit*.7)/12.;float y=1.+.2*k;vec2 p=d.xz/(d.y+.09)*y*.62+drift;float shape=1.-pow(abs(k*2.-.7),2.)*.32;float den=clamp((field(p,1.)*shape-need*.5)*4.6,0.,1.);
  if(den>.01){float a=1.-exp(-den*.8);float sh=clamp((field(p+toSun,.0)*shape-need*.56)*4.4,0.,1.)*.75+clamp((field(p+toSun*2.4,0.)-need*.56)*4.,0.,1.)*.5;float lit=exp(-sh*2.5)*(.35+.65*k)*1.12+.32*pow(max(mu,0.),12.)*(1.-den);base+=T0*a*mix(pick(5),pick(4),clamp(lit,0.,1.15));T0*=1.-a;if(T0<.03)break;}}
 vec3 far=mix(hor,c,.35);base=mix(far*(1.-T0),base,smoothstep(.02,.3,d.y));c=c*mix(1.,T0,fade)+base*fade;open=mix(1.,T0,fade);}
if(night<.99){float disc=smoothstep(.99988,.99993,mu);c+=uTint*vec3(14.,11.,7.5)*disc*open*(1.-smoothstep(.05,.5,night))*mix(1.,.55,low);}
c=mix(uHaze,c,smoothstep(-.012,.06,d.y));
gl_FragColor=vec4(max(c,0.),1.);
/*end*/}`
/** Sky dome. `colour` tints sun and clouds. Outputs linear HDR. Low suns are kept low, and `sunDir` reports where the disc is drawn. */
export function skyDome({ sky = 'day', sun = [7, 11, 8], colour = 0xffffff, moon = [-0.52, 0.36, -0.78] } = {}) {
  const sunDir = V3(...sun).normalize(),
    A = PALETTE[sky] ?? PALETTE.day,
    vec = (p) => p.slice(0, 6).map((c) => V3(...c)),
    low = new T.Color(),
    day = horizon(sky),
    late = horizon('night'),
    ceiling = { dawn: 0.17, dusk: 0.2 }[sky]
  if (ceiling && sunDir.y > ceiling) {
    const k = sqrt(1 - ceiling * ceiling) / hypot(sunDir.x, sunDir.z)
    sunDir.set(sunDir.x * k, ceiling, sunDir.z * k)
  }
  const tint = new T.Color(colour).lerp(new T.Color(1, 1, 1), 0.6)
  const m = new T.ShaderMaterial({
    side: T.BackSide,
    fog: false,
    depthWrite: false,
    uniforms: {
      sunDir: { value: sunDir },
      moonDir: { value: V3(...moon).normalize() },
      uHaze: { value: low },
      uTint: { value: V3(tint.r, tint.g, tint.b) },
      uA: { value: vec(A) },
      uB: { value: vec(PALETTE.night) },
      night: { value: sky === 'night' ? 1 : 0 },
      cover: { value: A[6] },
      moon: { value: 1 },
      time: clock,
      uNoise: { value: cloudNoise() },
    },
    // Always centred on the eye and always behind everything, whatever the camera's far plane.
    vertexShader: 'varying vec3 vD;void main(){vD=position;mat4 v=viewMatrix;v[3]=vec4(0.,0.,0.,1.);gl_Position=projectionMatrix*v*vec4(position,1.);gl_Position.z=gl_Position.w*.999999;}',
    fragmentShader: SKY,
  })
  const mesh = new T.Mesh(new T.SphereGeometry(400, 48, 32), m)
  mesh.frustumCulled = false
  mesh.renderOrder = 5
  mesh.userData.time = clock
  const set = ({ night = 0 } = {}) => {
    m.uniforms.night.value = clamp(night)
    m.uniforms.cover.value = lerp(A[6], PALETTE.night[6], clamp(night))
    low.copy(day).lerp(late, pow(clamp(night), 0.45))
  }
  set({ night: sky === 'night' ? 1 : 0 })
  // One hour goes over into another: `k` is how far.
  const from = { night: m.uniforms.night.value, y: sunDir.y, at: sunDir.clone() }
  const into = (other, k) => {
    const B = PALETTE[other]
    m.uniforms.uA.value.forEach((v, i) => v.set(...[0, 1, 2].map((j) => lerp(A[i][j], B[i][j], k))))
    m.uniforms.night.value = lerp(from.night, other === 'night' ? 0.94 : 0, k)
    m.uniforms.cover.value = lerp(A[6], B[6], k)
    low.copy(day).lerp(horizon(other), k)
    sunDir.copy(from.at).setY(lerp(from.y, { dusk: 0.1, night: -0.12, dawn: 0.14, day: 0.45 }[other], k)).normalize()
  }
  return { mesh, sunDir, moonDir: m.uniforms.moonDir.value, low, set, into }
}

// ---------- ground ----------
const ROAD = { near: 3.2, far: 9.8, walk: 12.4 }
/** About sixty metres of ground around a yard or road scene, fading into the fog colour before its edge. */
export function ground(kind, w = 10, d = 9, { sky = kind === 'asphalt' ? 'night' : 'day', gentle = false, front = -34, open = false, dry } = {}) { // `dry`: grass the colour of straw instead of green
  const P = kind === 'asphalt' ? roadPlace(sky) : common(sky),
    K = kit(),
    group = new T.Group(),
    r = random(seedOf(kind) + Math.round(w * 7 + d)),
    R = 34
  P.u.uFade.value.set(...(open ? [1e4, 1e5] : [22, 33]))
  sway.value = gentle ? 0.45 : 1
  const sheet = (k, x0, z0, x1, z1, y, colour, cells = 1) => {
    const g = new T.PlaneGeometry(x1 - x0, z1 - z0, cells, cells).rotateX(-PI / 2)
    K.add(k, g, (x0 + x1) / 2, y, (z0 + z1) / 2, 1, 1, 1, colour)
  }
  if (kind === 'turf') {
    sheet('lawn', -R, front, R, R, 0, dry ? new T.Color(1.75, 1.08, 0.62) : 0xffffff)
    const spots = []
    for (let i = 0; i < 7000; i++) {
      const a = r() * 6.283,
        q = i < 5600 ? sqrt(r()) * 7.2 : 7 + pow(r(), 1.4) * 11,
        x = cos(a) * q,
        z = sin(a) * q + 1,
        lush = noise(x * 0.55 + 20, z * 0.55 + 20)
      if (r() > 0.45 + lush * 0.9 || z < front) continue
      spots.push([x, -0.004, z, (0.75 + 0.7 * lush + 0.3 * r()) * (q > 7 ? 1.35 : 1), r() * 6.283, new T.Color().setHSL((dry ? 0.125 : 0.225) + 0.05 * lush + 0.02 * r(), 0.5 + 0.12 * r(), (dry ? 0.24 : 0.15) + 0.065 * r()), 0.8 + 0.6 * r()])
    }
    group.add(scatter(P, bladeOf(), spots, { cast: false }))
    // Daisies and a few fallen leaves: small things that say somebody has not mown for a week.
    const D = kit()
    for (let i = 0; i < 70; i++) {
      const a = r() * 6.283,
        q = 1 + sqrt(r()) * 7,
        x = cos(a) * q,
        z = sin(a) * q + 1
      if (noise(x * 0.4, z * 0.4, 0, 9) < 0.42) continue
      D.push(x, 0.05 + r() * 0.025, z, r() * 6, 0.5, 0.2 * (r() - 0.5), 0.2)
      for (let j = 0; j < 9; j++) blade(D, [0, 0, 0], (j / 9) * 6.283, 0.022, 0.011, 0.2, 0xf4f0e6, { rise: 0.25, segs: 1, flex: 0 })
      D.add('plant', bead, 0, 0.002, 0, 0.008, 0.005, 0.008, 0xe0a820).pop()
    }
    for (let i = 0; i < 60; i++) {
      const a = r() * 6.283,
        q = sqrt(r()) * 8
      D.push(cos(a) * q, 0.05, sin(a) * q + 1, r() * 6, 1, r() * 0.5, r() * 0.5)
      blade(D, [0, 0, 0], 0, 0.06, 0.035, 0.15, [0xb08a3c, 0x8a6a34, 0xa8803a, 0x6f7a3c][i % 4], { rise: 0.2, segs: 2, flex: 0 })
      D.pop()
    }
    group.add(D.build(P, { cast: false }))
  } else if (kind === 'stone') {
    sheet('slab', -R, -R, R, R, 0, 0xffffff)
    P.u.uWet.value = max(P.u.uWet.value, 0)
    // Tufts and moss that found the joints.
    const spots = []
    for (let i = 0; i < 520; i++) {
      const row = floor((r() - 0.5) * 34),
        x = (r() - 0.5) * 18,
        z = row * 0.6 + (r() - 0.5) * 0.03
      if (noise(x * 0.6, z * 0.6, 0, 3) < 0.55) continue
      spots.push([x, -0.01, z, 0.45 + r() * 0.5, r() * 6, new T.Color().setHSL(0.23, 0.4, 0.2 + r() * 0.08), 0.7])
    }
    group.add(scatter(P, bladeOf(), spots, { cast: false }))
  } else {
    P.u.uWet.value = 1
    const { near, far, walk } = ROAD
    sheet('slab', -R, -4.15, R, near, 0, 0xb9bcc4)
    sheet('slab', -R, far, R, walk + 0.4, 0, 0xb9bcc4)
    sheet('lawn', -R, -R, R, -4.15, -0.01, 0xffffff)
    sheet('lawn', -R, walk + 0.4, R, R, -0.01, 0xffffff)
    sheet('tarmac', -R, near + 0.14, R, far - 0.14, -0.11, 0xd6d8e2)
    for (let x = -R; x < R; x += 0.91)
      for (const [z, s] of [[near + 0.07, 1], [far - 0.07, -1]]) {
        const v = 0.88 + 0.2 * lattice(Math.round(x * 10), s, 3)
        K.block('slab', x + 0.455, -0.055, z, 0.9, 0.125, 0.15, new T.Color(v * 0.9, v * 0.9, v * 0.92))
        K.box('tarmac', x + 0.455, -0.108, z + s * 0.2, 0.9, 0.006, 0.26, 0x9a9ca6)
      }
    const mid = (near + far) / 2 + 0.2
    for (let x = -30; x < 30; x += 4) K.box('tarmac', x + 1, -0.1085, mid, 2, 0.005, 0.11, new T.Color(5.4, 5.3, 4.9))
    // The stop's own bay, painted in worn yellow.
    for (const [x, z, a, b] of [[0, near + 0.62, 13, 0.1], [0, near + 2.9, 13, 0.1], [-6.5, near + 1.76, 0.1, 2.38], [6.5, near + 1.76, 0.1, 2.38]]) K.box('tarmac', x, -0.1085, z, a, 0.005, b, new T.Color(5.2, 3.6, 0.9))
    for (const x of [-9, 8]) K.rod('metal', x, -0.107, mid - 1.6, 0.31, 0.012, 0x54585c)
    for (const x of [-4.2, 11]) {
      K.box('metal', x, -0.106, near + 0.34, 0.5, 0.012, 0.28, 0x2c3033)
      for (let i = 0; i < 7; i++) K.box('metal', x - 0.2 + i * 0.066, -0.1, near + 0.34, 0.026, 0.012, 0.26, 0x565c60)
    }
    const spots = []
    for (let i = 0; i < 1500; i++) spots.push([(r() - 0.5) * 32, -0.01, -4.2 - r() * 1.6, 0.8 + r(), r() * 6, new T.Color().setHSL(0.23, 0.36, 0.17 + r() * 0.05)])
    group.add(scatter(P, bladeOf(), spots, { cast: false }))
  }
  group.add(K.build(P, { cast: false }))
  group.userData.time = clock
  return group
}
const roadPlaces = new Map()
function roadPlace(sky) {
  if (!roadPlaces.has(sky)) {
    roadPlaces.set(sky, place(sky))
  }
  return roadPlaces.get(sky)
}

// ---------- houses ----------
const pickOf = (r, list) => list[floor(r() * list.length)]
/** What a window shows: [seed, brightness, room, how far the curtains stand open]. */
const room = (r, lit = 0.6, someone = 0.1) => {
  const on = r() < lit,
    man = on && r() < someone
  return [r() * 97, on ? 1 + r() * 0.75 : 0, floor(r() * 4) + (man ? 10 : 0), on ? (man ? 0.9 : r() < 0.2 ? 0.02 : 0.45 + r() * 0.5) : r() < 0.3 ? 0.1 : 0.4 + r() * 0.5]
}
function casement(K, x, y, z, w, h, what, { frame = 0xf0ece2, bars = 1, top = 0.68, sill = 0xd8d2c6, lintel, fine = true } = {}) {
  const t = 0.055
  if (fine === null) return void K.pane(x, y, z + 0.014, w, h, what).box('paint', x, y - h / 2 - 0.03, z + 0.03, w + 0.1, 0.06, 0.08, frame).box('paint', x, y, z + 0.02, 0.05, h, 0.03, frame)
  K.pane(x, y, z + 0.014, w - 0.04, h - 0.04, what)
  for (const s of [-1, 1]) {
    K.box('paint', x + s * (w / 2 - t / 2), y, z + 0.03, t, h, 0.07, frame)
    K.box('paint', x, y + s * (h / 2 - t / 2), z + 0.03, w - t, t, 0.07, frame)
  }
  for (let i = 1; i <= bars; i++) K.box('paint', x - w / 2 + (i * w) / (bars + 1), y, z + 0.03, 0.045, h, 0.055, frame)
  if (top) K.box('paint', x, y - h / 2 + h * top, z + 0.03, w, 0.04, 0.05, frame)
  if (sill) K.box('render', x, y - h / 2 - 0.045, z + 0.05, w + 0.16, 0.075, 0.17, sill)
  if (lintel && fine) K.box(lintel === 'brick' ? 'brick' : 'render', x, y + h / 2 + 0.1, z + 0.012, w + 0.26, 0.2, 0.035, lintel === 'brick' ? 0xd89a84 : 0xe4ded0)
}
function gable(K, w, d, h, { tint = 0xffffff, wall = 'brick', colour = 0xffffff, pitch = 0.78, over = 0.2, eave = 0.42, trim = 0xe9e4d8, hip = false, ends = [1, 1] } = {}) {
  const hw = w / 2,
    hd = d / 2,
    yr = h + hd * pitch,
    ze = hd + eave,
    ye = h - eave * pitch,
    xe = hw + (hip ? eave : over),
    xr = hip ? max(0.2, hw - hd * 0.9) : xe
  for (const s of [1, -1]) {
    const pts = [[-xe * s, ye, ze * s], [xe * s, ye, ze * s], [xr * s, yr, 0], [-xr * s, yr, 0]]
    K.face('roof', pts, tint, { box: false, dim: [0.94, 0.94, 1.04, 1.04] })
    K.face('paint', [...pts].reverse(), 0x4a4238, { dim: [0.6, 0.6, 0.6, 0.6] })
    K.box('paint', 0, ye - 0.02, s * (ze + 0.01), xe * 2, 0.15, 0.035, trim).box('metal', 0, ye + 0.02, s * (ze + 0.075), xe * 2, 0.085, 0.1, 0x4a4d50)
    if (hip) K.face('roof', [[xe * s, ye, ze * s], [xe * s, ye, -ze * s], [xr * s, yr, 0]], tint, { box: false, dim: [0.94, 0.94, 1.04] }).box('paint', s * (xe + 0.01), ye - 0.02, 0, 0.035, 0.15, ze * 2, trim)
    else {
      if (ends[s > 0 ? 1 : 0]) K.face(wall, [[hw * s, h, hd * s], [hw * s, h, -hd * s], [hw * s, yr, 0]], colour)
      const l = hypot(ze, yr - ye)
      if (ends[s > 0 ? 1 : 0]) for (const e of [1, -1]) K.box('paint', s * (xe - 0.02), (ye + yr) / 2 - 0.05, (e * ze) / 2, 0.045, 0.17, l, trim, { rx: e * Math.atan2(yr - ye, ze) })
    }
  }
  K.add('roof', new T.CylinderGeometry(0.11, 0.11, xr * 2, 6, 1), 0, yr + 0.01, 0, 1, 1, 1, tint, { rz: PI / 2, shade: () => 0.8, uv: [1, 0.5] })
  return yr
}
function frontDoor(K, r, x, z, { colour = 0x2f5a52, lit = true, canopy = true, steps = 1, frame = 0xf0ece2 } = {}) {
  K.block('paint', x, 0.3 + 1.03, z + 0.02, 0.92, 2.06, 0.05, colour)
  for (const [px, py, a, b] of [[-0.2, 0.55, 0.28, 0.62], [0.2, 0.55, 0.28, 0.62], [-0.2, 1.4, 0.28, 0.75], [0.2, 1.4, 0.28, 0.75]]) K.box('paint', x + px, 0.3 + py, z + 0.047, a, b, 0.012, new T.Color(colour).multiplyScalar(0.72))
  for (const s of [-1, 1]) K.box('paint', x + s * 0.51, 1.5, z + 0.035, 0.1, 2.45, 0.1, frame)
  K.box('paint', x, 2.4, z + 0.035, 0.92, 0.07, 0.1, frame).box('paint', x, 2.74, z + 0.035, 1.12, 0.08, 0.1, frame)
  K.pane(x, 2.57, z + 0.03, 0.9, 0.27, [r() * 9, lit ? 1.1 : 0, 0, 1])
  K.add('metal', orb, x + 0.34, 1.3, z + 0.075, 0.03, 0.03, 0.03, 0xc9a24a).box('metal', x, 1.52, z + 0.05, 0.22, 0.04, 0.01, 0xc9a24a)
  for (let i = 0; i < steps + 1; i++) K.block('slab', x, 0.15 - i * 0.14 + 0.07, z + 0.3 + i * 0.28, 1.3 + i * 0.2, 0.16, 0.6, 0xe6e2d8)
  if (canopy) {
    K.block('paint', x, 2.92, z + 0.36, 1.55, 0.07, 0.76, 0x4b4f52)
    for (const s of [-1, 1]) K.box('paint', x + s * 0.62, 2.75, z + 0.2, 0.05, 0.05, 0.5, frame, { rx: -0.7 })
  }
  if (lit) K.add('glow', orb, x + 0.72, 2.3, z + 0.12, 0.05, 0.075, 0.05, new T.Color(3, 1.75, 0.7)).block('metal', x + 0.72, 2.4, z + 0.1, 0.09, 0.03, 0.12, 0x23282b)
}
const WALL = [['brick', 0xffffff], ['brick', 0xe8c9b4], ['brick', 0xc9a99c], ['render', 0xe6dac2], ['render', 0xd8cdb8], ['render', 0xcdb9a0], ['render', 0xc4ccc6], ['render', 0xdcb99c], ['brick', 0xf4d9b8]]
const TILE = [0xa8583c, 0x8d5542, 0x6a5a56, 0x5d6068, 0x9a6a4c, 0x75473a]
const DOOR = [0x2f5a52, 0x7a2f2c, 0x274a6a, 0xb08a34, 0x3d3f45, 0x5b7a5a, 0x8a5a3a]
/** A dwelling with its front toward +z. Returns the tops of its chimneys. */
function house(K, r, o = {}) {
  const { w = 8, d = 7.6, floors = 2, roof = 'side', lit = 0.62, bay = false, rear = false, ends = [1, 1], fine = true, someone = 0.1, chimney = true, sides = true, shade = true, near = true, doorAt } = o,
    [wall, colour] = o.wall ?? pickOf(r, WALL),
    tile = o.tile ?? pickOf(r, TILE),
    frame = r() < 0.75 ? 0xf0ece2 : r() < 0.5 ? 0x4c5a52 : 0x8a6a4c,
    h = floors * 2.72 + 0.35,
    hw = w / 2,
    hd = d / 2,
    dim = [0.74, 0.74, 1, 1],
    lintel = wall === 'brick' ? (r() < 0.5 ? 'brick' : 'stone') : null
  if (shade) K.shadow(0, 0, w + 2.6, d + 2.6, 1, 0.02)
  K.face(wall, [[-hw, 0, hd], [hw, 0, hd], [hw, h, hd], [-hw, h, hd]], colour, { dim }).face(wall, [[hw, 0, -hd], [-hw, 0, -hd], [-hw, h, -hd], [hw, h, -hd]], colour, { dim })
  if (ends[0]) K.face(wall, [[-hw, 0, -hd], [-hw, 0, hd], [-hw, h, hd], [-hw, h, -hd]], colour, { dim })
  if (ends[1]) K.face(wall, [[hw, 0, hd], [hw, 0, -hd], [hw, h, -hd], [hw, h, hd]], colour, { dim })
  K.box('render', 0, 0.14, 0, w + (ends[0] || ends[1] ? 0.06 : 0), 0.3, d + 0.07, 0x9a948a)
  if (fine && floors > 1 && r() < 0.6) K.box(wall === 'brick' ? 'brick' : 'render', 0, 3.02, hd + 0.005, w, 0.12, 0.05, wall === 'brick' ? 0xe0a890 : 0xf0e8d8)
  if (roof === 'front') {
    K.push(0, 0, 0, PI / 2)
    gable(K, d, w, h, { tint: tile, wall, colour, pitch: 0.82 })
    K.pop()
  } else gable(K, w, d, h, { tint: tile, wall, colour, hip: roof === 'hip', ends, over: ends[0] && ends[1] ? 0.2 : 0.005 })
  // Openings.
  const n = max(2, floor((w - 0.6) / 2.5)),
    step = w / n,
    at = doorAt ?? floor(r() * n),
    fw = min(1.5, step - 0.9)
  for (let f = 0; f < floors; f++)
    for (let i = 0; i < n; i++) {
      const x = -hw + step * (i + 0.5),
        y = 0.35 + 1.45 + f * 2.72
      if (f === 0 && i === at && !rear) {
        frontDoor(K, r, x, hd, { colour: pickOf(r, DOOR), lit: lit > 0.1 && r() < 0.8, canopy: r() < 0.6 })
        continue
      }
      if (f === 0 && bay && i === (at + 1) % n) {
        for (const [bx, bz, a] of [[0, 0.62, 0], [-0.98, 0.31, -PI / 3.2], [0.98, 0.31, PI / 3.2]]) {
          K.push(x + bx, 0, hd + bz, a)
          const b = a ? 0.7 : 1.35
          K.box(wall, 0, 0.5, -0.05, b + 0.06, 1, 0.12, colour).box(wall, 0, 2.62, -0.05, b + 0.06, 0.26, 0.12, colour)
          casement(K, 0, 1.75, 0, b, 1.48, a ? room(r, lit, 0) : room(r, lit, someone), { frame, bars: a ? 0 : 1, sill: 0xe0dacd })
          K.pop()
        }
        K.face('roof', [[x - 1.42, 2.72, hd + 0.05], [x - 0.8, 2.72, hd + 0.8], [x - 0.55, 3.2, hd + 0.02]], tile, { box: false }).face('roof', [[x - 0.8, 2.72, hd + 0.8], [x + 0.8, 2.72, hd + 0.8], [x + 0.55, 3.2, hd + 0.02], [x - 0.55, 3.2, hd + 0.02]], tile, { box: false }).face('roof', [[x + 0.8, 2.72, hd + 0.8], [x + 1.42, 2.72, hd + 0.05], [x + 0.55, 3.2, hd + 0.02]], tile, { box: false })
        continue
      }
      if (rear && f === 0 && i === at) {
        // The kitchen door, half glazed.
        K.block('paint', x, 0.95, hd + 0.02, 0.9, 1.3, 0.05, pickOf(r, DOOR)).pane(x, 1.98, hd + 0.03, 0.8, 0.72, [r() * 50, lit > 0.1 ? 1.1 : 0, 2, 0.9])
        for (const s of [-1, 1]) K.box('paint', x + s * 0.48, 1.35, hd + 0.03, 0.08, 2.2, 0.08, frame)
        K.box('paint', x, 2.4, hd + 0.03, 1.04, 0.08, 0.08, frame).block('slab', x, 0.12, hd + 0.4, 1.3, 0.22, 0.8, 0xe6e2d8)
        continue
      }
      casement(K, x, y, hd, f ? min(1.25, fw) : fw, f ? 1.3 : 1.42, room(r, lit * (f ? 0.75 : 1), someone), { frame, bars: f && r() < 0.4 ? 0 : 1, lintel, fine: near ? fine : null })
    }
  for (let f = 0; f < floors; f++)
    for (let i = 0; i < n; i++)
      if (r() < 0.8) {
        K.push(0, 0, 0, PI)
        casement(K, -hw + step * (i + 0.5), 1.8 + f * 2.72, hd, 1.15, 1.25, room(r, lit * 0.7, 0), { frame, bars: 1, fine: near ? false : null })
        K.pop()
      }
  if (sides)
    for (const s of [0, 1])
      if (ends[s]) {
        K.push(0, 0, 0, s ? PI / 2 : -PI / 2)
        for (let f = 0; f < floors; f++) if (r() < 0.7) casement(K, (r() - 0.5) * (d - 3), 1.85 + f * 2.72, hw, 0.9, 1.15, room(r, lit * 0.6, 0), { frame, bars: 0, fine: false })
        if (roof !== 'hip' && roof !== 'front' && r() < 0.5) casement(K, 0, h + 0.9, hw, 0.7, 0.8, room(r, lit * 0.4, 0), { frame, bars: 1, top: 0, fine: false })
        K.pop()
      }
  if (roof === 'front') casement(K, 0, h + 1.0, hd, 0.9, 1, room(r, lit * 0.5, 0), { frame, bars: 1, top: 0, lintel, fine })
  for (const s of [-1, 1]) if (ends[(s + 1) / 2]) K.rod('metal', s * (hw - 0.14), h / 2, hd + 0.07, 0.038, h - 0.3, 0x43474a)
  const smoke = []
  if (chimney) {
    const along = roof === 'front',
      s = r() < 0.5 ? -1 : 1,
      x = along ? s * hw * 0.35 : s * (hw - 0.55),
      z = along ? -hd * 0.4 : 0,
      peak = roof === 'front' ? h + (hw - abs(x)) * 0.82 : roof === 'hip' ? h + hd * 0.62 : h + hd * 0.78,
      y = peak + 0.95
    K.box('brick', x, (h + y) / 2, z, 0.85, y - h, 0.6, 0xd8b0a0).box('render', x, y + 0.03, z, 1, 0.1, 0.74, 0xb5aa9a)
    for (const e of [-0.2, 0.2]) K.add('clay', new T.CylinderGeometry(0.1, 0.13, 0.42, 10), x + e, y + 0.27, z, 1, 1, 1, 0xa86a4c)
    smoke.push(K.at(x + 0.2, y + 0.5, z))
  }
  return smoke
}
/** Block of flats seen from its garden side (+z), with balconies people use. */
function flats(K, r, { w = 26, d = 11, floors = 5, lit = 0.3, wall = ['brick', 0xe9c8ae], fine = true } = {}) {
  const fh = 2.9,
    h = floors * fh + 0.9,
    hw = w / 2,
    hd = d / 2,
    n = floor(w / 3.4),
    step = w / n,
    dim = [0.78, 0.78, 1, 1],
    [k, c] = wall
  K.face(k, [[-hw, 0, hd], [hw, 0, hd], [hw, h, hd], [-hw, h, hd]], c, { dim }).face(k, [[hw, 0, -hd], [-hw, 0, -hd], [-hw, h, -hd], [hw, h, -hd]], c, { dim }).face(k, [[-hw, 0, -hd], [-hw, 0, hd], [-hw, h, hd], [-hw, h, -hd]], c, { dim }).face(k, [[hw, 0, hd], [hw, 0, -hd], [hw, h, -hd], [hw, h, hd]], c, { dim })
  K.box('render', 0, 0.3, 0, w + 0.1, 0.6, d + 0.1, 0x9b958a).box('render', 0, h + 0.05, 0, w + 0.3, 0.16, d + 0.3, 0xd0c8b8).face('tarmac', [[-hw, h - 0.3, hd], [hw, h - 0.3, hd], [hw, h - 0.3, -hd], [-hw, h - 0.3, -hd]], 0x8a8a8a)
  for (let f = 1; f < floors; f++) K.box('render', 0, 0.6 + f * fh - 0.12, hd + 0.01, w, 0.16, 0.05, 0xd6cdbc)
  for (let i = 0; i < n; i++) {
    const x = -hw + step * (i + 0.5),
      open = i % 2 === 0
    for (let f = 0; f < floors; f++) {
      const y = 0.6 + f * fh
      if (open && f) {
        const bw = step - 0.5,
          bz = hd + 0.62
        casement(K, x - 0.45, y + 1.1, hd, 1.5, 2.15, room(r, lit, 0.06), { bars: 1, top: 0, sill: 0 })
        casement(K, x + 0.85, y + 1.45, hd, 0.8, 1.35, room(r, lit, 0), { bars: 0 })
        K.block('render', x, y - 0.09, bz, bw, 0.17, 1.24, 0xcfc7b7).box('metal', x, y + 1.02, hd + 1.2, bw, 0.05, 0.05, 0x4b5052).box('metal', x, y + 0.1, hd + 1.2, bw, 0.03, 0.03, 0x4b5052)
        for (const s of [-1, 1]) K.box('metal', x + s * (bw / 2 - 0.02), y + 1.02, bz, 0.04, 0.05, 1.2, 0x4b5052)
        const solid = (i + f) % 3 === 0
        if (solid) K.box('paint', x, y + 0.56, hd + 1.19, bw - 0.06, 0.84, 0.025, [0x8fa79a, 0xc79a6a, 0x9aa9b8][i % 3])
        else {
          const m = fine ? floor(bw / 0.14) : floor(bw / 0.3)
          for (let j = 0; j <= m; j++) K.box('metal', x - bw / 2 + (j * bw) / m, y + 0.55, hd + 1.2, 0.018, 0.94, 0.018, 0x4b5052)
          for (const s of [-1, 1]) for (let j = 0; j < 6; j++) K.box('metal', x + s * (bw / 2 - 0.02), y + 0.55, hd + 0.1 + j * 0.2, 0.018, 0.94, 0.018, 0x4b5052)
        }
        const what = r()
        if (what < 0.35) {
          for (let j = 0; j < 4; j++) hang(K, r, x - bw / 2 + 0.35 + j * 0.58, y + 1.55, hd + 1.0, 0.45)
          K.box('metal', x, y + 1.56, hd + 1.0, bw, 0.01, 0.01, 0xd8d8d8)
        } else if (what < 0.75) {
          K.block('clay', x - 0.3, y + 0.94, hd + 1.3, bw * 0.55, 0.17, 0.18, 0xa86a4c)
          for (let j = 0; j < 40; j++) {
            const t = 0.6 + 0.6 * r()
            leafCard(K, 'ivy', V3(x - 0.3 + (r() - 0.5) * bw * 0.55, y + 1.06 + r() * 0.14 - (j % 3 ? 0 : 0.25), hd + 1.3 + (r() - 0.3) * 0.16), 0.2, V3(0, 0.6, 0.8), r, j % 7 ? [t, t, t] : [t, t, t], 0.5)
          }
        }
        if (r() < 0.4) K.block('wood', x + bw * 0.28, y + 0.3, hd + 0.7, 0.42, 0.05, 0.4, 0xb99a72).block('wood', x + bw * 0.28, y + 0.6, hd + 0.52, 0.42, 0.5, 0.04, 0xb99a72)
      } else if (i === (n >> 1) + ((n >> 1) % 2 ? 0 : 1) && !f) {
        K.block('paint', x, y + 0.85, hd + 0.03, 1.1, 2.1, 0.06, 0x3f5a62).pane(x, y + 1.2, hd + 0.07, 0.7, 1.1, [3, 0.9, 3, 1]).block('render', x, y + 2.15, hd + 0.6, 2.2, 0.12, 1.3, 0xc9c1b1).block('slab', x, 0.15, hd + 0.7, 2.2, 0.3, 1.4, 0xe0dccf)
      } else casement(K, x, y + 1.45, hd, step > 3 ? 1.7 : 1.3, 1.4, room(r, lit, 0.05), { bars: 1 })
    }
    if (i) K.rod('metal', x - step / 2, h / 2, hd + 0.07, 0.045, h - 0.4, 0x5a5f61)
  }
  K.push(0, 0, 0, PI)
  for (let i = 0; i < n; i++) for (let f = 0; f < floors; f++) casement(K, -hw + step * (i + 0.5), 0.6 + f * fh + 1.45, hd, 1.4, 1.35, room(r, lit, 0), { fine: false })
  K.pop()
  for (const s of [-1, 1]) {
    K.push(0, 0, 0, (s * PI) / 2)
    for (let f = 0; f < floors; f++) for (const x of [-d * 0.22, d * 0.22]) casement(K, x, 0.6 + f * fh + 1.45, hw, 1.1, 1.3, room(r, lit, 0), { fine: false, bars: 0 })
    K.pop()
  }
  K.box('brick', hw * 0.3, h + 0.9, 0, 2.6, 2, 2.6, 0xd8b8a4).box('render', hw * 0.3, h + 1.95, 0, 2.9, 0.12, 2.9, 0xb8b0a0)
  for (let i = 0; i < 3; i++) {
    const x = -hw * 0.7 + i * 2.4
    K.rod('metal', x, h + 1, -1, 0.02, 2, 0x7a8084)
    for (let j = 0; j < 4; j++) K.box('metal', x, h + 1.3 + j * 0.2, -1, 0.9 - j * 0.14, 0.015, 0.015, 0x7a8084)
  }
}
// ---------- the house a last room belongs to ----------
/** Where the room stands in its house. `home` comes from the scene: { of, up: storeys beneath, over: storeys above, roof }. */
function planOf({ size: [w, d, h = 2.7], home = {}, entry, door }) {
  const { of = 'house', up = 0 } = home,
    way = entry ?? door,
    a = w / 2 + 0.3,
    // The passage beyond the room's own door lies inside the house as well.
    passage = 2.75,
    east = way && way[0] > w / 2 - 0.6,
    west = way && way[0] < -w / 2 + 0.6,
    fh = 2.8,
    open = of === 'garden' || of === 'street',
    plan = { of, below: up, over: home.over ?? 0, roof: home.roof ?? 'side', fh, high: h + 0.2, up: open ? 0 : 0.35 + up * fh, open, back: -d / 2 - 0.16, front: d / 2 + 0.3 + (of === 'ward' ? 3.4 : 2.7), left: -a - (west ? passage : 0.6), right: a + (east ? passage : west ? 0.6 : 1.9) }
  if (of === 'attic') (plan.left = -4.9), (plan.right = 4.9), (plan.roof = 'front'), (plan.high = 0.95)
  if (of === 'flats') (plan.left = min(plan.left, -a - 3.4)), (plan.right = max(plan.right, a + 5.2)), (plan.roof = 'hip')
  if (of === 'ward') (plan.left = -a - 3), (plan.right = a + passage + 3), (plan.roof = 'flat')
  return plan
}
/** The house itself. `K` takes what stays solid, everything beneath the room; `V` the storeys that are seen only from outside. Ground at 0. */
function* dwelling(K, V, r, plan, { size: [rw, rd], props = [], passing }, gate) {
  const { of, below, over, up, fh, high, left, right, back, front, roof } = plan,
    w = right - left,
    d = front - back,
    x0 = (left + right) / 2,
    z0 = (back + front) / 2,
    hw = w / 2,
    hd = d / 2,
    block = of === 'flats',
    ward = of === 'ward',
    [wall, colour] = ward ? ['render', 0xd2ccba] : pickOf(r, block ? WALL.slice(0, 3) : WALL),
    tile = pickOf(r, TILE),
    door = pickOf(r, DOOR),
    frame = 0xf0ece2,
    top = up + high + over * 2.72,
    dim = [0.74, 0.74, 1, 1],
    ring = (J, lo, hi, shade) => {
      for (const [a, b] of [[[-hw, hd], [hw, hd]], [[hw, hd], [hw, -hd]], [[hw, -hd], [-hw, -hd]], [[-hw, -hd], [-hw, hd]]]) J.face(wall, [[a[0], lo, a[1]], [b[0], lo, b[1]], [b[0], hi, b[1]], [a[0], hi, a[1]]], colour, shade ? { dim } : {})
    },
    turn = (J, ry, draw) => (J.push(0, 0, 0, ry), draw(), J.pop())
  for (const J of [K, V]) J.push(x0, 0, z0)
  K.shadow(0, 0, w + 2.6, d + 2.6, 1, 0.02)
  // Beneath: whole storeys, lit and lived in. Around the room: its own floor, carried on to the outer walls.
  if (below) ring(K, 0, up - 0.1, true)
  K.box('render', 0, 0.12, 0, w + 0.07, below ? 0.3 : 0.34, d + 0.07, 0x9a948a)
  if (below) K.box('render', 0, up - 0.13, 0, w + 0.1, 0.13, d + 0.1, wall === 'brick' ? 0xcbbfae : 0xe6decd)
  K.face('wood', [[-hw, up - 0.055, hd], [hw, up - 0.055, hd], [hw, up - 0.055, -hd], [-hw, up - 0.055, -hd]], 0x55422f)
  yield 'home 1'
  ring(V, up, top)
  const cols = (l, wide = 2.6) => {
    const n = max(1, floor((l - 0.5) / wide))
    return Array.from({ length: n }, (_, i) => -l / 2 + (l / n) * (i + 0.5))
  }
  const lamplit = [5, passing?.dim ? 0 : 1.1, 1, 1], // the room's own window, dark if its lamp has gone out
    own = props.filter((p) => p[0] === 'window').map((p) => p[1] - x0),
    beside = (x, near) => abs(x + x0) > rw / 2 + near
  const entrance = cols(w).reduce((a, b) => (abs(b + x0 - gate) < abs(a + x0 - gate) ? b : a))
  for (let f = 0; f <= below + over; f++) {
    const J = f < below ? K : V,
      mine = f === below,
      y = f <= below ? 0.35 + f * fh : up + high + (f - below - 1) * 2.72,
      lit = 0.92,
      who = of === 'house' && f < below ? 0.7 : 0.12,
      pane = (x, z, a, b, o = {}) => casement(J, x, y + (o.y ?? 1.5), z, a, b, room(r, lit, who), { frame, bars: 1, fine: false, ...o })
    if (mine && of === 'attic') {
      // Under the roof: the room's own window in one gable end, a smaller one in the other.
      turn(J, PI, () => own.forEach((x) => casement(J, -x, up + 1.52, hd, 1.5, 1.24, lamplit, { frame, bars: 1, fine: false })))
      pane(0, hd, 1.1, 1.15, { y: 1.75 })
      continue
    }
    // To the street.
    for (const x of cols(w)) {
      if (!f && x === entrance) {
        frontDoor(J, r, x, hd, { colour: door, lit: true, canopy: block || ward || r() < 0.6, frame })
        if (block) K.block('render', x, 3, hd + 0.62, 2.3, 0.12, 1.3, 0x8d877c)
        continue
      }
      pane(x, hd, ward ? 1.6 : 1.3, 1.4)
    }
    yield 'home front'
    // To the garden: this room's window stands exactly where the room has it.
    turn(J, PI, () => {
      if (mine) own.forEach((x) => casement(J, -x, up + 1.52, hd, 1.5, 1.24, lamplit, { frame, bars: 1, fine: false }))
      for (const x of mine ? cols(w).filter((x) => beside(x, 0.8) && own.every((q) => abs(q - x) > 1.7)) : cols(w)) pane(-x, hd, ward ? 1.6 : 1.2, 1.3)
    })
    yield 'home back'
    // Ends: nothing where the room itself has a bare wall.
    for (const s of [-1, 1]) if (!(ward && s < 0)) turn(J, (s * PI) / 2, () => (block && !mine ? [-d * 0.24, d * 0.24] : [-d * 0.3 + 0.05]).forEach((q) => (mine || f < below || over) && pane(s * (s > 0 ? q : -q), hw, 0.95, 1.2, { bars: 0 })))
    // A band marks each storey: a line around the house, never a sheet across it.
    if (f && !mine) for (const s of [-1, 1]) J.box('render', 0, y - 0.1, s * (hd + 0.01), w + 0.05, 0.1, 0.05, 0xd6cbb8).box('render', s * (hw + 0.01), y - 0.1, 0, 0.05, 0.1, d + 0.05, 0xd6cbb8)
    yield 'home storey'
  }
  // Corners, eaves, roof.
  for (const x of [-1, 1]) for (const z of [-1, 1]) V.box('paint', x * (hw - 0.02), (up + top) / 2, z * (hd - 0.02), 0.075, top - up, 0.075, 0xcfc6b6)
  if (below) for (const s of [-1, 1]) K.rod('metal', s * (hw - 0.14), up / 2, hd + 0.07, 0.038, up - 0.3, 0x43474a)
  if (roof === 'flat') {
    V.face('roof', [[-hw, top, hd], [hw, top, hd], [hw, top, -hd], [-hw, top, -hd]], 0x3c4046)
    for (const s of [-1, 1]) V.box('paint', 0, top + 0.12, s * (hd + 0.06), w + 0.3, 0.26, 0.09, 0xd8d2c4).box('paint', s * (hw + 0.1), top + 0.12, 0, 0.09, 0.26, d + 0.2, 0xd8d2c4)
  } else if (roof === 'front') turn(V, PI / 2, () => gable(V, d, w, top, { tint: tile, wall, colour, pitch: of === 'attic' ? 1 : 0.82 }))
  else gable(V, w, d, top, { tint: tile, wall, colour, hip: roof === 'hip', pitch: block ? 0.6 : 0.78 })
  if (roof === 'hip') {
    // The four hips and the ridge, so that the roof keeps its line against the sky.
    const p = block ? 0.6 : 0.78,
      e = 0.42,
      xr = max(0.2, hw - hd * 0.9)
    for (const a of [-1, 1]) for (const b of [-1, 1]) wire(V, 'clay', [[a * (hw + e), top - e * p + 0.03, b * (hd + e)], [a * xr, top + hd * p + 0.03, 0]], 0.06, 0x9c8478, 6)
  }
  if (!ward) {
    // A chimney at the end farther from the room.
    const s = right + left > 0 ? 1 : -1,
      x = roof === 'front' ? s * hw * 0.55 : s * (roof === 'hip' ? hw * 0.45 : hw - 0.55),
      peak = roof === 'front' ? top + (hw - abs(x)) * (of === 'attic' ? 1 : 0.82) : top + hd * (block ? 0.6 : 0.78)
    V.box('brick', x, (top + peak) / 2 + 0.45, roof === 'front' ? hd * 0.5 : 0, 0.8, peak - top + 0.9, 0.6, 0xd8b0a0).box('paint', x, peak + 0.93, roof === 'front' ? hd * 0.5 : 0, 0.95, 0.09, 0.72, 0xb5aa9a)
    for (const a of [-1, 1]) for (const b of [-1, 1]) V.box('paint', x + a * 0.38, (top + peak) / 2 + 0.45, (roof === 'front' ? hd * 0.5 : 0) + b * 0.28, 0.05, peak - top + 0.9, 0.05, 0x9c7c6c)
    for (const e of [-0.2, 0.2]) V.add('clay', new T.CylinderGeometry(0.1, 0.13, 0.42, 10), x + e, peak + 1.17, roof === 'front' ? hd * 0.5 : 0, 1, 1, 1, 0xa86a4c)
  }
  yield 'home roof'
  if (block)
    // Balconies over the garden, one above another; the topmost is this home's own.
    for (let f = 1; f <= below; f++) {
      const y = 0.35 + f * fh,
        x = own[0] ?? 0,
        z = -hd - 0.68,
        bw = 3.4,
        iron = 0x4b5052
      K.box('render', x, y - 0.12, z, bw, 0.16, 1.36, 0x8a7f72).box('metal', x, y + 1.0, -hd - 1.33, bw, 0.05, 0.05, iron).box('metal', x, y + 0.1, -hd - 1.33, bw, 0.03, 0.03, iron)
      for (let j = 0; j <= 24; j++) K.box('metal', x - bw / 2 + (j * bw) / 24, y + 0.54, -hd - 1.33, 0.018, 0.92, 0.018, iron)
      for (const s of [-1, 1]) {
        K.box('metal', x + s * (bw / 2 - 0.02), y + 1.0, z, 0.04, 0.05, 1.3, iron)
        for (let j = 0; j < 9; j++) K.box('metal', x + s * (bw / 2 - 0.02), y + 0.54, -hd - 0.1 - j * 0.14, 0.018, 0.92, 0.018, iron)
      }
      K.box('clay', x + 0.7, y + 0.08, -hd - 1.1, 1.3, 0.2, 0.22, 0xa86a4c)
      for (let j = 0; j < 26; j++) leafCard(K, 'ivy', V3(x + 0.7 + (r() - 0.5) * 1.25, y + 0.26 + r() * 0.16, -hd - 1.1 + (r() - 0.5) * 0.2), 0.19, V3(0, 0.6, -0.8), r, [0.8, 0.9, 0.7], 0.4)
      yield 'home balcony'
    }
  for (const J of [K, V]) J.pop()
}
/** A plain, well-kept hospital wing. */
function wing(K, r, { w = 34, d = 12, floors = 3, lit = 0.4, door = 0, steam = [] } = {}) {
  const fh = 3.4,
    h = floors * fh + 0.7,
    hw = w / 2,
    hd = d / 2,
    dim = [0.82, 0.82, 1, 1],
    n = floor(w / 2.8),
    step = w / n
  K.face('brick', [[-hw, 0, hd], [hw, 0, hd], [hw, fh, hd], [-hw, fh, hd]], 0xe0bfa8, { dim }).face('render', [[-hw, fh, hd], [hw, fh, hd], [hw, h, hd], [-hw, h, hd]], 0xd2ccba)
  K.face('render', [[-hw, 0, -hd], [-hw, 0, hd], [-hw, h, hd], [-hw, h, -hd]], 0xccc5b3, { dim }).face('render', [[hw, 0, hd], [hw, 0, -hd], [hw, h, -hd], [hw, h, hd]], 0xccc5b3, { dim }).face('render', [[hw, 0, -hd], [-hw, 0, -hd], [-hw, h, -hd], [hw, h, -hd]], 0xccc5b3)
  K.box('render', 0, fh, hd + 0.03, w + 0.1, 0.22, 0.12, 0xcfc8b8).box('render', 0, h, 0, w + 0.4, 0.22, d + 0.4, 0xc9c3b4).box('render', 0, 0.2, 0, w + 0.08, 0.4, d + 0.08, 0x9a958b)
  for (let i = 0; i < n; i++)
    for (let f = 0; f < floors; f++) {
      const x = -hw + step * (i + 0.5)
      if (!f && abs(x - door) < step * 0.6) continue
      casement(K, x, f * fh + 1.95, hd, step - 0.75, 1.65, room(r, lit, f ? 0.04 : 0), { bars: 1, top: 0.72, frame: 0xeceff0 })
      if (f && i % 4 === 1) K.box('metal', x, f * fh + 0.86, hd + 0.06, 0.7, 0.24, 0.08, 0xb9bfc2)
    }
  // The laundry door, with a canopy, a lamp and a ramp for the trolleys.
  K.block('paint', door - 0.52, 1.35, hd + 0.04, 1, 2.2, 0.06, 0x4f7a80).block('paint', door + 0.52, 1.35, hd + 0.04, 1, 2.2, 0.06, 0x4f7a80)
  for (const s of [-0.52, 0.52]) K.pane(door + s, 1.75, hd + 0.075, 0.5, 0.7, [5 + s, 1, 3, 1]).block('metal', door + s * 0.35, 1.2, hd + 0.1, 0.04, 0.4, 0.04, 0xc0c5c8)
  K.block('metal', door, 2.75, hd + 0.8, 3, 0.1, 1.7, 0x5f6a6e).block('slab', door, 0.11, hd + 0.9, 3, 0.24, 1.8, 0xe2ded2)
  for (const s of [-1, 1]) K.rod('metal', door + s * 1.35, 1.4, hd + 1.5, 0.035, 2.7, 0x5f6a6e)
  for (const x of [door + 2.4, door + 3.1]) {
    K.add('metal', tube([V3(x, 2.2, hd + 0.2), V3(x, 2.6, hd + 0.5), V3(x, 3.4, hd + 0.5), V3(x, h + 0.6, hd + 0.5)], [0.14, 0.14, 0.14, 0.14], 12), 0, 0, 0, 1, 1, 1, 0xb4babd)
    K.add('metal', new T.ConeGeometry(0.24, 0.16, 12), x, h + 0.85, hd + 0.5, 1, 1, 1, 0xb4babd)
    steam.push(K.at(x, h + 0.8, hd + 0.5))
  }
  for (let i = 0; i < 5; i++) K.block('metal', -hw * 0.75 + i * w * 0.18, h + 0.75, -1 + (i % 2) * 2, 2 + (i % 3) * 0.7, 1.3, 1.7, 0xaab0b2)
  for (let i = 0; i < n; i += 3) if (abs(-hw + step * i - door) > 2) K.rod('metal', -hw + step * i, h / 2, hd + 0.08, 0.05, h - 0.3, 0x8d9497)
}
const CLOTH = [0xf2ece0, 0xdfe6ea, 0xd9907a, 0x7f9ab0, 0xe6c878, 0x94a88a, 0xc8b0bc, 0x5f7a92]
function hang(K, r, x, y, z, w) {
  const kind = r(),
    c = pickOf(r, CLOTH)
  if (kind < 0.4) K.add('cloth', new T.PlaneGeometry(w * 1.25, w * 1.5, 5, 6), x, y - w * 0.75, z, 1, 1, 1, c, { flex: (p) => pow(0.5 - p.y / (w * 1.5), 1.5) * 1.4, shade: (p) => 0.88 + 0.12 * sin(p.x * 22) })
  else if (kind < 0.8) {
    const s = new T.Shape([[-0.24, 0], [-0.1, 0.02], [0, -0.03], [0.1, 0.02], [0.24, 0], [0.42, -0.2], [0.33, -0.28], [0.22, -0.18], [0.23, -0.66], [-0.23, -0.66], [-0.22, -0.18], [-0.33, -0.28], [-0.42, -0.2]].map(([a, b]) => new T.Vector2(a * w * 1.6, b * w * 1.6)))
    K.add('cloth', new T.ShapeGeometry(s), x, y, z, 1, 1, 1, c, { flex: (p) => clamp(-p.y / w) * 0.8 })
  } else for (const s of [-1, 1]) K.add('cloth', new T.PlaneGeometry(w * 0.2, w * 0.5, 1, 3), x + s * w * 0.2, y - w * 0.25, z, 1, 1, 1, c, { flex: (p) => 0.5 - p.y / (w * 0.5) })
}
function washing(K, r, x0, z0, x1, z1, y = 1.9) {
  const l = hypot(x1 - x0, z1 - z0)
  K.push(x0, 0, z0, -Math.atan2(z1 - z0, x1 - x0))
  for (const x of [0, l]) K.rod('metal', x, y / 2 + 0.05, 0, 0.03, y + 0.1, 0x7d8386).box('metal', x, y + 0.06, 0, 0.04, 0.04, 0.8, 0x7d8386)
  const sag = (x) => y - 0.16 * sin((x / l) * PI)
  wire(K, 'paint', [0, 0.2, 0.4, 0.6, 0.8, 1].map((k) => [k * l, sag(k * l), 0]), 0.004, 0xd8d8d8, 3)
  for (let x = 0.5; x < l - 0.4; x += 0.62 + r() * 0.35) hang(K, r, x, sag(x), 0, 0.5)
  K.pop()
}
function wallRun(K, x0, z0, x1, z1, h = 1.8, { colour = 0xe6c4b0, piers = true, cap = 0xc9c0b0 } = {}) {
  const l = hypot(x1 - x0, z1 - z0)
  K.push((x0 + x1) / 2, 0, (z0 + z1) / 2, -Math.atan2(z1 - z0, x1 - x0))
  K.shadow(0, 0, l + 0.5, 1.1, 1, 0.014)
  for (const s of [1, -1]) K.face('brick', [[-s * l / 2, 0, s * 0.11], [s * l / 2, 0, s * 0.11], [s * l / 2, h, s * 0.11], [-s * l / 2, h, s * 0.11]], colour, { dim: [0.68, 0.68, 1, 1] })
  for (const s of [1, -1]) K.face('brick', [[s * l / 2, 0, s * 0.11], [s * l / 2, 0, -s * 0.11], [s * l / 2, h, -s * 0.11], [s * l / 2, h, s * 0.11]], colour)
  for (let x = -l / 2; x < l / 2 - 0.1; x += 0.6) K.block('render', x + 0.3, h + 0.035, 0, 0.59, 0.08, 0.32, cap)
  if (piers) for (let x = -l / 2; x <= l / 2 + 0.01; x += l / max(1, Math.round(l / 3.4))) K.box('brick', x, (h + 0.12) / 2, 0, 0.36, h + 0.12, 0.36, colour).block('render', x, h + 0.17, 0, 0.46, 0.09, 0.46, cap)
  K.pop()
}
function climber(K, r, x, z, ry, w, h, count = 260) {
  K.push(x, 0, z, ry)
  for (let i = 0; i < count; i++) {
    const a = (r() - 0.5) * w,
      b = pow(r(), 1.25) * h * (0.5 + 0.6 * noise(a * 0.9 + 9, 2)),
      t = 0.5 + 0.6 * r()
    leafCard(K, 'ivy', V3(a, b, 0.05 + r() * 0.12), 0.24 + r() * 0.12, V3(r() - 0.5, r() * 0.5, 0.6 + r()).normalize(), r, [t, t, t * 0.9], 0.4)
  }
  K.pop()
}
function bush(K, r, x, z, s = 1, tint = [1, 1, 1], bloom) {
  K.shadow(x, z, 1.5 * s, 1.5 * s)
  for (let i = 0; i < 130; i++) {
    const inner = i % 4 === 0,
      u = 1 - (1.8 * (i + 0.5)) / 130,
      q = sqrt(max(0, 1 - u * u)),
      a = i * 2.4 + r(),
      v = V3(cos(a) * q, u, sin(a) * q),
      k = inner ? 0.45 : 1 + 0.12 * (r() - 0.5),
      t = (inner ? 0.28 : 0.58 + 0.48 * (u * 0.5 + 0.5)) * (0.8 + 0.4 * r()),
      n = v.clone().add(V3(0, 0.3, 0)).normalize(),
      at = V3(x + v.x * 0.46 * s * k, max(0.08, 0.42 * s + v.y * 0.42 * s * k), z + v.z * 0.46 * s * k)
    leafCard(K, 'shrub', at, (inner ? 0.46 : 0.34) * s, n, r, tint.map((c) => c * t), 0.5, { flat: true })
    if (bloom && !inner && r() < 0.42) leafCard(K, 'bloom', at.addScaledVector(n, 0.05 * s), 0.2 * s, n, r, bloom.map((c) => c * (0.75 + 0.35 * r())), 0.5, { flat: true })
  }
}
const carShape = once(() => {
  // Two lofts: body and glasshouse, each from smooth stations along the car.
  const loft = (st, m, pow4) => {
    const p = [],
      ix = []
    st.forEach(([x, y0, y1, w0, w1], i) => {
      for (let j = 0; j <= m; j++) {
        const a = (j / m) * PI * 2,
          c = Math.sign(cos(a)) * pow(abs(cos(a)), pow4),
          s = Math.sign(sin(a)) * pow(abs(sin(a)), pow4),
          k = s * 0.5 + 0.5
        p.push(x, lerp(y0, y1, k), c * lerp(w0, w1, k))
        if (i && j < m) {
          const b = i * (m + 1) + j,
            q = b - m - 1
          ix.push(q, q + 1, b, q + 1, b + 1, b)
        }
      }
    })
    for (const [i, flip] of [[0, 0], [st.length - 1, 1]]) for (let j = 1; j < m - 1; j++) flip ? ix.push(i * (m + 1), i * (m + 1) + j, i * (m + 1) + j + 1) : ix.push(i * (m + 1), i * (m + 1) + j + 1, i * (m + 1) + j)
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2))
    g.setIndex(ix)
    g.computeVertexNormals()
    const n = g.attributes.normal
    for (let i = 0; i < st.length; i++) {
      const a = i * (m + 1),
        b = a + m,
        v = V3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize()
      n.setXYZ(a, v.x, v.y, v.z)
      n.setXYZ(b, v.x, v.y, v.z)
    }
    return g
  }
  const body = loft([[2.02, 0.36, 0.58, 0.6, 0.62], [1.98, 0.27, 0.68, 0.72, 0.7], [1.86, 0.23, 0.76, 0.8, 0.75], [1.5, 0.21, 0.85, 0.845, 0.78], [1.0, 0.2, 0.93, 0.86, 0.79], [0.4, 0.2, 0.96, 0.86, 0.8], [-0.4, 0.2, 0.97, 0.86, 0.8], [-1.2, 0.2, 0.98, 0.86, 0.79], [-1.65, 0.22, 0.99, 0.84, 0.77], [-1.88, 0.26, 0.96, 0.8, 0.73], [-1.96, 0.34, 0.86, 0.72, 0.68]], 24, 0.46),
    cabin = loft([[1.02, 0.86, 0.94, 0.74, 0.7], [0.72, 0.86, 1.15, 0.77, 0.65], [0.36, 0.86, 1.36, 0.78, 0.6], [0.0, 0.86, 1.44, 0.78, 0.59], [-0.6, 0.86, 1.46, 0.78, 0.59], [-1.15, 0.86, 1.41, 0.77, 0.58], [-1.5, 0.86, 1.28, 0.76, 0.6], [-1.78, 0.86, 1.04, 0.73, 0.66], [-1.86, 0.86, 0.95, 0.7, 0.66]], 24, 0.5)
  return { body, cabin }
})
function car(K, x, z, ry, colour, y = 0) {
  const { body, cabin } = carShape()
  K.push(x, y, z, ry)
  // Where it stands, so that wet ground keeps no lamplight under it (outside(), `under`).
  { const at = K.at(0, 0, 0), long = K.at(1, 0, 0).sub(at), turned = abs(long.z) > abs(long.x); (K.cars ??= []).push([at.x, at.z, turned ? 0.82 : 2.05, turned ? 2.05 : 0.82]) }
  K.shadow(0, 0, 4.7, 2.5, 1, 0.02)
  K.add('gloss', body, 0, 0, 0, 1, 1, 1, colour, { shade: (p) => (p.y < 0.32 ? 0.35 : 1) })
  K.add('gloss', cabin, 0, 0, 0, 1, 1, 1, 0x11161a)
  K.add('gloss', cabin, -0.02, 0.905, 0, 0.9, 0.38, 0.94, colour, { shade: (p) => (p.y > 1.2 ? 1 : 0.9) })
  for (const s of [-1, 1]) {
    for (const [px, l, a] of [[0.68, 0.72, -0.68], [-0.42, 0.5, 1.571], [-1.55, 0.5, 0.95]]) K.box('gloss', px, 1.16, s * (0.685), l * 0.9, 0.055, 0.03, colour, { rz: a, rx: s * -0.24 })
    for (const wx of [1.22, -1.22]) {
      K.add('paint', new T.CylinderGeometry(0.365, 0.365, 0.02, 24), wx, 0.33, s * 0.862, 1, 1, 1, 0x08090a, { rx: PI / 2 })
      K.add('paint', new T.CylinderGeometry(0.305, 0.305, 0.2, 24), wx, 0.305, s * 0.79, 1, 1, 1, 0x15171a, { rx: PI / 2 })
      K.add('metal', new T.CylinderGeometry(0.19, 0.2, 0.02, 16), wx, 0.305, s * 0.893, 1, 1, 1, 0x3a3e42, { rx: PI / 2 })
      for (let i = 0; i < 5; i++) K.box('metal', wx + sin(i * 1.257) * 0.1, 0.305 + cos(i * 1.257) * 0.1, s * 0.905, 0.036, 0.2, 0.012, 0xb4b9bc, { rz: -i * 1.257 })
      K.add('metal', new T.TorusGeometry(0.198, 0.012, 5, 24), wx, 0.305, s * 0.9, 1, 1, 1, 0xb4b9bc)
    }
    K.add('gloss', orb, 1.86, 0.62, s * 0.56, 0.13, 0.075, 0.15, 0xdfe6ea).add('gloss', orb, -1.88, 0.72, s * 0.6, 0.07, 0.1, 0.11, 0x8a1a18)
    // Door lines, handles, a sill
    for (const px of [0.86, -0.32, -1.16]) K.box('paint', px, 0.66, s * 0.874, 0.008, 0.5, 0.006, 0x101214)
    for (const px of [-0.12, -1.0]) K.box('metal', px, 0.82, s * 0.884, 0.13, 0.022, 0.014, 0x9aa0a4)
    K.box('paint', 0, 0.3, s * 0.862, 1.9, 0.05, 0.02, 0x15171a)
    K.block('gloss', 0.72, 0.98, s * 0.9, 0.1, 0.11, 0.18, colour).box('paint', -0.1, 0.8, s * 0.872, 0.16, 0.02, 0.02, 0x2a2d30)
  }
  K.box('paint', 2.0, 0.45, 0, 0.04, 0.12, 0.9, 0x1a1c1f).box('paint', 2.03, 0.4, 0, 0.02, 0.1, 0.46, 0xe8e6da).box('paint', -1.97, 0.58, 0, 0.02, 0.1, 0.46, 0xe0c860)
  K.pop()
}
const CARS = [0x7a8a94, 0x8a2f2a, 0x2f4a66, 0xb9bdbb, 0x3f5a48, 0xc8b48a, 0x4a4e54]
function bicycle(K, x, z, ry, colour = 0x2f6a5c) {
  K.push(x, 0.005, z, ry, 1, 0.1)
  for (const s of [-0.52, 0.52]) {
    K.add('paint', new T.TorusGeometry(0.33, 0.018, 6, 30), s, 0.345, 0, 1, 1, 1, 0x17191b).add('metal', new T.TorusGeometry(0.305, 0.008, 5, 30), s, 0.345, 0, 1, 1, 1, 0xb8bdc0).rod('metal', s, 0.345, 0, 0.025, 0.02, 0xb8bdc0, { rx: PI / 2 })
    for (let i = 0; i < 9; i++) K.box('metal', s, 0.345, 0, 0.6, 0.003, 0.003, 0xb8bdc0, { rz: (i / 9) * PI })
  }
  const F = (a, b, r = 0.015, c = colour) => wire(K, 'gloss', [a, b], r, c, 7)
  F([-0.52, 0.345, 0], [-0.1, 0.3, 0], 0.011)
  F([-0.52, 0.345, 0], [-0.2, 0.78, 0], 0.01)
  F([-0.1, 0.3, 0], [-0.22, 0.86, 0])
  F([-0.1, 0.3, 0], [0.36, 0.74, 0])
  F([-0.19, 0.74, 0], [0.34, 0.8, 0])
  F([0.32, 0.9, 0], [0.52, 0.345, 0], 0.013)
  wire(K, 'metal', [[0.3, 0.94, 0], [0.3, 1, 0], [0.3, 1.01, 0.12], [0.2, 1.0, 0.27]], 0.011, 0xb8bdc0)
  wire(K, 'metal', [[0.3, 0.94, 0], [0.3, 1, 0], [0.3, 1.01, -0.12], [0.2, 1.0, -0.27]], 0.011, 0xb8bdc0)
  K.block('wood', -0.23, 0.9, 0, 0.26, 0.05, 0.14, 0x5a3a26).add('metal', new T.CylinderGeometry(0.09, 0.09, 0.008, 18), -0.1, 0.3, 0.04, 1, 1, 1, 0xb8bdc0, { rx: PI / 2 })
  // A wicker basket with something green from the shop.
  K.add('wood', new T.CylinderGeometry(0.16, 0.12, 0.2, 14, 1, true), 0.5, 0.88, 0, 1, 1, 1.15, 0xc09a60).rod('wood', 0.5, 0.79, 0, 0.12, 0.01, 0xa8844e)
  for (let i = 0; i < 6; i++) blade(K, [0.5 + i * 0.01, 0.84, 0], i * 1.1, 0.24, 0.07, 0.3, 0x6c9a45, { rise: 1.1 })
  K.pop()
}
function cat(K, x, y, z, ry, colour = 0x6a5240) {
  K.push(x, y, z, ry)
  const add = (px, py, pz, a, b, c, more) => K.add('cloth', orb, px, py, pz, a, b, c, colour, more)
  add(0, 0.11, -0.03, 0.085, 0.115, 0.115, { shade: (p) => 0.75 + 0.3 * p.y })
  add(0, 0.2, 0.035, 0.065, 0.11, 0.065, { rx: 0.25 })
  add(0, 0.33, 0.075, 0.058, 0.052, 0.058)
  add(0, 0.315, 0.125, 0.026, 0.02, 0.025)
  for (const s of [-1, 1]) {
    K.add('cloth', new T.ConeGeometry(0.022, 0.05, 6), s * 0.034, 0.385, 0.07, 1, 1, 0.6, colour)
    add(s * 0.03, 0.09, 0.085, 0.02, 0.1, 0.02)
    add(s * 0.032, 0.012, 0.105, 0.022, 0.014, 0.035)
  }
  K.add('cloth', tube([V3(0.05, 0.04, -0.12), V3(0.1, 0.03, -0.16), V3(0.17, -0.02, -0.14), V3(0.19, -0.13, -0.08), V3(0.2, -0.22, -0.06)], [0.02, 0.02, 0.019, 0.017, 0.01], 7, true), 0, 0, 0, 1, 1, 1, colour)
  K.pop()
}
/** Slow smoke or steam from each [x, y, z]. */
function plume(P, tops, { puffs = 12, colour = 0.6, rise = 5.5 } = {}) {
  const q = new T.PlaneGeometry(),
    g = new T.InstancedBufferGeometry().copy(q),
    at = [],
    k = []
  tops.forEach((p, i) => {
    for (let j = 0; j < puffs; j++) (at.push(p.x, p.y, p.z), k.push(j / puffs, i * 0.37 + j * 1.7))
  })
  g.setAttribute('aAt', new T.InstancedBufferAttribute(new Float32Array(at), 3))
  g.setAttribute('aK', new T.InstancedBufferAttribute(new Float32Array(k), 2))
  g.instanceCount = tops.length * puffs
  const m = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: true,
      uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), time: clock, uLow: P.u.uLow, uTop: P.u.uTop, uNoise: { value: cloudNoise() }, uGain: { value: colour }, uRise: { value: rise } },
      vertexShader: `attribute vec3 aAt;attribute vec2 aK;uniform float time,uRise;varying vec2 vUv;varying float vK,vS;
      #include <fog_pars_vertex>
      void main(){float k=fract(aK.x+time*.022);vK=k;vS=aK.y;vUv=uv;vec3 p=aAt+vec3(k*k*2.6+.16*sin(aK.y+k*7.),k*uRise,.7*k*k+.12*cos(aK.y*2.+k*6.));vec4 mvPosition=modelViewMatrix*vec4(p,1.);float a=aK.y+k;vec2 c=mat2(cos(a),-sin(a),sin(a),cos(a))*position.xy;mvPosition.xy+=c*(.22+2.1*k);gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`,
      fragmentShader: `uniform vec3 uLow,uTop;uniform float uGain;uniform sampler2D uNoise;varying vec2 vUv;varying float vK,vS;
      #include <common>
      #include <fog_pars_fragment>
      void main(){vec2 p=vUv-.5;float n=texture2D(uNoise,vUv*.35+vS).r;float a=smoothstep(.5,.08,length(p)+(n-.5)*.5)*smoothstep(0.,.08,vK)*pow(1.-vK,1.6)*.3;gl_FragColor=vec4((uLow+uTop)*uGain+.01,a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
      }`,
    }),
  )
  m.frustumCulled = false
  m.renderOrder = 6
  return m
}
/** A house for the middle distance: walls, roof, chimney, windows that are still rooms. */
function cottage(K, r, x, y, z, ry, lit) {
  const w = 7 + r() * 5,
    d = 7 + r() * 2,
    h = 4.6 + floor(r() * 3) * 1.6,
    [k, c] = pickOf(r, WALL),
    tile = pickOf(r, TILE)
  K.push(x, y, z, ry)
  for (let s = 0; s < 4; s++) {
    const long = s % 2 === 0,
      a = long ? w / 2 : d / 2,
      b = long ? d / 2 : w / 2
    K.push(0, 0, 0, (s * PI) / 2)
    K.face(k, [[-a, 0, b], [a, 0, b], [a, h, b], [-a, h, b]], c)
    for (let j = 0; j < 4; j++) if (r() < 0.75) K.pane((j % 2 ? 0.45 : -0.45) * a * 1.1, 1.7 + (j >> 1) * 2.4, b + 0.03, 1.2, 1.25, room(r, lit, 0))
    K.pop()
  }
  const yr = h + d * 0.36
  for (const s of [1, -1]) {
    K.face('roof', [[(-w / 2 - 0.2) * s, h - 0.2, (d / 2 + 0.35) * s], [(w / 2 + 0.2) * s, h - 0.2, (d / 2 + 0.35) * s], [(w / 2 + 0.2) * s, yr, 0], [(-w / 2 - 0.2) * s, yr, 0]], tile, { box: false })
    K.face(k, [[(w / 2) * s, h, (d / 2) * s], [(w / 2) * s, h, (-d / 2) * s], [(w / 2) * s, yr, 0]], c)
  }
  if (r() < 0.6) K.box('brick', w * 0.36, yr + 0.3, 0, 0.8, 1.6, 0.6, 0xd8b0a0)
  K.pop()
}
/** Low-detail roofs and trees that close the horizon. */
function outskirts(K, r, { from = 60, to = 150, count = 90, y = 0, lit = 0.6, skip = () => false } = {}) {
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996,
      q = from + (to - from) * sqrt((i + 0.5) / count),
      x = cos(a) * q,
      z = sin(a) * q
    if (skip(x, z)) continue
    cottage(K, r, x, y, z, floor(r() * 4) * (PI / 2) + (r() - 0.5) * 0.2, lit)
  }
}
function church(K, x, z, ry, y = 0, lit = 1) {
  K.push(x, y, z, ry)
  const stone = 0xc8bda8,
    glow = (px, py, pz, a, b) => K.box('glow', px, py, pz, a, b, 0.05, new T.Color(1.5 * lit, 0.8 * lit, 0.28 * lit))
  K.box('render', 0, 9, 0, 6, 18, 6, stone)
  for (const [a, b] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) K.box('render', a, 8, b, 1, 16, 1, stone).add('render', new T.ConeGeometry(0.6, 2, 4), a, 19, b, 1, 1, 1, stone)
  K.add('roof', new T.ConeGeometry(3.7, 14, 8), 0, 25, 0, 1, 1, 1, 0x5d6068)
  K.rod('metal', 0, 33, 0, 0.06, 2.4, 0xc9a24a)
  K.push(0, 0, -13)
  K.box('render', 0, 4, 0, 10, 8, 20, stone)
  K.push(0, 0, 0, PI / 2)
  gable(K, 20, 10, 8, { tint: 0x5d6068, wall: 'render', colour: stone, pitch: 1.05 })
  K.pop()
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) K.box('glow', s * 5.03, 4.4, -8 + i * 4, 0.05, 3.4, 1.1, new T.Color(1.5 * lit, 0.78 * lit, 0.3 * lit))
  K.pop()
  for (const s of [-1, 1]) glow(0, 13.5, s * 3.03, 1.1, 2.4)
  K.pop()
}

// ---------- what lies beyond ----------
const treesAt = (P, r, spots, far = 60) => {
  const g = new T.Group(),
    by = [[], [], [], [], [], []]
  spots.forEach(([x, z, s = 1, y = 0], i) => by[(i % 3) + (hypot(x, z) > far ? 3 : 0)].push([x, y, z, s * (0.9 + 0.25 * r()), r() * 6.28, new T.Color().setHSL(0.2 + r() * 0.12, 0.25, 0.72 + r() * 0.16)]))
  by.forEach((list, i) => list.length && g.add(scatter(P, (i < 3 ? TREES.far[i] : TREES.distant[i - 3])(), list, { cast: false })))
  const K = kit()
  for (const [x, z, s = 1, y = 0] of spots) if (hypot(x, z) < far) K.shadow(x, z, 4.4 * s, 4.4 * s, 0, y + 0.03)
  g.add(K.build(P))
  return g
}
function yardView(P, r, K, { w, d, place: name, sky, way }) {
  const lit = { day: 0.06, dawn: 0.3, dusk: 0.42, night: 0.62 }[sky],
    X = w / 2 + 6.7,
    N = -d / 2 - 0.9,
    Z = d / 2 + 6.9,
    staff = /staff|laundry|bench/i.test(name ?? ''),
    shared = /shared|flats/i.test(name ?? ''),
    spots = [],
    steam = [],
    group = new T.Group()
  wallRun(K, -X, N, X, N, staff ? 1.5 : 1.75)
  wallRun(K, -X, Z, -X, N, 1.75)
  wallRun(K, X, N, X, Z, 1.75)
  // The way on: a garden wall across this side with a gate in it (sets.js hangs the leaf).
  if (way) {
    const x = Math.sign(way[0]) * (w / 2 + 0.25)
    wallRun(K, x, way[1] + 0.68, x, Z, 1.75)
    wallRun(K, x, way[1] - 0.68, x, N, 1.75)
    K.block('slab', x, 0.012, way[1], 1.5, 0.03, 1.1, 0xcfc8ba)
  }
  climber(K, r, -X + 0.12, -0.5, PI / 2, 4.5, 2.1)
  climber(K, r, X - 0.12, 1.8, -PI / 2, 5, 2.2)
  climber(K, r, X * 0.45, N + 0.12, 0, 3.6, 2)
  for (const [x, z, s, b] of [[-X + 0.8, 3.4, 1.1, [0.95, 0.45, 0.62]], [-X + 0.9, -d / 2 + 0.6, 1.3], [X - 0.9, -d / 2 + 0.8, 1.2], [X - 0.8, 5.2, 1.2, [1, 0.96, 0.86]], [-X + 0.8, 5.6, 0.9], [X - 0.7, -0.8, 0.9, [0.95, 0.6, 0.35]]]) if (!staff || !b) bush(K, r, x, z, s, [1, 1, 0.95], b)
  if (staff) {
    // The bench stands between two wings of the hospital; the laundry is the door behind it.
    K.push(1, 0, N - 11)
    wing(K, r, { w: 40, d: 12, floors: 3, lit: 0.3, door: -5.5, steam })
    K.pop()
    K.push(X + 9.2, 0, 4, -PI / 2)
    wing(K, r, { w: 26, d: 12, floors: 2, lit: 0.25, door: 4, steam: [] })
    K.pop()
    K.push(-2, 0, Z + 9, PI)
    wing(K, r, { w: 34, d: 12, floors: 3, lit: 0.25, door: 3, steam: [] })
    K.pop()
    wallRun(K, -X, Z, X, Z, 0.75, { piers: false })
    // Laundry cages waiting to go in.
    for (const [x, z, a] of [[-X + 2, N + 1.1, 0.1], [-X + 3.1, N + 1.15, -0.08]]) {
      K.push(x, 0, z, a)
      for (const [px, pz] of [[-0.4, -0.3], [0.4, -0.3], [-0.4, 0.3], [0.4, 0.3]]) K.rod('metal', px, 0.9, pz, 0.014, 1.6, 0xb8bec2).add('paint', orb, px, 0.06, pz, 0.05, 0.06, 0.03, 0x202326)
      for (let y = 0.2; y < 1.75; y += 0.24) for (const s of [-1, 1]) K.box('metal', 0, y, s * 0.3, 0.8, 0.012, 0.012, 0xb8bec2).box('metal', s * 0.4, y, 0, 0.012, 0.012, 0.6, 0xb8bec2)
      for (let j = 0; j < 5; j++) K.add('cloth', orb, (r() - 0.5) * 0.3, 0.35 + j * 0.21, (r() - 0.5) * 0.1, 0.33, 0.16, 0.24, [0xf2efe8, 0xe6ecee, 0xd8e4ea][j % 3], { ry: r() * 3 })
      K.pop()
    }
    spots.push([-X - 6, -2, 1.5], [-X - 9, 6, 1.7], [-X - 12, -9, 1.6], [-X - 15, 1, 1.6], [X - 1.5, Z + 1.6, 0.9])
    group.add(plume(P, steam, { colour: 0.9, rise: 4 }))
  } else if (shared) {
    K.push(-3, 0, N - 13)
    flats(K, r, { w: 30, d: 11, floors: 5, lit })
    K.pop()
    K.push(X + 15, 0, 2, -PI / 2)
    flats(K, r, { w: 24, d: 11, floors: 4, lit, wall: ['render', 0xe6d6bc] })
    K.pop()
    K.push(-X - 13, 0, 4, PI / 2)
    flats(K, r, { w: 22, d: 11, floors: 4, lit, wall: ['brick', 0xd8b09c] })
    K.pop()
    wallRun(K, -X, Z, X, Z, 1.2)
    for (let i = 0; i < 4; i++) (K.push(-14 + i * 9.4, 0, Z + 14, PI), house(K, r, { w: 8.4, lit, rear: true, someone: 0 }), K.pop())
    washing(K, r, -X + 1.2, 4.2, -X + 5.6, 5.4)
    spots.push([-X - 4, -5, 1.2], [X + 4, -7, 1.3], [X + 4.5, 7, 1.2], [-X - 3.5, 9, 1.1], [4, Z + 4, 1.1], [-7, Z + 5, 1.2])
  } else {
    // Backs of neighbouring houses, and one's own kitchen door behind.
    const line = -d / 2 - 15
    for (let i = 0; i < 5; i++) (K.push(-21 + i * 10.2 + r() * 0.8, 0, line - r() * 1.5), house(K, r, { w: 7.8 + r() * 1.4, lit, rear: true, roof: ['side', 'front', 'side', 'hip', 'side'][i], someone: 0.05 }), K.pop())
    for (let i = 0; i < 3; i++) (K.push(X + 13, 0, -7 + i * 10.4, -PI / 2), house(K, r, { w: 8.2, lit, rear: true, roof: ['hip', 'side', 'front'][i], someone: 0 }), K.pop())
    for (let i = 0; i < 3; i++) (K.push(-X - 13, 0, -8 + i * 10.4, PI / 2), house(K, r, { w: 8.2, lit, rear: true, roof: ['front', 'side', 'hip'][i], someone: 0 }), K.pop())
    K.push(0.5, 0, Z + 3.8, PI)
    house(K, r, { w: 12.5, lit: lit ? 0.75 : 0, rear: true, wall: ['brick', 0xf0d2ba], tile: 0x8d5542, sides: false, someone: 0 })
    K.pop()
    wallRun(K, -X, Z, -5.8, Z, 1.75)
    wallRun(K, 6.8, Z, X, Z, 1.75)
    washing(K, r, X - 1.6, 2.4, X - 1.6, 6.6)
    // A shed that leans a little.
    K.push(-X + 1.7, 0, Z - 1.8, PI / 2)
    for (let i = 0; i < 9; i++) K.block('wood', 0, 0.12 + i * 0.22, 0.82, 2, 0.225, 0.04, i % 2 ? 0x8a8474 : 0x7d7768, { rx: 0.05 }).block('wood', 1, 0.12 + i * 0.22, 0, 0.04, 0.225, 1.62, 0x837d6e).block('wood', -1, 0.12 + i * 0.22, 0, 0.04, 0.225, 1.62, 0x837d6e)
    K.box('wood', 0, 1, 0.86, 0.72, 1.8, 0.03, 0x6a7a6c).pane(0.72, 1.35, 0.87, 0.36, 0.4, [4, 0, 1, 1]).block('roof', 0, 2.18, 0.1, 2.3, 0.07, 2.1, 0x6a5a56, { rx: 0.17 })
    K.pop()
    spots.push([-9, line + 7, 1.05], [2.4, line + 6.4, 0.95], [12, line + 7.5, 1.1], [X + 5, 8, 1.1], [-X - 5, 1, 1.05], [-X - 6, 10, 1.1], [X + 5.5, -6, 1.15], [-17, line - 9, 1.6], [6, line - 10, 1.7], [20, line - 9, 1.6])
  }
  for (let i = 0; i < 14; i++) spots.push([(i - 6.5) * 8 + r() * 4, -d / 2 - 38 - r() * 10, 1.5 + r() * 0.7])
  outskirts(K, r, { from: 44, to: 78, count: 34, lit, skip: (x, z) => z > 20 && abs(x) < 20 })
  group.add(treesAt(P, r, spots))
  return group
}
/** The road before dawn: terraces across the street, gardens behind the stop. */
function roadView(P, r, K, { d, sky }) {
  const lit = { day: 0.05, dawn: 0.35, dusk: 0.5, night: 0.52 }[sky],
    group = new T.Group(),
    front = ROAD.walk + 1.6,
    w = 5.6,
    glow = sky === 'day' ? 0 : 1
  P.u.uWet.value = 1
  P.lampCount = P.mirrorCount = P.u.uLn.value = P.u.uRn.value = 0
  // Mirrored in the wet: the stop's own two lamps and the strip of the shelter, then the far pavement's lamps.
  if (glow) for (const x of [-2.5, 4.5]) P.mirror(x, 4, -2.2, 3)
  for (const x of [-0.8, 0.8]) P.mirror(x, 2.35, -1.1, glow)
  const terrace = (z, turn, x0, n, face) => {
    for (let i = 0; i < n; i++) {
      K.push(x0 + i * w, 0, z, turn)
      house(K, r, { w, d: 8, lit: lit * (0.7 + 0.6 * (i % 2)), bay: i % 3 !== 1, wall: face[i % face.length], tile: [0x6a5a56, 0x5d6068][floor(i / 4) % 2], ends: turn ? [i === n - 1, i === 0] : [i === 0, i === n - 1], doorAt: turn ? (i % 2 ? 0 : 1) : i % 2, someone: i === 6 ? 1 : 0.05, sides: false })
      K.pop()
    }
  }
  terrace(front + 4, PI, -30.8, 12, [['brick', 0xf0d0bc], ['brick', 0xe0bca8], ['render', 0xd8cdb8], ['brick', 0xf0d0bc], ['render', 0xb9c2c4], ['brick', 0xd0a898]])
  // Low garden walls, a hedge or two, and the cars that have not left yet.
  for (let i = 0; i < 12; i++) {
    const x = -30.8 + i * w,
      gate = x + (i % 2 ? 1.4 : -1.4)
    if (i % 3 === 2) (K.push(x, 0, ROAD.walk + 0.42), growHedge(K, w - 2, i, { height: 0.95, depth: 0.5, density: 40, size: 0.34 }), K.pop())
    else wallRun(K, x - w / 2 + 0.2, ROAD.walk + 0.42, x + w / 2 - 1.3, ROAD.walk + 0.42, 0.62, { piers: false })
    K.block('slab', gate, 0.01, ROAD.walk + 1, 1, 0.05, 1.3, 0xb0b2b8)
    if (i % 2) bush(K, r, x - 1.4, ROAD.walk + 0.95, 0.62)
  }
  const z1 = ROAD.far - 1.15
  ;[[-19, 0], [-13.6, 0], [-6.4, PI], [5.8, 0], [12, 0], [22, PI]].forEach(([x, a], i) => car(K, x, z1, a, CARS[i], -0.11))
  bicycle(K, 2.4, ROAD.walk + 0.14, 0.02, 0x8a3b34)
  for (const [x, on] of [[-22, 1], [-10, 1], [1.2, 1], [13, 1], [25, 1]]) {
    K.push(x, 0, ROAD.far + 0.45, -PI / 2)
    postLamp(K, glow * on, { detail: 9 })
    K.pop()
    if (!glow) continue
    P.lamp(x, 4, ROAD.far - 0.05, 62)
    P.mirror(x, 4, ROAD.far - 0.05, 3)
  }
  for (const x of [-24, -12, 14, 25]) {
    K.push(x, 0, -2.2)
    postLamp(K, glow, { detail: 9 })
    K.pop()
    if (glow) (P.lamp(x + 0.5, 4, -2.2, 58), P.mirror(x + 0.5, 4, -2.2, 3))
  }
  // Lit ground-floor windows that the wet road gives back.
  if (glow) for (const x of [-9.8, 2.4, 9.2]) P.mirror(x, 1.8, front, 1.1)
  // Behind the hedge: allotments of dark gardens and the backs of the next street.
  const line = -d / 2 - 13
  for (let i = 0; i < 6; i++) (K.push(-27 + i * 10.6, 0, line - r() * 2), house(K, r, { w: 8 + r(), lit: lit * 0.9, rear: true, roof: ['side', 'front', 'side', 'hip', 'side', 'front'][i], someone: 0 }), K.pop())
  wallRun(K, -32, -d / 2 - 3.4, 32, -d / 2 - 3.4, 1.7, { piers: false })
  if (glow) (P.lamp(-6, 2.6, line + 5, 20), P.lamp(15, 2.6, line + 5, 20))
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) (K.push(s * 38, 0, -4 + i * 12, -s * PI / 2), house(K, r, { w: 9, lit }), K.pop())
  group.add(treesAt(P, r, [[-10, -d / 2 - 6, 1], [2.5, -d / 2 - 7.4, 0.95], [13, -d / 2 - 6, 1.1], [-22, -d / 2 - 7, 1.1], [24, -d / 2 - 7, 1.1], [-16, -3.3, 1], [17.5, -3.3, 1.05], [-4, line - 9, 1.6], [9, line - 10, 1.6], [-19, line - 9, 1.7]]))
  outskirts(K, r, { from: 48, to: 80, count: 40, lit, skip: (x, z) => abs(z - 6) < 8 })
  return group
}
/** Fourth floor: railing in front, the wall of the building behind, roofs and trees far below. */
function balconyView(P, r, K, { w, d, sky }) {
  const lit = { day: 0.05, dawn: 0.3, dusk: 0.42, night: 0.62 }[sky],
    group = new T.Group(),
    G = -10.6,
    hw = w / 2,
    hd = d / 2,
    iron = 0x3d4548
  K.block('render', 0, -0.13, 0, w + 0.24, 0.25, d + 0.2, 0xcfc7b7).box('render', 0, 0, 0, w, 0.008, d, 0x8a8074)
  for (let i = 0; i < 20; i++) for (let j = 0; j < 14; j++) K.block('clay', -hw + (i + 0.5) * (w / 20), 0.004, -hd + (j + 0.5) * (d / 14), w / 20 - 0.007, 0.014, d / 14 - 0.007, new T.Color(0xa8674a).multiplyScalar(0.78 + 0.4 * lattice(i, j, 6)))
  const rail = (x, z, l, ry) => {
    K.push(x, 0, z, ry)
    K.block('wood', 0, 1.06, 0, l, 0.045, 0.085, 0xb08a60).box('metal', 0, 0.98, 0, l, 0.03, 0.03, iron).box('metal', 0, 0.12, 0, l, 0.03, 0.03, iron)
    const n = Math.round(l / 0.115)
    for (let i = 0; i <= n; i++) K.add('metal', new T.CylinderGeometry(0.0085, 0.0085, 0.86, 6), -l / 2 + (i * l) / n, 0.55, 0, 1, 1, 1, iron)
    for (const s of [-1, 0, 1]) K.block('metal', s * (l / 2 - 0.02), 0.53, 0, 0.045, 1.06, 0.045, iron)
    K.pop()
  }
  rail(0, -hd - 0.03, w + 0.1, 0)
  rail(-hw - 0.05, -0.1, d - 0.1, PI / 2)
  // The next balcony is a neighbour's: a thin screen between, painted by someone who likes blue.
for (let i = 0; i < 25; i++) K.block('wood', hw + 0.06, 0.94, -hd + (i + 0.5) * (d / 25), 0.03, 1.78 - 0.05 * (i % 2), d / 25 - 0.012, i % 3 ? 0x7f9ca0 : 0x7492a0)
  for (const y of [0.3, 1.5]) K.block('wood', hw + 0.03, y, 0, 0.04, 0.08, d, 0x6f8a92)
  climber(K, r, hw + 0.03, -0.7, -PI / 2, 1.7, 2.1, 170)
  // Home behind: door, window, lamp, and the same wall going on up and down.
  const back = hd + 0.12
  K.push(0, 0, back, PI)
  for (const [x0, x1, y0, y1] of [[-14, 14, G, -0.2], [-14, -1.95, -0.2, 9], [0.0, 0.45, -0.2, 9], [1.75, 14, -0.2, 9], [-1.95, 0, 2.2, 9], [0.45, 1.75, 2.2, 9], [0.45, 1.75, -0.2, 0.85]]) K.face('brick', [[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]], 0xe9c8ae)
  casement(K, -0.98, 1.08, -0.02, 1.9, 2.2, [21, lit > 0.1 ? 1.1 : 0, 0, 0.95], { bars: 1, top: 0, sill: 0 })
  casement(K, 1.1, 1.52, -0.02, 1.28, 1.34, [33, lit > 0.1 ? 1 : 0, 2, 0.8], { bars: 1 })
  K.block('slab', -0.98, 0.02, 0.14, 1.9, 0.06, 0.28, 0xe6dccb)
  for (let f = -3; f < 3; f++)
    for (const x of [-11, -7.2, -4.2, 4.4, 7.6, 11]) if (f !== 0 || abs(x) > 4) casement(K, x, 1.45 + f * 2.9, 0, 1.5, 1.35, room(r, lit, 0.04))
  if (lit > 0.1) K.add('glow', orb, 0.22, 2.02, 0.1, 0.055, 0.075, 0.055, new T.Color(3, 1.75, 0.7)).block('metal', 0.22, 2.12, 0.08, 0.1, 0.03, 0.14, 0x23282b)
  for (const f of [-3, -2, -1, 1]) K.block('render', 0, f * 2.9 - 0.1, 0.9, w, 0.18, 1.5, 0xcfc7b7)
  K.block('render', hw + 2.9, -0.1, 0.9, 4.2, 0.18, 1.7, 0xcfc7b7)
  for (const [y, t] of [[1.02, 0.05], [0.1, 0.03]]) K.box('metal', hw + 2.9, y, 1.7, 4.2, t, 0.04, 0x3d4548).box('metal', hw + 0.85, y, 0.85, 0.04, t, 1.7, 0x3d4548)
  for (let i = 0; i <= 34; i++) K.box('metal', hw + 0.85 + (i * 4.1) / 34, 0.55, 1.7, 0.016, 0.92, 0.016, 0x3d4548)
  for (let i = 0; i < 14; i++) K.box('metal', hw + 0.85, 0.55, 0.1 + i * 0.12, 0.016, 0.92, 0.016, 0x3d4548)
  K.pop()
  if (lit > 0.1) P.lamp(-0.22, 2, back - 0.35, 16)
  // Ground, streets and roofs far below.
  K.push(0, G, 0)
  const plane = (k, x0, z0, x1, z1, y, c) => K.add(k, new T.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-PI / 2), (x0 + x1) / 2, y, (z0 + z1) / 2, 1, 1, 1, c)
  plane('lawn', -150, -150, 150, 60, -0.05, 0xffffff)
  plane('tarmac', -150, -19.5, 150, -13.5, 0.02, 0xd0d2da)
  plane('slab', -150, -13.5, 150, -11.3, 0.1, 0xc8c8c8)
  plane('slab', -150, -21.7, 150, -19.5, 0.1, 0xc8c8c8)
  plane('tarmac', 15, -150, 21, -21.7, 0.02, 0xd0d2da)
  const smoke = [],
    spots = []
  for (let i = 0; i < 13; i++) {
    const x = -66 + i * 10.2
    if (x > 8 && x < 27) continue
    K.push(x, 0, -29.5 - r())
    smoke.push(...house(K, r, { w: 8.4 + r(), lit, roof: pickOf(r, ['side', 'side', 'front', 'hip']), bay: r() < 0.4, someone: 0.05 }))
    K.pop()
    K.push(x + 1, 0, -55 - r() * 2, PI)
    smoke.push(...house(K, r, { w: 8.4 + r(), lit, roof: pickOf(r, ['side', 'front', 'hip']), fine: false, someone: 0 }))
    K.pop()
    if (i % 2) washing(K, r, x - 2, -40, x + 3, -41)
    else spots.push([x + 2, -42 - r() * 3, 1.1, G])
    spots.push([x + 5, -36 - r() * 2, 0.95, G])
    wallRun(K, x + 5.1, -35, x + 5.1, -50, 1.6, { piers: false })
  }
  for (let i = 0; i < 4; i++) (K.push(27 + (i % 2) * 0.6, 0, -64 - i * 11, -PI / 2), house(K, r, { w: 9, lit, fine: false }), K.pop())
  K.push(-38, 0, -82, 0.25)
  flats(K, r, { w: 30, d: 11, floors: 6, lit, fine: false })
  K.pop()
  K.push(52, 0, -74, -0.3)
  flats(K, r, { w: 27, d: 11, floors: 5, lit, fine: false, wall: ['render', 0xe6d6bc] })
  K.pop()
  church(K, 4, -118, 0.5, 0, lit > 0.1 ? 1 : 0.05)
  for (let i = 0; i < 9; i++) car(K, -44 + i * 9.6 + r() * 2, i % 2 ? -14.7 : -18.4, i % 2 ? 0 : PI, CARS[i % 7], 0.02)
  for (let i = 0; i < 9; i++) {
    const x = -48 + i * 12
    K.push(x, 0, -21, -PI / 2)
    postLamp(K, lit > 0.3 ? 0.8 : 0, { detail: 7 })
    K.pop()
    if (lit > 0.3) P.lamp(x, G + 4, -20.5, 50)
    spots.push([x + 6, -12.4, 0.85, G])
  }
  outskirts(K, r, { from: 95, to: 190, count: 150, lit, skip: (x, z) => z > 40 })
  K.pop()
  for (let i = 0; i < 24; i++) spots.push([(i - 11.5) * 9 + r() * 5, -96 - r() * 40, 1.5 + r() * 0.6, G])
  group.add(treesAt(P, r, spots), plume(P, smoke.filter((_, i) => i % 5 === 1), { colour: 0.7 }))
  P.u.uFade.value.set(110, 150)
  return group
}
const lawnTufts = (P, r, y, z, x0, x1, deep, n) => {
  const spots = []
  for (let i = 0; i < n; i++) spots.push([lerp(x0, x1, r()), y - 0.01, z - pow(r(), 1.3) * deep, 1 + r() * 0.8, r() * 6, new T.Color().setHSL(0.24 + r() * 0.03, 0.42, 0.2 + r() * 0.07)])
  return scatter(P, bladeOf(), spots, { cast: false })
}
/** Beyond a north window. The room keeps its light: nothing here casts into it. */
function windowView(P, r, K, { d, place: name = '', sky, size, home }) {
  const lit = { day: 0.05, dawn: 0.3, dusk: 0.45, night: 0.6 }[sky],
    group = new T.Group(),
    city = /office|meeting|court/i.test(name),
    care = /hospital|ward|clinic|care-home|staff|visiting/i.test(name),
    up = home?.up ?? 0, // storeys beneath the room
    below = home?.view === 'garden', // the house's own garden, seen from upstairs
    high = !below && (up > 0 || /flat|attic/i.test(name)),
    z0 = -d / 2 - 0.2,
    G = city ? -19 : up ? -3.3 * up : high ? -6.6 : -0.35,
    m = r() < 0.5 ? -1 : 1,
    dark = sky === 'night' || sky === 'dusk',
    spots = [],
    smoke = []
  const plane = (k, x0, a, x1, b, y, c, n = 1) => K.add(k, new T.PlaneGeometry(x1 - x0, a - b, n, n).rotateX(-PI / 2), (x0 + x1) / 2, y, (a + b) / 2, 1, 1, 1, c)
  // Sun as the garden sees it, from one side, so facades that face the window are modelled and not flat.
  const [sr, sg, sb] = { day: [3.4, 3.1, 2.7], dawn: [2.6, 1.6, 1.05], dusk: [2.7, 1.25, 0.5], night: [0.07, 0.09, 0.17] }[sky]
  P.u.uSunC.value.setRGB(sr, sg, sb)
  P.u.uSun.value.set(0.72 * m, 0.42, 0.5).normalize()
  P.u.uFade.value.set(110, 150)
  K.push(0, G, z0)
  if (city) {
    plane('tarmac', -150, 10, 150, -170, 0, 0xb0b2ba)
    const towers = [[-13, -24, 15, 12, 9], [6, -30, 14, 13, 7], [23, -22, 13, 12, 11], [-33, -34, 16, 14, 12], [-4, -52, 18, 14, 14], [18, -56, 15, 14, 10], [40, -48, 17, 15, 9], [-24, -66, 17, 15, 16], [4, -84, 20, 15, 12], [36, -86, 17, 15, 17], [-46, -84, 20, 15, 11], [60, -70, 18, 15, 13], [-62, -58, 18, 15, 9]]
    for (const [x, z, w, dd, n] of towers) {
      K.push(x * m, 0, z)
      tower(K, r, w, dd, n, lit * (sky === 'night' ? 0.8 : 1))
      K.pop()
    }
    for (let i = 0; i < 16; i++) spots.push([-60 + i * 8, z0 - 12 - (i % 2) * 2, 1.2, G])
    church(K, 13 * m, -118, 0.4, 0, dark ? 0.8 : 0.05)
  } else if (care) {
    plane('lawn', -90, 1, 90, -120, 0, 0xffffff)
    plane('slab', -90, 1, 90, -1.6, 0.03, 0xe8e2d6)
    plane('slab', -1 + 3 * m, -1.6, 1 + 3 * m, -12, 0.03, 0xe8e2d6)
    K.push(3 * m, 0, -21)
    wing(K, r, { w: 52, d: 12, floors: 3, lit: lit * 0.8 + 0.1, door: 0, steam: [] })
    K.pop()
    K.push(-27 * m, 0, -8, (m * PI) / 2)
    wing(K, r, { w: 22, d: 12, floors: 2, lit: lit * 0.7, door: 3 })
    K.pop()
    K.push(-2.4 * m, 0, -6.6, 0.15 * m)
    benchAt(K)
    K.pop()
    for (let i = 0; i < 11; i++) if (abs(-12 + i * 2.4 - 3 * m) > 1.5) bush(K, r, -12 + i * 2.4, -13.6, 0.9 + r() * 0.4, [1, 1, 1], i % 3 ? null : [0.95, 0.5, 0.66])
    for (let i = 0; i < 5; i++) bush(K, r, -4.6 + i * 2.3 + r(), -2.4, 0.75 + r() * 0.3, [1.1, 1.05, 0.9], i % 2 ? [1, 0.97, 0.88] : null)
    spots.push([-5.6 * m, z0 - 9.5, 1, G], [6.8 * m, z0 - 8, 0.95, G], [13 * m, z0 - 10, 1.05, G], [-14 * m, z0 - 7, 1.1, G])
    if (dark || sky === 'dawn')
      for (const x of [4.5 * m, -8 * m]) {
        K.push(x, 0, -10.8)
        postLamp(K, 0.9, { detail: 10 })
        K.pop()
        P.lamp(x + 0.5, G + 4, z0 - 10.8, 55)
      }
    group.add(lawnTufts(P, r, G, z0 - 1.7, -9, 9, 11, 1700))
  } else if (high) {
    // Upstairs: the street below, with people's evenings behind the windows across it.
    plane('slab', -90, 1, 90, -3.4, 0.1, 0xd8d6d0)
    plane('tarmac', -90, -3.4, 90, -9.8, 0, 0xd0d2da)
    plane('slab', -90, -9.8, 90, -12, 0.1, 0xd8d6d0)
    plane('lawn', -90, -12, 90, -130, 0.05, 0xffffff)
    for (let i = 0; i < 9; i++) {
      K.push(-34 + i * 8.6, 0, -18 - (i % 3) * 0.7)
      smoke.push(...house(K, r, { w: 7.6 + r() * 0.9, floors: i % 4 === 2 ? 3 : 2, lit: lit * 1.15, bay: i % 3 === 0, roof: ['side', 'front', 'side', 'hip'][i % 4], someone: 0.12 }))
      K.pop()
      if (i % 2) spots.push([-30 + i * 8.6, z0 - 11, 0.85, G])
      K.push(-36 + i * 9, 0, -42, PI)
      house(K, r, { lit, fine: false, roof: pickOf(r, ['side', 'front', 'hip']) })
      K.pop()
      spots.push([-32 + i * 9, z0 - 31 - r() * 3, 1.15, G])
    }
    for (let i = 0; i < 6; i++) car(K, -20 + i * 7.6 + r(), i % 2 ? -4.6 : -8.7, i % 2 ? 0 : PI, CARS[(i + 2) % 7], 0)
    for (const x of [-15, -3.5, 8, 19.5]) {
      K.push(x, 0, -10.6, PI / 2)
      postLamp(K, dark ? 1 : 0, { detail: 10 })
      K.pop()
      if (dark) P.lamp(x, G + 4, z0 - 11.1, 60)
    }
  } else {
    plane('lawn', -90, 1, 90, -130, 0, 0xffffff)
    plane('slab', -90, 1, 90, -1.5, 0.03, 0xe8e2d6)
    // The garden under the window.
    const curve = (z) => m * (1.3 + 0.9 * sin(z * 0.32))
    for (let i = 0; i < 9; i++) K.block('slab', curve(-2 - i * 0.95), 0.02, -2 - i * 0.95, 0.72, 0.05, 0.56, 0xe6e0d4, { ry: r() * 0.5 })
    for (let i = 0; i < 6; i++) bush(K, r, -4.4 + i * 1.75 + r() * 0.5, -1.9 - r() * 0.4, 0.62 + r() * 0.3, [1.1, 1.05, 0.9], [[0.95, 0.45, 0.62], null, [1, 0.97, 0.88], [0.55, 0.5, 0.95], null, [1, 0.72, 0.25]][i])
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) bush(K, r, s * (5.6 + r() * 0.5), -3.4 - i * 1.7, 0.8 + r() * 0.5, [1, 1, 1], r() < 0.4 ? [0.95, 0.55, 0.7] : null)
    const l = -11.2
    wallRun(K, -30, l, 30, l, 1.5)
    climber(K, r, -2.6 * m, l + 0.12, 0, 4, 1.8)
    for (const x of [-7.4, 7.4]) wallRun(K, x, 0, x, l, 1.35, { piers: false })
    K.push(-2.7 * m, 0, -6.2, 0.2 * m)
    benchAt(K)
    K.pop()
    // A bird table.
    K.push(2.9 * m, 0, -4.7)
    K.block('wood', 0, 0.65, 0, 0.07, 1.3, 0.07, 0x4f4436).block('wood', 0, 1.3, 0, 0.46, 0.03, 0.38, 0x5a4c3a)
    for (const a of [-0.19, 0.19]) for (const b of [-0.15, 0.15]) K.block('wood', a, 1.45, b, 0.025, 0.3, 0.025, 0x4f4436)
    for (const s of [-1, 1]) K.block('wood', 0, 1.66, s * 0.11, 0.54, 0.02, 0.28, 0x443a2e, { rx: s * 0.6 })
    K.pop()
    spots.push([4.7 * m, z0 - 8.2, 0.92, G], [-6 * m, z0 - 9, 0.85, G])
    for (let i = 0; i < 6; i++) {
      K.push(-26 + i * 10.3 + r(), 0, -22 - r() * 2)
      smoke.push(...house(K, r, { w: 7.8 + r() * 1.2, lit, rear: true, roof: ['side', 'hip', 'side', 'front', 'side', 'hip'][(i + (m > 0 ? 1 : 0)) % 6], someone: 0.06 }))
      K.pop()
      spots.push([-21 + i * 10.3, z0 - 15.5 - r() * 2, 0.95, G])
    }
    if (dark) P.lamp(-6, G + 2.6, z0 - 15, 20)
    group.add(lawnTufts(P, r, G, z0 - 1.6, -7, 7, 9.2, 1500))
    if (r() < 0.7) church(K, 22 * m, -92, 0.6, 0, dark ? 0.9 : 0.05)
  }
  if (!city) {
    for (let i = 0; i < 16; i++) spots.push([(i - 7.5) * 7.5 + r() * 4, z0 - 48 - r() * 14, 1.5 + r() * 0.7, G])
    K.push(0, 0, -10)
    outskirts(K, r, { from: 55, to: 120, count: 60, lit, skip: (x, z) => z > -30 })
    K.pop()
  }
  K.pop()
  group.add(treesAt(P, r, spots))
  if (smoke.length) group.add(plume(P, smoke.filter((_, i) => i % 3 === 1), { colour: dark ? 0.9 : 0.55 }))
  return group
}
function benchAt(K) {
  K.shadow(0, 0.1, 1.9, 1.1, 1)
  const teak = 0xa3876a
  for (let i = 0; i < 4; i++) K.block('wood', 0, 0.44, -0.15 + i * 0.1, 1.5, 0.03, 0.085, teak).block('wood', 0, 0.58 + i * 0.1, -0.24 - i * 0.012, 1.5, 0.075, 0.025, teak)
  for (const x of [-0.68, 0.68]) K.block('wood', x, 0.22, 0.16, 0.06, 0.44, 0.06, teak).block('wood', x, 0.47, -0.22, 0.06, 0.94, 0.06, teak).block('wood', x, 0.64, -0.02, 0.06, 0.03, 0.46, teak)
}
function tower(K, r, w, d, floors, lit) {
  const fh = 3.3,
    h = floors * fh + 1,
    c = pickOf(r, [0xb9b4aa, 0xa8a49c, 0xc8b8a4, 0x9aa0a4, 0xb0998a]),
    warm = r() < 0.7
  for (let s = 0; s < 4; s++) {
    const long = s % 2 === 0,
      a = long ? w / 2 : d / 2,
      b = long ? d / 2 : w / 2,
      n = floor((a * 2) / 1.75),
      t = (a * 2) / n
    K.push(0, 0, 0, (s * PI) / 2)
    K.face('render', [[-a, 0, b], [a, 0, b], [a, h, b], [-a, h, b]], c)
    for (let f = 0; f < floors; f++) {
      const all = r()
      for (let i = 0; i < n; i++) {
        const q = room(r, all < 0.25 ? 0.06 : all > 0.88 ? 0.95 : lit, 0.02)
        q[2] = warm ? q[2] : 3
        K.pane(-a + t * (i + 0.5), f * fh + 1.9, b + 0.03, t - 0.28, 2, q)
      }
      K.box('render', 0, f * fh + 0.5, b + 0.05, a * 2, 0.5, 0.16, c)
    }
    for (let i = 0; i <= n; i += 2) K.box('render', -a + t * i, h / 2, b + 0.06, 0.24, h, 0.2, c)
    K.pop()
  }
  K.box('render', 0, h + 0.1, 0, w + 0.4, 0.4, d + 0.4, c).box('metal', w * 0.2, h + 1.2, 0, w * 0.35, 2, d * 0.4, 0x8a8f92)
  K.rod('metal', -w * 0.3, h + 2.6, 0, 0.05, 5, 0x8a8f92).add('glow', orb, -w * 0.3, h + 5.1, 0, 0.12, 0.12, 0.12, new T.Color(1.6, 0.12, 0.08))
}
/** Everything beyond the scene's own bounds. ctx: { kind, sky, size: [w, d, h], place, life }. */
export function backdrop(ctx) {
  sway.value = ctx.gentle ? 0.45 : 1
  const { kind = 'yard', sky = 'day', size: [w, d] } = ctx,
    P = kind === 'road' ? roadPlace(sky) : place(sky),
    r = random(seedOf(`${ctx.place}${ctx.life}`)),
    K = kit(false),
    balcony = kind === 'yard' && w * d < 25,
    o = { ...ctx, w, d },
    group = kind === 'road' ? roadView(P, r, K, o) : balcony ? balconyView(P, r, K, o) : kind === 'yard' ? yardView(P, r, K, o) : windowView(P, r, K, o),
    solid = K.build(P, { cast: false })
  // Only what stands close enough to matter throws a shadow into the scene.
  if (kind === 'yard') for (const m of solid.children) if (['brick', 'metal', 'wood', 'cloth', 'ivy', 'shrub'].includes(m.name)) m.castShadow = !balcony || m.name !== 'brick'
  group.add(solid)
  group.userData.time = clock
  group.userData.fog = balcony ? [50, 420] : kind === 'road' ? [30, 150] : kind === 'yard' ? [28, 190] : [40, 260]
  return group
}

// ---------- the evening streets ----------
/** Streets around the last room for the drifting part. `scene` is its description (`size` alone will do, for a rehearsal):
 * the room stays at the origin, inside its own house (scene.home) on its own plot, and the ground lies as far below as its storey asks. */
/** Yields between parts; run it through ahead.js or finishNow(). */
export function* neighbourhood({ size, scene = { size }, life = '', gentle = false } = {}) {
  const P = place('night'),
    r = random(seedOf('streets' + life)),
    K = kit(false),
    group = new T.Group(),
    [w, d] = scene.size,
    plan = planOf(scene),
    { of, open } = plan,
    garden = of === 'garden',
    stop = of === 'street',
    // The plot: how far it reaches to either side, behind, and toward the street.
    cl = garden ? 10 : of === 'ward' ? 22 - plan.left : max(w / 2 + 3, open ? 0 : 1.8 - plan.left),
    cr = garden ? 10 : max(w / 2 + 3, open ? 0 : plan.right + 1.8),
    cb = d / 2 + 3,
    cz = garden ? d / 2 + 16.3 : stop ? -1 : max(d / 2 + 3, plan.front + 1.8),
    z1 = cz + 7.5, // centre of the street before the house; a bus stop keeps the road it stood at
    x2 = -(cl + 17.5), // centre of the crossing street
    gate = 1,
    HALF = 3,
    WALK = 5,
    Y = -0.03,
    R = 82,
    smoke = [],
    trees = [],
    hedges = [],
    tufts = [],
    homes = []
  sway.value = gentle ? 0.4 : 1
  P.u.uFade.value.set(330, 480)
  P.u.uWet.value = 0.45
  P.u.uSunC.value.setRGB(0.09, 0.115, 0.2)
  P.u.uSun.value.set(-0.5, 0.75, 0.35).normalize()
  P.u.uLow.value.setRGB(0.03, 0.045, 0.09)
  const plane = (k, x0, z0, x1, z1, y, c) => K.add(k, new T.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-PI / 2), (x0 + x1) / 2, y, (z0 + z1) / 2, 1, 1, 1, c)
  yield 'streets 1'
  // Ground: roads lie a kerb lower, four blocks of lawn and pavement stand between them.
  const E = 500,
    road = Y - 0.1
  plane('tarmac', -E, z1 - HALF, E, z1 + HALF, road, 0xc4c8d4)
  plane('tarmac', x2 - HALF, -E, x2 + HALF, z1 - HALF, road, 0xc4c8d4)
  plane('tarmac', x2 - HALF, z1 + HALF, x2 + HALF, E, road, 0xc4c8d4)
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const X = (a) => (sx > 0 ? [x2 + a, E] : [-E, x2 - a]),
        Z = (a) => (sz > 0 ? [z1 + a, E] : [-E, z1 - a]),
        [ax, bx] = X(WALK),
        [az, bz] = Z(WALK)
      plane('lawn', ax, az, bx, bz, Y - 0.01, 0xffffff)
      const [px, qx] = X(HALF + 0.15),
        walkZ = sz > 0 ? [z1 + HALF + 0.15, z1 + WALK] : [z1 - WALK, z1 - HALF - 0.15],
        walkX = sx > 0 ? [x2 + HALF + 0.15, x2 + WALK] : [x2 - WALK, x2 - HALF - 0.15]
      plane('slab', px, walkZ[0], qx, walkZ[1], Y, 0xc4c6cc)
      plane('slab', walkX[0], az, walkX[1], bz, Y, 0xc4c6cc)
      const kz = z1 + sz * (HALF + 0.07),
        kx = x2 + sx * (HALF + 0.07),
        [ex, fx] = X(HALF),
        [ez, fz] = Z(HALF)
      K.box('slab', (ex + fx) / 2, Y - 0.05, kz, fx - ex, 0.12, 0.15, 0xe0e0e2).box('slab', kx, Y - 0.05, (ez + fz) / 2, 0.15, 0.12, fz - ez, 0xe0e0e2)
    }
  for (let x = -90; x < 90; x += 5) if (abs(x - x2) > 6) K.box('tarmac', x, road + 0.012, z1, 2, 0.01, 0.11, new T.Color(4.4, 4.3, 4))
  for (let i = -3; i <= 3; i++) K.box('tarmac', x2 + HALF + 2.4, road + 0.012, z1 + i * 0.82, 2.2, 0.01, 0.42, new T.Color(4.6, 4.5, 4.2))

  yield 'streets 2'
  // Lots along both streets.
  const free = (x, z, a, b) => (x > cr + a || x < -cl - a || z > max(cz, cb) + b || z < -cb - b) && hypot(x, z) < R
  const own = (p) => p.x < cr + 4 && p.x > -cl - 4 && p.z < cz && p.z > -cb - 16 // the plot and the garden behind it
  const lot = (x, z, ry, lw, opts = {}) => {
    const far = hypot(x, z),
      K1 = K.push(x, Y, z, ry),
      roof = pickOf(r, ['side', 'side', 'front', 'hip', 'side']),
      hw = min(lw - 1.6, 7.4 + r() * 2.4),
      depth = 7.2 + r() * 1.4,
      floors = r() < 0.12 ? 3 : r() < 0.14 ? 1 : 2,
      dark = r() < 0.1
    const tops = house(K1, r, { w: hw, d: depth, floors, roof, lit: dark ? 0.12 : 0.78 + r() * 0.3, bay: far < 60 && r() < 0.45, fine: far < 45, someone: far < 60 ? 0.13 : 0, sides: far < 50, near: far < 62, ...opts })
    smoke.push(...tops)
    homes.push([x, z])
    const f = depth / 2,
      gate = (r() < 0.5 ? -1 : 1) * hw * 0.2
    // Front garden: path, wall or hedge, something flowering.
    K.box('slab', gate, 0.005, f + 2.6, 1.1, 0.03, 4.2, 0xd8d2c6)
    const edge = f + 4.4,
      style = r(),
      at = (px, pz) => K.at(px, 0, pz)
    for (const s of [-1, 1]) {
      const a = s < 0 ? -lw / 2 + 0.2 : gate + 0.75,
        b = s < 0 ? gate - 0.75 : lw / 2 - 0.2
      if (b - a < 0.8) continue
      if (style < 0.42) wallRun(K, a, edge, b, edge, 0.7, { piers: false })
      else if (style < 0.85) for (let q = a + 0.75; q < b; q += 1.5) (hedges.push([...at(q, edge).toArray(), 1, ry + (r() < 0.5 ? PI : 0), new T.Color().setHSL(0.24 + r() * 0.05, 0.2, 0.8)]))
      else {
        K.box('wood', (a + b) / 2, 0.62, edge, b - a, 0.05, 0.03, 0xe8e4d8).box('wood', (a + b) / 2, 0.28, edge, b - a, 0.05, 0.03, 0xe8e4d8)
        for (let q = a + 0.06; q < b; q += far < 40 ? 0.16 : 0.34) K.box('wood', q, 0.42, edge + 0.02, 0.08, 0.84, 0.018, 0xe8e4d8)
      }
    }
    if (far < 50) for (let i = 0; i < 3; i++) bush(K, r, (r() - 0.5) * (lw - 2), f + 0.9 + r() * 1.6, 0.5 + r() * 0.5, [0.9, 1, 0.9], r() < 0.6 ? [0.95, 0.6, 0.72] : null)
    if (r() < 0.5) trees.push([...at((r() < 0.5 ? -1 : 1) * lw * 0.34, f + 2.6).toArray(), 0.62 + r() * 0.2])
    // Back garden: fence, tree, now and then a line of washing or a shed with its light on.
    const back = -f - 11
    if (![0, 0.25, 0.5, 0.75, 1].some((k) => own(at(lw / 2, lerp(-f, back, k))))) {
      K.box('wood', lw / 2, 0.8, (back - f) / 2, 0.04, 1.6, abs(back) - f, 0x8f8068)
      if (far < 45) for (let q = -f; q > back; q -= 1.8) K.box('wood', lw / 2, 0.86, q, 0.1, 1.74, 0.1, 0x7d705c)
    }
    if (r() < 0.75) {
      const p = at((r() - 0.5) * lw * 0.6, -f - 4 - r() * 5)
      if (free(p.x, p.z, 2, 2) && !own(p)) trees.push([...p.toArray(), 0.8 + r() * 0.35])
    }
    if (r() < 0.4 && far < 60) {
      const p = at(0, -f - 4)
      if (free(p.x, p.z, 5, 5) && !own(p)) washing(K, r, -2.4, -f - 3.4, 2, -f - 4.6)
    }
    K.pop()
  }
  const line = function* (from, to, fn) {
    for (let a = from; a < to; ) {
      const lw = 9.6 + r() * 2.4
      fn(a + lw / 2, lw)
      yield 'lot'
      a += lw
    }
  }
  const setback = WALK + 4.5 + 3.8
  const right = x2 + WALK + 0.6,
    left = x2 - WALK - 0.6
  yield 'streets 3'
  // This side of the street leaves the room's own plot open.
  yield* line(right, -cl, (x, lw) => x + lw / 2 < -cl + 1 && lot(x, z1 - setback, 0, lw))
  yield* line(cr + 0.3, R - 6, (x, lw) => free(x, z1 - setback, 0, 0) && lot(x, z1 - setback, 0, lw))
  yield* line(-R + 6, left - 5, (x, lw) => hypot(x, z1) < R && lot(x, z1 - setback, 0, lw))
  yield* line(right, R - 6, (x, lw) => hypot(x, z1 + setback) < R && lot(x, z1 + setback, PI, lw))
  yield* line(-R + 6, left - 5, (x, lw) => hypot(x, z1 + setback) < R && lot(x, z1 + setback, PI, lw))
  yield* line(-R, z1 - setback - 17, (z, lw) => {
    if (hypot(x2 + setback, z) < R && !(-x2 - setback < cl + 6 && z < max(cz, cb) + 7 && z > -cb - 7)) lot(x2 + setback, z, -PI / 2, lw)
    if (hypot(x2 - setback, z) < R) lot(x2 - setback, z, PI / 2, lw)
  })
  yield* line(z1 + setback + 17, R, (z, lw) => {
    if (hypot(x2 + setback, z) < R) lot(x2 + setback, z, -PI / 2, lw)
    if (hypot(x2 - setback, z) < R) lot(x2 - setback, z, PI / 2, lw)
  })
  yield 'streets 4'
  // One's own plot: a low hedge to the street with the gate standing open.
  const V = kit(false), // kept apart: from inside the room it is not there
    rh = random(seedOf('home' + life)),
    beds = [[1, 0.96, 0.86], [0.95, 0.5, 0.66], [0.6, 0.55, 0.95], [1, 0.74, 0.3]]
  if (stop) plane('slab', -cl, -4.3, cr, z1 - WALK, Y, 0xc4c6cc)
  else {
    for (let x = -cl + 0.8; x < cr; x += 1.5) if (abs(x - gate) > 1.2) hedges.push([x, Y, z1 - WALK - 0.45, 1, 0, new T.Color().setHSL(0.26, 0.2, 0.8)])
    const from = garden ? d / 2 + 14.6 : plan.front
    K.box('slab', gate, Y + 0.005, (from + z1 - WALK) / 2, 1.2, 0.03, z1 - WALK - from, 0xd8d2c6)
  }
  if (garden) {
    // The garden lies behind its own house, the one that stood there all along.
    K.push(0.5, Y, d / 2 + 10.7, PI)
    smoke.push(...house(K, rh, { w: 12.5, lit: 0.85, rear: true, wall: ['brick', 0xf0d2ba], tile: 0x8d5542, someone: 0 }))
    frontDoor(K, rh, -0.02, -3.8, { colour: 0x2f5a52 })
    K.pop()
    for (const s of [-1, 1]) wallRun(K, s * 9.6, -cb - 12, s * 9.6, d / 2 + 6.9, 1.6)
    // The kitchen light falls across the grass toward the bench.
    P.lamp(-1, 2, d / 2 + 5, 34)
    P.lamp(0.6, 1.8, 1, 9)
  } else if (!open) {
    for (const J of [K, V]) J.push(0, Y, 0)
    yield* dwelling(K, V, rh, plan, scene, gate)
    if (of === 'ward') {
      // The ward is the low end of a hospital that goes on beside it.
      K.push(plan.left - 10, 0, (plan.back + plan.front) / 2 - 0.6)
      wing(K, rh, { w: 20, d: 11.4, floors: 3, lit: 0.6, door: -2, steam: [] })
      K.push(0, 0, 0, PI)
      for (let f = 0; f < 3; f++) for (let i = 0; i < 7; i++) casement(K, -8.5 + i * 2.83, f * 3.4 + 1.95, 5.7, 1.7, 1.6, room(rh, 0.6, 0.05), { top: 0.72, fine: false })
      K.pop()
      K.push(0, 0, 0, PI / 2)
      for (const f of [1, 2]) for (const x of [-3.4, 0, 3.4]) casement(K, x, f * 3.4 + 1.95, 10, 1.3, 1.6, room(rh, 0.7, 0.05), { top: 0.72, fine: false })
      K.pop()
      K.pop()
    }
    for (const J of [K, V]) J.pop()
    // A lamp left on in the hall, so that the floor around the room is a floor and not a dark.
    P.lamp(gate, plan.up + Y + 1.9, plan.front - 1.3, 9)
    yield 'home wing'
    for (let i = 0; i < 4; i++) bush(K, rh, lerp(plan.left, plan.right, (i + 0.5) / 4) + (rh() - 0.5), plan.front + 0.8, 0.5 + rh() * 0.3, [0.9, 1, 0.9], i % 2 ? beds[i] : null)
  }
  yield 'streets 5'
  // Behind the room, a garden like the others: fruit trees, a border in flower, the washing brought in late.
  trees.push([-cl + 0.6, Y, -cb - 5, 0.95], [cr - 1.4, Y, -cb - 8.5, 1.05], [-0.8, Y, -cb - 13, 0.9])
  for (let i = 0; i < 9; i++) bush(K, r, -cl - 1.2 + i * ((cl + cr + 2.4) / 8), -cb - 10.6 - r() * 0.6, 0.7 + r() * 0.5, [0.95, 1, 0.9], i % 2 ? beds[(i >> 1) % 4] : null)
  if (!open) washing(K, r, cr - 5.6, -cb - 3.4, cr - 0.8, -cb - 4.4)
  if (!garden) {
    K.push(-1.6, Y, -cb - 2.6, 0.25)
    benchAt(K)
    K.pop()
  }
  P.lamp(0, 2, -cb - 1.5, 14)

  yield 'streets 6'
  // Lamps: heads that glow, and light pools computed in the ground and wall materials.
  const post = (x, z, ry) => {
    K.push(x, Y, z, ry)
    postLamp(K, 0.95, { detail: 7 })
    const p = K.at(0.5, 3.95, 0)
    K.pop()
    P.lamp(p.x, p.y, p.z, 190)
    P.mirror(p.x, p.y, p.z, 1.6)
  }
  for (let i = 0; i < 8; i++) {
    const x = -76 + i * 22
    if (abs(x - x2) > 6) post(x, i % 2 ? z1 - HALF - 0.6 : z1 + HALF + 0.6, i % 2 ? -PI / 2 : PI / 2)
  }
  yield 'lamps'
  for (let i = 0; i < 7; i++) {
    const z = z1 - 74 + i * 24
    if (abs(z - z1) > 7) post(i % 2 ? x2 - HALF - 0.6 : x2 + HALF + 0.6, z, i % 2 ? 0 : PI)
  }
  yield 'streets 7'
  // Light that falls from the nearest windows onto their gardens.
  homes
    .slice()
    .sort((a, b) => hypot(...a) - hypot(...b))
    .slice(0, 22)
    .forEach(([x, z]) => {
      const south = abs(z - (z1 - setback)) < 2 ? 1 : abs(z - (z1 + setback)) < 2 ? -1 : 0,
        side = south ? 0 : x > x2 ? -1 : 1
      P.lamp(x + side * 5.4, 1.9, z + south * 5.4, 26)
    })

  for (let i = 0; i < 9; i++) {
    const x = -56 + i * 12.5 + r() * 3
    if (abs(x - x2) > 9) car(K, x, z1 + (i % 2 ? 1 : -1) * (HALF - 1.05), i % 2 ? PI : 0, CARS[i % 7], road)
    yield 'car'
  }
  for (const [z, s] of [[-34, 1], [-22, -1], [z1 + 30, 1]]) car(K, x2 + s * (HALF - 1.05), z, PI / 2, CARS[floor(r() * 7)], road)
  yield 'streets 8'
  // The cat keeps the wall by the gate; the bicycle leans where someone came home.
  wallRun(K, cr + 0.5, z1 - WALK - 0.45, cr + 3.6, z1 - WALK - 0.45, 0.95, { piers: false })
  cat(K, cr + 1.6, 0.99 + Y, z1 - WALK - 0.45, 2.7)
  bicycle(K, -cl - 1.6, z1 - WALK - 0.72, 0.04)

  for (let i = 0; i < 15; i++) {
    const x = -80 + i * 11.6 + r() * 2
    if (abs(x - x2) > 8 && abs(x) > 3) trees.push([x, Y, z1 + (i % 2 ? 1 : -1) * (WALK - 0.7), 0.95 + r() * 0.2])
  }
  for (let i = 0; i < 30; i++) {
    const a = i * 2.39996,
      q = 100 + 80 * sqrt(i / 30)
    trees.push([cos(a) * q, Y, sin(a) * q, 1.4 + r() * 0.8])
  }
// The rest of the town: plainer houses along the next streets, their gardens and their lamps.
  const beyond = []
  for (let row = -5; row <= 5; row++)
    for (let i = -17; i <= 17; i++) {
      const pair = ((row % 2) + 2) % 2,
        x = i * 11.4 + (row % 3) * 3 + r() * 1.6,
        z = z1 + (row >= 0 ? 1 : -1) * 14 + row * 27 + (pair ? -6 : 6)
      if (hypot(x, z) > 205 || abs(x - x2) < 24 || abs(z - z1) < 34 || (x < cr + 12 && x > -cl - 12 && z < max(cz, cb) + 14 && z > -cb - 14) || hypot(x - 55, z + 134) < 24 || r() < 0.08) continue
      beyond.push([x, z, pair ? 0 : PI])
      if (r() < 0.6) trees.push([x + 5.6, Y, z + (pair ? -9 : 9) + r() * 3, 0.9 + r() * 0.5])
      if (i % 2 === 0) K.box('glow', x + 5, 4, z + (pair ? 8.5 : -8.5), 0.26, 0.14, 0.26, new T.Color(3, 1.75, 0.7)).box('metal', x + 5, 2, z + (pair ? 8.5 : -8.5), 0.07, 4, 0.07, 0x23282b)
    }
  for (const [x, z, a] of beyond) {
    cottage(K, r, x, Y, z, a, 0.72)
    yield 'cottage'
  }
  for (let k = -3; k <= 3; k++) {
    const z = z1 + (k > 0 ? 1 : -1) * 14 + (k > 0 ? 2 * k - 0.5 : 2 * k + 0.5) * 27
    if (k) for (const [a, b] of [[-205, x2 - 20], [x2 + 20, 205]]) plane('tarmac', a, z - 2.6, b, z + 2.6, Y + 0.02, 0x9a9eaa)
  }
  church(K, 62, -128, 0.5, Y, 0.9)

  yield 'streets 9'
  // The viaduct on the horizon, and the last train home crossing it without hurry.
  const far0 = kit(false),
    vz = -196,
    arch = 15
  far0.push(0, 0, vz, 0.12)
  for (let i = -13; i <= 13; i++) {
    const s = new T.Shape()
    s.moveTo(-arch / 2, 0).lineTo(-arch / 2 + 1.5, 0).lineTo(-arch / 2 + 1.5, 8).absarc(0, 8, arch / 2 - 1.5, PI, 0, true).lineTo(arch / 2 - 1.5, 0).lineTo(arch / 2, 0).lineTo(arch / 2, 17).lineTo(-arch / 2, 17).closePath()
    far0.add('brick', new T.ShapeGeometry(s, 8), i * arch, 0, 0, 1, 1, 1, 0xb59a90)
    far0.box('render', i * arch, 17.3, 0, arch, 0.7, 4, 0xa09a92)
  }
  far0.pop()
  const far = far0.build(P, { cast: false, receive: false })
  const C = kit(false)
  for (let i = 0; i < 4; i++) {
    C.block('paint', i * 17, 1.9, 0, 16.4, 2.9, 2.6, 0x2c3a44)
    for (let j = 0; j < 9; j++) C.box('glow', i * 17 - 6.7 + j * 1.68, 2.25, 0, 1.15, 0.95, 2.66, new T.Color(1.9, 1.15, 0.5))
  }
  const train = C.build(P, { cast: false, receive: false })
  const rail = new T.Group()
  rail.position.set(0, 17.6, vz)
  rail.rotation.y = 0.12
  rail.add(train)
  group.add(far, rail)

  yield 'streets 10'
  // Low hills close the horizon, with other people's lights along their feet.
  const ridge = new T.BufferGeometry(),
    line3 = [],
    shade3 = [],
    faces3 = [],
    lights = new T.InstancedMesh(cube, new T.MeshBasicMaterial({ color: new T.Color(1.5, 0.8, 0.3), fog: false }), 150),
    tall3 = (a) => 16 + 46 * fbm(cos(a) * 2.2 + 5, sin(a) * 2.2 + 5, 4),
    o3 = new T.Object3D()
  for (let i = 0; i <= 160; i++) {
    const a = (i / 160) * PI * 2
    for (const [q, y, v] of [[440, -6, 1.5], [470, tall3(a) * 0.45, 1.15], [520, tall3(a), 0.85]]) (line3.push(cos(a) * q, y, sin(a) * q), shade3.push(0.0155 * v, 0.0185 * v, 0.032 * v))
    if (i) for (const j of [0, 1]) (faces3.push((i - 1) * 3 + j, (i - 1) * 3 + j + 1, i * 3 + j), faces3.push(i * 3 + j, (i - 1) * 3 + j + 1, i * 3 + j + 1))
  }
  ridge.setAttribute('position', new T.Float32BufferAttribute(line3, 3))
  ridge.setAttribute('color', new T.Float32BufferAttribute(shade3, 3))
  ridge.setIndex(faces3)
  for (let i = 0; i < 150; i++) {
    const a = r() * PI * 2 + 0.3 * sin(i),
      k = pow(r(), 2)
    o3.position.set(cos(a) * (446 + 20 * k), 1 + tall3(a) * 0.4 * k, sin(a) * (446 + 20 * k))
    o3.scale.setScalar(0.5 + 0.7 * r())
    o3.updateMatrix()
    lights.setMatrixAt(i, o3.matrix)
  }
  lights.computeBoundingSphere()
  group.add(new T.Mesh(ridge, new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.DoubleSide })), lights)

  yield 'streets 11'
  // Trees and hedges are instanced; grass only where the entrant first steps out.
  group.add(treesAt(P, r, trees.map(([x, y, z, s]) => [x, z, s, y])))
  yield 'trees'
  group.add(scatter(P, hedgePiece(), hedges, { cast: false }))
  yield 'hedges'
  for (let i = 0; i < 800; i++) {
    const a = r() * 6.283,
      q = 2 + sqrt(r()) * 15,
      x = cos(a) * q,
      z = sin(a) * q
    if (z > z1 - WALK - 0.2 || (stop ? z > -4.4 : !open && x > plan.left - 0.1 && x < plan.right + 0.1 && z > plan.back - 0.1 && z < plan.front + 0.1) || (abs(x - gate) < 0.65 && z > 0)) continue
    tufts.push([x, Y - 0.01, z, 1 + r() * 0.7, r() * 6, new T.Color().setHSL(0.25, 0.4, 0.2 + r() * 0.07)])
  }
  group.add(scatter(P, bladeOf(), tufts, { cast: false }))
  yield 'grass'
  group.add(plume(P, smoke.filter((p, i) => i % 5 === 2 && hypot(p.x, p.z) < 80), { colour: 1.1 }))
  // Painted materials one at a time, then the merged meshes.
  for (const k of K.bins.keys()) {
    material(P, k)
    yield 'paint ' + k
  }
  for (const k of [...K.bins.keys()]) {
    group.add(...K.build(P, { cast: false, only: [k] }).children)
    yield 'merge ' + k
  }
  // One's own house as the street sees it: whole, with its windows lit. And an unseen block that lets the storeys beneath throw one shadow.
  const shell = new T.Group()
  shell.visible = false
  group.add(shell)
  if (!open) {
    for (const k of [...V.bins.keys()]) {
      material(P, k)
      shell.add(...V.build(P, { cast: false, only: [k] }).children)
      yield 'home ' + k
    }
    if (plan.below) {
      const mass = new T.Mesh(new T.BoxGeometry(plan.right - plan.left - 0.4, plan.up - 0.4, plan.front - plan.back - 0.4), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }))
      mass.position.set((plan.left + plan.right) / 2, plan.up / 2 + Y, (plan.front + plan.back) / 2)
      mass.castShadow = true
      group.add(mass)
    }
    yield 'home glass'
  }
  // Everything above was laid out with the ground at 0. The room keeps its place; the town lies as low as the storey asks.
  group.position.y = -plan.up - Y
  for (const list of [P.u.uL, P.u.uR]) for (const v of list.value) v.y += group.position.y
  group.userData.time = clock
  group.userData.homes = homes.length
  let start
  return {
    group,
    clear: true,
    fog: [45, 420],
    /** Height of the ground outside, seen from the room's floor at 0. */
    ground: -plan.up,
    /** Is this place outside the home, above its roof included? */
    beyond: ({ x, y, z }) => (open ? hypot(x, z) > 9 : x < plan.left - 1 || x > plan.right + 1 || z < plan.back - 1 || z > plan.front + 1 || y > plan.high + plan.over * 2.72 + 3 || y < -1),
    open,
    shell,
    /** How far somebody at this point is inside a wall: 0 in the room or out of doors, 1 between the room and the street. */
    within({ x, y, z }) {
      if (open) return 0
      const out = max(abs(x) - w / 2, abs(z) - d / 2, y - (scene.size[2] ?? 2.7), -y), // beyond the room's own walls, ceiling and floor
        left = max(plan.left - x, x - plan.right, plan.back - z, z - plan.front, y - plan.high - plan.over * 2.72 - 2.6) // clear of the house
      return clamp((out + 0.35) / 0.35) * clamp(1 - (left - 0.2) / 1.6)
    },
    dispose() {},
    lamps: P.u.uL.value.slice(0, P.lampCount),
    /** `t` in seconds. Moves clouds, leaves, washing, smoke and the train. */
    update(t) {
      start ??= t
      clock.value = t
      const run = ((t - start) * (gentle ? 5 : 9) + 120) % 620
      train.position.x = run - 340
    },
  }
}
const hedgePiece = once(() => parts((K) => growHedge(K, 1.62, 5, { height: 1.05, depth: 0.6, density: 21, size: 0.46 })))


/** The painted things every place shares. Each entry is one short job; run them while nobody is waiting. */
export const studio = [cloudNoise, leafMaps.tree, leafMaps.hedge, blossom, () => pavingParts().colour(), () => pavingParts().height(), paving, tarmac, roofing, soil, bladeOf, potShape, glowSprite, hedgePiece, ...TREES.near, ...TREES.far]

// ---------- planting for the open country (shore.js) ----------
const thicket = once(() => [[1, 1, 1], [1.12, 1.02, 0.8], [0.86, 1, 1]].map((tint, i) => parts((K) => bush(K, random(61 + i * 9), 0, 0, 1.5 + i * 0.25, tint))))
/** Trees, bushes and long grass set down by the dozen: [x, y, z, size, turn, tint, height]. What belongs to a place of its own is its own to recolour. */
export function planting(kind, sky, spots) {
  const P = common(sky), kinds = kind === 'grass' ? [bladeOf()] : kind === 'bush' ? thicket() : TREES[kind].map((make) => make()), g = new T.Group()
  kinds.forEach((geo, i) => { const { soft, shade, shadow, ...rest } = geo, mine = spots.filter((_, j) => j % kinds.length === i); mine.length && g.add(scatter(P, rest, mine, { cast: false, receive: kind !== 'distant' })) })
  g.traverse((m) => m.isMesh && (m.frustumCulled = false))
  return g
}
