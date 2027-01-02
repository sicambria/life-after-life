import { shore } from './shore.js'
import * as T from 'three'
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { models } from '../base.js'
import { surface } from '../shared/store.js'
import { figure } from '../shared/figure.js'
import { bakeCrust, gavelBlock, guitarCase, keepsake } from './keepsakes.js'
import { fixture, doorLeaf, DRESSING, Kit, resting, restingUnder, restOn } from './fixtures.js'
import { behind, furnish, openingsIn, passage, planned, standing, taken, wallwork } from './walls.js'
import { forms as nearer, lantern, leaf, stack, supper } from './forms.js'
import { farther, handful, plaything } from './farther.js'
import { hands } from './hands.js'
import { skyDome, outdoor, ground, backdrop } from './outdoors.js'

// A soft edge needs more looks at the shadow than three.js takes (five): with few, the edge breaks into teeth. Only wide edges pay for it.
// The sky in a window is a sheet of light, and every varnished top below it answered with a white blot. Wood and paint are never that smooth.
T.ShaderChunk.lights_physical_pars_fragment = T.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate', 'reflectedLight.directSpecular += 0.2 * lightColor * fresnel * LTC_Evaluate').replace('clearcoatSpecularDirect += lightColor * fresnelClearcoat * LTC_Evaluate', 'clearcoatSpecularDirect += 0.3 * lightColor * fresnelClearcoat * LTC_Evaluate')
// A low sun does the same: its gleam on a table top is held to what an eye would take in, not left to bloom. Only rooms have window light.
T.ShaderChunk.lights_fragment_end += `
#if NUM_RECT_AREA_LIGHTS > 0
  reflectedLight.directSpecular /= 1. + 1.4 * max( reflectedLight.directSpecular.r, max( reflectedLight.directSpecular.g, reflectedLight.directSpecular.b ) );
  #ifdef USE_CLEARCOAT
    clearcoatSpecularDirect /= 1. + 1.4 * max( clearcoatSpecularDirect.r, max( clearcoatSpecularDirect.g, clearcoatSpecularDirect.b ) );
  #endif
#endif`
const LOOKS = 'int looks = shadowRadius > 3.0 ? 11 : shadowRadius > 1.5 ? 9 : 5;\n'
T.ShaderChunk.shadowmap_pars_fragment = T.ShaderChunk.shadowmap_pars_fragment
  // the sun's
  .replace(/shadow = \(\s*(texture\([^\n]*?)vogelDiskSample\( 0, 5, phi \)([^\n]*?) \+\n[^;]*\) \* 0\.2;/, (_, from, to) => `${LOOKS}shadow = 0.0;\nfor ( int i = 0; i < looks; i ++ ) shadow += ${from}vogelDiskSample( i, looks, phi )${to};\nshadow /= float( looks );`)
  // a lamp's
  .replace(/for \( int i = 0; i < 5; i \+\+ \) \{(\s*vec2 offset = vogelDiskSample\( i, )5(, phi \);[^}]*\})\s*shadow \*= 0\.2;/, (_, from, to) => `${LOOKS}for ( int i = 0; i < looks; i ++ ) {${from}looks${to}\nshadow /= float( looks );`)


// A bulb in a shade is not a bare point: most of it leaves above and below, what comes through the cloth is soft, and
// near the shade it is as broad as the shade itself. The light says which it is by a decay a hair over two.
// Written without a power function or a branch, so it costs no more than the plain light it replaces.
T.ShaderChunk.lights_pars_begin = T.ShaderChunk.lights_pars_begin.replace(
  /light\.color \*= getDistanceAttenuation\( lightDistance, pointLight\.distance, pointLight\.decay \);/,
  `float near = lightDistance * lightDistance, rise = dot( light.direction, viewMatrix[ 1 ].xyz ), reach = near / max( pointLight.distance * pointLight.distance, 0.0001 );
		float left = saturate( 1.0 - reach * reach * step( 0.001, pointLight.distance ) ), shaded = step( 2.0005, pointLight.decay );
		light.color *= left * left / max( mix( lightDistance * sqrt( lightDistance ), near, saturate( pointLight.decay * 2.0 - 3.0 ) ) + 0.26 * shaded, 0.01 );
		light.color *= mix( 1.0, mix( 0.66 + rise * rise * ( 0.7 + 0.1 * rise ), clamp( 0.18 + 1.3 * rise, 0.07, 1.2 ), step( 2.003, pointLight.decay ) ), shaded );`,
)

// [INVENTED] Places for the life glimpses. A scene is data (presets.js); this file builds its shell,
// light and people, and asks keepsakes.js, fixtures.js and outdoors.js for everything that stands in it.
const forms = { ...nearer, ...farther }
const made = { lantern: () => lantern(1.15), stack, supper, handful, leaf }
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
    o.userData.outlook?.dispose()
    o.children.forEach(drop)
  }
  drop(scene)
  scene.environment = null
}
function* raise(scene, cast, desc, { gentle = false, life = '' } = {}) {
  const toys = [] // what people have between their hands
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
    ctx = { kind: desc.kind, sky: desc.sky, size: desc.size, w, h, place: desc.as ?? desc.place, life, home: desc.home, wall: desc.wall, floor: desc.floor, things: desc.things, way: desc.door, form: desc.form, gentle }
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
  const sunAt = desc.sun ? new T.Vector3(...desc.sun) : outside ? new T.Vector3(7, desc.sky === 'day' ? 11 : 4.5, 8) : new T.Vector3(sky.sun[0], sky.sun[1], -6)
  const dome = skyDome({ sky: desc.sky, sun: sunAt.toArray(), colour: desc.light[0] })
  scene.add(dome.mesh)
  scene.background = dome.low.clone()
  yield 'sky'
  const view = desc.view === 'water' ? shore(ctx) : backdrop(ctx)
  yield 'view'
  scene.add(view)
  scene.fog = new T.Fog(dome.low.clone(), ...(view.userData.fog ?? [30, 160]))
  if (outside && !desc.sun) sunAt.copy(dome.sunDir).multiplyScalar(14)
  const AIR = { day: [0x9fc4e8, 1.45], morning: [0xf7ead4, 1.4], dawn: [0xf2b890, 1.3], dusk: [0xd9a08a, 1.13], night: [0x5a6fae, 0.57] }
  const hemi = outside ? new T.HemisphereLight({ day: 0x9fc4e8, dawn: 0xf2b890, dusk: 0xd9a08a, night: 0x5a6fae }[desc.sky], 0x6a6048, { day: 1.45, dawn: 1.3, dusk: 1.13, night: 0.57 }[desc.sky] * (desc.air ?? 1)) : new T.HemisphereLight(0xffffff, 0x8a7460, 0.04)
  scene.add(hemi)
  const sun = new T.DirectionalLight(desc.sky === 'night' ? 0xa9bfff : new T.Color(desc.light[0]).lerp(new T.Color(0xffffff), 0.25), desc.light[1] * (outside ? (desc.sky === 'night' ? 1 : 1.6) : sky.power))
  sun.position.copy(sunAt).multiplyScalar(outside ? 1.6 : 1.9)
  sun.target.position.set(0, 0, outside ? 0 : 0.4)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  const reach = max(w, d) * 0.62 + (outside ? 5 : 1.2)
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.5, far: 48 })
  if (!outside) {
    // Only what lands in the room needs a shadow: the picture is cut to the room as the sun sees it, so its points are far smaller.
    const seen = new T.Box3(),
      turn = new T.Matrix4().lookAt(sun.position, sun.target.position, new T.Vector3(0, 1, 0)).setPosition(sun.position).invert()
    for (const x of [-1, 1]) for (const y of [0, h]) for (const z of [-1, 1]) seen.expandByPoint(new T.Vector3(x * (w / 2 + 0.25), y, z * (d / 2 + 0.25)).applyMatrix4(turn))
    Object.assign(sun.shadow.camera, { left: seen.min.x, right: seen.max.x, bottom: seen.min.y, top: seen.max.y })
  }
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.02
  sun.shadow.radius = outside ? 1.7 : 5 // out of doors a narrow edge: a wide one breaks into dots along every slat
  scene.add(sun, sun.target)
  shadowed.push(sun)

  const castFrom = (l) => {
    l.castShadow = true
    l.shadow.mapSize.set(1024, 1024)
    l.shadow.camera.near = 0.06
    l.shadow.bias = -0.0005 // depth here is not even: ten times this left a hand's breadth of light, and more, between shoes and shadow
    l.shadow.normalBias = 0.045
    l.shadow.radius = 8
    shadowed.push(l)
  }
  const lamp = (x, y, z, { colour = 0xffc98a, power = 9, range = 9, key = false, pure = false, shade = 0 } = {}) => {
    const l = new T.PointLight(new T.Color(colour).lerp(new T.Color(0xffffff), pure ? 0 : 0.22), power * sky.lamp, range, 2 + shade * 0.002)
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
  let formed = null // a place with a shape of its own (forms.js), instead of a floor, walls and a gate
  if (balcony || (desc.form && !['grove', 'way', 'coil'].includes(desc.form))) floor = new T.Group()
  else if (outside) {
    floor = ground(desc.kind === 'road' ? 'asphalt' : desc.floor === 'turf' ? 'turf' : 'stone', w, d, { sky: desc.sky, gentle, open: !!desc.form, dry: desc.form === 'grove', ...(desc.view === 'water' && { front: desc.form === 'landing' ? -2.6 : -d / 2 - 3 }) })
    scene.add(floor)
  } else {
    const kinds = {
      parquet: () => surface('plank', { u: w / 2.6, v: d / 2.6, rough: 0.8, tint: new T.Color(desc.wall).lerp(new T.Color(0xffffff), 0.62).multiplyScalar(0.92) }),
      tile: () => (clinical ? surface('lino', { plain: true, u: w / 1.6, v: d / 1.6, tint: new T.Color(0xb9c3bd).lerp(new T.Color(desc.lower ?? 0xb9c3bd), 0.4), rough: 0.62, normal: 0.35 }) : surface('tile', { u: w / 1.5, v: d / 1.5, rough: 0.8 })),
      carpet: () => surface('wool', { plain: true, u: w * 1.1, v: d * 1.1, tint: new T.Color(desc.wall).multiplyScalar(0.55), rough: 1.2 }),
    }
    floor = add(plane, (kinds[desc.floor] ?? kinds.parquet)(), 0, 0, 0, w, d, 1)
    floor.rotation.x = -PI / 2
    floor.castShadow = false
  }
  const way = desc.door ?? desc.entry
  const openings = desc.props.filter((p) => p[0] === 'window' && !outside)
  const paintWall = (u, v) => surface('plaster', { u, v, tint: new T.Color(desc.wall).multiplyScalar(1.12), rough: 1.1, normal: 0.55 })
  const lower = clinical ? surface('plaster', { plain: true, u: 4, v: 1, tint: desc.lower ? new T.Color(desc.lower) : new T.Color(desc.wall).multiply(new T.Color(0x9fbdb2)), rough: 0.6, normal: 0.3 }) : null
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
          // Mouldings reach well into the plaster: their rounded backs face the sun outside, and a sliver of that shows as bright specks.
          bar(trim, (s + e) / 2, 0.06, -0.003, n, 0.12, 0.04, g)
          if (lower) {
            add(new T.BoxGeometry(n, 1.0, 0.006), lower, (s + e) / 2, 0.62, 0.002, 1, 1, 1, 0, g)
            bar(trim, (s + e) / 2, 1.13, 0.002, n, 0.07, 0.044, g)
          }
        }
        s = c + wide / 2
      }
      bar(trim, 0, h - 0.045, 0.0025, length, 0.09, 0.085, g, 0.02)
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
    for (const x of [-1, 1]) for (const z of [-1, 1]) add(new T.BoxGeometry(0.03, h, 0.03), paintWall(0.1, 1), x * (w / 2 + 0.011), h / 2, z * (d / 2 + 0.011), 1, 1, 1, 0, walls).castShadow = false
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
    // The sill lies full in the sun and things are read on it, so its paint is a shade deeper.
    bar(surface('oak', { plain: true, tint: 0xc4bcab, rough: 0.85, u: 2, v: 0.3, normal: 0.3 }), x, 0.885, z + 0.05, 1.68, 0.035, 0.26, walls, 0.012)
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
      // Over a worktop the curtain is cut short, and ends above it instead of going through it.
      const low = desc.props.some(([t, px, pz]) => /^(counter|sink)$/.test(t) && abs(px - x - side * 0.86) < 1.14 && abs(pz - z) < 0.7) ? 1.035 : 0.72, long = 2.34 - low
      const g = new T.PlaneGeometry(0.44, long, 44, 14),
        a = g.attributes.position
      for (let i = 0; i < a.count; i++) {
        const u = a.getX(i) / 0.44 + 0.5,
          v = a.getY(i) / long + 0.5
        a.setZ(i, sin(u * PI * 9 + sin(v * 3) * 0.5) * (0.034 - 0.012 * v) + 0.012 * sin(u * 31 + v * 7))
        a.setX(i, a.getX(i) * (1.05 - 0.16 * sin(v * PI)))
      }
      g.computeVertexNormals()
      g.userData.rest = a.array.slice()
      const c = add(g, cloth, x + side * 0.86, low + long / 2, z + 0.1, 1, 1, 1, 0, walls)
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
  const kept = [] // where the form itself lets nobody through; it casts its own shade
  if (desc.form) {
    const group = new T.Group()
    scene.add(group)
    formed = yield* forms[desc.form]({ group, add: (geo, mat, x, y, z, turn) => { const m = add(geo, mat, x, y, z, 1, 1, 1, 0, group); return turn && m.rotation.set(...turn), m }, block: (...b) => kept.push(b), lamp, model, sun, size: desc.size, sky: desc.sky, gentle, place: desc.place, ...desc.shape })
    if (formed.floor) floor = formed.floor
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
    const built = known[type]?.() ?? (outside && type !== 'table' && !(desc.form && !['tree', 'pots', 'bench'].includes(type)) && (furnish(type, c) ?? outdoor(type, c))) ?? null
    const piece = built || fixture(type, c) || furnish(type, c) || outdoor(type, c)
    if (type === 'frame') piece?.group.traverse((m) => (m.userData.hung = true))
    if (piece) piece.group.userData.prop = type
    if (piece) place(piece, x, z, ry, 0, ['frame', 'doorway'].includes(type) ? walls : scene)
    if (piece?.cover) beds.push({ x, z, cover: piece.cover })
  }
  yield 'props'
  if (desc.rain) {
    // Rain on a window: a grey veil over the stars, beads that wait, and drops that run.
    const [x, y, z, w, h] = desc.rain,
      wet = new T.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { t: { value: 0 } },
        vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `varying vec2 v; uniform float t;
          float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          void main(){
            float run = 0., bead = 0.;
            for (int i = 0; i < 3; i++) {
              float n = 26. + 13. * float(i), c = floor(v.x * n), r = h(vec2(c, float(i))), y = fract(v.y + t * (.1 + .22 * r) + r * 7.), x = abs(fract(v.x * n) - .5 - .18 * sin(v.y * 21. + r * 30.));
              run += smoothstep(.13, .0, x) * smoothstep(0., .03, y) * smoothstep(.34, .03, y) * step(.45, h(vec2(c, 9. + float(i))));
            }
            vec2 q = v * vec2(62., 58.), g = floor(q); float k = h(g);
            bead = step(.62, k) * smoothstep(.34 * k, .1 * k, length(fract(q) - .5 - .2 * (vec2(h(g + 3.), h(g + 7.)) - .5)));
            float veil = .34 + .22 * v.y;
            gl_FragColor = vec4(mix(vec3(.1, .12, .16), vec3(.62, .66, .72), clamp(run * .5 + bead * .32, 0., 1.)), clamp(veil + run * .3 + bead * .24, 0., .85));
          }`,
      }),
      pane = new T.Mesh(new T.PlaneGeometry(w, h), wet)
    pane.position.set(x, y, z)
    pane.onBeforeRender = () => (wet.uniforms.t.value = gentle ? 0 : performance.now() / 1000)
    scene.add(pane)
  }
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
    // A side window shows the same streets or garden as the main one: painted once from the modelled view, a little
    // further round, the first time the glass is drawn, which is while the room is being made ready.
    const outlook = (pane, where) => {
      const [across, up] = pane.material.userData.outlook,
        seen = new T.WebGLRenderTarget(768, Math.round((768 * up) / across), { type: T.HalfFloatType, samples: 4 }),
        from = new T.PerspectiveCamera(44, across / up, 0.3, 900)
      from.position.set({ W: -1.2, E: 1.2, S: 0 }[where] ?? 0, 1.7, -d / 2 - 0.35)
      from.rotation.y = { W: 0.42, E: -0.42, S: 0.75 }[where] ?? 0
      from.updateMatrixWorld()
      pane.material.map = seen.texture
      pane.material.color.set(0xffffff)
      pane.userData.outlook = seen
      let painted = false
      pane.onBeforeRender = (renderer) => {
        if (painted) return
        painted = true
        const was = [renderer.getRenderTarget(), renderer.getActiveCubeFace(), renderer.getActiveMipmapLevel()],
          shadows = renderer.shadowMap.autoUpdate,
          shown = []
        const show = (o, on) => (shown.push([o, o.visible]), (o.visible = on))
        for (const o of scene.children) if (!o.isLight) show(o, o === view || o === dome.mesh)
        view.traverse((o) => show(o, true))
        renderer.shadowMap.autoUpdate = false
        renderer.setRenderTarget(seen)
        renderer.clear()
        renderer.render(scene, from)
        renderer.setRenderTarget(...was)
        renderer.shadowMap.autoUpdate = shadows
        for (const [o, on] of shown.reverse()) o.visible = on
      }
    }
    // What this person hung there themselves (walls.js) comes first; the plain fittings find room beside it.
    const own = wallwork(ctx, (where, { group }) => {
      group.position.set(...{ N: [0, 0, -d / 2 + 0.002], S: [0, 0, d / 2 - 0.002], E: [w / 2 - 0.002, 0, 0], W: [-w / 2 + 0.002, 0, 0] }[where])
      group.rotation.y = { N: 0, S: PI, E: -PI / 2, W: PI / 2 }[where]
      group.traverse((m) => ((m.userData.hung = true), m.material?.userData.outlook && outlook(m, where)))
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
  // What stands on a table, a shelf or a bed darkens it a little: closely round its foot, faintly under the whole of it.
  const under = (g) => {
    g.updateMatrixWorld(true)
    const near = [9e9, -9e9, 9e9, -9e9], wide = [9e9, -9e9, 9e9, -9e9], v = new T.Vector3(), put = (b, p) => ((b[0] = Math.min(b[0], p.x)), (b[1] = max(b[1], p.x)), (b[2] = Math.min(b[2], p.z)), (b[3] = max(b[3], p.z)))
    let top = 0, low = 0
    const y = g.position.y
    g.traverse((m) => {
      if (!m.isMesh || m.isSkinnedMesh || m.material.isMeshBasicMaterial) return
      const p = m.geometry.attributes.position, step = max(1, Math.floor(p.count / 900))
      for (let i = 0; i < p.count; i += 1 + Math.floor(((i * 0.618) % 1) * 2 * (step - 1))) (v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld), (top = max(top, v.y - y)), (low = Math.min(low, v.y - y)), v.y < y + 0.012 && put(near, v), put(wide, v))
    })
    // What hangs, or leans with its foot lower down, rests on nothing here.
    if (y < 0.1 || low < -0.02 || near[1] <= near[0] || wide[1] - wide[0] > 0.8 || top < 0.003) return null
    const k = new Kit('under'), free = { min: { x: -99, z: -99 }, max: { x: 99, z: 99 } }
    restOn(k, near, 0.012 + Math.min(0.026, top * 0.6), y, free, 0)
    if (top > 0.03) restOn(k, wide, 0.03 + Math.min(0.4, top) * 0.22, y, free, 0.5)
    const { group } = k.done()
    group.userData.from = g.position.clone()
    group.traverse((m) => m.isMesh && ((m.material = restingUnder()), (m.renderOrder = 1), (m.castShadow = m.receiveShadow = false)))
    g.traverse((m) => m.isMesh && !m.material.transparent && !m.renderOrder && (m.renderOrder = 2))
    scene.add(group)
    return group
  }
  for (const t of desc.things) {
    yield 'thing ' + t.id
    if (t.make === 'bread') yield* bakeCrust()
    const g = (made[t.make] ?? (() => keepsake(t.make, t)))()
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
    const mark = under(g)
    things.push({ ...t, group: g, then, ring, mark, home: g.position.clone(), facing: g.rotation.y, lean: g.rotation.x, roll: g.rotation.z, seen: !!t.seen })
  }

  // What comes to hand only later (hands.js): there from the start, and not to be seen.
  const brought = new Map()
  for (const { id, brings } of desc.things) if (brings) {
    const b = (made[brings.make] ?? (() => keepsake(brings.make, { ...brings, id: id + '-brought' })))()
    b.position.set(...brings.moves[0].slice(1, 4))
    b.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true))
    b.visible = false
    scene.add(b)
    brought.set(id, b)
  }
  const work = hands()

  // ---------- people ----------
  // Draw the bedding over whoever lies at x, z. Falls back to a loose coverlet where there is no bed.
  const tuck = (x, z, y) => {
    const bed = beds.find((b) => Math.hypot(b.x - x, b.z - z) < 0.7)
    if (bed) bed.cover(true)
    else scene.add(coverlet(x, y + 0.1, z, desc.wall))
  }
  // Where one sits on stone or grass, there is no back to lean on.
  const backless = ['ring', 'steps', 'coil', 'terraces', 'gate', 'mornings', 'mist', 'landing']
  for (const who of desc.people ?? []) {
    yield 'person'
    const f = figure({ ...who.look, height: who.look.height ?? tall(who.look.age), turns: true })
    let [px, pz] = who.at,
      face = who.face ?? 0
    if (who.pose === 'sit') {
      // Nobody sits on air: on the chair that is there, or on one brought for them.
      const away = ([, x, z]) => Math.hypot(x - px, z - pz),
        chair = desc.props.filter(([p]) => ['seat', 'armchair'].includes(p)).sort((a, b) => away(a) - away(b))[0]
      if (chair && away(chair) < 0.85) [, px, pz, face = face] = chair
      else if (!backless.includes(desc.form) && !desc.props.some((p) => ['bench', 'sofa', 'shelter', 'rows', 'bed'].includes(p[0]) && away(p) < 1.7)) place(known.seat(), px, pz, face)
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
    if (who.raised) f.root.rotation.order = 'YXZ', (f.root.rotation.x = who.raised) // on two pillows, so that the face is seen from the foot of the bed
    const table = who.pose === 'sit' && desc.props.some(([p, x, z]) => ['table', 'desk'].includes(p) && Math.hypot(x - px, z - pz) < 1.5 && (x - px) * Math.sin(face) + (z - pz) * Math.cos(face) > 0.4)
    if (table && tall(who.look.age)) {
      // A cushion, so that a child's arms come to the top of the table.
      const cushion = new T.Mesh(new RoundedBoxGeometry(0.36, 0.1, 0.36, 4, 0.045), surface('wool', { u: 1.4, tint: who.look.cloth ?? 0xb08a5a }))
      cushion.position.set(px + 0.02 * Math.sin(face), 0.52, pz + 0.02 * Math.cos(face))
      cushion.rotation.y = face
      cushion.castShadow = cushion.receiveShadow = true
      scene.add(cushion)
    }
    f.pose(table ? 'table' : (who.pose ?? 'stand'))
    if (who.pose === 'sit' && backless.includes(desc.form)) f.upright()
    if (who.smile) f.smile(who.smile)
    scene.add(f.root)
    yield 'seat'
    f.fit(scene)
    if (who.pose === 'lie' && !who.line.startsWith('(')) f.wake()
    if (who.pose === 'lie') tuck(px, pz, 0.51)
    if (who.later) f.root.visible = false
    if (who.holds) f.tend(new T.Vector3(...who.holds))
    if (who.open) f.hands(who.open)
    if (who.plays) {
      const ends = ['L', 'R'].map((s) => { let b; f.root.traverse((o) => (b ??= o.isBone && o.name.endsWith(s + '_Hand') ? o : null)); return b }), it = plaything(who.plays)
      if (ends[0] && ends[1]) scene.add(it), toys.push({ it, ends, set: false })
    }
    const block = who.pose === 'stand' && !who.later && [who.at[0] - 0.28, who.at[1] - 0.28, who.at[0] + 0.28, who.at[1] + 0.28]
    cast.push({ ...who, minds: who.minds && new T.Vector3(...who.minds), at: [px, pz], figure: f, spoken: false, block })
    if (block) blockers.push(block)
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
    if (outside && !balcony && !desc.form) {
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
      const casing = surface('oak', { plain: true, tint: 0xcbc3b3, rough: 0.95, u: 2, v: 0.3, normal: 0.3 })
      for (const s of [-1, 1]) bar(casing, s * 0.51, 1.05, 0.0, 0.09, 2.12, 0.18, g)
      bar(casing, 0, 2.12, 0.0, 1.11, 0.09, 0.18, g)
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
    const at = g.localToWorld(new T.Vector3(0, 0, 0).setY(1.9).setZ(balcony ? 0.4 : outside ? -1.1 : -1.65)) // well inside the passage, so the frame is lit softly and not burnt out
    const glow = lamp(at.x, 1.95, at.z, { colour: 0xffc68a, power: outside ? 4 : 9, range: 5 })
    glow.intensity = outside ? 3 : desc.door ? (behind(ctx) === 'father' ? 3.2 : clinical && desc.sky === 'night' ? 2.6 : 8) : 0.01 // his father's lamp is turned low
    door = { x, z, light: glow, base: glow.intensity }
  }

  // Everything that stands on the floor darkens it: closely under each foot, faintly under the whole piece. One picture
  // of the floor, drawn once from what stands there, laid over it as a single sheet.
  const turf = outside && desc.floor === 'turf',
    pressed = []
  if (turf || balcony || desc.form) {
    const blob = new T.MeshBasicMaterial({ map: contact(), transparent: true, depthWrite: false, opacity: 0.3, color: 0x000000 })
    for (const [a, b, c, e] of blockers) {
      const s = new T.Mesh(plane, blob)
      s.position.set((a + c) / 2, 0.006, (b + e) / 2)
      s.scale.set((c - a) * 1.5 + 0.2, (e - b) * 1.5 + 0.2, 1)
      s.rotation.x = -PI / 2
      s.renderOrder = 1
      scene.add(s)
    }
  } else {
    const bodies = new Set(cast.map((p) => p.figure.root)),
      stands = [...scene.children, ...walls.children].filter((o) => !o.isLight && o !== walls && o !== floor && o !== view && o !== dome.mesh && !bodies.has(o) && !['rug', 'pendant'].includes(o.userData.prop)),
      shade = yield* footprints(stands, w + (outside ? 1.6 : 0), d + (outside ? 1.6 : 0))
    const sheet = new T.Mesh(new T.PlaneGeometry(w + (outside ? 1.6 : 0), d + (outside ? 1.6 : 0)).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false, opacity: outside ? 0.8 : 1 }))
    sheet.position.y = outside ? 0.012 : 0.0195 // just over the rugs
    sheet.renderOrder = 1
    scene.add(sheet)
    pressed.push(shade, sheet.material)
  }
  blockers.push(...kept)
  // A hanging lamp lays its light in a round on the table under it and, wider and fainter, on the floor. What is there
  // already is multiplied, so shadows stay shadows.
  const pools = []
  for (const [type, x, z] of desc.props) {
    if (type !== 'pendant') continue
    const round = (across, deep, y, reach, strength, px, pz, ry, flat = 0) => {
      const g = new T.PlaneGeometry(across, deep).rotateX(-PI / 2).rotateY(ry).translate(px - x, 0, pz - z),
        at = g.attributes.position
      for (let i = 0; i < 4; i++) g.attributes.uv.setXY(i, 0.5 + at.getX(i) / reach / 2, 0.5 + at.getZ(i) / reach / 2)
      const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: pool(flat), color: new T.Color(0xffd9a4).multiplyScalar(strength), transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: T.CustomBlending, blendSrc: T.DstColorFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }))
      m.position.set(x, y, z)
      m.renderOrder = 2
      scene.add(m)
      pools.push(m.material)
    }
    const bright = { day: 0.55, dawn: 0.75, dusk: 0.95, night: 1.2 }[desc.sky]
    round(3.4, 3.4, 0.021, 1.7, bright * 1.15, x, z, 0, 0.42)
    for (const [t, tx, tz, ry = 0] of desc.props) if (t === 'table' && Math.hypot(tx - x, tz - z) < 0.9) round(1.48, 0.84, 0.8025, 0.95, bright, tx, tz, ry)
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
  if (subject && subject.userData.prop === 'pendant') for (const m of pools) embers.push([m, m.color, m.color.clone()])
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
  const day0 = desc.into && { colour: hemi.color.clone(), air: hemi.intensity, then: new T.Color(AIR[desc.into === 'day' ? 'morning' : desc.into][0]), glow: new T.Color({ day: 0xfff2dc, dawn: 0xffd0a0, dusk: 0xff9a4c, night: 0x8fa8e8 }[desc.into]), power: { day: 1.5, dawn: 1, dusk: 0.95, night: 0.35 }[desc.into] }
  let lift = 0, lifted = 0, wishes = 0, turning = false, mellow = 0, strong = 0, lit = null, air0 = null
  const noon = { colour: sun.color.clone(), power: sun.intensity, low: new T.Color(0xff9a3c), up: new T.Color(0xfff0d6), high: sun.position.y }
  const swings = []
  scene.traverse((m) => m.userData.swing && swings.push(m))
  const runs = []
  scene.traverse((m) => m.userData.runs && runs.push(m))
  for (const l of shadowed) l.shadow.autoUpdate = false
  const bounds = balcony ? [-w / 2 + 0.35, -d / 2 + 0.35, w / 2 - 0.35, d / 2 - 0.3] : outside ? [way?.[0] < 0 ? -w / 2 : -w / 2 - 6, -d / 2, way?.[0] > 0 ? w / 2 : w / 2 + 6, d / 2 + 6] : [-w / 2 + 0.3, -d / 2 + 0.3, w / 2 - 0.3, d / 2 - 0.3]
  function free(x, z, r = 0.2) {
    const wide = r - 0.2 // a place with an outline of its own is asked at the shoulders as well
    if (formed?.inside ? !formed.inside(x, z) || (wide > 0 && [[wide, 0], [-wide, 0], [0, wide], [0, -wide]].some(([a, b]) => !formed.inside(x + a, z + b))) : x < bounds[0] || z < bounds[1] || x > bounds[2] || z > bounds[3]) return false
    for (const [a, b, c, e] of blockers) if (x > a - r && x < c + r && z > b - r && z < e + r) return false
    return true
  }
  /** The direction to step in to get round the furniture, as near to (gx, gz) as the floor allows; null when already there.
   *  `shun`: a round place [x, z, r] to keep out of. */
  function wayRound(x, z, gx, gz, shun) {
    const c = 0.15,
      nx = Math.ceil((bounds[2] - bounds[0]) / c) + 1,
      nz = Math.ceil((bounds[3] - bounds[1]) / c) + 1,
      px = (i) => bounds[0] + (i % nx) * c,
      pz = (i) => bounds[1] + Math.floor(i / nx) * c,
      open = (x, z) => free(x, z) && !(shun && Math.hypot(x - shun[0], z - shun[1]) < shun[2]),
      from = new Int32Array(nx * nz).fill(-1)
    // From the nearest open spot: between two grid points one may stand where neither is free.
    let start = -1, best = 0.3
    for (let i = 0; i < nx * nz; i++) {
      const far = Math.hypot(px(i) - x, pz(i) - z)
      if (far < best && open(px(i), pz(i))) (best = far), (start = i)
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
        if (j >= 0 && j < nx * nz && from[j] < 0 && open(px(j), pz(j))) (from[j] = i), queue.push(j)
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
  // People who sit together talk among themselves: one speaks with their hands, the others look at them, and now and then
  // somebody nods, takes a piece of bread, or looks up at whoever has joined them.
  const company = desc.company ? cast.filter((p) => p.figure.root.visible) : []
  let talk = -1
  const keep = (t, dt, eye) => {
    if (company.length < 2) return
    const round = Math.floor(t / 4.6), who = round % (company.length || 1)
    company.forEach((p, i) => {
      const other = company[i === who ? (i + 1 + (round % (company.length - 1))) % company.length : who],
        toYou = p.rested || (round + i * 2) % 5 === 0 || Math.hypot(eye.x - p.at[0], eye.z - p.at[1]) < 1.1
      const to = toYou ? eye : other.figure.head.getWorldPosition(new T.Vector3())
      p.turned ? p.turned.lerp(to, Math.min(1, dt * 2.4)) : (p.turned = to.clone())
      if (round === talk || p.rested) return
      if (i === who) p.figure.gesture('talk')
      else p.figure.gesture('rest'), (round + i) % 3 === 0 && p.figure.nod()
    })
    talk = round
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
    formed?.update?.(t, eye)
    // A wish made in a room is seen in it: slowly, everything there gets a little more light.
    // A room one knows is pale already: a wish lights it without washing it out.
    if (lift) (lifted += (Math.min(1.7, 0.4 + 0.6 * wishes) * (desc.as ? 0.35 : 1) - lifted) * Math.min(1, dt * 0.35)), burn(1 + 0.5 * lifted)
    // Where one sits a while the day goes on: the sun comes in more golden, and the lamps begin to count.
    if (turning || mellow > 0.001) {
      mellow += ((turning ? 1 : 0) - mellow) * Math.min(1, dt * (turning ? 0.16 : 0.5))
      sun.color.lerpColors(noon.colour, strong < 0 ? noon.up : noon.low, 0.95 * mellow), (sun.position.y = noon.high * (1 - (strong < 0 ? -0.3 : 0.42) * mellow)) // below zero: it is morning, and gets lighter
      // A hearth sets its own light every frame: whatever differs from what was put there last is the new measure.
      for (const e of lit) e[0].intensity !== e[2] && (e[1] = e[0].intensity), (e[2] = e[0].intensity = e[1] * Math.max(0.15, 1 + 1.1 * strong * mellow))
    }
    // Out of doors the hour itself goes over: sky, far light and water with it, and the small lamps are then what one sees by.
    if (day0 && mellow > 0.001) {
      const k = T.MathUtils.smoothstep(mellow, 0, 0.9)
      dome.into(desc.into, k)
      scene.background.copy(dome.low), scene.fog.color.copy(dome.low)
      hemi.color.lerpColors(day0.colour, day0.then, k), (hemi.intensity = T.MathUtils.lerp(day0.air, AIR[desc.into][1] * (desc.air ?? 1), k))
      sun.color.lerpColors(noon.colour, day0.glow, k), (sun.intensity = noon.power * T.MathUtils.lerp(1, day0.power, k))
      view.userData.hour?.(desc.into, k)
      formed?.hour?.(k)
    }
    // What fills the room between the lamps goes with both.
    if (lift || mellow > 0.001) (air0 ??= scene.environmentIntensity), (scene.environmentIntensity = air0 * (1 + 0.8 * lifted) * (1 + mellow * (strong < 0 ? -0.6 * strong : desc.into === 'night' ? -0.7 : -0.25)))
    work.update(dt, eye)
    if (dome.mesh.userData.time) dome.mesh.userData.time.value = gentle ? 0 : t
    for (const s of swings) s.rotation.z = sin(t * 3.1) * 0.42
    // A wound watch moves in small beats, five to the second.
    for (const s of runs) s.rotation.y = -((Math.floor(t * 5) / 5 + 17) / 60) * PI * 2
    keep(t, dt, eye)
    for (const p of cast) p.figure.update(t, p.minds ?? p.turned ?? eye, dt)
    // It keeps between the two hands, and comes after them when they move.
    for (const o of toys) {
      const [l, r] = o.ends.map((b) => b.getWorldPosition(new T.Vector3())), turn = Math.atan2(l.z - r.z, r.x - l.x), at = l.add(r).multiplyScalar(0.5)
      at.x -= 0.1 * sin(turn), at.z -= 0.1 * Math.cos(turn), at.y += 0.02
      o.set ? o.it.position.lerp(at, Math.min(1, dt * 5)) : o.it.position.copy(at), (o.set = true), (o.it.rotation.y = turn), gentle || o.it.userData.stir(t)
    }
    if (door && desc.door) door.light.intensity = door.base * (1 + 0.1 * sin(t * 1.1))
    if (opening && hinge) hinge.rotation.y += ((outside ? 1.3 : 1.75) - hinge.rotation.y) * Math.min(1, dt * 2.2)
    for (const th of things) if (th.mark && (th.mark.visible = th.group.visible && th.group.position.distanceToSquared(th.home) < 1e-4)) th.mark.position.subVectors(th.home, th.mark.userData.from)
    for (const th of things) th.ring.material.opacity = th.seen ? 0 : th === goal ? 0.75 + (gentle ? 0 : 0.25 * sin(t * 1.8)) : (0.3 + 0.2 * sin(t * 1.8)) * T.MathUtils.smoothstep(3.2 - Math.hypot(eye.x - th.home.x, eye.z - th.home.z), 0, 1.4)
    // People breathe and curtains stir, so shadows refresh in turn rather than all at once.
    // The lamp's cube of shadows costs most, so it takes the longer turn.
    if (tick < 4) for (const l of shadowed) l.shadow.needsUpdate = true
    else if (tick % 2 === 0) shadowed[tick % 6 === 0 && shadowed[1] ? 1 : 0].shadow.needsUpdate = true
  }
  const dispose = () => {
    clear(scene, cast)
    for (const m of [...embers.map(([m]) => m), ...pools, ...pressed]) m.dispose()
  }
  const lookAt = new T.Vector3(0, outside ? 1.7 : Math.min(1.5, h * 0.55), outside ? 1 : 0.2)
  return { scene, form: formed, things, cast, brought, use: (th) => work.start(th, { cast, brought }), warm: () => ((lift ||= scene.environmentIntensity), wishes++), turn: (on = true) => ((turning = !!on), on && (strong = +on), (lit ??= lamps.map((l) => [l]))), get light() { return (desc.glow ?? 1) * (formed?.light?.() ?? 1) * (1 - 0.3 * strong * mellow) * (1 + 0.14 * lifted) }, door: desc.door ? door : null, openDoor: () => (opening = true), tuck, free, wayRound, update, burn, dispose, walls, sun, hemi, lamps, shadowed, bounds, size: desc.size, outside, dome, centre: lookAt, key: sky.key, bounce: outside ? { day: 0.34, dawn: 0.26, dusk: 0.24, night: 0.08 }[desc.sky] : 0.85, scenery: [view, ...(outside ? [floor] : [])], fill }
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
/** Seen from above: how near the floor things come, as a soft dark picture w by d metres (the floor's own shape). */
function* footprints(stands, w, d) {
  const cell = 0.02,
    nx = Math.ceil(w / cell),
    nz = Math.ceil(d / cell),
    near = new Float32Array(nx * nz),
    wide = new Float32Array(nx * nz),
    p = [0, 1, 2].map(() => new T.Vector3()),
    box = new T.Box3()
  const dot = (into, x, z, v) => {
    const i = Math.floor((x + w / 2) / cell), j = Math.floor((z + d / 2) / cell)
    if (i >= 0 && j >= 0 && i < nx && j < nz && into[j * nx + i] < v) into[j * nx + i] = v
  }
  const line = (into, a, b, v) => {
    const n = Math.ceil(Math.max(abs(a[0] - b[0]), abs(a[1] - b[1])) / cell) + 1
    for (let i = 0; i <= n; i++) dot(into, a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, v)
  }
  const fill = (into, a, b, c, v) => {
    line(into, a, b, v), line(into, b, c, v), line(into, c, a, v)
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
    if (abs(area) < cell * cell) return
    const x0 = Math.max(-w / 2, Math.min(a[0], b[0], c[0])), x1 = Math.min(w / 2, Math.max(a[0], b[0], c[0])),
      z0 = Math.max(-d / 2, Math.min(a[1], b[1], c[1])), z1 = Math.min(d / 2, Math.max(a[1], b[1], c[1]))
    for (let z = z0; z <= z1; z += cell)
      for (let x = x0; x <= x1; x += cell) {
        const s = ((b[0] - x) * (c[1] - z) - (c[0] - x) * (b[1] - z)) / area,
          t = ((c[0] - x) * (a[1] - z) - (a[0] - x) * (c[1] - z)) / area
        if (s >= 0 && t >= 0 && s + t <= 1) dot(into, x, z, v)
      }
  }
  const LOW = 0.05, HIGH = 0.95
  for (const o of stands) {
    o.updateWorldMatrix(true, true)
    const meshes = []
    o.traverse((m) => m.isMesh && !m.isSkinnedMesh && !m.isInstancedMesh && m.geometry.attributes.position && !(m.material.transparent && (m.material.opacity < 0.95 || m.material === resting())) && meshes.push(m))
    for (const m of meshes) {
      const at = m.geometry.attributes.position, index = m.geometry.index, n = index ? index.count : at.count
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox()
      box.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld)
      if (box.min.y > HIGH || box.max.y < 0.03) continue
      for (let i = 0; i < n; i += 3) {
        if (i % 9000 === 8997) yield 'footprint' // a room merged into one piece is still drawn in short steps
        for (let k = 0; k < 3; k++) p[k].fromBufferAttribute(at, index ? index.getX(i + k) : i + k).applyMatrix4(m.matrixWorld)
        const lo = Math.min(p[0].y, p[1].y, p[2].y), hi = Math.max(p[0].y, p[1].y, p[2].y)
        if (lo > HIGH || hi < -0.05) continue
        const flat = p.map((v) => [v.x, v.z])
        if (hi < HIGH) fill(wide, ...flat, 1 - (lo + hi) / 2 / 1.25)
        if (lo > LOW) continue
        if (hi <= LOW) { fill(near, ...flat, 1); continue }
        // Only the part of it within reach of the floor.
        const cut = []
        for (let k = 0; k < 3; k++) {
          const a = p[k], b = p[(k + 1) % 3]
          if (a.y <= LOW) cut.push([a.x, a.z])
          if (a.y <= LOW !== b.y <= LOW) { const t = (LOW - a.y) / (b.y - a.y); cut.push([a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t]) }
        }
        for (let k = 1; k < cut.length; k++) line(near, cut[k - 1], cut[k], 1)
      }
      yield 'footprint'
    }
  }
  const other = new Float32Array(nx * nz)
  const blur = (from, to, r, step, along, across, over) => {
    for (let j = 0; j < across; j++) {
      let sum = 0
      const at = (i) => (i < 0 || i >= along ? 0 : from[j * over + i * step])
      for (let i = -r; i <= r; i++) sum += at(i)
      for (let i = 0; i < along; i++) (to[j * over + i * step] = sum / (2 * r + 1)), (sum += at(i + r + 1) - at(i - r))
    }
  }
  const soften = (f, r) => { for (let i = 0; i < 3; i++) blur(f, other, r, 1, nx, nz, nx), blur(other, f, r, nx, nz, nx, 1) }
  // A thin leg keeps its full dark under it: what blurring takes from a small spot is given back.
  // A broad foot does not need it: round a lamp's base it would draw a black ring.
  const thin = near.slice()
  soften(thin, 1)
  yield 'footprint'
  soften(near, 4)
  yield 'footprint'
  soften(wide, 7)
  yield 'footprint'
  const data = new Uint8Array(nx * nz * 4)
  let q = 9
  for (let i = 0; i < nx * nz; i++) {
    q = (q * 16807) % 2147483647 // scattered by half a step, so that the shade fades without rings
    // The picture's first row is the near edge of the floor.
    data[((nz - 1 - Math.floor(i / nx)) * nx + (i % nx)) * 4 + 3] = Math.min(255, 255 * (1 - (1 - 0.82 * (1 - Math.exp(-3 * thin[i])) * Math.max(0, 1 - 3 * near[i])) * (1 - 0.42 * (1 - Math.exp(-4 * near[i]))) * (1 - 0.85 * wide[i])) + q / 2147483647)
  }
  const t = new T.DataTexture(data, nx, nz)
  t.magFilter = T.LinearFilter
  t.minFilter = T.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 4
  t.flipY = false
  t.needsUpdate = true
  return t
}
const beams = {}
/** The round of light under a hanging lamp: full in the middle, gone at the rim, without rings. */
function pool(flat) {
  if (beams[flat]) return beams[flat]
  const n = 128, data = new Uint8Array(n * n * 4)
  let q = 5
  for (let i = 0; i < n * n; i++) {
    q = (q * 16807) % 2147483647
    const r = Math.max(0, Math.min(1, Math.hypot((i % n) - 63.5, Math.floor(i / n) - 63.5) / 62) - flat) / (1 - flat),
      v = Math.min(255, 254 * (1 - r * r * (3 - 2 * r)) ** 1.35 + q / 2147483647)
    data.set([v, v, v, 255], i * 4)
  }
  const beam = (beams[flat] = new T.DataTexture(data, n, n))
  beam.magFilter = beam.minFilter = T.LinearFilter
  beam.needsUpdate = true
  return beam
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
