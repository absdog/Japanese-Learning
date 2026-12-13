const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const grammar = require('../src/data/shokyu1-grammar.cjs');
const vocabulary = require('../src/data/shokyu1-vocabulary.cjs');
const readingOverrides = require('../src/data/shokyu1-reading-overrides.json');
const root = path.resolve(__dirname, '..');
const sourceDir = path.join(root, 'docs/初级上');
const sourceIndexFile = path.join(root, 'src/data/shokyu1-sources.json');
const outDir = path.join(root, 'public/textbook/shokyu1');
const dataFile = path.join(root, 'src/data/curriculum.json');
const kana = text => text.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96));
const clean = text => text.replace(/\[.*?\]/g, '').replace(/[{}]/g, '');
const typeNames = { n:'名词', v1:'一类动词', v2:'二类动词', v3:'三类动词', a1:'一类形容词', a2:'二类形容词', adv:'副词', pro:'代词', q:'疑问词', pn:'专有名词', det:'连体词', int:'叹词', conj:'连词', phrase:'表达', prefix:'前缀', suffix:'后缀' };
const entries = [];
for (const [chapter, text] of Object.entries(vocabulary)) for (const raw of text.split(';')) {
  const parts = raw.trim().split('|'); if (!parts[0]) continue;
  entries.push({ chapter:+chapter, word:parts[0], meaning:parts[1], type:parts[2]||'n', override:parts.slice(3).filter(Boolean).at(-1) });
}
let lexicon;
const cachedLexicon = path.join(root, '.tools/japanese-lexicon.json');
if (fs.existsSync(cachedLexicon)) lexicon = JSON.parse(fs.readFileSync(cachedLexicon,'utf8'));
else {
  const binary = fs.readFileSync(path.join(root,'resources/speech/open_jtalk_dic_utf_8-1.11/sys.dic'));
  const offset = 72 + binary.readUInt32LE(24) + binary.readUInt32LE(28); lexicon = {};
  for (const feature of binary.subarray(offset).toString('utf8').split('\0')) {
    const p = feature.split(','); if (p.length < 9 || p[6] === '*' || p[7] === '*') continue;
    const reading = kana(p[7]); if (!lexicon[p[6]]) lexicon[p[6]] = [];
    if (!lexicon[p[6]].includes(reading)) lexicon[p[6]].push(reading);
  }
}
const unknown = [];
function readWord(word) {
  if (!/[一-龯々]/.test(word)) return word;
  const readings = lexicon[word];
  if (readings?.length) {
    const tail = word.match(/[ぁ-ん]+$/)?.[0];
    return (tail ? readings.find(r=>r.endsWith(tail)) : null) || readings[0];
  }
  let reading = '', position = 0;
  while (position < word.length) {
    if (!/[一-龯々]/.test(word[position])) { reading += word[position++]; continue; }
    let found = false;
    for (let length = Math.min(15, word.length-position); length > 0; length--) {
      const piece=word.slice(position,position+length);
      if (lexicon[piece]) { reading += readWord(piece); position += length; found=true; break; }
    }
    if (!found) { unknown.push(word); return word; }
  }
  return reading;
}
function readingFor(entry) {
  if (entry.override) return entry.override;
  if (readingOverrides[entry.word]) return readingOverrides[entry.word];
  const {word,type}=entry;
  if (type==='v3' && word.endsWith('します')) return readWord(word.slice(0,-3))+'します';
  if (word.endsWith('ます') && type==='v2') return readWord(word.slice(0,-2)+'る').slice(0,-1)+'ます';
  if (word.endsWith('ます') && type==='v1' && /[一-龯々]/.test(word)) {
    const stem=word.slice(0,-2), last=stem.at(-1), map={い:'う',き:'く',ぎ:'ぐ',し:'す',ち:'つ',に:'ぬ',び:'ぶ',み:'む',り:'る'};
    if (map[last]) return readWord(stem.slice(0,-1)+map[last]).slice(0,-1)+last+'ます';
  }
  return readWord(word);
}
const words=[], wordIndex={}, chapterKeys={}, byKey=new Map();
for (const entry of entries) {
  const reading=readingFor(entry), key=entry.word+'/'+reading;
  if (!reading || /[一-龯々]/.test(reading)) unknown.push(entry.word);
  if (!byKey.has(key)) {
    const row=[entry.word,reading,entry.meaning,typeNames[entry.type]];
    if (!row[2] || !row[3]) throw new Error('Invalid word '+entry.word);
    byKey.set(key,row); words.push(row); wordIndex[key]={chapters:[], firstChapter:entry.chapter};
  } else {
    const row=byKey.get(key); if (!row[2].includes(entry.meaning)) row[2]+='；'+entry.meaning;
  }
  if (!wordIndex[key].chapters.includes(entry.chapter)) wordIndex[key].chapters.push(entry.chapter);
  (chapterKeys[entry.chapter] ||= []).push(key);
}
if (unknown.length) { console.error('UNRESOLVED_READINGS', [...new Set(unknown)]); process.exit(1); }
const sources=JSON.parse(fs.readFileSync(sourceIndexFile,'utf8'));
fs.mkdirSync(outDir,{recursive:true});
for (const source of sources.pages) {
  const input=path.join(sourceDir,source.file);
  const actual=crypto.createHash('sha256').update(fs.readFileSync(input)).digest('hex');
  if (actual!==source.sha256) throw new Error('Source file changed: '+source.file);
  fs.copyFileSync(input,path.join(outDir,source.id+'.jpg'));
}
const annotate=require('./annotate-japanese.cjs').createAnnotator(words,wordIndex);
const lessons=[],chapters=[];
for (const [chapter,title,startPage,items] of grammar) {
  const sourceIds=sources.pages.filter(p=>p.chapter===chapter).map(p=>p.id);
  const grammarIds=[];
  items.forEach(([name,meaning,form,explanation,examples],index)=>{
    const id=`s1-${String(chapter).padStart(2,'0')}-${String(index+1).padStart(2,'0')}`;grammarIds.push(id);
    lessons.push({id,level:'upper',chapter,order:index+1,title:name,meaning,category:`第${chapter}课`,form,explanation,tip:'',examples:examples.map(([jp,zh])=>[annotate(jp,chapter),zh]),sourceIds});
  });
  chapters.push({number:chapter,title,startPage,grammarIds,wordKeys:[...new Set(chapterKeys[chapter]||[])],sourceIds});
}
const curriculum={version:2,note:'依据用户提供的第二版《标准日本语》初级上第1～24课图片整理，按课本顺序学习。语法讲解及补充例句经整理，教材原页保留供核对。其他五册尚未导入。',levels:[{id:'upper',name:'初级上',label:'第二版',subtitle:'按课本顺序学习',hint:'第1～24课',range:'初级上'}],chapters,words,wordIndex,lessons,sourcePages:sources.pages.map(p=>({id:p.id,chapter:p.chapter,bookPage:p.bookPage,path:'textbook/shokyu1/'+p.id+'.jpg',file:p.file})),coverage:{book:'标准日本语 第二版 初级上',chapters:24,sourceFiles:sources.inputFiles,uniqueSourcePages:sources.pages.length,grammarPoints:lessons.length,vocabularyEntries:entries.length,uniqueWords:words.length,exampleCount:lessons.reduce((n,l)=>n+l.examples.length,0)}};
module.exports=curriculum;
if(require.main===module)require('./import-curriculum.cjs');
