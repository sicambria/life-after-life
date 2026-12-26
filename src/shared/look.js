// Looking around with the mouse alone, the same in a life and in the valley. Dragging works wherever this is off:
// by choice in Settings, on touch screens, and whenever the pointer is needed for words or buttons.
const fine = matchMedia('(pointer: fine)')
const pref = {
  get free() {
    try {
      return localStorage.getItem('life.look') !== 'drag'
    } catch {
      return true
    }
  },
  set free(on) {
    try {
      localStorage.setItem('life.look', on ? 'free' : 'drag')
    } catch {}
  },
}
/** Whether the mouse alone turns the view here, once a click has given it over. */
export const byMouse = () => pref.free && fine.matches && 'requestPointerLock' in document.body
/** `turn(dx, dy)` moves the view, `press()` is a click while the pointer is away, `lost()` runs when Esc gave it back. */
export function mouseLook({ turn, press, lost }) {
  let ours = false,
    was = false
  const held = () => document.pointerLockElement === document.body
  document.addEventListener('pointerlockchange', () => {
    const now = held()
    if (was && !now && !ours) lost()
    ours = false
    was = now
  })
  document.addEventListener('mousemove', (e) => held() && turn(e.movementX, e.movementY))
  document.addEventListener('pointerdown', (e) => held() && e.button === 0 && press())
  return {
    held,
    get free() {
      return pref.free
    },
    set free(on) {
      pref.free = on
      if (!on) this.give()
    },
    /** Take the pointer. Browsers may refuse until the next click; dragging works meanwhile. */
    take() {
      if (held() || !pref.free || !fine.matches) return
      try {
        Promise.resolve(document.body.requestPointerLock()).catch(() => {})
      } catch {}
    },
    give() {
      if (!held()) return
      ours = true
      document.exitPointerLock()
    },
  }
}
