import * as T from 'three'
import { alsoHush } from '../learn/conversation.js'
import { waiting } from '../shared/waiting.js'
import { loudness, scape } from '../shared/scape.js'
import { t } from '../shared/locale.js'
import { bare } from '../shared/touch.js'
import { clip } from '../shared/voice.js'
import { renamed } from './presets.js'
import { idOf, lifeFor, memory, sentences } from './evenings.js'
import { chairs } from './turns.js'
import './chair.css'

// [INVENTED] One evening of the life that was lived, met again from the chair of whoever was on its other side.
// Nothing is judged and nothing is asked: the room shows what it was like to sit there, and what was chosen that evening
// is in it. Every step is a press; without one it goes on by itself, and leaving early is a complete visit.
// Ana's kitchen is staged step by step below. Every other memory is told from evenings.js.
// All wording is † until it has been reviewed.
const { sin, cos, min, max, PI, exp } = Math
const smooth = T.MathUtils.smoothstep
// Where the view is: [x, y, z, yaw, pitch], in the kitchen of presets.js.
const SEAT = [1.95, 1.16, 1.95, 0.27, -0.06],
  STAND = [1.72, 1.6, 2.25, 0.62, -0.3],
  COUNT = [1.95, 1.18, 1.95, 0.262, -0.045, 21], // leaning on one thing, as eyes do
  CUP = [1.95, 1.16, 1.95, 0.6, -0.17, 46],
  HER = [1.95, 1.18, 1.95, 0.4, 0.0, 24],
  PUSH = [0.72, 1.64, 2.82, 0.11, -0.54, 56],
  DOOR = [-2.95, 1.6, 1.75, -1.36, -0.18]
const LENS = 56
const TAP = [0.17, 0.947, -2.645] // the middle of the stream, over the basin (fixtures.js, sink)
const RACK = [[1.25, 1.068, -2.65], [1.3, 1.068, -2.65]],
  upright = new T.Quaternion().setFromEuler(new T.Euler(0, 0, PI / 2 - 0.12))
/** Whoever sat through this evening can look at it again from the other chair. */

export function createChair({ film, make, release, lookOf, music }) {
  const ui = document.createElement('section')
  ui.id = 'chair'
  ui.tabIndex = -1
  ui.innerHTML = `<div class="chair-veil"></div>
  <header><button data-do="park"></button><button data-do="back"></button></header>
  <div class="chair-line" aria-live="polite"><b></b><span></span></div><button class="chair-act" data-do="on"></button>
  <div class="chair-card" role="group" aria-labelledby="chair-title"><small></small><h2 id="chair-title"></h2><p></p><aside></aside><div></div></div>`
  const $ = (q) => ui.querySelector(q),
    veil = $('.chair-veil'),
    line = $('.chair-line'),
    act = $('.chair-act'),
    card = $('.chair-card'),
    audio = new Audio()
  alsoHush.add(() => audio.pause())
  const cam = new T.PerspectiveCamera(LENS, 16 / 9, 0.05, 900),
    eye = new T.Vector3(), aim = new T.Vector3(), hand = new T.Vector3(), beyond = new T.Vector3(0.2, 1.05, -6)
  let visit = 0, task = null, key = '', set = null, options = {}, life, words, steps = [], at = -1, clock = 0, since = 0, hold = 0,
    from = SEAT, to = SEAT, glide = 1, turned = [0, 0], soft = false, gentle = false, bareWords = false, busy = false, closing = false, moves = {}, drag = null, endWait = () => {}

  // ---------- the room ----------
  let it, sink = false // the memory, and whether it is the kitchen with her at the sink
  /** Made while the entrant stands before it. Asking again costs nothing. */
  function expect(person, i = 0) {
    const p = lifeFor(person),
      m = memory(person, i),
      wish = JSON.stringify([p.id, i, person.turn, person.tone, person.style, person.body, document.body.classList.contains('gentle')])
    if (task && key === wish) return task
    drop()
    key = wish
    if (!m.desc) return null
    if (!(p.id === 'ana' && i === 0)) return (task = make({ ...p, id: m.key ?? p.id, scenes: [{ ...m.desc, ...m.with, things: m.desc.things ?? [], people: m.with.people.map((w) => ({ ...w, look: w.own ? w.look : lookOf(p, person) })), spawn: [m.eye[0], m.eye[2], m.eye[3]] }] }))
    const at = p.scenes[0]
    return (task = make({ ...p, scenes: [{ ...at, spawn: [SEAT[0], SEAT[2], SEAT[3]], people: [{ name: p.name, at: [0.22, -2.02], face: PI, pose: 'stand', look: lookOf(p, person), line: '' }] }] }))
  }
  function drop() {
    if (!task) return
    if (task.done) release(task.value)
    else task.cancel()
    task = null
    key = ''
  }

  // ---------- what happens ----------
  const { ana } = chairs
  const quiet = (k, s = 0.5) => ['room', 'hum', 'clock', 'fountain'].forEach((n) => scape.lower(n, (n === 'fountain' ? 1.5 * (soft ? 0.4 : 1) : 1) * k))
  const breath = (deep) => () => (scape.act('breath'), quiet(deep ? 0 : 0.22), music.swell(deep ? 0 : 0.12, 1.2), (moves.breath = clock))
  /** The evening as it was: `person` holds what was chosen in it. */
  function story(person) {
    const left = person.acted === false,
      cup = ana.cup[person.picked] ?? ana.cup.none
    return [
      { text: ana.arrive, rest: 1.6 },
      { text: left ? ana.plates.left : ana.plates.washed, begin: () => (go(COUNT, 2.6), left || (moves.plate = clock + 3)), end: () => go(SEAT, 2.2), rest: 3 },
      { press: 'Breathe in', run: breath(false) },
      { who: life.name, text: ana.pan, rest: 1.4, begin: () => (music.swell(0.2, 2), quiet(1)) },
      { text: cup, rest: 2, begin: () => (person.picked === 'leave' ? (go(HER, 2.2), (moves.drink = clock), scape.lower('fountain', 0)) : go(CUP, 2.2)), end: () => (go(SEAT, 2.2), quiet(1)) },
      { press: 'Breathe in again', run: breath(true) },
      { text: ana.still, silent: true, rest: 3.4, begin: () => (moves.still = clock) },
      { press: 'Say it to her', run: () => {} },
      { who: 'Mateo', text: ana.says, silent: true, rest: 2.6 },
      { press: 'Stand up', run: () => (go(STAND, 2.6), scape.act('cloth')) },
      { text: ana.chair, begin: () => go(PUSH, 2.4), rest: 0.6 },
      { press: 'Push the chair in', run: () => ((moves.push = clock), scape.act('strap')) },
      { text: ana.door, begin: () => (go(DOOR, 5.2), (moves.still = 0), quiet(0.7), music.swell(0.35, 5)), rest: 3, late: 4.6, door: true },
      { press: 'Leave the light on', run: () => {} },
      ...after(),
    ]
  }
  /** One question, for the entrant alone. Silence is an answer. */
  const after = () => [
    { text: it.ask, rest: 5, begin: () => (quiet(0.4), music.swell(0.3, 4), it.rest && set?.cast.at(-1)?.figure.show(' ', it.rest.map((d) => [/./, ...d]))) },
    { press: options.from ?? 'Back to the valley', run: () => finish('back'), last: true },
  ]
  /** Any other memory: its own sentences one by one, a slow lean toward what matters, and what that person wanted to do. */
  function told() {
    const lines = sentences(t(it.text)), voices = sentences(it.text)
    const says = lines.map((text, i) => ({ said: text, text: voices.length === lines.length ? voices[i] : '', rest: 1.8, begin: () => (it.shut && set?.cast.at(-1)?.figure.shut(), perform(voices.length === lines.length ? voices[i] : ''), i === 0) && it.to && setTimeout((v) => v === visit && set && go(it.to, 6 + lines.length * 5), 1600, visit) }))
    // What was done comes before the sentence that tells of it, and the room grows warmer with it.
    says.splice(it.turn ? Math.max(1, it.turn < 0 ? lines.length + it.turn : Math.min(it.turn, lines.length)) : lines.length, 0, ...(it.verb ? [{ press: it.verb, run: () => { scape.act('breath'), (moves.done = clock), it.then && go(it.then, 5), respond() }, pause: 2.6 }] : []))
    return [...says, ...after()]
  }
  /** While a sentence is said, whoever is there does what it tells: `says` of each person, and `acts` for what moves. */
  function perform(words, done) {
    if (!set || (!words && !done)) return
    if (words) for (const p of set.cast) p.says?.some(([re]) => re.test(words)) && ((p.minds = null), p.figure.show(words, p.says))
    for (const [when, { id, props, view, ...what }] of it.acts ?? []) if (when === 'done' ? done : words && when.test(words)) {
      if (view) go(view, 4)
      const th = set.things.find((t) => t.id === id)
      set.use(th ? Object.assign(Object.create(th), what) : what)
      if (props) moves.slides = props.map(([kind, x, z, dx, dz, late = 0, dy = 0]) => ({ o: nearest(kind, x, z), dx, dy, dz, from: clock + late })).filter((s) => s.o).map((s) => ({ ...s, x: s.o.position.x, y: s.o.position.y, z: s.o.position.z }))
    }
  }
  const nearest = (kind, x, z) => set.scene.children.filter((o) => o.userData.prop === kind).sort((a, b) => Math.hypot(a.position.x - x, a.position.z - z) - Math.hypot(b.position.x - x, b.position.z - z))[0]
  /** What was done is noticed: whoever sits there answers with a look, and with what belongs to that evening. */
  function respond() {
    perform('', true)
    const who = set?.cast.at(-1)?.figure
    if (!who) return
    for (const p of set.cast) if (p.name === life.name) (p.minds = null), it.does || it.shows || who !== p.figure || setTimeout(() => p.figure.show(' ', [[/./, p.pose === 'sit' ? 'lean' : 'heart'], [/./, 'fond']]), 900)
    if (it.shows) return void who.show(...it.shows)
    who.smile(0.45).nod()
    if (it.does) who.show(' ', [it.does].flat(Array.isArray(it.does[0]) ? 1 : 0).map((d) => [/./, ...d]))
  }
  function go(place, seconds) {
    if (gentle && set) {
      // With gentle motion nobody is carried through the room: a breath of dark, and one is there.
      busy = true
      const mine = visit
      return void fade(1, 420).then(() => {
        if (mine !== visit || closing) return
        from = to = place
        glide = 1
        turned = [0, 0]
        busy = false
        fade(0, 420)
      })
    }
    from = where()
    to = place
    glide = 0
    pace = seconds
  }
  let pace = 1
  const where = () => {
    const k = smooth(glide, 0, 1)
    return [0, 1, 2, 3, 4, 5].map((i) => (from[i] ?? LENS) + ((to[i] ?? LENS) - (from[i] ?? LENS)) * k)
  }

  function next() {
    steps[at]?.end?.()
    const step = steps[++at]
    if (!step) return finish('back')
    since = clock
    step.begin?.()
    const show = !!(step.text || step.said)
    act.textContent = bareWords ? t(step.press ?? 'Continue') : step.press ? bare('E · ' + t(step.press)) : ''
    act.hidden = !act.textContent
    if (!show) return void (hold = step.last ? 24 : 9) // a question is given time
    const words = step.said ?? t(step.text)
    line.classList.remove('shown')
    const mine = visit, n = at
    hold = (step.late ?? 0) + 2.4 + (step.said ?? step.text).length * 0.06 + step.rest
    setTimeout(() => {
      if (mine !== visit || n !== at) return
      const own = life.called && step.text.includes(life.own)
      $('.chair-line b').textContent = step.who ? t(step.who) : ''
      $('.chair-line span').textContent = (own ? renamed(life, words, life.called) : words) + ' †'
      line.classList.add('shown')
      // Ana's own voice belongs to Ana: whoever lived her day under another name reads the words.
      const source = !document.hidden && !own && !(life.called && step.who === life.name) && !scape.muted && loudness('voice') > 0 && clip(step.text)
      if (!source) return
      audio.src = source
      audio.volume = loudness('voice')
      audio.play().catch(() => {})
    }, step.late ? step.late * 1000 : at ? 480 : 0)
  }
  function press() {
    if (busy || !card.hidden) return
    const step = steps[at]
    if (!step || clock - since < 0.6) return
    if (step.press) step.run()
    if (step.last || busy && !set) return
    audio.pause()
    // What was done is seen before anything is asked about it.
    if (step.pause && set) return void ((act.hidden = true), line.classList.remove('shown'), (steps[at] = { pause: 0 }), (since = clock), (hold = step.pause))
    // In words alone the last line stays beside what can be done about it.
    if (!bareWords || step.press) line.classList.remove('shown')
    next()
  }
  /** Moving is standing up: from anywhere in the evening one gets to the door. */
  function up() {
    const door = sink ? steps.findIndex((s) => s.door) : steps.length - 1
    if (busy || at < 0 || at >= door || clock - since < 0.6) return
    audio.pause()
    line.classList.remove('shown')
    at = door - 1
    next()
  }

  // ---------- frame ----------
  const spot = new T.Vector3(), turn = new T.Quaternion()
  function toRack(plate, i, k) {
    if (plate.parent === set.scene) return
    const go = smooth(k, 0.45, 1), rub = k < 0.45 ? sin((PI * k) / 0.45) : 0, base = plate.userData.home ??= plate.position.clone()
    plate.parent.updateWorldMatrix(true, false)
    plate.parent.worldToLocal(spot.set(...RACK[i]))
    plate.position.set(0.03 * rub * sin(k * 40), base.y + 0.03 * smooth(k, 0, 0.12) * (1 - go), 0.02 * rub * cos(k * 40)).lerp(spot, go)
    plate.position.y += 0.12 * sin(PI * go)
    plate.quaternion.identity().slerp(plate.parent.getWorldQuaternion(turn).invert().multiply(upright), go)
    if (plate.userData.foam) plate.userData.foam.visible = k < 0.4
    if (k === 1) set.scene.attach(plate)
  }
  // Half outlines, in metres, from the end that is held.
  const FORK = [[0.005, 0], [0.0062, 0.05], [0.003, 0.12], [0.0045, 0.135], [0.0115, 0.148], [0.0115, 0.19], [0.0085, 0.19], [0.0082, 0.155], [0.0042, 0.152], [0.0038, 0.192], [0.0012, 0.192], [0.001, 0.152]],
    KNIFE = [[0.0055, 0], [0.007, 0.05], [0.0052, 0.095], [0.0095, 0.105], [0.0098, 0.17], [0.004, 0.205]]
  const steel = () => (moves.steel ??= new T.MeshStandardMaterial({ color: 0xcfd2d6, metalness: 0.9, roughness: 0.28 }))
  function cutlery(half, x) {
    const shape = new T.Shape([...half, ...half.map(([a, b]) => [-a, b]).reverse()].map(([a, b]) => new T.Vector2(a, b))),
      g = new T.ExtrudeGeometry(shape, { depth: 0.0012, bevelSize: 0.0008, bevelThickness: 0.0008, bevelSegments: 2 }),
      m = new T.Mesh(g, steel())
    m.rotation.x = -PI / 2
    m.position.set(x, 0.803, 0.96)
    m.castShadow = true
    return m
  }
  function steam([x, y, z]) {
    const m = new T.Mesh(
      new T.PlaneGeometry(0.13, 0.26),
      new T.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { time: { value: 0 } },
        vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec2 u;uniform float time;
          float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 h=fract(sin(vec4(0.,1.,57.,58.)+dot(i,vec2(1.,57.)))*43758.5);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
          void main(){float s=u.y,x=(u.x-.5+(n(vec2(s*2.4-time*.5,3.))-.5)*.5*s)*2.;
          float a=n(vec2(x*3.+4.,s*3.6-time*.85))*n(vec2(x*5.,s*6.-time*1.3)+9.);
          a*=exp(-x*x*(9.-5.*s))*smoothstep(0.,.12,s)*smoothstep(1.,.35,s);gl_FragColor=vec4(vec3(1.,.95,.86)*.9,a*.95);}`,
      }),
    )
    m.position.set(x, y + 0.2, z)
    m.renderOrder = 20
    return (moves.steam = m)
  }
  function water() {
    const m = new T.Mesh(new T.CylinderGeometry(0.0055, 0.0042, 0.355, 10), new T.MeshPhysicalMaterial({ color: 0xeaf4fa, roughness: 0.05, transparent: true, opacity: 0.55 }))
    m.position.set(...TAP)
    return (moves.water = m)
  }
  /** The room as it is before the first word: one plate is dry already, the cup where it was put, and a place laid. */
  function dress(person) {
    const thing = (id) => set.things.find((th) => th.id === id)
    const { loose } = thing('plates').group.userData,
      cup = thing('cup')
    toRack(loose[0], 0, 1)
    moves.loose = loose[1]
    if (person.picked === 'act') {
      cup.group.position.set(1.05, 0.8, 0.85)
      cup.group.rotation.y += PI
    } else if (person.picked === 'leave') cup.group.position.set(-0.02, 0.95, -2.36)
    cup.home.copy(cup.group.position)
    moves.cup = cup.group
    moves.cupAt = cup.group.position.clone()
    // His place, laid before anyone else's and still clean.
    const laid = loose[1].clone()
    laid.position.set(0.4, 0.803, 0.86)
    laid.quaternion.identity()
    laid.traverse((o) => {
      if (!o.isMesh) return
      o.material = o.material.clone()
      o.material.color.set(0xf6efe2)
      o.castShadow = o.receiveShadow = true
    })
    set.scene.add(laid, cutlery(FORK, 0.235), cutlery(KNIFE, 0.565), steam(cup.group.position), water())
    set.cast[0].figure.hands('before')
    moves.seat = set.scene.children.filter((o) => o.userData.prop === 'seat').sort((a, b) => a.position.distanceTo(spot.set(0.4, 0, 1.5)) - b.position.distanceTo(spot.set(0.4, 0, 1.5)))[0]
    if (moves.seat) moves.seat.position.z += 0.28 // drawn out for him, and nobody came to sit
    moves.seatZ = moves.seat?.position.z
    // She sees her hands, and not who is behind her.
    const { figure } = set.cast[0], see = figure.update
    figure.update = (time, _, dt) => see(time, beyond, dt)
    moves.her = figure
    set.fill.intensity = 0.25
    set.fill.position.set(1.2, 1.7, 1.2)
  }
  function wash() {
    const still = moves.still || (moves.drink && clock - moves.drink < 8.5 && at < 6)
    // The hand goes round on the plate, and rests on the rim while there is no water.
    const k = still ? 0 : 1
    moves.k = (moves.k ?? 1) + (k - (moves.k ?? 1)) * 0.06
    // Three swallows: the hand goes to the cup, brings it up, and sets it down again where it was.
    const d = moves.drink ? clock - moves.drink : 99,
      up = d < 9 ? smooth(d, 1.3, 2.6) * (1 - smooth(d, 6.2, 7.5)) : 0,
      there = d < 9 ? smooth(d, 0.1, 1.1) * (1 - smooth(d, 7.7, 8.8)) : 0
    if (d < 9) {
      const { x, y, z } = moves.cupAt
      moves.cup.position.set(x + (0.2 - x) * up, y + (1.36 - y) * up + 0.012 * up * max(0, sin((d - 2.6) * 1.75)), z + (-2.3 - z) * up)
      moves.steam.visible = up < 0.05
    }
    hand.set(0.27 + 0.05 * moves.k * sin(clock * 3.1), 0.99 + 0.012 * moves.k * sin(clock * 6.2), -2.43 + 0.04 * moves.k * cos(clock * 3.1))
    if (there) hand.lerp(spot.copy(moves.cup.position).add({ x: 0.05, y: 0.05, z: 0.03 }), there)
    moves.her.tend(hand)
    const drink = moves.drink ? smooth(clock - moves.drink, 0.4, 2) * (1 - smooth(clock - moves.drink, 6, 8)) : 0
    moves.her.root.position.y = -0.018 * drink
    if (moves.plate) toRack(moves.loose, 1, min(1, max(0, clock - moves.plate) / 3.2))
    moves.water.scale.set(moves.k, 1, moves.k)
    moves.water.visible = moves.k > 0.05
    moves.steam.material.uniforms.time.value = gentle ? clock * 0.4 : clock
    moves.steam.rotation.y = Math.atan2(eye.x - moves.steam.position.x, eye.z - moves.steam.position.z)
    if (moves.push && moves.seat) moves.seat.position.z = moves.seatZ - 0.34 * smooth(clock - moves.push, 0.1, 1.5)
  }
  function render(renderer, dt, light) {
    const away = document.hidden || !!document.querySelector('dialog[open]')
    if (away) return
    clock += dt
    if (moves.done && set) {
      const k = 1 + 1.1 * smooth(clock - moves.done, 0, 4)
      moves.lit ??= [set.hemi, ...set.lamps].map((l) => [l, l.intensity])
      for (const [l, was] of moves.lit) l.intensity = was * k
    }
    if (at >= 0 && !busy && !bareWords) {
      const talking = audio.src && !audio.paused && !audio.ended
      if (clock - since > hold && !(talking && clock - since < hold + 12)) steps[at].press ? press() : (line.classList.remove('shown'), next())
    }
    if (!set) return
    glide = min(1, glide + dt / pace)
    const [x, y, z, yaw, pitch, fov] = where(),
      lift = moves.breath && !gentle ? 0.016 * sin(PI * min(1, (clock - moves.breath) / 2.6)) : 0
    eye.set(x, y + lift, z)
    cam.position.copy(eye)
    cam.rotation.set(pitch + turned[1], yaw + turned[0], 0, 'YXZ')
    cam.aspect = innerWidth / innerHeight
    cam.fov = fov * (cam.aspect < 1 ? 1.32 : 1)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    if (sink) wash()
    else for (const th of set.things) th.group.position.copy(th.home), (th.group.rotation.y = th.facing), (th.group.rotation.x = th.lean)
    for (const { o, dx, dy, dz, from, x, y, z } of moves.slides ?? []) {
      const k = smooth(clock - from, 0, 1.2)
      o.position.x = x + dx * k
      o.position.y = y + dy * k
      o.position.z = z + dz * k
    }
    set.update(clock, Object.assign(eye, { yaw: yaw + turned[0] }), dt)
    const c = film(), l = c.look,
      tone = [renderer.toneMapping, renderer.toneMappingExposure, renderer.shadowMap.autoUpdate]
    renderer.toneMapping = T.NoToneMapping
    renderer.toneMappingExposure = 1
    renderer.shadowMap.autoUpdate = true
    // In the silence the room draws in a little; nothing else says that it matters.
    moves.near = (moves.near ?? 0) + ((moves.still ? 1 : 0) - (moves.near ?? 0)) * (1 - exp(-dt * 0.8))
    l.saturation.value = 1 - 0.12 * moves.near
    l.tint.value.setRGB(...set.balance)
    l.exposure.value = set.exposure
    l.vignette.value = 0.32 + 0.24 * moves.near
    l.bloom.value = 0.14
    l.warmth.value = 0.12
    l.grain.value = gentle ? 0.004 : 0.012
    c.render(set.scene, cam, { light })
    ;[renderer.toneMapping, renderer.toneMappingExposure, renderer.shadowMap.autoUpdate] = tone
  }

  // ---------- in and out ----------
  function fade(k, ms) {
    veil.style.transitionDuration = ms + 'ms'
    veil.style.opacity = k
    return new Promise((r) => setTimeout(r, ms))
  }
  async function begin(how) {
    soft = !!how.soft
    bareWords = !!how.words || !it.desc
    gentle ||= soft
    scape.start()
    const mine = ++visit // choosing words only while the room is still being made lets go of the first choice
    endWait()
    if (!bareWords) {
      if (!task.done) {
        card.classList.add('loading')
        endWait = waiting((el) => card.append(el), 'The next place is nearly ready', performance.now(), 'This is taking longer than usual. You can wait, or choose words only.')
        try {
          await task.rush()
        } catch (error) {
          console.warn(error)
          if (mine === visit) bareWords = true // the words are enough to sit there with
        }
        endWait()
      }
      if (mine !== visit) return
    }
    card.hidden = true
    card.classList.remove('loading')
    ui.focus({ preventScroll: true })
    steps = sink ? story(options.person) : told()
    clock = 0
    at = -1
    moves = {}
    from = to = sink ? SEAT : (it.eye ?? SEAT)
    glide = 1
    turned = [0, 0]
    ui.classList.toggle('words', bareWords)
    music.swell(0.2, 2)
    if (!bareWords) {
      set = task.value
      task = null
      key = ''
      for (const th of set.things) th.seen = true // no rings: nothing here is waiting to be done
      if (sink) dress(options.person)
      else it.dress?.({ set, person: options.person, moves })
      scape.clarity(1)
      scape.set(sink ? [...life.scenes[0].sound, 'fountain'] : it.sound ?? it.desc.sound, 0.9)
      setTimeout(() => mine === visit && at < 2 && quiet(1), 900)
      fade(0, gentle ? 500 : 1800)
    }
    next()
  }
  async function finish(how) {
    if (closing) return
    closing = busy = true
    const mine = visit
    audio.pause()
    line.classList.remove('shown')
    act.hidden = true
    if (card.hidden) await fade(1, gentle ? 300 : 900)
    if (mine !== visit) return
    const sat = card.hidden && at >= 0
    close()
    options.done(how, sat)
  }
  function close() {
    if (!ui.isConnected) return
    visit++
    endWait()
    audio.pause()
    audio.removeAttribute('src')
    scape.stop()
    music.swell(1, 3)
    ui.remove()
    window.removeEventListener('keydown', down, true)
    document.removeEventListener('visibilitychange', seen)
    scape.hold(false)
    if (set) moves.steel?.dispose(), moves.steam?.material.dispose(), moves.water?.material.dispose(), release(set)
    set = null
    at = -1
    busy = closing = false
    drop()
  }
  const seen = () => scape.hold(document.hidden)
  function down(e) {
    if (document.querySelector('dialog[open]')) return
    if (e.code === 'Tab') return
    e.stopPropagation()
    if (e.code === 'Escape') return e.preventDefault(), finish('back')
    if (e.target instanceof HTMLButtonElement && (e.code === 'Enter' || e.code === 'Space')) return
    if (e.repeat) return
    if (!card.hidden) return
    if (['KeyE', 'Enter', 'Space'].includes(e.code)) press()
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) up()
  }
  ui.onclick = (e) => {
    const what = e.target.dataset?.do
    if (what === 'back' || what === 'park') finish(what)
    if (what === 'on') press()
  }
  const look = (dx, dy) => {
    turned[0] = max(-1.3, min(1.3, turned[0] - dx * 0.0022))
    turned[1] = max(-0.8, min(0.7, turned[1] - dy * 0.0022))
  }
  ui.onpointerdown = (e) => !(e.target instanceof HTMLButtonElement) && (drag = [e.clientX, e.clientY])
  ui.onpointermove = (e) => drag && (look((drag[0] - e.clientX) * 1.4, (drag[1] - e.clientY) * 1.4), (drag = [e.clientX, e.clientY]))
  ui.onpointerup = ui.onpointercancel = () => (drag = null)

  return {
    /** `person` as saved, `done(how, sat)` with 'back' or 'park'. */
    open(o) {
      options = o
      visit++
      gentle = document.body.classList.contains('gentle')
      const p = lifeFor(o.person)
      it = memory(o.person, o.memory ?? 0)
      sink = p.id === 'ana' && it.i === 0
      life = { ...p, own: p.name, name: o.person.name || p.name }
      life.called = o.person.name && o.person.name !== p.name ? o.person.address || o.person.name : ''
      busy = false
      at = -1
      set = null
      veil.style.transitionDuration = '0ms'
      veil.style.opacity = 1
      line.classList.remove('shown')
      act.hidden = true
      card.hidden = false
      card.classList.remove('loading')
      try {
        ui.classList.toggle('big', localStorage.getItem('life.caption') === '200')
      } catch {} // a browser that keeps nothing shows the usual size
      $('[data-do=back]').textContent = t(o.from ?? 'Back to the valley') + t(' · Esc')
      $('[data-do=park]').textContent = t('Back to Park')
      card.querySelector('small').textContent = t(sink ? 'From his chair' : 'From the other side')
      card.querySelector('h2').textContent = t(sink ? p.scenes[0].place : it.place)
      card.querySelector('p').textContent = t(sink ? ana.before : 'For about a minute you are where the other person was. It may feel close. Nothing is asked of you, and you can leave at any moment.')
      card.querySelector('aside').textContent = t('If this stirs something heavy, please pause and talk with someone you trust. Free crisis lines by country: findahelpline.com')
      card.querySelector('div').replaceChildren(
        ...[[sink ? 'Sit down' : 'Go in', () => begin({})], ['More softly', () => begin({ soft: true })], ['Words only', () => begin({ words: true })], ['Not now', () => finish('back')]].filter((_, i) => it.desc || i > 1).map(([label, fn], i) => {
          const b = document.createElement('button')
          b.textContent = t(label)
          b.className = it.desc ? (['first needs-room', 'needs-room'][i] ?? '') : i ? '' : 'first'
          b.onclick = () => !(it.desc && i < 2 && card.classList.contains('loading')) && fn()
          return b
        }),
      )
      document.body.append(ui)
      window.addEventListener('keydown', down, true)
      document.addEventListener('visibilitychange', seen)
      card.querySelector('button').focus({ preventScroll: true })
      expect(o.person, it.i)?.front?.()
    },
    close,
    render,
    asking: () => !card.hidden,
    expect,
    probe: () => ({ at, steps: steps.length, press: steps[at]?.press ?? null, line: line.classList.contains('shown') ? line.innerText : '', plates: set ? [moves.loose?.parent === set.scene ? 3 : 4] : null, card: !card.hidden, ready: !!task?.done || !!set, moves: Object.keys(moves) }),
    /** For the checks: where everything is that has a place here. */
    parts: () => ({ set, cam, moves }),
  }
}
