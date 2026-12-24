// [INVENTED] Market shift. Only the opening and the next shift have a crew.
import * as T from 'three'
import { fixture } from '../life/fixtures.js'

export function market(group, people, ground, gentle) {
  const [jo, kit] = people
  const z = 29, y = ground(0,z)
  const stall = new T.Group()
  stall.name='market'
  stall.position.set(0,y,z)
  group.add(stall)
  const table = fixture('table',{place:'Landing'}).group
  table.position.z = 0.61
  table.scale.x = 1.55
  stall.add(table)
  const paint = color => new T.MeshStandardMaterial({color,side:T.DoubleSide})
  const cane = paint(0xc6894e), rim = paint(0x784120), brass = paint(0xe3a139)
  function add(parent,geometry,material,x,h,d) {
    const m = new T.Mesh(geometry,material)
    m.position.set(x,h,d)
    parent.add(m)
    return m
  }
  function label(name) {
    const c = document.createElement('canvas')
    c.width=256
    c.height=120
    const ctx=c.getContext('2d')
    ctx.fillStyle='#fff6de'
    ctx.fillRect(0,0,256,120)
    ctx.fillStyle='#18323a'
    ctx.font='bold 80px serif'
    ctx.textAlign='center'
    ctx.fillText(name,128,87)
    const map=new T.CanvasTexture(c)
    map.colorSpace=T.SRGBColorSpace
    return new T.MeshBasicMaterial({map,side:T.DoubleSide})
  }
  const baskets = ['Ana','Sol','Ben'].map((name,i)=>{
    const b = new T.Group()
    b.name='basket '+name
    stall.add(b)
    add(b,new T.CylinderGeometry(.197,.15,.21,32),cane,0,.11,0)
    for (let j=0;j<=5;j++) add(b,new T.TorusGeometry(.15+j*.009,.009,6,32),rim,0,.01+j*.041,0).rotation.x=Math.PI/2
    add(b,new T.TorusGeometry(.17,.015,8,32,Math.PI),cane,0,.21,-.035)
    add(b,new T.SphereGeometry(.145,16,10),paint([0x548477,0xad5740,0x5f709b][i]),0,.196,0).scale.y=.58
    const card = add(b,new T.BoxGeometry(.26,.122,.006),label(name),0,.25,.222)
    card.name='label'
    return b
  })
  const echo=add(stall,new T.BoxGeometry(.32,.15,.008),label('Ana'),.37,1.33,.39)
  echo.name='readback'
  const bell=new T.Group()
  bell.name='bell'
  stall.add(bell)
  add(bell,new T.CylinderGeometry(.066,.13,.18,32),brass,0,-.09,0)
  add(bell,new T.SphereGeometry(.042),rim,0,-.19,0)
  add(bell,new T.TorusGeometry(.035,.012),brass,0,.02,0)
  const post=add(stall,new T.CylinderGeometry(.016,.016,.68),rim,1.14,1.14,.55)
  const beam=add(stall,new T.BoxGeometry(.26,.03,.03),rim,1.03,1.48,.55)
  bell.position.set(.93,1.435,.55)
  let pressure, testing, intro, later, paired, trial, since, selected
  function show(step,h,index) {
    since=performance.now()
    testing=index===19 && step===2
    pressure=index===18 || testing
    intro=step===0
    later=index===23
    selected=h[23]
    trial=h[17]!==undefined && index<=19
    paired=h[17]===1
    stall.visible=intro || later || trial
    kit.root.visible=intro || (later && paired && step!==2)
    jo.root.position.set(stall.visible ? -.44 : 0,y,z)
    jo.root.rotation.y=stall.visible ? .22 : 0
    kit.root.position.set(.56,y,z)
    kit.root.rotation.y=-.46
    echo.visible=paired && (trial || kit.root.visible)
    echo.position.set(0,0,0)
    echo.rotation.z=0
    post.visible=beam.visible=bell.visible=intro || later || pressure
    baskets.forEach((b,i)=>{
      b.visible=!trial || i===0 || (index===18 && i===2)
      b.position.set([-.52,.04,.65][i],.8,.36)
      b.rotation.y=0
      b.getObjectByName('label').rotation.set(-.24,0,0)
    })
    if (echo.visible) {
      if (trial) baskets[0].position.x=testing ? .12 : -.36
      echo.position.set(later ? .38 : testing ? .63 : .32,later ? 1.22 : .88,.42)
      echo.rotation.z=later ? -.19 : 0
      if (trial) jo.gesture('offer')
      if (later) kit.speak('Ana. Sol…',()=>kit.root.visible ? Math.min(1,(performance.now()-since)/1200) : null)
    } else if (trial) {
      jo.gesture('reach',new T.Vector3(-.52,y+1.1,z+.57))
    }
    if (testing && !paired) baskets[0].getObjectByName('label').rotation.x=-.8
    if (later || intro) {
      baskets[2].getObjectByName('label').rotation.z=intro ? 0 : paired ? 0 : -.9
      baskets[2].rotation.y=paired ? 0 : -.65
      if (later && kit.root.visible) kit.gesture('reach',new T.Vector3(.38,y+1.32,z+.42))
    }
    if (later && !paired && selected!==1) jo.gesture('reach',new T.Vector3(-.52,y+1.1,z+.57))
  }
  function tick(dt,eye,view,time) {
    const t=gentle() ? 4 : (performance.now()-since)/1000
    const rushed=intro ? Math.max(0,1-Math.abs(t-.65)/.65) : 0
    const last=baskets[2]
    if (intro || later) {
      last.position.x=(intro ? -.11 : .65)+rushed*.94
      last.position.z=.76-rushed*.12
      if (intro) baskets[1].position.x=.36
      if (later && selected===1) last.position.x=.39
    }
    bell.rotation.z=pressure || paired && later || intro ? .52+Math.sin(t*18)*Math.max(0,.48-t*.26) : 0
    if (paired && later && echo.visible) {
      const interrupted=gentle() ? 1 : T.MathUtils.smoothstep(t,.62,1.25)
      echo.rotation.z=-.19-interrupted*.65
      echo.position.y=1.22-interrupted*.036
      bell.rotation.z+=interrupted*.32
    }
    view(0,y+1.72,z+(stall.visible ? 2.42 : 2.05),0,-.315,false)
    jo.update(time,trial && !testing ? (paired ? echo : baskets[0]).getWorldPosition(look) : eye,dt)
    if (kit.root.visible) kit.update(time,later ? echo.getWorldPosition(look) : jo.head.getWorldPosition(look),dt)
  }
  const look=new T.Vector3()
  return {show,tick,dispose(){
    stall.traverse(o=>{
      o.geometry?.dispose()
      if(o.isMesh && !table.getObjectById(o.id)){
        o.material.map?.dispose()
        o.material.dispose()
      }
    })
  }}
}
