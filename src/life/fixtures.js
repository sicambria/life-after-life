import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { paint } from '../base.js'
import { piece, surface } from '../shared/store.js'
import { ownSheet } from './pictures.js'
import { preset } from './presets.js'

// [INVENTED] Furniture and wall dressing for the life glimpses. `fixture(type, ctx)` builds one piece with
// its origin on the floor and its front toward +z; `DRESSING(ctx)` proposes what hangs on the free walls.
// Every part is baked into one mesh per material: UVs are in metres and colour lives in the vertices, so a dozen
// shared materials dress every room. Geometry belongs to the fixture and may be disposed; materials are shared.
const { sin, cos, abs, max, min, PI, hypot, floor: whole, round } = Math
const mix = T.MathUtils.lerp,
  clamp = T.MathUtils.clamp,
  ease = T.MathUtils.smoothstep
const kept = new Map()
export const once = (key, make) => (kept.has(key) || kept.set(key, make()), kept.get(key))
export function seeded(text) {
  let a = 2166136261
  for (const c of String(text)) a = Math.imul(a ^ c.charCodeAt(0), 16777619)
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const spot = (x, y) => {
  const n = sin(x * 127.1 + y * 311.7) * 43758.5453
  return n - whole(n)
}
export const noise = (x, y) => {
  const i = whole(x),
    j = whole(y),
    u = ease(x - i, 0, 1),
    v = ease(y - j, 0, 1)
  return mix(mix(spot(i, j), spot(i + 1, j), u), mix(spot(i, j + 1), spot(i + 1, j + 1), u), v) * 2 - 1
}

// ---------- who lives here ----------
const HOMES = {
  ana: { wood: 0xd9a673, paint: 0x9db09a, soft: 0xb9654a, cloth: 0x6f8f86, accent: 0x2f5f9a, art: 'hills' },
  peter: { wood: 0x6b4630, paint: 0x3a4450, soft: 0x4b5a70, cloth: 0x8b929c, accent: 0xb08d4a, art: 'city' },
  tomas: { wood: 0x9a6340, paint: 0x7a4f63, soft: 0x8a3f3f, cloth: 0x59708c, accent: 0xc79a4a, art: 'street' },
  samuel: { wood: 0xc98f58, paint: 0x5d86a0, soft: 0xc7793a, cloth: 0x4f7f6a, accent: 0xe0b040, art: 'sea' },
  nina: { wood: 0xe0bd92, paint: 0xe9e6ea, soft: 0xb5506b, cloth: 0x7d74a8, accent: 0xe58ab0, art: 'abstract' },
  esther: { wood: 0xd0a070, paint: 0xdfe3da, soft: 0x5c8f6b, cloth: 0x9cc0c4, accent: 0xe6c25a, art: 'wheat' },
  david: { wood: 0xb58358, paint: 0x4a5866, soft: 0x3f6f7d, cloth: 0x7f8a94, accent: 0x43b0a8, art: 'forest' },
  ibrahim: { wood: 0x7a4a2e, paint: 0x5a3b2a, soft: 0x3a3f75, cloth: 0x6d5a48, accent: 0xb8904a, art: 'street' },
  ben: { wood: 0xa8754a, paint: 0x6f8573, soft: 0x8a7fae, cloth: 0x5a6b55, accent: 0xc08a3a, art: 'forest' },
  julia: { wood: 0x9c5e3a, paint: 0xe9c6b0, soft: 0xd97a5a, cloth: 0xe7b9a4, accent: 0xd9a441, art: 'fruit' },
  olga: { wood: 0x8a5a38, paint: 0xcfc4ae, soft: 0x7c8fb5, cloth: 0xa88f9e, accent: 0x9fb4d8, art: 'sea' },
  rosa: { wood: 0xcf9a6c, paint: 0xe3b7b4, soft: 0xc98bb0, cloth: 0x86a77a, accent: 0xe0a040, art: 'hills' },
}
const CARE = /ward|care-home|hospital|clinic|staff room|visiting/i,
  OFFICE = /office|meeting/i,
  KITCHEN = /kitchen|staff room/i
export function world(ctx) {
  const place = String(ctx.place ?? ''),
    who = preset(String(ctx.life).split(' ')[0]), // a place after the crossing is named after the life it belongs to
    lived = who?.scenes.find((s) => s.place === place)
  return {
    place,
    scene: lived && ctx.things ? { ...lived, things: ctx.things } : lived, // seen again later, it is the same room with other things in it
    at: who?.scenes.findIndex((s) => s.place === place) ?? -1,
    home: HOMES[who?.id] ?? HOMES.ana,
    life: who?.id ?? 'ana',
    care: CARE.test(place),
    office: OFFICE.test(place),
    h: ctx.h ?? 2.7,
    index: ctx.index,
    seed: `${lived ? who.id : ctx.life}|${place}|${ctx.index ?? 0}`,
  }
}
/** This scene's keepsakes or people in a prop's own frame: the prop at ctx.index when it matches, else any of its type. */
function guests(w, type, list = w.scene?.things ?? []) {
  const all = w.scene?.props ?? [],
    own = all[w.index],
    props = own?.[0] === type ? [own] : all.filter((p) => p[0] === type)
  return list.flatMap((t) => {
    const [tx, ty, tz] = t.at.length === 3 ? t.at : [t.at[0], 0, t.at[1]]
    return props
      .map(([, x, z, a = 0]) => ({ ...t, x: (tx - x) * cos(a) - (tz - z) * sin(a), y: ty, z: (tx - x) * sin(a) + (tz - z) * cos(a) }))
      .filter((p) => hypot(p.x, p.z) < 1.3)
  })
}
const clearOf = (w, type) => {
  const g = guests(w, type)
  return (x, z, r = 0.16) => g.every((p) => hypot(p.x - x, p.z - z) > r + 0.11)
}
/** How far the wall is behind a prop, so cabinets meet it. */
function behind(w, type, low, high) {
  if (!w.scene) return low
  const [W, D] = w.scene.size
  const gaps = w.scene.props
    .filter((p) => p[0] === type)
    .map(([, x, z, a = 0]) => (abs(sin(a)) > 0.7 ? W / 2 + x * Math.sign(sin(a)) : D / 2 + z * Math.sign(cos(a))))
  return gaps.length ? clamp(min(...gaps) - 0.004, low, high) : low
}

// ---------- printed things: book spines, papers, paintings ----------
const hex = (c) => '#' + new T.Color(c).getHexString()
const SPINES = ['#6b1f1c', '#7a2a20', '#4a2a1c', '#23402f', '#1e2f52', '#5a3a22', '#2c2a2e', '#7d4a22', '#d8c7a0', '#c9552f', '#2f6f86', '#e0b13c', '#efe7d6', '#7a9a6a', '#b8455a', '#39507a', '#8d7a68', '#5d6b52', '#a8836a', '#54606c', '#934f3d', '#c2b28e', '#3f5b5a', '#776089', '#f4f2ec', '#1d1f24', '#ee6c3a', '#2a8f8a', '#f3cf4a', '#4b7fd0', '#d9dde0']
const spines = () =>
  once('spines', () => {
    const r = seeded('spines')
    const t = paint(1024, 512, (c) => {
      for (let i = 0; i < 32; i++) {
        const x = (i % 16) * 64,
          y = whole(i / 16) * 256
        c.fillStyle = SPINES[i] ?? '#e9dfc6'
        c.fillRect(x, y, 64, 256)
        if (i === 31) {
          for (let k = 0; k < 64; k++) {
            c.fillStyle = `rgba(120,95,60,${r() * 0.35})`
            c.fillRect(x + k, y, 1, 256)
          }
          continue
        }
        const light = new T.Color(SPINES[i]).getHSL({}).l > 0.5,
          ink = light ? '#3a3230' : i < 8 ? '#d3aa55' : '#f2ead8',
          top = y + 34
        c.fillStyle = ink
        if (i < 8) {
          for (const b of [20, 26, 66, 72, 180, 186, 228]) c.fillRect(x, y + b, 64, b % 4 ? 3 : 1.5)
          c.fillStyle = i % 2 ? '#1d1512' : '#7c1f1a'
          c.fillRect(x, y + 80, 64, 46)
        } else if (i % 3 === 0) c.fillRect(x, y + 196, 64, 26)
        else if (i % 3 === 1) {
          c.fillStyle = SPINES[(i * 7) % 30]
          c.fillRect(x, y + 26, 64, 60)
        }
        // Titles run up the spine as lettering without words.
        c.fillStyle = i % 3 === 1 && i >= 8 ? '#f6f0e2' : ink
        const across = i < 8
        for (let line = 0; line < 2; line++)
          for (let p = 0; p < (across ? 36 : 110 - line * 40); ) {
            const l = 3 + r() * 5
            if (r() > 0.16) across ? c.fillRect(x + 14 + p, y + 90 + line * 16, l - 1.5, 8) : c.fillRect(x + 22 + line * 14, top + 10 + p, 8, l - 1.5)
            p += l
          }
        for (let k = 0; k < 160; k++) {
          c.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.09})`
          c.fillRect(x + r() * 62, y + r() * 250, 1 + r() * 2, 2 + r() * 9)
        }
        c.fillStyle = SPINES[i]
        c.fillRect(x, y, 5, 14)
      }
    })
    t.anisotropy = 8
    return t
  })
// Sixteen sheets: letter, postcard, child's drawing, calendar, notice, snapshot, music, chart, sticky note, recipe,
// newspaper, cardboard, cork, poster, rota, plain. Marks suggest writing; nothing on them can be read.
const SHEET = Object.fromEntries('letter postcard drawing calendar notice snapshot music chart sticky recipe news card cork poster rota plain'.split(' ').map((n, i) => [n, i]))
const sheets = () =>
  once('sheets', () => {
    const r = seeded('sheets')
    const t = paint(1024, 1024, (c) => {
      const cell = (n, bg, draw) => {
        c.save()
        c.beginPath()
        c.rect((n % 4) * 256, whole(n / 4) * 256, 256, 256)
        c.clip()
        c.translate((n % 4) * 256, whole(n / 4) * 256)
        c.fillStyle = bg
        c.fillRect(0, 0, 256, 256)
        draw?.()
        c.restore()
      }
      const write = (x, y, w, lines, gap, ink = '#33405e', size = 4) => {
        c.strokeStyle = ink
        c.lineWidth = 1.6
        for (let l = 0; l < lines; l++) {
          c.beginPath()
          const end = x + w * (l === lines - 1 ? 0.5 : 0.86 + r() * 0.14)
          for (let p = x; p < end; ) {
            const word = 12 + r() * 26
            c.moveTo(p, y + l * gap)
            for (let q = 0; q < word; q += 3) c.lineTo(p + q, y + l * gap + sin(q * 1.9 + r()) * size * (r() > 0.85 ? 1.8 : 0.8))
            p += word + 7
          }
          c.stroke()
        }
      }
      const type = (x, y, w, lines, gap, ink = '#777d88') => {
        c.fillStyle = ink
        for (let l = 0; l < lines; l++) for (let p = 0; p < w * (l === lines - 1 ? 0.6 : 1) - 12; ) {
          const q = 6 + r() * 20
          c.fillRect(x + p, y + l * gap, q, gap * 0.36)
          p += q + 4
        }
      }
      cell(0, '#f3ecdb', () => write(26, 40, 200, 9, 22))
      cell(1, '#f5efe0', () => {
        c.drawImage(picture('sea', 1).image, 10, 10, 236, 236)
      })
      cell(2, '#fbf8ef', () => {
        c.lineCap = 'round'
        c.lineWidth = 7
        const line = (ink, ...p) => {
          c.strokeStyle = ink
          c.beginPath()
          p.forEach(([a, b], i) => c[i ? 'lineTo' : 'moveTo'](a + r() * 5, b + r() * 5))
          c.stroke()
        }
        for (let i = 0; i < 16; i++) line('#6fae4a', [i * 17, 236], [i * 17 + 6, 212 + r() * 12])
        line('#c4463a', [70, 210], [70, 130], [150, 130], [150, 210], [70, 210])
        line('#3a6fb0', [58, 134], [110, 82], [164, 134])
        line('#8a5a2a', [100, 210], [100, 170], [122, 170], [122, 208])
        for (let i = 0; i < 9; i++) line('#f0b429', [208, 50], [208 + cos(i * 0.7) * 34, 50 + sin(i * 0.7) * 34])
        line('#4a9a4a', [200, 214], [200, 160])
        for (let i = 0; i < 6; i++) line('#d8589a', [200, 152], [200 + cos(i) * 17, 152 + sin(i) * 17])
      })
      cell(3, '#faf7f0', () => {
        c.drawImage(picture('wheat', 2).image, 14, 12, 228, 92)
        c.strokeStyle = '#b8b2a6'
        c.lineWidth = 1
        for (let i = 0; i < 35; i++) {
          c.strokeRect(14 + (i % 7) * 32.5, 120 + whole(i / 7) * 25, 32.5, 25)
          if (r() > 0.6) write(18 + (i % 7) * 32.5, 134 + whole(i / 7) * 25, 24, 1, 9, r() > 0.5 ? '#b0483c' : '#33405e', 2)
        }
      })
      cell(4, '#fdfdfb', () => {
        c.fillStyle = '#3f7f8c'
        c.fillRect(0, 0, 256, 44)
        type(22, 14, 180, 1, 40, '#e8f2f2')
        type(22, 66, 206, 9, 17)
      })
      cell(5, '#e9e2d2', () => {
        const g = c.createLinearGradient(0, 14, 0, 242)
        g.addColorStop(0, '#d5cbb4')
        g.addColorStop(0.52, '#bfb39a')
        g.addColorStop(0.54, '#8a7f6c')
        g.addColorStop(1, '#a99b80')
        c.fillStyle = g
        c.fillRect(14, 14, 228, 228)
        for (const [x, y, s, ink] of [[104, 92, 1, '#4a4033'], [156, 100, 0.92, '#6a5c48']]) {
          c.fillStyle = ink
          c.beginPath()
          c.ellipse(x, y + 78 * s, 26 * s, 62 * s, 0, 0, 7)
          c.fill()
          c.fillStyle = '#cdb795'
          c.beginPath()
          c.ellipse(x, y, 13 * s, 16 * s, 0, 0, 7)
          c.fill()
          c.fillStyle = '#3a3027'
          c.beginPath()
          c.ellipse(x, y - 7 * s, 15 * s, 12 * s, 0, 3.1, 6.4)
          c.fill()
        }
      })
      cell(6, '#f6f0df', () => {
        c.fillStyle = c.strokeStyle = '#2b2620'
        for (let s = 0; s < 6; s++) {
          c.lineWidth = 0.8
          for (let l = 0; l < 5; l++) c.strokeRect(18, 26 + s * 38 + l * 4.5, 220, 0.01)
          for (let n = 0; n < 13; n++) {
            const x = 38 + n * 15.4 + r() * 4,
              y = 24 + s * 38 + r() * 22
            c.beginPath()
            c.ellipse(x, y, 3.4, 2.5, -0.4, 0, 7)
            c.fill()
            c.fillRect(x + 2.4, y - 15, 1, 15)
          }
        }
      })
      cell(7, '#fcfcfa', () => {
        type(22, 18, 130, 1, 22)
        for (let i = 0; i < 7; i++) {
          c.fillStyle = ['#5a86b0', '#7fb0a0', '#c98a5a'][i % 3]
          const y = 60 + r() * 60
          c.fillRect(30 + i * 29, y, 18, 150 - y)
        }
        type(22, 170, 206, 4, 17)
      })
      cell(8, '#f6dd6a', () => write(30, 62, 190, 4, 44, '#4a4636', 9))
      cell(9, '#f7efdb', () => {
        c.fillStyle = '#c9614a'
        c.fillRect(20, 46, 216, 3)
        write(28, 34, 110, 1, 20, '#7a3a2a', 6)
        write(28, 74, 196, 7, 23, '#4a4a52')
      })
      cell(10, '#ddd8cc', () => {
        c.fillStyle = '#3b3835'
        c.fillRect(16, 14, 224, 3)
        type(20, 24, 216, 1, 60, '#33302e')
        for (const x of [18, 96, 174]) type(x, 62, 66, 20, 9, '#8b867e')
        c.fillStyle = '#8d8880'
        c.fillRect(96, 60, 142, 82)
      })
      cell(11, '#b98f5f', () => {
        for (let i = 0; i < 256; i += 4) {
          c.fillStyle = `rgba(80,50,20,${0.05 + r() * 0.05})`
          c.fillRect(i, 0, 1.5, 256)
        }
        for (let i = 0; i < 700; i++) {
          c.fillStyle = `rgba(${r() > 0.5 ? '235,205,160' : '90,60,30'},${r() * 0.22})`
          c.fillRect(r() * 256, r() * 256, 1 + r() * 5, 1)
        }
      })
      cell(12, '#b9895a', () => {
        for (let i = 0; i < 5200; i++) {
          c.fillStyle = ['#a87a4e', '#c79a6c', '#b08256', '#94683e', '#c29264'][whole(r() * 5)]
          c.fillRect(r() * 256, r() * 256, 1 + r() * 1.5, 1 + r() * 1.5)
        }
      })
      cell(13, '#eef3ea', () => {
        c.drawImage(picture('leaf', 3).image, 0, 0, 256, 200)
        c.fillStyle = '#4f7f6a'
        c.fillRect(0, 200, 256, 56)
        type(30, 220, 190, 1, 40, '#e9f2ea')
      })
      cell(14, '#fcfcfa', () => {
        for (let y = 0; y < 9; y++)
          for (let x = 0; x < 8; x++) {
            c.fillStyle = !y || !x ? '#d6dde2' : r() > 0.62 ? ['#a9d0c4', '#f0c9a0', '#b9c6e6'][whole(r() * 3)] : '#fff'
            c.fillRect(12 + x * 29, 16 + y * 25, 27.5, 23.5)
          }
      })
      cell(15, '#f4f0e6', null)
    })
    t.anisotropy = 8
    return t
  })
const C3 = (h) => {
  const n = parseInt(h.slice(1), 16)
  return [n >> 16, (n >> 8) & 255, n & 255]
}
const blend = (a, b, k) => [0, 1, 2].map((i) => mix(a[i], b[i], clamp(k, 0, 1)))
// Paintings are laid down in strokes over a small colour field, so they read as paint and not as a gradient.
const FIELD = {
  sea: (x, y) => {
    if (y < 0.44) return blend(C3('#8fb6cf'), C3('#f3dcc0'), y / 0.44 + noise(x * 4, y * 14) * 0.35)
    if (y > 0.74 + 0.1 * sin(x * 3 + 1)) return blend(C3('#dcc394'), C3('#a98a5a'), (y - 0.7) * 2 + noise(x * 9, y * 9) * 0.3)
    if (hypot((x - 0.66) * 1.4, y - 0.42) < 0.05 || (abs(x - 0.66) < 0.05 && y > 0.44 && y < 0.48)) return C3(y < 0.44 ? '#f7efe0' : '#7a3f2c')
    return blend(C3('#3f7f94'), C3('#a9cfcf'), noise(x * 3, y * 34) * 0.7 + 0.3)
  },
  hills: (x, y) => {
    const far = 0.42 + 0.06 * sin(x * 5 + 1),
      mid = 0.55 + 0.09 * sin(x * 3.4 + 3),
      near = 0.76 + 0.06 * sin(x * 4 + 5)
    for (const [cx, base, tall] of [[0.22, 0.66, 0.34], [0.3, 0.68, 0.26], [0.8, 0.62, 0.2]]) if (abs(x - cx) < 0.022 * ease(y, base - tall, base) && y < base) return blend(C3('#2f4a35'), C3('#567048'), noise(x * 60, y * 40))
    if (abs(x - 0.58) < 0.06 && y > mid - 0.1 && y < mid) return C3(y < mid - 0.05 ? '#b8593c' : '#f0dcb8')
    if (y < far) return blend(C3('#86b0d0'), C3('#f6e2bf'), y / far + noise(x * 3, y * 9) * 0.35)
    if (y < mid) return blend(C3('#8b9fb0'), C3('#a7b08a'), (y - far) * 5)
    if (y < near) return blend(C3('#c5ad58'), C3('#7f9a4c'), noise(x * 7, y * 22) + 0.4)
    return blend(C3('#5f7a3a'), C3('#c0533a'), noise(x * 30, y * 30) * 1.3 - 0.4)
  },
  wheat: (x, y) => {
    if (y < 0.45) return blend(C3('#6fa0cf'), C3('#f0ead8'), noise(x * 4 + 3, y * 9) * 1.1 + y)
    if (y < 0.5) return C3('#4f7048')
    return blend(C3('#d9a93c'), C3('#f0d27a'), noise(x * 26, y * 7) + 0.3 - (y - 0.5) * 0.5)
  },
  forest: (x, y) => {
    const trunk = [0.12, 0.3, 0.46, 0.71, 0.88].some((t, i) => abs(x - t + 0.02 * sin(y * 5 + i)) < 0.014 + i * 0.003)
    if (trunk && y < 0.8) return blend(C3('#3f3226'), C3('#a08466'), noise(x * 90, y * 20))
    if (y > 0.72) return abs(x - 0.55) < (y - 0.68) * 0.7 ? C3('#d9c08e') : blend(C3('#4b6336'), C3('#93a04c'), noise(x * 20, y * 24) + 0.3)
    return blend(C3('#3f6a45'), C3('#e8e0a0'), 1 - hypot(x - 0.56, y - 0.42) * 2 + noise(x * 12, y * 12) * 0.5)
  },
  street: (x, y) => {
    const v = abs(x - 0.52)
    if (y < 0.62 - v * 0.95 + 0.06 * sin(whole(x * 9) * 9)) return blend(C3('#e8b98a'), C3('#90a4c4'), 1 - y * 1.7 + noise(x * 5, y * 8) * 0.3)
    if (y > 0.6 + v * 0.75) return blend(C3('#8a7a72'), C3('#e8c79a'), noise(x * 9, y * 26) * 0.8 + 0.3)
    const wall = C3(['#d8a070', '#c9785a', '#e2c69a', '#a8806a', '#d6b08a'][whole(x * 9) % 5])
    return spot(whole(x * 26), whole(y * 14)) > 0.74 ? C3('#4a4456') : blend(wall, C3('#6a5060'), x < 0.52 ? 0.35 : 0)
  },
  city: (x, y) => {
    const tall = 0.28 + spot(whole(x * 13), 4) * 0.4
    if (y > 0.82) return blend(C3('#1c2a44'), C3('#e0b070'), noise(x * 26, y * 5) * 0.9 - 0.1)
    if (y > tall) return spot(whole(x * 60), whole(y * 44)) > 0.7 ? C3('#f0c880') : blend(C3('#26324c'), C3('#45587a'), spot(whole(x * 13), 9))
    return blend(C3('#31456e'), C3('#d99a7a'), y * 1.5)
  },
  fruit: (x, y) => {
    for (const [cx, cy, s, ink] of [[0.4, 0.55, 0.1, '#c7472f'], [0.53, 0.52, 0.11, '#e0a030'], [0.63, 0.6, 0.085, '#8fa040'], [0.49, 0.63, 0.09, '#d8743a']]) {
      const d = hypot((x - cx) * 1.35, y - cy) / s
      if (d < 1) return blend(blend(C3(ink), C3('#fff0c8'), max(0, 0.7 - hypot((x - cx) * 1.35 + 0.035, y - cy + 0.035) / s)), C3('#4a2420'), max(0, d - 0.72) * 2)
    }
    if (hypot((x - 0.51) * 0.95, (y - 0.68) * 2.2) < 0.24 && y > 0.6) return blend(C3('#e9eef0'), C3('#6f8fb0'), noise(x * 20, y * 20) + (x - 0.5) * 2)
    return y > 0.68 ? blend(C3('#e9d6b8'), C3('#b98a68'), noise(x * 6, y * 16) + 0.3) : blend(C3('#5f7a78'), C3('#34474c'), noise(x * 5, y * 5) + x)
  },
}
export const picture = (kind, seed = 0) =>
  once(`picture ${kind} ${seed}`, () => {
    const r = seeded(kind + seed)
    return paint(512, 366, (c, w, h) => {
      if (FIELD[kind]) {
        for (const [n, long, thick] of [[900, 60, 22], [2600, 30, 10], [5200, 14, 5]])
          for (let i = 0; i < n; i++) {
            const x = r(),
              y = r(),
              shift = (r() - 0.5) * 26,
              [a, b, d] = FIELD[kind](x, y).map((v) => clamp(v + shift + (r() - 0.5) * 12, 0, 255) | 0)
            c.save()
            c.translate(x * w, y * h)
            c.rotate(noise(x * 5, y * 5) * (kind === 'sea' || kind === 'city' ? 0.25 : 1.3))
            c.fillStyle = `rgb(${a},${b},${d})`
            c.beginPath()
            c.ellipse(0, 0, (long / 2) * (0.6 + r() * 0.6), thick / 2, 0, 0, 7)
            c.fill()
            c.restore()
          }
        return
      }
      if (kind === 'abstract') {
        c.fillStyle = '#efe7da'
        c.fillRect(0, 0, w, h)
        for (const [ink, x, y, s, half] of [['#d9654a', 170, 210, 120, 0], ['#2f4f6a', 320, 150, 92, 1], ['#e3b04b', 300, 260, 66, 0], ['#8fa89a', 420, 250, 80, 1], ['#1f2430', 120, 110, 34, 0]]) {
          c.globalAlpha = 0.93
          c.fillStyle = ink
          c.beginPath()
          c.arc(x, y, s, half ? PI : 0, half ? PI * 2 : 7)
          c.fill()
        }
        c.globalAlpha = 1
        c.fillStyle = '#1f2430'
        c.fillRect(60, 300, 390, 4)
        for (let i = 0; i < 5000; i++) {
          c.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '60,40,30'},.07)`
          c.fillRect(r() * w, r() * h, 2, 2)
        }
        return
      }
      // A pressed-leaf print for wards and waiting rooms: quiet, legible from a bed.
      c.fillStyle = '#f2efe3'
      c.fillRect(0, 0, w, h)
      for (let s = 0; s < 3; s++) {
        const x = 120 + s * 136,
          ink = ['#5b7f5a', '#7f9a6a', '#4f7a72'][(s + seed) % 3]
        c.strokeStyle = c.fillStyle = ink
        c.lineWidth = 3
        c.beginPath()
        c.moveTo(x, 330)
        c.quadraticCurveTo(x + 22 - s * 20, 190, x + 4, 50)
        c.stroke()
        for (let l = 0; l < 14; l++) {
          const y = 300 - l * 18,
            side = l % 2 ? 1 : -1,
            size = 46 * sin(((l + 2) / 17) * PI)
          c.save()
          c.translate(x + 8, y)
          c.rotate(side * (s === 1 ? 0.95 : 0.62) - (side < 0 ? PI : 0) - 0.5 * side)
          c.globalAlpha = 0.82
          c.beginPath()
          c.ellipse(size / 2 + 3, 0, size / 2, 5 + size * 0.1, 0, 0, 7)
          c.fill()
          c.globalAlpha = 0.4
          c.strokeStyle = '#f2efe3'
          c.lineWidth = 1
          c.beginPath()
          c.moveTo(0, 0)
          c.lineTo(size, 0)
          c.stroke()
          c.restore()
        }
      }
    })
  })

// ---------- shared materials ----------
const glossy = (o) => new T.MeshPhysicalMaterial({ vertexColors: true, side: T.DoubleSide, ...o })
const cloth = (name, repeat, sheen, more = {}) => {
  const s = surface(name, { u: repeat, plain: true, ...more })
  return new T.MeshPhysicalMaterial({ map: s.map, normalMap: s.normalMap, normalScale: s.normalScale, roughness: 0.95, vertexColors: true, side: T.DoubleSide, sheen: 0.6, sheenRoughness: 0.55, sheenColor: new T.Color(sheen) })
}
const MATS = {
  wood: () => surface('oak', { u: 0.9, rough: 0.72, normal: 0.8, vertexColors: true }),
  painted: () => surface('oak', { u: 0.9, plain: true, rough: 0.62, normal: 0.3, vertexColors: true }),
  satin: () => new T.MeshStandardMaterial({ roughness: 0.42, vertexColors: true }),
  matte: () => new T.MeshStandardMaterial({ roughness: 0.92, vertexColors: true, side: T.DoubleSide }),
  gloss: () => glossy({ roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.12 }),
  metal: () => new T.MeshStandardMaterial({ roughness: 0.3, metalness: 1, vertexColors: true, side: T.DoubleSide }),
  linen: () => cloth('linen', 2.4, 0x55504a),
  wool: () => cloth('wool', 3.4, 0x6a625a, { normal: 1.2 }),
  tweed: () => cloth('wool', 3, 0x4a4640, { plain: false }),
  /** The open weave of a hospital blanket: small raised squares round a hollow, seven millimetres apart. */
  cellular: () => {
    const draw = (bump) => paint(256, 256, (c) => {
      const d = c.createImageData(256, 256), r = seeded('cellular')
      for (let i = 0; i < 65536; i++) {
        const x = i % 256, y = Math.floor(i / 256), a = (x % 64) / 64, b = (y % 64) / 64, e = min(a, 1 - a, b, 1 - b) * 2,
          over = (Math.floor(x / 5) + Math.floor(y / 5)) % 2, v = bump ? 60 + 170 * (1 - e) ** 0.8 + 22 * over : 255 * (0.86 + 0.13 * (1 - e) ** 0.8) - 8 * over + r() * 8
        d.data.set([v, v, v, 255], i * 4)
      }
      c.putImageData(d, 0, 0)
    })
    const [map, bumpMap] = [draw(false), draw(true)]
    bumpMap.colorSpace = T.NoColorSpace
    for (const t of [map, bumpMap]) (t.wrapS = t.wrapT = T.RepeatWrapping), t.repeat.setScalar(36), (t.anisotropy = 8)
    return new T.MeshPhysicalMaterial({ map, bumpMap, bumpScale: 0.6, roughness: 1, vertexColors: true, side: T.DoubleSide, sheen: 0.3, sheenRoughness: 0.6, sheenColor: 0x6a7276 })
  },
  leather: () => surface('plaster', { u: 3, plain: true, rough: 0.55, normal: 0.5, vertexColors: true, side: T.DoubleSide }),
  book: () => new T.MeshStandardMaterial({ map: spines(), roughness: 0.62, vertexColors: true }),
  sheet: () => new T.MeshStandardMaterial({ map: sheets(), roughness: 0.9, vertexColors: true, side: T.DoubleSide }),
  glow: () => new T.MeshBasicMaterial({ vertexColors: true }),
  // Clear glass with body to it: the middle clears and the edges read.
  crystal: () => {
    const m = new T.MeshPhysicalMaterial({ color: 0xe6f0f1, roughness: 0.04, envMapIntensity: 1.6, transparent: true, opacity: 0.055, depthWrite: false, vertexColors: true, side: T.DoubleSide })
    m.onBeforeCompile = (s) => (s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a = clamp( diffuseColor.a + 0.5 * pow( 1.0 - abs( dot( normalize( vViewPosition ), normal ) ), 2.4 ), 0.0, 0.8 );\n#include <opaque_fragment>'))
    m.customProgramCacheKey = () => 'crystal'
    return m
  },
  glass: () => new T.MeshPhysicalMaterial({ color: 0xdfe9ea, roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false, vertexColors: true, side: T.DoubleSide }),
}
export const mat = (name) => (typeof name === 'string' ? once('mat ' + name, MATS[name]) : name)
export const print = (key, map, more = {}) => once('print ' + key, () => new T.MeshStandardMaterial({ map: map(), roughness: 0.7, vertexColors: true, side: T.DoubleSide, ...more }))
const screen = (key, draw) =>
  once('screen ' + key, () => new T.MeshBasicMaterial({ map: paint(512, 288, draw), vertexColors: true }))
const shadeMat = (colour) =>
  once('shade ' + colour, () => {
    const s = surface('linen', { u: 5, v: 1.4, plain: true, tint: colour, side: T.DoubleSide }),
      glow = paint(8, 128, (c) => {
        const g = c.createLinearGradient(0, 0, 0, 128)
        for (const [k, v] of [[0, 88], [0.22, 124], [0.42, 196], [0.58, 255], [0.74, 206], [0.9, 136], [1, 104]]) g.addColorStop(k, `rgb(${v},${(v * 0.94) | 0},${(v * 0.86) | 0})`)
        c.fillStyle = g
        c.fillRect(0, 0, 8, 128)
      })
    // Lit from within: the cloth answers little to the bulb's own light, which would bleach it, and gives back a glow of
    // its own, brightest where the bulb is and falling away to the rims and round the sides.
    s.color.multiplyScalar(0.16)
    s.emissive.set(colour).lerp(new T.Color(0xff8a2a), 0.7)
    s.emissiveMap = glow
    s.emissiveIntensity = 1.05
    s.onBeforeCompile = (h) => (h.fragmentShader = h.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float across = abs( dot( normalize( vViewPosition ), normal ) );
      totalEmissiveRadiance *= mix( vec3( 0.5, 0.4, 0.3 ), vec3( 1.0 ), across * across ) * ( 0.72 + 0.28 * diffuseColor.g / max( diffuse.g, 0.001 ) );`))
    s.customProgramCacheKey = () => 'shade'
    return s
  })

/** Reeded glass in a door, with the lit hall behind it: far wall, lamp on its table, a coat, the way on, the boards of the
 * floor. The hall lies deeper than the glass, so it moves against the door as one walks. One picture serves every door. */
const hallGlass = (wall, sky) =>
  once('hall glass ' + wall + sky, () => {
    const map = once('hall glass', () => {
      const t = paint(256, 256, (c) => {
        const wash = (x0, y0, x1, y1, stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); for (const [q, v] of stops) g.addColorStop(q, v); return g }
        c.fillStyle = '#171310', c.fillRect(0, 0, 256, 256)
        c.filter = 'blur(2.2px)'
        // Ceiling, side walls and floor run back to the far wall.
        const quad = (f, ...p) => { c.fillStyle = f, c.beginPath(), p.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)), c.closePath(), c.fill() }
        quad(wash(0, 0, 0, 50, [[0, '#6a5a48'], [1, '#b39a78']]), [-4, -4], [260, -4], [206, 46], [50, 46])
        quad(wash(0, 0, 50, 0, [[0, '#4a3c30'], [1, '#a98c68']]), [-4, -4], [50, 46], [50, 190], [-4, 260])
        quad(wash(256, 0, 206, 0, [[0, '#43372d'], [1, '#8f775a']]), [260, -4], [206, 46], [206, 190], [260, 260])
        quad(wash(0, 260, 0, 190, [[0, '#3a281a'], [1, '#94683e']]), [-4, 260], [50, 190], [206, 190], [260, 260])
        quad('rgba(150,74,58,.8)', [74, 260], [104, 192], [150, 192], [176, 260])
        c.fillStyle = wash(50, 0, 206, 0, [[0, '#b99a70'], [0.62, '#f3d8a4'], [1, '#c8a878']]), c.fillRect(50, 46, 156, 144)
        // A room further on with its light left burning, and somebody's coat beside it.
        c.fillStyle = '#e9dcc4', c.fillRect(64, 72, 48, 118)
        c.fillStyle = wash(0, 78, 0, 190, [[0, '#fff0cc'], [1, '#d99c58']]), c.fillRect(70, 78, 36, 112)
        c.fillStyle = '#5c4636', c.beginPath(), c.ellipse(128, 124, 8, 30, 0, 0, 7), c.fill(), c.fillStyle = '#6f4f38', c.fillRect(116, 90, 28, 4)
        const g = c.createRadialGradient(174, 116, 4, 174, 116, 50)
        g.addColorStop(0, 'rgba(255,238,196,.95)'), g.addColorStop(1, 'rgba(255,220,150,0)'), (c.fillStyle = g), c.fillRect(124, 60, 82, 112)
        c.fillStyle = '#fff6de', c.beginPath(), c.moveTo(164, 106), c.lineTo(184, 106), c.lineTo(189, 126), c.lineTo(159, 126), c.fill()
        c.fillStyle = '#4f3524', c.fillRect(172, 126, 4, 20), c.fillRect(154, 146, 44, 5), c.fillRect(157, 150, 4, 40), c.fillRect(191, 150, 4, 40)
        c.fillStyle = '#5a6f6a', c.fillRect(160, 66, 30, 22)
      })
      t.wrapS = t.wrapT = T.ClampToEdgeWrapping
      return t
    })
    const warm = new T.Color(wall ?? 0xd8cbb4).lerp(new T.Color({ day: 0xfff4e2, dawn: 0xffe6c6, dusk: 0xffd6a0, night: 0xffca8a }[sky] ?? 0xffe0b8), 0.8)
    const m = new T.MeshStandardMaterial({ color: 0x1c1e1c, roughness: 0.2, emissive: warm, emissiveMap: map, emissiveIntensity: { day: 0.7, dawn: 0.75, dusk: 0.8, night: 0.85 }[sky] ?? 0.75, vertexColors: true })
    m.onBeforeCompile = (h) => (h.fragmentShader = h.fragmentShader.replace('#include <emissivemap_fragment>', `
      // Follow the look through the glass to a wall 1.3 m on; each upright reed bends it a little to its own side.
      vec3 look = normalize( vViewPosition ), upward = viewMatrix[ 1 ].xyz, along = normalize( cross( upward, normal ) );
      float through = max( dot( look, normal ), 0.2 ), reed = vEmissiveMapUv.x * 30.0, fine = 1.0 - smoothstep( 0.25, 0.6, fwidth( reed ) );
      float bend = fract( reed ) - 0.5;
      vec2 hall = vec2( ( vEmissiveMapUv.x - 0.5 ) * 0.62 - clamp( dot( look, along ) / through, -1.2, 1.2 ) * 1.3 + bend * 0.2 * fine, ( vEmissiveMapUv.y - 0.5 ) * 0.9 + 0.12 - clamp( dot( look, upward ) / through, -1.0, 1.0 ) * 1.3 );
      vec3 seen = texture2D( emissiveMap, 0.5 + hall / vec2( 2.9, 2.6 ) ).rgb;
      totalEmissiveRadiance *= seen * ( 0.3 + seen ) * ( 1.0 + fine * ( 0.22 - 1.5 * bend * bend ) );`))
    m.customProgramCacheKey = () => 'hall glass'
    return m
  })
/** A glazed light, w by h round (x, y), in a leaf whose face is at z; `bars` across and up. */
function light(k, m, w, h, x, y, z, c, glass, [cols, rows]) {
  k.add(glass, new T.PlaneGeometry(w, h), [x, y, z - 0.006], 0xffffff, { uv: 'keep' })
  for (const s of [-1, 1]) k.box(m, 0.02, h + 0.02, 0.016, x + (s * w) / 2, y, z, c, { r: 0.005 }), k.box(m, w + 0.02, 0.02, 0.016, x, y + (s * h) / 2, z, c, { r: 0.005 })
  for (let i = 1; i < cols; i++) k.box(m, 0.022, h, 0.014, x - w / 2 + (i * w) / cols, y, z - 0.001, c, { r: 0.005 })
  for (let i = 1; i < rows; i++) k.box(m, w, 0.022, 0.014, x, y - h / 2 + (i * h) / rows, z - 0.001, c, { r: 0.005 })
}
// How each home divides the glass of its doors: across, up.
const PANES = { ana: [2, 3], peter: [1, 1], tomas: [2, 2], samuel: [3, 2], nina: [1, 3], esther: [2, 2], david: [1, 4], ibrahim: [3, 3], ben: [2, 4], julia: [3, 4], olga: [2, 3], rosa: [3, 3] }
/** The door that leads on, seen from its hinge (x from 0 to 0.92): framed, panelled below, glazed above. */
export function doorLeaf(ctx) {
  const w = world(ctx),
    k = new Kit(w.seed + 'leaf'),
    W = 0.92,
    H = 2.07,
    flush = w.care || w.office,
    c = flush ? 0xd2ad7c : w.home.wood,
    glass = hallGlass(ctx.wall, ctx.sky),
    metal = flush ? STEEL : BRASS
  if (flush) {
    k.box('wood', W, H, 0.034, W / 2, H / 2 + 0.004, 0, c, { r: 0.003 })
    for (const s of [-1, 1]) {
      k.box('metal', 0.8, 0.22, 0.0015, W / 2, 0.15, s * 0.0178, 0xaab0b5, { r: 0 })
      k.at(0, 0, 0, s < 0 ? PI : 0, () => light(k, 'metal', 0.26, 0.92, s * 0.64, 1.46, 0.0245, STEEL, glass, [1, 1]))
    }
  } else {
    const stile = 0.115, top = 0.115, lock = [0.86, 1.02], foot = 0.21
    for (const x of [stile / 2, W - stile / 2]) k.box('wood', stile, H, 0.04, x, H / 2 + 0.004, 0, c, { r: 0.003 })
    for (const [a, b] of [[0.004, foot], lock, [H - top, H + 0.004]]) k.box('wood', W - stile * 2 + 0.004, b - a, 0.038, W / 2, (a + b) / 2, 0, c, { r: 0.003, rz: 0 })
    k.box('wood', W - stile * 2 + 0.004, lock[0] - foot + 0.01, 0.014, W / 2, (lock[0] + foot) / 2, 0, new T.Color(c).multiplyScalar(0.94), { r: 0 })
    const bw = (W - stile * 2 - 0.05) / 2, bh = lock[0] - foot
    for (const s of [-1, 1]) {
      k.box('wood', 0.05, bh, 0.036, W / 2, (lock[0] + foot) / 2, 0, c, { r: 0.003 })
      for (const e of [-1, 1]) {
        const x = W / 2 + e * (bw / 2 + 0.025)
        // Raised fields, with a moulding round them that catches the light.
        k.box('wood', bw - 0.09, bh - 0.09, 0.012, x, (lock[0] + foot) / 2, s * 0.01, c, { r: 0.005, seg: 2 })
        for (const o of [-1, 1]) k.box('wood', 0.014, bh, 0.012, x + (o * (bw - 0.014)) / 2, (lock[0] + foot) / 2, s * 0.012, c, { r: 0.005 }), k.box('wood', bw, 0.014, 0.012, x, (lock[0] + foot) / 2 + (o * (bh - 0.014)) / 2, s * 0.012, c, { r: 0.005 })
      }
      const gw = W - stile * 2 - 0.012, gh = H - top - lock[1] - 0.012
      k.at(0, 0, 0, s < 0 ? PI : 0, () => light(k, 'wood', gw, gh, (s * W) / 2, (H - top + lock[1]) / 2, 0.012, c, glass, PANES[w.life] ?? [2, 3]))
    }
  }
  for (const s of [-1, 1]) {
    k.box('metal', 0.042, 0.17, 0.004, W - 0.062, 1.0, s * 0.021, metal, { r: 0.0015 })
    if (flush) k.rod('metal', 0.0085, 0.045, W - 0.062, 1.03, s * 0.042, metal, { axis: 'z', seg: 12 }), k.tube('metal', [[W - 0.062, 1.03, s * 0.062], [W - 0.09, 1.03, s * 0.066], [W - 0.18, 1.028, s * 0.065]], 0.0085, metal, { steps: 10, seg: 10 })
    else k.rod('metal', 0.009, 0.04, W - 0.062, 1.03, s * 0.036, metal, { axis: 'z', seg: 12 }), k.ball('metal', 0.026, W - 0.062, 1.03, s * 0.066, metal, { seg: 20, rows: 14, s: [1, 1, 0.8] })
  }
  k.box('matte', 0.008, 0.02, 0.001, W - 0.062, 0.955, 0.0236, 0x1a1512, { r: 0 })
  for (const y of [0.24, 1.04, 1.84]) k.rod('metal', 0.007, 0.09, 0.002, y, 0.021, metal, { seg: 8 })
  return k.done().group
}

// ---------- building ----------
const ring = (w, d, r, y, n = 5) => {
  const p = []
  for (const [cx, cz, a] of [[w - r, d - r, 0], [r - w, d - r, 1], [r - w, r - d, 2], [w - r, r - d, 3]]) for (let i = 0; i <= n; i++) p.push([cx + r * cos((a + i / n) * PI * 0.5), y, cz + r * sin((a + i / n) * PI * 0.5)])
  return p
}
/** One picture for every such shade: a close dark one on its left half, a wide faint one on its right. */
export const resting = () => once('mat resting', () => {
  const map = paint(256, 128, (c) => {
    const d = c.createImageData(256, 128)
    for (let i = 0; i < 32768; i++) {
      const x = i % 256, a = abs((x % 128) - 63.5) / 61, b = abs(Math.floor(i / 256) - 63.5) / 61, r = Math.min(1, (a ** 3 + b ** 3) ** (1 / 3)),
        t = clamp((1 - r) / 0.62, 0, 1)
      d.data[i * 4 + 3] = 255 * (x < 128 ? 0.36 : 0.22) * t * t * (3 - 2 * t) + (i * 0.618) % 1
    }
    c.putImageData(d, 0, 0)
  })
  return new T.MeshBasicMaterial({ map, color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })
})
/** The same for a keepsake, which may be a single sheet of paper: drawn after the table and before the thing, so it never lies on top of it. */
export const restingUnder = () => once('mat resting under', () => {
  const m = resting().clone()
  m.transparent = false
  m.blending = T.CustomBlending
  return m
})
/** Lays one: foot [x0, x1, z0, z1], how far it spreads, the board's height and edges; never over the edge into the air. */
export function restOn(k, [x0, x1, z0, z1], spread, y, on, half) {
  const L = x0 - spread, R = x1 + spread, N = z0 - spread, S = z1 + spread,
    l = max(L, on.min.x), r = min(R, on.max.x), n = max(N, on.min.z), s = min(S, on.max.z)
  if (r - l < 0.01 || s - n < 0.01) return
  const g = new T.PlaneGeometry(r - l, s - n).rotateX(-PI / 2), p = g.attributes.position, u = g.attributes.uv
  for (let i = 0; i < 4; i++) {
    const x = p.getX(i) + (l + r) / 2, z = p.getZ(i) + (n + s) / 2
    u.setXY(i, half + 0.5 * clamp((x - L) / (R - L), 0.02, 0.98), (z - N) / (S - N))
  }
  const old = k.frame
  k.frame = new T.Matrix4()
  k.add(resting(), g, [(l + r) / 2, y + (half ? 0.0009 : 0.0014), (n + s) / 2], 0xffffff, { uv: 'keep' })
  k.frame = old
}
export class Kit {
  constructor(seed) {
    this.r = seeded(seed)
    this.life = String(seed).split('|')[0]
    this.parts = new Map()
    this.frame = new T.Matrix4()
  }
  pick(list) {
    return list[whole(this.r() * list.length)]
  }
  /** Work in a frame moved to x, y, z and turned by ry, rx, rz. */
  at(x, y, z, turn, make) {
    const [ry = 0, rx = 0, rz = 0] = [turn].flat(),
      old = this.frame
    this.frame = old.clone().multiply(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), new T.Vector3(1, 1, 1)))
    make()
    this.frame = old
  }
  /** `uv`: 'metres' projects along the grain, 'keep' trusts the geometry, a number picks a printed sheet or spine. */
  add(material, geo, [x, y, z], colour = 0xffffff, { ry = 0, rx = 0, rz = 0, uv = 'metres', dim } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone()
    geo.dispose()
    for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n)
    const p = g.attributes.position,
      n = p.count
    if (uv === 'metres') {
      g.computeBoundingBox()
      const s = g.boundingBox.getSize(new T.Vector3()).toArray(),
        out = new Float32Array(n * 2),
        o = [this.r(), this.r()],
        a = new T.Vector3(),
        b = new T.Vector3(),
        c = new T.Vector3()
      for (let i = 0; i < n; i += 3) {
        a.fromBufferAttribute(p, i)
        b.fromBufferAttribute(p, i + 1).sub(a)
        c.fromBufferAttribute(p, i + 2).sub(a)
        const f = b.cross(c).toArray().map(abs),
          k = f.indexOf(max(...f)),
          [u, v] = [0, 1, 2].filter((q) => q !== k).sort((q, w) => s[q] - s[w])
        for (let j = i; j < i + 3; j++) {
          out[j * 2] = p.getComponent(j, u) + o[0]
          out[j * 2 + 1] = p.getComponent(j, v) + o[1]
        }
      }
      g.setAttribute('uv', new T.BufferAttribute(out, 2))
    }
    // Wood colours name the finished look: the photographed oak is divided out before staining.
    const tone = new T.Color(colour)
    if (material === 'wood') tone.setRGB(tone.r / 0.4, tone.g / 0.225, tone.b / 0.125)
    const paints = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const k = dim ? dim(p.getX(i), p.getY(i), p.getZ(i)) : 1
      paints.set(k.length ? k : [tone.r * k, tone.g * k, tone.b * k], i * 3)
    }
    g.setAttribute('color', new T.BufferAttribute(paints, 3))
    g.applyMatrix4(this.frame.clone().multiply(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), new T.Vector3(1, 1, 1))))
    const m = mat(material)
    this.parts.has(m) || this.parts.set(m, [])
    this.parts.get(m).push(g)
    return this
  }
  box(m, w, h, d, x, y, z, colour, o = {}) {
    const r = min(o.r ?? 0.004, min(w, h, d) * 0.49)
    return this.add(m, r < 0.0009 ? new T.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, o.seg ?? 1, r), [x, y, z], colour, o)
  }
  rod(m, r, l, x, y, z, colour, o = {}) {
    const g = new T.CylinderGeometry(o.top ?? r, r, l, o.seg ?? 16, 1, o.open ?? false)
    if (o.axis === 'x') g.rotateZ(PI / 2)
    if (o.axis === 'z') g.rotateX(PI / 2)
    return this.add(m, g, [x, y, z], colour, o)
  }
  ball(m, r, x, y, z, colour, o = {}) {
    const g = new T.SphereGeometry(r, o.seg ?? 14, o.rows ?? 10)
    if (o.s) g.scale(...o.s)
    return this.add(m, g, [x, y, z], colour, o)
  }
  tube(m, points, r, colour, o = {}) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)), false, 'catmullrom', o.tension ?? 0.5)
    return this.add(m, new T.TubeGeometry(curve, o.steps ?? 24, r, o.seg ?? 8), [0, 0, 0], colour, o)
  }
  lathe(m, profile, x, y, z, colour, o = {}) {
    return this.add(m, new T.LatheGeometry(profile.map(([a, b]) => new T.Vector2(a, b)), o.seg ?? (profile.some(([a]) => a > 0.03) ? 44 : 28)), [x, y, z], colour, o)
  }
  /** Skin over closed rings of points, bottom to top. */
  loft(m, rings, colour, o = {}) {
    const n = rings[0].length,
      pos = rings.flat(),
      idx = []
    for (let r = 0; r < rings.length - 1; r++)
      for (let i = 0; i < n; i++) {
        const a = r * n + i,
          b = r * n + ((i + 1) % n)
        idx.push(a, a + n, b, b, a + n, b + n)
      }
    for (const end of o.caps ?? []) {
      const r = end ? rings.length - 1 : 0,
        c = [0, 1, 2].map((k) => rings[r].reduce((s, p) => s + p[k], 0) / n)
      pos.push(c)
      for (let i = 0; i < n; i++) idx.push(...(end ? [r * n + i, pos.length - 1, r * n + ((i + 1) % n)] : [i, (i + 1) % n, pos.length - 1]))
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos.flat(), 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    return this.add(m, g, o.at ?? [0, 0, 0], colour, o)
  }
  /** Cloth or paper: a grid shaped by f(u, v) with u, v in 0..1. */
  sheet(m, nu, nv, f, colour, o = {}) {
    const pos = [],
      uv = [],
      idx = []
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        pos.push(...f(i / nu, j / nv))
        uv.push(i / nu, 1 - j / nv)
        if (i < nu && j < nv) {
          const a = j * (nu + 1) + i
          idx.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2)
        }
      }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    g.computeVertexNormals()
    return this.add(m, g, o.at ?? [0, 0, 0], colour, o)
  }
  /** A printed sheet standing in the x-y plane, facing +z, curling at its free edge. */
  page(name, w, h, x, y, z, o = {}) {
    const n = SHEET[name],
      curl = o.curl ?? 0,
      g = new T.PlaneGeometry(w, h, 1, curl ? 5 : 1),
      p = g.attributes.position,
      q = g.attributes.uv
    const own = ownSheet(this.life, name) // this person's snapshot, card or child's drawing, not the one everybody has
    for (let i = 0; i < p.count; i++) {
      p.setZ(i, curl * (0.5 - p.getY(i) / h) ** 2 * h)
      own || q.setXY(i, ((n % 4) + 0.02 + q.getX(i) * 0.96) / 4, 1 - (whole(n / 4) + 0.02 + (1 - q.getY(i)) * 0.96) / 4)
    }
    g.computeVertexNormals()
    return this.add(own ?? 'sheet', g, [x, y, z], o.colour ?? 0xffffff, { ...o, uv: 'keep' })
  }
  /** One book: spine toward +z at the origin's front, standing on y. Boards, rounded spine and page block. */
  book(cell, t, h, d, x, y, z, o = {}) {
    const parts = [],
      flat = (g, u, v) => (g.attributes.uv.array.fill(u), g.attributes.uv.array.forEach((_, i, a) => i % 2 && (a[i] = v)), g),
      left = (cell % 16) / 16 + 0.002,
      top = 1 - whole(cell / 16) / 2,
      put = (g, a, b, c) => parts.push(g.index ? g.translate(a, b, c).toNonIndexed() : g.translate(a, b, c)),
      board = min(0.0028, t * 0.16)
    for (const s of [-1, 1]) put(flat(new T.BoxGeometry(board, h, d), left, top - 0.008), (s * (t - board)) / 2, h / 2, -d / 2)
    const back = new T.CylinderGeometry(t / 2, t / 2, h, 6, 1, true, -PI / 2, PI)
    back.scale(1, 1, 0.42)
    const q = back.attributes.uv
    for (let i = 0; i < q.count; i++) q.setXY(i, (cell % 16) / 16 + (0.08 + q.getX(i) * 0.84) / 16, top - (1 - q.getY(i)) * 0.5)
    put(back, 0, h / 2, 0)
    const pages = new T.BoxGeometry(t - board * 2, h - 0.007, d - 0.006),
      pu = pages.attributes.uv
    for (let i = 0; i < pu.count; i++) pu.setXY(i, (15.1 + pu.getX(i) * 0.8) / 16, 0.05 + pu.getY(i) * 0.4)
    put(pages, 0, h / 2, -d / 2 - 0.001)
    return this.add('book', mergeGeometries(parts), [x, y, z], o.colour ?? 0xffffff, { ...o, uv: 'keep' })
  }
  /** A run of books from x0 to x1: series, odd sizes, and the last few leaning. */
  row(x0, x1, y, z, tall, cells, { fill = 1, depth = 0.19 } = {}) {
    const { r } = this
    let x = x0
    const stop = x0 + (x1 - x0) * fill
    while (x < stop - 0.02) {
      const n = r() > 0.72 ? 3 + whole(r() * 4) : 1,
        cell = this.pick(cells),
        t = 0.014 + r() * r() * 0.036,
        h = min(tall - 0.02, 0.17 + r() * 0.11),
        d = min(depth, h * (0.66 + r() * 0.1))
      for (let i = 0; i < n && x + t < stop; i++) {
        this.book(cell, t, h, d, x + t / 2, y, z - r() * 0.012)
        x += t + 0.0008
      }
      if (x + t >= stop) break
      if (r() > 0.93) x += 0.03
    }
    if (x1 - x > 0.09) {
      const h = min(tall - 0.03, 0.2),
        a = 0.2 + r() * 0.12,
        t = 0.024
      this.book(this.pick(cells), t, h, 0.14, x + (t / 2) * cos(a) + h * sin(a), y, z - 0.004, { rz: a })
    }
  }
  stack(n, x, y, z, cells, wide = 0.2) {
    let up = y
    for (let i = 0; i < n; i++) {
      const t = 0.016 + this.r() * 0.02,
        h = wide * (1 - i * 0.05) * (0.92 + this.r() * 0.1)
      this.at(x, up + t / 2, z, (this.r() - 0.5) * 0.24, () => this.book(this.pick(cells), t, h, h * 0.7, h / 2, 0, 0, { rz: PI / 2 }))
      up += t + 0.0005
    }
    return up
  }
  done(foot, lamps, y) {
    const work = this.merging(foot, lamps, y)
    for (;;) {
      const step = work.next()
      if (step.done) return step.value
    }
  }
  /** Whatever stands on a board, a shelf, a sill or a table darkens it: closely round its foot, faintly under the whole of it.
   * A small part counts as standing where its underside meets the top of a broader one, or one of `levels`. */
  rest() {
    const all = [], q = new T.Vector3()
    for (const [m, list] of this.parts) {
      if (m === resting() || m.isMeshBasicMaterial && m.transparent) continue
      for (const g of list) g.computeBoundingBox(), all.push([g, g.boundingBox, m])
    }
    const broad = all.filter(([, b]) => (b.max.x - b.min.x) * (b.max.z - b.min.z) > 0.03 && min(b.max.x - b.min.x, b.max.z - b.min.z) > 0.07)
    for (const [g, b, m] of all) {
      const w = b.max.x - b.min.x, d = b.max.z - b.min.z, h = b.max.y - b.min.y, y = b.min.y
      if (h < 0.012 || y < 0.1 || max(w, d) > 0.5 || min(w, d) < 0.012 || m === kept.get('mat book')) continue
      const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2
      const on = broad.find(([o, t]) => o !== g && abs(t.max.y - y) < 0.0045 && t.min.x < cx && t.max.x > cx && t.min.z < cz && t.max.z > cz && (t.max.x - t.min.x) * (t.max.z - t.min.z) > w * d * 1.8)?.[1] ?? (this.levels?.some((l) => abs(l - y) < 0.0045) ? { min: { x: -9, z: -9 }, max: { x: 9, z: 9 } } : null)
      if (!on) continue
      // Its foot: what lies within a finger's breadth of the board.
      const p = g.attributes.position, f = [9, -9, 9, -9]
      for (let i = 0; i < p.count; i++) if (p.getY(i) < y + 0.012) q.fromBufferAttribute(p, i), (f[0] = min(f[0], q.x)), (f[1] = max(f[1], q.x)), (f[2] = min(f[2], q.z)), (f[3] = max(f[3], q.z))
      const top = on.max.y ?? y
      restOn(this, f, 0.035, top, on, 0)
      if (h > 0.03 && h < 0.45) restOn(this, [b.min.x, b.max.x, b.min.z, b.max.z], 0.03 + h * 0.22, top, on, 0.5)
    }
  }
  /** The same, giving way between materials: a furnished wall is too much for one frame. */
  *merging(foot = null, lamps = [], y = null) {
    this.rest()
    const group = new T.Group()
    for (const [m, list] of this.parts) {
      const g = mergeGeometries(list)
      list.forEach((p) => p.dispose())
      const mesh = new T.Mesh(g, m),
        bright = m.isMeshBasicMaterial || m.transparent || m.emissiveMap
      mesh.castShadow = !bright
      mesh.receiveShadow = !m.isMeshBasicMaterial
      if (m.transparent) mesh.renderOrder = 2
      group.add(mesh)
      yield 'merge'
    }
    return { group, foot, lamps, y }
  }
}
/** A photographed piece baked to one mesh per material (the source keeps its own geometry). */
function baked(id, height, wide = 1) {
  const root = piece(id, height),
    group = new T.Group(),
    lists = new Map()
  root.updateMatrixWorld(true)
  root.traverse((m) => {
    if (!m.isMesh) return
    const src = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry,
      g = new T.BufferGeometry()
    for (const [n, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
      const a = src.attributes[n],
        out = new Float32Array(a.count * size)
      for (let i = 0; i < a.count; i++) for (let k = 0; k < size; k++) out[i * size + k] = a.getComponent(i, k)
      g.setAttribute(n, new T.BufferAttribute(out, size))
    }
    g.applyMatrix4(m.matrixWorld)
    if (wide !== 1) g.scale(wide, 1, 1)
    lists.has(m.material) || lists.set(m.material, [])
    lists.get(m.material).push(g)
  })
  for (const [m, list] of lists) {
    const mesh = new T.Mesh(mergeGeometries(list), m)
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
  }
  return group
}

// ---------- small objects people keep ----------
export const STEEL = 0xc9ccd0,
  BRASS = 0xd8b064,
  IRON = 0x24262b,
  WHITE = 0xf1ede4
/** A profile given by a few points, drawn as the one curve a potter's hand makes of them. */
const thrown = (pts, n = 28) => new T.SplineCurve(pts.map((p) => new T.Vector2(...p))).getPoints(n).map((p) => [p.x, p.y])
const bowl = (r, h, t = 0.004) => [[0, 0.002], [r * 0.45, 0], [r * 0.5, 0.006], [r * 0.85, h * 0.5], [r, h], [r - t, h], [r * 0.82, h * 0.52], [r * 0.45, 0.012], [0, 0.01]]
/** One piece of fruit, resting on y: dimpled at both ends, a stem in the hollow, its colour uneven, no two alike. */
const FRUIT = {
  orange: { r: 0.037, tall: 0.93, dip: 0.12, inks: [0xe58a24, 0xd06a18, 0xe9a840] },
  apple: { r: 0.036, tall: 0.92, dip: 0.34, inks: [0xb5322a, 0x8f1f22, 0xd9a648], stem: true },
  green: { r: 0.036, tall: 0.95, dip: 0.34, inks: [0x7f9f3c, 0x5f8a30, 0xc2b85a], stem: true },
}
const fruit = (k, kind, x, y, z, i = 0) => {
  const { r, tall, dip, inks, stem } = FRUIT[kind],
    R = r * (0.9 + 0.2 * abs(noise(i * 3.7, 1.3))),
    [base, deep, sunny] = inks.map((c) => new T.Color(c)),
    profile = Array.from({ length: 23 }, (_, j) => {
      const a = (j / 22) * PI, end = Math.exp(-((sin(a) / 0.34) ** 2))
      // An apple is widest above its middle; the ends sink in.
      return [sin(a) * R * (1 + (stem ? 0.07 * -cos(a) : 0)), R * (1 - cos(a) * tall * (1 - dip * end))]
    })
  profile[0][0] = profile[22][0] = 0
  k.at(x, y, z, [i * 2.1, 0.32 * sin(i * 2.3), 0.3 * cos(i * 1.7)], () => {
    k.lathe('satin', profile, 0, 0, 0, 0xffffff, {
      seg: 28,
      dim: (px, py, pz) => {
        const t = py / (2 * R), side = 0.5 + 0.5 * sin(Math.atan2(pz, px) + i),
          c = base.clone().lerp(sunny, 0.55 * side * side * (0.6 + 0.4 * noise(px * 90 + i, py * 60)))
        c.lerp(deep, min(1, 0.35 * max(0, noise(px * 260 + i * 5, pz * 260 + py * 130)) + 0.7 * Math.exp(-(((1 - t) / 0.1) ** 2)) + 0.3 * Math.exp(-((t / 0.2) ** 2))))
        return c.toArray()
      },
    })
    const top = R * (1 + tall * (1 - dip))
    if (stem) k.tube('wood', [[0, top - 0.002, 0], [0.001, top + 0.009, 0], [0.005, top + 0.019, 0.002]], 0.0013, 0x5a3a20, { steps: 6, seg: 5 })
    else k.lathe('matte', [[0, 0.0016], [0.003, 0.0014], [0.0042, 0]], 0, top - 0.0004, 0, 0x6f7a3a, { seg: 6 })
  })
}
export const THINGS = {
  bowl: (k, x, y, z, c = 0x4f7fa8) => k.lathe('gloss', bowl(0.075, 0.06), x, y, z, c),
  brassBowl: (k, x, y, z) => {
    k.lathe('linen', [[0, 0], [0.06, 0], [0.074, 0.012], [0.06, 0.026], [0, 0.03]], x, y, z, 0x8a2f3a)
    k.lathe('metal', bowl(0.07, 0.065, 0.003), x, y + 0.026, z, 0xc99a4a)
    k.rod('wood', 0.008, 0.13, x + 0.02, y + 0.1, z + 0.03, 0x9a6a44, { rz: 1.25, seg: 8 })
  },
  vase: (k, x, y, z, c = 0x9fb4c8) => k.lathe('gloss', [[0, 0], [0.03, 0], ...thrown([[0.032, 0.002], [0.044, 0.024], [0.0505, 0.055], [0.047, 0.09], [0.034, 0.118], [0.0235, 0.138], [0.0225, 0.15], [0.027, 0.165]]), [0.0262, 0.167], [0.024, 0.166], [0.0195, 0.15], [0.016, 0.13], [0, 0.1]], x, y, z, c, { seg: 64 }),
  jug: (k, x, y, z, c = 0xe9dcc0) => {
    k.lathe('gloss', [[0, 0], [0.05, 0], [0.066, 0.05], [0.056, 0.12], [0.044, 0.15], [0.052, 0.18], [0.047, 0.178], [0.04, 0.15], [0, 0.03]], x, y, z, c)
    k.tube('gloss', [[x + 0.05, y + 0.165, z], [x + 0.1, y + 0.14, z], [x + 0.095, y + 0.08, z], [x + 0.06, y + 0.055, z]], 0.006, c, { steps: 14 })
  },
  jar: (k, x, y, z, c = 0xc98a3a) => {
    k.rod('matte', 0.037, 0.085, x, y + 0.045, z, c, { seg: 18 })
    k.rod('glass', 0.041, 0.12, x, y + 0.061, z, 0xffffff, { seg: 18, open: true })
    k.rod('metal', 0.04, 0.018, x, y + 0.13, z, BRASS, { seg: 18 })
  },
  canister: (k, x, y, z, c = 0xd8cdb8, s = 1) => {
    k.lathe('gloss', [[0, 0], [0.05 * s, 0], [0.053 * s, 0.006], [0.053 * s, 0.13 * s], [0, 0.13 * s]], x, y, z, c)
    k.lathe('wood', [[0.05 * s, 0], [0.055 * s, 0.004], [0.055 * s, 0.018], [0, 0.02]], x, y + 0.13 * s, z, 0xb98a5c)
    k.ball('wood', 0.011, x, y + 0.13 * s + 0.028, z, 0xb98a5c, { seg: 10, rows: 6 })
  },
  globe: (k, x, y, z) => {
    k.lathe('wood', [[0, 0], [0.06, 0], [0.058, 0.012], [0.014, 0.022], [0.009, 0.06], [0, 0.06]], x, y, z, 0x6a4028)
    k.add('gloss', new T.IcosahedronGeometry(0.078, 5), [x, y + 0.14, z], 0xffffff, { dim: (a, b, c) => (noise(a * 34 + 9, b * 34) + noise(c * 34, b * 30 + 5) > 0.12 ? [0.5, 0.36, 0.13] : [0.06, 0.2, 0.3]) })
    k.tube('metal', Array.from({ length: 9 }, (_, i) => [x + 0.088 * sin(i * 0.39 - 0.2), y + 0.14 - 0.088 * cos(i * 0.39 - 0.2), z]), 0.003, BRASS, { steps: 20, seg: 6 })
  },
  trophy: (k, x, y, z) => {
    k.box('satin', 0.07, 0.035, 0.07, x, y + 0.018, z, 0x1d1a18)
    k.lathe('metal', [[0, 0], [0.024, 0], [0.008, 0.02], [0.008, 0.05], [0.03, 0.075], [0.042, 0.14], [0.039, 0.14], [0, 0.08]], x, y + 0.035, z, 0xd9b45a)
  },
  award: (k, x, y, z) => {
    k.box('satin', 0.09, 0.02, 0.05, x, y + 0.01, z, 0x15171b)
    k.box('gloss', 0.07, 0.15, 0.018, x, y + 0.095, z, 0xb9cfd6, { r: 0.003 })
    k.box('metal', 0.045, 0.03, 0.002, x, y + 0.08, z + 0.0095, BRASS, { r: 0 })
  },
  photo: (k, x, y, z, name = ['snapshot', 'postcard', 'drawing'][(k.shots = (k.shots ?? -1) + 1) % 3], s = 1, wide = false) =>
    k.at(x, y, z, [(k.r() - 0.5) * 0.4, -0.16], () => {
      const c = k.pick([0x5a3a26, 0xc9a86a, 0x2b2b2e])
      const [w, h] = wide ? [0.17 * s, 0.132 * s] : [0.13 * s, 0.17 * s]
      for (const e of [-1, 1]) {
        k.box('wood', 0.014, h + 0.014, 0.014, (e * w) / 2, h / 2 + 0.007, 0, c, { r: 0.003 })
        k.box('wood', w, 0.014, 0.014, 0, h / 2 + 0.007 + (e * h) / 2, 0, c, { r: 0.003 })
      }
      typeof name === 'string' ? k.page(name, w, h, 0, h / 2 + 0.007, 0.001) : k.add(name, new T.PlaneGeometry(w, h), [0, h / 2 + 0.007, 0.001], 0xffffff, { uv: 'keep' })
      // Behind: a pressed board held by four turned clips, a hanging ring, and the strut it leans on.
      const Y = h / 2 + 0.007
      k.box('matte', w - 0.006, h - 0.006, 0.004, 0, Y, -0.004, 0x8a6f52, { r: 0 })
      for (const e of [-1, 1]) for (const f of [-1, 1]) k.box('metal', 0.016, 0.0045, 0.0012, e * (w / 2 - 0.007), Y + f * h * 0.28, -0.0074, BRASS, { r: 0, rz: e * f * 0.3 })
      k.add('metal', new T.TorusGeometry(0.006, 0.0009, 6, 16), [0, Y + h * 0.4, -0.0072], BRASS)
      k.box('matte', 0.05, 0.012, 0.0035, 0, Y + h * 0.17, -0.0085, 0x6d5540, { r: 0 })
      const top = Y + h * 0.15, foot = 0.004, out = 0.05, long = hypot(top - foot, out)
      k.box('matte', 0.042, long, 0.003, 0, (top + foot) / 2 - out * 0.08, -0.009 - out / 2, 0x7d6248, { r: 0.0006, rx: Math.atan2(out, top - foot) })
    }),
  bear: (k, x, y, z, c = 0xb98a5a) => {
    k.ball('wool', 0.062, x, y + 0.058, z, c, { s: [1, 1.05, 0.9] })
    k.ball('wool', 0.048, x, y + 0.142, z + 0.008, c)
    k.ball('wool', 0.021, x, y + 0.132, z + 0.048, 0xe0c198)
    for (const s of [-1, 1]) {
      k.ball('wool', 0.019, x + s * 0.037, y + 0.182, z, c)
      k.ball('wool', 0.026, x + s * 0.045, y + 0.022, z + 0.058, c, { s: [1, 0.9, 1.5] })
      k.ball('wool', 0.022, x + s * 0.064, y + 0.082, z + 0.02, c, { s: [0.9, 1.7, 0.9], rz: s * 0.5 })
      k.ball('gloss', 0.0055, x + s * 0.017, y + 0.152, z + 0.052, 0x17120f, { seg: 8, rows: 6 })
    }
    k.ball('gloss', 0.007, x, y + 0.14, z + 0.067, 0x2a1a14, { seg: 8, rows: 6 })
  },
  blocks: (k, x, y, z) => {
    ;[[0, 0, 0xd8573f], [0.055, 0, 0x4a8fc0], [0.026, 0.047, 0xe9b93c]].forEach(([a, b, c], i) => k.box('painted', 0.046, 0.046, 0.046, x + a, y + 0.0235 + b, z, c, { ry: i * 0.5 - 0.4, r: 0.004 }))
  },
  cube: (k, x, y, z) =>
    k.at(x, y + 0.029, z, 0.6, () => {
      const c = [0xd23b2e, 0x2f6fc0, 0xf0c22e, 0x3c9a4c, 0xf3f3ee, 0xe87a2a]
      k.box('satin', 0.055, 0.055, 0.055, 0, 0, 0, 0x121316)
      for (let i = 0; i < 9; i++) {
        const [a, b] = [(i % 3) * 0.018 - 0.018, whole(i / 3) * 0.018 - 0.018]
        k.box('satin', 0.0158, 0.0158, 0.002, a, b, 0.0275, k.pick(c), { r: 0 })
        k.box('satin', 0.0158, 0.002, 0.0158, a, 0.0275, b, k.pick(c), { r: 0 })
        k.box('satin', 0.002, 0.0158, 0.0158, -0.0275, a, b, k.pick(c), { r: 0 })
      }
    }),
  candle: (k, x, y, z, c = 0xf2e6cc) => {
    k.lathe('metal', [[0, 0], [0.042, 0], [0.044, 0.008], [0.012, 0.014], [0.01, 0.07], [0.02, 0.078], [0.016, 0.09], [0, 0.09]], x, y, z, BRASS)
    k.rod('matte', 0.0105, 0.13, x, y + 0.15, z, c, { seg: 12, top: 0.0095 })
    k.rod('matte', 0.0012, 0.012, x, y + 0.22, z, 0x1a1512, { seg: 5 })
  },
  records: (k, x, y, z) => {
    k.page('poster', 0.196, 0.196, x - 0.003, y + 0.102, z - 0.1, { ry: -PI / 2, rz: 0 })
    for (let i = 0; i < 17; i++) k.box('matte', 0.0045, 0.2 + (i % 3) * 0.002, 0.2, x + i * 0.0068, y + 0.101, z - 0.1, k.pick([0xd9c9a8, 0x7a2f2a, 0x2a4a5a, 0xc08a3a, 0x24242a, 0xe9e2d2]), { r: 0, rz: 0.03 })
  },
  figurine: (k, x, y, z, c = 0xf0ece4) => {
    k.lathe('gloss', [[0, 0], [0.036, 0], [0.036, 0.008], [0.03, 0.02], [0.016, 0.075], [0.022, 0.1], [0.008, 0.122], [0, 0.124]], x, y, z, c)
    k.ball('gloss', 0.016, x, y + 0.136, z, 0xf2dcc8, { seg: 12, rows: 8 })
    k.lathe('gloss', [[0.032, 0], [0.018, 0.012], [0, 0.016]], x, y + 0.141, z, 0x7fa0c8)
  },
  yarn: (k, x, y, z) => {
    k.lathe('wood', [[0, 0], [0.085, 0], [0.105, 0.08], [0.1, 0.08], [0.08, 0.01], [0, 0.01]], x, y, z, 0xc99a62)
    ;[[-0.04, 0.02, 0xb5506b], [0.045, 0.01, 0x7c8fb5], [0, -0.04, 0xe3d3b0], [0.005, 0.05, 0x6f8f86]].forEach(([a, b, c]) => k.ball('wool', 0.044, x + a, y + 0.082, z + b, c))
    k.rod('metal', 0.0022, 0.26, x + 0.02, y + 0.14, z, STEEL, { rz: 0.7, rx: 0.3, seg: 6 })
    k.rod('metal', 0.0022, 0.26, x - 0.01, y + 0.14, z + 0.02, STEEL, { rz: -0.5, rx: 0.4, seg: 6 })
  },
  binders: (k, x, y, z, n = 4, c = [0x2c3a4e, 0x2c3a4e, 0x7a2f2a, 0xd9d6ce]) => {
    for (let i = 0; i < n; i++) {
      k.box('satin', 0.056, 0.29, 0.21, x + i * 0.0585, y + 0.145, z - 0.105, c[i % c.length], { r: 0.003 })
      k.page('plain', 0.034, 0.1, x + i * 0.0585, y + 0.18, z + 0.0008)
      k.rod('metal', 0.011, 0.003, x + i * 0.0585, y + 0.05, z, STEEL, { axis: 'z', seg: 12 })
    }
  },
  tin: (k, x, y, z, c = 0x9a3f36) => {
    k.box('satin', 0.17, 0.07, 0.11, x, y + 0.035, z, c, { r: 0.012, seg: 2 })
    k.box('satin', 0.176, 0.02, 0.116, x, y + 0.074, z, c, { r: 0.008 })
    k.box('metal', 0.09, 0.03, 0.001, x, y + 0.036, z + 0.0555, BRASS, { r: 0 })
  },
  hatbox: (k, x, y, z, c = 0xe8a48c) => {
    k.rod('linen', 0.1, 0.11, x, y + 0.055, z, c, { seg: 28 })
    k.rod('linen', 0.104, 0.03, x, y + 0.118, z, 0xf3e6da, { seg: 28 })
    k.box('linen', 0.016, 0.004, 0.2, x, y + 0.135, z, 0x8a4a5a, { r: 0 })
  },
  glasses: (k, x, y, z) => {
    for (let i = 0; i < 6; i++) k.lathe('glass', [[0.03, 0], [0.028, 0.003], [0.004, 0.006], [0.003, 0.07], [0.02, 0.085], [0.034, 0.12], [0.028, 0.17]], x + (i % 3) * 0.078, y, z - whole(i / 3) * 0.08, 0xffffff, { seg: 16 })
  },
  decanter: (k, x, y, z) => {
    // Clear glass on a thick foot, and water in it that fills its whole width up to a level surface.
    const wall = [[0.044, 0.006], [0.052, 0.02], [0.056, 0.045], [0.053, 0.072], [0.042, 0.097], [0.027, 0.117], [0.0165, 0.134], [0.0145, 0.15], [0.0155, 0.168], [0.022, 0.18]]
    k.lathe('crystal', [[0.041, 0.001], [0.044, 0.002], ...thrown(wall, 16)], x, y, z, 0xffffff, { seg: 44 })
    k.lathe('crystal', [[0, 0.009], ...thrown([[0.041, 0.009], [0.0495, 0.022], [0.0535, 0.045], [0.0505, 0.072], [0.0435, 0.09]], 9), [0.0425, 0.0905], [0, 0.0905]], x, y, z, 0x9fc4cc, { seg: 44 })
    k.add('crystal', new T.TorusGeometry(0.0432, 0.0011, 4, 44), [x, y + 0.0905, z], 0xf4fbff, { rx: PI / 2 })
    k.lathe('crystal', [[0, 0.158], [0.012, 0.16], [0.0145, 0.181], ...thrown([[0.012, 0.187], [0.02, 0.2], [0.023, 0.215], [0.018, 0.229], [0, 0.235]], 10)], x, y, z, 0xffffff, { seg: 28 })
  },
  mug: (k, x, y, z, c = 0xd9654a) => {
    k.lathe('gloss', [[0, 0], [0.036, 0], [0.039, 0.004], [0.039, 0.088], [0.036, 0.088], [0.035, 0.01], [0, 0.008]], x, y, z, c)
    k.add('gloss', new T.TorusGeometry(0.025, 0.0055, 8, 16, PI), [x + 0.037, y + 0.046, z], c, { rz: -PI / 2 })
  },
  plantpot: (k, x, y, z, c = 0xb9673f) => {
    k.lathe('matte', [[0, 0], [0.04, 0], [0.052, 0.075], [0.058, 0.076], [0.058, 0.094], [0.05, 0.094], [0.048, 0.08], [0, 0.08]], x, y, z, c)
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4,
        l = 0.09 + k.r() * 0.08,
        lift = 0.45 + k.r() * 0.8
      k.sheet('matte', 2, 5, (u, v) => {
        const s = (u - 0.5) * 0.034 * sin(PI * (0.06 + v * 0.94)),
          out = l * v * cos(lift) + 0.01,
          up = l * (v * sin(lift) - v * v * 0.35) - abs(u - 0.5) * 0.008
        return [out * cos(a) - s * sin(a), up, out * sin(a) + s * cos(a)]
      }, k.pick([0x4f7f45, 0x6a9a55, 0x3f6d3c]), { at: [x, y + 0.08, z] })
    }
  },
  scales: (k, x, y, z) => {
    k.lathe('metal', [[0, 0], [0.05, 0], [0.05, 0.01], [0.008, 0.02], [0.005, 0.2], [0, 0.21]], x, y, z, BRASS)
    k.rod('metal', 0.0035, 0.2, x, y + 0.19, z, BRASS, { axis: 'x', seg: 8 })
    for (const s of [-1, 1]) {
      k.lathe('metal', [[0, 0], [0.03, 0.004], [0.038, 0.012]], x + s * 0.098, y + 0.075, z, BRASS)
      for (const e of [-1, 1]) k.rod('metal', 0.0008, 0.112, x + s * 0.098 + e * 0.017, y + 0.138, z, BRASS, { rz: e * 0.32, seg: 4 })
    }
  },
  kite: (k, x, y, z) =>
    k.at(x, y, z, [0, -0.2, 0.2], () => {
      k.sheet('linen', 2, 2, (u, v) => [(u - 0.5) * 0.17 * (1 - abs(v - 0.4) * 1.55), 0.24 * (1 - v), abs(u - 0.5) * -0.02], 0xc94a3a)
      k.rod('wood', 0.0024, 0.24, 0, 0.12, 0.004, 0xd9b98a, { seg: 6 })
      k.rod('wood', 0.0024, 0.16, 0, 0.145, 0.004, 0xd9b98a, { axis: 'x', seg: 6 })
    }),
  robot: (k, x, y, z) => {
    k.box('satin', 0.06, 0.066, 0.042, x, y + 0.065, z, 0x5fb0a8, { r: 0.008, seg: 2 })
    k.box('satin', 0.048, 0.036, 0.038, x, y + 0.12, z, 0xe9e4d8, { r: 0.008, seg: 2 })
    for (const s of [-1, 1]) {
      k.box('satin', 0.018, 0.034, 0.03, x + s * 0.017, y + 0.017, z, IRON)
      k.box('satin', 0.012, 0.05, 0.016, x + s * 0.038, y + 0.068, z, IRON)
      k.rod('metal', 0.007, 0.004, x + s * 0.011, y + 0.123, z + 0.02, 0xf0b43c, { axis: 'z', seg: 10 })
    }
    k.rod('metal', 0.0015, 0.024, x, y + 0.148, z, STEEL, { seg: 5 })
  },
  letters: (k, x, y, z, n = 14) => {
    for (let i = 0; i < n; i++) k.page(k.pick(['letter', 'postcard', 'plain', 'plain']), 0.14, 0.095, x + (k.r() - 0.5) * 0.006, y + 0.047, z - i * 0.0045, { rx: -0.1, colour: k.pick([0xffffff, 0xf2dcc8, 0xdfe6ee]) })
    k.box('wood', 0.17, 0.05, 0.012, x, y + 0.025, z + 0.016, 0xb07a4a)
    k.box('wood', 0.17, 0.008, 0.1, x, y + 0.004, z - 0.03, 0xb07a4a)
  },
  radio: (k, x, y, z, c = 0xb9483a) => {
    k.box('satin', 0.24, 0.14, 0.075, x, y + 0.073, z, c, { r: 0.02, seg: 3 })
    k.box('matte', 0.12, 0.1, 0.004, x - 0.045, y + 0.073, z + 0.037, 0xd9cdb4, { r: 0.002 })
    for (let i = 0; i < 9; i++) k.box('matte', 0.112, 0.003, 0.002, x - 0.045, y + 0.032 + i * 0.0102, z + 0.04, 0x4a4038, { r: 0 })
    k.box('satin', 0.07, 0.03, 0.003, x + 0.065, y + 0.106, z + 0.037, 0xf4ecd4, { r: 0 })
    k.rod('metal', 0.019, 0.014, x + 0.065, y + 0.056, z + 0.043, STEEL, { axis: 'z', seg: 18 })
    k.rod('metal', 0.0016, 0.26, x + 0.1, y + 0.26, z - 0.02, STEEL, { rz: -0.3, seg: 5 })
  },
  kettle: (k, x, y, z, c = 0xc9472f) => {
    k.lathe('gloss', [[0, 0], [0.085, 0], [0.095, 0.02], [0.088, 0.09], [0.05, 0.135], [0.035, 0.14], [0, 0.146]], x, y, z, c)
    k.ball('satin', 0.012, x, y + 0.156, z, IRON, { seg: 10, rows: 7 })
    k.tube('satin', [[x - 0.07, y + 0.11, z], [x - 0.06, y + 0.2, z], [x + 0.03, y + 0.215, z], [x + 0.07, y + 0.11, z]], 0.007, IRON, { steps: 18 })
    k.tube('gloss', [[x + 0.075, y + 0.06, z], [x + 0.12, y + 0.09, z], [x + 0.14, y + 0.125, z]], 0.012, c, { steps: 8 })
  },
  pot: (k, x, y, z, c = 0xb9bdc2) => {
    k.lathe('metal', [[0, 0], [0.095, 0], [0.1, 0.006], [0.1, 0.105], [0.104, 0.108], [0.1, 0.112], [0.06, 0.128], [0, 0.132]], x, y, z, c)
    k.ball('satin', 0.014, x, y + 0.146, z, IRON, { seg: 12, rows: 8 })
    for (const s of [-1, 1]) k.tube('satin', [[x + s * 0.098, y + 0.085, z - 0.03], [x + s * 0.13, y + 0.088, z - 0.022], [x + s * 0.13, y + 0.088, z + 0.022], [x + s * 0.098, y + 0.085, z + 0.03]], 0.0055, IRON, { steps: 12 })
  },
}
export const FULL = Array.from({ length: 31 }, (_, i) => i),
  LEATHER = [0, 1, 2, 3, 4, 5, 6, 7],
  WARM = [8, 9, 11, 12, 16, 18, 20, 21, 23],
  BRIGHT = [9, 11, 14, 24, 26, 27, 28, 29, 13],
  TECH = [24, 25, 26, 27, 28, 29, 30, 19]
// What stands on each person's shelves: which books, how full, and the objects between them.
const SHELVES = {
  ana: [WARM, 0.7, ['tin', 'photo', 'jug', 'plantpot', 'bowl', 'jar']],
  peter: [[6, 25, 30, 19, 4, 12], 0.45, ['award', 'binders', 'trophy', 'globe', 'binders', 'award']],
  tomas: [[2, 5, 8, 16, 20], 0.5, ['records', 'photo', 'trophy', 'records', 'radio', 'tin']],
  lena: [BRIGHT, 0.6, ['bear', 'blocks', 'globe', 'tin', 'bear', 'photo']],
  nina: [BRIGHT, 0.35, ['binders', 'plantpot', 'trophy', 'binders', 'photo', 'mug']],
  david: [TECH, 0.85, ['cube', 'robot', 'mug', 'binders', 'plantpot', 'robot']],
  ibrahim: [LEATHER, 0.95, ['scales', 'globe', 'kite', 'photo', 'vase', 'brassBowl']],
  ben: [FULL, 1, ['brassBowl', 'figurine', 'candle', 'globe']],
  benLate: [FULL, 0.4, ['brassBowl', 'plantpot']],
  julia: [WARM, 0.35, ['decanter', 'glasses', 'candle', 'hatbox', 'jug', 'glasses']],
  juliaRest: [WARM, 0.4, ['hatbox', 'photo', 'candle', 'hatbox', 'vase', 'letters']],
  olga: [[8, 16, 18, 20, 21, 3, 4], 0.55, ['figurine', 'yarn', 'photo', 'vase', 'figurine', 'yarn']],
  rosa: [WARM, 0.5, ['letters', 'plantpot', 'photo', 'jar', 'letters', 'bowl']],
  samuel: [WARM, 0.5, ['radio', 'photo', 'jug']],
  esther: [WARM, 0.5, ['plantpot', 'photo', 'jar']],
}

// ---------- furniture ----------
/** Planks side by side, each with its own grain. */
export const planks = (k, m, w, t, d, x, y, z, colour, n = 5) => {
  for (let i = 0; i < n; i++) k.box(m, w, t, d / n - 0.0006, x, y, z - d / 2 + (d / n) * (i + 0.5), new T.Color(colour).multiplyScalar(0.94 + k.r() * 0.12), { r: 0.0014 })
}
const taper = (k, m, x, z, h, c, big = 0.034, small = 0.02, lean = 0) => {
  const top = ring(big, big, big * 0.25, h, 2),
    foot = ring(small, small, small * 0.25, 0, 2)
  k.loft(m, [foot.map(([a, b, q]) => [a + x + Math.sign(x) * lean, b, q + z + Math.sign(z) * lean]), top.map(([a, b, q]) => [a + x, b, q + z])], c, { caps: [0] })
}
/** A panelled door or drawer front in the x-y plane, facing +z. */
export const shaker = (k, m, w, h, x, y, z, c, rail = 0.055) => {
  k.box(m, w - 0.02, h - 0.02, 0.012, x, y, z - 0.011, new T.Color(c).multiplyScalar(0.94), { r: 0 })
  for (const s of [-1, 1]) {
    k.box(m, rail, h, 0.02, x + (s * (w - rail)) / 2, y, z + 0.002, c, { r: 0.0025 })
    k.box(m, w - rail * 2, rail, 0.02, x, y + (s * (h - rail)) / 2, z + 0.002, c, { r: 0.0025 })
  }
}
export const pull = (k, x, y, z, long, c = STEEL, up = false) => {
  const e = long / 2,
    p = up ? [[x, y - e, z], [x, y - e, z + 0.026], [x, y + e, z + 0.026], [x, y + e, z]] : [[x - e, y, z], [x - e, y, z + 0.026], [x + e, y, z + 0.026], [x + e, y, z]]
  k.tube('metal', p, 0.0048, c, { steps: 22, seg: 7, tension: 0.12 })
}
const castor = (k, x, z, y = 0.1) => {
  k.rod('matte', y * 0.42, 0.022, x, y * 0.42, z, 0x33363b, { axis: 'x', seg: 14 })
  k.box('metal', 0.034, y * 0.5, 0.03, x, y * 0.78, z, STEEL)
}
const drape = (x, half, top, low) => {
  // Arc length across a bed top, over a rounded edge, then straight down.
  const r = 0.055,
    flat = half - r,
    a = abs(x),
    s = Math.sign(x)
  if (a < flat) return [x, top]
  const t = (a - flat) / r
  if (t < PI / 2) return [s * (flat + r * sin(t)), top - r * (1 - cos(t))]
  return [s * (half + 0.012 * (t - PI / 2)), max(low, top - r - (a - flat - (r * PI) / 2))]
}
/** Bed clothes with soft folds. `person` is a height in metres when someone lies beneath, else 0. */
const crease = (x, y) => (1 - abs(noise(x, y))) ** 3
function cover(k, material, c, { half, top, low, z0, z1, person = 0, shift = 0, thick = 1, nu = 64, nv = 52, quilted = 0, dim, uv, hem, fine = 0 }) {
  const reach = half + (top - low),
    head = 0.86 - person + shift
  const at = (u, v) => {
    const across = (u * 2 - 1) * reach,
      z = mix(z0, z1, v),
      f = 0.55 * crease(across * 1.7 + z * 1.1 + 3, z * 1.5 - across * 0.8) + 0.3 * crease(across * 3.4 - z * 2.1, z * 2.6 + 7) + 0.25 * noise(across * 7, z * 7),
      fall = clamp((abs(across) - half) * 6, 0, 1),
      seam = quilted ? min(abs(sin((across + z) * quilted)), abs(sin((across - z) * quilted))) ** 0.6 : 1
    let [x, y] = drape(across, half, top, low)
    if (person) {
      // Shoulders and hands, then the legs lying a little apart, then toes: broad enough that nothing shows through.
      const at = clamp((z - head) / person, 0, 1.06),
        down = ease(at, 0.5, 0.75),
        body = mix(0.315, 0.275, down) + 0.11 * ease(at, 0.86, 0.95),
        broad = mix(0.375, 0.3, down) * (person / 1.75) ** 0.5,
        between = down * 0.035 * Math.exp(-((x / 0.05) ** 2))
      y += (person / 1.75) ** 0.7 * (body - between) * Math.exp(-(abs(x / broad) ** 4)) * (1 - fall) * (1 - ease(z, 0.95, 1.0))
    }
    const end = ease(v, 0, 0.03) * ease(v, 1, 0.97)
    y += thick * (0.008 + 0.042 * f + 0.024 * seam) * (1 - fall) * (0.35 + 0.65 * end) + fine * (1 - fall) * end * (0.6 * crease(across * 6 + z * 2, z * 4.4 - across * 1.5 + 9) + 0.4 * crease(across * 3 - z * 5, z * 3 + 4))
    const wave = sin(z * 21 + 3 * noise(z * 3, 1)) * (0.6 + 0.4 * noise(z * 5, 4))
    x += Math.sign(across) * fall * thick * (0.02 + 0.016 * wave + 0.012 * seam)
    if (fall > 0.9) y += 0.01 * wave
    return [x, y, z + (f - 0.4) * 0.02 * end]
  }
  k.sheet(material, nu, nv, at, c, { dim, uv })
  // A bound edge all round, as thick as the cloth is.
  if (hem) {
    const run = (n, f) => k.tube('linen', Array.from({ length: n }, (_, i) => f(i / (n - 1))), 0.0065, hem, { steps: n * 2, seg: 8 })
    run(40, (t) => at(0.001, t)), run(40, (t) => at(0.999, t)), run(56, (t) => at(t, 0.998)), run(56, (t) => at(t, 0.002))
  }
}
/** A printed counterpane: patchwork or stars, over the linen's own weave. */
const counterpane = (kind) =>
  once('counterpane ' + kind, () => {
    const r = seeded(kind),
      s = surface('linen', { u: 4, plain: true }),
      map = paint(1024, 1024, (c) => {
        if (kind === 'stars') {
          c.fillStyle = '#7f93b8'
          c.fillRect(0, 0, 1024, 1024)
          for (let i = 0; i < 90; i++) {
            const [x, y, q] = [((i * 0.618) % 1) * 1024, (i / 90) * 1024, 9 + r() * 16]
            c.fillStyle = i % 3 ? '#f1e1ae' : '#d5ddef'
            c.beginPath()
            for (let p = 0; p < 10; p++) c.lineTo(x + cos((p * PI) / 5 + i) * (p % 2 ? q * 0.45 : q), y + sin((p * PI) / 5 + i) * (p % 2 ? q * 0.45 : q))
            c.fill()
          }
          return
        }
        const ink = ['#d9a0b4', '#f2dfc4', '#e0a860', '#86a77a', '#b7c6de', '#f0ece0', '#c9715a']
        for (let y = 0; y < 8; y++)
          for (let x = 0; x < 8; x++) {
            const [a, b] = [whole(r() * 7), whole(r() * 6)],
              px = x * 128,
              py = y * 128
            c.fillStyle = ink[a]
            c.fillRect(px, py, 128, 128)
            c.fillStyle = ink[(a + 1 + b) % 7]
            c.beginPath()
            if ((x + y) % 2) c.moveTo(px + 64, py + 10), c.lineTo(px + 118, py + 64), c.lineTo(px + 64, py + 118), c.lineTo(px + 10, py + 64)
            else c.moveTo(px, py), c.lineTo(px + 128, py), c.lineTo(px, py + 128)
            c.fill()
            c.fillStyle = 'rgba(255,255,255,.5)'
            for (let i = 0; i < 26; i++) c.fillRect(px + r() * 124, py + r() * 124, 3, 3)
            c.strokeStyle = 'rgba(70,50,50,.3)'
            c.lineWidth = 2
            c.strokeRect(px + 1, py + 1, 126, 126)
          }
      })
    map.anisotropy = 8
    return new T.MeshPhysicalMaterial({ map, normalMap: s.normalMap, normalScale: s.normalScale, roughness: 0.95, vertexColors: true, side: T.DoubleSide, sheen: 0.5, sheenRoughness: 0.6, sheenColor: new T.Color(0x55504a) })
  })
export const pillow = (k, x, y, z, w, d, h, c, m = 'linen', turn = 0) => {
  for (const s of [1, -1])
    k.sheet(m, 18, 14, (u, v) => {
      const a = u * 2 - 1,
        b = v * 2 - 1,
        lift = ((1 - abs(a) ** 2.6) * (1 - abs(b) ** 2.6)) ** 0.55,
        dent = s > 0 ? 0.3 * Math.exp(-((a * 1.7) ** 2) - (b * 1.6) ** 2) : 0
      return [(w / 2) * a * (1 - 0.05 * (1 - b * b)), s * (h / 2) * lift * (1 - dent) + 0.004 * noise(a * 6 + x, b * 6) * lift, (d / 2) * b * (1 - 0.07 * (1 - a * a))]
    }, c, { at: [x, y + h / 2, z], ry: turn })
}
const fringe = (k, m, n, wide, at, long, colour) => {
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1) - 0.5) * wide
    at(x, long * (0.85 + k.r() * 0.3), (k.r() - 0.5) * 0.012, typeof colour === 'function' ? colour(i) : colour)
  }
}
/** Knobs, drawers, doors: a run of base units with a worktop from -behind to +0.32. */
function cabinets(k, w, back, { basin = false } = {}) {
  const care = w.care,
    c = care ? 0xe8ebe8 : w.home.paint,
    m = care ? 'satin' : 'painted',
    grip = care || w.life === 'david' ? STEEL : BRASS
  for (const s of [-1, 1]) k.box(m, 0.018, 0.8, back + 0.28, s * 0.886, 0.505, (0.28 - back) / 2, c, { r: 0.001 })
  k.box(m, 1.76, 0.018, back + 0.26, 0, 0.115, (0.26 - back) / 2, c, { r: 0 })
  k.box(m, 1.76, 0.8, 0.012, 0, 0.505, 0.27, new T.Color(c).multiplyScalar(0.55), { r: 0 })
  k.box('matte', 1.74, 0.1, 0.02, 0, 0.05, 0.215, 0x2a2724, { r: 0 })
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.596
    if (i === 1 && !basin && !care) {
      for (const [y, h] of [[0.82, 0.156], [0.61, 0.246], [0.297, 0.362]]) {
        shaker(k, m, 0.588, h, x, y, 0.294, c, 0.042)
        pull(k, x, y + (h > 0.3 ? 0.09 : 0), 0.303, 0.13, grip)
      }
      continue
    }
    if (care) k.box(m, 0.588, 0.156, 0.02, x, 0.82, 0.29, c, { r: 0.003 })
    else shaker(k, m, 0.588, 0.156, x, 0.82, 0.294, c, 0.042)
    care ? k.box(m, 0.588, 0.61, 0.02, x, 0.423, 0.29, c, { r: 0.003 }) : shaker(k, m, 0.588, 0.61, x, 0.423, 0.294, c)
    basin || pull(k, x, 0.82, 0.3, 0.13, grip)
    pull(k, x + (i === 2 ? -0.24 : 0.24), 0.62, 0.3, 0.13, grip, true)
  }
}
function worktop(k, w, back, hole) {
  const wood = !w.care && w.life !== 'ana',
    s = new T.Shape([[-0.9, -0.322], [0.9, -0.322], [0.9, back], [-0.9, back]].map((p) => new T.Vector2(...p)))
  if (hole) s.holes.push(new T.Path(hole.map((p) => new T.Vector2(...p))))
  const g = new T.ExtrudeGeometry(s, { depth: 0.032, bevelThickness: 0.004, bevelSize: 0.004, bevelOffset: -0.004, bevelSegments: 2, curveSegments: 1 })
  g.rotateX(-PI / 2)
  const c = w.care ? 0x8f989c : wood ? 0xc99a68 : 0x5a4a42
  k.add(wood ? 'wood' : 'satin', g, [0, 0.909, 0], c)
  k.box(wood ? 'wood' : 'satin', 1.796, 0.05, 0.014, 0, 0.968, -back + 0.009, c)
}
const TV = {
  olga: (c, W, H) => {
    // A travel programme nobody has to follow.
    c.drawImage(picture('sea', 5).image, 0, 0, W, H)
    c.fillStyle = 'rgba(20,40,80,.55)'
    c.fillRect(0, H - 52, W, 34)
    c.fillStyle = '#e8ecf4'
    for (let i = 0; i < 9; i++) c.fillRect(24 + i * 38, H - 40, 28, 8)
  },
  nina: (c, W, H) => {
    c.fillStyle = '#141a30'
    c.fillRect(0, 0, W, H)
    c.drawImage(picture('city', 6).image, 0, 0, W, H * 0.62)
    for (let i = 0; i < 5; i++) {
      c.fillStyle = ['#e58ab0', '#7d9cff', '#8fd0c8', '#e0b060', '#a58be8'][i]
      c.fillRect(22 + i * 97, H * 0.68, 84, 62)
    }
  },
  david: (c, W, H) => {
    c.fillStyle = '#f5f7f9'
    c.fillRect(0, 0, W, H)
    c.fillStyle = '#2c5f7c'
    c.fillRect(30, 26, 210, 14)
    for (let i = 0; i < 9; i++) c.fillRect(40 + i * 48, 236 - (i * 37) % 130 - 20, 28, (i * 37) % 130 + 20)
    c.strokeStyle = '#d9654a'
    c.lineWidth = 5
    c.beginPath()
    for (let i = 0; i < 9; i++) c.lineTo(54 + i * 48, 180 - i * 11 + (i % 2) * 22)
    c.stroke()
  },
}
const DISPLAY = {
  code: (c, W, H) => {
    const r = seeded('code')
    c.fillStyle = '#10151d'
    c.fillRect(0, 0, W, H)
    c.fillStyle = '#171e29'
    c.fillRect(0, 0, 84, H)
    for (let l = 0; l < 24; l++) {
      c.fillStyle = '#33404f'
      c.fillRect(92, 14 + l * 11, 9, 4)
      let x = 112 + (whole(r() * 4) % 4) * 16
      for (let n = whole(r() * 6); n > 0; n--) {
        const q = 12 + r() * 46
        c.fillStyle = k5[whole(r() * 5)]
        c.fillRect(x, 13 + l * 11, q, 5)
        x += q + 7
      }
      if (l < 15) {
        c.fillStyle = '#55657a'
        c.fillRect(12 + (l % 3) * 7, 16 + l * 15, 34 + r() * 22, 4)
      }
    }
    c.fillStyle = '#e8f2ff'
    c.fillRect(250, 145, 3, 11)
  },
  table: (c, W, H) => {
    const r = seeded('table')
    c.fillStyle = '#eef2f5'
    c.fillRect(0, 0, W, H)
    c.fillStyle = '#23486a'
    c.fillRect(0, 0, W, 26)
    for (let y = 0; y < 15; y++)
      for (let x = 0; x < 9; x++) {
        c.fillStyle = y ? (y % 2 ? '#fff' : '#e2eaf0') : '#b9cad8'
        c.fillRect(8 + x * 36, 34 + y * 16.4, 35, 15.4)
        c.fillStyle = r() > 0.85 ? '#2f8f5f' : '#7f8c98'
        c.fillRect(14 + x * 36, 40 + y * 16.4, 10 + r() * 17, 4)
      }
    for (let i = 0; i < 7; i++) {
      c.fillStyle = '#3f86b8'
      c.fillRect(352 + i * 21, 210 - i * 19, 14, 40 + i * 19)
    }
  },
  week: (c, W, H) => {
    const r = seeded('week')
    c.fillStyle = '#fbf9fd'
    c.fillRect(0, 0, W, H)
    c.fillStyle = '#8a4a78'
    c.fillRect(0, 0, W, 24)
    for (let d = 0; d < 5; d++) {
      c.fillStyle = d % 2 ? '#f3eef6' : '#fff'
      c.fillRect(20 + d * 98, 30, 96, H)
      for (let i = 0; i < 4; i++) {
        c.fillStyle = ['#f0a8c4', '#a9b8f0', '#f2d08a', '#a5d8cc'][whole(r() * 4)]
        c.fillRect(24 + d * 98, 38 + i * 60 + r() * 14, 88, 24 + r() * 24)
      }
    }
  },
}
const k5 = ['#7fb8e8', '#c99ae0', '#9fd08a', '#e8b070', '#b8c4d2']

const MAKE = {
  table(k, w) {
    const { home } = w,
      top = guests(w, 'table')[0]?.y ?? 0.8,
      low = top < 0.7,
      plain = w.care || w.office,
      court = /court/i.test(w.place)
    if (plain) {
      // Birch in a waiting room, laminate elsewhere: mid tones, so that paper lying there keeps its edges.
      const birch = /clinic/i.test(w.place)
      k.box(birch ? 'wood' : 'satin', 1.5, 0.026, 0.85, 0, top - 0.0135, 0, birch ? 0xb08455 : w.office ? 0x8f8a84 : /visiting/i.test(w.place) ? 0x68767c : 0x7a8d84, { r: 0.006, seg: 2 })
      for (const s of [-1, 1]) k.box('satin', 1.502, 0.018, 0.004, 0, top - 0.0135, s * 0.4245, 0x4a423a, { r: 0.001 })
      k.box('matte', 1.49, 0.01, 0.84, 0, top - 0.03, 0, 0x5a4a3c, { r: 0 })
      for (const s of [-1, 1]) {
        k.tube('metal', [[s * 0.62, 0.012, 0.36], [s * 0.62, top - 0.05, 0.31], [s * 0.62, top - 0.05, -0.31], [s * 0.62, 0.012, -0.36]], 0.014, 0x9a9fa5, { steps: 46, tension: 0.08 })
        for (const e of [-1, 1]) k.rod('matte', 0.02, 0.014, s * 0.62, 0.007, e * 0.36, 0x222326)
      }
      k.rod('metal', 0.011, 1.24, 0, top - 0.055, 0, 0x9a9fa5, { axis: 'x' })
      if (/visiting/i.test(w.place)) for (const s of [-1, 1]) for (const e of [-1, 1]) k.box('metal', 0.09, 0.006, 0.07, s * 0.62, 0.003, e * 0.36, 0x8a8f95)
    } else {
      planks(k, 'wood', 1.33, 0.03, 0.85, 0, top - 0.015, 0, home.wood)
      for (const s of [-1, 1]) k.box('wood', 0.084, 0.03, 0.85, s * 0.708, top - 0.015, 0, home.wood)
      const rail = low ? 0.06 : 0.09
      for (const s of [-1, 1]) {
        k.box('wood', 1.3, rail, 0.02, 0, top - 0.03 - rail / 2, s * 0.35, home.wood)
        k.box('wood', 0.02, rail, 0.68, s * 0.66, top - 0.03 - rail / 2, 0, home.wood)
        for (const e of [-1, 1]) taper(k, 'wood', s * 0.665, e * 0.355, top - 0.03, home.wood, 0.034, low ? 0.016 : 0.021, low ? 0.04 : 0)
      }
      if (court) {
        k.box('wood', 1.28, 0.44, 0.016, 0, 0.48, 0.34, home.wood)
        for (const s of [-1, 1]) k.box('wood', 0.02, 0.44, 0.66, s * 0.655, 0.48, 0, home.wood)
      }
      if (low) {
        planks(k, 'wood', 1.26, 0.014, 0.6, 0, 0.17, 0, home.wood, 4)
        k.stack(3, -0.3, 0.177, 0.05, BRIGHT, 0.26)
        for (const s of [-1, 1]) for (const e of [-1, 1]) k.box('wood', 0.05, 0.03, 0.03, s * 0.65, 0.155, e * 0.3, home.wood)
      }
    }
    // A few signs of use, kept away from the keepsakes and the places people sit.
    const free = clearOf(w, 'table'),
      spots = [[-0.52, -0.2], [0.52, -0.22], [0.5, 0.2], [-0.52, 0.24], [0, -0.3]].filter(([x, z]) => free(x, z, 0.17))
    const next = () => spots.shift(),
      put = (f) => ((s) => s && f(...s))(next())
    if (/kitchen|dinner|supper/i.test(w.place)) {
      put((x, z) => {
        k.lathe('gloss', bowl(0.13, 0.075), x, top, z, w.life === 'samuel' ? 0xc9b896 : 0xb9ad9a)
        const main = w.life === 'samuel' ? 'green' : 'orange'
        for (let i = 0; i < 6; i++) fruit(k, i % 3 ? main : 'apple', x + 0.057 * cos(i * 1.26) * (i ? 1 : 0), top + (i ? 0.03 : 0.066), z + 0.057 * sin(i * 1.26) * (i ? 1 : 0), i + 1)
      })
      put((x, z) => {
        for (const s of [-1, 1]) {
          k.lathe('glass', [[0.018, 0], [0.02, 0.05], [0.014, 0.06]], x + s * 0.026, top, z, 0xffffff, { seg: 14 })
          k.rod('matte', 0.0155, 0.032, x + s * 0.026, top + 0.018, z, s > 0 ? 0xf4f2ec : 0x3a302a, { seg: 14 })
          k.lathe('metal', [[0.0145, 0], [0.0145, 0.014], [0, 0.02]], x + s * 0.026, top + 0.058, z, STEEL, { seg: 14 })
        }
      })
      if (w.life === 'julia')
        for (const [x, z] of [[-0.5, 0], [0.5, 0], [0, 0.31], [0, -0.31]])
          if (free(x, z, 0.1)) {
            k.lathe('gloss', [[0, 0.004], [0.075, 0.003], [0.125, 0.014], [0.127, 0.017], [0.1265, 0.0172], [0.1195, 0.0158], [0.119, 0.0157], [0.079, 0.0088], [0.0785, 0.0085], [0.075, 0.008], [0, 0.008]], x, top, z, 0xa39783, { seg: 44, dim: (a, b, c) => ((d) => (d > 0.1192 ? [0.02, 0.07, 0.11] : d < 0.0788 && d > 0.0745 ? 0.6 : 1))(hypot(a, c)) })
            // Knife, fork and a folded napkin, laid from where one sits.
            const a = Math.atan2(x, z)
            k.at(x, top, z, a, () => {
              k.box('metal', 0.011, 0.002, 0.2, 0.15, 0.0015, 0, STEEL, { r: 0.0009 })
              k.box('metal', 0.008, 0.002, 0.12, -0.15, 0.0015, 0.03, STEEL, { r: 0.0009 })
              for (let i = -1.5; i < 2; i++) k.box('metal', 0.0024, 0.002, 0.05, -0.15 + i * 0.0052, 0.0015, -0.055, STEEL, { r: 0.0009 })
              k.box('metal', 0.02, 0.002, 0.016, -0.15, 0.0015, -0.026, STEEL, { r: 0.0009 })
              k.box('linen', 0.07, 0.006, 0.16, -0.205, 0.0035, 0.005, home.soft, { r: 0.0025, seg: 2 })
            })
          }
    } else if (w.care && !/visiting/i.test(w.place)) put((x, z) => k.stack(3, x - 0.06, top, z, BRIGHT, 0.25))
    else if (w.office) put((x, z) => (k.page('chart', 0.21, 0.29, x, top + 0.0015, z, { rx: -PI / 2, ry: 0.2 }), k.rod('satin', 0.0045, 0.14, x + 0.02, top + 0.007, z + 0.02, 0x2a4f8a, { axis: 'x', seg: 8 })))
    else if (court) put((x, z) => (k.stack(3, x - 0.1, top, z, LEATHER, 0.24), THINGS.decanter(k, x + 0.24, top, z)))
    else if (low) put((x, z) => (THINGS.candle(k, x, top, z, home.soft), THINGS.mug(k, x + 0.12, top, z + 0.1, home.cloth)))
    else put((x, z) => THINGS.vase(k, x, top, z, home.accent))
    return k.done([0.78, 0.46], [], top)
  },

  desk(k, w) {
    const { home } = w,
      free = clearOf(w, 'desk'),
      founder = w.life === 'peter'
    if ((w.care || w.office) && !founder) {
      // The office pattern desk, a little narrower than the original so ward aisles stay open.
      const { group } = k.done(),
        extra = new Kit(w.seed + 'desk')
      group.add(baked('metal_office_desk', 0.8, 0.84))
      dressDesk(extra, w, free, 0.78)
      extra.levels = [0.78]
      const top = extra.done()
      group.add(...top.group.children)
      return { group, foot: [0.86, 0.48], lamps: [], y: 0.8 }
    }
    const wide = 1.7,
      deep = 0.94,
      c = home.wood
    planks(k, 'wood', wide - 0.004, 0.028, deep, 0, 0.786, 0, c)
    for (const s of [-1, 1]) {
      const x = s * 0.62
      for (const e of [-1, 1]) k.box('wood', 0.02, 0.67, 0.8, x + e * 0.19, 0.437, 0, c)
      k.box('wood', 0.38, 0.65, 0.016, x, 0.437, -0.39, c)
      k.box('wood', 0.36, 0.016, 0.78, x, 0.11, 0, c)
      ;[[0.69, 0.15], [0.525, 0.165], [0.275, 0.32]].forEach(([y, h]) => {
        k.box('wood', 0.352, h - 0.008, 0.022, x, y, 0.396, c, { r: 0.004 })
        k.box('wood', 0.34, h, 0.01, x, y, 0.383, 0x2a1a10, { r: 0 })
        founder ? pull(k, x, y + h * 0.2, 0.406, 0.12, BRASS) : k.ball('metal', 0.013, x, y, 0.418, BRASS, { seg: 14, rows: 8 })
      })
      for (const e of [-1, 1]) for (const f of [-1, 1]) taper(k, 'wood', x + e * 0.17, f * 0.36, 0.1, c, 0.024, 0.017)
    }
    k.box('wood', 0.86, 0.09, 0.02, 0, 0.727, 0.38, c)
    k.ball('metal', 0.011, 0, 0.727, 0.4, BRASS, { seg: 12, rows: 8 })
    k.box('wood', 0.86, 0.42, 0.016, 0, 0.56, -0.38, c)
    if (founder) k.box('leather', 0.8, 0.002, 0.46, 0, 0.8002, 0.18, 0x26352f, { r: 0 })
    dressDesk(k, w, free, 0.8)
    return k.done([0.86, 0.47], [], 0.8)
  },

  monitor(k, w) {
    const kind = w.life === 'peter' ? 'table' : w.life === 'nina' ? ((w.index ?? 1) % 2 ? 'week' : 'table') : 'code',
      Y = 1.11
    k.box('satin', 0.64, 0.38, 0.022, 0, Y, 0, 0x1c1e22, { r: 0.008, seg: 2 })
    k.box('satin', 0.4, 0.2, 0.03, 0, Y, -0.02, 0x1c1e22, { r: 0.012, seg: 2 })
    const face = new T.PlaneGeometry(0.612, 0.346)
    k.add(screen(kind, DISPLAY[kind]), face, [0, Y + 0.004, 0.0122], new T.Color(1.15, 1.18, 1.25), { uv: 'keep' })
    k.box('metal', 0.05, 0.24, 0.014, 0, 0.93, -0.035, 0x8d9298)
    k.box('metal', 0.24, 0.008, 0.17, 0, 0.8045, -0.02, 0x8d9298, { r: 0.003 })
    const dark = kind !== 'week' ? 0x26282d : 0x9a96a4, cap = kind === 'week' ? 0xbdb9c4 : 0x3a3d44
    k.box('satin', 0.42, 0.014, 0.125, -0.02, 0.8085, 0.225, dark, { r: 0.005, rx: 0.03 })
    for (let r = 0; r < 5; r++)
      for (let i = 0; i < 15; i++) {
        if (r === 4 && i > 3 && i < 10) continue
        k.box('satin', 0.0225, 0.006, 0.0185, -0.02 + (i - 7) * 0.0266, 0.8175 - (r - 2) * 0.0007, 0.178 + r * 0.0232, new T.Color(cap).multiplyScalar(0.9 + ((i * 7 + r * 5) % 4) * 0.05), { r: 0.0015 }), k.box('matte', 0.005 + ((i + r) % 3) * 0.0015, 0.0006, 0.0055, -0.024 + (i - 7) * 0.0266, 0.8209 - (r - 2) * 0.0007, 0.174 + r * 0.0232, kind === 'week' ? 0x3a3644 : 0xb8bcc4, { r: 0 })
      }
    k.box('satin', 0.155, 0.006, 0.0185, -0.033, 0.816, 0.178 + 4 * 0.0232, new T.Color(cap).multiplyScalar(1.08), { r: 0.0015 })
    k.ball('satin', 0.031, 0.27, 0.806, 0.23, dark, { s: [0.9, 0.7, 1.5], seg: 16 })
    if (w.life === 'david') k.page('sticky', 0.05, 0.05, 0.27, Y - 0.14, 0.013, { curl: 0.12, rz: 0.08 })
    if (w.life === 'nina') k.page('sticky', 0.05, 0.05, -0.27, Y + 0.13, 0.013, { curl: 0.12, colour: 0xffa8c8 })
    // From the screen itself: further out it would burn out whatever is held up before it.
    return k.done(null, [{ at: [0, 1.24, 0.28], colour: 0x9fc0ff, power: 1.7, range: 4 }], null)
  },

  counter(k, w) {
    const back = behind(w, 'counter', 0.25, 0.44),
      free = clearOf(w, 'counter'),
      { home } = w,
      z = -back + 0.13
    cabinets(k, w, back)
    worktop(k, w, back)
    if (w.care) {
      THINGS.kettle(k, -0.55, 0.945, -0.05, 0xe9ecec)
      ;[0xd9654a, 0x4f8fa8, 0xe0b040].forEach((c, i) => THINGS.mug(k, 0.32 + i * 0.12, 0.945, -0.1 + (i % 2) * 0.05, c))
      THINGS.canister(k, -0.24, 0.945, -0.11, 0xf0ece0)
      return k.done([0.9, 0.33], [], 0.945)
    }
    // Where the window is straight behind, nothing stands in its curtains or leans on its glass.
    const sill = w.life === 'samuel'
    ;[0, 1, 2].forEach((i) => THINGS.canister(k, (sill ? -0.545 : -0.8) + i * 0.135, 0.945, z - 0.02, w.life === 'ana' ? 0xe6d9bd : 0x3f6f86, 1.15 - i * 0.14))
    // Boards leaning on the upstand, and a jar of spoons.
    // They stand clear of the window's curtain, whichever kitchen it is.
    const by = 0.52
    if (sill) k.box('wood', 0.4, 0.018, 0.28, 0.6, 0.955, 0.0, 0xb9824e, { ry: 0.12, r: 0.006, seg: 2 }), k.box('wood', 0.3, 0.016, 0.2, 0.585, 0.972, 0.01, 0xe2bd8c, { ry: -0.06, r: 0.006, seg: 2 })
    else k.box('wood', 0.28, 0.4, 0.018, by, 1.145, -back + 0.075, 0xb9824e, { rx: -0.13, r: 0.006, seg: 2 }), k.box('wood', 0.2, 0.3, 0.016, by - 0.08, 1.094, -back + 0.105, 0xe2bd8c, { rx: -0.16, r: 0.006, seg: 2 })
    k.lathe('gloss', [[0, 0], [0.045, 0], [0.05, 0.02], [0.05, 0.13], [0.046, 0.13], [0.045, 0.012], [0, 0.01]], 0.2, 0.945, z, home.accent)
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05
      k.rod(i % 3 ? 'wood' : 'metal', 0.0042, 0.25, 0.2 + cos(a) * 0.026, 1.085, z + sin(a) * 0.026, i % 3 ? 0xd3a673 : STEEL, { rz: -cos(a) * 0.14, rx: sin(a) * 0.14, seg: 7 })
      k.ball(i % 3 ? 'wood' : 'metal', 0.021, 0.2 + cos(a) * 0.046, 1.215, z + sin(a) * 0.046, i % 3 ? 0xd3a673 : STEEL, { s: [0.9, 1.4, 0.35], ry: a, seg: 10, rows: 7 })
    }
    if (w.life === 'samuel') THINGS.radio(k, -0.12, 0.945, z + 0.02)
    else if (free(-0.24, 0, 0.1)) THINGS.jar(k, -0.3, 0.945, z), THINGS.jar(k, -0.2, 0.945, z + 0.03, 0x8a3a2a)
    return k.done([0.9, 0.33], [], 0.945)
  },

  sink(k, w) {
    const back = behind(w, 'sink', 0.25, 0.44),
      hole = [-0.43, 0.02, 0.2, 0.165]
    cabinets(k, w, back, { basin: true })
    const [hx, hz, hw, hd] = hole,
      cut = (g) => ring(hw + g, hd + g, 0.05 + g, 0, 4).map(([x, , z]) => [x + hx, -(z + hz)]).reverse()
    worktop(k, w, back, cut(0.012))
    // Pressed-steel basin with its drainer: the plates stand at 0.95 on the ribs.
    const plate = new T.Shape(ring(0.51, 0.235, 0.03, 0, 4).map(([x, , z]) => new T.Vector2(x - 0.2, -z - 0.01)))
    plate.holes.push(new T.Path(cut(0).map((p) => new T.Vector2(...p))))
    const g = new T.ExtrudeGeometry(plate, { depth: 0.001, bevelThickness: 0.0014, bevelSize: 0.003, bevelOffset: -0.003, bevelSegments: 1, curveSegments: 1 })
    g.rotateX(-PI / 2)
    k.add('metal', g, [0, 0.9452, 0], 0x85888b, { dim: (x, y, z) => 0.92 + 0.1 * noise(x * 60, z * 4) })
    const at = (d, y, r) => ring(hw + d, hd + d, r, y, 5).map(([x, q, z]) => [x + hx, q, z + hz])
    k.loft('metal', [at(-0.045, 0.762, 0.03), at(-0.012, 0.768, 0.05), at(-0.002, 0.79, 0.055), at(0, 0.93, 0.05), at(0.003, 0.947, 0.053)], 0xa9adb2, { caps: [0] })
    k.lathe('metal', [[0, 0], [0.026, 0.001], [0.03, 0.004]], hx, 0.7625, hz, 0x6d7176)
    for (let i = 0; i < 9; i++) k.rod('metal', 0.0032, 0.33, -0.15 + i * 0.05, 0.9484, 0.015, 0xa9adb1, { axis: 'z', seg: 6 })
    // Perforated strainer and the last drops between the ridges of the draining board.
    for (let i = 0; i < 8; i++) {
      const a = i * PI / 4
      k.rod('matte', 0.0036, 0.0006, hx + 0.016 * cos(a), 0.7633, hz + 0.016 * sin(a), 0x171d20, { seg: 8 })
    }
    const drops = seeded('drainer')
    for (let i = 0; i < 36; i++) {
      const x = -0.125 + (i % 8) * 0.05 + (drops() - 0.5) * 0.026
      k.ball('gloss', 0.001 + 0.003 * drops(), x, 0.9475, 0.015 + (drops() - 0.5) * 0.32, 0x8fadb4, { s: [1, 0.42, 1.3], seg: 7, rows: 4 })
    }
    const tz = -0.195
    k.lathe('metal', [[0, 0], [0.026, 0], [0.024, 0.01], [0.015, 0.016], [0.014, 0.05], [0, 0.05]], hx, 0.9475, tz, 0xd6d9dc)
    k.tube('metal', [[hx, 0.99, tz], [hx, 1.12, tz], [hx, 1.2, tz + 0.045], [hx, 1.2, tz + 0.115], [hx, 1.145, tz + 0.15], [hx, 1.125, tz + 0.15]], 0.0105, 0xd6d9dc, { steps: 36, seg: 12 })
    for (const s of [-1, 1]) {
      k.lathe('metal', [[0, 0], [0.018, 0], [0.012, 0.01], [0.01, 0.034], [0, 0.034]], hx + s * 0.095, 0.9475, tz, 0xd6d9dc)
      for (const a of [0, PI / 2]) k.rod('gloss', 0.0065, 0.056, hx + s * 0.095, 0.988, tz, WHITE, { rz: PI / 2, ry: a + 0.4, seg: 8 })
    }
    k.tube('metal', [[hx - 0.095, 0.955, tz], [hx, 0.962, tz], [hx + 0.095, 0.955, tz]], 0.009, 0xd6d9dc, { steps: 10 })
    // Rack with drying plates, soap and a brush.
    const rack = 0.62
    for (const s of [-1, 1]) {
      k.tube('metal', [[rack - 0.17, 0.952, s * 0.11 - 0.05], [rack - 0.17, 1.03, s * 0.12 - 0.05], [rack + 0.17, 1.03, s * 0.12 - 0.05], [rack + 0.17, 0.952, s * 0.11 - 0.05]], 0.003, STEEL, { steps: 30, tension: 0.1, seg: 6 })
      k.rod('metal', 0.003, 0.34, rack, 0.956, s * 0.1 - 0.05, STEEL, { axis: 'x', seg: 6 })
    }
    for (let i = 0; i < 7; i++) k.rod('metal', 0.0022, 0.22, rack - 0.15 + i * 0.05, 0.957, -0.05, STEEL, { axis: 'z', seg: 5 })
    // Two places are left free: what is washed here goes into them (prologue.js, RACK).
    // Stoneware like the pile beside it: a foot ring, a sunk well, a rolled rim of real thickness, two painted bands.
    const dish = [[0, 0.0032], [0.05, 0.0032], [0.0555, 0], [0.061, 0], [0.064, 0.0034], [0.08, 0.0072], [0.095, 0.0138], [0.1125, 0.0188], [0.1158, 0.0205], [0.1164, 0.0226], [0.115, 0.0243], [0.1125, 0.0243], [0.109, 0.0236], [0.1085, 0.0235], [0.104, 0.0224], [0.099, 0.0212], [0.0985, 0.0211], [0.0965, 0.0205], [0.096, 0.0204], [0.09, 0.0178], [0.081, 0.0122], [0.074, 0.0088], [0.066, 0.0072], [0, 0.0068]].map((p) => new T.Vector2(...p))
    for (let i = 0; i < 3; i++) {
      const glaze = [0xd6cebf, 0x7d9cbc, 0xd6cebf][i], band = new T.Color(i % 2 ? 0xe9e2d2 : 0x35548a).toArray()
      k.add('gloss', new T.LatheGeometry(dish, 56), [rack - 0.12 + i * 0.05, 1.068, -0.05], glaze, { rz: PI / 2 - 0.12, dim: (x, y, z) => {
        const r = hypot(x, z)
        if (y > 0.02 && ((r > 0.1083 && r < 0.1127) || (r > 0.0963 && r < 0.0987))) return band
        return r > 0.07 && r < 0.085 && y > 0.007 ? 0.82 : r < 0.067 ? 0.95 : 1
      } })
    }
    k.lathe('gloss', [[0, 0], [0.026, 0], [0.029, 0.006], [0.0275, 0.03], [0.029, 0.055], [0.029, 0.088], [0.022, 0.105], [0.012, 0.115], [0.011, 0.13], [0, 0.13]], -0.8, 0.945, -0.1, 0x5f8a48, { dim: (x, y) => (y < 0.062 ? 0.82 : 1.25) }) // half used
    k.add(print('soap', () => paint(256, 128, (c) => {
      const r = seeded('soap')
      c.fillStyle = '#e6dcc0', c.fillRect(0, 0, 256, 128), c.fillStyle = '#3f6a3a', c.fillRect(0, 0, 256, 16), c.fillRect(0, 112, 256, 16)
      c.fillStyle = '#d9a83a', c.beginPath(), c.ellipse(128, 62, 26, 32, 0.5, 0, 7), c.fill(), c.strokeStyle = '#8a6a1a', c.lineWidth = 2, c.stroke()
      c.fillStyle = '#5f8a48', c.beginPath(), c.ellipse(158, 36, 18, 7, -0.5, 0, 7), c.fill()
      for (const x of [22, 190]) for (let i = 0; i < 5; i++) c.fillStyle = 'rgba(50,60,40,.6)', c.fillRect(x, 32 + i * 14, 28 + r() * 16, 3)
      for (let i = 0; i < 26; i++) c.fillStyle = `rgba(120,96,50,${r() * 0.25})`, c.beginPath(), c.ellipse(r() * 256, 96 + r() * 32, 3 + r() * 14, 2 + r() * 7, 0, 0, 7), c.fill()
    })), new T.CylinderGeometry(0.0296, 0.0288, 0.046, 28, 1, true, -1.7, 3.4), [-0.8, 0.945 + 0.058, -0.1], 0xffffff, { uv: 'keep' })
    k.rod('satin', 0.006, 0.03, -0.8, 1.085, -0.1, WHITE, { seg: 8 })
    k.box('satin', 0.034, 0.008, 0.012, -0.79, 1.1, -0.1, WHITE)
    // A sponge with its pores, green on the scouring side, one corner worn away, set down in its own wet ring.
    const pores = print('sponge', () => paint(256, 256, (c) => {
      const r = seeded('sponge')
      c.fillStyle = '#d2aa3c', c.fillRect(0, 0, 256, 256)
      for (let i = 0; i < 520; i++) { const x = r() * 256, y = r() * 256, q = 1 + r() ** 3 * 9; c.fillStyle = `rgba(${96 + r() * 40},${62 + r() * 24},14,${0.45 + r() * 0.4})`, c.beginPath(), c.ellipse(x, y, q, q * (0.6 + r() * 0.4), r() * 3, 0, 7), c.fill(), c.strokeStyle = 'rgba(246,214,120,.5)', c.lineWidth = 1, c.stroke() }
      for (let i = 0; i < 14; i++) c.fillStyle = 'rgba(110,86,40,.13)', c.beginPath(), c.ellipse(r() * 256, r() * 256, 20 + r() * 40, 14 + r() * 24, 0, 0, 7), c.fill()
    }), { roughness: 1 })
    const block = (h, y0, worn) => { const g = new T.BoxGeometry(0.092, h, 0.062, 12, 3, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), e = max(0, x / 0.046 + z / 0.031 - 1.25); p.setXYZ(i, x - e * 0.012 + 0.0011 * noise(z * 300, p.getY(i) * 300), p.getY(i) * (1 - 0.24 * worn * e) + (p.getY(i) > 0 ? worn * 0.0018 * noise(x * 170, z * 170) : 0) + y0, z - e * 0.01 + 0.001 * noise(x * 280, 3)) } g.computeVertexNormals(); return g }
    k.add(pores, block(0.024, 0, 1), [-0.8, 0.968, 0.06], 0xffffff, { ry: 0.3, uv: 'keep' }), k.add('wool', block(0.007, 0, 0), [-0.8, 0.9525, 0.06], 0x4a6a3a, { ry: 0.3 })
    k.sheet('linen', 6, 14, (u, v) => [-0.02 + (u - 0.5) * 0.2 + 0.006 * sin(v * 6), v < 0.12 ? 0.665 : 0.665 - (v - 0.12) * 0.42, 0.333 + 0.007 * sin(u * 15) * v + (v < 0.12 ? -0.02 + v * 0.16 : 0)], w.home.soft, { dim: (x, y) => (abs(((y * 14) % 1) - 0.5) < 0.14 ? [0.75, 0.7, 0.6] : 1) })
    pull(k, -0.02, 0.66, 0.3, 0.24, w.care ? STEEL : BRASS)
    return k.done([0.9, 0.33], [], 0.95)
  },

  stove(k, w) {
    const g = baked('electric_stove', 0.9)
    // Pot and kettle stand on the rear rings, the front stays clear.
    THINGS.pot(k, -0.115, 0.902, -0.1, w.life === 'samuel' ? 0xc99a6a : 0xb9bdc2)
    if (w.life === 'samuel') {
      k.lathe('metal', [[0, 0], [0.095, 0], [0.12, 0.035], [0.123, 0.035], [0.098, -0.003]], 0.1, 0.905, 0.11, 0x33343a)
      k.tube('satin', [[0.18, 0.935, 0.18], [0.28, 0.955, 0.29], [0.33, 0.96, 0.34]], 0.009, IRON, { steps: 8 })
      for (let i = 0; i < 8; i++) k.rod('matte', 0.019, 0.007, 0.1 + 0.055 * cos(i * 0.9) * (i ? 1 : 0), 0.914 + (i % 2) * 0.003, 0.11 + 0.055 * sin(i * 0.9) * (i ? 1 : 0), 0xe0a53a, { seg: 10, rx: 0.12 })
    } else THINGS.kettle(k, 0.12, 0.902, -0.1, w.home.accent)
    const out = k.done([0.27, 0.34], [], 0.9)
    out.group.add(g)
    return out
  },

  fridge(k, w) {
    const c = w.care ? 0xe6e8e8 : w.life === 'ana' ? 0xeae0c4 : 0xdfe6e2
    k.box('satin', 0.62, 1.7, 0.56, 0, 0.9, -0.05, c, { r: 0.035, seg: 4 })
    k.box('matte', 0.56, 0.07, 0.5, 0, 0.04, -0.04, 0x26282b, { r: 0.004 })
    k.box('gloss', 0.62, 1.12, 0.07, 0, 0.63, 0.268, c, { r: 0.03, seg: 4 })
    k.box('gloss', 0.62, 0.545, 0.07, 0, 1.47, 0.268, c, { r: 0.03, seg: 4 })
    k.box('matte', 0.58, 1.62, 0.012, 0, 0.9, 0.231, 0x55585a, { r: 0 })
    pull(k, -0.255, 0.98, 0.3, 0.27, STEEL, true)
    pull(k, -0.255, 1.36, 0.3, 0.2, STEEL, true)
    k.box('metal', 0.1, 0.018, 0.004, 0.17, 1.66, 0.303, STEEL)
    const notes = w.care ? ['rota', 'notice', 'sticky'] : ['drawing', 'recipe', 'postcard', 'sticky', 'snapshot']
    const spots = [[0.13, 0.98, 0.15, 0.15], [-0.06, 0.93, 0.13, 0.17], [0.14, 0.78, 0.14, 0.1], [0.0, 1.13, 0.075, 0.075], [0.03, 1.42, 0.1, 0.13]]
    notes.forEach((n, i) => {
      const [x, y, a, b] = spots[i]
      k.page(n, w.care ? a * 1.3 : a, w.care ? b * 1.5 : b, x, y, 0.3045 + i * 0.0004, { rz: (k.r() - 0.5) * 0.16, curl: 0.05 })
      k.rod('gloss', 0.0125, 0.007, x + 0.01, y + b * (w.care ? 0.66 : 0.42), 0.309 + i * 0.0004, [0xd23b2e, 0x2f6fc0, 0xf0c22e, 0x3c9a4c][i % 4], { axis: 'z', seg: 14 })
    })
    if (!w.care) {
      THINGS.tin(k, -0.12, 1.75, 0.02, 0x4a7f9a)
      k.lathe('wood', [[0, 0], [0.1, 0], [0.135, 0.09], [0.128, 0.09], [0.095, 0.01], [0, 0.01]], 0.16, 1.75, -0.02, 0xc39a62)
    }
    return k.done([0.32, 0.33], [], null)
  },

  shelf(k, w) {
    const back = behind(w, 'shelf', 0.18, 0.4),
      B = guests(w, 'shelf').filter((p) => p.y > 0.8 && p.y < 1.5)[0]?.y ?? 1.25,
      kind = ownShelf(w),
      [cells, fill, things] = SHELVES[kind],
      painted = ['lena', 'nina', 'rosa', 'juliaRest'].includes(kind),
      m = painted ? 'painted' : 'wood',
      c = painted ? (kind === 'lena' ? 0xf0ebe0 : w.home.paint) : w.home.wood,
      front = 0.185,
      deep = front + back,
      mid = (front - back) / 2,
      t = 0.022
    for (const s of [-1, 1]) k.box(m, 0.026, 1.96, deep, s * 0.587, 0.98, mid, c)
    k.box(m, 1.23, 0.03, deep + 0.015, 0, 1.975, mid + 0.007, c, { r: 0.006, seg: 2 })
    k.box(m, 1.148, 0.075, 0.018, 0, 0.0375, front - 0.03, c)
    k.box(m, 1.148, 1.88, 0.01, 0, 1.02, -0.125, new T.Color(c).multiplyScalar(0.5), { r: 0 })
    const under = max(1, round((B - 0.09) / 0.36)),
      over = max(1, round((1.95 - B) / 0.36)),
      levels = [...Array.from({ length: under }, (_, i) => mix(0.09, B, i / under)), ...Array.from({ length: over }, (_, i) => mix(B, 1.96, i / over))]
    const wear = [...things],
      held = guests(w, 'shelf').length > 0
    levels.forEach((y, i) => {
      const room = (levels[i + 1] ?? 1.96) - y - t,
        z = front - 0.035
      k.box(m, 1.148, t, front + 0.12, 0, y - t / 2, (front - 0.12) / 2 - 0.002, c, { r: 0.003 })
      const object = (x) => {
        const name = wear.shift()
        if (!name) return
        wear.push(name)
        const lead = { binders: -0.09, records: -0.055, glasses: -0.08 }[name] ?? 0
        if (name === 'binders' && room < 0.3) return THINGS.tin(k, x, y, 0.06, w.home.soft)
        THINGS[name](k, x + lead, y, name === 'binders' || name === 'records' ? z : 0.07)
      }
      if (y === B && held) {
        // The keepsake has the middle of this board to itself.
        k.row(-0.56, -0.2, y, z, room, cells, { fill: clamp(fill + 0.3, 0, 1) })
        if (fill > 0.6) k.row(0.24, 0.56, y, z, room, cells, { fill })
        else object(0.4)
        return
      }
      const cut = [
        () => (k.row(-0.56, 0.18, y, z, room, cells, { fill: min(1, fill + 0.2) }), object(0.38)),
        () => (object(-0.4), k.row(-0.2, 0.56, y, z, room, cells, { fill: min(1, fill + 0.15) })),
        () => (k.row(-0.56, -0.12, y, z, room, cells, { fill: min(1, fill + 0.3) }), k.stack(3 + (i % 2), 0.0, y, 0.12, cells, min(0.21, 0.2)), object(0.41)),
      ][i % 3]
      if (fill >= 0.95 && i % 3 !== 1) k.row(-0.56, 0.56, y, z, room, cells, { fill: 1 })
      else if (fill < 0.45 && i % 2) object(-0.32), object(0.3)
      else cut()
    })
    if (kind === 'rosa' || kind === 'olga') THINGS.plantpot(k, -0.35, 1.99, 0.02)
    if (kind === 'ben' || kind === 'ibrahim') k.stack(4, 0.14, 1.99, 0.1, cells, 0.24)
    if (kind === 'peter') k.box('satin', 0.32, 0.24, 0.24, 0.3, 2.11, 0, 0xb9bcc0), k.page('plain', 0.1, 0.05, 0.3, 2.12, 0.1205)
    return k.done([0.61, 0.2], [], B)
  },

  /** A Ludo board on a table, in the middle of a game: four yards, the cross between them, the men and the die. */
  ludo(k) {
    const y = 0.804, c = [0xb8473a, 0x4d8a5a, 0xd9a441, 0x3f6f9f], u = 0.026
    k.box('wood', 0.44, 0.012, 0.44, 0, y, 0, 0xc79a63, { r: 0.004 })
    k.box('matte', 0.41, 0.003, 0.41, 0, y + 0.0075, 0, 0xf1e6cc, { r: 0 })
    c.forEach((tint, i) => {
      const a = i < 2 ? -1 : 1, b = i === 1 || i === 2 ? 1 : -1
      k.box('matte', 0.15, 0.003, 0.15, a * 0.125, y + 0.0095, b * 0.125, tint, { r: 0 })
      k.box('matte', 0.11, 0.003, 0.11, a * 0.125, y + 0.0115, b * 0.125, 0xf1e6cc, { r: 0 })
    })
    for (let i = -7; i <= 7; i++) for (const j of [-1, 0, 1]) for (const across of [false, true]) {
      if (abs(i) < 2) continue
      const home = j === 0 && abs(i) < 7, tint = home ? c[across ? (i < 0 ? 0 : 2) : i < 0 ? 3 : 1] : 0xffffff
      k.box('matte', u - 0.004, 0.002, u - 0.004, (across ? i : j) * u, y + 0.01, (across ? j : i) * u, tint, { r: 0 })
    }
    const man = (tint, x, z) => k.lathe('gloss', [[0, 0], [0.011, 0], [0.011, 0.004], [0.005, 0.014], [0.0045, 0.02], [0.0075, 0.025], [0.0055, 0.032], [0, 0.034]], x, y + 0.011, z, tint, { seg: 20 })
    for (const [i, x, z] of [[0, -0.15, -0.15], [0, -4 * u, -u], [0, -0.1, -0.1], [1, -0.15, 0.1], [1, -u, 5 * u], [1, 0, 3 * u], [2, 0.1, 0.15], [2, 5 * u, u], [2, 3 * u, 0], [2, 2 * u, 0], [3, 0.15, -0.1], [3, u, -3 * u]]) man(c[i], x, z)
    k.box('gloss', 0.017, 0.017, 0.017, 0.26, y + 0.004, 0.09, 0xf7f2e6, { r: 0.003, seg: 3, ry: 0.5 })
    return k.done([0.1, 0.1], [], y)
  },

  bedside(k, w) {
    const phone = /telephone/i.test(w.place),
      wide = phone ? 0.8 : 0.5,
      deep = 0.44,
      y = 0.72,
      free = clearOf(w, 'bedside')
    if (w.care) {
      k.box('satin', 0.46, 0.585, 0.4, 0, 0.3975, 0, 0xe3e7e6, { r: 0.012, seg: 2 })
      k.box('wood', wide, 0.022, deep, 0, y - 0.011, 0, 0xe0c6a0, { r: 0.008, seg: 2 })
      for (const s of [-1, 1]) for (const e of [-1, 1]) castor(k, s * 0.18, e * 0.15, 0.09)
      k.box('satin', 0.43, 0.13, 0.014, 0, 0.59, 0.2, 0xcfdcdc, { r: 0.005 })
      k.box('satin', 0.43, 0.32, 0.014, 0, 0.35, 0.2, 0xcfdcdc, { r: 0.005 })
      pull(k, 0, 0.59, 0.206, 0.14)
      pull(k, 0.15, 0.4, 0.206, 0.12, STEEL, true)
      const j = [-0.17, -0.14]
      if (free(...j, 0.1)) k.lathe('glass', [[0, 0.003], [0.03, 0], [0.034, 0.1]], j[0], y, j[1], 0xffffff, { seg: 18 }), k.rod('glass', 0.031, 0.06, j[0], y + 0.034, j[1], 0xffffff, { seg: 18 })
      return k.done([0.26, 0.23], [], y)
    }
    const c = w.home.wood,
      half = wide / 2 - 0.035
    k.box('wood', wide, 0.024, deep, 0, y - 0.012, 0, c, { r: 0.007, seg: 2 })
    for (const s of [-1, 1]) {
      for (const e of [-1, 1]) taper(k, 'wood', s * half, e * (deep / 2 - 0.035), y - 0.024, c, 0.02, 0.013)
      k.box('wood', 0.014, 0.17, deep - 0.09, s * half, y - 0.11, 0, c)
    }
    k.box('wood', half * 2 - 0.03, 0.17, 0.014, 0, y - 0.11, -deep / 2 + 0.035, c)
    k.box('wood', half * 2 - 0.03, 0.01, deep - 0.08, 0, y - 0.19, 0, c, { r: 0 })
    const n = phone ? 2 : 1
    for (let i = 0; i < n; i++) {
      const dw = (half * 2 - 0.046) / n,
        x = (i - (n - 1) / 2) * dw
      k.box('wood', dw - 0.006, 0.15, 0.02, x, y - 0.11, deep / 2 - 0.036, c, { r: 0.004 })
      k.ball('metal', 0.012, x, y - 0.11, deep / 2 - 0.014, BRASS, { seg: 12, rows: 8 })
    }
    k.box('wood', half * 2 + 0.01, 0.016, deep - 0.07, 0, 0.2, 0, c)
    k.stack(phone ? 5 : 3, -half + 0.05, 0.208, 0.09, WARM, 0.21)
    if (phone) k.stack(2, 0.09, 0.208, 0.09, [11, 24], 0.26)
    // A doily under a telephone, a glass of water by a bed; only where nothing else is kept.
    const j = [wide / 2 - 0.08, -deep / 2 + 0.08]
    if (free(...j, 0.08)) k.lathe('glass', [[0, 0.003], [0.028, 0], [0.033, 0.095]], j[0], y, j[1], 0xffffff, { seg: 18 })
    return k.done([wide / 2 + 0.01, deep / 2 + 0.01], [], y)
  },

  bench(k, w) {
    const yard = w.scene ? w.scene.kind === 'yard' || w.scene.kind === 'road' : /garden|staff bench|shelter/i.test(w.place),
      ward = w.care && !yard,
      court = /court/i.test(w.place),
      Y = 0.55,
      c = yard ? new T.Color(w.home.wood).lerp(new T.Color(0x9a948a), 0.45) : w.home.wood
    if (ward) {
      // Waiting-room bench: padded seat and back on a steel frame.
      for (let i = 0; i < 3; i++) {
        const x = (i - 1) * 0.53
        k.box('leather', 0.522, 0.07, 0.45, x, Y - 0.035, 0.0, 0x4f7f8a, { r: 0.022, seg: 3 })
        k.box('leather', 0.522, 0.36, 0.055, x, 0.84, -0.225, 0x4f7f8a, { r: 0.022, seg: 3, rx: -0.12 })
      }
      for (const s of [-1, 1]) {
        k.tube('metal', [[s * 0.66, 0.012, 0.21], [s * 0.66, 0.46, 0.17], [s * 0.66, 0.46, -0.17], [s * 0.66, 0.012, -0.24]], 0.0135, STEEL, { steps: 36, tension: 0.1 })
        k.tube('metal', [[s * 0.66, 0.46, -0.16], [s * 0.66, 0.58, -0.215], [s * 0.66, 0.95, -0.272]], 0.012, STEEL, { steps: 14 })
        for (const z of [0.21, -0.24]) k.rod('matte', 0.018, 0.012, s * 0.66, 0.006, z, 0x222326)
      }
      for (const z of [0.15, -0.15]) k.box('metal', 1.44, 0.022, 0.03, 0, 0.468, z, STEEL)
      return k.done([0.81, 0.27], [], Y)
    }
    const panel = court || !yard
    for (let i = 0; i < 4; i++) k.box('wood', 1.6, 0.026, 0.108, 0, Y - 0.013, -0.165 + i * 0.1125, new T.Color(c).multiplyScalar(0.93 + k.r() * 0.14), { r: 0.006, seg: 2 })
    for (const s of [-1, 1]) {
      const x = s * 0.73
      k.box('wood', 0.05, 0.05, 0.42, x, Y - 0.052, -0.01, c)
      k.box('wood', 0.05, 0.53, 0.055, x, 0.265, 0.17, c, { r: 0.006 })
      k.box('wood', 0.05, 0.99, 0.055, x, 0.493, -0.235, c, { r: 0.006, rx: -0.06 })
      k.box('wood', 0.058, 0.03, 0.48, x, 0.762, -0.02, c, { r: 0.01, seg: 2 })
      k.box('wood', 0.045, 0.24, 0.045, x, 0.64, 0.175, c, { r: 0.006 })
      k.box('wood', 0.03, 0.04, 0.36, x, 0.17, -0.02, c)
    }
    k.box('wood', 1.42, 0.05, 0.026, 0, Y - 0.052, 0.175, c)
    k.box('wood', 1.42, 0.04, 0.03, 0, 0.17, -0.02, c)
    if (panel) {
      k.box('wood', 1.42, 0.3, 0.014, 0, 0.77, -0.25, c, { rx: -0.06 })
      k.box('wood', 1.5, 0.07, 0.04, 0, 0.965, -0.263, c, { rx: -0.06, r: 0.012, seg: 2 })
      k.box('wood', 1.44, 0.05, 0.03, 0, 0.62, -0.242, c, { rx: -0.06 })
    } else {
      k.box('wood', 1.44, 0.06, 0.03, 0, 0.94, -0.262, c, { rx: -0.06, r: 0.01, seg: 2 })
      for (let i = 0; i < 13; i++) k.box('wood', 0.044, 0.35, 0.018, (i - 6) * 0.108, 0.75, -0.248, new T.Color(c).multiplyScalar(0.9 + k.r() * 0.2), { rx: -0.06 })
    }
    return k.done([0.81, 0.28], [], Y)
  },

  dais(k, w) {
    const c = 0x8a5836,
      deepc = 0x6b4028
    k.box('wood', 4.4, 0.36, 1.6, 0, 0.18, 0, deepc, { r: 0.006 })
    k.box('wool', 4.3, 0.012, 1.5, 0, 0.366, 0, 0x5a2430, { r: 0.004 })
    // Panelled front of the bench, moulded top at 1.25.
    k.box('wood', 3.2, 0.82, 0.44, 0, 0.79, 0.3, deepc)
    for (let i = 0; i < 5; i++) shaker(k, 'wood', 0.62, 0.68, (i - 2) * 0.64, 0.79, 0.53, c, 0.075)
    for (let i = 0; i < 6; i++) k.box('wood', 0.04, 0.8, 0.05, (i - 2.5) * 0.64, 0.79, 0.54, c, { r: 0.012, seg: 2 })
    k.box('wood', 3.26, 0.09, 0.5, 0, 0.42, 0.31, c, { r: 0.012, seg: 2 })
    planks(k, 'wood', 3.34, 0.036, 0.62, 0, 1.232, 0.3, c, 3)
    k.box('wood', 3.3, 0.03, 0.56, 0, 1.2, 0.3, c, { r: 0.012, seg: 2 })
    // A brass pair of scales on the middle panel.
    k.at(0, 0.66, 0.548, 0, () => {
      const g = 1.45
      k.rod('metal', 0.006 * g, 0.2 * g, 0, 0.11 * g, 0, BRASS, { seg: 10 })
      k.box('metal', 0.09 * g, 0.012, 0.012, 0, 0.012, 0, BRASS)
      k.rod('metal', 0.0045 * g, 0.2 * g, 0, 0.2 * g, 0.002, BRASS, { axis: 'x', seg: 8 })
      k.ball('metal', 0.01 * g, 0, 0.215 * g, 0, BRASS)
      for (const s of [-1, 1]) {
        k.add('metal', new T.SphereGeometry(0.036 * g, 18, 6, 0, PI * 2, PI / 2, PI / 2), [s * 0.095 * g, 0.115 * g, 0], BRASS, { dim: null })
        for (const e of [-1, 1]) k.rod('metal', 0.0014, 0.09 * g, s * 0.095 * g + e * 0.016 * g, 0.158 * g, 0, BRASS, { rz: e * 0.34, seg: 5 })
      }
    })
    // High-backed leather chair on the platform.
    const hide = 0x4a2a24
    k.at(0, 0.37, -0.36, 0, () => {
      k.box('leather', 0.6, 0.13, 0.54, 0, 0.45, 0, hide, { r: 0.045, seg: 4 })
      k.box('leather', 0.6, 0.86, 0.12, 0, 0.88, -0.27, hide, { r: 0.05, seg: 4, rx: -0.1 })
      for (const s of [-1, 1]) {
        k.box('leather', 0.08, 0.06, 0.44, s * 0.32, 0.68, -0.01, hide, { r: 0.026, seg: 3 })
        k.box('wood', 0.04, 0.24, 0.05, s * 0.32, 0.55, 0.13, deepc)
        k.box('wood', 0.045, 0.4, 0.045, s * 0.26, 0.2, 0.22, deepc)
        k.box('wood', 0.045, 1.3, 0.05, s * 0.3, 0.66, -0.33, deepc, { rx: -0.1 })
      }
      for (let i = 0; i < 12; i++) k.ball('metal', 0.007, (i - 5.5) * 0.048, 1.27, -0.246, BRASS, { seg: 8, rows: 5 })
    })
    k.stack(4, 1.0, 1.25, 0.36, LEATHER, 0.25)
    k.stack(3, -1.35, 1.25, 0.34, LEATHER, 0.25)
    THINGS.decanter(k, 0.86, 1.25, 0.24)
    return k.done([2.2, 0.8], [], 1.25)
  },

  piano(k, w) {
    const c = 0x5a3220,
      m = once('mat piano', () => {
        const s = surface('oak', { u: 0.9, normal: 0.12 })
        return new T.MeshPhysicalMaterial({ map: s.map, normalMap: s.normalMap, normalScale: s.normalScale, roughness: 0.38, vertexColors: true, clearcoat: 0.9, clearcoatRoughness: 0.08 })
      }),
      b = -0.3
    for (const s of [-1, 1]) {
      k.box(m, 0.045, 1.24, 0.36, s * 0.727, 0.62, b + 0.19, c, { r: 0.008, seg: 2 })
      k.box(m, 0.045, 0.05, 0.36, s * 0.727, 0.645, 0.23, c, { r: 0.01, seg: 2 })
      k.box(m, 0.045, 0.16, 0.36, s * 0.727, 0.75, 0.23, c, { r: 0.02, seg: 3 })
      k.loft(m, [ring(0.032, 0.032, 0.01, 0.06, 2), ring(0.022, 0.022, 0.01, 0.2, 2), ring(0.03, 0.03, 0.012, 0.5, 2), ring(0.034, 0.034, 0.01, 0.62, 2)].map((r) => r.map(([x, y, z]) => [x + s * 0.715, y, z + 0.36])), c, {})
      k.box(m, 0.07, 0.06, 0.58, s * 0.715, 0.03, 0.11, c, { r: 0.01, seg: 2 })
    }
    k.box(m, 1.5, 0.03, 0.4, 0, 1.265, b + 0.2, c, { r: 0.008, seg: 2 })
    k.box(m, 1.42, 0.5, 0.016, 0, 1.0, 0.03, c, { rx: -0.05 })
    for (const s of [-1, 1]) k.box(m, 0.56, 0.36, 0.01, s * 0.34, 1.02, 0.041, new T.Color(c).multiplyScalar(1.35), { rx: -0.05, r: 0.004 })
    k.box(m, 1.42, 0.54, 0.018, 0, 0.35, 0.02, c)
    k.box(m, 1.42, 0.1, 0.02, 0, 0.06, 0.04, c)
    k.box(m, 1.42, 0.045, 0.36, 0, 0.642, 0.22, c)
    k.box(m, 1.42, 0.05, 0.03, 0, 0.66, 0.39, c, { r: 0.008, seg: 2 })
    // Fallboard folded back, felt strip, keys.
    k.box(m, 1.4, 0.1, 0.014, 0, 0.77, 0.075, c, { rx: -0.22 })
    k.rod('metal', 0.0035, 1.4, 0, 0.722, 0.09, BRASS, { axis: 'x', seg: 6 })
    k.box('wool', 1.24, 0.006, 0.008, 0, 0.706, 0.2 - 0.075, 0x8a1f2a, { r: 0 })
    for (const s of [-1, 1]) k.box(m, 0.08, 0.07, 0.24, s * 0.664, 0.69, 0.25, c, { r: 0.006 })
    for (let i = 0; i < 52; i++) {
      const x = (i - 25.5) * 0.02375
      k.box('gloss', 0.0228, 0.02, 0.15 + 0.09, x, 0.6905, 0.25, 0xf4efe0, { r: 0.0012 })
      if ([0, 1, 3, 4, 5].includes((i + 5) % 7) && i < 51) k.box('satin', 0.0125, 0.012, 0.15, x + 0.0119, 0.7065, 0.205, 0x121113, { r: 0.0022 })
    }
    k.box(m, 0.9, 0.012, 0.05, 0, 0.93, 0.075, c)
    k.page('music', 0.22, 0.29, -0.115, 1.082, 0.07, { rx: -0.12 })
    k.page('music', 0.22, 0.29, 0.113, 1.082, 0.071, { rx: -0.12, curl: 0.08 })
    for (let i = 0; i < 3; i++) k.box('metal', 0.022, 0.008, 0.12, (i - 1) * 0.09, 0.055, 0.1, BRASS, { r: 0.0035, seg: 2, rx: 0.08 })
    THINGS.photo(k, 0.5, 1.28, -0.1, 'snapshot', 1.1)
    k.stack(3, -0.66, 1.28, -0.05, [8, 21, 24], 0.28)
    return k.done([0.76, 0.4], [], 1.28)
  },

  cart(k, w) {
    const clean = w.life === 'samuel',
      Y = 0.95
    if (clean) {
      // Cleaning trolley: the mop stands in its bucket in the open middle; bag on one side, supplies on the other.
      k.box('satin', 0.94, 0.035, 0.46, 0, 0.14, 0, 0x4a6f8a, { r: 0.014, seg: 3 })
      for (const s of [-1, 1]) for (const e of [-1, 1]) castor(k, s * 0.4, e * 0.18, 0.12)
      for (const x of [-0.44, -0.18, 0.24, 0.45]) for (const e of [-1, 1]) if (x !== -0.18 || e < 0) k.rod('metal', 0.0115, x === -0.18 || x === 0.24 ? 0.72 : 0.8, x, x === -0.18 || x === 0.24 ? 0.51 : 0.55, e * 0.2, STEEL)
      for (const y of [0.42, 0.66, 0.9]) {
        k.box('satin', 0.235, 0.022, 0.43, 0.345, y - (y > 0.8 ? 0.03 : 0), 0, 0x4a6f8a, { r: 0.008, seg: 2 })
        if (y < 0.8) for (const e of [-1, 1]) k.rod('metal', 0.005, 0.21, 0.345, y + 0.06, e * 0.205, STEEL, { axis: 'x', seg: 8 })
      }
      k.tube('metal', [[0.45, 0.93, 0.2], [0.56, 0.98, 0.17], [0.56, 0.98, -0.17], [0.45, 0.93, -0.2]], 0.0115, STEEL, { steps: 24, tension: 0.15 })
      const bag = (q, y, n) => ring(0.125 * q, 0.19 * q, 0.05, y, 5).map(([x, a, z], i) => [x - 0.31 + 0.006 * sin(i * 2.4 + n), a + (n > 5 ? 0.004 * sin(i * 3) : 0), z + 0.008 * cos(i * 1.9 + n)])
      k.loft('linen', [bag(0.75, 0.17, 0), bag(0.96, 0.21, 1), bag(1.05, 0.4, 2), bag(1, 0.6, 3), bag(0.98, 0.8, 4), bag(1.05, 0.87, 6), bag(1.1, 0.83, 7)], 0x5f8a9a, { caps: [0] })
      for (const e of [-1, 1]) k.rod('metal', 0.0115, 0.27, -0.31, 0.88, e * 0.2, STEEL, { axis: 'x' })
      const pail = (d, y) => ring(0.15 + d, 0.13 + d * 0.8, 0.045, y, 5).map(([x, a, z]) => [x + 0.03, a, z + 0.03])
      k.loft('satin', [pail(-0.025, 0.165), pail(0, 0.41), pail(0.008, 0.415), pail(0.008, 0.43), pail(-0.006, 0.43), pail(-0.03, 0.18)], 0xe6b82e, { caps: [0, 1] })
      ;[[0.29, 0xe07a3a], [0.35, 0x4a9ac0], [0.41, 0x6fae5a]].forEach(([x, c]) => {
        k.lathe('satin', [[0, 0], [0.027, 0], [0.028, 0.12], [0.011, 0.15], [0.011, 0.165], [0, 0.165]], x, 0.671, -0.09, c, { seg: 16 })
        k.box('satin', 0.018, 0.026, 0.05, x, 0.844, -0.082, WHITE)
      })
      for (let i = 0; i < 4; i++) k.lathe('matte', [[0.018, 0], [0.052, 0], [0.054, 0.005], [0.054, 0.098], [0.05, 0.1], [0.018, 0.1]], 0.3 + (i % 2) * 0.09, 0.431, -0.09 + whole(i / 2) * 0.15, 0xf4f1ea, { seg: 20 })
      ;[0xe9b0c0, 0xa9c8e0, 0xf0dc90].forEach((c, i) => k.box('wool', 0.16, 0.02, 0.13, 0.345, 0.891 + i * 0.02, 0.035, c, { r: 0.008, seg: 2, ry: i * 0.06 }))
      if (w.life === 'samuel') {
        // His own two things among the ward's: the striped mug from home and a pocket radio for the scores.
        k.at(0.33, 0.881, 0.158, 0.7, () => { THINGS.mug(k, 0, 0, 0, 0x2f5f9a), k.lathe('gloss', [[0.0393, 0.034], [0.0396, 0.036], [0.0396, 0.056], [0.0393, 0.058]], 0, 0, 0, 0xf0ede2, { seg: 24 }), k.lathe('gloss', [[0, 0.07], [0.0352, 0.07]], 0, 0, 0, 0x4a2412, { seg: 20 }) })
        k.at(0.33, 0.881, -0.115, [-0.55, -0.14, 0], () => {
          k.box('satin', 0.125, 0.082, 0.034, 0, 0.042, 0, 0xc9563a, { r: 0.009, seg: 3 }), k.box('metal', 0.062, 0.058, 0.003, -0.024, 0.041, 0.0172, STEEL, { r: 0.002 })
          for (let i = 0; i < 6; i++) k.box('matte', 0.054, 0.0026, 0.002, -0.024, 0.02 + i * 0.0085, 0.0188, 0x3a3430, { r: 0 })
          k.rod('satin', 0.0135, 0.006, 0.037, 0.03, 0.019, 0xf0e6cc, { axis: 'z', seg: 18 }), k.box('satin', 0.036, 0.016, 0.003, 0.037, 0.062, 0.0172, 0xf4ecd4, { r: 0 }), k.box('satin', 0.0016, 0.014, 0.002, 0.044, 0.062, 0.0192, 0xc23f2c, { r: 0 })
          k.rod('metal', 0.0015, 0.19, 0.078, 0.17, -0.01, STEEL, { rz: -0.2, seg: 5 })
        })
      }
      return k.done([0.5, 0.25], [], null)
    }
    const medical = /ward/i.test(w.place)
    for (const s of [-1, 1]) {
      for (const e of [-1, 1]) castor(k, s * 0.33, e * 0.2, 0.11)
      for (const e of [-1, 1]) k.rod('metal', 0.0125, 0.8, s * 0.335, 0.51, e * 0.205, STEEL)
      k.tube('metal', [[s * 0.335, 0.9, 0.205], [s * 0.4, 0.99, 0.17], [s * 0.4, 0.99, -0.17], [s * 0.335, 0.9, -0.205]], 0.011, STEEL, { steps: 24, tension: 0.2 })
    }
    const tray = (y) => {
      k.box('metal', 0.7, 0.014, 0.45, 0, y - 0.007, 0, 0xb4b9be, { r: 0.004 })
      for (const e of [-1, 1]) k.box('metal', 0.7, 0.03, 0.006, 0, y + 0.006, e * 0.225, STEEL, { r: 0.002 })
      for (const s of [-1, 1]) k.box('metal', 0.006, 0.03, 0.45, s * 0.35, y + 0.006, 0, STEEL, { r: 0.002 })
    }
    tray(Y)
    tray(0.24)
    const free = clearOf(w, 'cart')
    if (medical) {
      for (let i = 0; i < 4; i++) {
        k.box('satin', 0.62, 0.15, 0.4, 0, 0.36 + i * 0.158, 0, i === 3 ? 0x4f8f9a : 0xe6eaea, { r: 0.006 })
        pull(k, 0, 0.38 + i * 0.158, 0.2, 0.16)
      }
      THINGS.binders(k, -0.24, Y, 0.1, 3, [0x3f7f8c, 0xe6e8e6, 0x3f7f8c])
      k.lathe('gloss', [[0, 0], [0.11, 0], [0.12, 0.03], [0.114, 0.03], [0.105, 0.006], [0, 0.006]], 0.17, Y, 0, 0xc9d2d4)
      THINGS.jar(k, 0.14, Y + 0.006, -0.02, 0xf4f4f0)
      k.box('linen', 0.14, 0.05, 0.1, 0.2, Y + 0.03, 0.12, WHITE, { r: 0.015, seg: 2 })
    } else {
      tray(0.6)
      ;[[-0.22, 0.09], [-0.24, -0.1]].forEach(([x, z], i) => free(x, z, 0.05) && THINGS.mug(k, x, Y, z, i ? 0xe9e4d8 : 0xb9d0cc))
      k.lathe('metal', [[0, 0], [0.075, 0], [0.09, 0.05], [0.07, 0.12], [0.04, 0.145], [0, 0.16]], -0.18, 0.6, 0, STEEL)
      k.tube('metal', [[-0.09, 0.64, 0], [-0.04, 0.7, 0], [-0.02, 0.735, 0]], 0.01, STEEL, { steps: 8 })
      for (let i = 0; i < 6; i++) k.lathe('gloss', [[0, 0.004], [0.05, 0.003], [0.083, 0.012], [0.05, 0.007], [0, 0.007]], 0.14, 0.6 + i * 0.006, 0.02, WHITE, { seg: 22 })
      ;[0xf2efe8, 0xdfe8e6, 0xf2efe8, 0xdbe3ea].forEach((c, i) => k.box('linen', 0.5, 0.04, 0.33, 0, 0.262 + i * 0.041, 0, c, { r: 0.015, seg: 2, ry: (k.r() - 0.5) * 0.04 }))
    }
    return k.done([0.4, 0.26], [], Y)
  },

  boxes(k, w) {
    const card = (a, h, d, open, mark) => {
      const wall = (bw, bh, x, y, z, ry = 0, rx = 0, rz = 0) => k.page('card', bw, bh, x, y, z, { ry, rx, rz })
      wall(a, h, 0, h / 2, d / 2)
      wall(a, h, 0, h / 2, -d / 2, PI)
      wall(d, h, a / 2, h / 2, 0, PI / 2)
      wall(d, h, -a / 2, h / 2, 0, -PI / 2)
      if (open) {
        for (const s of [-1, 1]) {
          k.sheet('matte', 1, 1, (u, v) => [(u - 0.5) * a, h - v * d * 0.3 * 0.75, s * (d / 2 + v * d * 0.22)], 0xc09868)
          k.sheet('matte', 1, 1, (u, v) => [s * (a / 2 + v * a * 0.2), h - v * a * 0.22, (u - 0.5) * d], 0xc8a274)
        }
        k.sheet('matte', 1, 1, (u, v) => [(u - 0.5) * a, h * 0.45, (v - 0.5) * d], 0x6a4e30)
      } else {
        for (const s of [-1, 1]) k.box('matte', a - 0.002, 0.003, d / 2 - 0.0015, 0, h - 0.0015, (s * d) / 4, 0xc39c6c, { r: 0 })
        k.box('satin', a + 0.001, 0.0006, 0.05, 0, h + 0.0003, 0, 0xd9b878, { r: 0 })
        for (const s of [-1, 1]) k.box('satin', 0.0006, 0.07, 0.05, s * (a / 2 + 0.0004), h - 0.035, 0, 0xd9b878, { r: 0 })
      }
      k.page(mark, 0.12, 0.075, a * (0.1 + k.r() * 0.16), h * (0.5 + k.r() * 0.2), d / 2 + 0.0012, { rz: 0.04 })
    }
    k.at(0, 0, 0, 0, () => card(0.6, 0.47, 0.5, false, 'recipe'))
    k.at(0.05, 0.4712, 0, 0.24, () => card(0.48, 0.278, 0.4, false, 'letter'))
    // What is being kept, or given away, beside the pile.
    if (w.life === 'ben') {
      k.at(-0.02, 0, 0.5, -0.12, () => {
        card(0.44, 0.27, 0.34, true, 'sticky')
        for (let i = 0; i < 9; i++) k.book(k.pick(FULL), 0.032, 0.2, 0.15, -0.17 + i * 0.041, 0.12, 0.09, { rx: (k.r() - 0.5) * 0.1 })
      })
      return k.done([0.34, 0.62], [], 0.75)
    }
    if (w.life === 'tomas') {
      k.at(-0.42, 0, 0.06, 0.1, () => {
        k.box('leather', 0.16, 0.36, 0.5, 0, 0.185, 0, 0x6b4530, { r: 0.02, seg: 3 })
        for (const e of [-1, 1]) k.box('leather', 0.165, 0.365, 0.03, 0, 0.185, e * 0.14, 0x3a241a, { r: 0.004 })
        k.tube('leather', [[0, 0.365, -0.06], [0, 0.4, -0.045], [0, 0.4, 0.045], [0, 0.365, 0.06]], 0.008, 0x3a241a, { steps: 12 })
      })
      return k.done([0.5, 0.3], [], 0.75)
    }
    k.rod('matte', 0.028, 0.72, 0.38, 0.37, 0.08, 0xe9dcc0, { rz: 0.1, seg: 14 })
    return k.done([0.4, 0.3], [], 0.75)
  },

  /** A small round table with a lamp burning low on it: one evening waits here. */
  plinth(k, w) {
    const c = w.home.wood
    k.lathe('wood', [[0, 0.02], [0.17, 0.018], [0.17, 0], [0.05, 0.05], [0.032, 0.12], [0.028, 0.6], [0.05, 0.72], [0.24, 0.735], [0.25, 0.75], [0.24, 0.765], [0, 0.765]], 0, 0, 0, c, { seg: 48 })
    k.lathe('metal', [[0, 0.002], [0.036, 0], [0.03, 0.012], [0.008, 0.02], [0.007, 0.07], [0.022, 0.08], [0.024, 0.086]], 0, 0.765, -0.15, BRASS, { seg: 32 })
    k.lathe('glass', [[0.022, 0.086], [0.034, 0.12], [0.03, 0.165], [0.018, 0.2]], 0, 0.765, -0.15, 0xffffff, { seg: 28 })
    k.ball('glow', 0.009, 0, 0.885, -0.15, new T.Color(3.4, 2.3, 1.1), { s: [1, 2.4, 1] })
    return k.done([0.24, 0.24], [{ at: [0, 1.12, -0.1], colour: 0xffb870, power: 3.4, range: 4.2 }], 0.765)
  },
  /** A washstand: a wide white bowl on a wooden table, a jug beside it, water nearly to the rim. */
  basin(k, w) {
    const c = w.home.wood, y = 0.8
    k.box('wood', 1.1, 0.03, 0.5, 0, y - 0.015, 0, c, { r: 0.01, seg: 2 })
    for (const s of [-1, 1]) for (const e of [-1, 1]) taper(k, 'wood', s * 0.48, e * 0.19, y - 0.03, c, 0.024, 0.015)
    k.box('wood', 0.96, 0.1, 0.018, 0, y - 0.09, 0.2, c, { r: 0.004 })
    k.lathe('gloss', [[0, 0.004], [0.09, 0], [0.095, 0.014], [0.17, 0.07], [0.215, 0.13], [0.226, 0.134], [0.218, 0.124], [0.165, 0.06], [0.08, 0.02], [0, 0.018]], -0.12, y, 0, 0xf7f5ef, { seg: 64 })
    k.lathe('glass', [[0, 0.112], [0.198, 0.112]], -0.12, y, 0, 0xcfe6ea, { seg: 48 })
    k.lathe('gloss', [[0, 0.003], [0.055, 0], [0.085, 0.07], [0.08, 0.14], [0.045, 0.2], [0.052, 0.25], [0.056, 0.252]], 0.2, y, -0.1, 0xf7f5ef, { seg: 40 })
    k.tube('gloss', [[0.24, y + 0.21, -0.1], [0.31, y + 0.19, -0.1], [0.3, y + 0.1, -0.1], [0.272, y + 0.08, -0.1]], 0.008, 0xf7f5ef, { steps: 24 })
    return k.done([0.55, 0.26], [], y)
  },

  stand(k, w) {
    const up = 1.15,
      a = -0.42
    for (let i = 0; i < 3; i++) {
      const t = (i / 3) * PI * 2 + PI / 2
      k.tube('metal', [[0, 0.3, 0], [cos(t) * 0.13, 0.13, sin(t) * 0.13], [cos(t) * 0.25, 0.012, sin(t) * 0.25]], 0.007, 0x3a3c42, { steps: 12 })
      k.ball('matte', 0.012, cos(t) * 0.25, 0.012, sin(t) * 0.25, 0x17181a, { seg: 10, rows: 7 })
      k.rod('metal', 0.004, 0.13, cos(t) * 0.065, 0.235, sin(t) * 0.065, 0x3a3c42, { rz: cos(t) * 1.25, rx: -sin(t) * 1.25, seg: 6 })
    }
    k.rod('metal', 0.011, 0.6, 0, 0.5, 0, 0x3a3c42)
    k.rod('metal', 0.0075, 0.42, 0, 0.92, -0.004, 0x8d9298)
    k.rod('satin', 0.017, 0.05, 0, 0.8, 0, IRON)
    k.box('metal', 0.03, 0.05, 0.035, 0, 1.11, -0.022, 0x3a3c42)
    k.at(0, up, 0, [0, a], () => {
      k.box('satin', 0.5, 0.33, 0.004, 0, 0, -0.006, 0x202227, { r: 0.0015 })
      k.box('satin', 0.5, 0.004, 0.055, 0, -0.163, 0.02, 0x202227, { r: 0.0015 })
      k.box('satin', 0.5, 0.012, 0.004, 0, -0.157, 0.046, 0x202227, { r: 0.0015 })
      const free = !guests(w, 'stand').some((p) => p.y > 1)
      k.page('music', 0.21, 0.28, -0.115, -0.02, -0.002)
      k.page('music', 0.21, 0.28, 0.105, -0.02, -0.001, { curl: 0.1 })
      if (free) k.rod('wood', 0.0035, 0.17, 0.02, -0.155, 0.03, 0xe0b040, { axis: 'x', seg: 6 })
    })
    return k.done([0.24, 0.24], [], up)
  },

  rug(k, w) {
    const { life, home } = w,
      runner = /hallway/i.test(w.place),
      [W, D] = runner ? [1.15, 2.7] : [2.6, 1.8],
      child = /daughter/i.test(w.place),
      m = once(`rug ${life} ${w.place}`, () => {
        const map = rugPattern(life, child, runner, home),
          s = surface('wool', { u: W * 2.6, v: D * 2.6, plain: true, normal: 1.5 })
        return new T.MeshPhysicalMaterial({ map, normalMap: s.normalMap, normalScale: s.normalScale, roughness: 1, vertexColors: true, sheen: 0.4, sheenRoughness: 0.7, sheenColor: new T.Color(0x6a5f55) })
      })
    const height = (x, z) => 0.011 + 0.0022 * noise(x * 3 + 5, z * 3) + 0.007 * ease(hypot((x - W * 0.46) * 2, (z - D * 0.44) * 2), 0.5, 0)
    k.sheet(m, 40, 28, (u, v) => {
      const x = (u - 0.5) * W,
        z = (v - 0.5) * D,
        edge = min(W / 2 - abs(x), D / 2 - abs(z))
      return [x + 0.004 * noise(z * 4, 2), height(x, z) * ease(edge, -0.008, 0.012) + 0.001, z + 0.004 * noise(x * 4, 8)]
    }, 0xffffff, { uv: 'keep' })
    if (!child) {
      const c = life === 'olga' || life === 'rosa' ? home.soft : 0xe6d9bd,
        ends = runner ? D : W,
        side = runner ? W : D
      for (const s of [-1, 1])
        fringe(k, 'wool', round(side * 62), side - 0.02, (t, l, j, tone) => {
          const p = (a, b) => (runner ? [a, 0.004, s * b] : [s * b, 0.004, a])
          k.sheet('wool', 1, 2, (u, v) => {
            const [x, , z] = p(t + (u - 0.5) * 0.007 * (1 - v * 0.4) + j * v * 1.4, ends / 2 - 0.004 + v * l)
            return [x, 0.007 - v * 0.0045, z]
          }, tone)
        }, 0.055, c)
    }
    return k.done(null, [], null)
  },

  frame(k, w) {
    const care = w.care || w.office,
      court = /court/i.test(w.place),
      // Two pictures on one landing should not be the same picture.
      n = (w.index ?? 0) % 7,
      list = court ? ['hills'] : w.office ? ['abstract', 'city'] : care ? ['leaf', 'wheat', 'leaf', 'sea'] : [w.home.art, 'hills', 'street', 'sea', 'fruit', 'wheat', 'forest'],
      kind = list[care || court ? n % list.length : n ? (n * 3 + life3(w)) % list.length : 0],
      size = court ? [1.1, 0.8] : [0.7, 0.5],
      [W, H] = size,
      c = care ? 0xd9b98c : court ? 0x4a2e1c : [w.home.wood, 0x3a2a20, 0xb89252][n % 3],
      Y = court ? 2.35 : 1.55,
      bar = care ? 0.018 : 0.036,
      metal = !care && c === 0xb89252
    // Mitred moulding: a stepped profile swept round the picture.
    const loops = [[0, -0.016], [0, 0.008], [bar * 0.25, 0.02], [bar * 0.55, 0.02], [bar * 0.75, 0.012], [bar, 0.01], [bar, -0.004]].reverse()
    for (let e = 0; e < 4; e++) {
      const along = e % 2 ? H : W,
        off = e % 2 ? W : H
      k.at(0, Y, 0, [0, 0, (e * PI) / 2], () =>
        k.sheet(metal ? 'metal' : 'wood', 1, loops.length - 1, (u, v) => {
          const [i, z] = loops[round(v * (loops.length - 1))]
          return [(u - 0.5) * (along - i * 2), -off / 2 + i, z]
        }, metal ? 0xb8904a : c),
      )
    }
    const mount = care || n % 2 ? 0.055 : 0,
      a = W - bar * 2,
      b = H - bar * 2
    if (mount) k.box('matte', a, b, 0.002, 0, Y, -0.003, 0xf2ede0, { r: 0 })
    const g = new T.PlaneGeometry(a - mount * 2, b - mount * 2)
    k.add(print(`art ${kind} ${n}`, () => picture(kind, n), { roughness: mount ? 0.8 : 0.45 }), g, [0, Y, -0.0012], 0xffffff, { uv: 'keep' })
    if (mount) k.box('glass', a, b, 0.001, 0, Y, 0.004, 0xffffff, { r: 0 })
    return k.done(null, [], null)
  },

  lamp(k, w) {
    const c = ['peter', 'david', 'nina'].includes(w.life) || w.care ? 0x2b2d32 : BRASS,
      m = c === BRASS ? 'metal' : 'satin',
      shade = w.care ? 0xf3ead6 : { ana: 0xf0dfc0, tomas: 0xe9c9a0, ibrahim: 0xe8d2a0, rosa: 0xf4dcc4, olga: 0xf0dcb0, ben: 0xe6dcb8 }[w.life] ?? 0xf1e3c8,
      pleated = ['olga', 'rosa', 'ana', 'ibrahim'].includes(w.life)
    k.lathe(m, [[0, 0], [0.142, 0], [0.145, 0.008], [0.135, 0.018], [0.05, 0.026], [0.02, 0.04], [0.013, 0.07], [0.011, 0.3], [0.016, 0.32], [0.011, 0.34], [0.0095, 0.9], [0.015, 0.915], [0.0095, 0.93], [0.0085, 1.42], [0.018, 1.44], [0.018, 1.49], [0, 1.49]], 0, 0, 0, c)
    const at = (r, y) => Array.from({ length: 72 }, (_, i) => {
      const a = (i / 72) * PI * 2,
        q = pleated ? r + (i % 2 ? 0.0035 : -0.0035) : r
      return [q * cos(a), y, q * sin(a)]
    })
    const g = [0, 0.25, 0.5, 0.75, 1].map((v) => at(mix(0.215, 0.135, v), 1.43 + v * 0.27))
    // The shade keeps its own UVs so the glow gathers at bulb height.
    k.sheet(shadeMat(shade), 72, 4, (u, v) => g[4 - round(v * 4)][round(u * 72) % 72], 0xffffff, { uv: 'keep' })
    for (const [r, y] of [[0.217, 1.431], [0.137, 1.7]]) k.add('linen', new T.TorusGeometry(r, 0.0035, 6, 48), [0, y, 0], w.care ? 0xd9cfb8 : w.home.soft, { rx: PI / 2 })
    for (let i = 0; i < 3; i++) k.rod('metal', 0.002, 0.135, cos(i * 2.09) * 0.068, 1.69, sin(i * 2.09) * 0.068, BRASS, { ry: -i * 2.09, rz: PI / 2, seg: 5 })
    k.ball('glow', 0.032, 0, 1.54, 0, new T.Color(3.2, 2.4, 1.4), { s: [1, 1.25, 1] })
    k.rod('metal', 0.0012, 0.17, 0.045, 1.38, 0.02, BRASS, { seg: 4 })
    k.ball('metal', 0.006, 0.045, 1.293, 0.02, BRASS, { seg: 8, rows: 6 })
    const main = !w.scene?.props.some((p) => p[0] === 'pendant')
    const out = k.done([0.15, 0.15], [{ at: [0, 1.56, 0], colour: 0xffc98a, power: 9, range: 9, shade: 1, ...GOLD[w.life], ...(main && { key: true }) }], null)
    // Its own light sits inside the shade: trims and pull chain would throw giant shadows over the walls.
    for (const m of out.group.children) m.castShadow = false
    return out
  },

  pendant(k, w) {
    const { h } = w,
      low = h - 0.9,
      c = { ana: 0x3f6f78, samuel: 0xc7793a, julia: 0xc79a55 }[w.life] ?? w.home.accent,
      metal = w.life === 'julia'
    k.lathe('satin', [[0.05, 0], [0.048, -0.012], [0.02, -0.022], [0, -0.022]].reverse(), 0, h, 0, WHITE)
    k.rod('matte', 0.0032, 0.62, 0, h - 0.32, 0, 0x2a2522, { seg: 6 })
    k.lathe('metal', [[0, 0.09], [0.012, 0.085], [0.024, 0.06], [0.026, 0.01], [0.03, 0]], 0, low + 0.2, 0, BRASS)
    const dome = [[0.03, 0.205], [0.06, 0.198], [0.11, 0.17], [0.155, 0.12], [0.185, 0.06], [0.2, 0.004], [0.206, 0]]
    k.lathe(metal ? 'metal' : 'gloss', dome, 0, low, 0, c, { seg: 44 })
    k.lathe(once('mat dome', () => new T.MeshStandardMaterial({ color: 0xfff3dc, emissive: 0xffb866, emissiveIntensity: 0.9, side: T.DoubleSide, vertexColors: true, emissiveMap: paint(4, 4, (q) => ((q.fillStyle = '#fff'), q.fillRect(0, 0, 4, 4))) })), dome.map(([r, y]) => [r - 0.003, y - 0.003]), 0, low, 0, 0xffffff, { seg: 44, uv: 'keep' })
    k.ball('glow', 0.036, 0, low + 0.085, 0, new T.Color(3.4, 2.6, 1.6), { s: [1, 1.2, 1] })
    k.rod('satin', 0.016, 0.06, 0, low + 0.15, 0, WHITE)
    return k.done(null, [{ at: [0, low - 0.04, 0], colour: 0xffc98a, power: 11, range: 8, key: true }], null)
  },

  bed(k, w) {
    const { home } = w,
      child = /daughter/i.test(w.place),
      c = child ? 0xf0ebe0 : home.wood,
      m = child ? 'painted' : 'wood',
      half = 0.6
    k.box(m, 0.03, 0.17, 1.98, -half - 0.005, 0.28, 0, c)
    k.box(m, 0.03, 0.17, 1.98, half + 0.005, 0.28, 0, c)
    k.box(m, 1.2, 0.02, 1.96, 0, 0.29, 0, c, { r: 0 })
    for (const s of [-1, 1]) {
      k.box(m, 0.055, 1.02, 0.05, s * 0.605, 0.51, -1.015, c, { r: 0.012, seg: 2 })
      k.ball(m, 0.034, s * 0.605, 1.045, -1.015, c)
      k.box(m, 0.055, 0.6, 0.05, s * 0.605, 0.3, 1.015, c, { r: 0.012, seg: 2 })
      k.ball(m, 0.034, s * 0.605, 0.625, 1.015, c)
    }
    if (child) {
      k.box(m, 1.16, 0.07, 0.034, 0, 0.95, -1.015, c, { r: 0.012, seg: 2 })
      k.box(m, 1.16, 0.05, 0.03, 0, 0.6, -1.015, c)
      for (let i = 0; i < 9; i++) k.rod(m, 0.012, 0.34, (i - 4) * 0.122, 0.77, -1.015, c, { seg: 10 })
    } else {
      for (let i = 0; i < 6; i++) k.box(m, 0.19, 0.52, 0.02, (i - 2.5) * 0.193, 0.69, -1.015, new T.Color(c).multiplyScalar(0.94 + k.r() * 0.12), { r: 0.005 })
      k.box(m, 1.2, 0.07, 0.045, 0, 0.965, -1.015, c, { r: 0.014, seg: 2 })
    }
    k.box(m, 1.16, 0.28, 0.028, 0, 0.42, 1.015, c, { r: 0.008 })
    k.box('linen', 1.16, 0.2, 1.93, 0, 0.432, 0, 0xf4f0e8, { r: 0.06, seg: 4 })
    const lying = guests(w, 'bed', (w.scene?.people ?? []).filter((p) => p.pose === 'lie'))[0]
    pillow(k, child ? 0 : -0.27, 0.53, -0.75, child ? 0.7 : 0.54, 0.4, child ? 0.13 : 0.18, 0xf6f2ea, 'linen', 0.03)
    if (!child) pillow(k, 0.28, 0.53, -0.74, 0.54, 0.4, 0.2, 0xf6f2ea, 'linen', -0.05)
    const quilt = { ana: 0x9fb8b0, julia: 0xe9a98e, rosa: 0xd9a0b4, tomas: 0x7f93b8 }[w.life] ?? home.cloth
    const printed = w.life === 'rosa' ? 'patchwork' : child ? 'stars' : null
    const make = (kit, person, shift) => {
      const head = 0.86 - person + shift,
        // Whoever is awake has the sheet at the chest, so that one sees them speak.
        z0 = person ? max(-0.42, head + 0.34 * (person / 1.75)) + (lying && !child && !lying.line?.startsWith('(') ? 0.13 : 0) : -0.4
      cover(kit, printed ? counterpane(printed) : 'linen', printed ? 0xffffff : quilt, { half: 0.625, top: 0.55, low: 0.3, z0: z0 + 0.12, z1: 1.0, person, shift, quilted: 13, ...(printed && { uv: 'keep' }) })
      // The sheet turned down over the quilt, a wool throw across the foot.
      cover(kit, 'linen', 0xf6f2ea, { half: 0.634, top: 0.566, low: 0.33, z0: z0 - 0.02, z1: z0 + 0.17, person, shift, nv: 9 })
      if (!child) cover(kit, 'tweed', new T.Color(home.soft).lerp(new T.Color(0xffffff), 0.45), { half: 0.64, top: 0.578, low: 0.36, z0: 0.5, z1: 0.88, person, shift, nv: 18 })
    }
    return blanket(k, w, make, lying, [0.63, 1.05], 0.55)
  },

  cot(k, w) {
    const board = 0xd9b98c
    k.box('metal', 0.92, 0.045, 1.96, 0, 0.375, 0, 0xc4c9cd)
    k.box('satin', 0.7, 0.1, 1.2, 0, 0.27, 0, 0xdfe4e6, { r: 0.012, seg: 2 })
    for (const s of [-1, 1])
      for (const e of [-1, 1]) {
        castor(k, s * 0.38, e * 0.82, 0.15)
        k.box('metal', 0.05, 0.22, 0.05, s * 0.38, 0.25, e * 0.82, 0xb9bec3)
      }
    for (const [z, h] of [[-1.03, 0.98], [1.03, 0.82]]) {
      k.tube('metal', [[-0.47, 0.34, z], [-0.47, h - 0.02, z], [0.47, h - 0.02, z], [0.47, 0.34, z]], 0.016, STEEL, { steps: 60, tension: 0.12, seg: 12 })
      k.box('wood', 0.86, h - 0.56, 0.02, 0, (h + 0.42) / 2, z, board, { r: 0.012, seg: 2 })
    }
    // The small green light on the headboard, by which a night nurse finds every bed.
    k.box('satin', 0.09, 0.05, 0.02, 0.3, 0.86, -1.012, 0xe9ecec, { r: 0.006 })
    k.box('glow', 0.034, 0.014, 0.004, 0.3, 0.86, -1.0, new T.Color(0.25, 1.9, 0.6), { r: 0 })
    k.box('leather', 0.9, 0.15, 1.96, 0, 0.47, 0, 0x7f9fb0, { r: 0.035, seg: 3 })
    k.box('linen', 0.905, 0.1, 1.94, 0, 0.5, 0, 0xf4f5f3, { r: 0.045, seg: 4 })
    for (const s of [-1, 1]) {
      for (const y of [0.63, 0.71, 0.79]) k.rod('metal', 0.009, 0.8, s * 0.49, y, -0.42, STEEL, { axis: 'z', seg: 10 })
      for (const z of [-0.8, -0.04]) k.rod('metal', 0.011, 0.44, s * 0.49, 0.6, z, STEEL, { seg: 10 })
      k.box('satin', 0.03, 0.05, 0.06, s * 0.495, 0.4, -0.42, 0x4a7f9a)
    }
    pillow(k, 0, 0.53, -0.72, 0.6, 0.4, 0.13, 0xf6f7f5)
    k.page('chart', 0.17, 0.23, 0, 0.66, 1.0475)
    k.box('satin', 0.2, 0.26, 0.006, 0, 0.665, 1.043, 0x8a9aa2, { r: 0.002 })
    k.box('metal', 0.07, 0.02, 0.012, 0, 0.785, 1.05, STEEL)
    const lying = guests(w, 'cot', (w.scene?.people ?? []).filter((p) => p.pose === 'lie'))[0]
    const make = (kit, person, shift) => {
      // Folded to the waist for someone awake, whose arms lie on top of it.
      const z0 = person ? (lying && !lying.line.startsWith('(') ? -0.14 : -0.4) : -0.36
      cover(kit, 'cellular', w.life === 'esther' ? 0x9fc6cf : 0xa9c2d8, { half: 0.462, top: 0.547, low: 0.36, z0: z0 + 0.12, z1: 0.99, person, shift, thick: 0.6, nu: 96, nv: 84, fine: 0.022, hem: w.life === 'esther' ? 0x7fb0ba : 0x8aa8c4 })
      cover(kit, 'linen', 0xf7f8f6, { half: 0.468, top: 0.553, low: 0.39, z0: z0 - 0.02, z1: z0 + 0.18, person, shift, thick: 0.6, nv: 14, fine: 0.012, hem: 0xe9ebe8 })
    }
    return blanket(k, w, make, lying, [0.52, 1.06], 0.55)
  },

  tv(k, w) {
    const old = w.life === 'olga',
      off = old && /telephone/i.test(w.place),
      kind = off ? 'off' : w.life,
      c = w.office ? 0xd9d4cc : w.home.wood
    const m = w.office ? 'satin' : 'wood',
      z = 0.02
    k.box(m, 1.3, 0.024, 0.4, 0, 0.488, z, c, { r: 0.005 })
    k.box(m, 1.26, 0.02, 0.37, 0, 0.12, z, c)
    for (const s of [-1, 1]) {
      k.box(m, 0.022, 0.37, 0.38, s * 0.63, 0.295, z, c)
      k.box(m, 0.018, 0.35, 0.36, s * 0.21, 0.3, z, c)
      for (const e of [-1, 1]) taper(k, m, s * 0.56, z + e * 0.13, 0.11, c, 0.02, 0.013, 0.02)
      shaker(k, m, 0.408, 0.344, s * 0.42, 0.302, z + 0.183, c, 0.04)
      k.ball('metal', 0.011, s * 0.26, 0.31, z + 0.205, BRASS, { seg: 10, rows: 7 })
    }
    k.box(m, 1.26, 0.35, 0.01, 0, 0.3, z - 0.18, 0x2a1d14, { r: 0 })
    k.box(m, 0.4, 0.014, 0.34, 0, 0.3, z, c)
    k.box('satin', 0.3, 0.05, 0.2, 0, 0.333, z + 0.03, IRON, { r: 0.006 })
    k.box('glow', 0.006, 0.006, 0.002, 0.12, 0.333, z + 0.131, new T.Color(0.3, 1.5, 0.5), { r: 0 })
    k.stack(3, -0.15, 0.13, 0.12, old ? WARM : BRIGHT, 0.24)
    // Switched off, the tube is dark glass; a lantern's light sleeps in it for the last evening (sets.js, passing.shift).
    const face = off
      ? once('tv asleep', () => {
          const glow = paint(128, 96, (q) => {
            const g = q.createRadialGradient(64, 52, 4, 64, 48, 74)
            g.addColorStop(0, '#fff1cc'), g.addColorStop(0.3, '#ffc978'), g.addColorStop(1, '#5a2c12')
            q.fillStyle = g
            q.fillRect(0, 0, 128, 96)
          })
          const m = new T.MeshPhysicalMaterial({ color: 0x14181b, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05, emissive: 0xffc890, emissiveMap: glow, emissiveIntensity: 0 })
          m.userData.asleep = true
          return m
        })
      : screen('tv ' + kind, TV[kind] ?? TV.nina)
    if (old) {
      // A deep old set in a wooden case with a bowed screen.
      k.box('wood', 0.76, 0.56, 0.24, 0, 0.785, 0.08, 0x7a4a30, { r: 0.022, seg: 3 })
      k.box('satin', 0.6, 0.44, 0.13, 0, 0.785, -0.09, 0x2a2a2c, { r: 0.05, seg: 3 })
      k.box('satin', 0.6, 0.5, 0.012, -0.055, 0.785, 0.199, 0x1d1d1f, { r: 0.004 })
      k.sheet(face, 12, 9, (u, v) => {
        const a = u * 2 - 1,
          b = 1 - v * 2,
          q = 1 - 0.035 * b * b,
          p = 1 - 0.045 * a * a
        return [-0.055 + a * 0.275 * q, 0.79 + b * 0.215 * p, 0.2075 + 0.022 * (1 - a * a) * (1 - b * b)]
      }, off ? 0xffffff : new T.Color(1.1, 1.1, 1.15), { uv: 'keep' })
      for (const y of [0.95, 0.87]) k.rod('metal', 0.022, 0.024, 0.312, y, 0.21, STEEL, { axis: 'z', seg: 20 })
      for (let i = 0; i < 10; i++) k.box('matte', 0.09, 0.005, 0.004, 0.312, 0.6 + i * 0.018, 0.201, 0x2a1a12, { r: 0 })
      k.add('linen', new T.CircleGeometry(0.19, 40), [-0.05, 1.0665, 0.06], 0xf4efe2, { rx: -PI / 2 })
      THINGS.figurine(k, 0.02, 1.067, 0.06)
      THINGS.photo(k, -0.2, 1.067, 0.05)
      THINGS.vase(k, 0.24, 1.067, 0.04, 0xc98a9a)
    } else {
      const big = w.office ? 1.16 : 1.06,
        tall = big * 0.575,
        Y = 0.6 + tall / 2
      k.box('satin', big, tall, 0.03, 0, Y, 0, 0x131417, { r: 0.006, seg: 2 })
      k.add(face, new T.PlaneGeometry(big - 0.024, tall - 0.034), [0, Y + 0.004, 0.0158], new T.Color(1.05, 1.08, 1.18), { uv: 'keep' })
      k.box('satin', 0.07, 0.12, 0.03, 0, 0.56, -0.01, 0x1a1b1f)
      k.box('satin', 0.42, 0.012, 0.2, 0, 0.506, 0.01, 0x1a1b1f)
      if (w.office) THINGS.plantpot(k, 0.56, 0.5, 0.08, 0xe6e3dc)
      else {
        THINGS.candle(k, -0.58, 0.5, 0.1, 0xe9d6dc)
        k.stack(3, 0.36, 0.5, 0.14, BRIGHT, 0.2)
      }
    }
    return k.done([0.65, 0.23], off ? [] : [{ at: [0, 0.95, 0.8], colour: w.office ? 0xdfeaff : 0x9db4ff, power: 3, range: 5 }], null)
  },

  doorway(k, w) {
    const care = w.care,
      oak = /courtroom/i.test(w.place),
      trim = care ? 0xb9c6c4 : oak ? 0x5e3a22 : 0xe9e1d0,
      c = care ? 0xd2ad7c : oak ? 0x6a4226 : 0xe4dac6,
      m = care || oak ? 'wood' : 'painted',
      hinge = -0.41
    // A closed door: only the door that leads on ever stands open.
    for (const s of [-1, 1]) k.box(oak ? 'wood' : 'painted', 0.075, 2.13, 0.034, s * 0.4525, 1.065, 0.017, trim)
    k.box(oak ? 'wood' : 'painted', 0.98, 0.085, 0.036, 0, 2.17, 0.018, trim)
    k.box('satin', 0.83, 2.13, 0.004, 0, 1.065, 0.004, 0x1a1512, { r: 0 }) // the shadow line round the leaf
    k.at(hinge, 0, 0.026, 0, () => {
      const x = 0.41,
        glass = hallGlass(w.scene?.wall, w.scene?.sky)
      k.box(m, 0.815, 2.09, 0.038, x, 1.052, 0, c, { r: 0.003 })
      if (care) {
        k.box('metal', 0.76, 0.22, 0.0015, x, 0.14, 0.0197, 0xaab0b5, { r: 0 })
        k.box('metal', 0.76, 0.1, 0.0015, x, 0.86, 0.0197, 0xaab0b5, { r: 0 })
        // A narrow vision panel, set to the handle side.
        light(k, 'metal', 0.15, 0.8, x + 0.2, 1.48, 0.0262, STEEL, glass, [1, 1])
      } else
        for (const [y, h] of [[1.52, 0.86], [0.57, 0.72]])
          for (const s of [-1, 1]) {
            const px = x - 0.02 + s * 0.17
            // Glass above, wood below; a public room keeps its doors solid.
            if (h > 0.8 && !oak && !w.office) {
              light(k, m, 0.25, h, px, y, 0.0262, c, glass, [1, 3])
              continue
            }
            k.box(m, 0.25, h, 0.002, px, y, 0.0195, new T.Color(c).multiplyScalar(0.93), { r: 0 })
            for (const e of [-1, 1]) {
              k.box(m, 0.25, 0.018, 0.01, px, y + (e * h) / 2, 0.021, c, { r: 0.004 })
              k.box(m, 0.018, h + 0.018, 0.01, px + e * 0.125, y, 0.021, c, { r: 0.004 })
            }
          }
      const hx = x + 0.35
      k.box('metal', 0.04, care ? 0.2 : 0.15, 0.005, hx, 1.02, 0.021, care ? STEEL : BRASS, { r: 0.002 })
      k.rod('metal', 0.0085, 0.045, hx, 1.05, 0.044, care ? STEEL : BRASS, { axis: 'z', seg: 12 })
      k.tube('metal', [[hx, 1.05, 0.064], [hx - 0.03, 1.05, 0.067], [hx - 0.12, 1.048, 0.066]], 0.0085, care ? STEEL : BRASS, { steps: 10, seg: 10 })
      for (const y of [0.25, 1.05, 1.85]) k.rod('metal', 0.007, 0.09, 0.0, y, 0.021, care ? STEEL : BRASS, { seg: 8 })
      if (care) k.box('satin', 0.24, 0.06, 0.05, 0.2, 2.02, 0.045, 0xb9bec2)
    })
    // The holder faces the corridor squarely, so a card on it lies flat.
    const tag = guests(w, 'doorway').find((p) => abs(p.x) < 0.2)
    if (tag && !care && !w.office) {
      // A private house has no card holder: a brass hook in the door, and the sign hangs from it by its string.
      k.rod('metal', 0.0045, 0.07, tag.x, tag.y + 0.1, 0.07, BRASS, { axis: 'z', seg: 10 }), k.ball('metal', 0.009, tag.x, tag.y + 0.103, 0.107, BRASS, { seg: 12, rows: 8 }), k.lathe('metal', [[0, 0], [0.018, 0], [0.018, 0.003], [0, 0.004]], tag.x, tag.y + 0.091, 0.05, BRASS)
    } else if (tag) {
      k.box('satin', 0.27, 0.105, 0.05, tag.x, tag.y, 0.0685, care ? 0x5f8a92 : 0x8a6a4a, { r: 0.004 })
      k.box('metal', 0.27, 0.008, 0.016, tag.x, tag.y - 0.0485, 0.099, STEEL)
    }
    return k.done([0.49, 0.12], [], null)
  },

  // ---------- dressing ----------
  wallclock(k, w) {
    const plain = w.care || w.office,
      r = 0.15,
      Y = 2.0,
      face = print('clock ' + plain, () =>
        paint(512, 512, (c) => {
          c.fillStyle = plain ? '#fbfbf8' : '#f3ead4'
          c.fillRect(0, 0, 512, 512)
          c.translate(256, 256)
          c.fillStyle = '#1f1c1a'
          for (let i = 0; i < 60; i++) {
            c.save()
            c.rotate((i * PI) / 30)
            c.fillRect(i % 5 ? -1.5 : -4, -238, i % 5 ? 3 : 8, i % 5 ? 14 : 24)
            c.restore()
          }
          c.font = `${plain ? '600 50px sans-serif' : '46px Georgia, serif'}`
          c.textAlign = 'center'
          c.textBaseline = 'middle'
          for (let i = 1; i < 13; i++) c.fillText(plain ? i : ['I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][i - 1], sin((i * PI) / 6) * 180, -cos((i * PI) / 6) * 180)
        }),
      )
    k.at(0, Y, 0, [0, PI / 2], () => k.lathe(plain ? 'satin' : 'wood', [[0, 0], [r, 0], [r + 0.012, 0.01], [r + 0.012, 0.03], [r + 0.002, 0.042], [r - 0.008, 0.036], [r - 0.008, 0.026]], 0, 0, 0, plain ? 0x2c2f34 : w.home.wood, { seg: 48 }))
    k.add(face, new T.CircleGeometry(r - 0.006, 48), [0, Y, 0.027], 0xffffff, { uv: 'keep' })
    const time = { dusk: [6, 40], night: [11, 10], dawn: [5, 50], day: [10, 10] }[w.scene?.sky] ?? [10, 10],
      hand = (a, l, t, z) => k.at(0, Y, z, [0, 0, -a], () => k.box('satin', t, l, 0.0015, 0, l / 2 - 0.018, 0, 0x1a1817, { r: 0 }))
    hand(((time[0] + time[1] / 60) * PI) / 6, 0.09, 0.007, 0.03)
    hand((time[1] * PI) / 30, 0.13, 0.005, 0.0325)
    k.rod('metal', 0.006, 0.006, 0, Y, 0.034, BRASS, { axis: 'z', seg: 12 })
    return k.done(null, [], null)
  },

  coats(k, w) {
    const c = w.care ? 0xdfe3e0 : w.home.wood
    k.box(w.care ? 'satin' : 'wood', 0.8, 0.1, 0.02, 0, 1.68, 0.01, c, { r: 0.006, seg: 2 })
    for (const x of [-0.2, 0.1, 0.3]) {
      k.tube('metal', [[x, 1.665, 0.02], [x, 1.65, 0.05], [x, 1.665, 0.075], [x, 1.69, 0.078]], 0.0055, w.care ? STEEL : BRASS, { steps: 12 })
      k.ball('metal', 0.009, x, 1.694, 0.078, w.care ? STEEL : BRASS, { seg: 10, rows: 7 })
    }
    // Coat: it narrows to the loop at the hook and opens into folds toward the hem.
    const cloak = { peter: 0x2c313b, samuel: 0x3f5a6b, esther: 0x5c7a68, olga: 0x7a6a7f, david: 0x4a5a4a, julia: 0xb0603f, rosa: 0x9a5a78, ana: 0x7a5a48, nina: 0x9a3f5a, tomas: 0x5a4636 }[w.life] ?? 0x54483e,
      cut = (y, wide, deep, fold) =>
        Array.from({ length: 48 }, (_, i) => {
          const a = (i / 48) * PI * 2,
            f = sin(a) > -0.2 ? fold * (sin(a * 7 + 1) + 0.5 * sin(a * 11)) : 0
          return [-0.2 + (wide + f) * cos(a) * (1 + 0.05 * sin(y * 9)), y, 0.03 + max(-0.022, (deep + f) * sin(a)) + 0.012]
        }),
      material = ['ana', 'olga', 'ibrahim', 'peter'].includes(w.life) ? 'tweed' : 'wool'
    k.loft(material, [cut(0.78, 0.2, 0.105, 0.012), cut(0.8, 0.203, 0.107, 0.013), cut(1.0, 0.186, 0.1, 0.01), cut(1.2, 0.172, 0.098, 0.007), cut(1.38, 0.166, 0.095, 0.004), cut(1.5, 0.15, 0.085, 0.002), cut(1.575, 0.1, 0.066, 0.001), cut(1.62, 0.05, 0.048, 0), cut(1.655, 0.03, 0.038, 0)], cloak, { caps: [0] })
    for (const s of [-1, 1]) {
      const arm = (t) => {
        const y = mix(1.548, 0.98, t),
          x = -0.2 + s * mix(0.105, 0.192, ease(t, -0.05, 0.42)),
          z = 0.075 + 0.035 * sin(t * 2.4),
          r = mix(0.057, 0.046, t) * mix(0.3, 1, ease(t, -0.06, 0.16))
        return Array.from({ length: 16 }, (_, i) => [x + r * cos((i / 16) * PI * 2) * (1 + 0.06 * sin(t * 30)), y - s * 0 + r * 0.25 * sin((i / 16) * PI * 2), z + r * 0.95 * sin((i / 16) * PI * 2)])
      }
      k.loft(material, Array.from({ length: 16 }, (_, i) => arm((1 - i / 15) ** 1.35)), cloak, { caps: [0, 1] })
      // Collar and lapel fall to either side of the opening.
      k.sheet(material, 5, 8, (u, v) => [-0.2 + s * mix(0.012 + u * 0.06, 0.004 + u * 0.022, v), mix(1.6, 1.32, v) + u * 0.02 * (1 - v), 0.112 + 0.03 * sin(v * 2.1) - u * 0.026 + 0.004], new T.Color(cloak).multiplyScalar(0.8))
    }
    for (let i = 0; i < 3; i++) k.rod('gloss', 0.011, 0.006, -0.182, 1.26 - i * 0.13, 0.153 + i * 0.001, 0x2a1f1a, { axis: 'z', seg: 12 })
    // Scarf over the next hook, a cloth bag on the last.
    const scarf = w.home.soft,
      band = (x, y) => (abs(((y * 7) % 1) - 0.5) < 0.12 ? new T.Color(0xf0e4cc).toArray() : 1)
    for (const [dx, long, z] of [[-0.022, 0.62, 0.095], [0.026, 0.5, 0.082]]) {
      k.sheet('wool', 6, 22, (u, v) => [0.1 + dx * ease(v, 0, 0.2) + (u - 0.5) * (0.05 + 0.055 * ease(v, 0, 0.5)), 1.69 - v * long, z * ease(v, -0.12, 0.05) + 0.008 * sin(u * 9 + v * 3) - 0.01 * v], scarf, { dim: band })
      for (let i = 0; i < 9; i++) k.rod('wool', 0.0026, 0.045, 0.1 + dx + (i / 8 - 0.5) * 0.1, 1.69 - long - 0.018, z + 0.004 * sin(i) - 0.01, scarf, { seg: 4 })
    }
    k.sheet('linen', 12, 12, (u, v) => [0.3 + (u - 0.5) * (0.24 + 0.04 * v), 1.42 - v * 0.36, 0.03 + 0.055 * sin(u * PI) * (0.35 + v * 0.65) * (v > 0.94 ? 0.6 : 1) + 0.005 * sin(u * 14 + v * 6)], 0xe3d6b9)
    k.sheet('linen', 2, 2, (u, v) => [0.3 + (u - 0.5) * 0.28, 1.42 - v * 0.36, 0.012], 0xd6c8a8)
    for (const z of [0.02, 0.055]) k.tube('linen', [[0.23, 1.41, z], [0.27, 1.56, z + 0.02], [0.3, 1.67, 0.055], [0.33, 1.56, z + 0.02], [0.37, 1.41, z]], 0.006, 0xd6c8a8, { steps: 20, seg: 6 })
    return k.done(null, [], null)
  },

  switch(k) {
    k.box('satin', 0.084, 0.084, 0.009, 0, 1.2, 0.0045, 0xf2f0ea, { r: 0.003, seg: 2 })
    k.box('satin', 0.052, 0.056, 0.007, 0, 1.2, 0.0095, 0xfaf9f5, { r: 0.002, rx: 0.06 })
    return k.done(null, [], null)
  },
  skirtingbox(k) {
    k.box('satin', 0.15, 0.084, 0.009, 0, 0.3, 0.0045, 0xf2f0ea, { r: 0.003, seg: 2 })
    for (const s of [-1, 1]) {
      k.rod('satin', 0.021, 0.004, s * 0.036, 0.3, 0.0095, 0xe4e1d8, { axis: 'z', seg: 24 })
      for (const e of [-1, 1]) k.rod('satin', 0.0025, 0.001, s * 0.036 + e * 0.0095, 0.3, 0.012, 0x1a1a1a, { axis: 'z', seg: 8 })
    }
    return k.done(null, [], null)
  },

  radiator(k, w) {
    const n = 16,
      c = 0xf0ede4,
      wide = n * 0.056
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.056
      for (const z of [0.05, 0.1]) k.rod('satin', 0.0135, 0.46, x, 0.42, z, c, { seg: 10 })
      for (const y of [0.165, 0.675]) k.box('satin', 0.052, 0.075, 0.085, x, y, 0.075, c, { r: 0.02, seg: 2 })
    }
    for (const s of [-1, 1]) {
      k.rod('metal', 0.008, 0.165, s * (wide / 2 + 0.035), 0.083, 0.075, 0xc4bfb4, { seg: 8 })
      k.rod('metal', 0.012, 0.05, s * (wide / 2 + 0.018), 0.165, 0.075, STEEL, { axis: 'x', seg: 10 })
      k.box('satin', 0.03, 0.05, 0.05, (s * wide) / 3, 0.62, 0.024, c)
    }
    k.lathe('satin', [[0, 0], [0.017, 0], [0.021, 0.012], [0.019, 0.045], [0, 0.048]], wide / 2 + 0.035, 0.17, 0.075, WHITE)
    if (w.life === 'ana' || w.life === 'esther') k.sheet('linen', 44, 12, (u, v) => [-0.2 + (u - 0.5) * 0.3, 0.722 - max(0, v - 0.25) * 0.42, v < 0.25 ? 0.03 + v * 0.38 : 0.126 + 0.005 * sin(u * 16)], w.home.soft, { dim: (x) => (abs(((x * 11) % 1) + 0.5) < 0.18 ? new T.Color(0xf4efe2).toArray() : 1) })
    return k.done(null, [], null)
  },

  shelfwall(k, w) {
    const Y = 1.45,
      wood = w.home.wood
    k.box('wood', 0.8, 0.024, 0.2, 0, Y - 0.012, 0.1, wood, { r: 0.005, seg: 2 })
    for (const s of [-1, 1]) {
      k.tube('metal', [[s * 0.28, Y - 0.17, 0.006], [s * 0.28, Y - 0.12, 0.03], [s * 0.28, Y - 0.028, 0.15]], 0.006, w.care ? STEEL : 0x3a332c, { steps: 12 })
      k.box('metal', 0.02, 0.17, 0.005, s * 0.28, Y - 0.1, 0.003, w.care ? STEEL : 0x3a332c)
    }
    const kind = SHELVES[ownShelf(w)],
      [cells, , list] = kind,
      own = list.filter((n) => !['binders', 'records'].includes(n))
    k.row(-0.36, -0.12, Y, 0.17, 0.3, cells, { fill: 0.85, depth: 0.15 })
    THINGS[own[0]](k, own[0] === 'glasses' ? -0.02 : 0.03, Y, 0.1)
    THINGS[own[1]](k, own[1] === 'glasses' ? 0.2 : 0.28, Y, 0.1)
    return k.done(null, [], Y)
  },

  crockery(k, w) {
    const c = w.care ? 0xe3e6e2 : w.life === 'samuel' ? w.home.wood : w.home.paint,
      m = w.life === 'samuel' ? 'wood' : 'painted',
      tone = w.care ? [0xd9654a, 0x4f8fa8, 0xe0b040, 0x7a9a6a] : [WHITE, 0x7fa0c8, WHITE, w.home.soft],
      Y0 = 1.32,
      gap = 0.3
    for (const s of [-1, 1]) k.box(m, 0.022, gap * 2 + 0.05, 0.17, s * 0.5, Y0 + gap, 0.085, c)
    for (let r = 0; r < 3; r++) k.box(m, 0.98, 0.02, 0.17, 0, Y0 + r * gap, 0.085, c, { r: 0.004 })
    k.box(m, 0.98, gap * 2, 0.008, 0, Y0 + gap, 0.005, new T.Color(c).multiplyScalar(0.8), { r: 0 })
    // Plates stand along the back behind a rail; cups hang below and sit in front.
    k.rod('metal', 0.004, 0.96, 0, Y0 + gap + 0.045, 0.1, BRASS, { axis: 'x', seg: 6 })
    for (let i = 0; i < 5; i++) {
      const p = [[0, 0], [0.055, 0.001], [0.092, 0.014], [0.09, 0.018], [0.053, 0.006], [0, 0.005]]
      k.at((i - 2) * 0.19, Y0 + gap + 0.103, 0.045, [0, PI / 2 - 0.16], () => {
        k.lathe('gloss', p, 0, 0, 0, WHITE)
        k.lathe('gloss', [[0.072, 0.0135], [0.0895, 0.0195]], 0, 0.0008, 0, tone[1])
        k.lathe('gloss', [[0, 0.0055], [0.022, 0.0058]], 0, 0.0012, 0, tone[i % 2 ? 1 : 3])
      })
    }
    for (let i = 0; i < 4; i++) k.lathe('gloss', bowl(0.066, 0.05), -0.38, Y0 + 0.01 + i * 0.017, 0.085, tone[i % 4])
    for (let i = 0; i < 4; i++) THINGS.mug(k, -0.2 + i * 0.115, Y0 + 0.01, 0.08 + (i % 2) * 0.012, tone[i % 4])
    THINGS.jug(k, 0.36, Y0 + 0.01, 0.075, w.life === 'ana' ? 0x7fa0c8 : 0xe9dcc0)
    for (let i = 0; i < 4; i++)
      k.at(-0.33 + i * 0.22, Y0 - 0.075, 0.1, [0.5, 0, PI / 2 + 0.25], () => {
        k.lathe('gloss', [[0, 0], [0.03, 0.002], [0.039, 0.065], [0.036, 0.065], [0.028, 0.008], [0, 0.006]], 0, -0.03, 0, tone[(i + 1) % 4], { seg: 20 })
        k.add('gloss', new T.TorusGeometry(0.02, 0.0045, 6, 14, PI), [0.034, 0, 0], tone[(i + 1) % 4], { rz: -PI / 2 })
      }),
        k.tube('metal', [[-0.341 + i * 0.22, Y0 - 0.008, 0.092], [-0.341 + i * 0.22, Y0 - 0.024, 0.094], [-0.341 + i * 0.22, Y0 - 0.0295, 0.106], [-0.341 + i * 0.22, Y0 - 0.02, 0.118]], 0.0022, BRASS, { steps: 10, seg: 5 })
    return k.done(null, [], null)
  },

  noticeboard(k, w) {
    const Y = 1.55,
      [W, H] = [1.05, 0.72]
    k.page('cork', W, H, 0, Y, 0.012, { colour: 0xffffff })
    for (const s of [-1, 1]) {
      k.box('wood', W + 0.04, 0.028, 0.022, 0, Y + (s * H) / 2, 0.011, 0xd9b98c, { r: 0.004 })
      k.box('wood', 0.028, H, 0.022, (s * W) / 2, Y, 0.011, 0xd9b98c, { r: 0.004 })
    }
    const list = w.office ? ['chart', 'calendar', 'notice', 'sticky', 'postcard', 'sticky'] : ['rota', 'poster', 'notice', 'postcard', 'notice', 'drawing', 'sticky']
    const spots = [[-0.34, 0.1, 0.27, 0.27], [0.03, 0.08, 0.23, 0.31], [0.35, 0.13, 0.19, 0.26], [-0.38, -0.22, 0.17, 0.13], [-0.13, -0.225, 0.16, 0.2], [0.32, -0.2, 0.2, 0.17], [0.12, -0.22, 0.09, 0.09]]
    list.forEach((n, i) => {
      const [x, y, a, b] = spots[i],
        tilt = (k.r() - 0.5) * 0.09
      k.page(n, a, b, x, Y + y, 0.0136 + i * 0.0003, { rz: tilt, curl: 0.03 + k.r() * 0.05, colour: i === 4 ? 0xf6e2c4 : 0xffffff })
      k.ball('gloss', 0.006, x, Y + y + b / 2 - 0.014, 0.019, k.pick([0xd23b2e, 0x2f6fc0, 0xf0c22e, 0x3c9a4c]), { seg: 10, rows: 7 })
    })
    return k.done(null, [], null)
  },

  papers(k, w) {
    for (let i = 0; i < 9; i++) k.page(i < 8 ? k.pick(['news', 'news', 'plain', 'letter']) : w.care || w.office ? 'chart' : 'news', 0.24, 0.31, (k.r() - 0.5) * 0.012, 0.002 + i * 0.0042, (k.r() - 0.5) * 0.012, { rx: -PI / 2, ry: (k.r() - 0.5) * 0.24 })
    k.box('matte', 0.232, 0.034, 0.3, 0, 0.0175, 0, 0xd9d2c4, { r: 0.001 })
    k.rod('satin', 0.0045, 0.14, 0.03, 0.0405, 0.04, w.home.accent, { axis: 'x', ry: 0.6, seg: 8 })
    return k.done(null, [], 0.036)
  },

  ceilinglight(k, w) {
    const { h } = w,
      long = w.scene?.kind === 'corridor' ? [0.3, 1.2] : [0.6, 0.6]
    const [a, b] = long
    for (const s of [-1, 1]) {
      k.box('satin', a + 0.05, 0.05, 0.025, 0, h - 0.025, (s * (b + 0.025)) / 2, 0xf4f4f0)
      k.box('satin', 0.025, 0.05, b, (s * (a + 0.025)) / 2, h - 0.025, 0, 0xf4f4f0)
    }
    k.box('satin', a, 0.02, b, 0, h - 0.012, 0, 0xf4f4f0, { r: 0 })
    k.box('glow', a, 0.006, b, 0, h - 0.04, 0, new T.Color(1.9, 1.95, 2), { r: 0 })
    for (let i = 1; i < 6; i++) k.box('satin', b > a ? a : 0.004, 0.01, b > a ? 0.004 : b, b > a ? 0 : (i / 6 - 0.5) * a, h - 0.044, b > a ? (i / 6 - 0.5) * b : 0, 0xe9ecec, { r: 0 })
    return k.done(null, [{ at: [0, h - 0.14, 0], colour: 0xf2f6ff, power: 10, range: 12, key: true }], null)
  },

  curtainrail(k, w) {
    const Y = min(2.28, w.h - 0.1),
      z = 0.085
    k.rod(w.care ? 'metal' : 'wood', 0.0125, 1.86, 0, Y, z, w.care ? STEEL : w.home.wood, { axis: 'x' })
    for (const s of [-1, 1]) {
      k.ball(w.care ? 'metal' : 'wood', 0.024, s * 0.945, Y, z, w.care ? STEEL : w.home.wood)
      k.box('metal', 0.018, 0.07, 0.006, s * 0.8, Y, 0.003, BRASS)
      k.tube('metal', [[s * 0.8, Y - 0.01, 0.005], [s * 0.8, Y - 0.02, 0.05], [s * 0.8, Y - 0.013, z]], 0.005, BRASS, { steps: 8 })
      for (let i = 0; i < 6; i++) k.add('metal', new T.TorusGeometry(0.018, 0.002, 6, 18), [s * (0.56 + i * 0.065), Y - 0.005, z], BRASS, { ry: PI / 2 - 0.2 })
    }
    return k.done(null, [], null)
  },

  bin(k, w) {
    const r = (y) => Array.from({ length: 28 }, (_, i) => [cos((i / 28) * PI * 2), y, sin((i / 28) * PI * 2)]),
      at = (s, y) => r(y).map(([x, a, z]) => [x * s, a, z * s])
    if (w.care) {
      k.loft('satin', [at(0.135, 0), at(0.14, 0.02), at(0.15, 0.55), at(0.153, 0.56)], 0xdfe4e4, { caps: [0] })
      k.lathe('satin', [[0.156, 0], [0.156, 0.025], [0.12, 0.06], [0, 0.075]], 0, 0.56, 0, 0x4f7f8a)
      k.box('metal', 0.08, 0.012, 0.05, 0, 0.03, 0.155, STEEL)
    } else {
      k.loft('wood', [at(0.105, 0.0), at(0.135, 0.3), at(0.138, 0.305), at(0.13, 0.305), at(0.1, 0.012)], 0xc39a66, { caps: [0, 1] })
      for (const y of [0.05, 0.16, 0.27]) k.add('wood', new T.TorusGeometry(0.105 + y * 0.103, 0.005, 6, 36), [0, y, 0], 0x8a6238, { rx: PI / 2 })
      for (let i = 0; i < 4; i++) k.add('matte', new T.IcosahedronGeometry(0.042, 1), [cos(i * 1.7) * 0.055, 0.255 + (i % 2) * 0.025, sin(i * 1.7) * 0.055], 0xf6f2e6, { ry: i })
    }
    return k.done([0.15, 0.15], [], null)
  },
}
const ownShelf = (w) => (/daughter/i.test(w.place) ? 'lena' : w.life === 'ben' && /late/i.test(w.place) ? 'benLate' : w.life === 'julia' && /bedroom/i.test(w.place) ? 'juliaRest' : w.life)
const life3 = (w) => Object.keys(HOMES).indexOf(w.life)
/** Two arrangements of the bed clothes: made up, or over someone resting at root y 0.51. Switch with `cover(true)`. */
function blanket(k, w, make, lying, foot, y) {
  const out = k.done(foot, [], y),
    set = [0, 1].map((i) => {
      const kit = new Kit(w.seed + 'cover'),
        tall = lying ? ((a) => (a < 0.1 ? 1.16 : a < 0.15 ? 1.34 : 1.75))(lying.look?.age ?? 0.5) : 1.75
      make(kit, i ? tall : 0, lying?.z ?? 0)
      const g = kit.done().group
      g.visible = !i
      out.group.add(g)
      return g
    })
  out.cover = (someone) => {
    set[0].visible = !someone
    set[1].visible = !!someone
  }
  return out
}
function dressDesk(k, w, free, half) {
  const Y = 0.8,
    { home } = w,
    put = (x, z, r, f) => free(x, z, r) && f(x, z)
  // Reading lamp in the far corner, where no hand rests.
  put(-half + 0.12, -0.3, 0.1, (x, z) => {
    k.lathe('satin', [[0, 0], [0.07, 0], [0.072, 0.012], [0.02, 0.022], [0, 0.022]], x, Y, z, home.paint)
    k.tube('metal', [[x, Y + 0.02, z], [x - 0.02, Y + 0.2, z - 0.02], [x + 0.03, Y + 0.36, z], [x + 0.1, Y + 0.4, z + 0.05]], 0.006, BRASS, { steps: 20 })
    k.at(x + 0.115, Y + 0.37, z + 0.06, [0.6, 0.25], () => k.lathe('gloss', [[0.018, 0.05], [0.03, 0.045], [0.068, -0.03], [0.066, -0.032], [0.028, 0.04]], 0, 0, 0, home.paint))
  })
  const kind = w.life
  if (kind === 'nina' && w.office) {
    if (w.index) {
      // The other desk is cleared for the weekend: a cable coiled, a cloth, nothing to come back to.
      put(half - 0.2, -0.2, 0.1, (x, z) => (k.tube('satin', Array.from({ length: 26 }, (_, i) => [x + cos(i * 0.9) * (0.05 + i * 0.0006), Y + 0.005 + i * 0.0006, z + sin(i * 0.9) * (0.05 + i * 0.0006)]), 0.003, 0x2a2c32, { steps: 120, seg: 6 }), k.box('linen', 0.16, 0.008, 0.11, x - 0.3, Y + 0.004, z, 0x9fb4c0, { r: 0.003, ry: 0.2 })))
      return
    }
    // Hers is lived at: post nobody has opened, a birthday card the whole floor has signed, badges, tokens, the ring of every cup.
    put(half - 0.2, -0.22, 0.1, (x, z) => {
      for (let i = 0; i < 6; i++) k.box('matte', 0.22, 0.003, 0.11, x + 0.02 * sin(i * 2.3), Y + 0.002 + i * 0.0036, z + 0.012 * cos(i * 3.1), [0xe6dcc4, 0xd3dbe0, 0xe0c8b0][i % 3], { r: 0, ry: 0.5 * sin(i * 1.9) })
      k.page('stamp', 0.02, 0.024, x + 0.08, Y + 0.0232, z - 0.03, { rx: -PI / 2 })
      const card = print('signed', () => paint(384, 512, (c) => {
        const r = seeded('signed')
        c.fillStyle = '#efdfe0', c.fillRect(0, 0, 384, 512)
        for (let i = 0; i < 24; i++) {
          c.strokeStyle = ['#2a3f78', '#23262e', '#8a2f4a', '#2f6a4a'][i % 4], c.lineWidth = 2 + r() * 1.6, c.beginPath()
          let x = 24 + (i % 3) * 118 + r() * 14, y = 40 + whole(i / 3) * 58 + r() * 14
          c.moveTo(x, y)
          for (let j = 0; j < 7; j++) c.quadraticCurveTo(x + 5, y - 22 + r() * 30, (x += 8 + r() * 6), y + (r() - 0.5) * 12)
          c.stroke()
        }
      }))
      const front = print('cardfront', () => paint(256, 340, (c) => {
        c.fillStyle = '#7d74a8', c.fillRect(0, 0, 256, 340)
        for (const [x, y, q, ink] of [[84, 120, 42, '#e58ab0'], [160, 92, 46, '#e0b060'], [186, 176, 36, '#6fa8a0'], [112, 196, 34, '#f0e6d8']]) c.strokeStyle = 'rgba(255,255,255,.6)', c.lineWidth = 2, c.beginPath(), c.moveTo(x, y + q), c.quadraticCurveTo(140, 260, 130, 330), c.stroke(), c.fillStyle = ink, c.beginPath(), c.ellipse(x, y, q * 0.84, q, 0, 0, 7), c.fill(), c.fillStyle = 'rgba(255,255,255,.35)', c.beginPath(), c.ellipse(x - q * 0.3, y - q * 0.4, q * 0.18, q * 0.28, 0.5, 0, 7), c.fill()
      }))
      for (const [s, m] of [[-1, front], [1, card]]) k.add(m, new T.PlaneGeometry(0.14, 0.19), [x - 0.29 + s * 0.066, Y + 0.095, z - 0.02], 0xffffff, { uv: 'keep', ry: s * 0.45 })
    })
    put(half - 0.1, 0.12, 0.05, (x, z) => (THINGS.mug(k, x, Y, z, 0xb5506b), THINGS.mug(k, x - 0.13, Y, z - 0.15, 0xd9d2c4)))
    put(-half + 0.3, -0.02, 0.08, (x, z) => {
      for (let i = 0; i < 3; i++) k.tube('linen', Array.from({ length: 14 }, (_, j) => [x + cos(j * 0.52) * (0.05 + i * 0.012) + i * 0.02, Y + 0.004 + i * 0.003, z + sin(j * 0.52) * (0.03 + i * 0.01)]), 0.0032, [0xe58ab0, 0x7d74a8, 0xe0b060][i], { steps: 40, seg: 5 }), k.box('satin', 0.06, 0.003, 0.085, x + 0.03 + i * 0.05, Y + 0.004 + i * 0.002, z + 0.09, [0xf2ead8, 0xdfe6ea, 0xf0dcd8][i], { r: 0.001, ry: 0.4 - i * 0.5 })
    })
    const rings = once('mat rings', () => new T.MeshStandardMaterial({ map: paint(256, 256, (c) => {
      const r = seeded('rings')
      c.clearRect(0, 0, 256, 256)
      for (const [x, y] of [[80, 90], [150, 130], [112, 176], [186, 70]]) for (let i = 0; i < 46; i++) { const a = r() * 6.28; c.strokeStyle = `rgba(74,42,22,${0.08 + r() * 0.24})`, c.lineWidth = 1 + r() * 2, c.beginPath(), c.arc(x, y, 30 + (r() - 0.5) * 2.4, a, a + 0.3 + r() * 1.2), c.stroke() }
    }), transparent: true, depthWrite: false, roughness: 0.6, vertexColors: true }))
    k.add(rings, new T.PlaneGeometry(0.36, 0.36).rotateX(-PI / 2), [half - 0.26, Y + 0.0012, 0.1], 0xffffff, { uv: 'keep' })
    return
  }
  if (kind === 'rosa') put(half - 0.16, -0.24, 0.1, (x, z) => THINGS.letters(k, x, Y, z, 16))
  else if (kind === 'ben') put(half - 0.22, -0.2, 0.1, (x, z) => (k.stack(6, x - 0.08, Y, z + 0.08, FULL, 0.24), k.stack(4, x - 0.32, Y, z + 0.02, FULL, 0.22)))
  else if (kind === 'peter') put(half - 0.17, -0.26, 0.1, (x, z) => (THINGS.photo(k, x, Y, z, 'snapshot', 1.1), k.stack(2, x - 0.32, Y, z + 0.04, LEATHER, 0.27)))
  else if (w.care) put(half - 0.2, -0.24, 0.1, (x, z) => (THINGS.binders(k, x - 0.1, Y, z + 0.1, 4, [0x3f7f8c, 0x3f7f8c, 0xd9dcd8, 0x8a4a3f]), THINGS.mug(k, x - 0.26, Y, z + 0.06, 0xe0b040)))
  else put(half - 0.15, -0.25, 0.1, (x, z) => (THINGS.plantpot(k, x, Y, z), k.stack(3, x - 0.36, Y, z + 0.02, kind === 'david' ? TECH : BRIGHT, 0.22)))
  put(half - 0.1, 0.1, 0.06, (x, z) => {
    k.lathe('gloss', [[0, 0], [0.034, 0], [0.036, 0.09], [0.033, 0.09], [0.031, 0.006], [0, 0.006]], x, Y, z, home.accent, { seg: 20 })
    for (let i = 0; i < 5; i++) k.rod('satin', 0.0034, 0.15, x + cos(i * 1.3) * 0.016, Y + 0.09, z + sin(i * 1.3) * 0.016, [0x2a4f8a, 0xd9a441, 0xc23f2c, 0x22242a, 0x3c8a5a][i], { rz: -cos(i * 1.3) * 0.14, rx: sin(i * 1.3) * 0.14, seg: 6 })
  })
  for (const [i, x, z] of [[0, -half + 0.22, 0.14], [1, 0.42, 0.02]]) put(x, z, 0.13, () => k.page(w.care ? 'chart' : kind === 'rosa' ? 'letter' : kind === 'david' ? 'notice' : i ? 'letter' : 'chart', 0.21, 0.29, x, Y + 0.0022, z, { rx: -PI / 2, ry: 0.1 + i * 0.2 }))
}
function rugPattern(life, child, runner, home) {
  const r = seeded('rug' + life),
    W = runner ? 512 : 1024,
    H = runner ? 1024 : 710
  const t = paint(W, H, (c) => {
    const box = (i, ink) => ((c.fillStyle = ink), c.fillRect(i, i, W - i * 2, H - i * 2))
    if (child) {
      box(0, '#5f6f9a')
      box(26, '#e9dfc8')
      box(38, '#5f6f9a')
      for (let i = 0; i < 46; i++) {
        const [x, y, s] = [70 + r() * (W - 140), 70 + r() * (H - 140), 6 + r() * 15]
        c.fillStyle = r() > 0.3 ? '#f0d890' : '#cdd6ea'
        c.beginPath()
        for (let p = 0; p < 10; p++) c.lineTo(x + cos((p * PI) / 5) * (p % 2 ? s * 0.45 : s), y + sin((p * PI) / 5) * (p % 2 ? s * 0.45 : s))
        c.fill()
      }
      c.fillStyle = '#f4e6b4'
      c.beginPath()
      c.arc(W / 2, H / 2, 150, 0, 7)
      c.fill()
      c.fillStyle = '#5f6f9a'
      c.beginPath()
      c.arc(W / 2 + 62, H / 2 - 34, 128, 0, 7)
      c.fill()
    } else if (life === 'olga' || life === 'rosa') {
      // Rag rug: every stripe a worn shirt.
      const cloths = life === 'rosa' ? ['#c98bb0', '#f0dcc4', '#e0a040', '#86a77a', '#b7c6de', '#d9654a', '#f4efe2'] : ['#7c8fb5', '#c9b79a', '#8a6f7f', '#e6dcc6', '#5f6f8a', '#a88f9e', '#d0a878']
      for (let x = 0; x < W; ) {
        const s = 8 + r() * 26
        c.fillStyle = cloths[whole(r() * 7)]
        c.fillRect(x, 0, s, H)
        for (let i = 0; i < 60; i++) {
          c.fillStyle = `rgba(${r() > 0.5 ? '255,250,240' : '40,30,40'},.16)`
          c.fillRect(x + r() * s, r() * H, 3, 8 + r() * 22)
        }
        x += s
      }
    } else {
      const [ground, deep, light, warm] = { tomas: ['#7d2b28', '#23304a', '#e3cfa6', '#c08a44'], ibrahim: ['#28305c', '#6a2430', '#dcc89c', '#b98a3e'], ben: ['#4f6350', '#2e3a36', '#e0d2ac', '#b5763a'], julia: ['#c9745a', '#7a3a3a', '#f3dfc4', '#e0a850'], ana: ['#8f4a38', '#2f4f50', '#e8d8b4', '#c9923e'] }[life] ?? [hex(home.soft), '#2f3440', '#e6d9bd', hex(home.accent)]
      box(0, deep)
      box(14, light)
      box(20, deep)
      const band = 78
      for (let side = 0; side < 4; side++) {
        const long = side % 2 ? H : W
        const n = round((long - band) / 52)
        for (let i = 0; i <= n; i++) {
          const a = band / 2 + 10 + (i / n) * (long - band - 20),
            [x, y] = [[a, 58], [W - 58, a], [a, H - 58], [58, a]][side]
          c.save()
          c.translate(x, y)
          c.rotate(PI / 4)
          c.fillStyle = i % 2 ? warm : ground
          c.fillRect(-13, -13, 26, 26)
          c.fillStyle = light
          c.fillRect(-5, -5, 10, 10)
          c.restore()
        }
      }
      box(96, light)
      box(102, warm)
      box(110, ground)
      // Field: mirrored blossoms on a lattice, then a stepped medallion.
      const petal = (x, y, s, ink) => {
        c.fillStyle = ink
        for (let p = 0; p < 6; p++) {
          c.beginPath()
          c.ellipse(x + cos((p * PI) / 3) * s, y + sin((p * PI) / 3) * s, s * 0.72, s * 0.42, (p * PI) / 3, 0, 7)
          c.fill()
        }
        c.fillStyle = light
        c.beginPath()
        c.arc(x, y, s * 0.42, 0, 7)
        c.fill()
      }
      c.save()
      c.beginPath()
      c.rect(116, 116, W - 232, H - 232)
      c.clip()
      for (let y = 0; y < 14; y++)
        for (let x = 0; x < 20; x++) {
          const px = W / 2 + (x - 9.5) * 62 + (y % 2) * 31,
            py = H / 2 + (y - 6.5) * 52
          c.strokeStyle = deep
          c.lineWidth = 2.5
          c.beginPath()
          c.moveTo(px - 31, py)
          c.lineTo(px, py - 26)
          c.lineTo(px + 31, py)
          c.lineTo(px, py + 26)
          c.closePath()
          c.stroke()
          petal(px, py, 8, (x + y) % 3 ? warm : deep)
        }
      for (const [s, ink] of [[1, light], [0.95, deep], [0.78, warm], [0.74, ground], [0.46, light], [0.42, deep]]) {
        c.fillStyle = ink
        c.beginPath()
        for (let i = 0; i < 64; i++) {
          const a = (i / 64) * PI * 2,
            q = s * (runner ? 150 : 215) * (1 + 0.09 * cos(a * 8))
          c.lineTo(W / 2 + cos(a) * q * (runner ? 0.8 : 1.35), H / 2 + sin(a) * q * (runner ? 1.7 : 0.8))
        }
        c.fill()
      }
      for (let i = 0; i < 12; i++) petal(W / 2 + cos((i * PI) / 6) * (runner ? 74 : 180), H / 2 + sin((i * PI) / 6) * (runner ? 155 : 105), 12, i % 2 ? light : warm)
      petal(W / 2, H / 2, 26, warm)
      c.restore()
    }
    // Knots, uneven dye and the paler path where people walk.
    for (let i = 0; i < 42000; i++) {
      c.fillStyle = `rgba(${r() > 0.5 ? '255,240,215' : '25,15,15'},${r() * 0.13})`
      c.fillRect(whole(r() * W), whole(r() * H), 2 + r() * 3, 2)
    }
    for (let y = 0; y < H; y += 3) {
      c.fillStyle = `rgba(20,10,10,${0.04 + 0.07 * abs(noise(y * 0.03, 1))})`
      c.fillRect(0, y, W, 1)
    }
    const g = c.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W * 0.5)
    g.addColorStop(0, 'rgba(240,225,200,.2)')
    g.addColorStop(1, 'rgba(240,225,200,0)')
    c.fillStyle = g
    c.fillRect(0, 0, W, H)
  })
  t.anisotropy = 8
  return t
}

// Coloured walls answer a lamp in their own colour: on indigo and slate, only a deeper flame reads as the gold it is.
const GOLD = { ibrahim: { colour: 0xffa038, power: 8, pure: true }, david: { colour: 0xffa348, power: 7.5, pure: true }, nina: { colour: 0xffa04a, power: 7.5, pure: true }, tomas: { colour: 0xffa850, pure: true }, olga: { colour: 0xffa850, power: 8, pure: true } }
/** One fixture, or null when this file does not know the type. See the head of the file for the frame. */
export function fixture(type, ctx = {}) {
  if (!Object.hasOwn(MAKE, type)) return null
  const w = world(ctx),
    out = MAKE[type](new Kit(`${w.seed}|${type}`), w)
  out.group.name = type
  return out
}
// ---------- what hangs on the walls ----------
// Per place, in order of importance. Coats only where someone comes and goes; clocks only where one is heard or kept.
const WISH = {
  'The kitchen, after supper': 'crockery radiator wallclock switch bin',
  'The hallway telephone': 'switch radiator',
  'The kitchen, one evening': 'crockery radiator wallclock switch bin',
  'The glass office, late': 'bin switch skirtingbox radiator',
  'The care-home corridor': 'radiator bin wallclock switch',
  'A hospital window': 'radiator bin switch skirtingbox',
  'The rehearsal room': 'wallclock radiator switch',
  'Your daughter’s doorway': 'radiator switch skirtingbox',
  'The attic': 'papers switch skirtingbox',
  'The ward corridor at dawn': 'noticeboard bin radiator wallclock switch',
  'Home, the kitchen table': 'radiator wallclock switch',
  'The office, Friday': 'bin radiator switch',
  'The flat, lit by a screen': 'radiator switch skirtingbox',
  'The night ward': 'noticeboard bin wallclock switch skirtingbox',
  'The staff room': 'noticeboard bin switch',
  'Your desk, two in the morning': 'radiator bin skirtingbox switch',
  'The meeting room': 'noticeboard bin skirtingbox switch',
  'Your desk, one evening': 'radiator bin switch',
  'The courtroom': 'wallclock radiator switch',
  'A visiting room': 'wallclock radiator bin',
  'A small flat, by the window': 'radiator switch',
  'The study': 'papers switch bin',
  'A sickroom door': 'radiator switch skirtingbox',
  'The study, late': 'papers switch radiator',
  'The dinner table': 'radiator switch skirtingbox',
  'A clinic waiting room': 'wallclock radiator bin',
  'Your bedroom, with cards': 'radiator switch',
  'The sitting room': 'radiator wallclock switch',
  'The telephone table': 'radiator wallclock skirtingbox',
  'The letter desk': 'papers bin switch',
  'Your bedside, early': 'radiator switch',
}
// Half width, and the band of wall each piece needs: from the floor up, or above furniture only.
const HANGS = { wallclock: [0.2, 1.8, 2.2], coats: [0.44, 0.7, 1.8], switch: [0.06, 1.1, 1.3], radiator: [0.52, 0, 0.75], skirtingbox: [0.09, 0.24, 0.36], shelfwall: [0.45, 1.25, 1.85], crockery: [0.55, 1.15, 2.0], noticeboard: [0.57, 1.15, 1.95], papers: [0.2, 0, 0.2], bin: [0.18, 0, 0.65] }
// What already stands near a wall: half width, half depth, height (and the height it starts at).
const STANDS = { table: [0.78, 0.46, 0.8], round: [0.45, 0.45, 0.5], seat: [0.26, 0.26, 0.9], armchair: [0.42, 0.42, 0.85], sofa: [1.05, 0.5, 0.85], plant: [0.32, 0.32, 1.15], palm: [0.42, 0.42, 1.6], fern: [0.35, 0.35, 0.65], vase: [0.22, 0.22, 1.4], counter: [0.9, 0.35, 1.35], sink: [0.9, 0.35, 1.3], stove: [0.27, 0.34, 1.15], fridge: [0.33, 0.34, 1.9], shelf: [0.62, 0.24, 2.3], desk: [0.87, 0.48, 1.25], lamp: [0.24, 0.24, 1.75], bed: [0.64, 1.05, 1.1], cot: [0.52, 1.06, 1], bedside: [0.27, 0.23, 0.95], piano: [0.76, 0.42, 1.5], tv: [0.66, 0.23, 1.35], bench: [0.82, 0.29, 1], boxes: [0.52, 0.4, 0.8], cart: [0.5, 0.26, 1.3], dais: [2.2, 0.8, 1.8], stand: [0.26, 0.26, 1.35], frame: [0.37, 0.05, 1.85, 1.25], doorway: [0.52, 0.12, 2.25] }
/**
 * Dressing for one scene: [type, wall, t]. 'E' is +x, 'W' is -x, 'S' is +z; t runs -1..1 along the wall toward +z
 * (E, W) or +x (S), stopping half a metre short of each corner: the centre is t * (length / 2 - 0.5).
 * Turn the piece to face the room: E -90°, W +90°, S 180°.
 */
export const DRESSING = (ctx = {}, taken = []) => {
  const w = world(ctx),
    { scene } = w
  if (!scene || scene.kind === 'yard' || scene.kind === 'road') return []
  const [W, D] = scene.size,
    r = seeded(w.seed + 'walls'),
    walls = { E: [D / 2, []], W: [D / 2, []], S: [W / 2, []] }
  const take = (x, z, half, deep, high, low = 0) => {
    // Anything reaching within reach of a wall claims that stretch of it, up to its own height.
    if (W / 2 - x - deep.x < 0.24) walls.E[1].push([z - deep.z, z + deep.z, low, high])
    if (W / 2 + x - deep.x < 0.24) walls.W[1].push([z - deep.z, z + deep.z, low, high])
    if (D / 2 - z - deep.z < 0.24) walls.S[1].push([x - deep.x, x + deep.x, low, high])
  }
  for (const [type, x, z, a = 0] of scene.props) {
    const s = STANDS[type]
    if (!s) continue
    const [c, q] = [abs(cos(a)), abs(sin(a))]
    take(x, z, s[0], { x: s[0] * c + s[1] * q, z: s[0] * q + s[1] * c }, s[2], s[3])
  }
  const way = scene.door ?? scene.entry
  if (way) take(...way, 0, { x: 0.88, z: 0.88 }, 2.3)
  for (const [side, a, b, low, high] of taken) walls[side]?.[1].push([a, b, low, high])
  const out = []
  for (const type of (WISH[w.place] ?? 'radiator switch skirtingbox').split(' ')) {
    const [half, low, high] = HANGS[type]
    // A switch belongs beside the door; pictures of use belong where the eye goes; the rest finds a quiet stretch.
    const door = type === 'switch' && way,
      sides = door ? [abs(door[0]) > W / 2 - 0.6 ? (door[0] > 0 ? 'E' : 'W') : 'S'] : r() > 0.5 ? ['W', 'E', 'S'] : ['E', 'W', 'S'],
      wish = door ? (sides[0] === 'S' ? door[0] : door[1]) : 0
    // Small fittings keep to the ends of a wall, larger pieces to its middle.
    const ideal = { bin: 0.86, switch: 0.8, skirtingbox: -0.62 }[type] ?? 0
    let best
    for (const side of [...sides, ...(door ? ['E', 'W', 'S'].filter((s) => s !== sides[0]) : [])]) {
      const [reach, busy] = walls[side]
      const end = reach - max(0.5, half + 0.12)
      for (let p = -end; p <= end + 1e-6; p += 0.05) {
        if (busy.some(([a, b, l, h]) => p + half + 0.12 > a && p - half - 0.12 < b && high > l && low < h)) continue
        // Even walls read as furnished: prefer the one with least on it, near its middle.
        const crowd = out.filter((o) => o[1] === side).length,
          score = door ? abs(p - wish) + (side === sides[0] ? 0 : 9) : crowd * 0.8 + abs(p / reach - ideal) * 0.9 + sides.indexOf(side) * 0.3 + (side === 'S' ? 0.5 : 0)
        if (!best || score < best[0]) best = [score, side, p]
      }
    }
    if (!best) continue
    walls[best[1]][1].push([best[2] - half, best[2] + half, low, high])
    out.push([type, best[1], +(best[2] / (walls[best[1]][0] - 0.5)).toFixed(3)])
  }
  return out
}

/** Painted things shared by many rooms: book spines, papers, plain materials. One short job each. */
export const workshop = [spines, sheets, ...Object.keys(MATS).map((name) => () => mat(name))]
