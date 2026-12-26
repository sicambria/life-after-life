import { bare } from '../shared/touch.js'
import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { t } from '../shared/locale.js'
import { clip } from '../shared/voice.js'
import { loudness, scape } from '../shared/scape.js'
import { alsoHush } from '../learn/conversation.js'
import { prepare } from '../shared/ahead.js'
import { loadSet } from '../shared/store.js'
import { waiting } from '../shared/waiting.js'
import { figure, loadCast, paintAhead } from '../shared/figure.js'
import { keepsake } from './keepsakes.js'
import { common, presets } from './presets.js'
import { overtures } from './overtures.js'
import './stage.css'

// [INVENTED] Where a life is chosen, and where its story is first told. Twelve people stand by still water in the
// last light. Whoever is chosen stays; the others step back into the dusk, and what they have kept gathers round them while
// their story is told, once "Begin" has been pressed. The first room is made meanwhile, so the way in is one long breath.
// The picture never moves on its own for long, and hardly at all with gentle motion. Every moment can be passed over.
const { sin, cos, min, max, abs, exp } = Math
const STEP = 1.75
const LIGHT = {
  day: { low: 0xd9b58a, high: 0x3d5f78, key: 0xffe9cc, power: 1.15, glow: 1.0 },
  dusk: { low: 0xc4744a, high: 0x1c2a44, key: 0xffd2a0, power: 1, glow: 1.15 },
  night: { low: 0x34486b, high: 0x070b18, key: 0xcfdcff, power: 0.8, glow: 0.55 },
  dawn: { low: 0xd99a86, high: 0x34456b, key: 0xffdccb, power: 1, glow: 1.1 },
}
// Where each keepsake comes to rest around the person: right of them, left, and further out.
const WHITE = new T.Color(1, 1, 1)
const PLACES = [[0.92, 1.36, 0.7], [-0.95, 1.3, 0.7], [0.98, 1.3, 0.7], [-0.98, 1.4, 0.7], [0.95, 1.42, 0.7], [-0.95, 1.32, 0.7]]
// …and where it drifts to once the next one is spoken of.
const KEPT = [[1.72, 1.86, -0.7], [-1.75, 1.8, -0.7], [2.0, 1.02, -0.5], [-2.05, 1.0, -0.5], [1.25, 2.02, -1.5], [-1.3, 2.02, -1.5]]

export function createStage({ film, expect, rehearse, music, listen }) {
  const ui = document.createElement('section')
  ui.id = 'stage'
  ui.innerHTML = `<div class="stage-shade"></div><div class="stage-veil"></div>
  <header><span></span><button data-do="back"></button></header>
  <div class="stage-who"><small></small><h2 tabindex="-1"></h2><em></em><p></p><div></div><aside></aside></div>
  <nav></nav><footer></footer>
  <div class="stage-line" aria-live="polite"></div><button class="stage-hint" data-do="on"></button>`
  const $ = (q) => ui.querySelector(q),
    who = $('.stage-who'),
    line = $('.stage-line'),
    hint = $('.stage-hint'),
    veil = $('.stage-veil'),
    row = $('nav'),
    audio = new Audio()
  alsoHush.add(() => audio.pause())
  const cam = new T.PerspectiveCamera(32, 16 / 9, 0.05, 400),
    mix = { low: new T.Color(), high: new T.Color(), key: new T.Color(), tint: new T.Color(), to: new T.Color() }
  let world = null, people = [], options = {}, at = 0, x = 0, clock = 0, mood = 'dusk', telling = null, visit = 0, near = 0, moved = 0, wish = 0, gentle = false, drag = null, leaving = false

  // ---------- the place ----------
  function* build() {
    const scene = new T.Scene()
    scene.fog = new T.FogExp2(0x1c2a44, 0.034)
    const sky = new T.Mesh(
      new T.SphereGeometry(180, 48, 32),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        uniforms: { low: { value: mix.low }, high: { value: mix.high }, tint: { value: mix.tint }, sun: { value: new T.Vector3() }, glow: { value: 1 } },
        vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec3 d;uniform vec3 low,high,tint,sun;uniform float glow;
          void main(){vec3 n=normalize(d);float h=max(n.y,0.),s=max(dot(n,normalize(sun)),0.);
          vec3 c=mix(low,high,1.-exp(-h*4.6))*.55;
          c+=mix(low,tint,.6)*glow*(pow(s,18.)*.3+pow(s,150.)*.55+pow(s,2600.)*3.)+low*glow*.34*exp(-h*11.);
          gl_FragColor=vec4(c,1.);}`,
      }),
    )
    sky.renderOrder = -2
    scene.add(sky)
    yield 'sky'
    // Two far shores in the haze, so that the water is a place and not a line.
    const hills = [0, 1].map((n) => {
      const q = [],
        L = 260
      for (let i = 0; i <= L; i++) {
        const u = (i / L - 0.5) * 190,
          y = [2.6, 5.2][n] + (sin(u * 0.052 + n * 2) * 1.5 + sin(u * 0.13 + 1 + n) * 0.75 + sin(u * 0.41) * 0.22 + sin(u * 1.3) * 0.07) * (n ? 1.5 : 0.8)
        q.push(u, -0.2, 0, u, max(0.05, y), 0)
      }
      const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(q, 3)),
        f = []
      for (let i = 0; i < L; i++) f.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3)
      g.setIndex(f)
      const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0x223040, fog: false, side: T.DoubleSide }))
      m.position.z = [-62, -96][n]
      m.frustumCulled = false
      scene.add(m)
      return m
    })
    // Still water: it holds the sky and whoever stands in it, and moves a little.
    const water = new Reflector(new T.PlaneGeometry(240, 120), {
      textureWidth: 1024, textureHeight: 576, multisample: 0, clipBias: 0.002,
      shader: {
        name: 'still water',
        uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, time: { value: 0 }, deep: { value: new T.Color(0x050a10) }, haze: { value: new T.Color() } },
        vertexShader: 'uniform mat4 textureMatrix;varying vec4 uv1;varying vec3 w;void main(){uv1=textureMatrix*vec4(position,1.);w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `uniform sampler2D tDiffuse;uniform vec3 deep,haze;uniform float time;varying vec4 uv1;varying vec3 w;
          float wave(vec2 p){return sin(p.x*7.+time*.9+sin(p.y*3.1-time*.4)*1.7)*.5+sin(p.y*13.-time*1.3+sin(p.x*4.7)*2.1)*.5;}
          void main(){vec2 u=uv1.xy/uv1.w;float far=length(w-cameraPosition),k=wave(w.xz)*.0042+wave(w.zx*2.7+4.)*.0018;
          vec3 v=normalize(cameraPosition-w);float f=.42+.58*pow(1.-max(v.y,0.),3.);
          vec3 c=vec3(0.);for(int i=-1;i<=1;i++)c+=texture2D(tDiffuse,u+vec2(k*.6,k+float(i)*.0035)).rgb/3.;
          gl_FragColor=vec4(mix(mix(deep,c,f*.86),haze,1.-exp(-far*far*.0011)),1.);}`,
      },
    })
    water.rotation.x = -Math.PI / 2
    water.position.z = -40
    scene.add(water)
    yield 'water'
    const n = 340,
      p = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) p.set([(((i * 0.6180339) % 1) - 0.5) * 34, ((i * 0.7548776) % 1) * 4.2, ((i * 0.5698402) % 1) * -11 + 2.6], i * 3)
    const dot = document.createElement('canvas')
    dot.width = dot.height = 32
    const g = dot.getContext('2d'),
      r = g.createRadialGradient(16, 16, 0, 16, 16, 16)
    r.addColorStop(0, '#fff')
    r.addColorStop(1, '#fff0')
    g.fillStyle = r
    g.fillRect(0, 0, 32, 32)
    const motes = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(p, 3)), new T.PointsMaterial({ map: new T.CanvasTexture(dot), size: 0.035, transparent: true, opacity: 0.5, depthWrite: false, blending: T.AdditiveBlending, color: 0xffe2a8, fog: false }))
    motes.frustumCulled = false
    scene.add(motes)
    const sun = new T.DirectionalLight(0xffc890, 3.4), // from behind: it draws the outline of whoever stands before it
      key = new T.SpotLight(0xffe0bd, 60, 14, 0.36, 0.85, 1.6),
      side = new T.PointLight(0xffd9a8, 0, 5, 1.8),
      fill = new T.HemisphereLight(0x9fb4d8, 0x2a2018, 0.3)
    key.castShadow = true
    key.shadow.mapSize.set(1024, 1024)
    key.shadow.bias = -0.0004
    key.shadow.normalBias = 0.02
    key.shadow.camera.near = 1
    scene.add(sun, sun.target, key, key.target, side, fill)
    world = { scene, hills, sky, water, motes, sun, key, side, fill, gathered: [] }
    pose(0)
    yield* film().warm(scene, cam, undefined, [key])
    world.env = yield* film().bounce(scene, new T.Vector3(x, 1.4, 1.6), 0.55)
    return world
  }
  /** One person at a time, whoever is nearest to the one being looked at first. */
  function* arrive(person) {
    const look = person.life.look
    if (!world) yield base.promise
    yield loadCast([look.face])
    yield* paintAhead(look)
    const f = figure({ ...look, tint: undefined, afloat: true })
    yield 'stand'
    f.root.position.set(person.x, 0, person.z)
    f.root.rotation.y = person.turn
    f.update(0, cam.position, 0.016)
    f.root.updateMatrixWorld(true)
    world.scene.add(f.root)
    f.root.visible = false
    yield* film().warm(world.scene, cam, [f.root], [world.key])
    person.figure = f
    person.seen = 0
    f.root.visible = true
    if (!telling || people[at] === person) f.fade(0)
  }
  let base = null
  function stand() {
    if (!people.length) people = presets.map((life, i) => ({ life, i, x: i * STEP, z: i % 2 ? -0.5 : 0, turn: i % 2 ? -0.12 : 0.1, seen: 0 }))
  }
  function warm(from) {
    stand()
    base ??= prepare('stage', build, { idle: true })
    for (const person of [...people].sort((a, b) => abs(a.i - from) - abs(b.i - from)))
      if (!person.figure && !person.task) person.task = prepare('stage ' + person.life.id, () => arrive(person), { idle: true })
    // Whoever is on stage without a body is still there in name.
    for (const p of people) p.task?.promise.catch((error) => console.warn(error))
  }

  // ---------- choosing ----------
  const nameOf = (p) => (options.borrow ? t(p.scenes[0].place) : p.name + ', ' + p.age)
  function look(i, quietly) {
    at = (i + people.length) % people.length
    const p = people[at].life
    moved = clock
    wish = 0
    who.classList.remove('shown')
    const mine = ++near
    setTimeout(() => {
      if (mine !== near || telling) return
      $('small').textContent = t(p.background)
      $('h2').textContent = nameOf(p)
      $('em').textContent = t(p.line)
      // Their own thread first; then, quietly, what this story shows and does not.
      $('.stage-who p').textContent = t(p.thread)
      $('.stage-who aside').textContent = [common.intensity, p.gentle, 'If this stirs something heavy, please pause and talk with someone you trust. Free crisis lines by country: findahelpline.com']
        .filter(Boolean)
        .map(t)
        .join(' ')
      acts()
      who.classList.add('shown')
      if (!quietly) $('h2').focus({ preventScroll: true })
    }, quietly ? 0 : 260)
    ;[...row.children].forEach((b, j) => b.setAttribute('aria-current', String(j === at)))
    row.children[at]?.scrollIntoView?.({ inline: 'center', block: 'nearest', behavior: gentle ? 'auto' : 'smooth' })
    attend()
  }
  // Whoever has not come out of the dusk yet has a light where they will stand.
  let endWait = () => {}
  function attend() {
    endWait()
    const { task, figure } = people[at]
    if (!task || figure) return
    const end = (endWait = waiting((el) => ui.append(el), 'Nearly ready'))
    task.promise.then(end, end)
  }
  function words(parent, list) {
    parent.replaceChildren()
    for (const [label, fn, gold] of list) {
      const b = document.createElement('button')
      b.textContent = t(label)
      if (gold) b.className = 'first'
      b.onclick = fn
      parent.append(b)
    }
  }
  function acts() {
    words($('.stage-who div'), [
      ['Begin', () => start(false), true],
      ...(offered() ? [['Begin, with help moving around', () => start(true)]] : []),
      ['Begin with text only', () => go({ textOnly: true })],
      ['Skip to the crossing', () => go({ skip: true })],
    ])
  }
  /** Help with moving is offered beside Begin until someone has begun once; Settings can bring it back. */
  const offered = () => {
    try {
      return (localStorage.getItem('life.help') ?? 'ask') === 'ask'
    } catch {}
  }
  function start(help) {
    try {
      localStorage.setItem('life.help', 'off')
    } catch {}
    tell(help)
  }

  // ---------- telling ----------
  function tell(help) {
    const person = people[at],
      p = person.life
    telling = { p, help, began: clock, i: -1, t: 0, hold: gentle ? 1 : 2.2, things: [] }
    if (person.figure) endWait() // otherwise the light stays where they are about to stand
    listen?.() // the pointer is taken while a key or a click still allows it, so the room can be looked round at once
    ui.classList.add('telling')
    who.classList.remove('shown')
    hint.textContent = bare(t('Go straight in') + ' · E')
    $('[data-do=back]').textContent = bare(t(options.backLabel ?? 'Main menu') + ' · Esc')
    scape.start()
    music?.lead?.(p)
    music?.swell?.(0.62, 3)
    const mine = visit
    // Once the first room stands, the people of the later places come too, one by one, while the opening is told.
    expect(p)?.front?.().promise.then(async () => {
      const faces = p.scenes.flatMap((s) => [...(s.people ?? []), s.passing?.loved].map((w) => w?.look?.face)).filter(Boolean)
      for (const face of faces) if (mine === visit) await loadCast([face]).catch((error) => console.warn(error))
      if (mine === visit) rehearse?.(p) // and whatever the driver has to learn for them
    }, (error) => console.warn(error))
    // Each keepsake is made shortly before it is spoken of.
    telling.making = prepare('keepsakes ' + p.id, function* () {
      yield loadSet()
      for (const [k, [, from]] of overtures[p.id].entries()) {
        if (!from) continue
        const th = p.scenes[from[0]].things.find((x) => x.id === from[1]),
          inner = keepsake(th.make, th),
          group = new T.Group()
        yield 'keepsake'
        const box = new T.Box3().setFromObject(inner),
          size = box.getSize(new T.Vector3()),
          scale = min((size.y > 1 ? 0.95 : 0.54) / max(size.x, size.y, size.z), 4)
        inner.position.sub(box.getCenter(new T.Vector3()))
        const tilt = new T.Group()
        tilt.add(inner)
        tilt.rotation.x = size.y < size.z * 0.55 ? 1.05 : 0.16 // what lies flat is held up to be seen
        tilt.scale.setScalar(scale)
        group.add(tilt)
        const [px, py, pz] = PLACES[world.gathered.length % PLACES.length]
        group.position.set(person.x + px, py - 0.5, person.z + pz)
        yield* film().warm(world.scene, cam, [group], [])
        if (mine !== visit) return
        group.visible = false
        const [ax, ay, az] = KEPT[world.gathered.length % KEPT.length]
        group.userData = { k, home: new T.Vector3(person.x + px, py, person.z + pz), kept: new T.Vector3(person.x + ax, ay, person.z + az), shown: 0, turn: px > 0 ? -0.3 : 0.3 }
        world.scene.add(group)
        world.gathered.push(group)
      }
    }, { first: true })
    telling.making.promise.catch((error) => console.warn(error))
  }
  const voiced = () => !scape.muted && loudness('voice') > 0
  function passage() {
    const story = overtures[telling.p.id],
      i = ++telling.i
    if (i >= story.length) return go({ help: telling.help })
    const [text, , light] = story[i],
      source = voiced() && clip(text)
    mood = light
    telling.t = 0
    telling.hold = 2.6 + text.length * 0.062
    line.classList.remove('shown')
    const mine = visit
    setTimeout(() => {
      if (mine !== visit || telling?.i !== i) return
      line.textContent = t(text)
      line.classList.add('shown')
    }, i ? 420 : 0)
    if (!source) return
    audio.src = source
    audio.volume = loudness('voice')
    music?.swell?.(0.42, 1.2)
    telling.waiting = true // until the voice has begun and ended, or has failed to come
    setTimeout(() => mine === visit && telling?.i === i && audio.play().catch(() => telling && (telling.waiting = false)), 620)
  }
  audio.onended = () => {
    if (!telling) return
    telling.waiting = false
    telling.hold = min(telling.hold, telling.t + 1.1)
    music?.swell?.(0.62, 1.4)
  }
  audio.onerror = () => telling && (telling.waiting = false)

  /** Out of the picture and into the life: the light on the water comes up, and the first room opens out of it. */
  async function go(how) {
    if (leaving) return
    leaving = true
    const mine = visit,
      p = people[at].life
    line.classList.remove('shown')
    who.classList.remove('shown')
    hint.textContent = ''
    ui.classList.add('telling')
    audio.pause()
    expect(p)?.rush?.().catch?.(() => {})
    if (telling) telling.over = true
    veil.classList.add('light', 'over')
    await fade(1, gentle ? 500 : 1700)
    if (mine !== visit) return
    const chosen = options.choose
    close()
    clear()
    chosen(p, { begun: true, ...how })
  }
  function fade(to, ms) {
    veil.style.transitionDuration = ms + 'ms'
    veil.style.opacity = to
    return new Promise((r) => setTimeout(r, ms))
  }

  // ---------- frame ----------
  function pose(dt) {
    const wide = innerWidth / innerHeight,
      person = people[at],
      tx = person?.x ?? 0,
      k = dt ? 1 - exp(-dt * (gentle ? 9 : 3.4)) : 1
    x += (tx - x) * k
    const told = telling ? 1 - exp(-(telling.since = (telling.since ?? 0) + dt) * 0.55) : 0,
      side = wide > 1.05 ? 1.08 * (1 - told) : 0,
      back = wide > 1.05 ? 4.7 : 6.6
    cam.aspect = wide
    cam.fov = 32
    // While the story is told the view leans in by a hand's width a minute; with gentle motion it stays where it is.
    cam.position.set(x - side, 1.38 + 0.05 * told, (person?.z ?? 0) + back + told * 0.35 - (gentle || !telling ? 0 : min(0.55, telling.since * 0.009)))
    cam.lookAt(x - side, (wide > 1.05 ? 1.12 : 0.82) + 0.04 * told, 0)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    if (!world) return
    const { sky, sun, key, side: lamp, fill, water, motes, scene } = world,
      to = LIGHT[mood],
      m = dt ? 1 - exp(-dt * 0.9) : 1
    mix.low.lerp(mix.to.set(to.low), m)
    mix.high.lerp(mix.to.set(to.high), m)
    mix.key.lerp(mix.to.set(to.key), m)
    mix.tint.lerp(mix.to.set(person?.life.valley.tint ?? '#ffd9a0'), dt ? 1 - exp(-dt * 1.6) : 1)
    const u = sky.material.uniforms
    u.glow.value += (to.glow * (telling?.over ? 2.6 : 1) - u.glow.value) * m
    // The light stands low behind whoever is looked at.
    u.sun.value.set(x + 0.32, 1.52, 0.4).sub(cam.position).normalize()
    sky.position.set(x, 0, 0)
    water.position.x = x
    world.hills.forEach((h, n) => {
      h.position.x = x * (n ? 0.985 : 0.96)
      h.material.color.copy(mix.low).lerp(mix.high, n ? 0.45 : 0.72).multiplyScalar(n ? 0.5 : 0.3)
    })
    water.material.uniforms.time.value = gentle ? 0 : clock
    water.material.uniforms.haze.value.copy(mix.low).multiplyScalar(0.55)
    scene.fog.color.copy(mix.low).lerp(mix.high, 0.45).multiplyScalar(0.42)
    sun.color.copy(mix.low).lerp(mix.tint, 0.55)
    sun.intensity = 4.2 * u.glow.value
    sun.position.set(x + 1.4, 2.1, -7)
    sun.target.position.set(x, 1.1, 0)
    key.color.copy(mix.key).lerp(WHITE, 0.4) // a face keeps its own colour, whatever the hour
    key.intensity = 66 * to.power
    key.position.set(x - 2.3, 3.5, 4.1)
    key.target.position.set(x, 1.05, person?.z ?? 0)
    lamp.color.copy(mix.tint)
    fill.intensity = 0.34 * to.power
    motes.position.set(Math.round(x / 4) * 4, gentle ? 0 : sin(clock * 0.13) * 0.25, 0)
    motes.material.color.copy(mix.tint)
  }
  function render(renderer, dt, light) {
    clock += dt
    const person = people[at]
    // Resting on a life for a moment is reason enough to begin preparing its first room.
    if (!telling && !leaving && person && clock - moved > 0.9 && !wish) (wish = 1), expect(person.life)
    if (telling && !telling.over) {
      // Someone looking at another window has not left: the story waits for them, and goes on when they are back.
      const away = !document.hasFocus() || !!document.querySelector('dialog[open]')
      if (away && !audio.paused) audio.pause(), (telling.held = true)
      if (!away && telling.held) (telling.held = false), audio.play().catch(() => {})
      if (!away) telling.t += dt
      if (telling.t > telling.hold && !(telling.waiting && telling.t < telling.hold + 14)) passage()
    }
    pose(dt)
    if (!world) return
    for (const q of people) {
      const f = q.figure
      if (!f) continue
      // While someone's story is told, the others step back into the dusk.
      const there = telling && q !== person ? 0 : 1
      f.root.visible = abs(q.x - x) < 5.2 && (there || q.seen > 0.01)
      if (q.seen !== there) f.fade((q.seen = there ? min(1, q.seen + dt * 1.1) : max(0, q.seen - dt * 0.8)))
      // Those who have been passed stand further back, where the words are.
      const front = q === person ? 0.42 : q.x < person.x && !telling ? -2.6 : -0.5
      f.root.position.z += (q.z + front - f.root.position.z) * min(1, dt * 2.6)
      if (!f.root.visible) continue
      f.smile(q === person ? 0.35 : 0)
      f.update(gentle ? clock * 0.5 : clock, cam.position, dt)
    }
    let lit = 0
    for (const g of world.gathered) {
      const d = g.userData,
        now = telling && telling.i >= d.k && telling.t > (telling.i === d.k ? 0.9 : 0),
        current = telling?.i === d.k
      if (now) g.visible = true
      d.shown += ((now ? 1 : 0) - d.shown) * min(1, dt * 1.5)
      const e = d.shown,
        far = telling && telling.i > d.k ? min(1, (d.out = (d.out ?? 0) + dt * 0.42)) : 0,
        out = far * far * (3 - 2 * far)
      g.position.lerpVectors(d.home, d.kept, out)
      g.position.y += (gentle ? 0 : sin(clock * 0.7 + d.k * 2) * 0.018) - (1 - e) * 0.42
      g.rotation.y = d.turn + (gentle ? 0 : sin(clock * 0.35 + d.k) * 0.22) + (1 - e) * 0.9
      g.scale.setScalar(max(0.001, e * (1 - 0.12 * out)))
      if (current && now) (lit = e), world.side.position.set(g.position.x * 0.8 + person.x * 0.2, g.position.y + 0.35, g.position.z + 0.75)
    }
    world.side.intensity += (lit * 1.1 - world.side.intensity) * min(1, dt * 2)
    const c = film(),
      l = c.look,
      tone = [renderer.toneMapping, renderer.toneMappingExposure, renderer.shadowMap.autoUpdate]
    renderer.toneMapping = T.NoToneMapping
    renderer.toneMappingExposure = 1
    renderer.shadowMap.autoUpdate = true
    l.saturation.value = 1
    l.tint.value.setRGB(1, 1, 1)
    l.exposure.value = 1.1
    l.vignette.value = 0.42
    l.bloom.value = 0.13
    l.warmth.value = 0
    l.grain.value = gentle ? 0.004 : 0.012
    c.render(world.scene, cam, { light })
    ;[renderer.toneMapping, renderer.toneMappingExposure, renderer.shadowMap.autoUpdate] = tone
  }

  // ---------- hands ----------
  function press(e) {
    if (document.querySelector('dialog[open]')) return
    if (e.code === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      return back()
    }
    // A focused button keeps its own Enter and Space.
    if (e.target instanceof HTMLButtonElement && (e.code === 'Enter' || e.code === 'Space')) return e.stopPropagation()
    if (e.repeat || leaving) return
    const step = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[e.code]
    if (step && !telling) look(at + step)
    if (['KeyE', 'Enter', 'Space'].includes(e.code)) telling ? go({ help: telling.help }) : $('.stage-who .first')?.click()
    e.stopPropagation()
  }
  function back() {
    if (leaving) return
    const away = options.back
    close()
    away()
  }
  ui.onclick = (e) => {
    const what = e.target.dataset?.do
    if (what === 'back') back()
    if (what === 'on' && telling) go({ help: telling.help })
  }
  ui.onpointerdown = (e) => !(e.target instanceof HTMLButtonElement) && (drag = { x: e.clientX, y: e.clientY, far: 0 })
  ui.onpointerup = (e) => {
    if (!drag || telling || leaving) return (drag = null)
    const dx = e.clientX - drag.x
    drag = null
    if (abs(dx) > 60) return look(at - Math.sign(dx))
    // A tap on a person turns to them.
    const v = new T.Vector3()
    let best = 0.09, found = -1
    for (const p of people) {
      v.set(p.x, 1.1, p.z).project(cam)
      const off = abs(v.x - ((e.clientX / innerWidth) * 2 - 1))
      if (off < best) (best = off), (found = p.i)
    }
    if (found >= 0 && found !== at) look(found)
  }
  let wheeled = 0
  ui.onwheel = (e) => {
    const d = abs(e.deltaX) > abs(e.deltaY) ? e.deltaX : e.deltaY
    if (telling || leaving || abs(d) < 12 || clock - wheeled < 0.35) return
    wheeled = clock
    look(at + Math.sign(d))
  }
  const hidden = () => {
    if (!telling || !audio.src || audio.ended) return
    if (document.hidden) audio.pause()
    else if (telling.waiting) audio.play().catch(() => {})
  }

  return {
    ui,
    get telling() {
      return !!telling
    },
    /** `choose(life, how)`, `back()`, `links` [[label, fn]], and `borrow` when a player's own character looks for a day. */
    open(o) {
      options = o
      gentle = document.body.classList.contains('gentle')
      visit++
      leaving = false
      telling = null
      mood = 'dusk'
      clock = moved = wish = 0
      stand()
      for (const p of people) p.seen = 0
      ui.classList.remove('telling')
      line.textContent = ''
      line.classList.remove('shown')
      veil.classList.remove('light', 'over')
      veil.style.transitionDuration = '0ms'
      veil.style.opacity = 1
      $('header span').textContent = t(o.borrow ? 'Which day feels closest?' : 'Whose last day?')
      $('[data-do=back]').textContent = t(o.backLabel ?? 'Main menu')
      row.setAttribute('aria-label', t('Choose a life'))
      row.replaceChildren(
        ...people.map(({ life, i }) => {
          const b = document.createElement('button')
          b.textContent = nameOf(life)
          b.onclick = () => (telling || leaving ? null : look(i))
          return b
        }),
      )
      words($('footer'), o.links ?? [])
      hint.textContent = '← → ' + t('another life') + ' · E ' + t('begins')
      document.body.append(ui)
      acts()
      const from = max(0, presets.findIndex((p) => p.id === o.from))
      x = from * STEP
      look(from, true)
      window.addEventListener('keydown', press, true)
      document.addEventListener('visibilitychange', hidden)
      const mine = visit
      music?.swell?.(0.8, 3)
      // The words are there at once; the people come out of the dusk as each is ready.
      warm(at)
      attend()
      base.rush().then(() => mine === visit && fade(0, gentle ? 300 : 1400), (error) => console.warn(error))
      people[at].task?.front()
    },
    /** Made while the menu is being read, so that whoever presses Start is met. */
    warm: () => film() && warm(0),
    close,
    back,
    /** A click while the pointer is away: in the opening it goes straight in. */
    act: () => telling && clock - telling.began > 1 && go({ help: telling.help }), // not the second half of a double click
    render,
    still: () => clock - moved > 0.7,
    probe: () => ({ at: people[at]?.life.id, standing: people.filter((p) => p.figure).length, telling: telling?.i ?? -1, line: line.textContent, kept: world?.gathered.filter((g) => g.visible).length ?? 0, mood, leaving }),
  }
  function close() {
    if (!ui.isConnected) return
    visit++
    endWait()
    audio.pause()
    telling?.making?.cancel()
    telling = null
    window.removeEventListener('keydown', press, true)
    document.removeEventListener('visibilitychange', hidden)
    ui.remove()
    for (const g of world?.gathered.splice(0) ?? []) g.removeFromParent(), g.traverse((o) => o.geometry?.dispose())
  }
  /** Lets go of everybody and everything: a life has begun, and needs the room. */
  function clear() {
    base?.cancel()
    base = null
    for (const p of people) {
      if (!p.figure) p.task?.cancel()
      p.figure?.dispose()
    }
    people = []
    const w = world
    world = null
    if (!w) return
    w.env?.dispose()
    w.water.dispose()
    w.key.dispose()
    w.scene.traverse((o) => {
      if (o.userData.shared || o.isSkinnedMesh) return
      o.geometry?.dispose()
      if ([w.sky, w.motes].includes(o)) o.material.map?.dispose(), o.material.dispose()
    })
  }
}
