// Written forms and readings travel together so example lookup and ruby agree.
export function verbForms(surface, reading, type) {
  const pairs = [[surface, reading]]
  if (!type.includes('动词') || !surface.endsWith('ます')) return pairs
  const stem = surface.slice(0, -2), rub = reading.slice(0, -2)
  const add = (s, r) => pairs.push([s, r])
  add(stem+'方',rub+'かた')
  if (type === '三类动词' && surface.endsWith('します')) {
    const name=surface.slice(0,-3), pronunciation=reading.slice(0,-3)
    if (/^[一-龯々]+$/.test(name)) for (const suffix of ['します','しました','いたします','いたしました','ください']) add('ご'+name+suffix,'ご'+pronunciation+suffix)
  } else if (['一类动词','二类动词'].includes(type) && rub.length > 1 && !/^[おご]/.test(surface) && !['行きます','くれます','いたします','なさいます','くださいます','いらっしゃいます'].includes(surface)) {
    for(const suffix of ['します','しました','いたします','いたしました','になります','になりました','ください'])add('お'+stem+suffix,'お'+rub+suffix)
  }
  for (const suffix of ['ません', 'ました', 'ませんでした', 'ましょう', 'たい', 'たくない', 'たかった']) add(stem + suffix, rub + suffix)
  function derived(s, r) {
    for (const suffix of ['る', 'ます', 'ません', 'ました', 'ない', 'なかった', 'て', 'た', 'れば']) add(s + suffix, r + suffix)
  }
  if (type === '三类动词' && surface.endsWith('します')) {
    const s=surface.slice(0,-3), r=reading.slice(0,-3)
    for(const suffix of ['する','した','して','しない','しなかった','しろ','しよう','すれば','しなければ'])add(s+suffix,r+suffix)
    derived(s+'でき',r+'でき');derived(s+'され',r+'され');derived(s+'させ',r+'させ');derived(s+'させられ',r+'させられ')
  } else if (type === '三类动词' && surface === '来ます') {
    for(const [s,r] of [['来る','くる'],['来て','きて'],['来た','きた'],['来ない','こない'],['来なかった','こなかった'],['来れば','くれば'],['来い','こい'],['来よう','こよう'],['来なければ','こなければ']])add(s,r)
    derived('来られ','こられ');derived('来させ','こさせ');derived('来させられ','こさせられ')
  } else if (type === '二类动词') {
    for(const suffix of ['る','て','た','ない','なかった','れば','よう','なければ'])add(stem+suffix,rub+suffix)
    add(surface==='くれます'?'くれ':stem+'ろ',surface==='くれます'?'くれ':rub+'ろ')
    derived(stem+'られ',rub+'られ');derived(stem+'させ',rub+'させ');derived(stem+'させられ',rub+'させられ')
  } else {
    const special=['なさいます','くださいます','おっしゃいます','いらっしゃいます','ございます'].includes(surface)
    const plainStem=special?stem.slice(0,-1)+'り':stem, plainRub=special?rub.slice(0,-1)+'り':rub
    const root=plainStem.slice(0,-1), rr=plainRub.slice(0,-1)
    const row={い:['う','わ','え','お','って','った'],き:['く','か','け','こ','いて','いた'],ぎ:['ぐ','が','げ','ご','いで','いだ'],し:['す','さ','せ','そ','して','した'],ち:['つ','た','て','と','って','った'],に:['ぬ','な','ね','の','んで','んだ'],び:['ぶ','ば','べ','ぼ','んで','んだ'],み:['む','ま','め','も','んで','んだ'],り:['る','ら','れ','ろ','って','った']}[plainStem.at(-1)]
    if(row){
      const [u,a,e,o,te,ta]=row
      for(const suffix of [u,a+'ない',a+'なかった',e+'ば',e,o+'う',a+'なければ',te,ta])add(root+suffix,rr+suffix)
      derived(root+e,rr+e);derived(root+a+'れ',rr+a+'れ');derived(root+a+'せ',rr+a+'せ');derived(root+a+'せられ',rr+a+'せられ')
      if(u!=='す')derived(root+a+'され',rr+a+'され')
      if(special)add(stem,rub)
      if(surface==='行きます')for(const suffix of ['って','った'])add('行'+suffix,'い'+suffix)
    }
  }
  for(const tail of ['始め','続け','終わり','出し'])for(const suffix of ['ます','ました','て','た']){
    const end=tail==='終わり'&&['て','た'].includes(suffix)?'終わっ'+suffix:tail+suffix
    const rr=tail==='終わり'&&['て','た'].includes(suffix)?'おわっ'+suffix:({始め:'はじめ',続け:'つづけ',終わり:'おわり',出し:'だし'}[tail])+suffix
    add(stem+end,rub+rr)
  }
  return [...new Map(pairs.filter(([s])=>surface!=='行きます'||!['行いて','行いた'].includes(s)).map(pair=>[pair[0],pair])).values()]
}
