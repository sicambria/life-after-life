import { byMouse } from '../shared/look.js'
import { bare as unkeyed, hold as holdable, pad, touchy } from '../shared/touch.js'
import * as T from 'three'
import { buildSet, tall } from './sets.js'
import { arms, grips } from './own.js'
import { figure, faceFor, loadCast, paintAhead, sweep } from '../shared/figure.js'
import { lead, printed } from './lead.js'
import { prepare, tick as aheadTick } from '../shared/ahead.js'
import { loadSet } from '../shared/store.js'
import { waiting } from '../shared/waiting.js'
import { neighbourhood, studio } from './outdoors.js'
import { workshop } from './fixtures.js'
import { bakeCrust, keepsake } from './keepsakes.js'
import { film } from '../shared/film.js'
import { glide } from '../shared/glide.js'
import { audit } from '../shared/routes.js'
import { loudness, scape } from '../shared/scape.js'
import { common, neutral, presets, renamed } from './presets.js'
import { GLOW } from './traces.js'
import { shine } from './forms.js'
import { clip } from '../shared/voice.js'
import { t } from '../shared/locale.js'
import './prologue.css'

// [INVENTED] A playable last day, the room receding, a look back at one's own
// resting body, time near the living, and a gateway entered only by choice.
// Gates kept: nothing of how a life ends is shown; the eyes close only while the entrant rests still, and moving stands them up; the entrant moves the view
// the living are seen and not reached; looking back and resting are always allowed;
// one menu is on every frame, with Esc as its key, and skipping, resting and leaving are one press inside it.
// Things and people answer whoever comes close; only real choices wait for a key: what is decided once, and what is
// said to the bereaved. Sitting down and resting the eyes follow from coming close and staying still.
const { sin, cos, min, max, hypot, PI } = Math
const testing = new URLSearchParams(location.search).has('test') || import.meta.env?.DEV
const clamp = (v, a, b) => min(b, max(a, v))
const GUIDE = 'Medical_Female_01' // Lia, here and at the shore (lights.js)
const G = { gated: true }
const FLAT = new Set(['paper', 'drawing', 'board', 'mobile', 'watch', 'keys', 'remote', 'book', 'cloth'])
// “Your daughter” reads “your daughter” inside a sentence, “Nurse” reads “the nurse”.
const plainly = (name) => (/^(Your|The|Someone|An?) /.test(name) ? name[0].toLowerCase() + name.slice(1) : /^(Boy|Girl|Nurse|Young|Colleague|Ward|Senior)/.test(name) ? 'the ' + name[0].toLowerCase() + name.slice(1) : name)
const LIGHT = 'radial-gradient(circle at 50% 44%,#fffaf0 0,#ffeccb 40%,#ecc993 78%,#b98a5c 100%)' // as .stage-veil.light
const LAMP = 'I am Lia. I have been keeping this lamp. You may come through when you wish, or stay. I will not follow unless you signal.'
const STAGES = ['A life', 'Light thinning', 'Leaving', 'Near the living', 'The gateway']

/** A person who described themselves keeps their own face; the life's own person keeps theirs. */
export function lookOf(preset, person) {
  const style = person.style || preset.look.style
  if (!(person.tone && (person.body || person.tone !== preset.look.skin || style !== preset.look.style))) return preset.look
  return { ...preset.look, skin: person.tone, style, face: faceFor(person.tone, style, person.body), silver: preset.look.years ? 0.5 : 0, tint: undefined, manner: preset.look.manner && { ...preset.look.manner, wears: undefined } } // nobody else's hands or body
}
export function createPrologue({ onDone, onExit, onPause, onWalk, onPages, onTouched, onApproach, music }) {
  const ui = document.createElement('section')
  ui.id = 'life'
  ui.innerHTML = `<div class="life-mist"></div><div class="life-veil"></div><div class="life-vignette"></div>
  <header><button data-do="pages" class="pages-button" hidden></button><button data-do="menu"></button></header><div class="life-stage" role="status"><small></small><strong></strong><ol></ol></div>
  <div class="life-guide" aria-hidden="true" hidden><i></i></div>
  <div class="life-place" aria-hidden="true"></div><div class="life-card" hidden><small></small><h2></h2><p></p><div></div></div>
  <div class="life-dock"><div class="life-caption" aria-live="polite" hidden><b></b><span></span><i hidden title="Prototype wording, awaiting review">†</i></div>
  <div class="life-acts"><button class="gold" data-do="act" hidden></button><button data-do="more" hidden></button></div><p class="life-hint" aria-live="polite"></p></div>`
  const $ = (q) => ui.querySelector(q)
  const mist = $('.life-mist'),
    veil = $('.life-veil'),
    card = $('.life-card'),
    caption = $('.life-caption'),
    act = $('[data-do=act]'),
    more = $('[data-do=more]'),
    hintEl = $('.life-hint'),
    // A live region: written only when the words change, so a screen reader says them once.
    hint = { get textContent() { return hintEl.textContent }, set textContent(v) { if (hintEl.textContent !== v) hintEl.textContent = v } },
    stageEl = $('.life-stage'),
    guideEl = $('.life-guide')
  const keys = new Set(),
    eye = new T.Vector3(),
    audio = new Audio()
  let motion = 0, glimmer = 1, sitStep = 0, busy = false, bare = false, cardTimer = 0, back = null
  let lastCam, turning = 0, camera, pending = null, doing = null, leading = null, haze = 0, taught = { walk: false, look: 0, touch: false, sit: false, rise: false, told: 0 }, idle = 0, echo = '', fill, speaker = null, visit = 0, streets, dissolve = 0, spoken = ''
  let task = null // what one's own hands are busy with
  let life, index, set, phase, yaw, pitch, drag, previous, clock, focus, held, heldT, textOnly = false, wordy = false, gentle = false
  let word = null // what was said to the living, where it was said
  let lineQueue = [], lineT = 0, lineHold = 0, seated = false, body, loved, beacon, guide, tunnel, exterior, saturation = 1, thin = 0
  let pre = false, farewell = 'none', aboveT = 0, inGate = false, stepAcc = 0, waitAct = null, rise = 0, lightShown = false, dawnT = 0, spoke = false, wanderT = 0, gateT = 0, done = false, scriptStep = 0, script = []

  let walkingIn = false, rose = false, round = 0, path = { t: -1 }, asked = {}, stirred = 0, still = 0
  let goal = null, dwell = { ref: null, t: 0 }, taken = [0, 0], doorway = false, pushing = 0, paused = false, resume = false, help = null, titled = new Set()

  const tmp = new T.Vector3()

  // ---------- words ----------
  // Lines about dying, one's own body and the bereaved carry † until their wording is reviewed.
  function say(who, text, { gated = false, rest = 0 } = {}) {
    if (!text) return
    if (life.scenes?.[index]?.gated) gated = true
    // What is seen of somebody, and not said by them, belongs to no speaker.
    const seen = text.startsWith('('),
      plain = (l) => (seen ? l.replace(/^\(|\)$/g, '') : l)
    if (seen) who = ''
    // A person who brought their own name is called by it on screen; the voice then leaves the name out.
    const own = life.called,
      shown = own ? renamed(life, t(text), own) : text,
      recording = clip(own ? neutral(life, text) : text),
      mine = visit
    caption.hidden = false
    // A word that was not heard on the last day is noticed now.
    if (text === life.scenes?.[index]?.passing?.hears && set?.cast[0]) set.cast[0].minds = null
    caption.querySelector('b').textContent = who ? t(who) : ''
    caption.querySelector('span').textContent = plain(own ? shown : t(text))
    caption.querySelector('i').hidden = !gated
    caption.querySelector('i').title = t('Prototype wording, awaiting review')
    caption.dataset.speaker = who || 'narrator'
    speaker = null
    audio.pause()
    lineT = stuck = 0
    silence = beat()[1] + rest
    lineHold = 2.2 + text.length * 0.062 + max(0, silence - 0.8)
    spoken = text
    if (voiced() && recording) {
      // Captions first, then the voice. Lines without a clip stand alone as captions.
      audio.src = recording
      audio.volume = loudness('voice')
      setTimeout(() => mine === visit && spoken === text && !caption.hidden && voiced() && audio.play().catch(() => {}), 260)
    } else audio.removeAttribute('src')
  }
  // Once a voice has finished, a breath is enough before the next line; without one, there is time to read.
  // A place that waits leaves longer silences, one that hurries shorter ones (`tempo` in presets.js). From the seat onward
  // each life keeps its own (`paces` in turns.js); `rest` is a longer silence after one line. A press moves on sooner.
  const BEAT = { quick: [0, 0.2], still: [4, 3.2] }
  let silence = 0.8
  const beat = () => (phase === 'life' ? BEAT[life.scenes[index].tempo] : phase && life.pace && [0, life.pace[0]]) || [0, 0.8]
  audio.onended = () => (lineHold = silence > 1 ? lineT + silence : min(lineHold, lineT + silence))
  // Nothing said in one place is still up in the next.
  function clearWords() {
    lineQueue = []
    spoken = '' // a voice about to begin stays silent too
    caption.hidden = true
    audio.pause()
  }
  const voiced = () => !scape.muted && loudness('voice') > 0
  // Nothing is being said: silent, finished, a clip that never came, or one that has not moved for three seconds.
  let heard = 0, stuck = 0
  const hushed = () => audio.paused || audio.ended || !!audio.error || stuck > 3
  const listen = (dt) => (stuck = audio.paused || audio.currentTime !== heard ? 0 : stuck + dt, (heard = audio.currentTime))
  // How far through the current line the voice is, 0..1, for lips. Falls back to reading pace without a clip.
  const pace = (text) => () => {
    if (spoken !== text) return null
    if (voiced() && audio.duration && !audio.ended && audio.currentTime > 0) return audio.currentTime / audio.duration
    if (voiced() && audio.ended && audio.src) return null
    return lineT < 0.3 ? 0 : (lineT - 0.3) / (text.length * 0.06)
  }
  // A line is what is seen, or [who, what they say].
  const tell = (lines, o = {}, rests = {}) => (lineQueue = lines.map((l, i) => [...(Array.isArray(l) ? l : ['', l]), rests[i] ? { ...o, rest: rests[i] } : o]).filter(([, l]) => l))
  function setStage(i, place) {
    stageEl.querySelector('small').textContent = life.after ? t('Life after Life') : t(i === 0 ? 'A life · ' : 'After · ') + life.name
    stageEl.querySelector('strong').textContent = t(place || STAGES[i])
    stageEl.querySelector('ol').replaceChildren(
      ...STAGES.map((name, j) => {
        const li = document.createElement('li')
        li.textContent = t(name)
        li.dataset.state = j < i ? 'past' : j === i ? 'now' : 'ahead'
        if (j === i) li.setAttribute('aria-current', 'step')
        return li
      }),
    )
    ui.dataset.stage = STAGES[i]
    if (i) name(t('After · ') + life.name, STAGES[i], STAGES[i])
  }
  function offer(label, fn, other, otherFn) {
    waitAct = fn
    act.hidden = !label
    act.classList.toggle('aside', !other && !textOnly && !bare) // it happens by coming close or walking on, and that is what is said
    if (label) act.textContent = unkeyed('E · ' + t(label))
    more.hidden = !other
    if (other) {
      more.textContent = (touchy ? '' : printed('Q') + ' · ') + t(other)
      more.onclick = otherFn
    }
  }
  function fade(to, ms = 900) {
    // Without scene files there is nothing to look at: the words stand on a quiet ground.
    if (bare && !to) to = 1
    veil.style.transitionDuration = ms + 'ms'
    veil.style.opacity = to
    veil.classList.toggle('opening', !to)
    return new Promise((r) => setTimeout(r, ms))
  }
  function title(small, big, text, buttons) {
    card.hidden = false
    // A list is translated piece by piece and then joined.
    const whole = (v) => [v].flat().filter(Boolean).map(t).join(' ')
    card.querySelector('small').textContent = whole(small)
    card.querySelector('h2').textContent = whole(big)
    card.querySelector('p').textContent = whole(text)
    const row = card.querySelector('div')
    row.replaceChildren()
    for (const [label, fn, gold] of buttons || []) {
      const b = document.createElement('button')
      b.textContent = t(label)
      if (gold) b.className = 'gold'
      b.onclick = fn
      row.append(b)
    }
    row.querySelector('button')?.focus({ preventScroll: true })
  }

  // ---------- scenes ----------
  // Places are made before they are needed (ahead.js). `next` is the one place being prepared; `depart` holds what the
  // departure will need. The rule: never close a door until the room behind it is ready.
  const lens = new T.PerspectiveCamera(60, 16 / 9, 0.05, 900)
  let endArrival = () => {},
    endWait = () => {}
  // One wait at a time, beside the line that says what is coming. A wait that carries on keeps the time already waited.
  let waitSince = 0
  const wait = (place = (el) => hintEl.before(el)) => {
    const since = waitSince || performance.now()
    endWait()
    waitSince = since
    const end = waiting(place, '', since)
    return (endWait = () => (end(), (waitSince = 0)))
  }
  // What the wait said goes with it.
  const waited = () => (endWait(), (awaiting = hint.textContent = ''))
  let atDoor = false
  let awaiting = '', next = null, spare = null, depart = null, going = -1, smooth = 16.7, vel = [0, 0], placeTimer = 0
  function* placeAhead(p, i, soft) {
    const desc = p.scenes[i],
      looks = (desc.people ?? []).map((w) => w.look)
    let made = null
    try {
      yield Promise.all([loadSet(), loadCast(looks.map((l) => l.face).filter(Boolean))])
      for (const l of looks) yield* paintAhead(l)
      made = yield* buildSet(desc, { gentle: soft, life: p.id })
      // One's own arms. After the crossing they wear what everybody wears there. Whoever is only just born has one use for them, and the skin
      // of whoever stands at the window.
      if (p.look) {
        const born = desc.form === 'cradle', look = born ? { face: `${looks[0].face}~f4eee2~f4eee2~` } : p.after ? { ...p.look, tint: undefined, face: `${p.look.face ?? faceFor(p.look.skin, p.look.style)}~f4eee2~f4eee2~` } : p.look
        yield loadCast([look.face ?? faceFor(look.skin, look.style)])
        made.own = arms(look)
        made.own.root.visible = true // so that it is made ready with the rest
        made.scene.add(made.own.root)
        yield 'own hands'
      }
      const [x, z] = desc.spawn
      lens.position.set(x, 1.6, z)
      lens.lookAt(0, 1.3, 0)
      lens.updateMatrixWorld()
      // Curtains, people and lamps take their first pose, so what is measured below is what will be seen.
      made.update(0, lens.position, 0.016)
      yield* camera.warm(made.scene, lens, undefined, made.shadowed)
      if (made.own) made.own.root.visible = false // until they have something to do
      made.env = yield* camera.bounce(made.scene, made.centre, made.bounce)
      Object.assign(made, yield* camera.meter(made.scene, made.centre, made.key))
      made.ready = true
      return made
    } finally {
      if (made && !made.ready) camera.settled().then(() => (made.own?.dispose(), made.env?.dispose(), made.dispose()))
    }
  }
  const release = (s) => s && prepare('tidy', function* () {
    s.env?.dispose()
    yield 'tidy'
    // What was painted for this place leaves the graphics memory with it, unless a place still open or being made ready
    // shows it too. The paintings themselves are kept: coming back sends them there again while the room is prepared.
    const shown = (o, seen = new Set()) => (o?.scene?.traverse((m) => [m.material].flat().forEach((k) => k && Object.values(k).forEach((x) => x?.isCanvasTexture && seen.add(x)))), seen),
      held = [set, next?.task.done && next.task.value, spare?.task.done && spare.task.value].flatMap((o) => (o && o !== s ? [...shown(o)] : []))
    for (const x of shown(s)) if (!held.includes(x)) x.dispose()
    yield 'tidy'
    s.dispose()
  }, { always: true })
  /** Begin preparing scene `i` of a life. Asking again for the same place costs nothing; asking for another lets go. */
  function expect(p, i) {
    if (!camera) return null
    const soft = document.body.classList.contains('gentle'),
      key = p.id + i + soft
    if (next?.key === key) return next.task
    if (spare?.key === key) {
      ;[next, spare] = [spare, next]
      return next.task.front()
    }
    // While someone is still choosing, a glance at another life does not throw away the room already made.
    if (i === 0 && !ui.isConnected) free(spare), (spare = next)
    else free(next)
    next = { key, task: prepare('place ' + p.id + ' ' + (i + 1), () => placeAhead(p, i, soft), { first: true }) }
    return next.task
  }
  function free(place) {
    if (!place) return
    if (place.task.done) release(place.task.value)
    else place.task.cancel()
  }
  function forget() {
    free(next)
    free(spare)
    next = spare = null
  }
  // A part of the journey, or a place, says its name once: slowly there, slowly gone. Coming back to it stays quiet.
  function name(small, big, once) {
    if (titled.has(once)) return
    titled.add(once)
    const el = $('.life-place')
    el.innerHTML = '<small></small><strong></strong>'
    el.querySelector('small').textContent = small
    el.querySelector('strong').textContent = t(big)
    // Upper left, unless somebody's head is there: then upper right.
    // The shared camera may still hold the valley position needed on return.
    const labelCam = lastCam?.clone(false)
    labelCam?.position.copy(eye)
    labelCam?.rotation.set(pitch, yaw, 0, 'YXZ')
    labelCam?.updateMatrixWorld()
    const there = [...(set?.cast ?? []).map((p) => p.figure), body, loved?.figure].some((f) => f?.head && labelCam && (f.head.getWorldPosition(tmp).project(labelCam), tmp.z < 1 && tmp.x > -1.05 && tmp.x < 0.1 && tmp.y > 0.35 && tmp.y < 1.25))
    el.classList.toggle('other', there)
    el.classList.add('shown')
    clearTimeout(placeTimer)
    placeTimer = setTimeout(() => el.classList.remove('shown'), 5200)
  }
  async function open(i) {
    if (busy || going === i) return
    const mine = visit,
      step = ++motion,
      stale = () => mine !== visit || step !== motion
    going = i
    let made = pre && i === 0 ? set : null,
      lost = false
    if (!bare && !made) {
      const task = expect(life, i)
      if (!task.done) {
        // Not ready yet: stay here, stay free to move, and give the work most of each frame.
        const word = setTimeout(() => !stale() && (awaiting = hint.textContent = t(i ? 'The next place is nearly ready' : 'Preparing the day')), i ? 3000 : 350)
        wait()
        try {
          await task.rush()
        } catch (error) {
          console.warn(error)
          if (!stale()) (bare = textOnly = lost = true)
        }
        clearTimeout(word)
        if (stale()) return
      }
      made = task.value ?? null
    }
    waited()
    busy = true
    clearWords()
    if (!pre && !atDoor) await fade(1, 260)
    if (stale()) return
    atDoor = false
    const first = pre
    pre = false
    if (made) {
      const old = set
      if (!first) {
        if (next && next.task.value !== made) free(next)
        next = null
      }
      set = made, (task = null)
      if (old && old !== made) release(old)
      // Sharpness is settled between places. Only a card that keeps falling behind lowers it on the way (main.ts).
      if (smooth > 21) camera.sharp.value = max(0.7, camera.sharp.value - 0.12)
      else if (smooth < 17.4 && camera.sharp.value < 1) camera.sharp.value = min(1, camera.sharp.value + 0.06)
    }
    index = i
    going = -1
    const desc = life.scenes[i],
      last = i === life.scenes.length - 1
    lineQueue = []
    phase = 'life'
    seated = rose = false
    saturation = 1
    thin = 0
    ;[eye.x, eye.z, yaw] = desc.spawn
    eye.y = 1.6
    pitch = desc.spawn[3] ?? -0.05
    vel = [0, 0]
    focus = held = pending = doing = null
    echo = ''
    // What was chosen earlier has left something here. Both are built, since the room is made before the choice is.
    if (set) {
      for (const th of set.things) if (th.way || th.when) th.group.visible = th.ring.visible = stands(th)
      set.every ??= set.things // the checks also look at what the other choice would have left
      set.things = set.things.filter(stands)
      for (const th of set.things) th.text = told(th)
    }
    dropGuests()
    onTouched?.()
    if (testing && set) for (const what of faults()) console.error('Bad placing · ' + what)
    // A little light of attention: whoever the entrant turns to can be seen.
    fill = set?.fill
    dissolve = 0
    rise = wanderT = gateT = 0
    inGate = false
    lightShown = spoke = false
    word = null
    setStage(0, desc.place)
    scape.set(desc.sound, 0.9)
    scape.clarity(1)
    offer(null)
    caption.hidden = true
    const naming = () => name(life.after ? t('Life after Life') : life.name + ' · ' + t(i === 0 ? 'One day' : last ? 'The last day' : 'Another day'), desc.place, i)
    if (!walkingIn) naming() // out of the pale light, once it can be read
    goal = null
    doorway = false
    busy = false
    // What comes next starts now, while this place is being lived in.
    if (!bare) last ? life.after || prepareDeparture() : expect(life, i + 1)
    await fade(0, walkingIn ? (gentle ? 700 : 2200) : first ? 900 : 520)
    if (walkingIn && !stale()) (walkingIn = false), (veil.style.background = '#05070c'), naming()
    if (stale()) return
    lineT = -beat()[0]
    tell([desc.open].flat())
    if (set) life.after?.dress?.(set, desc, gentle)
    if (!textOnly && last && life.turned && life.turn) lineQueue.push(['', life.turn[life.turned].later, { gated: true }])
    if (textOnly) buildScript()
    if (lost) hint.textContent = t('The scenery could not be opened. The day goes on in words.')
  }
  // ---------- the departure, made while the last room is still being lived in ----------
  function prepareDeparture() {
    const home = set,
      p = life,
      desc = p.scenes[index],
      d = desc.passing
    if (!home || !d) return
    depart = prepare('departure ' + p.id, function* () {
      const kit = { home, roots: [] }
      let whole = false
      try {
      const hide = (o) => ((o.visible = false), home.scene.add(o), kit.roots.push(o), o)
      // One after another: opening a person's file takes a moment that no slice of work can divide.
      for (const face of [p.look.face, d.loved?.look.face, GUIDE].filter(Boolean)) yield loadCast([face])
      yield* paintAhead(p.look)
      kit.body = figure({ ...p.look })
      kit.body.pose(d.lie ? 'lie' : 'sit').rest()
      kit.body.root.position.set(d.seat[0], d.lie ? 0.51 : 0, d.seat[1])
      kit.body.root.rotation.y = d.lie ? 0 : d.seat[2] ?? 0
      if (!d.lie) kit.body.fit(home.scene, d.arms) // on the chair that stands there, not through it
      hide(kit.body.root)
      yield 'body'
      if (d.loved && !home.cast.some((c) => c.name === d.loved.name)) {
        yield* paintAhead(d.loved.look)
        kit.loved = figure({ ...d.loved.look, height: tall(d.loved.look.age) })
        hide(kit.loved.root)
        yield 'loved one'
      }
      kit.guide = figure({ face: GUIDE, spirit: true })
      hide(kit.guide.root)
      yield 'guide'
      Object.assign(kit, lantern())
      hide(kit.beacon)
      hide(kit.tunnel)
      yield 'lantern'
      kit.streets = yield* neighbourhood({ scene: desc, life: p.id, gentle })
      hide(kit.streets.group)
      // Bounds of a garden or a street that can thin: the same materials, already in their see-through form.
      const ghosts = new T.Group(),
        pairs = []
      if (kit.streets.open) home.walls.traverse((m) => m.isMesh && pairs.push(m))
      for (const m of pairs) {
        const ghost = m.material.clone()
        ghost.transparent = true
        ghost.depthWrite = false
        m.userData.full = ghost.opacity
        m.userData.ghost = ghost
        const stand = new T.Mesh(m.geometry, ghost)
        ghosts.add(stand)
      }
      ghosts.position.y = -40
      hide(ghosts)
      yield 'ghosts'
      kit.streets.shell.visible = true // drawn once with the rest
      yield* camera.warm(home.scene, lens, kit.roots)
      kit.streets.shell.visible = false
      home.scene.remove(ghosts)
      kit.roots.splice(kit.roots.indexOf(ghosts), 1)
      whole = true
      return kit
      } finally {
        if (!whole) camera.settled().then(() => freeKit(kit))
      }
    })
  }
  // Free what was made for one departure: people, the lantern's passage, the streets.
  function freeKit({ body, loved, guide, beacon, tunnel, streets }) {
    streets?.dispose()
    for (const f of [body, loved, guide]) f?.dispose()
    for (const group of [beacon, tunnel])
      group?.traverse((o) => {
        if (o.isLight) return
        o.geometry?.dispose?.()
        o.material?.map?.dispose()
        o.material?.dispose?.()
      })
  }
  function dropGuests() {
    if (depart?.done) freeKit(depart.value)
    else depart?.cancel()
    depart = null
    mist.style.opacity = haze = 0
    body = loved = beacon = guide = tunnel = exterior = streets = null
  }
  // Every beat in words, one key at a time. Works without any scene files.
  function buildScript() {
    const d = life.scenes[index],
      things = d.things.filter(stands).map((th) => ({ ...th, text: told(th) })),
      people = (d.people ?? []).filter((p) => !p.later).map((p) => ({ ...p })),
      last = index === life.scenes.length - 1
    // A choice in words. The smaller one comes first.
    const asked = (list) =>
      list.sort((a, b) => (turnHere(a) === life.turn) - (turnHere(b) === life.turn)).flatMap((th) => [
        // Of things among which one chooses one, the rest are passed over once it is chosen.
        () => (th.one && things.some((o) => o.one && o.mended && !o.seen) ? (scriptStep++, advanceScript()) : life.after ? say(th.label, th.text) : examine(th, true)), // which evening this is has to be said
        () => {
          const { act, leave } = turnHere(th),
            take = (way, { text, go }) => () => { const stays = choose(way, th); return go && !stays ? 0 : text || stays ? offer('Continue', advanceScript) : advanceScript() }
          offer(act.label, take('act', act), leave.label, take('leave', leave))
        },
      ])
    script = [
      ...asked(things.filter((th) => turnHere(th) && th.first)),
      ...(last && life.turned && life.turn ? [() => say('', life.turn[life.turned].later, { gated: true })] : []),
      ...things
        .filter((th) => !turnHere(th) && !deedHere(th))
        .map((th) => () => (reachable(th, things) ? examine(th, true) : advanceScript())),
      ...people.map((p) => () => (reachable(p, things) ? speakTo(p) : advanceScript())),
      ...asked(things.filter((th) => turnHere(th) && !th.first)),
      // What the hands do comes last, so that the closing line answers its last step.
      ...things.filter(deedHere).flatMap((th) => [
        // Left alone, it is passed over together with the closing line that would answer it.
        () => (examine(th, true), offer(life.deed.steps[0][0], advanceScript, 'Leave it be', () => ((scriptStep += life.deed.reply ? 3 : 2), advanceScript()))),
        () => (say('', life.deed.steps[0][3]), (life.step = 1), life.deed.reply || offer(life.deed.steps[1][0], () => ((life.acted = true), advanceScript()), 'Leave it be', () => ((scriptStep += 1), advanceScript()))),
        ...(life.deed.reply ? people.filter((p) => p.before).map((p) => () => (speakTo(p), offer(life.deed.steps[1][0], () => ((life.acted = true), advanceScript()), 'Leave it be', () => ((scriptStep += 1), advanceScript())))) : []),
      ]),
      // The scene's own closing only holds if it agrees with what was chosen here.
      () => {
        const { at, closeAfter } = life.turn ?? {}
        if (!d.close || (at?.[0] === index && life.turned && closeAfter !== life.turned && closeAfter !== 'both')) return advanceScript()
        say('', d.close)
      },
      // Someone who was there for what the hands did has a word about it afterwards.
      ...(life.deed?.at[0] === index && !life.deed.reply ? people.filter((p) => p.before).map((p) => () => (life.acted ? speakTo(p) : advanceScript())) : []),
      ...(d.passing
        ? [
            () => {
              if (!reachable(d.passing, things)) return leaveScene()
              sitStep = scriptStep - 1
              sit()
              offer('Continue', advanceScript, 'Stand up again', standUp)
            },
            ...d.passing.lines.map((l) => () => (say(...(Array.isArray(l) ? l : ['', l]), { gated: true }), offer('Continue', advanceScript, 'Stand up again', standUp))),
            // What one can do while sitting there is offered in words as well.
            ...(d.passing.act ? [() => offer(d.passing.act.label, () => (gestured(d.passing.act), offer('Go on', advanceScript)), 'Go on', advanceScript)] : []),
            () => restEyes(),
          ]
        : [() => leaveScene()]),
    ]
    scriptStep = 0
    offer('Continue', advanceScript)
  }
  function advanceScript() {
    if (busy) return
    // Where one is comes first, also for somebody who presses on before it has been said.
    if (!scriptStep && lineQueue.length) return lineQueue[0][2]?.does?.(), say(...lineQueue.shift())
    const step = script[scriptStep++]
    if (!step) return
    lineQueue = []
    offer('Continue', advanceScript)
    step()
  }
  function departureScript() {
    const d = life.scenes[index].passing,
      who = d.loved
    script = [
      ...above().filter(Boolean).map((l) => () => say('', l, { gated: true })),
      () => say('', d.after, { gated: true }),
      () => offer('Lay a hand on your own hand', () => (layHand(), offer('Continue', advanceScript)), 'Leave it be', advanceScript),
      ...(who
        ? [
            () => {
              say(who.name, lovedLine(who), { gated: true })
              offer('Speak to ' + plainly(who.name), () => (unheard(), offer('Continue', advanceScript)), 'Leave the room to them', () => ((farewell = 'quiet'), advanceScript()))
            },
          ]
        : [() => offer('Say something out loud', () => (unheard(), offer('Continue', advanceScript)), 'Leave it unsaid', advanceScript)]),
      () => (setStage(3), (phase = 'wander'), say('', drift()[0], G)),
      ...drift().slice(1).map((l) => () => say('', l, G)),
      () => say('', life.far ?? common.light, G),
      () => say('Lia', LAMP, G),
      () => offer('Hold your hands to the lamp', () => (holdLamp(), offer('Continue', advanceScript)), 'Leave it be', advanceScript),
      () => (setStage(4), say('', gate()[0], G)),
      ...gate().slice(1).map((l) => () => say('', l, G)),
      () => finish(),
    ]
    scriptStep = 0
    offer('Continue', advanceScript)
  }
  // What is still to be decided about a thing: this life's turning point, the small choice in its first place, or a way
  // to mend what stayed open. Null when nothing is.
  const lovedLine = (who) => life.turn?.loved?.[life.turned] ?? who.line
  const isAt = (c, th) => c?.at[0] === index && c.at[1] === th.id
  const turnHere = (th) => (!life.turned && isAt(life.turn, th) ? life.turn : !life.picked && isAt(life.second, th) ? life.second : th.mend && !th.mended ? th.mend : null)
  // Some things stand here only after one way of an earlier choice, and some words know that the hands left something be.
  const stands = (th) => (!th.way || th.way === life.turned) && (!th.when || th.when === life.picked)
  const told = (th) => th.says ?? ((!life.acted && th.undone) || th.text)
  function decide(th) {
    const { act, leave } = turnHere(th),
      take = (way) => () => (choose(way, th), (pending = null))
    offer(act.label, take('act'), leave.label, take('leave'))
  }
  function vanish(th) {
    if (!th.group) return
    th.group.visible = th.ring.visible = false
    set.things = set.things.filter((x) => x !== th)
    if (held === th) held = null
  }
  function choose(way, th) {
    const what = turnHere(th),
      { [way]: chosen, closeAfter } = what,
      close = life.scenes[index].close
    if (what !== life.turn) return lesser(what, way, th)
    life.turned = way
    held = null
    scape.touch()
    say('', chosen.text)
    for (const p of set?.cast ?? []) p.figure?.follow(chosen.text, pace(chosen.text))
    // What was chosen has the room to itself until it has been read or heard. A press moves on sooner.
    echo = chosen.text
    if (life.turn.says?.[way].startsWith('(')) for (const p of set?.cast ?? []) if (p.pose === 'lie') p.figure?.sleep()
    for (const th of set?.things ?? [])
      if (th.id === life.turn.at[1]) {
        th.text = chosen.text
        if (th.make === 'mobile' && /^You turn it/.test(chosen.text)) turnOver(th)
      }
    if (!textOnly && close && (closeAfter === way || closeAfter === 'both')) lineQueue = [['', close, {}]]
  }
  // ---------- one's own hands ----------
  // What they are busy with: { kind, th or at, t, from, until }. What is held up to be looked at is always held by them.
  const occupy = (kind, more = {}) => set?.own && !textOnly && (task = { kind, t: 0, from: 0, until: 5, ...more })
  const measured = ({ group, make }) => {
    const thin = FLAT.has(make) || make === 'phone'
    const b = new T.Box3(), one = new T.Box3()
    group.traverse((o) => { if (o.isMesh && o.visible && o.geometry) o.geometry.boundingBox ?? o.geometry.computeBoundingBox(), b.union(one.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)) })
    const c = b.getCenter(new T.Vector3()), r = b.getSize(new T.Vector3()).multiplyScalar(0.5)
    return [c, { wide: Math.max(r.x, r.z), low: -r.y, high: r.y, thin }]
  }
  function reaching(dt) {
    if (textOnly || !set?.own || (life.scenes[index].form === 'cradle' && phase !== 'passing')) return null
    const g = grips(eye, yaw)
    if (task && (task.t += dt) > task.until) task = null
    if (held?.group && phase === 'life') {
      const [c, size] = measured(held)
      if (hypot(c.x - eye.x, c.z - eye.z) > 0.72) return null // too big to lift: it is looked at where it stands
      return g.under(c, size, size.wide > 0.085)
    }
    const th = doing?.th ?? task?.th
    if (th?.group?.visible && !task?.at) {
      const [c, size] = measured(th)
      if (hypot(c.x - eye.x, c.z - eye.z) > 1.15 || task?.t < task?.from) return null // set down out of reach, it has been let go
      return c.y > eye.y - 0.45 ? g.under(c, size, size.wide > 0.085) : g.over(c, size)
    }
    if (!task || task.t < task.from) return null
    if (task.kind === 'small') {
      // It finds the finger wherever the large hand has come to rest.
      task.tips ??= ['L', 'R'].map((s) => { let b = null; set.cast[0].figure.root.traverse((o) => (o.isBone && o.name.endsWith(s + '_Finger11') ? (b = o) : 0)); return b }).filter(Boolean)
      const near = task.tips.map((b) => b.getWorldPosition(new T.Vector3())).sort((a, b) => a.distanceTo(eye) - b.distanceTo(eye))[0]
      return near?.distanceTo(eye) < 0.85 ? g.small(near) : null
    }
    return task.kind === 'dip' ? g.dip(task.at) : task.kind === 'warm' ? g.warm(task.at ?? eye.clone().add(new T.Vector3(-sin(yaw), 0, -cos(yaw)))) : task.kind === 'over' ? g.over(task.at, { high: 0 }) : task.kind === 'give' ? g.give(task.at) : g.open(task.kind === 'open')
  }
  // A smaller choice, or something mended: what it does to the thing is seen at once.
  function lesser(what, way, th) {
    const { text, to, gone, go } = what[way]
    if (go) return scape.touch(), go(th)
    held = null
    scape.touch()
    if (what === life.second) life.picked = way
    else if (way === 'leave') return void ((th.leftBe = true), what.act.bed && folded(th), text && say('', text)) // said once is enough: from now on only E asks
    else (th.mended = true), th.way && (life.amended = true)
    if (what[way].did) life.after?.did?.(what[way].did, set)
    if (what[way].hands) occupy(what[way].hands, what[way].hands === 'warm' ? { from: 1, until: 9 } : {})
    else if (!what[way].stand && !what[way].bed && !gone && th.group) occupy('over', { th, until: what[way].moves ? what[way].moves.at(-1)[0] + 0.3 : 3.2 })
    if (what[way].sends || what[way].stirs) set?.use({ sends: what[way].sends, stirs: what[way].stirs })
    if (what[way].moves && th.home && !textOnly) set?.use(Object.assign(Object.create(th), { moves: what[way].moves, brings: null, stirs: null, sends: null }))
    // A sound that everybody listens to with their eyes closed, until it has gone.
    if (what[way].hush && !textOnly) {
      const here = visit, { sound } = life.scenes[index]
      scape.bell()
      for (const s of sound) scape.lower(s, 0.12)
      for (const [i, p] of set.cast.entries()) setTimeout(() => here === visit && p.figure.shut(), 700 + i * 350)
      // Their eyes close, and one's own. When they open again, whoever has not moved is looking at the others, who are still listening.
      const x = eye.x, z = eye.z, was = yaw, stays = () => here === visit && !done, still = () => stays() && phase === 'life' && hypot(eye.x - x, eye.z - z) < 0.05 && Math.abs(yaw - was) < 0.05
      setTimeout(() => still() && fade(1, 1500), 1300)
      setTimeout(() => (still() ? ((yaw = Math.atan2(eye.x, eye.z)), (pitch = -0.1)) : stays() && fade(0, 600)), 3000) // whoever walks on is not left in the dark
      setTimeout(() => stays() && fade(0, 2600), 6200)
      setTimeout(() => stays() && (sound.forEach((s) => scape.lower(s, 1)), set.cast.forEach((p) => p.figure.wake())), 8800)
    }
    if (what[way].bed && !textOnly) return void (vanish(th), bearAway(th, text))
    // Some mornings one can go and stand in.
    if (what[way].stand && !textOnly) {
      const [x, z, a, low = -0.02] = what[way].stand, here = visit
      fade(1, gentle ? 700 : 400).then(() => here === visit && ((eye.x = x), (eye.z = z), (yaw = a), (pitch = low), fade(0, 900)))
    }
    say('', text)
    if (!textOnly) for (const p of set?.cast ?? []) p.figure?.follow?.(text, pace(text))
    echo = th.text = text
    if (to && th.home) th.home.set(...(th.at = to))
    if (!textOnly && (what[way].sees || what[way].sends || to || what[way].moves)) watch = { th: to || what[way].moves ? th : null, who: !to && set?.cast.find((p) => p.name === what[way].sends?.[0][0]), at: what[way].sees, t: clock }
    if (gone) vanish(th)
    else if (what !== life.second && th.then) {
      for (const o of th.group.children) o.visible = o === th.then
      // What was written on it can be read, and it goes back to its place by itself.
      held = th
      th.byItself = true
      taken = [eye.x, eye.z]
    }
  }
  // The sheet is put away, and those who held it have their hands free.
  function folded(th) {
    vanish(th)
    for (const p of set?.cast ?? []) if (th.mend.act.bed.includes(p.name)) p.figure.hands(''), (p.line = '(They nod to you. The sheet is folded, and lies where it can be found again.)')
  }
  // Two people carry whoever lets them to the bed, feet first, and walk on either side.
  function bearAway(th, text) {
    const { seat } = life.scenes[index].passing, two = th.mend.act.bed.map((n) => set.cast.find((p) => p.name === n)), here = visit
    say('', text)
    offer(null)
    borne = { t: 0, th, two, way: new T.CatmullRomCurve3([[eye.x, eye.z], [1.2, -0.55], [-1.6, -0.6], [-2.75, 0.1], [seat[0], seat[1]]].map(([x, z]) => new T.Vector3(x, 0, z))), yaw, here }
    if (!gentle) for (const p of two) p.figure.walk(true, 0.7), p.block?.fill(1e4)
  }
  function borneOn(dt) {
    const b = borne
    if (b.here !== visit || phase !== 'life') {
      // Whoever skips ahead meanwhile lies there at once, and the two who carried come to rest.
      if (b.here === visit) b.two.forEach((p) => p.figure.walk(false)), folded(b.th)
      return void (borne = null)
    }
    // Gently: the words are read to their end, then a breath of dark, and one lies there.
    if (gentle) {
      if (!b.dark && lineT > lineHold && hushed()) (b.dark = true), fade(1, 700).then(() => b.here === visit && phase === 'life' && (folded(b.th), (borne = null), sit(), fade(0, 900)))
      return
    }
    b.t = min(1, b.t + dt / 9.5)
    const k = T.MathUtils.smoothstep(b.t, 0, 1), at = b.way.getPoint(k), on = b.way.getTangent(min(0.99, k)), a = Math.atan2(-on.x, -on.z), down = T.MathUtils.smoothstep(b.t, 0, 0.16)
    eye.set(at.x, 1.6 - 0.62 * down + 0.008 * sin(clock * 5) * (1 - k), at.z)
    // Feet first, and at the bed the feet go to its foot.
    const end = T.MathUtils.smoothstep(b.t, 0.62, 0.95), want = a + Math.atan2(sin(-a), cos(-a)) * end
    yaw = b.yaw + Math.atan2(sin(want - b.yaw), cos(want - b.yaw)) * down
    pitch = 0.06 + 0.12 * k
    b.two.forEach((p, i) => {
      if (b.t > 0.84) return void p.figure.walk(false)
      const side = i ? 1 : -1, x = at.x - 0.42 * sin(a) + side * 0.62 * cos(a), z = at.z - 0.42 * cos(a) - side * 0.62 * sin(a), root = p.figure.root, near = 1 - Math.exp(-dt * 5)
      root.position.x += (x - root.position.x) * near, root.position.z += (z - root.position.z) * near
      p.at[0] = root.position.x, p.at[1] = root.position.z
      root.rotation.y += Math.atan2(sin(a + PI - root.rotation.y), cos(a + PI - root.rotation.y)) * near
    })
    // They step back to the window, and leave one to rest.
    if (b.t === 1) (borne = null), folded(b.th), set.use({ sends: b.two.map((p, i) => [p.name, i ? 1.9 : 0.4, -1.55, 0.5 + i * 0.7]) }), sit()
  }
  let borne = null
  // `later`: it comes to hand at once, and its words wait for whoever is still speaking.
  function examine(th, quick, byItself = false, later = false) {
    th.seen = true
    th.away = false
    th.byItself = byItself
    taken = [eye.x, eye.z]
    held = quick || th.moves || th.id === 'hand' || (deedHere(th) && !life.deed.hold) ? null : th
    if (!quick && deedHere(th)) (doing = { th, t: 9 }), (life.step ??= 0)
    // Played where it stands, it turns its strings to whoever plays.
    if (doing?.th === th && th.make === 'guitar') th.facing = Math.atan2(eye.x - th.home.x, eye.z - th.home.z)
    // Hold a thing at the distance its size asks for, with its middle near the centre of the view.
    if (th.group && !th.far) {
      const b = new T.Box3().setFromObject(th.group),
        r = b.getSize(tmp).length() / 2
      th.far = max(0.42, min(1.25, 0.24 + r * 1.75))
      th.drop = (b.max.y + b.min.y) / 2 - th.group.position.y + 0.02
    }
    heldT = 0
    scape.touch()
    if (th.did) life.after?.did?.(th.did, set)
    if (th.did === 'wash' && set?.form?.water) occupy('dip', { at: set.form.water(), until: 6.5 })
    else if (th.moves) occupy('over', { th, until: th.moves.at(-1)[0] + 0.3 })
    if (th.moves || th.brings || th.stirs) (eye.yaw = yaw), set?.use(th)
    // What is for somebody is taken to them: a breath of dark, and one stands by them with it. Whoever has walked off stays where they are.
    if (th.serves && !textOnly) {
      const [when, x, z, a, low] = th.serves, here = visit, stays = () => here === visit && phase === 'life' && hypot(eye.x - taken[0], eye.z - taken[1]) < 0.5
      setTimeout(() => stays() && fade(1, 450).then(() => (stays() && ((eye.x = x), (eye.z = z), (yaw = a), (pitch = low), (taken = [x, z])), here === visit && fade(0, 800))), when * 1000)
    }
    if (th.sends && !textOnly) watch = { who: set.cast.find((p) => p.name === th.sends[0][0]), t: clock + 2 }
    taught.touch = true
    // Walked away from and come back to before the answer: the answer comes first.
    const owed = deedHere(th) && lineQueue.find(([, , o]) => o.by)
    const close = th.key && life.deed?.at[0] !== index && !(life.turn?.at[0] === index) && !textOnly && life.scenes[index].close
    if (later) return void (lineQueue = [['', th.text, { th }], ...(close ? [['', close, {}]] : [])])
    owed ? speakTo(owed[2].by) : say(quick ? th.label : '', th.text)
    const here = index
    if (close) setTimeout(() => phase === 'life' && here === index && !lineQueue.length && tell([close]), 400)
  }
  // What this life does with its hands. Each press is one step; the scene's own closing line answers the last.
  const deedHere = (th) => !life.acted && life.deed?.at[0] === index && life.deed.at[1] === th.id
  function takeStep() {
    if (!doing || life.acted) return
    offer(null)
    const { th } = doing,
      { steps, quiet } = life.deed,
      [, motion, noise, line] = steps[life.step++],
      last = life.step === steps.length
    if (doing.motion === 'flip') turnOver(th)
    carry(doing, 1)
    doing.motion = motion
    doing.step = life.step - 1
    if (motion === 'lay' || (last && motion === 'still')) held = null // whoever looks up has put it down
    doing.t = 0
    scape.act(noise)
    if (quiet) scape.lower(quiet, last ? 0 : 0.35)
    if (last) {
      life.acted = true
      th.text = th.after ?? life.scenes[index].close
      th.label = life.deed.done ?? th.label
    }
    if (th.then && life.step === (th.make === 'mobile' ? 1 : 2)) for (const o of th.group.children) o.visible = o === th.then
    say('', line ?? life.scenes[index].close)
    // Whoever was asked, answers.
    if (life.deed.reply && life.step === 1) for (const p of set.cast) if (p.before) lineQueue = [[p.name, p.line, { by: p }]]
    if (last) for (const p of set.cast) if (p.pose !== 'lie') p.figure?.nod()
  }
  // Lying on its other face, a thing rests on its own thickness.
  function turnOver(th) {
    th.roll += PI
    th.over = !th.over
    th.home.y += (th.make === 'mobile' ? 0.009 : 0.005) * (th.over ? 1 : -1)
  }
  /** However the hands come to rest: a turn is completed, and what was put on goes with the person. */
  function endDeed() {
    if (!doing) return
    const { th, motion, step } = doing
    doing = null
    if (motion === 'flip') turnOver(th)
    carry({ th, motion, step }, 1)
    if (!life.acted || !(life.deed.worn || motion === 'stow')) return
    vanish(th)
  }
  // Some things are carried to where they belong, and stay there: a plate into the rack, the guitar into its case.
  const RACK = [[1.25, 1.068, -2.65], [1.3, 1.068, -2.65]]
  const upright = new T.Quaternion().setFromEuler(new T.Euler(0, 0, PI / 2 - 0.12)),
    spot = new T.Vector3(),
    turned = new T.Quaternion()
  const span = { scrub: 2.8, stow: 3.6 }
  function carry({ th, motion, step }, k) {
    const { loose, case: box } = th.group.userData
    if (motion === 'scrub' && loose?.[step] && loose[step].parent !== set.scene) {
      // Washed over the pile first, then across.
      const plate = loose[step],
        from = 0.0066 * (4 - step),
        go = T.MathUtils.smoothstep(k, 0.5, 1),
        rub = k < 0.5 ? sin(PI * k * 2) * (gentle ? 0.4 : 1) : 0
      plate.parent.updateWorldMatrix(true, false)
      plate.parent.worldToLocal(spot.set(...RACK[step]))
      plate.position.set(0.04 * rub * sin(k * 8 * PI), from + 0.03 * T.MathUtils.smoothstep(k, 0, 0.12) * (1 - go), 0.03 * rub * cos(k * 8 * PI)).lerp(spot, go)
      plate.position.y += 0.12 * sin(PI * go)
      plate.parent.getWorldQuaternion(turned).invert().multiply(upright)
      plate.quaternion.identity().slerp(turned, go)
      const { foam } = plate.userData // rubbed off before it is carried over
      if (foam) foam.scale.setScalar(1 - 0.7 * T.MathUtils.smoothstep(k, 0.1, 0.48)), (foam.visible = k < 0.48)
      // Once there it belongs to the rack, and the pile can be lifted without it.
      if (k === 1) set.scene.attach(plate)
    }
    if (motion === 'stow' && box) {
      const go = T.MathUtils.smoothstep(k, 0, 0.6),
        { group, home, facing } = th
      group.position.lerpVectors(home, spot.set(box.position.x, 0.072, box.position.z), go)
      group.position.y += 0.35 * sin(PI * go)
      group.rotation.set(-PI / 2 * go, facing + (box.rotation.y - facing) * go, 0)
      box.userData.lid.rotation.y = -1.95 * (1 - T.MathUtils.smoothstep(k, 0.66, 1))
    }
  }
  // Where the hands have moved it, k of the way through one step.
  const moved = { x: 0, y: 0, z: 0, ry: 0, rz: 0 }
  function handle(d) {
    const k = min(1, d.t / 1.7),
      e = sin(PI * k) * (gentle ? 0.4 : 1)
    Object.assign(moved, { x: 0, y: 0, z: 0, ry: 0, rz: 0 })
    if (d.motion === 'sweep') {
      // Out of the bucket, onto the open floor in front of whoever holds it, and from side to side.
      const { home } = d.th,
        far = hypot(eye.x - home.x, eye.z - home.z) || 1,
        out = min(1, 3 * sin(PI * k)) * 0.5,
        side = 0.3 * e * sin(k * 4 * PI),
        [x, z] = [(eye.x - home.x) / far, (eye.z - home.z) / far]
      ;(moved.x = x * out - z * side), (moved.z = z * out + x * side)
    }
    if (d.motion === 'wind') moved.ry = 0.3 * e * sin(k * 5 * PI)
    if (d.motion === 'rub') moved.x = 0.008 * e * sin(k * 12 * PI)
    if (d.motion === 'dip') moved.y = -0.016 * e
    if (d.motion === 'lift') moved.y = 0.04 * e
    if (d.motion === 'pluck') moved.rz = 0.012 * (1 - k) * sin(d.t * 42) * (gentle ? 0 : 1)
    if (d.motion === 'flip') (moved.rz = PI * k * k * (3 - 2 * k)), (moved.y = 0.03 * e)
    return moved
  }
  // Whoever was there when the choice was made speaks from after it.
  const lineOf = (p) => p.told?.[life.turned] ?? ((life.turn?.at[0] === index && life.turn.says?.[life.turned]) || (p.before && life.deed?.at[0] === index && (life.deed.reply ? life.step > 0 : life.acted) ? p.line : p.since?.[life.picked] || p.before || p.line))
  function speakTo(p) {
    // The offer to speak rests until the entrant has turned away; turning back, it can be asked again.
    p.spoken = p.rested = taught.touch = true
    p.away = false
    lineQueue = lineQueue.filter(([, , o]) => o.by !== p)
    // Asked a second time, nobody recites: they have a short word of their own (`again` in turns.js).
    const full = lineOf(p),
      line = p.said === full && p.again && !full.startsWith('(') ? p.again : full
    p.said = full
    say(p.name, line)
    if (!p.figure) return
    if (p.shifts) set.use({ slides: [p, ...p.shifts] }), (p.shifts = null) // they make room, once
    speaker = p.figure
    if (p.pose !== 'lie') p.figure.nod(true)
    if (!line.startsWith('(')) p.figure.speak(line, pace(line))
  }
  const meet = ({ kind, ref }, byItself = false, later = false) => {
    if (kind === 'person') return speakTo(ref)
    pending = turnHere(ref) ? ref : null
    examine(ref, false, byItself, later)
    onTouched?.(ref.id)
  }
  function leaveScene() {
    if (index + 1 < life.scenes.length) set?.openDoor(), open(index + 1)
    else if (life.after) set?.openDoor(), out('on')
  }
  /** A place of the valley ends by walking out of it, back to the same stop, and never by a passing. */
  async function out(how, dark = false) {
    if (done) return
    done = busy = true
    motion++
    endWait()
    offer(null)
    clearWords()
    const mine = visit,
      { after } = life
    veil.style.background = dark ? '#05070c' : LIGHT
    await fade(1, gentle ? 400 : 1000)
    if (mine !== visit) return
    leave()
    after.done(how)
  }
  // The light thins only after the entrant chooses to sit. Nothing is shown of why.
  function sit() {
    const d = life.scenes[index].passing
    const [x, z, a] = d.seat
    phase = 'passing'
    opened = false
    afloat = null // from now on in the place one sits in, not the last one
    stirred = -1
    still = 0
    goal = null
    vel = [0, 0]
    seated = taught.sit = true
    rose = false
    eye.set(x, d.eye ?? (d.stand ? 1.5 : d.lie ? 0.95 : 1.12), z)
    yaw = (a ?? 0) + PI
    pitch = d.pitch ?? (d.eye ? -0.24 : d.lie ? 0.25 : d.stand ? (set?.cast[0]?.pose === 'sit' ? -0.24 : -0.1) : -0.05) // whoever is visited stays clear of the words
    held = pending = focus = null
    glimmer = 1
    caption.hidden = true
    audio.pause()
    // Someone sitting close is what one looks at.
    const near = !d.ahead && set?.cast.find((p) => p.pose !== 'lie' && hypot(p.at[0] - x, p.at[1] - z) < 2.4)
    if (near) {
      yaw = Math.atan2(eye.x - near.at[0], eye.z - near.at[1])
      pitch = 0.05
    }
    life.after ? setStage(0, life.scenes[index].place) : setStage(1)
    // Sound thins with the light. No heartbeat and no monitor: nothing here measures a life.
    scape.set(life.scenes[index].sound.filter((s) => !['voices', 'keys', 'monitor'].includes(s)), 0.8)
    if (d.did) life.after?.did?.(d.did, set)
    if (d.turns) set?.turn(d.turns)
    if (life.after) for (const p of set?.cast ?? []) p.figure.settle?.()
    if (d.sleeps) setTimeout(() => phase === 'passing' && set?.cast.find((p) => p.name === d.sleeps)?.figure.sleep(), 7000)
    if (!textOnly) {
      tell(d.lines, { gated: true }, life.pace?.[1])
      offer(null, null, d.stand ? 'Step back' : 'Stand up again', standUp)
    }
  }
  // One gesture may be made where one sits. Those who are there answer it in the same way.
  let opened = false,
    gaze = null, // where one's own look goes by itself for a moment: [yaw, pitch, seconds left]
    afloat = null // sitting in a boat that carries whoever is in it
  function gestured({ text, did, sends, lifts, holds, shows, board, hands: mine, meets, lays, answers, looks, after = 0 }) {
    opened = true
    if (looks && !gentle && !textOnly) gaze = [...looks, 4]
    if (mine) occupy(mine, { at: meets && new T.Vector3(...meets), from: after, until: 1e4 })
    if (board && !textOnly && set?.form?.board) {
      // Into the boat: a breath of dark, and one sits in it, with what was laid there.
      const here = visit
      fade(1, gentle ? 700 : 500).then(() => {
        if (here !== visit) return // the next place has a veil of its own
        if (phase !== 'passing') return fade(0, 600)
        const laid = set.things.filter((th) => th.one && th.mended)
        afloat = { laid: laid.map((th) => [th, th.home.clone()]), turn: set.form.board() }
        yaw = afloat.turn
        pitch = -0.02
        fade(0, 1100)
      })
    }
    offer(null)
    // Whoever it is held out to puts a hand into it, and looks at whose it is.
    if (lays && !textOnly && meets) {
      const here = visit, who = set?.cast.find((p) => p.name === lays[0])
      setTimeout(() => here === visit && phase === 'passing' && who && ((who.minds = null), (who.turned = null), who.figure.tend(new T.Vector3(...meets), 'hold')), lays[1] * 1000)
    }
    life.after?.did?.(did, set)
    if (sends || holds) set?.use({ sends, holds })
    // Something that stands within reach is taken up from where one sits: [which, its way].
    const lifted = lifts && set?.things.find((th) => th.id === lifts[0])
    if (lifted?.home && !textOnly) set.use(Object.assign(Object.create(lifted), { moves: lifts[1] })), occupy('over', { th: lifted, until: lifts[1].at(-1)[0] })
    if (shows) (set?.cast ?? []).forEach((p, i) => setTimeout(() => p.figure?.show?.(...shows), 1400 + i * 1500))
    lineT = 0
    say('', text)
    // Then one of them answers in a way of their own.
    if (answers) lineQueue.push(['', answers[1], { does: () => set?.cast.find((p) => p.name === answers[0])?.figure.show?.(answers[1], answers[2]) }])
    ;(set?.cast ?? []).forEach((p, i) => (p.figure?.follow?.(text, pace(text)), setTimeout(() => p.figure?.nod?.(true), 900 + i * 700)))
  }
  // Sitting is not a promise. Until the eyes are rested, standing up returns the room as it was.
  function standUp() {
    motion++ // standing up withdraws a rest that was still being prepared
    task = null
    set?.turn(false)
    if (depart) depart.hurry = false
    waited()
    const d = life.scenes[index]
    phase = 'life'
    rose = 'moving'
    path = { t: -1 }
    seated = false
    lineQueue = []
    caption.hidden = true
    audio.pause()
    if (afloat) afloat.laid.forEach(([th, v]) => th.home.copy(v)), set?.form?.board?.(false), (afloat = null)
    ;[eye.x, eye.z, yaw] = d.spawn
    eye.y = 1.6
    pitch = d.spawn[3] ?? -0.05
    set?.burn((glimmer = 1))
    scape.set(d.sound, 0.9)
    setStage(0, d.place)
    if (textOnly) {
      scriptStep = sitStep
      offer('Sit down and rest', advanceScript)
    } else offer(null)
  }
  async function restEyes() {
    if (busy || awaiting) return
    const mine = visit
    if (life.after) return life.scenes[index].passing.woken ? wake() : out('on')
    // The eyes close on a scene that is ready to open again. Until then the room stays, and so does standing up.
    if (depart && !depart.done && !depart.dropped) {
      const chosen = ++motion
      awaiting = ' ' // the room stays quiet; only a wait that is felt gets a word
      const word = setTimeout(() => mine === visit && chosen === motion && (awaiting = hint.textContent = t('A moment. What comes next is nearly ready')), 3000)
      wait()
      await depart.rush().catch(console.warn)
      clearTimeout(word)
      if (mine !== visit || chosen !== motion || done) return
      waited()
    }
    busy = true
    const step = ++motion,
      stale = () => mine !== visit || step !== motion
    offer(null)
    phase = 'closing'
    clearWords()
    scape.set(['pad'], 0.5)
    await fade(1, gentle ? 600 : 1600)
    if (stale()) return
    leaveBody()
    await fade(0, gentle ? 600 : 1800)
    if (stale()) return
    busy = false
  }
  /** A rest, and nothing more: the eyes close, music comes from far off, and one gets up when one likes. */
  async function wake() {
    busy = true
    const step = ++motion,
      stale = () => step !== motion,
      desc = life.scenes[index],
      { woken, wake: at = desc.spawn } = desc.passing
    offer(null)
    phase = 'closing'
    clearWords()
    scape.set(['pad'], 0.35)
    veil.style.background = 'radial-gradient(circle at 50% 40%,#5a4436 0,#2a1f1c 60%,#120e10 100%)' // light behind the lids
    await fade(1, gentle ? 600 : 2600)
    if (stale()) return
    await new Promise((r) => setTimeout(r, textOnly ? 600 : 3200))
    if (stale()) return
    life.scenes[index] = { ...desc, passing: null }
    phase = 'life'
    rose = seated = false
    path = { t: -1 }
    ;[eye.x, eye.z, yaw] = at
    eye.y = 1.6
    pitch = -0.02
    life.after.woke?.(set)
    for (const th of set?.things ?? []) if (th.mend?.act.bed) folded(th) // whoever has slept is not carried to bed
    hint.textContent = ''
    scape.set(desc.sound, 0.7)
    setStage(0, desc.place)
    await fade(0, gentle ? 600 : 2600)
    if (stale()) return
    veil.style.background = '#05070c'
    busy = false
    lineT = -1
    tell([woken].flat(), { gated: true })
    if (textOnly) (script = [() => leaveScene()]), (scriptStep = 0), offer('Continue', advanceScript)
  }
  // Looking back at one's own resting body: peaceful, whole, never a spectacle.
  function leaveBody() {
    const d = life.scenes[index].passing
    const [x, z, a] = d.seat
    phase = 'above'
    seated = false
    setStage(2)
    set?.burn((glimmer = 0))
    if (set && depart?.value) {
      body = depart.value.body
      body.root.visible = true
      if (d.lie) set.tuck(x, z, 0.51)
    } else textOnly = true // nobody could be drawn resting there: the rest is told in words
    // The view opens near where the entrant was already looking, turned from a bare wall toward the open room.
    // Turning to see who is resting there is theirs to do.
    const [bw, bd] = life.scenes[index].size,
      turn = d.lie ? 0 : a ?? 0
    // Far enough back, where the room allows it, to see whoever rests and whoever comes to them in one look: before the
    // chair or a little to one side of it, and beside a bed, where the bedding hides no face.
    const spots = d.lie ? [[-1.25, 0.75], [-1.25, 0.4], [0, 1.1]] : [1.35, 1.15].flatMap((r) => [0, -0.35, 0.35, -0.7, 0.7, -1, 1].map((a) => [sin(turn + a) * r, cos(turn + a) * r])),
      [ex, ez] = spots.find(([u, v]) => set?.free(x + u, z + v)) ?? (d.lie ? [0, 1.1] : [sin(turn) * 0.75, cos(turn) * 0.75])
    eye.set(clamp(x + ex, -bw / 2 + 0.45, bw / 2 - 0.45), 1.6, clamp(z + ez, -bd / 2 + 0.45, bd / 2 - 0.45))
    const ahead = (a) => {
      let far = 0
      while (far < 7 && Math.abs(eye.x - sin(a) * far) < bw / 2 && Math.abs(eye.z - cos(a) * far) < bd / 2) far += 0.25
      return far
    }
    // Room on both sides of the view counts, or the deepest line would lead into a corner.
    const depth = (a) => (ahead(a) + ahead(a - 0.45) + ahead(a + 0.45)) / 3
    // A window with the day in it draws the eye more than a wall does.
    const light = (a) => Math.max(0, ...life.scenes[index].props.filter((p) => p[0] === 'window').map(([, wx, wz]) => {
      const off = Math.atan2(eye.x - wx, eye.z - wz) - a
      return Math.hypot(eye.x - wx, eye.z - wz) > 1.4 ? 2.2 * Math.max(0, 1 - Math.abs(Math.atan2(sin(off), cos(off))) / 0.75) : 0
    }))
    yaw = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.5, -1.5].map((a) => [turn + PI + a, min(5, depth(turn + PI + a)) + light(turn + PI + a) - Math.abs(a) * 0.35]).reduce((a, b) => (b[1] > a[1] ? b : a))[0]
    pitch = -0.1
    saturation = 0.3
    thin = 1
    scape.clarity(0.25)
    // A quiet light of one's own, so the room is readable without the sun (grey to warm).
    fill?.color.set(0xcfe0ff)
    if (fill) fill.distance = 7
    aboveT = clock
    if (textOnly) return departureScript()
    tell([...above(), life.scenes[index].passing.after], { gated: true })
    offer(null)
    goal = null
  }
  function bringLoved() {
    const who = life.scenes[index].passing.loved
    if (!who || loved) return
    // Someone already in the room stays where they are; anyone else comes in by the door.
    const here = set.cast.find((p) => p.name === who.name)
    if (here) return void ((loved = { ...who, figure: here.figure, t: 1, here: true, said: false }), who.to && set.use({ sends: [[who.name, ...who.to, 0]] })) // up from the table, and over to the chair
    const f = depart?.value?.loved
    if (!f) return
    const [w, d] = set.size,
      [ex, ez] = life.scenes[index].entry ?? [w / 2, d / 2 - 1]
    f.root.position.set(clamp(ex, -w / 2 + 0.5, w / 2 - 0.5), 0, clamp(ez, -d / 2 + 0.5, d / 2 - 0.5))
    f.root.visible = true
    f.walk(true).worry(0.7)
    set.openDoor()
    loved = { ...who, figure: f, guest: true, went: 0, t: 0, ...wayIn(f.root.position), said: false }
    f.root.rotation.y = Math.atan2(loved.path[1][0] - loved.path[0][0], loved.path[1][1] - loved.path[0][1])
  }
  /** Where a visitor stops, and how they get there: beside whoever rests, near enough to lay a hand on them, and where the
   *  entrant sees both faces. Nobody comes to stand in front of the entrant's own eyes. */
  function wayIn(from) {
    const { seat, lie } = life.scenes[index].passing,
      turn = lie ? 0 : seat[2] ?? 0,
      head = body.head.getWorldPosition(new T.Vector3()),
      arms = ['L', 'R'].map((s) => body.root.getObjectByName(`Bip01_${s}_${lie ? 'Forearm' : 'UpperArm'}`)).map((arm) => [arm, arm.getWorldPosition(new T.Vector3())])
    const seen = Math.atan2(head.x - eye.x, head.z - eye.z)
    let best = -Infinity,
      to = [seat[0] + 0.75, seat[1] + 0.55],
      arm = arms[0][0]
    for (const [each, touch] of arms) for (let r = 0.5; r < 0.95; r += 0.08)
      for (let a = 0; a < PI * 2; a += PI / 14) {
        const x = touch.x + sin(a) * r,
          z = touch.z + cos(a) * r
        if (!set.free(x, z)) continue
        const near = hypot(eye.x - x, eye.z - z) || 0.01,
          // How much of the visitor's face is turned to the entrant while they look down at the other.
          face = ((head.x - x) * (eye.x - x) + (head.z - z) * (eye.z - z)) / (hypot(head.x - x, head.z - z) || 1) / near,
          side = Math.atan2(x - eye.x, z - eye.z) - seen,
          apart = Math.abs(Math.atan2(sin(side), cos(side))),
          before = lie ? 1 : (x - seat[0]) * sin(turn) + (z - seat[1]) * cos(turn)
        const score = 1.4 * min(face, 0.7) - 3 * max(0, 1.5 - near) - 5 * max(0, 0.34 - apart) - 7 * max(0, apart - 0.48) - 1.5 * max(0, r - 0.72) - 2 * max(0, -0.3 - before)
        if (score > best) (best = score), (to = [x, z]), (arm = each)
      }
    // Round the furniture, and not through the place where the entrant stands.
    const clear = hypot(eye.x - to[0], eye.z - to[1]),
      shun = [eye.x, eye.z, min(0.85, clear - 0.1, hypot(eye.x - from.x, eye.z - from.z) - 0.1)],
      open = (x, z) => set.free(x, z) && hypot(x - shun[0], z - shun[1]) > shun[2],
      straight = ([ax, az], [bx, bz]) => {
        for (let i = 1, n = Math.ceil(hypot(bx - ax, bz - az) / 0.1); i < n; i++) if (!open(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)) return false
        return true
      }
    const steps = [[from.x, from.z]]
    for (let i = 0; i < 90 && !straight(steps.at(-1), to); i++) {
      const [x, z] = steps.at(-1),
        by = set.wayRound(x, z, ...to, shun)
      if (!by) break
      steps.push([x + by[0] * 0.15, z + by[1] * 0.15])
    }
    steps.push(to)
    // Only the corners are kept.
    const path = [steps[0]]
    for (let i = 0; i < steps.length - 1; ) {
      let j = steps.length - 1
      while (j > i + 1 && !straight(steps[i], steps[j])) j--
      path.push(steps[(i = j)])
    }
    const long = path.slice(1).map(([x, z], i) => hypot(x - path[i][0], z - path[i][1]))
    return { arm, path, long, whole: max(0.3, long.reduce((a, b) => a + b, 0)) }
  }
  /** One step of a visitor along their way; at its end they stand still and turn to whoever rests. */
  function approach(who, dt) {
    const { position, rotation } = who.figure.root
    who.went = min(who.whole, who.went + dt * 0.95)
    who.t = who.went / who.whole
    let i = 0,
      rest = who.went
    while (i < who.long.length - 1 && rest > who.long[i]) rest -= who.long[i++]
    const [a, b] = [who.path[i], who.path[i + 1]],
      k = min(1, rest / (who.long[i] || 1))
    position.set(a[0] + (b[0] - a[0]) * k, 0, a[1] + (b[1] - a[1]) * k)
    if (who.t >= 1) who.figure.walk(false)
    const head = who.t >= 1 ? body.head.getWorldPosition(tmp) : tmp.set(b[0], 0, b[1]),
      left = Math.atan2(head.x - position.x, head.z - position.z) - rotation.y
    rotation.y += Math.atan2(sin(left), cos(left)) * min(1, dt * 4)
  }
  // The body one has just left has a hand, too.
  let laid = false, closer = null
  function layHand() {
    laid = true
    fill?.color.set(0xffc489) // one's own light turns warm; what has gone dark in the room stays dark
    // The warmth that is still in it, where the two hands lie on each other.
    const far = (o) => o.getWorldPosition(new T.Vector3()).distanceTo(eye),
      [hand] = ['L', 'R'].map((s) => body?.root.getObjectByName(`Bip01_${s}_Hand`)).filter(Boolean).sort((a, b) => far(a) - far(b))
    if (hand) {
      const glow = shine(0xffb060, 0.5, 0.85), nearness = eye.clone().sub(hand.getWorldPosition(glow.position)).setLength(0.12)
      glow.position.add(nearness)
      // One goes up to oneself for it, as near as a hand needs, and the face is there to be seen.
      const there = hand.getWorldPosition(new T.Vector3()), face = body.head.getWorldPosition(new T.Vector3()), lies = life.scenes[index].passing.lie, off = eye.clone().sub(there).setY(0)
      if (off.length() < 0.2) off.set(sin(yaw), 0, cos(yaw))
      if (lies) {
        // Beside the bed, on the side where nobody is standing, and never through a wall.
        const along = face.clone().sub(there).setY(0).normalize(), [bw, bd] = set.size, side = [1, -1].map((q) => new T.Vector3(-along.z * q, 0, along.x * q)),
          room = (v) => { const p = there.clone().addScaledVector(v, 0.7); return (Math.abs(p.x) < bw / 2 - 0.2 && Math.abs(p.z) < bd / 2 - 0.2 ? 2 : 0) + (loved && p.distanceTo(loved.figure.root.position.clone().setY(p.y)) < 0.7 ? 0 : 1) + 0.2 * Math.sign(v.dot(off)) }
        off.copy(room(side[0]) > room(side[1]) ? side[0] : side[1]).addScaledVector(along, 0.15)
      }
      else {
        // Before the chair, never from behind it: round to where the face is.
        const front = new T.Vector3(sin(body.root.rotation.y), 0, cos(body.root.rotation.y)), side = new T.Vector3(front.z, 0, -front.x)
        if (off.clone().normalize().dot(front) < 0.35) off.copy(front).addScaledVector(side, 0.7 * (Math.sign(off.dot(side)) || 1))
      }
      if (!gentle) closer = { t: 0, from: eye.clone(), to: there.clone().add(off.setLength(0.66)).setY(there.y + (lies ? 0.85 : 0.72)), yaw, pitch, at: there.clone().lerp(face, lies ? 0.5 : 0.42) }
      if (!gentle || hypot(there.x - eye.x, there.z - eye.z) < 1.2) occupy('over', { at: there.clone().add(new T.Vector3(0, lies ? 0.25 : 0.03, 0)), from: gentle ? 0.3 : 1.7, until: 14 })
      set.scene.add(glow)
    }
    say('', common.laid, { gated: true })
    offer(null)
  }
  let handed = false, ember = null, lent = 0
  /** Hands held to the lamp Lia keeps. Some of it comes along, on through the light. */
  function holdLamp() {
    handed = true
    occupy('warm', { at: guide?.root.visible ? guide.root.position.clone().setY(1.1) : null, until: 7 })
    if (set?.scene) {
      ember = new T.Group()
      ember.add(shine(GLOW[life.id]?.[0] ?? 0xffb469, 0.62, 1), shine(0xffe2b0, 0.2, 1), shine(0xffe2b0, 0.09, 1))
      set.scene.add(ember)
    }
    say('', common.warmed, { gated: true })
    offer(null)
  }
  function unheard() {
    spoke = true
    farewell = 'spoke'
    say('', life.unheard ?? common.unheard, { gated: true })
    offer(null)
    if (textOnly || !set) return
    // Nobody hears it, and it is not lost: a small light stays in the room where it was said, and whoever is there lays a
    // hand on their own heart, as people do in such a room.
    const at = loved?.figure.head.getWorldPosition(new T.Vector3()) ?? eye.clone().add(new T.Vector3(-sin(yaw) * 1.6, -0.1, -cos(yaw) * 1.6))
    if (loved) at.lerp(eye, 0.32), (at.y = Math.max(1.05, at.y - 0.28))
    word = shine(0xffc987, 0.62, 0)
    word.add(shine(0xfff3dc, 0.26, 0))
    word.position.copy(at)
    set.scene.add(word)
    const f = loved?.figure
    if (f) setTimeout(() => loved?.figure === f && f.gesture('heart'), 900)
    // One is with the person one speaks to: round to where their face is, near enough to see that they have not heard.
    if (f && !gentle) {
      const head = f.head.getWorldPosition(new T.Vector3()), y = f.root.rotation.y, front = new T.Vector3(sin(y), 0, cos(y)), side = new T.Vector3(front.z, 0, -front.x), [bw, bd] = set.size,
        spot = [1, -1].flatMap((q) => [0.5, 0.95].map((k) => head.clone().addScaledVector(front, 1.25 * cos(k)).addScaledVector(side, 1.25 * sin(k) * q)))
          .sort((a, b) => (set.kind === 'yard' ? 0 : (Math.abs(a.x) > bw / 2 - 0.25 || Math.abs(a.z) > bd / 2 - 0.25 ? 9 : 0) - (Math.abs(b.x) > bw / 2 - 0.25 || Math.abs(b.z) > bd / 2 - 0.25 ? 9 : 0)) + a.distanceTo(eye) - b.distanceTo(eye))[0]
      closer = { t: 0, from: eye.clone(), to: spot.setY(head.y + 0.04), yaw, pitch, at: head.clone().setY(head.y - 0.12) }
      word.position.lerpVectors(head, spot, 0.35).setY(head.y - 0.42)
    }
  }
  // Time near the living is a full path. Nothing here runs out.
  const above = () => [life.leaving[0], life.beheld ?? common.above[0]]
  const drift = () => life.leaving.slice(1)
  const gate = () => [life.gate ?? common.gate[0], life.going ?? common.gate[1]]
  function wander() {
    phase = 'wander'
    body?.away()
    clearWords()
    setStage(3)
    offer(null)
    tell(drift(), G, life.pace?.[2])
    scape.set(['pad', 'wind'], 0.55)
    // A room keeps its walls, and they let one through (see step): solid inside, a solid house from the street. A garden's
    // own bounds give way to the neighbourhood's.
    const kit = depart?.value
    if (!kit) return finish()
    if (kit.streets.open) set.walls.traverse((m) => {
      if (!m.isMesh) return
      m.material = m.userData.ghost ?? m.material
      m.castShadow = false
    })
    dissolve = 0.001
    for (const part of set.scenery) part.visible = false
    streets = kit.streets
    exterior = streets.group
    exterior.visible = true
    set.ground = streets.ground
    // A garden has no lamp of its own: the light from the kitchen door reaches the bench, so whoever rests there is seen.
    const [near] = set.lamps,
      [sx, sz] = life.scenes[index].passing.seat
    if (!near.intensity) near.position.set(sx + 1.6, 2.6, sz + 3.4), near.color.set(0xffc68a), (near.distance = 13), (near.intensity = 5)
    // Afterglow: the last warmth along the horizon under a sky already full of stars.
    set.dome.set({ night: 0.88 })
    set.scene.fog = new T.Fog(set.dome.low.clone(), ...streets.fog)
    set.scene.background = set.dome.low.clone()
    set.scene.environmentIntensity = 0.1
    set.sun.color.set(0xa9bfff)
    set.sun.intensity = 0.5
    set.sun.position.set(-26, 38, 18)
    Object.assign(set.sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, far: 120 })
    set.sun.shadow.camera.updateProjectionMatrix()
    set.sun.shadow.needsUpdate = true
    set.hemi.intensity = 1.35
    set.hemi.color.set(0x7f96d8)
    set.hemi.groundColor.set(0x3a3248)
    saturation = max(saturation, 0.7)
    music?.lead?.(life)
  }
  // The lantern on its landing, and the passage beyond it.
  function lantern() {
    const beacon = new T.Group()
    const core = new T.Mesh(new T.SphereGeometry(0.32, 32, 20), new T.MeshBasicMaterial({ color: new T.Color(5, 2.7, 1), fog: false }))
    beacon.add(core)
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const g = c.getContext('2d'),
      r = g.createRadialGradient(128, 128, 0, 128, 128, 128)
    // Falls away as light does, with no rim where it ends.
    for (const [at, warm, a] of [[0, 224, 1], [0.08, 206, 0.72], [0.18, 184, 0.42], [0.32, 166, 0.2], [0.5, 152, 0.08], [0.72, 144, 0.022], [1, 140, 0]]) r.addColorStop(at, `rgba(255,${warm},${Math.round(warm * 0.62)},${a})`)
    g.fillStyle = r
    g.fillRect(0, 0, 256, 256)
    const halo = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }))
    halo.scale.setScalar(22)
    beacon.add(halo)
    // The same glow as it carries through houses. It gives way to the first one over the last stretch.
    const through = (beacon.userData.through = new T.Sprite(halo.material.clone()))
    through.material.depthTest = false
    through.scale.copy(halo.scale)
    beacon.add(through)
    // The same light on the haze round it, wide and faint.
    const haze = (beacon.userData.haze = new T.Sprite(halo.material.clone()))
    haze.material.depthTest = false
    haze.scale.setScalar(95)
    beacon.add(haze)
    // A landing of pale stone in the dark: somewhere to stand, with the lantern on its post.
    const stone = new T.MeshStandardMaterial({ color: 0xd8cdb8, roughness: 0.75 })
    const slab = (r, y, hh) => {
      const m = new T.Mesh(new T.CylinderGeometry(r, r - 0.12, hh, 72), stone)
      m.position.y = y
      m.receiveShadow = true
      beacon.add(m)
    }
    for (let i = 0; i < 4; i++) slab(5.4 - i * 0.55, -2.18 + i * 0.12, 0.12)
    const post = new T.Mesh(new T.CylinderGeometry(0.035, 0.05, 1.45, 20), new T.MeshStandardMaterial({ color: 0x6b5236, metalness: 0.8, roughness: 0.35 }))
    post.position.y = -1.03
    beacon.add(post)
    for (let i = 0; i < 3; i++) {
      const hoop = new T.Mesh(new T.TorusGeometry(0.42, 0.012, 10, 64), post.material)
      hoop.rotation.y = (i * PI) / 3
      beacon.add(hoop)
    }
    // The passage: slow light flowing toward its far end, entered only by moving into it.
    const tunnel = new T.Group()
    const flow = new T.ShaderMaterial({
      side: T.BackSide,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { time: { value: 0 }, near: { value: 0 }, own: { value: new T.Color(GLOW[life.id]?.[0] ?? 0xffb469) } }, // the evening light of this life
      vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 q;uniform float time,near;uniform vec3 own;
       float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
       float n(vec2 p,float wrap){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=mod(i.x,wrap),b=mod(i.x+1.,wrap);return mix(mix(h(vec2(a,i.y)),h(vec2(b,i.y)),f.x),mix(h(vec2(a,i.y+1.)),h(vec2(b,i.y+1.)),f.x),f.y);}
       void main(){float z=clamp(q.y,0.,1.);float s=n(vec2(q.x*24.,z*9.-time*.12),24.)*.6+n(vec2(q.x*60.,z*22.-time*.2),60.)*.4;
       float veil=smoothstep(.38,.95,s);float reach=smoothstep(0.,.06,z)*mix(.22,1.5,pow(z,2.2));
       vec3 c=mix(own,mix(own,vec3(1.,.95,.85),.7),z);gl_FragColor=vec4(c*(veil*1.5+.12)*reach*near,1.);}`,
    })
    const tube = new T.CylinderGeometry(9.5, 4.4, 196, 96, 1, true)
    tube.rotateX(-PI / 2)
    tube.translate(0, 0, -101)
    tunnel.add(new T.Mesh(tube, flow))
    tunnel.userData.flow = flow
    const dust = new T.BufferGeometry(),
      pts = []
    for (let i = 0; i < (gentle ? 400 : 1600); i++) {
      const a = i * 2.39996,
        rr = 1.2 + ((i * 0.618) % 1) * 5
      pts.push(cos(a) * rr, sin(a) * rr, -((i * 0.7548) % 1) * 190)
    }
    dust.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
    tunnel.add(new T.Points(dust, new T.PointsMaterial({ size: 0.16, map: halo.material.map, color: 0xffd9a0, transparent: true, opacity: 0.9, depthWrite: false, blending: T.AdditiveBlending, fog: false })))
    const end = new T.Sprite(new T.SpriteMaterial({ map: halo.material.map, color: new T.Color(0, 0, 0), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }))
    end.position.z = -192
    end.scale.setScalar(52)
    tunnel.add(end)
    tunnel.userData.end = end
    return { beacon, tunnel }
  }
  // One ignorable light, and a helper who waits to be asked.
  function showLight() {
    if (lightShown) return
    lightShown = true
    dawnT = 0
    lineQueue = [] // nothing about the walls once the light has come on
    const kit = depart?.value
    if (!kit) return finish()
    // Above the roofs of the street, however high up this room was.
    const low = kit.streets.ground,
      far = new T.Vector3(eye.x - sin(yaw) * 92, low + clamp(eye.y - low + 3, 14, 34), eye.z - cos(yaw) * 92)
    ;({ beacon, tunnel, guide } = kit)
    beacon.position.copy(far)
    // The lantern borrows the room's faintest lamp, so the number of lights never changes.
    const glow = set.lamps[2]
    glow.color.set(0xffb060)
    glow.intensity = 26
    glow.distance = 60
    glow.decay = 1.7
    glow.position.set(0, 0, 0)
    beacon.add(glow)
    guide.root.position.set(far.x + cos(yaw) * 1.5 + sin(yaw) * 0.7, far.y - 1.76, far.z - sin(yaw) * 1.5 + cos(yaw) * 0.7)
    guide.root.rotation.y = yaw
    guide.gesture('wave')
    guide.root.visible = beacon.visible = tunnel.visible = true
    tunnel.position.copy(far)
    tunnel.userData.flow.uniforms.own.value.set(GLOW[life.id]?.[0] ?? 0xffb469)
    tunnel.rotation.y = yaw
    Object.assign(tunnel.userData, { far, dir: new T.Vector3(-sin(yaw), 0, -cos(yaw)) })
    scape.set(['pad', 'shimmer'], 0.6)
    scape.bell()
    say('', life.far ?? common.light, G)
  }
  async function finish() {
    if (done) return
    if (life.after) return out('on')
    done = busy = true
    motion++ // whatever was opening or closing stops here
    endWait()
    const mine = visit
    offer(null)
    clearTimeout(cardTimer)
    card.hidden = true
    ui.classList.remove('carded')
    lineQueue = []
    caption.hidden = guideEl.hidden = true // what was being said ends here, before the light
    ui.classList.add('over')
    music?.lead?.(life)
    music?.swell?.(1, 5)
    scape.bell()
    veil.style.background = 'radial-gradient(circle at 50% 42%, #fffdf4 0, #fff1d2 34%, #efcf9c 72%, #c99a68 100%)'
    await fade(1, gentle ? 600 : 1500)
    if (mine !== visit) return
    const person = { ...life.person, farewell, turn: life.turned, picked: life.picked, amended: !!life.amended, words: wordy, acted: !!life.acted || !!(life.deed?.reply && life.step) }
    // The light stays while the valley takes its place beneath it, then opens. The line is spoken over the water.
    const cover = document.createElement('div'),
      words = voiced() && clip(common.arrive) ? new Audio(clip(common.arrive)) : null
    cover.className = 'life-cover'
    cover.innerHTML = '<p role="status"></p>'
    document.body.append(cover)
    cover.firstChild.textContent = t(common.arrive) + ' †'
    leave()
    onDone(person)
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => cover.classList.add('open'))))
    // Words first, then the voice.
    if (words) setTimeout(() => cover.isConnected && !document.hidden && ((words.volume = loudness('voice')), words.play().catch(() => {})), 1100)
    const hush = () => document.hidden && words?.pause()
    document.addEventListener('visibilitychange', hush)
    const end = () => (words?.pause(), clearTimeout(fallback), cover.remove(), document.removeEventListener('visibilitychange', hush), removeEventListener('walk-on', end))
    // The words stay until the voice has finished them.
    const fallback = setTimeout(end, words ? 15000 : 9000)
    if (words) words.onended = () => setTimeout(end, 700)
    addEventListener('life-menu', end, { once: true })
    // Going on is an answer too: these words never lie over what is offered next.
    setTimeout(() => cover.isConnected && addEventListener('walk-on', end, { once: true }), 600)
    endArrival = end
  }

  // ---------- input ----------
  const press = (e) => {
    if (!ui.isConnected || paused || e.target instanceof HTMLInputElement || document.querySelector('dialog[open]')) return
    if (e.code === 'Escape') {
      e.stopPropagation()
      e.preventDefault()
      return card.hidden ? onPause() : onExit()
    }
    // A focused button keeps its own Enter and Space.
    if (e.target instanceof HTMLButtonElement && (e.code === 'Enter' || e.code === 'Space')) return e.stopPropagation()
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyC', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'ShiftLeft'].includes(e.code)) {
      keys.add(e.code)
      if (e.code === 'Space') e.preventDefault()
    }
    if (e.repeat) return
    if (e.code === 'KeyE' || e.code === 'Enter') doAct()
    if (e.code === 'KeyJ' && card.hidden) onPages?.()
    if (e.code === 'KeyQ') more.hidden ? help && endHelp() : more.click()
    e.stopPropagation()
  }
  const lift = (e) => keys.delete(e.code)
  const blur = () => keys.clear()
  function doAct() {
    if (!card.hidden) return
    if (held && !pending && !doing) return (held = null)
    if (waitAct) return waitAct()
    if (echo) {
      if (lineT < 1.2) return
      echo = ''
      if (!hushed()) audio.pause()
    }
    if (lineQueue.length && lineT > 0.4) lineT = max(lineT, 99) // pressing again never makes anyone wait longer
  }
  // Where Q would end the help, a tap on it does.
  $('.life-hint').onclick = () => touchy && help && endHelp()
  // A tap on the words moves them on. It never makes a choice.
  caption.onclick = () => (!waitAct || (textOnly && more.hidden)) && doAct()
  ui.onclick = (e) => {
    const what = e.target.dataset?.do
    if (!what) return
    e.target.blur()
    if (what === 'act') doAct()
    if (what === 'menu') onPause()
    if (what === 'pages') onPages?.()
  }
  // Everything a hand on the keys can do, a finger or one hand on the mouse can do too.
  const stroll = pad(keys, t)
  const height = document.createElement('div')
  height.className = 'thumbs life-height'
  for (const key of ['Space', 'KeyC']) {
    const b = height.appendChild(document.createElement('button'))
    b.dataset.key = key
  }
  holdable(height, keys)
  ui.append(stroll.el, height)
  // The view turns with the mouse alone (look.js), or by dragging.
  function turn(dx, dy) {
    if (paused || !card.hidden) return
    const k = gentle ? 0.55 : 1
    yaw -= dx * 0.0021 * k
    pitch = clamp(pitch - dy * 0.0019 * k, -1.45, 1.45)
    turning = clock
    taught.look += Math.abs(dx) * 0.0021
    if (help) help.turned += Math.abs(dx) * 0.0021
  }
  ui.onpointerdown = (e) => {
    if (e.target !== ui && !e.target.classList.contains('life-vignette')) return
    if (phase && !textOnly) onWalk?.()
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
    ui.setPointerCapture(e.pointerId)
  }
  ui.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return
    turning = clock
    yaw -= (e.clientX - drag.x) * 0.0042
    taught.look += Math.abs(e.clientX - drag.x) * 0.0042
    if (help) help.turned += Math.abs(e.clientX - drag.x) * 0.0042
    pitch = clamp(pitch - (e.clientY - drag.y) * 0.0036, -1.45, 1.45)
    drag.x = e.clientX
    drag.y = e.clientY
  }
  ui.onpointerup = ui.onpointercancel = (e) => e.pointerId === drag?.id && (drag = null)
  function skip() {
    if (busy || done || !(phase || textOnly)) return // before the first place stands there is nothing to skip
    if (textOnly) return advanceScript()
    if (phase === 'life' && index + 1 < life.scenes.length) return open(index + 1)
    if (phase === 'life') {
      const pass = life.scenes[index].passing
      return life.after && !(pass && reachable(pass, set?.things ?? [])) ? out('on') : sit()
    }
    if (phase === 'passing') return restEyes()
    if (phase === 'above') return wander()
    if (phase === 'wander' && !lightShown) return showLight()
    finish()
  }
  function labels() {
    const m = $('[data-do=menu]')
    m.textContent = t('Menu')
    m.title = t('Menu') + t(' · Esc')
    stroll.name('Hold to walk · W')
    height.firstChild.textContent = t('Rise')
    height.lastChild.textContent = t('Lower')
    ui.style.setProperty('--caption', (captionSize() === '200' ? 200 : 130) + '%')
    gentle = document.body.classList.contains('gentle')
  }

  // ---------- what comes next, always said ----------
  // Four short steps for whoever asked for them, each done by doing it.
  const byHand = () => document.body.classList.contains('hands')
  const HELP = [
    [() => (document.pointerLockElement ? 'Look around with the mouse' : 'Drag across the view to look around'), () => help.turned > 0.7],
    [() => (byHand() ? 'Hold the arrows to walk' : 'Walk with W A S D'), () => help.walked > 0.9],
    [() => 'Come close to the soft light. Things and people answer by themselves', () => taught.touch],
    [() => 'When two options appear, E chooses the first and Q the second. Esc opens the menu', () => (help.t += 1 / 60) > 7],
  ]
  function endHelp() {
    help = null
    try {
      localStorage.setItem('life.help', 'off')
    } catch {}
  }
  function guidance() {
    while (help && HELP[help.step][1]()) if (++help.step === HELP.length) endHelp()
    ui.classList.toggle('teaching', !!help)
    return help ? help.step + 1 + ' / 4 · ' + printed(t(HELP[help.step][0]()) + '　·　' + t(touchy ? 'Tap here to skip this help' : 'Q skips this help')) : ''
  }
  // The next thing in a place: whatever has not been met yet, nearest first, with what is decided once left for last.
  // It stays the same until it is done, so the light never wanders. After that, the way on.
  // A seat, a person or a thing may wait for something: nobody in the fog is spoken to before a light has been offered.
  const reachable = (pass, things) => !pass.needs || !!things.find((th) => th.id === pass.needs)?.mended
  function nextHere() {
    const there = (g) => (g.kind === 'thing' ? !g.ref.seen && set.things.includes(g.ref) : g.kind === 'person' && !g.ref.spoken) && reachable(g.ref, set.things)
    if (goal && there(goal)) {
      if (goal.kind === 'person') (goal.at.x = goal.ref.at[0]), (goal.at.z = goal.ref.at[1]) // who walks on is still where they are
      return goal
    }
    const list = [...set.things.map((ref) => ({ kind: 'thing', ref, at: ref.home })), ...set.cast.filter((p) => p.figure.root.visible).map((ref) => ({ kind: 'person', ref, at: { x: ref.at[0], y: ref.pose === 'lie' ? 0.9 : 1.55, z: ref.at[1] } }))].filter(there)
    if (list.length) {
      const cost = (g) => hypot(g.at.x - eye.x, g.at.z - eye.z) + (g.ref.first ? -50 : g.kind !== 'thing' ? 0 : turnHere(g.ref) ? (turnHere(g.ref) === life.turn ? 60 : 30) : deedHere(g.ref) ? 20 : 0)
      return list.reduce((a, b) => (cost(b) < cost(a) ? b : a))
    }
    const pass = life.scenes[index].passing
    if (pass && reachable(pass, set.things)) return { kind: 'seat', ref: pass, at: { x: pass.seat[0], y: 0.9, z: pass.seat[1] } }
    return set.door ? { kind: 'door', ref: set.door, at: { x: set.door.x, y: 1.3, z: set.door.z } } : null
  }
  const words = (g) =>
    t('Next') +
    ' · ' +
    (g.kind === 'thing'
      ? t(g.ref.label)
      : g.kind === 'person'
        ? t('Speak with ' + plainly(g.ref.name))
        : t(g.kind === 'door' ? (life.scenes[index].kind !== 'yard' ? 'Through the open door, when you are ready' : set.size[0] * set.size[1] < 25 ? 'Back inside, when you are ready' : 'Through the gate, when you are ready') : g.ref.stand ? 'Stay a moment' : g.ref.lie ? 'Lie down, when you are ready' : 'Sit down, when you are ready'))
  // A point of soft light over it, or at the edge of the view on the side to turn to.
  function point(cam) {
    const g = !paused && !busy && card.hidden && !textOnly && !pending && !doing && !echo && goal
    const near = g && focus?.ref === g.ref
    guideEl.hidden = !g || near
    if (guideEl.hidden) return
    tmp.set(g.at.x, g.at.y + (g.kind === 'thing' ? 0.22 : g.kind === 'person' ? 0.3 : 0), g.at.z).project(cam)
    const off = Math.atan2(sin(Math.atan2(eye.x - g.at.x, eye.z - g.at.z) - yaw), cos(Math.atan2(eye.x - g.at.x, eye.z - g.at.z) - yaw)),
      seen = tmp.z < 1 && Math.abs(tmp.x) < 0.94 && Math.abs(off) < 1.4
    guideEl.dataset.side = seen ? '' : off > 0 ? 'left' : 'right'
    guideEl.style.left = (seen ? (tmp.x * 0.5 + 0.5) * 100 : off > 0 ? 3 : 97) + '%'
    guideEl.style.top = (seen ? clamp(50 - tmp.y * 50, 8, 72) : 46) + '%'
  }
  // The music under all of it: low beneath the day, stronger with every part of the crossing, gentler while someone speaks.
  function score() {
    if (life.after) return music?.swell?.(Math.round((life.after.music?.(phase, index) ?? 0.3) * (hushed() ? 1 : 0.65) * 50) / 50, 2.4)
    const level = !phase || phase === 'life' ? 0.32 : phase === 'passing' ? 0.36 : phase === 'closing' ? 0.42 : phase === 'above' ? 0.46
      : ui.dataset.stage === STAGES[4] ? 0.8 + 0.2 * min(1, gateT / 150)
        : lightShown && beacon ? 0.62 + 0.16 * clamp(1 - eye.distanceTo(beacon.position) / 92, 0, 1) : 0.54
    music?.swell?.(Math.round(level * (hushed() ? 1 : 0.6) * 50) / 50, 1.6)
  }

  // ---------- frame ----------
  const axis = (a, b) => Number(keys.has(a)) - Number(keys.has(b))
  // What one has just set going is followed with the eyes for a few seconds: slowly, and only while nobody steers.
  let watch = null
  function follow(dt) {
    if (!watch || gentle || seated || clock - watch.t > 5.5 || drag || turning > watch.t - 2 || hypot(...vel) > 0.08) return void (watch = null)
    if (clock - watch.t < 0.5) return // what it does is read first
    const { th, who, at } = watch, [x, y, z] = at ?? (who ? [who.at[0], 1.35, who.at[1]] : th.home.toArray()), ease = (d) => clamp(d * min(1, dt * 1.7), -dt, dt), far = hypot(x - eye.x, z - eye.z), d = Math.atan2(eye.x - x, eye.z - z) - yaw
    if (far > 0.3) (yaw += ease(Math.atan2(sin(d), cos(d)))), (pitch += ease(clamp(Math.atan2(y - eye.y, far) + 0.06, -0.75, 0.4) - pitch))
  }
  function step(dt) {
    clock += dt
    score()
    follow(dt)
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].some((k) => keys.has(k))) turning = clock
    yaw += axis('ArrowLeft', 'ArrowRight') * dt * 1.7
    taught.look += Math.abs(axis('ArrowLeft', 'ArrowRight')) * dt * 1.7
    if (help) help.turned += Math.abs(axis('ArrowLeft', 'ArrowRight')) * dt * 1.7
    pitch = clamp(pitch + axis('ArrowUp', 'ArrowDown') * dt * 1.3, -1.45, 1.45)
    const f = axis('KeyW', 'KeyS'),
      s = axis('KeyD', 'KeyA'),
      u = axis('Space', 'KeyC')
    // Lines arrive one at a time and wait for the entrant; nothing auto-advances past a choice.
    lineT += dt
    listen(dt)
    if (lineQueue.length && lineT >= 0 && (caption.hidden || (lineT > lineHold && hushed()))) {
      const [who, text, o] = lineQueue.shift()
      o?.does?.()
      o?.by ? speakTo(o.by) : say(who, text, o)
    }
    if (!set) return
    if (borne) borneOn(dt)
    else if (phase === 'life' && !textOnly && !busy) {
      if (thin > 0) {
        thin = max(0, thin - dt * 0.8)
        saturation = 1 - thin * 0.7
        scape.clarity(1 - thin * 0.8)
      }
      if (!seated) {
        // Steps gather and settle; nobody starts or stops like a machine.
        const top = (keys.has('ShiftLeft') ? 3.4 : 1.9) * (gentle ? 0.7 : 1) / max(1, hypot(f, s)),
          k = min(1, dt * (f || s ? 7 : 10))
        let wx = s * cos(yaw) - f * sin(yaw),
          wz = -s * sin(yaw) - f * cos(yaw)
        // Furniture between here and the next step is walked round; only the feet are helped, never the view.
        round = f > 0 && !s && goal ? round - dt : 0
        if (round > 0) {
          const gx = goal.at.x - eye.x,
            gz = goal.at.z - eye.z,
            to = wx * gx + wz * gz > 0.45 * hypot(gx, gz)
          if (to && clock - path.t > 0.12) path = { t: clock, to: set.wayRound(eye.x, eye.z, goal.at.x, goal.at.z) }
          if (to && path.to) [wx, wz] = path.to
        }
        vel[0] += (wx * top - vel[0]) * k
        vel[1] += (wz * top - vel[1]) * k
        const dx = vel[0] * dt,
          dz = vel[1] * dt
        if (hypot(dx, dz) > 1e-5) {
          const [x, z, went] = glide(set.free, eye.x, eye.z, dx, dz)
          if (went < hypot(dx, dz) * 0.98) round = 0.9
          if (!went) vel = [0, 0]
          eye.x = x
          eye.z = z
          stepAcc += hypot(dx, dz)
          if (help) help.walked += hypot(dx, dz)
          if (stepAcc > 0.5 && !taught.walk) (taught.walk = true), (taught.told = 0) // looking has its own few seconds
          if (stepAcc > 0.72) {
            stepAcc = 0
            scape.step(['carpet', 'turf'].includes(life.scenes[index].floor))
          }
          eye.y = 1.6 + (set.form?.depth?.(eye.x, eye.z) ?? 0) + (gentle ? 0 : sin(stepAcc * 8.7) * 0.012 * min(1, hypot(...vel)))
        }
      }
      // What is in front of the entrant, by nearness and gaze. Prompts say can, never should.
      const look = tmp.set(-sin(yaw) * cos(pitch), sin(pitch), -cos(yaw) * cos(pitch))
      let best = null,
        score = 0.82
      const consider = (kind, ref, x, y, z, reach) => {
        const dx = x - eye.x,
          dy = y - eye.y,
          dz = z - eye.z,
          dist = hypot(dx, dy, dz)
        if (dist > reach) return
        // Close by, turning toward it is enough: nobody has to look down at a table to be standing at it.
        const flat = hypot(dx, dz),
          level = flat < 1.35 ? ((-dx * sin(yaw) - dz * cos(yaw)) / max(flat, 0.01)) * 0.96 : 0,
          seen = max((dx * look.x + dy * look.y + dz * look.z) / dist, level),
          facing = goal?.ref === ref ? max(seen, min(0.99, seen + 0.04)) : seen // what comes next is favoured, unless something else is looked straight at
        if (facing > score) {
          score = facing
          best = { kind, ref }
        }
      }
      for (const th of set.things) if (reachable(th, set.things)) consider('thing', th, th.home.x, th.home.y, th.home.z, 1.9)
      for (const p of set.cast) if (p.figure.root.visible && reachable(p, set.things)) consider('person', p, p.at[0], p.pose === 'lie' ? 0.7 : 1.4, p.at[1], 2.6)
      const pass = life.scenes[index].passing
      if (pass && reachable(pass, set.things)) consider('seat', pass, pass.seat[0], 0.6, pass.seat[1], 1.9)
      if (set.door) consider('door', set.door, set.door.x, 1.2, set.door.z, 1.7)
      if (echo && (spoken !== echo || (lineT > lineHold && hushed()))) echo = ''
      for (const p of set.cast) if (p.rested && best?.ref !== p && lineT > 1.2) p.rested = false
      for (const th of set.things) if (hypot(eye.x - th.home.x, eye.z - th.home.z) > 2.4) th.away = true
      for (const p of set.cast) if (hypot(eye.x - p.at[0], eye.z - p.at[1]) > 3) p.away = true
      if (set.door && hypot(eye.x - set.door.x, eye.z - set.door.z) > 1.9) doorway = true
      // What is looked at stays lit and turned toward, even while nothing is offered.
      focus = best
      if ((echo && (best?.kind === 'thing' || best?.kind === 'person')) || best?.ref.rested) best = null
      if (pending && !turnHere(pending)) pending = null
      // A choice is left for later by walking off, or by coming to whatever is next, however near it stands.
      if (!pending) asked.ref = null
      else {
        const from = hypot(eye.x - pending.home.x, eye.z - pending.home.z),
          to = goal && goal.ref !== pending ? hypot(eye.x - goal.at.x, eye.z - goal.at.z) : 9,
          facing = (at) => (-(at.x - eye.x) * sin(yaw) - (at.z - eye.z) * cos(yaw)) / max(0.01, hypot(at.x - eye.x, at.z - eye.z))
        if (asked.ref !== pending) asked = { ref: pending, x: eye.x, z: eye.z }
        // Things can stand side by side: only a step taken since passes it by. Standing still, it waits without a clock.
        const left = hypot(eye.x - asked.x, eye.z - asked.z) > 0.6,
          walking = goal && vel[0] * (goal.at.x - eye.x) + vel[1] * (goal.at.z - eye.z) > 0.3 * to,
          onward = walking && to < 1.6 && (to < from - 0.2 || facing(goal.at) > facing(pending.home) + 0.02) // walking to what is next, even when it stands beside or behind
        if (from > 2.2 || (left && onward)) pending = null
      }
      if (doing && Math.hypot(eye.x - doing.th.home.x, eye.z - doing.th.home.z) > 2.4) {
        if (held === doing.th) held = null
        endDeed()
      }
      // A few steps put down whatever was picked up. So does time, for what came to hand by itself, once its words are over.
      const quiet = !lineQueue.length && hushed() && (caption.hidden || lineT > lineHold)
      if (held && !doing && (hypot(eye.x - taken[0], eye.z - taken[1]) > 0.8 || (held.byItself && !pending && quiet && lineT > lineHold + 1))) {
        // Walked on from before its words came: it can be met again.
        if (lineQueue.some(([, , o]) => o.th === held)) (lineQueue = []), (held.seen = false)
        held = null
      }
      if (life.acted && doing && doing.t > (span[doing.motion] ?? 1.7) + 0.1) endDeed()
      if (((pending || doing) && lineT < 1.2) || (doing && (life.acted || lineQueue.length || doing.t < (span[doing.motion] ?? 0)))) offer(null)
      else if (doing && !life.acted) offer(life.deed.steps[life.step][0], takeStep, 'Leave it be', () => (endDeed(), (held = null)))
      else if (pending) decide(pending)
      else if (held) offer('Set it down', () => (held = null))
      else if (!best) offer(null)
      else if (best.kind === 'thing') offer(best.ref.label, () => meet(best))
      else if (best.kind === 'person') offer('Speak with ' + plainly(best.ref.name), () => meet(best))
      else if (best.kind === 'seat') offer(pass.stand ? 'Stay a moment' : pass.lie ? 'Lie down and rest' : 'Sit down and rest', sit)
      else if (best.kind === 'door') offer('Go on', leaveScene)
      // Coming close is enough. Whoever is speaking finishes first; E moves things on sooner.
      dwell.t = best && best.ref === dwell.ref ? dwell.t + dt : 0
      dwell.ref = best?.ref
      // Standing at it is enough for the hands to begin, and to go on. Walking away leaves it be.
      if (doing && !life.acted && waitAct === takeStep && quiet && lineT > lineHold + (life.step > 0 ? 0.8 : 1.8)) takeStep()
      else if (best && !held && !pending && !doing && !echo && !awaiting && dwell.t > 0.35) {
        const it = best.ref,
          weighty = best.kind === 'thing' && (turnHere(it) || deedHere(it))
        if (best.kind === 'seat') quiet && !rose && dwell.t > (goal?.ref === it ? 0.7 : 3) && sit()
        else if (best.kind === 'door') doorway && f > 0 && hypot(eye.x - it.x, eye.z - it.z) < 1.35 && leaveScene()
        // Nothing comes to hand by itself before the first step into a room.
        else if (best.kind === 'thing' && !weighty && !it.seen && lineQueue.length < 1 && hypot(eye.x - life.scenes[index].spawn[0], eye.z - life.scenes[index].spawn[1]) > 0.3) meet(best, true, !quiet)
        else if (quiet && (weighty ? !it.leftBe && (!it.seen || it.away) : best.kind === 'person' && (!it.spoken || (it.away && lineOf(it) !== it.said)))) meet(best, true)
      }
      // Having stood up, one sits again with a fresh step to the seat, or with E: not by the same step going on.
      if (rose === 'still' && (!pass || f > 0 || hypot(eye.x - pass.seat[0], eye.z - pass.seat[1]) > 2)) (rose = false), (dwell.t = 0)
      if (rose === 'moving' && !f && !s) rose = 'still'
      goal = nextHere()
      // Whoever has not found their feet yet is told how, beside what comes next, and never again after the first step.
      // Looking round comes next, in the same way: once, and only for whoever has not done it yet.
      const learnt = taught.walk && taught.look > 0.5
      idle = learnt || pending || doing || held ? 0 : idle + dt
      // A light shows it first (lead.js); words come only for someone who still stands there.
      if (index === 0 && !leading && !taught.led && goal && !learnt) (taught.led = true), (leading = lead(set.scene, !byHand(), gentle))
      const say = taught.told < 8 && idle > (byHand() ? 3.5 : 9) && goal && index === 0 // once
      if (say) taught.told += dt
      else if (taught.told > 1.5) taught.told = 8 // read, and gone: it does not come back
      const how = !say ? '' : ' · ' + printed(t(taught.walk ? (document.pointerLockElement ? 'move the mouse to look around' : byMouse() ? 'click, then move the mouse to look around' : 'drag the view to look around') : byHand() ? 'Hold the arrows to walk' : 'W A S D to walk'))
      // A choice needs no explaining: the two ways on speak for themselves, and what follows shows the rest.
      hint.textContent = awaiting || (pending ? '' : guidance() || (doing ? '' : goal ? words(goal) + how : ''))
    }
    if (phase === 'passing') {
      thin = min(1, thin + dt * 0.085)
      if (afloat && set?.form?.afloat) {
        const { at, turn } = set.form.afloat()
        eye.copy(at)
        yaw += turn - afloat.turn
        afloat.turn = turn
        for (const [th, v] of afloat.laid) set.form.along(th.home.copy(v)), th.group.position.copy(th.home)
      }
      if (!life.after) (saturation = 1 - thin * 0.7), scape.clarity(1 - thin * 0.8)
      const { act: open } = life.scenes[index].passing
      if (!textOnly && !lineQueue.length && lineT > 1.5 && thin > 0.5) open && !opened ? offer(open.label, () => gestured(open), 'Go on', restEyes) : offer(life.after && !life.scenes[index].passing.woken ? 'Go on' : 'Rest your eyes', restEyes, life.scenes[index].passing.stand ? 'Step back' : 'Stand up again', standUp)
      // Rosa's lamp goes out as the words say it does, and stays out (sets.js, passing.shift).
      if (glimmer > 0 && (glimmer < 1 || lineQueue.length < life.scenes[index].passing.lines.length - 1)) set.burn((glimmer = max(0, glimmer - dt * 0.4)))
      // Stillness is the way on, and moving is the way back: neither needs a key to be found.
      const ready = !textOnly && !lineQueue.length && hushed() && lineT > max(1.5, caption.hidden ? 0 : lineHold) && thin > 0.5,
        moving = f || s
      if (!moving) stirred = 0
      else if (stirred >= 0) stirred += dt // whoever arrived with a key held down is not standing up again
      still = ready && !moving && document.hasFocus() ? still + dt : 0
      if (stirred > 0.45 && !busy) return standUp()
      // After the crossing nobody is walked out of a place for sitting still: people may be on their way to them.
      if ((!life.after || life.scenes[index].passing.woken) && still > 3 + 3 * (life.pace?.[0] ?? 1)) still = 0, restEyes() // each life rests at its own pace
      hint.textContent = awaiting || (textOnly ? '' : life.after && ready && !life.scenes[index].passing.woken ? '' : t(ready ? 'Stay still, and your eyes will close. Move to stand up again' : 'There is nothing to do now. Listen. Move to stand up again'))
    }
    if (closer && (phase !== 'above' || f || s || u)) closer = null // whoever moves goes where they like
    if (closer && closer.t < 1) {
      closer.t = min(1, closer.t + dt / 2.6)
      const k = T.MathUtils.smootherstep(closer.t, 0, 1), d = closer.at.clone().sub(closer.to), to = Math.atan2(-d.x, -d.z)
      eye.lerpVectors(closer.from, closer.to, k)
      yaw = closer.yaw + Math.atan2(sin(to - closer.yaw), cos(to - closer.yaw)) * k
      pitch = T.MathUtils.lerp(closer.pitch, Math.atan2(d.y, hypot(d.x, d.z)), k)
    }
    if ((phase === 'above' || phase === 'wander') && !textOnly) {
      // Between the room and the street there is nothing to see, so one is through it quickly.
      const speed = (phase === 'wander' ? (keys.has('ShiftLeft') || streets?.within(eye) > 0.7 ? 16 : 6) : 1.4) * (gentle ? 0.6 : 1) * dt
      const fwd = f * cos(pitch)
      const nx = eye.x + (s * cos(yaw) - fwd * sin(yaw)) * speed,
        nz = eye.z + (-s * sin(yaw) - fwd * cos(yaw)) * speed
      const [w, d, h] = set.size
      if (phase === 'wander') {
        eye.x = nx
        eye.z = nz
        let climb = f * sin(pitch)
        if (lightShown && f > 0 && !u) {
          // Walking level toward the light also climbs to it, so nobody passes underneath, and inside the passage it keeps to
          // the middle, so a slight tilt of the head never drops anyone out. Looking well up or down steers as before.
          const { x, y, z } = beacon.position,
            { dir } = tunnel.userData,
            away = hypot(x - eye.x, z - eye.z),
            facing = inGate ? -dir.x * sin(yaw) - dir.z * cos(yaw) : (-(x - eye.x) * sin(yaw) - (z - eye.z) * cos(yaw)) / max(away, 0.01),
            k = T.MathUtils.smoothstep(facing, 0.75, 0.95) * (1 - T.MathUtils.smoothstep(Math.abs(pitch), 0.2, 0.5))
          climb = T.MathUtils.lerp(climb, f * clamp((y - eye.y) / (inGate ? 3 : max(away, 3)), -1, 1), k)
          if (inGate && !s) {
            const aside = (eye.x - x) * dir.z - (eye.z - z) * dir.x,
              ease = k * min(1, speed / 6)
            eye.x -= aside * dir.z * ease
            eye.z += aside * dir.x * ease
          }
        }
        eye.y = clamp(eye.y + (u + climb) * speed, (set.ground ?? 0) + 0.6, 60)
        wanderT += dt
        // Colour comes back with the light: grey-thin to warm return.
        if (lightShown && !inGate) saturation = min(0.9, saturation + dt * 0.3)
        const outside = streets?.beyond(eye)
        // Going through a wall is a breath of pale light, by one's own step. Out of doors the house stands whole.
        const inWall = streets?.within(eye) ?? 0
        // Never a flash: it takes a moment to gather and to clear, and it is no brighter than the evening around it.
        haze += clamp(0.94 * inWall - haze, -dt * (gentle ? 1.2 : 2), dt * (gentle ? 2.4 : 4))
        mist.style.opacity = haze
        if (streets) streets.shell.visible = max(Math.abs(eye.x) - w / 2, Math.abs(eye.z) - d / 2, eye.y - h, -eye.y) > 0.1
        if (!lightShown && !lineQueue.length) {
          hint.textContent = t('Drift anywhere, through anything. A light will show itself')
          if (wanderT > (outside ? 3 : 13) + 3 * (life.pace?.[0] ?? 1) && (caption.hidden || (lineT > lineHold && hushed()))) showLight() // never over words still being said
          else offer('Look for a light', showLight)
        }
        if (lightShown && tunnel) {
          const { far, dir } = tunnel.userData
          const along = (eye.x - far.x) * dir.x + (eye.z - far.z) * dir.z,
            off = hypot(eye.x - far.x - dir.x * along, eye.z - far.z - dir.z * along, eye.y - far.y)
          const near = eye.distanceTo(far)
          if (near < 9 && along < 3 && !guide.userData?.met) {
            guide.userData = { met: true }
            say('Lia', LAMP, G)
            speaker = guide
            guide.nod().speak(LAMP, pace(LAMP))
          }
          if (along > 3 && off < 7) {
            if (!inGate) {
              inGate = true
              setStage(4)
              tell(gate(), G)
            }
            gateT = along
            hint.textContent = t('Go on into the light. You can rest here, or turn back')
            saturation = min(1, 0.85 + along / 400)
            if (streets) streets.group.visible = along < 6
            if (along > 150) finish()
          } else if (inGate) {
            // Stepping out sideways is as good as turning back.
            inGate = false
            if (streets) streets.group.visible = true
            setStage(3)
          } else hint.textContent = t('Next') + ' · ' + t(near > 9 ? 'Toward the light, whenever you wish. It can wait' : 'On through the light, whenever you wish. Lia waits either way')
          goal = inGate ? null : { kind: 'light', ref: beacon, at: near > 9 ? beacon.position : tmp.copy(far).addScaledVector(dir, 40).clone() }
          !inGate && near < 9 && !handed && guide.userData?.met ? offer('Hold your hands to the lamp', holdLamp, 'Leave it be', () => (handed = true)) : offer(null)
          ember?.position.set(eye.x - 0.75 * sin(yaw), eye.y - 0.3 + (gentle ? 0 : 0.008 * sin(clock * 1.3)), eye.z - 0.75 * cos(yaw))
        }
      } else {
        // Rising is the entrant's own act (the viewpoint moves only on input).
        if (Math.abs(nx) < w / 2 - 0.3) eye.x = nx
        if (Math.abs(nz) < d / 2 - 0.3) eye.z = nz
        // A step is enough to rise a little: the first one shows it, and the keys for it are named after that.
        const lift = !u && (f || s) && eye.y < 2.3 ? 0.5 : u
        if (lift > 0) taught.rise = true
        eye.y = clamp(eye.y + lift * 0.9 * dt, 1.3, h - 0.25)
        rise = max(rise, eye.y)
        if (rise > 2.0 || clock - aboveT > 16) bringLoved()
        const who = body && loved
        if (who) {
          if (!who.here) approach(who, dt)
          // Whoever comes in speaks once the words already begun are over.
          if (who.t >= 1 && !who.said && !lineQueue.length && (caption.hidden || (lineT > lineHold && hushed()))) {
            who.said = true
            const line = lovedLine(who)
            say(who.name, line, { gated: true })
            speaker = who.figure
            who.figure.speak(line, pace(line))
          }
          if (who.said && !who.here && lineT > 4) {
            who.figure.gesture('reach', who.arm.getWorldPosition(tmp))
          }
        }
        const heard = !lineQueue.length && lineT > 2 && who?.said && !spoke,
          free = !lineQueue.length && lineT > 2 && (!who || spoke || who.said)
        // Walking into a wall finds that it no longer holds.
        pushing = free && (f || s) && (Math.abs(nx) >= w / 2 - 0.3 || Math.abs(nz) >= d / 2 - 0.3) ? pushing + dt : 0
        if (pushing > 0.5) {
          if (heard && farewell !== 'spoke') farewell = 'quiet' // leaving the room to them is an answer too
          return wander()
        }
        hint.textContent = t(free ? 'Next · Walk on, through the walls, when you are ready' : clock - aboveT < 12 ? (byHand() ? 'Look around, if you wish' : taught.rise ? 'Space rises, C lowers' : 'Take a step, if you wish. It will lift you') : 'Stay a while. There is no hurry')
        if (!lineQueue.length && lineT > 2) {
          if (body && !laid && (!who?.said || spoke)) offer('Lay a hand on your own hand', layHand, 'Leave it be', () => ((laid = true), offer(null)))
          else if (who?.said && !spoke) offer('Speak to ' + plainly(who.name), unheard, 'Leave the room to them', () => ((farewell = farewell === 'spoke' ? farewell : 'quiet'), wander()))
          else if (!who && !spoke && !life.scenes[index].passing.loved) offer('Say something out loud', unheard, 'Let the walls go', wander)
          else if (!who || spoke) offer('Let the walls go', wander)
        }
      }
    }
    // Whoever is standing turns to the person who comes to them.
    const near = focus?.kind === 'person' && focus.ref.pose === 'stand' && !focus.ref.minds ? focus.ref.figure.root : null
    if (near && phase === 'life') {
      const want = Math.atan2(eye.x - near.position.x, eye.z - near.position.z) - near.rotation.y,
        turn = Math.atan2(sin(want), cos(want))
      if (Math.abs(turn) > 0.5) near.rotation.y += turn * min(1, dt * 1.6)
    }
    if (held) {
      heldT += dt
      const k = min(1, heldT * 3.5)
      // Held up to be seen, then carried at the side, so it never hangs in front of the room.
      const seen = doing || pending || heldT < 5
      held.side = (held.side ?? 0) + ((seen ? 0 : 1) - (held.side ?? 0)) * min(1, dt * 2.2)
      const aside = held.side * held.far
      // It is never held up in front of somebody's face.
      const before = set.cast.some(({ figure }) => {
        const x = figure.root.position.x - eye.x, z = figure.root.position.z - eye.z
        return figure.root.visible && hypot(x, z) < 4 && Math.abs(Math.atan2(sin(Math.atan2(-x, -z) - yaw), cos(Math.atan2(-x, -z) - yaw))) < 0.34
      })
      held.below = (held.below ?? 0) + ((before ? 0.34 : 0) - (held.below ?? 0)) * min(1, dt * 3)
      const target = tmp.set(eye.x - sin(yaw) * cos(pitch) * held.far + cos(yaw) * aside * 0.7, eye.y + sin(pitch) * held.far - held.drop - aside * 0.46 - held.below * held.far * (1 - held.side), eye.z - cos(yaw) * cos(pitch) * held.far - sin(yaw) * aside * 0.7)
      held.group.position.lerp(target, k * 0.25)
      const h = doing?.th === held && handle(doing)
      if (h) held.group.position.x += h.x * 0.25, held.group.position.y += h.y * 0.25
      held.group.rotation.z = held.roll + (h ? h.rz : 0)
      if (FLAT.has(held.make)) {
        // Pages, screens and dials turn to be read; everything else turns to be seen.
        const r = held.group.rotation,
          near = min(1, dt * 7)
        r.x += (1.12 + pitch - r.x) * near
        r.y += (yaw + (h ? h.ry : 0) + (gentle ? 0 : 0.14 * sin(heldT * 0.8)) - r.y) * near
      } else if (['tag', 'photo', 'plaque', 'phone'].includes(held.make)) {
        // A sign from a door is read upright; a picture shows its face, and a telephone its dial.
        const swing = yaw + (gentle ? 0 : 0.12 * sin(heldT * 0.7)) - held.group.rotation.y
        held.group.rotation.y += Math.atan2(sin(swing), cos(swing)) * min(1, dt * 6)
      } else if (held.make === 'cup') {
        // Tipped a little toward whoever holds it, so what is in it can be seen.
        held.group.rotation.x += (0.62 + pitch * 0.5 - held.group.rotation.x) * min(1, dt * 5)
        held.group.rotation.y += (yaw + (gentle ? 0 : 0.3 * sin(heldT * 0.6)) - held.group.rotation.y) * min(1, dt * 5)
      } else if (held.make === 'guitar') {
        // Strings, frets and worn top toward whoever holds it; it sways enough to show its side, never its back.
        const swing = yaw + (gentle ? 0.25 : 0.25 + 0.5 * sin(heldT * 0.6)) - held.group.rotation.y
        held.group.rotation.y += Math.atan2(sin(swing), cos(swing)) * min(1, dt * 5)
      } else held.group.rotation.y += gentle ? 0 : dt * 0.35 * sin(heldT * 0.5) // turned a little in the hand, one way and back
    }
    if (doing) {
      doing.t += dt
      if (doing.motion === 'flip' && doing.t > 1.7) (doing.motion = ''), turnOver(doing.th)
      carry(doing, min(1, doing.t / (span[doing.motion] ?? 1.7)))
      if (doing.th !== held && doing.motion !== 'stow') {
        const h = handle(doing),
          { group, home, facing, roll, lean } = doing.th,
          near = min(1, dt * 14)
        group.position.lerp(tmp.set(home.x + h.x, home.y + h.y, home.z + h.z), near)
        group.rotation.x += (lean - group.rotation.x) * near
        group.rotation.y += (facing + h.ry - group.rotation.y) * near
        group.rotation.z = roll + h.rz
      }
    }
    for (const th of set.things)
      if (th !== held && th !== doing?.th && (th.group.position.distanceToSquared(th.home) > 1e-6 || Math.abs(th.group.rotation.z - th.roll) > 1e-3)) {
        th.group.rotation.z += (th.roll - th.group.rotation.z) * min(1, dt * 6)
        th.group.position.lerp(th.home, min(1, dt * 6))
        th.group.rotation.y += (th.facing - th.group.rotation.y) * min(1, dt * 6)
        th.group.rotation.x += (th.lean - th.group.rotation.x) * min(1, dt * 6)
      }
    if (leading && !leading.update(eye, yaw, dt, goal?.at ?? eye, { walk: taught.walk, look: taught.look > 0.5 }, phase !== 'life' || index > 0 || !!held)) leading = null
    if (gaze) (gaze = (gaze[2] -= dt) > 0 && phase === 'passing' ? gaze : null), gaze && ((yaw += (gaze[0] - yaw) * Math.min(1, dt * 1.6)), (pitch += (gaze[1] - pitch) * Math.min(1, dt * 1.6)))
    set.own?.update(dt, eye, yaw, reaching(dt))
    set.update(clock, eye, dt, goal?.ref)
    body?.update(clock, null, dt)
    if (word) (word.material.opacity += ((gentle ? 0.7 : 0.7 + 0.06 * sin(clock * 1.7)) - word.material.opacity) * min(1, dt * 1.1)), (word.children[0].material.opacity = word.material.opacity * 1.3)
    loved?.figure.update(clock, body ? body.head.getWorldPosition(new T.Vector3()) : null, dt)
    guide?.update(clock, eye, dt)
    if (beacon) {
      const halo = beacon.children[1]
      const far = T.MathUtils.smoothstep(beacon.position.distanceTo(eye), 32, 60),
        glow = 0.7 + 0.1 * sin(clock * 1.2)
      // From afar its glow comes through the houses, as the entrant now can. Close by, it stands among things again.
      beacon.userData.through.material.opacity = glow * far
      halo.material.opacity = glow * (1 - far)
      beacon.userData.haze.material.opacity = 0.42 * far * dawnT
    }
    if (tunnel) {
      // From afar there is one small light. The passage shows itself only to someone who comes close.
      const u = tunnel.userData,
        k = inGate ? 1 : T.MathUtils.smoothstep(42 - eye.distanceTo(u.far), 0, 28)
      u.flow.uniforms.time.value = gentle ? 0 : clock
      lent += ((ember ? 1 : 0) - lent) * min(1, dt * 0.8)
      u.flow.uniforms.near.value = k * (1 + 0.7 * lent)
      beacon.children[0].scale.setScalar(1 + 0.45 * lent)
      u.end.material.color.setRGB(3.2 * k, 2.6 * k, 1.8 * k)
      tunnel.children[1].material.opacity = 0.9 * k
      // The glow that carries across a town is gentle up close, so the person beside it can be seen.
      beacon.children[1].scale.setScalar(22 - 19 * k)
    }
    streets?.update(gentle ? 0 : clock)
    if (dissolve && dissolve < 1) {
      dissolve = min(1, dissolve + dt * 0.4)
      // The home keeps its place among the lit windows, unless its lamp has already gone out.
      if (!life.scenes[index].passing.dim) for (const l of set.lamps.slice(0, 2)) l.intensity = (l.userData.home ??= l.intensity) * (1 + 1.2 * dissolve)
      if (streets?.open) set.walls.traverse((m) => m.isMesh && (m.material.opacity = m.userData.full * max(0, 1 - 1.3 * dissolve)))
    }
    if (fill) {
      fill.position.set(eye.x + cos(yaw) * 0.45, eye.y + 0.35, eye.z - sin(yaw) * 0.45)
      fill.intensity += ((focus?.kind === 'person' || loved?.said ? 2.4 : phase === 'above' ? 1.4 : 0.35) / clamp(set.exposure ?? 1, 0.5, 1.4) - fill.intensity) * min(1, dt * 2.5)
    }
  }
  function render(renderer, cam, dt, light = false) {
    // Keep the valley camera until the room can take over, even when reading with one key.
    if (atDoor && !set && !bare) return onApproach()
    if (!previous) {
      previous = {
        position: cam.position.clone(),
        rotation: cam.rotation.clone(),
        fov: cam.fov,
        near: cam.near,
        far: cam.far,
        tone: renderer.toneMapping,
        exposure: renderer.toneMappingExposure,
        auto: renderer.shadowMap.autoUpdate,
        type: renderer.shadowMap.type,
        cam,
        renderer,
      }
      // The camera grades and tone-maps in its own last pass (film.js).
      renderer.toneMapping = T.NoToneMapping
      renderer.toneMappingExposure = 1
      renderer.shadowMap.autoUpdate = true
      cam.near = 0.05
      cam.far = 900
      cam.fov = 60
      cam.updateProjectionMatrix()
    }
    if (!paused) step(dt)
    if (!set) return
    cam.position.copy(eye)
    cam.rotation.set(pitch, yaw, 0, 'YXZ')
    lastCam = cam
    smooth += (min(100, dt * 1000) - smooth) * 0.03
    const look = camera.look,
      after = phase === 'above' || phase === 'wander'
    look.saturation.value = saturation
    look.tint.value.setRGB(...(phase === 'wander' ? [1 + 0.1 * dawnT, 1, 1 - 0.14 * dawnT] : set.balance))
    look.exposure.value = phase === 'wander' ? 1.25 + 0.2 * dawnT : set.exposure * (set.light ?? 1) * (1 + thin * 0.18)
    look.vignette.value = 0.3 + thin * 0.35
    // Beside someone at rest the glow is small: over white linen it would wash the face away.
    look.bloom.value = phase === 'above' ? 0.09 : 0.14 + thin * 0.12 + (after ? 0.05 : 0)
    // Its warmth reaches everything between here and there, slowly.
    if (lightShown) dawnT = min(1, dawnT + dt * 0.55)
    // Before that, the evening cools as the day thins, in every life alike.
    look.warmth.value = inGate ? 0.35 : lightShown ? T.MathUtils.lerp(-0.45, 1.05, dawnT) : -0.45 * (after ? 1 : thin)
    look.grain.value = gentle ? 0.004 : 0.012
    camera.render(set.scene, cam, { light })
    // A caption never hides who is speaking. Hands speak too, so it stands aside for anyone in the middle of the view.
    let low = false
    // Neither does it lie across the one who rests, once they are looked back at from above.
    const resting = phase === 'above' && body?.head
    const subject = speaker?.head ?? held?.group ?? (focus?.kind === 'thing' ? focus.ref.group : null) ?? resting,
      facing = speaker ?? (!after && !held && focus?.kind === 'person' ? focus.ref.figure : null)
    if (subject) {
      subject.getWorldPosition(tmp).project(cam)
      low = tmp.z < 1 && Math.abs(tmp.x) < 1.1 && tmp.y < (speaker ? -0.3 : resting && subject === resting ? 0.1 : -0.2) && tmp.y > -1.4
    }
    if (facing?.head) facing.head.getWorldPosition(tmp).project(cam), (low ||= tmp.z < 1 && Math.abs(tmp.x) < 0.45 && tmp.y > -1.4 && tmp.y < 1)
    // Nor across what is ringed as next, or near enough to be.
    // Nor across the seat somebody is coming to, nor, once they have left, across whoever and whatever they look back at.
    if (!low && goal?.kind === 'seat' && !seated && phase === 'life') low = (tmp.set(goal.at.x, goal.at.y, goal.at.z).distanceTo(eye) < 4 && (tmp.project(cam), tmp.z < 1 && Math.abs(tmp.x) < 0.5 && tmp.y < 0.2))
    if (after && !inGate) low = true
    if (task && set.own?.root.visible) low = true // one's own hands are to be seen, too
    if (!low && !after) low = [...set.things.filter((th) => th !== held && (seated || !th.seen) && th.group.visible)].some((th) => (tmp.copy(th.home).project(cam), tmp.z < 1 && Math.abs(tmp.x) < 0.5 && tmp.y < -0.35 && tmp.y > -0.86))
    // On a narrow screen the words above stand in the middle: not where a face is.
    if (low && innerWidth < 1000) low = !set.cast.some((p) => p.figure.root.visible && (p.figure.head.getWorldPosition(tmp).project(cam), tmp.z < 1 && Math.abs(tmp.x) < 0.6 && tmp.y > 0.05 && tmp.y < 0.95))
    // A line keeps the place it took, and so do the words while hands are at work.
    const lifted = ui.classList.contains('lifted')
    if (lifted && (doing || (!caption.hidden && lineT > 0.1))) low = true
    // At the side where nobody's face is, also when the view turns; with a face on either side, the words stay below.
    // The side they stand on gives way a little later than a new one is taken, so that someone swaying moves no words.
    const covers = (s) => {
      const m = lifted && (s < 0) === ui.classList.contains('leftward') ? 0.05 : 0
      return set.cast.some((p) => (p.figure.head.getWorldPosition(tmp).project(cam), tmp.z < 1 && tmp.y > (s < 0 ? -0.05 : 0.2) + m && tmp.y < 1.1 - m && tmp.x * s > 0.24 + m && tmp.x * s < 1.08 - m))
    }
    if (low) {
      const [right, left] = [covers(1), covers(-1)]
      if (right && left) low = false
      else if (!lifted || (ui.classList.contains('leftward') ? left : right)) ui.classList.toggle('leftward', right)
    }
    ui.classList.toggle('seated', seated || phase === 'closing')
    ui.classList.toggle('lifted', low)
    ui.classList.toggle('adrift', after)
    point(cam)
  }
  /** Once per frame, on every screen: a few milliseconds of work for what comes next. */
  function tick(renderer, screen, still = true) {
    camera ??= film(renderer)
    const menus = screen === 'entry' || screen === 'story' || (screen === 'chair' && still) // the other chair asks first, and makes its room meanwhile
    if (!ui.isConnected) return aheadTick(menus || (screen === 'stage' && still), menus || screen === 'stage' ? 'menu' : screen)
    aheadTick(!phase || seated || (hypot(...vel) < 0.08 && clock - turning > 0.35 && !drag), phase ? 'life' : 'menu')
  }
  function captionSize() {
    try {
      return localStorage.getItem('life.caption')
    } catch {}
  }
  async function begin() {
    scape.start()
    done = false
    // Asked once, before the first step, and never in the way again. Settings can bring it back.
    let asked = 'off'
    try {
      asked = localStorage.getItem('life.help') ?? 'ask'
    } catch {}
    if (asked === 'ask' && !textOnly && !help && !life.after) {
      const answer = (yes) => {
        endHelp()
        if (yes) help = { step: 0, turned: 0, walked: 0, t: 0 }
        begin()
      }
      return title('', 'Would you like help with moving around?', 'Four short steps while you begin. You can skip them at any time.', [['Yes, please', () => answer(true), true], ['No, thank you', () => answer(false)]])
    }
    if (!textOnly) onWalk?.()
    // Pressed before the room is ready: the card stays, says so, and gives way the moment it is.
    if (!pre && !bare && !textOnly) {
      const mine = visit,
        small = card.querySelector('small'),
        words = small.textContent
      if (small.dataset.wait) return
      small.dataset.wait = '1'
      small.textContent = (words && words + ' · ') + t('Preparing the day')
      wait((el) => card.append(el))
      await expect(life, 0)?.rush().catch(() => {})
      if (mine === visit && !bare && !card.hidden) endWait() // otherwise it goes on elsewhere, or is over
      delete small.dataset.wait
      if (mine !== visit) return
      small.textContent = words
      // Words alone were chosen meanwhile, or are all there is.
      if (bare || card.hidden) return
    }
    card.hidden = true
    ui.classList.remove('carded')
    open(0)
  }
  /** `direct` { begun, help, textOnly, skip }: everything was asked on the stage already, so the day opens at once. */
  function enter(preset, person = {}, onBack = onExit, backLabel = 'Back', direct = {}) {
    back = onBack
    // Whoever lived the day in words goes on in words.
    if (!preset.after) wordy = !!direct.textOnly
    else if (preset.after && person.words) direct = { ...direct, textOnly: true }
    endArrival() // the last life's words do not follow into this one
    done = busy = bare = false
    awaiting = ''
    script = []
    scriptStep = 0
    ui.classList.remove('adrift', 'seated', 'lifted', 'teaching', 'over')
    titled = new Set()
    goal = help = null
    paused = false
    guideEl.hidden = true
    taught.touch = false
    leading = leading?.dispose()
    taught.led = false
    taught.told = 0
    idle = 0
    delete card.querySelector('small').dataset.wait
    if (!rehearsed?.done) rehearsed = rehearsed?.cancel()
    clearTimeout(cardTimer)
    life = { ...preset, name: person.name || preset.name, person: { ...person, preset: preset.id }, own: preset.name }
    life.called = person.name && person.name !== preset.name ? person.address || person.name : ''
    life.look = lookOf(preset, person)
    // What was chosen on that day is still true here.
    if (life.after) Object.assign(life, { turned: person.turn, picked: person.picked, acted: person.acted !== false, amended: person.amended })
    gentle = document.body.classList.contains('gentle')
    document.body.append(ui)
    clock = turning = round = 0
    path = { t: -1 }
    textOnly = false
    lineQueue = []
    farewell = 'none'
    laid = handed = false
    ember = null
    lent = 0
    set = null
    phase = null
    index = 0
    pre = false
    ;[eye.x, eye.z, yaw] = preset.scenes[0].spawn
    eye.y = 1.6
    pitch = 0
    held = focus = null
    ui.classList.add('carded')
    veil.style.background = '#05070c'
    vel = [0, 0]
    going = -1
    labels()
    veil.style.transitionDuration = '0ms'
    veil.style.opacity = 1
    stageEl.querySelector('small').textContent = t('A life · ') + life.name
    stageEl.querySelector('strong').textContent = life.after ? t(life.scenes[0].place) : t('Before you begin')
    stageEl.querySelector('ol').replaceChildren()
    ui.dataset.stage = 'Before you begin'
    caption.hidden = true
    offer(null)
    hint.textContent = ''
    // Intensity is chosen before anything moves or sounds.
    title(t('A life · ') + life.name + ', ' + preset.age, life.line, [common.intensity, preset.gentle], [
      ['Begin', begin, true],
      ['Begin with text only', () => ((textOnly = wordy = true), begin())],
      ...(life.after ? [] : [['Skip to the crossing', finish]]),
      [backLabel, () => (leave(), back())],
    ])
    // The first place has usually been made while this life was being chosen. The card floats over it; Begin can be
    // pressed at once and is answered as soon as the room is ready.
    const mine = ++visit,
      start = card.querySelectorAll('div button')
    start[0].focus({ preventScroll: true })
    walkingIn = !!direct.begun && !direct.textOnly && !direct.skip
    if (direct.begun) {
      textOnly = !!direct.textOnly
      if (direct.help) help = { step: 0, turned: 0, walked: 0, t: 0 }
      // Out of the light the story ended in.
      if (walkingIn) ui.classList.add('pale'), (veil.style.background = direct.dark ? '#05070c' : LIGHT), (card.hidden = true), ui.classList.remove('carded')
    }
    atDoor = !!life.after && direct.begun && !direct.dark && !!onApproach
    if (atDoor) {
      ui.classList.remove('pale')
      veil.style.background = '#05070c'
      veil.style.opacity = 0.2
    }
    const task = expect(life, 0)
    free(spare)
    spare = null
    task?.rush().then(
      (made) => {
        if (mine === visit) endWait(), ui.classList.remove('pale')
        if (!made || mine !== visit || phase || set || going >= 0) return
        set = made
        next = null
        pre = true
        fill = set.fill
        if (done) return // already on the way to the crossing: the light stays, and the room is not shown
        if (walkingIn) return begin()
        fade(0.55, 700)
        // While the card is being read, the second place is made: nothing is moving yet that could stutter.
        expect(life, 1)
      },
      (error) => {
        if (mine !== visit) return
        endWait()
        ui.classList.remove('pale')
        console.warn(error)
        if (done) return
        if (walkingIn) {
          card.hidden = walkingIn = false
          ui.classList.add('carded')
          veil.style.background = '#05070c'
          hint.textContent = ''
          direct.free?.() // the card is answered with the pointer
        }
        // Words need no scenery: the day can still be told.
        bare = textOnly = true
        next = null
        start[0].hidden = true
        card.querySelector('p').textContent = t(life.after ? 'This place could not be opened. Keep the data folder beside the page. You can follow it in words, or go back.' : 'The scenes for this day could not be opened. Keep the data folder beside the page. You can follow the day in words, or go on to the crossing.')
      },
    )
    window.addEventListener('keydown', press, true)
    window.addEventListener('keyup', lift, true)
    window.addEventListener('blur', blur)
    if (direct.skip) finish()
    else if (direct.textOnly) begin()
    else if (walkingIn && !task?.done) wait(), setTimeout(() => mine === visit && !pre && !bare && !done && phase === null && (hint.textContent = t('Preparing the day')), 700)
  }
  /** The world waits while a menu is open, and goes on where it was, with whatever was changed there. */
  function hold(on) {
    if (on === paused) return
    paused = on
    keys.clear()
    drag = null
    if (on) {
      resume = !audio.paused && !audio.ended
      audio.pause()
      guideEl.hidden = true
      return
    }
    labels()
    audio.volume = loudness('voice')
    if (resume && !caption.hidden && voiced()) audio.play().catch(() => {})
  }
  // What the menu offers on the way: nothing here is ever more than two presses away.
  const shortcuts = () => (!card.hidden || done ? [] : [...(phase && !textOnly ? [['Skip ahead', skip]] : []), life.after ? ['Back to the valley', () => out('back')] : ['Skip to the crossing', finish]])
  function leave() {
    visit++
    motion++
    busy = false
    clearTimeout(cardTimer)
    endWait()
    ui.classList.remove('pale')
    ui.remove()
    dropGuests()
    forget()
    release(set)
    sweep()
    audio.pause()
    scape.stop()
    keys.clear()
    window.removeEventListener('keydown', press, true)
    window.removeEventListener('keyup', lift, true)
    window.removeEventListener('blur', blur)
    if (previous) {
      const { cam, renderer } = previous
      cam.position.copy(previous.position)
      cam.rotation.copy(previous.rotation)
      cam.fov = previous.fov
      cam.near = previous.near
      cam.far = previous.far
      cam.updateProjectionMatrix()
      renderer.toneMapping = previous.tone
      renderer.toneMappingExposure = previous.exposure
      renderer.shadowMap.autoUpdate = previous.auto
      renderer.shadowMap.type = previous.type
      renderer.shadowMap.needsUpdate = true
      previous = null
    }
    set = null
    going = -1
    $('.life-place').classList.remove('shown')
    lineQueue = []
    ui.classList.remove('carded')
  }
  const probe = () => ({
    light: !!lightShown,
    phase,
    index,
    stage: ui.dataset.stage,
    place: stageEl.querySelector('strong').textContent,
    caption: caption.hidden ? '' : caption.querySelector('span').textContent,
    act: act.hidden ? '' : act.textContent,
    hint: hint.textContent,
    goal: goal && { kind: goal.kind, at: [goal.at.x, goal.at.y, goal.at.z], label: goal.ref.label ?? goal.ref.name ?? '' },
    held: held?.id ?? null,
    doing: !!doing,
    pending: !!pending,
    yaw,
    eye: eye.toArray(),
    saturation,
    body: phase === 'above' && body ? [body.root.position.x, body.root.position.z] : null,
    room: set?.free(eye.x, eye.z),
    seen: set?.things.filter((th) => th.seen).length,
    things: set?.things.map((th) => [th.id, ...th.at, th.way, th.when]),
    cast: set?.cast.map((p) => [p.name, ...p.at]),
    lightShown,
    done,
    card: !card.hidden,
  })
  /** What is badly placed here, in words (shared/routes.js). Asked of every place as it opens under ?test. */
  const faults = () => {
    const d = life.scenes[index], { passing } = d,
      // What any choice could leave here counts too. What has been laid where it belongs, such as a sign already in the boat, need not be reached again.
      spots = [...(set.every ?? set.things).filter((th) => !th.mended && !th.kept).map((th) => [th.label, th.home.x, th.home.z, 'thing']), ...set.cast.filter((p) => p.figure.root.visible).map((p) => [p.name, p.at[0], p.at[1], 'person'])]
    if (passing) spots.push(['the seat', passing.seat[0], passing.seat[1], 'seat', passing.lie ? 2 : 5])
    if (set.door) spots.push(['the way out', set.door.x, set.door.z, 'door', 2])
    const starts = [...(passing?.wake ? [['on waking', ...passing.wake]] : []), ...set.things.filter((th) => th.mend?.act?.stand).map((th) => [th.label + ', afterwards', ...th.mend.act.stand])]
    return audit(set.free, d.spawn, spots, starts).map((what) => `${life.name} · ${d.place} · ${what}`)
  }
  /** Whose life this is and how far it has come, for the diary (menu/pages.js). */
  const reader = () => life && { id: life.id, name: life.name, at: index, turn: life.turned, after: !!life.after }
  /** For a note from whoever is playing: enough to stand here again. */
  const where = () => ({ life: life?.id, phase, index, eye: eye.toArray().map((v) => +v.toFixed(2)), yaw: +yaw.toFixed(2), pitch: +pitch.toFixed(2), held: held?.id, choice: life?.turned, smaller: life?.picked })
  // For the checks: how far below each keepsake the nearest surface is, so nothing is left hanging in the air. `all` takes in
  // what every choice could leave here.
  const gaps = (all) => {
    const ray = Object.assign(new T.Raycaster(), { camera: new T.PerspectiveCamera() }),
      down = new T.Vector3(0, -1, 0)
    set.scene.updateMatrixWorld(true)
    return (all ? set.every : set.things).map((th) => {
      const was = th.group.visible // shown while it is measured
      th.group.visible = true
      const own = new Set()
      th.group.traverse((o) => own.add(o))
      ray.set(tmp.set(th.at[0], th.at[1] + 0.12, th.at[2]).clone(), down)
      const shown = (o) => !o || (o.visible && shown(o.parent))
      const hit = ray.intersectObject(set.scene, true).find((h) => shown(h.object) && !own.has(h.object) && h.object.isMesh && !set.every.some((x) => x.ring === h.object))
      // The same under the corners of what it stands on, before and after anything is done with it: how far each is from its support.
      const over = [null, ...(th.then ? [th.then] : [])].flatMap((after) => {
        const box = new T.Box3(),
          inverse = th.group.matrixWorld.clone().invert(),
          points = []
        for (const child of th.group.children) {
          if (after ? child !== after : child === th.then) continue
          child.traverse((o) => {
            const p = o.isMesh && o.geometry.attributes.position
            if (p) for (let i = 0; i < p.count; i++) points.push(new T.Vector3().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld))
          })
        }
        const low = points.reduce((a, p) => Math.min(a, p.y), Infinity)
        for (const p of points) if (p.y < low + 0.02) box.expandByPoint(p.applyMatrix4(inverse))
        const mid = box.getCenter(new T.Vector3()), half = box.getSize(new T.Vector3()).multiplyScalar(0.4)
        return [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([x, z]) => {
          const at = new T.Vector3(mid.x + x * half.x, mid.y, mid.z + z * half.z).applyMatrix4(th.group.matrixWorld)
          // Three rays a finger apart: one may fall between two slats, never all of them.
          const drop = Math.min(...[-0.02, 0, 0.02].map((dz) => {
            ray.set(new T.Vector3(at.x, low + 0.03, at.z + dz), down)
            const under = ray.intersectObject(set.scene, true).find((h) => shown(h.object) && !own.has(h.object) && h.object.isMesh && !set.every.some((t) => t.ring === h.object))
            return under ? under.distance - 0.03 : 9
          }))
          return drop > 0.02 ? [[+at.x.toFixed(2), +at.z.toFixed(2), +drop.toFixed(3)]] : []
        })
      })
      th.group.visible = was
      return [th.id, th.way, hit ? hit.distance - 0.12 : 9, th.when, over]
    })
  }
  // For the checks: how far a thing that nobody holds is from how it should lie.
  const askew = (id) => {
    const th = set.things.find((th) => th.id === id)
    if (!th) return 0
    const { rotation: r, position, userData } = th.group,
      plates = (userData.loose ?? []).map((o, i) => (o.parent === set.scene ? o.position.distanceTo(spot.set(...RACK[i])) : o.position.distanceTo(spot.set(0, 0.0066 * (4 - i), 0))))
    return Math.abs(r.z - th.roll) + Math.abs(r.x - th.lean) + position.distanceTo(th.home) + plates.reduce((a, b) => a + b, 0)
  }
  const pose = (x, y, z, a, b) => {
    watch = null
    eye.set(x, y, z)
    yaw = a
    pitch = b
  }
  // From the main menu on: surfaces, Lia, and the painted things every place shares, a job at a time.
  let warmed = null
  const warm = () =>
    (warmed ??= prepare('studio', function* () {
      yield Promise.all([loadSet(), loadCast([GUIDE])])
      // A few keepsakes cost most of a second the first time and nothing after.
      const costly = ['phone', 'plates', 'mop', 'photo', 'vase'].map((make) => () => {
        const thing = presets.flatMap((p) => p.scenes.flatMap((s) => s.things)).find((x) => x.make === make)
        keepsake(make, thing).traverse((o) => o.geometry?.dispose())
      })
      for (const [i, paint] of [...workshop, ...costly, bakeCrust, ...studio].entries()) {
        const strips = paint()
        if (strips?.next) yield* strips
        yield 'paint ' + i
      }
    })).promise.catch(() => (warmed = null))
  // Every kind of shader a day will need is compiled once per visit. Going quietly through a last room and its evening
  // streets while the entrant is still on the menu means nothing later has to wait for the driver.
  function* rehearsal(p) {
    let room = null
    const soft = document.body.classList.contains('gentle')
    try {
      for (const i of [2, 1]) {
        room = yield* placeAhead(p, i, soft)
        if (i === 2) {
          const ghosts = new T.Group(),
            kinds = new Set()
          room.walls.traverse((m) => {
            if (!m.isMesh || kinds.has(m.material)) return
            kinds.add(m.material)
            const g = m.material.clone()
            g.transparent = true
            g.depthWrite = false
            ghosts.add(new T.Mesh(m.geometry, g))
          })
          const guide = figure({ face: GUIDE, spirit: true }),
            { beacon, tunnel } = lantern()
          yield 'rehearse'
          const streets = yield* neighbourhood({ size: [6, 6], life: '', gentle: soft })
          streets.shell.visible = true
          const parts = [ghosts, guide.root, beacon, tunnel, streets.group]
          for (const o of parts) (o.visible = false), room.scene.add(o)
          yield* camera.warm(room.scene, lens, parts)
          for (const o of parts) room.scene.remove(o)
          // Geometry goes. The paints stay for the visit: a shader is kept only as long as something wears it.
          for (const o of [beacon, tunnel, streets.group]) o.traverse((m) => m.geometry?.dispose?.())
        }
        room.env?.dispose()
        room.dispose()
        room = null
        yield 'tidy'
      }
    } finally {
      if (room) room.env?.dispose(), room.dispose()
    }
  }
  // Each life once: the first one from the main menu, the chosen one while its opening is told.
  const rehearse = (p) => {
    if (rehearsed?.life === p.id) return
    if (!rehearsed?.done) rehearsed?.cancel()
    rehearsed = Object.assign(prepare('rehearsal', () => rehearsal(p), { idle: true }), { life: p.id })
  }
  let rehearsed = null
  const aheadState = () => (!next ? 'nothing asked' : next.task.done ? 'ready' : next.task.label + ' · ' + (next.task.at ?? 'not begun') + (next.task.blocked ? ' · waiting for a file' : ''))
  /** Any one place of a life, for whoever asks: it is theirs to show, and to give back with `release`. */
  const make = (p) => camera && prepare('place ' + p.id + ' again', () => placeAhead(p, 0, document.body.classList.contains('gentle')), { first: true })
  return { film: () => camera, out, took: (yes) => (say('', yes ? 'It weighs almost nothing now.' : 'You put it back. It was yours either way.'), true), make, release, ahead: aheadState, enter, leave, warm, rehearse, expect: (p) => expect(p, 0), tick, render, gaps, askew, faults, reader, parts: () => ({ set, camera, passing: life.scenes[index].passing }), probe, where, pose, skip, act: () => more.hidden && !paused && doAct(), turn, hold, shortcuts, walking: () => card.hidden && !textOnly && !!ui.isConnected, keys }
}
