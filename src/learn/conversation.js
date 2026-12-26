import { portrait } from '../menu/portraits.js'
import { studies, inquiry } from '../valley/inquiries.js'
import { clip } from '../shared/voice.js'
import { lines, choicesFor, replies } from './dialogue.js'
import { locale, t } from '../shared/locale.js'
import { loudness } from '../shared/scape.js'

const audio = new Audio()
let turn = 0
try {
  // The voice has one place now: its volume, in Settings. Whoever had silenced it keeps the silence.
  if (localStorage.getItem('life.voice') === 'off') localStorage.setItem('life.volume.voice', '0'), localStorage.removeItem('life.voice')
} catch {}
/** Anything else that can be speaking for the guides stops with the rest. */
export const alsoHush = new Set()
export function hush() {
  turn++
  audio.pause()
  for (const stop of alsoHush) stop()
}
// Shipped voice is the recorded clips only, never a browser or system voice.
// If a clip is missing or playback fails, the caption stands alone.
/** The line being spoken now, for lips: { actor, text, at() → 0..1 or null }. */
export const speech = { actor: '', text: '', at: () => null }
function say(id) {
  hush()
  const language = studies[id] ? 'en' : locale
  const text = studies[id]?.[1] ?? lines[id][{ en: 1, es: 2, hu: 3, pt: 4, zh: 5, ja: 6, fr: 7 }[language]]
  if (!clip(text)) return
  speech.actor = studies[id] ? 'Lia' : lines[id][0]
  speech.text = text
  speech.at = () => (audio.paused || audio.ended || !audio.duration ? null : audio.currentTime / audio.duration)
  audio.src = clip(text)
  audio.volume = loudness('voice')
  audio.play().catch(() => {}) // The caption and the prompts remain available.
}

/** `greeting` replaces the first line: { text, say() } spoken by the caller's own clip. */
export function conversation(parent, first, greeting) {
  const study = studies[first] ? first.slice(5) : null
  const actor = study ? 'Lia' : lines[first][0]
  const el = document.createElement('section')
  el.className = 'dialogue'
  if (study) el.dataset.study = study
  el.dataset.actor = actor
  el.setAttribute('aria-label', actor)
  parent.append(el)
  el.innerHTML = `<div class="likeness"></div><div class="speaker"><strong></strong></div>
  <blockquote aria-live="polite"></blockquote><div class="prompts"></div>`
  el.querySelector('strong').textContent = actor + (study ? ' · ' + t('Practice · English voice') : '')
  const quote = el.querySelector('blockquote'),
    prompts = el.querySelector('.prompts')
  const print = study && portrait(study)
  if (print) el.prepend(print)
  let topic
  function show(id) {
    topic = id
    const own = greeting && id === first
    quote.textContent = own ? greeting.text : studies[id] ? t(studies[id][1]) : lines[id][{ en: 1, es: 2, hu: 3, pt: 4, zh: 5, ja: 6, fr: 7 }[locale]]
    prompts.replaceChildren()
    for (const [label, next] of study
      ? inquiry(study, id)
      : choicesFor(id).map((next) => [t(replies[next]), next])) {
      const b = document.createElement('button')
      b.textContent = study ? t(label) : label
      b.onclick = () => {
        show(next)
        b.blur()
      }
      prompts.append(b)
    }
    speakTopic()
  }
  function speakTopic() {
    if (!greeting || topic !== first) return say(topic)
    hush()
    greeting.say()
  }
  show(first)
}
