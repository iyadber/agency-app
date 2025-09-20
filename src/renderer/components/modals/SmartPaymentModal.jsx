import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNotification } from '../../contexts/NotificationContext';
import { getHijriYearOptions, getCurrentHijriYear } from '../../utils/hijriYear';

const SmartPaymentModal = ({ isOpen, onClose, costs, onPaymentsCreated }) => {
  const { t, i18n } = useTranslation();
  const { success, error: showError } = useNotification();
  const [isRTL, setIsRTL] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const [isProcessing, setIsProcessing] = useState(false);

  // Filtering state
  const [filters, setFilters] = useState({
    categories: [],
    paymentStatuses: ['pending', 'partial', 'overdue'],
    amount: '',
    dueDateRange: { start: '', end: '' },
    hijriDateRange: { start: '', end: '' },
    vendorSearch: '',
    priorities: ['high', 'medium', 'low']
  });

  // Budget and distribution state
  const [budget, setBudget] = useState('');
  const [distributionStrategy, setDistributionStrategy] = useState('smart');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [notes, setNotes] = useState('');

  // Calculated data
  const [filteredCosts, setFilteredCosts] = useState([]);
  const [distribution, setDistribution] = useState([]);
  const [distributionSummary, setDistributionSummary] = useState({});

  // Check if current language is RTL
  useEffect(() => {
    setIsRTL(i18n.language === 'ar');
  }, [i18n.language]);

  // Available categories
  const categories = [
    { value: 'flights', label: t('costs.categories.flights'), icon: '✈️', priority: 'high' },
    { value: 'hotels', label: t('costs.categories.hotels'), icon: '🏨', priority: 'high' },
    { value: 'transportation', label: t('costs.categories.transportation'), icon: '🚗', priority: 'medium' },
    { value: 'rent', label: t('costs.categories.rent'), icon: '🏢', priority: 'high' },
    { value: 'salaries', label: t('costs.categories.salaries'), icon: '👥', priority: 'high' },
    { value: 'electricity', label: t('costs.categories.electricity'), icon: '⚡', priority: 'medium' },
    { value: 'telephone', label: t('costs.categories.telephone'), icon: '📞', priority: 'low' },
    { value: 'other', label: t('costs.categories.other'), icon: '📋', priority: 'medium' }
  ];

  // Distribution strategies
  const strategies = [
    { 
      value: 'smart', 
      label: t('smartPayment.strategies.smart'), 
      description: t('smartPayment.strategies.smartDesc'),
      icon: '🧠'
    },
    { 
      value: 'priority', 
      label: t('smartPayment.strategies.priority'), 
      description: t('smartPayment.strategies.priorityDesc'),
      icon: '⚡'
    },
    { 
      value: 'proportional', 
      label: t('smartPayment.strategies.proportional'), 
      description: t('smartPayment.strategies.proportionalDesc'),
      icon: '📊'
    },
    { 
      value: 'smallest_first', 
      label: t('smartPayment.strategies.smallestFirst'), 
      description: t('smartPayment.strategies.smallestFirstDesc'),
      icon: '🎯'
    },
    { 
      value: 'due_date', 
      label: t('smartPayment.strategies.dueDate'), 
      description: t('smartPayment.strategies.dueDateDesc'),
      icon: '📅'
    }
  ];

  // Reset modal state when opened
  useEffect(() => {
    if (isOpen) {
      setCurrentStep(1);
      setFilters({
        categories: [],
        paymentStatuses: ['pending', 'partial', 'overdue'],
        amount: '',
        dueDateRange: { start: '', end: '' },
        hijriDateRange: { start: '', end: '' },
        vendorSearch: '',
        priorities: ['high', 'medium', 'low']
      });
      setBudget('');
      setDistributionStrategy('smart');
      setPaymentMethod('cash');
      setNotes('');
      setDistribution([]);
      setDistributionSummary({});
    }
  }, [isOpen]);

  // Filter costs based on criteria
  useEffect(() => {
    if (!costs) {
      setFilteredCosts([]);
      return;
    }

    let filtered = costs.filter(cost => {
      // Calculate remaining balance
      const totalPaid = cost.payments ? cost.payments.reduce((sum, payment) => sum + payment.amount, 0) : 0;
      const remainingBalance = cost.amount - totalPaid;

      // Only include costs with remaining balance
      if (remainingBalance <= 0) return false;

      // Category filter
      if (filters.categories.length > 0 && !filters.categories.includes(cost.category)) {
        return false;
      }

      // Payment status filter
      if (filters.paymentStatuses.length > 0) {
        let costStatus = 'pending';
        if (totalPaid > 0) costStatus = 'partial';
        if (cost.next_due_date && new Date(cost.next_due_date) < new Date() && totalPaid === 0) {
          costStatus = 'overdue';
        }
        if (!filters.paymentStatuses.includes(costStatus)) {
          return false;
        }
      }

      // Amount filter (minimum amount)
      if (filters.amount && remainingBalance < parseFloat(filters.amount)) {
        return false;
      }

      // Due date range filter
      if (filters.dueDateRange.start && cost.next_due_date) {
        if (new Date(cost.next_due_date) < new Date(filters.dueDateRange.start)) {
          return false;
        }
      }
      if (filters.dueDateRange.end && cost.next_due_date) {
        if (new Date(cost.next_due_date) > new Date(filters.dueDateRange.end)) {
          return false;
        }
      }

      // Hijri date range filter (for transaction date)
      if (filters.hijriDateRange.start && cost.transaction_date) {
        try {
          // Convert Hijri to Gregorian for comparison
          const hijriStartYear = parseInt(filters.hijriDateRange.start);
          const gregorianStartYear = 2025 + (hijriStartYear - 1447); // Simple conversion
          const startDate = new Date(gregorianStartYear, 0, 1); // Start of that year
          if (new Date(cost.transaction_date) < startDate) {
            return false;
          }
        } catch (e) {
          // If conversion fails, ignore this filter
        }
      }
      if (filters.hijriDateRange.end && cost.transaction_date) {
        try {
          // Convert Hijri to Gregorian for comparison
          const hijriEndYear = parseInt(filters.hijriDateRange.end);
          const gregorianEndYear = 2025 + (hijriEndYear - 1447); // Simple conversion
          const endDate = new Date(gregorianEndYear, 11, 31); // End of that year
          if (new Date(cost.transaction_date) > endDate) {
            return false;
          }
        } catch (e) {
          // If conversion fails, ignore this filter
        }
      }

      // Vendor search filter (similarity matching)
      if (filters.vendorSearch && cost.vendor_supplier) {
        const searchTerm = filters.vendorSearch.toLowerCase();
        const vendorName = cost.vendor_supplier.toLowerCase();
        if (!vendorName.includes(searchTerm)) {
          return false;
        }
      }

      return true;
    });

    // Add priority and remaining balance calculations
    filtered = filtered.map(cost => {
      const totalPaid = cost.payments ? cost.payments.reduce((sum, payment) => sum + payment.amount, 0) : 0;
      const remainingBalance = cost.amount - totalPaid;
      const categoryInfo = categories.find(cat => cat.value === cost.category);
      const priority = categoryInfo ? categoryInfo.priority : 'medium';

      return {
        ...cost,
        remainingBalance,
        priority,
        daysPastDue: cost.next_due_date ? Math.max(0, Math.ceil((new Date() - new Date(cost.next_due_date)) / (1000 * 60 * 60 * 24))) : 0
      };
    });

    setFilteredCosts(filtered);
  }, [costs, filters]);

  // Calculate smart distribution when budget or strategy changes
  useEffect(() => {
    if (budget && filteredCosts.length > 0) {
      const budgetAmount = parseFloat(budget);
      if (budgetAmount > 0) {
        const newDistribution = calculateDistribution(filteredCosts, budgetAmount, distributionStrategy);
        setDistribution(newDistribution);
        
        // Calculate summary
        const summary = {
          totalBudget: budgetAmount,
          allocatedAmount: newDistribution.reduce((sum, item) => sum + item.paymentAmount, 0),
          costsToPayCompletely: newDistribution.filter(item => item.paymentAmount >= item.remainingBalance).length,
          costsToPayPartially: newDistribution.filter(item => item.paymentAmount > 0 && item.paymentAmount < item.remainingBalance).length,
          totalCosts: newDistribution.filter(item => item.paymentAmount > 0).length
        };
        summary.remainingBudget = summary.totalBudget - summary.allocatedAmount;
        setDistributionSummary(summary);
      }
    }
  }, [budget, filteredCosts, distributionStrategy]);

  // Smart distribution algorithm
  const calculateDistribution = (costs, budgetAmount, strategy) => {
    let sortedCosts = [...costs];
    let remainingBudget = budgetAmount;
    
    // Sort costs based on strategy
    switch (strategy) {
      case 'smart':
        // Smart algorithm: prioritize by urgency score (due date + priority + amount)
        sortedCosts.sort((a, b) => {
          const urgencyA = calculateUrgencyScore(a);
          const urgencyB = calculateUrgencyScore(b);
          return urgencyB - urgencyA;
        });
        break;
      
      case 'priority':
        // Priority first: high -> medium -> low
        const priorityOrder = { high: 3, medium: 2, low: 1 };
        sortedCosts.sort((a, b) => {
          const priorityDiff = priorityOrder[b.priority] - priorityOrder[a.priority];
          if (priorityDiff !== 0) return priorityDiff;
          return a.remainingBalance - b.remainingBalance; // smaller amounts first within same priority
        });
        break;
      
      case 'proportional':
        // Proportional: distribute based on remaining balance ratio
        const totalRemaining = costs.reduce((sum, cost) => sum + cost.remainingBalance, 0);
        return costs.map(cost => {
          const proportion = cost.remainingBalance / totalRemaining;
          const paymentAmount = Math.min(proportion * budgetAmount, cost.remainingBalance);
          return {
            ...cost,
            paymentAmount: Math.round(paymentAmount * 100) / 100
          };
        });
      
      case 'smallest_first':
        // Pay smallest amounts first to clear more costs
        sortedCosts.sort((a, b) => a.remainingBalance - b.remainingBalance);
        break;
      
      case 'due_date':
        // Prioritize by due date (overdue first, then by proximity)
        sortedCosts.sort((a, b) => {
          if (a.daysPastDue !== b.daysPastDue) {
            return b.daysPastDue - a.daysPastDue; // overdue first
          }
          if (a.next_due_date && b.next_due_date) {
            return new Date(a.next_due_date) - new Date(b.next_due_date);
          }
          return a.remainingBalance - b.remainingBalance;
        });
        break;
    }

    // Distribute budget (except for proportional which is already calculated)
    if (strategy !== 'proportional') {
      return sortedCosts.map(cost => {
        if (remainingBudget <= 0) {
          return { ...cost, paymentAmount: 0 };
        }
        
        const paymentAmount = Math.min(remainingBudget, cost.remainingBalance);
        remainingBudget -= paymentAmount;
        
        return {
          ...cost,
          paymentAmount: Math.round(paymentAmount * 100) / 100
        };
      });
    }

    return sortedCosts;
  };

  // Calculate urgency score for smart algorithm
  const calculateUrgencyScore = (cost) => {
    let score = 0;
    
    // Priority weight (30%)
    const priorityWeight = { high: 30, medium: 20, low: 10 };
    score += priorityWeight[cost.priority] || 20;
    
    // Due date weight (40%)
    if (cost.daysPastDue > 0) {
      score += Math.min(40, cost.daysPastDue * 2); // max 40 points for overdue
    } else if (cost.next_due_date) {
      const daysUntilDue = Math.ceil((new Date(cost.next_due_date) - new Date()) / (1000 * 60 * 60 * 24));
      if (daysUntilDue <= 7) score += 30; // due within a week
      else if (daysUntilDue <= 30) score += 20; // due within a month
      else score += 10;
    }
    
    // Amount weight (30%) - smaller amounts get higher priority for completion
    const maxAmount = Math.max(...filteredCosts.map(c => c.remainingBalance));
    const amountScore = 30 * (1 - (cost.remainingBalance / maxAmount));
    score += amountScore;
    
    return score;
  };

  // Handle filter changes
  const handleFilterChange = (filterType, value) => {
    setFilters(prev => ({
      ...prev,
      [filterType]: value
    }));
  };

  // Toggle array filter items
  const toggleArrayFilter = (filterType, value) => {
    setFilters(prev => ({
      ...prev,
      [filterType]: prev[filterType].includes(value)
        ? prev[filterType].filter(item => item !== value)
        : [...prev[filterType], value]
    }));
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
    return categories.find(cat => cat.value === category) || 
           { label: category, icon: '📋', priority: 'medium' };
  };

  // Handle payment processing
  const handleProcessPayments = async () => {
    try {
      setIsProcessing(true);
      
      // Filter out zero amounts and create payment data
      const paymentsToCreate = distribution
        .filter(item => item.paymentAmount > 0)
        .map(item => ({
          cost_id: item.id,
          amount: item.paymentAmount,
          payment_method: paymentMethod,
          reference_number: `SMART-PAY-${Date.now()}`,
          notes: notes || `Smart payment - ${strategies.find(s => s.value === distributionStrategy)?.label}`
        }));

      if (paymentsToCreate.length === 0) {
        showError(t('smartPayment.errors.noPaymentsToProcess'));
        return;
      }

      // Create all payments
      const results = await Promise.all(
        paymentsToCreate.map(payment => window.api.costPayments.create(payment))
      );

      const successCount = results.filter(result => result.success).length;
      const failureCount = results.length - successCount;

      if (successCount > 0) {
        success(t('smartPayment.success.paymentsCreated', { 
          count: successCount, 
          amount: formatCurrency(distributionSummary.allocatedAmount) 
        }));
        
        if (onPaymentsCreated) {
          onPaymentsCreated();
        }
        
        onClose();
      }

      if (failureCount > 0) {
        showError(t('smartPayment.errors.somePaymentsFailed', { count: failureCount }));
      }

    } catch (error) {
      console.error('Error processing smart payments:', error);
      showError(error.message || t('common.error'));
    } finally {
      setIsProcessing(false);
    }
  };



  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center" 
      aria-labelledby="smart-payment-modal" 
      role="dialog" 
      aria-modal="true"
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      <div className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity" onClick={onClose}></div>

      {/* Modal container */}
      <div className="relative z-10 w-full max-w-6xl mx-4 my-8">
        <div className="transform overflow-hidden rounded-xl bg-white dark:bg-gray-800 text-left shadow-xl transition-all">
          
          {/* Header */}
          <div className="bg-gradient-to-r from-purple-600 to-indigo-600 dark:from-purple-700 dark:to-indigo-700 px-6 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="bg-white bg-opacity-20 rounded-full p-2">
                  <svg className="h-6 w-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white">
                    {t('smartPayment.title')}
                  </h3>
                  <p className="text-purple-100 text-sm">
                    {t('smartPayment.subtitle')}
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="rounded-full bg-white bg-opacity-20 hover:bg-opacity-30 p-2 transition-colors"
              >
                <svg className="h-5 w-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Progress Steps */}
            <div className="mt-4 flex items-center space-x-4">
              {[1, 2, 3].map((step) => (
                <div key={step} className="flex items-center">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                    currentStep >= step 
                      ? 'bg-white text-purple-600' 
                      : 'bg-purple-500 text-purple-200'
                  }`}>
                    {step}
                  </div>
                  {step < 3 && (
                    <div className={`w-12 h-0.5 ${
                      currentStep > step ? 'bg-white' : 'bg-purple-500'
                    }`}></div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Content */}
          <div className="max-h-[70vh] overflow-y-auto">
            
            {/* Step 1: Filtering */}
            {currentStep === 1 && (
              <div className="p-6">
                <div className="mb-6">
                  <h4 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                    {t('smartPayment.step1.title')}
                  </h4>
                  <p className="text-gray-600 dark:text-gray-400">
                    {t('smartPayment.step1.description')}
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Categories Filter */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                      {t('smartPayment.filters.categories')}
                    </label>
                    <div className="space-y-2 max-h-48 overflow-y-auto border border-gray-200 dark:border-gray-600 rounded-lg p-3">
                      <label className="flex items-center">
                        <input
                          type="checkbox"
                          checked={filters.categories.length === 0}
                          onChange={() => setFilters(prev => ({ ...prev, categories: [] }))}
                          className="h-4 w-4 text-purple-600 border-gray-300 rounded focus:ring-purple-500"
                        />
                        <span className="ml-3 text-sm text-gray-700 dark:text-gray-300">
                          {t('smartPayment.filters.allCategories')}
                        </span>
                      </label>
                      {categories.map(category => (
                        <label key={category.value} className="flex items-center">
                          <input
                            type="checkbox"
                            checked={filters.categories.includes(category.value)}
                            onChange={() => toggleArrayFilter('categories', category.value)}
                            className="h-4 w-4 text-purple-600 border-gray-300 rounded focus:ring-purple-500"
                          />
                          <span className="ml-3 text-sm text-gray-700 dark:text-gray-300 flex items-center">
                            <span className="mr-2">{category.icon}</span>
                            {category.label}
                            <span className={`ml-2 px-1.5 py-0.5 text-xs rounded-full ${
                              category.priority === 'high' ? 'bg-red-100 text-red-800' :
                              category.priority === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                              'bg-green-100 text-green-800'
                            }`}>
                              {t(`smartPayment.priority.${category.priority}`)}
                            </span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Payment Status Filter */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                      {t('smartPayment.filters.paymentStatus')}
                    </label>
                    <div className="space-y-2">
                      {['pending', 'partial', 'overdue'].map(status => (
                        <label key={status} className="flex items-center">
                          <input
                            type="checkbox"
                            checked={filters.paymentStatuses.includes(status)}
                            onChange={() => toggleArrayFilter('paymentStatuses', status)}
                            className="h-4 w-4 text-purple-600 border-gray-300 rounded focus:ring-purple-500"
                          />
                          <span className="ml-3 text-sm text-gray-700 dark:text-gray-300">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                              status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                              status === 'partial' ? 'bg-blue-100 text-blue-800' :
                              'bg-red-100 text-red-800'
                            }`}>
                              {t(`smartPayment.status.${status}`)}
                            </span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Minimum Amount */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                      {t('smartPayment.filters.minimumAmount')}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder={t('smartPayment.filters.minAmountPlaceholder')}
                      value={filters.amount}
                      onChange={(e) => handleFilterChange('amount', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-purple-500 dark:bg-gray-700 dark:text-white"
                    />
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      {t('smartPayment.filters.minimumAmountHelper')}
                    </p>
                  </div>

                  {/* Due Date Range */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                      {t('smartPayment.filters.dueDateRange')}
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <input
                        type="date"
                        value={filters.dueDateRange.start}
                        onChange={(e) => handleFilterChange('dueDateRange', { ...filters.dueDateRange, start: e.target.value })}
                        className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-purple-500 dark:bg-gray-700 dark:text-white"
                      />
                      <input
                        type="date"
                        value={filters.dueDateRange.end}
                        onChange={(e) => handleFilterChange('dueDateRange', { ...filters.dueDateRange, end: e.target.value })}
                        className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-purple-500 dark:bg-gray-700 dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Hijri Date Range */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                      {t('smartPayment.filters.hijriDateRange')}
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <select
                        value={filters.hijriDateRange.start}
                        onChange={(e) => handleFilterChange('hijriDateRange', { ...filters.hijriDateRange, start: e.target.value })}
                        className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-purple-500 dark:bg-gray-700 dark:text-white"
                      >
                        <option value="">{t('smartPayment.filters.selectStartYear')}</option>
                        {getHijriYearOptions().map(year => (
                          <option key={year.value} value={year.value}>
                            {year.label}
                          </option>
                        ))}
                      </select>
                      <select
                        value={filters.hijriDateRange.end}
                        onChange={(e) => handleFilterChange('hijriDateRange', { ...filters.hijriDateRange, end: e.target.value })}
                        className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-purple-500 dark:bg-gray-700 dark:text-white"
                      >
                        <option value="">{t('smartPayment.filters.selectEndYear')}</option>
                        {getHijriYearOptions().map(year => (
                          <option key={year.value} value={year.value}>
                            {year.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      {t('smartPayment.filters.hijriDateHelper')}
                    </p>
                  </div>

                  {/* Vendor/Supplier Search */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                      {t('smartPayment.filters.vendorSearch')}
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        placeholder={t('smartPayment.filters.vendorSearchPlaceholder')}
                        value={filters.vendorSearch}
                        onChange={(e) => handleFilterChange('vendorSearch', e.target.value)}
                        className="w-full px-3 py-2 pl-10 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-purple-500 dark:bg-gray-700 dark:text-white"
                      />
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                      </div>
                    </div>
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      {t('smartPayment.filters.vendorSearchHelper')}
                    </p>
                  </div>
                </div>

                {/* Filtered Results Summary */}
                <div className="mt-6 bg-purple-50 dark:bg-purple-900/20 rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h5 className="font-medium text-purple-900 dark:text-purple-300">
                        {t('smartPayment.filteredResults')}
                      </h5>
                      <p className="text-sm text-purple-700 dark:text-purple-400">
                        {filteredCosts.length} {t('smartPayment.costsFound')} • {formatCurrency(filteredCosts.reduce((sum, cost) => sum + cost.remainingBalance, 0))} {t('smartPayment.totalOutstanding')}
                      </p>
                    </div>
                    <button
                      onClick={() => setCurrentStep(2)}
                      disabled={false}
                      className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      {t('smartPayment.nextStep')} {filteredCosts.length > 0 && `(${filteredCosts.length})`}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Step 2: Budget & Strategy */}
            {currentStep === 2 && (
              <div className="p-6">
                <div className="mb-6">
                  <h4 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                    {t('smartPayment.step2.title')}
                  </h4>
                  <p className="text-gray-600 dark:text-gray-400">
                    {t('smartPayment.step2.description')}
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Budget Input */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                      {t('smartPayment.budget.title')}
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={budget}
                        onChange={(e) => setBudget(e.target.value)}
                        placeholder={t('smartPayment.budget.placeholder')}
                        className="w-full px-4 py-3 text-lg border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 dark:bg-gray-700 dark:text-white"
                      />
                      <div className="absolute right-3 top-3 text-gray-500 dark:text-gray-400">
                        DZD
                      </div>
                    </div>
                    <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
                      {t('smartPayment.budget.helper')}
                    </p>
                  </div>

                  {/* Distribution Strategy */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                      {t('smartPayment.strategy.title')}
                    </label>
                    <div className="space-y-3">
                      {strategies.map(strategy => (
                        <label key={strategy.value} className="flex items-start cursor-pointer">
                          <input
                            type="radio"
                            name="distributionStrategy"
                            value={strategy.value}
                            checked={distributionStrategy === strategy.value}
                            onChange={(e) => setDistributionStrategy(e.target.value)}
                            className="mt-1 h-4 w-4 text-purple-600 border-gray-300 focus:ring-purple-500"
                          />
                          <div className="ml-3">
                            <div className="flex items-center">
                              <span className="text-lg mr-2">{strategy.icon}</span>
                              <span className="text-sm font-medium text-gray-900 dark:text-white">
                                {strategy.label}
                              </span>
                            </div>
                            <p className="text-xs text-gray-600 dark:text-gray-400">
                              {strategy.description}
                            </p>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Payment Settings */}
                <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      {t('smartPayment.paymentMethod')}
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 dark:bg-gray-700 dark:text-white"
                    >
                      <option value="cash">{t('costs.modal.cash')}</option>
                      <option value="bank_transfer">{t('costs.modal.bankTransfer')}</option>
                      <option value="check">{t('costs.modal.check')}</option>
                      <option value="credit">{t('costs.modal.credit')}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      {t('smartPayment.notes')}
                    </label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder={t('smartPayment.notesPlaceholder')}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 dark:bg-gray-700 dark:text-white"
                    />
                  </div>
                </div>

                {/* Navigation */}
                <div className="mt-6 flex justify-between">
                  <button
                    onClick={() => setCurrentStep(1)}
                    className="px-4 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                  >
                    {t('smartPayment.previousStep')}
                  </button>
                  <button
                    onClick={() => setCurrentStep(3)}
                    disabled={!budget || parseFloat(budget) <= 0}
                    className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {t('smartPayment.nextStep')}
                  </button>
                </div>
              </div>
            )}

            {/* Step 3: Review & Confirm */}
            {currentStep === 3 && (
              <div className="p-6">
                <div className="mb-6">
                  <h4 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                    {t('smartPayment.step3.title')}
                  </h4>
                  <p className="text-gray-600 dark:text-gray-400">
                    {t('smartPayment.step3.description')}
                  </p>
                </div>

                {/* Distribution Summary */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                  <div className="bg-purple-50 dark:bg-purple-900/20 rounded-lg p-4 text-center">
                    <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                      {formatCurrency(distributionSummary.totalBudget)}
                    </div>
                    <div className="text-sm text-purple-700 dark:text-purple-300">
                      {t('smartPayment.summary.totalBudget')}
                    </div>
                  </div>
                  <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4 text-center">
                    <div className="text-2xl font-bold text-green-600 dark:text-green-400">
                      {formatCurrency(distributionSummary.allocatedAmount)}
                    </div>
                    <div className="text-sm text-green-700 dark:text-green-300">
                      {t('smartPayment.summary.allocated')}
                    </div>
                  </div>
                  <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4 text-center">
                    <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                      {distributionSummary.totalCosts}
                    </div>
                    <div className="text-sm text-blue-700 dark:text-blue-300">
                      {t('smartPayment.summary.costsAffected')}
                    </div>
                  </div>
                  <div className="bg-orange-50 dark:bg-orange-900/20 rounded-lg p-4 text-center">
                    <div className="text-2xl font-bold text-orange-600 dark:text-orange-400">
                      {distributionSummary.costsToPayCompletely}
                    </div>
                    <div className="text-sm text-orange-700 dark:text-orange-300">
                      {t('smartPayment.summary.fullyPaid')}
                    </div>
                  </div>
                </div>

                {/* Distribution Details */}
                <div className="max-h-96 overflow-y-auto border border-gray-200 dark:border-gray-600 rounded-lg">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 dark:bg-gray-700 sticky top-0">
                      <tr>
                        <th className="px-4 py-3 text-left font-medium text-gray-900 dark:text-white">
                          {t('smartPayment.table.cost')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-gray-900 dark:text-white">
                          {t('smartPayment.table.remaining')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-gray-900 dark:text-white">
                          {t('smartPayment.table.payment')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-gray-900 dark:text-white">
                          {t('smartPayment.table.status')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                      {distribution.filter(item => item.paymentAmount > 0).map((item) => {
                        const categoryInfo = getCategoryInfo(item.category);
                        const isFullPayment = item.paymentAmount >= item.remainingBalance;
                        
                        return (
                          <tr key={item.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                            <td className="px-4 py-3">
                              <div className="flex items-center">
                                <span className="text-lg mr-2">{categoryInfo.icon}</span>
                                <div>
                                  <div className="font-medium text-gray-900 dark:text-white">
                                    {item.description || `Cost #${item.id}`}
                                  </div>
                                  <div className="text-xs text-gray-500 dark:text-gray-400">
                                    {categoryInfo.label} • {item.vendor_supplier || '-'}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">
                              {formatCurrency(item.remainingBalance)}
                            </td>
                            <td className="px-4 py-3 font-bold text-purple-600 dark:text-purple-400">
                              {formatCurrency(item.paymentAmount)}
                            </td>
                            <td className="px-4 py-3">
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                isFullPayment 
                                  ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                                  : 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400'
                              }`}>
                                {isFullPayment ? t('smartPayment.status.fullPayment') : t('smartPayment.status.partialPayment')}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Navigation */}
                <div className="mt-6 flex justify-between">
                  <button
                    onClick={() => setCurrentStep(2)}
                    className="px-4 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                  >
                    {t('smartPayment.previousStep')}
                  </button>
                  <button
                    onClick={handleProcessPayments}
                    disabled={isProcessing || distribution.filter(item => item.paymentAmount > 0).length === 0}
                    className="px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center"
                  >
                    {isProcessing ? (
                      <>
                        <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        {t('smartPayment.processing')}
                      </>
                    ) : (
                      <>
                        <svg className="h-5 w-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                        {t('smartPayment.confirmPayments')}
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SmartPaymentModal; 