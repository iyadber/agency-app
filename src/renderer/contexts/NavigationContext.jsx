import React, { createContext, useContext } from 'react';

const NavigationContext = createContext();

export const NavigationProvider = ({ children, currentPage, onChangePage }) => {
  const navigate = (page, options = {}) => {
    if (onChangePage) {
      onChangePage(page);
    }
    
    // Handle state passing for modals and other options
    if (options.state) {
      // Store state temporarily for the target page to pick up
      window.__pageState = options.state;
      setTimeout(() => {
        delete window.__pageState;
      }, 1000); // Clear after 1 second
    }
  };

  const value = {
    currentPage,
    navigate,
    // Helper functions for common navigation patterns
    push: (path, options = {}) => {
      // Convert path to page name (e.g., '/costs' -> 'costs')
      const page = path.startsWith('/') ? path.slice(1) : path;
      navigate(page, options);
    }
  };

  return (
    <NavigationContext.Provider value={value}>
      {children}
    </NavigationContext.Provider>
  );
};

export const useNavigation = () => {
  const context = useContext(NavigationContext);
  if (!context) {
    throw new Error('useNavigation must be used within a NavigationProvider');
  }
  return context;
};

export default NavigationContext; 