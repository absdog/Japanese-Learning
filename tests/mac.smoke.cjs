const { _electron: electron, expect } = require('@playwright/test');
const fs = require('node:fs/promises'), path = require('node:path'), os = require('node:os');
async function main() {
  if (process.platform !== 'darwin') { console.log('SKIP: requires a real Mac.'); return; }
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'kotoba-mac-'));
  const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE; delete env.KOTOBA_DEV_URL;
  const app = await electron.launch({ args: [path.resolve(__dirname, '..'), '--user-data-dir=' + profile], env });
  const errors = [];
  try {
    let page = await app.firstWindow(); page.on('pageerror', e => errors.push(e.message));
    await expect(page.locator('.loading-cover')).toHaveCount(0);
    await page.context().setOffline(true);
    await page.evaluate(() => { window.plays = 0; const original = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { this.addEventListener('playing', () => window.plays++, { once: true }); return original.call(this); }; });
    await page.locator('.examples .audio-btn').first().click();
    await expect.poll(() => page.evaluate(() => window.plays)).toBe(1);
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setFullScreen(true));
    await expect.poll(() => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isFullScreen())).toBe(true);
    await page.getByRole('button', { name: '随机模式', exact: true }).click();
    await expect.poll(() => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getSize())).toEqual([480, 480]);
    expect(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isAlwaysOnTop())).toBe(true);
    await page.keyboard.press('Escape');
    await expect.poll(() => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isFullScreen())).toBe(true);
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
    await app.evaluate(({ app }) => app.emit('activate'));
    page = await app.firstWindow();
    await expect(page.locator('.loading-cover')).toHaveCount(0);
    await expect(page.locator('.app-header')).toBeVisible();
    expect(errors).toEqual([]);
    console.log('PASS: Mac offline speech, full-screen card transition, fixed size, always-on-top and Dock reopen.');
  } finally { await app.close(); await fs.rm(profile, { recursive: true, force: true }); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
