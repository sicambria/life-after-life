// [INVENTED] A place of its own for each practice: a kitchen for a cup of tea, a shed for a mended thing, a study for a private
// talk. Each is open toward the visitor, like a room with its near wall taken away, and stands round the same small stage.
import * as T from 'three'
import { fixture } from '../life/fixtures.js'
import { hanging, jars, lantern, lime, oak, pegs, random, stone } from '../life/forms.js'
import { ground as land, outdoor, planting } from '../life/outdoors.js'
import { still } from '../life/shore.js'
import { surface } from '../shared/store.js'

const W = 2.75, BACK = -1.75, HIGH = 2.85, PI = Math.PI
// What each practice happens in, and what makes that one its own: wall, lower wall, cloths, and the motif that hangs there.
const PLACES = {
  'Listen': ['kitchen', 0xe9c9a0, 0x6f8f86, [0xc96f4a, 0xf0e6d0, 0x6f8f86]],
  'Gratitude circle': ['kitchen', 0xd9a688, 0x8a5a48, [0xe8d8b0, 0x8f6a86, 0xc98a4a]],
  'Renewal supper': ['hall', 0xe6d3b4, 0x7a6a4c, 'lamps', '#7a3f34', '#f0cf94'],
  'Gift of time': ['shed', 0xb08a62, 0x55705c, [0x55705c, 0xb5573a, 0xd9c69a]],
  'Share joy': ['porch', 0xf1e6d2, 0x3f7f86, [0xf0cf72, 0xe9a08a, 0xf3ecdc]],
  'Repair circle': ['shed', 0x9a7a5a, 0x3f5f72, [0x3f5f72, 0xd0a24c, 0xa65a42]],
  'Make amends': ['shed', 0xa98f70, 0x7a4a3a, [0x7a4a3a, 0xd9c69a, 0x6a7f5a]],
  'Mediation practice': ['porch', 0xe3cdb0, 0x8a4f3a, [0xb5573a, 0xe9dcc0, 0x56788a]],
  'Mentoring': ['office', 0x9fb7bd, 0x35566a, 'water', '#35566a', '#dfe9e6'],
  'Motivational interviewing': ['kitchen', 0xcdd3b0, 0x5f7350, [0xe0b04a, 0x5f7350, 0xf2ead8]],
  'Needs and requests': ['office', 0xd8c7a4, 0x6a5a86, 'tree', '#6a5a86', '#efe2c4'],
  'Peer support dialogue': ['arbour', 0xe9dcc4, 0x7f9a86],
  'Positive gossip': ['porch', 0xdfe3d0, 0x6a7f4c, [0xd98a72, 0xf0e6d0, 0x8aa0b4]],
  'Reflective supervision': ['study', 0x7d9088, 0x33504c, 'birds', '#33504c', '#e9dcb8'],
  'Hypnotherapy consultation': ['study', 0xb7a9bd, 0x54466a, 'water', '#54466a', '#e6dcec'],
  'Teach-back': ['study', 0xd9b98a, 0x7a4a36, 'tree', '#7a4a36', '#f2dfb6'],
  'A name for today': ['arbour', 0xf0e2c8, 0xb5705a],
  'Accept rest': ['arbour', 0xe6ddc8, 0x6f8aa0],
  'Set a boundary': ['porch', 0xe9c8b0, 0x5a4a6a, [0x8f7fb0, 0xf0e6d0, 0xd9a24c]],
  'Care for water': ['bank', 0, 0],
  'River kinship': ['bank', 0, 1],
  'Compassionate parts work': ['study', 0xa9bcc0, 0x3f5a72, 'lamps', '#3f5a72', '#f3dfae'],
  'Systemic constellations': ['hall', 0xcfd6dc, 0x4a5a78, 'birds', '#4a5a78', '#ece6d4'],
  'Micro-constellation': ['hall', 0xdccfc0, 0x6a4a52, 'water', '#6a4a52', '#f0dcc8'],
}

/** Calm water, `w` by `d`, and the reeds that stand in it. */
export function stream(w, d) {
  const it = still(1, { deep: 0x2c5a5c, low: 0x86a8a0, high: 0xcfe0dc })
  it.mesh.scale.set(w / 2, 1, d / 2)
  const box = it.mesh.geometry
  it.mesh.geometry = new T.PlaneGeometry(2, 2, 1, 1).rotateX(-PI / 2), box.dispose()
  return it
}
export function reeds(x0, x1, z0, z1, many, seed = 3) {
  const r = random(seed)
  return planting('grass', 'day', Array.from({ length: many }, () => [x0 + (x1 - x0) * r(), 0, z0 + (z1 - z0) * r(), 3 + 2.2 * r(), r() * 7, new T.Color().setHSL(0.19 + r() * 0.06, 0.36, 0.3 + r() * 0.14), 1.6 + r() * 0.8]))
}

/** The place for `title`, standing on the ground at `origin`, or null where a practice has a shore or a market of its own. */
export function setting(title, origin) {
  const row = PLACES[title], flows = []
  if (!row) return null
  const [kind, tint, low, what, dark, light] = row, g = new T.Group(), mine = []
  g.name = 'setting'
  g.position.copy(origin)
  const own = (m) => (mine.push(m), m)
  const put = (geo, m, x, y, z, turn = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z), (o.rotation.y = turn), (o.castShadow = o.receiveShadow = true), g.add(o); return o }
  const box = (m, x, y, z, w, h, d, turn) => put(new T.BoxGeometry(w, h, d), m, x, y, z, turn)
  const furnish = (type, x, z, turn = 0, y = 0) => { const it = fixture(type, { place: 'Landing', life: title, seed: title })?.group; if (it) it.position.set(x, y, z), (it.rotation.y = turn), g.add(it); return it }
  const hang = (it, x, y, z, turn = 0) => (it.position.set(x, y, z), (it.rotation.y = turn), g.add(it), it)
  // Cloths, jars and weavings are made for this one place, so they leave with it.
  const fresh = (it) => (it.traverse((o) => o.material && own(o.material)), it)
  const wood = own(oak(0xe6cdb2, 0.5, 2.4)), rail = own(oak(0xbfa084, 0.5, 2)), pale = own(lime(0xfaf3e4, 1, 1))
  const painted = (c, more) => own(surface('oak', { plain: true, u: 1, v: 1, tint: c, rough: 0.72, normal: 0.5, ...more }))
  const lit = (x, y, z, power = 9, colour = 0xffd2a0) => { const l = new T.PointLight(colour, power, 7, 1.6); l.position.set(x, y, z), g.add(l) }

  // A wall with one window in it, `at` its middle: plaster above, panelling or paint below, a sill, glazing bars and daylight behind.
  const windowed = (wall, lower, at, wide = 1.15, from = 1.05, to = 2.15, sky = 0xffe9c8) => {
    const a = at - wide / 2, b = at + wide / 2, deep = 0.16, z = BACK - deep / 2
    for (const [x0, x1, y0, y1] of [[-W, a, 0.92, HIGH], [b, W, 0.92, HIGH], [a, b, to, HIGH], [a, b, 0.92, from]]) x1 > x0 && y1 > y0 && box(wall, (x0 + x1) / 2, (y0 + y1) / 2, z, x1 - x0, y1 - y0, deep)
    box(lower, 0, 0.46, z, W * 2, 0.92, deep + 0.02), box(rail, 0, 0.93, BACK + 0.012, W * 2, 0.05, 0.05), box(pale, 0, 0.05, BACK + 0.012, W * 2, 0.1, 0.03)
    const pane = put(new T.PlaneGeometry(wide, to - from), own(new T.MeshBasicMaterial({ color: sky })), at, (from + to) / 2, BACK - deep + 0.01)
    pane.castShadow = false
    for (const x of [a, b]) box(pale, x, (from + to) / 2, BACK - 0.02, 0.07, to - from + 0.1, 0.12)
    for (const y of [from, to]) box(pale, at, y, BACK - 0.02, wide + 0.14, 0.07, 0.14)
    box(pale, at, (from + to) / 2, BACK - 0.06, 0.03, to - from, 0.03), box(pale, at, from + (to - from) * 0.62, BACK - 0.06, wide, 0.03, 0.03)
    box(wood, at, from - 0.05, BACK + 0.06, wide + 0.26, 0.04, 0.22)
  }
  const sides = (wall, lower, deep = 2.0, left = true, right = true) => { for (const s of [left && -1, right && 1]) s && (box(wall, s * (W + 0.08), 0.92 + (HIGH - 0.92) / 2, BACK + deep / 2 - 0.16, 0.16, HIGH - 0.92, deep), box(lower, s * (W + 0.08), 0.46, BACK + deep / 2 - 0.16, 0.18, 0.92, deep), box(rail, s * W, 0.93, BACK + deep / 2 - 0.16, 0.05, 0.05, deep)) }
  const floor = (m, w = W * 2 + 0.3, d = 4.7) => { box(m, 0, 0.012, BACK + d / 2 - 0.16, w, 0.045, d); box(rail, 0, 0.008, BACK + d - 0.14, w + 0.06, 0.06, 0.08) }
  const beams = (n = 5) => { for (let i = 0; i < n; i++) box(wood, -W + (i * W * 2) / (n - 1), HIGH + 0.02, BACK + 1.1, 0.11, 0.15, 2.5) }
  const boards = (m, seam) => { for (let i = 0; i < 22; i++) { const w = (W * 2) / 22; box(m[i % m.length], -W + (i + 0.5) * w, HIGH / 2, BACK - 0.06 + 0.006 * ((i * 7) % 3), w - 0.008, HIGH, 0.05) } box(seam, 0, HIGH / 2, BACK - 0.11, W * 2, HIGH, 0.03) }

  const planked = (c) => own(surface('plank', { u: 2, v: 3.4, tint: c, rough: 0.95 }))
  const flanks = (m, deep) => { for (const s of [-1, 1]) for (let i = 0; i < 7; i++) box(m[i % m.length], s * (W + 0.05), HIGH / 2, BACK - 0.1 + ((i + 0.5) * deep) / 7, 0.05 + 0.006 * (i % 2), HIGH, deep / 7 - 0.008) }

  const wall = tint && own(lime(tint, 2, 1)), lower = low > 1 && painted(low)
  if (kind === 'kitchen') {
    windowed(wall, lower, 0.05), sides(wall, lower), beams()
    floor(own(surface('tile', { u: 4, v: 3, tint: 0xf0dcc0, rough: 0.85 })))
    furnish('stove', -2.25, BACK + 0.36), furnish('counter', -1.45, BACK + 0.32), furnish('sink', 0.05, BACK + 0.32), furnish('counter', 1.45, BACK + 0.32)
    furnish('crockery', 1.75, BACK + 0.02)
    hang(fresh(pegs(what, { long: 1.0, wood: 0x6f4a32 })), W - 0.02, 1.9, -0.75, -PI / 2), hang(fresh(jars([0xc9824a, 0xe8d6b0, 0x7f9a86, 0xb5573a, 0xefe3c8])), -1.75, 1.85, BACK + 0.01)
    lit(0, 2.3, 0.4)
  }
  if (kind === 'shed') {
    const plank = [0xffffff, 0xe6dccb, 0xd2c4ae].map((c) => own(oak(new T.Color(tint).lerp(new T.Color(0xffffff), 0.5).multiply(new T.Color(c)).getHex(), 0.25, 1.4)))
    boards(plank, rail), flanks(plank, 1.7), beams(4), floor(planked(0xb99a7c))
    // A bench along the back with a vice-like block, tools on a painted board, and a shelf of tins.
    box(wood, 0.35, 0.86, BACK + 0.33, 3.1, 0.07, 0.6)
    for (const x of [-1.1, 0.35, 1.8]) for (const z of [0.1, 0.55]) box(rail, x, 0.42, BACK + z, 0.09, 0.84, 0.09)
    box(wood, 0.35, 0.25, BACK + 0.33, 2.9, 0.04, 0.5)
    const board = own(new T.MeshStandardMaterial({ color: low, roughness: 0.9 })), steel = own(new T.MeshStandardMaterial({ color: 0xb9bec2, roughness: 0.35, metalness: 0.8 })), grip = own(oak(0xc08a4c, 0.5, 1))
    box(board, 0.35, 1.72, BACK + 0.0, 2.1, 0.95, 0.03)
    for (let i = 0; i < 9; i++) {
      const x = -0.5 + i * 0.21, long = 0.2 + 0.07 * ((i * 5) % 4)
      box(grip, x, 1.98 - 0.06, BACK + 0.04, 0.034, 0.15, 0.03)
      if (i % 3 === 0) box(steel, x, 1.84 - long / 2, BACK + 0.04, 0.07, long, 0.008)
      else if (i % 3 === 1) put(new T.CylinderGeometry(0.008, 0.006, long, 10), steel, x, 1.84 - long / 2, BACK + 0.04)
      else box(steel, x, 1.84 - 0.02, BACK + 0.05, 0.13, 0.05, 0.05)
    }
    hang(fresh(jars([0x8a9a5a, 0xb5573a, 0x56788a, 0xd9b45a, 0xa9a08c], { long: 1.0 })), -2.0, 1.75, BACK + 0.0)
    hang(fresh(pegs(what, { long: 0.95, wood: 0x5f4430 })), W - 0.1, 1.85, -0.9, -PI / 2), furnish('boxes', -2.15, BACK + 0.45)
    const l = hang(lantern(1.3), 1.55, 0.9, BACK + 0.3); l.burn?.(1), lit(1.2, 1.9, -0.4, 10), lit(-1.4, 2.2, 0.8, 5)
  }
  if (kind === 'study') {
    windowed(wall, lower, 0, 1.0, 1.15, 2.2, 0xe6ecf0), sides(wall, lower), beams(4), floor(own(surface('plank', { u: 2.2, v: 1.8, tint: 0xc9a27c, rough: 0.8 })))
    furnish('shelf', -1.75, BACK + 0.22), furnish('shelf', 1.75, BACK + 0.22), furnish('rug', 0, 0.35)
    furnish('desk', 0, BACK + 0.42), furnish('lamp', 2.35, -0.55)
    hang(fresh(hanging(what, dark, light, 1.0, 1.5)), W - 0.02, 1.7, -0.7, -PI / 2), lit(1.9, 1.9, -0.2), lit(-1, 2.3, 0.9, 5)
  }
  if (kind === 'office') {
    // The landing's own office: where boats are written down and the telephone rings.
    windowed(wall, lower, -0.95, 1.5, 1.05, 2.1, 0xcfe4ec), sides(wall, lower), beams(5), floor(planked(0xb8ab9c))
    furnish('noticeboard', 0.85, BACK + 0.02, 0, 0), furnish('wallclock', 2.1, BACK + 0.02), furnish('counter', -0.95, BACK + 0.32), furnish('shelf', 2.2, BACK + 0.22), furnish('boxes', 1.1, BACK + 0.4)
    hang(fresh(hanging(what, dark, light, 0.9, 1.4)), -W + 0.02, 1.75, -0.7, PI / 2)
    const rope = own(new T.MeshStandardMaterial({ color: 0xcdb184, roughness: 1 }))
    for (let i = 0; i < 4; i++) put(new T.TorusGeometry(0.15 + 0.012 * i, 0.016, 8, 30), rope, W - 0.08 - 0.018 * i, 1.65, -0.5, PI / 2)
    lit(0.3, 2.3, 0.3)
  }
  if (kind === 'hall') {
    windowed(wall, lower, -1.45, 0.85, 1.05, 2.35, 0xffe2b8), sides(wall, lower), beams(6), floor(own(surface('plank', { u: 2.4, v: 2, tint: 0xd8b48c, rough: 0.8 })))
    hang(fresh(hanging(what, dark, light, 1.5, 1.75)), 0.65, 1.78, BACK + 0.01), furnish('bench', 2.3, -0.75, -PI / 2), furnish('plinth', -2.3, BACK + 0.4)
    for (const x of [-1.2, 1.2]) { const l = hang(lantern(1.5), x, HIGH - 0.85, -0.5); l.burn?.(1), put(new T.CylinderGeometry(0.004, 0.004, 0.5, 6), rail, x, HIGH - 0.3, -0.5) }
    lit(-1.2, 2.1, -0.3, 7), lit(1.2, 2.1, -0.3, 7)
  }
  if (kind === 'porch') {
    // The front of a house: its door, a window with a box of flowers, posts and a roof edge over the steps.
    windowed(wall, own(stone(0xcdbfa6, 3, 1)), 1.25, 1.2), floor(planked(0xcbb79c))
    const door = painted(low), brass = own(new T.MeshStandardMaterial({ color: 0xc9a050, roughness: 0.3, metalness: 0.8 }))
    box(pale, -1.15, 1.08, BACK + 0.01, 1.12, 2.2, 0.08), box(door, -1.15, 1.04, BACK + 0.04, 0.94, 2.06, 0.07)
    for (const y of [0.55, 1.42]) for (const x of [-1.37, -0.93]) box(door, x, y, BACK + 0.085, 0.32, y < 1 ? 0.62 : 0.8, 0.02)
    put(new T.SphereGeometry(0.034, 20, 14), brass, -0.78, 1.0, BACK + 0.12), box(own(stone(0xbfae94, 1, 1)), -1.15, 0.06, BACK + 0.3, 1.2, 0.09, 0.45)
    for (const x of [-W + 0.1, W - 0.1]) box(wood, x, HIGH / 2, 0.35, 0.13, HIGH, 0.13), box(rail, x, HIGH - 0.1, 0.35, 0.2, 0.09, 0.2)
    box(wood, 0, HIGH, 0.35, W * 2 + 0.3, 0.16, 0.14), beams(7)
    hang(fresh(pegs(what, { long: 1.0, wood: 0x6f4a32 })), -2.2, 1.85, BACK + 0.0)
    for (const x of [-2.25, 2.3]) { const p = outdoor('pots', { sky: 'day', size: [10, 9, 4], life: title, place: 'porch', at: [x, 0] }); p && hang(p.group, x, 0.03, BACK + 0.55) }
    const l = hang(lantern(1.4), -0.3, 1.95, BACK + 0.12); l.burn?.(1), lit(-0.3, 2.0, -0.9, 7), lit(1, 2.2, 1, 4, 0xffe6c8)
  }
  if (kind === 'arbour' || kind === 'bank') {
    const turf = land('turf', 8, 6.5, { sky: 'day', open: true, front: -6 })
    turf.position.set(0, 0.02, 0.1), g.add(turf)
    for (const [x, z] of kind === 'arbour' ? [[-3.3, -2.6], [3.4, -2.9], [-1.2, -4.6], [1.5, -4.8]] : [[-3.5, -2.4], [3.3, -3.1], [-1.4, -4.7], [1.1, -4.5]]) { const t = outdoor('tree', { sky: 'day', size: [10, 9, 4], life: title, place: kind, at: [x, z] }); hang(t.group, x, 0, z) }
    const hedge = outdoor('hedge', { sky: 'day', size: [8, 9, 4], life: title, place: kind })
    hang(hedge.group, 0, 0, -3.1), hang(outdoor('hedge', { sky: 'day', size: [9, 9, 4], life: title, place: kind + ' behind' }).group, 0, 0.95, -3.6)
    lit(-1.4, 2.6, 1.2, 9, 0xffe2b8), lit(1.6, 2.6, -0.6, 7, 0xffe2b8)
    if (kind === 'bank') {
      // The stream itself, between stones, with reeds on its far side.
      const bed = stream(1.25, 6.4)
      bed.mesh.position.set(2.15, 0.06, 0), g.add(bed.mesh), flows.push(bed)
      const grey = own(stone(0xc9bda6, 1, 1)), r = random(41)
      for (let i = 0; i < 46; i++) { const s = i % 2 ? 1 : -1, k = 0.07 + 0.11 * r(), o = put(new T.IcosahedronGeometry(k, 2), grey, 2.15 + s * (0.6 + 0.1 * r()), 0.03, -3 + i * 0.13, r() * 6); o.scale.y = 0.55 }
      g.add(reeds(2.75, 3.5, -2.9, 0.9, 120, 7), reeds(1.5, 1.62, -2.6, -1.1, 14, 9))
    }
    if (kind === 'arbour') {
      for (const x of [-1.5, 1.5]) for (const z of [-1.5, -0.55]) box(painted(low), x, 1.25, z, 0.1, 2.5, 0.1)
      for (const z of [-1.5, -0.55]) box(wood, 0, 2.5, z, 3.5, 0.1, 0.1)
      for (let i = 0; i < 8; i++) box(wood, -1.55 + i * 0.443, 2.58, -1.02, 0.06, 0.07, 1.5)
      for (const x of [-2.2, 2.2]) { const p = outdoor('pots', { sky: 'day', size: [10, 9, 4], life: title, place: 'arbour', at: [x, 0] }); p && hang(p.group, x, 0, -1.2) }
    }
  }
  return {
    group: g,
    tick: (t) => flows.forEach((f) => (f.time.value = t)),
    dispose() { g.traverse((o) => o.geometry?.dispose()), mine.forEach((m) => (Object.values(m).forEach((v) => v?.isTexture && v.dispose()), m.dispose())) },
  }
}
