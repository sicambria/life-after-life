// The opening stands in the page itself, so it is seen before the game has arrived. This writes it there when the page is
// served or built: its drawings, its style, its words in every language and its small script (menu/opening.css, .js).
import { readFileSync } from 'node:fs'
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')

// Beings of light: a head, and a robe that fades before it reaches the ground. About 80 high, standing on 0.
const figure = (x, y, size, tint = 'warm', open = false, flip = 1) =>
  `<g transform="translate(${x} ${y}) scale(${size * flip} ${size})"><ellipse cy="-44" rx="30" ry="48" fill="url(#o-halo-${tint})"/>` +
  (open ? ['', ' transform="scale(-1 1)"'].map((turn) => `<path${turn} d="M-6-64C-15-64-23-71-29-80C-27-64-20-51-7-46Z" fill="url(#o-${tint})" opacity=".75"/>`).join('') : '') +
  `<path d="M0-68C8-68 10-60 10-52C11-34 15-16 19 0Q0 7-19 0C-15-16-11-34-10-52C-10-60-8-68 0-68Z" fill="url(#o-${tint})"/>` +
  `<path d="M0-62C3-46 2-24-2 0M5-60C8-42 9-22 9 0" fill="none" stroke="#fff" stroke-width=".5" opacity=".35"/>` +
  `<circle cy="-75" r="12" fill="url(#o-glow-${tint})" opacity=".55"/><circle cy="-75" r="10.5" fill="none" stroke="#fff3cf" stroke-width=".5" opacity=".55"/><ellipse cy="-74.6" rx="4.9" ry="6.3" fill="url(#o-face)"/></g>`
const layer = (name, body) => `<svg class="o-${name}" viewBox="-50 -50 100 100">${body}</svg>`
const around = (n, draw, from = 0) => Array.from({ length: n }, (_, i) => draw((i / n) * 360 + from, i)).join('')
const at = (angle, radius, squash = 1) => [Math.sin((angle * Math.PI) / 180) * radius, -Math.cos((angle * Math.PI) / 180) * radius * squash].map((v) => +v.toFixed(2))
const light = (x, y, r, tint = 'warm') => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#o-glow-${tint})"/>`
const line = 'fill="none" stroke="#f6dca0"'
// The same scatter of stars every time.
const stars = (n, seed, r) => {
  let s = seed
  const next = () => (s = (s * 16807) % 2147483647) / 2147483647
  return `<path d="${Array.from({ length: n }, () => `M${(next() * 100).toFixed(1)} ${(next() * 100).toFixed(1)}h.01`).join('')}" stroke="#fff" stroke-linecap="round" stroke-width="${r}" vector-effect="non-scaling-stroke"/>`
}
const tints = { warm: ['#fff6dc', '#f5cf8a'], rose: ['#ffeef0', '#e9a3ab'], sea: ['#eafffb', '#7fd0cb'], violet: ['#f5efff', '#a99be6'] }
const names = Object.keys(tints)
const defs = Object.entries(tints).map(([n, [pale, deep]]) =>
  `<linearGradient id="o-${n}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fffdf6" stop-opacity=".96"/><stop offset=".4" stop-color="${pale}" stop-opacity=".72"/><stop offset="1" stop-color="${deep}" stop-opacity="0"/></linearGradient>` +
  `<radialGradient id="o-halo-${n}"><stop stop-color="${deep}" stop-opacity=".5"/><stop offset=".5" stop-color="${deep}" stop-opacity=".16"/><stop offset="1" stop-color="${deep}" stop-opacity="0"/></radialGradient>` +
  `<radialGradient id="o-glow-${n}"><stop stop-color="#fff"/><stop offset=".16" stop-color="${pale}"/><stop offset=".36" stop-color="${deep}" stop-opacity=".42"/><stop offset="1" stop-color="${deep}" stop-opacity="0"/></radialGradient>`).join('') +
  `<radialGradient id="o-earth" cx=".38" cy=".06" r=".95"><stop stop-color="#bfeaf0"/><stop offset=".16" stop-color="#5fa9bd"/><stop offset=".45" stop-color="#1f5f7d"/><stop offset="1" stop-color="#08203a"/></radialGradient>` +
  `<radialGradient id="o-air"><stop offset=".86" stop-color="#9be3ee" stop-opacity=".55"/><stop offset=".92" stop-color="#9be3ee" stop-opacity=".2"/><stop offset="1" stop-color="#9be3ee" stop-opacity="0"/></radialGradient>` +
  `<linearGradient id="o-hill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f3cf9a" stop-opacity=".6"/><stop offset=".3" stop-color="#4b8a83" stop-opacity=".62"/><stop offset="1" stop-color="#0b2b33" stop-opacity="0"/></linearGradient>` +
  `<linearGradient id="o-far" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f0b7a6" stop-opacity=".5"/><stop offset="1" stop-color="#4b6f8a" stop-opacity="0"/></linearGradient>` +
  `<linearGradient id="o-thread" gradientUnits="userSpaceOnUse" x1="14" y1="-50" x2="-28" y2="22"><stop stop-color="#fff3cf" stop-opacity="0"/><stop offset=".3" stop-color="#fff3cf"/><stop offset="1" stop-color="#f5cf8a" stop-opacity=".7"/></linearGradient>` +
  `<linearGradient id="o-ray" x1="0" y1="1" x2="0" y2="0"><stop stop-color="#fff3cf" stop-opacity=".5"/><stop offset="1" stop-color="#fff3cf" stop-opacity="0"/></linearGradient>` +
  `<radialGradient id="o-face" cy=".4"><stop stop-color="#fff"/><stop offset="1" stop-color="#fdebc8" stop-opacity=".88"/></radialGradient>` +
  `<radialGradient id="o-leaf" cx=".4" cy=".3"><stop stop-color="#fff6d0" stop-opacity=".8"/><stop offset=".45" stop-color="#bfe6c0" stop-opacity=".5"/><stop offset="1" stop-color="#5fb3a6" stop-opacity=".08"/></radialGradient>` +
  `<clipPath id="o-pane"><circle r="8"/></clipPath>`

const rosette = (r, n) => around(n, (a) => `<ellipse cy="${-r / 2}" rx="${r / 4.2}" ry="${r / 2}" transform="rotate(${a})"/>`)
// Three lives one might live: by the sea, in the hills, in a lit street.
const panes = [
  ['sea', -31, -23, '<path d="M-9 2H9V9H-9Z" fill="#3b94a0"/><path d="M-3 1.6Q0 3.6 3.4 1.6ZM0 1V-4.4L2.8 .6Z" fill="#fff6dc"/><circle cx="4" cy="-4" r="1.3" fill="#ffe7b0"/>'],
  ['warm', 0, -35, '<path d="M-9 5L-4-2L-1 1L4-5L9 3V9H-9Z" fill="#7a9a7c"/><path d="M-3.4 6V2.9L-1.2 1L1 2.9V6Z" fill="#fff6dc"/><path d="M4.6 6V2.5M4.6 3.4A2 2.4 0 1 1 4.7 3.4" stroke="#dff0c4" fill="#a8c78a" stroke-width=".5"/>'],
  ['violet', 31, -23, '<path d="M-7 9V-1H-3V-4H1V9ZM2 9V0H6V9Z" fill="#6e66a6"/><path d="M-6 2h1M-6 5h1M-2-1h1M-2 2h1M-2 5h1M3.4 3h1M3.4 6h1" stroke="#ffe7b0" stroke-width="1"/>'],
]
const leaves = [[-13, -19, 8], [12, -20, 8.5], [-8, -27, 9], [8, -28, 9], [0, -33, 9.5], [0, -22, 9], [-17, -24, 5], [17, -26, 5]]
const tree = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><circle cy="-25" r="27" fill="url(#o-halo-sea)"/><path d="M-1.5 0C-.5-7-.5-12-.3-16C-3-19-7-21-10-22C-6-22-2-20-.1-18L0-27L.5-18C3-21 7-23 10-24C6-21 2-19 .8-15C.7-10 .8-5 1.9 0Z" fill="#ffe3b0" opacity=".85"/>${leaves.map(([a, b, r]) => `<circle cx="${a}" cy="${b}" r="${r}" fill="url(#o-leaf)"/>`).join('')}</g>`
const spark = (n, x, y, tint) => `<svg class="o-spark" style="--n:${n}" viewBox="-50 -50 100 100">${light(x, y, 4.4, tint)}</svg>`

const scenes = [
  // Home: a circle of companions, in light.
  layer('wheel', `<g ${line} stroke-width=".16" opacity=".62">${rosette(46, 16)}<circle r="46"/><circle r="30"/></g>`) +
    layer('wheel back', `<g ${line} stroke-width=".14" opacity=".5">${rosette(27, 12)}</g>`) +
    layer('breathe', `<circle r="34" fill="url(#o-halo-warm)"/>` + [-64, -38, -13, 13, 38, 64].map((a, i) => figure(...at(a, 33, 0.42).map((v, k) => v + k * 12), 0.24, names[i % 4])).join('')) +
    layer('breathe late', [-112, -140, 140, 112].map((a, i) => figure(...at(a, 33, 0.5).map((v, k) => v + k * 13), 0.34, names[(i + 1) % 4])).join('')),
  // Planning: three wise friends, and the lives one might choose between.
  layer('wheel', `<g ${line} stroke-width=".18" opacity=".5"><circle cy="0" r="44"/><circle r="41.5" stroke-dasharray=".3 2.3" stroke-width="1.6"/><circle r="36"/>${around(3, (a) => `<path d="M0-44L38.1 22H-38.1Z" transform="rotate(${a / 3})"/>`)}</g>`) +
    layer('breathe', figure(-21, 27, 0.4, 'sea') + figure(21, 27, 0.4, 'violet') + figure(0, 21, 0.45, 'warm')) +
    layer('paths', `<g ${line} stroke-width=".3" opacity=".75"><path d="M0 25C-20 20-34 6-31-14M0 25C20 20 34 6 31-14"/></g>`) +
    panes.map(([tint, x, y, view], i) => `<svg class="o-pane${i === 1 ? ' chosen' : ''}" style="--n:${i}" viewBox="-50 -50 100 100"><g transform="translate(${x} ${y})"><circle r="15" fill="url(#o-halo-${tint})"/><g clip-path="url(#o-pane)"><circle r="8" fill="${tints[tint][1]}" opacity=".55"/>${view}</g><circle r="8" ${line} stroke-width=".35"/></g></svg>`).join(''),
  // Crossing: along a thread of light, toward the Earth.
  layer('rise', `<g ${line} stroke-width=".22" opacity=".55"><path d="M-40 30V12M-22-6V-20M31 8V-12M42-20V-31M18 32V21M-33-30V-38M6-2V-10"/></g>`) +
    layer('earth', `<circle cx="-6" cy="84" r="71" fill="url(#o-air)"/><circle cx="-6" cy="84" r="61" fill="url(#o-earth)"/><g fill="none" stroke="#fff" stroke-linecap="round" opacity=".38"><path d="M-44 43Q-26 33-8 34M-20 41Q0 35 18 40M12 31Q26 33 36 42M-34 50Q-18 45-6 47" stroke-width="1.3"/><path d="M-30 37Q-20 32-12 31M20 47Q30 48 38 54" stroke-width=".7"/></g>`) +
    layer('thread', `<path d="M14-50L-28 22" stroke="url(#o-thread)" stroke-width="2.6" opacity=".2"/><path d="M14-50L-28 22" stroke="url(#o-thread)" stroke-width=".5"/>`) +
    layer('bloom', light(-28, 22, 15)),
  // A whole life: small and held, among friends, tending something, old and still giving.
  layer('breathe', `<circle cx="14" cy="-4" r="46" fill="url(#o-halo-rose)"/>` + light(14, -8, 17)) +
    layer('hills', `<path d="M-330 24C-250 4-190 34-130 20C-96 2-78 10-52 6C-30 2-18-6 4 2C30 10 44-4 70 4C96 12 110 4 130 14C190 28 250 2 330 20V60H-330Z" fill="url(#o-far)"/>`) +
    layer('near', `<path d="M-330 22C-250 34-190 42-130 28C-90 14-60 24-36 20C-10 16 6 24 28 18C50 12 90 22 130 16C190 8 250 30 330 20V76H-330Z" fill="url(#o-hill)"/>` +
      figure(-38, 24, 0.27, 'rose') + figure(-31.6, 24, 0.14, 'warm') + `<path d="M-36 13Q-33.6 15.4-32.4 17.6" stroke="#fff6dc" stroke-width=".6" fill="none"/>` +
      figure(-15, 23, 0.27, 'sea') + figure(-5, 23, 0.27, 'violet') + light(-10, 14, 3.4) +
      figure(11, 24, 0.27, 'warm') + tree(17.6, 24, 0.24) +
      tree(37, 21, 0.95) + figure(33.5, 23, 0.25, 'violet') + figure(39.5, 23.4, 0.15, 'rose')) +
    [[-35, 8, 'rose'], [-10, 8, 'sea'], [15, 8, 'warm'], [37, 4, 'violet']].map(([x, y, tint], i) => spark(i, x, y, tint)).join(''),
  // Home again: what was lived opens like a flower, and everyone shares in it.
  layer('wheel', around(18, (a, i) => `<path d="M-1.6 0L0-${i % 2 ? 58 : 46}L1.6 0Z" fill="url(#o-ray)" transform="rotate(${a})"/>`)) +
    layer('breathe', [-1, 1].map((side) => figure(side * 37, 30, 0.42, side < 0 ? 'sea' : 'rose', true) + figure(side * 20, 36, 0.48, side < 0 ? 'violet' : 'warm', true)).join('')) +
    layer('paths', `<g ${line} stroke-width=".25" opacity=".7">${[-37, -20, 20, 37].map((x) => `<path d="M0-6Q${x * 0.7}-14 ${x} ${Math.abs(x) > 30 ? 2 : 4}"/>`).join('')}</g>`) +
    layer('petals', `<g transform="translate(0 -6)">${around(8, (a, i) => `<path d="M0 0C-7-7-6-17 0-22C6-17 7-7 0 0Z" fill="${tints[names[i % 4]][1]}" stroke="#fff6dc" stroke-width=".25" opacity=".5" transform="rotate(${a})"/>`)}</g>`),
  // Rest, and the round of lives: each one a light on the same ring.
  layer('wheel', `<g ${line} stroke-width=".3"><circle r="31" opacity=".8"/><circle r="33.4" opacity=".4" stroke-dasharray=".2 1.6"/></g><g ${line} stroke-width=".14" opacity=".6">${rosette(31, 20)}</g>` + around(7, (a, i) => light(...at(a, 31), 5.4, names[i % 4]))) +
    layer('next', light(0, -31, 9) + `<path d="M0-31V-41" stroke="#fff3cf" stroke-width=".3"/>`),
]
/** Read aloud by Lia where a voice has been chosen for the language (tools/narrate.mjs). */
export const captions = [
  'The story begins at home, in light, among those who know you.',
  'With wise friends beside you, you look at the lives you might live. You are free to choose, and free to wait.',
  'You choose, and a thread of light leads you to the Earth.',
  'You live a whole life. You love, you learn, you lose your way and find it, and each day becomes light.',
  'After a long, whole life, you bring home all that you lived, and share it as a gift.',
  'There is time to rest and to learn. When you are ready, a new story can begin.',
]
/** What the opening's own script says. Everything else stands in the drawing below with `data-say`. */
const said = [
  'Life after Life', 'Gathering the light…', 'Opening the valley…', 'The world is open. Enter whenever you wish.', 'Language', 'Loading',
  'This device may have less than this world needs, so lighter graphics are on. You are welcome to continue. The world may move slowly, or close by itself.',
  'This browser is drawing without the graphics card, so lighter graphics are on, and the world may move very slowly. Turning on hardware acceleration in the browser’s settings usually helps.',
  'Last time, the world closed before it had opened. Closing other tabs and choosing lighter graphics may help.',
  'Last time, the world closed before it had opened. Lighter graphics are on, and closing other tabs may help too.',
  'The connection looks slow, so this first opening may take several minutes. The story keeps you company.',
  'The world moved slowly on this device, so lighter graphics are on. You are welcome to continue.',
  'This browser cannot show the 3D world. A current version of Chrome, Edge, Firefox or Safari can, best of all on a computer.',
  'The world could not open this time. Trying again often helps, and so does closing other tabs.',
  'Part of the world did not arrive. Please check the connection and try again.',
]
/** For whoever would like to know more first: what this is, and the ways in, in the order and with the names of the menu. */
const about = 'Life after Life is a calm, gentle game where you live through the last day of a story and then explore a peaceful world beyond it, practising compassion along the way.'
const ways = [
  ['Start', 'Choose one of twelve people, or create your own. Live a last day with them, then see what may come after.'],
  ['Explore', 'Walk or fly through a valley of light and on to other planets, and meet people from history in imagined conversations.'],
  ['Meditate', 'Rest in a quiet place of your choice, with music or in silence.'],
  ['Learn', 'Practise listening, asking and caring in short everyday scenes. This part is still an early version.'],
]
const free = 'Nobody wins or loses here. You can pause, go back or leave at any time. Your story is saved only on this device, and you can return to it with Load.'
/** The least that should do. Estimates, a little above what opening.js takes for a weak device, which a browser tells only in part: change both together. */
const needs = [
  ['Phone or tablet', '6 GB of memory and eight processor cores, or an iPhone 12, iPad Air 4 or newer.'],
  ['Computer', '8 GB of memory and a graphics chip from 2018 or newer.'],
  ['Browser', 'A current version of Chrome, Edge, Firefox or Safari, with hardware acceleration on.'],
]
const estimate = 'These are estimates, as we have not tried many devices yet. You can change the graphics at any time in Settings.'
const care = 'If this stirs something heavy, please pause and talk with someone you trust. Free crisis lines by country: findahelpline.com'
const say = (tag, text, more = '') => `<${tag}${more} data-say="${text}">${text}</${tag}>`
const list = (rows) => `<dl>${rows.map(([name, text]) => say('dt', name) + say('dd', text)).join('')}</dl>`
const markup = `<svg class="o-defs" width="0" height="0" aria-hidden="true"><defs>${defs}</defs></svg>
<div class="o-view" aria-hidden="true"><div class="o-sky"><i class="o-aurora"></i><i class="o-aurora two"></i>${[[90, 7, 1.3], [50, 91, 2.1]].map(([n, seed, r], i) => `<svg class="o-stars${i ? ' two' : ''}" viewBox="0 0 100 100" preserveAspectRatio="none">${stars(n, seed, r)}</svg>`).join('')}<i class="o-dawn"></i></div>
<div class="o-stage"><div class="o-scenes">${scenes.map((s, i) => `<div class="o-scene" style="--s:${i}">${s}</div>`).join('')}</div><div class="o-soul"><b><i></i></b></div></div></div>
<div class="o-title">${say('div', 'Life after Life')}${say('div', 'An imagined journey, inspired by many traditions')}</div>
<div class="o-foot">
<div class="o-words">${captions.map((c, i) => say('p', c, ` style="--s:${i}"`)).join('')}</div>
<section class="o-note" role="alert" hidden><p></p><div>${say('button', 'Use lighter graphics', ' type="button" class="o-lighter"')}${say('button', 'Continue', ' type="button" class="o-asis"')}${say('button', 'Try again', ' type="button" class="o-again"')}</div></section>
<div class="o-gate"><div class="o-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100"><i></i></div><p class="o-status" role="status"></p><div>${say('button', 'Enter', ' type="button" class="o-enter" hidden')}${say('button', 'What is this game?', ' type="button" class="o-more" aria-haspopup="dialog"')}</div></div>
<div class="o-bar"><div class="o-languages" role="group"></div>
<div class="o-choices">${say('button', 'Gentle motion', ' type="button" data-pref="gentle"')}${say('button', 'Lighter graphics', ' type="button" data-pref="lighter"')}${say('button', 'Sound', ' type="button" data-pref="sound"')}</div></div>
</div>
<dialog class="o-about" aria-labelledby="o-about-title">
${say('h2', 'What is this game?', ' id="o-about-title"')}${say('p', about)}
${say('h3', 'Ways to play')}${list(ways)}
${say('p', free)}
${say('h3', 'What this world needs')}${list(needs)}${say('p', estimate)}
${say('p', care, ' class="o-care"')}
${say('button', 'Back to the story', ' type="button" class="o-back" autofocus')}
</dialog>
<dialog class="o-about o-needs" aria-labelledby="o-needs-title" aria-describedby="o-why">
${say('h2', 'What this world needs', ' id="o-needs-title"')}<p class="o-why" id="o-why"></p>
${list(needs)}${say('p', estimate)}
${say('button', 'Continue', ' type="button" class="o-go" autofocus')}
</dialog>`

function words() {
  const catalog = JSON.parse(read('./shared/messages.json')),
    all = new Set([...said, ...[...markup.matchAll(/data-say="([^"]+)"/g)].map((m) => m[1])])
  const out = {}
  for (const text of all) {
    out[text] = catalog[text]
    for (const code of ['es', 'hu', 'pt', 'zh', 'ja', 'fr']) if (!out[text]?.[code]) throw Error(`The opening says “${text}” without a translation (${code}).`)
  }
  return JSON.stringify(out).replaceAll('<', '\\u003c')
}
// A sentence in the script that the list above does not know would stay English everywhere.
for (const [, text] of read('./menu/opening.js').matchAll(/'([A-Z][^'\n]* [^'\n]*)'/g)) if (!said.includes(text)) throw Error('The opening says this without a translation: ' + text)
export default {
  name: 'opening',
  transformIndexHtml: {
    order: 'post',
    handler(html) {
      // A style sheet in the head holds the whole page back until it has arrived. The game's own come after the opening.
      const sheets = []
      html = html.replace(/[ \t]*<link rel="stylesheet"[^>]*>\n?/g, (tag) => (sheets.push(tag.trim()), ''))
      if (!html.includes('<!--opening-->') || !sheets.length) throw Error('The page has no place for the opening')
      const script = read('./menu/opening.js').replace('__WORDS__', words).replace('__CAPTIONS__', () => JSON.stringify(captions))
      return html
        .replace('</head>', () => `<style id="opening-style">${read('./menu/opening.css')}</style>\n</head>`)
        .replace('<!--opening-->', () => `<div id="loading">${markup}</div>\n<script>${script}</script>\n${sheets.join('\n')}`)
    },
  },
}
