import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../contexts/ThemeContext';
import { useNotification } from '../../contexts/NotificationContext';
import SyncSettings from '../../components/settings/SyncSettings';

// Activation Status Component
const ActivationStatus = () => {
  const { t } = useTranslation();
  const { success, error: showError } = useNotification();
  const [licenseData, setLicenseData] = useState(null);
  const [isValid, setIsValid] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadLicenseStatus();
  }, []);

  const loadLicenseStatus = async () => {
    try {
      const data = await window.api.activation.loadLocal();
      setLicenseData(data);
      if (data) {
        const valid = await window.api.activation.isLicenseValid();
        setIsValid(valid);
      } else {
        setIsValid(false);
      }
    } catch (err) {
      console.error('Error loading license:', err);
    }
  };

  const handleDeactivate = async () => {
    if (!window.confirm(t('settings.deactivateLicense'))) {
      return;
    }

    setLoading(true);
    try {
      const result = await window.api.activation.deactivate('https://raffiq.site/');
      if (result.success) {
        success(t('settings.licenseDeactivated'));
        setLicenseData(null);
        setIsValid(false);
        // Force app restart to show activation screen
        setTimeout(() => {
          window.location.reload();
        }, 2000);
      } else {
        showError(result.error || t('settings.deactivateLicenseError'));
      }
    } catch (err) {
      console.error('Error deactivating license:', err);
      showError(t('settings.deactivateLicenseError'));
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    return new Date(dateStr).toLocaleString();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-medium text-gray-900 dark:text-white">
            {t('settings.currentLicense')}
          </h3>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {licenseData ? (
              isValid ? t('settings.activeLicenseFound') : t('settings.licenseExpired')
            ) : t('settings.noActiveLicense')}
          </p>
        </div>
        {licenseData && (
          <button
            onClick={handleDeactivate}
            disabled={loading}
            className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
          >
            {loading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2"></div>
                {t('settings.deactivating')}
              </>
            ) : (
              <>
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
                {t('settings.deactivateLicense')}
              </>
            )}
          </button>
        )}
      </div>

      {licenseData && (
        <div className="border-t border-gray-200 dark:border-gray-600 pt-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <span className="font-medium text-gray-700 dark:text-gray-300">{t('settings.licenseKey')}:</span>
              <p className="text-gray-900 dark:text-white font-mono text-xs break-all mt-1">
                {licenseData.key || 'N/A'}
              </p>
            </div>
            <div>
              <span className="font-medium text-gray-700 dark:text-gray-300">{t('settings.activatedAt')}:</span>
              <p className="text-gray-900 dark:text-white mt-1">
                {formatDate(licenseData.activatedAt)}
              </p>
            </div>
            {licenseData.serverResponse && (
              <>
                <div className="sm:col-span-2">
                  <span className="font-medium text-gray-700 dark:text-gray-300">{t('settings.serverResponse')}:</span>
                  <pre className="text-xs text-gray-600 dark:text-gray-400 mt-1 bg-gray-100 dark:bg-gray-800 p-2 rounded overflow-x-auto">
                    {JSON.stringify(licenseData.serverResponse, null, 2)}
                  </pre>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {!isValid && licenseData && (
        <div className="border-t border-gray-200 dark:border-gray-600 pt-4">
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
            <div className="flex items-start">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-red-800 dark:text-red-200">
                  {t('settings.licenseExpiredTitle')}
                </h3>
                <div className="mt-2 text-sm text-red-700 dark:text-red-300">
                  <p>{t('settings.licenseExpiredMessage')}</p>
                  <p className="mt-1">{t('settings.licenseExpiredAction')}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {!licenseData && (
        <div className="border-t border-gray-200 dark:border-gray-600 pt-4">
          <div className="text-center py-8">
            <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
            <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-white">{t('settings.noActiveLicenseTitle')}</h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {t('settings.noActiveLicenseMessage')}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

// Change Password Form Component
const ChangePasswordForm = () => {
  const { t } = useTranslation();
  const { success, error: showError } = useNotification();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      // Validation
      if (!currentPassword) {
        setError(t('auth.pleaseEnterYourPassword'));
        return;
      }
      if (!newPassword) {
        setError(t('auth.pleaseEnterPassword'));
        return;
      }
      if (newPassword.length < 6) {
        setError(t('auth.passwordTooShort'));
        return;
      }
      if (newPassword !== confirmPassword) {
        setError(t('auth.passwordsDoNotMatch'));
        return;
      }

      const result = await window.api.auth.changePassword(currentPassword, newPassword);
      if (result.success) {
        success(t('settings.passwordChanged'));
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      } else {
        setError(result.error || t('settings.passwordChangeError'));
      }
    } catch (error) {
      console.error('Error changing password:', error);
      setError(t('auth.authenticationError'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="current-password" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            {t('settings.currentPassword')}
          </label>
          <input
            type="password"
            id="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            placeholder="Enter your current password"
            disabled={isSubmitting}
          />
        </div>

        <div>
          <label htmlFor="new-password" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            {t('settings.newPassword')}
          </label>
          <input
            type="password"
            id="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            placeholder={t('auth.enterSecurePassword')}
            disabled={isSubmitting}
          />
        </div>

        <div>
          <label htmlFor="confirm-password" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            {t('settings.confirmPassword')}
          </label>
          <input
            type="password"
            id="confirm-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            placeholder={t('auth.confirmYourPassword')}
            disabled={isSubmitting}
          />
        </div>

        {error && (
          <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
            <p className="text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSubmitting || !currentPassword || !newPassword || !confirmPassword}
            className="bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <div className="flex items-center">
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2"></div>
                {t('auth.verifying')}
              </div>
            ) : (
              t('settings.changePassword')
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

const SettingsPage = () => {
  const { t, i18n } = useTranslation();
  const { theme, setTheme, primaryColor, setPrimaryColor, availableColors, fontFamily, setFontFamily, availableFontFamilies, fontSize, setFontSize, availableFontSizes } = useTheme();
  const { success, error: showError, warning } = useNotification();

  const [activeTab, setActiveTab] = useState('general');
  const [loading, setLoading] = useState(false);
  const [backupsList, setBackupsList] = useState([]);
  const [currencyFormat, setCurrencyFormat] = useState('DZD');
  const [dateFormat, setDateFormat] = useState('DD/MM/YYYY');
  const [startupPage, setStartupPage] = useState('home');
  const [databaseInfo, setDatabaseInfo] = useState(null);
  const [showManualRefresh, setShowManualRefresh] = useState(false);
  const [logoPath, setLogoPath] = useState(null);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [diagnosticData, setDiagnosticData] = useState(null);
  const [appVersion, setAppVersion] = useState('');

  // Load user preferences and backup list when component mounts
  useEffect(() => {
    loadUserPreferences();
    fetchBackupsList();
    fetchDatabaseInfo();
    loadLogoPath();
    fetchAppVersion();
  }, []);

  const fetchAppVersion = async () => {
    try {
      if (window.api?.app?.getVersion) {
        const ver = await window.api.app.getVersion();
        if (ver) setAppVersion(ver);
      }
    } catch (e) {
      console.error('Error fetching app version:', e);
    }
  };

  // Handle lock application
  const handleLockApplication = async () => {
    try {
      await window.api.auth.lock();
      success(t('settings.applicationLocked'));
    } catch (error) {
      console.error('Error locking application:', error);
      showError(t('settings.lockError'));
    }
  };

  // Load user preferences from electron-store
  const loadUserPreferences = async () => {
    try {
      const currency = await window.api.settings.getCurrencyFormat();
      const date = await window.api.settings.getDateFormat();
      const page = await window.api.settings.getStartupPage();

      setCurrencyFormat(currency);
      setDateFormat(date);
      setStartupPage(page);
    } catch (error) {
      console.error('Error loading user preferences:', error);
      showError(t('settings.loadError'));
    }
  };

  // Fetch the list of database backups
  const fetchBackupsList = async () => {
    try {
      const response = await window.api.database.getBackupsList();
      if (response.success) {
        setBackupsList(response.data || []);
      } else {
        showError(response.error || t('settings.backupsLoadError'));
      }
    } catch (error) {
      console.error('Error fetching backups list:', error);
      showError(t('settings.backupsLoadError'));
    }
  };

  // Fetch database information
  const fetchDatabaseInfo = async () => {
    try {
      const response = await window.api.database.getInfo();
      if (response.success) {
        setDatabaseInfo(response.data);
      } else {
        console.error('Error fetching database info:', response.error);
      }
    } catch (error) {
      console.error('Error fetching database info:', error);
    }
  };

  // Load logo path
  const loadLogoPath = async () => {
    try {
      const path = await window.api.settings.getLogoPath();
      setLogoPath(path);
    } catch (error) {
      console.error('Error loading logo path:', error);
    }
  };

  // Language change handler
  const handleLanguageChange = async (language) => {
    try {
      await window.api.settings.setLanguage(language);
      i18n.changeLanguage(language);
      // Show a success message
      success(t('settings.languageChanged'));
      // No longer reload the app
    } catch (error) {
      console.error('Error saving language setting:', error);
      showError(t('settings.saveError'));
    }
  };

  // Theme change handler
  const handleThemeChange = async (newTheme) => {
    setTheme(newTheme);
  };

  // Primary color change handler
  const handlePrimaryColorChange = async (newColor) => {
    setPrimaryColor(newColor);
  };

  // Font family change handler
  const handleFontFamilyChange = async (newFontFamily) => {
    setFontFamily(newFontFamily);
  };

  // Font size change handler
  const handleFontSizeChange = async (newFontSize) => {
    setFontSize(newFontSize);
  };

  // Currency format change handler
  const handleCurrencyFormatChange = async (format) => {
    setCurrencyFormat(format);
    try {
      await window.api.settings.setCurrencyFormat(format);
    } catch (error) {
      console.error('Error saving currency format setting:', error);
      showError(t('settings.saveError'));
    }
  };

  // Date format change handler
  const handleDateFormatChange = async (format) => {
    setDateFormat(format);
    try {
      await window.api.settings.setDateFormat(format);
    } catch (error) {
      console.error('Error saving date format setting:', error);
      showError(t('settings.saveError'));
    }
  };

  // Startup page change handler
  const handleStartupPageChange = async (page) => {
    setStartupPage(page);
    try {
      await window.api.settings.setStartupPage(page);
    } catch (error) {
      console.error('Error saving startup page setting:', error);
      showError(t('settings.saveError'));
    }
  };

  // Create database backup
  const handleBackupDatabase = async () => {
    setLoading(true);
    try {
      const response = await window.api.database.backup();
      if (response.success) {
        success(t('settings.backupSuccess'));
        // Refresh backups list and database info
        await fetchBackupsList();
        await fetchDatabaseInfo();
      } else {
        showError(response.error || t('settings.backupError'));
      }
    } catch (error) {
      console.error('Error creating database backup:', error);
      showError(t('settings.backupError'));
    } finally {
      setLoading(false);
    }
  };

  // Restore database from backup
  const handleRestoreDatabase = async (backupPath) => {
    const confirmMessage = t('settings.restoreConfirm');
    if (window.confirm(confirmMessage)) {
      setLoading(true);
      try {
        const response = await window.api.database.restore(backupPath);
        if (response.success) {
          success(t('settings.restoreSuccess') + ' ' + t('settings.restoreSuccessNote'));
          // Refresh database info
          await fetchDatabaseInfo();
          await fetchBackupsList();
          // Show manual refresh options in case automatic data refresh doesn't work
          setShowManualRefresh(true);
        } else {
          showError(response.error || t('settings.restoreError'));
        }
      } catch (error) {
        console.error('Error restoring database:', error);
        showError(t('settings.restoreError'));
      } finally {
        setLoading(false);
      }
    }
  };

  // Clear database
  const handleClearDatabase = async () => {
    // Double confirmation for this destructive action
    const firstConfirm = window.confirm(
      t('settings.clearDatabaseConfirm1')
    );

    if (!firstConfirm) return;

    const secondConfirm = window.confirm(
      t('settings.clearDatabaseConfirm2')
    );

    if (!secondConfirm) return;

    setLoading(true);
    try {
      const response = await window.api.database.clear();
      if (response.success) {
        success(t('settings.clearDatabaseSuccess'));
        // Refresh backups list to show the pre-clear backup
        await fetchBackupsList();
        await fetchDatabaseInfo();
        // Show manual refresh options in case user wants to refresh the interface
        setShowManualRefresh(true);
      } else {
        showError(response.error || t('settings.clearDatabaseError'));
      }
    } catch (error) {
      console.error('Error clearing database:', error);
      showError(t('settings.clearDatabaseGeneralError'));
    } finally {
      setLoading(false);
    }
  };

  // Export database to external file
  const handleExportDatabase = async () => {
    setLoading(true);
    try {
      const response = await window.api.database.export();
      if (response.success) {
        success(t('settings.exportDatabaseSuccess', { path: response.path, size: response.size }));
        // Refresh backups list to show the pre-export backup
        await fetchBackupsList();
      } else {
        if (response.message && response.message.includes('canceled')) {
          warning(t('settings.exportDatabaseCanceled'));
        } else {
          showError(response.error || t('settings.exportDatabaseError'));
        }
      }
    } catch (error) {
      console.error('Error exporting database:', error);
      showError(t('settings.exportDatabaseGeneralError'));
    } finally {
      setLoading(false);
    }
  };

  // Export complete database with Saudi Accounting data
  const handleExportCompleteDatabase = async () => {
    setLoading(true);
    try {
      // Collect localStorage data
      const localStorageData = {
        saudiAccountingCalculations: localStorage.getItem('saudiAccountingCalculations'),
        saudiAccountingLastVisaPrice: localStorage.getItem('saudiAccountingLastVisaPrice'),
        // Add any other localStorage items you want to include
      };

      const response = await window.api.database.exportWithLocalStorage(localStorageData);
      if (response.success) {
        success(t('settings.exportCompleteDatabaseSuccess', { path: response.path, size: response.size }));
        // Refresh backups list to show the pre-export backup
        await fetchBackupsList();
      } else {
        if (response.message && response.message.includes('canceled')) {
          warning(t('settings.exportDatabaseCanceled'));
        } else {
          showError(response.error || t('settings.exportDatabaseError'));
        }
      }
    } catch (error) {
      console.error('Error exporting complete database:', error);
      showError(t('settings.exportDatabaseGeneralError'));
    } finally {
      setLoading(false);
    }
  };

  // Import database from external file
  const handleImportDatabase = async () => {
    // Strong warning for this critical action
    const firstConfirm = window.confirm(
      t('settings.importDatabaseConfirm1')
    );

    if (!firstConfirm) return;

    const secondConfirm = window.confirm(
      t('settings.importDatabaseConfirm2')
    );

    if (!secondConfirm) return;

    setLoading(true);
    try {
      const response = await window.api.database.import();
      if (response.success) {
        const filename = response.importPath.split('/').pop().split('\\').pop();
        const counts = response.recordCounts;

        // Check if the imported database is empty
        const totalRecords = counts ? (counts.customers + counts.trips + counts.reservations + counts.payments + (counts.costs || 0)) : 0;

        let message = t('settings.importDatabaseSuccess', { filename });

        if (totalRecords === 0) {
          message += ' ' + t('settings.importDatabaseEmptyWarning') + ' ';
          setShowManualRefresh(true);
        } else {
          let recordParts = [];
          if (counts.customers > 0) recordParts.push(`${counts.customers} customers`);
          if (counts.trips > 0) recordParts.push(`${counts.trips} trips`);
          if (counts.reservations > 0) recordParts.push(`${counts.reservations} reservations`);
          if (counts.payments > 0) recordParts.push(`${counts.payments} payments`);
          if (counts.costs > 0) recordParts.push(`${counts.costs} costs`);
          if (counts.costPayments > 0) recordParts.push(`${counts.costPayments} cost payments`);
          if (counts.notifications > 0) recordParts.push(`${counts.notifications} notifications`);

          const recordSummary = `Imported: ${recordParts.join(', ')}`;
          message += ' ' + recordSummary + ' ';
        }

        message += t('settings.importDatabaseBackupNote');

        success(message);

        // Try automatic force reconnect first (without restarting)
        try {
          console.log('Attempting automatic force reconnect after import...');
          const reconnectResponse = await window.api.database.forceReconnect();
          if (reconnectResponse.success) {
            console.log('Automatic reconnect successful');
          }
        } catch (reconnectError) {
          console.warn('Automatic reconnect failed:', reconnectError);
        }

        // Refresh database info to verify the import
        await fetchDatabaseInfo();
        await fetchBackupsList();

        // Always show manual refresh options as backup
        setShowManualRefresh(true);
      } else {
        if (response.message && response.message.includes('canceled')) {
          warning(t('settings.importDatabaseCanceled'));
        } else {
          showError(response.error || t('settings.importDatabaseError'));
        }
      }
    } catch (error) {
      console.error('Error importing database:', error);
      showError(t('settings.importDatabaseGeneralError'));
    } finally {
      setLoading(false);
    }
  };

  // Import complete database with Saudi Accounting data
  const handleImportCompleteDatabase = async () => {
    // Strong warning for this critical action
    const firstConfirm = window.confirm(
      t('settings.importCompleteDatabaseConfirm1')
    );

    if (!firstConfirm) return;

    const secondConfirm = window.confirm(
      t('settings.importCompleteDatabaseConfirm2')
    );

    if (!secondConfirm) return;

    setLoading(true);
    try {
      const response = await window.api.database.importWithLocalStorage();
      if (response.success) {
        const filename = response.importPath.split('/').pop().split('\\').pop();

        let message = t('settings.importCompleteDatabaseSuccess', { filename });

        // Restore localStorage data if available
        if (response.localStorageData) {
          try {
            if (response.localStorageData.saudiAccountingCalculations) {
              localStorage.setItem('saudiAccountingCalculations', response.localStorageData.saudiAccountingCalculations);
            }
            if (response.localStorageData.saudiAccountingLastVisaPrice) {
              localStorage.setItem('saudiAccountingLastVisaPrice', response.localStorageData.saudiAccountingLastVisaPrice);
            }
            message += ' ' + t('settings.saudiAccountingDataRestored');
          } catch (localStorageError) {
            console.error('Error restoring localStorage data:', localStorageError);
            message += ' ' + t('settings.saudiAccountingDataRestoreError');
          }
        }

        message += ' ' + t('settings.importDatabaseBackupNote');

        success(message);

        // Try automatic force reconnect first (without restarting)
        try {
          console.log('Attempting automatic force reconnect after complete import...');
          const reconnectResponse = await window.api.database.forceReconnect();
          if (reconnectResponse.success) {
            console.log('Automatic reconnect successful');
          }
        } catch (reconnectError) {
          console.warn('Automatic reconnect failed:', reconnectError);
        }

        // Refresh database info to verify the import
        await fetchDatabaseInfo();
        await fetchBackupsList();

        // Always show manual refresh options as backup
        setShowManualRefresh(true);
      } else {
        if (response.message && response.message.includes('canceled')) {
          warning(t('settings.importDatabaseCanceled'));
        } else {
          showError(response.error || t('settings.importDatabaseError'));
        }
      }
    } catch (error) {
      console.error('Error importing complete database:', error);
      showError(t('settings.importDatabaseGeneralError'));
    } finally {
      setLoading(false);
    }
  };

  // Manual refresh after import
  const handleManualRefresh = async () => {
    setLoading(true);
    try {
      // Refresh all data
      await fetchDatabaseInfo();
      await fetchBackupsList();

      // Force reload the entire window
      window.location.reload();
    } catch (error) {
      console.error('Error during manual refresh:', error);
      showError(t('settings.manualRefreshError'));
    } finally {
      setLoading(false);
    }
  };

  // Database diagnostics
  const handleDiagnostics = async () => {
    setLoading(true);
    try {
      const response = await window.api.database.diagnose();
      if (response.success) {
        setDiagnosticData(response.data);
        setShowDiagnostics(true);
      } else {
        showError(t('settings.diagnosticsError') + ': ' + response.error);
      }
    } catch (error) {
      console.error('Error running diagnostics:', error);
      showError(t('settings.diagnosticsGeneralError'));
    } finally {
      setLoading(false);
    }
  };

  // Force database reconnect
  const handleForceReconnect = async () => {
    setLoading(true);
    try {
      const response = await window.api.database.forceReconnect();
      if (response.success) {
        success(t('settings.forceReconnectSuccess'));
        // Refresh everything
        await fetchDatabaseInfo();
        await fetchBackupsList();
        // Small delay then reload page to refresh all components
        setTimeout(() => {
          window.location.reload();
        }, 1000);
      } else {
        showError(t('settings.forceReconnectError') + ': ' + response.error);
      }
    } catch (error) {
      console.error('Error force reconnecting:', error);
      showError(t('settings.forceReconnectGeneralError'));
    } finally {
      setLoading(false);
    }
  };

  // Update system state
  const [updateStatus, setUpdateStatus] = useState(null);
  const [updateInfo, setUpdateInfo] = useState(null);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [isUpdating, setIsUpdating] = useState(false);
  // Hardcoded update config defaults
  const updateDefaults = {
    githubToken: '',
    githubOwner: 'iyadber',
    githubRepo: 'agency-app',
    updateAutoCheck: true,
    updateCheckInterval: 3600000,
    updateDownloadAuto: false,
  };

  const [githubToken, setGithubToken] = useState(updateDefaults.githubToken);
  const [githubOwner, setGithubOwner] = useState(updateDefaults.githubOwner);
  const [githubRepo, setGithubRepo] = useState(updateDefaults.githubRepo);
  const [connectionStatus, setConnectionStatus] = useState(null);
  const [releases, setReleases] = useState([]);

  // Load update status and GitHub settings
  useEffect(() => {
    loadUpdateStatus();
    setupUpdateListeners();
    loadGitHubSettings();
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
      }
    } catch (error) {
      console.error('Error loading update status:', error);
    }
  };

  const loadGitHubSettings = () => {
    // Load from localStorage or hardcoded defaults
    const savedOwner = localStorage.getItem('githubOwner') || updateDefaults.githubOwner;
    const savedRepo = localStorage.getItem('githubRepo') || updateDefaults.githubRepo;
    setGithubOwner(savedOwner);
    setGithubRepo(savedRepo);
  };

  const setupUpdateListeners = () => {
    window.api.updater.onCheckingForUpdate(() => {
      console.log('🔍 UI: Checking for update started');
      setIsUpdating(true);
      setLoading(true);
    });

    window.api.updater.onUpdateAvailable((info) => {
      console.log('✅ UI: Update available!', {
        version: info.version,
        files: info.files,
        releaseDate: info.releaseDate
      });
      setIsUpdating(false);
      setLoading(false);
      setUpdateInfo(info);
      success(t('settings.updateAvailable', { version: info.version }));
    });

    window.api.updater.onUpdateNotAvailable(() => {
      console.log('ℹ️ UI: No update available');
      setIsUpdating(false);
      setLoading(false);
      success(t('settings.updateNotAvailable'));
    });

    window.api.updater.onDownloadStarted(() => {
      console.log('⬇️ UI: Download started - showing progress bar');
      setDownloadProgress(0);
      setLoading(false); // Stop the generic loading indicator
    });

    window.api.updater.onDownloadProgress((progress) => {
      const progressPercent = Math.round(progress.percent || 0);
      console.log(`⬇️ UI: Download progress: ${progressPercent}%`, {
        percent: progressPercent,
        bytesPerSecond: progress.bytesPerSecond,
        total: progress.total,
        transferred: progress.transferred,
        speedMBps: progress.bytesPerSecond ? (progress.bytesPerSecond / (1024 * 1024)).toFixed(2) : 'N/A'
      });
      setDownloadProgress(progressPercent);
      setLoading(false); // Stop the generic loading indicator once progress starts
    });

    window.api.updater.onUpdateDownloaded((info) => {
      console.log('🎉 UI: Update downloaded successfully!', info);
      setIsUpdating(false);
      setLoading(false);
      setDownloadProgress(100);
      success(t('settings.updateDownloaded'));
      // Ask user if they want to restart now
      if (window.confirm(t('settings.restartToApplyUpdate'))) {
        handleInstallUpdate();
      }
    });

    window.api.updater.onError((error) => {
      console.error('❌ UI: Update error received:', {
        error,
        type: typeof error,
        message: error?.message,
        stack: error?.stack,
        userMessage: error?.userMessage
      });
      setIsUpdating(false);
      setLoading(false);
      setDownloadProgress(0); // Reset progress on error
      // Handle different error formats
      let errorMessage = t('settings.updateError');
      if (typeof error === 'string') {
        errorMessage = error;
      } else if (error && typeof error === 'object') {
        if (error.userMessage) {
          errorMessage = error.userMessage;
        } else if (error.message) {
          errorMessage = error.message;
        } else if (error.error) {
          errorMessage = error.error;
        } else {
          errorMessage = JSON.stringify(error);
        }
      }
      showError(errorMessage);
    });
  };

  // Check for updates
  const handleCheckForUpdates = async () => {
    console.log('🔍 UI: Starting check for updates...');
    setLoading(true);
    setIsUpdating(true);
    setDownloadProgress(0); // Reset progress
    try {
      console.log('🔍 UI: Calling updater API...');
      const result = await window.api.updater.checkForUpdates();
      console.log('🔍 UI: Updater API result:', result);

      if (!result.success) {
        console.error('❌ UI: Check for updates failed:', result);
        setIsUpdating(false);
        setLoading(false);
        // Handle different error formats
        let errorMessage = result.error || t('settings.updateCheckError');
        if (typeof result.error === 'object') {
          errorMessage = result.error.userMessage || result.error.message || result.error.error || JSON.stringify(result.error);
        }
        showError(errorMessage);
      }
    } catch (error) {
      console.error('❌ UI: Exception during check for updates:', error);
      setIsUpdating(false);
      setLoading(false);
      showError(t('settings.updateCheckError'));
    }
  };

  // Download update
  const handleDownloadUpdate = async () => {
    console.log('⬇️ UI: Starting download process...');
    setLoading(true);
    setDownloadProgress(0); // Reset progress to 0

    try {
      console.log('⬇️ UI: Calling download API...');
      const result = await window.api.updater.downloadUpdate();
      console.log('⬇️ UI: Download API result:', result);

      if (!result.success) {
        console.error('❌ UI: Download failed:', result);
        setLoading(false);
        setDownloadProgress(0); // Reset on error
        // Handle different error formats
        let errorMessage = result.error || t('settings.updateDownloadError');
        if (typeof result.error === 'object') {
          errorMessage = result.error.userMessage || result.error.message || result.error.error || JSON.stringify(result.error);
        }
        showError(errorMessage);
      } else {
        console.log('✅ UI: Download API call successful, waiting for progress events...');
      }
    } catch (error) {
      console.error('❌ UI: Exception during download:', error);
      setLoading(false);
      setDownloadProgress(0); // Reset on error
      showError(t('settings.updateDownloadError'));
    }
  };

  // Install update and restart
  const handleInstallUpdate = async () => {
    try {
      await window.api.updater.quitAndInstall();
    } catch (error) {
      console.error('Error installing update:', error);
      showError(t('settings.updateInstallError'));
    }
  };

  // Set GitHub token
  const handleSetGitHubToken = async () => {
    if (!githubToken.trim()) {
      showError(t('settings.tokenRequired'));
      return;
    }

    setLoading(true);
    try {
      const result = await window.api.updater.setGitHubToken(githubToken.trim());
      if (result.success) {
        success(t('settings.tokenSaved'));
        setGithubToken(''); // Clear the input for security
        // Test the connection
        await handleTestGitHubConnection();
      } else {
        showError(result.error || t('settings.tokenSaveError'));
      }
    } catch (error) {
      console.error('Error setting GitHub token:', error);
      showError(t('settings.tokenSaveError'));
    } finally {
      setLoading(false);
    }
  };

  // Set repository information
  const handleSetRepository = async () => {
    if (!githubOwner.trim() || !githubRepo.trim()) {
      showError(t('settings.repositoryInfoRequired'));
      return;
    }

    setLoading(true);
    try {
      const result = await window.api.updater.setRepository(githubOwner.trim(), githubRepo.trim());
      if (result.success) {
        // Save to localStorage
        localStorage.setItem('githubOwner', githubOwner.trim());
        localStorage.setItem('githubRepo', githubRepo.trim());
        success(t('settings.repositoryInfoSaved'));
      } else {
        showError(result.error || t('settings.repositoryInfoSaveError'));
      }
    } catch (error) {
      console.error('Error setting repository info:', error);
      showError(t('settings.repositoryInfoSaveError'));
    } finally {
      setLoading(false);
    }
  };

  // Test GitHub connection
  const handleTestGitHubConnection = async () => {
    setLoading(true);
    try {
      const result = await window.api.github.testConnection();
      if (result.success) {
        setConnectionStatus('success');
        success(t('settings.connectionTestSuccess'));
      } else {
        // On error, fallback to hardcoded defaults
        setGithubToken(updateDefaults.githubToken);
        setGithubOwner(updateDefaults.githubOwner);
        setGithubRepo(updateDefaults.githubRepo);
        setConnectionStatus('error');
        showError(result.error || t('settings.connectionTestError'));
      }
    } catch (error) {
      // On error, fallback to hardcoded defaults
      setGithubToken(updateDefaults.githubToken);
      setGithubOwner(updateDefaults.githubOwner);
      setGithubRepo(updateDefaults.githubRepo);
      setConnectionStatus('error');
      console.error('Error testing GitHub connection:', error);
      showError(t('settings.connectionTestError'));
    } finally {
      setLoading(false);
    }
  };

  // Get latest release info
  const handleGetLatestRelease = async () => {
    setLoading(true);
    try {
      const result = await window.api.github.getLatestRelease();
      if (result.success && result.release) {
        setUpdateInfo(result.release);
        if (result.release.isNewer) {
          success(t('settings.newerVersionFound', { version: result.release.version }));
        } else {
          success(t('settings.currentVersionLatest'));
        }
      } else {
        showError(result.error || t('settings.releaseInfoError'));
      }
    } catch (error) {
      console.error('Error getting release info:', error);
      showError(t('settings.releaseInfoError'));
    } finally {
      setLoading(false);
    }
  };

  // Get all releases
  const handleGetAllReleases = async () => {
    setLoading(true);
    try {
      const result = await window.api.github.getAllReleases({ page: 1, perPage: 5 });
      if (result.success) {
        setReleases(result.releases || []);
        success(t('settings.releasesLoaded', { count: result.releases?.length || 0 }));
      } else {
        showError(result.error || t('settings.releasesLoadError'));
      }
    } catch (error) {
      console.error('Error getting releases:', error);
      showError(t('settings.releasesLoadError'));
    } finally {
      setLoading(false);
    }
  };

  // Format date
  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleString();
  };

  // Format file size
  const formatSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="space-y-4 sm:space-y-6 animate-fade-in p-2 sm:p-0">
      {/* Page header with gradient background */}
      <div className="flex flex-col items-start justify-between bg-gradient-to-r from-gray-600 to-gray-800 text-white p-3 sm:p-4 md:p-6 rounded-lg sm:rounded-xl shadow-lg">
        <div className="w-full">
          <h1 className="text-xl sm:text-2xl font-bold mb-1 sm:mb-2">
            {t('nav.settings')}
          </h1>
          <p className="text-gray-100 text-sm sm:text-base">
            {t('settings.description')}
          </p>
        </div>
      </div>

      {/* Settings tabs */}
      <div className="bg-white dark:bg-gray-800 rounded-lg sm:rounded-xl shadow-md overflow-hidden mx-2 sm:mx-0">
        <div className="border-b border-gray-200 dark:border-gray-700">
          <nav className="flex -mb-px overflow-x-auto">
            <button
              className={`py-3 sm:py-4 px-4 sm:px-6 border-b-2 font-medium text-sm focus:outline-none whitespace-nowrap ${activeTab === 'general'
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200'
                }`}
              onClick={() => setActiveTab('general')}
            >
              {t('settings.general')}
            </button>
            <button
              className={`py-3 sm:py-4 px-4 sm:px-6 border-b-2 font-medium text-sm focus:outline-none whitespace-nowrap ${activeTab === 'security'
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200'
                }`}
              onClick={() => setActiveTab('security')}
            >
              {t('settings.security')}
            </button>
            <button
              className={`py-3 sm:py-4 px-4 sm:px-6 border-b-2 font-medium text-sm focus:outline-none whitespace-nowrap ${activeTab === 'database'
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200'
                }`}
              onClick={() => setActiveTab('database')}
            >
              {t('settings.database')}
            </button>
            <button
              className={`py-3 sm:py-4 px-4 sm:px-6 border-b-2 font-medium text-sm focus:outline-none whitespace-nowrap ${activeTab === 'sync'
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200'
                }`}
              onClick={() => setActiveTab('sync')}
            >
              {t('settings.sync.title')}
            </button>
            <button
              className={`py-3 sm:py-4 px-4 sm:px-6 border-b-2 font-medium text-sm focus:outline-none whitespace-nowrap ${activeTab === 'activation'
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200'
                }`}
              onClick={() => setActiveTab('activation')}
            >
              {t('settings.activation')}
            </button>
            <button
              className={`py-3 sm:py-4 px-4 sm:px-6 border-b-2 font-medium text-sm focus:outline-none whitespace-nowrap ${activeTab === 'updates'
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200'
                }`}
              onClick={() => setActiveTab('updates')}
            >
              {t('settings.updates')}
            </button>
            <button
              className={`py-3 sm:py-4 px-4 sm:px-6 border-b-2 font-medium text-sm focus:outline-none whitespace-nowrap ${activeTab === 'about'
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200'
                }`}
              onClick={() => setActiveTab('about')}
            >
              {t('settings.about')}
            </button>
          </nav>
        </div>

        <div className="p-4 sm:p-6">
          {/* General Settings */}
          {activeTab === 'general' && (
            <div className="space-y-6 sm:space-y-8">
              <div>
                <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
                  {t('settings.language')}
                </h2>
                <div className="flex flex-wrap gap-2 sm:gap-4">
                  <button
                    className={`px-3 sm:px-4 py-2 rounded-md text-sm sm:text-base min-h-[40px] ${i18n.language === 'en'
                        ? 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-200'
                        : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                      }`}
                    onClick={() => handleLanguageChange('en')}
                  >
                    English
                  </button>
                  <button
                    className={`px-3 sm:px-4 py-2 rounded-md text-sm sm:text-base min-h-[40px] ${i18n.language === 'ar'
                        ? 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-200'
                        : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                      }`}
                    onClick={() => handleLanguageChange('ar')}
                  >
                    العربية
                  </button>
                  <button
                    className={`px-3 sm:px-4 py-2 rounded-md text-sm sm:text-base min-h-[40px] ${i18n.language === 'fr'
                        ? 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-200'
                        : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                      }`}
                    onClick={() => handleLanguageChange('fr')}
                  >
                    Français
                  </button>
                </div>
              </div>

              <div>
                <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
                  {t('settings.theme')}
                </h2>
                <div className="flex flex-wrap gap-2 sm:gap-4">
                  <button
                    className={`px-3 sm:px-4 py-2 rounded-md text-sm sm:text-base min-h-[40px] ${theme === 'light'
                        ? 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-200'
                        : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                      }`}
                    onClick={() => handleThemeChange('light')}
                  >
                    {t('app.theme.light')}
                  </button>
                  <button
                    className={`px-3 sm:px-4 py-2 rounded-md text-sm sm:text-base min-h-[40px] ${theme === 'dark'
                        ? 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-200'
                        : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                      }`}
                    onClick={() => handleThemeChange('dark')}
                  >
                    {t('app.theme.dark')}
                  </button>
                </div>
              </div>

              <div>
                <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
                  {t('settings.primaryColor')}
                </h2>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-3 sm:gap-4">
                  {availableColors.map((color) => (
                    <button
                      key={color.id}
                      className={`p-2 rounded-md flex flex-col items-center justify-center transition-all duration-200 ${primaryColor === color.id
                          ? 'ring-2 ring-offset-2 dark:ring-offset-gray-800 ring-primary-500'
                          : 'hover:bg-gray-50 dark:hover:bg-gray-700'
                        }`}
                      onClick={() => handlePrimaryColorChange(color.id)}
                    >
                      <div
                        className="w-8 h-8 sm:w-10 sm:h-10 rounded-full mb-1 sm:mb-2"
                        style={{
                          backgroundColor: color.id === 'blue' ? '#0ea5e9' :
                            color.id === 'green' ? '#22c55e' :
                              color.id === 'purple' ? '#a855f7' :
                                color.id === 'orange' ? '#f97316' :
                                  color.id === 'red' ? '#ef4444' : '#0ea5e9'
                        }}
                      />
                      <span className="text-xs sm:text-sm text-gray-700 dark:text-gray-300">{color.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
                  {t('settings.fontSettings')}
                </h2>

                {/* Font Family */}
                <div className="mb-4">
                  <label htmlFor="font-family" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    {t('settings.fontFamily')}
                  </label>
                  <select
                    id="font-family"
                    value={fontFamily}
                    onChange={(e) => handleFontFamilyChange(e.target.value)}
                    className="mt-1 block w-full pl-3 pr-10 py-2.5 text-sm sm:text-base border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 rounded-md dark:bg-gray-700 dark:border-gray-600 dark:text-white min-h-[44px]"
                  >
                    {availableFontFamilies.map((font) => (
                      <option key={font.id} value={font.id}>
                        {t(`settings.fontFamilyOptions.${font.id}`)}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Font Size */}
                <div className="mb-4">
                  <label htmlFor="font-size" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    {t('settings.fontSize')}
                  </label>
                  <select
                    id="font-size"
                    value={fontSize}
                    onChange={(e) => handleFontSizeChange(e.target.value)}
                    className="mt-1 block w-full pl-3 pr-10 py-2.5 text-sm sm:text-base border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 rounded-md dark:bg-gray-700 dark:border-gray-600 dark:text-white min-h-[44px]"
                  >
                    {availableFontSizes.map((size) => (
                      <option key={size.id} value={size.id}>
                        {t(`settings.fontSizeOptions.${size.id}`)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
                  Application Logo
                </h2>
                <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center">
                      <div className="h-12 w-12 rounded-xl flex items-center justify-center text-white non-draggable overflow-hidden mr-4">
                        <img
                          src={logoPath || '../../assets/logo.png'}
                          alt="Current Logo"
                          className="h-8 w-8 object-cover"
                          onError={(e) => {
                            e.target.style.display = 'none';
                            e.target.parentElement.innerHTML += '<span class="text-lg font-bold">A</span>';
                          }}
                        />
                      </div>
                      <div>
                        <h3 className="text-sm font-medium text-gray-900 dark:text-white">
                          Current Logo
                        </h3>
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                          Upload a custom logo to personalize your application
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-200 flex items-center"
                        onClick={async () => {
                          try {
                            setLoading(true);
                            const result = await window.api.settings.uploadLogo();
                            if (result.success) {
                              success('Logo uploaded successfully');
                              await loadLogoPath(); // Reload logo path
                              // Force reload to update the logo in layout
                              setTimeout(() => {
                                window.location.reload();
                              }, 1000);
                            } else {
                              showError(result.error || 'Failed to upload logo');
                            }
                          } catch (error) {
                            console.error('Error uploading logo:', error);
                            showError('Failed to upload logo');
                          } finally {
                            setLoading(false);
                          }
                        }}
                        disabled={loading}
                      >
                        {loading ? (
                          <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2"></div>
                        ) : (
                          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10" />
                          </svg>
                        )}
                        Upload Logo
                      </button>
                      <button
                        className="bg-gray-600 hover:bg-gray-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-200 flex items-center"
                        onClick={async () => {
                          if (window.confirm('Are you sure you want to reset the logo to default?')) {
                            try {
                              setLoading(true);
                              const result = await window.api.settings.resetLogo();
                              if (result.success) {
                                success('Logo reset to default');
                                // Force reload to update the logo
                                setTimeout(() => {
                                  window.location.reload();
                                }, 1000);
                              } else {
                                showError(result.error || 'Failed to reset logo');
                              }
                            } catch (error) {
                              console.error('Error resetting logo:', error);
                              showError('Failed to reset logo');
                            } finally {
                              setLoading(false);
                            }
                          }
                        }}
                        disabled={loading}
                      >
                        {loading ? (
                          <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2"></div>
                        ) : (
                          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                          </svg>
                        )}
                        Reset to Default
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
                <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
                  {t('settings.preferences')}
                </h2>

                {/* Currency Format */}
                <div className="mb-4">
                  <label htmlFor="currency-format" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    {t('settings.currencyFormat')}
                  </label>
                  <select
                    id="currency-format"
                    value={currencyFormat}
                    onChange={(e) => handleCurrencyFormatChange(e.target.value)}
                    className="mt-1 block w-full pl-3 pr-10 py-2.5 text-sm sm:text-base border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 rounded-md dark:bg-gray-700 dark:border-gray-600 dark:text-white min-h-[44px]"
                  >
                    <option value="DZD">{t('settings.currencyOptions.DZD')}</option>
                    <option value="USD">{t('settings.currencyOptions.USD')}</option>
                    <option value="EUR">{t('settings.currencyOptions.EUR')}</option>
                  </select>
                </div>

                {/* Date Format */}
                <div className="mb-4">
                  <label htmlFor="date-format" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    {t('settings.dateFormat')}
                  </label>
                  <select
                    id="date-format"
                    value={dateFormat}
                    onChange={(e) => handleDateFormatChange(e.target.value)}
                    className="mt-1 block w-full pl-3 pr-10 py-2.5 text-sm sm:text-base border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 rounded-md dark:bg-gray-700 dark:border-gray-600 dark:text-white min-h-[44px]"
                  >
                    <option value="DD/MM/YYYY">{t('settings.dateOptions.DD/MM/YYYY')}</option>
                    <option value="MM/DD/YYYY">{t('settings.dateOptions.MM/DD/YYYY')}</option>
                    <option value="YYYY-MM-DD">{t('settings.dateOptions.YYYY-MM-DD')}</option>
                  </select>
                </div>

                {/* Startup Page */}
                <div className="mb-4">
                  <label htmlFor="startup-page" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    {t('settings.startupPage')}
                  </label>
                  <select
                    id="startup-page"
                    value={startupPage}
                    onChange={(e) => handleStartupPageChange(e.target.value)}
                    className="mt-1 block w-full pl-3 pr-10 py-2.5 text-sm sm:text-base border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 rounded-md dark:bg-gray-700 dark:border-gray-600 dark:text-white min-h-[44px]"
                  >
                    <option value="home">{t('settings.pageOptions.home')}</option>
                    <option value="customers">{t('settings.pageOptions.customers')}</option>
                    <option value="trips">{t('settings.pageOptions.trips')}</option>
                    <option value="reservations">{t('settings.pageOptions.reservations')}</option>
                    <option value="payments">{t('settings.pageOptions.payments')}</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Security Settings */}
          {activeTab === 'security' && (
            <div className="space-y-6 sm:space-y-8">
              {/* Change Password Section */}
              <div>
                <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
                  {t('settings.changePassword')}
                </h2>
                <ChangePasswordForm />
              </div>

              {/* Lock Application Section */}
              <div>
                <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
                  {t('settings.applicationSecurity')}
                </h2>
                <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-medium text-gray-900 dark:text-white">
                        {t('settings.lockApplication')}
                      </h3>
                      <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                        {t('settings.lockApplicationDescription')}
                      </p>
                    </div>
                    <button
                      onClick={handleLockApplication}
                      className="bg-yellow-600 hover:bg-yellow-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-200 flex items-center"
                    >
                      <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                      </svg>
                      {t('settings.lockNow')}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Database Settings */}
          {activeTab === 'database' && (
            <div className="space-y-6 sm:space-y-8">
              {/* Database Information */}
              {databaseInfo && (
                <div>
                  <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
                    {t('settings.databaseInformation')}
                  </h2>
                  <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="font-medium text-gray-700 dark:text-gray-300">{t('settings.status')}:</span>
                        <span className={`ml-2 ${databaseInfo.exists ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                          {databaseInfo.exists ? t('settings.active') : t('settings.notFound')}
                        </span>
                      </div>
                      <div>
                        <span className="font-medium text-gray-700 dark:text-gray-300">{t('settings.size')}:</span>
                        <span className="ml-2 text-gray-900 dark:text-white">{databaseInfo.size} KB</span>
                      </div>
                      <div className="sm:col-span-2">
                        <span className="font-medium text-gray-700 dark:text-gray-300">{t('settings.path')}:</span>
                        <span className="ml-2 text-gray-900 dark:text-white break-all text-sm">{databaseInfo.path}</span>
                      </div>
                      {databaseInfo.exists && databaseInfo.recordCounts && (
                        <div className="sm:col-span-2">
                          <span className="font-medium text-gray-700 dark:text-gray-300">{t('settings.records')}:</span>
                          <div className="ml-2 flex flex-wrap gap-4 mt-1">
                            <span className="text-gray-900 dark:text-white">{t('nav.customers')}: {databaseInfo.recordCounts.customers || 0}</span>
                            <span className="text-gray-900 dark:text-white">{t('nav.trips')}: {databaseInfo.recordCounts.trips || 0}</span>
                            <span className="text-gray-900 dark:text-white">{t('nav.reservations')}: {databaseInfo.recordCounts.reservations || 0}</span>
                            <span className="text-gray-900 dark:text-white">{t('nav.payments')}: {databaseInfo.recordCounts.payments || 0}</span>
                            <span className="text-gray-900 dark:text-white">{t('nav.costs')}: {databaseInfo.recordCounts.costs || 0}</span>
                            {databaseInfo.recordCounts.costPayments !== undefined && (
                              <span className="text-gray-900 dark:text-white">{t('nav.cost-payments')}: {databaseInfo.recordCounts.costPayments || 0}</span>
                            )}
                            {databaseInfo.recordCounts.notifications !== undefined && (
                              <span className="text-gray-900 dark:text-white">{t('nav.notifications')}: {databaseInfo.recordCounts.notifications || 0}</span>
                            )}
                          </div>
                        </div>
                      )}
                      <div className="sm:col-span-2 border-t pt-3">
                        <span className="font-medium text-gray-700 dark:text-gray-300">Saudi Accounting Data:</span>
                        <div className="ml-2 flex flex-wrap gap-4 mt-1">
                          <span className="text-gray-900 dark:text-white">
                            Calculations: {(() => {
                              try {
                                const calculations = localStorage.getItem('saudiAccountingCalculations');
                                return calculations ? JSON.parse(calculations).length : 0;
                              } catch {
                                return 0;
                              }
                            })()}
                          </span>
                          <span className="text-gray-900 dark:text-white">
                            Last Visa Price: {localStorage.getItem('saudiAccountingLastVisaPrice') ? 'Set' : 'Not Set'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Manual Refresh Section - appears after import if needed */}
              {showManualRefresh && (
                <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
                  <div className="flex items-start">
                    <div className="flex-shrink-0">
                      <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 10a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <div className="ml-3 flex-1">
                      <h3 className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
                        {t('settings.manualRefreshOptions')}
                      </h3>
                      <div className="mt-1 text-xs sm:text-sm text-yellow-700 dark:text-yellow-300">
                        <p>{t('settings.manualRefreshOptionsDescription')}</p>
                        <ul className="list-disc list-inside mt-1 space-y-1">
                          <li><strong>{t('settings.forceReconnect')}:</strong> {t('settings.forceReconnectDescription')}</li>
                          <li><strong>{t('settings.manualRefreshData')}:</strong> {t('settings.manualRefreshDescription')}</li>
                        </ul>
                      </div>
                      <div className="mt-3">
                        <button
                          className="bg-yellow-600 hover:bg-yellow-700 text-white py-2 px-3 rounded-md focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed text-sm mr-2"
                          onClick={handleManualRefresh}
                          disabled={loading}
                        >
                          {loading ? t('settings.refreshing') : t('settings.manualRefreshData')}
                        </button>
                        <button
                          className="bg-blue-600 hover:bg-blue-700 text-white py-2 px-3 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed text-sm mr-2"
                          onClick={handleForceReconnect}
                          disabled={loading}
                        >
                          {loading ? t('settings.reconnecting') : t('settings.forceReconnect')}
                        </button>
                        <button
                          className="text-yellow-700 dark:text-yellow-300 hover:text-yellow-800 dark:hover:text-yellow-200 text-sm underline"
                          onClick={() => setShowManualRefresh(false)}
                        >
                          {t('settings.hide')}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Export & Import Section */}
              <div>
                <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
                  {t('settings.exportImportDatabase')}
                </h2>
                <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4 mb-4">
                  <div className="flex items-start">
                    <div className="flex-shrink-0">
                      <svg className="h-5 w-5 text-blue-400" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <div className="ml-3">
                      <h3 className="text-sm font-medium text-blue-800 dark:text-blue-200">
                        {t('settings.professionalDatabaseTitle')}
                      </h3>
                      <div className="mt-1 text-xs sm:text-sm text-blue-700 dark:text-blue-300">
                        <p><strong>Database Only:</strong> {t('settings.exportDescription')}</p>
                        <p><strong>Complete Backup:</strong> Database + Saudi Accounting calculations</p>
                        <p><strong>Import:</strong> {t('settings.importDescription')}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Database-only Export/Import */}
                <div className="mb-4">
                  <h3 className="text-md font-medium text-gray-800 dark:text-gray-200 mb-2">
                    Database Only (Legacy)
                  </h3>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <button
                      className="bg-green-600 hover:bg-green-700 text-white py-2.5 px-4 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px] text-sm sm:text-base flex items-center justify-center gap-2"
                      onClick={handleExportDatabase}
                      disabled={loading}
                    >
                      {loading ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white"></div>
                          {t('settings.processing')}
                        </>
                      ) : (
                        <>
                          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10" />
                          </svg>
                          Export Database Only
                        </>
                      )}
                    </button>
                    <button
                      className="bg-orange-600 hover:bg-orange-700 text-white py-2.5 px-4 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px] text-sm sm:text-base flex items-center justify-center gap-2"
                      onClick={handleImportDatabase}
                      disabled={loading}
                    >
                      {loading ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white"></div>
                          {t('settings.processing')}
                        </>
                      ) : (
                        <>
                          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                          </svg>
                          Import Database Only
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Complete Backup Export/Import */}
                <div className="bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-lg p-4 mb-4">
                  <div className="flex items-start">
                    <div className="flex-shrink-0">
                      <svg className="h-5 w-5 text-purple-400" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M3 4a1 1 0 011-1h12a1 1 0 011 1v2a1 1 0 01-1 1H4a1 1 0 01-1-1V4zm0 4a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H4a1 1 0 01-1-1V8zm8 0a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1h-6a1 1 0 01-1-1V8z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <div className="ml-3">
                      <h3 className="text-sm font-medium text-purple-800 dark:text-purple-200">
                        Complete Backup (Recommended)
                      </h3>
                      <div className="mt-1 text-xs sm:text-sm text-purple-700 dark:text-purple-300">
                        <p><strong>Includes:</strong> Database + Saudi Accounting calculations + settings</p>
                        <p><strong>Format:</strong> JSON file with all application data</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-md font-medium text-gray-800 dark:text-gray-200 mb-2">
                    Complete Backup (Database + Saudi Accounting)
                  </h3>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <button
                      className="bg-purple-600 hover:bg-purple-700 text-white py-2.5 px-4 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px] text-sm sm:text-base flex items-center justify-center gap-2"
                      onClick={handleExportCompleteDatabase}
                      disabled={loading}
                    >
                      {loading ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white"></div>
                          {t('settings.processing')}
                        </>
                      ) : (
                        <>
                          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10" />
                          </svg>
                          Export Complete Backup
                        </>
                      )}
                    </button>
                    <button
                      className="bg-indigo-600 hover:bg-indigo-700 text-white py-2.5 px-4 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px] text-sm sm:text-base flex items-center justify-center gap-2"
                      onClick={handleImportCompleteDatabase}
                      disabled={loading}
                    >
                      {loading ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white"></div>
                          {t('settings.processing')}
                        </>
                      ) : (
                        <>
                          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                          </svg>
                          Import Complete Backup
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Internal Backup Section */}
              <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
                <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
                  {t('settings.internalBackupRestore')}
                </h2>
                <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 mb-4">
                  <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">
                    {t('settings.internalBackupDescription')}
                  </p>
                </div>
                <button
                  className="bg-blue-600 hover:bg-blue-700 text-white py-2.5 px-4 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px] text-sm sm:text-base"
                  onClick={handleBackupDatabase}
                  disabled={loading}
                >
                  {loading ? t('common.loading') : t('settings.createInternalBackup')}
                </button>
              </div>

              <div>
                <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
                  {t('settings.restoreFromInternalBackup')}
                </h2>
                <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                  <h3 className="font-medium mb-2 text-gray-800 dark:text-white text-sm sm:text-base">
                    {t('settings.selectBackup')}
                  </h3>
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {backupsList.length > 0 ? (
                      backupsList.map((backup) => (
                        <div
                          key={backup.id}
                          className="flex flex-col sm:flex-row sm:justify-between sm:items-center p-3 hover:bg-gray-100 dark:hover:bg-gray-600 rounded-md border border-gray-200 dark:border-gray-600 gap-3"
                        >
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-gray-800 dark:text-white text-sm sm:text-base truncate">{backup.name}</p>
                            <div className="flex flex-wrap gap-2 sm:gap-4 text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1">
                              <span>{formatDate(backup.date)}</span>
                              <span>{formatSize(backup.size)}</span>
                            </div>
                          </div>
                          <button
                            className="bg-blue-600 hover:bg-blue-700 text-white py-2 px-3 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed text-sm min-h-[36px] flex-shrink-0"
                            onClick={() => handleRestoreDatabase(backup.name)}
                            disabled={loading}
                          >
                            {t('settings.restore')}
                          </button>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-4 text-gray-500 dark:text-gray-400">
                        {loading ? (
                          <div className="flex justify-center items-center">
                            <div className="animate-spin rounded-full h-5 w-5 sm:h-6 sm:w-6 border-t-2 border-b-2 border-blue-500 mr-3"></div>
                            {t('common.loading')}
                          </div>
                        ) : (
                          t('common.noData')
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Database Diagnostics Section */}
              <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
                <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
                  {t('settings.databaseDiagnostics')}
                </h2>
                <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 mb-4">
                  <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 mb-2">
                    {t('settings.diagnosticsDescription')}
                  </p>
                  <button
                    className="bg-purple-600 hover:bg-purple-700 text-white py-2 px-3 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                    onClick={handleDiagnostics}
                    disabled={loading}
                  >
                    {loading ? t('settings.runningDiagnostics') : t('settings.runDatabaseDiagnostics')}
                  </button>
                </div>

                {/* Diagnostic Results */}
                {showDiagnostics && diagnosticData && (
                  <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 mb-4">
                    <div className="flex justify-between items-center mb-3">
                      <h3 className="font-medium text-gray-800 dark:text-white">{t('settings.diagnosticResults')}</h3>
                      <button
                        className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                        onClick={() => setShowDiagnostics(false)}
                      >
                        ✕
                      </button>
                    </div>
                    <div className="space-y-3 text-sm">
                      <div>
                        <span className="font-medium">{t('settings.diagnosticDatabaseStatus')}:</span>
                        <span className={`ml-2 ${diagnosticData.exists ? 'text-green-600' : 'text-red-600'}`}>
                          {diagnosticData.exists ? t('settings.diagnosticExists') : t('settings.diagnosticNotFound')}
                        </span>
                      </div>

                      {diagnosticData.exists && (
                        <>
                          <div>
                            <span className="font-medium">{t('settings.diagnosticSize')}:</span>
                            <span className="ml-2">{Math.round(diagnosticData.size / 1024)} KB</span>
                          </div>

                          <div>
                            <span className="font-medium">{t('settings.diagnosticTablesFound')}:</span>
                            <span className="ml-2">{diagnosticData.tables.join(', ') || t('settings.diagnosticNone')}</span>
                          </div>

                          <div>
                            <span className="font-medium">{t('settings.diagnosticRecordCounts')}:</span>
                            <div className="ml-2 grid grid-cols-2 gap-2 mt-1">
                              {Object.entries(diagnosticData.recordCounts).map(([table, count]) => (
                                <span key={table} className={count === -1 ? 'text-red-600' : ''}>
                                  {table}: {count === -1 ? t('settings.diagnosticError') : count}
                                </span>
                              ))}
                            </div>
                          </div>

                          {diagnosticData.queryTest && (
                            <div>
                              <span className="font-medium">{t('settings.diagnosticQueryTest')}:</span>
                              <span className={`ml-2 ${diagnosticData.queryTest === 'PASSED' ? 'text-green-600' : 'text-red-600'}`}>
                                {diagnosticData.queryTest}
                              </span>
                            </div>
                          )}

                          {diagnosticData.errors && diagnosticData.errors.length > 0 && (
                            <div>
                              <span className="font-medium text-red-600">{t('settings.diagnosticErrors')}:</span>
                              <ul className="ml-2 mt-1 space-y-1">
                                {diagnosticData.errors.map((error, index) => (
                                  <li key={index} className="text-red-600 text-xs">{error}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Clear Database Section */}
              <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
                  <div className="flex items-start">
                    <div className="flex-shrink-0">
                      <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 10a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <div className="ml-3 flex-1">
                      <h3 className="text-sm sm:text-base font-medium text-red-800 dark:text-red-200 mb-2">
                        {t('settings.dangerZone')}
                      </h3>
                      <div className="text-xs sm:text-sm text-red-700 dark:text-red-300 space-y-2">
                        <p>
                          <strong>{t('settings.dangerWarning')}</strong>
                        </p>
                        <ul className="list-disc list-inside ml-4 space-y-1">
                          <li>{t('settings.warningCustomers')}</li>
                          <li>{t('settings.warningTrips')}</li>
                          <li>{t('settings.warningReservations')}</li>
                          <li>{t('settings.warningPayments')}</li>
                          <li>{t('settings.warningNotifications')}</li>
                        </ul>
                        <p className="font-medium">
                          {t('settings.backupAutoCreated')}
                        </p>
                      </div>
                      <div className="mt-4">
                        <button
                          className="bg-red-600 hover:bg-red-700 text-white py-2.5 px-4 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px] text-sm sm:text-base flex items-center gap-2"
                          onClick={handleClearDatabase}
                          disabled={loading}
                        >
                          {loading ? (
                            <>
                              <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white"></div>
                              {t('settings.clearingDatabase')}
                            </>
                          ) : (
                            <>
                              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                              {t('settings.clearAllDatabaseData')}
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Sync Settings */}
          {activeTab === 'sync' && (
            <div className="space-y-6 sm:space-y-8">
              <SyncSettings />
            </div>
          )}

          {/* Activation Settings */}
          {activeTab === 'activation' && (
            <div className="space-y-6 sm:space-y-8">
              <div>
                <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
                  {t('settings.licenseStatus')}
                </h2>
                <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                  <ActivationStatus />
                </div>
              </div>
            </div>
          )}

          {/* Updates Settings */}
          {activeTab === 'updates' && (
            <div className="space-y-6 sm:space-y-8">
              {/* Current Version Info */}
              <div>
                <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
                  {t('settings.currentVersion')}
                </h2>
                <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-gray-700 dark:text-gray-300">
                        <strong>{t('app.title')}</strong>
                      </p>
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        {t('settings.version')}: {appVersion || updateStatus?.currentVersion || '1.8.0'}
                      </p>
                      {updateStatus?.lastCheckedAt && (
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                          {t('settings.lastChecked')}: {formatDate(updateStatus.lastCheckedAt)}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {updateStatus?.isUpdateAvailable && (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                          {t('settings.updateAvailable')}
                        </span>
                      )}
                      {updateStatus?.isUpdateDownloaded && (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
                          {t('settings.updateReady')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* GitHub Repository Configuration */}
              <div>
                <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
                  {t('settings.repositoryConfiguration')}
                </h2>
                <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4 mb-4">
                  <div className="flex items-start">
                    <div className="flex-shrink-0">
                      <svg className="h-5 w-5 text-blue-400" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <div className="ml-3">
                      <h3 className="text-sm font-medium text-blue-800 dark:text-blue-200">
                        {t('settings.privateRepositorySetup')}
                      </h3>
                      <div className="mt-1 text-xs sm:text-sm text-blue-700 dark:text-blue-300">
                        <p>{t('settings.privateRepositoryDescription')}</p>
                        <p className="mt-1"><strong>{t('settings.steps')}:</strong></p>
                        <ol className="list-decimal list-inside ml-4 space-y-1">
                          <li>Go to GitHub Settings → Developer settings → Personal access tokens</li>
                          <li>Create a new token with 'repo' permissions</li>
                          <li>Enter your repository owner/username and repository name</li>
                          <li>Save the token and test the connection</li>
                        </ol>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                  <div>
                    <label htmlFor="github-owner" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      {t('settings.githubOwner')}
                    </label>
                    <input
                      type="text"
                      id="github-owner"
                      value={githubOwner}
                      onChange={(e) => setGithubOwner(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                      placeholder="your-username"
                      disabled={loading}
                    />
                  </div>
                  <div>
                    <label htmlFor="github-repo" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      {t('settings.githubRepository')}
                    </label>
                    <input
                      type="text"
                      id="github-repo"
                      value={githubRepo}
                      onChange={(e) => setGithubRepo(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                      placeholder="repository-name"
                      disabled={loading}
                    />
                  </div>
                </div>

                <div className="mb-4">
                  <label htmlFor="github-token" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    {t('settings.githubToken')}
                  </label>
                  <input
                    type="password"
                    id="github-token"
                    value={githubToken}
                    onChange={(e) => setGithubToken(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                    placeholder="ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                    disabled={loading}
                  />
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    className="bg-purple-600 hover:bg-purple-700 text-white py-2 px-4 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base flex items-center justify-center gap-2"
                    onClick={handleSetRepository}
                    disabled={loading || !githubOwner.trim() || !githubRepo.trim()}
                  >
                    {loading ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white"></div>
                        {t('settings.saving')}
                      </>
                    ) : (
                      <>
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3-3m0 0l-3 3m3-3v12" />
                        </svg>
                        {t('settings.saveRepository')}
                      </>
                    )}
                  </button>
                  <button
                    className="bg-indigo-600 hover:bg-indigo-700 text-white py-2 px-4 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base flex items-center justify-center gap-2"
                    onClick={handleSetGitHubToken}
                    disabled={loading || !githubToken.trim()}
                  >
                    {loading ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white"></div>
                        {t('settings.saving')}
                      </>
                    ) : (
                      <>
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 16H9v-2l-4.257-2.257A6 6 0 0112 5zm-6 4a1 1 0 100-2 1 1 0 000 2z" />
                        </svg>
                        {t('settings.saveToken')}
                      </>
                    )}
                  </button>
                  <button
                    className="bg-gray-600 hover:bg-gray-700 text-white py-2 px-4 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base flex items-center justify-center gap-2"
                    onClick={handleTestGitHubConnection}
                    disabled={loading}
                  >
                    {loading ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white"></div>
                        {t('settings.testing')}
                      </>
                    ) : (
                      <>
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        {t('settings.testConnection')}
                      </>
                    )}
                  </button>
                </div>

                {/* Connection Status */}
                {connectionStatus && (
                  <div className={`mt-4 p-3 rounded-lg ${connectionStatus === 'success'
                      ? 'bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800'
                      : 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800'
                    }`}>
                    <div className="flex items-center">
                      <div className="flex-shrink-0">
                        {connectionStatus === 'success' ? (
                          <svg className="h-5 w-5 text-green-400" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                          </svg>
                        ) : (
                          <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                          </svg>
                        )}
                      </div>
                      <div className="ml-3">
                        <p className={`text-sm ${connectionStatus === 'success'
                            ? 'text-green-800 dark:text-green-200'
                            : 'text-red-800 dark:text-red-200'
                          }`}>
                          {connectionStatus === 'success'
                            ? t('settings.connectionSuccessful')
                            : t('settings.connectionFailed')}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Update Actions */}
              <div>
                <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
                  {t('settings.updateActions')}
                </h2>

                <div className="space-y-4">
                  {/* Check for Updates */}
                  <div className="flex flex-col sm:flex-row gap-3">
                    <button
                      className="bg-blue-600 hover:bg-blue-700 text-white py-2.5 px-4 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px] text-sm sm:text-base flex items-center justify-center gap-2"
                      onClick={handleCheckForUpdates}
                      disabled={loading || isUpdating}
                    >
                      {isUpdating ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white"></div>
                          {t('settings.checkingForUpdates')}
                        </>
                      ) : (
                        <>
                          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                          </svg>
                          {t('settings.checkForUpdates')}
                        </>
                      )}
                    </button>

                    <button
                      className="bg-green-600 hover:bg-green-700 text-white py-2.5 px-4 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px] text-sm sm:text-base flex items-center justify-center gap-2"
                      onClick={handleGetLatestRelease}
                      disabled={loading}
                    >
                      {loading ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white"></div>
                          {t('settings.loading')}
                        </>
                      ) : (
                        <>
                          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          {t('settings.getLatestRelease')}
                        </>
                      )}
                    </button>

                    <button
                      className="bg-purple-600 hover:bg-purple-700 text-white py-2.5 px-4 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px] text-sm sm:text-base flex items-center justify-center gap-2"
                      onClick={handleGetAllReleases}
                      disabled={loading}
                    >
                      {loading ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white"></div>
                          {t('settings.loading')}
                        </>
                      ) : (
                        <>
                          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                          {t('settings.viewReleases')}
                        </>
                      )}
                    </button>
                  </div>

                  {/* Download Progress */}
                  {(downloadProgress >= 0 && downloadProgress < 100 && updateInfo && updateStatus?.isUpdateAvailable) && (
                    <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-blue-800 dark:text-blue-200">
                          {downloadProgress === 0 ? t('settings.downloadingUpdate') + '...' : t('settings.downloadingUpdate')}
                        </span>
                        <span className="text-sm text-blue-600 dark:text-blue-400">
                          {downloadProgress}%
                        </span>
                      </div>
                      <div className="w-full bg-blue-200 rounded-full h-2 dark:bg-blue-800">
                        <div
                          className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                          style={{ width: `${Math.max(downloadProgress, 2)}%` }}
                        ></div>
                      </div>
                      {downloadProgress === 0 && (
                        <div className="mt-2 flex items-center text-xs text-blue-600 dark:text-blue-400">
                          <div className="animate-spin rounded-full h-3 w-3 border-t-2 border-b-2 border-blue-600 mr-2"></div>
                          {t('settings.initializing')}...
                        </div>
                      )}
                    </div>
                  )}

                  {/* Update Available Actions */}
                  {updateInfo && updateStatus?.isUpdateAvailable && (
                    <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4">
                      <div className="flex items-start">
                        <div className="flex-shrink-0">
                          <svg className="h-5 w-5 text-green-400" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                          </svg>
                        </div>
                        <div className="ml-3 flex-1">
                          <h3 className="text-sm font-medium text-green-800 dark:text-green-200">
                            {t('settings.updateAvailable')} - {updateInfo.version}
                          </h3>
                          <div className="mt-1 text-sm text-green-700 dark:text-green-300">
                            <p>{updateInfo.name}</p>
                            {updateInfo.publishedAt && (
                              <p className="text-xs mt-1">
                                {t('settings.publishedOn')}: {formatDate(updateInfo.publishedAt)}
                              </p>
                            )}
                          </div>
                          <div className="mt-3">
                            <button
                              className="bg-green-600 hover:bg-green-700 text-white py-2 px-3 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed text-sm mr-2"
                              onClick={handleDownloadUpdate}
                              disabled={loading || updateStatus?.isUpdateDownloaded}
                            >
                              {updateStatus?.isUpdateDownloaded
                                ? t('settings.updateDownloaded')
                                : (loading ? t('settings.downloading') : t('settings.downloadUpdate'))}
                            </button>
                            {updateStatus?.isUpdateDownloaded && (
                              <button
                                className="bg-blue-600 hover:bg-blue-700 text-white py-2 px-3 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 text-sm"
                                onClick={handleInstallUpdate}
                              >
                                {t('settings.installAndRestart')}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Recent Releases */}
              {releases.length > 0 && (
                <div>
                  <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
                    {t('settings.recentReleases')}
                  </h2>
                  <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                    <div className="space-y-3">
                      {releases.map((release, index) => (
                        <div key={index} className="border-b border-gray-200 dark:border-gray-600 last:border-b-0 pb-3 last:pb-0">
                          <div className="flex items-center justify-between">
                            <div>
                              <h4 className="font-medium text-gray-800 dark:text-white">
                                {release.name || release.version}
                              </h4>
                              <p className="text-sm text-gray-500 dark:text-gray-400">
                                {t('settings.version')}: {release.version}
                              </p>
                              <p className="text-xs text-gray-400 dark:text-gray-500">
                                {formatDate(release.publishedAt)}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              {release.prerelease && (
                                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200">
                                  Pre-release
                                </span>
                              )}
                              {index === 0 && (
                                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
                                  Latest
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* About Page */}
          {activeTab === 'about' && (
            <div className="space-y-6 text-center">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mb-2">
                  {t('app.title')}
                </h2>
                <p className="text-gray-600 dark:text-gray-400 text-sm sm:text-base">
                  Version {appVersion || updateStatus?.currentVersion || '1.8.0'}
                </p>
                <p className="mt-4 text-gray-600 dark:text-gray-400 text-sm sm:text-base">
                  © {new Date().getFullYear()} IYAD BER
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;