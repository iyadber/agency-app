import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNotification } from '../../contexts/NotificationContext';

const CostPaymentModal = ({ isOpen, onClose, cost, onPaymentAdded }) => {
  const { t } = useTranslation();
  const { success, error: showError } = useNotification();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('addPayment');
  const [payments, setPayments] = useState([]);
  const [isLoadingPayments, setIsLoadingPayments] = useState(false);
  
  const [formData, setFormData] = useState({
    amount: '',
    payment_method: 'cash',
    reference_number: '',
    notes: '',
  });

  const [formErrors, setFormErrors] = useState({});

  // Initialize when modal opens
  useEffect(() => {
    if (isOpen && cost) {
      // Reset form
      setFormData({
        amount: '',
        payment_method: 'cash',
        reference_number: '',
        notes: '',
      });
      setFormErrors({});
      setError(null);
      
      // Load existing payments
      fetchPayments();
      
      // Set default amount to remaining balance for new payments
      if (cost.payments) {
        const totalPaid = cost.payments.reduce((sum, payment) => sum + payment.amount, 0);
        const remainingBalance = cost.amount - totalPaid;
        if (remainingBalance > 0) {
          setFormData(prev => ({
            ...prev,
            amount: remainingBalance.toFixed(2)
          }));
        }
      }
    }
  }, [isOpen, cost]);

  // Fetch payments for the cost
  const fetchPayments = async () => {
    if (!cost) return;
    
    try {
      setIsLoadingPayments(true);
      const response = await window.api.costPayments.getByCostId(cost.id);
      if (response && response.success) {
        setPayments(response.data || []);
      } else {
        console.error('Failed to fetch payments:', response?.error);
      }
    } catch (err) {
      console.error('Error fetching payments:', err);
    } finally {
      setIsLoadingPayments(false);
    }
  };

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

  // Calculate remaining balance
  const calculateRemainingBalance = () => {
    if (!cost || !cost.payments) return cost?.amount || 0;
    const totalPaid = cost.payments.reduce((sum, payment) => sum + payment.amount, 0);
    return cost.amount - totalPaid;
  };

  // Calculate total paid
  const getTotalPaid = () => {
    if (!cost || !cost.payments) return 0;
    return cost.payments.reduce((sum, payment) => sum + payment.amount, 0);
  };

  // Validate form
  const validateForm = () => {
    const errors = {};
    
    if (!formData.amount) {
      errors.amount = t('validation.required');
    } else {
      const amount = parseFloat(formData.amount);
      if (isNaN(amount) || amount <= 0) {
        errors.amount = t('validation.positiveNumber');
      }
      
      // Check if amount exceeds the remaining balance
      const remainingBalance = calculateRemainingBalance();
      if (amount > remainingBalance && remainingBalance > 0) {
        errors.amount = t('payment.exceedsRemainingBalance');
      }
    }
    
    if (!formData.payment_method) {
      errors.payment_method = t('validation.required');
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
        cost_id: cost.id
      };
      
      const response = await window.api.costPayments.create(paymentData);
      
      if (response && response.success) {
        if (success) success(t('costs.paymentAddedSuccess'));
        
        // Reset form
        setFormData({
          amount: '',
          payment_method: 'cash',
          reference_number: '',
          notes: '',
        });
        
        // Refresh payments list
        await fetchPayments();
        
        // Notify parent component
        if (onPaymentAdded) {
          onPaymentAdded();
        }
        
        // Switch to payments history tab
        setActiveTab('paymentHistory');
      } else {
        setError(response?.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error adding payment:', err);
      setError(err.message || t('common.error'));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Format currency
  const formatCurrency = (amount) => {
    try {
      return new Intl.NumberFormat('ar-DZ', {
        style: 'currency',
        currency: 'DZD',
        minimumFractionDigits: 2
      }).format(amount || 0);
    } catch (error) {
      return `${amount || 0} DZD`;
    }
  };

  // Format date
  const formatDate = (dateString) => {
    try {
      return new Date(dateString).toLocaleDateString();
    } catch (error) {
      return dateString;
    }
  };

  // Handle close
  const handleClose = () => {
    setActiveTab('addPayment');
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed sticky inset-0 z-50" aria-labelledby="modal-title" role="dialog" aria-modal="true">
      
      {/* Modal container with viewport-centered sticky positioning */}
      <div 
        className="fixed sticky top-1/2 left-1/2 w-[90vw] sm:w-full max-w-2xl max-h-[60vh] p-1 sm:p-2 z-50"
        style={{
          transform: 'translate(-35%, -40%)'
        }}
    >
        {/* Compact modal panel */}
        <div className="relative w-full h-full transform overflow-hidden rounded-lg bg-white dark:bg-gray-800 text-left shadow-xl transition-all flex flex-col">
          {/* Modal header - More compact */}
          <div className="bg-gradient-to-r from-primary-600 to-primary-500 dark:from-primary-700 dark:to-primary-600 px-6 py-4 flex justify-between items-center text-white">
            <div className="flex items-center space-x-3">
              <div className="bg-white bg-opacity-20 rounded-full p-2">
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v2a2 2 0 002 2z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold" id="modal-title">
              {t('costs.costPayments')}
              </h3>
            </div>
            <button
              type="button"
              className="rounded-full bg-white bg-opacity-20 hover:bg-opacity-30 p-2 focus:outline-none transition-colors duration-200"
              onClick={handleClose}
            >
              <span className="sr-only">{t('common.close')}</span>
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Cost Summary - Always visible at top */}
          {cost && (
            <div className="px-6 py-4 bg-gray-50 dark:bg-gray-700 border-b border-gray-200 dark:border-gray-600">
              <div className="grid grid-cols-3 gap-4">
                <div className="text-center">
                  <div className="text-sm text-gray-500 dark:text-gray-400">{t('costs.table.amount')}</div>
                  <div className="text-lg font-bold text-gray-900 dark:text-white">{formatCurrency(cost.amount)}</div>
                </div>
                <div className="text-center border-x border-gray-200 dark:border-gray-600">
                  <div className="text-sm text-gray-500 dark:text-gray-400">{t('costs.paid')}</div>
                  <div className="text-lg font-bold text-green-600 dark:text-green-400">{formatCurrency(getTotalPaid())}</div>
                </div>
                <div className="text-center">
                  <div className="text-sm text-gray-500 dark:text-gray-400">{t('costs.remaining')}</div>
                  <div className="text-lg font-bold text-red-600 dark:text-red-400">{formatCurrency(calculateRemainingBalance())}</div>
                </div>
              </div>
              
              {/* Payment progress bar */}
              <div className="mt-3">
                <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 mb-1">
                  <span>{t('payment.paymentProgress')}</span>
                  <span>{Math.round((getTotalPaid() / cost.amount) * 100)}%</span>
                </div>
                <div className="w-full bg-gray-200 dark:bg-gray-600 rounded-full h-2">
                  <div 
                    className="bg-gradient-to-r from-primary-500 to-primary-600 h-2 rounded-full transition-all duration-300" 
                    style={{ 
                      width: `${Math.min(100, (getTotalPaid() / cost.amount) * 100)}%` 
                    }}
                  ></div>
                </div>
              </div>
            </div>
          )}

          {/* Tabs - Updated for professional design */}
          <div className="px-6 py-2 border-b border-gray-200 dark:border-gray-600">
            <nav className="flex space-x-6">
            <button
                className={`py-2 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'addPayment'
                    ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200'
              }`}
                onClick={() => setActiveTab('addPayment')}
            >
              {t('costs.addPayment')}
            </button>
            <button
                className={`py-2 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'paymentHistory'
                    ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200'
              }`}
                onClick={() => setActiveTab('paymentHistory')}
            >
              {t('costs.paymentHistory')} ({payments.length})
            </button>
            </nav>
          </div>

          {/* Content area with proper scrolling */}
          <div className="flex-1 overflow-y-auto">
          {/* Error message */}
          {error && (
              <div className="mx-6 mt-4 mb-4 rounded-md bg-red-50 dark:bg-red-900 p-4">
              <div className="flex">
                <div className="flex-shrink-0">
                  <span className="text-red-400">⚠️</span>
                </div>
                <div className="ml-3">
                  <h3 className="text-sm font-medium text-red-800 dark:text-red-200">
                    {t('common.error')}
                  </h3>
                  <div className="mt-2 text-sm text-red-700 dark:text-red-300">
                    <p>{error}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Tab Content */}
            <div className="p-6">
          {activeTab === 'addPayment' && calculateRemainingBalance() > 0 && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Amount */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    {t('costs.modal.amount')} (DZD) *
                  </label>
                  <input
                    type="number"
                    name="amount"
                    value={formData.amount}
                    onChange={handleChange}
                    step="0.01"
                    min="0"
                    max={calculateRemainingBalance()}
                    required
                    className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent dark:bg-gray-700 dark:text-white ${
                      formErrors.amount ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'
                    }`}
                    disabled={isSubmitting}
                  />
                  {formErrors.amount && (
                    <p className="mt-1 text-sm text-red-600 dark:text-red-400">{formErrors.amount}</p>
                  )}
                </div>

                {/* Payment Method */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    {t('costs.modal.paymentMethod')} *
                  </label>
                  <select
                    name="payment_method"
                    value={formData.payment_method}
                    onChange={handleChange}
                    required
                    className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent dark:bg-gray-700 dark:text-white ${
                      formErrors.payment_method ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'
                    }`}
                    disabled={isSubmitting}
                  >
                    <option value="cash">{t('costs.modal.cash')}</option>
                    <option value="bank_transfer">{t('costs.modal.bankTransfer')}</option>
                    <option value="check">{t('costs.modal.check')}</option>
                    <option value="credit">{t('costs.modal.credit')}</option>
                  </select>
                  {formErrors.payment_method && (
                    <p className="mt-1 text-sm text-red-600 dark:text-red-400">{formErrors.payment_method}</p>
                  )}
                </div>
              </div>

              {/* Reference Number */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  {t('costs.modal.referenceNumber')}
                </label>
                <input
                  type="text"
                  name="reference_number"
                  value={formData.reference_number}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                  disabled={isSubmitting}
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  {t('costs.modal.notes')}
                </label>
                <textarea
                  name="notes"
                  value={formData.notes}
                  onChange={handleChange}
                  rows="3"
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                  disabled={isSubmitting}
                />
              </div>

              {/* Form Actions */}
              <div className="flex items-center justify-end gap-4 pt-6 border-t border-gray-200 dark:border-gray-700">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-6 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors duration-200"
                  disabled={isSubmitting}
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg transition-colors duration-200 disabled:opacity-50"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? t('common.saving') : t('costs.addPayment')}
                </button>
              </div>
            </form>
          )}

          {activeTab === 'addPayment' && calculateRemainingBalance() <= 0 && (
            <div className="text-center py-8">
              <div className="text-6xl mb-4">✅</div>
              <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                {t('costs.fullyPaid')}
              </h3>
              <p className="text-gray-500 dark:text-gray-400">
                {t('costs.fullyPaidDescription')}
              </p>
            </div>
          )}

          {activeTab === 'paymentHistory' && (
            <div className="space-y-4">
              {isLoadingPayments ? (
                <div className="flex justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
                </div>
              ) : payments.length === 0 ? (
                <div className="text-center py-8">
                  <div className="text-6xl mb-4">💰</div>
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                    {t('costs.noPayments')}
                  </h3>
                  <p className="text-gray-500 dark:text-gray-400">
                    {t('costs.noPaymentsDescription')}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {payments.map((payment) => (
                    <div
                      key={payment.id}
                      className="bg-gray-50 dark:bg-gray-700 p-4 rounded-lg border border-gray-200 dark:border-gray-600"
                    >
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <div className="flex items-center gap-4 mb-2">
                            <div className="text-lg font-semibold text-gray-900 dark:text-white">
                              {formatCurrency(payment.amount)}
                            </div>
                            <div className="text-sm text-gray-500 dark:text-gray-400">
                              {formatDate(payment.payment_date)}
                            </div>
                            <div className="text-sm bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400 px-2 py-1 rounded-full">
                              {t(`costs.modal.${payment.payment_method}`)}
                            </div>
                          </div>
                          {payment.reference_number && (
                            <div className="text-sm text-gray-600 dark:text-gray-300 mb-1">
                              {t('costs.modal.referenceNumber')}: {payment.reference_number}
                            </div>
                          )}
                          {payment.notes && (
                            <div className="text-sm text-gray-600 dark:text-gray-300">
                              {payment.notes}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CostPaymentModal; 