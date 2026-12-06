const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('colorwave', {
  collect: () => ipcRenderer.invoke('collect'),
  exportJson: (json) => ipcRenderer.invoke('export', json),
  copy: (text) => ipcRenderer.invoke('copy', text)
});
