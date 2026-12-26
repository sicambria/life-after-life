import { portrait } from './portraits.js'
import { caseId } from '../valley/inquiries.js'
import lives from './lives.json'
import { t, locale } from '../shared/locale.js'

// Historical context is distinct from fictional exercises. Never impersonate a source.
const shelf = [
  [
    'Socrates',
    'q',
    'Testing ideas through questions in the Socratic tradition',
    'Socratic method',
    'https://iep.utm.edu/socratic-method/',
  ],
  [
    'Mahatma Gandhi',
    'v',
    'Walking to the sea to challenge the salt tax without violence',
    'Salt March',
    'https://www.mkgandhi.org/articles/salt_march.php',
  ],
  [
    'Jesus',
    'c',
    'In Luke’s account, a Samaritan cares for a stranger. Who acted as a neighbor?',
    'Luke 10',
    'https://www.biblegateway.com/passage/?search=Luke+10%3A25-37&version=NIV',
  ],
  [
    'Buddha',
    'n',
    'The discourse on loving kindness extends goodwill to all living beings.',
    'Snp 1.8',
    'https://suttacentral.net/snp1.8/en/sujato',
  ],
  [
    'Fred Hollows',
    'c',
    'Making sight-restoring care more accessible',
    'Hollows Foundation',
    'https://www.hollows.org/who-we-are/',
  ],
  ...lives,
]
const prompts = {
  q: [
    'A friend calls a decision fair. How could you examine that together?',
    'Ask who had a say',
    'A missing voice changes the question.',
  ],
  p: [
    'Two neighbors want the same garden plot. How could they share a decision?',
    'Invite each to describe a need',
    'One needs morning sun. The other needs evening shade. A shared path becomes possible.',
  ],
  c: [
    'A traveler stops beside a heavy bag. What would help without taking over?',
    'Offer a seat',
    'The traveler sits down and keeps the bag close.',
  ],
  v: [
    'The meeting is ending before everyone has spoken. How could you make space?',
    'Ask for another round of speaking',
    'A neighbor asks for a written way to contribute.',
  ],
  n: [
    'A nest lies close to the path. How might you leave room for other lives?',
    'Take the longer path',
    'The birds return to feed their young.',
  ],
}
export function library({ dialog, open, text, button, study }) {
  let filter = ''
  function browse() {
    open('Lives of care')
    text('Explore one action from a person’s life. The exercises are fictional. No one speaks for the people named here.')
    const search = document.createElement('input')
    search.type = 'search'
    search.value = filter
    search.placeholder = t('Find a name')
    search.setAttribute('aria-label', search.placeholder)
    const list = document.createElement('article')
    dialog.append(search, list)
    const normalize = (s) => s.toLocaleLowerCase(locale).normalize('NFD').replace(/\p{M}/gu, '')
    function draw() {
      filter = search.value
      list.replaceChildren()
      for (const row of shelf)
        if (normalize(t(row[0]) + ' ' + row[0]).includes(normalize(filter)))
          button(list, row[0], () => read(row))
      if (!list.children.length) list.textContent = t('No match')
    }
    search.oninput = draw
    draw()
  }
  function read(row) {
    const [name, key, work, label, id] = row
    open(name)
    portrait(caseId(row), dialog)
    text(work)
    const source = document.createElement('a')
    source.href = id.startsWith('https:') ? id : 'https://api.nobelprize.org/2.1/laureate/' + id
    source.textContent = id.startsWith('https:') ? t(label) : t('Nobel Peace Prize · ') + label
    source.target = '_blank'
    source.rel = 'noopener noreferrer'
    dialog.append(source)
    button(dialog, 'Practice in the valley', () => study(row), true)
    const [question, action, result] = prompts[key]
    text(question)
    button(
      dialog,
      action,
      () => {
        open(name)
        text(result)
        button(dialog, 'Try again', () => read(row))
        button(dialog, 'Choose another life', browse)
      },
      true,
    )
    button(dialog, 'Choose another life', browse)
  }
  browse()
}
