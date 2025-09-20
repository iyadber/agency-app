import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import VendorAutocomplete from '../forms/VendorAutocomplete';

const CostModal = ({ cost, trips, categories, paymentStatuses, generateInvoiceNumber, onSave, onClose, isOpen }) => {
  const { t, i18n } = useTranslation();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [isExiting, setIsExiting] = useState(false);
  const [isRTL, setIsRTL] = useState(false);
  
  // Trip selection states
  const [selectedTrip, setSelectedTrip] = useState(null);
  const [isTripSelectorOpen, setIsTripSelectorOpen] = useState(false);
  const [filteredTrips, setFilteredTrips] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('active');
  const [priceRangeFilter, setPriceRangeFilter] = useState({ min: '', max: '' });
  const [dateRangeFilter, setDateRangeFilter] = useState({ start: '', end: '' });
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [sortBy, setSortBy] = useState('departure_date');
  const [sortOrder, setSortOrder] = useState('asc');
  const [formData, setFormData] = useState({
    category: 'other',
    amount: '',
    vendor_supplier: '',
    invoice_number: '',
    transaction_date: new Date().toISOString().split('T')[0],
    payment_method: 'cash',
    payment_status: 'pending',
    description: '',
    trip_id: '', // Add trip_id to form data
    initial_payment_amount: '',
    initial_payment_method: 'cash',
  });

  // Check if current language is RTL
  useEffect(() => {
    setIsRTL(i18n.language === 'ar');
  }, [i18n.language]);

  // Reset trip selection when modal opens
  useEffect(() => {
    if (isOpen) {
      // Reset trip filters
      setSearchTerm('');
      setStatusFilter('active');
      setPriceRangeFilter({ min: '', max: '' });
      setDateRangeFilter({ start: '', end: '' });
      setShowAdvancedFilters(false);
      setSortBy('departure_date');
      setSortOrder('asc');
      
      // Set selected trip if editing existing cost
      if (cost && cost.trip_id && trips) {
        const existingTrip = trips.find(trip => trip.id === cost.trip_id);
        if (existingTrip) {
          setSelectedTrip(existingTrip);
        }
      } else {
        setSelectedTrip(null);
      }
      
      // Filter trips initially
      filterAndSortTrips();
    }
  }, [isOpen, trips, cost]);

  // Filter and sort trips when dependencies change
  useEffect(() => {
    filterAndSortTrips();
  }, [trips, searchTerm, statusFilter, priceRangeFilter, dateRangeFilter, sortBy, sortOrder]);

  // Initialize form data when modal opens
  useEffect(() => {
    if (isOpen) {
      if (cost) {
        // Editing existing cost
        setFormData({
          category: cost.category || 'other',
          amount: cost.amount || '',
          vendor_supplier: cost.vendor_supplier || '',
          invoice_number: cost.invoice_number || '',
          transaction_date: cost.transaction_date 
            ? new Date(cost.transaction_date).toISOString().split('T')[0] 
            : new Date().toISOString().split('T')[0],
          payment_method: cost.payment_method || 'cash',
          payment_status: cost.payment_status || 'pending',
          description: cost.description || '',
          trip_id: cost.trip_id || '', // Include trip_id from existing cost
          initial_payment_amount: '',
          initial_payment_method: 'cash',
        });
      } else {
        // Creating new cost - try generating invoice number
        try {
          const autoInvoiceNumber = generateInvoiceNumber();
          setFormData(prev => ({
            ...prev,
            category: 'other',
            amount: '',
            vendor_supplier: '',
            invoice_number: autoInvoiceNumber,
            transaction_date: new Date().toISOString().split('T')[0],
            payment_method: 'cash',
            payment_status: 'pending',
            description: '',
            trip_id: '', // Reset trip_id for new cost
            initial_payment_amount: '',
            initial_payment_method: 'cash',
          }));
        } catch (error) {
          console.error('Error generating invoice number:', error);
          // Fallback invoice number
          const timestamp = Date.now();
          const fallbackInvoice = `COST-${timestamp}`;
          setFormData(prev => ({
            ...prev,
            category: 'other',
            amount: '',
            vendor_supplier: '',
            invoice_number: fallbackInvoice,
            transaction_date: new Date().toISOString().split('T')[0],
            payment_method: 'cash',
            payment_status: 'pending',
            description: '',
            trip_id: '', // Reset trip_id for new cost
            initial_payment_amount: '',
            initial_payment_method: 'cash',
          }));
        }
      }
    }
  }, [cost, generateInvoiceNumber, isOpen]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleGenerateNewInvoiceNumber = () => {
    try {
      const newInvoiceNumber = generateInvoiceNumber();
      setFormData(prev => ({
        ...prev,
        invoice_number: newInvoiceNumber
      }));
    } catch (error) {
      console.error('Error generating invoice number:', error);
      const timestamp = Date.now();
      setFormData(prev => ({
        ...prev,
        invoice_number: `COST-${timestamp}`
      }));
    }
  };

  // Filter and sort trips
  const filterAndSortTrips = () => {
    if (!trips) {
      setFilteredTrips([]);
      return;
    }

    let filtered = trips.filter(trip => {
      // Search filter
      const searchLower = searchTerm.toLowerCase();
      const matchesSearch = !searchTerm || 
        trip.location?.toLowerCase().includes(searchLower) ||
        trip.description?.toLowerCase().includes(searchLower);

      // Status filter
      const matchesStatus = statusFilter === 'all' || 
        (statusFilter === 'active' && new Date(trip.departure_date) >= new Date()) ||
        (statusFilter === 'completed' && new Date(trip.departure_date) < new Date());

      // Price range filter
      const matchesPrice = (!priceRangeFilter.min || trip.price >= parseFloat(priceRangeFilter.min)) &&
        (!priceRangeFilter.max || trip.price <= parseFloat(priceRangeFilter.max));

      // Date range filter
      const matchesDate = (!dateRangeFilter.start || new Date(trip.departure_date) >= new Date(dateRangeFilter.start)) &&
        (!dateRangeFilter.end || new Date(trip.departure_date) <= new Date(dateRangeFilter.end));

      return matchesSearch && matchesStatus && matchesPrice && matchesDate;
    });

    // Sort trips
    filtered.sort((a, b) => {
      let aValue, bValue;
      
      switch (sortBy) {
        case 'location':
          aValue = a.location || '';
          bValue = b.location || '';
          break;
        case 'price':
          aValue = a.price || 0;
          bValue = b.price || 0;
          break;
        case 'available_seats':
          aValue = a.available_seats || 0;
          bValue = b.available_seats || 0;
          break;
        case 'departure_date':
        default:
          aValue = new Date(a.departure_date);
          bValue = new Date(b.departure_date);
          break;
      }

      if (sortOrder === 'desc') {
        return aValue < bValue ? 1 : aValue > bValue ? -1 : 0;
      } else {
        return aValue > bValue ? 1 : aValue < bValue ? -1 : 0;
      }
    });

    setFilteredTrips(filtered);
  };

  // Handle trip selection
  const handleTripSelect = (trip) => {
    setSelectedTrip(trip);
    setFormData(prev => ({
      ...prev,
      trip_id: trip.id
    }));
    setIsTripSelectorOpen(false);
  };

  // Clear all filters
  const clearAllFilters = () => {
    setSearchTerm('');
    setStatusFilter('active');
    setPriceRangeFilter({ min: '', max: '' });
    setDateRangeFilter({ start: '', end: '' });
    setSortBy('departure_date');
    setSortOrder('asc');
  };

  // Check if filters are active
  const hasActiveFilters = () => {
    return searchTerm || 
           statusFilter !== 'active' || 
           priceRangeFilter.min || 
           priceRangeFilter.max || 
           dateRangeFilter.start || 
           dateRangeFilter.end ||
           sortBy !== 'departure_date' ||
           sortOrder !== 'asc';
  };

  // Quick filter presets
  const quickFilters = [
    {
      label: t('costs.filters.upcomingTrips'),
      action: () => {
        setStatusFilter('active');
        setDateRangeFilter({ start: new Date().toISOString().split('T')[0], end: '' });
      }
    },
    {
      label: t('costs.filters.expensiveTrips'),
      action: () => {
        setPriceRangeFilter({ min: '100000', max: '' });
        setSortBy('price');
        setSortOrder('desc');
      }
    },
    {
      label: t('costs.filters.recentTrips'),
      action: () => {
        setSortBy('departure_date');
        setSortOrder('desc');
      }
    }
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      setIsSubmitting(true);
      setError(null);
    
    if (!formData.amount || !formData.transaction_date) {
        setError(t('costs.validation.required'));
      return;
    }

    // Validate initial payment fields if payment status is partial
    if (formData.payment_status === 'partial') {
      if (!formData.initial_payment_amount || parseFloat(formData.initial_payment_amount) <= 0) {
          setError(t('costs.validation.initialPaymentRequired'));
        return;
      }
      
      const totalAmount = parseFloat(formData.amount);
      const initialAmount = parseFloat(formData.initial_payment_amount);
      
      if (initialAmount >= totalAmount) {
          setError(t('costs.validation.initialPaymentTooLarge'));
        return;
      }
    }

    const processedData = {
      ...formData,
      amount: parseFloat(formData.amount),
      trip_id: formData.trip_id ? parseInt(formData.trip_id) : null // Convert to integer or null
    };

      await onSave(processedData);
      handleClose(); // Close modal on success
    } catch (err) {
      console.error('Error saving cost:', err);
      setError(err.message || t('common.error'));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Get the appropriate title for the modal
  const getModalTitle = () => {
    return cost ? t('costs.editCost') : t('costs.addCost');
  };

  // Handle closing with animation
  const handleClose = () => {
    setIsExiting(true);
    setTimeout(() => {
      onClose();
      setIsExiting(false);
    }, 300);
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
          className={`transform overflow-hidden rounded-xl bg-white dark:bg-gray-800 text-left shadow-xl transition-all duration-300 ease-out ${
            isExiting ? 'opacity-0 scale-95' : 'opacity-100 scale-100'
          }`}
        >
          {/* Modal header with gradient background */}
          <div className="bg-gradient-to-r from-primary-600 to-primary-500 dark:from-primary-700 dark:to-primary-800 px-3 py-2 sm:px-4 flex justify-between items-center">
            <h3 className="text-lg font-bold leading-6 text-white" id="modal-title">
              {getModalTitle()}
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

                                  <form id="costForm" onSubmit={handleSubmit} className="space-y-2">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {/* Category */}
              <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('costs.modal.category')} *
                </label>
                <select
                  name="category"
                  value={formData.category}
                  onChange={handleInputChange}
                  required
                    disabled={isSubmitting}
                    className={`w-full px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded-md focus:ring-1 focus:ring-primary-500 focus:border-transparent dark:bg-gray-700 dark:text-white ${
                      isSubmitting ? 'opacity-70' : ''
                    }`}
                >
                  {categories.map(category => (
                    <option key={category.value} value={category.value}>
                      {category.icon} {category.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Advanced Trip Selection */}
              <div className="col-span-1 md:col-span-2">
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('costs.modal.relatedTrip')}
                </label>
                
                {/* Selected Trip Display or Selection Button */}
                {selectedTrip ? (
                  <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 border border-blue-200 dark:border-blue-700 rounded-md p-2 mb-1">
                    <div className="flex items-center justify-between">
                                              <div className="flex-1">
                          <div className="flex items-center space-x-1">
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-800 dark:text-blue-100">
                              #{selectedTrip.id}
                            </span>
                            <span className="text-xs font-semibold text-gray-900 dark:text-white">
                              {selectedTrip.location}
                            </span>
                          </div>
                          <div className="mt-0.5 text-xs text-gray-600 dark:text-gray-400">
                            {t('trip.departure')}: {new Date(selectedTrip.departure_date).toLocaleDateString()}
                          </div>
                          <div className="mt-1 grid grid-cols-2 gap-1 text-xs">
                          <div>
                            <span className="text-gray-500 dark:text-gray-400">{t('trip.price')}:</span>
                            <span className="ml-1 font-medium text-gray-900 dark:text-white">
                              {selectedTrip.price?.toLocaleString()} DZD
                            </span>
                          </div>
                          <div>
                            <span className="text-gray-500 dark:text-gray-400">{t('trip.availableSeats')}:</span>
                            <span className="ml-1 font-medium text-gray-900 dark:text-white">
                              {selectedTrip.available_seats}
                            </span>
                          </div>
                        </div>
                      </div>
                                              <button
                          type="button"
                          onClick={() => setIsTripSelectorOpen(true)}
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
                    onClick={() => setIsTripSelectorOpen(true)}
                    className="w-full p-2 border-2 border-dashed rounded-md text-center hover:border-blue-300 dark:hover:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-colors border-gray-300 dark:border-gray-600"
                    disabled={isSubmitting}
                  >
                    <div className="flex flex-col items-center space-y-1">
                      <svg className="h-5 w-5 text-gray-400 dark:text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                      </svg>
                      <span className="text-xs font-medium text-gray-700 dark:text-gray-300">
                        {t('costs.modal.selectTrip')}
                      </span>
                    </div>
                  </button>
                )}
                
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  {t('costs.modal.tripOptional')}
                </p>
              </div>

              {/* Amount */}
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('costs.modal.amount')} (DZD) *
                </label>
                <input
                  type="number"
                  name="amount"
                  value={formData.amount}
                  onChange={handleInputChange}
                  step="0.01"
                  min="0"
                  required
                  disabled={isSubmitting}
                  className={`w-full px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded-md focus:ring-1 focus:ring-primary-500 focus:border-transparent dark:bg-gray-700 dark:text-white ${
                    isSubmitting ? 'opacity-70' : ''
                  }`}
                />
              </div>

              {/* Vendor/Supplier */}
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('costs.modal.vendorSupplier')}
                </label>
                <VendorAutocomplete
                  name="vendor_supplier"
                  value={formData.vendor_supplier}
                  onChange={handleInputChange}
                  disabled={isSubmitting}
                  placeholder={t('costs.modal.vendorSupplierPlaceholder')}
                />
              </div>

              {/* Invoice Number */}
              <div>
                <div className="flex items-center gap-1 mb-1">
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300">
                    {t('costs.modal.invoiceNumber')}
                  </label>
                  {!cost && (
                    <span className="px-1.5 py-0.5 text-xs bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 rounded-full">
                      {t('costs.modal.autoGenerated')}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    name="invoice_number"
                    value={formData.invoice_number}
                    onChange={handleInputChange}
                    placeholder={t('costs.modal.autoGeneratedOrCustom')}
                    disabled={isSubmitting}
                    className={`flex-1 px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded-md focus:ring-1 focus:ring-primary-500 focus:border-transparent dark:bg-gray-700 dark:text-white ${
                      isSubmitting ? 'opacity-70' : ''
                    }`}
                  />
                  <button
                    type="button"
                    onClick={handleGenerateNewInvoiceNumber}
                    disabled={isSubmitting}
                    className="px-2 py-1 bg-primary-600 hover:bg-primary-700 text-white text-sm rounded-md transition-colors duration-200"
                    title={t('costs.modal.generateNewInvoiceNumber')}
                  >
                    ↻
                  </button>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  {t('costs.modal.invoiceNumberFormat')}
                </p>
              </div>

              {/* Transaction Date */}
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('costs.modal.transactionDate')} *
                </label>
                <input
                  type="date"
                  name="transaction_date"
                  value={formData.transaction_date}
                  onChange={handleInputChange}
                  required
                  disabled={isSubmitting}
                  className={`w-full px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded-md focus:ring-1 focus:ring-primary-500 focus:border-transparent dark:bg-gray-700 dark:text-white ${
                    isSubmitting ? 'opacity-70' : ''
                  }`}
                />
              </div>

              {/* Payment Status */}
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('costs.modal.paymentStatus')} *
                </label>
                <select
                  name="payment_status"
                  value={formData.payment_status}
                  onChange={handleInputChange}
                  required
                  disabled={isSubmitting}
                  className={`w-full px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded-md focus:ring-1 focus:ring-primary-500 focus:border-transparent dark:bg-gray-700 dark:text-white ${
                    isSubmitting ? 'opacity-70' : ''
                  }`}
                >
                  {paymentStatuses.map(status => (
                    <option key={status.value} value={status.value}>
                      {status.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Payment Method */}
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('costs.modal.paymentMethod')}
                </label>
                <select
                  name="payment_method"
                  value={formData.payment_method}
                  onChange={handleInputChange}
                  disabled={isSubmitting}
                  className={`w-full px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded-md focus:ring-1 focus:ring-primary-500 focus:border-transparent dark:bg-gray-700 dark:text-white ${
                    isSubmitting ? 'opacity-70' : ''
                  }`}
                >
                  <option value="cash">{t('costs.modal.cash')}</option>
                  <option value="bank_transfer">{t('costs.modal.bankTransfer')}</option>
                  <option value="check">{t('costs.modal.check')}</option>
                  <option value="credit">{t('costs.modal.credit')}</option>
                </select>
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('costs.modal.description')}
              </label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleInputChange}
                rows="2"
                disabled={isSubmitting}
                className={`w-full px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded-md focus:ring-1 focus:ring-primary-500 focus:border-transparent dark:bg-gray-700 dark:text-white ${
                  isSubmitting ? 'opacity-70' : ''
                }`}
              />
            </div>

            {/* Initial Payment Fields - Only show when payment_status is 'partial' */}
            {formData.payment_status === 'partial' && (
              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-md p-2">
                <h3 className="text-sm font-medium text-blue-800 dark:text-blue-200 mb-2">
                  {t('costs.modal.initialPayment')}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {/* Initial Payment Amount */}
                  <div>
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                      {t('costs.modal.initialPaymentAmount')} (DZD) *
                    </label>
                    <input
                      type="number"
                      name="initial_payment_amount"
                      value={formData.initial_payment_amount}
                      onChange={handleInputChange}
                      step="0.01"
                      min="0"
                      max={formData.amount ? parseFloat(formData.amount) : undefined}
                      required
                      disabled={isSubmitting}
                      className={`w-full px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded-md focus:ring-1 focus:ring-primary-500 focus:border-transparent dark:bg-gray-700 dark:text-white ${
                        isSubmitting ? 'opacity-70' : ''
                      }`}
                    />
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                      {t('costs.modal.initialPaymentNote')}
                    </p>
                  </div>

                  {/* Initial Payment Method */}
                  <div>
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                      {t('costs.modal.initialPaymentMethod')} *
                    </label>
                    <select
                      name="initial_payment_method"
                      value={formData.initial_payment_method}
                      onChange={handleInputChange}
                      required
                      disabled={isSubmitting}
                      className={`w-full px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded-md focus:ring-1 focus:ring-primary-500 focus:border-transparent dark:bg-gray-700 dark:text-white ${
                        isSubmitting ? 'opacity-70' : ''
                      }`}
                    >
                      <option value="cash">{t('costs.modal.cash')}</option>
                      <option value="bank_transfer">{t('costs.modal.bankTransfer')}</option>
                      <option value="check">{t('costs.modal.check')}</option>
                      <option value="credit">{t('costs.modal.credit')}</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            </form>
          </div>

          {/* Advanced Trip Selector Modal */}
          {isTripSelectorOpen && (
            <div className="fixed inset-0 z-50 overflow-y-auto" aria-labelledby="trip-selector-title" role="dialog" aria-modal="true">
              <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
                <div className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity" onClick={() => setIsTripSelectorOpen(false)}></div>
                
                <div className="relative inline-block align-bottom bg-white dark:bg-gray-800 rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-6xl sm:w-full">
                  {/* Header */}
                  <div className="bg-gradient-to-r from-blue-600 to-indigo-500 dark:from-blue-700 dark:to-indigo-800 px-6 py-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-bold text-white" id="trip-selector-title">
                        {t('costs.modal.selectTrip')}
                      </h3>
                      <button
                        type="button"
                        className="rounded-full bg-transparent text-white hover:bg-white hover:bg-opacity-20 focus:outline-none p-2 transition-colors"
                        onClick={() => setIsTripSelectorOpen(false)}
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
                          placeholder={t('costs.filters.searchTripsPlaceholder')}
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
                          {filteredTrips.length} {t('costs.filters.tripsFound')}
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
                                <option value="active">{t('costs.filters.activeTrips')}</option>
                                <option value="completed">{t('costs.filters.completedTrips')}</option>
                                <option value="all">{t('costs.filters.allTrips')}</option>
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
                                <option value="departure_date">{t('trip.departure')}</option>
                                <option value="location">{t('trip.destination')}</option>
                                <option value="price">{t('trip.price')}</option>
                                <option value="available_seats">{t('trip.availableSeats')}</option>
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
                                <option value="asc">{t('costs.filters.ascending')}</option>
                                <option value="desc">{t('costs.filters.descending')}</option>
                              </select>
                            </div>
                          </div>

                          {/* Price Range and Date Range */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {/* Price Range */}
                            <div>
                              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                {t('costs.filters.priceRange')}
                              </label>
                              <div className="flex space-x-2">
                                <input
                                  type="number"
                                  placeholder={t('costs.filters.minPrice')}
                                  value={priceRangeFilter.min}
                                  onChange={(e) => setPriceRangeFilter(prev => ({ ...prev, min: e.target.value }))}
                                  className="flex-1 px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                                <input
                                  type="number"
                                  placeholder={t('costs.filters.maxPrice')}
                                  value={priceRangeFilter.max}
                                  onChange={(e) => setPriceRangeFilter(prev => ({ ...prev, max: e.target.value }))}
                                  className="flex-1 px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                              </div>
                            </div>

                            {/* Date Range */}
                            <div>
                              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                {t('costs.filters.dateRange')}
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

                    {/* Trip List */}
                    <div className="space-y-2">
                      {filteredTrips.length > 0 ? (
                        filteredTrips.map(trip => (
                          <div
                            key={trip.id}
                            onClick={() => handleTripSelect(trip)}
                            className="cursor-pointer border rounded-lg p-4 hover:border-blue-300 dark:hover:border-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-all duration-200 border-gray-200 dark:border-gray-700"
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex-1">
                                <div className="flex items-center space-x-3">
                                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-800 dark:text-blue-100">
                                    #{trip.id}
                                  </span>
                                  <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                                    new Date(trip.departure_date) >= new Date() 
                                      ? 'bg-green-100 text-green-800 dark:bg-green-800 dark:text-green-100' 
                                      : 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300'
                                  }`}>
                                    {new Date(trip.departure_date) >= new Date() ? t('trip.active') : t('trip.completed')}
                                  </span>
                                  <h4 className="text-lg font-semibold text-gray-900 dark:text-white">
                                    {trip.location}
                                  </h4>
                                </div>
                                <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2 text-sm text-gray-600 dark:text-gray-400">
                                  <div>
                                    <span className="font-medium">{t('trip.departure')}:</span>
                                    <span className="ml-1">{new Date(trip.departure_date).toLocaleDateString()}</span>
                                  </div>
                                  <div>
                                    <span className="font-medium">{t('trip.price')}:</span>
                                    <span className="ml-1 font-semibold text-gray-900 dark:text-white">
                                      {trip.price?.toLocaleString()} DZD
                                    </span>
                                  </div>
                                  <div>
                                    <span className="font-medium">{t('trip.availableSeats')}:</span>
                                    <span className="ml-1 font-semibold text-gray-900 dark:text-white">
                                      {trip.available_seats}
                                    </span>
                                  </div>
                                </div>
                              </div>
                              <div className="ml-4">
                                <svg className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                </svg>
                              </div>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="text-center py-12">
                          <svg className="mx-auto h-12 w-12 text-gray-400 dark:text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.172 16.172a4 4 0 015.656 0M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                          <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-white">
                            {t('costs.filters.noResultsFound')}
                          </h3>
                          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                            {filteredTrips.length === 0 && trips?.length > 0 
                              ? t('costs.filters.tryAdjustingFilters') 
                              : t('costs.filters.noTripsAvailable')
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

          {/* Modal footer with subtle separator */}
          <div className="bg-gray-50 dark:bg-gray-700 px-2 py-2 sm:px-3 sm:flex sm:flex-row-reverse border-t border-gray-200 dark:border-gray-600">
              <button
                type="submit"
              form="costForm"
              className={`w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-3 py-1.5 bg-primary-600 text-sm font-medium text-white hover:bg-primary-700 focus:outline-none focus:ring-1 focus:ring-offset-1 focus:ring-primary-500 sm:ml-2 sm:w-auto transition-all duration-200 ${
                isSubmitting ? 'opacity-75 cursor-not-allowed' : ''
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
                cost ? t('common.update') : t('common.create')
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
        </div>
      </div>
    </div>
  );
};

export default CostModal; 