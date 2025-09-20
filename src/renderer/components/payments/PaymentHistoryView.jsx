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
      <div className="mb-6">
        <h3 className="text-xl font-semibold text-gray-800 dark:text-white mb-4">
          {t('payment.history.title')}
        </h3>
        
        {/* Filter type selector */}
        <div className="mb-4">
          <div className="flex space-x-4">
            <div className="flex items-center">
              <input
                id="filter-customer"
                type="radio"
                name="filter-type"
                value="customer"
                checked={filterType === 'customer'}
                onChange={() => setFilterType('customer')}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <label htmlFor="filter-customer" className="ml-2 block text-sm text-gray-700 dark:text-gray-300">
                {t('payment.history.filterByCustomer')}
              </label>
            </div>
            <div className="flex items-center">
              <input
                id="filter-reservation"
                type="radio"
                name="filter-type"
                value="reservation"
                checked={filterType === 'reservation'}
                onChange={() => setFilterType('reservation')}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <label htmlFor="filter-reservation" className="ml-2 block text-sm text-gray-700 dark:text-gray-300">
                {t('payment.history.filterByReservation')}
              </label>
            </div>
          </div>
        </div>
        
        {/* Customer selector */}
        {filterType === 'customer' && (
          <div className="mb-4">
            <label htmlFor="customer-select" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {t('customer.select')}
            </label>
            <select
              id="customer-select"
              value={selectedCustomerId}
              onChange={(e) => handleCustomerChange(e.target.value)}
              className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md dark:bg-gray-700 dark:border-gray-600 dark:text-white"
            >
              <option value="">{t('common.selectOption')}</option>
              {customers.map(customer => (
                <option key={customer.id} value={customer.id}>
                  {`${customer.name} ${customer.surname}`}
                </option>
              ))}
            </select>
          </div>
        )}
        
        {/* Reservation selector */}
        {filterType === 'reservation' && (
          <div className="mb-4">
            <label htmlFor="reservation-select" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {t('reservation.select')}
            </label>
            <select
              id="reservation-select"
              value={selectedReservationId}
              onChange={(e) => handleReservationChange(e.target.value)}
              className="mt-1 block w-full pl-3 pr-10 py-2 text-sm border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 rounded-md dark:bg-gray-700 dark:border-gray-600 dark:text-white"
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
          </div>
        )}
      </div>

      {/* Payment history summary */}
      {payments.length > 0 && (
        <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <h4 className="text-lg font-medium mb-2 text-gray-900 dark:text-white">
                {t('payment.history.summary')}
              </h4>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
                    {t('payment.count')}
                  </p>
                  <p className="mt-1 text-2xl font-semibold text-gray-900 dark:text-white">
                    {payments.length}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
                    {t('payment.totalAmount')}
                  </p>
                  <p className="mt-1 text-2xl font-semibold text-gray-900 dark:text-white">
                    {formatCurrency(totalAmount)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Payments table */}
      <div className="bg-white dark:bg-gray-800 shadow overflow-hidden rounded-lg">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  {t('customer.name')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  {t('trip.location')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  {t('payment.amount')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  {t('payment.paymentMethod.title')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  {t('payment.paymentDate')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  {t('payment.verification.status')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  {t('payment.referenceNumber')}
                </th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
              {isLoading ? (
                <tr>
                  <td colSpan="7" className="px-6 py-4 text-center">
                    <div className="flex justify-center">
                      <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-blue-500"></div>
                    </div>
                  </td>
                </tr>
              ) : payments.length > 0 ? (
                payments.map(payment => (
                  <tr key={payment.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                      {getCustomerNames(payment)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                      {payment.reservation?.trip?.location || '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                      {formatCurrency(payment.amount)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                      {t(`payment.paymentMethod.${payment.payment_method}`)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                      {formatDate(payment.payment_date)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${getVerificationStatusClass(payment.verification_status)}`}>
                        {t(`payment.verification.${payment.verification_status}`)}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                      {payment.reference_number || '-'}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="px-6 py-4 text-center text-sm text-gray-500 dark:text-gray-400">
                    {error ? error : t('payment.noPayments')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default PaymentHistoryView; 