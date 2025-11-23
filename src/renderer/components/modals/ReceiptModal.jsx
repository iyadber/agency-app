import React, { useRef, useState, useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNotification } from '../../contexts/NotificationContext';
import PaymentReceipt from '../receipts/PaymentReceipt';

// Company info - could be fetched from settings in a real app
const COMPANY_INFO = {
  name: 'Algerian Travel Agency',
  compactName: 'مسيكة تور',
  address: '123 Main Street, Algiers, Algeria',
  phone: '+213 123 456 789',
  email: 'contact@algeriantravel.com',
  website: 'www.algeriantravel.com'
};

const ReceiptModal = ({ isOpen, onClose, payment }) => {
  const { t } = useTranslation();
  const { success, error: showError } = useNotification();
  const receiptRef = useRef();
  const [viewMode, setViewMode] = useState('preview'); // preview, print, settings
  const [selectedTemplate, setSelectedTemplate] = useState('standard');
  const [emailAddress, setEmailAddress] = useState('');
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const [allPayments, setAllPayments] = useState([]); // Store all payments for consistent calculation
  
  // Drag functionality state
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [initialMousePos, setInitialMousePos] = useState({ x: 0, y: 0 });
  const [modalPosition, setModalPosition] = useState({ x: 0, y: 0 });
  
  // Company information state
  const [companyInfo, setCompanyInfo] = useState({
    name: COMPANY_INFO.name,
    compactName: COMPANY_INFO.compactName,
    phone: COMPANY_INFO.phone,
    address: COMPANY_INFO.address,
    email: COMPANY_INFO.email,
    website: COMPANY_INFO.website
  });
  
  // Receipt preferences state
  const [receiptPreferences, setReceiptPreferences] = useState({
    autoPrint: false,
    includeQRCode: false,
    showPaymentTerms: true
  });

  // Custom template settings state
  const [customSettings, setCustomSettings] = useState({
    // Layout
    layout: {
      width: '210mm',
      height: 'auto',
      padding: '15mm',
      fontSize: '12px',
      lineHeight: '1.4',
      fontFamily: 'Arial',
      backgroundColor: '#ffffff',
      borderWidth: '0px',
      borderColor: '#000000',
      borderStyle: 'solid'
    },
    // Logo settings
    logo: {
      visible: true,
      size: 'medium', // small, medium, large, custom
      customWidth: '60px',
      customHeight: '60px',
      alignment: 'left', // left, center, right
      marginBottom: '10px'
    },
    // Company name settings
    companyName: {
      visible: true,
      fontSize: '18px',
      fontWeight: 'bold', // normal, bold, bolder
      color: '#000000',
      alignment: 'left', // left, center, right
      marginBottom: '5px',
      textTransform: 'none' // none, uppercase, lowercase, capitalize
    },
    // Header settings
    header: {
      visible: true,
      backgroundColor: '#f8f9fa',
      padding: '10px',
      borderBottom: '1px solid #dee2e6',
      customText: '',
      fontSize: '14px',
      fontWeight: 'normal',
      color: '#000000',
      alignment: 'center'
    },
    // Content sections visibility and styling
    content: {
      receiptNumber: { visible: true, fontSize: '14px', fontWeight: 'bold', color: '#000000' },
      date: { visible: true, fontSize: '12px', fontWeight: 'normal', color: '#000000' },
      customerInfo: { visible: true, fontSize: '12px', fontWeight: 'normal', color: '#000000' },
      tripDetails: { visible: true, fontSize: '12px', fontWeight: 'normal', color: '#000000' },
      paymentInfo: { visible: true, fontSize: '12px', fontWeight: 'normal', color: '#000000' },
      balanceInfo: { visible: true, fontSize: '12px', fontWeight: 'normal', color: '#000000' },
      paymentMethod: { visible: true, fontSize: '12px', fontWeight: 'normal', color: '#000000' },
      qrCode: { visible: false, size: '100px', alignment: 'right' }
    },
    // Table styling
    table: {
      borderWidth: '1px',
      borderColor: '#dee2e6',
      borderStyle: 'solid',
      headerBackground: '#f8f9fa',
      headerColor: '#000000',
      headerFontWeight: 'bold',
      rowAlternate: false,
      rowAlternateColor: '#f8f9fa'
    },
    // Footer settings
    footer: {
      visible: true,
      backgroundColor: '#f8f9fa',
      padding: '10px',
      borderTop: '1px solid #dee2e6',
      customText: 'شكراً لاختياركم وكالتنا - Thank you for choosing our agency',
      fontSize: '11px',
      fontWeight: 'normal',
      color: '#666666',
      alignment: 'center'
    },
    // Signature section
    signature: {
      visible: true,
      text: 'التوقيع المعتمد',
      fontSize: '12px',
      color: '#000000',
      alignment: 'right',
      marginTop: '30px',
      showLine: true,
      lineWidth: '150px'
    },
    // Spacing
    spacing: {
      sectionMargin: '15px',
      elementMargin: '8px',
      lineSpacing: '1.4'
    }
  });


  
  // Handle printing - Simple print function
  const handlePrint = () => {
    if (!receiptRef.current || isPrinting) return;
    
    setIsPrinting(true);
    
    // Create a new window for printing
    const printWindow = window.open('', '_blank');
    const receiptHTML = receiptRef.current.innerHTML;
    
    printWindow.document.write(`
      <!DOCTYPE html>
      <html dir="rtl">
        <head>
          <title>Receipt-${payment?.id || 'unknown'}</title>
          <meta charset="UTF-8">
          <style>
            @page {
              size: A4;
              margin: 20mm;
            }
            * {
              direction: rtl;
              text-align: right;
            }
            body {
              margin: 0;
              padding: 0;
              font-family: 'Arial', 'Tahoma', 'Traditional Arabic', sans-serif;
              direction: rtl;
              text-align: right;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            .receipt-container {
              direction: rtl;
              text-align: right;
            }
            h1, h2, h3, h4, h5, h6 {
              direction: rtl;
              text-align: right;
            }
            p, div, span {
              direction: rtl;
              text-align: right;
            }
            @media print {
              body { 
                -webkit-print-color-adjust: exact;
                direction: rtl;
                text-align: right;
              }
              * {
                direction: rtl;
                text-align: right;
              }
            }
          </style>
        </head>
        <body dir="rtl">
          <div class="receipt-container" dir="rtl">
            ${receiptHTML}
          </div>
        </body>
      </html>
    `);
    
    printWindow.document.close();
    printWindow.focus();
    
    // Print after a short delay to ensure content is loaded
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
      setIsPrinting(false);
    }, 250);
  };
  
  // Handle download as PDF - Simple PDF download
  const handleDownloadPDF = () => {
    if (!receiptRef.current || isGeneratingPDF) return;
    
    setIsGeneratingPDF(true);
    
    // Show instructions for PDF download
    const userConfirmed = window.confirm(
      'To save as PDF:\n\n' +
      '1. Click OK to open print preview\n' +
      '2. Choose "Save as PDF" as destination\n' +
      '3. Click Save\n\n' +
      'Continue?'
    );
    
    if (!userConfirmed) {
      setIsGeneratingPDF(false);
      return;
    }
    
    // Create a new window optimized for PDF
    const pdfWindow = window.open('', '_blank');
    const receiptHTML = receiptRef.current.innerHTML;
    
    pdfWindow.document.write(`
      <!DOCTYPE html>
      <html dir="rtl">
        <head>
          <title>Receipt-${payment?.id || 'unknown'}</title>
          <meta charset="UTF-8">
          <style>
            @page {
              size: A4;
              margin: 15mm;
            }
            * {
              direction: rtl;
              text-align: right;
              box-sizing: border-box;
            }
            body {
              margin: 0;
              padding: 0;
              font-family: 'Arial', 'Tahoma', 'Traditional Arabic', sans-serif;
              background: white;
              direction: rtl;
              text-align: right;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            .receipt-container {
              direction: rtl;
              text-align: right;
            }
            h1, h2, h3, h4, h5, h6 {
              direction: rtl;
              text-align: right;
            }
            p, div, span {
              direction: rtl;
              text-align: right;
            }
            @media print {
              body { 
                -webkit-print-color-adjust: exact;
                direction: rtl;
                text-align: right;
              }
              * {
                direction: rtl;
                text-align: right;
              }
            }
          </style>
        </head>
        <body dir="rtl">
          <div class="receipt-container" dir="rtl">
            ${receiptHTML}
          </div>
          <script>
            // Auto-trigger print dialog for PDF saving
            window.onload = function() {
              setTimeout(function() {
                window.print();
              }, 500);
            }
          </script>
        </body>
      </html>
    `);
    
    pdfWindow.document.close();
    
    // Reset loading state after a delay
    setTimeout(() => {
      setIsGeneratingPDF(false);
    }, 1000);
  };

  // Handle copy receipt details to clipboard
  const handleCopyToClipboard = async () => {
    if (!payment) return;
    
    const receiptText = `
Receipt #${payment.id}
Date: ${new Date(payment.payment_date).toLocaleDateString()}
Customer: ${payment.reservation?.customers?.map(c => `${c.customer.name} ${c.customer.surname}`).join(', ')}
Amount: ${payment.amount} DZD
Payment Method: ${payment.payment_method}
Trip: ${payment.reservation?.trip?.location}
${payment.reference_number ? `Reference: ${payment.reference_number}` : ''}
    `.trim();

    try {
      await navigator.clipboard.writeText(receiptText);
      // You could add a toast notification here
      console.log('Receipt details copied to clipboard');
    } catch (err) {
      console.error('Failed to copy to clipboard:', err);
    }
  };

  // Handle email receipt
  const handleEmailReceipt = async () => {
    if (!emailAddress || !payment) return;
    
    setIsSending(true);
    try {
      // This would typically call an API to send the email
      // For now, just simulate the process
      await new Promise(resolve => setTimeout(resolve, 2000));
      console.log('Receipt emailed to:', emailAddress);
      setIsEmailModalOpen(false);
      setEmailAddress('');
    } catch (err) {
      console.error('Failed to send email:', err);
    } finally {
      setIsSending(false);
    }
  };

  // Handle creating duplicate receipt
  const handleDuplicateReceipt = () => {
    // Logic for creating a duplicate receipt
    console.log('Creating duplicate receipt for payment:', payment.id);
  };

  // Handle company info changes
  const handleCompanyInfoChange = (field, value) => {
    setCompanyInfo(prev => ({
      ...prev,
      [field]: value
    }));
  };

  // Validate email format
  const isValidEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  // Handle receipt preferences changes
  const handlePreferenceChange = (preference, value) => {
    setReceiptPreferences(prev => ({
      ...prev,
      [preference]: value
    }));
  };

  // Handle custom settings changes
  const handleCustomSettingChange = (section, field, value) => {
    setCustomSettings(prev => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: value
      }
    }));
  };



  // Save settings (could be extended to save to localStorage or backend)
  const handleSaveSettings = () => {
    try {
      // Save to localStorage for persistence
      localStorage.setItem('receiptSettings', JSON.stringify({
        template: selectedTemplate,
        companyInfo,
        preferences: receiptPreferences,
        customSettings
      }));
      console.log('Receipt settings saved successfully');
    } catch (error) {
      console.error('Error saving receipt settings:', error);
      showError(t('receipt.settingsSaveError'));
    }
  };

  // Manual save with notification
  const handleManualSave = () => {
    try {
      handleSaveSettings();
      success(t('receipt.settingsSaved'));
    } catch (error) {
      showError(t('receipt.settingsSaveError'));
    }
  };

  // Load settings from localStorage
  const loadSettings = () => {
    try {
      const savedSettings = localStorage.getItem('receiptSettings');
      if (savedSettings) {
        const settings = JSON.parse(savedSettings);
        if (settings.template) setSelectedTemplate(settings.template);
        if (settings.companyInfo) setCompanyInfo(settings.companyInfo);
        if (settings.preferences) setReceiptPreferences(settings.preferences);
        if (settings.customSettings) setCustomSettings(settings.customSettings);
      }
    } catch (error) {
      console.error('Error loading receipt settings:', error);
    }
  };

  // Load settings when modal opens
  React.useEffect(() => {
    if (isOpen) {
      loadSettings();
      fetchAllPayments(); // Fetch all payments for consistent calculation
    }
  }, [isOpen]);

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

  // Fetch all payments for consistent calculation with RecipesPage
  const fetchAllPayments = async () => {
    try {
      const response = await window.api.payments.getAll();
      if (response.success) {
        setAllPayments(response.data || []);
      }
    } catch (err) {
      console.error('Error fetching all payments:', err);
    }
  };

  // Auto-save settings when they change
  React.useEffect(() => {
    if (isOpen) {
      handleSaveSettings();
    }
  }, [selectedTemplate, companyInfo, receiptPreferences, customSettings, isOpen]);

  // Auto-print when modal opens if preference is enabled
  React.useEffect(() => {
    if (isOpen && receiptPreferences.autoPrint && payment) {
      // Delay to ensure receipt is rendered
      setTimeout(() => {
        handlePrint();
      }, 1000);
    }
  }, [isOpen, receiptPreferences.autoPrint, payment]);

  // Template options
  const templates = [
    { id: 'standard', name: t('receipt.templates.standard'), description: t('receipt.templates.standardDescription') },
    { id: 'detailed', name: t('receipt.templates.detailed'), description: t('receipt.templates.detailedDescription') },
    { id: 'compact', name: t('receipt.templates.compact'), description: t('receipt.templates.compactDescription') },
    { id: 'custom', name: t('receipt.templates.custom'), description: t('receipt.templates.customDescription') },
  ];
  
  // Early return if modal is not open or payment is not provided
  if (!isOpen || !payment) return null;
  
  return (
    <div className="fixed sticky inset-0 z-50 overflow-y-auto inline" aria-labelledby="modal-title" role="dialog" aria-modal="true">
      
      <div className="relative z-10 w-full max-w-2xl px-4 my-8 mx-auto"
        style={{
          transform: `translate(${modalPosition.x}px, ${modalPosition.y}px)`,
          transition: isDragging ? 'none' : 'transform 0.3s ease-out'
        }}
      >
        {/* Modal panel - Same size as Add Cost modal */}
        <div className="relative bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-h-[90vh] overflow-hidden">
          {/* Enhanced Modal header */}
          <div className="bg-gradient-to-r from-green-600 to-emerald-600 dark:from-green-700 dark:to-emerald-700 px-6 py-4 flex justify-between items-center text-white cursor-move select-none"
            onMouseDown={handleMouseDown}
          >
            <div className="flex items-center space-x-4">
              <div className="bg-white bg-opacity-20 rounded-full p-2">
                <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <div>
                <h3 className="text-xl font-bold" id="modal-title">
              {t('receipt.view')}
            </h3>
                <p className="text-sm opacity-90">
                  Receipt #{payment.id} - {new Date(payment.payment_date).toLocaleDateString()}
                </p>
              </div>
            </div>
            <button
              type="button"
              className="rounded-full bg-white bg-opacity-20 hover:bg-opacity-30 p-2 focus:outline-none transition-colors duration-200"
              onClick={onClose}
            >
              <span className="sr-only">{t('common.close')}</span>
              <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Navigation tabs */}
          <div className="bg-gray-50 dark:bg-gray-700 px-6 py-3 border-b border-gray-200 dark:border-gray-600">
            <nav className="flex space-x-6">
              {[
                { id: 'preview', label: t('receipt.preview'), icon: 'M15 12a3 3 0 11-6 0 3 3 0 016 0z' },
                { id: 'settings', label: t('receipt.settings'), icon: 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z' }
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setViewMode(tab.id)}
                  className={`flex items-center space-x-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    viewMode === tab.id
                      ? 'bg-white dark:bg-gray-800 text-green-600 dark:text-green-400 shadow-sm'
                      : 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-600'
                  }`}
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={tab.icon} />
                  </svg>
                  <span>{tab.label}</span>
                </button>
              ))}
            </nav>
          </div>

          {/* Main content area */}
          <div className="flex h-[calc(90vh-200px)]" style={{ height: '450px' }}>
            {/* Content area */}
            <div className="flex-1 overflow-hidden">
              {viewMode === 'preview' && (
                <div className="h-full flex flex-col">
                  
                  {/* Receipt preview - scaled down to fit */}
                  <div className="flex-1 bg-gray-100 dark:bg-gray-900 p-4 overflow-auto">
                    <div className="bg-white rounded-lg shadow-lg mx-auto" style={{ transform: 'scale(0.6)', transformOrigin: 'top center' }}>
                                <PaymentReceipt 
                    ref={receiptRef}
                    payment={payment} 
                    allPayments={allPayments}
                    companyInfo={companyInfo}
                    template={selectedTemplate}
                    preferences={receiptPreferences}
                    customSettings={customSettings}
                  />
            </div>
          </div>
                </div>
              )}

              {viewMode === 'settings' && (
                <div className="p-6 h-full overflow-y-auto">
                  <div className="mx-auto">
                    <h4 className="text-xl font-semibold text-gray-900 dark:text-white mb-6">{t('receipt.receiptSettings')}</h4>
                    
                    <div className="space-y-8">
                      {/* Template selection */}
                      <div className="bg-white dark:bg-gray-800 p-6 rounded-lg border border-gray-200 dark:border-gray-700">
                        <h5 className="text-lg font-medium text-gray-900 dark:text-white mb-4">{t('receipt.templateSelection')}</h5>
                        
                        <div className="grid grid-cols-1 gap-4">
                          {templates.map((template) => (
                            <div
                              key={template.id}
                              className={`p-4 rounded-lg border-2 cursor-pointer transition-colors ${
                                selectedTemplate === template.id
                                  ? 'border-green-500 bg-green-50 dark:bg-green-900/20'
                                  : 'border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:hover:border-gray-500'
                              }`}
                              onClick={() => setSelectedTemplate(template.id)}
                            >
                              <h6 className="font-medium text-gray-900 dark:text-white">{template.name}</h6>
                              <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">{template.description}</p>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Company information */}
                      <div className="bg-white dark:bg-gray-800 p-6 rounded-lg border border-gray-200 dark:border-gray-700">
                        <h5 className="text-lg font-medium text-gray-900 dark:text-white mb-4">{t('receipt.companyInformation')}</h5>
                        
                        <div className="grid grid-cols-1 gap-4">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                              {t('receipt.companyName')}
                            </label>
                            <input
                              type="text"
                              value={companyInfo.name}
                              onChange={(e) => handleCompanyInfoChange('name', e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                              Compact Company Name
                            </label>
                            <input
                              type="text"
                              value={companyInfo.compactName}
                              onChange={(e) => handleCompanyInfoChange('compactName', e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                              {t('receipt.phoneNumber')}
                            </label>
                            <input
                              type="text"
                              value={companyInfo.phone}
                              onChange={(e) => handleCompanyInfoChange('phone', e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                              {t('receipt.address')}
                            </label>
                            <textarea
                              value={companyInfo.address}
                              onChange={(e) => handleCompanyInfoChange('address', e.target.value)}
                              rows={3}
                              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                              {t('receipt.emailAddress')}
                            </label>
                            <input
                              type="email"
                              value={companyInfo.email}
                              onChange={(e) => handleCompanyInfoChange('email', e.target.value)}
                              className={`w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white ${
                                companyInfo.email && !isValidEmail(companyInfo.email)
                                  ? 'border-red-300 dark:border-red-600 focus:ring-red-500 focus:border-red-500'
                                  : 'border-gray-300 dark:border-gray-600 focus:ring-blue-500 focus:border-blue-500'
                              }`}
                              placeholder="company@example.com"
                            />
                            {companyInfo.email && !isValidEmail(companyInfo.email) && (
                              <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                                {t('validation.email')}
                              </p>
                            )}
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                              {t('receipt.website')}
                            </label>
                            <input
                              type="url"
                              value={companyInfo.website}
                              onChange={(e) => handleCompanyInfoChange('website', e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                              placeholder="www.company.com"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Receipt preferences */}
                      <div className="bg-white dark:bg-gray-800 p-6 rounded-lg border border-gray-200 dark:border-gray-700">
                        <h5 className="text-lg font-medium text-gray-900 dark:text-white mb-4">{t('receipt.receiptPreferences')}</h5>
                        
                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <h6 className="text-sm font-medium text-gray-900 dark:text-white">{t('receipt.autoPrintAfterPayment')}</h6>
                              <p className="text-sm text-gray-600 dark:text-gray-300">{t('receipt.autoPrintDescription')}</p>
                            </div>
                            <input 
                              type="checkbox" 
                              checked={receiptPreferences.autoPrint}
                              onChange={(e) => handlePreferenceChange('autoPrint', e.target.checked)}
                              className="h-4 w-4 text-green-600" 
                            />
                          </div>
                          
                          <div className="flex items-center justify-between">
                            <div>
                              <h6 className="text-sm font-medium text-gray-900 dark:text-white">{t('receipt.includeQRCode')}</h6>
                              <p className="text-sm text-gray-600 dark:text-gray-300">{t('receipt.includeQRCodeDescription')}</p>
                            </div>
                            <input 
                              type="checkbox" 
                              checked={receiptPreferences.includeQRCode}
                              onChange={(e) => handlePreferenceChange('includeQRCode', e.target.checked)}
                              className="h-4 w-4 text-green-600" 
                            />
                          </div>
                          
                          <div className="flex items-center justify-between">
                            <div>
                              <h6 className="text-sm font-medium text-gray-900 dark:text-white">{t('receipt.showPaymentTerms')}</h6>
                              <p className="text-sm text-gray-600 dark:text-gray-300">{t('receipt.showPaymentTermsDescription')}</p>
                            </div>
                            <input 
                              type="checkbox" 
                              checked={receiptPreferences.showPaymentTerms}
                              onChange={(e) => handlePreferenceChange('showPaymentTerms', e.target.checked)}
                              className="h-4 w-4 text-green-600" 
                            />
                          </div>
                        </div>
                      </div>

                      {/* Custom Template Settings - Only show when custom template is selected */}
                      {selectedTemplate === 'custom' && (
                        <div className="bg-white dark:bg-gray-800 p-6 rounded-lg border border-gray-200 dark:border-gray-700">
                          <h5 className="text-lg font-medium text-gray-900 dark:text-white mb-6">{t('receipt.customTemplateSettings')}</h5>
                          
                          <div className="space-y-6">
                            {/* Layout Settings */}
                            <div className="border-b border-gray-200 dark:border-gray-700 pb-6">
                              <h6 className="text-md font-medium text-gray-900 dark:text-white mb-4">{t('receipt.custom.layout')}</h6>
                              <div className="grid grid-cols-2 gap-4">
                                <div>
                                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                    {t('receipt.custom.fontSize')}
                                  </label>
                                  <select
                                    value={customSettings.layout.fontSize}
                                    onChange={(e) => handleCustomSettingChange('layout', 'fontSize', e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                                  >
                                    <option value="10px">10px</option>
                                    <option value="11px">11px</option>
                                    <option value="12px">12px</option>
                                    <option value="13px">13px</option>
                                    <option value="14px">14px</option>
                                    <option value="16px">16px</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                    {t('receipt.custom.fontFamily')}
                                  </label>
                                  <select
                                    value={customSettings.layout.fontFamily}
                                    onChange={(e) => handleCustomSettingChange('layout', 'fontFamily', e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                                  >
                                    <option value="Arial">Arial</option>
                                    <option value="Times New Roman">Times New Roman</option>
                                    <option value="Helvetica">Helvetica</option>
                                    <option value="Tahoma">Tahoma</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                    {t('receipt.custom.padding')}
                                  </label>
                                  <select
                                    value={customSettings.layout.padding}
                                    onChange={(e) => handleCustomSettingChange('layout', 'padding', e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                                  >
                                    <option value="10mm">10mm</option>
                                    <option value="15mm">15mm</option>
                                    <option value="20mm">20mm</option>
                                    <option value="25mm">25mm</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                    {t('receipt.custom.backgroundColor')}
                                  </label>
                                  <input
                                    type="color"
                                    value={customSettings.layout.backgroundColor}
                                    onChange={(e) => handleCustomSettingChange('layout', 'backgroundColor', e.target.value)}
                                    className="w-full h-10 px-1 py-1 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700"
                                  />
                                </div>
                              </div>
                            </div>

                            {/* Logo Settings */}
                            <div className="border-b border-gray-200 dark:border-gray-700 pb-6">
                              <h6 className="text-md font-medium text-gray-900 dark:text-white mb-4">{t('receipt.custom.logo')}</h6>
                              <div className="space-y-4">
                                <div className="flex items-center">
                                  <input
                                    type="checkbox"
                                    checked={customSettings.logo.visible}
                                    onChange={(e) => handleCustomSettingChange('logo', 'visible', e.target.checked)}
                                    className="h-4 w-4 text-green-600 mr-3"
                                  />
                                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                                    {t('receipt.custom.showLogo')}
                                  </label>
                                </div>
                                {customSettings.logo.visible && (
                                  <div className="grid grid-cols-3 gap-4 ml-7">
                                    <div>
                                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        {t('receipt.custom.logoSize')}
                                      </label>
                                      <select
                                        value={customSettings.logo.size}
                                        onChange={(e) => handleCustomSettingChange('logo', 'size', e.target.value)}
                                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                                      >
                                        <option value="small">{t('receipt.custom.small')}</option>
                                        <option value="medium">{t('receipt.custom.medium')}</option>
                                        <option value="large">{t('receipt.custom.large')}</option>
                                        <option value="custom">{t('receipt.custom.custom')}</option>
                                      </select>
                                    </div>
                                    <div>
                                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        {t('receipt.custom.alignment')}
                                      </label>
                                      <select
                                        value={customSettings.logo.alignment}
                                        onChange={(e) => handleCustomSettingChange('logo', 'alignment', e.target.value)}
                                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                                      >
                                        <option value="left">{t('receipt.custom.left')}</option>
                                        <option value="center">{t('receipt.custom.center')}</option>
                                        <option value="right">{t('receipt.custom.right')}</option>
                                      </select>
                                    </div>
                                    {customSettings.logo.size === 'custom' && (
                                      <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                          {t('receipt.custom.customSize')}
                                        </label>
                                        <div className="flex space-x-2">
                                          <input
                                            type="text"
                                            placeholder="Width"
                                            value={customSettings.logo.customWidth}
                                            onChange={(e) => handleCustomSettingChange('logo', 'customWidth', e.target.value)}
                                            className="flex-1 px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                                          />
                                          <input
                                            type="text"
                                            placeholder="Height"
                                            value={customSettings.logo.customHeight}
                                            onChange={(e) => handleCustomSettingChange('logo', 'customHeight', e.target.value)}
                                            className="flex-1 px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                                          />
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Company Name Settings */}
                            <div className="border-b border-gray-200 dark:border-gray-700 pb-6">
                              <h6 className="text-md font-medium text-gray-900 dark:text-white mb-4">{t('receipt.custom.companyName')}</h6>
                              <div className="space-y-4">
                                <div className="flex items-center">
                                  <input
                                    type="checkbox"
                                    checked={customSettings.companyName.visible}
                                    onChange={(e) => handleCustomSettingChange('companyName', 'visible', e.target.checked)}
                                    className="h-4 w-4 text-green-600 mr-3"
                                  />
                                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                                    {t('receipt.custom.showCompanyName')}
                                  </label>
                                </div>
                                {customSettings.companyName.visible && (
                                  <div className="grid grid-cols-4 gap-4 ml-7">
                                    <div>
                                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        {t('receipt.custom.fontSize')}
                                      </label>
                                      <select
                                        value={customSettings.companyName.fontSize}
                                        onChange={(e) => handleCustomSettingChange('companyName', 'fontSize', e.target.value)}
                                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                                      >
                                        <option value="14px">14px</option>
                                        <option value="16px">16px</option>
                                        <option value="18px">18px</option>
                                        <option value="20px">20px</option>
                                        <option value="24px">24px</option>
                                      </select>
                                    </div>
                                    <div>
                                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        {t('receipt.custom.fontWeight')}
                                      </label>
                                      <select
                                        value={customSettings.companyName.fontWeight}
                                        onChange={(e) => handleCustomSettingChange('companyName', 'fontWeight', e.target.value)}
                                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                                      >
                                        <option value="normal">{t('receipt.custom.normal')}</option>
                                        <option value="bold">{t('receipt.custom.bold')}</option>
                                        <option value="bolder">{t('receipt.custom.bolder')}</option>
                                      </select>
                                    </div>
                                    <div>
                                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        {t('receipt.custom.alignment')}
                                      </label>
                                      <select
                                        value={customSettings.companyName.alignment}
                                        onChange={(e) => handleCustomSettingChange('companyName', 'alignment', e.target.value)}
                                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                                      >
                                        <option value="left">{t('receipt.custom.left')}</option>
                                        <option value="center">{t('receipt.custom.center')}</option>
                                        <option value="right">{t('receipt.custom.right')}</option>
                                      </select>
                                    </div>
                                    <div>
                                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        {t('receipt.custom.color')}
                                      </label>
                                      <input
                                        type="color"
                                        value={customSettings.companyName.color}
                                        onChange={(e) => handleCustomSettingChange('companyName', 'color', e.target.value)}
                                        className="w-full h-10 px-1 py-1 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700"
                                      />
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Header Settings */}
                            <div className="border-b border-gray-200 dark:border-gray-700 pb-6">
                              <h6 className="text-md font-medium text-gray-900 dark:text-white mb-4">{t('receipt.custom.header')}</h6>
                              <div className="space-y-4">
                                <div className="flex items-center">
                                  <input
                                    type="checkbox"
                                    checked={customSettings.header.visible}
                                    onChange={(e) => handleCustomSettingChange('header', 'visible', e.target.checked)}
                                    className="h-4 w-4 text-green-600 mr-3"
                                  />
                                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                                    {t('receipt.custom.showHeader')}
                                  </label>
                                </div>
                                {customSettings.header.visible && (
                                  <div className="ml-7 space-y-4">
                                    <div>
                                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        {t('receipt.custom.headerText')}
                                      </label>
                                      <input
                                        type="text"
                                        value={customSettings.header.customText}
                                        onChange={(e) => handleCustomSettingChange('header', 'customText', e.target.value)}
                                        placeholder={t('receipt.custom.headerTextPlaceholder')}
                                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                                      />
                                    </div>
                                    <div className="grid grid-cols-3 gap-4">
                                      <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                          {t('receipt.custom.backgroundColor')}
                                        </label>
                                        <input
                                          type="color"
                                          value={customSettings.header.backgroundColor}
                                          onChange={(e) => handleCustomSettingChange('header', 'backgroundColor', e.target.value)}
                                          className="w-full h-10 px-1 py-1 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700"
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                          {t('receipt.custom.alignment')}
                                        </label>
                                        <select
                                          value={customSettings.header.alignment}
                                          onChange={(e) => handleCustomSettingChange('header', 'alignment', e.target.value)}
                                          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                                        >
                                          <option value="left">{t('receipt.custom.left')}</option>
                                          <option value="center">{t('receipt.custom.center')}</option>
                                          <option value="right">{t('receipt.custom.right')}</option>
                                        </select>
                                      </div>
                                      <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                          {t('receipt.custom.fontSize')}
                                        </label>
                                        <select
                                          value={customSettings.header.fontSize}
                                          onChange={(e) => handleCustomSettingChange('header', 'fontSize', e.target.value)}
                                          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                                        >
                                          <option value="12px">12px</option>
                                          <option value="14px">14px</option>
                                          <option value="16px">16px</option>
                                          <option value="18px">18px</option>
                                        </select>
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Content Elements Visibility */}
                            <div className="border-b border-gray-200 dark:border-gray-700 pb-6">
                              <h6 className="text-md font-medium text-gray-900 dark:text-white mb-4">{t('receipt.custom.contentElements')}</h6>
                              <div className="grid grid-cols-2 gap-4">
                                {Object.keys(customSettings.content).map((key) => (
                                  <div key={key} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
                                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                                      {t(`receipt.custom.${key}`)}
                                    </span>
                                    <input
                                      type="checkbox"
                                      checked={customSettings.content[key].visible}
                                      onChange={(e) => handleCustomSettingChange('content', key, { ...customSettings.content[key], visible: e.target.checked })}
                                      className="h-4 w-4 text-green-600"
                                    />
                                  </div>
                                ))}
                              </div>
                            </div>

                            {/* Footer Settings */}
                            <div className="border-b border-gray-200 dark:border-gray-700 pb-6">
                              <h6 className="text-md font-medium text-gray-900 dark:text-white mb-4">{t('receipt.custom.footer')}</h6>
                              <div className="space-y-4">
                                <div className="flex items-center">
                                  <input
                                    type="checkbox"
                                    checked={customSettings.footer.visible}
                                    onChange={(e) => handleCustomSettingChange('footer', 'visible', e.target.checked)}
                                    className="h-4 w-4 text-green-600 mr-3"
                                  />
                                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                                    {t('receipt.custom.showFooter')}
                                  </label>
                                </div>
                                {customSettings.footer.visible && (
                                  <div className="ml-7 space-y-4">
                                    <div>
                                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        {t('receipt.custom.footerText')}
                                      </label>
                                      <textarea
                                        value={customSettings.footer.customText}
                                        onChange={(e) => handleCustomSettingChange('footer', 'customText', e.target.value)}
                                        placeholder={t('receipt.custom.footerTextPlaceholder')}
                                        rows={2}
                                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                                      />
                                    </div>
                                    <div className="grid grid-cols-3 gap-4">
                                      <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                          {t('receipt.custom.backgroundColor')}
                                        </label>
                                        <input
                                          type="color"
                                          value={customSettings.footer.backgroundColor}
                                          onChange={(e) => handleCustomSettingChange('footer', 'backgroundColor', e.target.value)}
                                          className="w-full h-10 px-1 py-1 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700"
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                          {t('receipt.custom.alignment')}
                                        </label>
                                        <select
                                          value={customSettings.footer.alignment}
                                          onChange={(e) => handleCustomSettingChange('footer', 'alignment', e.target.value)}
                                          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                                        >
                                          <option value="left">{t('receipt.custom.left')}</option>
                                          <option value="center">{t('receipt.custom.center')}</option>
                                          <option value="right">{t('receipt.custom.right')}</option>
                                        </select>
                                      </div>
                                      <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                          {t('receipt.custom.fontSize')}
                                        </label>
                                        <select
                                          value={customSettings.footer.fontSize}
                                          onChange={(e) => handleCustomSettingChange('footer', 'fontSize', e.target.value)}
                                          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                                        >
                                          <option value="10px">10px</option>
                                          <option value="11px">11px</option>
                                          <option value="12px">12px</option>
                                          <option value="14px">14px</option>
                                        </select>
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Signature Settings */}
                            <div>
                              <h6 className="text-md font-medium text-gray-900 dark:text-white mb-4">{t('receipt.custom.signature')}</h6>
                              <div className="space-y-4">
                                <div className="flex items-center">
                                  <input
                                    type="checkbox"
                                    checked={customSettings.signature.visible}
                                    onChange={(e) => handleCustomSettingChange('signature', 'visible', e.target.checked)}
                                    className="h-4 w-4 text-green-600 mr-3"
                                  />
                                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                                    {t('receipt.custom.showSignature')}
                                  </label>
                                </div>
                                {customSettings.signature.visible && (
                                  <div className="ml-7 space-y-4">
                                    <div>
                                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        {t('receipt.custom.signatureText')}
                                      </label>
                                      <input
                                        type="text"
                                        value={customSettings.signature.text}
                                        onChange={(e) => handleCustomSettingChange('signature', 'text', e.target.value)}
                                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                                      />
                                    </div>
                                    <div className="grid grid-cols-3 gap-4">
                                      <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                          {t('receipt.custom.alignment')}
                                        </label>
                                        <select
                                          value={customSettings.signature.alignment}
                                          onChange={(e) => handleCustomSettingChange('signature', 'alignment', e.target.value)}
                                          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                                        >
                                          <option value="left">{t('receipt.custom.left')}</option>
                                          <option value="center">{t('receipt.custom.center')}</option>
                                          <option value="right">{t('receipt.custom.right')}</option>
                                        </select>
                                      </div>
                                      <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                          {t('receipt.custom.fontSize')}
                                        </label>
                                        <select
                                          value={customSettings.signature.fontSize}
                                          onChange={(e) => handleCustomSettingChange('signature', 'fontSize', e.target.value)}
                                          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                                        >
                                          <option value="10px">10px</option>
                                          <option value="12px">12px</option>
                                          <option value="14px">14px</option>
                                          <option value="16px">16px</option>
                                        </select>
                                      </div>
                                      <div className="flex items-center">
                                        <input
                                          type="checkbox"
                                          checked={customSettings.signature.showLine}
                                          onChange={(e) => handleCustomSettingChange('signature', 'showLine', e.target.checked)}
                                          className="h-4 w-4 text-green-600 mr-2"
                                        />
                                        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                                          {t('receipt.custom.showSignatureLine')}
                                        </label>
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Save Settings Button */}
                      <div className="flex justify-end pt-4 border-t border-gray-200 dark:border-gray-700">
                        <button
                          onClick={handleManualSave}
                          className="inline-flex items-center px-4 py-2 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 transition-colors"
                        >
                          <svg className="mr-2 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                          </svg>
                          {t('common.save')} {t('receipt.settings')}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Enhanced Modal footer */}
          <div className="bg-gray-50 dark:bg-gray-700 px-6 py-4 flex justify-between items-center border-t border-gray-200 dark:border-gray-600">
            <div className="text-sm text-gray-600 dark:text-gray-300">
              {t('receipt.receiptFor')} #{payment.id} • {payment.amount} DZD
            </div>
            <div className="flex space-x-3">
              <button
                type="button"
                className="inline-flex items-center px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg shadow-sm text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 transition-colors"
                onClick={onClose}
              >
                {t('common.close')}
              </button>
              
              <button
                type="button"
                disabled={isGeneratingPDF}
                className="inline-flex items-center px-4 py-2 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors"
                onClick={handleDownloadPDF}
              >
                {isGeneratingPDF ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                ) : (
                  <svg className="mr-2 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                )}
                {isGeneratingPDF ? t('receipt.generating') : t('receipt.savePDF')}
              </button>

              <button
                type="button"
                disabled={isPrinting}
                className="inline-flex items-center px-4 py-2 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-green-600 hover:bg-green-700 disabled:bg-green-400 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 transition-colors"
                onClick={handlePrint}
              >
                {isPrinting ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                ) : (
                  <svg className="mr-2 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                  </svg>
                )}
                {isPrinting ? t('receipt.printing') : t('receipt.print')}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Email Modal */}
      {isEmailModalOpen && (
        <div className="fixed inset-0 z-[60] overflow-y-auto">
          <div className="fixed inset-0 bg-gray-500 bg-opacity-75"></div>
          <div className="flex min-h-screen items-center justify-center p-4">
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl max-w-md w-full p-6">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">{t('receipt.emailReceipt')}</h3>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  {t('receipt.emailAddress')}
                </label>
                <input
                  type="email"
                  value={emailAddress}
                  onChange={(e) => setEmailAddress(e.target.value)}
                  placeholder="customer@example.com"
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                />
              </div>
              <div className="flex justify-end space-x-3">
                <button
                  onClick={() => setIsEmailModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white"
                >
                  {t('receipt.cancel')}
                </button>
                <button
                  onClick={handleEmailReceipt}
                  disabled={!emailAddress || isSending}
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-purple-400 text-white text-sm font-medium rounded-lg"
                >
                  {isSending ? t('receipt.sending') : t('receipt.sendEmail')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ReceiptModal; 