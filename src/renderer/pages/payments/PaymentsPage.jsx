import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import PaymentModal from '../../components/modals/PaymentModal';
import ReceiptModal from '../../components/modals/ReceiptModal';
import PaymentVerificationModal from '../../components/modals/PaymentVerificationModal';
import PaymentHistoryView from '../../components/payments/PaymentHistoryView';
import RetailPaymentSchedule from '../../components/payments/RetailPaymentSchedule';
import { useNotification } from '../../contexts/NotificationContext';
import { formatCurrencySync, formatDateSync } from '../../utils/formatters';

const PaymentsPage = () => {
  const { t } = useTranslation();
  const { success, error: showError, warning } = useNotification();
  
  const [payments, setPayments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState('all');
  const [verificationStatusFilter, setVerificationStatusFilter] = useState('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [isVerificationModalOpen, setIsVerificationModalOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [selectedReceiptPayment, setSelectedReceiptPayment] = useState(null);
  const [selectedVerificationPayment, setSelectedVerificationPayment] = useState(null);
  const [error, setError] = useState(null);
  const [pendingVerificationCount, setPendingVerificationCount] = useState(0);
  const [activeTab, setActiveTab] = useState('all-payments');

  // Fetch payments on component mount
  useEffect(() => {
    fetchPayments();
    fetchPendingVerificationCount();
  }, []);

  // Fetch payments from the database
  const fetchPayments = async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      const response = await window.api.payments.getByVerificationStatus(verificationStatusFilter);
      
      if (response.success) {
        setPayments(response.data || []);
      } else {
        setError(response.error || t('common.error'));
        showError(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error fetching payments:', err);
      setError(err.message || t('common.error'));
      showError(err.message || t('common.error'));
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch the count of payments pending verification
  const fetchPendingVerificationCount = async () => {
    try {
      const response = await window.api.payments.getPendingVerification();
      
      if (response.success) {
        setPendingVerificationCount(response.data.length);
      }
    } catch (err) {
      console.error('Error fetching pending verification count:', err);
    }
  };

  // Open modal for creating a new payment
  const handleAddPayment = () => {
    setSelectedPayment(null);
    setIsModalOpen(true);
  };

  // Open modal for editing an existing payment
  const handleEditPayment = (payment) => {
    setSelectedPayment(payment);
    setIsModalOpen(true);
  };

  // Open modal for verifying a payment
  const handleVerifyPayment = (payment) => {
    setSelectedVerificationPayment(payment);
    setIsVerificationModalOpen(true);
  };

  // Handle payment verification
  const handleVerify = async (paymentId, notes) => {
    try {
      const response = await window.api.payments.verifyPayment({
        id: paymentId,
        verificationStatus: 'verified',
        notes
      });
      
      if (response.success) {
        success(t('payment.verification.verificationSuccess'));
        // Update local payment state
        setPayments(prevPayments => prevPayments.map(p => 
          p.id === paymentId ? response.data : p
        ));
        // Update pending verification count
        fetchPendingVerificationCount();
      } else {
        throw new Error(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error verifying payment:', err);
      showError(err.message || t('common.error'));
      throw err; // Re-throw for the modal to handle
    }
  };

  // Handle payment rejection
  const handleReject = async (paymentId, notes) => {
    try {
      const response = await window.api.payments.verifyPayment({
        id: paymentId,
        verificationStatus: 'rejected',
        notes
      });
      
      if (response.success) {
        warning(t('payment.verification.rejectionSuccess'));
        // Update local payment state
        setPayments(prevPayments => prevPayments.map(p => 
          p.id === paymentId ? response.data : p
        ));
        // Update pending verification count
        fetchPendingVerificationCount();
      } else {
        throw new Error(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error rejecting payment:', err);
      showError(err.message || t('common.error'));
      throw err; // Re-throw for the modal to handle
    }
  };

  // Open modal for viewing a payment receipt
  const handleShowReceipt = async (payment) => {
    try {
      // Make sure we have a valid payment ID
      if (!payment || !payment.id) {
        showError(t('common.error'));
        return;
      }
      
      // Fetch the full payment details including all reservation and trip details
      const response = await window.api.payments.getById(parseInt(payment.id, 10));
      
      if (response.success && response.data) {
        setSelectedReceiptPayment(response.data);
        setIsReceiptModalOpen(true);
      } else {
        showError(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error fetching payment details for receipt:', err);
      showError(err.message || t('common.error'));
    }
  };

  // Save payment (create or update)
  const handleSavePayment = async (paymentData) => {
    try {
      if (selectedPayment) {
        // Update existing payment
        const response = await window.api.payments.update(selectedPayment.id, paymentData);
        if (response.success) {
          // Update the payment in the local state
          setPayments(payments.map(p => p.id === selectedPayment.id ? response.data : p));
          
          // Get reservation details for notification
          const reservation = response.data.reservation;
          const paymentStatus = reservation.payment_status;
          const customerName = getCustomerNames(response.data);
          const tripLocation = reservation.trip?.location || t('common.unknown');
          
          // Show appropriate notification based on payment status
          if (paymentStatus === 'completed') {
            success(t('payment.statusUpdatedToCompleted', { customerName, tripLocation }));
          } else if (paymentStatus === 'partial') {
            warning(t('payment.statusUpdatedToPartial', { customerName, tripLocation }));
          } else {
            success(t('payment.updateSuccess'));
          }
          
          // Refresh to ensure all data is up to date
          fetchPayments();
          fetchPendingVerificationCount();
        } else {
          throw new Error(response.error || t('common.error'));
        }
      } else {
        // Create new payment
        const response = await window.api.payments.create(paymentData);
        if (response.success) {
          // Add the new payment to the local state
          setPayments([response.data, ...payments]);
          
          // Show success notification
          success(t('payment.createSuccess'));
          
          // Refresh to ensure all data is up to date
          fetchPayments();
          fetchPendingVerificationCount();
        } else {
          throw new Error(response.error || t('common.error'));
        }
      }
    } catch (err) {
      console.error('Error saving payment:', err);
      showError(err.message || t('common.error'));
      throw err;
    }
  };

  // Delete a payment
  const handleDeletePayment = async (paymentId) => {
    try {
      // Confirm deletion with the user
      if (!window.confirm(t('payment.deleteConfirm'))) {
        return;
      }
      
      const response = await window.api.payments.delete(paymentId);
      
      if (response.success) {
        // Remove the payment from the local state
        setPayments(payments.filter(p => p.id !== paymentId));
        success(t('payment.deleteSuccess'));
        fetchPendingVerificationCount();
      } else {
        throw new Error(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error deleting payment:', err);
      showError(err.message || t('common.error'));
    }
  };

  // Handle verification filter change
  const handleVerificationStatusFilterChange = (status) => {
    setVerificationStatusFilter(status);
    // Refetch payments with the new filter
    setIsLoading(true);
    window.api.payments.getByVerificationStatus(status)
      .then(response => {
        if (response.success) {
          setPayments(response.data || []);
        } else {
          showError(response.error || t('common.error'));
        }
      })
      .catch(err => {
        console.error('Error fetching payments by verification status:', err);
        showError(err.message || t('common.error'));
      })
      .finally(() => {
        setIsLoading(false);
      });
  };

  // Filter payments based on search term and payment method
  const filteredPayments = payments.filter(payment => {
    // Filter by search term (matching customer name, reservation id, or reference number)
    const matchesSearch = searchTerm === '' || 
      (payment.reservation?.customers.some(c => 
        `${c.customer?.name} ${c.customer?.surname}`.toLowerCase().includes(searchTerm.toLowerCase())
      )) ||
      payment.reference_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      String(payment.reservation_id).includes(searchTerm);
    
    // Filter by payment method
    const matchesPaymentMethod = paymentMethodFilter === 'all' || payment.payment_method === paymentMethodFilter;
    
    return matchesSearch && matchesPaymentMethod;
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
    <div className="space-y-4 sm:space-y-6 animate-fade-in p-2 sm:p-0">
      {/* Page header with gradient background */}
      <div className="flex flex-col items-start justify-between bg-gradient-to-r from-green-500 to-emerald-600 text-white p-3 sm:p-4 md:p-6 rounded-lg sm:rounded-xl shadow-lg">
        <div className="w-full mb-3 sm:mb-4">
          <h1 className="text-xl sm:text-2xl font-bold mb-1 sm:mb-2">
            {t('nav.payments')}
          </h1>
          <p className="text-green-100 text-sm sm:text-base">
            {t('common.showing')}: <span className="font-semibold">{filteredPayments.length}</span> {t('common.results')}
          </p>
        </div>
        <button 
          onClick={handleAddPayment}
          className="w-full sm:w-auto flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 text-white py-2.5 sm:py-3 px-4 rounded-lg focus:outline-none focus:ring-2 focus:ring-white/50 focus:ring-offset-1 focus:ring-offset-green-600 transition-all duration-200 text-sm sm:text-base min-h-[44px]"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 sm:h-5 sm:w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
          <span>{t('payment.addNew')}</span>
        </button>
      </div>

      {/* Pending verification alert */}
      {pendingVerificationCount > 0 && (
        <div className="bg-yellow-50 dark:bg-yellow-900/20 border-l-4 border-yellow-400 p-3 sm:p-4 rounded-lg shadow-sm mx-2 sm:mx-0">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <svg className="h-4 w-4 sm:h-5 sm:w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 10a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3 flex-1 min-w-0">
              <p className="text-sm text-yellow-700 dark:text-yellow-200">
                <span className="font-medium">{t('payment.verification.pendingVerification')}: </span>
                {pendingVerificationCount} {pendingVerificationCount === 1 ? t('payment.title.singular') : t('payment.title')}
              </p>
            </div>
            <div className="ml-auto pl-3 flex-shrink-0">
              <button
                className="px-3 py-1.5 text-sm font-medium rounded-md text-yellow-700 bg-yellow-100 hover:bg-yellow-200 dark:bg-yellow-800 dark:text-yellow-100 dark:hover:bg-yellow-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-yellow-500 transition-all duration-200 min-h-[32px]"
                onClick={() => handleVerificationStatusFilterChange('pending')}
              >
                {t('common.view')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tabs navigation */}
      <div className="border-b border-gray-200 dark:border-gray-700 mx-2 sm:mx-0">
        <nav className="-mb-px flex space-x-4 sm:space-x-8 overflow-x-auto">
          <button
            className={`py-3 sm:py-4 px-1 border-b-2 font-medium text-sm whitespace-nowrap transition-colors duration-200 ${
              activeTab === 'all-payments'
                ? 'border-green-500 text-green-600 dark:text-green-400'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200'
            }`}
            onClick={() => setActiveTab('all-payments')}
          >
            {t('payment.allPayments')}
          </button>
          <button
            className={`py-3 sm:py-4 px-1 border-b-2 font-medium text-sm whitespace-nowrap transition-colors duration-200 ${
              activeTab === 'payment-history'
                ? 'border-green-500 text-green-600 dark:text-green-400'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200'
            }`}
            onClick={() => setActiveTab('payment-history')}
          >
            {t('payment.history.view')}
          </button>
          <button
            className={`py-3 sm:py-4 px-1 border-b-2 font-medium text-sm whitespace-nowrap transition-colors duration-200 ${
              activeTab === 'payment-schedule'
                ? 'border-green-500 text-green-600 dark:text-green-400'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200'
            }`}
            onClick={() => setActiveTab('payment-schedule')}
          >
            {t('payment.retailSchedule.view')}
          </button>
        </nav>
      </div>

      {activeTab === 'all-payments' && (
        <>
          {/* Search and filters */}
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
                  className="block w-full pl-9 sm:pl-10 pr-3 sm:pr-4 py-2.5 sm:py-3 text-sm sm:text-base border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-green-500 transition-all duration-200 min-h-[44px]"
                />
              </div>

              {/* Filters */}
              <div className="grid grid-cols-1 gap-3 sm:gap-4 xs:grid-cols-2">
                <select 
                  value={paymentMethodFilter}
                  onChange={(e) => setPaymentMethodFilter(e.target.value)}
                  className="block w-full px-3 sm:px-4 py-2.5 sm:py-3 text-sm sm:text-base border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-green-500 transition-all duration-200 min-h-[44px]"
                >
                  <option value="all">{t('payment.paymentMethod.title')}: {t('common.all')}</option>
                  <option value="CCP">{t('payment.paymentMethod.CCP')}</option>
                  <option value="gold">{t('payment.paymentMethod.gold')}</option>
                  <option value="hand">{t('payment.paymentMethod.hand')}</option>
                </select>

                <select 
                  value={verificationStatusFilter}
                  onChange={(e) => handleVerificationStatusFilterChange(e.target.value)}
                  className="block w-full px-3 sm:px-4 py-2.5 sm:py-3 text-sm sm:text-base border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-green-500 transition-all duration-200 min-h-[44px]"
                >
                  <option value="all">{t('payment.verification.filterAll')}</option>
                  <option value="pending">{t('payment.verification.filterPending')}</option>
                  <option value="verified">{t('payment.verification.filterVerified')}</option>
                  <option value="rejected">{t('payment.verification.filterRejected')}</option>
                </select>
              </div>
            </div>
          </div>

          {/* Payments data grid */}
          <div className="bg-white dark:bg-gray-800 rounded-lg sm:rounded-xl shadow-md overflow-hidden mx-2 sm:mx-0">
            {/* Desktop table view */}
            <div className="hidden lg:block max-h-[calc(100vh-20rem)]">
              <div className="overflow-x-auto overflow-y-auto">
                <table className="min-w-full table-fixed divide-y divide-gray-200 dark:divide-gray-700">
                  <thead className="bg-gray-50 dark:bg-gray-700 sticky top-0 z-10">
                    <tr>
                      <th className="w-1/5 px-3 sm:px-4 md:px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                        {t('customer.name')}
                      </th>
                      <th className="w-1/6 px-3 sm:px-4 md:px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                        {t('trip.location')}
                      </th>
                      <th className="w-1/8 px-3 sm:px-4 md:px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                        {t('payment.amount')}
                      </th>
                      <th className="w-1/8 px-3 sm:px-4 md:px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                        {t('payment.paymentMethod.title')}
                      </th>
                      <th className="w-1/8 px-3 sm:px-4 md:px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                        {t('payment.paymentDate')}
                      </th>
                      <th className="w-1/8 px-3 sm:px-4 md:px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                        {t('payment.verification.status')}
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
                            <div className="animate-spin rounded-full h-10 w-10 sm:h-12 sm:w-12 border-t-2 border-b-2 border-green-500 mb-3"></div>
                            <p className="text-sm text-gray-500 dark:text-gray-400">{t('common.loading')}</p>
                          </div>
                        </td>
                      </tr>
                    ) : filteredPayments.length > 0 ? (
                      filteredPayments.map(payment => (
                        <tr key={payment.id} className="hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors duration-150">
                          <td className="px-3 sm:px-4 md:px-6 py-4 text-sm text-gray-900 dark:text-white">
                            <div className="truncate max-w-[150px]" title={getCustomerNames(payment)}>
                              {getCustomerNames(payment)}
                            </div>
                          </td>
                          <td className="px-3 sm:px-4 md:px-6 py-4 text-sm text-gray-900 dark:text-white">
                            <div className="truncate max-w-[120px]" title={payment.reservation?.trip?.location || '-'}>
                              {payment.reservation?.trip?.location || '-'}
                            </div>
                          </td>
                          <td className="px-3 sm:px-4 md:px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                            {formatPrice(payment.amount)}
                          </td>
                          <td className="px-3 sm:px-4 md:px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                            {t(`payment.paymentMethod.${payment.payment_method}`)}
                          </td>
                          <td className="px-3 sm:px-4 md:px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                            {formatDate(payment.payment_date)}
                          </td>
                          <td className="px-3 sm:px-4 md:px-6 py-4 whitespace-nowrap text-sm">
                            <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getVerificationStatusClass(payment.verification_status)}`}>
                              {t(`payment.verification.${payment.verification_status}`)}
                            </span>
                          </td>
                          <td className="px-3 sm:px-4 md:px-6 py-4 whitespace-nowrap text-sm font-medium">
                            <div className="flex flex-wrap gap-1">
                              <button 
                                className="inline-flex items-center px-2 py-1 border border-transparent text-xs font-medium rounded text-green-700 bg-green-100 hover:bg-green-200 dark:text-green-100 dark:bg-green-900/50 dark:hover:bg-green-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 transition-all duration-200"
                                onClick={() => handleShowReceipt(payment)}
                              >
                                {t('receipt.view')}
                              </button>
                              <button 
                                className="inline-flex items-center px-2 py-1 border border-transparent text-xs font-medium rounded text-purple-700 bg-purple-100 hover:bg-purple-200 dark:text-purple-100 dark:bg-purple-900/50 dark:hover:bg-purple-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-500 transition-all duration-200"
                                onClick={() => handleVerifyPayment(payment)}
                              >
                                {t('payment.verification.changeStatus')}
                              </button>
                              {payment.verification_status === 'pending' && (payment.payment_method === 'CCP' || payment.payment_method === 'gold') && (
                                <button 
                                  className="inline-flex items-center px-2 py-1 border border-transparent text-xs font-medium rounded text-blue-700 bg-blue-100 hover:bg-blue-200 dark:text-blue-100 dark:bg-blue-900/50 dark:hover:bg-blue-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-all duration-200"
                                  onClick={() => handleEditPayment(payment)}
                                >
                                  {t('common.update')}
                                </button>
                              )}
                              <button 
                                className="inline-flex items-center px-2 py-1 border border-transparent text-xs font-medium rounded text-red-700 bg-red-100 hover:bg-red-200 dark:text-red-100 dark:bg-red-900/50 dark:hover:bg-red-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 transition-all duration-200"
                                onClick={() => handleDeletePayment(payment.id)}
                              >
                                {t('common.delete')}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="7" className="px-6 py-12 text-center">
                          <div className="flex flex-col items-center justify-center">
                            <svg className="h-10 w-10 sm:h-12 sm:w-12 text-gray-400 dark:text-gray-500 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                            </svg>
                            <p className="text-sm sm:text-base text-gray-500 dark:text-gray-400 font-medium">
                              {searchTerm || paymentMethodFilter !== 'all' || verificationStatusFilter !== 'all'
                                ? t('common.noSearchResults')
                                : t('common.noData')
                              }
                            </p>
                            {(searchTerm || paymentMethodFilter !== 'all' || verificationStatusFilter !== 'all') && (
                              <button 
                                className="mt-3 inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-md text-green-700 bg-green-100 hover:bg-green-200 dark:text-green-100 dark:bg-green-900/50 dark:hover:bg-green-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 transition-all duration-200 min-h-[32px]"
                                onClick={() => {
                                  setSearchTerm('');
                                  setPaymentMethodFilter('all');
                                  setVerificationStatusFilter('all');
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
            </div>

            {/* Mobile/Tablet card view */}
            <div className="lg:hidden divide-y divide-gray-200 dark:divide-gray-700 max-h-[calc(100vh-20rem)] overflow-y-auto">
              {isLoading ? (
                <div className="py-8 flex flex-col items-center justify-center">
                  <div className="animate-spin rounded-full h-8 w-8 sm:h-10 sm:w-10 border-t-2 border-b-2 border-green-500 mb-2"></div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{t('common.loading')}</p>
                </div>
              ) : filteredPayments.length > 0 ? (
                filteredPayments.map(payment => (
                  <div 
                    key={payment.id} 
                    className="p-3 sm:p-4 bg-white dark:bg-gray-800 transition-colors duration-200 hover:bg-gray-50 dark:hover:bg-gray-600/50"
                  >
                    <div className="space-y-3">
                      {/* Header with customer and verification status */}
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <h3 className="font-medium text-gray-900 dark:text-white text-sm sm:text-base truncate">
                            {getCustomerNames(payment)}
                          </h3>
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                            ID: {payment.id}
                          </p>
                        </div>
                        <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getVerificationStatusClass(payment.verification_status)} ml-2 flex-shrink-0`}>
                          {t(`payment.verification.${payment.verification_status}`)}
                        </span>
                      </div>

                      {/* Trip location */}
                      <div>
                        <p className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400 font-medium">
                          {t('trip.location')}
                        </p>
                        <p className="text-sm text-gray-900 dark:text-white mt-1 truncate">
                          {payment.reservation?.trip?.location || '-'}
                        </p>
                      </div>

                      {/* Payment details grid */}
                      <div className="grid grid-cols-1 xs:grid-cols-2 gap-3 pt-2 border-t border-gray-100 dark:border-gray-600">
                        <div>
                          <p className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400 font-medium">
                            {t('payment.amount')}
                          </p>
                          <p className="text-base font-semibold text-gray-900 dark:text-white mt-1">
                            {formatPrice(payment.amount)}
                          </p>
                        </div>
                        <div className="xs:text-right">
                          <p className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400 font-medium">
                            {t('payment.paymentMethod.title')}
                          </p>
                          <p className="text-sm text-gray-900 dark:text-white mt-1">
                            {t(`payment.paymentMethod.${payment.payment_method}`)}
                          </p>
                        </div>
                        <div className="xs:col-span-2">
                          <p className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400 font-medium">
                            {t('payment.paymentDate')}
                          </p>
                          <p className="text-sm text-gray-900 dark:text-white mt-1">
                            {formatDate(payment.payment_date)}
                          </p>
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div className="pt-3 border-t border-gray-100 dark:border-gray-600">
                        <div className="grid grid-cols-1 gap-2">
                          {/* Primary action - View receipt */}
                          <button 
                            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 text-sm font-medium rounded-lg text-green-700 bg-green-100 hover:bg-green-200 dark:text-green-100 dark:bg-green-900/50 dark:hover:bg-green-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 transition-all duration-200 min-h-[44px]"
                            onClick={() => handleShowReceipt(payment)}
                          >
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            </svg>
                            {t('receipt.view')}
                          </button>
                          
                          {/* Secondary actions */}
                          <div className="grid grid-cols-2 gap-2">
                            <button 
                              className="flex items-center justify-center gap-1 px-3 py-2 text-sm font-medium rounded-lg text-purple-700 bg-purple-100 hover:bg-purple-200 dark:text-purple-100 dark:bg-purple-900/50 dark:hover:bg-purple-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-500 transition-all duration-200 min-h-[40px]"
                              onClick={() => handleVerifyPayment(payment)}
                            >
                              <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                              <span className="truncate">{t('common.verify')}</span>
                            </button>
                            
                            {payment.verification_status === 'pending' && (payment.payment_method === 'CCP' || payment.payment_method === 'gold') ? (
                              <button 
                                className="flex items-center justify-center gap-1 px-3 py-2 text-sm font-medium rounded-lg text-blue-700 bg-blue-100 hover:bg-blue-200 dark:text-blue-100 dark:bg-blue-900/50 dark:hover:bg-blue-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-all duration-200 min-h-[40px]"
                                onClick={() => handleEditPayment(payment)}
                              >
                                <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                                {t('common.update')}
                              </button>
                            ) : (
                              <button 
                                className="flex items-center justify-center gap-1 px-3 py-2 text-sm font-medium rounded-lg text-red-700 bg-red-100 hover:bg-red-200 dark:text-red-100 dark:bg-red-900/50 dark:hover:bg-red-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 transition-all duration-200 min-h-[40px]"
                                onClick={() => handleDeletePayment(payment.id)}
                              >
                                <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                                {t('common.delete')}
                              </button>
                            )}
                          </div>
                          
                          {/* Delete button for pending payments with edit capability */}
                          {payment.verification_status === 'pending' && (payment.payment_method === 'CCP' || payment.payment_method === 'gold') && (
                            <button 
                              className="w-full flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium rounded-lg text-red-700 bg-red-100 hover:bg-red-200 dark:text-red-100 dark:bg-red-900/50 dark:hover:bg-red-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 transition-all duration-200 min-h-[40px]"
                              onClick={() => handleDeletePayment(payment.id)}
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
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                  </svg>
                  <p className="text-sm text-gray-500 dark:text-gray-400 font-medium text-center mb-3">
                    {searchTerm || paymentMethodFilter !== 'all' || verificationStatusFilter !== 'all'
                      ? t('common.noSearchResults')
                      : t('common.noData')
                    }
                  </p>
                  {(searchTerm || paymentMethodFilter !== 'all' || verificationStatusFilter !== 'all') && (
                    <button 
                      className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-lg text-green-700 bg-green-100 hover:bg-green-200 dark:text-green-100 dark:bg-green-900/50 dark:hover:bg-green-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 min-h-[44px]"
                      onClick={() => {
                        setSearchTerm('');
                        setPaymentMethodFilter('all');
                        setVerificationStatusFilter('all');
                      }}
                    >
                      {t('common.clearSearch')}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {activeTab === 'payment-history' && <PaymentHistoryView />}

      {activeTab === 'payment-schedule' && <RetailPaymentSchedule />}

      {/* Payment modal */}
      <PaymentModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        payment={selectedPayment}
        onSave={handleSavePayment}
      />
      
      {/* Receipt modal */}
      <ReceiptModal
        isOpen={isReceiptModalOpen}
        onClose={() => setIsReceiptModalOpen(false)}
        payment={selectedReceiptPayment}
      />
      
      {/* Verification modal */}
      <PaymentVerificationModal
        isOpen={isVerificationModalOpen}
        onClose={() => setIsVerificationModalOpen(false)}
        payment={selectedVerificationPayment}
        onVerify={handleVerify}
        onReject={handleReject}
      />
    </div>
  );
};

export default PaymentsPage;