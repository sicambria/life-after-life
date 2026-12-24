import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { glb } from './store.js'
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
  const want = [...new Set(faces)]
  await Promise.all([...new Set(want.map(sexOf))].map(async (sex) => (clips[sex] = await (making[sex] ??= prepare(sex)))))
  await Promise.all(want.map(async (face) => {
    const { scene } = await glb('cast/' + face)
    if (ready.has(face)) return
    scene.traverse((o) => {
      if (!o.material?.map) return
      o.material.map.userData.face = face
      if (o.material.name.endsWith('head')) ivory(o.material.map)
    })
    if (/Child/.test(face)) youthen(scene)
    ready.set(face, scene)
  }))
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
  // One direction at a time: a square brush is a row of brushes.
  const sweep = (from, pick) => {
    for (const [step, len, lines, next] of [[1, n, m, n], [n, m, n, 1]]) {
      const to = new Uint8Array(from.length)
      for (let l = 0; l < lines; l++)
        for (let i = 0; i < len; i++) {
          let v = from[l * next + i * step]
          for (let k = max(0, i - r); k <= min(len - 1, i + r); k++) v = pick(v, from[l * next + k * step])
          to[l * next + i * step] = v
        }
      from = to
    }
    return from
  }
  const was = Uint8Array.from({ length: n * m }, (_, i) => d[i * 4 + 1]),
    full = sweep(sweep(was, max), min)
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
function youthen(scene) {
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
        wide[i] = max(wide[i], k)
      }
      const nose = Math.exp(-((p.x / 0.013) ** 2) - ((p.y - high + 0.032) / 0.015) ** 2) * T.MathUtils.smoothstep(p.z, front, front + 0.02)
      by.y += p.y > high ? (p.y - high) * 0.1 : (p.y - high) * -0.12 * chin
      by.x += -p.x * 0.09 * jaw
      by.z -= 0.007 * nose + 0.004 * jaw
      p.add(by).applyMatrix4(back)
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
const tone = (text) => (/!/.test(text) ? ['talk_lively', 'talk_open'] : /…/.test(text) ? ['talk_quiet', 'talk_warm'] : /\?/.test(text) ? ['talk_open', 'talk_warm'] : ['talk_warm', 'talk_open'])

let glow, under, shade
/** A soft shadow, deepest between the feet. */
function footing() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  for (const [x, y, r, k] of [[64, 64, 62, 0.55], [51, 66, 26, 0.65], [77, 66, 26, 0.65]]) {
    const soft = g.createRadialGradient(x, y, 0, x, y, r)
    for (let i = 0; i <= 10; i++) soft.addColorStop(i / 10, `rgba(14,10,12,${(k * (0.5 + 0.5 * cos((PI * i) / 10))).toFixed(3)})`)
    g.fillStyle = soft
    g.fillRect(0, 0, 128, 128)
  }
  return new T.CanvasTexture(c)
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
uniform sampler2D scalp;varying vec3 vHair;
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
 bool eye=vMapUv.x>.2&&vMapUv.x<.36&&vMapUv.y>.86,mouth=vMapUv.x<.15&&vMapUv.y>.63;
 if(mouth)hair=0.;
`
// A headscarf or a hood is cloth, and is left as it was made.
const scarf = new Set(['Female_Child_02', 'Male_Adult_18'])
const curly = new Set(['Male_Adult_12', 'Male_Child_02', 'Business_Male_05'])
// The light a guide carries falls from one side, so that a face keeps its shape and cloth its folds.
const SIDE = 'smoothstep(-.35,1.,dot(normal,normalize(vec3(-.5,.55,.67))))'
const LANTERN = `(.22+1.15*${SIDE})`
// Open sky lights a body evenly from everywhere, which flattens it. Around a guide it, too, comes more from that side;
// a dark face loses less of it than a white coat.
const FORM = `reflectedLight.indirectDiffuse*=mix(mix(.85,.45,smoothstep(.02,.4,dot(diffuseColor.rgb,vec3(.3,.59,.11)))),1.12,${SIDE});`
function groom(m, texture, box, { id, shell = 0, spirit = false, calm }) {
  const own = { calm, scalp: { value: scalp(texture).map }, crown: { value: new T.Vector4((box.min.x + box.max.x) / 2, box.max.y, ease(box.min.z, box.max.z, 0.45), 0.36 / (box.max.y - box.min.y)) }, shell: { value: shell } }
  m.defines = { ...m.defines, CURLY: curly.has(id) ? '1.' : '0.', BARE: scarf.has(id) ? 0 : 1, LAYER: shell ? 1 : 0 }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, own)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec4 crown;uniform float shell;varying vec3 vHair;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vHair=(position-crown.xyz)*crown.w;transformed+=objectNormal*shell/crown.w;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float shell,calm;' + NOISE)
      .replace(
        '#include <map_fragment>',
        '#include <map_fragment>' + HEAD + `
 diffuseColor.rgb*=mix(1.,.55+.95*streak,hair*.85);
 if(eye)diffuseColor.rgb*=.74;
#if LAYER
 diffuseColor.a*=smoothstep(.86,1.,hair)*mix(smoothstep(.42+shell*48.,.62+shell*48.,tuft(lie+shell*9.,95.,fine*.86)),
  // From there on it is only softness, and none at the very edge, where three thin layers would draw three outlines.
  (.4-shell*60.)*smoothstep(.12,.6,abs(dot(normalize(vNormal),normalize(vViewPosition)))),smoothstep(4.,9.,fine*.86))*.85;
 if(diffuseColor.a<.02)discard;
#endif`,
      )
      // A lamp close overhead bleaches a head long before it bleaches a room: past a point, more light adds less.
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
 {float most=max(reflectedLight.directDiffuse.r,max(reflectedLight.directDiffuse.g,reflectedLight.directDiffuse.b));if(!eye)reflectedLight.directSpecular*=.6-.15*hair;reflectedLight.directDiffuse*=most>.45?(.45+(most-.45)/(1.+1.6*(most-.45)))/most:1.;}
 ${spirit ? FORM : ''}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=eye?.1:mix(roughnessFactor,(CURLY>.5?.78:.5)+.2*thread,hair);')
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
  // A window's worth of light in each eye.
  if(eye)totalEmissiveRadiance+=vec3(.5)*pow(max(0.,dot(reflect(-to,normalize(vNormal)),normalize(vec3(-.32,.5,.8)))),260.);
  ${spirit ? `totalEmissiveRadiance+=diffuseColor.rgb*mix(.62,.16,smoothstep(.02,.4,dot(diffuseColor.rgb,vec3(.3,.59,.11))))*${LANTERN};` : ''}
  // Rest is seen, whatever lamp it lies under.
  totalEmissiveRadiance+=diffuseColor.rgb*calm*(.35+.65*${LANTERN});
 }`,
      )
  }
  m.customProgramCacheKey = () => 'groomed' + spirit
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
const ageTexture = (...a) => finishNow(paintAge(...a))
function* paintAge(texture, kind, silver, years) {
  const key = texture.uuid + kind + silver + years
  if (aged.has(key)) return aged.get(key)
  const n = 1024,
    canvas = (w = n) => Object.assign(document.createElement('canvas'), { width: w, height: w })
  const c = canvas(),
    g = c.getContext('2d', { willReadFrequently: true })
  g.drawImage(texture.image, 0, 0, n, n)
  yield 'age'
  if (silver) {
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
      gain = clamp(70 / (mean + 20), 0.8, 2.2)
    for (let i = 0; i < d.length; i += 4) {
      if ((i & 0x1ffff) === 0) yield 'age'
      const a = hair(i / 4) * silver
      if (a < 0.01) continue
      const v = clamp(158 + (lum(i) - mean) * gain, 40, 235)
      d[i] = ease(d[i], v * 1.01, a)
      d[i + 1] = ease(d[i + 1], v, a)
      d[i + 2] = ease(d[i + 2], v * 0.98, a)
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
      line(2.2, 0.6, 1.3, x(20), 156, x(34), 164, x(49), 155) // under the eyes
      line(4.5, 0.32, 2.6, x(20), 159, x(35), 170, x(50), 158)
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
export function* paintAhead({ face, silver = 0, years = 0 } = {}) {
  if (!silver && !years) return
  const maps = []
  ready.get(face)?.traverse((o) => {
    const kind = o.material?.name.split('_').pop()
    if (o.isMesh && o.material.map && (kind === 'head' || kind === 'opacity')) maps.push([o.material.map, kind])
  })
  for (const [map, kind] of maps) yield* paintAge(map, kind, silver, years)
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
export function figure({ face, skin = 'Honey', style = 'Short', tint, silver = 0, years = 0, height, spirit = false, turns = false, manner = {} } = {}) {
  const id = ready.has(face) ? face : faceFor(skin, style),
    source = ready.get(id) ?? ready.values().next().value,
    set = clips[sexOf(id)] ?? Object.values(clips)[0]
  const root = new T.Group(),
    body = new T.Group(),
    model = clone(source)
  root.userData.person = true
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
      // Hair cards: sorted after the head, cut where empty, greyed for age.
      m.alphaTest = 0.02
      m.depthWrite = false
      o.renderOrder = 2
    } else if (tint && kind !== 'glasses') m.color.set(tint)
    if ((silver || years) && m.map && (kind === 'head' || kind === 'opacity')) {
      m.map = ageTexture(m.map, kind, silver, years)
      worn.set(m.map, (worn.get(m.map) ?? 0) + 1)
      painted.push(m.map)
    }
    if (spirit) {
      // A faint warmth from within; the outline is left to the light around it.
      if (kind !== 'head') {
        m.onBeforeCompile = (s) => (s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + FORM).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float rim=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.);totalEmissiveRadiance+=diffuseColor.rgb*(.15*' + LANTERN + '+rim*vec3(.13,.09,.05));'))
        m.customProgramCacheKey = () => 'spirit'
      }
      o.castShadow = false
    }
    if (kind === 'head' && m.map) {
      const sheet = o.material === m ? sheets.get(m) : null
      o.geometry.computeBoundingBox()
      const box = o.geometry.boundingBox
      groom(m, sheet, box, { id, spirit, calm })
      // Loose hairs stand off the head in three thin layers, so its outline is hair and not a shell.
      for (const far of scarf.has(id) ? [] : curly.has(id) ? [0.0015, 0.003, 0.005] : [0.0014, 0.0028, 0.0045]) {
        const fluff = new T.SkinnedMesh(o.geometry, m.clone())
        fluff.material.name = 'fluff_opacity'
        fluff.material.transparent = true
        fluff.material.depthWrite = false
        groom(fluff.material, sheet, box, { id, spirit, calm, shell: far })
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
    crown = young < 0 ? 1 : 1.2 + 0.07 * young
  if (young >= 0) {
    bones.Head.scale.setScalar(crown)
    for (const s of ['L_', 'R_']) {
      bones[s + 'Clavicle'].scale.setScalar(0.93 - 0.03 * young)
      bones[s + 'Thigh'].scale.setScalar(0.94 - 0.04 * young)
    }
  }
  model.updateMatrixWorld(true)
  if (height) {
    // Shorter legs bring the hips down once the clips play, so what they lose is counted here.
    const short = young < 0 ? 0 : (0.06 + 0.04 * young) * 0.72,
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
  if (spirit) {
    aura = new T.Sprite(new T.SpriteMaterial({ map: halo(), transparent: true, blending: T.AdditiveBlending, depthWrite: false }))
    // It glows behind the person: halfway through the body it would lie as a veil over the face and one leg.
    aura.material.onBeforeCompile = (s) => (s.vertexShader = s.vertexShader.replace('gl_Position = projectionMatrix * mvPosition;', 'gl_Position=projectionMatrix*mvPosition;vec4 behind=projectionMatrix*(mvPosition-vec4(0.,0.,.7,0.));gl_Position.z=behind.z/behind.w*gl_Position.w;'))
    aura.position.y = 1.15
    aura.scale.set(2.3, 2.9, 1)
    root.add(aura)
    // Where the feet meet the ground, the light is less. Without it a person seems cut out and laid on the picture.
    ground = new T.Mesh((under ??= new T.PlaneGeometry(1, 1).rotateX(-PI / 2)), (shade ??= new T.MeshBasicMaterial({ map: footing(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 })))
    ground.scale.set(0.95, 1, 0.8)
    ground.position.y = 0.012
    ground.renderOrder = 1
    root.add(ground)
  }
  const state = { pose: 'stand', gesture: 'rest', nod: 0, beat: 0, smile: spirit ? 0.35 : 0, worry: 0, lids: 0, asleep: false, still: false, phase: (id.length * 7.3 + (tint ?? 0) * 1e-6) % 6, blink: 2, look: [0, 0], speech: null, walking: false, arm: 0, twist: 0, ways: null, way: 0, turning: false, last: 0, acts: [], kept: false, sway: 1 }
  // Everything moved here by hand is put back before the clips move on.
  const clean = new Map(['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', ...['L_', 'R_'].flatMap((s) => ['Thigh', 'Calf', 'Foot', 'Clavicle', 'UpperArm', 'Forearm', 'Hand'].map((n) => s + n))].map((n) => bones[n]).filter(Boolean).map((b) => [b, b.quaternion.clone()])),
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
  const hands = { L: { kind: null, w: 0, place: null }, R: { kind: null, w: 0, place: null } }
  /** What each hand is asked to do at this moment of the line, if anything. */
  function asked(side) {
    if (state.near2 && state.gesture === 'reach' && side === 'R') return state.near2
    const said = state.speech?.at() ?? -1
    let found = null
    for (const a of state.acts) if (a.side === side && ((said >= a.from && said < a.to) || (a.keep && (state.kept || said >= a.from)))) found = a
    if (found?.keep) state.kept = true
    return found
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
      if (h.act.kind === 'heart') goal.addScaledVector(ahead2, 0.09 * s * sin(PI * k)) // round the body, not through it
      reach(arm, fore, hand, goal, aside)
      lay(side, toward, palm, k)
    }
  }
  // ---------- rising from a seat, and sitting down again ----------
  // The feet stay where they are, the back bends over them, and the hips follow.
  let chair = null
  const soles = { L: V(), R: V() }
  function risen(dt, far) {
    const said = state.speech?.at() ?? (state.heard ? 1 : 0)
    if (!chair) {
      if (!(state.pose === 'sit' && seat && far > 0.75 && far < 2.4) || (manner.rise === 'end' ? said < 0.6 : !state.speech && far > 1.9)) return
      root.updateMatrixWorld(true)
      chair = { seat, at: body.position.clone(), up: 0 }
      let z = 0
      for (const n of ['L', 'R']) (z += root.worldToLocal(spot(bones[n + '_Foot'])).z / 2), spot2(bones[n + '_Foot'], soles[n])
      chair.out = z + 0.015
      chair.wanted = true
      seat = null
      state.pose = 'stand'
      play('low', legs.idle, 1.5, state.phase)
      if (state.ways) state.now = null
      else play('up', upper('idle'), 1.5, state.phase)
    }
    // Whoever stood up to greet someone sits down again once they have gone their way.
    if (chair.wanted && chair.up === 1 && far > 3.1 && !state.speech) chair.wanted = false
    if (!chair.wanted && !chair.down && chair.up === 1 && Math.abs(body.rotation.y) < 0.09) {
      chair.down = true
      state.turning = false
      play('low', legs[BASE.sit], 1.6, state.phase)
      play('up', set.sit.rest, 1.6, state.phase)
    }
    chair.up = clamp(chair.up + (chair.down ? -dt / 1.6 : dt / 1.5), 0, 1)
    if (chair.down) body.rotation.y *= max(0, 1 - dt * 5)
    const u = chair.up
    body.position.set(chair.at.x * (1 - u), chair.at.y * (1 - T.MathUtils.smoothstep(u, 0.1, 0.8)), ease(chair.at.z, chair.out, T.MathUtils.smoothstep(u, 0, 0.82)))
    if (chair.down && u === 0) {
      state.pose = 'sit'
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
    for (const n of ['L', 'R']) reach(bones[n + '_Thigh'], bones[n + '_Calf'], bones[n + '_Foot'], goal.copy(soles[n]).lerp(spot2(bones[n + '_Foot'], f1), settle), V(1, 0, 0).transformDirection(root.matrixWorld))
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
  let seat = null
  const ray = new T.Raycaster()
  /** Sit on what is really there. `place` is the scene; call it once the person and the furniture are both in it. */
  function fit(place) {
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
    const knee = root.worldToLocal(spot(bones.L_Calf)).z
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
    const s = root.scale.y
    seat = { up: clamp(high / s - low - 0.012, -0.25, 0.3), board: board && { y: board.y / s, z: board.z / s } }
    body.position.y = seat.up
    return api
  }
  const TIPS = ['Finger02', 'Finger12', 'Finger22', 'Finger32', 'Finger42', 'Hand']
  function touch() {
    root.updateMatrixWorld(true)
    const s = root.scale.y
    for (const side of ['L_', 'R_']) {
      const thigh = bones[side + 'Thigh'], calf = bones[side + 'Calf'], foot = bones[side + 'Foot']
      if (Math.abs(seat.up) > 0.004) {
        // The hips moved with the seat; the soles stay where the clip put them, or hang if the floor is too far.
        const to = spot(foot)
        to.y -= min(seat.up, 0.05) * s
        reach(thigh, calf, foot, to, V(1, 0, 0).transformDirection(root.matrixWorld))
      }
      const upperArm = bones[side + 'UpperArm'], fore = bones[side + 'Forearm'], hand = bones[side + 'Hand'],
        wrist = root.worldToLocal(spot(hand)),
        elbow = root.worldToLocal(spot(fore))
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
      // On the lap: above the thigh, never in it.
      const hip = root.worldToLocal(spot(thigh)), knee = root.worldToLocal(spot(calf))
      for (const n of TIPS) {
        const b = bones[side + n]
        if (!b) continue
        const t = root.worldToLocal(spot(b)),
          k = (t.z - hip.z) / (knee.z - hip.z || 1)
        if (k < 0.1 || k > 1.05 || Math.abs(t.x - ease(hip.x, knee.x, k)) > 0.075) continue
        const top = ease(hip.y, knee.y, k) + ease(0.088, 0.062, k)
        if (t.y < top && t.y > top - 0.2) lift = max(lift, top - t.y)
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
  // Standing is never still: the weight goes from one foot to the other, and the feet stay where they are.
  function stand(t) {
    const go = sin(t * 0.43) + 0.35 * sin(t * 0.97 + 1),
      s = clamp(go * 1.3, -1, 1) * (spirit ? 0.6 : 1) * state.sway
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
    seat = null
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
  function update(time, eye, dt = 0.016) {
    const t = time + state.phase,
      k = min(1, dt * 5)
    state.dt = dt
    restore()
    root.getWorldPosition(f1)
    const away = eye ? Math.hypot(eye.x - f1.x, eye.z - f1.z) : 9
    if (manner.rise && !state.still) risen(dt, away)
    if (!state.still) {
      speakOn()
      blend(dt)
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
    const sight = busy ? (state.task ??= V(...manner.busy)) : eye
    if (sight && !state.asleep && !state.walking && state.pose !== 'lie') {
      const local = root.worldToLocal(sight.clone()),
        head = root.worldToLocal(bones.Head.getWorldPosition(V()))
      const a = Math.atan2(local.x - head.x, local.z - head.z),
        far = Math.hypot(local.x - head.x, local.z - head.z)
      if (turns && upright && !busy && !(chair && !chair.wanted) && far < 3.4 && far > 0.3) home = a
      const left = wrap(a - body.rotation.y)
      if (Math.abs(left) < (turns ? 2.4 : 1.75) && far < 6) {
        yaw = clamp(left, -1.15, 1.15)
        pitch = clamp(-Math.atan2(local.y - head.y - 0.06, far), -0.5, 0.5)
        met = true
        // Nobody holds another's eyes through a whole thought.
        if (state.speech && sin(t * 0.9) + sin(t * 0.53 + 2) > 1.35) (yaw += 0.26), (pitch += 0.1)
      }
    }
    if (upright && turns) {
      const left = wrap(home - body.rotation.y)
      if (Math.abs(left) > (chair && !chair.wanted ? 0.08 : state.speech ? 0.4 : 0.8)) state.turning = true
      else if (Math.abs(left) < 0.06) state.turning = false
      if (state.turning) body.rotation.y += clamp(left * 2.6, -1.5, 1.5) * dt
      play('low', legs[state.turning ? 'walk' : 'idle'], 0.35)
    }
    if (!state.still && state.pose !== 'lie') {
      state.twist = ease(state.twist, clamp(yaw * 0.3, -0.3, 0.3), k * 0.35)
      const air = sin(t * (state.speech ? 2.1 : 1.5))
      turn(bones.Spine1, state.twist * 0.5, 0)
      turn(bones.Spine2, state.twist * 0.5, -0.014 * air)
      turn(bones.L_Clavicle, 0, 0, 0.016 * air)
      turn(bones.R_Clavicle, 0, 0, -0.016 * air)
      // In a chair the weight moves too, and whoever speaks to someone comes a little toward them.
      if (sitting()) {
        state.toward = ease(state.toward ?? 0, state.speech ? 1 : 0, k * 0.25)
        turn(bones.Spine1, 0, 0.09 * state.toward + 0.012 * sin(t * 0.37), 0.022 * sin(t * 0.29 + 1))
      }
      // A hand laid on something farther than the arm is long brings the back with it.
      let lean = 0
      for (const n of ['L', 'R']) {
        const { act, w } = hands[n]
        if (act?.kind !== 'hold' || w < 0.01) continue
        const far = bones[n + '_UpperArm'].getWorldPosition(f1).distanceTo(act.place) - 0.5 * root.scale.y
        state.stretch = max(state.stretch ?? 0, clamp(far / 0.27, 0, 0.9))
        lean = max(lean, T.MathUtils.smootherstep(w, 0, 1) * state.stretch)
        toward.copy(act.place).sub(f1)
      }
      if (lean > 0.001) {
        toward.setY(0).normalize()
        aside.crossVectors(UP, toward)
        for (const n of ['Spine1', 'Spine2']) swing(bones[n], full.setFromAxisAngle(aside, lean * 0.5))
      }
    }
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
      const now = facing()
      ty = clamp(yaw - Math.atan2(now.x, now.z), -1.2, 1.2)
      tp = clamp(pitch + Math.asin(clamp(now.y, -1, 1)), -0.7, 0.7)
      // A tilt of the head is kept, a lean of it is not: eyes meet nearly level.
      const crown = above.clone().applyQuaternion(bones.Head.getWorldQuaternion(pq)).applyQuaternion(root.getWorldQuaternion(rq).multiply(yq.setFromAxisAngle(UP, body.rotation.y)).invert())
      level = clamp(-Math.atan2(-(crown.x * now.z - crown.z * now.x), crown.y) * 0.7, -0.5, 0.5)
    }
    state.level = ease(state.level ?? 0, level, k * 0.6)
    if (state.still && state.pose !== 'lie') {
      // At rest the head settles forward, whatever the last gesture was.
      root.getWorldQuaternion(rq).invert()
      const now = ahead.clone().applyQuaternion(bones.Head.getWorldQuaternion(pq)).applyQuaternion(rq)
      state.look = [-Math.atan2(now.x, now.z) * 1.2, Math.asin(clamp(now.y, -1, 1)) + 0.12]
      state.level = state.tilt ?? 0
    } else {
      state.look[0] = ease(state.look[0], ty, k * 0.6)
      state.look[1] = ease(state.look[1], tp, k * 0.6)
    }
    state.nod = max(0, state.nod - dt * 1.1)
    const nod = state.nod * 0.16 * max(0, sin((1 - state.nod) * 9)),
      bow = state.bow ?? 0
    if (state.pose === 'lie' && !state.asleep && eye) {
      // From a pillow, only the head turns, and only as far as is comfortable.
      root.getWorldQuaternion(rq).invert()
      const now = ahead.clone().applyQuaternion(bones.Head.getWorldQuaternion(pq)).applyQuaternion(rq),
        to = root.worldToLocal(eye.clone()).sub(root.worldToLocal(bones.Head.getWorldPosition(V()))).normalize(),
        swing = new T.Quaternion().setFromUnitVectors(now, to),
        part = Math.min(1, 0.75 / Math.max(0.001, now.angleTo(to)))
      state.pillow = ease(state.pillow ?? 0, part, k * 0.4)
      e.setFromQuaternion(new T.Quaternion().slerp(swing, state.pillow), 'YXZ')
      const { x, y, z } = e
      turn(bones.Neck, y * 0.4, x * 0.4, z * 0.4)
      turn(bones.Head, y * 0.6, x * 0.6, z * 0.6)
      // Speech from a pillow still moves: a slow roll away and back, and a little lift at the start of a thought.
      state.stir = ease(state.stir ?? 0, state.speech ? 1 : 0, k * 0.4)
      turn(bones.Head, state.stir * 0.13 * sin(t * 0.8) * sin(t * 0.31 + 1), -state.stir * 0.06 * max(0, sin(t * 1.3)), state.stir * 0.06 * sin(t * 0.6))
    }
    turn(bones.Neck, state.look[0] * 0.38, state.look[1] * 0.38 + bow * 0.5, state.level * 0.4)
    // A small dip of the head where the sentence rests.
    state.beat = max(0, state.beat - dt * 2.2)
    turn(bones.Head, state.look[0] * 0.42, state.look[1] * 0.42 + nod + 0.075 * sin(state.beat * PI) + bow * 0.5, state.level * 0.6 + (state.speech ? 0.035 * sin(t * 0.8) : 0))
    state.arm = ease(state.arm, state.gesture === 'reach' ? 1 : 0, k * 0.45)
    if (state.arm > 0.01 && !state.near2) {
      turn(bones.R_UpperArm, 0, -0.75 * state.arm)
      turn(bones.R_Forearm, 0, -0.5 * state.arm)
    }
    // Whoever lies awake, or was awake, has both hands on the blanket, over the waist. Twice in what is said, the hand on
    // the listener's side lifts, opens, and lies down again. Last, because the shoulders hang from the neck.
    if (state.woke) {
      const said = state.speech?.at() ?? -1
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
      const close = eye.distanceToSquared(root.position) < 20
      for (const [, f] of locks) f.visible = close
    }
    if (seat) touch()
    else if (upright && !state.turning) stand(t)
    gesture2(dt)
    // Lids: a blink every few seconds; closed and quiet in sleep and in rest.
    state.blink -= dt
    if (state.blink < -0.16) state.blink = 2.2 + 2.6 * (0.5 + 0.5 * sin(t * 12.9898))
    // Awake, the lids rest a little over the eye, and a little more while someone speaks: a kind look, not a stare.
    state.ease = ease(state.ease ?? 0.08, state.speech ? 0.17 : 0.08, k * 0.4)
    const lid = state.lids > 0.5 ? 1 : state.blink >= 0 ? state.ease : max(state.ease, sin(clamp(-state.blink / 0.16, 0, 1) * PI))
    shape('AK_09_EyeBlinkLeft', lid)
    shape('AK_10_EyeBlinkRight', lid)
    if (!state.asleep) {
      const dart = 0.05 * sin(Math.floor(t * 0.9) * 5.1),
        x = clamp((ty - state.look[0] * 0.8) * 1.4 + dart, -0.85, 0.85),
        y = clamp((tp - state.look[1] * 0.8) * 1.5, -0.6, 0.6)
      shape('AK_15_EyeLookOutLeft', max(0, x))
      shape('AK_14_EyeLookInRight', max(0, x))
      shape('AK_13_EyeLookInLeft', max(0, -x))
      shape('AK_16_EyeLookOutRight', max(0, -x))
      shape('AK_11_EyeLookDownLeft', max(0, y))
      shape('AK_12_EyeLookDownRight', max(0, y))
      shape('AK_17_EyeLookUpLeft', max(0, -y))
      shape('AK_18_EyeLookUpRight', max(0, -y))
    }
    shape('AK_44_MouthSmileLeft', state.smile * 0.55)
    shape('AK_45_MouthSmileRight', state.smile * 0.5)
    shape('AK_07_CheekSquintLeft', state.smile * 0.35)
    shape('AK_08_CheekSquintRight', state.smile * 0.35)
    shape('AK_03_BrowInnerUp', state.worry * 0.8 + (state.speech ? 0.12 + 0.12 * sin(t * 1.9) : 0))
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
        state.heard = true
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
    if (aura) aura.material.opacity = 0.75 + 0.12 * sin(t * 1.1)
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
    gesture(name, place) {
      state.gesture = name
      if (name === 'reach' && place && !state.near2) state.near2 = { kind: 'hold', side: 'R', place: place.clone() }
      if (name === 'talk' || name === 'offer') state.ways ?? talking(['talk_open', 'talk_warm'])
      else if (state.pose !== 'lie') hush(name === 'wave' || name === 'listen' ? name : 'idle')
      return api
    },
    /** Lip shapes for `text`, paced by `at()` which returns 0..1, or null when the voice has ended. */
    speak(text, at) {
      state.speech = { text: text.toLowerCase(), at }
      state.last = 0
      state.acts = []
      state.kept = false
      let way = null
      for (const [words, kind, place, chosen] of manner.says ?? []) {
        const i = text.search(words)
        if (i < 0) continue
        if (kind === 'still') way = ['idle']
        else if (kind === 'quiet') way = ['talk_quiet']
        else {
          // The nearer hand, unless one is named.
          const side = chosen ?? (place && root.worldToLocal(f1.set(...place)).applyAxisAngle(UP, -body.rotation.y).x > 0 ? 'L' : 'R')
          // From the words that ask for it to the end of their sentence.
          const end = text.slice(i).search(/[.!?…](\s|$)/)
          state.acts.push({ kind, side, keep: kind === 'hold', place: place && V(...place), from: max(0, i / text.length - 0.05), to: max(i / text.length + 0.2, end < 0 ? 1 : (i + end) / text.length + 0.04) })
        }
      }
      if (state.pose !== 'lie') talking(way ?? tone(text))
      state.gesture = 'talk'
      return api
    },
    walk(on) {
      if (on !== state.walking) {
        play('low', legs[on ? 'walk' : BASE[state.pose]], 0.35)
        if (on || !state.ways) play('up', upper(on ? 'walk' : 'idle'), 0.35)
      }
      state.walking = on
      return api
    },
    nod() {
      state.nod = 1
      return api
    },
    smile(v = 1) {
      state.smile = v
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
      calm.value = 0.14
      return api
    },
    fade(opacity) {
      model.traverse((m) => {
        if (!m.isMesh) return
        m.material.transparent = opacity < 1 || m.material.name.endsWith('opacity')
        m.material.opacity = opacity
        m.castShadow = opacity >= 0.6 && !m.userData.fluff
      })
      return api
    },
    dispose() {
      mixer.stopAllAction()
      mixer.uncacheRoot(model)
      painted.splice(0).forEach(unwear)
      aura?.material.dispose()
      model.traverse((m) => m.skeleton?.dispose())
      model.traverse((m) => m.isMesh && m.material.dispose())
    },
  }
  return pose('stand')
}
