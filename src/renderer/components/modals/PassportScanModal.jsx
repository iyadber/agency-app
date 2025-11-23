import React, { useState, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { extractPassportData, validatePassportData, isPassportImage } from '../../utils/passportOCR';

const PassportScanModal = ({ isOpen, onClose, onDataExtracted }) => {
  const { t } = useTranslation();
  const fileInputRef = useRef(null);
  const [dragActive, setDragActive] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [extractedData, setExtractedData] = useState(null);
  const [processingStep, setProcessingStep] = useState('');
  const [error, setError] = useState(null);

  // Handle file drop
  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    const files = e.dataTransfer.files;
    if (files && files[0]) {
      handleFileSelect(files[0]);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  };

  // Handle file selection
  const handleFileSelect = async (file) => {
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      setError(t('validation.invalidImageType'));
      return;
    }

    // Validate file size (10MB max for passport scanning)
    if (file.size > 10 * 1024 * 1024) {
      setError(t('validation.imageTooLarge'));
      return;
    }

    setError(null);
    setSelectedImage(file);
    
    // Create preview
    const reader = new FileReader();
    reader.onload = () => {
      setImagePreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleFileInputChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  // Process passport image with OCR
  const processPassport = async () => {
    if (!selectedImage) return;

    setIsProcessing(true);
    setError(null);
    setExtractedData(null);

    try {
      setProcessingStep(t('passportScan.checkingImage'));
      
      // First check if it looks like a passport
      const seemsLikePassport = await isPassportImage(selectedImage);
      if (!seemsLikePassport) {
        setError(t('passportScan.notPassportImage'));
        setIsProcessing(false);
        return;
      }

      setProcessingStep(t('passportScan.extractingText'));
      
      // Extract data from passport
      const result = await extractPassportData(selectedImage);
      
      if (result.success) {
        const validatedData = validatePassportData(result.data);
        setExtractedData(validatedData);
        setProcessingStep(t('passportScan.complete'));
      } else {
        setError(result.error || t('passportScan.extractionFailed'));
      }
    } catch (err) {
      console.error('Error processing passport:', err);
      setError(err.message || t('passportScan.processingError'));
    } finally {
      setIsProcessing(false);
    }
  };

  // Use extracted data
  const useExtractedData = () => {
    if (extractedData && onDataExtracted) {
      // Only pass the relevant customer fields
      const customerData = {
        name: extractedData.name,
        surname: extractedData.surname,
        passport_number: extractedData.passport_number,
        image_data: imagePreview, // Include the passport image
        image_name: selectedImage?.name || 'passport.jpg'
      };
      
      onDataExtracted(customerData);
      handleClose();
    }
  };

  // Reset modal state
  const handleClose = () => {
    setSelectedImage(null);
    setImagePreview(null);
    setExtractedData(null);
    setIsProcessing(false);
    setProcessingStep('');
    setError(null);
    setDragActive(false);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
            {t('passportScan.title')}
          </h2>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
            disabled={isProcessing}
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Upload Area */}
          {!selectedImage && (
            <div
              className={`
                border-2 border-dashed rounded-lg p-8 text-center transition-colors
                ${dragActive 
                  ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20' 
                  : 'border-gray-300 dark:border-gray-600 hover:border-primary-400'
                }
              `}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
            >
              <svg className="mx-auto h-12 w-12 text-gray-400" stroke="currentColor" fill="none" viewBox="0 0 48 48">
                <path d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <div className="mt-4">
                <p className="text-lg font-medium text-gray-900 dark:text-white">
                  {t('passportScan.uploadArea.title')}
                </p>
                <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                  {t('passportScan.uploadArea.subtitle')}
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-4 inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
                >
                  {t('passportScan.selectFile')}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileInputChange}
                  className="hidden"
                />
              </div>
              <p className="mt-2 text-xs text-gray-400">
                {t('validation.imageFormats')} (JPG, PNG) - Max 10MB
              </p>
            </div>
          )}

          {/* Image Preview */}
          {selectedImage && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium text-gray-900 dark:text-white">
                  {t('passportScan.imagePreview')}
                </h3>
                <button
                  onClick={() => {
                    setSelectedImage(null);
                    setImagePreview(null);
                    setExtractedData(null);
                    setError(null);
                  }}
                  className="text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
                  disabled={isProcessing}
                >
                  {t('common.change')}
                </button>
              </div>
              
              <div className="relative">
                <img
                  src={imagePreview}
                  alt="Passport preview"
                  className="w-full h-64 object-contain bg-gray-100 dark:bg-gray-700 rounded-lg"
                />
                {isProcessing && (
                  <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center rounded-lg">
                    <div className="bg-white dark:bg-gray-800 p-4 rounded-lg flex items-center space-x-3">
                      <div className="animate-spin rounded-full h-6 w-6 border-2 border-primary-600 border-t-transparent"></div>
                      <span className="text-sm font-medium text-gray-900 dark:text-white">
                        {processingStep}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {!isProcessing && !extractedData && (
                <button
                  onClick={processPassport}
                  className="w-full bg-primary-600 hover:bg-primary-700 text-white font-medium py-3 px-4 rounded-lg transition-colors flex items-center justify-center space-x-2"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>{t('passportScan.processImage')}</span>
                </button>
              )}
            </div>
          )}

          {/* Error Display */}
          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
              <div className="flex">
                <svg className="w-5 h-5 text-red-400" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
                <div className="ml-3">
                  <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
                </div>
              </div>
            </div>
          )}

          {/* Extracted Data Display */}
          {extractedData && (
            <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4">
              <div className="flex items-center mb-4">
                <svg className="w-5 h-5 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                <h3 className="ml-2 text-lg font-medium text-green-800 dark:text-green-200">
                  {t('passportScan.dataExtracted')}
                </h3>
                <div className="ml-auto">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 dark:bg-green-800 text-green-800 dark:text-green-200">
                    {Math.round(extractedData.confidence)}% {t('passportScan.confidence')}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {extractedData.name && (
                  <div>
                    <label className="block text-sm font-medium text-green-700 dark:text-green-300">
                      {t('customer.name')}
                    </label>
                    <p className="mt-1 text-sm text-green-800 dark:text-green-200 font-mono">
                      {extractedData.name}
                    </p>
                  </div>
                )}

                {extractedData.surname && (
                  <div>
                    <label className="block text-sm font-medium text-green-700 dark:text-green-300">
                      {t('customer.surname')}
                    </label>
                    <p className="mt-1 text-sm text-green-800 dark:text-green-200 font-mono">
                      {extractedData.surname}
                    </p>
                  </div>
                )}

                {extractedData.passport_number && (
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-green-700 dark:text-green-300">
                      {t('customer.passportNumber')}
                    </label>
                    <p className="mt-1 text-sm text-green-800 dark:text-green-200 font-mono">
                      {extractedData.passport_number}
                    </p>
                  </div>
                )}

                {extractedData.nationality && (
                  <div>
                    <label className="block text-sm font-medium text-green-700 dark:text-green-300">
                      {t('passportScan.nationality')}
                    </label>
                    <p className="mt-1 text-sm text-green-800 dark:text-green-200">
                      {extractedData.nationality}
                    </p>
                  </div>
                )}

                {extractedData.date_of_birth && (
                  <div>
                    <label className="block text-sm font-medium text-green-700 dark:text-green-300">
                      {t('passportScan.dateOfBirth')}
                    </label>
                    <p className="mt-1 text-sm text-green-800 dark:text-green-200">
                      {extractedData.date_of_birth}
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-6 flex space-x-3">
                <button
                  onClick={useExtractedData}
                  className="flex-1 bg-green-600 hover:bg-green-700 text-white font-medium py-2 px-4 rounded-lg transition-colors"
                >
                  {t('passportScan.useData')}
                </button>
                <button
                  onClick={() => {
                    setExtractedData(null);
                    setError(null);
                  }}
                  className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                >
                  {t('passportScan.scanAgain')}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-gray-50 dark:bg-gray-700 rounded-b-lg">
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {t('passportScan.tips')}
          </p>
        </div>
      </div>
    </div>
  );
};

export default PassportScanModal; 