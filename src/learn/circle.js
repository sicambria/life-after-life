// [INVENTED] Private Park scenes. No rites, personal history or saved answers.
import { market } from './market.js'
import { scape } from '../shared/scape.js'
import * as T from 'three'
import { conversations } from './conversations.js'
import { loadSet } from '../shared/store.js'
import { fixture } from '../life/fixtures.js'
import { keepsake } from '../life/keepsakes.js'
import { figure, loadCast } from '../shared/figure.js'


export function circleStage(scene, view, ground, gentle, mute) {
  const names = ['Jo','Kit','Mara','Ben','Tess','Sol','Nia','Arun']
  const faces = ['Female_Adult_07','Male_Adult_05','Female_Adult_11','Male_Adult_08',
    'Female_Adult_15','Male_Adult_12','Female_Adult_01','Male_Adult_03']
  const cast = row => faces.slice(0, row[0] === 'Listening council' ? 8 : 2)
  // One opening in the timber seats faces the water. The visitor sits here.
  const bank = new T.Vector3(-38,0,63), gaze = new T.Vector3()
  const bearing = i => (i - 3.5) * Math.PI * 2 / 9
  let shift, council, seat, active, lineStart
  let group, people, token, start, turn, close, angle, focus, map, title, effect, prop, table, lift
  const point = new T.Vector3()
  let square, lights = []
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
    shift?.dispose()
    shift = null
    scape.stop()
    scene.remove(group)
    people.forEach(person => person.dispose())
    seat?.traverse(o => o.geometry?.dispose())
    table?.traverse(o => o.geometry?.dispose())
    prop?.traverse(o => o.geometry?.dispose())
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
    square = map || (conversations.includes(row) && title !== 'Hypnotherapy consultation')
    scape.set(map ? ['wind','pad'] : ['birds','wind'], 0.55)
    group = new T.Group()
    group.name = 'Learn meeting'
    council = title === 'Listening council'
    seat = council ? fixture('bench', { place: 'Park garden' }).group : null
    if (council) bank.y = ground(bank.x,bank.z)
    people = cast(row).map((face,i) => {
      const person = figure({ face, height: [1.66,1.78,1.64,1.81,1.71,1.74,1.68,1.8][i] })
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
    const object = { 'Repair circle':'keys', 'Renewal supper':'bread', 'Gratitude circle':'cup', 'Gift of time':'cloth', 'Positive gossip':'paper', 'Mentoring':'tag', 'Peer support dialogue':'cup', 'Needs and requests':'keys', 'A name for today':'tag' }[title]
    const text = title === 'Mentoring' ? '“Garden”' : object === 'tag' ? '“Jo”' : '“That lower loop puts the bell within reach. Thank you.”'
    prop = object ? keepsake(object, { label: title, text }) : null
    table = null
    if (prop) {
      const size = new T.Box3().setFromObject(prop).getSize(new T.Vector3())
      prop.scale.setScalar(0.32 / Math.max(size.x,size.y,size.z))
      lift = -new T.Box3().setFromObject(prop).min.y
      table = fixture('table', {place: object === 'bread' ? 'Supper' : 'Landing'}).group
      group.add(table)
      group.add(prop)
    }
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
    angle = focus = 0
  }
  function show(step, path = 0, speaker = '', line = '', phase = '', history = [], index = 0) {
    rings.length = 0
    active = people[names.indexOf(speaker)]
    turn = people.length === 1 || !active ? 0 : active === people[0] ? -1 : 1
    close = step === 4 && !['Renewal supper','Repair circle','A name for today'].includes(title)
    if (prop) prop.visible = title === 'A name for today'
      ? (phase === 'Make the card' && step === 2) || phase === 'A question at supper'
      : step === 4 && title !== 'Positive gossip'
    if (title === 'Repair circle') {
      const kit = ['Another room','Own the delay','Offer repair','Close separately'].includes(phase)
      people[0].root.visible = !kit
      people[1].root.visible = kit
    }
    token.visible = people.length > 1 && !prop?.visible
    lineStart = performance.now()
    const began = lineStart
    for (const person of people) {
      person.smile(step === 4 ? 0.8 : 0.18)
      if (person === active && line && !map) {
        person.speak(line, () => began === lineStart ? (performance.now()-began)/Math.max(1400,line.length*69) : null)
        if (council) person.nod()
      } else {
        person.gesture(!council && !map && !step && !active && person === people[0] ? 'wave' : 'listen')
        if (!council && (step === 2 || step === 4)) person.nod()
      }
    }
    if (map) {
      turn = path >= 0 && (step === 2 || step === 3) ? (title === 'Systemic constellations' ? path-1 : 2*path-1) : 0
      close = step === 4
    }
    if (lights.length) {
      if (!map && path >= 0) turn = path ? 1 : -1
      for (const light of lights) light.visible = step > 0 && step < 4 && (path >= 0 || step === 1 || (title === 'Compassionate parts work' && !['Put the images away','Try another decision','Ask permission'].includes(phase)))
    }
    if (shift) { token.visible = false; shift.show(step,history,index) }
    if (step === 4) scape.act(effect)
    else if (step) scape.touch()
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
      point.y += 0.92 + (gentle() ? 0 : 0.018*Math.sin(time*2))
      token.position.lerp(point,token.position.z?k:1)
      return
    }
    angle += (focus-angle)*k
    const radius = (people.length === 1 ? 2.05 : Math.max(2.35, 2.15*innerHeight/innerWidth)) + intro*3
    const x = square ? 0 : -18, z = square ? 36 : 59
    const y = ground(x,z)
    const yaw = Math.atan((close ? 0.51 : 0.89)/radius) * angle/0.36
    view(x,y+1.56+intro*1.6,z+radius,-yaw,-0.25-intro*0.15,false)
    if (active) active.head.getWorldPosition(gaze)
    people.forEach((person,i) => {
      const p = person.root.position
      p.x += (x+(people.length === 1 || title === 'Repair circle' ? 0 : i?1:-1)*(close ? 0.51 : 0.89)-p.x)*(p.z ? k : 1)
      p.z = z
      p.y = ground(p.x,p.z)
      person.update(time,active && person !== active ? gaze : eye,dt)
    })
    token.position.lerp(point.set(x+turn*0.48,y+1.23+(gentle()?0:0.035*Math.sin(time*2)),z+0.48),token.position.z?k:1)
    lights.forEach((light,i) => {
      const side = title === 'Systemic constellations' ? i-1 : i ? 1 : -1
      light.position.lerp(point.set(x+side*(close ? 0.2 : 0.48), y+1.04, z+0.45),light.position.z?k:1)
      light.scale.setScalar(turn === side ? 1.2 : 0.8)
    })
    if (prop) {
      table.position.set(x,y,z+0.7)
      prop.position.set(x,y+0.8+lift,z+0.7)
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
    enter, show, leave, tick, look: a => focus = a,
    lookAt: name => focus = names.includes(name) ? bearing(names.indexOf(name)) : 0,
  }
}
