import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNotification } from '../../contexts/NotificationContext';
import { formatCurrencySync, formatDateSync } from '../../utils/formatters';
import SeasonSelector from '../../components/forms/SeasonSelector';
import { getCurrentHijriYear } from '../../utils/hijriYear';

const DebtsPage = () => {
  const { t } = useTranslation();
  const { success, error: showError } = useNotification();
  
  const [debtsData, setDebtsData] = useState({
    totalDebt: 0,
    totalOutstanding: 0,
    debtsByCategory: {},
    debtsByVendor: {},
    debtAging: {
      current: 0,      // 0-30 days
      days30: 0,       // 30-60 days  
      days60: 0,       // 60-90 days
      days90Plus: 0    // 90+ days overdue
    },
    debtToRevenueRatio: 0,
    criticalDebts: [],
    upcomingPayments: [],
    overdueCosts: [],
    paymentSchedule: [],
    vendorAnalysis: {}
  });
  const [isLoading, setIsLoading] = useState(true);
  const [selectedPriority, setSelectedPriority] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [seasonFilter, setSeasonFilter] = useState({
    start: 'all',
    end: 'all'
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchDebtsData();
  }, [selectedPriority, selectedCategory, seasonFilter, searchTerm]);

  // Clear all filters
  const handleClearFilters = () => {
    setSearchTerm('');
    setSeasonFilter({ start: 'all', end: 'all' });
    setSelectedPriority('all');
    setSelectedCategory('all');
  };

  // Helper function to check if a season falls within the selected range
  const isSeasonInRange = (season) => {
    if (!season) return false;
    
    const { start, end } = seasonFilter;
    
    // If both start and end are 'all', show everything
    if (start === 'all' && end === 'all') return true;
    
    const seasonYear = parseInt(season);
    const startYear = start === 'all' ? -Infinity : parseInt(start);
    const endYear = end === 'all' ? Infinity : parseInt(end);
    
    return seasonYear >= startYear && seasonYear <= endYear;
  };

  const fetchDebtsData = async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      // Fetch all costs with payments
      const costsResponse = await window.api.costs.getAllWithPayments();
      if (!costsResponse.success) {
        throw new Error(costsResponse.error);
      }

      // Fetch all payments for revenue calculation
      const paymentsResponse = await window.api.payments.getAll();
      if (!paymentsResponse.success) {
        throw new Error(paymentsResponse.error);
      }

      const costs = costsResponse.data || [];
      const payments = paymentsResponse.data || [];

      // Apply filtering to costs
      let filteredCosts = costs;
      
      // Apply season filtering to costs (only for trip-related costs)
      if (seasonFilter.start !== 'all' || seasonFilter.end !== 'all') {
        filteredCosts = filteredCosts.filter(cost => 
          !cost.trip_id || isSeasonInRange(cost.trip?.season)
        );
      }

      // Apply search filtering to costs
      if (searchTerm) {
        filteredCosts = filteredCosts.filter(cost => {
          const searchFields = [
            cost.description,
            cost.vendor_supplier,
            cost.category,
            cost.invoice_number,
            cost.trip?.location
          ].filter(Boolean).join(' ').toLowerCase();
          
          return searchFields.includes(searchTerm.toLowerCase()) ||
                 String(cost.id).includes(searchTerm);
        });
      }

      // Apply category filtering to costs
      if (selectedCategory !== 'all') {
        filteredCosts = filteredCosts.filter(cost => cost.category === selectedCategory);
      }

      // Apply filtering to payments for revenue calculation
      let filteredPayments = payments;
      
      // Apply season filtering to payments
      if (seasonFilter.start !== 'all' || seasonFilter.end !== 'all') {
        filteredPayments = filteredPayments.filter(payment => 
          isSeasonInRange(payment.reservation?.trip?.season)
        );
      }

      // Apply search filtering to payments  
      if (searchTerm) {
        filteredPayments = filteredPayments.filter(payment => {
          const searchFields = [
            payment.reservation?.customers?.[0]?.customer?.name,
            payment.reservation?.customers?.[0]?.customer?.surname,
            payment.reservation?.trip?.location,
            payment.payment_method,
            payment.reference_number
          ].filter(Boolean).join(' ').toLowerCase();
          
          return searchFields.includes(searchTerm.toLowerCase()) ||
                 String(payment.id).includes(searchTerm);
        });
      }

      // Calculate total verified revenue for debt-to-revenue ratio (using filtered payments)
      const totalRevenue = filteredPayments
        .filter(payment => payment.verification_status === 'verified')
        .reduce((sum, payment) => sum + payment.amount, 0);

      // Analyze each cost for debt calculation
      let totalDebt = 0;
      let totalOutstanding = 0;
      const debtsByCategory = {};
      const debtsByVendor = {};
      const criticalDebts = [];
      const overdueCosts = [];
      const vendorAnalysis = {};
      
      const debtAging = {
        current: 0,
        days30: 0, 
        days60: 0,
        days90Plus: 0
      };

      const currentDate = new Date();

      filteredCosts.forEach(cost => {
        const totalPaid = cost.payments ? cost.payments.reduce((sum, payment) => sum + payment.amount, 0) : 0;
        const outstanding = cost.amount - totalPaid;
        
        if (outstanding > 0) {
          totalOutstanding += outstanding;
          
          // Calculate days since transaction date
          const transactionDate = new Date(cost.transaction_date);
          const daysSince = Math.floor((currentDate - transactionDate) / (1000 * 60 * 60 * 24));
          
          // Age categorization
          if (daysSince <= 30) {
            debtAging.current += outstanding;
          } else if (daysSince <= 60) {
            debtAging.days30 += outstanding;
          } else if (daysSince <= 90) {
            debtAging.days60 += outstanding;
          } else {
            debtAging.days90Plus += outstanding;
            // Add to overdue costs
            overdueCosts.push({
              ...cost,
              outstanding,
              daysSince,
              urgencyLevel: daysSince > 120 ? 'critical' : 'high'
            });
          }

          // Category breakdown
          debtsByCategory[cost.category] = (debtsByCategory[cost.category] || 0) + outstanding;

          // Vendor breakdown
          const vendor = cost.vendor_supplier || 'Unknown Vendor';
          debtsByVendor[vendor] = (debtsByVendor[vendor] || 0) + outstanding;
          
          // Vendor analysis
          if (!vendorAnalysis[vendor]) {
            vendorAnalysis[vendor] = {
              totalDebt: 0,
              costsCount: 0,
              averageDays: 0,
              riskLevel: 'low'
            };
          }
          vendorAnalysis[vendor].totalDebt += outstanding;
          vendorAnalysis[vendor].costsCount += 1;
          vendorAnalysis[vendor].averageDays = 
            (vendorAnalysis[vendor].averageDays + daysSince) / vendorAnalysis[vendor].costsCount;

          // Critical debts (high amount or very overdue)
          if (outstanding > totalRevenue * 0.05 || daysSince > 90) {
            criticalDebts.push({
              ...cost,
              outstanding,
              daysSince,
              priority: outstanding > totalRevenue * 0.1 ? 'critical' : 'high'
            });
          }
        }

        totalDebt += cost.amount;
      });

      // Sort critical debts by priority and amount
      criticalDebts.sort((a, b) => {
        if (a.priority === 'critical' && b.priority !== 'critical') return -1;
        if (b.priority === 'critical' && a.priority !== 'critical') return 1;
        return b.outstanding - a.outstanding;
      });

      // Calculate vendor risk levels
      Object.keys(vendorAnalysis).forEach(vendor => {
        const analysis = vendorAnalysis[vendor];
        if (analysis.averageDays > 90 || analysis.totalDebt > totalRevenue * 0.1) {
          analysis.riskLevel = 'high';
        } else if (analysis.averageDays > 60 || analysis.totalDebt > totalRevenue * 0.05) {
          analysis.riskLevel = 'medium';
        }
      });

      // Generate upcoming payment schedule (next 30 days priorities)
      const upcomingPayments = criticalDebts
        .filter(debt => debt.priority === 'critical')
        .slice(0, 10)
        .map(debt => ({
          ...debt,
          recommendedDate: new Date(Date.now() + Math.random() * 30 * 24 * 60 * 60 * 1000),
          paymentAmount: Math.min(debt.outstanding, debt.outstanding * 0.5) // Suggest partial payments
        }));

      const debtToRevenueRatio = totalRevenue > 0 ? (totalOutstanding / totalRevenue) * 100 : 0;

      setDebtsData({
        totalDebt,
        totalOutstanding,
        debtsByCategory,
        debtsByVendor,
        debtAging,
        debtToRevenueRatio,
        criticalDebts: criticalDebts.slice(0, 10),
        upcomingPayments,
        overdueCosts: overdueCosts.slice(0, 10),
        paymentSchedule: upcomingPayments,
        vendorAnalysis
      });

    } catch (err) {
      console.error('Error fetching debts data:', err);
      setError(err.message);
      showError(t('debts.fetchError'));
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-96">
        <div className="text-red-500 text-xl mb-4">⚠️</div>
        <div className="text-gray-600 dark:text-gray-400 text-center">
          <p className="text-lg font-medium">{t('debts.errorTitle')}</p>
          <p className="text-sm mt-2">{error}</p>
          <button
            onClick={fetchDebtsData}
            className="mt-4 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
          >
            {t('common.retry')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            {t('debts.title')}
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            {t('debts.subtitle')}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <button
            onClick={handleClearFilters}
            className="px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors flex items-center gap-2"
            disabled={searchTerm === '' && seasonFilter.start === 'all' && seasonFilter.end === 'all' && selectedPriority === 'all' && selectedCategory === 'all'}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
            {t('common.clearFilters')}
          </button>
          <button
            onClick={fetchDebtsData}
            className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            {t('common.refresh')}
          </button>
        </div>
      </div>

      {/* Filter Section */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          {t('common.filters')}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Search Input */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              {t('common.search')}
            </label>
            <div className="relative">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={t('debts.searchPlaceholder')}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-700 dark:text-white"
              />
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
            </div>
          </div>

          {/* Season Range Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              {t('trips.seasonRange')}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <SeasonSelector
                value={seasonFilter.start}
                onChange={(value) => setSeasonFilter({ ...seasonFilter, start: value })}
                placeholder={t('trips.seasonFrom')}
                showAllOption={true}
                className="w-full"
              />
              <SeasonSelector
                value={seasonFilter.end}
                onChange={(value) => setSeasonFilter({ ...seasonFilter, end: value })}
                placeholder={t('trips.seasonTo')}
                showAllOption={true}
                className="w-full"
              />
            </div>
          </div>

          {/* Category Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              {t('debts.category')}
            </label>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-4 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            >
              <option value="all">{t('debts.filters.allCategories')}</option>
              <option value="flights">{t('costs.categories.flights')}</option>
              <option value="hotels">{t('costs.categories.hotels')}</option>
              <option value="transportation">{t('costs.categories.transportation')}</option>
              <option value="rent">{t('costs.categories.rent')}</option>
              <option value="salaries">{t('costs.categories.salaries')}</option>
              <option value="other">{t('costs.categories.other')}</option>
            </select>
          </div>

          {/* Filter Summary */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              {t('debts.filterStatus')}
            </label>
            <div className="flex flex-wrap gap-2">
              {searchTerm && (
                <span className="px-2 py-1 bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300 rounded-full text-xs">
                  {t('common.search')}: "{searchTerm}"
                </span>
              )}
              {(seasonFilter.start !== 'all' || seasonFilter.end !== 'all') && (
                <span className="px-2 py-1 bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300 rounded-full text-xs">
                  {t('trips.season')}: 
                  {seasonFilter.start !== 'all' && seasonFilter.end !== 'all' 
                    ? ` ${seasonFilter.start} هـ - ${seasonFilter.end} هـ`
                    : seasonFilter.start !== 'all' 
                    ? ` ≥ ${seasonFilter.start} هـ`
                    : ` ≤ ${seasonFilter.end} هـ`
                  }
                </span>
              )}
              {selectedCategory !== 'all' && (
                <span className="px-2 py-1 bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300 rounded-full text-xs">
                  {t('debts.category')}: {t(`costs.categories.${selectedCategory}`)}
                </span>
              )}
              {searchTerm === '' && seasonFilter.start === 'all' && seasonFilter.end === 'all' && selectedCategory === 'all' && (
                <span className="px-2 py-1 bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400 rounded-full text-xs">
                  {t('debts.noFiltersApplied')}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Key Debt Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Total Outstanding Debt */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 border-l-4 border-red-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                {t('debts.totalOutstanding')}
              </p>
              <p className="text-2xl font-bold text-red-600 dark:text-red-400">
                {formatCurrencySync(debtsData.totalOutstanding)}
              </p>
            </div>
            <div className="p-3 rounded-full bg-red-100 dark:bg-red-900/30">
              <svg className="w-6 h-6 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
          </div>
        </div>

        {/* Critical Debts Count */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 border-l-4 border-orange-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                {t('debts.criticalDebts')}
              </p>
              <p className="text-2xl font-bold text-orange-600 dark:text-orange-400">
                {debtsData.criticalDebts.length}
              </p>
            </div>
            <div className="p-3 rounded-full bg-orange-100 dark:bg-orange-900/30">
              <svg className="w-6 h-6 text-orange-600 dark:text-orange-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
        </div>

        {/* Debt-to-Revenue Ratio */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 border-l-4 border-purple-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                {t('debts.debtToRevenueRatio')}
              </p>
              <p className={`text-2xl font-bold ${
                debtsData.debtToRevenueRatio > 50 
                  ? 'text-red-600 dark:text-red-400' 
                  : debtsData.debtToRevenueRatio > 25
                  ? 'text-yellow-600 dark:text-yellow-400'
                  : 'text-green-600 dark:text-green-400'
              }`}>
                {debtsData.debtToRevenueRatio.toFixed(1)}%
              </p>
            </div>
            <div className="p-3 rounded-full bg-purple-100 dark:bg-purple-900/30">
              <svg className="w-6 h-6 text-purple-600 dark:text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
          </div>
        </div>

        {/* Overdue Costs */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 border-l-4 border-red-600">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                {t('debts.overdueCosts')}
              </p>
              <p className="text-2xl font-bold text-red-700 dark:text-red-300">
                {debtsData.overdueCosts.length}
              </p>
            </div>
            <div className="p-3 rounded-full bg-red-100 dark:bg-red-900/30">
              <svg className="w-6 h-6 text-red-700 dark:text-red-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Debt Aging Analysis */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          {t('debts.debtAging.title')}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium text-green-700 dark:text-green-300">
                {t('debts.debtAging.current')}
              </span>
              <span className="text-sm font-bold text-green-700 dark:text-green-300">
                {formatCurrencySync(debtsData.debtAging.current)}
              </span>
            </div>
            <p className="text-xs text-green-600 dark:text-green-400">
              {t('debts.debtAging.currentDesc')}
            </p>
          </div>
          
          <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium text-yellow-700 dark:text-yellow-300">
                {t('debts.debtAging.days30')}
              </span>
              <span className="text-sm font-bold text-yellow-700 dark:text-yellow-300">
                {formatCurrencySync(debtsData.debtAging.days30)}
              </span>
            </div>
            <p className="text-xs text-yellow-600 dark:text-yellow-400">
              {t('debts.debtAging.days30Desc')}
            </p>
          </div>
          
          <div className="p-4 bg-orange-50 dark:bg-orange-900/20 rounded-lg">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium text-orange-700 dark:text-orange-300">
                {t('debts.debtAging.days60')}
              </span>
              <span className="text-sm font-bold text-orange-700 dark:text-orange-300">
                {formatCurrencySync(debtsData.debtAging.days60)}
              </span>
            </div>
            <p className="text-xs text-orange-600 dark:text-orange-400">
              {t('debts.debtAging.days60Desc')}
            </p>
          </div>
          
          <div className="p-4 bg-red-50 dark:bg-red-900/20 rounded-lg">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium text-red-700 dark:text-red-300">
                {t('debts.debtAging.days90Plus')}
              </span>
              <span className="text-sm font-bold text-red-700 dark:text-red-300">
                {formatCurrencySync(debtsData.debtAging.days90Plus)}
              </span>
            </div>
            <p className="text-xs text-red-600 dark:text-red-400">
              {t('debts.debtAging.days90PlusDesc')}
            </p>
          </div>
        </div>
      </div>

      {/* Critical Debts & Payment Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Critical Debts */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            {t('debts.criticalDebtsList')}
          </h3>
          <div className="space-y-3">
            {debtsData.criticalDebts.length > 0 ? (
              debtsData.criticalDebts.map((debt) => (
                <div key={debt.id} className={`p-4 rounded-lg border-l-4 ${
                  debt.priority === 'critical' 
                    ? 'bg-red-50 dark:bg-red-900/20 border-red-500' 
                    : 'bg-orange-50 dark:bg-orange-900/20 border-orange-500'
                }`}>
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <p className="font-medium text-gray-900 dark:text-white">
                        {debt.vendor_supplier || t('debts.unknownVendor')}
                      </p>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        {t(`costs.categories.${debt.category}`)} • {debt.daysSince} {t('debts.daysOverdue')}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className={`font-bold ${
                        debt.priority === 'critical'
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-orange-600 dark:text-orange-400'
                      }`}>
                        {formatCurrencySync(debt.outstanding)}
                      </span>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {t('debts.outstanding')}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                      debt.priority === 'critical'
                        ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
                        : 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300'
                    }`}>
                      {t(`debts.priority.${debt.priority}`)}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center text-gray-500 dark:text-gray-400 py-8">
                {t('debts.noCriticalDebts')}
              </div>
            )}
          </div>
        </div>

        {/* Debt by Category */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            {t('debts.debtsByCategory')}
          </h3>
          <div className="space-y-3">
            {Object.entries(debtsData.debtsByCategory)
              .sort(([,a], [,b]) => b - a)
              .map(([category, amount]) => (
              <div key={category} className="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                <div className="flex items-center gap-3">
                  <span className="text-lg">
                    {category === 'flights' ? '✈️' : 
                     category === 'hotels' ? '🏨' : 
                     category === 'transportation' ? '🚗' : 
                     category === 'rent' ? '🏢' : 
                     category === 'salaries' ? '👥' : 
                     category === 'electricity' ? '⚡' : 
                     category === 'telephone' ? '📞' : '📋'}
                  </span>
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    {t(`costs.categories.${category}`)}
                  </span>
                </div>
                <span className="text-sm font-bold text-red-600 dark:text-red-400">
                  {formatCurrencySync(amount)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Vendor Risk Analysis */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          {t('debts.vendorRiskAnalysis')}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Object.entries(debtsData.vendorAnalysis)
            .sort(([,a], [,b]) => b.totalDebt - a.totalDebt)
            .slice(0, 6)
            .map(([vendor, analysis]) => (
            <div key={vendor} className={`p-4 rounded-lg border ${
              analysis.riskLevel === 'high' 
                ? 'border-red-300 bg-red-50 dark:bg-red-900/20 dark:border-red-600' 
                : analysis.riskLevel === 'medium'
                ? 'border-yellow-300 bg-yellow-50 dark:bg-yellow-900/20 dark:border-yellow-600'
                : 'border-green-300 bg-green-50 dark:bg-green-900/20 dark:border-green-600'
            }`}>
              <div className="flex justify-between items-start mb-2">
                <h4 className="font-medium text-gray-900 dark:text-white truncate">
                  {vendor}
                </h4>
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                  analysis.riskLevel === 'high'
                    ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
                    : analysis.riskLevel === 'medium'
                    ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300'
                    : 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
                }`}>
                  {t(`debts.riskLevel.${analysis.riskLevel}`)}
                </span>
              </div>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">{t('debts.totalDebt')}:</span>
                  <span className="font-medium text-gray-900 dark:text-white">
                    {formatCurrencySync(analysis.totalDebt)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">{t('debts.costsCount')}:</span>
                  <span className="font-medium text-gray-900 dark:text-white">
                    {analysis.costsCount}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">{t('debts.avgDays')}:</span>
                  <span className="font-medium text-gray-900 dark:text-white">
                    {Math.round(analysis.averageDays)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Debt Management Recommendations */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          {t('debts.recommendations.title')}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="text-center">
            <div className="text-3xl mb-2">⚠️</div>
            <h4 className="font-medium text-gray-900 dark:text-white">
              {t('debts.recommendations.prioritization')}
            </h4>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              {t('debts.recommendations.prioritizationDesc')}
            </p>
          </div>
          <div className="text-center">
            <div className="text-3xl mb-2">📞</div>
            <h4 className="font-medium text-gray-900 dark:text-white">
              {t('debts.recommendations.communication')}
            </h4>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              {t('debts.recommendations.communicationDesc')}
            </p>
          </div>
          <div className="text-center">
            <div className="text-3xl mb-2">📅</div>
            <h4 className="font-medium text-gray-900 dark:text-white">
              {t('debts.recommendations.scheduling')}
            </h4>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              {t('debts.recommendations.schedulingDesc')}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DebtsPage; 