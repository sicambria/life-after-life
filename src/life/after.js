import { idOf, lifeFor, memory, sentences } from './evenings.js'
import { ANSWER, BIRD, BROUGHT, FAR, FOG, GLOW, HOMED, LIGHT, REST, SAID, SETTLED, WASH, WASHED, LAID, STEPPED, HUSH } from './traces.js'

// [INVENTED] The places of the valley one walks into, built and walked like the rooms of a life (prologue.js, `after`).
// Each follows from the last: cared for, one can look; having looked, one can be seen; having been seen, one can give.
// Walking out is always possible and nothing taken up here is counted. Wording is † until it has been reviewed.
// Nobody here wears a face that belongs to one of the twelve days beside it. Loose linen, each in its own shade, as the
// people of the valley wear it (figure.js, `robed`).
const linen = (face, cloth, shawl = cloth, sash = '', more = {}) => ({ face: [face, cloth, shawl, sash].join('~'), ...more })
const { PI } = Math
const LIA = { face: 'Medical_Female_01', spirit: true },
  JO = { face: 'Male_Adult_18' } // as he stands in the valley (lights.js)
const WHITE = 0xfff6ea
const NOOR = linen('Female_Adult_06', 'f1e6d2', 'd9b98c', 'a5714a'),
  TEO = linen('Male_Adult_07', 'eef0ea', 'a9c4bd', '', { years: 0.6 }),
  OLD = { silver: 1, years: 0.65 }
/** Whoever has only just come. The same woman each time within a life: one voice reads her in all twelve. */
const FRESH = { ana: ['Female_Adult_01', 'e9eef4', 'c5d3e2'], peter: ['Female_Adult_07', 'f2eee6', 'd6cbb6'], tomas: ['Female_Adult_01', 'f4eee4', 'd8c0c6'], samuel: ['Female_Adult_14', 'eff1ec', 'bfd0c0'], nina: ['Female_Adult_09', 'f1ece2', 'd3c3a8', '', OLD], esther: ['Female_Adult_01', 'eceff2', 'b9c8d6'], david: ['Female_Adult_07', 'f3efe6', 'cfd8c2'], ibrahim: ['Female_Adult_14', 'efeee8', 'c8c3d8'], ben: ['Female_Adult_01', 'f4efe6', 'dcc6a4'], julia: ['Female_Adult_07', 'eef0f2', 'c6cfe0'], olga: ['Female_Adult_14', 'f2ede2', 'd8b99a', '', { years: 0.4 }], rosa: ['Female_Adult_09', 'eef2ec', 'b8d2c4'] }
const fresh = (person) => linen(...(FRESH[idOf(person)] ?? FRESH.ana))
/** Busy with something at [x, y, z] until one comes near; `says` as in manners.js. */
const at = (look, busy, says) => ({ ...look, manner: { ...look?.manner, busy, ...(says && { says }) } })
/** The same thing somewhere else: it is called and spoken of anew, and still looks as it did, down to what is written on it. */
const drawn = (it) => it && { id: it.id, label: it.label, text: it.text }
const own = (person) => lifeFor(person)?.turn?.left[person.turn]
/** Each life has an hour of the morning, and a weather, of its own (farther.js, HOURS). */
const hourOf = (person) => Math.max(0, Object.keys(FRESH).indexOf(idOf(person)))
const kept = (person) => {
  const it = own(person)
  if (it?.mend?.act?.gone && person.amended) return // given to somebody, it stays with them
  return it && { make: it.make, worn: it.worn, label: it.label, drawn: { ...drawn(it), ...(it.after && person.amended && { text: it.after }) }, text: it.after && person.amended ? it.after : /^“/.test(it.text) && !/last night/.test(it.text) ? it.text : BROUGHT[idOf(person)]?.[person.turn] ?? it.text }
}

// ---------- the landing ----------
// The far end of the light. Nobody comes nearer until one lifts a lamp to them. Whoever would rather wait here can: someone
// is waiting already, and it turns out to have been worth it.
const LANDED = {
  ana: 'Your hands are dry. You look at them for some time.',
  peter: 'You look at your wrist. There is a pale stripe where the watch was. It does not say anything.',
  tomas: 'The boards have two notes, one for each foot. You walk a little further than you need to.',
  samuel: 'Somebody has scrubbed these boards, along the grain, as it should be done.',
  nina: 'You feel in your pocket for something to say. The pocket is empty, and nobody is waiting for it to be full.',
  esther: 'It is morning, and you are not tired. You count back, and cannot find the shift.',
  david: 'It is so quiet that you could say anything at all, and it would be heard.',
  ibrahim: 'No bell rings. You are neither early nor late.',
  ben: 'There is no notice telling you what to do next. You read the whole post, to be sure.',
  julia: 'You have a good remark ready about the view. You keep it, and look at the view.',
  olga: 'You left nothing on. You are quite sure of it, and that is new.',
  rosa: 'The jetty has no gate. You have walked half of it before you notice.',
}
function landing(person) {
  const life = lifeFor(person) ?? lifeFor({ life: 'ana' })
  return {
    gated: true, place: 'The landing', tempo: 'still', kind: 'yard', form: 'landing', size: [14, 22, 4], wall: 0xe9dcc6, sky: 'dawn', into: 'day', view: 'water', air: 1.1, light: [0xffdcb0, 2.4], sound: ['waves', 'wind'],
    props: [['bench', -2.7, 2.1, 2.7]],
    things: [
      { id: 'light', make: 'handful', at: [-0.86, 0.98, -8.85], label: 'The light you came through', text: 'It is still open, out over the water. It has not become any less for your having come through.', mend: { act: { label: 'Turn toward it for a while', text: `It is warm on your face, and it grows as you look. ${LIGHT[life.id]} When you turn round again, it is still there behind you.`, did: 'light', hands: 'warm', stand: [0, -8.9, 0] }, leave: { label: 'Walk on' } } },
      { id: 'lamp', first: true, make: 'lantern', at: [0.86, 0.99, -3.3], label: 'A lamp on the post', text: 'It is burning. On the shore somebody has one just like it, and is not waving.', mend: { act: { label: 'Lift it', text: 'You lift it as high as your shoulder. On the shore the other lamp goes up as well. Now somebody is coming.', did: 'lifted', moves: [[1.3, 0.8, 1.38, -3.36], [6, 0.8, 1.38, -3.36], [7.8, 'home']], sends: [['Lia', 0.35, -0.9, 1.6]] }, leave: { label: 'Leave it where it is' } } },
      { id: 'wait', make: 'lantern', at: [-2.02, 0.04, 1.62], label: 'A lamp beside the bench', text: 'It is for whoever waits. It can be seen from a long way out.' },
    ],
    people: [
      { name: 'Lia', at: [1.5, 5.2], face: PI, pose: 'stand', look: LIA, line: life.greet },
      { name: 'Someone waiting', at: [-3.1, 1.91], face: 2.7, pose: 'sit', open: 'bear', plays: 'book', look: linen('Male_Adult_12', 'f0ece2', '9db4b0', '', OLD), line: 'My wife is a slow packer. I have a book with me. I have been on this page since Tuesday, and I don’t mind.' },
      { name: 'Someone arriving', at: [0.5, -7.6], turn: -2.3, face: 0, pose: 'stand', later: true, look: linen('Female_Adult_15', 'f3efe6', 'd9a9a0', '', OLD), line: 'I couldn’t find the other glove. Then I thought: leave it.' },
    ],
    spawn: [0, -9.9, PI], door: [4.6, 6.2],
    open: 'A jetty, in the first light. Your feet are bare, and the boards are warm. The light you came through is behind you. In front of you is a garden.',
    passing: {
      seat: [-2.3, 2.28, 3.45], ahead: true, turns: -0.7,
      lines: ['You sit down with him, and wait. There is no clock. Somebody took the trouble to leave it out.', ...(life.turn?.[person.turn]?.lia ? [['Lia', life.turn[person.turn].lia]] : []), LANDED[idOf(person)] ?? LANDED.ana],
      act: { label: 'Hold up the lamp for the boat', did: 'boat', lifts: ['wait', [[0.7, 'home'], [2.6, -2.42, 0.9, 1.66], [12, -2.42, 0.9, 1.66], [14, 'home']]], sends: [['Someone arriving', -1.5, 1.2, 10]], text: 'You hold the lamp up, so that it can be seen from the water. Far out a small light answers, and then it is a boat. He shuts the book without marking the page.' },
    },
  }
}

// ---------- the white house by the water ----------
const HOUSE = {
  tempo: 'still', kind: 'yard', form: 'pavilion', size: [9, 6, 3.3], wall: WHITE, view: 'water', door: [4.4, 1.0],
  props: [['bed', -3.0, 1.55, 3.14], ['bed', 0.6, 1.55, 3.14], ['bedside', -1.75, 2.3, 3.14], ['bedside', 1.85, 2.3, 3.14], ['basin', 2.7, -1.5, 0], ['seat', -0.95, 0.35, 2.75], ['vase', 3.8, 2.3, 0]],
}
// In Nosso Lar the newcomer is too tired to walk, and is carried in. Here it is offered.
const CARRIED = {
  ana: 'They lift you as if you were a tray, quite level. You say that you are too heavy. “You are not,” they say, and lay you down.',
  peter: 'You begin to say that there must be somebody who needs it more. They have already lifted you. It is six steps, and they lay you down.',
  tomas: 'They walk in step, and hum so that they stay in step. You know the tune before they reach the bed.',
  samuel: 'You have pushed so many beds down so many corridors. Nobody has ever pushed you. They lay you down without a bump.',
  nina: 'You open your mouth for the joke about it, and shut it again. It is rather nice. They lay you down.',
  esther: 'They hold you the way you taught it to others, one hand under the shoulders. They do it well. You say nothing, and are laid down.',
  david: 'You have not been carried since you were six. You had filed it under finished. They lay you down.',
  ibrahim: 'You are used to people rising when you come in. This time it is you who is raised. They lay you down.',
  ben: 'You ask how it is done. “Like this,” they say, and it is done, and you are lying down.',
  julia: 'You wave to the left and to the right, like a queen. Then you leave your hands where they are. They lay you down.',
  olga: 'Four floors you carried everything yourself. They take you the last six steps, and lay you down.',
  rosa: 'You have carried a great many sleeping children in from the garden. So that is what it was like for them. They lay you down.',
}
// What each of them says when Lia asks how the water was.
const EASED = {
  ana: '“Warm,” you say, and look round for the towel, to hang it up. She has hung it up already. “Warm,” you say again.',
  peter: '“Good,” you say, as you always do. Then you take it back, and think about it. “Good,” you say.',
  tomas: '“In tune,” you say, and hope that she knows what you mean. She hums the note.',
  samuel: '“Somebody has tested it with their wrist,” you say. She turns her wrist over. It is still wet.',
  nina: '“Wet,” you say, and she laughs. Then you tell her how it really is, and she does not laugh at all.',
  esther: '“I am the one who asks that,” you say. She waits. “Lighter,” you say.',
  david: '“Quiet,” you say. She waits a little, in case there is more. There is more.',
  ibrahim: 'You ask for a moment to consider. You are given one. “Kind,” you say in the end.',
  ben: '“I would have to look it up,” you say. You leave your hands in a little longer. “No,” you say. “It’s good.”',
  julia: 'You have a line ready, and you do not use it. “I was tired,” you say. “I’m not, now.”',
  olga: '“As if somebody else had done the washing up,” you say. She nods. Somebody has.',
  rosa: '“Like coming in from the garden,” you say. That is exactly how it is.',
}
function lodge(person) {
  const mine = kept(person)
  return {
    ...HOUSE, gated: true, place: 'The house by the water', sky: 'dawn', into: 'dusk', air: 1.35, sun: [3.4, 4.2, -9], light: [0xffdcb8, 2.0], sound: ['waves', 'wind'],
    things: [
      { id: 'basin', make: 'cloth', at: [3.04, 0.81, -1.4], label: 'Warm water', text: `You hold your hands in the water. ${WASH[idOf(person)]} The towel has been warmed. “How is it?” Lia asks.`, did: 'wash', mend: { act: { label: 'Tell her how it is', text: EASED[idOf(person)] ?? EASED.ana, stirs: [['Lia', 1.2]] }, leave: { label: 'Say nothing yet', text: 'You say nothing yet. “No,” Lia says. “It takes a while.”' } }, moves: [[1.6, 'home'], [2.4, 3.1, 0.93, -1.3, 0.3], [3.6, 'home']] },
      { id: 'cup', make: 'cup', at: [-1.67, 0.72, 2.22], label: 'The blue cup', text: 'Broth. It is hot, and a little too salty, and the handle is warm as well. You finish it. You had not known that you were going to.', moves: [[1.4, 'eye', 0, 0, 0.35], [3.2, 'eye', 0, 0, 0.75], [4.6, 'eye', 0, 0, 0.35], [6.2, 'home']], stirs: [['Lia', 3]] },
      ...(mine ? [{ id: 'mine', ...mine, at: [-1.87, 0.72, 2.36] }] : []),
      { id: 'linen', make: 'cloth', at: [0.72, 0.62, 0.98], label: 'Fold the linen', text: `You take hold of the linen, to be of use. Lia takes the other end, folds it toward you, and keeps it. ${REST[idOf(person)]}`, moves: [[1.2, 0.35, 0.92, 0.72], [2.8, -0.2, 0.96, 0.56]], takes: ['Lia', 0.9, 2.8], bears: ['Lia', 2.9, 0.98], sends: [['Lia', -0.35, 0.05, 2.9], ['Lia', 1.9, 0.2, 0.8]] },
      { id: 'sling', make: 'sheet', at: [0.9, 0.98, -1.5], label: 'Two people with a white sheet', text: 'They have spread it between them, and look at you, and wait. “It’s only a few steps,” says one. “That is what everybody says,” says the other.', mend: { act: { label: 'Let them carry you', text: CARRIED[idOf(person)] ?? CARRIED.ana, did: 'carried', bed: ['Someone who carries', 'Someone else who carries'] }, leave: { label: 'Walk by yourself', text: 'You walk by yourself. They nod, and fold the sheet, and stay near, in case.' } } },
    ],
    people: [
      { name: 'Lia', at: [-0.95, 0.35], face: 2.75, pose: 'sit', look: LIA, line: 'Leave the cup where it is when you are done. Washing it is my turn.' },
      { name: 'Someone who carries', at: [0.02, -1.5], face: PI / 2, open: 'bear', pose: 'stand', look: linen('Male_Adult_08', 'f1eee6', '9fb3a4'), line: '(They hold the sheet a little lower, so that you can see how soft it is.)' },
      { name: 'Someone else who carries', at: [1.78, -1.5], face: -PI / 2, open: 'bear', pose: 'stand', look: linen('Female_Adult_11', 'f3efe6', 'c9b2a0'), line: '(They are looking at your bare feet, and then at the bed, as if measuring the way.)' },
    ],
    spawn: [3.2, 0.6, 0.72],
    open: 'A white house, open to the water. Someone has turned one bed down, and nobody is calling you.',
    passing: {
      seat: [-3.0, 1.95, 3.14], lie: true, turns: 1.2,
      lines: ['Not long ago you could see yourself from outside, quite still. Now you are the one who feels the pillow.', 'Nothing needs you for a while.', 'Somewhere close by, Lia is humming. She has forgotten the words, and goes on without them.'],
      woken: ['There is music, a long way off. Small blue petals come down between the curtains, and melt where they touch your hands.', 'Across the garden a house has its lights on. One of the windows is yours.'],
      wake: [-1.2, -0.9, 0.02],
    },
  }
}
// What each of them does with their hands and their habits, in a chair by somebody else’s bed.
const SAT = {
  ana: 'You look for something to stir. The broth is done. You put the spoon down, and keep the chair.',
  peter: 'Once you would have sent flowers. This time you came yourself. It turns out that one needs to bring very little.',
  tomas: 'What you hum is sixteen bars long. The last one is not right yet. The breathing in the bed grows slower all the same.',
  samuel: 'You have sat by many beds, with one hand on the bucket so that it looked like work. Today there is no bucket.',
  nina: 'A joke comes to you. You let it go by. It gets quite warm in the quiet it leaves.',
  esther: 'You count the breaths, from habit. At some point you notice that you have stopped counting.',
  david: 'You look for what is broken. The lamp works, and so does the window. What was missing here was somebody in the chair.',
  ibrahim: '“I am sorry to be a trouble,” they say, half asleep. “You are no trouble at all,” you say. You would have liked to say that sooner, to several people.',
  ben: 'You have read about this. All of it was true, and none of it said how warm a hand is.',
  julia: 'It is quiet, and you do not fill it. Once you begin to smile, and that is all that comes of it.',
  olga: 'For years you left the sound on for company. Here the company is somebody breathing.',
  rosa: 'You move the chair a little nearer, and then a little nearer still. You know who taught you that.',
}
// The same house, one evening later, from the other side: whoever was cared for makes the bed for the next one.
function ward(person) {
  return {
    ...HOUSE, gated: true, place: 'The house by the water, again', shape: { eve: true }, sky: 'dusk', into: 'night', air: 0.95, sun: [-6, 3.2, -9], light: [0xffb98a, 0.9], sound: ['waves', 'wind'],
    props: HOUSE.props.map((p) => (p[0] === 'seat' ? ['seat', 3.5, -0.5, -1.2] : p)).concat([['seat', -1.72, 0.95, -0.95]]),
    things: [
      { id: 'basin', make: 'cloth', at: [3.04, 0.81, -1.4], label: 'Fill the basin', text: 'You pour, and hold your hand in it, and pour again, until it is as warm as a hand. Then you lay the wet cloth over the tired hands. “How is it?” you ask. “Better,” says the newcomer, and sounds surprised.', did: 'wash', serves: [3.6, -2.08, 1.3, 1.98, -0.5], moves: [[3.9, 'home'], [4.1, -2.55, 1.08, 1.5], [6, -2.6, 1.08, 1.52], [7.8, -3.0, 0.925, 1.7], [10, -3.0, 0.925, 1.7]], stirs: [['The newcomer', 8]] },
      { id: 'cup', make: 'cup', at: [1.62, 0.72, 2.2], label: 'Bring the broth', text: 'You taste the broth first. It is a little too salty. You leave it as it is.', serves: [3.4, -2.0, 1.35, 2.75, -0.42], moves: [[1.3, 'eye', 0, 0, 0.4], [2.8, 'eye', 0, 0, 0.6], [3.7, 'eye', 0, 0, 0.1], [3.9, -2.35, 1.1, 1.95], [6.4, -2.4, 1.08, 1.98], [8.2, -1.67, 0.72, 2.22]], stirs: [['The newcomer', 5]] },
      { id: 'linen', make: 'cloth', at: [1.95, 0.72, 2.36], label: 'Turn the next bed down', text: person.rested ? 'You fold one corner back, the way it was folded for you. Somebody will be glad of it, some evening. You will not be told who.' : 'You fold one corner back, the way one hopes to find it. Somebody will be glad of it, some evening. You will not be told who.', serves: [1.2, 1.5, 0.85, 2.05, -0.5], moves: [[1.5, 'home'], [1.7, 1.02, 0.95, 1.15], [3.2, 1.0, 0.92, 1.16], [4.8, 0.62, 0.64, 1.35], [7, 0.62, 0.64, 1.35]] },
    ],
    people: [
      { name: 'The newcomer', at: [-3.0, 1.55], face: 3.14, pose: 'lie', raised: 0.12, look: fresh(person), smile: 0.1, line: 'Should I be doing something?' },
      { name: 'Lia', at: [3.5, -0.5], face: -1.2, pose: 'sit', look: LIA, line: 'I was just going to get up, and here you are. So I am sitting down. You can see that I am sitting down.' },
    ],
    spawn: [3.4, 1.0, 1.25],
    open: person.rested ? 'You know this house. This time you are the one who is standing up.' : 'The house by the water, toward evening. Somebody else is lying down, and you are the one who is standing up.',
    passing: {
      seat: [-1.72, 0.95, -0.95], ahead: true, turns: 0.4, eye: 1.34, sleeps: 'The newcomer',
      lines: ['You sit down in the chair by the bed. There is nothing more to do, and you stay.', SAT[idOf(person)] ?? SAT.ana, '(The newcomer’s hands have come open. They are asleep.)', ['Lia', 'There is a lamp for you by the steps. It was lent to me as well.']],
    },
  }
}

// ---------- the house of evenings ----------
// A dark hall. One kindness that had been forgotten, then three lit places to go into, in any order or not at all.
const SPOTS = [[-2.9, -2.55], [0, -2.55], [2.9, -2.55]]
/** What stands for each memory: something of that life one could carry. */
const TOKENS = { peter: [, , ['paper', 'Dana’s map']], nina: [, , ['paper', 'A yellow note']], olga: [, , ['cloth', 'The scarf, worn once']], esther: [['watch', 'Your fob watch']], ben: [, ['cloth', 'His slippers']], samuel: [['paper', 'A scrap from the ward']], ana: [['cup', 'The blue cup'], ['paper', 'A card for your sister'], ['cloth', 'The dish towel']] }
export function token(person, i) {
  const life = lifeFor(person)
  if (!life || !(i >= 0)) return null
  const things = life.scenes[i].things,
    there = (x) => (!x.way || x.way === person.turn) && (!x.when || x.when === person.picked),
    own = TOKENS[life.id]?.[i]
  // What only the other choice would have left is not remembered.
  if (own && things.every((x) => x.label !== own[1] || there(x))) return { make: own[0], label: own[1], drawn: drawn(things.find((x) => x.label === own[1])) }
  const it = things.find((x) => there(x) && !['tv', 'mobile', 'plaque', 'phone', 'guitar'].includes(x.make)) ?? things[0]
  return { make: it.make, label: it.label, worn: it.worn, drawn: drawn(it) }
}
// One kindness that had been forgotten, told by whoever received it. Never by the one who did it.
// What one finds again there, and what it is like to hold it. Then whose evening lies on each of the three tables.
const FOUND = {
  ana: ['The end of a loaf, cut straight. You used to say that you liked it best. Across the hall somebody has looked up.', 'It is still a little warm. You had thought that nobody was counting.'],
  peter: ['A cup from the lobby. You carried it down forty floors, and went up again to work. Across the hall somebody has looked up.', 'Your fingers still know how hot it was. You had forgotten all about it before the lift was at the top.'],
  tomas: ['A ticket that nobody used. The last tram had gone, and you said that you liked walking. Across the hall somebody has looked up.', 'It has gone soft from being kept. To you it was only the way home.'],
  samuel: ['Your own knot is in the corner of it. That corridor was clean at the first go. Across the hall somebody has looked up.', 'You wring it out, from habit. It is dry, and quite warm.'],
  nina: ['There is a name inside the collar. You ran down six flights with this over your arm. Across the hall somebody has looked up.', 'It is as heavy as it was then. You told it as a funny story afterwards, and left out his face.'],
  esther: ['Your handwriting, very small, at the edge of a chart. It was not meant for anybody. Across the hall somebody has looked up.', 'One line. You wrote it standing up, and went on to the next bed.'],
  david: ['You know the scratch on its side. You gave it a new wire, and left it at a door. Across the hall somebody has looked up.', 'It is playing, very low. You did not ring, so you never knew that somebody had turned it up.'],
  ibrahim: ['The spare one. It was on your own ring until that evening. Across the hall somebody has looked up.', 'It has been worn smooth in somebody’s pocket. You had wondered about that, and never asked.'],
  ben: ['You had it under your coat the whole way. It was you who got wet. Across the hall somebody has looked up.', 'There is no pencil mark in it anywhere. You gave it as it was.'],
  julia: ['It has just been poured. You always put it down in the middle of a story. Across the hall somebody has looked up.', 'It stays cold in your hand. You were so sure that nobody had seen.'],
  olga: ['The worn side is turned in. You sat up late over these seams. Across the hall somebody has looked up.', 'It would fit a child of eight. You said it was new, and nobody argued.'],
  rosa: ['It is a horse. You hung it where a child coming in would see it first. Across the hall somebody has looked up.', 'One leg is longer than the others. You asked after that horse for years, and you meant it.'],
}
const WHOSE = {
  ana: ['An evening at the sink, seen from the chair behind you. You can leave it at any moment.', 'An evening on her porch, with the light on. You can leave it at any moment.', 'An evening on the landing, heard from behind his door. You can leave it at any moment.'],
  peter: ['Nine minutes, as they were on the other side of the desk. You can leave it at any moment.', 'A Sunday, seen from his pillow. You can leave it at any moment.', 'One question of yours, as she heard it. You can leave it at any moment.'],
  tomas: ['One of your waltzes, from down on the dance floor. You can leave it at any moment.', 'The morning after, on her side of the door. You can leave it at any moment.', 'Something you were only trying out, as it sounded from the stairs. You can leave it at any moment.'],
  samuel: ['Three in the morning on the ward, from the bed by the door. You can leave it at any moment.', 'Your lunch hour, from the other end of the bench. You can leave it at any moment.', 'Number five, from his side of the table. You can leave it at any moment.'],
  nina: ['A morning at the clinic, in the seat next to the one she kept for you. You can leave it at any moment.', 'One of your visits, from behind drawn curtains. You can leave it at any moment.', 'An office party, for somebody who knew nobody there. You can leave it at any moment.'],
  esther: ['A night on the ward, by ear. You can leave it at any moment.', 'You and your eraser, as somebody newer saw you. You can leave it at any moment.', 'Your garden, from over the hedge. You can leave it at any moment.'],
  david: ['A meeting, for the one who expected to be blamed in it. You can leave it at any moment.', 'The first of the month, at your mother’s table. You can leave it at any moment.', 'A small green light, as it looked from another kitchen. You can leave it at any moment.'],
  ibrahim: ['Your courtroom, from down where one stands up to answer. You can leave it at any moment.', 'A windy day, for a boy of nine. You can leave it at any moment.', 'The letter you did post, where it arrived. You can leave it at any moment.'],
  ben: ['A board that creaked, heard from the bed. You can leave it at any moment.', 'Your study, for somebody who had come to ask you something. You can leave it at any moment.', 'A morning at the fence, from the other end of the plank. You can leave it at any moment.'],
  julia: ['One of your dinners, from a chair half way down the table. You can leave it at any moment.', 'A waiting room, for the one who was holding your bag. You can leave it at any moment.', 'An envelope of yours, on the day it came. You can leave it at any moment.'],
  olga: ['Two knocks, from the inside of the door. You can leave it at any moment.', 'The telephone, at the other end. You can leave it at any moment.', 'A game of Ludo, as the child saw it. You can leave it at any moment.'],
  rosa: ['A knock at a new door, from among the boxes. You can leave it at any moment.', 'The garden, for those who kept asking. You can leave it at any moment.', 'Your letters, where they are kept. You can leave it at any moment.'],
}
const KIND = {
  ana: ['bread', 'The end of a loaf', '“She said she liked the crust. We were four, and there was one loaf. I was grown up before I noticed that nobody likes the crust.”'],
  peter: ['cup', 'A cup from the lobby', '“Eleven at night, and he came down forty floors with a cup of tea. ‘You looked cold,’ he said, and went back up. I was cold. I had been cold since October.”'],
  tomas: ['paper', 'A ticket for the last tram', '“The last tram had gone. He had played since noon, and he walked me home across the whole town, at the pace of the cake.”'],
  samuel: ['cloth', 'A floor cloth', '“Four times he washed that corridor. It was clean the first time. I could hear the bucket, so I knew that somebody was there.”'],
  nina: ['coat', 'A coat with a name in it', '“She found it under eleven others, and ran down six flights after me. My wife’s letter was in the pocket. She never asked why a man would cry about a coat.”'],
  esther: ['paper', 'A line in a margin', '“‘Likes the curtain a little open.’ Nobody had asked me in a year what I liked. She had not asked, either. She had noticed.”'],
  david: ['radio', 'A small radio', '“It stopped the week my husband did. The boy from upstairs took it away on Friday. On Saturday it stood outside my door, playing. He never rang. I would have made him cake.”'],
  ibrahim: ['keys', 'A spare key', '“He gave me a key, and asked me nothing. Then he stood about in the hall for a while, so that I would not notice how much he wanted to. I slept there eleven nights. I slept through all of them.”'],
  ben: ['book', 'A dry book', '“He brought me a book, in the worst week of my life, through the rain. I never read it. But he was wet to the skin, and the book was dry.”'],
  julia: ['lemonade', 'A glass of lemonade', '“Nobody ever said a word about it. The lemonade just happened to be beside my plate. Eleven years of dinners, and it always just happened to be there.”'],
  olga: ['coat', 'A coat, cut down', '“It had been hers, and before that it was a blanket. She turned the worn side in, and told me it was new. I knew. I was the warmest child on the stairs.”'],
  rosa: ['drawing', 'A drawing, at eye level', '“It was the worst one of all. A horse, I said. She hung it where everybody could see it, and she asked after that horse for years.”'],
}
function hall(person, seen, enter, take) {
  person.looked = Math.max(person.looked ?? 0, seen.size) // they are seen again at the steps, in the evening
  const life = lifeFor(person),
    [make, label, text] = KIND[life.id],
    his = /^(samuel|nina|esther|ibrahim|ben|julia|rosa)$/.test(life.id),
    teller = his ? 'Someone who has not forgotten' : 'Someone who remembers',
    again = !/^(ana|peter|ben|olga)$/.test(life.id) && KNOWN[life.id] // for the others it is the same person who then sits at the table
  return {
    gated: true, place: 'The house of evenings', tempo: 'still', kind: 'yard', form: 'alcoves', shape: { seen, tints: GLOW[life.id] }, size: [9, 6, 3.2], wall: 0x6f6257, sky: 'night', view: 'water', air: 0.8, light: [0xffc88c, 0.6], sound: ['room', 'clock'],
    props: [...SPOTS.map(([x, z]) => ['plinth', x, z, 0]), ['bench', -3.5, 1.6, 1.57], ['bedside', 1.4, 2.3, 3.14]],
    things: [
      ...(seen.size ? [] : [{ id: 'kind', first: true, make, at: [1.4, 0.72, 2.25], ...(/radio|drawing/.test(make) && { turn: [0, PI, 0] }), label, text: FOUND[life.id][0], mend: { act: { label: 'Hold it for a while', text: FOUND[life.id][1], did: 'kind', sends: [[teller, -0.5, 0.75, 1]] }, leave: { label: 'Put it back' } } }]),
      ...SPOTS.map(([x, z], i) => {
        const m = memory(person, i), been = seen.has(i), { make, worn, drawn } = token(person, i)
        return {
          id: 'm' + i, make, worn, drawn, at: [x, 0.765, z + 0.06], label: m.place,
          text: been ? 'It is lighter now than when you came. You could take it with you. It stays here as well.' : WHOSE[life.id][i],
          mend: been
            ? { act: { get label() { return person.carried === i ? 'Put it back' : 'Take it with you' }, go: () => take(i) }, leave: { label: 'Go in again', text: '', go: () => enter(i) } }
            : { act: { label: 'Go in', go: () => enter(i) }, leave: { label: 'Leave it be' } },
        }
      }),
    ],
    // Whoever received it tells it. They are there in the half dark, and come over once it has been picked up.
    people: seen.size ? [] : [{ name: teller, at: [-2.75, 2.3], face: 2.2, pose: 'stand', needs: 'kind', voice: again?.name, look: again ? again.look : his ? linen('Male_Adult_10', 'efe9dc', 'a9927a', '', OLD) : linen('Female_Adult_09', 'f3ecdf', 'c3a6a0', '', OLD), line: text }],
    spawn: [0.2, 1.7, 0], door: [4.4, 1.0],
    // A pause between looking and going on.
    ...(seen.size && { passing: { seat: [-3.5, 1.6, 1.57], lines: ['You sit down. The lamps burn quietly, each at its own table.', 'Nobody asks what you saw.'] } }),
    open: seen.size ? (seen.size > 2 ? 'The hall is warm. There is nothing more you have to look at.' : 'The hall is warmer than it was. There is a bench, if you would like to sit for a while.') : 'It is dark in here, and calm. Lia has stayed on the step. Nobody else will see.',
  }
}

// ---------- the table under the trees ----------
// Whoever is known here is known by something their hands do. Others are neighbours.
// Someone at the table knows each of them: one of their own whom the story places among the dead, or someone they were once
// kind to and forgot. That kindness has been told in the house of evenings (KIND), by whoever received it.
const KNOWN = {
  ana: { name: 'Your mother', look: linen('Female_Adult_14', 'f3e9d8', 'cfa98f', '8f5f4a', OLD), sign: 'A woman turns a cup, so that the chip faces away from the guest. You know those hands before you know her face.', line: 'Standing up again, were you? Sit. I kept you the crust.' },
  peter: { name: 'Your father', look: linen('Male_Adult_05', 'eef0ee', 'a8b6bf', '', OLD), sign: 'A man holds his wrist to his ear, listens, and is satisfied. You know what he hears. It is four minutes fast.', line: 'You’re early. So am I. We have time, then.' },
  tomas: { name: 'The woman with the cake', look: linen('Female_Adult_14', 'f4ecdf', 'd3b7c4', '', OLD), sign: 'A woman is carrying a plate in both hands, quite level, as if it were a long way home. You know that walk. You were beside it.', line: 'You never got a piece, did you? I thought about that for thirty years. Sit.' },
  samuel: { name: 'Ellis', look: linen('Male_Adult_10', 'eceee8', '9fb3a4', '', OLD), sign: 'A man draws two fingers to and fro along the table, as slowly as a mop goes. When you stop, he stops.', line: 'Nobody ever had so clean a corridor. Sit down, Samuel. Tonight I do the talking.' },
  nina: { name: 'The man with the coat', look: linen('Male_Adult_02', 'f1ede4', '7f8fa6', '', { years: 0.7, silver: 0.6 }), sign: 'A man has hung a coat over the back of his chair, and pats its pocket twice, to be sure. You once ran down six flights with that coat.', line: 'It is still in there. Would you like to hear it some time? It isn’t even sad.' },
  esther: { name: 'Mr Aldous', look: linen('Male_Adult_05', 'eef0f3', 'b0a9c4', '', OLD), sign: 'A man turns the cushion on his chair over. Then he turns it again, and pats the empty chair beside him.', line: 'It was light when I looked up. I never thanked you for the light. Sit, nurse.' },
  david: { name: 'Mrs Lindon', look: linen('Female_Adult_14', 'f2ece0', 'a9bfae', '', OLD), sign: 'A woman turns a small knob in the air until she has it just right, and begins to sway. You know which station that was.', line: 'It never stopped again, you know. I did. It didn’t.' },
  ibrahim: { name: 'The guest', look: linen('Male_Adult_08', 'f0eee6', 'b98f6a', '', { years: 0.8, silver: 0.5 }), sign: 'A man lays a key beside an empty plate, and squares it with the edge, the way you would. You gave it to him one winter, and never asked for it back.', line: 'I meant to post it. Then I thought, no. I’ll bring it.' },
  ben: { name: 'Your father', look: linen('Male_Adult_02', 'efece0', '8fa07a', '', OLD), sign: 'A man runs his hand along the edge of the table, the way one feels a fence for the loose board. He looks up as if somebody had said good news.', line: 'There you are. Did you find it, whatever it is? Eat something.' },
  julia: { name: 'Anton', look: linen('Male_Adult_05', 'f1eee8', 'c9b56f', '', { years: 0.8, silver: 0.7 }), sign: 'A man moves a jug a hand’s width, so that it happens to stand beside an empty plate. He does not look up. He is smiling at the salt.', line: 'No, no. It just happens to be there.' },
  olga: { name: 'Your husband', look: linen('Male_Adult_02', 'edf0f0', '93a7b8', '', OLD), sign: 'Someone is whistling, out of tune, and stops at the place where he always stopped. You have put your hand to your hair.', line: 'Don’t look at me like that. I kept you the chair with the good light.' },
  rosa: { name: 'Emil', look: linen('Male_Adult_03', 'f2eee2', 'b5c78f', '', { years: 0.8, silver: 0.6 }), sign: 'A man is drawing on the tablecloth with a crust. It is meant to be a horse. You would know that horse anywhere.', line: 'She is doing very well, thank you. She eats.' },
}
// What each of them always did for others is done for them here. The hands start, and are not needed.
const DRINK = { moves: [[1.4, 'eye', 0, 0, 0.35], [3.2, 'eye', 0, 0, 0.7], [4.4, 'eye', 0, 0, 0.35], [6, 0.36, 0.8, -0.44]] },
  TAKEN = { moves: [[0.8, 0.62, 0.95, -0.4], [2, 0.62, 0.95, -0.42], [3.8, 0.55, 0.8, -0.86]], brings: { make: 'supper', moves: [[3.2, 0.9, 0.95, -1.1], [5.2, 0.12, 0.8, -0.44]] } }
const SERVED = {
  ana: ['stack', 'Clear the plates', 'Your hands go to the plates. Someone takes them from you, and sets one down in front of you. It is full.'],
  peter: ['paper', 'Look for the bill', 'You turn the paper over, to see what this will cost, and who is to be thanked. On the back somebody has written: “Pass the salt.”'],
  tomas: ['paper', 'Look at the set list', 'You look for what comes next. There is nothing on the page. Under the trees somebody has begun to play, not very well, so that you can listen.'],
  samuel: ['cloth', 'Wipe the table', 'You have the cloth in your hand already. Two people lift their cups for you, out of habit, and then a third takes the cloth away. “You sit,” she says. “You never sit.”'],
  nina: ['cup', 'Raise your cup', 'You raise it, and take a breath for something funny. Nobody is waiting for it. “How are you?” somebody asks, and does not look away.'],
  esther: ['cup', 'See who needs tea', 'You lift the pot to see who has none. It is you. The cup in front of you is hot, and two people are looking to see that you drink it.'],
  david: ['cloth', 'Steady the table', 'One leg is short. Your hand is already under the edge, with a folded cloth. “Leave it,” somebody says. “We like to feel it when someone leans.”'],
  ibrahim: ['book', 'Ask for quiet', 'You sit down, and wait for it to go quiet. It does not. Someone goes on about a goat, with their mouth full, and hands you the bread.'],
  ben: ['book', 'Look it up', 'The pages are empty. Someone has been pressing flowers in it. You are given a loaf, and a knife, and nobody asks what you have read.'],
  julia: ['cup', 'Fill the silence', 'It goes quiet. You lift your glass, and have nothing ready. The quiet goes on for a while. It turns out to be people eating.'],
  olga: ['stack', 'Lay your own place', 'You reach for a plate, to lay for one. It is laid. “Have you eaten?” a voice asks behind you, and this time it is not the television.'],
  rosa: ['paper', 'Turn the page over', 'You feel in your apron for a pencil, to draw the door. At the bottom of the page there is one already. Somebody has drawn it wide open, and very crooked.'],
}
/** What the small choice of that day was about. It has been thought of here too, whichever way it went. */
function touched(person) {
  const { second, scenes } = lifeFor(person), it = second && scenes[second.at[0]].things.find((x) => x.id === second.at[1])
  return it && !['tv', 'mobile', 'plaque', 'phone', 'guitar'].includes(it.make) && { make: it.make, worn: it.worn, label: it.label, drawn: drawn(it), text: 'Somebody has been keeping this for you. It has been moved twice today, to make room for the salt, and both times it has come back to your place.' }
}
function table(person) {
  const known = KNOWN[idOf(person)] ?? KNOWN.ana,
    served = SERVED[idOf(person)] ?? SERVED.ana,
    small = idOf(person) !== 'ana' && person.picked && touched(person),
    carried = token(person, person.carried),
    same = (label) => carried?.label === label // carried here, it is not also waiting
  return {
    gated: true, place: 'A table under the trees', tempo: 'still', kind: 'yard', form: 'grove', size: [11, 9, 4], floor: 'turf', wall: 0xb9ad98, sky: 'day', into: 'dusk', view: 'water', light: [0xffe2b8, 2.8], sound: ['birds', 'wind', 'waves'],
    props: [['table', -0.72, -0.6, 0], ['table', 0.72, -0.6, 0], ['seat', -1.2, -1.5, 0], ['seat', 0.9, -1.5, 0], ['seat', -2.1, -0.6, 1.57], ['seat', 0.1, 0.35, 3.14], ['seat', 2.15, -0.6, -1.57], ['seat', -0.98, 0.35, 3.14], ['pots', 3.6, -1.6, 0]],
    things: [
      { id: 'place', make: 'dish', at: [1.36, 0.8, -0.28], label: 'One plate too many', text: 'You count the plates, and then the people. There is one plate too many, and beside you a chair is free.', mend: { act: { label: 'Lay the place', text: 'You set the plate before the empty chair, and somebody passes a cup along. You do not ask who it is for. ' + (LAID[idOf(person)] ?? LAID.ana), did: 'laid', moves: [[0.9, 1.0, 1.0, -0.1], [2.6, -0.98, 0.8, -0.28]], stirs: [['Jo', 2.6]] }, leave: { label: 'Leave it on the pile' } } },
      { id: 'served', make: served[0], at: [0.62, 0.8, -0.42], label: served[1], text: served[2], ...(served[0] === 'cup' ? DRINK : TAKEN) },
      { id: 'loaf', make: 'bread', at: [-1.35, 0.8, -0.62], label: 'The bread', text: 'It goes from hand to hand, the long way round. Everybody tears off a piece, and nobody measures it. The last piece is in front of you.', moves: [[1.2, -1.75, 0.98, -0.6], [2.4, -1.75, 0.95, -0.6], [3.6, -1.2, 0.98, -1.05], [4.8, -1.2, 0.95, -1.05], [6.4, 0.9, 0.98, -1.05], [7.6, 0.9, 0.95, -1.05], [9, -0.18, 0.8, -0.6]], stirs: [['Jo', 2], ['Teo', 4.4], [known.name, 7.2]] },
      ...(person.picked && idOf(person) === 'ana' && !same('The blue cup') ? [{ id: 'cup', make: 'cup', at: [0.34, 0.8, -0.38], label: 'The blue cup', text: person.picked === 'act' ? 'The blue cup. You gave it away, one evening. It has been washed, and filled, and put at your place.' : 'The blue cup. You had it standing up, one evening. Here there is a chair behind it.' }] : []),
      ...(small && !same(small.label) ? [{ id: 'small', ...small, at: [0.34, 0.8, -0.4] }] : []),
      ...(carried ? [{ id: 'carried', ...carried, at: [-0.42, 0.8, -0.3], label: carried.label, text: 'You put down what you brought with you, among the plates. Nobody asks. Somebody moves a cup to make room for it.', moves: [[1, 'eye', 0, 0, 0.2], [2.6, 'eye', 0, 0, 0.2], [4.2, -0.34, 0.8, -0.36]], stirs: [['Teo', 4]] }] : []),
    ],
    people: [
      // The first is whom one faces on sitting down.
      { name: known.name, at: [0.9, -1.5], face: 0, pose: 'sit', look: { ...known.look, manner: { rise: 'meet' } }, line: known.line },
      { name: 'Jo', at: [-2.1, -0.6], face: 1.57, pose: 'sit', look: JO, line: 'We laid one more than we counted. We always do.' },
      { name: 'Teo', at: [-1.2, -1.5], face: 0, pose: 'sit', look: TEO, line: 'Pass that along, would you? No, stay there. I can reach.' },
      { name: 'Noor', at: [2.15, -0.6], face: -1.57, pose: 'sit', look: NOOR, line: 'You are not late. Nobody here has ever been late.' },
    ],
    company: true,
    spawn: [1.6, 3.6, 0.35], door: [7.6, 2.4],
    open: known.sign,
    passing: { turns: 1.5, seat: [0.1, 0.35, 3.14], lines: ['You sit down. The bread comes round. The talk goes on where it was.', 'For a while there is only cutlery, and birds.'] },
  }
}

// ---------- what the hands do ----------
// The question that nobody answered in time, in each of the lives, put to them now by somebody else.
const ASKS = {
  ana: ['Do you have a minute?', 'You have.'],
  peter: ['Did somebody send you, or did you come yourself?', '“I came myself,” you say. It is a good thing to be able to say.'],
  tomas: ['Do you know any songs?', 'You know one. You hum it from the beginning, quite softly.'],
  samuel: ['Would you sit a minute? You don’t have to say anything.', 'You are sitting already.'],
  nina: ['Will you sit with me, if you can?', '“I can,” you say. When they look up, you are there.'],
  esther: ['Does somebody stay up here, at night?', '“Yes,” you say. “Tonight it’s me.”'],
  david: ['Is anyone still up?', '“I’m here,” you say. It takes no time at all.'],
  ibrahim: ['Aren’t you going to ask me anything?', '“Only if you want to be asked,” you say, and you wait for the answer.'],
  ben: ['There is something I haven’t dared to listen to. Would you stay while I do?', '“Yes,” you say. You know about that. With you it was eleven days.'],
  julia: ['Can I tell you something that isn’t funny?', '“Please,” you say. Nothing else comes to your lips.'],
  olga: ['Have you eaten?', 'You laugh, for the first time today. “Have you?” you say.'],
  rosa: ['Is that door over there always open?', '“Always,” you say. “I’ll walk over with you, when you like.”'],
}
function bench(person) {
  const carried = token(person, person.carried)
  return {
    gated: true, place: 'The bench by the path', tempo: 'still', kind: 'yard', form: 'way', size: [14, 6, 4], floor: 'turf', wall: 0xc6bda9, sky: 'day', into: 'dusk', view: 'water', light: [0xffc290, 2.4], sound: ['wind', 'waves'],
    props: [['bench', 0, -1, 0], ['pots', 2.3, -1.6, 0]],
    things: [
      { id: 'cup', make: 'cup', at: [0.12, 0.55, -1], label: 'A full cup', text: 'It is full to the brim, and has gone cold. Nobody has touched it. You turn the handle toward them.', moves: [[1, 0.12, 0.62, -0.9], [2.4, 0.3, 0.55, -0.86]], stirs: [['The newcomer', 2.6]] },
      ...(carried ? [{ id: 'carried', ...carried, at: [-0.12, 0.55, -0.98], label: carried.label, text: 'You put down what you brought, between the two of you. They look at it for a long time, and breathe out.', moves: [[1, 'eye', 0, 0, 0.2], [2.4, 'eye', 0, 0, 0.2], [4, 0.0, 0.55, -0.84]], stirs: [['The newcomer', 4.6]] }] : []),
    ],
    people: [{ name: 'The newcomer', at: [0.5, -1], face: 0, pose: 'sit', look: at(fresh(person), [-0.1, 0.5, -0.9], [[/./, 'lean'], [/\?/, 'give'], [/look up/, 'heart']]), smile: 0.05, line: '(They look up, begin a sentence, and look back at the cup.)' }],
    spawn: [-3.4, 2.4, -0.75], door: [7.2, 1.9],
    open: 'Someone is sitting on the bench by the path, with a cup they have not touched. You know this kind of quiet.',
    passing: {
      seat: [-0.5, -1, 0], did: 'wish', turns: true,
      lines: ['You sit down, and leave everything else where it is.', carried ? 'You wait. It is not difficult. You have sat in the other chair.' : 'You wait. It is not difficult.', ['The newcomer', ASKS[idOf(person)][0]], ASKS[idOf(person)][1]],
    },
  }
}

// ---------- the quiet room ----------
// Nobody here speaks, and nothing is asked. Open hands are answered with open hands, and then one of them makes a small gesture that belongs to the life one has lived (ANSWER in traces.js).
const WEIGHED = {
  ana: 'You look round for something to clear away. There is only the water, and the light on it.',
  peter: 'You have the figures ready, in case. Nobody has brought a pen.',
  tomas: 'You listen for the beat, to know when to come in. There isn’t one. You are already in.',
  samuel: 'The floor is very clean. You look for whoever did it, to nod to them.',
  nina: 'You feel for your telephone, to have something to hold. After a while your hand comes back by itself.',
  esther: 'You count how everyone is breathing. Everyone is. You can stop.',
  david: 'You have had the sentence ready since March. It is shorter than you remember.',
  ibrahim: 'You look for the high chair. There is none. From one of the others you can see every face.',
  ben: 'There must be a right way to sit here. You sit the way you are sitting.',
  julia: 'A quiet comes in. You let it find itself a seat.',
  olga: 'Nobody has left anything on. You hear your own breath, and then the others’.',
  rosa: 'You look for the door, to see that it is open. It has no door. It was built that way.',
}
function round(person) {
  const life = lifeFor(person) ?? lifeFor({ life: 'ana' }), carried = token(person, person.carried) ?? kept(person), seat = (n) => { const a = PI + ((n - 4) / 9) * 2 * PI; return [3.15 * Math.sin(a), 3.15 * Math.cos(a), a + PI] },
    sits = (n, name, look, line, by) => { const [x, z, face] = seat(n); return { name, at: [x, z], face, pose: 'sit', look, line, shifts: by && [by * Math.cos(face), -by * Math.sin(face)] } }
  return {
    gated: true, place: 'The quiet room', tempo: 'still', kind: 'yard', form: 'ring', size: [10, 10, 4], wall: 0xe9dcc6, sky: 'day', view: 'water', sun: [2.6, 13, 3.2], air: 0.85, light: [0xffe6c0, 3.2], sound: ['waves'],
    props: [],
    things: [
      { id: 'basin', make: 'cloth', at: [0.72, 0.81, 7.32], label: 'Water at the door', text: 'You stop here for a moment, because one does. The water is cold, and very clear. ' + WASHED[life.id], did: 'wash' },
      { id: 'bell', make: 'bowl', at: [1.28, 0.09, 1.22], label: 'A bronze bowl', text: 'It is as wide as two hands. A small piece of wood lies in it.', mend: { act: { label: 'Strike it once', text: 'It rings for a long time. They all close their eyes until it has gone, and so do you. ' + HUSH[life.id], did: 'hush', hush: true }, leave: { label: 'Let it be' } } },
      { id: 'tree', make: 'leaf', at: [-2.45, 0.31, 8.2], label: 'The oldest tree here', text: 'It is older than the round house. At the height of a hand the bark is quite smooth. A great many people have stopped here on their way in.', mend: { act: { label: 'Lean your back against it', text: 'You lean back, and it takes your weight. High up it is moving a little. Down here it does not move at all. A leaf comes down, and stays on your shoulder.', did: 'leaned', stand: [-2.75, 7.35, -2.5, 0.28] }, leave: { label: 'Walk on' } } },
      ...(carried ? [{ id: 'carried', make: carried.make, worn: carried.worn, drawn: carried.drawn, label: carried.label, at: [0.7, 0.81, 6.62], text: 'You have brought it this far. You could keep it by you. There is room for it by the water, too.', mend: { act: { label: 'Set it by the water', text: 'It stands at the edge, in the light. Nobody asks what it is. It can be seen from every seat.', to: [0, 0.09, 1.76], did: 0.55 }, leave: { label: 'Keep it by you' } } }] : []),
    ],
    people: [
      sits(1, 'Someone with grey hair', linen('Female_Adult_09', 'f5efe2', 'c9c2d8', '', OLD), '(She moves over a little, although there is room.)', -0.16),
      sits(8, 'Someone very old', linen('Male_Adult_12', 'f3ecdc', 'c8ab86', '', OLD), '(He looks at you the way one looks at a view.)'),
      sits(6, 'Someone young', linen('Female_Adult_11', 'f2f1ea', 'b4cfd0', '', { manner: { waits: '(They have been trying not to laugh about something. They give up, and their shoulders shake.)', says: [[/trying not/, 'down'], [/give up/, 'face'], [/give up/, 'glad'], [/shoulders/, 'sigh']] } }), '(They have been trying not to laugh about something. They give up, and their shoulders shake.)'),
    ],
    spawn: [0, 6.7, 0], door: [0, 7.6],
    open: 'A round room, open at the top. There is water in the middle, and light on the water. Every seat is the same height, and one is free.',
    passing: {
      seat: [0, -3.15, 0],
      get lines() { return ['You sit down. Nobody is waiting for you to say anything.', ...(person.leaned ? ['There is still a leaf on your shoulder. The very old man has seen it, and he looks pleased.'] : []), WEIGHED[idOf(person)] ?? WEIGHED.ana] },
      act: { label: 'Open your hands', hands: 'open', text: 'You open your hands. One after another, so do they. There is nothing in anybody’s. The light has come across the water to you.', did: 1, shows: ['They open their hands.', [[/open/, 'give', null, 'both']]], answers: ['Someone with grey hair', ...ANSWER[life.id]] },
    },
  }
}

// ---------- the steps, at dusk ----------
// Where the far music and the blue petals of the first morning came from. Now one is among those who send them.
const EVENING = {
  ana: 'Somebody once asked whether you had a minute. You have the whole evening.',
  peter: 'You have not looked at your wrist for quite a while.',
  tomas: 'The tune they are playing has no last bar. Nobody minds. They go round again.',
  samuel: 'Somebody swept these steps this morning. You wonder who. The woman beside you wonders too, and she asks.',
  nina: 'Nobody has said anything funny for quite a while. You stay.',
  esther: 'You never minded the dark, with someone in it. There are a great many people in this one.',
  david: '“I’m here,” you say. It takes no time at all.',
  ibrahim: 'A child is showing you the proper way to hold a lamp. You hold it the child’s way.',
  ben: 'You feel for a pencil, to write this down. Then you look at the water instead.',
  julia: 'It goes quiet. You can hear what is in it.',
  olga: 'Down on the lowest step somebody small is singing, and has got the words wrong. You sing them that way too.',
  rosa: 'Across the water one door after another stands open. You did not have to draw them.',
}
function dusk(person) {
  const known = KNOWN[idOf(person)] ?? KNOWN.ana
  return {
    gated: true, place: 'The steps, at dusk', tempo: 'still', kind: 'yard', form: 'steps', shape: { evenings: GLOW[idOf(person)]?.slice(0, person.looked ?? 0) }, company: true, size: [13, 9, 4], wall: 0xddd0b8, sky: 'dusk', into: 'night', view: 'water', air: 1.5, light: [0x9fb4e8, 1.3], sound: ['waves', 'wind'],
    props: [['pots', 5, 2.2, 0], ['plinth', 1.5, 3.1, 0]],
    things: [
      { id: 'lamp', make: 'lantern', at: [1.5, 0.765, 3.1], label: 'Your lamp', text: person.met ? 'It is the one from the jetty. You would know its weight anywhere. Someone has polished the glass, and missed a corner.' : 'It is lit already. Someone has polished the glass, and missed a corner.', mend: { act: { label: 'Set it with the others', text: 'You set it down among the others. For a moment you can still tell which one is yours.', to: [0.23, 0.465, -1.96], did: 1 }, leave: { label: 'Hold on to it' } } },
      { id: 'before', make: 'handful', at: [1.5, 0.04, -5.45], label: 'A small light, at the edge of the water', text: 'The steps go on down, under the water. Out there are other small lights, each for somebody who came before.', mend: { act: { label: 'Let it go out to them', get text() { return BEFORE[idOf(person)] ?? BEFORE.ana }, did: 'before', gone: true, stand: [1.5, -3.5, 0] }, leave: { label: 'Leave it here' } } },
    ],
    people: [
      { name: known.name, at: [-1.62, 0.42], face: PI + 0.5, pose: 'sit', look: at(known.look, [0.2, 0.45, -2]), line: '(They move over, so that you have the place with the view.)', shifts: [-0.3, 0] },
      { name: 'The newcomer', at: [1.5, -0.95], face: -2.4, pose: 'stand', look: at(fresh(person), [1.5, 0.05, -4.7], [[/by myself/, 'heart'], [/show somebody/, 'show', [0.6, 1, 5]], [/show somebody/, 'glad']]), smile: 0.6, line: 'I found the steps by myself. I think I could show somebody.' },
      { name: 'Noor', at: [1.8, 0.33], face: PI - 0.56, pose: 'sit', look: at(NOOR, [0.2, 0.45, -2], [[/every evening/, 'show', [0.2, 0.45, -2]], [/who began/, 'lean']]), line: 'We do this every evening. Nobody remembers who began.' },
      { name: 'Jo', at: [-2.05, -2.2], face: 1.3, pose: 'stand', look: at(JO, [-1.1, 0.4, -2.3], [[/smokes/, 'show', [-1.1, 0.4, -2.3]], [/spoken to it/, 'wry'], [/It smokes\.$/, 'nod']]), line: 'Mine smokes. I have spoken to it. It smokes.' },
      { name: 'Lia', at: [2.3, -2.5], face: -1.5, pose: 'stand', look: at({ ...LIA, evening: true }, [0.9, 0.45, -2.3], [[/found it/, 'clasp'], [/wherever/, 'show', [0.2, 0.45, -2]]]), line: 'You found it. Put it wherever there is room.' },
      // The two from the landing.
      ...(person.waited ? [
        { name: 'Someone with a book', at: [-3.3, 1.5], face: 0.8, pose: 'stand', look: at(linen('Male_Adult_12', 'f0ece2', '9db4b0', '', OLD), null, [[/before I did/, 'give'], [/about you/, 'glad']]), line: 'Here she is. You saw the boat before I did. I have told her about you.' },
        { name: 'Someone with one glove', at: [-3.85, 2.1], face: 0.9, pose: 'stand', look: at(linen('Female_Adult_15', 'f3efe6', 'd9a9a0', '', OLD), null, [[/sat with him/, 'heart'], [/read me/, 'fond']]), line: 'So it was you who sat with him. He has read me the page. He was right to stay on it.' },
      ] : [
        { name: 'Someone with a book', at: [-3.3, 1.5], face: 2.3, pose: 'stand', look: at(linen('Male_Adult_12', 'f0ece2', '9db4b0', '', OLD), [-2.75, 1.45, 2.0], [[/She is here/, 'show', [-2.75, 1.3, 2.0]], [/other glove/, 'wry']]), line: 'She is here. She has brought everything, except the other glove.' },
        { name: 'Someone with one glove', at: [-2.75, 2.0], face: 2.6, pose: 'stand', look: at(linen('Female_Adult_15', 'f3efe6', 'd9a9a0', '', OLD), [-3.3, 1.55, 1.5], [[/not turned a page/, 'heart'], [/all evening/, 'fond']]), line: 'He has not turned a page all evening.' },
      ]),
    ],
    spawn: [0.6, 5.2, 0.05], door: [0, 6.9],
    open: 'The day is over, and people are coming down to the water with their lamps. There is a gap in the ring of lights. It is about as wide as one lamp.',
    passing: {
      seat: [-0.85, 0.72, 2.96], did: 1, ahead: true, turns: 1.4,
      lines: ['You sit down on the step. The lamps grow together, until there is only one light.', 'Small blue petals come down out of it, and melt where they touch the water.', 'In a white house across the garden somebody is just waking. They will think the music is a long way off.', ...(person.looked ? [LOOKED[person.looked - 1]] : []), EVENING[idOf(person)] ?? EVENING.ana],
    },
  }
}

// The evenings one went back to are out there too.
const LOOKED = [
  'One of the lights on the water you know. It is the evening that you went back to.',
  'Two of the lights on the water keep close together. You know them. They are the evenings that you went back to.',
  'Three of the lights on the water keep close together. You know them. They are your three evenings.',
]
// A light for someone who came before: set on the water, where the others already are.
const BEFORE = {
  ana: 'For the woman who first said that she liked the crust, and for whoever said it to her.',
  peter: 'For whoever wound the watch before your father did.',
  tomas: 'For whoever sang it first, and did not write it down.',
  samuel: 'For those who swept here when it was only earth.',
  nina: 'For an aunt who was quiet at every party. You had forgotten that you noticed.',
  esther: 'For the one who sat up with the one who sat up with you.',
  david: 'For everyone who wrote a letter and kept it in a drawer.',
  ibrahim: 'For the teacher of your teacher. You were told his name once.',
  ben: 'For whoever planted the hedge, and never saw it grow so tall.',
  julia: 'For the first of your family who made the others laugh on a bad day.',
  olga: 'For the four women whose bread you make, without a recipe.',
  rosa: 'For somebody who walked a long way, so that you could have a door.',
}
// ---------- a home in the garden ----------
// The window that was lit on waking. Someone has kept it aired. What was brought along stands on its shelf.
const ROOM = {
  ana: 'There are two chairs at the table. You try them both. Nobody comes to say that you are in the way.',
  peter: 'There is no brass plate by the door. You look for it, and then you are glad.',
  tomas: 'The room answers when you hum. Somebody has thought about where the walls should go.',
  samuel: 'You look for a broom. There is one, with a ribbon on it, and a note: “Not before Thursday.”',
  nina: 'It is quiet here, and it is not empty. You take off your coat, and hang it up.',
  esther: 'The bed is by the window, and the window is open a hand’s width. Someone has read your margins.',
  david: 'One cup, one chair, one more chair. You move the second one nearer.',
  ibrahim: 'The table is round. You walk about it once, looking for the head of it.',
  ben: 'There is one shelf, and it has room on it. You find that you do not mind.',
  julia: 'You say something funny to the empty room. It is funny. You leave it there, and look out of the window.',
  olga: 'There is a good light over the chair. Nobody has switched anything on for company.',
  rosa: 'The door is just as you used to draw it. It even hangs a little crooked.',
}
function house(person) {
  const life = lifeFor(person), mine = kept(person),
    shelved = (id, it, x, text, to, laid) => ({ id, make: it.make, ...(/radio|drawing/.test(it.make) && { turn: [0, PI, 0] }), worn: it.worn, drawn: it.drawn, label: it.label, at: [x, 0.95, 2.5], text, mend: { act: { label: 'Give it a place at the table', text: laid, to, did: 'wish' }, leave: { label: 'It is well where it is' } } })
  return {
    gated: true, ...HOUSE, form: 'home', shape: { washed: !!person.washed }, place: 'A house with its lights on', sky: 'day', into: 'dusk', air: 1.4, sun: [-3.4, 4.6, -9], light: [0xffdcb8, 2.3], sound: ['birds', 'room'],
    props: [['table', 0.7, 0.2, 0], ['seat', -0.35, 0.2, 1.57], ['seat', 1.75, 0.2, -1.57], ['bed', -3.0, 1.55, 3.14], ['counter', 2.2, 2.62, 3.14], ['vase', 3.8, 2.3, 0], ['plant', 3.7, -2.3, 0]],
    things: [
      // One kindness that had been forgotten, and what one had by one at the end. Neither is quite as it was.
      shelved('kindness', { make: KIND[life.id][0], label: KIND[life.id][1].replace(', at eye level', '') }, 1.75, HOMED[life.id], [0.35, 0.8, 0.52], 'You carry it over, and move a cup to make room. It looks as if it had always stood there.'),
      ...(mine ? [shelved('mine', mine, 2.45, SETTLED[life.id][person.turn], [0.4, 0.8, -0.12], '“That side,” says Teo, and shifts his elbow. “It gets the sun first.” You put it down in the sun.')] : []),
      { id: 'cup', make: 'cup', at: [0.95, 0.8, 0.45], label: 'Pour for Teo', text: 'You pour for him first, and then for yourself. It is the first cup you have offered to anyone at your own table here.', moves: [[1.4, 1.05, 1.1, 0.3], [3, 1.25, 0.95, 0.24], [4.4, 1.32, 0.8, 0.2]], stirs: [['Teo', 4.6]] },
    ],
    people: [{ name: 'Teo', at: [1.75, 0.2], face: -1.57, pose: 'sit', look: TEO, line: 'I had the house before you. The third step creaks. I left it, because one gets fond of it.' }],
    spawn: [3.4, -1.3, 2.05],
    open: 'The lights are on, and have been for some time. The door gives way before you have found the handle.',
    passing: { seat: [-0.35, 0.2, 1.57], ...(person.washed && { pitch: -0.24 }), did: 'wish', turns: 1.8, lines: ['You sit down at your own table.', ROOM[life.id], ...(person.washed ? ['Your hands are lying in front of you. They are still a little wet from the water at the door, and leave two prints on the wood.'] : []), 'Past the open door goes a fish, a little above the ground. It is square. “Ah,” says Teo. “That will be mine.”', ['Teo', 'Well. I’ll go home, then. It’s two doors down. You can knock, or you can shout.']] },
  }
}

// ---------- the water garden ----------
// What each of them gives to the water of the spring.
const GIVEN = {
  ana: 'It is the warmth of a full kitchen. It runs down on its own, and you do not have to carry it.',
  peter: 'It is the warmth of a hand on a dry wall. It gets to the bottom without a signature.',
  tomas: 'It runs down in three steps, short, short, long. You could hum to that.',
  samuel: 'It is the warmth of a cup for two. There will be nothing to mop up afterwards.',
  nina: 'It is the warmth of somebody’s back, at a fair. It goes a long way for something so old.',
  esther: 'It is the warmth that stays in a hand after a night of holding. It was never used up.',
  david: 'It is the warmth of a radio that has been on all evening. It gets there without a word.',
  ibrahim: 'It is the warmth of a room in which someone was allowed to finish. It takes its time, and you let it.',
  ben: 'It is simply warm. You had underlined that in four books.',
  julia: 'It is the warmth that is left when the guests have gone. You had never noticed how much of it there was.',
  olga: 'It is the warmth of a coat with the worn side turned in. There is plenty left in it.',
  rosa: 'It is the warmth of earth in May. What it meets on the way down is its own affair.',
}
// A place to play. A handful of light becomes what one thinks of, more or less.
// What each of them has to unlearn, so that a thought can come by itself.
const LEARNT = {
  ana: 'You want to help it along. It needs nothing. You keep your hands still, and that is the hard part.',
  peter: 'You begin to say what it is going to be, and stop. You let it say so itself.',
  tomas: 'You count it in, from habit. It comes in late, and you let it.',
  samuel: 'You wait. You have always known how. Nobody had ever told you that it was a skill.',
  nina: 'You do not say anything. It takes all your strength, and then it takes none.',
  esther: 'You have sat beside so many who had to do it by themselves. You do that now.',
  david: 'You look for the mistake, and there is none. It is only not finished yet.',
  ibrahim: 'You do not correct it. Once your hand twitches.',
  ben: 'There is nothing to read about it. You look at your own hands, to see how they do it.',
  julia: 'You leave it a gap, and do not fill the gap.',
  olga: 'It is like knitting in the dark. The hands know how, as long as you don’t ask them.',
  rosa: 'You watch it as one watches a bean. Watching does not make it any quicker.',
}
function garden(person) {
  const [colour, says] = BIRD[idOf(person)]
  return {
    gated: true, place: 'The water garden', tempo: 'still', kind: 'yard', form: 'terraces', shape: { colour }, size: [14, 12, 4], wall: 0xeadfca, sky: 'day', into: 'dusk', view: 'water', light: [0xffe8c4, 3], sound: ['waves', 'birds'],
    props: [['plinth', 2.6, 2.3, 0], ['plinth', 3.7, 1.5, 0], ['plinth', 2.75, 0.7, 0], ['bench', -2.5, -3.7, PI], ['pots', 4.9, 3.4, 0]],
    things: [
      { id: 'spring', make: 'cup', at: [-2.2, 0.76, 2.9], label: 'Drink from the spring', text: 'It is so cold that you laugh. Whatever warmth was in your hand runs down from pool to pool, and you can see how far it gets. ' + (GIVEN[idOf(person)] ?? GIVEN.ana), did: 'water', moves: [[1.2, 'eye', 0, 0, 0.35], [3, 'eye', 0, 0, 0.75], [4.6, 'home']] },
      { id: 'edge', make: 'cloth', at: [0.5, 0.015, -5.15], label: 'Go down to the water', text: 'The steps go down into the lake, wide and pale, as far as one can see them. The towel is for whoever forgets to bring one.', mend: { act: { label: 'Step down into it', text: 'Two steps down, and on the third there is water. The lake comes up over your feet, goes, and comes again. Rings go out from where you stand. ' + (STEPPED[idOf(person)] ?? STEPPED.ana), did: 'feet', stand: [-0.15, -7.0, 0, -0.42] }, leave: { label: 'Stay on the top step' } } },
      { id: 'light1', make: 'handful', at: [2.6, 0.77, 2.3], label: 'A handful of light', text: 'It weighs nothing, and waits. It seems to want to be told something.', mend: { act: { label: 'Think of a bird', text: `You think of a bird. ${says} One wing is shorter. It flies anyway.`, did: 'bird', hands: 'open', gone: true, sees: [2.6, 1.3, 2.3] }, leave: { label: 'Think of nothing' } } },
      { id: 'light2', make: 'handful', at: [3.7, 0.77, 1.5], label: 'Another handful', text: 'This one is quicker. It has been watching you.', mend: { act: { label: 'Think of a boat', text: 'You think of a boat. It comes out as a child would draw it. It goes round the pool twice, finds the steps, and puts out to sea.', did: 'boat', hands: 'open', gone: true, sees: [2.2, 0.3, -2] }, leave: { label: 'Think of nothing' } } },
      { id: 'light3', make: 'handful', at: [2.75, 0.77, 0.7], label: 'A handful, for practising', text: 'Teo lays his flat on his palm, and breathes out. “I always tell it what to be,” he says. “They say one has to let it tell you. You try.”', stirs: [['Teo', 0.8]], mend: { act: { label: 'Try it the way he says', text: `The first one rolls away. You take what is left. ${LEARNT[idOf(person)] ?? LEARNT.ana} It has a stalk, and a dent on one side. It is a pear, and it stays where it is.`, did: 'pear', hands: 'open', gone: true, sees: [2.9, 0.6, 0.9], stirs: [['Teo', 6, 'up']] }, leave: { label: 'Leave him to it' } } },
    ],
    people: [
      { name: 'Teo', at: [1.5, 1.5], face: 0.95, pose: 'stand', open: 'bear', plays: 'pear', look: at(TEO, [2.6, 0.85, 2.3], [[/a pear/, 'shape'], [/rolls away/, 'show', [3.4, 0.1, 0.4]], [/rolls away/, 'wry']]), line: 'I have been trying to make a pear for a week. Everything I make rolls away.' },
      { name: 'Someone young', at: [1.2, -4.2], face: 0.5, pose: 'stand', open: 'bear', plays: 'horse', look: at(linen('Female_Adult_11', 'f2f1ea', 'b4cfd0'), [1.36, 1.06, -3.9]), line: 'Mine was meant to be a horse. We are both quite happy with it.' },
    ],
    spawn: [0.6, 6.4, 0], door: [0, 7.4],
    open: 'Water comes down through three round pools, and people are playing at the edge of it, with nothing in their hands. Then you see that it is not nothing.',
    passing: { seat: [-2.2, -3.7, PI], turns: true, get lines() { return ['You sit down with your back to the pools, and hear them all the better.', 'Somebody’s fish goes by, a little above the water. It is square. Nobody corrects it.', 'You have not been any use to anyone for a whole afternoon.', person.thought ? 'Your bird comes round once more. Then it is off over the wall, as if it knew where you used to live.' : 'Somebody’s lopsided bird comes round once more. Then it flies off over the wall, toward a house with its lights on.'] } },
  }
}

// ---------- a room one used to know ----------
// Somebody who goes on living there, on an ordinary morning some while later. Nothing is asked of them, and they are not
// frightened: a visitor can be glad in the doorway, and go. Always someone the story itself leaves living.
const HOME = { kind: 'room', size: [5.8, 5.2, 2.7], floor: 'parquet', wall: 0xd9cdb8, props: [['sofa', 0, -1.5, 0], ['table', 0, -0.5, 0], ['window', -1.5, -2.6, 0], ['shelf', 2.6, -0.4, -1.57], ['armchair', -1.9, 0.1, 1.3], ['lamp', 1.7, -2.1, 0], ['plant', -2.5, -2.1, 0]], things: [{ at: [0, 0.55, -0.5] }], spawn: [1.3, 1.8, 0.5], door: [2.9, 1.5] }
const VISIT = {
  ana: { from: [-0.45, -0.95], glow: 0.66, with: ['The blue cup'], place: { 'The blue cup': [0.95, 0.8, 0.5] }, look: null, at: [1.3, 0.6], face: -1.57, pose: 'sit', name: 'Mateo', open: 'The kitchen, on a Sunday. The stove is on, and Mateo is sitting down. He is expecting somebody.', does: '(He turns the blue cup, so that the chip faces him, and drinks. He is sitting down.)', near: 'You stand where you always stood. Beside him at the table he has left a gap, about as wide as a chair. He does not seem to have noticed.' },
  peter: { room: HOME, glow: 1.1, with: ['The watch'], place: { 'The watch': [0.35, 0.58, -0.5] }, at: [0.3, -1.45], face: 0, pose: 'sit', name: 'Dana', open: 'Your own living room, on a Sunday, with the curtains open. Dana has come for the watch. She is sitting on your side of the sofa.', does: '(She looks at it for a while. It is four minutes fast. She does not set it right.)', near: 'You stand before the shelves that you always meant to sort. Somebody rings at the door. She calls, “It’s open, push hard!” and laughs, and you do as well.' },
  tomas: { with: ['Your guitar'], at: [-0.4, 0.4], face: 2.9, pose: 'sit', name: 'Lena', open: 'The attic, with the window open. Lena is sitting where the light comes in. The guitar is within reach.', does: '(She hums eight bars, stops, and hums them again. She has changed the last one.)', near: 'You listen from beside the lamp. It is not how you wrote it. You would not have thought of that. You are so glad that she did.' },
  samuel: { glow: 0.66, with: ['Your grandson’s homework'], at: [1, -0.3], face: -1.57, pose: 'sit', name: 'Kofi', open: 'The kitchen table, and Kofi at it. He is doing fractions, so that he can explain them to someone younger.', does: '(He wipes the crumbs into his hand, looks about for the bin, and then eats them.)', near: 'You stand behind the big chair. He writes a seven the way you wrote it, with a bar across. Nobody has told him where he has that from.' },
  nina: { room: 1, from: [-1.35, -0.75], glow: 1.15, with: ['The appointment card', 'A flask of tea'], place: { 'The appointment card': [0.25, 0.55, -0.1], 'A flask of tea': [-0.35, 0.55, -0.15] }, look: { face: 'Female_Adult_01' }, at: [0.2, 1.1], face: PI, pose: 'sit', name: 'A young woman from the office', open: 'Your flat, on a Thursday morning. The curtains are open, and somebody has watered the plant. She is sitting on your sofa with her coat still on.', does: '(She reads the card again, although she knows it. “Thursday at nine.” She is going to sit with your mother.)', near: 'You stand on your own carpet for a minute. She does not check her telephone. Once she looks up, as one does when one has nearly forgotten something nice.' },
  esther: { with: ['A white rose'], look: { face: 'Medical_Female_02' }, at: [1.6, 0.2], face: -1.9, pose: 'stand', name: 'A young nurse', open: 'Your garden, before the early shift. Someone in soft shoes is out among the flowers, and cannot decide which ones to take.', does: '(She looks from one to the next. Whichever it is, she will stand it on the desk, and say nothing.)', near: 'You stand by the white rose. She has seen it, and leaves it where it is. “I know,” she says to nobody.' },
  david: { with: ['The mug'], look: { face: 'Male_Adult_03' }, at: [0.35, -0.55], face: 2.95, pose: 'sit', name: 'Marek', open: 'Your desk, on a Friday. Marek is working at it, with your lamp on. He has left an inch in his cup.', does: '(He types something, stops, and reads it aloud, quite softly: “I’m here.” Then he sends it.)', near: 'You stand by the shelf. Somewhere a telephone lights up. You know how that is, from the other end.' },
  ibrahim: { at: [-0.6, -0.9], face: 3.0, pose: 'stand', name: 'Karim', open: 'The small flat, by the window. Karim is standing there, and is in no hurry.', does: '(He begins to raise his hand, as if he had to ask first. Then he laughs at himself.)', near: 'You stand behind him, and do not interrupt. There is a great deal of sky out there, and you both look at it.' },
  ben: { look: { face: 'Female_Adult_07' }, at: [0.6, 0.4], face: 2.9, pose: 'sit', name: 'The neighbour', open: 'The study, with more wall than you remember. The neighbour has come in to water something, and has sat down for a moment.', does: '(She is watching the light go along the wall. The watering can wait.)', near: 'You stand at the desk. There is nothing on it that needs you. You watch the light with her.' },
  julia: { at: [2, 0.6], face: -2, pose: 'sit', name: 'Marguerite', open: 'Your bedroom, with the window open and the cards in a box. Marguerite is in the armchair, and has taken her shoes off.', does: '(She begins to tell the empty bed about the ferry. She leaves the hat out, notices, and goes back for it.)', near: 'You stand at the foot of the bed. She gets to the end. It is quiet. Neither of you says anything, and she nods, as if that had been the right answer.' },
  olga: { look: { face: 'Female_Child_02' }, at: [0.9, -0.1], face: -2.6, pose: 'stand', name: 'The girl', open: 'By the telephone table, in the morning. The girl from the stairs is here to water the pot. She has let herself in, as arranged.', does: '(She tells the plant what day it is. Then she tells it what there was for supper.)', near: 'You stand by the armchair. She sings something, and has the words wrong. At the place where you would have joined in she stops, and leaves room, and goes on.' },
  rosa: { with: ['Bean flowers in a jar'], at: [0.42, -0.62], face: -2, pose: 'sit', name: 'Your daughter', open: 'The bedside, and the bed made. Your daughter is sitting by it. She has brought the flowers up.', does: '(She tells the empty bed about the beans, and then about the weather. After a while she tells it about a snail.)', near: 'You stand by the window. You could have listened to the part about the snail all day. She has left the door open.' },
}
function visit(person) {
  const life = lifeFor(person), v = VISIT[life.id], room = v.room?.kind ? v.room : life.scenes[v.room ?? life.scenes.length - 1], loved = life.scenes.at(-1).passing.loved, mine = kept(person),
    // One stands where one came in, no nearer than people do who are not expected.
    [sx, sz] = v.from ?? room.spawn, far = Math.hypot(sx - v.at[0], sz - v.at[1]), near = v.from ? 1 : Math.min(1, 1.9 / far), x = v.at[0] + (sx - v.at[0]) * near, z = v.at[1] + (sz - v.at[1]) * near
  // The bird goes round on the far side of them, where one can see it, and clear of the walls.
  const within = (q, wide) => Math.max(-wide / 2 + 0.9, Math.min(wide / 2 - 0.9, q))
  return {
    gated: true, place: 'A room you know', as: room.place, bird: person.thought && [BIRD[life.id][0], within(v.at[0] + 0.9 * (v.at[0] - x) / near / far, room.size[0]), 2.0, within(v.at[1] + 0.9 * (v.at[1] - z) / near / far, room.size[1])], tempo: 'still', kind: room.kind, size: room.size, wall: room.wall, floor: room.floor, view: room.view, home: room.home, props: room.props, sky: 'dawn', glow: v.glow, light: [0xffe0b6, 1.7], sound: ['birds', room.kind === 'room' ? 'room' : 'wind'],
    // What is spoken of stands in the room, and what one brought along was once here too.
    things: [...new Set([...(v.with ?? []), ...(mine ? [mine.label] : [])])].map((label) => {
      const it = room.things.find((t) => t.label === label) ?? life.scenes.flatMap((s) => s.things).find((t) => t.label === label) ?? mine
      // The very thing it was, down to what is written on it. Only what one says of it is new.
      return { ...it, text: person.amended && it.after ? it.after : it.text, after: undefined, way: undefined, when: undefined, did: undefined, key: undefined, undone: undefined, moves: undefined, brings: undefined, stirs: undefined, at: v.place?.[label] ?? (room.things.includes(it) ? it : room.things[0]).at, says: label === mine?.label ? 'There are two of these now. Neither seems to mind.' : 'It has not been moved. There is no dust on it, either.', mend: { act: { label: 'Rest a hand on it', text: label === mine?.label ? 'You leave your hand on it until it is warm. The room takes a breath, the way a room does when a window is opened.' : 'Under your hand it grows a little warmer. Over there somebody looks up, and could not say why.', did: 'wish', stirs: [[v.name, 1.2, 'up']] }, leave: { label: 'Only look' } } }
    }),
    people: [{ name: v.name, at: v.at, face: v.face, pose: v.pose, look: v.look ?? { ...loved?.look, manner: undefined }, smile: 1.2, line: v.does,
      // They do not see who has come in: their eyes are on what they are busy with.
      minds: v.place?.[v.with?.[0]] ?? room.things.find((t) => t.label === v.with?.[0])?.at ?? [v.at[0] + 1.1 * Math.sin(v.face), 1.0, v.at[1] + 1.1 * Math.cos(v.face)] }],
    // Looking in on somebody, one sees them first.
    spawn: [room.spawn[0], room.spawn[1], Math.atan2(room.spawn[0] - v.at[0], room.spawn[1] - v.at[1]), v.pose === 'sit' ? -0.7 * Math.atan(0.5 / Math.hypot(room.spawn[0] - v.at[0], room.spawn[1] - v.at[1])) : -0.05], door: room.door, entry: room.entry,
    open: v.open,
    passing: {
      seat: [x, z, Math.atan2(v.at[0] - x, v.at[1] - z)], stand: true, ahead: true, turns: -1,
      lines: ['You came to look in, and that is all you do. The room is very full of light.', ...(person.thought ? ['Your bird has got here before you. It is going round overhead, and does not make a sound.'] : []), v.near, ...(person.farewell === 'spoke' ? [SAID[life.id]] : person.farewell === 'quiet' ? ['You left the room to them, that day. It has stayed theirs, down to the crumbs.'] : [])],
      hears: person.farewell === 'spoke' ? SAID[life.id] : undefined,
      act: { label: 'Wish them a good day', text: 'You wish it, without a word, as one warms a cup before filling it. The room gets a little lighter. There is some of the wish left over, and you take it with you.', did: 'wish' },
    },
  }
}

// ---------- the winding path ----------
// One way in and the same way out, with somewhere at the middle to set down a light for someone. No name is asked for.
const FOR = {
  ana: 'You light it for whoever is standing in a kitchen now, with everyone else at the table.',
  peter: 'You light it for whoever is going on Sunday.',
  tomas: 'You light it for whoever has put the instrument back in its case.',
  samuel: 'You light it for whoever is awake now, and is making a floor clean.',
  nina: 'You light it for whoever made the whole table laugh tonight, and has gone home.',
  esther: 'You light it for whoever has turned the pillow over for the third time.',
  david: 'You light it for whoever is looking at an empty message now.',
  ibrahim: 'You light it for a boy with his hand up.',
  ben: 'You light it for whoever is still looking it up.',
  julia: 'You light it for whoever has something true to say, and is waiting for a gap.',
  olga: 'You light it for whoever knows a number by heart, and does not ring it.',
  rosa: 'You light it for whoever is a long way from the door.',
}
/** From where he stands, round by the path, and out. The radius is that of the path itself (farther.js, `coil`). */
const OUT = Array.from({ length: 21 }, (_, i) => { const q = 2 * PI * (1 - i / 20), r = 6.8 - (5.65 * q) / (3.5 * PI); return ['Someone on the way out', r * Math.cos(PI / 2 + q), r * Math.sin(PI / 2 + q), i ? 0 : 1.5] }).concat([['Someone on the way out', 0, 8.9, 0, 'gone']])
function coil(person) {
  return {
    gated: true, place: 'The winding path', tempo: 'still', kind: 'yard', form: 'coil', shape: { visited: !!person.visited }, size: [18, 18, 4], floor: 'turf', wall: 0xd8ccb4, sky: 'dawn', view: 'water', light: [0xffd0a0, 2.4], sound: ['wind', 'birds'],
    props: [],
    things: [
      { id: 'light', make: 'lantern', at: [0.62, 0.06, -0.3], label: 'A small light', text: 'It is for whomever you like. Nobody will ask you who.', mend: { act: { label: 'Light the dish', text: FOR[idOf(person)] + ' It catches at once. One after another the lights along the path take it up.', did: 1, sees: [-2.2, 0.1, -3.4] }, leave: { label: 'Leave it as it is' } } },
    ],
    people: [{ name: 'Someone on the way out', at: [0, 4.05], face: PI / 2, pose: 'stand', look: linen('Male_Adult_10', 'f1ede2', 'a8b89a', '', OLD), line: 'It looks longer than it is. No, I tell a lie. It is just as long as it looks.' }],
    spawn: [0, 7.6, 0], door: [0, 8.1],
    open: 'One path, between lavender, going round and round. You can see the middle from here. There is no wrong turning, because there is no turning.',
    passing: { seat: [0, 0.42, PI], ahead: true, did: 0.8, lines: ['You sit down in the middle. There is nowhere further in.', ...(person.hushed ? ['It is as quiet here as after the bowl had rung. You have brought that with you.'] : []), 'At the edge stand two tall stones, a hand’s width apart. At its hour the first light comes through between them, along the ground, and as far as your feet.', person.visited ? FAR[idOf(person)] : 'Far off, in some kitchen, it gets a little lighter as well. So you like to think.'],
      act: { label: 'Hold out your hands', hands: 'open', did: 'tipped', text: 'You hold them out to where the light comes in. It lies in them, and weighs nothing. Then you tip them a little to one side, and it runs on across the lavender.' } },
  }
}

// ---------- the edge of the fog ----------
// How each of them goes into the grey.
const GREY = {
  ana: 'There is broth in the flask. It is what you know how to bring.',
  peter: 'You cannot tell how long this will take. You go anyway.',
  tomas: 'Your steps are the only sound. You keep them even, so that someone could follow them.',
  samuel: 'It is a long corridor, when you do not know the names in it.',
  nina: 'You used to be the first to say something when it went quiet. You go further in, and let it be quiet.',
  esther: 'It is like a ward at three in the morning. Someone in there is awake, and is not saying so.',
  david: 'Somewhere in there is a message that has been waiting for an answer.',
  ibrahim: 'You have never gone to anyone before without asking what they had done. You do not ask.',
  ben: 'No book says how far it is. You look at your feet, and are where they are.',
  julia: 'You always came into a room talking. You go into this one softly.',
  olga: 'You know what it is to sit in the grey, and wait for somebody to ring.',
  rosa: 'There is no door out there to leave open. Perhaps that is what a lamp is for.',
}
// For whoever is sixteen or older, and has said yes (walk.js). Nobody is fetched: one waits near, with a light, until asked.
function mist(person) {
  return {
    gated: true, place: 'The edge of the fog', tempo: 'still', kind: 'yard', form: 'mist', size: [8, 16, 4], wall: 0x7d858a, sky: 'dawn', view: 'water', air: 0.8, light: [0xb9c4d0, 1.1], sound: ['wind'],
    props: [],
    things: [
      { id: 'lamp', first: true, make: 'lantern', at: [-0.7, 0.04, -4.5], label: 'The lamp', text: 'It lights about as much as one needs for the next step. That has always been enough.', mend: { act: { label: 'Set it down where they can see it', text: 'You set it down, and take two steps back. The fog moves off from it a little. After a time a hand comes up, over there, not very high.', to: [0.2, 0.04, -4.5], did: 0.35 }, leave: { label: 'Hold on to it' } } },
      { id: 'cup', needs: 'lamp', make: 'cup', at: [-0.4, 0.04, -4.7], label: 'Broth, from the white house', text: 'You hold it out, and say what it is. You do not say that it will do them good.', moves: [[1.4, 0, 0.8, -4.9], [3.4, 0.6, 0.72, -5.2], [6, 0.6, 0.7, -5.22], [7.4, 0.44, 0.04, -5]], stirs: [['Someone in the fog', 4]] },
    ],
    people: [
      { name: 'Noor', at: [0.62, -2.6], face: 0.15, pose: 'stand', look: NOOR, line: 'We go as far as the light goes. We don’t call. If they put up a hand, we are here. If they don’t, we are here tomorrow.' },
      { name: 'Someone in the fog', needs: 'lamp', at: [0.78, -5.36], face: -0.9, pose: 'sit', look: at(linen('Male_Adult_14', 'c9ccca', '9da4a6', '', { years: 0.7, silver: 0.4 }), [0.2, 0.3, -4.5], [[/a hand comes up/, 'up'], [/another hand in it/, 'give']]), smile: 0.05, line: 'I thought it was evening. I have been thinking so for quite a time.' },
    ],
    spawn: [0, 5.6, 0], door: [0, 6.9],
    open: 'The path goes on into grey. There are three lamps, and then there is only yours. You can turn back at any step, and Noor will turn back with you. ' + (GREY[idOf(person)] ?? GREY.ana),
    passing: {
      seat: [-0.42, -6.45, 0.8], ahead: true, needs: 'lamp',
      lines: ['You sit down on the other stone. You do not say how long they have been here.', ['Someone in the fog', 'Is it far?'], FOG[idOf(person)]],
      act: { label: 'Hold out your hand', hands: 'give', meets: [0.28, 0.86, -5.82], text: 'You hold out your hand, open, and leave it there. Then there is another hand in it, quite cold, and the whole shore is lying in the sun, as if it had never been anywhere else.', did: 1, sends: [['Noor', 0.42, -3.75, 1.5]], lays: ['Someone in the fog', 2.6] },
    },
  }
}

// ---------- two mornings ----------
// The Ring: possible lives, looked at from inside, and no more than looked at.
const FIRST = {
  ana: 'In both of them there is a table. In both of them you are sitting at it.',
  peter: 'You look for the tall one. Neither of them is tall. You go on looking, and you like them more and more.',
  tomas: 'Someone is practising in one of them, behind a window. You cannot hear which.',
  samuel: 'In one of them somebody is asking you what you think, and you are taking your time.',
  nina: 'It is quiet in both. You had not known that you could look forward to that.',
  esther: 'They are both by daylight.',
  david: 'In one of them someone has just said the difficult thing, at breakfast, with their mouth full.',
  ibrahim: 'There are children in both, and they are all talking at once.',
  ben: 'You try to read what is written over the doors. Nothing is.',
  julia: 'In one of them somebody else is telling the story, and you are laughing.',
  olga: 'There is a sister in one of them. She is being impossible.',
  rosa: 'Both doors are open. You checked that first.',
}
// What each of them meets there that they never had, whichever of the two it is.
const NEW = {
  ana: 'A place has been laid here for you as well, and somebody is holding the chair.',
  peter: 'There is a clock somewhere. It is wrong, and nobody has noticed.',
  tomas: 'Someone is whistling, and leaves a gap. You know what goes into it.',
  samuel: 'The step has been swept already. This time somebody did it for you.',
  nina: 'You have not said a word yet today. Somebody is smiling at you all the same.',
  esther: 'You have slept the whole night through. Your hands are still warm from it.',
  david: 'Somebody asks what you are thinking. You tell them, just like that.',
  ibrahim: 'A child asks you why. You don’t know either, and the two of you go and look.',
  ben: 'You have not read about this anywhere. You are already in the middle of it.',
  julia: 'Somebody has said something funny, and it was not you. You laugh until you have to hold on to something.',
  olga: 'Behind you a door is open, and two people in there are talking at once.',
  rosa: 'Every door you can see from here stands open. You did not have to ask.',
}
// And on the roofs, where there is more going on.
const ROOFS = {
  ana: 'Somebody below calls up that it is on the table, and means you as well.',
  peter: 'You are late for something, and it turns out not to matter.',
  tomas: 'Two pegs knock together in the wind, short, short, long.',
  samuel: 'There is a little dust on the roof. You leave it there.',
  nina: 'You are laughing already, and not for anyone.',
  esther: 'The day is only just beginning, and you have not missed any of it.',
  david: 'You shout good morning across the street. Three people shout back.',
  ibrahim: 'Someone has hung a shirt up by one sleeve. It dries just as well.',
  ben: 'You have no idea how one does this properly. You take a peg, and do it.',
  julia: 'You have nothing to add. It is simply nice.',
  olga: 'There is somebody else’s washing among yours. You will take it over later, and stay.',
  rosa: 'A small child hands you the pegs, one at a time, and counts them wrong.',
}
// What stands beside one in either of them, so that it is known again later (SIGN).
const BESIDE = {
  ana: 'Beside you stands a cup with a chip in it. Somebody has turned the chip away from you.',
  peter: 'Beside you lies a watch. Somebody has taken it off, and is in no hurry to fetch it.',
  tomas: 'Beside you stands a plate, quite level. Somebody has carried it this far.',
  samuel: 'Beside you lies a cloth. Somebody has been over everything already, to and fro.',
  nina: 'Beside you lies a coat. Somebody has gone out without it, because it is warm.',
  esther: 'Beside you lies a cushion. Somebody has turned it over, with the cool side up.',
  david: 'Beside you stands a small radio. Somebody has turned the knob until it was just right.',
  ibrahim: 'Beside you lies a key, square with the edge.',
  ben: 'Beside you there is a loose board. Somebody has left it like that on purpose.',
  julia: 'Beside you stands a jug. Somebody has moved it a hand’s width, to make room for you.',
  olga: 'Beside you lies a sheet of paper with a tune on it. It stops in the middle.',
  rosa: 'Beside you lies a drawing. It may be a horse.',
}
function mornings(person) {
  const own = SIGN[idOf(person)] ?? SIGN.ana, beside = BESIDE[idOf(person)] ?? BESIDE.ana, stood = (id, x, z, label) => ({ id, make: own[0], at: [x, 0.92, z], label, text: beside })
  const look = (id, make, at, label, text, seen) => ({ id, make, at, label, text, mend: { act: { label: 'Stand in this morning', text: seen + ' ' + ((id === 'sea' ? NEW : ROOFS)[idOf(person)] ?? NEW.ana), did: id, stand: id === 'sea' ? [-3.05, -4.2, 0.4, -0.16] : [3.05, -4.2, -0.93, -0.14], sends: id === 'sea' ? [['Someone on the jetty', -4.37, -5.17, 0.7, 'wave']] : [['Someone two roofs along', 4.15, -7.1, 0.8, 'wave']] }, leave: { label: 'Only look' } } })
  return {
    gated: true, place: 'Two mornings', tempo: 'still', kind: 'yard', form: 'mornings', shape: { colour: BIRD[idOf(person)][0], hour: hourOf(person), stepped: !!person.stepped, tipped: !!person.tipped }, size: [12, 12, 4], wall: 0x8a93ad, sky: 'night', view: 'water', air: 0.8, light: [0x9fb0e0, 0.9], sound: ['waves', 'room'],
    props: [['plinth', -0.75, -3.6, 0], ['plinth', 0.75, -3.6, 0]],
    things: [
      look('sea', 'cup', [-0.75, 0.77, -3.6], 'A blue cup', 'It is wet, and smells of salt. Somebody drank from it a minute ago, or will.', 'It is early, and the boat is down already. You know how to do this, and you have never done it. Someone calls a name across the water. It is not your name, and you turn round.'),
      look('roofs', 'keys', [0.75, 0.77, -3.6], 'A door key', 'It is warm. It has been in somebody’s pocket all night.', 'Washing on the line, and under it a whole street getting up. Someone two roofs along lifts a hand to you. You lift yours. You do this every morning, and this is the first time.'),
      stood('mine1', -3.27, -5.65, own[1]), stood('mine2', 4.28, -4.93, 'The same, in the second morning'),
    ],
    people: [
      { name: 'Lia', at: [-3.1, 0.9], face: 2.3, pose: 'stand', look: { ...LIA, evening: true }, line: 'Neither of them is waiting for an answer. I come here just for the light.' },
      { name: 'Someone looking too', at: [2.7, -0.6], face: 2.6, pose: 'stand', look: linen('Female_Adult_15', 'f1ece2', 'b7a9cf', '', { years: 0.4 }), line: 'I always look at the roofs. I am never sure that it isn’t only the washing.' },
      { name: 'Someone on the jetty', at: [-6.1, -4.1], face: 1.2, pose: 'stand', later: true, look: linen('Female_Adult_11', 'e8eef2', '6fa6bd', ''), line: '(They are looking out for somebody. They see you, and are just as glad.)' },
      { name: 'Someone two roofs along', at: [3.6, -7.4], face: -0.6, pose: 'stand', later: true, look: linen('Male_Adult_10', 'f4ecdf', 'c98a5a', ''), line: '(They lift a hand, as on every morning.)' },
    ],
    spawn: [0, 3.3, 0], door: [0, 4.9],
    open: 'A round room, still blue, and two mornings in it. In one there is the sea. In the other there are roofs. You have not been to either.',
    passing: { seat: [0, 1.55, PI], ahead: true, turns: -0.8, lines: ['You sit down between them.', FIRST[idOf(person)], ...(person.stepped ? ['Your feet are still a little wet from the lake. One of the two mornings smells of it.'] : []), ...(person.tipped ? ['The light that you let run on over the lavender has got as far as this floor.'] : []), ...(person.fogged ? ['Out over the lake the grey has gone thin in one place. You know who is sitting there.'] : []), 'You need not take either. There are a great many mornings.'] },
  }
}

// ---------- the gate above the water ----------
// What to look out for, so that one looks up at the right moment. It is offered, and it promises nothing.
const SIGN = {
  ana: ['cup', 'A chipped cup', 'Somebody turning a cup, so that the chip faces away from the guest.', 'a stranger turns a cup on its saucer'],
  peter: ['watch', 'A watch', 'Somebody holding their wrist to their ear.', 'a stranger holds a wrist to one ear, and listens'],
  tomas: ['plate', 'A plate, held level', 'Somebody carrying something quite level, as if it were a long way home.', 'a stranger is carrying a plate across the street, in both hands, quite level'],
  samuel: ['cloth', 'A cloth', 'Two fingers, going to and fro along a table.', 'a stranger draws two fingers to and fro along the table, and stops when you stop'],
  nina: ['coat', 'A coat', 'Somebody patting a pocket twice, to be sure.', 'a stranger pats a pocket twice, to be sure'],
  esther: ['cushion', 'A cushion', 'Somebody turning a cushion over, and then over again.', 'a stranger turns the cushion on a chair over, and then over again'],
  david: ['radio', 'A small radio', 'Somebody turning a knob until it is just right, and beginning to sway.', 'a stranger turns a knob until it is just right, and begins to sway'],
  ibrahim: ['keys', 'A key', 'Somebody laying a key down, square with the edge.', 'a stranger lays a key on the table, square with the edge'],
  ben: ['board', 'A loose board', 'Somebody running a hand along a fence, for the board that gives.', 'a stranger runs a hand along the fence, for the board that gives'],
  julia: ['jug', 'A jug', 'Somebody moving a jug a hand’s width, and not looking up.', 'a stranger moves a jug a hand’s width, and does not look up'],
  olga: ['paper', 'A tune', 'Somebody whistling, who always stops at the same place.', 'someone goes by whistling, and stops in the middle'],
  rosa: ['drawing', 'A horse', 'Somebody drawing a horse that nobody would take for one.', 'a stranger is drawing on the tablecloth. It is meant to be a horse'],
}
// What each of them sees, with everyone standing about to see them off.
const SENT = {
  ana: 'You count them, the way you count plates. This time you have counted yourself as well.',
  peter: 'They have all come, and not one of them has looked at the time.',
  tomas: 'It is the quiet before the first note. You always liked it best, and never told anyone.',
  samuel: 'You know every name here. It took you one day.',
  nina: 'No one is making a speech. You have time to look at each of them, and you do.',
  esther: 'You have handed over a great many mornings. This one is being handed to you.',
  david: '“I will miss you,” you say. It comes out right the first time.',
  ibrahim: 'You ask whether anyone would like to add something, as you always did before closing. They shake their heads, and stay.',
  ben: 'There must be something one ought to know beforehand. You look at their faces instead. It seems to be that.',
  julia: 'You have seen so many people off at the door, with a joke. Now you are the one who is leaving, and you let them be sorry.',
  olga: 'You had been ready to go down the stairs by yourself. So many have come to the door with you.',
  rosa: 'It is an arch, and there is no door in it. You approve.',
}
const FAREWELL = {
  ana: 'I won’t come down to the water. I’d only tell you to put something warm on.',
  peter: 'Go on. I’ll keep the time here. Four minutes fast, as always.',
  tomas: 'This time, take the cake with you. I’ve wrapped it.',
  samuel: 'I’ll hold the door. You held enough of them.',
  nina: 'You needn’t be funny on the way. But if something is funny, tell somebody.',
  esther: 'Go by daylight. I’ll sit up for once.',
  david: 'If it’s broken when you get there, you’ll know what to do. If it isn’t, dance.',
  ibrahim: 'I’ve left a key with everyone. You taught me that.',
  ben: 'You don’t have to know how. I never did. I held the board, and looked busy.',
  julia: 'Tell them the one about the ferry. Leave out the hat.',
  olga: 'If you hear somebody whistling badly, don’t correct him.',
  rosa: 'I never locked it either. Go on through.',
}
function gate(person) {
  const known = KNOWN[idOf(person)] ?? KNOWN.ana, again = ANSWER[idOf(person)] ?? ANSWER.ana, sign = SIGN[idOf(person)] ?? SIGN.ana, boat = [[1.21, -0.012, -7.78], [1.2, -0.2, -8.0], [1.73, -0.012, -8.52]],
    pick = (i, make, label, text, laid) => ({ id: 'sign' + i, make, at: TABLE[i], label, text, before: text, one: true, ...(person.sign === i && { at: boat[i], text: 'It is lying in the boat, where you put it.', seen: true, mended: true }), mend: { act: { label: 'Lay it in the boat', text: laid, did: 'sign' + i, to: boat[i] }, leave: { label: 'Leave it be' } } }),
    seen = [`Then ${sign[3]}. You look up, and could not say why.`, 'Then somebody hums four notes on the stairs. You look up, and could not say why.', 'Then you smell bread, from a house you do not know. You look up, and could not say why.']
  return {
    gated: true, place: 'The gate above the water', tempo: 'still', kind: 'yard', form: 'gate', shape: { sign: person.sign !== undefined, before: !!person.before, path: !!person.lit, bird: person.thought && BIRD[idOf(person)][0], pear: !!person.learnt, spring: !!person.spring, hushed: !!person.hushed, laid: !!person.laid, visited: !!person.visited }, company: true, air: 1.3, size: [12, 11, 4], wall: 0xf0e6d4, sky: 'dawn', view: 'water', light: [0xffdcb0, 2.6], sound: ['waves', 'birds'],
    props: [['bench', 3.3, 1.55, -PI / 2 - 0.5]],
    things: [
      pick(0, sign[0], sign[1], sign[2], 'You carry it down through the arch, and lay it in the boat. The lantern in the bow comes on. It will be there before you are.'),
      pick(1, 'paper', 'Four notes', 'Somebody has written down four notes. You hum them. They could go on in a great many ways.', 'You fold the paper small, and tuck it under the seat of the boat. By and by the lantern has a light in it. If ever somebody hums the rest, you will look up.'),
      pick(2, 'bread', 'The smell of bread', 'You break it open, and that is all it is: the smell of bread, early, from somebody else’s house.', 'You wrap it up again, and lay it in the boat, out of the wind. Before you have straightened up, the lantern is lit, and the whole boat smells of morning.'),
      ...(person.met ? [{ id: 'jetty', make: 'lantern', at: [-1.5, 0.04, -1.15], label: 'The lamp from the jetty', text: 'It is the first thing you lifted here. Tonight it goes back to its post. Somebody will be glad that it is there.' }] : []),
    ],
    people: [
      { name: 'Teo', at: [2.75, -0.35], face: 0.35, pose: 'stand', look: at(TEO, [1.3, 0, -7.6], [[/your house/, 'heart'], [/whichever way/, 'show', [1.3, 0.4, -7.6]]]), line: 'I’ll see to your house. The light stays on, whichever way you go.' },
      { name: 'Someone with grey hair', at: [-3.05, -0.55], face: 0.95, pose: 'stand', look: linen('Female_Adult_09', 'f5efe2', 'c9c2d8', '', { ...OLD, manner: person.opened ? { waits: again[0], says: again[1].map(([when, how, where, side]) => [when, how, Array.isArray(where) ? [idOf(person) === 'rosa' ? 0 : -3.9, 1, idOf(person) === 'rosa' ? -3 : -1.4] : where, side]) } : { waits: '(She opens her hands.)', says: [[/opens/, 'give', null, 'both']] } }), line: person.opened ? `(${again[0]} You know where you have seen that before.)` : '(She opens her hands. There is nothing in them. For a moment the light lies there.)' },
      ...(person.waited ? [
        { name: 'Someone with a book', at: [-3.9, 1.75], face: 1.2, pose: 'stand', look: linen('Male_Adult_12', 'f0ece2', '9db4b0', '', OLD), line: 'We are staying for a while. She has unpacked.' },
        { name: 'Someone with one glove', at: [-3.45, 2.5], face: 1.5, pose: 'stand', look: at(linen('Female_Adult_15', 'f3efe6', 'd9a9a0', '', OLD), null, [[/other glove/, 'wry'], [/Nobody/, 'glad']]), line: 'The other glove came with the next boat. Nobody had sent for it.' },
      ] : []),
      ...(person.fogged ? [{ name: 'Someone out of the fog', at: [-1.15, 3.1], face: 2.9, pose: 'sit', look: linen('Male_Adult_14', 'e9e4d8', 'b9c0ae', '', { years: 0.7, silver: 0.4 }), line: 'So that was the evening. And this is a morning. I can tell them apart now.' }] : []),
      { name: known.name, at: [1.35, 0.95], face: -0.55, pose: 'stand', look: at(known.look, [0, 0.8, 0.2], [[/./, 'heart'], [/./, 'fond']]), line: FAREWELL[idOf(person)] ?? FAREWELL.ana },
      { name: 'Jo', at: [3.2, 1.5], face: -PI / 2 - 0.5, pose: 'sit', look: at(JO, [0, 0.8, 0.2], [[/one more/, 'count', 1], [/always do/, 'nod']]), line: person.laid ? 'Somebody is sitting at the place you laid. They have had two helpings.' : 'We’ll lay one more than we count. We always do.' },
      { name: 'Lia', at: [0.95, -1.95], face: 0.1, pose: 'stand', look: at(LIA, [1.3, 0, -7.6], [[/on the steps/, 'show', [1.0, 0, -5]], [/kettle/, 'clasp']]), line: 'You can turn round on the steps. People do. We put the kettle on again, and nobody says a word.' },
    ],
    spawn: [0.3, 5.2, 0.05], door: [0, 6.5],
    open: person.sign !== undefined ? 'The arch, and behind it the water. The lantern in the boat is lit, and what you chose is lying in it. You can still change your mind.' : 'An arch, and behind it the water, and it is just getting light. On the table are three small things to know somebody by. You could pick one.',
    passing: {
      seat: [-1.9, 3, 2.8], did: 0.35, ahead: true, turns: -0.8,
      lines: ['You sit down once more, as one does before a journey.', SENT[idOf(person)] ?? SENT.ana, 'The light behind the water is the one you came through.', ...(person.learnt ? ['Teo has set your pear down on the table, where everybody can see it. It has not rolled away. He has taught it to two others since.'] : []), ...(person.spring ? ['The lowest pool is still warm, Teo says. People go down to it in the evening now.'] : []), ...(person.lit ? ['Off to the side the small lights along the winding path are still burning, one at each bend.'] : []), ...(person.before ? ['Out on the water one small light has got a long way ahead of the others. You know which evening that was.'] : []), ...(person.thought ? ['Your bird has flown on ahead, round the arch, and comes back to see where you are.'] : []), 'You will not remember much of this. Nobody minds. The hands remember.'],
      act: { label: 'Sit in the boat for a moment', did: 1, board: true, get text() { return 'Perhaps it goes like this. A window, early, and somebody small awake in it. Years go by like birds. ' + (seen[person.sign] ?? seen[0]) } },
      signs: seen.map((l) => 'Perhaps it goes like this. A window, early, and somebody small awake in it. Years go by like birds. ' + l),
    },
  }
}

/** One sign at a time: whoever chooses another finds the first back on the table, as it was. */
const TABLE = [[-0.32, 0.8, 0.32], [0.02, 0.8, 0.02], [0.34, 0.8, 0.3]]
function anew(set, chosen) {
  for (const th of set?.things ?? []) if (/^sign/.test(th.id) && th.id !== chosen && th.mended) {
    th.at = TABLE[+th.id.slice(4)]
    th.home.set(...th.at), (th.mended = false), (th.leftBe = true), (th.text = th.before) // it asks for nothing by itself
  }
}
/** Every place, in the order of the way. */
// ---------- first light ----------
// A glimpse of the morning one chose, lying down, and rather small. The question nobody had time for, on the first day, is
// asked in the next room. This time somebody has time.
const HEARD = {
  ana: 'In the next room somebody asks, “Do you have a minute?” A chair is pulled out at once.',
  peter: 'In the next room somebody asks, “Did somebody send you, or did you come yourself?” “Myself,” says a voice. “I heard laughing.”',
  tomas: 'In the next room somebody asks, “Do you know any songs?” And somebody does, and sings it to the end.',
  samuel: 'In the next room somebody says, “Sit a minute.” Two chairs creak, one after the other.',
  nina: 'In the next room somebody asks, “Will you sit with me, if you can?” Nobody makes a joke. A chair is moved closer.',
  esther: 'In the next room somebody asks, “Does somebody stay up here, at night?” “We take turns,” says a voice.',
  david: 'In the next room somebody asks, “Is anyone still up?” Three people answer at the same time.',
  ibrahim: 'In the next room somebody says, “Ask me something.” It is quiet for a moment, because it is to be a good question.',
  ben: 'In the next room somebody says, “There is something I haven’t dared to listen to.” “I’ll stay while you do,” says a voice. Then it is played, all the way through.',
  julia: 'In the next room somebody says, “This isn’t funny.” “No,” says a voice. “Tell me.”',
  olga: 'In the next room somebody asks, “Have you eaten?” And then they all eat.',
  rosa: 'In the next room a small voice asks, “Did you sing to it?” Nobody has, yet. So they all go and look, and sing.',
}
function early(person) {
  const sea = person.morning !== 'roofs', own = SIGN[idOf(person)] ?? SIGN.ana, sign = [own, ['paper', 'Four notes'], ['bread', 'The smell of bread']][person.sign ?? 0]
  return {
    gated: true, place: 'First light', tempo: 'still', kind: 'yard', form: 'cradle', shape: { sea, colour: BIRD[idOf(person)][0], hour: hourOf(person) }, size: [5.4, 5.6, 3.5], wall: sea ? 0xc9dcdc : 0xf0d3ae, view: 'water', sky: 'dawn', air: 1.1, sun: [1.4, 3.4, -9], light: sea ? [0xdfeef2, 1.6] : [0xffd9a6, 2], sound: sea ? ['waves', 'room'] : ['birds', 'room'],
    props: [['bedside', 0.15, 1.75, 3.14], ['armchair', 1.55, -0.6, -0.9]],
    things: [{ id: 'sign', make: sign[0], at: [0.15, 0.74, 1.6], label: sign[1], text: 'You know this. You could not say from where.' }],
    people: [{ name: 'Someone at the window', at: [1.0, -1.75], face: 0.35, pose: 'stand', look: sea ? { face: 'Male_Adult_08', cloth: 0x6f8fa3 } : { face: 'Female_Adult_14', cloth: 0xc98a6a }, line: '(They have been standing here since it was dark. They are not in a hurry.)' }],
    spawn: [1.35, 2.1, 0.35], door: [1.4, 2.8],
    open: sea ? 'A room with the sea in the window. Somebody has put a blanket over the chair, and has been sitting there.' : 'A room above a street that is just getting up. Somebody has put a blanket over the chair, and has been sitting there.',
    passing: {
      seat: [-0.95, 1.35, 3.14], lie: true, eye: 0.98, pitch: 0.2, turns: -0.9,
      lines: ['Everything here is very large, and most of it is ceiling.', HEARD[idOf(person)] ?? HEARD.ana],
      act: { label: 'Hold on to a finger', did: 'wish', hands: 'small', after: 3.4, looks: [-0.66, sea ? 0.32 : 0.2], sends: [['Someone at the window', -0.14, 0.78, 0.5, [-0.76, 0.9, 1.0]]], text: 'A large hand comes down to you. You take hold of one finger. It is quite enough to begin with.' },
    },
  }
}

export const places = ['landing', 'early', 'lodge', 'hall', 'table', 'round', 'bench', 'ward', 'dusk', 'house', 'garden', 'visit', 'coil', 'mist', 'mornings', 'gate']
/** One of these places as a day of its own for the scene engine. `then` receives how it was left. */
export function place(which, person, then, extra = {}) {
  const life = lifeFor(person) ?? lifeFor({ life: 'ana' }),
    scene = { landing, early, lodge, table, bench, round, ward, dusk, house, garden, visit, coil, mist, mornings, gate, hall: () => hall(person, extra.seen, extra.enter, extra.take) }[which](person)
  const { turn, second, deed, pace, ...rest } = life
  let woken = false // the far music begins once one has slept
  return {
    ...rest, id: life.id + ' ' + which + (which === 'hall' ? [...extra.seen].join('') + (person.carried ?? '') : JSON.stringify([person.turn, person.picked, person.carried, person.amended, person.sign, person.before, person.learnt, person.washed, person.stepped, person.tipped, person.hushed, person.laid, person.spring, person.visited, person.lit, person.fogged, person.met, person.waited, person.opened, person.farewell])),
    pace: [1.2],
    scenes: [{ ...scene, people: scene.people.map((p) => ({ smile: 1.35, ...p })) }],
    after: {
      done: (how) => (which === 'visit' && how === 'on' && (person.visited = true), then?.(how)),
      music: { landing: (phase) => (phase === 'passing' ? 0.45 : 0.2), early: (phase) => (phase === 'passing' ? 0.6 : 0.2), lodge: () => (woken ? 0.5 : 0.12), hall: () => 0.1, table: (phase) => (phase === 'passing' ? 0.75 : 0.5), bench: (phase) => (phase === 'passing' ? 0.55 : 0.15), round: (phase) => (phase === 'passing' ? 0.2 : 0.08), ward: (phase) => (phase === 'passing' ? 0.3 : 0.2), dusk: (phase) => (phase === 'passing' ? 1 : 0.55), house: (phase) => (phase === 'passing' ? 0.6 : 0.25), garden: (phase) => (phase === 'passing' ? 0.8 : 0.4), visit: (phase) => (phase === 'passing' ? 0.45 : 0.15), coil: (phase) => (phase === 'passing' ? 0.6 : 0.25), mist: (phase) => (phase === 'passing' ? 0.4 : 0.05), mornings: (phase) => (phase === 'passing' ? 0.55 : 0.2), gate: (phase) => (phase === 'passing' ? 0.9 : 0.45) }[which],
      did: (k, set) => {
        if (which === 'mornings') person.morning = k
        if (/^sign/.test(k)) return void (anew(set, k), (person.sign = +k.slice(4)), set?.form?.answer?.('boat'))
        if (k === 'wish') return void (set?.warm(), set?.form?.answer?.(1))
        if (k === 'kind' || which === 'coil') set?.warm()
        if (which === 'coil' && set && !set.left) (set.left = true), set.use({ sends: OUT }) // somebody has come to the middle: whoever was on the way out goes on
        // What was done here shows somewhere further on.
        if (which === 'garden' && k === 'bird') person.thought = true
        if (k === 'water') person.spring = true
        if (k === 'pear') person.learnt = true
        if (which === 'coil' && k === 1) person.lit = true
        if (which === 'mist' && k === 1) person.fogged = true
        if (k === 'lifted') person.met = true
        if (which === 'landing' && k === 'boat') person.waited = true
        if (which === 'round' && k === 1) person.opened = true
        if (k === 'before') person.before = true
        if (k === 'laid') person.laid = true
        if (k === 'feet') person.stepped = true
        if (k === 'hush') person.hushed = true
        if (k === 'leaned') person.leaned = true
        if (k === 'tipped') person.tipped = true
        if (which === 'round' && k === 'wash') person.washed = true
        if (['hush', 'laid', 'carried'].includes(k)) return // the place itself has no answer to these: the people have
        set?.form?.answer?.(k)
        if (which === 'dusk' && k === 1 && set && !set.falling) (set.falling = true), extra.dressing.petals(set.scene, [9, 6, 9], -2.4)
      },
      dress: which === 'hall' || which === 'table' ? (set) => extra.dressing[which](set, extra.seen) : scene.bird ? (set, _, gentle) => extra.dressing.visitor(set, scene.bird, gentle) : undefined,
      woke: which === 'lodge' ? (set) => ((woken = person.rested = true), set && extra.dressing.petals(set.scene)) : undefined,
    },
  }
}

/** Every line of these places, with who says it (tools/narrate.mjs). */
export function* spoken(presets) {
  for (const p of presets) for (const turn of ['act', 'leave']) for (const picked of ['act', 'leave']) {
    const person = { preset: p.id, turn, picked, carried: 0, farewell: turn === 'act' ? 'spoke' : 'quiet' }
    yield ['narrator', 'You wait. It is not difficult.']
    if (turn === 'act') person.rested = person.thought = person.visited = person.lit = person.fogged = person.before = person.spring = person.laid = person.stepped = person.hushed = person.washed = person.tipped = person.learnt = person.met = person.waited = person.opened = true // whoever has been somewhere is told so, whoever passed it by is not
    for (const which of places) for (const seen of [new Set(), new Set([0]), new Set([0, 1, 2])]) {
      const [s] = place(which, person, null, { seen }).scenes
      for (const l of [s.open, ...(s.passing?.lines ?? []), s.passing?.woken].flatMap((l) => (l === s.passing?.woken ? l : [l])).filter(Boolean)) yield Array.isArray(l) ? l : ['narrator', l]
      for (const th of s.things) for (const l of [th.says ?? th.text, th.mend?.act?.text]) if (l) yield ['narrator', l]
      if (s.passing?.act?.answers) yield ['narrator', s.passing.act.answers[1]]
      for (const l of s.passing?.signs ?? (s.passing?.act ? [s.passing.act.text] : [])) yield ['narrator', l]
      for (const who of s.people) yield [who.voice ?? who.name, who.line]
    }
    for (const i of [0, 1, 2]) for (const l of sentences(memory({ ...person, acted: false }, i).text).concat(sentences(memory(person, i).text))) yield ['narrator', l]
    for (const i of [0, 1, 2]) for (const acted of [true, false]) yield ['narrator', memory({ ...person, acted }, i).ask]
  }
  for (const l of ['(They nod to you. The sheet is folded, and lies where it can be found again.)', 'It weighs almost nothing now.', 'You put it back. It was yours either way.']) yield ['narrator', l]
}
