import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { getCurrentHijriYear } from '../../utils/hijriYear';
import SeasonSelector from './SeasonSelector';
import LocationAutocomplete from './LocationAutocomplete';

// Input field component for consistent styling
const InputField = ({ id, name, value, label, type = "text", required = false, error, disabled = false, min, placeholder, icon, isRTL, handleChange }) => (
  <div>
    <label htmlFor={id} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
      {label} {required && <span className="text-primary-500">*</span>}
    </label>
    <div className="relative">
      {icon && (
        <div className={`absolute inset-y-0 ${isRTL ? 'right-0 pr-3' : 'left-0 pl-3'} flex items-center pointer-events-none`}>
          {icon}
        </div>
      )}
      <input
        type={type}
        id={id}
        name={name}
        value={value}
        onChange={handleChange}
        min={min}
        placeholder={placeholder}
        className={`
          block w-full 
          ${icon ? (isRTL ? 'pr-10 pl-4' : 'pl-10 pr-4') : 'px-4'} py-2.5 
          bg-white dark:bg-gray-800 
          border ${error ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'} 
          rounded-lg
          shadow-sm
          placeholder-gray-400
          focus:outline-none
          focus:ring-2
          focus:ring-primary-500/50
          focus:border-primary-500
          dark:text-white
          dark:focus:ring-primary-500/30
          transition-all duration-200
        `}
        disabled={disabled}
      />
      {error && (
        <p className="mt-1 text-sm text-red-500 flex items-center">
          <svg className={`w-3.5 h-3.5 ${isRTL ? 'ml-1' : 'mr-1'} inline`} fill="currentColor" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2h2a1 1 0 000-2H9z" clipRule="evenodd" />
          </svg>
          {error}
        </p>
      )}
    </div>
  </div>
);

// Select field component
const SelectField = ({ id, name, value, label, options, required = false, disabled = false, handleChange }) => (
  <div>
    <label htmlFor={id} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
      {label} {required && <span className="text-primary-500">*</span>}
    </label>
    <select
      id={id}
      name={name}
      value={value}
      onChange={handleChange}
      className={`
        block w-full px-4 py-2.5
        bg-white dark:bg-gray-800 
        border border-gray-300 dark:border-gray-600
        rounded-lg
        shadow-sm
        focus:outline-none
        focus:ring-2
        focus:ring-primary-500/50
        focus:border-primary-500
        dark:text-white
        dark:focus:ring-primary-500/30
        transition-all duration-200
      `}
      disabled={disabled}
    >
      {options.map(option => (
        <option key={option.value} value={option.value}>{option.label}</option>
      ))}
    </select>
  </div>
);

// Text area component
const TextAreaField = ({ id, name, value, label, rows = 4, required = false, error, disabled = false, isRTL, handleChange }) => (
  <div>
    <label htmlFor={id} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
      {label} {required && <span className="text-primary-500">*</span>}
    </label>
    <textarea
      id={id}
      name={name}
      value={value}
      onChange={handleChange}
      rows={rows}
      className={`
        block w-full px-4 py-2.5
        bg-white dark:bg-gray-800 
        border ${error ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'} 
        rounded-lg
        shadow-sm
        placeholder-gray-400
        focus:outline-none
        focus:ring-2
        focus:ring-primary-500/50
        focus:border-primary-500
        dark:text-white
        dark:focus:ring-primary-500/30
        transition-all duration-200
        resize-none
      `}
      disabled={disabled}
    />
    {error && (
      <p className="mt-1 text-sm text-red-500 flex items-center">
        <svg className={`w-3.5 h-3.5 ${isRTL ? 'ml-1' : 'mr-1'} inline`} fill="currentColor" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
          <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2h2a1 1 0 000-2H9z" clipRule="evenodd" />
        </svg>
        {error}
      </p>
    )}
  </div>
);

const TripForm = ({ trip = null, onSubmit, isSubmitting = false, isDuplicating = false }) => {
  const { t, i18n } = useTranslation();
  const formRef = useRef(null);
  
  const [errors, setErrors] = useState({});
  const [isRTL, setIsRTL] = useState(false);
  const [activeTab, setActiveTab] = useState('basic');
  
  // Form state - controlled components
  const [initialData] = useState(() => {
    if (trip) {
      const formattedDepartureDate = trip.departure_date ? new Date(trip.departure_date).toISOString().split('T')[0] : '';
      const formattedReturnDate = trip.return_date ? new Date(trip.return_date).toISOString().split('T')[0] : '';
      let roomTypes = [];
      let foodOptions = [];
      try {
        if (trip.room_types) roomTypes = JSON.parse(trip.room_types);
      } catch (e) {
        console.error('Error parsing room types:', e);
      }
      try {
        if (trip.food_options) foodOptions = JSON.parse(trip.food_options);
      } catch (e) {
        console.error('Error parsing food options:', e);
      }
      return {
        location: trip.location || '',
        departure_date: formattedDepartureDate,
        return_date: formattedReturnDate,
        price: String(trip.price) || '',
        passenger_count: String(trip.passenger_count) || '',
        available_seats: String(trip.available_seats) || '',
        photo_path: trip.photo_path || '',
        description: trip.description || '',
        status: trip.status || 'active',
        season: trip.season || '',
        room_types: roomTypes,
        food_options: foodOptions,
      };
    }
    return {
      location: '',
      departure_date: '',
      return_date: '',
      price: '',
      passenger_count: '',
      available_seats: '',
      photo_path: '',
      description: '',
      status: 'active',
      season: String(getCurrentHijriYear()),
      room_types: [],
      food_options: [],
    };
  });

  const [formData, setFormData] = useState(initialData);

  // Check if current language is RTL
  useEffect(() => {
    setIsRTL(i18n.language === 'ar');
  }, [i18n.language]);

  // Tab configuration
  const tabs = [
    { id: 'basic', name: t('trip.tabs.basicInfo'), icon: 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
    { id: 'capacity', name: t('trip.tabs.capacity'), icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z' },
    { id: 'options', name: t('trip.tabs.options'), icon: 'M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 100 4m0-4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 100 4m0-4v2m0-6V4' },
    { id: 'details', name: t('trip.tabs.details'), icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z' }
  ];

  // Status options
  const statusOptions = [
    { value: 'active', label: t('trip.status.active') },
    { value: 'completed', label: t('trip.status.completed') },
    { value: 'canceled', label: t('trip.status.canceled') },
  ];

  // Form input change handler
  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    
    // Clear errors when user types
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: null
      }));
    }
    
    if (type === 'checkbox') {
      if (name === 'room_types') {
        setFormData(prev => ({
          ...prev,
          room_types: checked 
            ? [...prev.room_types, parseInt(value)]
            : prev.room_types.filter(rt => rt !== parseInt(value))
        }));
      } else if (name === 'food_options') {
        setFormData(prev => ({
          ...prev,
          food_options: checked 
            ? [...prev.food_options, value]
            : prev.food_options.filter(fo => fo !== value)
        }));
      }
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value
      }));
    }
  };

  // Form validation
  const validateForm = (data) => {
    const newErrors = {};
    
    // Location validation
    if (!data.location.trim()) {
      newErrors.location = t('validation.required');
    }
    
    // Departure date validation
    if (!data.departure_date) {
      newErrors.departure_date = t('validation.required');
    } else if (!trip && new Date(data.departure_date) < new Date().setHours(0, 0, 0, 0)) {
      // Only require future date for new trips, not when editing existing trips
      newErrors.departure_date = t('validation.futureDateRequired');
    }
    
    // Return date validation (if provided)
    if (data.return_date && data.departure_date && 
        new Date(data.return_date) < new Date(data.departure_date)) {
      newErrors.return_date = t('validation.returnAfterDeparture');
    }
    
    // Price validation
    if (!data.price.trim()) {
      newErrors.price = t('validation.required');
    } else if (isNaN(Number(data.price)) || Number(data.price) <= 0) {
      newErrors.price = t('validation.positiveNumber');
    }
    
    // Passenger count validation
    if (!data.passenger_count.trim()) {
      newErrors.passenger_count = t('validation.required');
    } else if (isNaN(Number(data.passenger_count)) || 
        !Number.isInteger(Number(data.passenger_count)) || 
        Number(data.passenger_count) <= 0) {
      newErrors.passenger_count = t('validation.positiveInteger');
    }
    
    // Available seats validation
    if (!data.available_seats.trim()) {
      newErrors.available_seats = t('validation.required');
    } else if (isNaN(Number(data.available_seats)) || 
        !Number.isInteger(Number(data.available_seats)) || 
        Number(data.available_seats) < 0) {
      newErrors.available_seats = t('validation.nonNegativeInteger');
    } else if (Number(data.available_seats) > Number(data.passenger_count)) {
      newErrors.available_seats = t('validation.seatsExceedCapacity');
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Get tab errors for validation indicators
  const getTabErrors = (tabId) => {
    const tabFieldMapping = {
      basic: ['location', 'departure_date', 'return_date', 'price'],
      capacity: ['passenger_count', 'available_seats'],
      options: [],
      details: []
    };
    
    return tabFieldMapping[tabId]?.some(field => errors[field]) || false;
  };

  // Form submission handler
  const handleSubmit = (e) => {
    e.preventDefault();
    
    // Validate form
    if (validateForm(formData)) {
      // Convert string values to appropriate types
      const processedData = {
        location: formData.location,
        departure_date: new Date(formData.departure_date).toISOString(),
        return_date: formData.return_date ? new Date(formData.return_date).toISOString() : null,
        price: Number(formData.price),
        passenger_count: Number(formData.passenger_count),
        available_seats: Number(formData.available_seats),
        photo_path: formData.photo_path,
        description: formData.description,
        status: formData.status,
        season: formData.season,
        room_types: JSON.stringify(formData.room_types),
        food_options: JSON.stringify(formData.food_options)
      };
      
      onSubmit(processedData);
    }
  };

  return (
    <form id="tripForm" ref={formRef} onSubmit={handleSubmit} className="space-y-6" dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Tab Navigation */}
      <div className="border-b border-gray-200 dark:border-gray-600">
        <nav className="-mb-px flex space-x-8 rtl:space-x-reverse" aria-label={t('trip.tabs.navigation')}>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`group inline-flex items-center py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === tab.id
                  ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-300'
              }`}
            >
              <svg
                className={`${isRTL ? 'ml-2' : 'mr-2'} -ml-0.5 h-5 w-5 ${
                  activeTab === tab.id ? 'text-primary-500 dark:text-primary-400' : 'text-gray-400 group-hover:text-gray-500'
                }`}
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={tab.icon} />
              </svg>
              <span>{tab.name}</span>
              {getTabErrors(tab.id) && (
                <span className={`${isRTL ? 'mr-2' : 'ml-2'} inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200`}>
                  !
                </span>
              )}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {/* Basic Info Tab */}
        {activeTab === 'basic' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
            {/* Location */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('trip.location')} <span className="text-primary-500">*</span>
              </label>
              <LocationAutocomplete
                name="location"
                value={formData.location}
                onChange={handleChange}
                disabled={isSubmitting}
                error={errors.location}
                placeholder={t('trip.locationPlaceholder')}
              />
            </div>
            
            {/* Status */}
            <SelectField
              id="status"
              name="status"
              value={formData.status}
              label={t('common.status')}
              options={statusOptions}
              required={true}
              disabled={isSubmitting}
              handleChange={handleChange}
            />
            
            {/* Season (Hijri Year) - Professional Selector */}
            <div>
              <label htmlFor="season" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('trip.season')}
              </label>
              <SeasonSelector
                value={formData.season}
                onChange={(value) => setFormData(prev => ({ ...prev, season: value }))}
                placeholder={t('trip.seasonPlaceholder')}
                disabled={isSubmitting}
                showAllOption={false}
                error={errors.season}
                className="w-full"
              />
            </div>
            
            {/* Departure Date */}
            <InputField
              id="departure_date"
              name="departure_date"
              value={formData.departure_date}
              label={t('trip.departureDate')}
              type="date"
              required={true}
              error={errors.departure_date}
              disabled={isSubmitting}
              icon={
                <svg className="h-5 w-5 text-gray-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd" />
                </svg>
              }
              isRTL={isRTL}
              handleChange={handleChange}
            />
            
            {/* Return Date */}
            <InputField
              id="return_date"
              name="return_date"
              value={formData.return_date}
              label={t('trip.returnDate')}
              type="date"
              error={errors.return_date}
              disabled={isSubmitting}
              icon={
                <svg className="h-5 w-5 text-gray-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd" />
                </svg>
              }
              isRTL={isRTL}
              handleChange={handleChange}
            />
            
            {/* Price */}
            <div className="sm:col-span-2">
              <label htmlFor="price" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('trip.price')} <span className="text-primary-500">*</span>
              </label>
              <div className="relative">
                <div className={`absolute inset-y-0 ${isRTL ? 'right-0 pr-3' : 'left-0 pl-3'} flex items-center pointer-events-none`}>
                  <span className="text-gray-500 dark:text-gray-400 sm:text-sm">DZD</span>
                </div>
                <input
                  type="text"
                  id="price"
                  name="price"
                  value={formData.price}
                  onChange={handleChange}
                  className={`
                    block w-full ${isRTL ? 'pr-12 pl-4' : 'pl-12 pr-4'} py-2.5
                    bg-white dark:bg-gray-800 
                    border ${errors.price ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'} 
                    rounded-lg
                    shadow-sm
                    placeholder-gray-400
                    focus:outline-none
                    focus:ring-2
                    focus:ring-primary-500/50
                    focus:border-primary-500
                    dark:text-white
                    dark:focus:ring-primary-500/30
                    transition-all duration-200
                  `}
                  placeholder="0.00"
                  disabled={isSubmitting}
                />
                {errors.price && (
                  <p className="mt-1 text-sm text-red-500 flex items-center">
                    <svg className={`w-3.5 h-3.5 ${isRTL ? 'ml-1' : 'mr-1'} inline`} fill="currentColor" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
                      <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2h2a1 1 0 000-2H9z" clipRule="evenodd" />
                    </svg>
                    {errors.price}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Capacity Tab */}
        {activeTab === 'capacity' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
            {/* Passenger Count */}
            <InputField
              id="passenger_count"
              name="passenger_count"
              value={formData.passenger_count}
              label={t('trip.passengerCount')}
              type="number"
              required={true}
              error={errors.passenger_count}
              disabled={isSubmitting}
              min="1"
              icon={
                <svg className="h-5 w-5 text-gray-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M13 6a3 3 0 11-6 0 3 3 0 016 0zM18 8a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3zM6 8a2 2 0 11-4 0 2 2 0 014 0zM16 18v-3a5.972 5.972 0 00-.75-2.906A3.005 3.005 0 0119 15v3h-3zM4.75 12.094A5.973 5.973 0 004 15v3H1v-3a3 3 0 013.75-2.906z" />
                </svg>
              }
              isRTL={isRTL}
              handleChange={handleChange}
            />
            
            {/* Available Seats */}
            <InputField
              id="available_seats"
              name="available_seats"
              value={formData.available_seats}
              label={t('trip.availableSeats')}
              type="number"
              required={true}
              error={errors.available_seats}
              disabled={isSubmitting}
              min="0"
              icon={
                <svg className="h-5 w-5 text-gray-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M7 3a1 1 0 000 2h6a1 1 0 100-2H7zM4 7a1 1 0 011-1h10a1 1 0 110 2H5a1 1 0 01-1-1zM2 11a2 2 0 012-2h12a2 2 0 012 2v4a2 2 0 01-2 2H4a2 2 0 01-2-2v-4z" />
                </svg>
              }
              isRTL={isRTL}
              handleChange={handleChange}
            />
            
            {/* Photo Path */}
            <div className="sm:col-span-2">
              <InputField
                id="photo_path"
                name="photo_path"
                value={formData.photo_path}
                label={t('trip.photoPath')}
                disabled={isSubmitting}
                icon={
                  <svg className="h-5 w-5 text-gray-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
                  </svg>
                }
                isRTL={isRTL}
                handleChange={handleChange}
              />
            </div>
          </div>
        )}

        {/* Options Tab */}
        {activeTab === 'options' && (
          <div className="space-y-6">
            {/* Room Types */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                {t('trip.roomTypes')}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                {[1, 2, 3, 4, 5].map(roomType => (
                  <label key={roomType} className="flex items-center space-x-2 rtl:space-x-reverse">
                    <input
                      type="checkbox"
                      name="room_types"
                      value={roomType}
                      checked={formData.room_types.includes(roomType)}
                      onChange={handleChange}
                      className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                      disabled={isSubmitting}
                    />
                    <span className="text-sm text-gray-700 dark:text-gray-300">
                      {t(`trip.roomTypeOptions.${roomType}`)}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Food Options */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                {t('trip.foodOptions')}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {['breakfast', 'halfBoard', 'fullBoard', 'allInclusive'].map(foodOption => (
                  <label key={foodOption} className="flex items-center space-x-2 rtl:space-x-reverse">
                    <input
                      type="checkbox"
                      name="food_options"
                      value={foodOption}
                      checked={formData.food_options.includes(foodOption)}
                      onChange={handleChange}
                      className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                      disabled={isSubmitting}
                    />
                    <span className="text-sm text-gray-700 dark:text-gray-300">
                      {t(`trip.foodOptionsList.${foodOption}`)}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Details Tab */}
        {activeTab === 'details' && (
          <div>
            <TextAreaField
              id="description"
              name="description"
              value={formData.description}
              label={t('trip.description')}
              rows={6}
              disabled={isSubmitting}
              isRTL={isRTL}
              handleChange={handleChange}
            />
          </div>
        )}
      </div>
    </form>
  );
};

export default React.memo(TripForm);
