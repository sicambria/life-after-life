import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { paint } from '../base.js'

// Garden seats of oiled wood, weathered where people lean and sit. Origin on the ground, front toward +z.
let oak
const timber = () =>
  (oak ??= (() => {
    let seed = 7
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    const grain = (c, W, H, ground, ink) => {
      c.fillStyle = ground
      c.fillRect(0, 0, W, H)
      for (let i = 0; i < 420; i++) {
        const y = r() * H,
          x = r() * W,
          l = W * (0.15 + r() * 0.7),
          bend = (r() - 0.5) * 7
        c.strokeStyle = ink(r())
        c.lineWidth = 0.5 + r() * 1.7
        for (const o of [0, -W]) {
          c.beginPath()
          c.moveTo(x + o, y)
          c.bezierCurveTo(x + o + l * 0.3, y + bend, x + o + l * 0.7, y - bend, x + o + l, y)
          c.stroke()
        }
      }
    }
    const map = paint(512, 256, (c, W = 512, H = 256) => grain(c, W, H, '#9a7350', (k) => (k > 0.6 ? `rgba(214,178,132,${0.1 + k * 0.16})` : `rgba(66,42,24,${0.1 + k * 0.4})`))),
      bump = paint(512, 256, (c, W = 512, H = 256) => grain(c, W, H, '#999', (k) => `rgba(${k > 0.5 ? '230,230,230' : '30,30,30'},.35)`))
    bump.colorSpace = T.NoColorSpace
    for (const m of [map, bump]) (m.wrapS = m.wrapT = T.RepeatWrapping), (m.anisotropy = 8)
    return new T.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 1.2, roughness: 0.74, vertexColors: true })
  })())

const shades = {}
const beneath = (w) =>
  (shades[w] ??= new T.MeshBasicMaterial({ color: 0x120c08, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, map: paint(192, 96, (c) => {
    const d = c.createImageData(192, 96), h = w / 2 - 0.035, feet = [-h, h, ...(w > 1.2 ? [0] : [])]
    const soft = (q) => 1 / (1 + Math.exp(-q))
    for (let i = 0; i < 192 * 96; i++) {
      const x = (((i % 192) + 0.5) / 192 - 0.5) * (w + 0.9), z = ((Math.floor(i / 192) + 0.5) / 96 - 0.5) * 1.5
      // Under the seat, fading out past its edges; then the feet.
      let a = 0.66 * soft((w / 2 + 0.03 - Math.abs(x)) / 0.075) * soft((0.31 - Math.abs(z)) / 0.075)
      for (const f of feet) for (const b of [-0.215, 0.235]) a = 1 - (1 - a) * (1 - 0.75 * Math.exp(-(((x - f) / 0.075) ** 2) - ((z - b) / 0.075) ** 2))
      const edge = Math.min(1, (w / 2 + 0.45 - Math.abs(x)) / 0.12) * Math.min(1, (0.75 - Math.abs(z)) / 0.12)
      d.data.set([255, 255, 255, 255 * a * edge], i * 4)
    }
    c.putImageData(d, 0, 0)
  }) }))

/** One seat `w` metres wide: 1.7 for a bench, 0.66 for a chair. */
export function gardenSeat(w) {
  const parts = []
  // Each board has its own stretch of grain, running along its length, and its own shade.
  const board = (x, y, z, a, b, c, { tilt = 0, worn = 0 } = {}) => {
    const g = new RoundedBoxGeometry(a, b, c, 2, Math.min(a, b, c) * 0.24),
      p = g.attributes.position,
      uv = g.attributes.uv,
      n = parts.length,
      long = a >= b && a >= c ? 0 : b >= c ? 1 : 2,
      shade = 0.84 + ((n * 37) % 11) * 0.026,
      tone = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) {
      const at = [p.getX(i), p.getY(i), p.getZ(i)],
        along = at[long],
        across = at[(long + 1) % 3] + at[(long + 2) % 3],
        k = shade * (1 + worn * Math.exp(-((along / (a * 0.3)) ** 2)))
      uv.setXY(i, along * 0.9 + n * 0.37, across * 1.6 + n * 0.23)
      tone.set([k, k * 0.985, k * 0.96], i * 3)
    }
    g.setAttribute('color', new T.BufferAttribute(tone, 3))
    parts.push(g.rotateX(tilt).translate(x, y, z))
  }
  const h = w / 2,
    lean = -0.2
  for (const s of [-1, 1]) {
    board(s * (h - 0.035), 0.315, 0.235, 0.062, 0.63, 0.062)
    board(s * (h - 0.035), 0.225, -0.215, 0.062, 0.45, 0.07)
    board(s * (h - 0.035), 0.655, -0.28, 0.062, 0.5, 0.06, { tilt: lean })
    board(s * (h - 0.035), 0.648, 0.01, 0.088, 0.034, 0.58, { worn: 0.1 })
    board(s * (h - 0.035), 0.375, 0.01, 0.04, 0.07, 0.42)
    board(s * (h - 0.035), 0.14, 0.01, 0.034, 0.045, 0.42)
  }
  if (w > 1.2) board(0, 0.2, -0.205, 0.062, 0.4, 0.06), board(0, 0.2, 0.225, 0.062, 0.4, 0.06)
  board(0, 0.375, 0.236, w - 0.13, 0.07, 0.03)
  board(0, 0.14, 0.01, w - 0.09, 0.045, 0.034)
  for (let i = 0; i < 6; i++) board(0, 0.428 - 0.006 * Math.sin((i / 5) * Math.PI) - (5 - i) * 0.003, 0.236 - i * 0.084, w - 0.075, 0.024, 0.074, { worn: 0.16 })
  // The back leans a little; its rails hold upright slats.
  const back = (y) => -0.235 - (y - 0.46) * Math.tan(-lean)
  board(0, 0.875, back(0.875), w - 0.05, 0.085, 0.034, { tilt: lean, worn: 0.12 })
  board(0, 0.51, back(0.51), w - 0.11, 0.055, 0.03, { tilt: lean })
  const slats = Math.round((w - 0.12) / 0.105)
  for (let i = 0; i < slats; i++) board((i - (slats - 1) / 2) * ((w - 0.16) / slats), 0.69, back(0.69), 0.058, 0.31, 0.016, { tilt: lean })
  const seat = new T.Mesh(mergeGeometries(parts), timber())
  seat.castShadow = seat.receiveShadow = true
  // What the seat keeps from the light of the sky: soft beneath it, closer and darker round each foot.
  const ground = new T.Mesh(new T.PlaneGeometry(w + 0.9, 1.5).rotateX(-Math.PI / 2), beneath(w))
  ground.position.set(0, 0.045, 0) // just over the paving, as under the people (lights.js)
  ground.renderOrder = 1
  seat.add(ground)
  return seat
}
