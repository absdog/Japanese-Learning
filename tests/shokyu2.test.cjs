const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const data=require('../src/data/curriculum.json'),source=require('../src/data/shokyu2-sources.json');
const grammar=require('../src/data/shokyu2-grammar.cjs'),vocabulary=require('../src/data/shokyu2-vocabulary.cjs');
const {loadCurriculum}=require('../electron/curriculum-store.cjs');
test('lower volume: 24 lessons are ordered and match reviewed grammar and vocabulary sources',()=>{
  assert.deepEqual(data.levels.map(l=>l.id),['upper','lower']);
  const chapters=data.chapters.filter(c=>c.level==='lower');
  assert.deepEqual(chapters.map(c=>c.number),Array.from({length:24},(_,i)=>i+25));
  assert.equal(data.lessons.filter(l=>l.level==='lower').length,206);
  for(const c of chapters){
    const lessons=data.lessons.filter(l=>l.chapter===c.number);
    assert.deepEqual(lessons.map(l=>l.title),grammar[c.number].map(g=>g[0]));
    const keys=vocabulary[c.number].split(';').map(raw=>{const [w,r]=raw.split('|');return w+'/'+r});
    assert.deepEqual(c.wordKeys,[...new Set(keys)]);
    for(const key of c.wordKeys)assert.ok(data.wordIndex[key].chapters.includes(c.number));
  }
  assert.equal(data.coverage.books.find(b=>b.id==='lower').vocabularyEntries,1078);
  for(const key of ['明日/あす','明日/みょうにち','私/わたくし','空/から','空/そら','便/べん','便/びん'])assert.ok(data.wordIndex[key],key);
});
test('lower PDF boundary: no exercises or printed page 288 onward; retain lesson 48 vocabulary',async()=>{
  const pages=data.sourcePages.filter(p=>p.level==='lower');
  assert.equal(pages.length,174);assert.equal(source.excludedFromBookPage,288);
  assert.ok(pages.some(p=>p.pdfPage===288&&p.bookPage===273&&p.kind==='vocabulary'));
  assert.ok(pages.every(p=>p.bookPage<288&&p.pdfPage===p.bookPage+15&&!['exercise','test'].includes(p.kind)));
  for(const page of pages){
    const bytes=await fs.readFile(path.join(__dirname,'../public',page.path));
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),source.pages.find(p=>p.id===page.id).sha256);
  }
});
test('lower volume upgrade: existing upper-only installations receive both books and preserve notes',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'kotoba-lower-upgrade-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const previous=require('./fixtures/curriculum-v2.json');await loadCurriculum(dir,previous);
  const local=structuredClone(previous);local.lessons[0].explanation='个人笔记保留';
  await fs.writeFile(path.join(dir,'curriculum.json'),JSON.stringify(local));
  await fs.writeFile(path.join(dir,'progress.json'),'{}');
  const {curriculum}=await loadCurriculum(dir,data);
  assert.equal(curriculum.version,3);assert.equal(curriculum.chapters.length,48);
  assert.equal(curriculum.lessons[0].explanation,'个人笔记保留');
  assert.equal(curriculum.lessons.filter(l=>l.level==='lower').length,206);
  assert.equal(new Set(curriculum.lessons.map(l=>l.id)).size,curriculum.lessons.length);
  assert.equal(await fs.readFile(path.join(dir,'progress.json'),'utf8'),'{}');
});
test('lower verbs: match inflections and prefer an exact vocabulary entry over another verb potential',async()=>{
  const {findWords}=await import('../src/text.mjs');
  const names=text=>findWords(text,data.words).map(w=>w[0]);
  assert.ok(names('名前を書[か]かせました。').includes('書きます'));
  assert.ok(names('先生にほめられました。').includes('ほめます'));
  assert.ok(names('英語が話[はな]せます。').includes('話します'));
  assert.ok(names('少し休[やす]ませてください。').includes('休みます'));
  assert.ok(names('学校へ行[い]こう。').includes('行きます'));
  assert.ok(!names('資料をそろえます。').includes('そろいます'));
  assert.ok(names('資料をそろえます。').includes('そろえます'));
  assert.ok(names('お荷物は私がお持ちします。').includes('持ちます'));
  assert.ok(!names('お荷物は私がお持ちします。').includes('します'));
  const early=data.lessons.find(l=>l.level==='lower'&&l.title==='修饰语＋名词作主语');
  assert.ok(early.examples[0][0].includes('私[わたし]'));
  assert.ok(early.examples[0][0].includes('明日[あした]'));
});
