// The opening's own script: runs before the game has arrived, in any browser, so it stays plain and asks for nothing.
// The game reaches it through `window.opening` (main.ts, shared/locale.js); tools/pack.mjs reports what has arrived.
;(function () {
  var words = __WORDS__
  var captions = __CAPTIONS__
  var names = { en: 'English', es: 'Español', hu: 'Magyar', pt: 'Português', zh: '中文', ja: '日本語', fr: 'Français' }
  var box = document.getElementById('loading')
  var find = function (s) { return box.querySelector(s) }
  var note = find('.o-note'), about = find('.o-about'), needs = find('.o-needs'), enter = find('.o-enter'), status = find('.o-status'), bar = find('.o-progress')
  var get = function (key, or) { try { return JSON.parse(localStorage.getItem(key)) || or } catch (e) { return or } }
  var put = function (key, value) { try { localStorage.setItem(key, JSON.stringify(value)) } catch (e) {} }
  var memory = get('life.opening', {}), prefs = get('life.preferences.v1', {})
  var language = 'en', stage = 'Gathering the light…', told = '', done = 0, finished = null, picked = false, later = null, broken = false, replay = false, hiding = 0

  var saved = null
  try { saved = localStorage.getItem('life.language') } catch (e) {}
  ;[].concat(saved || [], navigator.languages || navigator.language || []).some(function (code) {
    code = String(code).split('-')[0]
    return names.hasOwnProperty(code) && (language = code)
  })
  function t(text) { return (words[text] && words[text][language]) || text }

  // Comfort: what was chosen before, or what the system asks for.
  var gentle = typeof prefs.gentle === 'boolean' ? prefs.gentle : matchMedia('(prefers-reduced-motion: reduce)').matches
  var state = { gentle: gentle, lighter: prefs.quality === 0, sound: false }

  var ROUND = 72000 // --round in opening.css
  /** Where the story is, by the one picture that never begins again. */
  function clock() {
    var moving = find('.o-scene').getAnimations && box.getAnimations ? find('.o-scene').getAnimations()[0] : null
    return moving ? moving.currentTime : null
  }
  function draw() {
    box.lang = language
    ;[].forEach.call(box.querySelectorAll('[data-say]'), function (el) { el.textContent = t(el.getAttribute('data-say')) })
    // The address for help is a link in every language.
    var care = find('.o-care'), site = 'findahelpline.com', link = document.createElement('a'), parts = care.textContent.split(site)
    link.href = 'https://' + site
    link.target = '_blank'
    link.rel = 'noopener'
    link.textContent = site
    care.textContent = parts[0]
    care.appendChild(link)
    care.appendChild(document.createTextNode(parts[1] || ''))
    status.textContent = t(stage)
    bar.setAttribute('aria-label', t('Loading'))
    if (told) (needs.open ? find('.o-why') : note.firstChild).textContent = t(told)
    find('.o-languages').setAttribute('aria-label', t('Language'))
    ;[].forEach.call(box.querySelectorAll('.o-languages button'), function (b) { b.setAttribute('aria-pressed', String(b.lang === language)) })
    ;[].forEach.call(box.querySelectorAll('[data-pref]'), function (b) { b.setAttribute('aria-pressed', String(state[b.getAttribute('data-pref')])) })
    var still = state.gentle || weak
    if (still !== box.classList.contains('still')) {
      // Some of the pictures begin again when this changes. They are brought back beside the captions.
      var now = clock()
      box.classList.toggle('still', still)
      if (now !== null) box.getAnimations({ subtree: true }).forEach(function (a) { if (a.effect.getTiming().duration === ROUND) a.currentTime = now })
    }
    box.classList.toggle('noted', !note.hidden)
  }
  function choose(name, on) {
    state[name] = on
    if (name === 'sound') hear(on)
    else {
      // Only what was chosen here is written; the rest of the saved preferences stays as it is.
      prefs = get('life.preferences.v1', {})
      if (name === 'gentle') prefs.gentle = on
      else { prefs.quality = on ? 0 : 1; picked = true }
      put('life.preferences.v1', prefs)
    }
    draw()
    if (opening.onchoice) opening.onchoice(name, on)
  }
  /** A device that is clearly weak is not asked: it begins lighter, and is told so. What a person chose is left alone. */
  function ease() {
    if (!picked && !state.lighter) choose('lighter', true)
    return state.lighter
  }
  /** A window opens at its first line, though its button has the focus and may stand further down. */
  function shows(w) {
    w.showModal ? w.showModal() : w.setAttribute('open', '')
    w.scrollTop = 0
  }
  /** A kind word about what to expect. It never stands in the way: everything stays open. */
  function tell(text, kind) {
    if (broken) return
    if (kind === 'broken') broken = true
    else if ((memory.told || []).indexOf(kind) >= 0) return
    else if (told) { later = [text, kind]; return } // one thing at a time
    told = text
    find('.o-lighter').hidden = kind === 'broken' || kind === 'network' || state.lighter
    find('.o-asis').hidden = kind === 'broken'
    find('.o-again').hidden = kind !== 'broken'
    note.setAttribute('data-kind', kind)
    // Who has less than this world needs is shown what that is, in a window. Everything else is a line on the page.
    if (/weak|software|measured/.test(kind) && needs.showModal) shows(needs)
    else { if (needs.open) needs.close(); note.hidden = false }
    find('.o-gate').hidden = broken
    draw()
  }
  function settle(kind) {
    // A last visit cut short is news each time. The rest is said once.
    if (kind && kind !== 'closed' && kind !== 'broken') keep({ told: [kind] })
    told = ''
    note.hidden = true
    box.classList.remove('noted')
  }
  function heard() {
    settle(note.getAttribute('data-kind'))
    if (later) { var next = later; later = null; return tell(next[0], next[1]) }
    if (about.open) return // its own closing goes on from here
    if (finished && memory.seen && !replay) leave()
    else (enter.hidden ? find('.o-more') : enter).focus({ preventScroll: true })
  }
  /** Another tab may have written meanwhile, so what is there is read again first. */
  function keep(more) {
    var now = get('life.opening', {})
    memory = { seen: more.seen || now.seen || memory.seen, told: (now.told || []).concat(memory.told || [], more.told || []).filter(function (k, i, all) { return all.indexOf(k) === i }) }
    put('life.opening', memory)
  }
  // Each tab remembers for itself whether it is still opening. A page that ran out of memory comes back in the same tab.
  function opens(on) { try { on ? sessionStorage.setItem('life.opening', '1') : sessionStorage.removeItem('life.opening') } catch (e) {} }
  var cut = false
  try { cut = !!sessionStorage.getItem('life.opening') } catch (e) {}

  /** `press` is the press on Enter, if there was one. Made with a key, the menu shows where the focus is. */
  function leave(press) {
    if (!finished || box.classList.contains('leaving')) return
    if (told) settle(note.getAttribute('data-kind'))
    keep({ seen: 1 })
    voice.pause()
    var soul = find('.o-soul'), from = getComputedStyle(soul).transform, home = find('.o-stage').getBoundingClientRect()
    box.classList.add('leaving')
    box.inert = true
    // The light settles on the tip of the great dome behind the menu, where toMenu() in main.ts looks. Who prefers stillness sees it fade where it is.
    soul.style.transform = from
    soul.offsetWidth
    if (!box.classList.contains('still')) soul.style.transform = 'translate(' + (innerWidth / 2 + innerHeight * (innerWidth > 840 ? 0.327 : 0.119) - home.left) + 'px,' + (innerHeight * 0.34 - home.top) + 'px) scale(.16)'
    soul.style.opacity = 0
    if (opening.onlevel) opening.onlevel(1)
    finished(!!press && press.type === 'click' && press.detail === 0)
    hiding = setTimeout(function () {
      box.hidden = true
      soul.style.transform = soul.style.opacity = ''
    }, /[?&]test\b/.test(location.search) ? 0 : 3500)
  }

  /** Uncover the opening again, whatever it was doing. */
  function show() {
    clearTimeout(hiding)
    find('.o-soul').style.transform = find('.o-soul').style.opacity = ''
    box.hidden = box.inert = false
    box.classList.remove('leaving')
  }

  // Sound begins with the first touch or key, as browsers ask. One recording plays from here on into the menu
  // (shared/player.js takes it over), and grows with the story. Lia reads the captions where she has a voice.
  var music = new Audio(), voice = new Audio(), levels = [0.35, 0.5, 0.65, 0.8, 1, 0.7], scene = -1, quiet = false
  music.preload = 'none'
  function number(key, or) { var v = null; try { v = localStorage.getItem(key) } catch (e) {} v = parseFloat(v); return v >= 0 && v <= 1 ? v : or }
  function at() {
    var now = clock()
    return ((now === null ? performance.now() : now) / (ROUND / 6)) % 6
  }
  function level() { return levels[Math.max(0, scene)] * (voice.paused || voice.muted ? 1 : 0.6) }
  function hear(on) {
    quiet = !on
    state.sound = on
    if (!on) { music.pause(); voice.pause(); return }
    var wanted = true
    try { wanted = localStorage.getItem('life.menuMusic') !== 'off' } catch (e) {}
    if (wanted && !opening.onlevel) {
      if (!music.src) music.src = './data/music/77.mp3'
      music.volume = number('life.volume', 0.5) * level()
      music.play().catch(function () {})
    }
    speakNow()
  }
  /** Read this scene's caption if it has only just begun. Otherwise from the next on: this one then plays unheard, since a
      phone lets a sound start later only if it once started with a touch. */
  function speakNow() {
    if (scene < 0) scene = Math.floor(at())
    read()
    voice.muted = at() % 1 >= 0.3
  }
  function read() {
    voice.pause()
    voice.muted = false
    if (!state.sound || ['en', 'es', 'hu'].indexOf(language) < 0) return
    var text = captions[scene], h = 2166136261, simple = ''
    text = language === 'en' ? text : words[text][language]
    for (var i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619) // as voiceKey in shared/voice.js
    try { if (language !== 'hu' && localStorage.getItem('life.voices') === 'piper') simple = 'piper/' } catch (e) {}
    voice.src = './data/narration/' + simple + (h >>> 0).toString(36) + '.mp3'
    voice.volume = number('life.volume.voice', 1)
    voice.play().catch(function () {})
  }
  setInterval(function () {
    if (!opening.covers()) return
    var now = Math.floor(at())
    if (now !== scene) { scene = now; read() }
    if (opening.onlevel) opening.onlevel(level())
    else if (!music.paused) music.volume += (number('life.volume', 0.5) * level() - music.volume) * 0.15
  }, 200)
  function first(e) {
    if (quiet || state.sound || !opening.covers()) return
    if (e.target.closest && e.target.closest('[data-pref=sound], .o-languages button')) return // their own press begins it
    hear(true)
    draw()
  }
  addEventListener('pointerup', first, true)
  addEventListener('keydown', function (e) {
    first(e)
    // The game's own keys wait until the opening has gone, wherever the focus is.
    if (opening.covers() && !box.contains(e.target)) e.stopImmediatePropagation()
  }, true)
  // The light leans toward a hand or a pointer.
  addEventListener('pointermove', function (e) {
    if (!opening.covers() || box.classList.contains('still')) return
    var s = find('.o-soul').getBoundingClientRect(), x = e.clientX - s.left, y = e.clientY - s.top, far = Math.sqrt(x * x + y * y) || 1, lean = Math.min(far * 0.3, Math.min(innerWidth, innerHeight) * 0.08)
    find('.o-soul b').style.transform = 'translate(' + (x / far) * lean + 'px,' + (y / far) * lean + 'px)'
  })

  var opening = (window.opening = {
    begun: false,
    music: music,
    level: level,
    /** Smaller pictures for a small screen with little memory, or a costly line. */
    get light() { return weak || state.lighter || !!net.saveData },
    state: state,
    /** Whether the graphics are somebody's own choice, or were made lighter here. Anything else is only the usual. */
    get picked() { return picked },
    get language() { return language },
    /** The game has changed the language, or is telling which one it uses. */
    speak: function (code) { language = code; draw() },
    /** Between 0 and 1. It only ever grows. */
    arrived: function (share) {
      done = Math.max(done, Math.min(1, share))
      bar.firstChild.style.transform = 'scaleX(' + Math.max(0.02, done) + ')'
      bar.setAttribute('aria-valuenow', String(Math.round(done * 100)))
    },
    building: function () { if (!finished) { stage = 'Opening the valley…'; draw() } },
    /** Everything is made. Who has been here goes straight on; a newcomer enters when they wish. */
    ready: function (then) {
      finished = then
      opens(false)
      if (broken) {
        // Something else on the page went wrong earlier. The world is here all the same.
        broken = false
        settle('broken')
        find('.o-gate').hidden = false
      }
      opening.arrived(1)
      if (memory.seen && !told && !about.open) return leave()
      stage = 'The world is open. Enter whenever you wish.'
      bar.hidden = true
      enter.hidden = false
      draw()
      if (note.hidden && !about.open && !needs.open) enter.focus({ preventScroll: true })
    },
    /** Sound was turned off here before the game could hear of it. */
    declined: function () { return quiet },
    /** True while the opening covers the world. */
    covers: function () { return !box.hidden && !box.classList.contains('leaving') },
    /** How long a picture of the world took here, in milliseconds. */
    measured: function (ms) { if (ms > 55 && opening.covers() && !state.lighter && ease()) tell('The world moved slowly on this device, so lighter graphics are on. You are welcome to continue.', 'measured') },
    failed: function (why) {
      show()
      tell(webgl ? why || 'Part of the world did not arrive. Please check the connection and try again.' : 'This browser cannot show the 3D world. A current version of Chrome, Edge, Firefox or Safari can, best of all on a computer.', 'broken')
    },
    /** Seen once more, from Settings. */
    again: function (then, now) {
      replay = true
      finished = then
      show()
      for (var name in now) state[name] = now[name]
      quiet = !state.sound
      scene = -1
      bar.hidden = true
      enter.hidden = false
      stage = 'The world is open. Enter whenever you wish.'
      draw()
      enter.focus({ preventScroll: true })
    },
  })

  // What this device says about itself. These are hints, never a verdict: Safari tells very little, and no list of
  // graphics chips is complete. The measured picture above, and a last visit that ended early, say more.
  var webgl = true, weak = false, net = navigator.connection || {}
  try {
    var gl = document.createElement('canvas').getContext('webgl2')
    webgl = !!gl
    if (gl) {
      var info = gl.getExtension('WEBGL_debug_renderer_info')
      var card = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
      var phone = matchMedia('(pointer: coarse)').matches
      var software = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(card)
      weak = software || (phone && (
        navigator.deviceMemory < 4 || navigator.deviceMemory === 4 && navigator.hardwareConcurrency < 8 || navigator.hardwareConcurrency <= 4 && !/Apple/.test(card) || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 8192 ||
        /Adreno \(TM\) [1-5]\d\d|Mali-[4T]|Mali-G(31|51|52|57)\b|PowerVR (SGX|Rogue G)/i.test(card)))
      var context = gl.getExtension('WEBGL_lose_context')
      if (context) context.loseContext()
    }
  } catch (e) { webgl = false }

  Object.keys(names).forEach(function (code) {
    var b = document.createElement('button')
    b.type = 'button'
    b.lang = code
    b.textContent = names[code]
    b.onclick = function () {
      language = code
      try { localStorage.setItem('life.language', code) } catch (e) {}
      draw()
      if (opening.onlanguage) opening.onlanguage(code)
      if (state.sound) speakNow()
      else if (!quiet) { hear(true); draw() }
    }
    find('.o-languages').appendChild(b)
  })
  ;[].forEach.call(box.querySelectorAll('[data-pref]'), function (b) {
    b.onclick = function () { var n = b.getAttribute('data-pref'); choose(n, !state[n]) }
  })
  find('.o-lighter').onclick = function () { choose('lighter', true); heard() }
  find('.o-asis').onclick = heard
  find('.o-go').onclick = function () { needs.close() }
  needs.addEventListener('close', function () { if (!broken) heard() })
  find('.o-again').onclick = function () { location.reload() }
  enter.onclick = leave
  find('.o-more').onclick = function () { shows(about) }
  find('.o-back').onclick = function () { about.close ? about.close() : about.removeAttribute('open') }
  // Whoever has been here before was only reading: the world may open now.
  about.addEventListener('close', function () { if (finished && memory.seen && !told && !replay) leave(); else if (finished) enter.focus() })
  box.addEventListener('keydown', function (e) { e.stopPropagation() })

  picked = typeof prefs.quality === 'number'
  if (webgl && weak) ease()
  draw()
  opening.arrived(0.02)
  if (!webgl) opening.failed()
  else if (cut) tell(state.lighter ? 'Last time, the world closed before it had opened. Lighter graphics are on, and closing other tabs may help too.' : 'Last time, the world closed before it had opened. Closing other tabs and choosing lighter graphics may help.', 'closed')
  else if (software && state.lighter) tell('This browser is drawing without the graphics card, so lighter graphics are on, and the world may move very slowly. Turning on hardware acceleration in the browser’s settings usually helps.', 'software')
  else if (weak && state.lighter) tell('This device may have less than this world needs, so lighter graphics are on. You are welcome to continue. The world may move slowly, or close by itself.', 'weak')
  else if (/^http/.test(location.protocol) && (net.saveData || /2g|3g/.test(net.effectiveType))) tell('The connection looks slow, so this first opening may take several minutes. The story keeps you company.', 'network')
  // A browser that runs out of memory ends the page without a word. Whoever leaves by themself is let go here first.
  opens(webgl)
  addEventListener('pagehide', function () { opens(false) })
  // A script that is lost, cut short or too new for this browser would otherwise leave this page waiting for ever.
  addEventListener('error', function (e) {
    if (opening.begun || finished) return
    if (e.target !== window && e.target.tagName === 'SCRIPT') opening.failed()
    else if (e.target === window) opening.failed('The world could not open this time. Trying again often helps, and so does closing other tabs.')
  }, true)
  addEventListener('load', function () { if (!opening.begun) opening.failed() })
  // Chromium says nothing at all when the page itself breaks off on the way: no error, no end. So the page looks whether it
  // is still growing. If the line comes back after all, ready() takes the notice away.
  var size = 0, still = 0
  var growing = setInterval(function () {
    if (opening.begun || document.readyState !== 'loading') return clearInterval(growing)
    var last = document.body.lastElementChild, now = document.body.children.length
    for (var n = last && last.firstChild; n; n = n.nextSibling) now += n.length || 0
    // A style sheet on its way holds the page back. That is waiting, not an end.
    still = now === size && !(last && last.tagName === 'LINK') ? still + 1 : 0
    size = now
    if (still === 10 && !broken) opening.failed()
  }, 2000)
  // Where the game is served as a site it can be kept on the device (public/sw.js). main.ts offers it in Settings.
  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); opening.install = e })
  if (location.protocol === 'https:' || /[?&]install\b/.test(location.search)) {
    [['manifest', './manifest.webmanifest'], ['apple-touch-icon', './icon-192.png'], ['icon', './icon-192.png']].forEach(function (l) {
      var el = document.createElement('link')
      el.rel = l[0]
      el.href = l[1]
      document.head.appendChild(el)
    })
  }
})()
