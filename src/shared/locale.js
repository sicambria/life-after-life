import catalog from './messages.json'
import { bare, worded } from './touch.js'

export const languages = { en: 'English', es: 'Español', hu: 'Magyar', pt: 'Português (Brasil)', zh: '中文', ja: '日本語', fr: 'Français' }
function preferred() {
  try {
    const saved = localStorage.getItem('life.language')
    if (Object.hasOwn(languages, saved)) return saved
  } catch {}
  if (window.opening) return window.opening.language // chosen a moment ago, where nothing can be saved
  return (
    navigator.languages.map((code) => code.split('-')[0]).find((code) => Object.hasOwn(languages, code)) ||
    'en'
  )
}
export let locale = preferred()
export const t = (message) => {
  const said = worded(message)
  // What somebody does without a word stands in brackets in the script. The catalog has it without them.
  const inner = !Object.hasOwn(catalog, said) && /^\((.*)\)$/s.exec(said)?.[1]
  if (inner && Object.hasOwn(catalog, inner)) return `(${bare(catalog[inner][locale] ?? inner)})`
  return bare(Object.hasOwn(catalog, said) ? (catalog[said][locale] ?? said) : said)
}

// Only static controls survive a language switch. Player names and writing
// never enter a translation scan. Keep WebGL, audio and timers alive.
const staticLabels = new Map()
for (const el of document.querySelectorAll(
  '#beta b,#beta a,#restore,#hud small,.seal span,#title',
)) {
  staticLabels.set(el, el.textContent)
}
function refresh() {
  document.documentElement.lang = locale
  window.opening?.speak(locale)
  document.title = t('Life after Life')
  document.querySelector('#world').setAttribute('aria-label', t('The valley of Spiritual Worlds'))
  document.querySelector('#routes').setAttribute('aria-label', t('Choose an activity'))
  for (const [el, label] of staticLabels) el.textContent = t(label)
  const title = document.querySelector('#entry h1')
  const [a, b, c] = {
    en: ['Life', 'after', 'Life'],
    es: ['Vida', 'tras la', 'vida'],
    hu: ['Élet', 'az élet', 'után'],
    pt: ['Vida', 'após a', 'vida'],
    zh: ['生命', '之后', '的人生'],
    ja: ['命', 'の後の', '命'],
    fr: ['La vie', 'après', 'la vie'],
  }[locale]
  const em = document.createElement('em')
  em.textContent = b
  const joiner = ['zh', 'ja'].includes(locale) ? '' : ' '
  title.replaceChildren(a + joiner, em, joiner + c)
  for (const el of document.querySelectorAll(
    '#entry [data-label],#keys [data-label],#quiet [data-label],#hud nav [data-label]',
  )) {
    const text = t(el.dataset.label)
    el.lastChild.textContent = text
    if (el.hasAttribute('aria-label')) el.setAttribute('aria-label', text)
  }
}
refresh()
function change(code) {
  locale = code
  try {
    localStorage.setItem('life.language', locale)
  } catch {}
  refresh()
  document.dispatchEvent(new Event('life-language'))
}
if (window.opening) window.opening.onlanguage = change
export function languageMenu(parent) {
  const control = document.createElement('select')
  control.setAttribute('aria-label', t('Language'))
  for (const [key, name] of Object.entries(languages)) control.add(new Option(name, key))
  control.value = locale
  control.onchange = () => {
    change(control.value)
    control.setAttribute('aria-label', t('Language'))
  }
  parent.append(control)
  return control
}
