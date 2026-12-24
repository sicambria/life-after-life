import { coaching } from './coaching.js'
import { dialogueSessions } from './dialogue-sessions.js'
import { communitySessions } from './community-sessions.js'
import { everyday } from './everyday.js'

export const sessions = {
  'Solution-focused brief coaching': coaching,
  ...dialogueSessions,
  ...communitySessions,
  ...everyday,
}

// Resolve a turn from the choices already made. Going back discards the later branch.
export function turnAt(script, history, index = history.length) {
  const [phase, speaker, prompt, guide, ...actions] = script[index]
  const resolve = (value, count) => typeof value === 'function' ? value(history.slice(0, count)) : value
  const chosen = actions[history[index]]
  return {
    phase, speaker,
    prompt: resolve(prompt, index),
    guide: resolve(guide, index),
    labels: actions.map(([label]) => resolve(label, index)),
    reply: chosen && resolve(chosen[1], index + 1),
  }
}
