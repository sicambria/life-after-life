// A note from whoever is playing: N opens one line, Enter keeps it together with the picture and the exact place.
// Played from the development server it is written to GAME/LIFE/.notes, where whoever builds next reads it first.
// Played from the file, it is saved as a picture with the words beneath. Nothing leaves the computer either way,
// and on any public address the key does nothing.
import { t } from './locale.js'

const typing = (el) => el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
const seen = (el) => el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) && el.textContent.trim()

// Asked for between two frames, this runs just after the game has drawn the next one, while its picture is still there.
const picture = () =>
  new Promise((done) =>
    requestAnimationFrame(() => {
      const from = [...document.querySelectorAll('canvas')].filter((c) => c.clientWidth > innerWidth / 2).pop(),
        to = document.createElement('canvas')
      to.width = 1280
      to.height = Math.round((1280 * innerHeight) / innerWidth)
      if (from) to.getContext('2d').drawImage(from, 0, 0, to.width, to.height)
      done(to)
    }),
  )

async function keep(note, shot) {
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')
  if (location.protocol !== 'file:') {
    const answer = await fetch('/__note', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ stamp, note, shot: shot.toDataURL('image/jpeg', 0.86) }) }).catch(() => null)
    if (answer?.ok) return 'Kept, with the picture and the place.'
  }
  const page = document.createElement('canvas'),
    c = page.getContext('2d')
  page.width = shot.width
  c.font = '17px sans-serif'
  // Wrap by measured width, not character count: 120 CJK characters run twice as wide as 120 Latin ones.
  const fit = (s) => {
    const out = []
    let line = ''
    for (const ch of s) {
      if (line && c.measureText(line + ch).width > page.width - 28) out.push(line), (line = ch)
      else line += ch
    }
    if (line || !out.length) out.push(line)
    return out
  }
  const lines = [note.text, note.words.join(' | '), JSON.stringify(note.where), note.page].flatMap(
    (s) => (s.match(/.{1,120}(\s|$)|.{1,120}/g) ?? []).flatMap(fit),
  )
  page.height = shot.height + 24 + lines.length * 24
  c.font = '17px sans-serif' // setting height resets the canvas state, font included
  c.fillStyle = '#fff'
  c.fillRect(0, 0, page.width, page.height)
  c.drawImage(shot, 0, 0)
  c.fillStyle = '#111'
  lines.forEach((l, i) => c.fillText(l, 14, shot.height + 30 + i * 24))
  const a = document.createElement('a')
  a.href = page.toDataURL('image/jpeg', 0.88)
  a.download = `life-note-${stamp}.jpg`
  a.click()
  return 'Saved as a picture in your downloads.'
}

export function notes(where, hold) {
  if (!['localhost', '127.0.0.1', '[::1]', ''].includes(location.hostname)) return
  let open = false
  addEventListener(
    'keydown',
    async (e) => {
      if (e.code !== 'KeyN' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || open || typing(e.target) || document.querySelector('dialog[open]')) return
      e.preventDefault()
      e.stopImmediatePropagation()
      open = true
      const shot = await picture()
      const note = {
        where: where(),
        words: [...document.querySelectorAll('.life-place strong, .life-caption, .life-hint, .stage-line, #walk-stage strong, #walk-caption, #talk blockquote, #walk-act, #walk-onward')].map(seen).filter(Boolean),
        view: [innerWidth, innerHeight],
        page: document.querySelector('#beta time')?.textContent ?? '',
      }
      const box = document.body.appendChild(document.createElement('dialog'))
      box.className = 'note'
      const line = document.createElement('input')
      line.placeholder = line.ariaLabel = t('What did you notice here?')
      line.maxLength = 1000
      const said = document.createElement('p')
      said.role = 'status'
      said.textContent = t('Enter keeps it, Esc lets it go')
      box.append(line, said)
      box.onclose = () => (box.remove(), (open = false), hold(false))
      box.addEventListener('keydown', async (e) => {
        e.stopPropagation()
        if (e.key !== 'Enter' || !line.value.trim() || line.disabled) return
        line.disabled = true
        said.textContent = t(await keep({ text: line.value.trim(), ...note }, shot))
        setTimeout(() => box.close(), 1200)
      })
      for (const k of ['keyup', 'pointerdown']) box.addEventListener(k, (e) => e.stopPropagation())
      hold(true) // the game waits, no key stays held down, and the pointer is free
      dispatchEvent(new Event('blur'))
      box.showModal()
      line.focus()
    },
    true,
  )
}
