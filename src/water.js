import * as T from 'three'
import { scene, tex, tau, sin, cos } from './base.js'
import { time, sun, mood, rain } from './light.js'
import { deck } from './basins.js'

// Normalized time of flight. The same ballistic arc drives the core and loose water.
const arc = `
vec3 arc(float f){
 return vec3(0.,1.54+5.86*f*(1.-f)-.83*f,.55+4.38*f);
}`
const uniforms = { time, sun, mood, rain, skyMap: { value: null }, noiseMap: { value: null } }
export function streams(pool) {
  uniforms.skyMap.value = tex.sky
  uniforms.noiseMap.value = tex.normal
  pool.onBeforeCompile = (shader) => {
    shader.uniforms.clock = time
    shader.vertexShader =
      'varying vec2 poolXZ;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\npoolXZ=position.xz*5.51;',
      )
    shader.fragmentShader =
      'varying vec2 poolXZ;uniform float clock;\n' +
      shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
  #include <normal_fragment_maps>
  float angle=atan(poolXZ.y,poolXZ.x);
  float sector=floor(angle*2.546479+.5)*.39269908;
  vec2 dp=poolXZ-4.93*vec2(cos(sector),sin(sector));
  float d=length(dp),wave=sin(36.*d-clock*13.+sin(sector*11.));
  float edge=1.-smoothstep(.46,.94,d);
  normal=normalize(normal+mat3(viewMatrix)*vec3(dp.x,0.,dp.y)*wave*edge*.29);
  diffuseColor.rgb+=vec3(.55,.78,.76)*(.72+.28*wave)*(1.-smoothstep(.05,.37,d));
  `,
      )
  }
  return new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `uniform float time; varying vec3 n,v; varying vec2 flow;
  ${arc}
  void main(){
   float f=uv.x;
   mat4 m=modelMatrix*instanceMatrix;
   float phase=m[0].x*32.+m[0].z*14.;
   float a=-uv.y*6.283185;
   vec3 tangent=normalize(vec3(0.,5.03-11.72*f,4.38));
   vec3 side=vec3(cos(a),tangent.z*sin(a),-tangent.y*sin(a));
   flow=vec2(f-time*.915+phase,uv.y);
   float pulse=sin(flow.x*67.+a*3.)+sin(flow.x*113.-a*2.);
   float radius=.045*(1.+.24*sin(f*3.14159)+(.034+.28*f*f)*pulse);
   vec3 point=arc(f)+side*radius;
   point.x+=.031*f*sin(flow.x*41.);
   v=(m*vec4(point,1.)).xyz;
   n=mat3(m)*side;
   gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
  }`,
    fragmentShader: `uniform sampler2D skyMap,noiseMap;uniform vec3 sun;uniform float mood,rain;
  varying vec3 n,v;varying vec2 flow;
  void main(){
   vec3 eye=normalize(cameraPosition-v);
   vec3 bump=texture2D(noiseMap,flow*vec2(4.,.5)).xyz*2.-1.;
   vec3 N=normalize(n+.45*vec3(bump.xy,0.));
   vec3 r=reflect(-eye,N);
   float rim=pow(1.-abs(dot(eye,N)),2.);
   vec3 env=texture2D(skyMap,vec2(.6+atan(r.x,-r.z)/6.283,.5+asin(clamp(r.y,-1.,1.))*.318)).rgb;
   float glint=pow(max(dot(r,sun),0.),64.);
   vec3 col=mix(vec3(.12,.38,.46),vec3(1.1,1.47,1.64),rim)+env*1.7+vec3(14.,10.,5.)*glint;
   gl_FragColor=vec4(col*(mood>1.5?.23:1.)*(1.-.39*rain),.25+rim*.48+glint*.2);
  }`,
  })
}
export function fountain(pool) {
  const count = 32 * 420,
    g = new T.BufferGeometry()
  const data = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const a = ((i % 16) * tau) / 16
    data.set([sin(a), cos(a), i % 32 < 16 ? -21 : 21], 3 * i)
  }
  g.setAttribute('position', new T.BufferAttribute(data, 3))
  const spray = new T.Points(
    g,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `uniform float time; varying float light;
  ${arc}
  float hash(float x){return fract(sin(x)*4375.53);}
  void main(){
   float id=float(gl_VertexID),a=hash(id*1.37),b=hash(id*.87),c=hash(id*.39);
   float f=fract(time*(.895+.04*b)+a);
   vec3 q=arc(f);
   float spread=(.04+.26*f*f)*c;
   q.xy+=spread*vec2(sin(id*7.),cos(id*2.));
   if(c>.66){
    f=fract(time*(2.13+2.*a)+b);
    float life=.24+.25*b;
    q=arc(1.)+vec3(cos(id)*f*.54,4.905*life*life*f*(1.-f),sin(id)*f*.52);
   }
   vec2 xz=vec2(position.z,49.)+position.xy*q.z+vec2(position.y,-position.x)*q.x;
   vec4 mv=modelViewMatrix*vec4(xz.x,q.y,xz.y,1.);
   gl_Position=projectionMatrix*mv;
   gl_PointSize=clamp((10.+21.*b)/max(-mv.z,.2),1.,17.);
   light=.55+.45*sin(27.*time+id);
  }`,
      fragmentShader: `varying float light;uniform float mood;
  void main(){
   float d=length(gl_PointCoord-.5);
   gl_FragColor=vec4((vec3(.65,.99,1.15)+pow(light,6.)*vec3(3.,2.2,1.5))*(mood>1.5?.22:1.),(1.-smoothstep(.03,.5,d))*.74);
  }`,
    }),
  )
  spray.frustumCulled = false
  scene.add(spray)
  return (hub, t, p) => {
    pool.normalMap.offset.set(0.023 * t, 0.061 * t)
    spray.position.set(hub.x, deck, hub.z)
    spray.visible = p.distanceTo(spray.position) < 190
  }
}
