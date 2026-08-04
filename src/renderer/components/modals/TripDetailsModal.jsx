import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { formatCurrencySync, formatDateSync } from '../../utils/formatters';
import { calculateTotalPaidUpToDate, computeRemainingBalance } from '../../utils/payments';

const TripDetailsModal = ({ isOpen, onClose, tripId }) => {
  const { t, i18n } = useTranslation();
  const [trip, setTrip] = useState(null);
  const [costs, setCosts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [isExiting, setIsExiting] = useState(false);
  const [isRTL, setIsRTL] = useState(false);
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const [printContent, setPrintContent] = useState('');
  const [printType, setPrintType] = useState('overview');
  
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

  // Fetch trip details from the database
  const fetchTripDetails = async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      console.log('TripDetailsModal: Fetching trip details for ID:', tripId);
      const response = await window.api.trips.getById(tripId);
      console.log('TripDetailsModal: API response:', response);
      
      if (response.success) {
        console.log('TripDetailsModal: Setting trip data:', response.data);
        setTrip(response.data);
      } else {
        console.error('TripDetailsModal: Error in API response:', response.error);
        setError(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error fetching trip details:', err);
      setError(err.message || t('common.error'));
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch costs related to the trip
  const fetchTripCosts = async () => {
    try {
      console.log('TripDetailsModal: Fetching costs for trip ID:', tripId);
      const response = await window.api.costs.getByTripId(tripId);
      console.log('TripDetailsModal: Costs API response:', response);
      
      if (response.success) {
        setCosts(response.data || []);
      } else {
        console.error('TripDetailsModal: Error fetching costs:', response.error);
        // Don't set error state for costs, just log it
      }
    } catch (err) {
      console.error('Error fetching trip costs:', err);
      // Don't set error state for costs, just log it
    }
  };

  // Generate print content when preview is opened
  useEffect(() => {
    if (showPrintPreview && trip && printType === 'overview') {
      generatePrintContent();
    }
  }, [showPrintPreview, trip, printType]);

  // Fetch trip details and costs when modal opens
  useEffect(() => {
    if (isOpen && tripId) {
      fetchTripDetails();
      fetchTripCosts();
    }
  }, [isOpen, tripId]);

  // Handle closing with animation
  const handleClose = () => {
    setIsExiting(true);
    setTimeout(() => {
      onClose();
      setIsExiting(false);
    }, 300);
  };

  // Handle printing trip details
  const generatePrintContent = () => {
    if (!trip) return;

    // Arabic translations
    const arabicText = {
      tripDetailsReport: 'تقرير تفاصيل الرحلة',
      tripInformation: 'معلومات الرحلة',
      departureDate: 'تاريخ المغادرة',
      returnDate: 'تاريخ العودة',
      pricePerPerson: 'السعر للفرد',
      totalSeats: 'إجمالي المقاعد',
      availableSeats: 'المقاعد المتاحة',
      season: 'الموسم',
      createdDate: 'تاريخ الإنشاء',
      description: 'الوصف',
      summaryStatistics: 'الإحصائيات الملخصة',
      totalCustomers: 'إجمالي العملاء',
      seatUtilization: 'استخدام المقاعد',
      totalRevenue: 'إجمالي الإيرادات',
      totalCosts: 'إجمالي التكاليف',
      financialOverview: 'النظرة المالية',
      paymentStatus: 'حالة الدفع',
      totalExpected: 'الإجمالي المتوقع',
      amountCollected: 'المبلغ المحصل',
      outstanding: 'المتبقي',
      collectionRate: 'معدل التحصيل',
      profitAndLoss: 'الربح والخسارة',
      revenueCollected: 'الإيرادات (المحصلة)',
      netResult: 'صافي النتيجة',
      customerList: 'قائمة العملاء',
      name: 'الاسم',
      passport: 'جواز السفر',
      contact: 'الاتصال',
      reservationDate: 'تاريخ الحجز',
      recipes: 'الوصفات (معاملات الدفع)',
      customer: 'العميل',
      amount: 'المبلغ',
      method: 'الطريقة',
      date: 'التاريخ',
      status: 'الحالة',
      notes: 'الملاحظات',
      reservationTotal: 'إجمالي الحجز',
      remainingBalance: 'الرصيد المتبقي',
      costBreakdown: 'تفصيل التكاليف',
      category: 'الفئة',
      vendor: 'المورد',
      printedOn: 'مطبوع في',
      generatedBy: 'تم إنشاؤه بواسطة نظام إدارة الوكالة',
      at: 'في'
    };

    // English translations
    const englishText = {
      tripDetailsReport: 'Trip Details Report',
      tripInformation: 'Trip Information',
      departureDate: 'Departure Date',
      returnDate: 'Return Date',
      pricePerPerson: 'Price per Person',
      totalSeats: 'Total Seats',
      availableSeats: 'Available Seats',
      season: 'Season',
      createdDate: 'Created Date',
      description: 'Description',
      summaryStatistics: 'Summary Statistics',
      totalCustomers: 'Total Customers',
      seatUtilization: 'Seat Utilization',
      totalRevenue: 'Total Revenue',
      totalCosts: 'Total Costs',
      financialOverview: 'Financial Overview',
      paymentStatus: 'Payment Status',
      totalExpected: 'Total Expected',
      amountCollected: 'Amount Collected',
      outstanding: 'Outstanding',
      collectionRate: 'Collection Rate',
      profitAndLoss: 'Profit & Loss',
      revenueCollected: 'Revenue (Collected)',
      netResult: 'Net Result',
      customerList: 'Customer List',
      name: 'Name',
      passport: 'Passport',
      contact: 'Contact',
      reservationDate: 'Reservation Date',
      recipes: 'Recipes (Payment Transactions)',
      customer: 'Customer',
      amount: 'Amount',
      method: 'Method',
      date: 'Date',
      status: 'Status',
      notes: 'Notes',
      reservationTotal: 'Reservation Total',
      remainingBalance: 'Remaining Balance',
      costBreakdown: 'Cost Breakdown',
      category: 'Category',
      vendor: 'Vendor',
      printedOn: 'Printed on',
      generatedBy: 'Generated by Agency Management System',
      at: 'at'
    };

    // Select text based on language
    const text = isRTL ? arabicText : englishText;
    
    const printContent = `
      <!DOCTYPE html>
      <html lang="en" dir="${isRTL ? 'rtl' : 'ltr'}">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Trip Details - ${trip.location}</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
          
          * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
          }
          
          body {
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            line-height: 1.6;
            color: #1f2937;
            background: white;
            font-size: 12px;
          }
          
          .container {
            max-width: 210mm;
            margin: 0 auto;
            padding: 20mm;
          }
          
          .header {
            text-align: center;
            border-bottom: 3px solid #3b82f6;
            padding-bottom: 20px;
            margin-bottom: 30px;
          }
          
          .header h1 {
            font-size: 28px;
            font-weight: 700;
            color: #1e40af;
            margin-bottom: 10px;
          }
          
          .header .subtitle {
            font-size: 16px;
            color: #6b7280;
            margin-bottom: 15px;
          }
          
          .header .status {
            display: inline-block;
            padding: 6px 12px;
            border-radius: 20px;
            font-size: 12px;
            font-weight: 600;
            text-transform: uppercase;
          }
          
          .status.active {
            background: #dcfce7;
            color: #166534;
          }
          
          .status.completed {
            background: #dbeafe;
            color: #1e40af;
          }
          
          .status.canceled {
            background: #fee2e2;
            color: #dc2626;
          }
          
          .section {
            margin-bottom: 30px;
            page-break-inside: avoid;
          }
          
          .section h2 {
            font-size: 18px;
            font-weight: 600;
            color: #1f2937;
            border-bottom: 2px solid #e5e7eb;
            padding-bottom: 8px;
            margin-bottom: 15px;
          }
          
          .grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 20px;
            margin-bottom: 20px;
          }
          
          .info-item {
            margin-bottom: 12px;
          }
          
          .info-label {
            font-weight: 600;
            color: #374151;
            font-size: 11px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-bottom: 4px;
          }
          
          .info-value {
            font-size: 13px;
            color: #1f2937;
            font-weight: 500;
          }
          
          .stats-grid {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 15px;
            margin-bottom: 25px;
          }
          
          .stat-card {
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            padding: 15px;
            text-align: center;
          }
          
          .stat-value {
            font-size: 20px;
            font-weight: 700;
            color: #1e40af;
            margin-bottom: 5px;
          }
          
          .stat-label {
            font-size: 11px;
            color: #64748b;
            font-weight: 500;
            text-transform: uppercase;
          }
          
          .financial-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 20px;
          }
          
          .financial-card {
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            padding: 20px;
          }
          
          .financial-card h3 {
            font-size: 14px;
            font-weight: 600;
            color: #1f2937;
            margin-bottom: 15px;
            display: flex;
            align-items: center;
            gap: 8px;
          }
          
          .financial-item {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 8px 0;
            border-bottom: 1px solid #e2e8f0;
          }
          
          .financial-item:last-child {
            border-bottom: none;
            font-weight: 600;
            font-size: 14px;
          }
          
          .financial-item .label {
            color: #64748b;
            font-size: 12px;
          }
          
          .financial-item .value {
            color: #1f2937;
            font-weight: 600;
          }
          
          .table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 15px;
            font-size: 11px;
          }
          
          .table th {
            background: #f1f5f9;
            color: #374151;
            font-weight: 600;
            padding: 10px 8px;
            text-align: left;
            border: 1px solid #e2e8f0;
            font-size: 11px;
          }
          
          .table td {
            padding: 8px;
            border: 1px solid #e2e8f0;
            color: #374151;
          }
          
          .table tr:nth-child(even) {
            background: #f8fafc;
          }
          
          .customer-row {
            display: flex;
            align-items: center;
            gap: 8px;
          }
          
          .customer-avatar {
            width: 24px;
            height: 24px;
            border-radius: 50%;
            background: #e2e8f0;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 10px;
            color: #64748b;
          }
          
          .footer {
            margin-top: 40px;
            padding-top: 20px;
            border-top: 2px solid #e5e7eb;
            text-align: center;
            color: #6b7280;
            font-size: 11px;
          }
          
          .print-date {
            text-align: right;
            margin-bottom: 20px;
            font-size: 11px;
            color: #6b7280;
          }
          
          @media print {
            body {
              font-size: 11px;
            }
            
            .container {
              padding: 15mm;
            }
            
            .header h1 {
              font-size: 24px;
            }
            
            .section {
              page-break-inside: avoid;
            }
            
            .page-break {
              page-break-before: always;
            }
          }
          
          @page {
            margin: 15mm;
            size: A4;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="print-date">
            ${text.printedOn}: ${new Date().toLocaleDateString()} ${text.at} ${new Date().toLocaleTimeString()}
          </div>
          
          <div class="header">
            <h1>${trip.location}</h1>
            <div class="subtitle">${text.tripDetailsReport}</div>
            <span class="status ${trip.status}">${trip.status.charAt(0).toUpperCase() + trip.status.slice(1)}</span>
          </div>
          
          <div class="section">
            <h2>${text.tripInformation}</h2>
            <div class="grid">
              <div>
                <div class="info-item">
                  <div class="info-label">${text.departureDate}</div>
                  <div class="info-value">${formatDate(trip.departure_date)}</div>
                </div>
                <div class="info-item">
                  <div class="info-label">${text.returnDate}</div>
                  <div class="info-value">${formatDate(trip.return_date)}</div>
                </div>
                <div class="info-item">
                  <div class="info-label">${text.pricePerPerson}</div>
                  <div class="info-value">${formatPrice(trip.price)}</div>
                </div>
                <div class="info-item">
                  <div class="info-label">${text.totalSeats}</div>
                  <div class="info-value">${trip.passenger_count}</div>
                </div>
              </div>
              <div>
                <div class="info-item">
                  <div class="info-label">${text.availableSeats}</div>
                  <div class="info-value">${trip.available_seats} (${Math.round((trip.available_seats / trip.passenger_count) * 100)}% available)</div>
                </div>
                <div class="info-item">
                  <div class="info-label">${text.season}</div>
                  <div class="info-value">${trip.season ? trip.season + ' هـ' : 'N/A'}</div>
                </div>
                <div class="info-item">
                  <div class="info-label">${text.createdDate}</div>
                  <div class="info-value">${formatDate(trip.creation_date)}</div>
                </div>
                ${trip.description ? `
                <div class="info-item">
                  <div class="info-label">${text.description}</div>
                  <div class="info-value">${trip.description.replace(/\n/g, '<br>')}</div>
                </div>
                ` : ''}
              </div>
            </div>
          </div>
          
          <div class="section">
            <h2>${text.summaryStatistics}</h2>
            <div class="stats-grid">
              <div class="stat-card">
                <div class="stat-value">${trip.reservations.reduce((total, reservation) => total + reservation.customers.length, 0)}</div>
                <div class="stat-label">${text.totalCustomers}</div>
              </div>
              <div class="stat-card">
                <div class="stat-value">${Math.round(((trip.passenger_count - trip.available_seats) / trip.passenger_count) * 100)}%</div>
                <div class="stat-label">${text.seatUtilization}</div>
              </div>
              <div class="stat-card">
                <div class="stat-value">${formatPrice(trip.reservations.reduce((total, res) => total + res.adjusted_price, 0))}</div>
                <div class="stat-label">${text.totalRevenue}</div>
              </div>
              <div class="stat-card">
                <div class="stat-value">${formatPrice(costs.reduce((total, cost) => total + cost.amount, 0))}</div>
                <div class="stat-label">${text.totalCosts}</div>
              </div>
            </div>
          </div>
          
          <div class="section">
            <h2>${text.financialOverview}</h2>
            <div class="financial-grid">
              <div class="financial-card">
                <h3>💰 ${text.paymentStatus}</h3>
                <div class="financial-item">
                  <span class="label">${text.totalExpected}:</span>
                  <span class="value">${formatPrice(trip.reservations.reduce((total, res) => total + res.adjusted_price, 0))}</span>
                </div>
                <div class="financial-item">
                  <span class="label">${text.amountCollected}:</span>
                  <span class="value">${formatPrice(trip.reservations.reduce((total, res) => total + calculateTotalPayments(res.payments, new Date().toISOString()), 0))}</span>
                </div>
                <div class="financial-item">
                  <span class="label">${text.outstanding}:</span>
                  <span class="value">${formatPrice(trip.reservations.reduce((total, res) => total + computeRemainingBalance(res, new Date().toISOString()), 0))}</span>
                </div>
                <div class="financial-item">
                  <span class="label">${text.collectionRate}:</span>
                  <span class="value">${Math.round((trip.reservations.reduce((total, res) => total + calculateTotalPayments(res.payments, new Date().toISOString()), 0) / trip.reservations.reduce((total, res) => total + res.adjusted_price, 0)) * 100) || 0}%</span>
                </div>
              </div>
              
              <div class="financial-card">
                <h3>📊 ${text.profitAndLoss}</h3>
                <div class="financial-item">
                  <span class="label">${text.revenueCollected}:</span>
                  <span class="value">${formatPrice(trip.reservations.reduce((total, res) => total + calculateTotalPayments(res.payments, new Date().toISOString()), 0))}</span>
                </div>
                <div class="financial-item">
                  <span class="label">${text.totalCosts}:</span>
                  <span class="value">${formatPrice(costs.reduce((total, cost) => total + cost.amount, 0))}</span>
                </div>
                <div class="financial-item">
                  <span class="label">${text.netResult}:</span>
                  <span class="value ${((trip.reservations.reduce((total, res) => total + calculateTotalPayments(res.payments, new Date().toISOString()), 0) - costs.reduce((total, cost) => total + cost.amount, 0)) >= 0) ? 'text-green-600' : 'text-red-600'}">${formatPrice(trip.reservations.reduce((total, res) => total + calculateTotalPayments(res.payments, new Date().toISOString()), 0) - costs.reduce((total, cost) => total + cost.amount, 0))}</span>
                </div>
              </div>
            </div>
          </div>
          
          <div class="section">
            <h2>${text.customerList}</h2>
            <table class="table">
              <thead>
                <tr>
                  <th>${text.name}</th>
                  <th>${text.passport}</th>
                  <th>${text.contact}</th>
                  <th>${text.reservationDate}</th>
                  <th>${text.paymentStatus}</th>
                </tr>
              </thead>
              <tbody>
                ${trip.reservations.flatMap(reservation => 
                  reservation.customers.map(({ customer }) => `
                    <tr>
                      <td>${customer.name} ${customer.surname}</td>
                      <td>${customer.passport_number}</td>
                      <td>${customer.phone_number || customer.email || '-'}</td>
                      <td>${formatDate(reservation.reservation_date)}</td>
                      <td>${reservation.payment_status.charAt(0).toUpperCase() + reservation.payment_status.slice(1)}</td>
                    </tr>
                  `)
                ).join('')}
              </tbody>
            </table>
          </div>
          
          <div class="section">
            <h2>${text.recipes}</h2>
            <table class="table">
              <thead>
                <tr>
                  <th>${text.customer}</th>
                  <th>${text.amount}</th>
                  <th>${text.method}</th>
                  <th>${text.date}</th>
                  <th>${text.status}</th>
                  <th>${text.reservationTotal}</th>
                  <th>${text.remainingBalance}</th>
                  <th>${text.notes}</th>
                </tr>
              </thead>
              <tbody>
                ${trip.reservations.flatMap(reservation => 
                  reservation.payments.map(payment => {
                    const customerNames = reservation.customers.map(({ customer }) => 
                      `${customer.name} ${customer.surname}`
                    ).join(', ');
                    
                    const methodLabels = {
                      cash: '💵 Cash',
                      ccp: '🏦 CCP',
                      gold: '🥇 Gold',
                      hand: '🤝 Hand',
                      other: '📋 Other'
                    };
                    
                    const statusLabels = {
                      verified: '✅ Verified',
                      pending: '⏳ Pending',
                      rejected: '❌ Rejected'
                    };

                    // Calculate remaining balance for this payment
                    const adjustedPrice = reservation.adjusted_price || 0;
                    
                    // Get all payments for this reservation (excluding rejected)
                    const reservationPayments = trip.reservations
                      .find(r => r.id === reservation.id)
                      .payments.filter(p => p.verification_status !== 'rejected');
                    
                    // Sort by payment date
                    const sortedPayments = reservationPayments.sort((a, b) => 
                      new Date(a.payment_date) - new Date(b.payment_date)
                    );
                    
                    // Find cumulative sum up to and including this payment
                    let cumulativeSum = 0;
                    for (const p of sortedPayments) {
                      cumulativeSum += parseFloat(p.amount) || 0;
                      if (p.id === payment.id) break;
                    }
                    
                    const remainingBalance = Math.max(0, adjustedPrice - cumulativeSum);
                    
                    return `
                      <tr>
                        <td>${customerNames}</td>
                        <td>${formatPrice(payment.amount)}</td>
                        <td>${methodLabels[payment.method] || payment.method}</td>
                        <td>${formatDate(payment.payment_date)}</td>
                        <td>${statusLabels[payment.status] || payment.status}</td>
                        <td>${formatPrice(adjustedPrice)}</td>
                        <td>${formatPrice(remainingBalance)}</td>
                        <td>${payment.notes || '-'}</td>
                      </tr>
                    `;
                  })
                ).join('')}
              </tbody>
            </table>
          </div>
          
          ${costs.length > 0 ? `
          <div class="section">
            <h2>${text.costBreakdown}</h2>
            <table class="table">
              <thead>
                <tr>
                  <th>${text.category}</th>
                  <th>${text.description}</th>
                  <th>${text.amount}</th>
                  <th>${text.vendor}</th>
                  <th>${text.date}</th>
                  <th>${text.status}</th>
                </tr>
              </thead>
              <tbody>
                ${costs.map(cost => {
                  const categories = {
                    flights: '✈️ Flights',
                    hotels: '🏨 Hotels', 
                    transportation: '🚗 Transportation',
                    rent: '🏢 Rent',
                    salaries: '👥 Salaries',
                    electricity: '⚡ Electricity',
                    telephone: '📞 Telephone',
                    other: '📋 Other'
                  };
                  const categoryLabel = categories[cost.category] || cost.category;
                  
                  return `
                    <tr>
                      <td>${categoryLabel}</td>
                      <td>${cost.description || '-'}</td>
                      <td>${formatPrice(cost.amount)}</td>
                      <td>${cost.vendor_supplier || '-'}</td>
                      <td>${formatDate(cost.transaction_date)}</td>
                      <td>${cost.payment_status.charAt(0).toUpperCase() + cost.payment_status.slice(1)}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
          ` : ''}
          
          <div class="footer">
            <p>${text.generatedBy} • ${new Date().getFullYear()}</p>
          </div>
        </div>
      </body>
      </html>
    `;

    setPrintContent(printContent);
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

  // Handle printing payments (المقبوضات) tab
  const handlePrintPayments = () => {
    if (!trip) return;

    const fPrice = (price) => formatCurrencySync(price);

    // Totals
    const totalAmount = trip.reservations.reduce((s, r) => s + r.adjusted_price, 0);
    // calculateTotalPaidUpToDate expects an object with payments array
    const totalPaid = trip.reservations.reduce((s, r) => s + calculateTotalPaidUpToDate({ payments: r.payments }, new Date().toISOString()), 0);
    const totalRemaining = trip.reservations.reduce((s, r) => s + computeRemainingBalance(r, new Date().toISOString()), 0);

    const getStatusText = (status) => t(`reservation.status.${status}`);
    const getStatusClass = (status) => {
      if (status === 'completed') return 'status-completed';
      if (status === 'partial') return 'status-partial';
      return 'status-pending';
    };

    const tableRows = trip.reservations.map(reservation => {
      const resTotalPaid = calculateTotalPaidUpToDate({ payments: reservation.payments }, new Date().toISOString());
      const resRemaining = computeRemainingBalance(reservation, new Date().toISOString());
      
      const namesHtml = reservation.customers.map(({ customer }) => `
        <div class="name-item">
          <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
          ${customer.name} ${customer.surname}
        </div>
      `).join('');

      return `<tr>
        <td>#${reservation.id}</td>
        <td><div class="names-list">${namesHtml}</div></td>
        <td>${fPrice(reservation.adjusted_price)}</td>
        <td class="text-green">${fPrice(resTotalPaid)}</td>
        <td class="text-red">${fPrice(resRemaining)}</td>
        <td><span class="status-badge ${getStatusClass(reservation.payment_status)}">${getStatusText(reservation.payment_status)}</span></td>
      </tr>`;
    }).join('');

    // Payment method breakdown
    const methodTotals = {};
    const methodLabels = { cash: 'نقدي', ccp: 'بريد الجزائر CCP', gold: 'ذهب', hand: 'يد بيد', other: 'أخرى' };
    trip.reservations.forEach(r => {
      (r.payments || []).filter(p => p.verification_status !== 'rejected').forEach(p => {
        const m = p.method || 'other';
        methodTotals[m] = (methodTotals[m] || 0) + parseFloat(p.amount || 0);
      });
    });

    const methodRows = Object.entries(methodTotals).map(([m, v]) =>
      `<tr><td class="label">${methodLabels[m] || m}</td><td class="value">${fPrice(v)}</td></tr>`
    ).join('');

    const totalReservations = trip.reservations.length;
    const totalPassengers = trip.reservations.reduce((t, r) => t + r.customers.length, 0);
    const collectionRate = totalAmount > 0 ? Math.round((totalPaid / totalAmount) * 100) : 0;

    const content = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <title>تقرير المقبوضات - رحلة ${trip.location}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Noto+Kufi+Arabic:wght@400;500;700;800&display=swap');
    
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { 
      font-family: 'Noto Kufi Arabic', 'Segoe UI', Tahoma, sans-serif; 
      font-size: 11px; 
      color: #1f2937; 
      background: #fff; 
      direction: rtl; 
      -webkit-print-color-adjust: exact !important; 
      print-color-adjust: exact !important;
    }
    
    .page { max-width: 210mm; margin: 0 auto; padding: 10mm; }
    
    /* Header */
    .header { 
      display: flex; 
      justify-content: space-between; 
      align-items: center; 
      border-bottom: 2px solid #e5e7eb; 
      padding-bottom: 12px; 
      margin-bottom: 20px; 
    }
    .header-info h1 { font-size: 20px; font-weight: 800; color: #111827; margin-bottom: 4px; }
    .header-info p { font-size: 12px; color: #6b7280; font-weight: 500; }
    .header-logo { text-align: left; }
    .header-logo h2 { font-size: 15px; font-weight: 700; color: #2563eb; }
    
    /* Top Summary Cards */
    .summary-grid { display: flex; gap: 15px; margin-bottom: 20px; }
    .summary-card { 
      flex: 1; 
      padding: 12px 15px; 
      border-radius: 6px; 
      text-align: right;
      border: 1px solid #e5e7eb;
    }
    .card-green { background-color: #f0fdf4; border-color: #bbf7d0; }
    .card-blue { background-color: #eff6ff; border-color: #bfdbfe; }
    .card-red { background-color: #fef2f2; border-color: #fecaca; }
    
    .card-green .card-label { color: #166534; }
    .card-blue .card-label { color: #1e40af; }
    .card-red .card-label { color: #991b1b; }
    
    .card-label { font-size: 11px; font-weight: 700; margin-bottom: 4px; text-transform: uppercase; }
    .card-value { font-size: 18px; font-weight: 800; color: #111827; }
    
    /* Table */
    table.main { 
      width: 100%; 
      border-collapse: separate; 
      border-spacing: 0;
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      overflow: hidden;
      margin-bottom: 25px; 
    }
    table.main th { 
      background-color: #f8fafc; 
      padding: 10px 8px; 
      text-align: right; 
      font-weight: 700; 
      color: #334155; 
      font-size: 10px; 
      border-bottom: 1px solid #e5e7eb;
    }
    table.main td { 
      padding: 10px 8px; 
      text-align: right; 
      font-size: 11px; 
      border-bottom: 1px solid #f1f5f9;
      vertical-align: middle; 
    }
    table.main tr:last-child td { border-bottom: none; }
    table.main tbody tr:nth-child(even) { background-color: #f8fafc; }
    
    .names-list { display: flex; flex-direction: column; gap: 4px; }
    .name-item { display: flex; align-items: center; gap: 5px; font-weight: 500; }
    .name-item svg { width: 12px; height: 12px; color: #9ca3af; }
    
    .status-badge { 
      display: inline-flex; 
      align-items: center; 
      padding: 2px 8px; 
      border-radius: 9999px; 
      font-size: 9px; 
      font-weight: 700; 
    }
    .status-completed { background-color: #dcfce7; color: #166534; }
    .status-partial { background-color: #fef9c3; color: #854d0e; }
    .status-pending { background-color: #fee2e2; color: #991b1b; }
    
    .text-green { color: #059669; font-weight: 700; }
    .text-red { color: #dc2626; font-weight: 700; }
    .text-blue { color: #2563eb; font-weight: 700; }
    
    /* Bottom Summary Sections */
    .bottom-section {
      display: flex;
      gap: 15px;
      margin-bottom: 25px;
    }
    .info-box {
      flex: 1;
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      overflow: hidden;
      background: #fff;
    }
    .info-box h3 {
      background-color: #f8fafc;
      padding: 10px 12px;
      font-size: 11px;
      font-weight: 700;
      color: #334155;
      border-bottom: 1px solid #e5e7eb;
    }
    .info-table {
      width: 100%;
      border-collapse: collapse;
    }
    .info-table td {
      padding: 8px 12px;
      border-bottom: 1px dashed #e5e7eb;
      font-size: 11px;
    }
    .info-table tr:last-child td { border-bottom: none; }
    .info-table td.label { color: #64748b; font-weight: 600; width: 60%; }
    .info-table td.value { color: #0f172a; font-weight: 700; text-align: left; }
    .info-table tr.total-row td { background-color: #f8fafc; font-weight: 800; font-size: 12px; }
    
    /* Footer */
    .footer { 
      margin-top: 30px; 
      text-align: center; 
      font-size: 10px; 
      color: #94a3b8; 
      padding-top: 12px; 
      border-top: 1px solid #e5e7eb; 
      font-weight: 500;
    }
    
    @media print {
      body { background: #fff; }
      .page { padding: 0; width: 100%; margin: 0; }
      .bottom-section { page-break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="page">
    <div class="header">
      <div class="header-info">
        <h1>تقرير المقبوضات المالية</h1>
        <p>الرحلة: ${trip.location} ${trip.season ? '- موسم ' + trip.season + ' هـ' : ''} | تاريخ المغادرة: ${new Date(trip.departure_date).toLocaleDateString('ar-DZ')}</p>
      </div>
      <div class="header-logo">
        <h2>نظام إدارة الوكالة</h2>
        <p>قسم المالية والحسابات</p>
      </div>
    </div>
    
    <div class="summary-grid">
      <div class="summary-card card-green">
        <div class="card-label">المبلغ الإجمالي</div>
        <div class="card-value">${fPrice(totalAmount)}</div>
      </div>
      <div class="summary-card card-blue">
        <div class="card-label">إجمالي المقبوضات</div>
        <div class="card-value">${fPrice(totalPaid)}</div>
      </div>
      <div class="summary-card card-red">
        <div class="card-label">متبقي</div>
        <div class="card-value">${fPrice(totalRemaining)}</div>
      </div>
    </div>

    <table class="main">
      <thead>
        <tr>
          <th style="width: 5%">ID</th>
          <th style="width: 35%">الاسم</th>
          <th style="width: 15%">السعر</th>
          <th style="width: 15%">المقبوضات</th>
          <th style="width: 15%">متبقي</th>
          <th style="width: 15%; text-align: center;">حالة الدفع</th>
        </tr>
      </thead>
      <tbody>
        ${tableRows}
      </tbody>
    </table>

    <div class="bottom-section">
      <div class="info-box">
        <h3>إحصائيات الرحلة</h3>
        <table class="info-table">
          <tr>
            <td class="label">إجمالي الحجوزات</td>
            <td class="value">${totalReservations}</td>
          </tr>
          <tr>
            <td class="label">إجمالي عدد المسافرين</td>
            <td class="value">${totalPassengers}</td>
          </tr>
          <tr>
            <td class="label">نسبة التحصيل المالي</td>
            <td class="value text-green">${collectionRate}%</td>
          </tr>
        </table>
      </div>
      
      <div class="info-box">
        <h3>تقسيم المقبوضات حسب طريقة الدفع</h3>
        <table class="info-table">
          ${methodRows}
          <tr class="total-row">
            <td class="label">إجمالي المبالغ المحصلة</td>
            <td class="value text-blue">${fPrice(totalPaid)}</td>
          </tr>
        </table>
      </div>
    </div>

    <div class="footer">
      طبع في: ${new Date().toLocaleDateString('ar-DZ')} على الساعة ${new Date().toLocaleTimeString('ar-DZ')} • نظام إدارة الوكالة
    </div>
  </div>
</body>
</html>`;

    setPrintContent(content);
    setPrintType('payments');
    setShowPrintPreview(true);
  };

  // Early return if modal is not open
  if (!isOpen) return null;

  // Format price with currency using centralized utility
  const formatPrice = (price) => {
    return formatCurrencySync(price);
  };

  // Format date using centralized utility
  const formatDate = (dateString) => {
    return formatDateSync(dateString);
  };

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

  // Get payment status badge color
  const getPaymentStatusBadgeClasses = (status) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300';
      case 'partial':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300';
      case 'pending':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300';
    }
  };

  // Calculate total payments for a reservation (excluding rejected payments)
  // Optionally provide an asOfDate to only sum payments up to that date
  const calculateTotalPayments = (payments, asOfDate = null) => {
    if (!Array.isArray(payments)) return 0;
    // Reuse utility by wrapping payments into a minimal reservation object
    return calculateTotalPaidUpToDate({ payments }, asOfDate);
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
                Print Preview - {trip?.location}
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
                Cancel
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
                Print
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Modal */}
      <div 
        className="fixed sticky inset-0 z-50 overflow-y-auto flex items-center justify-center" 
        style={{ display: 'ruby' }}
        aria-labelledby="modal-title" 
        role="dialog" 
        aria-modal="true"
        dir={isRTL ? 'rtl' : 'ltr'}
      >
      
      {/* Modal container with perfect centering */}
      <div 
        className="relative z-10 w-full max-w-5xl px-4 my-8 mx-auto"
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
              {isLoading ? t('common.loading') : trip ? trip.location : t('trip.details')}
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="rounded-full bg-transparent text-white hover:bg-white hover:bg-opacity-20 focus:outline-none p-1.5 transition-colors duration-200"
                onClick={() => {
                  setPrintType('overview');
                  setShowPrintPreview(true);
                }}
                aria-label="Print Trip Details"
                title="Print Trip Details"
              >
                <span className="sr-only">Print</span>
                <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                </svg>
              </button>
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
          </div>

          {/* Modal content */}
          <div className="bg-white dark:bg-gray-800 px-4 py-4 sm:px-6 max-h-[70vh] overflow-y-auto">
            {/* Error message */}
            {error && (
              <div className="mb-4 rounded-md bg-red-50 dark:bg-red-900 p-4 animate-fade-in">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <svg className="h-5 w-5 text-red-400 dark:text-red-300" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div className={isRTL ? 'mr-3' : 'ml-3'}>
                    <h3 className="text-sm font-medium text-red-800 dark:text-red-200">{t('common.error')}</h3>
                    <div className="mt-2 text-sm text-red-700 dark:text-red-300">
                      <p>{error}</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Loading state */}
            {isLoading ? (
              <div className="flex justify-center py-10">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-500"></div>
              </div>
            ) : trip ? (
              <>
                {/* Tabs */}
                <div className="border-b border-gray-200 dark:border-gray-600 overflow-x-auto">
                  <nav className={`flex ${isRTL ? 'space-x-reverse' : ''} space-x-2 sm:space-x-6 -mb-px overflow-x-auto`} aria-label="Tabs">
                    <button
                      className={`${
                        activeTab === 'overview'
                          ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                          : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-300'
                      } py-4 px-1 border-b-2 font-medium text-sm whitespace-nowrap transition-colors duration-200 flex items-center gap-1`}
                      onClick={() => setActiveTab('overview')}
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                      </svg>
                      Overview
                    </button>
                    <button
                      className={`${
                        activeTab === 'details'
                          ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                          : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-300'
                      } py-4 px-1 border-b-2 font-medium text-sm whitespace-nowrap transition-colors duration-200`}
                      onClick={() => setActiveTab('details')}
                    >
                      {t('trip.details')}
                    </button>
                    <button
                      className={`${
                        activeTab === 'customers'
                          ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                          : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-300'
                      } py-4 px-1 border-b-2 font-medium text-sm whitespace-nowrap transition-colors duration-200 flex items-center gap-1`}
                      onClick={() => setActiveTab('customers')}
                    >
                      <span className="bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 px-2 py-0.5 rounded-full text-xs font-medium">
                        {trip.reservations.reduce((total, reservation) => total + reservation.customers.length, 0)}
                      </span>
                      {t('nav.customers')}
                    </button>
                    <button
                      className={`${
                        activeTab === 'payments'
                          ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                          : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-300'
                      } py-4 px-1 border-b-2 font-medium text-sm whitespace-nowrap transition-colors duration-200 flex items-center gap-1`}
                      onClick={() => setActiveTab('payments')}
                    >
                      <span className="bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200 px-2 py-0.5 rounded-full text-xs font-medium">
                        {trip.reservations.length}
                      </span>
                      {t('nav.payments')}
                    </button>
                    <button
                      className={`${
                        activeTab === 'costs'
                          ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                          : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-300'
                      } py-4 px-1 border-b-2 font-medium text-sm whitespace-nowrap transition-colors duration-200 flex items-center gap-1`}
                      onClick={() => setActiveTab('costs')}
                    >
                      <span className="bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200 px-2 py-0.5 rounded-full text-xs font-medium">
                        {costs.length}
                      </span>
                      {t('nav.costs')}
                    </button>
                  </nav>
                </div>

                {/* Overview Tab */}
                {activeTab === 'overview' && (
                  <div className="mt-6">
                    {/* Summary Cards Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                      {/* Total Customers */}
                      <div className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-900/20 dark:to-blue-800/20 rounded-xl p-6 border border-blue-200 dark:border-blue-800">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium text-blue-800 dark:text-blue-300">Total Customers</p>
                            <p className="text-3xl font-bold text-blue-900 dark:text-blue-100">
                              {trip.reservations.reduce((total, reservation) => total + reservation.customers.length, 0)}
                            </p>
                          </div>
                          <div className="w-12 h-12 bg-blue-500 rounded-lg flex items-center justify-center">
                            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
                            </svg>
                          </div>
                        </div>
                        <div className="mt-4 flex items-center text-sm">
                          <span className="text-blue-600 dark:text-blue-400">
                            {trip.reservations.length} reservations
                          </span>
                        </div>
                      </div>

                      {/* Seat Utilization */}
                      <div className="bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-900/20 dark:to-purple-800/20 rounded-xl p-6 border border-purple-200 dark:border-purple-800">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium text-purple-800 dark:text-purple-300">Seat Utilization</p>
                            <p className="text-3xl font-bold text-purple-900 dark:text-purple-100">
                              {Math.round(((trip.passenger_count - trip.available_seats) / trip.passenger_count) * 100)}%
                            </p>
                          </div>
                          <div className="w-12 h-12 bg-purple-500 rounded-lg flex items-center justify-center">
                            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                            </svg>
                          </div>
                        </div>
                        <div className="mt-4 flex items-center text-sm">
                          <span className="text-purple-600 dark:text-purple-400">
                            {trip.passenger_count - trip.available_seats}/{trip.passenger_count} seats booked
                          </span>
                        </div>
                      </div>

                      {/* Revenue Status */}
                      <div className="bg-gradient-to-br from-green-50 to-green-100 dark:from-green-900/20 dark:to-green-800/20 rounded-xl p-6 border border-green-200 dark:border-green-800">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium text-green-800 dark:text-green-300">Total Revenue</p>
                            <p className="text-2xl font-bold text-green-900 dark:text-green-100">
                              {formatPrice(trip.reservations.reduce((total, res) => total + res.adjusted_price, 0))}
                            </p>
                          </div>
                          <div className="w-12 h-12 bg-green-500 rounded-lg flex items-center justify-center">
                            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                            </svg>
                          </div>
                        </div>
                        <div className="mt-4 flex items-center text-sm">
                          <span className="text-green-600 dark:text-green-400">
                            Collected: {formatPrice(trip.reservations.reduce((total, res) => total + calculateTotalPayments(res.payments, new Date().toISOString()), 0))}
                          </span>
                        </div>
                      </div>

                      {/* Total Costs */}
                      <div className="bg-gradient-to-br from-red-50 to-red-100 dark:from-red-900/20 dark:to-red-800/20 rounded-xl p-6 border border-red-200 dark:border-red-800">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium text-red-800 dark:text-red-300">Total Costs</p>
                            <p className="text-2xl font-bold text-red-900 dark:text-red-100">
                              {formatPrice(costs.reduce((total, cost) => total + cost.amount, 0))}
                            </p>
                          </div>
                          <div className="w-12 h-12 bg-red-500 rounded-lg flex items-center justify-center">
                            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                            </svg>
                          </div>
                        </div>
                        <div className="mt-4 flex items-center text-sm">
                          <span className="text-red-600 dark:text-red-400">
                            {costs.length} cost items
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Financial Overview */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
                      {/* Payment Breakdown */}
                      <div className="bg-white dark:bg-gray-700 rounded-xl shadow-sm border border-gray-200 dark:border-gray-600 p-6">
                        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center">
                          <svg className="w-5 h-5 mr-2 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          Payment Status
                        </h3>
                        <div className="space-y-4">
                          <div className="flex justify-between items-center">
                            <span className="text-sm text-gray-600 dark:text-gray-400">Total Expected:</span>
                            <span className="font-semibold text-gray-900 dark:text-white">
                              {formatPrice(trip.reservations.reduce((total, res) => total + res.adjusted_price, 0))}
                            </span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-sm text-gray-600 dark:text-gray-400">Amount Collected:</span>
                            <span className="font-semibold text-green-600 dark:text-green-400">
                              {formatPrice(trip.reservations.reduce((total, res) => total + calculateTotalPayments(res.payments, new Date().toISOString()), 0))}
                            </span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-sm text-gray-600 dark:text-gray-400">Outstanding:</span>
                            <span className="font-semibold text-red-600 dark:text-red-400">
                              {formatPrice(trip.reservations.reduce((total, res) => total + computeRemainingBalance(res, new Date().toISOString()), 0))}
                            </span>
                          </div>
                          <div className="pt-2 border-t border-gray-200 dark:border-gray-600">
                            <div className="flex justify-between items-center">
                              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Collection Rate:</span>
                              <span className="font-bold text-lg text-gray-900 dark:text-white">
                                {Math.round((trip.reservations.reduce((total, res) => total + calculateTotalPayments(res.payments, new Date().toISOString()), 0) / trip.reservations.reduce((total, res) => total + res.adjusted_price, 0)) * 100) || 0}%
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Profit/Loss Overview */}
                      <div className="bg-white dark:bg-gray-700 rounded-xl shadow-sm border border-gray-200 dark:border-gray-600 p-6">
                        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center">
                          <svg className="w-5 h-5 mr-2 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                          </svg>
                          Financial Summary
                        </h3>
                        <div className="space-y-4">
                          <div className="flex justify-between items-center">
                            <span className="text-sm text-gray-600 dark:text-gray-400">Revenue (Collected):</span>
                            <span className="font-semibold text-green-600 dark:text-green-400">
                              {formatPrice(trip.reservations.reduce((total, res) => total + calculateTotalPayments(res.payments, new Date().toISOString()), 0))}
                            </span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-sm text-gray-600 dark:text-gray-400">Total Costs:</span>
                            <span className="font-semibold text-red-600 dark:text-red-400">
                              {formatPrice(costs.reduce((total, cost) => total + cost.amount, 0))}
                            </span>
                          </div>
                          <div className="pt-2 border-t border-gray-200 dark:border-gray-600">
                            <div className="flex justify-between items-center">
                              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Net Result:</span>
                              <span className={`font-bold text-lg ${(trip.reservations.reduce((total, res) => total + calculateTotalPayments(res.payments, new Date().toISOString()), 0) - costs.reduce((total, cost) => total + cost.amount, 0)) >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                                {formatPrice(trip.reservations.reduce((total, res) => total + calculateTotalPayments(res.payments, new Date().toISOString()), 0) - costs.reduce((total, cost) => total + cost.amount, 0))}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Quick Statistics */}
                    <div className="bg-gray-50 dark:bg-gray-700 rounded-xl p-6 border border-gray-200 dark:border-gray-600">
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Quick Statistics</h3>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="text-center">
                          <div className="text-2xl font-bold text-gray-900 dark:text-white">
                            {trip.reservations.filter(res => res.payment_status === 'completed').length}
                          </div>
                          <div className="text-sm text-gray-600 dark:text-gray-400">Fully Paid</div>
                        </div>
                        <div className="text-center">
                          <div className="text-2xl font-bold text-gray-900 dark:text-white">
                            {trip.reservations.filter(res => res.payment_status === 'partial').length}
                          </div>
                          <div className="text-sm text-gray-600 dark:text-gray-400">Partial Payment</div>
                        </div>
                        <div className="text-center">
                          <div className="text-2xl font-bold text-gray-900 dark:text-white">
                            {trip.reservations.filter(res => res.payment_status === 'pending').length}
                          </div>
                          <div className="text-sm text-gray-600 dark:text-gray-400">Pending Payment</div>
                        </div>
                        <div className="text-center">
                          <div className="text-2xl font-bold text-gray-900 dark:text-white">
                            {costs.filter(cost => cost.payment_status === 'paid').length}
                          </div>
                          <div className="text-sm text-gray-600 dark:text-gray-400">Paid Costs</div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Details Tab */}
                {activeTab === 'details' && (
                  <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Image Column */}
                    <div>
                      <div className="rounded-lg overflow-hidden bg-gray-200 dark:bg-gray-700 relative pb-[60%] shadow-md">
                        {trip.photo_path ? (
                          <img
                            src={trip.photo_path}
                            alt={trip.location}
                            className="absolute top-0 left-0 w-full h-full object-cover"
                            onError={(e) => {
                              e.target.onerror = null;
                              e.target.src = "https://placehold.co/600x400?text=No+Image";
                            }}
                          />
                        ) : (
                          <div className="absolute top-0 left-0 w-full h-full flex items-center justify-center text-gray-400">
                            {t('trip.noImage')}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Information Column */}
                    <div className="space-y-6">
                      <div>
                        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">{trip.location}</h2>
                        <div className="mt-2 flex items-center">
                          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${getStatusBadgeClasses(trip.status)}`}>
                            {t(`trip.status.${trip.status}`)}
                          </span>
                        </div>
                      </div>

                      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-6">
                        <div className="sm:col-span-1">
                          <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">{t('trip.departureDate')}</dt>
                          <dd className="mt-1 text-sm text-gray-900 dark:text-white">{formatDate(trip.departure_date)}</dd>
                        </div>
                        
                        <div className="sm:col-span-1">
                          <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">{t('trip.returnDate')}</dt>
                          <dd className="mt-1 text-sm text-gray-900 dark:text-white">{formatDate(trip.return_date)}</dd>
                        </div>
                        
                        <div className="sm:col-span-1">
                          <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">{t('trip.price')}</dt>
                          <dd className="mt-1 text-sm text-gray-900 dark:text-white">{formatPrice(trip.price)}</dd>
                        </div>
                        
                        <div className="sm:col-span-1">
                          <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">{t('trip.availableSeats')}</dt>
                          <dd className="mt-1 text-sm text-gray-900 dark:text-white">
                            {trip.available_seats}/{trip.passenger_count} 
                            <span className="ml-1 text-xs text-gray-500 dark:text-gray-400">
                              ({Math.round((trip.available_seats / trip.passenger_count) * 100)}% {t('trip.available')})
                            </span>
                          </dd>
                        </div>
                        
                        <div className="sm:col-span-1">
                          <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">{t('trip.creationDate')}</dt>
                          <dd className="mt-1 text-sm text-gray-900 dark:text-white">{formatDate(trip.creation_date)}</dd>
                        </div>
                        
                        {trip.season && (
                          <div className="sm:col-span-1">
                            <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">{t('trip.season')}</dt>
                            <dd className="mt-1 text-sm text-gray-900 dark:text-white">{trip.season} هـ</dd>
                          </div>
                        )}
                      </dl>

                      {trip.description && (
                        <div>
                          <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400">{t('trip.description')}</h3>
                          <div className="mt-1 text-sm text-gray-900 dark:text-white whitespace-pre-wrap">
                            {trip.description}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Customers Tab */}
                {activeTab === 'customers' && (
                  <div className="mt-6">
                    {/* Customer Statistics Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                      <div className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-900/20 dark:to-blue-800/20 rounded-lg p-4 border border-blue-200 dark:border-blue-800">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium text-blue-800 dark:text-blue-300">Total Customers</p>
                            <p className="text-2xl font-bold text-blue-900 dark:text-blue-100">
                              {trip.reservations.reduce((total, reservation) => total + reservation.customers.length, 0)}
                            </p>
                          </div>
                          <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center">
                            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                            </svg>
                          </div>
                        </div>
                      </div>

                      <div className="bg-gradient-to-br from-green-50 to-green-100 dark:from-green-900/20 dark:to-green-800/20 rounded-lg p-4 border border-green-200 dark:border-green-800">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium text-green-800 dark:text-green-300">Active Reservations</p>
                            <p className="text-2xl font-bold text-green-900 dark:text-green-100">
                              {trip.reservations.filter(res => res.status === 'active').length}
                            </p>
                          </div>
                          <div className="w-10 h-10 bg-green-500 rounded-lg flex items-center justify-center">
                            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          </div>
                        </div>
                      </div>

                      <div className="bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-900/20 dark:to-purple-800/20 rounded-lg p-4 border border-purple-200 dark:border-purple-800">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium text-purple-800 dark:text-purple-300">Avg. Group Size</p>
                            <p className="text-2xl font-bold text-purple-900 dark:text-purple-100">
                              {trip.reservations.length > 0 ? Math.round((trip.reservations.reduce((total, reservation) => total + reservation.customers.length, 0) / trip.reservations.length) * 10) / 10 : 0}
                            </p>
                          </div>
                          <div className="w-10 h-10 bg-purple-500 rounded-lg flex items-center justify-center">
                            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                            </svg>
                          </div>
                        </div>
                      </div>
                    </div>

                    <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">{t('trip.registeredCustomers')}</h3>
                    
                    {trip.reservations.length > 0 ? (
                      <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-300 dark:divide-gray-700">
                          <thead>
                            <tr>
                              <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-white">
                                {t('customer.imagePath')}
                              </th>
                              <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-white">
                                {t('customer.name')}
                              </th>
                              <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-white">
                                {t('customer.passport')}
                              </th>
                              <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-white">
                                {t('customer.contact')}
                              </th>
                              <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-white">
                                {t('reservation.reservationDate')}
                              </th>
                              <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-white">
                                {t('reservation.paymentStatus')}
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                            {trip.reservations.flatMap(reservation => 
                              reservation.customers.map(({ customer }) => (
                                <tr key={`${reservation.id}-${customer.id}`} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                                  <td className="whitespace-nowrap px-3 py-4">
                                    <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-100 dark:bg-gray-800 border border-gray-300 dark:border-gray-600">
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
                                  </td>
                                  <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-900 dark:text-white">
                                    {customer.name} {customer.surname}
                                  </td>
                                  <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-900 dark:text-white">
                                    {customer.passport_number}
                                  </td>
                                  <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-900 dark:text-white">
                                    {customer.phone_number || customer.email || '-'}
                                  </td>
                                  <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-900 dark:text-white">
                                    {formatDate(reservation.reservation_date)}
                                  </td>
                                  <td className="whitespace-nowrap px-3 py-4 text-sm">
                                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${getPaymentStatusBadgeClasses(reservation.payment_status)}`}>
                                      {t(`reservation.status.${reservation.payment_status}`)}
                                    </span>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="bg-gray-50 dark:bg-gray-700 rounded-md p-4 text-center text-gray-500 dark:text-gray-400">
                        {t('trip.noCustomers')}
                      </div>
                    )}
                  </div>
                )}

                {/* Payments Tab */}
                {activeTab === 'payments' && (
                  <div className="mt-6">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-medium text-gray-900 dark:text-white">{t('trip.paymentSummary')}</h3>
                      <button
                        type="button"
                        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-primary-600 border border-transparent rounded-lg hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 transition-all duration-200 shadow-sm hover:shadow-md"
                        onClick={handlePrintPayments}
                        title={t('common.print')}
                      >
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                        </svg>
                        {t('common.print')}
                      </button>
                    </div>
                    
                    {trip.reservations.length > 0 ? (
                      <div className="space-y-6">
                        {/* Payment summary */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4 shadow-sm">
                            <dt className="text-sm font-medium text-green-800 dark:text-green-400">{t('payment.totalAmount')}</dt>
                            <dd className="mt-1 text-2xl sm:text-3xl font-semibold text-green-900 dark:text-green-300">
                              {formatPrice(trip.reservations.reduce((total, res) => total + res.adjusted_price, 0))}
                            </dd>
                          </div>
                          <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4 shadow-sm">
                            <dt className="text-sm font-medium text-blue-800 dark:text-blue-400">{t('payment.totalPaid')}</dt>
                            <dd className="mt-1 text-2xl sm:text-3xl font-semibold text-blue-900 dark:text-blue-300">
                              {formatPrice(trip.reservations.reduce((total, res) => total + calculateTotalPayments(res.payments), 0))}
                            </dd>
                          </div>
                          <div className="bg-red-50 dark:bg-red-900/20 rounded-lg p-4 shadow-sm">
                            <dt className="text-sm font-medium text-red-800 dark:text-red-400">{t('payment.remaining')}</dt>
                            <dd className="mt-1 text-2xl sm:text-3xl font-semibold text-red-900 dark:text-red-300">
                              {formatPrice(
                                trip.reservations.reduce((total, res) => 
                                  total + computeRemainingBalance(res, new Date().toISOString()), 0)
                              )}
                            </dd>
                          </div>
                        </div>
                        
                        {/* Detailed payment list */}
                        <div className="overflow-x-auto">
                          <table className="min-w-full divide-y divide-gray-300 dark:divide-gray-700">
                            <thead>
                              <tr>
                                <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-white">
                                  ID
                                </th>
                                <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-white">
                                  {t('customer.name')}
                                </th>
                                <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-white">
                                  {t('trip.price')}
                                </th>
                                <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-white">
                                  {t('payment.totalPaid')}
                                </th>
                                <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-white">
                                  {t('payment.remaining')}
                                </th>
                                <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-white">
                                  {t('reservation.paymentStatus')}
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                              {trip.reservations.length > 0 ? (
                                trip.reservations.map(reservation => {
                                  const totalPaid = calculateTotalPayments(reservation.payments, new Date().toISOString());
                                  const remaining = computeRemainingBalance(reservation, new Date().toISOString());
                                  
                                  return (
                                    <tr key={reservation.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                                      <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-900 dark:text-white">
                                        #{reservation.id}
                                      </td>
                                      <td className="px-3 py-4 text-sm text-gray-900 dark:text-white">
                                        {reservation.customers.map(({ customer }) => (
                                          <div key={customer.id} className="flex items-center mb-2 last:mb-0">
                                            <div className="w-6 h-6 rounded-full overflow-hidden bg-gray-100 dark:bg-gray-800 border border-gray-300 dark:border-gray-600 mr-2 flex-shrink-0">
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
                                          </div>
                                        ))}
                                      </td>
                                      <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-900 dark:text-white">
                                        {formatPrice(reservation.adjusted_price)}
                                      </td>
                                      <td className="whitespace-nowrap px-3 py-4 text-sm text-green-600 dark:text-green-400">
                                        {formatPrice(totalPaid)}
                                      </td>
                                      <td className="whitespace-nowrap px-3 py-4 text-sm text-red-600 dark:text-red-400">
                                        {formatPrice(remaining)}
                                      </td>
                                      <td className="whitespace-nowrap px-3 py-4 text-sm">
                                        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${getPaymentStatusBadgeClasses(reservation.payment_status)}`}>
                                          {t(`reservation.status.${reservation.payment_status}`)}
                                        </span>
                                      </td>
                                    </tr>
                                  );
                                })
                              ) : (
                                <tr>
                                  <td colSpan="6" className="px-3 py-8 text-center text-sm text-gray-500 dark:text-gray-400">
                                    {t('payment.noPayments')}
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-gray-50 dark:bg-gray-700 rounded-md p-4 text-center text-gray-500 dark:text-gray-400">
                        {t('trip.noReservations')}
                      </div>
                    )}
                  </div>
                )}

                                 {/* Costs Tab */}
                 {activeTab === 'costs' && (
                   <div className="mt-6">
                     {costs.length > 0 ? (
                       <div className="space-y-6">
                         {/* Enhanced Cost summary with more details */}
                         <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                           <div className="bg-gradient-to-br from-red-50 to-red-100 dark:from-red-900/20 dark:to-red-800/20 rounded-lg p-4 border border-red-200 dark:border-red-800">
                             <div className="flex items-center justify-between">
                               <div>
                                 <p className="text-sm font-medium text-red-800 dark:text-red-300">Total Costs</p>
                                 <p className="text-2xl font-bold text-red-900 dark:text-red-100">
                                   {formatPrice(costs.reduce((total, cost) => total + cost.amount, 0))}
                                 </p>
                               </div>
                               <div className="w-10 h-10 bg-red-500 rounded-lg flex items-center justify-center">
                                 <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                   <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                                 </svg>
                               </div>
                             </div>
                             <div className="mt-2 text-xs text-red-600 dark:text-red-400">
                               {costs.length} cost items
                             </div>
                           </div>

                           <div className="bg-gradient-to-br from-green-50 to-green-100 dark:from-green-900/20 dark:to-green-800/20 rounded-lg p-4 border border-green-200 dark:border-green-800">
                             <div className="flex items-center justify-between">
                               <div>
                                 <p className="text-sm font-medium text-green-800 dark:text-green-300">Paid Costs</p>
                                 <p className="text-2xl font-bold text-green-900 dark:text-green-100">
                                   {formatPrice(costs.filter(cost => cost.payment_status === 'paid').reduce((total, cost) => total + cost.amount, 0))}
                                 </p>
                               </div>
                               <div className="w-10 h-10 bg-green-500 rounded-lg flex items-center justify-center">
                                 <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                   <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                 </svg>
                               </div>
                             </div>
                             <div className="mt-2 text-xs text-green-600 dark:text-green-400">
                               {costs.filter(cost => cost.payment_status === 'paid').length} items paid
                             </div>
                           </div>

                           <div className="bg-gradient-to-br from-yellow-50 to-yellow-100 dark:from-yellow-900/20 dark:to-yellow-800/20 rounded-lg p-4 border border-yellow-200 dark:border-yellow-800">
                             <div className="flex items-center justify-between">
                               <div>
                                 <p className="text-sm font-medium text-yellow-800 dark:text-yellow-300">Pending</p>
                                 <p className="text-2xl font-bold text-yellow-900 dark:text-yellow-100">
                                   {formatPrice(costs.filter(cost => cost.payment_status === 'pending').reduce((total, cost) => total + cost.amount, 0))}
                                 </p>
                               </div>
                               <div className="w-10 h-10 bg-yellow-500 rounded-lg flex items-center justify-center">
                                 <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                   <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                 </svg>
                               </div>
                             </div>
                             <div className="mt-2 text-xs text-yellow-600 dark:text-yellow-400">
                               {costs.filter(cost => cost.payment_status === 'pending').length} items pending
                             </div>
                           </div>

                           <div className="bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-900/20 dark:to-purple-800/20 rounded-lg p-4 border border-purple-200 dark:border-purple-800">
                             <div className="flex items-center justify-between">
                               <div>
                                 <p className="text-sm font-medium text-purple-800 dark:text-purple-300">Avg. Cost</p>
                                 <p className="text-2xl font-bold text-purple-900 dark:text-purple-100">
                                   {costs.length > 0 ? formatPrice(costs.reduce((total, cost) => total + cost.amount, 0) / costs.length) : formatPrice(0)}
                                 </p>
                               </div>
                               <div className="w-10 h-10 bg-purple-500 rounded-lg flex items-center justify-center">
                                 <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                   <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                                 </svg>
                               </div>
                             </div>
                             <div className="mt-2 text-xs text-purple-600 dark:text-purple-400">
                               Per cost item
                             </div>
                           </div>
                         </div>

                         <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">{t('trip.costSummary')}</h3>

                         {/* Detailed cost list */}
                         <div className="overflow-x-auto">
                           <table className="min-w-full divide-y divide-gray-300 dark:divide-gray-700">
                             <thead>
                               <tr>
                                 <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-white">
                                   {t('costs.table.category')}
                                 </th>
                                 <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-white">
                                   {t('costs.table.description')}
                                 </th>
                                 <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-white">
                                   {t('costs.table.amount')}
                                 </th>
                                 <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-white">
                                   {t('costs.table.vendor')}
                                 </th>
                                 <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-white">
                                   {t('costs.table.date')}
                                 </th>
                                 <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900 dark:text-white">
                                   {t('costs.table.status')}
                                 </th>
                               </tr>
                             </thead>
                             <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                               {costs.map(cost => {
                                 // Get category info with icon
                                 const getCategoryInfo = (category) => {
                                   const categories = {
                                     flights: { label: t('costs.categories.flights'), icon: '✈️' },
                                     hotels: { label: t('costs.categories.hotels'), icon: '🏨' },
                                     transportation: { label: t('costs.categories.transportation'), icon: '🚗' },
                                     rent: { label: t('costs.categories.rent'), icon: '🏢' },
                                     salaries: { label: t('costs.categories.salaries'), icon: '👥' },
                                     electricity: { label: t('costs.categories.electricity'), icon: '⚡' },
                                     telephone: { label: t('costs.categories.telephone'), icon: '📞' },
                                     other: { label: t('costs.categories.other'), icon: '📋' }
                                   };
                                   return categories[category] || { label: category, icon: '📋' };
                                 };

                                 const categoryInfo = getCategoryInfo(cost.category);
                                 
                                 // Get payment status badge color
                                 const getPaymentStatusBadgeClasses = (status) => {
                                   switch (status) {
                                     case 'paid':
                                       return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400';
                                     case 'partial':
                                       return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400';
                                     case 'pending':
                                       return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400';
                                     case 'overdue':
                                       return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400';
                                     default:
                                       return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400';
                                   }
                                 };

                                 return (
                                   <tr key={cost.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                                     <td className="whitespace-nowrap px-3 py-4 text-sm">
                                       <div className="flex items-center">
                                         <span className="text-lg mr-2">{categoryInfo.icon}</span>
                                         <span className="text-gray-900 dark:text-white font-medium">
                                           {categoryInfo.label}
                                         </span>
                                       </div>
                                     </td>
                                     <td className="px-3 py-4 text-sm text-gray-900 dark:text-white">
                                       <div>{cost.description || '-'}</div>
                                       {cost.invoice_number && (
                                         <div className="text-xs text-gray-500 dark:text-gray-400">
                                           {t('costs.invoiceNumber')}: {cost.invoice_number}
                                         </div>
                                       )}
                                     </td>
                                     <td className="whitespace-nowrap px-3 py-4 text-sm font-semibold text-gray-900 dark:text-white">
                                       {formatPrice(cost.amount)}
                                     </td>
                                     <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-900 dark:text-white">
                                       {cost.vendor_supplier || '-'}
                                     </td>
                                     <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-900 dark:text-white">
                                       {formatDate(cost.transaction_date)}
                                     </td>
                                     <td className="whitespace-nowrap px-3 py-4 text-sm">
                                       <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${getPaymentStatusBadgeClasses(cost.payment_status)}`}>
                                         {t(`costs.status.${cost.payment_status}`)}
                                       </span>
                                     </td>
                                   </tr>
                                 );
                               })}
                             </tbody>
                           </table>
                         </div>
                       </div>
                     ) : (
                       <div className="bg-gray-50 dark:bg-gray-700 rounded-md p-4 text-center text-gray-500 dark:text-gray-400">
                         {t('trip.noCosts')}
                       </div>
                     )}
                   </div>
                 )}
              </>
            ) : (
              <div className="py-10 text-center text-gray-500 dark:text-gray-400">
                {t('trip.notFound')}
              </div>
            )}
          </div>

          {/* Modal footer with subtle separator */}
          <div className="bg-gray-50 dark:bg-gray-700 px-4 py-4 sm:px-6 sm:flex sm:flex-row-reverse border-t border-gray-200 dark:border-gray-600">
            <button
              type="button"
              className={`w-full inline-flex justify-center rounded-md border border-gray-300 dark:border-gray-600 shadow-sm px-4 py-2 bg-white dark:bg-gray-800 text-base font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 sm:mt-0 sm:w-auto sm:text-sm transition-all duration-200`}
              onClick={handleClose}
            >
              {t('common.close')}
            </button>
          </div>
        </div>
      </div>
    </div>
    </>
  );
};

export default TripDetailsModal; 