import React, { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { getHijriYearOptions, getCurrentHijriYear, hijriToGregorian } from '../../utils/hijriYear';

const SeasonSelector = ({ 
  value, 
  onChange, 
  placeholder, 
  disabled = false, 
  showAllOption = true,
  className = '',
  error = null 
}) => {
  const { t, i18n } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [isRTL, setIsRTL] = useState(false);
  const dropdownRef = useRef(null);
  const inputRef = useRef(null);

  // Check if current language is RTL
  useEffect(() => {
    setIsRTL(i18n.language === 'ar');
  }, [i18n.language]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
        setSearchTerm('');
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Get Hijri year options
  const hijriOptions = getHijriYearOptions();
  const currentYear = getCurrentHijriYear();

  // Create options array
  const options = [
    ...(showAllOption ? [{ value: 'all', label: t('common.all') }] : []),
    ...hijriOptions
  ];

  // Filter options based on search term
  const filteredOptions = options.filter(option =>
    option.label.toLowerCase().includes(searchTerm.toLowerCase()) ||
    option.value.toString().includes(searchTerm)
  );

  // Get selected option display
  const getSelectedDisplay = () => {
    if (!value) return placeholder || t('trip.seasonPlaceholder');
    
    const selected = options.find(opt => opt.value === value);
    if (!selected) return placeholder || t('trip.seasonPlaceholder');
    
    if (selected.value === 'all') return selected.label;
    
    // Add current year indicator
    const isCurrentYear = selected.value === String(currentYear);
    return (
      <span className="flex items-center gap-2">
        <span>{selected.label}</span>
        {isCurrentYear && (
          <span className="text-xs bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300 px-2 py-0.5 rounded-full">
            {t('common.current')}
          </span>
        )}
      </span>
    );
  };

  // Get Gregorian year equivalent
  const getGregorianEquivalent = (hijriYear) => {
    if (hijriYear === 'all') return '';
    const gregorianYear = hijriToGregorian(parseInt(hijriYear));
    return ` (≈ ${gregorianYear})`;
  };

  // Handle option selection
  const handleSelect = (option) => {
    onChange(option.value);
    setIsOpen(false);
    setSearchTerm('');
  };

  // Handle keyboard navigation
  const handleKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setIsOpen(!isOpen);
    } else if (event.key === 'Escape') {
      setIsOpen(false);
      setSearchTerm('');
    }
  };

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      {/* Main selector button */}
      <button
        type="button"
        ref={inputRef}
        onClick={() => !disabled && setIsOpen(!isOpen)}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        className={`
          relative w-full ${isRTL ? 'text-right' : 'text-left'} bg-white dark:bg-gray-800 
          border ${error ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'} 
          rounded-lg shadow-sm px-4 py-3 
          focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-500
          dark:text-white transition-all duration-200
          ${disabled ? 'opacity-50 cursor-not-allowed' : 'hover:border-gray-400 dark:hover:border-gray-500 cursor-pointer'}
          ${isOpen ? 'ring-2 ring-primary-500/50 border-primary-500' : ''}
        `}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={t('trip.season')}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* Hijri calendar icon */}
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-amber-600 dark:text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            
            {/* Selected value display */}
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-gray-900 dark:text-white">
                {getSelectedDisplay()}
              </div>
              {value && value !== 'all' && (
                <div className="text-xs text-gray-500 dark:text-gray-400">
                  {t('common.gregorianEquivalent')}{getGregorianEquivalent(value)}
                </div>
              )}
            </div>
          </div>

          {/* Dropdown arrow */}
          <svg
            className={`h-5 w-5 text-gray-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </button>

      {/* Error message */}
      {error && (
        <p className="mt-1 text-sm text-red-500 flex items-center">
          <svg className={`w-3.5 h-3.5 ${isRTL ? 'ml-1' : 'mr-1'} inline`} fill="currentColor" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2h2a1 1 0 000-2H9z" clipRule="evenodd" />
          </svg>
          {error}
        </p>
      )}

      {/* Dropdown menu */}
      {isOpen && (
        <div className={`
          absolute z-50 mt-2 w-full bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 
          rounded-lg shadow-lg max-h-80 overflow-hidden
          ${isRTL ? 'right-0' : 'left-0'}
        `}>
          {/* Search input */}
          <div className="p-3 border-b border-gray-200 dark:border-gray-700">
            <div className="relative">
              <div className={`absolute inset-y-0 ${isRTL ? 'right-0 pr-3' : 'left-0 pl-3'} flex items-center pointer-events-none`}>
                <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <input
                type="text"
                placeholder={t('common.searchYear')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className={`
                  block w-full ${isRTL ? 'pr-10 pl-3' : 'pl-10 pr-3'} py-2 text-sm
                  border border-gray-300 dark:border-gray-600 rounded-md
                  bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white
                  focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-500
                  transition-all duration-200
                `}
                autoFocus
              />
            </div>
          </div>

          {/* Options list */}
          <div className="max-h-60 overflow-y-auto">
            {filteredOptions.length > 0 ? (
              <div className="py-1">
                {filteredOptions.map((option) => {
                  const isSelected = value === option.value;
                  const isCurrentYear = option.value === String(currentYear);
                  const isCurrent = option.value === String(currentYear);
                  
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => handleSelect(option)}
                      className={`
                        w-full ${isRTL ? 'text-right' : 'text-left'} px-4 py-3 text-sm
                        hover:bg-gray-50 dark:hover:bg-gray-700
                        focus:outline-none focus:bg-gray-50 dark:focus:bg-gray-700
                        transition-colors duration-150
                        ${isSelected ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400' : 'text-gray-900 dark:text-white'}
                      `}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          {/* Selection indicator */}
                          <div className="w-4 h-4 flex items-center justify-center">
                            {isSelected && (
                              <svg className="w-3 h-3 text-primary-600 dark:text-primary-400" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                              </svg>
                            )}
                          </div>

                          {/* Option content */}
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-medium">{option.label}</span>
                              {isCurrentYear && (
                                <span className="text-xs bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300 px-2 py-0.5 rounded-full">
                                  {t('common.current')}
                                </span>
                              )}
                            </div>
                            {option.value !== 'all' && (
                              <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                {t('common.gregorianEquivalent')}{getGregorianEquivalent(option.value)}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Year type indicator */}
                        {option.value !== 'all' && (
                          <div className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                            هـ
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">
                {t('common.noResults')}
              </div>
            )}
          </div>

          {/* Footer with info */}
          <div className="p-3 bg-gray-50 dark:bg-gray-700 border-t border-gray-200 dark:border-gray-600">
            <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-400">
              <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>{t('common.hijriCalendarInfo')}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SeasonSelector; 