import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import ReservationInvoiceModal from './ReservationInvoiceModal';
import { calculateTotalPaidUpToDate, computeRemainingBalance } from '../../utils/payments';
import { useModal } from '../../contexts/ModalContext';

const ReservationDetailsModal = ({ isOpen, onClose, reservationId }) => {
  const { t } = useTranslation();
  const { openModal, closeModal } = useModal();
  const [reservation, setReservation] = useState(null);
  const [activeTab, setActiveTab] = useState('trip');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);

  // Drag functionality state
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [initialMousePos, setInitialMousePos] = useState({ x: 0, y: 0 });
  const [modalPosition, setModalPosition] = useState({ x: 0, y: 0 });

  // Fetch reservation details when the modal opens or reservationId changes
  useEffect(() => {
    if (isOpen && reservationId) {
      fetchReservationDetails(reservationId);
    }
  }, [isOpen, reservationId]);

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

  // Function to fetch reservation details
  const fetchReservationDetails = async (id) => {
    try {
      setIsLoading(true);
      setError(null);

      const response = await window.api.reservations.getById(id);

      if (response.success) {
        const reservationData = response.data;
        
        // Calculate payment status and totals (excluding rejected payments)
        // Calculate total paid up to now to avoid counting future-dated payments
        const totalPaid = calculateTotalPaidUpToDate(reservationData, new Date().toISOString());
        const isPaid = Math.abs(totalPaid - reservationData.adjusted_price) < 0.01;
        const isPartial = totalPaid > 0 && !isPaid;
        const paymentStatus = isPaid ? 'completed' : (isPartial ? 'partial' : 'pending');
        const remainingBalance = computeRemainingBalance(reservationData, new Date().toISOString());

        // Enhance reservation data with calculated fields
        setReservation({
          ...reservationData,
          payment_status: paymentStatus,
          total_paid: totalPaid,
          remaining_balance: remainingBalance
        });
      } else {
        setError(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error fetching reservation details:', err);
      setError(err.message || t('common.error'));
    } finally {
      setIsLoading(false);
    }
  };

  // Format date
  const formatDate = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString();
  };

  // Format currency
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'DZD',
      minimumFractionDigits: 2,
    }).format(amount || 0);
  };

  // Get customer names for a reservation
  const getCustomerNames = (reservation) => {
    if (!reservation?.customers) return '-';
    
    return reservation.customers.map(({ customer }) => 
      `${customer.name} ${customer.surname}`
    ).join(', ');
  };

  // Get status badge class based on payment status
  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300';
      case 'partial':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300';
      default:
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300';
    }
  };
  
  // Handle opening the invoice modal
  const handleViewInvoice = () => {
    setIsInvoiceModalOpen(true);
  };
  
  // Handle closing the invoice modal
  const handleCloseInvoiceModal = () => {
    setIsInvoiceModalOpen(false);
  };

  // Early return if modal is not open
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50" aria-labelledby="modal-title" role="dialog" aria-modal="true">
      
      {/* Modal container with viewport-centered sticky positioning */}
      <div 
        className="fixed top-1/2 left-1/2 w-[90vw] sm:w-full max-w-2xl max-h-[60vh] p-1 sm:p-2 z-50"
        style={{
          transform: `translate(-50%, -50%) translate(${modalPosition.x}px, ${modalPosition.y}px)`,
          transition: isDragging ? 'none' : 'transform 0.3s ease-out'
        }}
      >
        {/* Compact modal panel */}
        <div className="relative w-full h-full transform overflow-hidden rounded-lg bg-white dark:bg-gray-800 text-left shadow-xl transition-all flex flex-col">
          {/* Modal header - More compact */}
          <div className="bg-gradient-to-r from-primary-600 to-primary-500 dark:from-primary-700 dark:to-primary-600 px-6 py-4 flex justify-between items-center text-white cursor-move select-none"
               onMouseDown={handleMouseDown}>
            <div className="flex items-center space-x-3">
              <div className="bg-white bg-opacity-20 rounded-full p-2">
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold" id="modal-title">
              {t('reservation.details')}
            </h3>
            </div>
            <button
              type="button"
              className="rounded-full bg-white bg-opacity-20 hover:bg-opacity-30 p-2 focus:outline-none transition-colors duration-200"
              onClick={onClose}
            >
              <span className="sr-only">{t('common.close')}</span>
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Loading state */}
          {isLoading ? (
            <div className="flex justify-center items-center h-48">
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary-500"></div>
            </div>
          ) : error ? (
            <div className="bg-red-50 dark:bg-red-900 p-4 m-4 rounded-md">
              <p className="text-red-700 dark:text-red-200">{error}</p>
            </div>
          ) : reservation ? (
            <>
              {/* Payment Status Summary - Always visible at top */}
              <div className="px-6 py-4 bg-gray-50 dark:bg-gray-700 border-b border-gray-200 dark:border-gray-600">
                <div className="grid grid-cols-3 gap-4">
                  <div className="text-center">
                    <div className="text-sm text-gray-500 dark:text-gray-400">{t('reservation.totalPrice')}</div>
                    <div className="text-lg font-bold text-gray-900 dark:text-white">{formatCurrency(reservation.adjusted_price)}</div>
                  </div>
                  <div className="text-center border-x border-gray-200 dark:border-gray-600">
                    <div className="text-sm text-gray-500 dark:text-gray-400">{t('reservation.totalPaid')}</div>
                    <div className="text-lg font-bold text-green-600 dark:text-green-400">{formatCurrency(reservation.total_paid)}</div>
                  </div>
                  <div className="text-center">
                    <div className="text-sm text-gray-500 dark:text-gray-400">{t('reservation.remainingBalance')}</div>
                    <div className="text-lg font-bold text-red-600 dark:text-red-400">{formatCurrency(reservation.remaining_balance)}</div>
                  </div>
                </div>
                
                {/* Payment progress bar */}
                <div className="mt-3">
                  <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 mb-1">
                    <span>{t('payment.paymentProgress')}</span>
                    <span>{Math.round((reservation.total_paid / reservation.adjusted_price) * 100)}%</span>
                  </div>
                  <div className="w-full bg-gray-200 dark:bg-gray-600 rounded-full h-2">
                    <div 
                      className="bg-gradient-to-r from-primary-500 to-primary-600 h-2 rounded-full transition-all duration-300" 
                      style={{ 
                        width: `${Math.min(100, (reservation.total_paid / reservation.adjusted_price) * 100)}%` 
                      }}
                    ></div>
                  </div>
                </div>
              </div>

              {/* Tabs - Updated for 3 separate tabs */}
              <div className="px-6 py-2 border-b border-gray-200 dark:border-gray-600">
                <nav className="flex space-x-6">
                  <button
                    className={`py-2 px-1 border-b-2 font-medium text-sm transition-colors ${
                      activeTab === 'trip'
                        ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200'
                    }`}
                    onClick={() => setActiveTab('trip')}
                  >
                    {t('trip.details')}
                  </button>
                  <button
                    className={`py-2 px-1 border-b-2 font-medium text-sm transition-colors ${
                      activeTab === 'customers'
                        ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200'
                    }`}
                    onClick={() => setActiveTab('customers')}
                  >
                    {t('customer.details')} ({reservation.customers?.length || 0})
                  </button>
                  <button
                    className={`py-2 px-1 border-b-2 font-medium text-sm transition-colors ${
                      activeTab === 'payments'
                        ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200'
                    }`}
                    onClick={() => setActiveTab('payments')}
                  >
                    {t('payment.paymentHistory')} ({reservation.payments?.length || 0})
                  </button>
                </nav>
              </div>

              {/* Tab content - More compact */}
              <div className="p-6 max-h-[60vh] overflow-y-auto">
                {/* Trip Details Tab */}
                {activeTab === 'trip' && (
                  <div className="space-y-6">
                    {/* Trip & Reservation Details Combined */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Trip Details */}
                      <div className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-gray-700 dark:to-gray-600 p-4 rounded-lg">
                        <h4 className="text-lg font-semibold mb-3 text-gray-900 dark:text-white flex items-center">
                          <svg className="h-5 w-5 mr-2 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                        {t('trip.details')}
                      </h4>
                        <div className="space-y-3">
                          <div className="flex justify-between">
                            <span className="text-sm text-gray-600 dark:text-gray-300">{t('trip.location')}</span>
                            <span className="text-sm font-medium text-gray-900 dark:text-white">{reservation.trip.location}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-sm text-gray-600 dark:text-gray-300">{t('trip.departureDate')}</span>
                            <span className="text-sm font-medium text-gray-900 dark:text-white">{formatDate(reservation.trip.departure_date)}</span>
                        </div>
                          <div className="flex justify-between">
                            <span className="text-sm text-gray-600 dark:text-gray-300">{t('trip.returnDate')}</span>
                            <span className="text-sm font-medium text-gray-900 dark:text-white">{formatDate(reservation.trip.return_date) || '-'}</span>
                        </div>
                          <div className="flex justify-between">
                            <span className="text-sm text-gray-600 dark:text-gray-300">{t('trip.price')}</span>
                            <span className="text-sm font-medium text-gray-900 dark:text-white">{formatCurrency(reservation.trip.price)}</span>
                          </div>
                          {reservation.trip.season && (
                            <div className="flex justify-between">
                              <span className="text-sm text-gray-600 dark:text-gray-300">{t('trip.season')}</span>
                              <span className="text-sm font-medium text-gray-900 dark:text-white">{reservation.trip.season} هـ</span>
                            </div>
                          )}
                      </div>
                    </div>

                    {/* Reservation Details */}
                      <div className="bg-gradient-to-br from-green-50 to-emerald-50 dark:from-gray-700 dark:to-gray-600 p-4 rounded-lg">
                        <h4 className="text-lg font-semibold mb-3 text-gray-900 dark:text-white flex items-center">
                          <svg className="h-5 w-5 mr-2 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                        {t('reservation.details')}
                      </h4>
                        <div className="space-y-3">
                          <div className="flex justify-between">
                            <span className="text-sm text-gray-600 dark:text-gray-300">{t('reservation.reservationDate')}</span>
                            <span className="text-sm font-medium text-gray-900 dark:text-white">{formatDate(reservation.reservation_date)}</span>
                        </div>
                          <div className="flex justify-between">
                            <span className="text-sm text-gray-600 dark:text-gray-300">{t('reservation.paymentType.title')}</span>
                            <span className="text-sm font-medium text-gray-900 dark:text-white">{t(`reservation.paymentType.${reservation.payment_type}`)}</span>
                        </div>
                          <div className="flex justify-between">
                            <span className="text-sm text-gray-600 dark:text-gray-300">{t('reservation.adjustedPrice')}</span>
                            <span className="text-sm font-medium text-gray-900 dark:text-white">{formatCurrency(reservation.adjusted_price)}</span>
                        </div>
                          <div className="flex justify-between items-center">
                            <span className="text-sm text-gray-600 dark:text-gray-300">{t('common.status')}</span>
                            <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                              reservation.status === 'active' 
                                ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300' 
                                : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300'
                            }`}>
                              {t(`reservation.status.${reservation.status}`)}
                            </span>
                        </div>
                          <div className="flex justify-between items-center">
                            <span className="text-sm text-gray-600 dark:text-gray-300">{t('reservation.paymentStatus')}</span>
                            <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${getStatusBadgeClass(reservation.payment_status)}`}>
                              {t(`reservation.status.${reservation.payment_status}`)}
                            </span>
                          </div>
                        </div>
                        </div>
                      </div>
                      
                      {/* Notes */}
                      {reservation.notes && (
                      <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 p-4 rounded-lg">
                        <h5 className="text-sm font-medium text-amber-800 dark:text-amber-200 mb-2 flex items-center">
                          <svg className="h-4 w-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                            {t('reservation.notes')}
                        </h5>
                        <p className="text-sm text-amber-700 dark:text-amber-300">{reservation.notes}</p>
                        </div>
                      )}
                    </div>
                )}

                {/* Customer Details Tab */}
                {activeTab === 'customers' && (
                  <div className="space-y-6">
                    {/* Customer Details */}
                    <div className="bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 p-6 rounded-lg">
                      <h4 className="text-xl font-semibold mb-4 text-gray-900 dark:text-white flex items-center">
                        <svg className="h-6 w-6 mr-2 text-purple-600 dark:text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                        </svg>
                        {t('customer.details')} ({reservation.customers?.length || 0} {reservation.customers?.length === 1 ? t('customer.title.singular') : t('customer.title')})
                      </h4>
                      
                      <div className="space-y-4">
                        {reservation.customers?.map(({ customer }, index) => (
                          <div key={index} className="bg-white dark:bg-purple-800/30 p-4 rounded-lg border border-purple-200 dark:border-purple-700">
                            <div className="flex items-start space-x-4 mb-4">
                              <div className="w-16 h-16 rounded-full overflow-hidden bg-gray-100 dark:bg-gray-800 border-2 border-purple-200 dark:border-purple-700 flex-shrink-0">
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
                                  <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                  </svg>
                                </div>
                              </div>
                              <div className="flex-1">
                                <div className="text-lg font-semibold text-gray-900 dark:text-white">
                                  {customer.name} {customer.surname}
                                </div>
                                <div className="text-sm text-purple-600 dark:text-purple-400 mt-1">
                                  {t('customer.passportNumber')}: {customer.passport_number}
                                </div>
                              </div>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div>
                                <div className="text-sm font-medium text-purple-700 dark:text-purple-300 mb-1">
                                  {t('customer.contact')}
                                </div>
                                <div className="text-base text-gray-900 dark:text-white">
                                  {customer.phone_number || '-'}
                                </div>
                              </div>
                              <div>
                                <div className="text-sm font-medium text-purple-700 dark:text-purple-300 mb-1">
                                  {t('customer.email')}
                                </div>
                                <div className="text-base text-gray-900 dark:text-white">
                                  {customer.email || '-'}
                                </div>
                              </div>
                            </div>
                            {customer.email && (
                              <div className="mt-3 pt-3 border-t border-purple-200 dark:border-purple-700">
                                <div className="text-sm font-medium text-purple-700 dark:text-purple-300 mb-1">
                                  {t('customer.email')}
                                </div>
                                <div className="text-base text-gray-900 dark:text-white">
                                  {customer.email}
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Payments Tab */}
                {activeTab === 'payments' && (
                  <div className="space-y-6">
                    {/* Payments List */}
                    <div>
                      <h4 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white flex items-center">
                        <svg className="h-5 w-5 mr-2 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                        </svg>
                        {t('payment.paymentHistory')}
                      </h4>
                      
                      {reservation.payments && reservation.payments.length > 0 ? (
                        <div className="space-y-3">
                              {reservation.payments.map((payment, index) => (
                            <div key={index} className="bg-gray-50 dark:bg-gray-700 p-4 rounded-lg border border-gray-200 dark:border-gray-600">
                              <div className="flex justify-between items-center">
                                <div className="flex items-center space-x-3">
                                  <div className="bg-green-100 dark:bg-green-900 rounded-full p-2">
                                    <svg className="h-4 w-4 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                                    </svg>
                                  </div>
                                  <div>
                                    <div className="font-semibold text-gray-900 dark:text-white">
                                      {formatCurrency(payment.amount)}
                                    </div>
                                    <div className="text-sm text-gray-600 dark:text-gray-300">
                                      {t(`payment.paymentMethod.${payment.payment_method}`)}
                                    </div>
                                  </div>
                                </div>
                                <div className="text-right">
                                  <div className="text-sm font-medium text-gray-900 dark:text-white">
                                    {formatDate(payment.payment_date)}
                                  </div>
                                  {payment.reference_number && (
                                    <div className="text-xs text-gray-500 dark:text-gray-400">
                                      {payment.reference_number}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                          <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                          </svg>
                          <p className="mt-2">{t('payment.noPayments')}</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Modal footer - More compact */}
              <div className="bg-gray-50 dark:bg-gray-700 px-6 py-3 flex justify-end space-x-3 border-t border-gray-200 dark:border-gray-600">
                <button
                  type="button"
                  className="inline-flex items-center px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 transition-colors"
                  onClick={onClose}
                >
                  {t('common.close')}
                </button>
                <button
                  type="button"
                  className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 transition-colors"
                  onClick={handleViewInvoice}
                >
                  <svg className="mr-2 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  {t('receipt.viewInvoice')}
                </button>
              </div>
              
              {/* Invoice Modal */}
              <ReservationInvoiceModal 
                isOpen={isInvoiceModalOpen}
                onClose={handleCloseInvoiceModal}
                reservation={reservation}
              />
            </>
          ) : (
            <div className="p-6 text-center text-gray-500 dark:text-gray-400">
              <svg className="mx-auto h-12 w-12 text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              {t('reservation.noData')}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ReservationDetailsModal; 