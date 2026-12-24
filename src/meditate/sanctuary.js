import { player } from '../shared/player.js'
import { t } from '../shared/locale.js'
import pieces from '../music.json'
import { loadViews } from '../shared/studio.js'

const scenes = [
  ['Turtle lagoon', [95, -6, 225, 0, 0]],
  ['Fountain', [-17, 6.32, 54.7, 0.61, -0.11, false]],
  ['Cascade', [-154, 27, -35, 0.37, 0.36]],
  ['Tea room', [-45, 5.68, -27, 0, 0, false]],
  ['High terrace', [11, 14, 79, 0.198, 0.04]],
  ['Welcome hall', [0, 5.68, -23, 0, 0.17, false]],
  ['Lake at rest', [86, 5, 123, 0.64, 0.068]],
  ['Library', [-40.9, 5.68, -29, 0.82, -0.14, false]],
  ['Avenue', [-4.4, 5.68, 42, 0.05, 0.08, false]],
].map(([name, pose]) => ({ name, pose }))

function field(parent, name, options, update) {
  const label = document.createElement('label')
  label.append(t(name))
  const s = document.createElement('select')
  for (const [key, value] of options) s.add(new Option(t(value), String(key)))
  label.append(s)
  parent.append(label)
  s.onchange = () => update(s.value)
  return s
}

export function sanctuary({ root, dialog, open, button, sound, onExit, restoreScene, cycleLight, swim }) {
  const audio = player()
  const toggle = (parent, label = 'Play / pause') => {
    const b = button(parent, label, audio.toggle)
    b.dataset.musicToggle = ''
    return b
  }
  const song = (parent) => {
    const el = document.createElement('span')
    el.dataset.song = ''
    el.setAttribute('role', 'status')
    parent.append(el)
    audio.announce()
  }
  let minutes = 0,
    timer,
    deadline = 0,
    selection = 1,
    ambient = false
  const bar = document.createElement('div')
  const name = document.createElement('span')
  name.dataset.current = ''
  const remaining = document.createElement('span')
  remaining.dataset.time = ''
  const reveal = button(root, 'Show controls', () => hide(false))
  reveal.classList.add('unhide')
  root.append(bar)
  bar.append(name, remaining)
  function hide(value) {
    root.classList.toggle('resting', value)
    if (value) reveal.focus({ preventScroll: true })
  }
  root.onclick = (e) => {
    if (e.target === root) hide(false)
  }
  function stop() {
    clearInterval(timer)
    deadline = 0
    minutes = 0
    remaining.textContent = ''
    hide(false)
    root.hidden = true
  }
  function setAmbience(value) {
    if (value !== ambient) ambient = sound.toggle()
    ambience.textContent = t(ambient ? 'Nature sounds on' : 'Nature sounds off')
  }
  function resetAmbience() {
    ambient = false
    ambience.textContent = t('Nature sounds off')
  }
  function setTimer() {
    clearInterval(timer)
    deadline = minutes ? Date.now() + 60000 * minutes : 0
    remaining.textContent = ''
    if (!deadline) return
    function tick() {
      const seconds = Math.ceil((deadline - Date.now()) / 1000)
      if (seconds <= 0) {
        clearInterval(timer)
        audio.pause(false)
        setAmbience(false)
        remaining.textContent = t('Time to rest')
        minutes = 0
        hide(false)
      } else remaining.textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
    }
    tick()
    timer = setInterval(tick, 1000)
  }
  button(bar, 'Scenery', picker)
  function cycle() {
    const views = [...scenes, ...loadViews()]
    selection = (selection + 1) % views.length
    select(views[selection])
  }
  button(bar, 'Next view', cycle)
  button(bar, 'Music', music)
  toggle(bar)
  song(bar)
  button(bar, 'Next track', audio.next)
  const ambience = button(bar, 'Nature sounds off', () => setAmbience(!ambient))
  button(bar, 'Light', cycleLight)
  button(bar, 'Hide', () => hide(true))
  button(bar, 'Menu', onExit)
  function select(s) {
    restoreScene(s)
    name.textContent = scenes.includes(s) ? t(s.name) : s.name
  }
  function picker() {
    open('A quiet place')
    dialog.dataset.room = 'scenery'
    const grid = document.createElement('div')
    grid.className = 'scenescape'
    dialog.append(grid)
    const views = [...scenes, ...loadViews()]
    if (!views[selection]) selection = 0
    const buttons = views.map((s, i) =>
      button(grid, s.name, () => {
        selection = i
        select(s)
        mark()
      }),
    )
    function mark() {
      buttons.forEach((b, i) => {
        b.setAttribute('aria-label', i < scenes.length ? t(views[i].name) : views[i].name)
        b.setAttribute('aria-pressed', String(i === selection))
        if (i < scenes.length) b.style.backgroundPosition = (i % 3) * 50 + '% ' + Math.floor(i / 3) * 50 + '%'
        else {
          b.className = 'savedScene'
          b.textContent = views[i].name
        }
      })
    }
    mark()
    const duration = field(
      dialog,
      'Rest here',
      [
        [0, 'No time limit'],
        [2, '2 minutes'],
        [5, '5 minutes'],
        [10, '10 minutes'],
        [20, '20 minutes'],
        [30, '30 minutes'],
      ],
      (v) => {
        minutes = Number(v)
        setTimer()
      },
    )
    duration.value = String(minutes)
    const note = document.createElement('p')
    note.textContent = t(
      'Stay in silence or choose a recording. A timer pauses sound and leaves the view open.',
    )
    dialog.append(note)
    button(
      dialog,
      'Begin',
      () => {
        dialog.close()
        setTimer()
        hide(true)
      },
      true,
    )
    const transport = document.createElement('div')
    transport.className = 'transport'
    dialog.append(transport)
    toggle(transport)
    song(transport)
    button(transport, 'Next track', audio.next)
    button(dialog, 'Choose music', () => music(true))
    button(dialog, 'Swim with Dolphins', () => {
      dialog.close()
      stop()
      swim()
    })
    button(dialog, 'Silence', () => {
      audio.pause()
      setAmbience(false)
    })
  }
  function start(isAmbient, preview) {
    ambient = isAmbient
    setAmbience(ambient)
    root.hidden = false
    if (preview) {
      select(preview)
      return
    }
    const views = [...scenes, ...loadViews()]
    if (!views[selection]) selection = 0
    select(views[selection])
    picker()
  }
  function music(fromPicker = false) {
    open('Music quay')
    dialog.dataset.room = 'music'
    const section = document.createElement('article')
    section.className = 'concert'
    dialog.append(section)
    const moods = ['All', 'Stillness', 'Reflection', 'Ascent', 'Joy']
    const mood = field(
      section,
      'Collection',
      moods.map((m) => [m, m]),
      update,
    )
    mood.value = audio.pool.length === pieces.length ? 'All' : audio.pool[0].mood
    const list = field(section, 'Recording', [], () => audio.play(audio.pool[list.selectedIndex]))
    list.id = 'recording'
    function update() {
      audio.pool = pieces.filter((t) => mood.value === 'All' || mood.value === t.mood)
      list.replaceChildren(
        ...audio.pool.map(
          (t) =>
            new Option(
              t.title + ' · ' + Math.floor(t.seconds / 60) + ':' + String(t.seconds % 60).padStart(2, '0'),
              String(t.id),
            ),
        ),
      )
      if (audio.pool.includes(audio.track)) list.value = String(audio.track.id)
    }
    update()
    button(section, 'Play selected recording', () => audio.play(audio.pool[list.selectedIndex]), true)

    const repeat = button(section, audio.repeat ? 'Repeat on' : 'Repeat off', () => {
      audio.repeat = !audio.repeat
      repeat.textContent = t(audio.repeat ? 'Repeat on' : 'Repeat off')
    })
    const transport = document.createElement('div')
    transport.className = 'transport'
    section.prepend(transport)
    toggle(transport)
    song(transport)
    button(transport, 'Next track', audio.next)
    const label = document.createElement('label')
    const volume = document.createElement('input')
    volume.type = 'range'
    volume.min = 0
    volume.max = 100
    volume.value = String(audio.volume * 100)
    volume.oninput = () => (audio.volume = Number(volume.value) / 100)
    label.append(t('Music volume'), volume)
    section.append(label)
    if (fromPicker) {
      button(
        dialog,
        'Begin meditation',
        () => {
          dialog.close()
          setTimer()
          hide(true)
        },
        true,
      )
      button(dialog, 'Back to scenery', picker)
    }
  }
  return { start, stop, music, resetAmbience, audio }
}
