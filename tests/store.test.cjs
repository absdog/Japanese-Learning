const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createStore, defaults, validateState } = require('../electron/store.cjs');
const curriculum = require('../src/data/curriculum.json');
const { validateCurriculum } = require('../electron/curriculum.cjs');

test('vocabulary: recognize inflections without matching kanji inside unrelated words', async () => {
  const { findWords } = await import('../src/text.mjs');
  const names = text => findWords(text, curriculum.words).map(w => w[0]);
  assert.deepEqual(names('図書館[としょかん]です。'), ['図書館']);
  assert.deepEqual(names('日本語[にほんご]です。'), ['日本語']);
  assert.ok(names('本[ほん]を読[よ]んでいます。').includes('読みます'));
  assert.ok(names('手紙[てがみ]を書[か]きます。').includes('書きます'));
  assert.ok(names('これは日本語[にほんご]の本[ほん]です。').includes('本'));
  assert.ok(!names('これは日本語[にほんご]の本[ほん]です。').includes('日本'));
  assert.deepEqual(findWords('雨が降[ふ]ります。',curriculum.words).filter(w=>w[0]==='降ります').map(w=>w[1]),['ふります']);
  assert.deepEqual(findWords('バスを降[お]ります。',curriculum.words).filter(w=>w[0]==='降ります').map(w=>w[1]),['おります']);
});

test('curriculum: malformed local content is rejected before rendering', () => {
  assert.equal(validateCurriculum(curriculum), curriculum);
  assert.throws(() => validateCurriculum({ levels: [], words: [], lessons: [] }));
  assert.throws(() => validateCurriculum({ ...curriculum, lessons: [{ ...curriculum.lessons[0], examples: null }] }));
  assert.throws(() => validateCurriculum({ ...curriculum, lessons: [{ ...curriculum.lessons[0], quiz: {} }] }));
});

test('curriculum: all 48 chapters have ordered grammar, vocabulary and readable examples', () => {
  assert.equal(new Set(curriculum.lessons.map(l => l.id)).size, 338);
  assert.equal(curriculum.lessons.reduce((n, l) => n + l.examples.length, 0), 1027);
  const ids = curriculum.levels.map(l => l.id);
  for (const lesson of curriculum.lessons) {
    assert.ok(ids.includes(lesson.level));
    assert.ok(lesson.title && lesson.meaning && lesson.form && lesson.explanation);
    assert.ok(lesson.examples.length >= 3);
    for (const [jp, zh] of lesson.examples) {
      assert.ok(jp && zh);
      assert.equal((jp.match(/\[/g) || []).length, (jp.match(/\]/g) || []).length);
      assert.equal((jp.match(/\{/g) || []).length, (jp.match(/\}/g) || []).length);
    }
  }
  const keys=curriculum.words.map(w=>w[0]+'/'+w[1]);
  assert.equal(new Set(keys).size, curriculum.words.length);
  assert.equal(curriculum.words.length,2178);
  assert.deepEqual(curriculum.chapters.map(c=>c.number),Array.from({length:48},(_,i)=>i+1));
  for(const chapter of curriculum.chapters){
    assert.ok(chapter.wordKeys.length > 0);
    assert.deepEqual(chapter.grammarIds,curriculum.lessons.filter(l=>l.chapter===chapter.number).map(l=>l.id));
    for(const key of chapter.wordKeys){assert.ok(keys.includes(key));assert.ok(curriculum.wordIndex[key].chapters.includes(chapter.number));}
  }
  for(const [surface,reading]of Object.entries(require('../src/data/shokyu1-reading-overrides.json'))){assert.ok(curriculum.words.some(w=>w[0]===surface&&w[1]===reading),surface);}
  assert.equal(curriculum.words.filter(w=>w[0]==='降ります').length,2);
  assert.equal(curriculum.words.filter(w=>w[0]==='違います').length,1);
  assert.equal(curriculum.sourcePages.length,297);
});

test('state: reject malformed imports and sanitize extra fields', () => {
  assert.throws(() => validateState(null));
  assert.throws(() => validateState({ ...defaults(), saved: ['a', 1] }));
  assert.throws(() => validateState({ ...defaults(), level: 'other' }));
  const state = validateState({ ...defaults(), saved: ['desu', 'desu'], answers: { desu: 0, invalid: 9 }, unexpected: true });
  assert.deepEqual(state.saved, ['desu']);
  assert.deepEqual(state.answers, { desu: 0 });
  assert.equal(state.unexpected, undefined);
});

test('theme preferences: old records migrate without losing data and selected themes persist', async t => {
  const legacy={...defaults(), saved:['desu'], knownWords:['私']}; delete legacy.theme;
  assert.equal(validateState(legacy).theme,'blue');
  assert.deepEqual(validateState(legacy).saved,['desu']);
  assert.equal(validateState({...legacy,theme:'removed-theme'}).theme,'blue');
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'kotoba-theme-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const store=createStore(dir);
  await store.save({...legacy,theme:'night'});
  const restored=(await createStore(dir).load()).state;
  assert.equal(restored.theme,'night');
  assert.deepEqual(restored.knownWords,['私']);
});

test('JSON storage: first run, ordered writes and persistence after reopening', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kotoba-test-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const store = createStore(dir);
  assert.deepEqual((await store.load()).state, defaults());
  await Promise.all([
    store.save({ ...defaults(), learned: ['desu'] }),
    store.save({ ...defaults(), learned: ['desu', 'no'], saved: ['no'], kana: false, answers: { desu: 0 } })
  ]);
  const restored = (await createStore(dir).load()).state;
  assert.deepEqual(restored.learned, ['desu', 'no']);
  assert.equal(restored.kana, false);
  assert.equal(restored.answers.desu, 0);
  assert.deepEqual(restored.saved, ['no']);
  await assert.rejects(fs.access(store.file + '.tmp'));
});

test('JSON storage: preserve corrupt records before recovering', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kotoba-test-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  await fs.writeFile(path.join(dir, 'progress.json'), '{broken');
  const result = await createStore(dir).load();
  assert.deepEqual(result.state, defaults());
  assert.ok(result.warning);
  const files = await fs.readdir(dir);
  const backup = files.find(f => f.includes('.corrupt-'));
  assert.equal(await fs.readFile(path.join(dir, backup), 'utf8'), '{broken');
});
