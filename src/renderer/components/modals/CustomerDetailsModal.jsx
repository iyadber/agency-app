import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { formatCurrencySync, formatDateSync } from '../../utils/formatters';
import { calculateTotalPaidUpToDate, computeRemainingBalance } from '../../utils/payments';

const CustomerDetailsModal = ({ isOpen, onClose, customerId }) => {
  const { t, i18n } = useTranslation();
  const [customer, setCustomer] = useState(null);
  const [activeTab, setActiveTab] = useState('personal');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isExiting, setIsExiting] = useState(false);
  const [isRTL, setIsRTL] = useState(false);
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const [printContent, setPrintContent] = useState('');
  
  // Drag functionality state
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [initialMousePos, setInitialMousePos] = useState({ x: 0, y: 0 });
  const [modalPosition, setModalPosition] = useState({ x: 0, y: 0 });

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

  // Fetch customer details when the modal opens or customerId changes
  useEffect(() => {
    if (isOpen && customerId) {
      fetchCustomerDetails(customerId);
    }
  }, [isOpen, customerId]);

  // Function to fetch customer details
  const fetchCustomerDetails = async (id) => {
    try {
      setIsLoading(true);
      setError(null);

      const response = await window.api.customers.getById(id);

      if (response.success) {
        setCustomer(response.data);
      } else {
        setError(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error fetching customer details:', err);
      setError(err.message || t('common.error'));
    } finally {
      setIsLoading(false);
    }
  };

  // Format date using centralized utility
  const formatDate = (dateString) => {
    return formatDateSync(dateString);
  };

  // Format currency using centralized utility
  const formatCurrency = (amount) => {
    return formatCurrencySync(amount);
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

  // Extract customer reservations and payments
  const reservations = customer?.reservations?.map(r => r.reservation) || [];

  // Calculate remaining balance for a reservation
  const calculateRemainingBalance = (reservation, asOfDate = new Date().toISOString()) => {
    // Use utility to compute remaining balance as-of the given date
    return computeRemainingBalance(reservation, asOfDate);
  };

  // Get all payments from all reservations
  const payments = reservations.reduce((allPayments, reservation) => {
    return allPayments.concat(
      (reservation.payments || []).map(payment => ({
        ...payment,
        trip: reservation.trip,
        adjusted_price: reservation.adjusted_price,
        payment_status: reservation.payment_status,
        remaining_balance: calculateRemainingBalance(reservation)
      }))
    );
  }, []);

  // Handle printing customer payments
  const handlePrintPayments = () => {
    if (!payments || payments.length === 0) return;

    const fPrice = (price) => formatCurrencySync(price);
    const fDate = (d) => formatDateSync(d);

    const tableRows = reservations.map(reservation => {
      const resPayments = (reservation.payments || [])
        .filter(p => p.verification_status !== 'rejected')
        .sort((a, b) => new Date(a.payment_date) - new Date(b.payment_date));
      
      if (resPayments.length === 0) return '';
      
      const rowSpan = resPayments.length;
      const tripLocation = reservation.trip?.location || '-';
      const adjPrice = fPrice(reservation.adjusted_price);
      const status = t('reservation.status.' + reservation.payment_status);
      const remaining = fPrice(calculateRemainingBalance(reservation));
      
      return resPayments.map((payment, index) => {
        if (index === 0) {
          return `
            <tr>
              <td rowspan="${rowSpan}">${tripLocation}</td>
              <td rowspan="${rowSpan}">${adjPrice}</td>
              <td rowspan="${rowSpan}">${status}</td>
              <td class="amount-cell">${fPrice(payment.amount)}</td>
              <td rowspan="${rowSpan}">${remaining}</td>
              <td>${fDate(payment.payment_date)}</td>
              <td>${payment.recipe_number || '-'}</td>
            </tr>
          `;
        } else {
          return `
            <tr>
              <td class="amount-cell">${fPrice(payment.amount)}</td>
              <td>${fDate(payment.payment_date)}</td>
              <td>${payment.recipe_number || '-'}</td>
            </tr>
          `;
        }
      }).join('');
    }).join('');

    const totalAmount = payments.reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);

    const content = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <title>تاريخ دفوعات الزبون ${customer.name} ${customer.surname}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Noto+Kufi+Arabic:wght@400;600;700&display=swap');
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Noto Kufi Arabic', 'Segoe UI', Tahoma, sans-serif; font-size: 12px; color: #1a1a1a; background: #fff; direction: rtl; }
    .page { max-width: 210mm; margin: 0 auto; padding: 15mm; }
    .header { text-align: center; margin-bottom: 20px; }
    .header h1 { font-size: 20px; font-weight: 700; color: #1e3a5f; margin-bottom: 5px; }
    .header .sub { font-size: 14px; color: #555; }
    table.main { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
    table.main th, table.main td { border: 1.5px solid #333; padding: 8px; text-align: center; vertical-align: middle; }
    table.main th { background: #e8eef4; font-weight: 700; font-size: 12px; color: #1e3a5f; }
    table.main td { font-size: 11px; }
    table.main tr:nth-child(even) { background: #f8f9fb; }
    table.main .amount-cell { font-weight: 700; }
    table.main .total-row { background: #d6e4f0 !important; font-weight: 700; font-size: 13px; }
    .footer { margin-top: 30px; text-align: center; font-size: 10px; color: #888; border-top: 1px solid #ddd; padding-top: 10px; }
    @media print {
      .page { padding: 5mm; }
    }
  </style>
</head>
<body>
  <div class="page">
    <div class="header">
      <h1>تاريخ الدفوعات</h1>
      <div class="sub">الزبون: ${customer.name} ${customer.surname}</div>
    </div>

    <table class="main">
      <thead>
        <tr>
          <th>الرحلة</th>
          <th>السعر المعدل</th>
          <th>حالة الدفع</th>
          <th>المبلغ</th>
          <th>المتبقي</th>
          <th>تاريخ الدفع</th>
          <th>رقم الوصل</th>
        </tr>
      </thead>
      <tbody>
        ${tableRows}
        <tr class="total-row">
          <td colspan="3">المجموع</td>
          <td class="amount-cell">${fPrice(totalAmount)}</td>
          <td colspan="3"></td>
        </tr>
      </tbody>
    </table>

    <div class="footer">
      طبع في: ${new Date().toLocaleDateString('ar-DZ')} في ${new Date().toLocaleTimeString('ar-DZ')} • نظام إدارة الوكالة
    </div>
  </div>
</body>
</html>`;

    setPrintContent(content);
    setShowPrintPreview(true);
  };

  // Handle actual printing
  const handlePrint = () => {
    const printWindow = window.open('', '_blank', 'width=800,height=600');
    printWindow.document.write(printContent);
    printWindow.document.close();
    
    // Wait for content to load then print
    printWindow.onload = () => {
      printWindow.print();
      printWindow.close();
    };
  };

  return (
    <>
      {/* Print Preview Modal */}
      {showPrintPreview && (
        <div className="fixed inset-0 z-[60] overflow-y-auto flex items-center justify-center bg-black bg-opacity-50" aria-labelledby="print-preview-title" role="dialog" aria-modal="true">
          <div className="relative w-full max-w-4xl mx-4 my-8 bg-white dark:bg-gray-800 rounded-xl shadow-xl">
            {/* Preview Header */}
            <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-600">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white" id="print-preview-title">
                {t('common.printPreview')} - {customer?.name} {customer?.surname}
              </h3>
              <button
                type="button"
                className="rounded-full bg-transparent text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 focus:outline-none p-1.5 transition-colors duration-200"
                onClick={() => setShowPrintPreview(false)}
                aria-label="Close preview"
              >
                <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Preview Content */}
            <div className="p-4 max-h-[70vh] overflow-y-auto">
              <div className="bg-gray-100 dark:bg-gray-700 rounded-lg p-4">
                <iframe
                  srcDoc={printContent}
                  className="w-full h-[500px] border-0 rounded"
                  title="Print Preview"
                />
              </div>
            </div>

            {/* Preview Footer */}
            <div className="flex items-center justify-end gap-3 p-4 border-t border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700">
              <button
                type="button"
                className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 transition-colors duration-200"
                onClick={() => setShowPrintPreview(false)}
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                className="px-4 py-2 text-sm font-medium text-white bg-primary-600 border border-transparent rounded-md hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 transition-colors duration-200 flex items-center gap-2"
                onClick={() => {
                  handlePrint();
                  setShowPrintPreview(false);
                }}
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                </svg>
                {t('common.print')}
              </button>
            </div>
          </div>
        </div>
      )}

    <div 
      className="fixed sticky inset-0 z-50 overflow-y-auto flex items-center justify-center" 
      style={{ overflow : "visible" }}
      aria-labelledby="modal-title" 
      role="dialog" 
      aria-modal="true"
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      
      {/* Modal container with perfect centering */}
      <div 
        className="relative z-10 w-full max-w-4xl px-4 my-8 mx-auto"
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
          <div 
            className="bg-gradient-to-r from-primary-600 to-primary-500 dark:from-primary-700 dark:to-primary-800 px-4 py-4 sm:px-6 flex justify-between items-center cursor-move select-none"
            onMouseDown={handleMouseDown}
          >
            <h3 className="text-lg font-bold leading-6 text-white" id="modal-title">
              {t('customer.details')}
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

          {/* Loading state */}
          {isLoading ? (
            <div className="flex justify-center items-center h-64 bg-white dark:bg-gray-800">
              <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-primary-500"></div>
            </div>
          ) : error ? (
            <div className="bg-white dark:bg-gray-800 px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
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
            </div>
          ) : customer ? (
            <>
              {/* Tabs */}
              <div className="px-4 py-1.5 border-b border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800">
                <nav className="flex -mb-px gap-6">
                  <button
                    className={`py-1.5 px-1 border-b-2 font-medium text-sm transition-all duration-200 ${
                      activeTab === 'personal'
                        ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200'
                    }`}
                    onClick={() => setActiveTab('personal')}
                  >
                    {t('customer.personalInfo')}
                  </button>
                  <button
                    className={`py-1.5 px-1 border-b-2 font-medium text-sm transition-all duration-200 ${
                      activeTab === 'reservations'
                        ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200'
                    }`}
                    onClick={() => setActiveTab('reservations')}
                  >
                    {t('customer.reservationHistory')}
                  </button>
                  <button
                    className={`py-1.5 px-1 border-b-2 font-medium text-sm transition-all duration-200 ${
                      activeTab === 'payments'
                        ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200'
                    }`}
                    onClick={() => setActiveTab('payments')}
                  >
                    {t('customer.paymentHistory')}
                  </button>
                </nav>
              </div>

              {/* Tab content */}
              <div className="bg-white dark:bg-gray-800 p-4 max-h-[65vh] overflow-y-auto">
                {/* Personal Information */}
                {activeTab === 'personal' && (
                  <div className="space-y-3">
                    {/* Combined Customer Info Section */}
                    <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-3">
                      <div className="flex items-start space-x-4 mb-3">
                        <div className="w-16 h-16 rounded-full overflow-hidden bg-gray-100 dark:bg-gray-800 border-2 border-gray-300 dark:border-gray-600 flex-shrink-0">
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
                        <div className="flex-1 min-w-0">
                          <h4 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">
                            {customer.name} {customer.surname}
                          </h4>
                          <p className="text-sm text-gray-500 dark:text-gray-400">
                            {customer.passport_number || t('customer.noPassport')}
                          </p>
                      </div>
                    </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
                        <div className="flex items-center space-x-2">
                          <span className="text-gray-500 dark:text-gray-400 font-medium">{t('customer.phoneNumber')}:</span>
                          <span className="text-gray-900 dark:text-white">{customer.phone_number || '-'}</span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <span className="text-gray-500 dark:text-gray-400 font-medium">{t('customer.email')}:</span>
                          <span className="text-gray-900 dark:text-white truncate">{customer.email || '-'}</span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <span className="text-gray-500 dark:text-gray-400 font-medium">{t('customer.creationDate')}:</span>
                          <span className="text-gray-900 dark:text-white">{formatDate(customer.creation_date)}</span>
                        </div>
                      </div>
                    </div>

                    {/* Summary Stats - Compact */}
                    <div className="grid grid-cols-3 gap-3">
                      <div className="bg-gradient-to-r from-blue-50 to-blue-100 dark:from-blue-900 dark:to-blue-800 p-3 rounded-lg text-center">
                        <p className="text-2xl font-bold text-blue-600 dark:text-blue-300">{reservations.length}</p>
                        <p className="text-xs text-blue-700 dark:text-blue-400 font-medium">{t('reservation.total')}</p>
                        </div>
                      <div className="bg-gradient-to-r from-green-50 to-green-100 dark:from-green-900 dark:to-green-800 p-3 rounded-lg text-center">
                        <p className="text-2xl font-bold text-green-600 dark:text-green-300">{payments.length}</p>
                        <p className="text-xs text-green-700 dark:text-green-400 font-medium">{t('payment.total')}</p>
                        </div>
                      <div className="bg-gradient-to-r from-purple-50 to-purple-100 dark:from-purple-900 dark:to-purple-800 p-3 rounded-lg text-center">
                        <p className="text-lg font-bold text-purple-600 dark:text-purple-300">
                            {formatCurrency(payments
                              .filter(payment => payment.verification_status !== 'rejected')
                              .reduce((total, payment) => total + payment.amount, 0))}
                          </p>
                        <p className="text-xs text-purple-700 dark:text-purple-400 font-medium">{t('payment.totalSpent')}</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Reservations */}
                {activeTab === 'reservations' && (
                  <div>
                    <h4 className="text-base font-semibold mb-3 text-gray-900 dark:text-white">
                      {t('customer.reservationHistory')} ({reservations.length})
                    </h4>

                    {reservations.length > 0 ? (
                      <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                          <thead className="bg-gray-50 dark:bg-gray-700">
                            <tr>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                {t('trip.location')}
                              </th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                {t('trip.departureDate')}
                              </th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                {t('reservation.adjustedPrice')}
                              </th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                {t('reservation.paymentStatus')}
                              </th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                {t('reservation.remainingBalance')}
                              </th>
                            </tr>
                          </thead>
                          <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                            {reservations.map((reservation) => (
                              <tr key={reservation.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                                <td className="px-3 py-2 text-sm font-medium text-gray-900 dark:text-white">
                                  {reservation.trip?.location || '-'}
                                </td>
                                <td className="px-3 py-2 text-sm text-gray-600 dark:text-gray-300">
                                  {formatDate(reservation.trip?.departure_date)}
                                </td>
                                <td className="px-3 py-2 text-sm font-semibold text-gray-900 dark:text-white">
                                  {formatCurrency(reservation.adjusted_price)}
                                </td>
                                <td className="px-3 py-2">
                                  <span className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${
                                    reservation.payment_status === 'completed' 
                                      ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                                      : reservation.payment_status === 'partial'
                                        ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
                                        : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                                  }`}>
                                    {t(`reservation.status.${reservation.payment_status}`)}
                                  </span>
                                </td>
                                <td className="px-3 py-2 text-sm font-semibold text-gray-900 dark:text-white">
                                  {formatCurrency(calculateRemainingBalance(reservation))}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="text-center py-6 text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-700 rounded-lg">
                        <svg className="w-8 h-8 mx-auto mb-2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                        </svg>
                        <p className="text-sm">{t('customer.noReservations')}</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Payments */}
                {activeTab === 'payments' && (
                  <div>
                    <div className="flex justify-between items-center mb-3">
                      <h4 className="text-base font-semibold text-gray-900 dark:text-white">
                        {t('customer.paymentHistory')} ({payments.length})
                      </h4>
                      {payments.length > 0 && (
                        <button
                          onClick={handlePrintPayments}
                          className={`inline-flex items-center px-3 py-1.5 border border-transparent text-sm font-medium rounded-md text-primary-700 bg-primary-100 hover:bg-primary-200 dark:text-primary-200 dark:bg-primary-900 dark:hover:bg-primary-800 transition-colors ${isRTL ? 'ml-2' : 'mr-2'}`}
                        >
                          <svg className={`w-4 h-4 ${isRTL ? 'ml-1.5' : 'mr-1.5'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                          </svg>
                          طباعة
                        </button>
                      )}
                    </div>

                    {payments.length > 0 ? (
                      <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                          <thead className="bg-gray-50 dark:bg-gray-700">
                            <tr>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                {t('trip.location')}
                              </th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                {t('payment.amount')}
                              </th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                {t('payment.paymentMethod.title')}
                              </th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                {t('payment.paymentDate')}
                              </th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                {t('payment.referenceNumber')}
                              </th>
                            </tr>
                          </thead>
                          <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                            {payments.map((payment) => (
                              <tr key={payment.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                                <td className="px-3 py-2 text-sm font-medium text-gray-900 dark:text-white">
                                  {payment.trip?.location || '-'}
                                </td>
                                <td className="px-3 py-2 text-sm font-semibold text-gray-900 dark:text-white">
                                  {formatCurrency(payment.amount)}
                                </td>
                                <td className="px-3 py-2 text-sm text-gray-600 dark:text-gray-300">
                                  {t(`payment.paymentMethod.${payment.payment_method}`)}
                                </td>
                                <td className="px-3 py-2 text-sm text-gray-600 dark:text-gray-300">
                                  {formatDate(payment.payment_date)}
                                </td>
                                <td className="px-3 py-2 text-sm text-gray-600 dark:text-gray-300">
                                  {payment.reference_number || '-'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="text-center py-6 text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-700 rounded-lg">
                        <svg className="w-8 h-8 mx-auto mb-2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                        </svg>
                        <p className="text-sm">{t('customer.noPayments')}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Modal footer with subtle separator */}
              <div className="bg-gray-50 dark:bg-gray-700 px-4 py-4 sm:px-6 sm:flex sm:flex-row-reverse border-t border-gray-200 dark:border-gray-600">
                <button
                  type="button"
                  className={`mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 dark:border-gray-600 shadow-sm px-4 py-2 bg-white dark:bg-gray-800 text-base font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 sm:mt-0 ${isRTL ? '' : 'sm:ml-3'} sm:w-auto sm:text-sm transition-all duration-200`}
                  onClick={handleClose}
                >
                  {t('common.close')}
                </button>
              </div>
            </>
          ) : (
            <div className="bg-white dark:bg-gray-800 p-4 text-center text-gray-500 dark:text-gray-400">
              {t('customer.noData')}
            </div>
          )}
        </div>
      </div>
    </div>
    </>
  );
};

export default CustomerDetailsModal; 