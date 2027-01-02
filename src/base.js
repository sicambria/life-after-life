import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
export const V = (...a) => new T.Vector3(...a),
  pi = Math.PI,
  tau = pi * 2,
  scene = new T.Scene()
export const { sin, cos, abs, hypot, max, min, sqrt } = Math
export const clamp = T.MathUtils.clamp
let seed = 23456
export const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
export const mat = (color, params = {}) => new T.MeshStandardMaterial({ color, ...params })
export const tex = {},
  models = {}
const file = (n) => window.files?.[n] || (window.opening?.light && n.endsWith('.jpg') ? './light/' : './') + n
export async function load() {
  const loader = new T.TextureLoader(),
    gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const names =
    'dusk sky rock turf normal path fern mask marble_01_Diffuse marble_01_nor_gl herringbone_parquet_Diffuse herringbone_parquet_nor_gl white_plaster_02_Diffuse white_plaster_02_nor_gl'.split(
      ' ',
    )
  await Promise.all(
    names.map(async (name) => {
      const t = await loader.loadAsync(file(name + '.jpg'))
      if (!name.includes('nor') && name != 'mask') t.colorSpace = T.SRGBColorSpace
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.anisotropy = 4
      tex[name] = t
    }),
  )
  await Promise.all(
    Object.entries({
      plant: 'potted_plant_01',
      palm: 'potted_plant_02',
      vine: 'potted_plant_04',
      chair: 'mid_century_lounge_chair',
      sofa: 'sofa_02',
      table: 'coffee_table_round_01',
      vase: 'ceramic_vase_03',
      seat: 'dining_chair_02',
      fern: 'fern_02',
      flower: 'flower_gazania',
    }).map(async ([name, id]) => {
      const root = (await gl.loadAsync(file(id + '.glb'))).scene
      root.updateMatrixWorld(true)
      const bounds = new T.Box3().setFromObject(root, true),
        c = bounds.getCenter(V()),
        size = bounds.getSize(V()),
        parts = []
      root.traverse((m) => {
        if (m.isMesh) {
          const local = new T.Matrix4().makeTranslation(-c.x, -bounds.min.y, -c.z).multiply(m.matrixWorld)
          parts.push({ g: m.geometry, m: m.material, local })
        }
      })
      models[name] = { parts, size }
    }),
  )
}
export const cube = new T.BoxGeometry(),
  column = new T.CylinderGeometry(1, 1, 1, 20),
  ball = new T.SphereGeometry(1, 16, 10),
  card = new T.PlaneGeometry()
const tmp = new T.Object3D()
export function batch(parent) {
  const store = new Map()
  function place(g, m, x, y, z, w = 1, h = 1, d = 1, a = 0, rx = 0, rz = 0, tint = 0xffffff, local) {
    tmp.position.set(x, y, z)
    tmp.scale.set(w, h, d)
    tmp.rotation.set(rx, a, rz, 'YXZ')
    tmp.updateMatrix()
    const t = tmp.matrix.clone()
    if (local) t.multiply(local)
    const k = g.uuid + m.uuid
    if (!store.has(k)) store.set(k, { g, m, items: [] })
    store.get(k).items.push([t, tint])
  }
  function model(id, x, y, z, height, a = 0) {
    const { size, parts } = models[id],
      scale = height / size.y
    for (const { g, m, local } of parts) place(g, m, x, y, z, scale, scale, scale, a, 0, 0, 0xffffff, local)
    return [size.x * scale, size.z * scale]
  }
  function done() {
    for (const { g, m, items } of store.values()) {
      const ob = new T.InstancedMesh(g, m, items.length)
      items.forEach(([t, c], i) => {
        ob.setMatrixAt(i, t)
        if (c !== 0xffffff) ob.setColorAt(i, new T.Color(c))
      })
      ob.castShadow = !m.transparent && !m.userData.noShadow
      ob.receiveShadow = true
      parent.add(ob)
    }
    store.clear()
  }
  return { place, model, done }
}
export function paint(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  return t
}
