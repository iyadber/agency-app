import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NOTIFICATION_TYPES } from '../../contexts/NotificationContext';

const NotificationToast = ({ notification, onClose }) => {
  const { t } = useTranslation();
  const [isExiting, setIsExiting] = useState(false);
  const [progress, setProgress] = useState(100);
  const [intervalId, setIntervalId] = useState(null);

  // Get icon based on notification type
  const getIcon = () => {
    switch (notification.type) {
      case NOTIFICATION_TYPES.SUCCESS:
        return (
          <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
              clipRule="evenodd"
            />
          </svg>
        );
      case NOTIFICATION_TYPES.ERROR:
        return (
          <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
              clipRule="evenodd"
            />
          </svg>
        );
      case NOTIFICATION_TYPES.WARNING:
        return (
          <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
            <path
              fillRule="evenodd"
              d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
              clipRule="evenodd"
            />
          </svg>
        );
      case NOTIFICATION_TYPES.INFO:
      default:
        return (
          <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
            <path
              fillRule="evenodd"
              d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2h2a1 1 0 100-2H9z"
              clipRule="evenodd"
            />
          </svg>
        );
    }
  };

  // Get background color based on notification type
  const getBackgroundColor = () => {
    switch (notification.type) {
      case NOTIFICATION_TYPES.SUCCESS:
        return 'bg-gradient-to-r from-green-50 to-green-100 dark:from-green-900 dark:to-green-800';
      case NOTIFICATION_TYPES.ERROR:
        return 'bg-gradient-to-r from-red-50 to-red-100 dark:from-red-900 dark:to-red-800';
      case NOTIFICATION_TYPES.WARNING:
        return 'bg-gradient-to-r from-yellow-50 to-yellow-100 dark:from-yellow-900 dark:to-yellow-800';
      case NOTIFICATION_TYPES.INFO:
      default:
        return 'bg-gradient-to-r from-blue-50 to-blue-100 dark:from-blue-900 dark:to-blue-800';
    }
  };

  // Get text color based on notification type
  const getTextColor = () => {
    switch (notification.type) {
      case NOTIFICATION_TYPES.SUCCESS:
        return 'text-green-800 dark:text-green-200';
      case NOTIFICATION_TYPES.ERROR:
        return 'text-red-800 dark:text-red-200';
      case NOTIFICATION_TYPES.WARNING:
        return 'text-yellow-800 dark:text-yellow-200';
      case NOTIFICATION_TYPES.INFO:
      default:
        return 'text-blue-800 dark:text-blue-200';
    }
  };

  // Get progress bar color based on notification type
  const getProgressBarColor = () => {
    switch (notification.type) {
      case NOTIFICATION_TYPES.SUCCESS:
        return 'bg-green-500 dark:bg-green-400';
      case NOTIFICATION_TYPES.ERROR:
        return 'bg-red-500 dark:bg-red-400';
      case NOTIFICATION_TYPES.WARNING:
        return 'bg-yellow-500 dark:bg-yellow-400';
      case NOTIFICATION_TYPES.INFO:
      default:
        return 'bg-blue-500 dark:bg-blue-400';
    }
  };

  // Get border color based on notification type
  const getBorderColor = () => {
    switch (notification.type) {
      case NOTIFICATION_TYPES.SUCCESS:
        return 'border-green-200 dark:border-green-700';
      case NOTIFICATION_TYPES.ERROR:
        return 'border-red-200 dark:border-red-700';
      case NOTIFICATION_TYPES.WARNING:
        return 'border-yellow-200 dark:border-yellow-700';
      case NOTIFICATION_TYPES.INFO:
      default:
        return 'border-blue-200 dark:border-blue-700';
    }
  };

  // Handle the progress bar and auto-dismiss
  useEffect(() => {
    if (notification.duration > 0) {
      const startTime = Date.now();
      const endTime = startTime + notification.duration;
      
      // Clear any existing interval
      if (intervalId) {
        clearInterval(intervalId);
      }
      
      // Set up progress bar interval
      const id = setInterval(() => {
        const now = Date.now();
        const remaining = Math.max(0, endTime - now);
        const newProgress = (remaining / notification.duration) * 100;
        
        setProgress(newProgress);
        
        if (newProgress <= 0) {
          clearInterval(id);
          handleClose();
        }
      }, 10);
      
      setIntervalId(id);
      
      // Clean up on unmount
      return () => {
        if (id) {
          clearInterval(id);
        }
      };
    }
  }, [notification.duration]);

  // Handle closing the notification with animation
  const handleClose = () => {
    setIsExiting(true);
    setTimeout(() => {
      if (intervalId) {
        clearInterval(intervalId);
      }
      onClose(notification.id);
    }, 500); // Animation duration increased for smoother exit
  };

  return (
    <div
      className={`flex max-w-md w-full shadow-lg rounded-xl pointer-events-auto overflow-hidden border ${getBorderColor()} ${getBackgroundColor()} transition-all duration-500 ease-out transform ${
        isExiting ? 'opacity-0 translate-x-full scale-95' : 'opacity-100 translate-x-0 scale-100'
      } mb-3 backdrop-blur-sm`}
      role="alert"
    >
      <div className="flex-1 p-4">
        <div className="flex items-start">
          <div className={`flex-shrink-0 ${getTextColor()} p-1 rounded-full bg-white bg-opacity-30 dark:bg-black dark:bg-opacity-20`}>
            {getIcon()}
          </div>
          <div className="ml-3 w-0 flex-1">
            <p className={`text-sm font-medium ${getTextColor()}`}>
              {notification.message}
            </p>
          </div>
          <div className="ml-4 flex-shrink-0 flex">
            <button
              className={`bg-transparent rounded-full inline-flex ${getTextColor()} hover:bg-white hover:bg-opacity-20 dark:hover:bg-black dark:hover:bg-opacity-20 p-1 transition-colors duration-normal focus:outline-none focus:ring-2 focus:ring-offset-2`}
              onClick={handleClose}
            >
              <span className="sr-only">{t('common.close')}</span>
              <svg
                className="h-5 w-5"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
          </div>
        </div>
      </div>
      
      {/* Progress bar */}
      {notification.duration > 0 && (
        <div className="h-1 w-full bg-gray-200 dark:bg-gray-700 bg-opacity-50 dark:bg-opacity-50 absolute bottom-0">
          <div
            className={`h-full ${getProgressBarColor()} transition-all duration-100 ease-linear`}
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
    </div>
  );
};

export default NotificationToast; 