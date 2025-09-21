const { autoUpdater } = require('electron-updater');
const { app, BrowserWindow, dialog } = require('electron');
const path = require('path');
const { EventEmitter } = require('events');

class AutoUpdaterService extends EventEmitter {
  constructor() {
    super();
    this.isUpdateAvailable = false;
    this.updateInfo = null;
    this.downloadProgress = 0;
    this.isUpdateDownloaded = false;
    this.isChecking = false;
    this.lastCheckedAt = null;
    
    // Configure auto-updater
    this.configureUpdater();
    this.setupEvents();
  }

  configureUpdater() {
    // Set the GitHub repository info
    // For private repositories, you'll need to set up a GitHub token
    const owner = process.env.GITHUB_OWNER || 'iyadber';
    const repo = process.env.GITHUB_REPO || 'agency-app';
    const token = process.env.GH_TOKEN || null;

    autoUpdater.setFeedURL({
      provider: 'github',
      owner: owner,
      repo: repo,
      private: true, // Set to true for private repositories
      token: token // GitHub token for private repo access
    });

    // Configure updater settings
    autoUpdater.autoDownload = process.env.UPDATE_DOWNLOAD_AUTO === 'true' ? true : false; // Don't auto-download by default
    autoUpdater.autoInstallOnAppQuit = true; // Install update when app quits
    
    // Enable logging (helpful for debugging)
    autoUpdater.logger = console;
    if (autoUpdater.logger.transports && autoUpdater.logger.transports.file) {
      autoUpdater.logger.transports.file.level = 'info';
    }
    
    console.log('Auto-updater configured:', {
      provider: 'github',
      owner: owner,
      repo: repo,
      private: true,
      hasToken: !!token,
      autoDownload: autoUpdater.autoDownload,
      autoInstall: autoUpdater.autoInstallOnAppQuit
    });
  }

  setupEvents() {
    // When checking for updates
    autoUpdater.on('checking-for-update', () => {
      console.log('Checking for update...');
      this.isChecking = true;
      this.emit('checking-for-update');
    });

    // When update is available
    autoUpdater.on('update-available', (info) => {
      console.log('Update available:', info);
      this.isUpdateAvailable = true;
      this.updateInfo = info;
      this.isChecking = false;
      this.lastCheckedAt = new Date();
      this.emit('update-available', info);
    });

    // When no update is available
    autoUpdater.on('update-not-available', (info) => {
      console.log('Update not available:', info);
      this.isUpdateAvailable = false;
      this.updateInfo = null;
      this.isChecking = false;
      this.lastCheckedAt = new Date();
      this.emit('update-not-available', info);
    });

    // Download progress
    autoUpdater.on('download-progress', (progressObj) => {
      this.downloadProgress = progressObj.percent;
      console.log(`Download progress: ${Math.round(progressObj.percent)}%`);
      this.emit('download-progress', progressObj);
    });

    // When update is downloaded
    autoUpdater.on('update-downloaded', (info) => {
      console.log('Update downloaded:', info);
      this.isUpdateDownloaded = true;
      this.downloadProgress = 100;
      this.emit('update-downloaded', info);
    });

    // Error handling
    autoUpdater.on('error', (error) => {
      console.error('Update error:', error);
      this.isChecking = false;
      this.emit('error', error);
    });
  }

  // Check for updates manually
  async checkForUpdates() {
    try {
      if (this.isChecking) {
        return { success: false, error: 'Already checking for updates' };
      }

      console.log('Manually checking for updates...');
      const result = await autoUpdater.checkForUpdates();
      
      return { 
        success: true, 
        message: 'Update check initiated',
        updateInfo: result ? result.updateInfo : null
      };
    } catch (error) {
      console.error('Error checking for updates:', error);
      this.isChecking = false;
      
      // Handle specific error cases with user-friendly messages
      let userFriendlyMessage = 'خطأ في فحص التحديثات';
      if (error.message && error.message.includes('latest.yml')) {
        userFriendlyMessage = 'ملف التحديث غير موجود في الإصدار. يرجى رفع ملف latest.yml إلى الإصدار على GitHub.';
      } else if (error.message && error.message.includes('ENOTFOUND')) {
        userFriendlyMessage = 'لا يمكن الاتصال بخادم التحديثات. تحقق من اتصال الإنترنت.';
      } else if (error.message && (error.message.includes('403') || error.message.includes('401'))) {
        userFriendlyMessage = 'خطأ في الوصول للمستودع. تحقق من رمز GitHub المحفوظ.';
      } else if (error.message && error.message.includes('404')) {
        userFriendlyMessage = 'المستودع أو الإصدار غير موجود. تحقق من إعدادات المستودع.';
      }
      
      return { 
        success: false, 
        error: userFriendlyMessage,
        technicalError: error.message 
      };
    }
  }

  // Download available update
  async downloadUpdate() {
    try {
      if (!this.isUpdateAvailable) {
        return { success: false, error: 'No update available to download' };
      }

      if (this.isUpdateDownloaded) {
        return { success: false, error: 'Update already downloaded' };
      }

      console.log('Starting update download...');
      await autoUpdater.downloadUpdate();
      
      return { 
        success: true, 
        message: 'Update download started' 
      };
    } catch (error) {
      console.error('Error downloading update:', error);
      return { 
        success: false, 
        error: error.message 
      };
    }
  }

  // Install and restart with the update
  async quitAndInstall() {
    try {
      if (!this.isUpdateDownloaded) {
        return { success: false, error: 'No update downloaded to install' };
      }

      console.log('Quitting and installing update...');
      autoUpdater.quitAndInstall();
      
      return { 
        success: true, 
        message: 'Installing update and restarting...' 
      };
    } catch (error) {
      console.error('Error installing update:', error);
      return { 
        success: false, 
        error: error.message 
      };
    }
  }

  // Get current update status
  getStatus() {
    return {
      isUpdateAvailable: this.isUpdateAvailable,
      updateInfo: this.updateInfo,
      downloadProgress: this.downloadProgress,
      isUpdateDownloaded: this.isUpdateDownloaded,
      isChecking: this.isChecking,
      lastCheckedAt: this.lastCheckedAt,
      currentVersion: app.getVersion()
    };
  }

  // Set GitHub token for private repository access
  setGitHubToken(token) {
    if (token) {
      const owner = process.env.GITHUB_OWNER || 'iyadber';
      const repo = process.env.GITHUB_REPO || 'agency-app';
      
      autoUpdater.setFeedURL({
        provider: 'github',
        owner: owner,
        repo: repo,
        private: true,
        token: token
      });
      
      console.log('GitHub token updated for auto-updater:', {
        provider: 'github',
        owner: owner,
        repo: repo,
        private: true,
        hasToken: true
      });
      
      return { success: true, message: 'GitHub token set successfully' };
    }
    return { success: false, error: 'Invalid token' };
  }

  // Set GitHub repository information dynamically
  setRepository(owner, repo) {
    if (owner && repo) {
      const token = this.getCurrentToken() || process.env.GH_TOKEN;
      
      autoUpdater.setFeedURL({
        provider: 'github',
        owner: owner,
        repo: repo,
        private: true,
        token: token
      });
      
      console.log('Repository information updated for auto-updater:', {
        provider: 'github',
        owner: owner,
        repo: repo,
        private: true,
        hasToken: !!token
      });
      
      return { success: true, message: 'Repository information updated successfully' };
    }
    return { success: false, error: 'Invalid repository information' };
  }

  // Get current token (helper method)
  getCurrentToken() {
    // This would typically come from secure storage
    // For now, we'll return null and rely on environment variables
    return null;
  }

  // Show update notification dialog
  async showUpdateDialog() {
    const mainWindow = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
    
    if (!mainWindow) {
      return { success: false, error: 'No window available' };
    }

    const options = {
      type: 'info',
      title: 'Update Available',
      message: `A new version (${this.updateInfo?.version || 'unknown'}) is available!`,
      detail: `Current version: ${app.getVersion()}\nNew version: ${this.updateInfo?.version || 'unknown'}\n\nWould you like to download and install this update?`,
      buttons: ['Download and Install', 'Download Later', 'Skip This Version'],
      defaultId: 0,
      cancelId: 2
    };

    const response = await dialog.showMessageBox(mainWindow, options);
    
    return {
      success: true,
      action: response.response === 0 ? 'install' : response.response === 1 ? 'download' : 'skip'
    };
  }

  // Show update downloaded notification
  async showUpdateDownloadedDialog() {
    const mainWindow = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
    
    if (!mainWindow) {
      return { success: false, error: 'No window available' };
    }

    const options = {
      type: 'info',
      title: 'Update Ready',
      message: 'Update has been downloaded and is ready to install!',
      detail: 'The application will restart to apply the update. Any unsaved work will be lost.',
      buttons: ['Restart Now', 'Restart Later'],
      defaultId: 0,
      cancelId: 1
    };

    const response = await dialog.showMessageBox(mainWindow, options);
    
    return {
      success: true,
      action: response.response === 0 ? 'restart' : 'later'
    };
  }

  // Check for updates automatically (called on app startup)
  autoCheckForUpdates() {
    // Only auto-check in production
    if (app.isPackaged) {
      // Delay the check to ensure app is fully loaded
      setTimeout(() => {
        this.checkForUpdates().catch(console.error);
      }, 10000); // Check after 10 seconds
    }
  }
}

// Create singleton instance
const autoUpdaterService = new AutoUpdaterService();

module.exports = autoUpdaterService;
