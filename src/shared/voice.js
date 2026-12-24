// The recorded voices: which clip belongs to a line, and which of the two sets is playing.
// Pocket TTS reads English and Spanish. Piper reads Hungarian, and can be chosen for the others in Settings.
import index from '../../data/narration/index.json'

export const voiceKey = (text) => {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return (h >>> 0).toString(36)
}
let piper = false
try {
  piper = localStorage.getItem('life.voices') === 'piper'
} catch {}
export const voices = () => (piper ? 'piper' : 'pocket')
export function choose(set) {
  piper = set === 'piper'
  try {
    localStorage.setItem('life.voices', set)
  } catch {}
}
/** Where the recording of this line is, or '' when it is told in words alone. */
export function clip(text) {
  const key = voiceKey(text),
    [voice] = index[key] ?? ['']
  return voice && `data/narration/${piper && !/^hu_/.test(voice) ? 'piper/' : ''}${key}.mp3`
}
