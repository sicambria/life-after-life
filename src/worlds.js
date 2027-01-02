import * as T from 'three'
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js'
import { tex, clamp } from './base.js'
import { garden, conifer, waterHaze, globe, radius } from './gardens.js'
import { time } from './light.js'

export const worlds = ['Spiritual Worlds', 'Saffron Sea', 'Vesper Ice']
const sky = `
${waterHaze}
uniform sampler2D grain,cloud;
uniform float time,world,orbit,longitude,latitude,range,aspect;
uniform mat3 compass;
varying vec3 ray;
float noise3(vec3 q){
 vec3 l=floor(q),f=fract(q);f=f*f*(3.-2.*f);
 vec2 uv=l.xy+vec2(37.,17.)*l.z+f.xy;
 return mix(texture2D(grain,(uv+.5)/256.).r,texture2D(grain,(uv+vec2(37.5,17.5))/256.).r,f.z);
}
float hills(vec3 p){
 float f=0.,amp=.5;
 for(int i=0;i<7;i++){f+=amp*noise3(p);p=p.yzx*2.13+16.1;amp*=.52;}
 return f;
}
mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
// Direction-space cells avoid the mirrored poles of a projected star texture.
float stars(vec3 dir,float freq,float radius){
 vec3 p=dir*freq, k=floor(p);
 vec2 id=k.xy+k.z*vec2(37.,73.);
 vec3 jitter=texture2D(grain,(id+.5)/256.).rrr;
 jitter.y=texture2D(grain,(id+vec2(53.5,17.5))/256.).r;
 jitter.z=texture2D(grain,(id+vec2(11.5,61.5))/256.).r;
 float r=length(fract(p)-(.23+.54*jitter));
 return (1.-smoothstep(.0,radius,r))*smoothstep(.55,.95,jitter.x);
}
void main(){
 bool high=orbit>.5;
 vec3 local=normalize(ray);
 vec3 d=high?local:compass*local;
 if(!high && cameraPosition.y<0.){gl_FragColor=vec4(submerged(vec3(0.),local*500.,time,world>1.5),1.);return;}
 vec3 rd=high?normalize(vec3(ray.xy*vec2(aspect,1.)*.53,-1.)):d;
 vec3 ro=high?vec3(0.,0.,range):vec3(-1.45,-1.42,4.);
 vec3 sun=normalize(vec3(-.83,.46,.38));
 vec3 air=world<.5?vec3(.18,.52,1.):world<1.5?vec3(1.,.42,.18):vec3(.2,.85,1.);
 vec3 land=world<.5?vec3(.26,.39,.16):world<1.5?vec3(.83,.36,.12):vec3(.48,.7,.88);
 vec3 sea=world<.5?vec3(.015,.09,.22):world<1.5?vec3(.014,.075,.139):vec3(.014,.19,.25);
 float band=dot(rd,normalize(vec3(-.44,1.,.18)));
 float cloudlet=hills(rd*4.7);
 float filament=exp(-abs(band+.35*cloudlet)*6.);
 vec3 nebula=mix(vec3(.28,.115,.29),vec3(.06,.33,.58),cloudlet);
 vec3 col=vec3(.008,.016,.052)+nebula*filament*smoothstep(.26,.83,cloudlet);
 float sparkle=stars(rd,119.,.22);
 col+=vec3(.86,.91,1.)*(stars(rd,322.,.27)*(.84+filament)+sparkle*1.76);
 col+=vec3(.43,.61,1.)*stars(rd,119.,.41)*.21;
 float b=-dot(ro,rd),disc=1.-dot(ro,ro)+b*b;
 float t=1.e4;
 if(disc>0.&&b>0.){
  t=b-sqrt(disc);
  vec3 n=ro+t*rd;
  vec3 p=n;
  p.yz=spin(latitude)*p.yz;
  p.xz=spin(longitude+time*.012)*p.xz;
  p.x+=world*17.+(high?0.:7.);
  float elevation=hills(3.3*p);
  if(world>.5&&world<1.5)elevation=.83*elevation+.17*hills(14.*p)-.033;
  if(world>1.5)elevation=.44+.28*abs(2.*hills(p*vec3(4.,2.,8.))-1.);
  float relief=1.-abs(2.*hills(22.*p+elevation)-1.);
  elevation+=.085*(relief-.58);
  float height=max(elevation-.5,0.)*(.055+.14*relief*relief);
  vec3 lifted=n*(1.+height);
  vec3 face=normalize(cross(dFdx(lifted),dFdy(lifted)));
  float shade=clamp(dot(face,sun)-dot(n,sun),-.57,.61);
  float coast=smoothstep(.497,.503,elevation);
  float sunlit=dot(n,sun);
  float rim=1.-max(0.,dot(n,-rd));
  vec3 water=sea+vec3(.035,.19,.24)*smoothstep(.27,.49,elevation)
             +vec3(.045,.48,.31)*smoothstep(.461,.5,elevation);
  float temperate=smoothstep(.49,.57,elevation)*(1.-smoothstep(.56,.68,elevation));
  vec3 grove=world<.5?vec3(.09,.26,.138):world<1.5?vec3(.33,.24,.066):vec3(.13,.37,.46);
  vec3 ground=mix(land,grove,temperate*.92);
  ground*=.56+.77*noise3(145.*p);
  ground=mix(ground,vec3(.91,.92,.97),smoothstep(.613,.755,elevation+.052*relief));
  ground+=vec3(.43,.34,.22)*(1.-smoothstep(.5,.511,elevation));
  col=mix(water,ground*(1.+shade),coast);
  col=mix(col,vec3(.96),smoothstep(.82,1.,abs(p.y)+.16*elevation));
  col+=vec3(1.,.81,.62)*pow(max(0.,dot(reflect(rd,n),sun)),65.)*(1.-coast);
  float cover=hills(p*6.7+vec3(0.,.006*time,0.)+noise3(p*4.)*.9);
  float storm=smoothstep(.48,.693,cover)*.87;
  col*=1.-.29*storm;
  col=mix(col,vec3(.95,.98,1.),storm*(.61+.39*noise3(159.*p)));
  col*=.108+1.09*pow(max(0.,sunlit),.58);
  col+=air*pow(rim,2.8)*(.21+.96*smoothstep(-.3,.6,sunlit));
  col/=1.+max(col-.84,vec3(0.));
 }else if(b>0.) col+=air*.56*exp(min(disc,0.)*19.)*(.62-.45*rd.x);
 if(world>.5&&world<1.5){
  vec3 axis=normalize(vec3(-.31,1.,.29));
  float hit=-dot(ro,axis)/dot(rd,axis);
  if(hit>0.&&hit<t){
   float r=length(ro+rd*hit);
   float band=smoothstep(1.21,1.28,r)*(1.-smoothstep(1.74,1.84,r));
   band*=.34+.19*sin(67.*r)+.13*sin(271.*r)+.19*noise3(vec3(600.*r));
   band*=smoothstep(.009,.018,abs(r-1.55));
   vec3 onRing=ro+rd*hit;
   if(dot(onRing,sun)<0.)band*=.18+.82*smoothstep(.9,1.05,length(cross(onRing,sun)));
   col=mix(col,air*.41+vec3(.45),band);
  }
 }
 if(!high){
  vec3 gold=world<1.5?vec3(1.,.72,.39):vec3(.67,1.,.94);
  vec3 l=normalize(vec3(-.5,.24,-1.));
  float delta=length(d-l);
  vec2 st=vec2(atan(d.x,-d.z)/6.283+.53,.5+asin(max(d.y,0.))*.318);
  float radius=world<1.5?${radius(1)}.:${radius(2)}.;
  float h=max(cameraPosition.y,0.);
  float limb=-sqrt(h*(2.*radius+h))/(radius+h);
  float haze=exp(-abs(local.y-limb)*5.4);
  col+=air*.5*exp(-abs(local.y-limb)*44.);
  float curtain=sin(7.*d.x+2.*d.z+time*.08+noise3(5.*d)*2.);
  float glow=exp(-abs(d.y-.37-.084*curtain)*12.);
  if(world>1.5)col+=vec3(.042,.57,.37)*glow*(.26+.74*noise3(vec3(90.*d.x,4.*d.y,38.*d.z+time*.09)));
  col=mix(col,air*.19,haze)+texture2D(cloud,st).rgb*gold*.19*(1.-smoothstep(100.,900.,h));
  col+=gold*(.006/(.002+delta*delta)+haze*.49);
 }
 gl_FragColor=vec4(col,1.);
}
`
/** @param {(group: T.Group, clock: typeof time, height: (x:number,z:number)=>number, warm:boolean) => (eye:T.Vector3)=>void} [marine] */
export function planets(marine) {
  const scene = new T.Scene()
  let seed = 742
  const random = () => (seed = Math.imul(16807, seed) >>> 0) / 4294967296
  const grain = new T.DataTexture(
    Uint8Array.from({ length: 65536 }, () => random() * 256),
    256,
    256,
    T.RedFormat,
  )
  grain.wrapS = grain.wrapT = T.RepeatWrapping
  grain.magFilter = grain.minFilter = T.LinearFilter
  grain.needsUpdate = true
  const u = {
    time,
    grain: { value: grain },
    cloud: { value: tex.dusk },
    world: { value: 0 },
    compass: { value: new T.Matrix3() },
    orbit: { value: 1 },
    aspect: { value: 1 },
    range: { value: 3 },
    longitude: { value: 0 },
    latitude: { value: 0 },
  }
  const background = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: u,
      depthWrite: false,
      depthTest: false,
      vertexShader: `varying vec3 ray;uniform float orbit;
   void main(){
   ray=orbit>.5?vec3(position.xy,-1.):vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.)*mat3(viewMatrix);
   gl_Position=vec4(position.xy,1.,1.);
  }`,
      fragmentShader: sky,
    }),
  )
  background.frustumCulled = false
  background.renderOrder = -10
  scene.add(background)
  const sites = new Map()
  function land(id) {
    if (!sites.has(id)) {
      const site = shore(id, marine)
      scene.add(site.group)
      sites.set(id, site)
    }
    return sites.get(id)
  }
  function draw(renderer, cam, id, orbit, yaw, pitch, range) {
    u.world.value = id
    u.orbit.value = Number(orbit)
    u.aspect.value = cam.aspect
    u.longitude.value = yaw
    u.latitude.value = pitch
    u.range.value = range / Math.min(cam.aspect, 1)
    for (const [key, site] of sites) site.group.visible = !orbit && key === id
    if (!orbit && id) {
      const a = cam.position.x / radius(id), b = cam.position.z / radius(id)
      const { sin, cos } = Math
      u.compass.value.set(cos(a), sin(a)*cos(b), -sin(a)*sin(b), -sin(a), cos(a)*cos(b), -cos(a)*sin(b), 0, sin(b), cos(b))
      sites.get(id).update(cam.position, u.compass.value)
    }
    renderer.render(scene, cam)
  }
  return { land, draw }
}

function shore(id, marine) {
  let seed = 728 + id
  const random = () => (seed = Math.imul(48271, seed) >>> 0) / 4294967296
  const noise = new SimplexNoise({ random })
  const group = new T.Group(),
    warm = id === 1
  // Keep nine-metre samples around the landing. Spread the outer rows to the poles and seam.
  const n = 640, step = 9, inner = 176, R = radius(id), half = Math.PI * R
  const coordinate = (i, limit) => Math.sign(i) * (Math.min(Math.abs(i), inner) * step +
    Math.max(0, Math.abs(i) - inner) * (limit - inner * step) / (n / 2 - inner))
  const index = (x, limit) => n / 2 + Math.sign(x) * (Math.min(Math.abs(x) / step, inner) +
    Math.max(0, Math.abs(x) - inner * step) * (n / 2 - inner) / (limit - inner * step))
  const mesh = new T.PlaneGeometry(1, 1, n, n),
    pos = mesh.attributes.position
  for (let k = 0; k < pos.count; k++) {
    const x = coordinate(k % (n + 1) - n / 2, half),
      z = coordinate(Math.floor(k / (n + 1)) - n / 2, half / 2)
    const d = Math.hypot(x, z)
    const u = x + id * 2345,
      v = z + 1234
    let ridge = 0
    for (let f = 1; f < 64; f *= 2) ridge += noise.noise((u * f) / 670, (v * f) / 790) / f ** 0.9
    const channel = Math.abs(x + 100 * Math.sin(z / 300) + 46 * noise.noise(x / 139, z / 183))
    const shelf = noise.noise(x / 180 + 29, z / 144) * 14 + noise.noise(x / 76, z / 89) * 6
    let y = warm ? ridge * 105 + 22 : Math.abs(ridge) * 165 - 39
    if (warm) y = Math.floor(y / 24) * 19 + 0.21 * y
    const mask = clamp((channel - 53) / 169, 0, 1)
    y = y * mask + (mask - 1) * 18 + shelf
    y += 7 * noise.noise(x / 55, z / 61) + 3 * noise.noise(x / 25, z / 29)
    // Beyond the first bay, broken chains of mesas or parallel glacial valleys.
    const reach = T.MathUtils.smoothstep(d, 500, 1700)
    const belt = noise.noise(x / 1750, z / 1580)
    const spine = Math.abs(noise.noise(x / 820 + belt, z / 2350))
    const land = warm ? Math.floor((belt + ridge * .46 - .13) * 5) * 46 + shelf
      : (spine * spine * 430 + belt * 180 + ridge * 55 - 54)
    y = T.MathUtils.lerp(y, land, reach)
    // Meridians converge at the poles. Fade high ridges into low islands before
    // the same east-west relief would be squeezed into rows of narrow fins.
    const polar = T.MathUtils.smoothstep(Math.cos(z / R), .04, .68)
    y = (y + 28) * polar * T.MathUtils.smoothstep(half - Math.abs(x), 0, 800) - 28
    if (y < -11) y = -11 - 10 * (1 - Math.exp((y + 11) / 10))
    const mix = clamp((d - 33) / 67, 0, 1)
    pos.setXYZ(k, x, (1 - mix) * (8 - 0.004 * d * d + noise.noise(x / 18, z / 18) * 0.62) + mix * y, z)
  }
  mesh.computeVertexNormals()
  // A flat interpolation can miss a curved ridge by metres. Cast from the centre
  // through the visitor into the same triangles as the renderer.
  const ray = new T.Ray(), hit = new T.Vector3(), corners = Array.from({ length: 4 }, () => new T.Vector3())
  function radial(v, x, z, r) {
    const a = x / R, b = z / R
    return v.set(Math.sin(a) * Math.cos(b) * r, Math.sin(b) * r, Math.cos(a) * Math.cos(b) * r)
  }
  function sample(v, i) {
    radial(v, pos.getX(i), pos.getZ(i), R + pos.getY(i))
  }
  function height(x, z, retry = true) {
    x = clamp(x, -half, half)
    z = clamp(z, -half / 2, half / 2)
    const i = Math.min(n - 1, Math.floor(index(x, half)))
    const j = Math.min(n - 1, Math.floor(index(z, half / 2)))
    radial(ray.direction, x, z, 1)
    const [a, b, c, d] = corners
    // An edge along a parallel bows slightly towards the pole.
    for (const row of [j, j + (z > 0 ? -1 : 1)]) {
      if (row < 0 || row >= n) continue
      const k = i + row * (n + 1)
      sample(a, k)
      sample(b, k + 1)
      sample(c, k + n + 1)
      sample(d, k + n + 2)
      if (ray.intersectTriangle(a, b, c, false, hit) || ray.intersectTriangle(d, c, b, false, hit))
        return hit.length() - R
    }
    // A ray exactly on a shared edge can round outside both triangles.
    // Retry at most one millimetre into the cell on each axis.
    if (retry) return height(x + (i + .5 - index(x, half)) * .002, z + (j + .5 - index(z, half / 2)) * .002, false)
    return -21 // the seam and both poles are deep water
  }
  // Elevations at the same vertices used for foot placement drive the shoals and surf.
  const depths = new T.DataTexture(
    Uint8Array.from({ length: pos.count }, (_, i) => clamp((pos.getY(i) + 52) * 4, 0, 255)),
    n + 1,
    n + 1,
    T.RedFormat,
  )
  depths.magFilter = depths.minFilter = T.LinearFilter
  depths.needsUpdate = true
  // Bake shelter from the low sun once for the ridges and water below them.
  const shade = new Uint8Array(pos.count)
  for (let k = 0; k < pos.count; k++) {
    const y = Math.max(pos.getY(k), 0)
    let horizon = 0
    for (let d = 2; d <= 36; d += 2) {
      const sample = k - d * (n + 1) - d / 2
      if (sample < 0 || k % (n + 1) < d / 2) break
      horizon = Math.max(horizon, (pos.getY(sample) - y) / (pos.getZ(k) - pos.getZ(sample)))
    }
    shade[k] = 255 * clamp((horizon - 0.15) * 4, 0, 1)
  }
  const shelter = new T.DataTexture(shade, n + 1, n + 1, T.RedFormat)
  shelter.magFilter = shelter.minFilter = T.LinearFilter
  shelter.needsUpdate = true
  const sun = new T.Vector3(), inverse = new T.Matrix3()
  const surface = (water) =>
    new T.ShaderMaterial({
      side: water ? T.DoubleSide : T.FrontSide,
      uniforms: {
        time,
        shelter: { value: shelter },
        sun: { value: sun },
        depths: { value: depths },
        rock: { value: tex.rock },
        waves: { value: tex.normal },
      },
      vertexShader: `${globe(id)}
  varying vec3 pt,n,place;varying vec2 grid;
  void main(){
    pt=position;${water ? 'pt.y=0.;' : ''}
    grid=(vec2(uv.x,1.-uv.y)*${n}.+.5)/${n+1}.;
    place=globe(pt);
    vec3 up=normalize(place-vec3(cameraPosition.x,-${R}.,cameraPosition.z));
    ${water ? 'n=up;' : `
    float b=cameraPosition.z/${R}.;
    vec3 east=normalize(cross(up,vec3(0.,sin(b),cos(b))));
    n=mat3(east,up,cross(east,up))*normal;`}
    gl_Position=projectionMatrix*viewMatrix*vec4(place,1.);
  }`,
      fragmentShader: `uniform float time;uniform vec3 sun;uniform sampler2D rock,waves,depths,shelter;varying vec3 pt,n,place;varying vec2 grid;
  ${waterHaze}
  void main(){
   vec3 v=normalize(cameraPosition-place);
   vec3 l=sun;
   vec3 fog=${warm ? 'vec3(.91,.61,.4)' : 'vec3(.48,.76,.84)'};
   vec3 col;
   ${
     water
       ? `
    vec2 st=pt.xz;
    vec2 w=texture2D(waves,st*.052+time*.014).xy+texture2D(waves,st*.025-time*.009).yx-1.;
    if(cameraPosition.y<0.){
      vec3 r=reflect(-v,normalize(vec3(w.x,1.5,w.y)));
      vec3 surface=mix(vec3(.021,.21,.27),vec3(.94,1.,1.),smoothstep(.46,.74,-r.y));
      gl_FragColor=vec4(submerged(surface,place-cameraPosition,time,${!warm}),1.);return;
    }
    float depth=52.-texture2D(depths,grid).r*63.75;
    float shoal=texture2D(rock,st*.012+w*.024).r;
    float streak=texture2D(waves,st*.004+time*.001).r;
    float current=texture2D(rock,st*.003+w*.02).g;
    float bath=depth+6.*streak-9.*shoal+1.8*w.x+6.*current;
    float lace=texture2D(waves,st*.029+vec2(.004,-.003)*time+current*.09).x;
    vec3 r=reflect(-v,normalize(n+vec3(w.x*.31,0.,w.y*.31)));
    float shine=pow(max(dot(l,r),0.),164.);
    vec3 deep=${warm ? 'vec3(.013,.138,.204)' : 'vec3(.014,.073,.19)'};
    vec3 shallows=${warm ? 'vec3(.12,.78,.65)' : 'vec3(.24,.74,.85)'};
    col=mix(shallows,deep,smoothstep(-3.,26.,bath));
    col*=.65+.34*streak+.37*shoal+.16*lace;
    col+=vec3(.26,.37,.31)*smoothstep(.63,.91,lace)*smoothstep(.4,.87,streak);
    float fresnel=.055+.77*pow(max(0.,1.-abs(dot(v,normalize(n)))),3.);
    col=mix(col,fog*(.7+.54*streak),fresnel)+fog*shine*2.;
    float breaker=sin(depth*2.-time*1.6+3.*w.x);
    float foam=(1.-smoothstep(.3,6.,depth))*(.35+.62*smoothstep(.52,1.,breaker))*smoothstep(.06,.46,length(w));
    col=mix(col,vec3(.94,1.,1.),foam);
   `
       : `
    vec2 st=pt.xz+pt.y*vec2(.69,.37);
    if(cameraPosition.y<0.){
      vec2 chop=texture2D(waves,st*.074+.017*time).xy+texture2D(waves,st.yx*.128-.023*time).yx-1.;
      float ripple=sin(12.*st.x+2.*sin(st.y*1.81));
      float pattern=.62+.58*texture2D(rock,st*.28).r+.071*ripple+1.6*pow(max(0.,1.-length(chop)*2.7),3.);
      gl_FragColor=vec4(submerged(${warm ? 'vec3(.67,.58,.34)' : 'vec3(.35,.59,.82)'}*pattern,place-cameraPosition,time,${!warm}),1.);return;
    }
    float large=texture2D(rock,st*.004).g;
    float small=texture2D(rock,st*.063).g;
    float veins=texture2D(rock,st*.019+large*.3).r;
    float slope=dot(normalize(n),normalize(place-vec3(cameraPosition.x,-${R}.,cameraPosition.z)));
    float snow=smoothstep(${warm ? '211.,269.' : '28.,112.'},pt.y+large*88.+slope*61.-47.);
    float ledge=sin(.45*pt.y+large*12.+small*4.+veins*6.);
    vec3 cliff=${warm ? 'vec3(.59,.242,.098)' : 'vec3(.103,.26,.39)'};
    vec3 moss=${warm ? 'vec3(.36,.41,.115)' : 'vec3(.31,.59,.69)'};
    col=mix(cliff*(.89+.084*ledge),moss,smoothstep(.58,.98,slope+veins*.74));
    col=mix(${warm ? 'vec3(.99,.73,.41)' : 'vec3(.43,.86,.98)'},col,smoothstep(.7,6.,pt.y+veins*5.));
    col=mix(col,vec3(.92,.96,1.),snow*smoothstep(.42,.81,slope));
    col*=.65+large*.92+small*.84+veins*.74;
    float cover=texture2D(rock,pt.xz*.146).r;
    col*=.78+cover*1.24;
    col*=.54+max(0.,dot(normalize(n),l))*1.21;
   `
   }
   col*=mix(vec3(1.),vec3(.41,.55,.71),texture2D(shelter,grid).r);
   float air=mix(.00081,.00032,smoothstep(55.,440.,cameraPosition.y));
   gl_FragColor=vec4(mix(col,fog,1.-exp(-distance(place,cameraPosition)*air)),1.);
  }`,
    })
  for (const water of [false, true]) {
    const layer = new T.Mesh(mesh, surface(water))
    layer.frustumCulled = false
    group.add(layer)
  }
  // Grouped outcrops leave the landing approach open.
  const stone = new T.InstancedMesh(
    warm ? new T.DodecahedronGeometry(1, 1) : new T.CylinderGeometry(0.19, 0.56, 2, 6),
    new T.MeshStandardMaterial({
      color: warm ? 0xba7951 : 0xc0f0ff,
      flatShading: true,
      map: warm ? tex.rock : null,
      roughness: warm ? 0.86 : 0.19,
      metalness: warm ? 0.08 : 0.43,
      envMap: tex.sky,
    }),
    3500,
  )
  const matrix = new T.Object3D()
  const obstacles = []
  function clear(x, z) {
    return !obstacles.some(([a, b, r]) => Math.abs(x - a) < r && Math.hypot(a - x, b - z) < r)
  }
  let count = 0
  for (let i = 0; i < 850; i++) {
    const angle = random() * Math.PI * 2,
      rad = 8 + random() ** 2 * 660
    const x = Math.cos(angle) * rad,
      z = Math.sin(angle) * rad
    if (Math.abs(x) < 6 || height(x, z) < 0) continue
    const size = Math.min(1, rad / 66) * (0.84 + random() * 5)
    obstacles.push([x, z, size * 1.7 + 0.35])
    for (let j = 0; j < 6 && count < stone.instanceMatrix.count; j++) {
      const a = x + size * (random() - 0.5),
        b = z + size * (random() - 0.5),
        k = size * (1 - j * 0.14)
      matrix.position.set(a, height(a, b), b)
      matrix.scale.set(k, k * (warm ? 0.43 + random() * 0.6 : 1 + random() * 2), k)
      matrix.rotation.set(random() - 0.5, random() * 6, random() - 0.5)
      matrix.updateMatrix()
      stone.setMatrixAt(count++, matrix.matrix)
    }
  }
  stone.count = count
  stone.frustumCulled = false
  stone.material.onBeforeCompile = (shader) => {
    shader.vertexShader = globe(id) + shader.vertexShader.replace('#include <project_vertex>', `
      vec4 mvPosition=viewMatrix*vec4(globe((instanceMatrix*vec4(transformed,1.)).xyz),1.);
      gl_Position=projectionMatrix*mvPosition;`)
  }
  const forest = garden(group, time, warm ? 'SAFFRON' : 'ICE')
  const canopy = new T.IcosahedronGeometry(1)
  const pine = conifer(random)
  const trunk = new T.CylinderGeometry(0.43, 1, 1, 5)
  for (let i = 0; i < 21600; i++) {
    const a = random() * Math.PI * 2,
      r = 12 + random() ** 1.4 * 1030
    const x = r * Math.sin(a),
      z = r * Math.cos(a),
      y = height(x, z)
    if (r < 61 && Math.abs(x) < 11 + Math.max(0, -z) * 0.67) continue
    if (y < 1.2 || y > (warm ? 119 : 48) || Math.abs(x) < 7 || noise.noise(x / 98, z / 98) < -0.29) continue
    if (Math.abs(height(x + 3, z) - y) > 3.6) continue
    const h = (warm ? 5 : 3) + random() ** 2 * (warm ? 14 : 10)
    const w = h * (0.19 + 0.126 * random())
    const tone = warm ? [0x356021, 0x5b761b, 0xae5211, 0x21624b] : [0x104248, 0x489f9c, 0x699ba6, 0x155267]
    const yaw = random() * Math.PI
    for (const turn of [yaw, yaw + Math.PI / 2])
      forest.put(pine, x, y - h * 0.074, z, w, h, w, tone[i % 4], turn)
    if (r > 55) forest.put(canopy, x, y + h * 0.47, z, w * 0.77, h * 0.34, w * 0.77, tone[i % 4], yaw)
    if (r < 155) {
      forest.put(trunk, x, y + h * 0.115, z, 0.11, h * 0.38, 0.11, 0x513024)
      obstacles.push([x, z, 0.41])
    }
  }
  // Gliders ride the thermal above the open channel, clear of the landing path.
  const wing = new T.BufferGeometry()
  wing.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [
        1, 0, 0, -0.7, 0, -0.16, -0.7, 0, 0.16, 0.59, 0, 0, -0.45, 0, 0, -0.36, 0.15, 1.48, 0.59, 0, 0, -0.36,
        0.15, -1.48, -0.45, 0, 0,
      ],
      3,
    ),
  )
  wing.computeVertexNormals()
  wing.userData.GLIDER = 1
  for (let i = 0; i < 39; i++) {
    const size = 0.58 + random() * 0.75
    forest.put(
      wing,
      random() * 46 - 23,
      21 + random() * 16,
      -77 + random() * 33,
      size,
      size,
      size,
      warm ? 0x362234 : 0xf8edc5,
    )
  }
  forest.finish()
  const lamp = new T.DirectionalLight(warm ? 0xffc38b : 0xb8e5ff, 2.5)
  group.add(stone, lamp, new T.HemisphereLight(0xffeee9, 0x836f89, 1.2))
  let reef
  function update(eye, compass) {
    sun.set(-0.5, 0.24, -1).normalize().applyMatrix3(inverse.copy(compass).transpose())
    lamp.position.copy(sun)
    stone.visible = eye.y >= 0
    if (eye.y < 0 && !reef && marine) reef = marine(group, time, height, warm)
    reef?.(eye)
  }
  return { group, height, clear, update }
}
