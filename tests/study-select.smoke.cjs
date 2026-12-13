const { _electron: electron, expect } = require('@playwright/test');
const fs = require('node:fs/promises'), path = require('node:path'), os = require('node:os');
const { selectStudy } = require('./select-study.cjs');
async function main() {
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'kotoba-select-'));
  const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE; delete env.KOTOBA_DEV_URL;
  const app = await electron.launch({ args: [path.resolve(__dirname, '..'), '--user-data-dir=' + profile], env });
  try {
    const page = await app.firstWindow();
    await expect(page.locator('.loading-cover')).toHaveCount(0);
    const book = page.getByRole('combobox', { name: '选择册次' });
    const chapter = page.getByRole('combobox', { name: '选择课次' });
    await book.click(); await expect(book).toHaveAttribute('aria-expanded', 'true');
    await book.click(); await expect(book).toHaveAttribute('aria-expanded', 'false');
    await book.press('ArrowDown'); await book.press('End'); await book.press('Enter');
    await expect(book).toHaveAttribute('data-value', 'lower');
    await chapter.press('ArrowDown'); await chapter.press('End');
    await expect(page.getByRole('option', { name: /第 48 课/ })).toBeInViewport();
    await chapter.press('Enter'); await expect(chapter).toHaveAttribute('data-value', '48');
    await chapter.click(); await chapter.press('Home'); await chapter.press('Escape');
    await expect(chapter).toHaveAttribute('data-value', '48');
    await chapter.press('ArrowDown'); await chapter.press('2'); await chapter.press('5'); await chapter.press('Enter');
    await expect(chapter).toHaveAttribute('data-value', '25');
    await chapter.click(); await page.locator('.lesson h1').click();
    await expect(chapter).toHaveAttribute('aria-expanded', 'false');
    await selectStudy(page, '选择册次', 'upper');
    await chapter.click();
    await page.screenshot({ path: '.tools/study-select-preview.png' });
    await chapter.press('Escape');
    console.log('PASS: dropdown toggle, keyboard selection, scrolling, cancel, numeric lookup and outside dismissal.');
  } finally { await app.close(); await fs.rm(profile, { recursive: true, force: true }); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
