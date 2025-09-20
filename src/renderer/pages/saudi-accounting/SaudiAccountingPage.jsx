import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNotification } from '../../contexts/NotificationContext';

const SaudiAccountingPage = () => {
  const { t } = useTranslation();
  const { success, error: showError } = useNotification();
  
  const [calculations, setCalculations] = useState([]);
  const [trips, setTrips] = useState([]);
  const [selectedTrip, setSelectedTrip] = useState(null);
  const [lastVisaPrice, setLastVisaPrice] = useState('');
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [editingIndex, setEditingIndex] = useState(null);
  
  const [formData, setFormData] = useState({
    tripId: '',
    number: '',
    transferredAmountDinar: '',
    transferDate: '',
    exchangeRate: '',
    transferAmount: '',
    transferredMoney: '',
    remainingMoney: '',
    tripDate: '',
    numberOfVisas: '',
    visaPrice: '',
    makkahAmount: '',
    makkahRooms: '',
    makkahRoomPrice: '',
    makkahNights: '',
    madinahAmount: '',
    madinahRooms: '',
    madinahNights: '',
    madinahRoomPrice: '',
    amount: '',
    dahmaniAmount: '',
    total: ''
  });

  // Load saved calculations from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('saudiAccountingCalculations');
    if (saved) {
      try {
        setCalculations(JSON.parse(saved));
      } catch (error) {
        console.error('Error loading saved calculations:', error);
      }
    }

    // Load last visa price
    const savedVisaPrice = localStorage.getItem('saudiAccountingLastVisaPrice');
    if (savedVisaPrice) {
      setLastVisaPrice(savedVisaPrice);
    }

    fetchTrips();
  }, []);

  // Fetch trips data
  const fetchTrips = async () => {
    try {
      const tripsResponse = await window.api.trips.getAll();
      if (tripsResponse.success) {
        setTrips(tripsResponse.data || []);
      } else {
        showError(t('saudiAccounting.errors.fetchTripsError'));
      }
    } catch (error) {
      console.error('Error fetching trips:', error);
      showError(t('saudiAccounting.errors.fetchTripsError'));
    }
  };

  // Handle trip selection
  const handleTripSelection = async (tripId) => {
    if (!tripId) {
      setSelectedTrip(null);
      const clearedData = {
        ...formData,
        tripId: '',
        tripDate: '',
        numberOfVisas: '',
        visaPrice: lastVisaPrice
      };
      
      // Apply calculations to the cleared data
      const calculatedData = calculateDerivedFields(clearedData);
      setFormData(calculatedData);
      return;
    }

    const trip = trips.find(t => t.id.toString() === tripId);
    if (!trip) {
      return;
    }

    // Trip selected successfully

    try {
      // Fetch all reservations and filter by trip ID to count customers
      const reservationsResponse = await window.api.reservations.getAllWithPaymentDetails();
      let numberOfCustomers = 0;
      
      if (reservationsResponse.success) {
        const allReservations = reservationsResponse.data || [];
        // Filter reservations for this trip
        
        // More robust filtering - handle both string and number trip_ids
        const tripReservations = allReservations.filter(reservation => {
          const reservationTripId = reservation.trip_id;
          const targetTripId = parseInt(tripId);
          
          // Compare as numbers and as strings
          return reservationTripId === targetTripId || 
                 String(reservationTripId) === String(targetTripId) ||
                 reservationTripId === tripId ||
                 String(reservationTripId) === tripId;
        });
        
        numberOfCustomers = tripReservations.reduce((total, reservation) => {
          const customerCount = reservation.customers ? reservation.customers.length : 0;
          return total + customerCount;
        }, 0);
        
        // Fallback: use trip's passenger_count if no reservations found
        if (numberOfCustomers === 0 && trip.passenger_count && trip.passenger_count > 0) {
          numberOfCustomers = trip.passenger_count;
        }
      }

      setSelectedTrip(trip);
      
      // More robust date extraction
      let tripDate = '';
      
              // Try different possible date field names
        const possibleDateFields = ['start_date', 'startDate', 'date', 'departure_date', 'trip_date'];
        let dateValue = null;
        
        for (const field of possibleDateFields) {
          if (trip[field]) {
            dateValue = trip[field];
            break;
          }
        }
        
        if (dateValue) {
          try {
            // Handle different date formats
            const date = new Date(dateValue);
            if (!isNaN(date.getTime())) {
              tripDate = date.toISOString().split('T')[0];
            }
          } catch (e) {
            console.error('Error parsing trip date:', e);
          }
        }
      
      const updatedData = {
        ...formData,
        tripId: tripId,
        tripDate: tripDate,
        numberOfVisas: numberOfCustomers.toString(),
        visaPrice: lastVisaPrice
      };
      
      // Apply calculations to the updated data
      const calculatedData = calculateDerivedFields(updatedData);
      setFormData(calculatedData);

    } catch (error) {
      console.error('Error fetching reservations for customer count:', error);
      showError(t('saudiAccounting.errors.fetchTripDataError'));
    }
  };

  // Save last visa price when it changes
  const handleVisaPriceChange = (value) => {
    if (value && value !== lastVisaPrice) {
      setLastVisaPrice(value);
      localStorage.setItem('saudiAccountingLastVisaPrice', value);
    }
    handleInputChange('visaPrice', value);
  };

  // Save calculations to localStorage
  const saveCalculations = (newCalculations) => {
    try {
      localStorage.setItem('saudiAccountingCalculations', JSON.stringify(newCalculations));
    } catch (error) {
      console.error('Error saving calculations:', error);
    }
  };

  // Get next auto-increment number
  const getNextNumber = () => {
    if (calculations.length === 0) return '1';
    const maxNumber = Math.max(...calculations.map(calc => parseInt(calc.number) || 0));
    return (maxNumber + 1).toString();
  };

  // Auto-calculate derived fields
  const calculateDerivedFields = (data) => {
    const calculated = { ...data };
    
    // Calculate transfer amount from dinar amount and exchange rate
    if (data.transferredAmountDinar && data.exchangeRate) {
      calculated.transferAmount = (parseFloat(data.transferredAmountDinar) / parseFloat(data.exchangeRate)).toFixed(2);
    }
    
    // Calculate Makkah amount from rooms, price, and nights
    if (data.makkahRooms && data.makkahRoomPrice && data.makkahNights) {
      calculated.makkahAmount = (parseFloat(data.makkahRooms) * parseFloat(data.makkahRoomPrice) * parseFloat(data.makkahNights)).toFixed(2);
    }
    
    // Calculate Madinah amount from rooms, price, and nights
    if (data.madinahRooms && data.madinahRoomPrice && data.madinahNights) {
      calculated.madinahAmount = (parseFloat(data.madinahRooms) * parseFloat(data.madinahRoomPrice) * parseFloat(data.madinahNights)).toFixed(2);
    }
    
    // Calculate total amount
    const visaTotal = (parseFloat(data.numberOfVisas) || 0) * (parseFloat(data.visaPrice) || 0);
    const makkahTotal = parseFloat(calculated.makkahAmount) || 0;
    const madinahTotal = parseFloat(calculated.madinahAmount) || 0;
    const additionalAmount = parseFloat(data.amount) || 0;
    const dahmaniTotal = parseFloat(data.dahmaniAmount) || 0;
    
    calculated.total = (visaTotal + makkahTotal + madinahTotal + additionalAmount + dahmaniTotal).toFixed(2);
    
    // Calculate remaining money = transferred money - total
    const transferredMoney = parseFloat(data.transferredMoney) || 0;
    const total = parseFloat(calculated.total) || 0;
    calculated.remainingMoney = (transferredMoney - total).toFixed(2);
    
    return calculated;
  };

  // Handle form input changes
  const handleInputChange = (field, value) => {
    const newData = { ...formData, [field]: value };
    const calculatedData = calculateDerivedFields(newData);
    setFormData(calculatedData);
  };

  // Reset form
  const resetForm = () => {
    setFormData({
      tripId: '',
      number: '',
      transferredAmountDinar: '',
      transferDate: '',
      exchangeRate: '',
      transferAmount: '',
      transferredMoney: '',
      remainingMoney: '',
      tripDate: '',
      numberOfVisas: '',
      visaPrice: lastVisaPrice, // Keep last visa price when resetting
      makkahAmount: '',
      makkahRooms: '',
      makkahRoomPrice: '',
      makkahNights: '',
      madinahAmount: '',
      madinahRooms: '',
      madinahNights: '',
      madinahRoomPrice: '',
      amount: '',
      dahmaniAmount: '',
      total: ''
    });
    setSelectedTrip(null);
    setIsAddingNew(false);
    setEditingIndex(null);
  };

  // Calculate total remaining money from all calculations
  const getTotalRemainingMoney = () => {
    return calculations.reduce((total, calc) => {
      const remainingMoney = parseFloat(calc.remainingMoney) || 0;
      return total + remainingMoney;
    }, 0);
  };

  // Start new calculation with auto-increment number
  const startNewCalculation = () => {
    const nextNumber = getNextNumber();
    setFormData({
      tripId: '',
      number: nextNumber,
      transferredAmountDinar: '',
      transferDate: '',
      exchangeRate: '',
      transferAmount: '',
      transferredMoney: '',
      remainingMoney: '',
      tripDate: '',
      numberOfVisas: '',
      visaPrice: lastVisaPrice,
      makkahAmount: '',
      makkahRooms: '',
      makkahRoomPrice: '',
      makkahNights: '',
      madinahAmount: '',
      madinahRooms: '',
      madinahNights: '',
      madinahRoomPrice: '',
      amount: '',
      dahmaniAmount: '',
      total: ''
    });
    setSelectedTrip(null);
    setIsAddingNew(true);
    setEditingIndex(null);
  };

  // Add new calculation
  const handleAddCalculation = () => {
    if (!formData.tripId) {
      showError(t('saudiAccounting.errors.tripRequired'));
      return;
    }
    
    const calculationData = {
      ...formData,
      tripLocation: selectedTrip?.location || '',
      tripSeason: selectedTrip?.season || '',
      id: Date.now()
    };
    
    const newCalculations = [...calculations, calculationData];
    setCalculations(newCalculations);
    saveCalculations(newCalculations);
    resetForm();
    success(t('saudiAccounting.calculationAdded'));
  };

  // Edit calculation
  const handleEditCalculation = (index) => {
    const calculation = calculations[index];
    setFormData(calculation);
    
    // Find and set the selected trip if tripId exists
    if (calculation.tripId) {
      const trip = trips.find(t => t.id.toString() === calculation.tripId.toString());
      setSelectedTrip(trip || null);
    } else {
      setSelectedTrip(null);
    }
    
    setEditingIndex(index);
    setIsAddingNew(true);
  };

  // Update calculation
  const handleUpdateCalculation = () => {
    const newCalculations = [...calculations];
    newCalculations[editingIndex] = formData;
    setCalculations(newCalculations);
    saveCalculations(newCalculations);
    resetForm();
    success(t('saudiAccounting.calculationUpdated'));
  };

  // Delete calculation
  const handleDeleteCalculation = (index) => {
    if (window.confirm(t('saudiAccounting.confirmDelete'))) {
      const newCalculations = calculations.filter((_, i) => i !== index);
      setCalculations(newCalculations);
      saveCalculations(newCalculations);
      success(t('saudiAccounting.calculationDeleted'));
    }
  };

  // Format currency
  const formatCurrency = (amount, currency = 'DZD') => {
    try {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: currency,
        minimumFractionDigits: 2
      }).format(amount || 0);
    } catch (error) {
      return `${amount || 0} ${currency}`;
    }
  };

  // Format date
  const formatDate = (dateString) => {
    if (!dateString) return '';
    try {
      return new Date(dateString).toLocaleDateString();
    } catch (error) {
      return dateString;
    }
  };

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex flex-col items-start justify-between bg-gradient-to-r from-green-500 to-emerald-600 text-white p-6 rounded-xl shadow-lg mb-8">
        <div className="w-full mb-4">
          <div className="flex justify-between items-start mb-4">
            <div>
              <h1 className="text-2xl font-bold mb-2">
                {t('saudiAccounting.title')}
              </h1>
              <p className="text-green-100">
                {t('saudiAccounting.subtitle')}
              </p>
            </div>
            {calculations.length > 0 && (
              <div className="text-right">
                <p className="text-green-100 text-sm">
                  {t('saudiAccounting.totalRemainingMoney')}
                </p>
                <p className={`text-2xl font-bold ${
                  getTotalRemainingMoney() >= 0 
                    ? 'text-white' 
                    : 'text-red-200'
                }`}>
                  {formatCurrency(getTotalRemainingMoney(), 'SAR')}
                </p>
              </div>
            )}
          </div>
        </div>
        <button 
          onClick={startNewCalculation}
          className="flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white py-3 px-4 rounded-lg focus:outline-none focus:ring-2 focus:ring-white/50 transition-all duration-200"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
          <span>{t('saudiAccounting.addCalculation')}</span>
        </button>
      </div>

      {/* Add/Edit Form */}
      {isAddingNew && (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 mb-8">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">
            {editingIndex !== null ? t('saudiAccounting.editCalculation') : t('saudiAccounting.addCalculation')}
          </h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Basic Information */}
            <div className="lg:col-span-3">
              <h3 className="text-md font-medium text-gray-700 dark:text-gray-300 mb-3">
                {t('saudiAccounting.basicInfo')}
              </h3>
            </div>

            {/* Trip Selection */}
            <div className="lg:col-span-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('saudiAccounting.fields.trip')} *
              </label>
              <select
                value={formData.tripId}
                onChange={(e) => handleTripSelection(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-green-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
              >
                <option value="">{t('saudiAccounting.selectTrip')}</option>
                {trips.map((trip) => (
                  <option key={trip.id} value={trip.id}>
                    {trip.location} - {trip.start_date ? new Date(trip.start_date).toLocaleDateString() : ''} ({t('trips.season')} {trip.season})
                  </option>
                ))}
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('saudiAccounting.fields.number')} ({t('saudiAccounting.autoGenerated')})
              </label>
              <input
                type="number"
                value={formData.number}
                readOnly
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-gray-100 dark:bg-gray-600 text-gray-600 dark:text-gray-300"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('saudiAccounting.fields.transferredAmountDinar')}
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.transferredAmountDinar}
                onChange={(e) => handleInputChange('transferredAmountDinar', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-green-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('saudiAccounting.fields.transferDate')}
              </label>
              <input
                type="date"
                value={formData.transferDate}
                onChange={(e) => handleInputChange('transferDate', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-green-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('saudiAccounting.fields.exchangeRate')}
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.exchangeRate}
                onChange={(e) => handleInputChange('exchangeRate', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-green-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('saudiAccounting.fields.transferAmount')} ({t('saudiAccounting.calculated')})
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.transferAmount}
                readOnly
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-gray-100 dark:bg-gray-600 text-gray-600 dark:text-gray-300"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('saudiAccounting.fields.tripDate')} ({t('saudiAccounting.autoFilled')})
              </label>
              <input
                type="date"
                value={formData.tripDate}
                onChange={(e) => handleInputChange('tripDate', e.target.value)}
                readOnly={!!selectedTrip}
                className={`w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-green-500 focus:border-transparent dark:text-white ${
                  selectedTrip 
                    ? 'bg-gray-100 dark:bg-gray-600 text-gray-600 dark:text-gray-300' 
                    : 'dark:bg-gray-700'
                }`}
              />
            </div>

            {/* Visa Information */}
            <div className="lg:col-span-3 mt-4">
              <h3 className="text-md font-medium text-gray-700 dark:text-gray-300 mb-3">
                {t('saudiAccounting.visaInfo')}
              </h3>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('saudiAccounting.fields.numberOfVisas')} {selectedTrip && `(${t('saudiAccounting.autoFilled')})`}
              </label>
              <input
                type="number"
                value={formData.numberOfVisas}
                onChange={(e) => handleInputChange('numberOfVisas', e.target.value)}
                readOnly={!!selectedTrip}
                className={`w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-green-500 focus:border-transparent dark:text-white ${
                  selectedTrip 
                    ? 'bg-gray-100 dark:bg-gray-600 text-gray-600 dark:text-gray-300' 
                    : 'dark:bg-gray-700'
                }`}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('saudiAccounting.fields.visaPrice')} ({t('saudiAccounting.lastValueUsed')})
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.visaPrice}
                onChange={(e) => handleVisaPriceChange(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-green-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
              />
            </div>

            {/* Makkah Accommodation */}
            <div className="lg:col-span-3 mt-4">
              <h3 className="text-md font-medium text-gray-700 dark:text-gray-300 mb-3">
                {t('saudiAccounting.makkahAccommodation')}
              </h3>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('saudiAccounting.fields.makkahRooms')}
              </label>
              <input
                type="number"
                value={formData.makkahRooms}
                onChange={(e) => handleInputChange('makkahRooms', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-green-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('saudiAccounting.fields.makkahRoomPrice')}
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.makkahRoomPrice}
                onChange={(e) => handleInputChange('makkahRoomPrice', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-green-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('saudiAccounting.fields.makkahNights')}
              </label>
              <input
                type="number"
                value={formData.makkahNights}
                onChange={(e) => handleInputChange('makkahNights', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-green-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('saudiAccounting.fields.makkahAmount')} ({t('saudiAccounting.calculated')})
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.makkahAmount}
                readOnly
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-gray-100 dark:bg-gray-600 text-gray-600 dark:text-gray-300"
              />
            </div>

            {/* Madinah Accommodation */}
            <div className="lg:col-span-3 mt-4">
              <h3 className="text-md font-medium text-gray-700 dark:text-gray-300 mb-3">
                {t('saudiAccounting.madinahAccommodation')}
              </h3>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('saudiAccounting.fields.madinahRooms')}
              </label>
              <input
                type="number"
                value={formData.madinahRooms}
                onChange={(e) => handleInputChange('madinahRooms', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-green-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('saudiAccounting.fields.madinahRoomPrice')}
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.madinahRoomPrice}
                onChange={(e) => handleInputChange('madinahRoomPrice', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-green-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('saudiAccounting.fields.madinahNights')}
              </label>
              <input
                type="number"
                value={formData.madinahNights}
                onChange={(e) => handleInputChange('madinahNights', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-green-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('saudiAccounting.fields.madinahAmount')} ({t('saudiAccounting.calculated')})
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.madinahAmount}
                readOnly
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-gray-100 dark:bg-gray-600 text-gray-600 dark:text-gray-300"
              />
            </div>

            {/* Additional Costs */}
            <div className="lg:col-span-3 mt-4">
              <h3 className="text-md font-medium text-gray-700 dark:text-gray-300 mb-3">
                {t('saudiAccounting.additionalCosts')}
              </h3>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('saudiAccounting.fields.amount')}
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.amount}
                onChange={(e) => handleInputChange('amount', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-green-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('saudiAccounting.fields.dahmaniAmount')}
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.dahmaniAmount}
                onChange={(e) => handleInputChange('dahmaniAmount', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-green-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('saudiAccounting.fields.transferredMoney')}
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.transferredMoney}
                onChange={(e) => handleInputChange('transferredMoney', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-green-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('saudiAccounting.fields.total')} ({t('saudiAccounting.calculated')})
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.total}
                readOnly
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-300 font-semibold"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('saudiAccounting.fields.remainingMoney')} ({t('saudiAccounting.calculated')})
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.remainingMoney}
                readOnly
                className={`w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md font-semibold ${
                  parseFloat(formData.remainingMoney) >= 0
                    ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300'
                    : 'bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-300'
                }`}
              />
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex items-center justify-end gap-4 mt-6 pt-4 border-t border-gray-200 dark:border-gray-700">
            <button
              type="button"
              onClick={resetForm}
              className="px-6 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors duration-200"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={editingIndex !== null ? handleUpdateCalculation : handleAddCalculation}
              className="px-6 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors duration-200"
            >
              {editingIndex !== null ? t('common.update') : t('common.save')}
            </button>
          </div>
        </div>
      )}

      {/* Calculations Table */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
        {calculations.length === 0 ? (
          <div className="p-12 text-center">
            <div className="text-6xl mb-4">🧮</div>
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
              {t('saudiAccounting.noCalculations')}
            </h3>
            <p className="text-gray-500 dark:text-gray-400 mb-6">
              {t('saudiAccounting.noCalculationsDescription')}
            </p>
            <button
              onClick={startNewCalculation}
              className="px-6 py-3 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors duration-200"
            >
              {t('saudiAccounting.addFirstCalculation')}
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-900">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    {t('saudiAccounting.fields.number')}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    {t('saudiAccounting.fields.trip')}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    {t('saudiAccounting.fields.transferAmount')}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    {t('saudiAccounting.fields.numberOfVisas')}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    {t('saudiAccounting.fields.makkahAmount')}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    {t('saudiAccounting.fields.madinahAmount')}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    {t('saudiAccounting.fields.transferredMoney')}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    {t('saudiAccounting.fields.total')}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    {t('saudiAccounting.fields.remainingMoney')}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    {t('common.actions')}
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {calculations.map((calc, index) => (
                  <tr key={calc.id || index} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                    <td className="px-4 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                      {calc.number}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                      <div>
                        <div className="font-medium">{calc.tripLocation || '-'}</div>
                        {calc.tripSeason && (
                          <div className="text-xs text-gray-500 dark:text-gray-400">
                            {t('trips.season')} {calc.tripSeason}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                      {formatCurrency(calc.transferAmount, 'SAR')}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                      {calc.numberOfVisas}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                      {formatCurrency(calc.makkahAmount, 'SAR')}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                      {formatCurrency(calc.madinahAmount, 'SAR')}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                      {formatCurrency(calc.transferredMoney, 'SAR')}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm font-semibold text-green-600 dark:text-green-400">
                      {formatCurrency(calc.total, 'SAR')}
                    </td>
                    <td className={`px-4 py-4 whitespace-nowrap text-sm font-semibold ${
                      parseFloat(calc.remainingMoney) >= 0
                        ? 'text-blue-600 dark:text-blue-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}>
                      {formatCurrency(calc.remainingMoney, 'SAR')}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm">
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => handleEditCalculation(index)}
                          className="text-blue-600 hover:text-blue-900 dark:text-blue-400 dark:hover:text-blue-300"
                          title={t('common.edit')}
                        >
                          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                        <button
                          onClick={() => handleDeleteCalculation(index)}
                          className="text-red-600 hover:text-red-900 dark:text-red-400 dark:hover:text-red-300"
                          title={t('common.delete')}
                        >
                          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default SaudiAccountingPage; 