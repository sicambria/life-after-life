import * as T from 'three'
import { outdoor, planting } from './outdoors.js'
import { surface } from '../shared/store.js'
import { across, bank, country, lie, pebble, swell } from './terrain.js'

// [INVENTED] What lies outside every place of the valley one walks into: still water, a far shore with white houses, hills
// one behind the other. Light enough to stand behind any room: about ten draws, no shadows of its own.
const tmp = new T.Color(), { abs } = Math
/** Near things are drawn first, so that nothing is painted which they hide. */
const behind = (o, n) => (o.traverse((m) => (m.renderOrder = n)), o)
const TINT = {
  day: { deep: 0x2a7288, low: 0xc9dde2, high: 0x86bbd6, hill: 0x5f8f7c, glint: 0.6, lit: 0.2 },
  dawn: { deep: 0x3b6f8e, low: 0xffd9b8, high: 0xa9b9e2, hill: 0x6a86a0, glint: 1.2, lit: 0.9 },
  dusk: { deep: 0x3a4f7c, low: 0xffb98c, high: 0x8c86bd, hill: 0x5b5f8e, glint: 1.1, lit: 1.4 },
  night: { deep: 0x122544, low: 0x4a5f92, high: 0x1b2a55, hill: 0x1b2a4a, glint: 0.7, lit: 2.2 },
}
/** A round of still water, `r` metres across the half. `warm` turns what it gives back from sky to lamplight. */
export function still(r, { deep, low, high, opening, sun, clear = false }) {
  const time = { value: 0 }, warm = { value: 0 }
  const mesh = new T.Mesh(new T.CircleGeometry(r, 72).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    transparent: true,
    uniforms: { time, warm, clear: { value: clear ? 1 : 0 }, opening: { value: opening ?? new T.Vector4() }, sun: { value: sun?.position ?? new T.Vector3() }, r: { value: r }, deep: { value: new T.Color(deep) }, low: { value: new T.Color(low) }, high: { value: new T.Color(high) } },
    vertexShader: 'varying vec3 at;varying vec2 q;void main(){q=position.xz;vec4 p=modelMatrix*vec4(position,1.);at=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec3 at;varying vec2 q;uniform float time,warm,r,clear;uniform vec4 opening;uniform vec3 sun,deep,low,high;
      void main(){
        vec3 v=normalize(at-cameraPosition);float d=length(q);vec2 s=vec2(0.);
        for(int i=0;i<4;i++){float k=float(i);vec2 c=.55*r*vec2(sin(k*2.4+time*.05),cos(k*2.4+time*.04));float a=length(q-c)*(9.+k*2.)-time*(.7+.12*k);s+=normalize(q-c+1e-4)*cos(a)*.028;}
        // In the quiet room, trace the reflected ray and the sunlight to the same opening.
        float lit=1.;
        if(opening.x>0.){
          float height=opening.y-at.y;
          float spot=length(q+height*sun.xz/max(.01,sun.y));
          lit=1.-smoothstep(.8,1.05,spot/opening.x);
          s*=.62+.13*lit;
        }
        vec3 m=reflect(v,normalize(vec3(s.x,1.,s.y)));
        float f=.06+.94*pow(1.-clamp(-v.y,0.,1.),4.);
        float hole=smoothstep(.93,.985,m.y),glint=pow(max(0.,1.-length(m.xz*vec2(1.)-vec2(.12,-.1))),14.);
        if(opening.x>0.){
          float skyRadius=length(q+(opening.y-at.y)*m.xz/max(.01,m.y));
          hole=1.-smoothstep(.72,1.24,skyRadius/opening.x);
          glint=hole*.33;
        }
        vec3 sky=mix(mix(low*.42,high*.5,.5),mix(high,low,.35+.65*warm)*1.5,hole);
        vec3 col=mix(deep*(.75+.7*warm),sky,clamp(f+.16+.2*warm,0.,1.))+low*glint*(.25+1.1*warm);
        // In the larger basins the sloping surface focuses light on the floor.
        float alpha=.9;
        if(r>.5){
          float edge=max(0.,r-d),depth=.18;
          vec2 bed=q+depth*refract(v,normalize(vec3(s.x,1.,s.y)),.75).xz;
          // Bright seams where neighbouring wavelets concentrate the same patch of light.
          vec2 wave=bed*5.5+s*2.+.22*sin(bed.yx*8.+time*.45);
          vec2 cell=floor(wave),local=fract(wave);
          float first=4.,second=4.;
          for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
            vec2 offset=vec2(float(i),float(j)),id=cell+offset;
            vec2 phase=vec2(dot(id,vec2(2.73,1.27)),dot(id,vec2(-1.34,2.31)));
            vec2 delta=offset+.5+.31*sin(phase+time*.57)-local;
            float dist=dot(delta,delta);
            second=min(second,max(first,dist));
            first=min(first,dist);
          }
          vec2 footprint=fwidth(wave);
          float light=exp(-12.*(second-first))*(1.-smoothstep(.08,.35,max(footprint.x,footprint.y)));
          float border=smoothstep(0.,depth,edge);
          float rim=1.-smoothstep(.02,.15,edge*max(.1,m.y)+s.x*.35);
          col*=(.46+.54*border)*(.78+.38*light*lit+1.4*s.y);
          col=mix(col,low*.72,clamp(.19*rim+.72*smoothstep(.09,.145,s.x-s.y),0.,1.));
          if(opening.x>0.){
            // Reflected band where the cool wall meets the warm dome.
            float pitch=m.y/max(.01,length(m.xz));
            vec2 wall=q+opening.w*m.xz/max(.01,m.y);
            float drum=length(wall)/opening.z;
            float seam=1.-smoothstep(.01,.09,abs(drum-1.));
            col=mix(col,low*.55,(1.-smoothstep(.72,1.06,drum))*.18*(1.-hole));
            col*=1.-.23*seam+.11*clamp(pitch-.65,-.6,1.)+2.1*s.y;
          }
          alpha=.7+.2*f;
        }
        // A hand's depth of water in a bowl: one sees the bowl through it, and the sky only at a low angle.
        if(clear>0.)alpha=clamp(.14+.85*f+.5*glint+.1*abs(s.x+s.y)*18.,0.,.9);
        gl_FragColor=vec4(col,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }))
  mesh.renderOrder = 4
  return { mesh, time, warm }
}
/**
 * What lies round each place, so that one knows from any side where one is: the colour of its ground and its leaves, how high the
 * hills stand, how many houses there are behind it (`town`) and across the water (`over`), and what its roofs and bushes are like.
 */
export const LANDS = {
  landing: { walk: true, lawn: 0x6d7a45, leaf: [1.25, 1.2, 0.62], town: 4, over: 6, hills: 1.25, hill: 0x7b82a8, bush: [0x6c7a48, 0xb59a5c] },
  ring: { lawn: 0x5d7a3c, leaf: [4.6, 3.1, 11], town: 0, over: 0, hills: 2.3, hill: 0x7f95b8, bush: [0x6f8a58, 0xe7c3cd] },
  terraces: { lawn: 0x8e8d63, leaf: [0.8, 0.95, 0.9], town: 0, over: 7, hills: 2.1, hill: 0xb39a80, bush: [0x56704e, 0x7d8b62], cypress: 34, roof: 0xb9694a },
  grove: { lawn: 0xb39a48, leaf: [1.5, 1.25, 0.5], town: 5, over: 12, hills: 0.75, hill: 0x8b9a62, bush: [0x7d8a3c, 0xc79a3c], roof: 0xb9633f },
  way: { lawn: 0x47642f, town: 17, over: 26, hills: 1 },
  steps: { lawn: 0x3b5540, leaf: [0.7, 0.95, 1.05], town: 0, over: 16, hills: 1.5, bush: [0x2f5148, 0x4b6f63] },
  coil: { lawn: 0x66733f, leaf: [1.15, 1.2, 0.95], town: 2, over: 3, hills: 1.6, hill: 0x8a80b4, bush: [0x66784e, 0x8d80b0], roof: 0xb9694a },
  gate: { lawn: 0x55703a, leaf: [1, 1.1, 0.7], town: 3, over: 10, hills: 0.55, roof: 0xb9694a },
}
export function shore({ sky = 'day', size: [w, d], kind, place = '', way, form }) {
  const group = new T.Group(),
    c = TINT[sky],
    time = { value: 0 },
    near = form === 'landing' ? -2.6 : -d / 2 - (kind === 'yard' ? 1.2 : 1.5), // a jetty goes out from the shore, so the shore is nearer
    low = kind === 'yard' ? -0.35 : -0.9,
    here = LANDS[form] ?? {}, rise = here.hills ?? 1, over = here.over ?? 26
  let seed = 7
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const water = new T.Mesh(
    new T.PlaneGeometry(420, 190).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms: { time, deep: { value: new T.Color(c.deep) }, low: { value: new T.Color(c.low) }, high: { value: new T.Color(c.high) }, glint: { value: c.glint } },
      vertexShader: 'varying vec3 at;void main(){vec4 p=modelMatrix*vec4(position,1.);at=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `varying vec3 at;uniform float time,glint;uniform vec3 deep,low,high;
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1,0),vec2(127.1,311.7)),dot(i+vec2(0,1),vec2(127.1,311.7)),dot(i+vec2(1,1),vec2(127.1,311.7))))*43758.5);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
        void main(){
          vec3 v=normalize(at-cameraPosition);float far=length(at-cameraPosition);
          vec2 q=at.xz*vec2(.55,1.5);float calm=1./(1.+far*.035);
          float a=n(q+vec2(time*.16,time*.3)),b=n(q*2.3-vec2(time*.22,time*.12)),e=n(q*.12+time*.03);
          vec2 s=(vec2(a,b)-.5)*.34*calm;
          float f=pow(1.-clamp(-v.y+s.x*.5,0.,1.),4.);
          vec3 sky=mix(low,high,clamp(-v.y*3.2+s.y*1.6+.12,0.,1.));
          vec3 col=mix(deep*(.75+.35*e),sky,clamp(f*.92+.1,0.,1.));
          float offset=(at.x+at.z*.22-3.)/(5.+far*.1);
          float path=exp(-offset*offset);
          col+=low*glint*path*smoothstep(.62,.86,a*.55+b*.5)*.85;
          gl_FragColor=vec4(col,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  )
  water.position.set(0, low, near - 95)
  group.add(water)
  // Hills, the nearest darkest; each is one strip with a soft outline.
  const hill = new T.Color(c.hill).lerp(new T.Color(here.hill ?? c.hill), 0.6), haze = new T.Color(c.low).lerp(new T.Color(c.high), 0.45)
  const light = { day: 1, dawn: 0.9, dusk: 0.72, night: 0.3 }[sky], other = across({ near, low, rise, hill, haze, dim: light, leaf: here.bush?.[0] })
  group.add(behind(other.mesh, 6))
  // The far shore: white houses among trees, some with a lamp in the window.
  const box = new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), dome = new T.SphereGeometry(0.5, 20, 10, 0, 7, 0, Math.PI / 2),
    many = (g, m, n, put) => {
      const mesh = new T.InstancedMesh(g, m, n), o = new T.Object3D()
      for (let i = 0; i < n; i++) put(o, i), o.updateMatrix(), mesh.setMatrixAt(i, o.matrix)
      mesh.frustumCulled = false
      group.add(mesh)
    },
    flat = (color, k = 0.3) => new T.MeshLambertMaterial({ color: new T.Color(color).lerp(haze, k * 0.6), emissive: new T.Color(color).lerp(haze, k), emissiveIntensity: sky === 'night' ? 0.5 : 0.42, fog: false }),
    homes = [...Array(26)].map(() => [(r() - 0.5) * 190, 2.4 + r() * 3.4, 3 + r() * 4, r()]),
    stands = (i) => { const x = homes[i][0], z = other.begins(x) - 2.4 - homes[i][3] * 9; return [x, other.high(x, z) - 0.3, z] }
  many(box, flat({ day: 0xfdf6ea, dawn: 0xfbe3d2, dusk: 0xe3bcae, night: 0x3b4870 }[sky], 0.18), over, (o, i) => (o.position.set(...stands(i)), o.scale.set(homes[i][2], homes[i][1], 3)))
  many(dome, flat(here.roof ?? 0xd9ac62, 0.3), Math.min(9, over >> 1), (o, i) => (o.position.set(...stands(i * 2)), (o.position.y += homes[i * 2][1]), o.scale.setScalar(homes[i * 2][2] * 0.62)))
  // Woods over there stand in groups of different ages, with open shore between them and low growth along the water.
  const woods = [], low2 = []
  for (let i = 0; i < 900 && woods.length < 190; i++) {
    const x = (r() - 0.5) * 300, back = r() ** 1.5 * 17, z = other.begins(x) - 1.4 - back, k = swell(x / 11 + 90, back / 9)
    if (k < 0.4) continue
    woods.push([x, other.high(x, z) - 0.25, z, (0.35 + 1.3 * r() ** 1.6) * (0.7 + k), r() * 7, new T.Color().setHSL(0.14 + 0.19 * swell(x / 7, 4) + r() * 0.04, 0.3, 0.55 + r() * 0.35), 0.8 + 0.7 * r()])
  }
  for (let i = 0; i < 110; i++) { const x = (r() - 0.5) * 220, z = other.begins(x) - 0.5 - r() * 2.5; low2.push([x, other.high(x, z) - 0.2, z, 0.9 + r() * 1.5, r() * 7, new T.Color().setHSL(0.16 + r() * 0.12, 0.3, 0.8), 0.6 + r() * 0.7]) }
  group.add(behind(planting('distant', sky, woods), 5), behind(planting('bush', sky, low2), 5))
  // Most of the houses have a tiled roof, and a lower part built on.
  many(new T.ConeGeometry(0.78, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0), flat({ day: 0xc58a62, dawn: 0xc98f74, dusk: 0x9a6a68, night: 0x2c3454 }[sky], 0.18), over >> 1, (o, i) => { const k = Math.min(over - 1, i * 2 + 1); o.position.set(...stands(k)), (o.position.y += homes[k][1]), o.scale.set(homes[k][2] * 1.02, 0.9 + homes[k][3] * 0.5, 3.1) })
  many(box, flat({ day: 0xf3e7d2, dawn: 0xf0d4c2, dusk: 0xd3aa9e, night: 0x344064 }[sky], 0.18), over, (o, i) => (o.position.set(...stands(i)), (o.position.x += homes[i][2] * (i % 2 ? 0.62 : -0.62)), o.scale.set(homes[i][2] * 0.7, homes[i][1] * 0.58, 2.6)))
  many(box, new T.MeshBasicMaterial({ color: new T.Color(1.9, 1.25, 0.6).multiplyScalar(c.lit), fog: false }), Math.round(over * 1.7), (o, i) => {
    const h = homes[i % over], [x, y, z] = stands(i % over)
    o.position.set(x + (r() - 0.5) * h[2] * 0.7, y + h[1] * (0.3 + 0.35 * r()), z + 1.56)
    o.scale.set(0.4, 0.65, 0.05)
  })
  // This side: a strip of grass, a stone edge, a landing stage.
  const solid = (g, color, x, y, z, rough = 0.9) => {
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ color, roughness: rough }))
    m.position.set(x, y, z)
    m.receiveShadow = true
    group.add(m)
  }
  if (kind !== 'yard' && !form) {
    solid(new T.BoxGeometry(60, 0.3, 3.4), 0x8fae6b, 0, low + 0.2, -d / 2 - 1.75)
    for (const s of [-1, 1]) {
      const { group: tree } = outdoor('tree', { sky, size: [w, d, 3], kind: 'yard', place, life: 'shore' + s, at: [s, 0] })
      tree.position.set(s * 6.4 + 0.6, low + 0.3, -d / 2 - 2.4)
      group.add(tree)
    }
  }
  // Where steps go down to it, the water is open: no quay, and no jetty.
  const steps = ['gate', 'steps', 'terraces'].includes(form)
  // In the water garden one goes down them, and the last lies just under the water.
  if (steps) for (const [at, long, top, tint = 0xd9d0bf] of form === 'terraces' ? [[-0.925, 0.55, 0], [-0.375, 0.55, -0.13, 0xc6bba6], [0.175, 0.55, -0.26, 0xb3a994], [0.725, 0.55, -0.37, 0x8fa39c]] : [[-0.55, 1.1, 0.01], [0.2, 0.4, -0.13], [0.62, 0.44, -0.27]]) { const m = new T.Mesh(new T.BoxGeometry(90, 0.5, long), surface('ashlar', { u: 37, v: 0.24, tint })); m.position.set(0, top - 0.25, near + 0.6 - at), (m.receiveShadow = true), group.add(m) }
  // The round hall looks out on mornings of its own: no shore of this side reaches into them.
  else if (form === 'mornings');
  else if (form && form !== 'landing' && kind === 'yard') {
    const beach = bank({ near, low, haze, map: meadow(), dim: light, grass: here.lawn }), stones = [], reeds = []
    group.add(beach.mesh)
    for (let i = 0; i < 150; i++) { const x = (r() - 0.5) * 90, big = i % 9 ? 0.05 + 0.13 * r() : 0.22 + 0.3 * r(), z = beach.edge(x) + (r() - 0.35) * 1.1; abs(x - 2.6) > 1.3 && stones.push([x, big > 0.2 ? low + 0.06 : z > beach.edge(x) + 0.35 ? 0.01 : low + 0.1, z, big, r() * 7, new T.Color(0xc2b59a).offsetHSL(0, 0, (r() - 0.5) * 0.2).multiplyScalar(light)]) }
    for (const k of [0, 1]) { const mine = stones.filter((_, i) => i % 2 === k), m = new T.InstancedMesh(pebble(k + 2, 3), surface('rock', { u: 1, normal: 0.9 }), mine.length), o = new T.Object3D(); mine.forEach(([x, y, z, q, turn, hue], i) => (o.position.set(x, y, z), o.scale.setScalar(q), (o.rotation.y = turn), o.updateMatrix(), m.setMatrixAt(i, o.matrix), m.setColorAt(i, hue))), (m.castShadow = m.receiveShadow = true), (m.frustumCulled = false), group.add(m) }
    for (let i = 0; i < 17; i++) { const a = (r() - 0.5) * 80; if (abs(a - 2.6) > 3) for (let j = 0; j < 26; j++) { const x = a + (r() - 0.5) * 3.4, z = beach.edge(x) - 0.1 - r() * 0.9; reeds.push([x, low - 0.08, z, 4.5 + r() * 2, r() * 7, new T.Color().setHSL(0.19 + r() * 0.05, 0.34, 0.2 + r() * 0.1), 1.9 + r() * 0.9]) } }
    group.add(planting('grass', sky, reeds))
  } else solid(new T.BoxGeometry(68, 0.55, 0.45), 0xd9d0bf, 0, form === 'landing' ? -0.35 : low + (kind === 'yard' ? 0.2 : 0.1), form === 'landing' ? near : near - 1.9)
  if (kind === 'yard' && !form) {
    // A garden with white walls on three sides, open to the water on the fourth.
    const white = new T.MeshStandardMaterial({ color: 0xf1e9da, roughness: 0.95 }), cap = new T.MeshStandardMaterial({ color: 0xc98f6b, roughness: 0.9 }),
      wall = (x, z, long, turn) => {
        if (long < 0.1) return
        for (const [m, high, y, deep] of [[white, 1.7, 0.85, 0.26], [cap, 0.09, 1.74, 0.4]]) {
          const b = new T.Mesh(new T.BoxGeometry(long, high, deep), m)
          b.position.set(x, y, z)
          b.rotation.y = turn
          b.castShadow = b.receiveShadow = true
          group.add(b)
        }
      },
      back = d / 2 + 0.9, front = -d / 2 - 1.2
    for (const s of [-1, 1]) {
      const x = s * (w / 2 + 0.2), gap = way && Math.sign(way[0]) === s && Math.abs(way[0]) > w / 2 - 0.6 ? way[1] : null
      if (gap === null) wall(x, (front + back) / 2, back - front, Math.PI / 2)
      else for (const [a, b] of [[front, gap - 0.62], [gap + 0.62, back]]) wall(x, (a + b) / 2, b - a, Math.PI / 2)
    }
    wall(0, back, w + 0.6, 0)
    // Trees beyond them.
    for (const [i, x, z, tallness] of [[1, -w / 2 - 2.6, 0.5, 1.5], [3, 1.6, back + 2.6, 1.6]]) {
      const { group: tree } = outdoor('tree', { sky, size: [w, d, 3], kind, place, life: 'over' + i, at: [i, 0] })
      tree.position.set(x, 0, z)
      tree.scale.setScalar(tallness)
      group.add(tree)
    }
  }
  if (form) land({ form, here, ground0: form === 'landing' ? 0 : 1.1, group, sky, clear: form === 'mist' ? 30 : 15, near, hill, haze, r, lit: c.lit })
  const boards = [], o = new T.Object3D()
  for (let i = 0; i < 26; i++) boards.push(i)
  const jetty = new T.InstancedMesh(new T.BoxGeometry(1.7, 0.06, 0.3), new T.MeshStandardMaterial({ color: 0xa78a68, roughness: 0.85 }), 26)
  for (const i of boards) (o.rotation.y = (r() - 0.5) * 0.02), o.position.set(2.6, low + 0.34, near - 2.2 - i * 0.33), o.updateMatrix(), jetty.setMatrixAt(i, o.matrix)
  if (form !== 'landing' && !steps) group.add(jetty)
  for (let i = 0; form !== 'landing' && !steps && i < 4; i++) for (const s of [-0.8, 0.8]) solid(new T.CylinderGeometry(0.06, 0.07, 1.5, 10), 0x7a624a, 2.6 + s, low + 0.05, near - 3 - i * 2.4)
  group.userData.time = time
  group.userData.fog = [60, 420]
  // One hour goes over into another, for whoever sits here long enough: `k` is how far.
  const was = []
  group.userData.hour = (other, k) => {
    const to = TINT[other], dim = { day: 1, dawn: 0.86, dusk: 0.7, night: 0.34 }, far = new T.Color(to.low).lerp(new T.Color(to.high), 0.45).multiplyScalar(dim[other])
    if (!was.length) {
      const all = new Set()
      group.traverse((m) => m.isMesh && m !== water && [m.material].flat().forEach((one) => one.fog === false && one.color && all.add(one)))
      for (const m of all) was.push([m, m.color.clone(), m.emissive?.clone(), m.userData.haze?.value.clone()])
    }
    for (const key of ['deep', 'low', 'high']) water.material.uniforms[key].value.set(c[key]).lerp(tmp.set(to[key]), k)
    water.material.uniforms.glint.value = c.glint + (to.glint - c.glint) * k
    for (const [m, colour, glow, air] of was) {
      if (air) m.userData.haze.value.copy(air).lerp(far, k)
      if (m.userData.pane) m.emissive.copy(glow).lerp(tmp.setRGB(1.7, 1.05, 0.45), to.lit > 1 ? k : 0), (m.emissiveIntensity = 0.16 + 0.84 * (to.lit > 1 ? k : 0))
      else if (m.emissive) m.color.copy(colour).multiplyScalar(1 + (dim[other] / dim[sky] - 1) * k), m.emissive.copy(glow).lerp(far, 0.75 * k)
      else if (m.color.r <= 1) m.color.copy(colour).lerp(far, 0.7 * k)
    }
  }
  return group
}

let grown
/** Uneven grass, seen from a few steps off. */
function meadow() {
  if (grown) return grown
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 512 }), g = c.getContext('2d')
  g.fillStyle = '#d4d4d4', g.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 26000; i++) { const x = Math.random() * 512, y = Math.random() * 512, l = 5 + Math.random() * 11, k = 120 + Math.random() * 135; g.strokeStyle = `rgba(${k * 1.02},${k},${k * 0.8},.5)`; for (const [p, q] of [[0, 0], [-512, 0], [0, -512], [512, 0], [0, 512]]) g.beginPath(), g.moveTo(x + p, y + q), g.lineTo(x + p + (Math.random() - 0.5) * 5, y + q - l), g.stroke() }
  grown = new T.CanvasTexture(c)
  grown.wrapS = grown.wrapT = T.RepeatWrapping
  grown.repeat.set(90, 90)
  grown.anisotropy = 8
  grown.colorSpace = T.SRGBColorSpace
  return grown
}
/** The country behind a place that stands open: meadow, gardens with white houses among them, and hills all round. */
function land({ form, here, ground0, group, sky, clear, near, hill, haze, r, lit }) {
  const PI = Math.PI, dim = { day: 1, dawn: ground0 ? 0.86 : 2.1, dusk: 0.7, night: 0.34 }[sky]
  const beds = form === 'terraces' ? [[-4, 2, 4.6], [5.5, 9, 5.6], [-7, 18, 7], [8, 28, 8]].map(([x, z, q]) => [x, near + 2 + clear + z, q]) : [], high = lie({ near, clear: clear + 2, hills: here.hills, beds })
  group.add(behind(country({ near, from: ground0, high, lawn: here.lawn ?? 0x47642f, hill, haze, dim, map: meadow(), beds }), 5))
  const o = new T.Object3D(), many = (g, m, list) => {
    const mesh = new T.InstancedMesh(g, m, list.length)
    list.forEach(([x, y, z, a, b, c, turn, hue], i) => { o.position.set(x, y + high(x, z), z), o.scale.set(a, b, c), (o.rotation.y = turn ?? 0), o.updateMatrix(), mesh.setMatrixAt(i, o.matrix), hue && mesh.setColorAt(i, hue) })
    mesh.frustumCulled = false
    group.add(mesh)
  }
  const spot = (from, to) => { const a = (r() - 0.5) * PI * 1.02, q = from + (to - from) * r(); return [q * Math.sin(a), near + 2 + q * Math.cos(a)] }
  // What one finds on turning round is each place's own: `near` says where the garden's trees stand there, from the threshold back.
  const lane = (x, z) => [x, near + 2 + clear + z], jog = (k) => (r() - 0.5) * k
  const own = {
    // An avenue going up to a house with a lit door.
    gate: { trees: (i, k) => lane((i % 2 ? 1 : -1) * (4.4 + jog(0.3)), (i >> 1) * 6 + k * 3), scale: [1.3, 0.25] },
    // Lavender in rows over the whole slope, and hardly a tree.
    coil: { trees: (i, k) => lane((k ? 1 : -1) * (13 + i * 4.5), 4 + i * 5 + jog(5)), n: 5, scale: [1.2, 0.5] },
    // An old orchard, white with blossom, where new trees have come up between the first ones.
    ring: { trees: (i, k) => lane(((i % 5) - 2) * 7.5 + (k ? 3.5 : 0) + jog(5), 2.5 + Math.floor(i / 5) * 9 + k * 4.5 + jog(4)), n: 15, scale: [0.72, 0.75] },
    // A wood, close and dark, and a stair of lights going up into it.
    steps: { trees: (i, k) => { const s = i % 2 ? 1 : -1; return lane(s * (3.6 + r() * 17), r() * 24 + k) }, n: 21, scale: [1.6, 0.9] },
    // Two great trees, a bridge, and pools down the slope.
    terraces: { trees: (i, k) => lane((k ? 1 : -1) * (9 + i * 6), 2 + i * 9), n: 4, scale: [2.3, 0.4] },
    // Fields with low walls between them, and a single line of trees.
    grove: { trees: (i, k) => lane(-34 + i * 5.4 + k * 2.7 + jog(3.4), 17 + jog(7)), scale: [1, 0.75] },
    // A street of houses with their lamps lit.
    way: { trees: (i, k) => lane((i % 2 ? 1 : -1) * 8.2, 3 + (i >> 1) * 11 + k * 5.5), n: 7, scale: [1.15, 0.2] },
  }[form]
  const stones = { terraces: [1.2, 7.5], steps: [1.6, 8.6], gate: [0.6, 6.1], landing: [3.4, 6.6] }[form], paved = (x, z) => !!stones && Math.hypot(x, z - stones[0]) < stones[1]
  const leaf = here.leaf, feet = []
  // Near by they are the trees of the garden itself, each kind made once and set down many times.
  const one = new T.Matrix4(), size = new T.Vector3(), at = new T.Vector3(), turned = new T.Quaternion(), up = new T.Vector3(0, 1, 0), lean = new T.Quaternion(), tip = new T.Euler()
  for (const kind of [0, 1]) {
    const n = own?.n ?? 13
    const { group: tree } = outdoor('tree', { sky, size: [12, 9, 3], kind: 'yard', place: 'land', life: 'land' + kind, at: [kind, 5] }), spots = [...Array(n)].map((_, i) => own ? [own.trees(i, kind), own.scale[0] + r() * own.scale[1], r() * 7] : [spot(clear, 50), 1.5 + r() * 1.1, r() * 7])
    feet.push(...spots)
    tree.updateMatrixWorld(true)
    tree.traverse((m) => {
      if (!m.isMesh || m.isInstancedMesh) return
      const own = m.material.clone()
      if (leaf && own.alphaTest) own.color.setRGB(...leaf).multiplyScalar(dim)
      Object.assign(own, { fog: false, onBeforeCompile: m.material.onBeforeCompile, customProgramCacheKey: m.material.customProgramCacheKey })
      const copy = new T.InstancedMesh(m.geometry, own, n)
      spots.forEach(([[x, z], s, turn], i) => copy.setMatrixAt(i, one.compose(at.set(x, high(x, z) - 0.1, z), turned.setFromAxisAngle(up, turn).multiply(lean.setFromEuler(tip.set(0.13 * Math.sin(i * 7.3 + kind), 0, 0.13 * Math.sin(i * 4.1 + 2)))), size.set(s * (0.9 + 0.22 * swell(i * 3.3, kind)), s, s)).multiply(m.matrixWorld)))
      if (own.alphaTest) spots.forEach((_, i) => copy.setColorAt(i, tmp.setHSL(0.16 + 0.1 * Math.sin(i * 5.7 + kind * 2), 0.28, 0.72 + 0.16 * Math.sin(i * 3.1))))
      copy.frustumCulled = false
      group.add(copy)
    })
  }
  const homes = [], roofs = [], panes = []
  const hue = (l = 0.62) => new T.Color().setHSL(0.13 + r() * 0.17, 0.3, l - 0.14 + r() * 0.2), wood = [], under = [], tall = []
  // Woods in stands, thick where the ground is hollow, with clearings between them; then single trees up the slopes.
  for (let i = 0; i < 420 && wood.length < (form === 'steps' ? 70 : 220); i++) {
    const [x, z] = spot(i < 300 ? 44 : 78, i < 300 ? 88 : 116)
    swell(x / 14 + 5, z / 14) > 0.42 && high(x, z) < 10 && wood.push([x, high(x, z) - 0.3, z, 1 + r() * 1.1, r() * 7, hue()])
  }
  group.add(behind(planting('distant', sky, wood), 4))
  // What grows at the feet of the trees, and in drifts between them.
  for (const [[x, z], s] of feet) {
    for (let k = 0; k < (form === 'steps' ? 1 : 2); k++) { const a = r() * 7, q = s * (0.9 + r() * 1.4), u = x + q * Math.sin(a), v = z + q * Math.cos(a); Math.hypot(u, v) > clear - 2 && form !== 'coil' && abs(u) > 3.4 && under.push([u, high(u, v) - 0.06, v, 0.55 + r() * 0.75, r() * 7, hue(0.86)]) }
    for (let k = 0; k < 26; k++) { const a = r() * 7, q = 0.25 + s * r() * 1.7, u = x + q * Math.sin(a), v = z + q * Math.cos(a); paved(u, v) || tall.push([u, high(u, v) - 0.05, v, 1.9 + r() * 1.5, r() * 7, new T.Color(here.lawn ?? 0x47642f).offsetHSL((r() - 0.5) * 0.04, 0, -0.1 + r() * 0.1), 1.1 + r() * 0.6]) }
  }
  for (let i = 0; i < 7600 && tall.length < 4300; i++) {
    const a = (r() - 0.5) * PI, q = clear - 3 + r() ** 1.5 * 34, x = q * Math.sin(a), z = near + 2 + q * Math.cos(a)
    const lush = swell(x / 5 + 31, z / 5)
    if (lush < 0.3 + 0.25 * r() || abs(x) < 2.2 || paved(x, z) || beds.some(([u, v, w]) => Math.hypot(x - u, z - v) < w * 1.1)) continue
    tall.push([x, high(x, z) - 0.05, z, 0.9 + 3.6 * Math.max(0, lush - 0.3) + r() * 0.9, r() * 7, new T.Color(here.lawn ?? 0x47642f).lerp(tmp.set(0xc9b778), r() * 0.35).offsetHSL(0, 0, -0.09 + r() * 0.08), 1 + r() * 0.8])
  }
  // Houses that belong to one place stand nearer, and somebody is at home.
  // A wall in its own shade of lime, a pitched roof or a dome, a door, shutters, a chimney, and a lower part built on.
  const house = (x, z, w, h, turn, domed = true) => {
    const lists = [homes, slabs, roofs, gables, timber, panes], had = lists.map((l) => l.length)
    const front = [Math.sin(turn), Math.cos(turn)], y = high(x, z), lime = new T.Color(0xe9dcc6).lerp(tmp.set([0xe2c3a0, 0xf3ead9, 0xd9c6b4][(r() * 3) | 0]), r()), before = (a, b) => [x + front[1] * a + front[0] * b, z - front[0] * a + front[1] * b]
    homes.push([x, y + h / 2 - 0.4, z, w, h + 0.8, 4, turn, lime]), slabs.push([x, y - 0.3, z, w + 0.5, 1, 4.5, turn])
    if (domed) roofs.push([x, y + h, z, w * 0.33, w * 0.3, w * 0.33]), slabs.push([x, y + h + 0.06, z, w + 0.5, 0.2, 4.5, turn])
    else {
      const side = r() < 0.5 ? -1 : 1, [u, v] = before(side * w * 0.64, -0.3), low = h * 0.62, [a, b] = before(-side * w * 0.28, -0.8)
      gables.push([x, y + h - 0.02, z, w + 0.7, 1.15 + w * 0.09, 4.9, turn, new T.Color(0xb56a48).offsetHSL(jog(0.03), jog(0.1), jog(0.08))])
      homes.push([u, y + low / 2 - 0.4, v, w * 0.5, low + 0.8, 3.3, turn, lime]), gables.push([u, y + low - 0.02, v, w * 0.5 + 0.5, 0.95, 4, turn, new T.Color(0xa9654a).offsetHSL(jog(0.03), jog(0.1), jog(0.08))])
      homes.push([a, y + h + 0.95, b, 0.46, 1.5, 0.46, turn, lime])
    }
    for (let k = 0; k < 2; k++) { const [u, v] = before(0, 2.5 + k * 0.45); slabs.push([u, y + 0.14 - k * 0.17, v, 1.9 + k * 0.5, 0.17, 0.5, turn]) }
    { const [u, v] = before(0, 2.03), [a, b] = before(0.16, 2.1); slabs.push([u, y + 0.34 * h + 0.34 * h * 0.9, v, 1.15, 0.16, 0.3, turn]), timber.push([a + front[1] * 0.42, y + h * 0.33, b - front[0] * 0.42, 0.07, h * 0.62, 0.5, turn]) }
    for (const k of [-1, 1]) for (const e of [-1, 1]) { const [u, v] = before(k * w * 0.3 + e * 0.52, 2.05); timber.push([u, y + h * 0.55, v, 0.3, 1.16, 0.05, turn]) }
    for (const k of [-1, 1]) for (let q = 0; q < 3; q++) { const [u, v] = before(k * (w * 0.3 + jog(0.9)), 2.7 + jog(0.3)); under.push([u, high(u, v) - 0.05, v, 0.45 + r() * 0.35, r() * 7, hue(0.86)]) }
    for (const k of [-1, 0, 1]) { const [u, v] = before(k * w * 0.3, 2.03); panes.push([u, y + (k ? h * 0.55 : h * 0.34), v, 0.7, k ? 1.1 : h * 0.62, 0.04, turn]) }
    lists.forEach((l, i) => l.slice(had[i]).forEach((o) => (o[1] -= high(o[0], o[2])))) // all of it stands level, whatever the slope
  }
  let stand
  const spires = [], flowers = []
  const o0 = near + 2 + clear, glows = [], slabs = [], ponds = [], rows = [], spikes = [], timber = [], rubble = [], pads = [], blooms = [], gables = []
  for (let i = 0; i < (here.town ?? 17); i++) { const [x, z] = spot(34, 78); house(x, z, 5 + r() * 3, 2.9 + r() * 1.9, Math.atan2(-x, near - z) + jog(0.5), i % 4 === 3) }
  // Cypresses, in twos and threes, tall and dark.
  for (let i = 0; i < (here.cypress ?? 0); i++) {
    if (i % 3 === 0) stand = spot(clear + 6, 58)
    const x = stand[0] + jog(5), z = stand[1] + jog(5), t = new T.Color().setHSL(0.3 + jog(0.04), 0.3, 0.5 + jog(0.12)), wide = 0.85 + r() * 0.3
    // Each is one dense bush over another, narrower and narrower.
    for (let k = 0; k < 5; k++) spires.push([x + jog(0.08), high(x, z) - 0.2 + k * 1.05, z + jog(0.08), wide * (1.15 - k * 0.19), r() * 7, t, 1.5 + k * 0.3])
  }
  if (form === 'landing') house(-7.5, near + 41, 6.4, 3.5, PI - 0.25, false), house(9, near + 49, 7.2, 4.1, PI + 0.3, false)
  if (form === 'gate') {
    for (let i = 0; i < 46; i++) paved(0, o0 - 8.4 + i * 0.95) || slabs.push([jog(0.2), -0.03, o0 - 8 + i * 0.95, 2.1, 0.06, 0.8, jog(0.05)])
    house(0, o0 + 38, 9, 5, PI)
  }
  if (form === 'coil') for (let i = 0; i < 17; i++) for (let j = 0; j < 116; j++) {
    const at = [-46 + j * 0.8 + jog(0.3), o0 - 6 + i * 2.5 + jog(0.12)], hue = () => new T.Color(0x9b8cc9).offsetHSL(jog(0.05), 0, jog(0.14)).multiplyScalar(dim * 0.8)
    const near = Math.hypot(at[0], at[1])
    if (near < 8.6) continue // the path itself is planted stalk by stalk
    const low = near < 20 ? 0.45 : 1 // close by one sees flowers, and only far off a mound
    rows.push([at[0], 0.1 * low - 0.02, at[1], 0.5 + jog(0.12), (0.3 + jog(0.08)) * low, 0.42, 0, new T.Color(0x5f7350).lerp(hue(), 0.35).multiplyScalar(dim)])
    for (let k = 0; k < (near < 20 ? 44 : i < 6 ? 12 : 0); k++) spikes.push([at[0] + jog(0.95), (near < 20 ? 0.28 : 0.36) + jog(0.16), at[1] + jog(0.75), 0.02 + i * 0.003, 0.13 + jog(0.05), 0.02 + i * 0.003, 0, hue()])
  }
  if (form === 'ring') for (let i = 0; i < 1500; i++) { const a = r() * 7, q = Math.sqrt(r()) * 2.6, [[x, z]] = feet[i % feet.length]; rows.push([x + q * Math.sin(a), -0.03, z + q * Math.cos(a), 0.034, 0.01, 0.026, r() * 6, new T.Color(0xf3dbe0)]) }
  if (form === 'steps') for (let i = 0; i < 15; i++) { slabs.push([0, 0.05 + i * 0.16, o0 - 4 + i * 1.7, 2.6, 0.2 + i * 0.32, 1.75, 0]); for (const s of [-1, 1]) glows.push([s * 1.5, 0.45 + i * 0.32, o0 - 4 + i * 1.7, 0.07, 0.1, 0.07]) }
  // Ponds down the slope, each with a margin of stones, reeds on its far side and lilies where it is still.
  // A way of flat stones, from the gap in the wall up toward the houses.
  if (here.walk) {
    const spots = []
    for (let i = 0, z = near + 13.1; i < 34; i++) { const x = 1.5 * Math.sin(i * 0.19) * Math.min(1, i / 9) + (r() - 0.5) * 0.16; spots.push([x, high(x, z), z, 0.36 + r() * 0.16, r() * 7]), (z += 0.78 + r() * 0.12) }
    const flags = new T.InstancedMesh(pebble(9, 3), surface('rock', { u: 1, normal: 0.6, tint: 0xe2d6bd }), spots.length), o = new T.Object3D()
    spots.forEach(([x, y, z, s, a], i) => (o.position.set(x, y - 0.045, z), o.rotation.set(0, a, 0), o.scale.set(s * 1.25, 0.07, s), o.updateMatrix(), flags.setMatrixAt(i, o.matrix)))
    flags.receiveShadow = true
    group.add(behind(flags, 5))
  }
  for (const [x, z, q] of beds) {
    const y = high(x, z), water = still(0.5, { deep: 0x23606c, low: 0xe9dcc2, high: 0x8fc0d6 })
    water.mesh.position.set(x, y + 0.02, z), water.mesh.scale.set(q * 2, 1, q * 1.6), (water.mesh.material.fog = false), group.add(water.mesh), ponds.push(water)
    for (let i = 0; i < q * 30; i++) { const a = i * 2.39996 + jog(0.1), w = q * (0.99 + 0.07 * r()), s = i % 6 ? 0.1 + 0.12 * r() : 0.26 + 0.2 * r(); rubble.push([x + w * Math.cos(a), 0.01, z + 0.8 * w * Math.sin(a), s * 1.3, s * 0.75, s, r() * 7, new T.Color(0xc4b89e).offsetHSL(0, 0, jog(0.2)).multiplyScalar(dim)]) }
    for (let i = 0; i < q * 22; i++) { const a = PI * (0.1 + 0.8 * swell(i * 0.31, q)) + jog(0.3), w = q * (0.9 + 0.17 * r()), u = x + w * Math.cos(a), v = z + 0.8 * w * Math.sin(a); tall.push([u, y - 0.03, v, 4.6 + r() * 2.4, r() * 7, new T.Color().setHSL(0.2 + r() * 0.05, 0.34, 0.17 + r() * 0.1), 1.9 + r()]) }
    for (let i = 0; i < q * 5; i++) { const a = r() * 7, w = q * (0.35 + 0.45 * r()), s = 0.16 + 0.14 * r(); pads.push([x + w * Math.cos(a), 0.035, z + 0.8 * w * Math.sin(a), s, 1, s, r() * 7, new T.Color().setHSL(0.27 + jog(0.05), 0.36, 0.24 + jog(0.1)).multiplyScalar(dim)]), i % 4 || blooms.push([pads.at(-1)[0] + 0.1, 0.09, pads.at(-1)[2], 0.09, 0.07, 0.09, r() * 7, new T.Color(0xf8e6ee)]) }
  }
  // Walls of stones picked from the field, one on the other without mortar, and here and there one that has fallen down.
  if (form === 'grove') for (let i = 0; i < 3; i++) for (let j = 0; j < 190; j++) {
    const x = -36 + j * 0.38, z = o0 + 3 + i * 9 + Math.sin(x * 0.16 + i) * 1.5, gap = swell(x / 5, i * 7) < 0.17
    for (let k = 0; k < (gap ? 1 : 4); k++) rubble.push([x + jog(0.2), 0.02 + k * 0.17 + jog(0.03), z + jog(gap ? 1.4 : 0.16), 0.24 + r() * 0.09, 0.17 + r() * 0.05, 0.26 - k * 0.02, r() * 7, new T.Color(0xb9ae98).offsetHSL(jog(0.03), jog(0.05), jog(0.2)).multiplyScalar(dim)])
  }
  if (form === 'way') {
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) house(s * (13.5 + (i % 2)), o0 + 1 + i * 9, 6 + r() * 1.5, 3.4 + r() * 1.4, -s * PI / 2)
    for (let i = 0; i < 44; i++) slabs.push([jog(0.2), -0.03, o0 - 6 + i * 1.1, 3, 0.06, 0.95, jog(0.04)])
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) slabs.push([s * 2.5, 1.2, o0 - 3 + i * 7, 0.07, 2.4, 0.07]), glows.push([s * 2.5, 2.5, o0 - 3 + i * 7, 0.14, 0.18, 0.14])
  }
  const soft = (color, more = {}) => new T.MeshLambertMaterial({ color: new T.Color(color).multiplyScalar(dim), emissive: haze, emissiveIntensity: sky === 'night' ? 0.12 : 0.16, fog: false, ...more })
  if (slabs.length) many(new T.BoxGeometry(1, 1, 1), soft(0xd6c8ae), slabs)
  if (rows.length) many(new T.SphereGeometry(1, 9, 6), new T.MeshLambertMaterial({ fog: false }), rows)
  if (spikes.length) many(new T.SphereGeometry(1, 4, 3), new T.MeshLambertMaterial({ fog: false }), spikes)
  if (glows.length) many(new T.SphereGeometry(1, 12, 8), new T.MeshBasicMaterial({ color: new T.Color(2.6, 1.6, 0.7), fog: false }), glows)
  const tones = { ring: [0xf7f2e6, 0xe9d36a], grove: [0xd0533a, 0xe9c04a], terraces: [0xe7e0f2, 0x8c7fc0], gate: [0xf2b8c6, 0xf7f0e4], steps: [0xbfc6ee, 0xf1e9d8], way: [0xe8a7b6, 0xf3e3b0] }[form]
  if (tones) for (let i = 0; i < 2600 && flowers.length < 900; i++) {
    const a = (r() - 0.5) * PI, q = clear - 3 + r() ** 1.3 * 30, x = q * Math.sin(a), z = near + 2 + q * Math.cos(a), k = swell(x / 4 + 70, z / 4)
    if (k < 0.62 || abs(x) < 2.2 || paved(x, z) || beds.some(([u, v, w]) => Math.hypot(x - u, z - v) < w * 1.15)) continue
    const s = 0.02 + 0.022 * r()
    flowers.push([x, 0.2 + 0.16 * r(), z, s, s * 0.55, s, r() * 7, new T.Color(tones[k > 0.76 || r() < 0.2 ? 1 : 0]).multiplyScalar(dim)])
  }
  if (flowers.length) many(new T.IcosahedronGeometry(1, 1), new T.MeshLambertMaterial({ fog: false }), flowers)
  group.add(behind(planting('grass', sky, [...tall, ...flowers.map(([x, , z, s]) => [x, high(x, z) - 0.05, z, 2.4 + s * 30, x * 9, new T.Color(here.lawn ?? 0x47642f).offsetHSL(0, 0, -0.05), 1.3])]), 3))
  if (form !== 'landing') group.add(behind(planting('bush', sky, [...under, ...spires]), 2))
  if (timber.length) many(new T.BoxGeometry(1, 1, 1), soft(form === 'coil' ? 0x6f6fa0 : 0x58808a), timber)
  if (rubble.length) many(pebble(5, 2), surface('rock', { u: 1, normal: 0.9, fog: false }), rubble)
  if (pads.length) many(new T.CircleGeometry(1, 22, 0.25, 5.8).rotateX(-PI / 2), new T.MeshLambertMaterial({ fog: false }), pads), many(new T.IcosahedronGeometry(1, 1), new T.MeshLambertMaterial({ fog: false, flatShading: true }), blooms)
  many(new T.BoxGeometry(1, 1, 1), soft(0xffffff), homes)
  if (gables.length) { // two slopes that stand out over the wall, and the wall going up between them
    const roof = new T.BufferGeometry()
    roof.setAttribute('position', new T.Float32BufferAttribute([-.5,0,.5, .5,0,.5, .5,1,0, -.5,0,.5, .5,1,0, -.5,1,0, .5,0,-.5, -.5,0,-.5, -.5,1,0, .5,0,-.5, -.5,1,0, .5,1,0, .5,0,.5, .5,0,-.5, .5,1,0, -.5,0,-.5, -.5,0,.5, -.5,1,0, -.5,0,-.5, .5,0,-.5, .5,0,.5, -.5,0,-.5, .5,0,.5, -.5,0,.5], 3)), roof.computeVertexNormals()
    many(roof, soft(0xffffff, { side: T.DoubleSide }), gables)
  }
  many(new T.SphereGeometry(1, 24, 12, 0, 7, 0, PI / 2), soft(here.roof ?? 0xd8b777), roofs)
  many(new T.BoxGeometry(1, 1, 1), sky === 'day' ? Object.assign(soft(0x6b8796), { userData: { pane: true } }) : new T.MeshBasicMaterial({ color: new T.Color(1.9, 1.25, 0.6).multiplyScalar(Math.min(1.4, lit)), fog: false }), panes)
}
