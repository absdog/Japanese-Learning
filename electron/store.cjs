const fs = require('node:fs/promises');
const path = require('node:path');
const themes = require('../src/data/themes.json');
const defaults = () => ({ version: 1, learned: [], saved: [], knownWords: [], answers: {}, level: 'upper', kana: true, theme: 'blue', fontSize: 'small' });
function validateState(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('学习记录格式不正确');
  for (const key of ['learned', 'saved', 'knownWords']) {
    if (!Array.isArray(value[key]) || value[key].length > 10000 || value[key].some(id => typeof id !== 'string' || id.length > 100)) throw new Error('学习记录格式不正确');
  }
  if (!['upper', 'middle', 'lower'].includes(value.level) || typeof value.kana !== 'boolean') throw new Error('学习偏好格式不正确');
  const answers = {};
  if (value.answers && typeof value.answers === 'object') {
    for (const [key, answer] of Object.entries(value.answers)) {
      if (/^[a-z0-9-]{1,100}$/.test(key) && Number.isInteger(answer) && answer >= 0 && answer <= 3) answers[key] = answer;
    }
  }
  const theme = themes.some(theme => theme.id === value.theme) ? value.theme : 'blue';
  return { version: 1, learned: [...new Set(value.learned)], saved: [...new Set(value.saved)], knownWords: [...new Set(value.knownWords)], answers, level: value.level, kana: value.kana, theme, fontSize: ['small', 'medium', 'large'].includes(value.fontSize) ? value.fontSize : 'small' };
}
function createStore(directory) {
  const file = path.join(directory, 'progress.json');
  let queue = Promise.resolve();
  return {
    file,
    async load() {
      try { return { state: validateState(JSON.parse(await fs.readFile(file, 'utf8'))) }; }
      catch (error) {
        if (error.code === 'ENOENT') return { state: defaults() };
        if (error instanceof SyntaxError || /格式不正确/.test(error.message)) {
          const backup = `${file}.corrupt-${Date.now()}.bak`;
          await fs.rename(file, backup);
          return { state: defaults(), warning: '原学习记录损坏，已保留备份并创建新记录。' };
        }
        throw error;
      }
    },
    save(value) {
      const data = JSON.stringify(validateState(value), null, 2);
      const task = queue.catch(() => {}).then(async () => {
        await fs.mkdir(directory, { recursive: true });
        const temp = `${file}.tmp`;
        await fs.writeFile(temp, data, 'utf8');
        await fs.rename(temp, file);
      });
      queue = task;
      return task;
    }
  };
}
module.exports = { createStore, defaults, validateState };
