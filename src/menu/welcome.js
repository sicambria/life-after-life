import * as T from 'three'

// The guest's cup is part of the story scene only. The free visit keeps its own table state.
export function welcomeTable(scene) {
  const cup = new T.Group()
  scene.add(cup)
  cup.position.set(-44.75, 4.78, -31.91)
  const porcelain = new T.MeshStandardMaterial({
    color: 0x1876aa,
    roughness: 0.18,
    metalness: 0.08,
    side: T.DoubleSide,
  })
  const gold = new T.MeshStandardMaterial({ color: 0xffc883, roughness: 0.24, metalness: 0.74 })
  function part(geometry, material, y) {
    const mesh = new T.Mesh(geometry, material)
    mesh.position.y = y
    mesh.castShadow = mesh.receiveShadow = true
    cup.add(mesh)
    return mesh
  }
  function turn(points, mat) {
    part(
      new T.LatheGeometry(
        points.map(([x, y]) => new T.Vector2(x, y)),
        64,
      ),
      mat,
      0,
    )
  }
  turn(
    [
      [0, 0],
      [0.088, 0],
      [0.145, 0.015],
      [0.148, 0.021],
      [0.141, 0.022],
      [0.085, 0.009],
      [0, 0.009],
    ],
    porcelain,
  )
  turn(
    [
      [0.038, 0.009],
      [0.044, 0.011],
      [0.045, 0.022],
      [0.061, 0.027],
      [0.074, 0.051],
      [0.079, 0.085],
      [0.084, 0.118],
      [0.08, 0.12],
      [0.076, 0.088],
      [0.066, 0.052],
      [0.043, 0.032],
      [0, 0.028],
    ],
    porcelain,
  )
  part(new T.TorusGeometry(0.082, 0.0025, 8, 56), gold, 0.119).rotation.x = Math.PI / 2
  part(new T.TorusGeometry(0.145, 0.002, 8, 56), gold, 0.02).rotation.x = Math.PI / 2
  const handle = part(new T.TorusGeometry(0.038, 0.008, 10, 32), porcelain, 0.071)
  handle.position.x = 0.086
  handle.scale.y = 0.85
  part(
    new T.CylinderGeometry(0.079, 0.07, 0.008, 48),
    new T.MeshStandardMaterial({ color: 0xb87a26, roughness: 0.14 }),
    0.101,
  )
  const contact = part(
    new T.CircleGeometry(0.113, 48),
    new T.MeshBasicMaterial({ color: 0x2d1508, transparent: true, opacity: 0.56, depthWrite: false }),
    0.001,
  )
  contact.rotation.x = -Math.PI / 2
  return cup
}
