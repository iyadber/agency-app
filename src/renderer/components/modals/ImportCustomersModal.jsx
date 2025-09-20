import React, { useState, useRef } from 'react';
import { useTranslation } from 'react-i18next';

const ImportCustomersModal = ({ isOpen, onClose, onImportComplete }) => {
  const { t } = useTranslation();
  const [file, setFile] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [importFormat, setImportFormat] = useState('csv'); // 'csv' or 'xml'
  const fileInputRef = useRef(null);

  // Early return if modal is not open
  if (!isOpen) return null;

  // Handle file selection
  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    setFile(selectedFile);
    setError(null);
    setPreviewData(null);

    if (selectedFile) {
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          let parsedData;
          if (importFormat === 'csv') {
            parsedData = parseCSV(event.target.result);
          } else if (importFormat === 'xml') {
            parsedData = parseXML(event.target.result);
          }
          
          // Show preview of first few records (exclude image data from preview)
          const previewRecords = parsedData.slice(0, 5).map(record => {
            const { image_data, image_type, ...previewRecord } = record;
            return {
              ...previewRecord,
              has_image: image_data ? 'Yes' : 'No'
            };
          });
          
          setPreviewData({
            headers: Object.keys(previewRecords[0] || {}),
            records: previewRecords,
            totalRows: parsedData.length
          });
        } catch (err) {
          setError(importFormat === 'csv' ? t('customer.import.parseError') : t('customer.import.xmlParseError'));
          setPreviewData(null);
        }
      };
      reader.onerror = () => {
        setError(t('customer.import.fileReadError'));
      };
      reader.readAsText(selectedFile);
    }
  };

  // Handle format change
  const handleFormatChange = (format) => {
    setImportFormat(format);
    setFile(null);
    setPreviewData(null);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Parse CSV data
  const parseCSV = (csvText) => {
    // Split by line breaks
    const lines = csvText.split(/\r\n|\n|\r/).filter(line => line.trim() !== '');
    
    // Extract headers from first line
    const headers = lines[0].split(',').map(header => header.trim());
    
    // Parse data rows
    const data = [];
    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(',').map(value => value.trim());
      
      // Skip blank lines
      if (values.length !== headers.length) continue;
      
      const row = {};
      headers.forEach((header, index) => {
        row[header] = values[index];
      });
      
      // Map CSV columns to customer fields
      const customerRecord = {
        name: row.name || '',
        surname: row.surname || '',
        passport_number: row.passport_number || '',
        phone_number: row.phone_number || null,
        email: row.email || null
      };
      
      // Validate required fields
      if (!customerRecord.name || !customerRecord.surname || !customerRecord.passport_number) {
        continue;
      }
      
      data.push(customerRecord);
    }
    
    return data;
  };

  // Parse XML data (based on the provided XML structure)
  const parseXML = (xmlText) => {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml');
    
    if (xmlDoc.getElementsByTagName("parsererror").length > 0) {
      throw new Error('Invalid XML format');
    }
    
    const muatamirs = xmlDoc.getElementsByTagName('Muatamir');
    const data = [];
    
    for (let i = 0; i < muatamirs.length; i++) {
      const muatamir = muatamirs[i];
      
      try {
        // Extract customer data from XML structure
        const lastNameAr = muatamir.getElementsByTagName('LastNameAr')[0]?.textContent || '';
        const lastNameLt = muatamir.getElementsByTagName('LastNameLt')[0]?.textContent || '';
        const firstNameAr = muatamir.getElementsByTagName('FirstNameAr')[0]?.textContent || '';
        const firstNameLt = muatamir.getElementsByTagName('FirstNameLt')[0]?.textContent || '';
        const telephone = muatamir.getElementsByTagName('Telephone')[0]?.textContent || '';
        const mobile = muatamir.getElementsByTagName('Mobile')[0]?.textContent || '';
        const email = muatamir.getElementsByTagName('Email')[0]?.textContent || '';
        
        // Extract passport information
        const passportElement = muatamir.getElementsByTagName('Passport')[0];
        const passportNumber = passportElement?.getAttribute('PassportNumber') || '';
        
        // Use Arabic names if available, otherwise use Latin names
        const name = firstNameAr || firstNameLt || '';
        const surname = lastNameAr || lastNameLt || '';
        const phone_number = mobile || telephone || null;
        
        // Extract picture data
        const picturesElement = muatamir.getElementsByTagName('Pictures')[0];
        let pictureData = null;
        let pictureType = null;
        
        if (picturesElement) {
          const pictureElement = picturesElement.getElementsByTagName('Picture')[0];
          const pTypeElement = picturesElement.getElementsByTagName('PType')[0];
          
          if (pictureElement && pictureElement.textContent && pTypeElement) {
            pictureData = pictureElement.textContent.trim();
            pictureType = pTypeElement.textContent.trim().toLowerCase();
          }
        }
        
        const customerRecord = {
          name: name.trim(),
          surname: surname.trim(),
          passport_number: passportNumber.trim(),
          phone_number: phone_number ? phone_number.trim() : null,
          email: email ? email.trim() : null,
          image_data: pictureData,
          image_type: pictureType
        };
        
        // Validate required fields
        if (!customerRecord.name || !customerRecord.surname || !customerRecord.passport_number) {
          continue;
        }
        
        data.push(customerRecord);
      } catch (err) {
        console.warn('Error parsing muatamir record:', err);
        continue;
      }
    }
    
    return data;
  };

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!file || !previewData) {
      setError(t('customer.import.noFile'));
      return;
    }
    
    try {
      setIsSubmitting(true);
      setError(null);
      
      const reader = new FileReader();
      
      reader.onload = async (event) => {
        try {
          let parsedData;
          if (importFormat === 'csv') {
            parsedData = parseCSV(event.target.result);
          } else if (importFormat === 'xml') {
            parsedData = parseXML(event.target.result);
          }
          
          if (parsedData.length === 0) {
            setError(t('customer.import.noRecords'));
            setIsSubmitting(false);
            return;
          }
          
          const response = await window.api.customers.importCSV(parsedData); // Reuse existing API
          
          if (response.success) {
            onImportComplete(response.stats);
            onClose();
          } else {
            throw new Error(response.error || t('common.error'));
          }
        } catch (err) {
          console.error('Error importing customers:', err);
          setError(err.message || t('common.error'));
          setIsSubmitting(false);
        }
      };
      
      reader.onerror = () => {
        setError(t('customer.import.fileReadError'));
        setIsSubmitting(false);
      };
      
      reader.readAsText(file);
    } catch (err) {
      console.error('Error importing customers:', err);
      setError(err.message || t('common.error'));
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto" aria-labelledby="modal-title" role="dialog" aria-modal="true">
      {/* Backdrop */}
      <div className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity"></div>

      <div className="flex min-h-screen items-end justify-center px-4 pt-4 pb-20 text-center sm:block sm:p-0">
        {/* Modal panel */}
        <div className="relative inline-block transform overflow-hidden rounded-lg bg-white dark:bg-gray-800 text-left align-bottom shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-2xl sm:align-middle">
          <div className="bg-white dark:bg-gray-800 px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
            <div className="sm:flex sm:items-start">
              <div className="mt-3 text-center sm:mt-0 sm:ml-4 sm:text-left w-full">
                <h3 className="text-lg font-medium leading-6 text-gray-900 dark:text-white" id="modal-title">
                  {t('customer.import.title')}
                </h3>
                <div className="mt-4 w-full">
                  {/* Format selector */}
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      {t('customer.import.formatLabel')}
                    </label>
                    <div className="flex space-x-4">
                      <label className="flex items-center">
                        <input
                          type="radio"
                          name="format"
                          value="csv"
                          checked={importFormat === 'csv'}
                          onChange={() => handleFormatChange('csv')}
                          className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300"
                        />
                        <span className="ml-2 text-sm text-gray-700 dark:text-gray-300">{t('customer.import.csvFormat')}</span>
                      </label>
                      <label className="flex items-center">
                        <input
                          type="radio"
                          name="format"
                          value="xml"
                          checked={importFormat === 'xml'}
                          onChange={() => handleFormatChange('xml')}
                          className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300"
                        />
                        <span className="ml-2 text-sm text-gray-700 dark:text-gray-300">{t('customer.import.xmlFormat')}</span>
                      </label>
                    </div>
                  </div>

                  {/* Error message */}
                  {error && (
                    <div className="mb-4 rounded-md bg-red-50 dark:bg-red-900 p-4">
                      <div className="flex">
                        <div className="flex-shrink-0">
                          <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z" clipRule="evenodd" />
                          </svg>
                        </div>
                        <div className="ml-3">
                          <p className="text-sm text-red-700 dark:text-red-200">{error}</p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Import form */}
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                      <label htmlFor="file-upload" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        {t('customer.import.selectFile')}
                      </label>
                      <div className="flex items-center justify-center w-full">
                        <label htmlFor="file-upload" className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-lg cursor-pointer bg-gray-50 dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600 border-gray-300 dark:border-gray-500">
                          <div className="flex flex-col items-center justify-center pt-5 pb-6">
                            <svg aria-hidden="true" className="w-10 h-10 mb-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"></path>
                            </svg>
                            <p className="mb-2 text-sm text-gray-500 dark:text-gray-400">
                              <span className="font-semibold">{t('customer.import.clickToUpload')}</span>
                            </p>
                            <p className="text-xs text-gray-500 dark:text-gray-400">
                              {importFormat === 'csv' ? t('customer.import.csvOnly') : t('customer.import.xmlOnly')}
                            </p>
                          </div>
                          <input 
                            id="file-upload" 
                            type="file" 
                            accept={importFormat === 'csv' ? '.csv' : '.xml'}
                            className="hidden" 
                            ref={fileInputRef}
                            onChange={handleFileChange}
                          />
                        </label>
                      </div>
                      {file && (
                        <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                          {t('customer.import.selectedFile')}: {file.name}
                        </p>
                      )}
                    </div>

                    {/* Preview data */}
                    {previewData && (
                      <div className="mt-4">
                        <h4 className="font-medium text-gray-700 dark:text-gray-300 mb-2">
                          {t('customer.import.preview')}
                        </h4>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">
                          {t('customer.import.totalRecords')}: {previewData.totalRows}
                        </p>
                        <div className="max-h-60 overflow-auto">
                          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700 border border-gray-200 dark:border-gray-700">
                            <thead className="bg-gray-50 dark:bg-gray-700">
                              <tr>
                                {previewData.headers.map((header) => (
                                  <th
                                    key={header}
                                    className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider"
                                  >
                                    {header}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                              {previewData.records.map((record, index) => (
                                <tr key={index} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                                  {previewData.headers.map((header) => (
                                    <td
                                      key={`${index}-${header}`}
                                      className="px-3 py-2 whitespace-nowrap text-xs text-gray-900 dark:text-white"
                                    >
                                      {record[header] || '-'}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          {previewData.totalRows > previewData.records.length && (
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 text-center">
                              {t('customer.import.moreRecords', { count: previewData.totalRows - previewData.records.length })}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                    
                    {/* Format guide */}
                    <div className="mt-4">
                      <h4 className="font-medium text-gray-700 dark:text-gray-300 mb-2">
                        {importFormat === 'csv' ? t('customer.import.formatGuide') : t('customer.import.xmlFormatGuide')}
                      </h4>
                      <div className="bg-gray-50 dark:bg-gray-700 p-3 rounded-md text-xs">
                        {importFormat === 'csv' ? (
                          <pre className="whitespace-pre-wrap text-gray-700 dark:text-gray-300">
                            name,surname,passport_number,phone_number,email<br />
                            John,Doe,AB123456,+1234567890,john@example.com<br />
                            Jane,Smith,CD789012,+0987654321,jane@example.com
                          </pre>
                        ) : (
                          <pre className="whitespace-pre-wrap text-gray-700 dark:text-gray-300 text-xs">
{`<?xml version="1.0" encoding="utf-8"?>
<Muatamirs>
  <Muatamir>
    <LastNameAr>قصير</LastNameAr>
    <LastNameLt>GUESSIEIR</LastNameLt>
    <FirstNameAr>مسعودة</FirstNameAr>
    <FirstNameLt>MESSAOUDA</FirstNameLt>
    <Mobile>123456789</Mobile>
    <Email>email@example.com</Email>
    <Passport PassportNumber="302811842">
      ...
    </Passport>
    <Pictures>
      <Picture>/9j/4AAQSkZJRgABAQAAAQABAAD/...</Picture>
      <PType>Jpg</PType>
    </Pictures>
  </Muatamir>
</Muatamirs>`}
                          </pre>
                        )}
                      </div>
                                              <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                          {importFormat === 'csv' 
                            ? `${t('customer.import.requiredFields')}: name, surname, passport_number`
                            : 'Required: FirstName (Arabic/Latin), LastName (Arabic/Latin), PassportNumber. Optional: Picture (base64), Mobile/Telephone, Email'
                          }
                        </p>
                    </div>

                    {/* Form buttons */}
                    <div className="flex justify-end space-x-3 mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                      <button
                        type="button"
                        className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md shadow-sm hover:bg-gray-50 dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600 dark:hover:bg-gray-600"
                        onClick={onClose}
                        disabled={isSubmitting}
                      >
                        {t('common.cancel')}
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md shadow-sm hover:bg-blue-700 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                        disabled={!file || !previewData || isSubmitting}
                      >
                        {isSubmitting ? t('common.importing') : t('customer.import.importButton')}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ImportCustomersModal; 