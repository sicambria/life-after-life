// Keeps the world on the device, so it opens quickly next time and also without a connection. Only files of this site, and
// only what somebody has already met: voices and music are kept once they have been heard.
const NAME = 'life-after-life-1'
const own = (url) => url.startsWith(self.registration.scope)
const good = (response) => response.status === 200 && response.type === 'basic'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => n.startsWith('life-after-life-') && n !== NAME).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  ),
)
// The first visit had everything before this stood here: main.ts says what it was. One missing file spoils nothing.
self.addEventListener('message', (e) => {
  if (!Array.isArray(e.data)) return
  e.waitUntil(
    caches.open(NAME).then((kept) =>
      Promise.all(
        [self.registration.scope, ...e.data.filter(own)].map(async (url) => {
          if (!(await kept.match(url))) await kept.add(url).catch(() => {})
        }),
      ),
    ),
  )
})
const SOUND = /\.mp3$/
/** Keep a copy. Sound is let go again, oldest first, so that it never fills the device. */
async function keep(key, response) {
  const kept = await caches.open(NAME)
  await kept.put(key, response)
  if (!SOUND.test(key)) return
  const music = /\/music\//.test(key),
    same = (await kept.keys()).filter(({ url }) => SOUND.test(url) && /\/music\//.test(url) === music)
  for (const old of same.slice(0, -(music ? 6 : 400))) await kept.delete(old)
}
/** Sound is asked for in parts, and a kept file is whole: give the part that was asked for. */
async function part(response, range) {
  const [, from, to] = /^bytes=(\d+)-(\d*)$/.exec(range) ?? []
  if (!from) return response
  const whole = await response.blob(),
    end = to ? Math.min(+to, whole.size - 1) : whole.size - 1
  return new Response(whole.slice(+from, end + 1), {
    status: 206,
    headers: { 'content-type': response.headers.get('content-type') ?? 'audio/mpeg', 'content-range': `bytes ${from}-${end}/${whole.size}`, 'accept-ranges': 'bytes' },
  })
}
/** An answer that began at the first byte and ran to the last is the whole file. */
async function whole(response) {
  const size = +(/^bytes 0-\d+\/(\d+)$/.exec(response.headers.get('content-range') ?? '')?.[1] ?? NaN),
    body = await response.blob()
  return body.size === size && new Response(body, { headers: { 'content-type': response.headers.get('content-type') ?? 'audio/mpeg' } })
}
/** A page that differs from the kept one is a new version: nothing of the old one is mixed into it. */
async function renew(page, response) {
  const last = await (await caches.open(NAME)).match(page),
    copy = response.clone()
  if (last && (await last.text()) !== (await response.text())) await caches.delete(NAME)
  await keep(page, copy)
}
self.addEventListener('fetch', (e) => {
  const { request } = e
  if (request.method !== 'GET' || !own(request.url)) return
  // Everything from the line is handed on at once. Its copy is put away beside it, and a full device still plays.
  const later = (work) => e.waitUntil(work.catch(() => {}))
  e.respondWith(
    (async () => {
      const kept = await caches.open(NAME)
      // The page itself is asked for anew whenever there is a connection, so a new version is never held back.
      if (request.mode === 'navigate') {
        const page = self.registration.scope
        try {
          const response = await fetch(request)
          if (good(response) && request.url.split('?')[0] === page) later(renew(page, response.clone()))
          return response
        } catch (error) {
          const last = await kept.match(page)
          if (last) return last
          throw error
        }
      }
      const key = request.url,
        range = request.headers.get('range'),
        last = await kept.match(key)
      if (last) return range ? part(last, range) : last
      const response = await fetch(request)
      if (good(response)) later(keep(key, response.clone()))
      else if (range === 'bytes=0-' && response.status === 206) {
        const copy = response.clone()
        later(whole(copy).then((file) => file && keep(key, file)))
      }
      return response
    })(),
  )
})
