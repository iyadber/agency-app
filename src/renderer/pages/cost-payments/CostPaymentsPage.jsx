import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useNotification } from '../../contexts/NotificationContext';
import SmartPaymentModal from '../../components/modals/SmartPaymentModal';

const CostPaymentsPage = () => {
  const { t } = useTranslation();
  const { success, error: showError } = useNotification();
  const [payments, setPayments] = useState([]);
  const [costs, setCosts] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Advanced filtering state
  const [selectedPaymentMethods, setSelectedPaymentMethods] = useState([]);
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [selectedCostIds, setSelectedCostIds] = useState([]);
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [amountRange, setAmountRange] = useState({ min: '', max: '' });
  const [sortBy, setSortBy] = useState('payment_date');
  const [sortOrder, setSortOrder] = useState('desc');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  const [isAddPaymentModalOpen, setIsAddPaymentModalOpen] = useState(false);
  const [isSmartPaymentModalOpen, setIsSmartPaymentModalOpen] = useState(false);
  const [error, setError] = useState(null);
  const [deletePaymentId, setDeletePaymentId] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Search state
  const [showSearchSuggestions, setShowSearchSuggestions] = useState(false);
  const searchInputRef = useRef(null);
  const searchContainerRef = useRef(null);

  // Search commands configuration
  const searchCommands = [
    { command: '/method', aliases: ['/method', '/طريقة', '/نوع'], key: 'payment_method', label: t('payment.paymentMethod.title') || 'Payment Method', icon: '💳', description: t('costPayments.filters.searchByMethod') || 'Search by payment method' },
    { command: '/vendor', aliases: ['/vendor', '/ven', '/مورد', '/مزود'], key: 'vendor_supplier', label: t('costs.table.vendor'), icon: '🏢', description: t('costPayments.filters.searchByVendor') || 'Search by vendor' },
    { command: '/desc', aliases: ['/desc', '/description', '/وصف', '/تفاصيل'], key: 'description', label: t('costs.table.description'), icon: '📝', description: t('costPayments.filters.searchByDescription') || 'Search in description' },
    { command: '/ref', aliases: ['/ref', '/مرجع'], key: 'reference_number', label: t('payment.table.referenceNumber') || 'Reference', icon: '🔍', description: t('costPayments.filters.searchByRef') || 'Search by reference number' },
    { command: '/amount', aliases: ['/amount', '/amt', '/مبلغ', '/قيمة'], key: 'amount', label: t('costs.table.amount'), icon: '💰', description: t('costPayments.filters.searchByAmount') || 'Search by amount' }
  ];

  // Payment methods for filtering
  const paymentMethods = [
    { value: 'cash', label: t('costs.modal.cash'), icon: '💵' },
    { value: 'bank_transfer', label: t('costs.modal.bankTransfer'), icon: '🏦' },
    { value: 'check', label: t('costs.modal.check'), icon: '📋' },
    { value: 'credit', label: t('costs.modal.credit'), icon: '💳' }
  ];

  // Cost categories
  const categories = [
    { value: 'flights', label: t('costs.categories.flights'), icon: '✈️' },
    { value: 'hotels', label: t('costs.categories.hotels'), icon: '🏨' },
    { value: 'transportation', label: t('costs.categories.transportation'), icon: '🚗' },
    { value: 'rent', label: t('costs.categories.rent'), icon: '🏢' },
    { value: 'salaries', label: t('costs.categories.salaries'), icon: '👥' },
    { value: 'electricity', label: t('costs.categories.electricity'), icon: '⚡' },
    { value: 'telephone', label: t('costs.categories.telephone'), icon: '📞' },
    { value: 'other', label: t('costs.categories.other'), icon: '📋' }
  ];

  // Fetch data on component mount
  useEffect(() => {
    if (window.api && window.api.costPayments) {
      fetchPayments();
      fetchCosts();
    }
  }, []);

  // Fetch all cost payments
  const fetchPayments = async () => {
    try {
      setIsLoading(true);
      setError(null);

      // Get all costs with their payments
      const costsResponse = await window.api.costs.getAllWithPayments();

      if (costsResponse && costsResponse.success) {
        const allPayments = [];
        costsResponse.data.forEach(cost => {
          if (cost.payments && cost.payments.length > 0) {
            cost.payments.forEach(payment => {
              allPayments.push({
                ...payment,
                cost: {
                  id: cost.id,
                  description: cost.description,
                  amount: cost.amount,
                  category: cost.category,
                  vendor_supplier: cost.vendor_supplier
                }
              });
            });
          }
        });

        setPayments(allPayments);
      } else {
        setError(costsResponse?.error || t('common.error'));
        console.error('Failed to fetch cost payments:', costsResponse?.error);
      }
    } catch (err) {
      console.error('Error fetching cost payments:', err);
      setError(err.message || t('common.error'));
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch costs for the dropdown
  const fetchCosts = async () => {
    try {
      const response = await window.api.costs.getAllWithPayments();
      if (response && response.success) {
        setCosts(response.data || []);
      }
    } catch (err) {
      console.error('Error fetching costs:', err);
    }
  };

  // Toggle functions for multi-select filters
  const togglePaymentMethod = (method) => {
    setSelectedPaymentMethods(prev =>
      prev.includes(method)
        ? prev.filter(m => m !== method)
        : [...prev, method]
    );
  };

  const toggleCategory = (category) => {
    setSelectedCategories(prev =>
      prev.includes(category)
        ? prev.filter(c => c !== category)
        : [...prev, category]
    );
  };

  const toggleCost = (costId) => {
    setSelectedCostIds(prev =>
      prev.includes(costId)
        ? prev.filter(id => id !== costId)
        : [...prev, costId]
    );
  };

  // Clear all filters
  const clearAllFilters = () => {
    setSearchTerm('');
    setSelectedPaymentMethods([]);
    setSelectedCategories([]);
    setSelectedCostIds([]);
    setDateRange({ start: '', end: '' });
    setAmountRange({ min: '', max: '' });
    setSortBy('payment_date');
    setSortOrder('desc');
  };

  // Check if any filters are active
  const hasActiveFilters = () => {
    return searchTerm ||
      selectedPaymentMethods.length > 0 ||
      selectedCategories.length > 0 ||
      selectedCostIds.length > 0 ||
      dateRange.start ||
      dateRange.end ||
      amountRange.min ||
      amountRange.max ||
      sortBy !== 'payment_date' ||
      sortOrder !== 'desc';
  };

  // Quick filter presets
  const quickFilters = [
    {
      label: t('costPayments.filters.quickFilters.todayPayments'),
      icon: '📅',
      action: () => {
        const today = new Date().toISOString().split('T')[0];
        setDateRange({ start: today, end: today });
        setSelectedPaymentMethods([]);
        setSelectedCategories([]);
        setAmountRange({ min: '', max: '' });
      }
    },
    {
      label: t('costPayments.filters.quickFilters.cashPayments'),
      icon: '💵',
      action: () => {
        setSelectedPaymentMethods(['cash']);
        setSelectedCategories([]);
        setDateRange({ start: '', end: '' });
        setAmountRange({ min: '', max: '' });
      }
    },
    {
      label: t('costPayments.filters.quickFilters.largePayments'),
      icon: '💰',
      action: () => {
        setAmountRange({ min: '50000', max: '' });
        setSelectedPaymentMethods([]);
        setSelectedCategories([]);
        setDateRange({ start: '', end: '' });
      }
    },
    {
      label: t('costPayments.filters.quickFilters.thisMonth'),
      icon: '📊',
      action: () => {
        const now = new Date();
        const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
        const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        setDateRange({
          start: firstDay.toISOString().split('T')[0],
          end: lastDay.toISOString().split('T')[0]
        });
        setSelectedPaymentMethods([]);
        setSelectedCategories([]);
        setAmountRange({ min: '', max: '' });
      }
    }
  ];

  // Enhanced filter function with comprehensive filtering and sorting
  const filteredPayments = payments.filter(payment => {
    // Advanced search across multiple fields
    const searchFields = [
      payment.cost.description,
      payment.cost.vendor_supplier,
      payment.reference_number,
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
          const matchedCmd = searchCommands.find(c => c.aliases.includes(command));
          if (matchedCmd) {
            switch (matchedCmd.key) {
              case 'payment_method':
                matchesSearch = payment.payment_method?.toLowerCase().includes(value) ||
                  t(`costs.paymentMethods.${payment.payment_method}`)?.toLowerCase().includes(value);
                break;
              case 'vendor_supplier':
                matchesSearch = payment.cost.vendor_supplier?.toLowerCase().includes(value);
                break;
              case 'description':
                matchesSearch = payment.cost.description?.toLowerCase().includes(value);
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
    const matchesPaymentMethod = selectedPaymentMethods.length === 0 ||
      selectedPaymentMethods.includes(payment.payment_method);

    // Category filter (multi-select, based on cost category)
    const matchesCategory = selectedCategories.length === 0 ||
      selectedCategories.includes(payment.cost.category);

    // Cost filter (multi-select)
    const matchesCost = selectedCostIds.length === 0 ||
      selectedCostIds.includes(payment.cost.id);

    // Date range filter
    const paymentDate = new Date(payment.payment_date);
    const matchesDateRange = (!dateRange.start || paymentDate >= new Date(dateRange.start)) &&
      (!dateRange.end || paymentDate <= new Date(dateRange.end));

    // Amount range filter
    const amount = parseFloat(payment.amount);
    const matchesAmountRange = (!amountRange.min || amount >= parseFloat(amountRange.min)) &&
      (!amountRange.max || amount <= parseFloat(amountRange.max));

    return matchesSearch && matchesPaymentMethod && matchesCategory &&
      matchesCost && matchesDateRange && matchesAmountRange;
  }).sort((a, b) => {
    let aValue, bValue;

    switch (sortBy) {
      case 'amount':
        aValue = parseFloat(a.amount);
        bValue = parseFloat(b.amount);
        break;
      case 'payment_method':
        aValue = a.payment_method;
        bValue = b.payment_method;
        break;
      case 'cost_description':
        aValue = a.cost.description || '';
        bValue = b.cost.description || '';
        break;
      case 'vendor_supplier':
        aValue = a.cost.vendor_supplier || '';
        bValue = b.cost.vendor_supplier || '';
        break;
      case 'category':
        aValue = a.cost.category;
        bValue = b.cost.category;
        break;
      case 'payment_date':
      default:
        aValue = new Date(a.payment_date);
        bValue = new Date(b.payment_date);
        break;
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
      categories: {},
      costs: {}
    };

    payments.forEach(payment => {
      // Payment method stats
      stats.paymentMethods[payment.payment_method] =
        (stats.paymentMethods[payment.payment_method] || 0) + 1;

      // Category stats (from cost)
      stats.categories[payment.cost.category] =
        (stats.categories[payment.cost.category] || 0) + 1;

      // Cost stats
      const costKey = `${payment.cost.id}`;
      stats.costs[costKey] = (stats.costs[costKey] || 0) + 1;
    });

    return stats;
  };

  const filterStats = getFilterStats();

  // Get payment method info
  const getPaymentMethodInfo = (method) => {
    return paymentMethods.find(pm => pm.value === method) || { label: method, icon: '💰' };
  };

  // Get category info
  const getCategoryInfo = (category) => {
    const categories = {
      flights: { label: t('costs.categories.flights'), icon: '✈️' },
      hotels: { label: t('costs.categories.hotels'), icon: '🏨' },
      transportation: { label: t('costs.categories.transportation'), icon: '🚗' },
      rent: { label: t('costs.categories.rent'), icon: '🏢' },
      salaries: { label: t('costs.categories.salaries'), icon: '👥' },
      electricity: { label: t('costs.categories.electricity'), icon: '⚡' },
      telephone: { label: t('costs.categories.telephone'), icon: '📞' },
      other: { label: t('costs.categories.other'), icon: '📋' }
    };
    return categories[category] || { label: category, icon: '📋' };
  };

  // Format currency
  const formatCurrency = (amount) => {
    try {
      return new Intl.NumberFormat('ar-DZ', {
        style: 'currency',
        currency: 'DZD',
        minimumFractionDigits: 2
      }).format(amount || 0);
    } catch (error) {
      return `${amount || 0} DZD`;
    }
  };

  // Format date
  const formatDate = (dateString) => {
    try {
      return new Date(dateString).toLocaleDateString();
    } catch (error) {
      return dateString;
    }
  };

  // Calculate total payments
  const totalPayments = filteredPayments.reduce((sum, payment) => sum + payment.amount, 0);

  // Handle delete payment
  const handleDeletePayment = async (paymentId) => {
    try {
      setIsDeleting(true);
      const response = await window.api.costPayments.delete(paymentId);

      if (response && response.success) {
        success(t('costPayments.paymentDeletedSuccess'));
        fetchPayments(); // Refresh the list
        setDeletePaymentId(null);
      } else {
        showError(response?.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error deleting payment:', err);
      showError(err.message || t('common.error'));
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="p-6">
      {/* Professional Header with gradient background */}
      <div className="flex flex-col items-start justify-between bg-gradient-to-r from-blue-500 to-indigo-600 text-white p-3 sm:p-4 md:p-6 rounded-lg sm:rounded-xl shadow-lg mb-8">
        <div className="w-full mb-3 sm:mb-4">
          <h1 className="text-xl sm:text-2xl font-bold mb-1 sm:mb-2">
            {t('costPayments.title')}
          </h1>
          <p className="text-blue-100 text-sm sm:text-base">
            {t('common.showing')}: <span className="font-semibold">{filteredPayments.length}</span> {t('common.of')} <span className="font-semibold">{payments.length}</span> {t('common.results')}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={() => setIsSmartPaymentModalOpen(true)}
            className="w-full sm:w-auto flex items-center justify-center gap-2 bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 text-white py-2.5 sm:py-3 px-4 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:ring-offset-1 focus:ring-offset-blue-600 transition-all duration-200 text-sm sm:text-base min-h-[44px] shadow-lg"
          >
            <svg className="h-4 w-4 sm:h-5 sm:w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
            </svg>
            <span>{t('smartPayment.title')}</span>
          </button>
          <button
            onClick={() => setIsAddPaymentModalOpen(true)}
            className="w-full sm:w-auto flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 text-white py-2.5 sm:py-3 px-4 rounded-lg focus:outline-none focus:ring-2 focus:ring-white/50 focus:ring-offset-1 focus:ring-offset-blue-600 transition-all duration-200 text-sm sm:text-base min-h-[44px]"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 sm:h-5 sm:w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
            <span>{t('costPayments.actions.addPayment')}</span>
          </button>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 border border-gray-200 dark:border-gray-700">
          <div className="flex items-center">
            <div className="p-3 rounded-lg bg-blue-100 dark:bg-blue-900/30">
              <span className="text-2xl">💰</span>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-300">
                {t('costPayments.analytics.totalPayments')}
              </p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {formatCurrency(totalPayments)}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 border border-gray-200 dark:border-gray-700">
          <div className="flex items-center">
            <div className="p-3 rounded-lg bg-green-100 dark:bg-green-900/30">
              <span className="text-2xl">📊</span>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-300">
                {t('costPayments.analytics.totalRecords')}
              </p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {filteredPayments.length}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 border border-gray-200 dark:border-gray-700">
          <div className="flex items-center">
            <div className="p-3 rounded-lg bg-purple-100 dark:bg-purple-900/30">
              <span className="text-2xl">🏢</span>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-300">
                {t('costPayments.analytics.costsWithPayments')}
              </p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {new Set(payments.map(p => p.cost.id)).size}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Filters and Actions */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 mb-8">
        <div className="space-y-6">
          {/* Top Row: Search and Quick Actions */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            {/* Search */}
            <div className="flex-1 max-w-md">
              <div className="relative">
                <span className="absolute inset-y-0 left-3 flex items-center text-gray-400">
                  🔍
                </span>
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder={t('costPayments.searchPlaceholder') + " (" + t('costPayments.filters.tryCommands', { defaultValue: 'Try /method, /vendor...' }) + ")"}
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setShowSearchSuggestions(e.target.value.startsWith('/'));
                  }}
                  onFocus={() => setShowSearchSuggestions(searchTerm.startsWith('/'))}
                  onBlur={() => setTimeout(() => setShowSearchSuggestions(false), 200)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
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
                          {t('costPayments.filters.availableCommands', { defaultValue: 'Available Commands' })}
                        </div>
                        {searchCommands.filter(cmd =>
                          cmd.command.startsWith(searchTerm) ||
                          cmd.aliases.some(alias => alias.startsWith(searchTerm))
                        ).map((cmd) => (
                          <button
                            key={cmd.command}
                            className="w-full text-left px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center space-x-3 transition-colors duration-150"
                            onMouseDown={(e) => {
                              e.preventDefault(); // Prevent input blur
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

                    {/* 2. Value Suggestions (if command selected) */}
                    {searchTerm.includes(' ') && (
                      <div className="py-2">
                        {(() => {
                          const [cmd, ...valParts] = searchTerm.split(' ');
                          const val = valParts.join(' ').toLowerCase();

                          // Find the matched command object based on alias
                          const matchedCmd = searchCommands.find(c => c.aliases.includes(cmd));
                          const commandKey = matchedCmd ? matchedCmd.key : null;

                          if (commandKey === 'payment_method') {
                            return (
                              <>
                                <div className="px-4 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                  {t('costPayments.filters.searchByMethod')}
                                </div>
                                {paymentMethods.filter(s =>
                                  s.label.toLowerCase().includes(val) ||
                                  s.value.toLowerCase().includes(val)
                                ).map((status) => (
                                  <button
                                    key={status.value}
                                    className="w-full text-left px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center space-x-2"
                                    onMouseDown={(e) => {
                                      e.preventDefault();
                                      setSearchTerm(`${cmd} ${status.value}`);
                                      searchInputRef.current?.focus();
                                      setTimeout(() => setShowSearchSuggestions(false), 100);
                                    }}
                                  >
                                    <span>{status.icon}</span>
                                    <span>{status.label}</span>
                                  </button>
                                ))}
                              </>
                            );
                          }

                          if (commandKey === 'vendor_supplier') {
                            // Extract unique vendors
                            const vendors = [...new Set(costs.map(c => c.vendor_supplier).filter(Boolean))];
                            return (
                              <>
                                <div className="px-4 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                  {t('costPayments.filters.searchByVendor')}
                                </div>
                                {vendors.filter(v => v.toLowerCase().includes(val)).slice(0, 5).map((vendor) => (
                                  <button
                                    key={vendor}
                                    className="w-full text-left px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center space-x-2"
                                    onMouseDown={(e) => {
                                      e.preventDefault();
                                      setSearchTerm(`${cmd} ${vendor}`);
                                      searchInputRef.current?.focus();
                                      setTimeout(() => setShowSearchSuggestions(false), 100);
                                    }}
                                  >
                                    <span>🏢</span>
                                    <span>{vendor}</span>
                                  </button>
                                ))}
                              </>
                            );
                          }

                          return (
                            <div className="px-4 py-2 text-gray-500 dark:text-gray-400 italic text-sm">
                              {t('common.typeToIsFiltering', { defaultValue: 'Type to filter...' })}
                            </div>
                          );
                        })()}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Quick Filter Actions */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                className={`px-4 py-2 rounded-lg border transition-colors duration-200 flex items-center gap-2 ${showAdvancedFilters
                  ? 'bg-blue-50 dark:bg-blue-900/30 border-blue-200 dark:border-blue-700 text-blue-700 dark:text-blue-300'
                  : 'border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'
                  }`}
              >
                <svg className={`h-4 w-4 transition-transform duration-200 ${showAdvancedFilters ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
                {t('costPayments.filters.advancedFilters')}
              </button>

              {hasActiveFilters() && (
                <button
                  onClick={clearAllFilters}
                  className="px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 border border-red-200 dark:border-red-700 rounded-lg transition-colors duration-200"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
          </div>

          {/* Quick Filter Presets */}
          <div className="flex flex-wrap gap-2">
            {quickFilters.map((filter, index) => (
              <button
                key={index}
                onClick={filter.action}
                className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-200 hover:bg-blue-200 dark:hover:bg-blue-900/50 transition-colors duration-200"
              >
                <span className="mr-1">{filter.icon}</span>
                {filter.label}
              </button>
            ))}
          </div>

          {/* Advanced Filters */}
          {showAdvancedFilters && (
            <div className="space-y-6 border-t border-gray-200 dark:border-gray-700 pt-6">
              {/* Payment Methods & Categories */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Payment Methods (Multi-select) */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                    {t('costPayments.filters.paymentMethods')} ({Object.keys(filterStats.paymentMethods).length} {t('costPayments.filters.types')})
                  </label>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {paymentMethods.map(method => (
                      <label key={method.value} className="flex items-center">
                        <input
                          type="checkbox"
                          checked={selectedPaymentMethods.includes(method.value)}
                          onChange={() => togglePaymentMethod(method.value)}
                          className="h-4 w-4 text-blue-600 border-gray-300 dark:border-gray-600 rounded focus:ring-blue-500"
                        />
                        <span className="ml-3 text-sm text-gray-700 dark:text-gray-300 flex items-center">
                          <span className="mr-2">{method.icon}</span>
                          {method.label}
                          <span className="ml-2 text-xs text-gray-500 dark:text-gray-400">
                            ({filterStats.paymentMethods[method.value] || 0})
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Categories (Multi-select) */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                    {t('costPayments.filters.categories')}
                  </label>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {categories.map(category => (
                      <label key={category.value} className="flex items-center">
                        <input
                          type="checkbox"
                          checked={selectedCategories.includes(category.value)}
                          onChange={() => toggleCategory(category.value)}
                          className="h-4 w-4 text-blue-600 border-gray-300 dark:border-gray-600 rounded focus:ring-blue-500"
                        />
                        <span className="ml-3 text-sm text-gray-700 dark:text-gray-300 flex items-center">
                          <span className="mr-2">{category.icon}</span>
                          {category.label}
                          <span className="ml-2 text-xs text-gray-500 dark:text-gray-400">
                            ({filterStats.categories[category.value] || 0})
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              {/* Date Range */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                  {t('costPayments.filters.paymentDateRange')}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">{t('costPayments.filters.fromDate')}</label>
                    <input
                      type="date"
                      value={dateRange.start}
                      onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                      className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all duration-200"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">{t('costPayments.filters.toDate')}</label>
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
                  {t('costPayments.filters.paymentAmountRange')}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">{t('costPayments.filters.minimumAmount')}</label>
                    <input
                      type="number"
                      placeholder="0"
                      value={amountRange.min}
                      onChange={(e) => setAmountRange(prev => ({ ...prev, min: e.target.value }))}
                      className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all duration-200"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">{t('costPayments.filters.maximumAmount')}</label>
                    <input
                      type="number"
                      placeholder={t('costPayments.filters.noLimit')}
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
                  {t('costPayments.filters.sortResults')}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all duration-200"
                  >
                    <option value="payment_date">{t('costPayments.filters.paymentDate')}</option>
                    <option value="amount">{t('costPayments.filters.amount')}</option>
                    <option value="payment_method">{t('costPayments.filters.paymentMethod')}</option>
                    <option value="cost_description">{t('costPayments.filters.costDescription')}</option>
                    <option value="vendor_supplier">{t('costPayments.filters.vendorSupplier')}</option>
                    <option value="category">{t('costPayments.filters.category')}</option>
                  </select>
                  <select
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all duration-200"
                  >
                    <option value="desc">{t('costPayments.filters.descending')}</option>
                    <option value="asc">{t('costPayments.filters.ascending')}</option>
                  </select>
                </div>
              </div>

              {/* Specific Costs (Multi-select) */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                  {t('costPayments.filters.specificCosts')} ({costs.length} {t('costPayments.filters.available')})
                </label>
                <div className="max-h-48 overflow-y-auto border border-gray-200 dark:border-gray-700 rounded-lg p-3">
                  <div className="space-y-2">
                    {costs.map(cost => (
                      <label key={cost.id} className="flex items-center">
                        <input
                          type="checkbox"
                          checked={selectedCostIds.includes(cost.id)}
                          onChange={() => toggleCost(cost.id)}
                          className="h-4 w-4 text-blue-600 border-gray-300 dark:border-gray-600 rounded focus:ring-blue-500"
                        />
                        <span className="ml-3 text-sm text-gray-700 dark:text-gray-300 flex items-center flex-1">
                          <span className="mr-2">{getCategoryInfo(cost.category).icon}</span>
                          <span className="truncate">{cost.description || `Cost #${cost.id}`}</span>
                          <span className="ml-2 text-xs text-gray-500 dark:text-gray-400">
                            ({filterStats.costs[cost.id] || 0})
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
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
                    {t('costPayments.filters.tags.search')}: "{searchTerm}"
                    <button onClick={() => setSearchTerm('')} className="ml-2 text-blue-600 dark:text-blue-300 hover:text-blue-800 dark:hover:text-blue-100">
                      <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </span>
                )}
                {selectedPaymentMethods.map(method => (
                  <span key={method} className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200">
                    {paymentMethods.find(m => m.value === method)?.label}
                    <button onClick={() => togglePaymentMethod(method)} className="ml-2 text-green-600 dark:text-green-300 hover:text-green-800 dark:hover:text-green-100">
                      <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </span>
                ))}
                {selectedCategories.map(category => (
                  <span key={category} className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-purple-100 dark:bg-purple-900/30 text-purple-800 dark:text-purple-200">
                    {categories.find(c => c.value === category)?.label}
                    <button onClick={() => toggleCategory(category)} className="ml-2 text-purple-600 dark:text-purple-300 hover:text-purple-800 dark:hover:text-purple-100">
                      <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </span>
                ))}
                {(dateRange.start || dateRange.end) && (
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-orange-100 dark:bg-orange-900/30 text-orange-800 dark:text-orange-200">
                    {t('costPayments.filters.tags.date')}: {dateRange.start || '...'} to {dateRange.end || '...'}
                    <button onClick={() => setDateRange({ start: '', end: '' })} className="ml-2 text-orange-600 dark:text-orange-300 hover:text-orange-800 dark:hover:text-orange-100">
                      <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </span>
                )}
                {(amountRange.min || amountRange.max) && (
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-pink-100 dark:bg-pink-900/30 text-pink-800 dark:text-pink-200">
                    {t('costPayments.filters.tags.amount')}: {amountRange.min || '0'} - {amountRange.max || '∞'}
                    <button onClick={() => setAmountRange({ min: '', max: '' })} className="ml-2 text-pink-600 dark:text-pink-300 hover:text-pink-800 dark:hover:text-pink-100">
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

      {/* Error state */}
      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 mb-6">
          <p className="text-red-600 dark:text-red-400">{error}</p>
        </div>
      )}

      {/* Payments Table */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
        {filteredPayments.length === 0 ? (
          <div className="p-12 text-center">
            <div className="text-6xl mb-4">💰</div>
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
              {t('costPayments.noPayments')}
            </h3>
            <p className="text-gray-500 dark:text-gray-400 mb-6">
              {t('costPayments.noPaymentsDescription')}
            </p>
            <button
              onClick={() => setIsAddPaymentModalOpen(true)}
              className="px-6 py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-lg transition-colors duration-200"
            >
              {t('costPayments.addFirstPayment')}
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-900">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    {t('costPayments.table.cost')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    {t('costPayments.table.amount')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    {t('costPayments.table.method')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    {t('costPayments.table.date')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    {t('costPayments.table.reference')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    {t('costPayments.table.notes')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    {t('common.actions')}
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {filteredPayments.map((payment) => {
                  const categoryInfo = getCategoryInfo(payment.cost.category);
                  const methodInfo = getPaymentMethodInfo(payment.payment_method);

                  return (
                    <tr key={payment.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <div className="flex items-center">
                            <span className="text-lg mr-2">{categoryInfo.icon}</span>
                            <div>
                              <div className="text-sm font-medium text-gray-900 dark:text-white">
                                {payment.cost.description || `Cost #${payment.cost.id}`}
                              </div>
                              <div className="text-xs text-gray-500 dark:text-gray-400">
                                {categoryInfo.label} • {payment.cost.vendor_supplier || t('common.notAvailable')}
                              </div>
                            </div>
                          </div>
                          <div className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                            {t('costs.table.amount')}: {formatCurrency(payment.cost.amount)}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-semibold text-gray-900 dark:text-white">
                          {formatCurrency(payment.amount)}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <span className="text-lg mr-2">{methodInfo.icon}</span>
                          <span className="text-sm text-gray-900 dark:text-white">
                            {methodInfo.label}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900 dark:text-white">
                          {formatDate(payment.payment_date)}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900 dark:text-white">
                          {payment.reference_number || '-'}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm text-gray-900 dark:text-white max-w-xs truncate">
                          {payment.notes || '-'}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center space-x-2">
                          <button
                            onClick={() => setDeletePaymentId(payment.id)}
                            className="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded text-red-700 bg-red-100 hover:bg-red-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 dark:bg-red-900/30 dark:text-red-400 dark:hover:bg-red-900/50 transition-colors duration-200"
                            title={t('common.delete')}
                          >
                            <svg className="h-4 w-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                            {t('common.delete')}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Payment Modal */}
      {isAddPaymentModalOpen && (
        <AddCostPaymentModal
          isOpen={isAddPaymentModalOpen}
          onClose={() => setIsAddPaymentModalOpen(false)}
          costs={costs}
          onPaymentAdded={() => {
            fetchPayments();
            fetchCosts();
            setIsAddPaymentModalOpen(false);
          }}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deletePaymentId && (
        <div className="fixed inset-0 z-50 overflow-y-auto" aria-labelledby="delete-modal-title" role="dialog" aria-modal="true">
          <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
            <div className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity" onClick={() => setDeletePaymentId(null)}></div>

            <div className="relative inline-block align-bottom bg-white dark:bg-gray-800 rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full">
              <div className="bg-white dark:bg-gray-800 px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                <div className="sm:flex sm:items-start">
                  <div className="mx-auto flex-shrink-0 flex items-center justify-center h-12 w-12 rounded-full bg-red-100 dark:bg-red-900/30 sm:mx-0 sm:h-10 sm:w-10">
                    <svg className="h-6 w-6 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                    </svg>
                  </div>
                  <div className="mt-3 text-center sm:mt-0 sm:ml-4 sm:text-left">
                    <h3 className="text-lg leading-6 font-medium text-gray-900 dark:text-white" id="delete-modal-title">
                      {t('costPayments.deletePayment')}
                    </h3>
                    <div className="mt-2">
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        {t('costPayments.deletePaymentConfirmation')}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-gray-50 dark:bg-gray-700 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse border-t border-gray-200 dark:border-gray-600">
                <button
                  type="button"
                  onClick={() => handleDeletePayment(deletePaymentId)}
                  disabled={isDeleting}
                  className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-red-600 text-base font-medium text-white hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 sm:ml-3 sm:w-auto sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isDeleting ? (
                    <span className="flex items-center">
                      <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      {t('common.deleting')}
                    </span>
                  ) : (
                    t('common.delete')
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setDeletePaymentId(null)}
                  disabled={isDeleting}
                  className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 dark:border-gray-600 shadow-sm px-4 py-2 bg-white dark:bg-gray-800 text-base font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm disabled:opacity-50"
                >
                  {t('common.cancel')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Smart Payment Modal */}
      {isSmartPaymentModalOpen && (
        <SmartPaymentModal
          isOpen={isSmartPaymentModalOpen}
          onClose={() => setIsSmartPaymentModalOpen(false)}
          costs={costs}
          onPaymentsCreated={() => {
            fetchPayments();
            fetchCosts();
            setIsSmartPaymentModalOpen(false);
          }}
        />
      )}
    </div>
  );
};

// Add Cost Payment Modal Component
const AddCostPaymentModal = ({ isOpen, onClose, costs, onPaymentAdded }) => {
  const { t, i18n } = useTranslation();
  const { success, error: showError } = useNotification();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [selectedCost, setSelectedCost] = useState(null);
  const [isExiting, setIsExiting] = useState(false);
  const [isRTL, setIsRTL] = useState(false);

  // Cost selection states
  const [isCostSelectorOpen, setIsCostSelectorOpen] = useState(false);
  const [filteredCosts, setFilteredCosts] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('unpaid');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [amountRangeFilter, setAmountRangeFilter] = useState({ min: '', max: '' });
  const [dateRangeFilter, setDateRangeFilter] = useState({ start: '', end: '' });
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [sortBy, setSortBy] = useState('transaction_date');
  const [sortOrder, setSortOrder] = useState('desc');

  const [formData, setFormData] = useState({
    cost_id: '',
    amount: '',
    payment_method: 'cash',
    reference_number: '',
    notes: '',
  });

  const [formErrors, setFormErrors] = useState({});

  // Check if current language is RTL
  useEffect(() => {
    setIsRTL(i18n.language === 'ar');
  }, [i18n.language]);

  // Cost categories for filtering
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

  // Reset cost selection when modal opens
  useEffect(() => {
    if (isOpen) {
      // Reset cost filters
      setSearchTerm('');
      setStatusFilter('unpaid');
      setCategoryFilter('all');
      setAmountRangeFilter({ min: '', max: '' });
      setDateRangeFilter({ start: '', end: '' });
      setShowAdvancedFilters(false);
      setSortBy('transaction_date');
      setSortOrder('desc');

      // Clear selected cost
      setSelectedCost(null);

      // Filter costs initially after a brief delay to ensure state is updated
      setTimeout(() => {
        filterAndSortCosts();
      }, 0);
    }
  }, [isOpen, costs]);

  // Filter and sort costs when dependencies change
  useEffect(() => {
    filterAndSortCosts();
  }, [costs, searchTerm, statusFilter, categoryFilter, amountRangeFilter, dateRangeFilter, sortBy, sortOrder]);

  // Filter and sort costs
  const filterAndSortCosts = () => {
    if (!costs) {
      setFilteredCosts([]);
      return;
    }

    let filtered = costs.filter(cost => {
      // Search filter
      const searchLower = searchTerm.toLowerCase();
      const matchesSearch = !searchTerm ||
        cost.description?.toLowerCase().includes(searchLower) ||
        cost.vendor_supplier?.toLowerCase().includes(searchLower) ||
        cost.invoice_number?.toLowerCase().includes(searchLower);

      // Status filter - only show costs that aren't fully paid
      const totalPaid = cost.payments ? cost.payments.reduce((sum, payment) => sum + payment.amount, 0) : 0;
      const remainingBalance = cost.amount - totalPaid;

      const matchesStatus = statusFilter === 'all' ||
        (statusFilter === 'unpaid' && remainingBalance > 0) ||
        (statusFilter === 'paid' && remainingBalance <= 0);

      // Category filter
      const matchesCategory = categoryFilter === 'all' || cost.category === categoryFilter;

      // Amount range filter
      const matchesAmount = (!amountRangeFilter.min || cost.amount >= parseFloat(amountRangeFilter.min)) &&
        (!amountRangeFilter.max || cost.amount <= parseFloat(amountRangeFilter.max));

      // Date range filter
      const matchesDate = (!dateRangeFilter.start || new Date(cost.transaction_date) >= new Date(dateRangeFilter.start)) &&
        (!dateRangeFilter.end || new Date(cost.transaction_date) <= new Date(dateRangeFilter.end));

      return matchesSearch && matchesStatus && matchesCategory && matchesAmount && matchesDate;
    });

    // Sort costs
    filtered.sort((a, b) => {
      let aValue, bValue;

      switch (sortBy) {
        case 'description':
          aValue = a.description || '';
          bValue = b.description || '';
          break;
        case 'vendor_supplier':
          aValue = a.vendor_supplier || '';
          bValue = b.vendor_supplier || '';
          break;
        case 'amount':
          aValue = a.amount || 0;
          bValue = b.amount || 0;
          break;
        case 'category':
          aValue = a.category || '';
          bValue = b.category || '';
          break;
        case 'transaction_date':
        default:
          aValue = new Date(a.transaction_date);
          bValue = new Date(b.transaction_date);
          break;
      }

      if (sortOrder === 'desc') {
        return aValue < bValue ? 1 : aValue > bValue ? -1 : 0;
      } else {
        return aValue > bValue ? 1 : aValue < bValue ? -1 : 0;
      }
    });

    setFilteredCosts(filtered);
  };

  // Handle cost selection
  const handleCostSelect = (cost) => {
    try {
      console.log('Selected cost:', cost); // Debug log
      setSelectedCost(cost);
      setFormData(prev => ({
        ...prev,
        cost_id: cost.id
      }));
      setIsCostSelectorOpen(false);
    } catch (error) {
      console.error('Error selecting cost:', error);
      setError('Error selecting cost. Please try again.');
    }
  };

  // Clear all filters
  const clearAllFilters = () => {
    setSearchTerm('');
    setStatusFilter('unpaid');
    setCategoryFilter('all');
    setAmountRangeFilter({ min: '', max: '' });
    setDateRangeFilter({ start: '', end: '' });
    setSortBy('transaction_date');
    setSortOrder('desc');
  };

  // Check if filters are active
  const hasActiveFilters = () => {
    return searchTerm ||
      statusFilter !== 'unpaid' ||
      categoryFilter !== 'all' ||
      amountRangeFilter.min ||
      amountRangeFilter.max ||
      dateRangeFilter.start ||
      dateRangeFilter.end ||
      sortBy !== 'transaction_date' ||
      sortOrder !== 'desc';
  };

  // Quick filter presets
  const quickFilters = [
    {
      label: t('costPayments.filters.highAmountCosts'),
      action: () => {
        setAmountRangeFilter({ min: '50000', max: '' });
        setSortBy('amount');
        setSortOrder('desc');
      }
    },
    {
      label: t('costPayments.filters.recentCosts'),
      action: () => {
        setSortBy('transaction_date');
        setSortOrder('desc');
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        setDateRangeFilter({ start: thirtyDaysAgo.toISOString().split('T')[0], end: '' });
      }
    },
    {
      label: t('costPayments.filters.partiallyPaidCosts'),
      action: () => {
        setStatusFilter('unpaid');
        setCategoryFilter('all');
      }
    }
  ];

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setFormData({
        cost_id: '',
        amount: '',
        payment_method: 'cash',
        reference_number: '',
        notes: '',
      });
      setFormErrors({});
      setError(null);
      setSelectedCost(null);
    }
  }, [isOpen]);

  // When cost is selected, set default amount to remaining balance
  useEffect(() => {
    if (formData.cost_id) {
      const cost = costs.find(c => c.id === parseInt(formData.cost_id));
      if (cost) {
        setSelectedCost(cost);

        // Calculate remaining balance
        const totalPaid = cost.payments ? cost.payments.reduce((sum, payment) => sum + payment.amount, 0) : 0;
        const remainingBalance = cost.amount - totalPaid;

        if (remainingBalance > 0) {
          setFormData(prev => ({
            ...prev,
            amount: remainingBalance.toFixed(2)
          }));
        }
      }
    } else {
      setSelectedCost(null);
    }
  }, [formData.cost_id, costs]);

  // Handle form input changes
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));

    // Clear error for this field
    if (formErrors[name]) {
      setFormErrors(prev => ({
        ...prev,
        [name]: null
      }));
    }
  };

  // Calculate remaining balance
  const calculateRemainingBalance = () => {
    try {
      if (!selectedCost) return 0;
      const costAmount = parseFloat(selectedCost.amount) || 0;
      const totalPaid = selectedCost.payments
        ? selectedCost.payments.reduce((sum, payment) => sum + (parseFloat(payment.amount) || 0), 0)
        : 0;
      return Math.max(0, costAmount - totalPaid);
    } catch (error) {
      console.error('Error calculating remaining balance:', error);
      return 0;
    }
  };

  // Validate form
  const validateForm = () => {
    const errors = {};

    if (!formData.cost_id) {
      errors.cost_id = t('validation.required');
    }

    if (!formData.amount) {
      errors.amount = t('validation.required');
    } else {
      const amount = parseFloat(formData.amount);
      if (isNaN(amount) || amount <= 0) {
        errors.amount = t('validation.positiveNumber');
      }

      // Check if amount exceeds the remaining balance
      if (selectedCost) {
        const remainingBalance = calculateRemainingBalance();
        if (amount > remainingBalance && remainingBalance > 0) {
          errors.amount = t('payment.exceedsRemainingBalance');
        }
      }
    }

    if (!formData.payment_method) {
      errors.payment_method = t('validation.required');
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Handle closing with animation
  const handleClose = () => {
    setIsExiting(true);
    setTimeout(() => {
      onClose();
      setIsExiting(false);
    }, 300);
  };

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);

      const paymentData = {
        ...formData,
        amount: parseFloat(formData.amount),
        cost_id: parseInt(formData.cost_id)
      };

      const response = await window.api.costPayments.create(paymentData);

      if (response && response.success) {
        if (success) success(t('costPayments.paymentAddedSuccess'));
        onPaymentAdded();
        handleClose(); // Close modal on success with animation
      } else {
        setError(response?.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error adding payment:', err);
      setError(err.message || t('common.error'));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Format currency
  const formatCurrency = (amount) => {
    try {
      return new Intl.NumberFormat('ar-DZ', {
        style: 'currency',
        currency: 'DZD',
        minimumFractionDigits: 2
      }).format(amount || 0);
    } catch (error) {
      return `${amount || 0} DZD`;
    }
  };

  // Format date
  const formatDate = (dateString) => {
    try {
      return new Date(dateString).toLocaleDateString();
    } catch (error) {
      return dateString;
    }
  };

  // Get category info
  const getCategoryInfo = (category) => {
    const categories = {
      flights: { label: t('costs.categories.flights'), icon: '✈️' },
      hotels: { label: t('costs.categories.hotels'), icon: '🏨' },
      transportation: { label: t('costs.categories.transportation'), icon: '🚗' },
      rent: { label: t('costs.categories.rent'), icon: '🏢' },
      salaries: { label: t('costs.categories.salaries'), icon: '👥' },
      electricity: { label: t('costs.categories.electricity'), icon: '⚡' },
      telephone: { label: t('costs.categories.telephone'), icon: '📞' },
      other: { label: t('costs.categories.other'), icon: '📋' }
    };
    return categories[category] || { label: category, icon: '📋' };
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed sticky inset-0 z-50 overflow-y-auto flex items-center justify-center sticky"
      aria-labelledby="modal-title"
      role="dialog"
      aria-modal="true"
      dir={isRTL ? 'rtl' : 'ltr'}
      style={{ display: 'ruby', margin: '20%' }}
    >
      {/* Modal container with perfect centering */}
      <div className="relative z-10 w-full max-w-xl px-2 my-4 mx-auto sticky">
        {/* Modal panel with animation */}
        <div
          className={`transform overflow-hidden rounded-xl bg-white dark:bg-gray-800 text-left shadow-xl transition-all duration-300 ease-out ${isExiting ? 'opacity-0 scale-95' : 'opacity-100 scale-100'
            }`}
        >
          {/* Modal header with gradient background */}
          <div className="bg-gradient-to-r from-primary-600 to-primary-500 dark:from-primary-700 dark:to-primary-800 px-3 py-2 sm:px-4 flex justify-between items-center">
            <h3 className="text-lg font-bold leading-6 text-white" id="modal-title">
              {t('costPayments.addPayment')}
            </h3>
            <button
              type="button"
              className="rounded-full bg-transparent text-white hover:bg-white hover:bg-opacity-20 focus:outline-none p-1.5 transition-colors duration-200"
              onClick={handleClose}
              aria-label={t('common.close')}
            >
              <span className="sr-only">{t('common.close')}</span>
              <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Form container with animation */}
          <div className="bg-white dark:bg-gray-800 px-3 pt-3 pb-2 sm:px-4 sm:py-3">
            {error && (
              <div className="mb-2 rounded-md bg-red-50 dark:bg-red-900 p-2 animate-fade-in">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <svg className="h-4 w-4 text-red-400 dark:text-red-300" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div className={`${isRTL ? 'mr-2' : 'ml-2'}`}>
                    <h3 className="text-xs font-medium text-red-800 dark:text-red-200">{t('common.error')}</h3>
                    <div className="mt-1 text-xs text-red-700 dark:text-red-300">
                      <p>{error}</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Selected Cost Information */}
            {selectedCost && (
              <div className="bg-gray-50 dark:bg-gray-700 p-4 rounded-lg border border-gray-200 dark:border-gray-600 mb-6">
                <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-3">
                  {t('costs.costDetails')}
                </h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-500 dark:text-gray-400">{t('costs.table.description')}:</span>
                    <span className="ml-2 text-gray-900 dark:text-white font-medium">
                      {selectedCost.description || `Cost #${selectedCost.id}`}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-500 dark:text-gray-400">{t('costs.table.category')}:</span>
                    <span className="ml-2 text-gray-900 dark:text-white font-medium">
                      {getCategoryInfo(selectedCost.category).icon} {getCategoryInfo(selectedCost.category).label}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-500 dark:text-gray-400">{t('costs.table.amount')}:</span>
                    <span className="ml-2 text-gray-900 dark:text-white font-medium">
                      {formatCurrency(selectedCost.amount)}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-500 dark:text-gray-400">{t('costs.remaining')}:</span>
                    <span className={`ml-2 font-medium ${calculateRemainingBalance() > 0
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-green-600 dark:text-green-400'
                      }`}>
                      {formatCurrency(calculateRemainingBalance())}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <form id="paymentForm" onSubmit={handleSubmit} className="space-y-2">
              {/* Advanced Cost Selection */}
              <div className="col-span-1 md:col-span-2">
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('costPayments.selectCost')} *
                </label>

                {/* Selected Cost Display or Selection Button */}
                {selectedCost ? (
                  <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 border border-blue-200 dark:border-blue-700 rounded-md p-2 mb-1">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center space-x-1">
                          <span className="text-lg">{getCategoryInfo(selectedCost.category || 'other').icon}</span>
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-800 dark:text-blue-100">
                            #{selectedCost.id}
                          </span>
                          <span className="text-xs font-semibold text-gray-900 dark:text-white">
                            {selectedCost.description || `Cost #${selectedCost.id}`}
                          </span>
                        </div>
                        <div className="mt-0.5 text-xs text-gray-600 dark:text-gray-400">
                          {t('costs.table.date')}: {selectedCost.transaction_date ? formatDate(selectedCost.transaction_date) : '-'}
                        </div>
                        <div className="mt-1 grid grid-cols-2 gap-1 text-xs">
                          <div>
                            <span className="text-gray-500 dark:text-gray-400">{t('costs.table.amount')}:</span>
                            <span className="ml-1 font-medium text-gray-900 dark:text-white">
                              {selectedCost.amount ? formatCurrency(selectedCost.amount) : '-'}
                            </span>
                          </div>
                          <div>
                            <span className="text-gray-500 dark:text-gray-400">{t('costs.remaining')}:</span>
                            <span className={`ml-1 font-medium ${calculateRemainingBalance() > 0
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-green-600 dark:text-green-400'
                              }`}>
                              {formatCurrency(calculateRemainingBalance())}
                            </span>
                          </div>
                        </div>
                        {selectedCost.vendor_supplier && (
                          <div className="mt-1 text-xs text-gray-600 dark:text-gray-400">
                            {t('costs.table.vendor')}: {selectedCost.vendor_supplier}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsCostSelectorOpen(true)}
                        className="ml-2 inline-flex items-center px-2 py-1 border border-gray-300 dark:border-gray-600 shadow-sm text-xs leading-3 font-medium rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-1 focus:ring-offset-1 focus:ring-blue-500 transition-colors"
                        disabled={isSubmitting}
                      >
                        <svg className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                        </svg>
                        {t('common.change')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsCostSelectorOpen(true)}
                    className="w-full p-2 border-2 border-dashed rounded-md text-center hover:border-blue-300 dark:hover:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-colors border-gray-300 dark:border-gray-600"
                    disabled={isSubmitting}
                  >
                    <div className="flex flex-col items-center space-y-1">
                      <svg className="h-5 w-5 text-gray-400 dark:text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                      </svg>
                      <span className="text-xs font-medium text-gray-700 dark:text-gray-300">
                        {t('costPayments.selectCost')}
                      </span>
                    </div>
                  </button>
                )}

                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  {t('costPayments.selectCostDescription')}
                </p>
                {formErrors.cost_id && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">{formErrors.cost_id}</p>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {/* Amount */}
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                    {t('costs.modal.amount')} (DZD) *
                  </label>
                  <input
                    type="number"
                    name="amount"
                    value={formData.amount}
                    onChange={handleChange}
                    step="0.01"
                    min="0"
                    max={selectedCost ? calculateRemainingBalance() : undefined}
                    required
                    className={`w-full px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded-md focus:ring-1 focus:ring-primary-500 focus:border-transparent dark:bg-gray-700 dark:text-white ${formErrors.amount ? 'border-red-500' : ''
                      } ${isSubmitting ? 'opacity-70' : ''}`}
                    disabled={isSubmitting}
                  />
                  {formErrors.amount && (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">{formErrors.amount}</p>
                  )}
                </div>

                {/* Payment Method */}
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                    {t('costs.modal.paymentMethod')} *
                  </label>
                  <select
                    name="payment_method"
                    value={formData.payment_method}
                    onChange={handleChange}
                    required
                    className={`w-full px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded-md focus:ring-1 focus:ring-primary-500 focus:border-transparent dark:bg-gray-700 dark:text-white ${formErrors.payment_method ? 'border-red-500' : ''
                      } ${isSubmitting ? 'opacity-70' : ''}`}
                    disabled={isSubmitting}
                  >
                    <option value="cash">{t('costs.modal.cash')}</option>
                    <option value="bank_transfer">{t('costs.modal.bankTransfer')}</option>
                    <option value="check">{t('costs.modal.check')}</option>
                    <option value="credit">{t('costs.modal.credit')}</option>
                  </select>
                  {formErrors.payment_method && (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">{formErrors.payment_method}</p>
                  )}
                </div>
              </div>

              {/* Reference Number */}
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('costs.modal.referenceNumber')}
                </label>
                <input
                  type="text"
                  name="reference_number"
                  value={formData.reference_number}
                  onChange={handleChange}
                  className={`w-full px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded-md focus:ring-1 focus:ring-primary-500 focus:border-transparent dark:bg-gray-700 dark:text-white ${isSubmitting ? 'opacity-70' : ''
                    }`}
                  disabled={isSubmitting}
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('costs.modal.notes')}
                </label>
                <textarea
                  name="notes"
                  value={formData.notes}
                  onChange={handleChange}
                  rows="2"
                  className={`w-full px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded-md focus:ring-1 focus:ring-primary-500 focus:border-transparent dark:bg-gray-700 dark:text-white ${isSubmitting ? 'opacity-70' : ''
                    }`}
                  disabled={isSubmitting}
                />
              </div>
            </form>
          </div>

          {/* Modal footer with subtle separator */}
          <div className="bg-gray-50 dark:bg-gray-700 px-2 py-2 sm:px-3 sm:flex sm:flex-row-reverse border-t border-gray-200 dark:border-gray-600">
            <button
              type="submit"
              form="paymentForm"
              className={`w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-3 py-1.5 bg-primary-600 text-sm font-medium text-white hover:bg-primary-700 focus:outline-none focus:ring-1 focus:ring-offset-1 focus:ring-primary-500 sm:ml-2 sm:w-auto transition-all duration-200 ${isSubmitting ? 'opacity-75 cursor-not-allowed' : ''
                } btn-hover ${isRTL ? 'sm:ml-0 sm:mr-2' : ''}`}
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <span className="flex items-center">
                  <svg className={`animate-spin h-4 w-4 text-white ${isRTL ? 'ml-2 -mr-1' : '-ml-1 mr-2'}`} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  {t('common.saving')}
                </span>
              ) : (
                t('costPayments.addPayment')
              )}
            </button>
            <button
              type="button"
              className={`mt-2 w-full inline-flex justify-center rounded-md border border-gray-300 dark:border-gray-600 shadow-sm px-3 py-1.5 bg-white dark:bg-gray-800 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-1 focus:ring-offset-1 focus:ring-primary-500 sm:mt-0 ${isRTL ? '' : 'sm:ml-2'} sm:w-auto transition-all duration-200`}
              onClick={handleClose}
              disabled={isSubmitting}
            >
              {t('common.cancel')}
            </button>
          </div>

          {/* Advanced Cost Selector Modal */}
          {isCostSelectorOpen && (
            <div className="fixed inset-0 z-50 overflow-y-auto" aria-labelledby="cost-selector-title" role="dialog" aria-modal="true">
              <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
                <div className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity" onClick={() => setIsCostSelectorOpen(false)}></div>

                <div className="relative inline-block align-bottom bg-white dark:bg-gray-800 rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-6xl sm:w-full">
                  {/* Header */}
                  <div className="bg-gradient-to-r from-blue-600 to-indigo-500 dark:from-blue-700 dark:to-indigo-800 px-6 py-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-bold text-white" id="cost-selector-title">
                        {t('costPayments.selectCost')}
                      </h3>
                      <button
                        type="button"
                        className="rounded-full bg-transparent text-white hover:bg-white hover:bg-opacity-20 focus:outline-none p-2 transition-colors"
                        onClick={() => setIsCostSelectorOpen(false)}
                      >
                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  </div>

                  {/* Content */}
                  <div className="px-6 py-4 max-h-[70vh] overflow-y-auto">
                    {/* Quick Filters */}
                    <div className="mb-4">
                      <div className="flex flex-wrap gap-2">
                        {quickFilters.map((filter, index) => (
                          <button
                            key={index}
                            type="button"
                            onClick={filter.action}
                            className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800 hover:bg-blue-200 dark:bg-blue-800 dark:text-blue-100 dark:hover:bg-blue-700 transition-colors"
                          >
                            {filter.label}
                          </button>
                        ))}
                        {hasActiveFilters() && (
                          <button
                            type="button"
                            onClick={clearAllFilters}
                            className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-gray-100 text-gray-800 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600 transition-colors"
                          >
                            <svg className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                            {t('costs.filters.clearAll')}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Search and Filter Controls */}
                    <div className="space-y-4 mb-6">
                      {/* Main Search */}
                      <div className="relative">
                        <div className={`absolute inset-y-0 ${isRTL ? 'right-0 pr-3' : 'left-0 pl-3'} flex items-center pointer-events-none`}>
                          <svg className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                          </svg>
                        </div>
                        <input
                          type="text"
                          placeholder={t('costPayments.filters.searchCostsPlaceholder')}
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          className={`block w-full ${isRTL ? 'pr-10 pl-4' : 'pl-10 pr-4'} py-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500`}
                        />
                      </div>

                      {/* Advanced Filters Toggle */}
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                          className="flex items-center text-sm font-medium text-blue-600 dark:text-blue-400 hover:text-blue-500 dark:hover:text-blue-300"
                        >
                          <svg className={`h-4 w-4 mr-1 transform transition-transform ${showAdvancedFilters ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                          </svg>
                          {showAdvancedFilters ? t('costs.filters.hideAdvanced') : t('costs.filters.showAdvanced')}
                        </button>
                        <span className="text-sm text-gray-500 dark:text-gray-400">
                          {filteredCosts.length} {t('costPayments.filters.costsFound')}
                        </span>
                      </div>

                      {/* Advanced Filters Panel */}
                      {showAdvancedFilters && (
                        <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 space-y-4">
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            {/* Status Filter */}
                            <div>
                              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                {t('costs.filters.status')}
                              </label>
                              <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                                className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                              >
                                <option value="unpaid">{t('costPayments.filters.unpaidCosts')}</option>
                                <option value="paid">{t('costPayments.filters.paidCosts')}</option>
                                <option value="all">{t('costs.filters.allCosts')}</option>
                              </select>
                            </div>

                            {/* Category Filter */}
                            <div>
                              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                {t('costs.table.category')}
                              </label>
                              <select
                                value={categoryFilter}
                                onChange={(e) => setCategoryFilter(e.target.value)}
                                className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                              >
                                <option value="all">{t('costs.filters.allCategories')}</option>
                                {costCategories.map(category => (
                                  <option key={category.value} value={category.value}>
                                    {category.icon} {category.label}
                                  </option>
                                ))}
                              </select>
                            </div>

                            {/* Sort By */}
                            <div>
                              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                {t('costs.filters.sortBy')}
                              </label>
                              <select
                                value={sortBy}
                                onChange={(e) => setSortBy(e.target.value)}
                                className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                              >
                                <option value="transaction_date">{t('costs.table.date')}</option>
                                <option value="description">{t('costs.table.description')}</option>
                                <option value="amount">{t('costs.table.amount')}</option>
                                <option value="vendor_supplier">{t('costs.table.vendor')}</option>
                                <option value="category">{t('costs.table.category')}</option>
                              </select>
                            </div>

                            {/* Sort Order */}
                            <div>
                              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                {t('costs.filters.sortOrder')}
                              </label>
                              <select
                                value={sortOrder}
                                onChange={(e) => setSortOrder(e.target.value)}
                                className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                              >
                                <option value="desc">{t('costs.filters.descending')}</option>
                                <option value="asc">{t('costs.filters.ascending')}</option>
                              </select>
                            </div>
                          </div>

                          {/* Amount Range and Date Range */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {/* Amount Range */}
                            <div>
                              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                {t('costs.filters.costAmountRange')}
                              </label>
                              <div className="flex space-x-2">
                                <input
                                  type="number"
                                  placeholder={t('costs.filters.minimumAmount')}
                                  value={amountRangeFilter.min}
                                  onChange={(e) => setAmountRangeFilter(prev => ({ ...prev, min: e.target.value }))}
                                  className="flex-1 px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                                <input
                                  type="number"
                                  placeholder={t('costs.filters.maximumAmount')}
                                  value={amountRangeFilter.max}
                                  onChange={(e) => setAmountRangeFilter(prev => ({ ...prev, max: e.target.value }))}
                                  className="flex-1 px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                              </div>
                            </div>

                            {/* Date Range */}
                            <div>
                              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                {t('costs.filters.costDateRange')}
                              </label>
                              <div className="flex space-x-2">
                                <input
                                  type="date"
                                  value={dateRangeFilter.start}
                                  onChange={(e) => setDateRangeFilter(prev => ({ ...prev, start: e.target.value }))}
                                  className="flex-1 px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                                <input
                                  type="date"
                                  value={dateRangeFilter.end}
                                  onChange={(e) => setDateRangeFilter(prev => ({ ...prev, end: e.target.value }))}
                                  className="flex-1 px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Cost List */}
                    <div className="space-y-2">
                      {filteredCosts.length > 0 ? (
                        filteredCosts.map(cost => {
                          const categoryInfo = getCategoryInfo(cost.category);
                          const totalPaid = cost.payments ? cost.payments.reduce((sum, payment) => sum + payment.amount, 0) : 0;
                          const remainingBalance = cost.amount - totalPaid;
                          const isFullyPaid = remainingBalance <= 0;

                          return (
                            <div
                              key={cost.id}
                              onClick={() => handleCostSelect(cost)}
                              className={`cursor-pointer border rounded-lg p-4 hover:border-blue-300 dark:hover:border-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-all duration-200 border-gray-200 dark:border-gray-700 ${isFullyPaid ? 'opacity-60' : ''}`}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex-1">
                                  <div className="flex items-center space-x-3">
                                    <span className="text-2xl">{categoryInfo.icon}</span>
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-800 dark:text-blue-100">
                                      #{cost.id}
                                    </span>
                                    <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${isFullyPaid
                                      ? 'bg-green-100 text-green-800 dark:bg-green-800 dark:text-green-100'
                                      : 'bg-amber-100 text-amber-800 dark:bg-amber-800 dark:text-amber-100'
                                      }`}>
                                      {isFullyPaid ? t('costs.status.paid') : t('costs.status.partial')}
                                    </span>
                                    <h4 className="text-lg font-semibold text-gray-900 dark:text-white">
                                      {cost.description || `Cost #${cost.id}`}
                                    </h4>
                                  </div>
                                  <div className="mt-2 grid grid-cols-1 sm:grid-cols-4 gap-2 text-sm text-gray-600 dark:text-gray-400">
                                    <div>
                                      <span className="font-medium">{t('costs.table.date')}:</span>
                                      <span className="ml-1">{formatDate(cost.transaction_date)}</span>
                                    </div>
                                    <div>
                                      <span className="font-medium">{t('costs.table.amount')}:</span>
                                      <span className="ml-1 font-semibold text-gray-900 dark:text-white">
                                        {formatCurrency(cost.amount)}
                                      </span>
                                    </div>
                                    <div>
                                      <span className="font-medium">{t('costs.remaining')}:</span>
                                      <span className={`ml-1 font-semibold ${remainingBalance > 0
                                        ? 'text-amber-600 dark:text-amber-400'
                                        : 'text-green-600 dark:text-green-400'
                                        }`}>
                                        {formatCurrency(remainingBalance)}
                                      </span>
                                    </div>
                                    <div>
                                      <span className="font-medium">{t('costs.table.vendor')}:</span>
                                      <span className="ml-1 font-semibold text-gray-900 dark:text-white">
                                        {cost.vendor_supplier || '-'}
                                      </span>
                                    </div>
                                  </div>
                                  {cost.invoice_number && (
                                    <div className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                                      {t('costs.table.invoice')}: #{cost.invoice_number}
                                    </div>
                                  )}
                                </div>
                                <div className="ml-4">
                                  <svg className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                  </svg>
                                </div>
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <div className="text-center py-12">
                          <svg className="mx-auto h-12 w-12 text-gray-400 dark:text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a1.994 1.994 0 01-1.414.586H7.01C6.45 21 6 20.55 6 20V4c0-.55.45-1 1.01-1z" />
                          </svg>
                          <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-white">
                            {t('costPayments.filters.noResultsFound')}
                          </h3>
                          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                            {filteredCosts.length === 0 && costs?.length > 0
                              ? t('costs.filters.tryAdjustingFilters')
                              : t('costPayments.filters.noCostsAvailable')
                            }
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CostPaymentsPage; 