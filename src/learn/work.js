// [INVENTED] The work in each rehearsal is derived from the surviving decisions.
// Nothing asynchronous can put a discarded object or visitor back into the scene.
import * as T from 'three'
import { fixture, Kit } from '../life/fixtures.js'
import { keepsake } from '../life/keepsakes.js'
import { surface } from '../shared/store.js'
import { reeds, stream } from './settings.js'

const wood=0x884327, cream=0xffe4ae, teal=0x167f79, red=0xb94933, gold=0xf7ae34
export function workplace(title,group,people,origin,gentle) {
  const set=new T.Group()
  set.name='work'
  set.position.copy(origin)
  group.add(set)
  const colors=new Map()
  function material(color) {
    if(!colors.has(color)) colors.set(color,color===cream || color===0xfff8ea ? new T.MeshStandardMaterial({color,roughness:.95}) :
      surface('oak',{u:1,v:1,tint:color===wood ? 0xd8b08c : color,plain:color!==wood,rough:.75,normal:.5}))
    return colors.get(color)
  }
  function place(o,name,x,y,z) {
    o.name=name
    o.position.set(x,y,z)
    set.add(o)
    return o
  }
  function box(name,color,x,y,z,w,h,d) {
    return place(new T.Mesh(new T.BoxGeometry(w,h,d),material(color)),name,x,y,z)
  }
  const flows=[]
  function flowing(name,x,y,z,w,d) {
    const f=stream(w,d), g=new T.Group()
    g.add(f.mesh)
    flows.push(f)
    return place(g,name,x,y,z)
  }
  function furnishing(kind,x=0,z=.62,scale=1) {
    const o=place(fixture(kind,{place:'Landing'}).group,kind,x,0,z)
    o.scale.x=scale
    return o
  }
  function object(kind,name,x,z,size=.3,y=.8) {
    const o=keepsake(kind,{label:name,text:kind==='tag' ? '“Jo”' : ''})
    const b=new T.Box3().setFromObject(o)
    o.scale.setScalar(size/Math.max(...b.getSize(new T.Vector3()).toArray()))
    return place(o,name,x,y-b.min.y*o.scale.x,z)
  }
  const [jo,kit,caller,crew]=people
  function stand(person,x,z=0,yaw=x<0 ? .42:-.42) {
    person.root.position.copy(origin)
    person.root.position.x+=x
    person.root.position.z+=z
    person.root.rotation.y=yaw
  }
  const reach=(person,x,y,z)=>person.gesture('reach',new T.Vector3(x,y,z).add(origin))
  function mentoring(){
    furnishing('table',0,.66,1.4)
    object('phone','receiver',.64,.52,.42)
    const list=box('register',cream,-.46,.85,.56,.58,.02,.43)
    list.rotation.x=.17
    const ear=place(new T.Mesh(new T.TorusGeometry(.044,.009,6,20,4.9),material(red)),'ear cue',-.23,.886,.49)
    ear.rotation.x=-Math.PI/2
    const checks=[0,1,2].map(n=>box('entry '+n,teal,-.47,.89-n*.022,.43+n*.128,.39,.008,.043))
    const pencil=place(new T.Group(),'pencil',0,0,0)
    const shaft=new T.Mesh(new T.CylinderGeometry(.023,.023,.32,8),material(gold))
    const tip=new T.Mesh(new T.ConeGeometry(.023,.06,8),material(wood))
    tip.position.y=-.19
    tip.rotation.z=Math.PI
    pencil.add(shaft,tip)
    pencil.scale.setScalar(.55)
    return (h,i,answer)=>{
      const next=i===10
      ear.visible=h[7]===1
      stand(jo,next ? -1.03 : -.45)
      stand(kit,.72)
      caller.root.visible=next
      stand(caller,-.31)
      const waiting=i===5 && answer || i===8 && !answer || next && !answer
      const down=waiting || i===3 && h[2]===0 || i===2 && h[2]===0
      pencil.rotation.z=down ? -1.55 : -.42
      pencil.position.set(down ? -.12 : -.57,down ? .83 : 1.09,down ? .84 : .49)
      checks.forEach((o,n)=>o.visible=i>[3,5,8][n] || answer && i===[3,6,8][n])
      if (next) checks[2].visible=answer
      if (!down) reach(next ? caller : jo,-.57,1.13,.49)
      caller.follow('count',()=>next && waiting ? .5 : null)
      if (i===5 && answer || i===8) jo.gesture('offer')
      if (i===3 || i===5 || i===8 || next) kit.gesture(waiting ? 'listen' : 'talk')
    }
  }
  function listen(){
    furnishing('table')
    const seat=furnishing('bench',0,-.16)
    let sitting=false
    const cup=object('cup','tea',-.43,.49,.25)
    const second=object('cup','other cup',.4,.52,.25)
    const radio=box('radio',wood,.38,.96,.49,.49,.31,.18)
    for(let n=0;n<6;n++) {
      const grille=new T.Mesh(new T.BoxGeometry(.25,.012,.01),material(cream))
      grille.position.set(-.07,.064-n*.026,.093)
      radio.add(grille)
    }
    for(const y of [-.06,.06]) {
      const dial=new T.Mesh(new T.CylinderGeometry(.043,.043,.038,24),material(gold))
      dial.rotation.x=Math.PI/2
      dial.position.set(.14,y,.1)
      radio.add(dial)
    }
    const steam=[-.05,.03].map(x=>{
      const path=new T.CatmullRomCurve3([0,1,2,3,4].map(n=>new T.Vector3(.018*Math.sin(n*1.6),.052*n,0)))
      const line=place(new T.Mesh(new T.TubeGeometry(path,16,.009,6,false),material(0xfff8ea)),'steam',-.43+x,1.03,.49)
      line.material.transparent=true
      line.material.opacity=.36
      return line
    })
    return(h,i)=>{
      seat.visible=i===6
      if(sitting!==seat.visible) {
        sitting=seat.visible
        jo.pose(sitting?'sit':'stand')
      }
      stand(jo,h[5] && sitting ? .32 : -.38,sitting ? -.14 : 0)
      kit.root.visible=false
      steam.forEach(o=>o.visible=i<2)
      second.visible=i===0 || i===6
      radio.visible=i===2 && h[2]===1
      cup.position.x=i===6 ? -.19 : h[2]===0 ? -.12 : -.43
      if (i===6) {
        second.position.x=h[5] ? .6 : .24
        jo.gesture('listen')
        jo.root.rotation.y=h[6]===1 ? 1.2 : .64
      } else second.position.x=.4
    }
  }
  function basket(x) {
    const b=place(new T.Group(),'harvest',x,.8,.65)
    const body=new T.Mesh(new T.CylinderGeometry(.18,.135,.19,24),material(0xd09047))
    body.position.y=.097
    const handle=new T.Mesh(new T.TorusGeometry(.15,.014,8,24,Math.PI),material(wood))
    handle.position.y=.19
    b.add(body,handle)
    // Apples and pears, heaped a little above the rim, and two leaves somebody forgot to take off.
    for(let n=0;n<11;n++) {
      const a=n*2.4, r=n<7 ? .1 : .045, pear=n%3===1
      const fruit=new T.Mesh(new T.SphereGeometry(.043,18,14),material([0xb5452f,0xa9a844,0xc9782f][n%3]))
      fruit.position.set(r*Math.cos(a),.19+(n<7 ? 0 : .045),r*Math.sin(a))
      if(pear)fruit.scale.y=1.28
      b.add(fruit)
    }
    for(const a of [.7,3.5]) {
      const leaf=new T.Mesh(new T.SphereGeometry(.03,12,8).scale(1,.12,.45),material(0x5f7f38))
      leaf.position.set(.09*Math.cos(a),.243,.09*Math.sin(a))
      leaf.rotation.set(.3,a,.2)
      b.add(leaf)
    }
    return b
  }
  function meal(x,name){
    const bowl=place(new T.Mesh(new T.CylinderGeometry(.18,.098,.147,32),material(teal)),name,x,.875,.54)
    const soup=new T.Mesh(new T.CylinderGeometry(.166,.166,.01,32),material(0xe19637))
    soup.position.y=.077
    bowl.add(soup)
    return bowl
  }
  function system(){
    furnishing('table',0,.68,1.52)
    const seats=[-.92,.92].map(x=>furnishing('bench',x,-.2,.66))
    let sitting=false
    const pot=object('cup','pot',-.85,.52,.41)
    for(const x of [.14,.64])box('post',wood,x,1,.44,.042,.44,.042)
    box('gate',wood,.39,1.19,.44,.55,.044,.045)
    const a=basket(.54), b=basket(.98)
    const places=[-.54,-.15].map(x=>meal(x,'place setting'))
    const bowls=[-.73,-.31,.28].map(x=>object('plates','washing up',x,.85,.34))
    return(h,i,answer)=>{
      const supper=i===10, away=i===8 || i===9
      if(sitting!==supper) {
        sitting=supper
        for(const p of [jo,kit])p.pose(sitting?'sit':'stand')
      }
      for(const chair of seats)chair.visible=supper
      const second=h[7]!==undefined
      const cooking=h[3]===0
      const move=second || cooking
      stand(jo,away ? -1.43 : move && !supper ? -.37 : -.92)
      stand(kit,away ? 1.43 : move && !supper ? .56 : 1)
      if(supper){stand(jo,-.92,-.19);stand(kit,.92,-.19)}
      if(i===2 && answer){
        if(gentle())stand(h[2] ? kit : jo,h[2] ? -.48 : -.06)
        else if(h[2]===0)walk(jo,-.92,-.06,2)
        else walk(kit,1,-.48,1)
      }
      if(answer && (i===3 || i===7)) {
        walk(kit,1.21)
        if(move)walk(jo,-1.11)
      }
      a.visible=!away && (!supper || h[10]===1)
      b.visible=!away && !supper
      a.position.x=supper ? .89 : second ? h[7] ? .15 : -.43 : cooking ? -.28 : h[3]===1 ? .4 : .9
      b.position.x=h[3]===undefined ? .47 : .95
      for (const o of [a,b])o.scale.setScalar(second ? .68 : 1)
      pot.visible=!away && !supper
      for(const o of places)o.visible=i===7 && h[7]===1
      bowls.forEach((o,n)=>{
        o.visible=supper
        o.position.x=[-.73,-.31,.28][n]
        if (supper && h[10]===0 && h[0]===1 && !n)o.position.x=-1.01
      })
    }
  }
  function peer(){
    furnishing('bench',0,-.18,1.48)
    let seated=false
    const bag=object('cloth','seat',.48,-.12,.35,.49)
    return(h,i)=>{
      kit.root.visible=i===9
      const leaving=i===10 && h[10]===1
      if(seated===leaving){
        seated=!leaving
        jo.pose(seated?'sit':'stand')
      }
      const quiet=h[7]===1 || i===10
      bag.visible=!i
      stand(jo,leaving ? .61 : quiet ? -.71 : h[4]===0 ? -.24 : -.52,leaving ? .43 : -.17,leaving ? 1.41 : quiet ? -.38 : .65)
      if(leaving && !closing)walk(jo,-.42)
      if (quiet)jo.gesture('listen')
    }
  }
  function parts(){
    furnishing('table')
    const cover=furnishing('coats',-1.25,-.39)
    cover.name='coat'
    const rack=[-1.59,-.91].map(x=>box('rack',wood,x,.85,-.4,.055,1.7,.05))
    const entries=[0,1,2].map(n=>box('guest',teal,0,.849,.49+n*.094,.2,.009,.022))
    const list=box('names',cream,-.4,.823,.6,.36,.032,.43)
    const supper=object('cup','supper',.19,.47,.23)
    // The same lofted toe and raised cuff as the wellingtons in life/walls.
    const pair=new Kit('landing shoes')
    for(const side of [-1,1]){
      const rim=(y,w,d,z=0)=>Array.from({length:20},(_,n)=>{
        const a=n*Math.PI/10
        return [side*.081+w*Math.cos(a),y,z+d*Math.sin(a)]
      })
      pair.loft('matte',[rim(0,.067,.157,.06),rim(.026,.069,.16,.06)],0x30251d,{caps:[0,1]})
      pair.loft('gloss',[rim(.024,.067,.157,.06),rim(.079,.064,.15,.06),
        rim(.13,.059,.08),rim(.25,.062,.074),rim(.258,.059,.071),rim(.17,.051,.061)],wood)
      pair.loft('matte',[rim(.222,.062,.075),rim(.241,.063,.076)],cream)
    }
    const shoes=place(pair.done().group,'shoes',.52,.81,.57)
    shoes.rotation.y=-.36
    return(h,i)=>{
      const packed=i>=8
      const rest=i===3 ? h[1]===0 : h[1]===1
      cover.visible=i<9
      for(const post of rack)post.visible=cover.visible
      list.visible=!packed || i===9
      list.position.x=i===9 ? h[9]===undefined ? -.46 : .14 : i>=7 ? .5 : -.46
      for(const line of entries){
        line.visible=list.visible
        line.position.x=list.position.x
      }
      shoes.visible=supper.visible=i<6
      stand(jo,packed ? -.8 : h[1]===undefined ? 0 : rest ? .34 : -.34)
      stand(kit,1.14)
      kit.root.visible=(i>=5 && i<9) || (i===4 && h[4]===1)
      if(i===9 && h[9]!==undefined)jo.gesture('offer')
      if (i>0 && i<4 && h[1]!==undefined) {
        if(rest)jo.gesture('offer')
        else reach(jo,-.46,.86,.53)
      }
    }
  }
  function micro(){
    furnishing('table',-.94,.62,.69)
    furnishing('table',.94,.62,.69)
    const cart=furnishing('cart',1.37,-.54,.82)
    const note=object('paper','request',-.82,.51,.38)
    const gate=box('gate',wood,0,.4,.6,.86,.8,.44)
    const marker=place(new T.Mesh(new T.SphereGeometry(.082,18,12),material(gold)),'handoff',0,.94,.54)
    return(h,i)=>{
      const halt=i===10
      const x=h[1] ? .82 : -.82
      gate.visible=i>=5 && !(halt && h[10]===1)
      gate.position.x=h[9]===1 ? -.18 : 0
      marker.visible=note.visible=h[1]!==undefined && i<8
      note.position.x=(i>=6 && i<8 || i===5 && h[5]!==undefined) ? 0 : x
      marker.position.x=note.position.x
      cart.position.set(halt ? 0 : 1.44,0,halt ? .54 : -.61)
      cart.rotation.y=halt ? 1.54 : -.35
      stand(jo,i>=2 && i<=5 && h[1] ? -.24 : -1)
      stand(kit,i>=2 && i<=5 && !h[1] ? .24 : 1)
      if(i===5 && h[5]!==undefined){
        stand(jo,-.39)
        stand(kit,.39)
        reach(h[5] ? kit : jo,0,.93,.43)
      }
      if(i===2 && h[2]===undefined)(h[1] ? jo : kit).gesture('wave')
      if(i===1 && h[1]!==undefined){
        const traveller=h[1] ? jo : kit
        stand(traveller,h[1] ? .31 : -.31)
        traveller.gesture('offer')
        walk(traveller,h[1] ? -1 : 1)
      }
      if(halt){
        jo.gesture('wave')
        kit.gesture('listen')
      }
    }
  }
  function consultation(){
    const desk=furnishing('table')
    const questions=object('book','questions',-.45,.46,.38)
    const options=object('paper','alternatives',.4,.54,.42)
    const exit=furnishing('doorway',-1.55,-1.1,.8)
    // A folding screen of paper and wood, for whoever would rather not be seen from the door.
    const screen=place(new T.Group(),'screen',-2.1,0,.1)
    for(let n=0;n<3;n++) {
      const leaf=new T.Group(), turn=n%2 ? .5 : -.5
      const bar=(w,h,y,z)=>{
        const o=new T.Mesh(new T.BoxGeometry(.03,h,w),material(wood))
        o.position.set(0,y,z)
        leaf.add(o)
      }
      const sheet=new T.Mesh(new T.BoxGeometry(.008,1.42,.5),material(cream))
      sheet.position.y=.82
      leaf.add(sheet)
      for(const z of [-.26,.26])bar(.035,1.6,.8,z)
      for(const y of [.1,.58,1.06,1.55])bar(.52,.03,y,0)
      leaf.rotation.y=turn
      leaf.position.z=(n-1)*.47
      screen.add(leaf)
    }
    exit.rotation.y=.82
    return(h,i)=>{
      const withdrawn=i>=8
      stand(jo,-.57)
      stand(kit,.67)
      jo.root.visible=!withdrawn || i===8 && h[8]===undefined
      if(withdrawn)jo.gesture(h[6]===1 ? 'wave' : 'listen')
      kit.root.visible=!withdrawn || i===8 && h[8]===undefined
      caller.root.visible=i===9 && h[9]===undefined
      stand(caller,0)
      desk.visible=!withdrawn
      questions.visible=options.visible=!withdrawn
      questions.position.x=h[5]===1 ? -.67 : -.3
      options.position.x=h[5]===1 ? .02 : .47
      screen.visible=!withdrawn
      exit.visible=!withdrawn
      if(i===5 && h[5]!==undefined)reach(h[5] ? jo : kit,h[5] ? -.04 : .47,.95,.45)
      if(i===9 && h[9]===1)kit.root.visible=true
    }
  }
  function interviewing(){
    furnishing('table')
    const menu=object('book','menu',-.53,.77,.32)
    box('open rota',cream,0,.823,.63,.68,.04,.43)
    for (let n=0;n<4;n++)box('day',teal,0,.85,.48+n*.095,.53,.006,.009)
    const pen=box('pen',red,.68,.83,.68,.033,.037,.32)
    const sorting=basket(.56)
    sorting.scale.setScalar(.8)
    const tag=box('unchecked label',cream,.56,.94,.802,.18,.11,.013)
    const week=box('next week',cream,0,1.04,.37,.76,.46,.034)
    for(let n=0;n<7;n++){
      const row=new T.Mesh(new T.BoxGeometry(.078,.25,.01),material(teal))
      row.position.set((n-3)*.1,-.038,.023)
      week.add(row)
      const ring=new T.Mesh(new T.TorusGeometry(.031,.008,6,14),material(wood))
      ring.position.set((n-3)*.1,.211,.022)
      week.add(ring)
    }
    return(h,i)=>{
      kit.root.visible=false
      const delay=i>=9
      week.visible=i===10
      sorting.visible=tag.visible=i>=5 && !delay
      const sharing=h[7]===1
      sorting.position.x=tag.position.x=sharing ? .62 : -.55
      sorting.position.z=.75
      tag.position.z=.884
      menu.visible=!sorting.visible
      stand(jo,delay ? -.81 : h[7] ? .23 : -.33)
      if(!i || i===7 && h[7]===0)reach(jo,-.31,.97,.51)
      if(i===7 && sharing)jo.gesture('offer')
      menu.position.x=delay && h[9]===1 ? -.47 : -.59
      pen.position.x=delay ? .57 : h[7]===0 || sharing ? .38 : .68
      pen.rotation.y=delay ? 1.5 : 0
      if(delay)jo.gesture('listen')
    }
  }
  function needs(){
    furnishing('bench',.28,.52,1.21)
    furnishing('shelf',-1.22,-.32,.92)
    const crate=furnishing('boxes',.18,.54,.65)
    const load=basket(.37)
    load.name='delivery'
    load.position.z=.56
    const other=basket(-.08)
    other.position.y=.49
    const standLow=box('lower stand',wood,-1.04,.27,.47,.54,.54,.49)
    return(h,i)=>{
      const blocked=i===9
      crate.visible=blocked && h[9]!==1
      crate.position.y=.48
      standLow.visible=blocked && h[9]===0
      other.visible=i<5
      load.visible=!blocked || h[9]!==undefined
      load.position.x=standLow.visible ? -1.04 : i>=7 ? .94 : .37
      load.position.y=standLow.visible ? .54 : .49
      kit.root.visible=i>=5
      const high=i===5 && h[5]===0
      stand(jo,high ? .76 : -.46)
      if(h[5]===1 && i===5 || i===7)reach(kit,.71,.7,.43)
      stand(kit,high ? -.67 : .71,high ? .05 : 0,high ? -1.03 : -.42)
      if(h[5]===0 && i===5)kit.gesture('wave')
    }
  }
  function mediation(){
    furnishing('table')
    const rope=place(new T.Group(),'rope',.46,.83,.62)
    for(let i=0;i<3;i++){
      const coil=new T.Mesh(new T.TorusGeometry(.155+.013*i,.021,8,32),material(i===1 ? 0xb57033 : 0xe2a154))
      coil.rotation.x=Math.PI/2
      coil.position.y=.04*i
      rope.add(coil)
    }
    const tail=new T.CatmullRomCurve3([[.17,.08,0],[.14,.04,.17],[-.07,0,.27],[-.06,-.06,.48],[-.13,-.22,.49]].map(v=>new T.Vector3(...v)))
    rope.add(new T.Mesh(new T.TubeGeometry(tail,24,.021,7,false),material(0xe2a154)))
    object('cloth','flour sack',-.54,.66,.38)
    const cover=box('roof',teal,.45,1.27,.56,.59,.05,.6)
    const post=box('post',wood,.72,1,.39,.05,.53,.05)
    const hook=place(new T.Mesh(new T.TorusGeometry(.074,.018,8,18,4.3),material(gold)),'hook',.39,1.13,.63)
    hook.rotation.z=2.35
    const wall=box('far wall',wood,.49,1.07,.32,.5,.54,.064)
    return(h,i)=>{
      const joint=h[0]!==undefined && (i!==7 || h[7]!==undefined) && i!==9
      jo.root.visible=joint || i===0
      kit.root.visible=joint || i===9
      stand(jo,-1)
      stand(kit,1)
      const sheltered=i===9 && h[9]!==undefined || i===10
      rope.position.x=sheltered ? -.08 : i===5 && h[5]===1 ? -.11 : .45
      cover.visible=post.visible=i>=6
      hook.visible=i>=6 && !sheltered
      wall.visible=i===10
      if(i===9 && !sheltered)kit.gesture('wave')
      if(i===10 && h[10]!==undefined){
        // Leave the wall unobstructed. Both crews can agree to inspect or keep their distance.
        stand(kit,h[10] ? 1.35 : .97,-.18,-.74)
        kit.gesture('listen')
        stand(jo,h[10] ? -1.32 : -.78)
      }
      cover.rotation.z=i===9 ? -.28 : 0
      cover.position.x=sheltered ? -.08 : .45
      post.position.x=cover.position.x+.27
    }
  }
  function teach(){
    furnishing('table',0,.62,1.22)
    box('sketch',cream,0,.818,.6,1.37,.028,.74)
    box('right path',teal,.12,.844,.63,1,.018,.07)
    box('return to steps',red,.04,.844,.43,.06,.018,.4)
    object('vase','garden',-.59,.52,.24)
    const help=box('help desk',wood,-.34,.9,.8,.17,.12,.13)
    const pointer=box('route',gold,.08,.94,.6,.064,.21,.064)
    const check=box('fog stop',gold,-.34,.985,.8,.14,.035,.1)
    return(h,i)=>{
      const late=i===9
      stand(jo,i>=4 ? -.28 : -.75)
      kit.root.visible=i===2 || i>=6 && i<=8
      help.visible=i>=6
      check.visible=late && h[9]===1
      caller.root.visible=late
      stand(caller,.36)
      stand(kit,.77)
      pointer.position.set(i<4 ? -.36 : i===4 && h[4]===undefined ? .04 : .54,.94,i===4 && h[4]===undefined ? .31 : .63)
      if(i===3 && h[3]!==undefined)pointer.position.set(.04,.94,h[3] ? .58 : .27)
      if(late){
        pointer.position.x=h[9]===undefined ? -.36 : .54
        if(h[9]===0)reach(caller,.46,.99,.52)
        if(h[9]===1)caller.gesture('offer')
      } else if(i===3 && h[3]===0 || i===4 && h[4]===undefined)reach(jo,.04,.99,.34)
      else if(i>=4)jo.gesture('offer')
    }
  }
  function dial(name,x){
    const clock=place(new T.Mesh(new T.CylinderGeometry(.145,.145,.039,32),material(cream)),name,x,.96,.55)
    clock.rotation.x=1.27
    for(let n=0;n<12;n++){
      const tick=new T.Mesh(new T.BoxGeometry(.008,.01,.025),material(wood))
      const angle=n*Math.PI/6
      tick.position.set(.123*Math.sin(angle),.024,.123*Math.cos(angle))
      tick.rotation.y=angle
      clock.add(tick)
    }
    return clock
  }
  function supervision(){
    furnishing('table')
    const bell=place(new T.Mesh(new T.CylinderGeometry(.055,.14,.21,32),material(gold)),'bell',-.61,.91,.48)
    const handle=new T.Mesh(new T.TorusGeometry(.045,.014,8,24),material(gold))
    handle.position.y=.14
    bell.add(handle)
    const clock=dial('six',-.07)
    for(const [length,direction] of [[.118,-1],[.084,1]]) {
      const hand=new T.Mesh(new T.BoxGeometry(.018,.014,length),material(wood))
      hand.position.set(0,.024,direction*length/2)
      clock.add(hand)
    }
    const note=object('book','private notes',-.19,.49,.35)
    return(h,i)=>{
      jo.root.visible=i<10
      caller.root.visible=i===10
      stand(caller,-.7)
      if(!i || i===7 && h[7]===undefined)reach(jo,-.61,1.02,.48)
      note.visible=i<7
      clock.visible=i>=5
      bell.position.x=h[7]===undefined ? -.61 : h[7] ? .67 : .38
      if(i===7 && h[7]!==undefined || i===10 && h[10]===1)reach(kit,.55,1.05,.45)
      if(i===7 && h[7]===1)stand(jo,-1.42,0,-1.16)
      if(i===10 && h[10]===0)caller.gesture('listen')
    }
  }
  function repair(){
    furnishing('table')
    const key=object('keys','spare',.49,.62,.32)
    const plane=object('trowel','tools',-.54,.53,.46)
    const shelf=box('dry shelf',wood,-.55,.98,.55,.58,.08,.47)
    const slot=box('slot',teal,.25,.92,.42,.41,.24,.12)
    const slit=box('opening',wood,.25,.95,.485,.34,.045,.01)
    return(h,i)=>{
      const withKit=(i>=4 && i<=6) || i===9
      kit.root.visible=withKit
      jo.root.visible=!withKit
      const dry=i>=8
      key.visible=i>=4 && i<=7 || i===9 && h[9]===1
      key.position.x=h[7]!==undefined && !dry ? -.49 : h[6]===0 ? -.08 : .47
      slit.visible=slot.visible=h[6]===1 && i<8
      shelf.visible=dry
      plane.visible=!withKit || dry
      plane.position.y=dry ? 1.024 : .81
      if(i===6 && h[6]===1)reach(kit,.44,.98,.48)
      if(dry && !withKit)stand(jo,h[8]===1 ? -1.18 : -.56)
    }
  }
  function river(){
    const rail=box('loose rail',wood,-.33,.85,.57,1.47,.07,.09)
    const posts=[-1, .34].map(x=>box('support',wood,x,.41,.57,.065,.82,.07))
    const water=flowing('flood',.86,.07,.95,1.41,1.46)
    place(reeds(1.3,1.6,-.3,.2,12),'reed',0,0,0)
    const board=box('crossing board',teal,-.8,1.06,.54,.48,.32,.06)
    const seat=furnishing('bench',-.75,.95,.52)
    const marks=[-.48,.73].map(x=>box('edge marker',gold,x,.81,.29,.06,.84,.06))
    return(h,i)=>{
      const flood=i===9
      water.position.x=flood ? .18 : 1.32
      water.position.y=flood ? .42 : .05
      water.position.z=flood ? .43 : .84
      rail.rotation.y=flood ? 0 : h[3]===0 || i>=5 ? 1.31 : -.22
      rail.rotation.z=i<4 ? -.14 : 0
      rail.position.x=flood ? -.14 : -.33
      for(const [n,post] of posts.entries()){
        const offset=n ? .67 : -.67
        post.position.x=rail.position.x+offset*Math.cos(rail.rotation.y)
        post.position.z=.57-offset*Math.sin(rail.rotation.y)
      }
      board.visible=h[5]===0 || flood
      board.position.x=flood ? -.2 : -.8
      seat.position.x=flood ? -1.39 : i>=8 ? -.27 : -.93
      for(const stake of marks)stake.visible=flood && h[9]===1
      if(flood)jo.gesture('wave')
      if(h[5]===1 && i===5)kit.gesture('wave')
    }
  }
  function gratitude(){
    furnishing('table',0,.7,1.48)
    const chair=furnishing('bench',.41,-.12,.77)
    const bowl=meal(.42,'warm soup')
    const loaf=object('bread','loaf',-.44,.59,.43)
    let seated
    caller.pose('sit')
    return(h,i)=>{
      const later=i===9
      const ready=h[0]!==undefined
      if(seated!==ready){
        seated=ready
        kit.pose(ready?'sit':'stand')
      }
      const x=later ? .39 : h[0]===1 ? .79 : .12
      stand(kit,ready ? x : 1.36,ready ? -.13 : -.47)
      chair.position.x=x
      stand(caller,.39,-.13)
      caller.root.visible=later
      if(later && h[9]!==0)stand(caller,1.34,-.61)
      if(later)caller.pose(h[9]===0 ? 'sit':'stand')
      kit.root.visible=!later
      chair.position.z=later && h[9]===1 ? -.46 : -.12
      bowl.position.x=later ? .39 : h[1]===0 ? x : .49
      loaf.position.x=!later && h[1]===1 ? -.07 : -.5
    }
  }
  function gossip(){
    const bench=furnishing('bench',.67,-.19,.78)
    box('bell post',wood,-.02,.77,.48,.055,1.54,.06)
    const bell=place(new T.Mesh(new T.CylinderGeometry(.071,.16,.17,28),material(gold)),'bell',.27,1.53,.48)
    const loop=place(new T.Mesh(new T.TorusGeometry(.119,.014,8,24),material(cream)),'loop',.27,1,.54)
    const high=loop.clone()
    place(high,'upper loop',.27,1.29,.54)
    const rope=box('cord',cream,.27,1.28,.54,.018,.34,.018)
    const ruler=box('measure',gold,-.02,1.14,.55,.049,.76,.025)
    box('support bar',wood,.125,1.5,.49,.33,.044,.06)
    kit.pose('sit')
    crew.pose('sit')
    return(h,i)=>{
      const otherCrew=i===9 && h[9]===1
      kit.root.visible=!otherCrew
      stand(kit,.69,-.18)
      crew.root.visible=otherCrew
      caller.root.visible=i===6 && h[6]===undefined
      if(otherCrew)stand(crew,.56,-.18)
      else stand(caller,-1.32)
      jo.root.visible=!caller.root.visible
      const lower=i>=3 || h[1]===1
      bench.position.x=i===9 && h[9]===1 ? .55 : .67
      ruler.visible=i===9 || h[1]===1 && !caller.root.visible
      ruler.rotation.z=h[9]===0 ? .44 : 0
      ruler.position.x=-.02+.36*Math.sin(ruler.rotation.z)
      rope.visible=lower
      loop.visible=lower
      bell.rotation.z=i===3 && h[3]!==undefined ? .45 : 0
      if(lower && !caller.root.visible)reach(kit,.27,1,.54)
      if(otherCrew)reach(crew,.27,1,.54)
      else if(caller.root.visible)kit.gesture('listen')
    }
  }
  function gift(){
    furnishing('table')
    const parcel=box('load',cream,.37,.85,.54,.45,.1,.38)
    const stack=object('cloth','folds',.37,.54,.47,.9)
    const cover=box('cover',teal,.37,.97,.54,.55,.082,.43)
    const timer=dial('timer',-.4)
    const needle=new T.Mesh(new T.BoxGeometry(.02,.02,.118),material(red))
    needle.name='minute hand'
    timer.add(needle)
    const mug=object('cup','tea',-.61,.58,.25)
    return(h,i)=>{
      const over=i>=7
      const morning=i===10
      stand(jo,over ? .34 : -.83)
      kit.root.visible=morning || i===4
      if(i===4 && h[4]!==undefined)stand(kit,1.31,0,1.05)
      jo.root.visible=!morning && i!==4
      cover.visible=over && h[10]!==0
      mug.visible=h[8]===0 && !morning
      stack.position.x=parcel.position.x=cover.position.x=h[10]===0 ? .53 : over ? .33 : h[3]===1 ? .51 : -.04
      timer.visible=morning ? h[10]===0 : h[2]!==undefined && h[3]!==1
      const minutes=morning ? 10 : over ? 0 : h[2] ? 5 : h[1] ? 10 : 30
      const angle=minutes*Math.PI/30
      needle.rotation.y=-angle
      needle.position.set(.059*Math.sin(angle),.028,-.059*Math.cos(angle))
      if(i===7 && h[3]===1)jo.gesture('wave')
      else if(over && !morning)reach(jo,.37,1.13,.47)
    }
  }
  function name(){
    const table=furnishing('table')
    const card=box('blank',cream,0,.83,.64,.44,.02,.28)
    const tag=object('tag','name card',0,.59,.46)
    const pen=box('pen',red,-.41,.835,.49,.03,.03,.31)
    pen.rotation.y=-.47
    const chair=furnishing('bench',-.5,-.16,.48)
    for(const x of [-1.54,-1.04,-.54])box('window frame',wood,x,1,-1.12,.05,2,.06)
    for(const y of [.84,1.4,2])box('window rail',wood,-1.04,y,-1.12,1.09,.06,.08)
    return(h,i)=>{
      const next=i>=9
      chair.visible=next
      chair.position.x=h[10]===1 ? .56 : h[10]===0 ? -1.02 : -.5
      chair.position.z=h[10]===undefined ? -.51 : .1
      table.visible=!next
      card.visible=i<7 || i===7 && h[7]===undefined
      card.position.x=h[3]===1 ? .58 : -.48
      tag.visible=h[7]!==undefined && !next
      tag.position.x=h[7]===0 ? -.43 : 0
      jo.root.visible=i>0 || h[0]!==undefined
      kit.root.visible=!next && (h[1]!==1 || i>=5)
      if(next)stand(jo,h[10]===1 ? -.18 : h[10]===0 ? -.31 : .53)
      pen.visible=i===7 && h[7]===1
      if(i===7 && h[7]!==undefined){
        reach(jo,-.43,.96,.51)
        if(pen.visible)jo.nod()
      }
    }
  }
  function supper(){
    for(const side of [-1,1])furnishing('table',side*.99,.63,.81)
    const doorway=place(new T.Group(),'doorway',0,0,-1.18)
    for(const x of [-.55,.55]) {
      const post=new T.Mesh(new T.BoxGeometry(.09,2.1,.11),material(wood))
      post.position.set(x,1.05,0)
      doorway.add(post)
    }
    const lintel=new T.Mesh(new T.BoxGeometry(1.23,.12,.14),material(wood))
    lintel.position.y=2.1
    doorway.add(lintel)
    const bowls=[-1,1].map(x=>meal(x,'bowl'))
    const seats=[-1,1].map(x=>furnishing('bench',x,-.19,.52))
    const loaf=object('bread','bread',.7,.57,.38)
    const slice=object('bread','heel',-.58,.59,.31)
    const lid=place(new T.Mesh(new T.CylinderGeometry(.138,.184,.043,32),material(teal)),'cover',-1,.97,.54)
    const grip=new T.Mesh(new T.SphereGeometry(.038,16,8),material(wood))
    grip.position.y=.032
    lid.add(grip)
    return(h,i)=>{
      const gone=i>=9 || i===8 && h[8]!==undefined
      const position=h[1]===undefined ? -1 : h[1] ? -.64 : -1.26
      seats[0].position.x=position
      stand(jo,position,-.18)
      stand(kit,1,-.18)
      jo.pose(i>=2 && i<8 ? 'sit' : 'stand')
      kit.pose(i>=3 && i<9 ? 'sit' : 'stand')
      jo.root.visible=!gone
      kit.root.visible=i>=2
      bowls[0].visible=!gone || h[9]===1
      bowls[1].visible=i>=2
      const carrying=i===8 && !gone && h[7]===0
      lid.visible=carrying
      jo.follow('bowl',()=>carrying ? .5 : null)
      bowls[0].scale.setScalar(carrying ? .7 : 1)
      if(carrying){
        stand(jo,position,-.09,0)
        bowls[0].position.set(position,1.19,.37)
        lid.scale.setScalar(.7)
        lid.position.copy(bowls[0].position)
        lid.position.y+=.067
      }else bowls[0].position.set(-1,.875,.54)
      loaf.visible=i>=2
      slice.visible=h[5]!==undefined && i<8
      loaf.position.x=h[5]===1 && i<8 ? 1.38 : .64
    }
  }
  function rest(){
    const counter=furnishing('table',0,.65,1.39)
    const bench=furnishing('bench',0,-.17,1.34)
    let resting=false
    const trays=[0,1].map(n=>box('tray '+n,wood,0,.83,.58,.49,.054,.4))
    const mugs=[0,1].map(n=>object('cup','order '+n,0,.58,.24,.86))
    const list=object('paper','count',-.62,.58,.31)
    return(h,i)=>{
      const later=i===7
      const pause=i===4
      const together=pause && h[4]!==0
      if(resting!==together){
        resting=together
        jo.pose(resting?'sit':'stand')
      }
      counter.visible=!pause
      bench.visible=pause
      jo.root.visible=!later
      if(pause)stand(jo,together ? -.51 : -1.38,-.17,together ? .38 : -1.06)
      kit.root.visible=i!==4
      caller.root.visible=later
      stand(caller,-.67)
      list.visible=later || i===2 && h[2]===1
      list.position.x=later && h[7]!==undefined ? -.64 : .71
      for(const [n,t] of trays.entries()){
        t.visible=mugs[n].visible=!pause
        const handed=later ? h[7]!==undefined : h[3]!==undefined
        mugs[n].position.x=t.position.x=(handed ? .2 : h[2]===1 && !later ? -.49 : -.84)+n*.55
        t.position.z=mugs[n].position.z=later && h[6] ? .88 : .58
      }
      if(i===3 && h[3]!==undefined || later && h[7]!==undefined)reach(kit,.64,1.07,.49)
    }
  }
  function boundary(){
    const boxes=furnishing('boxes',.42,.62)
    const obstruction=furnishing('table',-.74,.61,.69)
    const table=furnishing('table')
    const calendar=object('book','dates',-.31,.58,.43)
    const tea=object('cup','company',.3,.54,.31)
    return(h,i)=>{
      const next=i===6
      obstruction.visible=boxes.visible=!next
      table.visible=next
      jo.root.visible=i!==4
      kit.root.visible=i===4
      stand(jo,next ? .57 : h[1]===undefined ? -.68 : h[1] ? -.48 : -1.36)
      if(i===1 && h[1]===1)reach(jo,-.72,.87,.4)
      if(i===1 && h[1]===0)jo.gesture('listen')
      calendar.visible=next && (!h[3] || h[6]===0)
      tea.visible=next && !!h[3]
      if(next && h[6]===1)jo.gesture('listen')
    }
  }
  function amends(){
    const ramp=box('ramp',wood,0,.21,.17,.98,.08,1.08)
    ramp.rotation.x=.31
    const loose=box('board',0xcd8442,0,.31,.17,1,.08,.21)
    loose.rotation.z=.14
    const barrier=box('warning',gold,0,.79,-.18,1.34,.13,.06)
    const posts=[-.57,.57].map(x=>box('barrier',wood,x,.39,.46,.05,.78,.05))
    const chair=furnishing('bench',-.66,-.18,.75)
    caller.pose('sit')
    return(h,i)=>{
      const next=i===6
      ramp.visible=loose.visible=!next
      jo.root.visible=i<3 || i===4 || i===5 && h[5]!==1
      if(i===5 && h[5]===0)stand(jo,-1.31,0,-1.25)
      kit.root.visible=i===3 || next
      // Jo still has a hand up after the meeting has emptied.
      const unheard=i===0 && h[0]===undefined
      jo.hands(unheard ? 'up' : '')
      chair.visible=unheard || next
      chair.position.x=next ? -.66 : .94
      caller.root.visible=next
      stand(caller,-.65,-.16)
      barrier.visible=h[3]!==undefined && !next
      for(const p of posts)p.visible=barrier.visible
      barrier.rotation.y=h[3]===1 ? -.58 : 0
      posts.forEach((p,n)=>{
        const end=n ? .57 : -.57
        p.position.x=end*Math.cos(barrier.rotation.y)
        p.position.z=-.18-end*Math.sin(barrier.rotation.y)
      })
      stand(kit,next && h[4]===1 ? .34 : .96)
      if(i<3)jo.gesture('offer')
      if(next) {
        kit.gesture('listen')
        if(h[6]===0)caller.gesture('talk')
      }
    }
  }
  function water(){
    const cart=furnishing('cart',1.47,-.62)
    const sign=place(new T.Group(),'fork',0,0,0)
    const post=new T.Mesh(new T.BoxGeometry(.055,1.21,.06),material(wood))
    post.position.y=.605
    const arrow=new T.Mesh(new T.BoxGeometry(.52,.16,.048),material(teal))
    arrow.position.y=1.1
    const tip=new T.Mesh(new T.ConeGeometry(.16,.19,3),material(teal))
    tip.rotation.z=Math.PI/2
    tip.position.set(-.35,1.1,0)
    sign.add(post,arrow,tip)
    const channel=flowing('water',1.23,.07,.65,.63,1.63)
    const runoff=place(new T.Mesh(new T.CircleGeometry(.5,40).rotateX(-Math.PI/2).scale(1,1,.28),surface('rock',{u:1,tint:0x6b5138,rough:1,transparent:true,opacity:.8})),'runoff',.77,.09,.46)
    runoff.rotation.y=-.44
    place(reeds(1.5,1.6,-.1,.3,7),'reed',0,0,0)
    return(h,i)=>{
      const rain=i===6
      sign.visible=h[4]!==undefined
      sign.position.set(h[6]===0 ? -1.3 : h[4]===1 ? -.67 : -.23,0,.49)
      channel.scale.x=rain ? 1.44 : 1
      runoff.visible=!rain
      cart.position.set(rain ? .46 : -1.6,0,rain ? .78 : -.63)
      cart.rotation.y=rain ? -.58 : 0
      stand(kit,h[4]===1 ? .12 : .55)
      if(rain && h[6]===1)kit.gesture('offer')
    }
  }
  function joy(){
    furnishing('table')
    const instrument=object('guitar','instrument',0,.56,.94)
    const cradle=box('instrument rest',wood,0,.824,.52,.43,.052,.29)
    const neck=box('brace',wood,0,1.11,.443,.042,.6,.048)
    const cloth=object('cloth','wrap',-.21,.47,.58)
    const water=box('channel',teal,0,.814,.87,1.4,.026,.23)
    const hull=new T.CylinderGeometry(.134,.102,.05,16)
    hull.scale(1,1,.51)
    const model=place(new T.Mesh(hull,material(wood)),'ferry',0,.85,.87)
    const cabin=new T.Mesh(new T.BoxGeometry(.112,.079,.086),material(cream))
    cabin.position.y=.057
    model.add(cabin)
    let drift=false, began=0
    function position(t){
      model.position.x=drift ? -.48+.96*t : -.48
    }
    animate=()=>{
      if(drift && !gentle())position(T.MathUtils.smoothstep(performance.now()-began,360,1900))
    }
    return(h,i)=>{
      const later=i===6
      const offered=h[0]!==undefined && (i<3 || later)
      jo.root.visible=i!==4
      kit.root.visible=i===4
      water.visible=model.visible=offered
      const moving=i===1 && h[1]!==undefined || i===2 || later && h[6]===0
      if(moving && !drift)began=performance.now()
      drift=moving
      if(!drift || gentle())position(1)
      else animate()
      // The instrument can be seen at rest. Only Jo can offer the piece.
      const resting=i===0 && !offered
      cradle.visible=neck.visible=instrument.visible=resting || offered
      cloth.visible=!resting && !offered && i!==4
      instrument.rotation.y=resting ? .78 : later ? -.54 : .06
      instrument.rotation.z=later ? .15 : -.08
      cradle.position.x=instrument.position.x=resting ? -.24 : later ? h[2] ? -.3 : -.05 : h[0]===0 ? -.06 : .41
      instrument.position.y=.85
      neck.position.x=cradle.position.x+(later ? -.08 : .04)
      stand(jo,resting ? -.91 : later ? h[5] ? .73 : .46 : -.52)
      if(offered && i!==1 && h[6]!==1)jo.gesture('offer')
    }
  }
  const walks=[]
  function walk(person,from,via=0,trips=0) {
    if(gentle())return
    const to=person.root.position.x
    const began=performance.now()
    person.walk(true)
    walks.push({person,from:origin.x+from,to,began,via:origin.x+via,trips})
  }
  let animate,closing
  const act=({
    'Accept rest':rest,
    'Set a boundary':boundary,
    'Make amends':amends,
    'Care for water':water,
    'Share joy':joy,

    'Repair circle':repair,
    'River kinship':river,
    'Gratitude circle':gratitude,
    'Positive gossip':gossip,
    'Gift of time':gift,
    'A name for today':name,
    'Renewal supper':supper,

    'Peer support dialogue':peer,
    'Compassionate parts work':parts,
    'Micro-constellation':micro,
    'Hypnotherapy consultation':consultation,
    'Motivational interviewing':interviewing,
    'Needs and requests':needs,
    'Mediation practice':mediation,
    'Teach-back':teach,
    'Reflective supervision':supervision,
    'Mentoring':mentoring,
    'Listen':listen,
    'Systemic constellations':system
  })[title]()
  return {
    show(step,h,i){
      for(const {person} of walks)person.walk(false)
      walks.length=0
      stand(jo,-.83)
      stand(kit,.83)
      jo.root.visible=kit.root.visible=true
      closing=step===4
      act(h,closing ? h.length-1 : i,step===2 || closing)
      if(step===0){
        // Let the visitor start immediately, even during an approach.
        if(['Needs and requests','Set a boundary','Make amends','Care for water','Repair circle',
          'Renewal supper','Mediation practice','River kinship'].includes(title))walk(jo,-1.64)
        if(['Accept rest','Micro-constellation','Systemic constellations','Gratitude circle',
          'A name for today','Hypnotherapy consultation'].includes(title))walk(kit,1.86)
        if(['Peer support dialogue','Listen','Compassionate parts work','Share joy'].includes(title))jo.gesture('offer')
      }
    },
    tick(t=0){
      flows.forEach(f=>f.time.value=t)
      animate?.()
      for(let n=walks.length-1;n>=0;n--){
        const {person,from,to,began,via,trips}=walks[n]
        const elapsed=performance.now()-began
        const t=Math.min(1,elapsed/(trips ? 2200*trips : 880))
        const fraction=trips ? .5-.5*Math.cos(t*trips*2*Math.PI) : T.MathUtils.smoothstep(t,0,1)
        person.root.position.x=from+((trips ? via : to)-from)*fraction
        if(t===1){
          person.walk(false)
          walks.splice(n,1)
        }
      }
    },
    dispose(){
      set.traverse(o=>o.geometry?.dispose())
      colors.forEach(m=>m.dispose())
    }
  }
}
