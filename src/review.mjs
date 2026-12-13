import { cleanText, findWords, wordKey } from './text.mjs'

// Keep each example attached to the grammar that actually supplies it.
export function indexWordExamples(lessons, words) {
  const index = new Map()
  for (const lesson of lessons) for (const [text, translation] of lesson.examples) {
    for (const word of findWords(text, words)) {
      const key = wordKey(word), rows = index.get(key) || []
      const existing = rows.find(row => cleanText(row.text) === cleanText(text))
      if (existing) {
        if (!existing.grammars.some(grammar => grammar.id === lesson.id)) existing.grammars.push(lesson)
      } else rows.push({ text, translation, lesson, grammars: [lesson] })
      index.set(key, rows)
    }
  }
  return index
}

export function reviewExamples(rows, limit = 3) {
  const selected = [], grammarIds = new Set()
  for (const row of rows) {
    if (row.grammars.some(grammar => !grammarIds.has(grammar.id))) {
      selected.push(row)
      row.grammars.forEach(grammar => grammarIds.add(grammar.id))
      if (selected.length === limit) return selected
    }
  }
  for (const row of rows) {
    if (!selected.includes(row)) selected.push(row)
    if (selected.length === limit) break
  }
  return selected
}

export function shuffledDeck(words, previousKey, random = Math.random) {
  const deck = [...words]
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  if (deck.length > 1 && wordKey(deck[0]) === previousKey) [deck[0], deck[1]] = [deck[1], deck[0]]
  return deck
}
