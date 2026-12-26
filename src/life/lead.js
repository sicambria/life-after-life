// On a first day a small light goes ahead, the same that marks what comes next. It waits at the side where the entrant
// needs to turn, then on the way there, with the sign for doing it just beneath. Following it teaches looking and walking.
// Once both are known it flies to the person or thing it was leading to, and it does not come again.
import * as T from 'three'

const { sin, cos, atan2, hypot, min, exp } = Math
const wrap = (a) => atan2(sin(a), cos(a))
function painted(draw) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  draw(c.getContext('2d'))
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  return map
}
const glow = (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [at, c] of [[0, 'rgba(255,248,226,1)'], [0.13, 'rgba(255,226,158,.95)'], [0.3, 'rgba(255,196,104,.3)'], [1, 'rgba(255,180,80,0)']]) r.addColorStop(at, c)
  g.fillStyle = r
  g.fillRect(0, 0, 128, 128)
}
// A dark key with a pale rim, so it reads on a bright wall and a dark one.
const key = (draw) => (g) => {
  g.beginPath()
  g.roundRect(16, 16, 96, 96, 22)
  g.fillStyle = 'rgba(9,16,20,.74)'
  g.fill()
  g.lineWidth = 3.5
  g.strokeStyle = g.fillStyle = '#f6e2b4'
  g.stroke()
  draw(g)
}
// Walking follows where the key lies, not what is printed on it: on a French keyboard that key says Z.
let row = ['W', 'A', 'S', 'D', 'Q']
navigator.keyboard?.getLayoutMap?.().then((m) => (row = row.map((k) => m.get('Key' + k)?.toUpperCase() || k)), () => {})
if (!navigator.keyboard && /^fr\b(?!-C[AH])/i.test(navigator.language)) row = ['Z', 'Q', 'S', 'D', 'A']
/** A line about keys, with the letters this keyboard prints on them. */
export const printed = (line) => line.replace(/\bQ\b/g, row[4]).replace('W A S D', row.slice(0, 4).join(' '))
const letter = key((g) => {
  g.font = '600 56px system-ui, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(row[0], 64, 67)
})
const turnSign = key((g) => {
  g.lineWidth = 6
  g.lineCap = g.lineJoin = 'round'
  g.beginPath()
  g.moveTo(34, 64), g.lineTo(94, 64)
  g.moveTo(47, 50), g.lineTo(33, 64), g.lineTo(47, 78)
  g.moveTo(81, 50), g.lineTo(95, 64), g.lineTo(81, 78)
  g.stroke()
})

/** `keyed`: there is a keyboard to name. `gentle`: it does not sway. */
export function lead(scene, keyed, gentle) {
  const maps = [painted(glow), painted(turnSign), painted(letter)],
    [light, turning, walking] = maps.map((map, i) => {
      const s = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false, toneMapped: false }))
      s.scale.setScalar(i ? 0.17 : 0.27)
      s.renderOrder = 20 + i
      scene.add(s)
      return s
    }),
    at = new T.Vector3(),
    to = new T.Vector3()
  let age = 0,
    home = 0,
    placed = false
  return {
    /** `known`: { walk, look }. Returns false once it has arrived. */
    update(eye, yaw, dt, goal, known, over) {
      age += dt
      const dx = goal.x - eye.x,
        dz = goal.z - eye.z,
        off = wrap(atan2(-dx, -dz) - yaw), // how far round it lies from where one looks
        near = hypot(dx, dz) < 1.5
      if (over || near || (known.walk && (known.look || Math.abs(off) < 0.3) && age > 3)) home += dt
      if (home) to.copy(goal)
      else {
        const a = yaw + T.MathUtils.clamp(off, -0.3, 0.44) - 0.13 // beside it, never on somebody
        to.set(eye.x - sin(a) * 2, eye.y - 0.16 + (gentle ? 0 : 0.03 * sin(age * 1.7)), eye.z - cos(a) * 2)
      }
      if (!placed) at.copy(to), (placed = true)
      at.lerp(to, 1 - exp(-dt * (home ? 3 : 4.5)))
      const show = min(1, age / 1.2) * (1 - min(1, home / 1.4)),
        sign = home ? null : Math.abs(off) > 0.45 ? turning : keyed && !known.walk ? walking : null
      light.position.copy(at)
      light.material.opacity = show
      for (const s of [turning, walking]) {
        s.position.set(at.x, at.y - 0.19, at.z)
        s.material.opacity += ((s === sign ? show : 0) - s.material.opacity) * min(1, dt * 6)
      }
      if (home < 1.4) return true
      this.dispose()
      return false
    },
    dispose() {
      for (const s of [light, turning, walking]) s.removeFromParent(), s.material.map.dispose(), s.material.dispose()
    },
  }
}
