import { t } from './locale.js'
// Scene presets contain camera, weather and tree placements. Never export story state or user writing.
const key = 'life.scenes.v1'
function valid(s) {
  if (
    !s ||
    typeof s.name !== 'string' ||
    !s.name.trim() ||
    s.name.length > 40 ||
    !Array.isArray(s.pose) ||
    s.pose.length !== 6 ||
    !s.pose.slice(0, 5).every(Number.isFinite)
  )
    return false
  const [x, y, z, yaw, pitch, air] = s.pose
  return (
    Math.max(Math.abs(x), Math.abs(z)) <= 1800 &&
    (s.trees === undefined ||
      (Array.isArray(s.trees) &&
        s.trees.length <= 16 &&
        s.trees.every(
          (t) =>
            Array.isArray(t) &&
            t.length === 4 &&
            t.every(Number.isFinite) &&
            Math.max(Math.abs(t[0]), Math.abs(t[1])) <= 1812 &&
            t[2] === 8 &&
            [0, 1, 2, 3].includes(t[3]),
        ))) &&
    y >= -18 &&
    y <= 1280 &&
    Math.abs(yaw) < 1e6 &&
    Math.abs(pitch) <= 1.6 &&
    typeof air === 'boolean' &&
    [0, 1, 2].includes(s.light) &&
    [0, 1].includes(s.rain) &&
    Number.isFinite(s.fov) &&
    s.fov >= 34 &&
    s.fov <= 85
  )
}
function parse(text) {
  const pack = JSON.parse(text)
  if (pack?.version !== 1 || !Array.isArray(pack.views) || pack.views.length > 24 || !pack.views.every(valid))
    throw Error('Invalid scene pack.')
  return pack.views.map(({ name, pose, fov, rain, light, trees }) => ({
    name,
    pose,
    fov,
    rain,
    light,
    trees,
  }))
}
export function loadViews() {
  try {
    return parse(localStorage.getItem(key))
  } catch {
    return []
  }
}
export function studio({ dialog, open, button, text, setLens, editTrees, capture, restoreScene }) {
  const items = loadViews()
  const encode = () => JSON.stringify({ version: 1, views: items })
  const before = []
  const status = document.createElement('p')
  status.setAttribute('role', 'status')
  function edit(change) {
    const prior = items.slice()
    try {
      change()
      if (items.length > 24 || !items.every(valid)) throw Error()
      localStorage.setItem(key, encode())
      before.push(prior)
      draw()
      status.textContent = t('Saved on this device. Find your views in Meditation.')
    } catch {
      items.splice(0, items.length, ...prior)
      status.textContent = t('Cannot save. Check storage access, file format and the 24-view limit.')
    }
  }
  function draw() {
    open('Scene studio')
    text(
      'Compose a view in Free Fly. Save its light, weather and lens for meditation. Story data stays private.',
    )
    const snap = capture()
    if (snap) {
      text('Plant on open ground twelve metres ahead of you. Save the view to keep your trees.')
      for (const [i, label] of ['Oak', 'Birch', 'Maple', 'Blossom'].entries())
        button(dialog, label, () => {
          if (editTrees(i)) draw()
          else status.textContent = t('Choose open land away from paths. Up to 16 trees per view.')
        })
      if (snap.trees.length)
        button(dialog, 'Undo planting', () => {
          editTrees(-1)
          draw()
        })
      const lens = document.createElement('input')
      lens.type = 'range'
      lens.min = '34'
      lens.max = '85'
      lens.value = String(snap.fov)
      const label = document.createElement('label')
      label.append(t('Field of view'), lens)
      dialog.append(label)
      lens.oninput = () => {
        snap.fov = Number(lens.value)
        setLens(snap.fov)
      }
      const input = document.createElement('input')
      input.maxLength = 40
      input.value = t('Valley view ') + (items.length + 1)
      input.setAttribute('aria-label', t('Scene name'))
      dialog.append(input)
      button(
        dialog,
        'Save view',
        () => {
          if (!input.value.trim()) {
            status.textContent = t('Give the view a name.')
            return
          }
          edit(() => items.push({ ...snap, name: input.value.trim() }))
        },
        true,
      )
    } else text('Return to Spiritual Worlds to capture a new scene.')
    button(dialog, 'Compose', () => dialog.close())
    if (before.length)
      button(dialog, 'Undo', () => {
        const old = before.at(-1)
        try {
          localStorage.setItem(key, JSON.stringify({ version: 1, views: old }))
          items.splice(0, items.length, ...before.pop())
          draw()
          status.textContent = t('Previous views restored.')
        } catch {
          status.textContent = t('Storage is unavailable.')
        }
      })
    for (const [i, item] of items.entries()) {
      const row = document.createElement('article')
      dialog.append(row)
      button(row, item.name, () => restoreScene(item)).textContent = item.name
      button(row, 'Remove', () => edit(() => items.splice(i, 1))).setAttribute(
        'aria-label',
        t('Remove ') + item.name,
      )
    }
    if (items.length)
      button(dialog, 'Export views', () => {
        const link = document.createElement('a')
        link.href = URL.createObjectURL(new Blob([encode()], { type: 'application/json' }))
        link.download = 'spiritual-worlds-views.json'
        link.click()
        setTimeout(() => URL.revokeObjectURL(link.href), 1000)
      })
    const file = document.createElement('input')
    file.type = 'file'
    file.accept = '.json'
    file.onchange = async () => {
      try {
        const chosen = file.files[0]
        if (!chosen || chosen.size > 131072) throw Error()
        const incoming = parse(await chosen.text())
        if (status.isConnected && dialog.open) edit(() => items.push(...incoming))
      } catch {
        status.textContent = t('Choose a valid scene pack under 128 KB.')
      }
      file.value = ''
    }
    button(dialog, 'Import views', () => file.click())
    dialog.append(status)
  }
  draw()
}
