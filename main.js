const { app, BrowserWindow, Menu, ipcMain } = require('electron');
const path = require('path');
const net = require('./netserver.js');
let srv = null;
function stopSrv() { if (srv) { try { srv.close(); } catch (e) {} srv = null; } }
// LAN rooms: the game window asks the main process to start / find a room
ipcMain.handle('k85:host', async (e, o) => {
  stopSrv();
  srv = await net.startServer({ name: String(o.name || 'Комната'), pass: String(o.pass || ''), max: o.max | 0 });
  return { port: srv.port, ips: srv.ips };
});
ipcMain.handle('k85:stop', () => { stopSrv(); return 1; });
ipcMain.handle('k85:discover', (e, name, ms) => net.discover(String(name || ''), Math.min(6000, ms | 0 || 2000)));
function create() {
  Menu.setApplicationMenu(null);
  const win = new BrowserWindow({
    width: 1280, height: 720, backgroundColor: '#000000', title: 'Хрущёвки-85',
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, autoplayPolicy: 'no-user-gesture-required' }
  });
  win.loadFile(path.join(__dirname, 'index.html'));
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') win.setFullScreen(!win.isFullScreen());
  });
}
app.whenReady().then(create);
app.on('before-quit', stopSrv);
app.on('window-all-closed', () => { stopSrv(); app.quit(); });
