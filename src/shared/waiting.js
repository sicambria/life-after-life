import { t } from './locale.js'

// For whoever has to wait. The words that say what is coming are there from the start; after three seconds a small light
// breathes beside them, so a long wait never looks like a stopped game. After ten it says so honestly. It breathes by
// opacity and transform alone, which go on while the page itself is busy.
/** `place(el)` puts the light on the page; `words` are for places that say nothing of their own.
 * `since` is when the wait began, for one that carries on in another place. `late` says what else can be done.
 * Returns the end of it. */
export function waiting(place, words = '', since = performance.now(), late = 'This is taking longer than usual. You can wait, or open the menu.') {
  const el = document.createElement('div')
  el.className = 'waiting'
  el.innerHTML = '<i></i><span role="status"></span>'
  const say = el.lastChild,
    after = (ms, fn) => setTimeout(fn, Math.max(0, since + ms - performance.now())),
    // The words come a moment after the light, so that a screen reader hears them arrive.
    timers = [
      after(3000, () => place(el)),
      after(3150, () => (say.textContent ||= t(words))),
      after(10000, () => (el.isConnected || place(el), (say.textContent = t(late)))),
    ]
  return () => (timers.forEach(clearTimeout), el.remove())
}
