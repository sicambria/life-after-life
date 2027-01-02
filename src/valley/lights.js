import * as T from 'three'
import { paint } from '../base.js'
import { gardenSeat } from './benches.js'
import { grass } from './grass.js'
import { doorway } from './doorway.js'
import { figure, loadCast } from '../shared/figure.js'
import { MANNERS } from '../life/manners.js'
import { speech } from '../learn/conversation.js'
import { willow } from '../life/outdoors.js'
import { beds } from '../places.js'

// The glow behind a person is a flat card, so a raised lawn beside them would cut it along a straight line.
// Near one, the glow fades out before it reaches the grass. Everywhere else it stays as it is.
function clearing(aura) {
  const lawn = { value: new T.Vector2() } // how near, and the top of the lawn up the card
  const behind = aura.material.onBeforeCompile
  aura.material.onBeforeCompile = (s) => {
    behind(s)
    s.uniforms.lawn = lawn
    s.fragmentShader =
      'uniform vec2 lawn;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
 diffuseColor.a*=mix(1.,smoothstep(lawn.y,lawn.y+.24,vMapUv.y)*smoothstep(1.,.5,2.*distance(vMapUv,vec2(.5))),lawn.x);`,
      )
  }
  return (x, z) => {
    lawn.value.x = 0
    for (const [u, v, w, d, top] of beds) {
      const near = T.MathUtils.smoothstep(1.4 - Math.hypot(Math.max(0, Math.abs(x - u) - w), Math.max(0, Math.abs(z - v) - d)), 0, 0.7)
      if (near > lawn.value.x) lawn.value.set(near, (top - aura.position.y) / aura.scale.y + 0.52)
    }
  }
}

// [INVENTED] The hand and lantern answer together, even in silence.
export function lights(scene, compile = () => {}) {
  const root = new T.Group()
  scene.add(root)
  root.visible = false
  function mesh(parent, geo, mat, x, y, z) {
    const m = new T.Mesh(geo, mat)
    m.position.set(x, y, z)
    parent.add(m)
    return m
  }
  const gold = new T.MeshStandardMaterial({
    color: 0xffd487,
    metalness: 0.65,
    roughness: 0.26,
    emissive: 0x744119,
  })
  const glow = new T.MeshBasicMaterial({ color: new T.Color(3, 1.9, 0.78) })
  const sphere = new T.SphereGeometry(1, 32, 20)
  function oval(parent, mat, x, y, z, w, h, d) {
    const m = mesh(parent, sphere, mat, x, y, z)
    m.scale.set(w, h, d)
    return m
  }
  const ring = (parent, r, y, mat = gold) => mesh(parent, new T.TorusGeometry(r, 0.008, 8, 64), mat, 0, y, 0)
  function spirit(color) {
    const actor = new T.Group()
    root.add(actor)
    const silk = new T.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.44,
      side: T.DoubleSide,
    })
    const robe = new T.LatheGeometry(
      [
        [0.01, 0.09],
        [0.43, 0.08],
        [0.4, 0.16],
        [0.27, 0.58],
        [0.17, 1],
        [0.22, 1.27],
        [0.19, 1.38],
        [0.07, 1.46],
        [0.05, 1.53],
      ].map(([r, h]) => new T.Vector2(r, h)),
      72,
    )
    for (let i = 0; i < robe.attributes.position.count; i++) {
      const a = robe.attributes.position,
        x = a.getX(i),
        z = a.getZ(i)
      const k = 1 + 0.09 * Math.sin(Math.atan2(x, z) * 14)
      a.setX(i, x * k)
      a.setZ(i, z * k * 0.76)
    }
    robe.computeVertexNormals()
    mesh(actor, robe, silk, 0, 0, 0)
    oval(actor, glow, 0, 1.61, 0, 0.116, 0.156, 0.118)
    // A face that can be met: eyes, brow and a quiet mouth on the light.
    const ink = new T.MeshBasicMaterial({ color: 0x5a3a2a })
    for (const side of [-1, 1]) {
      oval(actor, ink, side * 0.043, 1.635, 0.104, 0.014, 0.017, 0.008)
      oval(actor, ink, side * 0.045, 1.672, 0.1, 0.028, 0.005, 0.006).rotation.z = -side * 0.1
    }
    oval(actor, ink, 0, 1.556, 0.103, 0.03, 0.006, 0.006)
    oval(actor, glow, 0, 1.6, 0.118, 0.014, 0.03, 0.016)
    oval(actor, silk, 0, 1.675, -0.03, 0.124, 0.125, 0.125)
    for (const r of [0.247, 0.29]) ring(actor, r, 1.61, r < 0.25 ? glow : gold).position.z = -0.17
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const plume = oval(
          actor,
          i % 2 ? gold : silk,
          side * (0.23 + i * 0.047),
          1.3 - i * 0.066,
          -0.16,
          0.068,
          0.57 - i * 0.029,
          0.04,
        )
        plume.rotation.z = -side * (0.34 + i * 0.137)
      }
      const arm = new T.Group()
      arm.position.set(side * 0.19, 1.32, 0)
      actor.add(arm)
      oval(arm, silk, 0, -0.22, 0, 0.083, 0.28, 0.085)
      oval(arm, glow, 0, -0.51, 0, 0.052, 0.093, 0.047)
      arm.rotation.x = -0.55
      arm.rotation.z = side * 0.24
      if (side === 1) {
        actor.hand = arm
        actor.lamp = oval(arm, glow, 0, -0.68, 0, 0.055, 0.055, 0.055)
        for (let j = 0; j < 3; j++) ring(arm, 0.108, -0.68).rotation.y = (j * Math.PI) / 3
      }
    }
    return actor
  }
  const lia = spirit(0x4dbab4),
    jo = spirit(0xcf7954),
    friend = spirit(0x9987d9)
  // Keep a quiet outline under Gentle, with no dependence on sound.
  const halo = paint(96, 96, (c) => {
    const g = c.createRadialGradient(48, 48, 0, 48, 48, 48)
    g.addColorStop(0, '#fff8cf')
    g.addColorStop(0.32, '#ffcf6d72')
    g.addColorStop(1, '#ffe78300')
    c.fillStyle = g
    c.fillRect(0, 0, 96, 96)
  })
  // The lantern in a guide's hand: light that thins out evenly and has no edge, and the round of the glass, seen by its rim
  // and by two reflections. Both face whoever looks, as a globe does from every side.
  const shine = paint(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
      for (let i = 0; i <= 16; i++) g.addColorStop(i / 16, `rgba(255,${Math.round(214 - 70 * (i / 16))},${Math.round(140 - 90 * (i / 16))},${(0.62 * (1 - i / 16) ** 3).toFixed(3)})`)
      c.fillStyle = g
      c.fillRect(0, 0, 128, 128)
    }),
    pane = paint(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 62)
      for (const [at, colour] of [[0, '255,190,110,.05'], [0.62, '255,200,130,.1'], [0.84, '255,222,170,.3'], [0.94, '255,240,214,.85'], [0.975, '120,92,60,.8'], [1, '60,44,30,0']]) g.addColorStop(at, `rgba(${colour})`)
      c.fillStyle = g
      c.fillRect(0, 0, 128, 128)
      c.filter = 'blur(2px)'
      c.lineCap = 'round'
      for (const [r, a, b, w, k] of [[46, 3.5, 4.3, 7, 0.9], [48, 0.5, 0.9, 4, 0.55]]) (c.strokeStyle = `rgba(255,252,240,${k})`), (c.lineWidth = w), c.beginPath(), c.arc(64, 64, r, a, b), c.stroke()
    })
  for (const actor of [lia, jo, friend]) {
    const flame = new T.Sprite(
      new T.SpriteMaterial({ map: halo, transparent: true, blending: T.AdditiveBlending, depthWrite: false }),
    )
    flame.scale.setScalar(6)
    actor.lamp.add(flame)
    const aura = flame.clone()
    aura.position.y = 1.58
    aura.scale.setScalar(0.96)
    actor.add(aura)
  }
  // The same three people with bodies, faces and voices, once their files are in. The light figures above
  // stay as the fallback when the cast folder is missing. Lia is the guide met at the gateway (prologue.js).
  // The third guide wears a face that no life uses.
  const FACES = ['Medical_Female_01', 'Male_Adult_18', 'Male_Adult_07'],
    NAMES = ['Lia', 'Jo', ''],
    CUP = new T.Vector3(-44.8, 4.8, -31.55),
    GIVING = ['received', 'declined', 'hold', 'service', 'tree']
  const people = []
  // The valley draws its shadows once, before anybody walks there. So each guide brings their own: legs, back and head laid
  // along the ground, away from the sun, sharp at the shoes and soft farther out.
  const laid = paint(128, 512, (c) => {
    const part = (blur, alpha, draw) => ((c.filter = `blur(${blur}px)`), (c.fillStyle = `rgba(12,9,14,${alpha})`), c.beginPath(), draw(), c.fill())
    for (const x of [49, 79]) part(4, 1, () => c.roundRect(x - 11, 5, 22, 70, 8))
    for (const x of [51, 77]) part(6, 0.95, () => c.roundRect(x - 12, 34, 24, 190, 9))
    part(9, 0.9, () => c.roundRect(36, 190, 56, 190, 20))
    part(13, 0.6, () => c.ellipse(64, 420, 15, 30, 0, 0, 7))
    c.filter = 'none'
    c.globalCompositeOperation = 'destination-in'
    const g = c.createLinearGradient(0, 0, 0, 512)
    for (const [at, a] of [[0, 1], [0.3, 1], [0.7, 0.75], [1, 0]]) g.addColorStop(at, `rgba(0,0,0,${a})`)
    c.fillStyle = g
    c.fillRect(0, 0, 128, 512)
  })
  let sun = null
  const long = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), // the feet are at its near edge
    fall = new T.Vector3()
  let asked = false,
    before = 0
  const spot = new T.Vector3()
  // Called from the story menu, so a signal is answered at once and never waits for a file.
  function meet() {
    if (asked) return
    asked = true
    loadCast(FACES)
      .then(() => {
        for (const [i, actor] of [lia, jo, friend].entries()) {
          for (const part of actor.children) part.visible = false
          const person = figure({ face: FACES[i], spirit: true, evening: true, floor: 4, manner: MANNERS[NAMES[i]] })
          person.ground.position.y = 0.04 // just over the floor of the Chambers; higher, it would lie over the shoes and beside the feet
          const shadow = mesh(actor, long, new T.MeshBasicMaterial({ map: laid, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }), 0, 0.045, 0)
          shadow.renderOrder = 1
          const clear = clearing(person.root.children.find((o) => o.isSprite))
          actor.add(person.root)
          const lantern = new T.Group()
          for (let j = 0; j < 3; j++) ring(lantern, 0.1, 0).rotation.y = (j * Math.PI) / 3
          ring(lantern, 0.042, 0.144) // the ring it is carried by; its top lies in the fingers
          const flame = oval(lantern, glow, 0, -0.012, 0, 0.02, 0.036, 0.02)
          for (const y of [-0.1, 0.1]) oval(lantern, gold, 0, y, 0, 0.036, 0.014, 0.036)
          const glass = new T.Sprite(new T.SpriteMaterial({ map: pane, transparent: true, depthWrite: false }))
          glass.scale.setScalar(0.19)
          glass.renderOrder = 2
          lantern.add(glass)
          const light = new T.Sprite(new T.SpriteMaterial({ map: shine, transparent: true, blending: T.AdditiveBlending, depthWrite: false }))
          light.scale.setScalar(0.5)
          light.renderOrder = 3
          lantern.add(light)
          actor.add(lantern)
          person.update(0, null, 0.016)
          people[i] = { person, shadow, clear, lantern, flame, light, grasp: person.grips(), last: '' }
        }
      })
      .then(compile)
      .catch(() => {})
  }
  // An open light passage, then the same motif as a memory aperture.
  const gateway = new T.Group(),
    gallery = new T.Group()
  root.add(gateway, gallery)
  for (let i = 0; i < 7; i++) {
    const r = ring(gateway, 1.92 + i * 0.09, 1.66, i % 3 ? gold : glow)
    r.position.z = i * 1.9
  }
  gateway.position.set(-45, 4, -22)
  gallery.position.set(0, 4, -36)
  for (let i = -1; i <= 1; i++) {
    const frame = new T.Group()
    gallery.add(frame)
    frame.position.set(i * 3, 2.18, Math.abs(i) * 1.1)
    frame.rotation.y = -i * 0.57
    for (const r of [1.32, 1.38, 1.48]) ring(frame, r, 0, r === 1.38 ? glow : gold)
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6
      const petal = oval(frame, gold, Math.sin(a) * 1.4, Math.cos(a) * 1.4, 0, 0.047, 0.13, 0.036)
      petal.rotation.z = -a
    }
    const symbol = oval(frame, [lia, jo, friend][i + 1].children[0].material, 0, 0, 0, 0.23, 0.23, 0.23)
    symbol.scale.y = i === 0 ? 0.55 : 0.23
    for (let j = 0; j < 3; j++) ring(frame, 0.5 + j * 0.17, 0, glow).rotation.y = (i + j) * 0.55
  }
  const seats = [
    [-20, 58, 0],
    [-20, 39, Math.PI],
    [-35, 2, 0],
    [42, 25, -1.57],
    [-19, 17, 0],
  ]
  for (const [x, z, a] of seats) {
    const seat = new T.Group()
    root.add(seat)
    seat.position.set(x, 4, z)
    seat.rotation.y = a + Math.PI
    // A bench by the water and on the way. By the sapling stand two chairs, one of them free; in the gallery, the other chair.
    const single = x === -35 || x === 42
    seat.add(gardenSeat(single ? 0.68 : 1.7))
    if (x === -35) {
      const second = gardenSeat(0.68)
      second.position.set(1.02, 0, 0.12)
      second.rotation.y = -0.26
      seat.add(second)
    }
  }
  // SLICE W. A rooted willow in a planter at the edge of the orchard.
  const tree = new T.Group()
  root.add(tree)
  tree.position.set(-35.3, 4, -7.4)
  const wood = new T.MeshStandardMaterial({ color: 0x5a4636, roughness: 0.95 })
  const leaves = new T.MeshStandardMaterial({ map: willow(), alphaTest: 0.4, side: T.DoubleSide, roughness: 0.8 })
  const pot = [[0, 0], [0.3, 0], [0.33, 0.03], [0.44, 0.4], [0.49, 0.41], [0.5, 0.52], [0.485, 0.535], [0.44, 0.525], [0.43, 0.44]].map(([r, y]) => new T.Vector2(r, y))
  mesh(tree, new T.LatheGeometry(pot, 40), new T.MeshStandardMaterial({ color: 0xa8583a, roughness: 0.92, side: T.DoubleSide }), 0, 0, 0)
  mesh(tree, new T.CircleGeometry(0.44, 32), new T.MeshStandardMaterial({ color: 0x2c1f17, roughness: 1 }), 0, 0.46, 0).rotation.x = -Math.PI / 2
  mesh(tree, new T.CylinderGeometry(0.03, 0.056, 0.66, 9), wood, 0.02, 0.76, 0.03).rotation.set(0.05, 0, -0.03)
  // A spray hangs from its twig: the foot of the card is where it is held.
  const spray = new T.PlaneGeometry(0.42, 0.5).translate(0, 0.24, 0)
  const branch = new T.Group()
  tree.add(branch)
  branch.position.y = 1.14
  for (let i = 0; i < 9; i++) {
    const limb = i === 0 ? branch : tree
    const a = i * 2.4
    const curve = new T.CatmullRomCurve3([
      new T.Vector3(0, i ? 0.43 : 0, 0),
      new T.Vector3(0.04, i ? 1.2 : 0.17, 0.09),
      new T.Vector3(0.56 * Math.cos(a), i ? 1.6 + i * 0.084 : 0.26, 0.55 * Math.sin(a) + 0.12),
      new T.Vector3(0.94 * Math.cos(a), i ? 1.91 + i * 0.11 : 0.31, 0.84 * Math.sin(a) + 0.28),
    ])
    // A twig narrows toward its end.
    const twig = new T.TubeGeometry(curve, 16, i ? 0.024 : 0.026, 6),
      from = twig.attributes.position,
      v = new T.Vector3()
    for (let n = 0; n < from.count; n++) {
      const t = Math.floor(n / 7) / 16,
        c = curve.getPointAt(t)
      v.fromBufferAttribute(from, n).sub(c).multiplyScalar(1 - 0.85 * t).add(c)
      from.setXYZ(n, v.x, v.y, v.z)
    }
    mesh(limb, twig, wood, 0, 0, 0)
    const hung = new T.InstancedMesh(spray, leaves, 15),
      at = new T.Object3D(),
      tone = new T.Color()
    for (let j = 0; j < 15; j++) {
      const out = a + Math.sin(j * 2.4) * 1.5
      curve.getPoint(0.42 + j * 0.0414, at.position)
      // Outward and then down, the more so toward the tip.
      at.rotation.set(1.55 + j * 0.075 + 0.45 * Math.sin(j * 5.1), Math.PI / 2 - out, 0.6 * Math.sin(j * 2.9 + i), 'YXZ')
      at.scale.setScalar(0.72 + 0.34 * Math.abs(Math.sin(j * 3.7 + i)))
      at.updateMatrix()
      hung.setMatrixAt(j, at.matrix)
      hung.setColorAt(j, tone.setScalar(0.8 + 0.45 * Math.abs(Math.sin(j * 1.9 + i * 2.3))))
    }
    limb.add(hung)
  }
  const knot = ring(branch, 0.065, 0.24, glow)
  knot.position.set(0.51, 0.24, 0.12)
  knot.rotation.y = Math.PI / 2
  const path = new T.InstancedMesh(new T.OctahedronGeometry(), glow, 100)
  path.frustumCulled = false
  root.add(path)
  const mark = ring(root, 0.49, 0, glow)
  mark.rotation.x = Math.PI / 2
  const pose = new T.Object3D()
  function trail(nodes) {
    path.count = 0
    for (let i = 1; i < nodes.length && path.count < 100; i++) {
      const [x, z] = nodes[i]
      pose.position.set(x, 4.15, z)
      pose.scale.set(0.045, 0.082, 0.045)
      pose.updateMatrix()
      path.setMatrixAt(path.count++, pose.matrix)
    }
    path.instanceMatrix.needsUpdate = true
  }
  const turf = grass(root, 4)
  function update(p, goal, cast, answer, held, stage) {
    turf(p.x, p.z, performance.now() / 1000)
    if (!asked) meet()
    const now = performance.now(),
      dt = Math.min(0.06, (now - before) / 1000)
    before = now
    gateway.visible = stage === 'above' || stage === 'shore'
    gallery.visible = ['past', 'review', 'ring', 'inside', 'watch'].includes(stage)
    root.visible = true
    mark.visible = !!goal
    if (goal) mark.position.set(goal[0], 4.065, goal[1])
    for (const [i, actor] of [lia, jo, friend].entries()) {
      const at = cast[i]
      actor.visible = !!at
      if (!at) continue
      actor.position.set(at[0], 4, at[1])
      actor.rotation.y = Math.atan2(p.x - at[0], p.z - at[1])
      const raised = answer === i
      actor.hand.rotation.x = raised ? -2.26 : -0.55
      actor.lamp.scale.setScalar(raised ? 0.124 : 0.055)
      const one = people[i]
      if (!one) continue
      one.clear(at[0], at[1])
      if ((sun ??= scene.children.find((o) => o.isDirectionalLight))) {
        fall.subVectors(sun.target.position, sun.position).normalize()
        const flat = Math.hypot(fall.x, fall.z),
          reach = T.MathUtils.clamp((1.7 * flat) / Math.max(0.05, -fall.y), 1.1, 3.2)
        one.shadow.rotation.y = Math.atan2(fall.x, fall.z) - actor.rotation.y
        one.shadow.scale.set(0.95, 1, reach)
        // It begins under the heels.
        one.shadow.position.set(-Math.sin(one.shadow.rotation.y) * 0.1, 0.045, 0.05 - Math.cos(one.shadow.rotation.y) * 0.1)
        one.shadow.material.opacity = 0.92
      }
      const speaking = NAMES[i] && speech.actor === NAMES[i] && speech.at() != null
      if (speaking && one.last !== speech.text) one.person.speak((one.last = speech.text), speech.at)
      if (!speaking) {
        one.last = ''
        // Jo answers with a nod, as the words say; Lia and the friend raise a hand.
        if (i === 1 && raised && !one.nodded) one.person.nod()
        one.nodded = raised
        one.person.gesture(raised && i !== 1 ? 'wave' : 'rest')
      }
      // The cup is offered, and so is a place at the sapling, with the hand that carries no light.
      // Once the cup is taken, Lia lays one hand over the wrist that holds the light; after the sip they rest, and she stands on the other leg.
      if (one.stage !== stage) (one.stage = stage), (one.since = now)
      const t = (now - one.since) / 1000,
        table = !i && ['sip', 'memento', 'warmed'].includes(stage)
      if (table) one.person.hands(stage === 'warmed' && t > 3.5 ? '' : 'before', stage === 'warmed' ? -1 : 1)
      else if (i === 1 && GIVING.includes(stage)) one.person.hands('give')
      else one.person.hands(!i && stage === 'arch' ? 'give' : '')
      // Her eyes go to the cup, and come back to whoever drinks from it.
      const cup = table && !speaking && t % 8 > 0.6 && t % 8 < 3.2
      actor.updateMatrixWorld(true)
      one.person.update(now / 1000, cup ? spot.copy(CUP) : spot.set(p.x, p.y, p.z), dt)
      // It hangs straight down from the closed fingers, its ring across them.
      actor.worldToLocal(one.lantern.position.copy(one.grasp.at)).y -= 0.183
      const { along } = one.grasp
      one.lantern.rotation.y = Math.atan2(-along.z, along.x) - actor.rotation.y
      one.light.scale.setScalar(raised ? 0.6 : 0.5) // wider, it would paint the legs behind it
    }
    branch.rotation.z = held ? 0.24 : 0
    knot.visible = held
  }
  return { root, update, trail, seats, meet, door: doorway(root).show }
}
