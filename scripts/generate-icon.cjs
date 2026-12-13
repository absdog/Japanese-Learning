// Run with Electron: electron scripts/generate-icon.cjs
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
app.whenReady().then(async () => {
  const root = path.resolve(__dirname, '..');
  const win = new BrowserWindow({ width: 512, height: 512, show: false, frame: false, transparent: true, webPreferences: { offscreen: true } });
  try {
    await win.loadFile(path.join(root, 'public/kotoba-icon.svg'));
    await win.webContents.executeJavaScript('document.fonts.ready');
    const image = await win.webContents.capturePage();
    fs.writeFileSync(path.join(root, 'public/kotoba-icon.png'), image.toPNG());
    const sizes = [16, 24, 32, 48, 64, 128, 256];
    const images = sizes.map(size => image.resize({ width: size, height: size, quality: 'best' }).toPNG());
    const header = Buffer.alloc(6 + sizes.length * 16);
    header.writeUInt16LE(1, 2); header.writeUInt16LE(sizes.length, 4);
    let offset = header.length;
    sizes.forEach((size, i) => {
      const start = 6 + i * 16;
      header[start] = header[start + 1] = size === 256 ? 0 : size;
      header.writeUInt16LE(1, start + 4); header.writeUInt16LE(32, start + 6);
      header.writeUInt32LE(images[i].length, start + 8); header.writeUInt32LE(offset, start + 12);
      offset += images[i].length;
    });
    fs.writeFileSync(path.join(root, 'public/kotoba-icon.ico'), Buffer.concat([header, ...images]));
    console.log('Generated PNG and multi-resolution ICO.');
  } finally { win.destroy(); app.quit(); }
}).catch(error => { console.error(error); app.exit(1); });
