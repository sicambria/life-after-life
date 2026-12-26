// Work done ahead of need. The next place is built in slices of a few milliseconds while the current one is being
// lived in, so arriving never waits. Only the current place and the next one are held,
// and one spare while someone is still choosing between lives.
//
// A task is a generator. It yields often; it may yield a promise to wait for a file. `tick()` runs once per frame.
const queue = []
/** `hurried` is true while the running task has someone waiting for it. */
export const pace = { hurried: false, calm: 4, menu: 9, rush: 22, longest: 0, label: '' }

/** Queue `make` (a generator function). Returns { promise, done, value, rush, cancel }. `first` jumps the queue; `idle` work
 * runs on menus only; `always` runs everywhere, for letting go of what is no longer needed. */
export function prepare(label, make, { first = false, idle = false, always = false } = {}) {
  let settle, fail
  const task = {
    label,
    done: false,
    value: undefined,
    hurry: false,
    first,
    idle,
    always,
    dropped: false,
    promise: new Promise((ok, no) => ((settle = ok), (fail = no))),
    finish(value) {
      task.done = true
      task.value = value
      settle(value)
    },
    fail,
    run: make(),
    blocked: false,
    /** Someone is waiting: give it most of each frame. */
    rush() {
      task.hurry = true
      return task.front().promise
    },
    front() {
      const i = queue.indexOf(task)
      if (i > 0) queue.unshift(...queue.splice(i, 1))
      return task
    },
    /** Stop, and let the generator's own `finally` free what it had made. Whoever was waiting is told: `undefined`. */
    cancel() {
      if (task.done || task.dropped) return
      drop(task)
      settle()
      task.run.return()
    },
  }
  task.promise.catch(() => {})
  queue[first ? 'unshift' : 'push'](task)
  return task
}
function drop(task) {
  task.dropped = true
  const i = queue.indexOf(task)
  if (i >= 0) queue.splice(i, 1)
}
let settled = 0,
  usual = 16.7,
  last = 0,
  worked = false,
  rest = 0
/** `still`: nobody is moving, turning or reading a fresh prompt, so a slightly long slice cannot be felt.
 * `where`: 'menu', 'life', or anywhere else, where the machine belongs to what is being played. */
export function tick(still = true, where = 'menu') {
  const began = performance.now(),
    may = (x) => !x.blocked && (x.always || where === 'menu' || (where === 'life' && !x.idle)),
    // Someone waiting comes first, and nothing else starts beside it: even while it waits for a file, the machine is
    // busy with that file. Otherwise a task that is waiting never holds up another.
    urgent = queue.some((x) => x.hurry),
    // What is no longer needed goes before anything new is made: otherwise someone who walks on quickly carries every room
    // they have left, until the graphics memory is full. One may wait while a person does, never two.
    old = queue.filter((x) => x.always && !x.blocked),
    task = old.length > (urgent ? 1 : 0) ? old[0] : queue.find((x) => may(x) && (x.hurry || !urgent))
  if (still) settled = began
  // While someone moves, wait. After a while carry on regardless, so the next place is never late.
  else if (began - settled < 7000 && !urgent) {
    last = began
    worked = false
    return
  }
  // A piece that cost a frame is followed by a rest, so hitches never come in a row. The frame that follows tells what the
  // driver had to do, which no clock around the piece itself can see. On a machine that is slow anyway, `usual` is slow too.
  // Shaders cost their frames later still, while the task waits for them: those frames count as its own too.
  // The next place (`first`) may rest for about ten seconds in all: being ready when someone walks on matters more.
  const gap = began - last
  last = began
  const waiting = queue.find((x) => x.blocked && !x.idle && !x.hurry),
    cause = task ?? waiting
  if (where === 'life' && cause && !cause.hurry) {
    const busy = worked || waiting
    if (busy && gap > usual * 1.5 && gap < 1000) rest = cause.first ? Math.min(44, 600 - (cause.rested ??= 0)) : 44
    else if (!busy && gap < 1000) usual += (gap - usual) * 0.05
    worked = false
    if (rest-- > 0) return void (cause.rested = (cause.rested ?? 0) + 1)
    rest = 0
  }
  if (!task) return
  worked = true
  const budget = task.hurry ? pace.rush : where === 'menu' ? pace.menu : pace.calm
  do {
    const from = performance.now()
    let step
    pace.hurried = task.hurry
    try {
      step = task.run.next(task.answer)
    } catch (error) {
      drop(task)
      task.fail(error)
      return
    }
    const spent = performance.now() - from
    if (spent > pace.longest) (pace.longest = spent), (pace.label = task.label + ' · ' + (task.at ?? ''))
    if (globalThis.aheadLog && spent > 8) globalThis.aheadLog.push([task.label, task.at ?? '', +spent.toFixed(1)])
    if (step.done) {
      queue.splice(queue.indexOf(task), 1)
      task.finish(step.value)
      return
    }
    if (typeof step.value === 'string') task.at = step.value
    if (step.value?.then) {
      task.blocked = true
      step.value.then(
        (v) => ((task.answer = v), (task.blocked = false)),
        (error) => {
          if (task.dropped) return
          drop(task)
          task.run.return()
          task.fail(error)
        },
      )
      return
    }
  } while (!task.dropped && performance.now() - began < budget)
}
/** Run a generator to its end at once, for the few places that cannot wait. */
export function finishNow(run) {
  let step = run.next()
  while (!step.done) step = run.next()
  return step.value
}
