import catalog from './messages.json'

export const languages = { en: 'English', es: 'Español', hu: 'Magyar' }
function preferred() {
  try {
    const saved = localStorage.getItem('life.language')
    if (Object.hasOwn(languages, saved)) return saved
  } catch {}
  return (
    navigator.languages.map((code) => code.split('-')[0]).find((code) => Object.hasOwn(languages, code)) ||
    'en'
  )
}
export let locale = preferred()
export const t = (message) =>
  Object.hasOwn(catalog, message) ? (catalog[message][locale] ?? message) : message

// Only static controls survive a language switch. Player names and writing
// never enter a translation scan. Keep WebGL, audio and timers alive.
const staticLabels = new Map()
for (const el of document.querySelectorAll(
  '#beta b,#beta a,#restore,#hud small,.seal span,#loading > *,#title',
)) {
  staticLabels.set(el, el.textContent)
}
function refresh() {
  document.documentElement.lang = locale
  document.title = t('Life after Life')
  document.querySelector('#world').setAttribute('aria-label', t('The valley of Spiritual Worlds'))
  document.querySelector('#routes').setAttribute('aria-label', t('Choose an activity'))
  for (const [el, label] of staticLabels) el.textContent = t(label)
  const title = document.querySelector('#entry h1')
  const [a, b, c] = {
    en: ['Life', 'after', 'Life'],
    es: ['Vida', 'tras la', 'vida'],
    hu: ['Élet', 'az élet', 'után'],
  }[locale]
  const em = document.createElement('em')
  em.textContent = b
  title.replaceChildren(a + ' ', em, ' ' + c)
  for (const el of document.querySelectorAll(
    '#entry [data-label],#keys [data-label],#quiet [data-label],#hud nav [data-label]',
  )) {
    const text = t(el.dataset.label)
    el.lastChild.textContent = text
    if (el.hasAttribute('aria-label')) el.setAttribute('aria-label', text)
  }
}
refresh()
export function languageMenu(parent) {
  const control = document.createElement('select')
  control.setAttribute('aria-label', t('Language'))
  for (const [key, name] of Object.entries(languages)) control.add(new Option(name, key))
  control.value = locale
  control.onchange = () => {
    locale = control.value
    try {
      localStorage.setItem('life.language', locale)
    } catch {}
    refresh()
    control.setAttribute('aria-label', t('Language'))
    document.dispatchEvent(new Event('life-language'))
  }
  parent.append(control)
  return control
}
