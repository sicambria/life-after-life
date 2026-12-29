// What each person is called, and known for, in every language. Written by tools/people.mjs.
import names from './people/names.json'
import { locale } from '../shared/locale.js'
export const named = (id) => {
  const [name, known] = names[id]?.[locale] ?? names[id]?.en ?? [id.replaceAll('_', ' '), '']
  return { name, known }
}
