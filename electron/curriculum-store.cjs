const fs = require('node:fs/promises');
const path = require('node:path');
const { validateCurriculum } = require('./curriculum.cjs');
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function mergeRows(local, baseline, bundled, key) {
  const localRows = new Map(local.map(row => [key(row), row]));
  const oldRows = new Map((baseline || []).map(row => [key(row), row]));
  const result = [];
  for (const row of bundled) {
    const id = key(row);
    if (baseline && oldRows.has(id) && !localRows.has(id)) continue;
    const changed = localRows.has(id) && (!oldRows.has(id) || !equal(localRows.get(id), oldRows.get(id)));
    result.push(changed ? localRows.get(id) : row);
    localRows.delete(id);
  }
  for (const [id, row] of localRows) {
    if (!oldRows.has(id) || !equal(row, oldRows.get(id))) result.push(row);
  }
  return result;
}

function mergeCurriculum(local, baseline, bundled) {
  const result = { ...bundled };
  for (const key of Object.keys(local)) {
    if (!['version', 'levels', 'lessons', 'words'].includes(key) && (!baseline || !equal(local[key], baseline[key]))) result[key] = local[key];
  }
  result.levels = mergeRows(local.levels, baseline?.levels, bundled.levels, row => row.id);
  result.lessons = mergeRows(local.lessons, baseline?.lessons, bundled.lessons, row => row.id);
  // Keep the level for any surviving personal lesson from an older curriculum.
  for (const lesson of result.lessons) {
    if (!result.levels.some(level => level.id === lesson.level)) {
      const level = local.levels.find(level => level.id === lesson.level);
      if (level) result.levels.push(level);
    }
  }
  result.words = mergeRows(local.words, baseline?.words, bundled.words, row => row[0] + '\u0000' + row[1]);
  result.version = bundled.version;
  return validateCurriculum(result);
}

async function writeJson(file, data) {
  const temporary = file + '.tmp';
  await fs.writeFile(temporary, JSON.stringify(data, null, 2), 'utf8');
  await fs.rename(temporary, file);
}

async function loadCurriculum(directory, bundled) {
  validateCurriculum(bundled);
  await fs.mkdir(directory, { recursive: true });
  const file = path.join(directory, 'curriculum.json');
  const baselineFile = path.join(directory, 'curriculum-bundled.json');
  let local;
  try { local = validateCurriculum(JSON.parse(await fs.readFile(file, 'utf8'))); }
  catch (error) {
    if (error.code === 'ENOENT') {
      await writeJson(file, bundled); await writeJson(baselineFile, bundled);
      return { curriculum: bundled };
    }
    if (!(error instanceof SyntaxError) && !/课程 JSON 格式不正确/.test(error.message)) throw error;
    return { curriculum: bundled, warning: '本地课程格式有误，暂时使用内置课程。原文件已保留。' };
  }
  let baseline;
  try { baseline = validateCurriculum(JSON.parse(await fs.readFile(baselineFile, 'utf8'))); }
  catch (error) { if (error.code !== 'ENOENT' && !(error instanceof SyntaxError) && !/课程 JSON 格式不正确/.test(error.message)) throw error; }
  if ((local.version || 1) > (bundled.version || 1)) return { curriculum: local };
  if (!baseline && (local.version || 1) === (bundled.version || 1)) {
    await writeJson(baselineFile, bundled);
    return { curriculum: local };
  }
  if (baseline && equal(baseline, bundled)) return { curriculum: local };
  const merged = mergeCurriculum(local, baseline, bundled);
  const backup = path.join(directory, `curriculum-before-update-${Date.now()}.json`);
  await fs.copyFile(file, backup);
  await writeJson(file, merged);
  await writeJson(baselineFile, bundled);
  return { curriculum: merged };
}
module.exports = { loadCurriculum, mergeCurriculum };
