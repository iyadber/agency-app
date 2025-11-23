import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import TripModal from '../../components/modals/TripModal';
import TripDetailsModal from '../../components/modals/TripDetailsModal';
import { useNotification } from '../../contexts/NotificationContext';
import { useModal } from '../../contexts/ModalContext';
import { formatCurrencySync, formatDateSync } from '../../utils/formatters';
import { getCurrentHijriYear } from '../../utils/hijriYear';
import SeasonSelector from '../../components/forms/SeasonSelector';

const TripsPage = () => {
  const { t, i18n } = useTranslation();
  const { success, error: showError } = useNotification();
  const { openModal, closeModal } = useModal();
  const [trips, setTrips] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [seasonFilter, setSeasonFilter] = useState(String(getCurrentHijriYear())); // Default to current Hijri year
  const [dateRangeFilter, setDateRangeFilter] = useState({ start: '', end: '' });
  const [priceRangeFilter, setPriceRangeFilter] = useState({ min: '', max: '' });
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [viewMode, setViewMode] = useState(() => {
    // Load saved view mode from localStorage, default to 'detailed'
    return localStorage.getItem('tripsViewMode') || 'detailed';
  }); // 'detailed', 'compact', 'list', 'noImage'
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedTrip, setSelectedTrip] = useState(null);
  const [error, setError] = useState(null);
  // State for duplication
  const [isDuplicating, setIsDuplicating] = useState(false);
  // New state for details modal
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [selectedTripId, setSelectedTripId] = useState(null);
  // RTL support
  const [isRTL, setIsRTL] = useState(false);

  // Check if current language is RTL
  useEffect(() => {
    setIsRTL(i18n.language === 'ar');
  }, [i18n.language]);

  // Fetch trips on component mount
  useEffect(() => {
    fetchTrips();
  }, []);

  // Fetch trips from the database
  const fetchTrips = async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      const response = await window.api.trips.getAll();
      
      if (response.success) {
        setTrips(response.data || []);
      } else {
        setError(response.error || t('common.error'));
        showError(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error fetching trips:', err);
      setError(err.message || t('common.error'));
      showError(err.message || t('common.error'));
    } finally {
      setIsLoading(false);
    }
  };

  // Open modal for duplicating an existing trip
  const handleDuplicateTrip = (trip) => {
    // Create a duplicate with modified values
    const duplicate = { 
      ...trip,
      // Don't duplicate the id
      id: undefined,
      // Append "(Copy)" to the location
      location: `${trip.location} (${t('trip.copy')})`,
      // Reset seats to be all available
      available_seats: trip.passenger_count,
      // Set status to active
      status: 'active'
    };
    
    setSelectedTrip(duplicate);
    setIsDuplicating(true);
    setIsModalOpen(true);
    openModal();
  };

  // Open modal for adding a new trip
  const handleAddTrip = () => {
    setSelectedTrip(null);
    setIsDuplicating(false);
    setIsModalOpen(true);
    openModal();
  };

  // Open modal for editing an existing trip
  const handleEditTrip = (trip) => {
    setSelectedTrip(trip);
    setIsDuplicating(false);
    setIsModalOpen(true);
    openModal();
  };

  // Open details modal for a trip
  const handleViewTripDetails = (tripId) => {
    console.log('TripsPage: Opening trip details modal for ID:', tripId);
    setSelectedTripId(tripId);
    setIsDetailsModalOpen(true);
    openModal();
  };

  // Save trip (create or update)
  const handleSaveTrip = async (formData) => {
    try {
      if (selectedTrip && !isDuplicating) {
        // Update existing trip
        const response = await window.api.trips.update(selectedTrip.id, formData);
        if (response.success) {
          // Update the trip in the local state
          setTrips(trips.map(t => t.id === selectedTrip.id ? response.data : t));
          success(t('trip.updateSuccess'));
        } else {
          throw new Error(response.error || t('common.error'));
        }
      } else {
        // Create new trip or duplicate existing one
        const response = await window.api.trips.create(formData);
        if (response.success) {
          // Add the new trip to the local state
          setTrips([response.data, ...trips]);
          success(isDuplicating ? t('trip.duplicateSuccess') : t('trip.createSuccess'));
        } else {
          throw new Error(response.error || t('common.error'));
        }
      }
    } catch (err) {
      console.error('Error saving trip:', err);
      showError(err.message || t('common.error'));
      throw err; // Re-throw for the modal to handle
    }
  };

  // Delete trip
  const handleDeleteTrip = async (id) => {
    if (window.confirm(t('trip.deleteConfirm'))) {
      try {
        setError(null);
        
        const response = await window.api.trips.delete(id);
        
        if (response.success) {
          // Remove trip from local state
          setTrips(trips.filter(t => t.id !== id));
          success(t('trip.deleteSuccess'));
        } else {
          setError(response.error || t('common.error'));
          showError(response.error || t('common.error'));
        }
      } catch (err) {
        console.error('Error deleting trip:', err);
        setError(err.message || t('common.error'));
        showError(err.message || t('common.error'));
      }
    }
  };

  // Clear all filters
  const handleClearFilters = () => {
    setSearchTerm('');
    setStatusFilter('all');
    setSeasonFilter(String(getCurrentHijriYear())); // Reset to current Hijri year
    setDateRangeFilter({ start: '', end: '' });
    setPriceRangeFilter({ min: '', max: '' });
  };

  // Toggle advanced filters visibility
  const toggleAdvancedFilters = () => {
    setShowAdvancedFilters(!showAdvancedFilters);
  };

  // Handle view mode change and save to localStorage
  const handleViewModeChange = (newViewMode) => {
    setViewMode(newViewMode);
    localStorage.setItem('tripsViewMode', newViewMode);
    
    // Optional: Show a brief confirmation (can be removed if not needed)
    console.log(`View mode saved: ${newViewMode}`);
  };

  // Filter trips based on all filter criteria
  const filteredTrips = trips.filter(trip => {
    // Filter by search term
    const matchesSearch = searchTerm === '' || 
      trip.location.toLowerCase().includes(searchTerm.toLowerCase()) || 
      (trip.description && trip.description.toLowerCase().includes(searchTerm.toLowerCase()));
    
    // Filter by status
    const matchesStatus = statusFilter === 'all' || trip.status === statusFilter;
    
    // Filter by season (Hijri year)
    const matchesSeason = seasonFilter === 'all' || trip.season === seasonFilter;
    
    // Filter by date range
    const matchesDateRange = (() => {
      if (!dateRangeFilter.start && !dateRangeFilter.end) return true;
      
      const tripDate = new Date(trip.departure_date);
      const startDate = dateRangeFilter.start ? new Date(dateRangeFilter.start) : null;
      const endDate = dateRangeFilter.end ? new Date(dateRangeFilter.end) : null;
      
      if (startDate && endDate) {
        return tripDate >= startDate && tripDate <= endDate;
      } else if (startDate) {
        return tripDate >= startDate;
      } else if (endDate) {
        return tripDate <= endDate;
      }
      return true;
    })();
    
    // Filter by price range
    const matchesPriceRange = (() => {
      if (!priceRangeFilter.min && !priceRangeFilter.max) return true;
      
      const tripPrice = trip.price;
      const minPrice = priceRangeFilter.min ? parseFloat(priceRangeFilter.min) : null;
      const maxPrice = priceRangeFilter.max ? parseFloat(priceRangeFilter.max) : null;
      
      if (minPrice !== null && maxPrice !== null) {
        return tripPrice >= minPrice && tripPrice <= maxPrice;
      } else if (minPrice !== null) {
        return tripPrice >= minPrice;
      } else if (maxPrice !== null) {
        return tripPrice <= maxPrice;
      }
      return true;
    })();
    
    return matchesSearch && matchesStatus && matchesSeason && matchesDateRange && matchesPriceRange;
  });

  // Get status badge color
  const getStatusBadgeClasses = (status) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300';
      case 'completed':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300';
      case 'canceled':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300';
    }
  };

  // Format price with currency using centralized utility
  const formatPrice = (price) => {
    return formatCurrencySync(price);
  };

  // Format date using centralized utility
  const formatDate = (dateString) => {
    return formatDateSync(dateString);
  };

  // Render different view modes
  const renderTripView = (trip) => {
    const commonActions = (
      <div className="flex gap-2">
        <button 
          className="p-2 text-green-700 bg-green-100 hover:bg-green-200 dark:text-green-100 dark:bg-green-900/50 dark:hover:bg-green-800/60 rounded focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 transition-all duration-200"
          onClick={() => handleDuplicateTrip(trip)}
          title={t('trip.duplicate')}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7v8a2 2 0 002 2h6M8 7V5a2 2 0 012-2h4.586a1 1 0 01.707.293l4.414 4.414a1 1 0 01.293.707V15a2 2 0 01-2 2h-2M8 7H6a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2v-2" />
          </svg>
        </button>
        
        <button 
          className="p-2 text-blue-700 bg-blue-100 hover:bg-blue-200 dark:text-blue-100 dark:bg-blue-900/50 dark:hover:bg-blue-800/60 rounded focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-all duration-200"
          onClick={() => handleEditTrip(trip)}
          title={t('common.update')}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
        </button>
        
        <button 
          className="p-2 text-red-700 bg-red-100 hover:bg-red-200 dark:text-red-100 dark:bg-red-900/50 dark:hover:bg-red-800/60 rounded focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 transition-all duration-200"
          onClick={() => handleDeleteTrip(trip.id)}
          title={t('common.delete')}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
        </button>
      </div>
    );

    switch (viewMode) {
      case 'detailed':
        return (
            <div key={trip.id} className="bg-white dark:bg-gray-800 rounded-lg shadow-md overflow-hidden transform transition-all duration-300 hover:shadow-lg hover:scale-[1.02]">
              <div className="h-48 bg-gray-200 dark:bg-gray-700 relative">
                <div className={`absolute top-2 ${isRTL ? 'left-2' : 'right-2'} text-xs font-medium px-2.5 py-0.5 rounded-full ${getStatusBadgeClasses(trip.status)}`}>
                  {t(`trip.status.${trip.status}`)}
                </div>
                {trip.photo_path ? (
                  <img 
                    src={trip.photo_path} 
                    alt={trip.location} 
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.target.onerror = null;
                      e.target.style.display = "none";
                      e.target.parentElement.innerHTML += `<div class="w-full h-full flex items-center justify-center text-gray-400">${t('trip.noImage')}</div>`;
                    }}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-gray-400">
                    {t('trip.noImage')}
                  </div>
                )}
              </div>
              
              <div className="p-6">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">{trip.location}</h3>
                
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between items-center text-gray-600 dark:text-gray-400">
                    <span>{t('trip.departureDate')}:</span>
                    <span className="font-medium text-gray-900 dark:text-white">{formatDate(trip.departure_date)}</span>
                  </div>
                  
                  <div className="flex justify-between items-center text-gray-600 dark:text-gray-400">
                    <span>{t('trip.returnDate')}:</span>
                    <span className="font-medium text-gray-900 dark:text-white">{formatDate(trip.return_date)}</span>
                  </div>
                  
                  <div className="flex justify-between items-center text-gray-600 dark:text-gray-400">
                    <span>{t('trip.price')}:</span>
                    <span className="font-medium text-gray-900 dark:text-white">{formatPrice(trip.price)}</span>
                  </div>
                  
                  <div className="flex justify-between items-center text-gray-600 dark:text-gray-400">
                    <span>{t('trip.availableSeats')}:</span>
                    <span className="font-medium text-gray-900 dark:text-white">
                      {trip.available_seats}/{trip.passenger_count}
                    </span>
                  </div>
                
                {trip.season && (
                  <div className="flex justify-between items-center text-gray-600 dark:text-gray-400">
                    <span>{t('trip.season')}:</span>
                    <span className="font-medium text-gray-900 dark:text-white">{trip.season} هـ</span>
                  </div>
                )}
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button 
                    className="flex-1 text-center px-3 py-2 text-sm font-medium rounded text-yellow-700 bg-yellow-100 hover:bg-yellow-200 dark:text-yellow-100 dark:bg-yellow-900/50 dark:hover:bg-yellow-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-yellow-500 transition-all duration-200"
                    onClick={() => handleViewTripDetails(trip.id)}
                  >
                    {t('trip.viewDetails')}
                  </button>
                  
                {commonActions}
              </div>
            </div>
          </div>
        );

      case 'compact':
        return (
          <div key={trip.id} className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 hover:shadow-md transition-all duration-200">
            <div className="p-4">
              <div className="flex items-center gap-4">
                {/* Small image thumbnail */}
                <div className="w-16 h-16 bg-gray-200 dark:bg-gray-700 rounded-lg overflow-hidden flex-shrink-0">
                  {trip.photo_path ? (
                    <img 
                      src={trip.photo_path} 
                      alt={trip.location} 
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.style.display = "none";
                        e.target.parentElement.innerHTML += `<div class="w-full h-full flex items-center justify-center text-gray-400 text-xs">${t('trip.noImage')}</div>`;
                      }}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-400 text-xs">
                      {t('trip.noImage')}
                    </div>
                  )}
                </div>
                
                {/* Trip info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="text-base font-semibold text-gray-900 dark:text-white truncate">{trip.location}</h3>
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${getStatusBadgeClasses(trip.status)}`}>
                      {t(`trip.status.${trip.status}`)}
                    </span>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-2 text-xs text-gray-600 dark:text-gray-400">
                    <div>{t('trip.departureDate')}: <span className="font-medium text-gray-900 dark:text-white">{formatDate(trip.departure_date)}</span></div>
                    <div>{t('trip.price')}: <span className="font-medium text-gray-900 dark:text-white">{formatPrice(trip.price)}</span></div>
                    <div>{t('trip.availableSeats')}: <span className="font-medium text-gray-900 dark:text-white">{trip.available_seats}/{trip.passenger_count}</span></div>
                    {trip.season && <div>{t('trip.season')}: <span className="font-medium text-gray-900 dark:text-white">{trip.season} هـ</span></div>}
                  </div>
                </div>
                
                {/* Actions */}
                <div className="flex items-center gap-2">
                  <button 
                    className="px-3 py-1.5 text-xs font-medium rounded text-yellow-700 bg-yellow-100 hover:bg-yellow-200 dark:text-yellow-100 dark:bg-yellow-900/50 dark:hover:bg-yellow-800/60 focus:outline-none focus:ring-1 focus:ring-yellow-500 transition-all duration-200"
                    onClick={() => handleViewTripDetails(trip.id)}
                  >
                    {t('trip.viewDetails')}
                  </button>
                  {commonActions}
                </div>
              </div>
            </div>
          </div>
        );

      case 'list':
        return (
          <tr key={trip.id} className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors duration-200">
            <td className="px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gray-200 dark:bg-gray-700 rounded-lg overflow-hidden flex-shrink-0">
                  {trip.photo_path ? (
                    <img 
                      src={trip.photo_path} 
                      alt={trip.location} 
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.style.display = "none";
                        e.target.parentElement.innerHTML += `<div class="w-full h-full flex items-center justify-center text-gray-400 text-xs">!</div>`;
                      }}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-400 text-xs">
                      !
                    </div>
                  )}
                </div>
                <div>
                  <div className="font-medium text-gray-900 dark:text-white">{trip.location}</div>
                  <div className="text-sm text-gray-500 dark:text-gray-400">{formatDate(trip.departure_date)}</div>
                </div>
              </div>
            </td>
            <td className="px-6 py-4">
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusBadgeClasses(trip.status)}`}>
                {t(`trip.status.${trip.status}`)}
              </span>
            </td>
            <td className="px-6 py-4 text-sm text-gray-900 dark:text-white">{formatPrice(trip.price)}</td>
            <td className="px-6 py-4 text-sm text-gray-900 dark:text-white">{trip.available_seats}/{trip.passenger_count}</td>
            <td className="px-6 py-4 text-sm text-gray-900 dark:text-white">{trip.season ? `${trip.season} هـ` : '-'}</td>
            <td className="px-6 py-4">
              <div className="flex items-center gap-2">
                <button 
                  className="px-2 py-1 text-xs font-medium rounded text-yellow-700 bg-yellow-100 hover:bg-yellow-200 dark:text-yellow-100 dark:bg-yellow-900/50 dark:hover:bg-yellow-800/60 focus:outline-none focus:ring-1 focus:ring-yellow-500 transition-all duration-200"
                  onClick={() => handleViewTripDetails(trip.id)}
                >
                  {t('common.view')}
                </button>
                {commonActions}
              </div>
            </td>
          </tr>
        );

      case 'noImage':
        return (
          <div key={trip.id} className="bg-white dark:bg-gray-800 rounded-lg shadow-md overflow-hidden transform transition-all duration-300 hover:shadow-lg">
            <div className="p-6">
              <div className="flex items-start justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{trip.location}</h3>
                <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${getStatusBadgeClasses(trip.status)}`}>
                  {t(`trip.status.${trip.status}`)}
                </span>
              </div>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm mb-6">
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-600 dark:text-gray-400">{t('trip.departureDate')}:</span>
                    <span className="font-medium text-gray-900 dark:text-white">{formatDate(trip.departure_date)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600 dark:text-gray-400">{t('trip.returnDate')}:</span>
                    <span className="font-medium text-gray-900 dark:text-white">{formatDate(trip.return_date)}</span>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-600 dark:text-gray-400">{t('trip.price')}:</span>
                    <span className="font-medium text-gray-900 dark:text-white">{formatPrice(trip.price)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600 dark:text-gray-400">{t('trip.availableSeats')}:</span>
                    <span className="font-medium text-gray-900 dark:text-white">{trip.available_seats}/{trip.passenger_count}</span>
                  </div>
                  {trip.season && (
                    <div className="flex justify-between">
                      <span className="text-gray-600 dark:text-gray-400">{t('trip.season')}:</span>
                      <span className="font-medium text-gray-900 dark:text-white">{trip.season} هـ</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                    <button 
                  className="flex-1 text-center px-3 py-2 text-sm font-medium rounded text-yellow-700 bg-yellow-100 hover:bg-yellow-200 dark:text-yellow-100 dark:bg-yellow-900/50 dark:hover:bg-yellow-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-yellow-500 transition-all duration-200"
                  onClick={() => handleViewTripDetails(trip.id)}
                    >
                  {t('trip.viewDetails')}
                    </button>
                    
                {commonActions}
              </div>
            </div>
          </div>
        );

      default:
        return renderTripView({ ...trip, viewMode: 'detailed' });
    }
  };

  return (
    <div className="space-y-6 animate-fade-in" dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Page header with gradient background */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-4 sm:mb-6 bg-gradient-to-r from-yellow-500 to-amber-600 text-white p-4 sm:p-6 rounded-xl shadow-lg">
        <div className="w-full sm:w-auto mb-4 sm:mb-0">
          <h1 className="text-2xl font-bold mb-2">
            {t('nav.trips')}
          </h1>
          <p className="text-yellow-100">
            {t('common.showing')}: <span className="font-semibold">{filteredTrips.length}</span> {t('common.results')}
          </p>
        </div>
                    <button 
          onClick={handleAddTrip}
          className="w-full sm:w-auto flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 text-white py-3 px-4 rounded-lg focus:outline-none focus:ring-2 focus:ring-white/50 focus:ring-offset-1 focus:ring-offset-yellow-600 transition-all duration-200"
          aria-label={t('trip.addNew')}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
          <span>{t('trip.addNew')}</span>
        </button>
      </div>

      {/* Advanced Search and filter section */}
      <div className="bg-white dark:bg-gray-800 rounded-xl p-4 sm:p-6 shadow-md mb-6">
        <div className="flex flex-col space-y-4">
          {/* Search input */}
          <div className="relative">
            <div className={`absolute inset-y-0 ${isRTL ? 'right-0 pr-3' : 'left-0 pl-3'} flex items-center pointer-events-none`}>
              <svg className="h-5 w-5 text-gray-400 dark:text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <input
              type="text"
              placeholder={t('common.search')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={`block w-full ${isRTL ? 'pr-10 pl-4' : 'pl-10 pr-4'} py-3 text-base border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 transition-all duration-200`}
              aria-label={t('common.search')}
            />
          </div>

          {/* View mode selector */}
          <div className="flex items-center justify-between">
            <div className="text-sm font-medium text-gray-700 dark:text-gray-300">
              {t('common.viewMode')}
            </div>
            <div className="flex bg-gray-100 dark:bg-gray-700 rounded-lg p-1">
              {[
                { key: 'detailed', icon: 'M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z', label: 'detailed' },
                { key: 'compact', icon: 'M4 6h16M4 10h16M4 14h16M4 18h16', label: 'compact' },
                { key: 'list', icon: 'M4 6h16M4 12h16M4 18h16', label: 'list' },
                { key: 'noImage', icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z', label: 'noImage' }
              ].map((mode) => (
                <button
                  key={mode.key}
                  onClick={() => handleViewModeChange(mode.key)}
                  className={`
                    p-2 rounded-md transition-all duration-200 
                    ${viewMode === mode.key 
                      ? 'bg-white dark:bg-gray-800 text-yellow-600 dark:text-yellow-400 shadow-sm' 
                      : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                    }
                  `}
                  title={t(`common.viewModes.${mode.label}`)}
                  aria-label={t(`common.viewModes.${mode.label}`)}
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={mode.icon} />
                      </svg>
                    </button>
              ))}
            </div>
          </div>

          {/* Basic filters row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Status filter */}
            <select 
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="block w-full px-4 py-3 text-base border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 transition-all duration-200"
              aria-label={t('common.status')}
            >
              <option value="all">{t('common.status')}: {t('common.all')}</option>
              <option value="active">{t('trip.status.active')}</option>
              <option value="completed">{t('trip.status.completed')}</option>
              <option value="canceled">{t('trip.status.canceled')}</option>
            </select>

            {/* Season filter (Hijri Year) - Professional Selector */}
            <SeasonSelector
              value={seasonFilter}
              onChange={setSeasonFilter}
              placeholder={`${t('trip.season')}: ${t('common.all')}`}
              showAllOption={true}
              className="w-full"
            />

            {/* Advanced filters toggle */}
                    <button 
              onClick={toggleAdvancedFilters}
              className="flex items-center justify-center gap-2 px-4 py-3 text-base border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-yellow-500 transition-all duration-200"
              aria-label={t('common.advancedFilters')}
            >
              <svg 
                className={`h-5 w-5 transition-transform duration-200 ${showAdvancedFilters ? 'rotate-180' : ''}`} 
                fill="none" 
                viewBox="0 0 24 24" 
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
              {t('common.advancedFilters')}
                    </button>
          </div>

          {/* Advanced filters section */}
          {showAdvancedFilters && (
            <div className="mt-4 p-4 bg-gray-50 dark:bg-gray-700 rounded-lg border border-gray-200 dark:border-gray-600">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Date range filter */}
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    {t('common.dateRange')}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      placeholder={t('common.startDate')}
                      value={dateRangeFilter.start}
                      onChange={(e) => setDateRangeFilter(prev => ({ ...prev, start: e.target.value }))}
                      className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 transition-all duration-200"
                    />
                    <input
                      type="date"
                      placeholder={t('common.endDate')}
                      value={dateRangeFilter.end}
                      onChange={(e) => setDateRangeFilter(prev => ({ ...prev, end: e.target.value }))}
                      className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 transition-all duration-200"
                    />
                  </div>
                </div>

                {/* Price range filter */}
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    {t('common.priceRange')}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      placeholder={t('common.minPrice')}
                      value={priceRangeFilter.min}
                      onChange={(e) => setPriceRangeFilter(prev => ({ ...prev, min: e.target.value }))}
                      className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 transition-all duration-200"
                    />
                    <input
                      type="number"
                      placeholder={t('common.maxPrice')}
                      value={priceRangeFilter.max}
                      onChange={(e) => setPriceRangeFilter(prev => ({ ...prev, max: e.target.value }))}
                      className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 transition-all duration-200"
                    />
                  </div>
                </div>
              </div>

              {/* Clear filters button */}
              <div className="mt-4 flex justify-end">
                <button
                  onClick={handleClearFilters}
                  className="flex items-center gap-2 px-4 py-2 text-sm bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-300 rounded-md hover:bg-gray-300 dark:hover:bg-gray-500 focus:outline-none focus:ring-2 focus:ring-yellow-500 transition-all duration-200"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                  {t('common.clearFilters')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Error message */}
      {error && (
        <div className="rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900 p-4 animate-fade-in">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z" clipRule="evenodd" />
              </svg>
            </div>
            <div className={`${isRTL ? 'mr-3' : 'ml-3'}`}>
              <p className="text-sm text-red-700 dark:text-red-200">{error}</p>
            </div>
          </div>
        </div>
      )}

      {/* Trips display with different view modes */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <div className="flex flex-col items-center">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-yellow-500 mb-3"></div>
            <p className="text-sm text-gray-500 dark:text-gray-400">{t('common.loading')}</p>
          </div>
        </div>
      ) : filteredTrips.length > 0 ? (
        <>
          {viewMode === 'list' ? (
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md overflow-hidden">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                  <thead className="bg-gray-50 dark:bg-gray-700">
                    <tr>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                        {t('trip.location')}
                      </th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                        {t('common.status')}
                      </th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                        {t('trip.price')}
                      </th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                        {t('trip.availableSeats')}
                      </th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                        {t('trip.season')}
                      </th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                        {t('common.actions')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                    {filteredTrips.map(trip => renderTripView(trip))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className={`
              transition-all duration-300 ease-in-out
              ${viewMode === 'detailed' ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6' : ''}
              ${viewMode === 'compact' ? 'grid grid-cols-1 lg:grid-cols-2 gap-4' : ''}
              ${viewMode === 'noImage' ? 'grid grid-cols-1 sm:grid-cols-2 gap-6' : ''}
            `}>
              {filteredTrips.map(trip => renderTripView(trip))}
            </div>
          )}
        </>
      ) : (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-12">
          <div className="flex flex-col items-center justify-center text-center">
            <svg className="h-12 w-12 text-gray-400 dark:text-gray-500 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
            <p className="text-gray-500 dark:text-gray-400 font-medium mb-2">
              {searchTerm || statusFilter !== 'all'
                ? t('common.noSearchResults') 
                : t('common.noData')
              }
            </p>
            {(searchTerm || statusFilter !== 'all') && (
              <button 
                className="mt-2 inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-md text-yellow-700 bg-yellow-100 hover:bg-yellow-200 dark:text-yellow-100 dark:bg-yellow-900/50 dark:hover:bg-yellow-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-yellow-500"
                onClick={() => {
                  setSearchTerm('');
                  setStatusFilter('all');
                }}
              >
                {t('common.clearSearch')}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Modals */}
      <TripModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          closeModal();
        }}
        trip={selectedTrip}
        onSave={handleSaveTrip}
        isDuplicating={isDuplicating}
      />

      <TripDetailsModal
        isOpen={isDetailsModalOpen}
        onClose={() => {
          setIsDetailsModalOpen(false);
          closeModal();
        }}
        tripId={selectedTripId}
      />
    </div>
  );
};

export default TripsPage;