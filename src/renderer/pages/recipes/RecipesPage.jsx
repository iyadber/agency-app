import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import PaymentModal from '../../components/modals/PaymentModal';
import ReceiptModal from '../../components/modals/ReceiptModal';
import PaymentVerificationModal from '../../components/modals/PaymentVerificationModal';
import PaymentHistoryView from '../../components/recipes/PaymentHistoryView';
import RetailPaymentSchedule from '../../components/recipes/RetailPaymentSchedule';
import CustomerSelectionModal from '../../components/modals/CustomerSelectionModal';
import { useNotification } from '../../contexts/NotificationContext';
import { formatCurrencySync, formatDateSync } from '../../utils/formatters';

const RecipesPage = () => {
  const { t, i18n } = useTranslation();
  const { success, error: showError, warning } = useNotification();

  const [payments, setPayments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState([]);
  const [verificationStatusFilter, setVerificationStatusFilter] = useState('all');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [amountRange, setAmountRange] = useState({ min: '', max: '' });
  const [sortBy, setSortBy] = useState('payment_date');
  const [sortOrder, setSortOrder] = useState('desc');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [isVerificationModalOpen, setIsVerificationModalOpen] = useState(false);
  const [isRecipeNumberModalOpen, setIsRecipeNumberModalOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [selectedReceiptPayment, setSelectedReceiptPayment] = useState(null);
  const [selectedVerificationPayment, setSelectedVerificationPayment] = useState(null);
  const [selectedRecipeNumberPayment, setSelectedRecipeNumberPayment] = useState(null);
  const [isCustomerSelectionModalOpen, setIsCustomerSelectionModalOpen] = useState(false);
  const [customerSelectionList, setCustomerSelectionList] = useState([]);
  const [pendingReceiptPayment, setPendingReceiptPayment] = useState(null);
  const [error, setError] = useState(null);
  const [pendingVerificationCount, setPendingVerificationCount] = useState(0);
  const [activeTab, setActiveTab] = useState('all-payments');
  const [openDropdownId, setOpenDropdownId] = useState(null);
  const [isRTL, setIsRTL] = useState(false);

  // Search state
  const [showSearchSuggestions, setShowSearchSuggestions] = useState(false);
  const searchInputRef = useRef(null);
  const searchContainerRef = useRef(null);

  // Search commands configuration
  // Search commands configuration
  const searchCommands = [
    { command: '/method', aliases: ['/method', '/طريقة', '/نوع'], key: 'payment_method', label: t('payment.paymentMethod.title'), icon: '💳', description: t('payment.filters.searchByMethod') || 'Search by payment method' },
    { command: '/status', aliases: ['/status', '/حالة'], key: 'verification_status', label: t('payment.verification.status'), icon: '✓', description: t('payment.filters.searchByStatus') || 'Search by verification status' },
    { command: '/customer', aliases: ['/customer', '/cust', '/عميل', '/زبون'], key: 'customer', label: t('common.customer'), icon: '👤', description: 'Search by customer name' },
    { command: '/recipe', aliases: ['/recipe', '/receipt', '/وصل', '/إيصال'], key: 'recipe_number', label: t('payment.table.recipeNumber'), icon: '#', description: 'Search by recipe number' },
    { command: '/ref', aliases: ['/ref', '/مرجع'], key: 'reference_number', label: t('payment.table.referenceNumber'), icon: '🔍', description: 'Search by reference number' },
    { command: '/amount', aliases: ['/amount', '/amt', '/مبلغ', '/قيمة'], key: 'amount', label: t('payment.table.amount'), icon: '💰', description: t('payment.filters.searchByAmount') || 'Search by amount' }
  ];

  // Check if current language is RTL
  useEffect(() => {
    setIsRTL(i18n.language === 'ar');
  }, [i18n.language]);

  // Fetch payments on component mount
  useEffect(() => {
    fetchPayments();
    fetchPendingVerificationCount();
  }, []);

  // Handle click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (openDropdownId && !event.target.closest('.dropdown-container')) {
        setOpenDropdownId(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [openDropdownId]);

  // Fetch payments from the database
  const fetchPayments = async () => {
    try {
      setIsLoading(true);
      setError(null);

      const response = await window.api.payments.getAll();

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

  // Helper to calculate remaining balance using local state
  const getRemainingBalanceForPayment = (paymentId, reservationId, adjustedPrice) => {
    // Get all payments for this reservation from local state
    const reservationPayments = payments.filter(p =>
      p.reservation_id === reservationId &&
      p.verification_status !== 'rejected'
    );

    // Sort by payment date
    const sortedPayments = reservationPayments.sort((a, b) =>
      new Date(a.payment_date) - new Date(b.payment_date)
    );

    // Find cumulative sum up to and including this payment
    let cumulativeSum = 0;
    for (const p of sortedPayments) {
      cumulativeSum += parseFloat(p.amount) || 0;
      if (p.id === paymentId) break;
    }

    return Math.max(0, adjustedPrice - cumulativeSum);
  };

  // Handle customer selection for receipt

  const handleCustomerSelected = (customer) => {
    if (pendingReceiptPayment) {
      const paymentWithCustomer = {
        ...pendingReceiptPayment,
        selectedCustomerName: `${customer.customer?.name} ${customer.customer?.surname}`
      };

      if (window.api && window.api.receipts) {
        window.api.receipts.openEditor(paymentWithCustomer);
      } else {
        setSelectedReceiptPayment(paymentWithCustomer);
        setIsReceiptModalOpen(true);
      }
    }
    setIsCustomerSelectionModalOpen(false);
    setPendingReceiptPayment(null);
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
        const paymentData = response.data;

        // Calculate remaining balance using local state (which is accurate for list view)
        const remainingBalance = getRemainingBalanceForPayment(
          paymentData.id,
          paymentData.reservation_id,
          paymentData.reservation?.adjusted_price || 0
        );

        paymentData.calculated_remaining_balance = remainingBalance;

        // Check if reservation has multiple customers
        if (paymentData.reservation && paymentData.reservation.customers && paymentData.reservation.customers.length > 1) {
          setPendingReceiptPayment(paymentData);
          setCustomerSelectionList(paymentData.reservation.customers);
          setIsCustomerSelectionModalOpen(true);
        } else {
          // Use new advanced receipt editor
          if (window.api && window.api.receipts) {
            window.api.receipts.openEditor(paymentData);
          } else {
            // Fallback to old modal if API not available
            setSelectedReceiptPayment(paymentData);
            setIsReceiptModalOpen(true);
          }
        }
      } else {
        showError(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error fetching payment details for receipt:', err);
      showError(err.message || t('common.error'));
    }
  };

  // Open modal for changing recipe number
  const handleChangeRecipeNumber = (payment) => {
    setSelectedRecipeNumberPayment(payment);
    setIsRecipeNumberModalOpen(true);
  };

  // Handle recipe number update
  const handleUpdateRecipeNumber = async (newRecipeNumber) => {
    try {
      if (!selectedRecipeNumberPayment) return;

      const response = await window.api.payments.update(selectedRecipeNumberPayment.id, {
        recipe_number: newRecipeNumber
      });

      if (response.success) {
        // Update the payment in the local state
        setPayments(payments.map(p => p.id === selectedRecipeNumberPayment.id ? response.data : p));
        success(t('payment.recipeNumberUpdated'));
        setIsRecipeNumberModalOpen(false);
        setSelectedRecipeNumberPayment(null);
      } else {
        throw new Error(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error updating recipe number:', err);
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
    // Note: We now handle filtering on the client side with the enhanced filter function
    // so we don't need to refetch from the database for this filter
  };

  // Enhanced filter function with comprehensive filtering and sorting
  const filteredPayments = payments.filter(payment => {
    // Advanced search across multiple fields
    const searchFields = [
      payment.reservation?.customers?.map(c => `${c.customer?.name} ${c.customer?.surname}`).join(' '),
      payment.reference_number,
      String(payment.reservation_id),
      payment.recipe_number,
      payment.reservation?.trip?.location,
      payment.notes
    ].filter(Boolean).join(' ').toLowerCase();



    let matchesSearch = true;
    const lowerSearchTerm = searchTerm.toLowerCase().trim();

    // Check for command pattern: /command value
    if (lowerSearchTerm.startsWith('/')) {
      const firstSpaceIndex = lowerSearchTerm.indexOf(' ');
      if (firstSpaceIndex !== -1) {
        const command = lowerSearchTerm.substring(0, firstSpaceIndex);
        const value = lowerSearchTerm.substring(firstSpaceIndex + 1).trim();

        if (value) {
          // Find which command matches
          const matchedCmd = searchCommands.find(c => c.aliases.includes(command));

          if (matchedCmd) {
            switch (matchedCmd.key) {
              case 'payment_method':
                matchesSearch = payment.payment_method?.toLowerCase().includes(value) ||
                  t(`payment.paymentMethod.${payment.payment_method}`).toLowerCase().includes(value);
                break;
              case 'verification_status':
                matchesSearch = payment.verification_status?.toLowerCase().includes(value) ||
                  t(`payment.verification.${payment.verification_status}`).toLowerCase().includes(value);
                break;
              case 'customer':
                const customerNames = payment.reservation?.customers?.map(c => `${c.customer?.name} ${c.customer?.surname}`).join(' ').toLowerCase();
                matchesSearch = customerNames?.includes(value);
                break;
              case 'recipe_number':
                matchesSearch = payment.recipe_number?.toString().toLowerCase().includes(value);
                break;
              case 'reference_number':
                matchesSearch = payment.reference_number?.toLowerCase().includes(value);
                break;
              case 'amount':
                // Support basic comparison > <
                if (value.startsWith('>')) {
                  const threshold = parseFloat(value.substring(1));
                  matchesSearch = !isNaN(threshold) && parseFloat(payment.amount) > threshold;
                } else if (value.startsWith('<')) {
                  const threshold = parseFloat(value.substring(1));
                  matchesSearch = !isNaN(threshold) && parseFloat(payment.amount) < threshold;
                } else {
                  matchesSearch = payment.amount?.toString().includes(value);
                }
                break;
              default:
                matchesSearch = searchFields.includes(lowerSearchTerm);
            }
          } else {
            matchesSearch = searchFields.includes(lowerSearchTerm);
          }
        }
      } else if (lowerSearchTerm.length > 1) {
        matchesSearch = true;
      }
    } else {
      matchesSearch = searchTerm === '' || searchFields.includes(lowerSearchTerm);
    }

    // Payment method filter (multi-select)
    const matchesPaymentMethod = paymentMethodFilter.length === 0 || paymentMethodFilter.includes(payment.payment_method);

    // Verification status filter
    const matchesVerificationStatus = verificationStatusFilter === 'all' || payment.verification_status === verificationStatusFilter;

    // Date range filter
    const paymentDate = new Date(payment.payment_date);
    const matchesDateRange = (!dateRange.start || paymentDate >= new Date(dateRange.start)) &&
      (!dateRange.end || paymentDate <= new Date(dateRange.end));

    // Amount range filter
    const amount = parseFloat(payment.amount);
    const matchesAmountRange = (!amountRange.min || amount >= parseFloat(amountRange.min)) &&
      (!amountRange.max || amount <= parseFloat(amountRange.max));

    return matchesSearch && matchesPaymentMethod && matchesVerificationStatus && matchesDateRange && matchesAmountRange;
  }).sort((a, b) => {
    let aValue, bValue;

    switch (sortBy) {
      case 'customer_name':
        aValue = a.reservation?.customers?.[0]?.customer?.name || '';
        bValue = b.reservation?.customers?.[0]?.customer?.name || '';
        break;
      case 'amount':
        aValue = parseFloat(a.amount);
        bValue = parseFloat(b.amount);
        break;
      case 'payment_date':
        aValue = new Date(a.payment_date);
        bValue = new Date(b.payment_date);
        break;
      case 'verification_status':
        aValue = a.verification_status;
        bValue = b.verification_status;
        break;
      case 'payment_method':
        aValue = a.payment_method;
        bValue = b.payment_method;
        break;
      default:
        aValue = a.id;
        bValue = b.id;
    }

    if (typeof aValue === 'string') {
      return sortOrder === 'asc' ? aValue.localeCompare(bValue) : bValue.localeCompare(aValue);
    } else {
      return sortOrder === 'asc' ? aValue - bValue : bValue - aValue;
    }
  });

  // Get filter statistics
  const getFilterStats = () => {
    const stats = {
      total: payments.length,
      filtered: filteredPayments.length,
      paymentMethods: {},
      verificationStatus: {},
      byAmount: { low: 0, medium: 0, high: 0 }
    };

    payments.forEach(payment => {
      // Payment method stats
      stats.paymentMethods[payment.payment_method] = (stats.paymentMethods[payment.payment_method] || 0) + 1;

      // Verification status stats
      stats.verificationStatus[payment.verification_status] = (stats.verificationStatus[payment.verification_status] || 0) + 1;

      // Amount range stats (example thresholds)
      const amount = parseFloat(payment.amount);
      if (amount < 1000) stats.byAmount.low++;
      else if (amount < 5000) stats.byAmount.medium++;
      else stats.byAmount.high++;
    });

    return stats;
  };

  const filterStats = getFilterStats();

  // Quick filter presets
  const quickFilters = [
    {
      label: t('payment.filters.quickFilters.pendingVerification'),
      icon: '⏳',
      action: () => {
        setVerificationStatusFilter('pending');
        setPaymentMethodFilter([]);
        setDateRange({ start: '', end: '' });
        setAmountRange({ min: '', max: '' });
      }
    },
    {
      label: t('payment.filters.quickFilters.highAmount'),
      icon: '💰',
      action: () => {
        setAmountRange({ min: '5000', max: '' });
        setVerificationStatusFilter('all');
        setPaymentMethodFilter([]);
        setDateRange({ start: '', end: '' });
      }
    },
    {
      label: t('payment.filters.quickFilters.thisMonth'),
      icon: '📅',
      action: () => {
        const now = new Date();
        const start = new Date(now.getFullYear(), now.getMonth(), 1);
        const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        setDateRange({
          start: start.toISOString().split('T')[0],
          end: end.toISOString().split('T')[0]
        });
        setVerificationStatusFilter('all');
        setPaymentMethodFilter([]);
        setAmountRange({ min: '', max: '' });
      }
    },
    {
      label: t('payment.filters.quickFilters.ccpPayments'),
      icon: '🏦',
      action: () => {
        setPaymentMethodFilter(['CCP']);
        setVerificationStatusFilter('all');
        setDateRange({ start: '', end: '' });
        setAmountRange({ min: '', max: '' });
      }
    }
  ];

  // Check if any filters are active
  const hasActiveFilters = () => {
    return searchTerm !== '' ||
      paymentMethodFilter.length > 0 ||
      verificationStatusFilter !== 'all' ||
      dateRange.start !== '' ||
      dateRange.end !== '' ||
      amountRange.min !== '' ||
      amountRange.max !== '';
  };

  // Clear all filters
  const clearAllFilters = () => {
    setSearchTerm('');
    setPaymentMethodFilter([]);
    setVerificationStatusFilter('all');
    setDateRange({ start: '', end: '' });
    setAmountRange({ min: '', max: '' });
    setSortBy('payment_date');
    setSortOrder('desc');
  };

  // Handle payment method filter toggle
  const togglePaymentMethod = (method) => {
    setPaymentMethodFilter(prev =>
      prev.includes(method)
        ? prev.filter(m => m !== method)
        : [...prev, method]
    );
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

  // Handle dropdown toggle
  const handleDropdownToggle = (paymentId, event) => {
    event.preventDefault();
    event.stopPropagation();
    setOpenDropdownId(openDropdownId === paymentId ? null : paymentId);
  };

  // Handle right click to show dropdown
  const handleRightClick = (paymentId, event) => {
    event.preventDefault();
    setOpenDropdownId(paymentId);
  };

  // Close dropdown after action
  const handleActionAndClose = (action) => {
    action();
    setOpenDropdownId(null);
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
                onClick={() => setVerificationStatusFilter('pending')}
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
            className={`py-3 sm:py-4 px-1 border-b-2 font-medium text-sm whitespace-nowrap transition-colors duration-200 ${activeTab === 'all-payments'
              ? 'border-green-500 text-green-600 dark:text-green-400'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200'
              }`}
            onClick={() => setActiveTab('all-payments')}
          >
            {t('payment.allPayments')}
          </button>
          <button
            className={`py-3 sm:py-4 px-1 border-b-2 font-medium text-sm whitespace-nowrap transition-colors duration-200 ${activeTab === 'payment-history'
              ? 'border-green-500 text-green-600 dark:text-green-400'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200'
              }`}
            onClick={() => setActiveTab('payment-history')}
          >
            {t('payment.history.view')}
          </button>
          <button
            className={`py-3 sm:py-4 px-1 border-b-2 font-medium text-sm whitespace-nowrap transition-colors duration-200 ${activeTab === 'payment-schedule'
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
          {/* Enhanced Search and filters */}
          <div className="bg-white dark:bg-gray-800 rounded-lg sm:rounded-xl shadow-md mx-2 sm:mx-0 border border-gray-200 dark:border-gray-700">
            {/* Filter Header */}
            <div className="bg-gradient-to-r from-gray-50 to-gray-100 dark:from-gray-700 dark:to-gray-800 px-4 sm:px-6 py-4 border-b border-gray-200 dark:border-gray-700 rounded-t-lg sm:rounded-t-xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center space-x-3">
                  <svg className="h-5 w-5 text-gray-600 dark:text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.207A1 1 0 013 6.5V4z" />
                  </svg>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{t('payment.filters.advancedFilters')}</h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      {filterStats.filtered} {t('payment.filters.of')} {filterStats.total} {t('payment.filters.shown')}
                      {hasActiveFilters() && (
                        <span className="ml-2 text-blue-600 dark:text-blue-400 font-medium">
                          ({Object.values({ searchTerm, paymentMethodFilter, verificationStatusFilter, dateRange, amountRange }).filter(v =>
                            Array.isArray(v) ? v.length > 0 : (typeof v === 'object' ? Object.values(v).some(val => val !== '') : v !== 'all' && v !== '')
                          ).length} {t('payment.filters.activeFilters')})
                        </span>
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                    className="inline-flex items-center px-3 py-2 text-sm font-medium rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all duration-200"
                  >
                    <svg className={`h-4 w-4 mr-2 transition-transform duration-200 ${showAdvancedFilters ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                    {showAdvancedFilters ? t('payment.filters.hideFilters') : t('payment.filters.showFilters')}
                  </button>
                  {hasActiveFilters() && (
                    <button
                      onClick={clearAllFilters}
                      className="inline-flex items-center px-3 py-2 text-sm font-medium rounded-lg text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 hover:bg-red-100 dark:hover:bg-red-900/30 focus:outline-none focus:ring-2 focus:ring-red-500 transition-all duration-200"
                    >
                      <svg className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                      {t('payment.filters.clearAll')}
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-6 space-y-6">
              {/* Quick Filters */}
              <div className="flex flex-wrap gap-2">
                {quickFilters.map((filter, index) => (
                  <button
                    key={index}
                    onClick={filter.action}
                    className="inline-flex items-center px-3 py-2 text-sm font-medium rounded-full bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/30 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all duration-200"
                  >
                    <span className="mr-2">{filter.icon}</span>
                    {filter.label}
                  </button>
                ))}
              </div>

              {/* Main Search */}
              <div className="relative" ref={searchContainerRef}>
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <svg className="h-5 w-5 text-gray-400 dark:text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder={t('payment.filters.searchPlaceholder') + " (" + t('costs.filters.tryCommands', { defaultValue: 'Try /method, /status...' }) + ")"}
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setShowSearchSuggestions(e.target.value.startsWith('/'));
                  }}
                  onFocus={() => {
                    if (searchTerm.startsWith('/')) setShowSearchSuggestions(true);
                  }}
                  onBlur={() => {
                    setTimeout(() => setShowSearchSuggestions(false), 200);
                  }}
                  className="block w-full pl-10 pr-12 py-3 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                />
                {searchTerm && (
                  <button
                    onClick={() => {
                      setSearchTerm('');
                      setShowSearchSuggestions(false);
                    }}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                  >
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}

                {/* Search Suggestions Dropdown */}
                {showSearchSuggestions && (
                  <div className="absolute z-50 left-0 right-0 mt-2 bg-white dark:bg-gray-800 rounded-lg shadow-xl border border-gray-200 dark:border-gray-700 max-h-60 overflow-y-auto animate-fade-in">
                    {/* 1. Command Suggestions (if no space yet) */}
                    {!searchTerm.includes(' ') && (
                      <div className="py-2">
                        <div className="px-4 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                          {t('payment.filters.availableCommands', { defaultValue: 'Available Commands' })}
                        </div>
                        {searchCommands.filter(cmd =>
                          cmd.command.startsWith(searchTerm) ||
                          cmd.aliases.some(alias => alias.startsWith(searchTerm))
                        ).map((cmd) => (
                          <button
                            key={cmd.command}
                            className="w-full text-left px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center space-x-3 transition-colors duration-150"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              // If user already started typing an alias, use that, otherwise use the canonical command
                              const matchingAlias = cmd.aliases.find(a => a.startsWith(searchTerm));
                              setSearchTerm((matchingAlias || cmd.command) + ' ');
                              searchInputRef.current?.focus();
                            }}
                          >
                            <span className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400">
                              {cmd.icon}
                            </span>
                            <div>
                              <p className="text-sm font-medium text-gray-900 dark:text-white">{cmd.command}</p>
                              <p className="text-xs text-gray-500 dark:text-gray-400">{cmd.label} - {cmd.description}</p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* 2. Value Suggestions */}
                    {searchTerm.includes(' ') && (
                      <div className="py-2">
                        {(() => {
                          const [cmd, ...valParts] = searchTerm.split(' ');
                          const val = valParts.join(' ').toLowerCase();

                          if (cmd === '/method') {
                            return (
                              <>
                                <div className="px-4 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                  {t('payment.paymentMethod.title')}
                                </div>
                                {['CCP', 'gold', 'hand'].filter(m => t(`payment.paymentMethod.${m}`).toLowerCase().includes(val) || m.toLowerCase().includes(val)).map(m => (
                                  <button
                                    key={m}
                                    className="w-full text-left px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center space-x-3 transition-colors duration-150"
                                    onMouseDown={(e) => {
                                      e.preventDefault();
                                      setSearchTerm(`${cmd} ${m}`);
                                      setShowSearchSuggestions(false);
                                    }}
                                  >
                                    <div className={`w-2 h-2 rounded-full mr-2 ${m === 'CCP' ? 'bg-blue-500' : m === 'gold' ? 'bg-yellow-500' : 'bg-gray-500'}`}></div>
                                    <span className="text-sm text-gray-900 dark:text-white">{t(`payment.paymentMethod.${m}`)}</span>
                                  </button>
                                ))}
                              </>
                            );
                          }
                          if (cmd === '/status') {
                            return (
                              <>
                                <div className="px-4 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                  {t('payment.verification.status')}
                                </div>
                                {['pending', 'verified', 'rejected'].filter(s => t(`payment.verification.${s}`).toLowerCase().includes(val) || s.includes(val)).map(s => (
                                  <button
                                    key={s}
                                    className="w-full text-left px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center space-x-3 transition-colors duration-150"
                                    onMouseDown={(e) => {
                                      e.preventDefault();
                                      setSearchTerm(`${cmd} ${s}`);
                                      setShowSearchSuggestions(false);
                                    }}
                                  >
                                    <span className="text-sm text-gray-900 dark:text-white">{t(`payment.verification.${s}`)}</span>
                                  </button>
                                ))}
                              </>
                            );
                          }

                          return (
                            <div className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400">
                              {t('costs.filters.typeToSearch', { defaultValue: 'Type to search...' })}
                            </div>
                          );
                        })()}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Advanced Filters */}
              {showAdvancedFilters && (
                <div className="space-y-6 border-t border-gray-200 dark:border-gray-700 pt-6">
                  {/* Payment Methods & Verification Status */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Payment Methods (Multi-select) */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                        {t('payment.paymentMethod.title')} ({Object.keys(filterStats.paymentMethods).length} {t('payment.filters.paymentMethodsTypes')})
                      </label>
                      <div className="space-y-2">
                        {['CCP', 'gold', 'hand'].map(method => (
                          <label key={method} className="flex items-center">
                            <input
                              type="checkbox"
                              checked={paymentMethodFilter.includes(method)}
                              onChange={() => togglePaymentMethod(method)}
                              className="h-4 w-4 text-blue-600 border-gray-300 dark:border-gray-600 rounded focus:ring-blue-500"
                            />
                            <span className="ml-3 text-sm text-gray-700 dark:text-gray-300 flex items-center">
                              <div className={`h-2 w-2 rounded-full mr-2 ${method === 'CCP' ? 'bg-blue-500' : method === 'gold' ? 'bg-yellow-500' : 'bg-gray-500'}`}></div>
                              {t(`payment.paymentMethod.${method}`)}
                              <span className="ml-2 text-xs text-gray-500 dark:text-gray-400">
                                ({filterStats.paymentMethods[method] || 0})
                              </span>
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* Verification Status */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                        {t('payment.verification.status')}
                      </label>
                      <select
                        value={verificationStatusFilter}
                        onChange={(e) => setVerificationStatusFilter(e.target.value)}
                        className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all duration-200"
                      >
                        <option value="all">{t('payment.filters.allStatus')} ({filterStats.total})</option>
                        <option value="pending">{t('payment.verification.pending')} ({filterStats.verificationStatus.pending || 0})</option>
                        <option value="verified">{t('payment.verification.verified')} ({filterStats.verificationStatus.verified || 0})</option>
                        <option value="rejected">{t('payment.verification.rejected')} ({filterStats.verificationStatus.rejected || 0})</option>
                      </select>
                    </div>
                  </div>

                  {/* Date Range */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                      {t('payment.filters.paymentDateRange')}
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">{t('payment.filters.fromDate')}</label>
                        <input
                          type="date"
                          value={dateRange.start}
                          onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                          className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all duration-200"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">{t('payment.filters.toDate')}</label>
                        <input
                          type="date"
                          value={dateRange.end}
                          onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
                          className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all duration-200"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Amount Range */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                      {t('payment.filters.paymentAmountRange')}
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">{t('payment.filters.minimumAmount')}</label>
                        <input
                          type="number"
                          placeholder="0"
                          value={amountRange.min}
                          onChange={(e) => setAmountRange(prev => ({ ...prev, min: e.target.value }))}
                          className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all duration-200"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">{t('payment.filters.maximumAmount')}</label>
                        <input
                          type="number"
                          placeholder={t('payment.filters.noLimit')}
                          value={amountRange.max}
                          onChange={(e) => setAmountRange(prev => ({ ...prev, max: e.target.value }))}
                          className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all duration-200"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Sorting */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                      {t('payment.filters.sortResults')}
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                        className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all duration-200"
                      >
                        <option value="payment_date">{t('payment.filters.sortOptions.paymentDate')}</option>
                        <option value="amount">{t('payment.filters.sortOptions.amount')}</option>
                        <option value="customer_name">{t('payment.filters.sortOptions.customerName')}</option>
                        <option value="verification_status">{t('payment.filters.sortOptions.verificationStatus')}</option>
                        <option value="payment_method">{t('payment.filters.sortOptions.paymentMethod')}</option>
                      </select>
                      <select
                        value={sortOrder}
                        onChange={(e) => setSortOrder(e.target.value)}
                        className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all duration-200"
                      >
                        <option value="desc">{t('payment.filters.descending')}</option>
                        <option value="asc">{t('payment.filters.ascending')}</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Active Filter Tags */}
              {hasActiveFilters() && (
                <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
                  <div className="flex flex-wrap gap-2">
                    {searchTerm && (
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-200">
                        {t('payment.filters.tags.search')}: "{searchTerm}"
                        <button onClick={() => setSearchTerm('')} className="ml-2 text-blue-600 dark:text-blue-300 hover:text-blue-800 dark:hover:text-blue-100">
                          <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </span>
                    )}
                    {paymentMethodFilter.map(method => (
                      <span key={method} className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200">
                        {t(`payment.paymentMethod.${method}`)}
                        <button onClick={() => togglePaymentMethod(method)} className="ml-2 text-green-600 dark:text-green-300 hover:text-green-800 dark:hover:text-green-100">
                          <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </span>
                    ))}
                    {verificationStatusFilter !== 'all' && (
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-purple-100 dark:bg-purple-900/30 text-purple-800 dark:text-purple-200">
                        {t('payment.filters.tags.status')}: {t(`payment.verification.${verificationStatusFilter}`)}
                        <button onClick={() => setVerificationStatusFilter('all')} className="ml-2 text-purple-600 dark:text-purple-300 hover:text-purple-800 dark:hover:text-purple-100">
                          <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </span>
                    )}
                    {(dateRange.start || dateRange.end) && (
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-orange-100 dark:bg-orange-900/30 text-orange-800 dark:text-orange-200">
                        {t('payment.filters.tags.date')}: {dateRange.start || '...'} to {dateRange.end || '...'}
                        <button onClick={() => setDateRange({ start: '', end: '' })} className="ml-2 text-orange-600 dark:text-orange-300 hover:text-orange-800 dark:hover:text-orange-100">
                          <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </span>
                    )}
                    {(amountRange.min || amountRange.max) && (
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-200">
                        {t('payment.filters.tags.amount')}: {amountRange.min || '0'} - {amountRange.max || '∞'}
                        <button onClick={() => setAmountRange({ min: '', max: '' })} className="ml-2 text-yellow-600 dark:text-yellow-300 hover:text-yellow-800 dark:hover:text-yellow-100">
                          <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Professional Payments Data Grid */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden mx-2 sm:mx-0 max-w-full">
            {/* Enhanced Desktop table view */}
            <div className="hidden lg:block">
              <div className="overflow-x-auto">
                <div className="max-h-[calc(100vh-20rem)] overflow-y-auto">
                  <table className="w-full table-fixed divide-y divide-gray-200 dark:divide-gray-700" style={{ minWidth: '900px', maxWidth: '100%' }}>
                    <thead className="bg-gradient-to-r from-gray-50 to-gray-100 dark:from-gray-700 dark:to-gray-800 sticky top-0 z-10 shadow-sm">
                      <tr>
                        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider border-b border-gray-200 dark:border-gray-600" style={{ width: '20%' }}>
                          <div className="flex items-center space-x-1">
                            <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                            </svg>
                            <span>{t('customer.name')}</span>
                          </div>
                        </th>
                        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider border-b border-gray-200 dark:border-gray-600" style={{ width: '15%' }}>
                          <div className="flex items-center space-x-1">
                            <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                            </svg>
                            <span>{t('trip.location')}</span>
                          </div>
                        </th>
                        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider border-b border-gray-200 dark:border-gray-600" style={{ width: '12%' }}>
                          <div className="flex items-center space-x-1">
                            <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                            </svg>
                            <span>{t('payment.amount')}</span>
                          </div>
                        </th>
                        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider border-b border-gray-200 dark:border-gray-600" style={{ width: '12%' }}>
                          <div className="flex items-center space-x-1">
                            <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                            </svg>
                            <span>{t('payment.paymentMethod.title')}</span>
                          </div>
                        </th>
                        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider border-b border-gray-200 dark:border-gray-600" style={{ width: '12%' }}>
                          <div className="flex items-center space-x-1">
                            <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            <span>{t('payment.recipeNumber')}</span>
                          </div>
                        </th>
                        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider border-b border-gray-200 dark:border-gray-600" style={{ width: '11%' }}>
                          <div className="flex items-center space-x-1">
                            <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                            <span>{t('payment.paymentDate')}</span>
                          </div>
                        </th>
                        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider border-b border-gray-200 dark:border-gray-600" style={{ width: '12%' }}>
                          <div className="flex items-center space-x-1">
                            <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <span>{t('payment.verification.status')}</span>
                          </div>
                        </th>
                        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider border-b border-gray-200 dark:border-gray-600" style={{ width: '12%' }}>
                          <div className="flex items-center space-x-1">
                            <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                            </svg>
                            <span>{t('reservation.remainingBalance')}</span>
                          </div>
                        </th>
                        <th className="px-6 py-4 text-center text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider border-b border-gray-200 dark:border-gray-600" style={{ width: '13%' }}>
                          <div className="flex items-center justify-center space-x-1">
                            <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                            </svg>
                            <span>{t('common.actions')}</span>
                          </div>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                      {isLoading ? (
                        <tr>
                          <td colSpan="9" className="px-6 py-16 text-center">
                            <div className="flex flex-col items-center justify-center">
                              <div className="animate-spin rounded-full h-12 w-12 border-4 border-green-200 border-t-green-600 mb-4"></div>
                              <p className="text-base font-medium text-gray-600 dark:text-gray-400">{t('common.loading')}</p>
                              <p className="text-sm text-gray-500 dark:text-gray-500 mt-1">Please wait while we fetch your payment records...</p>
                            </div>
                          </td>
                        </tr>
                      ) : filteredPayments.length > 0 ? (
                        filteredPayments.map((payment, index) => (
                          <tr
                            key={payment.id}
                            className={`group hover:bg-gradient-to-r hover:from-gray-50 hover:to-gray-100 dark:hover:from-gray-700 dark:hover:to-gray-600 transition-all duration-200 ${index % 2 === 0 ? 'bg-white dark:bg-gray-800' : 'bg-gray-50/30 dark:bg-gray-750'}`}
                            onContextMenu={(e) => handleRightClick(payment.id, e)}
                          >
                            <td className="px-6 py-4">
                              <div className="flex items-center space-x-3">
                                <div className="flex-shrink-0">
                                  <div className="h-10 w-10 rounded-full bg-gradient-to-r from-blue-500 to-purple-600 flex items-center justify-center">
                                    <span className="text-white font-semibold text-sm">
                                      {getCustomerNames(payment).split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()}
                                    </span>
                                  </div>
                                </div>
                                <div className="min-w-0 flex-1 max-w-[150px]">
                                  <p className="text-sm font-semibold text-gray-900 dark:text-white truncate" title={getCustomerNames(payment)}>
                                    {getCustomerNames(payment)}
                                  </p>
                                  <p className="text-xs text-gray-500 dark:text-gray-400 truncate">ID: {payment.id}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex items-center space-x-2 max-w-[120px]">
                                <svg className="h-4 w-4 text-gray-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                </svg>
                                <span className="text-sm text-gray-900 dark:text-white font-medium truncate min-w-0" title={payment.reservation?.trip?.location || '-'}>
                                  {payment.reservation?.trip?.location || '-'}
                                </span>
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <div className="text-sm font-bold text-green-600 dark:text-green-400">
                                {formatPrice(payment.amount)}
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex items-center space-x-2">
                                <div className={`h-2 w-2 rounded-full ${payment.payment_method === 'CCP' ? 'bg-blue-500' : payment.payment_method === 'gold' ? 'bg-yellow-500' : 'bg-gray-500'}`}></div>
                                <span className="text-sm text-gray-900 dark:text-white font-medium">
                                  {t(`payment.paymentMethod.${payment.payment_method}`)}
                                </span>
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <div className="text-sm text-gray-900 dark:text-white font-mono bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded truncate max-w-[90px]" title={payment.recipe_number || '-'}>
                                {payment.recipe_number || '-'}
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <div className="text-sm text-gray-900 dark:text-white font-medium">
                                {formatDate(payment.payment_date)}
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${getVerificationStatusClass(payment.verification_status)}`}>
                                <svg className={`h-3 w-3 mr-1 ${payment.verification_status === 'verified' ? 'text-green-600' : payment.verification_status === 'rejected' ? 'text-red-600' : 'text-yellow-600'}`} fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d={payment.verification_status === 'verified' ? "M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" : payment.verification_status === 'rejected' ? "M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 001.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" : "M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z"} clipRule="evenodd" />
                                </svg>
                                {t(`payment.verification.${payment.verification_status}`)}
                              </span>
                            </td>
                            <td className="px-6 py-4">
                              <div className="text-sm font-bold text-blue-600 dark:text-blue-400">
                                {(() => {
                                  if (!payment.reservation) return '-';
                                  const reservation = payment.reservation;
                                  const adjustedPrice = reservation.adjusted_price || 0;

                                  // Get all payments for this reservation
                                  const reservationPayments = payments.filter(p =>
                                    p.reservation_id === reservation.id &&
                                    p.verification_status !== 'rejected'
                                  );

                                  // Sort by payment date
                                  const sortedPayments = reservationPayments.sort((a, b) =>
                                    new Date(a.payment_date) - new Date(b.payment_date)
                                  );

                                  // Find cumulative sum up to and including this payment
                                  let cumulativeSum = 0;
                                  for (const p of sortedPayments) {
                                    cumulativeSum += parseFloat(p.amount) || 0;
                                    if (p.id === payment.id) break;
                                  }

                                  const remaining = Math.max(0, adjustedPrice - cumulativeSum);
                                  return formatPrice(remaining);
                                })()}
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex items-center justify-center space-x-2">
                                <div className="flex items-center space-x-1 opacity-80 group-hover:opacity-100 transition-opacity">
                                  <button
                                    className="inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-lg text-white bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-1 shadow-sm hover:shadow-md transition-all duration-200 transform hover:scale-105"
                                    onClick={() => handleShowReceipt(payment)}
                                    title={t('receipt.view')}
                                  >
                                    <svg className="h-3 w-3 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                    </svg>
                                    {t('common.view')}
                                  </button>
                                  <div className="relative dropdown-container">
                                    <button
                                      className="inline-flex items-center px-2 py-1.5 text-xs font-medium rounded-lg text-gray-600 dark:text-gray-400 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-gray-400 focus:ring-offset-1 transition-all duration-200"
                                      title="More actions"
                                      onClick={(e) => handleDropdownToggle(payment.id, e)}
                                    >
                                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                                      </svg>
                                    </button>
                                    {openDropdownId === payment.id && (
                                      <div
                                        className="absolute top-full mt-1 w-48 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 opacity-100 visible transition-all duration-200 z-20"
                                        style={isRTL ? { right: '-150px' } : { right: '0' }}
                                      >
                                        <div className="py-1">
                                          <button
                                            className="flex items-center w-full px-3 py-2 text-xs text-purple-700 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-900/20 transition-colors"
                                            onClick={() => handleActionAndClose(() => handleVerifyPayment(payment))}
                                          >
                                            <svg className="h-3 w-3 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                            </svg>
                                            {t('payment.verification.changeStatus')}
                                          </button>
                                          {payment.verification_status === 'pending' && (payment.payment_method === 'CCP' || payment.payment_method === 'gold') && (
                                            <button
                                              className="flex items-center w-full px-3 py-2 text-xs text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors"
                                              onClick={() => handleActionAndClose(() => handleEditPayment(payment))}
                                            >
                                              <svg className="h-3 w-3 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                              </svg>
                                              {t('common.update')}
                                            </button>
                                          )}
                                          <button
                                            className="flex items-center w-full px-3 py-2 text-xs text-orange-700 dark:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-900/20 transition-colors"
                                            onClick={() => handleActionAndClose(() => handleChangeRecipeNumber(payment))}
                                          >
                                            <svg className="h-3 w-3 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                            </svg>
                                            {t('payment.changeRecipeNumber')}
                                          </button>
                                          <button
                                            className="flex items-center w-full px-3 py-2 text-xs text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                                            onClick={() => handleActionAndClose(() => handleDeletePayment(payment.id))}
                                          >
                                            <svg className="h-3 w-3 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                            </svg>
                                            {t('common.delete')}
                                          </button>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan="9" className="px-6 py-20 text-center">
                            <div className="flex flex-col items-center justify-center">
                              <div className="rounded-full bg-gray-100 dark:bg-gray-700 p-4 mb-4">
                                <svg className="h-12 w-12 text-gray-400 dark:text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                                </svg>
                              </div>
                              <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
                                {hasActiveFilters()
                                  ? 'No Results Found'
                                  : 'No Payment Records'
                                }
                              </h3>
                              <p className="text-sm text-gray-500 dark:text-gray-400 mb-6 max-w-md">
                                {hasActiveFilters()
                                  ? 'Try adjusting your search criteria or filters to find what you\'re looking for.'
                                  : 'Get started by adding your first payment record using the button above.'
                                }
                              </p>
                              {hasActiveFilters() && (
                                <button
                                  className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-lg text-white bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 shadow-sm hover:shadow-md transition-all duration-200 transform hover:scale-105"
                                  onClick={clearAllFilters}
                                >
                                  <svg className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                  </svg>
                                  {t('payment.filters.clearAll')}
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
            </div>

            {/* Enhanced Mobile/Tablet card view */}
            <div className="lg:hidden max-h-[calc(100vh-20rem)] overflow-y-auto bg-gray-50 dark:bg-gray-900">
              {isLoading ? (
                <div className="p-8 flex flex-col items-center justify-center">
                  <div className="animate-spin rounded-full h-12 w-12 border-4 border-green-200 border-t-green-600 mb-4"></div>
                  <p className="text-base font-medium text-gray-600 dark:text-gray-400">{t('common.loading')}</p>
                  <p className="text-sm text-gray-500 dark:text-gray-500 mt-1">Please wait while we fetch your payment records...</p>
                </div>
              ) : filteredPayments.length > 0 ? (
                <div className="space-y-3 p-4">
                  {filteredPayments.map((payment, index) => (
                    <div
                      key={payment.id}
                      className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden hover:shadow-md hover:border-gray-300 dark:hover:border-gray-600 transition-all duration-200"
                      onContextMenu={(e) => handleRightClick(payment.id, e)}
                    >
                      {/* Card Header */}
                      <div className="bg-gradient-to-r from-gray-50 to-white dark:from-gray-700 dark:to-gray-800 px-4 py-3 border-b border-gray-200 dark:border-gray-700">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-3">
                            <div className="h-10 w-10 rounded-full bg-gradient-to-r from-blue-500 to-purple-600 flex items-center justify-center">
                              <span className="text-white font-semibold text-sm">
                                {getCustomerNames(payment).split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()}
                              </span>
                            </div>
                            <div>
                              <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                                {getCustomerNames(payment)}
                              </h3>
                              <p className="text-xs text-gray-500 dark:text-gray-400">
                                Recipe #{payment.recipe_number || 'N/A'} • ID: {payment.id}
                              </p>
                            </div>
                          </div>
                          <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${getVerificationStatusClass(payment.verification_status)}`}>
                            <svg className={`h-3 w-3 mr-1 ${payment.verification_status === 'verified' ? 'text-green-600' : payment.verification_status === 'rejected' ? 'text-red-600' : 'text-yellow-600'}`} fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d={payment.verification_status === 'verified' ? "M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" : payment.verification_status === 'rejected' ? "M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 001.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" : "M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z"} clipRule="evenodd" />
                            </svg>
                            {t(`payment.verification.${payment.verification_status}`)}
                          </span>
                        </div>
                      </div>

                      {/* Card Body */}
                      <div className="p-4 space-y-4">
                        {/* Trip Location */}
                        <div className="flex items-center space-x-2">
                          <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                          <span className="text-sm text-gray-600 dark:text-gray-400">Trip to:</span>
                          <span className="text-sm font-medium text-gray-900 dark:text-white">
                            {payment.reservation?.trip?.location || 'Not specified'}
                          </span>
                        </div>

                        {/* Payment Details Grid */}
                        <div className="grid grid-cols-3 gap-4">
                          <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-3">
                            <div className="flex items-center space-x-2">
                              <svg className="h-4 w-4 text-green-600 dark:text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                              </svg>
                              <span className="text-xs text-green-700 dark:text-green-300 font-medium">Amount</span>
                            </div>
                            <p className="text-lg font-bold text-green-600 dark:text-green-400 mt-1">
                              {formatPrice(payment.amount)}
                            </p>
                          </div>

                          <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3">
                            <div className="flex items-center space-x-2">
                              <div className={`h-3 w-3 rounded-full ${payment.payment_method === 'CCP' ? 'bg-blue-500' : payment.payment_method === 'gold' ? 'bg-yellow-500' : 'bg-gray-500'}`}></div>
                              <span className="text-xs text-blue-700 dark:text-blue-300 font-medium">Method</span>
                            </div>
                            <p className="text-sm font-semibold text-blue-600 dark:text-blue-400 mt-1">
                              {t(`payment.paymentMethod.${payment.payment_method}`)}
                            </p>
                          </div>

                          <div className="bg-purple-50 dark:bg-purple-900/20 rounded-lg p-3">
                            <div className="flex items-center space-x-2">
                              <svg className="h-4 w-4 text-purple-600 dark:text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                              </svg>
                              <span className="text-xs text-purple-700 dark:text-purple-300 font-medium">{t('remainingBalance')}</span>
                            </div>
                            <p className="text-sm font-bold text-purple-600 dark:text-purple-400 mt-1">
                              {(() => {
                                if (!payment.reservation) return '-';
                                const reservation = payment.reservation;
                                const adjustedPrice = reservation.adjusted_price || 0;

                                // Get all payments for this reservation
                                const reservationPayments = payments.filter(p =>
                                  p.reservation_id === reservation.id &&
                                  p.verification_status !== 'rejected'
                                );

                                // Sort by payment date
                                const sortedPayments = reservationPayments.sort((a, b) =>
                                  new Date(a.payment_date) - new Date(b.payment_date)
                                );

                                // Find cumulative sum up to and including this payment
                                let cumulativeSum = 0;
                                for (const p of sortedPayments) {
                                  cumulativeSum += parseFloat(p.amount) || 0;
                                  if (p.id === payment.id) break;
                                }

                                const remaining = Math.max(0, adjustedPrice - cumulativeSum);
                                return formatPrice(remaining);
                              })()}
                            </p>
                          </div>
                        </div>

                        {/* Date */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                            <span className="text-sm text-gray-600 dark:text-gray-400">Payment Date:</span>
                          </div>
                          <span className="text-sm font-medium text-gray-900 dark:text-white">
                            {formatDate(payment.payment_date)}
                          </span>
                        </div>
                      </div>

                      {/* Card Footer - Actions */}
                      <div className="bg-gray-50 dark:bg-gray-700/50 px-4 py-3 border-t border-gray-200 dark:border-gray-700">
                        <div className="flex space-x-2 relative">
                          {/* Primary action - View receipt */}
                          <button
                            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg text-white bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-1 shadow-sm hover:shadow-md transition-all duration-200 transform hover:scale-[1.02]"
                            onClick={() => handleShowReceipt(payment)}
                          >
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            </svg>
                            {t('receipt.view')}
                          </button>

                          {/* More actions dropdown */}
                          <div className="relative dropdown-container">
                            <button
                              className="px-3 py-2.5 text-sm font-medium rounded-lg text-gray-600 dark:text-gray-400 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-gray-400 focus:ring-offset-1 transition-all duration-200"
                              title="More actions"
                              onClick={(e) => handleDropdownToggle(payment.id, e)}
                            >
                              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                              </svg>
                            </button>
                            {openDropdownId === payment.id && (
                              <div
                                className="absolute bottom-full mb-1 w-48 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 opacity-100 visible transition-all duration-200 z-20"
                                style={isRTL ? { right: '-150px' } : { right: '0' }}
                              >
                                <div className="py-1">
                                  <button
                                    className="flex items-center w-full px-3 py-2 text-sm text-purple-700 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-900/20 transition-colors"
                                    onClick={() => handleActionAndClose(() => handleVerifyPayment(payment))}
                                  >
                                    <svg className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                    {t('payment.verification.changeStatus')}
                                  </button>
                                  {payment.verification_status === 'pending' && (payment.payment_method === 'CCP' || payment.payment_method === 'gold') && (
                                    <button
                                      className="flex items-center w-full px-3 py-2 text-sm text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors"
                                      onClick={() => handleActionAndClose(() => handleEditPayment(payment))}
                                    >
                                      <svg className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                      </svg>
                                      {t('common.update')}
                                    </button>
                                  )}
                                  <button
                                    className="flex items-center w-full px-3 py-2 text-sm text-orange-700 dark:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-900/20 transition-colors"
                                    onClick={() => handleActionAndClose(() => handleChangeRecipeNumber(payment))}
                                  >
                                    <svg className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                    </svg>
                                    {t('payment.changeRecipeNumber')}
                                  </button>
                                  <button
                                    className="flex items-center w-full px-3 py-2 text-sm text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                                    onClick={() => handleActionAndClose(() => handleDeletePayment(payment.id))}
                                  >
                                    <svg className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                    </svg>
                                    {t('common.delete')}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-16 flex flex-col items-center justify-center">
                  <div className="rounded-full bg-gray-100 dark:bg-gray-700 p-4 mb-6">
                    <svg className="h-16 w-16 text-gray-400 dark:text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                    </svg>
                  </div>
                  <h3 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-3 text-center">
                    {hasActiveFilters()
                      ? 'No Results Found'
                      : 'No Payment Records'
                    }
                  </h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-8 max-w-md text-center">
                    {hasActiveFilters()
                      ? 'Try adjusting your search criteria or filters to find what you\'re looking for.'
                      : 'Get started by adding your first payment record using the button above.'
                    }
                  </p>
                  {hasActiveFilters() && (
                    <button
                      className="inline-flex items-center px-6 py-3 text-sm font-medium rounded-lg text-white bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 shadow-sm hover:shadow-md transition-all duration-200 transform hover:scale-105"
                      onClick={clearAllFilters}
                    >
                      <svg className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                      {t('payment.filters.clearAll')}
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

      {/* Customer Selection Modal */}
      <CustomerSelectionModal
        isOpen={isCustomerSelectionModalOpen}
        onClose={() => {
          setIsCustomerSelectionModalOpen(false);
          setPendingReceiptPayment(null);
        }}
        customers={customerSelectionList}
        onSelect={handleCustomerSelected}
      />

      {/* Verification modal */}
      <PaymentVerificationModal
        isOpen={isVerificationModalOpen}
        onClose={() => setIsVerificationModalOpen(false)}
        payment={selectedVerificationPayment}
        onVerify={handleVerify}
        onReject={handleReject}
      />

      {/* Recipe Number Change Modal */}
      {isRecipeNumberModalOpen && (
        <div className="fixed sticky inset-0 z-50 overflow-y-auto flex items-center justify-center" aria-labelledby="modal-title" role="dialog" aria-modal="true">
          <div className="relative z-10 w-full max-w-md px-4 my-8 mx-auto">
            <div className="transform overflow-hidden rounded-xl bg-white dark:bg-gray-800 text-left shadow-xl transition-all duration-300 ease-out">
              {/* Modal header */}
              <div className="bg-gradient-to-r from-orange-600 to-orange-500 dark:from-orange-700 dark:to-orange-800 px-4 py-4 sm:px-6 flex justify-between items-center">
                <h3 className="text-lg font-bold leading-6 text-white" id="modal-title">
                  {t('payment.changeRecipeNumber')}
                </h3>
                <button
                  type="button"
                  className="rounded-full bg-transparent text-white hover:bg-white hover:bg-opacity-20 focus:outline-none p-1.5 transition-colors duration-200"
                  onClick={() => setIsRecipeNumberModalOpen(false)}
                  aria-label="Close"
                >
                  <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Modal body */}
              <form onSubmit={(e) => {
                e.preventDefault();
                const formData = new FormData(e.target);
                const newRecipeNumber = formData.get('recipeNumber');
                handleUpdateRecipeNumber(newRecipeNumber);
              }}>
                <div className="bg-white dark:bg-gray-800 px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                  <div className="mb-4">
                    <label htmlFor="recipeNumber" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      {t('payment.newRecipeNumber')}
                    </label>
                    <input
                      type="text"
                      id="recipeNumber"
                      name="recipeNumber"
                      defaultValue={selectedRecipeNumberPayment?.recipe_number || ''}
                      className="block w-full rounded-lg border border-gray-300 dark:border-gray-600 px-3 py-2 text-gray-900 dark:text-white bg-white dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                      placeholder={t('payment.enterRecipeNumber')}
                      required
                    />
                  </div>
                  <div className="text-sm text-gray-500 dark:text-gray-400">
                    {t('payment.currentRecipeNumber')}: <span className="font-mono bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded">{selectedRecipeNumberPayment?.recipe_number || t('payment.notSet')}</span>
                  </div>
                </div>

                {/* Modal footer */}
                <div className="bg-gray-50 dark:bg-gray-700 px-4 py-4 sm:px-6 sm:flex sm:flex-row-reverse border-t border-gray-200 dark:border-gray-600">
                  <button
                    type="submit"
                    className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-orange-600 text-base font-medium text-white hover:bg-orange-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-orange-500 sm:ml-3 sm:w-auto sm:text-sm transition-all duration-200"
                  >
                    {t('payment.updateRecipeNumber')}
                  </button>
                  <button
                    type="button"
                    className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 dark:border-gray-600 shadow-sm px-4 py-2 bg-white dark:bg-gray-800 text-base font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-orange-500 sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm transition-all duration-200"
                    onClick={() => setIsRecipeNumberModalOpen(false)}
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

export default RecipesPage;