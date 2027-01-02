// [INVENTED] Private Park scenes. No rites, personal history or saved answers.
import { workplace } from './work.js'
import { lakeside } from './lake.js'
import { market } from './market.js'
import { setting } from './settings.js'
import { scape } from '../shared/scape.js'
import * as T from 'three'
import { loadSet } from '../shared/store.js'
import { fixture } from '../life/fixtures.js'
import { figure, loadCast } from '../shared/figure.js'


export function circleStage(scene, view, ground, gentle, mute) {
  const names = ['Jo','Kit','Mara','Ben','Tess','Sol','Nia','Arun']
  const faces = ['Female_Adult_07','Male_Adult_05','Female_Adult_11','Male_Adult_08',
    'Female_Adult_15','Male_Adult_12','Female_Adult_01','Male_Adult_03']
  const visitors=['Mentoring','Accept rest','Make amends','Gratitude circle','Positive gossip',
    'Teach-back','Hypnotherapy consultation','Reflective supervision']
  function cast([title]){
    if(title==='Listening council')return faces
    if(title==='Positive gossip')return faces.slice(0,4)
    if(!visitors.includes(title))return faces.slice(0,2)
    const visitor=['Hypnotherapy consultation','Reflective supervision'].includes(title) ? faces[3] : faces[2]
    return [faces[0],faces[1],visitor]
  }
  // One opening in the timber seats faces the water. The visitor sits here.
  const bank = new T.Vector3(-38,0,63), gaze = new T.Vector3()
  const bearing = i => (i - 3.5) * Math.PI * 2 / 9
  let work, room, lake, witness, shift, council, seat, active, lineStart
  let group, people, token, start, turn, angle, focus, map, title, effect
  const point = new T.Vector3()
  let lights = []
  const rings = []
  function project(camera) {
    if (!rings.length) return
    camera.updateMatrixWorld()
    for (const [ring,object] of rings) {
      point.copy(object.position).project(camera)
      ring.hidden = point.z > 1 || Math.abs(point.x) > 0.93 || Math.abs(point.y) > 0.93
      ring.style.left = (1 + point.x) * 50 + '%'
      ring.style.top = (1 - point.y) * 50 + '%'
    }
  }
  function leave() {
    rings.length = 0
    if (!group) return
    work?.dispose()
    work=null
    room?.dispose()
    room=null
    lake?.dispose()
    lake=null
    shift?.dispose()
    shift = null
    scape.stop()
    scene.remove(group)
    people.forEach(person => person.dispose())
    seat?.traverse(o => o.geometry?.dispose())
    lights.forEach(light => light.material.dispose())
    lights = []
    token.geometry.dispose()
    token.material.dispose()
    group = null
  }
  function enter(row) {
    title = row[0]
    effect = row[4]
    map = title === 'Systemic constellations' || title === 'Micro-constellation'
    scape.set(map ? ['wind','pad'] : ['birds','wind'], 0.55)
    group = new T.Group()
    group.name = 'Learn meeting'
    council = title === 'Listening council'
    seat = council ? fixture('bench', { place: 'Park garden' }).group : null
    if (council) bank.y = ground(bank.x,bank.z)
    people = cast(row).map((face,i) => {
      const manner=title==='Mentoring' && i===2 ? {says:[[/^count$/,'count',2,'L']]} :
        title==='Renewal supper' && i===0 ? {says:[[/^bowl$/,'shape']]} : {}
      const person = figure({ face, manner, height: [1.66,1.78,1.64,1.81,1.71,1.74,1.68,1.8][i] })
      person.root.name = names[i]
      group.add(person.root)
      if (council) {
        person.pose('sit')
        person.update(0, null, i * 0.31)
        const a = bearing(i), chair = seat.clone()
        chair.position.set(1.68*Math.sin(a),0,1.68*Math.cos(a)).add(bank)
        chair.rotation.y = a + Math.PI
        chair.scale.set(0.53,0.89,1)
        group.add(chair)
        person.root.position.copy(chair.position)
        person.root.rotation.y = chair.rotation.y
      } else person.root.rotation.y = i ? -0.55 : 0.55
      return person
    })
    token = new T.Mesh(new T.IcosahedronGeometry(0.062, 1), new T.MeshBasicMaterial({color: 0xffdf87}))
    if (map || title === 'Compassionate parts work') {
      lights = [0x78efea, 0xff99ae].map(color => {
        const light = new T.Mesh(token.geometry, new T.MeshBasicMaterial({ color }))
        group.add(light)
        return light
      })
    }
    group.add(token)
    scene.add(group)
    start = performance.now()
    if (title === 'Solution-focused brief coaching') shift = market(group,people,ground,gentle)
    witness=title==='Witness in silence'
    if (council || witness) lake=lakeside(group,people,council ? bank : new T.Vector3(-18,ground(-18,59),59),council)
    if(!lake && !shift) {
      const origin=new T.Vector3(0,ground(0,29),29)
      room=setting(title,origin)
      if(room)group.add(room.group)
      work=workplace(title,group,people,origin,gentle)
    }
    angle = focus = 0
  }
  function show(step, path = 0, speaker = '', line = '', phase = '', history = [], index = 0) {
    rings.length = 0
    active = people[names.indexOf(speaker)]
    turn = people.length === 1 || !active ? 0 : active === people[0] ? -1 : 1
    token.visible=council
    lineStart = performance.now()
    const began = lineStart
    for (const person of people) {
      person.smile(step === 4 ? 0.8 : 0.18)
      if (person === active && line && !map) {
        person.speak(line, () => began === lineStart ? (performance.now()-began)/Math.max(1400,line.length*69) : null)
        if (council && phase !== 'A turn kept quiet') person.nod()
      } else {
        person.gesture(!work && !council && !map && !step && !active && person === people[0] ? 'wave' : 'listen')
        if (!witness && !council && (step === 2 || step === 4)) person.nod()
      }
    }
    if (map) {
      turn = path >= 0 && (step === 2 || step === 3) ? (title === 'Systemic constellations' ? path-1 : 2*path-1) : 0
    }
    if (lights.length) {
      if (!map && path >= 0) turn = path ? 1 : -1
      for (const light of lights) light.visible = step > 0 && step < 4 && (path >= 0 || step === 1 || (title === 'Compassionate parts work' && !['Put the images away','Try another decision','Ask permission'].includes(phase)))
    }
    work?.show(step,history,index)
    if(work && (!people[0].root.visible || !people[1].root.visible))focus=0
    lake?.show(step,history,index)
    shift?.show(step,history,index)
    if (!witness && step === 4) scape.act(effect)
    else if (!witness && step) scape.touch()
  }
  function tick(dt, eye) {
    if (!group) return
    const time = (performance.now() - start) / 1000
    if (shift) return shift.tick(dt,eye,view,time)
    const intro = gentle() || focus ? 0 : Math.max(0,1-time/3.2)**2
    const k = gentle() ? 1 : 1-Math.exp(-dt*4)
    if (council) {
      // Cut directly to the requested face. A pan around the ring can travel almost a full turn.
      const rise = Math.max(0,3.52*innerHeight/innerWidth - 2.1)
      const back = focus ? 0 : 3.45 + 0.43*rise + intro*1.25
      const height = focus ? 1.28 : 2.21 + rise + intro*0.85
      view(bank.x,bank.y+height,bank.z-back,Math.PI+focus,focus ? -0.21 : -Math.atan2(height-0.8,back),false)
      if (active) active.head.getWorldPosition(gaze)
      else gaze.copy(bank).add(point.set(0,1.2,-1.68))
      for (const person of people) person.update(time,person === active ? eye : gaze,dt)
      point.copy(bank)
      if (active) point.lerp(active.root.position,0.71)
      point.y += 1.08 + (gentle() ? 0 : 0.018*Math.sin(time*2))
      token.position.lerp(point,token.position.z?k:1)
      return
    }
    if(work) {
      work.tick(gentle() ? 0 : time)
      room?.tick(gentle() ? 0 : time)
      angle+=(focus-angle)*k
      const floor=['Make amends','River kinship','Care for water','Set a boundary'].includes(title)
      const radius=Math.max(floor ? 3.22 : 2.65,2.4*innerHeight/innerWidth)
      const y=ground(0,29)
      view(0,y+(floor ? 2.18 : 1.84),29+radius,-angle*.72,floor ? -.4 : -.32,false)
      if(active)active.head.getWorldPosition(gaze)
      for(const p of people) if(p.root.visible) p.update(time,active?.root.visible && p!==active ? gaze : eye,dt)
      lights.forEach((light,i)=>{
        const side=title==='Systemic constellations' ? i-1 : i ? 1 : -1
        light.position.set(side*.67,y+1.13,29.67)
        light.scale.setScalar(turn===side ? 1.2 : .8)
      })
      return
    }
    if (witness) {
      lake.tick(gentle())
      const narrow=innerWidth < innerHeight
      view(narrow && people[0].root.visible ? people[0].root.position.x : -18,ground(-18,59)+1.49,61.72,0,-.33,false)
      for(const person of people) if(person.root.visible) person.update(time,eye,dt)
      return
    }
  }
  return {
    mute: () => mute(!scape.muted),
    soundLabel: () => scape.muted ? 'Sound off' : 'Sound on',
    prepare: row => {
      scape.start()
      return Promise.all([loadCast(cast(row)), loadSet()])
    },
    project,
    offerLights: make => lights.forEach((light,i) => rings.push([make(i),light])),
    pairVisible: () => people[0].root.visible && people[1].root.visible,
    enter, show, leave, tick, look: a => focus = a,
    lookAt: name => focus = names.includes(name) ? bearing(names.indexOf(name)) : 0,
  }
}
