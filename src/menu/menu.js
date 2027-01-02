import { t } from '../shared/locale.js'
import { earlyNotice } from './notice.js'
const icons = {
  start: 'M12 3V6M3 13H6M18 13H21M5.5 6.5L7.7 8.7M18.5 6.5L16.3 8.7M7 16A5 5 0 0 1 17 16M2 19H22',
  load: 'M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21',
  explore: 'M2 6Q9 5 12 12Q15 5 22 6Q15 9 12 18Q9 9 2 6Z',
  meditate: 'M12 18Q5 12 12 3Q19 12 12 18ZM8 12L2 9Q2 21 12 20Q22 21 22 9L16 12',
  learn: 'M12 20C-7 8 7 0 12 8C17 0 31 8 12 20ZM7 13H10L12 10L14 15L16 13H18',
  settings: 'M3 7H13M19 7H21M3 17H6M12 17H21M16 4V10M9 14V20',
}
// Six ways on, each a verb. Everything else has its place inside one of them.
export function menu({ button, story, choose, settings }) {
  const routes = document.getElementById('routes')
  function route(icon, title, fn) {
    const b = button(routes, title, fn)
    b.setAttribute('aria-label', t(title))
    b.insertAdjacentHTML(
      'afterbegin',
      '<svg aria-hidden="true" viewBox="0 0 26 24"><path d="' + icons[icon] + '"/></svg>',
    )
    return b
  }
  // A finger still resting on the walking arrows when the menu opens is lifted over it. That chooses nothing.
  const entry = document.querySelector('#entry')
  let began
  addEventListener('pointerdown', (e) => (began = e.target), true)
  entry.addEventListener('click', (e) => {
    if (e.detail && began && !entry.contains(began)) e.stopPropagation()
    began = null // a reading aid may press without a finger
  }, true)
  // Whoever has a story waiting can step straight back into it.
  const again = document.createElement('button')
  again.id = 'again'
  again.onclick = () => choose('continue')
  routes.before(again)
  const welcome = () => {
    const last = story.latest()
    again.hidden = !last
    if (last) again.textContent = t('Welcome back. Your story is waiting: ') + last.name
  }
  document.addEventListener('life-language', welcome)
  route('start', 'Start', () => choose('start'))
  const load = route('load', 'Load', () => choose('resume'))
  route('explore', 'Explore', () => choose('fly'))
  route('meditate', 'Meditate', () => choose('quiet'))
  route('learn', 'Learn', () => earlyNotice(() => choose('practice')))
  route('settings', 'Settings', settings)
  return () => ((load.hidden = !story.hasSave()), welcome())
}
