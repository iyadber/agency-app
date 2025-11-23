import React from 'react';
import { useTranslation } from 'react-i18next';
import { useNotification } from '../../contexts/NotificationContext';

const NotificationsDemo = () => {
  const { t } = useTranslation();
  const { success, error, warning, info } = useNotification();

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6 mb-6">
      <h2 className="text-xl font-semibold mb-4 text-gray-800 dark:text-white">
        {t('notification.demo')}
      </h2>
      <p className="text-gray-600 dark:text-gray-300 mb-4">
        {t('notification.demoDescription')}
      </p>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <button
          onClick={() => success(t('notification.successMessage'))}
          className="bg-green-100 hover:bg-green-200 dark:bg-green-900/30 dark:hover:bg-green-900/50 text-green-700 dark:text-green-300 py-2 px-4 rounded-md transition-colors"
        >
          {t('notification.success')}
        </button>
        <button
          onClick={() => error(t('notification.errorMessage'))}
          className="bg-red-100 hover:bg-red-200 dark:bg-red-900/30 dark:hover:bg-red-900/50 text-red-700 dark:text-red-300 py-2 px-4 rounded-md transition-colors"
        >
          {t('notification.error')}
        </button>
        <button
          onClick={() => warning(t('notification.warningMessage'))}
          className="bg-yellow-100 hover:bg-yellow-200 dark:bg-yellow-900/30 dark:hover:bg-yellow-900/50 text-yellow-700 dark:text-yellow-300 py-2 px-4 rounded-md transition-colors"
        >
          {t('notification.warning')}
        </button>
        <button
          onClick={() => info(t('notification.infoMessage'))}
          className="bg-blue-100 hover:bg-blue-200 dark:bg-blue-900/30 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-300 py-2 px-4 rounded-md transition-colors"
        >
          {t('notification.info')}
        </button>
      </div>
    </div>
  );
};

export default NotificationsDemo; 