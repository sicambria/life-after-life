import './gilding.css'
const icons = {
  Music:
    'M9 18V6l11-3v13M9 9l11-3M9 18a3 2.5 0 1 1-6 0a3 2.5 0 1 1 6 0M20 16a3 2.5 0 1 1-6 0a3 2.5 0 1 1 6 0',
  'Next track': 'M5 5l11 7-11 7zM19 5v14',
  'Next view': 'M4 12h15m-6-7 7 7-7 7',
  Scenery: 'M2 18l7-11 5 8 3-4 5 7zM17 6a2 2 0 1 0 0-.1',
  'Nature sounds off': 'M4 21 16 9M7 18Q0 7 21 3Q20 24 7 18Z',
  Light:
    'M7 12a5 5 0 1 0 10 0a5 5 0 1 0-10 0M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  Hide: 'M3 3l18 18M2 12Q6 6 8 7M12 6q6 0 10 6l-3 3M2 12Q8 20 15 17',
  Menu: 'M3 12 12 3l9 9M6 10v10h12V10M10 19v-5h4v5',
  Silence: 'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
  Map: 'M2 5l7-2 6 2 7-2v16l-7 2-6-2-7 2zM9 3v16m6-14v16',
  Planets: 'M5 12a7 7 0 1 0 14 0a7 7 0 1 0-14 0M4 12C-7 23 32 5 20 8',
  Studio: 'M3 9V4h6m6 0h6v5M3 15v5h6m6 0h6v-5M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0',
  Options: 'M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4m-6 2v4',
  'Play / pause': 'M8 5v14l11-7z',
}
icons['Choose music'] = icons.Music
icons['Scene studio'] = icons.Studio
icons['Settings & Help'] = icons.Options
icons['Main menu'] = icons.Menu
export function engrave(el, key) {
  if (!Object.hasOwn(icons, key)) return
  el.dataset.glyph = ''
  el.style.setProperty(
    '--glyph',
    `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.7' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='${icons[key]}'/%3E%3C/svg%3E")`,
  )
}
