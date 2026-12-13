const { app, BrowserWindow, ipcMain, dialog, Menu } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createStore } = require('./store.cjs');
const { loadCurriculum } = require('./curriculum-store.cjs');
const { createSpeech } = require('./speech.cjs');
const { keepWindowOnScreen } = require('./window-bounds.cjs');
const bundledCurriculum = require('../src/data/curriculum.json');
const themes = require('../src/data/themes.json');
app.setName('Kotoba');
const profileOverride = app.commandLine.getSwitchValue('user-data-dir');
if (!app.isPackaged && profileOverride) app.setPath('userData', path.resolve(profileOverride));
let window;
let store;
let readingWindowBounds;
let readingWindowMaximized = false;
let readingWindowFullScreen = false;
let windowBounds;
const speech = createSpeech(app.isPackaged ? path.join(process.resourcesPath, 'speech') : path.join(__dirname, process.platform === 'darwin' ? '../resources/speech-macos' : '../resources/speech'));
const index = path.join(__dirname, '../dist/index.html');
const devURL = !app.isPackaged && process.env.KOTOBA_DEV_URL === 'http://127.0.0.1:5173' ? process.env.KOTOBA_DEV_URL : null;
function trusted(event) {
  const url = event.senderFrame?.url;
  if (event.sender !== window?.webContents || (devURL ? !url?.startsWith(devURL + '/') : url?.split('#')[0] !== pathToFileURL(index).href)) throw new Error('无效请求');
}
function handle(channel, callback) {
  ipcMain.handle(channel, async (event, ...args) => {
    trusted(event);
    try { return { ok: true, ...await callback(...args) }; }
    catch (error) { console.error(channel, error); return { ok: false, error: error.message }; }
  });
}
async function createWindow() {
  readingWindowBounds = undefined; readingWindowMaximized = false; readingWindowFullScreen = false;
  window = new BrowserWindow({ icon: path.join(__dirname, '../dist/kotoba-icon.png'), width: 1440, height: 1020, minWidth: 900, minHeight: 680, backgroundColor: '#f3f7fd', title: '言葉 Kotoba · 日语学习', autoHideMenuBar: true, webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
  windowBounds = keepWindowOnScreen(window, require('electron').screen);
  window.on('closed', () => { speech.cancel(); window = undefined; });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event) => event.preventDefault());
  if (devURL) await window.loadURL(devURL); else await window.loadFile(index);
}
app.whenReady().then(async () => {
  Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([
    { role: 'appMenu' }, { role: 'editMenu' },
    { label: '窗口', submenu: [{ role: 'minimize' }, { role: 'close' }, { role: 'front' }] }
  ]) : null);
  if (process.platform === 'darwin') app.dock?.setIcon(path.join(__dirname, '../dist/kotoba-icon.png'));
  store = createStore(app.getPath('userData'));
  await fs.mkdir(app.getPath('userData'), { recursive: true });
  handle('study:load', async () => {
    const result = await store.load();
    const course = await loadCurriculum(app.getPath('userData'), bundledCurriculum);
    return { ...result, curriculum: course.curriculum, dataPath: app.getPath('userData'), warning: [result.warning, course.warning].filter(Boolean).join(' ') };
  });
  handle('study:save', async (state) => { await store.save(state); return {}; });
  handle('window:theme', async id => {
    const theme = themes.find(theme => theme.id === id);
    if (!theme) throw new Error('无效的主题');
    require('electron').nativeTheme.themeSource = theme.dark ? 'dark' : 'light';
    window.setBackgroundColor(theme.colors.bg);
    return {};
  });
  handle('window:card-mode', async enabled => {
    if (typeof enabled !== 'boolean') throw new Error('无效的窗口模式');
    if (process.platform === 'darwin' && enabled && window.isFullScreen()) {
      readingWindowFullScreen = true;
      await new Promise((resolve, reject) => {
        const onLeave = () => { clearTimeout(timer); resolve(); };
        const timer = setTimeout(() => { window?.removeListener('leave-full-screen', onLeave); reject(new Error('请退出全屏后再进入随机模式')); }, 5000);
        window.once('leave-full-screen', onLeave); window.setFullScreen(false);
      });
    }
    windowBounds.update(() => {
    window.setAlwaysOnTop(enabled);
    if (process.platform === 'darwin') {
      window.setVisibleOnAllWorkspaces(enabled, { visibleOnFullScreen: enabled });
      window.setFullScreenable(!enabled);
    }
    if (enabled && !readingWindowBounds) {
      readingWindowMaximized = window.isMaximized();
      readingWindowBounds = window.getNormalBounds();
      if (readingWindowMaximized) window.unmaximize();
      window.setMinimumSize(1, 1);
      const { screen } = require('electron');
      const area = screen.getDisplayMatching(readingWindowBounds).workArea;
      const width = Math.min(480, area.width), height = Math.min(480, area.height);
      window.setMinimumSize(width, height);
      window.setMaximumSize(width, height);
      window.setResizable(false);
      window.setMaximizable(false);
      window.setBounds({ x: area.x + Math.round((area.width - width) / 2), y: area.y + Math.round((area.height - height) / 2), width, height });
    } else if (!enabled && readingWindowBounds) {
      window.setResizable(true);
      window.setMaximizable(true);
      window.setMinimumSize(1, 1);
      window.setMaximumSize(0, 0);
      window.setMinimumSize(900, 680);
      window.setBounds(readingWindowBounds); readingWindowBounds = undefined;
      if (readingWindowMaximized) window.maximize();
      if (readingWindowFullScreen) { readingWindowFullScreen = false; window.setFullScreen(true); }
    }
    });
    return {};
  });
  handle('speech:synthesize', async text => speech.synthesize(text));
  handle('speech:cancel', async () => { speech.cancel(); return {}; });
  await createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
}).catch(error => { dialog.showErrorBox('Kotoba 启动失败', error.message); app.quit(); });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('before-quit', () => speech.cancel());
