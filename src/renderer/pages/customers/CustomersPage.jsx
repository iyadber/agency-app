import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import CustomerModal from '../../components/modals/CustomerModal';
import CustomerDetailsModal from '../../components/modals/CustomerDetailsModal';
import ImportCustomersModal from '../../components/modals/ImportCustomersModal';
import ImportResultModal from '../../components/modals/ImportResultModal';
import { useNotification } from '../../contexts/NotificationContext';
import { useModal } from '../../contexts/ModalContext';

const CustomersPage = () => {
  const { t } = useTranslation();
  const { success, error: showError } = useNotification();
  const { openModal, closeModal } = useModal();
  const [customers, setCustomers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isResultModalOpen, setIsResultModalOpen] = useState(false);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [importStats, setImportStats] = useState(null);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [selectedCustomerId, setSelectedCustomerId] = useState(null);
  const [error, setError] = useState(null);
  const [customerDeletionStatus, setCustomerDeletionStatus] = useState({});

  // Fetch customers on component mount
  useEffect(() => {
    fetchCustomers();
  }, []);

  // Fetch customers from the database
  const fetchCustomers = async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      const response = await window.api.customers.getAll();
      
      if (response.success) {
        const customersData = response.data || [];
        setCustomers(customersData);
        
        // Check deletion status for each customer
        const deletionStatus = {};
        await Promise.all(
          customersData.map(async (customer) => {
            try {
              const canDeleteResponse = await window.api.customers.canDelete(customer.id);
              if (canDeleteResponse.success) {
                deletionStatus[customer.id] = {
                  canDelete: canDeleteResponse.data.canDelete,
                  reservationCount: canDeleteResponse.data.reservationCount
                };
              } else {
                deletionStatus[customer.id] = { canDelete: true, reservationCount: 0 };
              }
            } catch (err) {
              console.error(`Error checking deletion status for customer ${customer.id}:`, err);
              deletionStatus[customer.id] = { canDelete: true, reservationCount: 0 };
            }
          })
        );
        setCustomerDeletionStatus(deletionStatus);
      } else {
        setError(response.error || t('common.error'));
        showError(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error fetching customers:', err);
      setError(err.message || t('common.error'));
      showError(err.message || t('common.error'));
    } finally {
      setIsLoading(false);
    }
  };

  // Open modal for creating a new customer
  const handleAddCustomer = () => {
    setSelectedCustomer(null);
    setIsModalOpen(true);
    openModal();
  };

  // Open modal for editing an existing customer
  const handleEditCustomer = (customer) => {
    setSelectedCustomer(customer);
    setIsModalOpen(true);
    openModal();
  };

  // Open modal for viewing customer details
  const handleViewCustomerDetails = (customerId) => {
    setSelectedCustomerId(customerId);
    setIsDetailsModalOpen(true);
    openModal();
  };

  // Save customer (create or update)
  const handleSaveCustomer = async (formData) => {
    try {
      if (selectedCustomer) {
        // Update existing customer
        const response = await window.api.customers.update(selectedCustomer.id, formData);
        if (response.success) {
          // Update the customer in the local state
          setCustomers(customers.map(c => c.id === selectedCustomer.id ? response.data : c));
          success(t('customer.updateSuccess'));
        } else {
          throw new Error(response.error || t('common.error'));
        }
      } else {
        // Create new customer
        const response = await window.api.customers.create(formData);
        if (response.success) {
          // Add the new customer to the local state
          setCustomers([response.data, ...customers]);
          // Initialize deletion status for new customer
          setCustomerDeletionStatus(prev => ({
            ...prev,
            [response.data.id]: { canDelete: true, reservationCount: 0 }
          }));
          success(t('customer.createSuccess'));
        } else {
          throw new Error(response.error || t('common.error'));
        }
      }
    } catch (err) {
      console.error('Error saving customer:', err);
      showError(err.message || t('common.error'));
      throw err; // Re-throw for the modal to handle
    }
  };

  // Delete customer
  const handleDeleteCustomer = async (id) => {
    // Check if customer can be deleted before showing confirmation
    const deletionStatus = customerDeletionStatus[id];
    if (deletionStatus && !deletionStatus.canDelete) {
      showError(t('customer.deleteError'));
      return;
    }

    if (window.confirm(t('customer.deleteConfirm'))) {
      try {
        setError(null);
        
        const response = await window.api.customers.delete(id);
        
        if (response.success) {
          // Remove customer from local state
          setCustomers(customers.filter(c => c.id !== id));
          // Remove from deletion status tracking
          const newDeletionStatus = { ...customerDeletionStatus };
          delete newDeletionStatus[id];
          setCustomerDeletionStatus(newDeletionStatus);
          success(t('customer.deleteSuccess'));
        } else {
          // Check if it's the specific error about reservations/payments
          const errorMessage = response.error === 'CUSTOMER_HAS_RESERVATIONS'
            ? t('customer.deleteError')
            : response.error || t('common.error');
          
          setError(errorMessage);
          showError(errorMessage);
        }
      } catch (err) {
        console.error('Error deleting customer:', err);
        setError(err.message || t('common.error'));
        showError(err.message || t('common.error'));
      }
    }
  };

  // Handle import completion
  const handleImportComplete = (stats) => {
    setImportStats(stats);
    setIsImportModalOpen(false);
    setIsResultModalOpen(true);
    openModal();
    fetchCustomers(); // Refresh the customers list
  };

  // Handle CSV export
  const handleExportCSV = async () => {
    try {
      setError(null);
      
      const response = await window.api.customers.exportCSV();
      
      if (response.success) {
        // Convert customers data to CSV
        const csvContent = exportToCSV(response.data);
        
        // Create downloadable link
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', `customers_export_${new Date().toISOString().slice(0, 10)}.csv`);
        document.body.appendChild(link);
        
        // Trigger download
        link.click();
        
        // Clean up
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        
        success(t('customer.export.success'));
      } else {
        throw new Error(response.error || t('common.error'));
      }
    } catch (err) {
      console.error('Error exporting customers:', err);
      setError(err.message || t('common.error'));
      showError(err.message || t('common.error'));
    }
  };

  // Convert customers data to CSV format
  const exportToCSV = (data) => {
    if (!data || !data.length) return '';
    
    // CSV headers
    const headers = ['name', 'surname', 'passport_number', 'phone_number', 'email'];
    
    // Create CSV content
    let csvContent = headers.join(',') + '\n';
    
    // Add data rows
    data.forEach(customer => {
      const row = [
        customer.name || '',
        customer.surname || '',
        customer.passport_number || '',
        customer.phone_number || '',
        customer.email || ''
      ].map(field => `"${String(field).replace(/"/g, '""')}"`); // Escape quotes properly
      
      csvContent += row.join(',') + '\n';
    });
    
    return csvContent;
  };

  // Filter customers based on search term
  const filteredCustomers = customers.filter(customer => {
    const searchTermLower = searchTerm.toLowerCase();
    return (
      customer.name.toLowerCase().includes(searchTermLower) ||
      customer.surname.toLowerCase().includes(searchTermLower) ||
      customer.passport_number.toLowerCase().includes(searchTermLower) ||
      (customer.phone_number && customer.phone_number.toLowerCase().includes(searchTermLower)) ||
      (customer.email && customer.email.toLowerCase().includes(searchTermLower))
    );
  });

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page header with gradient background */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 bg-gradient-to-r from-blue-500 to-purple-600 text-white p-4 sm:p-6 rounded-xl shadow-lg">
        <div>
          <h1 className="text-2xl font-bold mb-1">
            {t('nav.customers')}
          </h1>
          <p className="text-blue-100">
            {t('customer.totalCount')}: <span className="font-semibold">{customers.length}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2 mt-4 sm:mt-0 w-full sm:w-auto">
          <button 
            onClick={handleAddCustomer}
            className="flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 text-white py-2 px-4 rounded-md focus:outline-none focus:ring-2 focus:ring-white/50 focus:ring-offset-1 focus:ring-offset-blue-600 transition-all duration-200 flex-1 sm:flex-none"
            aria-label={t('customer.addNew')}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
            {t('customer.addNew')}
          </button>
          <button 
            onClick={() => {
              setIsImportModalOpen(true);
              openModal();
            }}
            className="flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 text-white py-2 px-4 rounded-md focus:outline-none focus:ring-2 focus:ring-white/50 focus:ring-offset-1 focus:ring-offset-blue-600 transition-all duration-200 flex-1 sm:flex-none"
            aria-label={t('customer.import.importButton')}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10" />
            </svg>
            {t('customer.import.importButton')}
          </button>
          <button
            onClick={handleExportCSV}
            className="flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 text-white py-2 px-4 rounded-md focus:outline-none focus:ring-2 focus:ring-white/50 focus:ring-offset-1 focus:ring-offset-blue-600 transition-all duration-200 flex-1 sm:flex-none"
            aria-label={t('customer.export.exportButton')}
            disabled={customers.length === 0}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            {t('customer.export.exportButton')}
          </button>
        </div>
      </div>

      {/* Error message */}
      {error && (
        <div className="rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900 p-4 animate-fade-in">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.293 1.293a.75.75 0 101.06 1.06L10 11.06l1.293 1.293a.75.75 0 101.06-1.06L11.06 10l1.293-1.293a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm text-red-700 dark:text-red-200">{error}</p>
            </div>
          </div>
        </div>
      )}

      {/* Search and filter */}
      <div className="bg-white dark:bg-gray-800 rounded-lg p-4 shadow-md">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-grow relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center">
              <svg className="h-5 w-5 text-gray-400 dark:text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <input
              type="text"
              placeholder={t('common.search')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500 transition-all duration-200"
              aria-label={t('common.search')}
            />
          </div>
          <div className="md:w-auto flex items-center">
            <span className="text-gray-500 dark:text-gray-400 text-sm">
              {filteredCustomers.length} {filteredCustomers.length === 1 ? t('customer.result') : t('customer.results')}
            </span>
          </div>
        </div>
      </div>

      {/* Customers table with responsive design */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md overflow-hidden">
        <div className="overflow-x-auto hidden md:block">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  {t('customer.imagePath')}
                </th>
                <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  {t('customer.name')}
                </th>
                <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  {t('customer.surname')}
                </th>
                <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  {t('customer.passportNumber')}
                </th>
                <th className="hidden lg:table-cell px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  {t('customer.phoneNumber')}
                </th>
                <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  {t('common.actions')}
                </th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
              {isLoading ? (
                <tr>
                  <td colSpan="6" className="px-6 py-12 text-center">
                    <div className="flex flex-col items-center justify-center">
                      <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-500 mb-3"></div>
                      <p className="text-sm text-gray-500 dark:text-gray-400">{t('common.loading')}</p>
                    </div>
                  </td>
                </tr>
              ) : filteredCustomers.length > 0 ? (
                filteredCustomers.map(customer => (
                  <tr key={customer.id} className="hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors duration-150">
                    <td className="px-4 sm:px-6 py-4 whitespace-nowrap">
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
                    <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                      {customer.name}
                    </td>
                    <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-sm text-gray-700 dark:text-gray-200">
                      {customer.surname}
                    </td>
                    <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-sm text-gray-700 dark:text-gray-200">
                      {customer.passport_number}
                    </td>
                    <td className="hidden lg:table-cell px-4 sm:px-6 py-4 whitespace-nowrap text-sm text-gray-700 dark:text-gray-200">
                      {customer.phone_number || '-'}
                    </td>
                    <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex flex-wrap gap-2">
                        <button 
                          className="inline-flex items-center px-2.5 py-1.5 border border-transparent text-xs font-medium rounded text-indigo-700 bg-indigo-100 hover:bg-indigo-200 dark:text-indigo-100 dark:bg-indigo-900/50 dark:hover:bg-indigo-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-all duration-200"
                          onClick={() => handleViewCustomerDetails(customer.id)}
                        >
                          {t('common.view')}
                        </button>
                        <button 
                          className="inline-flex items-center px-2.5 py-1.5 border border-transparent text-xs font-medium rounded text-blue-700 bg-blue-100 hover:bg-blue-200 dark:text-blue-100 dark:bg-blue-900/50 dark:hover:bg-blue-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-all duration-200"
                          onClick={() => handleEditCustomer(customer)}
                        >
                          {t('common.update')}
                        </button>
                        <button 
                          className={`inline-flex items-center px-2.5 py-1.5 border border-transparent text-xs font-medium rounded transition-all duration-200 ${
                            customerDeletionStatus[customer.id]?.canDelete === false
                              ? 'text-gray-400 bg-gray-100 cursor-not-allowed dark:text-gray-500 dark:bg-gray-800'
                              : 'text-red-700 bg-red-100 hover:bg-red-200 dark:text-red-100 dark:bg-red-900/50 dark:hover:bg-red-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500'
                          }`}
                          onClick={() => handleDeleteCustomer(customer.id)}
                          disabled={customerDeletionStatus[customer.id]?.canDelete === false}
                          title={customerDeletionStatus[customer.id]?.canDelete === false 
                            ? `${t('customer.deleteError')} (${customerDeletionStatus[customer.id]?.reservationCount} ${t('reservation.total').toLowerCase()})`
                            : t('customer.deleteCustomer')
                          }
                        >
                          {t('common.delete')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="px-6 py-12 text-center">
                    <div className="flex flex-col items-center justify-center">
                      <svg className="h-12 w-12 text-gray-400 dark:text-gray-500 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                      </svg>
                      <p className="text-gray-500 dark:text-gray-400 font-medium">
                        {searchTerm ? t('common.noSearchResults') : t('common.noData')}
                      </p>
                      {searchTerm && (
                        <button 
                          className="mt-3 inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-md text-blue-700 bg-blue-100 hover:bg-blue-200 dark:text-blue-100 dark:bg-blue-900/50 dark:hover:bg-blue-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                          onClick={() => setSearchTerm('')}
                        >
                          {t('common.clearSearch')}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        
        {/* Mobile view for customers - cards instead of table rows */}
        <div className="md:hidden space-y-4 px-4 pb-4">
          {isLoading ? (
            <div className="py-12 flex flex-col items-center justify-center">
              <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-500 mb-3"></div>
              <p className="text-sm text-gray-500 dark:text-gray-400">{t('common.loading')}</p>
            </div>
          ) : filteredCustomers.length > 0 ? (
            filteredCustomers.map(customer => (
              <div key={customer.id} className="bg-white dark:bg-gray-700 rounded-lg shadow-sm p-4 border border-gray-200 dark:border-gray-600">
                <div className="flex justify-between items-start mb-3">
                  <div className="flex items-start space-x-3">
                    <div className="w-12 h-12 rounded-full overflow-hidden bg-gray-100 dark:bg-gray-800 border border-gray-300 dark:border-gray-600 flex-shrink-0">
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
                    <div>
                      <h3 className="font-medium text-gray-900 dark:text-white">
                        {customer.name} {customer.surname}
                      </h3>
                      <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                        {t('customer.passportNumber')}: {customer.passport_number}
                      </p>
                      {customer.phone_number && (
                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                          {t('customer.phoneNumber')}: {customer.phone_number}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button 
                    className="inline-flex items-center px-2.5 py-1.5 border border-transparent text-xs font-medium rounded text-indigo-700 bg-indigo-100 hover:bg-indigo-200 dark:text-indigo-100 dark:bg-indigo-900/50 dark:hover:bg-indigo-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-all duration-200"
                    onClick={() => handleViewCustomerDetails(customer.id)}
                  >
                    {t('common.view')}
                  </button>
                  <button 
                    className="inline-flex items-center px-2.5 py-1.5 border border-transparent text-xs font-medium rounded text-blue-700 bg-blue-100 hover:bg-blue-200 dark:text-blue-100 dark:bg-blue-900/50 dark:hover:bg-blue-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-all duration-200"
                    onClick={() => handleEditCustomer(customer)}
                  >
                    {t('common.update')}
                  </button>
                  <button 
                    className={`inline-flex items-center px-2.5 py-1.5 border border-transparent text-xs font-medium rounded transition-all duration-200 ${
                      customerDeletionStatus[customer.id]?.canDelete === false
                        ? 'text-gray-400 bg-gray-100 cursor-not-allowed dark:text-gray-500 dark:bg-gray-800'
                        : 'text-red-700 bg-red-100 hover:bg-red-200 dark:text-red-100 dark:bg-red-900/50 dark:hover:bg-red-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500'
                    }`}
                    onClick={() => handleDeleteCustomer(customer.id)}
                    disabled={customerDeletionStatus[customer.id]?.canDelete === false}
                    title={customerDeletionStatus[customer.id]?.canDelete === false 
                      ? `${t('customer.deleteError')} (${customerDeletionStatus[customer.id]?.reservationCount} ${t('reservation.total').toLowerCase()})`
                      : t('customer.deleteCustomer')
                    }
                  >
                    {t('common.delete')}
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="py-12 flex flex-col items-center justify-center">
              <svg className="h-12 w-12 text-gray-400 dark:text-gray-500 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
              </svg>
              <p className="text-gray-500 dark:text-gray-400 font-medium">
                {searchTerm ? t('common.noSearchResults') : t('common.noData')}
              </p>
              {searchTerm && (
                <button 
                  className="mt-3 inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-md text-blue-700 bg-blue-100 hover:bg-blue-200 dark:text-blue-100 dark:bg-blue-900/50 dark:hover:bg-blue-800/60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                  onClick={() => setSearchTerm('')}
                >
                  {t('common.clearSearch')}
                </button>
              )}
            </div>
          )}
        </div>
        
        {/* Pagination - simplified version without actual pagination logic for now */}
        {filteredCustomers.length > 0 && (
          <div className="px-4 py-3 flex items-center justify-between border-t border-gray-200 dark:border-gray-700 sm:px-6">
            <div className="flex-1 flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-700 dark:text-gray-300">
                  {t('common.showing')} <span className="font-medium">{filteredCustomers.length}</span> {t('common.results')}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Customer modal */}
      <CustomerModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          closeModal();
        }}
        customer={selectedCustomer}
        onSave={handleSaveCustomer}
      />
      
      {/* Customer details modal */}
      <CustomerDetailsModal
        isOpen={isDetailsModalOpen}
        onClose={() => {
          setIsDetailsModalOpen(false);
          closeModal();
        }}
        customerId={selectedCustomerId}
      />
      
      {/* Import modal */}
      <ImportCustomersModal
        isOpen={isImportModalOpen}
        onClose={() => {
          setIsImportModalOpen(false);
          closeModal();
        }}
        onImportComplete={handleImportComplete}
      />
      
      {/* Import result modal */}
      <ImportResultModal
        isOpen={isResultModalOpen}
        onClose={() => {
          setIsResultModalOpen(false);
          closeModal();
        }}
        stats={importStats}
      />
    </div>
  );
};

export default CustomersPage;
