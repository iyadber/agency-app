import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useNotification } from '../../contexts/NotificationContext';
import CostPaymentModal from '../../components/modals/CostPaymentModal';
import CostModal from '../../components/modals/CostModal';
import { formatCurrencySync, formatDateSync } from '../../utils/formatters';

const CostsPage = () => {
  const { t, i18n } = useTranslation();
  const { success, error: showError } = useNotification();
  const [costs, setCosts] = useState([]);
  const [trips, setTrips] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [selectedStatuses, setSelectedStatuses] = useState([]);
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [amountRange, setAmountRange] = useState({ min: '', max: '' });
  const [sortBy, setSortBy] = useState('transaction_date');
  const [sortOrder, setSortOrder] = useState('desc');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedCost, setSelectedCost] = useState(null);
  const [error, setError] = useState(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [selectedCostForPayment, setSelectedCostForPayment] = useState(null);
  const [costPayments, setCostPayments] = useState([]);
  const [paymentModalMode, setPaymentModalMode] = useState('add'); // 'add' or 'view'
  const [isRTL, setIsRTL] = useState(false);

  // Search state
  const [showSearchSuggestions, setShowSearchSuggestions] = useState(false);
  const searchInputRef = useRef(null);
  const searchContainerRef = useRef(null);

  // Search commands configuration
  // Search commands configuration
  const searchCommands = [
    { command: '/category', aliases: ['/category', '/cat', '/فئة', '/تصنيف'], key: 'category', label: t('costs.table.category'), icon: '📂', description: t('costs.filters.searchByCategory') || 'Search by category' },
    { command: '/status', aliases: ['/status', '/stat', '/حالة', '/وضع'], key: 'payment_status', label: t('costs.table.status'), icon: '📊', description: t('costs.filters.searchByStatus') || 'Search by payment status' },
    { command: '/vendor', aliases: ['/vendor', '/ven', '/مورد', '/مزود'], key: 'vendor_supplier', label: t('costs.table.vendor'), icon: '🏢', description: t('costs.filters.searchByVendor') || 'Search by vendor' },
    { command: '/amount', aliases: ['/amount', '/amt', '/مبلغ', '/قيمة'], key: 'amount', label: t('costs.table.amount'), icon: '💰', description: t('costs.filters.searchByAmount') || 'Search by amount' },
    { command: '/desc', aliases: ['/desc', '/description', '/وصف', '/تفاصيل'], key: 'description', label: t('costs.table.description'), icon: '📝', description: t('costs.filters.searchByDescription') || 'Search in description' },
    { command: '/invoice', aliases: ['/invoice', '/inv', '/فاتورة'], key: 'invoice_number', label: 'Invoice', icon: '#', description: t('costs.filters.searchByInvoice') || 'Search by invoice number' }
  ];

  // Check if current language is RTL
  useEffect(() => {
    setIsRTL(i18n.language === 'ar');
  }, [i18n.language]);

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

  const paymentStatuses = [
    { value: 'pending', label: t('costs.status.pending'), color: 'yellow' },
    { value: 'partial', label: t('costs.status.partial'), color: 'blue' },
    { value: 'paid', label: t('costs.status.paid'), color: 'green' },
    { value: 'overdue', label: t('costs.status.overdue'), color: 'red' }
  ];

  // Fetch data on component mount
  useEffect(() => {
    if (window.api && window.api.costs) {
      fetchCosts();
      fetchTrips();
    }
  }, []);

  // Fetch costs from the database
  const fetchCosts = async () => {
    try {
      setIsLoading(true);
      setError(null);

      const response = await window.api.costs.getAllWithPayments();

      if (response && response.success) {
        setCosts(response.data || []);
      } else {
        setError(response?.error || t('common.error'));
        console.error('Failed to fetch costs:', response?.error);
      }
    } catch (err) {
      console.error('Error fetching costs:', err);
      setError(err.message || t('common.error'));
    } finally {
      setIsLoading(false);
    }
  };

  // Generate automatic invoice number
  const generateInvoiceNumber = () => {
    try {
      const currentYear = new Date().getFullYear();
      const currentMonth = String(new Date().getMonth() + 1).padStart(2, '0');

      // Find the highest invoice number for current year/month
      const yearMonthPrefix = `COST-${currentYear}${currentMonth}-`;
      const existingNumbers = costs
        .filter(cost => cost.invoice_number && cost.invoice_number.startsWith(yearMonthPrefix))
        .map(cost => {
          const parts = cost.invoice_number.split('-');
          if (parts.length >= 3) {
            const numberPart = parts[2];
            return parseInt(numberPart) || 0;
          }
          return 0;
        })
        .sort((a, b) => b - a);

      const nextNumber = (existingNumbers.length > 0 ? existingNumbers[0] : 0) + 1;
      const invoiceNumber = `${yearMonthPrefix}${String(nextNumber).padStart(3, '0')}`;

      return invoiceNumber;
    } catch (error) {
      console.error('Error in generateInvoiceNumber:', error);
      // Fallback to timestamp-based number
      const timestamp = Date.now();
      return `COST-${timestamp}`;
    }
  };

  // Fetch trips for linking costs
  const fetchTrips = async () => {
    try {
      const response = await window.api.trips.getAll();
      if (response && response.success) {
        setTrips(response.data || []);
      }
    } catch (err) {
      console.error('Error fetching trips:', err);
    }
  };

  // Enhanced filter function with comprehensive filtering and sorting
  const filteredCosts = costs.filter(cost => {
    // Advanced search across multiple fields
    const searchFields = [
      cost.description,
      cost.vendor_supplier,
      cost.invoice_number,
      cost.trip?.location,
      cost.notes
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
          if (value) {
            // Find which command matches
            const matchedCmd = searchCommands.find(c => c.aliases.includes(command));

            if (matchedCmd) {
              switch (matchedCmd.key) {
                case 'category':
                  matchesSearch = cost.category?.toLowerCase().includes(value) ||
                    t(`costs.categories.${cost.category}`).toLowerCase().includes(value);
                  break;
                case 'payment_status':
                  matchesSearch = cost.payment_status?.toLowerCase().includes(value) ||
                    t(`costs.status.${cost.payment_status}`).toLowerCase().includes(value) ||
                    paymentStatuses.find(s => s.value === cost.payment_status)?.label.toLowerCase().includes(value);
                  break;
                case 'vendor_supplier':
                  matchesSearch = cost.vendor_supplier?.toLowerCase().includes(value);
                  break;
                case 'amount':
                  // Support basic comparison > <
                  if (value.startsWith('>')) {
                    const threshold = parseFloat(value.substring(1));
                    matchesSearch = !isNaN(threshold) && parseFloat(cost.amount) > threshold;
                  } else if (value.startsWith('<')) {
                    const threshold = parseFloat(value.substring(1));
                    matchesSearch = !isNaN(threshold) && parseFloat(cost.amount) < threshold;
                  } else {
                    matchesSearch = cost.amount?.toString().includes(value);
                  }
                  break;
                case 'description':
                  matchesSearch = cost.description?.toLowerCase().includes(value);
                  break;
                case 'invoice_number':
                  matchesSearch = cost.invoice_number?.toLowerCase().includes(value);
                  break;
                default:
                  matchesSearch = searchFields.includes(lowerSearchTerm);
              }
            } else {
              // If command not recognized in our list, maybe treat as full text search
              matchesSearch = searchFields.includes(lowerSearchTerm);
            }
          }
        }
      }
      // If starts with / but no space yet, we assume they are selecting a command, so show all (or filtered by what they typed if we want to filter the list)
      // but strictly speaking, filtering logic here should pass everything until command is formed?
      // Actually if I type "/cat", costs shouldn't be filtered yet? Or should they?
      // Let's return true if it's just a command prefix so list doesn't disappear
      else if (lowerSearchTerm.length > 1) {
        // Maybe filter by costs that have ANY field matching?
        matchesSearch = true;
      }
    } else {
      matchesSearch = searchTerm === '' || searchFields.includes(lowerSearchTerm);
    }

    // Category filter (multi-select)
    const matchesCategory = selectedCategories.length === 0 || selectedCategories.includes(cost.category);

    // Status filter (multi-select)
    const matchesStatus = selectedStatuses.length === 0 || selectedStatuses.includes(cost.payment_status);

    // Date range filter
    const costDate = new Date(cost.transaction_date);
    const matchesDateRange = (!dateRange.start || costDate >= new Date(dateRange.start)) &&
      (!dateRange.end || costDate <= new Date(dateRange.end));

    // Amount range filter
    const amount = parseFloat(cost.amount);
    const matchesAmountRange = (!amountRange.min || amount >= parseFloat(amountRange.min)) &&
      (!amountRange.max || amount <= parseFloat(amountRange.max));

    return matchesSearch && matchesCategory && matchesStatus && matchesDateRange && matchesAmountRange;
  }).sort((a, b) => {
    let aValue, bValue;

    switch (sortBy) {
      case 'vendor_supplier':
        aValue = a.vendor_supplier || '';
        bValue = b.vendor_supplier || '';
        break;
      case 'amount':
        aValue = parseFloat(a.amount);
        bValue = parseFloat(b.amount);
        break;
      case 'transaction_date':
        aValue = new Date(a.transaction_date);
        bValue = new Date(b.transaction_date);
        break;
      case 'payment_status':
        aValue = a.payment_status;
        bValue = b.payment_status;
        break;
      case 'category':
        aValue = a.category;
        bValue = b.category;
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
      total: costs.length,
      filtered: filteredCosts.length,
      categories: {},
      statuses: {},
      byAmount: { low: 0, medium: 0, high: 0 }
    };

    costs.forEach(cost => {
      // Category stats
      stats.categories[cost.category] = (stats.categories[cost.category] || 0) + 1;

      // Status stats
      stats.statuses[cost.payment_status] = (stats.statuses[cost.payment_status] || 0) + 1;

      // Amount range stats (example thresholds)
      const amount = parseFloat(cost.amount);
      if (amount < 10000) stats.byAmount.low++;
      else if (amount < 50000) stats.byAmount.medium++;
      else stats.byAmount.high++;
    });

    return stats;
  };

  const filterStats = getFilterStats();

  // Quick filter presets
  const quickFilters = [
    {
      label: t('costs.filters.quickFilters.overdueCosts'),
      icon: '⚠️',
      action: () => {
        setSelectedStatuses(['overdue']);
        setSelectedCategories([]);
        setDateRange({ start: '', end: '' });
        setAmountRange({ min: '', max: '' });
      }
    },
    {
      label: t('costs.filters.quickFilters.highAmount'),
      icon: '💰',
      action: () => {
        setAmountRange({ min: '50000', max: '' });
        setSelectedStatuses([]);
        setSelectedCategories([]);
        setDateRange({ start: '', end: '' });
      }
    },
    {
      label: t('costs.filters.quickFilters.thisMonth'),
      icon: '📅',
      action: () => {
        const now = new Date();
        const start = new Date(now.getFullYear(), now.getMonth(), 1);
        const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        setDateRange({
          start: start.toISOString().split('T')[0],
          end: end.toISOString().split('T')[0]
        });
        setSelectedStatuses([]);
        setSelectedCategories([]);
        setAmountRange({ min: '', max: '' });
      }
    },
    {
      label: t('costs.filters.quickFilters.unpaidCosts'),
      icon: '⏳',
      action: () => {
        setSelectedStatuses(['pending', 'partial']);
        setSelectedCategories([]);
        setDateRange({ start: '', end: '' });
        setAmountRange({ min: '', max: '' });
      }
    }
  ];

  // Check if any filters are active
  const hasActiveFilters = () => {
    return searchTerm !== '' ||
      selectedCategories.length > 0 ||
      selectedStatuses.length > 0 ||
      dateRange.start !== '' ||
      dateRange.end !== '' ||
      amountRange.min !== '' ||
      amountRange.max !== '';
  };

  // Clear all filters
  const clearAllFilters = () => {
    setSearchTerm('');
    setSelectedCategories([]);
    setSelectedStatuses([]);
    setDateRange({ start: '', end: '' });
    setAmountRange({ min: '', max: '' });
    setSortBy('transaction_date');
    setSortOrder('desc');
  };

  // Handle category filter toggle
  const toggleCategory = (category) => {
    setSelectedCategories(prev =>
      prev.includes(category)
        ? prev.filter(c => c !== category)
        : [...prev, category]
    );
  };

  // Handle status filter toggle
  const toggleStatus = (status) => {
    setSelectedStatuses(prev =>
      prev.includes(status)
        ? prev.filter(s => s !== status)
        : [...prev, status]
    );
  };

  // Handle add cost
  const handleAddCost = () => {
    setSelectedCost(null);
    setIsModalOpen(true);
  };

  // Handle edit cost
  const handleEditCost = (cost) => {
    setSelectedCost(cost);
    setIsModalOpen(true);
  };

  // Handle delete cost
  const handleDeleteCost = async (costId) => {
    if (!window.confirm(t('costs.confirmDelete'))) {
      return;
    }

    try {
      const response = await window.api.costs.delete(costId);
      if (response && response.success) {
        setCosts(costs.filter(c => c.id !== costId));
        if (success) success(t('costs.deleteSuccess'));
      } else {
        if (showError) showError(response?.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error deleting cost:', err);
      if (showError) showError(err.message || t('common.error'));
    }
  };

  // Handle pay cost
  const handlePayCost = async (cost) => {
    setSelectedCostForPayment(cost);
    setPaymentModalMode('add');
    setIsPaymentModalOpen(true);
  };

  // Handle view payments
  const handleViewPayments = async (cost) => {
    try {
      const response = await window.api.costPayments.getByCostId(cost.id);
      if (response && response.success) {
        setCostPayments(response.data || []);
        setSelectedCostForPayment(cost);
        setPaymentModalMode('view');
        setIsPaymentModalOpen(true);
      } else {
        if (showError) showError(response?.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error fetching cost payments:', err);
      if (showError) showError(err.message || t('common.error'));
    }
  };

  // Calculate remaining balance for a cost
  const calculateRemainingBalance = (cost) => {
    if (!cost.payments) return cost.amount;
    const totalPaid = cost.payments.reduce((sum, payment) => sum + payment.amount, 0);
    return cost.amount - totalPaid;
  };

  // Get total paid for a cost
  const getTotalPaid = (cost) => {
    if (!cost.payments) return 0;
    return cost.payments.reduce((sum, payment) => sum + payment.amount, 0);
  };

  // Handle payment added callback
  const handlePaymentAdded = () => {
    // Refresh the costs list to get updated payment status
    fetchCosts();
    setIsPaymentModalOpen(false);
    setSelectedCostForPayment(null);
    setCostPayments([]);
    setPaymentModalMode('add');
  };

  // Get category info
  const getCategoryInfo = (category) => {
    return categories.find(cat => cat.value === category) || { label: category, icon: '📋' };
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

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6 animate-fade-in p-2 sm:p-0">
      {/* Professional Header with gradient background */}
      <div className="flex flex-col items-start justify-between bg-gradient-to-r from-blue-500 to-indigo-600 text-white p-3 sm:p-4 md:p-6 rounded-lg sm:rounded-xl shadow-lg">
        <div className="w-full mb-3 sm:mb-4">
          <h1 className="text-xl sm:text-2xl font-bold mb-1 sm:mb-2">
            {t('nav.costs')}
          </h1>
          <p className="text-blue-100 text-sm sm:text-base">
            {t('common.showing')}: <span className="font-semibold">{filterStats.filtered}</span> {t('common.of')} <span className="font-semibold">{filterStats.total}</span> {t('common.results')}
          </p>
        </div>
        <button
          onClick={handleAddCost}
          className="w-full sm:w-auto flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 text-white py-2.5 sm:py-3 px-4 rounded-lg focus:outline-none focus:ring-2 focus:ring-white/50 focus:ring-offset-1 focus:ring-offset-blue-600 transition-all duration-200 text-sm sm:text-base min-h-[44px]"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 sm:h-5 sm:w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
          <span>{t('costs.addNew')}</span>
        </button>
      </div>

      {/* Enhanced Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-4 sm:p-6 border border-gray-200 dark:border-gray-700">
          <div className="flex items-center">
            <div className="p-3 rounded-lg bg-blue-100 dark:bg-blue-900/30">
              <span className="text-2xl">💰</span>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-300">
                {t('costs.analytics.totalCosts')}
              </p>
              <p className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">
                {formatCurrencySync(filteredCosts.reduce((sum, cost) => sum + (cost.amount || 0), 0))}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-4 sm:p-6 border border-gray-200 dark:border-gray-700">
          <div className="flex items-center">
            <div className="p-3 rounded-lg bg-green-100 dark:bg-green-900/30">
              <span className="text-2xl">📊</span>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-300">
                {t('costs.analytics.totalRecords')}
              </p>
              <p className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">
                {filteredCosts.length}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-4 sm:p-6 border border-gray-200 dark:border-gray-700">
          <div className="flex items-center">
            <div className="p-3 rounded-lg bg-yellow-100 dark:bg-yellow-900/30">
              <span className="text-2xl">⏰</span>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-300">
                {t('costs.analytics.pendingPayments')}
              </p>
              <p className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">
                {filteredCosts.filter(c => c.payment_status === 'pending').length}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-4 sm:p-6 border border-gray-200 dark:border-gray-700">
          <div className="flex items-center">
            <div className="p-3 rounded-lg bg-red-100 dark:bg-red-900/30">
              <span className="text-2xl">⚠️</span>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-300">
                {t('costs.analytics.overduePayments')}
              </p>
              <p className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">
                {filteredCosts.filter(c => c.payment_status === 'overdue').length}
              </p>
            </div>
          </div>
        </div>
      </div>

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
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{t('costs.filters.advancedFilters')}</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {filterStats.filtered} {t('costs.filters.of')} {filterStats.total} {t('costs.filters.shown')}
                  {hasActiveFilters() && (
                    <span className="ml-2 text-blue-600 dark:text-blue-400 font-medium">
                      ({Object.values({ searchTerm, selectedCategories, selectedStatuses, dateRange, amountRange }).filter(v =>
                        Array.isArray(v) ? v.length > 0 : (typeof v === 'object' ? Object.values(v).some(val => val !== '') : v !== '')
                      ).length} {t('costs.filters.activeFilters')})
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
                {showAdvancedFilters ? t('costs.filters.hideFilters') : t('costs.filters.showFilters')}
              </button>
              {hasActiveFilters() && (
                <button
                  onClick={clearAllFilters}
                  className="inline-flex items-center px-3 py-2 text-sm font-medium rounded-lg text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 hover:bg-red-100 dark:hover:bg-red-900/30 focus:outline-none focus:ring-2 focus:ring-red-500 transition-all duration-200"
                >
                  <svg className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                  {t('costs.filters.clearAll')}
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

          {/* Main Search with Command Palette */}
          <div className="relative" ref={searchContainerRef}>
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <svg className="h-5 w-5 text-gray-400 dark:text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <input
              ref={searchInputRef}
              type="text"
              placeholder={t('costs.filters.searchPlaceholder') + " (" + t('costs.filters.tryCommands', { defaultValue: 'Try /category, /status...' }) + ")"}
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setShowSearchSuggestions(e.target.value.startsWith('/'));
              }}
              onFocus={() => {
                if (searchTerm.startsWith('/')) setShowSearchSuggestions(true);
              }}
              onBlur={() => {
                // Delayed hide to allow clicking on suggestions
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
                      {t('costs.filters.availableCommands', { defaultValue: 'Available Commands' })}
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

                      if (cmd === '/category' || cmd === '/cat') {
                        return (
                          <>
                            <div className="px-4 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                              {t('costs.categories.title')}
                            </div>
                            {categories.filter(c => c.label.toLowerCase().includes(val) || c.value.toLowerCase().includes(val)).map(c => (
                              <button
                                key={c.value}
                                className="w-full text-left px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center space-x-3 transition-colors duration-150"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  setSearchTerm(`${cmd} ${c.value}`); // Or label? Value is safer for search
                                  setShowSearchSuggestions(false);
                                }}
                              >
                                <span>{c.icon}</span>
                                <span className="text-sm text-gray-900 dark:text-white">{c.label}</span>
                              </button>
                            ))}
                          </>
                        );
                      }
                      if (cmd === '/status') {
                        return (
                          <>
                            <div className="px-4 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                              {t('costs.status.title')}
                            </div>
                            {paymentStatuses.filter(s => s.label.toLowerCase().includes(val) || s.value.toLowerCase().includes(val)).map(s => (
                              <button
                                key={s.value}
                                className="w-full text-left px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center space-x-3 transition-colors duration-150"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  setSearchTerm(`${cmd} ${s.value}`);
                                  setShowSearchSuggestions(false);
                                }}
                              >
                                <div className={`w-2 h-2 rounded-full bg-${s.color}-500`}></div>
                                <span className="text-sm text-gray-900 dark:text-white">{s.label}</span>
                              </button>
                            ))}
                          </>
                        );
                      }

                      // Default hint for text inputs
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
              {/* Categories & Statuses */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Categories (Multi-select) */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                    {t('costs.table.category')} ({Object.keys(filterStats.categories).length} {t('costs.filters.categoriesTypes')})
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

                {/* Payment Statuses (Multi-select) */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                    {t('costs.table.status')}
                  </label>
                  <div className="space-y-2">
                    {paymentStatuses.map(status => (
                      <label key={status.value} className="flex items-center">
                        <input
                          type="checkbox"
                          checked={selectedStatuses.includes(status.value)}
                          onChange={() => toggleStatus(status.value)}
                          className="h-4 w-4 text-blue-600 border-gray-300 dark:border-gray-600 rounded focus:ring-blue-500"
                        />
                        <span className="ml-3 text-sm text-gray-700 dark:text-gray-300 flex items-center">
                          <div className={`h-2 w-2 rounded-full mr-2 ${status.color === 'green' ? 'bg-green-500' :
                            status.color === 'yellow' ? 'bg-yellow-500' :
                              status.color === 'blue' ? 'bg-blue-500' : 'bg-red-500'
                            }`}></div>
                          {status.label}
                          <span className="ml-2 text-xs text-gray-500 dark:text-gray-400">
                            ({filterStats.statuses[status.value] || 0})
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
                  {t('costs.filters.costDateRange')}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">{t('costs.filters.fromDate')}</label>
                    <input
                      type="date"
                      value={dateRange.start}
                      onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                      className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all duration-200"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">{t('costs.filters.toDate')}</label>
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
                  {t('costs.filters.costAmountRange')}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">{t('costs.filters.minimumAmount')}</label>
                    <input
                      type="number"
                      placeholder="0"
                      value={amountRange.min}
                      onChange={(e) => setAmountRange(prev => ({ ...prev, min: e.target.value }))}
                      className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all duration-200"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">{t('costs.filters.maximumAmount')}</label>
                    <input
                      type="number"
                      placeholder={t('costs.filters.noLimit')}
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
                  {t('costs.filters.sortResults')}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all duration-200"
                  >
                    <option value="transaction_date">{t('costs.filters.sortOptions.transactionDate')}</option>
                    <option value="amount">{t('costs.filters.sortOptions.amount')}</option>
                    <option value="vendor_supplier">{t('costs.filters.sortOptions.vendor')}</option>
                    <option value="payment_status">{t('costs.filters.sortOptions.paymentStatus')}</option>
                    <option value="category">{t('costs.filters.sortOptions.category')}</option>
                  </select>
                  <select
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all duration-200"
                  >
                    <option value="desc">{t('costs.filters.descending')}</option>
                    <option value="asc">{t('costs.filters.ascending')}</option>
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
                    {t('costs.filters.tags.search')}: "{searchTerm}"
                    <button onClick={() => setSearchTerm('')} className="ml-2 text-blue-600 dark:text-blue-300 hover:text-blue-800 dark:hover:text-blue-100">
                      <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </span>
                )}
                {selectedCategories.map(category => (
                  <span key={category} className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200">
                    {categories.find(c => c.value === category)?.label}
                    <button onClick={() => toggleCategory(category)} className="ml-2 text-green-600 dark:text-green-300 hover:text-green-800 dark:hover:text-green-100">
                      <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </span>
                ))}
                {selectedStatuses.map(status => (
                  <span key={status} className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-purple-100 dark:bg-purple-900/30 text-purple-800 dark:text-purple-200">
                    {t('costs.filters.tags.status')}: {paymentStatuses.find(s => s.value === status)?.label}
                    <button onClick={() => toggleStatus(status)} className="ml-2 text-purple-600 dark:text-purple-300 hover:text-purple-800 dark:hover:text-purple-100">
                      <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </span>
                ))}
                {(dateRange.start || dateRange.end) && (
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-orange-100 dark:bg-orange-900/30 text-orange-800 dark:text-orange-200">
                    {t('costs.filters.tags.date')}: {dateRange.start || '...'} to {dateRange.end || '...'}
                    <button onClick={() => setDateRange({ start: '', end: '' })} className="ml-2 text-orange-600 dark:text-orange-300 hover:text-orange-800 dark:hover:text-orange-100">
                      <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </span>
                )}
                {(amountRange.min || amountRange.max) && (
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-200">
                    {t('costs.filters.tags.amount')}: {amountRange.min || '0'} - {amountRange.max || '∞'}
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

      {/* Error state */}
      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border-l-4 border-red-400 p-3 sm:p-4 rounded-lg shadow-sm mx-2 sm:mx-0">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <svg className="h-4 w-4 sm:h-5 sm:w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 10a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm text-red-700 dark:text-red-200">{error}</p>
            </div>
          </div>
        </div>
      )}

      {/* Professional Costs Data Grid */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden mx-2 sm:mx-0 max-w-full">
        {filteredCosts.length === 0 ? (
          <div className="p-12 text-center">
            <div className="rounded-full bg-gray-100 dark:bg-gray-700 p-4 mb-4 mx-auto w-fit">
              <svg className="h-12 w-12 text-gray-400 dark:text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a1.994 1.994 0 01-1.414.586H7.01C6.45 21 6 20.55 6 20V4c0-.55.45-1 1.01-1z" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
              {hasActiveFilters() ? t('costs.noResults') : t('costs.noCosts')}
            </h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6 max-w-md mx-auto">
              {hasActiveFilters()
                ? t('costs.noResultsDescription')
                : t('costs.noCostsDescription')
              }
            </p>
            {hasActiveFilters() ? (
              <button
                className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-lg text-white bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 shadow-sm hover:shadow-md transition-all duration-200 transform hover:scale-105"
                onClick={clearAllFilters}
              >
                <svg className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                {t('costs.filters.clearAll')}
              </button>
            ) : (
              <button
                onClick={handleAddCost}
                className="inline-flex items-center px-6 py-3 text-sm font-medium rounded-lg text-white bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 shadow-sm hover:shadow-md transition-all duration-200 transform hover:scale-105"
              >
                <svg className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                {t('costs.addFirstCost')}
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Enhanced Desktop table view */}
            <div className="hidden lg:block">
              <div className="overflow-x-auto">
                <div className="max-h-[calc(100vh-20rem)] overflow-y-auto">
                  <table className="w-full table-fixed divide-y divide-gray-200 dark:divide-gray-700" style={{ minWidth: '1000px', maxWidth: '100%' }}>
                    <thead className="bg-gradient-to-r from-gray-50 to-gray-100 dark:from-gray-700 dark:to-gray-800 sticky top-0 z-10 shadow-sm">
                      <tr>
                        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider border-b border-gray-200 dark:border-gray-600" style={{ width: '15%' }}>
                          <div className="flex items-center space-x-1">
                            <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a1.994 1.994 0 01-1.414.586H7.01C6.45 21 6 20.55 6 20V4c0-.55.45-1 1.01-1z" />
                            </svg>
                            <span>{t('costs.table.category')}</span>
                          </div>
                        </th>
                        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider border-b border-gray-200 dark:border-gray-600" style={{ width: '20%' }}>
                          <div className="flex items-center space-x-1">
                            <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            <span>{t('costs.table.description')}</span>
                          </div>
                        </th>
                        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider border-b border-gray-200 dark:border-gray-600" style={{ width: '12%' }}>
                          <div className="flex items-center space-x-1">
                            <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                            </svg>
                            <span>{t('costs.table.amount')}</span>
                          </div>
                        </th>
                        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider border-b border-gray-200 dark:border-gray-600" style={{ width: '15%' }}>
                          <div className="flex items-center space-x-1">
                            <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                            </svg>
                            <span>{t('costs.table.vendor')}</span>
                          </div>
                        </th>
                        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider border-b border-gray-200 dark:border-gray-600" style={{ width: '10%' }}>
                          <div className="flex items-center space-x-1">
                            <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                            <span>{t('costs.table.date')}</span>
                          </div>
                        </th>
                        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider border-b border-gray-200 dark:border-gray-600" style={{ width: '12%' }}>
                          <div className="flex items-center space-x-1">
                            <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <span>{t('costs.table.status')}</span>
                          </div>
                        </th>
                        <th className="px-6 py-4 text-center text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider border-b border-gray-200 dark:border-gray-600" style={{ width: '16%' }}>
                          <div className="flex items-center justify-center space-x-1">
                            <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                            </svg>
                            <span>{t('costs.table.actions')}</span>
                          </div>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                      {filteredCosts.map((cost, index) => {
                        const categoryInfo = getCategoryInfo(cost.category);
                        const statusInfo = paymentStatuses.find(s => s.value === cost.payment_status);

                        return (
                          <tr
                            key={cost.id}
                            className={`group hover:bg-gradient-to-r hover:from-gray-50 hover:to-gray-100 dark:hover:from-gray-700 dark:hover:to-gray-600 transition-all duration-200 ${index % 2 === 0 ? 'bg-white dark:bg-gray-800' : 'bg-gray-50/30 dark:bg-gray-750'}`}
                          >
                            <td className="px-6 py-4">
                              <div className="flex items-center space-x-3">
                                <div className="flex-shrink-0">
                                  <div className="h-10 w-10 rounded-full bg-gradient-to-r from-blue-500 to-indigo-600 flex items-center justify-center">
                                    <span className="text-lg">{categoryInfo.icon}</span>
                                  </div>
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                                    {categoryInfo.label}
                                  </p>
                                  {cost.trip && (
                                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                                      {cost.trip.location}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <div className="max-w-[150px]">
                                <p className="text-sm font-medium text-gray-900 dark:text-white truncate" title={cost.description}>
                                  {cost.description || '-'}
                                </p>
                                {cost.invoice_number && (
                                  <p className="text-xs text-gray-500 dark:text-gray-400 font-mono bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded mt-1 truncate" title={cost.invoice_number}>
                                    #{cost.invoice_number}
                                  </p>
                                )}
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <div className="text-sm font-bold text-blue-600 dark:text-blue-400">
                                {formatCurrencySync(cost.amount)}
                              </div>
                              {cost.payments && cost.payments.length > 0 && (
                                <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                  {t('costs.paid')}: {formatCurrencySync(getTotalPaid(cost))}
                                </div>
                              )}
                            </td>
                            <td className="px-6 py-4">
                              <div className="text-sm text-gray-900 dark:text-white font-medium truncate max-w-[120px]" title={cost.vendor_supplier}>
                                {cost.vendor_supplier || '-'}
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <div className="text-sm text-gray-900 dark:text-white font-medium">
                                {formatDateSync(cost.transaction_date)}
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${statusInfo?.color === 'green'
                                ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                                : statusInfo?.color === 'yellow'
                                  ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
                                  : statusInfo?.color === 'blue'
                                    ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400'
                                    : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                                }`}>
                                <svg className={`h-3 w-3 mr-1 ${statusInfo?.color === 'green' ? 'text-green-600' :
                                  statusInfo?.color === 'yellow' ? 'text-yellow-600' :
                                    statusInfo?.color === 'blue' ? 'text-blue-600' : 'text-red-600'
                                  }`} fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d={
                                    statusInfo?.color === 'green' ? "M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" :
                                      statusInfo?.color === 'red' ? "M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 001.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" :
                                        "M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z"
                                  } clipRule="evenodd" />
                                </svg>
                                {statusInfo?.label || cost.payment_status}
                              </span>
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex items-center justify-center space-x-2">
                                <div className="flex items-center space-x-1 opacity-80 group-hover:opacity-100 transition-opacity">
                                  {cost.payment_status !== 'paid' && (
                                    <button
                                      onClick={() => handlePayCost(cost)}
                                      className="inline-flex items-center justify-center p-2 text-xs font-medium rounded-lg text-white bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-1 shadow-sm hover:shadow-md transition-all duration-200 transform hover:scale-[1.02]"
                                      title={t('costs.actions.payCost')}
                                    >
                                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                                      </svg>
                                    </button>
                                  )}
                                  {cost.payments && cost.payments.length > 0 && (
                                    <button
                                      onClick={() => handleViewPayments(cost)}
                                      className="inline-flex items-center justify-center p-2 text-xs font-medium rounded-lg text-white bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 shadow-sm hover:shadow-md transition-all duration-200 transform hover:scale-[1.02]"
                                      title={t('costs.actions.viewPayments')}
                                    >
                                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                      </svg>
                                    </button>
                                  )}
                                  <button
                                    onClick={() => handleEditCost(cost)}
                                    className="inline-flex items-center justify-center p-2 text-xs font-medium rounded-lg text-gray-600 dark:text-gray-400 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-gray-400 focus:ring-offset-1 transition-all duration-200"
                                    title={t('costs.actions.editCost')}
                                  >
                                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                    </svg>
                                  </button>
                                  <button
                                    onClick={() => handleDeleteCost(cost.id)}
                                    className="inline-flex items-center justify-center p-2 text-xs font-medium rounded-lg text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-1 transition-all duration-200"
                                    title={t('costs.actions.deleteCost')}
                                  >
                                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                    </svg>
                                  </button>
                                </div>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Enhanced Mobile/Tablet card view */}
            <div className="lg:hidden max-h-[calc(100vh-20rem)] overflow-y-auto bg-gray-50 dark:bg-gray-900">
              <div className="space-y-3 p-4">
                {filteredCosts.map((cost, index) => {
                  const categoryInfo = getCategoryInfo(cost.category);
                  const statusInfo = paymentStatuses.find(s => s.value === cost.payment_status);

                  return (
                    <div
                      key={cost.id}
                      className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden hover:shadow-md hover:border-gray-300 dark:hover:border-gray-600 transition-all duration-200"
                    >
                      {/* Card Header */}
                      <div className="bg-gradient-to-r from-gray-50 to-white dark:from-gray-700 dark:to-gray-800 px-4 py-3 border-b border-gray-200 dark:border-gray-700">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-3">
                            <div className="h-10 w-10 rounded-full bg-gradient-to-r from-blue-500 to-indigo-600 flex items-center justify-center">
                              <span className="text-lg">{categoryInfo.icon}</span>
                            </div>
                            <div>
                              <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                                {categoryInfo.label}
                              </h3>
                              <p className="text-xs text-gray-500 dark:text-gray-400">
                                {cost.invoice_number ? `#${cost.invoice_number}` : `ID: ${cost.id}`}
                              </p>
                            </div>
                          </div>
                          <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${statusInfo?.color === 'green'
                            ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                            : statusInfo?.color === 'yellow'
                              ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
                              : statusInfo?.color === 'blue'
                                ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400'
                                : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                            }`}>
                            <svg className={`h-3 w-3 mr-1 ${statusInfo?.color === 'green' ? 'text-green-600' :
                              statusInfo?.color === 'yellow' ? 'text-yellow-600' :
                                statusInfo?.color === 'blue' ? 'text-blue-600' : 'text-red-600'
                              }`} fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d={
                                statusInfo?.color === 'green' ? "M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" :
                                  statusInfo?.color === 'red' ? "M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 001.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" :
                                    "M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z"
                              } clipRule="evenodd" />
                            </svg>
                            {statusInfo?.label || cost.payment_status}
                          </span>
                        </div>
                      </div>

                      {/* Card Body */}
                      <div className="p-4 space-y-4">
                        {/* Description and Trip */}
                        <div>
                          <p className="text-sm font-medium text-gray-900 dark:text-white line-clamp-2">
                            {cost.description || t('costs.noDescription')}
                          </p>
                          {cost.trip && (
                            <div className="flex items-center space-x-2 mt-2">
                              <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                              </svg>
                              <span className="text-sm text-gray-600 dark:text-gray-400">
                                {cost.trip.location}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Amount and Payment Info */}
                        <div className="grid grid-cols-2 gap-4">
                          <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3">
                            <div className="flex items-center space-x-2">
                              <svg className="h-4 w-4 text-blue-600 dark:text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                              </svg>
                              <span className="text-xs text-blue-700 dark:text-blue-300 font-medium">{t('costs.table.amount')}</span>
                            </div>
                            <p className="text-lg font-bold text-blue-600 dark:text-blue-400 mt-1">
                              {formatCurrencySync(cost.amount)}
                            </p>
                          </div>

                          {cost.payments && cost.payments.length > 0 && (
                            <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-3">
                              <div className="flex items-center space-x-2">
                                <svg className="h-4 w-4 text-green-600 dark:text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                <span className="text-xs text-green-700 dark:text-green-300 font-medium">{t('costs.paid')}</span>
                              </div>
                              <p className="text-sm font-semibold text-green-600 dark:text-green-400 mt-1">
                                {formatCurrencySync(getTotalPaid(cost))}
                              </p>
                            </div>
                          )}
                        </div>

                        {/* Vendor and Date */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-2">
                              <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                              </svg>
                              <span className="text-sm text-gray-600 dark:text-gray-400">{t('costs.table.vendor')}:</span>
                            </div>
                            <span className="text-sm font-medium text-gray-900 dark:text-white">
                              {cost.vendor_supplier || '-'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-2">
                              <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                              </svg>
                              <span className="text-sm text-gray-600 dark:text-gray-400">{t('costs.table.date')}:</span>
                            </div>
                            <span className="text-sm font-medium text-gray-900 dark:text-white">
                              {formatDateSync(cost.transaction_date)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Card Footer - Actions */}
                      <div className="bg-gray-50 dark:bg-gray-700/50 px-4 py-3 border-t border-gray-200 dark:border-gray-700">
                        <div className="flex justify-center space-x-3">
                          {cost.payment_status !== 'paid' && (
                            <button
                              className="flex items-center justify-center p-2.5 text-sm font-medium rounded-lg text-white bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-1 shadow-sm hover:shadow-md transition-all duration-200 transform hover:scale-[1.02]"
                              onClick={() => handlePayCost(cost)}
                              title={t('costs.actions.payCost')}
                            >
                              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                              </svg>
                            </button>
                          )}

                          {cost.payments && cost.payments.length > 0 && (
                            <button
                              className="flex items-center justify-center p-2.5 text-sm font-medium rounded-lg text-white bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 shadow-sm hover:shadow-md transition-all duration-200 transform hover:scale-[1.02]"
                              onClick={() => handleViewPayments(cost)}
                              title={t('costs.actions.viewPayments')}
                            >
                              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                              </svg>
                            </button>
                          )}

                          <button
                            className="flex items-center justify-center p-2.5 text-sm font-medium rounded-lg text-gray-600 dark:text-gray-400 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-gray-400 focus:ring-offset-1 transition-all duration-200"
                            onClick={() => handleEditCost(cost)}
                            title={t('costs.actions.editCost')}
                          >
                            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                          </button>

                          <button
                            className="flex items-center justify-center p-2.5 text-sm font-medium rounded-lg text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 hover:bg-red-100 dark:hover:bg-red-900/30 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-1 transition-all duration-200"
                            onClick={() => handleDeleteCost(cost.id)}
                            title={t('costs.actions.deleteCost')}
                          >
                            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Simple Modal for Add/Edit */}
      {isModalOpen && (
        <CostModal
          isOpen={isModalOpen}
          cost={selectedCost}
          trips={trips}
          categories={categories}
          paymentStatuses={paymentStatuses}
          generateInvoiceNumber={generateInvoiceNumber}
          onSave={async (formData) => {
            try {
              if (selectedCost) {
                // Update existing cost
                const response = await window.api.costs.update(selectedCost.id, formData);
                if (response && response.success) {
                  setCosts(costs.map(c => c.id === selectedCost.id ? response.data : c));
                  if (success) success(t('costs.updateSuccess'));
                } else {
                  if (showError) showError(response?.error || t('common.error'));
                  return;
                }
              } else {
                // Create new cost
                const { initial_payment_amount, initial_payment_method, ...costData } = formData;
                const response = await window.api.costs.create(costData);
                if (response && response.success) {
                  setCosts([response.data, ...costs]);

                  // If payment status is partial and initial payment amount is provided, create the payment
                  if (costData.payment_status === 'partial' && initial_payment_amount && parseFloat(initial_payment_amount) > 0) {
                    try {
                      const paymentData = {
                        cost_id: response.data.id,
                        amount: parseFloat(initial_payment_amount),
                        payment_method: initial_payment_method,
                        notes: t('costs.initialPaymentNote')
                      };

                      const paymentResponse = await window.api.costPayments.create(paymentData);
                      if (paymentResponse && paymentResponse.success) {
                        if (success) success(t('costs.createSuccessWithPayment'));
                      } else {
                        if (success) success(t('costs.createSuccess'));
                        if (showError) showError(t('costs.paymentCreateError'));
                      }
                    } catch (paymentError) {
                      console.error('Error creating initial payment:', paymentError);
                      if (success) success(t('costs.createSuccess'));
                      if (showError) showError(t('costs.paymentCreateError'));
                    }
                  } else {
                    if (success) success(t('costs.createSuccess'));
                  }
                } else {
                  if (showError) showError(response?.error || t('common.error'));
                  return;
                }
              }

              setIsModalOpen(false);
            } catch (err) {
              console.error('Error saving cost:', err);
              if (showError) showError(err.message || t('common.error'));
            }
          }}
          onClose={() => {
            setIsModalOpen(false);
          }}
        />
      )}

      {/* Cost Payment Modal */}
      {isPaymentModalOpen && selectedCostForPayment && (
        <CostPaymentModal
          isOpen={isPaymentModalOpen}
          onClose={() => {
            setIsPaymentModalOpen(false);
            setSelectedCostForPayment(null);
            setCostPayments([]);
            setPaymentModalMode('add');
          }}
          cost={selectedCostForPayment}
          mode={paymentModalMode}
          existingPayments={paymentModalMode === 'view' ? costPayments : []}
          onPaymentAdded={handlePaymentAdded}
        />
      )}
    </div>
  );
};

export default CostsPage; 