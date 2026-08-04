import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useNotification } from '../../contexts/NotificationContext';
import { useModal } from '../../contexts/ModalContext';
import { formatCurrencySync } from '../../utils/formatters';
import SeasonSelector from '../forms/SeasonSelector';

const ReservationModal = ({ isOpen, onClose, reservation = null }) => {
  const { t, i18n } = useTranslation();
  const { success, error: showError } = useNotification();
  const { openModal, closeModal } = useModal();
  
  // State for the multi-step form
  const [step, setStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isExiting, setIsExiting] = useState(false);
  const [isRTL, setIsRTL] = useState(false);
  
  // Drag functionality state
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [initialMousePos, setInitialMousePos] = useState({ x: 0, y: 0 });
  const [modalPosition, setModalPosition] = useState({ x: 0, y: 0 });
  
  // Data states
  const [trips, setTrips] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [agents, setAgents] = useState([]);
  const [selectedTrip, setSelectedTrip] = useState(null);
  const [selectedCustomers, setSelectedCustomers] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Trip filtering states
  const [tripSearchTerm, setTripSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('active'); // Default to active trips
  const [seasonFilter, setSeasonFilter] = useState('all');
  const [dateRangeFilter, setDateRangeFilter] = useState({ start: '', end: '' });
  const [priceRangeFilter, setPriceRangeFilter] = useState({ min: '', max: '' });
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  
  // Form data
  const [formData, setFormData] = useState({
    trip_id: '',
    agent_id: '',
    customer_ids: [],
    adjusted_price: 0,
    original_price: 0,
    payment_type: 'full',
    notes: '',
    room_type: '',
    food_option: '',
    initial_payment: 0,
    retail_payment_amount: 0,
    retail_payment_start_date: '',
  });
  
  // Effects
  
  // Check if current language is RTL
  useEffect(() => {
    setIsRTL(i18n.language === 'ar');
  }, [i18n.language]);

  // Handle modal open/close for scroll prevention
  useEffect(() => {
    if (isOpen) {
      openModal();
    } else {
      closeModal();
    }

    return () => {
      closeModal();
    };
  }, [isOpen, openModal, closeModal]);

  // Drag functionality handlers
  const handleMouseDown = useCallback((e) => {
    // Prevent drag if clicking on interactive elements
    if (e.target.tagName === 'BUTTON' || e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') {
      return;
    }

    setIsDragging(true);
    setInitialMousePos({ x: e.clientX, y: e.clientY });
    setDragOffset({ x: modalPosition.x, y: modalPosition.y });
  }, [modalPosition]);

  const handleMouseMove = useCallback((e) => {
    if (!isDragging) return;

    const deltaX = e.clientX - initialMousePos.x;
    const deltaY = e.clientY - initialMousePos.y;

    setModalPosition({
      x: dragOffset.x + deltaX,
      y: dragOffset.y + deltaY,
    });
  }, [isDragging, initialMousePos, dragOffset]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  // Add global mouse event listeners when dragging
  useEffect(() => {
    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    } else {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, handleMouseMove, handleMouseUp]);

  // Reset modal position when modal opens
  useEffect(() => {
    if (isOpen) {
      setModalPosition({ x: 0, y: 0 });
    }
  }, [isOpen]);

  // Initialize form if editing
  useEffect(() => {
    if (reservation) {
      // Load reservation data for editing
      const loadReservationData = async () => {
        try {
          setIsLoading(true);
          const response = await window.api.reservations.getById(reservation.id);
          
          if (response.success) {
            const data = response.data;
            setFormData({
              trip_id: data.trip_id,
              agent_id: data.agent_id || '',
              customer_ids: data.customers.map(c => c.customer_id),
              adjusted_price: data.adjusted_price,
              original_price: data.trip.price,
              payment_type: data.payment_type,
              notes: data.notes || '',
              room_type: data.room_type || '',
              food_option: data.food_option || '',
              initial_payment: data.initial_payment || 0,
              retail_payment_amount: data.retail_payment_amount || 0,
              retail_payment_start_date: data.retail_payment_start_date ? 
                new Date(data.retail_payment_start_date).toISOString().split('T')[0] : '',
            });
            
            setSelectedTrip(data.trip);
            setSelectedCustomers(data.customers.map(c => c.customer));
          } else {
            setError(response.error || t('common.error'));
            showError(response.error || t('common.error'));
          }
        } catch (err) {
          console.error('Error loading reservation data:', err);
          setError(err.message || t('common.error'));
          showError(err.message || t('common.error'));
        } finally {
          setIsLoading(false);
        }
      };
      
      loadReservationData();
    }
  }, [reservation, showError, t]);
  
  // Load trips, customers, and agents on modal open
  useEffect(() => {
    if (isOpen) {
      fetchTrips();
      fetchCustomers();
      fetchAgents();
    }
  }, [isOpen]);

  // Handle closing with animation
  const handleClose = () => {
    setIsExiting(true);
    setTimeout(() => {
      resetForm();
      onClose();
      setIsExiting(false);
    }, 300);
  };
  
  // Functions
  
  const fetchTrips = async () => {
    try {
      setIsLoading(true);
      const response = await window.api.trips.getAll();
      
      if (response.success) {
        // Load all trips - filtering will be handled by the filter functions
        // But prioritize trips with available seats and include current trip if editing
        let allTrips = response.data.filter(trip => 
          trip.available_seats > 0 || 
          (reservation && trip.id === reservation.trip_id)
        );
        
        setTrips(allTrips);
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
  
  const fetchCustomers = async () => {
    try {
      setIsLoading(true);
      const response = await window.api.customers.getAll();
      
      if (response.success) {
        setCustomers(response.data);
      } else {
        setError(response.error || t('common.error'));
        showError(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error fetching customers:', err);
      setError(err.message || t('common.error'));
      showError(err.message || t('common.error'));
    } finally {
      setIsLoading(false);
    }
  };

  const fetchAgents = async () => {
    try {
      const response = await window.api.agents.getAll();
      if (response.success) {
        setAgents(response.data);
      }
    } catch (err) {
      console.error('Error fetching agents:', err);
    }
  };
  
  // Filter trips based on all filter criteria
  const filteredTrips = trips.filter(trip => {
    // Filter by search term
    const matchesSearch = tripSearchTerm === '' || 
      trip.location.toLowerCase().includes(tripSearchTerm.toLowerCase()) || 
      (trip.description && trip.description.toLowerCase().includes(tripSearchTerm.toLowerCase()));
    
    // Filter by status (but keep the original active filter with available seats)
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

  // Clear all trip filters
  const handleClearTripFilters = () => {
    setTripSearchTerm('');
    setStatusFilter('active'); // Reset to active trips
    setSeasonFilter('all');
    setDateRangeFilter({ start: '', end: '' });
    setPriceRangeFilter({ min: '', max: '' });
  };

  // Toggle advanced filters visibility
  const toggleAdvancedFilters = () => {
    setShowAdvancedFilters(!showAdvancedFilters);
  };
  
  const handleTripSelect = (trip) => {
    setSelectedTrip(trip);
    setFormData({
      ...formData,
      trip_id: trip.id,
      adjusted_price: trip.price,
      original_price: trip.price,
    });
    
    // Move to next step after selecting a trip
    setStep(2);
  };
  
  const handleCustomerToggle = (customer) => {
    const isSelected = selectedCustomers.some(c => c.id === customer.id);
    
    if (isSelected) {
      // Remove customer
      setSelectedCustomers(selectedCustomers.filter(c => c.id !== customer.id));
      setFormData({
        ...formData,
        customer_ids: formData.customer_ids.filter(id => id !== customer.id),
      });
    } else {
      // Check if we have enough seats
      const currentCustomerCount = selectedCustomers.length;
      const availableSeats = reservation ? 
        selectedTrip.available_seats + reservation.customers.length : 
        selectedTrip.available_seats;
      
      if (currentCustomerCount >= availableSeats) {
        showError(t('reservation.noAvailableSeats'));
        return;
      }
      
      // Add customer
      setSelectedCustomers([...selectedCustomers, customer]);
      setFormData({
        ...formData,
        customer_ids: [...formData.customer_ids, customer.id],
      });
    }
  };
  
  const handlePriceAdjustment = (e) => {
    const newPrice = parseFloat(e.target.value) || 0;
    setFormData({
      ...formData,
      adjusted_price: newPrice,
    });
  };
  
  const handlePaymentTypeChange = (e) => {
    setFormData({
      ...formData,
      payment_type: e.target.value,
    });
  };
  
  const handleNotesChange = (e) => {
    setFormData({
      ...formData,
      notes: e.target.value,
    });
  };

  const handleRoomTypeChange = (e) => {
    setFormData({
      ...formData,
      room_type: e.target.value ? parseInt(e.target.value) : '',
    });
  };

  const handleFoodOptionChange = (e) => {
    setFormData({
      ...formData,
      food_option: e.target.value,
    });
  };

  const handleInitialPaymentChange = (e) => {
    setFormData({
      ...formData,
      initial_payment: parseFloat(e.target.value) || 0,
    });
  };

  const handleRetailPaymentAmountChange = (e) => {
    setFormData({
      ...formData,
      retail_payment_amount: parseFloat(e.target.value) || 0,
    });
  };

  const handleRetailPaymentStartDateChange = (e) => {
    setFormData({
      ...formData,
      retail_payment_start_date: e.target.value,
    });
  };
  
  const handlePrevStep = () => {
    if (step > 1) {
      setStep(step - 1);
    }
  };
  
  const handleNextStep = () => {
    // Validate current step
    if (step === 1 && !selectedTrip) {
      showError(t('reservation.selectTripRequired'));
      return;
    }
    
    if (step === 2 && selectedCustomers.length === 0) {
      showError(t('reservation.selectCustomersRequired'));
      return;
    }
    
    if (step < 3) {
      setStep(step + 1);
    }
  };
  
  const handleSubmit = async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      // Prepare data for API
      const reservationData = {
        trip_id: formData.trip_id,
        agent_id: formData.agent_id ? parseInt(formData.agent_id, 10) : null,
        adjusted_price: formData.adjusted_price,
        payment_type: formData.payment_type,
        notes: formData.notes,
        room_type: formData.room_type || null,
        food_option: formData.food_option || null,
        initial_payment: formData.initial_payment || null,
        retail_payment_amount: formData.retail_payment_amount || null,
        retail_payment_start_date: formData.retail_payment_start_date ? 
          new Date(formData.retail_payment_start_date).toISOString() : null,
        customers: formData.customer_ids.map(id => ({ customer_id: id })),
      };
      
      let response;
      if (reservation) {
        // Update existing reservation
        response = await window.api.reservations.update(
          reservation.id, 
          reservationData
        );
      } else {
        // Create new reservation
        response = await window.api.reservations.create(reservationData);
      }
      
      if (response.success) {
        success(reservation 
          ? t('reservation.updateSuccess') 
          : t('reservation.createSuccess')
        );
        
        // Reset form and close modal
        resetForm();
        onClose(true);
      } else {
        setError(response.error || t('common.error'));
        showError(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error saving reservation:', err);
      setError(err.message || t('common.error'));
      showError(err.message || t('common.error'));
    } finally {
      setIsLoading(false);
    }
  };
  
  const resetForm = () => {
    setStep(1);
    setSelectedTrip(null);
    setSelectedCustomers([]);
    setFormData({
      trip_id: '',
      agent_id: '',
      customer_ids: [],
      adjusted_price: 0,
      original_price: 0,
      payment_type: 'full',
      notes: '',
      room_type: '',
      food_option: '',
      initial_payment: 0,
      retail_payment_amount: 0,
      retail_payment_start_date: '',
    });
    setSearchTerm('');
    setError(null);
  };
  
  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString();
  };
  
  // Format price with currency using centralized utility
  const formatPrice = (price) => {
    return formatCurrencySync(price);
  };
  
  // Filter customers based on search term
  const filteredCustomers = customers.filter(customer => 
    searchTerm === '' || 
    `${customer.name} ${customer.surname}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
    customer.passport_number.toLowerCase().includes(searchTerm.toLowerCase())
  );
  
  // Early return if modal is not open
  if (!isOpen) return null;

  return (
        <div 
      className="fixed inset-0 z-50" 
      aria-labelledby="modal-title" 
      role="dialog" 
      aria-modal="true"
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      
      {/* Modal container with viewport-centered sticky positioning */}
      <div 
        className="fixed top-1/2 left-1/2 w-[90vw] sm:w-full max-w-2xl max-h-[60vh] p-1 sm:p-2 z-50"
        style={{
          transform: `translate(-50%, -50%) translate(${modalPosition.x}px, ${modalPosition.y}px)`,
          transition: isDragging ? 'none' : 'transform 0.3s ease-out'
        }}
      >
          {/* Modal panel with animation */}
          <div 
            className={`transform overflow-hidden rounded-xl bg-white dark:bg-gray-800 text-left shadow-xl transition-all duration-300 ease-out flex flex-col h-full ${
              isExiting ? 'opacity-0 scale-95' : 'opacity-100 scale-100'
            }`}
          >
          {/* Modal header with compact gradient background */}
          <div 
            className="bg-gradient-to-r from-primary-600 to-primary-500 dark:from-primary-700 dark:to-primary-800 px-3 py-2 sm:px-4 sm:py-3 flex justify-between items-center flex-shrink-0 cursor-move select-none"
            onMouseDown={handleMouseDown}
          >
            <h3 className="text-base sm:text-lg font-bold leading-5 text-white" id="modal-title">
              {reservation ? t('reservation.editReservation') : t('reservation.addNew')}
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
          
          {/* Compact form container with scrollable content */}
          <div className="bg-white dark:bg-gray-800 px-2 pt-3 pb-2 sm:px-4 sm:pt-4 sm:pb-3 flex-1 overflow-y-auto min-h-0">
            {/* Error message */}
            {error && (
              <div className="mb-4 rounded-md bg-red-50 dark:bg-red-900 p-4 animate-fade-in">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <svg className="h-5 w-5 text-red-400 dark:text-red-300" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div className={`${isRTL ? 'mr-3' : 'ml-3'}`}>
                    <h3 className="text-sm font-medium text-red-800 dark:text-red-200">{t('common.error')}</h3>
                    <div className="mt-2 text-sm text-red-700 dark:text-red-300">
                      <p>{error}</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
            
            {/* Compact progress indicator */}
            <div className="mb-3">
              <div className="mb-2">
                <div className="flex items-center">
                  <div className={`flex h-6 w-6 items-center justify-center rounded-full border-2 text-xs ${
                    step >= 1 ? 'border-primary-600 bg-primary-600 text-white' : 'border-gray-300 text-gray-500'
                  }`}>
                    1
                  </div>
                  <div className={`flex-1 border-t-2 ${
                    step > 1 ? 'border-primary-600' : 'border-gray-300'
                  }`}></div>
                  <div className={`flex h-6 w-6 items-center justify-center rounded-full border-2 text-xs ${
                    step >= 2 ? 'border-primary-600 bg-primary-600 text-white' : 'border-gray-300 text-gray-500'
                  }`}>
                    2
                  </div>
                  <div className={`flex-1 border-t-2 ${
                    step > 2 ? 'border-primary-600' : 'border-gray-300'
                  }`}></div>
                  <div className={`flex h-6 w-6 items-center justify-center rounded-full border-2 text-xs ${
                    step >= 3 ? 'border-primary-600 bg-primary-600 text-white' : 'border-gray-300 text-gray-500'
                  }`}>
                  3
                </div>
              </div>
              <div className="mt-1 flex justify-between text-xs text-gray-600 dark:text-gray-400">
                <div>{t('reservation.selectTrip')}</div>
                <div>{t('reservation.selectCustomers')}</div>
                <div>{t('reservation.paymentDetails')}</div>
              </div>
            </div>
          </div>
          
          {/* Modal body - step 1: Trip selection */}
          {step === 1 && (
            <div className="space-y-2">
              <h4 className="text-base font-medium text-gray-900 dark:text-white mb-2">
                {t('reservation.selectTrip')}
              </h4>
              
              {/* Compact Search and Filter Section */}
              <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-2 space-y-2">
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
                    value={tripSearchTerm}
                    onChange={(e) => setTripSearchTerm(e.target.value)}
                    className={`block w-full ${isRTL ? 'pr-10 pl-4' : 'pl-10 pr-4'} py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500 transition-all duration-200`}
                  />
                </div>

                {/* Compact basic filters row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {/* Status filter */}
                  <select 
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500 transition-all duration-200"
                  >
                    <option value="all">{t('common.status')}: {t('common.all')}</option>
                    <option value="active">{t('trip.status.active')}</option>
                    <option value="completed">{t('trip.status.completed')}</option>
                    <option value="canceled">{t('trip.status.canceled')}</option>
                  </select>

                  {/* Season filter */}
                  <SeasonSelector
                    value={seasonFilter}
                    onChange={setSeasonFilter}
                    placeholder={`${t('trip.season')}: ${t('common.all')}`}
                    showAllOption={true}
                    className="w-full text-sm"
                  />

                  {/* Advanced filters toggle */}
                  <button 
                    onClick={toggleAdvancedFilters}
                    className="flex items-center justify-center gap-2 px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-primary-500 transition-all duration-200"
                  >
                    <svg 
                      className={`h-4 w-4 transition-transform duration-200 ${showAdvancedFilters ? 'rotate-180' : ''}`} 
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
                  <div className="pt-4 border-t border-gray-200 dark:border-gray-600">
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
                            className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500 transition-all duration-200"
                          />
                          <input
                            type="date"
                            placeholder={t('common.endDate')}
                            value={dateRangeFilter.end}
                            onChange={(e) => setDateRangeFilter(prev => ({ ...prev, end: e.target.value }))}
                            className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500 transition-all duration-200"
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
                            className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500 transition-all duration-200"
                          />
                          <input
                            type="number"
                            placeholder={t('common.maxPrice')}
                            value={priceRangeFilter.max}
                            onChange={(e) => setPriceRangeFilter(prev => ({ ...prev, max: e.target.value }))}
                            className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500 transition-all duration-200"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Clear filters button */}
                    <div className="mt-4 flex justify-end">
                      <button
                        onClick={handleClearTripFilters}
                        className="flex items-center gap-2 px-4 py-2 text-sm bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-300 rounded-md hover:bg-gray-300 dark:hover:bg-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500 transition-all duration-200"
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

              {/* Compact results info */}
              <div className="text-xs text-gray-600 dark:text-gray-400 mb-1">
                {t('common.showing')}: <span className="font-semibold">{filteredTrips.length}</span> {t('common.results')}
              </div>
              
              {/* Compact Trip Selection Grid */}
              <div className="max-h-[30vh] overflow-y-auto">
                {isLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-600 border-t-transparent"></div>
                  </div>
                ) : filteredTrips.length > 0 ? (
                  <div className="grid gap-2 md:grid-cols-2">
                    {filteredTrips.map(trip => (
                    <div 
                      key={trip.id}
                      className={`cursor-pointer rounded-lg border p-2 transition-colors ${
                          selectedTrip?.id === trip.id 
                            ? 'border-primary-500 bg-primary-50 dark:border-primary-500 dark:bg-primary-900' 
                            : 'border-gray-200 hover:border-primary-300 hover:bg-primary-50 dark:border-gray-700 dark:hover:border-primary-700 dark:hover:bg-gray-700'
                        }`}
                      onClick={() => handleTripSelect(trip)}
                    >
                      <div className="flex items-center justify-between">
                        <h5 className="text-sm font-medium text-gray-900 dark:text-white">{trip.location}</h5>
                        <span className="rounded bg-green-100 px-1 py-0.5 text-xs font-medium text-green-800 dark:bg-green-900 dark:text-green-200">
                          {trip.available_seats}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">
                        {formatDate(trip.departure_date)}
                      </p>
                      <p className="text-xs text-gray-600 dark:text-gray-400">
                        {formatDate(trip.return_date) || t('common.notAvailable')}
                      </p>
                      <p className="mt-1 text-sm font-bold text-gray-900 dark:text-white">
                        {formatPrice(trip.price)}
                      </p>
                    </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-lg border border-gray-200 p-6 text-center dark:border-gray-700">
                    <p className="text-gray-500 dark:text-gray-400">
                      {filteredTrips.length === 0 && trips.length > 0 
                        ? t('common.noMatchingResults') 
                        : t('trip.noActiveTrips')
                      }
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
          
          {/* Modal body - step 2: Customer selection */}
          {step === 2 && (
            <div className="max-h-[40vh] overflow-y-auto p-2">
              <h4 className="mb-2 text-base font-medium text-gray-900 dark:text-white">
                {t('reservation.selectCustomers')}
              </h4>
              
              <div className="mb-2">
                <label className="block text-xs font-medium text-gray-700 dark:text-white">
                  {t('trip.selected')}: <span className="font-bold">{selectedTrip.location}</span> ({formatDate(selectedTrip.departure_date)})
                </label>
                <p className="text-xs text-gray-600 dark:text-gray-400">
                  {t('reservation.maxCustomers')}: {selectedTrip.available_seats}
                </p>
              </div>
              
              <div className="mb-2">
                <label className="mb-1 block text-xs font-medium text-gray-700 dark:text-white">
                  {t('common.search')}
                </label>
                <input
                  type="text"
                  className="block w-full rounded-md border border-gray-300 bg-white p-2 text-gray-900 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                  placeholder={t('customer.searchPlaceholder')}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-600 border-t-transparent"></div>
                </div>
              ) : (
                <>
                  <div className="mb-4">
                    <h5 className="mb-2 text-sm font-medium text-gray-700 dark:text-white">
                      {t('reservation.selectedCustomers')} ({selectedCustomers.length})
                    </h5>
                    <div className="flex flex-wrap gap-2">
                      {selectedCustomers.length > 0 ? (
                        selectedCustomers.map(customer => (
                          <div 
                            key={`selected-${customer.id}`}
                            className="flex items-center rounded-lg bg-primary-100 px-3 py-2 text-sm text-primary-800 dark:bg-primary-900 dark:text-primary-200"
                          >
                                                          <div className="w-6 h-6 rounded-full overflow-hidden bg-gray-100 dark:bg-gray-800 border border-primary-200 dark:border-primary-700 mr-2 flex-shrink-0">
                              {customer.image_path ? (
                                <img
                                  src={`file://${customer.image_path}`}
                                  alt={`${customer.name} ${customer.surname}`}
                                  className="w-full h-full object-cover"
                                  onError={(e) => {
                                    e.target.onerror = null;
                                    e.target.style.display = 'none';
                                    e.target.nextSibling.style.display = 'flex';
                                  }}
                                />
                              ) : null}
                              <div className={`w-full h-full flex items-center justify-center ${customer.image_path ? 'hidden' : ''}`}>
                                <svg className="w-3 h-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                </svg>
                              </div>
                            </div>
                            <span>{customer.name} {customer.surname}</span>
                            <button 
                              type="button"
                              className="ml-2 inline-flex h-4 w-4 items-center justify-center rounded-full text-primary-400 hover:bg-primary-200 hover:text-primary-600 dark:text-primary-300 dark:hover:bg-primary-800"
                              onClick={() => handleCustomerToggle(customer)}
                            >
                              <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd"></path>
                              </svg>
                            </button>
                          </div>
                        ))
                      ) : (
                        <span className="text-sm italic text-gray-500 dark:text-gray-400">
                          {t('reservation.noCustomersSelected')}
                        </span>
                      )}
                    </div>
                  </div>
                  
                  <div className="divide-y divide-gray-200 dark:divide-gray-700">
                    {filteredCustomers.length > 0 ? (
                      filteredCustomers.map(customer => (
                        <div 
                          key={customer.id}
                          className="flex cursor-pointer items-center py-3 px-2 hover:bg-gray-50 dark:hover:bg-gray-700"
                          onClick={() => handleCustomerToggle(customer)}
                        >
                          <input
                            type="checkbox"
                                                          className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                            checked={selectedCustomers.some(c => c.id === customer.id)}
                            readOnly
                          />
                          <div className="ml-3 flex items-center space-x-3">
                            <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-100 dark:bg-gray-800 border border-gray-300 dark:border-gray-600 flex-shrink-0">
                              {customer.image_path ? (
                                <img
                                  src={`file://${customer.image_path}`}
                                  alt={`${customer.name} ${customer.surname}`}
                                  className="w-full h-full object-cover"
                                  onError={(e) => {
                                    e.target.onerror = null;
                                    e.target.style.display = 'none';
                                    e.target.nextSibling.style.display = 'flex';
                                  }}
                                />
                              ) : null}
                              <div className={`w-full h-full flex items-center justify-center ${customer.image_path ? 'hidden' : ''}`}>
                                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                </svg>
                              </div>
                            </div>
                            <div>
                              <p className="font-medium text-gray-900 dark:text-white">
                                {customer.name} {customer.surname}
                              </p>
                              <p className="text-sm text-gray-500 dark:text-gray-400">
                                {customer.passport_number}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="py-4 text-center text-gray-500 dark:text-gray-400">
                        {t('customer.noCustomersFound')}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
          
          {/* Modal body - step 3: Payment details */}
          {step === 3 && (
            <div className="max-h-[40vh] overflow-y-auto p-2">
              <h4 className="mb-2 text-base font-medium text-gray-900 dark:text-white">
                {t('reservation.paymentDetails')}
              </h4>
              
              <div className="space-y-2">
                {/* Compact trip summary */}
                <div className="rounded-lg border border-gray-200 bg-gray-50 p-2 dark:border-gray-700 dark:bg-gray-800">
                  <h5 className="mb-1 text-sm font-medium text-gray-900 dark:text-white">
                    {t('trip.details')}
                  </h5>
                  <p className="text-gray-700 dark:text-gray-300">
                    <span className="font-medium">{t('trip.location')}:</span> {selectedTrip.location}
                  </p>
                  <p className="text-gray-700 dark:text-gray-300">
                    <span className="font-medium">{t('trip.departureDate')}:</span> {formatDate(selectedTrip.departure_date)}
                  </p>
                  <p className="text-gray-700 dark:text-gray-300">
                    <span className="font-medium">{t('customer.name')}:</span> {selectedCustomers.map(c => `${c.name} ${c.surname}`).join(', ')}
                  </p>
                  <p className="text-gray-700 dark:text-gray-300">
                    <span className="font-medium">{t('common.count')}:</span> {selectedCustomers.length}
                  </p>
                </div>
                
                {/* Price adjustment */}
                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-white">
                    {t('reservation.originalPrice')}: {formatPrice(formData.original_price * selectedCustomers.length)}
                  </label>
                  <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-white">
                    {t('reservation.adjustedPrice')}
                  </label>
                  <input
                    type="number"
                    className="block w-full rounded-md border border-gray-300 bg-white p-2 text-gray-900 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                    value={formData.adjusted_price}
                    onChange={handlePriceAdjustment}
                  />
                </div>
                
                {/* Agent (Intermediary) Selection */}
                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-white">
                    🤝 {t('agent.title', 'العميل / الوسيط')} ({t('common.optional', 'اختياري')})
                  </label>
                  <select
                    className="block w-full rounded-md border border-gray-300 bg-white p-2 text-gray-900 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white font-medium"
                    value={formData.agent_id}
                    onChange={(e) => setFormData(prev => ({ ...prev, agent_id: e.target.value }))}
                  >
                    <option value="">-- {t('agent.noAgent', 'بدون وسيط (حجز مباشر)')} --</option>
                    {agents.map(ag => (
                      <option key={ag.id} value={ag.id}>
                        {ag.name} {ag.phone ? `(${ag.phone})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Payment type */}
                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-white">
                    {t('reservation.paymentType.title')}
                  </label>
                  <select
                    className="block w-full rounded-md border border-gray-300 bg-white p-2 text-gray-900 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                    value={formData.payment_type}
                    onChange={handlePaymentTypeChange}
                  >
                    <option value="full">{t('reservation.paymentType.full')}</option>
                    <option value="installments">{t('reservation.paymentType.installments')}</option>
                    <option value="debit">{t('reservation.paymentType.debit')}</option>
                  </select>
                </div>

                {/* Room Type Selection */}
                {selectedTrip?.room_types && (
                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-white">
                      {t('reservation.roomType')}
                    </label>
                    <select
                      className="block w-full rounded-md border border-gray-300 bg-white p-2 text-gray-900 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                      value={formData.room_type}
                      onChange={handleRoomTypeChange}
                    >
                      <option value="">{t('reservation.selectRoomType')}</option>
                      {JSON.parse(selectedTrip.room_types || '[]').map(roomType => (
                        <option key={roomType} value={roomType}>
                          {t(`trip.roomTypeOptions.${roomType}`)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Food Option Selection */}
                {selectedTrip?.food_options && (
                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-white">
                      {t('reservation.foodOption')}
                    </label>
                    <select
                      className="block w-full rounded-md border border-gray-300 bg-white p-2 text-gray-900 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                      value={formData.food_option}
                      onChange={handleFoodOptionChange}
                    >
                      <option value="">{t('reservation.selectFoodOption')}</option>
                      {JSON.parse(selectedTrip.food_options || '[]').map(foodOption => (
                        <option key={foodOption} value={foodOption}>
                          {t(`trip.foodOptionsList.${foodOption}`)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Initial Payment */}
                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-white">
                    {t('reservation.initialPayment')}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className="block w-full rounded-md border border-gray-300 bg-white p-2 text-gray-900 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                    value={formData.initial_payment}
                    onChange={handleInitialPaymentChange}
                    placeholder="0.00"
                  />
                </div>

                {/* Retail Payment Configuration (for installments) */}
                {formData.payment_type === 'installments' && (
                  <>
                    <div>
                      <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-white">
                        {t('reservation.retailPaymentAmount')}
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        className="block w-full rounded-md border border-gray-300 bg-white p-2 text-gray-900 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                        value={formData.retail_payment_amount}
                        onChange={handleRetailPaymentAmountChange}
                        placeholder="0.00"
                      />
                    </div>
                    
                    <div>
                      <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-white">
                        {t('reservation.retailPaymentStartDate')}
                      </label>
                      <input
                        type="date"
                        className="block w-full rounded-md border border-gray-300 bg-white p-2 text-gray-900 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                        value={formData.retail_payment_start_date}
                        onChange={handleRetailPaymentStartDateChange}
                        min={selectedTrip?.return_date ? 
                          new Date(new Date(selectedTrip.return_date).getTime() + 24*60*60*1000).toISOString().split('T')[0] : 
                          new Date().toISOString().split('T')[0]
                        }
                      />
                      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                        {t('reservation.retailPaymentNote')}
                      </p>
                    </div>
                  </>
                )}
                
                {/* Notes */}
                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-white">
                    {t('reservation.notes')}
                  </label>
                  <textarea
                    className="block w-full rounded-md border border-gray-300 bg-white p-2 text-gray-900 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                    rows="3"
                    value={formData.notes}
                    onChange={handleNotesChange}
                  ></textarea>
                </div>
              </div>
            </div>
          )}
          </div>
          
          {/* Compact modal footer */}
          <div className="bg-gray-50 dark:bg-gray-700 px-2 py-2 sm:px-4 sm:py-3 sm:flex sm:flex-row-reverse border-t border-gray-200 dark:border-gray-600 flex-shrink-0">
            <div className="flex items-center space-x-2">
              {step < 3 ? (
                <button
                  type="button"
                  className={`inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-primary-600 text-base font-medium text-white hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 sm:text-sm transition-all duration-200 ${
                    isLoading ? 'opacity-75 cursor-not-allowed' : ''
                  }`}
                  onClick={handleNextStep}
                  disabled={isLoading}
                >
                  {t('common.next')}
                </button>
              ) : (
                <button
                  type="button"
                  className={`inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-primary-600 text-base font-medium text-white hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 sm:text-sm transition-all duration-200 ${
                    isLoading ? 'opacity-75 cursor-not-allowed' : ''
                  }`}
                  onClick={handleSubmit}
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <span className="flex items-center">
                      <svg className={`animate-spin h-4 w-4 text-white ${isRTL ? 'ml-2 -mr-1' : '-ml-1 mr-2'}`} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      {t('common.loading')}
                    </span>
                  ) : reservation ? t('common.update') : t('common.save')}
                </button>
              )}
              
              <button
                type="button"
                className={`inline-flex justify-center rounded-md border border-gray-300 dark:border-gray-600 shadow-sm px-4 py-2 bg-white dark:bg-gray-800 text-base font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 sm:text-sm transition-all duration-200`}
                onClick={handleClose}
                disabled={isLoading}
              >
                {t('common.cancel')}
              </button>
              
              {step > 1 && (
                <button
                  type="button"
                  className={`inline-flex justify-center rounded-md border border-gray-300 dark:border-gray-600 shadow-sm px-4 py-2 bg-white dark:bg-gray-800 text-base font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 sm:text-sm transition-all duration-200`}
                  onClick={handlePrevStep}
                  disabled={isLoading}
                >
                  {t('common.back')}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReservationModal; 
