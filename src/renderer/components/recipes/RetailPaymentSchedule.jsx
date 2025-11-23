import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNotification } from '../../contexts/NotificationContext';
import { formatCurrencySync, formatDateSync } from '../../utils/formatters';

const RetailPaymentSchedule = () => {
  const { t } = useTranslation();
  const { success, error: showError, warning } = useNotification();
  
  // State variables
  const [scheduledPayments, setScheduledPayments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedPaymentId, setSelectedPaymentId] = useState(null);
  const [reservations, setReservations] = useState([]);
  const [selectedReservationId, setSelectedReservationId] = useState('');
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentFormData, setPaymentFormData] = useState({
    amount: '',
    payment_method: 'hand',
    reference_number: '',
    notes: ''
  });

  // Fetch pending and overdue scheduled payments on component mount
  useEffect(() => {
    fetchPendingAndOverdue();
    fetchReservations();
  }, []);

  // Fetch reservations for the filter
  const fetchReservations = async () => {
    try {
      const response = await window.api.reservations.getAllWithPaymentDetails();
      if (response.success) {
        // Only include reservations with retail payment type
        const retailReservations = response.data.filter(res => res.payment_type === 'installments');
        setReservations(retailReservations);
      } else {
        showError(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error fetching reservations:', err);
      showError(err.message || t('common.error'));
    }
  };

  // Fetch all pending and overdue scheduled payments
  const fetchPendingAndOverdue = async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      const response = await window.api.scheduledPayments.getPendingAndOverdue();
      
      if (response.success) {
        setScheduledPayments(response.data || []);
      } else {
        setError(response.error || t('common.error'));
        showError(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error fetching scheduled payments:', err);
      setError(err.message || t('common.error'));
      showError(err.message || t('common.error'));
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch scheduled payments for a specific reservation
  const fetchScheduledPaymentsByReservation = async (reservationId) => {
    if (!reservationId) {
      fetchPendingAndOverdue();
      return;
    }
    
    try {
      setIsLoading(true);
      setError(null);
      
      const response = await window.api.scheduledPayments.getByReservationId(reservationId);
      
      if (response.success) {
        setScheduledPayments(response.data || []);
      } else {
        setError(response.error || t('common.error'));
        showError(response.error || t('common.error'));
      }
    } catch (err) {
      console.error(`Error fetching scheduled payments for reservation ID ${reservationId}:`, err);
      setError(err.message || t('common.error'));
      showError(err.message || t('common.error'));
    } finally {
      setIsLoading(false);
    }
  };

  // Handle reservation selection
  const handleReservationChange = (reservationId) => {
    setSelectedReservationId(reservationId);
    fetchScheduledPaymentsByReservation(reservationId);
  };

  // Open payment modal for a scheduled payment
  const handlePayNow = (scheduledPayment) => {
    setSelectedPaymentId(scheduledPayment.id);
    setPaymentFormData({
      amount: scheduledPayment.amount,
      payment_method: 'hand',
      reference_number: '',
      notes: ''
    });
    setIsPaymentModalOpen(true);
  };

  // Handle form input change
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setPaymentFormData({ ...paymentFormData, [name]: value });
  };

  // Submit payment for scheduled payment
  const handleSubmitPayment = async (e) => {
    e.preventDefault();
    
    try {
      // Validate form
      if (!paymentFormData.amount) {
        showError(t('payment.errors.amountRequired'));
        return;
      }
      
      if ((paymentFormData.payment_method === 'CCP' || paymentFormData.payment_method === 'gold') 
          && !paymentFormData.reference_number) {
        showError(t('payment.errors.referenceRequired'));
        return;
      }
      
      // Submit payment
      const response = await window.api.scheduledPayments.markAsPaid({
        scheduledPaymentId: selectedPaymentId,
        paymentData: paymentFormData
      });
      
      if (response.success) {
        success(t('payment.scheduledPaymentSuccess'));
        setIsPaymentModalOpen(false);
        
        // Refresh payment list
        if (selectedReservationId) {
          fetchScheduledPaymentsByReservation(selectedReservationId);
        } else {
          fetchPendingAndOverdue();
        }
      } else {
        throw new Error(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error making scheduled payment:', err);
      showError(err.message || t('common.error'));
    }
  };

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

  // Get customer names
  const getCustomerNames = (payment) => {
    if (!payment?.reservation?.customers) return '-';
    
    return payment.reservation.customers.map(({ customer }) => 
      `${customer.name} ${customer.surname}`
    ).join(', ');
  };

  // Get status badge class
  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'paid':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300';
      case 'overdue':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300';
      default: // pending
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300';
    }
  };

  // Get days remaining or overdue
  const getDaysRemainingOrOverdue = (dueDate) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const dueDateObj = new Date(dueDate);
    dueDateObj.setHours(0, 0, 0, 0);
    
    const diffTime = dueDateObj - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays > 0) {
      return `${diffDays} ${diffDays === 1 ? t('common.day') : t('common.days')} ${t('payment.remaining')}`;
    } else if (diffDays < 0) {
      return `${Math.abs(diffDays)} ${Math.abs(diffDays) === 1 ? t('common.day') : t('common.days')} ${t('payment.overdue')}`;
    } else {
      return t('payment.dueToday');
    }
  };

  return (
    <div className="space-y-6">
      {/* Enhanced Header */}
      <div className="bg-gradient-to-r from-emerald-600 to-teal-600 dark:from-emerald-800 dark:to-teal-800 rounded-xl p-6 text-white shadow-xl">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-white bg-opacity-20 rounded-lg">
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          <div>
            <h3 className="text-2xl font-bold">
              {t('payment.retailSchedule.title')}
            </h3>
            <p className="text-emerald-100 dark:text-teal-200 text-sm mt-1">
              {t('payment.retailSchedule.description')}
            </p>
          </div>
        </div>
      </div>

      {/* Enhanced Filter Section */}
      <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-lg border border-gray-200 dark:border-gray-700">
        <div className="space-y-4">
          <div>
            <label htmlFor="reservation-select" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">
              <div className="flex items-center space-x-2">
                <svg className="h-4 w-4 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.707A1 1 0 013 7V4z" />
                </svg>
                <span>{t('reservation.filter')}</span>
              </div>
            </label>
            <div className="relative">
              <select
                id="reservation-select"
                value={selectedReservationId}
                onChange={(e) => handleReservationChange(e.target.value)}
                className="block w-full pl-4 pr-10 py-3 text-base border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all duration-200"
              >
                <option value="">{t('payment.retailSchedule.allPendingOverdue')}</option>
                {reservations.map(reservation => {
                  // Get customer names
                  const customerNames = reservation.customers.map(c => 
                    `${c.customer.name} ${c.customer.surname}`
                  ).join(', ');
                  
                  // Truncate for better display
                  const truncatedCustomers = customerNames.length > 30 
                    ? `${customerNames.substring(0, 30)}...` 
                    : customerNames;
                  const truncatedLocation = reservation.trip.location.length > 20 
                    ? `${reservation.trip.location.substring(0, 20)}...` 
                    : reservation.trip.location;
                  
                  return (
                    <option key={reservation.id} value={reservation.id}>
                      #{reservation.id} • {truncatedLocation} • {truncatedCustomers}
                    </option>
                  );
                })}
              </select>
              <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                <svg className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Enhanced Payment Schedule Data Grid */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
        {/* Desktop Table View */}
        <div className="hidden lg:block overflow-x-auto">
          <table className="w-full table-fixed" style={{minWidth: '900px', maxWidth: '100%'}}>
            <thead className="bg-gradient-to-r from-slate-600 to-slate-700 dark:from-slate-800 dark:to-slate-900 text-white">
              <tr>
                <th className="px-4 py-4 text-left text-sm font-bold uppercase tracking-wide" style={{width: '10%'}}>
                  <div className="flex items-center space-x-2">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                    </svg>
                    <span>{t('reservation.id')}</span>
                  </div>
                </th>
                <th className="px-4 py-4 text-left text-sm font-bold uppercase tracking-wide" style={{width: '20%'}}>
                  <div className="flex items-center space-x-2">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                    <span>{t('customer.name')}</span>
                  </div>
                </th>
                <th className="px-4 py-4 text-left text-sm font-bold uppercase tracking-wide" style={{width: '12%'}}>
                  <div className="flex items-center space-x-2">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    <span>{t('payment.dueDate')}</span>
                  </div>
                </th>
                <th className="px-4 py-4 text-left text-sm font-bold uppercase tracking-wide" style={{width: '12%'}}>
                  <div className="flex items-center space-x-2">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span>{t('payment.status')}</span>
                  </div>
                </th>
                <th className="px-4 py-4 text-left text-sm font-bold uppercase tracking-wide" style={{width: '12%'}}>
                  <div className="flex items-center space-x-2">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                    </svg>
                    <span>{t('payment.amount')}</span>
                  </div>
                </th>
                <th className="px-4 py-4 text-left text-sm font-bold uppercase tracking-wide" style={{width: '18%'}}>
                  <div className="flex items-center space-x-2">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span>{t('payment.timeRemaining')}</span>
                  </div>
                </th>
                <th className="px-4 py-4 text-left text-sm font-bold uppercase tracking-wide" style={{width: '16%'}}>
                  <div className="flex items-center space-x-2">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                    <span>{t('common.actions')}</span>
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-600">
              {isLoading ? (
                <tr>
                  <td colSpan="7" className="px-6 py-12 text-center">
                    <div className="flex flex-col items-center space-y-4">
                      <div className="relative">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
                        <div className="animate-ping absolute top-0 left-0 rounded-full h-12 w-12 border border-emerald-300 opacity-30"></div>
                      </div>
                      <p className="text-gray-500 dark:text-gray-400 font-medium">{t('payment.retailSchedule.loading')}</p>
                    </div>
                  </td>
                </tr>
              ) : scheduledPayments.length > 0 ? (
                scheduledPayments.map((payment, index) => {
                  const customerNames = getCustomerNames(payment);
                  const firstCustomer = payment.reservation?.customers?.[0]?.customer;
                  const avatarInitials = firstCustomer ? `${firstCustomer.name.charAt(0)}${firstCustomer.surname.charAt(0)}` : '?';
                  
                  return (
                    <tr key={payment.id} className={`transition-all duration-200 hover:bg-gray-50 dark:hover:bg-gray-700 ${index % 2 === 0 ? 'bg-white dark:bg-gray-800' : 'bg-gray-50 dark:bg-gray-750'}`}>
                      <td className="px-4 py-4">
                        <div className="flex items-center space-x-2">
                          <div className="p-2 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-lg text-white font-bold text-xs shadow-lg">
                            #{payment.reservation_id}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center space-x-3">
                          <div className="flex-shrink-0 h-10 w-10">
                            <div className="h-10 w-10 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white font-bold text-sm shadow-lg">
                              {avatarInitials}
                            </div>
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-gray-900 dark:text-white truncate max-w-[140px]" title={customerNames}>
                              {customerNames}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center space-x-2">
                          <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                          <span className="text-sm text-gray-900 dark:text-white">
                            {formatDate(payment.due_date)}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span className={`px-3 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${getStatusBadgeClass(payment.status)}`}>
                          {t(`payment.retailSchedule.status.${payment.status}`)}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                          {formatPrice(payment.amount)}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <div className="text-sm">
                          {payment.status === 'pending' && (
                            <span className="text-blue-600 dark:text-blue-400 font-medium">
                              {getDaysRemainingOrOverdue(payment.due_date)}
                            </span>
                          )}
                          {payment.status === 'overdue' && (
                            <span className="text-red-600 dark:text-red-400 font-medium">
                              {getDaysRemainingOrOverdue(payment.due_date)}
                            </span>
                          )}
                          {payment.status === 'paid' && (
                            <div className="flex items-center space-x-1">
                              <svg className="h-4 w-4 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                              </svg>
                              <span className="text-green-600 dark:text-green-400 font-medium">
                                {formatDate(payment.payment_date)}
                              </span>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        {payment.status !== 'paid' ? (
                          <button 
                            className="inline-flex items-center px-3 py-2 border border-transparent text-xs font-medium rounded-lg text-white bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 shadow-sm hover:shadow-md transition-all duration-200 transform hover:scale-105"
                            onClick={() => handlePayNow(payment)}
                          >
                            <svg className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                            </svg>
                            {t('payment.payNow')}
                          </button>
                        ) : (
                          <div className="flex items-center justify-center">
                            <svg className="h-6 w-6 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="7" className="px-6 py-16 text-center">
                    <div className="flex flex-col items-center space-y-4">
                      <div className="p-4 bg-gray-100 dark:bg-gray-700 rounded-full">
                        <svg className="h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                      </div>
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                        {t('payment.retailSchedule.noScheduledPayments')}
                      </h3>
                      <p className="text-gray-500 dark:text-gray-400 max-w-sm text-center">
                        {error ? error : t('payment.retailSchedule.noScheduledPaymentsDescription')}
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Card View */}
        <div className="lg:hidden space-y-4 p-4">
          {isLoading ? (
            <div className="flex flex-col items-center space-y-4 py-12">
              <div className="relative">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
                <div className="animate-ping absolute top-0 left-0 rounded-full h-12 w-12 border border-emerald-300 opacity-30"></div>
              </div>
              <p className="text-gray-500 dark:text-gray-400 font-medium">{t('payment.retailSchedule.loading')}</p>
            </div>
          ) : scheduledPayments.length > 0 ? (
            scheduledPayments.map((payment, index) => {
              const customerNames = getCustomerNames(payment);
              const firstCustomer = payment.reservation?.customers?.[0]?.customer;
              const avatarInitials = firstCustomer ? `${firstCustomer.name.charAt(0)}${firstCustomer.surname.charAt(0)}` : '?';
              
              return (
                <div key={payment.id} className="bg-white dark:bg-gray-750 border border-gray-200 dark:border-gray-600 rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow duration-200">
                  <div className="flex items-start space-x-4">
                    <div className="flex-shrink-0">
                      <div className="h-12 w-12 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white font-bold shadow-lg">
                        {avatarInitials}
                      </div>
                    </div>
                    <div className="flex-1 min-w-0 space-y-3">
                      <div>
                        <div className="flex items-center space-x-2 mb-1">
                          <div className="p-1 bg-gradient-to-br from-emerald-500 to-teal-600 rounded text-white font-bold text-xs">
                            #{payment.reservation_id}
                          </div>
                          <span className={`px-2 py-1 text-xs font-semibold rounded-full ${getStatusBadgeClass(payment.status)}`}>
                            {t(`payment.retailSchedule.status.${payment.status}`)}
                          </span>
                        </div>
                        <h4 className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                          {customerNames}
                        </h4>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div className="bg-emerald-50 dark:bg-emerald-900 rounded-lg p-2">
                          <p className="text-emerald-600 dark:text-emerald-400 font-medium">Amount Due</p>
                          <p className="text-emerald-800 dark:text-emerald-200 font-bold">
                            {formatPrice(payment.amount)}
                          </p>
                        </div>
                        <div className="bg-blue-50 dark:bg-blue-900 rounded-lg p-2">
                          <p className="text-blue-600 dark:text-blue-400 font-medium">Due Date</p>
                          <p className="text-blue-800 dark:text-blue-200 font-semibold">
                            {formatDate(payment.due_date)}
                          </p>
                        </div>
                      </div>
                      
                      <div className="flex items-center justify-between pt-2 border-t border-gray-200 dark:border-gray-600">
                        <div className="text-xs">
                          {payment.status === 'pending' && (
                            <span className="text-blue-600 dark:text-blue-400 font-medium">
                              {getDaysRemainingOrOverdue(payment.due_date)}
                            </span>
                          )}
                          {payment.status === 'overdue' && (
                            <span className="text-red-600 dark:text-red-400 font-medium">
                              {getDaysRemainingOrOverdue(payment.due_date)}
                            </span>
                          )}
                          {payment.status === 'paid' && (
                            <span className="text-green-600 dark:text-green-400 font-medium">
                              Paid: {formatDate(payment.payment_date)}
                            </span>
                          )}
                        </div>
                        <div>
                          {payment.status !== 'paid' ? (
                            <button 
                              className="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded-lg text-white bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 shadow-sm transition-all duration-200"
                              onClick={() => handlePayNow(payment)}
                            >
                              <svg className="h-3 w-3 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                              </svg>
                              {t('payment.payNow')}
                            </button>
                          ) : (
                            <div className="flex items-center justify-center">
                              <svg className="h-5 w-5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="flex flex-col items-center space-y-4 py-16">
              <div className="p-4 bg-gray-100 dark:bg-gray-700 rounded-full">
                <svg className="h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                {t('payment.retailSchedule.noScheduledPayments')}
              </h3>
              <p className="text-gray-500 dark:text-gray-400 max-w-sm text-center">
                {error ? error : t('payment.retailSchedule.noScheduledPaymentsDescription')}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Enhanced Payment Modal */}
      {isPaymentModalOpen && (
        <div className="fixed sticky inset-0 z-50 overflow-y-auto inline" aria-labelledby="modal-title" role="dialog" aria-modal="true">
          <div className="relative z-10 w-full max-w-lg px-4 my-8 mx-auto">
            <div className="transform overflow-hidden rounded-xl bg-white dark:bg-gray-800 text-left shadow-xl transition-all duration-300 ease-out">
              {/* Modal header */}
              <div className="bg-gradient-to-r from-emerald-600 to-teal-600 dark:from-emerald-700 dark:to-teal-800 px-4 py-4 sm:px-6 flex justify-between items-center">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-white bg-opacity-20 rounded-lg">
                    <svg className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="text-lg font-bold leading-6 text-white" id="modal-title">
                      {t('payment.makePayment')}
                    </h3>
                    <p className="text-emerald-100 dark:text-teal-200 text-sm">
                      {t('payment.retailSchedule.paymentInstructions')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="rounded-full bg-transparent text-white hover:bg-white hover:bg-opacity-20 focus:outline-none p-1.5 transition-colors duration-200"
                  onClick={() => setIsPaymentModalOpen(false)}
                  aria-label="Close"
                >
                  <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              
              {/* Modal body */}
              <form onSubmit={handleSubmitPayment}>
                <div className="bg-white dark:bg-gray-800 px-4 pt-5 pb-4 sm:p-6 sm:pb-4 space-y-6">
                  {/* Amount */}
                  <div>
                    <label htmlFor="amount" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                      <div className="flex items-center space-x-2">
                        <svg className="h-4 w-4 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                        </svg>
                        <span>{t('payment.amount')}</span>
                      </div>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      name="amount"
                      id="amount"
                      value={paymentFormData.amount}
                      onChange={handleInputChange}
                      className="block w-full rounded-lg border border-gray-300 dark:border-gray-600 px-3 py-2 text-gray-900 dark:text-white bg-white dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all duration-200"
                      placeholder="Enter payment amount"
                      required
                    />
                  </div>
                  
                  {/* Payment Method */}
                  <div>
                    <label htmlFor="payment_method" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                      <div className="flex items-center space-x-2">
                        <svg className="h-4 w-4 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                        </svg>
                        <span>{t('payment.paymentMethod.title')}</span>
                      </div>
                    </label>
                    <div className="relative">
                      <select
                        id="payment_method"
                        name="payment_method"
                        value={paymentFormData.payment_method}
                        onChange={handleInputChange}
                        className="block w-full rounded-lg border border-gray-300 dark:border-gray-600 px-3 py-2 text-gray-900 dark:text-white bg-white dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all duration-200"
                      >
                        <option value="hand">{t('payment.paymentMethod.hand')}</option>
                        <option value="CCP">{t('payment.paymentMethod.CCP')}</option>
                        <option value="gold">{t('payment.paymentMethod.gold')}</option>
                      </select>
                      <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                        <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </div>
                    </div>
                  </div>

                  {/* Reference Number (only for CCP and gold) */}
                  {(paymentFormData.payment_method === 'CCP' || paymentFormData.payment_method === 'gold') && (
                    <div className="bg-amber-50 dark:bg-amber-900 rounded-lg p-4 border border-amber-200 dark:border-amber-700">
                      <label htmlFor="reference_number" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                        <div className="flex items-center space-x-2">
                          <svg className="h-4 w-4 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                          </svg>
                          <span>{t('payment.referenceNumber')}</span>
                          <span className="text-red-500">*</span>
                        </div>
                      </label>
                      <input
                        type="text"
                        name="reference_number"
                        id="reference_number"
                        value={paymentFormData.reference_number}
                        onChange={handleInputChange}
                        className="block w-full rounded-lg border border-gray-300 dark:border-gray-600 px-3 py-2 text-gray-900 dark:text-white bg-white dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all duration-200"
                        placeholder="Enter reference number"
                        required={paymentFormData.payment_method === 'CCP' || paymentFormData.payment_method === 'gold'}
                      />
                    </div>
                  )}

                  {/* Notes */}
                  <div>
                    <label htmlFor="notes" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                      <div className="flex items-center space-x-2">
                        <svg className="h-4 w-4 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                        <span>{t('common.notes')} (Optional)</span>
                      </div>
                    </label>
                    <textarea
                      id="notes"
                      name="notes"
                      rows="3"
                      value={paymentFormData.notes}
                      onChange={handleInputChange}
                      className="block w-full rounded-lg border border-gray-300 dark:border-gray-600 px-3 py-2 text-gray-900 dark:text-white bg-white dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all duration-200"
                      placeholder="Add any additional notes..."
                    ></textarea>
                  </div>
                </div>

                {/* Modal footer */}
                <div className="bg-gray-50 dark:bg-gray-700 px-4 py-4 sm:px-6 sm:flex sm:flex-row-reverse border-t border-gray-200 dark:border-gray-600">
                  <button
                    type="submit"
                    className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-emerald-600 text-base font-medium text-white hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 sm:ml-3 sm:w-auto sm:text-sm transition-all duration-200 transform hover:scale-105"
                  >
                    <svg className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                    </svg>
                    {t('payment.submitPayment')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPaymentModalOpen(false)}
                    className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 dark:border-gray-600 shadow-sm px-4 py-2 bg-white dark:bg-gray-800 text-base font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm transition-all duration-200"
                  >
                    {t('common.cancel')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RetailPaymentSchedule; 