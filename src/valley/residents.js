// A hundred people who live in the valley. Each has an island, something they like doing there, and a way of
// pausing when a friend comes near. Their day goes on by itself; only the nearest few have a body at any moment.
import * as T from 'three'
import { figure, loadPerson, retire } from '../shared/figure.js'
import { hubs, deck, onDeck } from '../basins.js'
import { blocks, clear, materials } from '../places.js'
import { card } from '../base.js'
import { mood } from '../light.js'
import { gardenSeat } from './benches.js'
import index from './people/index.json'

const { sin, cos, hypot, atan2, PI, min, max, abs } = Math
const turnTo = (a, b) => atan2(sin(b - a), cos(b - a))
const LIVE = 7, // bodies at once
  SEEN = 50 // metres
const chance = (text) => {
  let h = 2166136261
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0
  return () => (h = Math.imul(h ^ (h >>> 15), 2246822519) + 0x9e3779b9 >>> 0) / 4294967296
}

// Places on every island, measured from its centre. Each is a list of stops: x, z, how long to stay, then where to look.
const S = -1, N = 1
const beds = [[N, 3], [S, 5], [N, 7], [S, 8], [N, 0], [S, 1]].map(([s, j]) => [0, 1, 2].map((k) => {
  const z = -13 + (j + k) * 6.5
  return { x: s * 8.5, z, stay: 17, look: [s * 10.5, 0.95, z], tend: [s * 9.42, 1.3, z] }
}))
const lanes = [
  [[2.3, 58, 7], [2.3, 22, 0], [2.3, -10, 8], [-2.3, -10, 0], [-2.3, 30, 5], [-2.3, 58, 0]],
  [[19, -4, 6], [19, 38, 0], [21.6, 38, 7], [21.6, -4, 0]],
  [[-19, 38, 6], [-19, -4, 0], [-21.6, -4, 7], [-21.6, 38, 0]],
  [[-30, 61.5, 8, 0], [30, 61.5, 8, 0]],
  [[62.5, -8, 7], [62.5, 44, 8]],
  [[-62.5, 44, 7], [-62.5, -8, 8]],
  [[7.3, -9.5, 0], [7.3, 57, 6], [6.9, 57, 0], [7.3, 20, 6]],
].map((lane) => lane.map(([x, z, stay]) => ({ x, z, stay })))
const shores = [[-9, 65], [11, 65], [-36, 65], [37, 65]].map(([x, z]) => [
  { x, z, stay: 46, look: [x, 1, z + 60] },
  { x: x + 7, z: z - 1, stay: 24, look: [x + 16, 1, z + 60] },
])
const desks = [[18.4, 13.5, N], [-18.4, 30.5, S], [18.4, 47 - 17, N], [-18.4, 13.5, S], [18.4, 22, N]].map(([x, z, s]) => [
  { x, z, stay: 52, look: [x - s * 0.62, 1.02, z], read: true },
  { x: x + s * 1.9, z: z + 2.2, stay: 9 },
])
// Whoever sits gets up now and then, goes a little way along the garden, and comes back to the seat.
const seats = [[22.7, 17, 8], [-22.7, 17, 8], [22.7, 36, -7], [-22.7, -3, 9]].map(([x, z, d]) => {
  const near = x - Math.sign(x) * 1.75, look = [0, 1.4, z]
  return [{ x, z, stay: 70, look, sit: true }, { x: near, z, stay: 0 }, { x: near, z: z + d, stay: 9, look: [0, 1.4, z + d] }, { x: near, z, stay: 0 }, { x: x - Math.sign(x) * 0.45, z, stay: 0.6, look, sit: true }]
})

function book() {
  const g = new T.Group(), wood = new T.MeshStandardMaterial({ color: 0x6b4a33, roughness: 0.7 }),
    paper = new T.MeshStandardMaterial({ color: 0xf1e7d2, roughness: 0.9 }), cover = new T.MeshStandardMaterial({ color: 0x5d2f2b, roughness: 0.75 })
  const put = (material, w, h, d, x, y, z, rx = 0, rz = 0) => {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), material)
    m.position.set(x, y, z), m.rotation.set(rx, 0, rz), (m.receiveShadow = true)
    return g.add(m), m
  }
  put(wood, 0.4, 0.05, 0.36, 0, 0.025, 0), put(wood, 0.07, 0.94, 0.07, 0, 0.5, 0)
  const top = new T.Group()
  g.add(top), top.position.set(0, 1.0, 0), (top.rotation.x = -0.36)
  for (const [m, w, h, d, y, z] of [[wood, 0.56, 0.03, 0.42, 0, 0], [wood, 0.56, 0.05, 0.03, 0.03, 0.2], [cover, 0.43, 0.012, 0.29, 0.022, 0.02]]) top.add(Object.assign(put(m, w, h, d, 0, 0, 0), {})), top.children.at(-1).position.set(0, y, z)
  for (const s of [-1, 1]) {
    const page = put(paper, 0.2, 0.018, 0.27, 0, 0, 0)
    top.add(page), page.position.set(s * 0.101, 0.038, 0.02), (page.rotation.z = -s * 0.09)
    for (let i = 0; i < 11; i++) {
      const line = put(cover, 0.15 - (i === 10 ? 0.07 : 0), 0.0006, 0.004, 0, 0, 0)
      page.add(line), line.position.set(0, 0.0095, -0.105 + i * 0.02), (line.material = lines)
    }
  }
  return g
}
const lines = new T.MeshBasicMaterial({ color: 0x8d8272 })

// People stay readable against a low sun: a little of their own colour comes back toward whoever looks at them. And they
// shine a little: a warm light along the edge of whoever stands here, over a soft one in the air around them.
export const lift = { value: 0.3 }
const ease = (from, to, k) => from + (to - from) * min(1, k)
function lifted(m) {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey()
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r)
    s.uniforms.lift = lift
    // On a head that edge would trace lips, lids and nostrils in white, and light the teeth of a closed mouth: there it
    // is all but gone, and a face has a warm light of its own instead, and the mouth keeps its own shade. Under an open sky teeth would turn blue: they stay ivory.
    const face = m.name.endsWith('head') && /bool eye=[^;]*mouth=/.test(s.fragmentShader)
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float lift;\nvoid main() {').replace('#include <opaque_fragment>', `outgoingLight+=diffuseColor.rgb*lift*${face ? '(mouth?.4:1.)*' : ''}(1.-.6*smoothstep(.3,.8,diffuseColor.g))*(.3+.7*max(0.,dot(normal,normalize(vViewPosition))))+vec3(1.,.86,.62)*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.6)*(.12+lift*.42)${face ? '*(eye||mouth?0.:.1)' : ''};${face ? 'if(!mouth)outgoingLight+=diffuseColor.rgb*vec3(1.,.92,.82)*(eye?.12:mix(.34,.12,smoothstep(.25,.75,diffuseColor.g)))*(.45+.55*max(0.,dot(normal,normalize(vViewPosition))));' : ''}\n${face ? 'if(mouth)outgoingLight=min(outgoingLight,outgoingLight.r*vec3(1.,.93,.8));' : ''}\n#include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => key + 'lift'
}

/** A bed that somebody tended together with the entrant: it opens, and is still in flower on every later visit. */
const kept = () => { try { return JSON.parse(localStorage.getItem('life.beds.v1')).filter((k) => /^-?\d+\.\d -?\d+\.\d( \d+)?$/.test(k)) } catch { return [] } }
const DROP = new T.SphereGeometry(0.013, 6, 4)
function flowering(x, z, open, own) {
  // The city's own flowers in white and blue, where the soil was bare: round the rim, each grown up out of the bed on its stems.
  const g = new T.Group(), roll = chance(`${x} ${z}`), at = new T.Object3D(), N = 22, tint = own ? [0, 0.35, 0.55, 0.15].map((k) => new T.Color(own).lerp(new T.Color(1, 1, 1), k)) : [0xffffff, 0xaeb4ff, 0xe3c8ff, 0x8f9dff].map((c) => new T.Color(c)), // in the colour of the life that watered it
    flowers = new T.InstancedMesh(card, materials.blossom, N * 2),
    water = new T.InstancedMesh(DROP, new T.MeshBasicMaterial({ color: 0xe9fbff, transparent: true, opacity: 0.85 }), 190)
  const heads = Array.from({ length: N }, (_, i) => { const a = (i / N) * 2 * PI + roll() * 0.12, d = 0.86 + roll() * 0.2; return { x: cos(a) * d, z: sin(a) * d, a: roll() * PI, late: roll() * 0.55, size: 0.62 + roll() * 0.3 } })
  heads.forEach((_, i) => { flowers.setColorAt(i * 2, tint[i % 4]), flowers.setColorAt(i * 2 + 1, tint[i % 4]) })
  g.add(flowers, water), g.position.set(x, deck, z)
  for (const o of g.children) o.frustumCulled = false
  let age = open ? 99 : 0
  function grow(dt) {
    if (age > 98 && dt) return
    age += dt
    heads.forEach((h, i) => {
      const k = max(1e-3, T.MathUtils.smoothstep(age, 1.2 + h.late * 4, 3.4 + h.late * 4)) * h.size
      for (const q of [0, 1]) at.position.set(h.x, 0.68 + k / 2, h.z), at.rotation.set(0, h.a + q * PI / 2, 0), at.scale.set(k * 0.9, k, 1), at.updateMatrix(), flowers.setMatrixAt(i * 2 + q, at.matrix)
    })
    water.visible = age < 4.5 && !document.body.classList.contains('gentle') // gently, the buds only open
    if (water.visible) for (let i = 0; i < 190; i++) {
      const f = (age * 1.5 + i / 190 * 7) % 1, a = i * 2.4, d = 0.75 * Math.sqrt((i % 61) / 61)
      at.rotation.set(0, 0, 0), at.position.set(cos(a) * d, 2.35 - f * 0.85, sin(a) * d), age < 3.4 || f > (age - 3.4) ? at.scale.set(1, 4.5, 1) : at.scale.setScalar(1e-3), at.updateMatrix(), water.setMatrixAt(i, at.matrix)
    }
    for (const o of g.children) o.instanceMatrix.needsUpdate = true
    if (age > 9) age = 99
  }
  grow(0)
  return { g, grow }
}

export function residents(scene) {
  const people = index.map((who) => ({ ...who, hub: hubs[who.hub] })),
    byId = new Map(people.map((r) => [r.id, r]))
  for (const hub of hubs) {
    const kinds = { beds: beds.slice(), stroll: lanes.slice(), water: shores.slice(), book: desks.slice(), bench: seats.slice() }
    for (const r of people.filter((r) => r.hub === hub && r.act !== 'pair')) {
      const stops = kinds[r.act].shift() ?? lanes[r.id.length % lanes.length]
      const roll = chance(r.id)
      r.stops = stops.map((s) => ({ ...s, x: hub.x + s.x, z: hub.z + s.z, look: s.look && [hub.x + s.look[0], deck + s.look[1], hub.z + s.look[2]], tend: s.tend && new T.Vector3(hub.x + s.tend[0], deck + s.tend[1], hub.z + s.tend[2]) }))
      r.roll = roll
      begin(r, Math.floor(roll() * (r.act === 'water' || r.act === 'book' || r.act === 'bench' ? 1 : stops.length)))
      const [first] = r.stops
      if (first.sit || first.read) {
        const thing = first.sit ? gardenSeat(1.7) : book(),
          [x, , z] = first.look,
          a = atan2(x - first.x, z - first.z)
        // Whoever reads has the book before them, and the page slopes toward them.
        thing.position.set(first.sit ? first.x : x, deck, first.sit ? first.z : z)
        thing.rotation.y = first.sit ? a : a + PI
        thing.traverse((o) => (o.castShadow = false))
        scene.add(thing)
        blocks.push([thing.position.x, thing.position.z, first.sit ? 0.8 : 0.42])
        r.thing = thing
      }
    }
    for (const r of people.filter((r) => r.hub === hub && r.act === 'pair')) {
      const other = (r.beside = byId.get(r.with))
      r.roll = chance(r.id)
      if (other.act === 'stroll') (r.yaw = other.yaw), ([r.x, r.z] = side(other))
      else {
        // Two who talk stand near each other, a little turned to the path.
        const [s] = other.stops, a = atan2(s.look[0] - s.x, s.look[2] - s.z) + (s.z > hub.z + 60 ? PI / 2 : 2.2)
        r.stops = [{ x: s.x + sin(a) * 1.35, z: s.z + cos(a) * 1.35, stay: 1e9, look: [s.x, deck + 1.5, s.z] }]
        begin(r, 0)
        other.stops.length = 1
        other.stops[0].stay = 1e9
      }
    }
  }
  function side(o) {
    return [o.x + cos(o.yaw) * 0.95 - sin(o.yaw) * 0.12, o.z - sin(o.yaw) * 0.95 - cos(o.yaw) * 0.12]
  }
  function begin(r, i) {
    const s = r.stops[(r.at = i)]
    r.x = s.x
    r.z = s.z
    r.yaw = s.look ? atan2(s.look[0] - s.x, s.look[2] - s.z) : r.roll() * 6.28
    r.left = s.stay * (0.3 + r.roll() * 0.7)
    r.going = false
  }
  /** Back on their own seat. */
  function home(r) {
    const [s] = r.stops
    Object.assign(r, { x: s.x, z: s.z, yaw: r.away, at: 0, away: null, going: false, look: s.look, left: s.stay * (0.7 + 0.6 * r.roll()) })
  }
  // ---------- their day ----------
  const from = new T.Vector3(), eye = new T.Vector3()
  const grown = new Map(), bedAt = (r) => { const s = r.stops?.[r.at]; return s?.tend && hypot(r.x - s.x, r.z - s.z) < 0.4 ? s : null }
  function flower(x, z, open, own) {
    const key = `${x.toFixed(1)} ${z.toFixed(1)}`
    if (grown.has(key)) return key
    const f = flowering(x, z, open, own)
    grown.set(key, f), scene.add(f.g)
    return key
  }
  let before = kept() // planted once the city's own flowers are there
  let guest = null, // whoever is in conversation with the entrant
    clock = 0
  function live(r, p, dt, grounded) {
    const far = hypot(p.x - r.x, p.z - r.z)
    // Someone who comes close is given time: whoever walks stops, and looks.
    r.noticed = grounded && far < (r.noticed ? 4.4 : 3.1)
    const stays = r === guest || r.noticed || (guest && (r.beside === guest || guest.beside === r))
    if (r.beside && !r.stops) {
      // Side by side: half a step behind, on the friend's left.
      const o = r.beside, [x, z] = side(o),
        d = hypot(x - r.x, z - r.z)
      r.going = !stays && (o.going || d > 0.5) && d > 0.03
      if (d > 6) (r.x = x), (r.z = z)
      if (r.going) {
        // Catching up is a slightly longer step, never a glide.
        const k = min(1, (min(1.42, 0.5 + d * 2.2 + (o.going ? o.speed ?? 1 : 0) * 0.9) * dt) / max(d, 1e-6)) * min(1, max(0, 1 + 2 * cos(turnTo(r.yaw, atan2(x - r.x, z - r.z))))) // a side step, never a step back
        const was = r.speed ?? 1
        r.speed = was + ((k * d) / max(dt, 1e-3) - was) * min(1, dt * 5)
        if (d > 0.02) (r.x += (x - r.x) * k), (r.z += (z - r.z) * k)
        r.yaw += turnTo(r.yaw, d > 0.5 ? atan2(x - r.x, z - r.z) : o.yaw) * min(1, dt * 3.5)
      }
      r.look = r.going ? null : [o.x, deck + 1.5, o.z]
      return
    }
    const s = r.stops[r.at]
    if (stays) return void (r.going = false), (r.halted = true)
    if (r.left > 0) {
      r.left -= dt
      r.look = s.look ?? null
      return
    }
    if (r.stops.length < 2) return void (r.left = 1e9)
    if (r.stops[0].sit && !r.stops[r.at].read) {
      const f = r.figure, last = r.stops.length - 1
      if (r.at === 0 && r.away == null) {
        // Up first, then away. Nobody leaves a seat unseen: they would have to be put back on it.
        if (!f || r.shown < 1) return void (r.left = 15)
        const out = f.leave().free()
        if (!out) return
        r.x = r.stops[last].x = s.x + sin(r.yaw) * out
        r.z = r.stops[last].z = s.z + cos(r.yaw) * out
        r.away = r.yaw
      } else if (r.at === last) {
        // Before the seat they turn their back to it, step by step, and sit down.
        const off = turnTo(r.yaw, r.away)
        r.look = null
        r.speed = 0.5
        if ((r.going = abs(off) > 0.02)) return void (r.yaw += Math.sign(off) * min(abs(off), 1.7 * dt))
        f.leave(false)
        return home(r)
      }
    }
    const next = r.stops[(r.at + 1) % r.stops.length], dx = next.x - r.x, dz = next.z - r.z, d = hypot(dx, dz)
    r.going = true
    r.look = null
    if (d < 0.12) {
      r.at = (r.at + 1) % r.stops.length
      r.going = !next.stay
      if (next.stay) r.speed = 0.5
      r.left = next.stay * (0.7 + 0.6 * r.roll())
      return
    }
    const off = turnTo(r.yaw, atan2(dx, dz))
    r.yaw += Math.sign(off) * min(abs(off) * 3.2, 1.7) * dt
    r.speed = ease(r.speed ?? 0.5, (abs(off) < 0.7 ? 1.18 : 0.5) * min(1, 0.45 + d), dt * 4)
    // Nobody steps backwards: the way ahead opens as they turn to it.
    const step = min(d, r.speed * max(0, cos(off)) * dt)
    if (grounded && hypot(p.x - r.x - (dx / d) * 0.8, p.z - r.z - (dz / d) * 0.8) < 0.7) return void (r.going = false)
    // Another walker in the way: one waits, and the one whose name comes later goes on.
    if (bodies.some((o) => o !== r && o.beside !== r && o.going && o.id > r.id && hypot(o.x - r.x - (dx / d) * 0.7, o.z - r.z - (dz / d) * 0.7) < 0.6)) return void (r.going = false)
    r.x += (dx / d) * step
    r.z += (dz / d) * step
  }
  // ---------- their bodies ----------
  let bodies = [], making = null
  const again = new Map() // whoever could not be brought is tried again later
  async function embody(r) {
    making = r
    try {
      const key = await loadPerson(r.id)
      if (!making) return retire(key)
      const seat = r.stops?.[0].sit
      const f = figure({ face: key, floor: deck, turns: !seat, shine: 2.1, manner: seat ? { rise: 'meet' } : {} })
      f.root.userData.resident = r.id
      f.root.traverse((o) => o.isSkinnedMesh && lifted(o.material))
      f.root.position.set(r.x, deck, r.z)
      f.root.rotation.y = r.yaw
      if (seat) f.pose('sit').fit(r.thing)
      else f.hands([null, 'clasp', 'before', null][Math.floor(r.roll() * 4)], r.roll() * 0.8 - 0.4)
      f.smile(0.34)
      f.fade((r.shown = 0.01))
      scene.add(f.root)
      Object.assign(r, { figure: f, key, walking: false, held: null })
      bodies.push(r)
    } catch (error) {
      console.warn('Resident', r.id, error)
      if (!r.figure) retire('person/' + r.id)
      r.missing = true
      clearTimeout(again.get(r))
      again.set(r, setTimeout(() => (r.missing = false), 6000))
    }
    making = null
  }
  function release(r) {
    bodies = bodies.filter((o) => o !== r)
    scene.remove(r.figure.root)
    r.figure.dispose()
    if (r.away != null) home(r)
    retire(r.key)
    r.figure = null
  }
  function embodied(r, p, t, dt) {
    const f = r.figure, near = r === guest || r.noticed
    if (r.shown < 1) {
      r.shown = min(1, r.shown + dt * (near ? 4 : 1.6))
      f.fade(r.shown)
      if (r.shown === 1) f.root.traverse((o) => o.isMesh && (o.castShadow = false)) // the valley's own shadows are drawn once
    }
    const body = f.root.children[0]
    if (r.going) f.walk(true, max(0.45, (r.speed ?? 1.18) / 1.18))
    if (r.going !== r.walking) {
      // What the feet had turned toward a friend becomes the way they set off from.
      if (r.going) (r.yaw += body.rotation.y), (body.rotation.y = 0)
      r.walking = r.going
      if (!r.going) f.walk(false)
    }
    const s = r.stops?.[r.at],
      busy = r.helped > clock && !r.going ? s?.tend && (r.aside ??= new T.Vector3()).copy(s.tend).lerp(from.set(r.x, deck + 1.02, r.z), 0.42) : // the leaves at the rim, not in among them
        !near && !r.going && r.left > 0 && (s?.tend || (s?.read && from.set(s.look[0] + sin(r.yaw + PI) * 0.06, deck + 1.05, s.look[2] + cos(r.yaw + PI) * 0.06)))
    if (busy ? !r.held : r.held) f.tend(busy || null), (r.held = !!busy)
    f.root.position.set(r.x, deck, r.z)
    f.root.rotation.y = r.yaw
    // Nobody fills the whole view by standing where the entrant's own eyes are.
    f.root.visible = r === guest || hypot(p.x - r.x, p.y - deck - 1.6, p.z - r.z) > 0.6
    // Eyes: on the entrant when they are near, else on what this person is doing.
    const sees = near || !r.look ? p : eye.set(...r.look)
    if (busy && clock % 9 > 6.4) eye.y += 0.35 // looking up now and then
    f.update(t, sees, dt)
  }
  return {
    people,
    byId,
    get bodies() { return bodies },
    /** `grounded`: the entrant is on foot. */
    update(p, t, dt, grounded, on = true) {
      clock = t
      lift.value = [0.45, 0.25, 0.26][mood.value]
      const hub = on && p.y < deck + 70 && p.y > deck - 6 ? hubs.find((h) => abs(p.x - h.x) < 120 && abs(p.z - h.z) < 120) : null
      const here = hub ? people.filter((r) => r.hub === hub) : []
      for (const r of here) live(r, p, dt, grounded)
      const reach = (r) => hypot(p.x - r.x, p.y - deck - 1.6, p.z - r.z) - (r.figure ? 5 : 0) - (r === guest || r.beside === guest && guest ? 99 : 0)
      const wanted = here.filter((r) => !r.missing && reach(r) < SEEN).sort((a, b) => reach(a) - reach(b)).slice(0, LIVE)
      for (const r of bodies) if (!wanted.includes(r)) release(r)
      if (!making) {
        const next = wanted.find((r) => !r.figure)
        if (next) embody(next)
      }
      for (const r of bodies) embodied(r, p, t, dt)
      if (before && materials.blossom) { for (const key of before) { const [x, z, own] = key.split(' ').map(Number); flower(x, z, true, own) }; before = null }
      for (const f of grown.values()) f.grow(dt)
    },
    /** Whoever the entrant is closest to, within `reach` metres. */
    nearest(p, reach) {
      let best = null, far = reach
      for (const r of bodies) {
        const d = hypot(p.x - r.x, p.y - deck - 1.6, p.z - r.z)
        if (d < far) (far = d), (best = r)
      }
      return best && { who: best, far }
    },
    talk(r) { guest = r },
    get flowering() { return grown.size },
    /** Whether whoever this is stands at a bed that has not been tended together yet. */
    bed(r) { const s = bedAt(r); return !!s && !grown.has(`${s.look[0].toFixed(1)} ${s.look[2].toFixed(1)}`) },
    /** Watered together: the hand goes back to the bed, the buds open, and it is kept. */
    water(r, own) {
      const s = bedAt(r)
      if (!s) return
      r.helped = clock + 7
      const key = flower(s.look[0], s.look[2], false, own) + (own ? ' ' + own : '')
      try { localStorage.setItem('life.beds.v1', JSON.stringify([...new Set([...kept(), key])])) } catch {}
    },
    /** A free place to stand before someone, and the way to face them. */
    before(r) {
      const facing = r.stops?.[r.at]
      const with_ = r.beside ?? people.find((o) => o.beside === r)
      let best = null, room = -1
      for (const turn of facing?.tend || facing?.read ? [2.1, -2.1, 1.6, -1.6, PI, 2.6, -2.6] : r.z > r.hub.z + 60 ? [PI, 2.3, -2.3, 1.7, -1.7] : [0, 0.6, -0.6, 1.4, -1.4, 2.3, -2.3, PI]) {
        const a = r.yaw + turn, x = r.x + sin(a) * 2.1, z = r.z + cos(a) * 2.1
        if (!clear(x, z) || !onDeck(x, z, -1)) continue
        // Two friends are both in view: the other stands beside whoever speaks, not behind them and not in the way.
        let free = with_ ? min(abs((with_.x - r.x) * cos(a) - (with_.z - r.z) * sin(a)) * 3, hypot(x - with_.x, z - with_.z)) : 9
        // Whoever happens to pass is neither where the entrant arrives nor between the two.
        for (const o of people) {
          if (o === r || o === with_ || o.hub !== r.hub) continue
          const along = max(0, min(2.6, (o.x - r.x) * sin(a) + (o.z - r.z) * cos(a)))
          free = min(free, hypot(o.x - r.x - sin(a) * along, o.z - r.z - cos(a) * along) * 2)
        }
        if (free > room + 0.4) (room = free), (best = [x, z, atan2(x - r.x, z - r.z)])
      }
      return best ?? [r.x, r.z + 2.1, 0]
    },
  }
}
