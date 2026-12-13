const path = require('node:path');
const fs = require('node:fs/promises');
const { createSpeech } = require('../electron/speech.cjs');
const curriculum = require('../src/data/curriculum.json');
async function main() {
  const { cleanText } = await import('../src/text.mjs');
  const speech = createSpeech(path.resolve(__dirname, '../resources/speech'));
  const corpus = [...new Set([...curriculum.lessons.flatMap(l => l.examples.map(e => cleanText(e[0]))), ...curriculum.words.map(w => w[0])])];
  let count = 0;
  for (const text of corpus) {
    const { audio } = await speech.synthesize(text);
    if (audio.length < 1000) throw new Error('Empty audio: ' + text);
    if (++count % 30 === 0) console.log(`Synthesized ${count}/${corpus.length}`);
  }
  const sample = await speech.synthesize('私は学生です。毎日、日本語を勉強しています。');
  await fs.writeFile(path.resolve(__dirname, '../docs/japanese-voice-sample.wav'), sample.audio);
  console.log(`PASS: all ${corpus.length} unique curriculum sentences and words generated offline. Sample saved to docs/japanese-voice-sample.wav.`);
}
main().catch(error => { console.error(error); process.exitCode = 1; });
