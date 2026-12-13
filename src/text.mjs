import { verbForms } from './verb-forms.mjs'
export const cleanText = text => text.replace(/\[.*?\]/g, '').replace(/[{}]/g, '')
export const wordKey = word => word[0] + '/' + word[1]
const dictionaries = new WeakMap()
function compile(dictionary) {
  const starts = new Map(), cache = new Map(), counts = new Map()
  for (const word of dictionary) counts.set(word[0], (counts.get(word[0]) || 0) + 1)
  dictionary.forEach((word, index) => {
    for (const [text] of verbForms(word[0], word[1], word[3])) {
      if (!text || /[～~]/.test(text)) continue
      const rows = starts.get(text[0]) || []
      rows.push({ text, index, exact: text === word[0] }); starts.set(text[0], rows)
    }
  })
  for (const rows of starts.values()) rows.sort((a, b) => b.text.length - a.text.length || Number(b.exact) - Number(a.exact))
  return { starts, cache, counts }
}
export function findWords(text, dictionary) {
  if (!dictionaries.has(dictionary)) dictionaries.set(dictionary, compile(dictionary))
  const { starts, cache, counts } = dictionaries.get(dictionary)
  const plain = cleanText(text)
  if (cache.has(text)) return cache.get(text)
  const found = new Set()
  for (let pos = 0; pos < plain.length;) {
    const rows = starts.get(plain[pos]) || []
    const match = rows.find(row => plain.startsWith(row.text, pos))
    if (match) {
      for (const row of rows) if (row.text === match.text && row.exact === match.exact) found.add(row.index)
      pos += match.text.length
    } else pos++
  }
  const result = [...found].sort((a, b) => a - b).map(i => dictionary[i]).filter(word => {
    if (counts.get(word[0]) <= 1) return true
    const head = word[0].match(/^[一-龯々]+/)?.[0]
    if (!head) return true
    const readings = [...text.matchAll(new RegExp(head + '\\[([^\\]]+)\\]', 'g'))].map(m => m[1])
    return !readings.length || readings.some(reading => word[1].startsWith(reading))
  })
  if (cache.size > 4000) cache.clear()
  cache.set(text, result)
  return result
}
