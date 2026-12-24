import { t } from '../shared/locale.js'
// Local Park rehearsal only. Only the coordinator receives visit decisions.
export function outing({ dialog, open, button, text }) {
  let stream, state
  function stop() {
    stream?.close()
    stream = null
    state = null
    dialog.removeEventListener('close', rest)
    window.removeEventListener('pagehide', stop)
    document.removeEventListener('visibilitychange', interrupt)
  }
  function interrupt() {
    if (document.hidden) rest()
  }
  function rest() {
    stop()
    open('Aftercare')
    text('The visit has paused. Rest here, reflect privately or book another time. No reply is needed.')
    button(dialog, 'Return to menu', () => dialog.close())
    button(dialog, 'Another booking', brief)
  }
  function accept() {
    const active = stream
    fetch('/accept', {
      method: 'POST',
      headers: { 'X-Visit': state.token, 'X-Revision': String(state.revision) },
    })
      .then((r) => {
        if (active === stream && !r.ok) rest()
      })
      .catch(() => {
        if (active === stream) rest()
      })
  }
  function book() {
    const connection = (stream = new EventSource('/party'))
    dialog.addEventListener('close', rest)
    window.addEventListener('pagehide', stop)
    document.addEventListener('visibilitychange', interrupt)
    open('Waiting in Park')
    button(dialog, 'Withdraw', rest)
    connection.onerror = () => {
      if (stream === connection) rest()
    }
    connection.onmessage = (e) => {
      if (stream !== connection) return
      state = JSON.parse(e.data)
      const { phase, accepted, count, ready } = state
      if (phase === 'aftercare') return rest()
      open({ booking: 'Mutual signal', neighbor: 'Ask separately', visit: 'At the bench' }[phase])
      text(t('In Park · ') + count + t('   /   Signals · ') + ready)
      if (phase === 'booking')
        text('Each friend must signal before Lia asks Jo. A change of group clears all signals.')
      if (phase === 'neighbor')
        text(
          'Lia asks Jo separately. Jo signals yes to quiet company on the next bench. Do you still want to join?',
        )
      if (phase === 'visit')
        text(
          'Lia stays nearby. Jo watches the water with you. When you are ready, leave a light for the next visitor.',
        )
      if (count >= 2 && !accepted)
        button(
          dialog,
          { booking: 'Signal yes', neighbor: 'Join the visit', visit: 'Leave a light' }[phase],
          accept,
          true,
        )
      button(dialog, 'Withdraw', rest)
    }
  }
  function brief() {
    open('Park assistance outing')
    text(
      'Two to six friends can keep Jo company in Park. Lia coordinates this fictional visit. Signals only. No personal details or sacred words. Withdraw at any time to pause for everyone and rest.',
    )
    button(dialog, 'Enlist', book)
    button(dialog, 'Decline', rest)
  }
  brief()
}
