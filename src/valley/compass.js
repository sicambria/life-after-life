import { t } from '../shared/locale.js'
import { wrap } from './living.js'

export function compass(hubs, roads) {
  const panel = document.createElement('div')
  panel.id = 'compass'
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 280
  canvas.setAttribute('aria-hidden', 'true')
  const goal = document.createElement('span')
  panel.append(canvas, goal)
  document.querySelector('#hud').append(panel)
  const c = canvas.getContext('2d')
  return (p, yaw, visible, bearing, inside) => {
    panel.hidden = !visible
    if (!visible) return
    const task = bearing
      ? t('Reach ') + t(bearing.name)
      : t(p.y < 0 ? 'Space · Rise to the surface' : inside ? 'E · Use the table' : 'M · Choose a destination')
    if (goal.textContent !== task) goal.textContent = task
    c.setTransform(1, 0, 0, 1, 140, 140)
    c.clearRect(-140, -140, 280, 280)
    const scale = Math.min(
      0.35,
      108 / Math.max(1, Math.hypot(wrap((bearing?.x ?? 0) - p.x), wrap((bearing?.z ?? 0) - p.z))),
    )
    const point = (x, z) => [wrap(x - p.x) * scale, wrap(z - p.z) * scale]
    c.strokeStyle = '#aacbc6'
    c.lineWidth = 3
    for (const r of roads) {
      const [x, z] = point(r.x, r.z)
      c.beginPath()
      c.moveTo(x, z)
      c.lineTo(x + r.s * r.length * scale, z + r.c * r.length * scale)
      c.stroke()
    }
    for (const h of hubs) {
      c.fillStyle = h === bearing ? '#ffd175' : '#a4ded4'
      c.beginPath()
      c.arc(...point(h.x, h.z), h === bearing ? 14 : 7, 0, 7)
      c.fill()
    }
    c.fillStyle = '#fff'
    c.font = 'bold 22px system-ui'
    c.textAlign = 'center'
    c.fillText(t('N'), 0, -106)
    c.rotate(-yaw)
    c.beginPath()
    c.moveTo(0, -19)
    c.lineTo(13, 14)
    c.lineTo(0, 9)
    c.lineTo(-13, 14)
    c.fill()
  }
}
