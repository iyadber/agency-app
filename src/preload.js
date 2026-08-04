const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('api', {
  // Customer methods
  customers: {
    getAll: () => ipcRenderer.invoke('customers:getAll'),
    getById: (id) => ipcRenderer.invoke('customers:getById', id),
    create: (customerData) => ipcRenderer.invoke('customers:create', customerData),
    update: (id, customerData) => ipcRenderer.invoke('customers:update', { id, ...customerData }),
    delete: (id) => ipcRenderer.invoke('customers:delete', id),
    canDelete: (id) => ipcRenderer.invoke('customers:canDelete', id),
    checkPassport: (passport_number) => ipcRenderer.invoke('customers:checkPassport', passport_number),
    importCSV: (csvData) => ipcRenderer.invoke('customers:importCSV', csvData),
    exportCSV: () => ipcRenderer.invoke('customers:exportCSV'),
  },

  // Trip methods
  trips: {
    getAll: () => ipcRenderer.invoke('trips:getAll'),
    getById: (id) => ipcRenderer.invoke('trips:getById', id),
    create: (tripData) => ipcRenderer.invoke('trips:create', tripData),
    update: (id, tripData) => ipcRenderer.invoke('trips:update', { id, ...tripData }),
    delete: (id) => ipcRenderer.invoke('trips:delete', id),
    getLocations: () => ipcRenderer.invoke('trips:getLocations'),
  },

  // Reservation methods
  reservations: {
    getAll: () => ipcRenderer.invoke('reservations:getAll'),
    getAllWithPaymentDetails: () => ipcRenderer.invoke('reservations:getAllWithPaymentDetails'),
    getById: (id) => ipcRenderer.invoke('reservations:getById', id),
    create: (reservationData) => ipcRenderer.invoke('reservations:create', reservationData),
    update: (id, reservationData) => ipcRenderer.invoke('reservations:update', { id, ...reservationData }),
    delete: (id) => ipcRenderer.invoke('reservations:delete', id),
    cancel: (id) => ipcRenderer.invoke('reservations:cancel', id),
  },

  // Payment methods
  payments: {
    getAll: () => ipcRenderer.invoke('payments:getAll'),
    getById: (id) => ipcRenderer.invoke('payments:getById', id),
    create: (paymentData) => ipcRenderer.invoke('payments:create', paymentData),
    update: (id, paymentData) => ipcRenderer.invoke('payments:update', { id, ...paymentData }),
    delete: (id) => ipcRenderer.invoke('payments:delete', id),
    getPendingVerification: () => ipcRenderer.invoke('payments:getPendingVerification'),
    getByVerificationStatus: (status) => ipcRenderer.invoke('payments:getByVerificationStatus', status),
    verifyPayment: (verificationData) => ipcRenderer.invoke('payments:verifyPayment', verificationData),
    getByCustomerId: (customerId) => ipcRenderer.invoke('payments:getByCustomerId', customerId),
    getByReservationId: (reservationId) => ipcRenderer.invoke('payments:getByReservationId', reservationId),
  },

  // Cost methods
  costs: {
    getAll: () => ipcRenderer.invoke('costs:getAll'),
    getAllWithPayments: () => ipcRenderer.invoke('costs:getAllWithPayments'),
    getById: (id) => ipcRenderer.invoke('costs:getById', id),
    create: (costData) => ipcRenderer.invoke('costs:create', costData),
    update: (id, costData) => ipcRenderer.invoke('costs:update', { id, ...costData }),
    delete: (id) => ipcRenderer.invoke('costs:delete', id),
    getByCategory: (category) => ipcRenderer.invoke('costs:getByCategory', category),
    getByPaymentStatus: (status) => ipcRenderer.invoke('costs:getByPaymentStatus', status),
    getByTripId: (tripId) => ipcRenderer.invoke('costs:getByTripId', tripId),
    getAnalytics: (filters) => ipcRenderer.invoke('costs:getAnalytics', filters),
    getOverdue: () => ipcRenderer.invoke('costs:getOverdue'),
    getVendors: () => ipcRenderer.invoke('costs:getVendors'),
  },
  costPayments: {
    create: (paymentData) => ipcRenderer.invoke('costPayments:create', paymentData),
    getByCostId: (costId) => ipcRenderer.invoke('costPayments:getByCostId', costId),
    update: (id, paymentData) => ipcRenderer.invoke('costPayments:update', { id, ...paymentData }),
    delete: (id) => ipcRenderer.invoke('costPayments:delete', id),
  },

  // Scheduled Payment methods
  scheduledPayments: {
    getByReservationId: (reservationId) => ipcRenderer.invoke('scheduledPayments:getByReservationId', reservationId),
    getPendingAndOverdue: () => ipcRenderer.invoke('scheduledPayments:getPendingAndOverdue'),
    generateSchedule: (scheduleData) => ipcRenderer.invoke('scheduledPayments:generateSchedule', scheduleData),
    markAsPaid: (paymentData) => ipcRenderer.invoke('scheduledPayments:markAsPaid', paymentData),
  },

  // Overdue Payment management methods
  overduePayments: {
    checkNow: () => ipcRenderer.invoke('overduePayments:checkNow'),
    getPeriodicStatus: () => ipcRenderer.invoke('overduePayments:getPeriodicStatus'),
    restart: () => ipcRenderer.invoke('overduePayments:restart'),
  },

  // Authentication methods
  auth: {
    hasPassword: () => ipcRenderer.invoke('auth:hasPassword'),
    setPassword: (password) => ipcRenderer.invoke('auth:setPassword', password),
    verifyPassword: (password) => ipcRenderer.invoke('auth:verifyPassword', password),
    changePassword: (currentPassword, newPassword) => ipcRenderer.invoke('auth:changePassword', { currentPassword, newPassword }),
    lock: () => ipcRenderer.invoke('auth:lock'),
    onLock: (callback) => ipcRenderer.on('app:lock', callback),
    removeAllListeners: (channel) => ipcRenderer.removeAllListeners(channel),
  },

  // Activation methods (license management)
  activation: {
    activate: (key, serverUrl) => ipcRenderer.invoke('activation:activate', { key, serverUrl }),
    deactivate: (serverUrl) => ipcRenderer.invoke('activation:deactivate', serverUrl),
    status: (serverUrl) => ipcRenderer.invoke('activation:status', serverUrl),
    loadLocal: () => ipcRenderer.invoke('activation:loadLocal'),
    isLicenseValid: () => ipcRenderer.invoke('activation:isLicenseValid'),
  },

  // Settings methods
  settings: {
    get: (key) => ipcRenderer.invoke('settings:get', key),
    set: (key, value) => ipcRenderer.invoke('settings:set', { key, value }),
    getLanguage: () => ipcRenderer.invoke('settings:getLanguage'),
    setLanguage: (language) => ipcRenderer.invoke('settings:setLanguage', language),
    getTheme: () => ipcRenderer.invoke('settings:getTheme'),
    setTheme: (theme) => ipcRenderer.invoke('settings:setTheme', theme),
    getPrimaryColor: () => ipcRenderer.invoke('settings:getPrimaryColor'),
    setPrimaryColor: (color) => ipcRenderer.invoke('settings:setPrimaryColor', color),
    getFontFamily: () => ipcRenderer.invoke('settings:getFontFamily'),
    setFontFamily: (fontFamily) => ipcRenderer.invoke('settings:setFontFamily', fontFamily),
    getFontSize: () => ipcRenderer.invoke('settings:getFontSize'),
    setFontSize: (fontSize) => ipcRenderer.invoke('settings:setFontSize', fontSize),
    getCurrencyFormat: () => ipcRenderer.invoke('settings:getCurrencyFormat'),
    setCurrencyFormat: (format) => ipcRenderer.invoke('settings:setCurrencyFormat', format),
    getDateFormat: () => ipcRenderer.invoke('settings:getDateFormat'),
    setDateFormat: (format) => ipcRenderer.invoke('settings:setDateFormat', format),
    getStartupPage: () => ipcRenderer.invoke('settings:getStartupPage'),
    setStartupPage: (page) => ipcRenderer.invoke('settings:setStartupPage', page),
    // Logo management methods
    getLogoPath: () => ipcRenderer.invoke('settings:getLogoPath'),
    setLogoPath: (logoPath) => ipcRenderer.invoke('settings:setLogoPath', logoPath),
    uploadLogo: () => ipcRenderer.invoke('settings:uploadLogo'),
    resetLogo: () => ipcRenderer.invoke('settings:resetLogo'),
  },

  // Window control methods
  window: {
    minimize: () => ipcRenderer.invoke('window:minimize'),
    toggleMaximize: () => ipcRenderer.invoke('window:toggleMaximize'),
    close: () => ipcRenderer.invoke('window:close'),
    isMaximized: () => ipcRenderer.invoke('window:isMaximized'),
  },

  // App control methods
  app: {
    restart: () => ipcRenderer.invoke('app:restart'),
    quit: () => ipcRenderer.invoke('app:quit'),
    getVersion: () => ipcRenderer.invoke('app:getVersion'),
  },

  // Database management methods
  database: {
    backup: () => ipcRenderer.invoke('database:backup'),
    restore: (backupPath) => ipcRenderer.invoke('database:restore', backupPath),
    getBackupsList: () => ipcRenderer.invoke('database:getBackupsList'),
    clear: () => ipcRenderer.invoke('database:clear'),
    export: () => ipcRenderer.invoke('database:export'),
    import: () => ipcRenderer.invoke('database:import'),
    // Enhanced export/import with localStorage data
    exportWithLocalStorage: (localStorageData) => ipcRenderer.invoke('database:exportWithLocalStorage', localStorageData),
    importWithLocalStorage: () => ipcRenderer.invoke('database:importWithLocalStorage'),
    getInfo: () => ipcRenderer.invoke('database:getInfo'),
    diagnose: () => ipcRenderer.invoke('database:diagnose'),
    forceReconnect: () => ipcRenderer.invoke('database:forceReconnect'),
  },

  // Notification methods
  notifications: {
    getAll: (filters) => ipcRenderer.invoke('notifications:getAll', filters),
    create: (notificationData) => ipcRenderer.invoke('notifications:create', notificationData),
    markAsRead: (id) => ipcRenderer.invoke('notifications:markAsRead', id),
    markAllAsRead: () => ipcRenderer.invoke('notifications:markAllAsRead'),
    delete: (id) => ipcRenderer.invoke('notifications:delete', id),
    getStats: () => ipcRenderer.invoke('notifications:getStats'),
    generateProactive: () => ipcRenderer.invoke('notifications:generateProactive'),
    cleanup: () => ipcRenderer.invoke('notifications:cleanup'),
    refreshAll: () => ipcRenderer.invoke('notifications:refreshAll'),
  },

  // Sync methods
  sync: {
    testConnection: () => ipcRenderer.invoke('sync:test-connection'),
    registerDevice: () => ipcRenderer.invoke('sync:register-device'),
    getStatus: () => ipcRenderer.invoke('sync:get-status'),
    setEndpoint: (endpoint) => ipcRenderer.invoke('sync:set-endpoint', endpoint),
    healthCheck: () => ipcRenderer.invoke('sync:health-check'),
    setApiKey: (apiKey) => ipcRenderer.invoke('sync:set-api-key', apiKey),
    clearConfig: () => ipcRenderer.invoke('sync:clear-config'),
    // Data sync
    pullEntity: (entityType) => ipcRenderer.invoke('sync:pull-entity', entityType),
    pushEntity: (entityType) => ipcRenderer.invoke('sync:push-entity', entityType),
    syncEntity: (entityType) => ipcRenderer.invoke('sync:sync-entity', entityType),
    syncAll: () => ipcRenderer.invoke('sync:sync-all'),
    getSyncState: (entityType) => ipcRenderer.invoke('sync:get-sync-state', entityType),
    uploadFullDatabase: () => ipcRenderer.invoke('sync:upload-full-database'),
  },

  // Update system methods
  updater: {
    checkForUpdates: () => ipcRenderer.invoke('updater:checkForUpdates'),
    downloadUpdate: () => ipcRenderer.invoke('updater:downloadUpdate'),
    quitAndInstall: () => ipcRenderer.invoke('updater:quitAndInstall'),
    getStatus: () => ipcRenderer.invoke('updater:getStatus'),
    setGitHubToken: (token) => ipcRenderer.invoke('updater:setGitHubToken', token),
    setRepository: (owner, repo) => ipcRenderer.invoke('updater:setRepository', { owner, repo }),
    // Update event listeners (pass only payload, not the event object)
    onCheckingForUpdate: (callback) => ipcRenderer.on('updater:checking-for-update', () => callback()),
    onUpdateAvailable: (callback) => ipcRenderer.on('updater:update-available', (_event, info) => callback(info)),
    onUpdateNotAvailable: (callback) => ipcRenderer.on('updater:update-not-available', (_event, info) => callback(info)),
    onDownloadStarted: (callback) => ipcRenderer.on('updater:download-started', () => callback()),
    onDownloadProgress: (callback) => ipcRenderer.on('updater:download-progress', (_event, progress) => callback(progress)),
    onUpdateDownloaded: (callback) => ipcRenderer.on('updater:update-downloaded', (_event, info) => callback(info)),
    onStalled: (callback) => ipcRenderer.on('updater:download-stalled', (_event, payload) => callback(payload)),
    onResumed: (callback) => ipcRenderer.on('updater:download-resumed', () => callback()),
    onError: (callback) => ipcRenderer.on('updater:error', (_event, err) => callback(err)),
    // Remove specific listeners (preferred)
    offCheckingForUpdate: (callback) => ipcRenderer.removeListener('updater:checking-for-update', callback),
    offUpdateAvailable: (callback) => ipcRenderer.removeListener('updater:update-available', callback),
    offUpdateNotAvailable: (callback) => ipcRenderer.removeListener('updater:update-not-available', callback),
    offDownloadStarted: (callback) => ipcRenderer.removeListener('updater:download-started', callback),
    offDownloadProgress: (callback) => ipcRenderer.removeListener('updater:download-progress', callback),
    offUpdateDownloaded: (callback) => ipcRenderer.removeListener('updater:update-downloaded', callback),
    offStalled: (callback) => ipcRenderer.removeListener('updater:download-stalled', callback),
    offResumed: (callback) => ipcRenderer.removeListener('updater:download-resumed', callback),
    offError: (callback) => ipcRenderer.removeListener('updater:error', callback),
    removeAllUpdateListeners: () => {
      ipcRenderer.removeAllListeners('updater:checking-for-update');
      ipcRenderer.removeAllListeners('updater:update-available');
      ipcRenderer.removeAllListeners('updater:update-not-available');
      ipcRenderer.removeAllListeners('updater:download-started');
      ipcRenderer.removeAllListeners('updater:download-progress');
      ipcRenderer.removeAllListeners('updater:update-downloaded');
      ipcRenderer.removeAllListeners('updater:download-stalled');
      ipcRenderer.removeAllListeners('updater:download-resumed');
      ipcRenderer.removeAllListeners('updater:error');
    },
  },

  // GitHub releases API methods
  github: {
    getLatestRelease: () => ipcRenderer.invoke('github:getLatestRelease'),
    getAllReleases: (options) => ipcRenderer.invoke('github:getAllReleases', options),
    testConnection: () => ipcRenderer.invoke('github:testConnection'),
    getRepositoryInfo: () => ipcRenderer.invoke('github:getRepositoryInfo'),
  },

  // Agent (Intermediary) methods
  agents: {
    getAll: () => ipcRenderer.invoke('agents:getAll'),
    getById: (id) => ipcRenderer.invoke('agents:getById', id),
    create: (agentData) => ipcRenderer.invoke('agents:create', agentData),
    update: (id, agentData) => ipcRenderer.invoke('agents:update', { id, ...agentData }),
    delete: (id) => ipcRenderer.invoke('agents:delete', id),
    addCustomer: (agentId, customerId) => ipcRenderer.invoke('agents:addCustomer', { agentId, customerId }),
    removeCustomer: (agentId, customerId) => ipcRenderer.invoke('agents:removeCustomer', { agentId, customerId }),
    getInvoiceData: (agentId) => ipcRenderer.invoke('agents:getInvoiceData', agentId),
  },

  // Agent Invoices methods
  agentInvoices: {
    getAllByAgent: (agentId) => ipcRenderer.invoke('agentInvoices:getAllByAgent', agentId),
    create: (invoiceData) => ipcRenderer.invoke('agentInvoices:create', invoiceData),
    update: (id, invoiceData) => ipcRenderer.invoke('agentInvoices:update', { id, ...invoiceData }),
    updateDiscount: (data) => ipcRenderer.invoke('agentInvoices:updateDiscount', data),
    delete: (id) => ipcRenderer.invoke('agentInvoices:delete', id),
    getPrintData: (invoiceId) => ipcRenderer.invoke('agentInvoices:getPrintData', invoiceId),
  },

  // Receipt Editor methods
  receipts: {
    openEditor: (data) => ipcRenderer.invoke('receipt:open', data),
    onData: (callback) => ipcRenderer.on('receipt:data', (_event, data) => callback(data)),
    removeDataListener: () => ipcRenderer.removeAllListeners('receipt:data'),
  },

  // Activation methods
  activation: {
    activate: (data) => ipcRenderer.invoke('activation:activate', data),
    deactivate: (serverUrl) => ipcRenderer.invoke('activation:deactivate', serverUrl),
    status: (serverUrl) => ipcRenderer.invoke('activation:status', serverUrl),
    loadLocal: () => ipcRenderer.invoke('activation:loadLocal'),
    isLicenseValid: () => ipcRenderer.invoke('activation:isLicenseValid'),
  },
});
