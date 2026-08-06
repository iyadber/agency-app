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
    this.bytesPerSecond = 0;
    this.totalBytes = 0;
    this.transferredBytes = 0;
    this.downloadStartedAt = null;
    this.lastProgressAt = null;
    this.stalled = false;
    this._progressWatchTimer = null;
    
    // Configure auto-updater
    this.configureUpdater();
    this.setupEvents();
  }

  configureUpdater() {
    try {
      // Use app-update.yml (and dev-app-update.yml in dev) + GH_TOKEN instead of deprecated setFeedURL
      const owner = 'iyadber';
      const repo = 'agency-app';
      const token = process.env.GH_TOKEN || null;

      // Configure updater settings
      autoUpdater.autoDownload = process.env.UPDATE_DOWNLOAD_AUTO === 'true' ? true : false; // Don't auto-download by default
      autoUpdater.autoInstallOnAppQuit = true; // Install update when app quits
      autoUpdater.disableWebInstaller = true; // Force full installer (avoid web installer) to get progress events
      autoUpdater.disableDifferentialDownload = false; // Enable blockmap differential downloads (download changed parts only)
      
      // Remove invalid artifactName property (not supported by electron-updater at runtime)
      
      // Use dev update config only when not packaged
      autoUpdater.forceDevUpdateConfig = !app.isPackaged;
      
      // Properly configure provider with token to support differential downloads
      // Forcing requestHeaders breaks AWS S3 redirects for range requests
      if (token) {
        autoUpdater.setFeedURL({
          provider: 'github',
          owner: owner,
          repo: repo,
          private: true,
          token: token
        });
      }
      
    // Enable DETAILED logging for development/debugging
    autoUpdater.logger = console;
    autoUpdater.logger.level = 'debug'; // Set to debug level for detailed logs
    if (autoUpdater.logger.transports && autoUpdater.logger.transports.file) {
      autoUpdater.logger.transports.file.level = 'debug';
    }
      
      console.log('Auto-updater configured:', {
        provider: 'github',
        owner: owner,
        repo: repo,
        private: true,
        hasToken: !!token,
        autoDownload: autoUpdater.autoDownload,
        autoInstall: autoUpdater.autoInstallOnAppQuit,
        disableWebInstaller: autoUpdater.disableWebInstaller,
        disableDifferentialDownload: autoUpdater.disableDifferentialDownload,
        requestHeaders: autoUpdater.requestHeaders
      });
    } catch (error) {
      console.error('Error configuring auto-updater:', error);
      // Don't throw - just log the error and continue
    }
  }

  setupEvents() {
    // When checking for updates
    autoUpdater.on('checking-for-update', () => {
      console.log('🔍 AUTO-UPDATER: Checking for update...');
      console.log('🔍 Repository:', { owner: process.env.GITHUB_OWNER || 'iyadber', repo: process.env.GITHUB_REPO || 'agency-app' });
      this.isChecking = true;
      this.emit('checking-for-update');
    });

    // When update is available
    autoUpdater.on('update-available', (info) => {
      console.log('✅ AUTO-UPDATER: Update available!', {
        version: info.version,
        releaseNotes: info.releaseNotes,
        releaseName: info.releaseName,
        releaseDate: info.releaseDate,
        files: info.files?.map(f => ({ name: f.url, size: f.size }))
      });
      this.isUpdateAvailable = true;
      this.updateInfo = info;
      this.isChecking = false;
      this.lastCheckedAt = new Date();
      this.emit('update-available', info);
    });

    // When no update is available
    autoUpdater.on('update-not-available', (info) => {
      console.log('ℹ️ AUTO-UPDATER: No update available');
      console.log('ℹ️ Current version:', process.env.npm_package_version || app.getVersion());
      this.isUpdateAvailable = false;
      this.updateInfo = null;
      this.isChecking = false;
      this.lastCheckedAt = new Date();
      this.emit('update-not-available', info);
    });

    // Download progress
    autoUpdater.on('download-progress', (progressObj) => {
      this.downloadProgress = progressObj.percent;
      this.bytesPerSecond = progressObj.bytesPerSecond || 0;
      this.totalBytes = progressObj.total || 0;
      this.transferredBytes = progressObj.transferred || 0;
      this.lastProgressAt = new Date();
      if (this.stalled) {
        this.stalled = false;
        this.emit('download-resumed');
      }
      console.log(`⬇️ AUTO-UPDATER: Download progress: ${Math.round(progressObj.percent)}%`, {
        percent: Math.round(progressObj.percent),
        bytesPerSecond: progressObj.bytesPerSecond,
        total: progressObj.total,
        transferred: progressObj.transferred
      });
      this.emit('download-progress', progressObj);
    });

    // When update is downloaded
    autoUpdater.on('update-downloaded', (info) => {
      console.log('🎉 AUTO-UPDATER: Update downloaded successfully!', {
        version: info.version,
        files: info.files,
        path: info.path,
        sha512: info.sha512,
        releaseDate: info.releaseDate
      });
      this.isUpdateDownloaded = true;
      this.downloadProgress = 100;
      this._clearProgressWatch();
      this.emit('update-downloaded', info);
    });

    // Error handling with detailed logging
    autoUpdater.on('error', (error) => {
      console.error('❌ AUTO-UPDATER ERROR:', {
        message: error.message,
        stack: error.stack,
        name: error.name,
        code: error.code,
        errno: error.errno,
        syscall: error.syscall,
        path: error.path
      });
      this.isChecking = false;
      this._clearProgressWatch();
      this.emit('error', error);
    });

    // Additional debug events
    autoUpdater.on('before-quit-for-update', () => {
      console.log('🔄 AUTO-UPDATER: About to quit for update installation');
    });

    // Feed URL is provided via app-update.yml; deprecated getFeedURL logging removed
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
      
      // Reset download progress and emit download started event
      this.downloadProgress = 0;
      this.bytesPerSecond = 0;
      this.totalBytes = 0;
      this.transferredBytes = 0;
      this.downloadStartedAt = new Date();
      this.lastProgressAt = null;
      this.stalled = false;
      this.emit('download-started');
      this._startProgressWatch();
      
      let attempts = 0;
      const maxAttempts = 3;
      const isRetryable = (err) => {
        const msg = String(err?.message || '').toUpperCase();
        return (
          msg.includes('ERR_HTTP2_PROTOCOL_ERROR') ||
          msg.includes('ERR_NETWORK_CHANGED') ||
          msg.includes('ERR_CONNECTION_RESET') ||
          msg.includes('ERR_CONNECTION_CLOSED') ||
          msg.includes('ERR_SPDY_PROTOCOL_ERROR') ||
          msg.includes('ETIMEDOUT') ||
          msg.includes('ECONNRESET')
        );
      };
      while (attempts < maxAttempts) {
        try {
          // This is the call that downloads the update
          await autoUpdater.downloadUpdate();
          // If downloadUpdate() completes without error, we break the loop
          break;
        } catch (error) {
          attempts++;
          if (isRetryable(error) && attempts < maxAttempts) {
            const delayMs = Math.min(30000, 5000 * Math.pow(2, attempts - 1));
            console.warn(`[Updater] Download attempt ${attempts} failed (${error.message}). Retrying in ${Math.round(delayMs / 1000)}s...`);
            // Notify the UI that the download has stalled and a retry is pending
            this.emit('download-stalled', {
              reason: 'network-error-retry',
              since: new Date()
            });
            await new Promise(resolve => setTimeout(resolve, delayMs));
          } else {
            // If it's a different error or we're out of retries, rethrow it
            throw error;
          }
        }
      }
      
      return { 
        success: true, 
        message: 'Update download started' 
      };
    } catch (error) {
      console.error('Error downloading update:', error);
      this._clearProgressWatch();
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
      bytesPerSecond: this.bytesPerSecond,
      totalBytes: this.totalBytes,
      transferredBytes: this.transferredBytes,
      stalled: this.stalled,
      downloadStartedAt: this.downloadStartedAt,
      lastProgressAt: this.lastProgressAt,
      isUpdateDownloaded: this.isUpdateDownloaded,
      isChecking: this.isChecking,
      lastCheckedAt: this.lastCheckedAt,
      currentVersion: app.getVersion()
    };
  }

  // Set GitHub token for private repository access
  setGitHubToken(token) {
    if (token) {
      // Use setFeedURL to configure the token properly so electron-updater handles S3 redirects
      autoUpdater.setFeedURL({
        provider: 'github',
        owner: process.env.GITHUB_OWNER || 'iyadber',
        repo: process.env.GITHUB_REPO || 'agency-app',
        private: true,
        token: token
      });
      console.log('GitHub token updated for auto-updater:', {
        provider: 'github',
        owner: process.env.GITHUB_OWNER || 'iyadber',
        repo: process.env.GITHUB_REPO || 'agency-app',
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
      // With app-update.yml, feed URL is not set programmatically. Log for visibility.
      console.log('Repository information updated (for GitHub Releases service). Auto-updater will use app-update.yml.', {
        provider: 'github',
        owner: owner,
        repo: repo,
        private: true,
        hasToken: !!(this.getCurrentToken() || process.env.GH_TOKEN)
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
    // Force auto-check for testing (normally only in production)
    // if (app.isPackaged) {
      // Delay the check to ensure app is fully loaded
      setTimeout(() => {
        this.checkForUpdates().catch(console.error);
      }, 3000); // Check after 3 seconds for faster testing
    // }
  }

  // Internal: start stall watcher
  _startProgressWatch() {
    this._clearProgressWatch();
    this._progressWatchTimer = setInterval(() => {
      try {
        if (this.isUpdateDownloaded || this.downloadProgress >= 100) {
          this._clearProgressWatch();
          return;
        }
        const now = Date.now();
        const started = this.downloadStartedAt ? this.downloadStartedAt.getTime() : 0;
        const last = this.lastProgressAt ? this.lastProgressAt.getTime() : 0;
        // If no progress 15s after start OR >30s since last progress, mark stalled
        if (!this.stalled) {
          if ((!last && started && now - started > 15000) || (last && now - last > 30000)) {
            this.stalled = true;
            this.emit('download-stalled', {
              reason: !last ? 'no-progress-yet' : 'no-progress-recent',
              since: new Date()
            });
          }
        }
      } catch (e) {
        console.warn('Progress watch error:', e.message);
      }
    }, 5000);
  }

  // Internal: clear stall watcher
  _clearProgressWatch() {
    if (this._progressWatchTimer) {
      clearInterval(this._progressWatchTimer);
      this._progressWatchTimer = null;
    }
    this.stalled = false;
  }
}

// Create singleton instance
const autoUpdaterService = new AutoUpdaterService();

module.exports = autoUpdaterService;
