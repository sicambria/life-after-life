// What one can read along the way, and never has to: the diary of the life one is in, and after the crossing the Book of
// Wisdom. One panel with a tab for each. It opens with J, from its own button, or from the menu, and the world waits.
import { diaries, opened, LINKS } from '../life/diaries.js'
import { wisdom, foreword, candour } from '../life/wisdom.js'
import { t } from '../shared/locale.js'
import { preset, renamed } from '../life/presets.js'

/** Which chapters of the Book are open to somebody: 1 for having come there, 2 for having stayed. */
export function depth(been, id) {
  if (id === 'crossing') return been.has('landing+') ? 2 : 1
  if (id === 'city') return been.has('early+') ? 2 : been.has('early') || been.has('city') ? 1 : 0
  return been.has(id + '+') ? 2 : been.has(id) ? 1 : 0
}
/** `who()`: { id, name, at, turn, been, after } of whoever is being played, or null. */
export function pages({ dialog, open, button, who, buttons }) {
  const read = {} // how much each life has been shown, to say when something is new
  let link = null, tab
  const count = (w) => ({ diary: w.id && diaries[w.id] ? opened(w.id, w.at, w.turn).length : 0, book: w.after ? wisdom.reduce((n, [id]) => n + depth(w.been, id), 0) : 0 })
  const has = (w) => w && (w.after || !!diaries[w.id])
  const el = (where, name, words, cls) => {
    const e = document.createElement(name)
    e.textContent = words
    if (cls) e.className = cls
    where.append(e)
    return e
  }
  function diary(body, w) {
    const mine = opened(w.id, w.at, w.turn), life = preset(w.id)
    // Whoever brought their own name is called by it here too.
    const say = (words) => (w.name === life.name ? t(words) : renamed(life, t(words), w.name))
    el(body, 'h3', t('Who is who'))
    const list = el(body, 'dl', '')
    for (const [name, words] of diaries[w.id].who) el(list, 'dt', t(name)), el(list, 'dd', say(words))
    for (const [i, [, when, words, kind]] of mine.entries()) {
      const page = el(body, 'section', '', kind)
      page.dataset.page = i
      el(page, 'h3', t(when))
      el(page, 'p', say(words))
    }
    if (!w.after && mine.length < diaries[w.id].pages.length + 1) el(body, 'p', t('More pages open as this life goes on.'), 'later')
  }
  function book(body, w) {
    el(body, 'p', t(foreword) + ' †', 'later')
    let closed = 0
    for (const [id, title, come, stayed, from] of wisdom) {
      const deep = depth(w.been, id)
      if (!deep) { closed++; continue }
      const page = el(body, 'details', '')
      page.dataset.page = id
      el(page, 'summary', t(title))
      el(page, 'p', t(come))
      if (deep > 1) el(page, 'p', t(stayed))
      else el(page, 'p', t('There is a second page. It opens when you have been there for a while.'), 'later')
      el(page, 'h4', t(candour))
      el(page, 'p', t(from), 'from')
    }
    // What was reached last lies open.
    const last = [...w.been].filter((x) => !x.endsWith('+')).at(-1)
    ;(body.querySelector(`[data-page="${last}"]`) ?? body.querySelector('details'))?.setAttribute('open', '')
    if (closed) el(body, 'p', t('Chapters still to come:') + ' ' + closed, 'later')
  }
  function show(which) {
    const w = who()
    if (!has(w)) return
    const both = w.after && diaries[w.id]
    const at = link && link.life === w.id ? link.page : null
    tab = at !== null ? 'diary' : which ?? (w.after ? 'book' : 'diary')
    const again = dialog.open
    if (!again) open('')
    dialog.dataset.room = 'pages'
    const title = tab === 'book' ? t('Book of Wisdom') : t('Diary') + ' · ' + w.name
    dialog.querySelector('h2').textContent = title
    dialog.setAttribute('aria-label', title)
    for (const old of dialog.querySelectorAll('.tabs, .reading')) old.remove()
    if (both) {
      const tabs = el(dialog, 'nav', '', 'tabs')
      for (const [name, id] of [['Book of Wisdom', 'book'], ['Diary', 'diary']]) button(tabs, name, () => ((link = null), show(id)), id === tab).setAttribute('aria-pressed', id === tab)
    }
    const body = el(dialog, 'div', '', 'reading ' + tab)
    body.tabIndex = 0
    tab === 'book' ? book(body, w) : diary(body, w)
    read[w.id] = { ...read[w.id], [tab]: count(w)[tab] }
    dialog.scrollTop = 0
    if (at !== null) body.querySelector(`[data-page="${at}"]`)?.scrollIntoView({ block: 'center' }), body.querySelector(`[data-page="${at}"]`)?.classList.add('here')
    link = null
    refresh()
  }
  /** Something in the room about which the diary says more. */
  function point(thing) {
    const w = who(), page = w && !w.after ? LINKS[w.id]?.[thing] : undefined
    link = page !== undefined && opened(w.id, w.at, w.turn).length > page && diaries[w.id].pages[page][0] <= w.at ? { life: w.id, page } : null
    refresh()
  }
  function refresh() {
    const w = who()
    for (const b of buttons()) {
      b.hidden = !has(w)
      if (!has(w)) continue
      const n = count(w), was = read[w.id] ?? {}, main = w.after ? 'book' : 'diary'
      b.textContent = t(link ? 'Read more in the diary' : w.after ? 'Book of Wisdom' : 'Diary') + (matchMedia('(pointer:coarse)').matches ? '' : ' · J')
      b.classList.toggle('fresh', !!link || n[main] > (was[main] ?? 0))
    }
  }
  return { show, point, refresh, has: () => has(who()) }
}
