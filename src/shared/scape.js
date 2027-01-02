// [INVENTED] Synthesised room tone and weather for the life glimpses.
// Cloth and footsteps come before music; silence stays alive. Nothing here is a recording.
let ctx, master, wet, layers = {}, noise
const now = () => ctx.currentTime

function setup() {
  if (ctx) return true
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return false
  ctx = new AC()
  master = ctx.createGain()
  master.gain.value = 0
  wet = ctx.createBiquadFilter()
  wet.type = 'lowpass'
  wet.frequency.value = 18000
  master.connect(wet).connect(ctx.destination)
  const length = ctx.sampleRate * 3
  noise = ctx.createBuffer(1, length, ctx.sampleRate)
  const d = noise.getChannelData(0)
  let b = 0
  for (let i = 0; i < length; i++) {
    const w = Math.random() * 2 - 1
    b = (b + 0.03 * w) / 1.03
    d[i] = w * 0.35 + b * 2.4
  }
  return true
}
function hiss(type, freq, q, gain) {
  const src = ctx.createBufferSource()
  src.buffer = noise
  src.loop = true
  const f = ctx.createBiquadFilter()
  f.type = type
  f.frequency.value = freq
  f.Q.value = q
  const g = ctx.createGain()
  g.gain.value = gain
  src.connect(f).connect(g)
  src.start()
  return { out: g, stop: () => src.stop(), filter: f }
}
function tone(freq, gain, type = 'sine') {
  const o = ctx.createOscillator()
  o.type = type
  o.frequency.value = freq
  const g = ctx.createGain()
  g.gain.value = gain
  o.connect(g)
  o.start()
  return { out: g, stop: () => o.stop(), osc: o }
}
function pulse(make, every, jitter = 0) {
  let alive = true
  const out = ctx.createGain()
  const tick = () => {
    if (!alive) return
    make(out, now() + 0.02)
    setTimeout(tick, (every() + Math.random() * jitter) * 1000)
  }
  tick()
  return { out, stop: () => (alive = false) }
}
function blip(out, at, freq, dur, gain, type = 'sine', slide = 1) {
  const o = ctx.createOscillator(),
    g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, at)
  o.frequency.exponentialRampToValueAtTime(freq * slide, at + dur)
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(gain, at + 0.008)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  o.connect(g).connect(out)
  o.start(at)
  o.stop(at + dur + 0.05)
}
let held = false,
  muted = false,
  loud = 0
const makers = {
  room: () => hiss('lowpass', 220, 0.3, 0.16),
  hum: () => tone(100, 0.012),
  rain: () => {
    const a = hiss('bandpass', 5200, 0.4, 0.07),
      b = hiss('lowpass', 900, 0.5, 0.06)
    const out = ctx.createGain()
    a.out.connect(out)
    b.out.connect(out)
    return { out, stop: () => (a.stop(), b.stop()) }
  },
  wind: () => {
    const h = hiss('bandpass', 420, 1.2, 0.12)
    const lfo = ctx.createOscillator(),
      depth = ctx.createGain()
    lfo.frequency.value = 0.11
    depth.gain.value = 260
    lfo.connect(depth).connect(h.filter.frequency)
    lfo.start()
    return { out: h.out, stop: () => (h.stop(), lfo.stop()) }
  },
  // Many small falls into a basin: a broad hush with a brighter edge that never quite repeats.
  fountain: () => {
    const a = hiss('bandpass', 1500, 0.5, 0.11),
      b = hiss('highpass', 3800, 0.4, 0.028),
      lfo = ctx.createOscillator(),
      depth = ctx.createGain(),
      out = ctx.createGain()
    lfo.frequency.value = 0.37
    depth.gain.value = 260
    lfo.connect(depth).connect(a.filter.frequency)
    lfo.start()
    a.out.connect(out)
    b.out.connect(out)
    return { out, stop: () => (a.stop(), b.stop(), lfo.stop()) }
  },
  // A lake against the shore: two slow swells that drift apart, so no wave comes when the last one did.
  waves: () => {
    const out = ctx.createGain(),
      parts = [[620, 0.13, 0.05], [1100, 0.09, 0.03]].flatMap(([freq, rate, gain]) => {
        const h = hiss('lowpass', freq, 0.3, gain),
          lfo = ctx.createOscillator(),
          depth = ctx.createGain()
        lfo.frequency.value = rate
        depth.gain.value = gain * 0.85
        lfo.connect(depth).connect(h.out.gain)
        lfo.start()
        h.out.connect(out)
        return [h, lfo]
      })
    return { out, stop: () => parts.forEach((p) => p.stop()) }
  },
  street: () => hiss('lowpass', 160, 0.2, 0.2),
  clock: () => pulse((out, at) => blip(out, at, 2300, 0.025, 0.035, 'square'), () => 1),
  birds: () =>
    pulse(
      (out, at) => {
        const f = 2600 + Math.random() * 1800
        for (let i = 0; i < 3; i++) blip(out, at + i * 0.09, f, 0.07, 0.025, 'sine', 1.25)
      },
      () => 2.2,
      4,
    ),
  monitor: () => pulse((out, at) => blip(out, at, 880, 0.09, 0.02), () => 1.05),
  keys: () => pulse((out, at) => blip(out, at, 1500 + Math.random() * 900, 0.02, 0.012, 'triangle'), () => 0.16, 0.5),
  voices: () => {
    const h = hiss('bandpass', 480, 2.5, 0.05)
    const lfo = ctx.createOscillator(),
      depth = ctx.createGain()
    lfo.frequency.value = 2.3
    depth.gain.value = 0.04
    lfo.connect(depth).connect(h.out.gain)
    lfo.start()
    return { out: h.out, stop: () => (h.stop(), lfo.stop()) }
  },
  // A slow open fifth that brightens: the home motif returning transformed.
  pad: () => {
    const out = ctx.createGain()
    const parts = [110, 164.8, 220.4, 329.2, 440.6].map((f, i) => {
      const t = tone(f, 0.028 / (1 + i * 0.5), i % 2 ? 'triangle' : 'sine')
      t.out.connect(out)
      return t
    })
    return { out, stop: () => parts.forEach((p) => p.stop()) }
  },
  shimmer: () =>
    pulse(
      (out, at) => blip(out, at, [880, 1174.7, 1318.5, 1760][Math.floor(Math.random() * 4)], 1.8, 0.022, 'sine', 1.002),
      () => 0.55,
      0.6,
    ),
}
/** The entrant's own dials, 0..1, for 'voice' and 'ambience'. Music keeps its own. */
export const loudness = (kind, saved = false) => {
  if (muted && !saved) return 0
  try {
    const v = parseFloat(localStorage.getItem('life.volume.' + kind))
    return v >= 0 && v <= 1 ? v : 1
  } catch {
    return 1
  }
}
export const scape = {
  // Call from a user gesture. Returns false when audio is unavailable; captions carry everything.
  start() {
    if (!setup()) return false
    ctx.resume?.()
    return true
  },
  set(names, level = 1) {
    if (!ctx) return
    for (const name of Object.keys(layers))
      if (!names.includes(name)) {
        const l = layers[name]
        l.gain.gain.setTargetAtTime(0, now(), 0.5)
        setTimeout(() => l.node.stop(), 2500)
        delete layers[name]
      }
    for (const name of names) {
      if (layers[name] || !makers[name]) continue
      const node = makers[name](),
        gain = ctx.createGain()
      gain.gain.value = 0
      node.out.connect(gain).connect(master)
      gain.gain.setTargetAtTime(1, now(), 0.8)
      layers[name] = { node, gain }
    }
    loud = level
    master.gain.setTargetAtTime(muted || held ? 0 : level * loudness('ambience'), now(), 0.6)
  },
  // 1 = open air, 0 = heard through water. Used as the light thins.
  clarity(k) {
    if (ctx) wet.frequency.setTargetAtTime(240 + k * k * 17000, now(), 0.9)
  },
  step(soft = false) {
    if (!ctx) return
    const h = hiss('bandpass', soft ? 500 : 900, 0.8, 0)
    h.out.connect(master)
    h.out.gain.setValueAtTime(0.0001, now())
    h.out.gain.exponentialRampToValueAtTime(soft ? 0.05 : 0.09, now() + 0.01)
    h.out.gain.exponentialRampToValueAtTime(0.0001, now() + 0.12)
    setTimeout(h.stop, 300)
  },
  touch() {
    if (ctx) blip(master, now(), 660, 0.5, 0.05, 'sine', 1.5)
  },
  // Hands at work: water, cloth, paper, a string. Small, close, and gone in two seconds.
  act(kind) {
    if (!ctx) return
    const swish = (type, freq, q, gain, times) => {
      const h = hiss(type, freq, q, 0),
        g = h.out.gain
      h.out.connect(master)
      g.setValueAtTime(0.0001, now())
      for (const [at, length, k = 1] of times) {
        g.setValueAtTime(0.0001, now() + at)
        g.linearRampToValueAtTime(gain * k, now() + at + length * 0.35)
        g.linearRampToValueAtTime(0.0001, now() + at + length)
      }
      setTimeout(h.stop, 2600)
    }
    const string = (notes, slide = 1) =>
      notes.forEach(([at, f]) => {
        blip(master, now() + at, f, 1.5, 0.16, 'triangle', slide)
        blip(master, now() + at, f * 2, 0.7, 0.05, 'sine', slide)
      })
    if (kind === 'water') swish('bandpass', 1300, 0.6, 0.42, [[0, 0.8], [0.7, 0.8, 0.8], [1.4, 0.6, 0.5]])
    if (kind === 'brush') swish('bandpass', 2400, 0.9, 0.3, [0, 1, 2, 3, 4, 5].map((i) => [i * 0.22, 0.2, 1 - i * 0.1]))
    if (kind === 'pen') swish('bandpass', 4200, 1.4, 0.24, [[0, 0.16], [0.2, 0.09], [0.34, 0.24], [0.7, 0.12], [0.9, 0.3]])
    if (kind === 'cloth') swish('lowpass', 900, 0.4, 0.3, [[0, 0.5], [0.45, 0.4, 0.5]])
    if (kind === 'paper') swish('highpass', 2600, 0.5, 0.16, [[0, 0.22], [0.26, 0.3, 0.7]])
    if (kind === 'tear') swish('highpass', 2200, 0.5, 0.3, [[0, 0.9], [1.1, 0.3, 0.5]])
    if (kind === 'breath') swish('bandpass', 620, 0.5, 0.3, [[0, 1.3], [1.4, 1.1, 0.7]])
    if (kind === 'strap') swish('lowpass', 1500, 0.5, 0.3, [[0, 0.3]]), blip(master, now() + 0.42, 2600, 0.05, 0.06, 'triangle')
    if (kind === 'tap') blip(master, now(), 1500, 0.05, 0.05, 'triangle')
    if (kind === 'ratchet') for (let i = 0; i < 14; i++) blip(master, now() + i * 0.1 + (i > 6 ? 0.25 : 0), 3100 + (i % 3) * 180, 0.022, 0.05, 'square')
    // Five notes on a string that is a little flat, and the same string let down.
    if (kind === 'melody') string([[0, 193.5], [0.42, 217.2], [0.84, 243.8], [1.26, 290], [1.9, 243.8]])
    if (kind === 'slacken') string([[0, 193.5], [0.8, 164]], 0.72)
  },
  // One voice of the room turned down, by whoever holds the remote.
  lower(name, to) {
    if (ctx && layers[name]) layers[name].gain.gain.setTargetAtTime(to, now(), 0.25)
  },
  bell() {
    if (!ctx) return
    for (const [f, g] of [[523.3, 0.07], [784, 0.045], [1046.5, 0.03]]) blip(master, now(), f, 3.2, g, 'sine', 1)
  },
  // The entrant's own choice. It holds through every later change of place.
  get muted() {
    return muted
  },
  mute(on) {
    muted = on
    if (ctx) master.gain.setTargetAtTime(on || held ? 0 : loud * loudness('ambience'), now(), 0.3)
  },
  // Quiet while nobody is looking, and as it was when they come back.
  hold(on) {
    held = on
    this.mute(muted)
  },
  stop() {
    if (!ctx) return
    this.set([], 0)
    this.clarity(1)
  },
}
