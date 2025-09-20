# Agency App - Sync Connection Tasks

## 🎯 Goal: Establish Basic Secure Connection to Web API

> **Network Testing**: This setup uses network IP addresses (e.g., 192.168.1.3:3000) instead of localhost to simulate realistic deployment conditions and test actual network connectivity.

### ✅ Step 1: Install Required Dependencies
```bash
npm install axios uuid
```

### ✅ Step 2: Create Sync Configuration
Create `src/main/sync/syncConfig.js`:
```javascript
const ElectronStore = require('electron-store');
const { v4: uuidv4 } = require('uuid');

class SyncConfig {
  constructor() {
    this.store = new ElectronStore({
      name: 'sync-config',
      encryptionKey: 'your-encryption-key-here' // Change this!
    });
  }

  // Get or generate device ID
  getDeviceId() {
    let deviceId = this.store.get('deviceId');
    if (!deviceId) {
      deviceId = uuidv4();
      this.store.set('deviceId', deviceId);
    }
    return deviceId;
  }

  // Get/Set API endpoint
  getApiEndpoint() {
    return this.store.get('apiEndpoint', 'http://192.168.1.3:3000/api');
  }

  setApiEndpoint(endpoint) {
    this.store.set('apiEndpoint', endpoint);
  }

  // Get/Set API key
  getApiKey() {
    return this.store.get('apiKey');
  }

  setApiKey(key) {
    this.store.set('apiKey', key);
  }

  // Get sync settings
  getSyncSettings() {
    return {
      deviceId: this.getDeviceId(),
      apiEndpoint: this.getApiEndpoint(),
      apiKey: this.getApiKey(),
      isConfigured: !!this.getApiKey()
    };
  }
}

module.exports = SyncConfig;
```

### ✅ Step 3: Create Basic Sync Service
Create `src/main/sync/syncService.js`:
```javascript
const axios = require('axios');
const SyncConfig = require('./syncConfig');

class SyncService {
  constructor() {
    this.config = new SyncConfig();
    this.isConnected = false;
  }

  // Test connection to web API
  async testConnection() {
    try {
      const settings = this.config.getSyncSettings();
      
      if (!settings.isConfigured) {
        return {
          success: false,
          error: 'API key not configured'
        };
      }

      const response = await axios.post(`${settings.apiEndpoint}/sync/test`, {
        deviceId: settings.deviceId,
        timestamp: new Date().toISOString()
      }, {
        headers: {
          'Authorization': `Bearer ${settings.apiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 10000
      });

      this.isConnected = true;
      return {
        success: true,
        data: response.data,
        message: 'Connection successful'
      };

    } catch (error) {
      this.isConnected = false;
      return {
        success: false,
        error: error.response?.data?.error || error.message
      };
    }
  }

  // Register device with web API
  async registerDevice() {
    try {
      const settings = this.config.getSyncSettings();
      
      const response = await axios.post(`${settings.apiEndpoint}/sync/register`, {
        deviceId: settings.deviceId,
        deviceName: require('os').hostname(),
        appVersion: require('../../../package.json').version,
        timestamp: new Date().toISOString()
      }, {
        headers: {
          'Content-Type': 'application/json'
        },
        timeout: 10000
      });

      if (response.data.apiKey) {
        this.config.setApiKey(response.data.apiKey);
        return {
          success: true,
          apiKey: response.data.apiKey,
          message: 'Device registered successfully'
        };
      }

      return {
        success: false,
        error: 'No API key received'
      };

    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.error || error.message
      };
    }
  }

  // Get current connection status
  getConnectionStatus() {
    const settings = this.config.getSyncSettings();
    return {
      isConfigured: settings.isConfigured,
      isConnected: this.isConnected,
      deviceId: settings.deviceId,
      apiEndpoint: settings.apiEndpoint
    };
  }
}

module.exports = SyncService;
```

### ✅ Step 4: Add IPC Handlers for Sync
Add to `src/main/ipc/ipcHandlers.js` (or main.js if no separate file):
```javascript
const SyncService = require('../sync/syncService');
const syncService = new SyncService();

// Add these IPC handlers
ipcMain.handle('sync:test-connection', async () => {
  return await syncService.testConnection();
});

ipcMain.handle('sync:register-device', async () => {
  return await syncService.registerDevice();
});

ipcMain.handle('sync:get-status', async () => {
  return syncService.getConnectionStatus();
});

ipcMain.handle('sync:set-endpoint', async (event, endpoint) => {
  syncService.config.setApiEndpoint(endpoint);
  return { success: true };
});
```

### ✅ Step 5: Create Sync Settings UI Component
Create `src/renderer/components/settings/SyncSettings.jsx`:
```jsx
import React, { useState, useEffect } from 'react';

const SyncSettings = () => {
  const [syncStatus, setSyncStatus] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [apiEndpoint, setApiEndpoint] = useState('http://192.168.1.3:3000/api');
  const [message, setMessage] = useState('');

  useEffect(() => {
    loadSyncStatus();
  }, []);

  const loadSyncStatus = async () => {
    try {
      const status = await window.electronAPI.invoke('sync:get-status');
      setSyncStatus(status);
      setApiEndpoint(status.apiEndpoint);
    } catch (error) {
      console.error('Failed to load sync status:', error);
    }
  };

  const handleRegisterDevice = async () => {
    setIsLoading(true);
    setMessage('');
    
    try {
      // Update endpoint first
      await window.electronAPI.invoke('sync:set-endpoint', apiEndpoint);
      
      // Register device
      const result = await window.electronAPI.invoke('sync:register-device');
      
      if (result.success) {
        setMessage(`✅ ${result.message}`);
        await loadSyncStatus();
      } else {
        setMessage(`❌ Registration failed: ${result.error}`);
      }
    } catch (error) {
      setMessage(`❌ Error: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleTestConnection = async () => {
    setIsLoading(true);
    setMessage('');
    
    try {
      const result = await window.electronAPI.invoke('sync:test-connection');
      
      if (result.success) {
        setMessage(`✅ ${result.message}`);
        await loadSyncStatus();
      } else {
        setMessage(`❌ Connection failed: ${result.error}`);
      }
    } catch (error) {
      setMessage(`❌ Error: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="p-6 bg-white rounded-lg shadow">
      <h2 className="text-2xl font-bold mb-6">Sync Settings</h2>
      
      {/* Connection Status */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-2">Connection Status</h3>
        {syncStatus && (
          <div className="bg-gray-50 p-4 rounded">
            <p><strong>Device ID:</strong> {syncStatus.deviceId}</p>
            <p><strong>Configured:</strong> 
              <span className={syncStatus.isConfigured ? 'text-green-600' : 'text-red-600'}>
                {syncStatus.isConfigured ? ' ✅ Yes' : ' ❌ No'}
              </span>
            </p>
            <p><strong>Connected:</strong> 
              <span className={syncStatus.isConnected ? 'text-green-600' : 'text-red-600'}>
                {syncStatus.isConnected ? ' ✅ Yes' : ' ❌ No'}
              </span>
            </p>
          </div>
        )}
      </div>

      {/* API Endpoint */}
      <div className="mb-6">
        <label className="block text-sm font-medium mb-2">API Endpoint</label>
        <input
          type="text"
          value={apiEndpoint}
          onChange={(e) => setApiEndpoint(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="http://192.168.1.3:3000/api"
        />
      </div>

      {/* Actions */}
      <div className="space-y-3">
        <button
          onClick={handleRegisterDevice}
          disabled={isLoading}
          className="w-full bg-blue-500 text-white py-2 px-4 rounded hover:bg-blue-600 disabled:opacity-50"
        >
          {isLoading ? 'Registering...' : 'Register Device'}
        </button>
        
        <button
          onClick={handleTestConnection}
          disabled={isLoading || !syncStatus?.isConfigured}
          className="w-full bg-green-500 text-white py-2 px-4 rounded hover:bg-green-600 disabled:opacity-50"
        >
          {isLoading ? 'Testing...' : 'Test Connection'}
        </button>
      </div>

      {/* Message */}
      {message && (
        <div className="mt-4 p-3 bg-gray-100 rounded">
          {message}
        </div>
      )}
    </div>
  );
};

export default SyncSettings;
```

### ✅ Step 6: Add Sync Settings to Settings Page
Add to your settings page (likely `src/renderer/pages/settings/SettingsPage.jsx`):
```jsx
import SyncSettings from '../../components/settings/SyncSettings';

// Add this component to your settings page
<SyncSettings />
```

### ✅ Step 7: Update Preload Script
Add to `src/preload.js`:
```javascript
// Add to contextBridge.exposeInMainWorld('electronAPI', { ... })
// Sync API
'sync:test-connection': () => ipcRenderer.invoke('sync:test-connection'),
'sync:register-device': () => ipcRenderer.invoke('sync:register-device'),
'sync:get-status': () => ipcRenderer.invoke('sync:get-status'),
'sync:set-endpoint': (endpoint) => ipcRenderer.invoke('sync:set-endpoint', endpoint),
```

## 🧪 Testing Steps

### **Find Your Network IP Address First:**

**Windows:**
```cmd
ipconfig
```
Look for "IPv4 Address" under your active network adapter (usually 192.168.x.x)

**macOS/Linux:**
```bash
ifconfig
```
Look for "inet" address under your active network interface

### **Testing Connection:**

1. **Start your Next.js web app** (after completing web app tasks)
2. **Open Electron app** and go to Settings
3. **Set API Endpoint** to your network IP (example: http://192.168.1.3:3000/api)
   - Replace `192.168.1.3` with your actual network IP address
4. **Click "Register Device"** - should get API key
5. **Click "Test Connection"** - should show success message

### **Troubleshooting:**
- Make sure both devices are on the same network
- Check Windows Firewall / antivirus settings
- Verify Next.js dev server is accessible: visit http://YOUR_IP:3000 in browser
- Try different network interfaces if you have multiple (WiFi vs Ethernet)

## 📝 Notes
- Replace `'your-encryption-key-here'` with a real encryption key
- The device registration only needs to happen once
- Connection test can be run anytime to verify connectivity
- All settings are stored securely in Electron Store

## 🔄 Next Steps
After connection works:
- Add data export functionality
- Implement incremental sync
- Add conflict resolution
- Build real-time sync with WebSockets 