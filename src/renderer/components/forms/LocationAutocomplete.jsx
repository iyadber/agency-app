import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

const LocationAutocomplete = ({ 
  value, 
  onChange, 
  disabled = false, 
  className = '',
  placeholder = '',
  name = 'location',
  required = false,
  error = null
}) => {
  const { t } = useTranslation();
  const [locations, setLocations] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [filteredLocations, setFilteredLocations] = useState([]);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  // Fetch locations on component mount
  useEffect(() => {
    const fetchLocations = async () => {
      setIsLoading(true);
      try {
        const result = await window.api.trips.getLocations();
        if (result.success) {
          setLocations(result.data || []);
        } else {
          console.error('Failed to fetch locations:', result.error);
        }
      } catch (error) {
        console.error('Error fetching locations:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchLocations();
  }, []);

  // Filter locations based on input value
  useEffect(() => {
    if (!value || value.trim() === '') {
      setFilteredLocations(locations);
    } else {
      const filtered = locations.filter(location =>
        location.toLowerCase().includes(value.toLowerCase())
      );
      setFilteredLocations(filtered);
    }
    setSelectedIndex(-1);
  }, [value, locations]);

  const handleInputChange = (e) => {
    const newValue = e.target.value;
    onChange(e);
    setIsOpen(true);
  };

  const handleLocationSelect = (location) => {
    const event = {
      target: {
        name: name,
        value: location
      }
    };
    onChange(event);
    setIsOpen(false);
    setSelectedIndex(-1);
    // Small delay to ensure the value is set before focusing
    setTimeout(() => {
      inputRef.current?.focus();
    }, 0);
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
          prev < filteredLocations.length - 1 ? prev + 1 : 0
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex(prev => 
          prev > 0 ? prev - 1 : filteredLocations.length - 1
        );
        break;
      case 'Enter':
        e.preventDefault();
        if (selectedIndex >= 0 && selectedIndex < filteredLocations.length) {
          handleLocationSelect(filteredLocations[selectedIndex]);
        } else if (filteredLocations.length === 1) {
          handleLocationSelect(filteredLocations[0]);
        }
        break;
      case 'Escape':
        setIsOpen(false);
        setSelectedIndex(-1);
        break;
    }
  };

  // Scroll to selected item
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

  const handleFocus = () => {
    setIsOpen(true);
  };

  const handleBlur = (e) => {
    // Delay hiding to allow for clicks on dropdown items
    setTimeout(() => {
      setIsOpen(false);
      setSelectedIndex(-1);
    }, 200);
  };

  const showNewLocationOption = value && 
    value.trim() !== '' && 
    !locations.some(location => location.toLowerCase() === value.toLowerCase());

  const hasResults = filteredLocations.length > 0 || showNewLocationOption;

  return (
    <div className={`relative ${className}`}>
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
          placeholder={placeholder || t('trip.locationPlaceholder')}
          disabled={disabled}
          className={`
            w-full px-4 py-2.5 pr-10
            bg-white dark:bg-gray-800 
            border ${error ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'} 
            rounded-lg
            shadow-sm
            placeholder-gray-400
            focus:outline-none
            focus:ring-2
            focus:ring-primary-500/50
            focus:border-primary-500
            dark:text-white
            dark:focus:ring-primary-500/30
            transition-all duration-200
            ${disabled ? 'opacity-70 cursor-not-allowed' : ''}
          `}
        />
        
        {/* Location icon */}
        <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
          <svg className="h-5 w-5 text-gray-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
          </svg>
        </div>
      </div>

      {error && (
        <p className="mt-1 text-sm text-red-500 flex items-center">
          <svg className="w-3.5 h-3.5 mr-1 inline" fill="currentColor" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2h2a1 1 0 000-2H9z" clipRule="evenodd" />
          </svg>
          {error}
        </p>
      )}

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-600 max-h-60 overflow-auto">
          {isLoading && (
            <div className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400 text-center">
              <div className="flex items-center justify-center">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary-500 mr-2"></div>
                {t('common.loading')}...
              </div>
            </div>
          )}

          {!isLoading && !hasResults && (
            <div className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400 text-center">
              {value ? t('trip.noLocationsFound') : t('trip.typeToSearch')}
            </div>
          )}

          {!isLoading && hasResults && (
            <ul ref={listRef} className="py-1">
              {filteredLocations.map((location, index) => (
                <li key={location}>
                  <button
                    type="button"
                    className={`w-full text-left px-4 py-3 text-sm transition-colors duration-150 ${
                      index === selectedIndex
                        ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-300'
                        : 'hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-900 dark:text-gray-100'
                    }`}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleLocationSelect(location);
                    }}
                    onMouseEnter={() => setSelectedIndex(index)}
                  >
                    <div className="flex items-center">
                      <svg className="h-4 w-4 text-gray-400 mr-3" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
                      </svg>
                      {location}
                    </div>
                  </button>
                </li>
              ))}

              {/* Show "Add new location" option when typing something new */}
              {showNewLocationOption && (
                <li>
                  <button
                    type="button"
                    className={`w-full text-left px-4 py-3 text-sm border-t border-gray-100 dark:border-gray-700 transition-colors duration-150 ${
                      selectedIndex === filteredLocations.length
                        ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-300'
                        : 'hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-900 dark:text-gray-100'
                    }`}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleLocationSelect(value);
                    }}
                    onMouseEnter={() => setSelectedIndex(filteredLocations.length)}
                  >
                    <div className="flex items-center">
                      <svg className="h-4 w-4 text-green-500 mr-3" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
                      </svg>
                      <span className="text-green-600 dark:text-green-400 font-medium">
                        {t('trip.addNewLocation', { location: value })}
                      </span>
                    </div>
                  </button>
                </li>
              )}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};

export default LocationAutocomplete; 