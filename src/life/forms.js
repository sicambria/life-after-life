import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { surface } from '../shared/store.js'
import { outdoor } from './outdoors.js'
import { still } from './shore.js'

// [INVENTED] The shape of each place after the crossing (after.js), so that none could be taken for another. `form` in a scene
// names one of these; buildSet (sets.js) then leaves out its own floor, walls and gate. Forms follow what the sacred
// architecture report retains (threshold, ring, single path, colonnade, steps to water): shape and light, never a rite.
// Each yields between pieces and returns { inside(x, z), floor, update(t, eye), answer(k) }, all optional:
//   inside  where one may stand; answer  what the place does when something was done here, k from 0 to 1.
const UP = new T.Vector3(0, 1, 0)
const { PI, sin, cos, hypot, abs, min, max, atan2 } = Math
export const smooth = T.MathUtils.smoothstep
export const once = (make) => { let it; return () => (it ??= make()) }
export const random = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

export const lime = (tint = 0xf4ecdf, u = 2, v = 2) => surface('plaster', { u, v, tint, rough: 1.05, normal: 0.7 })
export const stone = (tint = 0xd8cbb4, u = 3, v = 3) => surface('rock', { u, v, tint, rough: 1, normal: 0.3 })
export const oak = (tint = 0xb58a5c, u = 3, v = 0.4) => surface('oak', { u, v, tint, rough: 0.78, normal: 0.8 })
export const cloth = (tint = 0xfaf3e6) => surface('linen', { plain: true, u: 2, v: 4, tint, side: T.DoubleSide, emissive: new T.Color(tint), emissiveIntensity: 0.12 })

/** A yellow leaf, a little curled, with its stalk. */
export function leaf() {
  const g = new T.Group(), s = new T.Shape()
  s.moveTo(0, -0.05), s.bezierCurveTo(0.045, -0.035, 0.05, 0.02, 0, 0.075), s.bezierCurveTo(-0.05, 0.02, -0.045, -0.035, 0, -0.05)
  const geo = new T.ShapeGeometry(s, 16), p = geo.attributes.position
  for (let i = 0; i < p.count; i++) p.setZ(i, 9 * p.getX(i) ** 2 + 2.2 * p.getY(i) ** 2)
  geo.rotateX(-PI / 2), geo.computeVertexNormals()
  const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color: 0xe0b443, roughness: 0.75, side: T.DoubleSide })), stalk = new T.Mesh(new T.CylinderGeometry(0.0018, 0.0024, 0.05, 6).rotateX(PI / 2 - 0.15), new T.MeshStandardMaterial({ color: 0x8a6a2c, roughness: 0.8 }))
  stalk.position.set(0, 0.008, 0.073), (m.castShadow = true), g.add(m, stalk), (g.position.y = 0.004)
  const out = new T.Group()
  return out.add(g), out
}
/** Far off, on the other shore, the window of the room one looked into: lit now, with somebody going about in it. */
export function farWindow(x, y, z, size) {
  const g = new T.Group(), glow = shine(0xffb45c, 3.4, 0.8)
  for (const [a, b] of [[-0.3, 0.35], [0.3, 0.35], [-0.3, -0.35], [0.3, -0.35]]) { const m = new T.Mesh(new T.PlaneGeometry(0.55, 0.64), glowing(2.1, 1.4, 0.7)); m.position.set(a, b, 0), g.add(m) }
  const wall = new T.Mesh(new T.PlaneGeometry(2.5, 2.3), new T.MeshBasicMaterial({ color: 0x8a7468, fog: false })), roof = new T.Mesh(new T.ShapeGeometry(new T.Shape([[-1.5, 0], [1.5, 0], [0, 1.05]].map((p) => new T.Vector2(...p)))), new T.MeshBasicMaterial({ color: 0x6b4a42, fog: false }))
  wall.position.set(0, -0.15, -0.05), roof.position.set(0, 1.0, -0.04), (glow.material.blending = T.NormalBlending), (glow.position.z = -0.02)
  g.add(wall, roof, glow), g.position.set(x, y, z), g.scale.setScalar(size)
  return g
}
/** Cut stone in courses. `u` and `v` are how many times 2.4 metres of it go round and up. */
export const ashlar = (tint = 0xf3e4c8, u = 1, v = 1, more) => surface('ashlar', { u, v, tint, rough: 1.05, normal: 1.1, ...more })
/** Lays a surface over a box or a slab by its own metres, so that courses keep their height on every side. */
export function laid(geo, metres = 2.4, shift = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, uv = new Float32Array(p.count * 2), n = (g.computeVertexNormals(), g.attributes.normal)
  for (let i = 0; i < p.count; i++) { const x = abs(n.getX(i)), y = abs(n.getY(i)), z = abs(n.getZ(i)); uv[i * 2] = (x > z && x > y ? p.getZ(i) : p.getX(i)) / metres + shift, uv[i * 2 + 1] = (y > x && y > z ? p.getZ(i) : p.getY(i)) / metres + shift * 1.7 }
  return g.setAttribute('uv', new T.BufferAttribute(uv, 2)), g
}
/** Stones laid in rings, each cut to its place: a little lighter or darker than its neighbour, with its edges worn round. */
export function paving(rings, { seed = 3, joint = 0.012, tall = 0.05, worn = 0.014 } = {}) {
  const r = random(seed), all = []
  for (const [a, b, n, turn = 0] of rings) for (let i = 0; i < n; i++) {
    const from = ((i + turn) / n) * 2 * PI + joint / 2 / b, to = ((i + 1 + turn) / n) * 2 * PI - joint / 2 / b, steps = max(2, Math.ceil(((to - from) * b) / (0.08 + 0.09 * b ** 0.75))), light = 0.86 + 0.16 * r(), warm = 0.03 * (r() - 0.5), sunk = -0.004 * r(), at = r()
    // Across: down the inner side, over the rounded edge, flat, over the outer edge and down again.
    const across = [[a + joint / 2, -tall], [a + joint / 2, -worn], [a + joint / 2 + worn * 0.35, -worn * 0.3], [a + joint / 2 + worn, 0], [b - joint / 2 - worn, 0], [b - joint / 2 - worn * 0.35, -worn * 0.3], [b - joint / 2, -worn], [b - joint / 2, -tall]]
    const along = [[from, -worn], [from + (worn * 0.35) / b, -worn * 0.3], [from + worn / b, 0], ...[...Array(steps - 1)].map((_, k) => [from + ((k + 1) / steps) * (to - from), 0]), [to - worn / b, 0], [to - (worn * 0.35) / b, -worn * 0.3], [to, -worn]]
    const pos = [], col = [], uv = [], id = []
    for (const [t, dy] of along) for (const [q, y] of across) { const h = min(y, dy) + sunk, x = q * sin(t), z = q * cos(t); pos.push(x, h, z), col.push(light + warm, light, light - warm), uv.push((x + at * 7 + (q < (a + b) / 2 ? y : -y) * sin(t) + dy * cos(t)) / 1.1, (z + at * 5 + (q < (a + b) / 2 ? y : -y) * cos(t) - dy * sin(t)) / 1.1) }
    const m = across.length
    for (let j = 0; j < along.length - 1; j++) for (let k = 0; k < m - 1; k++) { const o = j * m + k; id.push(o, o + 1, o + m, o + 1, o + m + 1, o + m) }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)), g.setAttribute('color', new T.Float32BufferAttribute(col, 3)), g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)), g.setIndex(id), g.computeVertexNormals(), all.push(g)
  }
  return mergeGeometries(all)
}
/** A round terrace of cut slabs, `R` metres from its middle, with the bed seen in the joints. `edge(x, z)` may draw its rim in. */
export function terrace(add, R, [x, y, z], { tint = 0xe6d8bd, seed = 5, wide = 0.92, edge, bed = edge ? 0 : R - 0.08 } = {}) {
  const n = Math.round(R / wide), rings = [...Array(n)].map((_, i) => { const a = max(0.03, (i * R) / n), b = ((i + 1) * R) / n; return [a, b, max(5, Math.round((PI * (a + b)) / 1.15)), (i * 0.37) % 1] })
  const geo = paving(rings, { seed, joint: 0.02, worn: 0.016 }), p = geo.attributes.position
  if (edge) for (let i = 0; i < p.count; i++) { const [a, b] = edge(p.getX(i), p.getZ(i)); p.setX(i, a), p.setZ(i, b) }
  if (bed) add(new T.CircleGeometry(bed, 80).rotateX(-PI / 2), stone(0x9c8c6e, 7, 7), x, y - 0.028, z)
  const laid = add(geo, Object.assign(stone(tint, 1, 1), { vertexColors: true }), x, y, z)
  laid.castShadow = false // it lies on the ground
  return laid
}
/** Many small still pieces become one for each material, so that a shelf costs no more to draw than a wall. */
export function joined(g) {
  g.updateMatrixWorld(true)
  const by = new Map(), out = new T.Group()
  g.traverse((m) => m.isMesh && by.set(m.material, [...(by.get(m.material) ?? []), m.geometry.clone().applyMatrix4(m.matrixWorld)]))
  for (const [mat, all] of by) { const m = new T.Mesh(mergeGeometries(all.map((x) => (x.index ? x.toNonIndexed() : x))), mat); (m.castShadow = m.receiveShadow = true), out.add(m) }
  return out
}
const plainly = (color, rough = 0.95) => new T.MeshStandardMaterial({ color, roughness: rough, side: T.DoubleSide })
/** A rail with pegs, and what people have hung on it: cloths by colour, each falling in its own folds. Its back is at z = 0. */
export function pegs(tints, { long = 1.1, fall = 0.62, wood = 0x8a6444, small = 1 } = {}) {
  const g = new T.Group(), put = (geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z), (m.castShadow = m.receiveShadow = true), g.add(m); return m }, oak = plainly(wood, 0.7)
  put(new T.BoxGeometry(long, 0.09, 0.025), oak, 0, 0, 0.013)
  const n = tints.length + 1, peg = new T.CylinderGeometry(0.011, 0.014, 0.09, 12).rotateX(PI / 2 - 0.25)
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1) - 0.5) * (long - 0.2)
    put(peg, oak, x, 0.005, 0.06)
    if (i === (n >> 1)) continue // one is free
    const wide = (0.2 + 0.03 * (i % 2)) * small, low = fall * (0.86 + 0.16 * ((i * 7) % 3) / 2), geo = new T.PlaneGeometry(1, low, 22, 14).translate(0, -low / 2, 0), p = geo.attributes.position
    for (let k = 0; k < p.count; k++) { const u = p.getX(k), v = max(0, -p.getY(k) / low), open = 0.1 + 0.9 * Math.min(1, v * 2.2) ** 0.6; p.setX(k, u * wide * open), p.setZ(k, 0.03 + (0.02 + 0.018 * sin(u * 17 + i * 2)) * open + 0.035 * (1 - v) * Math.exp(-((u * 5) ** 2))) }
    geo.computeVertexNormals(), put(geo, plainly(tints[i > (n >> 1) ? i - 1 : i]), x, 0.0, 0.02)
  }
  return joined(g)
}
/** A narrow shelf with jars on it, a bowl, and a bunch of something drying underneath. */
export function jars(tints, { long = 1.1, wood = 0x8a6444, herb = 0x8d84b8 } = {}) {
  const g = new T.Group(), put = (geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z), (m.castShadow = m.receiveShadow = true), g.add(m); return m }, oak = plainly(wood, 0.7)
  put(new T.BoxGeometry(long, 0.035, 0.22), oak, 0, 0, 0.11)
  for (const s of [-1, 1]) put(new T.BoxGeometry(0.03, 0.14, 0.16), oak, s * (long / 2 - 0.12), -0.08, 0.08)
  tints.forEach((tint, i) => {
    const k = 0.8 + 0.35 * ((i * 5) % 4) / 3, pts = i % 3 === 2 ? [[0, 0], [0.045, 0], [0.1, 0.055], [0.108, 0.062], [0.096, 0.062], [0.04, 0.012], [0, 0.01]] : [[0, 0], [0.055, 0], [0.072, 0.05], [0.07, 0.11], [0.038, 0.15], [0.036, 0.175], [0.046, 0.185], [0.03, 0.185], [0.028, 0.15], [0, 0.14]]
    put(new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x * k, y * k)), 36), plainly(tint, 0.42), ((i + 0.5) / tints.length - 0.5) * (long - 0.16), 0.018, 0.11)
  })
  const r = random(5), stalk = new T.CylinderGeometry(0.0025, 0.002, 0.24, 5), head = new T.SphereGeometry(0.011, 7, 5).scale(1, 2.4, 1), green = plainly(0x6f7f4c), bloom = plainly(herb)
  for (let i = 0; i < 26; i++) { const a = (r() - 0.5) * 0.7, b = (r() - 0.5) * 0.4, x = long * 0.22; const s = put(stalk, green, x + 0.12 * sin(a), -0.15, 0.11 + 0.12 * sin(b)); s.rotation.set(-b, 0, a), (put(head, bloom, x + 0.25 * sin(a), -0.28 - 0.03 * r(), 0.11 + 0.25 * sin(b)).rotation.z = a) }
  return joined(g)
}
/** A woven hanging on its rod, so that a wall has something to say to whoever turns round. `what` is its motif. */
export function hanging(what, ground, thread, w = 1.3, h = 1.7, flat = false) {
  const c = document.createElement('canvas'), g = ((c.width = 768), (c.height = 2 * Math.round((384 * h) / w)), c.getContext('2d')), H = c.height / 2, r = random(71)
  g.scale(2, 2)
  g.fillStyle = ground, g.fillRect(0, 0, 384, H)
  g.strokeStyle = g.fillStyle = thread, g.lineCap = 'round'
  for (const y of [26, 38, H - 26, H - 38]) g.fillRect(0, y, 384, 4)
  g.lineWidth = 6
  if (what === 'water') for (let y = 80; y < H - 60; y += 34) { g.beginPath(); for (let x = 24; x <= 360; x += 8) g.lineTo(x, y + 9 * sin(x / 24 + y)); g.stroke() }
  if (what === 'tree') {
    const limb = (x, y, a, l, n) => { const u = x + l * sin(a), v = y - l * cos(a); g.lineWidth = 2 + n * 2.4, g.beginPath(), g.moveTo(x, y), g.lineTo(u, v), g.stroke(); if (n) limb(u, v, a - 0.32 - 0.2 * r(), l * 0.76, n - 1), limb(u, v, a + 0.32 + 0.2 * r(), l * 0.76, n - 1); else g.beginPath(), g.ellipse(u, v, 7, 12, a, 0, 7), g.fill() }
    limb(192, H - 60, 0, H * 0.2, 5)
  }
  if (what === 'birds') for (let i = 0; i < 15; i++) { const x = 60 + (i % 3) * 132 + 40 * (r() - 0.5), y = 92 + Math.floor(i / 3) * ((H - 170) / 4.4), s = 20 + 14 * r(); g.beginPath(), g.moveTo(x - s, y - s * 0.4), g.quadraticCurveTo(x - s * 0.3, y - s * 0.5, x, y), g.quadraticCurveTo(x + s * 0.3, y - s * 0.5, x + s, y - s * 0.4), g.stroke() }
  if (what === 'lamps') for (let y = 88; y < H - 60; y += 74) for (let x = 64; x < 350; x += 86) { g.beginPath(), g.arc(x + ((y / 74) & 1 ? 0 : 20), y, 13, 0, 7), g.stroke(), g.beginPath(), g.arc(x + ((y / 74) & 1 ? 0 : 20), y, 4, 0, 7), g.fill() }
  // Hand-dyed: no two rows of the weft are quite the same shade.
  for (let y = 0; y < H; y += 1.5) (g.globalAlpha = 0.09 * r()), (g.fillStyle = r() < 0.5 ? '#000' : '#fff'), g.fillRect(0, y, 384, 1.5)
  g.globalAlpha = 0.05, g.fillStyle = '#000'
  for (let x = 0; x < 384; x += 2) g.fillRect(x, 0, 0.7, H)
  const map = Object.assign(new T.CanvasTexture(c), { colorSpace: T.SRGBColorSpace, anisotropy: 8 }), geo = new T.PlaneGeometry(w, h, 48, 24), p = geo.attributes.position
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), low = flat ? 0 : 0.5 - p.getY(i) / h; p.setZ(i, flat ? 0.006 + 0.0025 * sin(x * 5 + p.getY(i) * 3) : 0.03 + (0.006 + 0.014 * low) * sin(x * 9 + low * 1.3) + 0.006 * low * sin(x * 23 + 1)) }
  geo.computeVertexNormals()
  const all = new T.Group(), wool = new T.Mesh(geo, Object.assign(surface('linen', { plain: true, u: w * 2.6, v: h * 2.6, tint: 0xffffff, rough: 1, normal: 0.9 }), { map })), rod = new T.Mesh(new T.CylinderGeometry(0.016, 0.016, w + 0.16, 12).rotateZ(PI / 2), oak(0x6d4e33))
  rod.position.set(0, h / 2, 0.035), (wool.castShadow = wool.receiveShadow = rod.castShadow = true)
  // The warp ends in a fringe, knotted by hand.
  const ends = Math.round(w / 0.022), fringe = new T.InstancedMesh(new T.CylinderGeometry(0.0022, 0.0034, 0.075, 5).translate(0, -0.036, 0), plainly(ground), ends * (flat ? 2 : 1)), o = new T.Object3D()
  for (let i = 0; i < fringe.count; i++) { const top = i >= ends, x = ((i % ends) + 0.5) * (w / ends) - w / 2; o.position.set(x, top ? h / 2 : -h / 2, flat ? 0.006 : 0.03 + 0.02 * sin(x * 9 + 1.3)), o.rotation.set(0, 0, (top ? PI : 0) + (r() - 0.5) * 0.3), o.updateMatrix(), fringe.setMatrixAt(i, o.matrix) }
  return all.add(wool, fringe), flat || all.add(rod), all
}

/** A soft round of light, for lamps and for what they lay on the ground. */
const halo = once(() => {
  const c = document.createElement('canvas'), g = ((c.width = c.height = 128), c.getContext('2d')), r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [at, a] of [[0, 1], [0.12, 0.62], [0.32, 0.2], [0.62, 0.05], [1, 0]]) r.addColorStop(at, `rgba(255,255,255,${a})`)
  g.fillStyle = r
  g.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(c)
})
export const glowing = (r, g, b) => new T.MeshBasicMaterial({ color: new T.Color(r, g, b), fog: false })
export const shine = (color, size, opacity = 0.8) => {
  const s = new T.Sprite(new T.SpriteMaterial({ map: halo(), color, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false, fog: false }))
  s.scale.setScalar(size)
  return s
}
/** Light lying on a floor: no lamp of its own, so any number of them costs nothing. */
export const pool = (color, size, opacity = 0.5) => {
  const m = new T.Mesh(new T.PlaneGeometry(size, size).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: halo(), color, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false, fog: false }))
  m.renderOrder = 3
  return m
}

const brass = once(() => new T.MeshStandardMaterial({ color: 0xb58a45, metalness: 0.9, roughness: 0.38 }))
const glass = once(() => new T.MeshPhysicalMaterial({ color: 0xfff1d8, transparent: true, opacity: 0.24, roughness: 0.12, depthWrite: false }))
/** A hand lamp: foot, four thin posts, glass, a cap and a ring to carry it by. `burn(k)` turns the flame up. */
export function lantern(scale = 1) {
  const g = new T.Group(), put = (geo, y, m = brass()) => { const o = new T.Mesh(geo, m); o.position.y = y; o.castShadow = m === brass(); g.add(o); return o }
  put(new T.CylinderGeometry(0.068, 0.078, 0.022, 28), 0.011)
  put(new T.CylinderGeometry(0.05, 0.062, 0.018, 28), 0.031)
  for (let i = 0; i < 4; i++) { const p = put(new T.CylinderGeometry(0.0038, 0.0038, 0.15, 8), 0.112); p.position.x = 0.052 * cos((i * PI) / 2 + 0.4); p.position.z = 0.052 * sin((i * PI) / 2 + 0.4) }
  put(new T.CylinderGeometry(0.046, 0.046, 0.142, 28, 1, true), 0.112, glass())
  put(new T.ConeGeometry(0.066, 0.05, 28), 0.21)
  put(new T.SphereGeometry(0.012, 14, 10), 0.24)
  const ring = put(new T.TorusGeometry(0.03, 0.0032, 8, 28), 0.276)
  ring.rotation.y = 0.5
  const flame = put(new T.SphereGeometry(0.014, 14, 12).scale(1, 2.1, 1), 0.092, new T.MeshBasicMaterial({ color: new T.Color(3.4, 2.1, 0.9), fog: false })),
    glow = shine(0xffb765, 0.62, 0.75)
  glow.position.y = 0.105
  g.add(glow)
  g.scale.setScalar(scale)
  g.userData.burn = (k) => (flame.scale.setScalar(max(0.001, k)), (glow.material.opacity = 0.75 * k), (flame.visible = glow.visible = k > 0.01))
  return g
}

/** An arch cut into a wall `wide` by `high`, `deep` thick, standing on y = 0. holes: [centre, width, height to the crown]. */
export function arches(wide, high, deep, holes, mat) {
  const s = new T.Shape()
  s.moveTo(-wide / 2, 0)
  for (const [x, w, h] of holes) {
    const r = w / 2
    s.lineTo(x - r, 0)
    s.lineTo(x - r, h - r)
    s.absarc(x, h - r, r, PI, 0, true)
    s.lineTo(x + r, 0)
  }
  s.lineTo(wide / 2, 0)
  s.lineTo(wide / 2, high)
  s.lineTo(-wide / 2, high)
  s.closePath()
  const g = new T.ExtrudeGeometry(s, { depth: deep, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 28 })
  g.translate(0, 0, -deep / 2)
  const uv = g.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2.4, uv.getY(i) / 2.4)
  return new T.Mesh(g, mat)
}
export const shaft = (r, h) => new T.LatheGeometry([[0, 0], [r * 1.42, 0], [r * 1.42, 0.07], [r * 1.2, 0.12], [r * 1.06, 0.17], [r, 0.24], [r * 0.985, h * 0.4], [r * 0.86, h - 0.24], [r * 0.95, h - 0.2], [r * 1.24, h - 0.1], [r * 1.36, h - 0.08], [r * 1.36, h], [0, h]].map(([x, y]) => new T.Vector2(x, y)), 36)

/** Linen that hangs between two posts and moves with the air. */
export function veil(w, h, tint) {
  const g = new T.PlaneGeometry(w, h, 36, 14), p = g.attributes.position, rest = p.array.slice(), m = new T.Mesh(g, cloth(tint))
  m.castShadow = m.receiveShadow = true
  let n = 0
  m.userData.stir = (t, gentle) => {
    if (n++ % 2) return
    for (let i = 0; i < p.count; i++) {
      const x = rest[i * 3], low = 0.5 - rest[i * 3 + 1] / h, blow = gentle ? 0.25 : 1
      p.array[i * 3 + 2] = 0.032 * sin((x / w) * PI * 9) + low * low * blow * (0.2 + 0.16 * sin(t * 0.55 + x) + 0.05 * sin(t * 1.7 + x * 4))
    }
    p.needsUpdate = true
    if (n % 8 === 1) g.computeVertexNormals()
  }
  m.userData.stir(0, true)
  g.computeVertexNormals()
  return m
}

/** A plate, glazed white with one blue line, and what is on it. */
const plate = (r = 0.125) => new T.LatheGeometry([[0, 0.004], [r * 0.5, 0.004], [r * 0.52, 0], [r * 0.58, 0.001], [r * 0.7, 0.007], [r * 0.97, 0.019], [r, 0.021], [r * 0.985, 0.0225], [r * 0.68, 0.0105], [r * 0.5, 0.0075], [0, 0.007]].map(([a, b]) => new T.Vector2(a, b)), 72)
const glaze = once(() => new T.MeshPhysicalMaterial({ color: 0xf6f1e6, roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.2, side: T.DoubleSide }))
const table = (parts) => { const g = new T.Group(); for (const [geo, mat, x = 0, y = 0, z = 0, s, turn] of parts) { const m = new T.Mesh(geo, mat); m.position.set(x, y, z), s && m.scale.set(...s), turn && m.rotation.set(...turn), (m.castShadow = m.receiveShadow = true), g.add(m) } return g }
const line = () => [new T.TorusGeometry(0.117, 0.0012, 6, 72).rotateX(PI / 2), new T.MeshStandardMaterial({ color: 0x3d5f94, roughness: 0.4 }), 0, 0.0195, 0]
export const stack = () => table([0, 1, 2, 3].flatMap((i) => [[plate(), glaze(), 0.002 * (i % 2), i * 0.011, 0.002 * ((i + 1) % 2)], ...(i === 3 ? [[line()[0], line()[1], 0, 0.0195 + 0.033, 0]] : [])]))
/** Supper: beans in oil, half an egg, a tomato cut open, a heel of bread, something green. */
export function supper() {
  const r = random(77), wet = (color, rough = 0.35) => new T.MeshPhysicalMaterial({ color, roughness: rough, clearcoat: 0.5, clearcoatRoughness: 0.3 }), bean = new T.SphereGeometry(0.0085, 14, 10), parts = [[plate(), glaze()], line()]
  const pale = wet(0xe6d3a4), brown = wet(0xb98a56), leaf = new T.MeshStandardMaterial({ color: 0x4f7a35, roughness: 0.6, side: T.DoubleSide })
  for (let i = 0; i < 46; i++) { const a = r() * 7, q = 0.034 * Math.sqrt(r()), k = 1 - q / 0.05; parts.push([bean, i % 4 ? pale : brown, -0.03 + q * cos(a), 0.012 + k * 0.016 * r(), 0.022 + q * sin(a), [1.35, 0.85, 0.9], [r() - 0.5, r() * 6, r() - 0.5]]) }
  for (let i = 0; i < 16; i++) parts.push([new T.CircleGeometry(0.013, 7), leaf, 0.036 + (r() - 0.5) * 0.05, 0.014 + r() * 0.016, 0.044 + (r() - 0.5) * 0.034, [1, 1.7, 1], [-1.2 + r() * 0.9, r() * 6, r()]])
  for (const [x, z, t] of [[0.034, -0.03, 0.3], [0.062, -0.006, 1.6]]) parts.push([new T.SphereGeometry(0.021, 28, 16, 0, 7, PI / 2, PI / 2), wet(0xc2391f, 0.2), x, 0.031, z, [1, 0.95, 1], [0, t, 0]], [new T.CircleGeometry(0.0206, 28).rotateX(-PI / 2), wet(0xdc5a3a, 0.18), x, 0.0312, z])
  parts.push([new T.SphereGeometry(0.02, 28, 16, 0, 7, PI / 2, PI / 2), wet(0xfbf6ea, 0.3), -0.018, 0.03, -0.045, [1.3, 0.9, 1]], [new T.CircleGeometry(0.0198, 28).rotateX(-PI / 2), wet(0xfdf9ef, 0.3), -0.018, 0.0302, -0.045, [1.3, 1, 1]], [new T.SphereGeometry(0.0105, 20, 12), wet(0xf0a92e, 0.5), -0.018, 0.027, -0.045, [1, 0.5, 1]])
  const crust = surface('plaster', { plain: true, u: 0.5, v: 0.5, tint: 0xb9793c, rough: 0.95 })
  parts.push([new T.CylinderGeometry(0.036, 0.036, 0.018, 30, 1, false, 0, PI), crust, -0.078, 0.03, -0.018, [1, 1, 1.25], [0.5, 1.2, 0.2]], [new T.CylinderGeometry(0.0335, 0.0335, 0.0186, 30, 1, false, 0.04, PI - 0.08), surface('plaster', { plain: true, u: 0.3, v: 0.3, tint: 0xf0ddb4, rough: 1 }), -0.078, 0.03, -0.018, [1, 1, 1.25], [0.5, 1.2, 0.2]])
  return table(parts)
}

/** A wide stone bowl on a ledge, full to the brim. Hands held in it leave something behind, which the water takes. */
function bowl(group, add, block, [x, z, turn = 0], sky, stands) {
  const g = new T.Group(), pale = stone(0xe2d2b2, 1, 1), put = (geo, mat, a, b, c) => { const m = new T.Mesh(geo, mat); m.position.set(a, b, c), (m.castShadow = m.receiveShadow = true), g.add(m); return m }
  if (!stands) {
  put(new T.BoxGeometry(1.25, 0.07, 0.52), pale, 0.18, 0.765, 0)
  for (const a of [-0.3, 0.66]) put(new T.BoxGeometry(0.1, 0.73, 0.42), pale, a, 0.365, 0)
  put(new T.LatheGeometry([[0, 0.02], [0.11, 0.02], [0.13, 0], [0.16, 0.01], [0.24, 0.06], [0.285, 0.13], [0.29, 0.145], [0.278, 0.15], [0.265, 0.142], [0.22, 0.075], [0.14, 0.035], [0, 0.03]].map(([a, b]) => new T.Vector2(a, b)), 64), stone(0xf3eada, 1, 1), -0.08, 0.8, 0)
  }
  const water = still(0.262, stands ? { deep: 0x8f9788, low: 0xf6e6cc, high: 0xc9c6b4, clear: true } : { deep: 0x5b8f97, low: sky === 'dusk' ? 0xffc79c : 0xffe9c8, high: 0xbfdcec }), murk = { value: -1 }
  water.mesh.position.set(-0.08, 0.932, 0)
  // What comes off the hands: a dark thread that turns once, thins, and is gone.
  const veil = new T.Mesh(new T.CircleGeometry(0.255, 48).rotateX(-PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: murk }, vertexShader: 'varying vec2 q;void main(){q=position.xz/.255;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 q;uniform float k;void main(){float d=length(q),a=atan(q.y,q.x)+k*2.6+d*4.;float s=pow(.5+.5*sin(a*2.+sin(d*9.-k*3.)),3.)*smoothstep(1.,.5,d);float rings=.5+.5*sin(d*34.-k*16.);float on=smoothstep(0.,.18,k)*(1.-smoothstep(.45,1.,k));gl_FragColor=vec4(mix(vec3(.12,.1,.16),vec3(1.,.95,.85),smoothstep(.55,.95,k)),on*s*.85+(1.-smoothstep(0.,.5,k))*step(0.,k)*rings*.22*smoothstep(1.,.7,d));}' }))
  veil.position.set(-0.08, 0.936, 0)
  veil.renderOrder = 5
  water.mesh.renderOrder = 4 // over the water that a bowl from the household brings along
  g.add(water.mesh, veil)
  // Laid into a bowl that is there already.
  if (stands) for (const m of [water.mesh, veil]) m.scale.setScalar(0.745), m.position.set(-0.12, m === veil ? 0.919 : 0.9155, 0)
  g.position.set(x, 0, z)
  g.rotation.y = turn
  group.add(g)
  const c = abs(cos(turn)), s = abs(sin(turn)), hw = 0.6 * c + 0.26 * s, hd = 0.6 * s + 0.26 * c, mx = 0.18 * cos(turn), mz = -0.18 * sin(turn)
  if (!stands) block(x + mx - hw, z + mz - hd, x + mx + hw, z + mz + hd)
  // Afterwards the water is a little warm, and stays so.
  const warm = shine(0xffcf8e, 1.5, 0)
  warm.position.set(-0.08, 1.02, 0), g.add(warm)
  let from = null, washed = false
  return { at: () => water.mesh.getWorldPosition(new T.Vector3()), wash: () => (from = null, (washed = true), (murk.value = 0.0001)), update: (t, gentle) => { water.time.value = gentle ? 0 : t; warm.material.opacity += ((washed ? 0.55 : 0) - warm.material.opacity) * 0.012; if (murk.value > 0) { from ??= t; murk.value = (t - from) / 11; if (murk.value > 1) (murk.value = -1), (from = null) } } }
}

// A round floor cut straight on the side of the water.
const edged = (geo, z) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.max(z, p.getZ(i))); return geo }

export const forms = {
  /** The white house by the water: open to it on one side, linen moving between the posts. */
  *pavilion({ group, add, block, lamp, size: [w, d, h], sky, gentle, dry, eve }) {
    const wall = lime(eve ? 0xe8b287 : 0xfffaf0), veils = [], high = h + 0.17
    const floor = add(new T.PlaneGeometry(w + 0.6, d + 2.2), surface('plank', { u: w / 2.2, v: (d + 1.6) / 2.2, tint: eve ? 0x9a6a4a : 0xe9dcc6, rough: eve ? 0.5 : 0.72 }), 0, 0, -0.5)
    floor.rotation.x = -PI / 2
    yield 'floor'
    // Three walls; the way out is an arch.
    const back = arches(w + 0.6, high, 0.3, [[-2.9, 1.1, 1.7], [0, 1.1, 1.7], [2.9, 1.1, 1.7]].map(([x, a, b]) => [x, a, b]), wall)
    back.position.set(0, 0, d / 2 + 0.15)
    group.add(back)
    add(new T.BoxGeometry(w + 0.6, high, 0.06), lime(0xe6d6be), 0, high / 2, d / 2 + 0.42)
    const side = arches(d + 0.6, high, 0.3, [[-1.0, 1.15, 2.25]], wall)
    side.position.set(w / 2 + 0.15, 0, 0)
    side.rotation.y = PI / 2
    group.add(side)
    add(new T.BoxGeometry(0.3, high, d + 0.6), wall, -w / 2 - 0.15, high / 2, 0)
    for (const m of [back, side]) m.castShadow = m.receiveShadow = true
    for (const x of [-2.9, 0, 2.9]) add(new T.BoxGeometry(1.14, 0.88, 0.3), wall, x, 0.44, d / 2 + 0.17)
    yield 'walls'
    for (const [what, x, z, turn] of [[eve ? 'lamps' : 'birds', -w / 2 + 0.01, -0.7, PI / 2], ['water', w / 2 - 0.01, -0.45, -PI / 2]]) { const it = hanging(what, eve ? '#3f4a72' : '#e9dcc4', eve ? '#f0c98a' : '#7d97a0', 1.3, 1.75); it.position.set(x, 1.75, z), (it.rotation.y = turn), group.add(it) }
    // The walls between the niches and beside the beds belong to the people who look after them.
    const wallpiece = (it, x, y, z, turn) => (it.position.set(x, y, z), (it.rotation.y = turn), group.add(it))
    wallpiece(hanging('tree', eve ? '#7a3f3a' : '#dfe3cf', eve ? '#e8b878' : '#6f8a5c', 1.05, 1.5), -1.45, 1.95, d / 2 - 0.01, PI)
    wallpiece(pegs(eve ? [0x9a5a48, 0xd9b27a, 0x4a5a80] : [0xf6efe0, 0xa9c4c6, 0xe3c7a0]), 1.45, 1.95, d / 2 - 0.01, PI)
    wallpiece(jars(eve ? [0x3f5a78, 0xd8a860, 0xefe3cf, 0x9a4f3e] : [0x8fb3bd, 0xf1e6d2, 0xc98f6b, 0x6f8f86]), -w / 2 + 0.01, 1.6, 1.45, PI / 2)
    wallpiece(hanging(eve ? 'birds' : 'lamps', eve ? '#4a3a5c' : '#c9d8d4', eve ? '#f0c98a' : '#8a6a4c', 0.72, 1.35), w / 2 - 0.01, 1.8, 2.42, -PI / 2)
    // Where wall and floor meet there is a course of stone, and under the rafters a beam to rest on. A woven rug before the beds.
    const foot = stone(0xd9ccb2, 1, 1), plate = oak(0x9a7450, 3, 0.3)
    add(laid(new T.BoxGeometry(w, 0.15, 0.035), 1.3), foot, 0, 0.075, d / 2 - 0.016), add(laid(new T.BoxGeometry(0.035, 0.15, d), 1.3, 0.4), foot, -w / 2 + 0.016, 0.075, 0)
    for (const [a, b] of [[-d / 2, 0.38], [1.62, d / 2]]) add(laid(new T.BoxGeometry(0.035, 0.15, b - a), 1.3, a), foot, w / 2 - 0.016, 0.075, (a + b) / 2)
    add(new T.BoxGeometry(w, 0.13, 0.11), plate, 0, h - 0.08, d / 2 - 0.055), add(new T.BoxGeometry(0.11, 0.13, d), plate, -w / 2 + 0.055, h - 0.08, 0), add(new T.BoxGeometry(0.11, 0.13, d), plate, w / 2 - 0.055, h - 0.08, 0)
    { const rug = hanging('lamps', eve ? '#6a3d3a' : '#b9c7bd', eve ? '#e0b27c' : '#8c5f45', 1.35, 2.3, true); rug.rotation.set(-PI / 2, 0, PI / 2), rug.position.set(-0.6, 0.002, -0.95), rug.traverse((m) => (m.castShadow = false)), group.add(rug) }
    // A garden wall and its light behind the way out.
    add(new T.BoxGeometry(0.3, 0.62, 9), lime(0xf0e6d4, 4, 0.3), w / 2 + 3.4, 0.31, 1)
    const path = add(new T.PlaneGeometry(3.3, 9), stone(0xcdbf9f), w / 2 + 1.8, -0.004, 1)
    path.rotation.x = -PI / 2
    // Posts toward the water, a beam on them, rafters above.
    const n = 5, step = (w - 0.4) / (n - 1), post = shaft(0.13, h - 0.28), white = lime(0xfaf4ea, 1, 2)
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + 0.2 + i * step
      add(post, white, x, 0, -d / 2)
      block(x - 0.2, -d / 2 - 0.2, x + 0.2, -d / 2 + 0.2)
    }
    const wood = oak()
    add(new T.BoxGeometry(w + 0.5, 0.26, 0.24), wood, 0, h - 0.13, -d / 2)
    for (let i = 0; i < 9; i++) add(new T.BoxGeometry(0.11, 0.17, d + 1.9), wood, -w / 2 + 0.3 + (i * (w - 0.6)) / 8, h + 0.06, -0.5)
    add(new T.BoxGeometry(w + 1, 0.34, d + 2.3), surface('plank', { u: 3, v: 2, tint: 0xd9c4a4 }), 0, h + 0.29, -0.5)
    yield 'posts'
    for (let i = 0; i < n - 1; i++) for (const s of [-1, 1]) {
      if (!eve && i % 2 && s > 0) continue
      // By day they are tied back; for the night they are drawn, but for one that somebody left open.
      const shut = eve && i !== 2, v = veil(shut ? step / 2 + 0.02 : 0.62, h - 0.42, eve ? 0xf2c79a : 0xfff6e8)
      v.position.set(-w / 2 + 0.2 + (i + 0.5) * step + s * (shut ? step / 4 : step / 2 - 0.42), (h - 0.42) / 2 + 0.06, -d / 2)
      group.add(v)
      veils.push(v)
    }
    // Across the water a piece of garden, and a house in it. Toward evening its lights come on.
    const away = new T.Group(), lit = []
    away.position.set(-1.75, -0.35, -17), group.add(away)
    { const g = new T.Mesh(new T.SphereGeometry(1, 32, 12, 0, 2 * PI, 0, PI / 2), surface('plaster', { plain: true, u: 9, v: 4, tint: 0x6f8350, rough: 1, normal: 1.6 })); g.scale.set(8, 0.8, 3.2), (g.receiveShadow = true), away.add(g) }
    for (const [x, y, z, size] of [[0, 2.15, 0.4, 1.15], [3.1, 1.7, -0.6, 0.8]]) { const it = farWindow(x, y, z, size); away.add(it), it.traverse((m) => m.isMesh && !m.geometry.type.startsWith('Shape') && m.material.color.r > 1 ? lit.push([m.material.color, m.material.color.clone()]) : m.isSprite && lit.push([m.material, m.material.opacity])) }
    const shine2 = (k) => lit.forEach(([a, b]) => (typeof b === 'number' ? (a.opacity = b * k) : a.copy(b).multiplyScalar(0.12 + 0.88 * k)))
    shine2(eve ? 1 : 0)
    for (const [i, x, z, s] of [[0, -3.4, 0.2, 0.55], [1, 5.1, 0.3, 0.5], [2, 1.7, 1.2, 0.3], [3, -5.4, -0.6, 0.42]]) { const { group: t } = outdoor('tree', { sky, gentle, size: [12, 9, 3], kind: 'yard', life: 'house' + i, at: [i, 4] }); t.position.set(x, 0.35, z), t.scale.setScalar(s), (t.rotation.y = i * 1.9), away.add(t) }
    yield 'house across the water'
    // Two steps down to the landing.
    for (const [i, z] of [[0, -d / 2 - 1.75], [1, -d / 2 - 2.15]]) add(new T.BoxGeometry(w + 0.4 + i * 0.4, 0.2, 0.46), stone(), 0, -0.1 - i * 0.2, z)
    // A small lamp in each niche.
    const lamps = [-2.9, 0, 2.9].map((x) => { const l = lantern(1.25); l.position.set(x, 0.92, d / 2 + 0.12); group.add(l); add(laid(new T.BoxGeometry(1.3, 0.07, 0.56), 1.2, x), stone(0xe5d8c2, 1, 1), x, 0.885, d / 2 + 0.16); return l })
    const dim = { day: 0.35, dawn: 0.6, dusk: 1, night: 1 }[sky]
    for (const l of lamps) l.userData.burn(dim)
    const all = dim > 0.5 ? [lamp(0, 1.4, d / 2 - 0.5, { colour: 0xffb870, power: 9 * dim, range: 8, key: true })] : []
    // For the night a lamp hangs over every bed, and linen between one bed and the next.
    const hung = eve ? [[-3.0, 0.55, 2.05], [0.6, 0.55, 2.3], [3.1, 0.7, 2.15], [-1.2, -1.5, 2.45], [1.6, -1.9, 2.2]].map(([x, z, y], i) => {
      const l = lantern(1.5), cord = add(new T.CylinderGeometry(0.006, 0.006, h - y - 0.3, 6), oak(0x4a3426), x, (h + y + 0.3) / 2, z), on = pool(0xffa95a, 2.6, 0.55)
      l.position.set(x, y, z), l.userData.burn(1), on.position.set(x, 0.012, z), group.add(l, on)
      return (t) => { const a = gentle ? 0 : 0.02 * sin(t * 0.7 + i * 2); l.rotation.z = a, (cord.rotation.z = a) }
    }) : []
    if (eve) {
      { const v = veil(1.3, 1.7, 0xf0c9a0), x = -0.75; v.rotation.y = PI / 2, v.position.set(x, 1.5, 2.2), group.add(v), veils.push(v), add(new T.CylinderGeometry(0.014, 0.014, 1.45, 8).rotateX(PI / 2), oak(), x, 2.37, 2.2) }
      all.push(lamp(-1.6, 2.0, 0.6, { colour: 0xffab62, power: 11, range: 7, key: true }), lamp(1.4, 2.1, 0.2, { colour: 0xffab62, power: 8, range: 7 }))
    }
    // Late on, one lamp is left burning beside whoever is asleep (a place keeps no more than three).
    const full = all.map((l) => l.intensity), night = all[1]?.position.clone(), beside = new T.Vector3(-2.55, 1.75, 2.3)
    const basin = dry ? { wash() {}, update() {} } : bowl(group, add, block, [2.7, -1.5, 0], sky, true)
    return {
      water: basin.at,
      answer: (k) => k === 'wash' && basin.wash(),
      hour: (k) => (!eve && (shine2(k), lamps.forEach((l) => l.userData.burn(dim + (1 - dim) * k))), eve) && all.forEach((l, i) => (i === 1 ? (l.position.lerpVectors(night, beside, k), (l.intensity = full[i] * (1 - 0.74 * k))) : (l.intensity = full[i] * (1 - 0.94 * k)))),
      inside: (x, z) => x > -w / 2 + 0.25 && x < w / 2 - 0.25 && z > -d / 2 - 1.2 && z < d / 2 - 0.25 || (x > w / 2 - 0.4 && x < w / 2 + 1.6 && abs(z - 1) < 0.4),
      floor,
      update: (t) => (veils.forEach((v) => v.userData.stir(t, gentle)), hung.forEach((f) => f(t)), basin.update(t, gentle)),
    }
  },

  /** The house of evenings: a dark hall with three lit alcoves. In each, a chair stands turned to the light. */
  *alcoves({ group, add, block, model, lamp, size: [w, d, h], seen, tints }) {
    const dark = lime(0x8a7462), deep = 1.7, at = [-2.9, 0, 2.9], glows = []
    const floor = add(new T.PlaneGeometry(w, d + deep * 2), surface('plank', { u: w / 2.6, v: (d + deep * 2) / 2.6, tint: 0x8d7460, rough: 0.55 }), 0, 0, 0)
    floor.rotation.x = -PI / 2
    const front = arches(w + 0.4, h, 0.34, at.map((x) => [x, 1.9, 2.5]), dark)
    front.position.set(0, 0, -d / 2 - 0.17)
    front.castShadow = front.receiveShadow = true
    group.add(front)
    yield 'arches'
    const side = arches(d + 0.6, h, 0.3, [[-1.0, 1.1, 2.2]], dark)
    side.position.set(w / 2 + 0.15, 0, 0)
    side.rotation.y = PI / 2
    group.add(side)
    add(new T.BoxGeometry(0.3, h, d + 0.6), dark, -w / 2 - 0.15, h / 2, 0)
    add(new T.BoxGeometry(w + 0.6, h, 0.3), dark, 0, h / 2, d / 2 + 0.15)
    add(new T.BoxGeometry(w + 0.8, 0.12, d + deep * 2), lime(0x6e5e50), 0, h + 0.05, 0)
    // The way out leads to morning, and to a table under the trees.
    const out = add(new T.PlaneGeometry(4, 4), new T.MeshBasicMaterial({ map: Object.assign(new T.TextureLoader().load(new URL('../valley/beyond/table.webp', import.meta.url).href), { colorSpace: T.SRGBColorSpace }), color: new T.Color(0.95, 0.82, 0.66), fog: false }), w / 2 + 1.6, 1.8, 1)
    out.rotation.y = -PI / 2
    out.castShadow = false
    for (const [what, x, z, turn, ground, thread] of [['lamps', -w / 2 + 0.01, 0.3, PI / 2, '#5a4238', '#d9a765'], ['water', -1.6, d / 2 - 0.01, PI, '#3f4a58', '#c9b99a'], ['tree', 3.25, d / 2 - 0.01, PI, '#6b4a34', '#e0b36e']]) { const it = hanging(what, ground, thread, 1.5, 1.8); it.position.set(x, 1.62, z), (it.rotation.y = turn), group.add(it) }
    const sill = pool(0xffc58a, 3.4, 0.32)
    sill.position.set(w / 2 - 0.5, 0.012, 1)
    group.add(sill)
    yield 'walls'
    at.forEach((x, i) => {
      const tint = new T.Color(tints?.[i] ?? [0xffb469, 0xf0a878, 0xbfc7ff][i]), been = seen?.has(i), shell = lime(tint.clone().lerp(new T.Color(0xffffff), 0.45).getHex())
      add(new T.CylinderGeometry(1.15, 1.15, h, 40, 1, true, PI / 2, PI).scale(1, 1, 1.25), Object.assign(shell.clone(), { side: T.BackSide }), x, h / 2, -d / 2 - 0.32)
      // Late light through a window one does not see: four panes on the wall.
      for (const [a, b] of [[-0.21, 0.24], [0.21, 0.24], [-0.21, -0.24], [0.21, -0.24]]) {
        const pane = add(new T.PlaneGeometry(0.36, 0.42), new T.MeshBasicMaterial({ color: tint.clone().multiplyScalar(been ? 2.1 : 1.25), transparent: true, opacity: 0.62, blending: T.AdditiveBlending, depthWrite: false }), x + a + 0.12, 1.72 + b, -d / 2 - 1.66)
        pane.castShadow = pane.receiveShadow = false
      }
      const bloom = shine(tint, 3, been ? 0.5 : 0.3), under = pool(tint, 3, been ? 0.62 : 0.34)
      bloom.position.set(x, 1.6, -d / 2 - 1.2)
      under.position.set(x, 0.014, -d / 2 - 0.2)
      group.add(bloom, under)
      glows.push([bloom, under, i])
      const chair = model('seat', 0.92, PI)
      chair.position.set(x + 0.12, 0, -d / 2 - 0.95)
      chair.rotation.y = [0.35, 0, -0.35][i]
      group.add(chair)
    })
    lamp(1.4, 1.85, d / 2 - 0.9, { colour: 0xffb870, power: 4.2, range: 7, key: true })
    const over = lamp(-0.5, 2.7, -0.4, { colour: 0xffc890, power: 3 + 2 * (seen?.size ?? 0), range: 9 }), base = over.intensity
    let held = 0, warm = 0
    block(-w / 2, -d / 2 - 0.4, w / 2, -d / 2 + 0.1)
    return {
      inside: (x, z) => x > -w / 2 + 0.3 && x < w / 2 + (abs(z - 1) < 0.35 ? 0.8 : -0.3) && z > -d / 2 + 0.3 && z < d / 2 - 0.3,
      floor,
      answer: (k) => { if (k === 'kind') held = 1 },
      update: (t) => { warm += (held - warm) * 0.012; over.intensity = base * (1 + 3 * warm); glows.forEach(([b, u, i]) => { const k = 1 + 0.05 * sin(t * (0.7 + i * 0.13) + i * 2) + 0.35 * warm; b.scale.setScalar(3 * k); u.scale.setScalar(k) }) },
    }
  },

  /** A clearing with old trees round it, and lamps strung between them. */
  *grove({ group, add, lamp, size: [w, d], sky, gentle, place }) {
    const r = random(17), strung = []
    const ring = [[-6.4, -2.6, 1.25], [-5.2, 3.6, 1.45], [6.3, -2.9, 1.3], [6.9, 2.6, 1.5], [0.6, 6.6, 1.55], [-9.5, 0.5, 1.7], [10.4, -0.4, 1.6]]
    for (const [i, [x, z, s]] of ring.entries()) {
      const { group: tree } = outdoor('tree', { sky, size: [w, d, 3], kind: 'yard', place, life: 'grove' + i, at: [i, 1] })
      tree.position.set(x, 0, z)
      tree.scale.setScalar(s)
      tree.rotation.y = i * 1.7
      group.add(tree)
      yield 'tree'
    }
    // Cord and small lamps from tree to tree over the table.
    const cord = new T.MeshStandardMaterial({ color: 0x4a3c2c, roughness: 0.9 }), bulb = new T.MeshBasicMaterial({ color: new T.Color(2.6, 1.7, 0.8), fog: false })
    for (const [a, b, sag] of [[[-6, 3.5, -2.4], [5.9, 3.5, -2.7], 0.95], [[-4.9, 3.6, 3.2], [6.4, 3.7, 2.4], 0.9], [[-6, 3.5, -2.4], [6.4, 3.7, 2.4], 1.0]]) {
      const at = (k) => new T.Vector3(...a).lerp(new T.Vector3(...b), k).add(new T.Vector3(0, -sag * 4 * k * (1 - k), 0))
      group.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([...Array(13)].map((_, i) => at(i / 12))), 40, 0.007, 5), cord))
      for (let i = 1; i < 10; i++) {
        const p = at(i / 10), lamp = new T.Mesh(new T.SphereGeometry(0.035, 14, 10), bulb), glow = shine(0xffb765, 0.42, sky === 'day' ? 0.3 : 0.6)
        lamp.position.copy(p).y -= 0.06
        glow.position.copy(lamp.position)
        group.add(lamp, glow)
        strung.push([glow, r() * 9])
      }
    }
    // A path of flat stones to the way on.
    for (let i = 0; i < 11; i++) {
      const s = add(new T.CylinderGeometry(0.34 + 0.09 * r(), 0.37, 0.05, 9), stone(0xcfc4ae, 1, 1), 1.9 + i * 0.52, 0.006, 3.1 - 0.7 * smooth(i, 2, 9) + 0.16 * (r() - 0.5))
      s.rotation.y = r() * 6
    }
    // As the evening comes, the small lamps over the table are what one sees by.
    const over = lamp(0, 2.5, -0.5, { colour: 0xffb870, power: 20, range: 9 }), most = over.intensity
    over.intensity = 1e-3 // a lamp at nothing is taken for none
    let late = 0
    return { inside: (x, z) => hypot(x / 6, z / 5.2) < 1 || (x > 0 && x < 8.4 && abs(z - 2.4) < 1), ground: true, hour: (k) => ((late = k), (over.intensity = most * k + 1e-3), bulb.color.setRGB(2.6 + 2.2 * k, 1.7 + 1.2 * k, 0.8 + 0.3 * k)), update: (t) => strung.forEach(([g, a]) => ((g.material.opacity = (sky === 'day' ? 0.3 : 0.6) * (1 + 1.6 * late) * (gentle ? 0.95 : 0.9 + 0.1 * sin(t * 1.3 + a))), g.scale.setScalar(0.42 + 0.3 * late))) }
  },

  /** A paved way along the water. Its lamps light one after another. */
  *way({ group, add, block, size: [w], sky, gentle, place }) {
    const lights = [], r = random(5)
    for (let i = 0; i < 26; i++) for (const row of [0, 1]) {
      const s = add(new T.BoxGeometry(0.93, 0.07, 0.72), stone(new T.Color(0xd3c6ae).multiplyScalar(0.9 + 0.18 * r()).getHex(), 1, 1), -12.6 + i * 0.98 + row * 0.45, -0.012 + r() * 0.012, 1.5 + row * 0.78)
      s.rotation.y = 0.02 * (r() - 0.5)
    }
    yield 'path'
    // A low wall to sit on, and the water behind it.
    add(new T.BoxGeometry(30, 0.46, 0.42), lime(0xf0e6d4, 8, 0.3), 0, 0.23, -2.7)
    add(new T.BoxGeometry(30, 0.07, 0.54), stone(0xe2d5bd, 12, 0.3), 0, 0.49, -2.7)
    block(-15, -3, 15, -2.4)
    for (const [i, x] of [-9, -4.4, 3.4, 8].entries()) {
      add(shaft(0.055, 2.3), new T.MeshStandardMaterial({ color: 0x3d4742, roughness: 0.6, metalness: 0.4 }), x, 0, 3.1)
      const l = lantern(1.9), on = pool(0xffb765, 5.4, 0.42)
      l.position.set(x, 2.3, 3.1)
      on.position.set(x, 0.03, 2.7)
      group.add(l, on)
      l.userData.burn(0)
      lights.push([l, on, i])
      block(x - 0.12, 2.98, x + 0.12, 3.22)
    }
    for (const [i, x, z, s] of [[0, -6.8, -1.2, 1.2], [1, 6, -1.4, 1.35], [2, -2.4, 6.2, 1.5], [3, 6.4, 6.4, 1.6]]) {
      const { group: tree } = outdoor('tree', { sky, size: [w, 8, 3], kind: 'yard', place, life: 'way' + i, at: [i, 2] })
      tree.position.set(x, 0, z)
      tree.scale.setScalar(s)
      group.add(tree)
      block(x - 0.25, z - 0.25, x + 0.25, z + 0.25)
      yield 'tree'
    }
    let from
    return {
      inside: (x, z) => abs(x) < 7.4 && z > -2.2 && z < 3.6,
      ground: true,
      update: (t) => { from ??= t; for (const [l, on, i] of lights) { const k = gentle ? 1 : smooth(t - from, 2 + i * 1.6, 4 + i * 1.6); l.userData.burn(k); on.material.opacity = 0.42 * k } },
    }
  },

  /** The quiet room: a ring of level seats round still water, open to the sky above. */
  *ring({ group, add, block, lamp, size: [w], gentle, sun, sky }) {
    const R = w / 2, H = 3.1, wall = ashlar(0xf6e6c9, 13, 1.35), inner = ashlar(0xf8e9ce, 13, 1.35), pale = stone(0xf0e0c2, 6, 6), slab = Object.assign(stone(0xe9d8b8, 1, 1), { vertexColors: true })
    // The floor is cut in rings, the way the room is. In the joints one sees the bed they lie on.
    const floor = add(new T.RingGeometry(1.75, R + 0.12, 72, 6).rotateX(-PI / 2), stone(0x8d7c62, 5, 5), 0, -0.022, 0)
    add(paving([[1.9, 2.5, 18], [2.5, 3.2, 20, 0.4], [3.2, 4.0, 26, 0.15], [4.0, R + 0.1, 30, 0.5]]), slab, 0, 0, 0)
    yield 'floor'
    // Walls stand in a circle, with one gap; a drum and a shallow dome on them, with a round hole at the top.
    const gap = 0.163
    add(new T.CylinderGeometry(R, R, H + 0.1, 72, 1, true, gap, 2 * PI - gap * 2), Object.assign(inner, { side: T.BackSide }), 0, H / 2 - 0.02, 0)
    // A second wall outside, and a plinth within: no light creeps in where wall and floor meet.
    add(new T.CylinderGeometry(R + 0.3, R + 0.34, H + 0.5, 72, 1, true, gap, 2 * PI - gap * 2), wall, 0, H / 2, 0)
    add(new T.CylinderGeometry(R - 0.09, R - 0.09, 0.2, 72, 1, true, gap, 2 * PI - gap * 2), Object.assign(stone(0xd9c7a5, 12, 0.3), { side: T.DoubleSide }), 0, 0.09, 0)
    const profile = [...Array(22)].map((_, i) => { const a = (i / 21) * (PI / 2 - 0.2); return new T.Vector2(R * cos(a), H + R * 0.62 * sin(a)) })
    const dome = add(new T.LatheGeometry(profile, 72), Object.assign(ashlar(0xf3e6cf, 13, 1.9), { side: T.DoubleSide }), 0, 0, 0)
    const top = profile.at(-1)
    add(new T.LatheGeometry(profile.map(({ x, y }) => new T.Vector2(x + 0.26 * (x > top.x), y + 0.16)), 72), dome.material, 0, 0, 0)
    add(new T.TorusGeometry(top.x, 0.07, 14, 72), pale, 0, top.y, 0).rotation.x = PI / 2
    add(new T.TorusGeometry(R - 0.03, 0.075, 12, 96), pale, 0, H, 0).rotation.x = PI / 2
    yield 'dome'
    const post = new T.LatheGeometry([[0.21, 0], [0.21, 0.1], [0.19, 0.12], [0.2, 0.15], [0.19, 0.185], [0.165, 0.2], [0.158, 0.26], [0.157, 0.975], [0.151, 0.982], [0.151, 0.99], [0.157, 0.997], [0.153, 1.755], [0.147, 1.762], [0.147, 1.77], [0.153, 1.777], [0.146, 2.48], [0.14, 2.487], [0.14, 2.495], [0.146, 2.502], [0.145, 2.72], [0.155, 2.735], [0.155, 2.76], [0.145, 2.775], [0.16, 2.84], [0.2, 2.91], [0.215, 2.925], [0.215, H - 0.06]].map(([x, y]) => new T.Vector2(x, y)), 40), white = stone(0xf3deb8, 1, 2)
    for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * 2 * PI; add(post, white, (R - 0.2) * sin(a), 0, (R - 0.2) * cos(a)) }
    // The seats are one ring at one height. None is larger than another.
    const seat = new T.LatheGeometry([[0, 0], [0.43, 0], [0.435, 0.02], [0.425, 0.06], [0.4, 0.09], [0.395, 0.3], [0.41, 0.34], [0.415, 0.375], [0.4, 0.398], [0.37, 0.405], [0, 0.4]].map(([x, y]) => new T.Vector2(x, y)), 48), block1 = stone(0xead9b9, 4, 1)
    const cushion = new T.LatheGeometry([[0, 0.072], [0.12, 0.07], [0.24, 0.072], [0.31, 0.066], [0.345, 0.052], [0.36, 0.036], [0.366, 0.03], [0.366, 0.024], [0.358, 0.018], [0.34, 0.004], [0, 0]].reverse().map(([x, y]) => new T.Vector2(x, y)), 48)
    for (let i = 0; i < 9; i++) {
      const a = PI + ((i - 4) / 9) * 2 * PI, x = 3.15 * sin(a), z = 3.15 * cos(a)
      const s = add(seat, block1, x, 0, z), c = add(cushion, surface('linen', { plain: true, u: 5, v: 1.2, tint: [0xb9cbd2, 0xe0c296, 0xbccaa6][i % 3] }), x, 0.4, z)
      s.rotation.y = c.rotation.y = a
      if (i !== 4) block(x - 0.3, z - 0.3, x + 0.3, z + 0.3)
    }
    yield 'seats'
    // The edge of the water is made of separate stones, rounded by all the hands that have rested on it.
    const kerb = add(paving([[1.6, 1.97, 16, 0.5]], { seed: 9, joint: 0.01, tall: 0.5, worn: 0.045 }), slab, 0, 0.085, 0)
    const water = still(1.75, { opening: new T.Vector4(top.x, top.y, R, H), sun, deep: 0x2f7f8f, low: 0xffe6bd, high: 0xa9cfe6 })
    water.mesh.position.y = -0.02
    group.add(water.mesh)
    const bed = add(new T.CircleGeometry(1.75, 48).rotateX(-PI / 2), stone(0x3c5358), 0, -0.4, 0)
    bed.castShadow = false
    // What comes down through the opening, and what the water throws back.
    const beam = new T.Mesh(new T.CylinderGeometry(top.x * 0.96, top.x * 1.35, top.y, 48, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { k: { value: 0.1 } }, vertexShader: 'varying vec2 u;varying vec3 n,v;void main(){u=uv;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 u;varying vec3 n,v;uniform float k;void main(){float e=pow(abs(dot(normalize(n),normalize(v))),1.6);gl_FragColor=vec4(vec3(1.,.88,.68)*k*e*smoothstep(0.,.35,u.y)*(.4+.6*u.y),1.);}' }))
    beam.position.y = top.y / 2
    group.add(beam)
    const glow = pool(0xffdca6, 5.4, 0.12)
    glow.position.y = 0.03
    group.add(glow)
    const cut = ashlar(0xf3e3c6)
    // Outside the gap: a basin to pause at, a path, the evening.
    for (const s of [-1, 1]) add(laid(new T.BoxGeometry(0.3, 2.56, 1.66), 2.4, s * 0.3), cut, s * 0.96, 1.22, R + 0.52)
    add(laid(new T.BoxGeometry(2.5, 0.34, 1.72), 2.4, 0.13), stone(0xeadbbc, 1, 1), 0, 2.66, R + 0.53)
    // Over the door the round wall goes on, outside and in.
    add(new T.CylinderGeometry(R + 0.3, R + 0.308, 0.86, 10, 1, true, -gap - 0.01, gap * 2 + 0.02), ashlar(0xf6e6c9, 13 * (gap / PI), 0.35), 0, H / 2 + 1.37, 0), add(new T.CylinderGeometry(R, R, 0.7, 10, 1, true, -gap - 0.01, gap * 2 + 0.02), Object.assign(ashlar(0xf8e9ce, 13 * (gap / PI), 0.3), { side: T.BackSide }), 0, H - 0.3, 0)
    add(laid(new T.BoxGeometry(1.64, 0.05, 1.7), 1.6, 0.2), stone(0xdccaa6, 1, 1), 0, -0.01, R + 0.62)
    // The wall stands on a broad foot, and the foot in a ring of slabs where the rain runs off.
    const foot = ashlar(0xe2d0ae, 14, 0.14)
    for (const [a, b, y] of [[R + 0.52, R + 0.46, 0.17], [R + 0.72, R + 0.7, 0.04]]) add(new T.CylinderGeometry(b, a, y * 2, 96, 1, true, 0.212, 2 * PI - 0.424), foot, 0, y, 0)
    add(new T.RingGeometry(R + 0.3, R + 0.47, 96, 1, PI / 2 + 0.212 - PI, 2 * PI - 0.424).rotateX(-PI / 2), stone(0xe2d0ae, 8, 8), 0, 0.34, 0)
    add(paving([[R + 0.44, R + 0.98, 44]].map((x) => x), { seed: 21, joint: 0.02, tall: 0.1, worn: 0.02 }), slab, 0, 0.055, 0)
    // Before the door the ground is laid with slabs of several sizes, and grass has come up between them.
    { const q = random(44), bed = add(new T.PlaneGeometry(1.95, 1.95).rotateX(-PI / 2), stone(0x7f7355, 2, 2), 0, -0.002, R + 2.32)
      bed.castShadow = false
      for (let i = 0, z = R + 1.38; i < 4; i++) { const deep = [0.46, 0.38, 0.54, 0.42][i], cuts = [-0.96, ...[[-0.2], [-0.45, 0.35], [0.25], [-0.3, 0.42]][i], 0.96]
        for (let k = 1; k < cuts.length; k++) { const wide = cuts[k] - cuts[k - 1] - 0.03; add(laid(new T.BoxGeometry(wide, 0.06, deep - 0.03), 1.8, q()), stone([0xdccdac, 0xd0c09e, 0xe3d5b6][(i * 2 + k) % 3], 1, 1), (cuts[k] + cuts[k - 1]) / 2, -0.014 + 0.008 * q(), z + deep / 2).rotation.set(0.012 * (q() - 0.5), 0.02 * (q() - 0.5), 0.012 * (q() - 0.5)) }
        z += deep } }
    // The oldest tree of the grove stands a few steps to one side. Flat stones lead there, and a low one lies at its foot.
    const { group: old } = outdoor('tree', { sky, size: [w, 8, 3], kind: 'yard', place: 'The quiet room', life: 'old', at: [2, 3] })
    old.position.set(-3.3, 0, R + 3.15), old.scale.setScalar(1.75), group.add(old), block(-3.6, R + 2.85, -3, R + 3.45)
    const step = (k) => { const g = new T.LatheGeometry([[0, 0.032], [0.24, 0.032], [0.285, 0.026], [0.3, 0.012], [0.305, -0.02]].reverse().map(([x, y]) => new T.Vector2(x, y)), 48), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = atan2(p.getZ(i), p.getX(i)), q = 1 + 0.1 * sin(a * 2 + k * 2.3) + 0.07 * sin(a * 3 + k * 4.1) + 0.035 * sin(a * 5 + k); p.setX(i, p.getX(i) * q), p.setZ(i, p.getZ(i) * q) } return g.computeVertexNormals(), g }
    for (let i = 0; i < 3; i++) add(step(i), stone([0xcdbf9f, 0xc2b494, 0xd6c8a8][i], 2, 2), [-1.36, -1.98, -2.5][i], 0, R + [2.3, 2.52, 2.78][i])
    add(new T.CylinderGeometry(0.24, 0.27, 0.3, 24), pale, -2.45, 0.15, R + 3.2), block(-2.6, R + 3.05, -2.3, R + 3.4)
    const fall = [...Array(14)].map((_, i) => { const l = leaf(); l.scale.setScalar(1.1 + (i % 3) * 0.25), (l.visible = false), group.add(l); return [l, i] })
    let leant = -1, last = 0
    const basin = bowl(group, add, block, [0.72, R + 1.95, -PI / 2], sky)
    const bounce = lamp(0, 1.5, 0, { colour: 0xffd09a, power: 34, range: 12 }), low = bounce?.intensity ?? 0
    // Somebody left a shawl on a seat, for whoever is cold. A stick leans where its owner sits down, and a jug stands by the basin.
    const shawl = new T.PlaneGeometry(0.5, 1.02, 24, 44), sp = shawl.attributes.position
    for (let i = 0; i < sp.count; i++) {
      const u = sp.getX(i), v = sp.getY(i) + 0.51, over = v - 0.44, fold = 0.008 * sin(u * 38) + 0.006 * sin(u * 71 + v * 9)
      over < 0 ? sp.setXYZ(i, u * (1 - 0.12 * v), 0.492 + fold + 0.004 * sin(v * 21), 0.3 - v * 1.5 + 0.02 * sin(u * 9)) : sp.setXYZ(i, u * 0.95, 0.49 - over * 0.62 * min(1, 0.25 + over * 7) + fold * 0.4, -0.36 - (Math.sqrt(0.448 ** 2 - u * u) - 0.36) * min(1, over * 9) + fold * 1.2)
    }
    shawl.computeVertexNormals()
    const lent = add(shawl, surface('wool', { plain: true, u: 3, v: 6, tint: 0xa8604a, side: T.DoubleSide }), 0, 0, 0), free = PI + ((2 - 4) / 9) * 2 * PI
    lent.position.set(3.15 * sin(free), 0, 3.15 * cos(free)), lent.rotation.y = free
    const post8 = -PI / 12, stick = add(new T.TubeGeometry(new T.CatmullRomCurve3([[0, 0, 0], [0.002, 0.3, 0.002], [0.003, 0.6, 0.001], [0.001, 0.94, 0], [0.008, 1.03, 0], [0.04, 1.08, 0], [0.085, 1.075, 0], [0.108, 1.04, 0]].map((a) => new T.Vector3(...a))), 60, 0.0125, 12), oak(0x8a5f3c, 1, 3), 4.36 * sin(post8 - 0.03), 0, 4.36 * cos(post8 - 0.03))
    stick.quaternion.setFromUnitVectors(UP, new T.Vector3(0.24 * sin(post8) + 0.06, 1, 0.24 * cos(post8)).normalize()), stick.rotateY(1.2)
    const jug = add(new T.LatheGeometry([[0, 0], [0.085, 0], [0.1, 0.02], [0.135, 0.12], [0.13, 0.2], [0.085, 0.27], [0.062, 0.32], [0.066, 0.36], [0.08, 0.375], [0.07, 0.375], [0.054, 0.33], [0, 0.3]].map(([x, y]) => new T.Vector2(x, y)), 48), stone(0xb9734c, 2, 2), 1.2, -0.012, R + 1.5)
    const ear = new T.Mesh(new T.TorusGeometry(0.075, 0.012, 10, 28, PI * 1.05), jug.material)
    ear.position.set(0.085, 0.25, 0), (ear.rotation.z = -PI / 2), (ear.castShadow = true), jug.add(ear)
    // One small light on the rim before every seat. They wake one after another, round to the one across the water.
    const rim = [...Array(9)].map((_, i) => {
      const a = PI + ((i - 4) / 9) * 2 * PI, s = shine(0xffd08a, 0.95, 0), on = pool(0xffcf90, 1.5, 0)
      s.position.set(1.9 * sin(a), 0.2, 1.9 * cos(a)), on.position.set(2.5 * sin(a), 0.035, 2.5 * cos(a))
      group.add(s, on)
      return [s, on, Math.abs(i - 4) / 4]
    })
    let answered = 0, shown = 0
    const from = sun.position.clone()
    return {
      light: () => 0.8 + 0.22 * shown,
      inside: (x, z) => (hypot(x, z) < R - 0.6 && hypot(x, z) > 1.95) || (abs(x) < 0.55 && z > R - 0.9 && z < R + 2.2) || (x < 0.5 && x > -3.2 && abs(z - R - 2.1 - 0.18 * (0.5 - x)) < 0.5),
      floor,
      water: basin.at,
      answer: (k) => (k === 'wash' ? basin.wash() : k === 'leaned' ? (leant = 0) : (answered = max(answered, k))),
      update: (t) => {
        if (leant >= 0 && leant < 30) {
          leant += min(0.1, t - last)
          for (const [l, i] of fall) { const f = (leant - i * 0.9) / 5.5; (l.visible = f > 0), l.position.set(-3.3 + 1.7 * sin(i * 2.4) + 0.25 * sin(f * 7 + i), max(0.02, 3.4 * (1 - min(1, f))), R + 2.6 + 1.3 * cos(i * 2.4)), l.rotation.set(f < 1 ? 0.5 * sin(f * 9 + i) : 0, i + f * 2, f < 1 ? 0.4 * cos(f * 8) : 0) }
        }
        last = t
        shown += (answered - shown) * 0.012
        for (const [s, on, k] of rim) { const w = smooth(shown, k * 0.6, k * 0.6 + 0.2); (s.material.opacity = 0.85 * w), (on.material.opacity = 0.6 * w) }
        basin.update(t, gentle)
        if (bounce) bounce.intensity = low * (1 + 1.8 * shown)
        water.time.value = gentle ? 0 : t
        water.warm.value = shown
        beam.material.uniforms.k.value = 0.1 + 0.42 * shown
        glow.material.opacity = 0.12 + 0.7 * shown
        // The round of sun travels over the floor, slowly enough to be noticed only afterwards.
        if (!gentle) sun.position.set(from.x + 2.4 * sin(t * 0.012), from.y, from.z + 2.4 * cos(t * 0.012) - 2.4)
      },
      dome,
    }
  },

  /** Broad steps going down to the water, where people come with lamps when the day ends. */
  *steps({ group, add, block, lamp, sky, gentle, place, size: [w], evenings }) {
    const pale = stone(sky === 'night' ? 0xa7957a : 0xddd0b8, 8, 8), r = random(29)
    // Slabs in rings round the place where the lamps stand, cut off where the terrace ends and at the top step.
    add(edged(new T.CircleGeometry(8.5, 120).rotateX(-PI / 2), -5.9), stone(0x9c8c6e, 8, 8), 0, -0.03, 1.6)
    const floor = terrace(add, 12.6, [0, 0, -2.6], { tint: sky === 'night' ? 0xa7957a : 0xddd0b8, seed: 8, edge: (x, z) => { const k = min(1, 8.5 / max(0.001, hypot(x, z - 4.2))); return [x * k, max(-1.72, 4.2 + (z - 4.2) * k)] } })
    for (let i = 0; i < 6; i++) { add(new T.BoxGeometry(13 - i * 0.5, 0.16, 0.62), pale, 0, -0.08 - i * 0.16, -4.55 - i * 0.6), add(new T.BoxGeometry(13 - i * 0.5, 0.02, 0.07), stone(0xefe0c2), 0, 0.004 - i * 0.16, -4.83 - i * 0.6) }
    yield 'steps'
    for (const [i, x, z, s] of [[0, -7.2, 1.2, 1.5], [1, 7.4, 0.8, 1.45], [2, -5.2, 6.8, 1.7], [3, 5.6, 7, 1.6]]) {
      const { group: tree } = outdoor('tree', { sky, size: [w, 8, 3], kind: 'yard', place, life: 'steps' + i, at: [i, 3] })
      tree.position.set(x, 0, z)
      tree.scale.setScalar(s)
      tree.traverse((o) => (o.castShadow = false)) // so late there is no sun that would draw leaves on anybody's back
      group.add(tree)
      block(x - 0.3, z - 0.3, x + 0.3, z + 0.3)
      yield 'tree'
    }
    // A round low stone at the edge. The lamps stand on it.
    add(new T.CylinderGeometry(0.95, 1.05, 0.42, 64), pale, 0, 0.21, -2.6)
    add(new T.CylinderGeometry(1.0, 1.0, 0.05, 64), stone(0xefe4cf), 0, 0.44, -2.6)
    block(-0.95, -3.55, 0.95, -1.65)
    // Two curved benches with a way between them, all facing the lamps.
    for (const side of [-1, 1]) {
      const from = 0.13, to = 1.25
      const seat = new T.BufferGeometry(), at = [], faces = [], n = 36
      for (let i = 0; i <= n; i++) { const a = side * (from + (to - from) * (i / n)); for (const [q, y] of [[3.18, 0], [3.18, 0.4], [3.2, 0.42], [3.7, 0.42], [3.72, 0.4], [3.72, 0]]) at.push(q * sin(a), y, -2.6 + q * cos(a)) }
      for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) { const a = i * 6 + j, b = a + 6; side > 0 ? faces.push(a, b, a + 1, b, b + 1, a + 1) : faces.push(a, a + 1, b, b, a + 1, b + 1) }
      for (const e of [0, n * 6]) for (let j = 1; j < 5; j++) faces.push(e, e + j, e + j + 1)
      seat.setAttribute('position', new T.Float32BufferAttribute(at, 3)), seat.setIndex(faces)
      const flat = seat.toNonIndexed(), uv = [], q = flat.attributes.position
      for (let i = 0; i < q.count; i++) uv.push((q.getX(i) + q.getY(i)) / 2, (q.getZ(i) + q.getY(i)) / 2)
      flat.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)), flat.computeVertexNormals()
      add(flat, Object.assign(stone(0xc2b296, 1, 1), { side: T.DoubleSide }), 0, 0, 0)
      for (let a = from + 0.06; a < to; a += 0.12) { const x = side * 3.45 * sin(a), z = -2.6 + 3.45 * cos(a); block(x - 0.22, z - 0.22, x + 0.22, z + 0.22) }
    }
    const lamps = []
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 2 * PI + 0.35, l = lantern(1.15); l.position.set(0.68 * sin(a), 0.465, -2.6 + 0.68 * cos(a)); l.visible = i > 0; group.add(l); lamps.push(l) }
    const shared = shine(0xffcf8f, 1, 0), column = new T.Mesh(new T.CylinderGeometry(1.5, 0.5, 13, 40, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: false, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 u;varying vec3 n,v;void main(){u=uv;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 u;varying vec3 n,v;uniform float k;void main(){float e=pow(abs(dot(normalize(n),normalize(v))),2.2);gl_FragColor=vec4(mix(vec3(1.,.76,.42),vec3(.62,.76,1.),u.y)*k*e*pow(1.-u.y,1.5),1.);}' })), wide = pool(0xffc98a, 12, 0)
    const fire = lamp(0, 1.25, -2.6, { colour: 0xffbf7a, power: 9, range: 11 }), ember = fire.intensity
    shared.position.set(0, 1.05, -2.6)
    column.position.set(0, 7, -2.6)
    wide.position.set(0, 0.03, -2.2)
    group.add(shared, column, wide)
    // Little lamps set on the water, going out with it.
    const n = 46, boats = new T.InstancedMesh(new T.SphereGeometry(0.075, 10, 8), new T.MeshBasicMaterial({ color: new T.Color(3, 1.9, 0.8), fog: false }), n), o = new T.Object3D(), spots = [...Array(n)].map(() => [(r() - 0.5) * 26, 8 + r() * 34, r() * 6])
    boats.frustumCulled = false
    group.add(boats)
    // The one set down this evening: a small light with its own reflection, going out to where the others are.
    const own = shine(0xffd59a, 1.3, 0), trail = pool(0xffc98a, 2.2, 0)
    trail.scale.set(0.5, 1, 1.4), group.add(own, trail)
    // The evenings one went back to keep close together out there, each in its own colour.
    for (const [i, c] of (evenings ?? []).entries()) { const x = -2.4 + i * 0.75, z = -10.5 - 0.8 * (i % 2), s = shine(c, 1.15, 0.95), on = pool(c, 2, 0.5); s.position.set(x, -0.1, z), on.position.set(x, -0.33, z), on.scale.set(0.5, 1, 1.3), group.add(s, on) }
    for (const [x, z] of [[4.6, -15], [-3.8, -17], [0.8, -21], [7.5, -23], [-7, -24]]) { const s = shine(0xffc98a, 0.85, 0.9); s.position.set(x, -0.2, z), group.add(s) }
    let sent = null, now = 0
    let answered = 0, shown = 0
    return {
      inside: (x, z) => hypot(x, z - 1.6) < 6.4 && z > -4.75,
      floor,
      answer: (k) => (k === 'before' ? (sent ??= now) : (answered = max(answered, k))),
      lit: () => shown,
      update: (t) => {
        now = t
        if (sent !== null) {
          const k = 1 - Math.exp(-(t - sent) / 9)
          own.position.set(1.5 + 0.9 * k + (gentle ? 0 : 0.05 * sin(t * 0.8)), -0.12 - 0.06 * k, -6 - 7.5 * k), (own.material.opacity = 0.95)
          trail.position.set(own.position.x, -0.33, own.position.z), (trail.material.opacity = 0.55)
        }
        shown += (answered - shown) * 0.008
        const breath = gentle ? 1 : 1 + 0.03 * sin(t * 0.8)
        lamps.forEach((l, i) => l.userData.burn(i === 0 ? 0 : 0.9 + 0.1 * sin(t * 1.6 + i * 1.9)))
        shared.scale.setScalar((1 + 4.4 * shown) * breath)
        shared.material.opacity = 0.46 * shown
        fire.intensity = ember * (0.8 + 1.3 * shown) * breath
        column.material.uniforms.k.value = 0.2 * shown * breath
        wide.material.opacity = 0.14 + 0.36 * shown
        for (let i = 0; i < n; i++) {
          const [x, z, a] = spots[i], on = smooth(shown * 1.2, i / n, i / n + 0.12)
          o.position.set(x + (gentle ? 0 : 0.3 * sin(t * 0.13 + a)), -0.3 + 0.02 * sin(t + a), -z - (gentle ? 0 : 0.7 * sin(t * 0.05 + a)))
          o.scale.setScalar(max(0.001, on))
          o.updateMatrix()
          boats.setMatrixAt(i, o.matrix)
        }
        boats.instanceMatrix.needsUpdate = true
      },
    }
  },
}
