// Every key has a finger's equivalent. Held controls, and the words for a screen with no keyboard.
import './touch.css'

/** A screen worked by finger: key names are left out of the words. */
export const touchy = matchMedia('(pointer: coarse)').matches

// Sentences that name keys, said for fingers instead.
const BY_FINGER = {
  'Drag to turn · Space to rise · C to approach · F to land': 'Drag to turn · Rise and Lower change height · Land comes down',
  'F to fly · Hold Shift and Space for orbit': 'Fly to take off · For orbit, turn on Fast and hold Rise',
  'Drag to look. WASD to swim. Space to rise, C to dive.': 'Drag to look. Hold the arrows to swim. Rise and Dive change depth.',
  'Choose an orbit, then land with F. Each world has one landing region. Escape returns to the menu.':
    'Choose an orbit, then tap Land. Each world has one landing region. Menu brings you back.',
  'Every hall and house has a front entrance. Follow the aisle to the flower vase. Press E to use a nearby object. Rest in any chair with an interaction prompt. Nothing requires completion.':
    'Every hall and house has a front entrance. Follow the aisle to the flower vase. Tap the button that appears beside a nearby object. Rest in any chair that offers it. Nothing requires completion.',
  'Move with W A S D and drag to look. F lands, T takes you to someone, M opens the map, Esc the menu.':
    'Hold the arrows to move and drag to look. Land is on screen. The map and more are in Menu.',
  'Walk with W A S D and look around with the mouse. Things and people answer when you come close. On the last day, E chooses the first option and Q the second. In the valley, Q cycles through options and E confirms. Esc opens the menu.':
    'Hold the arrows to walk and drag to look around. Things and people answer when you come close. Tap an answer to choose. Menu holds everything else.',
  'When two options appear, E chooses the first and Q the second. Esc opens the menu': 'When there is a choice, tap your answer. Menu holds the rest',
  'Exploring: hold Shift for speed. F flies or lands, Space rises and C descends. Scroll to zoom. M opens the map, O the planets, P music, L changes the light, H hides the interface. Shift and Space together rise to orbit.':
    'Exploring: the arrows move, Rise and Lower change height, Fast speeds you up. Fly or Land changes how you travel. Pinch to zoom. Menu holds the map, planets, music and light. With Fast on, Rise leads to orbit.',
  'Follow the lights or go directly. E selects the current choice. Q cycles through alternatives. Move to stand up. Escape opens the menu.':
    'Follow the lights or go directly. Tap the gold button to choose, or the one beside it for another. Move to stand up. Menu holds the rest.',
  'Space · Rise to the surface': 'Rise to the surface',
  'W A S D to walk': 'Hold the arrows to walk',
  'Things people often wonder when they arrive. Lia answers each one plainly, and you can stop whenever you like. Q moves to the next.':
    'Things people often wonder when they arrive. Lia answers each one plainly, and you can stop whenever you like. The second button moves to the next.',
  'Space rises, C lowers': 'Rise and Lower change height',
}
export const worded = (message) => (touchy && BY_FINGER[message]) || message
/** A label without the key that does the same: "Menu · Esc", "M · Choose a destination", "E　Sit". */
export const bare = (label) => (touchy ? label.replace(/ ?· ?(?:[WEQMHPFT]|Esc|Échap)$/, '').replace(/^(?:[EMQ] ?[·›] ?|E　|Space ?· ?)/, '') : label)

const downs = new Map()
addEventListener('pointerdown', (e) => e.pointerType === 'touch' && !e.isPrimary && downs.set(e.pointerId, e.target.closest?.('button')), true)
addEventListener('pointerup', (e) => {
  const b = downs.get(e.pointerId)
  downs.delete(e.pointerId)
  if (b && !b.dataset.key && b.contains(document.elementFromPoint(e.clientX, e.clientY))) b.click()
}, true)
const press = (b) => {
  b.dataset.down = ''
}
/**
 * Buttons that act for as long as they are held. A thumb may slide from one to the next within `el`;
 * each button carries its key code in data-key. Enter, Space or a switch gives one gentle nudge.
 */
export function hold(el, keys, start) {
  let finger = null,
    now = null
  const set = (b) => {
    if (b === now) return
    if (now) keys.delete(now.dataset.key), delete now.dataset.down
    now = b
    if (now) keys.add(now.dataset.key), press(now)
  }
  const under = (e) => {
    const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-key]')
    return b && el.contains(b) ? b : null
  }
  el.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('[data-key]')
    if (!b || (finger !== null && el.hasPointerCapture(finger))) return
    set(null)
    e.preventDefault()
    e.stopPropagation() // not a drag of the view behind
    if (start?.(b.dataset.key) === false) return
    finger = e.pointerId
    el.setPointerCapture(finger)
    set(b)
  })
  el.addEventListener('pointermove', (e) => e.pointerId === finger && set(under(e)))
  const lift = (e) => {
    if (e.pointerId !== finger) return
    finger = null
    set(null)
  }
  el.addEventListener('pointerup', lift)
  el.addEventListener('pointercancel', lift)
  el.addEventListener('lostpointercapture', lift)
  el.addEventListener('contextmenu', (e) => e.preventDefault())
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-key]')
    if (!b || e.detail !== 0 || start?.(b.dataset.key) === false) return
    keys.add(b.dataset.key)
    setTimeout(() => keys.delete(b.dataset.key), 450)
  })
}

const ARROWS = [
  ['KeyW', '▲', 'Forward'],
  ['KeyA', '◀', 'Step left'],
  ['KeyS', '▼', 'Move back'],
  ['KeyD', '▶', 'Step right'],
]
/** Forward, back and to each side, under the left thumb. `name()` renames them when the language changes. */
export function pad(keys, t, start) {
  const el = document.createElement('div')
  el.className = 'pad'
  for (const [key, glyph] of ARROWS) {
    const b = document.createElement('button')
    b.type = 'button'
    b.dataset.key = key
    b.textContent = glyph
    el.append(b)
  }
  const name = (forward = 'Forward') =>
    ARROWS.forEach(([key, , label], i) => el.children[i].setAttribute('aria-label', t(key === 'KeyW' ? forward : label)))
  hold(el, keys, start)
  return { el, name }
}
