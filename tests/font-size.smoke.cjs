const { _electron: electron, expect } = require('@playwright/test');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
async function main() {
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'kotoba-font-'));
  const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE; delete env.KOTOBA_DEV_URL;
  let app;
  async function launch() {
    app = await electron.launch({ args: [path.resolve(__dirname, '..'), '--user-data-dir=' + profile], env });
    const page = await app.firstWindow();
    await expect(page.locator('.loading-cover')).toHaveCount(0);
    return page;
  }
  try {
    let page = await launch();
    await expect(page.locator('html')).toHaveAttribute('data-font-size', 'small');
    let previous = 0;
    for (const size of ['small', 'medium', 'large']) {
      await page.getByLabel('字号', { exact: true }).selectOption(size);
      await expect(page.locator('html')).toHaveAttribute('data-font-size', size);
      const font = await page.locator('.lesson-head h1').evaluate(el => parseFloat(getComputedStyle(el).fontSize));
      expect(font).toBeGreaterThan(previous); previous = font;
    }
    await expect.poll(async () => JSON.parse(await fs.readFile(path.join(profile, 'progress.json'), 'utf8')).fontSize).toBe('large');
    await app.close(); page = await launch();
    await expect(page.getByLabel('字号', { exact: true })).toHaveValue('large');
    await page.locator('.review-start').click();
    await page.getByLabel('字号', { exact: true }).selectOption('small');
    await expect(page.locator('html')).toHaveAttribute('data-font-size', 'small');
    const size = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getSize());
    expect(size).toEqual([480, 480]);
    console.log('PASS: three font sizes, small default, persistence, card controls and fixed card dimensions');
  } finally {
    if (app) await app.close().catch(() => {});
    await fs.rm(profile, { recursive: true, force: true });
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
