const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Get language setting from main process
  getLanguage: () => ipcRenderer.invoke('settings:getLanguage'),
  
  // Get app version
  getVersion: () => ipcRenderer.invoke('app:getVersion'),
  
  // Get logo path
  getLogoPath: () => ipcRenderer.invoke('settings:getLogoPath'),
  
  // Notify main process that splash is ready
  splashReady: () => ipcRenderer.invoke('splash:ready'),
  
  // Listen for splash close event
  onClose: (callback) => ipcRenderer.on('splash:close', callback),
  
  // Remove all listeners
  removeAllListeners: (channel) => ipcRenderer.removeAllListeners(channel)
});

// Log splash screen preload
console.log('Splash screen preload script loaded'); 