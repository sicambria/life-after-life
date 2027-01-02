import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { glb, likeness } from './store.js'
import { finishNow } from './ahead.js'

// People for every scene. Bodies, faces and motion: Microsoft Rocketbox (MIT), see
// cast/LICENSE-ROCKETBOX.md. Gaze, blinking, speech shapes and rest are driven here. Call loadCast() first.
const ready = new Map(),
  clips = {},
  making = {}
const V = (...a) => new T.Vector3(...a),
  UP = V(0, 1, 0),
  { sin, cos, min, max, PI } = Math,
  clamp = T.MathUtils.clamp,
  ease = (a, b, k) => a + (b - a) * k
// Children of ten or eleven: the face is longer already, and the head no longer so large for the body.
const grown = new Set(['Female_Child_01'])
const sexOf = (face) => (face.includes('Female') ? 'female' : 'male')
// Whoever sits keeps the seat's legs; whoever speaks lends the arms. So each clip is cut at the waist.
// The thighs hang from Spine on this rig, so Spine belongs below.
const LOW = /^Bip01_(Pelvis|Spine|[LR]_(Thigh|Calf|Foot|Toe0))\./
const ARM = /^Bip01_([LR])_(Clavicle|UpperArm|Forearm|Hand|Finger\d+)\./
const TALK = ['talk_open', 'talk_warm', 'talk_quiet', 'talk_lively']
const breathe = () => new Promise((r) => setTimeout(r))
const at = (track, t) => {
  track.reader ??= track.createInterpolant()
  return track.reader.evaluate(t)
}
/** The library has nobody speaking in a chair. Here the hands leave the lap or the table when the standing speaker's
 *  hands rise, and come back when they fall; the back keeps the sitter's own line and only borrows the movement. */
function seated(talk, sit, high) {
  const n = Math.ceil(talk.duration * 15),
    times = Float32Array.from({ length: n + 1 }, (_, i) => min(talk.duration, i / 15)),
    home = new Map(sit.tracks.map((t) => [t.name, t])),
    tracks = []
  const a = new T.Quaternion(), b = new T.Quaternion(), first = new T.Quaternion()
  for (const t of talk.tracks) {
    const own = home.get(t.name)
    if (LOW.test(t.name) || !own || t.ValueTypeName !== 'quaternion') continue
    const side = ARM.exec(t.name)?.[1],
      values = new Float32Array(times.length * 4)
    first.fromArray(at(t, 0)).invert()
    for (let i = 0; i <= n; i++) {
      a.fromArray(at(own, 0))
      b.fromArray(at(t, times[i]))
      if (side) a.slerp(b, high[side](times[i]))
      else a.multiply(b.premultiply(first))
      a.toArray(values, i * 4)
    }
    tracks.push(new T.QuaternionKeyframeTrack(t.name, times, values))
  }
  return new T.AnimationClip(talk.name, talk.duration, tracks)
}
async function prepare(sex) {
  const file = await glb('cast/anims-' + sex),
    rig = file.scene,
    whole = {}
  rig.updateMatrixWorld(true)
  const spot = (name) => rig.getObjectByName(name).getWorldPosition(V()),
    hips = spot('Bip01_Pelvis').y - spot('Bip01_L_Toe0').y
  for (let a of file.animations) {
    // Gaze already follows the visitor through the eye morphs. Clip rotations would aim the eyes a second time.
    a.tracks = a.tracks.filter((track) => !/_[LR]Eye\./.test(track.name))
    // Walk on the spot: the scene decides where a person goes.
    for (const t of a.tracks)
      if (/^Bip01(_Pelvis)?\.position$/.test(t.name) && a.name === 'walk') for (let i = 3; i < t.values.length; i += 3) for (const k of [0, 2]) t.values[i + k] = t.values[k]
    // A raised hand stays raised while someone waits: keep only the middle of the wave.
    if (a.name === 'wave') a = T.AnimationUtils.subclip(a, 'wave', Math.round(a.duration * 30 * 0.34), Math.round(a.duration * 30 * 0.62), 30)
    whole[a.name] = a
  }
  const part = (a, low) => new T.AnimationClip(a.name, a.duration, a.tracks.filter((t) => LOW.test(t.name) === low))
  const set = { hips, low: {}, up: {}, sit: {}, table: {} }
  for (const [name, a] of Object.entries(whole)) (set.low[name] = part(a, true)), (set.up[name] = part(a, false))
  set.sit.rest = set.up.sit_chair_idle
  set.table.rest = set.up.sit_table_idle
  const mixer = new T.AnimationMixer(rig)
  for (const name of TALK) {
    await breathe()
    const talk = whole[name],
      raised = { L: [], R: [] }
    mixer.stopAllAction()
    mixer.clipAction(talk).play()
    for (let i = 0; i <= talk.duration * 10; i++) {
      mixer.setTime(i / 10)
      rig.updateMatrixWorld(true)
      const from = spot('Bip01_Pelvis').y
      for (const s of ['L', 'R']) raised[s].push(T.MathUtils.smoothstep(spot(`Bip01_${s}_Hand`).y - from, -0.04, 0.12))
    }
    const high = Object.fromEntries(Object.entries(raised).map(([s, r]) => [s, (t) => ease(r[min(r.length - 1, Math.floor(t * 10))], r[min(r.length - 1, Math.floor(t * 10) + 1)], (t * 10) % 1)]))
    for (const kind of ['sit', 'table']) {
      await breathe()
      set[kind][name] = seated(talk, whole[`sit_${kind === 'sit' ? 'chair' : 'table'}_idle`], high)
    }
  }
  mixer.stopAllAction()
  mixer.uncacheRoot(rig)
  return set
}
// The clips were made on one grown body. Played as they are on a child, they would lift the feet off the floor.
const fitted = new Map()
function legsFor(id, set, rise) {
  if (Math.abs(rise - 1) < 0.005) return set.low
  if (!fitted.has(id))
    fitted.set(id, Object.fromEntries(Object.entries(set.low).map(([name, a]) => {
      const c = a.clone()
      for (const t of c.tracks) if (t.ValueTypeName === 'vector') t.values = t.values.map((v) => v * rise)
      return [name, c]
    })))
  return fitted.get(id)
}
export async function loadCast(faces) {
  const robes = faces.filter((f) => f.includes('~'))
  if (robes.length) return Promise.all([loadCast(faces.filter((f) => !f.includes('~'))), ...[...new Set(robes)].map(robed)])
  const want = [...new Set(faces)]
  await Promise.all([...new Set(want.map(sexOf))].map(async (sex) => (clips[sex] = await (making[sex] ??= prepare(sex)))))
  await Promise.all(want.map(async (face) => {
    const { scene } = await glb('cast/' + face)
    if (ready.has(face)) return
    scene.traverse((o) => {
      if (!o.material?.map) return
      o.material.map.userData.face = face
      if (o.material.name.endsWith('head')) ivory(o.material.map)
      if (face === 'Male_Adult_10' && o.material.name.endsWith('body')) stripes(o.material.map)
      if (o.isSkinnedMesh && o.material.name.endsWith('body')) sleeves(o)
    })
    if (/Child/.test(face)) youthen(scene, grown.has(face) ? 0.3 : 1)
    ready.set(face, scene)
  }))
}
const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
/** The same cloth on another body: `girth` in metres round the waist, `slim` how much narrower the shoulders are, `cloth`
 *  what the weave is multiplied by, `trim` the colour of a woven border and `sash` of a band round the waist, `legs` what trousers are
 *  dyed, however dark they were, `plain` a garment from before buttons: no placket, no standing collar. Hands, and with
 *  `bare` arms or legs, take the colour of the face. `under` is how far, in metres, it lies in beneath a cloth over the shoulders. */
function dress(mesh, { girth = 0, slim = 0, under = 0, plain, cloth, trim, sash, legs, tone, bare = '', wears }) {
  const g = (mesh.geometry = mesh.geometry.clone()),
    { position, skinIndex, skinWeight } = g.attributes,
    out = mesh.skeleton.bones[0].matrixWorld.clone().multiply(mesh.skeleton.boneInverses[0]).multiply(mesh.bindMatrix),
    back = out.clone().invert(),
    p = V(),
    flesh = new Float32Array(position.count),
    place = new Float32Array(position.count * 3),
    pos = new T.BufferAttribute(new Float32Array(position.count * 3), 3),
    names = mesh.skeleton.bones.map((b) => b.name),
    shown = new RegExp('Hand|Finger' + (bare.includes('arms') ? '|Forearm|ForeTwist' : '') + (bare.includes('legs') ? '|Calf|Foot|Toe' : '')),
    limb = /Clavicle|UpperArm|UpArm|Fore|Hand|Finger/
  for (let i = 0; i < position.count; i++) {
    let hand = 0, arm = 0
    for (let j = 0; j < 4; j++) {
      const w = skinWeight.getComponent(i, j), n = names[skinIndex.getComponent(i, j)]
      if (w && shown.test(n)) hand += w
      if (w && limb.test(n)) arm += w
    }
    flesh[i] = T.MathUtils.smoothstep(hand, 0.7, 0.95)
    p.fromBufferAttribute(position, i).applyMatrix4(out)
    place.set([p.y, p.z > 0 ? p.x : p.x < 0 ? -9 : 9, arm], i * 3)
    if (slim) p.x -= Math.sign(p.x) * min(Math.abs(p.x), 0.2) * slim * T.MathUtils.smoothstep(p.y, 0.9, 1.3) * (1 - T.MathUtils.smoothstep(p.y, 1.46, 1.52))
    if (under) {
      const k = under * T.MathUtils.smoothstep(p.y, 1.12, 1.26)
      p.z -= clamp((p.z + 0.02) * 0.6, -k, k)
      p.x -= clamp(p.x * 0.3, -k, k) * 0.5
      p.y -= k * 0.4 * T.MathUtils.smoothstep(p.y, 1.3, 1.42)
    }
    if (plain && p.y > 1.47) {
      // The standing collar lies down, and its edge rests on the neck.
      const k = T.MathUtils.smoothstep(p.y, 1.47, 1.51) * (1 - min(1, arm * 1.6))
      p.x *= 1 - 0.3 * k
      p.z = -0.02 + (p.z + 0.02) * (1 - 0.3 * k)
      p.y -= (p.y - 1.47) * 0.6 * k
    }
    if (girth) {
      const h = p.y, k = girth * (1 - min(1, arm * 1.6)) * T.MathUtils.smoothstep(h, 0.72, 1.02) * (1 - 0.72 * T.MathUtils.smoothstep(h, 1.12, 1.42)) * (1 - T.MathUtils.smoothstep(h, 1.4, 1.5)),
        r = Math.hypot(p.x, p.z - 0.01) || 1, front = 0.55 + 0.75 * max(0, (p.z - 0.01) / r)
      p.x += (p.x / r) * k * 0.6
      p.z += ((p.z - 0.01) / r) * k * front
    }
    pos.setXYZ(i, ...p.applyMatrix4(back).toArray())
  }
  g.setAttribute('position', pos)
  g.setAttribute('flesh', new T.BufferAttribute(flesh, 1))
  g.setAttribute('place', new T.BufferAttribute(place, 3))
  g.computeBoundingSphere()
  mesh.material = mesh.material.clone()
  mesh.material.userData.dress = { cloth: cloth ?? '#ffffff', trim, sash, legs, tone, plain: !!plain, white: /Business/.test(wears ?? '') } // plain values: a material's copy keeps nothing else
}
/** The cloth that hung from a head, from the shoulders down: a shawl, a mantle or a cape. */
const shawls = new Map()
let shade2
function drape(scene, old, { shawl: colour, slim = 0, girth = 0, plain, wears = LINEN }) {
  let body
  scene.traverse((o) => o.isSkinnedMesh && o.material.userData.dress && (body ??= o))
  const key = [wears, slim, girth, !!plain].join()
  if (!shawls.has(key)) shawls.set(key, woven(body, 1 - 0.8 * slim))
  const m = new T.MeshStandardMaterial({ name: 'shawl_body', color: colour ?? old.material.color, roughness: 0.92, side: T.DoubleSide })
  m.userData.shawl = true
  const shawl = new T.SkinnedMesh(shawls.get(key).clone(), m)
  shawl.name = old.name
  for (const k of ['castShadow', 'receiveShadow', 'frustumCulled']) shawl[k] = body[k]
  body.parent.add(shawl)
  shawl.position.copy(body.position), shawl.quaternion.copy(body.quaternion), shawl.scale.copy(body.scale)
  shawl.updateMatrixWorld(true)
  shawl.bind(body.skeleton, body.bindMatrix)
  old.removeFromParent()
}
/** A cloth laid over the shoulders: how far the dressed body reaches in every direction from the middle of the chest, evened out, and
 *  moved by the bones that move what lies under it. */
function woven(body, wide) {
  const A = 96, E = 60, C = V(0, 1.28, -0.015), p = V(), n = A * E, far = new Float32Array(n), pull = new Map(), high = 1.38, low = -1.2, cell = (a, e) => e * A + ((a % A) + A) % A,
    frame = (o) => o.skeleton.bones[0].matrixWorld.clone().multiply(o.skeleton.boneInverses[0]).multiply(o.bindMatrix)
  const { position, skinIndex, skinWeight } = body.geometry.attributes, out = frame(body)
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).applyMatrix4(out)
    if (p.y > 1.51 || p.y < 0.88 || Math.abs(p.x) > 0.27) continue
    p.sub(C)
    const r = p.length(), e = Math.round(((high - Math.asin(p.y / r)) / (high - low)) * (E - 1)), a = Math.round((Math.atan2(p.x, p.z) / (2 * PI)) * A)
    if (e < 0 || e >= E) continue
    const at = cell(a, e)
    far[at] = max(far[at], r)
    for (let j = 0; j < 4; j++) { const w = skinWeight.getComponent(i, j), b = skinIndex.getComponent(i, j); if (w) (pull.get(b) ?? pull.set(b, new Float32Array(n)).get(b))[at] += w }
  }
  // The robe has no shoulders of its own under the cloth: they are drawn from the collar down to where the sleeve begins.
  const under = (x, y, z) => y < 1.512 - 0.5 * max(0, x - 0.055) - 6 * max(0, x - 0.17) ** 2 - 12 * z * z
  const roof = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const e = high - (Math.floor(i / A) / (E - 1)) * (high - low), a = ((i % A) / A) * 2 * PI
    if (e < 0.6) continue
    let near = 0, far = 0.4
    for (let k = 0; k < 16; k++) { const m = (near + far) / 2; under((Math.abs(sin(a) * cos(e)) * m) / wide, C.y + sin(e) * m, cos(a) * cos(e) * m) ? (near = m) : (far = m) }
    roof[i] = near
  }
  // The four beside each; at the rims a cell stands in for the one that is not there.
  const by = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([x, y]) => Int16Array.from(far, (_, i) => cell((i % A) + x, clamp(Math.floor(i / A) + y, 0, E - 1)))), [W, X, N, S] = by
  const even = (list, times) => { for (let k = 0; k < times; k++) { const to = new Float32Array(n); for (let i = 0; i < n; i++) to[i] = list[i] / 2 + (list[W[i]] + list[X[i]] + list[N[i]] + list[S[i]]) / 8; list = to } return list }
  // Directions nothing was found in take after their neighbours.
  const fill = (lists, known) => {
    for (let left = 60; left-- && known.includes(0); ) {
      const was = known.slice()
      for (let i = 0; i < n; i++) if (!was[i]) {
        let count = 0
        for (const b of by) count += was[b[i]]
        if (count) { known[i] = 1; for (const l of lists) { let sum = 0; for (const b of by) if (was[b[i]]) sum += l[b[i]]; l[i] = sum / count } }
      }
    }
  }
  const full = far.map((v, i) => max(v, roof[i])), pulls = [...pull.values()], held = new Uint8Array(n)
  for (let i = 0; i < n; i++) { const all = pulls.reduce((x, l) => x + l[i], 0); if (all) { held[i] = 1; for (const l of pulls) l[i] /= all } }
  fill([full], Uint8Array.from(full, (v) => +(v > 0)))
  fill(pulls, held)
  // Evened until no crease of what is under it shows, then lifted, as evenly, wherever that would come through.
  let r = even(full, 12), lift = full.map((v, i) => max(0, v - r[i]))
  for (let k = 0; k < 4; k++) lift = lift.map((v, i) => max(v, lift[W[i]], lift[X[i]], lift[N[i]], lift[S[i]]))
  lift = even(lift, 8)
  r = r.map((v, i) => v + lift[i])
  const w = [...pull.keys()].map((b) => [b, even(pull.get(b), 14)])
  const back = frame(body).invert(), pos = new Float32Array(n * 3), rest = new Float32Array(n * 3), bones = new Uint16Array(n * 4), weights = new Float32Array(n * 4), index = []
  for (let i = 0; i < n; i++) {
    const e = high - (Math.floor(i / A) / (E - 1)) * (high - low), a = ((i % A) / A) * 2 * PI, neck = T.MathUtils.smoothstep(e, 0.75, 1.15)
    // Loose folds that begin at the neck and open downward.
    const loose = (1 - neck) * (0.45 + 0.55 * T.MathUtils.smoothstep(0.5 - e, 0, 0.9)), fold = loose * (0.0075 * (1 + sin(a * 11 + 1.6 * sin(a * 3 + 1) + 0.9 * sin(e * 2))) + 0.003 * (1 + sin(a * 23 + 2 * sin(e * 3))))
    p.set(sin(a) * cos(e), sin(e), cos(a) * cos(e)).multiplyScalar(r[i] + 0.005 + fold).add(C)
    p.toArray(rest, i * 3)
    p.applyMatrix4(back).toArray(pos, i * 3)
    const top = w.map(([b, l]) => [b, l[i]]).sort((x, y) => y[1] - x[1]).slice(0, 4), all = top.reduce((x, [, v]) => x + v, 0) || 1
    top.forEach(([b, v], j) => ((bones[i * 4 + j] = b), (weights[i * 4 + j] = v / all)))
  }
  for (let e = 0; e < E - 1; e++) for (let a = 0; a < A; a++) { const [q, u, v, x] = [cell(a, e), cell(a + 1, e), cell(a, e + 1), cell(a + 1, e + 1)]; if (rest[q * 3 + 1] > 0.96) index.push(q, v, u, u, v, x) }
  const g = new T.BufferGeometry()
  g.setIndex(index)
  for (const [name, list, size] of [['position', pos, 3], ['rest', rest, 3], ['skinIndex', bones, 4], ['skinWeight', weights, 4]]) g.setAttribute(name, new T.BufferAttribute(list, size))
  g.computeVertexNormals()
  return g
}
/** Its edge is a line drawn through the cloth and not the edge of any triangle: round over the shoulders, coming to a point behind, and
 *  two ends that hang down in front. */
function hemmed(m) {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey()
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r)
    s.vertexShader = 'attribute vec3 rest;varying vec3 vRest;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRest=rest;')
    // How it falls: in upright pleats down the two ends, in hanging bows across the back, and spreading from the neck over the shoulders.
    s.fragmentShader = `varying vec3 vRest;
float pleat(vec3 p){
  float ends=sin(p.x*155.+1.3*sin(p.y*7.+p.x*9.))+.45*sin(p.x*290.+2.*sin(p.y*5.));
  float bows=sin((p.y+1.9*p.x*p.x)*88.+1.4*sin(p.x*13.+p.y*4.))*.8+.35*sin((p.y+2.6*p.x*p.x)*170.);
  float a=atan(p.x,p.z+.012),round=sin(a*19.+1.5*sin(a*4.)+p.y*9.)+.4*sin(a*37.+p.y*14.);
  float low=smoothstep(1.43,1.3,p.y),rear=smoothstep(.0,-.06,p.z);
  return mix(round*.9*smoothstep(.07,.13,length(p.xz)),mix(ends,bows,rear),low)*.0024;
}
` + s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
 {float h=pleat(vRest);vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float det=dot(sx,r1)*faceDirection;
  normal=normalize(abs(det)*normal-sign(det)*(dFdx(h)*r1+dFdy(h)*r2));}`).replace('#include <map_fragment>', `
 {float x=abs(vRest.x),y=vRest.y,down=max(0.,1.53-y),behind=smoothstep(.0,-.05,vRest.z);
  float over=.25*(1.-length(vec2(x/.243,down/.25))),tip=.25*(1.-pow(pow(x/.25,1.6)+pow(down/.42,1.6),.625));
  float ends=min(.132+.03*down-x,y-1.0-.3*max(0.,.1-x));
  float front=min(max(over,ends),x-mix(.03,.062,smoothstep(1.05,1.46,y)));
  float edge=min(mix(front,tip,behind),y<1.44?.2:length(vec2(vRest.x,vRest.z+.012))-.074);
  if(edge<0.)discard;
  diffuseColor.rgb*=mix(.82,1.,smoothstep(.0,.0025,abs(edge-.01)))*(.97+.03*sin(vRest.y*1100.)*sin(vRest.x*1100.));}`)
  }
  m.customProgramCacheKey = () => key + 'shawl'
  return m
}
/** A rim with corners. */
function frame(w, bar) {
  const at = Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * 2 * PI, c = cos(a), d = sin(a); return V(Math.sign(c) * Math.abs(c) ** 0.55 * w, Math.sign(d) * Math.abs(d) ** 0.55 * w, 0) })
  return new T.TubeGeometry(new T.CatmullRomCurve3(at, true), 64, bar, 7, true)
}
/** Glasses and hats, made to this face's own measures and carried by the head. */
function outfit(face, head) {
  const g = new T.Group(), [r, l] = face.eyes.map((e) => V(...e)).sort((a, b) => a.x - b.x),
    add = (geo, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o }
  if (face.glasses) {
    const thick = face.glasses === 'thick', metal = new T.MeshStandardMaterial(thick ? { color: 0x1d130d, roughness: 0.35 } : { color: face.glasses === 'thin' ? 0x5b4a35 : 0x4b4b4e, metalness: 0.8, roughness: 0.35 }),
      lens = new T.MeshPhysicalMaterial({ name: 'lens', color: 0xffffff, transparent: true, opacity: 0.09, roughness: 0.04, depthWrite: false }),
      wide = face.glasses === 'round' ? 0.0205 : thick ? 0.026 : 0.0245, high = face.glasses === 'round' ? 1 : 0.78, z = max(r.z, l.z) + 0.014, y = (r.y + l.y) / 2 - 0.002, bar = thick ? 0.0019 : 0.0009
    for (const e of face.glasses === 'monocle' ? [r] : [r, l]) {
      add(thick ? frame(wide, bar) : new T.TorusGeometry(wide, bar, 8, 36), metal, e.x, y, z).scale.y = high
      add(new T.CircleGeometry(wide, 28), lens, e.x, y, z).scale.y = high
      if (face.glasses === 'monocle') continue
      const side = Math.sign(e.x), from = V(e.x + side * wide, y + 0.004, z), to = V(side * (face.wide / 2 + 0.006), y + 0.004, z - 0.03), ear = V(side * (face.wide / 2 + 0.004), y, z - 0.105)
      add(new T.TubeGeometry(new T.CatmullRomCurve3([from, to, ear]), 14, bar, 6), metal)
    }
    if (face.glasses !== 'monocle') add(new T.TubeGeometry(new T.CatmullRomCurve3([V(r.x + wide, y + 0.003, z), V(0, y + 0.008, z + 0.003), V(l.x - wide, y + 0.003, z)]), 10, bar, 6), metal)
  }
  if (face.hair3) {
    // The library's own locks (tools/faces.py), at this head's measures and in this person's colour.
    const h = face.hair3, at = new Int16Array(bytes(face.locks).buffer), uv = new Int16Array(bytes(h.uv).buffer), n = new Int8Array(bytes(h.normal).buffer),
      color = new T.Color(face.lock).multiplyScalar(1.7), common = { map: h.map, color, roughness: 1, specularIntensity: 0.2, side: T.DoubleSide }
    for (const part of ['shell', 'index']) {
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.BufferAttribute(Float32Array.from(at, (v, i) => v / 1e5 + (i % 3 === 1 ? face.mid : 0)), 3))
      geo.setAttribute('uv', new T.BufferAttribute(Float32Array.from(uv, (v) => v / 16384), 2))
      geo.setIndex(new T.BufferAttribute(new Uint16Array(bytes(h[part]).buffer), 1))
      geo.computeVertexNormals()
      geo.userData.round = V(0, face.mid + 0.03, -0.01) // the middle of the skull, in metres as here
      // The round of the hair is cut into pieces on its sheet: both sides of a cut share one direction.
      if (part === 'shell') for (let i = 0; i < n.length; i++) geo.attributes.normal.array[i] = n[i] / 127
      add(geo, new T.MeshPhysicalMaterial(part === 'shell' ? { ...common, name: 'locks_shell', alphaTest: 0.14 } : { ...common, name: 'locks_opacity', transparent: true }))
    }
  }
  if (!g.children.length) return
  g.applyMatrix4(head.from)
  g.userData.outfit = true
  head.to.add(g)
}
/** Added to whatever else is done to a body's material. */
function dyed(m) {
  const { cloth, trim, sash, legs, tone, plain, white } = m.userData.dress, before = m.onBeforeCompile, key = m.customProgramCacheKey?.() ?? ''
  m.onBeforeCompile = (s, r) => {
    before?.call(m, s, r)
    Object.assign(s.uniforms, { clothDye: { value: Array.isArray(cloth) ? new T.Color(...cloth) : new T.Color(cloth) }, whites: { value: white ? 1 : 0 }, plainly: { value: plain ? 1 : 0 }, fleshTone: { value: new T.Vector3(...tone) }, trimDye: { value: new T.Vector4(...new T.Color(trim ?? 0).toArray(), trim ? 1 : 0) }, sashDye: { value: new T.Vector4(...new T.Color(sash ?? 0).toArray(), sash ? 1 : 0) }, legsDye: { value: new T.Vector4(...new T.Color(legs ?? 0).toArray(), legs ? 1 : 0) } })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float flesh;attribute vec3 place;varying float vFlesh;varying vec3 vPlace;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vFlesh=flesh;vPlace=place;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 clothDye,fleshTone;uniform vec4 trimDye,sashDye,legsDye;uniform float whites,plainly;varying float vFlesh;varying vec3 vPlace;\nfloat strip(float x,float a,float b){return smoothstep(a-.002,a+.002,x)*(1.-smoothstep(b-.002,b+.002,x));}').replace('#include <map_fragment>', `#include <map_fragment>
  // Where buttons were sewn, only the weave is left.
  float sewn=plainly*(1.-smoothstep(.035,.055,abs(vPlace.y)))*step(.6,vPlace.x)*(1.-smoothstep(.3,.6,vPlace.z));
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*texture2D(map,vMapUv,6.).rgb*(.94+.06*sin(vPlace.x*2600.)),sewn);
 {float light=smoothstep(.22,.45,dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)));diffuseColor.rgb*=mix(mix(clothDye,vec3(1.),light*whites),fleshTone,vFlesh);
  {float l=dot(texture2D(map,vMapUv).rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(diffuseColor.rgb,legsDye.rgb*min(1.,.62+l*3.2),strip(vPlace.x,.1,.985)*(1.-smoothstep(.3,.6,vPlace.z))*legsDye.a*(1.-vFlesh));}
  // A woven border at the hem and down the front, with a small figure in it, and a folded band at the waist.
  float y=vPlace.x,x=abs(vPlace.y),body=1.-smoothstep(.3,.6,vPlace.z),weave=dot(diffuseColor.rgb,vec3(.3,.59,.11));
  float hem=strip(y,.115,.165)+strip(y,.18,.187)+strip(y,.093,.1),front=(strip(x,-.1,.016)+strip(x,.022,.026))*step(.19,y)*step(y,1.5);
  float knot=.72+.5*step(.0,sin(y*190.)*cos(x*190.));
  diffuseColor.rgb=mix(diffuseColor.rgb,trimDye.rgb*knot*mix(.55,1.1,weave),clamp(hem+front,0.,1.)*body*trimDye.a*(1.-vFlesh));
  float fold=.72+.28*sin(y*330.+vPlace.y*22.);
  diffuseColor.rgb=mix(diffuseColor.rgb,sashDye.rgb*fold,strip(y,1.0,1.075)*body*sashDye.a*(1.-vFlesh));}`).replace('#include <normal_fragment_maps>', 'vec3 worn=normal;\n#include <normal_fragment_maps>\n normal=normalize(mix(normal,worn,sewn));').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.92,sewn);')
  }
  m.customProgramCacheKey = () => key + 'dyed'
}
/** One head on another's shoulders, where the clothes come from a body other than the head's own. */
function shoulders(scene, cloth, face) {
  scene.updateMatrixWorld(true)
  if (cloth !== face.base) {
    // One head on another's shoulders: all of these bodies share one set of bones, each with its own measures.
    const bones = {}, old = []
    scene.traverse((o) => (o.isBone && (bones[o.name] = o), o.isMesh && !/(body|stetoskop)$/.test(o.material.name) && !(face.shawl && o.material.name.endsWith('keffiyeh')) && old.push(o)))
    const home = old.find((o) => o.material.name.endsWith('head')).parent
    old.forEach((o) => o.removeFromParent())
    ready.get(face.base).updateMatrixWorld(true)
    // Eyes, lids, brows and jaw stay where this head has them; another body's would roll the eyes and pull the face.
    let own
    ready.get(face.base).traverse((o) => o.isBone && /Head$/.test(o.name) && (own ??= o))
    own.traverse((o) => o !== own && bones[o.name] && (bones[o.name].position.copy(o.position), bones[o.name].quaternion.copy(o.quaternion), bones[o.name].scale.copy(o.scale)))
    ready.get(face.base).traverse((o) => {
      if (!o.isSkinnedMesh || o.material.name.endsWith('body')) return
      const head = o.clone()
      home.add(head)
      head.bind(new T.Skeleton(o.skeleton.bones.map((b) => bones[b.name]), o.skeleton.boneInverses), o.bindMatrix)
      head.userData.from = o
    })
    scene.updateMatrixWorld(true)
  }
}
const LINEN = 'Male_Adult_19'
/** Loose linen on anybody of the cast, as the people of the valley wear it: 'Female_Adult_15~d6cdbc~shawl~sash', colours in hex. */
async function robed(key) {
  const [base, cloth, shawl, sash] = key.split('~'), woman = base.includes('Female')
  await loadCast([LINEN, base])
  if (ready.has(key)) return
  const scene = clone(ready.get(LINEN)), face = { base, wears: LINEN, cloth: '#' + cloth, shawl: '#' + (shawl || cloth), sash: sash && '#' + sash, slim: woman ? 0.16 : 0 }
  // Her headscarf already lies over her shoulders: no second cloth, and the robe goes under it.
  const veiled = base === 'Female_Adult_06'
  if (veiled) face.under = 0.04
  shoulders(scene, LINEN, face)
  // The hands take the colour of the face: how much lighter or darker its sheet is than that of the body they came with.
  const [mine, theirs] = [base, LINEN].map((f) => { let c; ready.get(f).traverse((o) => o.isMesh && o.material.name.endsWith('head') && (c ??= cheek(o.material.map))); return c })
  face.tone = mine.map((v, i) => clamp(v / theirs[i], 0.3, 2.2))
  let wrap
  scene.traverse((o) => {
    if (!o.isSkinnedMesh) return
    if (o.material.name.endsWith('body')) dress(o, face)
    else if (o.material.name.endsWith('keffiyeh')) wrap = o
    delete o.userData.from
  })
  if (veiled) wrap?.removeFromParent()
  else if (wrap) drape(scene, wrap, face)
  scene.userData.name = base
  ready.set(key, scene)
}
/** The middle tone of a face's own sheet, in linear light. */
function cheek(map) {
  const g = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }).getContext('2d', { willReadFrequently: true })
  g.drawImage(map.image, 0, 0, 64, 64)
  const d = g.getImageData(0, 0, 64, 64).data, all = []
  for (let y = 18; y < 46; y++) for (let x = 18; x < 46; x++) { const i = (y * 64 + x) * 4; all.push([d[i], d[i + 1], d[i + 2]]) }
  all.sort((p, q) => p[0] + p[1] + p[2] - q[0] - q[1] - q[2])
  return new T.Color(...all[Math.floor(all.length * 0.6)].map((v) => v / 255)).convertSRGBToLinear().toArray()
}
/** Someone with a face of their own (tools/faces.py), made for the published body it names. Returns the name `figure` knows them by.
 *  `retire` frees what is only theirs, once nobody wears it. */
export async function loadPerson(id) {
  const key = 'person/' + id
  if (ready.has(key)) return key
  const face = await likeness(id)
  const cloth = face.wears ?? face.base
  await loadCast([cloth, face.base])
  if (ready.has(key)) return key
  const scene = clone(ready.get(cloth)),
    move = new Int16Array(bytes(face.move).buffer)
  shoulders(scene, cloth, face)
  const name = face.base + '#' + id
  if (face.curly) curly.add(name)
  let wrap
  scene.traverse((o) => {
    if (o.isMesh && /opacity|glasses/.test(o.material.name) && !face.cards) return void ((o.visible = false), delete o.userData.from)
    if (o.isSkinnedMesh && o.material.name.endsWith('body')) return void dress(o, face)
    if (o.isSkinnedMesh && o.material.name.endsWith('keffiyeh')) return void (wrap = o)
    if (o.isMesh && o.material.name.endsWith('opacity') && typeof face.cards === 'string') (o.material = o.material.clone()).color.set(face.cards)
    if (!o.isSkinnedMesh || !o.material.name.endsWith('head')) return
    const old = o.geometry.attributes.position,
      pos = new T.BufferAttribute(new Float32Array(old.count * 3), 3),
      was0 = o.userData.from ?? o,
      out = was0.skeleton.bones[0].matrixWorld.clone().multiply(was0.skeleton.boneInverses[0]).multiply(was0.bindMatrix),
      back = out.clone().invert(),
      p = V(),
      seams = new Map()
    // Each globe translates as a unit. Its lids need the same translation for the
    // original blink morph to close, even when the portrait had one eye half shut.
    const uv = o.geometry.attributes.uv, shifts = [], delta = V()
    for (let i = 0; i < old.count; i++) {
      if (Math.abs(uv.getX(i) - 0.2617) > 0.014 || Math.abs(uv.getY(i) - 0.9316) > 0.014) continue
      const side = Number(p.fromBufferAttribute(old, i).applyMatrix4(out).x > 0)
      shifts[side] ??= V().fromArray(move, 3 * i).multiplyScalar(1e-5)
    }
    o.geometry = o.geometry.clone()
    for (let i = 0; i < old.count; i++) {
      p.fromBufferAttribute(old, i).applyMatrix4(out)
      const place = p.toArray().map((v) => Math.round(v * 1e5)).join()
      seams.set(place, [...(seams.get(place) ?? []), i])
      const side = Number(p.x > 0), shift = shifts[side], [x, y, z] = face.eyes[side]
      delta.fromArray(move, 3 * i).multiplyScalar(1e-5)
      if (shift) {
        const r = Math.hypot((p.x + shift.x - x) / 0.019, (p.y + shift.y - y) / 0.009, (p.z + shift.z - z) / 0.018)
        delta.lerp(shift, 1 - T.MathUtils.smoothstep(r, 0.8, 1.65))
      }
      p.add(delta)
      pos.setXYZ(i, ...p.applyMatrix4(back).toArray())
    }
    o.geometry.setAttribute('position', pos)
    // Where the sheet is cut the surface is not: both sides of a seam share one direction.
    o.geometry.deleteAttribute('normal')
    o.geometry.computeVertexNormals()
    const n = o.geometry.attributes.normal
    for (const same of seams.values()) {
      if (same.length < 2) continue
      p.set(0, 0, 0)
      for (const i of same) p.add(V().fromBufferAttribute(n, i))
      p.normalize()
      for (const i of same) n.setXYZ(i, ...p.toArray())
    }
    o.geometry.computeBoundingBox()
    o.geometry.computeBoundingSphere()
    delete o.userData.from
    const was = o.material.map
    o.material = o.material.clone()
    o.material.map = face.skin
    face.skin.channel = was.channel
    face.skin.wrapS = was.wrapS
    face.skin.wrapT = was.wrapT
    face.skin.userData.face = key
    face.skin.userData.hair = bytes(face.hair)
  })
  if (wrap) drape(scene, wrap, face)
  let own = null, rest = null
  scene.traverse((o) => o.isBone && /Head$/.test(o.name) && (own ??= o))
  ready.get(face.base).updateMatrixWorld(true)
  ready.get(face.base).traverse((o) => o.isBone && /Head$/.test(o.name) && (rest ??= o))
  outfit(face, { to: own, from: rest.matrixWorld.clone().invert() })
  scene.userData.name = name
  scene.userData.face = face
  ready.set(key, scene)
  return key
}
export function retire(key) {
  const scene = ready.get(key)
  if (!key.startsWith('person/') || !scene) return
  scene.traverse((o) => o.isSkinnedMesh && o.material.name.endsWith('head') && (o.geometry.dispose(), scalps.get(o.material.map)?.map.dispose(), scalps.delete(o.material.map), o.material.map.dispose(), o.material.dispose()))
  scene.traverse((o) => {
    if (!o.isMesh) return
    if (o.material.userData.dress || o.material.name === 'shawl_body') o.geometry.dispose(), o.material.dispose()
    for (let q = o; q; q = q.parent) if (q.userData.outfit) return void (o.geometry.dispose(), o.material.dispose())
  })
  ready.delete(key)
}
/** His jacket was painted with a shaking hand: the stripes along the sleeves waver, and end in a hook. They are laid again,
 *  even and straight, over the same cloth with the same folds. */
function stripes(texture) {
  const { width: w, height: h } = texture.image,
    c = Object.assign(document.createElement('canvas'), { width: w, height: h }),
    g = c.getContext('2d', { willReadFrequently: true }),
    k = w / 1024
  g.drawImage(texture.image, 0, 0)
  for (const [x0, x1] of [[112, 196], [830, 922]]) {
    const n = Math.round((x1 - x0) * k), top = Math.round(440 * k), m = Math.round(378 * k), left = Math.round(x0 * k),
      px = g.getImageData(left, top, n, m), d = px.data, line = []
    const pale = (i) => d[i + 3] > 9 && d[i] - (d[i + 1] + d[i + 2]) / 2 < 0.36 * d[i] && d[i] > 36
    for (let y = 0; y < m; y++) {
      let from = n, to = -1
      for (let x = 0; x < n; x++) if (pale((y * n + x) * 4)) (from = min(from, x)), (to = max(to, x))
      line.push(to < 0 || to - from > 36 * k ? null : [(from + to) / 2, to - from])
    }
    const found = line.filter(Boolean)
    if (found.length < m / 2) continue
    const half = found.map((l) => l[1]).sort((a, b) => a - b)[found.length >> 1] / 2,
      first = line.findIndex(Boolean),
      last = line.findLastIndex(Boolean) - 12 * k,
      // The middle of the stripe: a slow curve through where it was.
      middle = (y) => {
        let sum = 0, all = 0
        for (let j = -70 * k; j <= 70 * k; j += 5) {
          const l = line[Math.round(y + j)]
          if (l && y + j < last - 4 * k) (sum += l[0]), all++
        }
        return all ? sum / all : null
      }
    for (let y = 0; y < m; y++) {
      const mid = middle(clamp(y, first, last)), was = line[y]
      if (mid === null) continue
      const reach = half + 9 * k, l = Math.round(clamp(mid - reach - 3 * k, 0, n - 1)), e = Math.round(clamp(mid + reach + 3 * k, 0, n - 1)),
        a = (y * n + l) * 4, b = (y * n + e) * 4
      if (!was && (y < first || y > last + 14 * k)) continue
      for (let x = l; x <= e; x++) {
        const i = (y * n + x) * 4, u = (x - l) / (e - l || 1), off = Math.abs(x - mid) / half,
          cloth = [0, 1, 2].map((j) => ease(d[a + j], d[b + j], u)),
          on = y >= first && y <= last ? clamp((1.02 - off) * half + 0.5, 0, 1) : 0,
          grey = clamp((0.42 - off) * half + 0.5, 0, 1),
          fold = clamp(cloth[0] / 132, 0.62, 1.2)
        ;[[214, 92], [216, 98], [220, 106]].forEach(([white, dark], j) => (d[i + j] = ease(cloth[j], min(255, ease(white, dark, grey) * fold), on)))
      }
    }
    g.putImageData(px, left, top)
  }
  texture.image = c
  texture.needsUpdate = true
}
/** Sleeves of a few flat pieces show a corner at every elbow. Each piece of an arm is parted in four, twice, and what is new
 *  lies on the round between its neighbours, and bends with both. */
function sleeves(mesh) {
  const g = mesh.geometry, arm = new Set(mesh.skeleton.bones.flatMap((b, i) => (/(UpperArm|Forearm|ForeTwist\w*|UpArmTwist\w*)$/.test(b.name) ? [i] : [])))
  if (!g.index || !g.attributes.skinIndex || Object.keys(g.morphAttributes).length || g.userData.round) return
  const names = Object.keys(g.attributes), data = Object.fromEntries(names.map((n) => {
    const a = g.attributes[n], list = []
    for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) list.push(a.getComponent(i, j))
    return [n, list]
  }))
  const size = (n) => g.attributes[n].itemSize
  let faces = Array.from(g.index.array)
  const bends = (i) => { let sum = 0; for (let j = 0; j < 4; j++) if (arm.has(data.skinIndex[i * 4 + j])) sum += data.skinWeight[i * 4 + j]; return sum > 0.5 }
  for (let turn = 0; turn < 2; turn++) {
    const kept = [], parted = [], uses = new Map(), middle = new Map(), key = (a, b) => (a < b ? a + '_' + b : b + '_' + a)
    for (let i = 0; i < faces.length; i += 3) {
      const f = faces.slice(i, i + 3)
      if (!f.every(bends)) { kept.push(...f); continue }
      parted.push(f)
      for (let j = 0; j < 3; j++) { const k = key(f[j], f[(j + 1) % 3]); uses.set(k, (uses.get(k) ?? 0) + 1) }
    }
    const half = (a, b) => {
      const k = key(a, b)
      if (middle.has(k)) return middle.get(k)
      const at = data.position.length / 3
      for (const n of names) {
        const s = size(n), list = data[n]
        if (n === 'skinIndex' || n === 'skinWeight') continue
        for (let j = 0; j < s; j++) list.push((list[a * s + j] + list[b * s + j]) / 2)
      }
      const N = (i) => [0, 1, 2].map((j) => data.normal[i * 3 + j])
      const n = N(at), long = Math.hypot(...n) || 1
      for (let j = 0; j < 3; j++) data.normal[at * 3 + j] = n[j] / long
      {
        // Drawn out to the planes that touch the round at both ends.
        const P = (i) => [0, 1, 2].map((j) => data.position[i * 3 + j]), m = P(at)
        for (const i of [a, b]) {
          const p = P(i), q = N(i), d = (m[0] - p[0]) * q[0] + (m[1] - p[1]) * q[1] + (m[2] - p[2]) * q[2]
          for (let j = 0; j < 3; j++) data.position[at * 3 + j] -= 0.36 * d * q[j]
        }
      }
      const sum = new Map()
      for (const i of [a, b]) for (let j = 0; j < 4; j++) { const w = data.skinWeight[i * 4 + j]; if (w) sum.set(data.skinIndex[i * 4 + j], (sum.get(data.skinIndex[i * 4 + j]) ?? 0) + w) }
      const best = [...sum].sort((x, y) => y[1] - x[1]).slice(0, 4), all = best.reduce((t, x) => t + x[1], 0)
      for (let j = 0; j < 4; j++) data.skinIndex.push(best[j]?.[0] ?? 0), data.skinWeight.push((best[j]?.[1] ?? 0) / all)
      middle.set(k, at)
      return at
    }
    faces = kept
    for (const [a, b, c] of parted) {
      // An edge with nothing on its other side here, at the shoulder, the cuff or a seam, stays whole: a point in it would
      // move apart from the cloth beside it.
      const cut = [[a, b], [b, c], [c, a]].map(([i, j]) => uses.get(key(i, j)) > 1), first = cut.indexOf(true), many = cut.filter(Boolean).length
      if (many === 3) {
        const x = half(a, b), y = half(b, c), z = half(c, a)
        faces.push(a, x, z, x, b, y, z, y, c, x, y, z)
      } else if (many === 2) {
        // Turned so that the whole edge comes last.
        const at = (cut.indexOf(false) + 1) % 3, [i, j, k] = [0, 1, 2].map((n) => [a, b, c][(at + n) % 3]), x = half(i, j), y = half(j, k)
        faces.push(x, j, y, i, x, y, i, y, k)
      } else if (many === 1) {
        const [i, j, k] = [0, 1, 2].map((n) => [a, b, c][(first + n) % 3]), x = half(i, j)
        faces.push(i, x, k, x, j, k)
      } else faces.push(a, b, c)
    }
  }
  const round = new T.BufferGeometry()
  for (const n of names) round.setAttribute(n, n === 'skinIndex' ? new T.Uint16BufferAttribute(data[n], 4) : new T.Float32BufferAttribute(data[n], size(n)))
  round.setIndex(faces)
  round.userData.round = true
  mesh.geometry = round
}
/** The library draws a dark line round each tooth. At conversation distance those lines read as gaps, so they are filled
 *  with the colour of the teeth beside them: the widest brightness nearby, drawn back to the edge of the row. */
function ivory(texture) {
  const { width: w, height: h } = texture.image,
    c = Object.assign(document.createElement('canvas'), { width: w, height: h }),
    g = c.getContext('2d', { willReadFrequently: true })
  g.drawImage(texture.image, 0, 0)
  const [x0, y0, n, m] = [0, 0.715 * h, 0.15 * w, 0.2 * h].map(Math.round),
    px = g.getImageData(x0, y0, n, m),
    d = px.data,
    r = Math.round(w / 170)
  // One direction at a time: a square brush is a row of brushes. Each row is read in blocks as wide as the brush, once
  // forward and once back; the best of any window is then one comparison, however wide the brush.
  const wide = 2 * r + 1
  const sweep = (from, pick, none) => {
    for (const [step, len, lines, next] of [[1, n, m, n], [n, m, n, 1]]) {
      const to = new Uint8Array(from.length),
        row = new Uint8Array(len + 2 * r).fill(none),
        on = new Uint8Array(row.length),
        back = new Uint8Array(row.length)
      for (let l = 0; l < lines; l++) {
        for (let i = 0; i < len; i++) row[i + r] = from[l * next + i * step]
        for (let i = 0; i < row.length; i++) on[i] = i % wide ? pick(on[i - 1], row[i]) : row[i]
        for (let i = row.length - 1; i >= 0; i--) back[i] = i === row.length - 1 || i % wide === wide - 1 ? row[i] : pick(back[i + 1], row[i])
        for (let i = 0; i < len; i++) to[l * next + i * step] = pick(back[i], on[i + 2 * r])
      }
      from = to
    }
    return from
  }
  const was = Uint8Array.from({ length: n * m }, (_, i) => d[i * 4 + 1]),
    full = sweep(sweep(was, max, 0), min, 255)
  for (let i = 0; i < n * m; i++) {
    const v = full[i],
      k = 0.82 * T.MathUtils.smoothstep(v, 62, 100)
    if (!k) continue
    for (const [j, tone] of [[0, 1.3], [1, 1.17], [2, 0.99]]) d[i * 4 + j] = ease(d[i * 4 + j], min(235, v * tone), k)
  }
  g.putImageData(px, x0, y0)
  texture.image = c
  texture.needsUpdate = true
}
/** The library's children are grown bodies made small: seven heads tall, with narrow eyes and a long jaw. Their faces are
 *  given a child's measure once, as they load: a higher brow, larger eyes set lower, a shorter jaw and a smaller nose.
 *  Head, shoulders and limbs follow in `figure`. */
function youthen(scene, much = 1) {
  scene.updateMatrixWorld(true)
  const at = (n) => scene.getObjectByName('Bip01_' + n).getWorldPosition(V()),
    eyes = [at('LEye'), at('REye')],
    low = at('Head').y - 0.02, // the chin
    high = eyes[0].y,
    front = eyes[0].z + 0.02
  scene.traverse((m) => {
    if (!m.isSkinnedMesh || !m.morphTargetDictionary) return
    const g = m.geometry,
      old = g.attributes.position,
      pos = new T.BufferAttribute(new Float32Array(old.count * 3), 3),
      out = m.skeleton.bones[0].matrixWorld.clone().multiply(m.skeleton.boneInverses[0]).multiply(m.bindMatrix),
      back = out.clone().invert(),
      p = V(),
      by = V(),
      wide = new Float32Array(old.count)
    for (let i = 0; i < old.count; i++) {
      p.fromBufferAttribute(old, i).applyMatrix4(out)
      const chin = T.MathUtils.smoothstep(p.y, low - 0.05, low),
        jaw = T.MathUtils.smoothstep(high - 0.02 - p.y, 0, 0.07) * chin * T.MathUtils.smoothstep(p.z, front - 0.1, front - 0.03)
      by.set(0, 0, 0)
      // Lid, lash and eyeball grow as one, so that they still close.
      for (const e of eyes) {
        const k = 0.13 * (1 - T.MathUtils.smoothstep(p.distanceTo(e), 0.017, 0.036))
        by.addScaledVector(V().subVectors(p, e), k)
        wide[i] = max(wide[i], k * much)
      }
      const nose = Math.exp(-((p.x / 0.013) ** 2) - ((p.y - high + 0.032) / 0.015) ** 2) * T.MathUtils.smoothstep(p.z, front, front + 0.02)
      by.y += p.y > high ? (p.y - high) * 0.1 : (p.y - high) * -0.12 * chin
      by.x += -p.x * 0.09 * jaw
      by.z -= 0.007 * nose + 0.004 * jaw
      p.addScaledVector(by, much).applyMatrix4(back)
      pos.setXYZ(i, p.x, p.y, p.z)
    }
    g.setAttribute('position', pos)
    for (const morph of g.morphAttributes.position ?? [])
      for (let i = 0; i < old.count; i++) if (wide[i]) morph.setXYZ(i, ...[morph.getX(i), morph.getY(i), morph.getZ(i)].map((v) => clamp(v * (1 + wide[i]), -1, 1)))
    g.computeBoundingBox()
    g.computeBoundingSphere()
  })
}
// A face for a character the player described with tone and hair only.
// `body` is the player's own choice ('f' or 'm'); hair never decides it once they have chosen.
export const faceFor = (skin, style, body) =>
  ({ m: { Pearl: 'Male_Adult_14', Honey: 'Male_Adult_02', Umber: 'Business_Male_05', Ebony: 'Male_Adult_12' }, f: { Pearl: 'Female_Adult_15', Honey: 'Female_Adult_14', Umber: 'Business_Female_01', Ebony: 'Business_Female_01' } })[body]?.[skin] ??
  ({
    Pearl: { Short: 'Male_Adult_14', Waves: 'Female_Adult_15', Curls: 'Business_Female_03', Bare: 'Business_Male_04' },
    Honey: { Short: 'Male_Adult_02', Waves: 'Female_Adult_14', Curls: 'Female_Adult_09', Bare: 'Male_Adult_14' },
    Umber: { Short: 'Business_Male_05', Waves: 'Business_Female_01', Curls: 'Business_Female_01', Bare: 'Business_Male_05' },
    Ebony: { Short: 'Male_Adult_12', Waves: 'Business_Female_01', Curls: 'Business_Female_01', Bare: 'Male_Adult_12' },
  })[skin]?.[style] ?? 'Female_Adult_14'

// Letters to mouth shapes. Rough, and close enough that a spoken line looks spoken.
const MOUTH = { a: 10, e: 11, i: 12, y: 12, o: 13, u: 14, w: 14, p: 1, b: 1, m: 1, f: 2, v: 2, t: 4, d: 4, k: 5, g: 5, c: 5, q: 5, h: 5, j: 6, x: 6, s: 7, z: 7, n: 8, l: 8, r: 9, á: 10, é: 11, í: 12, ó: 13, ú: 14 }
const VISEME = ['00_Sil', '01_PP', '02_FF', '03_TH', '04_DD', '05_KK', '06_CH', '07_SS', '08_nn', '09_RR', '10_aa', '11_E', '12_I', '13_O', '14_U'].map((n) => 'AA_VI_' + n)
// Where the wrists rest over the waist of someone lying down: across, up, along; then the roll of the hand.
const LAP = [0.12, 0.365, -0.24, 0.7]
// Open vowels are said, not called out: across a kitchen table nobody opens the mouth all the way.
const OPEN = { 10: 0.44, 13: 0.5 }
const BASE = { stand: 'idle', sit: 'sit_chair_idle', table: 'sit_table_idle', lie: 'idle' }
/** How a line is meant, from its own marks: which way of speaking comes first, and which may follow. */
// What a sentence does to a face. Small amounts: together they read as someone meaning what they say, never as a mask.
// Brows: inner, outer (up), down. Mouth: smile, skew (more on one side), frown, press. Lids. Head: bow, roll.
// `away`: how far the eyes sink in the middle of the sentence, before they come back to whoever listens.
const MOODS = {
  warm: { smile: 0.3, inner: 0.06, roll: 0.03 },
  fond: { smile: 0.55, inner: 0.26, lids: 0.08, bow: 0.03, roll: 0.07, away: 0.25 },
  glad: { smile: 0.75, inner: 0.35, outer: 0.35, wide: 0.15, bow: -0.05, roll: -0.05 },
  ask: { smile: 0.14, inner: 0.45, outer: 0.32, bow: -0.02, roll: 0.09 },
  tender: { smile: 0.24, inner: 0.6, lids: 0.06, bow: 0.05, roll: 0.12, away: 0.2 },
  wry: { smile: 0.3, skew: 0.4, outer: 0.3, lids: 0.12, bow: 0.02, roll: -0.08, away: 0.2 },
  shy: { smile: 0.1, press: 0.4, inner: 0.35, lids: 0.1, bow: 0.08, roll: -0.06, away: 0.7 },
  sad: { inner: 0.85, down: 0.2, frown: 0.42, press: 0.16, lids: 0.16, bow: 0.11, roll: 0.07, away: 0.8 },
  worry: { inner: 0.8, down: 0.25, frown: 0.2, wide: 0.2, bow: 0.02, roll: 0.03 },
}
const FELT = ['smile', 'skew', 'inner', 'outer', 'down', 'frown', 'press', 'lids', 'wide', 'bow', 'roll']
/** The mood of each sentence of a line: the one named in manners.js, or what its punctuation says in any language. */
function moods(text, says = []) {
  const named = says.filter(([, kind]) => MOODS[kind]).map(([words, kind]) => [text.search(words), kind])
  return [...text.matchAll(/\s*…?[^.!?…。！？]+[.!?…。！？]*/g)].map(({ 0: part, index: from }) => {
    const to = from + part.length,
      kind = named.find(([i]) => i >= from && i < to)?.[1] ?? (/[?？]/.test(part) ? 'ask' : /[!！]/.test(part) ? 'glad' : /…/.test(part) ? 'shy' : 'warm')
    return { from: from / text.length, to: to / text.length, mood: MOODS[kind] }
  })
}
const tone = (text) => (/!/.test(text) ? ['talk_lively', 'talk_open'] : /…/.test(text) ? ['talk_quiet', 'talk_warm'] : /\?/.test(text) ? ['talk_open', 'talk_warm'] : ['talk_warm', 'talk_open'])

let glow, under, shade, sole, blot, dim, firm
/** A soft shadow, deepest between the feet. */
function footing() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  for (const [x, y, r, k] of [[64, 64, 62, 0.72], [49, 64, 27, 0.92], [79, 64, 27, 0.92]]) {
    const soft = g.createRadialGradient(x, y, 0, x, y, r)
    for (let i = 0; i <= 10; i++) soft.addColorStop(i / 10, `rgba(14,10,12,${(k * (0.5 + 0.5 * cos((PI * i) / 10))).toFixed(3)})`)
    g.fillStyle = soft
    g.fillRect(0, 0, 128, 128)
  }
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace // read as plain numbers, near-black would be a purplish grey
  return t
}
/** One soft round, for a single sole or the legs of a chair. */
function round() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d'),
    soft = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  for (let i = 0; i <= 10; i++) soft.addColorStop(i / 10, `rgba(10,7,9,${(0.5 + 0.5 * cos((PI * i) / 10)).toFixed(3)})`)
  g.fillStyle = soft
  g.fillRect(0, 0, 64, 64)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  return t
}
function halo() {
  if (glow) return glow
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d'),
    r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  // A bell, not a disc: it has no edge of its own, and never draws round a face.
  for (let i = 0; i <= 12; i++) r.addColorStop(i / 12, `rgba(255,${214 - i},${150 - i * 2},${(0.2 * Math.pow(0.5 + 0.5 * cos((PI * i) / 12), 1.6)).toFixed(4)})`)
  g.fillStyle = r
  g.fillRect(0, 0, 128, 128)
  return (glow = new T.CanvasTexture(c))
}

// Where a head has hair. All heads share one layout, but hair falls differently on each, so it is found by colour:
// whatever, away from eyes, nose and mouth, is far from this person's own skin. Small and stretched, so its edge is soft.
// Fair hair is as light as the skin beside it, but less red.
const fair = new Set(['Female_Child_01', 'Female_Adult_01', 'Business_Female_02'])
// Black hair beside skin whose own shadows run deep: only what is nearly black is hair, and nothing in the ear is.
const deep = new Set(['Male_Adult_12', 'Business_Female_01'])
const scalps = new Map()
function scalp(texture) {
  if (scalps.has(texture)) return scalps.get(texture)
  if (texture.userData.hair) {
    // Someone with a face of their own brings the map along: it was read from the portrait's outline.
    const data = texture.userData.hair, map = new T.DataTexture(data, 128, 128, T.RedFormat)
    map.minFilter = map.magFilter = T.LinearFilter
    map.needsUpdate = true
    const made = { map, data, n: 128 }
    scalps.set(texture, made)
    return made
  }
  const n = 128,
    c = Object.assign(document.createElement('canvas'), { width: n, height: n }),
    g = c.getContext('2d', { willReadFrequently: true })
  g.drawImage(texture.image, 0, 0, n, n)
  const d = g.getImageData(0, 0, n, n).data,
    at = (x, y) => ((y >> 2) * n + (x >> 2)) * 4,
    mean = (list) => [0, 1, 2].map((k) => list.reduce((sum, i) => sum + d[i + k], 0) / list.length),
    skin = mean([at(216, 185), at(296, 185), at(256, 130)]),
    far = (i, from) => (Math.abs(d[i] - from[0]) + Math.abs(d[i + 1] - from[1]) + Math.abs(d[i + 2] - from[2])) / (skin[0] + skin[1] + skin[2]),
    dark = deep.has(texture.userData.face),
    found = [],
    data = new Uint8Array(n * n)
  for (let y = 0; y < 320; y += 4)
    for (let x = 0; x < 512; x += 4) {
      if ((x > 186 && x < 326 && y > 132 && y < 190) || (x > 150 && x < 362 && y >= 190)) continue
      const i = at(x, y),
        brow = x > 186 && x < 326 ? 1 - 0.5 * T.MathUtils.smoothstep(y, 108, 130) : 1,
        pale = fair.has(texture.userData.face) && d[i] > 20 ? T.MathUtils.smoothstep(1 - (d[i] / max(1, d[i + 1])) * (skin[1] / skin[0]), 0.06, 0.14) : 0,
        h = max(pale, (dark ? T.MathUtils.smoothstep(far(i, skin), 0.58, 0.76) * T.MathUtils.smoothstep(Math.hypot((Math.abs(x - 256) - 127) / 26, (y - 180) / 36), 0.85, 1.1) : T.MathUtils.smoothstep(far(i, skin), 0.26, 0.5))) * (1 - T.MathUtils.smoothstep(y, 262, 306)) * brow
      data[i / 4] = 255 * h
      if (h > 0.8 && y < 240) found.push(i)
    }
  // Plaits and loose ends lie elsewhere on the sheet, in the colour of the rest.
  if (found.length) {
    const own = mean(found)
    for (let y = 324; y < 512; y += 4) for (let x = y < 425 ? 100 : 184; x < 512; x += 4) data[at(x, y) / 4] = 255 * (1 - T.MathUtils.smoothstep(far(at(x, y), own), 0.2, 0.45)) * T.MathUtils.smoothstep(far(at(x, y), skin), 0.15, 0.3)
  }
  // A fair strand can be as light as the skin. Whatever has hair on every side is hair.
  const raw = data.slice()
  for (let y = 3; y < n - 3; y++)
    for (let x = 3; x < n - 3; x++) {
      if (raw[y * n + x] > 200) continue
      let sum = 0
      for (let v = -3; v < 4; v++) for (let u = -3; u < 4; u++) sum += raw[(y + v) * n + x + u]
      data[y * n + x] = max(raw[y * n + x], 255 * T.MathUtils.smoothstep(sum / 49 / 255, 0.5, 0.68))
    }
  const t = new T.DataTexture(data, n, n, T.RedFormat)
  t.minFilter = t.magFilter = T.LinearFilter
  t.needsUpdate = true
  const made = { map: t, data, n }
  scalps.set(texture, made)
  return made
}
// Strands, skin and eyes, added to the published materials. Strands run down from the crown; close by, light breaks on
// each of them, and far away they melt together so that nothing glitters.
const NOISE = `
uniform sampler2D scalp;varying vec3 vHair;varying float vEye;
float hash2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float grain(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x),f.y);}
vec2 comb(){return vec2(atan(vHair.x,vHair.z),length(vHair.xz)*.5-vHair.y);}
// How many strands of this fineness one pixel covers, as they lie: near the outline and at the crown they crowd
// together even close by. Past a half, drawing them only makes dots.
float crowd(float fine){
 vec3 dx=dFdx(vHair),dy=dFdy(vHair);
 if(CURLY>.5)return max(length(dx),length(dy))*fine*4.;
 vec2 a=vHair.xz;float r=max(dot(a,a),1e-5);
 vec2 about=vec2(a.y*dx.x-a.x*dx.z,a.y*dy.x-a.x*dy.z)/r,
  down=vec2(dot(a,dx.xz),dot(a,dy.xz))/sqrt(r)*.5-vec2(dx.y,dy.y);
 return max(length(about),length(down)*.12)*fine;}
float strand(vec2 c,float fine){
 float bend=grain(c*vec2(5.,14.))*.05;c.x+=bend;
 return CURLY>.5?grain(vHair.xy*fine*4.+vHair.z*fine*4.):grain(vec2(c.x*fine,c.y*fine*.12));}
// Where strands crowd, they are drawn in tufts just wide enough to be seen: hair at the outline, and no dots.
float tuft(vec2 c,float fine,float many){
 float k=clamp(log2(max(many,.01)*1.6),0.,3.),n=floor(k),w=fine*exp2(-n);
 return mix(strand(c,w),strand(c,w*.5),k-n);}
`
const HEAD = `
 float hair=texture2D(scalp,vMapUv).r*float(BARE);
 vec2 lie=comb();
 float near=1.-smoothstep(.0022,.006,length(vViewPosition)*.0011);
 float fine=crowd(110.),lock=mix(strand(lie,34.),.5,smoothstep(.6,1.6,fine*.31)),thread=mix(.5,strand(lie,110.),near*(1.-smoothstep(.7,2.,fine))),streak=lock*.45+thread*.55;
 bool eye=vEye>.5,mouth=vMapUv.x<.15&&vMapUv.y>.63;
 if(mouth)hair=0.;
`
// A headscarf or a hood is cloth, and is left as it was made.
const scarf = new Set(['Female_Child_02', 'Male_Adult_18'])
// Hair that hangs in strips over the head: the strips have strands of their own, and loose hairs drawn over them would end
// in a hard line where the head's own hair ends. Here they only soften the outline.
const bobs = new Set(['Business_Female_02', 'Business_Female_03', 'Female_Adult_14', 'Female_Adult_15', 'Female_Child_01', 'Male_Adult_02', 'Male_Adult_05', 'Male_Adult_08'])
// On these cuts the complete hair is already on the head. Additional flat
// strips cross the fringe or draw dark bands from temple to crown.
const completeCuts = new Set(['Business_Female_01', 'Business_Female_02', 'Business_Female_03', 'Female_Adult_14', 'Female_Adult_15', 'Male_Adult_02', 'Male_Adult_03', 'Male_Adult_05', 'Male_Adult_07', 'Male_Adult_08', 'Male_Adult_10', 'Medical_Male_01'])
const bald = new Set(['Business_Male_04'])
const curly = new Set(['Male_Adult_12', 'Male_Child_02', 'Business_Male_05'])
// The light a guide carries falls from one side, so that a face keeps its shape and cloth its folds.
const SIDE = 'smoothstep(-.35,1.,dot(normal,normalize(vec3(-.5,.55,.67))))'
const LANTERN = `(.22+1.15*${SIDE})`
// Open sky lights a body evenly from everywhere, which flattens it. Around a guide it, too, comes more from that side;
// a dark face loses less of it than a white coat.
const FORM = `reflectedLight.indirectDiffuse*=mix(mix(.85,.45,smoothstep(.02,.4,dot(diffuseColor.rgb,vec3(.3,.59,.11)))),1.12,${SIDE});`
// Outdoors the sun is low and behind whoever waits for the entrant, so a face would be one even orange. There a guide is
// lit as for a portrait: a warm key from one side, a cooler and dimmer fill from the other, both as strong as the open
// sky of that hour. What the sun itself adds stays as a rim. No light is added to the place for it.
const PORTRAIT = `
 {
  const vec3 seen=vec3(.3,.59,.11);
  vec3 skin=max(diffuseColor.rgb,vec3(.004));
  // At night the lantern a guide carries does what the sky does by day; a white coat needs no more.
  float open=max(dot(reflectedLight.indirectDiffuse/skin,seen),.2*(1.-smoothstep(.3,.7,dot(skin,seen)))),key=smoothstep(-.15,.95,dot(normal,normalize(vec3(-.62,.42,.66))));
  vec3 lit=open*mix(vec3(.48,.61,.86),vec3(1.8,1.86,1.96),key)*mix(1.,.66,smoothstep(.25,.7,dot(skin,seen)));
  reflectedLight.indirectDiffuse=skin*lit;
  reflectedLight.directDiffuse*=.4;
 }`
// What an even evening sky leaves out of a face: the hollow of the eye, the sides and the underside of the nose, the lips,
// the edge of the cheekbone. Places on the sheet, in a 512 grid, are the same for every head; `q` is half a face.
const FACE = `
 if(!eye&&!mouth&&vMapUv.y<.5){
  vec2 q=vec2(abs(vMapUv.x*512.-256.),vMapUv.y*512.);
#define SPOT(U,V,W,H) exp(-(q.x-U)*(q.x-U)/(W*W)-(q.y-V)*(q.y-V)/(H*H))
  float dim=.34*SPOT(20.,137.,8.,11.)+.2*SPOT(37.,136.,19.,6.)+.26*SPOT(14.,162.,5.,15.)+.38*SPOT(0.,185.,15.,4.)+.3*SPOT(0.,221.,17.,5.)+.22*SPOT(24.,196.,5.,14.)+.3*SPOT(70.,205.,17.,24.)+.2*SPOT(66.,125.,12.,26.),
   lift=.2*SPOT(0.,156.,4.,20.)+.16*SPOT(47.,168.,17.,8.)+.12*SPOT(0.,104.,34.,13.)+.14*SPOT(0.,236.,12.,7.);
  vec3 tone=mix(vec3(1.),vec3(1.05,.86,.83),.8*SPOT(45.,184.,18.,13.)+.5*SPOT(0.,176.,10.,8.))*mix(vec3(1.),vec3(.98,.7,.7),SPOT(0.,206.,22.,7.));
  tone*=1.+.09*(grain(vMapUv*46.)-.5)+.1*(grain(vMapUv*170.)-.5);
  // Soft occlusion under the brow and lower lip remains in direct sun.
  float arch=q.y-126.-.008*(q.x-34.)*(q.x-34.);
  float brow=smoothstep(8.,19.,q.x)*(1.-smoothstep(38.,61.,q.x))*exp(-arch*arch/15.);
  tone*=1.-brow*(.19+.22*grain(vec2(q.x*1.6-arch*.65,arch*.3)));
  float shade=.22*SPOT(33.,137.,22.,7.)+.15*SPOT(0.,220.,18.,5.);
  reflectedLight.directDiffuse*=mix(tone*(1.-shade),vec3(1.),hair);
  reflectedLight.indirectDiffuse*=mix(tone*(1.-dim)*(1.+lift),vec3(1.),hair);
 }`
// Skin is never one colour. Blood shows in the cheeks, the nose, the ears and the chin; round the eyes and along the jaw it
// is cooler; and everywhere it is a little uneven, down to the pores. The shifts go both ways, so that the whole keeps the
// colour this person has. `EVEN`: one sheet was
// photographed a stop brighter than all others, and lost its shape under a lamp. `old` (years) brings the paler and browner places of a skin that has seen many summers, and on a
// bald head the shade of the hair that would grow there.
const SKIN = `
 if(!eye&&!mouth&&hair<.98){
  vec2 q=vec2(abs(vMapUv.x*512.-256.),vMapUv.y*512.);
#define PLACE(U,V,W,H) exp(-(q.x-U)*(q.x-U)/(W*W)-(q.y-V)*(q.y-V)/(H*H))
  float face=step(vMapUv.y,.6),fresh=face*(.8*PLACE(44.,184.,20.,15.)+.75*PLACE(0.,176.,11.,10.)+.6*PLACE(104.,170.,16.,24.)+.35*PLACE(0.,232.,18.,9.)+.25*PLACE(30.,112.,22.,10.)),
   cool=face*(.6*PLACE(34.,157.,18.,7.)+(BEARD>.5?.75:.3)*(PLACE(34.,222.,34.,18.)+.7*PLACE(0.,199.,20.,6.))),
   a=grain(vMapUv*21.)-.5,b=grain(vMapUv*57.+7.)-.5,wide=max(length(dFdx(vMapUv)),length(dFdy(vMapUv)))*420.,
   pore=(grain(vMapUv*420.)-.5)*(1.-smoothstep(.35,1.,wide)),blot=smoothstep(.6,.86,grain(vMapUv*34.+3.))*smoothstep(.35,.7,grain(vMapUv*9.));
  vec3 tone=mix(vec3(1.),vec3(1.05,.86,.86),fresh)*mix(vec3(1.),vec3(.9,.955,1.02),cool);
  tone*=1.+(vec3(.09,.2,.24)*a+vec3(.12,.18,.18)*b+.34*pore)*(.65+.35*min(1.,old));
  tone*=EVEN;
  tone*=mix(vec3(1.),vec3(.84,.74,.68),blot*min(1.,old)*.8);
#if BALD
  float ring=smoothstep(58.,112.,q.x)*(1.-smoothstep(200.,240.,q.y))*(1.-.9*PLACE(104.,172.,22.,34.)),bare=1.-smoothstep(96.,150.,q.y);
  tone*=mix(vec3(1.),vec3(.7,.75,.82)*(.9+.5*(grain(vMapUv*300.)-.5)),ring);
  tone*=1.+bare*(vec3(.16,.26,.28)*(grain(vMapUv*15.+4.)-.5)-vec3(.09,.15,.18)*smoothstep(.6,.86,grain(vMapUv*44.+9.))*min(1.,old));
#endif
  diffuseColor.rgb*=mix(tone,vec3(1.),hair);
 }`
// A lamp's own yellow is weaker on skin than on a wall: light goes in, and comes out again a little farther on, redder and
// softer. So half of the lamp's colour is let go there, the brightness kept, and where the light ends the shade is warm;
// and what turns away from whoever looks is a little deeper, or a face lit from all sides is a mask.
const FLESH = (skin) => `{float flesh=${skin};if(flesh>0.){
  const vec3 seen=vec3(.3,.59,.11);vec3 own=max(diffuseColor.rgb,vec3(.004)),e=reflectedLight.directDiffuse/own,i=reflectedLight.indirectDiffuse/own;
  float l=dot(e,seen),k=dot(i,seen),dusk=smoothstep(.02,.22,l+k)*(1.-smoothstep(.25,.7,l+k));
  reflectedLight.directDiffuse=mix(reflectedLight.directDiffuse,own*l,.55*flesh);
  reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,own*k,.45*flesh);
  float round1=1.-smoothstep(-.1,.85,dot(normal,normalize(vec3(-.35,.42,.84))));
  vec3 warm=mix(vec3(1.),vec3(1.09,.965,.94),dusk*flesh)*mix(vec3(1.),vec3(.7,.6,.55),round1*flesh);
  reflectedLight.directDiffuse*=warm;reflectedLight.indirectDiffuse*=warm;}}`
// The same skin on the hands and at the neck of a shirt, found by its colour.
const HANDS = 'smoothstep(1.7,2.3,diffuseColor.r/max(diffuseColor.b,.004))*smoothstep(1.2,1.5,diffuseColor.g/max(diffuseColor.b,.004))'
// Seen against a lamp or a window, a face still has the light that comes back from the room. It only fills what is dark.
const FILL = `{vec3 own=max(diffuseColor.rgb,vec3(.004));float had=dot((reflectedLight.indirectDiffuse+reflectedLight.directDiffuse)/own,vec3(.3,.59,.11));
  reflectedLight.indirectDiffuse+=own*vec3(1.,.93,.85)*.55*max(0.,.42-had)*(1.-min(1.,calm*5.))*mix(.3,1.12,smoothstep(-.35,.95,dot(normal,normalize(vec3(-.45,.45,.77)))));}`
// Dark hair takes the light along its strands: a broken band across the locks, brown where it is strongest, instead of one
// even black. `streak` moves the band up and down from strand to strand.
const SHINE = (hair, streak) => `if(${hair}>.02){
  vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz),along=normalize(up-normal*dot(up,normal)+normal*(${streak}-.5)*.9),half1=normalize(normalize(vec3(-.35,.75,.55))+normalize(vViewPosition));
  float off=dot(along,half1),band=pow(max(0.,1.-off*off),14.),had=min(1.,dot((reflectedLight.indirectDiffuse+reflectedLight.directDiffuse)/max(diffuseColor.rgb,vec3(.004)),vec3(.3,.59,.11)));
  float dark=1.-smoothstep(.04,.2,diffuseColor.g);
  reflectedLight.directDiffuse+=${hair}*dark*had*(diffuseColor.rgb*.7+vec3(.017,.0125,.009))*band*(.25+1.1*${streak});
 }`
const LAMP = (from, much) => `{vec3 e=reflectedLight.directDiffuse/max(diffuseColor.rgb,vec3(.004));float from=${from},m=max(e.r,max(e.g,e.b))-from;if(m>0.)reflectedLight.directDiffuse*=(from+m/(1.+${much}*m))/(from+m);}`
// Light that only grazes dark hair would shine as grey as a sheet of glass; it keeps to the tone of the hair.
const GLOSS = (hair) => `{vec3 most=mix(vec3(9.),diffuseColor.rgb*.9+.012,${hair});reflectedLight.directSpecular=min(reflectedLight.directSpecular,most);reflectedLight.indirectSpecular=min(reflectedLight.indirectSpecular,most);}`
// Someone at rest is seen in a pale, cool light. Skin keeps below white in it, whatever lamp hangs near, and keeps some of
// its own warmth, which the picture as a whole gives up. `skin` is found by its colour, on the head and on the body alike.
// Grey hair in the pale light of the first look back: soft and dull, a warm grey, its strands close to one another. Left to
// the cool light alone it would shine like foil.
const PALE = (hair) => `{float dull=${hair}*min(1.,calm*5.)*smoothstep(.05,.2,diffuseColor.g),shine=max(.002,dot(outgoingLight,vec3(.2126,.7152,.0722)));
  // The picture is balanced toward blue in that room and nearly without colour, so a warm grey has to start much warmer.
  shine=.2*pow(shine/.2,.62);shine/=1.+3.*max(0.,shine-.17);
  outgoingLight=mix(outgoingLight,shine*mix(vec3(1.04,1.,.93),vec3(1.5,.97,.5),clamp(calm*10.-1.,0.,1.)),dull*.9);}
`
const REST = (hair) => `if(calm>0.){
  float most=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)),skin=smoothstep(1.55,2.1,diffuseColor.r/max(diffuseColor.b,.004))*smoothstep(.1,.22,diffuseColor.r)*(1.-${hair});
  float cap=most>.2?(.2+(most-.2)/(1.+2.4*(most-.2)))/most:1.;
  outgoingLight*=mix(most>.5?(.5+(most-.5)/(1.+2.*(most-.5)))/most:1.,cap,skin);
  // The first look back is nearly without colour, so skin brings its own; once the walls go, colour returns by itself.
  float pale=clamp(calm*10.-1.,0.,1.),grey=dot(outgoingLight,vec3(.2126,.7152,.0722));
  outgoingLight=mix(outgoingLight,max(vec3(0.),mix(vec3(grey),outgoingLight,mix(.72,1.45,pale)))*mix(vec3(1.),vec3(1.07,1.,.94),pale),skin);
 }
 #include <opaque_fragment>`
/** The same for hands, arms and clothes. */
function resting(m, calm, coat = false) {
  m.onBeforeCompile = (s) => {
    s.uniforms.calm = calm
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float calm;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + FLESH(HANDS)).replace('#include <opaque_fragment>', REST(coat ? '(1.-step(vMapUv.y,.27)*step(.33,abs(vMapUv.x-.5)))' : '0.')) // on the coat only the hands are skin
  }
  m.customProgramCacheKey = () => 'resting' + coat
}
/** Out of doors someone keeps their coat on: the clothes of another body of the library, hung on this one's bones, with
 *  the coat dyed. Resolves to the mesh, or to nothing if the file is not there. */
async function garment({ from, dye }, bones, calm) {
  await loadCast([from])
  let worn = null
  ready.get(from)?.traverse((o) => { if (o.isSkinnedMesh && o.material.name.endsWith('body')) worn = o })
  if (!worn) return null
  const { width: w, height: h } = worn.material.map.image,
    c = Object.assign(document.createElement('canvas'), { width: w, height: h }),
    g = c.getContext('2d', { willReadFrequently: true })
  g.drawImage(worn.material.map.image, 0, 0)
  const sheet = g.getImageData(0, 0, w, h), d = sheet.data
  for (let i = 0; i < d.length; i += 4) {
    // A little at a time: somebody is still living in the room this is made beside.
    if (i && i % (w * 4 * 96) === 0) await new Promise((on) => setTimeout(on, 24))
    const most = max(d[i], d[i + 1], d[i + 2]), least = min(d[i], d[i + 1], d[i + 2])
    if (most < 70 || most - least > 0.12 * most) continue // skin, shirt and shoes stay as they are
    const nap = (most / 226) * (0.9 + 0.2 * ((Math.sin(i * 12.9898) * 43758.5453) % 1))
    for (let k = 0; k < 3; k++) d[i + k] = dye[k] * nap
  }
  g.putImageData(sheet, 0, 0)
  const map = worn.material.map.clone()
  map.source = new T.TextureSource(c) // its own: a clone shares its picture, and the nurse keeps her uniform
  map.needsUpdate = true
  const m = worn.material.clone()
  Object.assign(m, { name: 'coat', map, envMapIntensity: 0.6 })
  resting(m, calm, true)
  // Without the badge of whoever wore it at work: its corner of the sheet is left out.
  const geometry = worn.geometry.clone(), uv = geometry.attributes.uv, all = geometry.index, kept = []
  for (let i = 0; i < all.count; i += 3) {
    const a = all.getX(i), b = all.getX(i + 1), e = all.getX(i + 2), x = (uv.getX(a) + uv.getX(b) + uv.getX(e)) / 3, y = (uv.getY(a) + uv.getY(b) + uv.getY(e)) / 3
    if (!(x > 0.53 && x < 0.66 && y < 0.074)) kept.push(a, b, e)
  }
  geometry.setIndex(kept)
  const o = new T.SkinnedMesh(geometry, m)
  o.bind(new T.Skeleton(worn.skeleton.bones.map((b) => bones[b.name.replace(/^Bip01_?/, '')] ?? bones.Pelvis), worn.skeleton.boneInverses), worn.bindMatrix)
  o.castShadow = o.receiveShadow = true
  o.frustumCulled = false
  o.userData.hung = true
  return o
}
/** A skirt is moved by both thighs, and between them its hem is drawn up into points. Let it hang to one line again: find
 *  the crease below the knees where the cloth turns under, all round both legs, and give it one length along them. */
function hang(o, bones) {
  const at = o.geometry.attributes.position, joint = o.geometry.attributes.skinIndex, weight = o.geometry.attributes.skinWeight, index = o.geometry.index
  if (!index || !joint) return
  const v = new T.Vector3(), w = new T.Vector3(), same = new Map(), own = new Int32Array(at.count), twins = []
  o.geometry.computeBoundingBox()
  const fine = 1e5 / o.geometry.boundingBox.getSize(v).length()
  for (let i = 0; i < at.count; i++) {
    v.fromBufferAttribute(at, i)
    const key = Math.round(v.x * fine) + ',' + Math.round(v.y * fine) + ',' + Math.round(v.z * fine)
    if (!same.has(key)) same.set(key, twins.push([]) - 1)
    twins[(own[i] = same.get(key))].push(i)
  }
  const edges = new Map(), n = twins.length, corner = [0, 1, 2].map(() => new T.Vector3())
  for (let i = 0; i < index.count; i += 3) {
    corner.forEach((c, k) => c.fromBufferAttribute(at, index.getX(i + k)))
    const lie = v.subVectors(corner[1], corner[0]).cross(w.subVectors(corner[2], corner[0])).normalize().y
    for (let k = 0; k < 3; k++) {
      const a = own[index.getX(i + k)], b = own[index.getX(i + ((k + 1) % 3))], key = min(a, b) * n + max(a, b)
      if (a !== b) edges.set(key, [...(edges.get(key) ?? []), lie])
    }
  }
  const up = new Map(), top = (x) => { while (up.get(x) !== x) x = up.get(x); return x }
  for (const [key, lies] of edges) {
    if (lies.length !== 2 || min(...lies) > -0.6 || max(...lies) < -0.45) continue
    const a = Math.floor(key / n), b = key % n
    for (const x of [a, b]) if (!up.has(x)) up.set(x, x)
    up.set(top(a), top(b))
  }
  const loops = new Map()
  for (const x of up.keys()) loops.set(top(x), [...(loops.get(top(x)) ?? []), x])
  const leg = (i) => {
    let best = 0
    for (let k = 1; k < 4; k++) if (weight.getComponent(i, k) > weight.getComponent(i, best)) best = k
    return o.skeleton.bones[joint.getComponent(i, best)]?.name ?? ''
  }
  const fresh = new Float32Array(at.count * 3)
  for (let i = 0; i < at.count; i++) v.fromBufferAttribute(at, i).toArray(fresh, i * 3)
  let done = false
  for (const loop of loops.values()) {
    if (loop.length < 12) continue
    const names = loop.map((x) => leg(twins[x][0]))
    if (!names.every((name) => /Thigh|Calf/.test(name)) || !names.some((name) => /Calf/.test(name)) || !names.some((name) => /\bL|_L_/.test(name)) || !names.some((name) => /\bR|_R_/.test(name))) continue
    o.updateWorldMatrix(true, false)
    const mid = (name) => bones['L_' + name].getWorldPosition(new T.Vector3()).add(bones['R_' + name].getWorldPosition(w)).multiplyScalar(0.5),
      hip = o.worldToLocal(mid('Thigh')), along = o.worldToLocal(mid('Calf')).sub(hip).normalize(),
      // `getVertexPosition` and `applyBoneTransform` both speak the mesh's own space.
      reach = loop.map((x) => o.applyBoneTransform(twins[x][0], v.fromBufferAttribute(at, twins[x][0])).sub(hip).dot(along)),
      line = [...reach].sort((a, b) => a - b)[Math.floor(reach.length * 0.8)]
    loop.forEach((x, k) => {
      const i = twins[x][0], from = v.fromBufferAttribute(at, i).clone(), zero = o.applyBoneTransform(i, from.clone()), turn = new T.Matrix4()
      const [a, b, c] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((e) => o.applyBoneTransform(i, from.clone().add(w.fromArray(e))).sub(zero))
      turn.makeBasis(a, b, c).invert()
      from.add(w.copy(along).multiplyScalar(line - reach[k]).applyMatrix4(turn))
      for (const twin of twins[x]) from.toArray(fresh, twin * 3)
    })
    done = true
  }
  if (!done) return
  o.geometry = o.geometry.clone()
  o.geometry.setAttribute('position', new T.BufferAttribute(fresh, 3))
  o.userData.hung = true
}
/** Locks drawn on cards: as dark as the hair they belong to, without the gloss of a flat sheet, and closed where they
 *  are thick, so that a fringe does not look like grey gauze over the brow. */
function lock(m, ball, calm, id) {
  m.defines = { ...m.defines, LONG: sexOf(id) === 'female' ? 1 : 0 }
  m.roughness = 0.85
  m.envMapIntensity = 0.45
  m.onBeforeCompile = (s) => {
    // Light falls on the cards as on the round of the head, not on each flat card by itself, and their shadow is looked up
    // a little farther out. Otherwise every card shows as a slab of its own.
    s.uniforms.ball = { value: ball }
    s.uniforms.calm = calm
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec3 ball;')
      // A quiff made of strips stands off this head by a finger's breadth; drawn in, it grows from the scalp.
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + (id === 'Male_Adult_08' ? '\n transformed=mix(transformed,ball,.055);' : ''))
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal=normalize(mix(normalize(objectNormal),normalize(position-ball),.9));')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n#ifdef USE_SHADOWMAP\n worldPosition.xyz+=inverseTransformDirection(transformedNormal,viewMatrix)*.06;\n#endif')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float calm;')
      // The same quiet light as on the resting head; without it each card is a dark slab on bright hair.
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*calm*(.35+.65*${LANTERN});`)
      .replace('#include <normal_fragment_maps>', 'normal=normalize(vNormal);')
      // Where the round of long hair turns away from the eye, single strands end sooner or later: an outline of hair, not of
      // a shell. Short hair stands up from the head there, and keeps its length. Long hair at rest shows its locks.
      .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
 diffuseColor.a*=.76*smoothstep(.05,.5,diffuseColor.a);
 #if LONG
 {float side=abs(dot(normalize(vNormal),normalize(vViewPosition))),row=vMapUv.x*420.,much=.42*mix(fract(sin(floor(row)*12.9898)*43758.5453),.5,smoothstep(.4,1.2,fwidth(row)));diffuseColor.a*=smoothstep(much-.12,much+.16,side);
  float a=vMapUv.x*64.,b=floor(a),f=fract(a);f=f*f*(3.-2.*f);float wisp=mix(fract(sin(b*12.9898)*43758.5453),fract(sin((b+1.)*12.9898)*43758.5453),f);
  diffuseColor.rgb*=mix(1.,.45+1.05*wisp,min(1.,calm*5.)*mix(.8,.3,smoothstep(.12,.4,diffuseColor.g)));}
 #endif`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
 ${LAMP('.55', '2.4')}
 {float thread=fract(sin(floor(vMapUv.x*300.)*12.9898)*43758.5453);${SHINE('1.', 'thread')}}
 ${GLOSS('1.')}
 reflectedLight.directSpecular*=.2;reflectedLight.indirectSpecular*=.35;`)
      .replace('#include <opaque_fragment>', PALE('1.') + '#include <opaque_fragment>')
  }
  m.customProgramCacheKey = () => 'lock' + (id === 'Male_Adult_08')
}
/** The middle of the skull, in the space the head was made in. */
function roundOf(model) {
  let head = null
  model.traverse((o) => { if (o.isMesh && o.material.name.endsWith('_head')) head ??= o })
  head.geometry.computeBoundingBox()
  const { min, max } = head.geometry.boundingBox
  return new T.Vector3((min.x + max.x) / 2, max.y - 0.3 * (max.y - min.y), ease(min.z, max.z, 0.45))
}
function groom(m, texture, box, { id, shell = 0, spirit = false, evening = false, calm, years = 0 }) {
  const own = { calm, old: { value: years }, scalp: { value: scalp(texture).map }, crown: { value: new T.Vector4((box.min.x + box.max.x) / 2, box.max.y, ease(box.min.z, box.max.z, 0.45), 0.36 / (box.max.y - box.min.y)) }, shell: { value: shell } }
  m.defines = { ...m.defines, CURLY: curly.has(id) ? '1.' : '0.', BARE: scarf.has(id) ? 0 : 1, LAYER: shell ? 1 : 0, OVER: bobs.has(id) ? 1 : 0, BALD: bald.has(id) ? 1 : 0, DARK: id === 'Male_Adult_10' ? 1 : 0, EVEN: id === 'Male_Adult_10' ? '.93' : '1.', BEARD: sexOf(id) === 'male' && !/Child/.test(id) ? '1.' : '0.' }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, own)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec4 crown;uniform float shell;varying vec3 vHair;varying float vEye;')
      // All 31 meshes keep the eye vertices within .05921 of the iris centre.
      // Hair and scarves can cross that patch between vertices, so classify before interpolation.
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vEye=1.-step(.06,distance(uv,vec2(.2617,.9316)));vHair=(position-crown.xyz)*crown.w;transformed+=objectNormal*shell/crown.w;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float shell,calm,old;' + NOISE)
      .replace(
        '#include <map_fragment>',
        '#include <map_fragment>' + HEAD + `
 diffuseColor.rgb*=mix(1.,.55+.95*streak,hair*.85);
 // In the pale light of rest hair would be one smooth sheet: its locks are drawn deeper.
 diffuseColor.rgb*=mix(1.,.4+1.2*strand(lie,24.),hair*min(1.,calm*5.)*mix(.8,.22,smoothstep(.12,.4,diffuseColor.g)));
 // Shared eye atlas. Keep the original iris colour and fibres under a darker rim and pupil.
 if(eye){
  vec2 iris=(vMapUv-vec2(.2617,.9316))*43.;
  float radius=length(iris),rim=smoothstep(.72,.98,radius)*(1.-smoothstep(.98,1.14,radius));
  diffuseColor.rgb*=mix(.52,.66,smoothstep(.6,1.3,radius))*(1.-.55*rim);
  diffuseColor.rgb=mix(vec3(.006,.004,.003),diffuseColor.rgb,smoothstep(.33,.45,radius));
 }
 ${evening || shell ? '' : SKIN}
#if DARK
 // Black hair is brown where light passes through it: lock by lock.
 diffuseColor.rgb+=hair*vec3(.034,.022,.014)*smoothstep(.35,.95,streak)*(.35+.65*strand(lie,30.));
#endif
#if LAYER
 diffuseColor.a*=smoothstep(.86,1.,hair)*mix(smoothstep(.42+min(.22,shell*48.),.62+min(.22,shell*48.),tuft(lie+shell*9.,95.,fine*.86)),
  // From there on it is only softness, and none at the very edge, where three thin layers would draw three outlines.
  max(.1,.4-shell*60.)*smoothstep(.12,.6,abs(dot(normalize(vNormal),normalize(vViewPosition)))),smoothstep(4.,9.,fine*.86))*.85;
 diffuseColor.a*=smoothstep(.04,.5,abs(dot(normalize(vNormal),normalize(vViewPosition))));
 if(OVER>0)diffuseColor.a*=1.-smoothstep(.2,.55,abs(dot(normalize(vNormal),normalize(vViewPosition))));
 if(diffuseColor.a<.02)discard;
#endif`,
      )
      // A lamp close overhead bleaches a head long before it bleaches a room: past a point, more light adds less.
      // Hair least of all: under a lamp a crown would turn white above dark lengths.
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
 ${LAMP('mix(.95,.55,hair)', 'mix(1.4,2.4,hair)')}
 {float most=max(reflectedLight.directDiffuse.r,max(reflectedLight.directDiffuse.g,reflectedLight.directDiffuse.b));if(!eye)reflectedLight.directSpecular*=.45-.2*hair;reflectedLight.indirectSpecular*=1.-.65*hair;${GLOSS('hair')}reflectedLight.directDiffuse*=most>.45?(.45+(most-.45)/(1.+1.6*(most-.45)))/most:1.;}
 // The upper lid shades the cornea. Keep the pupil visible under bright environment maps.
 if(eye){
   float lid=1.-.38*smoothstep(.04,.48,normal.y);
   reflectedLight.directDiffuse*=lid;
   reflectedLight.indirectDiffuse*=lid;
   reflectedLight.indirectSpecular*=.2*lid;
   reflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(.38))*lid;
 }
 ${evening ? PORTRAIT + FACE : spirit ? FORM : FILL + FACE + FLESH('eye||mouth?0.:1.-hair') + SHINE('hair', 'streak')}`)
      .replace('#include <opaque_fragment>', REST('hair').replace('#include <opaque_fragment>', PALE('hair') + '#include <opaque_fragment>'))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=eye?.1:mix(clamp(roughnessFactor+.1+.3*(grain(vMapUv*90.)-.5),0.,1.),(CURLY>.5?.78:.5)+.2*thread,hair);')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
 {
  float bump=hair>.02?streak*hair*.0009:grain(vMapUv*700.)*.00006*near;
  vec3 sx=dFdx(vViewPosition),sy=dFdy(vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);
  float det=dot(sx,r1);
  if(!eye&&!mouth)normal=normalize(abs(det)*normal+sign(det)*(dFdx(bump)*r1+dFdy(bump)*r2));
 }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
 {
  vec3 to=normalize(vViewPosition);
  // A compact corneal reflection over a softer sky highlight.
  vec2 dxEye=dFdx(vMapUv),dyEye=dFdy(vMapUv);
  if(eye){
    // The two eyes can use mirrored UVs. Project the same small window onto both.
    vec2 pupil=(vMapUv-vec2(.2617,.9316))*43.;
    vec2 horizontal=normalize(dxEye),vertical=normalize(dyEye);
    vec2 glint=pupil+.29*horizontal-.22*vertical;
    float facing=smoothstep(.35,.9,dot(to,normal));
    totalEmissiveRadiance+=vec3(1.,.97,.91)*facing*(.045*exp(-18.*dot(glint,glint))+1.5*exp(-175.*dot(glint,glint)));
  }
  ${spirit ? `totalEmissiveRadiance+=diffuseColor.rgb*mix(.62,.16,smoothstep(.02,.4,dot(diffuseColor.rgb,vec3(.3,.59,.11))))*${LANTERN}${evening ? '*.35' : ''};` : ''}
  // Rest is seen, whatever lamp it lies under.
  totalEmissiveRadiance+=diffuseColor.rgb*calm*(.35+.65*${LANTERN});
 }`,
      )
  }
  m.customProgramCacheKey = () => 'groomed' + spirit + evening
}

// Age, painted on. The library has no clearly old faces, and all its heads share one texture layout, so grey hair
// and soft lines can be drawn at known places (coordinates in a 512 grid). Cached per face and amount.
const aged = new Map()
// A painted face is freed when the last person wearing it goes.
const worn = new Map()
function unwear(t) {
  const n = (worn.get(t) ?? 1) - 1
  if (n > 0) return void worn.set(t, n)
  worn.delete(t)
  for (const [key, value] of aged) if (value === t) aged.delete(key)
  t.dispose()
}
/** Free faces painted for people who, in the end, were never shown. */
export function sweep() {
  for (const [key, t] of aged) if (!worn.has(t)) aged.delete(key), t.dispose()
}
// `dye`: another natural hair colour, for someone whose own hair the library made too pale to read as hair.
const ageTexture = (...a) => finishNow(paintAge(...a))
function* paintAge(texture, kind, silver, years, dye) {
  const key = texture.uuid + kind + silver + years + dye
  if (aged.has(key)) return aged.get(key)
  const n = 1024,
    canvas = (w = n) => Object.assign(document.createElement('canvas'), { width: w, height: w })
  const c = canvas(),
    g = c.getContext('2d', { willReadFrequently: true })
  g.drawImage(texture.image, 0, 0, n, n)
  yield 'age'
  if (silver || dye) {
    const own = kind === 'head' ? scalp(texture) : null
    yield 'age'
    const px = g.getImageData(0, 0, n, n),
      d = px.data,
      // How much hair at a pixel, read softly from the small map.
      hair = (i) => {
        if (!own) return 1
        const x = clamp(((i % n) + 0.5) / 8 - 0.5, 0, 126.99),
          y = clamp(((i / n | 0) + 0.5) / 8 - 0.5, 0, 126.99),
          a = (y | 0) * 128 + (x | 0),
          u = x % 1,
          v = y % 1,
          m = own.data
        return ease(ease(m[a], m[a + 1], u), ease(m[a + 128], m[a + 129], u), v) / 255
      }
    let sum = 0,
      count = 0
    const lum = (i) => d[i] * 0.33 + d[i + 1] * 0.55 + d[i + 2] * 0.12
    for (let i = 0; i < d.length; i += 64) if (hair(i / 4) > 0.8 && d[i + 3] > 128 && lum(i) > 9) (sum += lum(i)), count++
    const mean = sum / (count || 1),
      // Grey over dark hair must not carry all its darkness: strong light and dark side by side look like foil.
      gain = clamp(40 / (mean + 20), 0.45, 0.95),
      // The head and the strips that lie on it have a sheet each, one darker than the other. Greying starts from one brown,
      // and the strips, which take less light, are painted as much lighter.
      base = clamp(48 / (mean + 1), 0.4, 2.5),
      part = kind === 'opacity' ? 1.17 : 1
    // From strip to strip a sheet is lighter and darker: on grey hair these would lie on the head like slabs. Each strand
    // keeps its own light, and what is around it is brought to one measure.
    const cells = kind === 'opacity' && !dye ? new Float32Array(33 * 33) : null
    if (cells) {
      const much = new Float32Array(33 * 33)
      for (let y = 0; y < n; y += 3)
        for (let x = 0; x < n; x += 3) {
          const i = (y * n + x) * 4
          if (d[i + 3] < 90) continue
          const at = Math.round(y / 32) * 33 + Math.round(x / 32)
          cells[at] += lum(i)
          much[at]++
        }
      for (let i = 0; i < cells.length; i++) cells[i] = much[i] > 3 ? cells[i] / much[i] : mean
      yield 'age'
    }
    const even = (p) => {
      const x = (p % n) / 32, y = (p / n | 0) / 32, a = (y | 0) * 33 + (x | 0), u = x % 1, v = y % 1
      return clamp((mean + 8) / (ease(ease(cells[a], cells[a + 1], u), ease(cells[a + 33], cells[a + 34], u), v) + 8), 0.4, 2.6)
    }
    for (let i = 0; i < d.length; i += 4) {
      if ((i & 0x1ffff) === 0) yield 'age'
      if (cells && d[i + 3] > 8) {
        const k = even(i / 4)
        for (let j = 0; j < 3; j++) d[i + j] = min(255, d[i + j] * k)
      }
      const a = hair(i / 4) * (dye ? 0.92 : silver)
      if (a < 0.01) continue
      if (dye) {
        const v = clamp(lum(i) / (mean + 1), 0.25, 1.7)
        for (let j = 0; j < 3; j++) d[i + j] = ease(d[i + j], min(255, dye[j] * v), a)
        continue
      }
      const from = own ? ease(1, base, a / silver) : base,
        v = clamp(158 + (lum(i) - mean) * gain, 40, 235)
      d[i] = min(255, ease(d[i] * from, v * 1.015, a) * part)
      d[i + 1] = min(255, ease(d[i + 1] * from, v, a) * part)
      d[i + 2] = min(255, ease(d[i + 2] * from, v * 0.925, a) * part)
    }
    g.putImageData(px, 0, 0)
    yield 'age'
  }
  if (years && kind === 'head') {
    g.scale(2, 2)
    g.lineCap = 'round'
    const line = (width, alpha, blur, ...p) => {
      for (const [dy, mode, tone] of [[0, 'multiply', '120,72,58'], [1.5, 'screen', '90,70,60']]) {
        g.globalCompositeOperation = mode
        // Softness from five widening strokes, each faint.
        for (let k = 0; k < 5; k++) {
          g.strokeStyle = `rgba(${tone},${((alpha * years * (dy ? 0.45 : 1)) / 5) * 1.25})`
          g.lineWidth = Math.max(0.4, width + (k / 4 - 0.35) * blur * 3.4)
          g.beginPath()
          g.moveTo(p[0], p[1] + dy)
          g.quadraticCurveTo(p[2], p[3] + dy, p[4], p[5] + dy)
          g.stroke()
        }
      }
    }
    for (const s of [-1, 1]) {
      const x = (v) => 256 + s * v
      line(3.2, 0.4, 2, x(15), 180, x(27), 193, x(26), 209) // beside the mouth
      line(3, 0.16, 2, x(22), 214, x(24), 221, x(21), 228)
      line(2.2, 0.6 / max(1, years * 1.5), 1.3, x(20), 156, x(34), 164, x(49), 155) // under the eyes
      line(4.5, 0.32 / max(1, years * 1.5), 2.6, x(20), 159, x(35), 170, x(50), 158)
      for (const [a, b] of [[-7, -13], [0, 0], [6, 12]]) line(1.2, 0.34, 1, x(53), 146 + a * 0.6, x(60), 146 + a * 0.8, x(68), 147 + b * 0.8)
      line(1.5, 0.34, 1.1, x(5), 128, x(6), 135, x(4), 141)
      line(7, 0.2, 5, x(40), 176, x(48), 198, x(38), 222) // softer cheeks
    }
    for (const [y, w] of [[96, 34], [104, 42], [112, 40]]) line(1.6, 0.26, 1.6, 256 - w, y + 2, 256, y - 3, 256 + w, y + 2)
    for (let i = 0; i < 26; i++) {
      // A few age marks, placed the same way every time.
      const u = (sin(i * 91.7) * 43758.5) % 1,
        v = (sin(i * 37.3) * 24634.6) % 1
      g.globalCompositeOperation = 'multiply'
      const px = 256 + u * 100,
        py = 165 + v * 65,
        pr = 1.6 + Math.abs(v) * 1.6,
        spot = g.createRadialGradient(px, py, 0, px, py, pr)
      spot.addColorStop(0, `rgba(150,100,70,${0.3 * years})`)
      spot.addColorStop(1, 'rgba(255,255,255,0)')
      g.fillStyle = spot
      g.fillRect(px - pr, py - pr, pr * 2, pr * 2)
    }
  }
  const t = new T.CanvasTexture(c)
  for (const p of ['flipY', 'colorSpace', 'wrapS', 'wrapT', 'channel']) t[p] = texture[p]
  t.anisotropy = 8
  aged.set(key, t)
  return t
}

/** Paint a person's age before they are needed, a little at a time. */
export function* paintAhead({ face, silver = 0, years = 0, dye } = {}) {
  if (!silver && !years && !dye) return
  const maps = []
  ready.get(face)?.traverse((o) => {
    const kind = o.material?.name.split('_').pop()
    if (o.isMesh && o.material.map && (kind === 'head' || kind === 'opacity')) maps.push([o.material.map, kind])
  })
  for (const [map, kind] of maps) yield* paintAge(map, kind, silver, years, dye)
}

// The few triangles of a mesh that lie within `around`: a whole garden may be one mesh, and only the bench is asked about.
function nearby(mesh, around) {
  const { position, normal } = mesh.geometry.attributes,
    index = mesh.geometry.index,
    n = index ? index.count : position.count,
    { min, max } = around.clone().applyMatrix4(mesh.matrixWorld.clone().invert()),
    kept = []
  for (let i = 0; i < n; i += 3) {
    const a = index ? index.getX(i) : i,
      b = index ? index.getX(i + 1) : i + 1,
      c = index ? index.getX(i + 2) : i + 2
    const ax = position.getX(a), bx = position.getX(b), cx = position.getX(c)
    if ((ax < min.x && bx < min.x && cx < min.x) || (ax > max.x && bx > max.x && cx > max.x)) continue
    const az = position.getZ(a), bz = position.getZ(b), cz = position.getZ(c)
    if ((az < min.z && bz < min.z && cz < min.z) || (az > max.z && bz > max.z && cz > max.z)) continue
    kept.push(a, b, c)
  }
  const part = new T.BufferGeometry().setAttribute('position', position).setIndex(kept)
  if (normal) part.setAttribute('normal', normal)
  if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere()
  part.boundingSphere = mesh.geometry.boundingSphere
  const only = new T.Mesh(part, [mesh.material].flat()[0])
  only.matrixWorld.copy(mesh.matrixWorld)
  return only
}
export function figure({ afloat = false, face, skin = 'Honey', style = 'Short', tint, silver = 0, years = 0, dye, height, shine = 0, spirit = false, evening = false, floor = 0, turns = false, manner = {} } = {}) {
  const own = ready.has(face) ? face : faceFor(skin, style),
    source = ready.get(own) ?? ready.values().next().value,
    id = source.userData.name ?? own,
    mine = source.userData.face,
    gown = String(face).includes('~') || [own, mine?.wears].includes(LINEN),
    set = clips[sexOf(id)] ?? Object.values(clips)[0]
  const root = new T.Group(),
    body = new T.Group(),
    model = clone(source)
  root.userData.person = true
  height ??= mine?.height
  root.userData.shared = true // the mesh belongs to everyone with this face; a place that closes must not free it
  root.add(body)
  body.add(model)
  const calm = { value: 0 } // how much a resting face is lit from within
  const painted = [],
    sheets = new Map(),
    locks = []
  const bones = {},
    faces = []
  model.traverse((o) => {
    if (o.isBone || o.name.startsWith('Bip01')) bones[o.name.replace(/^Bip01_?/, '')] = o
    if (!o.isMesh) return
    o.frustumCulled = false
    o.castShadow = o.receiveShadow = true
    const m = (o.material = o.material.clone())
    m.envMapIntensity = 1
    sheets.set(m, m.map)
    const kind = m.name.split('_').pop()
    if (kind === 'head') m.roughness = max(m.roughness, 0.52)
    if (kind === 'opacity') {
      if (completeCuts.has(id)) o.visible = false
      // Hair cards: sorted after the head, cut where empty, greyed for age.
      m.alphaTest = 0.06
      m.depthWrite = false
      o.renderOrder = 2
      if (!spirit) lock(m, o.geometry.userData.round ?? roundOf(model), calm, id)
      // The head itself casts. The cards would lay their own straight edges, as hard patches, over the hair and the brow.
      o.castShadow = false
      o.userData.card = true
    } else if (tint && kind !== 'glasses') m.color.set(tint)
    if (kind === 'body' && !spirit) resting(m, calm)
    if (!spirit && m.name.startsWith('locks')) {
      o.castShadow = false
      o.userData.card = true
      // Hair is lit like the face under it. White hair in shade would otherwise take the blue of the sky.
      const before = m.onBeforeCompile, key = m.name + m.customProgramCacheKey()
      m.onBeforeCompile = (s) => {
        before.call(m, s)
        s.uniforms.calm = calm
        if (!s.fragmentShader.includes('uniform float calm;')) s.fragmentShader = 'uniform float calm;\n' + s.fragmentShader
        s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + FILL)
          .replace('#include <opaque_fragment>', 'const vec3 grey=vec3(.3,.59,.11);outgoingLight=mix(outgoingLight,diffuseColor.rgb*dot(outgoingLight,grey)/max(dot(diffuseColor.rgb,grey),.004),.8)*vec3(1.2,1.08,.94);\n#include <opaque_fragment>')
      }
      m.customProgramCacheKey = () => key
    }
    if (m.userData.dress) dyed(m)
    // Its shadow has the same edge. Set here, because a copied mesh leaves this behind.
    if (m.userData.shawl) hemmed(m), (o.customDepthMaterial = shade2 ??= hemmed(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide })))
    if ((silver || years || dye) && m.map && (kind === 'head' || kind === 'opacity')) {
      m.map = ageTexture(m.map, kind, silver, years, dye)
      worn.set(m.map, (worn.get(m.map) ?? 0) + 1)
      painted.push(m.map)
    }
    if (spirit) {
      // A faint warmth from within; the outline is left to the light around it.
      if (kind !== 'head') {
        m.onBeforeCompile = (s) => {
          // Near the ground there is less sky to be lit by: white shoes on dark stone take some of its tone.
          if (evening) {
            s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vAbove;').replace('#include <project_vertex>', `#include <project_vertex>\n vAbove=(modelMatrix*vec4(transformed,1.)).y-${floor.toFixed(2)};`)
            s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAbove;').replace('#include <opaque_fragment>', 'outgoingLight*=mix(.3,1.,smoothstep(-.02,.42,vAbove));\n#include <opaque_fragment>')
          }
          s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + (evening ? PORTRAIT : FORM)).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float rim=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.);totalEmissiveRadiance+=diffuseColor.rgb*(.15*' + LANTERN + '+rim*vec3(.13,.09,.05));')
        }
        m.customProgramCacheKey = () => 'spirit' + evening
      }
      o.castShadow = false
    }
    if (kind === 'head' && m.map) {
      const sheet = o.material === m ? sheets.get(m) : null
      o.geometry.computeBoundingBox()
      const box = o.geometry.boundingBox
      groom(m, sheet, box, { id, spirit, evening, calm, years })
      // Loose hairs stand off the head in three thin layers, so its outline is hair and not a shell.
      for (const far of scarf.has(id) ? [] : curly.has(id) ? [0.0015, 0.003, 0.005] : [0.0014, 0.0028, 0.0045]) {
        const fluff = new T.SkinnedMesh(o.geometry, m.clone())
        fluff.material.name = 'fluff_opacity'
        fluff.material.transparent = true
        fluff.material.depthWrite = false
        groom(fluff.material, sheet, box, { id, spirit, evening, calm, shell: far })
        fluff.bind(o.skeleton, o.bindMatrix)
        fluff.morphTargetInfluences = o.morphTargetInfluences
        fluff.morphTargetDictionary = o.morphTargetDictionary
        fluff.frustumCulled = false
        fluff.receiveShadow = true
        fluff.renderOrder = 1
        fluff.userData.fluff = true
        locks.push([o, fluff])
      }
    }
    if (o.morphTargetDictionary) faces.push([o.morphTargetInfluences, o.morphTargetDictionary])
  })
  for (const [head, fluff] of locks) head.parent.add(fluff), fluff.position.copy(head.position), fluff.quaternion.copy(head.quaternion), fluff.scale.copy(head.scale)
  const shape = (name, v) => {
    for (const [weights, names] of faces) if (name in names) weights[names[name]] = v
  }
  // Five to six heads tall, by age, with narrow shoulders and short limbs. Bones carry no scale in any clip.
  const young = /Child/.test(id) ? T.MathUtils.mapLinear(height ?? 1.34, 1.16, 1.34, 1, 0) : -1,
    half = grown.has(id),
    crown = young < 0 ? 1 : half ? 1.06 : 1.2 + 0.07 * young
  if (young >= 0) {
    bones.Head.scale.setScalar(crown)
    for (const s of ['L_', 'R_']) {
      bones[s + 'Clavicle'].scale.setScalar(half ? 0.97 : 0.93 - 0.03 * young)
      bones[s + 'Thigh'].scale.setScalar(half ? 0.98 : 0.94 - 0.04 * young)
    }
  }
  model.updateMatrixWorld(true)
  if (height) {
    // Shorter legs bring the hips down once the clips play, so what they lose is counted here.
    const short = young < 0 ? 0 : (half ? 0.02 : 0.06 + 0.04 * young) * 0.72,
      top = bones.Head.getWorldPosition(V()).y + 0.17 * crown - short
    root.scale.setScalar(height / top)
  }
  const spot = (b) => b.getWorldPosition(V()),
    spot2 = (b, to) => b.getWorldPosition(to),
    legs = legsFor(id + (height ?? ''), set, (bones.Pelvis.getWorldPosition(V()).y - bones.L_Toe0.getWorldPosition(V()).y) / root.scale.y / set.hips)
  const mixer = new T.AnimationMixer(model)
  // Two layers, cut at the waist. In each, one clip rises while the others sink, so their weights always make one.
  const layers = { low: [], up: [] }
  function play(layer, clip, fade = 0.45, from = 0) {
    const list = layers[layer]
    if (!clip || list.at(-1)?.clip === clip) return
    const again = list.findIndex((l) => l.clip === clip)
    const one = again < 0 ? { clip, action: mixer.clipAction(clip), w: 0 } : list.splice(again, 1)[0]
    if (again < 0) {
      one.action.reset().play()
      one.action.setLoop(clip.name === 'wave' ? T.LoopPingPong : T.LoopRepeat, Infinity)
      one.action.time = from % clip.duration
    }
    if (!fade || !list.length) {
      list.splice(0).forEach((l) => l.action.stop())
      one.w = 1
    }
    one.fade = fade || 0.45
    one.action.setEffectiveWeight(one.w)
    list.push(one)
  }
  function blend(dt) {
    for (const list of Object.values(layers)) {
      const top = list.at(-1)
      if (!top || (list.length === 1 && top.w === 1)) continue
      const was = 1 - top.w
      top.w = min(1, top.w + dt / top.fade)
      for (const l of list) if (l !== top) l.w *= was > 0 ? (1 - top.w) / was : 0
      for (const l of [...list]) {
        if (l !== top && l.w < 0.001) l.action.stop(), list.splice(list.indexOf(l), 1)
        else l.action.setEffectiveWeight(l.w)
      }
    }
  }
  let aura, ground
  if (spirit || shine) {
    aura = new T.Sprite(new T.SpriteMaterial({ map: halo(), transparent: true, blending: T.AdditiveBlending, depthWrite: false }))
    // It glows behind the person: halfway through the body it would lie as a veil over the face and one leg.
    aura.material.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('gl_Position = projectionMatrix * mvPosition;', 'gl_Position=projectionMatrix*mvPosition;vec4 behind=projectionMatrix*(mvPosition-vec4(0.,0.,.7,0.));gl_Position.z=behind.z/behind.w*gl_Position.w;')
      // Worked out for each point: a small picture of so faint a light shows its steps as a grid.
      s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'float far=min(1.,2.*length(vMapUv-.5));diffuseColor*=vec4(1.,mix(.84,.79,far),mix(.59,.5,far),.2*pow(.5+.5*cos(3.14159*far),1.6)+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.004*step(far,.98));')
    }
    aura.position.y = 1.15
    aura.scale.set(2.3, 2.25, 1) // it ends above the floor, which would cut it off in a line
    root.add(aura)
    // Where the feet meet the ground, the light is less. Without it a person seems cut out and laid on the picture.
    ground = new T.Mesh((under ??= new T.PlaneGeometry(1, 1).rotateX(-PI / 2)), (shade ??= new T.MeshBasicMaterial({ map: footing(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 })))
    ground.scale.set(0.95, 1, 0.8)
    ground.position.set(0, 0.012, 0.07) // under the whole foot, from the heel to the toes
    ground.renderOrder = 1
    root.add(ground)
  } else if (!afloat) {
    // Indoors the lamps draw the shadow; this is only the dark under the soles, closest to them.
    ground = new T.Mesh((under ??= new T.PlaneGeometry(1, 1).rotateX(-PI / 2)), (sole ??= new T.MeshBasicMaterial({ map: footing(), transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 })))
    ground.scale.set(0.62, 1, 0.52)
    ground.position.set(0, 0.012, 0.06)
    ground.renderOrder = 1
    ground.raycast = () => {}
    ground.visible = false
    body.add(ground)
  }
  // Someone seated has a dark patch under each sole, and a wider one where the chair stands.
  const patches = spirit ? [] : [0, 1, 2].map((i) => {
    const flat = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }
    blot ??= new T.MeshBasicMaterial({ map: round(), opacity: 0.9, ...flat })
    dim ??= new T.MeshBasicMaterial({ map: blot.map, opacity: 0.55, ...flat })
    firm ??= new T.MeshBasicMaterial({ map: blot.map, opacity: 1, ...flat })
    const patch = new T.Mesh((under ??= new T.PlaneGeometry(1, 1).rotateX(-PI / 2)), i < 2 ? blot : dim)
    if (i < 2) patch.scale.set(0.34, 1, 0.54)
    else patch.scale.set(0.8, 1, 0.8)
    patch.renderOrder = 1
    patch.raycast = () => {}
    patch.visible = false
    root.add(patch)
    return patch
  })
  /** Where the soles are now, a finger's breadth over the floor or less; a foot that hangs free leaves no mark. */
  function settle2() {
    const sat = !state.faded && sitting()
    patches.forEach((patch, i) => {
      patch.visible = sat
      if (!sat) return
      // In the pale light of the first look back nothing else says that the chair stands on the floor.
      if (state.still) patch.material = i < 2 ? blot : firm, patch.scale.set(...(i < 2 ? [0.4, 1, 0.6] : [1.3, 1, 1.3]))
      if (i === 2) return void root.worldToLocal(spot2(bones.Pelvis, patch.position)).setY(0.01)
      const n = i ? 'R_' : 'L_', heel = root.worldToLocal(spot2(bones[n + 'Foot'], f1)), toe = root.worldToLocal(spot2(bones[n + 'Toe0'], f2))
      if (toe.y > 0.12) return void (patch.visible = false)
      patch.rotation.y = Math.atan2(toe.x - heel.x, toe.z - heel.z)
      patch.position.lerpVectors(heel, toe, 0.55).setY(0.012)
    })
  }
  // People arriving together blink independently. Keep the timing repeatable for each portrait.
  let rhythm = 0
  for (const c of own) rhythm = (31 * rhythm + c.charCodeAt(0)) >>> 0
  const state = { pose: 'stand', gesture: 'rest', nod: 0, beat: 0, smile: spirit ? 0.35 : 0, worry: 0, lids: 0, asleep: false, still: false, phase: (id.length * 7.3 + (tint ?? 0) * 1e-6) % 6, blink: manner.firstBlink ?? 2.2 + 1.2 * sin(rhythm), look: [0, 0], speech: null, walking: false, arm: 0, twist: 0, ways: null, way: 0, eye: V(0, 1.6, 1), now2: 0, turning: false, last: 0, acts: [], kept: false, sway: 1 }
  const felt = Object.fromEntries([...FELT, 'away'].map((n) => [n, 0]))
  // Everything moved here by hand is put back before the clips move on.
  const clean = new Map(['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', ...(spirit ? ['0', '01', '02', ...[1, 2, 3, 4].flatMap((n) => [n, n + '1', n + '2'])].map((n) => 'L_Finger' + n) : []), ...['L_', 'R_'].flatMap((s) => ['Thigh', 'Calf', 'Foot', 'Clavicle', 'UpperArm', 'Forearm', 'Hand'].map((n) => s + n))].map((n) => bones[n]).filter(Boolean).map((b) => [b, b.quaternion.clone()])),
    hips = bones.Pelvis.position.clone()
  // Which way the face points, in the head bone's own axes, measured before anything moves.
  const ahead = V(0, 0, 1).applyQuaternion(bones.Head.getWorldQuaternion(new T.Quaternion()).invert())
  const above = V(0, 1, 0).applyQuaternion(bones.Head.getWorldQuaternion(new T.Quaternion()).invert())
  const q = new T.Quaternion(),
    pq = new T.Quaternion(),
    rq = new T.Quaternion(),
    yq = new T.Quaternion(),
    e = new T.Euler(0, 0, 0, 'YXZ')
  // Turn a bone by an angle given in the person's own frame (yaw, then pitch), whatever its rest axes are.
  function turn(bone, yaw, pitch, roll = 0) {
    if (!bone) return
    root.getWorldQuaternion(rq).multiply(yq.setFromAxisAngle(UP, body.rotation.y))
    bone.parent.getWorldQuaternion(pq)
    q.setFromEuler(e.set(pitch, yaw, roll, 'YXZ'))
    q.premultiply(rq).multiply(rq.invert())
    bone.quaternion.premultiply(q.premultiply(pq.clone().invert()).multiply(pq))
  }
  // The same, for an angle already given in the world.
  function swing(bone, by) {
    bone.parent.getWorldQuaternion(pq)
    bone.quaternion.premultiply(q.copy(by).premultiply(pq.clone().invert()).multiply(pq))
    bone.updateWorldMatrix(false, true)
  }
  /** Bring the end of a limb to a place in the world: bend the middle joint, aim the first, keep the end's own turn. */
  function reach(a, b, c, to, bent) {
    const A = spot(a), B = spot(b), C = spot(c),
      own = c.getWorldQuaternion(new T.Quaternion()),
      l1 = A.distanceTo(B),
      l2 = B.distanceTo(C),
      d = clamp(A.distanceTo(to), Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.002),
      u = A.clone().sub(B).normalize(),
      v = C.clone().sub(B).normalize(),
      axis = V().crossVectors(u, v)
    if (axis.lengthSq() < 1e-4) axis.copy(bent)
    axis.normalize()
    const now = u.angleTo(v),
      want = Math.acos(clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1))
    swing(b, new T.Quaternion().setFromAxisAngle(axis, want - now))
    swing(a, new T.Quaternion().setFromUnitVectors(spot(c).sub(A).normalize(), to.clone().sub(A).normalize()))
    c.parent.getWorldQuaternion(pq)
    c.quaternion.copy(pq.invert().multiply(own))
    c.updateWorldMatrix(false, true)
  }
  const long = (n, a, b) => spot(bones[n + '_' + a]).distanceTo(spot(bones[n + '_' + b]))
  /** A foot lies flat, `k` of the way, pointing where it points. */
  function flatten(n, k) {
    const from = spot(bones[n + '_Foot']), to = spot(bones[n + '_Toe0']).sub(from).normalize(), flat = to.clone().setY(0).normalize().multiplyScalar(0.84).setY(-0.54)
    swing(bones[n + '_Foot'], new T.Quaternion().slerp(new T.Quaternion().setFromUnitVectors(to, flat.normalize()), k))
  }
  // ---------- hands that fit the words ----------
  const f1 = V(), f2 = V(), f3 = V(), g1 = V(), g2 = V(), g3 = V(), goal = V(), ahead2 = V(), aside = V(), toward = V(), palm = V(),
    was = new T.Matrix4(), shall = new T.Matrix4(), full = new T.Quaternion(), held = new T.Quaternion(), ONE = new T.Quaternion()
  /** Turn a hand until its fingers point along `fingers` and its palm faces `palm`, `k` of the way. */
  function lay(side, fingers, palm, k) {
    const hand = bones[side + '_Hand'],
      way = side === 'L' ? 1 : -1
    hand.getWorldPosition(f1)
    bones[side + '_Finger2'].getWorldPosition(f2).sub(f1).normalize()
    bones[side + '_Finger1'].getWorldPosition(f3).sub(bones[side + '_Finger4'].getWorldPosition(g1)).cross(f2).multiplyScalar(-way)
    f3.addScaledVector(f2, -f3.dot(f2)).normalize()
    was.makeBasis(f2, f3, g1.crossVectors(f2, f3))
    g2.copy(fingers).normalize()
    g3.copy(palm).addScaledVector(g2, -palm.dot(g2)).normalize()
    shall.makeBasis(g2, g3, g1.crossVectors(g2, g3))
    held.setFromRotationMatrix(was).invert()
    full.setFromRotationMatrix(shall).multiply(held)
    swing(hand, held.copy(ONE).slerp(full, k))
  }
  // The line through the shoulders and the way the chest faces, wherever the back has turned. `f1` is this shoulder.
  const across = V(), fore2 = V()
  function between() {
    across.copy(bones.L_UpperArm.getWorldPosition(f3)).sub(bones.R_UpperArm.getWorldPosition(g1)).setY(0).normalize()
    fore2.crossVectors(across, UP).normalize()
    f2.copy(f3.distanceToSquared(f1) < 1e-6 ? g1 : f3)
  }
  let crust = null
  const hands = { L: { kind: null, w: 0, place: null }, R: { kind: null, w: 0, place: null } }
  /** What each hand is asked to do at this moment of the line, if anything. */
  /** Which movements belong to which words of `text`. Returns the way of talking they ask for, if any. */
  function rehearse(text) {
    state.cues = []
    state.moods = moods(text, manner.says)
    state.leg = -(state.leg ?? 1)
    state.last = 0
    state.acts = []
    state.kept = false
    let way = null
    for (const [words, kind, place, chosen] of manner.says ?? []) {
      const i = text.search(words)
      if (i < 0) continue
      if (MOODS[kind]) continue
      const end = text.slice(i).search(/[.!?…](\s|$)/),
        to = max(i / text.length + 0.22, end < 0 ? 1 : (i + end) / text.length + 0.04)
      if (['nod', 'turn', 'sigh', 'lean', 'back', 'down', 'stand', 'sit'].includes(kind)) {
        state.cues.push({ kind, place, from: i / text.length, to })
        continue
      }
      if (kind === 'still') way = ['idle']
      else if (kind === 'quiet') way = ['talk_quiet']
      else {
        // The hand nearer to the place or to the listener, unless one is named; never the one that is holding something.
        const taken = state.acts.find((a) => a.keep)?.side,
          near = root.worldToLocal(place && kind !== 'count' ? f1.set(...place) : f1.copy(state.eye)).applyAxisAngle(UP, -body.rotation.y).x > 0 ? 'L' : 'R',
          side = chosen ?? (kind === 'heart' || kind === 'neck' ? 'R' : near)
        // From the words that ask for it to the end of their sentence, and long enough to be seen.
        const act = { kind, keep: kind === 'hold', many: kind === 'count' && place, place: Array.isArray(place) && V(...place), from: max(0, i / text.length - 0.05), to }
        for (const one of kind === 'clasp' || kind === 'shape' || chosen === 'both' ? ['L', 'R'] : [taken === side && !place ? (side === 'L' ? 'R' : 'L') : side]) state.acts.push({ ...act, side: one })
      }
    }
    return way
  }
  const CARRY = { kind: 'carry', side: 'L' }
  /** The hand on the side of what it goes to, so that no arm is drawn across the body. */
  const nearer = (place) => (!state.grips && root.worldToLocal(place.clone()).applyAxisAngle(UP, -body.rotation.y).x > 0.04 ? 'L' : 'R')
  function asked(side) {
    if (state.near2 && state.gesture === 'reach' && side === state.near2.side) return state.near2
    const said = (state.speech ?? state.told)?.at() ?? -1
    let found = null
    for (const a of state.acts) if (a.side === side && ((said >= a.from && said < a.to) || (a.keep && (state.kept || said >= a.from)))) found = a
    if (found?.keep) state.kept = true
    return found ?? state.open?.[side] ?? (side === 'L' && state.grips && state.gesture !== 'wave' ? CARRY : null)
  }
  function gesture2(dt) {
    root.getWorldQuaternion(rq).multiply(yq.setFromAxisAngle(UP, body.rotation.y))
    ahead2.set(0, 0, 1).applyQuaternion(rq)
    aside.set(1, 0, 0).applyQuaternion(rq)
    const s = root.scale.y
    for (const side of ['L', 'R']) {
      const h = hands[side],
        a = asked(side),
        way = side === 'L' ? 1 : -1
      if (a && h.w < 0.01) h.act = a
      h.w = clamp(h.w + (a && a === h.act ? dt / 0.7 : -dt / 0.8), 0, 1)
      if (h.w < 0.01) continue
      const k = T.MathUtils.smootherstep(h.w, 0, 1),
        arm = bones[side + '_UpperArm'], fore = bones[side + '_Forearm'], hand = bones[side + '_Hand']
      arm.getWorldPosition(f1)
      if (h.act.kind === 'heart') {
        bones[side === 'L' ? 'R_UpperArm' : 'L_UpperArm'].getWorldPosition(f2)
        goal.copy(f1).lerp(f2, 0.4).addScaledVector(ahead2, 0.155 * s).addScaledVector(UP, -0.13 * s)
        toward.copy(aside).multiplyScalar(-way).addScaledVector(UP, 0.5).addScaledVector(ahead2, 0.12)
        palm.copy(ahead2).negate()
      } else if (h.act.kind === 'clasp') {
        // Both hands before the waist, one over the other, and a thumb that goes along the seam.
        between()
        goal.copy(f1).lerp(f2, 0.5).addScaledVector(fore2, (side === 'L' ? 0.3 : 0.335) * s).addScaledVector(across, way * (0.045 + (side === 'R' ? 0.014 * sin(state.now2 * 4.2) : 0)) * s).addScaledVector(UP, -0.36 * s)
        if (seat?.board) goal.y = max(goal.y, root.localToWorld(f3.set(0, seat.board.y + 0.07, 0)).y)
        toward.copy(across).multiplyScalar(-way).addScaledVector(fore2, 0.45).addScaledVector(UP, -0.12)
        palm.copy(fore2).negate().addScaledVector(UP, -0.35)
      } else if (h.act.kind === 'neck') {
        // A hand goes up to the side of the neck, and stays there a moment.
        between()
        bones.Neck.getWorldPosition(goal).addScaledVector(across, way * 0.115 * s).addScaledVector(fore2, 0.03 * s).addScaledVector(UP, (0.035 + 0.012 * sin(state.now2 * 3.1)) * s)
        toward.copy(UP).multiplyScalar(0.55).addScaledVector(fore2, -0.75).addScaledVector(across, -way * 0.3)
        palm.copy(across).multiplyScalar(-way)
      } else if (h.act.kind === 'bear') {
        // Something held before the body with both hands, one on each side of it.
        between()
        goal.copy(f1).lerp(f2, 0.5).addScaledVector(fore2, 0.33 * s).addScaledVector(across, way * 0.15 * s).addScaledVector(UP, -0.34 * s)
        toward.copy(fore2).addScaledVector(across, -way * 0.25).addScaledVector(UP, 0.05)
        palm.copy(across).multiplyScalar(-way)
      } else if (h.act.kind === 'carry') {
        // An arm that lets something hang from the fingers, clear of the leg.
        between()
        goal.copy(f1).addScaledVector(fore2, 0.15 * s).addScaledVector(across, way * 0.1 * s).addScaledVector(UP, -0.45 * s)
        toward.copy(UP).negate().addScaledVector(fore2, 0.3)
        palm.copy(across).multiplyScalar(-way)
      } else if (h.act.kind === 'before') {
        // The same before the body, at the waist.
        between()
        goal.copy(f1).lerp(f2, 0.36).addScaledVector(fore2, 0.29 * s).addScaledVector(UP, -0.33 * s)
        toward.copy(across).multiplyScalar(-way * 0.4).addScaledVector(UP, -0.95).addScaledVector(fore2, 0.12)
        palm.copy(fore2).negate()
      } else if (h.act.kind === 'over') {
        // And the other hand laid over that wrist.
        between()
        const other = side === 'L' ? 'R' : 'L'
        bones[other + '_Hand'].getWorldPosition(goal).lerp(bones[other + '_Forearm'].getWorldPosition(f3), 0.22).addScaledVector(across, way * 0.075 * s).addScaledVector(fore2, 0.055 * s).addScaledVector(UP, 0.03 * s)
        toward.copy(across).multiplyScalar(-way).addScaledVector(UP, -0.1).addScaledVector(fore2, 0.1)
        palm.copy(fore2).negate().addScaledVector(UP, -0.5)
      } else if (h.act.kind === 'face') {
        // The fingers go to the cheek, as when someone laughs and finds that it is wet.
        between()
        bones.Head.getWorldPosition(goal).addScaledVector(across, way * 0.125 * s).addScaledVector(fore2, 0.115 * s).addScaledVector(UP, (-0.085 + 0.008 * sin(state.now2 * 3.3)) * s)
        toward.copy(UP).addScaledVector(across, -way * 0.2).addScaledVector(fore2, -0.15)
        palm.copy(across).multiplyScalar(-way).addScaledVector(fore2, -0.8)
      } else if (h.act.kind === 'ear') {
        // A receiver held to the ear, the elbow hanging.
        between()
        bones.Head.getWorldPosition(goal).addScaledVector(across, way * 0.15 * s).addScaledVector(fore2, 0.05 * s).addScaledVector(UP, -0.075 * s)
        toward.copy(UP).addScaledVector(fore2, -0.25).addScaledVector(across, -way * 0.25)
        palm.copy(across).multiplyScalar(-way)
      } else if (h.act.kind === 'lift') {
        // A piece of bread between finger and thumb, held up before the mouth.
        between()
        bones.Head.getWorldPosition(goal).addScaledVector(across, way * 0.12 * s).addScaledVector(fore2, 0.25 * s).addScaledVector(UP, -0.17 * s)
        toward.copy(UP).multiplyScalar(0.55).addScaledVector(across, -way * 0.75).addScaledVector(fore2, -0.1)
        palm.copy(fore2).negate()
      } else if (h.act.kind === 'give') {
        // An open hand, low, toward whoever is listening.
        between()
        toward.copy(state.eye).sub(f1).setY(0).normalize()
        toward.addScaledVector(fore2, max(0, 0.55 - toward.dot(fore2))).normalize()
        goal.copy(f1).addScaledVector(toward, 0.35 * s).addScaledVector(across, way * 0.05 * s).addScaledVector(UP, (-0.235 + 0.02 * sin(state.now2 * 2.3)) * s)
        if (seat?.board) goal.y = max(goal.y, root.localToWorld(f3.set(0, seat.board.y + 0.08, 0)).y)
        toward.addScaledVector(UP, 0.12)
        palm.copy(UP).addScaledVector(across, -way * 0.45)
      } else if (h.act.kind === 'shape') {
        // Something of this size, held between two hands that are telling of it.
        between()
        goal.copy(f1).lerp(f2, 0.5).addScaledVector(fore2, 0.37 * s).addScaledVector(across, way * (0.1 + 0.02 * sin(state.now2 * 2.6)) * s).addScaledVector(UP, (-0.24 + 0.014 * sin(state.now2 * 1.7)) * s)
        if (seat?.board) goal.y = max(goal.y, root.localToWorld(f3.set(0, seat.board.y + 0.1, 0)).y)
        toward.copy(fore2).addScaledVector(UP, 0.35).addScaledVector(across, -way * 0.22)
        palm.copy(across).multiplyScalar(-way)
      } else if (h.act.kind === 'count' || h.act.kind === 'up') {
        // Fingers held up beside the shoulder, to count with; or a hand up, as in school.
        between()
        const high = h.act.kind === 'up' ? 0.3 : 0.02
        goal.copy(f1).addScaledVector(fore2, (high > 0.1 ? 0.14 : 0.27) * s).addScaledVector(across, way * 0.07 * s).addScaledVector(UP, (high + 0.012 * sin(state.now2 * 3.7)) * s)
        toward.copy(UP).addScaledVector(across, way * 0.1).addScaledVector(fore2, 0.1)
        palm.copy(fore2)
      } else if (h.act.kind === 'hold') {
        toward.copy(h.act.place).sub(f1).setY(0).normalize()
        goal.copy(h.act.place).addScaledVector(toward, -0.08).addScaledVector(UP, 0.045 + 0.05 * (1 - k))
        toward.addScaledVector(UP, -0.12)
        palm.set(0, -1, 0)
      } else {
        // Toward something, the palm open to it.
        toward.copy(h.act.place).sub(f1).normalize()
        // What lies behind the speaker is shown to the side: no arm goes through its own shoulder.
        toward.addScaledVector(ahead2, max(0, 0.25 - toward.dot(ahead2))).normalize()
        goal.copy(f1).addScaledVector(toward, 0.43 * s).addScaledVector(UP, -0.1 * s)
        palm.copy(UP).multiplyScalar(0.7).addScaledVector(aside, -way * 0.7)
      }
      hand.getWorldPosition(f3)
      goal.lerpVectors(f3, goal, k)
      if (['heart', 'neck', 'face', 'ear', 'lift', 'count', 'up'].includes(h.act.kind)) goal.addScaledVector(ahead2, (h.act.kind === 'neck' ? 0.17 : 0.09) * s * sin(PI * k)) // round the body, not through it
      reach(arm, fore, hand, goal, aside)
      if (['clasp', 'heart', 'before', 'over'].includes(h.act.kind)) {
        // The elbows stand off to the sides, so that no sleeve goes through the belly or the chest.
        between()
        const from = arm.getWorldPosition(g1), line = hand.getWorldPosition(g2).sub(from).normalize(), elbow = fore.getWorldPosition(g3).sub(from).addScaledVector(line, -g3.dot(line)),
          out = f3.copy(across).multiplyScalar(way).addScaledVector(UP, -0.35)
        out.addScaledVector(line, -out.dot(line))
        const by = Math.atan2(V().crossVectors(elbow, out).dot(line), elbow.dot(out))
        swing(arm, new T.Quaternion().setFromAxisAngle(line, by * k))
      }
      lay(side, toward, palm, k)
      if (h.act.many) fold(side, h.act.many, k)
      if (h.act.kind === 'lift') {
        if (!crust) root.add((crust = new T.Mesh(new T.DodecahedronGeometry(1, 1), new T.MeshStandardMaterial({ color: 0xd9b98a, roughness: 1 })))), crust.scale.set(0.026, 0.015, 0.02)
        crust.position.copy(root.worldToLocal(spot(bones[side + '_Finger12']).lerp(spot(bones[side + '_Finger02']), 0.5).addScaledVector(toward.normalize(), 0.022 * s).addScaledVector(palm.normalize(), 0.008 * s)))
        crust.visible = k > 0.15
      }
    }
  }
  /** So many fingers stay up, and the others fold into the palm. */
  function fold(side, many, k) {
    const out = bones[side + '_Finger2'].getWorldPosition(V()).sub(bones[side + '_Hand'].getWorldPosition(g2)).normalize(),
      bend = V().crossVectors(out, palm).normalize()
    for (const n of [1, 2, 3, 4]) if (n > many) [['', 1.35], ['1', 1.5], ['2', 0.8]].forEach(([j, a]) => { const b = bones[side + '_Finger' + n + j]; if (b) swing(b, full.setFromAxisAngle(bend, a * k)) })
    const thumb = bones[side + '_Finger0']
    if (thumb) swing(thumb, full.setFromAxisAngle(bend, 0.5 * k))
  }
  /** The fingers of the left hand close round the ring of whatever hangs from them. `grasp` says where, and which way it lies. */
  const grasp = { at: V(), along: V() }
  function grip() {
    const from = bones.L_Finger1.getWorldPosition(g1).add(bones.L_Finger4.getWorldPosition(g2)).multiplyScalar(0.5).clone(),
      along = bones.L_Finger1.getWorldPosition(V()).sub(bones.L_Finger4.getWorldPosition(g2)).normalize(),
      out = bones.L_Finger2.getWorldPosition(V()).sub(bones.L_Hand.getWorldPosition(g2)).normalize(),
      inside = V().crossVectors(along, out).negate().normalize()
    const bend = V().crossVectors(out, inside).normalize()
    for (const n of [1, 2, 3, 4]) [['', 0.75], ['1', 1.25], ['2', 0.75]].forEach(([j, a]) => { const b = bones['L_Finger' + n + j]; if (b) swing(b, full.setFromAxisAngle(bend, a)) })
    if (bones.L_Finger0) swing(bones.L_Finger0, full.setFromAxisAngle(bend, 0.45))
    grasp.along.copy(along)
    grasp.at.copy(from).addScaledVector(out, 0.02 * root.scale.y).addScaledVector(inside, 0.024 * root.scale.y)
  }
  // ---------- rising from a seat, and sitting down again ----------
  // The feet stay where they are, the back bends over them, and the hips follow.
  let chair = null
  const arms = { k: 0, sat: undefined, at: ['L_', 'R_'].flatMap((n) => ['UpperArm', 'Forearm', 'Hand'].map((b) => [bones[n + b], bones[n + b].quaternion.clone()])) }
  const soles = { L: V(), R: V() }, planted = { L: V(), R: V(), known: false }
  function risen(dt, far) {
    if (!chair) {
      if (!(sitting() && seat) || !(state.away || (far > 0.75 && far < 2.6 && (state.rises ?? (manner.rise === 'meet' && (state.speech || far <= 1.9)))))) return
      root.updateMatrixWorld(true)
      chair = { seat, at: body.position.clone(), up: 0, pose: state.pose }
      let z = 0
      for (const n of ['L', 'R']) (z += root.worldToLocal(planted.known ? f1.copy(planted[n]) : spot(bones[n + '_Foot'])).z / 2), planted.known ? soles[n].copy(planted[n]) : spot2(bones[n + '_Foot'], soles[n])
      // At a table there is only so much room between its edge and the chair: one stands close to it.
      chair.out = seat.board ? min(z + 0.015, seat.board.z - 0.17) : max(z + 0.015, seat.front ? seat.front + 0.17 : 0)
      chair.back = seat.board ? clamp(seat.front + 0.2 - chair.out, 0, seat.room) : 0
      chair.wanted = true
      seat = null
      state.pose = 'stand'
      play('low', legs.idle, 1.5, state.phase)
      if (state.ways) state.now = null
      else play('up', upper('idle'), 1.5, state.phase)
    }
    // Whoever stood up to greet someone sits down again once they have gone their way.
    if (chair.wanted && chair.up === 1 && !state.away && (state.rises === false || (far > 3.1 && !state.speech))) (chair.wanted = false), (state.rises = manner.rise && !state.quiet ? null : false)
    if (!chair.wanted && !chair.down && chair.up === 1 && Math.abs(body.rotation.y) < 0.09) {
      chair.down = true
      state.turning = false
      play('low', legs[BASE[chair.pose]], 1.6, state.phase)
      play('up', set[chair.pose].rest, 1.6, state.phase)
    }
    chair.up = clamp(chair.up + (chair.down ? -dt / (chair.back ? 2 : 1.6) : dt / (chair.back ? 1.8 : 1.5)), 0, 1)
    if (chair.down) body.rotation.y *= max(0, 1 - dt * 5)
    const u = chair.up,
      back = chair.back * T.MathUtils.smoothstep(u, 0, 0.4)
    for (const [o, home] of chair.back ? moved : []) o.position.copy(home).addScaledVector(ahead2.set(0, 0, 1).transformDirection(root.matrixWorld), -back * root.scale.y)
    const go = chair.back ? T.MathUtils.smoothstep(u, 0.3, 0.9) : T.MathUtils.smoothstep(u, 0, 0.82)
    body.position.set(chair.at.x * (1 - u), chair.at.y * (1 - (chair.back ? T.MathUtils.smoothstep(u, 0.34, 0.9) : T.MathUtils.smoothstep(u, 0.1, 0.8))), chair.free ? 0 : ease(chair.at.z - back, chair.out, go))
    if (chair.down && u === 0) {
      state.pose = chair.pose
      seat = chair.seat
      body.position.copy(chair.at)
      body.rotation.y = 0
      chair = null
    }
  }
  const moving = () => chair && chair.up < 1
  function plant() {
    const u = chair.up
    turn(bones.Spine1, 0, 0.62 * sin(PI * min(1, u * 1.12)))
    root.updateMatrixWorld(true)
    const settle = T.MathUtils.smoothstep(u, 0.7, 1)
    for (const n of ['L', 'R']) reach(bones[n + '_Thigh'], bones[n + '_Calf'], bones[n + '_Foot'], goal.copy(soles[n]).lerp(spot2(bones[n + '_Foot'], f1), settle), V(1, 0, 0).transformDirection(root.matrixWorld)), flatten(n, 1 - settle)
    // At a table both hands go to its edge, and help.
    const { board } = chair.seat, on = T.MathUtils.smoothstep(u, 0, chair.down ? 0.05 : 0.16) * (1 - T.MathUtils.smoothstep(u, 0.45, 0.78))
    if (board && on > 0.01)
      for (const [n, way] of [['L', 1], ['R', -1]]) {
        // The hand with no table under it helps from the knee.
        const hand = bones[n + '_Hand'], knee = !board.under[n] && root.worldToLocal(spot(bones[n + '_Thigh']).lerp(spot(bones[n + '_Calf']), 0.72)),
          to = knee ? root.localToWorld(knee.add(f1.set(0, 0.075, 0.02))) : root.localToWorld(V(way * 0.24, board.y + 0.032, board.z + 0.05))
        reach(bones[n + '_UpperArm'], bones[n + '_Forearm'], hand, spot(hand).lerp(to, on), V(1, 0, 0).transformDirection(root.matrixWorld))
        lay(n, V(way * -0.15, -0.05, 1).transformDirection(root.matrixWorld), V(0, -1, 0).transformDirection(root.matrixWorld), on)
      }
  }
  const sitting = () => state.pose === 'sit' || state.pose === 'table'
  const upper = (name) => (state.pose === 'sit' ? set.sit[name] ?? set.sit.rest : state.pose === 'table' ? set.table[name] ?? set.table.rest : set.up[name] ?? set.up.idle)
  const facing = () => ahead.clone().applyQuaternion(bones.Head.getWorldQuaternion(pq)).applyQuaternion(root.getWorldQuaternion(rq).multiply(yq.setFromAxisAngle(UP, body.rotation.y)).invert())
  const wrap = (a) => Math.atan2(sin(a), cos(a))
  function settle() {
    // Place the hips where the seat is: seated clips sit behind their own origin.
    mixer.update(0)
    keep()
    model.updateMatrixWorld(true)
    if (sitting()) {
      body.position.set(0, 0, 0)
      root.updateMatrixWorld(true)
      const p = root.worldToLocal(spot(bones.Pelvis))
      body.position.set(-p.x, 0, -p.z - 0.06)
    }
  }
  function keep() {
    for (const [b, r] of clean) r.copy(b.quaternion)
    hips.copy(bones.Pelvis.position)
  }
  function restore() {
    for (const [b, r] of clean) b.quaternion.copy(r)
    bones.Pelvis.position.copy(hips)
  }
  // ---------- the seat, the floor and the table, as they are in this room ----------
  let seat = null, moved = []
  const ray = new T.Raycaster()
  /** Sit on what is really there. `place` is the scene; call it once the person and the furniture are both in it.
   *  `arms`: both forearms lie on the arms of the chair, if it has them. */
  function fit(place, arms = false) {
    if (!sitting()) return api
    root.updateMatrixWorld(true)
    const near = [],
      me = root.getWorldPosition(V()),
      box = new T.Box3(),
      around = new T.Box3(V(me.x - 0.95, me.y + 0.1, me.z - 0.95), V(me.x + 0.95, me.y + 1.5, me.z + 0.95))
    ;(function look(o) {
      if (o.userData.person || o.userData.keepsake || !o.visible) return
      if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && !o.material.transparent) {
        o.updateWorldMatrix(true, false)
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox()
        if (box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).intersectsBox(around)) near.push(nearby(o, around))
      }
      o.children.forEach(look)
    })(place)
    const cast = (x, y, z, dx, dy, dz, far) => {
      ray.set(root.localToWorld(V(x, y / root.scale.y, z)), V(dx, dy, dz).transformDirection(root.matrixWorld))
      ray.far = far
      return ray.intersectObjects(near, false)[0]?.distance
    }
    const side = root.worldToLocal(spot(bones.L_Calf))
    // The seat: what a hand would find going down from the hips.
    const downs = [0, 0.08, 0.16].map((z) => cast(0, 0.72, z, 0, -1, 0, 0.62)).filter((d) => d !== undefined).map((d) => 0.72 - d)
    if (!downs.length) return api
    // What one sits on: whoever gets up from a table pushes it back first.
    moved = place.children.filter((o) => !o.userData.person && !o.userData.keepsake && !o.isLight && (o.isGroup || o.isMesh) && !o.material?.transparent && Math.hypot(o.position.x - me.x, o.position.z - me.z) < 0.12 && new T.Box3().setFromObject(o).getSize(V()).setY(0).length() < 1.2).map((o) => [o, o.position.clone()])
    const high = max(...downs)
    // The back of the chair, if it has one, stands behind the back that leans on it.
    const back = cast(0, high + 0.28, 0.12, 0, 0, -1, 0.6)
    if (back !== undefined) body.position.z = clamp(0.29 - back, -0.18, 0.1)
    // A deep seat: the knees come out past its front edge, or the shins would go down through it.
    let front = 0
    for (let z = 0.2; z < 0.66; z += 0.03) {
      const d = cast(side.x, high + 0.12, z, 0, -1, 0, 0.24)
      if (d !== undefined) front = z
    }
    root.updateMatrixWorld(true)
    const knees = (n) => root.worldToLocal(spot(bones[n + '_Thigh'])).z + (long(n, 'Thigh', 'Calf') / root.scale.y) * 0.98, knee = knees('L')
    if (front) body.position.z += clamp(front + 0.075 - knee, 0, 0.12)
    // Whoever rests leans back until the chair holds them.
    const behind = cast(0, high + 0.42, 0.12, 0, 0, -1, 0.75)
    state.lean = behind === undefined ? 0 : clamp((body.position.z - 0.06 - 0.12 - (0.12 - behind)) / 0.45, 0, 0.42)
    // The table: its top, and where it begins.
    let board = null
    if (state.pose === 'table')
      for (let z = 0.12; z < 0.62 && !board; z += 0.04) {
        const d = cast(0, 1.02, z, 0, -1, 0, 0.45)
        if (d !== undefined && 1.02 - d > high + 0.12) board = { y: 1.02 - d, z: z - 0.03 }
      }
    // Or the side of a bed, a hand's breadth higher than the chair: the knees stay before it, chair and all.
    let ledge = null
    if (!board) {
      const over = Math.max(...['L_', 'R_'].flatMap((n) => {
        const k = root.worldToLocal(spot(bones[n + 'Calf']))
        return [0, 0.05].map((up) => { const d = cast(k.x, high + 0.06 + up, knees(n[0]) - 0.3, 0, 0, 1, 0.42); return d === undefined ? 0 : 0.09 - (d - 0.3) })
      }))
      const by = moved.length ? clamp(over, 0, 0.16) : 0
      if (by > 0.005) {
        const back = V(0, 0, -by * root.scale.y).transformDirection(root.matrixWorld).multiplyScalar(by)
        root.position.add(back)
        for (const m of moved) m[0].position.add(back), m[1].add(back)
        root.updateMatrixWorld(true)
      }
      for (let z = 0.3; z < 0.8 && !ledge; z += 0.04) {
        const d = cast(0, 0.9, z, 0, -1, 0, 0.5)
        if (d !== undefined && 0.9 - d > high + 0.03) ledge = { y: (0.9 - d) / root.scale.y, z: (z - 0.03) / root.scale.y }
      }
    }
    // What sits on the seat is the clothed body, so that is what is measured.
    root.updateMatrixWorld(true)
    const p = root.worldToLocal(spot(bones.Pelvis)),
      v = V()
    let low = Infinity
    model.traverse((m) => {
      if (!m.isSkinnedMesh || !m.material.name.endsWith('body')) return
      m.skeleton.update()
      const n = m.geometry.attributes.position.count
      for (let i = 0; i < n; i += 5) {
        root.worldToLocal(m.localToWorld(m.getVertexPosition(i, v)))
        if (Math.abs(v.x - p.x) < 0.2 && v.z > p.z - 0.05 && v.z < p.z + 0.16) low = min(low, v.y)
      }
    })
    if (low === Infinity) return api
    // One sits on what is under the cloth: the hips lie a hand's breadth over the seat, neither floating nor sunk.
    low = p.y - clamp(p.y - low, 0.1, 0.13)
    const s = root.scale.y
    seat = { up: clamp(high / s - low - 0.012, -0.25, 0.3), board: board && { y: board.y / s, z: board.z / s,
        // Someone at a corner has the table under one hand only.
        under: Object.fromEntries([['L', 1], ['R', -1]].map(([n, way]) => [n, [0.2, 0.34].every((x) => Math.abs((cast(way * x, board.y + 0.12, board.z + 0.07, 0, -1, 0, 0.3) ?? 9) - 0.12) < 0.03)])) },
      // How far the chair can go back, and how far it has to for someone to stand before it.
      room: moved.length ? clamp((cast(0, high + 0.2, -0.36, 0, 0, -1, 0.8) ?? 0.8) - 0.05, 0, 0.4) : 0, front: max(front, 0.2), high: high / s,
      wall: behind === undefined ? null : (0.12 - behind) / s, ledge }
    body.position.y = seat.up
    if (arms) {
      const top = (x, z) => {
        const d = cast(x, high + 0.5, z, 0, -1, 0, 0.45)
        return d === undefined ? 0 : high + 0.5 - d
      }
      for (const way of [1, -1]) {
        // The arm's middle line, two thirds of the way along it.
        const found = []
        for (let x = 0.2; x < 0.5; x += 0.02) for (const z of [0.14, 0.2, 0.26]) if (top(way * x, z) > high + 0.09) found.push([x, z, top(way * x, z)])
        if (!found.length) continue
        const far = max(...found.map((f) => f[1])),
          line = found.filter((f) => f[1] === far),
          x = (line[0][0] + line.at(-1)[0]) / 2
        ;(seat.rests ??= {})[way > 0 ? 'L_' : 'R_'] = V(way * x, max(...line.map((f) => f[2])) / s, far)
      }
    }
    return api
  }
  const TIPS = ['Finger02', 'Finger12', 'Finger22', 'Finger32', 'Finger42', 'Hand']
  function touch() {
    root.updateMatrixWorld(true)
    const s = root.scale.y
    for (const side of ['L_', 'R_']) {
      const thigh = bones[side + 'Thigh'], calf = bones[side + 'Calf'], foot = bones[side + 'Foot']
      // The shins come down before the seat and the soles lie flat on the floor, or hang if it is too far.
      const joint = root.worldToLocal(spot(thigh)), clip = root.worldToLocal(spot(foot)), way = side === 'L_' ? 1 : -1,
        shin = long(side[0], 'Calf', 'Foot') / s, over = joint.z + (long(side[0], 'Thigh', 'Calf') / s) * 0.98
      reach(thigh, calf, foot, root.localToWorld(V(way * max(way * clip.x, 0.06), shin * 0.26, max(clamp(clip.z, over - 0.09, over + 0.08), seat.front + 0.06))), V(1, 0, 0).transformDirection(root.matrixWorld))
      flatten(side[0], 1)
      spot2(foot, planted[side[0]]) // where they are seen to stand: rising begins from there
      const upperArm = bones[side + 'UpperArm'], fore = bones[side + 'Forearm'], hand = bones[side + 'Hand'],
        wrist = root.worldToLocal(spot(hand)),
        elbow = root.worldToLocal(spot(fore))
      const rest = seat.rests?.[side]
      if (rest) {
        // The hand lies on the arm of the chair, its palm down and the fingers over the front of it.
        reach(upperArm, fore, hand, root.localToWorld(f1.set(rest.x, rest.y + 0.045, rest.z - 0.09)), V(1, 0, 0).transformDirection(root.matrixWorld))
        lay(side[0], V(side === 'L_' ? -0.12 : 0.12, -0.1, 1).transformDirection(root.matrixWorld), V(0, -1, -0.1).transformDirection(root.matrixWorld), 1)
        continue
      }
      let lift = 0
      if (seat.board) {
        const { y, z } = seat.board
        for (const n of TIPS) {
          const b = bones[side + n]
          if (!b) continue
          const t = root.worldToLocal(spot(b)),
            thick = n === 'Hand' ? 0.034 : 0.02
          // The bone ends at the last joint; the fingertip reaches on from there. Hands close to the edge rise over
          // it before they reach it, so that no gesture passes through the table.
          if (n !== 'Hand') t.lerp(root.worldToLocal(spot(b.parent)), -0.8)
          lift = max(lift, (y + thick - t.y) * T.MathUtils.smoothstep(t.z, z - 0.2, z - 0.06))
        }
        // The forearm crosses the edge of the table above it.
        if (elbow.z < z && wrist.z > z + 0.02) {
          const k = (z - elbow.z) / (wrist.z - elbow.z),
            under = y + 0.045 - ease(elbow.y, wrist.y, k)
          if (under > 0) lift = max(lift, min(0.3, under / max(0.35, k)))
        }
      }
      // Beside the thigh: on the seat, never in it.
      if (seat.high)
        for (const n of TIPS) {
          const b = bones[side + n]
          if (!b) continue
          const t = root.worldToLocal(spot(b))
          if (n !== 'Hand') t.lerp(root.worldToLocal(spot(b.parent)), -0.8)
          if (t.z < seat.front + 0.02 && Math.abs(t.x) < 0.29 && t.y > seat.high - 0.16) lift = max(lift, (seat.high + 0.018 - t.y) * (1 - T.MathUtils.smoothstep(Math.abs(t.x), 0.25, 0.29)))
        }
      // On the lap: above the thigh, never in it.
      const hip = root.worldToLocal(spot(thigh)), knee = root.worldToLocal(spot(calf))
      for (const n of TIPS) {
        const b = bones[side + n]
        if (!b) continue
        const t = root.worldToLocal(spot(b)),
          k = (t.z - hip.z) / (knee.z - hip.z || 1)
        // Its edges are soft: a hand that slips over one is not thrown up from one frame to the next.
        const off = Math.abs(t.x - ease(hip.x, knee.x, k)) - (gown ? 0.15 : 0.075)
        if (k < 0.1 || k > 1.05 || off > 0.05) continue
        const top = ease(hip.y, knee.y, k) + ease(0.088, 0.062, k) + (state.coat ?? manner.coat ?? (gown ? 0.042 : 0)) // a robe lies over both thighs and between them
        if (t.y < top && t.y > top - 0.2) lift = max(lift, (top - t.y) * (1 - T.MathUtils.smoothstep(off, 0, 0.05)))
      }
      state[side] = ease(state[side] ?? lift, lift, state.dt * 14)
      lift = max(lift * 0.9, state[side])
      const side3 = V(1, 0, 0).transformDirection(root.matrixWorld)
      if (lift > 0.002) reach(upperArm, fore, hand, root.localToWorld(wrist.setY(wrist.y + lift)), side3)
      if (!seat.board) continue
      // An elbow under the table comes out over its edge: the arm turns round the line from shoulder to wrist.
      const { y, z } = seat.board,
        from = spot(upperArm), aim = spot(hand).sub(from).normalize(),
        own = hand.getWorldQuaternion(new T.Quaternion())
      let turned = 0
      for (let i = 0; i < 7; i++) {
        const at = root.worldToLocal(spot(fore))
        if (at.y > y + 0.05 || at.z < z - 0.05) break
        swing(upperArm, new T.Quaternion().setFromAxisAngle(aim, side === 'L_' ? 0.2 : -0.2))
        turned++
        // The other way round, if that sank it.
        if (i === 0 && root.worldToLocal(spot(fore)).y < at.y) { swing(upperArm, new T.Quaternion().setFromAxisAngle(aim, side === 'L_' ? -0.2 : 0.2)); break }
      }
      if (turned) hand.quaternion.copy(hand.parent.getWorldQuaternion(pq).invert().multiply(own))
    }
  }
  /** An elbow does not go into the back of the chair: the arm turns round the line from shoulder to wrist until it is before it. */
  function tuck() {
    const on = seat ?? (moving() ? chair.seat : null)
    if (on?.wall == null) return
    root.updateMatrixWorld(true)
    const wall = on.wall - (chair?.back ?? 0) * (chair ? T.MathUtils.smoothstep(chair.up, 0, 0.4) : 0) + 0.06
    for (const side of ['L_', 'R_']) {
      const upperArm = bones[side + 'UpperArm'], fore = bones[side + 'Forearm'], hand = bones[side + 'Hand'],
        at = () => root.worldToLocal(spot(fore)), first = at()
      if (first.z > wall) continue
      const from = spot(upperArm), aim = spot(hand).sub(from).normalize(), own = hand.getWorldQuaternion(new T.Quaternion())
      let way = side === 'L_' ? 0.12 : -0.12
      swing(upperArm, new T.Quaternion().setFromAxisAngle(aim, way))
      if (at().z < first.z) swing(upperArm, new T.Quaternion().setFromAxisAngle(aim, -2 * way)), (way = -way)
      for (let i = 0, z = at().z; i < 12 && z < wall; i++) {
        swing(upperArm, new T.Quaternion().setFromAxisAngle(aim, way))
        const now = at().z
        if (now < z) break
        z = now
      }
      hand.quaternion.copy(hand.parent.getWorldQuaternion(pq).invert().multiply(own))
    }
  }
  /** Beside a table, seated or just risen from it, no hand goes through it: it stays before the edge, or comes above the top. */
  function clear() {
    const on = seat ?? chair?.seat, top = on?.board ?? on?.ledge
    if (!top) return
    const { y, z } = top, side3 = V(1, 0, 0).transformDirection(root.matrixWorld)
    root.updateMatrixWorld(true)
    for (const side of ['L_', 'R_']) {
      const hand = bones[side + 'Hand'], wrist = root.worldToLocal(spot(hand))
      let up = 0, off = 0
      for (const n of [...TIPS, 'Forearm']) {
        const b = bones[side + n]
        if (!b) continue
        const t = root.worldToLocal(spot(b))
        if (n.startsWith('Finger')) t.lerp(root.worldToLocal(spot(b.parent)), -0.8)
        if (t.z < z - 0.05 || t.y > y + 0.022 || t.y < y - 0.3) continue
        up = max(up, y + 0.022 - t.y)
        off = max(off, t.z - z + 0.05)
      }
      const [a, b] = up && up < off ? [up, 0] : [0, off]
      state[side + 'up'] = ease(state[side + 'up'] ?? 0, a, state.dt * 16)
      state[side + 'off'] = ease(state[side + 'off'] ?? 0, b, state.dt * 16)
      wrist.y += max(a, state[side + 'up'])
      wrist.z -= max(b, state[side + 'off'])
      if (a + b + state[side + 'up'] + state[side + 'off'] > 0.004) reach(bones[side + 'UpperArm'], bones[side + 'Forearm'], hand, root.localToWorld(wrist), side3)
    }
  }
  // Standing is never still: the weight goes from one foot to the other, and the feet stay where they are.
  function stand(t) {
    const go = sin(t * 0.43) + 0.35 * sin(t * 0.97 + 1),
      own = (state.rested = ease(state.rested ?? 0, state.lean || state.shift || 0, min(1, state.dt * 1.6))),
      s = clamp(go * 1.3 * (1 - Math.abs(own)) + own * 1.5, -1.5, 1.5) * (spirit ? 0.6 : 1) * state.sway
    root.updateMatrixWorld(true)
    const feet = ['L_', 'R_'].map((n) => spot(bones[n + 'Foot'])),
      p = bones.Pelvis,
      by = V(s * 0.026, -0.006 - Math.abs(s) * 0.005, 0).applyQuaternion(body.quaternion).applyQuaternion(root.getWorldQuaternion(rq))
    // Moved in the world's measure, kept in the bone's own.
    const w = spot(p).add(by.multiplyScalar(root.scale.y))
    p.position.copy(p.parent.worldToLocal(w))
    turn(bones.Spine, 0, 0, s * 0.03)
    turn(bones.Spine2, s * 0.03, 0, -s * 0.045)
    p.updateWorldMatrix(false, true)
    ;['L_', 'R_'].forEach((n, i) => reach(bones[n + 'Thigh'], bones[n + 'Calf'], bones[n + 'Foot'], feet[i], V(1, 0, 0).transformDirection(root.matrixWorld)))
  }
  function pose(name) {
    state.pose = name
    // Nobody wears shoes in bed: under the cover the legs end at the ankle, and nothing comes through.
    for (const n of ['L_Foot', 'R_Foot']) bones[n].scale.setScalar(name === 'lie' ? 0.01 : 1)
    seat = null
    planted.known = false
    arms.sat = undefined
    body.position.set(0, 0, 0)
    body.rotation.set(0, 0, 0)
    chair = null
    play('low', legs[BASE[name] ?? 'idle'], 0, state.phase * 1.7)
    play('up', upper('idle'), 0, state.phase * 1.7)
    settle()
    if (name === 'lie') {
      body.rotation.x = -PI / 2
      body.position.set(0, 0.13, 0.86)
      state.lids = 1
      state.asleep = true
    }
    return api
  }
  /** While someone speaks, one way of moving the hands follows another. */
  function speakOn() {
    if (!state.ways) return
    const top = layers.up.at(-1)
    if (top && state.now && top.clip === state.now && top.action.time < top.clip.duration - 0.6) return
    state.now = upper(state.ways[state.way++ % state.ways.length])
    play('up', state.now, 0.5)
  }
  const talking = (ways) => ((state.ways = ways), (state.way = 0), (state.now = null), speakOn())
  const hush = (name) => ((state.ways = null), play('up', upper(name), 0.7, state.phase))
  /** The face goes along with the sentence, and half of the last one stays when the words are over. */
  function feel(dt) {
    const p = (state.speech ?? state.told)?.at(),
      now = p == null ? null : state.moods.find((m) => p < m.to),
      quiet = state.asleep || state.still
    if (crust) crust.visible = false
    for (const c of state.cues ?? []) if (c.kind === 'nod' && p >= c.from && !c.done) (c.done = true), (state.nod = 1)
    // Relief: a breath in, and the shoulders come down farther than they were.
    for (const c of state.cues ?? []) if (c.kind === 'sigh' && p >= c.from && !c.done) (c.done = true), (state.sigh = 0)
    // Coming nearer with what is said, or drawing back from it; and getting up, or sitting down again, at these very words.
    let near = 0, low = 0
    for (const c of state.cues ?? []) {
      if ((c.kind === 'lean' || c.kind === 'back') && p >= c.from && p < c.to) near = c.kind === 'lean' ? 1 : -0.45
      if (c.kind === 'down' && p >= c.from && p < c.to) low = 1
      if ((c.kind === 'stand' || c.kind === 'sit') && p >= c.from && !c.done) (c.done = true), (state.rises = c.kind === 'stand')
    }
    state.bend = ease(state.bend ?? 0, quiet ? 0 : near, min(1, dt * 2.6))
    state.low = ease(state.low ?? 0, quiet ? 0 : low, min(1, dt * 3.5))
    if (state.sigh != null) state.sigh = state.sigh > 2.8 ? null : state.sigh + dt
    const way = p == null ? null : state.cues.find((c) => c.kind === 'turn' && p >= c.from - 0.06)
    if (way && !way.done) (way.done = true), (state.peek = 1.1)
    state.peek = max(0, (state.peek ?? 0) - dt)
    // Having turned to go, one stays so a moment after the last word.
    state.leaves = way ? 4 : max(0, (state.leaves ?? 0) - dt)
    state.off = ease(state.off ?? 0, state.leaves ? 1 : 0, min(1, dt * 3))
    if (way) state.goes = way.place
    if (now) {
      state.mood = now.mood
      // The weight goes over to the other foot once, on the way into what comes last.
      state.shift = state.leg * (p < 0.45 ? 0.45 : -0.75)
    }
    const part = now ? (p - now.from) / (now.to - now.from) : 1,
      much = quiet ? 0 : (now ? 1 : 0.5) * (spirit ? 0.7 : manner.clear ?? 1),
      soon = min(1, dt * 4.5)
    for (const n of FELT) felt[n] = ease(felt[n], (state.mood?.[n] ?? 0) * much, soon)
    felt.away = ease(felt.away, now && part > 0.22 && part < 0.68 ? (now.mood.away ?? 0) : 0, min(1, dt * 8))
  }
  function update(time, eye, dt = 0.016) {
    state.now0 = time
    const t = time + state.phase,
      k = min(1, dt * 5)
    state.dt = dt
    state.now2 = t
    if (eye) state.eye.copy(eye)
    restore()
    feel(dt)
    if (ground && !spirit) ground.visible = state.pose === 'stand' && !state.faded
    root.getWorldPosition(f1)
    const away = eye ? Math.hypot(eye.x - f1.x, eye.z - f1.z) : 9
    if (state.pose !== 'lie' && !state.still) risen(dt, away)
    if (!state.still) {
      speakOn()
      blend(dt)
      // Feet keep to the ground: whoever goes slower takes slower steps.
      for (const l of [...layers.low, ...layers.up]) l.action.timeScale = state.walking && /walk/.test(l.clip.name) ? state.pace : 1
      mixer.update(dt * (state.pose === 'lie' ? 0.6 : 1))
    }
    keep()
    // Gaze: eyes lead, the head follows, then the shoulders, and at last the feet.
    let yaw = 0,
      pitch = 0,
      met = false,
      home = 0
    const upright = state.pose === 'stand' && !state.walking && !state.still && !moving()
    state.sway = upright ? min(1, state.sway + dt) : 0
    // Until someone comes near, the eyes are on what this person was doing.
    const busy = manner.busy && !state.speech && away > (state.noticed ? 3.2 : 2.5)
    state.noticed = !busy
    const sight = busy ? (state.task ??= V(...manner.busy)) : state.peek > 0 && state.goes ? V(...state.goes) : eye
    if (sight && !state.asleep && !state.walking && state.pose !== 'lie') {
      const local = root.worldToLocal(sight.clone()),
        head = root.worldToLocal(bones.Head.getWorldPosition(V()))
      const a = Math.atan2(local.x - head.x, local.z - head.z),
        far = Math.hypot(local.x - head.x, local.z - head.z)
      if (turns && upright && !busy && !(chair && !chair.wanted) && far < 3.4 && far > 0.3) home = a
      const left = wrap(a - body.rotation.y)
      // Whoever speaks to someone turns to them wherever they stand: from a chair, with the shoulders as well.
      const wide = state.speech ? 1.6 : 1.15
      if (Math.abs(left) < (state.speech ? 2.8 : turns ? 2.4 : 1.75) && far < (evening ? 10 : 6)) {
        yaw = clamp(left, -wide, wide)
        pitch = clamp(-Math.atan2(local.y - head.y - 0.06, far), -0.5 * wide, 0.5)
        met = true
      }
    }
    if (upright && turns && state.goes && state.off > 0.05) {
      // Whoever is about to go somewhere has half turned to it, and still looks back at whoever they speak to.
      const to = root.worldToLocal(V(...state.goes))
      home += clamp(wrap(Math.atan2(to.x, to.z) - home), -1.35, 1.35) * state.off
    }
    if (upright && turns) {
      const left = wrap(home - body.rotation.y)
      if (Math.abs(left) > (chair && !chair.wanted ? 0.08 : state.speech ? 0.4 : 0.8)) state.turning = true
      else if (Math.abs(left) < 0.06) state.turning = false
      if (state.turning) body.rotation.y += clamp(left * 2.6, -1.5, 1.5) * dt
      play('low', legs[state.turning ? 'walk' : 'idle'], 0.35)
    }
    if (!state.still && state.pose !== 'lie') {
      // A hand at the neck goes with a quarter turn away, while the eyes stay.
      const shy = hands.L.act?.kind === 'neck' ? hands.L.w : hands.R.act?.kind === 'neck' ? -hands.R.w : 0,
        sat = state.speech && sitting()
      state.twist = ease(state.twist, (sat ? clamp(yaw * 0.55, -0.75, 0.75) : clamp(yaw * 0.3, -0.3, 0.3)) + 0.2 * shy, k * (state.speech ? 0.8 : 0.35))
      const air = sin(t * (state.speech ? 2.1 : 1.5)),
        sigh = state.sigh == null ? 0 : state.sigh < 0.9 ? T.MathUtils.smoothstep(state.sigh, 0, 0.9) : 1 - 1.7 * T.MathUtils.smoothstep(state.sigh, 0.9, 1.6) + 0.7 * T.MathUtils.smoothstep(state.sigh, 1.9, 2.8)
      turn(bones.Spine1, state.twist * 0.5, 0.2 * state.bend)
      turn(bones.Spine2, state.twist * 0.5, -0.014 * air - 0.07 * sigh + 0.13 * state.bend)
      turn(bones.L_Clavicle, 0, 0, 0.016 * air + 0.13 * sigh)
      turn(bones.R_Clavicle, 0, 0, -0.016 * air - 0.13 * sigh)
      // In a chair the weight moves too, and whoever speaks to someone comes a little toward them.
      if (sitting()) {
        state.toward = ease(state.toward ?? 0, state.speech ? 1 : 0, k * 0.25)
        turn(bones.Spine1, 0, 0.13 * state.toward + 0.012 * sin(t * 0.37), 0.022 * sin(t * 0.29 + 1))
        state.rested = ease(state.rested ?? 0, state.shift || 0, min(1, dt * 1.6))
        turn(bones.Spine, 0, 0, state.rested * 0.055)
      }
      // A hand laid on something farther than the arm is long brings the back with it.
      let lean = 0
      if (hands.L.w < 0.01 && hands.R.w < 0.01) state.stretch = 0
      for (const n of ['L', 'R']) {
        const { act, w } = hands[n]
        if (act?.kind !== 'hold' || w < 0.01) continue
        const far = bones[n + '_UpperArm'].getWorldPosition(f1).distanceTo(act.place) - 0.5 * root.scale.y
        state.stretch = max(state.stretch ?? 0, clamp(far / 0.5, 0, 0.5))
        lean = max(lean, T.MathUtils.smootherstep(w, 0, 1) * state.stretch)
        toward.copy(act.place).sub(f1)
      }
      if (lean > 0.001) {
        toward.setY(0).normalize()
        aside.crossVectors(UP, toward)
        for (const [n, k] of [['Spine', 0.6], ['Spine1', 0.25], ['Spine2', 0.15]]) swing(bones[n], full.setFromAxisAngle(aside, lean * k)) // from the hips, with a long back
        for (const n of ['L_Thigh', 'R_Thigh']) swing(bones[n], full.setFromAxisAngle(aside, lean * -0.6)) // the legs hang from the same joint, and stay
      }
    }
    // Sitting straight comes and goes with the seat, not in one moment.
    const straight = state.upright && (seat ? 1 : chair ? 1 - T.MathUtils.smoothstep(chair.up, 0, 0.5) : 0)
    if (straight) turn(bones.Spine, 0, state.upright * straight)
    if (moving()) plant()
    if (state.still && seat && state.lean) {
      const hands = ['L_', 'R_'].map((n) => spot(bones[n + 'Hand']))
      turn(bones.Spine1, 0, -state.lean * 0.65)
      turn(bones.Spine2, 0, -state.lean * 0.35)
      bones.Spine1.updateWorldMatrix(false, true)
      ;['L_', 'R_'].forEach((n, i) => reach(bones[n + 'UpperArm'], bones[n + 'Forearm'], bones[n + 'Hand'], hands[i], V(1, 0, 0).transformDirection(root.matrixWorld)))
    }
    // Measured against where the motion already points the head, so eye contact holds through a gesture.
    let ty = 0,
      tp = 0,
      level = 0
    if (met) {
      const now = facing(),
        there = Math.atan2(now.x, now.z),
        down = -Math.asin(clamp(now.y, -1, 1)),
        soon = min(1, k * (state.speech ? 1.6 : 0.6))
      // The aim moves gently; how the clip swings the head meanwhile is taken out at once, or the eyes would be lost
      // with every gesture.
      state.aim = state.aim ? [ease(state.aim[0], yaw, soon), ease(state.aim[1], pitch, soon)] : [there, down]
      ty = clamp(state.aim[0] - there, -1.2, 1.2)
      tp = clamp(state.aim[1] - down, state.speech ? -1.1 : -0.7, 0.7)
      // A tilt of the head is kept, a lean of it is not: eyes meet nearly level.
      const crown = above.clone().applyQuaternion(bones.Head.getWorldQuaternion(pq)).applyQuaternion(root.getWorldQuaternion(rq).multiply(yq.setFromAxisAngle(UP, body.rotation.y)).invert())
      level = clamp(-Math.atan2(-(crown.x * now.z - crown.z * now.x), crown.y) * 0.7, -0.5, 0.5)
    }
    if (!met) state.aim = null
    state.level = ease(state.level ?? 0, level, k * 0.6)
    if (state.still && state.pose !== 'lie') {
      // At rest the head settles forward, whatever the last gesture was.
      root.getWorldQuaternion(rq).invert()
      const now = ahead.clone().applyQuaternion(bones.Head.getWorldQuaternion(pq)).applyQuaternion(rq)
      state.look = [-Math.atan2(now.x, now.z) * 1.2, Math.asin(clamp(now.y, -1, 1)) + 0.12]
      state.level = state.tilt ?? 0
    } else {
      const quick = (state.held = met ? min(1, (state.held ?? 0) + dt * (state.speech ? 3 : 1)) : 0) || k * 0.6
      state.look[0] = ease(state.look[0], ty, quick)
      state.look[1] = ease(state.look[1], tp, quick)
    }
    state.nod = max(0, state.nod - dt * 1.1)
    const nod = state.nod * 0.16 * max(0, sin((1 - state.nod) * 9)),
      bow = (state.bow ?? 0) + 0.34 * (state.low ?? 0)
    if (state.pose === 'lie' && !state.asleep && eye) {
      // From a pillow, only the head turns, and only as far as is comfortable.
      root.getWorldQuaternion(rq).invert()
      const now = ahead.clone().applyQuaternion(bones.Head.getWorldQuaternion(pq)).applyQuaternion(rq),
        to = root.worldToLocal(eye.clone()).sub(root.worldToLocal(bones.Head.getWorldPosition(V()))).normalize(),
        swing = new T.Quaternion().setFromUnitVectors(now, to),
        part = Math.min(1, (state.speech ? 1.35 : state.told2 ? 1 : 0.3) / Math.max(0.001, now.angleTo(to)))
      state.pillow = ease(state.pillow ?? 0, part, k * (state.speech ? 0.3 : 0.7))
      e.setFromQuaternion(new T.Quaternion().slerp(swing, state.pillow), 'YXZ')
      const { x, y, z } = e
      turn(bones.Neck, y * 0.4, x * 0.4, z * 0.4)
      turn(bones.Head, y * 0.6, x * 0.6, z * 0.6)
      // Where the neck stops, the eyes go on.
      const rest = to.applyQuaternion(root.getWorldQuaternion(rq)).applyQuaternion(bones.Head.getWorldQuaternion(pq).invert()),
        side = V().crossVectors(above, ahead)
      state.eyes = [Math.atan2(rest.dot(side), rest.dot(ahead)), -Math.asin(clamp(rest.dot(above), -1, 1))]
      // Speech from a pillow still moves: a slow roll away and back, and a little lift at the start of a thought.
      state.stir = ease(state.stir ?? 0, state.speech ? 1 : 0, k * 0.4)
      turn(bones.Head, state.stir * 0.13 * sin(t * 0.8) * sin(t * 0.31 + 1), -state.stir * 0.06 * max(0, sin(t * 1.3)), state.stir * 0.06 * sin(t * 0.6))
    }
    if (state.pose === 'lie' && state.asleep && !state.still && manner.pillow) {
      // Nobody sleeps like a stone: slowly the head goes a little farther into the pillow, and back.
      const roll = manner.pillow * (0.65 + 0.35 * sin(t * 0.8))
      turn(bones.Neck, 0, 0, roll * 0.35)
      turn(bones.Head, 0, 0, roll * 0.65)
    }
    // At rest the eyes do a fifth of the way; whoever speaks brings nearly all of the head along.
    state.share = ease(state.share ?? 1, state.speech ? 1.19 : 1, k * 0.8)
    const share = 0.8 * state.share
    turn(bones.Neck, state.look[0] * 0.475 * share, state.look[1] * 0.475 * share + (bow + felt.bow) * 0.5, state.level * 0.4 + felt.roll * 0.4)
    // A small dip of the head where the sentence rests.
    state.beat = max(0, state.beat - dt * 2.2)
    turn(bones.Head, state.look[0] * 0.525 * share, state.look[1] * 0.525 * share + nod + 0.075 * sin(state.beat * PI) + (bow + felt.bow) * 0.5, state.level * 0.6 + felt.roll * 0.6 + (state.speech ? 0.035 * sin(t * 0.8) : 0))
    state.arm = ease(state.arm, state.gesture === 'reach' && !state.near2 ? 1 : 0, k * 0.45)
    if (state.arm > 0.01 && !state.near2) {
      turn(bones.R_UpperArm, 0, -0.75 * state.arm)
      turn(bones.R_Forearm, 0, -0.5 * state.arm)
    }
    // Whoever lies awake, or was awake, has both hands on the blanket, over the waist. Twice in what is said, the hand on
    // the listener's side lifts, opens, and lies down again. Last, because the shoulders hang from the neck.
    if (state.woke) {
      const said = (state.speech ?? state.told)?.at() ?? -1
      if (eye && !(state.palm > 0.01)) state.near = root.worldToLocal(eye.clone()).x > 0 ? 1 : -1
      state.palm = ease(state.palm ?? 0, (said > 0.04 && said < 0.34) || (said > 0.5 && said < 0.86) ? 1 : 0, k * 0.5)
      for (const [s, out] of [['L', 1], ['R', -1]]) {
        const up = out === state.near ? state.palm : 0
        const to = root.localToWorld(V(out * (LAP[0] + 0.1 * up), LAP[1] + up * (0.15 + 0.015 * sin(t * 2.3)), LAP[2] - 0.06 * up))
        reach(bones[s + '_UpperArm'], bones[s + '_Forearm'], bones[s + '_Hand'], to, V(1, 0, 0))
        turn(bones[s + '_Hand'], 0, 0, out * (LAP[3] - 1.7 * up))
      }
    }
    if (eye && locks.length) {
      const close = away < 4.4
      for (const [, f] of locks) f.visible = close
    }
    if (seat) touch(), (planted.known = true)
    else if (upright && !state.turning) stand(t)
    // What the seat or the table does to the arms begins and ends softly.
    if (!!seat !== arms.sat) arms.k = arms.sat === undefined ? 0 : 1, (arms.sat = !!seat)
    arms.k = max(0, arms.k - dt * 2.2)
    for (const [b, q] of arms.at) (arms.k && b.quaternion.slerp(q, T.MathUtils.smoothstep(arms.k, 0, 1))), q.copy(b.quaternion)
    gesture2(dt)
    if (!state.still && (seat || chair)) tuck(), clear()
    // Once the body has come to rest, not before: the hem is fitted to how it sits.
    if (state.still && sitting() && (state.settled = (state.settled ?? 0) + 1) === 12) {
      root.updateMatrixWorld(true)
      model.traverse((o) => { if (o.isSkinnedMesh && o.material.name.endsWith('body')) hang(o, bones) })
    }
    // Lids: a blink every few seconds; closed and quiet in sleep and in rest.
    // Close faster than reopening. Preserve one frame of full closure even at low frame rates.
    state.blink = state.blink > -0.07 ? max(-0.07, state.blink - dt) : state.blink - dt
    if (state.blink < -0.21) state.blink = 3.5 + 1.3 * sin(t * 12.9898 + rhythm)
    // Awake, the lids rest a little over the eye, and a little more while someone speaks: a kind look, not a stare.
    state.ease = ease(state.ease ?? 0.08, (state.speech ? 0.17 : 0.08) + (evening ? 0.07 : 0) + (mine?.lids ?? 0) + felt.lids + 0.3 * felt.away, k * 0.8)
    const closure = state.lids > 0.5 ? 1 : state.blink > -0.07
      ? 1 - T.MathUtils.smoothstep(state.blink, -0.07, 0)
      : T.MathUtils.smoothstep(state.blink, -0.21, -0.10)
    const lid = ease(state.ease, 1, closure)
    shape('AK_09_EyeBlinkLeft', lid)
    shape('AK_10_EyeBlinkRight', lid)
    if (!state.asleep) {
      const dart = 0.05 * sin(Math.floor(t * 0.9) * 5.1 + rhythm),
        // Nobody holds another's eyes through a whole thought: now and then they go a little aside, and come straight back.
        // The head stays with the listener, and the lids stay up.
        glance = state.speech && met && sin(t * 0.9) + sin(t * 0.53 + 2) > 1.7 ? 0.22 : 0,
        x = clamp((state.pose === 'lie' ? state.eyes?.[0] ?? 0 : ty - state.look[0] * share) * 1.4 + dart + (state.aside = ease(state.aside ?? 0, glance, min(1, dt * 14))) + 0.2 * felt.away, -0.85, 0.85),
        y = clamp((state.pose === 'lie' ? state.eyes?.[1] ?? 0 : tp - state.look[1] * share - felt.bow) * 1.5 + 0.75 * felt.away + 0.4 * (state.low ?? 0), -0.6, 0.6)
      shape('AK_15_EyeLookOutLeft', max(0, x))
      shape('AK_14_EyeLookInRight', max(0, x))
      shape('AK_13_EyeLookInLeft', max(0, -x))
      shape('AK_16_EyeLookOutRight', max(0, -x))
      shape('AK_11_EyeLookDownLeft', max(0, y))
      shape('AK_12_EyeLookDownRight', max(0, y))
      shape('AK_17_EyeLookUpLeft', max(0, -y))
      shape('AK_18_EyeLookUpRight', max(0, -y))
    }
    const smile = state.smile + felt.smile * (1 - (state.grave = ease(state.grave ?? 0, state.sober ?? 0, k))) - 0.25 * state.grave // no warmth is put on for grave words
    for (const [v, ...names] of [
      [smile * 0.55 + felt.skew * 0.5, 'AK_44_MouthSmileLeft'],
      [smile * 0.5, 'AK_45_MouthSmileRight'],
      [smile * 0.35 + felt.skew * 0.2, 'AK_07_CheekSquintLeft'],
      [smile * 0.35, 'AK_08_CheekSquintRight'],
      [state.worry * 0.8 + felt.inner + (state.speech ? 0.1 * sin(t * 1.9) : 0), 'AK_03_BrowInnerUp'],
      [felt.outer + felt.skew * 0.4, 'AK_04_BrowOuterUpLeft'],
      [felt.outer, 'AK_05_BrowOuterUpRight'],
      [felt.down, 'AK_01_BrowDownLeft', 'AK_02_BrowDownRight'],
      [felt.frown, 'AK_30_MouthFrownLeft', 'AK_31_MouthFrownRight'],
      [felt.press, 'AK_36_MouthPressLeft', 'AK_37_MouthPressRight'],
      [felt.wide * (1 - closure), 'AK_21_EyeWideLeft', 'AK_22_EyeWideRight'],
    ]) for (const n of names) shape(n, v)
    // Speech follows the line's own letters at the pace of the clip.
    for (const v of VISEME) shape(v, 0)
    // At rest the brow lets go, and the lips meet.
    if (state.asleep) {
      shape('AK_01_BrowDownLeft', -0.6)
      shape('AK_02_BrowDownRight', -0.6)
      shape(VISEME[1], 0.55)
    }
    if (state.speech) {
      const p = state.speech.at()
      if (p == null || p >= 1) {
        state.speech = null
        if (state.gesture === 'talk') api.gesture('rest')
        else state.ways = null
      } else {
        const text = state.speech.text,
          i = p * (text.length - 1),
          f = i - Math.floor(i)
        if (/[.,!?…;:]/.test(text.slice(state.last, Math.floor(i)))) state.beat = 1
        state.last = Math.floor(i)
        const a = MOUTH[text[Math.floor(i)]] ?? 0,
          b = MOUTH[text[Math.ceil(i)]] ?? 0
        if (a) shape(VISEME[a], (OPEN[a] ?? 0.62) * (a === b ? 1 : 1 - f))
        if (b && a !== b) shape(VISEME[b], (OPEN[b] ?? 0.62) * f)
      }
    }
    settle2()
    if (state.grips) grip()
    if (aura) aura.material.opacity = (0.75 + 0.12 * sin(t * 1.1)) * (shine ? shine * 0.38 : 1) * (state.shown ?? 1)
  }
  const api = {
    root,
    ground,
    head: bones.Head,
    face: id,
    update,
    pose,
    fit,
    /** `place`: where a hand that reaches comes to rest. */
    /** Something hangs from the left hand from now on: its fingers stay closed, and `grasp` follows them. */
    grips() {
      state.grips = true
      return grasp
    },
    /** What the hands do between the words ('give', 'clasp' or nothing), and which leg carries the weight (-1 to 1). */
    hands(kind, side = 0) {
      if ((state.open?.kind ?? '') !== kind) state.open = kind ? { kind, R: { kind: kind === 'before' ? 'over' : kind, side: 'R' }, L: ['clasp', 'before', 'bear'].includes(kind) ? { kind, side: 'L' } : null } : null
      state.lean = side
    },
    /** A hand laid on `place` and kept there while someone is busy with it; nothing lets go. */
    tend(place, kind = 'hold') {
      // A hand already there goes along with what it is busy with.
      if (place && state.near2 && state.gesture === 'reach') return (state.near2.kind = kind), state.near2.place.copy(place), api
      state.near2 = place ? { kind, side: nearer(place), place: place.clone() } : null
      state.gesture = place ? 'reach' : 'rest'
      return api
    },
    gesture(name, place) {
      state.gesture = name
      if (name === 'reach' && place && !state.near2) state.near2 = { kind: 'hold', side: nearer(place), place: place.clone() }
      if (name === 'talk' || name === 'offer') state.ways ?? talking(['talk_open', 'talk_warm'])
      else if (state.pose !== 'lie') hush(name === 'wave' || name === 'listen' ? name : 'idle')
      return api
    },
    /** What is told of this person while they say nothing: hands and face go along where the words name something. */
    follow(text, at) {
      if (state.pose === 'lie' || !(manner.says ?? []).some(([words]) => words.test(text))) return
      rehearse(text)
      state.told = { at }
    },
    /** Lip shapes for `text`, paced by `at()` which returns 0..1, or null when the voice has ended. */
    speak(text, at) {
      state.speech = { text: text.toLowerCase(), at }
      state.told = null
      state.told2 = true
      let way = rehearse(text)
      // A line without a gesture of its own still has a hand in it, halfway through.
      // Whoever lies down keeps to small movements: these reaches are measured for someone upright.
      if (state.pose === 'lie') state.acts = []
      else if (!state.acts.length && !way?.includes('idle')) state.acts.push({ kind: 'give', side: root.worldToLocal(f1.copy(state.eye)).x > 0 ? 'L' : 'R', from: 0.42, to: 0.78 })
      if (state.pose !== 'lie') talking(way ?? tone(text))
      state.gesture = 'talk'
      return api
    },
    /** `pace`: how fast, where 1 is the 1.18 metres a second the clip was walked at. */
    /** Up from the seat to go somewhere, and not only to greet someone. `false`: they are back, and sit down again. */
    leave(on = true) {
      state.away = on
      if (!on && chair) (chair.free = turns = false), (body.rotation.y = 0)
      return api
    },
    /** Whoever rose to greet someone sits down again beside them. */
    settle() {
      state.rises = false
      state.quiet = true // and does not get up again for somebody who has sat down with them
      return api
    },
    /** Once risen, they stand on their own feet: how far before the seat that is. Until then 0. */
    free() {
      if (chair?.up !== 1 || !state.away) return 0
      chair.free = turns = true
      return chair.out * root.scale.y
    },
    walk(on, pace = 1) {
      state.pace = pace
      if (on !== state.walking) {
        play('low', legs[on ? 'walk' : BASE[state.pose]], 0.35)
        if (on || !state.ways) play('up', upper(on ? 'walk' : 'idle'), 0.35)
      }
      state.walking = on
      return api
    },
    /** Does with the hands what `words` tell of, by `says` as in manners.js. */
    show(words, says) {
      const from = state.now0 ?? 0, own = manner.says
      manner.says = says
      rehearse(words)
      manner.says = own
      state.told = { at: () => min(0.999, (state.now0 - from) / 7) }
      return api
    },
    nod(asked) {
      state.nod = 1
      // Whoever is spoken to and says nothing is still there: what is told of them is done, once, and then kept.
      // If they do speak, `speak` follows at once and takes its place.
      if (asked && manner.waits && !state.speech) {
        const from = state.now0 ?? 0
        rehearse(manner.waits)
        state.told = { at: () => min(0.999, (state.now0 - from) / 5) }
      }
      return api
    },
    /** Sitting where there is nothing behind to lean on. */
    upright(v = 0.3) {
      state.upright = v
      return api
    },
    smile(v = 1) {
      state.smile = v
      return api
    },
    /** What is said now is grave: the voice's usual half smile stays away. */
    sober(v = 1) {
      state.sober = v
      return api
    },
    worry(v = 1) {
      state.worry = v
      return api
    },
    /** Lying down, and asleep: eyes closed, breath slow. */
    sleep() {
      state.lids = 1
      state.asleep = true
    },
    /** Standing there with both eyes shut tight. */
    shut() {
      state.lids = 1
      return api
    },
    /** Lying down, and awake. */
    wake() {
      state.woke = state.pose === 'lie'
      state.lids = 0
      state.asleep = false
      return api
    },
    /** Complete rest: eyes closed, no breath, no blink. For the entrant's own body, seen with care. */
    rest() {
      state.lids = 1
      state.asleep = state.still = true
      // The head a little forward and to one side, as in sleep; the face can still be seen.
      state.bow = state.pose === 'lie' ? 0 : 0.08
      state.tilt = state.pose === 'lie' ? 0 : 0.17
      state.smile = 0.55
      calm.value = 0.2
      if (manner.wears && state.pose !== 'lie')
        garment(manner.wears, bones, calm).then((coat) => {
          if (!coat || state.gone) return
          model.traverse((o) => { if (o.isSkinnedMesh && o.material.name.endsWith('body')) o.visible = false; if (!coat.parent && o.isSkinnedMesh && o.material.name.endsWith('body')) coat.userData.home = o })
          const { home } = coat.userData
          home.parent.add(coat)
          coat.position.copy(home.position), coat.quaternion.copy(home.quaternion), coat.scale.copy(home.scale)
          state.coat = 0.045
        }).catch(() => {})
      return api
    },
    /** The walls have gone, and the picture has its colour again: the light on the resting face goes down to meet it. */
    away() {
      calm.value = 0.1
    },
    fade(opacity) {
      state.faded = opacity < 1
      state.shown = opacity
      model.traverse((m) => {
        if (!m.isMesh) return
        if (m.material.name === 'lens') return void (m.material.opacity = 0.09 * opacity) // glass stays glass
        m.material.transparent = opacity < 1 || m.material.name.endsWith('opacity')
        m.material.opacity = opacity
        m.castShadow = opacity >= 0.6 && !m.userData.fluff && !m.userData.card
      })
      return api
    },
    dispose() {
      state.gone = true
      mixer.stopAllAction()
      mixer.uncacheRoot(model)
      painted.splice(0).forEach(unwear)
      aura?.material.dispose()
      crust?.geometry.dispose()
      crust?.material.dispose()
      model.traverse((m) => m.skeleton?.dispose())
      model.traverse((m) => m.isMesh && (m.material.name === 'coat' && m.material.map.dispose(), m.material.dispose()))
      model.traverse((m) => m.userData.hung && m.isSkinnedMesh && m.geometry.dispose())
    },
  }
  return pose('stand')
}
