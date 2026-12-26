// [INVENTED] A tabletop ferry plan and a public fountain. No ceremonial objects.
import * as T from 'three'
import { scape } from '../shared/scape.js'
import { fixture } from '../life/fixtures.js'

export function lakeside(group,people,center,council) {
  const model = new T.Group()
  model.position.copy(center)
  model.name='meeting place'
  group.add(model)
  const oak=0x985735, gold=0xfac566, teal=0x198786, stone=0xafa593
  const materials=new Map()
  function put(name,color,x,y,z,w,h,d,shape=new T.BoxGeometry(w,h,d)) {
    if (!materials.has(color)) materials.set(color,new T.MeshStandardMaterial({color}))
    const item=new T.Mesh(shape,materials.get(color))
    item.name=name
    item.position.set(x,y,z)
    model.add(item)
    return item
  }
  const dispose=()=>{
    model.traverse(o=>o.geometry?.dispose())
    materials.forEach(m=>m.dispose())
  }
  if (council) {
    for(const x of [-.68,.68]) for(const z of [-.34,.34]) put('leg',oak,x,.28,z,.08,.56,.08)
    put('table',oak,0,.54,0,1.91,.08,1.09)
    put('lake',0x317893,0,.59,0,1.85,.08,1.04)
    for (const side of [-1,1]) {
      put('shore',stone,side*.73,.66,0,.38,.08,1)
      put('bridge',oak,side*.42,.72,.26,.47,.06,.24).rotation.z=side*.29
    }
    const hull=new T.CylinderGeometry(.53,.39,.16,16)
    hull.scale(1,1,.41)
    put('ferry',teal,0,.71,-.14,0,0,0,hull)
    for (const side of [-1,1]) put('gunwale',gold,0,.8,-.14+side*.17,.89,.06,.04)
    const seats=[-.19,.19].map(x=>put('return seat',gold,x,.83,-.14,.13,.1,.31))
    for(const x of [.584,.89]) put('frame',oak,x,.98,.05,.045,.56,.06)
    put('lintel',oak,.74,1.27,.05,.35,.05,.07)
    const door=put('waiting room',0xa84a2c,.74,.98,.05,.27,.54,.04)
    const knob=put('handle',gold,.64,1.1,.012,0,0,0,new T.SphereGeometry(.026))
    const bar=put('condition',gold,.74,1,.01,.39,.046,.03)
    put('mast',oak,-.75,.97,.03,.036,.61,.036)
    const flag=put('signal',gold,-.59,.78,.03,.29,.15,.02)
    const plan=put('readback',0xfff0d1,0,.66,-.4,.63,.026,.16)
    return {dispose,show(step,h,i){
      const morning=i>=19
      seats.forEach((s,n)=>{
        s.visible=h[17]!==undefined
        s.position.x=(n ? 1 : -1)*(h[18]===0 ? .24 : .14)
      })
      plan.visible=h[18]!==undefined && h[18]!==2
      plan.rotation.y=h[18]===1 ? -.42 : 0
      knob.visible=bar.visible=!morning
      door.rotation.y=morning ? Math.PI/2 : 0
      door.position.set(morning ? .89 : .74,.98,morning ? .18 : .05)
      flag.position.y=morning ? 1.2 : .8
      flag.rotation.z=morning ? 0 : -.58
    }}
  }
  const bench=fixture('bench',{place:'Park garden'}).group
  bench.position.set(.24,0,-.28)
  model.add(bench)
  // Use the Park fountain already beside this bench. Keep the path in front clear.
  for(let row=0;row<4;row++) {
    for(let n=0;n<3;n++)
      put('masonry',row%2 ? 0x9c806b : stone,-1.91+n*.422+(row%2)*.12,.083+row*.166,-.33,.417,.161,.38)
  }
  put('capstone',0xdcc7ac,-1.43,.71,-.33,1.46,.093,.42)
  const [jo,kit]=people
  const rail=put('rail',oak,1.52,1,-.48,.82,.07,.08)
  for(const x of [1.18,1.86]) put('post',oak,x,.5,-.48,.06,1,.06)
  let seated, signal, tapped
  return {dispose,show(step,h,i){
    const alone=h[8]===1 && h[9]===0
    const later=i>=10
    const walking=i===9 || i===8 && step===2
    if (seated!==!walking) {
      seated=!walking
      jo.pose(seated ? 'sit' : 'stand')
    }
    kit.root.visible=h[4]===0 && i<=7 && h[7]!==1
    kit.root.position.copy(center).add(new T.Vector3(1.5,0,-.84))
    jo.root.position.copy(center).add(new T.Vector3(h[0] ? -.19 : .46,0,-.26))
    jo.root.rotation.y=h[0] ? -.45 : .35
    if (walking) {
      jo.root.position.copy(center).add(new T.Vector3(h[8] ? -1.03 : -.56,0,.49))
      jo.root.rotation.y=h[8] ? -1.2 : -.9
    }
    jo.root.visible=!(later && (alone || h[10]!==undefined))
    if (later && jo.root.visible) jo.gesture('wave')
    signal=i===6 && step===2 ? performance.now() : null
    tapped=false
    jo.root.rotation.x=0
    if (i===3 || later && alone) jo.gesture('listen')
  },tick(gentle){
    if(signal===null)return
    const elapsed=performance.now()-signal
    jo.root.rotation.x=gentle ? .08 : Math.sin(Math.min(1,elapsed/490)*Math.PI)*.115
    if(!tapped && elapsed>=300){
      tapped=true
      if(kit.root.visible) kit.gesture('reach',rail.position.clone().add(center))
      scape.act('tap')
    }
  }}
}
