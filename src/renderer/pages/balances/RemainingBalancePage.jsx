import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNotification } from '../../contexts/NotificationContext';
import { formatCurrencySync, formatDateSync } from '../../utils/formatters';
import { computeRemainingBalance, calculateTotalPaidUpToDate } from '../../utils/payments';
import SeasonSelector from '../../components/forms/SeasonSelector';
import { getCurrentHijriYear } from '../../utils/hijriYear';

const RemainingBalancePage = () => {
  const { t } = useTranslation();
  const { success, error: showError } = useNotification();
  
  const [balanceData, setBalanceData] = useState({
    totalOutstanding: 0,
    pendingCount: 0,
    partialCount: 0,
    completedCount: 0,
    reservations: [],
    customerBalances: {},
    tripBalances: {},
    averageBalance: 0,
    largestBalance: 0
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [seasonFilter, setSeasonFilter] = useState({
    start: 'all',
    end: 'all'
  });
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchBalanceData();
  }, []);

  const fetchBalanceData = async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      const reservationsResponse = await window.api.reservations.getAllWithPaymentDetails();
      if (!reservationsResponse.success) {
        throw new Error(reservationsResponse.error);
      }

      const reservations = reservationsResponse.data || [];
      
      let totalOutstanding = 0;
      let pendingCount = 0;
      let partialCount = 0;
      const reservationsWithBalance = [];

      reservations.forEach(reservation => {
        // Compute total paid up to today to avoid including future-dated payments
        const totalPaid = calculateTotalPaidUpToDate(reservation, new Date().toISOString());

        // Compute remaining balance as-of today
        const remainingBalance = computeRemainingBalance(reservation, new Date().toISOString());
        
        if (remainingBalance > 0.01) {
          totalOutstanding += remainingBalance;
          
          if (totalPaid === 0) {
            pendingCount++;
          } else if (remainingBalance > 0) {
            partialCount++;
          }
          
          const customerNames = reservation.customers
            .map(rc => `${rc.customer.name} ${rc.customer.surname}`)
            .join(', ');
          
          reservationsWithBalance.push({
            ...reservation,
            remainingBalance,
            totalPaid,
            customerNames,
            paymentPercentage: (totalPaid / reservation.adjusted_price) * 100
          });
        }
      });

      const averageBalance = reservationsWithBalance.length > 0 
        ? totalOutstanding / reservationsWithBalance.length 
        : 0;

      setBalanceData({
        totalOutstanding,
        pendingCount,
        partialCount,
        reservations: reservationsWithBalance,
        averageBalance
      });

    } catch (err) {
      console.error('Error fetching balance data:', err);
      setError(err.message);
      showError(t('balances.fetchError'));
    } finally {
      setIsLoading(false);
    }
  };

  // Clear all filters
  const handleClearFilters = () => {
    setSearchTerm('');
    setSeasonFilter({ start: 'all', end: 'all' });
  };

  // Helper function to check if a season falls within the selected range
  const isSeasonInRange = (season) => {
    const { start, end } = seasonFilter;
    
    // If both start and end are 'all', show everything (including reservations without seasons)
    if (start === 'all' && end === 'all') return true;
    
    // If no season data and filters are applied, exclude it
    if (!season) return false;
    
    const seasonYear = parseInt(season);
    const startYear = start === 'all' ? -Infinity : parseInt(start);
    const endYear = end === 'all' ? Infinity : parseInt(end);
    
    return seasonYear >= startYear && seasonYear <= endYear;
  };

  // Filter reservations based on search term and season
  const filteredReservations = balanceData.reservations.filter(reservation => {
    // Filter by search term (customer names, trip location, reservation ID)
    const matchesSearch = searchTerm === '' || 
      reservation.customerNames.toLowerCase().includes(searchTerm.toLowerCase()) ||
      reservation.trip.location.toLowerCase().includes(searchTerm.toLowerCase()) ||
      String(reservation.id).includes(searchTerm);
    
    // Filter by season (Hijri year)
    const matchesSeason = isSeasonInRange(reservation.trip.season);
    
    return matchesSearch && matchesSeason;
  });

  // Calculate filtered statistics
  const filteredStats = {
    totalOutstanding: filteredReservations.reduce((sum, r) => sum + r.remainingBalance, 0),
    pendingCount: filteredReservations.filter(r => r.totalPaid === 0).length,
    partialCount: filteredReservations.filter(r => r.totalPaid > 0 && r.remainingBalance > 0).length,
    averageBalance: filteredReservations.length > 0 
      ? filteredReservations.reduce((sum, r) => sum + r.remainingBalance, 0) / filteredReservations.length 
      : 0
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
        <div className="text-red-500 text-xl mb-4"></div>
        <div className="text-gray-600 dark:text-gray-400 text-center">
          <p className="text-lg font-medium">{t('balances.errorTitle')}</p>
          <p className="text-sm mt-2">{error}</p>
          <button
            onClick={fetchBalanceData}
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
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            {t('balances.title')}
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            {t('balances.subtitle')}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <button
            onClick={handleClearFilters}
            className="px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors flex items-center gap-2"
            disabled={searchTerm === '' && seasonFilter.start === 'all' && seasonFilter.end === 'all'}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
            {t('common.clearFilters')}
          </button>
          <button
            onClick={fetchBalanceData}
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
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
                placeholder={t('balances.searchPlaceholder')}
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

          {/* Filter Status */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              {t('balances.filterStatus')}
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
              {searchTerm === '' && seasonFilter.start === 'all' && seasonFilter.end === 'all' && (
                <span className="px-2 py-1 bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400 rounded-full text-xs">
                  {t('balances.noFiltersApplied')}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 border-l-4 border-red-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                {t('balances.totalOutstanding')}
              </p>
              <p className="text-2xl font-bold text-red-600 dark:text-red-400">
                {formatCurrencySync(filteredStats.totalOutstanding)}
              </p>
            </div>
            <div className="p-3 rounded-full bg-red-100 dark:bg-red-900/30">
              <svg className="w-6 h-6 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
              </svg>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 border-l-4 border-orange-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                {t('balances.pendingPayments')}
              </p>
              <p className="text-2xl font-bold text-orange-600 dark:text-orange-400">
                {filteredStats.pendingCount}
              </p>
            </div>
            <div className="p-3 rounded-full bg-orange-100 dark:bg-orange-900/30">
              <svg className="w-6 h-6 text-orange-600 dark:text-orange-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 border-l-4 border-yellow-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                {t('balances.partialPayments')}
              </p>
              <p className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">
                {filteredStats.partialCount}
              </p>
            </div>
            <div className="p-3 rounded-full bg-yellow-100 dark:bg-yellow-900/30">
              <svg className="w-6 h-6 text-yellow-600 dark:text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 border-l-4 border-blue-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                {t('balances.averageBalance')}
              </p>
              <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                {formatCurrencySync(filteredStats.averageBalance)}
              </p>
            </div>
            <div className="p-3 rounded-full bg-blue-100 dark:bg-blue-900/30">
              <svg className="w-6 h-6 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
            {t('balances.outstandingReservations')}
          </h3>
          <span className="text-sm text-gray-500 dark:text-gray-400">
            {t('balances.showing', { count: filteredReservations.length, total: balanceData.reservations.length })}
          </span>
        </div>
        
        {filteredReservations.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-900/50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    {t('balances.table.reservation')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    {t('balances.table.customer')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    {t('balances.table.trip')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    {t('trips.season')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    {t('balances.table.totalPrice')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    {t('balances.table.paid')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    {t('balances.table.remaining')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    {t('balances.table.progress')}
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {filteredReservations.map((reservation) => (
                  <tr key={reservation.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900 dark:text-white">
                        #{reservation.id}
                      </div>
                      <div className="text-sm text-gray-500 dark:text-gray-400">
                        {formatDateSync(reservation.reservation_date)}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm font-medium text-gray-900 dark:text-white">
                        {reservation.customerNames}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm font-medium text-gray-900 dark:text-white">
                        {reservation.trip.location}
                      </div>
                      <div className="text-sm text-gray-500 dark:text-gray-400">
                        {formatDateSync(reservation.trip.departure_date)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900 dark:text-white">
                        {reservation.trip.season ? `${reservation.trip.season} هـ` : '-'}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900 dark:text-white">
                        {formatCurrencySync(reservation.adjusted_price)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-green-600 dark:text-green-400">
                        {formatCurrencySync(reservation.totalPaid)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-red-600 dark:text-red-400">
                        {formatCurrencySync(reservation.remainingBalance)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                        <div 
                          className="bg-green-600 h-2 rounded-full" 
                          style={{
                            width: `${Math.min(reservation.paymentPercentage, 100)}%`
                          }}
                        ></div>
                      </div>
                      <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                        {reservation.paymentPercentage.toFixed(1)}%
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-8">
            <div className="text-gray-400 text-4xl mb-4">🔍</div>
            <p className="text-gray-500 dark:text-gray-400">
              {searchTerm || (seasonFilter.start !== 'all' || seasonFilter.end !== 'all') 
                ? t('balances.noMatchingReservations') 
                : t('balances.noOutstandingBalances')
              }
            </p>
            {(searchTerm || (seasonFilter.start !== 'all' || seasonFilter.end !== 'all')) && (
              <button
                onClick={handleClearFilters}
                className="mt-4 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
              >
                {t('common.clearFilters')}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default RemainingBalancePage;
