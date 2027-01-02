import { paint } from '../base.js'
import * as T from 'three'
import { garden, conifer } from '../gardens.js'
const { sin, cos, PI, hypot } = Math

function damselfish() {
  const p = [],
    idx = []
  for (const [x, h, w] of [
    [-0.34, 0.037, 0.021],
    [-0.22, 0.084, 0.052],
    [-0.08, 0.154, 0.082],
    [0.082, 0.17, 0.086],
    [0.2, 0.126, 0.068],
    [0.294, 0.058, 0.04],
    [0.35, 0.012, 0.012],
  ]) {
    const k = p.length / 3
    for (let j = 0; j < 10; j++) {
      const a = j * 0.2 * PI
      p.push(x, h * cos(a), w * sin(a))
      if (k) {
        const i = k + j,
          b = k + ((j + 1) % 10)
        idx.push(i - 10, b - 10, i, i, b - 10, b)
      }
    }
  }
  function fin(...coords) {
    const i = p.length / 3
    p.push(...coords)
    idx.push(i, i + 1, i + 2)
  }
  for (const s of [1, -1]) {
    fin(-0.29, 0, 0, -0.55, 0.17 * s, 0.01, -0.48, 0, 0)
    fin(-0.24, 0.06 * s, 0, -0.2, 0.23 * s, 0, 0.16, 0.12 * s, 0)
    fin(0.1, 0.02, 0.077 * s, -0.12, -0.124, 0.166 * s, -0.06, 0.01, 0.087 * s)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  g.userData.FISH = 1
  return g
}

export function reef(scene, clock, floor, cove) {
  const habitat = cove ? 'COVE' : 'VALLEY'
  let seed = cove ? 365 : 243
  const rand = () => (seed = Math.imul(16807, seed) >>> 0) / 4294967296
  const root = new T.Group()
  scene.add(root)
  const { put, finish } = garden(root, clock, habitat)
  const { grass, fan, stone } = plants(rand)
  const plate = new T.SphereGeometry(1, 10, 5)
  const twig = new T.CylinderGeometry(0.48, 1, 1, 5)
  const ox = cove ? 0 : 95,
    oz = cove ? 1.5 : 225
  const colors = [0xff553d, 0xff9561, 0xe45391, 0xa56dd5, 0xfbc047, 0x6edbcd]
  function patch(x, z, h) {
    const y = floor(x, z)
    if (y > -2 || !Number.isFinite(y)) return
    h = Math.min(h, -y * 0.55)
    put(stone, x, y, z, h * 1.33, h, 1.18 * h, 0x386859, rand() * 6)
    put(fan, x, y + h * 0.62, z, h * 0.94, h * 1.55, 1, colors[Math.floor(rand() * 5)], rand() * 1.3 - 0.65)
    for (let j = 0; j < 10; j++) {
      const a = rand() * PI * 2,
        r = 0.89 * rand()
      const X = x + h * r * cos(a),
        Z = z + h * r * sin(a),
        Y = y + h * (0.73 - 0.5 * r * r)
      const s = (0.34 + 0.44 * rand()) * h,
        tint = colors[Math.floor(rand() * colors.length)]
      if (j % 3 === 0) {
        for (let b = 0; b < 6; b++) {
          const w = s * (0.64 - 0.065 * b)
          put(
            plate,
            X + 0.13 * s * sin(4 * b),
            Y + s * b * 0.102,
            Z + 0.18 * s * cos(4 * b),
            w,
            0.067 * s,
            w * 0.81,
            tint,
            a,
            0.16 * sin(b),
          )
        }
      } else {
        for (let b = -2; b <= 2; b++) {
          const bend = b * 0.38,
            L = s * (0.48 + rand() * 0.55)
          const dx = -sin(bend) * cos(a) * L,
            dz = sin(bend) * sin(a) * L,
            dy = cos(bend) * L
          put(twig, X + dx * 0.5, Y + dy * 0.5, Z + dz * 0.5, 0.071 * s, L, 0.071 * s, tint, a, bend)
          for (const side of [-1, 1]) {
            const f = bend * 0.32 + side * 0.53
            put(
              twig,
              X + dx * 0.88 - 0.16 * s * sin(f) * cos(a),
              Y + dy * 0.88 + 0.16 * s * cos(f),
              Z + dz * 0.88 + 0.16 * s * sin(f) * sin(a),
              0.043 * s,
              0.36 * s,
              0.043 * s,
              side === 1 ? tint : 0xffc998,
              a,
              f,
            )
          }
        }
      }
    }
  }
  for (let j = 0; j < 55; j++) {
    const x = ox + (rand() - 0.5) * 43,
      z = oz + rand() * 32 - 24
    const h = (0.46 + rand() ** 2 * 1.95) * (cove ? 1 : 1.55)
    if (hypot(x - ox, z - oz) > 6) patch(x, z, h)
  }
  const scale = cove ? 1 : 1.55
  for (const side of [-1, 1]) {
    patch(ox + side * 6 * scale, oz - 8 * scale, 2.5 * scale)
    patch(ox + side * 10 * scale, oz - 13 * scale, 2.1 * scale)
  }
  for (let i = 0; i < 470; i++) {
    const x = ox + rand() * 49 - 24,
      z = oz + rand() * 40 - 28,
      y = floor(x, z)
    if (y > -2) continue
    const h = (0.24 + rand() ** 3 * 2.9) * scale
    const green = [0x73ac25, 0x169e79, 0x43c294, 0xbbb736][i % 4]
    for (let j = 0; j < 12; j++) {
      put(
        grass,
        x + rand() - 0.5,
        y - 0.18,
        z + rand() - 0.5,
        0.032 + rand() * 0.064,
        h * (0.58 + rand() * 0.58),
        1,
        green,
        rand() * 6,
        rand() - 0.5,
      )
    }
  }
  finish()
  const shoal = garden(root, clock, habitat)
  const shape = damselfish()
  const swimmers = []
  const palette = [0xff7715, 0x2087ff, 0xdec52c, 0xfa593f, 0x28cdd8]
  for (let i = 0; i < 205; i++) {
    const size = 0.23 + rand() ** 2 * 0.66
    shoal.put(shape, 0, 0, 0, size, size, size, palette[Math.floor(i / 41)])
    swimmers.push([rand() * 3 - 1.5, rand() * 2 - 1, rand() * 3 - 1.5, size])
  }
  shoal.finish()
  const fish = root.children.at(-1)
  fish.frustumCulled = false
  const ocean = cove ? null : openWater(scene, clock, floor, grass, shape, stone, fan)
  const obj = new T.Object3D()
  return (eye) => {
    ocean?.(eye)
    root.visible = cove || (eye.y < 0 && hypot(eye.x - ox, eye.z - oz) < 95)
    if (!root.visible) return
    const t = clock.value
    swimmers.forEach(([a, b, c, s], i) => {
      const j = Math.floor(i / 41),
        f = t * (0.13 + j * 0.014) + j * 2.5 + a * 0.32
      const x = ox + sin(f) * (7 + j) + a,
        z = oz - 9 - j * 2 + cos(f) * 4 + c
      const y = (cove ? -3.64 : -6.3) + b + 0.54 * sin(f * 3 + c) + 0.57 * cos(j * 4)
      const size = floor(x, z) < y - 0.24 ? s : 0.00001
      obj.position.set(x, y, z)
      obj.rotation.set(0, Math.atan2(4 * sin(f), (7 + j) * cos(f)), 0.12 * sin(f * 3 + c), 'YXZ')
      obj.scale.set(size, size * (0.65 + 0.27 * (j % 3)), size)
      obj.updateMatrix()
      fish.setMatrixAt(i, obj.matrix)
    })
    fish.instanceMatrix.needsUpdate = true
  }
}

export function coast(scene, clock, floor, rand) {
  const { put, finish } = garden(scene, clock, 'COVE')
  const pine = conifer(rand),
    trunk = new T.CylinderGeometry(0.42, 1, 1, 5)
  for (let i = 0; i < 8400; i++) {
    const x = (rand() - 0.5) * 173,
      z = (rand() - 0.6) * 155
    const y = floor(x, z)
    if (y < 0.64 || hypot(x, z) < 25) continue
    const h = 1.4 + rand() ** 2 * 5
    const w = h * (0.22 + 0.13 * rand())
    put(trunk, x, y + h * 0.13 - 0.54, z, 0.06, h * 0.47 + 1, 0.06, 0x52321e)
    const turn = rand() * PI
    for (const a of [turn, turn + PI / 2])
      put(pine, x, y - 0.55, z, w, h, w, [0x194324, 0x336226, 0x587228, 0x16392d][i % 4], a)
  }
  finish()
}

// Recycle a fixed pool of plants and shoals. Cell coordinates seed the habitat,
// so crossing a tile edge leaves all nearby animals on the same paths.
function openWater(scene, clock, floor, grass, shape, stone, fan, habitat = 'VALLEY') {
  const ocean = new T.Group()
  scene.add(ocean)
  const beds = garden(ocean, clock, habitat)
  const tint = new T.Color()
  const ice = habitat === 'ICE'
  const coral = ice ? [0x91cfff, 0xbd86ed, 0x61e3c7] : [0xf26842, 0xca5783, 0xf7ae43]
  const colors = ice ? [0x5cc4d8, 0xb395d5, 0x76cbf3, 0x28ae81] : [0xf5901c, 0xff6922, 0x218dfa, 0xd4cd22]
  const cell = habitat === 'VALLEY' ? 15 : 9
  const sponge = new T.LatheGeometry(
    [
      [0.05, 0],
      [0.14, 0.28],
      [0.13, 0.64],
      [0.21, 0.97],
      [0.2, 1],
      [0.145, 0.98],
      [0.065, 0.76],
      [0, 0.74],
    ].map(([x, y]) => new T.Vector2(x, y)),
    8,
  )
  const plate = new T.SphereGeometry(1, 9, 5)
  const side = 11,
    count = side * side
  for (let i = 0; i < count; i++) {
    beds.put(stone, 0, 0, 0, 1, 1, 1, ice ? 0x33557a : 0x345757)
    beds.put(fan, 0, 0, 0, 1, 1, 1, coral[0])
    for (let j = 0; j < 28; j++) beds.put(grass, 0, 0, 0, 1, 1, 1, ice ? 0x43b5ba : 0x49aa63)
    for (let j = 0; j < 8; j++) beds.put(shape, 0, 0, 0, 1, 1, 1, colors[0])
    for (let j = 0; j < 12; j++) {
      beds.put(sponge, 0, 0, 0, 1, 1, 1, coral[0])
      beds.put(plate, 0, 0, 0, 1, 1, 1, coral[0])
    }
  }
  beds.finish()
  for (const m of ocean.children) m.frustumCulled = false
  const [rock, lace, leaves, school, tubes, shelves] = ocean.children
  const obj = new T.Object3D()
  function place(m, i, x, y, z, w, h, d, a) {
    obj.position.set(x, y, z)
    obj.rotation.y = a
    obj.scale.set(w, h, d)
    obj.updateMatrix()
    m.setMatrixAt(i, obj.matrix)
  }
  // World-space plankton wrap beyond the visible foreground on all axes.
  const suspended = new T.BufferGeometry()
  let seed = 6397
  const scatter = Float32Array.from(
    { length: 7200 },
    () => ((seed = Math.imul(16807, seed) >>> 0) / 4294967296 - 0.5) * 38,
  )
  suspended.setAttribute('position', new T.BufferAttribute(scatter, 3))
  const motes = new T.Points(
    suspended,
    new T.ShaderMaterial({
      uniforms: { clock },
      transparent: true,
      depthWrite: false,
      vertexShader: `
     uniform float clock;
     varying float strength;
     void main(){
       vec3 dir=mod(position+vec3(.24*sin(clock*.52+position.y),.073*clock,0.)-cameraPosition+19.,38.)-19.;
       vec3 p=cameraPosition+dir;
       strength=(1.-smoothstep(4.,18.,length(dir)))*.51*step(p.y,-.1);
       vec4 mv=viewMatrix*vec4(p,1.);
       gl_Position=projectionMatrix*mv;
       gl_PointSize=clamp(16./max(.1,-mv.z),1.,5.);
     }`,
      fragmentShader: `
     varying float strength;
     void main(){gl_FragColor=vec4(.68,.98,1.,strength*(1.-smoothstep(.12,.5,length(gl_PointCoord-.5))));}`,
    }),
  )
  motes.frustumCulled = false
  ocean.add(motes)
  let lastX, lastZ
  const groups = []
  return (eye) => {
    ocean.visible = eye.y < 0
    if (!ocean.visible) return
    const cx = Math.floor(eye.x / cell),
      cz = Math.floor(eye.z / cell)
    if (cx !== lastX || cz !== lastZ) {
      lastX = cx
      lastZ = cz
      rock.count = lace.count = leaves.count = tubes.count = shelves.count = 0
      groups.length = 0
      for (let i = cx - 5; i <= cx + 5; i++)
        for (let j = cz - 5; j <= cz + 5; j++) {
          let seed = Math.imul(9154889, i) ^ Math.imul(j, 1289723) ^ (ice ? 915428 : 578382)
          const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
          const x = (i + rand()) * cell,
            z = (j + rand()) * cell,
            y = floor(x, z)
          if (y > -3 || (habitat === 'VALLEY' && hypot(x - 95, z - 213) < 24)) continue
          const h = Math.min(-y * 0.37, 1.16 + rand() * 2.65)
          const species = rand()
          const tone = coral[(seed >>> 8) % 3]
          const base = species < 0.28 ? h * 0.49 : h
          place(
            rock,
            rock.count++,
            x,
            y,
            z,
            h * (1.13 + rand()),
            // Leave room for the plate coral to spread above the crown.
            habitat !== 'VALLEY' && species > 0.37 && species < 0.86 ? base * 0.81 : base,
            h * (0.97 + rand() * 0.46),
            rand() * PI,
          )
          if (species > 0.52) {
            lace.setColorAt(lace.count, tint.set(tone))
            place(lace, lace.count++, x, y + base * 0.67, z, h, h * (0.69 + 0.62 * rand()), 1, rand() * PI)
          }
          if (species < 0.86) {
            const cluster = species > 0.37 ? shelves : tubes
            for (let l = 0; l < 12; l++) {
              const a = rand() * PI * 2,
                r = rand() * 0.79
              const size = h * (0.17 + rand() * 0.48)
              cluster.setColorAt(cluster.count, tint.set(l % 4 ? tone : ice ? 0xbdfaff : 0xffbf70))
              const X = x + h * r * cos(a),
                Z = z + h * r * sin(a),
                Y = y + base * (0.68 - 0.41 * r * r)
              if (cluster === shelves) {
                place(cluster, cluster.count++, X, Y + size * 0.23, Z, size, size * 0.095, size * 0.82, a)
              } else {
                place(cluster, cluster.count++, X, Y, Z, size, size * 1.25, size, a)
              }
            }
          }
          for (let b = 0; b < 28; b++) {
            const X = x + rand() * 6 - 3,
              Z = z + rand() * 6 - 3,
              Y = floor(X, Z)
            if (Y < -2)
              place(
                leaves,
                leaves.count++,
                X,
                Y - 0.13,
                Z,
                0.07,
                Math.min(-Y - 0.6, rand() ** 1.6 * 6.4 + 1),
                1,
                rand() * 6,
              )
          }
          if (rand() < 0.85)
            groups.push([x, Math.max(-15, y * (0.28 + rand() * 0.47)), z, rand() * 6, colors[(i ^ j) & 3]])
        }
      for (const m of [lace, tubes, shelves]) m.instanceColor.needsUpdate = true
      for (const m of [rock, lace, leaves, tubes, shelves]) m.instanceMatrix.needsUpdate = true
    }
    school.count = 0
    for (const [x, y, z, phase, color] of groups)
      for (let i = 0; i < 8; i++) {
        const a = clock.value * 0.29 + phase + i * 0.12,
          X = x + 5 * sin(a),
          Z = z + 5 * cos(a) + sin(i * 5)
        const Y = y + 0.65 * cos(i) + 0.55 * sin(a * 2)
        if (Y < -0.4 && floor(X, Z) < Y - 0.38) {
          school.setColorAt(school.count, tint.set(color))
          place(school, school.count++, X, Y, Z, 0.93, 0.88, 0.78, a)
        }
      }
    school.instanceColor.needsUpdate = true
    school.instanceMatrix.needsUpdate = true
  }
}

function plants(rand, detail = 0) {
  const fan = new T.PlaneGeometry(2, 1).translate(0, 0.5, 0)
  fan.userData.FAN = 1
  fan.foliage = paint(512, 512, (c) => {
    function branch(x, y, a, r, depth) {
      const u = x + r * sin(a),
        v = y - r * cos(a)
      c.lineWidth = 1.4 + depth * 0.7
      c.lineCap = 'round'
      c.strokeStyle = depth > 2 ? '#ff9564' : '#fff7bb'
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(u, v)
      c.stroke()
      if (depth)
        for (const d of [-1, 1]) branch(u, v, a * 0.8 + d * (0.19 + rand() * 0.51), r * 0.81, depth - 1)
    }
    for (let j = -2; j <= 2; j++) branch(256, 511, j * 0.45, 82, 8)
  })
  const stone = new T.DodecahedronGeometry(1, detail)
  const grass = new T.PlaneGeometry(2, 1, 1, 6).translate(0, 0.5, 0)
  const v = grass.attributes.position
  for (let i = 0; i < v.count; i++) {
    const y = v.getY(i)
    v.setX(i, v.getX(i) * (1 - y * y) + sin(y * 7) * 0.31)
    v.setZ(i, 0.24 * y * y)
  }
  grass.computeVertexNormals()
  grass.userData.FROND = 1
  return { grass, fan, stone }
}
export function planetaryReef(scene, clock, floor, warm) {
  let seed = warm ? 6407 : 9432
  const { grass, fan, stone } = plants(() => (seed = Math.imul(16807, seed) >>> 0) / 4294967296, 1)
  // Uneven crowns break up the regular facets where the fans take root.
  const rock = stone.attributes.position
  for (let i = 0; i < rock.count; i++) {
    const x = rock.getX(i), y = rock.getY(i), z = rock.getZ(i)
    const r = 1 + 0.13 * sin(5 * x + 3 * z) * cos(4 * y - z)
    rock.setXYZ(i, x * r, y * r, z * r)
  }
  stone.computeVertexNormals()
  return openWater(scene, clock, floor, grass, damselfish(), stone, fan, warm ? 'SAFFRON' : 'ICE')
}
