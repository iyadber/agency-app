import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNotification } from '../../contexts/NotificationContext';

const PaymentHistoryView = () => {
  const { t } = useTranslation();
  const { success, error: showError } = useNotification();
  
  // State variables
  const [filterType, setFilterType] = useState('customer'); // 'customer' or 'reservation'
  const [customers, setCustomers] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [selectedReservationId, setSelectedReservationId] = useState('');
  const [payments, setPayments] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [totalAmount, setTotalAmount] = useState(0);

  // Fetch customers and reservations when component mounts
  useEffect(() => {
    fetchCustomers();
    fetchReservations();
  }, []);

  // Calculate total amount whenever payments change (excluding rejected payments)
  useEffect(() => {
    const total = payments
      .filter(payment => payment.verification_status !== 'rejected')
      .reduce((sum, payment) => sum + payment.amount, 0);
    setTotalAmount(total);
  }, [payments]);

  // Fetch customers from the database
  const fetchCustomers = async () => {
    try {
      const response = await window.api.customers.getAll();
      if (response.success) {
        setCustomers(response.data || []);
      } else {
        showError(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error fetching customers:', err);
      showError(err.message || t('common.error'));
    }
  };

  // Fetch reservations from the database
  const fetchReservations = async () => {
    try {
      const response = await window.api.reservations.getAllWithPaymentDetails();
      if (response.success) {
        setReservations(response.data || []);
      } else {
        showError(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error fetching reservations:', err);
      showError(err.message || t('common.error'));
    }
  };

  // Handle customer selection
  const handleCustomerChange = async (customerId) => {
    setSelectedCustomerId(customerId);
    if (customerId) {
      fetchPaymentsByCustomerId(customerId);
    } else {
      setPayments([]);
    }
  };

  // Handle reservation selection
  const handleReservationChange = async (reservationId) => {
    setSelectedReservationId(reservationId);
    if (reservationId) {
      fetchPaymentsByReservationId(reservationId);
    } else {
      setPayments([]);
    }
  };

  // Fetch payments by customer ID
  const fetchPaymentsByCustomerId = async (customerId) => {
    try {
      setIsLoading(true);
      setError(null);
      
      const response = await window.api.payments.getByCustomerId(customerId);
      
      if (response.success) {
        setPayments(response.data || []);
      } else {
        setError(response.error || t('common.error'));
        showError(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error fetching payments by customer ID:', err);
      setError(err.message || t('common.error'));
      showError(err.message || t('common.error'));
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch payments by reservation ID
  const fetchPaymentsByReservationId = async (reservationId) => {
    try {
      setIsLoading(true);
      setError(null);
      
      const response = await window.api.payments.getByReservationId(reservationId);
      
      if (response.success) {
        setPayments(response.data || []);
      } else {
        setError(response.error || t('common.error'));
        showError(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error fetching payments by reservation ID:', err);
      setError(err.message || t('common.error'));
      showError(err.message || t('common.error'));
    } finally {
      setIsLoading(false);
    }
  };

  // Format currency
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'DZD',
      minimumFractionDigits: 2
    }).format(amount);
  };

  // Format date
  const formatDate = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString();
  };

  // Get customer names for a payment
  const getCustomerNames = (payment) => {
    if (!payment?.reservation?.customers) return '-';
    
    return payment.reservation.customers.map(({ customer }) => 
      `${customer.name} ${customer.surname}`
    ).join(', ');
  };

  // Get verification status badge class
  const getVerificationStatusClass = (status) => {
    switch (status) {
      case 'verified':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300';
      case 'rejected':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300';
      default: // pending
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300';
    }
  };

  return (
    <div className="space-y-6">
      {/* Enhanced Header */}
      <div className="bg-gradient-to-r from-indigo-600 to-purple-600 dark:from-indigo-800 dark:to-purple-800 rounded-xl p-6 text-white shadow-xl">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-white bg-opacity-20 rounded-lg">
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v6a2 2 0 002 2h6a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
            </svg>
          </div>
          <div>
            <h3 className="text-2xl font-bold">
              {t('payment.history.title')}
            </h3>
            <p className="text-indigo-100 dark:text-purple-200 text-sm mt-1">
              {t('payment.history.description')}
            </p>
          </div>
        </div>
      </div>

      {/* Enhanced Filter Section */}
      <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-lg border border-gray-200 dark:border-gray-700">
        <div className="space-y-6">
          {/* Filter Type Toggle */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">
              {t('payment.history.filterOptions')}
            </label>
            <div className="bg-gray-100 dark:bg-gray-700 p-1 rounded-lg inline-flex space-x-1">
              <button
                type="button"
                className={`px-4 py-2 text-sm font-medium rounded-md transition-all duration-200 ${
                  filterType === 'customer'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                }`}
                onClick={() => {
                  setFilterType('customer');
                  setSelectedReservationId('');
                  setPayments([]);
                }}
              >
                <div className="flex items-center space-x-2">
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  <span>{t('payment.history.filterByCustomer')}</span>
                </div>
              </button>
              <button
                type="button"
                className={`px-4 py-2 text-sm font-medium rounded-md transition-all duration-200 ${
                  filterType === 'reservation'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                }`}
                onClick={() => {
                  setFilterType('reservation');
                  setSelectedCustomerId('');
                  setPayments([]);
                }}
              >
                <div className="flex items-center space-x-2">
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                  <span>{t('payment.history.filterByReservation')}</span>
                </div>
              </button>
            </div>
          </div>
          
          {/* Enhanced Customer Selector */}
          {filterType === 'customer' && (
            <div className="bg-gray-50 dark:bg-gray-750 rounded-lg p-4 border border-gray-200 dark:border-gray-600">
              <label htmlFor="customer-select" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">
                <div className="flex items-center space-x-2">
                  <svg className="h-4 w-4 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  <span>{t('customer.select')}</span>
                </div>
              </label>
              <div className="relative">
                <select
                  id="customer-select"
                  value={selectedCustomerId}
                  onChange={(e) => handleCustomerChange(e.target.value)}
                  className="block w-full pl-4 pr-10 py-3 text-base border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all duration-200"
                >
                  <option value="">{t('common.selectOption')}</option>
                  {customers.map(customer => (
                    <option key={customer.id} value={customer.id}>
                      {`${customer.name} ${customer.surname}`}
                    </option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                  <svg className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>
            </div>
          )}
          
          {/* Enhanced Reservation Selector */}
          {filterType === 'reservation' && (
            <div className="bg-gray-50 dark:bg-gray-750 rounded-lg p-4 border border-gray-200 dark:border-gray-600">
              <label htmlFor="reservation-select" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">
                <div className="flex items-center space-x-2">
                  <svg className="h-4 w-4 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                  <span>{t('reservation.select')}</span>
                </div>
              </label>
              <div className="relative">
                <select
                  id="reservation-select"
                  value={selectedReservationId}
                  onChange={(e) => handleReservationChange(e.target.value)}
                  className="block w-full pl-4 pr-10 py-3 text-base border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all duration-200"
                >
                  <option value="">{t('common.selectOption')}</option>
                  {reservations.map(reservation => {
                    const customerNames = reservation.customers.map(c => 
                      `${c.customer.name} ${c.customer.surname}`
                    );
                    const customersCount = customerNames.length;
                    
                    // Format customer display based on count
                    let customerDisplay;
                    if (customersCount === 0) {
                      customerDisplay = t('payment.noCustomers') || 'No customers';
                    } else if (customersCount === 1) {
                      customerDisplay = customerNames[0];
                    } else if (customersCount === 2) {
                      customerDisplay = customerNames.join(' & ');
                    } else if (customersCount <= 4) {
                      // Show first 2 names + count
                      customerDisplay = `${customerNames.slice(0, 2).join(', ')} +${customersCount - 2} more`;
                    } else {
                      // Show first name + total count
                      customerDisplay = `${customerNames[0]} +${customersCount - 1} others`;
                    }
                    
                    // Truncate trip location if too long
                    const tripLocation = reservation.trip?.location || 'No trip';
                    const truncatedLocation = tripLocation.length > 25 
                      ? `${tripLocation.substring(0, 25)}...` 
                      : tripLocation;
                    
                    return (
                      <option 
                        key={reservation.id} 
                        value={reservation.id}
                        title={`#${reservation.id} - ${tripLocation} (${customerNames.join(', ')})`}
                      >
                        #{reservation.id} • {truncatedLocation} • {customerDisplay}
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
          )}
        </div>
      </div>

      {/* Enhanced Payment History Summary */}
      {payments.length > 0 && (
        <div className="bg-gradient-to-r from-emerald-500 to-teal-600 dark:from-emerald-700 dark:to-teal-800 rounded-xl p-6 text-white shadow-xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="p-3 bg-white bg-opacity-20 rounded-xl">
                <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <div>
                <h4 className="text-xl font-bold text-white">
                  {t('payment.history.summary')}
                </h4>
                <p className="text-emerald-100 dark:text-teal-200 text-sm">
                  {t('payment.history.summaryDescription')}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-6 text-right">
              <div className="bg-white bg-opacity-10 rounded-lg p-4">
                <p className="text-emerald-100 dark:text-teal-200 text-sm font-medium">
                  {t('payment.count')}
                </p>
                <p className="text-3xl font-bold text-white mt-1">
                  {payments.length}
                </p>
              </div>
              <div className="bg-white bg-opacity-10 rounded-lg p-4">
                <p className="text-emerald-100 dark:text-teal-200 text-sm font-medium">
                  {t('payment.totalAmount')}
                </p>
                <p className="text-3xl font-bold text-white mt-1">
                  {formatCurrency(totalAmount)}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Enhanced Payments Data Grid */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
        {/* Desktop Table View */}
        <div className="hidden lg:block overflow-x-auto">
          <table className="w-full table-fixed" style={{minWidth: '900px', maxWidth: '100%'}}>
            <thead className="bg-gradient-to-r from-slate-600 to-slate-700 dark:from-slate-800 dark:to-slate-900 text-white">
              <tr>
                <th className="px-4 py-4 text-left text-sm font-bold uppercase tracking-wide" style={{width: '20%'}}>
                  <div className="flex items-center space-x-2">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                    <span>{t('customer.name')}</span>
                  </div>
                </th>
                <th className="px-4 py-4 text-left text-sm font-bold uppercase tracking-wide" style={{width: '15%'}}>
                  <div className="flex items-center space-x-2">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    <span>{t('trip.location')}</span>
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
                <th className="px-4 py-4 text-left text-sm font-bold uppercase tracking-wide" style={{width: '12%'}}>
                  <div className="flex items-center space-x-2">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                    </svg>
                    <span>{t('payment.paymentMethod.title')}</span>
                  </div>
                </th>
                <th className="px-4 py-4 text-left text-sm font-bold uppercase tracking-wide" style={{width: '12%'}}>
                  <div className="flex items-center space-x-2">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    <span>{t('payment.paymentDate')}</span>
                  </div>
                </th>
                <th className="px-4 py-4 text-left text-sm font-bold uppercase tracking-wide" style={{width: '12%'}}>
                  <div className="flex items-center space-x-2">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span>{t('payment.verification.status')}</span>
                  </div>
                </th>
                <th className="px-4 py-4 text-left text-sm font-bold uppercase tracking-wide" style={{width: '17%'}}>
                  <div className="flex items-center space-x-2">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                    </svg>
                    <span>{t('payment.referenceNumber')}</span>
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
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
                        <div className="animate-ping absolute top-0 left-0 rounded-full h-12 w-12 border border-indigo-300 opacity-30"></div>
                      </div>
                      <p className="text-gray-500 dark:text-gray-400 font-medium">{t('payment.history.loading')}</p>
                    </div>
                  </td>
                </tr>
              ) : payments.length > 0 ? (
                payments.map((payment, index) => {
                  const customerNames = getCustomerNames(payment);
                  const firstCustomer = payment.reservation?.customers?.[0]?.customer;
                  const avatarInitials = firstCustomer ? `${firstCustomer.name.charAt(0)}${firstCustomer.surname.charAt(0)}` : '?';
                  
                  return (
                    <tr key={payment.id} className={`transition-all duration-200 hover:bg-gray-50 dark:hover:bg-gray-700 ${index % 2 === 0 ? 'bg-white dark:bg-gray-800' : 'bg-gray-50 dark:bg-gray-750'}`}>
                      <td className="px-4 py-4">
                        <div className="flex items-center space-x-3">
                          <div className="flex-shrink-0 h-10 w-10">
                            <div className="h-10 w-10 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm shadow-lg">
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
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                          </svg>
                          <span className="text-sm text-gray-900 dark:text-white truncate max-w-[100px]" title={payment.reservation?.trip?.location || '-'}>
                            {payment.reservation?.trip?.location || '-'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(payment.amount)}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center space-x-2">
                          <div className={`w-3 h-3 rounded-full ${
                            payment.payment_method === 'cash' ? 'bg-green-500' :
                            payment.payment_method === 'card' ? 'bg-blue-500' :
                            payment.payment_method === 'bank_transfer' ? 'bg-purple-500' :
                            'bg-gray-400'
                          }`}></div>
                          <span className="text-sm text-gray-900 dark:text-white">
                            {t(`payment.paymentMethod.${payment.payment_method}`)}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span className="text-sm text-gray-900 dark:text-white">
                          {formatDate(payment.payment_date)}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <span className={`px-3 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${getVerificationStatusClass(payment.verification_status)}`}>
                          {t(`payment.verification.${payment.verification_status}`)}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <span className="text-sm font-mono text-gray-600 dark:text-gray-300 truncate max-w-[120px]" title={payment.recipe_number || payment.reference_number || '-'}>
                          {payment.recipe_number || payment.reference_number || '-'}
                        </span>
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
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v6a2 2 0 002 2h6a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                        </svg>
                      </div>
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                        {t('payment.history.noRecordsFound')}
                      </h3>
                      <p className="text-gray-500 dark:text-gray-400 max-w-sm text-center">
                        {error ? error : t('payment.history.noRecordsDescription')}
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
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
                <div className="animate-ping absolute top-0 left-0 rounded-full h-12 w-12 border border-indigo-300 opacity-30"></div>
              </div>
              <p className="text-gray-500 dark:text-gray-400 font-medium">{t('payment.history.loading')}</p>
            </div>
          ) : payments.length > 0 ? (
            payments.map((payment, index) => {
              const customerNames = getCustomerNames(payment);
              const firstCustomer = payment.reservation?.customers?.[0]?.customer;
              const avatarInitials = firstCustomer ? `${firstCustomer.name.charAt(0)}${firstCustomer.surname.charAt(0)}` : '?';
              
              return (
                <div key={payment.id} className="bg-white dark:bg-gray-750 border border-gray-200 dark:border-gray-600 rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow duration-200">
                  <div className="flex items-start space-x-4">
                    <div className="flex-shrink-0">
                      <div className="h-12 w-12 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold shadow-lg">
                        {avatarInitials}
                      </div>
                    </div>
                    <div className="flex-1 min-w-0 space-y-3">
                      <div>
                        <h4 className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                          {customerNames}
                        </h4>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 flex items-center">
                          <svg className="h-3 w-3 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                          </svg>
                          {payment.reservation?.trip?.location || 'No location'}
                        </p>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div className="bg-emerald-50 dark:bg-emerald-900 rounded-lg p-2">
                          <p className="text-emerald-600 dark:text-emerald-400 font-medium">Amount</p>
                          <p className="text-emerald-800 dark:text-emerald-200 font-bold">
                            {formatCurrency(payment.amount)}
                          </p>
                        </div>
                        <div className="bg-blue-50 dark:bg-blue-900 rounded-lg p-2">
                          <p className="text-blue-600 dark:text-blue-400 font-medium">Payment Method</p>
                          <div className="flex items-center space-x-1 mt-1">
                            <div className={`w-2 h-2 rounded-full ${
                              payment.payment_method === 'cash' ? 'bg-green-500' :
                              payment.payment_method === 'card' ? 'bg-blue-500' :
                              payment.payment_method === 'bank_transfer' ? 'bg-purple-500' :
                              'bg-gray-400'
                            }`}></div>
                            <span className="text-blue-800 dark:text-blue-200 font-semibold text-xs">
                              {t(`payment.paymentMethod.${payment.payment_method}`)}
                            </span>
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center justify-between pt-2 border-t border-gray-200 dark:border-gray-600">
                        <div className="flex items-center space-x-2">
                          <span className={`px-2 py-1 text-xs font-semibold rounded-full ${getVerificationStatusClass(payment.verification_status)}`}>
                            {t(`payment.verification.${payment.verification_status}`)}
                          </span>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            {formatDate(payment.payment_date)}
                          </p>
                          {(payment.recipe_number || payment.reference_number) && (
                            <p className="text-xs font-mono text-gray-600 dark:text-gray-300 mt-1">
                              {payment.recipe_number || payment.reference_number}
                            </p>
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
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v6a2 2 0 002 2h6a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                {t('payment.history.noRecordsFound')}
              </h3>
              <p className="text-gray-500 dark:text-gray-400 max-w-sm text-center">
                {error ? error : t('payment.history.noRecordsDescription')}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PaymentHistoryView; 