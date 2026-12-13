const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
if (!fs.existsSync(path.resolve(__dirname, '../dist/index.html'))) {
  console.error('请先运行 npm run build，再启动应用。');
  process.exit(1);
}
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
const child = spawn(require('electron'), [path.resolve(__dirname, '..')], { stdio: 'inherit', env });
child.on('exit', code => process.exit(code ?? 0));
child.on('error', error => { console.error(error); process.exit(1); });
