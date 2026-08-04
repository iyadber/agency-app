import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNotification } from '../../contexts/NotificationContext';
import ReservationModal from '../../components/modals/ReservationModal';
import ReservationDetailsModal from '../../components/modals/ReservationDetailsModal';
import { formatCurrencySync, formatDateSync } from '../../utils/formatters';

const ReservationsPage = () => {
  const { t } = useTranslation();
  const { success, error: showError } = useNotification();
  
  const [reservations, setReservations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('all');
  const [paymentTypeFilter, setPaymentTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('active');
  const [error, setError] = useState(null);
  
  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [selectedReservation, setSelectedReservation] = useState(null);
  const [selectedReservationId, setSelectedReservationId] = useState(null);

  // Fetch reservations on component mount
  useEffect(() => {
    fetchReservations();
  }, []);

  // Fetch reservations from the database
  const fetchReservations = async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      const response = await window.api.reservations.getAllWithPaymentDetails();
      
      if (response.success) {
        setReservations(response.data || []);
      } else {
        setError(response.error || t('common.error'));
        showError(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error fetching reservations:', err);
      setError(err.message || t('common.error'));
      showError(err.message || t('common.error'));
    } finally {
      setIsLoading(false);
    }
  };

  // Open modal for adding a new reservation
  const handleAddReservation = () => {
    setSelectedReservation(null);
    setIsModalOpen(true);
  };

  // Open modal for editing an existing reservation
  const handleEditReservation = (reservation) => {
    setSelectedReservation(reservation);
    setIsModalOpen(true);
  };

  // Open modal for viewing reservation details
  const handleViewReservationDetails = (reservationId) => {
    setSelectedReservationId(reservationId);
    setIsDetailsModalOpen(true);
  };

  // Handle closing the modal and refreshing data if needed
  const handleModalClose = (refreshData = false) => {
    setIsModalOpen(false);
    setSelectedReservation(null);
    
    if (refreshData) {
      fetchReservations();
    }
  };

  // Handle closing the details modal
  const handleDetailsModalClose = () => {
    setIsDetailsModalOpen(false);
    setSelectedReservationId(null);
  };

  // Handle delete reservation
  const handleDeleteReservation = async (id) => {
    if (window.confirm(t('reservation.deleteConfirm'))) {
      try {
        setError(null);
        
        const response = await window.api.reservations.delete(id);
        
        if (response.success) {
          // Remove reservation from local state
          setReservations(reservations.filter(r => r.id !== id));
          success(t('reservation.deleteSuccess'));
        } else {
          setError(response.error || t('common.error'));
          showError(response.error || t('common.error'));
        }
      } catch (err) {
        console.error('Error deleting reservation:', err);
        setError(err.message || t('common.error'));
        showError(err.message || t('common.error'));
      }
    }
  };

  // Handle cancel reservation
  const handleCancelReservation = async (id) => {
    if (window.confirm(t('reservation.cancelConfirm'))) {
      try {
        setError(null);
        
        const response = await window.api.reservations.cancel(id);
        
        if (response.success) {
          // Update reservation in local state
          const updatedReservations = reservations.map(r => 
            r.id === id ? { ...r, status: 'canceled' } : r
          );
          setReservations(updatedReservations);
          success(t('reservation.cancelSuccess'));
        } else {
          setError(response.error || t('common.error'));
          showError(response.error || t('common.error'));
        }
      } catch (err) {
        console.error('Error canceling reservation:', err);
        setError(err.message || t('common.error'));
        showError(err.message || t('common.error'));
      }
    }
  };

  // Filter reservations based on search term, payment status, payment type, and reservation status
  const filteredReservations = reservations.filter(reservation => {
    // Filter by search term (matching customer name, trip location)
    const matchesSearch = searchTerm === '' || 
      reservation.trip?.location?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      reservation.customers?.some(c => 
        `${c.customer?.name} ${c.customer?.surname}`.toLowerCase().includes(searchTerm.toLowerCase())
      ) ||
      String(reservation.id).includes(searchTerm);
    
    // Filter by payment status
    const matchesPaymentStatus = paymentStatusFilter === 'all' || reservation.payment_status === paymentStatusFilter;
    
    // Filter by payment type
    const matchesPaymentType = paymentTypeFilter === 'all' || reservation.payment_type === paymentTypeFilter;

    // Filter by reservation status
    const matchesStatus = statusFilter === 'all' || reservation.status === statusFilter;
    
    return matchesSearch && matchesPaymentStatus && matchesPaymentType && matchesStatus;
  });

  // Format price with currency using centralized utility
  const formatPrice = (price) => {
    return formatCurrencySync(price);
  };

  // Format date
  const formatDate = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString();
  };

  // Get customer names for a reservation
  const getCustomerNames = (reservation) => {
    if (!reservation?.customers) return '-';
    
    return reservation.customers.map(({ customer }) => 
      `${customer.name} ${customer.surname}`
    ).join(', ');
  };

  // Get status badge class based on payment status
  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300';
      case 'partial':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300';
      default:
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300';
    }
  };

  // Get reservation status badge class
  const getReservationStatusBadgeClass = (status) => {
    switch (status) {
      case 'active':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300';
      case 'canceled':
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300';
      default:
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300';
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 animate-fade-in p-2 sm:p-0">
      {/* Page header with gradient background */}
      <div className="flex flex-col items-start justify-between bg-gradient-to-r from-purple-500 to-indigo-600 text-white p-3 sm:p-4 md:p-6 rounded-lg sm:rounded-xl shadow-lg">
        <div className="w-full mb-3 sm:mb-4">
          <h1 className="text-xl sm:text-2xl font-bold mb-1 sm:mb-2">
            {t('nav.reservations')}
          </h1>
          <p className="text-purple-100 text-sm sm:text-base">
            {t('common.showing')}: <span className="font-semibold">{filteredReservations.length}</span> {t('common.results')}
          </p>
        </div>
        <button 
          onClick={handleAddReservation}
          className="w-full sm:w-auto flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 text-white py-2.5 sm:py-3 px-4 rounded-lg focus:outline-none focus:ring-2 focus:ring-white/50 focus:ring-offset-1 focus:ring-offset-purple-600 transition-all duration-200 text-sm sm:text-base min-h-[44px]"
          aria-label={t('reservation.addNew')}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 sm:h-5 sm:w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
          <span>{t('reservation.addNew')}</span>
        </button>
      </div>

      {/* Error message */}
      {error && (
        <div className="rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900 p-3 sm:p-4 animate-fade-in mx-2 sm:mx-0">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-4 w-4 sm:h-5 sm:w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.293 1.293a.75.75 0 101.06 1.06L10 11.06l1.293 1.293a.75.75 0 101.06-1.06L11.06 10l1.293-1.293a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm text-red-700 dark:text-red-200">{error}</p>
            </div>
          </div>
        </div>
      )}

      {/* Search and filter section */}
      <div className="bg-white dark:bg-gray-800 rounded-lg sm:rounded-xl p-3 sm:p-4 md:p-6 shadow-md mx-2 sm:mx-0">
        <div className="flex flex-col space-y-3 sm:space-y-4">
          {/* Search input */}
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <svg className="h-4 w-4 sm:h-5 sm:w-5 text-gray-400 dark:text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <input
              type="text"
              placeholder={t('common.search')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="block w-full pl-9 sm:pl-10 pr-3 sm:pr-4 py-2.5 sm:py-3 text-sm sm:text-base border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500 transition-all duration-200 min-h-[44px]"
              aria-label={t('common.search')}
            />
          </div>

          {/* Filters */}
          <div className="grid grid-cols-1 gap-3 sm:gap-4 xs:grid-cols-2 md:grid-cols-3">
            <select 
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="block w-full px-3 sm:px-4 py-2.5 sm:py-3 text-sm sm:text-base border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500 transition-all duration-200 min-h-[44px]"
              aria-label={t('common.status')}
            >
              <option value="all">{t('common.status')}: {t('common.all')}</option>
              <option value="active">{t('reservation.status.active')}</option>
              <option value="canceled">{t('reservation.status.canceled')}</option>
            </select>

            <select 
              value={paymentStatusFilter}
              onChange={(e) => setPaymentStatusFilter(e.target.value)}
              className="block w-full px-3 sm:px-4 py-2.5 sm:py-3 text-sm sm:text-base border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500 transition-all duration-200 min-h-[44px]"
              aria-label={t('reservation.paymentStatus')}
            >
              <option value="all">{t('reservation.paymentStatus')}: {t('common.all')}</option>
              <option value="pending">{t('reservation.status.pending')}</option>
              <option value="partial">{t('reservation.status.partial')}</option>
              <option value="completed">{t('reservation.status.completed')}</option>
            </select>

            <select 
              value={paymentTypeFilter}
              onChange={(e) => setPaymentTypeFilter(e.target.value)}
              className="block w-full px-3 sm:px-4 py-2.5 sm:py-3 text-sm sm:text-base border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500 transition-all duration-200 min-h-[44px] xs:col-span-2 md:col-span-1"
              aria-label={t('reservation.paymentType.title')}
            >
              <option value="all">{t('reservation.paymentType.title')}: {t('common.all')}</option>
              <option value="debit">{t('reservation.paymentType.debit')}</option>
              <option value="full">{t('reservation.paymentType.full')}</option>
              <option value="installments">{t('reservation.paymentType.installments')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Reservations data grid */}
      <div className="bg-white dark:bg-gray-800 rounded-lg sm:rounded-xl shadow-md overflow-hidden mx-2 sm:mx-0">
        {/* Desktop table view */}
        <div className="overflow-x-auto overflow-y-auto hidden lg:block max-h-[calc(100vh-20rem)]">
          <table className="min-w-full table-fixed divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-700 sticky top-0 z-10">
              <tr>
                <th className="w-1/6 px-3 sm:px-4 md:px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  {t('trip.location')}
                </th>
                <th className="w-1/5 px-3 sm:px-4 md:px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  {t('customer.name')}
                </th>
                <th className="w-1/6 px-3 sm:px-4 md:px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  {t('reservation.reservationDate')}
                </th>
                <th className="w-1/8 px-3 sm:px-4 md:px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  {t('reservation.adjustedPrice')}
                </th>
                <th className="w-1/8 px-3 sm:px-4 md:px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  {t('reservation.paymentStatus')}
                </th>
                <th className="w-1/8 px-3 sm:px-4 md:px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  {t('common.status')}
                </th>
                <th className="w-1/6 px-3 sm:px-4 md:px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  {t('common.actions')}
                </th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
              {isLoading ? (
                <tr>
                  <td colSpan="7" className="px-6 py-12 text-center">
                    <div className="flex flex-col items-center justify-center">
                      <div className="animate-spin rounded-full h-10 w-10 sm:h-12 sm:w-12 border-t-2 border-b-2 border-primary-500 mb-3"></div>
                      <p className="text-sm text-gray-500 dark:text-gray-400">{t('common.loading')}</p>
                    </div>
                  </td>
                </tr>
              ) : filteredReservations.length > 0 ? (
                filteredReservations.map(reservation => (
                  <tr key={reservation.id} className={`hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors duration-150 ${
                    reservation.status === 'canceled' ? 'bg-gray-50 dark:bg-gray-700/50' : ''
                  }`}>
                    <td className="px-3 sm:px-4 md:px-6 py-4 text-sm font-medium text-gray-900 dark:text-white">
                      <div className="truncate max-w-[120px]" title={reservation.trip?.location || '-'}>
                        {reservation.trip?.location || '-'}
                      </div>
                    </td>
                    <td className="px-3 sm:px-4 md:px-6 py-4 text-sm text-gray-700 dark:text-gray-200">
                      <div className="truncate max-w-[150px]" title={getCustomerNames(reservation)}>
                        {getCustomerNames(reservation)}
                      </div>
                      {reservation.agent && (
                        <div className="mt-1">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/60">
                            🤝 {reservation.agent.name}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="px-3 sm:px-4 md:px-6 py-4 whitespace-nowrap text-sm text-gray-700 dark:text-gray-200">
                      {formatDate(reservation.reservation_date)}
                    </td>
                    <td className="px-3 sm:px-4 md:px-6 py-4 whitespace-nowrap text-sm text-gray-700 dark:text-gray-200">
                      {formatPrice(reservation.adjusted_price)}
                    </td>
                    <td className="px-3 sm:px-4 md:px-6 py-4 whitespace-nowrap">
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusBadgeClass(reservation.payment_status)}`}>
                        {t(`reservation.status.${reservation.payment_status}`)}
                      </span>
                    </td>
                    <td className="px-3 sm:px-4 md:px-6 py-4 whitespace-nowrap">
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${getReservationStatusBadgeClass(reservation.status)}`}>
                        {t(`reservation.status.${reservation.status}`)}
                      </span>
                    </td>
                    <td className="px-3 sm:px-4 md:px-6 py-4 whitespace-nowrap">
                      <div className="flex flex-wrap gap-1">
                        <button 
                          className="inline-flex items-center px-2 py-1 border border-transparent text-xs font-medium rounded text-indigo-700 bg-indigo-100 hover:bg-indigo-200 dark:text-indigo-100 dark:bg-indigo-900/50 dark:hover:bg-indigo-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-all duration-200"
                          onClick={() => handleViewReservationDetails(reservation.id)}
                        >
                          {t('common.view')}
                        </button>
                        {reservation.status !== 'canceled' && (
                          <>
                            <button 
                              className="inline-flex items-center px-2 py-1 border border-transparent text-xs font-medium rounded text-blue-700 bg-blue-100 hover:bg-blue-200 dark:text-blue-100 dark:bg-blue-900/50 dark:hover:bg-blue-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-all duration-200"
                              onClick={() => handleEditReservation(reservation)}
                            >
                              {t('common.update')}
                            </button>
                            <button
                              className="inline-flex items-center px-2 py-1 border border-transparent text-xs font-medium rounded text-orange-700 bg-orange-100 hover:bg-orange-200 dark:text-orange-100 dark:bg-orange-900/50 dark:hover:bg-orange-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-orange-500 transition-all duration-200"
                              onClick={() => handleCancelReservation(reservation.id)}
                            >
                              {t('common.cancel')}
                            </button>
                            <button 
                              className="inline-flex items-center px-2 py-1 border border-transparent text-xs font-medium rounded text-red-700 bg-red-100 hover:bg-red-200 dark:text-red-100 dark:bg-red-900/50 dark:hover:bg-red-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 transition-all duration-200"
                              onClick={() => handleDeleteReservation(reservation.id)}
                            >
                              {t('common.delete')}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="px-6 py-12 text-center">
                    <div className="flex flex-col items-center justify-center">
                      <svg className="h-10 w-10 sm:h-12 sm:w-12 text-gray-400 dark:text-gray-500 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      <p className="text-gray-500 dark:text-gray-400 font-medium text-sm sm:text-base">
                        {searchTerm || paymentStatusFilter !== 'all' || paymentTypeFilter !== 'all' || statusFilter !== 'all' 
                          ? t('common.noSearchResults') 
                          : t('common.noData')
                        }
                      </p>
                      {(searchTerm || paymentStatusFilter !== 'all' || paymentTypeFilter !== 'all' || statusFilter !== 'all') && (
                        <button 
                          className="mt-3 inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-md text-blue-700 bg-blue-100 hover:bg-blue-200 dark:text-blue-100 dark:bg-blue-900/50 dark:hover:bg-blue-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 min-h-[32px]"
                          onClick={() => {
                            setSearchTerm('');
                            setPaymentStatusFilter('all');
                            setPaymentTypeFilter('all');
                            setStatusFilter('all');
                          }}
                        >
                          {t('common.clearSearch')}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Tablet/Mobile card views */}
        <div className="lg:hidden divide-y divide-gray-200 dark:divide-gray-700 max-h-[calc(100vh-20rem)] overflow-y-auto">
          {isLoading ? (
            <div className="py-8 flex flex-col items-center justify-center">
              <div className="animate-spin rounded-full h-8 w-8 sm:h-10 sm:w-10 border-t-2 border-b-2 border-primary-500 mb-2"></div>
              <p className="text-sm text-gray-500 dark:text-gray-400">{t('common.loading')}</p>
            </div>
          ) : filteredReservations.length > 0 ? (
            filteredReservations.map(reservation => (
              <div 
                key={reservation.id} 
                className={`p-3 sm:p-4 ${
                  reservation.status === 'canceled' 
                    ? 'bg-gray-50 dark:bg-gray-700/50' 
                    : 'bg-white dark:bg-gray-800'
                } transition-colors duration-200 hover:bg-gray-50 dark:hover:bg-gray-600/50`}
              >
                <div className="space-y-3">
                  {/* Header with location and ID */}
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium text-gray-900 dark:text-white text-sm sm:text-base truncate">
                        {reservation.trip?.location || '-'}
                      </h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                        ID: {reservation.id}
                      </p>
                    </div>
                  </div>

                  {/* Status badges */}
                  <div className="flex flex-wrap gap-2">
                    <span className={`inline-flex items-center px-2 py-1 text-xs font-medium rounded-full ${getStatusBadgeClass(reservation.payment_status)}`}>
                      {t(`reservation.status.${reservation.payment_status}`)}
                    </span>
                    <span className={`inline-flex items-center px-2 py-1 text-xs font-medium rounded-full ${getReservationStatusBadgeClass(reservation.status)}`}>
                      {t(`reservation.status.${reservation.status}`)}
                    </span>
                  </div>

                  {/* Customer and details info */}
                  <div className="text-sm space-y-2">
                    <div className="space-y-1">
                      <p className="text-gray-600 dark:text-gray-300">
                        <span className="font-medium text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
                          {t('customer.name')}:
                        </span>
                      </p>
                      <p className="text-gray-900 dark:text-white break-words text-sm">
                        {getCustomerNames(reservation)}
                      </p>
                    </div>
                    
                    <div className="grid grid-cols-1 xs:grid-cols-2 gap-2 pt-2 border-t border-gray-100 dark:border-gray-600">
                      <div>
                        <p className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400 font-medium">
                          {t('reservation.reservationDate')}
                        </p>
                        <p className="text-sm text-gray-900 dark:text-white mt-1">
                          {formatDate(reservation.reservation_date)}
                        </p>
                      </div>
                      <div className="xs:text-right">
                        <p className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400 font-medium">
                          {t('reservation.adjustedPrice')}
                        </p>
                        <p className="text-base font-semibold text-gray-900 dark:text-white mt-1">
                          {formatPrice(reservation.adjusted_price)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div className="pt-3 border-t border-gray-100 dark:border-gray-600">
                    <div className="grid grid-cols-1 gap-2">
                      {/* Primary action - View details */}
                      <button 
                        className="w-full flex items-center justify-center gap-2 px-3 py-2.5 text-sm font-medium rounded-lg text-indigo-700 bg-indigo-100 hover:bg-indigo-200 dark:text-indigo-100 dark:bg-indigo-900/50 dark:hover:bg-indigo-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-all duration-200 min-h-[44px]"
                        onClick={() => handleViewReservationDetails(reservation.id)}
                      >
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                        {t('common.view')} {t('common.details')}
                      </button>
                      
                      {/* Secondary actions */}
                      {reservation.status !== 'canceled' && (
                        <div className="grid grid-cols-2 gap-2">
                          <button 
                            className="flex items-center justify-center gap-1 px-3 py-2 text-sm font-medium rounded-lg text-blue-700 bg-blue-100 hover:bg-blue-200 dark:text-blue-100 dark:bg-blue-900/50 dark:hover:bg-blue-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-all duration-200 min-h-[40px]"
                            onClick={() => handleEditReservation(reservation)}
                          >
                            <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                            {t('common.update')}
                          </button>
                          <button
                            className="flex items-center justify-center gap-1 px-3 py-2 text-sm font-medium rounded-lg text-orange-700 bg-orange-100 hover:bg-orange-200 dark:text-orange-100 dark:bg-orange-900/50 dark:hover:bg-orange-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-orange-500 transition-all duration-200 min-h-[40px]"
                            onClick={() => handleCancelReservation(reservation.id)}
                          >
                            <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                            {t('common.cancel')}
                          </button>
                        </div>
                      )}
                      
                      {/* Dangerous action - Delete */}
                      {reservation.status !== 'canceled' && (
                        <button 
                          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium rounded-lg text-red-700 bg-red-100 hover:bg-red-200 dark:text-red-100 dark:bg-red-900/50 dark:hover:bg-red-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 transition-all duration-200 min-h-[40px]"
                          onClick={() => handleDeleteReservation(reservation.id)}
                        >
                          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                          {t('common.delete')}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="py-8 px-4 flex flex-col items-center justify-center">
              <svg className="h-12 w-12 text-gray-400 dark:text-gray-500 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <p className="text-sm text-gray-500 dark:text-gray-400 font-medium text-center mb-3">
                {searchTerm || paymentStatusFilter !== 'all' || paymentTypeFilter !== 'all' || statusFilter !== 'all' 
                  ? t('common.noSearchResults') 
                  : t('common.noData')
                }
              </p>
              {(searchTerm || paymentStatusFilter !== 'all' || paymentTypeFilter !== 'all' || statusFilter !== 'all') && (
                <button 
                  className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-lg text-blue-700 bg-blue-100 hover:bg-blue-200 dark:text-blue-100 dark:bg-blue-900/50 dark:hover:bg-blue-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 min-h-[44px]"
                  onClick={() => {
                    setSearchTerm('');
                    setPaymentStatusFilter('all');
                    setPaymentTypeFilter('all');
                    setStatusFilter('all');
                  }}
                >
                  {t('common.clearSearch')}
                </button>
              )}
            </div>
          )}
        </div>
        
        {/* Pagination/Results count */}
        {filteredReservations.length > 0 && (
          <div className="px-3 sm:px-4 md:px-6 py-3 flex items-center justify-between border-t border-gray-200 dark:border-gray-700">
            <div className="flex-1 flex items-center justify-center sm:justify-between">
              <p className="text-sm text-gray-700 dark:text-gray-300 text-center sm:text-left">
                {t('common.showing')} <span className="font-medium">{filteredReservations.length}</span> {t('common.results')}
              </p>
            </div>
          </div>
        )}
      </div>
      
      {/* Reservation Modal */}
      <ReservationModal
        isOpen={isModalOpen}
        onClose={handleModalClose}
        reservation={selectedReservation}
      />

      {/* Reservation Details Modal */}
      <ReservationDetailsModal
        isOpen={isDetailsModalOpen}
        onClose={handleDetailsModalClose}
        reservationId={selectedReservationId}
      />
    </div>
  );
};

export default ReservationsPage;