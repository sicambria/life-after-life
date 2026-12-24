import * as T from 'three'
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { models } from '../base.js'
import { surface } from '../shared/store.js'
import { figure } from '../shared/figure.js'
import { bakeCrust, gavelBlock, guitarCase, keepsake } from './keepsakes.js'
import { fixture, doorLeaf, DRESSING } from './fixtures.js'
import { openingsIn, passage, planned, standing, taken, wallwork } from './walls.js'
import { skyDome, outdoor, ground, backdrop } from './outdoors.js'

// [INVENTED] Places for the life glimpses. A scene is data (presets.js); this file builds its shell,
// light and people, and asks keepsakes.js, fixtures.js and outdoors.js for everything that stands in it.
// Call loadSet() and loadCast() before buildSet().
const plane = new T.PlaneGeometry(),
  { PI, abs, sin, cos, max } = Math
// Sun direction [x, y] from the window side, sun gain, sky gain, lamp gain.
const SKY = {
  day: { sun: [3.4, 5.6], power: 3.4, sky: 1, lamp: 0.3, key: 0.2 },
  dawn: { sun: [2.6, 2.1], power: 3.0, sky: 0.62, lamp: 0.45, key: 0.18 },
  dusk: { sun: [2.9, 2.0], power: 3.2, sky: 0.5, lamp: 0.55, key: 0.16 },
  night: { sun: [2.4, 5.2], power: 0.5, sky: 0.05, lamp: 0.8, key: 0.1 },
}
export const tall = (age) => (age < 0.1 ? 1.16 : age < 0.15 ? 1.34 : undefined)
let areaReady = false

/** Builds a place a piece at a time; yields a label after each piece. Returns the finished set. */
export function* buildSet(desc, options) {
  const scene = new T.Scene(),
    cast = []
  let whole = false
  try {
    const made = yield* raise(scene, cast, desc, options)
    whole = true
    return made
  } finally {
    // Let go of half-way: whatever stood there already is freed too.
    if (!whole) clear(scene, cast)
  }
}
function clear(scene, cast) {
  for (const p of cast) p.figure.dispose()
  const drop = (o) => {
    if (o.userData.shared) return
    if (o.isMesh && o.geometry !== plane) o.geometry.dispose()
    if (o.isLight) o.dispose?.()
    o.children.forEach(drop)
  }
  drop(scene)
  scene.environment = null
}
function* raise(scene, cast, desc, { gentle = false, life = '' } = {}) {
  if (!areaReady) RectAreaLightUniformsLib.init()
  areaReady = true
  const blockers = [],
    lamps = [],
    things = [],
    shadowed = [],
    beds = []
  const [w, d, h] = desc.size,
    outside = desc.kind === 'yard' || desc.kind === 'road',
    balcony = /balcony/i.test(desc.place),
    sky = SKY[desc.sky] ?? SKY.day,
    ctx = { kind: desc.kind, sky: desc.sky, size: desc.size, w, h, place: desc.place, life, home: desc.home, wall: desc.wall, floor: desc.floor, things: desc.things, way: desc.door, gentle }
  const add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, parent = scene) => {
    const m = new T.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.scale.set(sx, sy, sz)
    m.rotation.y = ry
    m.castShadow = m.receiveShadow = true
    parent.add(m)
    return m
  }
  // Light from outside, the sun's or the hall lamp's, is stopped by the outer face of a wall or ceiling. Three draws shadows from the far side of a solid, which for
  // these is the face inside the room: moulding and frames touching it were then lit straight through the wall.
  const shield = (m, lamps = true) => {
    m.onBeforeShadow = (r, o, c, light, g, depth) => (light.isOrthographicCamera || (lamps && (abs(light.position.x) > w / 2 || abs(light.position.z) > d / 2))) && (depth.side = T.FrontSide)
    return m
  }
  const bar = (mat, x, y, z, sx, sy, sz, parent = scene, r = 0.006) => add(new RoundedBoxGeometry(sx, sy, sz, 2, Math.min(r, sx / 3, sy / 3, sz / 3)), mat, x, y, z, 1, 1, 1, 0, parent)

  // ---------- sky and sun ----------
  const sunAt = outside ? new T.Vector3(7, desc.sky === 'day' ? 11 : 4.5, 8) : new T.Vector3(sky.sun[0], sky.sun[1], -6)
  const dome = skyDome({ sky: desc.sky, sun: sunAt.toArray(), colour: desc.light[0] })
  scene.add(dome.mesh)
  scene.background = dome.low.clone()
  yield 'sky'
  const view = backdrop(ctx)
  yield 'view'
  scene.add(view)
  scene.fog = new T.Fog(dome.low.clone(), ...(view.userData.fog ?? [30, 160]))
  if (outside) sunAt.copy(dome.sunDir).multiplyScalar(14)
  const hemi = outside ? new T.HemisphereLight({ day: 0x9fc4e8, dawn: 0xf2b890, dusk: 0xd9a08a, night: 0x5a6fae }[desc.sky], 0x6a6048, { day: 1.45, dawn: 1.3, dusk: 1.13, night: 0.57 }[desc.sky]) : new T.HemisphereLight(0xffffff, 0x8a7460, 0.04)
  scene.add(hemi)
  const sun = new T.DirectionalLight(desc.sky === 'night' ? 0xa9bfff : new T.Color(desc.light[0]).lerp(new T.Color(0xffffff), 0.25), desc.light[1] * (outside ? (desc.sky === 'night' ? 1 : 1.6) : sky.power))
  sun.position.copy(sunAt).multiplyScalar(outside ? 1.6 : 1.9)
  sun.target.position.set(0, 0, outside ? 0 : 0.4)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  const reach = max(w, d) * 0.62 + (outside ? 5 : 1.2)
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.5, far: 48 })
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.02
  sun.shadow.radius = 2.5
  scene.add(sun, sun.target)
  shadowed.push(sun)

  const castFrom = (l) => {
    l.castShadow = true
    l.shadow.mapSize.set(512, 512)
    l.shadow.camera.near = 0.06
    l.shadow.bias = -0.005
    l.shadow.normalBias = 0.045
    l.shadow.radius = 4
    shadowed.push(l)
  }
  const lamp = (x, y, z, { colour = 0xffc98a, power = 9, range = 9, key = false, pure = false } = {}) => {
    const l = new T.PointLight(new T.Color(colour).lerp(new T.Color(0xffffff), pure ? 0 : 0.22), power * sky.lamp, range, 2)
    l.position.set(x, y, z)
    scene.add(l)
    lamps.push(l)
    // One practical lamp per place throws real shadows; the rest are soft fill.
    if (key && shadowed.length < 2) castFrom(l)
    return l
  }
  const turned = (x, z, ry, dx, dz) => [x + dx * cos(ry) + dz * sin(ry), z - dx * sin(ry) + dz * cos(ry)]

  // ---------- shell ----------
  const walls = new T.Group()
  scene.add(walls)
  const trim = surface('oak', { plain: true, tint: 0xf1ebdf, rough: 0.75, u: 2, v: 0.3, normal: 0.3 })
  const clinical = /ward|hospital|care-home|clinic|staff room|visiting/i.test(desc.place),
    kitchen = /kitchen/i.test(desc.place)
  yield 'light'
  let floor
  if (balcony) floor = new T.Group()
  else if (outside) {
    floor = ground(desc.kind === 'road' ? 'asphalt' : desc.floor === 'turf' ? 'turf' : 'stone', w, d, { sky: desc.sky, gentle })
    scene.add(floor)
  } else {
    const kinds = {
      parquet: () => surface('plank', { u: w / 2.6, v: d / 2.6, rough: 0.8, tint: new T.Color(desc.wall).lerp(new T.Color(0xffffff), 0.62).multiplyScalar(0.92) }),
      tile: () => (clinical ? surface('lino', { plain: true, u: w / 1.6, v: d / 1.6, tint: 0xb9c3bd, rough: 0.62, normal: 0.35 }) : surface('tile', { u: w / 1.5, v: d / 1.5, rough: 0.8 })),
      carpet: () => surface('wool', { plain: true, u: w * 1.1, v: d * 1.1, tint: new T.Color(desc.wall).multiplyScalar(0.55), rough: 1.2 }),
    }
    floor = add(plane, (kinds[desc.floor] ?? kinds.parquet)(), 0, 0, 0, w, d, 1)
    floor.rotation.x = -PI / 2
    floor.castShadow = false
  }
  const way = desc.door ?? desc.entry
  const openings = desc.props.filter((p) => p[0] === 'window' && !outside)
  const paintWall = (u, v) => surface('plaster', { u, v, tint: new T.Color(desc.wall).multiplyScalar(1.12), rough: 1.1, normal: 0.55 })
  const lower = clinical ? surface('plaster', { plain: true, u: 4, v: 1, tint: new T.Color(desc.wall).multiply(new T.Color(0x9fbdb2)), rough: 0.6, normal: 0.3 }) : null
  if (!outside) {
    // A wall is a strip of panels with rectangular openings cut out: [centre, width, bottom, top].
    const wall = (length, holes, place) => {
      const g = new T.Group(),
        t = 0.14
      const panel = (x0, x1, y0, y1) => {
        if (x1 - x0 < 0.004 || y1 - y0 < 0.004) return
        const m = add(new T.BoxGeometry(x1 - x0, y1 - y0, t), paintWall(1, 1), (x0 + x1) / 2, (y0 + y1) / 2, -t / 2, 1, 1, 1, 0, g)
        shield(m)
        // Continuous plaster across panels: repeat follows metres, not each panel.
        for (const k of ['map', 'normalMap', 'roughnessMap']) {
          m.material[k].repeat.set((x1 - x0) / 2.4, (y1 - y0) / 2.4)
          m.material[k].offset.set(x0 / 2.4, y0 / 2.4)
        }
      }
      let x = -length / 2
      for (const [c, wide, low, top] of [...holes].sort((a, b) => a[0] - b[0])) {
        panel(x, c - wide / 2, 0, h)
        panel(c - wide / 2, c + wide / 2, 0, low)
        panel(c - wide / 2, c + wide / 2, top, h)
        x = c + wide / 2
      }
      panel(x, length / 2, 0, h)
      // Skirting, picture rail and, in clinical places, a wipe-clean lower band.
      let s = -length / 2
      for (const [c, wide, low] of [...holes.filter((o) => o[2] < 0.1).sort((a, b) => a[0] - b[0]), [length / 2, 0, 0]]) {
        const e = c - wide / 2,
          n = e - s
        if (n > 0.02) {
          bar(trim, (s + e) / 2, 0.06, 0.008, n, 0.12, 0.018, g)
          if (lower) {
            add(new T.BoxGeometry(n, 1.0, 0.006), lower, (s + e) / 2, 0.62, 0.002, 1, 1, 1, 0, g)
            bar(trim, (s + e) / 2, 1.13, 0.012, n, 0.07, 0.024, g)
          }
        }
        s = c + wide / 2
      }
      bar(trim, 0, h - 0.045, 0.02, length, 0.09, 0.05, g, 0.02)
      place(g)
      walls.add(g)
    }
    const door = way,
      onSide = door && abs(door[0]) > w / 2 - 0.6
    const hole = (t) => [[t, 0.94, 0, 2.08]]
    const cut = (side, holes) => [...holes, ...openingsIn(ctx, side)]
    wall(w + 0.28, cut('N', openings.map(([, x]) => [x, 1.5, 0.9, 2.14])), (g) => g.position.set(0, 0, -d / 2))
    wall(w + 0.28, cut('S', door && !onSide ? hole(-door[0]) : []), (g) => (g.position.set(0, 0, d / 2), (g.rotation.y = PI)))
    wall(d + 0.28, cut('W', door && onSide && door[0] < 0 ? hole(-door[1]) : []), (g) => (g.position.set(-w / 2, 0, 0), (g.rotation.y = PI / 2)))
    wall(d + 0.28, cut('E', door && onSide && door[0] > 0 ? hole(door[1]) : []), (g) => (g.position.set(w / 2, 0, 0), (g.rotation.y = -PI / 2)))
    const ceiling = shield(add(new T.BoxGeometry(w + 0.3, 0.1, d + 0.3), surface('plaster', { plain: true, u: w / 2.4, v: d / 2.4, tint: 0xf2eee4, rough: 1.1, normal: 0.3 }), 0, h + 0.042, 0, 1, 1, 1, 0, walls))
    ceiling.receiveShadow = true
    // Corners are closed on the inside, so no hairline of daylight shows between two walls.
    for (const x of [-1, 1]) for (const z of [-1, 1]) add(new T.BoxGeometry(0.03, h, 0.03), paintWall(0.1, 1), x * (w / 2 - 0.004), h / 2, z * (d / 2 - 0.004), 1, 1, 1, 0, walls).castShadow = false
    if (kitchen) {
      // A tiled splashback behind the counters.
      const run = desc.props.filter((p) => ['counter', 'sink', 'stove'].includes(p[0]))
      if (run.length) {
        const a = Math.min(...run.map((p) => p[1])) - 0.95,
          b = max(...run.map((p) => p[1])) + 0.95
        const seg = (x0, x1, top) => x1 > x0 && add(new T.BoxGeometry(x1 - x0, top - 0.9, 0.012), surface('tile', { u: (x1 - x0) / 0.7, v: (top - 0.9) / 0.7, tint: 0xf6efe2, rough: 0.35 }), (x0 + x1) / 2, (top + 0.9) / 2, -d / 2 + 0.007, 1, 1, 1, 0, walls)
        const lo = max(a, -w / 2),
          hi = Math.min(b, w / 2)
        let x = lo
        for (const [, wx] of openings) {
          seg(x, Math.min(hi, wx - 0.8), 1.45)
          x = wx + 0.8
        }
        seg(x, hi, 1.45)
      }
    }
  }

  yield 'walls'
  // ---------- windows ----------
  const curtains = []
  for (const [, x, z] of openings) {
    const reveal = surface('plaster', { plain: true, tint: 0xf4efe6, u: 1, v: 1, normal: 0.3 })
    for (const s of [-1, 1]) add(new T.BoxGeometry(0.02, 1.26, 0.16), reveal, x + s * 0.755, 1.52, z - 0.06, 1, 1, 1, 0, walls)
    // Frame, glazing bars, sill and glass.
    for (const s of [-1, 1]) bar(trim, x + s * 0.72, 1.52, z - 0.09, 0.06, 1.24, 0.06, walls)
    for (const y of [0.93, 2.11]) bar(trim, x, y, z - 0.09, 1.5, 0.06, 0.06, walls)
    bar(trim, x, 1.52, z - 0.09, 0.05, 1.2, 0.05, walls)
    for (const s of [-1, 1]) bar(trim, x + s * 0.36, 1.72, z - 0.09, 0.7, 0.026, 0.03, walls)
    bar(trim, x, 0.885, z + 0.05, 1.68, 0.035, 0.26, walls, 0.012)
    const glass = add(plane, new T.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.08, roughness: 0.03, metalness: 0, clearcoat: 1, depthWrite: false }), x, 1.52, z - 0.09, 1.42, 1.18, 1, 0, walls)
    glass.castShadow = glass.receiveShadow = false
    // The sky itself lights the room through the opening.
    const portal = new T.RectAreaLight(dome.low.clone().lerp(new T.Color(0xffffff), 0.35), 5 * sky.sky, 1.4, 1.2)
    portal.position.set(x, 1.52, z - 0.3)
    portal.lookAt(x, 1.2, z + 4)
    scene.add(portal)
    // Pleated linen, thin enough to glow when the sun is behind it.
    const cloth = surface('linen', { plain: true, u: 2, v: 3, tint: new T.Color(desc.wall).lerp(new T.Color(0xfff6e6), 0.7), side: T.DoubleSide, emissive: new T.Color(desc.light[0]), emissiveIntensity: 0.1 * sky.sky })
    bar(surface('oak', { tint: 0x6b4a34, u: 3, v: 0.2 }), x, 2.34, z + 0.1, 2.3, 0.026, 0.026, walls, 0.012)
    for (const side of [-1, 1]) {
      const g = new T.PlaneGeometry(0.44, 1.62, 44, 14),
        a = g.attributes.position
      for (let i = 0; i < a.count; i++) {
        const u = a.getX(i) / 0.44 + 0.5,
          v = a.getY(i) / 1.62 + 0.5
        a.setZ(i, sin(u * PI * 9 + sin(v * 3) * 0.5) * (0.034 - 0.012 * v) + 0.012 * sin(u * 31 + v * 7))
        a.setX(i, a.getX(i) * (1.05 - 0.16 * sin(v * PI)))
      }
      g.computeVertexNormals()
      g.userData.rest = a.array.slice()
      const c = add(g, cloth, x + side * 0.86, 1.53, z + 0.1, 1, 1, 1, 0, walls)
      c.userData.side = side
      curtains.push(c)
    }
  }

  yield 'windows'
  // ---------- furniture and keepsakes ----------
  const place = (built, x, z, ry, y = 0, into = scene) => {
    built.group.position.set(x, y, z)
    built.group.rotation.y = ry
    into.add(built.group)
    for (const l of built.lamps ?? []) {
      const [lx, lz] = turned(x, z, ry, l.at[0], l.at[2])
      lamp(lx, l.at[1] + y, lz, l).userData.body = built.group
    }
    if (built.foot) {
      const [a, b] = built.foot,
        c = abs(cos(ry)),
        s = abs(sin(ry)),
        hw = a * c + b * s,
        hd = a * s + b * c
      blockers.push([x - hw, z - hd, x + hw, z + hd])
    }
  }
  // Furniture the valley already carries (Poly Haven, CC0), scaled to a height.
  const model = (id, height, turn = 0) => {
    const { parts, size } = models[id],
      group = new T.Group(),
      inner = new T.Group()
    for (const p of parts) {
      const m = new T.Mesh(p.g, p.m)
      m.applyMatrix4(p.local)
      m.castShadow = m.receiveShadow = true
      inner.add(m)
    }
    inner.scale.setScalar(height / size.y)
    inner.rotation.y = turn
    group.userData.shared = true
    group.add(inner)
    return group
  }
  const known = {
    seat: () => ({ group: model('seat', 0.92), foot: [0.24, 0.24] }),
    armchair: () => ({ group: model('chair', 0.82), foot: [0.4, 0.4] }),
    sofa: () => ({ group: model('sofa', 0.8), foot: [1.05, 0.5] }),
    round: () => ({ group: model('table', 0.46), foot: [0.45, 0.45] }),
    plant: () => ({ group: model('plant', 1.1), foot: [0.25, 0.25] }),
    palm: () => ({ group: model('palm', 1.5), foot: [0.3, 0.3] }),
    fern: () => ({ group: model('fern', 0.6), foot: [0.25, 0.25] }),
  }
  for (const [index, [type, x, z, ry = 0]] of desc.props.entries()) {
    if (type === 'window') continue
    yield type
    if (type === 'rows') {
      // Public benches: three rows either side of an aisle.
      for (let r = 0; r < 3; r++) for (const s of [-1, 1]) place(fixture('bench', { ...ctx, index: index + r }), x + s * 2.1, z + r * 1.1, PI)
      continue
    }
    const c = { ...ctx, index, at: [x, z] }
    const built = known[type]?.() ?? (outside && outdoor(type, c)) ?? null
    const piece = built || fixture(type, c) || outdoor(type, c)
    if (type === 'frame') piece?.group.traverse((m) => (m.userData.hung = true))
    if (piece) piece.group.userData.prop = type
    if (piece) place(piece, x, z, ry, 0, ['frame', 'doorway'].includes(type) ? walls : scene)
    if (piece?.cover) beds.push({ x, z, cover: piece.cover })
  }
  yield 'props'
  if (!outside) {
    // Wall pieces belong to the walls, and thin with them when the entrant leaves.
    const side = way ? (abs(way[0]) > w / 2 - 0.6 ? (way[0] > 0 ? 'E' : 'W') : 'S') : null,
      busy = { E: [], W: [], S: [] }
    if (side) busy[side].push([side === 'S' ? way[0] : way[1], 0.75])
    for (const [type, x, z] of desc.props) {
      if (['window', 'rug', 'pendant', 'monitor'].includes(type)) continue
      const reach = ['shelf', 'sofa', 'piano', 'fridge', 'doorway', 'frame', 'tv'].includes(type) ? 0.85 : 0.3
      if (x > w / 2 - 0.75) busy.E.push([z, reach])
      if (x < -w / 2 + 0.75) busy.W.push([z, reach])
      if (z > d / 2 - 0.75) busy.S.push([x, reach])
    }
    const hang = (type, where, u, index) => {
      const piece = fixture(type, { ...ctx, index })
      if (!piece) return
      piece.foot = null
      // What hangs there goes before its wall does, so that nothing is left standing in the air.
      piece.group.traverse((m) => (m.userData.hung = true))
      if (where === 'E') place(piece, w / 2 - 0.004, u, -PI / 2, 0, walls)
      else if (where === 'W') place(piece, -w / 2 + 0.004, u, PI / 2, 0, walls)
      else place(piece, u, d / 2 - 0.004, PI, 0, walls)
    }
    // What this person hung there themselves (walls.js) comes first; the plain fittings find room beside it.
    const own = wallwork(ctx, (where, { group }) => {
      group.position.set(...{ N: [0, 0, -d / 2 + 0.002], S: [0, 0, d / 2 - 0.002], E: [w / 2 - 0.002, 0, 0], W: [-w / 2 + 0.002, 0, 0] }[where])
      group.rotation.y = { N: 0, S: PI, E: -PI / 2, W: PI / 2 }[where]
      group.traverse((m) => (m.userData.hung = true))
      group.userData.prop = 'wall ' + where
      walls.add(group)
    })
    yield* own
    if (desc.door) {
      const hall = passage(ctx)
      hall.position.set(side === 'S' ? way[0] : (Math.sign(way[0]) * w) / 2, 0, side === 'S' ? d / 2 : way[1])
      hall.rotation.y = side === 'S' ? PI : way[0] > 0 ? -PI / 2 : PI / 2
      walls.add(hall)
      yield 'passage'
    }
    blockers.push(...standing(ctx))
    for (const [type, where, t] of DRESSING(ctx, taken(ctx))) {
      const u = t * ((where === 'S' ? w : d) / 2 - 0.5)
      // Never over the way out.
      if (side === where && abs(u - (where === 'S' ? way[0] : way[1])) < 1.05) continue
      hang(type, where, u, 99)
      yield 'wall ' + type
      busy[where].push([u, ['switch', 'socket', 'skirtingbox'].includes(type) ? 0.1 : 0.7])
    }
    // Wherever a wall still runs bare for more than an arm's span, this person hung a picture.
    let n = 0
    for (const where of planned(ctx) ? [] : ['E', 'S', 'W']) {
      const half = (where === 'S' ? w : d) / 2 - 0.35
      let from = -half
      yield 'pictures'
      for (const [c, r] of [...busy[where].sort((a, b) => a[0] - b[0]), [half + 5, 5]]) {
        const gap = c - r - from
        if (gap > 1.5) for (let k = 0, m = clinical ? (gap > 3.6 ? 1 : 0) : gap > 3.6 ? 2 : 1; k < m; k++) hang('frame', where, from + (gap * (k + 0.5)) / m, 40 + n++ * 5)
        from = max(from, c + r)
      }
    }
  }
  if (!outside && !lamps.length) {
    const light = fixture('ceilinglight', ctx)
    if (light) place(light, 0, 0, 0)
    if (!lamps.length) lamp(0, h - 0.35, 0, { colour: 0xffe2c0, power: 12, range: 12, key: true })
  }
  for (const t of desc.things) {
    yield 'thing ' + t.id
    if (t.make === 'bread') yield* bakeCrust()
    const g = keepsake(t.make, t)
    g.position.set(...t.at)
    g.rotation.order = 'YXZ'
    if (t.turn) g.rotation.set(...t.turn)
    scene.add(g)
    const ring = new T.Mesh(new T.RingGeometry(0.135, 0.142, 64), new T.MeshBasicMaterial({ color: new T.Color(1.6, 1.15, 0.6), transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide }))
    ring.rotation.x = -PI / 2
    ring.position.set(t.at[0], t.at[1] + 0.006, t.at[2])
    scene.add(ring)
    // What a thing looks like once it has been written on or answered stands inside it, unseen, ready from the start.
    let then
    if (t.after) {
      then = keepsake(t.make, { ...t, text: t.after })
      then.visible = false
      g.add(then)
    }
    if (t.make === 'gavel') {
      const block = gavelBlock()
      block.position.copy(g.position)
      block.rotation.copy(g.rotation)
      scene.add(block)
    }
    if (t.case) {
      const box = guitarCase(),
        [x, z, turn] = t.case
      box.position.set(x, 0.004, z)
      box.rotation.y = turn
      scene.add(box)
      g.userData.case = box
      blockers.push([x - 0.24, z - 1.09, x + 0.24, z + 0.04])
    }
    g.userData.keepsake = true
    things.push({ ...t, group: g, then, ring, home: g.position.clone(), facing: g.rotation.y, lean: g.rotation.x, roll: g.rotation.z, seen: false })
  }

  // ---------- people ----------
  // Draw the bedding over whoever lies at x, z. Falls back to a loose coverlet where there is no bed.
  const tuck = (x, z, y) => {
    const bed = beds.find((b) => Math.hypot(b.x - x, b.z - z) < 0.7)
    if (bed) bed.cover(true)
    else scene.add(coverlet(x, y + 0.1, z, desc.wall))
  }
  for (const who of desc.people ?? []) {
    yield 'person'
    const f = figure({ ...who.look, height: tall(who.look.age), turns: true })
    let [px, pz] = who.at,
      face = who.face ?? 0
    if (who.pose === 'sit') {
      // Nobody sits on air: on the chair that is there, or on one brought for them.
      const away = ([, x, z]) => Math.hypot(x - px, z - pz),
        chair = desc.props.filter(([p]) => ['seat', 'armchair'].includes(p)).sort((a, b) => away(a) - away(b))[0]
      if (chair && away(chair) < 0.85) [, px, pz, face = face] = chair
      else if (!desc.props.some((p) => ['bench', 'sofa', 'shelter', 'rows', 'bed'].includes(p[0]) && away(p) < 1.7)) place(known.seat(), px, pz, face)
      // Beside the arm of a bench, not on it.
      const bench = desc.props.find((p) => p[0] === 'bench' && away(p) < 1.2)
      if (bench) {
        const [, x, z, turn = 0] = bench,
          along = (px - x) * Math.cos(turn) - (pz - z) * Math.sin(turn),
          back = T.MathUtils.clamp(along, -0.46, 0.46) - along
        px += back * Math.cos(turn)
        pz -= back * Math.sin(turn)
      }
    }
    f.root.position.set(px, who.pose === 'lie' ? 0.51 : 0, pz)
    f.root.rotation.y = face
    const table = who.pose === 'sit' && desc.props.some(([p, x, z]) => ['table', 'desk'].includes(p) && Math.hypot(x - px, z - pz) < 1.4 && (x - px) * Math.sin(face) + (z - pz) * Math.cos(face) > 0.4)
    if (table && tall(who.look.age)) {
      // A cushion, so that a child's arms come to the top of the table.
      const cushion = new T.Mesh(new RoundedBoxGeometry(0.36, 0.1, 0.36, 4, 0.045), surface('wool', { u: 1.4, tint: who.look.cloth ?? 0xb08a5a }))
      cushion.position.set(px + 0.02 * Math.sin(face), 0.52, pz + 0.02 * Math.cos(face))
      cushion.rotation.y = face
      cushion.castShadow = cushion.receiveShadow = true
      scene.add(cushion)
    }
    f.pose(table ? 'table' : (who.pose ?? 'stand'))
    scene.add(f.root)
    yield 'seat'
    f.fit(scene)
    if (who.pose === 'lie' && !who.line.startsWith('(')) f.wake()
    if (who.pose === 'lie') tuck(px, pz, 0.51)
    cast.push({ ...who, at: [px, pz], figure: f, spoken: false })
    if (who.pose === 'stand') blockers.push([who.at[0] - 0.28, who.at[1] - 0.28, who.at[0] + 0.28, who.at[1] + 0.28])
  }

  // ---------- the way on: an open door with a lit passage behind it, never locked ----------
  let door,
    hinge = null,
    opening = false
  if (way) {
    const [x, z] = way,
      // Out of doors the way on is a gate in a garden wall (outdoors.js builds the wall), or the home's own glass door.
      balcony = outside && w * d < 25,
      side = !balcony && (abs(x) > w / 2 - 0.6 || outside),
      g = new T.Group()
    g.position.set(side ? Math.sign(x) * (w / 2 + (outside ? 0.25 : 0)) : x, 0, side ? z : d / 2)
    g.rotation.y = side ? (x > 0 ? -PI / 2 : PI / 2) : PI
    ;(outside ? scene : walls).add(g)
    const oak = surface('oak', { tint: 0xd8b48c, u: 0.6, v: 1.4, rough: 0.8 })
    if (outside && !balcony) {
      // Closed, boarded and braced, painted long ago. It opens for whoever leaves.
      const leaf = new T.Group(),
        paint = surface('plank', { tint: 0xd2efdf, u: 0.12, v: 1.4, rough: 0.85 }),
        iron = new T.MeshStandardMaterial({ color: 0x2b2d2e, metalness: 0.7, roughness: 0.55 })
      leaf.position.set(-0.5, 0, 0)
      for (let i = 0; i < 7; i++) bar(paint, 0.072 + i * 0.1427, 0.86, 0, 0.138, 1.58 + 0.012 * (i % 2), 0.026, leaf, 0.004)
      for (const y of [0.36, 1.36]) bar(paint, 0.5, y, 0.03, 0.96, 0.11, 0.032, leaf, 0.004)
      const brace = bar(paint, 0.5, 0.86, 0.03, 1.2, 0.09, 0.03, leaf, 0.004)
      brace.rotation.z = 0.78
      for (const y of [0.36, 1.36]) bar(iron, 0.2, y, 0.05, 0.42, 0.035, 0.008, leaf)
      bar(iron, 0.9, 1.06, 0.05, 0.16, 0.03, 0.014, leaf)
      add(new T.TorusGeometry(0.045, 0.008, 10, 28), iron, 0.86, 0.98, 0.058, 1, 1, 1, 0, leaf)
      hinge = leaf
      g.add(leaf)
    }
    if (!outside) {
      for (const s of [-1, 1]) bar(trim, s * 0.51, 1.05, 0.0, 0.09, 2.12, 0.18, g)
      bar(trim, 0, 2.12, 0.0, 1.11, 0.09, 0.18, g)
      // The passage: floor, side walls and a warm lamp out of sight.
      const hall = paintWall(1, 1)
      add(new T.BoxGeometry(2.6, 0.04, 2.4), surface('plank', { u: 1.2, v: 1.2 }), 0, -0.02, -1.34, 1, 1, 1, 0, g)
      add(new T.BoxGeometry(2.6, h, 0.06), hall, 0, h / 2, -2.5, 1, 1, 1, 0, g)
      for (const s of [-1, 1]) add(new T.BoxGeometry(0.06, h, 2.4), hall, s * 1.3, h / 2, -1.34, 1, 1, 1, 0, g)
      shield(add(new T.BoxGeometry(2.6, 0.06, 2.4), hall, 0, h, -1.34, 1, 1, 1, 0, g), false)
      // Stops the leaf closes against, and a threshold between the two floors: no light and no gap round a shut door.
      for (const s of [-1, 1]) bar(trim, s * 0.456, 1.04, -0.064, 0.032, 2.08, 0.022, g)
      bar(trim, 0, 2.062, -0.064, 0.94, 0.032, 0.022, g)
      bar(surface('oak', { tint: 0x9a7048, u: 0.8, v: 0.2, rough: 0.8 }), 0, 0.002, -0.07, 0.94, 0.02, 0.17, g, 0.008)
      const leaf = new T.Group()
      leaf.position.set(-0.46, 0, -0.1)
      leaf.rotation.y = desc.door ? 1.75 : 0
      hinge = leaf
      g.add(leaf)
      leaf.add(doorLeaf(ctx))
    }
    const at = g.localToWorld(new T.Vector3(0, 0, 0).setY(1.9).setZ(balcony ? 0.4 : -1.1))
    const glow = lamp(at.x, 1.95, at.z, { colour: 0xffc68a, power: outside ? 4 : 9, range: 5 })
    glow.intensity = outside ? 3 : desc.door ? 8 : 0.01
    door = { x, z, light: glow, base: glow.intensity }
  }

  // Soft contact under each footprint, beneath what depth shading can reach.
  const blob = new T.MeshBasicMaterial({ map: contact(), transparent: true, depthWrite: false, opacity: outside ? 0.3 : 0.42, color: 0x000000 })
  for (const [a, b, c, e] of blockers) {
    const s = new T.Mesh(plane, blob)
    s.position.set((a + c) / 2, 0.006, (b + e) / 2)
    s.scale.set((c - a) * 1.5 + 0.2, (e - b) * 1.5 + 0.2, 1)
    s.rotation.x = -PI / 2
    s.renderOrder = 1
    scene.add(s)
  }
  yield 'people'
  // Near things first, then what lies beyond the walls, then sky: the far view is only shaded where it shows.
  view.traverse((o) => o.isMesh && !o.material.transparent && (o.renderOrder += outside ? 2 : 5))
  dome.mesh.renderOrder = 9
  // Every lamp is paid for by every pixel, and a change in their number recompiles every shader. So each place has
  // exactly three lamps, the first with shadows, plus the entrant's own small light; bounced light carries the rest.
  lamps.sort((a, b) => (b.castShadow ? 1e3 : 0) + b.intensity - (a.castShadow ? 1e3 : 0) - a.intensity)
  for (const l of lamps.splice(3)) scene.remove(l)
  while (lamps.length < 3) {
    const l = new T.PointLight(0xffb060, 0, 1)
    l.position.set(0, h - 0.3, 0)
    scene.add(l)
    lamps.push(l)
  }
  if (!lamps[0].castShadow) castFrom(lamps[0])
  if (door && !lamps.includes(door.light)) door.light = lamps[2]
  if (door) door.base = door.light.intensity
  if (!outside)
    for (let i = openings.length; i < 2; i++) {
      const none = new T.RectAreaLight(0xffffff, 0, 0.1, 0.1)
      none.position.set(0, -5, 0)
      scene.add(none)
    }
  const fill = new T.PointLight(0xffe6cc, 0.35, 4.2, 1.6)
  fill.position.set(0, 1.9, 0)
  scene.add(fill)
  // What the last lines say of the light, the room does too (passing.shift): the lamp goes out, a screen dims, the dark
  // television warms. Those materials are its own, for the rest are shared.
  const embers = [],
    shift = desc.passing?.shift ?? (desc.passing?.dim ? 'lamp' : null),
    subject = shift === 'lamp' ? lamps[0].userData.body : shift && scene.children.find((o) => o.userData.prop === shift),
    own = shift && lamps.find((l) => l.userData.body === subject),
    burning = own?.intensity
  subject?.traverse((m) => {
    if (!m.isMesh || !(m.material.isMeshBasicMaterial || m.material.emissiveMap || m.material.userData.asleep)) return
    m.material = m.material.clone()
    const c = m.material.isMeshBasicMaterial ? m.material.color : m.material.emissive
    embers.push([m.material, c, c.clone()])
  })
  /** How far that has gone: 1 as it was, 0 when it is done. */
  const burn = (k) => {
    if (own) own.intensity = burning * (k || 1e-3) // never quite nothing: that would mean a place with no lamp of its own (prologue.js)
    for (const [m, c, full] of embers) m.userData.asleep ? (m.emissiveIntensity = 1.5 * (1 - k)) : c.copy(full).multiplyScalar(shift === 'monitor' ? 0.05 + 0.95 * k : k)
  }
  const swings = []
  scene.traverse((m) => m.userData.swing && swings.push(m))
  for (const l of shadowed) l.shadow.autoUpdate = false
  const bounds = balcony ? [-w / 2 + 0.35, -d / 2 + 0.35, w / 2 - 0.35, d / 2 - 0.3] : outside ? [way?.[0] < 0 ? -w / 2 : -w / 2 - 6, -d / 2, way?.[0] > 0 ? w / 2 : w / 2 + 6, d / 2 + 6] : [-w / 2 + 0.3, -d / 2 + 0.3, w / 2 - 0.3, d / 2 - 0.3]
  function free(x, z, r = 0.24) {
    if (x < bounds[0] || z < bounds[1] || x > bounds[2] || z > bounds[3]) return false
    for (const [a, b, c, e] of blockers) if (x > a - r && x < c + r && z > b - r && z < e + r) return false
    return true
  }
  /** The direction to step in to get round the furniture, as near to (gx, gz) as the floor allows; null when already there. */
  function wayRound(x, z, gx, gz) {
    const c = 0.15,
      nx = Math.ceil((bounds[2] - bounds[0]) / c) + 1,
      nz = Math.ceil((bounds[3] - bounds[1]) / c) + 1,
      px = (i) => bounds[0] + (i % nx) * c,
      pz = (i) => bounds[1] + Math.floor(i / nx) * c,
      from = new Int32Array(nx * nz).fill(-1)
    // From the nearest open spot: between two grid points one may stand where neither is free.
    let start = -1, best = 0.3
    for (let i = 0; i < nx * nz; i++) {
      const far = Math.hypot(px(i) - x, pz(i) - z)
      if (far < best && free(px(i), pz(i))) (best = far), (start = i)
    }
    if (start < 0) return null
    const queue = [start]
    from[start] = start
    let end = start, near = Infinity
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q],
        far = Math.hypot(px(i) - gx, pz(i) - gz),
        col = i % nx
      if (far < near - 0.01) (near = far), (end = i)
      for (const j of [col > 0 ? i - 1 : -1, col < nx - 1 ? i + 1 : -1, i - nx, i + nx])
        if (j >= 0 && j < nx * nz && from[j] < 0 && free(px(j), pz(j))) (from[j] = i), queue.push(j)
    }
    if (near > Math.hypot(x - gx, z - gz) - 0.12) return null
    const path = [end]
    while (path.at(-1) !== start) path.push(from[path.at(-1)])
    const to = path.at(-1 - Math.min(2, path.length - 1)),
      dx = px(to) - x,
      dz = pz(to) - z,
      l = Math.hypot(dx, dz) || 1
    return [dx / l, dz / l]
  }
  let tick = 0
  function update(t, eye, dt, goal) {
    tick++
    for (const c of curtains) {
      if (tick % 2) continue
      const a = c.geometry.attributes.position,
        rest = c.geometry.userData.rest
      for (let i = 0; i < a.count; i++) a.array[i * 3 + 2] = rest[i * 3 + 2] + (gentle ? 0.006 : 0.024) * sin(t * 0.9 + rest[i * 3 + 1] * 2.2 + c.userData.side) * (0.81 - rest[i * 3 + 1]) * 0.6
      a.needsUpdate = true
    }
    if (view.userData.time) view.userData.time.value = gentle ? 0 : t
    if (dome.mesh.userData.time) dome.mesh.userData.time.value = gentle ? 0 : t
    for (const s of swings) s.rotation.z = sin(t * 3.1) * 0.42
    for (const p of cast) p.figure.update(t, eye, dt)
    if (door && desc.door) door.light.intensity = door.base * (1 + 0.1 * sin(t * 1.1))
    if (opening && hinge) hinge.rotation.y += ((outside ? 1.3 : 1.75) - hinge.rotation.y) * Math.min(1, dt * 2.2)
    for (const th of things) th.ring.material.opacity = th.seen ? 0 : th === goal ? 0.75 + (gentle ? 0 : 0.25 * sin(t * 1.8)) : (0.3 + 0.2 * sin(t * 1.8)) * T.MathUtils.smoothstep(3.2 - Math.hypot(eye.x - th.home.x, eye.z - th.home.z), 0, 1.4)
    // People breathe and curtains stir, so shadows refresh in turn rather than all at once.
    // The lamp's cube of shadows costs most, so it takes the longer turn.
    if (tick < 4) for (const l of shadowed) l.shadow.needsUpdate = true
    else if (tick % 2 === 0) shadowed[tick % 6 === 0 && shadowed[1] ? 1 : 0].shadow.needsUpdate = true
  }
  const dispose = () => {
    clear(scene, cast)
    for (const [m] of embers) m.dispose()
  }
  const lookAt = new T.Vector3(0, outside ? 1.7 : Math.min(1.5, h * 0.55), outside ? 1 : 0.2)
  return { scene, things, cast, door: desc.door ? door : null, openDoor: () => (opening = true), tuck, free, wayRound, update, burn, dispose, walls, sun, hemi, lamps, shadowed, bounds, size: desc.size, outside, dome, centre: lookAt, key: sky.key, bounce: outside ? { day: 0.34, dawn: 0.26, dusk: 0.24, night: 0.08 }[desc.sky] : 0.85, scenery: [view, ...(outside ? [floor] : [])], fill }
}

// Bedding drawn to the chest: a resting or sleeping body is shown with care.
function coverlet(x, y, z, colour) {
  const g = new T.PlaneGeometry(1.12, 1.4, 40, 48),
    a = g.attributes.position
  for (let i = 0; i < a.count; i++) {
    const u = a.getX(i),
      v = a.getY(i),
      body = Math.exp(-u * u * 13) * (0.2 + 0.05 * Math.exp(-((v + 0.62) ** 2) * 60) - 0.05 * Math.exp(-((v + 0.2) ** 2) * 9)),
      legs = 0.025 * cos(u * 24) * T.MathUtils.smoothstep(-v, -0.2, 0.3) * Math.exp(-u * u * 20)
    const fall = -0.3 * T.MathUtils.smoothstep(abs(u), 0.44, 0.56)
    a.setZ(i, body + legs + fall + 0.012 * sin(u * 19 + v * 7) * sin(v * 11) + 0.006 * sin(v * 41 + u * 9))
  }
  g.rotateX(-PI / 2)
  g.computeVertexNormals()
  const m = new T.Mesh(g, surface('linen', { plain: true, u: 4, v: 5, tint: new T.Color(colour).lerp(new T.Color(0xf6f2ea), 0.55), side: T.DoubleSide }))
  m.position.set(x, y, z + 0.3)
  m.castShadow = m.receiveShadow = true
  return m
}
let soft
function contact() {
  if (soft) return soft
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d'),
    r = g.createRadialGradient(32, 32, 6, 32, 32, 32)
  r.addColorStop(0, 'rgba(0,0,0,1)')
  r.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = r
  g.fillRect(0, 0, 64, 64)
  return (soft = new T.CanvasTexture(c))
}
