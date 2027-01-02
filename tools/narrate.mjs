// Renders every recorded line of the game into data/narration/<key>.mp3, and says which voice reads it in data/narration/index.json.
// English and Spanish: Kyutai Pocket TTS, a voice of its own for each person. Hungarian: Piper, which Pocket TTS
// does not speak. data/narration/piper/ holds the same English and Spanish lines read by Piper, for whoever chooses it in Settings.
// Children's lines stay caption-only: no local model meets the quality floor for a child's voice.
// Run: node tools/narrate.mjs [--force | --force=<voice>,<voice>] [--only=pocket|piper]. Needs uv, ffmpeg and the Piper CLI.
import { execFileSync, spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { presets, common, concepts, neutral } from '../src/life/presets.js'
import { lines } from '../src/learn/dialogue.js'
import { studies } from '../src/valley/inquiries.js'
import { chairs } from '../src/life/turns.js'
import { overtures } from '../src/life/overtures.js'
import { spoken as afterwards } from '../src/life/after.js'
import { captions } from '../src/opening.vite.js'
import catalog from '../src/shared/messages.json' with { type: 'json' }

const key = (text) => {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return (h >>> 0).toString(36) // as voiceKey in voice.js
}
const dirs = [...(process.env.PIPER_MODELS?.split(':') ?? []), join(homedir(), '.local/share/piper-voices')]
const model = (file) => {
  for (const d of dirs) if (existsSync(join(d, file + '.onnx'))) return join(d, file + '.onnx')
  throw new Error(`Piper model ${file} not found in ${dirs.join(', ')} (rhasspy/piper-voices).`)
}
const VERSION = '4.0.1'
// Kyutai's newest; the larger 24-layer one is older and no better understood
const ENGLISH = 'english_2026-10'
// Who reads whom: [Pocket TTS voice, tempo]. The tempo brings an everyday reading pace down to an unhurried one.
// Only voices under CC0 or CC BY are used; cosette and jean are non-commercial and stay out.
const cast = {
  narrator: ['peter_yearsley', 0.88],
  Lia: ['caro_davy', 0.95],
  Jo: ['bill_boerst', 0.92],
  'Your mother': ['mary', 0.86],
  Noor: ['eve', 0.92],
  Teo: ['charles', 0.92],
  'The newcomer': ['jane', 0.9],
  Mateo: ['javert', 1],
  Ana: ['vera', 0.88], // heard once, from her son's chair (chair.js)
  Dana: ['eve', 0.92],
  Nurse: ['mary', 0.9],
  Ilse: ['fantine', 0.9],
  Lena: ['jane', 0.92],
  'Mrs Okafor': ['anna', 0.95],
  'Young nurse': ['azelma', 0.92],
  Colleague: ['stuart_bell', 0.98],
  'Mr Aldous': ['michael', 0.88],
  'Senior nurse': ['vera', 0.92],
  Priya: ['eponine', 0.94],
  'Young man': ['george', 0.88],
  Karim: ['paul', 0.94],
  'Your brother': ['charles', 0.9],
  Marguerite: ['eponine', 0.92],
  'Your daughter': ['jane', 0.92],
  'Someone young': ['azelma', 0.94],
  'Someone looking too': ['anna', 0.94],
  'Someone on the way out': ['michael', 0.9],
  'Someone in the fog': ['paul', 0.88],
  'Someone waiting': ['stuart_bell', 0.88],
  'Someone who remembers': ['anna', 0.88],
  'Someone who has not forgotten': ['michael', 0.88],
  'Someone with a book': ['george', 0.88],
  'Someone with one glove': ['mary', 0.9],
  'Someone out of the fog': ['paul', 0.88],
  'Someone arriving': ['fantine', 0.9],
  'Your father': ['george', 0.86],
  'The woman with the cake': ['fantine', 0.88],
  Ellis: ['stuart_bell', 0.88],
  'The man with the coat': ['javert', 0.92],
  'Mrs Lindon': ['vera', 0.88],
  'The guest': ['paul', 0.92],
  Anton: ['michael', 0.92],
  'Your husband': ['javert', 0.9],
  Emil: ['george', 0.9],
  'The bus driver': ['stuart_bell', 0.94],
  Marek: ['paul', 0.98],
  'Your neighbour': ['fantine', 0.94],
  'The neighbour': ['mary', 0.94],
}
const spanish = { Lia: ['lola', 0.95], Jo: ['giovanni', 0.95] }
const women = ['Your neighbour', 'The neighbour', 'Ana', 'Dana', 'Nurse', 'Ilse', 'Mrs Okafor', 'Young nurse', 'Senior nurse', 'Priya', 'Marguerite', 'Your daughter', 'Lia', 'Your mother', 'Noor', 'The newcomer', 'Someone young', 'Someone looking too', 'Someone arriving', 'Someone who remembers', 'Someone with one glove', 'The woman with the cake', 'Mrs Lindon']
const children = ['Kofi', 'Lena', 'Boy', 'Girl next door']
const jobs = new Map()
// Portuguese, Chinese, Japanese and French dialogue ships caption-only until a voice passes audition: no clip is rendered for these languages.
const captionOnly = (lang) => ['pt', 'zh', 'ja', 'fr'].includes(lang)
// Jobs are keyed by text alone: a caption-only line must never overwrite a voiced job with identical text (its clip would then be deleted as stale).
const put = (role, text, lang = 'en') =>
  text && role && !text.startsWith('(') && !(captionOnly(lang) && jobs.has(key(text))) && jobs.set(key(text), [role, text, lang])
const voice = (name) => (children.includes(name) ? null : name)
let life
const add = (role, text) => {
  put(role, text)
  // The same line without a name, for a player's own character living this day.
  if (text && life && neutral(life, text) !== text) put(role, neutral(life, text))
}
for (const p of presets)
  for (const s of p.scenes) {
    life = p
    add('narrator', s.open)
    add('narrator', s.close)
    for (const th of s.things) [th.text, th.undone, th.mend?.act.text, th.after].forEach((l) => add('narrator', l))
    if (p.scenes[p.deed.at[0]] === s) for (const step of p.deed.steps) add('narrator', step[3])
    for (const who of s.people ?? []) voice(who.name) && [who.line, who.before, who.again, ...Object.values(who.told ?? {}), ...Object.values(who.since ?? {}), ...(p.scenes[p.turn.at[0]] === s ? Object.values(p.turn.says ?? {}) : [])].forEach((l) => add(voice(who.name), l))
    for (const l of s.passing?.lines ?? []) add('narrator', l)
    add('narrator', s.passing?.after)
    const loved = s.passing?.loved
    // Lena is a child in one scene and grown in the last.
    const role = loved && (loved.name === 'Lena' ? 'Lena' : voice(loved.name))
    if (role) for (const line of [loved.line, ...Object.values(p.turn.loved ?? {})]) add(role, line)
  }
for (const [k, v] of ((life = null), Object.entries(common))) for (const l of k === 'farewell' ? Object.values(v) : [v].flat()) add(k === 'farewell' ? 'Lia' : 'narrator', l)
for (life of presets) {
  add('Lia', life.greet)
  for (const l of [...life.leaving, life.beheld, life.far, life.gate, life.going, life.unheard, life.second.act.text, life.second.leave.text]) add('narrator', l)
  for (const way of [life.turn.act, life.turn.leave]) {
    add('narrator', way.text)
    add('narrator', way.later)
    add('Lia', way.lia)
  }
}
life = null
for (const [, reply] of Object.values(concepts)) add('Lia', reply)
add('Lia', 'I am Lia. I have been keeping this lamp. You may come through when you wish, or stay. I will not follow unless you signal.')
for (const { pan, says, before, ...told } of Object.values(chairs)) put('Ana', pan), Object.values(told).flatMap((l) => (typeof l === 'string' ? [l] : Object.values(l))).forEach((l) => put('narrator', l))
for (const [role, text] of afterwards(presets)) jobs.has(key(text)) || put(role, text)
for (const story of Object.values(overtures)) for (const [text] of story) put('narrator', text)
for (const [actor, ...said] of Object.values(lines)) said.forEach((text, i) => put(actor, text, ['en', 'es', 'hu', 'pt', 'zh', 'ja', 'fr'][i]))
for (const [actor, text] of Object.values(studies)) put(actor, text)
// The opening, in the three languages Lia speaks.
for (const text of captions) put('Lia', text), put('Lia', catalog[text].es, 'es'), put('Lia', catalog[text].hu, 'hu')

const PIPER = {
  en: (role) => (role === 'narrator' ? ['en_US-norman-medium', 1.14, 0.45] : [women.includes(role) || role === 'Lena' ? 'en_US-ljspeech-high' : 'en_US-norman-medium', 1.06, 0.3]),
  es: (role) => [role === 'Lia' ? 'es_MX-claude-high' : 'es_ES-davefx-medium', 1.06, 0.3],
  hu: (role) => [role === 'Lia' ? 'hu_HU-anna-medium' : 'hu_HU-imre-medium', 1.06, 0.3],
}
const forced = process.argv.find((a) => a.startsWith('--force'))
const force = (name) => forced && (forced === '--force' || forced.slice(8).split(',').includes(name))
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7)
const pocketOf = ([role, , lang]) => (lang === 'hu' || captionOnly(lang) ? null : (lang === 'es' ? spanish : cast)[role])
for (const job of jobs.values()) if (job[2] !== 'hu' && !captionOnly(job[2]) && !pocketOf(job)) throw new Error(`No voice is cast for ${job[0]}.`)
// Curly quotes and dashes read better as plain pauses.
const spoken = (text) => text.replace(/[“”]/g, '"').replace(/[’]/g, "'").replace(/…/g, '... ').replace(/ — |—/g, ', ').replace(/\s+/g, ' ').trim()
mkdirSync('public/data/narration/piper', { recursive: true })
// On disk beside the game: the shared temporary folder is small, and a full one stops the readers half way.
mkdirSync('.checks', { recursive: true })
const tmp = mkdtempSync(resolve('.checks/narration-'))
const finish = (wav, out, tempo = 1) =>
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', wav, '-af', `highpass=f=70,${tempo === 1 ? '' : `rubberband=tempo=${tempo}:formant=preserved,`}loudnorm=I=-19:TP=-2,apad=pad_dur=0.25`, '-ar', '24000', '-ac', '1', '-b:a', '56k', out])
let made = 0
const weak = []
try {
  const todo = []
  for (const [id, job] of jobs) {
    const [role, text, lang] = job,
      mine = pocketOf(job)
    if (captionOnly(lang)) continue
    if (mine && only !== 'piper' && (!existsSync(`public/data/narration/${id}.mp3`) || force(mine[0]))) todo.push({ out: join(tmp, id + '.wav'), id, text: spoken(text), voice: mine[0], tempo: mine[1], lang })
    const [file, scale, rest] = PIPER[lang](role),
      out = `public/data/narration/${mine ? 'piper/' : ''}${id}.mp3`
    if (only === 'pocket' || (existsSync(out) && !force(file))) continue
    const wav = join(tmp, 'piper-' + id + '.wav')
    // Now and then Piper stops on a line it reads well the next time.
    for (let tries = 1; ; tries++)
      try {
        execFileSync('piper', ['-m', model(file), '--length_scale', String(scale), '--sentence_silence', String(rest), '-f', wav], { input: spoken(text), stdio: ['pipe', 'ignore', 'pipe'] })
        break
      } catch (e) {
        if (tries === 4) throw new Error(`Piper could not read “${text}”: ${String(e.stderr).slice(-400)}`)
      }
    finish(wav, out)
    made++
  }
  // Two readers side by side: each line is read, listened back to and, if a word went astray, read again.
  const readers = Math.min(2, Math.ceil(todo.length / 8))
  await Promise.all(
    Array.from({ length: readers }, async (_, n) => {
      const share = todo.filter((_, i) => i % readers === n)
      const p = spawn('uv', ['run', '--no-project', '--python', '3.12', '--with', 'pocket-tts==' + VERSION, '--with', 'faster-whisper', '--with', 'scipy', '--extra-index-url', 'https://download.pytorch.org/whl/cpu', '--index-strategy', 'unsafe-best-match', 'tools/pocket.py', ENGLISH], { stdio: ['pipe', 'pipe', 'inherit'] })
      p.stdin.end(JSON.stringify(share))
      const ended = new Promise((ok, no) => p.on('close', (code) => (code ? no(new Error('pocket.py stopped with ' + code)) : ok())))
      for await (const line of createInterface({ input: p.stdout })) {
        if (!line.startsWith('{')) continue
        const { out, match } = JSON.parse(line),
          job = share.find((j) => j.out === out)
        finish(out, `public/data/narration/${job.id}.mp3`, job.tempo)
        rmSync(out)
        if (match < 0.9) weak.push([match, job.voice, job.text])
        if (++made % 50 === 0) console.log(made)
      }
      await ended
    }),
  )
  // Clips whose line no longer exists are removed, so nothing stale ships.
  for (const [dir, wanted] of [['public/data/narration', () => true], ['public/data/narration/piper', (id) => pocketOf(jobs.get(id))]])
    for (const f of readdirSync(dir)) if (f.endsWith('.mp3') && !(jobs.has(f.slice(0, -4)) && wanted(f.slice(0, -4)))) rmSync(join(dir, f))
  writeFileSync('data/narration/index.json', JSON.stringify(Object.fromEntries([...jobs].map(([id, job]) => [id, [captionOnly(job[2]) ? '' : pocketOf(job)?.[0] ?? PIPER[job[2]](job[0])[0], job[1]]])), null, 1))
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
console.log(`${jobs.size} lines, ${made} rendered`)
for (const [match, voice, text] of weak.sort((a, b) => a[0] - b[0])) console.log('listen to this one:', match, voice, '·', text)
