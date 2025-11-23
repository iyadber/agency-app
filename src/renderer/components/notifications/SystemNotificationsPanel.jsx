import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNotification } from '../../contexts/NotificationContext';

const SystemNotificationsPanel = ({ maxItems = 5, showManagement = false }) => {
  const { t } = useTranslation();
  const { success, error: showError } = useNotification();
  const [notifications, setNotifications] = useState([]);
  const [stats, setStats] = useState({ total: 0, unread: 0, critical: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({
    type: '',
    priority: '', 
    read: undefined
  });

  // Fetch notifications from database
  const fetchNotifications = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Get notifications with filters
      const notificationFilters = {};
      if (filters.type) notificationFilters.type = filters.type;
      if (filters.priority) notificationFilters.priority = filters.priority;
      if (filters.read !== undefined) notificationFilters.read = filters.read;

      const response = await window.api.notifications.getAll(notificationFilters);
      
      if (response.success) {
        let notificationsList = response.data || [];
        
        // Limit to maxItems if not in management mode
        if (!showManagement && maxItems) {
          notificationsList = notificationsList.slice(0, maxItems);
        }
        
        setNotifications(notificationsList);
      } else {
        setError(response.error || t('common.error'));
      }
      
      // Get statistics
      const statsResponse = await window.api.notifications.getStats();
      if (statsResponse.success) {
        setStats(statsResponse.data);
      }
    } catch (err) {
      console.error('Error fetching notifications:', err);
      setError(err.message || t('common.error'));
    } finally {
      setLoading(false);
    }
  };

  // Generate proactive notifications
  const generateProactiveNotifications = async () => {
    try {
      setLoading(true);
      const response = await window.api.notifications.generateProactive();
      
      if (response.success) {
        const { generated, types } = response.data;
        if (generated > 0) {
          success(t('notifications.management.proactiveGenerated', { count: generated }));
          await fetchNotifications(); // Refresh the list
        } else {
          success(t('notifications.management.proactiveGenerated', { count: 0 }));
        }
      } else {
        showError(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error generating proactive notifications:', err);
      showError(err.message || t('common.error'));
    } finally {
      setLoading(false);
    }
  };

  // Cleanup expired notifications
  const cleanupExpiredNotifications = async () => {
    try {
      const response = await window.api.notifications.cleanup();
      
      if (response.success) {
        const { deleted } = response.data;
        success(t('notifications.management.cleanupCompleted', { count: deleted }));
        await fetchNotifications(); // Refresh the list
      } else {
        showError(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error cleaning up notifications:', err);
      showError(err.message || t('common.error'));
    }
  };

  // Refresh all notifications (delete old and regenerate)
  const refreshAllNotifications = async () => {
    try {
      setLoading(true);
      const response = await window.api.notifications.refreshAll();
      
      if (response.success) {
        const { deleted, generated } = response.data;
        success(t('notifications.management.refreshCompleted', { deleted, generated }));
        await fetchNotifications(); // Refresh the list
      } else {
        showError(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error refreshing notifications:', err);
      showError(err.message || t('common.error'));
    } finally {
      setLoading(false);
    }
  };

  // Initial load and auto-refresh
  useEffect(() => {
    fetchNotifications();
    
    // Auto-refresh every 30 seconds to check for new notifications
    const interval = setInterval(() => {
      generateProactiveNotifications();
    }, 30000);
    
    return () => clearInterval(interval);
  }, [filters]);

  // Load notifications on component mount
  useEffect(() => {
    fetchNotifications();
  }, []);

  // Mark notification as read
  const markAsRead = async (id) => {
    try {
      const response = await window.api.notifications.markAsRead(id);
      if (response.success) {
        setNotifications(prevNotifications => 
          prevNotifications.map(notification => 
            notification.id === id ? { ...notification, read: true, read_at: new Date() } : notification
          )
        );
        // Update stats
        setStats(prev => ({
          ...prev,
          unread: Math.max(0, prev.unread - 1)
        }));
      } else {
        showError(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error marking notification as read:', err);
      showError(err.message || t('common.error'));
    }
  };

  // Mark all notifications as read
  const markAllAsRead = async () => {
    try {
      const response = await window.api.notifications.markAllAsRead();
      if (response.success) {
        setNotifications(prevNotifications => 
          prevNotifications.map(notification => 
            ({ ...notification, read: true, read_at: new Date() })
          )
        );
        setStats(prev => ({ ...prev, unread: 0 }));
        success(t('notifications.markAllAsRead'));
      } else {
        showError(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error marking all notifications as read:', err);
      showError(err.message || t('common.error'));
    }
  };

  // Delete notification
  const deleteNotification = async (id) => {
    if (!window.confirm(t('notifications.management.confirmDelete'))) {
      return;
    }
    
    try {
      const response = await window.api.notifications.delete(id);
      if (response.success) {
        setNotifications(prevNotifications => 
          prevNotifications.filter(notification => notification.id !== id)
        );
        success(t('notifications.management.delete'));
        await fetchNotifications(); // Refresh stats
      } else {
        showError(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error deleting notification:', err);
      showError(err.message || t('common.error'));
    }
  };

  // Format relative time (e.g., "2 hours ago")
  const formatRelativeTime = (timestamp) => {
    const now = new Date();
    const date = new Date(timestamp);
    const seconds = Math.floor((now - date) / 1000);
    
    let interval = Math.floor(seconds / 31536000); // years
    if (interval >= 1) {
      return `${interval} ${interval === 1 ? 'year' : 'years'} ago`;
    }
    
    interval = Math.floor(seconds / 2592000); // months
    if (interval >= 1) {
      return `${interval} ${interval === 1 ? 'month' : 'months'} ago`;
    }
    
    interval = Math.floor(seconds / 86400); // days
    if (interval >= 1) {
      return t('notifications.daysAgo', { count: interval });
    }
    
    interval = Math.floor(seconds / 3600); // hours
    if (interval >= 1) {
      return t('notifications.hoursAgo', { count: interval });
    }
    
    interval = Math.floor(seconds / 60); // minutes
    if (interval >= 1) {
      return t('notifications.minutesAgo', { count: interval });
    }
    
    return t('time.justNow');
  };

  // Helper function to get icon for notification type and priority
  const getNotificationIcon = (type, priority = 'normal') => {
    let bgColor = 'bg-blue-100 dark:bg-blue-900';
    let textColor = 'text-blue-600 dark:text-blue-300';
    
    // Priority-based colors
    if (priority === 'critical') {
      bgColor = 'bg-red-100 dark:bg-red-900';
      textColor = 'text-red-600 dark:text-red-300';
    } else if (priority === 'high') {
      bgColor = 'bg-orange-100 dark:bg-orange-900';
      textColor = 'text-orange-600 dark:text-orange-300';
    } else if (priority === 'low') {
      bgColor = 'bg-gray-100 dark:bg-gray-900';
      textColor = 'text-gray-600 dark:text-gray-300';
    }

    // Type-based icons
    switch (type) {
      case 'trip_reminder':
        return (
          <div className="flex-shrink-0">
            <div className={`flex items-center justify-center h-8 w-8 rounded-full ${bgColor}`}>
              <svg className={`h-5 w-5 ${textColor}`} fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
              </svg>
            </div>
          </div>
        );
      case 'payment_alert':
        return (
          <div className="flex-shrink-0">
            <div className={`flex items-center justify-center h-8 w-8 rounded-full ${bgColor}`}>
              <svg className={`h-5 w-5 ${textColor}`} fill="currentColor" viewBox="0 0 20 20">
                <path d="M4 4a2 2 0 00-2 2v1h16V6a2 2 0 00-2-2H4zM18 9H2v5a2 2 0 002 2h12a2 2 0 002-2V9zM4 13a1 1 0 011-1h1a1 1 0 110 2H5a1 1 0 01-1-1zm5-1a1 1 0 100 2h1a1 1 0 100-2H9z" />
              </svg>
            </div>
          </div>
        );
      case 'payment_verification':
        return (
          <div className="flex-shrink-0">
            <div className={`flex items-center justify-center h-8 w-8 rounded-full ${bgColor}`}>
              <svg className={`h-5 w-5 ${textColor}`} fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M2.166 4.999A11.954 11.954 0 0010 1.944 11.954 11.954 0 0017.834 5c.11.65.166 1.32.166 2.001 0 5.225-3.34 9.67-8 11.317C5.34 16.67 2 12.225 2 7c0-.682.057-1.35.166-2.001zm11.541 3.708a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
            </div>
          </div>
        );
      default:
        return (
          <div className="flex-shrink-0">
            <div className={`flex items-center justify-center h-8 w-8 rounded-full ${bgColor}`}>
              <svg className={`h-5 w-5 ${textColor}`} fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2h2a1 1 0 100-2H9z" clipRule="evenodd" />
              </svg>
            </div>
          </div>
        );
    }
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
        <div className="animate-pulse space-y-3">
          <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4"></div>
          <div className="space-y-2">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-3 bg-gray-200 dark:bg-gray-700 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
          {t('notifications.title')}
        </h3>
        <div className="text-red-600 dark:text-red-400 text-sm">
          {error}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow">
      {/* Header with stats and management tools */}
      <div className="p-4 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
            {showManagement ? t('notifications.management.title') : t('notifications.title')}
          </h3>
          <div className="flex items-center space-x-2">
            {stats.unread > 0 && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200">
                {stats.unread} {t('notifications.stats.unread')}
              </span>
            )}
            {stats.critical > 0 && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200">
                {stats.critical} {t('notifications.stats.critical')}
              </span>
            )}
          </div>
        </div>

        {/* Management tools */}
        {showManagement && (
          <div className="mt-4 space-y-3">
            {/* Action buttons */}
            <div className="flex flex-wrap gap-2">
              <button
                onClick={fetchNotifications}
                className="inline-flex items-center px-3 py-1.5 border border-gray-300 shadow-sm text-xs font-medium rounded text-gray-700 bg-white hover:bg-gray-50 dark:bg-gray-700 dark:text-gray-300 dark:border-gray-600 dark:hover:bg-gray-600"
              >
                <svg className="h-3 w-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clipRule="evenodd" />
                </svg>
                {t('notifications.management.refresh')}
              </button>

              <button
                onClick={generateProactiveNotifications}
                className="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded text-white bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
              >
                <svg className="h-3 w-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M3 4a1 1 0 011-1h12a1 1 0 011 1v2a1 1 0 01-1 1H4a1 1 0 01-1-1V4zM3 10a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H4a1 1 0 01-1-1v-6zM14 9a1 1 0 00-1 1v6a1 1 0 001 1h2a1 1 0 001-1v-6a1 1 0 00-1-1h-2z" />
                </svg>
                {t('notifications.management.generateProactive')}
              </button>

              {stats.unread > 0 && (
                <button
                  onClick={markAllAsRead}
                  className="inline-flex items-center px-3 py-1.5 border border-gray-300 shadow-sm text-xs font-medium rounded text-gray-700 bg-white hover:bg-gray-50 dark:bg-gray-700 dark:text-gray-300 dark:border-gray-600 dark:hover:bg-gray-600"
                >
                  <svg className="h-3 w-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                  {t('notifications.markAllAsRead')}
                </button>
              )}

              <button
                onClick={refreshAllNotifications}
                className="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded text-white bg-green-600 hover:bg-green-700 dark:bg-green-500 dark:hover:bg-green-600"
              >
                <svg className="h-3 w-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clipRule="evenodd" />
                </svg>
                {t('notifications.management.refreshAll')}
              </button>

              <button
                onClick={cleanupExpiredNotifications}
                className="inline-flex items-center px-3 py-1.5 border border-gray-300 shadow-sm text-xs font-medium rounded text-gray-700 bg-white hover:bg-gray-50 dark:bg-gray-700 dark:text-gray-300 dark:border-gray-600 dark:hover:bg-gray-600"
              >
                <svg className="h-3 w-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
                {t('notifications.management.cleanup')}
              </button>
            </div>

            {/* Filters */}
            <div className="flex flex-wrap gap-2">
              <select
                value={filters.read === undefined ? 'all' : filters.read ? 'read' : 'unread'}
                onChange={(e) => {
                  const value = e.target.value;
                  setFilters(prev => ({
                    ...prev,
                    read: value === 'all' ? undefined : value === 'read'
                  }));
                }}
                className="text-xs border-gray-300 rounded-md shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              >
                <option value="all">{t('notifications.management.all')}</option>
                <option value="unread">{t('notifications.management.unread')}</option>
                <option value="read">{t('notifications.management.read')}</option>
              </select>

              <select
                value={filters.type}
                onChange={(e) => setFilters(prev => ({ ...prev, type: e.target.value }))}
                className="text-xs border-gray-300 rounded-md shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              >
                <option value="">{t('notifications.management.filterByType')}</option>
                <option value="trip_reminder">{t('notifications.types.trip_reminder')}</option>
                <option value="payment_alert">{t('notifications.types.payment_alert')}</option>
                <option value="payment_verification">{t('notifications.types.payment_verification')}</option>
                <option value="trip_status">{t('notifications.types.trip_status')}</option>
              </select>

              <select
                value={filters.priority}
                onChange={(e) => setFilters(prev => ({ ...prev, priority: e.target.value }))}
                className="text-xs border-gray-300 rounded-md shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              >
                <option value="">{t('notifications.management.filterByPriority')}</option>
                <option value="critical">{t('notifications.priorities.critical')}</option>
                <option value="high">{t('notifications.priorities.high')}</option>
                <option value="normal">{t('notifications.priorities.normal')}</option>
                <option value="low">{t('notifications.priorities.low')}</option>
              </select>
            </div>
          </div>
        )}
      </div>
      
      {/* Notifications list */}
      {notifications.length === 0 ? (
        <div className="p-4 text-center text-gray-500 dark:text-gray-400">
          {t('notifications.noNotifications')}
        </div>
      ) : (
        <div className={showManagement ? "max-h-96 overflow-y-auto" : "max-h-80 overflow-y-auto"}>
          {notifications.map((notification) => (
            <div
              key={notification.id}
              className={`p-3 border-b border-gray-200 dark:border-gray-700 last:border-b-0 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors ${
                !notification.read ? 'bg-blue-50 dark:bg-blue-900/20' : ''
              }`}
            >
              <div className="flex items-start space-x-3">
                {getNotificationIcon(notification.type, notification.priority)}
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className={`text-sm ${
                        !notification.read 
                          ? 'font-medium text-gray-900 dark:text-white' 
                          : 'text-gray-600 dark:text-gray-300'
                      }`}>
                        {notification.title && (
                          <div className="font-semibold">
                            {notification.title.startsWith('notifications.') 
                              ? t(notification.title)
                              : notification.title
                            }
                          </div>
                        )}
                        {(() => {
                          // Handle dynamic translation for messages with parameters
                          if (notification.message.includes('notifications.messages.')) {
                            const [messageKey, paramsJson] = notification.message.split('|');
                            try {
                              const params = JSON.parse(paramsJson);
                              return t(messageKey, params);
                            } catch (e) {
                              return notification.message;
                            }
                          }
                          return notification.message.startsWith('notifications.') 
                            ? t(notification.message)
                            : notification.message;
                        })()}
                      </div>
                      <div className="mt-1 flex items-center space-x-2 text-xs text-gray-500 dark:text-gray-400">
                        <span>{formatRelativeTime(notification.created_at)}</span>
                        <span>•</span>
                        <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${
                          notification.priority === 'critical' ? 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200' :
                          notification.priority === 'high' ? 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200' :
                          notification.priority === 'low' ? 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200' :
                          'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
                        }`}>
                          {t(`notifications.priorities.${notification.priority}`)}
                        </span>
                        <span>•</span>
                        <span>{t(`notifications.types.${notification.type}`)}</span>
                      </div>
                    </div>
                    <div className="flex items-center space-x-1 ml-2">
                      {!notification.read && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            markAsRead(notification.id);
                          }}
                          className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-200"
                          title={t('notifications.markAsRead')}
                        >
                          <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                        </button>
                      )}
                      {showManagement && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteNotification(notification.id);
                          }}
                          className="text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-200"
                          title={t('notifications.management.delete')}
                        >
                          <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                          </svg>
                        </button>
                      )}
                      {!notification.read && (
                        <div className="h-2 w-2 rounded-full bg-blue-600"></div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      
      {!showManagement && notifications.length >= maxItems && (
        <div className="p-3 text-center border-t border-gray-200 dark:border-gray-700">
          <button className="text-sm text-blue-600 dark:text-blue-400 hover:underline">
            {t('notifications.viewAll')}
          </button>
        </div>
      )}
    </div>
  );
};

export default SystemNotificationsPanel; 