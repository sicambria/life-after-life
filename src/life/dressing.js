import * as T from 'three'
import { keepsake } from './keepsakes.js'
import { supper } from './forms.js'
import { bird } from './farther.js'

// What is laid out or moves in the places of the valley (after.js), once they stand.
/** One petal: narrow where it grew, wide and a little notched at its edge, cupped, and paler toward the foot. */
function petal(size) {
  const g = new T.PlaneGeometry(1, 1, 6, 8), p = g.attributes.position, hue = new Float32Array(p.count * 3), foot = new T.Color(0xdfeaff), edge = new T.Color(0x3f74ea), c = new T.Color()
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2, v = p.getY(i) + 0.5, wide = 0.42 * Math.sin(Math.PI * Math.min(1, 0.06 + v * 0.8)) ** 0.8
    p.setXYZ(i, u * wide * size * 1.5, (v - 0.08 * v * Math.max(0, 1 - 3 * Math.abs(u)) - 0.16 * v * u * u) * size * 1.5, size * (0.34 * u * u * wide + 0.3 * v * v))
    c.lerpColors(foot, edge, Math.min(1, v * 1.25)).toArray(hue, i * 3)
  }
  g.setAttribute('color', new T.BufferAttribute(hue, 3)), g.computeVertexNormals()
  return g
}
/** Blue petals that come down slowly and melt before they reach the floor. */
export function petals(scene, [w, h, d] = [5, 2.5, 4], z = 0) {
  const n = w > 6 ? 260 : 240,
    m = new T.InstancedMesh(petal(w > 6 ? 0.06 : 0.05), new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.92, side: T.DoubleSide }), n),
    at = new T.Object3D(),
    born = performance.now()
  m.frustumCulled = false
  m.onBeforeRender = (_, __, camera) => {
    const s = (performance.now() - born) / 1000
    for (let i = 0; i < n; i++) {
      const f = i * 12.9898, fall = (s * (0.05 + (i % 5) * 0.008) + (i * 0.618) % 1) % 1, late = Math.min(1, Math.max(0, s - (i % 9) * 0.5))
      at.position.set(((i * 0.377) % 1) * w - w / 2 + 0.16 * Math.sin(s * 0.7 + f), h - fall * (h - 0.2), ((i * 0.739) % 1) * d - d / 2 + z + 0.12 * Math.cos(s * 0.6 + f))
      at.rotation.set(s * 0.6 + f, s * 0.4 + f, f)
      // None right in front of the eye, where it would be a streak and not a petal.
      at.scale.setScalar(late * Math.min(1, fall * 8) * Math.min(1, (1 - fall) * 3) * Math.min(1, Math.max(0, at.position.distanceTo(camera.position) - 0.7)))
      at.updateMatrix()
      m.setMatrixAt(i, at.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  }
  scene.add(m)
}
/** The bird one thought of has got here first, and goes round overhead. */
export function visitor(set, [colour, x, y, z], gentle) {
  const b = bird(colour), born = performance.now()
  b.traverse((m) => {
    m.onBeforeRender = () => {
      const t = (performance.now() - born) / 1000, a = t * (gentle ? 0.25 : 0.8)
      b.position.set(x + 0.55 * Math.cos(a), y + 0.06 * Math.sin(t * 1.3), z + 0.55 * Math.sin(a))
      b.rotation.y = -a
      b.userData.fly(gentle ? 0 : t)
    }
  })
  b.position.set(x, y, z)
  set.scene.add(b)
}
/** Every evening that has been looked at leaves the hall a little lighter. */
export function hall(set, seen) {
  for (const th of set.things) if (seen.has(+th.id[1])) th.seen = true
  set.hemi.intensity *= 1 + seen.size * 0.9
  for (const l of set.lamps) l.intensity *= 1 + seen.size * 0.35
}
/** Bread, cups and plates, in the middle of being used. */
export function table(set) {
  for (const [make, x, z, turn] of [['supper', -1.18, -0.82, 2.6], ['cup', -0.92, -0.86, 1], ['supper', -1.42, -0.5, 1.2], ['supper', 0.9, -0.84, 3.4], ['cup', 1.12, -0.6, 2.4], ['supper', 1.4, -0.5, 4.6], ['cup', -1.36, -0.24, 0.4]]) {
    const it = make === 'supper' ? supper() : keepsake(make, {})
    it.position.set(x, 0.8 - new T.Box3().setFromObject(it).min.y, z)
    it.rotation.y = turn
    set.scene.add(it)
  }
}
