import React, { forwardRef } from 'react';
import { useTranslation } from 'react-i18next';

const ReservationReceipt = forwardRef(({ reservation, companyInfo }, ref) => {
  const { t } = useTranslation();
  
  // Make sure we have valid data
  if (!reservation || !reservation.trip) {
    return (
      <div ref={ref} className="bg-white p-8 text-center">
        <p>{t('common.noData')}</p>
      </div>
    );
  }
  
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
  
  // Get customers from reservation
  const getCustomers = () => {
    if (!reservation?.customers || reservation.customers.length === 0) {
      return [{ name: t('common.unknown'), surname: '' }];
    }
    
    return reservation.customers.map(({ customer }) => customer);
  };
  
  // Calculate total paid so far (excluding rejected payments)
  const calculateTotalPaid = () => {
    if (!reservation?.payments) {
      return 0;
    }
    
    return reservation.payments
      .filter(p => p.verification_status !== 'rejected')
      .reduce((sum, p) => sum + (p.amount || 0), 0);
  };
  
  // Calculate remaining balance
  const calculateRemainingBalance = () => {
    const totalPaid = calculateTotalPaid();
    return Math.max(0, (reservation.adjusted_price || 0) - totalPaid);
  };
  
  // Get payment status text
  const getPaymentStatusText = () => {
    const status = reservation?.payment_status || 'pending';
    return t(`reservation.status.${status}`);
  };
  
  // Generate an invoice number
  const getInvoiceNumber = () => {
    return `INV-${reservation.id}-${new Date(reservation.reservation_date || Date.now()).getTime()}`;
  };
  
  const customers = getCustomers();
  const totalPaid = calculateTotalPaid();
  const remainingBalance = calculateRemainingBalance();
  
  return (
    <div ref={ref} className="bg-white p-8 max-w-2xl mx-auto">
      {/* Company header */}
      <div className="text-center mb-8">
        <h1 className="text-2xl font-bold">{companyInfo?.name || 'Company Name'}</h1>
        <p>{companyInfo?.address || '-'}</p>
        <p>{companyInfo?.phone || '-'} | {companyInfo?.email || '-'}</p>
        <p>{companyInfo?.website || '-'}</p>
      </div>
      
      {/* Invoice title */}
      <div className="text-center mb-8">
        <h2 className="text-xl font-bold uppercase border-b-2 border-t-2 border-gray-800 py-2">
          {t('receipt.invoiceTitle')}
        </h2>
        <p className="mt-2 text-sm text-gray-600">{t('receipt.number')}: {getInvoiceNumber()}</p>
      </div>
      
      {/* Reservation details */}
      <div className="mb-8">
        <table className="w-full">
          <tbody>
            <tr>
              <td className="font-bold py-2">{t('receipt.date')}:</td>
              <td>{formatDate(reservation.reservation_date)}</td>
            </tr>
            <tr>
              <td className="font-bold py-2">{t('customer.name')}:</td>
              <td>
                {customers.map((c, i) => `${c.name || ''} ${c.surname || ''}`).join(', ')}
              </td>
            </tr>
            <tr>
              <td className="font-bold py-2">{t('trip.location')}:</td>
              <td>{reservation.trip?.location || t('common.unknown')}</td>
            </tr>
            <tr>
              <td className="font-bold py-2">{t('trip.departureDate')}:</td>
              <td>{formatDate(reservation.trip?.departure_date)}</td>
            </tr>
            <tr>
              <td className="font-bold py-2">{t('trip.returnDate')}:</td>
              <td>{formatDate(reservation.trip?.return_date)}</td>
            </tr>
            <tr>
              <td className="font-bold py-2">{t('reservation.paymentType.title')}:</td>
              <td>{t(`reservation.paymentType.${reservation.payment_type}`)}</td>
            </tr>
            <tr>
              <td className="font-bold py-2">{t('reservation.status')}:</td>
              <td>{t(`reservation.status.${reservation.status}`)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      
      {/* Financial summary */}
      <div className="border-t border-gray-300 pt-4 mb-8">
        <table className="w-full">
          <tbody>
            <tr>
              <td className="font-bold py-2">{t('trip.originalPrice')}:</td>
              <td className="text-right">
                {formatCurrency(reservation.trip?.price)}
              </td>
            </tr>
            <tr>
              <td className="font-bold py-2">{t('reservation.adjustedPrice')}:</td>
              <td className="text-right">
                {formatCurrency(reservation.adjusted_price)}
              </td>
            </tr>
            <tr>
              <td className="font-bold py-2">{t('payment.totalPaid')}:</td>
              <td className="text-right">
                {formatCurrency(totalPaid)}
              </td>
            </tr>
            <tr className="border-t border-gray-300">
              <td className="font-bold py-2">{t('payment.remaining')}:</td>
              <td className="text-right font-bold">
                {formatCurrency(remainingBalance)}
              </td>
            </tr>
            <tr className="bg-gray-100">
              <td className="font-bold py-2">{t('reservation.paymentStatus')}:</td>
              <td className="text-right">
                {getPaymentStatusText()}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      
      {/* Payment history */}
      {reservation.payments && reservation.payments.length > 0 && (
        <div className="mb-8">
          <h3 className="font-bold mb-2 border-b border-gray-300 pb-2">{t('payment.paymentHistory')}:</h3>
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50">
                <th className="py-2 text-left">{t('payment.date')}</th>
                <th className="py-2 text-left">{t('payment.paymentMethod.title')}</th>
                <th className="py-2 text-right">{t('payment.amount')}</th>
              </tr>
            </thead>
            <tbody>
              {reservation.payments.map((payment, idx) => (
                <tr key={idx} className="border-b border-gray-100">
                  <td className="py-2">{formatDate(payment.payment_date)}</td>
                  <td className="py-2">{t(`payment.paymentMethod.${payment.payment_method}`)}</td>
                  <td className="py-2 text-right">{formatCurrency(payment.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      
      {/* Notes */}
      {reservation.notes && (
        <div className="mb-8">
          <h3 className="font-bold mb-2">{t('reservation.notes')}:</h3>
          <p className="text-sm">{reservation.notes}</p>
        </div>
      )}
      
      {/* Footer */}
      <div className="text-center text-sm mt-16">
        <div className="border-t border-gray-300 pt-4 mb-2">
          <p>{t('receipt.signature')}</p>
        </div>
        <p>{t('receipt.thankYou')}</p>
      </div>
    </div>
  );
});

ReservationReceipt.displayName = 'ReservationReceipt';

export default ReservationReceipt; 