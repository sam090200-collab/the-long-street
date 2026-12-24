'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('goodnight', { config: () => ipcRenderer.invoke('goodnight:config') });
