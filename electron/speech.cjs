const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

function validateText(text) {
  if (typeof text !== 'string' || !text.trim() || text.length > 300 || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text)) throw new Error('朗读文本需要为 1～300 个字符');
  return text.replace(/[\r\n\t]+/g, ' ').trim();
}

function createSpeech(directory, { platform = process.platform, spawnProcess = spawn } = {}) {
  let active = null;
  const cache = new Map();
  let cacheBytes = 0;
  function cancel() { if (active) { active.cancel(); active = null; } }
  return {
    cancel,
    async synthesize(input) {
      const text = validateText(input);
      cancel();
      if (cache.has(text)) {
        const audio = cache.get(text); cache.delete(text); cache.set(text, audio);
        return { audio, cached: true };
      }
      if (!['win32', 'darwin'].includes(platform)) throw new Error('当前平台尚未提供内置语音引擎');
      const executable = path.join(directory, platform === 'darwin' ? 'open_jtalk' : 'KotobaSpeech.exe');
      if (!fs.existsSync(executable) || !fs.existsSync(path.join(directory, 'open_jtalk_dic_utf_8-1.11/sys.dic')) || !fs.existsSync(path.join(directory, 'mei_normal.htsvoice'))) throw new Error('内置语音资源缺失，请重新解压完整的软件文件夹');
      return new Promise((resolve, reject) => {
        const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'kotoba-speech-'));
        const output = path.join(temporaryDirectory, 'speech.wav');
        const cleanup = () => { try { fs.rmSync(temporaryDirectory, { recursive: true, force: true }); } catch {} };
        const args = platform === 'darwin' ? ['-x', path.join(directory, 'open_jtalk_dic_utf_8-1.11'), '-m', path.join(directory, 'mei_normal.htsvoice'), '-r', '0.85', '-ow', output] : [];
        let child;
        try { child = spawnProcess(executable, args, { cwd: directory, env: { ...process.env, KOTOBA_SPEECH_TMP: temporaryDirectory }, windowsHide: true, shell: false, stdio: ['pipe', 'pipe', 'pipe'] }); }
        catch (error) { cleanup(); reject(error); return; }
        const chunks = []; let bytes = 0, settled = false;
        const request = { cancel: () => { finish(new Error('朗读已取消')); child.kill(); } };
        active = request;
        const timer = setTimeout(() => { finish(new Error('语音生成超时，请重试')); child.kill(); }, 20000);
        function finish(error, result) {
          if (settled) return;
          settled = true; clearTimeout(timer);
          if (active === request) active = null;
          if (error) reject(error); else resolve(result);
        }
        child.stdout.on('data', chunk => {
          bytes += chunk.length;
          if (bytes > 16 * 1024 * 1024) { finish(new Error('语音输出超出限制')); child.kill(); }
          else chunks.push(chunk);
        });
        child.stderr.resume();
        child.stdin.on('error', () => {});
        child.on('error', () => { cleanup(); finish(new Error('内置语音引擎启动失败，请检查软件文件是否完整')); });
        child.on('close', code => {
          if (settled) { cleanup(); return; }
          let audio;
          try {
            if (platform === 'darwin' && code === 0) {
              if (fs.statSync(output).size > 16 * 1024 * 1024) throw new Error('语音输出超出限制');
              audio = fs.readFileSync(output);
            } else audio = Buffer.concat(chunks);
          } catch { cleanup(); finish(new Error('未能读取日语语音，请重试')); return; }
          cleanup();
          if (code !== 0 || audio.length <= 44 || audio.toString('ascii', 0, 4) !== 'RIFF' || audio.toString('ascii', 8, 12) !== 'WAVE') return finish(new Error('未能生成日语语音，请重试'));
          while (cache.size && (cache.size >= 20 || cacheBytes + audio.length > 24 * 1024 * 1024)) { const key = cache.keys().next().value; cacheBytes -= cache.get(key).length; cache.delete(key); }
          cache.set(text, audio); cacheBytes += audio.length;
          finish(null, { audio, cached: false });
        });
        child.stdin.end(text + '\n', 'utf8');
      });
    }
  };
}
module.exports = { createSpeech, validateText };
