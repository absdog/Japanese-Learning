function validateCurriculum(data) {
  const fail = () => { throw new Error('课程 JSON 格式不正确，请参考内置 curriculum.json'); };
  if (!data || !Array.isArray(data.levels) || !Array.isArray(data.lessons) || !Array.isArray(data.words) || !data.lessons.length) fail();
  const ids = new Set();
  const levels = data.levels.map(l => l.id);
  if (!levels.length || new Set(levels).size !== levels.length || levels.some(id => typeof id !== 'string')) fail();
  for (const level of data.levels) if (!['name', 'label', 'subtitle', 'range'].every(k => typeof level[k] === 'string')) fail();
  for (const lesson of data.lessons) {
    if (typeof lesson.id !== 'string' || !/^[a-z0-9-]{1,100}$/.test(lesson.id) || ids.has(lesson.id) || !levels.includes(lesson.level)) fail();
    ids.add(lesson.id);
    if (!['title', 'meaning', 'category', 'form', 'explanation', 'tip'].every(k => typeof lesson[k] === 'string')) fail();
    if (!Array.isArray(lesson.examples) || !lesson.examples.length || lesson.examples.some(e => !Array.isArray(e) || e.length !== 2 || e.some(s => typeof s !== 'string'))) fail();
    const q = lesson.quiz;
    if (q !== undefined && (!q || !['question', 'translation', 'reason'].every(k => typeof q[k] === 'string') || !Array.isArray(q.options) || q.options.length !== 4 || q.options.some(s => typeof s !== 'string') || !Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3)) fail();
  }
  if (levels.some(id => !data.lessons.some(l => l.level === id))) fail();
  if (data.words.some(w => !Array.isArray(w) || w.length !== 4 || w.some(s => typeof s !== 'string'))) fail();
  if (data.chapters !== undefined) {
    if (!Array.isArray(data.chapters)) fail();
    const numbers = new Set();
    for (const c of data.chapters) {
      if (!Number.isInteger(c.number) || c.number < 1 || numbers.has(c.number) || typeof c.title !== 'string' || !Array.isArray(c.grammarIds) || !Array.isArray(c.wordKeys)) fail();
      numbers.add(c.number);
    }
  }
  return data;
}
module.exports = { validateCurriculum };
