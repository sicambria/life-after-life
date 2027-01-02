import { sessions, turnAt } from './sessions.js'
import { conversations } from './conversations.js'
import { circles } from './circle-stories.js'
import { engrave } from '../shared/ornaments.js'
import { hush } from './conversation.js'
import { t } from '../shared/locale.js'
import { waiting } from '../shared/waiting.js'
import './story.css'

// [INVENTED] Fictional scenes. Guest exercises never write to a story slot.
import { scenes, mantles, tones, styles, ana, chapters, exercises } from '../valley/chapter.js'
import { passage } from '../valley/passage.js'
import { presets, preset as lifeOf } from '../life/presets.js'
for (const [id, row] of Object.entries(passage)) chapters[id] = row[1]
const rawText = (value) => ({ value })
const slots = [1, 2, 3]
const key = (i) => 'life-after-life.story.v1.' + i
const limits = { name: 36, address: 36, memory: 320, background: 80 }
function readPlan(plan) {
  const clean = {}
  for (const [, , , ...options] of Object.values(passage))
    for (const [label, , key] of options) if (key && plan?.[key] === label) clean[key] = label
  return clean
}
function decode(raw) {
  const s = JSON.parse(raw)
  if (s?.person && typeof s.person === 'object') {
    s.person.tone ??= 'Honey'
    s.person.style ??= 'Waves'
  }
  if (
    s?.version === 1 &&
    typeof s.step === 'string' &&
    Object.hasOwn(chapters, s.step) &&
    typeof s.person?.mantle === 'string' &&
    Object.hasOwn(mantles, s.person.mantle) &&
    typeof s.person.tone === 'string' &&
    Object.hasOwn(tones, s.person.tone) &&
    typeof s.person.style === 'string' &&
    Object.hasOwn(styles, s.person.style) &&
    Object.entries(limits).every(
      ([k, length]) => typeof s.person[k] === 'string' && s.person[k].length <= length,
    ) &&
    s.person.name.trim() &&
    s.person.address.trim() &&
    Number.isFinite(s.updated)
  )
    return {
      version: 1,
      // Earlier v1 files may contain a pending invitation.
      step:
        s.step === 'sit'
          ? 'service'
          : s.step === 'escort'
            ? 'wait'
            : s.step === 'silence'
              ? 'council'
              : s.step,
      plan: readPlan(s.plan),
      letter: typeof s.letter === 'string' && s.letter.length <= limits.memory ? s.letter : '',
      updated: s.updated,
      person: Object.fromEntries(
        [
          ...Object.keys(limits),
          'tone',
          'style',
          'mantle',
          ...(['Ana', 'River'].includes(s.person.preset) || lifeOf(s.person.preset) ? ['preset'] : []),
          ...(lifeOf(s.person.life) ? ['life'] : []),
          ...['turn', 'picked'].filter((k) => ['act', 'leave'].includes(s.person[k])),
          ...(['f', 'm'].includes(s.person.body) ? ['body'] : []),
          ...(['spoke', 'quiet'].includes(s.person.farewell) ? ['farewell'] : []),
          ...([0, 1, 2].includes(s.person.carried) ? ['carried'] : []),
          ...([0, 1, 2].includes(s.person.sign) ? ['sign'] : []),
          ...([0, 1, 2, 3].includes(s.person.looked) ? ['looked'] : []),
          ...(['sea', 'roofs'].includes(s.person.morning) ? ['morning'] : []),
          ...(Array.isArray(s.person.been) && s.person.been.length < 40 && s.person.been.every((b) => /^[a-z]{3,9}\+?$/.test(b)) ? ['been'] : []),
          ...['amended', 'acted', 'words', 'rested', 'thought', 'visited', 'lit', 'fogged', 'before', 'spring', 'freeRoam', 'learnt', 'met', 'waited', 'opened', 'laid', 'stepped', 'hushed', 'leaned', 'tipped', 'washed'].filter((k) => typeof s.person[k] === 'boolean'),
        ].map((k) => [k, s.person[k]]),
      ),
    }
  return false
}
function read(i) {
  try {
    const raw = localStorage.getItem(key(i))
    return raw === null ? null : decode(raw)
  } catch {
    return false
  }
}

export function createStory({ circle, browse, root, view, onExit, path, live, gather, expect = (_life) => {} }) {
  root.classList.add('lal-story')
  let plan = {},
    page = ''
  let person, slot, step, practiceMode, copy, footer, notice, stamp
  function add(parent, tag, text = '', className = '') {
    const el = document.createElement(tag)
    el.className = className
    el.textContent = typeof text === 'string' ? t(text) : text.value
    parent.append(el)
    return el
  }
  function button(parent, text, fn, primary = false) {
    const el = add(parent, 'button', text, primary ? 'lal-primary' : '')
    engrave(el, text)
    el.type = 'button'
    el.onclick = fn
    return el
  }
  function choices(...pairs) {
    const actions = add(copy, 'div', '', 'lal-actions')
    pairs.forEach(([name, fn], i) => button(actions, name, fn, i === 0))
  }
  function exit() {
    leaveCircle()
    hush()
    copy = footer = null
    root.hidden = true
    root.replaceChildren()
    onExit()
    person = null // last: leaving the desk may still save the letter, and a story without its person cannot be read again
  }
  function frame(scene, section, title, body) {
    hush()
    view(...scenes[scene])
    root.hidden = false
    root.replaceChildren()
    const wrap = add(root, 'div', '', 'lal-wrap')
    const bar = add(wrap, 'div', '', 'lal-bar')
    add(bar, 'div', practiceMode ? 'Learn' : 'Life after Life', 'lal-brand')
    const controls = add(bar, 'div', '', 'lal-actions')
    button(controls, 'Main menu', exit)
    copy = add(wrap, 'section', '', 'lal-copy')
    add(copy, 'div', section, 'lal-eyebrow')
    const h = add(copy, 'h2', title)
    h.tabIndex = -1
    h.focus({ preventScroll: true })
    if (body) add(copy, 'p', body)
    footer = add(
      wrap,
      'div',
      practiceMode
        ? 'Private rehearsal · No record kept'
        : notice || 'A fictional journey · Leave at any time',
      'lal-bottom',
    )
    root.scrollTop = 0
  }
  function card() {
    const card = add(copy, 'div', '', 'lal-card')
    // Only a color from the fixed palette is used in the illustration.
    card.innerHTML = `<svg aria-hidden="true" viewBox="0 0 80 80"><circle cx="40" cy="40" r="39" fill="#183f40" stroke="#d5af69"/><circle cx="40" cy="32" r="24" fill="#f7dca6"/><path fill="#573830" d="${styles[person.style ?? 'Waves']}"/><path fill="${tones[person.tone ?? 'Honey']}" d="M29 29${person.style === 'Bare' ? 'Q40 10 51 29' : 'Q39 28 43 20L51 29'}Q52 40 45 42L46 50H34L35 42Q28 39 29 29"/><path fill="${mantles[person.mantle]}" stroke="#ffd58a" d="M10 63Q14 49 32 46L40 54L48 46Q67 50 70 63Q40 95 10 63Z"/><path fill="none" stroke="#f5cf88" d="M28 48L47 71M52 48L40 62"/></svg>`
    // Painted portraits exist for Ana and River only; everyone else keeps their drawn likeness.
    if (['Ana', 'ana', 'River'].includes(person.preset)) {
      const portrait = document.createElement('div')
      portrait.className = 'likeness'
      portrait.dataset.actor = person.preset
      card.replaceChildren(portrait)
    }
    const name = add(card, 'div')
    add(name, 'strong', rawText(person.name))
    const background = person.preset ? t(person.background) : person.background
    add(name, 'span', rawText([background, t(person.mantle) + t(' mantle')].filter(Boolean).join(' · ')))
  }
  function custom(draft) {
    frame(
      'chamber',
      'Your character',
      'A life of your own',
      'Use fictional details. This story stays in this browser profile.',
    )
    const form = add(copy, 'form')
    const fields = add(form, 'div', '', 'lal-fields')
    const inputs = {}
    const palette = { tone: tones, style: styles, mantle: mantles }
    for (const [k, label] of Object.entries({
      name: 'Name',
      address: 'How to address you',
      background: 'Background',
      tone: 'Skin tone',
      style: 'Hair',
      mantle: 'Mantle',
      memory: 'A moment to remember',
    })) {
      const row = add(fields, 'label', label)
      const el = (inputs[k] = add(row, palette[k] ? 'select' : k === 'memory' ? 'textarea' : 'input'))
      if (palette[k]) for (const value of Object.keys(palette[k])) add(el, 'option', t(value)).value = value
      else el.maxLength = limits[k]
      if (k === 'name') {
        el.required = true
        el.pattern = '.*\\S.*'
      }
      el.value = draft?.[k] ?? (palette[k] ? Object.keys(palette[k])[0] : '')
    }
    const controls = add(form, 'div', '', 'lal-actions')
    button(controls, 'Preview', null, true).type = 'submit'
    button(controls, 'Back', lives)
    form.onsubmit = (e) => {
      e.preventDefault()
      const profile = Object.fromEntries(Object.entries(inputs).map(([k, el]) => [k, el.value.trim()]))
      profile.address ||= profile.name
      preview(profile)
    }
  }
  function preview(profile) {
    person = profile === ana ? { ...profile, preset: 'Ana' } : { ...profile }
    const life = lifeOf(person.preset === 'Ana' ? 'ana' : person.preset)
    if (life) expect(life)
    frame('chamber', 'Before the crossing', 'What remains')
    card()
    if (person.memory) add(copy, 'p', rawText(person.preset === 'Ana' ? t(person.memory) : person.memory))
    add(
      copy,
      'p',
      'This story imagines the end of a life. Take the gentle crossing or begin directly in the Park.',
    )
    choices(
      // The playable last day comes first; every shorter way in stays one choice away.
      ['Live the last day', () => pickLife(life)],
      ['Start at home', () => begin('doorstep')],
      ['Gentle crossing', () => begin('shore')],
      ['Begin in Park', () => begin('park')],
      [profile === ana || person.preset === 'River' ? 'Back' : 'Edit character', () => (profile === ana || person.preset === 'River' ? start() : custom(person))],
    )
    add(
      copy,
      'p',
      slot ? t('Will save to local story ') + slot + '.' : 'No free local slot. Play for this visit only.',
      'lal-sub',
    )
  }
  function save(next) {
    if (!person) return // never over a saved story with nobody in it
    step = next
    if (slot) {
      try {
        const previous = read(slot)
        if (previous === false || (previous?.updated ?? null) !== stamp) throw Error()
        stamp = Math.max(Date.now(), (stamp || 0) + 1)
        localStorage.setItem(
          key(slot),
          JSON.stringify({ version: 1, updated: stamp, person, step, plan, letter: page }),
        )
        notice = t('Story ') + slot + t(' · Saved in this browser')
        return
      } catch {
        slot = null
      }
    }
    notice = 'This visit only · Local saving unavailable. Earlier saves remain untouched.'
  }
  function begin(next) {
    save(next)
    renderStep()
  }
  function renderStep() {
    root.replaceChildren()
    root.hidden = true
    path({
      step,
      person,
      plan,
      page,
      notice,
      save(next, letter) {
        if (letter !== undefined) page = letter
        save(next)
        return notice
      },
    })
  }
  function importStory() {
    const file = document.createElement('input')
    file.type = 'file'
    file.accept = '.json'
    const current = copy
    file.onchange = async () => {
      try {
        const selected = file.files[0]
        if (!selected || selected.size > 16384) throw Error()
        const s = decode(await selected.text())
        if (!s) throw Error()
        if (copy !== current) return
        frame(
          'park',
          'Import a story',
          rawText(s.person.name),
          t(chapters[s.step]) + t('. This will use an empty local slot.'),
        )
        person = s.person
        card()
        choices(
          [
            'Keep this story',
            () => {
              const empty = slots.find((i) => read(i) === null)
              if (!empty) {
                footer.textContent = t('No free local slot. Your other stories are safe.')
                return
              }
              try {
                localStorage.setItem(key(empty), JSON.stringify({ ...s, updated: Date.now() }))
                resume()
              } catch {
                footer.textContent = t('Could not save in this browser.')
              }
            },
          ],
          ['Cancel', start],
        )
      } catch {
        if (copy === current) footer.textContent = t('Choose a valid Life after Life story file smaller than 16 KB.')
      }
    }
    file.click()
  }
  function backup(s) {
    frame(
      'park',
      'Private copy',
      'Export this story?',
      'The file includes your character, personal writing and last completed step. Keep it somewhere private.',
    )
    choices(
      [
        'Download copy',
        () => {
          const a = document.createElement('a')
          a.href = URL.createObjectURL(new Blob([JSON.stringify(s, null, 2)], { type: 'application/json' }))
          a.download = 'life-after-life-story.json'
          a.click()
          setTimeout(() => URL.revokeObjectURL(a.href), 1000)
          resume()
        },
      ],
      ['Cancel', resume],
    )
  }
  // A new story never writes over the one last opened.
  function fresh() {
    practiceMode = false
    page = ''
    plan = {}
    step = stamp = null
    slot = slots.find((i) => read(i) === null)
    notice = slot ? null : t('No free local slot. Play for this visit only.')
  }
  // The shorter and older ways in, one press behind the twelve lives.
  function start() {
    fresh()
    frame(
      'hall',
      'Other ways to begin',
      'A second chair',
      'For years Ana cared for everyone at home. One evening a neighbor leaves a blue cup within reach and steps away. For once, Ana sits down.',
    )
    choices(
      [
        'Begin · River',
        () => {
          person = {
            ...ana,
            name: 'River',
            preset: 'River',
            address: 'River',
            background: 'Gardener',
            memory: '',
            tone: 'Honey',
            style: 'Waves',
          }
          preview(person)
        },
      ],
      ['Play as Ana', () => preview(ana)],
      ['Import story', importStory],
      ['Back', lives],
    )
  }
  const asPerson = (p) => ({ name: p.name, address: p.name, mantle: p.mantle, background: p.background, memory: p.thread, tone: p.look.skin, style: p.look.style, preset: p.id })
  // Twelve fictional lives, on a stage of their own (stage.js). Each shapes the glimpse, the passing and the valley.
  function lives() {
    fresh()
    root.hidden = true
    gather({
      from: person?.preset === 'Ana' ? 'ana' : person?.preset,
      choose: (p, how) => ((person = p.id === 'ana' ? { ...ana, preset: 'Ana' } : asPerson(p)), pickLife(p, lives, 'Choose another life', how)),
      back: exit,
      links: [['Create a character', () => custom()], ['Other ways to begin', start]],
    })
  }
  function pickLife(life, back = () => preview(person), backLabel, how) {
    if (life) return live(life, person, (after) => ((person = { ...person, farewell: after.farewell, turn: after.turn, picked: after.picked, amended: after.amended, acted: after.acted, words: after.words }), begin('shore')), back, backLabel, how)
    // A custom or quick-start character borrows the shape of one of the twelve days.
    frame('hall', 'A last day', 'How are you drawn?', 'Your character keeps their own name and look.')
    // Hair never decides a body. The person does, and can leave it open.
    const shape = add(copy, 'div', '', 'lal-actions')
    for (const [label, body] of [['As drawn', undefined], ['Woman’s body', 'f'], ['Man’s body', 'm']]) button(shape, label, () => ((person = { ...person, body }), borrow()))
    const more = add(copy, 'div', '', 'lal-actions lal-quiet')
    button(more, 'Back', () => preview(person))
  }
  function borrow() {
    root.hidden = true
    gather({
      borrow: true,
      backLabel: 'Back',
      choose: (p, how) => live(p, person, (after) => ((person = { ...person, life: p.id, farewell: after.farewell, turn: after.turn, picked: after.picked, amended: after.amended, acted: after.acted, words: after.words }), begin('shore')), borrow, 'Choose another life', how),
      back: () => preview(person),
    })
  }
  function hasSave() {
    return slots.some((i) => !!read(i))
  }
  function open(i, s) {
    practiceMode = false
    person = s.person
    slot = i
    stamp = s.updated
    step = s.step
    notice = t('Story ') + slot + t(' · Saved in this browser')
    page = s.letter
    plan = s.plan
    renderStep()
  }
  /** The story last played: whose it is, and the way straight back into it. */
  function latest() {
    const [found] = slots.map((i) => [i, read(i)]).filter(([, s]) => s).sort((a, b) => b[1].updated - a[1].updated)
    return found && { name: found[1].person.name, go: () => open(...found) }
  }
  function resume() {
    practiceMode = false
    step = notice = null
    frame(
      'park',
      'Saved stories',
      'Welcome back',
      'Choose a story. Any unfinished invitation will wait for a fresh answer.',
    )
    for (const i of slots) {
      const s = read(i)
      if (!s) continue
      person = s.person
      card()
      choices(
        [chapters[s.step], () => open(i, s)],
        ['Export', () => backup(s)],
        [
          'Remove',
          () => {
            frame(
              'chamber',
              t('Local story ') + i,
              t('Remove ') + s.person.name + '?',
              'This permanently removes this story from this browser.',
            )
            choices(
              ['Keep story', resume],
              [
                'Remove permanently',
                () => {
                  try {
                    if (read(i)?.updated === s.updated) localStorage.removeItem(key(i))
                  } catch {
                    footer.textContent = t('Could not remove this story.')
                    return
                  }
                  if (hasSave()) resume()
                  else lives()
                },
              ],
            )
          },
        ],
      )
    }
    choices(['New story', lives])
  }
  let visit = 0
  function leaveCircle() {
    visit++
    circle.leave()
    root.classList.remove('in-circle')
  }
  async function join(row) {
    const id = ++visit
    const [title, context, opening, takeaway] = row
    const script = sessions[title]
    const history = []
    const group = title === 'Listening council'
    const solo = title === 'Solution-focused brief coaching'
    const placement = script.findIndex(([phase]) => phase === 'Place the light')
    const separate = title === 'Repair circle' || title === 'Witness in silence'
    const beat = name => script.findIndex(([phase]) => phase === name)
    let following = false
    root.classList.add('in-circle')

    function draw(state) {
      const intro = state === 'arrive', done = state === 'close'
      const answer = state === 'reply'
      const index = history.length - Number(answer)
      const turn = intro || done || state === 'loading' ? null : turnAt(script, history, index)
      const reply = turn?.reply
      const label = reply?.split(' · ').length === 2 && reply.match(/^(Jo|Kit|Mara|Ben|Tess|Sol|Nia|Arun) · /)
      const speaker = answer ? label?.[1] : turn?.speaker
      const words = reply ? reply.slice(label ? label[0].length : 0) : turn?.prompt
      root.replaceChildren()
      const nav = add(root,'div','','lal-actions')
      button(nav,'All practices',practice)
      button(nav,'Main menu',exit)
      const box = add(root,'section','','circle-caption')
      box.dataset.state = state
      const stage = done ? 'Looking back' : turn ? t(turn.phase) + ' · ' + (index+1) + ' / ' + script.length : ''
      add(box,'div',stage || title,'lal-eyebrow')
      if (answer) add(box,'div',turn.labels[history[index]],'your-line')
      const text = add(box,'div','','exchange')
      if (speaker) add(text,'strong',speaker + ' · ')
      add(text,'span',state === 'loading' ? 'Gathering by the water…' : intro ? opening : done ? takeaway : label ? t(reply).replace(label[0],'') : words)
      text.tabIndex = -1
      text.focus({ preventScroll: true })
      root.scrollTop = 0
      if (state === 'loading') return

      const placing = index === placement && !answer
      let path = history[placement] ?? -1
      if (title === 'Systemic constellations' && index >= beat('Test a change')) {
        path = answer && turn.phase === 'Test a change' ? 1-history[index] : -1
      }
      if (title === 'Micro-constellation' && index >= beat('Check the crossing')) path = -1
      if (title === 'Compassionate parts work' && index >= beat('Hear the other wish')) {
        path = index === beat('Hear the other wish') ? 1-path : -1
      }
      circle.show(intro ? 0 : done ? 4 : placing ? 1 : answer ? 2 : 3, path, speaker || '', speaker ? words : '', turn?.phase, history, index)
      if (group && following) circle.lookAt(speaker || '')
      const actions = add(box,'div','','lal-actions')
      const begin = () => draw('ask')
      if (intro) {
        button(actions,group ? 'Take your seat' : 'Begin the meeting',begin,true)
      } else if (done) {
        button(actions,'Try again',() => { circle.leave(); join(row) })
        button(actions,'Choose another practice',practice,true)
      } else if (answer) {
        const last = history.length === script.length
        button(actions,last ? 'Reflect' : 'Continue',last ? () => draw('close') : begin,true)
      } else {
        const choose = i => {
          history.push(i)
          draw('reply')
        }
        const offer = (label,i) => button(actions,label,() => choose(i))
        turn.labels.forEach(offer)
        if (placing) circle.offerLights(i => {
          const ring = button(root,rawText(t('Light · ') + t(turn.labels[i])),() => choose(i))
          ring.className = 'circle-light'
          ring.hidden = true
          return ring
        })
      }
      if (!intro) button(actions,'Step back',() => {
        if (!history.length) return draw('arrive')
        history.pop()
        begin()
      })
      const panel = add(box,'aside','','session-notes')
      panel.hidden = true
      function toggle(name,fill) {
        const control = button(nav,name,() => {
          const show = panel.hidden || panel.dataset.tab !== name
          panel.replaceChildren()
          panel.dataset.tab = name
          panel.hidden = !show
          for (const tab of nav.querySelectorAll('[aria-expanded]')) tab.setAttribute('aria-expanded',String(show && tab === control))
          if (!show) return
          fill()
          panel.scrollTop = 0
          panel.focus({preventScroll:true})
          panel.scrollIntoView({block:'nearest'})
        })
        control.setAttribute('aria-expanded','false')
      }
      panel.tabIndex = -1
      toggle('Guide',() => {
        add(panel,'strong',title)
        if (turn) add(panel,'p',turn.guide)
        if (placing) add(panel,'p','Choose a ring or the matching words below.')
        add(panel,'p',context)
        add(panel,'p','Dialogue is captioned. Sound controls the surroundings and action cues.')
        add(panel,'p','Take as long as you need. Step back changes a choice. Leaving clears this meeting.')
      })
      if (history.length) toggle('Review',() => {
        add(panel,'strong','This meeting · private until you leave')
        for (let i = history.length - 1; i >= 0; i--) {
          const past = turnAt(script,history,i)
          add(panel,'p',past.phase,'lal-eyebrow')
          add(panel,'div',(past.speaker ? past.speaker + ' · ' : '') + t(past.prompt))
          add(panel,'div',past.labels[history[i]],'your-line')
          add(panel,'div',past.reply)
        }
      })
      const sound = button(nav,circle.soundLabel(),() => { circle.mute(); sound.textContent = t(circle.soundLabel()) })
      if (group) {
        const camera = button(nav,following ? 'See the circle' : 'Follow speaker',() => {
          following = !following
          circle.lookAt(following ? speaker || '' : '')
          camera.textContent = t(following ? 'See the circle' : 'Follow speaker')
        })
      } else if (!solo && !separate && circle.pairVisible()) {
        for (const [name,angle] of [['Jo',-0.36],['Both',0],['Kit',0.36]]) button(nav,name,() => circle.look(angle))
      }
    }
    draw('loading')
    const box = root.querySelector('.circle-caption'),
      waited = waiting((el) => box.append(el))
    try { await circle.prepare(row) }
    catch {
      if (id === visit) { practice(); add(copy,'p','The meeting could not open. Try again or choose a short practice.') }
      return
    } finally { waited() }
    if (id !== visit) return
    circle.enter(row)
    draw('arrive')
  }
  function practice() {
    leaveCircle()
    practiceMode = true
    frame(
      'river',
      'Park stories · 3D',
      'Meet at the ferry',
      'Meet Jo privately, sit with eight neighbours or practise an everyday exchange. Guide explains each turn. Review lets you look back before you leave.',
    )
    copy.classList.add('learn-index')
    const shelves = add(copy,'div','','learn-shelves')
    function shelf(name,rows,open) {
      const group = add(shelves,'section')
      add(group,'h3',name,'lal-eyebrow')
      const list = add(group,'div','','lal-actions')
      for (const row of rows) button(list,row[0],() => open(row))
      return list
    }
    shelf('Coaching and dialogue',conversations,join)
    shelf('Community circles',circles,join)
    button(shelf('Quick rehearsals',exercises,exercise),'People of the valley',browse,true)
  }
  function exercise(row) {
    const [title, scene, body, a, responseA, b, responseB, transfer] = row
    const full = ['Live this in 3D', () => join([title, transfer, body, transfer, 'tap'])]
    function result(response) {
      frame(scene, title, 'A moment later', response)
      add(copy, 'p', transfer)
      choices(['Try again', () => exercise(row)], full, ['All practices', practice])
    }
    frame(scene, 'Everyday practice', title, body)
    choices([a, () => result(responseA)], [b, () => result(responseB)], full, ['All practices', practice])
  }
  return { returnHub: renderStep, lives, start, resume, latest, hasSave, practice, exit }
}
