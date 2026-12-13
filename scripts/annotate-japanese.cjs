const {verbForms}=require('../src/verb-forms.mjs');
function ruby(surface,reading){
  const tokens=surface.match(/[一-龯々]+|[^一-龯々]+/g)||[];let cursor=0,result='';
  for(let i=0;i<tokens.length;i++){
    const token=tokens[i];
    if(!/^[一-龯々]+$/.test(token)){if(!reading.startsWith(token,cursor))return surface;result+=token;cursor+=token.length;continue;}
    const next=tokens[i+1],end=next?reading.indexOf(next,cursor+1):reading.length;
    if(end<=cursor)return surface;
    const pronunciation=reading.slice(cursor,end);if(/[一-龯々]/.test(pronunciation))return surface;
    result+=token+'['+pronunciation+']';cursor=end;
  }
  return cursor===reading.length?result:surface;
}
function createAnnotator(words,wordIndex){
  const entries=[];
  for(const word of words){
    if(!/[一-龯々]/.test(word[0])||/[～~]/.test(word[0]))continue;
    const chapters=wordIndex[word[0]+'/'+word[1]]?.chapters||[];
    for(const [surface,reading]of verbForms(word[0],word[1],word[3]))entries.push({surface,reading,replacement:ruby(surface,reading),chapters,exact:surface===word[0]});
  }
  const preferred={'空':'そら','便':'びん'};
  entries.sort((a,b)=>b.surface.length-a.surface.length||Number(b.exact)-Number(a.exact)||Number(preferred[b.surface]===b.reading)-Number(preferred[a.surface]===a.reading));const lookup=new Map();
  for(const entry of entries){const rows=lookup.get(entry.surface[0])||[];rows.push(entry);lookup.set(entry.surface[0],rows);}
  return function annotate(text,chapter){
    let output='',position=0;
    while(position<text.length){
      const rows=lookup.get(text[position])||[],first=rows.find(row=>text.startsWith(row.surface,position)&&!(row.surface.length===1&&/[一-龯々]/.test((text[position-1]||'')+(text[position+1]||''))));
      if(first){const row=rows.find(row=>row.surface===first.surface&&row.exact===first.exact&&row.chapters.includes(chapter))||first;output+=row.replacement;position+=row.surface.length;}
      else output+=text[position++];
    }
    return output;
  };
}
module.exports={createAnnotator};
