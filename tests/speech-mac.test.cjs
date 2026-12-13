const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { EventEmitter } = require('node:events');
const { PassThrough } = require('node:stream');
const { createSpeech } = require('../electron/speech.cjs');
test('Mac speech: CLI paths, stdin, file WAV, cache and cleanup without system voices', async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'kotoba Mac 日本語-'));
  let output, calls = 0;
  try {
    fs.mkdirSync(path.join(directory, 'open_jtalk_dic_utf_8-1.11'));
    for (const name of ['open_jtalk', 'mei_normal.htsvoice', 'open_jtalk_dic_utf_8-1.11/sys.dic']) fs.writeFileSync(path.join(directory, name), 'fixture');
    const wav = Buffer.alloc(128); wav.write('RIFF'); wav.write('WAVE', 8);
    const speech = createSpeech(directory, { platform: 'darwin', spawnProcess(executable, args, options) {
      calls++;
      assert.equal(executable, path.join(directory, 'open_jtalk'));
      assert.equal(options.shell, false);
      assert.deepEqual(args.slice(0, 6), ['-x', path.join(directory, 'open_jtalk_dic_utf_8-1.11'), '-m', path.join(directory, 'mei_normal.htsvoice'), '-r', '0.85']);
      assert.equal(args[6], '-ow'); output = args[7];
      const child = new EventEmitter(); child.stdin = new PassThrough(); child.stdout = new PassThrough(); child.stderr = new PassThrough(); child.kill = () => child.emit('close', 1);
      let text = ''; child.stdin.on('data', chunk => text += chunk);
      child.stdin.on('finish', () => { assert.equal(text, '私は学生です。\n'); fs.writeFileSync(output, wav); child.emit('close', 0); });
      return child;
    } });
    const result = await speech.synthesize('私は学生です。');
    assert.deepEqual(result.audio, wav); assert.equal(result.cached, false);
    assert.equal(fs.existsSync(path.dirname(output)), false);
    assert.equal((await speech.synthesize('私は学生です。')).cached, true);
    assert.equal(calls, 1);
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});
test('Mac packaging refuses missing speech assets and architecture mismatches', async () => {
  const beforePack = require('../scripts/before-pack.cjs');
  const { Arch } = require('builder-util');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kotoba-package-'));
  const context = { electronPlatformName: 'darwin', arch: Arch.arm64, packager: { projectDir: root } };
  try {
    await assert.rejects(beforePack(context), /未准备完成/);
    const directory = path.join(root, 'resources/speech-macos');
    fs.mkdirSync(path.join(directory, 'open_jtalk_dic_utf_8-1.11'), { recursive: true });
    for (const name of ['open_jtalk', 'mei_normal.htsvoice', 'open_jtalk_dic_utf_8-1.11/sys.dic']) fs.writeFileSync(path.join(directory, name), 'fixture');
    fs.writeFileSync(path.join(directory, 'build.json'), JSON.stringify({ arch: 'x64' }));
    await assert.rejects(beforePack(context), /架构不一致/);
    context.arch = Arch.x64; await beforePack(context);
    await beforePack({ electronPlatformName: 'win32' });
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
