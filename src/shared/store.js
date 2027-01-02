import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

// Assets beside the page (data/cast, data/set), one script each, loaded when a scene first needs them. See tools/assets.py.
try {
  // Mesh decoding moves off the main thread where the page may start workers.
  MeshoptDecoder.useWorkers(2)
} catch {}
const pending = new Map(),
  gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
  images = new T.TextureLoader()
function data(id) {
  return new Promise((done, fail) => {
    const s = document.createElement('script')
    s.src = 'data/' + id + '.js'
    s.onload = () => {
      const url = window.assets?.[id]
      if (window.assets) delete window.assets[id]
      s.remove()
      url ? done(url) : fail(new Error('Empty asset ' + id))
    }
    s.onerror = () => (s.remove(), fail(new Error('Missing asset ' + id)))
    document.head.append(s)
  })
}
const once = (id, make) => {
  if (!pending.has(id)) {
    const job = data(id).then(make)
    job.catch(() => pending.delete(id))
    pending.set(id, job)
  }
  return pending.get(id)
}
export const glb = (id) => once(id, (url) => gltf.loadAsync(url))
/** What one person says in a conversation (tools/people.mjs). */
export const life = (id) => data('people/' + id)
/** One person's own face (tools/faces.py): kept by whoever asks for it, not here. */
export const likeness = async (id) => {
  const face = await data('faces/' + id)
  const hair = face.style && (await once('faces/hair-' + face.style, async (h) => ({ ...h, map: await picture(h.map, true, 'none') })))
  return { ...face, skin: await picture(face.skin, true, 'none'), hair3: hair }
}
const image = (id, colour) => once(id, (url) => picture(url, colour))
const picture = async (url, colour, imageOrientation = 'flipY') => {
  // Decoded away from the main thread; an <img> would be decoded at the moment it is first drawn.
  const bitmap = await fetch(url).then((r) => r.blob()).then((b) => createImageBitmap(b, { imageOrientation, premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).catch(() => null)
  const t = bitmap ? Object.assign(new T.Texture(bitmap), { flipY: false, needsUpdate: true }) : await images.loadAsync(url)
  if (!bitmap && imageOrientation === 'none') t.flipY = false
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 8
  if (colour) t.colorSpace = T.SRGBColorSpace
  return t
}

// ---------- surfaces (CC0, Poly Haven). Load once, then build materials synchronously. ----------
export const SURFACES = {
  plaster: 'painted_plaster_wall',
  plank: 'laminate_floor_02',
  tile: 'interior_tiles',
  lino: 'old_linoleum_flooring_01',
  wool: 'wool_boucle',
  linen: 'rough_linen',
  oak: 'oak_veneer_01',
  brick: 'red_brick',
  ashlar: 'sandstone_blocks_08',
  rock: 'worn_rock_natural_01',
}
const FURNITURE = ['Ukulele_01', 'electric_stove', 'hanging_picture_frame_01', 'metal_office_desk', 'painted_wooden_bench', 'tea_set_01', 'wooden_bookshelf_worn']
const maps = {},
  pieces = {}
let loading
/** Whether what loadSet() brings is already here. */
export const setLoaded = () => Object.keys(SURFACES).every((name) => maps[name])
export function loadSet() {
  loading ??= load()
  loading.catch(() => (loading = null))
  return loading
}
async function load() {
  await Promise.all([
    ...Object.entries(SURFACES).map(async ([name, id]) => {
      const [map, normalMap, arm] = await Promise.all([image(`set/${id}_diff`, true), image(`set/${id}_nor_gl`), image(`set/${id}_arm`)])
      maps[name] = { map, normalMap, arm }
    }),
    ...FURNITURE.map(async (id) => {
      const root = (await glb('set/' + id)).scene
      root.updateMatrixWorld(true)
      root.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true))
      pieces[id] = { root, box: new T.Box3().setFromObject(root, true) }
    }),
  ])
}
/** Material from a photographed surface. `u`,`v` repeat it; `tint` multiplies; `plain` drops the photo colour and keeps its relief. */
export function surface(name, { u = 1, v = u, tint = 0xffffff, plain = false, rough = 1, normal = 1, ...more } = {}) {
  const s = maps[name],
    copy = (t) => {
      const c = t.clone()
      c.repeat.set(u, v)
      return c
    }
  const arm = copy(s.arm)
  return new T.MeshStandardMaterial({
    map: plain ? null : copy(s.map),
    normalMap: copy(s.normalMap),
    normalScale: new T.Vector2(normal, normal),
    roughnessMap: arm,
    roughness: rough,
    metalness: 0,
    color: tint,
    ...more,
  })
}
/** A furniture piece scaled to `height` metres, standing on y = 0, centred on x and z. Geometry is shared: never dispose it. */
export function piece(id, height) {
  const { root, box } = pieces[id],
    g = new T.Group(),
    m = root.clone(true),
    c = box.getCenter(new T.Vector3()),
    s = height / (box.max.y - box.min.y)
  m.position.sub(new T.Vector3(c.x, box.min.y, c.z))
  g.add(m)
  g.scale.setScalar(s)
  g.userData.shared = true
  g.userData.size = box.getSize(new T.Vector3()).multiplyScalar(s)
  return g
}
