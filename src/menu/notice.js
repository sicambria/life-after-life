import { t } from '../shared/locale.js'

const date = document.querySelector('#beta time')
date.dateTime = date.textContent = __BUILD_DATE__

// Shown once per visit: the session outlives a reload and ends when the game is closed.
const key = 'life.notice'
let seen = false
const read = () => {
  try {
    return seen || sessionStorage.getItem(key) === '1'
  } catch {
    return seen
  }
}
export function earlyNotice(proceed, wait = 10) {
  if (read()) return proceed()
  const box = document.createElement('dialog')
  box.className = 'early'
  box.setAttribute('aria-labelledby', 'early-title')
  const add = (tag, text, parent = box) => {
    const el = parent.appendChild(document.createElement(tag))
    el.textContent = t(text)
    return el
  }
  add('h2', 'Early beta version').id = 'early-title'
  add('p', 'Some things may be unfinished, rough or not working yet.')
  add('p', 'Your feedback is welcome.')
  const form = add('a', 'Send feedback', add('p', ''))
  form.href = document.querySelector('#beta a').href
  form.target = '_blank'
  form.rel = 'noopener'
  const row = add('div', '')
  const go = add('button', 'Continue', row)
  go.className = 'gold'
  go.disabled = true
  const back = add('button', 'Back to menu', row)
  back.autofocus = true
  back.onclick = () => box.close()
  let left = wait
  const tick = () => {
    go.disabled = left > 0
    go.textContent = t('Continue') + (left > 0 ? ' (' + left + ')' : '')
    if (!left--) clearInterval(timer)
  }
  const timer = setInterval(tick, 1000)
  tick()
  go.onclick = () => {
    seen = true
    try {
      sessionStorage.setItem(key, '1')
    } catch {}
    box.close()
    proceed()
  }
  // Escape closes the panel and stays on the menu; the game's own keys wait meanwhile.
  box.onkeydown = (e) => e.stopPropagation()
  box.onclose = () => {
    clearInterval(timer)
    box.remove()
  }
  document.body.append(box)
  box.showModal()
}

// Panels open above the page. The label rejoins the top layer after each one, so it stays readable.
const beta = document.getElementById('beta')
if (beta.showPopover) beta.popover = 'manual'
const lift = () => {
  if (!beta.showPopover) return // older browsers keep it as an ordinary fixed label
  if (beta.matches(':popover-open')) beta.hidePopover()
  beta.showPopover()
}
new MutationObserver(lift).observe(document.body, { subtree: true, attributeFilter: ['open'] })
lift()
