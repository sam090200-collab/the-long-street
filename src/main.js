'use strict';
const path = require('node:path');
const fs = require('node:fs');
const { app, BrowserWindow, ipcMain, session } = require('electron');
const { bindSmartSpectraIpc } = require('@smartspectra/node-sdk/main');

const root = path.join(__dirname, '..');
const simulated = process.argv.includes('--simulate');
// `--replay=night-<time>.log` feeds a saved test log through the app instead of a camera, labelled on screen.
const replayFile = process.argv.find((a) => a.startsWith('--replay='))?.slice(9);
const replay = replayFile && fs.readFileSync(path.resolve(root, replayFile), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
// Off unless asked for: `npm start -- --log` writes the numbers behind each decision to night-<time>.log, here only.
const logFile = process.argv.includes('--log') && path.join(root, `night-${Date.now()}.log`);

function readKey() {
  if (process.env.PRESAGE_API_KEY) return process.env.PRESAGE_API_KEY.trim();
  try { return fs.readFileSync(path.join(root, 'presage-key.txt'), 'utf8').trim(); } catch { return ''; }
}

// Windows pauses video in a covered window, and the camera reading would stop with it.
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');

app.whenReady().then(() => {
  // Camera only, for our own page only. Never the microphone.
  session.defaultSession.setPermissionRequestHandler((wc, permission, callback, details) => {
    const types = details.mediaTypes ?? [];
    callback(permission === 'media' && types.length === 1 && types[0] === 'video' && details.requestingUrl.startsWith('file://'));
  });
  session.defaultSession.registerPreloadScript({ type: 'frame', filePath: path.join(__dirname, 'preload.js') });
  ipcMain.handle('goodnight:config', () => ({ apiKey: simulated || replay ? '' : readKey(), simulated: simulated || !!replay, replay, logging: !!logFile }));
  ipcMain.on('goodnight:log', (_e, line) => { if (logFile) fs.appendFileSync(logFile, `${JSON.stringify(line)}\n`); });

  const win = new BrowserWindow({
    width: 1280, height: 720, fullscreen: process.argv.includes('--fullscreen'), backgroundColor: '#0b1020', autoHideMenuBar: true, title: 'The Long Street',
    webPreferences: { preload: require.resolve('@smartspectra/node-sdk/preload'), contextIsolation: true, sandbox: true, backgroundThrottling: false },
  });
  if (process.argv.includes('--fullscreen')) win.setAlwaysOnTop(true, 'screen-saver'); // for filming: nothing else gets into the picture
  bindSmartSpectraIpc(win);
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.loadFile(path.join(root, 'index.html'));
});
app.on('window-all-closed', () => app.quit());
