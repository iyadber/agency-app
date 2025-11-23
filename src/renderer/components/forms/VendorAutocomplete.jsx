import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

const VendorAutocomplete = ({ 
  value, 
  onChange, 
  disabled = false, 
  className = '',
  placeholder = '',
  name = 'vendor_supplier'
}) => {
  const { t } = useTranslation();
  const [vendors, setVendors] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [filteredVendors, setFilteredVendors] = useState([]);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  // Fetch vendors on component mount
  useEffect(() => {
    const fetchVendors = async () => {
      setIsLoading(true);
      try {
        const result = await window.api.costs.getVendors();
        if (result.success) {
          setVendors(result.data || []);
        } else {
          console.error('Failed to fetch vendors:', result.error);
        }
      } catch (error) {
        console.error('Error fetching vendors:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchVendors();
  }, []);

  // Filter vendors based on input value
  useEffect(() => {
    if (!value || value.trim() === '') {
      setFilteredVendors(vendors);
    } else {
      const filtered = vendors.filter(vendor =>
        vendor.toLowerCase().includes(value.toLowerCase())
      );
      setFilteredVendors(filtered);
    }
    setSelectedIndex(-1);
  }, [value, vendors]);

  const handleInputChange = (e) => {
    const newValue = e.target.value;
    onChange(e);
    setIsOpen(true);
  };

  const handleVendorSelect = (vendor) => {
    const event = {
      target: {
        name: name,
        value: vendor
      }
    };
    onChange(event);
    setIsOpen(false);
    setSelectedIndex(-1);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e) => {
    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter') {
        setIsOpen(true);
        return;
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedIndex(prev => 
          prev < filteredVendors.length - 1 ? prev + 1 : 0
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex(prev => 
          prev > 0 ? prev - 1 : filteredVendors.length - 1
        );
        break;
      case 'Enter':
        e.preventDefault();
        if (selectedIndex >= 0 && selectedIndex < filteredVendors.length) {
          handleVendorSelect(filteredVendors[selectedIndex]);
        } else if (filteredVendors.length === 1) {
          handleVendorSelect(filteredVendors[0]);
        }
        break;
      case 'Escape':
        setIsOpen(false);
        setSelectedIndex(-1);
        break;
      case 'Tab':
        setIsOpen(false);
        break;
    }
  };

  const handleFocus = () => {
    setIsOpen(true);
  };

  const handleBlur = (e) => {
    // Delay closing to allow for click events on dropdown items
    setTimeout(() => {
      if (!listRef.current?.contains(document.activeElement)) {
        setIsOpen(false);
      }
    }, 150);
  };

  // Scroll selected item into view
  useEffect(() => {
    if (selectedIndex >= 0 && listRef.current) {
      const selectedElement = listRef.current.children[selectedIndex];
      if (selectedElement) {
        selectedElement.scrollIntoView({
          block: 'nearest',
          behavior: 'smooth'
        });
      }
    }
  }, [selectedIndex]);

  return (
    <div className="relative">
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          name={name}
          value={value}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={handleFocus}
          onBlur={handleBlur}
          disabled={disabled}
          placeholder={placeholder || t('costs.modal.vendorSupplierPlaceholder')}
          className={`w-full px-2 py-1 pr-8 text-sm border border-gray-300 dark:border-gray-600 rounded-md focus:ring-1 focus:ring-primary-500 focus:border-transparent dark:bg-gray-700 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 ${
            disabled ? 'opacity-70 cursor-not-allowed' : ''
          } ${className}`}
          autoComplete="off"
        />
        
        {/* Dropdown indicator */}
        <div className="absolute inset-y-0 right-0 flex items-center pr-2 pointer-events-none">
          {isLoading ? (
            <svg className="animate-spin h-4 w-4 text-gray-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
          ) : (
            <svg
              className={`h-4 w-4 text-gray-400 transition-transform duration-200 ${
                isOpen ? 'transform rotate-180' : ''
              }`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          )}
        </div>
      </div>

      {/* Dropdown menu */}
      {isOpen && !disabled && (
        <div className="absolute z-50 w-full mt-1 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md shadow-lg max-h-60 overflow-auto">
          <ul ref={listRef} className="py-1">
            {filteredVendors.length > 0 ? (
              filteredVendors.map((vendor, index) => (
                <li
                  key={index}
                  className={`px-3 py-2 text-sm cursor-pointer transition-colors duration-150 ${
                    index === selectedIndex
                      ? 'bg-primary-500 text-white'
                      : 'text-gray-900 dark:text-white hover:bg-gray-100 dark:hover:bg-gray-700'
                  }`}
                  onMouseDown={(e) => e.preventDefault()} // Prevent blur
                  onClick={() => handleVendorSelect(vendor)}
                  onMouseEnter={() => setSelectedIndex(index)}
                >
                  <div className="flex items-center">
                    <svg className="h-4 w-4 mr-2 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                    </svg>
                    <span className="truncate">{vendor}</span>
                  </div>
                </li>
              ))
            ) : value && value.trim() !== '' ? (
              <li className="px-3 py-2 text-sm text-gray-500 dark:text-gray-400">
                <div className="flex items-center">
                  <svg className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                  </svg>
                  {t('costs.modal.addNewVendor', { vendor: value })}
                </div>
              </li>
            ) : (
              <li className="px-3 py-2 text-sm text-gray-500 dark:text-gray-400">
                {vendors.length > 0 
                  ? t('costs.modal.typeToSearch')
                  : t('costs.modal.noVendorsFound')
                }
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
};

export default VendorAutocomplete; 