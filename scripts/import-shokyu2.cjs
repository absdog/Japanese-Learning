const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const grammar=require('../src/data/shokyu2-grammar.cjs');
const vocabulary=require('../src/data/shokyu2-vocabulary.cjs');
const sources=require('../src/data/shokyu2-sources.json');
const {createAnnotator}=require('./annotate-japanese.cjs');
const root=path.resolve(__dirname,'..');
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const sourceFile=path.join(root,sources.sourceFile);
if(hash(fs.readFileSync(sourceFile))!==sources.sha256)throw Error('初级下PDF已变化，请先重新核对来源页');
const out=path.join(root,'public/textbook/shokyu2');fs.mkdirSync(out,{recursive:true});
for(const page of sources.pages){
  if(page.bookPage>=sources.excludedFromBookPage||['exercise','test'].includes(page.kind))throw Error('不应导入习题页');
  const destination=path.join(out,page.file),cached=path.join(root,'.tools/shokyu2',page.file);
  const input=fs.existsSync(cached)?cached:destination;
  const bytes=fs.readFileSync(input);if(hash(bytes)!==page.sha256)throw Error('来源页校验失败：'+page.file);
  if(input!==destination)fs.copyFileSync(input,destination);
}
const types={n:'名词',v1:'一类动词',v2:'二类动词',v3:'三类动词',a1:'一类形容词',a2:'二类形容词',adv:'副词',pro:'代词',q:'疑问词',pn:'专有名词',det:'连体词',int:'叹词',conj:'连词',phrase:'表达',prefix:'前缀',suffix:'后缀'};
const words=[],wordIndex={},chapterKeys={},byKey=new Map();let entryCount=0;
for(const chapter of sources.chapters){
  if(!vocabulary[chapter.number]||!grammar[chapter.number]?.length)throw Error('缺少第'+chapter.number+'课');
  for(const raw of vocabulary[chapter.number].split(';')){
    if(!raw.trim())continue;
    const [surface,reading,meaning,type='n']=raw.trim().split('|');
    if(!surface||!reading||!meaning||!types[type]||/[一-龯々]/.test(reading))throw Error('无效词汇：'+raw);
    const key=surface+'/'+reading;entryCount++;
    if(!byKey.has(key)){const row=[surface,reading,meaning,types[type]];byKey.set(key,row);words.push(row);wordIndex[key]={chapters:[],firstChapter:chapter.number};}
    else if(!byKey.get(key)[2].includes(meaning))byKey.get(key)[2]+='；'+meaning;
    if(!wordIndex[key].chapters.includes(chapter.number))wordIndex[key].chapters.push(chapter.number);
    (chapterKeys[chapter.number]||=[]).push(key);
  }
}
// Include the upper volume's known readings for shared vocabulary in lower examples.
function compileLower(upper){
  const upperKeys=new Set(upper.words.map(w=>w[0]+'/'+w[1]));
  const annotationWords=[...upper.words.map(w=>byKey.get(w[0]+'/'+w[1])||w),...words.filter(w=>!upperKeys.has(w[0]+'/'+w[1]))];
  const annotate=createAnnotator(annotationWords,{...upper.wordIndex,...wordIndex});
  const chapters=[],lessons=[];
  for(const chapter of sources.chapters){
    const sourceIds=sources.pages.filter(p=>p.chapter===chapter.number).map(p=>p.id),grammarIds=[];
    grammar[chapter.number].forEach(([title,meaning,form,explanation,examples],index)=>{
      const id=`s2-${chapter.number}-${String(index+1).padStart(2,'0')}`;grammarIds.push(id);
      lessons.push({id,level:'lower',chapter:chapter.number,order:index+1,title,meaning,category:`第${chapter.number}课`,form,explanation,tip:'',examples:examples.map(([jp,zh])=>[annotate(jp,chapter.number),zh]),sourceIds:sourceIds.filter(id=>sources.pages.find(p=>p.id===id).kind!=='supplement')});
    });
    chapters.push({...chapter,level:'lower',grammarIds,wordKeys:[...new Set(chapterKeys[chapter.number])],sourceIds});
  }
  return {levels:[{id:'lower',name:'初级下',label:'提供课本',subtitle:'按课本顺序学习',range:'第25～48课',hint:'书内第288页起不导入'}],chapters,lessons,words,wordIndex,sourcePages:sources.pages.map(p=>({...p,level:'lower',path:'textbook/shokyu2/'+p.file})),coverage:{book:'标准日本语 初级下（用户提供PDF）',chapters:24,firstChapter:25,lastChapter:48,sourceFile:sources.sourceFile,pdfPages:sources.pdfPages,excludedFromBookPage:sources.excludedFromBookPage,sourcePages:sources.pages.length,grammarPoints:lessons.length,exampleCount:lessons.reduce((n,l)=>n+l.examples.length,0),vocabularyEntries:entryCount,uniqueWords:words.length}};
}
module.exports={compileLower};
