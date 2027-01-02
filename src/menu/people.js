// Everyone who lives in the valley, and the way to each of them.
import { t, locale } from '../shared/locale.js'
import { hubs } from '../basins.js'
import { named } from '../valley/named.js'
import { practices } from '../valley/meeting.js'
import { life } from '../shared/store.js'
import index from '../valley/people/index.json'

const plain = (s) => s.toLocaleLowerCase(locale).normalize('NFD').replace(/\p{M}/gu, '')
export function people({ dialog, open, text, button, visit, others }) {
  open('People of the valley')
  dialog.dataset.room = 'people'
  text('Choose someone, and you will arrive beside them. They are where they like to be.')
  const search = document.createElement('input')
  search.type = 'search'
  search.placeholder = t('Find a name')
  search.setAttribute('aria-label', search.placeholder)
  const list = document.createElement('div')
  dialog.append(search, list)
  function draw() {
    const wanted = plain(search.value)
    list.replaceChildren()
    for (const hub of hubs) {
      const here = index.filter((r) => r.hub === hub.i).map((r) => ({ ...r, ...named(r.id) })).filter((r) => plain(`${r.name} ${named(r.id).known} ${r.id}`).includes(wanted))
      if (!here.length) continue
      const h = document.createElement('h3'), row = document.createElement('article')
      h.textContent = t(hub.name) + ' · ' + t(hub.role)
      list.append(h, row)
      for (const r of here) {
        const b = button(row, r.name, () => (dialog.close(), visit(r.id)))
        b.textContent = r.name
        const known = document.createElement('small')
        known.textContent = r.known
        b.append(known)
      }
    }
    if (!list.children.length) list.textContent = t('No match')
  }
  search.oninput = draw
  draw()
  const mine = practices().filter((id) => index.some((r) => r.id === id))
  if (mine.length) {
    const box = document.createElement('section'), h = document.createElement('h3')
    h.textContent = t('Practices you have learned')
    box.append(h)
    search.before(box)
    for (const id of mine) {
      const p = document.createElement('p')
      box.append(p)
      life(id).then((d) => {
        const { name, how } = d[locale]?.practice ?? d.en.practice, b = document.createElement('b')
        b.textContent = name + ' · ' + named(id).name
        p.append(b, document.createElement('br'), how)
      }).catch(() => p.remove())
    }
  }
  button(dialog, 'Others to read about', others)
}
export function sources({ dialog, open, text }, name, { sources: list, portrait }) {
  open('Sources')
  text('This conversation is imagined. It is drawn from what they did, wrote and said, and from what others recorded.')
  for (const [title, url, supports] of list) {
    const p = document.createElement('p'), a = document.createElement('a')
    Object.assign(a, { href: url, textContent: title, target: '_blank', rel: 'noopener noreferrer' })
    p.append(name + ' · ', a)
    if (locale === 'en') p.append(document.createElement('br'), supports) // notes for whoever checks; the titles stand in every language
    dialog.append(p)
  }
  // The licences ask that whoever made the portrait is named, and that a change is said.
  const [url, by, licence, terms] = portrait, p = document.createElement('p')
  const link = (href, textContent) => Object.assign(document.createElement('a'), { href, textContent, target: '_blank', rel: 'noopener noreferrer' })
  p.append(t('Face and hair shaped from this portrait') + ' · ', link(url, by ? t(by) : 'Wikimedia Commons'), ' · ', terms ? link(terms, licence) : t(licence))
  dialog.append(p)
}
