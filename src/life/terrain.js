import * as T from 'three'

// [INVENTED] The ground itself, wherever a place of the valley stands open: meadows that rise and fall, go over into wooded
// slopes and end in hills, all in one piece. What stands on it asks `high(x, z)` how high it is there.
const { PI, sin, cos, hypot, abs, min, max, floor } = Math
const smooth = T.MathUtils.smoothstep
const hash = (i, j) => { const s = sin(i * 127.1 + j * 311.7) * 43758.5453; return s - floor(s) }
/** Soft unevenness between 0 and 1. */
export function swell(x, y) {
  const i = floor(x), j = floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v)
  return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b
}
/** Ridges and the hollows between them, between 0 and 1. */
const ridge = (x, y) => { let k = 0, s = 0.55; for (let o = 0; o < 5; o++) (k += s * (1 - abs(2 * swell(x, y) - 1)) ** 1.5), (s *= 0.48), ([x, y] = [x * 1.83 + y * 0.8 + 7.3, y * 1.83 - x * 0.8 + 3.1]); return min(1, k) }
const GLSL = '#include <opaque_fragment>\n float mist=smoothstep(45.,300.,length(vViewPosition));gl_FragColor.rgb=mix(gl_FragColor.rgb,uHaze,mist*.62);'
/** Ground takes the light like anything else, and the air between lies over it. */
function earth(haze, more) {
  const m = new T.MeshLambertMaterial({ vertexColors: true, fog: false, ...more }), at = { value: haze.clone() }
  m.onBeforeCompile = (s) => {
    s.uniforms.uHaze = at
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vLand;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\n vLand=(modelMatrix*vec4(position,1.)).xyz;')
    // High up the rock comes through: in beds, with gullies between, and greener where it is less steep.
    s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform vec3 uHaze;varying vec3 vLand;
float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
float crag(vec3 p){vec2 q=vec2(p.x+p.z*.6,p.y*.55+p.z*.3)*.3;return .5*vn(q)+.28*vn(q*2.3+4.)+.22*vn(mat2(.8,.6,-.6,.8)*q*4.7+9.);}
void main() {`).replace('#include <color_fragment>', `#include <color_fragment>
 float high=smoothstep(5.,15.,vLand.y),bare=0.,cr=0.;
 if(high>0.){
  cr=crag(vLand);
  float bed=vn(vec2(vLand.y*.9+cr*2.5,vLand.x*.03+vLand.z*.03));
  diffuseColor.rgb*=mix(1.,.72+.38*cr+.18*bed,high);
 }`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
 if(high>0.){vec3 g=vec3(crag(vLand+vec3(.9,0.,0.))-cr,crag(vLand+vec3(0.,.9,0.))-cr,crag(vLand+vec3(0.,0.,.9))-cr);normal=normalize(normal-(viewMatrix*vec4(g,0.)).xyz*1.1*high);}`).replace('#include <opaque_fragment>', GLSL)
  }
  m.customProgramCacheKey = () => 'earth'
  m.userData.haze = at
  return m
}
const sheet = (at, col, uv, across, down) => {
  const g = new T.BufferGeometry(), id = []
  for (let i = 0; i < down; i++) for (let j = 0; j < across; j++) { const a = i * (across + 1) + j, b = a + across + 1; id.push(a, b, a + 1, a + 1, b, b + 1) }
  g.setAttribute('position', new T.Float32BufferAttribute(at, 3)), g.setAttribute('color', new T.Float32BufferAttribute(col, 3)), g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)), g.setIndex(id), g.computeVertexNormals()
  return g
}
/**
 * How high the country behind a place is. It is level where people walk (`clear` metres), then begins to roll. `beds` are ponds
 * and the like, which need a level piece of their own: [x, z, radius].
 */
export function lie({ near, clear, hills = 1, beds = [] }) {
  const open = (x, z) => {
    const q = hypot(x, z), shoreward = smooth(z - near, 1.5, 16)
    const roll = smooth(q, clear + 1, clear + 24) * (0.15 + 1.5 * swell(x / 19 + 3, z / 19) + 0.45 * swell(x / 6.5, z / 6.5 + 9) - 0.55)
    return shoreward * (roll + smooth(z - near, 3, 40) * smooth(q, 44, 96) * (3 + 5 * hills) * (0.55 + 0.75 * swell(x / 31, z / 31 + 5)) + smooth(z - near, 6, 78) * smooth(q, 84, 142) * hills * 30 * ridge(x / 52 + 11, z / 52 + 2) ** 1.25)
  }
  const level = beds.map(([x, z, q]) => [x, z, q, open(x, z)])
  return (x, z) => { let y = open(x, z); for (const [a, b, q, flat] of level) { const k = smooth(hypot(x - a, z - b), q * 1.12, q * 2); y = flat * (1 - k) + y * k } return y }
}
/** The ground from the edge of the garden to the tops of the hills. */
export function country({ near, from, high, lawn, hill, haze, dim, map, beds = [] }) {
  const across = 200, down = 96, at = [], col = [], uv = [], green = new T.Color(lawn), dry = green.clone().lerp(new T.Color(0xb7a566), 0.4), deep = green.clone().multiplyScalar(0.62), wood = new T.Color(0x3d5a35).lerp(green, 0.3), rock = new T.Color(hill), c = new T.Color()
  for (let i = 0; i <= down; i++) for (let j = 0; j <= across; j++) {
    const R = 150 * (i / down) ** 1.35, a = -PI / 2 + (j / across) * PI, x = R * sin(a), z = near + from + R * cos(a), y = high(x, z), q = hypot(x, z)
    c.copy(green).lerp(dry, 0.75 * smooth(swell(x / 11 + 40, z / 11), 0.5, 0.85)).lerp(deep, 0.7 * smooth(swell(x / 8, z / 8 + 60), 0.55, 0.9))
    c.lerp(wood, smooth(q, 52, 78) * smooth(swell(x / 14 + 5, z / 14), 0.3, 0.55)).lerp(rock, smooth(y, 11, 24) * (0.55 + 0.45 * swell(x / 5, z / 5))).multiplyScalar(dim * (0.9 + 0.2 * swell(x / 2.3, z / 2.3)))
    for (const [u, v, r] of beds) c.multiplyScalar(0.72 + 0.28 * smooth(hypot(x - u, z - v), r, r * 1.35))
    at.push(x, y - 0.06, z), col.push(c.r, c.g, c.b), uv.push(x / 300, z / 300)
  }
  const m = new T.Mesh(sheet(at, col, uv, across, down), earth(haze, { map }))
  m.receiveShadow = true
  return m
}
/** The hills on the other side of the water, with a shore that goes in and out. `high` says how high they are, for what grows there. */
export function across({ near, low, rise, hill, haze, dim, leaf = 0x4f6f4a }) {
  const begins = (x) => near - 117 - 7 * swell(x / 23 + 4, 2) - 2 * swell(x / 6, 8)
  const high = (x, z) => { const t = begins(x) - z; return low + smooth(t, 0, 5) * 0.9 + smooth(t, 3, 26) * 5 * (0.5 + 0.8 * swell(x / 17, z / 17)) + smooth(t, 10, 52) * rise * 27 * ridge(x / 58 + 3 * rise, z / 58 + rise) ** 1.2 }
  const n = 240, d = 46, at = [], col = [], uv = [], wood = new T.Color(leaf), meadow = wood.clone().lerp(new T.Color(0xa9ad6c), 0.5), rock = new T.Color(hill), sand = new T.Color(0xcdbd97), c = new T.Color()
  for (let i = 0; i <= d; i++) for (let j = 0; j <= n; j++) {
    const x = (j / n - 0.5) * 480, t = -1 + 64 * (i / d) ** 1.3, z = begins(x) - t, y = t < 0 ? low - 0.5 : high(x, z)
    c.copy(sand).lerp(meadow, smooth(t, 0.4, 1.6)).lerp(wood, smooth(swell(x / 12, z / 12 + 30), 0.35, 0.6) * smooth(t, 2, 6)).lerp(rock, smooth(y, 9, 22) * (0.5 + 0.5 * swell(x / 4, z / 4))).multiplyScalar(dim * (0.88 + 0.24 * swell(x / 2.5, z / 2.5)))
    at.push(x, y, z), col.push(c.r, c.g, c.b), uv.push(0, 0)
  }
  const g = sheet(at, col, uv, n, d), m = new T.Mesh(g, earth(haze, { side: T.DoubleSide }))
  return { mesh: m, high, begins }
}
/** Where a garden meets its water without a wall: a bank of sand and small stones that goes in and out. */
export function bank({ near, low, haze, map, tint = 0xbfae88, dim = 1, grass = 0x5d7a3c }) {
  const edge = (x) => near - 1.5 - (1.6 + 2.6 * smooth(abs(x), 9, 20)) * swell(x / 8 + 9, 4) - 0.9 * swell(x / 3.1, 7) - 0.3 * swell(x, 1), n = 260, at = [], col = [], uv = [], sand = new T.Color(tint), wet = sand.clone().multiplyScalar(0.55), green = new T.Color(grass), c = new T.Color()
  const rows = [[0, -0.07, 0], [0.12, -0.02, 0], [0.34, 0.03, 0.1], [0.56, 0.07, 0.35], [0.74, 0.05, 0.95], [0.86, -0.04, 1], [1, low + 0.02, 1.3], [1.12, low - 0.1, 2], [1.5, low - 0.6, 2]]
  for (const [k, y, t] of rows) for (let j = 0; j <= n; j++) {
    const x = (j / n - 0.5) * 150, far = edge(x), z = near + 1.9 + (far - near - 1.9) * k, bump = 0.035 * (swell(x * 2.1, z * 2.1) - 0.4) * (k > 0.2 && k < 1 ? 1 : 0)
    c.copy(green).lerp(sand, min(1, t * (0.75 + 0.5 * swell(x / 1.3, z / 1.3)))).lerp(wet, max(0, t - 1)).multiplyScalar(dim * (0.86 + 0.28 * swell(x * 3.1, z * 3.1)))
    at.push(x, y + bump, z), col.push(c.r, c.g, c.b), uv.push(x / 300, z / 300)
  }
  const m = new T.Mesh(sheet(at, col, uv, n, rows.length - 1), earth(haze, { map, side: T.DoubleSide }))
  m.receiveShadow = true
  return { mesh: m, edge }
}
/** A stone the water has had for a long time. */
export function pebble(seed = 1, fine = 4) {
  const g = new T.IcosahedronGeometry(1, fine), p = g.attributes.position
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.72 + 0.34 * swell(x * 1.3 + seed * 5, y * 1.3 + z * 1.1 + 20) + 0.14 * swell(x * 3.4 + z * 2, y * 3.4 + seed); p.setXYZ(i, x * k, max(-0.35, y * k * 0.62), z * k * 0.86) }
  return g.computeVertexNormals(), g
}
