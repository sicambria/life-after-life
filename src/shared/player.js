import pieces from '../music.json'
import { t } from './locale.js'

// Both decks live outside dialogs so moving between screens cannot unload a recording.
// What is heard is the entrant's own volume times `level`, which the story moves: low under a day, rising through the
// crossing, whole on arrival. The saved volume is never touched by the story.
export function player() {
  // The opening may be playing already. Its recording goes on without a break.
  const begun = window.opening?.music
  const decks = [begun ?? new Audio(), new Audio()]
  for (const deck of decks) {
    deck.hidden = true
    deck.preload = 'auto'
    document.body.append(deck)
  }
  let current = decks[0],
    track = pieces[0],
    pool = pieces
  let enabled = true,
    repeat = false,
    mix = null,
    volume = 0.5,
    blocked = false,
    level = 1,
    aim = 1,
    pace = 1, // level per second
    muted = false,
    then = performance.now()
  try {
    enabled = localStorage.getItem('life.menuMusic') !== 'off'
    const saved = localStorage.getItem('life.volume')
    if (saved && +saved >= 0 && +saved <= 1) volume = +saved
  } catch {}
  const url = (piece) => './data/music/' + piece.id + '.mp3'
  if (!begun?.src) current.src = url(track)
  if (begun) level = aim = window.opening.level()
  const loud = () => (muted ? 0 : volume * level)
  function announce() {
    document.querySelectorAll('[data-song]').forEach((el) => {
      el.textContent = blocked ? t('Tap to resume music') : track.title
      el.title = track.title + ' · ' + track.artist
    })
    document.querySelectorAll('[data-music-toggle]').forEach((el) => {
      el.setAttribute('aria-pressed', String(enabled))
      el.dataset.playing = String(enabled && !blocked)
    })
    const select = document.querySelector('#recording')
    if (select && pool.includes(track)) select.value = String(track.id)
  }
  function cancelMix() {
    if (mix) mix.deck.pause()
    mix = null
    current.volume = loud()
  }
  function persist() {
    try {
      localStorage.setItem('life.menuMusic', enabled ? 'on' : 'off')
    } catch {}
  }
  function pause(remember = true) {
    enabled = false
    blocked = false
    cancelMix()
    current.pause()
    if (remember) persist()
    announce()
  }
  function play(piece = track) {
    cancelMix()
    if (piece !== track || current.ended) {
      track = piece
      current.src = url(piece)
    }
    enabled = true
    blocked = false
    persist()
    announce()
    const active = current
    active.play().catch((error) => {
      if (active !== current || !enabled || error.name === 'AbortError') return
      blocked = true
      announce()
      if (error.name !== 'NotAllowedError')
        document
          .querySelectorAll('[data-song]')
          .forEach((el) => (el.textContent = t('Check the music folder')))
    })
  }
  function random() {
    const options = pool.filter((p) => p !== track)
    return options[Math.floor(Math.random() * options.length)] ?? track
  }
  function next() {
    play(random())
  }
  function finish() {
    current.pause()
    current = mix.deck
    track = mix.piece
    mix = null
    current.volume = loud()
    announce()
  }
  /** Let one recording give way to another. Without `seconds`, over what is left of the one that is ending. */
  function blend(piece, seconds = 0) {
    const deck = decks.find((d) => d !== current)
    const pending = (mix = { deck, piece, seconds, spent: 0, ready: false })
    deck.volume = 0
    deck.src = url(piece)
    deck
      .play()
      .then(() => (pending.ready = true))
      .catch(() => {
        if (mix === pending) cancelMix()
      })
  }
  /** Change to this recording without a break. Nothing happens if it is playing already, or if music is off. */
  function turnTo(piece, seconds = 4) {
    if (!enabled || !piece || (mix?.piece ?? track) === piece) return
    if (current.paused || blocked) return play(piece)
    cancelMix()
    blend(piece, seconds)
  }
  function tick() {
    const now = performance.now(),
      dt = Math.min(0.5, (now - then) / 1000)
    then = now
    if (level !== aim) level = aim > level ? Math.min(aim, level + pace * dt) : Math.max(aim, level - pace * dt)
    if (!mix) current.volume = loud()
    if (!enabled || current.paused || !Number.isFinite(current.duration)) return
    const remaining = current.duration - current.currentTime
    if (!mix) {
      if (repeat || remaining > 5) return
      blend(random())
    }
    if (!mix.ready) return
    mix.spent += dt
    const done = mix.seconds ? Math.min(1, mix.spent / mix.seconds) : Math.max(0, 1 - remaining / 5)
    current.volume = loud() * Math.cos((done * Math.PI) / 2)
    mix.deck.volume = loud() * Math.sin((done * Math.PI) / 2)
    if (mix.seconds ? done === 1 : remaining < 0.1) finish()
  }
  for (const deck of decks)
    deck.onended = () => {
      if (enabled && deck === current) {
        if (mix?.ready) finish()
        else next()
      }
    }
  setInterval(tick, 80)
  const retry = (e) => {
    if (enabled && current.paused && !current.ended && !e.target.closest?.('[data-music-toggle]')) play()
  }
  // Browsers let sound begin only after a first touch or key. That first one starts the music, on whatever screen it is.
  addEventListener('pointerdown', retry, true)
  addEventListener('keydown', retry, true)
  document.addEventListener('life-language', announce)
  if (enabled) play()
  return {
    play,
    pause,
    next,
    announce,
    turnTo,
    /** Move toward a share of the entrant's own volume, over some seconds. */
    swell(to, seconds = 3) {
      if (Math.abs(to - aim) < 1e-4) return
      aim = to
      pace = Math.abs(aim - level) / Math.max(0.1, seconds)
    },
    mute(on) {
      muted = on
      if (!mix) current.volume = loud()
    },
    toggle: () => (enabled && !blocked ? pause() : play()),
    get enabled() {
      return enabled
    },
    get level() {
      return level
    },
    get volume() {
      return volume
    },
    set volume(v) {
      volume = v
      if (!mix) current.volume = loud()
      try {
        localStorage.setItem('life.volume', String(v))
      } catch {}
    },
    get repeat() {
      return repeat
    },
    set repeat(v) {
      cancelMix()
      current.loop = repeat = v
    },
    get pool() {
      return pool
    },
    set pool(v) {
      if (mix && !v.includes(mix.piece)) cancelMix()
      pool = v
    },
    get track() {
      return track
    },
  }
}
