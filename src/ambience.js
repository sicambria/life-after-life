import { nearby } from './basins.js'
import * as T from 'three'
import { scene, hypot, sin, cos, paint } from './base.js'
import { time, rain } from './light.js'
// Small overlapping flight circles. A long glide separates the bursts of flapping.
export function air() {
  const count = 97,
    positions = new Float32Array(count * 18)
  const birds = new T.BufferGeometry()
  birds.setAttribute('position', new T.BufferAttribute(positions, 3))
  const flock = new T.Mesh(
    birds,
    new T.MeshStandardMaterial({ color: 0xfff5db, side: T.DoubleSide, roughness: 1, flatShading: true }),
  )
  flock.frustumCulled = false
  scene.add(flock)
  const motes = new Float32Array(350 * 3),
    geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(motes, 3))
  const map = paint(32, 32, (c) => {
    const grad = c.createRadialGradient(16, 16, 0, 16, 16, 16)
    grad.addColorStop(0, '#fffed5')
    grad.addColorStop(0.33, '#ffc96466')
    grad.addColorStop(1, '#ff8a0000')
    c.fillStyle = grad
    c.fillRect(0, 0, 32, 32)
  })
  const dust = new T.Points(
    geo,
    new T.PointsMaterial({
      size: 0.061,
      map,
      blending: T.AdditiveBlending,
      opacity: 0.7,
      transparent: true,
      depthWrite: false,
    }),
  )
  dust.frustumCulled = false
  scene.add(dust)
  return function update(p, room, hub) {
    const t = time.value
    for (let i = 0; i < count; i++) {
      const a = t * 0.083 + i * 0.062 + sin(i * 5) * 0.11,
        r = 106 + sin(i * 0.91) * 26
      const x = r * sin(a),
        y = 29 + sin(a * 4.1) * 6 + cos(i * 3) * 6,
        z = r * cos(a)
      const f = 0.17 + Math.max(0, sin(i * 0.61 + t * 1.24)) * 0.5 * sin(i + 12 * t)
      for (const s of [-1, 1]) {
        const base = i * 18 + (s === 1 ? 9 : 0)
        positions.set(
          [
            x + 0.39 * cos(a),
            y,
            z - 0.39 * sin(a),
            x + s * 0.99 * sin(a),
            y + f + s * 0.081,
            z + s * 0.99 * cos(a),
            x - 0.26 * cos(a),
            y,
            z + 0.26 * sin(a),
          ],
          base,
        )
      }
    }
    birds.attributes.position.needsUpdate = true
    dust.visible = !!room || (!rain.value && p.y < 14)
    if (dust.visible) {
      const x = room?.x ?? hub.x,
        z = room?.z ?? hub.z,
        w = room ? Math.min(room.w, room.d) * 0.45 : 34
      dust.material.size = room ? 0.04 : 0.105
      for (let i = 0; i < 350; i++)
        motes.set(
          [
            x + w * sin(i * 4.7 + t * 0.032),
            4.26 + ((i * 0.739 + t * 0.043) % 5.45),
            z + w * cos(i * 0.7854 + t * 0.041),
          ],
          i * 3,
        )
      geo.attributes.position.needsUpdate = true
    }
  }
}
export function atmosphere() {
  let ctx, master, water, wind, filter
  function toggle() {
    if (ctx) {
      if (ctx.state === 'running') {
        ctx.suspend()
        return false
      }
      ctx.resume()
      return true
    }
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 0.36
    master.connect(ctx.destination)
    const noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate),
      data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const source = ctx.createBufferSource()
    source.buffer = noise
    source.loop = true
    filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 475
    water = ctx.createGain()
    water.gain.value = 0.089
    source.connect(filter).connect(water).connect(master)
    source.start()
    wind = ctx.createGain()
    wind.gain.value = 0.07
    wind.connect(master)
    for (const freq of [146.83, 220, 293.66, 369.99]) {
      const o = ctx.createOscillator(),
        amp = ctx.createGain(),
        swell = ctx.createOscillator(),
        depth = ctx.createGain()
      amp.gain.value = 0.32
      depth.gain.value = 0.27
      swell.frequency.value = 0.033 + freq * 0.00025
      swell.connect(depth).connect(amp.gain)
      swell.start()
      o.frequency.value = freq
      o.connect(amp).connect(wind)
      o.start()
    }
    return true
  }
  function update(p, room, away = false) {
    if (ctx?.state !== 'running') return
    const t = ctx.currentTime,
      hub = nearby(p.x, p.z),
      distance = hypot(Math.abs(p.x - hub.x) - 21, p.y - 5, p.z - hub.z - 49),
      fountain = away ? 0 : Math.min(1, 7 / Math.max(1, distance)) ** 2 * (0.91 + 0.09 * sin(t * 3.8)),
      k = away ? 0 : 1 / (1 + hypot(p.x + 177, p.z + 94) / 60)
    water.gain.setTargetAtTime(
      (away ? 0 : 0.08 + 0.72 * k + rain.value * 0.24 + 0.41 * fountain) * (room ? 0.26 : 1),
      t,
      0.27,
    )
    wind.gain.setTargetAtTime(room ? 0.073 : 0.043, t, 0.44)
    filter.frequency.setTargetAtTime(
      425 + rain.value * 1820 + k * 700 + fountain * 3100 + sin(t) * 76,
      t,
      0.48,
    )
  }
  return { toggle, update, pause: () => ctx?.suspend() }
}
