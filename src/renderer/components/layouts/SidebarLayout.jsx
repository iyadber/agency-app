import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../contexts/ThemeContext';
import WindowControls from './WindowControls';
import logo from '../../assets/logo.png';

const SidebarLayout = ({ children, currentPage, onChangePage, pages }) => {
  const { t, i18n } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isRTL, setIsRTL] = useState(false);

  // Check if current language is RTL
  useEffect(() => {
    const currentLang = i18n.language;
    setIsRTL(currentLang === 'ar');
    
    // Set document direction based on language
    document.documentElement.dir = currentLang === 'ar' ? 'rtl' : 'ltr';
  }, [i18n.language]);

  const toggleSidebar = () => {
    setSidebarCollapsed(!sidebarCollapsed);
  };

  return (
    <div className={`flex h-screen bg-gray-50 dark:bg-gray-900 ${theme}`}>
      {/* Sidebar - positioned based on language direction */}
      <div
        className={`${
          sidebarCollapsed ? 'w-20' : 'w-72'
        } transition-all duration-300 ease-bounce fixed h-full z-30 ${
          isRTL ? 'right-0' : 'left-0'
        }`}
      >
        {/* Glass effect container */}
        <div className="absolute inset-2 rounded-2xl bg-white dark:bg-gray-800 shadow-xl backdrop-blur-sm bg-opacity-80 dark:bg-opacity-70 border border-white/20 dark:border-gray-700/30 flex flex-col h-full overflow-hidden">
          {/* Logo and app title */}
          <div className="p-5 flex items-center justify-center border-b border-gray-100 dark:border-gray-700/50" style={{flexDirection: 'column'}}>
            <div className="h-12 w-12 rounded-xl flex items-center justify-center text-white non-draggable overflow-hidden"
            style={{width: '100px', height: '100px'}}>
            <img 
              src={logo} 
              alt="Logo" 
              style={sidebarCollapsed ? undefined :{ width: '90%', height: '90%' } }
                className="h-8 w-8 object-cover transform hover:scale-110 transition-transform duration-300" 
                onError={(e) => { 
                  e.target.style.display = 'none';
                  e.target.parentElement.innerHTML += '<span class="text-2xl font-bold">A</span>';
                }}
            />
            </div>
            {!sidebarCollapsed && (
              <h1 className={`${isRTL ? 'mr-3' : 'ml-3'} text-xl font-bold text-gray-800 dark:text-white truncate animate-fade-in bg-clip-text text-transparent bg-gradient-to-r from-primary-600 to-primary-500 dark:from-primary-400 dark:to-primary-300`}>
                {t('app.title')}
              </h1>
            )}
          </div>

          {/* Navigation links */}
          <nav className="flex-1 overflow-y-auto non-draggable px-3 py-6">
            <div className={`mb-4 px-3 ${sidebarCollapsed ? 'text-center' : ''}`}>
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                {sidebarCollapsed ? '' : t('nav.menu')}
              </span>
            </div>
            <ul className="space-y-1">
              <NavItem
                icon="home"
                label={t('nav.home')}
                active={currentPage === pages.HOME}
                onClick={() => onChangePage(pages.HOME)}
                collapsed={sidebarCollapsed}
                isRTL={isRTL}
              />
              <NavItem
                icon="users"
                label={t('nav.customers')}
                active={currentPage === pages.CUSTOMERS}
                onClick={() => onChangePage(pages.CUSTOMERS)}
                collapsed={sidebarCollapsed}
                isRTL={isRTL}
              />
              <NavItem
                icon="plane"
                label={t('nav.trips')}
                active={currentPage === pages.TRIPS}
                onClick={() => onChangePage(pages.TRIPS)}
                collapsed={sidebarCollapsed}
                isRTL={isRTL}
              />
              <NavItem
                icon="calendar"
                label={t('nav.reservations')}
                active={currentPage === pages.RESERVATIONS}
                onClick={() => onChangePage(pages.RESERVATIONS)}
                collapsed={sidebarCollapsed}
                isRTL={isRTL}
              />
              <NavItem
                icon="credit-card"
                label={t('nav.payments')}
                active={currentPage === pages.PAYMENTS}
                onClick={() => onChangePage(pages.PAYMENTS)}
                collapsed={sidebarCollapsed}
                isRTL={isRTL}
              />
              
              <div className={`mt-8 mb-4 px-3 ${sidebarCollapsed ? 'text-center' : ''}`}>
                <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                  {sidebarCollapsed ? '' : t('nav.preferences')}
                </span>
              </div>
              
              <NavItem
                icon="cog"
                label={t('nav.settings')}
                active={currentPage === pages.SETTINGS}
                onClick={() => onChangePage(pages.SETTINGS)}
                collapsed={sidebarCollapsed}
                isRTL={isRTL}
              />
            </ul>
          </nav>

          {/* Sidebar footer with controls */}
          <div className="p-4 border-t border-gray-100 dark:border-gray-700/50 non-draggable">
            <div className="flex items-center justify-between">
              <button
                onClick={toggleTheme}
                className="text-gray-500 dark:text-gray-400 hover:text-primary-600 dark:hover:text-primary-400 focus:outline-none p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors duration-300"
                title={theme === 'dark' ? t('app.theme.light') : t('app.theme.dark')}
              >
                {theme === 'dark' ? (
                  <SunIcon className="w-5 h-5" />
                ) : (
                  <MoonIcon className="w-5 h-5" />
                )}
              </button>
              <button
                onClick={toggleSidebar}
                className="text-gray-500 dark:text-gray-400 hover:text-primary-600 dark:hover:text-primary-400 focus:outline-none p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors duration-300"
                title={sidebarCollapsed ? t('nav.expand') : t('nav.collapse')}
              >
                {sidebarCollapsed ? (
                  <ChevronIcon direction={isRTL ? "left" : "right"} className="w-5 h-5" />
                ) : (
                  <ChevronIcon direction={isRTL ? "right" : "left"} className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main content - margin based on language direction */}
      <div className={`flex-1 flex flex-col transition-all duration-300 ease-out ${
        sidebarCollapsed 
          ? isRTL ? 'mr-20' : 'ml-20' 
          : isRTL ? 'mr-72' : 'ml-72'
      }`}>
        <header className="bg-white dark:bg-gray-800 shadow-sm px-6 py-4 flex justify-between items-center draggable z-10">
          <div className="flex items-center">
            <h2 className="text-2xl font-bold text-gray-800 dark:text-white">
            {t(`nav.${currentPage}`)}
          </h2>
            <div className={`${isRTL ? 'mr-4' : 'ml-4'} hidden md:block`}>
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-primary-100 text-primary-800 dark:bg-primary-900 dark:text-primary-200">
                {new Date().toLocaleDateString(i18n.language)}
              </span>
            </div>
          </div>
          <div className="non-draggable mr-1">
            <WindowControls />
          </div>
        </header>
        <main className="flex-1 overflow-auto p-6 bg-gray-50 dark:bg-gray-900 animate-fade-in">
          {children}
        </main>
      </div>
    </div>
  );
};

// NavItem component
const NavItem = ({ icon, label, active, onClick, collapsed, isRTL }) => {
  return (
    <li>
      <button
        onClick={onClick}
        className={`flex items-center w-full px-4 py-3 rounded-xl transition-all duration-300 ${
          active
            ? 'bg-primary-50 text-primary-700 dark:bg-primary-900/50 dark:text-primary-200 shadow-sm'
            : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700/50'
        } ${collapsed ? 'justify-center' : ''}`}
      >
        <span className={`flex items-center justify-center ${collapsed ? 'w-full' : 'w-6'} h-6 ${active ? 'transform scale-110' : ''} transition-transform duration-300`}>
          <IconForName name={icon} className={active ? 'text-primary-600 dark:text-primary-400' : ''} />
        </span>
        {!collapsed && (
          <span className={`${isRTL ? 'mr-3' : 'ml-3'} font-medium transition-opacity duration-300 ${active ? 'opacity-100' : 'opacity-80'}`}>
            {label}
          </span>
        )}
        {active && !collapsed && (
          <span className={`${isRTL ? 'mr-auto' : 'ml-auto'}`}>
            <svg className="w-5 h-5 text-primary-500 dark:text-primary-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={isRTL ? "M15 19l-7-7 7-7" : "M9 5l7 7-7 7"} />
            </svg>
          </span>
        )}
      </button>
    </li>
  );
};

// Helper component to render icons based on name
const IconForName = ({ name, className = '' }) => {
  switch (name) {
    case 'home':
      return <HomeIcon className={`w-5 h-5 ${className}`} />;
    case 'users':
      return <UsersIcon className={`w-5 h-5 ${className}`} />;
    case 'plane':
      return <PlaneIcon className={`w-5 h-5 ${className}`} />;
    case 'calendar':
      return <CalendarIcon className={`w-5 h-5 ${className}`} />;
    case 'credit-card':
      return <CreditCardIcon className={`w-5 h-5 ${className}`} />;
    case 'cog':
      return <CogIcon className={`w-5 h-5 ${className}`} />;
    default:
      return null;
  }
};

// Chevron icon with direction support
const ChevronIcon = ({ direction, className }) => {
  if (direction === "left") {
    return (
      <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
      </svg>
    );
  } else {
    return (
      <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
      </svg>
    );
  }
};

// Simple SVG Icons
const HomeIcon = ({ className }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
  </svg>
);

const UsersIcon = ({ className }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
  </svg>
);

const PlaneIcon = ({ className }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
  </svg>
);

const CalendarIcon = ({ className }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
  </svg>
);

const CreditCardIcon = ({ className }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
  </svg>
);

const CogIcon = ({ className }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
  </svg>
);

const SunIcon = ({ className }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
  </svg>
);

const MoonIcon = ({ className }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
  </svg>
);

export default SidebarLayout; 