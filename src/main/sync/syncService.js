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
      const settings = await this.config.getSyncSettings();
      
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
      // persist last successful connection time
      this.config.setLastConnectedAt(new Date().toISOString());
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

  // Health check without authentication (for endpoint validation)
  async healthCheck() {
    try {
      const settings = await this.config.getSyncSettings();
      const url = `${settings.apiEndpoint}/health`;
      const response = await axios.get(url, { timeout: 8000 });
      return { success: true, data: response.data, message: 'Endpoint is reachable' };
    } catch (error) {
      return { success: false, error: error.response?.data?.error || error.message };
    }
  }

  // Register device with web API
  async registerDevice() {
    try {
      const settings = await this.config.getSyncSettings();
      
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
        await this.config.setApiKey(response.data.apiKey);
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

  // Set API key manually
  async setApiKeyManually(apiKey) {
    try {
      await this.config.setApiKey(apiKey);
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  // Clear API key and connection state
  async clearConfig() {
    try {
      await this.config.clearApiKey();
      this.isConnected = false;
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  // Get current connection status
  async getConnectionStatus() {
    const settings = await this.config.getSyncSettings();
    return {
      isConfigured: settings.isConfigured,
      isConnected: this.isConnected,
      deviceId: settings.deviceId,
      apiEndpoint: settings.apiEndpoint,
      lastConnectedAt: settings.lastConnectedAt
    };
  }
}

module.exports = SyncService; 