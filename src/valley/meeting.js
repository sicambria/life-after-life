// A conversation with someone who lives in the valley. It begins because two people are near each other, goes on
// by what the entrant answers, and ends when either says goodbye or walks on. The words are imagined from what each person
// published or did; the sources stand beside every conversation.
import './meeting.css'
import { t, locale } from '../shared/locale.js'
import { loudness } from '../shared/scape.js'
import { alsoHush, hush } from '../learn/conversation.js'
import { life } from '../shared/store.js'
import { named } from './named.js'
import { TOPICS } from './topics.js'
import { BEDS, BIRD } from '../life/traces.js'

const WATERED = 'You water, and they hold the leaves aside. Buds that were shut this morning open, one after another.', AGAIN = 'It will be in flower the next time you come by.'

const kept = (key, empty) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? empty
  } catch {
    return empty
  }
}
const keep = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {}
}
export const practices = () => kept('life.practices.v1', [])
const MOOD = { greet: 0.62, again: 0.68, bye: 0.62, after: 0.58, practice: 0.48, here: 0.5, why: 0.34 }

/** The parts of a life that everyone tells. Nobody tells the same one twice in a visit. */
const TOLD = /^(who|belief|choice|why|cost|here)$/

/** Words told with a quiet, kind face and no more than the trace of a smile. In a greeting they are usually a joke, and stay one. The English line is asked, for it is the one in every conversation. */
const GRAVE = /\b(kill\w*|murder\w*|massacre\w*|died|dead|death|dying|hang(ed|ing)|shot|bomb\w*|genocide|slav\w*|lynch\w*|camps?|gas|tortur\w*|starv\w*|famine|widow\w*|grave|graves|corpse\w*|bodies|wounded|orphan\w*|suicide|war|wars|prison\w*|jail\w*|arrest\w*|beat(en)?|whip\w*|cancer|buried|funeral|assassin\w*|apartheid|ashamed|regret\w*)\b/i
export function meeting({ residents, root, sources, free, tell, mine = () => '' }) {
  const audio = new Audio(), words = new Map()
  let spokenOf = new Set(), awaited = null, who = null, node = '', started = 0, spoken = 0, passed = null, timer = 0, ended = 0
  alsoHush.add(() => audio.pause())
  // What is said is announced from one place that is always there: a new one would come too late for the first line.
  const heard = document.createElement('p')
  heard.className = 'announce'
  heard.setAttribute('aria-live', 'polite')
  document.body.append(heard)
  /** The conversation in this language; whatever is not translated yet is told in English. */
  async function told(id) {
    if (!words.has(id)) words.set(id, life(id).catch((e) => (setTimeout(() => words.delete(id), 4000), Promise.reject(e))))
    return words.get(id)
  }
  /** What this person can still tell that was not told in this visit, in the order of topics.js. */
  const untold = (data, but) => Object.keys(TOPICS).filter((k) => data.en.more?.[k] && k !== but && !spokenOf.has(k))
  const line = (data, key) => {
    // Someone who is addressed informally in this language brings their own form of the question.
    const asks = (k) => data[locale]?.asks?.[k] ?? t(TOPICS[k]), ask = (k) => [asks(k), k], next = untold(data, key), more = data.en.more?.[key]
    // From one topic a talk goes on to others; when all is told, to something for the visitor to take along.
    if (more) return { text: data[locale]?.more?.[key] ?? more, voice: more, replies: [...next.slice(0, 2).map(ask), ...(next.length < 2 || spokenOf.size % 3 === 2 ? [[t('Is there something I could practise?'), 'practice']] : [])] }
    const own = locale === 'en' ? null : data[locale]?.lines?.[key], en = data.en.lines[key], replies = en[1].map(([label, to], i) => [own?.[1]?.[i] ?? label, to])
    if (!TOLD.test(key) && key !== 'after') return { text: own?.[0] ?? en[0], voice: en[0], replies }
    const fresh = replies.filter(([, to]) => !TOLD.test(to) || !spokenOf.has(to)), room = Math.max(3 - fresh.length, 0)
    return { text: own?.[0] ?? en[0], voice: en[0], replies: fresh.length || next.length ? [...fresh, ...next.slice(0, fresh.length === replies.length ? Math.min(1, room) : room).map(ask)] : replies }
  }
  const pace = () => {
    if (audio.src && !audio.paused && audio.duration) return audio.currentTime / audio.duration
    const p = (performance.now() - started) / spoken
    return audio.src && !audio.ended && audio.readyState < 2 && p < 0.2 ? 0 : p < 1 ? p : null
  }
  function say(data, key) {
    const { text, voice } = line(data, key)
    hush()
    clearTimeout(timer)
    const file = data.heard?.[key] && `data/narration/people/${data.heard[key]}.mp3`
    audio.removeAttribute('src')
    if (file && loudness('voice') > 0) {
      audio.src = file
      audio.volume = loudness('voice')
      audio.play().catch(() => audio.src.endsWith(file) && audio.error && audio.removeAttribute('src')) // the words stay
    }
    started = performance.now()
    spoken = Math.max(1700, voice.length * 66)
    const grave = key === 'cost' || (/^(who|belief|choice|why|family|taught|friend|against|hard|last)$/.test(key) && GRAVE.test(voice))
    who.figure?.smile(grave ? 0.3 : MOOD[key] ?? 0.4).worry(grave ? 0.15 : 0).sober(grave ? 1 : 0)
    who.figure?.speak(voice, pace)
    return text
  }
  function show(data, key, answer) {
    node = key
    if (key in TOPICS || TOLD.test(key)) spokenOf.add(key)
    const { replies } = line(data, key), text = say(data, key)
    if (replies.length && residents.bed(who)) replies.push([t('Water the bed together'), 'water'])
    root.querySelector('.said').textContent = answer ?? ''
    const p = root.querySelector('.line')
    p.textContent = heard.textContent = text
    p.style.animation = 'none'
    void p.offsetWidth
    p.style.animation = ''
    const list = root.querySelector('.replies')
    list.replaceChildren(
      ...replies.map(([label, to], i) => {
        const b = document.createElement('button')
        b.type = 'button'
        b.dataset.to = to
        b.innerHTML = '<kbd></kbd><span></span>'
        b.firstChild.textContent = i + 1
        b.lastChild.textContent = label
        // With the keyboard the next answers take over the focus; after a click the walking keys do.
        b.onclick = (e) => (b.blur(), reply(i), e.detail || root.querySelector('.replies button, .leave')?.focus())
        return b
      }),
    )
    root.querySelector('footer small').textContent = t(key === 'after' ? 'Kept in your practices' : 'Imagined conversation, drawn from their life and published words')
    if (key === 'after') {
      const mine = practices()
      if (!mine.some((m) => m === who.id)) keep('life.practices.v1', [...mine, who.id])
    }
    if (!replies.length) {
      const leave = () => (audio.src && !audio.paused && !audio.ended ? (timer = setTimeout(leave, 400)) : close())
      timer = setTimeout(leave, Math.max(4200, spoken + 1600))
    }
  }
  let data = null
  function reply(i) {
    const b = root.querySelectorAll('.replies button')[i]
    if (!b || !who || !data) return false
    const to = b.dataset.to, answer = b.lastChild.textContent
    who.figure?.nod()
    if (to === 'water') {
      // Nothing is said for a while. What there was to answer stays where it was.
      const own = BEDS[mine()]
      residents.water(who, own && BIRD[mine()][0]), hush(), audio.pause(), clearTimeout(timer), (spoken = 0)
      who.figure?.smile(0.6)
      root.querySelector('.said').textContent = ''
      root.querySelector('.line').textContent = heard.textContent = t(own ? WATERED + ' ' + own + ' ' + AGAIN : WATERED + ' ' + AGAIN)
      b.remove()
      root.querySelectorAll('.replies kbd').forEach((k, n) => (k.textContent = n + 1))
      return true
    }
    show(data, to, answer)
    return true
  }
  async function begin(r) {
    if (who === r) return
    if (who) close()
    who = r
    spokenOf = new Set()
    awaited = null
    residents.talk(r)
    data = null
    let found
    try {
      found = await told(r.id)
    } catch {
      if (who === r) close(), (passed = null), (ended = performance.now() + 5000), tell?.(t('This conversation could not be opened. It will try again in a moment.'))
      return
    }
    if (who !== r) return
    data = found
    const { name, known } = named(r.id), met = kept('life.met.v1', {})
    root.innerHTML = `<header><strong></strong><small></small></header><p class="said"></p><p class="line"></p><div class="replies"></div>
      <footer><small></small><button type="button" class="from"></button><button type="button" class="leave"></button></footer>`
    const leave = root.querySelector('.leave')
    leave.textContent = t('Goodbye')
    leave.onclick = (e) => (leave.blur(), node === 'bye' ? close() : (show(data, 'bye', t('Goodbye')), e.detail || leave.focus()))
    root.setAttribute('aria-label', name)
    root.querySelector('strong').textContent = name
    root.querySelector('header small').textContent = [data.when?.[locale] ?? data.years, known].filter(Boolean).join(' · ')
    root.querySelector('footer small').textContent = t('Imagined conversation, drawn from their life and published words')
    const from = root.querySelector('.from')
    from.textContent = t('Sources')
    from.onclick = () => (from.blur(), sources(name, data))
    root.hidden = false
    document.body.classList.add('meeting')
    show(data, met[r.id] ? 'again' : 'greet')
    keep('life.met.v1', { ...met, [r.id]: 1 })
  }
  function close() {
    clearTimeout(timer)
    audio.pause()
    passed = who
    ended = performance.now()
    who?.figure?.gesture('rest').smile(0.4).worry(0).sober(0)
    residents.talk(null)
    who = data = null
    node = ''
    heard.textContent = ''
    root.hidden = true
    root.replaceChildren()
    document.body.classList.remove('meeting')
  }
  return {
    begin,
    close,
    reply,
    /** Whom the entrant came to see: they come first, even if someone else stands nearer. */
    expect(r) { awaited = r; passed = null },
    get with() { return who },
    get node() { return node },
    /** Once a frame. Being near someone, on foot and turned to them, is how a conversation begins. */
    tick(p, yaw, on) {
      if (!on) return who && close()
      if (who) {
        const far = Math.hypot(p.x - who.x, p.z - who.z)
        // Someone who walks on hears a goodbye behind them, and is not held.
        if (far > 5.2 && data && node !== 'bye') show(data, 'bye')
        if (far > 14) close()
        return
      }
      if (passed && Math.hypot(p.x - passed.x, p.z - passed.z) > 6) passed = null
      if (awaited && Math.hypot(p.x - awaited.x, p.z - awaited.z) > 8) awaited = null
      const near = awaited ? { who: awaited, far: awaited.figure ? Math.hypot(p.x - awaited.x, p.z - awaited.z) : 9 } : residents.nearest(p, 7)
      if (!near) return
      told(near.who.id).catch(() => {})
      const a = Math.atan2(p.x - near.who.x, p.z - near.who.z) - yaw, ahead = Math.cos(a) > 0.55
      if (near.far < 2.9 && ahead && near.who !== passed && free() && near.who.shown > 0.6 && performance.now() - ended > 900) begin(near.who)
    },
  }
}
