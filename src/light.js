import * as T from 'three'
import { scene, V, tex, pi, paint, rnd, clamp } from './base.js'
export const time = { value: 0 },
  rain = { value: 0 },
  mood = { value: 0 },
  sun = { value: V() },
  planeY = { value: 0 }
const reflection = new T.WebGLRenderTarget(800, 450, { type: T.HalfFloatType })
const mirrorMatrix = new T.Matrix4()
const shared = {
  sun,
  time,
  rain,
  mood,
  planeY,
  reflection: { value: reflection.texture },
  mirrorMatrix: { value: mirrorMatrix },
}
export function wetSurface(m) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared)
    s.vertexShader =
      'varying vec3 ws,vLocalDeck;\n' +
      s.vertexShader.replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
 vec4 coord=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 coord=instanceMatrix*coord;
 #endif
 vLocalDeck=coord.xyz;ws=(modelMatrix*coord).xyz;`,
      )
    s.fragmentShader =
      `uniform sampler2D reflection;uniform mat4 mirrorMatrix;uniform float rain,time,planeY,mood;varying vec3 ws,vLocalDeck;\n` +
      s.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
 float wetness=smoothstep(.175,.38,texture2D(map,ws.xz*.017).r*.61+texture2D(map,ws.zx*.046).r*.39+.17*rain);
 roughnessFactor=mix(.57,.115,wetness);
 diffuseColor.rgb*=1.-.38*wetness;`,
        )
        .replace(
          '#include <opaque_fragment>',
          `
 float lamp=clamp(round((vLocalDeck.z+13.)/19.),0.,3.)*19.-13.;
 vec2 lampOffset=vec2(abs(vLocalDeck.x)-5.4,vLocalDeck.z-lamp);
 float falloff=dot(lampOffset,lampOffset);
 outgoingLight+=vec3(1.,.47,.135)*(.58+step(1.5,mood)*2.45)*diffuseColor.rgb/(1.+.18*falloff);
 vec4 uvw=mirrorMatrix*vec4(ws,1.);
 vec2 uv=uvw.xy/uvw.w*.5+.5;
 float fr=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
 vec2 warp=texture2D(normalMap,ws.xz*.22).xy-.5;
 vec2 wave=texture2D(normalMap,ws.zx*.45+time*.018).xy-.5;
 vec3 shine=texture2D(reflection,uv+warp*.036+wave*.012*rain).rgb;
 if(abs(planeY-ws.y)<.18 && uvw.w>0.) outgoingLight=mix(outgoingLight,shine,wetness*(.14+.78*fr));
 #include <opaque_fragment>`,
        )
  }
  return m
}
export function lighting(renderer, cam) {
  const sunLight = new T.DirectionalLight(),
    fill = new T.HemisphereLight(0xc1d6ff, 0xe2af85, 1)
  scene.add(sunLight, sunLight.target, fill)
  sunLight.castShadow = true
  const sh = sunLight.shadow
  sh.mapSize.set(2048, 2048)
  sh.bias = -0.00022
  sh.normalBias = 0.038
  sh.radius = 2
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  scene.fog = new T.FogExp2(0xe2cbb9, 0.0014)
  tex.sky.mapping = T.EquirectangularReflectionMapping
  scene.environment = tex.sky
  const sky = new T.Mesh(
    new T.SphereGeometry(4400, 32, 24),
    new T.ShaderMaterial({
      uniforms: { ...shared, day: { value: tex.sky }, dusk: { value: tex.dusk } },
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform sampler2D day,dusk; uniform float mood,rain;uniform vec3 sun; varying vec3 ray;
 void main(){
 vec3 d=normalize(ray);
 float u=atan(d.x,-d.z)/6.283185+0.60;
 float h=asin(max(d.y,0.))/.315e1;
 float dist=length(d-sun);
 vec3 col=texture2D(dusk,vec2(u+.039,.497+h*.931)).rgb;
 col*=mix(vec3(2.24,1.68,1.17),vec3(.84,.8,1.03),smoothstep(.04,.41,d.y));
 vec3 cloud=texture2D(day,vec2(u,.5+h)).rgb;
 col=mix(col,cloud*vec3(1.4,1.62,1.95),step(.5,mood));
 if(mood>1.5)col=col*vec3(.05,.07,.15)+vec3(.005,.01,.035);
 col=mix(col,col*vec3(.36,.43,.54),rain);
 vec3 gold=mood<.5?vec3(1.,.55,.21):vec3(1.,.91,.81);
 col+=gold*(.031/(.0025+dist*dist)+48.*(1.-smoothstep(.013,.015,dist)))*(1.-rain*.86)*(mood>1.5?.062:1.);
 gl_FragColor=vec4(col,1.);
 }`,
    }),
  )
  sky.renderOrder = 10
  scene.add(sky)
  const water = new T.Mesh(
    new T.PlaneGeometry(5200, 5200).rotateX(-pi / 2),
    new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { ...shared, bump: { value: tex.normal }, haze: { value: scene.fog.color } },
      vertexShader: `varying vec3 pos;void main(){pos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform sampler2D bump,reflection;uniform mat4 mirrorMatrix;uniform float time,mood,rain,planeY;uniform vec3 sun,haze;varying vec3 pos;
 void main(){
 vec2 s=pos.xz;
 if(cameraPosition.y<0.) {
   vec2 chop=texture2D(bump,s*.068+vec2(.011,.019)*time).rg+texture2D(bump,s.yx*.19-time*.016).gr-1.;
   vec3 r=reflect(normalize(pos-cameraPosition),normalize(vec3(chop.x,1.5,chop.y)));
   float sky=smoothstep(.46,.76,-r.y);
   float sparkle=pow(max(0.,dot(r,normalize(vec3(.32,-.53,-.78)))),88.);
   gl_FragColor=vec4(mix(vec3(.008,.085,.12),vec3(1.,1.6,1.74),sky)+vec3(.5,.92,1.)*sparkle,1.);
   return;
 }
 vec2 detail=texture2D(bump,s*vec2(.018,.042)+vec2(.007,-.009)*time).rg+texture2D(bump,s.yx*.025+time*.007).gr-1.;
 vec2 fine=texture2D(bump,s*.151-time*.019).rg-.5;
 vec3 eye=normalize(cameraPosition-pos);
 float l=distance(cameraPosition,pos);
 vec3 n=normalize(vec3((detail.x+.38*fine.x)*.44,1.,(detail.y+.45*fine.y)*.72));
 // On foot the mirror stands at the paving, above the lake. Look along the same reflected ray.
 vec4 q=mirrorMatrix*vec4(pos.x,2.*planeY-pos.y,pos.z,1.);
 vec2 v=q.xy/q.w*.5+.5+n.xz*vec2(.046,.105);
 vec3 r=texture2D(reflection,clamp(v,.002,.998)).rgb;
 float fr=.14+.8*pow(1.-clamp(dot(n,eye),0.,1.),3.);
 vec3 deep=mix(vec3(.012,.17,.17),vec3(.009,.068,.085),smoothstep(4.,44.,l))*(mood>1.5?.15:1.);
 vec3 c=mix(deep,r,fr);
 c+=vec3(2.6,1.75,.74)*pow(max(0.,dot(reflect(-eye,n),sun)),620.)*(1.-rain*.85);
 gl_FragColor=vec4(mix(c,haze,smoothstep(280.,2100.,l)),1.);
 }`,
    }),
  )
  water.renderOrder = 4
  scene.add(water)
  const mirror = new T.PerspectiveCamera(),
    dir = V(),
    last = V(1e4, 0, 0)
  let span = 0,
    old = -1,
    revision = -1
  function change() {
    const m = mood.value,
      r = rain.value
    sun.value
      .set(
        ...[
          [-0.251, 0.194, -1],
          [0.45, 0.88, -0.47],
          [-0.43, 0.41, -1],
        ][m],
      )
      .normalize()
    sunLight.color.set([0xffda99, 0xfff5e0, 0xb4caff][m])
    sunLight.intensity = [5.1, 3.2, 0.42][m] * (1 - r * 0.59)
    fill.intensity = [1.01, 1.16, 0.37][m]
    scene.environmentIntensity = [0.36, 0.52, 0.082][m]
    scene.fog.color.set([0xecc7ac, 0xbad6e5, 0x435473][m]).lerp(new T.Color(0x888e9b), r * 0.57)
    scene.fog.density = 0.00116 + r * 0.00097
    last.set(1e5, 0, 0)
  }
  change()
  const frame = new T.WebGLRenderTarget(2, 2, {
    type: T.HalfFloatType,
    depthTexture: new T.DepthTexture(2, 2),
  })
  const screen = new T.Scene(),
    flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const post = new T.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    uniforms: {
      sceneMap: { value: frame.texture },
      depthMap: { value: frame.depthTexture },
      sunXY: { value: V() },
      resolution: { value: new T.Vector2() },
      quality: { value: 1 },
      inside: { value: 0 },
      submerged: { value: 0 },
      inverseView: { value: new T.Matrix4() },
      rippleMap: { value: tex.normal },
      mood,
      time,
      rain,
      near: { value: 0.08 },
    },
    vertexShader: `varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `varying vec2 coord;uniform sampler2D sceneMap,depthMap;uniform vec2 resolution;uniform vec3 sunXY;
 uniform float mood,time,rain,quality,near,inside,submerged;
 uniform mat4 inverseView;
 uniform sampler2D rippleMap;
 float depth(vec2 p){return near/(1.-texture2D(depthMap,p).x+near/mix(5100.,108.,submerged));}
 // Edges, leaves included, smoothed along their own direction (after FXAA). Brightness is squeezed first, so a lamp
 // does not outweigh what stands beside it.
 vec3 squeezed(vec2 p){vec3 c=texture2D(sceneMap,p).rgb;return c/(1.+max(c.r,max(c.g,c.b)));}
 vec3 smoothEdges(vec2 p){
 const vec3 L=vec3(.299,.587,.114);
 vec2 px=1./resolution;
 vec3 m=squeezed(p);
 float a=dot(squeezed(p+px*vec2(-1.,-1.)),L),b=dot(squeezed(p+px*vec2(1.,-1.)),L),
 c=dot(squeezed(p+px*vec2(-1.,1.)),L),e=dot(squeezed(p+px),L),o=dot(m,L);
 float lo=min(o,min(min(a,b),min(c,e))),hi=max(o,max(max(a,b),max(c,e)));
 if(hi-lo>max(.02,hi*.1)){
 vec2 way=vec2(c+e-a-b,a+c-b-e);
 way=clamp(way/(min(abs(way.x),abs(way.y))+max((a+b+c+e)*.03,.004)),-8.,8.)*px;
 vec3 near2=.5*(squeezed(p-way/6.)+squeezed(p+way/6.));
 vec3 wide=near2*.5+.25*(squeezed(p-way*.5)+squeezed(p+way*.5));
 float w=dot(wide,L);
 m=w<lo||w>hi?near2:wide;
 }
 return m/max(1.-max(m.r,max(m.g,m.b)),.001);
 }
 // Pixels side by side look in two different directions, and here they share what they found. Only side by side:
 // a driver may work out one difference for both rows, so a pattern that also changed from row to row would remain.
 float shared(float v){return v+dFdx(v)*(.5-mod(floor(gl_FragCoord.x),2.));}
 void main(){
 vec2 uv=coord;vec3 col=quality>.5?smoothEdges(uv):texture2D(sceneMap,uv).rgb;
 float d=depth(uv),seed=.5*mod(floor(gl_FragCoord.x),2.);
 float occ=0.;
 vec2 offset=vec2(cos(seed*3.),sin(seed*3.));
 vec3 glow=vec3(0.);
 if(quality>.5){
 for(int i=0;i<9;i++){
 float f=(float(i)+.65)/9.;
 vec2 tap=offset/resolution;
 // Both sides at once: on a floor seen at a slant, one side is as much nearer as the other is farther, and nothing is in the way.
 // Farther taps count for less, so a thing's edge does not draw itself again beside it.
 if(d<90.){
 vec2 reach=tap*clamp(resolution.y*.6/d,3.,38.)*f;
 float near1=d-depth(uv+reach),near2=d-depth(uv-reach);
 float delta=max(near1,near2)+min(0.,min(near1,near2));
 occ+=1.9*(1.-f)*smoothstep(.015,.13,delta)*(1.-smoothstep(.18,.9,delta));
 }
 vec3 a=texture2D(sceneMap,uv+tap*(1.+f*f*11.)).rgb;
 glow+=max(min(a,vec3(8.))-.91,0.);
 offset=mat2(-.737,-.676,.676,-.737)*offset;
 }
 // Neighbouring pixels looked in different directions. Sharing what they found takes the pattern out.
 occ=shared(occ);
 // Far away, depth is too coarse to tell a crevice from a slope.
 col*=1.-clamp(occ,0.,9.)*.097*(1.-smoothstep(30.,90.,d));
 col+=max(vec3(0.),vec3(shared(glow.r),shared(glow.g),shared(glow.b)))*.029;
 }
 vec2 edge=(uv-.5)*vec2(resolution.x/resolution.y,1.);
 vec2 delta=sunXY.xy-uv;
 float beam=0.;
 if(submerged<.5&&sunXY.z>0.&&length(delta)<.86){
 for(int i=0;i<10;i++){
 vec2 u=uv+delta*(float(i)+seed)*.066;
 beam+=smoothstep(95.,390.,depth(u));
 }
 }
 beam=max(0.,shared(beam));
 if(beam>0.){
 col+=vec3(1.,.55,.18)*beam*.022*exp(-length(delta)*3.6)*(1.-rain*.74)*(mood>1.5?.13:1.);
 }
 col*=mix(1.04,1.05,inside)*(1.-.27*dot(edge,edge));
 col=col*(2.51*col+.03)/(col*(2.43*col+.59)+.14);
 col=pow(max(col,vec3(0.)),vec3(.465));
 col=col*vec3(1.02,1.,.98)+vec3(.006,.012,.022);
 if(submerged>0.) {
   vec3 ray=mat3(inverseView)*vec3(uv*2.-1.,-1.);
   vec3 dir=normalize(ray);
   vec3 pt=inverseView[3].xyz+ray*d;
   vec2 k=pt.xz+.37*pt.y;
   vec2 a=texture2D(rippleMap,k*.064+time*.015).xy+texture2D(rippleMap,k.yx*.114-time*.021).yx-1.;
   float sheen=pow(max(0.,1.-length(a)*2.7),4.);
   vec3 sea=mix(vec3(.009,.087,.19),vec3(.13,.74,.79),smoothstep(-.62,.55,dir.y));
   float line=dir.x-.39*dir.y;
   sea+=vec3(.12,.17,.14)*(.48+.14*sin(line*33.+time*.38)+.09*sin(line*87.-time*.24)+.13*sin(line*19.+dir.z*4.)+.08*sin(line*164.+time*.16))*smoothstep(-.48,.54,dir.y);
   col=mix(col*vec3(.86,1.,1.06)*(.94+sheen*.81),sea,1.-exp(-.062*length(ray)*d));
 }
 // Keep the grain stationary while the camera rests.
 col+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.008;
 gl_FragColor=vec4(col,1.);
 }`,
  })
  screen.add(new T.Mesh(new T.PlaneGeometry(2, 2), post))
  const u = post.uniforms
  function resize(w, h, quality) {
    renderer.setSize(w, h, false)
    frame.setSize(w, h)
    u.resolution.value.set(w, h)
    u.quality.value = quality
    reflection.setSize(quality ? 800 : 448, quality ? 450 : 252)
  }
  const dive = new T.PerspectiveCamera()
  let ticks = 0
  function render(isInside, overDeck, rev) {
    const p = cam.position,
      wide = p.y > 36 ? 190 : 46
    cam.updateMatrixWorld()
    cam.getWorldDirection(dir)
    const update = last.distanceTo(p) > wide * 0.24 || span !== wide || rev !== revision
    if (update) {
      span = wide
      last.copy(p)
      revision = rev
      sunLight.target.position.copy(p)
      sunLight.position.copy(p).addScaledVector(sun.value, 490)
      Object.assign(sh.camera, { left: -span, right: span, top: span, bottom: -span, near: 2, far: 1100 })
      sh.camera.updateProjectionMatrix()
    }
    const y = overDeck && p.y < 14 ? 4 : 0
    if ((ticks++ % 2 === 0 || old !== y || update) && !isInside && p.y >= 0) {
      old = planeY.value = y
      mirror.copy(cam)
      mirror.position.y = y * 2 - p.y
      mirror.lookAt(mirror.position.x + dir.x, mirror.position.y - dir.y, mirror.position.z + dir.z)
      mirror.updateMatrixWorld()
      mirrorMatrix.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse)
      const cp = new T.Plane(V(0, 1, 0), -y - 0.035).applyMatrix4(mirror.matrixWorldInverse)
      const clip = new T.Vector4(...cp.normal.toArray(), cp.constant),
        e = mirror.projectionMatrix.elements
      const q = new T.Vector4(Math.sign(clip.x) / e[0], Math.sign(clip.y) / e[5], -1, (1 + e[10]) / e[14])
      clip.multiplyScalar(2 / clip.dot(q))
      e[2] = clip.x
      e[6] = clip.y
      e[10] = clip.z + 1
      e[14] = clip.w
      sky.position.copy(mirror.position)
      water.visible = false
      shared.reflection.value = null
      renderer.setRenderTarget(reflection)
      renderer.render(scene, mirror)
      shared.reflection.value = reflection.texture
      water.visible = true
    }
    sky.position.copy(p)
    if (update) renderer.shadowMap.needsUpdate = true
    renderer.setRenderTarget(frame)
    if (p.y < 0) {
      // At 108 m less than 0.13% of the scene survives absorption.
      dive.copy(cam, false)
      dive.far = 108
      dive.updateProjectionMatrix()
      renderer.render(scene, dive)
    } else renderer.render(scene, cam)
    const projected = u.sunXY.value.copy(sun.value).multiplyScalar(500).add(p).project(cam)
    projected.x = projected.x * 0.5 + 0.5
    projected.y = projected.y * 0.5 + 0.5
    projected.z = dir.dot(sun.value)
    u.near.value = cam.near
    u.submerged.value = p.y < 0 ? 1 : 0
    if (p.y < 0) {
      u.inverseView.value
        .copy(cam.matrixWorld)
        .scale(V(1 / cam.projectionMatrix.elements[0], 1 / cam.projectionMatrix.elements[5], 1))
    }
    u.inside.value = isInside ? 1 : 0
    renderer.setRenderTarget(null)
    renderer.render(screen, flat)
  }
  return { change, render, resize }
}
