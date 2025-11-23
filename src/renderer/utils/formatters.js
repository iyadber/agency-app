// Format date according to user preferences
const formatDate = async (date, format = null) => {
  try {
    if (!date) return '-';
    
    // Get the user's preferred date format if not provided
    if (!format) {
      format = await window.api.settings.getDateFormat();
    }
    
    const dateObj = new Date(date);
    
    switch (format) {
      case 'DD/MM/YYYY':
        return `${String(dateObj.getDate()).padStart(2, '0')}/${String(dateObj.getMonth() + 1).padStart(2, '0')}/${dateObj.getFullYear()}`;
      case 'MM/DD/YYYY':
        return `${String(dateObj.getMonth() + 1).padStart(2, '0')}/${String(dateObj.getDate()).padStart(2, '0')}/${dateObj.getFullYear()}`;
      case 'YYYY-MM-DD':
        return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
      default:
        return `${String(dateObj.getDate()).padStart(2, '0')}/${String(dateObj.getMonth() + 1).padStart(2, '0')}/${dateObj.getFullYear()}`;
    }
  } catch (error) {
    console.error('Error formatting date:', error);
    return date.toString();
  }
};

// Format currency according to user preferences
const formatCurrency = async (amount, format = null) => {
  try {
    if (amount === undefined || amount === null) return '-';
    
    // Get the user's preferred currency format if not provided
    if (!format) {
      format = await window.api.settings.getCurrencyFormat();
    }
    
    switch (format) {
      case 'DZD':
        return `${amount.toFixed(2)} DZD`;
      case 'USD':
        return new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency: 'USD'
        }).format(amount);
      case 'EUR':
        return new Intl.NumberFormat('fr-FR', {
          style: 'currency',
          currency: 'EUR'
        }).format(amount);
      default:
        return `${amount.toFixed(2)} DZD`;
    }
  } catch (error) {
    console.error('Error formatting currency:', error);
    return amount.toString();
  }
};

// Non-async versions for components that can't use async functions directly
const formatDateSync = (date, format = 'DD/MM/YYYY') => {
  try {
    if (!date) return '-';
    
    const dateObj = new Date(date);
    
    switch (format) {
      case 'DD/MM/YYYY':
        return `${String(dateObj.getDate()).padStart(2, '0')}/${String(dateObj.getMonth() + 1).padStart(2, '0')}/${dateObj.getFullYear()}`;
      case 'MM/DD/YYYY':
        return `${String(dateObj.getMonth() + 1).padStart(2, '0')}/${String(dateObj.getDate()).padStart(2, '0')}/${dateObj.getFullYear()}`;
      case 'YYYY-MM-DD':
        return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
      default:
        return `${String(dateObj.getDate()).padStart(2, '0')}/${String(dateObj.getMonth() + 1).padStart(2, '0')}/${dateObj.getFullYear()}`;
    }
  } catch (error) {
    console.error('Error formatting date:', error);
    return date.toString();
  }
};

const formatCurrencySync = (amount, format = 'DZD') => {
  try {
    if (amount === undefined || amount === null) return '-';
    
    switch (format) {
      case 'DZD':
        return `${amount.toFixed(2)} DZD`;
      case 'USD':
        return new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency: 'USD'
        }).format(amount);
      case 'EUR':
        return new Intl.NumberFormat('fr-FR', {
          style: 'currency',
          currency: 'EUR'
        }).format(amount);
      default:
        return `${amount.toFixed(2)} DZD`;
    }
  } catch (error) {
    console.error('Error formatting currency:', error);
    return amount.toString();
  }
};

export { formatDate, formatCurrency, formatDateSync, formatCurrencySync }; 