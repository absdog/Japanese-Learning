const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'release/Kotoba-Mac-build-kit.zip');
fs.mkdirSync(path.dirname(output), { recursive: true });
const files = [
  'Build-Mac.command', '.github/workflows/build-mac.yml', '.gitignore',
  'package.json', 'package-lock.json', 'vite.config.js', 'index.html', 'README.md',
  'docs/macOS.md', 'electron', 'src', 'scripts', 'tests', 'public',
  'resources/speech/open_jtalk_dic_utf_8-1.11', 'resources/speech/mei_normal.htsvoice',
  'resources/speech/LICENSE', 'resources/speech/LICENSE-mei.txt'
];
for (const file of files) if (!fs.existsSync(path.join(root, file))) throw new Error('Missing: ' + file);
// Use explicit inputs; exclude Windows binaries, dependencies and private user records.
execFileSync('tar', ['-a', '-cf', output, ...files], { cwd: root, stdio: 'inherit' });
const contents = execFileSync('tar', ['-tf', output], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
for (const file of ['Build-Mac.command', 'package-lock.json', 'public/kotoba-icon.png', 'resources/speech/mei_normal.htsvoice']) {
  if (!contents.split(/\r?\n/).includes(file)) throw new Error('Archive missing: ' + file);
}
console.log('Mac source build kit (not an installable app): ' + output);
console.log('Size: ' + (fs.statSync(output).size / 1024 / 1024).toFixed(1) + ' MiB');
