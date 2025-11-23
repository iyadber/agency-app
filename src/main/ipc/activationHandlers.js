const { ipcMain } = require('electron');
const activationManager = require('../activationManager');

ipcMain.handle('activation:activate', async (_, { key, serverUrl }) => {
  return activationManager.activate(key, serverUrl);
});

ipcMain.handle('activation:deactivate', async (_, serverUrl) => {
  return activationManager.deactivate(serverUrl);
});

ipcMain.handle('activation:status', async (_, serverUrl) => {
  return activationManager.checkStatus(serverUrl);
});

ipcMain.handle('activation:loadLocal', async () => {
  return activationManager.loadLicense();
});

ipcMain.handle('activation:isLicenseValid', async () => {
  return activationManager.isLicenseValid();
});
