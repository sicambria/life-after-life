// [INVENTED] What a thing does when it is used, so that the picture shows what the sentence says. In a scene (after.js) a
// thing may carry `moves: [[second, x, y, z, lean], ...]`, a way through the room; 'eye' for x is the mouth of whoever holds
// it, 'ear' the ear of whoever `takes` it, and 'home' the place it came from. `brings` is another thing that comes in the same way, unseen until then.
import { Vector3 } from 'three'
const { max, min, sin, cos } = Math
const ease = (k) => k * k * (3 - 2 * k)
export function hands() {
  const going = []
  // What is set going may come as a copy with other orders. How it lies belongs to the thing itself.
  const real = (th) => (Object.hasOwn(th, 'group') ? th : Object.getPrototypeOf(th))
  // [who, x, y, z]: a hand is put into another one, there.
  const hold = ([name, ...at], set) => set.cast.find((p) => p.name === name)?.figure.tend(new Vector3(...at))
  const along = (path, t, from, eye, who) => {
    let i = 0
    while (i < path.length - 1 && path[i + 1][0] <= t) i++
    const ear = () => { const h = who.head.getWorldPosition(new Vector3()), a = who.root.rotation.y; return [h.x - 0.105 * cos(a) + 0.03 * sin(a), h.y - 0.02, h.z + 0.105 * sin(a) + 0.03 * cos(a)] }
    const at = ([, x, y, z, lean = 0]) => (x === 'ear' ? [...ear(), y] : x === 'eye' ? [eye.x - 0.3 * sin(eye.yaw), eye.y - 0.13, eye.z - 0.3 * cos(eye.yaw), lean] : x === 'home' ? [from.x, from.y, from.z, lean] : [x, y, z, lean]),
      a = at(path[i]), b = at(path[min(i + 1, path.length - 1)]), k = path[i + 1] ? ease(max(0, min(1, (t - path[i][0]) / (path[i + 1][0] - path[i][0])))) : 1,
      far = Math.hypot(b[0] - a[0], b[2] - a[2])
    // Carried by hand it rises a little on the way, and is set down.
    return a.map((v, j) => v + (b[j] - v) * k + (j === 1 ? sin(k * Math.PI) * min(0.16, far * 0.16) : 0))
  }
  return {
    start(th, set) {
      // Somebody sets out: [name, x, z, after how long, where a hand is held out or 'wave', which way they then face], in from out of sight if they were not here yet.
      for (const [name, x, z, when = 0, reach, face] of th.sends ?? []) { const who = set.cast.find((p) => p.name === name); if (who) going.push({ who, x, z, when, reach, face, t: 0 }) }
      if (th.holds) hold(th.holds, set)
      // Whoever sits moves along a little, first leaning, then the whole of them: [person, dx, dz].
      if (th.slides) going.push({ slides: th.slides[0], dx: th.slides[1], dz: th.slides[2], t: 0, k: 0 })
      // Two people turn round each other, slowly, with small steps: [one, other, x, z].
      if (th.dances) {
        const [a, b, x, z] = th.dances, two = [a, b].map((n) => set.cast.find((p) => p.name === n))
        if (two.every(Boolean)) going.push({ dance: two.map((p) => ({ p, x: p.at[0] - x, z: p.at[1] - z, y: p.figure.root.rotation.y, hold: p.holds })), x, z, t: 0 })
      }
      const stir = () => { for (const [name, when, how] of th.stirs ?? []) { const who = set.cast.find((p) => p.name === name); if (who) going.push({ nod: who.figure, up: how === 'up' && who, t: 0, when }) } }
      if (!th.home) stir()
      if (!th.home || going.some((g) => g.th === th)) return // in words alone there is nothing to move
      const from = th.home.clone()
      // Taken up in both hands, and carried wherever they go: [who, after how long, how high, until].
      if (th.bears) for (const g of [...going]) if (g.bears && g.th.id === th.id) going.splice(going.indexOf(g), 1)
      if (th.bears) going.push({ bears: set.cast.find((p) => p.name === th.bears[0]), th, t: 0, when: th.bears[1], y: th.bears[2] ?? 1.02, until: th.bears[3] ?? 1e4 })
      if (th.moves) going.push({ th, by: th.takes && set.cast.find((p) => p.name === th.takes[0])?.figure, path: [[0, 'home'], ...th.moves], from, t: 0 })
      if (th.brings) { const b = set.brought.get(th.id); if (b) (b.visible = true), going.push({ group: b, path: th.brings.moves, from: b.position.clone(), t: 0, late: th.brings.moves[0][0] }) }
      // Hands that go along with what they hold: [who, x, y, z].
      for (const [name, ...to] of th.pulls ?? []) { const p = set.cast.find((p) => p.name === name); if (p) going.push({ pull: p, at: new Vector3(...p.holds), to: new Vector3(...to), t: 0 }) }
      if (th.takes) going.push({ takes: set.cast.find((p) => p.name === th.takes[0])?.figure, t: 0, when: th.takes[1], until: th.takes[2], of: th })
      stir()
    },
    update(dt, eye) {
      for (const g of [...going]) {
        if (g.who && going.find((o) => o.who === g.who) !== g) continue // one stretch of the way after another
        g.t += dt
        if (g.slides) {
          const p = g.slides, k = ease(max(0, min(1, (g.t - 0.7) / 1.5))), root = p.figure.root, lift = 0.018 * sin(k * Math.PI)
          root.position.x += g.dx * (k - g.k), root.position.z += g.dz * (k - g.k), (root.position.y += lift - (g.up ?? 0)), (root.rotation.z = 0.07 * Math.sign(g.dx || 1) * sin(k * Math.PI)), (p.at = [root.position.x, root.position.z]), (g.k = k), (g.up = lift)
          if (k === 1) going.splice(going.indexOf(g), 1)
          continue
        }
        if (g.pull) {
          const k = ease(max(0, min(1, (g.t - 0.6) / 1.8)))
          g.pull.figure.tend(new Vector3().lerpVectors(g.at, g.to, k))
          if (k === 1) going.splice(going.indexOf(g), 1)
          continue
        }
        if (g.dance) {
          const a = 0.42 * g.t, c = cos(a), s = sin(a), round = (x, z) => [g.x + x * c + z * s, g.z - x * s + z * c]
          for (const { p, x, z, y, hold } of g.dance) {
            const [px, pz] = round(x, z)
            if (!g.on) p.figure.walk(true, 0.45)
            p.figure.root.position.set(px, 0.006 * Math.abs(sin(g.t * 3)), pz), (p.figure.root.rotation.y = y + a)
            if (hold) { const [hx, hz] = round(hold[0] - g.x, hold[2] - g.z); p.figure.tend(new Vector3(hx, hold[1], hz)) }
          }
          g.on = true
          continue
        }
        if (g.bears) {
          const { root, hands: hold } = g.bears.figure
          if (g.t < g.when) continue
          if (!g.on) (g.on = true), g.bears.figure.hands('bear'), (g.from = g.th.home.clone())
          const k = ease(min(1, (g.t - g.when) / 0.9)), y = root.rotation.y
          // Whoever has risen from a chair stands a step in front of where they are anchored: what they carry goes by their body.
          const h = g.bears.figure.head.getWorldPosition(new Vector3()), on = (h.x - root.position.x) * sin(y) + (h.z - root.position.z) * cos(y), far = 0.36 + (on > 0.2 ? on - 0.03 : 0)
          g.th.home.lerpVectors(g.from, { x: root.position.x + far * sin(y), y: g.y, z: root.position.z + far * cos(y) }, k)
          if (k === 1) g.th.group.position.copy(g.th.home) // in the hands, not following after them
          real(g.th).facing = y + (g.th.askew ?? 0)
          g.th.group.visible = root.visible && g.th.home.distanceTo(eye) > 0.6 // nobody looks through cloth that is carried past
          if (g.t > g.until || !root.visible) g.bears.figure.hands(''), going.splice(going.indexOf(g), 1)
          continue
        }
        if (g.takes) {
          // A hand comes out for it, goes along with it, and lets go once it lies in the lap.
          if (g.t > g.until) g.takes.tend(null), going.splice(going.indexOf(g), 1)
          else if (g.t > g.when) g.takes.tend(g.of.home.clone(), g.of.home.distanceTo(g.takes.head.getWorldPosition(new Vector3())) < 0.22 ? 'ear' : 'hold')
          continue
        }
        if (g.who) {
          const { figure: f, at } = g.who, dx = g.x - at[0], dz = g.z - at[1], left = Math.hypot(dx, dz)
          if (g.t < g.when) continue
          // Whoever sits gets up first.
          if (g.who.pose === 'sit' && !g.rose) (g.rose = true), f.leave(true), (g.when = g.t + 1.5)
          if (g.t < g.when) continue
          if (!g.off) (g.off = true), (f.root.visible = true), f.walk(true), g.who.block && g.who.block.fill(1e4) // nobody is standing there any more
          f.root.rotation.y = Math.atan2(dx, dz)
          const step = Math.min(left, dt * 0.85)
          if (left > 0.02) (at[0] += (dx / left) * step), (at[1] += (dz / left) * step), f.root.position.set(at[0], f.root.position.y, at[1])
          else if (going.some((o) => o !== g && o.who === g.who)) going.splice(going.indexOf(g), 1)
          else if (g.reach === 'gone') (f.root.visible = false), (g.who.spoken = true), going.splice(going.indexOf(g), 1)
          else f.walk(false), (f.root.rotation.y = g.face ?? g.who.turn ?? Math.atan2(eye.x - at[0], eye.z - at[1])), g.reach && (g.reach === 'wave' ? f.gesture('wave') : f.tend(eye.clone().set(...g.reach))), going.splice(going.indexOf(g), 1)
          continue
        }
        if (g.nod) {
          if (g.t < g.when) continue
          if (!g.up) g.nod.nod(true), going.splice(going.indexOf(g), 1)
          // Somebody busy lifts their eyes for a while, past whoever is there, smiles, and goes back to what they were doing.
          else if (!g.on) { const { root } = g.nod, y = root.rotation.y; (g.on = true), (g.was = g.up.minds), g.nod.smile(1.6), (g.up.minds = new Vector3(root.position.x + 2 * sin(y + 0.5), 1.95, root.position.z + 2 * cos(y + 0.5))) }
          else if (g.t > g.when + 6) (g.up.minds = g.was), going.splice(going.indexOf(g), 1)
          continue
        }
        const end = g.path?.at(-1)[0]
        if (!g.path) { going.splice(going.indexOf(g), 1); continue }
        const [x, y, z, lean] = along(g.path, g.t, g.from, eye, g.by)
        if (g.th) g.th.home.set(x, y, z), (real(g.th).lean = lean)
        else g.group.position.set(x, y, z), (g.group.visible = g.t >= g.late)
        if (g.t > end) going.splice(going.indexOf(g), 1)
      }
    },
  }
}
