const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const manifest = require('../src/data/shokyu1-sources.json');
const curriculum = require('../src/data/curriculum.json');

test('source import: all 123 packaged pages retain original checksums and correct chapter links', async () => {
  assert.equal(manifest.inputFiles, 125);
  assert.equal(manifest.pages.length, 123);
  assert.equal(new Set(manifest.pages.map(p=>p.sha256)).size,123);
  for (const source of manifest.pages) {
    const page=curriculum.sourcePages.find(p=>p.id===source.id);
    assert.equal(page.chapter,source.chapter);
    assert.ok(curriculum.chapters.find(c=>c.number===page.chapter).sourceIds.includes(page.id));
    const bytes=await fs.readFile(path.join(__dirname,'../public',page.path));
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),source.sha256,source.file);
  }
});
