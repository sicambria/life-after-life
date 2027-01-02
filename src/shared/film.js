import * as T from 'three'
import { pace } from './ahead.js'

// The life scenes' camera. HDR with multisampled edges, contact shading from depth, bloom, soft focus at the frame's
// edge, then one grade. Colour leaves and returns here as a scene value, never as a page filter.
const vertex = 'varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}'
const quad = new T.Mesh(new T.PlaneGeometry(2, 2)),
  flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
quad.frustumCulled = false
const pass = (uniforms, fragmentShader, more = {}) =>
  new T.ShaderMaterial({ uniforms, vertexShader: vertex, fragmentShader: 'varying vec2 uv0;\n' + fragmentShader, depthTest: false, depthWrite: false, ...more })
const hdr = (w = 2, h = 2, more = {}) => new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false, ...more })

export function film(renderer) {
  const frame = hdr(2, 2, { samples: 4, depthBuffer: true, depthTexture: new T.DepthTexture(2, 2, T.UnsignedIntType) }),
    shade = hdr(2, 2, { type: T.UnsignedByteType }),
    smooth = hdr(2, 2, { type: T.UnsignedByteType }),
    chain = [0, 1, 2, 3, 4].map(() => hdr()),
    back = [0, 1, 2, 3].map(() => hdr())
  // Changed only between places: resizing targets in mid-step would stutter.
  const sharp = { value: 1 }
  const size = new T.Vector2(),
    kept = new T.Color()
  let w = 0,
    h = 0
  const occlusion = pass(
    { depth: { value: frame.depthTexture }, near: { value: 0.05 }, far: { value: 1000 }, lens: { value: new T.Vector2() }, texel: { value: new T.Vector2() }, full: { value: new T.Vector2() } },
    `uniform sampler2D depth;uniform float near,far;uniform vec2 lens,texel,full;
     // Always read depth at the middle of one of its own pixels; anything between them draws stripes on flat walls.
     vec2 snap(vec2 p){return (floor(p*full)+.5)/full;}
     float z(vec2 p){float d=texture2D(depth,p).x;return near*far/(far-d*(far-near));}
     vec3 at(vec2 p){float d=z(p);return vec3((p*2.-1.)*lens*d,-d);}
     void main(){
      vec2 c=snap(uv0),t1=1./full;vec3 p=at(c);
      if(-p.z>60.){gl_FragColor=vec4(1.);return;}
      vec3 r=at(c+vec2(t1.x,0.))-p,l=p-at(c-vec2(t1.x,0.)),u=at(c+vec2(0.,t1.y))-p,b=p-at(c-vec2(0.,t1.y));
      vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(b.z)?u:b));
      float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853,sum=0.;
      // Keep contact shadows close to seams and keep distant silhouettes out.
      for(int i=0;i<12;i++){
       float k=(float(i)+.5)/12.,rad=mix(.016,.32,k*k),t=a+float(i)*2.3999632;
       vec2 o=vec2(cos(t),sin(t))*rad/(lens*-p.z)*.5;
       vec3 v=at(snap(c+o))-p;float dd=length(v);
       sum+=max(0.,dot(n,v)/(dd+.0001)-.06)*(1.-smoothstep(.11,.48,dd))*(1.35-.55*k);
      }
      gl_FragColor=vec4(vec3(clamp(1.-sum/12.*1.38,.32,1.)),1.);
     }`,
  )
  const blur = pass(
    { map: { value: null }, depth: occlusion.uniforms.depth, near: occlusion.uniforms.near, far: occlusion.uniforms.far, texel: occlusion.uniforms.texel },
    `uniform sampler2D map,depth;uniform float near,far;uniform vec2 texel;
     float z(vec2 p){float d=texture2D(depth,p).x;return near*far/(far-d*(far-near));}
     void main(){float c=z(uv0),s=0.,t=0.;
      for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){vec2 q=uv0+(vec2(x,y)+.5)*texel;float k=max(0.,1.-abs(z(q)-c)/(.04*c+.01))+.0001;s+=texture2D(map,q).r*k;t+=k;}
      gl_FragColor=vec4(vec3(s/t),1.);}`,
  )
  const down = pass(
    { map: { value: null }, texel: { value: new T.Vector2() }, first: { value: 0 } },
    `uniform sampler2D map;uniform vec2 texel;uniform float first;
     vec3 s(float x,float y){vec3 c=min(texture2D(map,uv0+vec2(x,y)*texel).rgb,vec3(24.));if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.85,2.2,l)/(1.+l*.12);}return c;}
     void main(){gl_FragColor=vec4(s(0.,0.)*.25+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125+(s(-2.,0.)+s(2.,0.)+s(0.,-2.)+s(0.,2.))*.0625,1.);}`,
  )
  const up = pass(
    { map: { value: null }, base: { value: null }, texel: { value: new T.Vector2() } },
    `uniform sampler2D map,base;uniform vec2 texel;
     vec3 s(float x,float y){return texture2D(map,uv0+vec2(x,y)*texel).rgb;}
     void main(){gl_FragColor=vec4(texture2D(base,uv0).rgb+(s(0.,0.)*4.+(s(-1.,0.)+s(1.,0.)+s(0.,-1.)+s(0.,1.))*2.+s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))/16.*.92,1.);}`,
  )
  const look = {
    exposure: { value: 1 },
    saturation: { value: 1 },
    warmth: { value: 0 },
    bloom: { value: 0.16 },
    vignette: { value: 0.32 },
    focus: { value: 0 },
    grain: { value: 0.012 },
    tint: { value: new T.Color(1, 1, 1) },
  }
  const grade = pass(
    { map: { value: frame.texture }, ao: { value: smooth.texture }, halo: { value: null }, soft: { value: chain[0].texture }, aspect: { value: 1 }, seed: { value: 0 }, ...look },
    `uniform sampler2D map,ao,halo,soft;uniform float exposure,saturation,warmth,bloom,vignette,focus,grain,aspect,seed;uniform vec3 tint;
     // Hue-preserving filmic curve: bright lamps stay amber instead of clipping to white.
     vec3 curve(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
     void main(){
      vec2 e=(uv0-.5)*vec2(aspect,1.);float r=dot(e,e);
      vec3 c=max(texture2D(map,uv0).rgb,vec3(0.));
      float o=texture2D(ao,uv0).r;
      // Contact shading fades out of bright light and keeps the colour of what it darkens.
      float l=dot(c,vec3(.2126,.7152,.0722));
      c*=mix(o,1.,smoothstep(.7,3.,l));
      vec3 glow=texture2D(halo,uv0).rgb;
      c+=glow*bloom+vec3(1.,.8,.6)*glow*bloom*.15;
      c*=exposure*tint*(1.-vignette*smoothstep(.12,1.05,r));
      c*=mix(vec3(1.),vec3(1.12,1.,.84),warmth);
      vec3 per=curve(c);float m=max(c.r,max(c.g,c.b))+1e-5;vec3 keep=c/m*curve(vec3(m)).r;
      c=mix(per,keep,.55);
      float g=dot(c,vec3(.2126,.7152,.0722));
      c=mix(vec3(g)*vec3(.94,.98,1.07),c,saturation);
      c=mix(c,c*c*(3.-2.*c),.22);
      c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));
      c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy+seed,vec2(.06711056,.00583715))))-.5)*grain;
      gl_FragColor=vec4(c,1.);
     }`,
  )
  function draw(material, target) {
    quad.material = material
    renderer.setRenderTarget(target)
    renderer.render(quad, flat)
  }
  function fit() {
    renderer.getDrawingBufferSize(size)
    // Multisampling already smooths edges, so shade no more pixels than a 1600 × 900 frame has.
    size.multiplyScalar(Math.min(1, Math.sqrt(1440000 / (size.x * size.y))) * sharp.value / 2).round().multiplyScalar(2)
    if (size.x === w && size.y === h) return
    w = size.x
    h = size.y
    frame.setSize(w, h)
    const a = Math.ceil(w / 2),
      b = Math.ceil(h / 2)
    shade.setSize(a, b)
    smooth.setSize(a, b)
    chain.forEach((t, i) => t.setSize(max1(w >> (i + 1)), max1(h >> (i + 1))))
    back.forEach((t, i) => t.setSize(max1(w >> (i + 1)), max1(h >> (i + 1))))
    occlusion.uniforms.texel.value.set(1 / a, 1 / b)
    occlusion.uniforms.full.value.set(w, h)
    grade.uniforms.aspect.value = w / h
  }
  const max1 = (n) => Math.max(1, n)
  function render(scene, cam, { light = false } = {}) {
    fit()
    // Lighter graphics: no multisampling, no contact shading.
    if (frame.samples !== (light ? 0 : 4)) {
      frame.samples = light ? 0 : 4
      frame.dispose()
    }
    renderer.setRenderTarget(frame)
    renderer.render(scene, cam)
    const u = occlusion.uniforms
    u.near.value = cam.near
    u.far.value = cam.far
    u.lens.value.set(1 / cam.projectionMatrix.elements[0], 1 / cam.projectionMatrix.elements[5])
    if (light) {
      renderer.setRenderTarget(smooth)
      renderer.getClearColor(kept)
      const alpha = renderer.getClearAlpha()
      renderer.setClearColor(0xffffff, 1)
      renderer.clear()
      renderer.setClearColor(kept, alpha)
    } else {
      draw(occlusion, shade)
      blur.uniforms.map.value = shade.texture
      draw(blur, smooth)
    }
    let from = frame,
      fw = w,
      fh = h
    chain.forEach((t, i) => {
      down.uniforms.map.value = from.texture
      down.uniforms.texel.value.set(1 / fw, 1 / fh)
      down.uniforms.first.value = i === 0 ? 1 : 0
      draw(down, t)
      from = t
      fw = t.width
      fh = t.height
    })
    let last = chain[4]
    for (let i = 3; i >= 0; i--) {
      up.uniforms.map.value = last.texture
      up.uniforms.base.value = chain[i].texture
      up.uniforms.texel.value.set(1 / last.width, 1 / last.height)
      draw(up, back[i])
      last = back[i]
    }
    grade.uniforms.halo.value = last.texture
    draw(grade, null)
  }
  // Everything below runs in slices (ahead.js): each yields before a frame's patience runs out, and each leaves the
  // renderer exactly as it found it, because the current place is still being drawn between slices.
  const pmrem = new T.PMREMGenerator(renderer),
    thimble = hdr(32, 18, { depthBuffer: true })
  let blank
  const borrow = (work) => {
    const target = renderer.getRenderTarget(),
      auto = renderer.shadowMap.autoUpdate
    renderer.shadowMap.autoUpdate = true
    try {
      return work()
    } finally {
      renderer.shadowMap.autoUpdate = auto
      renderer.setRenderTarget(target)
    }
  }
  /**
   * Compile, upload and draw `roots` once, out of sight, so their first real frame costs nothing. Programs depend on
   * where they draw, so they are compiled against this camera's own target; compiling for the screen warms the wrong ones.
   */
  // Shaders still being made. Whoever throws away a half-prepared place waits for them, or the driver is asked about one that is gone.
  let compiling = Promise.resolve()
  /** Resolves when the driver has made these paints. Three.js's own `compileAsync` waits for ever for a shader that was let go
   * while it was being made: the driver answers `null` for it, which is neither yes nor no. One that is gone is waited for no longer. */
  const made = (paints) => new Promise((ok) => {
    const look = () => {
      for (const m of paints) {
        const program = renderer.properties.get(m).currentProgram
        if (!program?.program || program.isReady() !== false) paints.delete(m)
      }
      paints.size ? setTimeout(look, 10) : ok()
    }
    look()
  })
  function* warm(scene, lens, roots = scene.children, shadowed = []) {
    blank ??= borrow(() => pmrem.fromScene(new T.Scene(), 0, 0.1, 10, { size: 128 }))
    scene.environment ??= blank.texture
    const meshes = [],
      textures = new Set()
    let ready
    const crowd = [],
      making = []
    for (const root of roots) root.traverse((o) => (o.isMesh || o.isPoints || o.isSprite) && meshes.push(o))
    // One program per material and kind of object: the same paint on an instanced hedge and a plain wall is two.
    const seen = new Set()
    for (const m of meshes) {
      const kind = [m.isInstancedMesh, m.isSkinnedMesh, !!m.instanceColor, m.receiveShadow, !!m.morphTargetInfluences, ...Object.keys(m.geometry?.attributes ?? {})].join()
      let fresh = false
      for (const x of [m.material].flat()) {
        if (seen.has(x.uuid + kind)) continue
        seen.add(x.uuid + kind)
        fresh = true
        for (const v of Object.values(x)) if (v?.isTexture) textures.add(v)
      }
      if (!fresh) continue
      const known = renderer.info.programs.length
      borrow(() => {
        renderer.setRenderTarget(frame)
        ready = made(renderer.compile(m, lens, scene))
      })
      compiling = Promise.allSettled([compiling, ready]).then(() => {}) // nothing of the place is kept
      // Most paints share a program that is there already: nothing to wait for. New ones are made two at a time, since a
      // driver given fifty at once stops drawing until it has digested them. Unless someone is waiting: then all at once,
      // since nothing is moving that could stutter.
      const mine = ready
      crowd.push(mine)
      if (renderer.info.programs.length > known && !pace.hurried) {
        const open = making.push(mine)
        if (open > 1) yield making.shift()
      }
      yield 'compile'
    }
    yield Promise.all(crowd)
    for (const t of textures) {
      if (t.image && !t.isRenderTargetTexture) borrow(() => renderer.initTexture(t))
      yield 'texture ' + (t.image?.width ?? 0) + ' ' + (t.name || t.constructor.name)
    }
    // First draws, a handful of meshes at a time. Lights stay, so every program keeps its final form.
    const all = []
    scene.traverse((o) => (o.isMesh || o.isPoints || o.isSprite) && all.push(o))
    // One at a time while somebody is walking about, so no frame is late; more when they are waiting.
    for (let i = 0, few; i < meshes.length; i += few) {
      few = pace.hurried ? 6 : 1
      const some = new Set(meshes.slice(i, i + few))
      borrow(() => {
        const was = all.map((o) => [o, o.visible, o.frustumCulled]),
          hidden = roots.filter((r) => !r.visible)
        for (const r of hidden) r.visible = true
        for (const o of all) {
          o.visible = some.has(o)
          if (o.visible) o.frustumCulled = false
        }
        for (const l of shadowed) l.shadow.needsUpdate = true
        try {
          renderer.setRenderTarget(thimble)
          renderer.render(scene, lens)
        } finally {
          for (const [o, v, c] of was) (o.visible = v), (o.frustumCulled = c)
          for (const r of hidden) r.visible = false
        }
      })
      yield 'draw ' + (meshes[i].name || meshes[i].material.name || meshes[i].type)
    }
    if (shadowed.length)
      borrow(() => {
        for (const l of shadowed) l.shadow.needsUpdate = true
        renderer.setRenderTarget(thimble)
        renderer.render(scene, lens)
      })
    yield 'shadows'
  }
  /** Light a place by its own surfaces: look round it twice, a side at a time, so walls lend colour to everything. */
  function* bounce(scene, position, strength = 0.8) {
    const box = new T.WebGLCubeRenderTarget(128, { type: T.HalfFloatType, generateMipmaps: false, minFilter: T.LinearFilter }),
      eyes = new T.CubeCamera(0.05, 300, box)
    eyes.coordinateSystem = renderer.coordinateSystem
    eyes.updateCoordinateSystem()
    eyes.position.copy(position)
    eyes.updateMatrixWorld(true)
    let env = null,
      lit = false
    try {
    for (let i = 0; i < 2; i++) {
      for (let side = 0; side < 6; side++) {
        borrow(() => {
          renderer.setRenderTarget(box, side)
          renderer.clear()
          renderer.render(scene, eyes.children[side])
        })
        yield 'bounce'
      }
      const next = borrow(() => pmrem.fromCubemap(box.texture))
      env?.dispose()
      env = next
      scene.environment = env.texture
      scene.environmentIntensity = i ? strength : strength * 0.9
      yield 'filter'
    }
    lit = true
    return env
    } finally {
      box.dispose()
      if (!lit) env?.dispose()
    }
  }
  // Meter a place the way a camera does: look round it once and find the exposure and white balance that suit it.
  // Adaptation is partial, so a night stays a night and a warm kitchen stays warm.
  function* meter(scene, position, key) {
    const card = new T.WebGLRenderTarget(48, 32, { type: T.FloatType }),
      probe = new T.PerspectiveCamera(75, 1.5, 0.05, 500),
      pixels = new Float32Array(48 * 32 * 4)
    let logs = 0,
      n = 0
    const sum = [0, 0, 0]
    try {
    for (let i = 0; i < 6; i++) {
      probe.position.copy(position)
      probe.rotation.set(-0.08, (i * Math.PI) / 3, 0, 'YXZ')
      borrow(() => {
        renderer.setRenderTarget(card)
        renderer.render(scene, probe)
      })
      yield renderer.readRenderTargetPixelsAsync(card, 0, 0, 48, 32, pixels)
      for (let j = 0; j < pixels.length; j += 4) {
        const l = pixels[j] * 0.2126 + pixels[j + 1] * 0.7152 + pixels[j + 2] * 0.0722
        logs += Math.log(1e-3 + Math.min(l, 8))
        n++
        // Bright windows and lamps should not decide the colour of the room.
        const k = 1 / (0.05 + l)
        for (let c = 0; c < 3; c++) sum[c] += pixels[j + c] * k
      }
    }
    } finally {
      card.dispose()
    }
    const mean = Math.exp(logs / n),
      grey = (sum[0] + sum[1] + sum[2]) / 3
    return {
      exposure: Math.min(3.2, Math.max(0.3, Math.pow(key / mean, 0.82))),
      balance: sum.map((c) => Math.pow(grey / Math.max(c, 1e-4), 0.42)),
    }
  }
  return { render, warm, settled: () => compiling, bounce, meter, look, sharp }
}
