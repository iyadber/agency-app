import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNotification } from '../../contexts/NotificationContext';

const UpdateNotification = () => {
  const { t } = useTranslation();
  const { success, error: showError } = useNotification();
  const [updateStatus, setUpdateStatus] = useState(null);
  const [updateInfo, setUpdateInfo] = useState(null);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [showNotification, setShowNotification] = useState(false);
  const [notificationType, setNotificationType] = useState(''); // 'available', 'downloading', 'ready'

  useEffect(() => {
    // Set up update listeners
    setupUpdateListeners();
    // Load initial update status
    loadUpdateStatus();

    return () => {
      // Clean up listeners
      window.api.updater.removeAllUpdateListeners();
    };
  }, []);

  const loadUpdateStatus = async () => {
    try {
      const response = await window.api.updater.getStatus();
      if (response.success) {
        setUpdateStatus(response.data);
        setDownloadProgress(response.data.downloadProgress || 0);
        
        // Show notification if update is available or ready
        if (response.data.isUpdateAvailable && !response.data.isUpdateDownloaded) {
          setNotificationType('available');
          setShowNotification(true);
        } else if (response.data.isUpdateDownloaded) {
          setNotificationType('ready');
          setShowNotification(true);
        }
      }
    } catch (error) {
      console.error('Error loading update status:', error);
    }
  };

  const setupUpdateListeners = () => {
    window.api.updater.onUpdateAvailable((info) => {
      setUpdateInfo(info);
      setNotificationType('available');
      setShowNotification(true);
    });

    window.api.updater.onDownloadProgress((progress) => {
      setDownloadProgress(Math.round(progress.percent));
      if (progress.percent > 0 && progress.percent < 100) {
        setNotificationType('downloading');
        setShowNotification(true);
      }
    });

    window.api.updater.onUpdateDownloaded((info) => {
      setDownloadProgress(100);
      setNotificationType('ready');
      setShowNotification(true);
      success(t('update.downloadComplete'));
    });

    window.api.updater.onError((error) => {
      showError(t('update.error') + ': ' + error);
      setShowNotification(false);
    });
  };

  const handleDownloadUpdate = async () => {
    try {
      const result = await window.api.updater.downloadUpdate();
      if (!result.success) {
        showError(result.error || t('update.downloadError'));
      }
    } catch (error) {
      console.error('Error downloading update:', error);
      showError(t('update.downloadError'));
    }
  };

  const handleInstallUpdate = async () => {
    try {
      await window.api.updater.quitAndInstall();
    } catch (error) {
      console.error('Error installing update:', error);
      showError(t('update.installError'));
    }
  };

  const handleDismiss = () => {
    setShowNotification(false);
  };

  const handleRemindLater = () => {
    setShowNotification(false);
    // Set a timeout to show the notification again in 1 hour
    setTimeout(() => {
      setShowNotification(true);
    }, 3600000); // 1 hour
  };

  if (!showNotification) {
    return null;
  }

  return (
    <div className="fixed top-4 right-4 z-50 max-w-sm w-full">
      <div className={`rounded-lg shadow-lg p-4 ${
        notificationType === 'available' ? 'bg-blue-50 border-l-4 border-blue-400' :
        notificationType === 'downloading' ? 'bg-yellow-50 border-l-4 border-yellow-400' :
        notificationType === 'ready' ? 'bg-green-50 border-l-4 border-green-400' :
        'bg-gray-50 border-l-4 border-gray-400'
      }`}>
        <div className="flex items-start">
          <div className="flex-shrink-0">
            {notificationType === 'available' && (
              <svg className="h-5 w-5 text-blue-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
              </svg>
            )}
            {notificationType === 'downloading' && (
              <svg className="h-5 w-5 text-yellow-400 animate-spin" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clipRule="evenodd" />
              </svg>
            )}
            {notificationType === 'ready' && (
              <svg className="h-5 w-5 text-green-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
            )}
          </div>
          
          <div className="ml-3 flex-1">
            <div className="flex items-center justify-between">
              <h3 className={`text-sm font-medium ${
                notificationType === 'available' ? 'text-blue-800' :
                notificationType === 'downloading' ? 'text-yellow-800' :
                notificationType === 'ready' ? 'text-green-800' :
                'text-gray-800'
              }`}>
                {notificationType === 'available' && t('update.updateAvailable')}
                {notificationType === 'downloading' && t('update.downloading')}
                {notificationType === 'ready' && t('update.readyToInstall')}
              </h3>
              
              <button
                onClick={handleDismiss}
                className="ml-2 flex-shrink-0 text-gray-400 hover:text-gray-600"
              >
                <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </button>
            </div>
            
            <div className={`mt-1 text-sm ${
              notificationType === 'available' ? 'text-blue-700' :
              notificationType === 'downloading' ? 'text-yellow-700' :
              notificationType === 'ready' ? 'text-green-700' :
              'text-gray-700'
            }`}>
              {notificationType === 'available' && updateInfo && (
                <p>{t('update.newVersionAvailable', { version: updateInfo.version })}</p>
              )}
              {notificationType === 'downloading' && (
                <div>
                  <p className="mb-2">{t('update.downloadingProgress', { progress: downloadProgress })}</p>
                  <div className="w-full bg-yellow-200 rounded-full h-2">
                    <div 
                      className="bg-yellow-600 h-2 rounded-full transition-all duration-300" 
                      style={{ width: `${downloadProgress}%` }}
                    ></div>
                  </div>
                </div>
              )}
              {notificationType === 'ready' && (
                <p>{t('update.readyToInstallDescription')}</p>
              )}
            </div>
            
            <div className="mt-3 flex space-x-2">
              {notificationType === 'available' && (
                <>
                  <button
                    onClick={handleDownloadUpdate}
                    className="inline-flex items-center px-3 py-1 border border-transparent text-xs font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                  >
                    {t('update.download')}
                  </button>
                  <button
                    onClick={handleRemindLater}
                    className="inline-flex items-center px-3 py-1 border border-gray-300 text-xs font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                  >
                    {t('update.remindLater')}
                  </button>
                </>
              )}
              
              {notificationType === 'ready' && (
                <>
                  <button
                    onClick={handleInstallUpdate}
                    className="inline-flex items-center px-3 py-1 border border-transparent text-xs font-medium rounded-md text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500"
                  >
                    {t('update.installNow')}
                  </button>
                  <button
                    onClick={handleRemindLater}
                    className="inline-flex items-center px-3 py-1 border border-gray-300 text-xs font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500"
                  >
                    {t('update.installLater')}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UpdateNotification;
