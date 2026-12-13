const { _electron: electron, expect } = require('@playwright/test');
const path = require('node:path');
const fs = require('node:fs/promises');
const os = require('node:os');
async function main() {
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'kotoba-voice-test-'));
  const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE; delete env.KOTOBA_DEV_URL;
  const packaged = process.argv.includes('--packaged');
  const app = await electron.launch({
    ...(packaged ? { executablePath: path.resolve(__dirname, '../release/win-unpacked/Kotoba.exe'), args: [] } : { args: [path.resolve(__dirname, '..'), '--user-data-dir=' + profile] }), env
  });
  try {
    const page = await app.firstWindow();
    await expect(page.locator('.loading-cover')).toHaveCount(0);
    await page.context().setOffline(true);
    await page.evaluate(() => {
      Object.defineProperty(window, 'speechSynthesis', { get() { throw new Error('System speech must not be used'); } });
      window.testAudioPlays = 0;
      const originalPlay = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        this.addEventListener('playing', () => window.testAudioPlays++, { once: true });
        return originalPlay.call(this);
      };
    });
    await page.locator('.example .audio-btn').first().click();
    await page.waitForFunction(() => window.testAudioPlays >= 1, { timeout: 15000 });
    await expect(page.locator('.example .audio-btn').first()).toHaveClass(/speaking/);
    await page.locator('.example .audio-btn').first().click();
    await expect(page.locator('.audio-btn.speaking')).toHaveCount(0);
    await page.getByRole('button', { name: '单词学习', exact: true }).click();
    await page.locator('.word-audio').click();
    await page.waitForFunction(() => window.testAudioPlays >= 2, { timeout: 15000 });
    await page.locator('.example .audio-btn').first().click();
    await page.waitForFunction(() => window.testAudioPlays >= 3, { timeout: 15000 });
    const response = await page.evaluate(() => window.kotoba.synthesize('私は学生です。'));
    if (!response.ok || response.audio.length < 10000) throw new Error('Bundled IPC synthesis failed');
    console.log(`PASS: ${packaged ? 'packaged EXE' : 'desktop'} plays grammar examples, words and word examples offline, with system speech blocked; click-to-stop works.`);
  } finally { await app.close(); await fs.rm(profile, { recursive: true, force: true }); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
