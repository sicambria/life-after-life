import { circleStage } from './learn/circle.js'
import { engrave } from './shared/ornaments.js'
import { swifts } from './valley/swifts.js'
import { outing } from './valley/outing.js'
import { library } from './menu/library.js'
import { t, languageMenu } from './shared/locale.js'
import { planetaryReef } from './meditate/reef.js'
import { living, wrap } from './valley/living.js'
import { residents } from './valley/residents.js'
import { meeting } from './valley/meeting.js'
import { named } from './valley/named.js'
import { people, sources } from './menu/people.js'
import { choose as readBy, voices } from './shared/voice.js'
import { hush, speech } from './learn/conversation.js'
import { compass } from './valley/compass.js'
import { welcomeTable } from './menu/welcome.js'
import { menu } from './menu/menu.js'
import { walking } from './valley/walk.js'
import { createStory } from './learn/story.js'
import { createSwim } from './meditate/swim.js'
import { lookOf, createPrologue } from './life/prologue.js'
import { createStage } from './life/stage.js'
import { createChair } from './life/chair.js'
import { place, places } from './life/after.js'
import * as dressing from './life/dressing.js'
import { loudness, scape } from './shared/scape.js'
import { mouseLook } from './shared/look.js'
import { bare, hold, pad, touchy } from './shared/touch.js'
import { presets, preset as lifeOf } from './life/presets.js'
import { radius } from './gardens.js'
import { planets, worlds } from './worlds.js'
import { sanctuary } from './meditate/sanctuary.js'
import { studio } from './shared/studio.js'
import { notes } from './shared/note.js'
import { printed } from './life/lead.js'
import { air, atmosphere } from './ambience.js'
import { timer } from './timing.js'
import * as T from 'three'
import {
  V,
  scene,
  load,
  pi,
  cos,
  sin,
  clamp,
  hypot,
  abs,
  max,
  min,
  rnd,
} from './base.js'
import { lighting, rain, mood, time } from './light.js'
import { hubs, nearby, roads, deck, onDeck } from './basins.js'
import { city, fountain, rooms, show, clear, world, local } from './places.js'
import { landscape, height } from './land.js'
import { glide } from './shared/glide.js'
import { pages } from './menu/pages.js'
const $ = (id: string) => document.getElementById(id)!
// What people see while all of this is being made (menu/opening.js). Between two large pieces of work it gets a turn.
const opening = (window as any).opening
opening.begun = true
const breath = () => new Promise((done) => setTimeout(done))
const canvas = $('world') as HTMLCanvasElement,
  dialog = $('panel') as HTMLDialogElement
const query = new URLSearchParams(location.search)
let toast = 0
function say(s: string, ms = 3400) {
  clearTimeout(toast)
  $('status').textContent = t(s)
  toast = window.setTimeout(() => ($('status').textContent = ''), ms)
}
function button(where: HTMLElement, name: string, fn: () => void, gold = false) {
  const b = document.createElement('button')
  b.dataset.label = name
  b.textContent = t(name)
  engrave(b, name)
  b.onclick = () => {
    b.blur()
    fn()
  }
  if (gold) b.className = 'gold'
  where.append(b)
  return b
}
async function start() {
  const renderer = new T.WebGLRenderer({ canvas, powerPreference: 'high-performance' })
  const cam = new T.PerspectiveCamera(59, 1, 0.085, 5100),
    p = cam.position
  cam.rotation.order = 'YXZ'
  renderer.info.autoReset = false
  // Asking the driver for shader logs blocks until it has finished; that was over half of every long frame.
  // Open the page with ?shaders to see them while writing one.
  renderer.debug.checkShaderErrors = query.has('shaders')
  T.DefaultLoadingManager.onProgress = (_, n) => opening.arrived(0.1 + Math.min(0.8, n / 32))
  await load()
  T.DefaultLoadingManager.onProgress = () => {}
  opening.building()
  await breath()
  const fx = lighting(renderer, cam),
    flow = (await breath(), landscape()),
    wildlife = air(),
    birds = swifts(cam, scene),
    sound = atmosphere()
  await breath()
  city()
  await breath()
  const life = living()
  await breath()
  const neighbors = residents(scene)
  await breath()
  const navigate = compass(hubs, roads)
  let trees: number[][] = []
  const cup = welcomeTable(scene)
  const jets = fountain(),
    space = planets(planetaryReef)
  let planet = 0,
    orbit = false,
    range = 3,
    site = { height, clear }
  const keys = new Set<string>(),
    acts = new Set<number>(),
    unlit = new Set<number>()
  let screen = 'entry'
  const save = 'life-valley-v1'
  try {
    const a = JSON.parse(localStorage.getItem(save) || '[]')
    if (Array.isArray(a)) for (const n of a) if (Number.isInteger(n) && rooms[n]) acts.add(n)
  } catch {}
  let inside: any = null,
    yaw = 0,
    pitch = 0,
    fly = true,
    seated = false,
    quality = 1,
    scale = 1,
    last = 0
  const prefKey = 'life.preferences.v1'
  let gentle = matchMedia('(prefers-reduced-motion: reduce)').matches,
    large = false,
    chosen = false // the graphics, by somebody or for a weak device; saved only then, so that the usual is never taken for a choice
  try {
    const prefs = JSON.parse(localStorage.getItem(prefKey) || '{}')
    if (typeof prefs.gentle === 'boolean') gentle = prefs.gentle
    large = prefs.large === true
    quality = prefs.quality === 0 ? 0 : 1
    chosen = typeof prefs.quality === 'number'
  } catch {}
  function applyPreferences(save = false) {
    document.body.classList.toggle('large', large)
    document.body.classList.toggle('gentle', gentle)
    if (save)
      try {
        localStorage.setItem(prefKey, JSON.stringify({ gentle, large, ...((chosen || opening.picked) && { quality }) }))
      } catch {
        say('Settings apply for this visit.')
      }
  }
  applyPreferences()
  let previous: number[] = []
  let bearing: any = null
  function view(x: number, y: number, z: number, a: number, b: number, air = true) {
    orbit = false
    planet = 0
    inside = null
    action = () => {}
    p.set(x, y, z)
    bearing = null
    yaw = a
    pitch = b
    fly = air
    seated = false
    keys.clear()
    steady()
    if (screen !== 'quiet') dialog.close()
  }
  const home = () => view(-12.6, 5.68, 53, 0.397, 0.096, false)
  const park = () => view(0, 5.68, 39, 0, 0.094, false)
  const overlook = () => view(11, 14, 79, 0.198, 0.04)
  function visit(r: any) {
    const [x, z] = world(r, 0, r.d / 2 + 6)
    view(x, 5.68, z, r.yaw, 0, false)
  }
  function resize() {
    cam.aspect = innerWidth / innerHeight
    cam.updateProjectionMatrix()
    const factor =
      Math.min(
        devicePixelRatio,
        quality ? 1.25 : 1,
        Math.sqrt((quality ? 1960000 : 921600) / (innerWidth * innerHeight)),
      ) * scale
    fx.resize(Math.round(innerWidth * factor), Math.round(innerHeight * factor), quality)
  }
  window.onresize = resize
  resize()
  function ground(x: number, z: number) {
    if (planet) return site.height(x, z)
    return onDeck(x, z) ? deck : height(x, z)
  }
  function ascend(id: number) {
    view(0, 0, 0, 0, 0)
    planet = id
    range = 3
    orbit = true
    say('Drag to turn · Space to rise · C to approach · F to land')
  }
  function arrive() {
    if (!planet) return home()
    const id = planet
    view(0, 13.68, 0, 0, 0.14, false)
    planet = id
    site = space.land(id)
    say('F to fly · Hold Shift and Space for orbit')
  }
  function chooseWorld() {
    open('Beyond the valley')
    text('Choose an orbit, then land with F. Each world has one landing region. Escape returns to the menu.')
    worlds.forEach((name, i) => button(dialog, name, () => ascend(i), planet === i))
    text(
      'Spiritual Worlds  /  The garden city　·　Saffron Sea  /  Amber terraces　·　Vesper Ice  /  Polar fjords',
    )
  }
  function toggle() {
    if (orbit) return arrive()
    if (seated) {
      stand()
      return
    }
    if (inside) return say('Walk through the arch before taking flight.')
    if (!fly) {
      fly = true
      p.y += 2.2
      return
    }
    if (ground(p.x, p.z) < 0) return say('Over water · choose a landing on the shore or a bridge.')
    if (
      planet
        ? !site.clear(p.x, p.z)
        : rooms.some((r) => {
            const [a, b] = local(r, p.x, p.z)
            return abs(a) < r.w / 2 && abs(b) < r.d / 2
          }) || !clear(p.x, p.z)
    )
      return say('Choose open ground to land.')
    fly = false
    p.y = ground(p.x, p.z) + 1.68
    pitch = 0
  }
  let lastTap = -1000
  const pointer = new Map<number, [number, number]>()
  canvas.onpointerdown = (e) => {
    if (screen !== 'fly' && screen !== 'walk') return
    if (screen === 'fly' && e.pointerType === 'touch' && e.timeStamp - lastTap < 420) $('hud').hidden = false
    lastTap = e.timeStamp
    canvas.setPointerCapture(e.pointerId)
    pointer.set(e.pointerId, [e.clientX, e.clientY])
  }
  canvas.onpointermove = (e) => {
    const old = pointer.get(e.pointerId)
    if (!old) return
    if (screen === 'fly' && pointer.size === 2) {
      const other = [...pointer].find(([id]) => id !== e.pointerId)![1]
      const apart = (a: [number, number]) => Math.hypot(a[0] - other[0], a[1] - other[1])
      zoom((apart(old) - apart([e.clientX, e.clientY])) * 4)
      pointer.set(e.pointerId, [e.clientX, e.clientY])
      return
    }
    const sensitivity = gentle ? 0.0018 : 0.004
    yaw -= (e.clientX - old[0]) * sensitivity
    pitch -= (e.clientY - old[1]) * sensitivity
    pointer.set(e.pointerId, [e.clientX, e.clientY])
  }
  canvas.onlostpointercapture = (e) => pointer.delete(e.pointerId)
  function zoom(by: number) {
    if (orbit) {
      range = clamp(range + by * 0.003, 1.25, 7)
      return
    }
    cam.fov = clamp(cam.fov + by * 0.03, 34, 85)
    cam.updateProjectionMatrix()
  }
  canvas.onwheel = (e) => screen === 'fly' && zoom(e.deltaY)
  function open(title: string) {
    keys.clear()
    delete dialog.dataset.room
    dialog.replaceChildren()
    button(dialog, 'Close ×', () => dialog.close()).className = 'close'
    const h = document.createElement('h2')
    h.textContent = t(title)
    dialog.append(h)
    dialog.setAttribute('aria-label', t(title))
    mouse.give()
    if (screen === 'life') prologue.hold(true)
    dialog.showModal()
    dialog.scrollTop = 0
  }
  dialog.addEventListener('close', () => {
    if (dialog.open) return // one panel gave way to the next
    if (screen === 'life') prologue.hold(false)
    if (screen === 'walk' || (screen === 'life' && prologue.walking())) mouse.take()
  })
  const text = (content: string) => {
    const el = document.createElement('p')
    el.textContent = t(content)
    dialog.append(el)
  }
  function map() {
    open('Across the water')
    button(dialog, 'Planets', chooseWorld)
    text('Choose a doorway to arrive outside. Select a numbered island to find its rooms.')
    const chart = document.createElement('canvas')
    chart.width = 1000
    chart.height = 500
    chart.id = 'map'
    dialog.append(chart)
    const c = chart.getContext('2d')!,
      X = (x: number) => x * 0.52 + 500,
      Z = (z: number) => z * 0.46 + 235
    c.lineWidth = 3
    c.strokeStyle = '#b2d6cc77'
    for (const r of roads) {
      c.beginPath()
      c.moveTo(X(r.x), Z(r.z))
      c.lineTo(X(r.x + r.s * r.length), Z(r.z + r.c * r.length))
      c.stroke()
    }
    c.textAlign = 'center'
    c.font = 'bold 27px system-ui'
    for (const h of hubs) {
      const x = X(h.x),
        z = Z(h.z)
      c.fillStyle = '#efce8a'
      c.beginPath()
      c.arc(x, z, 22, 0, 7)
      c.fill()
      c.fillStyle = '#12313c'
      c.fillText(String(h.i + 1), x, z + 9)
      c.fillStyle = '#fff'
      c.fillText(t(h.name), x, z - 31)
    }
    c.fillStyle = '#fff'
    c.beginPath()
    c.arc(X(p.x), Z(p.z), 8, 0, 7)
    c.fill()
    chart.onclick = (e) => {
      const b = chart.getBoundingClientRect(),
        h = nearby(
          (((e.clientX - b.left) * 1000) / b.width - 500) / 0.52,
          (((e.clientY - b.top) * 500) / b.height - 235) / 0.46,
        )
      $('hub' + h.i).scrollIntoView({ block: 'center' })
    }
    button(dialog, 'Overlook', overlook)
    button(dialog, 'Park', park)
    button(dialog, 'Clear destination', () => {
      bearing = null
      dialog.close()
    })
    button(dialog, 'Falls', () => view(-159, 39, -32, 0.23, 0.11))
    button(dialog, 'Ridge', () => view(250, 216, 486, 0.48, -0.34))
    button(dialog, 'Lake', () => view(101, 7, 115, 0.8, 0.07))
    button(dialog, 'Turtle lagoon', () => view(95, -6, 225, 0, -0.086))
    for (const hub of hubs) {
      const row = document.createElement('article')
      row.id = 'hub' + hub.i
      dialog.append(row)
      const header = document.createElement('h3')
      header.textContent = hub.i + 1 + ' · ' + t(hub.name)
      row.append(header)
      button(row, 'Track', () => {
        if (planet || orbit) home()
        bearing = hub
        dialog.close()
      })
      for (const r of rooms.filter((r) => r.hub === hub)) {
        button(
          row,
          (acts.has(r.id) ? '✦ ' : '') +
            t(r.job[0]) +
            (r.hall ? t(' hall') + ' · ' + hub.seats + t(' seats') : ''),
          () => visit(r),
        )
      }
    }
  }
  const lights = ['Sunset', 'Daylight', 'Twilight']
  function light() {
    setLight((mood.value + 1) % 3)
  }
  function weather() {
    rain.value = 1 - rain.value
    fx.change()
  }
  const header = $('keys')
  // One small control on every screen where there is somewhere to walk or fly. Everything else is inside.
  const menuButton = (where: HTMLElement) => {
    const b = button(where, 'Menu', pause)
    b.classList.add('menu-button')
    return b
  }
  menuButton(header)
  menuButton($('walk')).id = 'walk-menu'
  button($('walk'), 'Book of Wisdom', () => reading.show()).className = 'pages-button'
  let nature = false,
    fromStory = false
  function setNature(on: boolean) {
    if (on !== nature) nature = sound.toggle()
  }
  /** Everything one might want while walking, in one place. The world waits meanwhile. */
  function pause() {
    open('Pause')
    dialog.dataset.room = 'pause'
    const row = (name: string, fn: () => void, gold = false) =>
      button(
        dialog,
        name,
        () => {
          dialog.close()
          fn()
        },
        gold,
      )
    row('Keep going', () => {}, true)
    if (screen === 'life') for (const [name, fn] of prologue.shortcuts() as [string, () => void][]) row(name, fn)
    if (screen === 'walk') {
      row('Journey map', journey.map)
      row('Back to Park', journey.rest)
    }
    if (screen === 'fly') {
      if (fromStory) row('Journey map', toHub)
      row(orbit ? 'Descend' : fly ? 'Land' : 'Fly', toggle)
      row('Map', map)
      row('Planets', chooseWorld)
      if (!orbit && !planet) {
        row(lights[(mood.value + 1) % 3], light)
        row(rain.value ? 'Clear sky' : 'Rain', weather)
      }
      row('Meet someone · T', meetPeople)
      row('Go home', home)
      row('Overlook', overlook)
      row('Studio', editor)
      row('Hide interface · H', () => {
        $('hud').hidden = true
        say('')
      })
    }
    if (reading.has()) row(screen === 'life' && !prologue.reader()?.after ? 'Diary' : 'Book of Wisdom', () => reading.show())
    row('Music', music)
    const hear = button(dialog, scape.muted ? 'Sound off' : 'Sound on', () => {
      silence(!scape.muted)
      hear.textContent = t(scape.muted ? 'Sound off' : 'Sound on')
    })
    row('Settings', settings)
    row('Main menu', () => (screen === 'walk' ? story.exit() : toMenu()))
  }
  /** One switch for all of it: voices, rooms and weather, and music. Captions carry every word. */
  function silence(on: boolean) {
    scape.mute(on)
    rest.audio.mute(on)
    if (on) hush()
    if (on) setNature(false)
  }
  const saved = (key: string) => {
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  }
  const keep = (key: string, value: string) => {
    try {
      localStorage.setItem(key, value)
    } catch {
      say('Settings apply for this visit.')
    }
  }
  function settings() {
    open('Settings')
    dialog.dataset.room = 'settings'
    const group = (title: string) => {
      const el = document.createElement('section'),
        h = document.createElement('h3')
      h.textContent = t(title)
      el.append(h)
      dialog.append(el)
      return el
    }
    const choice = (where: HTMLElement, name: string, read: () => boolean, write: (on: boolean) => void) => {
      const b = button(where, name, () => {
        write(!read())
        b.setAttribute('aria-pressed', String(read()))
      })
      b.setAttribute('aria-pressed', String(read()))
    }
    const dial = (where: HTMLElement, name: string, value: number, write: (v: number) => void) => {
      const label = document.createElement('label'),
        el = document.createElement('input')
      Object.assign(el, { type: 'range', min: '0', max: '1', step: '0.05', value: String(value) })
      el.oninput = () => write(Number(el.value))
      label.append(t(name) + ' ', el)
      where.append(label)
    }
    // Voice and ambience have their own dials beside music.
    const hear = group('Sound')
    dial(hear, 'Music volume', rest.audio.volume, (v) => (rest.audio.volume = v))
    dial(hear, 'Voice volume', loudness('voice', true), (v) => keep('life.volume.voice', String(v)))
    dial(hear, 'Room and weather volume', loudness('ambience', true), (v) => (keep('life.volume.ambience', String(v)), scape.mute(scape.muted)))
    choice(hear, 'Music by itself', () => rest.audio.enabled, () => rest.audio.toggle())
    button(hear, 'Choose music', music)
    // Both sets are recorded beforehand, so neither asks more of the computer. Hungarian is always read by Piper.
    choice(hear, 'Simpler voices (Piper)', () => voices() === 'piper', (on) => readBy(on ? 'piper' : 'pocket'))
    const ease = group('Comfort')
    choice(ease, 'Gentle motion', () => gentle, (on) => ((gentle = on), applyPreferences(true)))
    choice(ease, 'Larger text', () => large, (on) => ((large = on), applyPreferences(true)))
    choice(ease, 'Larger captions', () => captionSize === 200, (on) => {
      captionSize = on ? 200 : 130
      keep('life.caption', String(captionSize))
      captions()
    })
    if (!touchy) choice(ease, 'Look without holding a button', () => mouse.free, (on) => (mouse.free = on))
    choice(ease, 'On-screen movement buttons', () => hands, (on) => {
      hands = on
      keep('life.hands', on ? 'on' : 'off')
      applyHands()
    })
    choice(ease, 'Help with moving', () => saved('life.help') !== 'off', (on) => keep('life.help', on ? 'ask' : 'off'))
    choice(ease, 'Lighter graphics', () => !quality, (on) => {
      quality = on ? 0 : 1
      chosen = true
      applyPreferences(true)
      scale = 1
      resize()
    })
    if (screen !== 'life') {
      const sky = group('Valley')
      lights.forEach((name, i) => {
        const b = button(sky, name, () => {
          setLight(i)
          for (const el of sky.querySelectorAll('[aria-pressed]')) el.setAttribute('aria-pressed', String(el === b))
        })
        b.setAttribute('aria-pressed', String(i === mood.value))
      })
      if (screen === 'fly') choice(sky, 'Nature sounds', () => nature, setNature)
      if (screen === 'entry' || screen === 'fly') button(sky, 'Scene studio', editor)
    }
    const more = group('More')
    languageMenu(more).addEventListener('change', settings)
    button(more, 'Credits', credits)
    if (screen === 'entry')
      button(more, 'Watch the opening', () => {
        dialog.close()
        $('entry').inert = true
        opening.again(enter, { gentle, lighter: !quality, sound: !scape.muted })
      })
    // Kept on the device: one press where the browser offers it, and the way there on an iPhone or iPad.
    if (opening.install)
      button(more, 'Keep on this device', async () => {
        await opening.install.prompt()
        opening.install = null
        settings()
      })
    else if ('standalone' in navigator && !navigator.standalone && location.protocol === 'https:') {
      const how = document.createElement('p')
      how.textContent = t('To keep this world on your device: tap Share in Safari, then Add to Home Screen.')
      more.append(how)
    }
    if (screen === 'entry' && location.hostname === '127.0.0.1' && query.has('colony'))
      button(more, 'Park outing', () => outing({ dialog, open, button, text }))
    const how = document.createElement('details'),
      title = document.createElement('summary')
    title.textContent = t('How to move')
    how.append(title)
    dialog.append(how)
    for (const line of [
      'Walk with W A S D and look around with the mouse. Things and people answer when you come close. On the last day, E chooses the first option and Q the second. In the valley, Q cycles through options and E confirms. Esc opens the menu.',
      'Gentle motion slows walking, flight and turning in the valley. Use Map to go directly to a doorway. In the cove, Shore and Underwater window keep the camera still.',
      'Exploring: hold Shift for speed. F flies or lands, Space rises and C descends. Scroll to zoom. M opens the map, O the planets, P music, L changes the light, H hides the interface. Shift and Space together rise to orbit.',
      'Every hall and house has a front entrance. Follow the aisle to the flower vase. Press E to use a nearby object. Rest in any chair with an interaction prompt. Nothing requires completion.',
    ]) {
      const el = document.createElement('p')
      el.textContent = printed(t(line))
      how.append(el)
    }
  }
  function credits() {
    open('Credits')
    text(
      'Life after Life · Spiritual Worlds. Original fiction, architecture and design by Afterlife Compassion World Corpus contributors · CC BY-SA 4.0. Code AGPLv3. Three.js and meshoptimizer · MIT. Poly Haven · CC0. People: Microsoft Rocketbox © 2020 Microsoft · MIT. Musopen Kickstarter recordings · Public Domain Mark 1.0. Complete credits and source accompany the game.',
    )
    const source = document.createElement('a')
    Object.assign(source, { href: 'https://github.com/sicambria/life-after-life', target: '_blank', rel: 'noopener', textContent: t('Source code') })
    dialog.append(source)
  }
  function music() {
    rest.music()
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (screen === 'walk') journey.interrupt()
      sound.pause()
      hush()
      rest.resetAmbience()
      nature = false
      keys.clear()
    }
  })
  const nav = $('hud').querySelector('nav')!
  // Held buttons for a finger, one hand on the mouse, or a switch. Shown on touch screens and to whoever asks for them.
  let hands = saved('life.hands') ? saved('life.hands') === 'on' : matchMedia('(pointer: coarse)').matches
  let quick = false // Fast, held on until tapped again
  function steady() {
    quick = false
    nav.querySelector('[aria-pressed]')?.setAttribute('aria-pressed', 'false')
  }
  function applyHands() {
    if (!hands) steady()
    document.body.classList.toggle('hands', hands)
    nav.hidden = !hands
  }
  applyHands()
  // Under the left thumb: movement. Under the right: fly or land, height and speed. The rest is in Menu.
  const roam = pad(keys, t)
  nav.append(roam.el)
  const thumbs = document.createElement('div')
  thumbs.className = 'thumbs'
  nav.append(thumbs)
  const travel = button(thumbs, 'Fly', () => toggle())
  for (const [key, name] of [['Space', 'Rise'], ['KeyC', 'Lower']]) button(thumbs, name, () => {}).dataset.key = key
  hold(thumbs, keys)
  const speed = button(thumbs, 'Fast', () => {
    quick = !quick
    speed.setAttribute('aria-pressed', String(quick))
  })
  speed.setAttribute('aria-pressed', 'false')
  const nameRoam = () => {
    roam.name()
    for (const b of thumbs.querySelectorAll('button')) b.textContent = t(b.dataset.label!)
  }
  nameRoam()
  document.addEventListener('life-language', nameRoam)
  $('compass')?.addEventListener('click', () => screen === 'fly' && map())
  canvas.ondblclick = () => {
    if (screen !== 'fly') return
    $('hud').hidden = false
  }
  let audio: AudioContext
  function chime() {
    audio ??= new AudioContext()
    for (const hz of [261.63, 392, 523.25, 659.26]) {
      const o = audio.createOscillator(),
        g = audio.createGain()
      o.frequency.value = hz
      g.gain.value = 0.052
      g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 3)
      o.connect(g).connect(audio.destination)
      o.start()
      o.stop(audio.currentTime + 3)
    }
  }
  let action: () => void = () => {},
    label = ''
  function stand() {
    if (seated) view(previous[0], previous[1], previous[2], previous[3], 0, false)
  }
  function offer() {
    if (screen === 'walk') {
      // What is offered is usually held out below eye level: then the words go to the top.
      walk.classList.toggle('looking-down', (walk.dataset.at === 'table' || pitch < (walk.classList.contains('looking-down') ? -0.5 : -0.6)))
      // Gentler while someone speaks.
      rest.audio.swell(speech.at() === null ? 1 : 0.6, 1.4)
      return journey.update(yaw, inside)
    }
    const go = t(orbit ? 'Descend' : fly ? 'Land' : 'Fly')
    if (travel.textContent !== go) (travel.textContent = go), (travel.dataset.label = orbit ? 'Descend' : fly ? 'Land' : 'Fly')
    let next = '',
      name = '',
      doIt = () => {}
    if (seated) {
      next = 'Stand up'
      doIt = stand
    } else if (inside) {
      const r = inside,
        [x, z] = local(r, p.x, p.z)
      let nearest = 1.55,
        chair
      for (const item of r.chairs) {
        const d = hypot(x - item[0], z - item[1])
        if (d < nearest) {
          nearest = d
          chair = item
        }
      }
      if (r.job[0] === 'Music' && z < -r.d / 2 + 3.5) {
        next = 'Choose music at the organ'
        doIt = music
      } else if (hypot(x, z - r.tz) < (chair ? nearest : 2.75)) {
        next = acts.has(r.id) ? 'Restore the table' : r.job[1]
        doIt = () => {
          if (acts.delete(r.id)) say('The table is ready for another visit.')
          else {
            acts.add(r.id)
            say(r.job[2])
            if (r.job[0] === 'Music') chime()
          }
          try {
            localStorage.setItem(save, JSON.stringify([...acts]))
          } catch {
            say('Changes remain for this visit only.')
          }
        }
      } else if (chair) {
        next = 'Sit and rest'
        doIt = () => {
          previous = [p.x, p.y, p.z, yaw]
          const [u, v] = world(r, chair[0], chair[1])
          p.set(u, deck + 1.16, v)
          yaw = r.yaw + chair[2]
          pitch = 0
          seated = true
        }
      } else {
        next = 'Return to the arch'
        doIt = () => visit(r)
      }
    }
    const near = !inside && !planet && !orbit && !seated && neighbors.nearest(p, fly ? 11 : 5)
    if (near) {
      next = fly ? 'Land beside {name}' : 'Talk with {name}'
      name = named(near.who.id).name
      doIt = fly ? () => beside(near.who.id) : () => talk.begin(near.who)
    }
    action = doIt
    const shown = next.replace('{name}', name)
    if (label !== shown || $('prompt').dataset.room !== String(inside?.id)) {
      $('prompt').dataset.room = String(inside?.id)
      label = shown
      $('prompt').replaceChildren()
      if (next) button($('prompt'), bare('E　' + t(next).replace('{name}', name)), () => action(), true)
      if (inside?.job[0] === 'Music' && !next.includes('organ'))
        button($('prompt'), next.includes('chime') ? 'Chime library · P' : 'Organ · P', music)
    }
  }
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    keys.clear()
    $('hud').hidden = false
    say('Restoring graphics…', 30000)
  })
  canvas.addEventListener('webglcontextrestored', () => location.reload())
  window.onkeydown = (e) => {
    if (dialog.open) return
    if (e.code === 'Escape') {
      e.preventDefault() // or the panel it opens would close with the same key
      if (screen === 'walk' || screen === 'fly') pause()
      else if (screen === 'story' || screen === 'practice') story.exit()
      else if (screen !== 'entry') toMenu()
      return
    }
    if (
      e.code === 'KeyP' &&
      !e.repeat &&
      !(
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      )
    )
      return music()
    if (screen === 'walk') {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      keys.add(e.code)
      if (!e.repeat) {
        if (seated && ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) journey.rise()
        if (e.code === 'KeyE') journey.action()
        if (e.code === 'KeyQ') journey.next()
        if (e.code === 'KeyM') journey.map()
        if (e.code === 'KeyJ') reading.show()
      }
      return
    }
    if (screen !== 'fly') return
    if (e.target instanceof HTMLButtonElement && e.code === 'Space') return
    const answer = talk.with && !e.repeat ? /^(?:Digit|Numpad)([1-4])$/.exec(e.code)?.[1] : null
    if (answer && talk.reply(+answer - 1)) return
    keys.add(e.code)
    if (e.repeat) return
    switch (e.code) {
      case 'KeyO':
        chooseWorld()
        break
      case 'KeyF':
        toggle()
        break
      case 'KeyH':
        $('hud').hidden = !$('hud').hidden
        break
      case 'KeyL':
        light()
        break
      case 'KeyM':
        map()
        break
      case 'KeyE':
        if (talk.with) talk.reply(0)
        else action()
        break
      case 'KeyT':
        meetPeople()
        break
      case 'KeyX':
        home()
        break
    }
  }
  window.onkeyup = (e) => keys.delete(e.code)
  window.onblur = () => {
    keys.clear()
    if (screen === 'walk') journey.interrupt()
  }
  const axis = (a: string, b: string) => Number(keys.has(a)) - Number(keys.has(b))
  function move(dt: number) {
    if (gentle) dt *= 0.5
    yaw += axis('ArrowLeft', 'ArrowRight') * dt * 1.75
    pitch = clamp(pitch + axis('ArrowUp', 'ArrowDown') * dt * 1.45, -1.52, 1.5)
    if (seated) return
    const f = axis('KeyW', 'KeyS'),
      s = axis('KeyD', 'KeyA'),
      u = axis('Space', 'KeyC')
    if (orbit) {
      range = clamp(range + u * dt * 1.6, 1.25, 7)
      yaw -= s * dt
      pitch = clamp(pitch + f * dt, -1.56, 1.56)
      return
    }
    const boost = quick || keys.has('ShiftLeft') || keys.has('ShiftRight')
    const speed = ((fly ? (boost ? 710 : 52) : boost ? (inside ? 7.1 : 17) : 3.65) * dt) / max(1, hypot(f, s))
    const forward = f * (fly ? cos(pitch) : 1)
    const dx = (s * cos(yaw) - forward * sin(yaw)) * speed,
      dz = (-s * sin(yaw) - forward * cos(yaw)) * speed
    if (fly) {
      if (planet && (dx || dz)) {
        // Advance along a great circle, carrying the heading across poles and the date line.
        const r = radius(planet), lat = p.z / r, course = Math.atan2(dx, dz), arc = hypot(dx, dz) / r
        const east = sin(course), south = cos(course)
        const lon = p.x / r + Math.atan2(east * sin(arc), cos(lat) * cos(arc) - sin(lat) * sin(arc) * south)
        p.x = r * Math.atan2(sin(lon), cos(lon))
        p.z = r * Math.asin(clamp(sin(lat) * cos(arc) + cos(lat) * sin(arc) * south, -1, 1))
        const turn = Math.atan2(east * cos(lat), south * cos(lat) * cos(arc) - sin(lat) * sin(arc)) - course
        yaw += Math.atan2(sin(turn), cos(turn))
      } else if (!planet) {
        p.x = wrap(p.x + dx)
        p.z = wrap(p.z + dz)
      }
      let base = max(-18, ground(p.x, p.z) + 1.68)
      if (!planet)
        for (const r of rooms) {
          const [a, b] = local(r, p.x, p.z)
          const away = max(abs(a) - r.w * 0.5 - 2, abs(b) - r.d * 0.5 - 4)
          if (away < 24) base = max(base, (r.h + (r.hall ? 36 : 13)) * clamp(1 - away / 24, 0, 1))
        }
      p.y = clamp(p.y + speed * (f * sin(pitch) + u), base, 1280)
      if (p.y >= 1280) ascend(planet)
    } else {
      const allowed = (x: number, z: number) =>
        ground(x, z) >= 0 &&
        abs(ground(x, z) + 1.68 - p.y) < 0.65 &&
        (planet ? site.clear(x, z) : screen === 'walk' ? journey.allowed(x, z) : clear(x, z))
      const steps = Math.max(1, Math.ceil(speed / 0.25))
      for (let i = 0; i < steps; i++) {
        // A degree of longitude covers less ground towards either pole.
        const width = planet ? max(0.01, cos(p.z / radius(planet))) : 1
        const [east, z] = glide((x: number, z: number) => allowed(x / width, z), p.x * width, p.z, dx / steps, dz / steps)
        const x = east / width
        p.x = planet ? x : wrap(x)
        p.z = planet ? z : wrap(z)
        p.y = ground(p.x, p.z) + 1.68
      }
    }
  }
  const lines = new Float32Array(5200 * 6)
  for (let i = 0; i < lines.length; i += 6) {
    const x = rnd() * 65 - 32,
      y = rnd() * 31 - 12,
      z = rnd() * 65 - 32
    lines.set([x, y, z, x + 0.04, y - 0.52, z], i)
  }
  const drops = new T.BufferGeometry()
  drops.setAttribute('position', new T.BufferAttribute(lines, 3))
  const shower = new T.LineSegments(
    drops,
    new T.LineBasicMaterial({ transparent: true, opacity: 0.18, color: 0xc4dfeb, depthWrite: false }),
  )
  scene.add(shower)
  const entry = $('entry')
  const quiet = $('quiet')
  const walk = $('walk')
  function beginWalk() {
    setNature(false) // the walk brings its own wind, birds and water (scape.js)
    screen = 'walk'
    document.body.dataset.mode = screen
    entry.hidden = $('story').hidden = $('hud').hidden = true
    walk.hidden = false
    keys.clear()
    cam.fov = 59
    cam.updateProjectionMatrix()
    reading.point() // the diary closes behind whoever walks on, and the Book lies open
  }
  function path(data: any) {
    beginWalk()
    // The life lived colours the valley: its light, its music and a wash of its own colour.
    const life = lifeOf(data.person?.life || (data.person?.preset === 'Ana' ? 'ana' : data.person?.preset))
    const hour = { review: 0, glade: 2, helped: 0, hub: 1 }[data.step as string]
    if (life && hour !== undefined) setLight(hour)
    if (life && data.step === 'shore') {
      setLight(life.valley.light)
      rest.audio.turnTo(pieceOf(life)) // already playing for whoever came through the crossing
    }
    rest.audio.swell(1, 2.5)
    mouse.take()
    walk.style.setProperty('--life', life?.valley.tint ?? 'transparent')
    walk.dataset.life = life?.id ?? ''
    journey.start(data)
  }
  function sit([x, z, a]: number[]) {
    previous = [p.x, p.y, p.z, yaw]
    p.set(x, deck + 1.16, z)
    yaw = a
    pitch = 0
    seated = true
    keys.clear()
  }
  const journey = walking({
    compile: () => renderer.compile(scene, cam),
    scene,
    p,
    cupModel: cup,
    view,
    looking: () => [yaw, pitch],
    clear,
    sit,
    stand,
    chime: () => scape.bell(),
    exit: () => story.exit(),
    explore,
    browse: () => browse(),
    visit: goInto,
    // Whoever stands at a door has its place made ready meanwhile. The hall opens quickly, and its offers belong to one visit.
    foresee: (which: string, person: any) => which === 'hall' || person.words || prologue.expect(place(which, person, () => {}, { seen: freshly(person), dressing })),
    open,
    dialog,
    button,
    text,
  })
  $('walk-act').onclick = journey.action
  $('walk-next').onclick = journey.next
  let captionSize = 130
  try {
    if (localStorage.getItem('life.caption') === '200') captionSize = 200
  } catch {}
  const captions = () => walk.style.setProperty('--caption', captionSize + '%')
  captions()
  const stroll = pad(keys, t, () => (seated ? (journey.rise(), false) : true))
  const forward = stroll.el.firstElementChild as HTMLElement
  forward.id = 'walk-forward'
  $('walk').append(stroll.el)
  const nameForward = () => stroll.name('Hold to walk · W')
  nameForward()
  document.addEventListener('life-language', nameForward)
  function toHub() {
    screen = 'story'
    document.body.dataset.mode = screen
    $('hud').hidden = true
    sound.pause()
    rest.stop()
    story.returnHub()
  }
  function explore() {
    $('story').hidden = true
    choose('fly')
    fromStory = true
  }
  /** Whose diary lies open, and how far (menu/pages.js). */
  const reading = pages({
    dialog,
    open,
    button,
    buttons: () => document.querySelectorAll<HTMLButtonElement>('.pages-button'),
    who: () => {
      if (screen === 'life') {
        const now = prologue.reader()
        if (now && !now.after) return { ...now, been: new Set() }
      }
      const person = journey.person()
      if (!person || !['life', 'walk', 'fly'].includes(screen) || (screen === 'fly' && !fromStory)) return null
      const life = lifeOf(person.life || (person.preset === 'Ana' ? 'ana' : person.preset))
      if (!life) return null // practising by oneself, outside any story
      const been = new Set<string>(person.been ?? [])
      if (journey.roams) been.add('city')
      return { id: life.id, name: person.name || life.name, at: 2, turn: person.turn, been, after: true }
    },
  })
  // The life glimpse renders its own generated scenes with the shared renderer.
  const prologue = createPrologue({
    onExit: toMenu,
    onDone: (person: any) => lifeDone?.(person),
    onPause: pause,
    onPages: () => reading.show(),
    onTouched: (thing?: string) => reading.point(thing),
    onApproach: () => fx.render(!!inside, onDeck(p.x, p.z), show(p, unlit).revision),
    onWalk: () => mouse.take(),
    // The music follows the day: low beneath it, and stronger all the way through the crossing.
    music: {
      swell: (to: number, seconds: number) => rest.audio.swell(to, seconds),
      lead: (life: any) => rest.audio.turnTo(pieceOf(life), 7),
    },
  })
  /** The recording that belongs to a life. */
  const pieceOf = (life: any) => {
    const mood = rest.audio.pool.filter((piece: any) => piece.mood === life.valley.music)
    return mood[life.age % mood.length]
  }
  const mouse = mouseLook({
    turn: (dx: number, dy: number) => {
      if (screen === 'life') return prologue.turn(dx, dy)
      const k = gentle ? 0.0011 : 0.0021
      yaw -= dx * k
      pitch = clamp(pitch - dy * k, -1.52, 1.5)
    },
    press: () => (screen === 'life' ? prologue.act() : screen === 'stage' && stage.act()),
    lost: () => (screen === 'stage' ? document.hasFocus() && stage.back() : !dialog.open && (screen === 'life' || screen === 'walk') && pause()),
  })
  let lifeDone: ((person: any) => void) | undefined
  function live(preset: any, person: any, done: (person: any) => void, back?: () => void, backLabel?: string, direct?: object) {
    screen = 'life'
    document.body.dataset.mode = screen
    entry.hidden = $('story').hidden = $('hud').hidden = walk.hidden = true
    keys.clear()
    lifeDone = (after) => {
      lifeDone = undefined
      screen = 'story'
      done(after)
    }
    prologue.enter(
      preset,
      person,
      back &&
        (() => {
          lifeDone = undefined
          screen = 'story'
          document.body.dataset.mode = screen
          $('story').hidden = false
          back()
        }),
      backLabel,
      direct && { ...direct, free: () => mouse.give() },
    )
  }
  // Where a life is chosen and its story first told. It shares the life scenes' camera and helpers.
  const stage = createStage({ film: () => prologue.film(), expect: (p: any) => prologue.expect(p), rehearse: (p: any) => prologue.rehearse(p), music: {
    swell: (to: number, seconds: number) => rest.audio.swell(to, seconds),
    lead: (life: any) => rest.audio.turnTo(pieceOf(life), 5),
  }, listen: () => mouse.take() })
  // One evening met again from the other side. It shares the life scenes' camera and rooms, and keeps its own view.
  const chair = createChair({ film: () => prologue.film(), make: (p: any) => prologue.make(p), release: (s: any) => prologue.release(s), lookOf, music: {
    swell: (to: number, seconds: number) => rest.audio.swell(to, seconds),
  } })
  // The day moves with the way: gold on leaving the house by the water, twilight after the evenings, gold again, then full day.
  const hours: Record<string, number> = { landing: 0, early: 0, lodge: 0, hall: 2, table: 0, round: 0, bench: 2, ward: 2, dusk: 1, house: 0, garden: 0, visit: 0, coil: 0, mist: 1, mornings: 1, gate: 0 }
  // The places of the valley one walks into (after.js). `done('on')` when they were walked out of, 'back' when they were left.
  const freshly = (person: any) => new Set<number>(person.carried >= 0 ? [person.carried] : [])
  /** The Book opens with the places somebody has been in, and further with those they stayed in. Saved with the story. */
  function known(person: any, id: string) {
    if (!(person.been ??= []).includes(id)) person.been.push(id)
  }
  function goInto(which: string, person: any, done: (how: string) => void, seen: Set<number> = freshly(person)) {
    const back = (how: string) => {
        beginWalk()
        mouse.take()
        if (how === 'on') setLight(hours[which]), known(person, which + '+')
        done(how)
      },
      sit = (i: number) => {
        screen = 'chair'
        document.body.dataset.mode = screen
        keys.clear()
        mouse.give() // every way out stands on the screen, and can be clicked
        chair.open({ person, memory: i, from: 'Back to the hall', done: (how: string, sat: boolean) => how === 'park' ? (back('back'), journey.rest()) : (sat && seen.add(i), goInto(which, person, done, seen)) })
      }
    screen = 'life'
    document.body.dataset.mode = screen
    walk.hidden = true
    keys.clear()
    known(person, which)
    let next = -1
    const then = (how: string) => (next < 0 ? back(how) : sit(next)),
      day = place(which, person, then, { seen, dressing, enter: (i: number) => ((next = i), prologue.out('in', true)), take: (i: number) => prologue.took((person.carried = person.carried === i ? undefined : i) === i) })
    prologue.enter(day, person, () => back('back'), 'Back to the valley', { begun: true, dark: which === 'hall', free: () => mouse.give() })
    person.words ? mouse.give() : mouse.take() // words are answered with buttons
  }
  function gather(options: any) {
    screen = 'stage'
    document.body.dataset.mode = screen
    entry.hidden = $('story').hidden = $('hud').hidden = walk.hidden = true
    keys.clear()
    const leaving = (go: any) => (...a: any[]) => {
      screen = 'story'
      document.body.dataset.mode = screen
      go(...a)
    }
    stage.open({ ...options, choose: leaving(options.choose), back: leaving(options.back), links: options.links?.map(([label, fn]: any) => [label, () => (stage.close(), leaving(fn)())]) })
  }
  const circle = circleStage(scene, view, ground, () => gentle, silence)
  const story = createStory({ circle, browse: () => browse(), root: $('story'), view, onExit: toMenu, path, live, gather, expect: (p: any) => prologue.expect(p) })
  let swim: ReturnType<typeof createSwim> | undefined
  function setLight(i: number) {
    mood.value = i
    fx.change()
  }
  function restoreScene(s: any) {
    view(s.pose[0], s.pose[1], s.pose[2], s.pose[3], s.pose[4], s.pose[5])
    trees = s.trees?.slice() ?? []
    life.plant(trees)
    rain.value = s.rain ?? 0
    setLight(s.light ?? mood.value)
    cam.fov = s.fov ?? 59
    cam.updateProjectionMatrix()
  }
  const rest = sanctuary({
    root: quiet,
    dialog,
    open,
    button,
    sound,
    onExit: toMenu,
    restoreScene,
    cycleLight: light,
    swim: () => choose('swim'),
  })
  function editor() {
    if (screen === 'entry') choose('fly')
    studio({
      dialog,
      open,
      button,
      text,
      setLens: (fov: number) => {
        cam.fov = fov
        cam.updateProjectionMatrix()
      },
      editTrees: (type: number) => {
        const x = p.x - 12 * sin(yaw),
          z = p.z - 12 * cos(yaw)
        if (type < 0) trees.pop()
        else if (height(x, z) < 0 || onDeck(x, z, 5) || trees.length >= 16) return false
        else trees.push([x, z, 8, type])
        life.plant(trees)
        return true
      },
      capture: () =>
        orbit || planet || seated
          ? null
          : {
              trees: trees.slice(),
              pose: [...p.toArray(), yaw, pitch, fly],
              light: mood.value,
              rain: rain.value,
              fov: cam.fov,
            },
      restoreScene: (s: any) => {
        // Preview imports in Meditation so placement cannot trap walkers.
        dialog.close()
        choose('quiet', s)
      },
    })
  }
  const markMenu = menu({ button, story, choose, settings })
  /** Beside someone, on foot and facing them. */
  function beside(id: string) {
    const who = neighbors.byId.get(id)!
    if (screen === 'walk') journey.hide()
    if (screen !== 'fly') choose('fly')
    talk.close()
    const [x, z, a] = neighbors.before(who)
    view(x, deck + 1.68, z, a, 0.02, false)
    talk.expect(who)
  }
  const meetPeople = () => people({ dialog, open, text, button, visit: beside, others: readers })
  const talk = meeting({
    residents: neighbors,
    root: $('meeting'),
    sources: (name: string, data: any) => sources({ dialog, open, text }, name, data),
    free: () => !fly && !inside && !seated && !orbit && !planet && !$('hud').hidden,
    tell: say,
    mine: () => String(journey.person()?.life || journey.person()?.preset || '').toLowerCase(),
  })
  const browse = meetPeople
  // Two who talk look at each other: the view turns to the other's face once and comes a little closer, and is free again after that.
  let attending: any = null,
    held = 0,
    lens = 0
  function attend(dt: number) {
    const who = talk.with
    if (who !== attending) {
      if (who && !lens) lens = cam.fov
      attending = who
      held = 1.3
    }
    if (held <= 0 || !lens) return
    held -= dt
    const k = gentle ? 1 : 1 - Math.exp(-dt * 5)
    if (who?.figure) {
      const head = who.figure.head.getWorldPosition(new T.Vector3()),
        a = Math.atan2(p.x - head.x, p.z - head.z) - yaw
      yaw += Math.atan2(sin(a), cos(a)) * k
      pitch += (Math.atan2(head.y - p.y, hypot(p.x - head.x, p.z - head.z)) - 0.2 - pitch) * k
    }
    cam.fov += ((who ? min(lens, 46) : lens) - cam.fov) * k
    cam.updateProjectionMatrix()
    if (!who && held <= 0) lens = 0
  }
  const readers = () =>
    library({
      dialog,
      open,
      text,
      button,
      study: (row: any) => {
        dialog.close()
        const inWorld = screen === 'walk'
        beginWalk()
        journey.study(row, inWorld)
      },
    })
  function toMenu() {
    lifeDone = undefined
    dispatchEvent(new Event('life-menu'))
    journey.hide()
    if (screen === 'swim') swim?.leave()
    if (screen === 'life') prologue.leave()
    stage.close()
    chair.close()
    screen = 'entry'
    document.body.dataset.mode = screen
    sound.pause()
    nature = false
    mouse.give()
    rest.audio.swell(1, 2)
    trees = []
    life.plant(trees)
    rest.stop()
    $('hud').hidden = quiet.hidden = $('restore').hidden = true
    entry.hidden = false
    rain.value = 0
    cam.fov = 59
    cam.updateProjectionMatrix()
    setLight(mood.value)
    view(11, 14, 79, innerWidth > 840 ? 0.45 : 0.23, 0.04)
    markMenu()
    entry.scrollTop = 0
    say('')
  }
  $('restore').onclick = () => ($('hud').hidden = false)
  function choose(mode: string, preview?: unknown) {
    screen = ['resume', 'start', 'continue'].includes(mode) ? 'story' : mode
    document.body.dataset.mode = screen
    entry.hidden = true
    $('hud').hidden = screen !== 'fly'
    keys.clear()
    fromStory = false
    if (mode === 'fly') {
      overlook()
      // How to move, said once on taking off, then out of the way. The menu keeps it.
      const help = $('help')
      help.textContent = printed(t('Move with W A S D and drag to look. F lands, T takes you to someone, M opens the map, Esc the menu.'))
      help.classList.remove('told')
      void help.offsetWidth
      help.classList.add('told')
    }
    if (screen === 'story') {
      journey.warm()
      prologue.warm()
    }
    if (mode === 'start') story.lives()
    if (mode === 'resume') story.resume()
    if (mode === 'continue') (story.latest() ?? { go: toMenu }).go()
    if (mode === 'practice') story.practice()
    if (mode === 'swim') {
      swim ??= createSwim(T, toMenu, music)
      swim.enter()
    }
    if (mode === 'quiet') rest.start(nature, preview)
  }
  toMenu()
  // Chosen on the opening while the world was being made, or still to be chosen there.
  opening.onchoice = (name: string, on: boolean) => {
    if (name === 'sound') return silence(!on)
    if (name === 'gentle') gentle = on
    else (quality = on ? 0 : 1), (scale = 1)
    applyPreferences()
    resize()
  }
  for (const [name, on] of Object.entries(opening.state)) if (name !== 'sound') opening.onchoice(name, on)
  if (opening.declined()) silence(true)
  opening.onlevel = (to: number) => rest.audio.swell(to, 2.5)
  document.dispatchEvent(new Event('life-language'))
  const enter = (keys: boolean) => {
    $('entry').inert = false
    if (keys) $('routes').querySelector('button')!.focus({ preventScroll: true })
  }
  $('entry').inert = true
  opening.ready(enter)
  const pictures: number[] = []
  let drawing = 0,
    tried = 0,
    best = Infinity,
    settled = false
  // As a site, the world is kept for the next visit, also without a connection (public/sw.js).
  if (navigator.serviceWorker && (location.protocol === 'https:' || query.has('install')))
    navigator.serviceWorker
      .register('./sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then((kept) => kept.active?.postMessage(performance.getEntriesByType('resource').map((r) => r.name)))
      .catch(() => {})
  // Whoever rests on the menu for a moment finds the first day already made. Ana's is the likeliest.
  setTimeout(() => {
    if (screen !== 'entry') return
    prologue.expect(presets[0])
    prologue.warm()
    // An outdoor day and an indoor one between them use every kind of light and material.
    prologue.rehearse(presets[0])
    stage.warm()
  }, 1200)
  const timing = query.has('test') && query.has('gpu') ? timer(renderer) : null
  const trace: number[] = [],
    work: number[] = [],
    wall: number[] = []
  let slow = 0,
    late = 0,
    beat = 40,
    rhythm: number[] = [],
    fast = 0
  function frame(now: number) {
    const started = performance.now(),
      ms = now - last,
      dt = Math.min(0.065, ms / 1000)
    last = now
    if (opening.covers()) {
      // Does this device ever draw smoothly? After that the world waits, and the opening has it all. While the world is being
      // prepared even a fast one is slow for some seconds, so one good half second settles it, and only twelve without any count.
      if (settled) {
        requestAnimationFrame(frame)
        return
      }
      if (document.hidden) pictures.length = drawing = 0
      else if (ms < 2000) pictures.push(ms), (drawing += ms)
      if (drawing > 500 && pictures.length > 3) {
        best = Math.min(best, pictures.sort((a, b) => a - b)[pictures.length >> 1])
        tried += drawing
        pictures.length = drawing = 0
        settled = best < 56 || tried > 12000
        if (settled) opening.measured(best)
      }
    }
    if (renderer.getContext().isContextLost()) {
      requestAnimationFrame(frame)
      return
    }
    prologue.tick(renderer, screen, screen === 'chair' ? chair.asking() : stage.still())
    const measuring = timing?.begin(trace.length)
    time.value += dt
    if (screen === 'swim') {
      renderer.info.reset()
      swim!.render(renderer, cam, dt)
    } else if (screen === 'stage') {
      renderer.info.reset()
      stage.render(renderer, dt, !quality)
    } else if (screen === 'chair') {
      renderer.info.reset()
      chair.render(renderer, dt, !quality)
    } else if (screen === 'life') {
      renderer.info.reset()
      prologue.render(renderer, cam, dt, !quality)
    } else {
      $('restore').hidden = screen !== 'fly' || !$('hud').hidden
      if ((screen === 'fly' || screen === 'walk') && !dialog.open) move(dt)
      if (screen === 'walk' && !dialog.open) {
        offer()
        // Words to answer or write need the pointer; walking on takes it back.
        if ($('talk').firstChild || $('writing').firstChild) mouse.give()
        else if (!mouse.held() && document.hasFocus() && keys.size) mouse.take()
      }
      if (!dialog.open) circle.tick(dt, p)
      cam.rotation.set(pitch, yaw, 0, 'YXZ')
      if (screen === 'practice') circle.project(cam)
      const away = orbit || planet !== 0
      if (now % 180 < ms) sound.update(p, inside, away)
      navigate(p, yaw, screen === 'fly' && !away, bearing, inside)
      if (away) {
        talk.tick(p, yaw, false)
        attend(dt)
        if (screen === 'fly') offer()
        $('title').textContent = t(worlds[planet])
        $('direction').textContent = orbit
          ? t('ORBIT · DRAG TO TURN')
          : t(fly ? 'FLIGHT' : 'ON FOOT') + ' · ' + Math.round(p.y) + ' M'
        $('pin').textContent = ''
        renderer.info.reset()
        space.draw(renderer, cam, planet, orbit, yaw, pitch, range)
      } else {
        cup.visible = screen === 'story' || screen === 'walk'
        if (cup.userData.beside) cup.userData.beside.visible = screen === 'walk'
        // The valley's shadows are drawn once. When the cup is moved within reach, its shadow comes with it.
        if (cup.position.z !== cup.userData.shadowAt) (cup.userData.shadowAt = cup.position.z), (renderer.shadowMap.needsUpdate = true)
        const state = show(p, screen === 'fly' ? acts : unlit)
        inside = state.inside
        flow()
        if (screen === 'fly') offer()
        const district = nearby(p.x, p.z)
        life.update(p, time.value, dt)
        const roaming = screen === 'fly'
        // Whoever comes to the city through the story finds the same people at their day there.
        const peopled = roaming || (screen === 'walk' && journey.roams)
        // They go on with what they are doing: only in Explore do they stop for a talk.
        neighbors.update(p, time.value, dialog.open ? 0 : dt, roaming && !fly, peopled)
        if (!dialog.open) {
          talk.tick(p, yaw, roaming && !fly && !inside && !seated)
          attend(dt)
        }
        wildlife(p, inside, district)
        birds(screen === 'entry', time.value, gentle, mood.value === 2)
        jets(district, time.value, p)

        shower.visible = !!rain.value && !inside && p.y >= 0
        shower.position.set(p.x, p.y - ((time.value * 14) % 12), p.z)
        const title =
          p.y < 0 && hypot(p.x - 95, p.z - 213) < 40
            ? t('Turtle lagoon')
            : inside
              ? t(inside.job[0]) + (inside.hall ? t(' hall') : '')
              : t(district.name)
        if ($('title').textContent !== title) $('title').textContent = title
        const readout = inside
          ? (inside.hall ? inside.hub.seats + t(' SEATS · ') : '') +
            t('TABLE ') +
            Math.ceil(hypot(...[local(inside, p.x, p.z)[0], local(inside, p.x, p.z)[1] - inside.tz])) +
            ' M'
          : t(fly ? 'FLIGHT' : 'ON FOOT') + ' · ' + Math.round(p.y) + ' M'
        if ($('direction').textContent !== readout) $('direction').textContent = readout
        renderer.info.reset()
        fx.render(!!inside, onDeck(p.x, p.z), state.revision)
        if (bearing) {
          const a = Math.atan2(wrap(p.x - bearing.x), wrap(p.z - bearing.z)) - yaw
          const angle = Math.atan2(sin(a), cos(a)),
            d = Math.round(hypot(wrap(p.x - bearing.x), wrap(p.z - bearing.z)))
          $('pin').textContent =
            (angle > 0.135 ? '◀ ' : angle < -0.135 ? '▶ ' : '◇ ') + t(bearing.name) + ' · ' + d + ' m'
          if (d < 35) bearing = null
        } else if ($('pin').textContent) $('pin').textContent = ''
      }
    }
    if (measuring) timing?.end()
    if (query.has('test')) {
      trace.push(ms)
      work.push(performance.now() - started)
      wall.push(performance.now())
    }
    // The display's own rhythm: the quickest tenth of any sixty frames so far.
    if (rhythm.push(ms) === 60) (beat = Math.min(beat, rhythm.sort((a, b) => a - b)[6])), (rhythm = [])
    if (!query.has('fixed') && screen === 'life') {
      // Rooms ask more of the graphics card than the valley. When a fair share of frames comes late, the picture gets a
      // little coarser at once; it sharpens again only after half a minute without a late frame. A single long pause is
      // a place being prepared, not a slow card. Late is meant for this display: at 50 or 30 pictures a second, none is.
      late = late * 0.98 + (ms > max(20, beat * 1.3) && ms < 70 ? 0.02 : 0)
      fast = ms < max(18, beat * 1.15) ? fast + ms : 0
      if ((late > 0.2 && scale > 0.7) || (fast > 30000 && scale < 1)) {
        scale = clamp(scale + (late > 0.2 ? -0.1 : 0.06), 0.7, 1)
        resize()
        late = fast = 0
      }
    } else if (!query.has('fixed')) {
      slow = ms > 35 ? slow + 1 : 0
      fast = ms < max(18, beat * 1.15) ? fast + ms : 0
      if ((slow >= 16 && scale > 0.64) || (fast > 4700 && scale < 1)) {
        scale = clamp(scale + (slow ? -0.12 : 0.06), 0.64, 1)
        resize()
        slow = fast = 0
      }
    }
    requestAnimationFrame(frame)
  }
  notes(() => ({ screen, at: [p.x, p.y, p.z].map((v) => +v.toFixed(2)), yaw: +yaw.toFixed(2), pitch: +pitch.toFixed(2), life: screen === 'life' ? prologue.where() : null }), (on: boolean) => {
    if (on) mouse.give()
    if (screen === 'life') prologue.hold(on)
  })
  if (query.has('test'))
    Object.assign(window, {
      tour: {
        view,
        time,
        height,
        roads,
        scene,
        clear,
        location: () => [planet, orbit, range],
        visit,
        rooms,
        trace,
        work,
        wall,
        gpu: timing?.gpu,
        p,
        cam,
        acts,
        renderer,
        travel: (code: string, n: number) => {
          keys.add(code)
          for (let i = 0; i < n; i++) move(1 / 30)
          keys.delete(code)
        },
        read: () => [inside?.id, fly, seated, label, scale],
        life: prologue,
        stage,
        chair,
        music: rest.audio,
        journey,
        into: goInto,
        doors: places,
        stop: (step: string, person: any) => path({ step, person, plan: {}, save: () => '' }),
        remember: (person: any, memory: number, done: any) => ((screen = document.body.dataset.mode = 'chair'), (walk.hidden = true), chair.open({ person, memory, done })),
        presets,
        live,
        neighbors,
        talk,
        beside,
      },
    })
  requestAnimationFrame(frame)
}
start().catch((e) => {
  console.error(e)
  opening.failed('The world could not open this time. Trying again often helps, and so does closing other tabs.')
})
