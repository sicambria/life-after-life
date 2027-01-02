import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { pool, stone } from '../life/forms.js'
import { loadSet, setLoaded } from '../shared/store.js'

// [INVENTED] Where a place of the way can be entered, a stone arch stands in the valley, and that place is seen through it: a
// picture taken inside it, hung some way behind the opening, so that it shifts as one walks past, as a real view does.
// The pictures are made by tools/beyond.mjs.
const VIEWS = import.meta.glob('./beyond/*.webp', { eager: true, query: '?url', import: 'default' })
const W = 1.7, H = 2.5, { sin, cos, atan2, hypot, abs } = Math
export function doorway(root) {
  const group = new T.Group(), loader = new T.TextureLoader()
  group.visible = false
  root.add(group)
  let view, asked, now = '', key = '', k = 0
  function build() {
    // Two shafts of cut stone and a round of wedges on top of them, with one that stands out in the middle.
    const body = new T.Group(), pale = stone(0xefe3cc, 0.5, 0.5), deep = stone(0xdccdb2, 0.5, 0.5), R = W / 2, spring = H - R, put = (geo, mat) => { const m = new T.Mesh(geo, mat); m.castShadow = m.receiveShadow = true, body.add(m); return m }
    for (const s of [-1, 1]) {
      for (let i = 0, y = 0.2; i < 4; i++) { const h = (spring - 0.3) / 4; put(new RoundedBoxGeometry(0.36, h - 0.012, 0.42, 3, 0.022), i % 2 ? deep : pale).position.set(s * (R + 0.18), y + h / 2, 0), (y += h) }
      put(new RoundedBoxGeometry(0.48, 0.2, 0.54, 3, 0.03), pale).position.set(s * (R + 0.18), 0.1, 0)
      put(new RoundedBoxGeometry(0.46, 0.1, 0.52, 3, 0.025), pale).position.set(s * (R + 0.18), spring - 0.05, 0)
    }
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI + 0.008, b = ((i + 1) / 11) * Math.PI - 0.008, far = R + (i === 5 ? 0.46 : 0.36), s = new T.Shape()
      s.absarc(0, 0, R, a, b, false), s.absarc(0, 0, far, b, a, true)
      put(new T.ExtrudeGeometry(s, { depth: i === 5 ? 0.44 : 0.36, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 2, curveSegments: 8 }).translate(0, spring, i === 5 ? -0.22 : -0.18), i % 2 ? deep : pale)
    }
    // Its light falls out onto the ground before it.
    const spill = pool(0xffd9a0, 1, 0.34)
    spill.scale.set(2.6, 1, 3.4), spill.position.set(0, 0.07, 1.1), body.add(spill)
    const step = new T.Mesh(new T.BoxGeometry(W + 0.9, 0.07, 0.8), stone(0xd9ccb2, 1.2, 0.5))
    step.position.y = 0.035
    const opening = new T.Shape()
    opening.moveTo(-W / 2 - 0.05, 0), opening.lineTo(W / 2 + 0.05, 0), opening.absarc(0, H - W / 2, W / 2 + 0.05, 0, Math.PI, false), opening.closePath()
    view = new T.Mesh(new T.ShapeGeometry(opening, 24), new T.ShaderMaterial({
      uniforms: { map: { value: null }, k: { value: 0 } },
      vertexShader: 'varying vec3 q,e;void main(){q=position;e=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      // Where the line from the eye through the opening meets the picture, three metres farther in.
      fragmentShader: `varying vec3 q,e;uniform sampler2D map;uniform float k;void main(){
        vec3 v=q-e;vec2 h=q.xy+v.xy*(3./max(.25,-v.z));
        vec2 u=clamp(vec2(h.x/7.+.5,(h.y+2.6)/7.),.004,.996);
        gl_FragColor=vec4(mix(vec3(1.,.9,.72),texture2D(map,u).rgb*.78,k),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }))
    view.position.z = -0.1
    group.add(body, step, view)
  }
  return {
    /** Shows `which` beyond `goal`, for whoever comes from `p`, on ground where `free(x, z)` holds. */
    show(which, life, goal, p, free, company = []) {
      const url = which && (VIEWS[`./beyond/${which}-${life}.webp`] ?? VIEWS[`./beyond/${which}.webp`])
      if (!url) return void (group.visible = false)
      if (!setLoaded()) return void (asked ||= (loadSet().catch(() => {}), true)) // the stone it is made of comes first
      if (!view) build()
      if (now !== url) {
        now = url, k = 0, key = ''
        const before = view.material.uniforms.map.value
        view.material.uniforms.map.value = null
        before?.dispose()
        loader.load(url, (map) => { if (now !== url) return map.dispose(); map.colorSpace = T.SRGBColorSpace, map.anisotropy = 8, (view.material.uniforms.map.value = map) })
      }
      const far = hypot(p.x - goal[0], p.z - goal[1])
      // It turns to whoever comes, until they are nearly there; then it stays where it stands.
      if (!key || far > 7) {
        const a = atan2(goal[0] - p.x, goal[1] - p.z), spots = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05].flatMap((d) => [2.6, 2, 3.2].map((r) => [a + d, r])).filter(([b, r]) => {
          const x = goal[0] + sin(b) * r, z = goal[1] + cos(b) * r
          return [-1.15, -0.6, 0, 0.6, 1.15].every((s) => free(x + cos(b) * s, z - sin(b) * s))
        })
        // Best where nobody stands between it and whoever comes.
        const open = ([b, r]) => {
          const x = goal[0] + sin(b) * r - p.x, z = goal[1] + cos(b) * r - p.z, l = hypot(x, z)
          return company.every((c) => !c || abs((c[0] - p.x) * z - (c[1] - p.z) * x) / l > 0.75 || (c[0] - p.x) * x + (c[1] - p.z) * z > l * l)
        }
        const at = spots.find(open) ?? spots[0] ?? [a, 2.6]
        key = url
        group.position.set(goal[0] + sin(at[0]) * at[1], 4, goal[1] + cos(at[0]) * at[1])
        group.rotation.y = atan2(p.x - group.position.x, p.z - group.position.z)
      }
      group.visible = true
      view.visible = !!view.material.uniforms.map.value
      if (view.visible) k += (1 - k) * 0.08
      view.material.uniforms.k.value = k
    },
  }
}
