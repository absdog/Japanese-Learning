const {selectStudy,studyOptions}=require('./select-study.cjs');
const { _electron: electron, expect } = require('@playwright/test');
const path = require('node:path');
async function main() {
  const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE;
  const app = await electron.launch({ executablePath: path.resolve(__dirname, '../release/win-unpacked/Kotoba.exe'), args: [], env });
  try {
    const page = await app.firstWindow();
    await expect(page.locator('.loading-cover')).toHaveCount(0);
    await selectStudy(page, '选择册次', 'upper');
    await expect(page.locator('.lesson h1')).toBeVisible();
    await expect(page.locator('nav button')).toHaveCount(2);
    await expect(page.locator('.example')).toHaveCount(4);
    const result = await page.evaluate(() => window.kotoba.load());
    if (!result.ok || result.curriculum.lessons.length !== 338 || result.curriculum.chapters.length !== 48 || result.curriculum.words.length !== 2178) throw new Error('Packaged curriculum or IPC unavailable');
    await page.locator('.source-reference summary').click();
    await expect(page.locator('.source-pages img').first()).toBeVisible();
    await expect.poll(()=>page.locator('.source-pages img').first().evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
    await page.locator('.source-reference summary').click();
    await page.screenshot({ path: path.resolve(__dirname, '../docs/desktop-preview.png'), fullPage: true });
    console.log('PASS: packaged Windows EXE starts offline, renders Vue and loads local JSON through IPC.');
  } finally { await app.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
