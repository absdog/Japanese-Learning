const { spawn } = require('node:child_process');
const path = require('node:path');
async function main() {
  const vite = await import('vite');
  const server = await vite.createServer();
  await server.listen();
  const env = { ...process.env, KOTOBA_DEV_URL: 'http://127.0.0.1:5173' };
  delete env.ELECTRON_RUN_AS_NODE;
  const child = spawn(require('electron'), [path.resolve(__dirname, '..')], { stdio: 'inherit', env });
  child.on('exit', async (code) => { await server.close(); process.exit(code ?? 0); });
  process.on('SIGINT', () => child.kill());
}
main().catch((error) => { console.error(error); process.exit(1); });
