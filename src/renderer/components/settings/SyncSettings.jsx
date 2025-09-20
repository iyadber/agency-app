import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

const SyncSettings = () => {
  const { t } = useTranslation();
  const [syncStatus, setSyncStatus] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [apiEndpoint, setApiEndpoint] = useState('http://192.168.1.3:3000/api');
  const [message, setMessage] = useState('');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [syncResults, setSyncResults] = useState(null);

  useEffect(() => {
    loadSyncStatus();
  }, []);

  const loadSyncStatus = async () => {
    try {
      const status = await window.api.sync.getStatus();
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
      await window.api.sync.setEndpoint(apiEndpoint);
      
      // Register device
      const result = await window.api.sync.registerDevice();
      
      if (result.success) {
        setMessage(`✅ ${result.message}`);
        await loadSyncStatus();
      } else {
        setMessage(`❌ ${t('settings.sync.registrationFailed')}: ${result.error}`);
      }
    } catch (error) {
      setMessage(`❌ ${t('settings.sync.error')}: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleTestConnection = async () => {
    setIsLoading(true);
    setMessage('');
    
    try {
      const result = await window.api.sync.testConnection();
      
      if (result.success) {
        setMessage(`✅ ${result.message}`);
        await loadSyncStatus();
      } else {
        setMessage(`❌ ${t('settings.sync.connectionFailed')}: ${result.error}`);
      }
    } catch (error) {
      setMessage(`❌ ${t('settings.sync.error')}: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveEndpoint = async () => {
    setIsLoading(true);
    setMessage('');
    try {
      // naive validation
      if (!apiEndpoint || !/^https?:\/\//i.test(apiEndpoint)) {
        setMessage('❌ Invalid endpoint URL');
        return;
      }
      await window.api.sync.setEndpoint(apiEndpoint);
      const health = await window.api.sync.healthCheck();
      if (health.success) {
        setMessage('✅ Endpoint saved and reachable');
      } else {
        setMessage(`⚠️ Endpoint saved but health check failed: ${health.error}`);
      }
      await loadSyncStatus();
    } catch (error) {
      setMessage(`❌ ${t('settings.sync.error')}: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleHealthCheck = async () => {
    setIsLoading(true);
    setMessage('');
    try {
      const res = await window.api.sync.healthCheck();
      if (res.success) {
        setMessage('✅ Endpoint is reachable');
      } else {
        setMessage(`❌ Health check failed: ${res.error}`);
      }
    } catch (error) {
      setMessage(`❌ ${t('settings.sync.error')}: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveApiKey = async () => {
    setIsLoading(true);
    setMessage('');
    try {
      if (!apiKeyInput || apiKeyInput.trim().length < 10) {
        setMessage('❌ Invalid API key');
        return;
      }
      const res = await window.api.sync.setApiKey(apiKeyInput.trim());
      if (res.success) {
        setMessage('✅ API key saved');
        setApiKeyInput('');
        await loadSyncStatus();
      } else {
        setMessage(`❌ Failed to save API key: ${res.error}`);
      }
    } catch (error) {
      setMessage(`❌ ${t('settings.sync.error')}: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearConfig = async () => {
    setIsLoading(true);
    setMessage('');
    try {
      const res = await window.api.sync.clearConfig();
      if (res.success) {
        setMessage('✅ Disconnected and cleared API key');
        await loadSyncStatus();
      } else {
        setMessage(`❌ Failed to clear config: ${res.error}`);
      }
    } catch (error) {
      setMessage(`❌ ${t('settings.sync.error')}: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const copyDeviceId = async () => {
    try {
      if (syncStatus?.deviceId && navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(syncStatus.deviceId);
        setMessage('✅ Device ID copied');
      }
    } catch (e) {
      // ignore
    }
  };

  const handleSyncAll = async () => {
    setIsLoading(true);
    setMessage('');
    setSyncResults(null);
    try {
      const result = await window.api.sync.syncAll();
      if (result.success) {
        setSyncResults(result.results);
        const totalPulled = Object.values(result.results).reduce((sum, r) => sum + (r.pulled || 0), 0);
        const totalPushed = Object.values(result.results).reduce((sum, r) => sum + (r.pushed || 0), 0);
        const totalConflicts = Object.values(result.results).reduce((sum, r) => sum + (r.conflicts || 0), 0);
        setMessage(`✅ Sync completed: pulled ${totalPulled}, pushed ${totalPushed}, conflicts ${totalConflicts}`);
      } else {
        setMessage(`❌ Sync failed: ${result.error}`);
      }
    } catch (error) {
      setMessage(`❌ ${t('settings.sync.error')}: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFullUpload = async () => {
    if (!confirm('This will upload ALL your local data to the server. This is typically done once when setting up sync. Continue?')) {
      return;
    }

    setIsLoading(true);
    setMessage('');
    setSyncResults(null);
    try {
      const result = await window.api.sync.uploadFullDatabase();
      if (result.success) {
        setSyncResults(result.results);
        setMessage(`✅ ${result.message}`);
        // Reload sync status after upload
        await loadSyncStatus();
      } else {
        setMessage(`❌ Upload failed: ${result.error}`);
      }
    } catch (error) {
      setMessage(`❌ Upload error: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSyncEntity = async (entityType) => {
    setIsLoading(true);
    setMessage('');
    try {
      const result = await window.api.sync.syncEntity(entityType);
      if (result.success) {
        setMessage(`✅ ${entityType}: pulled ${result.pulled}, pushed ${result.pushed}, conflicts ${result.conflicts}`);
      } else {
        setMessage(`❌ ${entityType} sync failed: ${result.error}`);
      }
    } catch (error) {
      setMessage(`❌ ${t('settings.sync.error')}: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="p-6 bg-white dark:bg-gray-800 rounded-lg shadow">
      <h2 className="text-2xl font-bold mb-6 text-gray-900 dark:text-white">{t('settings.sync.title')}</h2>
      
      {/* Connection Status */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-2 text-gray-800 dark:text-gray-200">{t('settings.sync.connectionStatus')}</h3>
        {syncStatus && (
          <div className="bg-gray-50 dark:bg-gray-700 p-4 rounded">
            <p className="text-gray-700 dark:text-gray-300 flex items-center gap-2">
              <strong>{t('settings.sync.deviceId')}:</strong> {syncStatus.deviceId}
              <button onClick={copyDeviceId} className="text-blue-600 dark:text-blue-300 underline text-xs">Copy</button>
            </p>
            <p className="text-gray-700 dark:text-gray-300">
              <strong>{t('settings.sync.configured')}:</strong> 
              <span className={syncStatus.isConfigured ? 'text-green-600' : 'text-red-600'}>
                {syncStatus.isConfigured ? ` ✅ ${t('common.yes')}` : ` ❌ ${t('common.no')}`}
              </span>
            </p>
            <p className="text-gray-700 dark:text-gray-300">
              <strong>{t('settings.sync.connected')}:</strong> 
              <span className={syncStatus.isConnected ? 'text-green-600' : 'text-red-600'}>
                {syncStatus.isConnected ? ` ✅ ${t('common.yes')}` : ` ❌ ${t('common.no')}`}
              </span>
            </p>
            <p className="text-gray-700 dark:text-gray-300">
              <strong>Last Connected:</strong> {syncStatus.lastConnectedAt ? new Date(syncStatus.lastConnectedAt).toLocaleString() : '-'}
            </p>
          </div>
        )}
      </div>

      {/* API Endpoint */}
      <div className="mb-6">
        <label className="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">
          {t('settings.sync.apiEndpoint')}
        </label>
        <input
          type="text"
          value={apiEndpoint}
          onChange={(e) => setApiEndpoint(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
          placeholder={t('settings.sync.apiEndpointPlaceholder')}
        />
        <div className="flex gap-2 mt-3">
          <button
            onClick={handleSaveEndpoint}
            disabled={isLoading}
            className="bg-indigo-600 hover:bg-indigo-700 text-white py-2 px-4 rounded disabled:opacity-50"
          >
            Save Endpoint
          </button>
          <button
            onClick={handleHealthCheck}
            disabled={isLoading}
            className="bg-gray-600 hover:bg-gray-700 text-white py-2 px-4 rounded disabled:opacity-50"
          >
            Health Check
          </button>
        </div>
      </div>

      {/* Manual API Key */}
      <div className="mb-6">
        <label className="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">API Key</label>
        <input
          type="password"
          value={apiKeyInput}
          onChange={(e) => setApiKeyInput(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
          placeholder="Paste API key from website"
        />
        <div className="flex gap-2 mt-3">
          <button
            onClick={handleSaveApiKey}
            disabled={isLoading}
            className="bg-purple-600 hover:bg-purple-700 text-white py-2 px-4 rounded disabled:opacity-50"
          >
            Save API Key
          </button>
          <button
            onClick={handleClearConfig}
            disabled={isLoading}
            className="bg-red-600 hover:bg-red-700 text-white py-2 px-4 rounded disabled:opacity-50"
          >
            Disconnect / Clear Key
          </button>
        </div>
      </div>

      {/* Actions */}
      <div className="space-y-3">
        <button
          onClick={handleRegisterDevice}
          disabled={isLoading}
          className="w-full bg-blue-500 text-white py-2 px-4 rounded hover:bg-blue-600 disabled:opacity-50 transition-colors"
        >
          {isLoading ? t('settings.sync.registering') : t('settings.sync.registerDevice')}
        </button>
        
        <button
          onClick={handleTestConnection}
          disabled={isLoading || !syncStatus?.isConfigured}
          className="w-full bg-green-500 text-white py-2 px-4 rounded hover:bg-green-600 disabled:opacity-50 transition-colors"
        >
          {isLoading ? t('settings.sync.testing') : t('settings.sync.testConnection')}
        </button>
      </div>

      {/* Data Sync Section */}
      {syncStatus?.isConfigured && (
        <div className="mt-8 border-t pt-6">
          <h3 className="text-lg font-semibold mb-4 text-gray-800 dark:text-gray-200">Data Synchronization</h3>
          
          <div className="space-y-3">
            <button
              onClick={handleSyncAll}
              disabled={isLoading}
              className="w-full bg-green-600 hover:bg-green-700 text-white py-2 px-4 rounded disabled:opacity-50"
            >
              {isLoading ? 'Syncing...' : 'Sync All Data'}
            </button>
            
            <button
              onClick={handleFullUpload}
              disabled={isLoading}
              className="w-full bg-orange-600 hover:bg-orange-700 text-white py-2 px-4 rounded disabled:opacity-50"
            >
              {isLoading ? 'Uploading...' : 'Upload Full Database (Initial Sync)'}
            </button>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                onClick={() => handleSyncEntity('customers')}
                disabled={isLoading}
                className="bg-blue-500 hover:bg-blue-600 text-white py-2 px-3 rounded disabled:opacity-50 text-sm"
              >
                Sync Customers
              </button>
              <button
                onClick={() => handleSyncEntity('trips')}
                disabled={isLoading}
                className="bg-blue-500 hover:bg-blue-600 text-white py-2 px-3 rounded disabled:opacity-50 text-sm"
              >
                Sync Trips
              </button>
            </div>
          </div>

          {/* Sync Results */}
          {syncResults && (
            <div className="mt-4 p-3 bg-blue-50 dark:bg-blue-900/20 rounded">
              <h4 className="font-medium text-blue-800 dark:text-blue-200 mb-2">Sync Results:</h4>
              <div className="text-sm space-y-1">
                {Object.entries(syncResults).map(([entity, result]) => (
                  <div key={entity} className="text-blue-700 dark:text-blue-300">
                    <strong>{entity}:</strong> {result.success ? 
                      `✅ pulled ${result.pulled || 0}, pushed ${result.pushed || 0}, conflicts ${result.conflicts || 0}` : 
                      `❌ ${result.error}`
                    }
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Message */}
      {message && (
        <div className="mt-4 p-3 bg-gray-100 dark:bg-gray-700 rounded text-gray-900 dark:text-white">
          {message}
        </div>
      )}
    </div>
  );
};

export default SyncSettings; 