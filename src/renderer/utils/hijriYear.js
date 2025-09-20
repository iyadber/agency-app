// Hijri Year Utility
// This utility provides functions to work with Hijri years for the season field
// Uses Moment.js with moment-hijri plugin for accurate Hijri calendar calculations

/**
 * Initialize Moment Hijri library if available
 * This function ensures the library is loaded and ready to use
 */
export const initializeHijriLibrary = () => {
  try {
    if (typeof window !== 'undefined' && window.moment) {
      console.log('Moment Hijri library loaded successfully');
      return true;
    }
  } catch (error) {
    console.warn('Moment Hijri library not available:', error);
  }
  return false;
};

/**
 * Get the current Hijri year using Moment Hijri library
 * @returns {number} Current Hijri year
 */
export const getCurrentHijriYear = () => {
  try {
    // Use Moment Hijri library for accurate calculation
    if (typeof window !== 'undefined' && window.moment) {
      const now = window.moment();
      return parseInt(now.iYear()); // Get current Hijri year
    }
    
    // Simple fallback: return 1447 for 2025 (current year)
    return 1447;
  } catch (error) {
    console.warn('Moment Hijri library error:', error);
    // Simple fallback: return 1447 for 2025 (current year)
    return 1447;
  }
};

/**
 * Generate a list of Hijri years for the season dropdown
 * @param {number} startYear - Starting Hijri year (defaults to current year - 5)
 * @param {number} endYear - Ending Hijri year (defaults to current year + 10)
 * @returns {Array} Array of year objects with value and label
 */
export const getHijriYearOptions = (startYear = null, endYear = null) => {
  const currentHijriYear = getCurrentHijriYear();
  const start = startYear || (currentHijriYear - 5);
  const end = endYear || (currentHijriYear + 10);
  
  const years = [];
  for (let year = start; year <= end; year++) {
    years.push({
      value: year.toString(),
      label: `${year} هـ` // Add Hijri symbol
    });
  }
  
  return years.reverse(); // Show most recent years first
};

/**
 * Convert Hijri year to approximate Gregorian year
 * @param {number} hijriYear - Hijri year
 * @returns {number} Approximate Gregorian year
 */
export const hijriToGregorian = (hijriYear) => {
  try {
    // Use Moment Hijri library for accurate conversion
    if (typeof window !== 'undefined' && window.moment) {
      // Create a moment object for 1st Muharram of the given Hijri year
      const hijriDate = window.moment(`1/1/${hijriYear}`, 'iM/iD/iYYYY');
      return hijriDate.year(); // Get corresponding Gregorian year
    }
    
    // Simple fallback: 1447 AH ≈ 2025 CE
    return 2025 + (hijriYear - 1447);
  } catch (error) {
    console.warn('Moment Hijri conversion failed:', error);
    // Simple fallback: 1447 AH ≈ 2025 CE
    return 2025 + (hijriYear - 1447);
  }
};

/**
 * Validate if a year is a valid Hijri year
 * @param {string|number} year - Year to validate
 * @returns {boolean} True if valid Hijri year
 */
export const isValidHijriYear = (year) => {
  const numYear = parseInt(year);
  // Allow range from year 1 AH to 1500 AH (reasonable range)
  return !isNaN(numYear) && numYear >= 1 && numYear <= 1500;
}; 