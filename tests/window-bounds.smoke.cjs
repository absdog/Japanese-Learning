const { _electron: electron, expect } = require('@playwright/test');
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
async function main(){
  const profile=await fs.mkdtemp(path.join(os.tmpdir(),'kotoba-bounds-'));
  const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;delete env.KOTOBA_DEV_URL;
  const packaged=process.argv.includes('--packaged');
  const app=await electron.launch({...packaged?{executablePath:path.resolve(__dirname,'../release/win-unpacked/Kotoba.exe'),args:[]}:{args:[path.resolve(__dirname,'..'),'--user-data-dir='+profile]},env});
  async function contained(){return app.evaluate(({BrowserWindow,screen})=>{const b=BrowserWindow.getAllWindows()[0].getBounds();return screen.getAllDisplays().some(({workArea:a})=>b.x>=a.x&&b.y>=a.y&&b.x+b.width<=a.x+a.width&&b.y+b.height<=a.y+a.height)})}
  async function moveOutside(){
    for(const [x,y] of [[-50000,-50000],[50000,50000],[-50000,50000],[50000,-50000]]){
      await app.evaluate(({BrowserWindow},position)=>BrowserWindow.getAllWindows()[0].setPosition(...position),[x,y]);
      await expect.poll(contained).toBe(true);
    }
    const prevented=await app.evaluate(({BrowserWindow})=>{let prevented=false;const win=BrowserWindow.getAllWindows()[0];win.emit('will-move',{preventDefault(){prevented=true}},{...win.getBounds(),x:-50000,y:-50000});return prevented});
    expect(prevented).toBe(true);await expect.poll(contained).toBe(true);
  }
  try{
    const page=await app.firstWindow();await expect(page.locator('.loading-cover')).toHaveCount(0);
    await expect.poll(contained).toBe(true);await moveOutside();
    await page.getByRole('button',{name:'随机模式',exact:true}).click();await moveOutside();
    expect(await app.evaluate(({BrowserWindow})=>{const win=BrowserWindow.getAllWindows()[0];return {size:win.getSize(),top:win.isAlwaysOnTop()}})).toEqual({size:[480,480],top:true});
    await page.keyboard.press('Escape');await expect(page.locator('.app-header')).toBeVisible();await expect.poll(contained).toBe(true);
    console.log('PASS: initial placement, all desktop edges, native drag interception and review/normal mode remain inside display work areas.');
  }finally{await app.close();await fs.rm(profile,{recursive:true,force:true});}
}
main().catch(error=>{console.error(error);process.exitCode=1});
