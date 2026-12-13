const { test } = require('node:test');
const assert = require('node:assert/strict');
const data = require('../src/data/curriculum.json');

test('review: examples retain their real grammar and distinguish homograph readings', async () => {
  const { indexWordExamples, reviewExamples } = await import('../src/review.mjs');
  const { cleanText, findWords, wordKey } = await import('../src/text.mjs');
  const index = indexWordExamples(data.lessons, data.words);
  for (const [key, rows] of index) {
    assert.equal(new Set(rows.map(row => cleanText(row.text))).size, rows.length);
    for (const row of rows) {
      assert.ok(findWords(row.text, data.words).some(word => wordKey(word) === key));
      for (const grammar of row.grammars) {
        assert.ok(grammar.form && grammar.meaning && grammar.explanation);
        assert.ok(grammar.examples.some(([jp, zh]) => cleanText(jp) === cleanText(row.text) && zh === row.translation));
      }
    }
    const shown = reviewExamples(rows);
    assert.ok(shown.length > 0 && shown.length <= 3);
    assert.equal(new Set(shown).size, shown.length);
  }
  const homographs = indexWordExamples([
    { ...data.lessons[0], id:'rain', examples:[['雨が降[ふ]ります。','下雨。']] },
    { ...data.lessons[0], id:'exit', examples:[['バスを降[お]ります。','下公交车。']] }
  ], data.words);
  assert.equal(homographs.get('降ります/ふります').length,1);
  assert.equal(homographs.get('降ります/おります').length,1);
  assert.equal(homographs.get('降ります/ふります')[0].translation,'下雨。');
  assert.equal(homographs.get('降ります/おります')[0].translation,'下公交车。');
});

test('review: shuffle covers each eligible word once and avoids a repeated boundary card', async () => {
  const { shuffledDeck } = await import('../src/review.mjs');
  const { wordKey } = await import('../src/text.mjs');
  const pool = data.words.slice(0, 10), original = JSON.stringify(pool);
  const first = shuffledDeck(pool, null, () => 0.5);
  const second = shuffledDeck(pool, wordKey(first[0]), () => 0.5);
  assert.equal(JSON.stringify(pool), original);
  assert.deepEqual(first.map(wordKey).sort(), pool.map(wordKey).sort());
  assert.notEqual(wordKey(first[0]), wordKey(second[0]));
  assert.deepEqual(shuffledDeck([]), []);
  assert.deepEqual(shuffledDeck([pool[0]], wordKey(pool[0])), [pool[0]]);
});
