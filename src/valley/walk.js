import { bare, touchy } from '../shared/touch.js'
import { Box3 } from 'three'
import { alsoHush, conversation, hush, speech } from '../learn/conversation.js'
import { caseId } from './inquiries.js'
import { passage } from './passage.js'
import { chapters } from './chapter.js'
import { preset as lifeOf, concepts, common, neutral, renamed } from '../life/presets.js'
import { clip } from '../shared/voice.js'
import { keepsake } from '../life/keepsakes.js'
import { loudness, scape } from '../shared/scape.js'
import { t } from '../shared/locale.js'
import { route, bearing, onward as left } from './route.js'
import { lights } from './lights.js'
import { printed } from '../life/lead.js'
import { lifeFor, memory } from '../life/evenings.js'
import { loadSet, setLoaded } from '../shared/store.js'

// [INVENTED] Positions are interaction points on the Crown deck.
// A destination never sets the camera. Only entry, Map and Park can move the walker.
const shore = [-20, 62],
  park = [-20, 41],
  cup = [-45, -31],
  garden = [-34, -10],
  bench = [-35, 0],
  theater = [0, -20],
  hall = [0, -32],
  desk = [45, -30],
  circle = [-19, 15],
  council = [41, 25],
  overlook = [0, 61],
  fork = [0, 40],
  home = [-41, 25]
const places = {
  doorstep: [-20, 29],
  bench: park,
  song: [-7, 25],
  evening: cup,
  still: [-40, -34],
  above: [-45, -18],
  shore,
  light: [-24, 56],
  warm: [-21, 56],
  orient: [-26, 52],
  wait: [-23, 57],
  pool: [-18, 56],
  escort: [-28, 47],
  park,
  arch: cup,
  sip: cup,
  warmed: cup,
  memento: cup,
  received: garden,
  hold: garden,
  helped: bench,
  space: bench,
  reflect: bench,
  end: theater,
  listen: theater,
  review: theater,
  past: hall,
  kitchen: cup,
  tree: garden,
  chair: home,
  glade: circle,
  desk,
  rest: park,
  council,
  silence: council,
  declined: garden,
  library: desk,
  water: [20, 41],
  listenStudy: [6, 35],
  invite: overlook,
  hub: fork,
  school: [45, -26],
  commons: [0, 17],
  gardenRest: [20, 13],
  guides: [-7, 43],
  books: desk,
  ring: hall,
  watch: [0, -40],
  inside: [0, -26],
  riverDay: [24, 56],
  fireDay: cup,
  plan: desk,
  theme: [41, -28],
  setting: [49, -28],
  agreement: [48, -33],
  prepare: [42, -33],
  threshold: [45, -20],
  dawn: [20, 57],
  service: garden,
  sit: bench,
  relief: park,
  awe: overlook,
  benchRest: park,
  bed: park,
  dusk: overlook,
  house: home,
  visit: [-7, 43],
  study: desk,
  meeting: shore,
}
const FOUNTAINS = [[-21, 49], [21, 49]] // the two basins, places.js
const $ = (id) => document.getElementById(id)
const distance = (p, [x, z]) => Math.hypot(x - p.x, z - p.z)
const set = (el, value) => {
  value = value.replace(/^† PLACEHOLDER · (.*)$/s, '$1 †') // the mark stays; the working label is ours, not the entrant's
  if (el.textContent !== value) el.textContent = value
}

// The way through, for whoever has lived a day here: cared for, one can look; having looked, one can be seen; having been
// seen, one can give. Each stop opens into a place of its own (after.js) and leads to the next. All of it can be passed.
const DOORS = {
  shore: ['landing', 'park', 'The landing', 'The light you came through opens onto a jetty. At the far end of it there is a garden, and somebody with a lamp.', 'Step out onto the jetty', 'Walk on'],
  park: ['lodge', 'review', 'The house by the water', 'From the jetty one sees a white house with its door open. Lia has gone on ahead, to put the broth on. Take as long as you like.', 'Go inside', 'Walk on'],
  review: ['hall', 'glade', 'The house of evenings', 'Whoever has rested can look. There are three evenings in here, seen from the other side: one, or all of them, or none.', 'Go inside', 'Walk on'],
  glade: ['table', 'council', 'A table under the trees', 'Whoever comes out of the house of evenings comes out hungry, and people here know that. You hear plates, and somebody laughing. There is a free chair.', 'Come to the table', 'Walk on'],
  helped: ['bench', 'bed', 'The bench by the path', 'The extra cup from the table has been carried out to someone who has only come as far as this bench. They are sitting very still, and have not touched it.', 'Go nearer', 'Leave them in peace'],
  council: ['round', 'helped', 'The quiet room', 'On the way from the table someone with grey hair nods toward a round white room further in, and goes ahead. It has no door, and one seat in it is free. Nothing will be asked of you.', 'Go inside', 'Walk on'],
  bed: ['ward', 'dusk', 'The house by the water, again', 'Whoever sat on the bench has got up, and has managed to walk as far as the white house. The lamp is lit. Lia has been on her feet since the morning, and asks nobody for help.', 'Go inside', 'Walk on'],
  dusk: ['dusk', 'house', 'The steps, at dusk', 'A lamp is waiting for you by the steps, Lia says, and it belongs with the others. Down there it is dusk already, and people are passing with theirs. One can go down to the water with them.', 'Go down with them', 'Walk on'],
  house: ['house', 'gardenRest', 'A house with its lights on', 'Coming back up from the water you see one lit window that you know. It has been lit since your first morning. The door is not locked.', 'Go inside', 'Walk on'],
  gardenRest: ['garden', 'visit', 'The water garden', 'A square fish goes by, a little above the ground, on its way home, and Teo goes after it. Where they are heading you hear water, and grown people laughing.', 'Go and see', 'Walk on'],
  visit: ['visit', 'awe', 'A room you know', 'A lopsided bird has flown on this way, to a room where one used to live. One can look in, for a moment. It is morning there.', 'Look in', 'Walk on'],
  awe: ['coil', 'service', 'The winding path', 'There is some of a good wish left over, and it would like to go somewhere. From here a path leads to a field of lavender, and round and round to its middle.', 'Follow it in', 'Walk on'],
  service: ['mist', 'ring', 'The edge of the fog', 'There is a light in the middle of the lavender, and it can be seen from far out. In the grey, someone who has not found the shore has begun to look toward it. Noor is going out with a lamp, to sit near them. It is grey and quiet out there. This part is for people of sixteen and over. You can turn back at any step.', 'I am sixteen or older, and I will come', 'Not today'],
  ring: ['mornings', 'threshold', 'Two mornings', 'Out where Noor has been sitting the grey has grown thin, and the first light comes through. It goes on across the lavender, as far as a round house that is still blue. Somebody has left both its arches open, and there is a morning in each. You can look, and that is all.', 'Go inside', 'Not now', 'hub'],
  threshold: ['gate', 'dawn', 'The gate above the water', 'Down at the water a boat has come in, for whoever would like to see one of those mornings from nearer. Somebody is calling a name across the water, quite cheerfully. A path goes down to an arch.', 'Go up to it', 'Walk on'],
  dawn: ['early', 'hub', 'First light', 'This is only a glimpse. Whatever you choose, you can come back and change it.', 'Begin the glimpse', 'Walk on'],
}
/** What the map offers whoever has lived a day here: the places of the way, each as it stands, in any order. */
const AGAIN = ['shore', 'park', 'review', 'glade', 'council', 'helped', 'bed', 'dusk', 'house', 'gardenRest', 'visit', 'awe', 'service', 'ring', 'threshold', 'dawn']
export function walking({
  compile,
  scene,
  p,
  cupModel,
  view,
  looking,
  clear,
  sit,
  stand,
  chime,
  exit,
  explore,
  browse,
  visit,
  foresee,
  open,
  dialog,
  button,
  text,
}) {
  const art = lights(scene, compile),
    caption = $('walk-caption'),
    talk = $('talk'),
    writing = $('writing'),
    act = $('walk-act'),
    other = $('walk-next'),
    progress = $('walk-progress'),
    onto = $('walk-onward')
  // Which part of the journey this is: said once as it changes, slowly there and slowly gone. Between times it stays
  // in the page for screen readers.
  const ribbon = document.createElement('div')
  ribbon.id = 'walk-stage'
  ribbon.setAttribute('role', 'status')
  progress.before(ribbon)
  const STAGES = ['Homecoming', 'Wait or continue', 'Receiving care', 'Life review', 'Reunion and Council', 'Free roam', 'Ring and return']
  const KINDS = ['Guided · your pace', 'Your choice · no clock', 'Guided · you may decline', 'Private · questions only', 'Private · leave freely', 'Free roam · go anywhere', 'Optional · any order']
  const stageOf = {}
  for (const [i, ids] of [
    'shore meeting light warm orient doorstep bench song evening still above',
    'wait pool waitSeat escort',
    'bed park arch sip warmed memento declined received hold helped space reflect listen end restSeat',
    'review past kitchen tree chair',
    'glade desk rest council silence',
    'library water listenStudy invite hub school commons gardenRest guides books benchRest study service sit relief awe dusk',
    'ring watch inside riverDay fireDay plan theme setting agreement prepare threshold dawn',
  ].entries())
    for (const id of ids.split(' ')) stageOf[id] = i
  let shown = '',
    settling
  function showStage(id) {
    const i = led(id) && id === 'park' ? 2 : (stageOf[id] ?? 5),
      // In Jo's garden the entrant is the one who helps, or who leaves room for someone else to.
      name = ['received', 'hold', 'helped', 'space', 'bed'].includes(id) ? 'Giving care' : STAGES[i],
      here = led(id) ? DOORS[id][2] : name // a place of the way goes by its own name
    if (here === shown) return
    shown = here
    const small = document.createElement('small'),
      strong = document.createElement('strong'),
      kind = document.createElement('em')
    small.textContent = t('Life after Life')
    strong.textContent = t(here)
    kind.textContent = t(led(id) ? KINDS[1] : KINDS[i])
    ribbon.replaceChildren(small, strong, kind)
    ribbon.dataset.stage = STAGES[i]
    ribbon.classList.add('shown')
    clearTimeout(settling)
    settling = setTimeout(() => ribbon.classList.remove('shown'), 6500)
  }
  const said = new Audio()
  alsoHush.add(() => {
    said.pause()
    said.onended = null
  })
  // Clips play one after another, under the same Voice choice as every other line.
  function narrate(...texts) {
    hush()
    const [text, ...rest] = texts
    if (!loudness('voice')) return
    said.src = clip(text)
    said.onended = rest.length ? () => narrate(...rest) : null
    Object.assign(speech, { actor: 'Lia', text, at: () => (said.paused || said.ended || !said.duration ? null : said.currentTime / said.duration) })
    said.volume = loudness('voice')
    said.play().catch(() => {})
  }
  let initialAsk,
    question = 0,
    crossed = false,
    story,
    stage,
    goal,
    options,
    index,
    body,
    title,
    row,
    previous,
    near = false,
    heading = null,
    sitting = false,
    topic,
    trail = [],
    cast,
    answer,
    escort = false,
    paused = false,
    draft,
    arrived = false
  const at = (id) => (id === 'dawn' && story.plan.setting === 'City household' ? home : places[id])
  // Nobody is walked into: an arm's length is kept from everyone who stands here. Stepping back from them always works.
  const ROOM = 0.95
  const free = (x, z) => !cast?.some((c) => c && Math.hypot(x - c[0], z - c[1]) < Math.min(ROOM, Math.hypot(p.x - c[0], p.z - c[1])))
  const allowed = (x, z) =>
    clear(x, z) &&
    free(x, z) &&
    !art.seats.some(([a, b]) => Math.hypot(x - a, z - b) < 0.62) &&
    Math.hypot(x + 34, z + 7) > 0.55
  function silent() {
    hush()
    said.pause()
    said.onended = null
    topic = null
    talk.replaceChildren()
  }
  function speak(id, greeting) {
    silent()
    topic = id
    conversation(talk, id, greeting)
    initialAsk = talk.querySelector('blockquote').textContent
  }
  function leave() {
    silent()
    // Words already written are kept, wherever one goes next. Erasing them is kept too.
    if (draft && stage === 'desk' && draft.value !== (story.page ?? '')) {
      story.page = draft.value
      story.notice = story.save(story.step, draft.value)
    }
    writing.replaceChildren()
    draft = null
    if (sitting) stand()
    sitting = false
    cupModel.position.z = -31.91
  }
  function hide() {
    leave()
    said.pause()
    said.onended = null
    art.root.visible = false
    scape.stop()
    within = stood = null
    $('walk').hidden = true
  }
  // What the entrant's own choice left in their last room stands on the welcome table, beside the cup.
  let made = ''
  function beside(life, person) {
    let thing = life?.turn?.left[person.turn]
    if (thing?.after && person.amended) thing = { ...thing, text: thing.after } // what was added to it that evening is on it
    const key = thing ? life.id + person.turn + (thing.after === thing.text) : ''
    if (key === made) return thing
    made = key
    cupModel.userData.beside?.removeFromParent().traverse((o) => o.geometry?.dispose())
    cupModel.userData.beside = null
    cupModel.userData.shadowAt = null
    if (!thing) return
    // Whoever comes back straight to the valley may be here before the cloth and paper it is made of.
    const put = () => made === key && lay(thing)
    setLoaded() ? put() : loadSet().then(put, (error) => ((made = ''), console.warn(error)))
    return thing
  }
  function lay(thing) {
    const it = keepsake(thing.make, thing)
    it.rotation.order = 'YXZ'
    it.userData.upright = thing.make === 'cup'
    it.userData.rests = [-44.4, new Box3().setFromObject(cupModel).min.y - new Box3().setFromObject(it).min.y, -31.62]
    cupModel.userData.beside = it
    cupModel.userData.shadowAt = null
    scene.add(it)
  }
  // Brought near to be looked at, or back in its place on the table.
  function lift(it, near) {
    if (!it) return
    if (near) {
      // Wherever they are looking, a hand's breadth below the middle of it.
      const [yaw, pitch] = looking(),
        flat = 0.42 * Math.cos(pitch)
      it.position.set(p.x - Math.sin(yaw) * flat, p.y + 0.42 * Math.sin(pitch) - 0.05, p.z - Math.cos(yaw) * flat)
      it.rotation.set(it.userData.upright ? 0.8 : 1.12 + pitch, yaw, 0)
    } else {
      it.position.set(...it.userData.rests)
      it.rotation.set(0, -0.35, 0)
    }
    cupModel.userData.shadowAt = null
  }
  function spawn([x, z], offset = 3) {
    // Whoever is waiting in the garden is met face to face, not with one's back to them.
    const who = goal === garden && cast[1]
    for (const [dx, dz] of [
      ...(who ? [[0, -offset]] : []),
      [0, offset],
      [offset, 0],
      [-offset, 0],
      [0, -offset],
      [0, 1],
      [0, 0],
    ]) {
      if (!allowed(x + dx, z + dz) || cast.some((c) => c && Math.hypot(x + dx - c[0], z + dz - c[1]) < 1.4)) continue
      view(x + dx, 5.68, z + dz, who ? Math.atan2(x + dx - who[0], z + dz - who[1]) : Math.atan2(dx, dz), -0.12, false)
      return
    }
  }
  function commit(next, letter) {
    // Leaving a preview or declining it ends the trail too. Every door remains available.
    if (next === 'hub' && stageOf[stage] === stageOf.ring) story.person.freeRoam = true
    story.step = next
    story.notice = story.save(next, letter)
    if (letter !== undefined) story.page = letter
    enter(next)
  }
  const led = (id) => !paused && lifeFor(story.person) && DOORS[id]
  function enter(id) {
    if (stage) dispatchEvent(new Event('walk-on'))
    leave()
    stage = id
    question = 0
    crossed = false
    goal = at(id)
    art.trail([])
    arrived = near = false
    trail = []
    index = 0
    answer = -1
    cast = []
    const { person, plan } = story
    // The life that was lived shapes the greeting, the review places and what Lia can answer.
    const life = lifeOf(person.life || (person.preset === 'Ana' ? 'ana' : person.preset))
    said.pause()
    showStage(id)
    const mine = beside(life, person)
    lift(cupModel.userData.beside, id === 'memento')
    // At the table the words stand at the side (above, on a narrow screen), so they never cover what is being offered.
    $('walk').dataset.at = ['arch', 'sip', 'warmed', 'memento'].includes(id) ? 'table' : ''
    const [, name, line, ...actions] = passage[id] || []
    title = t(name || chapters[id] || '')
    body = t(line || '')
    options = actions
    // A signal opens a conversation. No proximity or timeout grants consent.
    switch (id) {
      case 'shore':
        title = t('The crossing')
        body =
          t('The water is quiet. Lia waits for your signal. Walk toward the fountain alone or sit by the water.')
        options = [
          ['Signal the guide', 'meeting'],
          ['Wait here', 'waitSeat'],
          ['Go alone', 'park'],
          ['Hear about this place', 'wonder'],
        ]
        break
      case 'meeting':
        answer = 0
        title = 'Lia'
        options = [
          ['Walk together', 'park'],
          ['Visit the cascade', 'light'],
          ['Go alone', 'park'],
          ['Wait here', 'shore'],
          ['Hear about this place', 'wonder'],
        ]
        if (life) {
          // The life that was lived is what Lia greets, by the name this person gave.
          const own = person.life ? person.address || person.name : '',
            after = [life.turn?.[person.turn]?.lia, common.farewell[person.farewell]].filter(Boolean)
          speak('meeting', {
            text: (own ? renamed(life, t(life.greet), own) : t(life.greet)) + after.map((l) => ' ' + t(l)).join('').replace(/ †$/, '') + ' †',
            say: () => narrate(own ? neutral(life, life.greet) : life.greet, ...after),
          })
        } else speak('meeting')
        break
      case 'park':
        body =
          t('There is a place for you by the fountain. Stay as long as you like.')
        options = [
          ['Sit by the water', 'restSeat'],
          ['Walk to the Chambers', 'arch'],
          ['Signal the guide', 'talk'],
          ['Hear about this place', 'wonder'],
        ]
        break
      case 'arch':
        title = t('Chambers · Blue cup')
        body = t('Follow the lights through the arch. Look down at the blue cup. You can leave it here.')
        options = [
          ['Yes, please', 'sip'],
          ['No, thank you', 'declined'],
          ['Rest first', 'pause'],
        ]
        break
      case 'sip':
        title = t('The blue cup')
        body = t('The cup is within reach. The steam leans whenever somebody walks by.') + (mine ? ' ' + t('Something from your last room lies beside it.') : '')
        cupModel.position.z = -31.64
        options = [
          ['Take a sip', 'warmed'],
          ...(mine ? [['Look at what lies beside it', 'memento']] : []),
          ['Leave it for now', 'declined'],
        ]
        break
      case 'warmed':
        title = t('The blue cup')
        cupModel.position.z = -31.64
        body = t('Hot, and a little too salty. Nobody asks how it tastes. The handle is warm as well.')
        options = [['Put the cup down', 'received']]
        break
      case 'memento':
        // Thought builds here: what the choice of one evening left behind has come along. It asks nothing.
        title = t(mine?.label ?? 'The blue cup')
        body = mine ? t(mine.after && person.amended ? mine.after : life.kept[person.turn]) + ' †' : ''
        options = [['Leave it beside the cup', 'sip']]
        break
      case 'declined':
        title = t('The garden')
        body = t('The cup stays on the table. You can leave room for Jo or return for care.')
        options = [
          ['Step back', 'space'],
          ['Return for care', 'arch'],
          ['Visit the life review theater', 'review'],
        ]
        break
      case 'received':
        title = t('Jo’s garden')
        body =
          t('The wind is pulling at the sapling. Jo looks at it, then at the two of you, and seems to be counting hands.')
        options = [
          ['Offer to help', 'hold'],
          ['Leave room for another helper', 'space'],
          ['Visit the life review theater', 'review'],
        ]
        break
      case 'hold':
        title = t('Jo · A nod')
        body = (life ? t(life.hands) + ' ' : '') + t('Jo nods. Lia waits with you. Steady the low branch or step back to leave room.')
        answer = 1
        options = [
          ['Steady the branch', 'helped'],
          ['Step back', 'space'],
        ]
        break
      case 'helped':
      case 'space':
        title = t('Private reflection')
        body =
          id === 'helped'
            ? t('The knot holds. A gardener takes the next turn.')
            : t('Another gardener takes hold of the branch, and says something that makes Jo laugh. The bench is free.')
        options = [
          ['Sit and reflect', 'reflect'],
          ['Visit the life review theater', 'review'],
        ]
        break
      case 'reflect':
        title = t('From the other chair')
        const chosen = life?.turn?.[person.turn]
        body = chosen
          ? t(chosen.label) + '. ' + t('You chose that, on an ordinary evening. What was it like, from the inside? You can sit in silence.')
          : t('What might you leave open next time? You can sit in silence.')
        options = [
          ['Leave a little silence', 'listen'],
          ['Close the page', 'end'],
        ]
        seat(2)
        break
      case 'listen':
      case 'end':
        body =
          id === 'listen'
            ? t('Jo tells a story about a wheelbarrow and a wedding. It has no end yet. The cups stay where they are.')
            : t('A second chair stands beside yours. A leaf has got there first.')
        options = [
          ['Visit the life review theater', 'review'],
          ['Finish chapter', 'exit'],
        ]
        break
      case 'light':
        body = t('Lia waits beside the falling water. You can approach the warmth or pass by.')
        break
      case 'evening':
        body =
          '† PLACEHOLDER · ' +
          t(
            plan.first === 'Make room for Jo'
              ? 'Jo sits beside you.'
              : plan.first === 'Hum the ending'
                ? 'The pianist echoes your melody.'
                : 'There is a moment of quiet.',
          ) +
          ' ' +
          body
        break
      case 'above':
        title = t('Beyond the window')
        body = t('Look back at the windows or follow the lamps toward the shore.')
        break
      case 'desk':
        if (story.page) options = [actions[0], ['Keep previous page', 'rest']]
        break
      case 'rest':
        options = [...actions, ['Rest by the water', 'restSeat']]
        break
      case 'song':
        body = t('A pianist leaves the last phrase open. You can hum it, listen or choose a recording with P.')
        break
      case 'review':
        body =
          t('† PLACEHOLDER · Private memories may feel close. You can pass or enter. The Park is open whenever you need to rest.')
        break
      case 'past':
        if (life) options = [...life.review.map(([place], i) => [place, ['kitchen', 'tree', 'chair'][i]]), ['Close the panorama', 'glade']]
        body = '† PLACEHOLDER · ' + body
        break
      case 'kitchen':
      case 'tree':
      case 'chair':
        // Receiver-side memory, then questions only. No score, no verdict.
        if (life) {
          const [place, memory] = life.review[['kitchen', 'tree', 'chair'].indexOf(id)]
          title = t(place)
          const other = life.turn?.review?.[person.turn]
          const here = (x) => x?.[0] === ['kitchen', 'tree', 'chair'].indexOf(id)
          options = [['Go inside', 'chairIn'], ...options]
          body = t(here(other) ? other[1] : person.acted === false && here(life.passedBy) ? life.passedBy[1] : memory)
        }
        body = '† PLACEHOLDER · ' + body
        break
      case 'council':
        body = '† PLACEHOLDER · ' + body
        break
      case 'silence':
        body = t('† PLACEHOLDER · A private pause. Offer a gesture, keep your own words to yourself or leave.')
        options = [
          ['Leave freely', 'library'],
          ['Open my hands', 'gesture'],
          ['A private question', 'question'],
        ]
        seat(3)
        break
      case 'benchRest':
        options = [['Sit by the water', 'restSeat'], ...actions]
        break
      case 'hub':
        body =
          (plan.guide === 'A question' ? t('Where would you like to begin?') : body) +
          ' ' +
          Object.values(plan).map(t).join(' · ')
        options = [['Free Fly', 'fly'], ['People of the valley', 'browse'], ...(lifeFor(story.person) ? AGAIN.map((id) => [DOORS[id][2], id]) : [...actions, ['Council', 'council']])]
        break
      case 'library':
      case 'school':
        options = [...actions, ['People of the valley', 'browse']]
        break
      case 'plan':
      case 'threshold':
        body += ' ' + [plan.theme, plan.setting, plan.company, plan.cue].filter(Boolean).map(t).join(' · ')
        break
      case 'dawn':
        body = [
          plan.cue,
          plan.company === 'Meet Jo' ? 'Jo waves from the path.' : 'You have the morning to yourself.',
          plan.theme === 'Stewardship' ? 'You make space for new shoots.' : 'You pause to listen.',
        ]
          .filter(Boolean)
          .map(t)
          .join(' ')
        break
      case 'study':
        title = t(row[0])
        body = t(row[2]) + ' · ' + t('Fictional practice with Lia')
        options = [
          ['Begin conversation', 'ask'],
          ['Choose another life', 'browse'],
          ['Return', 'return'],
        ]
        break
    }
    // After the quiet room or the letter, the way leads on to whoever has just arrived.
    if (life && ['council', 'silence', 'desk'].includes(id)) options = options.map(([label, to, ...k]) => [label, ['library', 'rest'].includes(to) ? 'helped' : to, ...k])
    const door = led(id)
    if (door) {
      title = t(door[2])
      body = t(door[3])
      options = [[door[4], 'in'], [door[5], door[6] ?? door[1]], ...(id === 'park' ? [['Sit by the water', 'restSeat'], ['Signal the guide', 'talk'], ['Hear about this place', 'wonder']] : id === 'review' ? [['Read the three memories', 'past']] : id === 'glade' ? [['Visit the quiet room', 'council']] : [])]
    }
    const evening = ['kitchen', 'tree', 'chair'].indexOf(id)
    if (evening >= 0 && life) body += ' ' + t(memory(person, evening).ask)
    if (['shore', 'meeting'].includes(id)) cast = [[-20, 61]]
    else if (['light', 'orient', 'warm', 'wait', 'escort', 'guides'].includes(id))
      cast = [[goal[0] + 1, goal[1] - 1]]
    else if (['arch', 'sip', 'warmed', 'memento'].includes(id)) cast = [[-46.7, -32]]
    else if (['received', 'declined', 'hold', 'service', 'tree'].includes(id))
      cast = [
        [-36.7, -8.2],
        [-34.2, -7.6], // on the paving beside the sapling, in view of whoever arrives from the cup
      ]
    else if (['park', 'study', 'library', 'school', 'song'].includes(id))
      cast = [[goal[0] - 1.6, goal[1] - 1]]
    else if (['glade', 'council', 'silence', 'ring'].includes(id))
      cast =
        id === 'council' || id === 'silence'
          ? [
              [44, 23.5],
              [45, 25],
              [44, 26.5],
            ]
          : opened()
    else if (
      ['bench', 'sit', 'agreement'].includes(id) ||
      (id === 'dawn' && plan.company === 'Meet Jo') ||
      (id === 'evening' && plan.first === 'Make room for Jo')
    )
      cast = [null, [goal[0] + 1.5, goal[1] - 1]]
    if (id === 'park' && escort) cast = []
  }
  // Friends stand in a half circle on the far side, so that it lies open toward whoever comes, from wherever they come.
  function opened() {
    const from = Math.atan2(p.x - goal[0], p.z - goal[1])
    return [-1.15, 1.15, 0].map((a) => {
      const turn = from + Math.PI + a,
        spot = (r) => [goal[0] + Math.sin(turn) * r, goal[1] + Math.cos(turn) * r]
      return [2.2, 1.8, 2.6, 1.4].map(spot).find(([x, z]) => clear(x, z)) ?? spot(2.2)
    })
  }
  function seat(i) {
    sit(art.seats[i])
    sitting = true
  }
  function rest() {
    leave()
    paused = true
    escort = false
    enter('park')
    options = [
      ['Sit by the water', 'restSeat'],
      [t('Continue · ') + t(chapters[story.step] || 'Practice'), 'resume'],
    ]
    body = t('Rest here as long as you like. Continue when you are ready.')
    spawn(park)
  }
  function interrupt() {
    if (['hold', 'sip', 'warmed', 'memento', 'meeting', 'sit', 'arch', 'received', 'escort', 'silence'].includes(stage))
      enter(story.step)
    else silent()
    escort = false
    if (document.hidden) scape.stop(), (within = stood = null) // nothing sounds behind another tab
  }
  function next() {
    if (near && options.length > 1) index = (index + 1) % options.length
  }
  function action() {
    if (!near) return
    const [label, to, key] = options[index]
    if (key) story.plan[key] = label
    if (label === 'Set plan aside')
      for (const field of ['theme', 'setting', 'company', 'cue']) delete story.plan[field]
    if (to === 'exit') return exit()
    if (to === 'fly') {
      hide()
      return explore()
    }
    if (to === 'browse') return browse()
    if (to === 'in' || to === 'chairIn') {
      const [which, after] = DOORS[to === 'in' ? stage : 'review']
      silent()
      scape.stop()
      within = stood = null
      // Walked out of, it leads on. Left early, it is still there.
      return visit(which, story.person, (how) => {
        if (how !== 'on') {
          // Keep what was done and read, without advancing past the door.
          story.notice = story.save(story.step)
          return enter(stage)
        }
        commit(after)
      })
    }
    if (to === 'return') {
      if (!previous) return exit()
      story = previous
      previous = null
      return enter(story.step)
    }
    if (to === 'ask') {
      answer = 0
      speak('study' + caseId(row))
      index = 1
      return
    }
    if (to === 'wonder') {
      // Questions an arriving person tends to have. Lia answers plainly and never follows up unasked.
      const life = lifeOf(story.person.life || (story.person.preset === 'Ana' ? 'ana' : story.person.preset))
      const keys = [...(life ? [life.ask[1]] : []), 'state', 'where', 'judged', 'hear', 'lost', 'back', 'must', 'wrong', 'long', 'help', 'thought', 'leave']
      silent()
      title = t('Hear about this place')
      body = printed(t('Things people often wonder when they arrive. Lia answers each one plainly, and you can stop whenever you like. Q moves to the next.'))
      options = [...new Set(keys)].map((k) => [k === life?.ask[1] ? life.ask[0] : concepts[k][0], 'q:' + k])
      options.push(['That is enough for now', 'wonderEnd'])
      index = 0
      return
    }
    if (to?.startsWith('q:')) {
      const [, reply] = concepts[to.slice(2)]
      title = 'Lia'
      body = t(reply)
      narrate(reply)
      index = (index + 1) % options.length
      return
    }
    if (to === 'wonderEnd') return enter(stage)
    if (to === 'talk') {
      speak('park')
      index = 0
      return
    }
    if (to === 'question') {
      // Prototype wording only. Never save a Council response.
      body =
        '† PLACEHOLDER · ' +
        [
          'What did that season teach your hands?',
          'Whom did it lighten?',
          'Is there one amend you’d like to carry?',
        ][question++ % 3]
      index = 0
      return
    }
    if (to === 'gesture') {
      answer = 0
      body = t('Your hands open. The circle rests in silence.')
      index = 0
      return
    }
    if (to === 'pause') return rest()
    if (to === 'resume') {
      paused = false
      return enter(story.step)
    }
    if (label === 'Sit with friends' || to === 'waitSeat' || to === 'restSeat') {
      silent()
      seat(label === 'Sit with friends' ? 4 : to === 'waitSeat' ? 0 : 1)
      index = 0
      options = [['Stand up', 'stand']]
      body =
        stage === 'glade'
          ? t('The circle makes room for you.')
          : t('Water moves across the stone. Stay as long as you wish.')
      return
    }
    if (to === 'stand') {
      if (stage === 'glade') return commit('rest')
      if (paused) return rest()
      escort = false
      return enter(stage === 'park' && !lifeFor(story.person) ? 'arch' : stage)
    }
    if (to === 'declined' || to === 'sit') return enter(to)
    if (to === 'meeting') {
      enter(to)
      chime()
      return
    }
    if (to === 'arch') escort = false
    if (
      to === 'sip' ||
      to === 'warmed' ||
      to === 'memento' ||
      to === 'arch' ||
      to === 'hold' ||
      to === 'reflect' ||
      (to === 'shore' && stage === 'meeting')
    )
      return enter(to)
    if (to === 'park') escort = label === 'Walk together' || stage === 'escort'
    if (to === 'escort') {
      escort = true
      return enter(to)
    }
    if (to === 'silence') return enter(to)
    if (stage === 'park' || (stage === 'escort' && to === 'wait')) escort = false
    if (stage === 'desk' && label === 'Keep this page') return commit(to, draft.value)
    if (stage === 'desk') draft = null // left blank, or the earlier page kept
    commit(to)
  }
  // Where simply walking on leads. Every stage has one, so the story never waits for a key. Walking on never says
  // yes for anyone: the cup, the branch, a shared seat and the Council are passed by unless they are chosen.
  const ONWARD = {
    doorstep: 'song', bench: 'evening', song: 'evening', evening: 'above', still: 'above', above: 'shore',
    shore: 'park', meeting: 'park', light: 'orient', warm: 'orient', orient: 'park', wait: 'park', pool: 'park', escort: 'park',
    park: 'arch', arch: 'declined', sip: 'declined', warmed: 'received', memento: 'declined', declined: 'space', received: 'space', hold: 'space',
    helped: 'review', space: 'review', reflect: 'review', listen: 'review', end: 'review',
    review: 'past', kitchen: 'glade', tree: 'glade', chair: 'glade', glade: 'rest', desk: 'rest', rest: 'library',
    council: 'library', silence: 'library', library: 'invite', water: 'invite', listenStudy: 'invite', invite: 'hub',
    ring: 'watch', watch: 'inside', inside: 'riverDay', riverDay: 'plan', fireDay: 'plan', plan: 'threshold', threshold: 'dawn', dawn: 'hub',
    theme: 'plan', setting: 'plan', agreement: 'plan', prepare: 'plan',
    school: 'hub', commons: 'hub', gardenRest: 'hub', guides: 'hub', books: 'hub', service: 'hub', sit: 'hub', relief: 'hub', awe: 'hub', benchRest: 'hub',
  }
  // An older save may already record a visit through First light.
  const roaming = () => story?.person.freeRoam || story?.person.been?.includes('early+') || false
  function onward() {
    if (paused) return story.step === 'park' && !lifeFor(story.person) ? 'arch' : story.step
    if (led(stage)) return DOORS[stage][1]
    if (lifeFor(story.person) && ['silence', 'desk', 'rest'].includes(stage)) return 'helped'
    if (stage === 'hub') return roaming() ? '' : 'ring'
    // Walking toward the panorama, within 50 degrees, enters the private review. Walking any other way passes it.
    if (stage === 'review' && arrived && !near) {
      const [ax, az, bx, bz] = [p.x - goal[0], p.z - goal[1], places.past[0] - goal[0], places.past[1] - goal[1]]
      if (ax * bx + az * bz < 0.64 * Math.hypot(ax, az) * Math.hypot(bx, bz)) return 'glade'
    }
    // The panorama leads to the place where this life's one choice was felt.
    if (stage === 'past') return ['kitchen', 'tree', 'chair'][lifeOf(story.person.life || (story.person.preset === 'Ana' ? 'ana' : story.person.preset))?.turn?.review?.[story.person.turn]?.[0] ?? 0]
    return ONWARD[stage]
  }
  function walkOn() {
    const to = onward()
    if (!to) return false
    if (paused) (paused = false), enter(to)
    else if (['arch', 'declined'].includes(to)) enter(to)
    else {
      escort = stage === 'escort' // a companion who was asked for comes along
      commit(to)
    }
    return true
  }
  // The same name a place carries once one is there.
  const NAMES = { shore: 'The crossing', arch: 'Chambers · Blue cup', declined: 'The garden', received: 'The garden', space: 'Private reflection', above: 'Beyond the window' }
  function nameOf(id) {
    const memory = ['kitchen', 'tree', 'chair'].indexOf(id),
      life = memory >= 0 && lifeOf(story.person.life || (story.person.preset === 'Ana' ? 'ana' : story.person.preset))
    if (DOORS[id] && lifeFor(story.person)) return t(DOORS[id][2])
    return t(life ? life.review[memory][0] : (NAMES[id] ?? passage[id]?.[1] ?? chapters[id] ?? ''))
  }
  // The place is heard as well as seen: water that grows as one nears it, leaves and birds outside, a quiet room within.
  // Every sound follows the entrant's own volume and mute.
  let stood = null,
    walked = 0,
    trod = 0,
    within = null
  function sounds(inside) {
    if (within !== !!inside) {
      within = !!inside
      scape.start()
      scape.clarity(1)
      scape.set(within ? ['room', 'fountain'] : ['wind', 'birds', 'fountain'], within ? 0.7 : 0.55)
    }
    const near = Math.min(...FOUNTAINS.map(([x, z]) => Math.hypot(x - p.x, z - p.z)))
    scape.lower('fountain', (within ? 0.25 : 1) * Math.min(1, (7 / Math.max(7, near)) ** 1.3))
    const gone = stood ? Math.hypot(p.x - stood[0], p.z - stood[1]) : 0
    stood = [p.x, p.z]
    if (gone > 2) return // set down somewhere else, not walked
    walked += gone
    // The view moves faster than anyone walks, and faster still in a hurry; feet keep a calm pace all the same.
    const now = performance.now()
    if (walked > 0.74 && now - trod > 430) (walked = 0), (trod = now), scape.step(within)
  }
  function update(yaw, inside) {
    sounds(inside)
    const d = distance(p, goal)
    const reach = goal === cup ? 1.7 : goal === garden ? 2 : 2.6
    near = sitting || d < reach + (arrived ? 0.45 : 0)
    if (!near && arrived) {
      // Practice with Lia stands outside the story, and waits.
      if (stage === 'study' && topic) (index = 0), (answer = -1)
      if (walkOn()) return
      silent()
      arrived = false
      writing.replaceChildren()
    }
    if (stage === 'shore' && p.z > 60) crossed = true
    if (stage === 'shore' && crossed && !sitting && p.z < 57) return commit('park')
    if (near && !arrived) {
      arrived = true
      if (led(stage)) foresee(DOORS[stage][0], story.person)
      if (stage === 'arch') speak('cup')
      if (stage === 'received') speak('garden')
      if (stage === 'park' && escort) {
        cast = [[-21.6, 40]]
        speak('park')
      }
      if (stage === 'desk') {
        draft = document.createElement('textarea')
        draft.maxLength = 320
        draft.value = story.page
        draft.setAttribute('aria-label', t('A private letter'))
        writing.append(draft)
        if (story.person.memory) body = t(passage.desk[2]) + ' ' + story.person.memory
      }
    }
    // From the moment of arrival the lights already run on to what follows.
    const to = near ? onward() : '',
      ahead = near ? to && (at(to) ?? goal) : goal,
      far = ahead ? distance(p, ahead) : 0
    if (heading !== ahead) (heading = ahead), (trail = []), art.trail([])
    if (ahead && far > 0.9) {
      const rest = left(p, trail, allowed), now = rest.length ? rest : route(p, ahead, allowed)
      if (now !== trail) (trail = now), art.trail(trail)
    }
    const [x, z] = bearing(p, trail, allowed) || ahead || goal
    const turn = Math.atan2(p.x - x, p.z - z) - yaw
    progress.dataset.bearing = String(Math.atan2(Math.sin(turn), Math.cos(turn)))
    const arrow = ['↑', '↖', '←', '↙', '↓', '↘', '→', '↗'][((Math.round((turn * 4) / Math.PI) % 8) + 8) % 8]
    set(progress, title + (near ? '' : '  ·  ' + arrow + '\u00a0' + Math.ceil(d) + '\u00a0m'))
    const followup = topic && talk.querySelector('blockquote')?.textContent !== initialAsk
    set(
      caption,
      stage === 'arch' && followup
        ? t('May I bring the cup closer?')
        : topic && stage !== 'study'
          ? ''
          : stage === 'received' && !arrived
            ? '' // what Jo is doing is told once one stands there
            : body,
    )

    act.disabled = !near
    // What walking on does anyway needs no key beside it.
    act.classList.toggle('same', near && !sitting && options.length === 1 && options[0][1] === to && !options[0][2])
    // What walking on would do, said beside what staying offers.
    const way = far > reach ? '  ' + arrow + '\u00a0' + Math.ceil(far) + '\u00a0m' : ''
    set(onto, near ? (to ? t('Next') + ' · ' + nameOf(to) + (sitting ? ' · ' + t('move to stand up') : ' · ' + t('walk on when you are ready') + way) : t('Go wherever you like')) : '')
    set(act, near ? bare('E · ' + t(options[index][0])) : t('Next') + ' · ' + title + ' · ' + t(d < 7 ? 'come closer' : 'follow the lights') + '  ' + arrow + '\u00a0' + Math.ceil(d) + '\u00a0m')
    other.hidden = !near || options.length < 2
    if (!other.hidden) set(other, (touchy ? '' : printed('Q') + ' › ') + t(options[(index + 1) % options.length][0]))
    const company = escort && !near ? [[p.x - 1.55 * Math.cos(yaw), p.z + 1.55 * Math.sin(yaw)]] : cast
    // Words stand at the right, unless somebody is there.
    const aside = Math.max(...company.filter(Boolean).map(([x, z]) => Math.hypot(x - p.x, z - p.z) < 9 ? (x - p.x) * Math.cos(yaw) - (z - p.z) * Math.sin(yaw) : -9), -9)
    if (Math.abs(aside) > 0.5) $('walk').classList.toggle('leftward', aside > 0)
    art.door(led(stage) && DOORS[stage][0], lifeFor(story.person)?.id, goal, p, allowed, cast)
    art.update(
      p,
      ahead || null,
      company,
      answer,
      story.step === 'helped',
      stage,
    )
  }
  function map() {
    open('Journey map')
    text(title + ' · ' + body)
    text(story.notice || 'This visit only')
    text(printed(t('Follow the lights or go directly. E selects the current choice. Q cycles through alternatives. Move to stand up. Escape opens the menu.')))
    // Everything on offer here, side by side.
    if (near)
      options.forEach(([name], i) =>
        button(dialog, name, () => {
          dialog.close()
          index = i
          action()
        }),
      )
    button(dialog, 'Go directly', () => {
      dialog.close()
      if (sitting) return
      spawn(goal, 1)
    })
    button(dialog, 'Back to Park', () => {
      dialog.close()
      rest()
    })
  }
  function start(data) {
    previous = null
    story = data
    paused = escort = false
    within = stood = null // whatever sounded before this is over
    // Never restore pending contact or force a seated pose on re-entry.
    enter(story.step)
    spawn(goal)
  }
  function study(selected, inWorld) {
    row = selected
    if (!inWorld) {
      previous = null
      story = { step: 'study', person: {}, plan: {}, save: () => {} }
    } else if (stage !== 'study') previous = story
    paused = escort = false
    enter('study')
    if (!inWorld) spawn(goal)
  }
  function rise() {
    if (!sitting) return
    if (stage === 'reflect') commit('end')
    else if (stage === 'silence') commit(lifeFor(story.person) ? 'helped' : 'library')
    else action()
  }
  return { person: () => story?.person, warm: art.meet, start, study, update, action, next, map, rest, interrupt, hide, allowed, lead: { route, bearing, left }, spots: () => ({ benches: art.seats, stops: places }), rise, get roams() { return roaming() || stage === 'hub' } }
}
