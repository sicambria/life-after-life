import { reef, coast } from './reef.js'
import { hold, pad } from '../shared/touch.js'
import { engrave } from '../shared/ornaments.js'
import { t } from '../shared/locale.js'
import { tex } from '../base.js'
import './swim.css'

const { sin, cos, PI } = Math
const clamp = (n, min, max) => Math.min(max, Math.max(min, n))

// Loft elliptical sections along each anatomical axis. x points towards the beak.
function dolphin(T) {
  const points = [],
    colors = [],
    index = []
  function loft(sections, axis, tone) {
    const rings = 24,
      start = points.length / 3
    const center = new T.CatmullRomCurve3(
      sections.map(([x, y, z]) => new T.Vector3(x, y, z)),
      false,
      'catmullrom',
    )
    const widths = new T.CatmullRomCurve3(
      sections.map(([, , , w, h]) => new T.Vector3(w, h, 0)),
      false,
      'catmullrom',
    )
    for (let i = 0; i <= (sections.length - 1) * 4; i++) {
      const t = i / ((sections.length - 1) * 4),
        p = center.getPoint(t),
        r = widths.getPoint(t)
      for (let j = 0; j < rings; j++) {
        const a = (j / rings) * 2 * PI,
          u = cos(a) * r.x,
          v = sin(a) * r.y
        const pt = p.clone()
        if (axis === 'x') {
          pt.y += u
          pt.z += v
        }
        if (axis === 'y') {
          pt.x += u
          pt.z += v
        }
        if (axis === 'z') {
          pt.x += u
          pt.y += v
        }
        points.push(...pt.toArray())
        const belly = clamp((-cos(a) - 0.16 + 0.14 * sin(p.x * 6)) * 1.74, 0, 1)
        const shade = tone ?? 0.39 + 0.51 * belly - 0.2 * cos(a)
        colors.push(shade * 0.89, shade, shade * 1.04)
        if (i > 0) {
          const a = start + i * rings + j,
            b = start + i * rings + ((j + 1) % rings)
          index.push(a - rings, b - rings, b, b, a, a - rings)
        }
      }
    }
  }
  loft(
    [
      [-1.4, 0.02, 0, 0, 0],
      [-1.28, 0.025, 0, 0.074, 0.045],
      [-1.04, 0.04, 0, 0.105, 0.07],
      [-0.69, 0.07, 0, 0.15, 0.12],
      [-0.23, 0.078, 0, 0.257, 0.235],
      [0.22, 0.045, 0, 0.316, 0.28],
      [0.62, 0.026, 0, 0.278, 0.248],
      [0.88, 0.033, 0, 0.23, 0.193],
      [1.02, 0.015, 0, 0.172, 0.155],
      [1.11, -0.027, 0, 0.085, 0.116],
      [1.22, -0.033, 0, 0.054, 0.084],
      [1.345, -0.02, 0, 0.039, 0.062],
      [1.38, -0.017, 0, 0, 0],
    ],
    'x',
  )
  loft(
    [
      [-0.13, 0.24, 0, 0.285, 0.074],
      [-0.15, 0.36, 0, 0.17, 0.055],
      [-0.192, 0.46, 0, 0.085, 0.03],
      [-0.292, 0.58, 0, 0.04, 0.017],
      [-0.37, 0.62, 0, 0, 0],
    ],
    'y',
    0.23,
  )
  for (const s of [-1, 1]) {
    loft(
      [
        [-1.31, 0.025, 0, 0.17, 0.048],
        [-1.35, 0.025, s * 0.12, 0.19, 0.043],
        [-1.41, 0.017, s * 0.29, 0.12, 0.028],
        [-1.53, -0.023, s * 0.49, 0, 0],
      ],
      'z',
      0.28,
    )
    loft(
      [
        [0.45, -0.126, s * 0.153, 0.15, 0.064],
        [0.378, -0.21, s * 0.28, 0.143, 0.045],
        [0.21, -0.32, s * 0.427, 0.093, 0.029],
        [-0.015, -0.38, s * 0.543, 0, 0],
      ],
      'z',
      0.34,
    )
    loft(
      [
        [0.91, -0.004, s * 0.18, 0.035, 0.03],
        [0.91, -0.004, s * 0.203, 0, 0],
      ],
      'z',
      0.015,
    )
  }
  // Extend a dark crease across the beak.
  loft(
    [
      [0.925, -0.045, 0, 0, 0],
      [1.02, -0.061, 0, 0.006, 0.146],
      [1.1, -0.062, 0, 0.005, 0.12],
      [1.22, -0.057, 0, 0.004, 0.087],
      [1.34, -0.04, 0, 0.004, 0.061],
      [1.374, -0.034, 0, 0, 0],
    ],
    'x',
    0.04,
  )
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

const common = `
uniform float clock;
uniform vec3 wakes[5];
uniform sampler2D rock,sky,water;
varying vec3 p,n;
const vec3 sun=vec3(.37,.45,-.81);
float ripple(vec2 s){
 vec2 a=texture2D(water,s*.064+vec2(.021,.016)*clock).xy-.5;
 vec2 b=texture2D(water,s*.114+vec2(.007,-.027)*clock).yx-.5;
 return pow(max(0.,1.-length(a+b)*2.7),4.);
}
vec3 tint(vec3 rgb){
 vec3 ray=p-cameraPosition;
 float depth=length(ray);
 if(cameraPosition.y>0.)return mix(rgb,vec3(.96,.83,.67),1.-exp(-depth*.006));
 float line=ray.x-ray.y*.35;
 float shaft=.5+.24*sin(line*3./depth*10.+clock*.38)+.21*sin(line*79./depth-clock*.24);
 vec3 haze=mix(vec3(.014,.157,.24),vec3(.18,.75,.78),smoothstep(-.65,.7,ray.y/depth));
 haze+=vec3(.16,.22,.19)*shaft*pow(max(dot(normalize(ray),sun),0.),3.);
 return mix(rgb,haze,1.-exp(-depth*.072));
}
`
const vertex = `
 varying vec3 p,n;
 void main(){
 p=(modelMatrix*vec4(position,1.)).xyz;
 n=normal;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`

export function createSwim(T, onExit, music) {
  const wakes = Array.from({ length: 5 }, () => new T.Vector3())
  const scene = new T.Scene(),
    clock = { value: 0 },
    uniforms = {
      clock,
      wakes: { value: wakes },
      rock: { value: tex.rock },
      sky: { value: tex.sky },
      water: { value: tex.normal },
    }
  let seed = 330
  const rnd = () => (seed = Math.imul(16807, seed) >>> 0) / 4294967296
  function mesh(g, v, f, extra = {}) {
    const o = new T.Mesh(
      g,
      new T.ShaderMaterial({
        uniforms,
        vertexShader: v,
        fragmentShader: common + f,
        side: T.DoubleSide,
        ...extra,
      }),
    )
    scene.add(o)
    return o
  }
  const sky = mesh(
    new T.SphereGeometry(340, 32, 24),
    vertex,
    `
 void main(){
 vec3 d=normalize(p-cameraPosition);
 if(cameraPosition.y<0.){gl_FragColor=vec4(tint(vec3(0.)),1.);return;}
 vec2 st=vec2(atan(d.x,-d.z)/6.283+.63,.5+asin(d.y)*.318);
 vec3 col=texture2D(sky,st).rgb;
 col=mix(col,vec3(.93,.8,.63),exp(-6.*abs(d.y))*.63);
 float a=length(d-sun);
 col+=vec3(1.,.72,.36)*.013/(.002+a*a);
 gl_FragColor=vec4(col,1.);
 }`,
  )
  const terrain = new T.PlaneGeometry(280, 280, 340, 340).rotateX(-PI / 2)
  const pos = terrain.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      r = Math.hypot(x, z)
    const seabed = -7 + 0.36 * cos(x * 1.1) + 0.3 * sin(z * 0.89) + 0.15 * rnd()
    const wall = clamp((r - 24) / 29, 0, 1)
    const islands = 11 + 8 * sin(x * 0.15 + z * 0.12) + 5 * cos(z * 0.41) + 2 * rnd() + sin(x * 0.8 + z * 0.6)
    const gap = clamp((Math.abs(x - z * 0.31) - 10) / 23, 0, 1)
    pos.setY(i, seabed + wall * islands * gap + clamp((z - 3) * 0.78, 0, 13))
  }
  terrain.computeVertexNormals()
  const floor = (x, z) =>
    pos.getY(Math.round(170 + (x * 340) / 280) + 341 * Math.round(170 + (z * 340) / 280))
  const swimReef = reef(scene, clock, floor, true)
  coast(scene, clock, floor, rnd)
  mesh(
    terrain,
    vertex,
    `
 void main(){
 vec2 uv=p.xz+p.y*vec2(.42,.29);
 vec3 stone=texture2D(rock,uv*.051).rgb;
 float grain=texture2D(rock,uv*.58).r;
 float slope=dot(normalize(n),sun);
 vec3 col=mix(stone*1.29,vec3(.21,.41,.125)*(.62+grain),smoothstep(.38,.81,n.y));
 col=mix(vec3(.97,.82,.55)*(.73+grain),col,smoothstep(1.,2.8,p.y+grain));
 col*=.53+max(.0,slope);
 float light=ripple(p.xz*.96);
 if(p.y<0.)col*=vec3(.33,.81,.94)*(.89+light*1.98+.104*sin(11.*uv.x+sin(4.*uv.y)));
 for(int i=0;i<5;i++){
   vec2 shadow=(p.xz-wakes[i].xy+vec2(1.,-1.5))*vec2(.52,1.);
   col*=.45+.55*smoothstep(.14,1.26,length(shadow));
 }
 gl_FragColor=vec4(tint(col),1.);
 }`,
  )
  const sea = new T.PlaneGeometry(250, 250, 1, 1).rotateX(-PI / 2)
  mesh(
    sea,
    vertex,
    `
 void main(){
 vec3 d=normalize(p-cameraPosition);
 vec2 a=texture2D(water,p.xz*.068+clock*vec2(.011,.019)).xy-.5;
 vec2 b=texture2D(water,p.xz*.19+clock*vec2(-.017,.01)).yx-.5;
 vec3 normal=normalize(vec3(a.x+b.x,1.5,a.y+b.y));
 vec3 ref=reflect(d,normal);
 float shininess=pow(max(0.,dot(ref,sun)),210.);
 float edge=pow(1.-abs(dot(normal,d)),3.);
 vec3 col=mix(vec3(.013,.45,.51),vec3(.77,.88,.91),edge)+vec3(1.,.89,.6)*shininess*4.;
 float alpha=.59+edge*.32+shininess;
 if(cameraPosition.y<0.){
 float hole=smoothstep(.49,.73,ref.y*-1.);
 col=mix(vec3(.025,.24,.29),vec3(.87,.99,1.),hole)+vec3(.21,.51,.5)*ripple(p.xz);
 alpha=1.;
 }
 for(int i=0;i<5;i++){
   vec2 wake=p.xz-wakes[i].xy;
   float turn=length(wake*vec2(.55,1.))+.31*a.y;
   float foam=wakes[i].z*(1.-smoothstep(.18,.85,turn))*(.36+.55*length(a+b));
   col=mix(col,vec3(1.),foam);
   alpha+=foam;
 }
 gl_FragColor=vec4(tint(col),alpha);
 }`,
    { transparent: true, depthWrite: false },
  )
  const body = dolphin(T)
  const pod = Array.from({ length: 5 }, (_, i) => {
    const phase = { value: i * 2.4 }
    const member = mesh(
      body,
      `
   uniform float clock,phase;
   varying vec3 p,n,tone;
   void main(){
    vec3 q=position;
    float w=smoothstep(.01,1.5,-q.x);
    float pulse=clock*5.8+phase+q.x*2.;
    q.y+=.34*w*sin(pulse);
    vec3 nor=normal;
    nor.x-=.55*w*cos(pulse)*nor.y;
    n=normalize(mat3(modelMatrix)*nor);
    tone=color;
    p=(modelMatrix*vec4(q,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
      `
   varying vec3 tone;
   void main(){
    vec3 eye=normalize(cameraPosition-p);
    vec3 N=normalize(n);
    if(dot(N,eye)<0.)N=-N;
    vec3 paint=tone*vec3(.73,.84,.97);
    float lit=dot(N,sun);
    vec3 col=paint*(.37+.5*N.y+.85*max(0.,lit));
    col+=.75*paint*(1.-smoothstep(-.84,.14,N.y));
    col+=pow(max(0.,dot(reflect(-eye,N),sun)),42.)*vec3(1.,.96,.78);
    col+=vec3(.48,.75,.83)*pow(1.-max(dot(N,eye),0.),4.);
    if(p.y<0.)col*=vec3(.67,1.,1.07)*(.89+ripple(p.xz+p.y*.14)*.68);
    gl_FragColor=vec4(tint(col),1.);
   }`,
      { vertexColors: true, uniforms: { ...uniforms, phase } },
    )
    member.scale.setScalar(i === 2 ? 0.66 : 1.12)
    return member
  })
  const dust = new T.BufferGeometry(),
    scatter = []
  for (let j = 0; j < 2700; j++) scatter.push((rnd() - 0.5) * 48, -rnd() * 7, (rnd() - 0.5) * 45)
  dust.setAttribute('position', new T.Float32BufferAttribute(scatter, 3))
  const particles = new T.Points(
    dust,
    new T.PointsMaterial({
      size: 0.025,
      color: 0xabfff8,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    }),
  )
  scene.add(particles)
  const splash = new T.BufferGeometry()
  const seeds = []
  for (let i = 0; i < 5 * 230; i++) seeds.push(rnd(), rnd(), rnd())
  splash.setAttribute('position', new T.Float32BufferAttribute(seeds, 3))
  const spray = new T.Points(
    splash,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
   uniform vec3 wakes[5];
   uniform float clock;
   varying float opacity;
   void main(){
    vec3 w=wakes[gl_VertexID/230];
    float f=fract(position.x+1.72*clock);
    float a=position.y*6.283;
    vec2 delta=vec2(cos(a),sin(a))*(.12+f*position.z);
    vec3 p=vec3(w.x+delta.x,2.5*f*(1.-f)*position.z,w.y+delta.y);
    vec4 mv=viewMatrix*vec4(p,1.);
    opacity=w.z*(1.-f);
    gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp(26./max(.2,-mv.z),1.,14.);
   }`,
      fragmentShader: `
    varying float opacity;
    void main(){gl_FragColor=vec4(.83,.98,1.,opacity*(1.-smoothstep(.12,.5,distance(gl_PointCoord,vec2(.5)))));
   }`,
    }),
  )
  spray.frustumCulled = false
  scene.add(spray)
  const ui = document.createElement('section')
  ui.id = 'swim'
  ui.setAttribute('aria-label', 'Dolphin cove')
  ui.innerHTML = `<div class="cove-head"><div><small>BLUE RESERVOIR</small><h2>Dolphin cove</h2></div><div><button data-player>Music</button><button data-mode="menu">Menu</button></div></div>
 <div class="cove-tools"><p role="status"></p><div>
 <button data-mode="shore">Shore</button><button data-mode="window">Underwater window</button><button data-mode="float">Float</button><button data-mode="swim">Swim</button><button data-mode="surface">Surface</button></div>
 </div>
 <div class="thumbs cove-pad"><button data-key="Space">Rise</button><button data-key="KeyC">Dive</button></div>`
  ui.querySelector('[data-player]').onclick = music
  engrave(ui.querySelector('[data-player]'), 'Music')
  engrave(ui.querySelector('[data-mode=menu]'), 'Menu')
  const labels = [...ui.querySelectorAll('button,h2,small')].map((el) => [el, el.textContent])
  const keys = new Set(),
    eye = new T.Vector3()
  let mode, yaw, pitch, drag, previous
  function choose(value) {
    if (value === 'menu') return onExit()
    keys.clear()
    if (value === 'surface') {
      if (mode === 'shore') return
      eye.y = 0.57
      pitch = -0.18
      value = 'float'
    } else if (mode === 'float' && value === 'swim') {
      eye.y = -1.3
      pitch = 0
    } else {
      yaw = 0
      pitch = value === 'shore' ? -0.26 : value === 'float' ? -0.13 : -0.105
      if (value === 'shore') eye.set(0, 4.25, 14.8)
      else eye.set(0, value === 'float' ? 0.57 : -2.6, 1.5)
    }
    mode = value
    ui.querySelector('[data-mode=surface]').hidden = mode === 'shore' || mode === 'float'
    ui.querySelector('p').textContent = t(
      {
        shore: 'Watch from shore or visit the underwater window. Dolphins come and go freely.',
        window: 'A still view beneath the surface. The pod follows its own path.',
        float: 'Drag to look around. Choose Swim to dive.',
        swim: 'Drag to look. WASD to swim. Space to rise, C to dive.',
      }[mode],
    )
    for (const b of ui.querySelectorAll('button[data-mode]'))
      b.setAttribute('aria-pressed', String(mode === b.dataset.mode))
    stroke.name()
    for (const el of ui.querySelectorAll('.cove-pad')) el.hidden = mode !== 'swim'
  }
  const stroke = pad(keys, t)
  stroke.el.classList.add('cove-pad')
  ui.append(stroke.el)
  hold(ui.querySelector('.thumbs'), keys)
  ui.onclick = (e) => {
    if (e.target.dataset.mode) {
      choose(e.target.dataset.mode)
      e.target.blur()
    }
  }
  ui.onpointerdown = (e) => {
    if (e.target.dataset.mode || e.target.hasAttribute('data-player')) return
    if (drag || e.target.closest('[data-key]')) return
    e.target.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
  }
  ui.onlostpointercapture = (e) => {
    if (e.pointerId === drag?.id) drag = null
  }
  ui.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return
    yaw -= (e.clientX - drag.x) * 0.004
    pitch = clamp(pitch - (e.clientY - drag.y) * 0.004, -1.2, 1.2)
    drag.x = e.clientX
    drag.y = e.clientY
  }
  const down = (e) => {
    if (document.querySelector('dialog[open]')) return
    if (e.code === 'Escape') {
      e.preventDefault()
      e.stopImmediatePropagation()
      onExit()
      return
    }
    if (
      e.target.tagName === 'BUTTON' &&
      e.target.matches(':focus-visible') &&
      ['Space', 'Enter'].includes(e.code)
    )
      return
    keys.add(e.code)
  }
  const up = (e) => keys.delete(e.code)
  const clear = () => keys.clear()
  function enter() {
    for (const [el, label] of labels) el.textContent = t(label)
    ui.setAttribute('aria-label', t('Dolphin cove'))
    document.body.append(ui)
    choose('shore')
    clock.value = 0
    for (const member of pod) delete member.userData.side
    ui.querySelector('[data-mode=menu]').focus({ preventScroll: true })
    window.addEventListener('keydown', down, true)
    window.addEventListener('keyup', up, true)
    window.addEventListener('blur', clear)
  }
  function leave() {
    ui.remove()
    drag = null
    window.removeEventListener('keydown', down, true)
    window.removeEventListener('keyup', up, true)
    window.removeEventListener('blur', clear)
    clear()
    if (previous) {
      const { cam, position, rotation } = previous
      cam.position.copy(position)
      cam.rotation.copy(rotation)
      previous = null
    }
  }
  const axis = (a, b) => Number(keys.has(a)) - Number(keys.has(b))
  function render(renderer, cam, dt) {
    if (!previous) previous = { cam, position: cam.position.clone(), rotation: cam.rotation.clone() }
    clock.value += dt
    const t = clock.value
    yaw += axis('ArrowLeft', 'ArrowRight') * dt
    pitch = clamp(pitch + axis('ArrowUp', 'ArrowDown') * dt, -1.2, 1.2)
    if (mode === 'swim') {
      const f = axis('KeyW', 'KeyS'),
        s = axis('KeyD', 'KeyA')
      eye.x = clamp(eye.x + (s * cos(yaw) - f * sin(yaw) * cos(pitch)) * dt * 2.5, -16, 16)
      eye.z = clamp(eye.z - (s * sin(yaw) + f * cos(yaw) * cos(pitch)) * dt * 2.5, -15, 4)
      eye.y = clamp(eye.y + (axis('Space', 'KeyC') + f * sin(pitch)) * dt * 2, -5.6, -0.27)
      if (eye.y >= -0.27 && keys.has('Space')) choose('surface')
    }
    cam.position.copy(eye)
    cam.rotation.set(pitch, yaw, 0, 'YXZ')
    swimReef(eye)
    sky.position.copy(eye)
    spray.visible = eye.y > 0
    particles.visible = eye.y < 0
    particles.position.x = sin(t * 0.25)
    for (const [i, member] of pod.entries()) {
      const a = t * 0.204 - i * 0.296 - 0.58
      const x = 12 * sin(a),
        z = 6.25 * cos(a) - 9.1 - i * 1.45
      const cycle = t * 0.92 + i * 1.52 - 0.16
      const jump = Math.max(0, cos(cycle))
      const y = -1.79 + sin(a * 3 + i) * 0.55 + 2.54 * jump ** 6
      const dx = 12 * cos(a),
        dz = -6.25 * sin(a)
      const offset = member.userData
      // Begin a lateral detour well before meeting a swimmer. Keep the chosen side
      // until clear so changing direction cannot flip an animal across the visitor.
      const range = Math.hypot(x - eye.x, z - eye.z)
      if (range > 6 || offset.side === undefined)
        offset.side = (x - eye.x) * dz - (z - eye.z) * dx > 0 ? 1 : -1
      const avoid = (offset.side * clamp(1 - range / 6, 0, 1) ** 2 * 3.7) / Math.hypot(dx, dz)
      member.position.set(x + dz * avoid, y, z - dx * avoid)
      const vy = 0.55 * cos(a * 3 + i) * 0.612 - 14.02 * sin(cycle) * jump ** 5
      member.rotation.set(
        0,
        Math.atan2(-dz, dx),
        clamp(Math.atan2(vy, 0.204 * Math.hypot(dx, dz)), -0.91, 0.91),
        'YXZ',
      )
      wakes[i].set(member.position.x, member.position.z, clamp(1.4 - Math.abs(y) * 1.35, 0, 1))
    }
    renderer.render(scene, cam)
  }
  return { enter, leave, render }
}
