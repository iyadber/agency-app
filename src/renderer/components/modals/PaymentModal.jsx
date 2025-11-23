import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { formatCurrencySync, formatDateSync } from '../../utils/formatters';
import { calculateTotalPaidUpToDate, computeRemainingBalance } from '../../utils/payments';

const PaymentModal = ({ isOpen, onClose, payment = null, onSave }) => {
  const { t, i18n } = useTranslation();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [reservations, setReservations] = useState([]);
  const [filteredReservations, setFilteredReservations] = useState([]);
  const [isLoadingReservations, setIsLoadingReservations] = useState(false);
  const [showAllReservations, setShowAllReservations] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const [isRTL, setIsRTL] = useState(false);

  // Drag functionality state
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [initialMousePos, setInitialMousePos] = useState({ x: 0, y: 0 });
  const [modalPosition, setModalPosition] = useState({ x: 0, y: 0 });

  // Advanced search and filter states
  const [searchTerm, setSearchTerm] = useState('');
  const [isReservationSelectorOpen, setIsReservationSelectorOpen] = useState(false);
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('all');
  const [destinationFilter, setDestinationFilter] = useState('');
  const [priceRangeFilter, setPriceRangeFilter] = useState({ min: '', max: '' });
  const [dateRangeFilter, setDateRangeFilter] = useState({ start: '', end: '' });
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [sortBy, setSortBy] = useState('reservation_date');
  const [sortOrder, setSortOrder] = useState('desc');

  const [formData, setFormData] = useState({
    reservation_id: '',
    amount: '',
    payment_method: 'hand',
    reference_number: '',
    recipe_number: '',
    notes: '',
  });

  const [selectedReservation, setSelectedReservation] = useState(null);
  const [formErrors, setFormErrors] = useState({});

  // Check if current language is RTL
  useEffect(() => {
    setIsRTL(i18n.language === 'ar');
  }, [i18n.language]);

  // Reset modal position when opening
  useEffect(() => {
    if (isOpen) {
      setModalPosition({ x: 0, y: 0 });
      setIsDragging(false);
    }
  }, [isOpen]);

  // Drag event handlers
  const handleMouseDown = useCallback((e) => {
    if (e.target.closest('button') || e.target.closest('input') || e.target.closest('select') || e.target.closest('textarea')) {
      return; // Don't start drag if clicking on interactive elements
    }
    
    setIsDragging(true);
    setInitialMousePos({ x: e.clientX, y: e.clientY });
    setDragOffset({ x: modalPosition.x, y: modalPosition.y });
    e.preventDefault();
  }, [modalPosition]);

  const handleMouseMove = useCallback((e) => {
    if (!isDragging) return;
    
    const deltaX = e.clientX - initialMousePos.x;
    const deltaY = e.clientY - initialMousePos.y;
    
    setModalPosition({
      x: dragOffset.x + deltaX,
      y: dragOffset.y + deltaY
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
      
      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDragging, handleMouseMove, handleMouseUp]);

  // Fetch reservations function
  const fetchReservations = async () => {
    try {
      setIsLoadingReservations(true);
      const response = await window.api.reservations.getAll();
      
      if (response.success) {
        setReservations(response.data || []);
      } else {
        console.error('Failed to fetch reservations:', response.error);
        setError(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error fetching reservations:', err);
      setError(err.message || t('common.error'));
    } finally {
      setIsLoadingReservations(false);
    }
  };

  // Initialize form and fetch reservations on modal open
  useEffect(() => {
    if (isOpen) {
      const initializeForm = async () => {
        if (payment) {
          setShowAllReservations(true);
          setFormData({
            reservation_id: payment.reservation_id || '',
            amount: payment.amount ? String(payment.amount) : '',
            payment_method: payment.payment_method || 'hand',
            reference_number: payment.reference_number || '',
            recipe_number: payment.recipe_number || '',
            notes: payment.notes || '',
          });
        } else {
          setShowAllReservations(false);
          // For new payments, auto-generate the next recipe number
          const nextRecipeNumber = await fetchNextRecipeNumber();
          setFormData({
            reservation_id: '',
            amount: '',
            payment_method: 'hand',
            reference_number: '',
            recipe_number: nextRecipeNumber,
            notes: '',
          });
        }
        
        // Reset filters
        setSearchTerm('');
        setPaymentStatusFilter('all');
        setDestinationFilter('');
        setPriceRangeFilter({ min: '', max: '' });
        setDateRangeFilter({ start: '', end: '' });
        setShowAdvancedFilters(false);
        
        fetchReservations();
      };
      
      initializeForm();
    }
  }, [isOpen, payment]);

  // Fetch reservations when showAllReservations changes
  useEffect(() => {
    if (isOpen) {
      fetchReservations();
    }
  }, [showAllReservations, isOpen]);

  // Apply filters and search when dependencies change
  useEffect(() => {
    filterAndSortReservations();
  }, [reservations, searchTerm, paymentStatusFilter, destinationFilter, priceRangeFilter, dateRangeFilter, sortBy, sortOrder, showAllReservations]);

  // Fetch next recipe number for auto-increment
  const fetchNextRecipeNumber = async () => {
    try {
      const response = await window.api.payments.getAll();
      if (response.success) {
        const payments = response.data || [];
        // Find the highest recipe number (numeric values only)
        const recipeNumbers = payments
          .map(p => p.recipe_number)
          .filter(num => num && !isNaN(parseInt(num)))
          .map(num => parseInt(num));
        
        const maxNumber = recipeNumbers.length > 0 ? Math.max(...recipeNumbers) : 0;
        return (maxNumber + 1).toString();
      }
      return '1'; // Default to 1 if no payments exist
    } catch (err) {
      console.error('Error fetching next recipe number:', err);
      return '1'; // Default to 1 on error
    }
  };

  // Enhanced filtering and sorting function
  const filterAndSortReservations = () => {
    let filtered = [...reservations];

    // Text search across multiple fields
    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      filtered = filtered.filter(res => {
        const customerNames = res.customers.map(c => `${c.customer.name} ${c.customer.surname}`).join(' ').toLowerCase();
        const tripLocation = res.trip?.location?.toLowerCase() || '';
        const reservationId = res.id.toString();
        const notes = res.notes?.toLowerCase() || '';
        
        return customerNames.includes(searchLower) ||
               tripLocation.includes(searchLower) ||
               reservationId.includes(searchLower) ||
               notes.includes(searchLower);
      });
    }

    // Payment status filter
    if (paymentStatusFilter !== 'all') {
      filtered = filtered.filter(res => res.payment_status === paymentStatusFilter);
    }

    // Destination filter
    if (destinationFilter) {
      const destLower = destinationFilter.toLowerCase();
      filtered = filtered.filter(res => 
        res.trip?.location?.toLowerCase().includes(destLower)
      );
    }

    // Price range filter
    if (priceRangeFilter.min || priceRangeFilter.max) {
      filtered = filtered.filter(res => {
        const price = res.adjusted_price;
        const min = priceRangeFilter.min ? parseFloat(priceRangeFilter.min) : 0;
        const max = priceRangeFilter.max ? parseFloat(priceRangeFilter.max) : Infinity;
        return price >= min && price <= max;
      });
    }

    // Date range filter
    if (dateRangeFilter.start || dateRangeFilter.end) {
      filtered = filtered.filter(res => {
        const resDate = new Date(res.reservation_date);
        const startDate = dateRangeFilter.start ? new Date(dateRangeFilter.start) : new Date('1900-01-01');
        const endDate = dateRangeFilter.end ? new Date(dateRangeFilter.end) : new Date('2100-01-01');
        return resDate >= startDate && resDate <= endDate;
      });
    }

    // Sorting
    filtered.sort((a, b) => {
      let aValue, bValue;
      
      switch (sortBy) {
        case 'customer_name':
          aValue = a.customers[0]?.customer?.name || '';
          bValue = b.customers[0]?.customer?.name || '';
          break;
        case 'trip_location':
          aValue = a.trip?.location || '';
          bValue = b.trip?.location || '';
          break;
        case 'adjusted_price':
          aValue = a.adjusted_price;
          bValue = b.adjusted_price;
          break;
        case 'payment_status':
          aValue = a.payment_status;
          bValue = b.payment_status;
          break;
        case 'reservation_date':
        default:
          aValue = new Date(a.reservation_date);
          bValue = new Date(b.reservation_date);
          break;
      }
      
      if (typeof aValue === 'string') {
        return sortOrder === 'asc' ? aValue.localeCompare(bValue) : bValue.localeCompare(aValue);
      } else {
        return sortOrder === 'asc' ? aValue - bValue : bValue - aValue;
      }
    });

    setFilteredReservations(filtered);
  };

  // Get unique destinations for filter dropdown
  const getUniqueDestinations = () => {
    const destinations = reservations.map(res => res.trip?.location).filter(Boolean);
    return [...new Set(destinations)].sort();
  };

  // Quick filter presets
  const quickFilters = [
    {
      label: t('payment.filters.pendingPayments'),
      icon: '⏳',
      action: () => {
        setPaymentStatusFilter('pending');
        setDestinationFilter('');
        setPriceRangeFilter({ min: '', max: '' });
        setDateRangeFilter({ start: '', end: '' });
      }
    },
    {
      label: t('payment.filters.partialPayments'),
      icon: '⚡',
      action: () => {
        setPaymentStatusFilter('partial');
        setDestinationFilter('');
        setPriceRangeFilter({ min: '', max: '' });
        setDateRangeFilter({ start: '', end: '' });
      }
    },
    {
      label: t('payment.filters.highValue'),
      icon: '💰',
      action: () => {
        setPriceRangeFilter({ min: '50000', max: '' });
        setPaymentStatusFilter('all');
        setDestinationFilter('');
        setDateRangeFilter({ start: '', end: '' });
      }
    },
    {
      label: t('payment.filters.recent'),
      icon: '📅',
      action: () => {
        const now = new Date();
        const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        setDateRangeFilter({ 
          start: thirtyDaysAgo.toISOString().split('T')[0], 
          end: now.toISOString().split('T')[0] 
        });
        setPaymentStatusFilter('all');
        setDestinationFilter('');
        setPriceRangeFilter({ min: '', max: '' });
      }
    }
  ];

  // Clear all filters
  const clearAllFilters = () => {
    setSearchTerm('');
    setPaymentStatusFilter('all');
    setDestinationFilter('');
    setPriceRangeFilter({ min: '', max: '' });
    setDateRangeFilter({ start: '', end: '' });
    setSortBy('reservation_date');
    setSortOrder('desc');
  };

  // Check if any filters are active
  const hasActiveFilters = () => {
    return searchTerm !== '' || 
           paymentStatusFilter !== 'all' || 
           destinationFilter !== '' || 
           priceRangeFilter.min !== '' || 
           priceRangeFilter.max !== '' || 
           dateRangeFilter.start !== '' || 
           dateRangeFilter.end !== '';
  };

  // Toggle the showAllReservations state
  const handleShowAllReservationsChange = (e) => {
    setShowAllReservations(e.target.checked);
  };

  // Handle reservation selection
  const handleReservationSelect = (reservation) => {
    setSelectedReservation(reservation);
    setFormData(prev => ({
      ...prev,
      reservation_id: reservation.id
    }));
    setIsReservationSelectorOpen(false);
    
    // For new payments, set the default amount to the remaining balance
    if (!payment) {
      // Use payments util to compute total paid and remaining balance as of now
      const totalPaid = calculateTotalPaidUpToDate(reservation, new Date().toISOString());
      const remainingBalance = computeRemainingBalance(reservation, new Date().toISOString());
      
      setFormData(prev => ({
        ...prev,
        amount: remainingBalance > 0 ? remainingBalance.toFixed(2) : ''
      }));
    }
  };

  // When a reservation is selected, fetch its details
  useEffect(() => {
    const fetchReservationDetails = async () => {
      if (formData.reservation_id && !selectedReservation) {
        try {
          setIsLoadingReservations(true);
          const reservationId = parseInt(formData.reservation_id, 10);
          const response = await window.api.reservations.getById(reservationId);
          
          if (response.success) {
            setSelectedReservation(response.data);
            
            if (!payment) {
              const totalPaid = calculateTotalPaidUpToDate(response.data, new Date().toISOString());
              const remainingBalance = computeRemainingBalance(response.data, new Date().toISOString());
              
              setFormData(prev => ({
                ...prev,
                amount: remainingBalance > 0 ? remainingBalance.toFixed(2) : ''
              }));
            }
          } else {
            setError(response.error || t('common.error'));
          }
        } catch (err) {
          console.error('Error fetching reservation details:', err);
          setError(err.message || t('common.error'));
        } finally {
          setIsLoadingReservations(false);
        }
      }
    };

    fetchReservationDetails();
  }, [formData.reservation_id, payment]);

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

  // Validate form
  const validateForm = () => {
    const errors = {};
    
    if (!formData.reservation_id) {
      errors.reservation_id = t('validation.required');
    }
    
    if (!formData.amount) {
      errors.amount = t('validation.required');
    } else {
      const amount = parseFloat(formData.amount);
      if (isNaN(amount) || amount <= 0) {
        errors.amount = t('validation.positiveNumber');
      }
      
      // Check if amount exceeds the remaining balance
      if (selectedReservation) {
        const totalPaid = calculateTotalPaidUpToDate(selectedReservation, new Date().toISOString());
        const remainingBalance = computeRemainingBalance(selectedReservation, new Date().toISOString());
        
        if (amount > remainingBalance && remainingBalance > 0) {
          errors.amount = t('payment.exceedsRemainingBalance');
        }
      }
    }
    
    if (!formData.payment_method) {
      errors.payment_method = t('validation.required');
    }
    
    // Reference number is required for CCP and gold payment methods
    if ((formData.payment_method === 'CCP' || formData.payment_method === 'gold') 
        && !formData.reference_number) {
      errors.reference_number = t('validation.required');
    }
    
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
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
        // Ensure reservation_id is an integer
        reservation_id: parseInt(formData.reservation_id, 10)
      };
      
      await onSave(paymentData);
      handleClose();
    } catch (err) {
      console.error('Error saving payment:', err);
      setError(err.message || t('common.error'));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Calculate the remaining balance for the selected reservation
  const calculateRemainingBalance = () => {
    if (!selectedReservation) return 0;
    
    const totalPaid = calculateTotalPaidUpToDate(selectedReservation, new Date().toISOString());
    return computeRemainingBalance(selectedReservation, new Date().toISOString());
  };

  // Format price with currency using centralized utility
  const formatPrice = (price) => {
    return formatCurrencySync(price);
  };

  // Get customer names for the selected reservation
  const getCustomerNames = () => {
    if (!selectedReservation || !selectedReservation.customers) return '';
    
    return selectedReservation.customers.map(({ customer }) => 
      `${customer.name} ${customer.surname}`
    ).join(', ');
  };

  // Handle closing with animation
  const handleClose = () => {
    setIsExiting(true);
    setTimeout(() => {
      onClose();
      setIsExiting(false);
    }, 300);
  };

  // Early return if modal is not open
  if (!isOpen) return null;

  return (
    <div 
      className="fixed sticky inset-0 z-50 overflow-y-auto flex items-center justify-center" 
      style={{ display: 'inline' }}
      aria-labelledby="modal-title" 
      role="dialog" 
      aria-modal="true"
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      

      {/* Modal container with perfect centering */}
      <div 
        className="relative z-10 w-full max-w-lg px-4 my-8 mx-auto"
        style={{
          transform: `translate(${modalPosition.x}px, ${modalPosition.y}px)`,
          transition: isDragging ? 'none' : 'transform 0.3s ease-out'
        }}
      >
        {/* Modal panel with animation */}
        <div 
          className={`transform overflow-hidden rounded-xl bg-white dark:bg-gray-800 text-left shadow-xl transition-all duration-300 ease-out ${
            isExiting ? 'opacity-0 scale-95' : 'opacity-100 scale-100'
          }`}
        >
          {/* Modal header with gradient background */}
          <div className="bg-gradient-to-r from-green-600 to-emerald-500 dark:from-green-700 dark:to-emerald-800 px-4 py-4 sm:px-6 flex justify-between items-center cursor-move select-none"
            onMouseDown={handleMouseDown}
          >
            <h3 className="text-lg font-bold leading-6 text-white" id="modal-title">
              {payment ? t('payment.editPayment') : t('payment.addNew')}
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
          <div className="bg-white dark:bg-gray-800 px-4 pt-5 pb-4 sm:p-6 sm:pb-4 max-h-[calc(100vh-200px)] overflow-y-auto">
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

            {/* Payment form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Show All Reservations Toggle */}
              <div className="flex items-center p-3 bg-gray-50 dark:bg-gray-700 rounded-lg mb-2">
                <input
                  type="checkbox"
                  id="showAllReservations"
                  checked={showAllReservations}
                  onChange={handleShowAllReservationsChange}
                  className="h-4 w-4 text-green-600 focus:ring-green-500 border-gray-300 rounded dark:bg-gray-600 dark:border-gray-500"
                />
                <label htmlFor="showAllReservations" className="ml-2 text-sm text-gray-700 dark:text-gray-300">
                  {t('payment.showAllReservations')}
                </label>
              </div>

              <div className="space-y-4">
                {/* Advanced Reservation Selection */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    {t('payment.selectReservation')} <span className="text-red-500">*</span>
                  </label>
                  
                  {/* Selected Reservation Display or Selection Button */}
                  {selectedReservation ? (
                    <div className="bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border border-green-200 dark:border-green-700 rounded-lg p-4 mb-2">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <div className="flex items-center space-x-2">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-800 dark:text-green-100">
                              #{selectedReservation.id}
                            </span>
                            <span className="text-sm font-semibold text-gray-900 dark:text-white">
                              {selectedReservation.trip?.location}
                            </span>
                  </div>
                          <div className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                            {getCustomerNames()}
                </div>
                          <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="text-gray-500 dark:text-gray-400">{t('reservation.adjustedPrice')}:</span> 
                              <span className="ml-1 font-medium text-gray-900 dark:text-white">
                          {formatPrice(selectedReservation.adjusted_price)}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-500 dark:text-gray-400">{t('payment.remaining')}:</span> 
                        <span className={`ml-1 font-semibold ${calculateRemainingBalance() > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-green-600 dark:text-green-400'}`}>
                          {formatPrice(calculateRemainingBalance())}
                        </span>
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setIsReservationSelectorOpen(true)}
                          className="ml-4 inline-flex items-center px-3 py-2 border border-gray-300 dark:border-gray-600 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 transition-colors"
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
                      onClick={() => setIsReservationSelectorOpen(true)}
                      className={`w-full p-4 border-2 border-dashed rounded-lg text-center hover:border-green-300 dark:hover:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-colors ${
                        formErrors.reservation_id ? 'border-red-300 dark:border-red-600' : 'border-gray-300 dark:border-gray-600'
                      }`}
                      disabled={isSubmitting}
                    >
                      <div className="flex flex-col items-center space-y-2">
                        <svg className="h-8 w-8 text-gray-400 dark:text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                        </svg>
                        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                          {t('payment.selectReservation')}
                        </span>
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          {t('payment.clickToSelectReservation')}
                        </span>
                      </div>
                    </button>
                  )}
                  
                  {formErrors.reservation_id && (
                    <p className="mt-1 text-sm text-red-600 dark:text-red-400">{formErrors.reservation_id}</p>
                  )}
                </div>

                {/* Advanced Reservation Selector Modal */}
                {isReservationSelectorOpen && (
                  <div className="fixed inset-0 z-50 overflow-y-auto" aria-labelledby="reservation-selector-title" role="dialog" aria-modal="true">
                    <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
                      <div className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity" onClick={() => setIsReservationSelectorOpen(false)}></div>
                      
                      <div className="relative inline-block align-bottom bg-white dark:bg-gray-800 rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-6xl sm:w-full">
                        {/* Header */}
                        <div className="bg-gradient-to-r from-green-600 to-emerald-500 dark:from-green-700 dark:to-emerald-800 px-6 py-4">
                          <div className="flex items-center justify-between">
                            <h3 className="text-lg font-bold text-white" id="reservation-selector-title">
                              {t('payment.selectReservation')}
                            </h3>
                            <button
                              type="button"
                              className="rounded-full bg-transparent text-white hover:bg-white hover:bg-opacity-20 focus:outline-none p-2 transition-colors"
                              onClick={() => setIsReservationSelectorOpen(false)}
                            >
                              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                              </svg>
                            </button>
                          </div>
                        </div>

                        {/* Search and Filters */}
                        <div className="bg-gray-50 dark:bg-gray-700 px-6 py-4 border-b border-gray-200 dark:border-gray-600">
                          {/* Quick Filters */}
                          <div className="flex flex-wrap gap-2 mb-4">
                            {quickFilters.map((filter, index) => (
                              <button
                                key={index}
                                onClick={filter.action}
                                className="inline-flex items-center px-3 py-1.5 text-sm font-medium rounded-full bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-green-500 transition-all duration-200"
                              >
                                <span className="mr-1.5">{filter.icon}</span>
                                {filter.label}
                              </button>
                            ))}
                          </div>

                          {/* Main Search */}
                          <div className="relative mb-4">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                              <svg className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                              </svg>
                            </div>
                            <input
                              type="text"
                              placeholder={t('payment.searchReservationsPlaceholder')}
                              value={searchTerm}
                              onChange={(e) => setSearchTerm(e.target.value)}
                              className="block w-full pl-10 pr-12 py-3 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all duration-200"
                            />
                            {searchTerm && (
                              <button
                                onClick={() => setSearchTerm('')}
                                className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                              >
                                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                              </button>
                            )}
                          </div>

                          {/* Advanced Filters Toggle */}
                          <div className="flex items-center justify-between">
                            <button
                              onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                              className="inline-flex items-center px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
                            >
                              <svg className={`h-4 w-4 mr-2 transition-transform duration-200 ${showAdvancedFilters ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                              </svg>
                              {showAdvancedFilters ? t('payment.filters.hideAdvanced') : t('payment.filters.showAdvanced')}
                            </button>
                            
                            <div className="flex items-center space-x-2 text-sm text-gray-600 dark:text-gray-400">
                              <span>{filteredReservations.length} {t('common.results')}</span>
                              {hasActiveFilters() && (
                                <button
                                  onClick={clearAllFilters}
                                  className="inline-flex items-center px-2 py-1 text-xs font-medium rounded text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30 transition-colors"
                                >
                                  <svg className="h-3 w-3 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                  </svg>
                                  {t('payment.filters.clearAll')}
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Advanced Filters Panel */}
                          {showAdvancedFilters && (
                            <div className="mt-4 p-4 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-600 space-y-4">
                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                {/* Payment Status Filter */}
                                <div>
                                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                    {t('payment.paymentStatus')}
                                  </label>
                                  <select
                                    value={paymentStatusFilter}
                                    onChange={(e) => setPaymentStatusFilter(e.target.value)}
                                    className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-green-500"
                                  >
                                    <option value="all">{t('payment.filters.allStatus')}</option>
                                    <option value="pending">{t('payment.status.pending')}</option>
                                    <option value="partial">{t('payment.status.partial')}</option>
                                    <option value="completed">{t('payment.status.completed')}</option>
                                  </select>
                                </div>

                                {/* Destination Filter */}
                                <div>
                                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                    {t('trip.destination')}
                                  </label>
                                  <select
                                    value={destinationFilter}
                                    onChange={(e) => setDestinationFilter(e.target.value)}
                                    className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-green-500"
                                  >
                                    <option value="">{t('payment.filters.allDestinations')}</option>
                                    {getUniqueDestinations().map(dest => (
                                      <option key={dest} value={dest}>{dest}</option>
                                    ))}
                                  </select>
                                </div>

                                {/* Sort By */}
                                <div>
                                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                    {t('payment.filters.sortBy')}
                                  </label>
                                  <select
                                    value={sortBy}
                                    onChange={(e) => setSortBy(e.target.value)}
                                    className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-green-500"
                                  >
                                    <option value="reservation_date">{t('reservation.date')}</option>
                                    <option value="customer_name">{t('customer.name')}</option>
                                    <option value="trip_location">{t('trip.location')}</option>
                                    <option value="adjusted_price">{t('reservation.adjustedPrice')}</option>
                                    <option value="payment_status">{t('payment.paymentStatus')}</option>
                                  </select>
                                </div>

                                {/* Sort Order */}
                                <div>
                                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                    {t('payment.filters.sortOrder')}
                                  </label>
                                  <select
                                    value={sortOrder}
                                    onChange={(e) => setSortOrder(e.target.value)}
                                    className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-green-500"
                                  >
                                    <option value="desc">{t('payment.filters.descending')}</option>
                                    <option value="asc">{t('payment.filters.ascending')}</option>
                                  </select>
                                </div>
                              </div>

                              {/* Price Range */}
                              <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                  {t('payment.priceRange')}
                                </label>
                                <div className="grid grid-cols-2 gap-2">
                                  <input
                                    type="number"
                                    placeholder={t('payment.filters.minPrice')}
                                    value={priceRangeFilter.min}
                                    onChange={(e) => setPriceRangeFilter(prev => ({ ...prev, min: e.target.value }))}
                                    className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-green-500"
                                  />
                                  <input
                                    type="number"
                                    placeholder={t('payment.filters.maxPrice')}
                                    value={priceRangeFilter.max}
                                    onChange={(e) => setPriceRangeFilter(prev => ({ ...prev, max: e.target.value }))}
                                    className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-green-500"
                                  />
                                </div>
                              </div>

                              {/* Date Range */}
                              <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                  {t('payment.dateRange')}
                                </label>
                                <div className="grid grid-cols-2 gap-2">
                                  <input
                                    type="date"
                                    value={dateRangeFilter.start}
                                    onChange={(e) => setDateRangeFilter(prev => ({ ...prev, start: e.target.value }))}
                                    className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-green-500"
                                  />
                                  <input
                                    type="date"
                                    value={dateRangeFilter.end}
                                    onChange={(e) => setDateRangeFilter(prev => ({ ...prev, end: e.target.value }))}
                                    className="block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-green-500"
                                  />
                                </div>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Reservations List */}
                        <div className="max-h-96 overflow-y-auto bg-white dark:bg-gray-800">
                          {isLoadingReservations ? (
                            <div className="flex items-center justify-center py-12">
                              <div className="animate-spin rounded-full h-8 w-8 border-4 border-green-200 border-t-green-600"></div>
                              <span className="ml-3 text-gray-600 dark:text-gray-400">{t('common.loading')}</span>
                            </div>
                          ) : filteredReservations.length > 0 ? (
                            <div className="divide-y divide-gray-200 dark:divide-gray-700">
                              {filteredReservations.map(reservation => {
                                const customerNames = reservation.customers.map(c => `${c.customer.name} ${c.customer.surname}`);
                                const totalPaid = calculateTotalPaidUpToDate(reservation, new Date().toISOString());
                                const remainingBalance = computeRemainingBalance(reservation, new Date().toISOString());
                                
                                return (
                                  <div
                                    key={reservation.id}
                                    onClick={() => handleReservationSelect(reservation)}
                                    className="p-4 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer transition-colors group"
                                  >
                                    <div className="flex items-center justify-between">
                                      <div className="flex-1 min-w-0">
                                        <div className="flex items-center space-x-3">
                                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-800 dark:text-green-100">
                                            #{reservation.id}
                                          </span>
                                          <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                                            reservation.payment_status === 'completed' 
                                              ? 'bg-green-100 text-green-800 dark:bg-green-800 dark:text-green-100'
                                              : reservation.payment_status === 'partial'
                                              ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-800 dark:text-yellow-100'
                                              : 'bg-red-100 text-red-800 dark:bg-red-800 dark:text-red-100'
                                          }`}>
                                            {t(`payment.status.${reservation.payment_status}`)}
                                          </span>
                                        </div>
                                        <h4 className="mt-2 text-sm font-semibold text-gray-900 dark:text-white">
                                          {reservation.trip?.location}
                                        </h4>
                                        <p className="text-sm text-gray-600 dark:text-gray-400">
                                          {customerNames.join(', ')}
                                        </p>
                                        <div className="mt-2 grid grid-cols-3 gap-4 text-xs text-gray-500 dark:text-gray-400">
                                          <div>
                                            <span className="font-medium">{t('reservation.adjustedPrice')}:</span>
                                            <br />
                                            <span className="text-gray-900 dark:text-white font-semibold">
                                              {formatPrice(reservation.adjusted_price)}
                                            </span>
                                          </div>
                                          <div>
                                            <span className="font-medium">{t('payment.totalPaid')}:</span>
                                            <br />
                                            <span className="text-gray-900 dark:text-white font-semibold">
                                              {formatPrice(totalPaid)}
                                            </span>
                                          </div>
                                          <div>
                                            <span className="font-medium">{t('payment.remaining')}:</span>
                                            <br />
                                            <span className={`font-semibold ${remainingBalance > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-green-600 dark:text-green-400'}`}>
                                              {formatPrice(remainingBalance)}
                                            </span>
                                          </div>
                                        </div>
                                      </div>
                                      <div className="ml-4 flex-shrink-0">
                                        <svg className="h-5 w-5 text-gray-400 group-hover:text-green-500 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                        </svg>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="flex flex-col items-center justify-center py-12">
                              <svg className="h-12 w-12 text-gray-400 dark:text-gray-500 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                              </svg>
                              <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
                                {hasActiveFilters() ? t('payment.noResultsFound') : t('payment.noReservationsAvailable')}
                              </h3>
                              <p className="text-sm text-gray-500 dark:text-gray-400 text-center max-w-md">
                                {hasActiveFilters() 
                                  ? t('payment.tryAdjustingFilters')
                                  : t('payment.noReservationsMessage')
                                }
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Amount */}
                  <div>
                    <label htmlFor="amount" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      {t('payment.amount')} <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                        <span className="text-gray-500 dark:text-gray-400 sm:text-sm">DZD</span>
                      </div>
                      <input
                        type="text"
                        id="amount"
                        name="amount"
                        value={formData.amount}
                        onChange={handleChange}
                        placeholder="0.00"
                        className={`block w-full rounded-lg border shadow-sm py-2.5 pl-10 pr-3 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:border-green-500 focus:ring-green-500 ${
                          formErrors.amount ? 'border-red-500 dark:border-red-500' : 'border-gray-300 dark:border-gray-600'
                        } ${isSubmitting ? 'opacity-70' : ''} transition-colors duration-200`}
                        disabled={isSubmitting}
                      />
                    </div>
                    {formErrors.amount && (
                      <p className="mt-1 text-sm text-red-600 dark:text-red-400">{formErrors.amount}</p>
                    )}
                  </div>

                  {/* Payment Method */}
                  <div>
                    <label htmlFor="payment_method" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      {t('payment.paymentMethod.title')} <span className="text-red-500">*</span>
                    </label>
                    <select
                      id="payment_method"
                      name="payment_method"
                      value={formData.payment_method}
                      onChange={handleChange}
                      className={`block w-full rounded-lg border shadow-sm py-2.5 px-3 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:border-green-500 focus:ring-green-500 ${
                        formErrors.payment_method ? 'border-red-500 dark:border-red-500' : 'border-gray-300 dark:border-gray-600'
                      } ${isSubmitting ? 'opacity-70' : ''} transition-colors duration-200`}
                      disabled={isSubmitting}
                    >
                      <option value="hand">{t('payment.paymentMethod.hand')}</option>
                      <option value="CCP">{t('payment.paymentMethod.CCP')}</option>
                      <option value="gold">{t('payment.paymentMethod.gold')}</option>
                    </select>
                    {formErrors.payment_method && (
                      <p className="mt-1 text-sm text-red-600 dark:text-red-400">{formErrors.payment_method}</p>
                    )}
                  </div>
                </div>

                {/* Reference Number - only visible for CCP and gold payment methods */}
                {(formData.payment_method === 'CCP' || formData.payment_method === 'gold') && (
                  <div className="animate-fade-in">
                    <label htmlFor="reference_number" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      {t('payment.referenceNumber')} <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      id="reference_number"
                      name="reference_number"
                      value={formData.reference_number}
                      onChange={handleChange}
                      className={`block w-full rounded-lg border shadow-sm py-2.5 px-3 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:border-green-500 focus:ring-green-500 ${
                        formErrors.reference_number ? 'border-red-500 dark:border-red-500' : 'border-gray-300 dark:border-gray-600'
                      } ${isSubmitting ? 'opacity-70' : ''} transition-colors duration-200`}
                      disabled={isSubmitting}
                    />
                    {formErrors.reference_number && (
                      <p className="mt-1 text-sm text-red-600 dark:text-red-400">{formErrors.reference_number}</p>
                    )}
                  </div>
                )}

                {/* Recipe Number */}
                <div>
                  <label htmlFor="recipe_number" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    {t('payment.recipeNumber')}
                  </label>
                  <input
                    type="text"
                    id="recipe_number"
                    name="recipe_number"
                    value={formData.recipe_number}
                    onChange={handleChange}
                    placeholder={payment ? t('payment.recipeNumberPlaceholder') : t('payment.recipeNumberAutoGenerated')}
                    className={`block w-full rounded-lg border shadow-sm py-2.5 px-3 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:border-green-500 focus:ring-green-500 border-gray-300 dark:border-gray-600 ${isSubmitting ? 'opacity-70' : ''} transition-colors duration-200`}
                    disabled={isSubmitting}
                  />
                  {formErrors.recipe_number && (
                    <p className="mt-1 text-sm text-red-600 dark:text-red-400">{formErrors.recipe_number}</p>
                  )}
                </div>

                {/* Notes */}
                <div>
                  <label htmlFor="notes" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    {t('reservation.notes')}
                  </label>
                  <textarea
                    id="notes"
                    name="notes"
                    rows={3}
                    value={formData.notes}
                    onChange={handleChange}
                    className={`block w-full rounded-lg border shadow-sm py-2.5 px-3 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:border-green-500 focus:ring-green-500 border-gray-300 dark:border-gray-600 ${isSubmitting ? 'opacity-70' : ''} transition-colors duration-200`}
                    disabled={isSubmitting}
                  />
                </div>
              </div>
            </form>
          </div>
          
          {/* Modal footer with subtle separator */}
          <div className="bg-gray-50 dark:bg-gray-700 px-4 py-4 sm:px-6 sm:flex sm:flex-row-reverse border-t border-gray-200 dark:border-gray-600">
            <button
              type="submit"
              onClick={handleSubmit}
              className={`w-full inline-flex justify-center rounded-lg border border-transparent shadow-sm px-4 py-2 bg-green-600 text-base font-medium text-white hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 sm:ml-3 sm:w-auto sm:text-sm transition-all duration-200 ${
                isSubmitting ? 'opacity-70 cursor-not-allowed' : ''
              } ${isRTL ? 'sm:ml-0 sm:mr-3' : ''}`}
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
                payment ? t('common.update') : t('common.create')
              )}
            </button>
            <button
              type="button"
              className={`mt-3 w-full inline-flex justify-center rounded-lg border border-gray-300 dark:border-gray-600 shadow-sm px-4 py-2 bg-white dark:bg-gray-800 text-base font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 sm:mt-0 ${isRTL ? '' : 'sm:ml-3'} sm:w-auto sm:text-sm transition-all duration-200`}
              onClick={handleClose}
              disabled={isSubmitting}
            >
              {t('common.cancel')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PaymentModal; 