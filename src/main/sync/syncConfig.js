const ElectronStore = require('electron-store');
const { v4: uuidv4 } = require('uuid');

// Optional secure storage via OS keychain
let keytar = null;
try {
  // keytar is a native module; it may fail to load or be unavailable.
  // Use dynamic require so packagers don't fail when it's missing.
  // eslint-disable-next-line no-eval
  const dynamicRequire = eval('require');
  keytar = dynamicRequire('keytar');
} catch (err) {
  keytar = null;
}

const SERVICE_NAME = 'AlgerianTravelAgencySync';

class SyncConfig {
  constructor() {
    this.store = new ElectronStore({
      name: 'sync-config',
      encryptionKey: 'algeria-travel-agency-sync-2024' // Change this!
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
  async getApiKey() {
    const deviceId = this.getDeviceId();
    if (keytar) {
      try {
        const val = await keytar.getPassword(SERVICE_NAME, deviceId);
        if (val) return val;
      } catch (e) {
        // fall through to store
      }
    }
    return this.store.get('apiKey');
  }

  async setApiKey(key) {
    const deviceId = this.getDeviceId();
    if (keytar) {
      try {
        await keytar.setPassword(SERVICE_NAME, deviceId, key);
        // Remove plaintext fallback if present
        this.store.delete('apiKey');
        return;
      } catch (e) {
        // fallback to store
      }
    }
    this.store.set('apiKey', key);
  }

  async clearApiKey() {
    const deviceId = this.getDeviceId();
    if (keytar) {
      try {
        await keytar.deletePassword(SERVICE_NAME, deviceId);
      } catch (e) {
        // ignore
      }
    }
    this.store.delete('apiKey');
  }

  // Last successful connection timestamp
  getLastConnectedAt() {
    return this.store.get('lastConnectedAt', null);
  }

  setLastConnectedAt(dateIsoString) {
    this.store.set('lastConnectedAt', dateIsoString);
  }

  // Get sync settings
  async getSyncSettings() {
    const apiKey = await this.getApiKey();
    return {
      deviceId: this.getDeviceId(),
      apiEndpoint: this.getApiEndpoint(),
      apiKey,
      isConfigured: !!apiKey,
      lastConnectedAt: this.getLastConnectedAt()
    };
  }
}

module.exports = SyncConfig; 