import * as T from 'three'
import { beds } from '../places.js'

// Grass and clover for the raised lawns. One bed's worth of single-triangle blades is made once and shown on the
// nearest lawns only; it sinks into the turf with distance, so nothing pops.
const BLADES = 52000,
  SHOWN = 4,
  FULL = 11,
  GONE = 21

function blades(w, d) {
  let seed = 11
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const at = new Float32Array(BLADES * 9),
    up = new Float32Array(BLADES * 9),
    tone = new Float32Array(BLADES * 9),
    root = new T.Color(),
    tip = new T.Color()
  for (let i = 0; i < BLADES; i++) {
    const clover = i % 420 === 0,
      x = (r() * 2 - 1) * w,
      z = (r() * 2 - 1) * d,
      patch = 0.5 + 0.5 * Math.sin(x * 1.7 + Math.sin(z * 1.3) * 2) * Math.cos(z * 1.1),
      h = (0.028 + r() * 0.045) * (0.7 + patch * 0.6),
      a = r() * 6.283,
      b = clover ? 0.014 : 0.005 + r() * 0.004,
      lean = 0.008 + r() * 0.045,
      way = r() * 6.283,
      k = i * 9
    at.set([x - Math.cos(a) * b, 0, z - Math.sin(a) * b, x + Math.cos(a) * b, 0, z + Math.sin(a) * b, x + Math.cos(way) * lean, h, z + Math.sin(way) * lean], k)
    if (clover) at.set([x - Math.cos(a) * b, h, z - Math.sin(a) * b, x + Math.cos(a) * b, h, z + Math.sin(a) * b, x, h + 0.022, z], k)
    // Lit as the lawn is, from above, with a little turn of its own.
    for (let v = 0; v < 3; v++) up.set([Math.cos(way) * 0.3, 0.95, Math.sin(way) * 0.3], k + v * 3)
    tip.setHSL(0.19 + r() * 0.05, 0.42 + r() * 0.12, 0.2 + patch * 0.07 + r() * 0.05)
    root.copy(tip).multiplyScalar(0.5)
    if (clover) tip.set(0xe9e2d2), root.set(0xc9b9b4)
    root.toArray(tone, k)
    root.toArray(tone, k + 3)
    tip.toArray(tone, k + 6)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(at, 3))
  g.setAttribute('normal', new T.BufferAttribute(up, 3))
  g.setAttribute('color', new T.BufferAttribute(tone, 3))
  return g
}

export function grass(parent, deck) {
  if (!beds.length) return () => {}
  const g = blades(beds[0][2] - 0.08, beds[0][3] - 0.08),
    m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: T.DoubleSide })
  // Both sides of a blade take the light of the lawn, so none turns blue from behind.
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;')
  }
  const lawns = Array.from({ length: SHOWN }, () => {
    const lawn = new T.Mesh(g, m)
    lawn.receiveShadow = true
    lawn.visible = false
    parent.add(lawn)
    return lawn
  })
  const far = ([u, v, w, d], x, z) => Math.hypot(Math.max(0, Math.abs(x - u) - w), Math.max(0, Math.abs(z - v) - d))
  let next = 0
  return (x, z, now) => {
    if (now < next) return
    next = now + 0.1
    const near = beds.map((bed) => [far(bed, x, z), bed]).filter(([a]) => a < GONE).sort((a, b) => a[0] - b[0]).slice(0, SHOWN)
    lawns.forEach((lawn, i) => {
      lawn.visible = !!near[i]
      if (!near[i]) return
      const [away, [u, v, , , top]] = near[i]
      lawn.position.set(u, deck + top - 0.012, v)
      lawn.rotation.y = (Math.round(u + v) & 1) * Math.PI
      lawn.scale.y = Math.max(0.05, 1 - T.MathUtils.smoothstep(away, FULL, GONE))
    })
  }
}
