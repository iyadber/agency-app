import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import i18next from 'i18next';
import { useNavigation } from '../../contexts/NavigationContext';
import SystemNotificationsPanel from '../../components/notifications/SystemNotificationsPanel';
import PaymentModal from '../../components/modals/PaymentModal';
import CustomerModal from '../../components/modals/CustomerModal';
import ReservationModal from '../../components/modals/ReservationModal';
import TripModal from '../../components/modals/TripModal';
import CostModal from '../../components/modals/CostModal';
import { useNotification } from '../../contexts/NotificationContext';

const HomePage = () => {
  const { t } = useTranslation();
  const { push } = useNavigation();
  const { success } = useNotification();
  
  // State for dashboard data
  const [tripsData, setTripsData] = useState([]);
  const [reservationsData, setReservationsData] = useState([]);
  const [paymentsData, setPaymentsData] = useState([]);
  const [customersCount, setCustomersCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dashboardStats, setDashboardStats] = useState({
    totalTrips: 0,
    totalCustomers: 0,
    totalReservations: 0,
    totalRevenue: 0,
    pendingPayments: 0,
    revenueChange: 0,
    customerChange: 0,
    reservationChange: 0,
  });
  const [searchQuery, setSearchQuery] = useState('');

  // State for modals
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [isReservationModalOpen, setIsReservationModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isTripModalOpen, setIsTripModalOpen] = useState(false);
  const [isCostModalOpen, setIsCostModalOpen] = useState(false);
  const [isNotificationsModalOpen, setIsNotificationsModalOpen] = useState(false);
  const [notificationCount, setNotificationCount] = useState(0);

  // Cost categories and payment statuses for the modal
  const costCategories = [
    { value: 'flights', label: t('costs.categories.flights'), icon: '✈️' },
    { value: 'hotels', label: t('costs.categories.hotels'), icon: '🏨' },
    { value: 'transportation', label: t('costs.categories.transportation'), icon: '🚗' },
    { value: 'rent', label: t('costs.categories.rent'), icon: '🏢' },
    { value: 'salaries', label: t('costs.categories.salaries'), icon: '👥' },
    { value: 'electricity', label: t('costs.categories.electricity'), icon: '⚡' },
    { value: 'telephone', label: t('costs.categories.telephone'), icon: '📞' },
    { value: 'other', label: t('costs.categories.other'), icon: '📋' }
  ];

  const paymentStatuses = [
    { value: 'pending', label: t('costs.status.pending'), color: 'yellow' },
    { value: 'paid', label: t('costs.status.paid'), color: 'green' },
    { value: 'overdue', label: t('costs.status.overdue'), color: 'red' }
  ];

  // Fetch data on component mount
  useEffect(() => {
    const fetchDashboardData = async () => {
      setIsLoading(true);
      try {
        // Fetch trips data
        const tripsResponse = await window.api.trips.getAll();
        if (!tripsResponse.success) throw new Error(tripsResponse.error || t("common.error"));
        
        // Fetch reservations data with payment details
        const reservationsResponse = await window.api.reservations.getAllWithPaymentDetails();
        if (!reservationsResponse.success) throw new Error(reservationsResponse.error || t("common.error"));
        
        // Fetch payments data
        const paymentsResponse = await window.api.payments.getAll();
        if (!paymentsResponse.success) throw new Error(paymentsResponse.error || t("common.error"));
        
        // Fetch customers count
        const customersResponse = await window.api.customers.getAll();
        if (!customersResponse.success) throw new Error(customersResponse.error || t("common.error"));

        // Fetch unread notifications count
        const notificationsResponse = await window.api.notifications.getAll({ read: false });
        const unreadCount = notificationsResponse.success ? (notificationsResponse.data?.length || 0) : 0;

        // Set data
        setTripsData(tripsResponse.data || []);
        setReservationsData(reservationsResponse.data || []);
        setPaymentsData(paymentsResponse.data || []);
        setCustomersCount(customersResponse.data?.length || 0);
        setNotificationCount(unreadCount);
        
        // Calculate dashboard statistics
        const activeTrips = tripsResponse.data.filter(trip => trip.status === 'active').length;
        const totalRevenue = paymentsResponse.data.reduce((sum, payment) => sum + payment.amount, 0);
        const pendingPayments = reservationsResponse.data.filter(res => res.payment_status === 'pending' || res.payment_status === 'partial').length;
        
        // Calculate trend changes (mock data for demonstration)
        const revenueChange = 8.2; // 8.2% increase from last month
        const customerChange = 4.5; // 4.5% increase from last month
        const reservationChange = 12.7; // 12.7% increase from last month
        
        setDashboardStats({
          totalTrips: activeTrips,
          totalCustomers: customersResponse.data?.length || 0,
          totalReservations: reservationsResponse.data.length,
          totalRevenue: totalRevenue,
          pendingPayments: pendingPayments,
          revenueChange,
          customerChange,
          reservationChange
        });

      } catch (err) {
        console.error("Error fetching dashboard data:", err);
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    };

    fetchDashboardData();
  }, [t]);

  // Modal functions for quick actions
  const handleOpenCustomerModal = () => {
    setIsCustomerModalOpen(true);
  };

  const handleCloseCustomerModal = () => {
    setIsCustomerModalOpen(false);
  };

  const handleSaveCustomer = async (customerData) => {
    try {
      const response = await window.api.customers.create(customerData);
      
      if (response.success) {
        success(t('customer.createSuccess'));
        // Refresh dashboard data
        const customersResponse = await window.api.customers.getAll();
        if (customersResponse.success) {
          setCustomersCount(customersResponse.data?.length || 0);
        }
      } else {
        throw new Error(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error creating customer:', err);
      throw err;
    }
  };

  const handleOpenReservationModal = () => {
    setIsReservationModalOpen(true);
  };

  const handleCloseReservationModal = () => {
    setIsReservationModalOpen(false);
  };

  const handleOpenPaymentModal = () => {
    setIsPaymentModalOpen(true);
  };

  const handleClosePaymentModal = () => {
    setIsPaymentModalOpen(false);
  };

  const handleSavePayment = async (paymentData) => {
    try {
      const response = await window.api.payments.create(paymentData);
      
      if (response.success) {
        success(t('payment.createSuccess'));
        // Refresh dashboard data
        const paymentsResponse = await window.api.payments.getAll();
        if (paymentsResponse.success) {
          setPaymentsData(paymentsResponse.data || []);
          
          // Recalculate total revenue
          const totalRevenue = paymentsResponse.data.reduce((sum, payment) => sum + payment.amount, 0);
          setDashboardStats(prev => ({
            ...prev,
            totalRevenue
          }));
        }
      } else {
        throw new Error(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error creating payment:', err);
      throw err;
    }
  };

  const handleOpenTripModal = () => {
    setIsTripModalOpen(true);
  };

  const handleCloseTripModal = () => {
    setIsTripModalOpen(false);
  };

  const handleSaveTrip = async (tripData) => {
    try {
      const response = await window.api.trips.create(tripData);
      
      if (response.success) {
        success(t('trip.createSuccess'));
        // Refresh dashboard data
        const tripsResponse = await window.api.trips.getAll();
        if (tripsResponse.success) {
          setTripsData(tripsResponse.data || []);
          
          // Update active trips count
          const activeTrips = tripsResponse.data.filter(trip => trip.status === 'active').length;
          setDashboardStats(prev => ({
            ...prev,
            totalTrips: activeTrips
          }));
        }
      } else {
        throw new Error(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error creating trip:', err);
      throw err;
    }
  };

  // Navigation functions
  const handleNavigateToCustomerAdd = () => {
    // Option 1: Open the modal directly
    handleOpenCustomerModal();
    
    // Option 2: Navigate to customers page with state
    // push('/customers', { state: { openAddModal: true } });
  };

  const handleNavigateToReservationAdd = () => {
    // Option 1: Open the modal directly 
    handleOpenReservationModal();
    
    // Option 2: Navigate to reservations page with state
    // push('/reservations', { state: { openAddModal: true } });
  };

  const handleNavigateToPaymentAdd = () => {
    // Option 1: Open the modal directly
    handleOpenPaymentModal();
    
    // Option 2: Navigate to payments page with state
            // push('/recipes', { state: { openAddModal: true } });
  };

  const handleNavigateToTripAdd = () => {
    // Option 1: Open the modal directly
    handleOpenTripModal();
    
    // Option 2: Navigate to trips page with state
    // push('/trips', { state: { openAddModal: true } });
  };

  const handleNavigateToCostAdd = () => {
    // Open the cost modal directly instead of navigating
    setIsCostModalOpen(true);
  };

  const handleCloseCostModal = () => {
    setIsCostModalOpen(false);
  };

  const generateInvoiceNumber = () => {
    // Simple invoice number generation based on timestamp
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const timestamp = Date.now().toString().slice(-6);
    return `COST-${year}${month}-${timestamp}`;
  };

  const handleSaveCost = async (costData) => {
    try {
      const response = await window.api.costs.create(costData);
      
      if (response.success) {
        success(t('costs.createSuccess'));
        handleCloseCostModal();
      } else {
        throw new Error(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error creating cost:', err);
      throw err;
    }
  };

  const handleOpenNotificationsModal = () => {
    setIsNotificationsModalOpen(true);
  };

  const handleCloseNotificationsModal = async () => {
    setIsNotificationsModalOpen(false);
    // Refresh notification count after closing modal
    try {
      const notificationsResponse = await window.api.notifications.getAll({ read: false });
      const unreadCount = notificationsResponse.success ? (notificationsResponse.data?.length || 0) : 0;
      setNotificationCount(unreadCount);
    } catch (err) {
      console.error('Error refreshing notification count:', err);
    }
  };
  
  // Search handling
  const handleSearch = (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    
    // Implement global search - this is a simplified version
    // In a real app, you would search across all entities
    if (searchQuery.includes("customer")) {
      push('/customers', { state: { searchQuery: encodeURIComponent(searchQuery) } });
    } else if (searchQuery.includes("trip")) {
      push('/trips', { state: { searchQuery: encodeURIComponent(searchQuery) } });
    } else if (searchQuery.includes("reservation")) {
      push('/reservations', { state: { searchQuery: encodeURIComponent(searchQuery) } });
    } else if (searchQuery.includes("recipe")) {
              push('/recipes', { state: { searchQuery: encodeURIComponent(searchQuery) } });
    } else {
      // Default to customer search if no specific entity mentioned
      push('/customers', { state: { searchQuery: encodeURIComponent(searchQuery) } });
    }
  };

  // Format currency
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('ar-DZ', {
      style: 'currency',
      currency: 'DZD',
      minimumFractionDigits: 2
    }).format(amount);
  };

  // Get greeting based on time of day
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return t('greeting.morning');
    if (hour < 18) return t('greeting.afternoon');
    return t('greeting.evening');
  };

  // Loading state with skeleton
  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        {/* Header skeleton */}
        <div className="flex justify-between items-center">
          <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-1/3"></div>
          <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-1/4"></div>
        </div>
        
        {/* Search skeleton */}
        <div className="h-12 bg-gray-200 dark:bg-gray-700 rounded w-full"></div>
        
        {/* Stats skeletons */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-5">
              <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2 mb-2"></div>
              <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded w-1/3"></div>
            </div>
          ))}
        </div>
        
        {/* Chart and side panel skeletons */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <div className="bg-white dark:bg-gray-800 p-5 rounded-lg shadow-md">
              <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/3 mb-4"></div>
              <div className="h-60 bg-gray-200 dark:bg-gray-700 rounded"></div>
            </div>
          </div>
          
          {/* Side panel skeleton */}
          <div className="space-y-6">
            <div className="bg-white dark:bg-gray-800 p-5 rounded-lg shadow-md">
              <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/3 mb-4"></div>
              <div className="grid grid-cols-2 gap-4">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="h-24 bg-gray-200 dark:bg-gray-700 rounded"></div>
                ))}
              </div>
            </div>
            <div className="bg-white dark:bg-gray-800 p-5 rounded-lg shadow-md">
              <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/3 mb-4"></div>
              <div className="h-60 bg-gray-200 dark:bg-gray-700 rounded"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900 p-4 rounded-lg">
        <div className="flex">
          <div className="flex-shrink-0">
            <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
          </div>
          <div className="ml-3">
            <h3 className="text-sm font-medium text-red-800 dark:text-red-200">{t('common.error')}</h3>
            <div className="mt-2 text-sm text-red-700 dark:text-red-300">
              <p>{error}</p>
            </div>
            <div className="mt-4">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center px-3 py-2 border border-transparent text-sm leading-4 font-medium rounded-md shadow-sm text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
              >
                {t('common.retry')}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Dashboard header with welcome message and date */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 bg-gradient-to-r from-blue-500 to-purple-600 text-white p-6 rounded-xl shadow-lg">
        <div>
          <h1 className="text-2xl font-bold mb-1">
            {getGreeting()}
          </h1>
          <p className="text-blue-100">
            {t('home.dashboardWelcome')}
          </p>
        </div>
        <div className="mt-4 sm:mt-0 flex items-center space-x-4">
          <div className="text-right">
            <span className="block text-sm text-blue-100">
              {new Date().toLocaleDateString(i18next.language, { 
                weekday: 'long', 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric' 
              })}
            </span>
            <span className="block text-xl font-medium">
              {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
          
          {/* Notifications Icon */}
          <button
            onClick={handleOpenNotificationsModal}
            className="relative p-2 bg-white/20 hover:bg-white/30 rounded-full transition-colors duration-200"
            aria-label={t('dashboard.notifications')}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" style={{overflow: 'initial'}}>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-3.5-3.5a.5.5 0 0 1 0-.7L20 9V7a8 8 0 1 0-16 0v2l3.5 3.8a.5.5 0 0 1 0 .7L4 17h5m6 0v1a3 3 0 1 1-6 0v-1m6 0H9" />
            </svg>
            {notificationCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center">
                {notificationCount > 99 ? '99+' : notificationCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Global search bar */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-4">
        <form onSubmit={handleSearch} className="flex">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-grow px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-l-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400"
            placeholder={t('home.searchPlaceholder')}
            aria-label={t('home.search')}
          />
          <button
            type="submit"
            className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-r-lg focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors duration-150"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </button>
        </form>
      </div>

      {/* Quick Actions */}
      <div className="bg-white dark:bg-gray-800 p-8 rounded-lg shadow-md">
        <h2 className="text-xl font-semibold mb-6 text-gray-800 dark:text-white text-center">{t('dashboard.quickActions')}</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
          <button 
            onClick={handleNavigateToCustomerAdd}
            className="flex flex-col items-center justify-center p-6 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-900 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-all transform hover:scale-105 hover:shadow-lg"
            aria-label={t('actions.addCustomer')}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-blue-600 dark:text-blue-400 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
            </svg>
            <span className="text-sm font-medium text-gray-700 dark:text-gray-200 text-center">{t('actions.addCustomer')}</span>
          </button>
          
          <button 
            onClick={handleNavigateToReservationAdd}
            className="flex flex-col items-center justify-center p-6 bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-900 rounded-lg hover:bg-purple-100 dark:hover:bg-purple-900/40 transition-all transform hover:scale-105 hover:shadow-lg"
            aria-label={t('actions.addReservation')}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-purple-600 dark:text-purple-400 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span className="text-sm font-medium text-gray-700 dark:text-gray-200 text-center">{t('actions.addReservation')}</span>
          </button>
          
          <button 
            onClick={handleNavigateToPaymentAdd}
            className="flex flex-col items-center justify-center p-6 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-900 rounded-lg hover:bg-green-100 dark:hover:bg-green-900/40 transition-all transform hover:scale-105 hover:shadow-lg"
            aria-label={t('actions.addPayment')}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-green-600 dark:text-green-400 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2z" />
            </svg>
            <span className="text-sm font-medium text-gray-700 dark:text-gray-200 text-center">{t('actions.addPayment')}</span>
          </button>
          
          <button 
            onClick={handleNavigateToTripAdd}
            className="flex flex-col items-center justify-center p-6 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-900 rounded-lg hover:bg-yellow-100 dark:hover:bg-yellow-900/40 transition-all transform hover:scale-105 hover:shadow-lg"
            aria-label={t('actions.addTrip')}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-yellow-600 dark:text-yellow-400 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
            <span className="text-sm font-medium text-gray-700 dark:text-gray-200 text-center">{t('actions.addTrip')}</span>
          </button>
          
          <button 
            onClick={handleNavigateToCostAdd}
            className="flex flex-col items-center justify-center p-6 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-900 rounded-lg hover:bg-orange-100 dark:hover:bg-orange-900/40 transition-all transform hover:scale-105 hover:shadow-lg"
            aria-label={t('actions.addCost')}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-orange-600 dark:text-orange-400 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
            </svg>
            <span className="text-sm font-medium text-gray-700 dark:text-gray-200 text-center">{t('actions.addCost')}</span>
          </button>
        </div>
      </div>



      {/* Modals */}
      <CustomerModal
        isOpen={isCustomerModalOpen}
        onClose={handleCloseCustomerModal}
        onSave={handleSaveCustomer}
      />

      <ReservationModal
        isOpen={isReservationModalOpen}
        onClose={handleCloseReservationModal}
      />

      <PaymentModal
        isOpen={isPaymentModalOpen}
        onClose={handleClosePaymentModal}
        onSave={handleSavePayment}
      />

      <TripModal
        isOpen={isTripModalOpen}
        onClose={handleCloseTripModal}
        onSave={handleSaveTrip}
      />

      <CostModal
        isOpen={isCostModalOpen}
        onClose={handleCloseCostModal}
        onSave={handleSaveCost}
        categories={costCategories}
        paymentStatuses={paymentStatuses}
        generateInvoiceNumber={generateInvoiceNumber}
        cost={null}
        trips={tripsData}
      />

      {/* Notifications Modal */}
      {isNotificationsModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
            <div className="fixed inset-0 transition-opacity" aria-hidden="true">
              <div className="absolute inset-0 bg-gray-500 opacity-75" onClick={handleCloseNotificationsModal}></div>
            </div>

            <span className="hidden sm:inline-block sm:align-middle sm:h-screen" aria-hidden="true">&#8203;</span>

            <div className="inline-block align-bottom bg-white dark:bg-gray-800 rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-4xl sm:w-full">
              <div className="bg-white dark:bg-gray-800 px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center">
                    <div className="mx-auto flex-shrink-0 flex items-center justify-center h-12 w-12 rounded-full bg-blue-100 dark:bg-blue-900 sm:mx-0 sm:h-10 sm:w-10">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-blue-600 dark:text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-3.5-3.5a.5.5 0 0 1 0-.7L20 9V7a8 8 0 1 0-16 0v2l3.5 3.8a.5.5 0 0 1 0 .7L4 17h5m6 0v1a3 3 0 1 1-6 0v-1m6 0H9" />
                      </svg>
                    </div>
                    <div className="ml-4">
                      <h3 className="text-lg leading-6 font-medium text-gray-900 dark:text-white">
                        {t('dashboard.notifications')}
                      </h3>
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        {t('dashboard.allNotifications')}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={handleCloseNotificationsModal}
                    className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                  >
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
                
                <div className="max-h-96 overflow-y-auto">
                  <SystemNotificationsPanel maxItems={50} showManagement={true} />
                </div>
              </div>

              <div className="bg-gray-50 dark:bg-gray-700 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
                <button
                  type="button"
                  onClick={handleCloseNotificationsModal}
                  className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-blue-600 text-base font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 sm:ml-3 sm:w-auto sm:text-sm"
                >
                  {t('common.close')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HomePage; 