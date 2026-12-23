const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('k85net', {
  host: (o) => ipcRenderer.invoke('k85:host', o),
  stop: () => ipcRenderer.invoke('k85:stop'),
  discover: (name, ms) => ipcRenderer.invoke('k85:discover', name, ms)
});
