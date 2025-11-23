import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../contexts/ThemeContext';

// Minimize icon
const MinimizeIcon = ({ className }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
  </svg>
);

// Maximize icon
const MaximizeIcon = ({ className }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <rect x="3" y="3" width="18" height="18" rx="2" strokeWidth={2} />
  </svg>
);

// Restore icon
const RestoreIcon = ({ className }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} 
          d="M8 3H5a2 2 0 00-2 2v3m18 0V5a2 2 0 00-2-2h-3m0 18h3a2 2 0 002-2v-3M3 16v3a2 2 0 002 2h3" />
  </svg>
);

// Close icon
const CloseIcon = ({ className }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
  </svg>
);

const WindowControls = () => {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const [isMaximized, setIsMaximized] = useState(false);
  
  // Check the window state on component mount
  useEffect(() => {
    const checkMaximizeState = async () => {
      try {
        const maximized = await window.api.window.isMaximized();
        setIsMaximized(maximized);
      } catch (error) {
        console.error('Failed to check window maximize state:', error);
      }
    };
    
    checkMaximizeState();
  }, []);
  
  const handleMinimize = () => {
    window.api.window.minimize();
  };
  
  const handleMaximize = async () => {
    try {
      const maximized = await window.api.window.toggleMaximize();
      setIsMaximized(maximized);
    } catch (error) {
      console.error('Failed to toggle maximize state:', error);
    }
  };
  
  const handleClose = () => {
    window.api.window.close();
  };
  
  return (
    <div className="window-controls flex items-center space-x-2 -mr-2">
      <button
        onClick={handleMinimize}
        className="window-control-btn minimize-btn w-6 h-6 rounded-full bg-yellow-400 hover:bg-yellow-300 flex items-center justify-center focus:outline-none"
        title={t('window.minimize')}
      >
        <MinimizeIcon className="w-3 h-3 text-yellow-800 opacity-70 hover:opacity-100" />
      </button>
      <button
        onClick={handleMaximize}
        className="window-control-btn maximize-btn w-6 h-6 rounded-full bg-green-500 hover:bg-green-400 flex items-center justify-center focus:outline-none"
        title={isMaximized ? t('window.restore') : t('window.maximize')}
      >
        {isMaximized ? 
          <RestoreIcon className="w-3 h-3 text-green-800 opacity-70 hover:opacity-100" /> : 
          <MaximizeIcon className="w-3 h-3 text-green-800 opacity-70 hover:opacity-100" />
        }
      </button>
      <button
        onClick={handleClose}
        className="window-control-btn close-btn w-6 h-6 rounded-full bg-red-500 hover:bg-red-400 flex items-center justify-center focus:outline-none"
        title={t('window.close')}
      >
        <CloseIcon className="w-3 h-3 text-red-800 opacity-70 hover:opacity-100" />
      </button>
    </div>
  );
};

export default WindowControls; 