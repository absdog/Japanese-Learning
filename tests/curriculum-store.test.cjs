const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { loadCurriculum } = require('../electron/curriculum-store.cjs');
const seed = require('../src/data/curriculum.json');
const clone = value => structuredClone(value);
const oldSeed = require('./fixtures/curriculum-v1.json');
async function directory(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kotoba-curriculum-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true })); return dir;
}

test('curriculum update: first launch stores the bundled baseline', async t => {
  const dir = await directory(t);
  assert.deepEqual((await loadCurriculum(dir, seed)).curriculum, seed);
  assert.deepEqual(JSON.parse(await fs.readFile(path.join(dir, 'curriculum-bundled.json'), 'utf8')), seed);
});

test('curriculum update: migrate the actual demo to textbook order without retaining obsolete samples', async t => {
  const dir=await directory(t);
  await loadCurriculum(dir,oldSeed);
  const result=(await loadCurriculum(dir,seed)).curriculum;
  assert.deepEqual(result,seed);
  assert.equal(JSON.parse(await fs.readFile(path.join(dir,'curriculum-bundled.json'),'utf8')).version,seed.version);
});

test('curriculum update: preserve edited advanced demo content and its level during migration', async t => {
  const dir=await directory(t);await loadCurriculum(dir,oldSeed);
  const local=clone(oldSeed);const personal=local.lessons.find(l=>l.level==='middle');personal.explanation='个人笔记';
  await fs.writeFile(path.join(dir,'curriculum.json'),JSON.stringify(local));
  const result=(await loadCurriculum(dir,seed)).curriculum;
  assert.equal(result.lessons.find(l=>l.id===personal.id).explanation,'个人笔记');
  assert.ok(result.levels.some(l=>l.id==='middle'));
});

test('curriculum update: new built-in content reaches an existing installation while edits and progress survive', async t => {
  const dir = await directory(t);
  await loadCurriculum(dir, seed);
  const local = clone(seed); local.lessons[0].explanation = '本地个人笔记';
  local.lessons.push({ ...clone(seed.lessons[0]), id: 'personal-lesson' });
  local.words[0][2] = '自己修改的释义';
  await fs.writeFile(path.join(dir, 'curriculum.json'), JSON.stringify(local));
  await fs.writeFile(path.join(dir, 'progress.json'), '{"saved":["desu"]}');
  const update = clone(seed); update.version = seed.version + 1;
  update.lessons[1].explanation = '新版内置解释';
  update.lessons.push({ ...clone(seed.lessons[1]), id: 'new-bundled-lesson' });
  update.words.push(['追加', 'ついか', '添加', '名词']);
  const result = (await loadCurriculum(dir, update)).curriculum;
  assert.equal(result.lessons.find(l => l.id === seed.lessons[0].id).explanation, '本地个人笔记');
  assert.equal(result.lessons.find(l => l.id === seed.lessons[1].id).explanation, '新版内置解释');
  assert.ok(result.lessons.some(l => l.id === 'new-bundled-lesson'));
  assert.ok(result.lessons.some(l => l.id === 'personal-lesson'));
  assert.equal(result.words[0][2], '自己修改的释义');
  assert.ok(result.words.some(w => w[0] === '追加'));
  assert.equal(await fs.readFile(path.join(dir, 'progress.json'), 'utf8'), '{"saved":["desu"]}');
  const files = await fs.readdir(dir);
  assert.equal(files.filter(f => f.startsWith('curriculum-before-update-')).length, 1);
  await loadCurriculum(dir, update);
  assert.equal((await fs.readdir(dir)).filter(f => f.startsWith('curriculum-before-update-')).length, 1);
});

test('curriculum update: old installations initialize baseline without overwriting edits', async t => {
  const dir = await directory(t);
  const local = clone(seed); local.lessons[0].tip = '我的注释';
  await fs.writeFile(path.join(dir, 'curriculum.json'), JSON.stringify(local));
  const result = await loadCurriculum(dir, seed);
  assert.equal(result.curriculum.lessons[0].tip, '我的注释');
  assert.deepEqual(JSON.parse(await fs.readFile(path.join(dir, 'curriculum-bundled.json'), 'utf8')), seed);
});

test('curriculum update: malformed local files remain untouched; newer local versions never downgrade', async t => {
  const dir = await directory(t); const file = path.join(dir, 'curriculum.json');
  await fs.writeFile(file, '{broken');
  const broken = await loadCurriculum(dir, seed);
  assert.ok(broken.warning); assert.equal(await fs.readFile(file, 'utf8'), '{broken');
  const future = clone(seed); future.version = 99;
  await fs.writeFile(file, JSON.stringify(future));
  assert.equal((await loadCurriculum(dir, seed)).curriculum.version, 99);
});
