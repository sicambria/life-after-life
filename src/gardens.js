import * as T from 'three'
import { fir } from './land.js'
import { tex } from './base.js'

// Surface positions store longitude and latitude as metres along the equator.
// Express the globe in the visitor's east/up/south frame. Heights stay radial.
export const radius = (id) => id === 1 ? 4200 : 3400
export const globe = (id) => `
vec3 globe(vec3 p){
 const float R=${radius(id)}.;
 vec2 a=vec2(p.x-cameraPosition.x,p.z)/R;
 float b=cameraPosition.z/R;
 float c=cos(a.y)*cos(a.x),s=sin(a.y);
 vec3 up=vec3(cos(a.y)*sin(a.x),c*cos(b)+s*sin(b),s*cos(b)-c*sin(b));
 return vec3(cameraPosition.x,-R,cameraPosition.z)+up*(R+p.y);
}
`

export const waterHaze = `
vec3 submerged(vec3 col,vec3 ray,float t,bool ice){
 vec3 d=normalize(ray);
 float a=(d.x-.42*d.y+.14*d.z)*24.;
 float shafts=.42+.22*sin(a+t*.23)+.14*sin(a*3.84-t*.29)+.12*cos(a*1.67+t*.14)+.082*cos(7.13*a-t*.53);
 float up=smoothstep(-.73,.59,d.y);
 vec3 haze=ice?mix(vec3(.026,.061,.18),vec3(.28,.65,.94),up)
              :mix(vec3(.008,.12,.16),vec3(.22,.78,.69),up);
 haze+=vec3(.106,.164,.147)*shafts*smoothstep(-.43,.49,d.y);
 return mix(col,haze,1.-exp(-length(ray)*(ice?.049:.057)));
}
`
// Each prototype costs one draw per habitat. Color is linear in the valley render target.
export function garden(parent, clock, habitat) {
  const planet = habitat === 'ICE' ? 2 : habitat === 'SAFFRON' ? 1 : 0
  const groups = new Map(),
    m = new T.Object3D()
  function put(shape, x, y, z, w, h, d, color, yaw = 0, lean = 0, tilt = 0) {
    if (!groups.has(shape)) groups.set(shape, [])
    m.position.set(x, y, z)
    m.scale.set(w, h, d)
    m.rotation.set(tilt, yaw, lean, 'YXZ')
    m.updateMatrix()
    groups.get(shape).push([m.matrix.clone(), new T.Color(color)])
  }
  function finish() {
    for (const [shape, items] of groups) {
      const mat = new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: {
          clock,
          foliage: { value: shape.foliage || null },
          stone: { value: tex.rock },
          water: { value: tex.normal },
        },
        defines: { [habitat]: 1, ...shape.userData },
        vertexShader: `${planet ? globe(planet) : ''}
      uniform float clock;
      varying vec3 p,N,c,q;
      void main(){
       q=position;
       c=instanceColor;
       p=(instanceMatrix*vec4(q,1.)).xyz;
       mat3 basis=mat3(instanceMatrix);
       N=normalize(basis*(normal/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]))));
       #ifdef GLIDER
       float phase=clock*.18+float(gl_InstanceID)*.017;
       p.x+=41.*sin(phase);
       p.z+=16.*cos(phase);
       p.y+=length(basis[2])*abs(q.z)*.38*sin(clock*5.+float(gl_InstanceID))+sin(phase*3.);
       vec2 span=(basis*q).xz;
       p.xz+=mat2(cos(phase),-sin(phase),sin(phase),cos(phase))*span-span;
       #endif
       #ifdef FROND
       p.x+=q.y*q.y*(.18*sin(clock*1.45+p.z)+.11*sin(3.*p.y+clock));
       #endif
       #ifdef FISH
       p+=basis[2]*sin(clock*6.8+dot(instanceMatrix[3].xyz,vec3(.37,1.,.49))+q.x*5.)*pow(max(.22-q.x,0.),2.)*.42;
       #endif
       ${planet ? 'p=globe(p);' : ''}
       gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
        fragmentShader: `
      varying vec3 p,N,c,q;
      ${waterHaze}
      uniform sampler2D stone,water,foliage;
      uniform float clock;
      void main(){
       vec3 ray=p-cameraPosition;
       float dist=length(ray);
       vec3 n=normalize(N);
       vec3 col=c;
       #ifdef FAN
       vec4 lace=texture2D(foliage,vec2(q.x*.5+.5,q.y));
       if(lace.a<.34)discard;
       col*=.62+lace.g;
       #endif
       #ifdef FISH
        float eye=length((q.xy-vec2(.232,.034))*vec2(1.,.86));
        float bands=1.-smoothstep(.14,.26,abs(sin(q.x*20.+q.y*2.)));
        if(c.r>.75)col=mix(c,vec3(1.,.91,.7),bands*.94);
        else if(c.b>.5)col=mix(c,vec3(.012,.025,.099),(1.-smoothstep(.0,.03,abs(q.y-.025*sin(q.x*10.)))));
        else col=mix(c,vec3(.014,.03,.08),bands*.77);
        if(q.x<-.3)col=vec3(1.,.56,.042);
        col=mix(col,vec3(.99,.85,.35),1.-smoothstep(.022,.039,eye));
        col=mix(col,vec3(.006),1.-smoothstep(.014,.023,eye));
        col*=1.2-.8*q.y;
        col+=.44*pow(max(0.,dot(reflect(ray/dist,n),normalize(vec3(.4,1.,.1)))),14.);
       #else
        float pattern=texture2D(stone,p.xz*.51+p.y*.36).g;
        col*=.78+pattern*1.74;
       #endif
       col*=.49+.76*max(0.,dot(n,normalize(vec3(.36,.86,-.45))));
       #ifdef FROND
       col*=.32+.92*q.y;
       #endif
       #ifdef TREE
       vec4 leaf=texture2D(foliage,vec2(q.x*.5+.5,q.y));
       if(leaf.a<.38)discard;
       col=c*(.36+leaf.g*6.)*(.48+.66*q.y);
       #endif
       if(p.y<0.){
         vec2 uv=p.xz+.31*p.y;
         vec2 a=texture2D(water,uv*.074+.017*clock).xy+texture2D(water,uv.yx*.128-.023*clock).yx-1.;
         col*=vec3(.92,1.,1.05)*(.78+1.55*pow(max(0.,1.-length(a)*2.8),3.));
       }
       #ifndef VALLEY
       col=pow(max(vec3(0.),col),vec3(.49));
       #ifdef COVE
       vec3 fog=cameraPosition.y<0.?mix(vec3(.009,.13,.22),vec3(.13,.66,.75),smoothstep(-.75,.72,ray.y/dist)):vec3(.96,.83,.67);
       float density=cameraPosition.y<0.?.067:.006;
       if(p.y<0.)col*=vec3(.89,.99,1.);
       #else
       vec3 fog=vec3(.81,.58,.39);
       #ifdef ICE
       fog=vec3(.43,.7,.84);
       #endif
       float density=mix(.00081,.00032,smoothstep(55.,440.,cameraPosition.y));
       #endif
       #ifndef COVE
       if(cameraPosition.y<0.)col=submerged(col,ray,clock,${habitat === 'ICE'});
       else
       #endif
       col=mix(col,fog,1.-exp(-dist*density));
       #endif
       gl_FragColor=vec4(col,1.);
      }`,
      })
      const mesh = new T.InstancedMesh(shape, mat, items.length)
      items.forEach(([matrix, color], i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, color)
      })
      if (planet || shape.userData.GLIDER) mesh.frustumCulled = false
      parent.add(mesh)
    }
  }
  return { put, finish }
}

// Cross two alpha-cut silhouettes so the canopy has depth from either shore.
export function conifer(random) {
  const g = new T.PlaneGeometry(2, 1).translate(0, 0.5, 0)
  g.foliage = fir(random)
  g.userData.TREE = 1
  return g
}
