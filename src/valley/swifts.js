import * as T from 'three'

// A low flock above the arcade. Local x runs from tail to beak. Each primary
// trails the shoulder through the upstroke. One buffer for the whole flock.
export function swifts(camera, scene) {
  const count = 15
  const points = new Float32Array(count * 10 * 9)
  const geometry = new T.BufferGeometry()
  const attribute = new T.BufferAttribute(points, 3).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position', attribute)
  const flock = new T.Mesh(geometry, new T.MeshBasicMaterial({ side: T.DoubleSide, color: 0x473125 }))
  flock.frustumCulled = false
  scene.add(flock)
  const center = new T.Vector3()
  return (visible, time, gentle, night) => {
    flock.visible = visible
    if (!visible) return
    flock.material.color.setHex(night ? 0xffdfaa : 0x37291e)
    const t = gentle ? 0 : time
    const half = Math.tan((camera.fov * Math.PI) / 360)
    let k = 0
    for (let i = 0; i < count; i++) {
      const a = 0.19 * t + i * 0.38,
        depth = 36 + 9 * Math.cos(a) + (i % 4) * 2
      const x = 0.39 + 0.374 * Math.sin(a) + 0.05 * Math.sin(i * 7)
      const y = 0.64 + 0.121 * Math.sin(a * 2 + i * 0.21) + 0.061 * Math.sin(i * 4.7)
      center
        .set(x * depth * half * camera.aspect, y * depth * half, -depth)
        .applyQuaternion(camera.quaternion)
        .add(camera.position)
      const heading = Math.atan2(Math.sin(a), Math.cos(a) * camera.aspect)
      const c = Math.cos(heading),
        s = Math.sin(heading),
        flap = Math.sin(t * 10 + i * 2.71) * (0.18 + 0.46 * Math.max(0, Math.cos(t * 1.8 + i)))
      const scale = Math.min(1, camera.aspect) * (0.61 + 0.18 * Math.cos(i))
      function vertex(x, y, z) {
        points[k++] = center.x + scale * (c * x - s * z)
        points[k++] = center.y + scale * y
        points[k++] = center.z + scale * (s * x + c * z)
      }
      for (const d of [-1, 1]) {
        const wing = flap + d * 0.15 * Math.cos(a)
        vertex(0.53, 0, 0)
        vertex(-0.49, 0.04, 0)
        vertex(0.06, 0.12, d * 0.105)
        vertex(-0.16, 0.04, 0)
        vertex(-0.66, 0.06, d * 0.24)
        vertex(-0.42, 0, 0)
        vertex(0.23, 0.04, 0)
        vertex(0.18, 0.19 + wing * 0.51, d * 0.64)
        vertex(-0.25, 0, 0)
        vertex(-0.25, 0, 0)
        vertex(0.18, 0.19 + wing * 0.51, d * 0.64)
        vertex(-0.13, 0.18 + wing * 0.5, d * 0.59)
        vertex(0.18, 0.19 + wing * 0.51, d * 0.64)
        vertex(-0.43, wing, d * 1.13)
        vertex(-0.13, 0.18 + wing * 0.5, d * 0.59)
      }
    }
    attribute.needsUpdate = true
  }
}
