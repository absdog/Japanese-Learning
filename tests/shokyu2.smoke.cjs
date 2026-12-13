const {selectStudy,studyOptions}=require('./select-study.cjs');
const {_electron:electron,expect}=require('@playwright/test');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const data=require('../src/data/curriculum.json');
async function main(){
  const profile=await fs.mkdtemp(path.join(os.tmpdir(),'kotoba-lower-'));
  const legacy={version:1,learned:['desu'],saved:['no'],knownWords:['私'],answers:{desu:0},level:'upper',kana:true,theme:'paper'};
  await fs.writeFile(path.join(profile,'progress.json'),JSON.stringify(legacy));
  const previous=require('./fixtures/curriculum-v2.json');
  await fs.writeFile(path.join(profile,'curriculum.json'),JSON.stringify(previous));
  await fs.writeFile(path.join(profile,'curriculum-bundled.json'),JSON.stringify(previous));
  const packaged=process.argv.includes('--packaged'),env={...process.env};delete env.ELECTRON_RUN_AS_NODE;delete env.KOTOBA_DEV_URL;
  let app;const errors=[];
  async function launch(){
    app=await electron.launch({...packaged?{executablePath:path.resolve(__dirname,'../release/win-unpacked/Kotoba.exe'),args:[]}:{args:[path.resolve(__dirname,'..'),'--user-data-dir='+profile]},env});
    const page=await app.firstWindow();page.on('pageerror',e=>errors.push(e.message));await expect(page.locator('.loading-cover')).toHaveCount(0);return page;
  }
  try{
    let page=await launch();const before=(await page.evaluate(()=>window.kotoba.load())).state;
    const book=()=>page.getByRole('combobox',{name:'选择册次'}),chapter=()=>page.getByRole('combobox',{name:'选择课次'});
    await expect(studyOptions(page, '选择册次')).toHaveCount(2);await selectStudy(page, '选择册次', 'lower');
    await expect(chapter()).toHaveAttribute('data-value', '25');await expect(studyOptions(page, '选择课次')).toHaveCount(25);
    await expect(page.locator('.lesson h1')).toHaveText('动词简体形＋名词');
    await expect(page.locator('.grammar-item')).toHaveCount(9);
    await selectStudy(page, '选择课次', '48');await expect(page.locator('.lesson h1')).toContainText('自谦');
    await page.locator('.source-reference summary').click();
    const lastVocabulary=page.locator('.source-pages img[src*="p288.jpg"]');await expect(lastVocabulary).toBeVisible();
    await expect.poll(()=>lastVocabulary.evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
    await page.locator('.source-reference summary').click();
    await page.locator('.word-pills button').filter({hasText:'持ちます'}).click();
    await expect(book()).toHaveAttribute('data-value', 'upper');await expect(page.locator('.word-title h1')).toHaveText('持ちます');
    await selectStudy(page, '选择册次', 'lower');await page.getByRole('button',{name:'语法学习',exact:true}).click();await selectStudy(page, '选择课次', '48');
    await page.getByRole('searchbox').fill('部品工場');await expect(page.locator('.grammar-item')).not.toHaveCount(0);
    await expect(page.locator('.lesson .category')).toHaveText('第25课');
    await page.getByRole('button',{name:'单词学习',exact:true}).click();await selectStudy(page, '选择课次', '25');
    await expect(page.locator('.word-title h1')).toHaveText('数学');await expect(page.locator('.reading')).toHaveText('すうがく');
    await expect(page.locator('.word-detail .example')).not.toHaveCount(0);
    await page.getByRole('searchbox').fill('中国人');await expect(page.locator('.word-item')).toHaveCount(0);
    await page.getByRole('searchbox').fill('');
    await page.context().setOffline(true);
    await page.evaluate(()=>{window.lowerPlays=0;const play=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){this.addEventListener('playing',()=>window.lowerPlays++,{once:true});return play.call(this)}});
    await page.locator('.word-audio').click();await page.waitForFunction(()=>window.lowerPlays>=1);
    await page.locator('.example .audio-btn').first().click();await page.waitForFunction(()=>window.lowerPlays>=2);
    await page.screenshot({path:path.resolve(__dirname,'../docs/shokyu2-vocabulary-preview.png'),fullPage:true});
    await page.getByRole('button',{name:'随机模式',exact:true}).click();await expect(page.locator('.review-top')).toContainText('初级下');
    const card=await page.locator('.review-word').evaluate(el=>[el.querySelector('h1').textContent,el.querySelector('.reading').textContent]);
    expect(data.wordIndex[card.join('/')].chapters).toContain(25);await expect(page.locator('.review-example')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await page.getByRole('button',{name:'语法学习',exact:true}).click();await selectStudy(page, '选择课次', '48');
    await page.screenshot({path:path.resolve(__dirname,'../docs/shokyu2-grammar-preview.png'),fullPage:true});
    await expect.poll(async()=>{const r=await page.evaluate(()=>window.kotoba.load());return r.state.level}).toBe('lower');
    await app.close();page=await launch();await expect(book()).toHaveAttribute('data-value', 'lower');await expect(chapter()).toHaveAttribute('data-value', '25');
    const record=(await page.evaluate(()=>window.kotoba.load())).state;
    for(const key of ['learned','saved','knownWords','answers','theme'])expect(record[key]).toEqual(before[key]);
    expect((await page.evaluate(()=>window.kotoba.load())).curriculum.version).toBe(3);
    if(errors.length)throw new Error(errors.join('\n'));
    console.log('PASS: upper-only upgrade, lower book chapters 25–48, scoped search, vocabulary order, lesson-48 PDF vocabulary source, offline audio, random scope and saved book selection.');
  }finally{if(app)await app.close().catch(()=>{});await fs.rm(profile,{recursive:true,force:true});}
}
main().catch(error=>{console.error(error);process.exitCode=1});
