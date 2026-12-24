import * as T from 'three'
import {
  V,
  scene,
  tex,
  mat,
  rnd,
  paint,
  card,
  batch,
  hypot,
  pi,
  tau,
  cos,
  sin,
  min,
  max,
  abs,
  clamp,
} from './base.js'
import { hubs, onDeck } from './basins.js'
import { time } from './light.js'
const N = 448,
  S = 12,
  heights = new Float32Array((N + 1) ** 2),
  noise = Float32Array.from({ length: 65536 }, rnd)
const curve = (t) => t * t * (3 - 2 * t)
function sample(x, z) {
  const i = Math.floor(x),
    j = Math.floor(z),
    u = curve(x - i),
    v = curve(z - j),
    k = i + j * 256
  return (
    (noise[k & 65535] * (1 - u) + noise[(k + 1) & 65535] * u) * (1 - v) +
    (noise[(k + 256) & 65535] * (1 - u) + noise[(k + 257) & 65535] * u) * v
  )
}
function field(x, z) {
  const a = sample(x * 0.002, z * 0.002),
    b = sample(x * 0.006, z * 0.006),
    dist = hypot(x * 0.66, z)
  let ridge = 0
  for (let i = 1; i <= 32; i *= 2)
    ridge += (1 - abs(2 * sample(x * 0.0017 * i + a, z * 0.0019 * i + b * 0.3) - 1)) ** 2 / i ** 0.87
  const d = dist + 118 * a + 108 * b
  const k = curve(clamp((d - 542) / 630, 0, 1))
  const shoulder = curve(clamp((d - 460) / 230, 0, 1))
  let y = -20 + k * (92 + ridge * 298 + 190 * a) + shoulder * (105 * b + 26 * sample(x * 0.031, z * 0.031))
  const ridgeDistance = hypot((x + 206) / 106, (z + 218) / 111)
  const cliff = clamp((1 - ridgeDistance) * 7, 0, 1)
  const lip = clamp(1 - abs(x + 175) / 58, 0, 1)
  y += cliff * (57 + ridge * 18 + 11 * b + 17 * sample(x * 0.05, z * 0.05) + lip * 26)
  y += max(0, 1 - hypot((x + 225) / 174, (z + 215) / 157)) * (16 + ridge * 28)
  y += max(0, 1 - hypot((x - 158) / 71, (z - 90) / 96)) * (38 + ridge * 15)
  y += max(0, 1 - hypot((x - 183) / 104, (z + 127) / 82)) ** 0.67 * (52 + ridge * 12)
  if (dist < 610)
    for (const h of hubs) {
      let t = hypot(x - h.x, z - h.z)
      if (t < 145) y = max(y, 3.2 - 0.44 * max(0, t - 46) + sample(x * 0.071, z * 0.071) * 5)
      if (t < 130) y = min(y, 2.9 + max(0, t - 96) * 0.41)
    }
  if (z <= -108 && z >= -180 && x >= -204 && x <= -144) y = 94 + clamp((-z - 164) / 14, 0, 1) * 4
  if (z > -108 && z <= -84 && x >= -204 && x <= -144) y = min(y, 55)
  // Open a saddle west of the northern watershed for the evening light.
  if (z < -510) y *= 1 - 0.89 * Math.exp(-(((x - z * 0.247) / 342) ** 2))
  // All vertices of any triangle touching the full paved width must clear the deck.
  if (dist < 780 && onDeck(x, z, S * Math.SQRT2 + 0.5)) y = min(y, 2.65)
  const shelf = 1 - curve(clamp((hypot(x - 95, z - 213) - 22) / 34, 0, 1))
  return max(y, -20 + shelf * (8.74 + 1.55 * sin(0.27 * x) * cos(0.31 * z)))
}
export function height(x, z) {
  const u = x / S + N / 2,
    v = z / S + N / 2,
    i = Math.floor(u),
    j = Math.floor(v),
    a = u - i,
    b = v - j,
    k = i + j * (N + 1)
  return a + b < 1
    ? heights[k] * (1 - a - b) + heights[k + 1] * a + heights[k + N + 1] * b
    : heights[k + N + 2] * (a + b - 1) + heights[k + 1] * (1 - b) + heights[k + N + 1] * (1 - a)
}
export function fir(random = rnd) {
  return paint(384, 768, (c) => {
    c.fillStyle = '#352418'
    c.fillRect(188, 18, 7, 750)
    for (let j = 0; j < 138; j++) {
      const t = 1 - j / 139,
        y = 650 * t + 11,
        k = j % 2 ? 1 : -1
      const length = k * (0.28 + 0.71 * random()) * Math.pow(t, 0.66) * 171
      const hue = 75 + random() * 40
      for (let i = 0; i < 74; i++) {
        const f = i / 74,
          px = 192 + length * f,
          py = y + t * 65 * sin(f * 2.26)
        const size = (1 - f * 0.72) * (0.64 + random()) * (7 + 24 * t)
        c.strokeStyle = 'hsl(' + hue + ' 27% ' + (16 + random() * 22 + 9 * f) + '%)'
        c.lineWidth = 1 + 3 * random()
        c.beginPath()
        c.moveTo(px, py)
        c.lineTo(px + k * random() * size, py + size * (random() * 2 - 0.95))
        c.stroke()
      }
    }
  })
}
export function landscape() {
  const g = new T.PlaneGeometry(1, 1, N, N),
    xyz = g.attributes.position,
    cols = []
  for (let j = 0; j <= N; j++)
    for (let i = 0; i <= N; i++) {
      const x = S * (i - N / 2),
        z = S * (j - N / 2),
        k = i + j * (N + 1),
        y = field(x, z) * curve(clamp((1740 - max(abs(x), abs(z))) / 320, 0, 1))
      heights[k] = y
      xyz.setXYZ(k, x, y, z)
    }
  g.computeVertexNormals()
  for (let k = 0; k < xyz.count; k++) {
    const y = xyz.getY(k),
      slope = g.attributes.normal.getY(k)
    const snow = clamp((y - 305 + 120 * (slope - 0.5) + 55 * rnd()) / 80, 0, 1)
    const c = new T.Color(0x928074)
      .lerp(new T.Color(y > 180 ? 0x645f39 : 0x436336), clamp((slope - 0.62) * 3.7, 0, 1))
      .lerp(new T.Color(0xfff9ea), snow)
    cols.push(...c.multiplyScalar(0.63 + rnd() * 0.56).toArray())
  }
  g.setAttribute('color', new T.Float32BufferAttribute(cols, 3))
  const rock = mat(0xffffff, { vertexColors: true, map: tex.rock })
  rock.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec3 ridge;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nridge=position;')
    s.fragmentShader =
      'varying vec3 ridge;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
 vec2 coord=(ridge.xz+ridge.y*vec2(.4,.8));
 vec3 cliff=texture2D(map,coord*.033).rgb;
 diffuseColor.rgb*=.29+1.65*cliff+.8*texture2D(map,coord*.004).r;
 float stratum=texture2D(map,ridge.xy*.078+ridge.z*.013).g;
 diffuseColor.rgb*=.64+1.29*stratum;
 if(ridge.y<2.) diffuseColor.rgb*=.62;
 if(ridge.y<0. && cameraPosition.y<0.){
   float sand=texture2D(map,coord*.62).g;
   diffuseColor.rgb=vec3(.38,.67,.59)*(.42+1.6*sand+.075*sin(11.*ridge.x+sin(4.*ridge.z)));
   totalEmissiveRadiance+=diffuseColor.rgb*.23;
 }`,
      )
  }
  // One vertex allocation, independent index ranges and tight frusta for uplands.
  const indices = g.index.array
  for (let j = 0; j < N; j += 64)
    for (let i = 0; i < N; i += 64) {
      const chunk = new T.BufferGeometry()
      for (const name of Object.keys(g.attributes)) chunk.setAttribute(name, g.attributes[name])
      const index = new Uint32Array(64 * 64 * 6)
      for (let k = 0; k < 64; k++) {
        const start = ((j + k) * N + i) * 6
        index.set(indices.subarray(start, start + 64 * 6), k * 64 * 6)
      }
      chunk.setIndex(new T.BufferAttribute(index, 1))
      const box = new T.Box3(),
        pt = V()
      for (let v = j; v <= j + 64; v++)
        for (let u = i; u <= i + 64; u++) box.expandByPoint(pt.fromBufferAttribute(xyz, v * (N + 1) + u))
      chunk.boundingSphere = box.getBoundingSphere(new T.Sphere())
      const ground = new T.Mesh(chunk, rock)
      ground.receiveShadow = true
      ground.renderOrder = 3
      scene.add(ground)
    }
  const forest = batch(scene)
  const leaf = mat(0xffffff, { map: fir(), alphaTest: 0.43, side: T.DoubleSide })
  leaf.userData.noShadow = true
  for (let i = 0; i < 75000; i++) {
    const x = rnd() * 2850 - 1425,
      z = rnd() * 2060 - 1030,
      y = height(x, z)
    if (
      (x < -162 && x > -216 && z > -210 && z < -40) ||
      y < 0.45 ||
      y > 225 ||
      onDeck(x, z) ||
      abs(height(x + 4, z) - y) > 5 ||
      sample(x * 0.018, z * 0.018) < 0.28
    )
      continue
    const h = 4 + rnd() ** 1.7 * 17
    if (onDeck(x, z, h * 0.3 + 0.5)) continue
    for (let j = 0; j < 2; j++)
      forest.place(card, leaf, x, y + h * 0.39, z, h * 0.59, h, 1, (j * pi) / 2 + x, 0, 0, 0xd4e0b8)
  }
  const rockForm = new T.DodecahedronGeometry(1, 0),
    cliffStone = mat(0xa59781, { map: tex.rock, flatShading: true })
  for (let j = 0; j < 1150; j++) {
    const a = rnd() * tau,
      f = rnd(),
      x = -203 + cos(a) * (99 + f * 21),
      z = -222 + sin(a) * (100 + f * 25)
    if (x > -206 && x < -144 && z > -160) continue
    const y = height(x, z)
    if (y < -9 || onDeck(x, z)) continue
    const k = 4 + rnd() * 9
    if (onDeck(x, z, k * 2 + 0.5)) continue
    forest.place(rockForm, cliffStone, x, y, z, k, k * (1 + rnd()), k * 0.85, a, 0, rnd() * 0.5)
  }
  for (let i = 0; i < 1700; i++) {
    const x = -210 + 260 * (rnd() - 0.5),
      z = -219 + 270 * (rnd() - 0.5),
      y = height(x, z)
    if ((x > -213 && x < -135 && z > -194) || y < 1 || onDeck(x, z)) continue
    const h = 4 + rnd() * 14
    if (onDeck(x, z, h * 0.3 + 0.5)) continue
    for (let j = 0; j < 2; j++)
      forest.place(card, leaf, x, y + h * 0.35, z, h * 0.57, h, 1, (j * pi) / 2 + x, 0, 0, 0xe3efc4)
  }
  forest.done()
  // A cliff lip feeds three separate curtains. Fray the lower edge into mist.
  const falls = new T.PlaneGeometry(1, 1, 80, 96),
    pos = falls.attributes.position
  for (let j = 0; j <= 96; j++)
    for (let i = 0; i <= 80; i++) {
      const f = j / 96,
        a = i / 80,
        x = -194 + 36 * a + sin(31 * a) * 0.45
      const z = -158 + 70 * (1 - (1 - f) ** 9) + sin(i) * 0.44
      pos.setXYZ(j * 81 + i, x, 94.45 - 96 * f * f + sin(i * 0.14) * 0.22, z)
    }
  falls.computeVertexNormals()
  const mist = new T.ShaderMaterial({
    uniforms: { time, rock: { value: tex.rock } },
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;uniform float time;uniform sampler2D rock;
 void main(){
 float x=v.x,y=v.y;
 float thread=texture2D(rock,vec2(x*.86,y*.12+time*.087)).g;
 float flow=texture2D(rock,vec2(x*.32,y*.13+time*.047)).r;
 float bank=smoothstep(.0,.18,min(x,1.-x)+thread*.17)*smoothstep(.025,.068,abs(x-.27)+thread*.026)*smoothstep(.003,.04,abs(x-.81));
 float alpha=bank*clamp(flow+.31+thread,0.,1.);
 gl_FragColor=vec4(vec3(.29,.46,.52)+thread*.71+flow*.46,alpha);
 }`,
  })
  scene.add(new T.Mesh(falls, mist))
  const cloud = paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, '#ffffffad')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  const spray = new T.Points(
    new T.BufferGeometry(),
    new T.PointsMaterial({
      map: cloud,
      size: 14,
      opacity: 0.32,
      transparent: true,
      depthWrite: false,
      color: 0xb2e0df,
    }),
  )
  const scatter = new Float32Array(180 * 3)
  spray.geometry.setAttribute('position', new T.BufferAttribute(scatter, 3))
  spray.frustumCulled = false
  scene.add(spray)
  return () => {
    for (let i = 0; i < 180; i++) {
      const f = (time.value * 0.27 + i * 0.017) % 1
      scatter.set([-177 + sin(i * 4) * 17 + f * 3, 1 + f * 6 + cos(i) * 2, -92 + f * 8 + sin(i) * 5], i * 3)
    }
    spray.geometry.attributes.position.needsUpdate = true
  }
}
