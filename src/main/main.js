const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('node:path');
const fs = require('fs');
const fsPromises = fs.promises;
// Correctly import electron-store
const ElectronStore = require('electron-store');
const bcrypt = require('bcryptjs');

// Disable HTTP/2 to mitigate net::ERR_HTTP2_PROTOCOL_ERROR during large updater downloads
app.commandLine.appendSwitch('disable-http2');
// Also disable QUIC to keep transport strictly HTTP/1.1
app.commandLine.appendSwitch('disable-quic');

// Initialize the settings store
const store = new ElectronStore();

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (require('electron-squirrel-startup')) {
  app.quit();
}

// Keep a global reference of the window objects to avoid garbage collection
let mainWindow = null;
let splashWindow = null;
let receiptWindow = null;

// Get the path to the app data directory
const getAppDataPath = () => {
  const userDataPath = app.getPath('userData');
  const backupsDirPath = path.join(userDataPath, 'backups');

  // Create backups directory if it doesn't exist
  if (!fs.existsSync(backupsDirPath)) {
    fs.mkdirSync(backupsDirPath, { recursive: true });
  }

  return {
    userDataPath,
    backupsDirPath
  };
};

// Get the path to the SQLite database
const getDatabasePath = () => {
  // IMPORTANT: This must match the path used in databaseManager.js
  // The actual database is in the user data directory, NOT in the source directory
  const userDataPath = app.getPath('userData');
  const dbDirectory = path.join(userDataPath, 'database');
  return path.join(dbDirectory, 'agency.db');
};

const createSplashWindow = () => {
  // Create the splash screen window
  splashWindow = new BrowserWindow({
    width: 500,
    height: 400,
    frame: false,
    alwaysOnTop: true,
    transparent: true,
    center: true,
    resizable: false,
    icon: path.join(__dirname, '../assets/logo.png'), // Use custom app icon
    webPreferences: {
      preload: path.join(__dirname, '../splash-preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
    show: false, // Don't show until ready
  });

  // Load the splash screen
  const splashPath = path.join(__dirname, '../splash.html');
  splashWindow.loadFile(splashPath);

  // Show splash window when ready
  splashWindow.once('ready-to-show', () => {
    splashWindow.show();

    // Start creating the main window after splash is shown
    setTimeout(() => {
      createMainWindow();
    }, 500);
  });

  // Handle splash window closed
  splashWindow.on('closed', () => {
    splashWindow = null;
  });
};

const createMainWindow = () => {
  // Create the main browser window.
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    icon: path.join(__dirname, '../assets/logo.png'), // Use custom app icon
    webPreferences: {
      preload: path.join(__dirname, '../preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
    // Remove default window frame
    frame: false,
    show: false, // Don't show until ready
  });

  // Load the HTML file - either from dist (webpack) or from src
  const distIndexPath = path.join(__dirname, '../../dist/index.html');
  const srcIndexPath = path.join(__dirname, '../index.html');

  try {
    // Try to load the webpack-built version first
    const fs = require('fs');
    if (fs.existsSync(distIndexPath)) {
      console.log('Loading webpack-built version from:', distIndexPath);
      mainWindow.loadFile(distIndexPath);
    } else {
      console.log('Falling back to source version from:', srcIndexPath);
      mainWindow.loadFile(srcIndexPath);
    }
  } catch (error) {
    console.error('Error loading index.html:', error);
    mainWindow.loadFile(srcIndexPath);
  }

  // When main window is ready, hide splash and show main
  mainWindow.once('ready-to-show', () => {
    // Give a little time for the content to be fully loaded
    setTimeout(() => {
      // Hide splash window with fade effect
      if (splashWindow && !splashWindow.isDestroyed()) {
        splashWindow.webContents.send('splash:close');

        // Close splash after a short delay for smooth transition
        setTimeout(() => {
          if (splashWindow && !splashWindow.isDestroyed()) {
            splashWindow.close();
          }
        }, 300);
      }

      // Show main window
      mainWindow.show();

      // Open DevTools in development mode
      if (process.env.NODE_ENV === 'development') {
        mainWindow.webContents.openDevTools();
      }
    }, 1000); // Give splash screen time to complete its loading animation
  });

  // Handle main window closed
  mainWindow.on('closed', () => {
    mainWindow = null;
    // Also close splash if it's still open
    if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.close();
    }
  });
};

const createReceiptWindow = (data) => {
  // If window already exists, focus it and update data
  if (receiptWindow) {
    if (receiptWindow.isMinimized()) receiptWindow.restore();
    receiptWindow.focus();
    receiptWindow.webContents.send('receipt:data', data);
    return;
  }

  // Create the receipt editor window
  receiptWindow = new BrowserWindow({
    width: 1200,
    height: 900,
    minWidth: 800,
    minHeight: 600,
    title: 'Receipt Editor - Advanced Mode',
    icon: path.join(__dirname, '../assets/logo.png'),
    webPreferences: {
      preload: path.join(__dirname, '../preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
    autoHideMenuBar: true,
    show: false,
  });

  // Determine the path to load
  const distIndexPath = path.join(__dirname, '../../dist/index.html');
  const srcIndexPath = path.join(__dirname, '../index.html');
  const indexPath = fs.existsSync(distIndexPath) ? distIndexPath : srcIndexPath;

  // Load the app with receipt-editor mode
  // We use loadURL with query parameters to signal the renderer to show the editor
  receiptWindow.loadURL(`file://${indexPath}?mode=receipt-editor`);

  // Show window when ready and send initial data
  receiptWindow.once('ready-to-show', () => {
    receiptWindow.show();
    // Small delay to ensure React has mounted and set up listeners
    setTimeout(() => {
      receiptWindow.webContents.send('receipt:data', data);
    }, 500);
  });

  // Open DevTools in development mode
  if (process.env.NODE_ENV === 'development') {
    receiptWindow.webContents.openDevTools();
  }

  receiptWindow.on('closed', () => {
    receiptWindow = null;
  });
};

const createWindow = () => {
  // Start with splash screen
  createSplashWindow();
};

// Initialize IPC Handlers
const initializeIPCHandlers = async () => {
  try {
    // Window control handlers
    ipcMain.handle('window:minimize', () => {
      if (mainWindow) mainWindow.minimize();
      return true;
    });

    ipcMain.handle('window:toggleMaximize', () => {
      if (mainWindow) {
        if (mainWindow.isMaximized()) {
          mainWindow.unmaximize();
          return false;
        } else {
          mainWindow.maximize();
          return true;
        }
      }
      return false;
    });

    ipcMain.handle('window:close', () => {
      if (mainWindow) mainWindow.close();
      return true;
    });

    ipcMain.handle('window:isMaximized', () => {
      if (mainWindow) return mainWindow.isMaximized();
      return false;
    });

    // Receipt Window handlers
    ipcMain.handle('receipt:open', (_, data) => {
      createReceiptWindow(data);
      return true;
    });

    // App control handlers
    ipcMain.handle('app:restart', () => {
      app.relaunch();
      app.exit();
    });

    ipcMain.handle('app:quit', () => {
      app.quit();
    });

    // Password authentication handlers
    ipcMain.handle('auth:hasPassword', () => {
      return store.has('appPassword');
    });

    ipcMain.handle('auth:setPassword', async (_, password) => {
      try {
        const saltRounds = 12;
        const hashedPassword = await bcrypt.hash(password, saltRounds);
        store.set('appPassword', hashedPassword);
        return { success: true };
      } catch (error) {
        console.error('Error setting password:', error);
        return { success: false, error: error.message };
      }
    });

    ipcMain.handle('auth:verifyPassword', async (_, password) => {
      try {
        const hashedPassword = store.get('appPassword');
        if (!hashedPassword) {
          return { success: false, error: 'No password set' };
        }
        const isValid = await bcrypt.compare(password, hashedPassword);
        return { success: isValid };
      } catch (error) {
        console.error('Error verifying password:', error);
        return { success: false, error: error.message };
      }
    });

    ipcMain.handle('auth:changePassword', async (_, { currentPassword, newPassword }) => {
      try {
        const hashedPassword = store.get('appPassword');
        if (!hashedPassword) {
          return { success: false, error: 'No password set' };
        }

        const isCurrentValid = await bcrypt.compare(currentPassword, hashedPassword);
        if (!isCurrentValid) {
          return { success: false, error: 'Current password is incorrect' };
        }

        const saltRounds = 12;
        const newHashedPassword = await bcrypt.hash(newPassword, saltRounds);
        store.set('appPassword', newHashedPassword);
        return { success: true };
      } catch (error) {
        console.error('Error changing password:', error);
        return { success: false, error: error.message };
      }
    });

    ipcMain.handle('auth:lock', () => {
      // Send a lock event to the renderer process
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('app:lock');
      }
      return true;
    });

    // Settings handlers
    ipcMain.handle('settings:getLanguage', () => {
      return store.get('language', 'en');
    });

    ipcMain.handle('settings:setLanguage', (_, language) => {
      store.set('language', language);
      return true;
    });

    ipcMain.handle('settings:getTheme', () => {
      return store.get('theme', 'light');
    });

    ipcMain.handle('settings:setTheme', (_, theme) => {
      store.set('theme', theme);
      return true;
    });

    ipcMain.handle('settings:getPrimaryColor', () => {
      return store.get('primaryColor', 'blue');
    });

    ipcMain.handle('settings:setPrimaryColor', (_, color) => {
      store.set('primaryColor', color);
      return true;
    });

    // User preferences handlers
    ipcMain.handle('settings:getCurrencyFormat', () => {
      return store.get('currencyFormat', 'DZD');
    });

    ipcMain.handle('settings:setCurrencyFormat', (_, format) => {
      store.set('currencyFormat', format);
      return true;
    });

    ipcMain.handle('settings:getDateFormat', () => {
      return store.get('dateFormat', 'DD/MM/YYYY');
    });

    ipcMain.handle('settings:setDateFormat', (_, format) => {
      store.set('dateFormat', format);
      return true;
    });

    ipcMain.handle('settings:getStartupPage', () => {
      return store.get('startupPage', 'home');
    });

    ipcMain.handle('settings:setStartupPage', (_, page) => {
      store.set('startupPage', page);
      return true;
    });

    // Font settings handlers
    ipcMain.handle('settings:getFontFamily', () => {
      return store.get('fontFamily', 'Inter');
    });

    ipcMain.handle('settings:setFontFamily', (_, fontFamily) => {
      store.set('fontFamily', fontFamily);
      return true;
    });

    ipcMain.handle('settings:getFontSize', () => {
      return store.get('fontSize', 'medium');
    });

    ipcMain.handle('settings:setFontSize', (_, fontSize) => {
      store.set('fontSize', fontSize);
      return true;
    });

    ipcMain.handle('settings:get', (_, key) => {
      return store.get(key);
    });

    ipcMain.handle('settings:set', (_, { key, value }) => {
      store.set(key, value);
      return true;
    });

    // Logo settings handlers
    ipcMain.handle('settings:getLogoPath', () => {
      return store.get('logoPath', null);
    });

    ipcMain.handle('settings:setLogoPath', (_, logoPath) => {
      store.set('logoPath', logoPath);
      return true;
    });

    ipcMain.handle('settings:uploadLogo', async () => {
      try {
        const { dialog } = require('electron');
        const result = await dialog.showOpenDialog(null, {
          title: 'Select Logo Image',
          filters: [
            { name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'svg', 'ico'] },
            { name: 'All Files', extensions: ['*'] }
          ],
          properties: ['openFile']
        });

        if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
          return { success: false, message: 'No file selected' };
        }

        const selectedPath = result.filePaths[0];

        // Validate file exists
        if (!fs.existsSync(selectedPath)) {
          return { success: false, error: 'Selected file does not exist' };
        }

        // Get file stats
        const stats = await fsPromises.stat(selectedPath);
        if (stats.size > 5 * 1024 * 1024) { // 5MB limit
          return { success: false, error: 'File size too large (max 5MB)' };
        }

        // Copy file to user data directory
        const userDataPath = app.getPath('userData');
        const logosDir = path.join(userDataPath, 'logos');

        // Create logos directory if it doesn't exist
        if (!fs.existsSync(logosDir)) {
          fs.mkdirSync(logosDir, { recursive: true });
        }

        // Generate unique filename
        const ext = path.extname(selectedPath);
        const filename = `logo_${Date.now()}${ext}`;
        const logoPath = path.join(logosDir, filename);

        // Copy the file
        await fsPromises.copyFile(selectedPath, logoPath);

        // Store the path in settings
        store.set('logoPath', logoPath);

        return {
          success: true,
          message: 'Logo uploaded successfully',
          logoPath: logoPath
        };
      } catch (error) {
        console.error('Error uploading logo:', error);
        return { success: false, error: error.message };
      }
    });

    ipcMain.handle('settings:resetLogo', async () => {
      try {
        const currentLogoPath = store.get('logoPath');
        if (currentLogoPath && fs.existsSync(currentLogoPath)) {
          // Delete the current logo file
          await fsPromises.unlink(currentLogoPath);
        }

        // Reset to default
        store.delete('logoPath');

        return { success: true, message: 'Logo reset to default' };
      } catch (error) {
        console.error('Error resetting logo:', error);
        return { success: false, error: error.message };
      }
    });

    // Splash screen handlers
    ipcMain.handle('app:getVersion', () => {
      return app.getVersion();
    });

    ipcMain.handle('splash:ready', () => {
      console.log('Splash screen ready');
      return true;
    });

    // Database backup and restore handlers
    ipcMain.handle('database:backup', async () => {
      try {
        const { backupsDirPath } = getAppDataPath();
        const dbPath = getDatabasePath();

        console.log(`Backup: Using database path: ${dbPath}`);
        console.log(`Backup: Database exists: ${fs.existsSync(dbPath)}`);
        if (fs.existsSync(dbPath)) {
          console.log(`Backup: Database size: ${fs.statSync(dbPath).size} bytes`);
        }

        // Create a backup with timestamp
        const now = new Date();
        const timestamp = now.toISOString().replace(/:/g, '-').replace(/\..+/, '');
        const backupFileName = `backup-${timestamp}.db`;
        const backupPath = path.join(backupsDirPath, backupFileName);

        console.log(`Backup: Creating backup at: ${backupPath}`);

        // Copy the database file to the backups directory
        await fsPromises.copyFile(dbPath, backupPath);

        console.log(`Backup: Backup created successfully, size: ${fs.statSync(backupPath).size} bytes`);

        return { success: true, message: 'Database backed up successfully', path: backupPath };
      } catch (error) {
        console.error('Error backing up database:', error);
        return { success: false, error: error.message };
      }
    });

    ipcMain.handle('database:getBackupsList', async () => {
      try {
        const { backupsDirPath } = getAppDataPath();

        // Read the backups directory
        const files = await fsPromises.readdir(backupsDirPath);

        // Get file stats for each backup
        const backups = await Promise.all(
          files
            .filter(file => file.startsWith('backup-') && file.endsWith('.db'))
            .map(async (file, index) => {
              const filePath = path.join(backupsDirPath, file);
              const stats = await fsPromises.stat(filePath);

              // Extract date from filename (backup-YYYY-MM-DDTHH-MM-SS.db)
              const dateMatch = file.match(/backup-(.+)\.db/);
              const dateStr = dateMatch ? dateMatch[1].replace(/-/g, ':') : '';
              const date = dateStr ? new Date(dateStr).toLocaleString() : stats.mtime.toLocaleString();

              return {
                id: index + 1,
                name: file,
                path: filePath,
                date: date,
                size: stats.size,
              };
            })
        );

        // Sort backups by date (newest first)
        backups.sort((a, b) => new Date(b.date) - new Date(a.date));

        return { success: true, data: backups };
      } catch (error) {
        console.error('Error getting backups list:', error);
        return { success: false, error: error.message, data: [] };
      }
    });

    ipcMain.handle('database:restore', async (_, backupFileName) => {
      try {
        const { backupsDirPath } = getAppDataPath();
        const dbPath = getDatabasePath();

        console.log(`Restore: Target database path: ${dbPath}`);
        console.log(`Restore: Current database exists: ${fs.existsSync(dbPath)}`);
        if (fs.existsSync(dbPath)) {
          console.log(`Restore: Current database size: ${fs.statSync(dbPath).size} bytes`);
        }

        // Get the full path of the backup file
        const backupPath = path.join(backupsDirPath, backupFileName);

        console.log(`Restore: Backup file path: ${backupPath}`);

        // Check if backup file exists
        if (!fs.existsSync(backupPath)) {
          console.error(`Restore: Backup file not found: ${backupPath}`);
          throw new Error(`Backup file not found: ${backupFileName}`);
        }

        console.log(`Restore: Backup file size: ${fs.statSync(backupPath).size} bytes`);

        // Create a backup of the current database before restoring
        const now = new Date();
        const timestamp = now.toISOString().replace(/:/g, '-').replace(/\..+/, '');
        const currentBackupFileName = `pre-restore-${timestamp}.db`;
        const currentBackupPath = path.join(backupsDirPath, currentBackupFileName);

        // Copy the current database to a pre-restore backup
        console.log(`Restore: Creating pre-restore backup at: ${currentBackupPath}`);
        await fsPromises.copyFile(dbPath, currentBackupPath);

        // Restore the database from the backup
        console.log(`Restore: Copying backup to database location`);
        await fsPromises.copyFile(backupPath, dbPath);

        console.log(`Restore: Restore completed, new database size: ${fs.statSync(dbPath).size} bytes`);

        return { success: true, message: 'Database restored successfully' };
      } catch (error) {
        console.error('Error restoring database:', error);
        return { success: false, error: error.message };
      }
    });

    // Clear database handler
    ipcMain.handle('database:clear', async () => {
      try {
        // Create a backup before clearing (for safety)
        const { backupsDirPath } = getAppDataPath();
        const dbPath = getDatabasePath();

        console.log(`Clear: Using database path: ${dbPath}`);
        console.log(`Clear: Database exists: ${fs.existsSync(dbPath)}`);
        if (fs.existsSync(dbPath)) {
          console.log(`Clear: Database size before clear: ${fs.statSync(dbPath).size} bytes`);
        }

        const now = new Date();
        const timestamp = now.toISOString().replace(/:/g, '-').replace(/\..+/, '');
        const preDeleteBackupFileName = `pre-clear-${timestamp}.db`;
        const preDeleteBackupPath = path.join(backupsDirPath, preDeleteBackupFileName);

        console.log(`Clear: Creating pre-clear backup at: ${preDeleteBackupPath}`);

        // Ensure backups directory exists
        if (!fs.existsSync(backupsDirPath)) {
          fs.mkdirSync(backupsDirPath, { recursive: true });
        }

        // Create backup before clearing
        await fsPromises.copyFile(dbPath, preDeleteBackupPath);

        // Get the Prisma client from the database manager
        const { prisma } = require('./database/databaseManager');

        // Ensure Prisma client is connected
        await prisma.$connect();

        // Disable foreign key constraints temporarily for SQLite
        await prisma.$executeRaw`PRAGMA foreign_keys = OFF;`;

        // First, check what tables exist in the database
        try {
          const tables = await prisma.$queryRaw`
            SELECT name FROM sqlite_master 
            WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name != '_prisma_migrations';
          `;
          console.log('Existing tables:', tables);

          if (tables.length === 0) {
            console.log('No tables found in database. Database is already empty or needs migration.');
            return { success: true, message: 'Database was already empty. A backup was created for safety.' };
          }

          // Clear existing tables
          for (const table of tables) {
            try {
              const query = `DELETE FROM "${table.name}";`;
              await prisma.$executeRawUnsafe(query);
              console.log(`Cleared table: ${table.name}`);
            } catch (error) {
              console.log(`Error clearing table ${table.name}:`, error.message);
            }
          }
        } catch (error) {
          console.log('Error querying database tables:', error.message);
          return { success: false, error: 'Failed to query database structure: ' + error.message };
        }

        // Re-enable foreign key constraints
        await prisma.$executeRaw`PRAGMA foreign_keys = ON;`;

        console.log('Database cleared successfully');
        return { success: true, message: 'Database cleared successfully. A backup was created before clearing.' };
      } catch (error) {
        console.error('Error clearing database:', error);
        // Re-enable foreign key constraints in case of error
        try {
          const { prisma } = require('./database/databaseManager');
          await prisma.$executeRaw`PRAGMA foreign_keys = ON;`;
        } catch (pragmaError) {
          console.error('Error re-enabling foreign keys:', pragmaError);
        }
        return { success: false, error: error.message };
      }
    });

    // Database export handler - Allow user to export database to chosen location
    ipcMain.handle('database:export', async () => {
      try {
        const { dialog } = require('electron');
        const dbPath = getDatabasePath();

        console.log(`Export: Using database path: ${dbPath}`);

        // Check if database exists
        if (!fs.existsSync(dbPath)) {
          console.error(`Export: Database file not found at: ${dbPath}`);
          throw new Error('Database file not found');
        }

        console.log(`Export: Database file exists, size: ${fs.statSync(dbPath).size} bytes`);

        // Show save dialog to let user choose export location
        const result = await dialog.showSaveDialog(null, {
          title: 'Export Database',
          defaultPath: `agency-database-${new Date().toISOString().split('T')[0]}.db`,
          filters: [
            { name: 'Database Files', extensions: ['db'] },
            { name: 'All Files', extensions: ['*'] }
          ],
          properties: ['createDirectory']
        });

        if (result.canceled) {
          return { success: false, message: 'Export canceled by user' };
        }

        const exportPath = result.filePath;

        // Create a backup before export (for safety)
        const { backupsDirPath } = getAppDataPath();
        const now = new Date();
        const timestamp = now.toISOString().replace(/:/g, '-').replace(/\..+/, '');
        const exportBackupFileName = `pre-export-${timestamp}.db`;
        const exportBackupPath = path.join(backupsDirPath, exportBackupFileName);

        // Ensure backups directory exists
        if (!fs.existsSync(backupsDirPath)) {
          fs.mkdirSync(backupsDirPath, { recursive: true });
        }

        // Create backup
        await fsPromises.copyFile(dbPath, exportBackupPath);

        // Export database to chosen location
        await fsPromises.copyFile(dbPath, exportPath);

        // Get file size for confirmation
        const stats = await fsPromises.stat(exportPath);
        const fileSizeKB = Math.round(stats.size / 1024);

        return {
          success: true,
          message: `Database exported successfully to ${exportPath}`,
          path: exportPath,
          size: fileSizeKB
        };
      } catch (error) {
        console.error('Error exporting database:', error);
        return { success: false, error: error.message };
      }
    });

    // Database import handler - Allow user to import database from chosen location
    ipcMain.handle('database:import', async () => {
      try {
        const { dialog } = require('electron');
        const dbPath = getDatabasePath();

        console.log(`Import: Target database path: ${dbPath}`);
        console.log(`Import: Current database exists: ${fs.existsSync(dbPath)}`);
        if (fs.existsSync(dbPath)) {
          console.log(`Import: Current database size: ${fs.statSync(dbPath).size} bytes`);
        }

        // Show open dialog to let user choose import file
        const result = await dialog.showOpenDialog(null, {
          title: 'Import Database',
          filters: [
            { name: 'Database Files', extensions: ['db'] },
            { name: 'All Files', extensions: ['*'] }
          ],
          properties: ['openFile']
        });

        if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
          return { success: false, message: 'Import canceled by user' };
        }

        const importPath = result.filePaths[0];

        // Validate the import file exists and is readable
        if (!fs.existsSync(importPath)) {
          throw new Error('Selected import file does not exist');
        }

        // Check if import file is a valid database file (basic check)
        const importStats = await fsPromises.stat(importPath);
        if (importStats.size === 0) {
          throw new Error('Selected file is empty');
        }

        // Read first few bytes to check if it's a SQLite database
        const fileBuffer = await fsPromises.readFile(importPath, { encoding: null, flag: 'r' });
        const sqliteSignature = 'SQLite format 3';
        const fileHeader = fileBuffer.toString('ascii', 0, sqliteSignature.length);

        console.log(`File header: "${fileHeader}"`);
        console.log(`Expected: "${sqliteSignature}"`);

        if (fileHeader !== sqliteSignature) {
          throw new Error('Selected file is not a valid SQLite database');
        }

        console.log('File validation passed - this is a valid SQLite database');

        // Create multiple backups before import (this is critical)
        const { backupsDirPath } = getAppDataPath();
        const now = new Date();
        const timestamp = now.toISOString().replace(/:/g, '-').replace(/\..+/, '');

        // Ensure backups directory exists
        if (!fs.existsSync(backupsDirPath)) {
          fs.mkdirSync(backupsDirPath, { recursive: true });
        }

        // Create backup of current database
        const preImportBackupFileName = `pre-import-${timestamp}.db`;
        const preImportBackupPath = path.join(backupsDirPath, preImportBackupFileName);

        if (fs.existsSync(dbPath)) {
          await fsPromises.copyFile(dbPath, preImportBackupPath);
        }

        // Disconnect Prisma before database operations
        try {
          const { prisma } = require('./database/databaseManager');
          console.log('Disconnecting from current database...');
          await prisma.$disconnect();
          console.log('Successfully disconnected from database');
        } catch (disconnectError) {
          console.warn('Error disconnecting Prisma (continuing with import):', disconnectError.message);
        }

        // Clear all database-related modules from cache
        const databaseManagerPath = require.resolve('./database/databaseManager');
        const ipcHandlersPath = require.resolve('./ipc/ipcHandlers');

        delete require.cache[databaseManagerPath];
        delete require.cache[ipcHandlersPath];

        Object.keys(require.cache).forEach(key => {
          if (key.includes('prisma') || key.includes('database')) {
            delete require.cache[key];
          }
        });

        console.log('Cleared all database-related module caches');

        // Initialize new database manager and Prisma client
        const { connectDatabase } = require('./database/databaseManager');
        const { prisma: newPrisma } = require('./database/databaseManager');

        // Ensure current database has proper schema
        await connectDatabase();

        // Clear current database content
        console.log('Clearing current database content...');
        await newPrisma.$transaction(async (tx) => {
          // Delete in order to respect foreign key constraints
          await tx.$executeRaw`DELETE FROM CostPayment`;
          await tx.$executeRaw`DELETE FROM Cost`;
          await tx.$executeRaw`DELETE FROM Payment`;
          await tx.$executeRaw`DELETE FROM ScheduledPayment`;
          await tx.$executeRaw`DELETE FROM ReservationCustomer`;
          await tx.$executeRaw`DELETE FROM Reservation`;
          await tx.$executeRaw`DELETE FROM Trip`;
          await tx.$executeRaw`DELETE FROM Customer`;
          await tx.$executeRaw`DELETE FROM Notification`;
        });
        console.log('Current database cleared');

        // Create a temporary connection to the import database
        // Use userData directory for temp files (writable in packaged apps)
        const tempDbPath = path.join(app.getPath('userData'), 'temp_import.db');
        await fsPromises.copyFile(importPath, tempDbPath);

        const sqlite3 = require('sqlite3').verbose();
        const importDb = new sqlite3.Database(tempDbPath);

        // Helper function to query import database
        const queryImportDb = (sql, params = []) => {
          return new Promise((resolve, reject) => {
            importDb.all(sql, params, (err, rows) => {
              if (err) reject(err);
              else resolve(rows);
            });
          });
        };

        // Check what tables exist in import database
        const importTables = await queryImportDb(`
          SELECT name FROM sqlite_master 
          WHERE type='table' AND name NOT LIKE 'sqlite_%'
          ORDER BY name
        `);

        console.log('Tables in import database:', importTables.map(t => t.name));

        let customerCount = 0, tripCount = 0, reservationCount = 0, paymentCount = 0;
        let costCount = 0, costPaymentCount = 0, notificationCount = 0;

        // ID mapping to handle foreign key relationships
        const idMappings = {
          customers: new Map(),
          trips: new Map(),
          reservations: new Map(),
          costs: new Map()
        };

        // Import data table by table
        try {
          // Import Customers
          if (importTables.some(t => t.name === 'Customer')) {
            const customers = await queryImportDb('SELECT * FROM Customer');
            for (const customer of customers) {
              try {
                const newCustomer = await newPrisma.customer.create({
                  data: {
                    name: customer.name,
                    surname: customer.surname,
                    passport_number: customer.passport_number,
                    phone_number: customer.phone_number,
                    email: customer.email,
                    image_path: customer.image_path,
                    creation_date: customer.creation_date ? new Date(customer.creation_date) : new Date(),
                    updated_at: customer.last_update ? new Date(customer.last_update) : customer.updated_at ? new Date(customer.updated_at) : null
                  }
                });
                idMappings.customers.set(customer.id, newCustomer.id);
                customerCount++;
              } catch (customerError) {
                // Handle constraint violations (e.g., duplicate passport numbers)
                if (customerError.code === 'P2002') {
                  console.warn(`Skipping duplicate customer with passport: ${customer.passport_number}`);
                } else {
                  console.error(`Error creating customer ${customer.name} ${customer.surname}:`, customerError.message);
                  throw customerError; // Re-throw other errors as they might be critical
                }
              }
            }
            console.log(`Imported ${customerCount} customers`);
          }

          // Import Trips
          if (importTables.some(t => t.name === 'Trip')) {
            const trips = await queryImportDb('SELECT * FROM Trip');
            for (const trip of trips) {
              const newTrip = await newPrisma.trip.create({
                data: {
                  location: trip.location,
                  departure_date: new Date(trip.departure_date),
                  return_date: trip.return_date ? new Date(trip.return_date) : null,
                  price: trip.price,
                  passenger_count: trip.passenger_count,
                  available_seats: trip.available_seats,
                  photo_path: trip.photo_path,
                  description: trip.description,
                  status: trip.status || 'active',
                  season: trip.season,
                  creation_date: trip.creation_date ? new Date(trip.creation_date) : new Date(),
                  food_options: trip.food_options,
                  room_types: trip.room_types
                }
              });
              idMappings.trips.set(trip.id, newTrip.id);
              tripCount++;
            }
            console.log(`Imported ${tripCount} trips`);
          }

          // Import Reservations
          if (importTables.some(t => t.name === 'Reservation')) {
            const reservations = await queryImportDb('SELECT * FROM Reservation');
            for (const reservation of reservations) {
              const newTripId = idMappings.trips.get(reservation.trip_id);
              if (newTripId) {
                const newReservation = await newPrisma.reservation.create({
                  data: {
                    trip_id: newTripId,
                    reservation_date: reservation.reservation_date ? new Date(reservation.reservation_date) : new Date(),
                    adjusted_price: reservation.adjusted_price,
                    payment_type: reservation.payment_type,
                    payment_status: reservation.payment_status || 'pending',
                    status: reservation.status || 'active',
                    notes: reservation.notes,
                    food_option: reservation.food_option,
                    initial_payment: reservation.initial_payment,
                    retail_payment_amount: reservation.retail_payment_amount,
                    retail_payment_start_date: reservation.retail_payment_start_date ? new Date(reservation.retail_payment_start_date) : null,
                    room_type: reservation.room_type
                  }
                });
                idMappings.reservations.set(reservation.id, newReservation.id);
                reservationCount++;
              } else {
                console.warn(`Skipping reservation ${reservation.id} - trip ${reservation.trip_id} not found`);
              }
            }
            console.log(`Imported ${reservationCount} reservations`);
          }

          // Import ReservationCustomer relationships
          if (importTables.some(t => t.name === 'ReservationCustomer')) {
            const reservationCustomers = await queryImportDb('SELECT * FROM ReservationCustomer');
            let rcCount = 0;
            for (const rc of reservationCustomers) {
              const newReservationId = idMappings.reservations.get(rc.reservation_id);
              const newCustomerId = idMappings.customers.get(rc.customer_id);
              if (newReservationId && newCustomerId) {
                try {
                  await newPrisma.reservationCustomer.create({
                    data: {
                      reservation_id: newReservationId,
                      customer_id: newCustomerId
                    }
                  });
                  rcCount++;
                } catch (rcError) {
                  // Handle constraint violations (e.g., duplicate relationships)
                  if (rcError.code === 'P2002') {
                    console.warn(`Skipping duplicate reservation-customer relationship: reservation ${newReservationId}, customer ${newCustomerId}`);
                  } else {
                    console.error(`Error creating reservation-customer relationship:`, rcError.message);
                  }
                }
              } else {
                console.warn(`Skipping reservation-customer relationship - reservation ${rc.reservation_id} or customer ${rc.customer_id} not found`);
              }
            }
            console.log(`Imported ${rcCount} reservation-customer relationships`);
          }

          // Import Payments
          if (importTables.some(t => t.name === 'Payment')) {
            const payments = await queryImportDb('SELECT * FROM Payment');
            for (const payment of payments) {
              const newReservationId = idMappings.reservations.get(payment.reservation_id);
              if (newReservationId) {
                await newPrisma.payment.create({
                  data: {
                    reservation_id: newReservationId,
                    amount: payment.amount,
                    payment_method: payment.payment_method,
                    payment_date: payment.payment_date ? new Date(payment.payment_date) : new Date(),
                    reference_number: payment.reference_number,
                    recipe_number: payment.recipe_number,
                    notes: payment.notes,
                    verification_status: payment.verification_status || 'pending',
                    scheduled_payment_id: payment.scheduled_payment_id
                  }
                });
                paymentCount++;
              } else {
                console.warn(`Skipping payment ${payment.id} - reservation ${payment.reservation_id} not found`);
              }
            }
            console.log(`Imported ${paymentCount} payments`);
          }

          // Import ScheduledPayments
          if (importTables.some(t => t.name === 'ScheduledPayment')) {
            const scheduledPayments = await queryImportDb('SELECT * FROM ScheduledPayment');
            let spCount = 0;
            for (const sp of scheduledPayments) {
              const newReservationId = idMappings.reservations.get(sp.reservation_id);
              if (newReservationId) {
                await newPrisma.scheduledPayment.create({
                  data: {
                    reservation_id: newReservationId,
                    due_date: new Date(sp.due_date),
                    amount: sp.amount,
                    status: sp.status || 'pending',
                    payment_date: sp.payment_date ? new Date(sp.payment_date) : null,
                    notes: sp.notes
                  }
                });
                spCount++;
              } else {
                console.warn(`Skipping scheduled payment ${sp.id} - reservation ${sp.reservation_id} not found`);
              }
            }
            console.log(`Imported ${spCount} scheduled payments`);
          }

          // Import Notifications
          if (importTables.some(t => t.name === 'Notification')) {
            const notifications = await queryImportDb('SELECT * FROM Notification');
            for (const notification of notifications) {
              await newPrisma.notification.create({
                data: {
                  type: notification.type,
                  title: notification.title,
                  message: notification.message,
                  related_entity_type: notification.related_entity_type,
                  related_entity_id: notification.related_entity_id,
                  priority: notification.priority || 'normal',
                  read: Boolean(notification.read),
                  read_at: notification.read_at ? new Date(notification.read_at) : null,
                  created_at: notification.created_at ? new Date(notification.created_at) : new Date(),
                  expires_at: notification.expires_at ? new Date(notification.expires_at) : null,
                  action_url: notification.action_url,
                  metadata: notification.metadata
                }
              });
              notificationCount++;
            }
            console.log(`Imported ${notificationCount} notifications`);
          }

          // Import Costs (if exists)
          if (importTables.some(t => t.name === 'Cost')) {
            const costs = await queryImportDb('SELECT * FROM Cost');
            for (const cost of costs) {
              const newTripId = cost.trip_id ? idMappings.trips.get(cost.trip_id) : null;
              const newCost = await newPrisma.cost.create({
                data: {
                  category: cost.category,
                  amount: cost.amount,
                  vendor_supplier: cost.vendor_supplier,
                  invoice_number: cost.invoice_number,
                  transaction_date: new Date(cost.transaction_date),
                  payment_method: cost.payment_method,
                  payment_status: cost.payment_status || 'pending',
                  description: cost.description,
                  notes: cost.notes,
                  receipt_file_path: cost.receipt_file_path,
                  trip_id: newTripId, // Use mapped trip ID or null
                  is_recurring: Boolean(cost.is_recurring),
                  recurring_frequency: cost.recurring_frequency,
                  next_due_date: cost.next_due_date ? new Date(cost.next_due_date) : null,
                  budget_category: cost.budget_category,
                  is_tax_deductible: Boolean(cost.is_tax_deductible),
                  approval_status: cost.approval_status || 'approved',
                  approved_by: cost.approved_by,
                  creation_date: cost.creation_date ? new Date(cost.creation_date) : new Date(),
                  updated_at: cost.last_update ? new Date(cost.last_update) : cost.updated_at ? new Date(cost.updated_at) : null
                }
              });
              idMappings.costs.set(cost.id, newCost.id);
              costCount++;
            }
            console.log(`Imported ${costCount} costs`);
          }

          // Import CostPayments (if exists - this is the table that was missing)
          if (importTables.some(t => t.name === 'CostPayment')) {
            const costPayments = await queryImportDb('SELECT * FROM CostPayment');
            for (const costPayment of costPayments) {
              const newCostId = idMappings.costs.get(costPayment.cost_id);
              if (newCostId) {
                await newPrisma.costPayment.create({
                  data: {
                    cost_id: newCostId,
                    amount: costPayment.amount,
                    payment_method: costPayment.payment_method,
                    payment_date: costPayment.payment_date ? new Date(costPayment.payment_date) : new Date(),
                    reference_number: costPayment.reference_number,
                    notes: costPayment.notes
                  }
                });
                costPaymentCount++;
              } else {
                console.warn(`Skipping cost payment ${costPayment.id} - cost ${costPayment.cost_id} not found`);
              }
            }
            console.log(`Imported ${costPaymentCount} cost payments`);
          }

        } catch (importError) {
          console.error('Error during data import:', importError);
          throw new Error(`Failed to import data: ${importError.message}`);
        } finally {
          // Clean up temporary database
          importDb.close();
          try {
            await fsPromises.unlink(tempDbPath);
          } catch (unlinkError) {
            console.warn('Could not delete temporary import file:', unlinkError.message);
          }
        }

        console.log(`Database import completed successfully from: ${importPath}`);
        console.log(`Import summary:
          - Customers: ${customerCount}
          - Trips: ${tripCount}
          - Reservations: ${reservationCount}
          - Payments: ${paymentCount}
          - Costs: ${costCount}
          - Cost Payments: ${costPaymentCount}
          - Notifications: ${notificationCount}`);

        // Initialize variables for record counts
        const totalRecords = customerCount + tripCount + reservationCount + paymentCount + costCount;
        if (totalRecords === 0) {
          console.warn('WARNING: Imported database appears to be empty or has no data in main tables');
        }

        // Get file size for confirmation
        const importFileSizeKB = Math.round(importStats.size / 1024);

        return {
          success: true,
          message: `Database imported successfully from ${path.basename(importPath)}`,
          importPath,
          backupPath: preImportBackupPath,
          size: Math.round(fs.statSync(importPath).size / 1024),
          recordCounts: {
            customers: customerCount,
            trips: tripCount,
            reservations: reservationCount,
            payments: paymentCount,
            costs: costCount,
            costPayments: costPaymentCount,
            notifications: notificationCount
          }
        };
      } catch (error) {
        console.error('Error importing database:', error);
        return { success: false, error: error.message };
      }
    });

    // Get database info handler - for displaying current database status
    ipcMain.handle('database:getInfo', async () => {
      try {
        const dbPath = getDatabasePath();

        if (!fs.existsSync(dbPath)) {
          return {
            success: true,
            data: {
              exists: false,
              size: 0,
              path: dbPath,
              lastModified: null,
              recordCounts: {}
            }
          };
        }

        const stats = await fsPromises.stat(dbPath);
        const fileSizeKB = Math.round(stats.size / 1024);

        // Get record counts from each table
        let recordCounts = {};
        try {
          const { prisma } = require('./database/databaseManager');

          // Get counts for main tables
          const [customerCount, tripCount, reservationCount, paymentCount, costCount, costPaymentCount, notificationCount] = await Promise.all([
            prisma.customer.count().catch(() => 0),
            prisma.trip.count().catch(() => 0),
            prisma.reservation.count().catch(() => 0),
            prisma.payment.count().catch(() => 0),
            prisma.cost.count().catch(() => 0),
            prisma.costPayment.count().catch(() => 0),
            prisma.notification.count().catch(() => 0)
          ]);

          recordCounts = {
            customers: customerCount,
            trips: tripCount,
            reservations: reservationCount,
            payments: paymentCount,
            costs: costCount,
            costPayments: costPaymentCount,
            notifications: notificationCount
          };
        } catch (countError) {
          console.warn('Error getting record counts:', countError.message);
        }

        return {
          success: true,
          data: {
            exists: true,
            size: fileSizeKB,
            path: dbPath,
            lastModified: stats.mtime,
            recordCounts
          }
        };
      } catch (error) {
        console.error('Error getting database info:', error);
        return { success: false, error: error.message };
      }
    });

    // Force database reconnect handler - for post-import issues
    ipcMain.handle('database:forceReconnect', async () => {
      try {
        // Clear module cache first
        const databaseManagerPath = require.resolve('./database/databaseManager');
        delete require.cache[databaseManagerPath];

        const { forceReconnectAfterImport } = require('./database/databaseManager');
        const result = await forceReconnectAfterImport();

        return { success: true, data: result };
      } catch (error) {
        console.error('Force reconnect handler failed:', error);
        return { success: false, error: error.message };
      }
    });

    // Enhanced export handler - includes localStorage data
    ipcMain.handle('database:exportWithLocalStorage', async (_, localStorageData) => {
      try {
        const { dialog } = require('electron');
        const dbPath = getDatabasePath();

        console.log(`Export: Using database path: ${dbPath}`);

        // Check if database exists
        if (!fs.existsSync(dbPath)) {
          console.error(`Export: Database file not found at: ${dbPath}`);
          throw new Error('Database file not found');
        }

        console.log(`Export: Database file exists, size: ${fs.statSync(dbPath).size} bytes`);

        // Show save dialog to let user choose export location
        const result = await dialog.showSaveDialog(null, {
          title: 'Export Complete Database with Saudi Accounting Data',
          defaultPath: `agency-complete-backup-${new Date().toISOString().split('T')[0]}.json`,
          filters: [
            { name: 'Complete Backup Files', extensions: ['json'] },
            { name: 'All Files', extensions: ['*'] }
          ],
          properties: ['createDirectory']
        });

        if (result.canceled) {
          return { success: false, message: 'Export canceled by user' };
        }

        const exportPath = result.filePath;

        // Create a backup before export (for safety)
        const { backupsDirPath } = getAppDataPath();
        const now = new Date();
        const timestamp = now.toISOString().replace(/:/g, '-').replace(/\..+/, '');
        const exportBackupFileName = `pre-export-${timestamp}.db`;
        const exportBackupPath = path.join(backupsDirPath, exportBackupFileName);

        // Ensure backups directory exists
        if (!fs.existsSync(backupsDirPath)) {
          fs.mkdirSync(backupsDirPath, { recursive: true });
        }

        // Create backup
        await fsPromises.copyFile(dbPath, exportBackupPath);

        // Read database content
        const dbContent = await fsPromises.readFile(dbPath);
        const dbBase64 = dbContent.toString('base64');

        // Create complete export data structure
        const completeExportData = {
          formatVersion: '1.0',
          exportDate: now.toISOString(),
          exportType: 'complete_backup',
          database: {
            filename: path.basename(dbPath),
            content: dbBase64,
            size: dbContent.length
          },
          localStorage: localStorageData || {}
        };

        // Export complete data to chosen location
        await fsPromises.writeFile(exportPath, JSON.stringify(completeExportData, null, 2));

        // Get file size for confirmation
        const stats = await fsPromises.stat(exportPath);
        const fileSizeKB = Math.round(stats.size / 1024);

        return {
          success: true,
          message: `Complete backup exported successfully to ${exportPath}`,
          path: exportPath,
          size: fileSizeKB,
          includesLocalStorage: true
        };
      } catch (error) {
        console.error('Error exporting complete backup:', error);
        return { success: false, error: error.message };
      }
    });

    // Enhanced import handler - includes localStorage data restoration
    ipcMain.handle('database:importWithLocalStorage', async () => {
      try {
        const { dialog } = require('electron');
        const dbPath = getDatabasePath();

        console.log(`Import: Target database path: ${dbPath}`);
        console.log(`Import: Current database exists: ${fs.existsSync(dbPath)}`);
        if (fs.existsSync(dbPath)) {
          console.log(`Import: Current database size: ${fs.statSync(dbPath).size} bytes`);
        }

        // Show open dialog to let user choose import file
        const result = await dialog.showOpenDialog(null, {
          title: 'Import Complete Database Backup',
          filters: [
            { name: 'Complete Backup Files', extensions: ['json'] },
            { name: 'Database Files', extensions: ['db'] },
            { name: 'All Files', extensions: ['*'] }
          ],
          properties: ['openFile']
        });

        if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
          return { success: false, message: 'Import canceled by user' };
        }

        const importPath = result.filePaths[0];

        // Validate the import file exists and is readable
        if (!fs.existsSync(importPath)) {
          throw new Error('Selected import file does not exist');
        }

        const importStats = await fsPromises.stat(importPath);
        if (importStats.size === 0) {
          throw new Error('Selected file is empty');
        }

        let importData = null;
        let isCompleteBackup = false;

        // Check if it's a complete backup (JSON) or just a database file
        if (importPath.toLowerCase().endsWith('.json')) {
          try {
            const fileContent = await fsPromises.readFile(importPath, 'utf8');
            importData = JSON.parse(fileContent);

            // Validate complete backup format
            if (importData.formatVersion && importData.database && importData.database.content) {
              isCompleteBackup = true;
              console.log('Detected complete backup file');
            } else {
              throw new Error('Invalid complete backup file format');
            }
          } catch (parseError) {
            throw new Error('Invalid JSON backup file: ' + parseError.message);
          }
        } else {
          // Assume it's a direct database file
          const fileBuffer = await fsPromises.readFile(importPath, { encoding: null, flag: 'r' });
          const sqliteSignature = 'SQLite format 3';
          const fileHeader = fileBuffer.toString('ascii', 0, sqliteSignature.length);

          if (fileHeader !== sqliteSignature) {
            throw new Error('Selected file is not a valid SQLite database');
          }

          console.log('Detected direct database file');
        }

        // Create multiple backups before import (this is critical)
        const { backupsDirPath } = getAppDataPath();
        const now = new Date();
        const timestamp = now.toISOString().replace(/:/g, '-').replace(/\..+/, '');

        // Ensure backups directory exists
        if (!fs.existsSync(backupsDirPath)) {
          fs.mkdirSync(backupsDirPath, { recursive: true });
        }

        // Create backup of current database
        const preImportBackupFileName = `pre-import-${timestamp}.db`;
        const preImportBackupPath = path.join(backupsDirPath, preImportBackupFileName);

        if (fs.existsSync(dbPath)) {
          await fsPromises.copyFile(dbPath, preImportBackupPath);
        }

        let localStorageDataToRestore = null;

        if (isCompleteBackup) {
          // Handle complete backup import
          console.log('Importing complete backup...');

          // Extract database content
          const dbContentBase64 = importData.database.content;
          const dbBuffer = Buffer.from(dbContentBase64, 'base64');

          // Extract localStorage data
          localStorageDataToRestore = importData.localStorage || null;

          // Disconnect Prisma before database operations
          try {
            const { prisma } = require('./database/databaseManager');
            console.log('Disconnecting from current database...');
            await prisma.$disconnect();
            console.log('Successfully disconnected from database');
          } catch (disconnectError) {
            console.warn('Error disconnecting Prisma (continuing with import):', disconnectError.message);
          }

          // Clear module cache
          const databaseManagerPath = require.resolve('./database/databaseManager');
          const ipcHandlersPath = require.resolve('./ipc/ipcHandlers');

          delete require.cache[databaseManagerPath];
          delete require.cache[ipcHandlersPath];

          Object.keys(require.cache).forEach(key => {
            if (key.includes('prisma') || key.includes('database')) {
              delete require.cache[key];
            }
          });

          console.log('Cleared all database-related module caches');

          // Write new database file
          await fsPromises.writeFile(dbPath, dbBuffer);

          // Reconnect to database
          const { connectDatabase } = require('./database/databaseManager');
          await connectDatabase();

          console.log('Database import completed successfully from complete backup');
        } else {
          // Handle direct database file import (existing logic)
          // ... (keep existing import logic for .db files)
          throw new Error('Direct database file import not implemented in this enhanced version. Please use complete backup files.');
        }

        return {
          success: true,
          message: `Complete backup imported successfully from ${path.basename(importPath)}`,
          importPath,
          backupPath: preImportBackupPath,
          size: Math.round(importStats.size / 1024),
          localStorageData: localStorageDataToRestore,
          isCompleteBackup: true
        };
      } catch (error) {
        console.error('Error importing complete backup:', error);
        return { success: false, error: error.message };
      }
    });

    // Database diagnosis handler - for debugging import issues
    ipcMain.handle('database:diagnose', async () => {
      try {
        const dbPath = getDatabasePath();

        if (!fs.existsSync(dbPath)) {
          return {
            success: true,
            data: {
              exists: false,
              diagnosis: 'Database file does not exist'
            }
          };
        }

        const stats = await fsPromises.stat(dbPath);
        let diagnosis = {
          exists: true,
          size: stats.size,
          lastModified: stats.mtime,
          tables: [],
          recordCounts: {},
          errors: []
        };

        try {
          const { prisma } = require('./database/databaseManager');

          // Get all tables
          const tables = await prisma.$queryRaw`SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';`;
          diagnosis.tables = tables.map(t => t.name);

          // Try to count records in each main table
          const mainTables = ['Customer', 'Trip', 'Reservation', 'Payment', 'Cost', 'CostPayment', 'Notification', 'ScheduledPayment', 'ReservationCustomer'];

          for (const tableName of mainTables) {
            try {
              let count = 0;
              switch (tableName) {
                case 'Customer':
                  count = await prisma.customer.count();
                  break;
                case 'Trip':
                  count = await prisma.trip.count();
                  break;
                case 'Reservation':
                  count = await prisma.reservation.count();
                  break;
                case 'Payment':
                  count = await prisma.payment.count();
                  break;
                case 'Cost':
                  count = await prisma.cost.count();
                  break;
                case 'CostPayment':
                  count = await prisma.costPayment.count();
                  break;
                case 'Notification':
                  count = await prisma.notification.count();
                  break;
                case 'ScheduledPayment':
                  count = await prisma.scheduledPayment.count();
                  break;
                case 'ReservationCustomer':
                  count = await prisma.reservationCustomer.count();
                  break;
              }
              diagnosis.recordCounts[tableName] = count;
            } catch (err) {
              diagnosis.errors.push(`Error counting ${tableName}: ${err.message}`);
              diagnosis.recordCounts[tableName] = -1;
            }
          }

          // Test a simple query
          try {
            await prisma.$queryRaw`SELECT 1 as test;`;
            diagnosis.queryTest = 'PASSED';
          } catch (err) {
            diagnosis.queryTest = 'FAILED';
            diagnosis.errors.push(`Query test failed: ${err.message}`);
          }

        } catch (error) {
          diagnosis.errors.push(`Database connection error: ${error.message}`);
        }

        return { success: true, data: diagnosis };
      } catch (error) {
        console.error('Error diagnosing database:', error);
        return { success: false, error: error.message };
      }
    });

    // ==================== UPDATE SYSTEM IPC HANDLERS ====================

    // Initialize the update system
    const autoUpdaterService = require('./updater/autoUpdater');
    const githubReleasesService = require('./updater/githubReleases');

    // Update system handlers
    ipcMain.handle('updater:checkForUpdates', async () => {
      try {
        const result = await autoUpdaterService.checkForUpdates();
        return result;
      } catch (error) {
        console.error('Error checking for updates:', error);
        return { success: false, error: error.message };
      }
    });

    ipcMain.handle('updater:downloadUpdate', async () => {
      try {
        const result = await autoUpdaterService.downloadUpdate();
        return result;
      } catch (error) {
        console.error('Error downloading update:', error);
        return { success: false, error: error.message };
      }
    });

    ipcMain.handle('updater:quitAndInstall', async () => {
      try {
        const result = await autoUpdaterService.quitAndInstall();
        return result;
      } catch (error) {
        console.error('Error installing update:', error);
        return { success: false, error: error.message };
      }
    });

    ipcMain.handle('updater:getStatus', () => {
      try {
        return { success: true, data: autoUpdaterService.getStatus() };
      } catch (error) {
        console.error('Error getting update status:', error);
        return { success: false, error: error.message };
      }
    });

    ipcMain.handle('updater:setGitHubToken', async (_, token) => {
      try {
        const result = autoUpdaterService.setGitHubToken(token);
        if (result.success) {
          // Also set token for GitHub releases service
          githubReleasesService.setToken(token);
          // Store token securely (you might want to encrypt this)
          store.set('githubToken', token);
        }
        return result;
      } catch (error) {
        console.error('Error setting GitHub token:', error);
        return { success: false, error: error.message };
      }
    });

    ipcMain.handle('updater:setRepository', async (_, { owner, repo }) => {
      try {
        // Update both services
        githubReleasesService.setRepository(owner, repo);
        const updaterResult = autoUpdaterService.setRepository(owner, repo);
        return { success: true, message: 'Repository information updated for both services' };
      } catch (error) {
        console.error('Error setting repository:', error);
        return { success: false, error: error.message };
      }
    });

    // GitHub Releases API handlers
    ipcMain.handle('github:getLatestRelease', async () => {
      try {
        const result = await githubReleasesService.getLatestRelease();
        return result;
      } catch (error) {
        console.error('Error getting latest release:', error);
        return { success: false, error: error.message };
      }
    });

    ipcMain.handle('github:getAllReleases', async (_, { page = 1, perPage = 10 } = {}) => {
      try {
        const result = await githubReleasesService.getAllReleases(page, perPage);
        return result;
      } catch (error) {
        console.error('Error getting releases:', error);
        return { success: false, error: error.message };
      }
    });

    ipcMain.handle('github:testConnection', async () => {
      try {
        const result = await githubReleasesService.testConnection();
        return result;
      } catch (error) {
        console.error('Error testing GitHub connection:', error);
        return { success: false, error: error.message };
      }
    });

    ipcMain.handle('github:getRepositoryInfo', async () => {
      try {
        const result = await githubReleasesService.getRepositoryInfo();
        return result;
      } catch (error) {
        console.error('Error getting repository info:', error);
        return { success: false, error: error.message };
      }
    });

    // Load saved GitHub token on startup
    try {
      const savedToken = store.get('githubToken');
      // CRITICAL FIX: If the saved token is the one that got revoked by GitHub, remove it!
      if (savedToken === 'ghp_xg8CIsm23xtkG3IPcYme44l3rYT3OI4SxCvK') {
        console.warn('Found revoked GitHub token in store. Deleting it...');
        store.delete('githubToken');
      } else if (savedToken) {
        autoUpdaterService.setGitHubToken(savedToken);
        githubReleasesService.setToken(savedToken);
      }
    } catch (error) {
      console.error('Error loading saved GitHub token:', error);
    }

    // Set up update event listeners to forward to renderer
    autoUpdaterService.on('checking-for-update', () => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('updater:checking-for-update');
      }
    });

    autoUpdaterService.on('update-available', (info) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('updater:update-available', info);
      }
    });

    autoUpdaterService.on('update-not-available', (info) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('updater:update-not-available', info);
      }
    });

    autoUpdaterService.on('download-started', () => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('updater:download-started');
      }
    });

    autoUpdaterService.on('download-progress', (progress) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('updater:download-progress', progress);
      }
    });

    autoUpdaterService.on('update-downloaded', (info) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('updater:update-downloaded', info);
      }
    });

    autoUpdaterService.on('error', (error) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('updater:error', error.message);
      }
    });

    // New: forward stalled/resumed events to renderer
    autoUpdaterService.on('download-stalled', (payload) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('updater:download-stalled', payload);
      }
    });

    autoUpdaterService.on('download-resumed', () => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('updater:download-resumed');
      }
    });

    // Initialize database connection and schema
    try {
      const { connectDatabase } = require('./database/databaseManager');
      await connectDatabase();
    } catch (err) {
      console.error('Failed to initialize database:', err);
    }

    // Try to load database handlers, but don't fail if there's an issue
    try {
      require('./ipc/ipcHandlers');
    } catch (err) {
      console.error('Failed to load database handlers:', err);
    }
  } catch (err) {
    console.error('Error initializing IPC handlers:', err);
  }
};

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
app.whenReady().then(async () => {
  // Initialize IPC handlers
  await initializeIPCHandlers();

  // Create the main window
  createWindow();

  // Initialize auto-updater (check for updates after app starts)
  try {
    const autoUpdaterService = require('./updater/autoUpdater');
    autoUpdaterService.autoCheckForUpdates();
  } catch (error) {
    console.error('Error initializing auto-updater:', error);
  }

  app.on('activate', () => {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

// Quit when all windows are closed, except on macOS
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
}); 