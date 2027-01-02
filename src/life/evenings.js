import { presets } from './presets.js'

// [INVENTED] The memories of the review, each from the side of whoever received it. A memory is a place, a seat in it and
// the words that already belong to it (`review` in presets.js, one sentence at a time). `verb` is what that person wanted
// to do, or did: one press. One question stays with the entrant afterwards (ASK), and belongs to that evening and no other.
// All of it is † until it has been reviewed.
// turn: the sentence that comes of the press, counted from the start or, below zero, from the end. Without it the press is last.
// vary: what is different after 'act' or 'leave', or when the small deed was 'passed' by.
// does: what the person who is seen there does then: [act, place], as in manners.js. Otherwise they look up, and nod.
// also: whoever else is there; `says` is what each of them does while a sentence is said, `yours` the same for the entrant.
// acts: [a sentence, or 'done' for the press, what moves then: { id of a thing, moves, takes, bears, sends, props }], as in hands.js.
// adds: things of that evening in a place that has none of its own. holding: where the entrant’s hand already is.
// view: where the eyes go at that sentence, like `to`. rest: what whoever is seen last is doing while the question stands.
// room: the number of a place of that life, or a place of its own. eye and to: [x, y, z, yaw, pitch, lens].
export const sentences = (words) => words.match(/[^.!?。！？…]+(?:[.!?。！？…]+[”"»」』]*\s*|$)/g)?.map((l) => l.trim()).filter(Boolean) ?? [words]
const { PI } = Math
const night = { kind: 'room', sky: 'night', light: [0xffc890, 1], people: [], things: [], tempo: 'still' }

export const evenings = {
  ana: [
    { room: 0 }, // chair.js knows this one by heart
    {
      // Her sister's front room, from beside the chair that faces the road.
      room: {
        ...night, place: 'Your sister’s doorstep', size: [4.6, 4.2, 2.6], floor: 'parquet', wall: 0xcdb79a, sound: ['room', 'clock', 'rain'], rain: [0.2, 1.5, -2.07, 1.5, 1.4],
        props: [['window', 0.2, -2.1, 0], ['lamp', -1.75, -1.6, 0], ['bedside', 1.35, -1.55, 0], ['armchair', 0.2, 1.0, 3.14], ['rug', 0, -0.2, 0], ['shelf', -2.1, 0.7, 1.57], ['plant', 1.9, -0.4, 0]],
        things: [{ id: 'phone', make: 'phone', at: [1.35, 0.72, -1.5], label: 'The telephone', text: '' }],
      },
      eye: [-1.75, 1.45, 1.75, -0.86, -0.12, 58], to: [-1.5, 1.38, 1.6, -0.82, -0.1, 50],
      also: { name: 'Your sister', own: true, look: { face: 'Female_Adult_09', silver: 0.9, years: 0.9 }, at: [0.2, 1.0], face: PI, pose: 'sit', line: '' }, does: ['lean'],
      text: { act: 'She has left the porch light on. It is raining, and she has turned her chair so that it faces the road. Somebody may be coming.' },
      verb: 'Watch the road', turn: -1, acts: [['done', { sends: [['Your sister', 0.55, -1.3, 1.6, [0.25, 1.12, -1.9], PI + 0.75]] }]], rest: [['tender']],
    },
    {
      // His room, from the edge of the bed. The door opens on the landing.
      room: {
        ...night, place: 'His room', size: [4.4, 4.6, 2.6], floor: 'carpet', wall: 0x8fa0ae, sound: ['room', 'clock'],
        props: [['bed', 1.1, 1.0, 0], ['desk', 1.2, -1.85, 0], ['lamp', 1.8, -1.0, 0], ['shelf', -1.95, 1.2, 1.57], ['rug', -0.2, 0.2, 0], ['coatstand', -1.7, -1.8, 0]],
        things: [{ id: 'soup', make: 'cup', at: [-1.72, 0.0, -0.32], label: 'The soup', text: '' }],
        door: [-2.2, -0.3],
      },
      eye: [0.55, 1.08, 0.6, 1.18, -0.2, 54], to: [-0.2, 1.1, 0.2, 1.25, -0.32, 42],
      verb: 'Bring the soup in', turn: -1,
    },
  ],
}
// ---------- the other eleven lives ----------
// `from` is where that person's eyes were, `see` what they looked at. `you`: the entrant, as they were seen.
const at = (room, from, see, verb, more = {}) => {
  const [x, y, z] = from, [a, b, c] = see, far = Math.hypot(a - x, c - z), yaw = Math.atan2(x - a, z - c), pitch = Math.atan2(b - y, far), k = Math.min(0.22, 0.45 / far)
  return { room, verb, eye: [x, y, z, yaw + 0.12, pitch - 0.03, 54], to: [x + (a - x) * k, y + (b - y) * k, z + (c - z) * k, yaw, pitch, 42], ...more }
}
const you = (x, z, face, pose = 'sit', sees = false) => ({ you: { at: [x, z], face, pose, sees } })
/** Someone else whom the words of that evening mention. */
const also = (name, face, x, z, turn, pose = 'sit') => ({ also: { name, own: true, look: { face }, at: [x, z], face: turn, pose, line: '' } })
const bedroom = (place, wall, more = {}) => ({
  ...night, place, size: [4.4, 4.6, 2.6], floor: 'carpet', wall, sound: ['room', 'clock'], door: [-2.2, -0.3],
  props: [['bed', 1.1, 1.0, 0], ['bedside', 0.1, 0.35, 0], ['lamp', 1.8, -1.0, 0], ['shelf', -1.95, 1.4, 1.57], ['rug', -0.2, 0.2, 0], ['window', 0.8, -2.3, 0]], ...more,
})
const table = { props: [['table', 0, -0.2, 0], ['seat', -1, -0.2, 1.57], ['seat', 1, -0.2, -1.57], ['counter', -1, -2, 0], ['stove', 0.9, -2, 0], ['window', -1, -2.25, 0], ['pendant', 0, -0.2, 0], ['shelf', 2.3, 0.4, -1.57]], size: [5, 4.5, 2.6], floor: 'tile', sound: ['room', 'clock'] }
const landing = bedroom('The stairs', 0xb8a588, { floor: 'parquet', props: [['window', 0.4, -2.3, 0], ['plant', 1.8, -1.9, 0], ['coatstand', -1.7, 1.6, 0], ['lamp', 1.8, 1.2, 0]] })
/** Somebody who is seen there, by any name; `says` is what they do while a sentence is said (manners.js). */
const one = (name, face, x, z, turn, pose = 'stand', says = [], more = {}) => ({ name, own: true, look: typeof face === 'string' ? { face } : face, at: [x, z], face: turn, pose, line: '', says, ...more })
const thing = (id, make, at, { turn = 0, ...more } = {}) => ({ id, make, at, turn: [0, turn, 0], label: '', text: '', ...more })
const MARGUERITE = { face: 'Business_Female_02', silver: 0.5, years: 0.6 }, LENA = { face: 'Female_Child_01', height: 1.43, dye: [66, 45, 32] }, KARIM = 'Business_Male_06', DANIEL = 'Male_Adult_10'
const upstairs = (place, more = {}) => ({ ...landing, place, sky: 'day', props: [['window', 0.4, -2.3, 0], ['plant', -1.8, -1.9, 0], ['lamp', -1.8, 1.2, 0]], ...more })
const kitchen = (place, wall, more = {}) => ({ ...night, ...table, place, wall, ...more })
Object.assign(evenings.ana[1].also, { says: [[/turned her chair/, 'show', [0.2, 1.3, -2]], [/road\./, 'lean']], minds: [0.2, 1.2, -2.1] })
evenings.ana[1].does = [['stand']]
Object.assign(evenings.ana[2], {
  eye: [1.5, 1.45, -1.0, 1.72, -0.24, 54], to: [0.95, 1.4, -0.8, 1.74, -0.15, 50],
  also: one('Mateo', 'Male_Adult_02', -0.95, 0.35, -2.3, 'stand', [[/hears you/, 'neck'], [/on the stairs/, 'lean'], [/eats all/, 'down']], { minds: [-2.2, 1.0, -0.3] }),
  acts: [['done', { id: 'soup', bears: ['Mateo', 0.9, 1.04], sends: [['Mateo', -1.45, -0.1, 0], ['Mateo', -0.95, 0.05, 1.9]] }]],
})
Object.assign(evenings, {
  peter: [
    at({ of: 'peter', n: 0 }, [-1.7, 1.5, 0.9], [0.75, 1.05, -1.2], 'Carry the box home', {
      turn: 2, adds: [thing('carton', 'carton', [0.66, 0.77, -1.5]), thing('photo', 'photo', [0.24, 0.79, -1.32])],
      ...{ also: one('The man', { face: 'Male_Adult_02', years: 0.6 }, 0.86, -0.82, -2.9, 'stand', [[/let a man go/, 'down'], [/nine minutes/, 'neck'], [/photograph/, 'hold', [0.5, 0.98, -1.4]], [/traffic/, 'down']]) },
      acts: [['done', { id: 'photo', moves: [[1.2, 0.42, 1.0, -1.36], [2.2, 0.66, 1.02, -1.5], [3, 0.66, 0.84, -1.5]] }], [/into a box/, { id: 'carton', bears: ['The man', 1.6, 0.9] }], [/into a box/, { id: 'photo', bears: ['The man', 1.6, 0.97] }], [/traffic/, { view: [-1.5, 1.5, 0.7, -1.75, -0.08, 50], sends: [['The man', 1.7, 0.1, 0], ['The man', 3.1, 1.75, 0, null, -1.9]] }]],
      rest: [['down'], ['sad']],
    }),
    at(1, [1.05, 1.3, -4.1], [-0.1, 1.05, 5], 'Look down the corridor', { turn: 1, ...{ also: one('A visitor', 'Male_Adult_08', -0.5, 5.2, PI, 'stand', [[/corridor/, 'quiet']]) }, acts: [['done', { sends: [['A visitor', 0.1, 3.7, 0]] }], [/number nine/, { sends: [['A visitor', 0.85, 2.9, 0], ['A visitor', 1.2, 2.9, 0.2, [1.62, 1.1, 3.2], PI / 2]] }]], rest: [['lean']] }),
    at(0, [2.6, 1.5, 1.6], [0.7, 1.25, -0.6], 'Tell them something small', {
      ...you(0.8, -0.75, 0.55, 'stand', true), turn: 1, adds: [thing('report', 'paper', [0.98, 1.08, -0.42], { label: 'Your papers' })],
      yours: [[/asked her that/, 'give'], [/gain time/, 'lean'], [/not gone back/, 'clasp']], acts: [['done', { id: 'report', moves: [[0.5, 0.95, 1.0, -0.6], [2.4, 0.56, 0.78, -1.32]], takes: ['Peter', 0.1, 2.5] }]], does: ['lean'], rest: [['clasp'], ['lean'], ['fond']], holding: [0.98, 1.08, -0.45],
    }),
  ],
  tomas: [
    at({ ...night, place: 'A wedding hall', size: [9, 8, 3.2], floor: 'parquet', wall: 0xd9c3a6, sky: 'dusk', sound: ['room', 'voices'], light: [0xffcf96, 1.5], props: [['piano', 3.0, -3.5, 0], ['seat', 3.0, -2.75, PI], ['stand', 1.7, -2.6, 0.2], ['table', -3.2, -2.9, 0], ['table', -3.2, 0.2, 0], ['vase', -4.0, 2.9, 0], ['seat', -2.4, -2.3, 2.6], ['seat', -2.4, 0.9, 2.2], ['window', -0.9, -4, 0], ['window', 1.2, -4, 0], ['lamp', 4.0, -1.4, 0], ['lamp', -4.0, -1.4, 0]], things: [{ id: 'cake', make: 'plate', at: [-3.1, 0.8, -2.8], label: 'A plate, held level', text: '' }, { id: 'jug', make: 'jug', at: [-3.0, 0.8, 0.25], label: 'A jug', text: '' }] },
      [-2.0, 1.55, 2.7], [1.0, 1.15, -1.8], 'Keep on dancing', { ...you(3.0, -2.75, PI), holding: [2.86, 0.8, -3.22], turn: 1, does: ['fond'], acts: [['done', { dances: ['The bride', 'The groom', -0.32, -0.42] }]], also: [
        one('The bride', 'Female_Adult_11', -0.62, -0.35, PI / 2 - 0.25, 'stand', [[/foot again/, 'glad']], { minds: [-0.05, 0.1, -0.5], holds: [-0.28, 1.22, -0.36] }),
        one('The groom', { face: 'Male_Adult_02', years: 0.2 }, -0.02, -0.5, -PI / 2 - 0.25, 'stand', [[/foot again/, 'shy']], { minds: [-0.45, 0.1, -0.4], holds: [-0.32, 1.22, -0.44] }),
      ] }),
    at(1, [-1.5, 1.45, 1.7], [0.5, 0.9, -1.4], 'Play it to the end', { turn: -1, adds: [thing('bear', 'box', [0.7, 0.62, -1.82], { label: 'A music box' })], also: one('Lena', LENA, 0.35, -1.25, 2.4, 'stand', [[/wider than she left/, 'show', [2.2, 1.2, 1.6]], [/does not mention/, 'shy'], [/plays it/, 'heart']]), does: ['hold', [0.62, 0.74, -1.74]],
      vary: { act: { ...at(1, [-0.7, 1.0, -0.9], [2, 1.2, 1.7], 'Breathe in time'), also: undefined, adds: [], turn: 1, does: undefined, ...you(2, 1.55, -2.35, 'stand', true), yours: [[/hummed from the door/, 'heart'], [/out, in time/, 'lean']], acts: [[/She breathes/, { sends: [['Tomas', 1.15, 0.75, 1.0]] }]], rest: [['heart'], ['fond']] } } }),
    at(2, [2.6, 1.5, 2.1], [-0.2, 1.0, 0.1], 'Listen from the stairs', { ...you(-0.4, 0.4, 2.9), turn: 1, adds: [thing('rail', 'rail', [1.25, 0, 0.95], { turn: 0.2 })], also: one('Lena', { face: 'Female_Adult_01', dye: [66, 45, 32] }, 0.95, 1.35, -2.0, 'stand', [[/one hand on the rail/, 'hold', [1.25, 1.18, 0.95]], [/in case/, 'heart']]), does: [['hold', [1.25, 1.18, 0.95]], ['fond']], yours: [[/until it stops/, 'neck'], [/in case/, 'down']] }),
  ],
  samuel: [
    at({ ...night, place: 'A ward bed, at night', size: [5, 5, 2.7], floor: 'tile', wall: 0xc7d3cf, sound: ['room', 'clock'], door: [2.5, 1.2], props: [['cot', -1.2, -0.9, 0], ['bedside', 0.1, -1.8, 0], ['window', -1.2, -2.5, 0], ['lamp', -2.1, -2, 0], ['plant', 2, -2, 0]], things: [thing('mop', 'mop', [0.64, 0.9, 1.17])] }, [-1.2, 1.0, -0.7], [1.0, 1.2, 0.9], 'Say which two', { ...you(1.05, 0.95, -2.2, 'stand', true), holding: [0.64, 1.14, 1.17], yours: [[/The mop stops/, 'hold', [0.64, 1.14, 1.17]], [/which two/, 'lean']], does: [['count', 2], ['glad']], rest: [['count', 2], ['wry']] }),
    at(1, [0.9, 1.35, 1.5], [0, 1.0, -0.95], 'Stay a little longer', { ...you(-0.46, -1, 0), yours: [[/crust/, 'lift'], [/chewing/, 'nod']], also: one('Young nurse', 'Medical_Female_02', 0.46, -1, 0, 'sit', [[/ready for the things/, 'neck'], [/chewing/, 'face']]), does: ['lean'],
      vary: { act: { verb: 'Tell her about Ellis', turn: -1, also: one('Young nurse', 'Medical_Female_02', 0.46, -1, 0, 'sit', [[/telling her mother/, 'face', null, 'L'], [/first thing/, 'face', null, 'L']]), does: ['face', null, 'L'], yours: [[/mopped four times/, 'heart'], [/first thing/, 'nod']] } } }),
    at(2, [1.05, 1.24, -0.3], [-1, 0.92, -0.3], 'Look up from the page', { ...you(-1, -0.3, 1.57), turn: 2, adds: [thing('eraser', 'eraser', [-0.42, 0.785, -0.42]), thing('homework', 'paper', [0.4, 0.785, -0.3], { label: 'Fractions', turn: -1.57 }), thing('cap', 'cloth', [-0.62, 0.79, -0.08])], yours: [[/eraser/, 'hold', [-0.3, 0.8, -0.44]], [/looks up/, 'lean'], [/inside of your cap/, 'down']], acts: [[/eraser/, { id: 'eraser', moves: [[0.9, -0.42, 0.785, -0.42], [2.8, 0.12, 0.785, -0.24]] }], [/inside of your cap/, { id: 'cap', moves: [[0.4, 'home'], [1.6, -0.6, 0.98, -0.28, 0.9]], takes: ['Samuel', 0.3, 30] }]], does: ['wry'] }),
  ],
  nina: [
    at({ of: 'julia', n: 1 }, [1.0, 1.4, 0.2], [-1.1, 0.8, -1.8], 'Keep the chair', { turn: -1, also: one('Your mother', { face: 'Female_Adult_14', silver: 0.6, years: 0.8 }, -1.55, -1.8, 0, 'sit', [[/Somebody asks/, 'show', [-0.8, 0.6, -1.7]], [/talks about you/, 'heart']]), does: [['hold', [-0.84, 0.72, -1.7]]],
      vary: { act: { ...at(kitchen('A clinic chair', 0xc9c0ae, { sky: 'dawn', things: [thing('cup', 'cup', [-0.42, 0.8, 0.12], { label: 'The blue cup' }), thing('cat', 'cat', [0.02, 0.79, -0.48]), thing('blouse', 'coat', [-0.1, 0.79, 0.3], { label: 'The blue blouse', turn: 0.3 }), thing('mobile', 'mobile', [-0.36, 0.98, -0.2])] }), [1.25, 1.5, 0.85], [-0.75, 0.95, -0.3], 'Read it to the cat'), turn: 1, also: one('Your mother', { face: 'Female_Adult_14', silver: 0.6, years: 0.8 }, -1, -0.2, 1.57, 'sit', [[/awake when it came/, 'heart'], [/For all of it/, 'fond'], [/blue blouse/, 'nod']], { holds: [-0.4, 0.97, -0.24], minds: [-0.36, 0.98, -0.2] }), acts: [['done', { id: 'mobile', moves: [[1.6, -0.26, 0.92, -0.32], [3.4, -0.26, 0.94, -0.34]], takes: ['Your mother', 0.1, 12] }], [/blue blouse/, { id: 'mobile', moves: [[1.4, -0.3, 0.79, -0.1]] }]], does: ['lean'], rest: [['hold', [-0.1, 0.88, -0.44]], ['fond']] } } }),
    at(bedroom('A friend’s doorway', 0x7f8f88, { things: [thing('sock', 'sock', [-1.35, 0.01, 0.1])] }), [0.45, 1.25, 0.6], [-2.1, 1.05, -0.2], 'Look for the other sock', { turn: -1, you: { at: [-2.75, -0.32], face: 1.45, pose: 'stand', sees: true }, yours: [[/curtains/, 'lean'], [/landlord’s voice/, 'shape'], [/landlord’s voice/, 'wry'], [/other sock/, 'glad']], acts: [[/landlord/, { sends: [['Nina', -2.3, -0.3, 1.2]] }], ['done', { id: 'sock', bears: ['Nina', 1.9, 1.03], sends: [['Nina', -1.75, -0.08, 0]] }]], rest: [['glad']] }),
    at(0, [-2.3, 1.5, 2.3], [0.1, 1.1, 0.3], 'Come to the middle', { ...you(1.6, 0.7, -1.04, 'stand', true), yours: [[/paper plate/, 'glad']], turn: 1, also: one('The new one', 'Female_Adult_11', -0.52, 0.38, -0.5, 'stand', [[/paper plate/, 'down'], [/knows her name/, 'glad']], { minds: [-0.7, 0.9, 0.9] }), adds: [thing('plate', 'dish', [-0.68, 0.95, 0.66])],
      acts: [[/paper plate/, { id: 'plate', bears: ['The new one', 0, 1.0] }], ['done', { sends: [['The new one', -0.53, 0.4, 0.4, null, -0.1], ['Nina', 0.03, 0.95, 0, [-0.4, 1.0, 0.68], -1.2]] }], [/hand round her wrist/, { sends: [['The new one', -0.78, 0.62, 0.6, null, -0.2], ['Nina', -0.16, 1.2, 0.6, [-0.66, 1.0, 0.9], -1.2]] }]], rest: [['glad'], ['lean']] }),
  ],
  esther: [
    at(0, [-2.4, 0.98, -1.1], [-1.2, 1.1, -0.7], 'Say good evening', { ...you(-1.1, -0.7, -1.57), yours: [[/Yours stop/, 'lean'], [/without a scrape/, 'give']], does: [['hold', [-1.78, 0.9, -0.86]], ['fond']], rest: [['hold', [-1.78, 0.9, -0.86]], ['tender']] }),
    at(1, [1, 1.12, -0.2], [-1, 1.05, -0.2], 'Ask about the eraser', { ...you(-1, -0.2, 1.57), turn: -1, adds: [thing('eraser', 'eraser', [-0.38, 0.785, -0.36]), thing('rota', 'paper', [-0.2, 0.785, -0.12], { label: 'The rota', turn: 1.57 })], yours: [[/rubbings/, 'hold', [-0.3, 0.8, -0.2]], [/Thursday/, 'shy']], acts: [['done', { id: 'eraser', moves: [[0.7, -0.38, 0.785, -0.36], [2.6, 0.42, 0.785, -0.28]], takes: ['Esther', 0, 1.7] }]], does: ['wry'], vary: { passed: { verb: 'Pencil in a name', acts: [], does: ['heart'], yours: [[/looks at your shoes/, 'shy']] } } }),
    at(2, [2.5, 1.5, 1.9], [-0.05, 0.95, 1.05], 'Ask once more', { ...you(-0.35, 1.2, 1.7, 'stand'), adds: [thing('foxglove', 'foxglove', [0.14, 0.2, 1.1], { label: 'The white one' })], yours: [[/you had forgotten/, 'neck'], [/touch it/, 'hold', [0.12, 0.98, 1.1]]], does: [['hold', [0.12, 0.98, 1.1]], ['shy']], rest: [['hold', [0.12, 0.98, 1.1]], ['fond']] }),
  ],
  david: [
    at(1, [0.05, 1.5, 2.0], [-0.1, 0.98, -0.3], 'Put the cap back on', { ...you(-1.42, -0.12, 1.12), turn: 1, also: one('Priya', 'Business_Female_01', 1.2, -0.3, -1.57, 'sit', [[/answer ready/, 'clasp'], [/with the others/, 'sigh']], { minds: [0.3, 0.8, -0.3] }), yours: [[/blamed politely/, 'heart'], [/with the others/, 'nod']], does: [['clasp'], ['sigh']], acts: [['done', { view: [0.0, 1.5, 2.05, 0.0, -0.2, 60] }]],
      vary: { passed: { ...at({ ...landing, place: 'The meeting room', sound: ['room', 'rain'], rain: [0.4, 1.5, -2.27, 1.5, 1.4] }, [1.5, 1.5, 1.4], [0, 1.2, -1.2], 'Listen to the rain'), ...you(-0.55, -0.7, 0.9, 'stand', true), yours: [[/car park/, 'heart'], [/shoelaces/, 'down']], also: one('Priya', 'Business_Female_01', 0.45, -0.85, -1.2, 'stand', [[/All week/, 'clasp'], [/shoelaces/, 'show', [-0.5, 0.1, -0.6]]]), does: [['heart'], ['fond']], turn: 1 } } }),
    at(kitchen('Your mother’s kitchen', 0xd8c6a2, { things: [thing('book', 'book', [-0.42, 0.79, -0.2], { label: 'The little book', turn: 1.57 }), thing('money', 'paper', [-0.1, 0.785, 0.12], { label: 'The first of the month' })] }), [1.0, 1.5, 0.95], [-0.8, 0.95, -0.25], 'Close the little book', { also: one('Your mother', { face: 'Female_Adult_09', silver: 0.8, years: 0.8 }, -1, -0.2, 1.57, 'sit', [[/to the penny/, 'nod'], [/little book/, 'hold', [-0.44, 0.83, -0.26]], [/Saturdays/, 'down']], { minds: [-0.42, 0.79, -0.2] }), acts: [['done', { id: 'book', moves: [[0.6, -0.42, 0.79, -0.2], [2.2, -0.3, 0.79, -0.46]], takes: ['Your mother', 0, 2.4] }]], does: [['sigh'], ['lean']] }),
    at(2, [1.75, 1.5, 0.75], [0.0, 1.05, -1.1], 'Look at the green light', { turn: -1, also: one('Marek', 'Male_Adult_03', 0.2, -0.5, 3, 'sit', [[/reads it twice/, 'lean'], [/types “Hello”/, 'hold', [0.08, 0.8, -1.28]], [/typing/, 'lean'], [/starts\./, 'neck'], [/kettle/, 'stand']]), does: ['hold', [0.08, 0.8, -1.28]],
      vary: { act: { verb: 'Write back', turn: 1, acts: [[/kettle/, { sends: [['Marek', -0.75, -0.35, 3.0, null, 2.2]] }]], rest: [['lean'], ['clasp'], ['fond']] }, leave: { verb: 'Bring the screen along', does: ['stand'], acts: [['done', { sends: [['Marek', -0.75, -0.35, 0.8, null, 2.2]] }]], rest: [['lean'], ['clasp'], ['fond']] } } }),
  ],
  ibrahim: [
    at(0, [-3.3, 1.65, 1.5], [-0.6, 1.25, -1.8], 'Look at the hands', { ...you(0, -3.4, 0, 'stand', true), yours: [[/question that needs/, 'give', null, 'both'], [/trick/, 'give', null, 'both'], [/another judge/, 'down'], [/pages/, 'hold', [0.1, 1.22, -2.9]]], also: one('Young man', 'Male_Adult_10', -1.2, 0.3, PI - 0.3, 'stand', [[/told to say/, 'down'], [/needs neither/, 'neck'], [/trick/, 'lean'], [/watching you/, 'still']]), does: [['sigh'], ['heart']], turn: -1, vary: { passed: { verb: 'Watch the pages', turn: 1 } } }),
    at(bedroom('Your son’s room', 0x8fa9bd, { things: [thing('kite', 'kite', [-0.32, 1.0, -0.2])] }), [1.55, 1.45, -0.9], [-0.7, 0.95, 0.0], 'Put the kite away', { turn: -1, also: one('Karim', { face: 'Male_Child_02', height: 1.34 }, -0.7, -0.1, 1.9, 'stand', [[/flying/, 'glad'], [/I know, Baba/, 'nod'], [/loft/, 'down']]), acts: [[/flying/, { id: 'kite', bears: ['Karim', 0, 0.38] }], [/loft/, { sends: [['Karim', -1.5, -0.25, 0.4], ['Karim', -2.2, -0.3, 0, null, 1.9]] }]], does: ['down'], rest: [['down'], ['sad']] }),
    at(kitchen('A small kitchen', 0xb9c2ae, { sky: 'day', props: table.props.filter(([what]) => what !== 'pendant'), things: [thing('paper', 'paper', [0.3, 1.1, -1.2], { label: 'A letter' }), thing('cup', 'cup', [0.1, 0.8, 0.1], { label: 'The blue cup' })] }), [-1.9, 1.5, 1.2], [0.35, 1.05, -0.7], 'Pull out a chair', { turn: -1, also: one('Karim', KARIM, 0.55, -1.3, -0.6, 'stand', [[/very straight/, 'wry'], [/reads the first line/, 'down'], [/with his foot/, 'fond']]), acts: [[/very straight/, { id: 'paper', bears: ['Karim', 0, 1.14] }], ['done', { props: [['seat', 1, -0.2, 0.3, 0, 1.5]], sends: [['Karim', 1.3, -0.95, 0.2, null, -0.5]] }]], does: ['lean'], rest: [['heart'], ['tender']] }),
  ],
  ben: [
    at(bedroom('His bedroom', 0xb7a78f, { props: [['bed', 1.1, 1.0, 0], ['bedside', 0.2, -0.3, 0], ['seat', 0.2, 1.05, 1.57], ['lamp', 1.8, -1.0, 0], ['shelf', -1.95, 1.4, 1.57], ['window', -0.4, 2.3, 3.14]] }), [1.2, 1.2, 0.0], [0.42, 1.0, 1.05], 'Take the hand', { to: [1.15, 1.2, 0.07, 2.5, -0.12, 56], turn: -1, does: ['hold', [0.86, 0.74, 0.8]], ...you(0.2, 1.05, 1.57), yours: [[/lies open/, 'hold', [0.82, 0.73, 0.84]], [/sore/, 'hold', [0.82, 0.73, 0.84]], [/does not mention/, 'lean']],
      vary: { leave: { ...at(bedroom('His bedroom', 0xb7a78f), [0.95, 1.12, 0.95], [-2.2, 1.15, -0.25], 'Make room on the bed'), ...you(-2.72, -0.3, 1.45, 'stand', true), yours: [[/creaks/, 'neck'], [/make room/, 'lean']], acts: [['done', { sends: [['Ben', -1.0, 0.1, 0.2]] }]], does: ['heart'], turn: -1 } } }),
    at(0, [2.3, 1.55, 1.7], [-0.3, 1.1, 0.0], 'Wait for the end of the chapter', { ...you(0.6, 0.4, 2.9), yours: [[/finished the chapter/, 'hold', [0.42, 0.8, -0.1]], [/it was nothing/, 'nod']], turn: 1, also: one('Your brother', { face: 'Male_Adult_03', years: 0.4 }, -1.15, -0.1, -PI / 2 + 0.9, 'stand', [[/ask you something/, 'neck'], [/spines/, 'show', [-2.4, 1.4, -0.1]], [/it was nothing/, 'shy']]), acts: [['done', { sends: [['Your brother', -1.75, -0.35, 0.1, null]] }], [/it was nothing/, { sends: [['Your brother', -0.95, 0.35, 1.6, null, 1.5]] }]], rest: [['neck'], ['shy']], does: ['show', [-2.4, 1.4, -0.1]] }),
    at({ kind: 'yard', place: 'The fence', tempo: 'still', size: [9, 8, 4], floor: 'turf', wall: 0xb9ad98, sky: 'day', light: [0xfff0d4, 2.6], sound: ['birds', 'wind'], people: [], things: [thing('plank', 'plank', [0.32, 1.02, -0.62], { turn: 0.3 })], props: [['hedge', 0, -3.6, 0], ['tree', 3.2, -2.6, 0], ['pots', -2.6, -1.4, 0]] }, [-1.5, 1.6, 2.1], [0.45, 1.1, -0.7], 'Say “left a bit”', { ...you(1.55, -1.18, -1.17, 'stand', true), holding: [1.3, 1.03, -0.95], yours: [], turn: -1, also: one('Your neighbour', { face: 'Female_Adult_07', years: 0.6 }, -0.95, -0.35, 1.9, 'stand', [], { holds: [-0.66, 1.03, -0.3] }), acts: [['done', { id: 'plank', moves: [[0.6, 0.32, 1.02, -0.62], [2.4, 0.2, 1.05, -0.28]], takes: null, pulls: [['Your neighbour', -0.76, 1.06, 0.03], ['Ben', 1.16, 1.06, -0.6]] }]], does: ['glad'] }),
  ],
  julia: [
    at({ of: 'julia', n: 0 }, [-0.75, 1.6, 2.2], [0.55, 0.95, -0.2], 'Unfold the napkin', { ...you(0, -0.9, 0, 'sit', true), also: [one('Anton', { face: 'Male_Adult_05', years: 0.5 }, -1.1, 0, PI / 2, 'sit', [[/eating any more/, 'still']]), one('Marguerite', MARGUERITE, 1.1, 0, -1.57, 'sit', [[/forgotten how/, 'neck'], [/puts it anyway/, 'lean'], [/right place/, 'glad'], [/until the car/, 'down']])], yours: [[/eating any more/, 'lean'], [/puts it anyway/, 'heart'], [/right place/, 'show', [0.4, 1.0, 0]]],
      vary: { act: { verb: 'Say it anyway', turn: -1, does: [['clasp'], ['tender']] }, leave: { verb: 'Hold it a little longer', turn: 1, does: [['heart'], ['down']] } } }),
    at(1, [0.75, 1.35, -0.1], [-1.1, 0.85, -1.8], 'Hold the bag', { turn: 1, also: one('Marguerite', MARGUERITE, -1.45, -1.8, 0, 'sit', [[/forty years/, 'shape'], [/This morning/, 'bear', null, 'both']]), acts: [['done', { props: [['handbag', -0.75, -1.8, -0.42, 0.34, 0.6, 0.12]] }]], does: [['bear', null, 'both'], ['tender']] }),
    at(kitchen('A birthday in March', 0xc9b6bf, { sky: 'day', things: [thing('purple', 'paper', [-0.12, 0.79, -0.12], { label: 'An envelope', turn: 1.2 }), thing('bill', 'paper', [-0.1, 0.785, 0.28], { label: 'A bill' }), thing('cup', 'cup', [-0.45, 0.8, 0.16], { label: 'The blue cup' })] }), [0.95, 1.5, 0.9], [-0.7, 0.95, -0.2], 'Open the purple one', { turn: -1, also: one('Anton', { face: 'Male_Adult_05', years: 0.5 }, -1.0, -0.2, 1.57, 'sit', [[/Bills/, 'sigh'], [/right day/, 'hold', [-0.3, 0.82, -0.16]]], { minds: [-0.12, 0.79, -0.12] }), acts: [['done', { id: 'purple', moves: [[0.6, -0.12, 0.79, -0.12], [2.4, -0.45, 1.0, -0.2, 0.7]], takes: ['Anton', 0, 30] }]], does: ['glad'] }),
  ],
  olga: [
    at(1, [1.2, 1.45, 1.1], [-0.42, 0.9, -0.5], 'Point at one', { ...you(-0.8, 0.5, 1.9), yours: [[/eyes are shut/, 'fond'], [/not said a word/, 'face']], adds: [['packetA', 0.05], ['packetB', 0.3], ['packetC', 0.55]].map(([id, x], i) => thing(id, 'seeds', [x, 0.46, -1.02 + 0.04 * (i % 2)], { label: 'A packet of seeds', turn: 0.2 * (i - 1) })), vary: {
      act: { turn: 1, shut: true, shows: [' ', [[/./, 'show', [0.05, 0.5, -1.0]]]], also: one('The girl', 'Female_Child_02', 0.0, -0.45, 1.3, 'stand', [[/Her finger/, 'hold', [0.3, 0.52, -1.0]], [/not said a word/, 'glad']]), rest: [['hold', [0.3, 0.52, -1.0]], ['glad']] },
      leave: { verb: 'Make her a little taller', turn: -1, also: one('The girl', 'Female_Child_02', -0.4, -0.35, 0.75, 'stand', [[/told her mother/, 'heart'], [/taller/, 'up']]), does: [['up'], ['glad']] } } }),
    at({ ...night, place: 'Your sister’s street', size: [4.6, 4.2, 2.6], floor: 'parquet', wall: 0xbfa98e, sound: ['room', 'clock'], props: [['window', 0.2, -2.1, 0], ['lamp', -1.75, -1.6, 0], ['bedside', 1.35, -1.55, 0], ['rug', 0, -0.2, 0], ['shelf', -2.1, 0.7, 1.57]], things: [{ id: 'cradle', make: 'phone', at: [1.35, 0.72, -1.5], label: 'The telephone', text: '' }, thing('receiver', 'phone', [1.35, 0.8325, -1.546], { turn: -PI / 2 })] }, [-1.0, 1.5, 1.0], [0.95, 1.05, -1.4], 'Lift the receiver', { turn: -1, also: one('Vera', 'Female_Adult_09', 0.78, -1.3, 1.9, 'stand', [[/lamp on in the hall/, 'neck'], [/listens to hear/, 'quiet']], { minds: [-0.4, 1.3, 0.4] }), acts: [[/listens to hear/, { id: 'receiver', moves: [[0.4, 'home'], [1.5, 'ear', -1.25], [5, 'ear', -1.25], [6.4, 'home']], takes: ['Vera', 0.2, 6.6] }]], does: [['face']], rest: [['hold', [1.3, 0.84, -1.5]], ['tender']] }),
    at(kitchen('A kitchen, long ago', 0xd9c9a4, { sky: 'dusk', props: [...table.props, ['ludo', 0.05, -0.2, 0]] }), [1.02, 1.3, -0.12], [-0.62, 0.86, -0.2], 'Play another round', { ...you(-1, -0.2, 1.57), yours: [[/losing at Ludo/, 'neck'], [/seen you cheat/, 'hold', [-0.06, 0.87, -0.14]], [/wrong way/, 'shy']], does: [['hold', [-0.06, 0.87, -0.14]], ['wry']] }),
  ],
  rosa: [
    at({ ...bedroom('A doorstep', 0xcdb193), floor: 'parquet', props: [['boxes', 1.5, 1.2, 0.3], ['boxes', 1.6, -1.6, -0.2], ['lamp', 1.8, 0.2, 0], ['window', 0.4, -2.3, 0], ['table', 0.5, -0.7, 1.57]], things: [thing('pot', 'pot', [-1.75, 0, -0.36], { label: 'A pot, with a cloth round the lid' }), thing('plateA', 'dish', [1.35, 0.5, -1.3]), thing('plateB', 'dish', [1.35, 0.515, -1.3])] }, [1.0, 1.55, 1.9], [-0.35, 1.05, -0.5], 'Unpack two plates', { turn: -1, also: one('Your neighbour', 'Female_Adult_15', -1.15, -0.2, -1.7, 'stand', [[/cloth round the lid/, 'heart'], [/unpacked the plates/, 'neck'], [/unpacks two/, 'fond']], { minds: [-1.75, 0.2, -0.36] }),
      acts: [[/not unpacked/, { id: 'pot', bears: ['Your neighbour', 0.2, 1.0, 5.6], sends: [['Your neighbour', -0.32, -0.72, 1.4]] }], ['done', { id: 'pot', moves: [[0.2, 0.05, 1.0, -0.72], [1.2, 0.22, 0.79, -0.72]] }], ['done', { id: 'plateA', moves: [[1.2, 1.35, 0.5, -1.3], [3, 0.42, 0.79, -1.1]] }], ['done', { id: 'plateB', moves: [[2.4, 1.35, 0.515, -1.3], [4.4, 0.42, 0.79, -0.28]] }]], does: ['show', [0.42, 0.9, -1.1]], rest: [['hold', [0.3, 0.84, -0.95]], ['fond']] }),
    at(0, [-1.5, 1.4, 2.0], [0.7, 0.95, 0.4], 'Ask if it is ready', { ...you(1.25, 1.1, -2.6, 'stand', true), yours: [[/asked eleven times/, 'glad'], [/gone to look/, 'show', [1.0, 0.45, 0.1]]], also: [one('The girl', 'Female_Child_02', -0.3, -0.05, 0.9, 'stand', [[/if it is ready/, 'up']]), one('Boy', 'Male_Child_01', -0.15, 0.7, 1.5, 'stand', [[/if it is ready/, 'show', [1.0, 0.45, 0.1]], [/gone to look/, 'lean']])], acts: [[/gone to look/, { sends: [['Rosa', 1.35, 0.95, 0.2]] }]], does: [['up'], ['ask']], turn: -1 }),
    at(kitchen('The letter desk', 0xb9b6a0, { sky: 'day', things: [thing('box', 'carton', [-0.15, 0.78, -0.5]), ...[0, 1, 2].map((i) => thing('letter' + i, 'paper', [-0.12 + i * 0.03, 0.785 + i * 0.003, 0.05 + i * 0.09], { label: 'A letter', turn: 1.2 + i * 0.3 }))] }), [1.0, 1.5, 0.95], [-0.7, 0.95, -0.2], 'Open the shoebox', { turn: 1, also: one('Daniel', { face: DANIEL, years: 0.5 }, -1, -0.2, 1.57, 'sit', [[/shoebox/, 'hold', [-0.3, 0.98, -0.45]], [/size of the door/, 'shape']]), acts: [['done', { id: 'letter2', moves: [[0.5, -0.06, 0.79, 0.23], [2.2, -0.42, 1.0, -0.1, 0.6]], takes: ['Daniel', 0, 30] }]], does: ['lean'],
      vary: { act: { ...at(upstairs('The letter desk', { things: [thing('rail', 'rail', [-0.1, 0, 0.1], { turn: -0.35 }), thing('fence', 'paper', [0.2, 1.2, -0.5], { label: 'A page you added', text: '“I would like to see you.” You wrote it last night. You have not posted it.' })] }), [-1.35, 1.5, 1.5], [0.2, 1.1, -0.6], 'Read it once more'), also: one('Daniel', { face: DANIEL, years: 0.5 }, 0.2, -0.75, -0.5, 'stand', [[/on the stairs/, 'down'], [/see you/, 'tender']]), acts: [[/on the stairs/, { id: 'fence', bears: ['Daniel', 0, 1.07] }], [/turns round again/, { sends: [['Daniel', 0.95, -0.55, 0.3], ['Daniel', 0.55, 0.05, 0.4, null, -0.6]] }]], rest: [['heart'], ['glad']], does: ['fond'], turn: 1 } } }),
  ],
})
/** What one is left with after each evening: one more small thing seen, or something to wonder about. Nobody waits for an answer. Where the evening went another way, so does this. */
const ASK = {
  ana: ['He still has the sentence. It has kept.', 'It was late when she turned the chair back toward the room.', 'What do you think he heard, on the stairs?'],
  peter: ['There was room left in the box.', 'They left the door propped open until after supper.', 'The important thing she told you a little later, as if in passing.'],
  tomas: ['You were playing rather well that evening, by the way.', 'She never let on how much of it she had heard.', 'She knew which stair creaks, and left that one out.'],
  samuel: ['Which two would you have guessed?', 'It is still the bench that nobody uses. Somebody has wiped it, though.', 'Number five has a grey patch where it was wrong. He is prouder of that one than of all the rest.'],
  nina: [{ '': 'The chair was kept until they called her name, and a little longer.', act: 'The cat has heard it twice by now.' }, 'The curtains came open on the Friday.', 'These days it is she who looks out for whoever is new.'],
  esther: ['He knew your shoes before he knew your name.', 'She has bought one of the same make.', 'What is the white one called?'],
  david: ['The pen stayed shut for the rest of the meeting.', 'It is a narrow column. A Saturday would fit.', 'Towards morning the kettle was warm in both kitchens.'],
  ibrahim: ['It was not a trick. He has thought about that since.', 'Where is the kite now?', 'How do you think the second line goes?'],
  ben: ['There was plenty of room on the bed.', 'What do you think it was, when it was nothing?', 'It is a straight fence, all but one plank. She likes that plank.'],
  julia: [{ '': 'What do you think is folded up in that napkin?', act: 'Who at that table breathed out?', leave: 'How far is it from the table to the car?' }, 'What do you think she was really holding?', 'He has kept the envelopes as well, every one of them in purple ink.'],
  olga: [{ '': 'Who still knocks twice?', act: 'Which packet would you have pointed at?', leave: 'How tall do you think Vera is by now?' }, 'It was working. It had been working all along.', 'The child won, and has never said a word about it.'],
  rosa: ['Who might sit down at the second plate?', 'How does one know that something is ready?', 'What would the door look like this year?'],
}
export const idOf = (person) => person?.life || (person?.preset === 'Ana' ? 'ana' : person?.preset)
export const lifeFor = (person) => presets.find((p) => p.id === idOf(person))
/** The memory `i` of whoever this is: where it is, what is said there, and how it was, as that person lived it. */
/** Until something is done they are taken up with what is before their hands. Then they look up (chair.js). */
const busy = ({ at: [x, z], face, pose }) => [x + 0.9 * Math.sin(face), pose === 'sit' ? 0.75 : 0.95, z + 0.9 * Math.cos(face)]
export function memory(person, i) {
  const life = lifeFor(person)
  if (!life) return null
  const [place, text] = life.review[i],
    own = life.turn?.review?.[person.turn],
    chose = own?.[0] === i,
    passed = !chose && person.acted === false && life.passedBy?.[0] === i,
    kept = evenings[life.id]?.[i] ?? {},
    e = { ...kept, ...kept.vary?.[chose ? person.turn : passed ? 'passed' : ''] },
    way = chose ? person.turn : '', ask = ASK[life.id][i],
    desc = typeof e.room === 'number' ? life.scenes[e.room] : e.room?.of ? presets.find((p) => p.id === e.room.of).scenes[e.room.n] : e.room
  return {
    ...e, i, place,
    ask: ask[way] ?? ask[''] ?? ask,
    text: e.text?.[person.turn] ?? (chose ? own[1] : passed ? life.passedBy[1] : text),
    desc: e.adds?.length ? { ...desc, things: [...(typeof e.room === 'number' || e.room?.of ? [] : desc.things ?? []), ...e.adds] } : desc,
    with: { people: [...(e.you ? [{ smile: 0.22, minds: e.you.sees ? null : busy(e.you), ...e.you, says: e.yours, holds: e.holding, name: life.name, look: life.look, line: '' }] : []), ...[e.also ?? []].flat().map((who) => ({ smile: 0.2, ...who }))], passing: undefined },
  }
}
