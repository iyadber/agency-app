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
      <div className="mb-6">
        <h3 className="text-xl font-semibold text-gray-800 dark:text-white mb-4">
          {t('payment.retailSchedule.title')}
        </h3>
        
        {/* Reservation selector */}
        <div className="mb-4">
          <label htmlFor="reservation-select" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            {t('reservation.filter')}
          </label>
          <select
            id="reservation-select"
            value={selectedReservationId}
            onChange={(e) => handleReservationChange(e.target.value)}
            className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md dark:bg-gray-700 dark:border-gray-600 dark:text-white"
          >
            <option value="">{t('payment.retailSchedule.allPendingOverdue')}</option>
            {reservations.map(reservation => {
              // Get customer names
              const customerNames = reservation.customers.map(c => 
                `${c.customer.name} ${c.customer.surname}`
              ).join(', ');
              
              return (
                <option key={reservation.id} value={reservation.id}>
                  {`ID: ${reservation.id} - ${customerNames} - ${reservation.trip.location}`}
                </option>
              );
            })}
          </select>
        </div>
      </div>

      {/* Scheduled payments table */}
      <div className="bg-white dark:bg-gray-800 shadow overflow-hidden rounded-lg">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  {t('reservation.id')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  {t('customer.name')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  {t('payment.dueDate')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  {t('payment.status')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  {t('payment.amount')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  {t('payment.timeRemaining')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  {t('common.actions')}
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
              ) : scheduledPayments.length > 0 ? (
                scheduledPayments.map(payment => (
                  <tr key={payment.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                      {payment.reservation_id}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                      {getCustomerNames(payment)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                      {formatDate(payment.due_date)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${getStatusBadgeClass(payment.status)}`}>
                        {t(`payment.retailSchedule.status.${payment.status}`)}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                      {formatPrice(payment.amount)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                      {payment.status === 'pending' && getDaysRemainingOrOverdue(payment.due_date)}
                      {payment.status === 'overdue' && (
                        <span className="text-red-600 dark:text-red-400">
                          {getDaysRemainingOrOverdue(payment.due_date)}
                        </span>
                      )}
                      {payment.status === 'paid' && formatDate(payment.payment_date)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      {payment.status !== 'paid' && (
                        <button 
                          className="inline-flex items-center px-2.5 py-1.5 border border-transparent text-xs font-medium rounded text-green-700 bg-green-100 hover:bg-green-200 dark:text-green-100 dark:bg-green-900/50 dark:hover:bg-green-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 transition-all duration-200"
                          onClick={() => handlePayNow(payment)}
                        >
                          {t('payment.payNow')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="px-6 py-4 text-center text-sm text-gray-500 dark:text-gray-400">
                    {error ? error : t('payment.noScheduledPayments')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payment Modal */}
      {isPaymentModalOpen && (
        <div className="fixed z-50 inset-0 overflow-y-auto">
          <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
            <div className="fixed inset-0 transition-opacity" aria-hidden="true" onClick={() => setIsPaymentModalOpen(false)}>
              <div className="absolute inset-0 bg-gray-500 opacity-75 dark:bg-gray-900 dark:opacity-90"></div>
            </div>

            <span className="hidden sm:inline-block sm:align-middle sm:h-screen" aria-hidden="true">&#8203;</span>
            
            <div className="inline-block align-bottom bg-white dark:bg-gray-800 rounded-lg px-4 pt-5 pb-4 text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full sm:p-6">
              <div className="sm:flex sm:items-start">
                <div className="mx-auto flex-shrink-0 flex items-center justify-center h-12 w-12 rounded-full bg-green-100 dark:bg-green-900 sm:mx-0 sm:h-10 sm:w-10">
                  <svg className="h-6 w-6 text-green-600 dark:text-green-200" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div className="mt-3 text-center sm:mt-0 sm:ml-4 sm:text-left w-full">
                  <h3 className="text-lg leading-6 font-medium text-gray-900 dark:text-white" id="modal-title">
                    {t('payment.makePayment')}
                  </h3>
                  <div className="mt-2">
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      {t('payment.retailSchedule.paymentInstructions')}
                    </p>
                  </div>
                </div>
              </div>
              
              <form onSubmit={handleSubmitPayment} className="mt-5 sm:mt-4 space-y-4">
                {/* Amount */}
                <div>
                  <label htmlFor="amount" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    {t('payment.amount')}
                  </label>
                  <div className="mt-1">
                    <input
                      type="number"
                      step="0.01"
                      name="amount"
                      id="amount"
                      value={paymentFormData.amount}
                      onChange={handleInputChange}
                      className="shadow-sm focus:ring-green-500 focus:border-green-500 block w-full sm:text-sm border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-md"
                      required
                    />
                  </div>
                </div>
                
                {/* Payment Method */}
                <div>
                  <label htmlFor="payment_method" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    {t('payment.paymentMethod.title')}
                  </label>
                  <select
                    id="payment_method"
                    name="payment_method"
                    value={paymentFormData.payment_method}
                    onChange={handleInputChange}
                    className="mt-1 block w-full py-2 px-3 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-green-500 focus:border-green-500 sm:text-sm dark:text-white"
                  >
                    <option value="hand">{t('payment.paymentMethod.hand')}</option>
                    <option value="CCP">{t('payment.paymentMethod.CCP')}</option>
                    <option value="gold">{t('payment.paymentMethod.gold')}</option>
                  </select>
                </div>

                {/* Reference Number (only for CCP and gold) */}
                {(paymentFormData.payment_method === 'CCP' || paymentFormData.payment_method === 'gold') && (
                  <div>
                    <label htmlFor="reference_number" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      {t('payment.referenceNumber')}
                    </label>
                    <div className="mt-1">
                      <input
                        type="text"
                        name="reference_number"
                        id="reference_number"
                        value={paymentFormData.reference_number}
                        onChange={handleInputChange}
                        className="shadow-sm focus:ring-green-500 focus:border-green-500 block w-full sm:text-sm border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-md"
                        required={paymentFormData.payment_method === 'CCP' || paymentFormData.payment_method === 'gold'}
                      />
                    </div>
                  </div>
                )}

                {/* Notes */}
                <div>
                  <label htmlFor="notes" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    {t('common.notes')}
                  </label>
                  <div className="mt-1">
                    <textarea
                      id="notes"
                      name="notes"
                      rows="3"
                      value={paymentFormData.notes}
                      onChange={handleInputChange}
                      className="shadow-sm focus:ring-green-500 focus:border-green-500 block w-full sm:text-sm border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-md"
                    ></textarea>
                  </div>
                </div>

                <div className="mt-5 sm:mt-4 sm:flex sm:flex-row-reverse">
                  <button
                    type="submit"
                    className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-green-600 text-base font-medium text-white hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 sm:ml-3 sm:w-auto sm:text-sm"
                  >
                    {t('payment.submitPayment')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPaymentModalOpen(false)}
                    className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 dark:border-gray-600 shadow-sm px-4 py-2 bg-white dark:bg-gray-700 text-base font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 sm:mt-0 sm:w-auto sm:text-sm"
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