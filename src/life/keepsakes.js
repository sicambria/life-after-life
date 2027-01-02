import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { surface } from '../shared/store.js'
import { paint } from '../base.js'
import { t } from '../shared/locale.js'

// The small things a life leaves within reach. Each is lifted to half a metre from the eye, so each is modelled all round.
// keepsake(make, thing) → Group in metres, resting on y = 0, front to +z. `thing` ({id, label, text}) gives it its identity.
// Exceptions that hang rather than rest: 'tag' is centred on its origin (wall behind, z ≥ 0); 'mop' is gripped at its origin, head 0.9 m below.

const { sin, cos, abs, min, max, hypot, atan2, sqrt, floor, exp, PI } = Math
const TAU = PI * 2
const clamp = (x, a = 0, b = 1) => min(b, max(a, x))
const mix = (a, b, t) => a + (b - a) * t
const step = (a, b, x) => ((x = clamp((x - a) / (b - a))), x * x * (3 - 2 * x))
const seeded = (n) => () => {
  n = (n + 0x6d2b79f5) | 0
  let t = Math.imul(n ^ (n >>> 15), 1 | n)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const seedOf = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.codePointAt(0)) | 0, 7)
const hash = (x, y, z) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1103515245)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
function noise(x, y = 0, z = 0) {
  const X = floor(x),
    Y = floor(y),
    Z = floor(z),
    s = (t) => t * t * (3 - 2 * t),
    u = s(x - X),
    v = s(y - Y),
    w = s(z - Z)
  const e = (i, j, k) => hash(X + i, Y + j, Z + k)
  return mix(mix(mix(e(0, 0, 0), e(1, 0, 0), u), mix(e(0, 1, 0), e(1, 1, 0), u), v), mix(mix(e(0, 0, 1), e(1, 0, 1), u), mix(e(0, 1, 1), e(1, 1, 1), u), v), w) * 2 - 1
}
const fbm = (x, y = 0, z = 0) => noise(x, y, z) * 0.6 + noise(x * 2.1, y * 2.1, z * 2.1 + 9) * 0.28 + noise(x * 4.3, y * 4.3, z * 4.3 + 4) * 0.12

// ---------- building: parts are merged per material, with worn and shaded vertex colours ----------
const cache = new Map()
const once = (key, make) => (cache.has(key) || cache.set(key, make()), cache.get(key))
// Lettered surfaces are painted again where they are when the language changes, so whatever is already in view follows.
const lettered = []
const repaints = (t, draw) =>
  lettered.push(() => {
    t.image.width = t.image.width // wipes the canvas and everything set on it
    draw(t.image.getContext('2d'), t.image.width, t.image.height)
    t.needsUpdate = true
  })
document.addEventListener('life-language', () => lettered.forEach((again) => again()))
const white = new T.Color(1, 1, 1)
function kit(yaw = 0) {
  const root = new T.Group(),
    inner = new T.Group(),
    bins = new Map(),
    dummy = new T.Object3D()
  inner.rotation.y = yaw
  root.add(inner)
  return {
    root,
    inner,
    /** Add a part. `at` [x,y,z], `turn` [rx,ry,rz], `size` number or [x,y,z], `hue` colour, `into` another parent. */
    put(material, geometry, { at = [0, 0, 0], turn = [0, 0, 0], order = 'XYZ', size = 1, hue, into = inner } = {}) {
      const g = geometry.clone()
      dummy.position.set(...at)
      dummy.rotation.set(...turn, order)
      Array.isArray(size) ? dummy.scale.set(...size) : dummy.scale.setScalar(size)
      dummy.updateMatrix()
      g.applyMatrix4(dummy.matrix)
      if (hue !== undefined || !g.attributes.color) tone(g, hue ?? white, true)
      for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(n)) g.deleteAttribute(n)
      g.morphAttributes = {}
      if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()])
      const key = material.uuid + into.uuid
      if (!bins.has(key)) bins.set(key, { material, into, parts: [] })
      bins.get(key).parts.push(g)
      return this
    },
    done() {
      for (const { material, into, parts } of bins.values()) {
        const m = new T.Mesh(parts.length > 1 ? mergeGeometries(parts) : parts[0], material)
        m.castShadow = !material.userData.clear
        m.receiveShadow = !material.userData.clear
        if (material.userData.clear) m.renderOrder = material.userData.clear
        into.add(m)
      }
      return root
    },
  }
}
/** Vertex colour: a colour, a number (brightness) or a function of position returning either. `multiply` keeps what is there. */
function tone(g, value, multiply) {
  const p = g.attributes.position,
    had = multiply && g.attributes.color,
    out = new Float32Array(p.count * 3),
    c = new T.Color()
  for (let i = 0; i < p.count; i++) {
    const v = typeof value === 'function' ? value(p.getX(i), p.getY(i), p.getZ(i), i) : value
    if (v?.isColor) c.copy(v)
    else if (typeof v === 'number' && (typeof value === 'function' || v <= 1)) c.setScalar(v)
    else c.set(v)
    if (had) c.multiply(new T.Color(had.getX(i), had.getY(i), had.getZ(i)))
    c.toArray(out, i * 3)
  }
  g.setAttribute('color', new T.BufferAttribute(out, 3))
  return g
}
const rgb = (hex) => new T.Color(hex)
const blend = (a, b, t) => rgb(a).lerp(rgb(b), clamp(t))
/** Move every vertex, then rebuild the normals. Seams of closed surfaces are welded by position first. */
function bend(g, move, weld = true) {
  const p = g.attributes.position,
    v = new T.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    move(v, i)
    p.setXYZ(i, v.x, v.y, v.z)
  }
  g.computeVertexNormals()
  if (weld) smoothSeams(g)
  return g
}
function smoothSeams(g) {
  const p = g.attributes.position,
    n = g.attributes.normal,
    at = new Map()
  for (let i = 0; i < p.count; i++) {
    const k = `${(p.getX(i) * 2e4) | 0},${(p.getY(i) * 2e4) | 0},${(p.getZ(i) * 2e4) | 0}`
    at.has(k) ? at.get(k).push(i) : at.set(k, [i])
  }
  for (const ids of at.values())
    if (ids.length > 1) {
      const s = new T.Vector3()
      ids.forEach((i) => s.add(new T.Vector3().fromBufferAttribute(n, i)))
      s.normalize()
      ids.forEach((i) => n.setXYZ(i, s.x, s.y, s.z))
    }
}
const box = (w, h, d, r = 0.002, s = 3) => (r < 0.0002 ? new T.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, s, min(r, w / 2, h / 2, d / 2)))
const rod = (r, h, seg = 20, r2 = r) => new T.CylinderGeometry(r2, r, h, seg)
const ball = (r, w = 20, h = 14) => new T.SphereGeometry(r, w, h)
/** Turned form from [radius, y] pairs; `round` smooths the profile through its points. */
function turned(profile, seg = 48, round = 0) {
  let pts = profile.map(([r, y]) => new T.Vector2(r, y))
  if (round) pts = new T.SplineCurve(pts).getPoints(profile.length * round).map((p) => ((p.x = max(0, p.x)), p))
  return new T.LatheGeometry(pts, seg)
}
/** A tube through points with a radius that may vary along it; `flat` squashes it across the binormal. */
function swept(points, radius, { along = 24, around = 8, closed = false, flat = 1, caps = true, tension } = {}) {
  const curve = new T.CatmullRomCurve3(
      points.map((p) => (p.isVector3 ? p : new T.Vector3(...p))),
      closed,
      tension === undefined ? 'centripetal' : 'catmullrom',
      tension,
    ),
    frames = curve.computeFrenetFrames(along, closed),
    pos = [],
    uv = [],
    index = [],
    r = typeof radius === 'function' ? radius : () => radius
  const at = curve.getSpacedPoints(along)
  for (let i = 0; i <= along; i++)
    for (let j = 0; j <= around; j++) {
      const a = (j / around) * TAU,
        R = r(i / along)
      const v = at[i].clone().addScaledVector(frames.normals[i % (along + 1)], cos(a) * R).addScaledVector(frames.binormals[i], sin(a) * R * flat)
      pos.push(v.x, v.y, v.z)
      uv.push(j / around, i / along)
      if (i < along && j < around) {
        const k = i * (around + 1) + j
        index.push(k, k + around + 1, k + 1, k + 1, k + around + 1, k + around + 2)
      }
    }
  if (caps && !closed)
    for (const [i, flip] of [
      [0, 0],
      [along, 1],
    ]) {
      const c = pos.length / 3
      pos.push(at[i].x, at[i].y, at[i].z)
      uv.push(0.5, i / along)
      for (let j = 0; j < around; j++) {
        const k = i * (around + 1) + j
        flip ? index.push(c, k + 1, k) : index.push(c, k, k + 1)
      }
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  smoothSeams(g)
  return g
}
/** Surface from f(u, v) → [x, y, z]. */
function skin(f, nu, nv) {
  const pos = [],
    uv = [],
    index = []
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      pos.push(...f(i / nu, j / nv))
      uv.push(i / nu, j / nv)
      if (i < nu && j < nv) {
        const k = j * (nu + 1) + i
        index.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1)
      }
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  smoothSeams(g)
  return g
}
function outline(points, curve = true) {
  const s = new T.Shape()
  s.setFromPoints(curve ? new T.SplineCurve(points.map((p) => new T.Vector2(...p))).getPoints(points.length * 8) : points.map((p) => new T.Vector2(...p)))
  return s
}
function roundRect(w, h, r, x = -w / 2, y = -h / 2, into = new T.Shape()) {
  into.moveTo(x + r, y)
  into.lineTo(x + w - r, y)
  into.absarc(x + w - r, y + r, r, -PI / 2, 0)
  into.lineTo(x + w, y + h - r)
  into.absarc(x + w - r, y + h - r, r, 0, PI / 2)
  into.lineTo(x + r, y + h)
  into.absarc(x + r, y + h - r, r, PI / 2, PI)
  into.lineTo(x, y + r)
  into.absarc(x + r, y + r, r, PI, PI * 1.5)
  return into
}
const slab = (shape, depth, bevel = 0.0006, seg = 2, curve = 12) =>
  new T.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: seg, curveSegments: curve }).translate(0, 0, bevel)
/** Planar UVs over the xy extent (or xz, `flat`), so one drawing covers a whole face. */
function facing(g, w, h, { cx = 0, cy = 0, flat } = {}) {
  const p = g.attributes.position,
    uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = (p.getX(i) - cx) / w + 0.5
    uv[i * 2 + 1] = (flat ? -(p.getZ(i) - cy) : p.getY(i) - cy) / h + 0.5
  }
  g.setAttribute('uv', new T.BufferAttribute(uv, 2))
  return g
}

// ---------- materials ----------
/** Tileable height drawing used as a bump map. */
const relief = (key, size, draw, u = 1, v = u, words = false) =>
  once('bump:' + key + u + ',' + v, () => {
    const t = paint(size, size, draw)
    if (words) repaints(t, draw)
    t.colorSpace = T.NoColorSpace
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.anisotropy = 8
    t.repeat.set(u, v)
    return t
  })
const speckle = (n, seed, low = 90, high = 170, big = 1.6) => (c, w, h) => {
  const r = seeded(seed)
  c.fillStyle = '#808080'
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < n; i++) {
    const k = floor(mix(low, high, r()))
    c.fillStyle = `rgba(${k},${k},${k},.5)`
    c.fillRect(r() * w, r() * h, 0.6 + r() * big, 0.6 + r() * big)
  }
}
const fibres = (c, w, h) => {
  speckle(9000, 3)(c, w, h)
  const r = seeded(11)
  c.lineWidth = 0.7
  for (let i = 0; i < 700; i++) {
    const x = r() * w,
      y = r() * h,
      a = r() * TAU,
      l = 4 + r() * 12
    c.strokeStyle = r() > 0.5 ? 'rgba(170,170,170,.35)' : 'rgba(80,80,80,.35)'
    c.beginPath()
    c.moveTo(x, y)
    c.quadraticCurveTo(x + cos(a) * l * 0.5 + r() * 4, y + sin(a) * l * 0.5, x + cos(a) * l, y + sin(a) * l)
    c.stroke()
  }
}
const std = (key, params) => once('mat:' + key, () => new T.MeshStandardMaterial({ vertexColors: true, ...(typeof params === 'function' ? params() : params) }))
const phys = (key, params) => once('mat:' + key, () => new T.MeshPhysicalMaterial({ vertexColors: true, ...(typeof params === 'function' ? params() : params) }))
const photo = (key, name, params) => once('mat:' + key, () => surface(name, { vertexColors: true, ...params }))
// How the glaze has aged: matt where fingers and the washing-up have been, crazed, with spoon marks inside.
const dulled = () => once('mat:bluecup dull', () => {
  const t = drawn('bluecupdull', 512, 256, (c, w, h) => {
    const r = seeded(31)
    c.fillStyle = 'rgb(0,72,0)', c.fillRect(0, 0, w, h)
    for (let i = 0; i < 46; i++) { const x = r() * w, y = r() * h, q = 12 + r() * 40, g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, `rgba(0,${r() > 0.35 ? 190 : 38},0,.55)`), g.addColorStop(1, 'rgba(0,120,0,0)'), (c.fillStyle = g), c.fillRect(x - q, y - q, q * 2, q * 2) }
    for (const y of [0, h - 26]) (c.fillStyle = 'rgba(0,205,0,.6)'), c.fillRect(0, y, w, 26)
    for (let i = 0; i < 150; i++) { const x = r() * w, y = r() * h; rule(c, x, y, x + (r() - 0.5) * 46, y + (r() - 0.5) * 14, 'rgba(0,225,0,.4)', 0.7) }
  })
  t.colorSpace = T.NoColorSpace, t.wrapS = T.RepeatWrapping
  return t
})
const glaze = () => phys('glaze', () => ({ color: 0xdedad2, roughness: 0.95, roughnessMap: dulled(), clearcoat: 0.45, clearcoatRoughness: 0.5, clearcoatRoughnessMap: dulled() }))
const steel = () => std('steel', () => ({ color: 0xc9ccd0, metalness: 1, roughness: 0.3, roughnessMap: null, bumpMap: relief('scratch', 256, scratches, 2), bumpScale: 0.12, side: T.DoubleSide }))
const dullSteel = () => std('dullsteel', () => ({ color: 0xb4b8bb, metalness: 0.55, roughness: 0.95, roughnessMap: dulled(), bumpMap: relief('scratch', 256, scratches, 2), bumpScale: 0.3, side: T.DoubleSide }))
const brass = () => std('brass', () => ({ color: 0xd8b062, metalness: 1, roughness: 0.32, bumpMap: relief('scratch', 256, scratches, 2), bumpScale: 0.15, side: T.DoubleSide }))
const matte = () => std('matte', { roughness: 0.85, side: T.DoubleSide })
const gloss = () => std('gloss', { roughness: 0.38, side: T.DoubleSide })
const plastic = () => std('plastic', () => ({ roughness: 0.42, bumpMap: relief('pebble', 256, speckle(12000, 8, 100, 160), 6), bumpScale: 0.12 }))
const varnish = (key = 'varnish', tint = 0xffffff, u = 1, v = u) => once('mat:' + key, () => {
  const s = surface('oak', { u, v, tint, rough: 0.6, normal: 0.5 })
  return new T.MeshPhysicalMaterial({ map: s.map, normalMap: s.normalMap, normalScale: s.normalScale, roughnessMap: s.roughnessMap, roughness: 0.6, color: tint, clearcoat: 0.6, clearcoatRoughness: 0.22, vertexColors: true, side: T.DoubleSide })
})
/** Clear glass: thin shell seen mostly by its reflections. It casts no solid shadow over what it holds. */
const glass = (key = 'glass', color = 0xdfeeee, opacity = 0.2, order = 3, haze = 0.22) =>
  once('mat:' + key, () => {
    const m = new T.MeshPhysicalMaterial({ color, roughness: 0.04, transparent: true, opacity, envMapIntensity: 2.2, clearcoat: 1, clearcoatRoughness: 0.02, specularIntensity: 1, depthWrite: false, vertexColors: true })
    // Glass is denser to the eye where it turns away: edges read, the middle clears.
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float rimGlass = pow( 1.0 - abs( dot( normalize( vViewPosition ), normal ) ), 2.2 );\n diffuseColor.a = clamp( diffuseColor.a + rimGlass * 0.62 + max( max( outgoingLight.r, outgoingLight.g ), outgoingLight.b ) * ' + haze.toFixed(3) + ' - 0.05, 0.0, 1.0 );\n#include <opaque_fragment>')
    }
    m.customProgramCacheKey = () => 'keepsake-glass' + haze
    m.userData.clear = order
    return m
  })
function scratches(c, w, h) {
  const r = seeded(21)
  c.fillStyle = '#808080'
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < 260; i++) {
    c.strokeStyle = `rgba(${r() > 0.5 ? 150 : 100},${r() > 0.5 ? 150 : 100},120,${0.1 + r() * 0.35})`
    c.lineWidth = 0.4 + r() * 0.7
    const x = r() * w,
      y = r() * h,
      a = r() * TAU,
      l = 8 + r() * 50
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + cos(a) * l, y + sin(a) * l)
    c.stroke()
  }
}
const cloth = (key, name, params, more) => once('mat:' + key, () => {
  const s = surface(name, { plain: true, ...params })
  return new T.MeshPhysicalMaterial({ map: params.map ?? s.map, normalMap: s.normalMap, normalScale: s.normalScale, roughnessMap: s.roughnessMap, roughness: 1, color: params.tint ?? 0xffffff, sheen: 0.1, sheenRoughness: 0.7, sheenColor: 0xffffff, vertexColors: true, side: T.DoubleSide, ...more })
})
/** A drawing as a colour texture. */
const drawn = (key, w, h, draw) =>
  once('draw:' + key, () => {
    const t = paint(w, h, draw)
    t.anisotropy = 8
    repaints(t, draw)
    return t
  })

// ---------- handwriting: a single-stroke alphabet, so it looks the same on every machine ----------
// Units: baseline 0, x-height 5, ascender 10. "x,y" joins smoothly, "x,y^" turns a corner, "|" lifts the pen.
const STROKES = {
  a: [5.4, '4.2,4.2 2.5,5 .7,3.6 .6,1.2 2,.1 3.8,1.6 4.3,4.6^ 4.2,1.4 4.8,.1 5.6,.5'],
  b: [5, '.8,10^ .7,.4^ 1,3.6 2.6,4.8 4.2,3.2 3.6,.6 1.8,.1 .7,1'],
  c: [4.6, '4,4 2.6,5 .8,3.6 .8,1.2 2.2,.1 4.2,1'],
  d: [5.6, '4.2,4 2.4,4.9 .7,3.4 .7,1 2,.1 3.8,1.4 4.4,5 4.5,10^ 4.4,1.2 5.2,.2'],
  e: [4.8, '.8,2.4 3,2.8 4,3.8 2.8,5 1,3.8 .7,1.4 2.2,.1 4.4,1.2'],
  f: [3.5, '3.6,9 2.4,10 1.6,8.4 1.5,0|.2,4.8 3.2,5'],
  g: [5.2, '4.2,4.2 2.5,5 .8,3.6 .8,1.4 2.2,.4 3.8,1.8 4.3,4.8^ 4.2,-2 2.8,-4 .8,-3'],
  h: [5, '.8,10^ .7,.1^ 1.2,3.4 2.8,4.9 3.9,3.4 3.9,.2'],
  i: [2.3, '.9,4.8^ .9,1 1.6,.1|1,7 1.2,7.1'],
  j: [2.6, '1.6,4.8^ 1.6,-2.4 .6,-3.8 -.6,-3|1.7,7 1.9,7.1'],
  k: [4.5, '.8,10^ .7,.1|3.6,4.8^ .9,2.2^ 3.9,.1'],
  l: [2.3, '.9,10^ .8,1.2 1.7,.1'],
  m: [6.9, '.7,4.8^ .7,.1^ 1.2,3.6 2.4,4.9 3.1,3.6 3.1,.1^ 3.6,3.6 4.8,4.9 5.6,3.6 5.7,.1'],
  n: [4.9, '.7,4.8^ .7,.1^ 1.2,3.6 2.7,4.9 3.7,3.6 3.8,.1'],
  o: [5, '2.6,5 .8,3.7 .7,1.4 2.2,.1 4,1.2 4.2,3.6 2.6,5 2.2,4.8'],
  p: [5, '.8,4.8^ .7,-4^ .8,3.4 2.4,4.9 4.1,3.6 3.8,1 2,.1 .8,1'],
  q: [5.2, '4.2,4.2 2.5,5 .8,3.6 .8,1.4 2.2,.4 3.8,1.8 4.3,4.8^ 4.2,-4 5,-3.2'],
  r: [3.5, '.8,4.8^ .8,.1^ 1,3 2,4.7 3.2,4.6'],
  s: [4.3, '3.6,4.3 2.2,5 1,4 2.2,2.7 3.6,1.4 2.4,.1 .6,.8'],
  t: [3.7, '1.7,8^ 1.6,1.2 2.6,.1 3.4,.6|.3,5.2 3.2,5.4'],
  u: [5, '.7,4.8 .7,1.4 1.8,.1 3.4,1.4 3.9,4.8^ 3.9,1 4.6,.1'],
  v: [4.2, '.4,4.8^ 2,.1^ 3.7,4.9'],
  w: [5.9, '.4,4.8^ 1.6,.1^ 2.9,4^ 4.1,.1^ 5.4,4.9'],
  x: [4.2, '.5,4.8^ 3.7,.1|3.6,4.9^ .4,0'],
  y: [4.7, '.6,4.8 .8,2 2,1.4 3.6,2.6 4,4.8^ 3.7,-1.6 2.2,-4 .6,-3'],
  z: [4.4, '.5,4.7^ 3.7,4.8^ .5,.1^ 3.9,.2'],
  A: [6, '.3,0^ 3,9.5^ 5.6,0|1.3,3.4 4.7,3.5'],
  B: [5.6, '.9,9.4^ .8,0|.6,9.2 3.6,9.2 4.2,7 1,5.1^ 4.4,4.4 4.6,1.2 .6,.1'],
  C: [5.8, '5,8 3.2,9.5 1,7.2 .8,2.4 2.8,0 5.2,1.4'],
  D: [6.2, '.9,9.3^ .8,.1|.4,9.3 3.8,8.8 5.4,5 4,.8 .5,0'],
  E: [5.4, '4.6,9.3^ .9,9.3^ .8,.1^ 4.8,.2|.9,5 3.8,5.1'],
  F: [5, '4.6,9.3^ .9,9.3^ .8,0|.9,5 3.6,5.1'],
  G: [6.2, '5,8 3.2,9.5 1,7.2 .8,2.4 2.8,0 5,1.6 5.2,4.2^ 3.2,4.2'],
  H: [6, '.8,9.4^ .8,0|5,9.5^ 5,0|.8,4.8 5,5'],
  I: [2.4, '1.1,9.4^ 1,0'],
  J: [4.2, '3.2,9.4^ 3.2,2 2,0 .3,1.4'],
  K: [5.4, '.9,9.4^ .8,0|4.8,9.4^ .9,4.4^ 5,0'],
  L: [4.9, '.9,9.4^ .8,.1^ 4.4,.2'],
  M: [7, '.6,0^ 1,9.4^ 3.4,3^ 5.8,9.4^ 6.3,0'],
  N: [6, '.8,0^ .8,9.4^ 5,0^ 5.1,9.5'],
  O: [6.4, '3.2,9.5 1,7.4 .8,2.4 3,0 5.4,2.4 5.4,7 3.2,9.5'],
  P: [5.2, '.9,9.4^ .8,0|.5,9.2 3.8,9.2 4.6,7 3.4,4.9 .9,4.6'],
  Q: [6.6, '3.2,9.5 1,7.4 .8,2.4 3,0 5.4,2.4 5.4,7 3.2,9.5|3.8,2.4 6,-.6'],
  R: [5.7, '.9,9.4^ .8,0|.5,9.2 3.8,9.2 4.6,7 3.4,4.9 .9,4.6^ 5,0'],
  S: [5.4, '4.6,8.2 2.8,9.5 1,7.6 2.8,5 4.8,2.6 2.8,0 .5,1.4'],
  T: [5.4, '.2,9.3 5.6,9.4|2.9,9.3^ 2.8,0'],
  U: [5.8, '.8,9.4^ .8,2.4 2.8,0 4.9,2.4 5,9.5'],
  V: [5.4, '.3,9.4^ 2.8,0^ 5.4,9.5'],
  W: [7.4, '.3,9.4^ 1.9,0^ 3.7,7^ 5.5,0^ 7.2,9.5'],
  X: [5.4, '.5,9.4^ 5,0|4.9,9.5^ .4,0'],
  Y: [5, '.3,9.4^ 2.7,4.8^ 5.1,9.5|2.7,4.8^ 2.6,0'],
  Z: [5.6, '.5,9.2^ 5,9.4^ .5,.1^ 5.2,.2'],
  0: [5, '2.5,9 .8,6.6 .8,2.4 2.4,0 4.2,2.4 4.2,6.6 2.5,9'],
  1: [3.7, '1,7^ 2.4,9^ 2.4,0'],
  2: [5, '.8,7.2 2.4,9 4.1,7 .6,.1^ 4.5,.2'],
  3: [5, '.8,8 2.6,9 4,7.2 2,4.9^ 4.4,3 2.6,0 .6,1'],
  4: [5.2, '3.4,0^ 3.4,9^ .5,3^ 4.8,3.1'],
  5: [5, '4.2,9^ 1.2,8.9^ 1,5^ 3,5.6 4.4,3 2.6,0 .6,.8'],
  6: [5, '3.8,8.8 1.4,6 .8,2.2 2.6,0 4.2,2 2.8,4.6 .9,2.8'],
  7: [4.8, '.6,8.9^ 4.4,9^ 1.8,0'],
  8: [5, '2.6,4.8 1,6.8 2.6,9 4.2,6.8 2.6,4.8 .8,2.4 2.6,0 4.4,2.4 2.6,4.8'],
  9: [5, '4.1,6.6 2.6,4.6 .9,6.6 2.4,9 4.1,6.6^ 3.6,0'],
  '.': [2.2, '1,.1 1.2,.3'],
  ',': [2.2, '1.1,.4 .6,-1.6'],
  '’': [1.8, '1.2,9.6 .7,7.8'],
  "'": [1.8, '1.2,9.6 .7,7.8'],
  '“': [3.2, '.6,7.8 1.1,9.6|1.8,7.8 2.3,9.6'],
  '”': [3.2, '1.1,9.6 .6,7.8|2.3,9.6 1.8,7.8'],
  '!': [2.2, '1,9.5^ .9,2.6|.9,.1 1.1,.3'],
  '?': [4.4, '.6,7.6 2.2,9.4 3.8,7.4 2,4.6 1.9,2.6|1.9,.1 2.1,.3'],
  '-': [3.4, '.6,3.4 2.8,3.5'],
  '—': [7, '.4,3.4 6.4,3.7'],
  ':': [2.2, '1,.2 1.2,.4|1,3.8 1.2,4'],
  '/': [3.6, '.2,-.6 3.4,9.6'],
  '+': [5, '.6,4 4.4,4.1|2.5,6 2.5,2'],
  '=': [5, '.6,5 4.4,5.1|.6,3 4.4,3.1'],
  '&': [5.6, '5,0^ 1.4,6.6 2.6,9 3.8,7 .8,3 2,0 5,3.4'],
  '✓': [6, '.4,4^ 2,.4^ 6,9'],
}
// Accented letters are the plain letter and its mark, so every Latin language is written by the same hand.
const MARKS = { '\u0300': '3.6,6.6 2.2,8.2', '\u0301': '2.2,6.6 3.6,8.2', '\u0302': '1.6,6.8 2.6,8.1 3.6,6.8', '\u0303': '1.5,7 2.2,7.6 3,7.1 3.7,7.7', '\u0308': '1.8,7.3 1.9,7.5|3.3,7.3 3.4,7.5', '\u030b': '1.6,6.6 2.6,8.2|3,6.6 4,8.2', '\u0327': '2.4,0 2,-1.1 2.8,-1.4 1.8,-1.9' }
const FLIPPED = { '¿': '?', '¡': '!' }
const parts = (ch) => {
  const [base, mark] = (FLIPPED[ch] ?? ch).normalize('NFD')
  return STROKES[base] && (!mark || MARKS[mark]) ? [base, mark] : null
}
const glyphs = {}
function glyph(ch) {
  return (glyphs[ch] ??= (() => {
    const [base, mark] = parts(ch) ?? ['-'],
      [w, s] = STROKES[base],
      // Capitals stand taller, so their marks sit higher.
      high = mark && mark !== '\u0327' && /[A-Z]/.test(base) ? 3 : 0
    const above = MARKS[mark]?.replace(/,(-?[\d.]+)/g, (_, y) => ',' + (+y + high))
    const lines = (s + (above ? '|' + above : '')).split('|').map((stroke) => {
      const runs = [[]]
      for (const tok of stroke.split(' ')) {
        const p = tok.replace('^', '').split(',').map(Number)
        runs.at(-1).push(p)
        if (tok.endsWith('^')) runs.push([p])
      }
      const line = []
      for (const r of runs)
        if (r.length > 1) {
          const n = r.length > 2 ? r.length * 5 : 5
          const c = new T.SplineCurve(r.map((p) => new T.Vector2(...p)))
          for (let i = line.length ? 1 : 0; i <= n; i++) line.push(c.getPoint(i / n))
        }
      return FLIPPED[ch] ? line.map((p) => new T.Vector2(w - p.x, 7 - p.y)) : line
    })
    return { w, lines }
  })())
}
const handWidth = (text, size) => [...text].reduce((w, c) => w + (c === ' ' ? 3.4 : glyph(c).w + (/[A-Z]/.test(c) ? 1 : 0)), 0) * (size / 10)
/** Write by hand at (x, baseline y). `size` is the capital height in pixels. Wraps at `wrap` pixels; returns the next baseline. */
function hand(c, text, x, y, size, { ink = '#22305e', weight = 0.1, slant = 0.14, wobble = 1, wrap = 1e9, line = 1.75, seed = 1, rise = 0, soft = 0.9, align } = {}) {
  // French spacing marks are spaces to the hand.
  text = t(text).replaceAll('œ', 'oe').replace(/[\u00a0\u202f]/g, ' ')
  // Scripts the hand has no strokes for are set in the reader's own system font.
  if ([...text].some((ch) => !/\s/.test(ch) && !STROKES[ch] && !parts(ch))) {
    c.save()
    const width = wrap < 1e9 ? wrap : 0
    let px = size * 1.25
    // These letters run wider than the strokes, so a long note is set smaller until its last line is on the surface.
    if (width && c.getTransform().isIdentity)
      for (c.font = `${px}px ${SERIF}`; px > size * 0.5 && y + (wrapped(c, text, width).length - 0.7) * px * 1.35 > c.canvas.height; c.font = `${px}px ${SERIF}`) px *= 0.94
    const after = print(c, text, x, y, px, { font: SERIF, ink, align: align === 'centre' ? 'center' : 'left', wrap: width })
    c.restore()
    return after + size * (line - 1.6875)
  }
  // A translation that runs longer than the page is written smaller.
  if (wrap < 1e9 && c.getTransform().isIdentity)
    for (const least = size * 0.6; size > least && y + (text.split('\n').reduce((n, para) => n + Math.ceil(handWidth(para, size) / (wrap * 0.92)), 0) - 1) * size * line + size * 0.4 > c.canvas.height; ) size *= 0.95
  else if (wrap >= 1e9 && c.getTransform().isIdentity) {
    const room = (align === 'centre' ? 2 * Math.min(x, c.canvas.width - x) : c.canvas.width - x) - size * 0.3,
      wide = handWidth(text, size)
    if (room > 0 && wide > room) size *= room / wide
  }
  const r = seeded(seed + seedOf(text)),
    s = size / 10
  c.save()
  c.lineCap = c.lineJoin = 'round'
  c.strokeStyle = ink
  const lines = []
  for (const para of text.split('\n')) {
    let now = ''
    for (const word of para.split(' ')) {
      const next = now ? now + ' ' + word : word
      if (now && handWidth(next, size) > wrap) lines.push(now), (now = word)
      else now = next
    }
    lines.push(now)
  }
  for (const text of lines) {
    let px = align === 'centre' ? x - handWidth(text, size) / 2 : x + (r() - 0.5) * size * 0.25 * wobble
    let drift = 0
    for (const ch of text) {
      if (ch === ' ') {
        px += (3.1 + r() * 0.8) * s
        continue
      }
      const g = glyph(ch),
        k = 1 + (r() - 0.5) * 0.12 * wobble,
        tilt = slant + (r() - 0.5) * 0.09 * wobble
      drift += (r() - 0.5) * 0.35 * wobble - drift * 0.3
      const press = 0.85 + r() * 0.3,
        jx = r() * 9,
        base = y + (px - x) * rise
      for (const l of g.lines) {
        let a
        for (let i = 0; i < l.length; i++) {
          const nx = noise(jx + i * 0.23, 3) * 0.28 * wobble,
            ny = noise(jx + i * 0.23, 7) * 0.28 * wobble,
            Y = l[i].y * k + ny + drift
          const b = [px + (l[i].x * k + nx + Y * tilt) * s, base - Y * s]
          if (a) {
            const down = (b[1] - a[1]) / (hypot(b[0] - a[0], b[1] - a[1]) + 1e-6)
            c.globalAlpha = soft * (0.86 + 0.14 * press)
            c.lineWidth = max(0.7, size * weight * 1.35 * press * (0.82 + 0.3 * down))
            c.beginPath()
            c.moveTo(...a)
            c.lineTo(...b)
            c.stroke()
          }
          a = b
        }
      }
      px += (g.w * k * 0.98 + (/[A-Z]/.test(ch) ? 1 : 0)) * s
    }
    y += size * line
  }
  c.restore()
  return y
}
const SERIF = '"Liberation Serif", "Times New Roman", Georgia, serif',
  SANS = '"Liberation Sans", Arial, Helvetica, sans-serif',
  MONO = '"Liberation Mono", "Courier New", monospace'
function print(c, text, x, y, size, { font = SANS, bold = '', ink = '#26262a', align = 'left', space = 0, wrap, max } = {}) {
  c.font = `${bold} ${size}px ${font}`
  c.fillStyle = ink
  c.textAlign = align
  c.letterSpacing = space + 'px'
  text = t(text)
  // A label without a width still stays on its surface.
  if (!wrap) {
    // Room left across the surface; turned lettering draws at full width.
    const { a, b, c: skew, e } = c.getTransform(),
      at = a * x + e,
      room = (align === 'center' ? 2 * Math.min(at, c.canvas.width - at) : align === 'right' ? at : c.canvas.width - at) / a - 4
    return c.fillText(text, x, y, max ?? (!b && !skew && a > 0 && room > 0 ? room : undefined)), y + size * 1.35
  }
  for (const line of wrapped(c, text, wrap)) c.fillText(line, x, y, max), (y += size * 1.35)
  return y
}
/** Lines no wider than `wrap`. Chinese and Japanese break between characters,
    the rest between words; Latin names stay whole, and closing punctuation
    never opens a line. */
function wrapped(c, text, wrap) {
  const cjk = /[\u3040-\u30ff\u4e00-\u9fff]/.test(text),
    gap = cjk ? '' : ' ',
    lines = []
  for (const para of text.split('\n')) {
    let now = ''
    for (const w of cjk ? (para.match(/(?:[A-Za-z0-9’'-]+|.)[。、，！？：；」』）]*/gu) ?? []) : para.split(' ')) {
      if (now && c.measureText(now + gap + w).width > wrap) lines.push(now), (now = w)
      else now = now ? now + gap + w : w
    }
    lines.push(now)
  }
  return lines
}
const rule = (c, x, y, x2, y2 = y, ink = '#8a8a90', w = 1) => {
  c.strokeStyle = ink
  c.lineWidth = w
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(x2, y2)
  c.stroke()
}
// Read the quotation out of the reader's own language, whichever marks it uses.
const quoted = (s) => [...t(s).matchAll(/[“„«「]\s?([^“„”»」]*?)\s?[“”»」]/g)].map((m) => m[1])

// ---------- paper ----------
/** Paper ground: warm mottling, handled edges, faint fibres. */
function stock(c, w, h, base = '#f3ecdc', seed = 1, age = 1) {
  const r = seeded(seed)
  c.fillStyle = base
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < 26; i++) {
    const x = r() * w,
      y = r() * h,
      R = (0.1 + r() * 0.35) * w,
      g = c.createRadialGradient(x, y, 0, x, y, R)
    g.addColorStop(0, r() > 0.5 ? `rgba(150,110,50,${0.035 * age})` : 'rgba(255,255,255,.05)')
    g.addColorStop(1, 'rgba(150,110,50,0)')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
  }
  const e = 0.035 * w
  for (const [x, y, X, Y] of [
    [0, 0, e, 0],
    [w, 0, w - e, 0],
    [0, 0, 0, e],
    [0, h, 0, h - e],
  ]) {
    const g = c.createLinearGradient(x, y, X, Y)
    g.addColorStop(0, `rgba(110,78,36,${0.3 * age})`)
    g.addColorStop(1, 'rgba(120,86,40,0)')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
  }
  for (let i = 0; i < 1400; i++) {
    c.fillStyle = r() > 0.5 ? 'rgba(110,84,50,.13)' : 'rgba(255,255,255,.16)'
    c.fillRect(r() * w, r() * h, 1 + r() * 3, 1)
  }
  // Longer threads of pulp, lying every way.
  c.lineWidth = 1
  for (let i = 0; i < 90; i++) {
    const x = r() * w, y = r() * h, a = r() * TAU, l = 0.008 * w * (1 + r() * 2)
    c.strokeStyle = r() > 0.4 ? 'rgba(96,70,40,.2)' : 'rgba(255,255,255,.4)'
    c.beginPath(), c.moveTo(x, y), c.quadraticCurveTo(x + cos(a) * l, y + sin(a) * l, x + cos(a + 0.7) * l * 2, y + sin(a + 0.7) * l * 2), c.stroke()
  }
}
function creases(c, w, h, across = [], down = []) {
  const line = (x, y, X, Y, dx, dy) => {
    for (const [o, ink] of [
      [-1.6, 'rgba(70,50,24,.34)'],
      [0, 'rgba(255,255,255,.5)'],
      [1.6, 'rgba(70,50,24,.13)'],
    ])
      rule(c, x + o * dx, y + o * dy, X + o * dx, Y + o * dy, ink, 1.5)
    for (const side of [-1, 1]) {
      const g = c.createLinearGradient(x, y, x + dx * side * 26, y + dy * side * 26)
      g.addColorStop(0, `rgba(80,58,30,${side < 0 ? 0.26 : 0.09})`)
      g.addColorStop(1, 'rgba(80,58,30,0)')
      c.fillStyle = g
      dx ? c.fillRect(min(x, x + dx * side * 26), 0, 26, h) : c.fillRect(0, min(y, y + side * 26), w, 26)
    }
  }
  for (const v of across) line(0, v * h, w, v * h, 0, 1)
  for (const u of down) line(u * w, 0, u * w, h, 1, 0)
}
// Paper gives back about two thirds of the light at most, so a lamp or a screen close by never bleaches what is written on it;
// laid over itself once, the ink goes darker than the sheet does.
const PAPER = 0xd6cfc2
const inked = (draw) => (c, w, h) => {
  draw(c, w, h)
  c.save()
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.globalCompositeOperation = 'multiply'
  c.globalAlpha = 0.75
  c.drawImage(c.canvas, 0, 0)
  c.restore()
}
const page = (key, w, h, draw, side = T.FrontSide, more = {}) =>
  once('page:' + key + side, () => new T.MeshStandardMaterial({ color: PAPER, map: drawn(key, w, h, inked(draw)), roughness: 0.94, bumpMap: relief('fibre', 256, fibres, 3), bumpScale: 0.7, vertexColors: true, side, ...more }))
const plainPage = (base = '#efe7d6') => page('blank' + base, 256, 256, (c, w, h) => stock(c, w, h, base, 5, 0.7), T.BackSide)
/** A sheet lying on the table, its top edge toward -z. Folds spring it up a little; corners curl. */
function sheet(w, h, { across = [], down = [], spring = 0.006, curl = 0.006, seed = 1, nx = 28, ny = 40, wave = 0.0012 } = {}) {
  const g = new T.PlaneGeometry(w, h, nx, ny).rotateX(-PI / 2)
  const lift = (t, folds) => {
    // Panels between folds tilt alternately away from flat, as a letter does once opened.
    const at = [0, ...folds, 1]
    let y = 0
    for (let i = 0; i < at.length - 1; i++)
      if (t <= at[i + 1] || i === at.length - 2) {
        const k = (t - at[i]) / (at[i + 1] - at[i])
        if (i === 0) y = (1 - k) * 1
        else if (i === at.length - 2) y = k * 0.8
        else y = sin(k * PI) * 0.28
        break
      }
    return y
  }
  bend(
    g,
    (p) => {
      const u = p.x / w + 0.5,
        v = p.z / h + 0.5
      let y = 0.0006
      if (across.length) y += lift(v, across) * spring
      if (down.length) y += lift(u, down) * spring
      const cu = max(0, abs(u - 0.5) * 2 - 0.45) / 0.55,
        cv = max(0, abs(v - 0.5) * 2 - 0.45) / 0.55
      const corner = noise((u > 0.5) * 7 + 0.5, (v > 0.5) * 5 + 0.5, seed) * 0.5 + 0.7
      y += curl * corner * (cu * cu * cv * cv * 1.2 + cu * cu * 0.22)
      y += (noise(u * 2.6 + seed, v * 2.6) + 1) * wave
      p.y += y
    },
    false,
  )
  return g
}
/** Put a two-sided sheet into a kit. */
function lay(k, mat, w, h, opts = {}, place = {}, back) {
  const g = sheet(w, h, opts)
  k.put(mat, g, place)
  k.put(back ?? plainPage(), g, place)
}
/** A pad or stack of sheets as one block with slightly uneven edges. */
function sheaf(k, w, h, n, seed = 1, pitch = 0.0005, base = 0xefe8d8) {
  const r = seeded(seed)
  for (let i = 0; i < n; i++) k.put(matte(), box(w, pitch * 0.8, h, 0.0001, 1), { at: [(r() - 0.5) * 0.003, pitch * (i + 0.5), (r() - 0.5) * 0.003], turn: [0, (r() - 0.5) * 0.016, 0], hue: blend(base, 0xb9ab90, r() * 0.35) })
  return pitch * n
}
function stamp(c, x, y, w, h, seed, tint = '#a8433a') {
  const r = seeded(seed)
  c.save()
  c.translate(x, y)
  c.fillStyle = '#fbf7ec'
  c.fillRect(0, 0, w, h)
  c.fillStyle = 'rgba(120,90,50,.55)'
  for (let i = 0; i <= 11; i++) for (const [a, b] of [[(i / 11) * w, 0], [(i / 11) * w, h], [0, (i / 11) * h], [w, (i / 11) * h]]) c.beginPath(), c.arc(a, b, w * 0.022, 0, TAU), c.fill()
  c.fillStyle = tint
  c.fillRect(w * 0.09, h * 0.08, w * 0.82, h * 0.84)
  c.fillStyle = 'rgba(255,244,220,.85)'
  c.beginPath()
  c.arc(w * 0.66, h * 0.32, w * 0.13, 0, TAU)
  c.fill()
  c.fillStyle = 'rgba(30,40,40,.4)'
  c.beginPath()
  c.moveTo(w * 0.09, h * 0.92)
  for (let i = 0; i <= 12; i++) c.lineTo(w * (0.09 + (i / 12) * 0.82), h * (0.66 - abs(sin(i * 0.9 + seed)) * 0.16 - r() * 0.03))
  c.lineTo(w * 0.91, h * 0.92)
  c.fill()
  print(c, String(20 + (seed % 7) * 10), w * 0.15, h * 0.27, h * 0.17, { font: SERIF, bold: 'bold', ink: '#fff6e2' })
  c.restore()
}
function postmark(c, x, y, r, text = '') {
  c.save()
  c.globalAlpha = 0.62
  c.strokeStyle = '#2d2d38'
  c.lineWidth = 2.2
  for (const R of [r, r * 0.68]) c.beginPath(), c.arc(x, y, R, 0, TAU), c.stroke()
  print(c, text, x, y + r * 0.12, r * 0.34, { align: 'center', bold: 'bold', ink: '#2d2d38' })
  for (let i = 0; i < 5; i++) {
    c.beginPath()
    for (let t = 0; t <= 20; t++) c.lineTo(x + r * 1.1 + t * r * 0.11, y - r * 0.6 + i * r * 0.3 + sin(t * 0.9) * r * 0.07)
    c.stroke()
  }
  c.restore()
}
/** A closed envelope with real thickness; `front` draws the address side, uppermost. */
const plainEdge = () => std('paperedge', { roughness: 0.95, side: T.DoubleSide })
function envelope(k, key, w, h, front, { base = '#efe4cc', fat = 0.0035, at = [0, 0, 0], turn = 0, flapUp, loose = 0, bow = 0.0045, px = 900 } = {}) {
  const H = Math.round((px * h) / w)
  // Paper that has been carried: it lifts a little at two corners, and dips where a thumb held it.
  // And two soft creases across it, from a pocket.
  const fold = (d, q) => Math.max(0, 1 - abs(d) / q)
  const pressed = [[0.13, 0.16], [-0.24, -0.1]]
  const lift = (x, z) => pressed.reduce((y, [c, s], i) => y + (i ? 0.0009 : 0.0016) * fold(x / w - c - (z / h) * s, 0.09), 0) + bow * ((x / w) * 2 + (z / h) * 0.7) ** 2 * 0.5 + bow * 0.5 * exp(-(((x + w * 0.42) / (w * 0.09)) ** 2) - ((z - h * 0.4) / (h * 0.2)) ** 2)
  const pillow = (sign) =>
    bend(
      new T.PlaneGeometry(w, h, 30, 20).rotateX(-PI / 2 * sign),
      (p) => {
        const u = abs(p.x / w) * 2,
          v = abs(p.z / h) * 2
        p.y = fat * 0.5 + sign * (fat * 0.5 * (1 - u ** 6) * (1 - v ** 6) + 0.0001) + (flapUp ? 0 : 0.0006 * noise(p.x * 30, p.z * 30, 2)) + sign * 0.0005 + lift(p.x, p.z)
      },
      false,
    )
  const place = { at, turn: [0, turn, 0] }
  const creased = (draw) => (c, W, HH) => {
    draw(c, W, HH)
    for (const [i, [q, s]] of pressed.entries())
      for (const [o, ink] of [[-1.4, 'rgba(92,66,32,' + (i ? 0.13 : 0.22) + ')'], [1.2, 'rgba(255,252,240,.4)']]) rule(c, W * (0.5 + q - s / 2) + o, 0, W * (0.5 + q + s / 2) + o, HH, ink, 1.8)
  }
  // The flap: paper with a thickness, creased hard where it folds, straight-sided to a blunt tip, gum along its two edges.
  const flapPaper = (inside) => page('flap' + base + inside, 384, 256, (c, W, HH) => {
    stock(c, W, HH, base, 4, 1)
    const g = c.createLinearGradient(0, 0, 0, HH * 0.16)
    g.addColorStop(0, 'rgba(70,48,20,.42)'), g.addColorStop(0.3, 'rgba(110,80,40,.16)'), g.addColorStop(1, 'rgba(110,80,40,0)')
    c.fillStyle = g, c.fillRect(0, 0, W, HH)
    if (!inside) return
    for (const x of [0, W]) {
      const e = c.createLinearGradient(x, 0, x ? W - 58 : 58, 0)
      for (const [q, a] of [[0, 0.1], [0.12, 0.34], [0.62, 0.3], [0.72, 0]]) e.addColorStop(q, `rgba(168,140,84,${a})`)
      c.fillStyle = e, c.fillRect(0, 0, W, HH)
    }
    rule(c, W * 0.2, HH * 0.5, W * 0.82, HH * 0.44, 'rgba(92,66,32,.16)', 2)
  }, T.DoubleSide)
  const flapped = (rise, reach) => {
    const long = h * reach, thick = 0.0005
    const shape = (o) => (a, b) => {
      const half = (w / 2 - 0.001) * (1 - b * 0.8) * (b > 0.94 ? Math.sqrt(1 - ((b - 0.94) / 0.075) ** 2) : 1), x = (a - 0.5) * 2 * half
      // Up out of the crease within a few millimetres, then all but flat, with one slight bend halfway.
      const s = b * long, y = rise * (Math.min(s, 0.004) * 1.5 + Math.max(0, Math.min(s, long * 0.5) - 0.004) * 0.62 + Math.max(0, s - long * 0.5) * 0.36), z = Math.sqrt(Math.max(0, 1 - (rise * 0.6) ** 2)) * s
      return [x, fat * 0.5 + o + y + 0.0012 * sin(a * PI) * b + lift(x, -h / 2) * (1 - b), -h / 2 - z]
    }
    k.put(flapPaper(1), skin(shape(thick), 24, 40), place)
    k.put(flapPaper(0), skin(shape(0), 24, 40), place)
    // Its cut edge, a hair paler than the face.
    k.put(plainEdge(), skin((u, v) => { const t = v * 2, side = t < 1 ? 0 : 1, b = t < 1 ? t : 2 - t; return shape(u * thick)(side, b) }, 1, 80), { ...place, hue: base })
  }
  const seams = (c, W, HH) => {
    stock(c, W, HH, base, 9, 1)
    const g = [
      [0, 0, W * 0.5, HH * 0.56, W, 0],
      [0, HH, W * 0.5, HH * 0.46, W, HH],
    ]
    for (const p of g.reverse()) {
      c.save()
      c.shadowColor = 'rgba(60,40,16,.55)'
      c.shadowBlur = 9
      c.fillStyle = base
      c.beginPath()
      c.moveTo(p[0], p[1])
      c.lineTo(p[2], p[3])
      c.lineTo(p[4], p[5])
      c.fill()
      c.restore()
    }
  }
  if (flapUp) {
    // Address side down, flap open and never sealed.
    k.put(page(key + 'back', 640, Math.round((640 * h) / w), seams), pillow(1), place)
    k.put(page(key, px, H, front), pillow(-1), place)
    flapped(0.5, 0.52)
  } else {
    k.put(page(key, px, H, creased(front)), pillow(1), place)
    k.put(page(key.split(':')[0] + 'back' + base, 512, Math.round((512 * h) / w), seams), pillow(-1), place)
    // The cut edges of the two sheets, seen from the side.
    const rim = Array.from({ length: 97 }, (_, i) => { const t = (i / 96) * 4, f = t % 1, q = [[f - 0.5, -0.5], [0.5, f - 0.5], [0.5 - f, 0.5], [-0.5, 0.5 - f]][floor(t) % 4]; return [q[0] * w, q[1] * h] })
    k.put(plainEdge(), skin((u, v) => { const [x, z] = rim[Math.round(v * 96)]; return [x, fat * 0.5 + (u - 0.5) * 0.0013 + 0.0006 * noise(x * 30, z * 30, 2) * u + lift(x, z), z] }, 1, 96), { ...place, hue: base })
    // Never sealed: the flap stands open behind it, its gum still dull along the edge.
    if (loose) flapped(loose, 0.5)
  }
}
const inks = { blue: '#1a2a5c', black: '#1c1c24', pencil: '#5b5b60', red: '#a5362e', violet: '#5a3a78' }
const handRows = (c, rows, x, y, size, o = {}) => rows.reduce((Y, r) => hand(c, r, x, Y, size, o), y)

const fibre = (c, x, y, a, l) => (c.beginPath(), c.moveTo(x, y), c.lineTo(x + cos(a) * l, y + sin(a) * l), c.stroke())
function paperThing({ id, label = '', text = '', worn = false }) {
  const tag = id + ':' + seedOf(label + text)
  const letter = (key, draw, { w = 0.148, h = 0.21, yaw = 0.16, across = [0.5], down = [], base, seed = 2, spring = 0.012, curl = 0.011, px = 720 } = {}) => {
    const k = kit(yaw)
    lay(k, page(key, px, Math.round((px * h) / w), (c, W, H) => (stock(c, W, H, base, seed), draw(c, W, H), creases(c, W, H, across, down))), w, h, { across, down, seed, spring, curl }, {}, base && plainPage(base))
    return k
  }
  const has = (re) => re.test(label + ' ' + text)

  if (id === 'letter' && has(/unopened|your name on it/i)) {
    const k = kit(0.2)
    envelope(k, tag, 0.162, 0.114, (c, W, H) => {
      stock(c, W, H, '#e9e2ee', 6, 0.8)
      hand(c, 'Julia', W * 0.5, H * 0.6, H * 0.2, { ink: inks.violet, weight: 0.075, align: 'centre', slant: 0.24 })
      rule(c, W * 0.34, H * 0.7, W * 0.67, H * 0.69, 'rgba(90,58,120,.75)', 4)
    }, { base: '#e9e2ee', fat: 0.004 })
    return k.done()
  }
  if (id === 'purple') {
    // An address written in violet ink, by someone who enjoys her own handwriting.
    const k = kit(0.2)
    envelope(k, tag, 0.19, 0.13, (c, W, H) => {
      stock(c, W, H, '#cdb8e0', 6, 0.8)
      for (const [i, line] of ['For your birthday', 'not before the 9th', 'March'].entries()) hand(c, line, W * 0.3, H * (0.46 + i * 0.17), H * 0.13, { ink: inks.violet, weight: 0.075, slant: 0.24, seed: 4 + i })
      c.fillStyle = '#7b4fa0', c.fillRect(W * 0.83, H * 0.08, W * 0.11, H * 0.22), c.fillStyle = '#efe6f5', c.fillRect(W * 0.845, H * 0.1, W * 0.08, H * 0.17)
    }, { base: '#cdb8e0', fat: 0.005 })
    return k.done()
  }
  if (id === 'letter' && has(/stamped/i)) {
    const k = kit(0.2)
    envelope(k, tag, 0.22, 0.11, (c, W, H) => {
      stock(c, W, H, '#f1ead9', 6)
      stamp(c, W * 0.83, H * 0.09, W * 0.12, H * 0.3, 3, '#35606e')
      handRows(c, ['Karim', '14 Orchard Lane', 'Top floor'], W * 0.36, H * 0.5, H * 0.105, { ink: inks.black, weight: 0.085, line: 1.6 })
    }, { base: '#f1ead9', fat: 0.003, loose: 0.8 })
    return k.done()
  }
  if (id === 'letter' && has(/Karim/))
    return letter(tag, (c, W, H) => {
      const o = { ink: inks.black, wrap: W * 0.79, weight: 0.095, line: 1.75 }
      let y = hand(c, 'Karim —', W * 0.11, H * 0.12, H * 0.031, o)
      y = hand(c, 'I kept notes on everyone except you.', W * 0.11, y + 6, H * 0.031, o)
      y = hand(c, 'I would like to begin, if you will let me. There is no hurry.', W * 0.11, y + 10, H * 0.031, { ...o, seed: 4 })
      const across = y
      y = hand(c, 'I only ever wanted', W * 0.11, y + 10, H * 0.031, { ...o, seed: 8 })
      rule(c, W * 0.1, across + 3, W * 0.52, across - 4, inks.black, 3)
      y = hand(c, 'Tell me about the kite. I will not say a word.', W * 0.11, y + 6, H * 0.031, { ...o, seed: 5 })
      hand(c, 'Your father', W * 0.5, y + 34, H * 0.028, o)
    }, { across: [0.34, 0.67], w: 0.17, h: 0.24 }).done()
  if (id === 'letter')
    return letter(tag, (c, W, H) => {
      const o = { ink: inks.blue, wrap: W * 0.8, weight: 0.095, line: 1.75 }
      let y = hand(c, 'Dear Peter,', W * 0.11, H * 0.11, H * 0.0295, o)
      y = hand(c, quoted(text)[0] ?? text, W * 0.11, y + 12, H * 0.0295, o)
      y = hand(c, 'I ask it of the people who work with me now. Mostly they are surprised. Then they tell me.', W * 0.11, y + 12, H * 0.0295, { ...o, seed: 5 })
      y = hand(c, 'I wanted you to know where it came from.', W * 0.11, y + 12, H * 0.0295, { ...o, seed: 9 })
      y = hand(c, 'With thanks,', W * 0.11, y + 22, H * 0.0295, o)
      hand(c, 'Amira', W * 0.14, y + 14, H * 0.036, { ...o, slant: 0.3, weight: 0.06 })
    }, { across: [0.34, 0.67], w: 0.18, h: 0.255 }).done()
  // A small card with one line on it: a plant label, a reminder, a few words worth keeping.
  if (id === 'note')
    return letter(tag, (c, W, H) => {
      // A few words are written large; the pen runs a little dry and is pressed again, and the paper has been in a pocket.
      const line = quoted(text)[0] ?? text, few = line.length < 26, size = H * (few ? 0.19 : 0.115), o = { ink: seedOf(text) & 1 ? inks.blue : inks.black, wrap: W * 0.82, line: 1.6 }
      const r = seeded(seedOf(line))
      for (let i = 0; i < 260; i++) (c.strokeStyle = `rgba(${r() > 0.5 ? '120,96,60' : '255,252,240'},${0.05 + r() * 0.12})`), (c.lineWidth = 0.7 + r()), fibre(c, r() * W, r() * H, r() * TAU, 4 + r() * 14)
      hand(c, line, W * 0.1, H * (few ? 0.42 : 0.3), size, { ...o, weight: 0.1 })
      c.globalAlpha = 0.5
      hand(c, line, W * 0.1 + 0.8, H * (few ? 0.42 : 0.3) + 0.8, size, { ...o, weight: 0.06 })
      c.globalAlpha = 1
      if (few) rule(c, W * 0.1, H * 0.86, W * 0.3, H * 0.855, 'rgba(60,50,40,.35)', 2)
    }, { w: 0.128, h: 0.088, across: [], down: [0.5], base: ['#f3ecd8', '#f2e3a6', '#e9ece6', '#f0dfd2'][abs(seedOf(label)) % 4], yaw: 0.2, spring: 0.007, curl: 0.006 }).done()
  if (id === 'fence')
    return letter(tag, (c, W, H) => {
      for (let i = 1; i < 14; i++) rule(c, 0, H * (0.09 + i * 0.066), W, undefined, 'rgba(90,130,180,.34)', 1.6)
      c.fillStyle = 'rgba(60,46,30,.6)'
      for (let i = 0; i < 12; i++) c.beginPath(), c.arc(W * (0.05 + i * 0.082), H * 0.028, W * 0.014, 0, TAU), c.fill()
      const o = { ink: '#2b2b2e', wrap: W * 0.8, weight: 0.14, line: 1.86 * 0.9, slant: 0.03 }
      hand(c, quoted(text)[0] ?? text, W * 0.09, H * 0.222, H * 0.079 * 0.52, { ...o, line: 3.18 / 1.977 * 2 })
      c.save()
      c.globalAlpha = 0.13
      c.fillStyle = '#6b4a2a'
      for (const [x, y, a] of [[0.83, 0.84, 0.4], [0.76, 0.9, 0.3]]) for (let i = 0; i < 7; i++) c.lineWidth = 2, (c.strokeStyle = '#6b4a2a'), c.beginPath(), c.ellipse(W * x, H * y, 5 + i * 5, 8 + i * 7, a, 0, TAU), c.stroke()
      c.restore()
    }, { w: 0.13, h: 0.175, across: [0.5], base: '#f6f0dc', yaw: 0.24 }).done()

  if (id === 'card' && has(/sister/i)) {
    const k = kit(0.14)
    envelope(k, tag + 'env', 0.165, 0.118, (c, W, H) => stock(c, W, H, '#e8dcc2', 8), { base: '#e8dcc2', fat: 0.003, flapUp: true, at: [-0.012, 0, -0.03], turn: 0.1 })
    const W = 700
    lay(k, page(tag, W, 980, (c, w, h) => {
      stock(c, w, h, '#f7f0e0', 3)
      const g = c.createLinearGradient(0, 0, 0, h)
      c.strokeStyle = 'rgba(126,150,120,.75)'
      c.lineWidth = 3
      c.strokeRect(w * 0.05, h * 0.036, w * 0.9, h * 0.928)
      sprig(c, w * 0.82, h * 0.13, w * 0.15, '#7d9a72', '#c98a94')
      sprig(c, w * 0.17, h * 0.88, w * 0.13, '#7d9a72', '#c98a94', PI)
      const o = { ink: inks.blue, wrap: w * 0.76, weight: 0.095, line: 1.7 }
      let y = hand(c, 'My dear sister,', w * 0.13, h * 0.2, h * 0.038, o)
      y = hand(c, quoted(text)[0] ?? text, w * 0.13, y + 26, h * 0.044, o)
      y = hand(c, 'I should have said so then. The blue cup is still here. So is your chair.', w * 0.13, y + 26, h * 0.038, { ...o, seed: 6 })
      hand(c, 'Ana', w * 0.58, y + 60, h * 0.042, { ...o, slant: 0.24 })
    }), 0.108, 0.151, { curl: 0.009, seed: 4 }, { at: [0.024, 0.0042, 0.018], turn: [0, -0.16, 0] })
    return k.done()
  }
  if (id === 'card') {
    // Clinic card: printed face up, the pencilled reassurance on its back.
    const k = kit(0.22)
    const w = 0.105,
      h = 0.074
    const face = page(tag, 900, 634, (c, W, H) => {
      stock(c, W, H, '#f4f3ee', 3, 0.7)
      c.fillStyle = '#2f7480'
      c.fillRect(0, 0, W, H * 0.21)
      print(c, 'APPOINTMENT', W * 0.06, H * 0.145, H * 0.09, { bold: 'bold', ink: '#f4f8f6', space: 4 })
      c.strokeStyle = '#f4f8f6'
      c.lineWidth = 12
      rule(c, W * 0.9, H * 0.05, W * 0.9, H * 0.16, '#f4f8f6', 15)
      rule(c, W * 0.86, H * 0.105, W * 0.94, H * 0.105, '#f4f8f6', 15)
      for (const [t, y, v] of [
        ['Day', 0.38, 'Thursday'],
        ['Time', 0.56, '9:00'],
        ['With', 0.74, 'The clinic, 2nd floor'],
      ]) {
        print(c, t, W * 0.07, H * y, H * 0.055, { ink: '#5a6a6c' })
        rule(c, W * 0.2, H * (y + 0.025), W * 0.93, undefined, 'rgba(60,90,96,.5)', 2)
        hand(c, v, W * 0.23, H * y, H * 0.078, { ink: inks.blue, weight: 0.1 })
      }
      print(c, 'Please ring if you need another time. That is always all right.', W * 0.07, H * 0.915, H * 0.042, { ink: '#5a6a6c' })
    })
    const back = page(tag + 'back', 900, 634, (c, W, H) => {
      stock(c, W, H, '#f1efe8', 7, 0.8)
      hand(c, 'Don’t worry about it.', W * 0.5, H * 0.5, H * 0.115, { ink: inks.pencil, align: 'centre', slant: 0.22, weight: 0.085 })
      hand(c, '— Mum', W * 0.6, H * 0.74, H * 0.1, { ink: inks.pencil, slant: 0.22, weight: 0.085 })
    }, T.FrontSide)
    const g = sheet(w, h, { curl: 0.004, seed: 5, wave: 0.0007, nx: 20, ny: 14 })
    k.put(face, g)
    const b = g.clone()
    // Same card turned over: reversed winding, mirrored writing coordinates.
    const idx = b.index.array.slice()
    for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]
    b.setIndex([...idx])
    const uv = b.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i))
    b.computeVertexNormals()
    b.translate(0, -0.0004, 0)
    k.put(back, b)
    return k.done()
  }
  if (id === 'cards') {
    const k = kit(0.1),
      r = seeded(12)
    const faces = [
      ['#f3d9a8', 'GET WELL', 'soon-ish', '#b0503c'],
      ['#bcd6d8', 'OH DEAR', 'Cake helps', '#2f5f70'],
      ['#efc3bd', 'CHIN UP', '(or don’t)', '#8f3b48'],
      ['#cfd9ae', 'STILL YOU', 'still fabulous', '#4d6a34'],
      ['#d8cbe6', 'REST', 'It’s an order', '#5a4080'],
    ]
    const atlas = page(tag, 1024, 1024, (c, W, H) => {
      const cw = W / 3,
        ch = H / 2
      faces.forEach(([base, a, b, ink], i) => {
        c.save()
        c.translate((i % 3) * cw, floor(i / 3) * ch)
        c.beginPath()
        c.rect(0, 0, cw, ch)
        c.clip()
        stock(c, cw, ch, base, i + 2, 0.5)
        balloon(c, cw / 2, ch * 0.42, cw * 0.24, ink, i)
        print(c, a, cw / 2, ch * 0.8, cw * 0.13, { font: SERIF, bold: 'bold', ink, align: 'center', space: 2, max: cw * 0.92 })
        hand(c, b, cw / 2, ch * 0.91, cw * 0.065, { ink, align: 'centre', weight: 0.11 })
        c.restore()
      })
      c.save()
      c.translate(2 * cw, ch)
      stock(c, cw, ch, '#f7f0e0', 9)
      let y = hand(c, 'I am not going anywhere.', cw * 0.13, ch * 0.36, cw * 0.092, { ink: inks.blue, wrap: cw * 0.76, line: 2 })
      hand(c, 'Marguerite', cw * 0.3, y + 34, cw * 0.09, { ink: inks.blue, slant: 0.25 })
      c.restore()
    }, T.FrontSide)
    const card = (i, w, h, open) => {
      // Folded card with its spine to the left, front leaf sprung open.
      const parts = []
      for (const top of [0, 1]) {
        const g = skin((u, v) => [u * w, 0.0006 + top * (0.0009 + sin(u * 1.2) * open), v * h - h / 2], 12, 6)
        const idx = g.index.array
        for (let j = 0; j < idx.length; j += 3) [idx[j], idx[j + 1]] = [idx[j + 1], idx[j]]
        g.computeVertexNormals()
        const uv = g.attributes.uv
        for (let j = 0; j < uv.count; j++) uv.setXY(j, ((i % 3) + uv.getX(j)) / 3, 1 - (floor(i / 3) + uv.getY(j)) / 2)
        parts.push(g)
      }
      return parts
    }
    const order = [0, 3, 1, 4, 2, 0, 1, 3, 2, 5]
    order.forEach((i, n) => {
      const last = n === order.length - 1,
        w = last ? 0.105 : 0.1 + r() * 0.012,
        a = last ? 0.08 : (n / 9 - 0.5) * 1.5 + (r() - 0.5) * 0.3
      const place = { at: [last ? 0.0 : sin(a) * 0.075 - 0.05, n * 0.0042, last ? 0.02 : -cos(a) * 0.03 - 0.01], turn: [0, -a * 0.6, 0] }
      for (const g of card(i, w, w * 1.42, last ? 0.003 : 0.0035)) {
        k.put(atlas, g, place)
        k.put(plainPage('#f4eee0'), g, place)
      }
    })
    return k.done()
  }
  if (id === 'calendar') {
    // Standing birthday calendar on a card easel, wire-bound at the top.
    const k = kit(0)
    const w = 0.19,
      h = 0.235,
      lean = 0.24
    const month = page(tag, 830, 1024, (c, W, H) => {
      stock(c, W, H, '#f8f2e4', 3, 0.8)
      const g = c.createLinearGradient(0, 0, W, H * 0.3)
      g.addColorStop(0, '#e9b9a0'), g.addColorStop(1, '#b9c7a0')
      c.fillStyle = g
      c.fillRect(W * 0.05, H * 0.07, W * 0.9, H * 0.22)
      for (let i = 0; i < 9; i++) sprig(c, W * (0.11 + i * 0.1), H * (0.2 + (i % 2) * 0.03), W * 0.075, '#5f7c50', ['#fff1df', '#c65b5b', '#f0c65a'][i % 3], (i - 4) * 0.12)
      print(c, 'MAY', W * 0.06, H * 0.36, H * 0.055, { font: SERIF, bold: 'bold', ink: '#8b3f36', space: 6 })
      print(c, 'BIRTHDAYS', W * 0.94, H * 0.355, H * 0.031, { font: SERIF, ink: '#8b3f36', align: 'right', space: 5 })
      const names = 'Tess Omar Lucie Hal Priya Jean Mei Dot Karl Noor Bea Ravi Marguerite Sol Ines Tom Ada Leo Fern Abe Rosa Kit Nell Hugo May Otis Wren Ida Paul Zoe Ned'.split(' ')
      const cw = (W * 0.9) / 5,
        ch = (H * 0.575) / 7
      for (let i = 0; i < 31; i++) {
        const x = W * 0.05 + (i % 5) * cw,
          y = H * 0.385 + floor(i / 5) * ch
        c.strokeStyle = 'rgba(120,80,60,.45)'
        c.lineWidth = 1.5
        c.strokeRect(x, y, cw, ch)
        print(c, String(i + 1), x + 7, y + 22, 19, { font: SERIF, ink: '#8b3f36' })
        hand(c, names[i], x + 14, y + ch * 0.76, names[i].length > 6 ? 18 : 25, { ink: i % 4 ? inks.blue : inks.violet, weight: 0.1, seed: i, wobble: 0.8 })
      }
    })
    const tilt = (g) => g.rotateX(-lean).translate(0, 0, 0.028)
    for (let i = 0; i < 5; i++) k.put(matte(), tilt(box(w, h, 0.0005, 0.0002, 1).translate(0.0004 * ((i * 7) % 3), h / 2 - i * 0.0006, -i * 0.0007 - 0.0009)), { hue: i % 2 ? 0xe6dcc6 : 0xf4ecda })
    k.put(month, tilt(new T.PlaneGeometry(w, h, 12, 14).translate(0, h / 2, 0)))
    k.put(matte(), tilt(box(w + 0.008, h + 0.004, 0.0022, 0.0008).translate(0, h / 2, -0.0056)), { hue: 0x6d4b3a })
    const top = h * cos(lean),
      depth = 0.028 - h * sin(lean) - 0.006
    k.put(matte(), box(w + 0.008, h + 0.003, 0.002, 0.0008).translate(0, -h / 2, 0), { at: [0, top, depth - 0.002], turn: [lean * 1.15, 0, 0], hue: 0x63432f })
    for (let i = 0; i < 24; i++) k.put(steel(), new T.TorusGeometry(0.0052, 0.0006, 6, 14).rotateY(PI / 2), { at: [-w / 2 + 0.008 + i * ((w - 0.016) / 23), top + 0.001, depth + 0.003], size: [1, 1, 1.1] })
    return k.done()
  }
  if (id === 'letters') {
    const k = kit(0.16),
      r = seeded(5)
    const n = 7,
      tints = ['#efe6d0', '#e3e6e6', '#f2ead8', '#ead9bd']
    for (let i = 0; i < n; i++) {
      const top = i === n - 1,
        base = tints[i % 4]
      if (top)
        envelope(k, tag, 0.162, 0.114, (c, W, H) => {
          stock(c, W, H, base, 6)
          stamp(c, W * 0.8, H * 0.07, W * 0.15, H * 0.27, 4, '#a8563a')
          handRows(c, ['To my son', 'Calle del Puerto 9', 'Fourth floor'], W * 0.1, H * 0.47, H * 0.125, { ink: inks.blue, weight: 0.09, line: 1.5 })
        }, { base, fat: 0.0032, at: [0, i * 0.0033, 0], turn: 0.02 })
      else k.put(matte(), box(0.162, 0.003, 0.114, 0.0012, 2), { at: [(r() - 0.5) * 0.008, i * 0.0033 + 0.0016, (r() - 0.5) * 0.008], turn: [0, (r() - 0.5) * 0.07, 0], hue: base })
    }
    const H = n * 0.0033 + 0.0004
    const twine = () => std('twine', () => ({ color: 0xb08c58, roughness: 1, bumpMap: relief('twist', 64, twist, 3, 60), bumpScale: 1.2 }))
    const loop = (half, axis) => {
      const pts = [
        [-half, 0.001],
        [-half - 0.001, H * 0.5],
        [-half, H],
        [0, H + 0.0008],
        [half, H],
        [half + 0.001, H * 0.5],
        [half, 0.001],
        [0, 0.001],
      ]
      return pts.map(([a, y]) => (axis ? [a, y, 0.01] : [-0.022, y, a]))
    }
    k.put(twine(), swept(loop(0.0845, 1), 0.0009, { along: 90, around: 6, closed: true }))
    k.put(twine(), swept(loop(0.06, 0), 0.0009, { along: 80, around: 6, closed: true }))
    const O = [-0.022, H + 0.0022, 0.01]
    for (const s of [-1, 1]) {
      k.put(twine(), swept([O, [O[0] + s * 0.012, O[1] + 0.005, O[2] - 0.01], [O[0] + s * 0.024, O[1] + 0.002, O[2] - 0.006], [O[0] + s * 0.017, O[1] + 0.001, O[2] + 0.004], O], 0.0009, { along: 34, around: 6 }))
      k.put(twine(), swept([O, [O[0] + s * 0.008, O[1] + 0.002, O[2] + 0.012], [O[0] + s * 0.018, O[1] - 0.0008, O[2] + 0.026]], 0.0009, { along: 16, around: 6 }))
    }
    k.put(twine(), ball(0.0022, 10, 8), { at: O })
    return k.done()
  }
  if (id === 'reply') {
    const k = kit(0.2),
      w = 0.148,
      h = 0.105
    const g = sheet(w, h, { curl: 0.006, seed: 8, wave: 0.0008, nx: 22, ny: 16 })
    k.put(page(tag, 1024, 726, (c, W, H) => {
      stock(c, W, H, '#f3ead6', 3, 1.3)
      rule(c, W * 0.56, H * 0.08, W * 0.56, H * 0.92, 'rgba(90,70,50,.6)', 2)
      stamp(c, W * 0.83, H * 0.06, W * 0.13, H * 0.24, 5, '#2f6b7c')
      postmark(c, W * 0.71, H * 0.2, W * 0.055, '14 III')
      hand(c, quoted(text)[0] ?? text, W * 0.05, H * 0.16, H * 0.05, { ink: inks.black, wrap: W * 0.47, line: 2.1, weight: 0.095, slant: 0.2 })
      for (let i = 0; i < 4; i++) rule(c, W * 0.6, H * (0.52 + i * 0.12), W * 0.95, undefined, 'rgba(90,70,50,.45)', 2)
      handRows(c, ['Rosa', 'The garden house', 'Calle Alta 3'], W * 0.62, H * 0.5, H * 0.055, { ink: inks.black, line: 2.27, weight: 0.095, slant: 0.2 })
    }), g)
    k.put(page(tag + 'view', 768, 545, (c, W, H) => {
      const sky = c.createLinearGradient(0, 0, 0, H)
      sky.addColorStop(0, '#6fa3c4'), sky.addColorStop(0.6, '#f0d3a6')
      c.fillStyle = sky
      c.fillRect(0, 0, W, H)
      const r = seeded(4)
      for (let l = 0; l < 3; l++)
        for (let x = 0; x < W; ) {
          const bw = 16 + r() * 44,
            bh = H * (0.2 + r() * 0.36 - l * 0.06)
          c.fillStyle = ['#8d93a8', '#6b6e84', '#454a5e'][l]
          c.fillRect(x, H * 0.82 - bh + l * 22, bw, bh)
          c.fillStyle = 'rgba(255,226,150,.7)'
          for (let i = 0; i < 9; i++) c.fillRect(x + 4 + r() * (bw - 10), H * 0.82 - bh + 10 + r() * bh * 0.8, 3, 4)
          x += bw + r() * 6
        }
      c.fillStyle = '#4c7f95'
      c.fillRect(0, H * 0.86, W, H * 0.14)
    }, T.BackSide, { roughness: 0.35 }), g)
    return k.done()
  }
  if (id === 'sheet') {
    // The first copy has been folded small and carried for years; the clean one is in ink, on new paper.
    const inked = /copied clean/.test(label),
      ink = inked ? inks.black : inks.pencil
    return letter(tag, (c, W, H) => {
      const r = seeded(8)
      hand(c, inked ? 'Lena' : 'For Lena, to sleep by', W * 0.5, H * 0.095, H * (inked ? 0.046 : 0.027), { ink: ink, align: 'centre', slant: 0.2 })
      hand(c, 'slowly', W * 0.09, H * 0.145, H * 0.015, { ink: ink })
      // One phrase that rises, rests and comes home; sixteen bars over four staves.
      const tune = [2, 4, 6, 5, 4, 2, 3, 1, 2, 4, 7, 6, 5, 4, 3, 2, 1, 3, 5, 4, 3, 1, 2, 0, 2, 4, 3, 2, 1, -1, 1, 0]
      for (let s = 0; s < 8; s++) {
        const y = H * (0.185 + s * 0.099),
          gap = H * 0.0105
        for (let i = 0; i < 5; i++) rule(c, W * 0.07, y + i * gap, W * 0.94, undefined, 'rgba(50,46,40,.7)', 1.4)
        if (s > 3 && !inked) continue
        c.save()
        c.strokeStyle = c.fillStyle = ink
        c.lineCap = 'round'
        c.lineWidth = 2.6
        c.beginPath()
        // Treble clef
        const X = W * 0.105
        c.moveTo(X + 2, y + gap * 2.9)
        c.bezierCurveTo(X - 9, y + gap * 2.6, X - 7, y + gap * 1.4, X + 3, y + gap * 1.7)
        c.bezierCurveTo(X + 15, y + gap * 2.2, X + 11, y + gap * 4.2, X - 1, y + gap * 4)
        c.bezierCurveTo(X - 20, y + gap * 3.7, X - 14, y + gap * 1.6, X + 1, y + gap * 0.4)
        c.bezierCurveTo(X + 11, y - gap * 0.6, X + 8, y - gap * 2, X + 3, y - gap * 1.4)
        c.bezierCurveTo(X - 3, y - gap * 0.4, X + 5, y + gap * 3.6, X + 5, y + gap * 5)
        c.bezierCurveTo(X + 4, y + gap * 6, X - 6, y + gap * 5.8, X - 4, y + gap * 5)
        c.stroke()
        for (let b = 0; b <= 4; b++) rule(c, W * (0.15 + b * 0.1975) + r() * 2, y - 1, W * (0.15 + b * 0.1975), y + gap * 4 + 1, ink, 2)
        for (let n = 0; n < 8; n++) {
          const p = tune[(s * 8 + n) % 32],
            nx = W * (0.183 + n * 0.0985) + r() * 6,
            ny = y + gap * (4 - p / 2),
            half = n % 8 === 7
          c.beginPath()
          c.ellipse(nx, ny, gap * 0.66, gap * 0.46, -0.35, 0, TAU)
          half ? c.stroke() : c.fill()
          const up = p < 5
          rule(c, nx + (up ? 1 : -1) * gap * 0.6, ny, nx + (up ? 1 : -1) * gap * 0.62, ny + (up ? -1 : 1) * gap * 3, ink, 2.4)
          if (p < 0) rule(c, nx - gap, y + gap * 5, nx + gap, undefined, ink, 2)
          if (n % 4 === 1 && s % 2 === 0) {
            c.lineWidth = 2
            c.beginPath()
            c.moveTo(nx, y + gap * 6)
            c.quadraticCurveTo(nx + W * 0.05, y + gap * 7, nx + W * 0.1, y + gap * 6)
            c.stroke()
          }
        }
        hand(c, ['F', 'Dm', 'Bb', 'C'][s % 4], W * 0.17, y - gap * 1.4, H * 0.014, { ink: ink })
        c.restore()
      }
      c.save()
      c.globalAlpha = inked ? 0 : worn ? 0.22 : 0.1
      c.filter = 'blur(5px)'
      c.fillStyle = '#55555c'
      c.beginPath()
      c.ellipse(W * 0.7, H * 0.33, 70, 20, -0.3, 0, TAU)
      c.fill()
      c.restore()
    }, { w: 0.19, h: 0.27, across: inked ? [] : worn ? [0.25, 0.5, 0.75] : [0.5], down: inked ? [] : [0.5], base: inked ? '#f8f5ec' : worn ? '#e2d2ac' : '#f0e6cd', spring: worn ? 0.015 : 0.008 }).done()
  }
  if (id === 'homework') {
    // An exercise book open flat, squared paper, two pages curving into the spine.
    const k = kit(0.1)
    const w = 0.165,
      h = 0.21
    const spread = page(tag, 1024, 652, (c, W, H) => {
      stock(c, W, H, '#f7f3e6', 4, 0.6)
      for (let x = 0; x < W; x += 20) rule(c, x, 0, x, H, 'rgba(90,140,190,.32)', 1)
      for (let y = 6; y < H; y += 20) rule(c, 0, y, W, undefined, 'rgba(90,140,190,.32)', 1)
      for (const x of [W * 0.06, W * 0.56]) rule(c, x, 0, x, H, 'rgba(200,80,80,.5)', 1.6)
      const frac = (a, b, x, y, ink = inks.pencil) => {
        hand(c, String(a), x, y, 24, { ink, weight: 0.11, slant: 0.02 })
        rule(c, x - 3, y + 9, x + 21, y + 8, ink, 2.6)
        hand(c, String(b), x, y + 40, 24, { ink, weight: 0.11, slant: 0.02 })
      }
      const sum = (n, p, y, right) => {
        const x = W * 0.56 * (n > 4) + W * 0.075 * (n <= 4) + (n > 4 ? 14 : 0)
        hand(c, n + '.', x, y + 16, 21, { ink: inks.pencil })
        const at = [44, 118, 194]
        p.forEach(([a, b], i) => frac(a, b, x + at[i], y))
        hand(c, '+', x + 80, y + 18, 22, { ink: inks.pencil, slant: 0 })
        hand(c, '=', x + 156, y + 18, 22, { ink: inks.pencil, slant: 0 })
        hand(c, right ? '✓' : '?', x + 250, y + 24, 34, { ink: right ? inks.red : inks.pencil, weight: 0.1 })
      }
      hand(c, 'Fractions', W * 0.085, 60, 34, { ink: inks.pencil, slant: 0.04, weight: 0.095 })
      rule(c, W * 0.085, 74, W * 0.25, 72, inks.pencil, 2.4)
      sum(1, [[1, 2], [1, 4], [3, 4]], 140, 1)
      sum(2, [[1, 3], [1, 3], [2, 3]], 260, 1)
      sum(3, [[1, 2], [1, 3], [5, 6]], 380, 1)
      sum(4, [[2, 5], [1, 5], [3, 5]], 500, 1)
      sum(5, [[1, 2], [1, 8], [5, 8]], 70, 1)
      sum(6, [[3, 4], [1, 8], ['', '']], 190)
      // The pie someone drew beside him to help
      c.save()
      c.translate(W * 0.75, H * 0.66)
      c.fillStyle = 'rgba(214,150,70,.45)'
      c.beginPath()
      c.moveTo(0, 0), c.arc(0, 0, 92, -PI / 2, PI)
      c.fill()
      c.strokeStyle = '#3f4a63'
      c.lineWidth = 3
      c.beginPath()
      c.arc(0, 0, 92, 0, TAU)
      c.stroke()
      for (let i = 0; i < 8; i++) rule(c, 0, 0, cos((i * PI) / 4) * 91, sin((i * PI) / 4) * 91, '#3f4a63', i % 2 ? 1.6 : 3)
      c.restore()
      hand(c, 'eat it in 8 slices', W * 0.66, H * 0.93, 21, { ink: '#3f4a63', weight: 0.1 })
      const g = c.createLinearGradient(W * 0.44, 0, W * 0.56, 0)
      g.addColorStop(0, 'rgba(70,50,30,0)'), g.addColorStop(0.49, 'rgba(70,50,30,.42)'), g.addColorStop(0.51, 'rgba(70,50,30,.42)'), g.addColorStop(1, 'rgba(70,50,30,0)')
      c.fillStyle = g
      c.fillRect(0, 0, W, H)
    })
    const rise = (x) => 0.0095 * exp(-(((abs(x) - 0.028) / 0.034) ** 2)) * (1 - exp(-((x / 0.008) ** 2))) + 0.0025
    const top = bend(new T.PlaneGeometry(w * 2, h, 80, 12).rotateX(-PI / 2), (p) => (p.y = 0.0014 + rise(p.x) + max(0, (p.x / w - 0.8) * 5) ** 2 * 0.006 * (p.z / h + 0.5)), false)
    k.put(spread, top)
    for (let i = 0; i < 4; i++) k.put(matte(), bend(new T.PlaneGeometry(w * 2 - i * 0.002, h - 0.001, 50, 1).rotateX(-PI / 2), (p) => (p.y = 0.001 + rise(p.x) * (0.86 - i * 0.18)), false), { hue: i % 2 ? 0xd8cfb8 : 0xece4d0 })
    for (const s of [-1, 1]) k.put(matte(), box(w + 0.003, 0.0011, h + 0.005, 0.0004, 1), { at: [s * (w / 2 + 0.001), 0.0006, 0], hue: 0x9a4a3c })
    // Pencil, chewed at the end
    pencil(k, [0.148, 0.0085, 0.0], PI / 2 - 0.08)
    return k.done()
  }
  if (id === 'papers' || id === 'report' || id === 'fix' || id === 'chart' || id === 'rota' || id === 'ticket') return office(id, tag, label, text).done()
  if (id === 'slip')
    return letter(tag, (c, W, H) => {
      const mid = { font: MONO, align: 'center', ink: '#3b3b48' }
      print(c, 'CITY MUTUAL BANK', W / 2, H * 0.09, W * 0.075, { ...mid, bold: 'bold' })
      print(c, 'TRANSFER CONFIRMED', W / 2, H * 0.14, W * 0.055, mid)
      let y = H * 0.24
      for (const [a, b] of [['DATE', '22 DEC'], ['TIME', '23:41'], ['FROM', '····4471'], ['TO', 'P. RAMAN'], ['REF', 'none']]) {
        print(c, a, W * 0.09, y, W * 0.058, { font: MONO, ink: '#3b3b48' })
        print(c, b, W * 0.91, y, W * 0.058, { font: MONO, ink: '#3b3b48', align: 'right' })
        y += H * 0.062
      }
      c.setLineDash([9, 7])
      rule(c, W * 0.07, y - 6, W * 0.93, undefined, '#5b5b66', 2)
      print(c, 'AMOUNT', W * 0.09, y + H * 0.06, W * 0.07, { font: MONO, bold: 'bold' })
      print(c, '2,150.00', W * 0.91, y + H * 0.06, W * 0.095, { font: MONO, bold: 'bold', align: 'right' })
      rule(c, W * 0.07, y + H * 0.09, W * 0.93, undefined, '#5b5b66', 2)
      c.setLineDash([])
      print(c, 'half of bonus payment', W / 2, y + H * 0.15, W * 0.05, mid)
      const r = seeded(3)
      for (let x = W * 0.16; x < W * 0.84; ) {
        const b = 2 + floor(r() * 3) * 2
        c.fillStyle = '#33333c'
        c.fillRect(x, y + H * 0.2, b, H * 0.09)
        x += b + 3 + floor(r() * 3) * 2
      }
    }, { w: 0.08, h: 0.155, px: 520, base: '#f1f0ee', across: [0.5], curl: 0.014, spring: 0.009, yaw: 0.3 }).done()
  if (id === 'file') return folder(tag).done()
  if (id === 'envelope') {
    const k = kit(0.16)
    // A thick manila envelope; nothing written on it, which says enough.
    envelope(k, tag, 0.235, 0.12, (c, W, H) => {
      stock(c, W, H, '#c79a5e', 6, 1.4)
      for (let i = 0; i < 240; i++) rule(c, (i * 53) % W, 0, ((i * 53) % W) + 3, H, 'rgba(120,80,30,.05)', 1)
      print(c, 'BY HAND', W * 0.07, H * 0.17, H * 0.07, { font: SERIF, ink: '#5a3a1c', space: 6 })
      rule(c, W * 0.07, H * 0.21, W * 0.25, undefined, '#5a3a1c', 2)
      hand(c, 'The Judge', W * 0.5, H * 0.58, H * 0.12, { ink: inks.black, align: 'centre', weight: 0.085, slant: 0.22 })
    }, { base: '#c79a5e', fat: 0.015 })
    return k.done()
  }
  if (id === 'list' && has(/guest/i))
    return guests(tag).done()
  if (id === 'list')
    return letter(tag, (c, W, H) => {
      for (let i = 0; i < 25; i++) rule(c, 0, H * (0.105 + i * 0.0372), W, undefined, 'rgba(90,130,180,.3)', 1.5)
      rule(c, W * 0.13, 0, W * 0.13, H, 'rgba(200,80,80,.45)', 2)
      hand(c, 'Saturday', W * 0.17, H * 0.08, H * 0.034, { ink: '#22222a', weight: 0.13, slant: 0.02 }), rule(c, W * 0.17, H * 0.09, W * 0.42, H * 0.088, '#22222a', 3)
      const songs = 'Doors open (slow)|First dance|Harbour lights|The aunts’ one|Blue dress|Clap along|Moon on the bay|Father + bride|Fast one in G|The long one|— break / soup —|Second wind|Take my coat|Sunday shoes|Old photograph|The conga (sorry)|Just us two|Last bus|Lights up|Goodnight all'.split('|')
      let n = 0
      songs.forEach((s, i) => {
        const y = H * (0.1385 + i * 0.0372),
          pause = s.startsWith('—')
        if (!pause) hand(c, ++n + '', W * (n > 9 ? 0.045 : 0.07), y, H * 0.0185, { ink: '#22222a', weight: 0.12, slant: 0.03 })
        hand(c, s, W * 0.17, y, H * 0.02, { ink: pause ? inks.red : '#22222a', weight: 0.12, slant: 0.03, seed: i })
        if ([1, 6, 16].includes(i)) hand(c, ['', 'capo 2', '', '', '', '', 'tune!'][i] || 'in D', W * 0.77, y, H * 0.016, { ink: inks.red, weight: 0.11 })
      })
    }, { w: 0.18, h: 0.26, base: '#f5efda', across: [0.5], down: [0.5], yaw: 0.04 }).done()
  // Anything new: a plain letter in the words it was given.
  return letter(tag, (c, W, H) => {
    let y = hand(c, label, W * 0.11, H * 0.13, H * 0.028, { wrap: W * 0.78 })
    hand(c, quoted(text)[0] ?? text, W * 0.11, y + 20, H * 0.023, { wrap: W * 0.78, line: 1.9 })
  }).done()
}
function sprig(c, x, y, s, leaf, bloom, a = 0) {
  c.save()
  c.translate(x, y)
  c.rotate(a)
  c.strokeStyle = leaf
  c.lineWidth = max(1.5, s * 0.03)
  c.beginPath()
  c.moveTo(-s * 0.1, s * 0.8)
  c.quadraticCurveTo(s * 0.15, 0, 0, -s * 0.6)
  c.stroke()
  for (let i = 0; i < 6; i++) {
    const t = i / 6,
      px = sin(t * 3) * s * 0.09,
      py = s * (0.7 - t * 1.2),
      d = i % 2 ? 1 : -1
    c.fillStyle = leaf
    c.beginPath()
    c.ellipse(px + d * s * 0.16, py - s * 0.06, s * 0.17, s * 0.06, d * -0.6, 0, TAU)
    c.fill()
  }
  for (const [bx, by, r] of [[0, -0.62, 0.17], [-0.2, -0.32, 0.11], [0.22, -0.2, 0.12]]) {
    for (let p = 0; p < 5; p++) {
      c.fillStyle = bloom
      c.beginPath()
      c.ellipse((bx + cos((p * TAU) / 5) * r * 0.7) * s, (by + sin((p * TAU) / 5) * r * 0.7) * s, r * 0.62 * s, r * 0.45 * s, (p * TAU) / 5, 0, TAU)
      c.fill()
    }
    c.fillStyle = '#d9a544'
    c.beginPath()
    c.arc(bx * s, by * s, r * 0.3 * s, 0, TAU)
    c.fill()
  }
  c.restore()
}
function balloon(c, x, y, r, ink, kind) {
  c.save()
  c.translate(x, y)
  c.strokeStyle = c.fillStyle = ink
  c.lineWidth = r * 0.07
  c.lineCap = 'round'
  if (kind === 1) {
    // Cake
    c.fillRect(-r, 0, r * 2, r * 0.75)
    c.fillStyle = '#fff4e2'
    c.beginPath()
    for (let i = 0; i <= 8; i++) c.lineTo(-r + (i * r) / 4, i % 2 ? r * 0.28 : r * 0.1)
    c.lineTo(r, -r * 0.18), c.lineTo(-r, -r * 0.18)
    c.fill()
    for (const i of [-0.5, 0, 0.5]) rule(c, i * r, -r * 0.2, i * r, -r * 0.65, '#c0553f', r * 0.1), (c.fillStyle = '#f2b33c'), c.beginPath(), c.ellipse(i * r, -r * 0.82, r * 0.07, r * 0.14, 0, 0, TAU), c.fill()
  } else if (kind === 3) {
    // Cat, unimpressed
    c.beginPath()
    c.ellipse(0, r * 0.2, r * 0.8, r * 0.7, 0, 0, TAU)
    c.fill()
    for (const s of [-1, 1]) {
      c.fillStyle = ink
      c.beginPath()
      c.moveTo(s * r * 0.75, -r * 0.05), c.lineTo(s * r * 0.7, -r * 0.9), c.lineTo(s * r * 0.15, -r * 0.42)
      c.fill()
      c.fillStyle = '#f6f2d8'
      c.beginPath()
      c.ellipse(s * r * 0.32, r * 0.08, r * 0.17, r * 0.1, 0, 0, TAU)
      c.fill()
      c.fillStyle = '#222'
      c.fillRect(s * r * 0.32 - r * 0.03, r * 0.0, r * 0.06, r * 0.17)
      for (const w of [-0.1, 0.06]) rule(c, s * r * 0.3, r * 0.42, s * r * 1.1, r * (0.42 + w), '#f6f2d8', r * 0.025)
    }
    rule(c, -r * 0.16, r * 0.5, r * 0.16, undefined, '#f6f2d8', r * 0.05)
  } else {
    for (const [dx, dy, a] of [[-0.45, 0, 0.75], [0.45, -0.15, 0.75], [0, -0.5, 1]]) {
      c.globalAlpha = a
      c.beginPath()
      c.ellipse(dx * r, dy * r, r * 0.42, r * 0.52, 0, 0, TAU)
      c.fill()
      c.lineWidth = r * 0.03
      c.beginPath()
      c.moveTo(dx * r, (dy + 0.5) * r)
      c.quadraticCurveTo(dx * r * 0.2, r * 0.8, 0, r * 1.1)
      c.stroke()
      c.fillStyle = 'rgba(255,255,255,.45)'
      c.beginPath()
      c.ellipse((dx - 0.14) * r, (dy - 0.2) * r, r * 0.07, r * 0.13, 0.5, 0, TAU)
      c.fill()
      c.fillStyle = ink
    }
  }
  c.restore()
}
const twist = (c, w, h) => {
  c.fillStyle = '#404040'
  c.fillRect(0, 0, w, h)
  for (let i = -2; i < 4; i++) rule(c, 0, i * 32, w, i * 32 + 64, '#d0d0d0', 16)
}
function pencil(k, at, yaw, hue = 0xd9a12e, l = 0.15) {
  const o = { at, turn: [0, yaw, PI / 2], order: 'YXZ' }
  const lead = turned([[0, l / 2 + 0.017], [0.0008, l / 2 + 0.013]], 6),
    wood = turned([[0.0008, l / 2 + 0.013], [0.0036, l / 2]], 6)
  k.put(plastic(), rod(0.0037, l, 6), { ...o, hue })
  k.put(matte(), wood, { ...o, hue: 0xd9b27c })
  k.put(matte(), lead, { ...o, hue: 0x2c2c30 })
  k.put(steel(), turned([[0.0039, -l / 2], [0.0041, -l / 2 - 0.002], [0.0038, -l / 2 - 0.004], [0.0041, -l / 2 - 0.006], [0.0039, -l / 2 - 0.009]], 16), o)
  k.put(matte(), turned([[0.0037, -l / 2 - 0.009], [0.0037, -l / 2 - 0.014], [0.0026, -l / 2 - 0.017], [0, -l / 2 - 0.0175]], 16), { ...o, hue: 0xc97a78 })
}
function clip(k, x, y, z, yaw = 0, s = 1) {
  // Paperclip: one bent wire
  const p = [[-0.004, 0, 0.006], [-0.004, 0, -0.012], [0, 0, -0.016], [0.004, 0, -0.012], [0.004, 0, 0.012], [0.0005, 0, 0.0155], [-0.0026, 0, 0.012], [-0.0026, 0, -0.008], [0, 0, -0.0105], [0.0026, 0, -0.008], [0.0026, 0, 0.007]]
  k.put(steel(), swept(p, 0.0005, { along: 60, around: 6 }), { at: [x, y, z], turn: [0, yaw, 0], size: s })
}
function office(id, tag, label, text) {
  const k = kit({ papers: 0.14, report: 0.1, fix: 0.2, chart: 0.06, rota: 0.12, ticket: 0.18 }[id])
  const W = 740,
    H = 1024
  if (id === 'papers') {
    const y = sheaf(k, 0.2, 0.276, 12, 3)
    lay(k, page(tag, W, H, (c) => {
      stock(c, W, H, '#f8f6f0', 2, 0.35)
      c.fillStyle = '#24405e'
      c.fillRect(W * 0.08, H * 0.065, W * 0.012, H * 0.062)
      print(c, 'The quarter', W * 0.115, H * 0.095, 40, { font: SERIF, bold: 'bold', ink: '#24405e' })
      print(c, 'Board paper 3  ·  for approval', W * 0.115, H * 0.124, 18, { ink: '#66707c' })
      const bx = W * 0.1,
        by = H * 0.4,
        bw = W * 0.8,
        bh = H * 0.22
      for (let i = 0; i <= 4; i++) rule(c, bx, by - (bh * i) / 4, bx + bw, undefined, 'rgba(60,80,100,.25)', 1), print(c, String(i * 25), bx - 8, by - (bh * i) / 4 + 5, 13, { ink: '#66707c', align: 'right' })
      ;[0.42, 0.47, 0.45, 0.56, 0.6, 0.71, 0.78, 0.93].forEach((v, i) => {
        c.fillStyle = i === 7 ? '#c28a3a' : '#4b708f'
        c.fillRect(bx + 18 + (i * bw) / 8, by - bh * v, bw / 8 - 34, bh * v)
        print(c, 'Q' + ((i % 4) + 1), bx + 18 + ((i + 0.29) * bw) / 8, by + 18, 14, { ink: '#66707c', align: 'center' })
      })
      const rows = [['', 'Plan', 'Actual', 'Change'], ['Revenue', '41.2', '46.8', '+13.6%'], ['Costs', '28.9', '27.4', '−5.2%'], ['Margin', '12.3', '19.4', '+57.7%'], ['Orders', '3,110', '3,684', '+18.5%'], ['People', '412', '409', '−0.7%']]
      rows.forEach((r, i) => {
        const y = H * (0.49 + i * 0.034)
        if (i % 2) (c.fillStyle = 'rgba(75,112,143,.1)'), c.fillRect(bx, y - 22, bw, H * 0.034)
        r.forEach((t, j) => print(c, t, j ? bx + bw * (0.34 + j * 0.21) : bx + 8, y, 19, { bold: i && j !== 3 ? '' : 'bold', align: j ? 'right' : 'left', ink: j === 3 && i ? '#2f6b4f' : '#2b2f36' }))
      })
      rule(c, bx, H * 0.501, bx + bw, undefined, '#24405e', 2)
      print(c, 'Every measure is ahead of plan. The outlook for the coming year is unchanged and the company remains in an excellent position.', bx, H * 0.735, 20, { font: SERIF, wrap: bw })
      hand(c, 'read twice', W * 0.68, H * 0.86, 24, { ink: inks.blue, weight: 0.08, slant: 0.3 })
      print(c, '3', W / 2, H * 0.965, 15, { align: 'center', ink: '#66707c' })
    }), 0.2, 0.276, { curl: 0.005, seed: 3 }, { at: [0, y, 0] })
    k.put(steel(), box(0.012, 0.0005, 0.0007, 0.0002, 1), { at: [-0.085, y + 0.0045, -0.127], turn: [0, 0.7, 0] })
  }
  if (id === 'report') {
    const y = sheaf(k, 0.2, 0.276, 3, 6)
    lay(k, page(tag, W, H, (c) => {
      stock(c, W, H, '#f7f6f1', 3, 0.35)
      print(c, 'INCIDENT REPORT', W * 0.09, H * 0.09, 38, { bold: 'bold', ink: '#23282f' })
      print(c, 'No. 0317   ·   Severity 2   ·   Resolved', W * 0.09, H * 0.12, 18, { ink: '#6a6f78' })
      rule(c, W * 0.09, H * 0.135, W * 0.91, undefined, '#23282f', 3)
      const cell = (x, y, w, h, t, v, ink) => {
        c.strokeStyle = '#8d929a'
        c.lineWidth = 1.4
        c.strokeRect(W * x, H * y, W * w, H * h)
        print(c, t, W * x + 9, H * y + 19, 13, { ink: '#6a6f78' })
        print(c, v, W * x + 9, H * y + 45, 22, { bold: 'bold', ink })
      }
      cell(0.09, 0.155, 0.41, 0.055, 'CHANGE MADE BY', 'Priya Raman')
      cell(0.5, 0.155, 0.41, 0.055, 'DATE', '14 March')
      cell(0.09, 0.21, 0.41, 0.055, 'REVIEWED BY', '—')
      cell(0.5, 0.21, 0.41, 0.055, 'CUSTOMERS AFFECTED', '2,318')
      c.fillStyle = 'rgba(240,206,70,.42)'
      c.fillRect(W * 0.095, H * 0.181, W * 0.24, H * 0.022)
      let y = H * 0.31
      for (const [t, b] of [
        ['What happened', 'A change to the billing service was released late in the evening without a second reader. Some accounts were charged twice.'],
        ['Cause', 'A missing check for repeated requests. The change was attributed to the last person to touch the file.'],
        ['What we did', 'The change was withdrawn within four hours and every customer was repaid.'],
        ['What we learned', ''],
      ]) {
        print(c, t, W * 0.09, y, 21, { bold: 'bold' })
        y = print(c, b, W * 0.09, y + 29, 19, { font: SERIF, wrap: W * 0.81 }) + 18
      }
      for (let i = 0; i < 4; i++) rule(c, W * 0.09, y + i * 36, W * 0.91, undefined, '#a9adb4', 1.3)
      print(c, 'Signed', W * 0.09, H * 0.93, 15, { ink: '#6a6f78' })
      rule(c, W * 0.17, H * 0.932, W * 0.5, undefined, '#6a6f78', 1.4)
      hand(c, 'P. Raman', W * 0.2, H * 0.927, 25, { ink: inks.blue, weight: 0.08, slant: 0.3 })
    }), 0.2, 0.276, { curl: 0.006, seed: 7 }, { at: [0, y, 0] })
    k.put(steel(), box(0.012, 0.0005, 0.0007, 0.0002, 1), { at: [-0.087, y + 0.005, -0.129], turn: [0, 0.7, 0] })
  }
  if (id === 'fix') {
    lay(k, page(tag, W, H, (c) => {
      stock(c, W, H, '#f8f7f3', 3, 0.35)
      print(c, 'billing/charge.js', W * 0.07, H * 0.075, 24, { font: MONO, bold: 'bold' })
      print(c, '+8  −3      01:52', W * 0.93, H * 0.075, 19, { font: MONO, align: 'right', ink: '#6a6f78' })
      rule(c, W * 0.07, H * 0.092, W * 0.93, undefined, '#3b3f46', 2)
      const code = ['  export async function charge(order) {', '-   const bill = await create(order)', '-   await send(bill)', '-   return bill', '+   // Asked twice, answer once.', '+   const past = await find(order.key)', '+   if (past) return past', '+', '+   const bill = await create(order)', '+   await remember(order.key, bill)', '+   await send(bill)', '+   return bill', '  }']
      code.forEach((l, i) => {
        const y = H * (0.137 + i * 0.034),
          s = l[0]
        if (s !== ' ') (c.fillStyle = s === '+' ? 'rgba(70,160,90,.18)' : 'rgba(200,70,60,.15)'), c.fillRect(W * 0.07, y - 24, W * 0.86, H * 0.034)
        print(c, String(41 + i), W * 0.125, y, 16, { font: MONO, align: 'right', ink: '#9a9da4' })
        print(c, l, W * 0.15, y, 20.5, { font: MONO, ink: s === '+' ? '#1f5a33' : s === '-' ? '#8a2f28' : '#2b2f36' })
      })
      hand(c, 'mine. March.', W * 0.56, H * 0.66, 34, { ink: inks.blue, weight: 0.085, slant: 0.2 })
      c.strokeStyle = inks.blue
      c.lineWidth = 3
      c.beginPath()
      c.moveTo(W * 0.62, H * 0.62), c.quadraticCurveTo(W * 0.7, H * 0.57, W * 0.6, H * 0.545)
      c.stroke()
      // Where the mug stood
      c.strokeStyle = 'rgba(120,76,34,.3)'
      for (const [r, w] of [[88, 7], [92, 2], [83, 2]]) (c.lineWidth = w), c.beginPath(), c.arc(W * 0.24, H * 0.81, r, 0.4, 5.6), c.stroke()
    }), 0.2, 0.276, { curl: 0.01, seed: 5, across: [0.52], spring: 0.005 })
  }
  if (id === 'chart') {
    // On a clipboard: hardboard, sprung steel clip, one ruled sheet.
    const w = 0.225,
      h = 0.315
    k.put(varnish('hardboard', 0x9a6a42, 1.2), slab(roundRect(w, h, 0.012), 0.0034, 0.0007).rotateX(-PI / 2), { hue: 0xc9a27c })
    const y = 0.0036
    k.put(matte(), box(0.2, 0.0012, 0.27, 0.0002, 1), { at: [0.001, y + 0.0006, 0.012], hue: 0xe4dfd2 })
    lay(k, page(tag, W, H, (c) => {
      stock(c, W, H, '#f6f7f2', 3, 0.4)
      print(c, 'NIGHT OBSERVATIONS', W * 0.08, H * 0.1, 31, { bold: 'bold', ink: '#1f5560' })
      print(c, 'Ward 6', W * 0.92, H * 0.1, 24, { ink: '#1f5560', align: 'right' })
      const x = W * 0.08,
        y = H * 0.135,
        cw = (W * 0.84 - 74) / 8,
        ch = 49
      const heads = ['20', '22', '00', '02', '04', '06', '07', '08']
      const rows = ['Bed 1', 'Bed 2', 'Bed 3', 'Bed 4', 'Bed 5', 'Bed 6', 'Turned', 'Water', 'Pain', 'Asleep', 'Window', 'Lamp']
      for (let r = 0; r <= rows.length; r++) {
        if (!r) (c.fillStyle = 'rgba(31,85,96,.16)'), c.fillRect(x, y, W * 0.84, ch * 0.8)
        const Y = y + (r ? ch * 0.8 + (r - 1) * ch : 0)
        if (r) print(c, rows[r - 1], x + 7, Y + 31, 17, { ink: '#1f5560' })
        else heads.forEach((t, i) => print(c, t + ':00', x + 74 + (i + 0.5) * cw, y + 26, 16, { align: 'center', bold: 'bold', ink: '#1f5560' }))
        if (r)
          for (let i = 0; i < 8; i++) {
            const v = r < 7 ? ['72', '68', '80', '64', '76', '70', '66', '74'][(i * 3 + r) % 8] : '✓'
            hand(c, v, x + 80 + i * cw, Y + 33, 19, { ink: inks.blue, weight: 0.1, seed: r * 9 + i })
            hand(c, 'E', x + 74 + (i + 0.72) * cw, Y + 43, 13, { ink: inks.blue, weight: 0.12, seed: r + i })
          }
        rule(c, x, Y, x + W * 0.84, undefined, '#6d9098', 1.4)
      }
      const bottom = y + ch * 0.8 + rows.length * ch
      rule(c, x, bottom, x + W * 0.84, undefined, '#6d9098', 1.4)
      rule(c, x, y, x, bottom, '#6d9098', 1.4)
      for (let i = 0; i <= 8; i++) rule(c, x + 74 + i * cw, y, x + 74 + i * cw, bottom, '#6d9098', 1.4)
      print(c, 'Notes', x, bottom + 34, 17, { ink: '#1f5560', bold: 'bold' })
      hand(c, quoted(text)[0] ?? '', x + 12, bottom + 82, 30, { ink: inks.pencil, weight: 0.075, slant: 0.24 })
    }), 0.198, 0.268, { curl: 0.006, seed: 3 }, { at: [0, y + 0.0012, 0.013] })
    k.put(steel(), slab(roundRect(0.1, 0.034, 0.005), 0.0016, 0.0004).rotateX(-PI / 2), { at: [0, y + 0.0034, -0.14] })
    k.put(steel(), rod(0.0048, 0.096, 16), { at: [0, y + 0.0075, -0.146], turn: [0, 0, PI / 2] })
    k.put(steel(), swept([[-0.032, y + 0.009, -0.147], [-0.03, y + 0.017, -0.159], [0, y + 0.019, -0.164], [0.03, y + 0.017, -0.159], [0.032, y + 0.009, -0.147]], 0.0018, { along: 30 }))
    pencil(k, [0.09, y + 0.0062, 0.075], -PI / 2 + 0.06, 0x2f5fa0, 0.12)
  }
  if (id === 'rota') {
    lay(k, page(tag, 1024, 740, (c, W, H) => {
      stock(c, W, H, '#f6f3ea', 3, 0.7)
      print(c, 'Night rota', W * 0.05, H * 0.105, 40, { font: SERIF, bold: 'bold', ink: '#3a3f58' })
      print(c, 'week 23', W * 0.95, H * 0.105, 22, { ink: '#6f7386', align: 'right' })
      const names = ['Esther', 'Marcus', 'Bilal', 'Hanna', 'Ione', 'Dev'],
        days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
      const x = W * 0.05,
        y = H * 0.15,
        nw = 130,
        cw = (W * 0.9 - nw) / 7,
        ch = 78
      c.fillStyle = 'rgba(58,63,88,.13)'
      c.fillRect(x, y, W * 0.9, 42)
      days.forEach((d, i) => print(c, d, x + nw + (i + 0.5) * cw, y + 29, 21, { align: 'center', bold: 'bold', ink: '#3a3f58' }))
      names.forEach((n, r) => {
        const Y = y + 42 + r * ch
        print(c, n, x + 12, Y + 48, 25, { bold: r ? '' : 'bold', ink: '#3a3f58' })
        for (let i = 0; i < 7; i++) {
          const v = 'NNR-NNR-RNN'[(i + r * 3) % 11]
          if (r === 0 && i === 4) continue
          c.fillStyle = v === 'N' ? 'rgba(88,104,160,.20)' : v === 'R' ? 'rgba(150,180,120,.22)' : 'rgba(0,0,0,0)'
          c.fillRect(x + nw + i * cw + 3, Y + 3, cw - 6, ch - 6)
          print(c, { N: 'Night', R: 'Rest', '-': '' }[v], x + nw + (i + 0.5) * cw, Y + 46, 21, { align: 'center', ink: '#4a4f68' })
        }
      })
      for (let r = 0; r <= 7; r++) rule(c, x, y + (r ? 42 + (r - 1) * ch : 0), x + W * 0.9, undefined, '#8a8ea2', 1.5)
      for (let i = 0; i <= 7; i++) rule(c, x + nw + i * cw, y, x + nw + i * cw, y + 42 + 6 * ch, '#8a8ea2', 1.5)
      // The rubbed-out double shift, and her answer
      const X = x + nw + 4 * cw,
        Y = y + 42
      const [answer] = quoted(text)
      c.save()
      c.globalAlpha = answer ? 0.1 : 0.85
      hand(c, 'double?', X + 8, Y + 40, 20, { ink: inks.pencil })
      c.restore()
      if (!answer) return
      c.fillStyle = 'rgba(250,247,238,.6)'
      c.beginPath()
      c.ellipse(X + cw / 2, Y + 36, cw * 0.46, 25, -0.1, 0, TAU)
      c.fill()
      hand(c, answer, X + 9, Y + 50, 25, { ink: '#2a2c34', weight: 0.1, slant: 0.14 })
    }), 0.29, 0.21, { across: [], down: [0.5], curl: 0.009, seed: 9, nx: 40, ny: 28, spring: 0.005 })
    // Eraser and its crumbs
    k.put(matte(), box(0.036, 0.011, 0.018, 0.003), { at: [0.088, 0.0125, 0.072], turn: [0, 0.6, 0], hue: 0xe6e2da })
    k.put(matte(), box(0.024, 0.0114, 0.0184, 0.001, 1), { at: [0.094, 0.0125, 0.068], turn: [0, 0.6, 0], hue: 0x3d64a0 })
    const r = seeded(4)
    for (let i = 0; i < 22; i++) k.put(matte(), ball(0.0006, 6, 4), { at: [0.03 + r() * 0.05, 0.0042, -0.052 + r() * 0.03], turn: [0, r() * 3, 0], size: [1 + r() * 1.6, 0.8, 0.8], hue: 0xc4beb8 })
  }
  if (id === 'ticket') {
    lay(k, page(tag, 1024, 488, (c, W, H) => {
      stock(c, W, H, '#eee8d8', 3, 0.6)
      const g = c.createLinearGradient(0, 0, W * 0.3, 0)
      g.addColorStop(0, '#33524e'), g.addColorStop(1, '#4c6f66')
      c.fillStyle = g
      c.fillRect(0, 0, W * 0.27, H)
      for (const [a, b, ink] of [[0.62, 0.2, '#6f938a'], [0.74, 0.32, '#8fb0a2'], [0.86, 0.16, '#b7cdbd']]) {
        c.fillStyle = ink
        c.beginPath()
        c.moveTo(0, H)
        for (let i = 0; i <= 20; i++) c.lineTo((W * 0.27 * i) / 20, H * (a - sin((i / 20) * PI * 1.3 + b * 9) * b * 0.55))
        c.lineTo(W * 0.27, H)
        c.fill()
      }
      c.fillStyle = '#f2dfae'
      c.beginPath()
      c.arc(W * 0.18, H * 0.24, 34, 0, TAU)
      c.fill()
      print(c, 'TEN DAYS OF SILENCE', W * 0.31, H * 0.17, 37, { font: SERIF, bold: 'bold', ink: '#2c4540', space: 1 })
      print(c, 'The Hill House', W * 0.31, H * 0.26, 25, { font: SERIF, ink: '#5b7068' })
      const cell = (x, y, t, v) => (print(c, t, W * x, H * y, 15, { ink: '#7a867e' }), print(c, v, W * x, H * (y + 0.085), 29, { bold: 'bold', ink: '#2c4540' }))
      cell(0.31, 0.4, 'ARRIVE', 'Friday, 16:00')
      cell(0.55, 0.4, 'STAY', '10 nights')
      cell(0.31, 0.61, 'NAME', 'Ben')
      cell(0.55, 0.61, 'ROOM', 'Single, 7')
      rule(c, W * 0.31, H * 0.78, W * 0.76, undefined, '#9aa79c', 1.5)
      print(c, 'Non-refundable. Telephones rest in the basket by the door.', W * 0.31, H * 0.86, 16, { ink: '#6b776f' })
      c.setLineDash([3, 11])
      c.lineCap = 'round'
      rule(c, W * 0.8, H * 0.02, W * 0.8, H, '#77806f', 5)
      c.setLineDash([])
      c.save()
      c.translate(W * 0.9, H * 0.5)
      c.rotate(-PI / 2)
      print(c, 'ADMIT ONE', 0, -34, 34, { bold: 'bold', align: 'center', ink: '#2c4540', space: 3, max: H * 0.94 })
      const r = seeded(9)
      for (let x = -170; x < 170; ) {
        const b = 2 + floor(r() * 3) * 2.4
        c.fillStyle = '#2c3431'
        c.fillRect(x, -8, b, 58)
        x += b + 3 + floor(r() * 3) * 2
      }
      c.restore()
    }), 0.21, 0.1, { down: [0.4, 0.8], curl: 0.006, seed: 4, nx: 40, ny: 18, spring: 0.004 })
  }
  return k
}
function folder(tag) {
  const k = kit(0.12),
    w = 0.23,
    h = 0.31
  const manila = (key, draw) => page(key, 512, 690, (c, W, H) => {
    stock(c, W, H, '#d9b87c', 4, 1.5)
    draw?.(c, W, H)
  }, T.DoubleSide)
  const back = roundRect(w, h, 0.004)
  k.put(manila('manila'), facing(slab(back, 0.0008, 0.0002, 1).rotateX(-PI / 2), w, h, { flat: true }))
  k.put(manila('manila'), facing(slab(roundRect(0.075, 0.022, 0.004), 0.0008, 0.0002, 1).rotateX(-PI / 2), 0.4, 0.4, { flat: true }), { at: [0.065, 0, -h / 2 - 0.006] })
  k.put(page('manila tab', 420, 120, (c, W, H) => (stock(c, W, H, '#f4efe2', 2, 0.6), hand(c, 'Re: a boy, 19', W * 0.08, H * 0.68, 46, { ink: inks.black, weight: 0.1 }))), new T.PlaneGeometry(0.06, 0.0125).rotateX(-PI / 2), { at: [0.065, 0.0013, -h / 2 - 0.0085] })
  const y = 0.001 + sheaf(k, 0.205, 0.285, 14, 5)
  lay(k, page(tag, 740, 1024, (c, W, H) => {
    stock(c, W, H, '#f7f4ea', 3, 0.5)
    print(c, 'IN THE CRIMINAL COURT', W / 2, H * 0.085, 23, { font: SERIF, align: 'center', space: 3 })
    print(c, 'Court three', W / 2, H * 0.115, 21, { font: SERIF, align: 'center' })
    rule(c, W * 0.1, H * 0.135, W * 0.9, undefined, '#333', 2)
    print(c, 'Before sentence', W * 0.1, H * 0.18, 27, { font: SERIF, bold: 'bold' })
    let y = H * 0.225
    for (const p of ['The accused is nineteen years of age. He has no earlier matter before any court. He left school at fifteen and has since been in irregular work.', 'He entered the premises at night and took goods and money. He was found in the yard and did not run.', 'The maximum term provided by law is six years.'])
      y = print(c, p, W * 0.1, y, 21, { font: SERIF, wrap: W * 0.8 }) + 14
    c.fillStyle = 'rgba(180,60,50,.0)'
    print(c, 'Questions for the accused', W * 0.1, y + 26, 23, { font: SERIF, bold: 'bold' })
    for (let i = 0; i < 6; i++) rule(c, W * 0.1, y + 74 + i * 40, W * 0.9, undefined, '#a8a49a', 1.3)
    hand(c, 'What would have helped?', W * 0.12, y + 68, 30, { ink: inks.black, weight: 0.085, slant: 0.2 })
    c.strokeStyle = inks.black
    c.lineWidth = 2.6
    c.beginPath()
    c.ellipse(W * 0.36, y - 45, W * 0.31, 25, -0.01, 0.2, TAU + 0.5)
    c.stroke()
  }), 0.205, 0.285, { curl: 0.005, seed: 4 }, { at: [0.002, y, 0] })
  // Cover folded back to the left, springing up from its crease
  const cover = skin((u, v) => [-w / 2 - u * w * 0.985, 0.0008 + 0.02 * sin(min(1, u * 1.15) * PI) * 0.7 + 0.0012, (v - 0.5) * h], 24, 8)
  k.put(manila('manila'), cover)
  clip(k, -0.075, y + 0.0075, -0.137, 0.05, 1.3)
  return k
}
function guests(tag) {
  const k = kit(0.12)
  const names = ['Marguerite', 'Hal', 'Dr Osei', 'Lucie', 'Tom', 'Ines', 'Abe', 'Noor', 'Sol', 'Fern', 'Karl', 'Julia']
  lay(k, page(tag, 740, 1024, (c, W, H) => {
    stock(c, W, H, '#f8f0e4', 3, 0.6)
    c.strokeStyle = '#b58a4a'
    c.lineWidth = 2
    c.strokeRect(W * 0.045, H * 0.033, W * 0.91, H * 0.934)
    c.strokeRect(W * 0.056, H * 0.041, W * 0.888, H * 0.918)
    print(c, 'Supper for twelve', W / 2, H * 0.105, 41, { font: SERIF, bold: 'italic', align: 'center', ink: '#3a2210' })
    const X = W / 2,
      Y = H * 0.41
    c.fillStyle = 'rgba(150,98,40,.26)'
    c.beginPath()
    c.ellipse(X, Y, W * 0.23, W * 0.23, 0, 0, TAU)
    c.fill()
    c.strokeStyle = '#6a4418'
    c.lineWidth = 4
    c.stroke()
    names.forEach((n, i) => {
      const a = (i / 12) * TAU - PI / 2
      c.beginPath()
      c.arc(X + cos(a) * W * 0.265, Y + sin(a) * W * 0.265, 13, 0, TAU)
      c.stroke()
      hand(c, n, X + cos(a) * W * 0.365, Y + sin(a) * W * 0.35 + 9, 24, { ink: '#2a1a44', align: 'centre', weight: 0.13, slant: 0.2 })
    })
    c.strokeStyle = inks.red
    c.lineWidth = 3
    c.beginPath()
    c.arc(X, Y, W * 0.16, -PI / 2 + 0.6, 0.1)
    c.stroke()
    c.beginPath()
    c.moveTo(X + W * 0.16 - 14, Y - 6), c.lineTo(X + W * 0.16, Y + 16), c.lineTo(X + W * 0.16 + 13, Y - 8)
    c.stroke()
    const notes = ['Abe not by the window', 'Lucie + Noor, laughing', 'keep Hal off politics', 'candles, seven sharp', 'Tom: no walnuts', 'nobody by a sorrow']
    notes.forEach((n, i) => {
      hand(c, i === 3 || i === 4 ? '✓' : '-', W * 0.13, H * (0.725 + i * 0.04), 24, { ink: i === 3 || i === 4 ? inks.red : inks.violet, weight: 0.1 })
      hand(c, n, W * 0.2, H * (0.725 + i * 0.04), 25, { ink: inks.violet, weight: 0.088, slant: 0.2, seed: i })
    })
  }), 0.165, 0.228, { curl: 0.006, seed: 6 })
  return k
}

// ---------- cups ----------
function dish(k, material, profile, hue, seg = 56, place = {}) {
  k.put(material, turned(profile, seg), { hue, ...place })
}
/** Handle meeting the wall square at both roots; `inset` is how much narrower the body is at the lower one. */
const loopHandle = (x, top, low, out, r = 0.0042, inset = 0.001, flat = 1.35) =>
  swept([[x, top, 0], [x + 0.0045, top + 0.0004, 0], [x + out * 0.56, top + 0.0016, 0], [x + out, mix(top, low, 0.3), 0], [x + out * 0.86, mix(top, low, 0.7), 0], [x + out * 0.36, low + 0.0008, 0], [x - inset + 0.0045, low - 0.0014, 0], [x - inset, low - 0.0016, 0]], (t) => r * (1 + 0.28 * (abs(t - 0.5) * 2) ** 4), { along: 40, around: 12, flat })
/** Liquid with a meniscus climbing the wall. */
const drink = (r, y, deep, edge) => tone(turned([[0, y], [r * 0.3, y], [r * 0.6, y], [r * 0.8, y], [r * 0.9, y + 0.0001], [r * 0.96, y + 0.0004], [r, y + 0.0012]], 48), (x, _, z) => blend(deep, edge, (hypot(x, z) / r) ** 5))
const liquid = () => phys('liquid', { color: 0xc8c0b8, roughness: 0.3, specularIntensity: 0.5, clearcoat: 0.18, clearcoatRoughness: 0.16, side: T.DoubleSide })
const potted = (key, draw) => once('mat:pot' + key, () => {
  const t = drawn('pot' + key, 1024, 512, draw)
  t.wrapS = T.RepeatWrapping
  return new T.MeshPhysicalMaterial({ map: t, roughness: 0.95, roughnessMap: dulled(), clearcoat: 0.45, clearcoatRoughness: 0.5, clearcoatRoughnessMap: dulled(), vertexColors: true, side: T.DoubleSide })
})
function mugShape(R, H, { foot = R * 0.78, wall = 0.0032, belly = 0, seg = 72, chip = null } = {}) {
  // Outside, over the rim, and down inside; v runs 0..1 up the outer wall for decoration.
  const out = [[0, 0.0016], [foot * 0.72, 0.0016], [foot * 0.8, 0], [foot * 0.96, 0.0004], [foot, 0.0022]]
  const n = 22
  for (let i = 1; i <= n; i++) {
    const t = i / n
    out.push([mix(foot, R, t ** (belly || 0.7)) , mix(0.003, H - 0.0016, t)])
  }
  const over = [[R - 0.0004, H - 0.0006], [R - wall * 0.35, H], [R - wall * 0.7, H - 0.0003], [R - wall, H - 0.0018]]
  const inside = []
  for (let i = 0; i <= 14; i++) {
    const t = 1 - i / 14
    inside.push([mix(foot - wall * 0.8, R - wall, t ** (belly || 0.7)), mix(0.0085, H - 0.003, t)])
  }
  inside.push([foot * 0.7, 0.006], [foot * 0.4, 0.0052], [0, 0.005])
  const profile = [...out, ...over, ...inside],
    g = turned(profile, seg)
  // Lathe v is even by point; remap so decoration sits true on the wall.
  const p = g.attributes.position,
    uv = g.attributes.uv,
    m = profile.length
  const isOut = (i) => i % m < out.length + 1
  for (let i = 0; i < p.count; i++) uv.setY(i, isOut(i) ? clamp(p.getY(i) / H) : 0.06)
  if (chip)
    bend(g, (v, i) => {
      const a = atan2(v.x, v.z) - chip.at,
        d = hypot(a / chip.wide, (H - v.y) / chip.deep)
      if (d < 1.25 && v.y > H * 0.6) {
        const k = step(1.25, 0.2, d) * (0.85 + 0.35 * noise(a * 60, v.y * 900))
        v.y -= chip.deep * 0.72 * k * (v.y > H - chip.deep * 1.4 ? 1 : 0.2)
        const r = hypot(v.x, v.z),
          s = (r - 0.0007 * k * (isOut(i) ? 1 : -0.4)) / r
        v.x *= s
        v.z *= s
      }
    })
  return { g, isOut, inner: R - wall }
}
function cupThing({ id, label = '', text = '' }) {
  const k = kit(id === 'cup' ? -0.5 : -0.35)
  if (id === 'glass') {
    // Wine glass: bowl, drawn stem, wide foot, a third full.
    const bowl = [[0.0032, 0.088], [0.006, 0.0905], [0.018, 0.095], [0.03, 0.105], [0.0375, 0.12], [0.0398, 0.138], [0.0385, 0.158], [0.035, 0.18], [0.0333, 0.192], [0.0329, 0.1927], [0.0324, 0.192], [0.034, 0.18], [0.0374, 0.158], [0.0387, 0.138], [0.0364, 0.12], [0.029, 0.1062], [0.017, 0.0965], [0, 0.0935]]
    const stem = [[0, 0], [0.034, 0], [0.0352, 0.0008], [0.034, 0.0016], [0.018, 0.0034], [0.008, 0.0066], [0.0042, 0.014], [0.0031, 0.03], [0.0029, 0.055], [0.0032, 0.078], [0.0052, 0.0895], [0.0, 0.0935]]
    k.put(glass('crystal', 0xe8eef0, 0.1, 4), turned(bowl, 64, 3))
    k.put(glass('crystal stem', 0xdfe8ea, 0.34, 3), turned(stem, 48, 4))
    const wine = turned([[0, 0.0942], [0.016, 0.0972], [0.0284, 0.107], [0.0356, 0.12], [0.0378, 0.1335], [0.0374, 0.1337], [0.036, 0.133], [0.02, 0.1328], [0, 0.1328]], 56)
    k.put(phys('wine', { roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.02, side: T.DoubleSide, transparent: true, opacity: 0.93 }), tone(wine, (x, y) => blend(0x1c0207, 0x4a0812, step(0.0935, 0.134, y) * 0.8)))
    // Lipstick on the rim
    k.put(matte(), skin((u, v) => { const a = 0.35 + (u - 0.5) * 0.62, y = 0.1905 - v * 0.0075 * (1 - (abs(u - 0.5) * 2) ** 2.4 * 0.8), r = 0.0338 + v * 0.0008; return [sin(a) * r, y, cos(a) * r] }, 18, 4), { hue: 0xa63a4a })
    return k.done()
  }
  if (id === 'flask') {
    // Steel vacuum flask in tartan enamel, its cap standing beside it as the second cup.
    const tartan = once('mat:tartan', () => {
      const t = drawn('tartan', 1024, 720, (c, w, h) => {
        c.fillStyle = '#b0413a'
        c.fillRect(0, 0, w, h)
        for (const [o, ink, s] of [[0, 'rgba(26,62,52,.6)', 58], [70, 'rgba(26,62,52,.6)', 22], [104, 'rgba(244,214,128,.85)', 5], [34, 'rgba(244,238,222,.65)', 4]])
          for (let i = -1; i < 9; i++) (c.fillStyle = ink), c.fillRect(i * 128 + o, 0, s, h), c.fillRect(0, i * 128 + o, w, s)
        for (let i = 0; i < h; i += 3) rule(c, 0, i, w, i, 'rgba(0,0,0,.07)', 1)
        const r = seeded(4)
        // Enamel worn thin where a hand closes round it, chipped to the metal at both ends, scratched by keys in a bag.
        for (let i = 0; i < 420; i++) { const x = w * 0.3 + (r() + r() - 1) * 210, y = h * 0.5 + (r() + r() - 1) * 250, a = (r() - 0.5) * 0.9 + 1.4, l = 10 + r() * 44; rule(c, x, y, x + cos(a) * l, y + sin(a) * l, `rgba(236,206,186,${0.05 + r() * 0.11})`, 1 + r() * 3) }
        for (let i = 0; i < 46; i++) { const x = r() * w, y = r() * h, a = r() * TAU, l = 14 + r() ** 2 * 130; rule(c, x, y, x + cos(a) * l, y + sin(a) * l, `rgba(222,216,206,${0.25 + r() * 0.4})`, 0.8 + r()) }
        const chipAt = (x, y, q) => { for (const [k, ink] of [[1.35, 'rgba(58,26,22,.85)'], [1, '#b9bab8']]) { c.fillStyle = ink, c.beginPath(); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, d = q * k * (0.6 + 0.6 * noise(x + cos(a) * 2, y + sin(a) * 2)); c[i ? 'lineTo' : 'moveTo'](x + cos(a) * d * 1.3, y + sin(a) * d) } c.fill() } }
        for (let i = 0; i < 90; i++) chipAt(r() * w, r() < 0.72 ? h - r() * r() * 46 : r() < 0.6 ? r() * r() * 34 : r() * h, 1.6 + r() * r() * 8)
      })
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.repeat.set(1, 1)
      return new T.MeshPhysicalMaterial({ map: t, roughness: 0.95, roughnessMap: dulled(), clearcoat: 0.5, clearcoatRoughness: 0.6, clearcoatRoughnessMap: dulled(), vertexColors: true })
    })
    k.put(tartan, new T.CylinderGeometry(0.0375, 0.0375, 0.165, 96, 1, true), { at: [-0.045, 0.1015, 0] })
    k.put(dullSteel(), turned([[0, 0.001], [0.034, 0.001], [0.0365, 0.0025], [0.0385, 0.006], [0.0385, 0.018], [0.0377, 0.02]], 96), { at: [-0.045, 0, 0] })
    k.put(dullSteel(), turned([[0.0377, 0.183], [0.0385, 0.1845], [0.0385, 0.189], [0.036, 0.196], [0.029, 0.203], [0.0272, 0.206], [0.0272, 0.216], [0.026, 0.2175]], 96), { at: [-0.045, 0, 0] })
    k.put(plastic(), turned([[0.0258, 0.2165], [0.0258, 0.2235], [0.0245, 0.2255], [0.012, 0.226], [0.0115, 0.2305], [0.01, 0.232], [0, 0.232]], 40), { at: [-0.045, 0, 0], hue: 0x2b2b2d })
    // The two caps that serve as cups: brushed steel gone dull, a rolled lip smooth enough to drink from.
    const cup = [[0, 0.002], [0.024, 0.002], [0.0255, 0.0005], [0.0275, 0.0025], [0.0315, 0.02], [0.0336, 0.0435], [0.0342, 0.0466], [0.0349, 0.0478], [0.0351, 0.0489], [0.0346, 0.0499], [0.0338, 0.0501], [0.0331, 0.0495], [0.0328, 0.048], [0.0305, 0.02], [0.0262, 0.006], [0, 0.0045]]
    const worn = (g) => tone(g, (x, y, z) => new T.Color().setScalar(0.72 + 0.28 * step(0.044, 0.0485, y) - 0.2 * noise(x * 160, y * 90, z * 160)))
    const tea = (r, y, seed) => {
      // Darker where it is deep; a pale sky in one side of it, the shade of the lip in the other, a few bubbles at the edge.
      const g = turned([[0, y], ...Array.from({ length: 9 }, (_, i) => [r * (0.12 + i * 0.1), y]), [r * 0.955, y + 0.0002], [r * 0.985, y + 0.0007], [r, y + 0.0014]], 72)
      k.put(phys('tea', { roughness: 0.12, specularIntensity: 0.7, clearcoat: 0.4, clearcoatRoughness: 0.05, side: T.DoubleSide }), tone(g, (x, _, z) => {
        const q = hypot(x, z) / r, a = atan2(x, z) - 0.6, c = blend(0x3a1204, 0x9c4714, q ** 3.2)
        c.lerp(rgb(0xa9a08e), 0.34 * step(0.35, 0.8, q) * step(0.97, 0.86, q) * step(0.55, 0.95, cos(a)))
        return c.multiplyScalar(1 - 0.45 * step(0.6, 1, q) * step(0.2, 0.9, -cos(a)))
      }), seed.at)
      const s = seeded(seed.n)
      for (let i = 0; i < 9; i++) { const a = 2.2 + s() * 1.5, q = r * (0.93 - s() * 0.07); k.put(glass('bubble', 0xe9c49a, 0.55, 3), ball(0.0006 + s() * 0.0009, 10, 6), { at: [seed.at.at[0] + sin(a) * q, y + 0.0003, seed.at.at[2] + cos(a) * q], size: [1, 0.6, 1] }) }
    }
    k.put(dullSteel(), worn(turned(cup, 96)), { at: [0.05, 0, 0.018] }), tea(0.0322, 0.0385, { n: 3, at: { at: [0.05, 0, 0.018] } })
    k.put(dullSteel(), worn(turned(cup, 96)), { at: [0.028, 0, -0.056] }), tea(0.0318, 0.0345, { n: 8, at: { at: [0.028, 0, -0.056] } })
    return k.done()
  }
  if (id === 'mug') {
    const R = 0.041,
      H = 0.094,
      m = mugShape(R, H, { foot: 0.039, wall: 0.0036 })
    const cold = /cold/i.test(label)
    k.put(potted('joke', (c, w, h) => {
      c.fillStyle = '#bfb39c'
      c.fillRect(0, 0, w, h)
      const sp = (x) => {
        const o = { font: MONO, bold: 'bold', align: 'center' }
        print(c, 'There are only two', x, h * 0.3, 27, { ...o, ink: '#2c3440' })
        print(c, 'hard problems:', x, h * 0.385, 27, { ...o, ink: '#2c3440' })
        print(c, '1. naming things', x, h * 0.52, 24, { ...o, ink: '#a5452e' })
        print(c, '2. knowing when to stop', x, h * 0.6, 24, { ...o, ink: '#a5452e' })
        print(c, '3. counting', x, h * 0.68, 24, { ...o, ink: '#a5452e' })
      }
      sp(w * 0.03 + w), sp(w * 0.03), sp(w * 0.53)
    }), tone(m.g, (x, y, z, i) => {
      // Lip and foot rubbed to the clay, rings inside from every cup that was forgotten.
      const c = new T.Color().setScalar(m.isOut(i) ? 1 : 0.97 - 0.32 * step(H, H * 0.55, y)), rubbed = max(step(H - 0.006, H - 0.001, y) * step(0.3, 0.65, noise(x * 210 + 9, z * 210)), step(0.008, 0.001, y) * 0.7)
      if (!m.isOut(i)) for (const ring of [0.058, 0.066, 0.079]) c.lerp(rgb(0x6a4424), 0.75 * max(0, 1 - abs(y - ring + 0.001 * sin(atan2(x, z) * 3)) / 0.003))
      return c.lerp(rgb(0xb98f64), rubbed * 0.8)
    }), { turn: [0, 0.5, 0] })
    k.put(glaze(), loopHandle(R - 0.002, H * 0.8, H * 0.24, 0.027, 0.0046, 0.0004), { hue: 0xb9ad96 })
    const y = cold ? 0.05 : 0.072
    k.put(liquid(), drink(m.inner - 0.0002, y, 0x1d0f08, 0x4a2814))
    if (cold) k.put(matte(), turned([[m.inner - 0.0002, 0.0618], [m.inner - 0.0007, 0.0626], [m.inner - 0.0002, 0.0636]], 48), { hue: 0x7a5636 })
    return k.done()
  }
  if (/hot/i.test(label)) {
    // Ward teacup, saucer, spoon: the green everyone's grandmother had.
    const R = 0.0435,
      H = 0.062,
      m = mugShape(R, H, { foot: 0.022, wall: 0.0026, belly: 0.46 })
    const green = 0xa9c9b2
    k.put(glaze(), turned([[0, 0.003], [0.02, 0.003], [0.024, 0], [0.027, 0.0008], [0.03, 0.0035], [0.05, 0.0075], [0.068, 0.0135], [0.0715, 0.0155], [0.0712, 0.0166], [0.069, 0.0162], [0.05, 0.0105], [0.03, 0.0062], [0.0255, 0.0052], [0.024, 0.0042], [0, 0.0042]], 64), { hue: green })
    tone(m.g, (x, y, z, i) => blend(green, 0xf0ede2, m.isOut(i) ? 0 : 1).multiplyScalar(m.isOut(i) ? 1 : 1 - 0.25 * step(H, H * 0.4, y)))
    k.put(glaze(), m.g, { at: [0, 0.0046, 0] })
    k.put(glaze(), loopHandle(R - 0.003, H * 0.84, H * 0.36, 0.022, 0.003, 0.005), { at: [0, 0.0046, 0], hue: green })
    k.put(liquid(), drink(m.inner - 0.0008, 0.056, 0x4a1c06, 0xa85a1c))
    spoon(k, [-0.031, 0.0198, 0.0455], 0.12)
    return k.done()
  }
  // Ana's blue cup, chipped at the rim where the hand always finds it.
  const R = 0.0445,
    H = 0.074,
    chip = { at: 0.75, wide: 0.16, deep: 0.0055 },
    m = mugShape(R, H, { foot: 0.029, wall: 0.0034, belly: 0.52, seg: 120, chip })
  // Inside too the specks sit where they are, instead of one row of them being drawn out into streaks.
  for (let i = 0, { position, uv } = m.g.attributes; i < uv.count; i++) uv.setY(i, clamp(position.getY(i) / H))
  const second = id === 'second' // a guest's cup from the same shelf, cream, with a little cold tea left in it
  const speck = once('mat:bluecup', () => {
    const t = drawn('bluecup', 1024, 512, (c, w, h) => {
      const g = c.createLinearGradient(0, h, 0, 0)
      g.addColorStop(0, '#7fa3cf'), g.addColorStop(0.12, '#ffffff'), g.addColorStop(0.9, '#ffffff'), g.addColorStop(1, '#b9c9e2')
      c.fillStyle = g
      c.fillRect(0, 0, w, h)
      const r = seeded(6)
      for (let i = 0; i < 900; i++) (c.fillStyle = r() > 0.35 ? 'rgba(20,34,70,.34)' : 'rgba(255,255,255,.4)'), c.beginPath(), c.arc(r() * w, r() * h, 0.6 + r() * r() * 2.8, 0, TAU), c.fill()
      for (let i = 3; i < 26; i++) rule(c, 0, h * (i / 27), w, undefined, 'rgba(30,50,96,.07)', 2 + r() * 3)
      // Fine cracks in the glaze, tea long since drawn into them
      for (let i = 0; i < 70; i++) { let x = r() * w, y = r() * h, a = r() * TAU; c.strokeStyle = `rgba(84,54,30,${0.3 + r() * 0.35})`, c.lineWidth = 1.2 + r() * 1.1, c.beginPath(), c.moveTo(x, y); for (let j = 0; j < 7; j++) (a += (r() - 0.5) * 1.3), (x += cos(a) * 15), (y += sin(a) * 11), c.lineTo(x, y); c.stroke() }
    })
    t.wrapS = T.RepeatWrapping
    return new T.MeshPhysicalMaterial({ map: t, roughness: 1, roughnessMap: dulled(), clearcoat: 0.45, clearcoatRoughness: 0.7, clearcoatRoughnessMap: dulled(), vertexColors: true, side: T.DoubleSide })
  })
  // The clay shows through along the lip and the foot, more on the side one drinks from; inside, rings where tea has stood.
  tone(m.g, (x, y, z, i) => {
    const a = atan2(x, z) - chip.at,
      d = hypot(a / chip.wide, (H - y) / chip.deep)
    const base = m.isOut(i) ? (second ? blend(0xe6d9bd, 0xb59a72, step(0.02, 0.0, y)) : blend(0x0a72dc, 0x07489c, step(0.02, 0.0, y))) : blend(0xd9e2ea, 0x9fb3c8, step(H, H * 0.3, y))
    if (y < 0.0012) return rgb(0xc4ab8a)
    if (abs(y - (H - 0.001)) < 0.0022) base.lerp(rgb(0x7d92ad), 0.35)
    const lip = step(H - 0.0062, H - 0.0012, y) * step(0.25, 0.62, noise(x * 210 + 3, z * 210)) * (0.75 + 0.25 * cos(a)), foot = step(0.0085, 0.002, y) * noise(x * 210, z * 210 + 5)
    if (m.isOut(i) || lip > 0) base.lerp(rgb(0xc79a68), clamp(max(lip, m.isOut(i) ? foot * 0.8 : 0)))
    else for (const [ring, much] of second ? [[0.0325, 0.95], [0.041, 0.6], [0.052, 0.4]] : [[0.0645, 0.95]]) base.lerp(rgb(0x8a5a2c), much * max(0, 1 - abs(y - ring + 0.0012 * sin(a * 3)) / 0.0044))
    return y > H * 0.8 ? base.lerp(rgb(0xe3cfae), step(1.12, 0.86, d)) : base
  })
  k.put(speck, m.g)
  k.put(speck, loopHandle(R - 0.0029, H * 0.82, H * 0.34, 0.026, 0.0038, 0.0058), { hue: second ? 0xdccba8 : 0x0a72dc })
  const broth = /broth/i.test(text), clear = /cold that you laugh|smells of salt/.test(text) // spring water, sea spray
  k.put(liquid(), drink(second ? 0.0342 : m.inner - 0.0011, second ? 0.028 : 0.06, clear ? 0x6fa3ad : broth ? 0x96601a : 0x421804, clear ? 0xbfdfe2 : broth ? 0xd09a3c : 0x9a5018))
  if (broth) {
    const r = seeded(9)
    for (let i = 0; i < 26; i++) {
      const a = r() * TAU,
        d = sqrt(r()) * 0.034
      if (i < 17) k.put(liquid(), turned([[0, 0.0005], [0.7, 0.0003], [1, 0]].map(([q, y]) => [q * (0.0009 + r() * 0.0024), y]), 14), { at: [cos(a) * d, 0.06, sin(a) * d], hue: 0xe9bd5c })
      else k.put(matte(), box(0.003 + r() * 0.002, 0.0005, 0.0018, 0.0002, 1), { at: [cos(a) * d, 0.0604, sin(a) * d], turn: [0.1, r() * 3, 0], hue: 0x4f7234 })
    }
  }
  return k.done()
}
function spoon(k, at, yaw, l = 0.13) {
  const bowl = skin((u, v) => {
    const a = u * TAU,
      r = v
    return [sin(a) * 0.0135 * r * 1.45, -0.0042 * (1 - r * r) , cos(a) * 0.0135 * r]
  }, 28, 8)
  k.put(steel(), bowl, { at, turn: [0, yaw, 0.02] })
  k.put(steel(), swept([[0.019, 0.0002, 0], [0.034, 0.0035, 0], [0.07, 0.0052, 0], [l - 0.012, 0.004, 0], [l, 0.0034, 0]], (t) => 0.0019 + 0.0022 * step(0.5, 1, t), { along: 26, around: 10, flat: 0.42 }).scale(1, 1, 1), { at, turn: [0, yaw, 0.02] })
}
function platesThing() {
  const k = kit(0.2),
    r = seeded(4)
  const profile = [[0, 0.0028], [0.05, 0.0028], [0.056, 0], [0.0605, 0.0002], [0.063, 0.0028], [0.078, 0.0062], [0.092, 0.0125], [0.112, 0.0178], [0.1155, 0.0192], [0.1158, 0.0206], [0.1145, 0.0212], [0.111, 0.0204], [0.092, 0.0154], [0.079, 0.0092], [0.066, 0.0062], [0, 0.0058]]
  const wet = once('mat:plate', () => {
    const t = drawn('plate', 1024, 1024, (c, w) => {
      stock(c, w, w, '#eeeae0', 5, 0.35)
      const ring = (R, W, ink) => ((c.strokeStyle = ink), (c.lineWidth = W), c.beginPath(), c.arc(w / 2, w / 2, R * w, 0, TAU), c.stroke())
      ring(0.478, 9, 'rgba(38,72,132,.88)')
      ring(0.462, 2.5, 'rgba(38,72,132,.8)')
      ring(0.383, 2.5, 'rgba(38,72,132,.6)')
      const q = seeded(8)
      for (let i = 0; i < 24; i++) {
        c.save()
        c.translate(w / 2, w / 2)
        c.rotate((i / 24) * TAU)
        c.fillStyle = 'rgba(38,72,132,.8)'
        c.beginPath()
        c.ellipse(0, -0.424 * w, 6, 17, 0.5, 0, TAU), c.ellipse(9, -0.42 * w, 5, 14, -0.7, 0, TAU)
        c.fill()
        c.restore()
      }
      for (let i = 0; i < 90; i++) {
        const a = q() * TAU,
          d = sqrt(q()) * w * 0.34,
          b = q() * TAU,
          l = 20 + q() * 90
        rule(c, w / 2 + cos(a) * d, w / 2 + sin(a) * d, w / 2 + cos(a) * d + cos(b) * l, w / 2 + sin(a) * d + sin(b) * l, 'rgba(120,120,126,.13)', 1)
      }
    })
    return new T.MeshPhysicalMaterial({ map: t, color: 0xb9b2a6, roughness: 0.3, clearcoat: 0.4, clearcoatRoughness: 0.08, vertexColors: true })
  })
  let top
  // The upper two come off the pile one by one (deeds). Each turns about its own middle.
  const loose = [4, 3].map((i) => {
    const g = new T.Group()
    g.position.y = i * 0.0066
    k.inner.add(g)
    return g
  })
  k.root.userData.loose = loose
  for (let i = 0; i < 5; i++) {
    const g = facing(turned(profile, i < 4 ? 56 : 80), 0.232, 0.232, { flat: true })
    // Contact shade: only the rim of a covered plate sees light.
    if (i < 2) tone(g, (x, y, z) => mix(0.35, 1, step(0.075, 0.115, hypot(x, z))) * (y < 0.012 ? 0.75 : 1))
    top = { into: loose[4 - i], at: [(r() - 0.5) * 0.007, i > 2 ? 0 : i * 0.0066, (r() - 0.5) * 0.007], turn: [(r() - 0.5) * 0.012, r() * 6, (r() - 0.5) * 0.012] }
    k.put(wet, g, top)
  }
  // Suds: a drift of bubbles sliding toward one side, each a clear shell
  const suds = glass('suds', 0xffffff, 0.24, 2)
  suds.clearcoat = 0.2
  suds.roughness = 0.12
  const y = 0.006 // the suds lie on the topmost plate, until it has been washed (prologue.js)
  const foam = new T.Group()
  loose[0].add(foam)
  loose[0].userData.foam = foam
  for (let i = 0; i < 95; i++) {
    const a = 0.6 + (r() - 0.5) * 1.5 * (i % 3 ? 0.6 : 1.4),
      d = 0.045 + (r() + r() - 1) * 0.034,
      s = 0.0011 + r() ** 3 * 0.0058
    k.put(suds, new T.IcosahedronGeometry(s, s > 0.003 ? 2 : 1), { into: foam, at: [cos(a) * d, y + s * 0.5 + (r() < 0.3 ? s : 0) + max(0, d - 0.066) * 0.32, sin(a) * d] })
  }
  for (let i = 0; i < 26; i++) {
    const a = r() * TAU,
      d = r() * 0.06,
      s = 0.0008 + r() * 0.0017
    k.put(suds, new T.SphereGeometry(s, 10, 5, 0, TAU, 0, PI / 2), { into: foam, at: [cos(a) * d, y - 0.0001, sin(a) * d], size: [1.2, 0.6, 1] })
  }
  return k.done()
}

// ---------- cloth ----------
const weave = (key, base, draw) => {
  const t = drawn('weave' + key, 1024, 1024, (c, w, h) => {
    c.fillStyle = base
    c.fillRect(0, 0, w, h)
    draw?.(c, w, h)
    for (let i = 0; i < h; i += 3) rule(c, 0, i, w, undefined, 'rgba(0,0,0,.055)', 1), rule(c, i, 0, i, h, 'rgba(255,255,255,.05)', 1)
    const r = seeded(4)
  })
  t.wrapS = t.wrapT = T.RepeatWrapping
  return t
}
/** Cloth folded in flat layers: one strip running back and forth, w wide, with soft bends and visible thickness. */
function folded(k, mat, { w = 0.24, d = 0.17, layers = 4, thick = 0.0042, seed = 1, crown = 0.004, slack = 0.004, hem = 0.0016, uv = [1, 1], shift = 0.004 } = {}) {
  const r = seeded(seed),
    pts = []
  let y = hem + 0.0004
  const R = thick / 2
  for (let i = 0; i < layers; i++) {
    const dir = i % 2 ? -1 : 1,
      a = d / 2 - R - r() * shift,
      b = d / 2 - R - r() * shift
    const n = 14
    for (let j = 0; j <= n; j++) pts.push([(-a + (j / n) * (a + b)) * dir, y])
    if (i < layers - 1) for (let j = 1; j < 8; j++) pts.push([(b + sin((j / 8) * PI) * R) * dir, y + R - cos((j / 8) * PI) * R])
    y += thick
  }
  const H = y,
    N = pts.length - 1,
    nx = 34
  const run = [0]
  for (let i = 1; i <= N; i++) run.push(run[i - 1] + hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  const place = (u, i, side) => {
    const p = pts[i],
      q = pts[min(N, i + 1)],
      o = pts[max(0, i - 1)],
      tx = q[0] - o[0],
      ty = q[1] - o[1],
      l = hypot(tx, ty) || 1
    const x = (u - 0.5) * w,
      up = p[1] / H
    const z = p[0] + (-ty / l) * hem * side * 0.5,
      yy = p[1] + (tx / l) * hem * side * 0.5
    const layer = floor(p[1] / thick)
    const wander = noise(u * 2.2 + layer * 3.7, z * 9, seed) * shift * 0.6
    return [
      x + (abs(u - 0.5) * 2) ** 8 * noise(layer * 1.7, z * 16, seed) * shift * 1.3,
      max(0.0002, yy + up * crown * (1 - (u * 2 - 1) ** 2) + up * slack * (noise(u * 3.2 + seed, z * 15) * 0.6 + noise(u * 6.5, z * 26, seed) * 0.28)),
      z + wander,
    ]
  }
  // Shade: bends stay lit, the space between layers darkens.
  const shade = (i) => {
    const e = clamp((abs(pts[i][0]) - d * 0.36) / (d * 0.13)),
      top = i > N - 14
    return top ? 1 : mix(0.45, 0.94, e)
  }
  for (const side of [1, -1]) {
    const g = skin((u, v) => place(u, Math.round(v * N), side), nx, N)
    const a = g.attributes.uv
    for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * uv[0], (run[Math.round(a.getY(i) * N)] / (d * layers)) * uv[1])
    const col = []
    for (let i = 0; i < a.count; i++) col.push(side > 0 ? shade(floor(i / (nx + 1))) : shade(floor(i / (nx + 1))) * 0.92)
    tone(g, (x, y, z, i) => col[i])
    k.put(mat, g)
  }
  for (const u of [0, 1]) {
    const g = skin((s, v) => place(u, Math.round(v * N), s * 2 - 1), 2, N)
    k.put(mat, tone(g, 0.86))
  }
  return H + crown
}
/** A cloth thrown down: a sheet whose folds are ridges along given lines [x,z,angle,height,width]. */
function rumpled(w, d, ridges, { seed = 1, nx = 70, nz = 56, edge = 0.0016, rough = 0.0018, over = 0 } = {}) {
  const g = new T.PlaneGeometry(w, d, nx, nz).rotateX(-PI / 2)
  return bend(
    g,
    (p) => {
      let y = edge
      const wx = p.x + noise(p.x * 14, p.z * 14, seed) * 0.012,
        wz = p.z + noise(p.x * 13 + 5, p.z * 13, seed) * 0.012
      for (const [x, z, a, h, s, long = 0.12] of ridges) {
        const c = (wx - x) * cos(a) + (wz - z) * sin(a),
          l = -(wx - x) * sin(a) + (wz - z) * cos(a)
        // Leaning fold: steep on one side, soft on the other
        const k = c > 0 ? c / (s * 0.62) : c / (s * 1.5)
        y += h * exp(-k * k) * exp(-((l / long) ** 4))
      }
      y += (fbm(p.x * 22, p.z * 22, seed) + 0.5) * rough
      const ex = abs(p.x / w) * 2,
        ez = abs(p.z / d) * 2,
        e = max(ex, ez)
      y *= 1 - 0.35 * e ** 10
      p.x += noise(p.z * 9, seed, 1) * 0.006 * ex
      p.z += noise(p.x * 9, seed, 4) * 0.006 * ez
      p.y = max(0.0006, y)
      if (over) p.y -= max(0, abs(p.x) - over) ** 2 * 8
    },
    false,
  )
}
const hollows = (g, top) => tone(g, (x, y) => mix(0.62, 1.0, step(0, top, y)))

function clothThing({ id, label }) {
  if (id === 'towel') {
    const k = kit(0.3)
    const m = cloth('towel', 'linen', { map: weave('towel', '#ebe5d6', (c, w, h) => {
      // Worn thin in the middle, the stripes washed nearly away
      for (const [y, s, a] of [[0.045, 26, 0.85], [0.082, 9, 0.8], [0.105, 9, 0.75], [0.918, 26, 0.85], [0.892, 9, 0.8], [0.955, 9, 0.75]]) (c.fillStyle = `rgba(62,92,140,${a})`), c.fillRect(0, y * h, w, s)
      for (const x of [0.055, 0.9]) (c.fillStyle = 'rgba(62,92,140,.6)'), c.fillRect(x * w, 0, 12, h), c.fillRect(x * w + 24, 0, 40, h)
      const r = seeded(7)
      for (let i = 0; i < 9; i++) {
        const x = w * (0.3 + r() * 0.4),
          y = h * r(),
          g = c.createRadialGradient(x, y, 0, x, y, 90)
        g.addColorStop(0, 'rgba(190,164,116,.22)'), g.addColorStop(1, 'rgba(190,164,116,0)')
        c.fillStyle = g
        c.fillRect(0, 0, w, h)
      }
    }), u: 3, normal: 1.1 })
    folded(k, m, { w: 0.24, d: 0.16, layers: 5, thick: 0.0046, seed: 3, crown: 0.006, slack: 0.007, shift: 0.007, uv: [1, 1.02] })
    return k.done()
  }
  if (id === 'apron') {
    const k = kit(0.24)
    const check = cloth('apron', 'linen', { map: weave('apron', '#e9e2d0', (c, w) => {
      const n = 24,
        s = w / n
      for (let i = 0; i < n; i += 2) (c.fillStyle = 'rgba(150,48,44,.55)'), c.fillRect(i * s, 0, s, w), c.fillRect(0, i * s, w, s)
    }), u: 3 })
    const y = folded(k, check, { w: 0.25, d: 0.185, layers: 4, thick: 0.0044, seed: 9, crown: 0.005, slack: 0.006, shift: 0.006, uv: [1, 2.6] })
    // Patch pocket with a white binding, and the ties gathered over the top
    const lift = (x, z) => y + 0.0012 + 0.0016 * noise(x * 20, z * 20, 4)
    const pocket = bend(new T.PlaneGeometry(0.105, 0.08, 20, 14).rotateX(-PI / 2), (p) => ((p.x -= 0.045), (p.z += 0.03), (p.y = lift(p.x, p.z) - 0.0006 + 0.0022 * exp(-(((p.z + 0.01) / 0.012) ** 2)) - (p.x + 0.045) ** 2 * 0.5)), false)
    for (let i = 0, a = pocket.attributes.uv; i < a.count; i++) a.setXY(i, a.getX(i) * 0.42, a.getY(i) * 0.4)
    k.put(check, pocket, { hue: 0xf2e6dc })
    k.put(cloth('tape', 'linen', { map: weave('tape', '#e8e0cc'), u: 2 }), swept([[-0.098, y + 0.0014, -0.0105], [-0.045, y + 0.0036, -0.0112], [0.008, y + 0.0014, -0.0105]], 0.0034, { along: 24, around: 8, flat: 0.3 }), { hue: 0xf4eee0 })
    const tie = (pts) => {
      const c = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))),
        n = 60
      k.put(cloth('tape', 'linen', {}), skin((u, v) => {
        const p = c.getPoint(v),
          t = c.getTangent(v),
          roll = sin(v * 7) * 0.5
        return [p.x - t.z * (u - 0.5) * 0.012 * cos(roll), p.y + sin(roll) * (u - 0.5) * 0.009 + 0.002, p.z + t.x * (u - 0.5) * 0.012 * cos(roll)]
      }, 4, n), { hue: 0xf4eee0 })
    }
    tie([[0.12, y, -0.06], [0.06, y + 0.006, -0.05], [0.03, y + 0.004, 0.0], [0.075, y + 0.008, 0.03], [0.1, y + 0.003, 0.0], [0.07, y + 0.009, -0.028], [0.105, y + 0.002, 0.05], [0.118, 0.003, 0.108], [0.09, 0.001, 0.14]])
    tie([[0.12, y, -0.055], [0.09, y + 0.004, -0.02], [0.05, y + 0.012, 0.012], [0.03, y + 0.002, 0.055], [0.055, y - 0.001, 0.088], [0.03, 0.002, 0.118], [-0.01, 0.001, 0.125]])
    return k.done()
  }
  if (id === 'hand') {
    // His cardigan, folded on the blanket under his hand: thick knitting, a ribbed front, leather buttons, a darned elbow.
    const k = kit(0.12), S = 8
    const knitted = (key, base, rib) => once('mat:' + key, () => {
      const lay = (c, w, h, lit) => {
        for (let y = 0; y < h; y += S) for (let x = 0; x < w; x += S) for (const q of [-1, 1]) {
          c.save(), c.translate(x + S / 2 + q * S * 0.235, y + S / 2), c.rotate(rib ? q * -0.14 : q * -0.46)
          const g = c.createLinearGradient(-S * 0.25, 0, S * 0.25, 0)
          lit(g, rib && (x / S) % 4 > 1 ? 0.66 : 1)
          c.fillStyle = g, c.beginPath(), c.ellipse(0, 0, S * 0.27, S * 0.66, 0, 0, TAU), c.fill(), c.restore()
        }
      }
      const map = drawn(key, 128, 128, (c, w, h) => {
        c.fillStyle = '#' + rgb(base).multiplyScalar(0.62).getHexString(), c.fillRect(0, 0, w, h)
        lay(c, w, h, (g, q) => [[0, 0.8], [0.45, 1.08], [1, 0.82]].forEach(([t, b]) => g.addColorStop(t, '#' + rgb(base).multiplyScalar(b * q).getHexString())))
        const r = seeded(9)
        for (let i = 0; i < 56; i++) { const x = r() * w, y = r() * h; rule(c, x, y, x + (r() - 0.5) * 14, y + (r() - 0.5) * 14, r() > 0.5 ? 'rgba(255,240,220,.16)' : 'rgba(20,10,6,.16)', 0.8) }
      })
      map.wrapS = map.wrapT = T.RepeatWrapping, map.anisotropy = 8
      const bump = relief(key, 128, (c, w, h) => (c.fillStyle = '#101010', c.fillRect(0, 0, w, h), lay(c, w, h, (g, q) => [[0, 40], [0.5, 240], [1, 40]].forEach(([t, b]) => g.addColorStop(t, `rgb(${b * q},${b * q},${b * q})`)))), 1)
      // A small piece, repeated: painting every stitch of the whole would hold up the ward.
      for (const t of [map, bump]) (t.wrapS = t.wrapT = T.RepeatWrapping), t.repeat.set(4, 4)
      return new T.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 0.7, roughness: 1, sheen: 0.4, sheenRoughness: 0.6, sheenColor: 0xffe8d8, vertexColors: true, side: T.DoubleSide })
    })
    const wool = knitted('cardigan', '#c09a68', false), ribbed = knitted('cardiganrib', '#a98455', true)
    const y = folded(k, wool, { w: 0.29, d: 0.215, layers: 3, thick: 0.0185, seed: 4, crown: 0.016, slack: 0.018, shift: 0.01, uv: [3.5, 2.6] })
    const lie = (x, z) => y - 0.011 * (x / 0.145) ** 2 + 0.004 * noise(x * 16, z * 16, 4)
    // A band of ribbing laid on the folded front, following it over its edge.
    const band = (pts, wide, n = 40) => {
      const c = new T.CatmullRomCurve3(pts.map(([x, z]) => new T.Vector3(x, 0, z)), false, 'catmullrom', 0.3)
      const g = skin((u, v) => { const p = c.getPoint(v), t = c.getTangent(v), e = (u - 0.5) * wide, x = p.x - t.z * e, z = p.z + t.x * e; return [x, lie(x, z) + 0.0052 * (1 - (2 * u - 1) ** 6) - 0.001, z] }, 10, n)
      for (let i = 0, a = g.attributes.uv; i < a.count; i++) a.setXY(i, a.getX(i) * 0.5, a.getY(i) * n * 0.05)
      k.put(ribbed, g)
    }
    band([[0.018, 0.1], [0.02, 0.02], [0.012, -0.035], [-0.03, -0.08]], 0.03), band([[0.012, -0.03], [0.04, -0.058], [0.058, -0.078]], 0.028, 24)
    const leather = std('cardiganbutton', { roughness: 0.5 })
    for (const z of [0.085, 0.035, -0.015]) k.put(leather, tone(turned([[0.0075, 0], [0.0085, 0.001], [0.0075, 0.0036], [0.004, 0.0048], [0, 0.0045]], 24), (x, _, q) => blend(0x2e1c10, 0x6a4226, noise(x * 500, q * 500) * 0.8 + 0.2)), { at: [0.0185, lie(0.0185, z) + 0.0062, z], turn: [0, z * 40, 0] })
    // One sleeve comes round from behind and lies across, its cuff turned back once.
    const arm = [[-0.118, -0.045], [-0.112, 0.012], [-0.08, 0.05], [-0.03, 0.064]].map(([x, z], i) => [x, lie(x, z) + [-0.014, 0.001, 0.005, 0.006][i], z])
    k.put(wool, tone(swept(arm, 0.03, { along: 44, around: 20, flat: 0.34 }), (x, q) => mix(0.55, 1, step(y - 0.004, y + 0.012, q))))
    k.put(ribbed, swept([[-0.042, lie(-0.042, 0.062) + 0.0065, 0.062], [-0.02, lie(-0.02, 0.065) + 0.0065, 0.065], [0.0, lie(0, 0.066) + 0.0055, 0.066]], 0.032, { along: 16, around: 20, flat: 0.36 }))
    return k.done()
  }
  if (id === 'cap') return capThing()
  if (id === 'slippers') return slippersThing()
  if (id === 'knit') return knitThing()
  const k = kit(0.3)
  if (/floor cloth/i.test(label ?? '') || /^Wipe/.test(label ?? '')) {
    // A real floor cloth: thick, grey-blue, a waffle weave, two stripes at the hem and one corner that never lies flat.
    folded(k, cloth('floorcloth', 'linen', { map: weave('floorcloth', '#8ba0a6', (c, w, h) => {
      c.fillStyle = 'rgba(40,58,66,.30)'
      for (let x = 0; x < w; x += 26) c.fillRect(x, 0, 7, h)
      for (let y = 0; y < h; y += 26) c.fillRect(0, y, w, 7)
      for (const y of [0.06, 0.1, 0.9, 0.94]) (c.fillStyle = 'rgba(168,60,52,.85)'), c.fillRect(0, y * h, w, 20)
    }), u: 2, normal: 1.6 }), { w: 0.26, d: 0.19, layers: 3, thick: 0.0082, seed: 11, crown: 0.011, slack: 0.016, shift: 0.012 })
    return k.done()
  }
  // Bed linen: a whole sheet, folded small enough to carry on both arms.
  if (/^(Fold the linen|Turn the next bed down)$/.test(label ?? '')) return folded(k, cloth('bed linen', 'linen', { map: weave('bedlinen', '#f4efe3'), u: 5 }), { w: 0.44, d: 0.33, layers: 6, thick: 0.014, seed: 3, crown: 0.012, slack: 0.012, shift: 0.01 }), k.done()
  // Wrung out and laid over somebody's two hands: thin, and lower at its edges.
  if (label === 'Fill the basin') return folded(k, cloth('wet cloth', 'linen', { map: weave('wetcloth', '#dfe6e2'), u: 3 }), { w: 0.4, d: 0.2, layers: 2, thick: 0.006, seed: 8, crown: 0.05, slack: 0.02, shift: 0.02 }), k.done()
  folded(k, cloth('plain cloth', 'linen', { map: weave('plain', '#d9c9a8'), u: 3 }), { seed: 5, layers: 4, thick: 0.007, crown: 0.014, slack: 0.014, shift: 0.014 })
  return k.done()
}
/** A small coat, folded: tawny wool, the paler worn side showing at the lapels, three buttons, one of which does not match. */
function coatThing({ label }) {
  const his = /name in it/.test(label ?? '') // a man's town coat, dark, with a name sewn in; the other is a child's, cut down from a tawny one
  const k = kit(0.2), wool = (id, hue) => cloth(id, 'wool', { map: weave(id, hue), u: 3, normal: 1.2 }, { sheen: 0 }), out = /blouse/i.test(label ?? '') ? cloth('blouse', 'linen', { map: weave('blouse', '#5b84b8'), u: 3, normal: 0.8 }) : his ? wool('towncoat', '#2f3a4c') : wool('coatwool', '#8f5328'), lining = /blouse/i.test(label ?? '') ? out : his ? wool('townlining', '#8b2f34') : wool('coatlining', '#d9ad72')
  folded(k, out, { w: 0.2, d: 0.165, layers: 5, thick: 0.0085, seed: 8, crown: 0.007, slack: 0.004, shift: 0.005, hem: 0.0034 })
  const y = 0.05, lay = (m, pts, r, flat = 0.3) => k.put(m, swept(pts.map(([x, h, z]) => [x, (h - y) / flat, z]), r, { along: 30, around: 14 }), { at: [0, y, 0], size: [1, flat, 1] })
  // Two lapels that meet above the first button, a collar behind them, and the edge the buttons sit beside.
  for (const s of [-1, 1]) lay(lining, [[0.052 * s, y, -0.07], [0.036 * s, y + 0.003, -0.045], [0.006 * s, y + 0.002, -0.012]], 0.015)
  lay(out, [[-0.062, y, -0.066], [-0.03, y + 0.004, -0.078], [0, y + 0.005, -0.081], [0.03, y + 0.004, -0.078], [0.062, y, -0.066]], 0.013, 0.45)
  lay(lining, [[0.011, y + 0.001, -0.01], [0.012, y + 0.001, 0.03], [0.011, y - 0.004, 0.076]], 0.0022, 1)
  for (const [i, hue] of (his ? [0x14161c, 0x14161c, 0x14161c] : [0x3a2418, 0x3a2418, 0xc9a45a]).entries()) k.put(matte(), new T.CylinderGeometry(0.0075, 0.007, 0.0034, 28), { at: [-0.002, y + 0.003 - i * 0.0008, 0.002 + i * 0.028], hue })
  if (his) k.put(matte(), new T.BoxGeometry(0.034, 0.0012, 0.013), { at: [0.026, y + 0.0095, -0.062], hue: 0xf4efe2 }) // the name
  return k.done()
}
function capThing() {
  // A porter's cap: six navy panels, a stitched peak, the badge rubbed bright.
  const k = kit(-0.4)
  const navy = cloth('navy', 'linen', { map: weave('navy', '#18243c', (c, w, h) => {
    const r = seeded(3)
    for (let i = 0; i < 30; i++) {
      const x = r() * w,
        y = r() * h,
        g = c.createRadialGradient(x, y, 0, x, y, 140)
      g.addColorStop(0, 'rgba(120,136,164,.16)'), g.addColorStop(1, 'rgba(120,136,164,0)')
      c.fillStyle = g
      c.fillRect(0, 0, w, h)
    }
  }), u: 4, normal: 0.9 })
  const A = 0.08,
    B = 0.098,
    H = 0.1
  const crown = (u, v, off = 0) => {
    const a = u * TAU,
      t = v * PI * 0.5
    const seam = abs(((u * 6) % 1) - 0.5) * 2
    let r = cos(t) ** 0.72 + off / A
    const sag = 1 - 0.13 * max(0, noise(cos(a) * 1.6 + 3, v * 3, sin(a) * 1.6)) * step(0.15, 0.6, v)
    const puff = 1 + 0.013 * (1 - seam ** 14) * step(1, 0.75, v)
    r *= puff * (0.97 + 0.03 * sag)
    return [sin(a) * A * r, H * (sin(t) ** 0.92) * sag + 0.0012 + off * 0.4, cos(a) * B * r]
  }
  const shell = skin((u, v) => crown(u, v), 132, 34)
  k.put(navy, tone(shell, (x, y, z, i) => {
    const u = shell.attributes.uv.getX(i),
      s = abs(((u * 6) % 1) - 0.5) * 2
    return (s > 0.965 ? 0.66 : 1) * mix(0.82, 1, step(0, 0.03, y))
  }))
  k.put(navy, skin((u, v) => crown(1 - u, v * 0.99, -0.0022), 66, 18), { hue: 0x7f8896 })
  // Twin rows of stitching beside each seam, and the sweatband
  for (let i = 0; i < 6; i++)
    for (const s of [-1, 1]) {
      const p = []
      for (let j = 1; j < 12; j++) p.push(crown((i + s * 0.035) / 6 + (i ? 0 : 1) * (s < 0 ? 1 : 0), (j / 12) * 0.93, 0.0004))
      k.put(matte(), swept(p, 0.00035, { along: 34, around: 4, caps: false }), { hue: 0x66789a })
    }
  k.put(navy, swept(Array.from({ length: 24 }, (_, i) => crown(i / 24, 0.035, 0.0008)), 0.0052, { along: 90, around: 8, closed: true, flat: 0.16 }).scale(1, 1, 1), { hue: 0xc6cedd })
  k.put(navy, new T.SphereGeometry(0.0065, 20, 10), { at: [0, H + 0.001, 0], size: [1, 0.55, 1] })
  // Peak: curved board, edged, with rows of stitches
  const peak = (u, v, off) => {
    const a = (u - 0.5) * 1.75,
      e = 1 - (abs(u - 0.5) * 2) ** 2.6
    const r = B * 0.985 + v * 0.074 * e
    const x = sin(a) * (A * 1.02 + v * 0.022 * e),
      z = cos(a) * r
    return [x, 0.013 + off - v * 0.003 - 1.5 * x * x * (0.5 + v * 0.5), z]
  }
  const lowest = peak(0.02, 0.5, 0)[1]
  for (const [o, f] of [[0.0013, 1], [-0.0013, -1]]) k.put(navy, skin((u, v) => { const p = peak(f > 0 ? u : 1 - u, v, o); return [p[0], max(0.0004, p[1] + 0.004), p[2]] }, 44, 14))
  k.put(navy, swept(Array.from({ length: 25 }, (_, i) => { const p = peak(i / 24, 1, 0.004); return [p[0], max(0.0014, p[1]), p[2]] }), 0.0019, { along: 60, around: 8 }), { hue: 0xb8c2d4 })
  for (let n = 1; n < 6; n++) k.put(matte(), swept(Array.from({ length: 21 }, (_, i) => { const p = peak(0.06 + (i / 20) * 0.88, n / 6, 0.0056); return [p[0], max(0.001, p[1]), p[2]] }), 0.0003, { along: 44, around: 4, caps: false }), { hue: 0x66789a })
  // Badge
  const badge = new T.Group()
  const at = crown(0, 0.33, 0.0012)
  const face = once('mat:badge', () => {
    const t = drawn('badge', 256, 256, (c, w) => {
      const g = c.createRadialGradient(w * 0.42, w * 0.45, 6, w / 2, w / 2, w * 0.5)
      g.addColorStop(0, '#fff0c4'), g.addColorStop(0.6, '#d9b36a'), g.addColorStop(1, '#7d5f2c')
      c.fillStyle = g
      c.fillRect(0, 0, w, w)
      c.strokeStyle = 'rgba(70,48,16,.75)'
      c.lineWidth = 5
      c.beginPath(), c.arc(w / 2, w / 2, w * 0.4, 0, TAU), c.stroke()
      print(c, 'NIGHT PORTER', w / 2, w * 0.4, 30, { font: SERIF, bold: 'bold', align: 'center', ink: 'rgba(80,54,18,.45)', wrap: w * 0.55, max: w * 0.7 })
      print(c, '31', w / 2, w * 0.74, 34, { font: SERIF, bold: 'bold', align: 'center', ink: 'rgba(80,54,18,.7)' })
    })
    return new T.MeshStandardMaterial({ map: t, metalness: 0.85, roughness: 0.3, vertexColors: true })
  })
  const disc = facing(turned([[0, 0.0026], [0.012, 0.0022], [0.0145, 0.0012], [0.015, 0], [0, 0]].reverse(), 40).rotateX(PI / 2), 0.031, 0.031)
  k.put(face, disc, { at: [at[0], at[1], at[2]], turn: [-0.32, 0, 0] })
  return k.done()
}
function slippersThing() {
  const k = kit(0.12)
  const felt = cloth('felt', 'wool', { map: weave('tartanfelt', '#6b3a34', (c, w) => {
    for (const [o, s, ink] of [[0, 110, 'rgba(30,40,44,.55)'], [150, 26, 'rgba(30,40,44,.6)'], [70, 8, 'rgba(232,196,110,.6)'], [196, 6, 'rgba(230,222,206,.5)']])
      for (let i = 0; i < 4; i++) (c.fillStyle = ink), c.fillRect(i * 256 + o, 0, s, w), c.fillRect(0, i * 256 + o, w, s)
  }), u: 3 })
  const fleece = cloth('fleece', 'wool', { map: weave('fleece', '#dccdb0'), u: 2, normal: 1.6 }, { sheen: 0.2 })
  const rubber = matte()
  // Half-widths along the foot, heel (0) to toe (1): [centre, half]
  const plan = (t) => {
    const half = 0.036 * (0.86 + 0.32 * step(0.2, 0.72, t)) * sqrt(max(0, 1 - (abs(t - 0.5) * 2) ** 4.2))
    return [0.006 * sin(t * PI) * step(0.3, 0.8, t), half]
  }
  const L = 0.265
  for (const s of [-1, 1]) {
    const o = { at: [s * 0.054, 0, s * 0.006], turn: [0, s * -0.05, 0] }
    const edge = (n, grow = 0) => Array.from({ length: n + 1 }, (_, i) => {
      const q = (i / n) * TAU,
        t = 0.5 - cos(q) * 0.5,
        [c, h] = plan(t)
      return new T.Vector2((c + Math.sign(sin(q)) * h) * s + Math.sign(sin(q)) * grow * s * 0, -(L * (t - 0.5)))
    })
    const sole = new T.Shape(edge(72))
    k.put(rubber, new T.ExtrudeGeometry(sole, { depth: 0.009, bevelEnabled: true, bevelThickness: 0.0025, bevelSize: 0.0025, bevelSegments: 3 }).rotateX(-PI / 2).translate(0, 0.0025, 0), { ...o, hue: 0x3a2f2a })
    k.put(fleece, facing(new T.ExtrudeGeometry(sole, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.002, bevelSize: -0.001, bevelSegments: 3, curveSegments: 6 }).rotateX(-PI / 2).translate(0, 0.0135, 0), 0.1, 0.1, { flat: true }), { ...o, hue: 0xc2b08e })
    // Upper: arches over the front of the foot, then falls to a low wall round the heel
    const wall = (u, v, inner) => {
      // u runs heel → toe, v from left sole edge over the top to the right sole edge
      const t = min(1, u),
        [c, h] = plan(t)
      const cover = step(0.4, 0.58, t),
        top = mix(0.034, 0.068, step(0.36, 0.62, t)) * mix(1, 0.7, step(0.66, 1, t)) * (0.3 + 0.7 * sqrt(max(0, 1 - max(0, (t - 0.74) / 0.26) ** 2.6)))
      const a = v * PI
      const H = h + 0.0026 - inner * 0.0035
      return { t, c, H, cover, top: top - inner * 0.0032, a, inner }
    }
    const vamp = (inner) => skin((u, v) => {
      const m = wall(1 - 0.57 * (1 - u) ** 1.7, v, inner),
        x = -cos(m.a) * m.H,
        y = 0.011 + (m.top - 0.011) * abs(sin(m.a)) ** 0.62
      const dip = 0.16 * (1 - u) ** 6 * sin(m.a) ** 3
      return [(m.c + x) * s * (inner ? -1 : 1) * (inner ? -1 : 1), y + 0.0015 * noise(u * 5, v * 6, s + 4), L * (m.t - 0.5) - dip * 0.12 + 0.0]
    }, 34, 30)
    const quarter = (inner) => skin((u, v) => {
      // u: round the heel from one side of the vamp to the other; v: up
      const q = mix(-0.53, 0.53, u),
        t = abs(q) < 1e-4 ? 0.0 : clamp((abs(q) / 0.53) ** 1.7 * 0.5, 0, 0.5),
        [c, h] = plan(max(0.0, t))
      const S = Math.sign(q) || 1
      const x = (c * 1 + S * (h + 0.0014 - inner * 0.0035)) * s,
        lift = mix(0.05, 0.044, step(0, 0.3, t)) - 0.009 * step(0.28, 0.46, t)
      const slump = (1 - t * 2) * v * v * 0.012
      return [x * (1 - v * 0.05), 0.011 + v * (lift - 0.011) + noise(u * 7, v * 2, 6) * 0.0014, L * (t - 0.5) + slump - 0.0026 + inner * 0.003]
    }, 60, 10)
    for (const g of [vamp(0), quarter(0)]) k.put(felt, tone(g, (x, y) => mix(0.62, 1, step(0.01, 0.032, y))), o)
    for (const g of [vamp(1), quarter(1)]) k.put(fleece, tone(g, (x, y) => mix(0.42, 0.95, step(0.012, 0.05, y))), o)
    // Fleece collar rolled over the opening
    const collar = []
    for (let i = 0; i <= 16; i++) {
      const v = 0.12 + (i / 16) * 0.76,
        m = wall(0.43, v, 0)
      collar.push([(m.c - cos(m.a) * m.H) * s, 0.0115 + (m.top - 0.011) * sin(m.a) ** 0.62, L * (m.t - 0.5) - 0.0192 * sin(m.a) ** 3])
    }
    k.put(fleece, swept(collar, (t) => 0.0048 + 0.0009 * noise(t * 30, s), { along: 60, around: 10 }), o)
    const heel = []
    for (let i = 0; i <= 26; i++) {
      const q = mix(-0.5, 0.5, i / 26),
        t = clamp((abs(q) / 0.53) ** 1.7 * 0.5, 0, 0.5),
        [c, h] = plan(t)
      heel.push([(c + (Math.sign(q) || 1) * h * (abs(q) < 0.01 ? 0 : 1)) * s * 0.96, mix(0.05, 0.044, step(0, 0.3, t)) - 0.009 * step(0.28, 0.46, t), L * (t - 0.5) + (1 - t * 2) * 0.012 - 0.001])
    }
    k.put(fleece, swept(heel, (t) => 0.0045 + 0.0009 * noise(t * 40, s + 3), { along: 80, around: 10 }), o)
  }
  return k.done()
}
function knitThing() {
  const k = kit(0.12)
  k.inner.scale.setScalar(1.35) // a scarf for a tall boy, wide enough to be read from the doorway
  const S = 32
  const stitches = (c, w, h, lit) => {
    for (let y = 0; y < h; y += S) for (let x = 0; x < w; x += S)
      for (const s of [-1, 1]) {
        c.save()
        c.translate(x + S / 2 + s * S * 0.235, y + S / 2)
        c.rotate(s * -0.46)
        const g = c.createLinearGradient(-S * 0.25, 0, S * 0.25, 0)
        lit(g)
        c.fillStyle = g
        c.beginPath()
        c.ellipse(0, 0, S * 0.235, S * 0.64, 0, 0, TAU)
        c.fill()
        c.restore()
      }
  }
  const knit = once('mat:knit', () => {
    const bands = ['#d8c49c', '#d8c49c', '#b4503f', '#d8c49c', '#4f7f8c', '#4f7f8c', '#b4503f', '#d8c49c']
    const map = drawn('knit', 512, 1024, (c, w, h) => {
      c.fillStyle = '#4a3a2c'
      c.fillRect(0, 0, w, h)
      for (let i = 0; i < 8; i++) {
        c.save()
        c.beginPath()
        c.rect(0, (i * h) / 8, w, h / 8)
        c.clip()
        stitches(c, w, h, (g) => {
          const b = rgb(bands[i])
          const s = (k) => '#' + b.clone().multiplyScalar(k).getHexString()
          g.addColorStop(0, s(0.5)), g.addColorStop(0.45, s(1.25)), g.addColorStop(1, s(0.55))
        })
        c.restore()
      }
      const r = seeded(5)
      for (let i = 0; i < 2600; i++) {
        const x = r() * w,
          y = r() * h
        rule(c, x, y, x + (r() - 0.5) * 12, y + (r() - 0.5) * 12, r() > 0.5 ? 'rgba(255,236,220,.13)' : 'rgba(20,8,10,.14)', 0.8)
      }
    })
    const bump = relief('knit', 512, (c, w, h) => {
      c.fillStyle = '#101010'
      c.fillRect(0, 0, w, h)
      stitches(c, w, h, (g) => (g.addColorStop(0, '#303030'), g.addColorStop(0.5, '#f4f4f4'), g.addColorStop(1, '#303030')))
    }, 1, 2)
    for (const t of [map]) t.wrapS = t.wrapT = T.RepeatWrapping
    return new T.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 3.2, roughness: 1, sheen: 0.12, sheenRoughness: 0.6, sheenColor: 0xffe8d8, vertexColors: true, side: T.DoubleSide })
  })
  // The scarf lies in two loose folds; its last row is still on the needle.
  const y = folded(k, knit, { w: 0.15, d: 0.2, layers: 3, thick: 0.011, seed: 6, crown: 0.004, slack: 0.007, hem: 0.0062, shift: 0.009, uv: [1.15, 1.6] })
  const N = 26,
    z = 0.092
  const yarn = once('mat:yarn', () => new T.MeshPhysicalMaterial({ roughness: 1, bumpMap: relief('twist', 64, twist, 2, 60), bumpScale: 1.6, sheen: 0.12, sheenRoughness: 0.6, sheenColor: 0xffe0d0, vertexColors: true }))
  const ny = y + 0.004
  for (let i = 0; i < N; i++) {
    const x = -0.07 + (i / (N - 1)) * 0.14
    k.put(yarn, swept([[x - 0.0018, ny - 0.008, z - 0.007], [x - 0.0014, ny + 0.001, z - 0.0042], [x, ny + 0.0042, z], [x + 0.0014, ny + 0.001, z + 0.0042], [x + 0.0018, ny - 0.007, z + 0.003]], 0.0014, { along: 8, around: 5, caps: false }), { hue: 0x4f7f8c })
  }
  const needle = (at, turn) => {
    const o = { at, turn, order: 'YXZ' }
    k.put(varnish('needle', 0xf0d6a0, 0.5), turned([[0, -0.15], [0.0008, -0.148], [0.0024, -0.138], [0.0025, 0.13], [0, 0.13]], 14), o)
    k.put(plastic(), turned([[0, 0.129], [0.0055, 0.129], [0.0062, 0.131], [0.0062, 0.134], [0.004, 0.1375], [0, 0.1382]], 20), { ...o, hue: 0xa03a3a })
  }
  needle([0.018, ny, z], [0, 0, -PI / 2])
  needle([-0.012, ny + 0.0065, z - 0.012], [0, 0.55, PI / 2 + 0.03])
  // Ball of yarn with its tail running back to the work
  const R = 0.034,
    B = [0.142, R + 0.001, -0.055],
    r = seeded(9)
  k.put(yarn, ball(R * 0.95, 28, 20), { at: B, hue: 0x3a5f6a })
  for (let i = 0; i < 40; i++) {
    const layer = floor(i / 8),
      tilt = layer * 1.23 + 0.3,
      spin = layer * 2.1,
      off = ((i % 8) - 3.5) * 0.0053
    const n = 24
,
      c = []
    const rr = sqrt(max(0, (R + (i % 5) * 0.0002) ** 2 - off * off))
    const q = new T.Quaternion().setFromEuler(new T.Euler(tilt, spin, layer * 0.8))
    for (let j = 0; j < n; j++) c.push(new T.Vector3(cos((j / n) * TAU) * rr, off + noise(j * 0.5, i) * 0.0008, sin((j / n) * TAU) * rr).applyQuaternion(q))
    k.put(yarn, swept(c, 0.0017, { along: 29, around: 5, closed: true }), { at: B, hue: 0x6a98a6 })
  }
  k.put(yarn, swept([[0.145, 0.016, -0.026], [0.15, 0.004, 0.0], [0.135, 0.0018, 0.03], [0.115, 0.0016, 0.07], [0.12, 0.0018, 0.105], [0.098, 0.006, 0.112], [0.078, ny - 0.002, z + 0.004]], 0.0015, { along: 60, around: 6 }), { hue: 0x6a98a6 })
  return k.done()
}
// ---------- telephones ----------
/** Finger marks: ridged ovals and the long smear a thumb leaves. */
function smudges(c, w, h, ink, a) {
  const r = seeded(41)
  c.lineCap = 'round'
  for (let i = 0; i < 9; i++) {
    const x = w * (0.2 + r() * 0.65), y = h * (0.3 + r() * 0.6), t = r() * 3, q = w * (0.035 + r() * 0.02)
    c.lineWidth = q * 0.13
    c.strokeStyle = ink + a * (0.8 + r()) + ')'
    for (let j = 1; j < 6; j++) c.beginPath(), c.ellipse(x, y, q * j * 0.2, q * j * 0.27, t, 0.3 * r(), 5.4 + r()), c.stroke()
  }
  for (let i = 0; i < 5; i++) (c.strokeStyle = ink + a * 0.55 + ')'), (c.lineWidth = w * (0.05 + r() * 0.05)), c.beginPath(), c.moveTo(w * (0.45 + r() * 0.35), h * (0.85 - r() * 0.1)), c.quadraticCurveTo(w * (0.7 + r() * 0.2), h * 0.6, w * (0.5 + r() * 0.3), h * (0.3 + r() * 0.2)), c.stroke()
}
const touched = () => once('touched', () => {
  const t = paint(256, 530, (c, w, h) => ((c.fillStyle = 'rgb(0,18,0)'), c.fillRect(0, 0, w, h), smudges(c, w, h, 'rgba(0,150,0,', 0.4)))
  t.colorSpace = T.NoColorSpace
  return t
})
/** Fifty years of being lifted: rubbed pale where hands go, fine scratches, dust that polishing never reached. One tile is 12 cm. */
const worn = (what = 'map', base = '#5c1319') => once('worn bakelite' + what + base, () => {
  const rough = what === 'rough', t = paint(512, 512, (c, w) => {
    const r = seeded(77)
    c.fillStyle = rough ? 'rgb(0,84,0)' : base
    c.fillRect(0, 0, w, w)
    for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * w, q = 20 + r() * 70, g = c.createRadialGradient(x, y, 0, x, y, q), up = r() > 0.5; g.addColorStop(0, rough ? `rgba(0,${up ? 170 : 40},0,.28)` : `rgba(${up ? '214,160,130' : '10,4,4'},${up ? 0.13 : 0.3})`), g.addColorStop(1, 'rgba(0,0,0,0)'), (c.fillStyle = g), c.fillRect(x - q, y - q, q * 2, q * 2) }
    for (let i = 0; i < 130; i++) { const x = r() * w, y = r() * w, a = r() * TAU, l = 8 + r() ** 3 * 120; c.strokeStyle = rough ? 'rgba(0,200,0,.35)' : `rgba(214,170,140,${0.08 + r() * 0.3})`; c.lineWidth = 0.5 + r() * 0.9; c.beginPath(), c.moveTo(x, y), c.lineTo(x + cos(a) * l, y + sin(a) * l), c.stroke() }
    // Where sleeves, rings and years have dulled it: soft clouds of fine strokes that all run one way.
    for (let n = 0; n < 11; n++) {
      const x = r() * w, y = r() * w, a = r() * TAU, wide = 22 + r() * 46
      for (let i = 0; i < 90; i++) { const u = (r() + r() - 1) * wide, v = (r() + r() - 1) * wide * 0.5, l = 5 + r() * 20, b = a + (r() - 0.5) * 0.5; c.strokeStyle = rough ? 'rgba(0,215,0,.3)' : `rgba(196,146,118,${0.04 + r() * 0.13})`; c.lineWidth = 0.6 + r() * 1.3; c.beginPath(), c.moveTo(x + u, y + v), c.lineTo(x + u + cos(b) * l, y + v + sin(b) * l), c.stroke() }
    }
    for (let i = 0; i < 900; i++) (c.fillStyle = rough ? 'rgba(0,220,0,.4)' : `rgba(226,190,160,${0.15 + r() * 0.4})`), c.fillRect(r() * w, r() * w, 0.8 + r() * 1.4, 0.8 + r() * 1.4)
  })
  if (rough) t.colorSpace = T.NoColorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.repeat.setScalar(8.3)
  t.anisotropy = 8
  return t
})
function phoneThing({ text = '', id }) {
  // Rotary desk telephone. Ana's is burgundy; Olga's is the pale green of her hallway.
  const k = kit(id === 'receiver' ? PI / 2 : 0.12),
    green = /twenty years/.test(text)
  const shell = phys('bakelite' + green, () => ({ map: worn('map', green ? '#4c7566' : undefined), roughness: 1, roughnessMap: worn('rough'), clearcoat: 0.35, clearcoatRoughness: 0.75, clearcoatRoughnessMap: worn('rough'), side: T.DoubleSide })),
    hue = 0xffffff,
    // Rubbed through at an edge the colour goes pale and brown, never evenly.
    bare = (g, much) => tone(g, (x, y, z) => { const q = clamp(much(x, y, z)) * (0.4 + 0.6 * noise(x * 90 + 7, y * 70 + z * 110)); return green ? new T.Color(1 + q * 3.2, 1 + q * 1.7, 1 + q * 1.5) : new T.Color(1 + q * 2.6, 1 + q * 26, 1 + q * 13) })
  const W = 0.196, hy = 0.1125
  // Handset: a bowed grip with two cups facing down
  const handset = (hy, hz) => {
  k.put(shell, bare(swept([[-0.086, hy + 0.004, hz], [-0.066, hy + 0.012, hz], [-0.03, hy + 0.021, hz], [0, hy + 0.0235, hz], [0.03, hy + 0.021, hz], [0.066, hy + 0.012, hz], [0.086, hy + 0.004, hz]], (t) => 0.0118 + 0.005 * (abs(t - 0.5) * 2) ** 3, { along: 48, around: 18, flat: 1.18 }), (x, y) => step(0.058, 0.03, abs(x)) * step(hy + 0.017, hy + 0.033, y) * 0.8), { hue })
  for (const s of [-1, 1]) {
    const cup = turned([[0, 0.02], [0.012, 0.0198], [0.021, 0.0165], [0.0262, 0.0095], [0.0278, 0.0015], [0.028, -0.0085], [0.0272, -0.0112], [0.0245, -0.0125], [0.0215, -0.0128], [0.0205, -0.0112], [0, -0.0112]].reverse(), 40)
    bare(cup, (x, y, z) => step(0.0255, 0.0276, hypot(x, z)) * step(0.004, -0.004, y))
    k.put(shell, cup, { at: [s * 0.0855, hy - 0.004, hz], turn: [0, 0, s * 0.22], hue: 0xffffff })
    k.put(steel(), new T.TorusGeometry(0.0279, 0.0006, 6, 40).rotateX(PI / 2), { at: [s * 0.0855 + s * 0.0008, hy - 0.0075, hz], turn: [0, 0, s * 0.22] })
    for (let i = 0; i < 13; i++) {
      const R = i ? (i < 7 ? 0.007 : 0.014) : 0,
        a = i * (i < 7 ? 1.047 : 1.047) + (i < 7 ? 0 : 0.5)
      k.put(matte(), rod(0.0013, 0.0006, 8), { at: [s * 0.083 + cos(a) * R, hy - 0.0154 - s * 0 , hz + sin(a) * R], turn: [0, 0, s * 0.22], hue: 0x0c0a0a })
    }
  }
  }
  if (id === 'receiver') {
    handset(0, 0)
    const g = k.done()
    g.rotation.order = 'YXZ' // so that it can stand up along a cheek
    return g
  }
  // Side profile: broad foot, sloping face, shoulder and cradle shelf
  const side = new T.Shape()
  side.moveTo(-0.098, 0.004)
  side.lineTo(0.104, 0.004)
  side.quadraticCurveTo(0.113, 0.006, 0.112, 0.016)
  side.quadraticCurveTo(0.108, 0.026, 0.096, 0.032)
  side.lineTo(0.012, 0.082)
  side.quadraticCurveTo(-0.004, 0.091, -0.02, 0.091)
  side.lineTo(-0.072, 0.089)
  side.quadraticCurveTo(-0.09, 0.087, -0.095, 0.07)
  side.quadraticCurveTo(-0.102, 0.036, -0.105, 0.012)
  side.quadraticCurveTo(-0.105, 0.005, -0.098, 0.004)
  const body = new T.ExtrudeGeometry(side, { depth: W - 0.026, bevelEnabled: true, bevelThickness: 0.013, bevelSize: 0.012, bevelOffset: -0.012, bevelSegments: 6, curveSegments: 10 })
  body.translate(0, 0, -(W - 0.026) / 2).rotateY(-PI / 2)
  bare(body, (x, y) => (y > 0.012 ? 1.1 : 0.7) * max(0, 1 - abs((abs(x) - (W / 2 - 0.013)) / 0.013 - 0.62) / 0.42))
  bend(body, (p) => {
    // Waisted sides: narrower toward the cradle
    p.x *= 1 - 0.2 * step(0.02, 0.092, p.y)
  })
  crease(body, 0.7)
  k.put(shell, body, { hue })
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.put(matte(), rod(0.008, 0.006, 16), { at: [x * 0.07, 0.003, z * 0.075], hue: 0x1c1a1a })
  // Cradle: two pairs of horns with plungers between
  for (const s of [-1, 1]) {
    k.put(shell, bare(box(0.03, 0.02, 0.062, 0.005), (x, y) => (y - 0.004) / 0.006), { at: [s * 0.046, 0.0975, -0.046], hue })
    for (const z of [-1, 1]) k.put(shell, bend(box(0.026, 0.026, 0.011, 0.0045), (p) => (p.z += z * max(0, p.y + 0.004) * 0.35)), { at: [s * 0.046, 0.1135, -0.046 + z * 0.0275], hue })
    k.put(steel(), rod(0.0045, 0.008, 16), { at: [s * 0.046, 0.1085, -0.046] })
  }
  if (id !== 'cradle') handset(0.1125, -0.046)
  // Dial, square to the sloping face
  const dial = new T.Group()
  dial.position.set(0, 0.0571, 0.0541)
  dial.rotation.x = -1.034
  k.inner.add(dial)
  const spot = (i) => PI * 0.36 + i * 0.4887 // 1 at upper right, round to 0
  const plate = once('mat:dialplate' + green, () => {
    const t = drawn('dialplate', 1024, 1024, (c, w) => {
      stock(c, w, w, '#f1ead8', 3, 0.5)
      for (let i = 0; i < 10; i++) {
        const a = spot(i),
          x = w / 2 + cos(a) * w * 0.345,
          y = w / 2 - sin(a) * w * 0.345
        print(c, String((i + 1) % 10), x, y + 21, 62, { bold: 'bold', align: 'center', ink: '#201a18' })
      }
      c.strokeStyle = 'rgba(40,30,26,.5)'
      c.lineWidth = 4
      c.beginPath(), c.arc(w / 2, w / 2, w * 0.47, 0, TAU), c.stroke()
    })
    return new T.MeshPhysicalMaterial({ map: t, roughness: 0.4, clearcoat: 0.4, vertexColors: true })
  })
  k.put(steel(), turned([[0.0405, 0], [0.0425, 0.0005], [0.0435, 0.003], [0.0425, 0.0048], [0.041, 0.0052], [0.0402, 0.004]], 64).rotateX(PI / 2), { into: dial })
  k.put(plate, facing(new T.CircleGeometry(0.041, 64), 0.0835, 0.0835), { at: [0, 0, 0.003], into: dial })
  const wheel = new T.Shape()
  wheel.absarc(0, 0, 0.0392, 0, TAU)
  for (let i = 0; i < 10; i++) {
    const h = new T.Path(),
      a = spot(i)
    h.absarc(cos(a) * 0.0288, sin(a) * 0.0288, 0.0064, 0, TAU, true)
    wheel.holes.push(h)
  }
  k.put(steel(), new T.ExtrudeGeometry(wheel, { depth: 0.0008, bevelEnabled: true, bevelThickness: 0.0006, bevelSize: 0.0006, bevelOffset: -0.0006, bevelSegments: 2, curveSegments: 14 }), { at: [0, 0, 0.0062], into: dial, hue: 0xf0f0f0 })
  k.put(steel(), turned([[0, 0.0045], [0.0155, 0.004], [0.017, 0.003], [0.0175, 0]].reverse(), 40).rotateX(PI / 2), { at: [0, 0, 0.0072], into: dial })
  k.put(once('mat:dialcard', () => new T.MeshStandardMaterial({ map: drawn('dialcard', 256, 256, (c, w) => {
    stock(c, w, w, '#f6efdc', 3, 1)
    hand(c, green ? 'Vera' : 'home', w / 2, w * 0.48, 44, { align: 'centre', ink: inks.blue, weight: 0.09 })
    hand(c, green ? '4 17 62' : '31 08 54', w / 2, w * 0.72, 30, { align: 'centre', ink: inks.blue, weight: 0.1 })
  }), roughness: 0.6, vertexColors: true })), facing(new T.CircleGeometry(0.0135, 40), 0.028, 0.028), { at: [0, 0, 0.0119], into: dial })
  const sa = -0.62
  k.put(steel(), swept([[cos(sa) * 0.043, sin(sa) * 0.043, 0.004], [cos(sa) * 0.041, sin(sa) * 0.041, 0.0105], [cos(sa + 0.05) * 0.031, sin(sa + 0.05) * 0.031, 0.0102], [cos(sa + 0.13) * 0.024, sin(sa + 0.13) * 0.024, 0.0092]], 0.0016, { along: 20, flat: 1.3 }), { into: dial })
  // Coiled cord from the left cup, down to the table and back to the body
  const path = new T.CatmullRomCurve3([[-0.098, hy - 0.012, -0.046], [-0.118, hy - 0.05, -0.036], [-0.128, 0.034, -0.012], [-0.134, 0.0062, 0.028], [-0.12, 0.0062, 0.066], [-0.104, 0.0062, 0.05], [-0.1, 0.0085, 0.022], [-0.088, 0.012, 0.012]].map((p) => new T.Vector3(...p)))
  const turns = 46,
    n = turns * 11,
    fr = path.computeFrenetFrames(n),
    coil = []
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      a = t * turns * TAU,
      R = 0.0042 * min(1, t * 14, (1 - t) * 14)
    coil.push(path.getPoint(t).addScaledVector(fr.normals[i], cos(a) * R).addScaledVector(fr.binormals[i], sin(a) * R))
  }
  k.put(plastic(), wire(coil, 0.00125, 5), { hue: green ? 0x3f6155 : 0x33100f })
  k.put(plastic(), swept([[0.03, 0.012, -0.1], [0.034, 0.006, -0.112], [0.05, 0.0024, -0.125], [0.085, 0.0024, -0.128]], 0.0022, { along: 24 }), { hue: 0x1f1a1a })
  return k.done()
}
/** A tube straight through many given points, for coils that a spline would smooth away. */
function wire(points, r, around = 5) {
  const pos = [],
    index = [],
    uv = [],
    n = points.length
  let normal = new T.Vector3(0.3, 1, 0.2)
  for (let i = 0; i < n; i++) {
    const t = points[min(n - 1, i + 1)].clone().sub(points[max(0, i - 1)]).normalize()
    normal = normal.clone().addScaledVector(t, -normal.dot(t)).normalize()
    const b = t.clone().cross(normal)
    for (let j = 0; j <= around; j++) {
      const a = (j / around) * TAU,
        v = points[i].clone().addScaledVector(normal, cos(a) * r).addScaledVector(b, sin(a) * r)
      pos.push(v.x, v.y, v.z)
      uv.push(j / around, i / n)
      if (i < n - 1 && j < around) {
        const q = i * (around + 1) + j
        index.push(q, q + 1, q + around + 1, q + 1, q + around + 2, q + around + 1)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  smoothSeams(g)
  return g
}
/** Smooth normals only across edges flatter than `limit` radians, by position. For extruded bodies with rounded bevels. */
function crease(g, limit = 0.7) {
  const f = g.index ? g.toNonIndexed() : g,
    p = f.attributes.position,
    n = new Float32Array(p.count * 3),
    faces = [],
    at = new Map(),
    c = cos(limit)
  for (let i = 0; i < p.count; i += 3) {
    const [A, B, C] = [0, 1, 2].map((j) => new T.Vector3().fromBufferAttribute(p, i + j))
    const m = B.clone().sub(A).cross(C.clone().sub(A)),
      area = m.length()
    faces.push({ m, u: area ? m.clone().divideScalar(area) : m.clone() })
    for (const v of [A, B, C]) {
      const key = `${Math.round(v.x * 1e5)},${Math.round(v.y * 1e5)},${Math.round(v.z * 1e5)}`
      at.has(key) ? at.get(key).push(i / 3) : at.set(key, [i / 3])
    }
  }
  for (let i = 0; i < p.count; i++) {
    const me = faces[floor(i / 3)],
      key = `${Math.round(p.getX(i) * 1e5)},${Math.round(p.getY(i) * 1e5)},${Math.round(p.getZ(i) * 1e5)}`,
      s = new T.Vector3()
    for (const j of at.get(key)) if (faces[j].u.dot(me.u) >= c) s.add(faces[j].m)
    if (!s.lengthSq()) s.copy(me.u)
    s.normalize().toArray(n, i * 3)
  }
  g.index && g.setIndex(null)
  for (const a of Object.keys(f.attributes)) g.setAttribute(a, f.attributes[a])
  g.setAttribute('normal', new T.BufferAttribute(n, 3))
  return g
}

const SCREENS = {
  bar(c, w, time, ink = '#fff') {
    print(c, time, w * 0.09, 44, 25, { bold: 'bold', ink })
    c.fillStyle = ink
    for (let i = 0; i < 4; i++) c.fillRect(w * 0.77 + i * 8, 42 - 5 - i * 4, 5, 5 + i * 4)
    c.strokeStyle = ink
    c.lineWidth = 2
    c.beginPath(), c.roundRect(w * 0.86, 25, 36, 17, 5), c.stroke()
    c.fillRect(w * 0.86 + 4, 29, 20, 9)
  },
  bubble(c, text, x, y, wrap, mine, fill, ink, size = 28) {
    c.font = `${size}px ${SANS}`
    const lines = wrapped(c, t(text), wrap)
    const bw = max(...lines.map((l) => c.measureText(l).width)) + size * 1.3,
      bh = lines.length * size * 1.32 + size * 0.75,
      bx = mine ? x - bw : x
    c.fillStyle = fill
    c.beginPath(), c.roundRect(bx, y, bw, bh, mine ? [24, 24, 6, 24] : [24, 24, 24, 6]), c.fill()
    lines.forEach((l, i) => print(c, l, bx + size * 0.65, y + size * 1.2 + i * size * 1.32, size, { ink }))
    return y + bh + 14
  },
  head(c, w, name, note, hue) {
    c.fillStyle = hue
    c.beginPath(), c.arc(w * 0.17, 108, 34, 0, TAU), c.fill()
    print(c, name[0], w * 0.17, 120, 35, { bold: 'bold', align: 'center', ink: '#fff' })
    print(c, name, w * 0.27, 104, 30, { bold: 'bold', ink: '#f2f3f6' })
    print(c, note, w * 0.27, 134, 21, { ink: '#a2a8b4' })
    rule(c, 0, 160, w, undefined, 'rgba(255,255,255,.12)', 2)
  },
  field(c, w, h, text) {
    c.fillStyle = '#262b36'
    c.beginPath(), c.roundRect(w * 0.05, h - 118, w * 0.76, 66, 33), c.fill()
    print(c, text, w * 0.1, h - 77, 24, { ink: text === 'Message' ? '#7d8492' : '#eceef2' })
    c.fillStyle = '#4c8dff'
    c.beginPath(), c.arc(w * 0.89, h - 85, 32, 0, TAU), c.fill()
    c.fillStyle = '#fff'
    c.beginPath(), c.moveTo(w * 0.89 - 11, h - 100), c.lineTo(w * 0.89 + 18, h - 85), c.lineTo(w * 0.89 - 11, h - 70), c.lineTo(w * 0.89 - 5, h - 85), c.fill()
  },
}
function mobileThing({ id, label = '', text = '' }) {
  const k = kit(0.2)
  const w = 0.0735,
    h = 0.152,
    d = 0.0078
  const film = /still in its film/.test(text)
  const colour = film ? 0xcdb8a4 : id === 'phone' ? (/care home/.test(text) ? 0x2c3038 : 0x9c5f86) : 0x3b4a58
  const lie = (g) => g.rotateX(-PI / 2)
  const frame = slab(roundRect(w, h, 0.0115), d, 0.0022, 5, 10)
  k.put(std('phoneframe', () => ({ metalness: 0.75, roughness: 0.95, roughnessMap: dulled() })), lie(crease(frame, 0.6)), { hue: colour })
  const draw = (c, W, H) => {
    const { bar, bubble, head, field } = SCREENS
    const dark = c.createLinearGradient(0, 0, W * 0.4, H)
    const ground = (a, b) => (dark.addColorStop(0, a), dark.addColorStop(1, b), (c.fillStyle = dark), c.fillRect(0, 0, W, H))
    if (film) {
      ground('#274b63', '#8a5a3c')
      c.fillStyle = 'rgba(255,255,255,.08)'
      for (const [x, y, r] of [[0.25, 0.75, 0.5], [0.85, 0.6, 0.42]]) c.beginPath(), c.arc(x * W, y * H, r * W, 0, TAU), c.fill()
      bar(c, W, '')
      print(c, 'Hello', W / 2, H * 0.3, 92, { align: 'center', ink: '#fff' })
      print(c, 'Szia  ·  Hola  ·  Привіт', W / 2, H * 0.36, 26, { align: 'center', ink: 'rgba(255,255,255,.85)' })
      c.fillStyle = 'rgba(214,222,226,.8)'
      c.beginPath(), c.roundRect(W * 0.17, H * 0.82, W * 0.66, 76, 38), c.fill()
      print(c, 'Start', W / 2, H * 0.82 + 49, 31, { bold: 'bold', align: 'center', ink: '#3c5a70' })
    } else if (id === 'voicemail') {
      ground('#1b222c', '#0f1319')
      bar(c, W, '6:12')
      print(c, 'Voicemail', W * 0.08, 124, 46, { bold: 'bold', ink: '#f3f4f7' })
      c.fillStyle = '#242d3a'
      c.beginPath(), c.roundRect(W * 0.05, 168, W * 0.9, 300, 26), c.fill()
      c.fillStyle = '#5b86c4'
      c.beginPath(), c.arc(W * 0.15, 226, 11, 0, TAU), c.fill()
      print(c, 'My brother', W * 0.21, 236, 34, { bold: 'bold', ink: '#f3f4f7' })
      print(c, '11 days ago', W * 0.21, 274, 24, { ink: '#97a1b1' })
      print(c, '1:47', W * 0.89, 236, 25, { align: 'right', ink: '#97a1b1' })
      const r = seeded(3)
      for (let i = 0; i < 44; i++) {
        const b = 8 + abs(sin(i * 0.5) * sin(i * 0.17 + 1)) * 44 + r() * 12
        c.fillStyle = '#5a6678'
        c.fillRect(W * 0.21 + i * 7.4, 338 - b / 2, 3.6, b)
      }
      c.fillStyle = '#5b86c4'
      c.beginPath(), c.arc(W * 0.5, 423, 30, 0, TAU), c.fill()
      c.fillStyle = '#fff'
      c.beginPath(), c.moveTo(W * 0.5 - 9, 408), c.lineTo(W * 0.5 + 15, 423), c.lineTo(W * 0.5 - 9, 438), c.fill()
      print(c, 'Not yet played', W / 2, 520, 24, { align: 'center', ink: '#97a1b1' })
    } else if (id === 'msg') {
      ground('#151a24', '#10141c')
      bar(c, W, '1:58')
      head(c, W, 'Mum', 'last seen 21:40', '#b8774f')
      let y = bubble(c, 'Snow on the hill this morning. Your jumper is still on the hook x', W * 0.06, 196, W * 0.6, false, '#262e3c', '#e8eaf0')
      print(c, 'Sunday', W / 2, y + 30, 20, { align: 'center', ink: '#7d8492' })
      bubble(c, 'Lovely. Bit busy here, will ring soon', W * 0.94, y + 60, W * 0.6, true, '#2f5fae', '#fff')
      // Draft in the tall open field
      c.fillStyle = '#262b36'
      c.beginPath(), c.roundRect(W * 0.05, H - 300, W * 0.9, 240, 30), c.fill()
      const end = print(c, quoted(text)[0] ?? '', W * 0.1, H - 250, 29, { ink: '#f1f3f7', wrap: W * 0.78 })
      c.fillStyle = '#4c8dff'
      c.fillRect(W * 0.1 + 5 + c.measureText('I’ll bring the—').width, end - 62, 3, 32)
    } else if (id === 'screen') {
      ground('#151a24', '#10141c')
      bar(c, W, '1:22')
      head(c, W, 'Night build', 'muted  ·  6 people', '#4c7a68')
      let y = bubble(c, 'release is out, thank you all', W * 0.06, 196, W * 0.62, false, '#262e3c', '#e8eaf0')
      y = bubble(c, 'going to bed!!', W * 0.06, y, W * 0.62, false, '#262e3c', '#e8eaf0')
      print(c, '21:26', W / 2, y + 40, 21, { align: 'center', ink: '#7d8492' })
      y = bubble(c, quoted(text)[0] ?? '', W * 0.06, y + 66, W * 0.62, false, '#33405a', '#fff', 31)
      print(c, 'Seen by you', W * 0.08, y + 16, 20, { ink: '#7d8492' })
      field(c, W, H, 'Message')
    } else if (/care home/.test(text)) {
      ground('#2b3a4c', '#131922')
      bar(c, W, '10:14')
      print(c, '10:14', W / 2, 222, 108, { align: 'center', ink: '#f3f5f8' })
      print(c, 'Tuesday', W / 2, 270, 29, { align: 'center', ink: '#c9d0da' })
      ;['9:52', '9:31', '8:47'].forEach((t, i) => {
        const y = 352 + i * 122
        c.fillStyle = 'rgba(255,255,255,.13)'
        c.beginPath(), c.roundRect(W * 0.05, y, W * 0.9, 106, 24), c.fill()
        c.fillStyle = '#c9574a'
        c.beginPath(), c.arc(W * 0.15, y + 53, 26, 0, TAU), c.fill()
        c.strokeStyle = '#fff'
        c.lineWidth = 6
        c.beginPath(), c.arc(W * 0.15, y + 66, 18, PI * 1.2, PI * 1.8), c.stroke()
        print(c, 'Missed call', W * 0.24, y + 46, 27, { bold: 'bold', ink: '#fff' })
        print(c, 'Willow Court Care Home', W * 0.24, y + 80, 23, { ink: '#d5dae2' })
        print(c, t, W * 0.91, y + 42, 20, { align: 'right', ink: '#b8c0cb' })
      })
    } else if (/Forty-one/.test(text)) {
      ground('#5c3a70', '#d07a7c')
      bar(c, W, '02:04')
      print(c, '02:04', W / 2, 206, 108, { align: 'center', ink: '#fff' })
      const rows = [['Tess', 'you HAVE to come tonight', '#e2a33c'], ['Dee + 11', 'who’s bringing the speaker??', '#4aa0a8'], ['Omar', 'haha same', '#6b8a4a'], ['Work', 'Rota is up', '#6a78c0'], ['Lou', 'love you for that', '#c4607c'], ['Mum', 'Thursday at 9, if you can.', '#a8744e']]
      rows.forEach(([n, t, hue], i) => {
        const y = 262 + i * 104
        c.fillStyle = 'rgba(255,255,255,.2)'
        c.beginPath(), c.roundRect(W * 0.05, y, W * 0.9, 92, 24), c.fill()
        c.fillStyle = hue
        c.beginPath(), c.arc(W * 0.15, y + 46, 25, 0, TAU), c.fill()
        print(c, n[0], W * 0.15, y + 56, 28, { bold: 'bold', align: 'center', ink: '#fff' })
        print(c, n, W * 0.24, y + 40, 26, { bold: 'bold', ink: '#fff' })
        print(c, t, W * 0.24, y + 72, 23, { ink: '#fff' })
      })
      print(c, '35 more', W / 2, 262 + 6 * 104 + 34, 24, { align: 'center', ink: '#fff' })
    } else {
      ground('#1b1a26', '#14131c')
      const sent = /You write/.test(text)
      bar(c, W, sent ? '5:46' : '18:08')
      head(c, W, 'Mum', sent ? 'online' : '2 missed calls', '#a8744e')
      let y = 192
      if (!sent) for (const time of ['16:12', '17:40']) print(c, t('Missed call') + '  ' + time, W / 2, y + 26, 23, { align: 'center', ink: '#e07a6c' }), (y += 48)
      y = bubble(c, 'The clinic is Thursday at 9. Will you sit with me, if you can?', W * 0.06, y + 16, W * 0.62, false, '#2d2b3c', '#eceaf4', 32)
      if (sent || /heart/.test(text)) {
        c.fillStyle = '#e0566a'
        const hx = W * 0.2,
          hy = y - 8
        c.beginPath(), c.moveTo(hx, hy + 15), c.bezierCurveTo(hx - 30, hy - 6, hx - 12, hy - 26, hx, hy - 10), c.bezierCurveTo(hx + 12, hy - 26, hx + 30, hy - 6, hx, hy + 15), c.fill()
      }
      if (sent) {
        y = bubble(c, quoted(text)[0] ?? '', W * 0.94, y + 50, W * 0.62, true, '#7a4fb0', '#fff', 32)
        print(c, 'Sent  ✓✓', W * 0.93, y + 16, 21, { align: 'right', ink: '#a9a4bd' })
      }
      field(c, W, H, 'Message')
    }
    // Thumbs have been here all day: a haze where they scroll, a few whole prints.
    if (!film) smudges(c, W, H, 'rgba(226,232,240,', 0.05)
    c.fillStyle = '#050506'
    c.beginPath(), c.arc(W / 2, 34, 11, 0, TAU), c.fill()
    c.fillStyle = 'rgba(255,255,255,.75)'
    c.beginPath(), c.roundRect(W * 0.34, H - 20, W * 0.32, 6, 3), c.fill()
  }
  const key = 'screen' + seedOf(id + label + text)
  const lit = once('mat:' + key, () => {
    const t = drawn(key, 512, 1060, draw)
    // The screen gives light of its own under a hard glossy pane.
    return new T.MeshPhysicalMaterial({ color: 0x0a0a0c, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.92, roughness: 1, roughnessMap: touched(), clearcoat: 0.5, clearcoatRoughness: 1, clearcoatRoughnessMap: touched() })
  })
  k.put(phys('bezel', { roughness: 0.12, clearcoat: 0.6, clearcoatRoughness: 0.03 }), lie(slab(roundRect(w - 0.0026, h - 0.0026, 0.0103), 0.0008, 0.0003, 2, 10)), { at: [0, d - 0.0004, 0], hue: 0x08080a })
  k.put(lit, lie(facing(new T.ShapeGeometry(roundRect(w - 0.0064, h - 0.0064, 0.0088), 10), w - 0.0064, h - 0.0064)), { at: [0, d + 0.0005, 0] })
  // Buttons, port and grilles on the edges; lenses on the back
  const metal = std('phoneframe')
  k.put(metal, box(0.0011, 0.0024, 0.012, 0.0005), { at: [w / 2 + 0.0001, d / 2, -0.026], hue: colour })
  for (const z of [-0.036, -0.021]) k.put(metal, box(0.0011, 0.0024, 0.0095, 0.0005), { at: [-w / 2 - 0.0001, d / 2, z], hue: colour })
  k.put(matte(), box(0.0086, 0.0024, 0.0006, 0.0011), { at: [0, d / 2, h / 2], hue: 0x0a0a0b })
  for (let i = 0; i < 12; i++) k.put(matte(), rod(0.00055, 0.0004, 8), { at: [(i < 6 ? -1 : 1) * (0.011 + (i % 6) * 0.0021), d / 2, h / 2], turn: [PI / 2, 0, 0], hue: 0x0a0a0b })
  k.put(phys('bezel'), lie(slab(roundRect(0.026, 0.026, 0.006), 0.0012, 0.0004, 2)), { at: [-0.018, -0.0008, -0.055], hue: 0x222428 })
  k.root.position.y = 0
  k.inner.position.y = 0.0008
  if (film) {
    // Factory film: a clear sheet not yet peeled, one corner lifting with its tab
    const f = skin((u, v) => {
      const x = (u - 0.5) * (w - 0.002),
        z = (v - 0.5) * (h - 0.002)
      const peel = max(0, u + (1 - v) - 1.62) / 0.38
      return [x - peel * peel * 0.004, d + 0.0011 + peel * peel * 0.017 + 0.0002 * noise(u * 5, v * 9), z + peel * peel * 0.004]
    }, 26, 40)
    const g = glass('film', 0xe6f2fa, 0.12, 2)
    g.side = T.DoubleSide
    k.put(g, f)
    k.put(once('mat:filmtext', () => new T.MeshBasicMaterial({ map: drawn('filmtext', 512, 128, (c, W) => (c.clearRect(0, 0, W, 128), print(c, 'PEEL TO BEGIN  →', W / 2, 78, 44, { bold: 'bold', align: 'center', ink: 'rgba(40,90,140,.85)' }))), transparent: true, depthWrite: false })), new T.PlaneGeometry(0.044, 0.011).rotateX(-PI / 2), { at: [-0.004, d + 0.0016, 0.026] })
  }
  return k.done()
}
// ---------- watches, metal ----------
function watchFace(key, W, { numerals, name, hour, minute, ground = '#efe6cf', ink = '#2a2018', flip }) {
  return once('mat:' + key, () => {
    const t = drawn(key, W, W, (c, w) => {
      c.save()
      if (flip) c.translate(w, w), c.rotate(PI)
      const g = c.createRadialGradient(w / 2, w / 2, w * 0.1, w / 2, w / 2, w * 0.52)
      g.addColorStop(0, ground), g.addColorStop(0.75, ground), g.addColorStop(1, '#c9b98f')
      c.fillStyle = g
      c.fillRect(0, 0, w, w)
      const r = seeded(6)
      for (let i = 0; i < 260; i++) (c.fillStyle = `rgba(110,80,40,${r() * 0.12})`), c.beginPath(), c.arc(r() * w, r() * w, r() * 3, 0, TAU), c.fill()
      const spoke = (a, r1, r2, W, ink) => rule(c, w / 2 + sin(a) * r1 * w, w / 2 - cos(a) * r1 * w, w / 2 + sin(a) * r2 * w, w / 2 - cos(a) * r2 * w, ink, W)
      for (let i = 0; i < 60; i++) spoke((i / 60) * TAU, i % 5 ? 0.452 : 0.44, 0.472, i % 5 ? w * 0.004 : w * 0.01, ink)
      c.strokeStyle = ink
      c.lineWidth = w * 0.003
      c.beginPath(), c.arc(w / 2, w / 2, w * 0.473, 0, TAU), c.stroke()
      for (let i = 1; i <= 12; i++) {
        const a = (i / 12) * TAU
        if (numerals === 'all' || i % 3 === 0) {
          if (name === 'seconds' && i === 6) continue
          print(c, String(i), w / 2 + sin(a) * w * 0.365, w / 2 - cos(a) * w * 0.365 + w * 0.037, w * (numerals === 'all' ? 0.105 : 0.135), { font: numerals === 'all' ? SANS : SERIF, bold: 'bold', align: 'center', ink })
        } else spoke(a, 0.35, 0.428, w * 0.022, '#2a2018'), spoke(a, 0.355, 0.423, w * 0.008, '#b98f45')
      }
      if (numerals === 'all') {
        // Pulse scale in red
        c.strokeStyle = '#b03a30'
        c.lineWidth = w * 0.006
        c.beginPath(), c.arc(w / 2, w / 2, w * 0.29, -PI / 2, PI * 0.9), c.stroke()
        print(c, 'pulse', w / 2, w * 0.64, w * 0.042, { align: 'center', ink: '#b03a30' })
      }
      c.restore()
    })
    return new T.MeshPhysicalMaterial({ map: t, roughness: 0.55, vertexColors: true })
  })
}
function watchHand(k, a, l, w, y, material, hue, tail = 0.18) {
  const s = new T.Shape()
  s.moveTo(-w * 0.5, -l * tail)
  s.lineTo(-w, l * 0.12)
  s.lineTo(-w * 0.5, l * 0.86)
  s.lineTo(0, l)
  s.lineTo(w * 0.5, l * 0.86)
  s.lineTo(w, l * 0.12)
  s.lineTo(w * 0.5, -l * tail)
  k.put(material, new T.ExtrudeGeometry(s, { depth: 0.0002, bevelEnabled: true, bevelThickness: 0.00012, bevelSize: 0.0001, bevelSegments: 1 }).rotateX(-PI / 2).rotateY(-a), { at: [0, y, 0], hue })
}
/** Watch glass: a rim and one highlight. A dial under it must stay readable, so it neither fogs nor mirrors the whole room. */
const crystal = () => {
  const m = glass('crystal watch', 0xeef4f6, 0.03, 3, 0.03)
  m.envMapIntensity = 0.7
  m.clearcoat = 0.4
  return m
}
function watchThing({ label = '', text = '' }) {
  if (/fob/i.test(label)) {
    // Nurse's fob: bar pin, short links, and a dial that is right way up only for the wearer.
    const k = kit(0.35)
    k.put(steel(), turned([[0, 0.0004], [0.0135, 0.0004], [0.0155, 0.0014], [0.0168, 0.0036], [0.0168, 0.0062], [0.0158, 0.0078], [0.0146, 0.0084], [0.0142, 0.0068], [0, 0.0068]], 64))
    k.put(watchFace('fobface', 512, { numerals: 'all', ground: '#f6f3ea', flip: true }), facing(new T.CircleGeometry(0.0142, 56).rotateX(-PI / 2), 0.0284, 0.0284, { flat: true }), { at: [0, 0.00735, 0] })
    // 5:52, read from above by the one who wears it
    const base = PI
    watchHand(k, base + TAU * (5.87 / 12), 0.0072, 0.0006, 0.0077, matte(), 0x1c1c20)
    watchHand(k, base + TAU * (52 / 60), 0.0112, 0.00048, 0.008, matte(), 0x1c1c20)
    watchHand(k, base + TAU * (17 / 60), 0.0122, 0.00018, 0.0083, matte(), 0xb03a30, 0.3)
    k.put(steel(), rod(0.0008, 0.0012, 16), { at: [0, 0.0083, 0] })
    const g = crystal()
    k.put(g, turned([[0.0146, 0.0082], [0.0135, 0.0092], [0.009, 0.0099], [0, 0.0102]], 48))
    k.put(steel(), rod(0.0022, 0.0034, 20), { at: [0, 0.0045, 0.0183], turn: [PI / 2, 0, 0] })
    for (let i = 0; i < 16; i++) k.put(steel(), box(0.0004, 0.0028, 0.0004, 0.0001, 1), { at: [cos((i / 16) * TAU) * 0.0022, 0.0045 + sin((i / 16) * TAU) * 0.0022, 0.0186], turn: [PI / 2, 0, 0] })
    // Loop, three flat links, bar and pin
    k.put(steel(), new T.TorusGeometry(0.0029, 0.0006, 8, 24).rotateX(PI / 2), { at: [0, 0.0045, -0.0186] })
    for (const [i, z] of [-0.026, -0.0345, -0.043].entries()) {
      const link = roundRect(0.0088 - i * 0.0002, 0.0085, 0.0024)
      link.holes.push(roundRect(0.0048, 0.0046, 0.0014, undefined, undefined, new T.Path()))
      k.put(steel(), slab(link, 0.0013, 0.0003).rotateX(-PI / 2), { at: [0, 0.0026 - i * 0.0005, z], turn: [0.05, 0, i % 2 ? 0.1 : -0.06] })
      k.put(steel(), new T.TorusGeometry(0.0018, 0.00045, 6, 16).rotateY(PI / 2), { at: [0, 0.0032 - i * 0.0005, z - 0.0043], size: [1, 1, 1.1] })
    }
    k.put(steel(), box(0.041, 0.0026, 0.0068, 0.0013), { at: [0, 0.0026, -0.0525], turn: [0, 0.05, 0] })
    k.put(once('mat:enamel', () => new T.MeshPhysicalMaterial({ map: drawn('fobname', 512, 80, (c, w, h) => ((c.fillStyle = '#20506a'), c.fillRect(0, 0, w, h), print(c, 'ESTHER', w / 2, h * 0.7, 50, { bold: 'bold', align: 'center', ink: '#f3f0e4', space: 12 }))), roughness: 0.25, clearcoat: 0.7, vertexColors: true })), facing(new T.PlaneGeometry(0.036, 0.0046).rotateX(-PI / 2), 0.036, 0.0046, { flat: true }), { at: [0, 0.00397, -0.0525], turn: [0, 0.05, 0] })
    k.put(steel(), swept([[-0.018, 0.0008, -0.0515], [0, 0.0007, -0.0505], [0.017, 0.0008, -0.0505]], 0.0005, { along: 12, around: 6 }))
    return k.done()
  }
  // A father's watch: gold case rubbed at the lugs, strap set by one wrist. Four minutes fast.
  const k = kit(0.3)
  const R = 0.0178
  k.put(brass(), turned([[0, 0.0016], [0.0135, 0.0016], [0.0152, 0.0024], [0.0172, 0.0042], [0.0182, 0.006], [0.0182, 0.0078], [0.0176, 0.0092], [0.0168, 0.0101], [0.0158, 0.0102], [0.0153, 0.0096], [0.0153, 0.008], [0, 0.008]], 72))
  k.put(watchFace('goldface', 1024, { numerals: 'quarters', ground: '#d9cba9' }), facing(new T.CircleGeometry(0.0153, 56).rotateX(-PI / 2), 0.0306, 0.0306, { flat: true }), { at: [0, 0.00865, 0] })
  // Four minutes ahead of the clocks in the same places: ten past ten that Sunday, ten to six in the hospital (clock, fixtures.js).
  const now = /^The watch/.test(label) ? 5 * 60 + 54 : 10 * 60 + 14
  watchHand(k, TAU * (now / 720), 0.0076, 0.00086, 0.00905, matte(), 0x17171c)
  watchHand(k, TAU * (now / 60), 0.0122, 0.0006, 0.0094, matte(), 0x17171c)
  // The seconds go round by themselves (sets.js, `runs`).
  const seconds = new T.Group()
  seconds.position.y = 0.0097
  seconds.userData.runs = true
  k.inner.add(seconds)
  k.put(matte(), box(0.00026, 0.00016, 0.0165, 0.00005, 1), { at: [0, 0, -0.0052], hue: 0x9c2f22, into: seconds })
  k.put(matte(), box(0.0009, 0.00018, 0.0024, 0.00008, 1), { at: [0, 0, 0.0036], hue: 0x9c2f22, into: seconds })
  k.put(brass(), rod(0.001, 0.0014, 16), { at: [0, 0.0099, 0] })
  k.put(crystal(), turned([[0.0158, 0.0099], [0.015, 0.0112], [0.011, 0.0121], [0.005, 0.0125], [0, 0.0126]], 56))
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.put(brass(), bend(box(0.0032, 0.0052, 0.0098, 0.0011), (p) => (p.y -= max(0, p.z * z + 0.002) ** 2 * 45)), { at: [x * 0.0108, 0.0058, z * 0.0188] })
  k.put(brass(), rod(0.0026, 0.0032, 24), { at: [R + 0.0024, 0.0068, 0], turn: [0, 0, PI / 2] })
  for (let i = 0; i < 20; i++) k.put(brass(), box(0.0026, 0.0005, 0.0005, 0.0001, 1), { at: [R + 0.0025, 0.0068 + cos((i / 20) * TAU) * 0.0026, sin((i / 20) * TAU) * 0.0026] })
  // Forty years of door frames: hairlines that show where the light crosses them.
  k.put(once('mat:hairlines', () => Object.assign(new T.MeshStandardMaterial({ map: drawn('hairlines', 512, 512, (c, w) => {
    const r = seeded(31)
    c.clearRect(0, 0, w, w)
    c.lineCap = 'round'
    for (let i = 0; i < 46; i++) {
      const a = r() * TAU, d = sqrt(r()) * w * 0.44, x = w / 2 + cos(a) * d, y = w / 2 + sin(a) * d, t = 0.7 + r() * 0.9, l = (0.02 + r() * r() * 0.26) * w
      c.strokeStyle = `rgba(255,255,255,${0.1 + r() * 0.3})`
      c.lineWidth = 0.7 + r() * 1.1
      c.beginPath(), c.moveTo(x, y), c.quadraticCurveTo(x + cos(t) * l * 0.5 + r() * 6, y + sin(t) * l * 0.5, x + cos(t) * l, y + sin(t) * l), c.stroke()
    }
    c.lineWidth = 2.4
    c.strokeStyle = 'rgba(255,255,255,.55)'
    c.beginPath(), c.moveTo(w * 0.62, w * 0.2), c.lineTo(w * 0.79, w * 0.36), c.stroke()
  }), transparent: true, depthWrite: false, roughness: 0.4, vertexColors: true }), { userData: { clear: 4 } })), facing(new T.CircleGeometry(0.0148, 48).rotateX(-PI / 2), 0.0296, 0.0296, { flat: true }), { at: [0, 0.0128, 0] })
  const leather = once('mat:strap', () => new T.MeshPhysicalMaterial({ map: drawn('strap', 256, 1024, (c, w, h) => {
    c.fillStyle = '#54301b'
    c.fillRect(0, 0, w, h)
    const r = seeded(5)
    for (let i = 0; i < 2600; i++) (c.fillStyle = r() > 0.5 ? 'rgba(20,8,2,.16)' : 'rgba(210,150,96,.10)'), c.beginPath(), c.ellipse(r() * w, r() * h, 1 + r() * 5, 1 + r() * 3, r() * 3, 0, TAU), c.fill()
    // Polished pale along the edges, dark with years of skin between, cracked across where the buckle bent it every morning.
    for (const s of [0, 1]) { const g = c.createLinearGradient(s * w, 0, w * (s ? 0.8 : 0.2), 0); g.addColorStop(0, 'rgba(206,150,98,.75)'), g.addColorStop(0.3, 'rgba(176,118,70,.35)'), g.addColorStop(1, 'rgba(176,118,70,0)'), (c.fillStyle = g), c.fillRect(0, 0, w, h) }
    for (const y of [0.335, 0.4]) {
      const g = c.createLinearGradient(0, h * (y - 0.03), 0, h * (y + 0.03))
      g.addColorStop(0, 'rgba(24,10,4,0)'), g.addColorStop(0.5, 'rgba(24,10,4,.6)'), g.addColorStop(1, 'rgba(24,10,4,0)')
      c.fillStyle = g
      c.fillRect(0, h * (y - 0.03), w, h * 0.06)
      for (let i = 0; i < 9; i++) { const q = h * y + (r() - 0.5) * 34, a = r() * w * 0.4; c.strokeStyle = i % 3 ? 'rgba(14,5,1,.7)' : 'rgba(214,160,110,.6)'; c.lineWidth = 1 + r() * 1.6; c.beginPath(), c.moveTo(a, q), c.bezierCurveTo(a + w * 0.2, q + 5 * (r() - 0.5), a + w * 0.3, q + 9 * (r() - 0.5), a + w * (0.3 + r() * 0.4), q + 6 * (r() - 0.5)), c.stroke() }
    }
    for (let i = 0; i < 26; i++) rule(c, r() * w, r() * h, r() * w, r() * h * 0.02 + r() * h, 'rgba(214,160,110,.05)', 1)
    for (const x of [0.09, 0.91]) for (let y = 20; y < h; y += 26) rule(c, x * w, y, x * w, y + 15, '#c79a62', 5)
  }), bumpMap: relief('hide', 256, speckle(7000, 9, 60, 190, 4), 2, 6), bumpScale: 0.7, roughness: 0.62, clearcoat: 0.15, clearcoatRoughness: 0.4, vertexColors: true, side: T.DoubleSide }))
  const wide = (v) => mix(0.0092, 0.0078, v)
  const strap = (dir, L, tip, y) => {
    const top = (u, v, o) => {
      const s = v * L,
        z = 0.0185 + s
      const hw = wide(v) * (tip ? sqrt(max(0.0, 1 - max(0, (v - 0.9) / 0.1) ** 2)) : 1)
      const lift = 0.0052 * exp(-s / 0.012) + 0.0032 * sin(min(1, s / L) * PI) + 0.0006
      return [(u - 0.5) * 2 * hw * -dir, max(0.0002, lift + o * (1 - (abs(u - 0.5) * 2) ** 6 * 0.7)), z * dir]
    }
    for (const o of [0.0026, 0]) k.put(leather, skin((u, v) => top(o ? u : 1 - u, v, o), 12, 44), o ? {} : { hue: 0xb99a7c })
    for (const u of [0, 1]) k.put(leather, skin((s, v) => top(u, v, (u ? 1 - s : s) * 0.0026), 1, 44), { hue: 0x8a6a50 })
    return top
  }
  const tail = strap(1, 0.098, true),
    short = strap(-1, 0.062, false)
  for (let i = 0; i < 6; i++) {
    const p = tail(0.5, 0.52 + i * 0.066, 0.00265)
    k.put(matte(), new T.CircleGeometry(0.0009, 14).rotateX(-PI / 2), { at: p, hue: 0x120805 })
  }
  const e = short(0.5, 1, 0.0013)
  const buckle = roundRect(0.0215, 0.0135, 0.003)
  buckle.holes.push(roundRect(0.0168, 0.009, 0.0018, undefined, undefined, new T.Path()))
  k.put(brass(), slab(buckle, 0.0017, 0.0005, 3).rotateX(-PI / 2), { at: [0, e[1] + 0.0003, e[2] - 0.0035] })
  k.put(brass(), swept([[0, e[1] + 0.001, e[2] + 0.001], [0, e[1] + 0.0022, e[2] - 0.004], [0, e[1] + 0.0021, e[2] - 0.0098]], 0.0007, { along: 12 }))
  for (const v of [0.78, 0.6]) {
    const p = short(0.5, v, 0.0013),
      hw = wide(v) + 0.0012
    k.put(leather, swept([[-hw, p[1], p[2]], [-hw * 0.92, p[1] + 0.0024, p[2]], [0, p[1] + 0.0028, p[2]], [hw * 0.92, p[1] + 0.0024, p[2]], [hw, p[1], p[2]], [0, max(0.0008, p[1] - 0.0016), p[2]]], 0.0019, { along: 40, around: 8, closed: true, flat: 0.45 }))
  }
  return k.done()
}
function plaqueThing({ text = '' }) {
  const k = kit(0),
    w = 0.27,
    h = 0.185
  // Engraved brass on a dark board
  const lines = (c, W, H, ink, shine) => {
    const say = (t, y, s, o = {}) => {
      if (shine) print(c, t, W / 2 + 1.5, y * H + 2, s, { font: SERIF, align: 'center', ink: shine, ...o })
      print(c, t, W / 2, y * H, s, { font: SERIF, align: 'center', ink, ...o })
    }
    for (const [i, ww] of [[18, 4], [28, 1.6]]) {
      if (shine) (c.strokeStyle = shine), (c.lineWidth = ww), c.strokeRect(i + 1.5, i + 2, W - i * 2, H - i * 2)
      c.strokeStyle = ink
      c.lineWidth = ww
      c.strokeRect(i, i, W - i * 2, H - i * 2)
    }
    say('WITH GRATITUDE TO', 0.27, 42, { space: 6 })
    say('PETER', 0.51, 118, { bold: 'bold', space: 14 })
    say('FOR THE NEW WING', 0.7, 42, { space: 6 })
    c.strokeStyle = ink
    c.lineWidth = 2.5
    c.beginPath(), c.moveTo(W * 0.32, H * 0.81), c.bezierCurveTo(W * 0.42, H * 0.77, W * 0.45, H * 0.85, W * 0.5, H * 0.81), c.bezierCurveTo(W * 0.55, H * 0.77, W * 0.58, H * 0.85, W * 0.68, H * 0.81), c.stroke()
  }
  const plate = once('mat:plaque', () => {
    const W = 1024,
      H = 680
    const map = drawn('plaque', W, H, (c) => {
      c.fillStyle = '#d6ab58'
      c.fillRect(0, 0, W, H)
      const r = seeded(3)
      for (let i = 0; i < 900; i++) rule(c, 0, r() * H, W, undefined, r() > 0.5 ? 'rgba(255,236,170,.07)' : 'rgba(90,60,16,.06)', 1)
      for (let i = 0; i < 14; i++) {
        const x = r() > 0.5 ? r() * W * 0.14 : W - r() * W * 0.14,
          y = r() * H,
          g = c.createRadialGradient(x, y, 0, x, y, 120)
        g.addColorStop(0, 'rgba(84,58,24,.28)'), g.addColorStop(1, 'rgba(84,58,24,0)')
        c.fillStyle = g
        c.fillRect(0, 0, W, H)
      }
      lines(c, W, H, '#2a1a08', 'rgba(255,240,190,.55)')
    })
    const bump = relief('plaque', 1024, (c, W, H) => {
      c.fillStyle = '#fff'
      c.fillRect(0, 0, W, H)
      c.save()
      c.scale(1, H / 680)
      lines(c, W, 680, '#000')
      c.restore()
    }, 1, 1, true)
    return new T.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 2.2, metalness: 0.9, roughness: 0.34, clearcoat: 0.25, clearcoatRoughness: 0.2, vertexColors: true })
  })
  const y = h / 2 + 0.017
  k.put(varnish('plaqueboard', 0x6a3f26, 1.4), slab(roundRect(w + 0.034, h + 0.034, 0.006), 0.014, 0.004, 4), { at: [0, y, -0.0142], hue: 0x9a6a50 })
  k.put(plate, facing(slab(roundRect(w, h, 0.0035), 0.0032, 0.0011, 3), w, h), { at: [0, y, 0] })
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const at = [sx * (w / 2 - 0.0125), y + sy * (h / 2 - 0.0125), 0.0032]
    k.put(brass(), turned([[0, 0.0016], [0.0022, 0.0013], [0.0036, 0.0004], [0.0038, 0]].reverse(), 24).rotateX(PI / 2), { at })
    k.put(matte(), box(0.0056, 0.0007, 0.0004, 0.0001, 1), { at: [at[0], at[1], at[2] + 0.00155], turn: [0, 0, sx * sy * 0.7 + sx], hue: 0x241808 })
  }
  // Keyhole hangers behind
  for (const s of [-1, 1]) k.put(steel(), slab(roundRect(0.014, 0.034, 0.006), 0.0012, 0.0003), { at: [s * 0.08, y + 0.05, -0.0156] })
  return k.done()
}
function tagThing({ id, label = '', text = '' }) {
  // Door plate: an aluminium holder with a card slid into it. Hangs centred on its origin.
  const k = kit(0)
  const room = /Room (\d+)/.exec(label)?.[1]
  if (room) {
    const w = 0.15,
      h = 0.12
    k.put(once('mat:room' + room, () => new T.MeshPhysicalMaterial({ map: drawn('room' + room, 1024, 820, (c, W, H) => {
      c.fillStyle = '#f0eee4'
      c.fillRect(0, 0, W, H)
      c.strokeStyle = '#2d4b63'
      c.lineWidth = 16
      c.beginPath(), c.roundRect(34, 34, W - 68, H - 68, 40), c.stroke()
      print(c, room, W / 2, H * 0.655, 440, { font: SERIF, bold: 'bold', align: 'center', ink: '#2d4b63' })
      print(c, 'ROOM', W / 2, H * 0.21, 68, { font: SERIF, align: 'center', ink: '#2d4b63', space: 26 })
      hand(c, '', 0, 0, 10)
      const r = seeded(4)
      for (const [x, y] of [[60, 66], [W - 60, 66], [60, H - 66], [W - 60, H - 66]]) for (let i = 0; i < 7; i++) (c.fillStyle = 'rgba(120,70,30,.13)'), c.beginPath(), c.arc(x + r() * 16 - 8, y + r() * 26 - 6, 8 + r() * 12, 0, TAU), c.fill()
    }), roughness: 0.22, clearcoat: 0.5, clearcoatRoughness: 0.05, vertexColors: true })), facing(bend(slab(roundRect(w, h, 0.008), 0.0034, 0.0013, 4), (p) => (p.z += 0.0022 * (1 - (p.x / w * 2) ** 2) * (1 - (p.y / h * 2) ** 2)), false), w, h), { at: [0, 0, 0.0012] })
    for (const x of [-1, 1]) for (const y of [-1, 1]) k.put(brass(), turned([[0, 0.0018], [0.0022, 0.0015], [0.0034, 0.0004], [0.0036, 0]].reverse(), 20).rotateX(PI / 2), { at: [x * (w / 2 - 0.009), y * (h / 2 - 0.0095), 0.0046] })
    k.put(matte(), box(w - 0.01, h - 0.01, 0.0012, 0.0004), { at: [0, 0, 0.0006], hue: 0x3a3a3c })
    return k.done()
  }
  const w = 0.23,
    h = 0.074
  const alloy = std('alloy', () => ({ color: 0xb9bdc2, metalness: 0.9, roughness: 0.42, bumpMap: relief('scratch', 256, scratches, 2), bumpScale: 0.1 }))
  k.put(alloy, slab(roundRect(w, h, 0.004), 0.004, 0.0008), { hue: 0xd8dade })
  for (const s of [-1, 1]) k.put(alloy, box(w, 0.0075, 0.0052, 0.0014), { at: [0, s * (h / 2 - 0.0038), 0.0058] })
  k.put(page('tag' + text, 1024, 290, (c, W, H) => {
    const name = quoted(text)[0]?.replace(/[.。]$/, ''),
      said = name ?? 'Quiet, please'
    stock(c, W, H, '#f7f4ea', seedOf(said), 0.7)
    if (name) {
      hand(c, said, W / 2, H * 0.65, 118, { align: 'centre', ink: '#1f2c4a', weight: 0.105, slant: 0.1, wobble: 0.8 })
      if (/Okafor/.test(name)) {
        // Someone has drawn her a tomato
        c.fillStyle = '#c2452f'
        c.beginPath(), c.ellipse(W * 0.9, H * 0.6, 36, 31, 0, 0, TAU), c.fill()
        c.strokeStyle = '#4b7a3a'
        c.lineWidth = 7
        for (let i = 0; i < 5; i++) c.beginPath(), c.moveTo(W * 0.9, H * 0.5), c.lineTo(W * 0.9 + cos(i * 1.257 - 1.57) * 21, H * 0.5 + sin(i * 1.257 - 1.57) * 13), c.stroke()
      }
    } else print(c, said, W / 2, H * 0.63, 104, { font: SERIF, bold: 'italic', align: 'center', ink: '#2c4540' })
  }), new T.PlaneGeometry(w - 0.006, h - 0.0145, 8, 2), { at: [0, 0, 0.0047] })
  for (const s of [-1, 1]) {
    k.put(alloy, box(0.0042, h - 0.012, 0.0052, 0.0012), { at: [s * (w / 2 - 0.0021), 0, 0.0055] })
    k.put(steel(), turned([[0, 0.001], [0.0016, 0.0008], [0.0024, 0]].reverse(), 18).rotateX(PI / 2), { at: [s * (w / 2 - 0.0085), h / 2 - 0.0038, 0.0083] })
  }
  if (name) k.put(glass('acetate', 0xf2f6f7, 0.05, 2), new T.PlaneGeometry(w - 0.006, h - 0.0145), { at: [0, 0, 0.006] })
  // Without a name it is a house sign: it hangs by a string beside the door.
  if (!name) for (const s of [-1, 1]) k.put(plastic(), swept([[s * (w / 2 - 0.02), h / 2 - 0.004, 0.0065], [s * 0.045, h / 2 + 0.036, 0.004], [0, 0.099, 0.002]], 0.0011, { along: 14, around: 6 }), { hue: 0xb89a6a })
  return k.done()
}
function keysThing({ label } = {}) {
  const k = kit(0.2)
  const ring = [-0.004, 0.0046, -0.012]
  // Split ring: two turns of flat steel
  const coil = []
  for (let i = 0; i <= 90; i++) {
    const a = (i / 90) * TAU * 1.9
    coil.push(new T.Vector3(ring[0] + cos(a) * 0.0155, ring[1] - 0.0008 + (i / 90) * 0.0019, ring[2] + sin(a) * 0.0155))
  }
  k.put(steel(), wire(coil, 0.00095, 8))
  const r = seeded(8)
  const key = (a, L, bow, metal, hue, lift) => {
    // Bow, collar and cut blade in one outline, then a milled groove along it
    const s = new T.Shape(),
      b = 0.0034
    const cuts = []
    for (let i = 0; i < 6; i++) cuts.push(0.0006 + r() * 0.0024)
    s.moveTo(bow * 0.7, -b)
    s.lineTo(bow + 0.003, -b - 0.0012)
    s.lineTo(bow + 0.0052, -b)
    s.lineTo(L - 0.003, -b)
    s.lineTo(L, -b + 0.003)
    let x = L - 0.0022
    s.lineTo(x, b - 0.0008)
    const pitch = (L - bow - 0.012) / 6
    for (const c of cuts) s.lineTo(x - pitch * 0.35, b - c), s.lineTo(x - pitch * 0.62, b - c), (x -= pitch), s.lineTo(x, b - 0.0001)
    s.lineTo(bow + 0.0052, b)
    s.lineTo(bow + 0.003, b + 0.0012)
    s.lineTo(bow * 0.7, b)
    if (hue) s.lineTo(bow * 0.6, bow * 0.72), s.lineTo(-bow * 0.55, bow * 0.78), s.lineTo(-bow * 0.98, bow * 0.4), s.lineTo(-bow * 0.98, -bow * 0.4), s.lineTo(-bow * 0.55, -bow * 0.78), s.lineTo(bow * 0.6, -bow * 0.72)
    else s.absarc(0, 0, bow, 0.36, TAU - 0.36, false)
    const hole = new T.Path()
    hole.absarc(-bow * 0.52, 0, 0.0024, 0, TAU, true)
    s.holes.push(hole)
    const parts = [slab(s, 0.0021, 0.0003, 2, 20)]
    const turn = [0, a, 0.03]
    const at = [ring[0] + cos(a) * 0.0165 + cos(a) * bow * 0.52, lift, ring[2] - sin(a) * 0.0165 - sin(a) * bow * 0.52]
    const o = { at, turn, order: 'YXZ' }
    k.put(metal, parts[0].rotateX(-PI / 2), o)
    for (const y of [0.00212, -0.00002]) k.put(matte(), new T.PlaneGeometry(L - bow - 0.009, 0.0011).rotateX(y > 0 ? -PI / 2 : PI / 2), { at, turn, order: 'YXZ', hue: 0x4a4238, into: k.inner, size: 1, ...shift(at, a, (L + bow) / 2 + 0.001, y, 0.001) })
    if (hue) for (const y of [0.0019, -0.0009]) k.put(plastic(), slab(capShape(bow), 0.0013, 0.0004, 2, 16).rotateX(-PI / 2), { ...o, at: [at[0], at[1] + y, at[2]], hue })
  }
  const shift = (at, a, dx, y, dz) => ({ at: [at[0] + cos(a) * dx + sin(a) * dz, at[1] + y + dx * 0.03, at[2] - sin(a) * dx + cos(a) * dz] })
  const capShape = (b) => {
    const s = new T.Shape([[0.62, 0.7], [-0.52, 0.86], [-1.06, 0.44], [-1.06, -0.44], [-0.52, -0.86], [0.62, -0.7]].map(([x, y]) => new T.Vector2(x * b, y * b))),
      h = new T.Path()
    h.absarc(-b * 0.52, 0, 0.0029, 0, TAU, true)
    s.holes.push(h)
    return s
  }
  // One key for one door, on a ribbon somebody has tied to it.
  if (/ key$/.test(label ?? '')) {
    key(0.35, 0.052, 0.0118, brass(), 0, 0.0016)
    const loop = Array.from({ length: 61 }, (_, i) => { const a = (i / 60) * TAU; return new T.Vector3(ring[0] - 0.014 - 0.024 * (1 - cos(a)), 0.0022 + 0.0012 * sin(a * 2), ring[2] + 0.009 * sin(a) + 0.004 * sin(a * 3)) })
    k.put(cloth('keyribbon', 'linen', { u: 0.05, v: 0.05, tint: 0xffffff }), wire(loop, 0.0019, 8), { hue: 0xa8323a, size: [1, 0.5, 1] })
    return k.done()
  }
  key(0.35, 0.047, 0.0112, brass(), 0, 0.0016)
  key(-0.18, 0.05, 0.0118, steel(), 0x7a4fb0, 0.0042)
  key(-0.72, 0.041, 0.0098, steel(), 0, 0.0014)
  // Bottle opener
  const o = roundRect(0.05, 0.0165, 0.0062, -0.006)
  const mouth = new T.Path()
  mouth.moveTo(0.028, -0.0045), mouth.lineTo(0.0345, -0.0052), mouth.quadraticCurveTo(0.041, 0, 0.0345, 0.0052), mouth.lineTo(0.028, 0.0045), mouth.lineTo(0.0262, 0.0015), mouth.lineTo(0.0296, 0), mouth.lineTo(0.0262, -0.0015)
  o.holes.push(mouth)
  const eye = new T.Path()
  eye.absarc(0, 0, 0.0027, 0, TAU, true)
  o.holes.push(eye)
  k.put(once('mat:anodised', () => new T.MeshPhysicalMaterial({ metalness: 0.85, roughness: 0.34, clearcoat: 0.3, vertexColors: true })), slab(o, 0.0026, 0.0007, 3, 14).rotateX(-PI / 2), { at: [ring[0] - 0.013, 0.0012, ring[2] + 0.0118], turn: [0, -2.28, 0.02], order: 'YXZ', hue: 0xc23a5c })
  // Loyalty tags
  const card = (name, ink, base, a, y) => {
    const s = roundRect(0.043, 0.024, 0.0036, -0.005),
      h = new T.Path()
    h.absarc(0, 0, 0.0023, 0, TAU, true)
    s.holes.push(h)
    const m = once('mat:loyal' + name, () => new T.MeshPhysicalMaterial({ map: drawn('loyal' + name, 512, 286, (c, W, H) => {
      c.fillStyle = base
      c.fillRect(0, 0, W, H)
      c.translate(W, H)
      c.rotate(PI)
      c.fillStyle = ink
      c.beginPath(), c.arc(W * 0.86, H * 0.2, 120, 0, TAU)
      c.globalAlpha = 0.25
      c.fill()
      c.globalAlpha = 1
      print(c, name, W * 0.07, H * 0.42, 52, { bold: 'bold', ink, max: W * 0.86 })
      const r = seeded(seedOf(name))
      for (let x = W * 0.07; x < W * 0.7; ) {
        const b = 2 + floor(r() * 3) * 3
        c.fillStyle = ink
        c.fillRect(x, H * 0.55, b, H * 0.3)
        x += b + 4 + r() * 6
      }
    }), roughness: 0.35, clearcoat: 0.4, vertexColors: true }))
    k.put(m, facing(slab(s, 0.0009, 0.0002, 1, 14).rotateX(-PI / 2), 0.043, 0.024, { flat: true, cx: 0.0165 }), { at: [ring[0] + cos(a) * 0.0165, y, ring[2] - sin(a) * 0.0165], turn: [0, a, -0.02], order: 'YXZ' })
  }
  card('GROOVE', '#fff3d0', '#2c6e78', 2.5, 0.0034)
  card('BEANS & CO', '#5a3218', '#f0c25a', 2.95, 0.0046)
  // Tiny disco ball on three links
  const B = [ring[0] + 0.012, 0.0118, ring[2] + 0.046]
  k.put(once('mat:disco', () => new T.MeshStandardMaterial({ metalness: 1, roughness: 0.08, flatShading: true, envMapIntensity: 2.2, vertexColors: true })), (() => {
    const g = new T.SphereGeometry(0.0112, 26, 16).toNonIndexed()
    // Pairs of triangles share one tint, so each reads as a mirror tile
    const q = seeded(4),
      p = g.attributes.position,
      col = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i += 6) {
      const t = 0.72 + q() * 0.28,
        c = rgb([0xffffff, 0xe8f0ff, 0xffe9f4, 0xf6ffe9][floor(q() * 4)]).multiplyScalar(t)
      for (let j = i; j < min(p.count, i + 6); j++) c.toArray(col, j * 3)
    }
    g.setAttribute('color', new T.BufferAttribute(col, 3))
    return g
  })(), { at: B, turn: [0.5, 0.4, 0.3] })
  k.put(steel(), rod(0.0028, 0.0024, 16), { at: [B[0] - 0.0015, B[1] + 0.001, B[2] - 0.0118], turn: [PI / 2, 0, 0.12] })
  for (let i = 0; i < 5; i++) {
    const t = i / 4
    k.put(steel(), new T.TorusGeometry(0.0021, 0.00048, 6, 16), { at: [mix(ring[0] + 0.0055, B[0] - 0.0018, t), mix(0.0044, B[1] - 0.0002, t * t) + 0.0005, mix(ring[2] + 0.0162, B[2] - 0.0148, t)], turn: [PI / 2 + (i % 2 ? 1.2 : -0.2), 0, 0.3], size: [0.85, 1.3, 1] })
  }
  return k.done()
}
// ---------- boxes ----------
/** Four walls and a floor with rounded corners, open above. */
function tray(w, d, h, r, wall) {
  const s = roundRect(w, d, r)
  s.holes.push(roundRect(w - wall * 2, d - wall * 2, max(0.0005, r - wall), undefined, undefined, new T.Path()))
  return [slab(s, h, min(0.0006, wall * 0.3), 2, 8).rotateX(-PI / 2), slab(roundRect(w - wall, d - wall, r), 0.0014, 0.0003, 1, 8).rotateX(-PI / 2).translate(0, 0.0006, 0)]
}
const aroundUV = (g, w, d, h) => {
  // Wrap a drawing once round the sides of a rounded box
  const p = g.attributes.position,
    n = g.attributes.normal,
    uv = new Float32Array(p.count * 2),
    P = 2 * (w + d)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      nx = n.getX(i),
      nz = n.getZ(i)
    let s
    if (abs(nz) >= abs(nx)) s = nz > 0 ? x + w / 2 : w + d + (w / 2 - x)
    else s = nx > 0 ? w + (d / 2 - z) : 2 * w + d + (z + d / 2)
    uv[i * 2] = s / P
    uv[i * 2 + 1] = p.getY(i) / h
  }
  g.setAttribute('uv', new T.BufferAttribute(uv, 2))
  return g
}
/** Planar UVs for a lid that also run down its sides, so print and wear never smear. */
function wrapOver(g, w, d, h) {
  const p = g.attributes.position,
    n = g.attributes.normal,
    uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) {
    const down = max(0, h - 0.002 - p.getY(i))
    uv[i * 2] = (p.getX(i) + n.getX(i) * down) / (w + h * 2 + 0.004) + 0.5
    uv[i * 2 + 1] = -(p.getZ(i) + n.getZ(i) * down) / (d + h * 2 + 0.004) + 0.5
  }
  g.setAttribute('uv', new T.BufferAttribute(uv, 2))
  return g
}
function boxThing({ id, label = '', text = '' }) {
  if (id === 'box') return sketchBox()
  if (id === 'bear' || /music box/i.test(label)) return musicBox()
  // Seed tin: printed litho over steel, worn to metal on every edge, hinged lid held by a rolled rim
  const k = kit(0.28),
    w = 0.19,
    d = 0.125,
    h = 0.078
  const old = /out of date/.test(text),
    ground = old ? '#6f8f6a' : '#b9793c',
    dark = old ? '#27402c' : '#5a2a14'
  const wear = (c, W, H, seed, edge) => {
    const r = seeded(seed)
    for (let i = 0; i < 420; i++) {
      const e = r(),
        x = edge && e < 0.5 ? (r() < 0.5 ? r() * r() * 26 : W - r() * r() * 26) : r() * W,
        y = e >= 0.3 && e < 0.93 ? (r() < 0.5 ? r() * r() * 22 : H - r() * r() * 22) : r() * H
      c.fillStyle = r() > 0.4 ? `rgba(168,164,156,${0.35 + r() * 0.5})` : `rgba(112,62,30,${0.25 + r() * 0.45})`
      c.beginPath(), c.ellipse(x, y, 0.8 + r() * 4.5, 0.8 + r() * 2.4, r() * 3, 0, TAU), c.fill()
    }
    for (let i = 0; i < 26; i++) {
      const x = r() * W,
        y = r() * H
      rule(c, x, y, x + (r() - 0.5) * 120, y + (r() - 0.5) * 40, 'rgba(206,202,190,.4)', 1)
    }
  }
  const litho = (key, W, H, draw) => once('mat:' + key + old, () => new T.MeshPhysicalMaterial({ map: drawn(key + old, W, H, draw), roughness: 0.4, metalness: 0.25, clearcoat: 0.4, clearcoatRoughness: 0.2, bumpMap: relief('scratch', 256, scratches, 2), bumpScale: 0.2, vertexColors: true }))
  const top = litho('tintop', 1024, 672, (c, W, H) => {
        c.fillStyle = ground
    c.fillRect(0, 0, W, H)
    c.save()
    c.translate(W * 0.092, H * 0.127)
    c.scale(0.816, 0.746)
    c.fillStyle = '#efe2c0'
    c.beginPath(), c.roundRect(46, 46, W - 92, H - 92, 34), c.fill()
    c.strokeStyle = dark
    c.lineWidth = 5
    c.beginPath(), c.roundRect(62, 62, W - 124, H - 124, 26), c.stroke()
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) sprig(c, W / 2 + s * (290 + i * 48), H * (0.56 - i * 0.05), 150 - i * 16, '#5d7f4a', old ? ['#c66a86', '#8a6ab0', '#e2b04a'][i] : ['#c2452f', '#e09a3a', '#c2452f'][i], s * (0.15 + i * 0.16))
    print(c, 'GARDEN SEEDS', W / 2, H * 0.36, 78, { font: SERIF, bold: 'bold', align: 'center', ink: dark, space: 3 })
    print(c, old ? 'Sweet peas  ·  Stocks  ·  Pansies' : 'Beans  ·  Peas  ·  Marigolds', W / 2, H * 0.81, 36, { font: SERIF, bold: 'italic', align: 'center', ink: dark })
    // A watering can between the flowers
    c.fillStyle = dark
    c.beginPath(), c.moveTo(W / 2 - 70, H * 0.5), c.lineTo(W / 2 + 50, H * 0.5), c.lineTo(W / 2 + 60, H * 0.7), c.lineTo(W / 2 - 80, H * 0.7), c.fill()
    c.lineWidth = 13
    c.strokeStyle = dark
    c.beginPath(), c.moveTo(W / 2 + 54, H * 0.66), c.lineTo(W / 2 + 122, H * 0.5), c.stroke()
    c.lineWidth = 9
    c.beginPath(), c.arc(W / 2 - 26, H * 0.52, 62, PI * 0.95, PI * 1.95), c.stroke()
    c.beginPath(), c.moveTo(W / 2 + 106, H * 0.475), c.lineTo(W / 2 + 140, H * 0.525), c.stroke()
    c.restore()
    wear(c, W, H, 5, true)
  })
  const side = litho('tinside', 1024, 256, (c, W, H) => {
    c.fillStyle = ground
    c.fillRect(0, 0, W, H)
    c.fillStyle = '#efe2c0'
    c.fillRect(0, H * 0.24, W, H * 0.42)
    rule(c, 0, H * 0.27, W, undefined, dark, 3), rule(c, 0, H * 0.63, W, undefined, dark, 3)
    const P = 2 * (w + d)
    for (const x of [w / 2, w + d + w / 2]) print(c, 'GARDEN SEEDS', (x / P) * W, H * 0.505, 33, { font: SERIF, bold: 'bold', align: 'center', ink: dark, space: 2, max: (w / P) * W - 16 })
    for (const x of [w + d / 2, 2 * w + d * 1.5]) print(c, 'keep dry', (x / P) * W, H * 0.5, 30, { font: SERIF, bold: 'italic', align: 'center', ink: dark })
    wear(c, W, H, 9)
  })
  const body = crease(slab(roundRect(w, d, 0.014), h - 0.012, 0.0014, 3, 10).rotateX(-PI / 2), 0.6)
  k.put(side, aroundUV(body, w, d, h))
  const lid = crease(slab(roundRect(w + 0.0034, d + 0.0034, 0.0155), 0.0195, 0.0036, 6, 12).rotateX(-PI / 2), 0.6)
  bend(lid, (p) => p.y > 0.0165 && (p.y += 0.0032 * step(0.0, 1, 1.15 - max(abs(p.x / w) * 2, abs(p.z / d) * 2))), false)
  crease(lid, 0.7)
  k.put(top, wrapOver(lid, w, d, 0.0215), { at: [0.0012, h - 0.018, 0.0006], turn: [0, 0.012, 0.004] })
  // Rolled rim, bare metal where it closes
  const rim = (ww, dd, y, r) => {
    const s = roundRect(ww, dd, 0.0155).getSpacedPoints(110)
    k.put(steel(), swept(s.slice(0, -1).map((p) => [p.x, y, p.y]), r, { along: 150, around: 7, closed: true }), { hue: 0xb0a898 })
  }
  rim(w + 0.0036, d + 0.0036, h - 0.0176, 0.0011)
  rim(w - 0.0006, d - 0.0006, 0.0014, 0.0012)
  // One paper packet that never went back in
  const front = page('packet' + old, 512, 720, (c, W, H) => {
    stock(c, W, H, '#e9dfc4', 4, 1.5)
    c.fillStyle = old ? '#bcd0c4' : '#e8c890'
    c.fillRect(W * 0.08, H * 0.2, W * 0.84, H * 0.52)
    if (old) for (let i = 0; i < 5; i++) sprig(c, W * (0.22 + i * 0.14), H * (0.47 + (i % 2) * 0.05), 150, '#5d7f4a', ['#c66a86', '#8a6ab0', '#e7d3dc'][i % 3], (i - 2) * 0.14)
    else
      for (let i = 0; i < 6; i++) {
        c.save()
        c.translate(W * (0.22 + i * 0.112), H * 0.47)
        c.rotate((i - 2.5) * 0.08)
        c.fillStyle = i % 2 ? '#5f8a3e' : '#4b7434'
        c.beginPath(), c.ellipse(0, 0, 15, 120, 0, 0, TAU), c.fill()
        c.fillStyle = 'rgba(255,255,255,.16)'
        for (let b = -4; b <= 4; b++) c.beginPath(), c.ellipse(-2, b * 22, 7, 10, 0, 0, TAU), c.fill()
        c.restore()
      }
    print(c, old ? 'SWEET PEA' : 'RUNNER BEAN', W / 2, H * 0.135, 58, { font: SERIF, bold: 'bold', align: 'center', ink: dark })
    print(c, old ? 'sow by March 2009' : 'sow when the soil is warm', W / 2, H * 0.8, 34, { font: SERIF, bold: 'italic', align: 'center', ink: dark })
    creases(c, W, H, [0.06, 0.93])
  })
  k.put(front, bend(sheet(0.066, 0.092, { curl: 0.002, wave: 0.0005, nx: 14, ny: 18 }), (p) => (p.y += 0.0022 + 0.0022 * cos((p.x / 0.066) * PI) * cos((p.z / 0.092) * PI)), false), { at: [-0.045, 0, d / 2 + 0.052], turn: [0, 0.5, 0] })
  k.put(matte(), box(0.066, 0.0022, 0.092, 0.001), { at: [-0.045, 0.0013, d / 2 + 0.052], turn: [0, 0.5, 0], hue: 0xe2d6b8 })
  const r = seeded(3)
  for (let i = 0; i < 6; i++) k.put(plastic(), ball(0.0024, 12, 8), { at: [0.02 + r() * 0.05, 0.0021, d / 2 + 0.02 + r() * 0.035], size: old ? 1 : [1.9, 0.9, 1.1], turn: [0, r() * 3, 0], hue: old ? 0x4a3a30 : [0x7a2f4a, 0x9a4a6a, 0x5a2238][i % 3] })
  return k.done()
}
function sketchBox() {
  // An open wooden cigar box, full past closing: napkins, bus tickets, corners of paper, each with a few bars on it
  const k = kit(0.22),
    w = 0.225,
    d = 0.16,
    h = 0.062
  const cedar = varnish('cedar', 0xb07a50, 1.3)
  for (const s of [-1, 1]) k.put(cedar, box(w, h, 0.0055, 0.0008), { at: [0, h / 2, s * (d / 2 - 0.00275)], hue: 0xd9b48e }), k.put(cedar, box(0.0055, h, d - 0.0112, 0.0008), { at: [s * (w / 2 - 0.00275), h / 2, 0], hue: 0xcaa27c })
  k.put(cedar, box(w - 0.004, 0.004, d - 0.004, 0.0006), { at: [0, 0.0026, 0], hue: 0x8a6a4c })
  const label = page('cigar', 700, 200, (c, W, H) => {
    stock(c, W, H, '#ead9ae', 4, 1.6)
    c.strokeStyle = '#8a3a24'
    c.lineWidth = 7
    c.strokeRect(12, 12, W - 24, H - 24)
    print(c, 'FLOR DE LA TARDE', W / 2, H * 0.5, 56, { font: SERIF, bold: 'bold', align: 'center', ink: '#8a3a24', space: 3 })
    hand(c, 'tunes. do not tidy', W / 2, H * 0.82, 30, { ink: '#22222a', align: 'centre', weight: 0.13 })
  })
  k.put(label, new T.PlaneGeometry(0.13, 0.037), { at: [0, h * 0.5, d / 2 + 0.0003] })
  // Lid thrown back on its cloth hinge
  const L = { at: [0, h - 0.001, -d / 2 - 0.0005], turn: [-0.42, 0, 0] }
  k.put(cedar, box(w, d, 0.0048, 0.0008).translate(0, d / 2, -0.0024), { ...L, hue: 0xd9b48e })
  k.put(page('cigarlid', 900, 640, (c, W, H) => {
    stock(c, W, H, '#e8d6a8', 6, 1.6)
    const g = c.createRadialGradient(W / 2, H * 0.52, 30, W / 2, H * 0.52, W * 0.5)
    g.addColorStop(0, '#f0b45a'), g.addColorStop(0.5, '#d9784a'), g.addColorStop(1, '#8a3a34')
    c.fillStyle = g
    c.beginPath(), c.ellipse(W / 2, H * 0.52, W * 0.38, H * 0.33, 0, 0, TAU), c.fill()
    c.fillStyle = '#5a2430'
    c.beginPath(), c.moveTo(W * 0.14, H * 0.66)
    for (let i = 0; i <= 30; i++) c.lineTo(W * (0.14 + 0.72 * (i / 30)), H * (0.62 - abs(sin(i * 0.5)) * 0.07))
    c.lineTo(W * 0.8, H * 0.76), c.quadraticCurveTo(W / 2, H * 0.92, W * 0.2, H * 0.76)
    c.fill()
    c.fillStyle = '#ffe6a4'
    c.beginPath(), c.arc(W / 2, H * 0.46, 52, 0, TAU), c.fill()
    print(c, 'FLOR DE LA TARDE', W / 2, H * 0.14, 62, { font: SERIF, bold: 'bold', align: 'center', ink: '#8a3a24', space: 6 })
    c.strokeStyle = '#8a3a24'
    c.lineWidth = 9
    c.strokeRect(20, 20, W - 40, H - 40)
  }), new T.PlaneGeometry(w - 0.012, d - 0.012).translate(0, d / 2, 0.0004), L)
  k.put(matte(), box(w - 0.02, 0.02, 0.001, 0.0004), { at: [0, h - 0.008, -d / 2 - 0.0006], hue: 0x7a4030 })
  // The scraps share one sheet of drawings: 6 kinds
  const scraps = page('scraps', 1024, 1024, (c, W) => {
    const s = W / 3,
      q = W / 2
    const kinds = [['#fbf8f0', 1], ['#e9e0c8', 0], ['#f3c9a0', 2], ['#eef0ec', 1], ['#d8e4dc', 2], ['#efe4c6', 0]]
    kinds.forEach(([base, kind], i) => {
      c.save()
      c.translate((i % 3) * s, floor(i / 3) * q)
      c.beginPath(), c.rect(0, 0, s, q), c.clip()
      stock(c, s, q, base, i + 3, 1.3)
      if (kind === 1) {
        // Napkin: embossed border
        for (let e = 0; e < 3; e++) (c.strokeStyle = 'rgba(150,140,120,.3)'), (c.lineWidth = 3), c.setLineDash([4, 6]), c.strokeRect(12 + e * 9, 12 + e * 9, s - 24 - e * 18, q - 24 - e * 18)
        c.setLineDash([])
      }
      if (kind === 2) print(c, i === 2 ? 'BUS  2.40' : 'LINE 9', s / 2, 52, 44, { font: MONO, bold: 'bold', align: 'center', ink: '#6a3a30' }), print(c, t('single  no ') + (4471 + i * 88), s / 2, 84, 20, { font: MONO, align: 'center', ink: '#6a3a30' })
      const r = seeded(i + 40),
        ink = [inks.pencil, inks.blue, '#22222a'][i % 3]
      for (let l = 0; l < 3; l++) {
        const y = 134 + l * 112
        for (let g = 0; g < 5; g++) {
          c.strokeStyle = ink
          c.lineWidth = 1.6
          c.beginPath()
          for (let x = 0; x <= 10; x++) c.lineTo(28 + (x * (s - 56)) / 10, y + g * 11 + noise(x * 0.6, l * 3 + g * 0.2, i) * 3)
          c.stroke()
        }
        for (let n = 0; n < 8; n++) {
          const x = 48 + n * ((s - 90) / 8) + r() * 8,
            p = y + 44 - floor(r() * 8) * 5.5
          c.fillStyle = ink
          c.beginPath(), c.ellipse(x, p, 7, 5, -0.4, 0, TAU), c.fill()
          rule(c, x + 6, p, x + 6, p - 32, ink, 2.2)
        }
      }
      hand(c, ['for the rain?', 'slower!!', 'on the 9', 'ends too soon', 'ask Lena', 'bridge??'][i], 34, q - 26, 25, { ink, weight: 0.12, slant: 0.25 })
      c.restore()
    })
  }, T.DoubleSide)
  const r = seeded(12)
  for (let i = 0; i < 24; i++) {
    const kind = floor(r() * 6),
      tall = kind % 3 === 2
    const sw = tall ? 0.046 : 0.066 + r() * 0.018,
      sh = sw * 1.42
    const g = sheet(sw, sh, { curl: 0.007, wave: 0.0035, seed: i, nx: 9, ny: 11, across: i % 2 ? [0.5] : [], spring: 0.007 })
    const uv = g.attributes.uv
    for (let j = 0; j < uv.count; j++) uv.setXY(j, ((kind % 3) + uv.getX(j)) / 3, 1 - (floor(kind / 3) + 1 - uv.getY(j)) / 2)
    const t = i / 23,
      x = (r() - 0.5) * (w - sh * 1.22 - 0.012),
      z = (r() - 0.5) * max(0, d - sh * 1.22 - 0.014)
    k.put(scraps, g, { at: [x, 0.012 + t * 0.049, z * 0.8], turn: [(r() - 0.5) * 0.12, (r() < 0.6 ? 0 : PI / 2) + (r() - 0.5) * 0.7, (r() - 0.5) * 0.12], hue: i < 15 ? 0xb8b0a4 : 0xffffff })
  }
  pencil(k, [0.03, h + 0.012, 0.02], 0.5, 0x3c6a48, 0.075)
  return k.done()
}
function musicBox() {
  // Lena's music box: lacquered wood, lid up, comb and cylinder under glass, a small bear turning on top
  const k = kit(0.3),
    w = 0.13,
    d = 0.095,
    h = 0.052
  const wood = varnish('lacquer', 0x7a3a24, 1.6)
  for (const s of [-1, 1]) k.put(wood, box(w, h, 0.007, 0.0016), { at: [0, h / 2 + 0.004, s * (d / 2 - 0.0035)], hue: 0xc08a6a }), k.put(wood, box(0.007, h, d - 0.012, 0.0014), { at: [s * (w / 2 - 0.0035), h / 2 + 0.004, 0], hue: 0xb07a5a })
  k.put(wood, box(w + 0.006, 0.006, d + 0.006, 0.002), { at: [0, 0.005, 0], hue: 0x9a6a50 })
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.put(brass(), ball(0.0042, 16, 10), { at: [x * (w / 2 - 0.006), 0.0034, z * (d / 2 - 0.006)], size: [1, 0.8, 1] })
  // Painted garland on the front
  const garland = once('mat:garland', () => new T.MeshPhysicalMaterial({ transparent: true, map: drawn('garland', 1024, 340, (c, W, H) => {
    c.clearRect(0, 0, W, H)
    c.strokeStyle = 'rgba(232,196,120,.95)'
    c.lineWidth = 5
    c.beginPath(), c.roundRect(26, 26, W - 52, H - 52, 30), c.stroke()
    for (let i = 0; i < 7; i++) sprig(c, W * (0.13 + i * 0.123), H * (0.52 - abs(i - 3) * 0.02 + 0.04), 105, '#a9b87a', i % 2 ? '#f0d2c0' : '#e2a0a0', (i - 3) * 0.32)
  }), roughness: 0.3, clearcoat: 0.6, vertexColors: true, depthWrite: false }))
  k.put(garland, new T.PlaneGeometry(w - 0.012, h - 0.01), { at: [0, h / 2 + 0.004, d / 2 + 0.0004] })
  // Lid, lined, with a mirror
  const L = { at: [0, h + 0.004, -d / 2 + 0.0015], turn: [-0.28, 0, 0] }
  k.put(wood, box(w, d, 0.0085, 0.0022).translate(0, d / 2, -0.004), { ...L, hue: 0xc08a6a })
  k.put(cloth('velvet', 'wool', { map: weave('velvet', '#6a1f34'), u: 4, normal: 0.3 }, { sheen: 0.5, sheenColor: 0xd07a90 }), box(w - 0.012, d - 0.012, 0.0008, 0.0004).translate(0, d / 2, 0.0004), L)
  k.put(std('mirror', { color: 0xdfe6ea, metalness: 1, roughness: 0.03, envMapIntensity: 1.6 }), slab(roundRect(w - 0.04, d - 0.036, 0.014), 0.0012, 0.0005, 2).translate(0, d / 2, 0.0008), L)
  for (const s of [-1, 1]) k.put(brass(), rod(0.0022, 0.013, 14), { at: [s * 0.036, h + 0.005, -d / 2 - 0.0006], turn: [0, 0, PI / 2] })
  // Inside: bedplate, cylinder with pins, steel comb
  k.put(cloth('velvet', 'wool', {}), new T.PlaneGeometry(w - 0.013, d - 0.013).rotateX(-PI / 2), { at: [0, 0.03, 0], hue: 0xb0a0a4 })
  k.put(brass(), box(0.082, 0.004, 0.05, 0.001), { at: [-0.008, 0.032, 0.012] })
  k.put(brass(), rod(0.0088, 0.046, 32), { at: [-0.012, 0.045, 0.004], turn: [0, 0, PI / 2] })
  const r = seeded(6)
  for (let i = 0; i < 64; i++) {
    const a = r() * PI * 1.2 - 0.4,
      x = -0.0335 + floor(r() * 22) * 0.002
    k.put(steel(), box(0.0004, 0.0013, 0.0004, 0.0001, 1), { at: [x, 0.045 + cos(a) * 0.0091, 0.004 + sin(a) * 0.0091], turn: [a, 0, 0] })
  }
  for (let i = 0; i < 22; i++) k.put(steel(), box(0.0015, 0.0007, 0.016 + i * 0.0002, 0.0002, 1), { at: [-0.0335 + i * 0.00205, 0.0437, 0.0215] })
  k.put(steel(), box(0.049, 0.0026, 0.0095, 0.0007), { at: [-0.012, 0.0428, 0.0322] })
  for (const s of [-1, 1]) k.put(brass(), box(0.004, 0.018, 0.012, 0.001), { at: [-0.012 + s * 0.026, 0.042, 0.004] }), k.put(brass(), rod(0.0022, 0.0014, 14), { at: [-0.012 + s * 0.016, 0.0446, 0.0325] })
  // Bear on its turning stand
  const plush = cloth('plush', 'wool', { map: weave('plush', '#a87442'), u: 0.6, normal: 1.6 }, { sheen: 0.25, sheenColor: 0xf0c890 })
  const B = [0.039, 0.0335, -0.008]
  k.put(brass(), turned([[0, 0], [0.0135, 0], [0.0135, 0.0018], [0.012, 0.0026], [0.004, 0.003], [0.003, 0.01], [0.0108, 0.0112], [0.0112, 0.0128], [0, 0.0132]], 40), { at: B })
  const fur = (g, at, size = 1, hue) => k.put(plush, bend(g, (p) => p.multiplyScalar(1 + 0.035 * fbm(p.x * 900, p.y * 900, p.z * 900))), { at: [B[0] + at[0], B[1] + 0.013 + at[1], B[2] + at[2]], size, hue, turn: at[3] ?? [0, 0, 0] })
  fur(ball(0.0095, 28, 20), [0, 0.0105, 0], [1, 1.12, 0.94])
  fur(ball(0.0065, 20, 14), [0, 0.0098, 0.0044], [1, 1.1, 0.85], 0xf2dcb8)
  fur(ball(0.0082, 28, 20), [0, 0.0262, 0.0008], [1.08, 0.98, 0.98])
  fur(ball(0.0036, 18, 12), [0, 0.0242, 0.0078], [1.1, 0.85, 1], 0xf2dcb8)
  for (const s of [-1, 1]) {
    fur(ball(0.0033, 16, 12), [s * 0.0066, 0.0328, 0], [1, 1, 0.62])
    fur(ball(0.0021, 12, 8), [s * 0.0066, 0.0327, 0.0014], [1, 1, 0.5], 0xf2dcb8)
    fur(ball(0.0034, 16, 12), [s * 0.0098, 0.0148, 0.0028, [0.5, 0, s * 0.7]], [0.95, 1.9, 0.95])
    fur(ball(0.0041, 16, 12), [s * 0.0062, 0.0036, 0.0062, [1.1, 0, 0]], [1, 1.75, 1])
    fur(ball(0.003, 14, 10), [s * 0.0064, 0.0042, 0.0128], [1, 1.1, 0.5], 0xf2dcb8)
    k.put(plastic(), ball(0.00095, 10, 8), { at: [B[0] + s * 0.0032, B[1] + 0.0412, B[2] + 0.008], hue: 0x120c0a })
  }
  k.put(plastic(), ball(0.0013, 10, 8), { at: [B[0], B[1] + 0.0384, B[2] + 0.0113], size: [1.2, 0.8, 0.8], hue: 0x1c1210 })
  for (const s of [-1, 1]) k.put(matte(), ball(0.0024, 14, 10), { at: [B[0] + s * 0.0029, B[1] + 0.0322, B[2] + 0.0074], size: [1.2, 0.9, 0.6], turn: [0, 0, s * 0.3], hue: 0xb5323c })
  k.put(matte(), ball(0.0011, 10, 8), { at: [B[0], B[1] + 0.0322, B[2] + 0.0082], hue: 0x8a222c })
  // Winding crank at the side
  k.put(brass(), swept([[w / 2, 0.03, 0.006], [w / 2 + 0.012, 0.03, 0.006], [w / 2 + 0.0125, 0.03, 0.007], [w / 2 + 0.013, 0.018, 0.017], [w / 2 + 0.013, 0.0165, 0.018], [w / 2 + 0.016, 0.0163, 0.018]], 0.0014, { along: 40, tension: 0.2 }))
  k.put(plastic(), turned([[0, 0], [0.0026, 0.0006], [0.0036, 0.004], [0.0033, 0.009], [0.002, 0.0112], [0, 0.0114]], 20), { at: [w / 2 + 0.015, 0.0163, 0.018], turn: [0, 0, -PI / 2], hue: 0xf0e6cf })
  k.put(brass(), turned([[0.0014, 0.0016], [0.005, 0.0012], [0.0056, 0]].reverse(), 24), { at: [w / 2, 0.03, 0.006], turn: [0, 0, -PI / 2] })
  return k.done()
}

// ---------- music ----------
function guitarThing() {
  // Steel-string flat-top, standing on its lower bout, soundboard to +z. 1.02 m tall, scale length 0.645 m.
  const k = kit(0)
  const D = 0.1
  // Half outline from the tail up: [half width, y]
  const half = [[0, 0], [0.06, 0.003], [0.115, 0.018], [0.163, 0.052], [0.19, 0.103], [0.196, 0.15], [0.183, 0.2], [0.155, 0.244], [0.129, 0.28], [0.1195, 0.309], [0.122, 0.338], [0.134, 0.374], [0.1425, 0.408], [0.139, 0.442], [0.12, 0.47], [0.086, 0.486], [0.045, 0.492], [0, 0.493]]
  const curve = new T.SplineCurve([...half.map(([x, y]) => new T.Vector2(x, y)), ...half.slice(1, -1).reverse().map(([x, y]) => new T.Vector2(-x, y)), new T.Vector2(0, 0)])
  const N = 150,
    rim = curve.getSpacedPoints(N)
  const face = (hole) => {
    const s = new T.Shape(rim)
    if (hole) {
      const h = new T.Path()
      h.absarc(0, 0.335, 0.0505, 0, TAU, true)
      s.holes.push(h)
    }
    return s
  }
  const spruce = once('mat:spruce', () => new T.MeshPhysicalMaterial({ map: drawn('spruce', 1024, 1024, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h * 0.45, w * 0.1, w / 2, h * 0.5, w * 0.72)
    g.addColorStop(0, '#dfae66'), g.addColorStop(0.62, '#c98a40'), g.addColorStop(0.86, '#94521e'), g.addColorStop(1, '#5a2a0e')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    const r = seeded(7)
    // Bookmatched grain, tight toward the middle seam
    for (let i = 0; i < 250; i++) {
      const t = i / 250,
        x = t ** 1.15 * w * 0.5,
        a = 0.05 + r() * 0.12
      for (const s of [-1, 1]) {
        c.strokeStyle = `rgba(110,56,14,${a})`
        c.lineWidth = 0.8 + r() * 1.4
        c.beginPath()
        for (let y = 0; y <= 10; y++) c.lineTo(w / 2 + s * (x + noise(y * 0.4, i * 0.05) * 5), (y / 10) * h)
        c.stroke()
      }
    }
    
    rule(c, w / 2, 0, w / 2, h, 'rgba(90,40,10,.35)', 1.4)
    // Years of strumming below and beside the sound hole
    for (let i = 0; i < 95; i++) {
      const x = w * (0.52 + r() * 0.19),
        y = h * (0.33 + r() * 0.17)
      rule(c, x, y, x + 16 + r() * 46, y + 24 + r() * 40, `rgba(255,232,186,${0.08 + r() * 0.16})`, 0.8 + r())
    }
  }), roughness: 0.34, clearcoat: 0.55, clearcoatRoughness: 0.14, vertexColors: true }))
  const mahog = varnish('mahogany', 0xa86a42, 1.6)
  const dark = std('ebony', () => ({ color: 0xffffff, roughness: 0.5, bumpMap: relief('grainy', 256, (c, w, h) => (speckle(500, 4)(c, w, h), Array.from({ length: 160 }, (_, i) => rule(c, (i * 37) % w, 0, ((i * 37) % w) + 2, h, i % 2 ? 'rgba(60,60,60,.4)' : 'rgba(180,180,180,.25)', 1))), 2), bumpScale: 0.35 }))
  const ink = 0x2a1a12,
    cream = 0xe9dcbc
  const back = { cx: 0, cy: 0.246 }
  k.put(spruce, facing(new T.ExtrudeGeometry(face(true), { depth: 0.0028, bevelEnabled: false, curveSegments: 48 }), 0.4, 0.5, back), { at: [0, 0, D / 2 - 0.0028] })
  k.put(mahog, facing(bend(new T.ShapeGeometry(face(false)), () => {}, false), 0.3, 0.5, back), { at: [0, 0, -D / 2], turn: [0, PI, 0], hue: 0xc9a08a })
  k.put(mahog, facing(new T.ShapeGeometry(face(false)), 0.3, 0.5, back), { at: [0, 0, -D / 2 + 0.003], hue: 0x4a3428 })
  // Sides, seen from outside and through the hole
  for (const [inset, order, tint] of [[0, 1, 0xb98a72], [0.0025, -1, 0x4a3024]])
    k.put(mahog, skin((u, v) => {
      const p = rim[Math.round((order > 0 ? 1 - u : u) * N)]
      const c = new T.Vector2(p.x, p.y - 0.24)
      const s = 1 - inset / max(0.05, c.length())
      return [c.x * s, c.y * s + 0.24, (v - 0.5) * (D - 0.001)]
    }, N, 3), { hue: tint })
  // Binding: cream lines round the front and back edges
  const line = (z, r, hue, s = 1) => k.put(plastic(), swept(rim.slice(0, -1).map((p) => [p.x * s, 0.245 + (p.y - 0.245) * s, z]), r, { along: 150, around: 5, closed: true, tension: 0.5 }), { hue })
  line(D / 2 - 0.0008, 0.0019, cream)
  line(-D / 2 + 0.0008, 0.0019, cream)
  line(D / 2 + 0.0004, 0.0009, 0x1c120c, 0.978)
  // Rosette, printed and inlaid
  k.put(once('mat:rosette', () => new T.MeshPhysicalMaterial({ transparent: true, depthWrite: false, map: drawn('rosette', 1024, 1024, (c, w) => {
    c.clearRect(0, 0, w, w)
    const ring = (R, W, s) => ((c.strokeStyle = s), (c.lineWidth = W), c.beginPath(), c.arc(w / 2, w / 2, R * w, 0, TAU), c.stroke())
    ring(0.405, 74, '#2a160c')
    ring(0.448, 5, '#eadcb6'), ring(0.36, 5, '#eadcb6'), ring(0.47, 4, '#2a160c')
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * TAU
      c.save()
      c.translate(w / 2 + cos(a) * w * 0.404, w / 2 + sin(a) * w * 0.404)
      c.rotate(a + PI / 4)
      c.fillStyle = ['#d9b46a', '#a8482c', '#d9b46a', '#4f7a68'][i % 4]
      c.fillRect(-12, -12, 24, 24)
      c.restore()
    }
  }), roughness: 0.35, clearcoat: 0.5, vertexColors: true })), facing(new T.RingGeometry(0.0502, 0.0695, 80), 0.142, 0.142), { at: [0, 0.335, D / 2 + 0.0003] })
  // Pickguard
  const pg = outline([[0.066, 0.364], [0.071, 0.335], [0.066, 0.305], [0.056, 0.284], [0.074, 0.262], [0.104, 0.246], [0.12, 0.262], [0.108, 0.3], [0.094, 0.338], [0.08, 0.362], [0.066, 0.364]])
  k.put(phys('tortoise', { roughness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.06 }), slab(pg, 0.0011, 0.0003, 1), { at: [0, 0, D / 2 + 0.0002], hue: 0x2c1208 })
  // Bridge, saddle, pins
  const by = 0.158,
    top = D / 2
  const bridge = new T.Shape()
  bridge.moveTo(-0.077, -0.011), bridge.lineTo(-0.03, -0.0145), bridge.lineTo(0.03, -0.0145), bridge.lineTo(0.077, -0.011), bridge.quadraticCurveTo(0.083, 0, 0.077, 0.011), bridge.lineTo(-0.077, 0.011), bridge.quadraticCurveTo(-0.083, 0, -0.077, -0.011)
  k.put(dark, slab(bridge, 0.0085, 0.002, 3), { at: [0, by, top], hue: ink })
  k.put(plastic(), box(0.071, 0.003, 0.006, 0.001), { at: [0, by + 0.0045, top + 0.0098], turn: [0, 0, -0.045], hue: 0xf0e8d2 })
  // Neck: rounded back tapering to the nut, heel into the body
  const nut = by + 0.645,
    front = top + 0.0065
  const neckW = (y) => mix(0.0285, 0.0215, clamp((y - 0.49) / (nut - 0.49)))
  k.put(mahog, skin((u, v) => {
    const y = mix(0.478, nut + 0.004, v),
      a = u * PI,
      W = neckW(y)
    const deep = 0.0185 + 0.0025 * (1 - v) + 0.062 * exp(-(((y - 0.478) / 0.021) ** 2)) + 0.004 * step(0.94, 1, v)
    return [cos(a) * W * (1 - 0.25 * exp(-(((y - 0.478) / 0.021) ** 2)) * sin(a)), y, front - 0.0002 - sin(a) ** 0.8 * deep]
  }, 26, 60), { hue: 0xb98a72 })
  const board = new T.Shape()
  board.moveTo(-0.029, 0.392), board.lineTo(0.029, 0.392), board.lineTo(0.0216, nut), board.lineTo(-0.0216, nut)
  k.put(dark, slab(board, 0.0056, 0.0008, 2), { at: [0, 0, front - 0.0004], hue: 0x33201a })
  const fz = front + 0.0054
  const fretY = (n) => nut - 0.645 * (1 - 2 ** (-n / 12))
  for (let n = 1; n <= 20; n++) {
    const y = fretY(n)
    if (y < 0.396) break
    k.put(steel(), rod(0.0009, mix(0.057, 0.043, clamp((y - 0.392) / (nut - 0.392))), 8), { at: [0, y, fz - 0.0001], turn: [0, 0, PI / 2], size: [1, 1, 1] })
    if ([3, 5, 7, 9, 12, 15, 17].includes(n)) for (const x of n === 12 ? [-0.011, 0.011] : [0]) k.put(plastic(), new T.CircleGeometry(0.0031, 20), { at: [x, (y + fretY(n - 1)) / 2, fz + 0.0001], hue: 0xe8e2d4 })
  }
  k.put(plastic(), box(0.0435, 0.0046, 0.0095, 0.001), { at: [0, nut + 0.0022, front + 0.0022], hue: 0xf0e8d2 })
  // Headstock, raked back
  const head = new T.Group()
  head.position.set(0, nut + 0.004, front)
  head.rotation.x = -0.24
  k.inner.add(head)
  const hs = new T.Shape()
  hs.moveTo(-0.0218, 0), hs.lineTo(-0.0285, 0.022), hs.lineTo(-0.0365, 0.034), hs.lineTo(-0.0345, 0.17), hs.quadraticCurveTo(-0.022, 0.178, -0.014, 0.172), hs.quadraticCurveTo(0, 0.186, 0.014, 0.172), hs.quadraticCurveTo(0.022, 0.178, 0.0345, 0.17), hs.lineTo(0.0365, 0.034), hs.lineTo(0.0285, 0.022), hs.lineTo(0.0218, 0)
  k.put(mahog, slab(hs, 0.0145, 0.0014, 3), { at: [0, 0, -0.0155], hue: 0xa8785e, into: head })
  k.put(once('mat:headface', () => new T.MeshPhysicalMaterial({ map: drawn('headface', 512, 1024, (c, w, h) => {
    c.fillStyle = '#1a100c'
    c.fillRect(0, 0, w, h)
    hand(c, 'Alba', w / 2, h * 0.29, 86, { align: 'centre', ink: '#e2c27c', weight: 0.075, slant: 0.3, soft: 1 })
    sprig(c, w / 2, h * 0.44, 96, '#c9a860', '#e8dcc0')
  }), roughness: 0.25, clearcoat: 0.6, clearcoatRoughness: 0.08, vertexColors: true })), facing(slab(hs, 0.0012, 0.0003, 1), 0.08, 0.186, { cy: 0.09 }), { into: head, at: [0, 0, -0.0011] })
  const gauge = [0.00068, 0.00056, 0.00044, 0.00036, 0.0003, 0.00026]
  for (let i = 0; i < 6; i++) {
    const s = i < 3 ? -1 : 1,
      row = i < 3 ? i : 5 - i,
      py = 0.052 + row * 0.044,
      px = s * 0.0225
    // Tuner: post, bush, housing behind, shaft and button
    k.put(steel(), turned([[0, 0.0125], [0.0026, 0.0122], [0.003, 0.0105], [0.0024, 0.0085], [0.003, 0.0065], [0.003, 0.0018], [0.0052, 0.0016], [0.0056, 0]].reverse(), 18).rotateX(PI / 2), { at: [px, py, 0.0002], into: head })
    k.put(steel(), box(0.0135, 0.0165, 0.0075, 0.002), { at: [px + s * 0.0035, py, -0.0188], into: head })
    k.put(steel(), rod(0.0016, 0.018, 10), { at: [s * 0.0375, py, -0.0188], turn: [0, 0, PI / 2], into: head })
    k.put(plastic(), bend(ball(0.0088, 14, 9), (p) => ((p.z *= 0.36), (p.x *= 0.78), (p.y *= 1.05))), { at: [s * 0.0505, py, -0.0188], hue: 0xefe6cf, into: head })
    // String: bridge pin, saddle, nut, then angled to its post
    const xb = -0.0275 + i * 0.011,
      xn = -0.0178 + i * 0.00712
    k.put(plastic(), turned([[0, 0.0042], [0.0021, 0.0034], [0.0027, 0.0016], [0.002, 0]].reverse(), 14).rotateX(PI / 2), { at: [xb, by - 0.0058, top + 0.0084], hue: 0xf0e8d2 })
    k.put(plastic(), new T.CircleGeometry(0.0009, 10), { at: [xb, by - 0.0058, top + 0.0127], hue: 0x1c120c })
    head.updateMatrix()
    const post = new T.Vector3(px - s * 0.0024, py, 0.0085).applyMatrix4(head.matrix)
    const metal = i < 4 ? 0xc99a5a : 0xffffff
    k.put(steel(), wire([[xb, by - 0.0035, top + 0.0098], [xb, by + 0.0046, top + 0.0133], [xb + (xn - xb) * 0.5, (by + nut) / 2, (top + 0.0133 + front + 0.0074) / 2], [xn, nut + 0.0004, front + 0.0074], [post.x, post.y, post.z]].map((p) => new T.Vector3(...p)), gauge[i], 6), { hue: metal })
    for (let t = 0; t < 3; t++) k.put(steel(), new T.TorusGeometry(0.0028, gauge[i] * 0.9, 4, 12), { at: [px, py, 0.0078 + t * 0.0009], into: head, hue: metal })
  }
  k.put(steel(), turned([[0, 0.0145], [0.0042, 0.0135], [0.006, 0.0105], [0.0045, 0.006], [0.0042, 0.003], [0.0075, 0.0012], [0.008, 0]].reverse(), 24), { at: [0, 0.0006, 0], turn: [PI, 0, 0], size: [1, 0.02, 1] })
  // Label seen through the sound hole
  k.put(page('luthier', 256, 160, (c, W, H) => (stock(c, W, H, '#e9d9ae', 3, 1.8), print(c, 'Alba', W / 2, 62, 44, { font: SERIF, bold: 'italic', align: 'center', ink: '#4a2a18' }), hand(c, 'for Tomas', W / 2, 118, 24, { align: 'centre', ink: inks.black }))), new T.PlaneGeometry(0.06, 0.038), { at: [0, 0.306, -D / 2 + 0.0036] })
  return k.done()
}
/** A hard case lying open on the floor, neck to -z, in which the guitar above fits. `userData.lid` turns about its long edge. */
export function guitarCase() {
  const k = kit(0)
  const half = [[0, -0.035], [0.13, -0.022], [0.212, 0.04], [0.232, 0.14], [0.2, 0.245], [0.166, 0.315], [0.172, 0.4], [0.14, 0.505], [0.082, 0.56], [0.078, 0.85], [0.092, 0.9], [0.088, 1.05], [0.06, 1.085], [0, 1.09]]
  const line = (s) => half.map(([x, y]) => new T.Vector2(x * s, 0.525 + (y - 0.525) * (1 - (1 - s) * 0.4)))
  const ring = (s) => new T.SplineCurve([...line(s), ...line(s).slice(1, -1).reverse().map((p) => new T.Vector2(-p.x, p.y)), line(s)[0]]).getSpacedPoints(120)
  const plate = (z) => new T.ShapeGeometry(new T.Shape(ring(1)), 1).translate(0, 0, z)
  const wall = (depth, s, out) => skin((u, v) => {
    const p = ring.kept[s][Math.round((out ? u : 1 - u) * 120)]
    return [p.x, p.y, v * depth]
  }, 120, 2)
  ring.kept = { 1: ring(1), 0.95: ring(0.95) }
  const hide = std('case hide', () => ({ color: 0xffffff, roughness: 0.62, bumpMap: relief('grainy', 256, speckle(900, 3), 6), bumpScale: 0.5, side: T.DoubleSide })),
    plush = std('case plush', () => ({ color: 0xffffff, roughness: 1, side: T.DoubleSide }))
  const lid = new T.Group()
  const shell = (into, depth) => {
    k.put(hide, plate(0), { into, hue: 0x2a211d })
    k.put(hide, wall(depth, 1, true), { into, hue: 0x2a211d })
    k.put(plush, plate(0.006), { into, hue: 0x6b2f35 })
    k.put(plush, wall(depth, 0.95, false), { into, hue: 0x5a272d })
    // The lip between the hide and the plush, and a brass line round it
    k.put(brass(), swept(ring.kept[1].slice(0, -1).map((p) => [p.x, p.y, depth]), 0.0022, { along: 160, around: 5, closed: true, tension: 0.5 }), { into })
    k.put(hide, skin((u, v) => { const [a, b] = [ring.kept[1], ring.kept[0.95]].map((r) => r[Math.round(u * 120)]); return [mix(a.x, b.x, v), mix(a.y, b.y, v), depth] }, 120, 1), { into, hue: 0x2a211d })
  }
  // Lying down: the outline's height runs along -z, its depth goes up.
  k.inner.rotation.x = -PI / 2
  shell(k.inner, 0.105)
  const hinge = new T.Group()
  hinge.position.set(-0.232, 0, 0.107)
  k.inner.add(hinge)
  hinge.add(lid)
  lid.position.set(0.232, 0, 0.03)
  lid.scale.z = -1
  shell(lid, 0.03)
  k.root.userData.lid = hinge
  hinge.rotation.y = -1.95
  return k.done()
}
function metronomeThing() {
  // Wooden pyramid metronome, cover off. The pendulum group pivots at its foot; only rotation.z is driven.
  const k = kit(0)
  const wood = varnish('metronome', 0x96643c, 1.3)
  const H = 0.205,
    half = (y) => mix(0.055, 0.0195, y / H),
    lean = atan2(0.055 - 0.0195, H)
  const shell = (grow, y0, y1, seg = 1) => {
    // Frustum with softly rounded arrises
    const n = 44
    return skin((u, v) => {
      const a = u * TAU,
        y = mix(y0, y1, v),
        R = half(y) + grow
      const c = cos(a),
        s = sin(a),
        q = 1 / (abs(c) ** 14 + abs(s) ** 14) ** (1 / 14)
      return [s * q * R, y, c * q * R * 0.98]
    }, n * 2, seg)
  }
  const base = 0.012
  k.put(wood, box(0.128, 0.013, 0.126, 0.003), { at: [0, 0.0115, 0], hue: 0xc08a68 })
  k.put(wood, box(0.119, 0.008, 0.117, 0.003), { at: [0, 0.0205, 0], hue: 0xc08a68 })
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.put(brass(), ball(0.0072, 18, 12), { at: [x * 0.05, 0.0052, z * 0.05], size: [1, 0.72, 1] })
  const Y = 0.022
  k.put(wood, crease(shell(0, 0, H, 14), 0.5), { at: [0, Y, 0], hue: 0xc8957a })
  k.put(wood, box(0.046, 0.0065, 0.045, 0.0025), { at: [0, Y + H + 0.002, 0], hue: 0xc08a68 })
  k.put(brass(), turned([[0, 0.012], [0.003, 0.0112], [0.0042, 0.008], [0.003, 0.0045], [0.0024, 0.003], [0.0052, 0.001], [0.0056, 0]].reverse(), 24), { at: [0, Y + H + 0.005, 0] })
  // Everything on the front leans with it
  const front = new T.Group()
  front.position.set(0, Y, half(0) * 0.98)
  front.rotation.x = -lean
  k.inner.add(front)
  const L = H / cos(lean)
  const trap = (b, t, y0, y1) => {
    const s = new T.Shape()
    s.moveTo(-b, y0), s.lineTo(b, y0), s.lineTo(t, y1), s.lineTo(-t, y1)
    return s
  }
  // Recess: a raised frame around the scale
  const frame = trap(0.0505, 0.0178, 0.004, L - 0.004),
    gap = new T.Path()
  gap.moveTo(-0.0415, 0.016), gap.lineTo(-0.0132, L - 0.016), gap.lineTo(0.0132, L - 0.016), gap.lineTo(0.0415, 0.016)
  frame.holes.push(gap)
  k.put(wood, crease(slab(frame, 0.0085, 0.0016, 3), 0.6), { at: [0, 0, 0.0002], hue: 0xd09c80, into: front })
  const scale = once('mat:tempo', () => new T.MeshPhysicalMaterial({ map: drawn('tempo', 420, 1024, (c, w, h) => {
    stock(c, w, h, '#efe4c2', 3, 1.3)
    c.fillStyle = '#c9a24a'
    c.fillRect(w * 0.485, 0, w * 0.03, h)
    const names = ['Largo', 'Larghetto', 'Adagio', 'Andante', 'Moderato', 'Allegro', 'Presto']
    for (let i = 0; i < 27; i++) {
      const y = h * (0.12 + i * 0.0268),
        long = i % 2 === 0
      rule(c, w * (long ? 0.33 : 0.38), y, w * 0.47, undefined, '#2a1c12', 2.6), rule(c, w * 0.53, y, w * (long ? 0.67 : 0.62), undefined, '#2a1c12', 2.6)
      print(c, String([40, 42, 44, 46, 48, 50, 52, 54, 56, 58, 60, 63, 66, 69, 72, 76, 80, 84, 88, 92, 96, 100, 104, 108, 112, 116, 120][i]), long ? w * 0.31 : w * 0.69, y + 8, 23, { font: SERIF, bold: 'bold', align: long ? 'right' : 'left', ink: '#2a1c12' })
    }
    names.forEach((n, i) => {
      c.save()
      c.translate(w * (i % 2 ? 0.86 - (6 - i) * 0.018 : 0.16 + (6 - i) * 0.02), h * (0.2 + i * 0.105))
      c.rotate(-PI / 2 * (i % 2 ? -1 : 1))
      if (i > 0) print(c, n, 0, 8, 25, { font: SERIF, bold: 'italic', align: 'center', ink: '#7a2f22' })
      c.restore()
    })
    
  }), roughness: 0.42, clearcoat: 0.35, vertexColors: true }))
  k.put(scale, facing(new T.ShapeGeometry(trap(0.0425, 0.0138, 0.014, L - 0.014)), 0.086, L, { cy: L / 2 }), { at: [0, 0, 0.0009], into: front })
  // Pivot plate at the foot
  k.put(brass(), slab(roundRect(0.03, 0.013, 0.003), 0.0025, 0.0007), { at: [0, 0.0245, 0.0012], into: front })
  k.put(brass(), rod(0.0028, 0.012, 20).rotateX(PI / 2), { at: [0, 0.0245, 0.0068], into: front })
  const swing = new T.Group()
  swing.userData.swing = true
  swing.position.set(0, 0.0245, 0.0118)
  front.add(swing)
  k.put(steel(), box(0.0036, 0.186, 0.0011, 0.0005), { at: [0, 0.0865, 0], into: swing })
  for (let i = 0; i < 26; i++) k.put(matte(), box(0.0018, 0.0004, 0.0002, 0.0001, 1), { at: [0, 0.058 + i * 0.0046, 0.0006], hue: 0x3a3a3c, into: swing })
  k.put(brass(), turned([[0, -0.0022], [0.0052, -0.0022], [0.0062, -0.0012], [0.0062, 0.0012], [0.0052, 0.0022], [0, 0.0022]], 28).rotateX(PI / 2), { into: swing })
  const weight = new T.Shape()
  weight.moveTo(-0.0085, -0.009), weight.lineTo(0.0085, -0.009), weight.lineTo(0.0118, 0.009), weight.lineTo(-0.0118, 0.009)
  k.put(brass(), slab(weight, 0.0062, 0.0013, 3), { at: [0, 0.118, -0.0026], into: swing })
  k.put(brass(), rod(0.0021, 0.0026, 16).rotateX(PI / 2), { at: [0, 0.118, 0.0046], into: swing })
  // Catch that holds the arm when still, and the winding key
  k.put(brass(), box(0.009, 0.0032, 0.004, 0.0008), { at: [0, L - 0.009, 0.0098], into: front })
  const kx = half(0.05) + 0.001
  k.put(brass(), turned([[0.0024, 0.009], [0.0024, 0.0016], [0.0062, 0.0012], [0.007, 0]].reverse(), 22), { at: [kx - 0.001, Y + 0.05, 0], turn: [0, 0, -PI / 2 + lean] })
  const wing = roundRect(0.03, 0.0125, 0.0058)
  for (const s of [-1, 1]) {
    const h = new T.Path()
    h.absarc(s * 0.0092, 0, 0.0033, 0, TAU, true)
    wing.holes.push(h)
  }
  k.put(brass(), slab(wing, 0.0022, 0.0007, 2), { at: [kx + 0.0135, Y + 0.0522, 0.0], turn: [0.6, PI / 2, 0], order: 'YXZ' })
  return k.done()
}

// ---------- work ----------
function mopThing() {
  // Held at the middle of its pole. The head rests 0.9 m below, strings splayed on the floor.
  const k = kit(0.2)
  const floorY = -0.9
  const pole = once('mat:pole', () => {
    const s = surface('oak', { u: 0.4, v: 5, tint: 0xd9b47e, rough: 0.8 })
    return new T.MeshPhysicalMaterial({ map: s.map, normalMap: s.normalMap, roughnessMap: s.roughnessMap, roughness: 0.8, color: 0xd9b47e, clearcoat: 0.25, clearcoatRoughness: 0.3, vertexColors: true })
  })
  const shaft = new T.CylinderGeometry(0.0122, 0.0128, 1.3, 24, 40)
  // Polished darker where two hands have slid for thirty-one years
  k.put(pole, tone(shaft, (x, y) => mix(1, 0.66, exp(-(((y - 0.06) / 0.13) ** 2)) + 0.8 * exp(-(((y + 0.36) / 0.11) ** 2)))), { at: [0, floorY + 0.155 + 0.65, 0] })
  k.put(plastic(), turned([[0, 0.022], [0.008, 0.0205], [0.013, 0.016], [0.0142, 0.008], [0.014, -0.028], [0.0128, -0.03]].reverse(), 24), { at: [0, floorY + 0.155 + 1.3, 0], hue: 0x9a2f2a })
  k.put(steel(), turned([[0.0132, 0.245], [0.0142, 0.243], [0.0146, 0.2], [0.0152, 0.16], [0.02, 0.135], [0.026, 0.118], [0.029, 0.098], [0.0275, 0.09]].reverse(), 28), { at: [0, floorY, 0] })
  k.put(steel(), new T.TorusGeometry(0.0153, 0.0016, 8, 28).rotateX(PI / 2), { at: [0, floorY + 0.185, 0] })
  k.put(steel(), rod(0.0022, 0.038, 10), { at: [0, floorY + 0.21, 0], turn: [PI / 2, 0, 0] })
  k.put(steel(), new T.SphereGeometry(0.0042, 12, 8), { at: [0, floorY + 0.21, 0.019] })
  const cotton = once('mat:cotton', () => new T.MeshStandardMaterial({ roughness: 1, bumpMap: relief('twist', 64, twist, 2, 46), bumpScale: 2, vertexColors: true }))
  const r = seeded(7)
  for (let i = 0; i < 118; i++) {
    const ring = i % 3,
      a = (i / 118) * TAU * 7 + r() * 0.25,
      reach = 0.075 + ring * 0.034 + r() * 0.035
    const c = cos(a),
      s = sin(a),
      sway = (r() - 0.5) * 0.05,
      y0 = 0.1 - ring * 0.004
    const y = 0.0032 + (2 - ring) * 0.004 + r() * 0.007
    k.put(cotton, swept([[c * 0.017, floorY + y0 + 0.004, s * 0.017], [c * (0.032 + ring * 0.004), floorY + 0.078, s * (0.032 + ring * 0.004)], [c * reach * 0.68, floorY + 0.028 + (2 - ring) * 0.008, s * reach * 0.68], [c * reach - s * sway * 0.6, floorY + y, s * reach + c * sway * 0.6], [c * (reach + 0.05) - s * sway * 1.7, floorY + y * 0.8, s * (reach + 0.05) + c * sway * 1.7]], (t) => 0.0034 + 0.0006 * step(0.93, 1, t), { along: 14, around: 5 }), { hue: blend(0xe2dac6, 0xa59a86, r() * 0.7) })
  }
  k.put(cotton, new T.TorusGeometry(0.0285, 0.0052, 8, 34).rotateX(PI / 2), { at: [0, floorY + 0.09, 0], hue: 0x9db0bc })
  return k.done()
}
// The loaf's own measures, shared by its shape and its crust.
const LOAF = (() => {
  const A = 0.118,
    B = 0.066,
    H = 0.074,
    H0 = H * 0.76
  // Three slashes across the crown: the crust opens, pale inside, one raised ear each
  const cuts = [-0.056, 0.0, 0.056]
  const slash = (x, z) => {
    let deep = 0,
      ear = 0
    for (const c of cuts) {
      const d = (x - c - z * 0.42) / 0.0105,
        len = clamp(1.18 - abs(z) / 0.042)
      deep = max(deep, exp(-d * d * 1.4) * step(0, 0.35, len))
      ear = max(ear, exp(-((d + 1.35) ** 2) * 3.2) * step(0, 0.5, len))
    }
    return [deep, ear]
  }
  return { A, B, H, H0, slash }
})()
/** The crust is painted at texture resolution: bake, pale cuts, and flour that stayed in the pores. That is most of half a
 * second of work, so it comes in strips; whoever cannot wait runs it to the end. */
let crustStrip = null
export function* bakeCrust(W = 1024, H = 512) {
  if (cache.has('draw:crust')) return
  const { A, B, H0, slash } = LOAF
  crustStrip ??= { data: new Uint8ClampedArray(W * H * 4), row: 0 }
  const img = crustStrip
  while (img.row < H) {
    const j = img.row
    for (let i = 0; i < W; i++) {
      const f = (i / W) * TAU,
        q = (j / H) * PI,
        nx = -cos(f) * sin(q),
        ny = cos(q),
        nz = sin(f) * sin(q)
      const x = Math.sign(nx) * abs(nx) ** 0.86 * A,
        z = Math.sign(nz) * abs(nz) ** 0.92 * B * (1 + 0.09 * (1 - abs(nx))),
        y = ny > 0 ? ny ** 0.86 * H0 : 0
      const [deep, ear] = ny > 0.2 ? slash(x, z) : [0, 0]
      const t = step(-0.35, 0.95, ny) + 0.28 * fbm(x * 46, y * 46, z * 46) + 0.1 * noise(x * 420, y * 420, z * 420)
      const col = blend(0xb87c3a, 0x5e2a0c, t)
      const crumb = 0.5 + 0.5 * noise(x * 640, y * 640, z * 640)
      col.lerp(rgb(0xe0bb80).multiplyScalar(0.82 + 0.24 * crumb), deep * 0.88)
      col.lerp(rgb(0x32140a), ear * 0.6)
      const dust = 0.5 + 0.5 * fbm(x * 34 + 7, y * 34, z * 34),
        grain = 0.5 + 0.5 * noise(x * 900, y * 900, z * 900)
      col.lerp(rgb(0xeee2cc), step(0.42, 0.85, dust) * step(0.3, 0.8, grain) * (1 - deep) * 0.62)
      col.multiplyScalar(mix(0.6, 1, step(-0.7, 0.1, ny)))
      const k4 = (j * W + i) * 4
      const out = col.convertLinearToSRGB()
      img.data[k4] = out.r * 255
      img.data[k4 + 1] = out.g * 255
      img.data[k4 + 2] = out.b * 255
      img.data[k4 + 3] = 255
    }
    img.row++
    if (img.row % 4 === 0) yield 'crust'
  }
}
const baked = () => {
  for (const _ of bakeCrust());
  return drawn('crust', 1024, 512, (c, W, H) => c.putImageData(new ImageData(crustStrip.data, W, H), 0, 0))
}
function breadThing() {
  const k = kit(0.35)
  const { A, B, H, slash } = LOAF
  const g = bend(new T.SphereGeometry(1, 104, 64), (p) => {
    const e = 1 + 0.09 * (1 - abs(p.x)) // fuller at the middle
    let x = Math.sign(p.x) * abs(p.x) ** 0.86 * A,
      z = Math.sign(p.z) * abs(p.z) ** 0.92 * B * e,
      y = p.y > 0 ? p.y ** 0.86 * H * 0.76 : p.y * H * 0.24
    const [deep, ear] = p.y > 0.2 ? slash(x, z) : [0, 0]
    const n = fbm(x * 38, y * 38, z * 38) * 0.0032 + noise(x * 170, y * 170, z * 170) * 0.0007
    const s = 1 + (n - deep * 0.0062 + ear * 0.0042) / 0.06
    p.set(x * s, max(-H * 0.2, y * s) + H * 0.2, z * s)
  })
  const crust = once('mat:crust', () => new T.MeshPhysicalMaterial({ map: baked(), roughness: 0.78, sheen: 0, bumpMap: relief('crumb', 512, (c, w, h) => {
    speckle(26000, 5, 70, 190, 2)(c, w, h)
    const r = seeded(9)
    for (let i = 0; i < 260; i++) {
      let x = r() * w,
        y = r() * h
      c.strokeStyle = 'rgba(40,40,40,.5)'
      c.lineWidth = 0.8
      c.beginPath(), c.moveTo(x, y)
      for (let j = 0; j < 5; j++) c.lineTo((x += (r() - 0.5) * 22), (y += (r() - 0.5) * 22))
      c.stroke()
    }
  }, 5, 3), bumpScale: 1.6, vertexColors: true }))
  k.put(crust, g, { at: [0, 0.0055, 0] })
  // The cloth it came in: gathered up along one side, open on the other
  const wrap = new T.PlaneGeometry(0.37, 0.29, 70, 54).rotateX(-PI / 2)
  bend(wrap, (p) => {
    const e = hypot(p.x / (A * 1.04), p.z / (B * 1.1)),
      back = step(-0.02, -0.11, p.z),
      side = step(0.12, 0.165, abs(p.x))
    const near = exp(-(((e - 1.28) / 0.34) ** 2))
    const a = atan2(p.z, p.x)
    let y = 0.0012 + near * (0.012 + 0.016 * back) * (0.75 + 0.5 * noise(a * 3.2, 2)) + (e > 1.02 ? 0.009 * step(1.02, 1.3, e) * (0.5 + 0.5 * sin(a * 13 + noise(p.x * 20, p.z * 20) * 2.4)) : 0)
    y += (noise(p.x * 26, p.z * 26, 7) + 1) * 0.0022 * step(0.95, 1.2, e)
    y += back * (0.034 + 0.012 * noise(p.x * 18, 3)) * step(-0.07, -0.115, p.z)
    // The gathered edge leans in over the crust
    p.z += back * step(-0.09, -0.14, p.z) * 0.052
    y -= side * 0.004
    p.y = max(0.0008, y)
    p.x += noise(p.z * 12, 1) * 0.008
    p.z += noise(p.x * 11, 5) * 0.006
  }, false)
  k.put(cloth('breadcloth', 'linen', { map: weave('breadcloth', '#e6dcc4', (c, w) => {
    for (const x of [0.05, 0.075, 0.925, 0.95]) (c.fillStyle = 'rgba(160,58,46,.8)'), c.fillRect(x * w, 0, 12, w), c.fillRect(0, x * w, w, 12)
  }), u: 4, normal: 1.2 }), tone(wrap, (x, y, z) => mix(0.42, 1, step(0.72, 1.3, hypot(x / A, z / B))) * mix(0.8, 1, step(0, 0.014, y))))
  const r = seeded(5)
  for (let i = 0; i < 26; i++) {
    const a = 0.3 + r() * 2.2,
      d = 1.5 + r() * 0.35
    k.put(matte(), new T.IcosahedronGeometry(0.0009 + r() * 0.0014, 0), { at: [cos(a) * A * d * 0.8, 0.012 + r() * 0.002, sin(a) * B * d], hue: r() > 0.5 ? 0xb87c3c : 0xe2c08a })
  }
  return k.done()
}
const soil = () => once('mat:soil', () => new T.MeshStandardMaterial({ roughness: 1, bumpMap: relief('crumbs', 256, speckle(9000, 14, 30, 230, 3), 3), bumpScale: 2.4, vertexColors: true, side: T.DoubleSide }))
const clods = (k, n, seed, place, big = 0.006) => {
  const r = seeded(seed)
  for (let i = 0; i < n; i++) {
    const s = 0.0012 + r() ** 3 * big
    k.put(soil(), bend(new T.IcosahedronGeometry(s, 1), (p) => p.multiplyScalar(0.8 + 0.4 * hash(p.x * 9e4 | 0, p.y * 9e4 | 0, i))), { at: place(r, s), turn: [r() * 6, r() * 6, 0], hue: blend(0x3a2618, 0x6a4a30, r()) })
  }
}
/** Extra rings along a turned profile, so shading by vertex colour can follow it. */
const densify = (p, most = 0.006) => p.flatMap((a, i) => {
  const b = p[i + 1]
  if (!b) return [a]
  const n = Math.ceil(hypot(b[0] - a[0], b[1] - a[1]) / most)
  return Array.from({ length: n }, (_, j) => [mix(a[0], b[0], j / n), mix(a[1], b[1], j / n)])
})
const leafy = () => once('mat:leaf', () => {
  const t = drawn('leaf', 256, 512, (c, w, h) => {
    const g = c.createLinearGradient(0, h, 0, 0)
    g.addColorStop(0, '#e4efc8'), g.addColorStop(1, '#ffffff')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    rule(c, w / 2, 0, w / 2, h, 'rgba(236,250,190,.9)', 7)
    for (let i = 1; i < 9; i++) for (const s of [-1, 1]) {
      c.strokeStyle = 'rgba(190,220,140,.75)'
      c.lineWidth = 3
      c.beginPath(), c.moveTo(w / 2, h * (1 - i * 0.1)), c.quadraticCurveTo(w / 2 + s * w * 0.24, h * (0.95 - i * 0.1), w / 2 + s * w * 0.48, h * (0.86 - i * 0.1)), c.stroke()
      c.strokeStyle = 'rgba(40,70,20,.22)'
      c.beginPath(), c.moveTo(w / 2, h * (1.008 - i * 0.1)), c.quadraticCurveTo(w / 2 + s * w * 0.24, h * (0.96 - i * 0.1), w / 2 + s * w * 0.48, h * (0.87 - i * 0.1)), c.stroke()
    }
  })
  return new T.MeshPhysicalMaterial({ map: t, roughness: 0.55, sheen: 0.1, vertexColors: true, side: T.DoubleSide })
})
/** A petal or leaf growing from the origin along +z, curling up. */
const petal = (l, w, { cup = 0.3, curl = 0.4, tip = 0.5, nu = 6, nv = 9, ruffle = 0, seed = 1, heart = 0, round = false } = {}) =>
  skin((u, v0) => {
    // Rows crowd toward the lip so a round petal ends round
    const v = round ? sin((v0 * PI) / 2) : v0
    const s = (u - 0.5) * 2,
      half = round ? w * 0.5 * (0.22 + 0.78 * v ** 0.75) * sqrt(max(0, 1 - v ** 7)) + 1e-5 : w * 0.5 * sin(PI * min(1, v ** tip * 0.97 + 0.03)) ** 0.8
    const a = v * curl
    const z = curl ? (sin(a) / curl) * l : v * l
    const y = curl ? ((1 - cos(a)) / curl) * l : 0
    return [s * half, y + s * s * half * cup * (round ? 1 - 1.25 * step(0.55, 1, v) : 1) + ruffle * w * noise(s * 2.4, v * 4, seed) * v, z - heart * l * exp(-s * s * 9) * step(0.8, 1, v)]
  }, nu, nv)
function seedling(k, at, tall, yaw, r, bean) {
  const [x, y, z] = at,
    lean = (r() - 0.5) * 0.012
  const top = [x + lean, y + tall, z + (r() - 0.5) * 0.01]
  k.put(leafy(), swept([[x, y - 0.006, z], [x + 0.002, y + tall * 0.4, z], [x + lean * 0.5, y + tall * 0.8, z], top], (t) => 0.0017 - t * 0.0006, { along: 10, around: 7 }), { hue: 0x9ab86a })
  const n = bean ? 2 : 4
  for (let i = 0; i < n; i++) {
    const a = yaw + (i / n) * TAU + (r() - 0.5) * 0.4,
      l = (bean ? 0.034 : 0.024) * (0.8 + r() * 0.4)
    k.put(leafy(), petal(l, l * (bean ? 0.78 : 0.5), { cup: 0.35, curl: -0.9 - r() * 0.5, tip: 0.72, ruffle: 0.12, seed: i + tall * 99 }), { at: [top[0], top[1] - (i > 1 ? tall * 0.3 : 0), top[2]], turn: [-0.45, a, 0], order: 'YXZ', hue: blend(0x4f7f2e, 0x7aa84a, r()) })
  }
  if (bean) for (const s of [-1, 1]) k.put(leafy(), bend(ball(0.0052, 12, 8), (p) => ((p.y *= 0.42), (p.x *= 1.35))), { at: [x + lean * 0.4 + s * 0.006, y + tall * 0.42, z], turn: [0, yaw, s * 0.5], hue: 0xc2c88a })
  k.put(leafy(), petal(0.012, 0.007, { curl: 0.7, tip: 0.8 }), { at: top, turn: [-1.1, yaw + 0.8, 0], order: 'YXZ', hue: 0xa8c86a })
}
/** Old terracotta: fired unevenly, watered from below for years. Lime dries in crisp tide lines and crusts; inside, the earth has left its mark. */
function limed(c, w, h) {
  const r = seeded(17), noon = (v) => (1 - v) * h // v as in the pot: 0 foot, .5 rim, 1 inside bottom
  c.fillStyle = '#b4623f'
  c.fillRect(0, 0, w, h)
  const dab = (x, y, a, b, ink) => { for (const o of [-w, 0, w]) if (x + o > -a && x + o < w + a) (c.fillStyle = ink), c.beginPath(), c.ellipse(x + o, y, a, b, 0, 0, TAU), c.fill() }
  for (let i = 0; i < 420; i++) dab(r() * w, r() * h, 30 + r() * 120, 10 + r() * 40, r() > 0.5 ? 'rgba(206,128,86,.07)' : 'rgba(122,54,32,.07)')
  // Turning marks left by the potter's fingers
  for (let y = 0; y < h; y += 9 + r() * 9) (c.fillStyle = r() > 0.5 ? 'rgba(90,36,20,.12)' : 'rgba(232,166,120,.10)'), c.fillRect(0, y, w, 1.5 + r() * 2)
  for (let i = 0; i < 9000; i++) (c.fillStyle = ['rgba(70,28,16,.35)', 'rgba(236,182,138,.35)', 'rgba(140,66,40,.4)'][i % 3]), c.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2)
  // A tide line closes on itself round the pot, so it is built from whole waves.
  const tide = (v, swing, seed) => { const q = seeded(seed), n = [2, 3, 5, 8, 13, 23].map((k) => [k, q() * TAU, swing / sqrt(k)]); return (x) => noon(v) + n.reduce((s, [k, a, b]) => s + sin((x / w) * TAU * k + a) * b, 0) }
  const bloom = (line, deep, ink, dots) => {
    for (let x = 0; x < w; x += 2) {
      const y = line(x), g = c.createLinearGradient(0, y, 0, y + deep)
      g.addColorStop(0, `rgba(${ink},.42)`), g.addColorStop(0.4, `rgba(${ink},.2)`), g.addColorStop(1, `rgba(${ink},0)`)
      c.fillStyle = g
      c.fillRect(x, y, 2, deep)
      c.fillStyle = `rgba(${ink},${0.1 + 0.42 * r()})`
      c.fillRect(x, y - r() * 2, 2, 1 + r() * 3)
    }
    for (let i = 0; i < dots; i++) { const x = r() * w, s = r() ** 3 * 5 + 0.8; dab(x, line(x) + r() ** 2.4 * deep, s * (1 + r()), s, `rgba(${ink},${0.35 + r() * 0.5})`) }
  }
  bloom(tide(0.33, 6, 3), 70, '236,226,206', 2600)
  bloom(tide(0.2, 8, 8), 95, '240,232,214', 5200)
  bloom(tide(0.075, 5, 5), 60, '228,220,200', 2400)
  // Runs where watering spilled over the rim
  for (let i = 0; i < 9; i++) { const x = r() * w, l = (0.06 + r() * 0.16) * h; for (let y = 0; y < l; y += 2) dab(x + sin(y * 0.05 + i) * 3, noon(0.485) + y, 2.4 - (1.6 * y) / l + r(), 1.6, `rgba(238,228,208,${0.3 + r() * 0.3})`) }
  // Moss at the foot
  for (let i = 0; i < 1500; i++) { const x = r() * w; sin((x / w) * TAU * 3 + 1) > -0.2 && dab(x, noon(r() ** 2 * 0.045), 1.5 + r() * 4, 1 + r() * 2.5, `rgba(${64 + r() * 30},${82 + r() * 34},46,.5)`) }
  // The rim, rubbed pale by hands
  c.fillStyle = 'rgba(236,176,134,.28)'
  c.fillRect(0, noon(0.505), w, h * 0.012)
  // Inside: damp and dark below the line where last year's earth stood, crusted along it
  const soil = tide(0.62, 7, 12)
  for (let x = 0; x < w; x += 2) (c.fillStyle = 'rgba(44,26,16,.62)'), c.fillRect(x, 0, 2, soil(x))
  for (let i = 0; i < 5200; i++) { const x = r() * w; dab(x, soil(x) - r() ** 2 * h * 0.3, 1 + r() * 4, 1 + r() * 3, `rgba(30,18,11,${0.3 + r() * 0.5})`) }
  for (let x = 0; x < w; x += 2) (c.fillStyle = `rgba(226,212,186,${0.3 + r() * 0.5})`), c.fillRect(x, soil(x) - 2, 2, 3 + r() * 6)
}
function trowelThing({ id }) {
  if (id === 'pot') {
    // Empty terracotta pot: lime bloom, the line the earth once stood at, last year's dry earth at the bottom, and a packet waiting in it
    const k = kit(0.3),
      H = 0.118,
      R = 0.069
    const clay = once('mat:clay', () => new T.MeshStandardMaterial({ map: drawn('clay pot', 2048, 1024, limed), roughness: 0.93, bumpMap: relief('clay', 256, (c, w, h) => (speckle(8000, 6, 90, 170, 2)(c, w, h), Array.from({ length: 40 }, (_, i) => rule(c, 0, i * 6.4, w, i * 6.4, i % 3 ? 'rgba(150,150,150,.3)' : 'rgba(90,90,90,.35)', 1.6))), 3, 2), bumpScale: 1, vertexColors: true }))
    const g = turned(densify([[0.011, 0.0], [0.044, 0], [0.0465, 0.002], [0.0605, 0.086], [0.0608, 0.0885], [0.0672, 0.0895], [0.069, 0.0915], [R + 0.0015, H - 0.004], [R + 0.0006, H - 0.0008], [R - 0.0022, H], [R - 0.0058, H - 0.0012], [R - 0.0068, H - 0.004], [0.0628, 0.0905], [0.0575, 0.086], [0.0435, 0.009], [0.04, 0.0075], [0.011, 0.0075], [0.011, 0]]), 96)
    // The drawing runs up the outside, over the rim and down the inside: v is height, not length of profile.
    const p = g.attributes.position, uv = g.attributes.uv
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), d = hypot(p.getX(i), p.getZ(i)), inside = y > 0.09 ? d < R - 0.0022 : y > 0.007 && d < mix(0.0425, 0.0585, y / 0.09)
      uv.setY(i, inside ? 1 - (y / H) * 0.5 : (y / H) * 0.5)
    }
    k.put(clay, g)
    k.put(soil(), bend(new T.CircleGeometry(0.0475, 40).rotateX(-PI / 2), () => {}, false), { at: [0, 0.029, 0], hue: 0x3e2c1e })
    clods(k, 46, 5, (r, s) => { const a = r() * TAU, d = sqrt(r()) * 0.043; return [cos(a) * d, 0.029 + s * 0.3, sin(a) * d] }, 0.007)
    k.put(leafy(), swept([[0.012, 0.029, -0.01], [0.016, 0.06, -0.016], [0.026, 0.083, -0.012], [0.041, 0.094, -0.018]], (t) => 0.0014 - 0.0008 * t, { along: 14, around: 6 }), { hue: 0x9a7a4a })
    for (const [y, a] of [[0.062, 1], [0.082, 3.4]]) k.put(leafy(), petal(0.024, 0.011, { curl: 2.2, cup: 0.8, tip: 0.8, ruffle: 0.3, seed: a }), { at: [0.018 + (y - 0.06) * 0.4, y, -0.015], turn: [0.3, a, 0], order: 'YXZ', hue: 0xa07a44 })
    const packet = page('sweetpeas', 512, 720, (c, W, H) => {
      stock(c, W, H, '#efe4c8', 4, 1)
      c.fillStyle = '#c8d8cc'
      c.fillRect(W * 0.08, H * 0.2, W * 0.84, H * 0.52)
      for (let i = 0; i < 5; i++) sprig(c, W * (0.22 + i * 0.14), H * (0.47 + (i % 2) * 0.05), 150, '#5d7f4a', ['#c66a86', '#8a6ab0', '#f0dfe4'][i % 3], (i - 2) * 0.14)
      print(c, 'SWEET PEA', W / 2, H * 0.135, 60, { font: SERIF, bold: 'bold', align: 'center', ink: '#4a2a50' })
      
      print(c, 'climbing  ·  scented', W / 2, H * 0.81, 34, { font: SERIF, bold: 'italic', align: 'center', ink: '#4a2a50' })
    }, T.DoubleSide)
    k.put(packet, bend(new T.PlaneGeometry(0.066, 0.093, 10, 12), (p) => (p.z += 0.004 * cos((p.x / 0.066) * PI) * sin((p.y / 0.093 + 0.5) * PI)), false), { at: [-0.012, 0.088, -0.0225], turn: [-0.32, 0.12, 0.1] })
    return k.done()
  }
  if (id === 'bean') {
    // A short length of the row, planted crooked, each with its stick
    const k = kit(0),
      r = seeded(11)
    const L = 0.34,
      D = 0.15
    const ridge = (x, z) => 0.032 * exp(-((z / 0.042) ** 2)) * (1 - min(1, (abs(x / L) * 2) ** 5)) + 0.004 * fbm(x * 60, z * 60, 2) + 0.003
    // Heaped earth with a ragged edge, not a mat
    const bed = skin((u, v) => {
      const a = u * TAU,
        edge = 1 + 0.09 * noise(cos(a) * 3, sin(a) * 3, 5) + 0.04 * noise(cos(a) * 11, sin(a) * 11, 2)
      const q = 1 / (abs(cos(a)) ** 3.2 + abs(sin(a)) ** 3.2) ** (1 / 3.2)
      const x = cos(a) * q * v * edge * L * 0.5,
        z = -sin(a) * q * v * edge * D * 0.5
      return [x, max(0, ridge(x, z) * (1 - v ** 7)) + 0.0002, z]
    }, 110, 26)
  k.put(soil(), tone(bed, (x, y, z) => blend(0x2e1d12, 0x5e4029, 0.5 + 0.5 * fbm(x * 70, z * 70, 4) + (y - 0.02) * 12)))
    clods(k, 70, 8, (r, s) => { const x = (r() - 0.5) * L * 0.92, z = (r() + r() - 1) * D * 0.42; return [x, ridge(x, z) + s * 0.2, z] }, 0.007)
    for (let i = 0; i < 7; i++) seedling(k, [-0.142 + i * 0.047 + (r() - 0.5) * 0.012, 0.027, (r() - 0.5) * 0.034], 0.03 + r() * 0.045, r() * 6, r, true)
    k.put(varnish('stick', 0xe6cf9e, 0.4), box(0.017, 0.1, 0.0016, 0.0007), { at: [0.158, 0.056, 0.012], turn: [-0.08, -0.25, 0.09] })
    k.put(page('sticklabel', 128, 440, (c, W, H) => {
      c.fillStyle = '#e6cf9e'
      c.fillRect(0, 0, W, H)
      c.save()
      c.translate(W * 0.68, H * 0.93), c.rotate(-PI / 2)
      hand(c, 'BEANS', 0, 0, 62, { ink: '#7a2f8a', weight: 0.17, slant: 0, wobble: 2.4, soft: 0.8 })
      c.restore()
    }), new T.PlaneGeometry(0.0155, 0.056).translate(0, 0.0195, 0.00095), { at: [0.158, 0.056, 0.012], turn: [-0.08, -0.25, 0.09] })
    return k.done()
  }
  // Esther's trowel, laid down with the earth still on it, beside the last seedling
  const k = kit(0.35)
  const L = 0.152
  const plan = (v) => 0.0375 * (v < 0.55 ? 0.8 + 0.2 * step(0, 0.35, v) : (1 - ((v - 0.55) / 0.45) ** 2.1)) + 0.0004
  const blade = (o) => skin((u, v) => {
    const s = (o ? u : 1 - u) * 2 - 1,
      h = plan(v),
      dish = 0.0125 * (1 - v * 0.35)
    return [0.05 + v * L, 0.0025 + s * s * dish * min(1, h / 0.03) ** 1.5 + o * 0.0013 + (1 - v) ** 3 * 0.004, -s * h]
  }, 26, 40)
  const worn = once('mat:trowelsteel', () => new T.MeshStandardMaterial({ metalness: 0.92, roughness: 0.42, bumpMap: relief('scratch', 256, scratches, 3), bumpScale: 0.5, vertexColors: true, side: T.DoubleSide }))
  const stain = (x, y, z) => {
    const c = rgb(0xb4b6b6)
    c.lerp(rgb(0x6a4026), 0.7 * step(0.1, 0.6, noise(x * 50, z * 60, 3) + 0.35 * step(0.13, 0.2, x)))
    return c
  }
  k.put(worn, tone(blade(1), stain)), k.put(worn, tone(blade(0), stain))
  // Earth drying in the dish of the blade
  const cake = skin((u, v) => {
    const t = 0.42 + v * 0.5,
      s = (u - 0.5) * 2,
      h = plan(t) * 0.82
    const base = 0.0025 + s * s * 0.67 * 0.0125 * (1 - t * 0.35) * min(1, h / 0.03) ** 1.5 + 0.0012
    return [0.05 + t * L, base + max(-0.0006, 0.0052 * (1 - s * s) * sin(v * PI) ** 0.6 + 0.0035 * fbm(u * 6, v * 9, 3)), -s * h]
  }, 34, 34)
  k.put(soil(), tone(cake, (x, y, z) => blend(0x2e1d12, 0x5a3e28, 0.5 + 0.5 * fbm(x * 90, z * 90))))
  // Forged neck, ferrule, turned handle with a hanging hole
  k.put(worn, swept([[0.062, 0.0065, 0], [0.045, 0.0105, 0], [0.028, 0.0215, 0], [0.008, 0.0225, 0], [-0.012, 0.0205, 0]], (t) => 0.0046 + 0.0035 * exp(-((t / 0.14) ** 2)), { along: 30, around: 12, flat: 1.1 }), { hue: 0xa2a2a0 })
  const h = turned([[0, 0], [0.0098, 0.0003], [0.0112, 0.0012], [0.0114, 0.02], [0.0108, 0.0212], [0.0128, 0.0235], [0.0142, 0.034], [0.0136, 0.05], [0.0128, 0.066], [0.0138, 0.084], [0.0158, 0.102], [0.0157, 0.113], [0.0128, 0.121], [0.007, 0.1245], [0, 0.125]].slice(4), 32, 3)
  k.put(varnish('trowelhandle', 0xb98452, 0.8), h, { at: [0.004, 0.0208, 0], turn: [0, 0, PI / 2 + 0.05], hue: 0xe0b890 })
  k.put(brass(), turned([[0.0098, 0], [0.0112, 0.001], [0.0116, 0.003], [0.0112, 0.0045], [0.0116, 0.016], [0.0118, 0.0205], [0.0108, 0.0225]], 32), { at: [0.004, 0.0208, 0], turn: [0, 0, PI / 2 + 0.05] })
  k.put(matte(), swept([[-0.106, 0.0153, 0], [-0.123, 0.0158, 0.006], [-0.145, 0.002, 0.018], [-0.137, 0.0018, 0.036], [-0.12, 0.0018, 0.022], [-0.112, 0.012, 0.004]], 0.0011, { along: 40, around: 6 }), { hue: 0x8a5a34 })
  clods(k, 40, 4, (r, s) => [0.09 + r() * 0.13, s * 0.4, 0.035 + (r() - 0.3) * 0.05], 0.0065)
  const r = seeded(6)
  const root = bend(ball(0.017, 26, 18), (p) => ((p.y *= 0.9), p.multiplyScalar(1 + 0.18 * fbm(p.x * 160, p.y * 160, p.z * 160))))
  k.put(soil(), root, { at: [0.045, 0.0148, 0.076], hue: 0x4a3322 })
  seedling(k, [0.045, 0.029, 0.076], 0.042, 0.5, r, false)
  return k.done()
}
/** The block a gavel rests on. It stays on the bench when the gavel is taken up. */
export function gavelBlock() {
  const k = kit(0.3)
  const wal = varnish('walnut', 0x7a4e30, 0.9)
  // Sound block, felted beneath
  const X = 0.045
  k.put(matte(), rod(0.047, 0.002, 48), { at: [X, 0.001, -0.02], hue: 0x24402e })
  k.put(wal, turned([[0, 0.002], [0.0485, 0.002], [0.0505, 0.0035], [0.051, 0.0065], [0.0485, 0.009], [0.0465, 0.0105], [0.0478, 0.0125], [0.0475, 0.0165], [0.0445, 0.0195], [0.0405, 0.0203], [0.0385, 0.0192], [0, 0.0192]], 72), { at: [X, 0, -0.02], hue: 0xc8a284 })
  // Dents where it has been struck
  for (const [x, z, s] of [[0.006, 0.004, 1], [-0.011, -0.006, 0.8], [0.003, -0.014, 0.6]]) k.put(wal, new T.RingGeometry(0.0095 * s, 0.0106 * s, 28).rotateX(-PI / 2), { at: [X + x, 0.01932, -0.02 + z], hue: 0x6a5040 })
  return k.done()
}
function gavelThing() {
  const k = kit(0.3),
    X = 0.045
  const wal = varnish('walnut', 0x7a4e30, 0.9)
  // Head lies across the block, handle down to the table
  const g = new T.Group()
  g.position.set(X, 0.0192 + 0.0268, -0.02)
  g.rotation.set(0, 0.42, 0)
  k.inner.add(g)
  const head = [[0, -0.046], [0.0215, -0.046], [0.0248, -0.0448], [0.0262, -0.042], [0.0258, -0.038], [0.0232, -0.0355], [0.0228, -0.034], [0.0252, -0.0325], [0.0256, -0.031], [0.0236, -0.0292], [0.0222, -0.026], [0.0236, -0.016], [0.0243, -0.0125], [0.0243, 0.0125], [0.0236, 0.016], [0.0222, 0.026], [0.0236, 0.0292], [0.0256, 0.031], [0.0252, 0.0325], [0.0228, 0.034], [0.0232, 0.0355], [0.0258, 0.038], [0.0262, 0.042], [0.0248, 0.0448], [0.0215, 0.046], [0, 0.046]]
  // Worn a little: pale on the two faces that strike and along the raised rings, darker in the grooves, a few small knocks.
  const knock = [[0.021, 0.012, -0.043], [-0.017, 0.018, -0.031], [0.008, 0.024, 0.036], [0.02, 0.014, 0.041], [-0.006, 0.0245, 0.02]]
  const rubbed = (x, y, z) => {
    const r = Math.hypot(x, y), n = noise(x * 160, z * 130 + y * 90, 2)
    let t = 0.75 * step(0.0445, 0.0462, abs(z)) * step(-0.5, 0.5, n) + 0.5 * step(0.0247, 0.026, r) * step(-0.35, 0.5, n)
    for (const [a, b, c] of knock) t = Math.max(t, 0.9 * (1 - step(0.0012, 0.0034, Math.hypot(x - a, y - b, (z - c) * 0.6))))
    // Bare wood is greyer than the varnish over it.
    const c = rgb(r < 0.0232 && abs(z) < 0.044 ? 0x9a7860 : 0xc8a284)
    return new T.Color(mix(c.r, 1.5, t), mix(c.g, 2.1, t), mix(c.b, 2.5, t))
  }
  const disc = [0, 0.004, 0.008, 0.012, 0.0155, 0.0185]
  const round = (g) => { g.deleteAttribute('color'); return g }
  k.put(wal, tone(round(turned([...disc.map((r) => [r, -0.046]), ...head.slice(1, -1), ...disc.map((r) => [r, 0.046]).reverse()], 110).rotateX(PI / 2)), rubbed), { into: g })
  k.put(brass(), turned([[0.0242, -0.0118], [0.0249, -0.0112], [0.0251, 0], [0.0249, 0.0112], [0.0242, 0.0118]], 64).rotateX(PI / 2), { into: g })
  // Handle: turned grip, falling away to rest its end on the table
  const down = -Math.asin((0.046 - 0.0105) / 0.262)
  const handle = turned([[0, 0], [0.0072, 0], [0.0072, 0.022], [0.0098, 0.0245], [0.0105, 0.028], [0.0082, 0.032], [0.0068, 0.045], [0.0074, 0.09], [0.0092, 0.14], [0.0102, 0.18], [0.0094, 0.215], [0.0078, 0.231], [0.0098, 0.236], [0.0118, 0.244], [0.0112, 0.254], [0.007, 0.2605], [0, 0.262]], 32, 3)
  // The grip is paler and drier where hands have closed on it.
  k.put(wal, tone(round(handle), (x, y, z) => blend(0xc8a284, 0xf6d6b4, 0.75 * step(0.12, 0.165, y) * (1 - step(0.2, 0.228, y)) * (0.7 + 0.3 * noise(x * 200, y * 60 + z * 90, 2))).multiplyScalar(1 + 0.9 * step(0.12, 0.165, y) * (1 - step(0.2, 0.228, y)))), { into: g, turn: [0, 0, -PI / 2 + down] })
  k.put(brass(), turned([[0.0092, 0.0225], [0.0112, 0.0228], [0.0116, 0.0245], [0.0112, 0.0262], [0.0092, 0.0268]], 28), { into: g, turn: [0, 0, -PI / 2 + down] })
  return k.done()
}

// ---------- reading ----------
/** A bound book lying flat, spine to -x, cover drawing uppermost. */
function bound(k, { w = 0.13, h = 0.198, t = 0.024, cover, spine, back, page: tint = 0xeadfc6, soft = false, board = 0.0026, y = 0 }) {
  const T0 = board,
    inner = t - board * 2
  // Page block: slightly concave fore-edge, striped by its leaves
  const leaves = once('mat:leaves', () => new T.MeshStandardMaterial({ map: drawn('leaves', 512, 256, (c, W, H) => {
    c.fillStyle = '#efe6d0'
    c.fillRect(0, 0, W, H)
    const r = seeded(5)
    for (let i = 0; i < H; i += 1.6) rule(c, 0, i + r(), W, i + r() * 2, `rgba(${r() > 0.5 ? '110,84,46' : '255,250,236'},${0.1 + r() * 0.35})`, 0.6 + r() * 0.8)
    for (let i = 0; i < 5; i++) {
      const x = r() * W,
        g = c.createRadialGradient(x, H / 2, 0, x, H / 2, 70)
      g.addColorStop(0, 'rgba(120,86,40,.22)'), g.addColorStop(1, 'rgba(120,86,40,0)')
      c.fillStyle = g
      c.fillRect(0, 0, W, H)
    }
  }), roughness: 0.95, bumpMap: relief('leaves', 256, (c, W, H) => {
    c.fillStyle = '#808080'
    c.fillRect(0, 0, W, H)
    const r = seeded(8)
    for (let i = 0; i < H; i += 2) rule(c, 0, i, W, undefined, `rgba(${r() > 0.5 ? 220 : 40},${r() > 0.5 ? 220 : 40},120,.6)`, 1)
  }), bumpScale: 0.8, vertexColors: true }))
  const inset = soft ? 0.0006 : 0.0038
  const block = box(w - inset - 0.002, inner, h - inset * 2, 0.0006, 1)
  const bg = bend(new T.BoxGeometry(w - inset - 0.002, inner, h - inset * 2, 6, 8, 6), (p) => {
    if (p.x > 0) p.x -= 0.0022 * (1 - (p.y / (inner / 2)) ** 2) * step(0.3, 1, p.x / (w / 2))
  }, false)
  bg.computeVertexNormals()
  k.put(leaves, crease(bg, 0.5), { at: [0.0008 - inset * 0.3, y + t / 2, 0], hue: tint })
  const bs = () => slab(roundRect(w, h, soft ? 0.0008 : 0.002), board, soft ? 0.0001 : 0.0007, soft ? 1 : 3)
  // Boards, front uppermost
  k.put(cover, facing(bs().rotateX(-PI / 2), w, h, { flat: true }), { at: [0, y + t - T0, 0] })
  k.put(back ?? cover, facing(bs().rotateX(-PI / 2), w, h, { flat: true }), { at: [0, y, 0], ...(back ? {} : {}) })
  // Spine: rounded, with the hinge groove pressed in on each board
  const sp = skin((u, v) => {
    const a = v * PI,
      bulge = soft ? 0.0006 : 0.0052
    return [-w / 2 + 0.0012 - sin(a) ** 0.75 * bulge, y + t / 2 - cos(a) * (t / 2 - 0.0001), (u - 0.5) * h]
  }, 14, 18)
  k.put(spine, sp)
  k.put(spine, skin((u, v) => [-w / 2 + 0.0016 + sin((1 - v) * PI) ** 0.75 * -(soft ? 0.0002 : 0.0034), y + t / 2 + cos((1 - v) * PI) * (t / 2 - 0.0012), (0.5 - u) * h], 14, 18), { hue: 0xb0a088 })
  if (!soft) {
    for (const s of [-1, 1]) k.put(matte(), swept([[-w / 2 + 0.003, y + t * 0.16, s * (h / 2 - 0.0036)], [-w / 2 - 0.0014, y + t / 2, s * (h / 2 - 0.0036)], [-w / 2 + 0.003, y + t * 0.84, s * (h / 2 - 0.0036)]], 0.0013, { along: 14, around: 8 }), { hue: s > 0 ? 0xb8403a : 0xb8403a })
  }
}
const bookcloth = (key, base, W, H, draw, more = {}) => once('mat:' + key, () => new T.MeshPhysicalMaterial({ map: drawn(key, W, H, (c) => {
  c.fillStyle = base
  c.fillRect(0, 0, W, H)
  const r = seeded(seedOf(key))
  if (!more.gloss) {
    for (let i = 0; i < H; i += 3) rule(c, 0, i, W, undefined, 'rgba(0,0,0,.07)', 1)
    for (let i = 0; i < W; i += 3) rule(c, i, 0, i, H, 'rgba(255,255,255,.045)', 1)
  }
  draw(c, W, H)
  // Rubbed corners and edges
  for (let i = 0; i < (more.clean ? 0 : 420); i++) {
    const e = r() * 4,
      d = r() * r() * r() * 26
    const x = e < 1 ? d : e < 2 ? W - d : r() < 0.6 ? (r() < 0.5 ? r() * 50 : W - r() * 50) : r() * W,
      y = e < 2 ? (r() < 0.6 ? (r() < 0.5 ? r() * 50 : H - r() * 50) : r() * H) : e < 3 ? d : H - d
    c.fillStyle = `rgba(232,220,196,${0.08 + r() * 0.26})`

    c.beginPath(), c.ellipse(x, y, 0.6 + r() * 2, 0.6 + r() * 1.6, r() * 3, 0, TAU), c.fill()

  }
}), specularIntensity: more.gloss ? 0.5 : 0.1, roughness: more.gloss ? 0.36 : 0.86, clearcoat: more.gloss ? 0.5 : 0, clearcoatRoughness: 0.12, bumpMap: more.gloss ? null : relief('buckram', 256, (c, w, h) => {
  c.fillStyle = '#808080'
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < h; i += 4) rule(c, 0, i, w, undefined, '#a8a8a8', 1.6), rule(c, i, 0, i, h, '#606060', 1.2)
}, 4, 6), bumpScale: 0.5, vertexColors: true }))
function flag(k, x, y, z, hue, len = 0.011) {
  k.put(once('mat:flag', () => new T.MeshStandardMaterial({ roughness: 0.6, side: T.DoubleSide, vertexColors: true })), skin((u, v) => [x + v * len, y + 0.0014 * v * v, z + (u - 0.5) * 0.009], 2, 6), { hue })
}
function bookThing({ id, label = '', text = '' }) {
  if (id === 'magazine') {
    const k = kit(0.22),
      w = 0.205,
      h = 0.268,
      N = 9
    const front = once('mat:mag', () => new T.MeshPhysicalMaterial({ map: drawn('mag', 784, 1024, (c, W, H) => {
      const g = c.createLinearGradient(0, 0, 0, H)
      g.addColorStop(0, '#e7b9a4'), g.addColorStop(0.62, '#f0d6bc'), g.addColorStop(0.63, '#b98a66'), g.addColorStop(1, '#a87850')
      c.fillStyle = g
      c.fillRect(0, 0, W, H)
      // A bright room: window, lamp, armchair, flowers
      const sun = c.createLinearGradient(W * 0.1, H * 0.25, W * 0.4, H * 0.6)
      sun.addColorStop(0, '#fff8e2'), sun.addColorStop(1, '#bcd8dc')
      c.fillStyle = '#fbf5ea'
      c.fillRect(W * 0.09, H * 0.24, W * 0.36, H * 0.33)
      c.fillStyle = sun
      for (const x of [0.11, 0.28]) for (const y of [0.255, 0.41]) c.fillRect(W * x, H * y, W * 0.15, H * 0.145)
      c.fillStyle = 'rgba(255,246,214,.3)'
      c.beginPath(), c.moveTo(W * 0.2, H * 0.63), c.lineTo(W * 0.5, H * 0.63), c.lineTo(W * 0.68, H * 0.86), c.lineTo(W * 0.24, H * 0.86), c.fill()
      c.fillStyle = '#2f6d72'
      c.beginPath(), c.roundRect(W * 0.48, H * 0.42, W * 0.36, H * 0.27, 40), c.fill()
      c.fillStyle = '#3c8388'
      c.beginPath(), c.roundRect(W * 0.52, H * 0.57, W * 0.28, H * 0.09, 20), c.fill()
      c.fillStyle = '#28595e'
      for (const x of [0.44, 0.79]) c.beginPath(), c.roundRect(W * x, H * 0.53, W * 0.09, H * 0.18, 26), c.fill()
      c.fillStyle = '#e9b84a'
      c.beginPath(), c.roundRect(W * 0.58, H * 0.47, W * 0.15, H * 0.105, 14), c.fill()
      for (const x of [0.48, 0.8]) c.fillStyle = '#5a3a22', c.fillRect(W * x, H * 0.71, 10, 34)
      rule(c, W * 0.91, H * 0.36, W * 0.91, H * 0.74, '#5a4434', 7)
      c.fillStyle = '#fff0cc'
      c.beginPath(), c.moveTo(W * 0.85, H * 0.4), c.lineTo(W * 0.97, H * 0.4), c.lineTo(W * 0.945, H * 0.31), c.lineTo(W * 0.875, H * 0.31), c.fill()
      for (let i = 0; i < 4; i++) sprig(c, W * (0.2 + i * 0.035), H * 0.68, 92, '#5d7f4a', i % 2 ? '#d8604e' : '#fff2e2', (i - 1.5) * 0.3)
      c.fillStyle = '#f7f2ea'
      c.beginPath(), c.roundRect(W * 0.19, H * 0.735, W * 0.13, H * 0.075, 12), c.fill()
      print(c, 'BRIGHT', W / 2, H * 0.165, 178, { font: SERIF, bold: 'bold', align: 'center', ink: '#9c2a26', space: 8 })
      print(c, 'HOME  ·  TABLE  ·  COMPANY', W / 2, H * 0.2, 21, { align: 'center', ink: '#7a2420', space: 5 })
      c.fillStyle = 'rgba(60,34,22,.82)'
      c.fillRect(0, H * 0.84, W, H * 0.125)
      print(c, 'Twelve Ways to', W * 0.05, H * 0.888, 44, { font: SERIF, bold: 'italic', ink: '#ffe9bd' })
      print(c, 'Brighten Any Room', W * 0.05, H * 0.938, 54, { font: SERIF, bold: 'bold', ink: '#fffaf0' })
      print(c, 'SPRING', W * 0.95, H * 0.888, 22, { bold: 'bold', align: 'right', ink: '#ffe9bd', space: 3 })
      // Creases of a well-read cover
      for (const [x, y, X, Y] of [[0.93, 0, 1, 0.07], [0.02, 0.2, 0.09, 0.98]]) rule(c, W * x, H * y, W * X, H * Y, 'rgba(255,255,255,.35)', 2)
    }), roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.16, vertexColors: true }))
    const curlUp = (u, v, n) => 0.0009 + n * 0.00062 * (0.35 + 0.65 * step(0, 0.12, u)) + 0.012 * max(0, u - 0.55) ** 2 * (n / N) * 2.6 + 0.02 * max(0, u + v - 1.62) ** 2 * (n / N) * 4
    const leaf = (n) => skin((u, v) => [(u - 0.5) * w - (N - n) * 0.0002, curlUp(u, v, n), (0.5 - v) * -h], 26, 18)
    const up = (g) => {
      const i = g.index.array
      for (let j = 0; j < i.length; j += 3) [i[j], i[j + 1]] = [i[j + 1], i[j]]
      g.computeVertexNormals()
      const uv = g.attributes.uv
      for (let j = 0; j < uv.count; j++) uv.setY(j, 1 - uv.getY(j))
      return g
    }
    for (let n = 0; n < N; n++) k.put(matte(), up(leaf(n)), { hue: [0xe9e4da, 0xd4cfc6, 0xdcc9b8][n % 3] })
    k.put(front, up(leaf(N)))
    k.put(matte(), leaf(0), { hue: 0xc98a78, at: [0, -0.0004, 0] })
    k.put(matte(), skin((u, v) => { const a = v * PI; return [-w / 2 + 0.0008 - sin(a) * 0.0016, 0.0034 - cos(a) * 0.003, (u - 0.5) * h] }, 8, 8), { hue: 0xe0b09a })
    for (const z of [-0.07, 0.07]) k.put(steel(), rod(0.0004, 0.012, 6), { at: [-w / 2 - 0.0009, 0.0036, z], turn: [PI / 2, 0, 0] })
    return k.done()
  }
  if (/certificate/i.test(label)) {
    // A presentation folder open on the table: seal, ribbon, the name of the young man from court three
    const k = kit(0.16),
      w = 0.255,
      h = 0.185
    const skinM = bookcloth('certcover', '#23365a', 512, 512, () => {}, { clean: true })
    for (const [y, tilt] of [[0, 0]]) k.put(skinM, facing(slab(roundRect(w + 0.016, h + 0.016, 0.004), 0.0032, 0.001, 3).rotateX(-PI / 2), 0.3, 0.3, { flat: true }), { at: [0, y, 0], turn: [tilt, 0, 0] })
    // Upper leaf leans back like an easel
    const back = { at: [0, 0.0022, -h / 2 - 0.0085], turn: [-1.32 + PI / 2 - 0.12, 0, 0] }
    k.put(skinM, facing(slab(roundRect(w + 0.016, 0.14, 0.004), 0.0032, 0.001, 3).translate(0, 0.0715, -0.0016), 0.3, 0.3), back)
    k.put(cloth('moire', 'linen', { map: weave('moire', '#e6dcc6', (c, W) => {
      for (let i = 0; i < 60; i++) {
        c.strokeStyle = i % 2 ? 'rgba(255,255,255,.35)' : 'rgba(150,130,96,.16)'
        c.lineWidth = 7
        c.beginPath()
        for (let y = 0; y <= 20; y++) c.lineTo(i * 18 + noise(y * 0.4, i * 0.1) * 40, (y / 20) * W)
        c.stroke()
      }
    }), u: 3, normal: 0.3 }), facing(new T.PlaneGeometry(w + 0.002, 0.127).translate(0, 0.0715, 0.0018), w, w), back)
    k.put(page('certificate', 1024, 744, (c, W, H) => {
      stock(c, W, H, '#f6eedb', 4, 0.6)
      c.strokeStyle = '#a8823a'
      for (const [i, l] of [[26, 7], [40, 2], [58, 2]]) (c.lineWidth = l), c.strokeRect(i, i, W - i * 2, H - i * 2)
      for (const [x, y, a] of [[49, 49, 0], [W - 49, 49, 1], [W - 49, H - 49, 2], [49, H - 49, 3]]) {
        c.save()
        c.translate(x, y), c.rotate((a * PI) / 2)
        c.fillStyle = '#f6eedb'
        c.fillRect(-14, -14, 52, 52)
        c.lineWidth = 3
        for (const R of [14, 26, 38]) c.beginPath(), c.arc(-10, -10, R + 10, 0, PI / 2), c.stroke()
        c.restore()
      }
      print(c, 'CERTIFICATE', W / 2, H * 0.21, 76, { font: SERIF, bold: 'bold', align: 'center', ink: '#23365a', space: 14 })
      print(c, 'of secondary education', W / 2, H * 0.275, 30, { font: SERIF, bold: 'italic', align: 'center', ink: '#4a4a58' })
      print(c, 'awarded to', W / 2, H * 0.375, 25, { font: SERIF, align: 'center', ink: '#4a4a58' })
      hand(c, 'Samir Haddad', W / 2, H * 0.51, 68, { align: 'centre', ink: '#1c1c28', weight: 0.065, slant: 0.32, wobble: 0.5 })
      rule(c, W * 0.24, H * 0.54, W * 0.76, undefined, '#a8823a', 2)
      print(c, 'with merit, aged twenty-three', W / 2, H * 0.605, 28, { font: SERIF, bold: 'italic', align: 'center', ink: '#4a4a58' })
      for (const [x, n, t] of [[0.23, 'L. Marsh', 'Head of evening classes'], [0.77, 'A. Osei', 'Examiner']]) {
        hand(c, n, W * x, H * 0.785, 32, { align: 'centre', ink: inks.blue, weight: 0.08, slant: 0.34 })
        rule(c, W * (x - 0.12), H * 0.805, W * (x + 0.12), undefined, '#8a8478', 1.6)
        print(c, t, W * x, H * 0.84, 18, { font: SERIF, align: 'center', ink: '#5a5650' })
      }
    }), bend(new T.PlaneGeometry(w - 0.006, h - 0.006, 20, 14).rotateX(-PI / 2), (p) => (p.y = 0.0042 + 0.0014 * (p.x / w * 2) ** 2 + 0.0006 * noise(p.x * 30, p.z * 30)), false))
    // Foil seal with ribbon tails
    const S = [0, 0.0044, 0.055]
    for (const s of [-1, 1]) k.put(matte(), skin((u, v) => [S[0] + s * v * 0.012 + (u - 0.5) * 0.0085, S[1] + 0.0007 * sin(v * 5) + 0.0003 * s, S[2] + v * 0.026 - (abs(u - 0.5) * 2 - 1) * -0.004 * step(0.8, 1, v)], 6, 10), { hue: s > 0 ? 0x9a2430 : 0xa82c38 })
    const star = new T.Shape()
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * TAU,
        R = i % 2 ? 0.0142 : 0.0158
      i ? star.lineTo(cos(a) * R, sin(a) * R) : star.moveTo(R, 0)
    }
    k.put(brass(), slab(star, 0.0011, 0.0003, 1).rotateX(-PI / 2), { at: S })
    k.put(brass(), new T.TorusGeometry(0.0108, 0.0005, 6, 40).rotateX(PI / 2), { at: [S[0], S[1] + 0.0011, S[2]] })
    k.put(brass(), ball(0.0052, 20, 10), { at: [S[0], S[1] + 0.0008, S[2]], size: [1, 0.22, 1] })
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.put(matte(), slab(outline([[0, 0], [-x * 0.022, 0], [0, z * 0.022]], false), 0.0005, 0.0001, 1).rotateX(-PI / 2), { at: [x * (w / 2 - 0.001), 0.0062, z * (h / 2 - 0.001)], hue: 0x23365a })
    return k.done()
  }
  if (id === 'songbook') {
    const k = kit(0.24)
    const art = (c, W, H) => {
      c.fillStyle = '#e8b64c'
      c.fillRect(0, 0, W, H)
      c.fillStyle = '#7fb3a6'
      c.beginPath(), c.arc(W / 2, H * 1.02, W * 0.78, 0, TAU), c.fill()
      c.fillStyle = '#fff3d6'
      c.beginPath(), c.arc(W * 0.8, H * 0.33, W * 0.1, 0, TAU), c.fill()
      print(c, 'Sing While', W / 2, H * 0.135, 88, { font: SERIF, bold: 'bold', align: 'center', ink: '#7a2f22' })
      print(c, 'You Wait', W / 2, H * 0.215, 88, { font: SERIF, bold: 'bold', align: 'center', ink: '#7a2f22' })
      print(c, 'rounds and counting songs', W / 2, H * 0.262, 29, { font: SERIF, bold: 'italic', align: 'center', ink: '#7a2f22' })
      // Three birds on a washing line, beaks open
      c.strokeStyle = '#5a3a28'
      c.lineWidth = 5
      c.beginPath(), c.moveTo(0, H * 0.58), c.quadraticCurveTo(W / 2, H * 0.66, W, H * 0.56), c.stroke()
      ;[['#c2452f', 0.22, 1], ['#3f6f94', 0.5, 1.25], ['#f4ead2', 0.77, 0.9]].forEach(([hue, x, s], i) => {
        c.save()
        c.translate(W * x, H * (0.572 + 0.03 * sin(x * PI)))
        c.scale(s, s)
        c.fillStyle = hue
        c.beginPath(), c.ellipse(0, -46, 48, 56, 0.1, 0, TAU), c.fill()
        c.beginPath(), c.moveTo(-34, -30), c.lineTo(-92, 14), c.lineTo(-20, -4), c.fill()
        c.fillStyle = 'rgba(0,0,0,.16)'
        c.beginPath(), c.ellipse(-12, -40, 24, 34, 0.5, 0, TAU), c.fill()
        c.fillStyle = '#e08a2c'
        c.beginPath(), c.moveTo(42, -72), c.lineTo(76, -92), c.lineTo(48, -60), c.fill()
        c.beginPath(), c.moveTo(42, -62), c.lineTo(72, -52), c.lineTo(44, -52), c.fill()
        c.fillStyle = '#221a16'
        c.beginPath(), c.arc(20, -72, 6, 0, TAU), c.fill()
        c.restore()
        c.fillStyle = '#7a2f22'
        const nx = W * (x + 0.13),
          ny = H * (0.45 - i * 0.02)
        c.beginPath(), c.ellipse(nx, ny, 12, 9, -0.4, 0, TAU), c.fill()
        rule(c, nx + 10, ny, nx + 10, ny - 50, '#7a2f22', 5)
        rule(c, nx + 10, ny - 50, nx + 30, ny - 36, '#7a2f22', 6)
      })
      for (let i = 0; i < 9; i++) sprig(c, W * (0.08 + i * 0.105), H * (0.86 + (i % 2) * 0.03), 92, '#3f6a4a', ['#f4ead2', '#c2452f', '#e8b64c'][i % 3], (i - 4) * 0.07)
      // A child has added a crayon sun
      hand(c, 'ROSA', W * 0.7, H * 0.965, 40, { ink: '#8a3aa0', weight: 0.18, wobble: 2.6, slant: 0 })
    }
    const cover = bookcloth('songs', '#e8b64c', 720, 1024, art, { gloss: true })
    const back = bookcloth('songsback', '#e8b64c', 256, 360, () => {}, { gloss: true })
    const spine = bookcloth('songspine', '#7a2f22', 512, 128, () => {})
    bound(k, { w: 0.168, h: 0.235, t: 0.013, cover, spine, back, board: 0.0018 })
    // Cloth tape mending the spine
    k.put(matte(), box(0.02, 0.0005, 0.234, 0.0002, 1), { at: [-0.0735, 0.0132, 0], hue: 0x6a251a })
    flag(k, 0.081, 0.0075, -0.05, 0xc2452f), flag(k, 0.081, 0.0068, 0.03, 0x3f6f94)
    return k.done()
  }
  // Ben's books. The first bristles with markers in three colours; the one he kept is plain and closed.
  const k = kit(0.28)
  const many = /three colours|underlined/i.test(text + label)
  const W = 680,
    H = 1024,
    base = many ? '#7d2f28' : '#2f4c30',
    gold = '#dcbc74'
  const cover = bookcloth('ben' + many, base, W, H, (c) => {
    c.strokeStyle = gold
    c.lineWidth = 4
    c.strokeRect(46, 46, W - 92, H - 92)
    c.lineWidth = 1.6
    c.strokeRect(58, 58, W - 116, H - 116)
    print(c, many ? 'THE WALKING' : 'WHERE YOUR', W / 2, H * 0.24, 66, { font: SERIF, bold: 'bold', align: 'center', ink: gold, space: 3 })
    print(c, many ? 'PATH' : 'FEET ARE', W / 2, H * 0.31, 66, { font: SERIF, bold: 'bold', align: 'center', ink: gold, space: 3 })
    c.strokeStyle = gold
    c.lineWidth = 5
    if (many) {
      c.beginPath(), c.moveTo(W * 0.3, H * 0.78)
      c.bezierCurveTo(W * 0.85, H * 0.7, W * 0.2, H * 0.62, W * 0.56, H * 0.55), c.bezierCurveTo(W * 0.72, H * 0.51, W * 0.5, H * 0.47, W * 0.54, H * 0.43)
      c.stroke()
      for (const [x, y] of [[0.24, 0.52], [0.33, 0.49], [0.74, 0.62]]) c.beginPath(), c.moveTo(W * x - 26, H * y + 60), c.lineTo(W * x, H * y), c.lineTo(W * x + 26, H * y + 60), c.stroke()
    } else for (const [x, y, a] of [[0.43, 0.68, -0.12], [0.57, 0.56, 0.12]]) {
      c.save()
      c.translate(W * x, H * y), c.rotate(a)
      c.fillStyle = gold
      c.beginPath(), c.ellipse(0, 12, 25, 34, 0, 0, TAU), c.ellipse(0, 62, 18, 20, 0, 0, TAU), c.fill()
      for (let i = 0; i < 5; i++) c.beginPath(), c.arc(-22 + i * 11, -34 + abs(i - (a < 0 ? 3.4 : 0.6)) * 5, 7 - abs(i - 2) * 0.6, 0, TAU), c.fill()
      c.restore()
    }
    if (!many) {
      // His father's copy lived in a shed: damp has drawn a tide line, and a tin stood on it.
      const r = seeded(63)
      c.strokeStyle = 'rgba(214,206,170,.28)', c.lineWidth = 6, c.beginPath(), c.moveTo(0, H * 0.86)
      for (let i = 1; i <= 24; i++) c.lineTo((W * i) / 24, H * (0.86 + 0.02 * sin(i * 0.9) + 0.012 * r()))
      c.stroke(), (c.fillStyle = 'rgba(12,24,20,.2)'), c.fillRect(0, H * 0.87, W, H * 0.13)
      c.strokeStyle = 'rgba(120,70,34,.4)', c.lineWidth = 7, c.beginPath(), c.arc(W * 0.24, H * 0.52, 74, 0.4, 5.6), c.stroke()
    }
    // Read for years: a cup stood on it, the cloth faded by a window, corners worn to the board by thumbs.
    const r = seeded(51)
    const sun = c.createLinearGradient(0, 0, W, H * 0.5)
    sun.addColorStop(0, 'rgba(232,186,150,.26)'), sun.addColorStop(0.6, 'rgba(232,186,150,0)'), (c.fillStyle = sun), c.fillRect(0, 0, W, H)
    for (const [at, thick, ink] of [[0, 9, 'rgba(48,20,10,.42)'], [0.4, 4, 'rgba(48,20,10,.5)']]) c.strokeStyle = ink, c.lineWidth = thick, c.beginPath(), c.ellipse(W * 0.7 + at * 6, H * 0.83, 104, 101, 0.2, 0.35 + at, 6.0 + at * 0.4), c.stroke()
    for (const [x, y, q] of [[0, 0, 84], [W, 0, 128], [0, H, 92], [W, H, 158]]) {
      const g = c.createRadialGradient(x, y, 0, x, y, q * 1.5)
      g.addColorStop(0, 'rgba(222,196,152,1)'), g.addColorStop(0.34, 'rgba(208,164,124,.86)'), g.addColorStop(1, 'rgba(170,96,76,0)'), (c.fillStyle = g), c.fillRect(x - q * 1.5, y - q * 1.5, q * 3, q * 3)
      for (let i = 0; i < 150; i++) { const a = r() * TAU, d = r() * r() * q * 1.5; rule(c, x + cos(a) * d, y + sin(a) * d, x + cos(a) * d + (r() - 0.5) * 16, y + sin(a) * d + (r() - 0.5) * 16, `rgba(236,214,176,${0.2 + r() * 0.4})`, 1 + r()) }
    }
    for (let i = 0; i < 1300; i++) { const e = i % 4, l = r() * (e < 2 ? H : W), d = r() * r() * 26 * (0.4 + noise(l * 0.013, e)); c.fillStyle = `rgba(226,196,156,${0.12 + r() * 0.34})`, e < 2 ? c.fillRect(e ? W - d - 2 : d, l, 2 + r() * 3, 3 + r() * 9) : c.fillRect(l, e > 2 ? H - d - 2 : d, 3 + r() * 9, 2 + r() * 3) }
    // Where the thumb lies, the cloth has gone dark and smooth.
    for (const [x, y] of [[W * 0.95, H * 0.6], [W * 0.9, H * 0.66]]) { const g = c.createRadialGradient(x, y, 0, x, y, 84); g.addColorStop(0, 'rgba(38,10,8,.4)'), g.addColorStop(1, 'rgba(38,10,8,0)'), (c.fillStyle = g), c.fillRect(x - 84, y - 84, 168, 168) }
    // One long crease where it is always bent open
    rule(c, 58, 0, 66, H, 'rgba(34,8,8,.38)', 5), rule(c, 63, 0, 71, H, 'rgba(236,196,160,.3)', 2.5)
  })
  const back = bookcloth('benback' + many, base, 256, 384, () => {})
  const spine = bookcloth('benspine' + many, base, 1024, 160, (c, SW, SH) => {
    c.save()
    c.translate(SW, SH), c.rotate(PI)
    print(c, many ? 'THE WALKING PATH' : 'WHERE YOUR FEET ARE', SW * 0.5, SH * 0.62, 50, { font: SERIF, bold: 'bold', align: 'center', ink: gold, space: 4 })
    for (const x of [40, 54, SW - 40, SW - 54]) rule(c, x, 0, x, SH, gold, 4)
    c.restore()
  })
  const t = many ? 0.031 : 0.021
  bound(k, { w: 0.132, h: 0.2, t, cover, spine, back })
  if (many) {
    const r = seeded(6),
      hues = [0xf0c93a, 0xe2607a, 0x55a6b0]
    for (let i = 0; i < 17; i++) flag(k, 0.0605, 0.0048 + r() * (t - 0.0096), -0.088 + i * 0.0108 + r() * 0.004, hues[floor(r() * 3)], 0.007 + r() * 0.009)
    pencil(k, [0.012, t + 0.0036, 0.036], 0.62, 0xc83a4a, 0.12)
  } else
    k.put(once('mat:ribbon', () => new T.MeshPhysicalMaterial({ roughness: 0.4, sheen: 0.3, vertexColors: true, side: T.DoubleSide })), skin((u, v) => [-0.02 + (u - 0.5) * 0.006 + 0.012 * sin(v * 2.6), max(0.0006, t * 0.45 * (1 - step(0, 0.5, v)) + 0.0006), 0.094 + v * 0.042 + (u - 0.5) * 0.004 * step(0.85, 1, v)], 3, 18), { hue: 0xa83a3a })
  return k.done()
}
function remoteThing() {
  // A long television remote: worn numbers, one button polished blank, tape over the battery door
  const k = kit(0.22),
    w = 0.049,
    h = 0.186,
    d = 0.0185
  const face = once('mat:remote', () => new T.MeshPhysicalMaterial({ map: drawn('remote', 512, 1024 * 1.9 | 0, (c, W, H) => {
    c.fillStyle = '#35353a'
    c.fillRect(0, 0, W, H)
    const r = seeded(3)
    for (let i = 0; i < 9; i++) {
      const g = c.createRadialGradient(W * r(), H * (0.45 + r() * 0.5), 0, W / 2, H * 0.7, W * 0.7)
      g.addColorStop(0, 'rgba(120,118,116,.10)'), g.addColorStop(1, 'rgba(120,118,116,0)')
      c.fillStyle = g
      c.fillRect(0, 0, W, H)
    }
    for (let i = 0; i < 60; i++) {
      const x = r() * W,
        y = r() * H
      rule(c, x, y, x + (r() - 0.5) * 70, y + (r() - 0.5) * 70, 'rgba(190,190,190,.10)', 1)
    }
    print(c, 'LUMEN', W / 2, H * 0.955, 42, { bold: 'bold', align: 'center', ink: '#c9c9cc', space: 8 })
  }), roughness: 0.46, bumpMap: relief('pebble', 256, speckle(12000, 8, 100, 160), 2, 6), bumpScale: 0.25, clearcoat: 0.15, clearcoatRoughness: 0.4, vertexColors: true }))
  // Body: rounded section, belly tapering to the tail
  const body = crease(slab(roundRect(w, h, 0.011), d, 0.0052, 7, 10).rotateX(-PI / 2), 0.8)
  bend(body, (p) => {
    p.y += p.y < d * 0.5 ? 0.0028 * step(0.0, 0.09, abs(p.z)) : 0
    p.x *= 1 - 0.05 * step(-0.02, 0.09, p.z)
  }, false)
  crease(body, 0.8)
  k.put(face, facing(body, w, h, { flat: true }))
  // Buttons share one atlas of legends: 8 × 8 cells
  const legends = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '•', '0', '↩', '＋', '－', '∧', '∨', 'OK', '▲', '▼', '◀', '▶', 'ON', '☰', '♪', '', '', '', '', 'P', 'V', 'i', 'TV']
  const rubber = once('mat:buttons', () => new T.MeshStandardMaterial({ map: drawn('buttons', 1024, 1024, (c, W) => {
    c.fillStyle = '#fff'
    c.fillRect(0, 0, W, W)
    legends.forEach((l, i) => {
      const x = ((i % 8) + 0.5) * 128,
        y = (floor(i / 8) + 0.5) * 128
      const worn = [0, 1, 4, 14].includes(i) ? 0.35 : 0.95
      print(c, l, x, y + 22, l.length > 1 ? 46 : 64, { bold: 'bold', align: 'center', ink: i === 21 ? '#fff' : `rgba(20,20,24,${worn})` })
    })
  }), roughness: 0.62, vertexColors: true }))
  const button = (cell, x, z, bw, bh, hue, r = 0.0022) => {
    const g = slab(roundRect(bw, bh, min(r, bw / 2 - 0.0001, bh / 2 - 0.0001)), 0.0034, 0.0009, 2, 3).rotateX(-PI / 2)
    const p = g.attributes.position,
      n = g.attributes.normal,
      uv = new Float32Array(p.count * 2),
      size = max(bw, bh) * 1.05
    for (let i = 0; i < p.count; i++) {
      const flat = n.getY(i) > 0.5
      uv[i * 2] = ((cell % 8) + (flat ? clamp(p.getX(i) / size + 0.5) : 0.02)) / 8
      uv[i * 2 + 1] = 1 - (floor(cell / 8) + (flat ? clamp(p.getZ(i) / size + 0.5) : 0.02)) / 8
    }
    g.setAttribute('uv', new T.BufferAttribute(uv, 2))
    k.put(rubber, g, { at: [x, d - 0.0012, z], hue })
    k.put(matte(), slab(roundRect(bw + 0.0012, bh + 0.0012, min(r + 0.0005, bw / 2, bh / 2)), 0.0006, 0.0001, 1, 3).rotateX(-PI / 2), { at: [x, d - 0.00045, z], hue: 0x121214 })
  }
  const pale = 0xc8c6be
  button(21, -0.0145, -0.081, 0.0098, 0.0098, 0xc23a34, 0.0049)
  button(31, 0.0145, -0.081, 0.0098, 0.0072, pale)
  for (let i = 0; i < 12; i++) button(i, ((i % 3) - 1) * 0.0142, -0.0655 + floor(i / 3) * 0.0112, 0.0108, 0.0076, pale)
  button(12, -0.0142, -0.0165, 0.0108, 0.0098, pale), button(13, -0.0142, -0.0055, 0.0108, 0.0098, pale)
  button(14, 0.0142, -0.0165, 0.0108, 0.0098, pale), button(15, 0.0142, -0.0055, 0.0108, 0.0098, pale)
  button(23, 0, -0.0165, 0.0092, 0.0068, 0x8a8c90), button(22, 0, -0.0055, 0.0092, 0.0068, 0x8a8c90)
  const Z = 0.0205
  button(16, 0, Z, 0.0112, 0.0112, 0xe0ded6, 0.0056)
  button(17, 0, Z - 0.0122, 0.0118, 0.0068, pale, 0.003), button(18, 0, Z + 0.0122, 0.0118, 0.0068, pale, 0.003)
  button(19, -0.0125, Z, 0.0068, 0.0118, pale, 0.003), button(20, 0.0125, Z, 0.0068, 0.0118, pale, 0.003)
  ;[0xb8362f, 0x3f8a4a, 0xd8b23a, 0x3a62a8].forEach((hue, i) => button(24, (i - 1.5) * 0.0108, 0.0425, 0.0082, 0.0046, hue, 0.0016))
  for (let i = 0; i < 3; i++) button(24, (i - 1) * 0.0142, 0.0535, 0.0098, 0.0056, 0x8a8c90)
  // Eye, and the masking tape on which Olga's granddaughter wrote which button is which
  k.put(phys('irwindow', { roughness: 0.08, clearcoat: 1 }), slab(roundRect(0.024, 0.0085, 0.0025), 0.002, 0.0006, 2), { at: [0, d * 0.52, -h / 2 - 0.0006], hue: 0x2a0c10 })
  k.put(once('mat:tape1', () => new T.MeshStandardMaterial({ map: drawn('tape1', 512, 150, (c, W, H) => {
    stock(c, W, H, '#ead9a8', 3, 1.2)
    for (let i = 0; i < 90; i++) rule(c, 0, (i / 90) * H, W, undefined, 'rgba(160,130,70,.12)', 1)
    hand(c, 'GREEN = news', W / 2, H * 0.66, 50, { align: 'centre', ink: '#22408a', weight: 0.13 })
  }), roughness: 0.85, vertexColors: true })), bend(new T.PlaneGeometry(0.0405, 0.0118, 12, 2).rotateX(-PI / 2), (p) => (p.y += 0.0002 + 0.0002 * noise(p.x * 200, p.z * 200)), false), { at: [0.0004, d + 0.0002, 0.0675], turn: [0, 0.03, 0] })
  k.put(matte(), box(0.034, 0.0006, 0.0018, 0.0002), { at: [0, 0.0001, 0.03], hue: 0x19191b })
  return k.done()
}

// ---------- photographs ----------
/** A small figure as a camera of the time would hold it: soft shapes, side light, no hard outline. Feet at (x, y), height h. */
function someone(c, x, y, h, { skin: tone = '#e0ac84', hair = '#4a3020', top = '#b8534a', low = '#4a5a78', lean = 0, arms = [], legs = [], dress, bob, face = 1, light = 1, seat } = {}) {
  const u = h / 100
  c.save()
  c.translate(x, y)
  c.rotate(lean)
  c.lineCap = c.lineJoin = 'round'
  const limb = (p, w, ink) => {
    c.strokeStyle = ink
    c.lineWidth = w * u
    c.beginPath()
    c.moveTo(p[0] * u, p[1] * u)
    p.length > 4 ? c.quadraticCurveTo(p[2] * u, p[3] * u, p[4] * u, p[5] * u) : c.lineTo(p[2] * u, p[3] * u)
    c.stroke()
  }
  const hip = seat ? -34 : -46
  for (const l of legs.length ? legs : [[-4, hip, -5, -24, -5, -2], [4, hip, 5, -24, 5, -2]]) {
    limb(l, 6.4, dress ? tone : low)
    c.fillStyle = '#3a2a24'
    c.beginPath(), c.ellipse((l.at(-2) + 2 * face) * u, l.at(-1) * u, 5 * u, 2.8 * u, 0, 0, TAU), c.fill()
  }
  for (const a of arms.filter((a) => a.back)) limb(a, 5, top), limb([a.at(-2) - (a.at(-2) - a.at(-4)) * 0.2, a.at(-1) - (a.at(-1) - a.at(-3)) * 0.2, a.at(-2), a.at(-1)], 4.6, tone)
  const g = c.createLinearGradient(-12 * u * light, 0, 12 * u * light, 0)
  g.addColorStop(0, 'rgba(255,236,200,.34)'), g.addColorStop(0.5, 'rgba(255,236,200,0)'), g.addColorStop(1, 'rgba(30,14,20,.32)')
  const torso = () => {
    c.beginPath()
    c.moveTo(-9 * u, (hip - 30) * u)
    c.quadraticCurveTo(0, (hip - 36) * u, 9 * u, (hip - 30) * u)
    c.lineTo((dress ? 7 : 8) * u, (hip - 8) * u)
    dress ? (c.quadraticCurveTo(14 * u, (hip + 6) * u, 17 * u, (hip + 17) * u), c.quadraticCurveTo(0, (hip + 22) * u, -17 * u, (hip + 17) * u), c.quadraticCurveTo(-13 * u, (hip + 4) * u, -7 * u, (hip - 8) * u)) : (c.lineTo(8.5 * u, (hip + 3) * u), c.lineTo(-8.5 * u, (hip + 3) * u))
    c.closePath()
    c.fill()
  }
  c.fillStyle = top
  torso()
  c.fillStyle = g
  torso()
  limb([0, hip - 32, 0, hip - 39], 5, tone)
  // Head: hair behind, face, fringe, the least that says who is looking where
  const hy = hip - 46
  c.fillStyle = hair
  c.beginPath(), c.ellipse(-1.5 * face * u, (hy - 1) * u, 9.6 * u, 10.4 * u, 0, 0, TAU), c.fill()
  if (bob) c.beginPath(), c.ellipse(-3.5 * face * u, (hy + 6) * u, 9 * u, bob * u, 0.12 * face, 0, TAU), c.fill()
  c.fillStyle = tone
  c.beginPath(), c.ellipse(1.6 * face * u, (hy + 1) * u, 7.4 * u, 8.8 * u, 0, 0, TAU), c.fill()
  c.fillStyle = g
  c.beginPath(), c.ellipse(1.6 * face * u, (hy + 1) * u, 7.4 * u, 8.8 * u, 0, 0, TAU), c.fill()
  c.fillStyle = hair
  c.beginPath(), c.ellipse(-0.4 * face * u, (hy - 6) * u, 8 * u, 4.6 * u, -0.22 * face, 0, TAU), c.fill()
  // At this distance a face is only shade: sockets, the side of the nose, a wide laughing mouth
  const soft = (x, y, rx, ry, ink) => {
    c.save()
    c.translate(x * face * u, (hy + y) * u)
    c.scale(rx * u, ry * u)
    const q = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    q.addColorStop(0, ink), q.addColorStop(1, ink.replace(/[\d.]+\)$/, '0)'))
    c.fillStyle = q
    c.beginPath(), c.arc(0, 0, 1, 0, TAU), c.fill()
    c.restore()
  }
  for (const e of [-1, 4.8]) soft(e, -0.2, 2.6, 1.9, 'rgba(50,22,20,.78)')
  soft(2.4, 2, 1.3, 2.6, 'rgba(110,50,36,.38)')
  soft(2.4, 5, 3.4, 1.9, 'rgba(120,34,34,.62)')
  soft(2.4, 4.7, 2, 0.8, 'rgba(255,244,230,.8)')
  soft(-2.6, 3.4, 3, 2.4, 'rgba(214,104,80,.35)')
  soft(1, 10, 7, 3.4, 'rgba(70,30,24,.42)')
  for (const a of arms.filter((a) => !a.back)) limb(a, 5, top), limb([a.at(-2) - (a.at(-2) - a.at(-4)) * 0.3, a.at(-1) - (a.at(-1) - a.at(-3)) * 0.3, a.at(-2), a.at(-1)], 4.6, tone)
  c.restore()
}
const far = (...p) => Object.assign(p, { back: true })
const foliage = (c, x, y, w, h, hues, n, seed) => {
  const r = seeded(seed)
  for (let i = 0; i < n; i++) {
    const a = r() * TAU,
      d = sqrt(r())
    c.fillStyle = hues[floor(r() * hues.length)]
    c.globalAlpha = 0.5 + r() * 0.4
    c.beginPath(), c.ellipse(x + cos(a) * d * w, y + sin(a) * d * h, w * (0.05 + r() * 0.1), w * (0.03 + r() * 0.06), r() * 3, 0, TAU), c.fill()
  }
  c.globalAlpha = 1
}
const PICTURES = {
  bicycle(c, W, H) {
    const s = c.createLinearGradient(0, 0, 0, H * 0.6)
    s.addColorStop(0, '#b9cbd0'), s.addColorStop(1, '#f2e3c0')
    c.fillStyle = s
    c.fillRect(0, 0, W, H)
    foliage(c, W * 0.12, H * 0.3, W * 0.26, H * 0.2, ['#7d8a56', '#98a066', '#5f7048', '#c0b878'], 170, 3)
    foliage(c, W * 0.93, H * 0.36, W * 0.2, H * 0.14, ['#7d8a56', '#98a066', '#6f7f4e'], 120, 5)
    c.fillStyle = '#dcc9a4'
    c.fillRect(W * 0.3, H * 0.34, W * 0.4, H * 0.22)
    c.fillStyle = '#b06a4c'
    c.beginPath(), c.moveTo(W * 0.26, H * 0.35), c.lineTo(W * 0.5, H * 0.25), c.lineTo(W * 0.74, H * 0.35), c.fill()
    c.fillStyle = '#6a6a60'
    for (const x of [0.37, 0.58]) c.fillRect(W * x, H * 0.4, W * 0.055, H * 0.07)
    foliage(c, W * 0.5, H * 0.55, W * 0.62, H * 0.035, ['#8a9458', '#6f7f4a', '#b0a868'], 160, 8)
    const g = c.createLinearGradient(0, H * 0.56, 0, H)
    g.addColorStop(0, '#d8bd8c'), g.addColorStop(1, '#b08c5c')
    c.fillStyle = g
    c.fillRect(0, H * 0.56, W, H * 0.44)
    foliage(c, W * 0.5, H * 0.99, W * 0.7, H * 0.06, ['#8a8a4c', '#a69a5a', '#6f763e'], 200, 9)
    c.fillStyle = 'rgba(70,44,24,.32)'
    c.beginPath(), c.ellipse(W * 0.56, H * 0.872, W * 0.36, H * 0.018, 0, 0, TAU), c.fill()
    const y = H * 0.76,
      R = W * 0.125,
      A = W * 0.32,
      B = W * 0.7
    c.lineCap = 'round'
    for (const x of [A, B]) {
      c.strokeStyle = 'rgba(210,206,196,.75)'
      c.lineWidth = 1.3
      for (let i = 0; i < 14; i++) c.beginPath(), c.moveTo(x, y), c.lineTo(x + cos(i * 0.449) * R, y + sin(i * 0.449) * R), c.stroke()
      c.strokeStyle = '#2e2a28'
      c.lineWidth = 7
      c.beginPath(), c.arc(x, y, R, 0, TAU), c.stroke()
    }
    // The younger one behind, holding on, laughing
    someone(c, W * 0.335, H * 0.735, H * 0.4, { seat: true, hair: '#6a4326', top: '#e6b23e', dress: true, bob: 9, lean: -0.05, face: 1, legs: [[2, -30, -6, -18, 2, 0], [5, -30, 9, -16, 13, -2]], arms: [[5, -60, 16, -50, 29, -52]] })
    const spar = (p, w = 6, ink = '#3a6a78') => {
      c.strokeStyle = ink
      c.lineWidth = w
      c.beginPath()
      p.forEach(([a, b], i) => (i ? c.lineTo(a * W, b * H) : c.moveTo(a * W, b * H)))
      c.stroke()
    }
    spar([[0.32, 0.76], [0.47, 0.77], [0.44, 0.645], [0.32, 0.76]]), spar([[0.47, 0.77], [0.64, 0.645], [0.44, 0.655]]), spar([[0.7, 0.76], [0.635, 0.6]]), spar([[0.635, 0.6], [0.6, 0.585]], 7, '#4a4a4a'), spar([[0.24, 0.692], [0.43, 0.692]], 5, '#4a4a4a')
    c.fillStyle = '#4a2c1c'
    c.beginPath(), c.ellipse(W * 0.44, H * 0.633, W * 0.048, H * 0.011, 0, 0, TAU), c.fill()
    someone(c, W * 0.47, H * 0.79, H * 0.45, { seat: true, hair: '#3a2418', top: '#c65a4e', dress: true, bob: 14, lean: 0.12, legs: [[2, -30, 15, -26, 6, -4], [4, -30, 21, -32, 15, -10]], arms: [[5, -60, 17, -52, 27, -46]] })
    spar([[0.47, 0.77], [0.5, 0.79]], 5, '#4a4a4a')
  },
  kite(c, W, H) {
    const s = c.createLinearGradient(0, 0, 0, H * 0.72)
    s.addColorStop(0, '#6fa6c8'), s.addColorStop(1, '#e2e8dc')
    c.fillStyle = s
    c.fillRect(0, 0, W, H)
    for (const [x, y, r] of [[0.2, 0.3, 0.12], [0.3, 0.28, 0.15], [0.42, 0.31, 0.1], [0.82, 0.48, 0.11], [0.92, 0.47, 0.13]]) {
      const g = c.createRadialGradient(W * x, H * y, 0, W * x, H * y, W * r)
      g.addColorStop(0, 'rgba(255,255,255,.85)'), g.addColorStop(1, 'rgba(255,255,255,0)')
      c.fillStyle = g
      c.fillRect(0, 0, W, H)
    }
    for (const [y, a, ink] of [[0.68, 0.045, '#8fa88a'], [0.73, 0.035, '#7f9a5a']]) {
      c.fillStyle = ink
      c.beginPath(), c.moveTo(0, H)
      for (let i = 0; i <= 20; i++) c.lineTo((W * i) / 20, H * (y - sin(i * 0.33 + y * 20) * a))
      c.lineTo(W, H), c.fill()
    }
    const g = c.createLinearGradient(0, H * 0.75, 0, H)
    g.addColorStop(0, '#a4b05e'), g.addColorStop(1, '#6d7a38')
    c.fillStyle = g
    c.fillRect(0, H * 0.79, W, H * 0.21)
    foliage(c, W * 0.5, H * 0.97, W * 0.7, H * 0.07, ['#8a9a48', '#a6ac5a', '#5f7034', '#d8c878'], 260, 6)
    const K = [W * 0.76, H * 0.17]
    c.save()
    c.translate(...K), c.rotate(0.5)
    for (const [p, ink] of [[[0, -62, 44, -8, 0, 0], '#d8483a'], [[0, -62, -44, -8, 0, 0], '#f0c040'], [[0, 74, 44, -8, 0, 0], '#f0c040'], [[0, 74, -44, -8, 0, 0], '#d8483a']]) c.fillStyle = ink, c.beginPath(), c.moveTo(p[0], p[1]), c.lineTo(p[2], p[3]), c.lineTo(p[4], p[5]), c.fill()
    c.restore()
    c.strokeStyle = 'rgba(60,40,40,.7)'
    c.lineWidth = 2
    const tx = K[0] - 36,
      ty = K[1] + 64
    c.beginPath(), c.moveTo(tx, ty), c.bezierCurveTo(tx + 60, ty + 60, tx - 30, ty + 90, tx + 46, ty + 150), c.stroke()
    ;[[14, 38], [22, 74], [16, 112], [42, 146]].forEach(([x, y], i) => ((c.fillStyle = ['#d8483a', '#3f6f94', '#f0c040', '#d8483a'][i]), c.beginPath(), c.moveTo(tx + x, ty + y), c.lineTo(tx + x - 13, ty + y - 7), c.lineTo(tx + x - 11, ty + y + 8), c.lineTo(tx + x + 12, ty + y - 8), c.lineTo(tx + x + 13, ty + y + 8), c.fill()))
    c.strokeStyle = 'rgba(250,250,240,.8)'
    c.lineWidth = 1.6
    c.beginPath(), c.moveTo(...K), c.quadraticCurveTo(W * 0.66, H * 0.44, W * 0.485, H * 0.548), c.stroke()
    c.fillStyle = 'rgba(40,50,20,.35)'
    c.beginPath(), c.ellipse(W * 0.36, H * 0.93, W * 0.15, H * 0.014, 0, 0, TAU), c.fill()
    someone(c, W * 0.36, H * 0.93, H * 0.48, { hair: '#231813', skin: '#bf8a62', top: '#e8e2d2', low: '#5a4a38', lean: -0.05, legs: [[-4, -46, -8, -24, -11, -2], [4, -46, 9, -26, 8, -2]], arms: [far(4, -74, 14, -72, 24, -78), [-5, -74, 8, -62, 20, -72]] })
    c.fillStyle = '#7a4a28'
    c.beginPath(), c.ellipse(W * 0.478, H * 0.565, 8, 14, 0.5, 0, TAU), c.fill()
  },
  fair(c, W, H) {
    const s = c.createLinearGradient(0, 0, 0, H * 0.8)
    s.addColorStop(0, '#46406e'), s.addColorStop(0.55, '#c8788a'), s.addColorStop(1, '#f2bd80')
    c.fillStyle = s
    c.fillRect(0, 0, W, H)
    const glow = (x, y, r, ink, a = 0.9) => {
      const g = c.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, ink), g.addColorStop(1, 'rgba(255,200,120,0)')
      c.globalAlpha = a
      c.fillStyle = g
      c.fillRect(x - r, y - r, r * 2, r * 2)
      c.globalAlpha = 1
    }
    // Big wheel, out of focus
    const X = W * 0.76,
      Y = H * 0.36,
      R = W * 0.27
    c.strokeStyle = 'rgba(70,46,80,.75)'
    c.lineWidth = 6
    c.beginPath(), c.arc(X, Y, R, 0, TAU), c.stroke()
    c.lineWidth = 2.4
    for (let i = 0; i < 12; i++) c.beginPath(), c.moveTo(X, Y), c.lineTo(X + cos(i * 0.5236) * R, Y + sin(i * 0.5236) * R), c.stroke()
    c.lineWidth = 8
    c.beginPath(), c.moveTo(X - R * 0.5, H * 0.78), c.lineTo(X, Y), c.lineTo(X + R * 0.5, H * 0.78), c.stroke()
    for (let i = 0; i < 24; i++) glow(X + cos(i * 0.2618) * R, Y + sin(i * 0.2618) * R, 17, i % 2 ? '#fff0b0' : '#ff9a80')
    // Striped tent and strings of bulbs
    for (let i = 0; i < 8; i++) (c.fillStyle = i % 2 ? '#f0e2cc' : '#c04a48'), c.beginPath(), c.moveTo(W * 0.17, H * 0.46), c.lineTo(W * (-0.06 + i * 0.057), H * 0.61), c.lineTo(W * (-0.06 + (i + 1) * 0.057), H * 0.61), c.fill(), c.fillRect(W * (-0.06 + i * 0.057), H * 0.61, W * 0.058, H * 0.2)
    c.fillStyle = 'rgba(60,24,50,.35)'
    c.fillRect(0, H * 0.61, W * 0.4, H * 0.2)
    for (const [a, b, y] of [[0, 0.62, 0.12], [0.3, 1, 0.08]]) for (let i = 0; i <= 11; i++) glow(W * mix(a, b, i / 11), H * (y + 0.07 * sin((i / 11) * PI)), 15, ['#fff2b8', '#ffb088', '#b8e0e0'][i % 3])
    const g = c.createLinearGradient(0, H * 0.78, 0, H)
    g.addColorStop(0, '#8a5a58'), g.addColorStop(1, '#4c3540')
    c.fillStyle = g
    c.fillRect(0, H * 0.78, W, H * 0.22)
    c.save()
    c.filter = 'blur(3px)'
    for (const [x, h, ink] of [[0.08, 0.2, '#5a4458'], [0.92, 0.22, '#4a3a54'], [0.8, 0.18, '#6a4450']]) someone(c, W * x, H * 0.84, H * h, { top: ink, low: '#3a2c3c', hair: '#2c2028', skin: '#a8785e' })
    c.restore()
    // Mother, and on her shoulders the girl; both looking up and out to the right
    const m = { skin: '#c98f68', hair: '#2a1a18' }
    const girl = { x: W * 0.42, y: H * 0.655, h: H * 0.385 }
    someone(c, girl.x, girl.y, girl.h, { ...m, seat: true, top: '#e8c04a', low: '#a84a5c', legs: [[0, -34, 0, -33, 0, -32]], arms: [[-6, -60, -20, -70, -23, -88], [6, -60, 18, -74, 27, -86]] })
    someone(c, W * 0.42, H * 1.15, H * 0.72, { ...m, top: '#3f7a78', low: '#384058', bob: 12, arms: [] })
    for (const q of [-1, 1]) {
      c.lineCap = 'round'
      c.strokeStyle = '#a84a5c'
      c.lineWidth = H * 0.036
      c.beginPath(), c.moveTo(W * (0.42 + q * 0.09), H * 0.545), c.quadraticCurveTo(W * (0.42 + q * 0.105), H * 0.6, W * (0.42 + q * 0.066), H * 0.665), c.stroke()
      c.fillStyle = '#4a2a24'
      c.beginPath(), c.ellipse(W * (0.42 + q * 0.06), H * 0.69, W * 0.028, H * 0.013, q * 0.3, 0, TAU), c.fill()
    }
    c.lineCap = 'round'
    for (const s of [-1, 1]) {
      c.strokeStyle = '#3f7a78'
      c.lineWidth = H * 0.043
      c.beginPath(), c.moveTo(W * (0.42 + s * 0.085), H * 0.63), c.quadraticCurveTo(W * (0.42 + s * 0.19), H * 0.7, W * (0.415 + s * 0.082), H * 0.655), c.stroke()
      c.strokeStyle = m.skin
      c.lineWidth = H * 0.032
      c.beginPath(), c.moveTo(W * (0.415 + s * 0.1), H * 0.662), c.lineTo(W * (0.415 + s * 0.062), H * 0.648), c.stroke()
    }
    glow(W * 1.02, H * 0.3, W * 0.62, 'rgba(255,220,150,.75)', 0.55)
  },
  sea(c, W, H) {
    const s = c.createLinearGradient(0, 0, 0, H * 0.45)
    s.addColorStop(0, '#b4b4ae'), s.addColorStop(1, '#e6e0d2')
    c.fillStyle = s
    c.fillRect(0, 0, W, H)
    const g = c.createLinearGradient(0, H * 0.42, 0, H * 0.68)
    g.addColorStop(0, '#85888a'), g.addColorStop(1, '#b8b8b2')
    c.fillStyle = g
    c.fillRect(0, H * 0.42, W, H * 0.27)
    const r = seeded(5)
    for (let i = 0; i < 240; i++) {
      const y = H * (0.43 + r() * r() * 0.25)
      rule(c, r() * W, y, r() * W * 0.02 + ((i * 97) % W) + 26, y, 'rgba(245,242,232,0)', 1)
      const x = r() * W
      rule(c, x, y, x + 10 + r() * 40 * (y / H), y, r() > 0.5 ? 'rgba(248,246,238,.5)' : 'rgba(80,84,88,.3)', 1 + r() * 2)
    }
    for (const [y, a] of [[0.665, 0.95], [0.69, 0.75]]) {
      c.fillStyle = `rgba(250,248,240,${a})`
      c.beginPath(), c.moveTo(0, H * y)
      for (let i = 0; i <= 30; i++) c.lineTo((W * i) / 30, H * (y + 0.008 * sin(i * 0.9 + y * 99) + 0.004 * sin(i * 2.3)))
      for (let i = 30; i >= 0; i--) c.lineTo((W * i) / 30, H * (y + 0.018 + 0.006 * sin(i * 0.7)))
      c.fill()
    }
    const b = c.createLinearGradient(0, H * 0.7, 0, H)
    b.addColorStop(0, '#a8a294'), b.addColorStop(1, '#d6cdb8')
    c.fillStyle = b
    c.fillRect(0, H * 0.705, W, H * 0.3)
    c.fillStyle = 'rgba(84,78,70,.8)'
    c.beginPath(), c.moveTo(W, H * 0.42), c.lineTo(W * 0.78, H * 0.4), c.quadraticCurveTo(W * 0.7, H * 0.405, W * 0.62, H * 0.425), c.lineTo(W, H * 0.43), c.fill()
    c.fillStyle = 'rgba(60,54,48,.35)'
    c.beginPath(), c.ellipse(W * 0.6, H * 0.915, W * 0.24, H * 0.014, 0.02, 0, TAU), c.fill()
    someone(c, W * 0.38, H * 0.91, H * 0.56, { skin: '#d8c8b2', hair: '#4a443e', top: '#efeae0', dress: true, bob: 16, face: -1, light: -1, lean: 0.015, arms: [[-7, -74, -20, -80, -9, -95], far(7, -73, 14, -60, 19, -51)] })
    someone(c, W * 0.6, H * 0.918, H * 0.51, { skin: '#d0c0aa', hair: '#2e2a28', top: '#8a867e', dress: true, bob: 11, face: -1, light: -1, lean: -0.03, arms: [far(-7, -73, -13, -62, -18, -55), [7, -73, 15, -60, 8, -50]] })
  },
}
function photoThing({ label = '', text = '' }) {
  const all = label + ' ' + text
  const kind = /bicycle/i.test(all) ? 'bicycle' : /kite/i.test(all) ? 'kite' : /sea/i.test(label) ? 'sea' : /fairground/i.test(all) ? 'fair' : 'sea'
  const k = kit(0)
  const old = kind === 'sea' || kind === 'bicycle',
    pw = 0.122,
    ph = 0.158
  const print_ = once('mat:photo' + kind, () => {
    const t = drawn('photo' + kind, 768, 992, (c, W, H) => {
      PICTURES[kind](c, W, H)
      // Through an old lens: softened, faded, grained, its corners dim
      const copy = document.createElement('canvas')
      copy.width = W
      copy.height = H
      copy.getContext('2d').drawImage(c.canvas, 0, 0)
      c.save()
      c.filter = `blur(${kind === 'fair' ? 3 : 2.3}px) saturate(${kind === 'sea' ? 0 : 1.05}) contrast(1.32) brightness(${kind === 'sea' ? 0.84 : 0.9})`
      c.drawImage(copy, 0, 0)
      c.restore()
      const sun = c.createLinearGradient(kind === 'fair' ? W : 0, 0, kind === 'fair' ? 0 : W, H * 0.8)
      sun.addColorStop(0, 'rgba(255,226,170,.30)'), sun.addColorStop(0.45, 'rgba(255,226,170,0)'), sun.addColorStop(1, 'rgba(30,20,40,.26)')
      c.fillStyle = sun
      c.fillRect(0, 0, W, H)
      c.fillStyle = { sea: 'rgba(196,158,104,.20)', bicycle: 'rgba(236,178,108,.17)', kite: 'rgba(244,206,150,.10)', fair: 'rgba(240,150,120,.07)' }[kind]
      c.fillRect(0, 0, W, H)
      const g = c.createRadialGradient(W / 2, H / 2, W * 0.36, W / 2, H / 2, W * 0.86)
      g.addColorStop(0, 'rgba(40,20,14,0)'), g.addColorStop(1, 'rgba(40,20,14,.5)')
      c.fillStyle = g
      c.fillRect(0, 0, W, H)
      const r = seeded(9)
      for (let i = 0; i < 15000; i++) (c.fillStyle = r() > 0.5 ? 'rgba(255,248,230,.075)' : 'rgba(20,12,10,.085)'), c.fillRect(r() * W, r() * H, 1.6, 1.6)
      const b = 26
      c.strokeStyle = old ? '#efe6d2' : '#f4f1ea'
      c.lineWidth = b * 2
      c.strokeRect(0, 0, W, H)
      if (old) for (const [x, y, X, Y] of [[W, H * 0.11, W * 0.87, 0], [0, H * 0.93, W * 0.08, H]]) rule(c, x, y, X, Y, 'rgba(255,250,236,.8)', 2), rule(c, x + 2, y + 2, X + 2, Y + 2, 'rgba(60,40,24,.35)', 1.4)
    })
    return new T.MeshPhysicalMaterial({ map: t, roughness: 0.42, vertexColors: true })
  })
  // Everything is built upright about its foot, then leaned back on the strut
  const lean = -0.2,
    fw = pw + 0.05,
    fh = ph + 0.05,
    up = (g) => g.translate(0, fh / 2, 0).rotateX(lean).translate(0, 0.0004, 0.028)
  const wood = varnish('frame' + kind, { bicycle: 0x9a6236, kite: 0x3a2a22, fair: 0xd8c8a8, sea: 0x6e4a30 }[kind], 2.2)
  // Moulding: one profile mitred round four sides
  const profile = [[0, -0.007], [0, 0.0035], [0.0022, 0.0068], [0.0062, 0.0082], [0.0098, 0.0068], [0.0116, 0.0046], [0.0142, 0.0052], [0.0165, 0.0036], [0.0172, 0.001], [0.0172, -0.003]]
  for (let side = 0; side < 4; side++) {
    const long = side % 2 ? fh : fw,
      other = side % 2 ? fw : fh
    const g = skin((u, v) => {
      const i = Math.round(v * (profile.length - 1)),
        [d, z] = profile[i]
      return [(u - 0.5) * (long - d * 2), -(other / 2 - d), z]
    }, 8, profile.length - 1)
    const uv = g.attributes.uv,
      p = g.attributes.position
    for (let i = 0; i < p.count; i++) uv.setXY(i, uv.getY(i) * 0.1 + side * 0.23, p.getX(i) / 0.2)
    crease(g, 0.6)
    k.put(wood, up(g.rotateZ((side * PI) / 2)))
    if (kind !== 'fair') {
      const gold = (u, d, z) => [(u - 0.5) * (long - d * 2), -(other / 2 - d), z]
      k.put(brass(), up(swept([gold(0, 0.0164, 0.0038), gold(0.5, 0.0164, 0.0038), gold(1, 0.0164, 0.0038)], 0.0008, { along: 6, around: 6 }).rotateZ((side * PI) / 2)))
    }
  }
  // Mount with a bevelled window, the print, and glass
  const mw = fw - 0.03,
    mh = fh - 0.03,
    win = [pw - 0.006, ph - 0.006]
  for (const e of [-1, 1]) {
    const sx = (mw - win[0]) / 2,
      sy = (mh - win[1]) / 2
    k.put(matte(), up(new T.BoxGeometry(mw, sy, 0.0014).translate(0, e * (win[1] + sy) * 0.5, -0.0004)), { hue: 0xece2cc })
    k.put(matte(), up(new T.BoxGeometry(sx, win[1], 0.0014).translate(e * (win[0] + sx) * 0.5, 0, -0.0004)), { hue: 0xece2cc })
    // White core showing at the cut
    k.put(matte(), up(new T.BoxGeometry(win[0], 0.0009, 0.0008).translate(0, e * (win[1] / 2 - 0.0004), -0.0005)), { hue: 0xffffff })
    k.put(matte(), up(new T.BoxGeometry(0.0009, win[1], 0.0008).translate(e * (win[0] / 2 - 0.0004), 0, -0.0005)), { hue: 0xffffff })
  }
  k.put(print_, up(facing(new T.PlaneGeometry(pw, ph), pw, ph).translate(0, 0, -0.0011)))
  const pane = glass('pane', 0xeef4f4, 0.02, 2, 0.1)
  pane.envMapIntensity = 0.7
  k.put(pane, up(new T.PlaneGeometry(fw - 0.034, fh - 0.034).translate(0, 0, 0.0009)))
  // Back: board, turn-buttons, strut on its hinge, ribbon stay
  k.put(cloth('velour', 'linen', { map: weave('velour', '#33302c'), u: 4 }), up(box(fw - 0.006, fh - 0.006, 0.0022, 0.0006).translate(0, 0, -0.0072)))
  for (const [x, y, a] of [[-0.066, 0.05, 0.3], [0.066, 0.05, -0.2], [-0.066, -0.05, 0.1], [0.066, -0.05, 0]]) k.put(brass(), up(slab(roundRect(0.015, 0.0045, 0.002), 0.0008, 0.0002, 1).rotateZ(a).translate(x, y, -0.0094))), k.put(brass(), up(ball(0.0015, 10, 6).translate(x, y, -0.0092)))
  const hinge = new T.Vector3(0, fh * 0.72 - fh / 2, -0.0085)
  const at = hinge.clone().add(new T.Vector3(0, fh / 2, 0)).applyAxisAngle(new T.Vector3(1, 0, 0), lean).add(new T.Vector3(0, 0.0004, 0.028))
  const reach = 0.058,
    len = hypot(at.y - 0.0008, reach),
    swing = Math.asin(reach / len)
  const strut = new T.Shape()
  strut.moveTo(-0.013, 0), strut.lineTo(0.013, 0), strut.lineTo(0.022, -len + 0.004), strut.lineTo(0.02, -len), strut.lineTo(-0.02, -len), strut.lineTo(-0.022, -len + 0.004)
  k.put(cloth('velour', 'linen', {}), slab(strut, 0.0022, 0.0005, 2).translate(0, 0, -0.0011), { at: at.toArray(), turn: [swing, 0, 0] })
  k.put(brass(), rod(0.0016, 0.028, 12), { at: at.toArray(), turn: [0, 0, PI / 2] })
  k.put(matte(), skin((u, v) => { const z0 = 0.028 - 0.0085 - 0.03 * 0.2; return [(u - 0.5) * 0.007, 0.028 - 0.008 * sin(v * PI), mix(z0, at.z - reach * 0.86, v)] }, 1, 12), { hue: 0x8a2f38 })
  return k.done()
}

// ---------- flowers and candles ----------
const vaseWater = () => once('mat:water', () => {
  const m = new T.MeshPhysicalMaterial({ color: 0xb8ccb8, transparent: true, opacity: 0.32, roughness: 0.04, clearcoat: 0.7, depthWrite: false, vertexColors: true })
  m.userData.clear = 2
  return m
})
const bloomMat = () => once('mat:bloom', () => new T.MeshPhysicalMaterial({ roughness: 0.62, sheen: 0.08, sheenRoughness: 0.5, sheenColor: 0xffffff, vertexColors: true, side: T.DoubleSide }))
const stemTo = (k, from, to, r = 0.0017, hue = 0x5f8a3e, bow = 0.012) => k.put(leafy(), swept([from, [mix(from[0], to[0], 0.35) + bow * 0.3, mix(from[1], to[1], 0.4), mix(from[2], to[2], 0.35)], [mix(from[0], to[0], 0.75) - bow * 0.2, mix(from[1], to[1], 0.78), mix(from[2], to[2], 0.75)], to], (t) => r * (1.15 - 0.3 * t), { along: 14, around: 6 }), { hue })
/** Orientation of a bloom looking along `dir` from its stem. */
const look = (dir) => {
  const e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...dir).normalize()))
  return [e.x, e.y, e.z]
}
function rose(k, at, dir, R, hue, heart, seed, open = 1, [nu, nv] = [8, 9]) {
  // Petals spiral from a closed heart outward, each opening further than the last
  const r = seeded(seed),
    turn = look(dir),
    n = 24

  const parts = []
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1),
      a = i * 2.39996 + r() * 0.25
    const tilt = mix(1.42, 0.52, t ** 1.25) + (1 - open) * 0.5 * t
    const l = R * mix(0.62, 1.12, t),
      w = R * mix(0.7, 1.35, t)
    const g = petal(l, w, { cup: mix(1.5, 0.5, t), curl: mix(-0.35, -0.62, t), tip: 0.62, nu, nv, ruffle: 0.03 + t * 0.035, seed: seed + i, round: true })
    // Outward roll of the lip
    g.translate(0, 0, R * 0.05)
    g.rotateX(-tilt).rotateY(a).translate(0, -R * 0.12 * t, 0)
    const c = rgb(heart).lerp(rgb(hue), step(0, 0.6, t))
    tone(g, (x, y, z) => c.clone().multiplyScalar(mix(0.6, 1.04, step(-R * 0.1, R * 0.62, hypot(x, z) * 0.55 + y * 0.6))))
    parts.push(g)
  }
  for (let i = 0; i < 5; i++) {
    const g = petal(R * 0.72, R * 0.24, { cup: 0.6, curl: 1.1, tip: 0.9, nu: 3, nv: 6 })
    g.rotateX(-0.1).rotateY((i / 5) * TAU).translate(0, -R * 0.12, 0)
    k.put(leafy(), g, { at, turn, hue: 0x4f7a3a })
  }
  for (const g of parts) k.put(bloomMat(), g, { at, turn })
  k.put(leafy(), ball(R * 0.17, 12, 8), { at, turn, size: [1, 1.2, 1], hue: 0x5a8a42 })
}
function leafOn(k, at, yaw, l, hue, seed, droop = -0.9) {
  k.put(leafy(), petal(l, l * 0.52, { cup: 0.35, curl: droop, tip: 0.72, ruffle: 0.1, seed, nu: 4, nv: 8 }), { at, turn: [-0.5, yaw, 0], order: 'YXZ', hue })
}
function vaseThing({ id, text = '' }) {
  if (id === 'candle') return candlesThing()
  const k = kit(0.2)
  if (id === 'rose') {
    // Still growing: one white rose on its cane, a tuft of earth at its foot
    const r = seeded(4)
    k.put(soil(), bend(new T.CircleGeometry(0.052, 40, 0).toNonIndexed().rotateX(-PI / 2), () => {}, false), { at: [0, 0.0004, 0], hue: 0x3a2618 })
    k.put(soil(), tone(bend(new T.SphereGeometry(0.055, 40, 16, 0, TAU, 0, PI / 2), (p) => ((p.y *= 0.3), p.multiplyScalar(1 + 0.2 * fbm(p.x * 60, p.y * 60, p.z * 60)))), (x, y, z) => blend(0x2e1d12, 0x5e4029, 0.5 + fbm(x * 80, y * 80, z * 80) * 0.6)))
    clods(k, 34, 9, (r, s) => { const a = r() * TAU, d = 0.02 + r() * 0.05; return [cos(a) * d, max(s * 0.5, 0.016 * (1 - (d / 0.055) ** 2)), sin(a) * d] }, 0.007)
    const cane = [[0, 0.008, 0], [0.006, 0.07, 0.003], [-0.002, 0.14, -0.002], [0.007, 0.21, 0.004]]
    k.put(leafy(), swept(cane, (t) => 0.0036 - 0.0011 * t, { along: 36, around: 9 }), { hue: 0x5a7a3a })
    const curve = new T.CatmullRomCurve3(cane.map((p) => new T.Vector3(...p)))
    for (let i = 0; i < 11; i++) {
      const p = curve.getPoint(0.12 + i * 0.075),
        a = i * 2.4
      k.put(leafy(), turned([[0.0014, 0], [0.0008, 0.0022], [0, 0.0052]], 7), { at: [p.x + cos(a) * 0.0026, p.y, p.z + sin(a) * 0.0026], turn: [sin(a) * 1.35, 0, -cos(a) * 1.35], hue: 0x9a5a3e })
    }
    for (const [t, a, n] of [[0.3, 0.6, 5], [0.48, 3.4, 5], [0.64, 5.2, 5], [0.78, 1.9, 3]]) {
      // Compound leaves: pairs along a stalk
      const p = curve.getPoint(t),
        L = 0.052
      const d = [cos(a), sin(a)]
      const q = (s) => [p.x + d[0] * L * s, p.y + 0.02 * s - 0.018 * s * s, p.z + d[1] * L * s]
      k.put(leafy(), swept([[p.x, p.y, p.z], q(0.5), q(1)], 0.0008, { along: 8, around: 5 }), { hue: 0x5a7a3a })
      for (let i = 0; i < n; i++) {
        const s = i === n - 1 ? 1 : 0.45 + floor(i / 2) * 0.32,
          side = i === n - 1 ? 0 : i % 2 ? 1.25 : -1.25
        leafOn(k, q(s), PI / 2 - a + side, 0.027 + s * 0.007, blend(0x2f5a2a, 0x4f7f38, r()), i + t * 90, -0.6)
      }
    }
    rose(k, [0.007, 0.217, 0.004], [0.14, 1, 0.42], 0.03, 0xf4efe2, 0xe8e2b8, 3)
    k.put(leafy(), swept([curve.getPoint(0.72).toArray(), [-0.018, 0.176, 0.012], [-0.027, 0.202, 0.017]], 0.0014, { along: 10, around: 6 }), { hue: 0x5a7a3a })
    for (let i = 0; i < 5; i++) k.put(bloomMat(), petal(0.02, 0.014, { cup: 1.4, curl: 0.6, round: true, nu: 4, nv: 7 }).rotateX(-1.35).rotateY(i * 1.257), { at: [-0.027, 0.203, 0.017], turn: [0, 0, 0.1], hue: 0xf0ead2 })
    for (let i = 0; i < 5; i++) k.put(leafy(), petal(0.016, 0.0062, { cup: 0.8, curl: 0.3, tip: 0.9, nu: 3, nv: 5 }).rotateX(-1.25).rotateY(i * 1.257 + 0.6), { at: [-0.027, 0.2, 0.017], turn: [0, 0, 0.1], hue: 0x5f8a42 })
    return k.done()
  }
  const crystal = glass('vase', 0xdfeeea, 0.13, 3)
  const r = seeded(id === 'beans' ? 21 : 8)
  if (id === 'beans') {
    // Jam jar, string round its neck, scarlet bean flowers, and a note in crayon
    k.put(crystal, turned([[0, 0.001], [0.028, 0.001], [0.0335, 0.003], [0.0355, 0.008], [0.0355, 0.074], [0.0335, 0.083], [0.029, 0.09], [0.0285, 0.0925], [0.0302, 0.0938], [0.0302, 0.0962], [0.0286, 0.0972], [0.0302, 0.0988], [0.0302, 0.1035], [0.0288, 0.1055], [0.0268, 0.1052], [0.0262, 0.1035], [0.0266, 0.09], [0.0312, 0.0825], [0.0332, 0.074], [0.0332, 0.0085], [0.031, 0.0055], [0, 0.0055]], 64))
    k.put(vaseWater(), turned([[0, 0.0058], [0.0305, 0.006], [0.0328, 0.009], [0.0328, 0.0615], [0.0322, 0.0608], [0, 0.0606]], 48))
    const twine = std('twine', () => ({ color: 0xb08c58, roughness: 1, bumpMap: relief('twist', 64, twist, 3, 60), bumpScale: 1.2 }))
    for (const y of [0.0885, 0.0905]) k.put(twine, new T.TorusGeometry(0.0305, 0.0011, 6, 44).rotateX(PI / 2), { at: [0, y, 0] })
    for (const s of [-1, 1]) k.put(twine, swept([[0, 0.0895, 0.0315], [s * 0.012, 0.0975, 0.036], [s * 0.017, 0.091, 0.0375], [s * 0.005, 0.087, 0.0345], [0, 0.0895, 0.0325]], 0.001, { along: 26, around: 6 })), k.put(twine, swept([[0, 0.0895, 0.0325], [s * 0.006, 0.08, 0.037], [s * 0.01, 0.066, 0.0375]], 0.001, { along: 12, around: 6 }))
    for (let s = 0; s < 6; s++) {
      const a = s * 1.05 + 0.4,
        out = 0.035 + r() * 0.03,
        tall = 0.165 + r() * 0.07
      const foot = [-cos(a) * 0.02, 0.009, -sin(a) * 0.02],
        neck = [cos(a) * 0.012, 0.098, sin(a) * 0.012],
        head = [cos(a) * out, tall, sin(a) * out]
      k.put(leafy(), swept([foot, [0, 0.055, 0].map((v, i) => v + (i === 1 ? 0 : neck[i] * 0.3)), neck, [mix(neck[0], head[0], 0.6) + 0.004, mix(0.098, tall, 0.6), mix(neck[2], head[2], 0.6)], head], (t) => 0.0017 - 0.0006 * t, { along: 22, around: 6 }), { hue: 0x7aa04e })
      // Raceme: flowers climbing the last third, each a hood and two wings
      const n = 7
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1),
          p = [mix(neck[0], head[0], 0.45 + t * 0.58), mix(0.098, tall, 0.45 + t * 0.58), mix(neck[2], head[2], 0.45 + t * 0.58)],
          b = i * 2.4 + s,
          z = mix(0.0118, 0.0058, t)
        const o = { at: [p[0] + cos(b) * z * 0.75, p[1] + 0.002, p[2] + sin(b) * z * 0.75], turn: [0.05, PI / 2 - b, 0], order: 'YXZ' }
        const red = s % 3 !== 2,
          h1 = red ? blend(0xc22a1c, 0xe0502e, r()) : 0xf3e6dc,
          h2 = red ? 0xd8432c : 0xf6d3cf
        k.put(leafy(), swept([p, o.at], 0.0006, { along: 3, around: 5 }), { hue: 0x7aa04e })
        k.put(bloomMat(), petal(z * 0.95, z * 1.35, { cup: 0.55, curl: 1.5, round: true, nu: 5, nv: 6 }).rotateX(-0.6), { ...o, hue: h1 })
        for (const w of [-1, 1]) k.put(bloomMat(), petal(z * 0.95, z * 0.85, { cup: 0.7, curl: 0.5, round: true, nu: 4, nv: 5 }).rotateZ(w * 0.9).rotateY(w * 0.38), { ...o, hue: h2 })
        k.put(leafy(), ball(z * 0.2, 8, 6), { ...o, hue: 0x8aa858 })
      }
      if (s % 2 === 0) {
        const m = [mix(neck[0], head[0], 0.35), mix(0.098, tall, 0.35), mix(neck[2], head[2], 0.35)]
        for (const j of [-1, 0, 1]) leafOn(k, [m[0] + cos(a) * 0.004, m[1], m[2] + sin(a) * 0.004], PI / 2 - a + j * 1.15, 0.047, blend(0x4a7a30, 0x74a04a, r()), s * 5 + j, -0.8)
      }
    }
    k.put(page('crayon', 720, 500, (c, W, H) => {
      stock(c, W, H, '#f6f1e2', 5, 0.6)
      const o = { weight: 0.17, wobble: 2.4, slant: 0, soft: 0.82 }
      hand(c, 'FOR ROSA', W * 0.1, H * 0.29, 76, { ...o, ink: '#c23a2c' })
      hand(c, 'from all 7 of us', W * 0.08, H * 0.53, 47, { ...o, ink: '#2f6f3f', seed: 3 })
      hand(c, 'they are wonky', W * 0.08, H * 0.72, 43, { ...o, ink: '#2f55a0', seed: 5 })
      const tips = ['#c23a2c', '#e08a2c', '#e0c02c', '#2f8f4f', '#2f55a0', '#7a3aa0', '#c24a8a']
      tips.forEach((ink, i) => {
        const x = W * (0.12 + i * 0.125),
          y = H * (0.86 + 0.02 * sin(i * 2.3))
        c.strokeStyle = c.fillStyle = ink
        c.lineWidth = 8
        c.lineCap = 'round'
        c.beginPath(), c.arc(x, y - 18, 13, 0, TAU), c.stroke()
        rule(c, x, y - 4, x, y + 16, ink, 7), rule(c, x - 18, y - 2, x, y + 7, ink, 6), rule(c, x + 18, y - 3, x, y + 7, ink, 6), rule(c, x, y + 15, x - 11, y + 36, ink, 6), rule(c, x, y + 15, x + 11, y + 35, ink, 6)
      })
      creases(c, W, H, [], [0.5])
    }), sheet(0.098, 0.068, { down: [0.5], spring: 0.006, curl: 0.005, seed: 3, nx: 20, ny: 14 }), { at: [0.03, 0, 0.082], turn: [0, -0.22, 0] })
    k.put(plainPage('#f0ead8'), sheet(0.098, 0.068, { down: [0.5], spring: 0.006, curl: 0.005, seed: 3, nx: 20, ny: 14 }), { at: [0.03, 0, 0.082], turn: [0, -0.22, 0] })
    return k.done()
  }
  // One glass vase, two bunches
  k.put(crystal, turned([[0, 0.001], [0.03, 0.001], [0.0345, 0.003], [0.036, 0.008], [0.033, 0.045], [0.036, 0.09], [0.044, 0.128], [0.0455, 0.1355], [0.0445, 0.1372], [0.0428, 0.1355], [0.0412, 0.128], [0.0335, 0.09], [0.0305, 0.046], [0.0325, 0.0155], [0.029, 0.0125], [0, 0.0125]], 64, 2))
  k.put(vaseWater(), turned([[0, 0.013], [0.0285, 0.0133], [0.0318, 0.017], [0.0302, 0.046], [0.0326, 0.0885], [0.0332, 0.0935], [0.0322, 0.0926], [0, 0.0924]], 48))
  if (id === 'peas') {
    // Esther's own: daisies and whatever else was out, cut short and put in water
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4,
        out = 0.014 + 0.021 * Math.sqrt(i),
        at = [cos(a) * out, 0.225 - out * 0.55 + r() * 0.02, sin(a) * out],
        turn = [sin(a) * out * 7, 0, -cos(a) * out * 7],
        R = 0.017 + r() * 0.006,
        hue = [0xf6f1e4, 0xe9a0b0, 0xf6f1e4, 0xb9a2d8, 0xf0c64a][i % 5]
      stemTo(k, [-at[0] * 0.3, 0.016, -at[2] * 0.3], at, 0.0013, 0x5a7f3c)
      for (let p = 0; p < 11; p++) k.put(bloomMat(), petal(R, R * 0.4, { cup: 0.25, curl: 0.25, round: true, seed: i + p, nu: 3, nv: 5 }).rotateX(-0.2).rotateY((p / 11) * TAU), { at, turn, hue })
      k.put(leafy(), ball(R * 0.27, 12, 8), { at, turn, size: [1, 0.6, 1], hue: hue === 0xf0c64a ? 0x6b4a22 : 0xe6b030 })
      if (i % 2) leafOn(k, [at[0] * 0.8, at[1] - 0.045, at[2] * 0.8], a, 0.04, blend(0x3f6a34, 0x6f9a4c, r()), i, -0.5)
    }
    return k.done()
  }
  // Peter's standing order: florist's roses and eucalyptus in a square-shouldered vase, with the card
  const heads = [[0, 0.232, 0.004, 0.033], [0.052, 0.212, 0.024, 0.03], [-0.05, 0.214, 0.022, 0.03], [0.012, 0.202, 0.06, 0.029], [-0.03, 0.217, -0.046, 0.029], [0.04, 0.216, -0.042, 0.028]]
  heads.forEach(([x, y, z, R], i) => {
    stemTo(k, [-x * 0.42, 0.016, -z * 0.42], [x * 0.94, y - 0.01, z * 0.94], 0.0021, 0x5a7f3c)
    rose(k, [x, y, z], [x * 9, 1, z * 9], R, [0xefc4b4, 0xd98a86, 0xf4ecdc][i % 3], [0xe0967c, 0xb8524e, 0xe8d8a8][i % 3], i + 5, 0.92, [6, 7])
  })
  for (let s = 0; s < 6; s++) {
    // Eucalyptus: round grey leaves in pairs
    const a = s * 1.047 + 0.5,
      tip = [cos(a) * 0.095, 0.205 + r() * 0.045, sin(a) * 0.095],
      base = [cos(a) * 0.03, 0.132, sin(a) * 0.03]
    const c = new T.CatmullRomCurve3([new T.Vector3(-cos(a) * 0.014, 0.018, -sin(a) * 0.014), new T.Vector3(...base), new T.Vector3(mix(base[0], tip[0], 0.55), 0.186, mix(base[2], tip[2], 0.55)), new T.Vector3(...tip)])
    k.put(leafy(), swept(c.getPoints(8), (t) => 0.0014 - t * 0.0006, { along: 18, around: 5 }), { hue: 0x8a7a5a })
    for (let i = 0; i < 6; i++) {
      const p = c.getPoint(0.5 + i * 0.098)
      for (const sd of [-1, 1]) k.put(leafy(), petal(0.02 - i * 0.0014, 0.019 - i * 0.0014, { cup: 0.2, curl: -0.35, tip: 0.55, nu: 4, nv: 5 }), { at: p.toArray(), turn: [-0.35 + (i % 2) * 0.2, PI / 2 - a + sd * (1.1 + (i % 2) * 0.3), 0], order: 'YXZ', hue: blend(0x86a08c, 0xb0c0a8, r()) })
    }
  }
  // Card on its florist's fork
  k.put(phys('clearpick', { roughness: 0.15, transparent: true, opacity: 0.6 }), swept([[0, 0.05, 0.004], [0.02, 0.13, 0.028], [0.05, 0.222, 0.06]], 0.0013, { along: 8, around: 6 }))
  k.put(page('florist', 800, 540, (c, W, H) => {
    stock(c, W, H, '#fbf7ee', 5, 0.35)
    c.strokeStyle = '#b8935a'
    c.lineWidth = 4
    c.strokeRect(24, 24, W - 48, H - 48)
    // A neat hand, and not his
    hand(c, 'With love,', W * 0.5, H * 0.38, 62, { align: 'centre', ink: '#2c4a48', weight: 0.075, slant: 0.02, wobble: 0.35 })
    hand(c, 'Peter', W * 0.5, H * 0.66, 82, { align: 'centre', ink: '#2c4a48', weight: 0.075, slant: 0.02, wobble: 0.35 })
    print(c, 'Fernleigh Flowers  ·  every second Friday', W / 2, H * 0.87, 21, { font: SERIF, align: 'center', ink: '#8a6a3a' })
  }), box(0.058, 0.039, 0.0007, 0.0002, 1), { at: [0.051, 0.236, 0.0622], turn: [-0.12, 0.25, -0.07] })
  return k.done()
}
function candlesThing() {
  // Three brass sticks of different height, lit since seven
  const k = kit(0.2)
  const wax = once('mat:wax', () => new T.MeshPhysicalMaterial({ roughness: 0.48, clearcoat: 0.2, clearcoatRoughness: 0.4, sheen: 0.4, sheenColor: 0xffc890, emissive: 0xff9a4a, emissiveIntensity: 0.05, vertexColors: true }))
  const flame = once('mat:flame', () => {
    const m = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false })
    m.userData.clear = 4
    return m
  })
  for (const [i, [x, z, h, c]] of [[-0.052, 0.012, 0.128, 0.098], [0.004, -0.03, 0.172, 0.132], [0.054, 0.018, 0.086, 0.07]].entries()) {
    const o = { at: [x, 0, z] },
      t = h - 0.05
    k.put(brass(), turned([[0, 0.0012], [0.031, 0.0012], [0.0335, 0.0025], [0.034, 0.0048], [0.031, 0.0072], [0.023, 0.0105], [0.014, 0.0135], [0.0092, 0.018], [0.0078, 0.0235], [0.0115, 0.0275], [0.0118, 0.0305], [0.0078, 0.034], [0.0056, 0.0385], [0.005, 0.0385 + t * 0.3], [0.0074, 0.0385 + t * 0.45], [0.0074, 0.0385 + t * 0.52], [0.005, 0.0385 + t * 0.66], [0.0054, h - 0.022], [0.0088, h - 0.0185], [0.0165, h - 0.0165], [0.0182, h - 0.0152], [0.018, h - 0.0138], [0.0125, h - 0.0135], [0.0118, h - 0.0115], [0.0122, h - 0.001], [0.0132, h], [0.0112, h + 0.0006], [0.0104, h - 0.006], [0, h - 0.006]], 48), o)
    // Taper with a melted cup, and runs of wax that set on their way down
    const top = h + c
    const cs = turned([[0, h - 0.004], [0.0102, h - 0.004], [0.0102, h + 0.004], [0.0096, h + c * 0.5], [0.0092, top - 0.004], [0.0089, top - 0.0008], [0.0078, top + 0.0003], [0.006, top - 0.0016], [0, top - 0.0026]], 40, 3)
    bend(cs, (p) => { const a = atan2(p.x, p.z); if (p.y > top - 0.006) p.y += 0.0014 * noise(a * 1.4 + i * 5, 2) })
    k.put(wax, tone(cs, (x, y) => blend(0xefe2c6, 0xffe6b0, step(top - 0.03, top, y))), o)
    for (let j = 0; j < 4; j++) {
      const a = i * 2 + j * 1.7,
        l = 0.012 + ((j * 7 + i * 3) % 5) * 0.0075,
        R = 0.0094
      k.put(wax, swept([[cos(a) * R * 0.86, top - 0.0002, sin(a) * R * 0.86], [cos(a) * R, top - 0.004, sin(a) * R], [cos(a + 0.03) * (R + 0.0002), top - l * 0.6, sin(a + 0.03) * (R + 0.0002)], [cos(a) * (R + 0.0005), top - l, sin(a) * (R + 0.0005)]], (t) => 0.0013 + 0.0011 * step(0.7, 0.96, t), { along: 14, around: 8 }), { ...o, hue: 0xf6e8c8 })
      k.put(wax, ball(0.0024, 12, 8), { at: [x + cos(a) * (R + 0.0005), top - l, z + sin(a) * (R + 0.0005)], size: [0.95, 1.25, 0.95], hue: 0xf6e8c8 })
    }
    k.put(wax, turned([[0, h + 0.0022], [0.0112, h + 0.0021], [0.0122, h + 0.0009], [0.0118, h]].reverse(), 26), { ...o, hue: 0xefe2c6 })
    k.put(matte(), swept([[0, top - 0.003, 0], [0.0003, top + 0.004, 0], [0.0018, top + 0.0082, 0.0004]], 0.0008, { along: 8, around: 6 }), { ...o, hue: 0x1a1210 })
    const F = 0.034
    const fl = turned([[0, 0], [0.0024, 0.0016], [0.0042, 0.006], [0.0045, 0.0105], [0.0036, 0.0175], [0.002, 0.0255], [0.0007, 0.0315], [0, F]], 20, 3)
    bend(fl, (p) => { p.x += (p.y / F) ** 2 * 0.0022 * (i - 1) })
    k.put(flame, tone(fl, (_, y) => { const t = y / F; return t < 0.16 ? blend(0x4a6ad0, 0xffb648, t / 0.16) : blend(0xffe9a8, 0xff9c34, step(0.35, 1, t)) }), { at: [x + 0.0012, top + 0.0045, z] })
  }
  return k.done()
}

// ---------- every make ----------
// ---------- things of the places after the crossing that stand for one person ----------
/** A tumbler of lemonade, a slice of lemon in it. */
function lemonadeThing() {
  const k = kit(0.3)
  k.put(glass('tumbler', 0xe6f0ee, 0.12, 4), turned([[0, 0.002], [0.027, 0.002], [0.0295, 0.004], [0.0345, 0.118], [0.0338, 0.119], [0.0325, 0.118], [0.0282, 0.012], [0, 0.011]], 56))
  k.put(phys('lemonade', { roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.86, side: T.DoubleSide }), tone(turned([[0, 0.0125], [0.0276, 0.0135], [0.0318, 0.094], [0, 0.094]], 48), (x, y) => blend(0xb98412, 0xdcb23c, step(0.01, 0.095, y))))
  k.put(matte(), new T.CylinderGeometry(0.024, 0.024, 0.0045, 40), { at: [0.004, 0.1, 0.002], turn: [0.34, 0, 0.2], hue: 0xd9a81c })
  k.put(matte(), new T.CylinderGeometry(0.0205, 0.0205, 0.0049, 40), { at: [0.004, 0.1, 0.002], turn: [0.34, 0, 0.2], hue: 0xe8cf6a })
  return k.done()
}
/** An earthenware jug, white inside, with a blue band. */
function jugThing() {
  const k = kit(-0.6)
  const wall = [[0, 0.002], [0.046, 0.002], [0.05, 0.006], [0.064, 0.05], [0.067, 0.082], [0.058, 0.128], [0.044, 0.158], [0.043, 0.176], [0.05, 0.196], [0.047, 0.1975], [0.04, 0.177], [0.041, 0.157], [0.054, 0.127], [0.062, 0.082], [0.045, 0.012], [0, 0.01]]
  // The lip is drawn out to one side by a thumb.
  k.put(glaze(), tone(bend(turned(wall, 72, 4), (p) => { const out = step(0.165, 0.197, p.y) * max(0, cos(Math.atan2(p.x, p.z))) ** 6; (p.z += 0.02 * out), (p.y += 0.006 * out) }), (x, y) => (y > 0.1 && y < 0.112 || y > 0.118 && y < 0.121 ? rgb(0x2f5f9a) : rgb(0xeee4cf))))
  k.put(glaze(), swept([[0, 0.172, -0.043], [0, 0.182, -0.08], [0, 0.14, -0.102], [0, 0.085, -0.088], [0, 0.066, -0.063]], (t) => 0.0078 - 0.002 * sin(PI * t), { along: 40, around: 14, flat: 1.5 }), { hue: 0xeee4cf })
  return k.done()
}
/** One plate, with a slice of cake that somebody carried home. */
function plateThing() {
  const k = kit(0.4)
  k.put(glaze(), tone(turned([[0, 0.003], [0.062, 0.003], [0.078, 0.007], [0.112, 0.018], [0.1158, 0.0206], [0.111, 0.0206], [0.079, 0.0095], [0.062, 0.0056], [0, 0.0056]], 72), (x, y, z) => { const r = Math.hypot(x, z); return rgb(r > 0.104 && r < 0.109 ? 0x8a3f5a : 0xf2ece0) }))
  const slice = (r, h) => { const s = new T.Shape(); s.moveTo(0, 0), s.absarc(0, 0, r, 0, 0.62), s.lineTo(0, 0); return slab(s, h, 0.0012, 2, 16).rotateX(-PI / 2) }
  for (const [y, h, r, hue] of [[0.006, 0.017, 0.078, 0xdba65c], [0.023, 0.005, 0.0772, 0xa8344a], [0.028, 0.016, 0.078, 0xdba65c], [0.044, 0.007, 0.0785, 0xfbf5e8]]) k.put(matte(), slice(r, h), { at: [-0.036, y, 0.016], hue })
  k.put(matte(), new T.SphereGeometry(0.0075, 20, 16), { at: [0.019, 0.0565, 0.002], hue: 0xa81f34 })
  return k.done()
}
/** A cushion, plump, with a dent on one side where a head has been. */
function cushionThing() {
  const k = kit(0.35), fat = (x, z) => 0.05 * ((1 - abs(x) ** 3.4) * (1 - abs(z) ** 3.4)) ** 0.55
  const linen = cloth('cushion', 'linen', { map: weave('cushion', '#e4dcef', (c, w) => { for (let i = 0; i < 9; i++) (c.fillStyle = 'rgba(112,96,158,.55)'), c.fillRect(((i + 0.5) * w) / 9, 0, w / 60, w) }), u: 2 })
  for (const side of [1, -1]) k.put(linen, skin((u, v) => { const a = u * 2 - 1, b = (side > 0 ? v : 1 - v) * 2 - 1, pull = 1 - 0.07 * (1 - abs(a) ** 2) * abs(b) ** 6, pinch = 1 - 0.07 * (1 - abs(b) ** 2) * abs(a) ** 6; return [a * 0.15 * pinch, 0.052 + side * fat(a, b) * (side > 0 ? 1 - 0.34 * exp(-(a * a + b * b) * 5) : 1), b * 0.15 * pull] }, 36, 36))
  return k.done()
}
/** A fence board, short enough to carry, its two nails still in it. */
function boardThing() {
  const k = kit(0.5), grain = photo('fence board', 'oak', { u: 1, v: 0.4, tint: 0xb7aa98, rough: 0.95 })
  k.put(grain, bend(new T.BoxGeometry(0.36, 0.018, 0.085, 40, 2, 8), (p) => { (p.y += 0.0014 * sin(p.x * 31 + p.z * 60) + 0.011), (p.z += 0.0012 * sin(p.x * 47)), (p.x += abs(p.x) > 0.17 ? 0.005 * sin(p.z * 160) : 0) }, false))
  for (const z of [-0.022, 0.023]) k.put(dullSteel(), new T.CylinderGeometry(0.0042, 0.0042, 0.003, 16), { at: [0.148, 0.0215, z], hue: 0x8a7a6c }), k.put(dullSteel(), new T.CylinderGeometry(0.0014, 0.0008, 0.024, 10), { at: [0.148, -0.0, z], turn: [0.16, 0, 0.1], hue: 0x9a8a7a })
  return k.done()
}
/** A small wooden radio: cloth front, a lit dial, two knobs. */
function radioThing() {
  const k = kit(0.35), body = new T.Shape()
  const [w, h, r] = [0.2, 0.125, 0.026]
  body.moveTo(-w / 2, 0.004), body.lineTo(w / 2, 0.004), body.lineTo(w / 2, h - r), body.absarc(w / 2 - r, h - r, r, 0, PI / 2), body.lineTo(-w / 2 + r, h), body.absarc(-w / 2 + r, h - r, r, PI / 2, PI), body.lineTo(-w / 2, 0.004)
  k.put(varnish('radio', 0xa8703c, 1.2), slab(body, 0.08, 0.003, 3, 14).translate(0, 0, -0.04))
  k.put(cloth('radio front', 'linen', { map: weave('radio front', '#c9b48a'), u: 3 }), new T.PlaneGeometry(0.095, 0.082), { at: [-0.038, 0.064, 0.0405] })
  const dial = once('mat:radio dial', () => { const map = drawn('radio dial', 512, 512, (c, q) => { c.fillStyle = '#f6e6b8', c.fillRect(0, 0, q, q); for (let i = 0; i <= 20; i++) { const a = PI * (0.85 + (i / 20) * 1.3), l = i % 5 ? 0.38 : 0.34; rule(c, q / 2 + cos(a) * l * q, q / 2 + sin(a) * l * q, q / 2 + cos(a) * 0.43 * q, q / 2 + sin(a) * 0.43 * q, '#4a3524', i % 5 ? 4 : 9) } rule(c, q / 2, q / 2, q * 0.66, q * 0.2, '#b0352c', 9) }); return new T.MeshStandardMaterial({ map, emissive: 0xffc46a, emissiveMap: map, emissiveIntensity: 0.55, roughness: 0.4 }) })
  k.put(dial, new T.CircleGeometry(0.026, 48), { at: [0.055, 0.082, 0.0408] })
  k.put(brass(), new T.TorusGeometry(0.0268, 0.0018, 10, 56), { at: [0.055, 0.082, 0.041] })
  for (const x of [0.036, 0.074]) k.put(plastic(), new T.CylinderGeometry(0.0095, 0.0105, 0.012, 28).rotateX(PI / 2), { at: [x, 0.032, 0.046], hue: 0xe8dcc0 })
  for (const x of [-0.08, 0.08]) for (const z of [-0.028, 0.028]) k.put(matte(), new T.CylinderGeometry(0.006, 0.006, 0.006, 14), { at: [x, 0.003, z], hue: 0x2c241e })
  return k.done()
}
/** A child's horse, in crayon. It could also be a table. */
function drawingThing({ worn }) {
  const k = kit(0.2)
  lay(k, page('horse' + !!worn, 900, 660, (c, W, H) => {
    stock(c, W, H, '#f6f0e0', 4, 0.7)
    const r = seeded(12), draw = (ink, wide, ...pts) => { for (let n = 0; n < 4; n++) { c.strokeStyle = ink, c.lineWidth = wide * (0.5 + r() * 0.5), c.globalAlpha = 0.55, c.lineCap = c.lineJoin = 'round', c.beginPath(), pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo']((x + (r() - 0.5) * 0.012) * W, (y + (r() - 0.5) * 0.012) * H)), c.stroke() } c.globalAlpha = 1 }
    for (let i = 0; i < 26; i++) draw('#7fae4e', 9, [i / 26 + 0.02, 0.9], [i / 26 + 0.03, 0.81 + r() * 0.04])
    draw('#e6b52e', 16, ...Array.from({ length: 15 }, (_, i) => [0.87 + 0.05 * cos(i / 2.2), 0.14 + 0.07 * sin(i / 2.2)]))
    for (let i = 0; i < 9; i++) draw('#b5713a', 22, [0.27, 0.4 + i * 0.022], [0.67, 0.39 + i * 0.022])
    draw('#6b3d1c', 10, [0.26, 0.39], [0.68, 0.38], [0.68, 0.6], [0.27, 0.6], [0.26, 0.39])
    for (const x of [0.3, 0.38, 0.45, 0.58, 0.65]) draw('#6b3d1c', 13, [x, 0.6], [x + 0.01, 0.83]) // five legs, to be sure
    draw('#6b3d1c', 12, [0.66, 0.42], [0.75, 0.2], [0.86, 0.27], [0.84, 0.35], [0.76, 0.33], [0.7, 0.5])
    draw('#6b3d1c', 9, [0.75, 0.2], [0.75, 0.12], [0.78, 0.19]), draw('#2b2320', 12, [0.785, 0.245], [0.79, 0.25])
    for (let i = 0; i < 8; i++) draw('#3f2a1c', 8, [0.74 - i * 0.011, 0.21 + i * 0.03], [0.69 - i * 0.009, 0.2 + i * 0.03])
    for (let i = 0; i < 4; i++) draw('#3f2a1c', 9, [0.26, 0.42], [0.17 + i * 0.012, 0.6 + i * 0.02])
    creases(c, W, H, [0.5], [0.5])
  }), 0.26, 0.19, { across: [0.5], down: [0.5], seed: 5, spring: 0.008, curl: 0.012 }, {}, plainPage('#f6f0e0'))
  return k.done()
}
/** A pot left on a step, a cloth round the lid. */
function potThing() {
  const k = kit(0.5)
  k.put(glaze(), tone(turned([[0, 0.002], [0.098, 0.002], [0.108, 0.012], [0.112, 0.11], [0.118, 0.116], [0.114, 0.12], [0, 0.12]], 64), () => rgb(0x9a4a34)))
  for (const s of [-1, 1]) k.put(glaze(), swept([[s * 0.108, 0.088, -0.03], [s * 0.142, 0.094, -0.018], [s * 0.142, 0.094, 0.018], [s * 0.108, 0.088, 0.03]], 0.0075, { along: 24, around: 12 }), { hue: 0x9a4a34 })
  // The cloth is drawn over the lid and knotted on top, two ears standing up.
  const check = cloth('pot cloth', 'linen', { map: weave('pot cloth', '#f0ead9', (c, w) => { for (let i = 0; i < 12; i += 2) (c.fillStyle = 'rgba(58,98,150,.5)'), c.fillRect((i * w) / 12, 0, w / 12, w), c.fillRect(0, (i * w) / 12, w, w / 12) }), u: 2 })
  k.put(check, skin((u, v) => { const a = u * TAU, d = v * 0.128, fall = step(0.1, 0.128, d); return [cos(a) * (d - 0.004 * fall), 0.158 - 0.03 * (v * v) - (0.045 + 0.014 * sin(a * 7)) * fall, sin(a) * (d - 0.004 * fall)] }, 84, 20))
  for (const s of [-1, 1]) k.put(check, swept([[0, 0.156, 0], [s * 0.022, 0.182, 0.004], [s * 0.052, 0.188, 0.012]], (t) => 0.006 + 0.013 * sin(PI * min(1, t * 0.85 + 0.1)), { along: 20, around: 12, flat: 0.45 }))
  k.put(check, new T.SphereGeometry(0.0135, 20, 16), { at: [0, 0.163, 0] })
  return k.done()
}
/** Two sticks, red cloth, a tail with bows. It stands on its lower point. */
function kiteThing() {
  const k = kit(0), bow = (t) => 0.035 * sin(t * PI)
  const sail = once('mat:kite', () => cloth('kitecloth', 'linen', { u: 0.5, v: 0.5, tint: 0xffffff }))
  const g = new T.BufferGeometry(), P = [[0, 0.72], [0.27, 0.46], [0, 0], [-0.27, 0.46]], at = [], uv = [], hue = []
  for (const [i, j] of [[0, 1], [1, 2], [2, 3], [3, 0]]) for (const [x, y] of [[0, 0.46], P[i], P[j]]) at.push(x, y, x ? -bow(0.5) : 0), uv.push(x, y), hue.push(...new T.Color(i % 2 ? 0xc8402f : 0xe2a33a).toArray())
  g.setAttribute('position', new T.Float32BufferAttribute(at, 3)), g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)), g.setAttribute('color', new T.Float32BufferAttribute(hue, 3)), g.computeVertexNormals()
  k.put(sail, g)
  k.put(matte(), new T.CylinderGeometry(0.004, 0.004, 0.74, 8), { at: [0, 0.36, 0.006], hue: 0xc79a62 })
  k.put(matte(), new T.CylinderGeometry(0.0035, 0.0035, 0.54, 8), { at: [0, 0.46, 0.008], turn: [0, 0, PI / 2], hue: 0xc79a62 })
  const tail = new T.CatmullRomCurve3([[0, 0, 0], [0.05, -0.1, 0.02], [-0.03, -0.22, 0.03], [0.05, -0.34, 0.01], [0, -0.46, 0.02]].map((p) => new T.Vector3(...p)))
  k.put(matte(), new T.TubeGeometry(tail, 40, 0.0016, 6), { hue: 0xe9dfc6 })
  for (let i = 1; i < 5; i++) for (const s of [-1, 1]) k.put(matte(), new T.ConeGeometry(0.018, 0.045, 10), { at: tail.getPoint(i / 4.2).add(new T.Vector3(s * 0.022, 0, 0)).toArray(), turn: [0, 0, s * PI / 2], size: [1, 1, 0.35], hue: i % 2 ? 0x3f73a8 : 0xe2a33a })
  return k.done()
}
/** An open cardboard box with a stapler in it, the kind one is given on a last day. */
function cartonThing() {
  const k = kit(0), card = 0xb98d5c, side = (w, h, at, turn = [0, 0, 0]) => k.put(matte(), new RoundedBoxGeometry(w, h, 0.005, 2, 0.002), { at, turn, hue: card })
  k.put(matte(), new RoundedBoxGeometry(0.34, 0.005, 0.25, 2, 0.002), { at: [0, 0.003, 0], hue: 0xa67c4e })
  for (const s of [-1, 1]) side(0.34, 0.2, [0, 0.1, s * 0.125]), side(0.25, 0.2, [s * 0.17, 0.1, 0], [0, PI / 2, 0]), side(0.34, 0.09, [0, 0.183, s * 0.165], [s * 1.95, 0, 0]), k.put(matte(), new RoundedBoxGeometry(0.09, 0.005, 0.25, 2, 0.002), { at: [s * 0.21, 0.185, 0], turn: [0, 0, -s * 0.4], hue: card })
  k.put(gloss(), new RoundedBoxGeometry(0.15, 0.022, 0.034, 4, 0.009), { at: [-0.06, 0.12, 0.06], turn: [0, 0.4, 0.3], hue: 0x23272b })
  k.put(gloss(), new RoundedBoxGeometry(0.14, 0.02, 0.032, 4, 0.009), { at: [-0.055, 0.145, 0.06], turn: [0, 0.4, 0.42], hue: 0x9d2f2a })
  return k.done()
}
/** One sock, on the floor, where one looks last. */
function sockThing() {
  const k = kit(0.5), wool = cloth('sock', 'wool', { u: 0.12, v: 0.12, tint: 0xffffff })
  const way = new T.CatmullRomCurve3([[-0.09, 0.022, -0.05], [-0.02, 0.024, -0.02], [0.035, 0.026, 0.01], [0.05, 0.024, 0.06], [0.045, 0.02, 0.1]].map((p) => new T.Vector3(...p)))
  k.put(wool, tone(new T.TubeGeometry(way, 60, 0.036, 20), (x, y, z) => rgb(z > 0.082 || (x < -0.06) ? 0xd9a441 : 0x3d5a80)), { size: [1, 0.55, 1] })
  k.put(wool, new T.SphereGeometry(0.036, 20, 14), { at: [0.045, 0.011, 0.1], size: [1, 0.55, 0.9], hue: 0xd9a441 })
  return k.done()
}
/** A cat that has been asleep since breakfast. */
function catThing() {
  const k = kit(0.3), coat = cloth('cat', 'wool', { u: 0.25, v: 0.25, tint: 0xffffff }),
    stripes = (g) => tone(g, (x, y, z) => { const s = sin(Math.atan2(z, x) * 13 + y * 20); return rgb(y < 0.03 ? 0xe7d6bd : s > 0.45 ? 0x8a5a34 : 0xc08a55) })
  const back = new T.CatmullRomCurve3(Array.from({ length: 12 }, (_, i) => { const a = 0.5 + i * 0.42; return new T.Vector3(0.105 * cos(a), 0.062, 0.085 * sin(a)) }))
  const body = new T.TubeGeometry(back, 80, 0.066, 24), p = body.attributes.position
  for (let i = 0; i < p.count; i++) { const v = Math.floor(i / 25) / 80, c = back.getPoint(v), r = 0.62 + 0.42 * sin(PI * min(1, 0.12 + v * 0.95)); p.setXYZ(i, c.x + (p.getX(i) - c.x) * r, max(0.002, c.y + (p.getY(i) - c.y) * r), c.z + (p.getZ(i) - c.z) * r) }
  body.computeVertexNormals()
  k.put(coat, stripes(body))
  k.put(coat, stripes(new T.SphereGeometry(0.075, 24, 16)), { at: [-0.02, 0.045, -0.005], size: [1.1, 0.7, 1] })
  const h = back.getPoint(0)
  k.put(coat, new T.SphereGeometry(0.046, 28, 20), { at: [h.x - 0.004, 0.066, h.z + 0.028], size: [1.05, 0.88, 1], hue: 0xc08a55 })
  k.put(coat, new T.SphereGeometry(0.021, 20, 14), { at: [h.x + 0.014, 0.053, h.z + 0.064], size: [1.2, 0.75, 1], hue: 0xe7d6bd })
  for (const s of [-1, 1]) {
    k.put(coat, new T.ConeGeometry(0.019, 0.036, 14), { at: [h.x + s * 0.027, 0.108, h.z + 0.022], turn: [-0.15, 0, -s * 0.3], size: [1, 1, 0.5], hue: 0x9a6a3e })
    k.put(matte(), new T.TorusGeometry(0.0085, 0.0013, 8, 18, PI), { at: [h.x + 0.006 + s * 0.019, 0.071, h.z + 0.069], turn: [0.1, s * 0.35, PI], hue: 0x3a2618 })
  }
  k.put(gloss(), new T.SphereGeometry(0.0045, 12, 10), { at: [h.x + 0.017, 0.06, h.z + 0.081], hue: 0xb5706a })
  const tail = new T.CatmullRomCurve3([[-0.03, 0.03, -0.14], [0.06, 0.022, -0.155], [0.14, 0.02, -0.08], [0.175, 0.02, 0.02], [0.15, 0.022, 0.1]].map((q) => new T.Vector3(...q)))
  k.put(coat, tone(new T.TubeGeometry(tail, 50, 0.018, 14), (x, y, z) => rgb(sin((x + z) * 90) > 0.3 ? 0x8a5a34 : 0xc08a55)))
  k.put(coat, new T.SphereGeometry(0.018, 14, 10), { at: [0.15, 0.022, 0.1], hue: 0x8a5a34 })
  return k.done()
}
/** The top of a flight of stairs: a newel post, a rail that goes down, and what holds it. */
function railThing() {
  const k = kit(0), oak = 0x8d6238
  k.put(gloss(), new RoundedBoxGeometry(0.085, 1.08, 0.085, 4, 0.01), { at: [0, 0.54, 0], hue: oak })
  k.put(gloss(), new T.SphereGeometry(0.058, 28, 20), { at: [0, 1.13, 0], hue: oak })
  k.put(gloss(), new RoundedBoxGeometry(1.5, 0.05, 0.065, 5, 0.022), { at: [0.75, 0.98, 0], hue: oak })
  for (let i = 1; i < 11; i++) k.put(gloss(), new T.CylinderGeometry(0.013, 0.016, 0.96, 14), { at: [i * 0.14, 0.48, 0], hue: 0xe9e0cf })
  return k.done()
}
/** A plain plate. */
function dishThing() {
  const k = kit(0)
  k.put(glaze(), turned([[0, 0.003], [0.062, 0.003], [0.078, 0.007], [0.112, 0.018], [0.1158, 0.0206], [0.111, 0.0206], [0.079, 0.0095], [0.062, 0.0056], [0, 0.0056]], 72), { hue: 0xf0eadf })
  return k.done()
}
/** A fence board, long enough for two. */
function plankThing() {
  const k = kit(0)
  k.put(cloth('plankwood', 'plank', { u: 0.6, v: 0.6, tint: 0xffffff }), new RoundedBoxGeometry(2.3, 0.145, 0.024, 3, 0.004), { hue: 0xc8a272 })
  return k.done()
}
/** Half blue, half pink, and round at the corner that is used. */
function eraserThing() {
  const k = kit(0.4)
  k.put(matte(), new RoundedBoxGeometry(0.03, 0.013, 0.022, 4, 0.004), { at: [-0.013, 0.0065, 0], hue: 0x4d7fb0 })
  k.put(matte(), new RoundedBoxGeometry(0.034, 0.013, 0.022, 6, 0.006), { at: [0.013, 0.0065, 0], hue: 0xd98a86 })
  return k.done()
}
/** A bowl that rings: beaten bronze, darker where hands have not been, and the wood it is struck with. */
function bowlThing() {
  const k = kit(0.2), bronze = once('mat:bowlbronze', () => new T.MeshPhysicalMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.34, side: T.DoubleSide }))
  k.put(bronze, tone(turned([[0, 0.022], [0.05, 0.022], [0.088, 0.038], [0.112, 0.073], [0.118, 0.112], [0.1165, 0.1155], [0.113, 0.112], [0.107, 0.074], [0.084, 0.042], [0.05, 0.027], [0, 0.027]], 96), (x, y, z) => rgb(sin(Math.atan2(z, x) * 23 + y * 140) * sin(y * 260) > 0.45 ? 0xc79a52 : 0xa9793a)))
  k.put(cloth('bowlcushion', 'linen', { u: 0.2, v: 0.2, tint: 0xffffff }), new T.TorusGeometry(0.066, 0.02, 18, 60).rotateX(PI / 2), { at: [0, 0.008, 0], size: [1, 0.7, 1], hue: 0x5f7f92 })
  k.put(matte(), new T.CylinderGeometry(0.0085, 0.011, 0.19, 18), { at: [0.03, 0.11, 0.01], turn: [0.25, 0.4, 1.25], hue: 0x7a4c2a })
  return k.done()
}
/** A white sheet held open by two people, one at each end, with a dip in the middle for whoever is tired. */
function sheetThing() {
  const k = kit(0), g = new T.PlaneGeometry(1.12, 0.62, 56, 32).rotateX(-PI / 2), p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / 0.56, z = p.getZ(i) / 0.31, gather = 0.52 + 0.48 * Math.max(0, 1 - x * x) ** 0.6
    p.setXYZ(i, p.getX(i), -0.17 * (1 - x * x) * (1 - 0.35 * z * z) + 0.012 * sin(z * 9 + x * 2) * x * x, p.getZ(i) * gather)
  }
  g.computeVertexNormals()
  k.put(cloth('sheet', 'linen', { u: 0.5, v: 0.5, tint: 0xffffff }), g, { hue: 0xf4f1ea })
  return k.done()
}
/** A paper packet of seeds, lying flat: which flower is on it goes by its name. */
function seedsThing({ id }) {
  const k = kit(0), i = 'ABC'.indexOf(id.at(-1)), w = 0.115, d = 0.162
  const [name, ground, ink] = [['SWEET PEA', '#c8d8cc', '#4a2a50'], ['MARIGOLD', '#f2dfae', '#7a3410'], ['CORNFLOWER', '#dbe4ef', '#23386b']][max(0, i)]
  k.put(page('seeds' + i, 512, 720, (c, W, H) => {
    stock(c, W, H, '#efe4c8', 4, 1)
    c.fillStyle = ground
    c.fillRect(W * 0.08, H * 0.2, W * 0.84, H * 0.62)
    for (let n = 0; n < 5; n++) sprig(c, W * (0.22 + n * 0.14), H * (0.53 + (n % 2) * 0.06), 190, '#5d7f4a', [['#c66a86', '#8a6ab0', '#f0dfe4'], ['#e88a1e', '#f0b030', '#c95a18'], ['#3f62b8', '#5b82d6', '#2e4690']][max(0, i)][n % 3], (n - 2) * 0.14)
    hand(c, name, W * 0.5, H * 0.14, 54, { ink, align: 'centre', weight: 0.12, soft: 1 }), (c.fillStyle = 'rgba(239,228,200,.72)'), c.fillRect(W * 0.1, H * 0.08, W * 0.8, H * 0.09) // years in the sun: nobody can read it any more
  }), bend(sheet(w, d, { curl: 0.002, wave: 0.0005, nx: 14, ny: 18 }), (p) => (p.y += 0.003 + 0.004 * cos((p.x / w) * PI) * cos((p.z / d) * PI)), false))
  k.put(matte(), box(w, 0.0026, d, 0.001), { at: [0, 0.0014, 0], hue: 0xe2d6b8 })
  return k.done()
}
/** A white foxglove, in flower: bells down one side of the stem, the lowest the widest, buds at the tip, leaves at the foot. */
function foxgloveThing() {
  const k = kit(0), green = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: T.DoubleSide }), white = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: T.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.1 }), r = seeded(17)
  k.put(green, swept([[0, 0, 0], [0.01, 0.35, 0], [0, 0.7, 0.01], [0.03, 1.0, 0.01]], (t) => 0.008 - 0.005 * t, { along: 30, around: 8 }), { hue: 0x7c9a58 })
  const bell = new T.LatheGeometry([[0.004, 0], [0.011, 0.006], [0.015, 0.024], [0.017, 0.042], [0.023, 0.055], [0.027, 0.058]].map((p) => new T.Vector2(...p)), 18)
  for (let i = 0; i < 30; i++) {
    const t = i / 29, y = 0.42 + 0.52 * t, a = 0.3 + (i % 3 - 1) * 1.0 + (r() - 0.5) * 0.5, s = t > 0.8 ? 0.35 : 1.25 - 0.7 * t
    k.put(white, bell.clone(), { at: [0.012 * cos(a), y, 0.012 * sin(a)], turn: [0, -a, -2.05 - 0.25 * (1 - t)], order: 'YXZ', size: s, hue: t > 0.8 ? 0xd9e6c0 : 0xffffff })
  }
  for (let i = 0; i < 9; i++) k.put(green, petal(0.2 - 0.008 * i, 0.07, { curl: 1.1, cup: 0.3, tip: 0.9, ruffle: 0.25, seed: i }), { at: [0, 0.03 + 0.03 * i, 0], turn: [-0.75, i * 2.4, 0], order: 'YXZ', hue: i % 2 ? 0x5f8446 : 0x6f9352 })
  return k.done()
}
const MAKES = { foxglove: foxgloveThing, seeds: seedsThing, sheet: sheetThing, bowl: bowlThing, dish: dishThing, kite: kiteThing, carton: cartonThing, sock: sockThing, cat: catThing, rail: railThing, plank: plankThing, eraser: eraserThing, coat: coatThing, cup: cupThing, plates: platesThing, cloth: clothThing, paper: paperThing, phone: phoneThing, mobile: mobileThing, watch: watchThing, plaque: plaqueThing, box: boxThing, guitar: guitarThing, metronome: metronomeThing, mop: mopThing, bread: breadThing, tag: tagThing, keys: keysThing, trowel: trowelThing, gavel: gavelThing, book: bookThing, remote: remoteThing, photo: photoThing, vase: vaseThing, lemonade: lemonadeThing, jug: jugThing, plate: plateThing, cushion: cushionThing, board: boardThing, radio: radioThing, drawing: drawingThing, pot: potThing }
export function keepsake(make, thing = {}) {
  const it = { id: make, label: '', text: '', ...thing, ...thing.drawn } // what is carried on keeps the look it had where it came from
  return (MAKES[make] ?? boxThing)(it)
}

