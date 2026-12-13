const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('kotoba', {
  load: () => ipcRenderer.invoke('study:load'),
  save: (state) => ipcRenderer.invoke('study:save', state),
  setCardMode: (enabled) => ipcRenderer.invoke('window:card-mode', enabled),
  setTheme: (id) => ipcRenderer.invoke('window:theme', id),
  synthesize: (text) => ipcRenderer.invoke('speech:synthesize', text),
  cancelSpeech: () => ipcRenderer.invoke('speech:cancel')
});
