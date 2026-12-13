const { _electron: electron, expect } = require('@playwright/test');
const fs = require('node:fs/promises'), path = require('node:path'), os = require('node:os');
const { selectStudy } = require('./select-study.cjs');
async function main() {
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'kotoba-timer-'));
  const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE; delete env.KOTOBA_DEV_URL;
  const app = await electron.launch({ args: [path.resolve(__dirname, '..'), '--user-data-dir=' + profile], env });
  try {
    const page = await app.firstWindow();
    await expect(page.locator('.loading-cover')).toHaveCount(0);
    await selectStudy(page, '选择册次', 'upper');
    await selectStudy(page, '选择课次', '1');
    await page.clock.install(); await page.clock.pauseAt(new Date());
    const start = () => page.getByRole('button', { name: '随机模式', exact: true }).click();
    const counter = page.locator('.review-controls > span');
    const advance = minutes => page.clock.fastForward(minutes * 60 * 1000);
    await start();
    const total = Number((await counter.innerText()).split('/')[1].trim());
    await advance(29); await expect(counter).toHaveText(`1 / ${total}`);
    await advance(1); await expect(counter).toHaveText(`2 / ${total}`);
    await advance(20);
    await page.getByRole('button', { name: '下一张', exact: true }).click();
    await expect(counter).toHaveText(`3 / ${total}`);
    await advance(10); await expect(counter).toHaveText(`3 / ${total}`);
    await advance(20); await expect(counter).toHaveText(`4 / ${total}`);
    for (let i = 4; i < total; i++) await page.getByRole('button', { name: '下一张', exact: true }).click();
    const last = await page.locator('.review-word h1').innerText();
    await advance(30); await expect(counter).toHaveText(`1 / ${total}`);
    await expect(page.locator('.review-word h1')).not.toHaveText(last);
    await page.keyboard.press('Escape'); await advance(60);
    await expect(page.locator('.review-card')).toHaveCount(0);
    await start(); await advance(29); await expect(counter).toHaveText(`1 / ${total}`);
    await advance(1); await expect(counter).toHaveText(`2 / ${total}`);
    console.log('PASS: 30-minute automatic rotation, manual reset, deck wrap, exit cleanup and fresh re-entry.');
  } finally { await app.close(); await fs.rm(profile, { recursive: true, force: true }); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
