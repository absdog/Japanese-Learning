const { _electron: electron, expect } = require('@playwright/test');
const path = require('node:path');
const fs = require('node:fs/promises');
const os = require('node:os');
const themes = require('../src/data/themes.json');
async function main() {
  const profile=await fs.mkdtemp(path.join(os.tmpdir(),'kotoba-themes-'));
  const legacy={version:1,learned:['desu'],saved:['no'],knownWords:['私'],answers:{desu:0},level:'upper',kana:true};
  await fs.writeFile(path.join(profile,'progress.json'),JSON.stringify(legacy));
  const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;delete env.KOTOBA_DEV_URL;
  const packaged=process.argv.includes('--packaged');
  let app;const errors=[];
  const rgb=hex=>`rgb(${[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).join(', ')})`;
  async function launch(){
    app=await electron.launch({...packaged?{executablePath:path.resolve(__dirname,'../release/win-unpacked/Kotoba.exe'),args:[]}:{args:[path.resolve(__dirname,'..'),'--user-data-dir='+profile]},env});
    const page=await app.firstWindow();page.on('pageerror',error=>errors.push(error.message));
    await expect(page.locator('.loading-cover')).toHaveCount(0);return page;
  }
  try{
    let page=await launch();
    if(!packaged) await expect(page.locator('html')).toHaveAttribute('data-theme','blue');
    await page.getByRole('button',{name:'选择主题',exact:true}).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.locator('.theme-option')).toHaveCount(4);
    for(const theme of themes){
      await page.getByRole('button',{name:theme.name,exact:true}).click();
      await expect(page.locator('html')).toHaveAttribute('data-theme',theme.id);
      await expect(page.getByRole('button',{name:theme.name,exact:true})).toHaveAttribute('aria-pressed','true');
      expect(await page.locator('.study-panel').first().evaluate(el=>getComputedStyle(el).backgroundColor)).toBe(rgb(theme.colors.surface));
      expect(await page.locator('.source-reference').evaluate(el=>getComputedStyle(el).backgroundColor)).toBe(rgb(theme.colors.surface));
      await expect.poll(()=>app.evaluate(({nativeTheme})=>nativeTheme.shouldUseDarkColors)).toBe(theme.dark);
    }
    await page.screenshot({path:path.resolve(__dirname,'../docs/theme-picker-preview.png'),fullPage:false});
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).not.toBeVisible();
    await page.getByRole('button',{name:'随机模式',exact:true}).click();
    await expect(page.locator('.review-card')).toBeVisible();
    expect(await page.locator('.review-card').evaluate(el=>getComputedStyle(el).backgroundColor)).toBe(rgb(themes[3].colors.surface));
    await page.getByRole('button',{name:'选择主题',exact:true}).click();
    await page.getByRole('button',{name:'纸页米白',exact:true}).click();
    if(await page.getByRole('dialog').evaluate(el=>el.scrollWidth>el.clientWidth))throw new Error('Theme picker horizontal overflow');
    await page.keyboard.press('Escape');
    await expect(page.locator('.review-card')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme','paper');
    const fixed=await app.evaluate(({BrowserWindow})=>{const win=BrowserWindow.getAllWindows()[0];return{size:win.getSize(),top:win.isAlwaysOnTop()}});
    expect(fixed).toEqual({size:[480,480],top:true});
    await page.getByRole('button',{name:'选择主题',exact:true}).click();
    await page.getByRole('button',{name:'午夜蓝',exact:true}).click();
    await page.getByRole('button',{name:'关闭主题选择',exact:true}).click();
    await page.screenshot({path:path.resolve(__dirname,'../docs/theme-night-card.png'),fullPage:true});
    if(!packaged)await expect.poll(async()=>JSON.parse(await fs.readFile(path.join(profile,'progress.json'),'utf8')).theme).toBe('night');
    await app.close();page=await launch();
    await expect(page.locator('html')).toHaveAttribute('data-theme','night');
    if(!packaged){const record=JSON.parse(await fs.readFile(path.join(profile,'progress.json'),'utf8'));for(const key of ['learned','saved','knownWords','answers'])expect(record[key]).toEqual(legacy[key]);}
    const invalid=await page.evaluate(()=>window.kotoba.setTheme('unknown'));
    expect(invalid.ok).toBe(false);
    // Leave the regular application in the blue theme after the smoke test.
    await page.getByRole('button',{name:'选择主题',exact:true}).click();
    await page.getByRole('button',{name:'海盐蓝',exact:true}).click();
    await page.getByRole('button',{name:'关闭主题选择',exact:true}).click();
    if(errors.length)throw new Error(errors.join('\n'));
    console.log('PASS: four live themes, native dark mode, matching review card, modal keyboard handling, fixed card size, restart persistence and legacy records.');
  }finally{if(app)await app.close().catch(()=>{});await fs.rm(profile,{recursive:true,force:true});}
}
main().catch(error=>{console.error(error);process.exitCode=1});
