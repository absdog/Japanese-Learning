const fs=require('node:fs'),path=require('node:path');
const upper=require('./import-shokyu1.cjs');
const {compileLower}=require('./import-shokyu2.cjs');
const {validateCurriculum}=require('../electron/curriculum.cjs');
const lower=compileLower(upper);
const words=structuredClone(upper.words),wordIndex=structuredClone(upper.wordIndex);
const byKey=new Map(words.map(w=>[w[0]+'/'+w[1],w]));
for(const word of lower.words){
  const key=word[0]+'/'+word[1];
  if(!byKey.has(key)){const row=[...word];words.push(row);byKey.set(key,row);wordIndex[key]=structuredClone(lower.wordIndex[key]);continue;}
  const row=byKey.get(key);
  for(const meaning of word[2].split('；'))if(!row[2].includes(meaning))row[2]+='；'+meaning;
  if(!row[3].includes('动词')&&word[3].includes('动词'))row[3]=word[3];
  wordIndex[key].chapters=[...new Set([...wordIndex[key].chapters,...lower.wordIndex[key].chapters])].sort((a,b)=>a-b);
}
const lessons=[...upper.lessons,...lower.lessons];
const sourcePages=[...upper.sourcePages.map(p=>({...p,level:'upper'})),...lower.sourcePages];
const curriculum={version:3,note:'初级上依据用户提供的第二版图片，初级下依据用户提供的PDF。按第1～48课顺序整理语法与生词。下册按书内印刷页码排除第288页及之后，课内练习、模拟试题未导入。单元补充词汇页保留原页供查阅；中高级尚未导入。',levels:[...upper.levels,...lower.levels],chapters:[...upper.chapters.map(c=>({...c,level:'upper'})),...lower.chapters],lessons,words,wordIndex,sourcePages,coverage:{book:'标准日本语 初级上下',chapters:48,sourceFiles:126,uniqueSourcePages:sourcePages.length,grammarPoints:lessons.length,vocabularyEntries:upper.coverage.vocabularyEntries+lower.coverage.vocabularyEntries,uniqueWords:words.length,exampleCount:lessons.reduce((n,l)=>n+l.examples.length,0),books:[{id:'upper',...upper.coverage},{id:'lower',...lower.coverage}]}};
validateCurriculum(curriculum);
fs.writeFileSync(path.join(__dirname,'../src/data/curriculum.json'),JSON.stringify(curriculum,null,2)+'\n');
console.log(JSON.stringify(curriculum.coverage,null,2));
