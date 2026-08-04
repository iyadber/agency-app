import React, { useState, useEffect, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { useModal } from '../../contexts/ModalContext';
import { useTheme } from '../../contexts/ThemeContext';
import WindowControls from './WindowControls';
import { useNotification } from '../../contexts/NotificationContext';
import NotificationContainer from '../notifications/NotificationContainer';
import logo from '../../assets/logo.png';

// Define page constants
export const PAGES = {
  HOME: 'home',
  CUSTOMERS: 'customers',
  AGENTS: 'agents',
  TRIPS: 'trips',
  RESERVATIONS: 'reservations',
  PAYMENTS: 'payments',
  COSTS: 'costs',
  COST_PAYMENTS: 'cost-payments',
  SAUDI_ACCOUNTING: 'saudi-accounting',
  FUND: 'fund',
  DEBTS: 'debts',
  BALANCES: 'balances',
  SETTINGS: 'settings',
};

const MainLayout = ({ children, currentPage, onChangePage }) => {
  const { t, i18n } = useTranslation();
  const { isAnyModalOpen } = useModal();
  const { theme, toggleTheme } = useTheme();
  const { success } = useNotification();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isRTL, setIsRTL] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pageTransition, setPageTransition] = useState({
    isTransitioning: false,
    nextPage: null,
  });
  const [logoPath, setLogoPath] = useState(null);

  // Check if current language is RTL
  useEffect(() => {
    const currentLang = i18n.language;
    setIsRTL(currentLang === 'ar');

    // Set document direction based on language
    document.documentElement.dir = currentLang === 'ar' ? 'rtl' : 'ltr';
  }, [i18n.language]);

  // Check screen size for responsive layout
  useEffect(() => {
    const checkScreenSize = () => {
      setIsMobile(window.innerWidth < 768);
      if (window.innerWidth < 768) {
        setSidebarCollapsed(true);
      }
    };

    checkScreenSize();
    window.addEventListener('resize', checkScreenSize);

    return () => {
      window.removeEventListener('resize', checkScreenSize);
    };
  }, []);

  // Load logo path
  useEffect(() => {
    const loadLogoPath = async () => {
      try {
        const path = await window.api.settings.getLogoPath();
        setLogoPath(path);
      } catch (error) {
        console.error('Error loading logo path:', error);
      }
    };

    loadLogoPath();
  }, []);

  // Handle page transitions
  const handleChangePage = (page) => {
    if (page === currentPage) return;

    setPageTransition({
      isTransitioning: true,
      nextPage: page,
    });

    // Close mobile menu when changing pages
    if (isMobile && mobileMenuOpen) {
      setMobileMenuOpen(false);
    }

    // Wait for exit animation to complete
    setTimeout(() => {
      onChangePage(page);

      // Wait a bit before starting entrance animation
      setTimeout(() => {
        setPageTransition({
          isTransitioning: false,
          nextPage: null,
        });
      }, 50);
    }, 300);
  };

  const toggleSidebar = () => {
    setSidebarCollapsed(!sidebarCollapsed);
  };

  const toggleMobileMenu = () => {
    setMobileMenuOpen(!mobileMenuOpen);
  };

  // Get greeting based on time of day
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return t('greeting.morning');
    if (hour < 18) return t('greeting.afternoon');
    return t('greeting.evening');
  };

  return (
    <div className={`flex h-screen bg-gray-50 dark:bg-gray-900 ${theme}`}>
      {/* Mobile header */}
      <div className={`md:hidden fixed top-0 left-0 right-0 z-40 bg-white dark:bg-gray-800 shadow-md`}>
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center">
            <button
              onClick={toggleMobileMenu}
              className="text-gray-600 dark:text-gray-300 focus:outline-none"
              aria-label={mobileMenuOpen ? t('nav.close') : t('nav.menu')}
            >
              {mobileMenuOpen ? (
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
            <div className="h-8 w-8 rounded-xl flex items-center justify-center text-white non-draggable overflow-hidden mx-3"
              style={{ width: '100px', height: '100px' }}>
              <img
                src={logoPath || logo}
                alt="Logo"
                style={sidebarCollapsed ? undefined : { width: '90%', height: '90%' }}
                className="h-6 w-6 object-cover"
                onError={(e) => {
                  e.target.style.display = 'none';
                  e.target.parentElement.innerHTML += '<span class="text-lg font-bold">A</span>';
                }}
              />
            </div>
            <h1 className="text-lg font-bold text-gray-800 dark:text-white truncate bg-clip-text text-transparent bg-gradient-to-r from-primary-600 to-primary-500 dark:from-primary-400 dark:to-primary-300">
              {t('app.title')}
            </h1>
          </div>
          <div className="non-draggable">
            <WindowControls />
          </div>
        </div>
      </div>

      {/* Mobile menu overlay */}
      {isMobile && mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-30"
          onClick={() => setMobileMenuOpen(false)}
        ></div>
      )}

      {/* Sidebar - positioned based on language direction and device */}
      <div
        className={`${isMobile
            ? `fixed inset-y-0 ${isRTL ? 'right-0' : 'left-0'} z-40 w-64 transform ${mobileMenuOpen ? 'translate-x-0' : isRTL ? 'translate-x-full' : '-translate-x-full'}`
            : `${sidebarCollapsed ? 'w-20' : 'w-72'} transition-all duration-300 ease-bounce fixed h-full z-30 ${isRTL ? 'right-0' : 'left-0'}`
          } transition-all duration-300 ease-out`}
      >
        {/* Glass effect container */}
        <div className="absolute inset-0 md:inset-2 rounded-none md:rounded-2xl bg-white dark:bg-gray-800 shadow-xl backdrop-blur-sm bg-opacity-80 dark:bg-opacity-70 border-r md:border border-white/20 dark:border-gray-700/30 flex flex-col h-full overflow-hidden">
          {/* Logo and app title - only on desktop */}
          <div className="p-5 hidden md:flex items-center justify-center border-b border-gray-100 dark:border-gray-700/50" style={{ flexDirection: 'column' }}>
            <div className="h-12 w-12 rounded-xl flex items-center justify-center text-white non-draggable overflow-hidden"
              style={{ width: '100px', height: '100px' }}>
              <img
                src={logoPath || logo}
                alt="Logo"
                style={sidebarCollapsed ? undefined : { width: '90%', height: '90%' }}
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

          {/* User greeting - mobile only */}
          {isMobile && (
            <div className="p-5 border-b border-gray-100 dark:border-gray-700/50">
              <h2 className="text-lg font-semibold text-gray-800 dark:text-white">
                {getGreeting()}
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {new Date().toLocaleDateString(i18n.language, {
                  weekday: 'long',
                  month: 'short',
                  day: 'numeric'
                })}
              </p>
            </div>
          )}

          {/* Navigation links */}
          <nav className="flex-1 overflow-y-auto non-draggable px-3 py-6">
            <div className={`mb-4 px-3 ${sidebarCollapsed && !isMobile ? 'text-center' : ''}`}>
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                {sidebarCollapsed && !isMobile ? '' : t('nav.menu')}
              </span>
            </div>
            <ul className="space-y-1">
              <NavItem
                icon="home"
                label={t('nav.home')}
                active={currentPage === PAGES.HOME}
                onClick={() => handleChangePage(PAGES.HOME)}
                collapsed={sidebarCollapsed && !isMobile}
                isRTL={isRTL}
              />
              <NavItem
                icon="users"
                label={t('nav.customers')}
                active={currentPage === PAGES.CUSTOMERS}
                onClick={() => handleChangePage(PAGES.CUSTOMERS)}
                collapsed={sidebarCollapsed && !isMobile}
                isRTL={isRTL}
              />
              <NavItem
                icon="briefcase"
                label={t('nav.agents')}
                active={currentPage === PAGES.AGENTS}
                onClick={() => handleChangePage(PAGES.AGENTS)}
                collapsed={sidebarCollapsed && !isMobile}
                isRTL={isRTL}
              />
              <NavItem
                icon="plane"
                label={t('nav.trips')}
                active={currentPage === PAGES.TRIPS}
                onClick={() => handleChangePage(PAGES.TRIPS)}
                collapsed={sidebarCollapsed && !isMobile}
                isRTL={isRTL}
              />
              <NavItem
                icon="calendar"
                label={t('nav.reservations')}
                active={currentPage === PAGES.RESERVATIONS}
                onClick={() => handleChangePage(PAGES.RESERVATIONS)}
                collapsed={sidebarCollapsed && !isMobile}
                isRTL={isRTL}
              />
              <NavItem
                icon="credit-card"
                label={t('nav.payments')}
                active={currentPage === PAGES.PAYMENTS}
                onClick={() => handleChangePage(PAGES.PAYMENTS)}
                collapsed={sidebarCollapsed && !isMobile}
                isRTL={isRTL}
              />
              <NavItem
                icon="banknotes"
                label={t('nav.costs')}
                active={currentPage === PAGES.COSTS}
                onClick={() => handleChangePage(PAGES.COSTS)}
                collapsed={sidebarCollapsed && !isMobile}
                isRTL={isRTL}
              />
              <NavItem
                icon="wallet"
                label={t('nav.costPayments')}
                active={currentPage === PAGES.COST_PAYMENTS}
                onClick={() => handleChangePage(PAGES.COST_PAYMENTS)}
                collapsed={sidebarCollapsed && !isMobile}
                isRTL={isRTL}
              />
              <NavItem
                icon="calculator"
                label={t('nav.saudiAccounting')}
                active={currentPage === PAGES.SAUDI_ACCOUNTING}
                onClick={() => handleChangePage(PAGES.SAUDI_ACCOUNTING)}
                collapsed={sidebarCollapsed && !isMobile}
                isRTL={isRTL}
              />
              <NavItem
                icon="chart-bar"
                label={t('nav.fund')}
                active={currentPage === PAGES.FUND}
                onClick={() => handleChangePage(PAGES.FUND)}
                collapsed={sidebarCollapsed && !isMobile}
                isRTL={isRTL}
              />
              <NavItem
                icon="exclamation-triangle"
                label={t('nav.debts')}
                active={currentPage === PAGES.DEBTS}
                onClick={() => handleChangePage(PAGES.DEBTS)}
                collapsed={sidebarCollapsed && !isMobile}
                isRTL={isRTL}
              />
              <NavItem
                icon="balance"
                label={t('nav.balances')}
                active={currentPage === PAGES.BALANCES}
                onClick={() => handleChangePage(PAGES.BALANCES)}
                collapsed={sidebarCollapsed && !isMobile}
                isRTL={isRTL}
              />

              <div className={`mt-8 mb-4 px-3 ${sidebarCollapsed && !isMobile ? 'text-center' : ''}`}>
                <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                  {sidebarCollapsed && !isMobile ? '' : t('nav.preferences')}
                </span>
              </div>

              <NavItem
                icon="cog"
                label={t('nav.settings')}
                active={currentPage === PAGES.SETTINGS}
                onClick={() => handleChangePage(PAGES.SETTINGS)}
                collapsed={sidebarCollapsed && !isMobile}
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
              {!isMobile && (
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
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main content - margin based on language direction */}
      <div className={`flex-1 flex flex-col transition-all duration-300 ease-out ${isMobile
          ? 'mt-16' // Add top margin for mobile header
          : sidebarCollapsed
            ? isRTL ? 'mr-20' : 'ml-20'
            : isRTL ? 'mr-72' : 'ml-72'
        }`}>
        {/* Desktop header */}
        <header className="hidden md:flex bg-white dark:bg-gray-800 shadow-sm px-6 py-4 justify-between items-center draggable z-10">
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

        {/* Main content with animation */}
        <main className={`flex-1 p-4 sm:p-6 bg-gray-50 dark:bg-gray-900 transition-all duration-300 ease-out ${pageTransition.isTransitioning
            ? 'opacity-0 transform translate-y-4'
            : 'opacity-100 transform translate-y-0'
          } ${isAnyModalOpen ? 'overflow-hidden' : 'overflow-auto'}`}>
          {children}
        </main>
      </div>

      {/* Notification container */}
      <NotificationContainer />
    </div>
  );
};

// NavItem component
const NavItem = ({ icon, label, active, onClick, collapsed, isRTL }) => {
  return (
    <li>
      <button
        onClick={onClick}
        className={`flex items-center w-full px-4 py-3 rounded-xl transition-all duration-300 ${active
            ? 'bg-primary-50 text-primary-700 dark:bg-primary-900/50 dark:text-primary-200 shadow-sm'
            : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700/50'
          } ${collapsed ? 'justify-center' : ''}`}
      >
        <span className={`flex items-center justify-center ${collapsed ? 'w-10 h-10' : 'w-6 h-6'} ${active ? 'transform scale-110' : ''} transition-all duration-300`}>
          <IconForName
            name={icon}
            className={`transition-all duration-300 ${collapsed ? 'w-7 h-7' : 'w-5 h-5'
              } ${active ? 'text-primary-600 dark:text-primary-400' : ''}`}
          />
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
    case 'banknotes':
      return <BanknotesIcon className={`w-5 h-5 ${className}`} />;
    case 'wallet':
      return <WalletIcon className={`w-5 h-5 ${className}`} />;
    case 'calculator':
      return <CalculatorIcon className={`w-5 h-5 ${className}`} />;
    case 'chart-bar':
      return <ChartBarIcon className={`w-5 h-5 ${className}`} />;
    case 'exclamation-triangle':
      return <ExclamationTriangleIcon className={`w-5 h-5 ${className}`} />;
    case 'balance':
      return <BalanceIcon className={`w-5 h-5 ${className}`} />;
    case 'cog':
      return <CogIcon className={`w-5 h-5 ${className}`} />;
    case 'briefcase':
      return <BriefcaseIcon className={`w-5 h-5 ${className}`} />;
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

const BanknotesIcon = ({ className }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
  </svg>
);

const WalletIcon = ({ className }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2a2 2 0 012-2h2z" />
  </svg>
);

const CalculatorIcon = ({ className }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
  </svg>
);

const ChartBarIcon = ({ className }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
  </svg>
);

const ExclamationTriangleIcon = ({ className }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
  </svg>
);

const BalanceIcon = ({ className }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
  </svg>
);

const BriefcaseIcon = ({ className }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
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

export default MainLayout;