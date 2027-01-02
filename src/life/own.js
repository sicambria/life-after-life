// [INVENTED] One's own two arms, as one sees them oneself: those of the life one is living, in its own skin and sleeves.
// They come up when something is held, carried, touched or offered, and are out of sight for the rest of the time.
import * as T from 'three'
import { figure } from '../shared/figure.js'
const { max, min, sin, cos, hypot, PI } = Math
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0), HAND = /_(Hand|Finger\w*)$/, ARM = /_(UpperArm|UpArmTwist\w*|Forearm|ForeTwist\w*|Hand|Finger\w*)$/
const spot = (b) => b.getWorldPosition(V())

/** Only what belongs to an arm is kept of a body. */
function pared(mesh, part) {
  const g = mesh.geometry.clone(), on = mesh.skeleton.bones.map((b) => part.test(b.name)), at = g.attributes.skinIndex, by = g.attributes.skinWeight, ix = g.index
  let kept = []
  const arm = (i) => { let w = 0; for (let k = 0; k < 4; k++) if (on[at.getComponent(i, k)]) w += by.getComponent(i, k); return w > (part === HAND ? 0.97 : 0.93) }
  for (let i = 0; i < (ix ? ix.count : at.count); i += 3) { const t = [0, 1, 2].map((k) => (ix ? ix.getX(i + k) : i + k)); if (t.every(arm)) kept.push(t) }
  // Scraps of a robe that hang near a shoulder are left out: only what is of one piece with a hand or a sleeve stays.
  const p = g.attributes.position, uv = g.attributes.uv, of = new Map(), root = [], find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i }, name = []
  for (let i = 0; i < p.count; i++) { const key = [p.getX(i), p.getY(i), p.getZ(i), ...(part === HAND ? [uv.getX(i), uv.getY(i)] : [])].map((v) => Math.round(v * 2e3)).join(); /* the hem round a hand has its own place in the picture */ of.has(key) || (of.set(key, root.length), root.push(root.length)), (name[i] = of.get(key)) }
  for (const [x, y, z] of kept) root[find(name[x])] = find(name[y]), (root[find(name[y])] = find(name[z]))
  const many = new Map()
  for (const [x] of kept) { const r = find(name[x]); many.set(r, (many.get(r) ?? 0) + 1) }
  const most = Math.max(0, ...many.values())
  kept = kept.filter(([x]) => many.get(find(name[x])) > most * (part === HAND ? 0.35 : 0.12)).flat()
  g.setIndex(kept), g.clearGroups()
  return [g, kept.length]
}

/** Where, in the picture of what is worn, the cloth high up on the arm is: a sleeve sewn on there takes its colour from it. */
function patch({ geometry: g, skeleton }) {
  const at = g.attributes.skinIndex, by = g.attributes.skinWeight, uv = g.attributes.uv, p = g.attributes.position, hand = new T.Vector3().setFromMatrixPosition(skeleton.boneInverses[skeleton.bones.findIndex((b) => /L_Hand$/.test(b.name))].clone().invert()), v = new T.Vector3()
  let far = 0, best = 0
  for (let n = 0; n < g.index.count; n++) {
    const i = g.index.getX(n)
    if (![0, 1, 2, 3].some((k) => /L_Up/.test(skeleton.bones[at.getComponent(i, k)].name) && by.getComponent(i, k) > 0.3)) continue
    const d = v.fromBufferAttribute(p, i).distanceTo(hand)
    if (d > far) (far = d), (best = i)
  }
  return [uv.getX(best), uv.getY(best)]
}

/** `update(dt, eye, yaw, want)`: want is { L, R }, each with a place for the wrist, where the fingers and the palm point, and how far they close. */
export function arms(look) {
  const who = figure({ ...look }), { root } = who, robed = (look.face ?? '').includes('~'), made = [], bones = {}
  let worn = null
  root.traverse((o) => {
    if (o.isBone || o.name.startsWith('Bip01')) bones[o.name.replace(/^Bip01_?/, '')] = o
    if (!o.isMesh) return
    if (!o.isSkinnedMesh || !/body|coat/.test(o.material.name) || /shawl/.test(o.material.name)) // a shawl lies on the shoulders, out of one's own sight
      return void (o.visible = false)
    const [g, n] = pared(o, robed ? HAND : ARM)
    made.push(g), (o.geometry = g)
    if (!robed && n && !(worn?.n > n)) worn = { n, at: patch(o), m: o.material }
    o.visible = n > 0, (o.castShadow = false)
  })
  // A robe's wide sleeve hangs from a whole robe, and a jacket's from a whole jacket. By itself an arm gets a sleeve of its own
  // where the cut would show: all of it on a robe, near the shoulder otherwise, of the very cloth that is worn.
  const own = robed || !worn, cloth = own ? new T.MeshStandardMaterial({ color: 0xd8cfbf, roughness: 0.95, side: T.DoubleSide }) : worn.m, sleeves = {}
  if (!own) cloth.side = T.DoubleSide
  for (const s of ['L', 'R']) {
    const g = new T.PlaneGeometry(1, 1, 32, 40), m = (sleeves[s] = new T.Mesh(g, cloth))
    if (!own) for (let i = 0, uv = g.attributes.uv; i < uv.count; i++) uv.setXY(i, ...worn.at)
    m.frustumCulled = false, m.receiveShadow = true, made.push(g), root.add(m)
  }
  const a1 = V(), a2 = V(), a3 = V(), mid = V(), dir = V(), u = V(), v = V(), behind = { L: V(), R: V() }
  function sew(side, A, E, C) {
    A = behind[side] // it goes on to where one's own shoulder is out of sight, however far one leans
    const m = sleeves[side], p = m.geometry.attributes.position
    for (let j = 0, n = 0; j <= 40; j++) {
      // From a hand's breadth before the wrist up to the shoulder, round the elbow in a soft bend.
      const k = j / 40, x = robed && root.scale.x < 1 ? 0.06 + k * 0.94 : robed ? -0.055 + k * 1.055 : 0.66 + k * 0.34, B = a3.copy(E).multiplyScalar(2).sub(a1.copy(A).add(C).multiplyScalar(0.5)).lerp(E, 0.45)
      mid.copy(C).multiplyScalar((1 - x) ** 2).addScaledVector(B, 2 * x * (1 - x)).addScaledVector(A, x * x)
      dir.copy(B).sub(C).multiplyScalar(1 - x).addScaledVector(a2.copy(A).sub(B), x).normalize()
      u.crossVectors(dir, UP).normalize(), v.crossVectors(u, dir).normalize()
      const wide = (root.scale.x < 1 ? 0.27 : 1) * (!robed ? 0.062 + 0.014 * k : (0.047 + 0.006 * Math.exp(-(((k - 0.035) / 0.014) ** 2)) + 0.034 * T.MathUtils.smoothstep(k, 0, 0.5) + 0.012 * k) * (k > 0.93 ? Math.sqrt(max(0, 1 - ((k - 0.93) / 0.07) ** 2)) : 1))
      for (let i = 0; i <= 32; i++, n++) {
        const a = (i / 32) * 2 * PI, fold = 1 + (0.075 * sin(a * 3 + k * 11) + 0.05 * sin(a * 7 - k * 17) + 0.03 * sin(k * 46 + a * 2)) * min(1, k * 6), hang = sin(a) < 0 ? 1 + 0.4 * sin(PI * min(1, k * 1.3)) : 1
        a2.copy(mid).addScaledVector(u, cos(a) * wide * fold).addScaledVector(v, sin(a) * wide * fold * hang)
        root.worldToLocal(a2), p.setXYZ(n, a2.x, a2.y, a2.z)
      }
    }
    p.needsUpdate = true, m.geometry.computeVertexNormals()
  }
  root.updateMatrixWorld(true)
  const rest = Object.values(bones).filter((b) => b.isBone).map((b) => [b, b.quaternion.clone()]), neck = spot(bones.Neck).sub(root.position), pq = new T.Quaternion(), q = new T.Quaternion()
  const swing = (bone, by) => { bone.parent.getWorldQuaternion(pq), bone.quaternion.premultiply(q.copy(by).premultiply(pq.clone().invert()).multiply(pq)), bone.updateWorldMatrix(false, true) }
  const between = (a, b) => new T.Quaternion().setFromUnitVectors(a.normalize(), b.normalize())
  const state = { L: { k: 0 }, R: { k: 0 } }
  const pose = (side, { k, place, fingers, palm, close = 0.3 }, low) => {
    const way = side === 'L' ? 1 : -1, [a, b, c] = ['UpperArm', 'Forearm', 'Hand'].map((n) => bones[side + '_' + n]), A = spot(a), l1 = A.distanceTo(spot(b)), l2 = spot(b).distanceTo(spot(c)), to = low.clone().lerp(place, k)
    const d = T.MathUtils.clamp(A.distanceTo(to), 0.12, l1 + l2 - 0.004), line = to.clone().sub(A).normalize(), out = UP.clone().multiplyScalar(-1).addScaledVector(V(1, 0, 0).applyQuaternion(root.quaternion), way * 0.55)
    // The elbow hangs, a little to the outside.
    out.addScaledVector(line, -out.dot(line)).normalize()
    const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), E = A.clone().addScaledVector(line, along).addScaledVector(out, Math.sqrt(max(0, l1 * l1 - along * along))), C = A.clone().addScaledVector(line, d)
    swing(a, between(spot(b).sub(A), E.clone().sub(A))), swing(b, between(spot(c).sub(spot(b)), C.sub(spot(b))))
    // Then the hand is turned until fingers and palm point where they should.
    const f = spot(bones[side + '_Finger2']).sub(spot(c)).normalize(), p = spot(bones[side + '_Finger1']).sub(spot(bones[side + '_Finger4'])).cross(f).multiplyScalar(-way)
    p.addScaledVector(f, -p.dot(f)).normalize()
    const g = fingers.clone().normalize(), h = palm.clone().addScaledVector(g, -palm.dot(g)).normalize(), was = new T.Matrix4().makeBasis(f, p, V().crossVectors(f, p)), now = new T.Matrix4().makeBasis(g, h, V().crossVectors(g, h)), full = new T.Quaternion().setFromRotationMatrix(now).multiply(new T.Quaternion().setFromRotationMatrix(was).invert())
    // The forearm takes half of the turn about its own length, as a real one does, so that no wrist is wrung.
    const limb = spot(c).sub(spot(b)).normalize(), twist = new T.Quaternion(limb.x * (full.x * limb.x + full.y * limb.y + full.z * limb.z), limb.y * (full.x * limb.x + full.y * limb.y + full.z * limb.z), limb.z * (full.x * limb.x + full.y * limb.y + full.z * limb.z), full.w).normalize()
    swing(b, new T.Quaternion().slerp(twist, 0.5)), swing(c, full.multiply(new T.Quaternion().slerp(twist, 0.5).invert()))
    sew(side, A, spot(b), spot(c))
    const bend = V().crossVectors(g, h).normalize()
    for (const n of [1, 2, 3, 4]) for (const [j, much] of [['', 0.8], ['1', 1], ['2', 0.7]]) { const x = bones[`${side}_Finger${n}${j}`]; x && swing(x, new T.Quaternion().setFromAxisAngle(bend, much * (close + 0.05 * n))) }
    for (const [j, much] of [['', 0.25], ['1', 0.35]]) { const x = bones[side + '_Finger0' + j]; x && swing(x, new T.Quaternion().setFromAxisAngle(bend, much * close * 1.6)) }
  }
  root.visible = false
  return {
    root,
    /** Where a wrist is, for somebody else's hand to find. */
    wrist: (side) => spot(bones[side + '_Hand']),
    update(dt, eye, yaw, want) {
      const ahead = V(-sin(yaw), 0, -cos(yaw)), right = V(cos(yaw), 0, -sin(yaw))
      for (const s of ['L', 'R']) {
        const h = state[s], w = want?.[s]
        if (w) {
          // What is followed is followed closely once it is reached; until then the hand comes up to it.
          if (!h.place || h.k < 0.02) h.place = w.place.clone(), h.fingers = w.fingers.clone(), h.palm = w.palm.clone()
          const n = 1 - Math.exp(-dt * 16)
          h.place.lerp(w.place, n), h.fingers.lerp(w.fingers, n * 0.6), h.palm.lerp(w.palm, n * 0.6), (h.close = (h.close ?? w.close ?? 0.3) + ((w.close ?? 0.3) - (h.close ?? 0.3)) * n * 0.5)
        }
        h.k = T.MathUtils.clamp(h.k + (w ? dt / 0.55 : -dt / 0.5), 0, 1)
      }
      root.visible = state.L.k > 0 || state.R.k > 0
      if (!root.visible) return
      for (const [b, at] of rest) b.quaternion.copy(at)
      const size = want?.size ?? root.scale.x
      root.scale.setScalar(want && !want.size ? 1 : size)
      // One leans toward what is a little too far away.
      const lean = V()
      for (const s of ['L', 'R']) if (want?.[s]) { const far = want[s].place.clone().sub(eye).setY(0), over = hypot(far.x, far.z) - (size < 1 ? 0.12 : 0.4); if (over > 0) lean.add(far.setLength(min(0.5, over)).multiplyScalar(state[s].k)) }
      if (want?.L && want?.R) lean.multiplyScalar(0.5)
      root.rotation.set(0, yaw + PI, 0)
      root.position.copy(eye).addScaledVector(ahead, -0.07).add(lean), (root.position.y = eye.y - (0.17 + neck.y) * root.scale.y - (size < 1 ? -0.08 : 0.25 * lean.length()))
      root.updateMatrixWorld(true)
      for (const [s, way] of [['L', -1], ['R', 1]]) {
        const h = state[s], low = eye.clone().addScaledVector(ahead, 0.16).addScaledVector(right, way * 0.3).addScaledVector(UP, -0.72), k = T.MathUtils.smootherstep(h.k, 0, 1)
        // An arm that is not needed is not there.
        bones[s + '_UpperArm'].scale.setScalar(h.k > 0 ? 1 : 1e-4)
        sleeves[s].visible = h.k > 0, behind[s].copy(eye).addScaledVector(ahead, size < 1 ? 0.2 : -0.22).addScaledVector(right, way * (size < 1 ? 0.1 : 0.24)).addScaledVector(UP, -0.34)
        if (!h.k) continue
        pose(s, h.place ? { ...h, k } : { k: 0, place: low, fingers: ahead.clone().addScaledVector(UP, -1), palm: right.clone().multiplyScalar(-way) }, low)
      }
    },
    dispose() { root.removeFromParent(), who.dispose(), own && cloth.dispose(), made.forEach((g) => g.dispose()) },
  }
}

/** What both hands do about a thing, seen from `eye`: under it, on it, or open. `box` is its own size about its own middle. */
export function grips(eye, yaw) {
  const F = V(-sin(yaw), 0, -cos(yaw)), S = V(cos(yaw), 0, -sin(yaw)), sum = (...p) => p.reduce((v, [d, k]) => v.addScaledVector(d, k), V())
  const at = (o, ...p) => o.clone().add(sum(...p))
  const under = (o, { wide, low, thin }, both) => {
    const one = (way, x) => ({ place: at(o, [F, -0.12], [S, way * x], [UP, low - (thin ? 0.05 : 0.035)], [F, thin ? 0.03 : 0]), fingers: sum([F, 1], [S, -way * 0.45], [UP, thin ? -0.02 : 0.12]), palm: UP.clone(), close: thin ? 0.1 : 0.38 }) // what is thin lies on the fingers, and none of them goes through it
    return both ? { L: one(-1, max(0.07, wide * 0.62)), R: one(1, max(0.07, wide * 0.62)) } : { R: one(1, 0.045) }
  }
  const over = (o, { high }) => ({ R: { place: at(o, [F, -0.1], [S, 0.05], [UP, high + 0.045]), fingers: sum([F, 1], [S, -0.35], [UP, -0.35]), palm: sum([UP, -1], [S, -0.25]), close: 0.5 } })
  const open = (both, lift = 0) => {
    const one = (way) => ({ place: at(eye, [F, 0.36], [S, way * (both ? 0.13 : 0.1)], [UP, -0.2 + lift]), fingers: sum([F, 1], [S, -way * 0.28], [UP, 0.1]), palm: sum([UP, 1], [S, -way * 0.12], [F, -0.12]), close: 0.16 })
    return both ? { L: one(-1), R: one(1) } : { R: one(1) }
  }
  const dip = (o) => ({ L: { place: at(o, [F, -0.13], [S, -0.09], [UP, 0.07]), fingers: sum([F, 1], [S, 0.3], [UP, -0.55]), palm: sum([UP, 0.5], [S, 0.8]), close: 0.3 }, R: { place: at(o, [F, -0.13], [S, 0.09], [UP, 0.07]), fingers: sum([F, 1], [S, -0.3], [UP, -0.55]), palm: sum([UP, 0.5], [S, -0.8]), close: 0.3 } })
  const warm = (o) => { const to = o.clone().sub(eye).setY(0).normalize(), one = (way) => ({ place: at(eye, [to, 0.34], [S, way * 0.15], [UP, -0.24]), fingers: sum([UP, 1], [to, 0.35], [S, -way * 0.1]), palm: to.clone(), close: 0.12 }); return { L: one(-1), R: one(1) } }
  // Held out to somebody, as far as `o`, and left there.
  const give = (o) => { const to = o.clone().sub(eye).setY(0).normalize(); return { R: { place: at(o, [to, -0.15], [UP, -0.02]), fingers: sum([to, 1], [UP, 0.06]), palm: sum([UP, 1], [S, -0.2]), close: 0.22 } } }
  // A very small hand, closed round one finger of a large one.
  const small = (o) => { const to = o.clone().sub(eye).normalize(); return { size: 0.44, R: { place: at(o, [to, -0.045], [UP, 0.012]), fingers: sum([to, 1], [S, -0.5], [UP, 0.1]), palm: sum([UP, -1], [S, -0.35]), close: 1.15 } } }
  return { under, over, open, dip, warm, give, small }
}
