const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createSpeech, validateText } = require('../electron/speech.cjs');

test('speech text: reject empty, oversized, binary and non-string input', () => {
  for (const text of ['', '  ', 'あ'.repeat(301), 'test\0', null, {}]) assert.throws(() => validateText(text));
  assert.equal(validateText(' 私は\n学生です。 '), '私は 学生です。');
});

test('bundled speech: synthesize real Japanese WAV without installed system voices or network', { skip: !['win32', 'darwin'].includes(process.platform), timeout: 30000 }, async () => {
  const speech = createSpeech(path.resolve(__dirname, process.platform === 'darwin' ? '../resources/speech-macos' : '../resources/speech'));
  const first = await speech.synthesize('私は学生です。');
  assert.equal(first.audio.toString('ascii', 0, 4), 'RIFF');
  assert.equal(first.audio.toString('ascii', 8, 12), 'WAVE');
  assert.ok(first.audio.length > 10000);
  assert.equal(first.cached, false);
  const second = await speech.synthesize('私は学生です。');
  assert.equal(second.cached, true);
  assert.deepEqual(first.audio, second.audio);
  const word = await speech.synthesize('日本語');
  assert.ok(word.audio.length > 10000);
  assert.notDeepEqual(first.audio, word.audio);
});

test('speech: missing resources produce a recoverable error', async () => {
  const speech = createSpeech(path.resolve(__dirname, '../.tools/missing-speech'));
  await assert.rejects(speech.synthesize('こんにちは。'), /资源缺失/);
});

test('speech: cancel pending synthesis and allow the next request', { skip: !['win32', 'darwin'].includes(process.platform), timeout: 30000 }, async () => {
  const speech = createSpeech(path.resolve(__dirname, process.platform === 'darwin' ? '../resources/speech-macos' : '../resources/speech'));
  const first = speech.synthesize('日本語を勉強しています。');
  const canceled = assert.rejects(first, /取消/);
  speech.cancel();
  await canceled;
  const next = await speech.synthesize('本を読みます。');
  assert.ok(next.audio.length > 10000);
});
