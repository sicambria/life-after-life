import { paint } from '../base.js'
import { picture, print, seeded } from './fixtures.js'

// [INVENTED] What hangs in the frames, on the boards and behind the glass of the life glimpses: snapshots, plans, maps,
// children's drawings, the evening outside. Everything is painted here once and kept. Marks suggest writing; none can be read.
const { sin, cos, PI, floor, min, max, abs } = Math
const TAU = PI * 2
const oval = (c, x, y, a, b, ink, turn = 0) => ((c.fillStyle = ink), c.beginPath(), c.ellipse(x, y, a, b, turn, 0, TAU), c.fill())
const slab = (c, x, y, w, h, ink) => ((c.fillStyle = ink), c.fillRect(x, y, w, h))
const line = (c, ink, wide, ...p) => {
  c.strokeStyle = ink
  c.lineWidth = wide
  c.lineCap = c.lineJoin = 'round'
  c.beginPath()
  p.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y))
  c.stroke()
}
const fade = (c, W, H, stops, x = 0) => {
  const g = c.createLinearGradient(0, 0, x * W, x ? 0 : H)
  stops.forEach(([k, ink]) => g.addColorStop(k, ink))
  c.fillStyle = g
  c.fillRect(0, 0, W, H)
}
/** Rows of small marks, as writing looks from across a room. */
const script = (c, r, x, y, w, rows, gap, ink = '#4a5470', thick = 1.6) => {
  for (let i = 0; i < rows; i++)
    for (let p = 0; p < w * (i === rows - 1 ? 0.55 : 0.95); ) {
      const l = gap * (0.5 + r() * 1.4)
      line(c, ink, thick, ...[0, 1, 2, 3, 4].map((j) => [x + p + (l * j) / 4, y + i * gap + (r() - 0.5) * gap * 0.32]))
      p += l + gap * 0.42
    }
}
const grain = (c, W, H, r, n = 2600, a = 0.07) => {
  for (let i = 0; i < n; i++) slab(c, r() * W, r() * H, 1.4, 1.4, `rgba(${r() > 0.5 ? '255,250,235' : '30,20,15'},${a})`)
}
const GROUNDS = {
  garden: ['#bcd0d6', '#7f9a5c', '#5f7f48'],
  sea: ['#c3d8e2', '#6f9db0', '#dcc89c'],
  room: ['#c9a988', '#b58c6c', '#7a5640'],
  street: ['#cfc6b8', '#a58f7c', '#8b8580'],
  stage: ['#4a2f3c', '#7a3a3a', '#3a2420'],
  steps: ['#d8d2c6', '#b5aa9a', '#a39b90'],
}
/** A snapshot of `n` people: [height, clothes, hair, skirt?] each, before a place. */
const DARK_HAIR = '#2a1f1a', GREY_HAIR = '#b9b4ac'
const snap = (c, W, H, r, { where = 'garden', who = [], skin = '#c08a62', worn = 0.2, gap = 0 }) => {
  const [a, b, d] = GROUNDS[where]
  fade(c, W, H, [[0, a], [0.5, b], [0.66, b], [0.68, d], [1, d]])
  c.filter = 'blur(3px)'
  for (let i = 0; i < 16; i++) oval(c, r() * W, H * (0.3 + r() * 0.34), W * (0.04 + r() * 0.08), H * (0.04 + r() * 0.09), where === 'garden' ? (r() > 0.5 ? '#5f7f48' : '#93a86c') : where === 'sea' ? 'rgba(235,245,248,.35)' : `rgba(${r() > 0.5 ? '255,235,205' : '60,40,30'},.18)`)
  c.filter = 'blur(.6px)'
  const span = W * 0.72,
    step = span / max(1, who.length)
  who.forEach(([tall, cloth, hair, skirt], i) => {
    if (!cloth) return
    const h = H * 0.68 * tall,
      foot = H * 0.95,
      x = W / 2 - span / 2 + step * (i + 0.5) + gap * (i - (who.length - 1) / 2),
      w = h * 0.15
    oval(c, x + 4, foot, w * 1.6, h * 0.03, 'rgba(20,15,10,.3)')
    if (skirt) (c.fillStyle = cloth), c.beginPath(), c.moveTo(x - w * 0.6, foot - h * 0.5), c.lineTo(x + w * 0.6, foot - h * 0.5), c.lineTo(x + w * 1.3, foot - h * 0.16), c.lineTo(x - w * 1.3, foot - h * 0.16), c.fill()
    for (const s of [-1, 1]) line(c, skirt ? skin : '#3a3a44', w * 0.52, [x + s * w * 0.36, foot - h * (skirt ? 0.2 : 0.46)], [x + s * w * 0.4, foot - 2])
    c.fillStyle = cloth
    c.beginPath()
    c.moveTo(x - w * 0.8, foot - h * 0.8), c.quadraticCurveTo(x, foot - h * 0.86, x + w * 0.8, foot - h * 0.8), c.lineTo(x + w * 0.7, foot - h * 0.44), c.lineTo(x - w * 0.7, foot - h * 0.44)
    c.fill()
    for (const s of [-1, 1]) line(c, cloth, w * 0.42, [x + s * w * 0.8, foot - h * 0.76], [x + s * w * 1.05, foot - h * 0.6], [x + s * w * (0.8 + r() * 0.5), foot - h * 0.47])
    slab(c, x - w * 0.18, foot - h * 0.87, w * 0.36, h * 0.07, skin)
    oval(c, x, foot - h * 0.92, h * 0.056, h * 0.072, skin)
    c.fillStyle = hair
    c.beginPath()
    c.ellipse(x, foot - h * 0.945, h * 0.064, h * 0.056, 0, PI * 0.95, TAU + 0.1), c.fill()
    if (skirt) for (const s of [-1, 1]) oval(c, x + s * h * 0.055, foot - h * 0.9, h * 0.018, h * 0.06, hair)
  })
  c.filter = 'none'
  slab(c, 0, 0, W, H, `rgba(214,170,110,${worn})`)
  const g = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.7)
  g.addColorStop(0, 'rgba(40,20,10,0)'), g.addColorStop(1, 'rgba(40,20,10,.35)')
  c.fillStyle = g
  c.fillRect(0, 0, W, H)
  grain(c, W, H, r, 1800)
}
const crayon = (c, r, ink, ...p) => {
  for (const [w, a] of [[8, 0.75], [4, 0.9]]) (c.globalAlpha = a), line(c, ink, w, ...p.map(([x, y]) => [x + (r() - 0.5) * 5, y + (r() - 0.5) * 5]))
  c.globalAlpha = 1
}
const man = (c, r, x, y, s, ink, more) => {
  crayon(c, r, '#3a3330', ...Array.from({ length: 13 }, (_, i) => [x + cos((i / 12) * TAU) * 15 * s, y - 62 * s + sin((i / 12) * TAU) * 16 * s]))
  crayon(c, r, ink, [x, y - 44 * s], [x, y - 14 * s], [x - 13 * s, y + 20 * s])
  crayon(c, r, ink, [x, y - 14 * s], [x + 13 * s, y + 20 * s])
  crayon(c, r, ink, [x - 24 * s, y - 20 * s - (more ? 24 * s : 0)], [x, y - 36 * s], [x + 24 * s, y - 20 * s])
}
/** Crayon drawings, one idea each. */
const DRAWN = {
  table: (c, W, H, r) => {
    crayon(c, r, '#8a5a2a', [40, 190], [W - 40, 190]), crayon(c, r, '#8a5a2a', [70, 190], [66, 250]), crayon(c, r, '#8a5a2a', [W - 70, 190], [W - 66, 250])
    ;['#c4463a', '#3a6fb0', '#4a9a4a', '#d8589a', '#e08a2e'].forEach((ink, i) => (man(c, r, 78 + i * 57, 168, 0.72, ink), oval(c, 78 + i * 57, 186, 12, 5, '#e9b93c')))
  },
  guitar: (c, W, H, r) => {
    man(c, r, 120, 190, 1.35, '#8a3f3f'), oval(c, 150, 168, 30, 20, '#d98f3a', 0.3), oval(c, 150, 168, 8, 7, '#3a2a20'), crayon(c, r, '#6a4028', [170, 160], [232, 124])
    for (let i = 0; i < 5; i++) oval(c, 225 + i * 24, 80 - (i % 2) * 24, 7, 5, '#3a3330'), crayon(c, r, '#3a3330', [231 + i * 24, 80 - (i % 2) * 24], [231 + i * 24, 48 - (i % 2) * 24])
    man(c, r, 292, 222, 0.62, '#5f6fd0', true)
  },
  kite: (c, W, H, r) => {
    for (let i = 0; i < 12; i++) crayon(c, r, '#6fae4a', [i * 34, 270], [i * 34 + 16, 236 + r() * 14])
    man(c, r, 92, 216, 1, '#3a6fb0', true), crayon(c, r, '#3a3330', [116, 172], [180, 140], [252, 74]), (c.fillStyle = '#c94a3a'), c.beginPath(), c.moveTo(262, 26), c.lineTo(296, 58), c.lineTo(254, 98), c.lineTo(226, 54), c.fill()
    crayon(c, r, '#e0a040', [254, 98], [240, 122], [262, 140], [246, 160])
  },
  bus: (c, W, H, r) => {
    slab(c, 60, 90, 250, 110, '#d9483a')
    for (let i = 0; i < 4; i++) slab(c, 78 + i * 58, 106, 42, 38, '#bfe0ee')
    for (const x of [115, 255]) oval(c, x, 204, 24, 24, '#33302e'), oval(c, x, 204, 9, 9, '#cfcac0')
    crayon(c, r, '#8b8580', [10, 232], [W - 10, 232])
  },
  garden: (c, W, H, r) => {
    for (let i = 0; i < 7; i++) crayon(c, r, '#4a9a4a', [36 + i * 48, 240], [40 + i * 48, 150 + (i % 3) * 22]), ['#d8589a', '#e9b93c', '#c4463a'].forEach((ink, j) => j === i % 3 && Array.from({ length: 6 }, (_, p) => oval(c, 40 + i * 48 + cos(p) * 15, 140 + (i % 3) * 22 + sin(p) * 15, 9, 9, ink)))
    crayon(c, r, '#e9b93c', ...Array.from({ length: 13 }, (_, i) => [308 + cos(i * 0.52) * 26, 48 + sin(i * 0.52) * 26])), crayon(c, r, '#8a5a2a', [0, 246], [W, 246])
  },
  house: (c, W, H, r) => {
    crayon(c, r, '#c4463a', [90, 230], [90, 130], [240, 130], [240, 230], [90, 230]), crayon(c, r, '#3a6fb0', [74, 134], [165, 62], [256, 134]), slab(c, 146, 168, 36, 62, '#e9b93c'), crayon(c, r, '#8a5a2a', [182, 230], [204, 222], [204, 176], [182, 168])
    man(c, r, 300, 214, 0.8, '#4a9a4a', true)
  },
  fractions: (c, W, H, r) => {
    ;[1, 0.75, 0.5].forEach((f, i) => {
      const x = 74 + i * 112
      c.fillStyle = '#e9b93c'
      c.beginPath(), c.moveTo(x, 120), c.arc(x, 120, 42, -PI / 2, -PI / 2 + TAU * f), c.fill()
      crayon(c, r, '#3a3330', ...Array.from({ length: 17 }, (_, j) => [x + cos((j / 16) * TAU) * 44, 120 + sin((j / 16) * TAU) * 44])), crayon(c, r, '#3a3330', [x, 76], [x, 164]), crayon(c, r, '#3a3330', [x - 44, 120], [x + 44, 120])
    })
    crayon(c, r, '#4a9a4a', [150, 220], [176, 244], [226, 192])
  },
  boat: (c, W, H, r) => {
    for (let i = 0; i < 9; i++) crayon(c, r, '#3a8fb0', [i * 42, 214 + (i % 2) * 8], [i * 42 + 20, 202], [i * 42 + 42, 214])
    ;(c.fillStyle = '#c4463a'), c.beginPath(), c.moveTo(90, 160), c.lineTo(274, 160), c.lineTo(240, 206), c.lineTo(122, 206), c.fill()
    crayon(c, r, '#8a5a2a', [180, 160], [180, 44]), crayon(c, r, '#e9b93c', [184, 48], [250, 144], [184, 144], [184, 48]), man(c, r, 140, 138, 0.6, '#3a6fb0', true)
  },
  lion: (c, W, H, r) => {
    for (let i = 0; i < 18; i++) crayon(c, r, i % 2 ? '#e08a2e' : '#a8541e', [120 + cos(i * 0.35) * 40, 118 + sin(i * 0.35) * 40], [120 + cos(i * 0.35) * 70, 118 + sin(i * 0.35) * 70])
    oval(c, 120, 118, 42, 42, '#e9b93c'), oval(c, 106, 108, 5, 6, '#3a3330'), oval(c, 134, 108, 5, 6, '#3a3330'), crayon(c, r, '#3a3330', [108, 132], [120, 140], [134, 130])
    oval(c, 232, 174, 66, 34, '#e9b93c'), [190, 218, 256, 284].forEach((x) => crayon(c, r, '#d99a2e', [x, 196], [x, 244])), crayon(c, r, '#d99a2e', [292, 162], [330, 120], [340, 138])
  },
  football: (c, W, H, r) => {
    for (let i = 0; i < 14; i++) crayon(c, r, '#5fae4a', [i * 28, 256], [i * 28 + 14, 240 + r() * 10])
    crayon(c, r, '#8b8580', [262, 240], [262, 96], [348, 96], [348, 240])
    for (let i = 1; i < 5; i++) crayon(c, r, '#c9ccd0', [262, 96 + i * 28], [348, 96 + i * 28])
    man(c, r, 96, 218, 1.05, '#e08a2e', true), oval(c, 196, 190, 17, 17, '#fbfbf6'), crayon(c, r, '#3a3330', ...Array.from({ length: 13 }, (_, i) => [196 + cos(i * 0.52) * 17, 190 + sin(i * 0.52) * 17]))
  },
  sweep: (c, W, H, r) => {
    man(c, r, 128, 206, 1.35, '#2f5f8a'), crayon(c, r, '#8a5a2a', [160, 176], [246, 244]), oval(c, 256, 246, 30, 10, '#d9d2bc')
    for (const [x, y] of [[300, 210], [324, 178], [278, 168], [336, 238]]) for (let i = 0; i < 4; i++) crayon(c, r, '#e9b93c', [x - cos(i * 0.785) * 11, y - sin(i * 0.785) * 11], [x + cos(i * 0.785) * 11, y + sin(i * 0.785) * 11])
    crayon(c, r, '#8b8580', [10, 258], [W - 10, 258])
  },
  hands: (c, W, H, r) => {
    for (const [x, ink, s, t] of [[118, '#a8643c', 1.25, 0.1], [246, '#d9946a', 0.8, -0.12]]) {
      oval(c, x, 176, 40 * s, 46 * s, ink)
      for (let i = 0; i < 4; i++) line(c, ink, 17 * s, [x + (i - 1.5) * 20 * s, 150], [x + (i - 1.5) * 27 * s + t * 60, 150 - (76 - abs(i - 1.4) * 12) * s])
      line(c, ink, 18 * s, [x + 28 * s * (x > 180 ? -1 : 1), 176], [x + 66 * s * (x > 180 ? -1 : 1), 140])
    }
    oval(c, 182, 60, 11, 12, '#c4463a'), oval(c, 198, 60, 11, 12, '#c4463a'), crayon(c, r, '#c4463a', [174, 66], [190, 88], [206, 66])
  },
  train: (c, W, H, r) => {
    for (const [x, ink] of [[34, '#3a6fb0'], [138, '#4a9a4a'], [242, '#c4463a']]) {
      slab(c, x, 120, 90, 72, ink), slab(c, x + 14, 134, 26, 26, '#fbf3d0'), slab(c, x + 52, 134, 26, 26, '#fbf3d0')
      for (const o of [20, 70]) oval(c, x + o, 200, 14, 14, '#33302e')
    }
    crayon(c, r, '#8b8580', [6, 216], [W - 6, 216]), slab(c, 292, 88, 16, 34, '#33302e')
    for (let i = 0; i < 4; i++) oval(c, 288 - i * 34, 70 - i * 10, 14 + i * 4, 11 + i * 3, 'rgba(140,140,150,.5)')
  },
  rainbow: (c, W, H, r) => {
    ;['#c4463a', '#e08a2e', '#e9b93c', '#4a9a4a', '#3a6fb0', '#7a5a9a'].forEach((ink, i) => crayon(c, r, ink, ...Array.from({ length: 15 }, (_, j) => [180 - cos((j / 14) * PI) * (150 - i * 13), 210 - sin((j / 14) * PI) * (150 - i * 13)])))
    man(c, r, 150, 236, 0.7, '#3a3a44'), man(c, r, 208, 236, 0.5, '#c4463a', true)
  },
  birds: (c, W, H, r) => {
    crayon(c, r, '#8a5a2a', [0, 214], [130, 196], [250, 204], [360, 180])
    for (const [x, y, ink] of [[80, 168, '#3a6fb0'], [168, 170, '#e08a2e'], [256, 164, '#c4463a']]) oval(c, x, y, 28, 20, ink), oval(c, x + 24, y - 20, 14, 13, ink), oval(c, x + 28, y - 22, 3, 3, '#1f1a18'), crayon(c, r, '#e9b93c', [x + 37, y - 20], [x + 50, y - 16]), crayon(c, r, '#3a3330', [x, y + 18], [x, y + 34])
    for (const [x, y] of [[60, 60], [130, 40], [290, 70]]) crayon(c, r, '#3a3330', [x - 18, y - 8], [x, y + 4], [x + 18, y - 8])
  },
  door: (c, W, H, r) => {
    slab(c, 126, 54, 92, 176, '#e9b93c'), crayon(c, r, '#8a5a2a', [120, 232], [120, 48], [224, 48], [224, 232]), crayon(c, r, '#8a5a2a', [120, 232], [78, 250], [78, 70], [120, 48]), oval(c, 90, 162, 5, 5, '#3a3330')
    man(c, r, 172, 208, 1, '#3a3f75', true), man(c, r, 268, 234, 0.72, '#c4463a'), man(c, r, 312, 234, 0.6, '#4a9a4a', true)
  },
  cat: (c, W, H, r) => {
    oval(c, 186, 176, 78, 48, '#e08a2e'), oval(c, 104, 132, 38, 35, '#e08a2e'), (c.fillStyle = '#e08a2e')
    for (const s of [-1, 1]) c.beginPath(), c.moveTo(104 + s * 12, 104), c.lineTo(104 + s * 34, 72), c.lineTo(104 + s * 37, 116), c.fill(), oval(c, 104 + s * 14, 128, 6, 8, '#2f6f4a'), crayon(c, r, '#3a3330', [104 + s * 12, 146], [104 + s * 58, 140])
    crayon(c, r, '#a8541e', [258, 164], [306, 124], [292, 84], [316, 66]), [150, 178, 208].forEach((x) => crayon(c, r, '#a8541e', [x, 134], [x + 5, 166])), crayon(c, r, '#8b8580', [30, 226], [330, 226])
  },
  moon: (c, W, H, r) => {
    slab(c, 0, 0, W, H, '#34457a'), oval(c, 252, 88, 48, 48, '#f3e2a0'), oval(c, 238, 80, 5, 6, '#8a7a3a'), oval(c, 264, 80, 5, 6, '#8a7a3a'), crayon(c, r, '#8a7a3a', [236, 102], [252, 112], [270, 100])
    for (let i = 0; i < 16; i++) oval(c, r() * W, r() * 160, 3.4, 3.4, '#f7edc0')
    slab(c, 40, 196, 170, 42, '#c98a5a'), oval(c, 74, 186, 26, 16, '#fbf8ef'), oval(c, 76, 178, 14, 14, '#c98a62'), crayon(c, r, '#b5506b', [92, 194], [206, 194])
  },
  van: (c, W, H, r) => {
    slab(c, 54, 92, 196, 104, '#59708c'), slab(c, 250, 128, 62, 68, '#59708c'), slab(c, 258, 136, 40, 26, '#cfe6ee')
    for (const x of [104, 262]) oval(c, x, 200, 22, 22, '#33302e'), oval(c, x, 200, 8, 8, '#cfcac0')
    oval(c, 120, 146, 22, 27, '#d98f3a'), oval(c, 120, 140, 7, 7, '#3a2a20'), crayon(c, r, '#6a4028', [120, 120], [120, 66])
    for (let i = 0; i < 3; i++) oval(c, 176 + i * 22, 146 - (i % 2) * 12, 7, 5, '#f4e6c8'), crayon(c, r, '#f4e6c8', [182 + i * 22, 146 - (i % 2) * 12], [182 + i * 22, 118 - (i % 2) * 12])
  },
  dog: (c, W, H, r) => {
    oval(c, 190, 164, 74, 36, '#8a5a34'), oval(c, 286, 128, 32, 27, '#8a5a34'), oval(c, 314, 138, 17, 11, '#a8764a'), oval(c, 328, 134, 6, 5, '#1f1a18'), oval(c, 292, 120, 4, 5, '#1f1a18'), oval(c, 268, 128, 11, 25, '#5a3620', 0.2)
    ;[140, 164, 220, 244].forEach((x) => crayon(c, r, '#8a5a34', [x, 190], [x, 236])), crayon(c, r, '#8a5a34', [120, 154], [84, 112]), crayon(c, r, '#c4463a', [262, 152], [292, 160]), man(c, r, 52, 222, 0.85, '#5a6470')
  },
  nurse: (c, W, H, r) => {
    slab(c, 176, 170, 150, 26, '#9cc0c4'), crayon(c, r, '#8b8580', [170, 224], [170, 130]), crayon(c, r, '#8b8580', [330, 224], [330, 160]), oval(c, 200, 158, 17, 15, '#c98a62'), man(c, r, 104, 208, 1.35, '#4f8f8a', true), slab(c, 88, 100, 32, 12, '#fbfbf6'), crayon(c, r, '#c4463a', [104, 101], [104, 111])
    for (const [x, ink] of [[142, '#d8589a'], [154, '#e9b93c']]) oval(c, x, 132, 9, 9, ink), crayon(c, r, '#4a9a4a', [x, 142], [148, 172])
  },
  sunflower: (c, W, H, r) => {
    crayon(c, r, '#4a9a4a', [180, 262], [176, 150]), oval(c, 144, 200, 34, 13, '#5fae4a', 0.5), oval(c, 214, 214, 34, 13, '#5fae4a', -0.5)
    for (let i = 0; i < 16; i++) oval(c, 176 + cos(i * 0.393) * 56, 100 + sin(i * 0.393) * 56, 25, 11, i % 2 ? '#e9b93c' : '#e09a2e', i * 0.393)
    oval(c, 176, 100, 38, 38, '#6a4028'), man(c, r, 300, 238, 0.6, '#4f7f8a', true), crayon(c, r, '#8a5a2a', [0, 262], [W, 262])
  },
  cake: (c, W, H, r) => {
    slab(c, 86, 148, 190, 82, '#f0c0cc'), slab(c, 112, 100, 138, 50, '#fbe9d0'), crayon(c, r, '#c4463a', [88, 178], [120, 192], [150, 176], [184, 192], [216, 176], [250, 192], [274, 178])
    for (let i = 0; i < 6; i++) slab(c, 124 + i * 21, 66, 7, 34, ['#3a6fb0', '#4a9a4a', '#d8589a'][i % 3]), oval(c, 127.5 + i * 21, 56, 6, 10, '#e9a02e')
    crayon(c, r, '#8b8580', [50, 232], [312, 232])
    for (let i = 0; i < 12; i++) oval(c, r() * W, r() * 46, 4, 4, ['#e9b93c', '#3a6fb0', '#c4463a'][i % 3])
  },
  hat: (c, W, H, r) => {
    man(c, r, 180, 230, 1.7, '#c9563a', true), oval(c, 180, 98, 66, 13, '#7a5a9a'), slab(c, 146, 42, 68, 56, '#7a5a9a'), crayon(c, r, '#e9b93c', [146, 88], [214, 88]), oval(c, 224, 40, 10, 34, '#d8589a', 0.5)
    for (const [x, y] of [[60, 80], [76, 130], [290, 90], [306, 150]]) crayon(c, r, '#e08a2e', [x - 14, y], [x + 14, y - 12])
  },
  tower: (c, W, H, r) => {
    slab(c, 112, 20, 136, 230, '#c9bfae')
    for (let f = 0; f < 6; f++) for (let i = 0; i < 3; i++) slab(c, 124 + i * 42, 32 + f * 36, 27, 21, f === 1 && i === 1 ? '#e9b93c' : '#8fb6cf')
    crayon(c, r, '#3a3330', [160, 92], [204, 92]), man(c, r, 182, 86, 0.34, '#7c8fb5', true)
    for (let i = 0; i < 5; i++) oval(c, 166 + i * 9, 96, 5, 5, i % 2 ? '#4a9a4a' : '#d8589a')
    crayon(c, r, '#4a9a4a', [0, 252], [W, 252]), man(c, r, 298, 232, 0.72, '#d9743a', true)
  },
  goat: (c, W, H, r) => {
    oval(c, 180, 158, 68, 36, '#f2ece0'), crayon(c, r, '#8b8580', ...Array.from({ length: 17 }, (_, i) => [180 + cos(i * 0.393) * 68, 158 + sin(i * 0.393) * 36])), oval(c, 272, 112, 27, 21, '#f2ece0'), crayon(c, r, '#8b8580', ...Array.from({ length: 13 }, (_, i) => [272 + cos(i * 0.524) * 27, 112 + sin(i * 0.524) * 21]))
    crayon(c, r, '#6a4028', [264, 92], [250, 60], [232, 52]), crayon(c, r, '#6a4028', [280, 92], [278, 58], [264, 44]), crayon(c, r, '#8b8580', [284, 132], [280, 158]), oval(c, 280, 108, 4, 5, '#1f1a18')
    ;[132, 156, 206, 228].forEach((x) => crayon(c, r, '#8b8580', [x, 188], [x, 238])), oval(c, 322, 128, 16, 8, '#c4463a')
    for (let i = 0; i < 12; i++) crayon(c, r, '#5fae4a', [i * 32, 262], [i * 32 + 14, 244])
  },
  round: (c, W, H, r) => {
    for (let i = 0; i < 7; i++) man(c, r, 180 + cos(i * 0.898 - 1.57) * 118, 168 + sin(i * 0.898 - 1.57) * 62, 0.62, ['#c4463a', '#3a6fb0', '#4a9a4a', '#d8589a', '#e08a2e', '#7a5a9a', '#4f8f8a'][i], i % 2)
    oval(c, 180, 176, 24, 15, '#8a5a2a'), crayon(c, r, '#4a9a4a', [180, 172], [178, 130]), oval(c, 168, 140, 12, 7, '#5fae4a', 0.5), oval(c, 190, 134, 12, 7, '#5fae4a', -0.5)
  },
  cans: (c, W, H, r) => {
    for (const [x, ink] of [[96, '#4f8fa8'], [244, '#e0a040']]) slab(c, x, 146, 66, 62, ink), crayon(c, r, ink, [x + 64, 184], [x + 96, 146], [x + 106, 152]), crayon(c, r, ink, [x + 4, 150], [x + 33, 118], [x + 62, 150]), [0, 1, 2, 3].forEach((i) => crayon(c, r, '#3a8fb0', [x + 102 + i * 6, 160 + i * 9], [x + 100 + i * 6, 172 + i * 9]))
    for (let i = 0; i < 9; i++) crayon(c, r, '#4a9a4a', [24 + i * 40, 252], [26 + i * 40, 230]), oval(c, 32 + i * 40, 230, 9, 5, '#5fae4a', -0.5)
  },
  letter: (c, W, H, r) => {
    slab(c, 70, 78, 220, 134, '#f4e4bc'), crayon(c, r, '#8a5a2a', [70, 78], [290, 78], [290, 212], [70, 212], [70, 78]), crayon(c, r, '#8a5a2a', [70, 78], [180, 156], [290, 78]), oval(c, 172, 160, 13, 13, '#c4463a'), oval(c, 190, 160, 13, 13, '#c4463a'), crayon(c, r, '#c4463a', [162, 168], [181, 194], [200, 168])
    slab(c, 250, 88, 28, 32, '#4a9a4a'), man(c, r, 36, 236, 0.75, '#4f6a8a', true)
  },
  swing: (c, W, H, r) => {
    crayon(c, r, '#8a5a2a', [70, 250], [84, 60], [250, 52]), oval(c, 80, 50, 60, 34, '#5fae4a'), oval(c, 40, 76, 36, 26, '#4a9a4a'), crayon(c, r, '#8b8580', [206, 56], [236, 190]), crayon(c, r, '#8b8580', [240, 54], [268, 184]), crayon(c, r, '#c4463a', [228, 194], [278, 184]), man(c, r, 254, 180, 0.8, '#d8589a', true), crayon(c, r, '#4a9a4a', [0, 254], [W, 254])
  },
  snail: (c, W, H, r) => {
    crayon(c, r, '#8a7a5a', [70, 214], [300, 214], [326, 176], [336, 150]), crayon(c, r, '#8a7a5a', [326, 176], [310, 148]), oval(c, 180, 150, 66, 62, '#c98a4a')
    crayon(c, r, '#6a4028', ...Array.from({ length: 30 }, (_, i) => [180 + cos(i * 0.62) * (62 - i * 2), 150 + sin(i * 0.62) * (58 - i * 1.9)]))
    for (let i = 0; i < 10; i++) crayon(c, r, '#5fae4a', [i * 38, 256], [i * 38 + 12, 230 + r() * 12])
  },
  rocket: (c, W, H, r) => {
    slab(c, 0, 0, W, H, '#e6ecf4'), oval(c, 180, 126, 32, 80, '#c9ccd4'), oval(c, 180, 104, 14, 14, '#3a6fb0'), (c.fillStyle = '#c4463a'), c.beginPath(), c.moveTo(152, 92), c.lineTo(180, 26), c.lineTo(208, 92), c.fill()
    for (const s of [-1, 1]) (c.fillStyle = '#c4463a'), c.beginPath(), c.moveTo(180 + s * 28, 150), c.lineTo(180 + s * 58, 208), c.lineTo(180 + s * 18, 196), c.fill()
    for (let i = 0; i < 5; i++) crayon(c, r, i % 2 ? '#e9b93c' : '#e08a2e', [160 + i * 10, 208], [152 + i * 14, 252]), oval(c, 40 + i * 70, 60 + (i % 2) * 70, 5, 5, '#e9b93c')
  },
  balloons: (c, W, H, r) => {
    man(c, r, 180, 240, 0.95, '#b5506b', true)
    ;[[84, 70, '#e58ab0'], [134, 44, '#e9b93c'], [190, 60, '#7d9cff'], [242, 40, '#4a9a4a'], [290, 78, '#c4463a']].forEach(([x, y, ink]) => (crayon(c, r, '#8b8580', [x, y + 30], [158, 196]), oval(c, x, y, 24, 30, ink), oval(c, x - 8, y - 10, 5, 8, 'rgba(255,255,255,.5)')))
  },
  beans: (c, W, H, r) => {
    for (let i = 0; i < 4; i++) {
      const x = 56 + i * 84
      crayon(c, r, '#8a5a2a', [x, 256], [x, 44]), crayon(c, r, '#4a9a4a', ...Array.from({ length: 12 }, (_, j) => [x + (j % 2 ? 13 : -13), 250 - j * (i === 2 ? 8 : 17)]))
      for (let j = 0; j < (i === 2 ? 3 : 7); j++) oval(c, x + (j % 2 ? 22 : -22), 236 - j * 28, 13, 7, '#5fae4a', j % 2 ? -0.5 : 0.5), j % 3 || oval(c, x + (j % 2 ? 14 : -14), 220 - j * 28, 7, 7, '#c4463a')
    }
    crayon(c, r, '#8a5a2a', [0, 258], [W, 258])
  },
}
const SKY = { day: ['#a9cdea', '#eef3f2'], dawn: ['#8fa3c9', '#f6cfa4'], dusk: ['#8d86ab', '#f3b27c'], night: ['#0e1730', '#28365c'] }
/** The world outside a side window, out of focus: roofs, trees, or a garden. */
const outside = (c, W, H, r, { sky = 'day', what = 'trees' }) => {
  const [top, low] = SKY[sky],
    dark = { day: 0, dawn: 0.28, dusk: 0.42, night: 0.86 }[sky]
  const shade = (a, b, d) => `rgb(${[a, b, d].map((v, i) => floor(v * (1 - dark) + [16, 22, 44][i] * dark)).join(',')})`
  fade(c, W, H, [[0, top], [0.62, low], [1, low]])
  c.filter = 'blur(2.4px)'
  for (let i = 0; i < 9; i++) oval(c, (i / 8) * W, H * (0.6 + r() * 0.05), W * 0.1, H * (0.07 + r() * 0.07), shade(120 + r() * 20, 140 + r() * 20, 130))
  if (what !== 'garden')
    for (let i = 0; i < 4; i++) {
      const x = W * (i * 0.29 - 0.05 + r() * 0.05), w = W * 0.25, y = H * (0.46 + r() * 0.1)
      slab(c, x, y, w, H, shade(...[[178, 120, 92], [214, 196, 166], [160, 108, 84], [198, 178, 150]][i]))
      c.fillStyle = shade(110, 68, 58)
      c.beginPath(), c.moveTo(x - 8, y), c.lineTo(x + w / 2, y - H * 0.13), c.lineTo(x + w + 8, y), c.fill()
      for (let j = 0; j < 4; j++) slab(c, x + w * (0.16 + (j % 2) * 0.44), y + H * (0.05 + floor(j / 2) * 0.16), w * 0.22, H * 0.09, dark > 0.3 && r() > 0.35 ? '#ffd58c' : shade(120, 140, 156))
    }
  c.filter = 'blur(1.3px)'
  for (let t = 0; t < (what === 'roofs' ? 1 : 3); t++) {
    const x = W * [0.16, 0.86, 0.5][t], y = H * [0.42, 0.5, 0.66][t]
    if (t < 2) line(c, shade(92, 74, 58), 9, [x, H], [x + 4, y])
    for (let i = 0; i < 300; i++) oval(c, x + (r() + r() - 1) * W * 0.24, y + (r() + r() - 1) * H * 0.22, 4 + r() * 7, 3 + r() * 5, shade(78 + r() * 46, 96 + r() * 44, 60 + r() * 26), r() * 3)
  }
  for (let i = 0; i < 70; i++) oval(c, r() * W, H * (0.9 + r() * 0.12), 18 + r() * 20, 9 + r() * 12, shade(80 + r() * 34, 98 + r() * 34, 58))
  if (what === 'garden') for (let i = 0; i < 26; i++) oval(c, r() * W, H * (0.84 + r() * 0.12), 5, 5, shade(...[[228, 130, 160], [250, 236, 210], [240, 180, 90]][i % 3]))
  c.filter = 'none'
}
const VIEWS = ['sea', 'hills', 'street', 'city', 'wheat', 'forest']
/** The views a board of postcards is made of, painted one at a time so that no frame waits for all six. */
export const views = VIEWS.map((kind, i) => () => picture(kind, i % 2))
const ART = {
  // ---------- papers with a purpose ----------
  certificate: [300, 220, (c, W, H, r, v) => {
    slab(c, 0, 0, W, H, '#f4ecd6'), (c.strokeStyle = v % 2 ? '#a8823c' : '#4a6a8a'), (c.lineWidth = 5), c.strokeRect(12, 12, W - 24, H - 24), (c.lineWidth = 1.5), c.strokeRect(20, 20, W - 40, H - 40)
    script(c, r, 74, 54, 160, 1, 20, '#3a2f28', 3), script(c, r, 52, 88, 200, 4, 14, '#6a5c4c', 1.4), oval(c, 232, 168, 17, 17, '#a8382e'), oval(c, 232, 168, 11, 11, '#c9584a'), script(c, r, 56, 172, 90, 1, 14, '#24356b', 2)
  }],
  plan: [420, 260, (c, W, H, r) => {
    slab(c, 0, 0, W, H, '#28497a')
    for (let i = 0; i < W; i += 14) line(c, 'rgba(220,235,255,.12)', 0.7, [i, 0], [i, H]), i < H && line(c, 'rgba(220,235,255,.12)', 0.7, [0, i], [W, i])
    const ink = 'rgba(232,242,255,.92)'
    for (let f = 0; f < 6; f++) for (let i = 0; i < 9; i++) (c.strokeStyle = ink), (c.lineWidth = 1.2), c.strokeRect(70 + i * 22, 200 - f * 24, 14, 15)
    line(c, ink, 2.4, [60, 222], [60, 62], [276, 62], [276, 222]), line(c, ink, 2.4, [276, 222], [276, 142], [372, 142], [372, 222], [30, 222]), script(c, r, 300, 44, 84, 3, 13, ink, 1.2)
  }],
  skyline: [640, 200, (c, W, H) => {
    c.drawImage(picture('city', 11).image, 0, -90, W, H + 150)
    slab(c, 0, 0, W, H, 'rgba(20,28,48,.12)')
  }],
  wing: [320, 220, (c, W, H, r) => {
    fade(c, W, H, [[0, '#a9c6dc'], [0.62, '#eae4d6'], [0.63, '#8fa56a'], [1, '#78905a']])
    slab(c, 30, 74, 250, 92, '#d9b894'), slab(c, 22, 66, 266, 12, '#8a8078')
    for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) slab(c, 42 + i * 26, 86 + j * 38, 17, 24, '#5f7a90')
    slab(c, 142, 124, 34, 42, '#f0e8d4'), line(c, '#c23f2c', 5, [96, 186], [224, 186]), oval(c, 160, 186, 9, 7, '#c23f2c'), grain(c, W, H, r)
  }],
  map: [640, 440, (c, W, H, r) => {
    slab(c, 0, 0, W, H, '#cfdde0')
    c.fillStyle = '#e9dfc2'
    for (const [x, y, s] of [[150, 160, 118], [250, 250, 90], [420, 130, 130], [510, 250, 110], [360, 330, 70], [96, 330, 56]]) {
      c.beginPath()
      for (let i = 0; i <= 40; i++) c.lineTo(x + cos((i / 40) * TAU) * s * (0.78 + 0.2 * sin(i * 0.9 + x) + 0.12 * sin(i * 2.3)), y + sin((i / 40) * TAU) * s * 0.72 * (0.8 + 0.2 * cos(i * 1.1 + y) + 0.1 * sin(i * 3.1)))
      c.fill()
    }
    for (let i = 0; i < 26; i++) { const x = r() * W, y = r() * H; line(c, r() > 0.5 ? 'rgba(180,90,70,.45)' : 'rgba(90,130,160,.55)', 1.4, [x, y], [x + r() * 90 - 45, y + r() * 60 - 30], [x + r() * 150 - 75, y + r() * 90 - 45]) }
    for (let i = 1; i < 6; i++) line(c, 'rgba(90,70,50,.16)', 2, [(i * W) / 6, 0], [(i * W) / 6, H])
    line(c, 'rgba(90,70,50,.16)', 2, [0, H / 2], [W, H / 2]), grain(c, W, H, r, 2400, 0.1)
  }],
  seating: [420, 300, (c, W, H, r) => {
    slab(c, 0, 0, W, H, '#f7f2ea')
    for (let i = 0; i < 6; i++) { const x = 72 + (i % 3) * 138, y = 92 + floor(i / 3) * 128; (c.strokeStyle = '#8a4a78'), (c.lineWidth = 3), c.beginPath(), c.arc(x, y, 34, 0, TAU), c.stroke(); for (let p = 0; p < 8; p++) oval(c, x + cos(p * 0.785) * 48, y + sin(p * 0.785) * 48, 7, 7, ['#e58ab0', '#7d9cff', '#8fd0c8', '#e0b060'][(i + p) % 4]) }
    script(c, r, 30, 24, 180, 1, 16, '#8a4a78', 3)
  }],
  incident: [640, 330, (c, W, H, r) => {
    slab(c, 0, 0, W, H, '#f3f5f5'), slab(c, 0, 0, W, H, 'rgba(120,150,170,.07)'), line(c, '#2f6fb0', 4, [50, 168], [590, 168])
    ;[80, 200, 270, 390, 520].forEach((x, i) => (line(c, '#2f6fb0', 4, [x, 154], [x, 182]), script(c, r, x - 34, i % 2 ? 206 : 104, 76, 3, 15, i === 2 ? '#c23f2c' : '#3a4450', 2.2)))
    ;(c.strokeStyle = '#c23f2c'), (c.lineWidth = 4), c.beginPath(), c.ellipse(274, 122, 62, 38, 0, 0, TAU), c.stroke(), script(c, r, 40, 34, 200, 1, 22, '#3a4450', 3.4)
    for (let i = 0; i < 12; i++) line(c, 'rgba(90,110,130,.10)', 22, [r() * W, 250 + r() * 60], [r() * W, 250 + r() * 60])
  }],
  sketch: [560, 330, (c, W, H, r) => {
    slab(c, 0, 0, W, H, '#eff2f2')
    const ink = '#22506a'
    for (const [x, y, w, h] of [[40, 60, 110, 60], [220, 40, 120, 64], [220, 170, 120, 60], [420, 104, 104, 66]]) (c.strokeStyle = ink), (c.lineWidth = 3.4), c.strokeRect(x, y, w, h), script(c, r, x + 14, y + 24, w - 30, 2, 15, ink, 2)
    line(c, '#3c8a5a', 3, [150, 90], [220, 72]), line(c, '#3c8a5a', 3, [150, 100], [220, 196]), line(c, '#c23f2c', 3, [340, 72], [420, 126]), line(c, '#c23f2c', 3, [340, 200], [420, 150]), script(c, r, 40, 270, 160, 2, 18, '#c23f2c', 2.4)
  }],
  // Eleven lines, and over them the empty one for a name.
  eleven: [560, 340, (c, W, H, r) => {
    slab(c, 0, 0, W, H, '#e6eaea'), slab(c, 0, 0, W, H, 'rgba(120,150,170,.08)')
    ;(c.strokeStyle = '#c23f2c'), (c.lineWidth = 3.6), c.beginPath(), c.ellipse(152, 38, 124, 24, -0.02, 0, TAU), c.stroke(), line(c, '#3a4450', 2.4, [48, 48], [256, 47])
    for (let i = 0; i < 11; i++) {
      const y = 84 + i * 21, x = 60 + [0, 1, 1, 2, 2, 3, 2, 1, 1, 1, 0][i] * 22
      script(c, r, 30, y, 12, 1, 8, '#8a969e', 1.6), script(c, r, x, y, 70 + r() * 130, 1, 9, ['#22506a', '#22506a', '#3c8a5a'][i % 3], 2.6)
    }
    line(c, '#c23f2c', 3, [330, 188], [306, 188], [316, 180]), script(c, r, 342, 172, 170, 3, 19, '#c23f2c', 2.4)
    for (let i = 0; i < 6; i++) line(c, 'rgba(90,110,130,.10)', 18, [340 + r() * 160, 40 + r() * 80], [340 + r() * 160, 40 + r() * 80])
  }],
  // One month on a wall calendar, most of it crossed through, one day ringed.
  month: [260, 330, (c, W, H, r, v) => {
    slab(c, 0, 0, W, H, '#ece6d8'), slab(c, 0, 0, W, 96, ['#7f9a5c', '#5f7f9a', '#b98a5a', '#8a6f8f'][v % 4]), oval(c, 190, 40, 22, 22, '#f0d79a'), line(c, 'rgba(255,255,255,.5)', 5, [0, 78], [70, 50], [130, 74], [200, 58], [260, 80])
    for (let i = 0; i <= 7; i++) line(c, '#9a9384', 1.2, [18 + i * 32, 118], [18 + i * 32, 308])
    for (let i = 0; i <= 5; i++) line(c, '#9a9384', 1.2, [18, 118 + i * 38], [242, 118 + i * 38])
    for (let i = 2; i < 33; i++) {
      const x = 18 + (i % 7) * 32, y = 118 + floor(i / 7) * 38
      script(c, r, x + 4, y + 10, 9, 1, 7, '#4a4540', 1.6), i < 17 && line(c, 'rgba(60,70,90,.55)', 2, [x + 6, y + 32], [x + 27, y + 14])
    }
    ;(c.strokeStyle = '#c23f2c'), (c.lineWidth = 3.6), c.beginPath(), c.ellipse(18 + 3.5 * 32, 118 + 2.5 * 38, 19, 20, 0.2, 0, TAU), c.stroke()
  }],
  growth: [90, 500, (c, W, H, r) => {
    fade(c, W, H, [[0, '#f0d9a4'], [1, '#e9c27a']])
    for (let i = 0; i < 25; i++) line(c, '#6a4a2a', i % 5 ? 1.4 : 3, [0, 14 + i * 19.5], [i % 5 ? 18 : 34, 14 + i * 19.5])
    ;[440, 390, 344, 300, 262, 226, 190, 158, 122].forEach((y, i) => (line(c, ['#3a6fb0', '#c4463a', '#4a9a4a'][i % 3], 2.6, [36, y], [82, y - 1]), script(c, r, 44, y - 8, 34, 1, 8, '#4a4040', 1.3)))
  }],
  stars: [512, 320, (c, W, H, r) => {
    slab(c, 0, 0, W, H, '#27345e')
    for (let i = 0; i < 60; i++) oval(c, r() * W, r() * H, 1.5 + r() * 2, 1.5 + r() * 2, '#f1e1ae')
    oval(c, 390, 96, 52, 52, '#f4e3ac'), oval(c, 414, 82, 44, 44, '#27345e')
    ;(c.fillStyle = '#3d5290'), c.beginPath(), c.moveTo(0, 320), c.quadraticCurveTo(140, 190, 280, 280), c.quadraticCurveTo(400, 220, 512, 270), c.lineTo(512, 320), c.fill()
    man(c, r, 168, 252, 0.9, '#e9b93c', true)
  }],
  weddings: [512, 360, (c, W, H, r) => {
    slab(c, 0, 0, W, H, '#b98f64'), grain(c, W, H, r, 4200, 0.16)
    for (let i = 0; i < 15; i++) {
      c.save()
      c.translate(56 + (i % 5) * 100, 64 + floor(i / 5) * 116), c.rotate((r() - 0.5) * 0.2)
      slab(c, -38, -48, 76, 96, '#f8f4ea')
      c.beginPath(), c.rect(-32, -42, 64, 66), c.clip(), c.translate(-32, -42)
      snap(c, 64, 66, r, { where: ['garden', 'steps', 'stage', 'sea', 'room'][i % 5], who: [[1, '#23262e', '#2a1f1a'], [0.95, '#fbf7f0', ['#6a4a2a', '#2a1f1a', '#b98a4a'][i % 3], 1]], skin: ['#d0a07c', '#a9744e', '#7a5038'][(i * 2) % 3], worn: 0.04 + (i % 4) * 0.07 })
      c.restore()
      oval(c, 56 + (i % 5) * 100, 22 + floor(i / 5) * 116, 4, 4, ['#d23b2e', '#2f6fc0', '#f0c22e'][i % 3])
    }
  }],
  gig: [200, 290, (c, W, H, r) => {
    fade(c, W, H, [[0, '#d9a84a'], [1, '#b0503a']]), oval(c, 100, 176, 46, 40, '#4a2418'), oval(c, 100, 126, 34, 30, '#4a2418'), slab(c, 94, 20, 12, 110, '#4a2418'), oval(c, 100, 158, 13, 13, '#d9a84a'), slab(c, 18, 236, 164, 16, '#f4e6c8'), slab(c, 44, 260, 112, 8, '#f4e6c8'), grain(c, W, H, r, 1500, 0.12)
  }],
  poster: [240, 330, (c, W, H, r, v) => {
    const ink = ['#4f7f6a', '#3f6f8a', '#b5654a', '#7a5a8a'][v % 4], kind = v % 3
    slab(c, 0, 0, W, H, ['#eef0e6', '#f4ece0', '#e9f0f2'][kind])
    // Wash your hands; walk with somebody; drink some water.
    if (kind === 0) for (const s of [-1, 1]) oval(c, 120 + s * 32, 120, 28, 44, '#d9a47c', s * 0.4), [0, 1, 2, 3].forEach((i) => line(c, '#d9a47c', 11, [120 + s * (22 + i * 8), 90], [120 + s * (4 + i * 13), 46 + i * 5])), oval(c, 120 + s * 50, 52, 9, 9, 'rgba(120,180,210,.7)')
    else if (kind === 1) man(c, r, 86, 176, 1.7, ink), man(c, r, 156, 176, 1.5, '#d98a3a'), line(c, '#9a8a6a', 5, [24, 206], [216, 206])
    else (c.fillStyle = 'rgba(120,180,214,.55)'), c.beginPath(), c.moveTo(78, 76), c.lineTo(162, 76), c.lineTo(150, 192), c.lineTo(90, 192), c.fill(), line(c, '#7f98a4', 5, [70, 44], [92, 196], [148, 196], [170, 44]), oval(c, 120, 76, 41, 8, '#cfe6f0')
    slab(c, 0, 216, W, 34, ink), script(c, r, 24, 270, 190, 3, 17, '#54606c', 2)
  }],
  school: [240, 330, (c, W, H, r) => {
    fade(c, W, H, [[0, '#e9b04a'], [1, '#d9743a']]), slab(c, 42, 128, 156, 92, '#f8f0dc'), slab(c, 116, 128, 7, 92, '#cdbf9e'), script(c, r, 54, 150, 52, 4, 15, '#5a5048', 1.6), script(c, r, 134, 150, 52, 4, 15, '#5a5048', 1.6), oval(c, 120, 72, 32, 32, '#fbe7a8'), slab(c, 24, 256, 192, 16, '#4a2a20'), slab(c, 52, 284, 136, 9, '#4a2a20')
  }],
  scales: [320, 320, (c, W, H, r) => {
    slab(c, 0, 0, W, H, '#3a2417'), oval(c, 160, 160, 146, 146, '#9a7636'), oval(c, 160, 160, 134, 134, '#4a2e1c')
    const g = '#d6ae5c'
    line(c, g, 8, [160, 62], [160, 246]), line(c, g, 7, [84, 104], [236, 104]), line(c, g, 9, [118, 250], [202, 250])
    for (const x of [84, 236]) line(c, g, 3, [x - 30, 176], [x, 104], [x + 30, 176]), (c.fillStyle = g), c.beginPath(), c.arc(x, 176, 32, 0, PI), c.fill()
    grain(c, W, H, r, 1600, 0.1)
  }],
  judge: [220, 290, (c, W, H, r) => {
    const t = floor(r() * 3)
    fade(c, W, H, [[0, ['#4a3a2c', '#38423c', '#4c3430'][t]], [1, '#231a14']]), c.filter = 'blur(1px)'
    ;(c.fillStyle = '#16151a'), c.beginPath(), c.moveTo(20, 290), c.quadraticCurveTo(36, 176, 110, 168), c.quadraticCurveTo(184, 176, 200, 290), c.fill()
    slab(c, 96, 172, 28, 46, '#ece6da'), slab(c, 95, 146, 30, 34, ['#b98a66', '#8a5c40', '#c69c7c'][t]), oval(c, 110, 116, 35, 45, ['#b98a66', '#8a5c40', '#c69c7c'][t]), (c.fillStyle = ['#c9c4bc', '#4a4542', '#8a7f74'][t]), c.beginPath(), c.ellipse(110, 98, 39, 40, 0, PI, TAU), c.fill()
    for (const s of [-1, 1]) oval(c, 110 + s * 13, 112, 4, 2.6, '#2a1d16'), line(c, 'rgba(60,36,24,.6)', 3, [110 + s * 7, 103], [110 + s * 20, 103])
    line(c, 'rgba(70,40,26,.55)', 3, [110, 112], [106, 128], [112, 129]), line(c, 'rgba(110,56,44,.8)', 3, [98, 140], [122, 140]), (c.filter = 'none'), grain(c, W, H, r, 1600, 0.08)
  }],
  cities: [560, 380, (c, W, H, r) => {
    // Postcards and notes from people who once needed a bed, each from somewhere else.
    slab(c, 0, 0, W, H, '#8d6a48'), grain(c, W, H, r, 5000, 0.18)
    for (let i = 0; i < 17; i++) {
      c.save(), c.translate(62 + (i % 6) * 88, 62 + floor(i / 6) * 122 + r() * 14), c.rotate((r() - 0.5) * 0.28), slab(c, -41, -30, 82, 60, '#f6efdf')
      if (i % 4 === 3) script(c, r, -32, -16, 62, 3, 13, '#24356b', 1.6)
      else c.drawImage(picture(VIEWS[(i * 5) % 6], i % 2).image, -37, -26, 74, 52)
      c.restore(), oval(c, 62 + (i % 6) * 88, 38 + floor(i / 6) * 122, 4, 4, ['#d23b2e', '#e0b13c', '#3c8a5a'][i % 3])
    }
  }],
  names: [420, 300, (c, W, H, r, v) => {
    slab(c, 0, 0, W, H, '#f2f5f3'), slab(c, 0, 0, W, 34, v % 2 ? '#4f7f8a' : '#7a5a6a')
    for (let i = 0; i < (v % 2 ? 7 : 4); i++) line(c, '#c9d3d1', 2, [14, 66 + i * 33], [406, 66 + i * 33]), slab(c, 20, 46 + i * 33, 20, 14, ['#d9654a', '#e0b040', '#4f8fa8'][i % 3]), script(c, r, 58, 55 + i * 33, 130, 1, 17, '#24356b', 2.4), i % 2 || script(c, r, 236, 55 + i * 33, 150, 1, 15, '#3c8a5a', 2)
  }],
  tapestry: [640, 420, (c, W, H, r) => {
    slab(c, 0, 0, W, H, '#5a2a30'), slab(c, 18, 18, W - 36, H - 36, '#d9c394'), slab(c, 28, 28, W - 56, H - 56, '#2f3f5c')
    for (let i = 0; i < 22; i++) for (const y of [48, H - 48]) c.save(), c.translate(54 + i * 25.4, y), c.rotate(PI / 4), slab(c, -8, -8, 16, 16, i % 2 ? '#c9853e' : '#a8433a'), c.restore()
    for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) { const x = 74 + i * 62, y = 108 + j * 68; for (let p = 0; p < 6; p++) oval(c, x + cos(p * 1.047) * 13, y + sin(p * 1.047) * 13, 9, 6, (i + j) % 2 ? '#b8545a' : '#d9a04a', p * 1.047); oval(c, x, y, 6, 6, '#efe0b8') }
    for (let y = 0; y < H; y += 3) slab(c, 0, y, W, 1, 'rgba(15,10,10,.16)')
    grain(c, W, H, r, 9000, 0.1)
  }],
  playbill: [220, 300, (c, W, H, r) => {
    slab(c, 0, 0, W, H, '#f0dcb4'), slab(c, 12, 12, W - 24, 48, '#a8382e'), oval(c, 80, 140, 40, 46, '#fbf4e2'), oval(c, 142, 160, 40, 46, '#23262e')
    ;(c.strokeStyle = '#23262e'), (c.lineWidth = 5), c.beginPath(), c.arc(80, 146, 20, 0.3, PI - 0.3), c.stroke(), (c.strokeStyle = '#f0dcb4'), c.beginPath(), c.arc(142, 190, 18, PI + 0.4, -0.4), c.stroke()
    for (const [x, y, ink] of [[64, 126, '#23262e'], [96, 126, '#23262e'], [127, 148, '#f0dcb4'], [158, 148, '#f0dcb4']]) oval(c, x, y, 6, 4, ink)
    script(c, r, 34, 232, 156, 3, 18, '#7a3a30', 2.4)
  }],
  route: [300, 200, (c, W, H, r) => {
    slab(c, 0, 0, W, H, '#e7ecdc'), slab(c, 0, 128, W, 26, '#b9d3dc')
    for (let i = 0; i < 7; i++) line(c, '#fbfaf4', 6, [r() * W, 0], [r() * W, H])
    line(c, '#c23f2c', 4, [30, 170], [92, 116], [150, 98], [206, 52], [266, 34]), oval(c, 30, 170, 7, 7, '#c23f2c'), oval(c, 266, 34, 7, 7, '#24356b')
  }],
}
// ---------- each home's own ----------
// Prints of the same kind hang in several lives, as they do in the world, but never the same print: each home has its own
// crop, light and one thing in the view that only it has. The strokes beneath are painted once (picture()).
const LIVES = ['ana', 'peter', 'tomas', 'samuel', 'nina', 'esther', 'david', 'ibrahim', 'ben', 'julia', 'olga', 'rosa']
let whose = ''
/** Whose walls are being hung. Set before each piece, for two places can be built in turns. */
export const hangFor = (life) => (whose = life)
const dab = (c, r, x, y, w, h, ink, n = 26) => {
  for (let i = 0; i < n; i++) (c.globalAlpha = 0.8), oval(c, x + (r() - 0.5) * w, y + (r() - 0.5) * h, 3 + r() * 5, 1.5 + r() * 2.5, ink, r() * 3)
  c.globalAlpha = 1
}
const cottage = (c, r, x, y, s, wall, roof) => (dab(c, r, x, y, 46 * s, 26 * s, wall, 60), (c.fillStyle = roof), c.beginPath(), c.moveTo(x - 30 * s, y - 12 * s), c.lineTo(x - 14 * s, y - 34 * s), c.lineTo(x + 18 * s, y - 34 * s), c.lineTo(x + 32 * s, y - 12 * s), c.fill(), slab(c, x - 4 * s, y - 2 * s, 8 * s, 14 * s, '#4a3a30'))
const tree = (c, r, x, y, s, a, b) => (line(c, '#4a3828', 5 * s, [x, y], [x + 2, y - 40 * s]), dab(c, r, x, y - 58 * s, 52 * s, 44 * s, a, 60), dab(c, r, x - 8 * s, y - 64 * s, 34 * s, 26 * s, b, 26))
/** Something only this print shows: [painter] by kind, taken in turn. Canvas 360 by 257. */
const MARKS = {
  hills: [
    (c, r) => cottage(c, r, 96, 150, 1.1, '#efe2c8', '#9a4a34'), (c, r) => tree(c, r, 270, 208, 1.7, '#5f7a3a', '#a8a24a'), (c, r) => { for (let i = 0; i < 11; i++) oval(c, 70 + i * 22 + r() * 8, 184 + r() * 36, 9, 6, '#f4efe2'), oval(c, 78 + i * 22, 182 + r() * 30, 3, 3, '#3a3330') },
    (c) => (line(c, '#e6d3a2', 15, [196, 257], [170, 214], [214, 178], [190, 152]), line(c, '#e6d3a2', 7, [190, 152], [206, 132])), (c, r) => { for (let i = 0; i < 5; i++) tree(c, r, 40 + i * 30, 200 - i * 9, 1 - i * 0.12, '#34503a', '#5f7a4a') }, (c, r) => (oval(c, 232, 204, 74, 17, '#8fb6cf'), dab(c, r, 232, 204, 120, 18, '#cfe2ea', 20)),
  ],
  sea: [
    (c) => ((c.fillStyle = '#f7f0e2'), c.beginPath(), c.moveTo(100, 132), c.lineTo(100, 62), c.lineTo(146, 126), c.fill(), (c.fillStyle = '#d9743a'), c.beginPath(), c.moveTo(94, 130), c.lineTo(94, 76), c.lineTo(68, 126), c.fill(), (c.fillStyle = '#5a3a2a'), c.beginPath(), c.moveTo(62, 134), c.lineTo(148, 134), c.lineTo(132, 150), c.lineTo(76, 150), c.fill()),
    (c, r) => (dab(c, r, 300, 126, 150, 40, '#7a7a62', 90), slab(c, 282, 52, 17, 62, '#f4efe2'), slab(c, 282, 72, 17, 12, '#b8433a'), slab(c, 280, 42, 21, 11, '#3a4450')), (c) => { for (const [x, y, s] of [[90, 50, 1], [130, 38, 0.7], [162, 62, 0.8], [226, 34, 0.6]]) line(c, '#f7f5ee', 3.5 * s, [x - 17 * s, y - 6 * s], [x - 7 * s, y - 8 * s], [x, y], [x + 7 * s, y - 8 * s], [x + 17 * s, y - 6 * s]) },
    (c, r) => { for (let i = 0; i < 9; i++) line(c, '#7a5a40', 7, [60 + i * 24, 257 - i * 9], [60 + i * 24, 214 - i * 10]); line(c, '#8f6c4c', 7, [40, 222], [262, 132]) }, (c, r) => { for (let i = 0; i < 26; i++) line(c, i % 2 ? '#a9a05a' : '#7f8a4a', 3, [r() * 170, 257], [r() * 190, 176 + r() * 40]) }, (c, r) => (dab(c, r, 180, 96, 50, 12, '#f9dfa8', 30), Array.from({ length: 12 }, (_, i) => line(c, '#fbe6b4', 3, [180 - 10 - i * 2.4, 116 + i * 7], [180 + 10 + i * 2.4, 116 + i * 7]))),
  ],
  wheat: [
    (c, r) => cottage(c, r, 82, 118, 0.9, '#a8433a', '#5a4a42'), (c, r) => { for (let i = 0; i < 30; i++) oval(c, r() * 360, 170 + r() * 80, 5, 4, '#c4382c') }, (c, r) => [0, 1, 2].forEach((i) => dab(c, r, 270 + i * 22, 84, 11, 78, '#3f5f3a', 40)),
    (c) => (line(c, '#c9a35a', 22, [180, 257], [186, 190], [200, 124]), line(c, '#b08a48', 3, [164, 257], [178, 190], [196, 124])), (c, r) => { for (let i = 0; i < 4; i++) oval(c, 70 + i * 62, 172 + (i % 2) * 24, 21, 16, '#c08a34'), oval(c, 66 + i * 62, 168 + (i % 2) * 24, 13, 9, '#ecc66a') }, (c, r) => tree(c, r, 96, 140, 1.4, '#4f7048', '#8a9a50'),
  ],
  forest: [
    (c, r) => cottage(c, r, 210, 150, 0.7, '#6a4a34', '#3a2a22'), (c, r) => { for (let i = 0; i < 7; i++) line(c, '#ece6d6', 8 - (i % 3) * 2, [22 + i * 52, 210], [28 + i * 52, 0]), [0, 1, 2, 3, 4].forEach((j) => line(c, '#3a3330', 2.4, [20 + i * 52, 30 + j * 38], [27 + i * 52, 32 + j * 38])) },
    (c) => { for (let i = 0; i < 5; i++) (c.fillStyle = 'rgba(255,240,180,.15)'), c.beginPath(), c.moveTo(210 + i * 24, 0), c.lineTo(230 + i * 24, 0), c.lineTo(90 + i * 46, 257), c.lineTo(50 + i * 46, 257), c.fill() }, (c, r) => (oval(c, 196, 214, 92, 20, '#6f8f9a'), dab(c, r, 196, 212, 140, 16, '#c3d3c4', 24)), (c, r) => { for (let i = 0; i < 60; i++) oval(c, r() * 360, 196 + r() * 60, 4, 3, i % 3 ? '#7a7fc0' : '#a99bd8') }, (c, r) => { for (let i = 0; i < 70; i++) oval(c, r() * 360, r() * 150, 7, 5, ['#d98a34', '#c4562c', '#e0b04a'][i % 3], r() * 3) },
  ],
  street: [
    (c) => { for (const x of [74, 292]) line(c, '#2a2a30', 5, [x, 210], [x, 92]), oval(c, x, 86, 9, 12, '#ffe6a4') }, (c) => { for (let i = 0; i < 6; i++) slab(c, 22 + i * 15, 132, 15, 24, i % 2 ? '#f0e6d4' : '#b8433a') }, (c) => (line(c, '#3a3330', 2, [40, 60], [180, 82], [330, 50]), Array.from({ length: 9 }, (_, i) => slab(c, 58 + i * 30, 66 + sin(i * 0.4) * 12, 16, 22, ['#f0e6d4', '#8fb0c8', '#d98a6a'][i % 3]))),
    (c) => (oval(c, 210, 182, 13, 13, 'rgba(0,0,0,0)'), line(c, '#22262e', 10, [206, 196], [206, 158]), oval(c, 206, 146, 27, 12, '#c4463a')), (c, r) => { for (let i = 0; i < 40; i++) line(c, 'rgba(226,236,244,.45)', 1.6, [i * 9 + r() * 6, r() * 200], [i * 9 - 5, 30 + r() * 220]) }, (c, r) => tree(c, r, 66, 220, 1.9, '#6a8a44', '#b0b45a'),
  ],
  fruit: [
    (c) => (slab(c, 262, 78, 30, 96, '#2f5a3a'), slab(c, 271, 46, 12, 36, '#2f5a3a'), slab(c, 266, 112, 22, 28, '#efe2c4')), (c, r) => { for (let i = 0; i < 16; i++) oval(c, 76 + (i % 4) * 14 + floor(i / 4) * 4, 146 + floor(i / 4) * 13, 9, 9, i % 3 ? '#5a3a6a' : '#7a5a8a') }, (c) => (line(c, '#c9ccd0', 5, [54, 206], [128, 190]), line(c, '#5a3a24', 9, [128, 190], [168, 182])),
    (c) => (oval(c, 86, 180, 34, 19, '#e6c23c', -0.2), oval(c, 80, 174, 12, 6, '#f6e69a', -0.2)), (c) => (slab(c, 60, 96, 46, 82, '#7fa0c8'), oval(c, 83, 96, 23, 7, '#5f80a8'), line(c, '#7fa0c8', 7, [104, 112], [124, 130], [106, 154])), (c, r) => { for (let i = 0; i < 9; i++) oval(c, 60 + i * 9, 80 - sin(i * 0.7) * 22, 10, 5, '#5f7a3a', i), oval(c, 60 + i * 9, 74 - sin(i * 0.7) * 22, 8, 8, i % 2 ? '#e58a9a' : '#f4e0d8') },
  ],
}
MARKS.city = MARKS.street
const paintingOf = (kind, n, v) => (c, W, H, r) => {
  if (kind === 'leaf') return leaves(c, W, H, r, n, v)
  if (kind === 'abstract') return shapes(c, W, H, r)
  const s = 0.72 + r() * 0.26,
    x = r() * (1 - s),
    y = (1 - s) * 0.6,
    flip = (v + n) % 2
  c.save()
  if (flip) c.translate(W, 0), c.scale(-1, 1)
  c.filter = `hue-rotate(${floor((r() - 0.5) * 30)}deg) saturate(${(0.8 + r() * 0.4).toFixed(2)}) brightness(${(0.9 + r() * 0.18).toFixed(2)})`
  c.drawImage(picture(kind, n % 2).image, 512 * x, 366 * y, 512 * s, 366 * s, 0, 0, W, H)
  c.restore()
  const marks = MARKS[kind]
  marks?.[(v * 5 + n) % marks.length](c, r)
  grain(c, W, H, r, 900, 0.08)
}
/** Pressed plants, a different one in each frame. */
const leaves = (c, W, H, r, n, v) => {
  const kind = (v + n) % 6, ink = [['#5b7f5a', '#7f9a6a'], ['#4f7a72', '#7fa89a'], ['#8a7a3f', '#b0a05a'], ['#8a5a4a', '#b98a6a']][(v * 3 + n) % 4]
  slab(c, 0, 0, W, H, ['#f2efe3', '#eef1ea', '#f4ecdf'][v % 3])
  const stems = kind % 3 === 0 ? 1 : kind % 3 === 1 ? 3 : 2
  for (let s = 0; s < stems; s++) {
    const x = (W * (s + 0.5)) / stems, k = stems === 1 ? 1.7 : 1
    line(c, ink[0], 3, [x, H * 0.92], [x + 6 - s * 6, H * 0.5], [x + 3, H * 0.12])
    for (let l = 0; l < 12; l++) {
      const side = l % 2 ? 1 : -1, y = H * (0.82 - l * 0.056), size = 30 * k * sin(((l + 2) / 15) * PI)
      if (kind < 2) oval(c, x + side * size * 0.6, y, size * 0.6, 4 + size * 0.09, ink[l % 2], -side * 0.6)
      else if (kind === 2) oval(c, x + side * size * 0.45, y, size * 0.42, size * 0.36, ink[l % 2])
      else if (kind === 3) for (let j = 1; j < 6; j++) line(c, ink[l % 2], 2.6, [x, y], [x + side * j * size * 0.2, y - j * size * 0.13]), oval(c, x + side * j * size * 0.2, y - j * size * 0.13, 4, 2.6, ink[l % 2], side)
      else if (kind === 4) line(c, ink[0], 2, [x, y], [x + side * size * 0.8, y - size * 0.5]), oval(c, x + side * size * 0.8, y - size * 0.5, 6 * k, 6 * k, l % 3 ? ink[1] : '#c98a8a')
      else l < 7 ? oval(c, x + side * size * 0.6, y, size * 0.66, 7, ink[l % 2], -side * 0.9) : Array.from({ length: 7 }, (_, j) => oval(c, x + cos(j * 0.9) * 19, H * 0.17 + sin(j * 0.9) * 19, 12, 7, '#d9a45a', j * 0.9))
    }
  }
  grain(c, W, H, r, 900, 0.05)
}
const shapes = (c, W, H, r) => {
  slab(c, 0, 0, W, H, '#efe7da')
  const inks = ['#d9654a', '#2f4f6a', '#e3b04b', '#8fa89a', '#b5506b', '#1f2430']
  for (let i = 0, o = floor(r() * 6); i < 6; i++) (c.globalAlpha = 0.93), (c.fillStyle = inks[(i + o) % 6]), c.beginPath(), c.arc(50 + r() * (W - 100), 50 + r() * (H - 100), i === 5 ? 20 : 34 + r() * 48, i % 2 ? PI : 0, i % 2 ? TAU : TAU + 0.1), c.fill()
  c.globalAlpha = 1
  line(c, '#1f2430', 3, [30, H * (0.6 + r() * 0.25)], [W - 30, H * (0.6 + r() * 0.25)]), grain(c, W, H, r, 1500)
}
// The child's drawing, the snapshot and the card that turn up on this person's shelves and boards.
const SMALL = {
  ana: ['table', 'room', [[0.92, '#9a4a3a', GREY_HAIR, 1], [0.7, '#3a6fb0', DARK_HAIR]], 'hills'], peter: ['dog', 'steps', [[1, '#3a4450', GREY_HAIR], [0.62, '#b04a3a', '#a8784a']], 'city'], tomas: ['guitar', 'stage', [[1, '#8a3f3f', DARK_HAIR], [0.7, '#e0a040', DARK_HAIR, 1]], 'street'],
  samuel: ['bus', 'street', [[1, '#2f5a7a', DARK_HAIR], [0.66, '#d9743a', DARK_HAIR]], 'sea'], nina: ['balloons', 'stage', [[0.96, '#e58ab0', DARK_HAIR, 1], [1, '#23262e', DARK_HAIR], [0.94, '#e0b060', '#a8784a', 1]], 'street'], esther: ['nurse', 'garden', [[0.95, '#4f7f8a', DARK_HAIR, 1], [0.9, '#e6c25a', DARK_HAIR, 1]], 'wheat'],
  david: ['rocket', 'steps', [[0.95, '#7a5a78', GREY_HAIR, 1], [1.02, '#3f6f7d', DARK_HAIR]], 'forest'], ibrahim: ['house', 'street', [[1, '#5a3b2a', GREY_HAIR], [0.95, '#3f6a5a', DARK_HAIR]], 'city'], ben: ['snail', 'garden', [[1, '#5a6b55', '#a8784a'], [0.94, '#8a7fae', '#9a6a3a', 1]], 'forest'],
  julia: ['cake', 'room', [[0.96, '#c9563a', '#7a4a2a', 1], [1, '#33405a', DARK_HAIR]], 'fruit'], olga: ['tower', 'sea', [[0.8, '#7c8fb5', '#a8784a', 1], [0.74, '#c98a8a', '#a8784a', 1]], 'sea'], rosa: ['garden', 'garden', [[0.9, '#c98bb0', DARK_HAIR, 1], [0.6, '#e0a040', DARK_HAIR], [0.56, '#4f8fa8', DARK_HAIR, 1]], 'hills'],
}
const TONES = { ana: '#b98058', peter: '#d3a582', tomas: '#cf9c76', samuel: '#6a4530', nina: '#c08a66', esther: '#8a5a40', david: '#d9ac8a', ibrahim: '#a8744c', ben: '#d6aa8a', julia: '#dcb090', olga: '#dcb394', rosa: '#a06c4a' }
/** The small sheet of that name, as it is in this life; null where every copy is alike (a rota, a notice). */
export const ownSheet = (life, name) => {
  const s = SMALL[life]
  if (!s || !['drawing', 'snapshot', 'postcard'].includes(name)) return null
  const was = whose
  whose = life
  const m = name === 'drawing' ? art('drawn:' + s[0]) : name === 'snapshot' ? art(`snap:${life}:shelf`, {}, { where: s[1], who: s[2], skin: TONES[life], worn: 0.12 }) : art(s[3] + ':9')
  whose = was
  return m
}
/** A material carrying one picture. Names: 'snap:…' for a photograph, 'drawn:…' for a child's drawing, 'view:sky:what', a painting's kind, or ART. */
export function art(name, more = {}, given) {
  const [kind, a, b] = name.split(':')
  const life = whose, v = max(0, LIVES.indexOf(life))
  const as = (W, H, draw) => print('wall ' + (kind === 'view' ? '' : life + ' ') + name + (more.roughness ?? ''), () => {
    const t = paint(W, H, (c) => draw(c, W, H, seeded(kind === 'view' ? name : life + name), v))
    t.anisotropy = 8
    return t
  }, { color: 0xd6d1c7, roughness: 0.72, ...more }) // paper and canvas, never whiter than a lamp beside them allows
  if (kind === 'snap') return as(300, 220, (c, W, H, r) => snap(c, W, H, r, given))
  if (kind === 'drawn') return as(360, 280, (c, W, H, r) => (slab(c, 0, 0, W, H, '#fbf8ef'), DRAWN[a](c, W, H, r)))
  if (kind === 'view') return as(420, 480, (c, W, H, r) => outside(c, W, H, r, { sky: a, what: b }))
  if (ART[kind]) return as(...ART[kind])
  return as(360, 257, paintingOf(kind, +(a ?? 1), v))
}
