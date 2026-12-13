// Build-time only. End users do not need Homebrew or a system Japanese voice.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const run = (file, args) => execFileSync(file, args, { encoding: 'utf8' }).trim();
function prepare() {
  if (process.platform !== 'darwin') throw new Error('请在 Mac 上运行此命令。');
  let prefix;
  try { prefix = run('brew', ['--prefix', 'open-jtalk']); }
  catch { throw new Error('请先安装 Homebrew，并执行 brew install open-jtalk'); }
  const source = path.join(prefix, 'bin/open_jtalk');
  if (!fs.existsSync(source)) throw new Error('未找到 Open JTalk，请运行 brew install open-jtalk');
  const target = path.join(root, 'resources/speech-macos');
  fs.mkdirSync(target, { recursive: true });
  const copied = new Map();
  function bundle(file, name) {
    const resolved = fs.realpathSync(file);
    if (copied.has(resolved)) return copied.get(resolved);
    const destination = path.join(target, name);
    if ([...copied.values()].includes(destination)) throw new Error('语音动态库文件名冲突：' + name);
    fs.copyFileSync(resolved, destination); fs.chmodSync(destination, 0o755);
    copied.set(resolved, destination);
    const identity = name.endsWith('.dylib') ? run('/usr/bin/otool', ['-D', resolved]).split('\n')[1]?.trim() : '';
    const deps = run('/usr/bin/otool', ['-L', resolved]).split('\n').slice(1).map(line => line.trim().split(' (')[0]);
    for (const dep of deps) {
      if (!dep || dep === identity || dep === file || dep === resolved || dep.startsWith('/usr/lib/') || dep.startsWith('/System/Library/')) continue;
      let absolute = dep;
      if (dep.startsWith('@loader_path/')) absolute = path.resolve(path.dirname(resolved), dep.slice(13));
      if (!path.isAbsolute(absolute)) throw new Error('无法自动打包的动态库路径：' + dep);
      const bundled = bundle(absolute, path.basename(absolute));
      run('/usr/bin/install_name_tool', ['-change', dep, '@loader_path/' + path.basename(bundled), destination]);
    }
    if (name.endsWith('.dylib')) run('/usr/bin/install_name_tool', ['-id', '@loader_path/' + name, destination]);
    return destination;
  }
  bundle(source, 'open_jtalk');
  const shared = path.join(root, 'resources/speech');
  for (const name of ['open_jtalk_dic_utf_8-1.11', 'mei_normal.htsvoice', 'LICENSE', 'LICENSE-mei.txt']) {
    fs.cpSync(path.join(shared, name), path.join(target, name), { recursive: true });
  }
  fs.writeFileSync(path.join(target, 'NOTICE.md'), `# Kotoba macOS offline speech

Open JTalk / HTS Engine / MeCab: see LICENSE and open_jtalk_dic_utf_8-1.11/COPYING.
Engine prepared from Homebrew open-jtalk: https://formulae.brew.sh/formula/open-jtalk
Dictionary: https://github.com/r9y9/open_jtalk/releases/tag/v1.11.1
Mei normal voice: Copyright (c) 2009–2013 Nagoya Institute of Technology / MMDAgent Project Team. CC BY 3.0, see LICENSE-mei.txt. https://creativecommons.org/licenses/by/3.0/
The voice is unmodified; no endorsement is implied. Playback speed: 0.85x.
No Windows speech bridge or Microsoft runtime is included in this macOS speech bundle.
`);
  const license = path.join(prefix, 'COPYING');
  if (fs.existsSync(license)) fs.copyFileSync(license, path.join(target, 'LICENSE-open-jtalk.txt'));
  for (const file of [...copied.values()].reverse()) run('/usr/bin/codesign', ['--force', '--sign', '-', file]);
  const description = run('/usr/bin/lipo', ['-archs', path.join(target, 'open_jtalk')]);
  const arch = process.arch === 'arm64' ? 'arm64' : 'x86_64';
  if (!description.split(/\s+/).includes(arch)) throw new Error('Homebrew 语音引擎架构不匹配，请使用与 Node 相同架构的 Homebrew。');
  fs.writeFileSync(path.join(target, 'build.json'), JSON.stringify({ arch: process.arch, engine: 'Open JTalk 1.11', libraries: [...copied.values()].map(file => path.basename(file)) }, null, 2));
  console.log('macOS offline speech ready: ' + process.arch);
}
try { prepare(); } catch (error) { console.error(error.message); process.exitCode = 1; }
