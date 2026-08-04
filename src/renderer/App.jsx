import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import ThemeProvider from './contexts/ThemeContext';
import { NotificationProvider } from './contexts/NotificationContext';
import { NavigationProvider } from './contexts/NavigationContext';
import { ModalProvider } from './contexts/ModalContext';
import MainLayout, { PAGES } from './components/layouts/MainLayout';
import Home from './pages/home/HomePage';
import ActivationScreen from './components/ActivationScreen';
import Customers from './pages/customers/CustomersPage';
import Agents from './pages/agents/AgentsPage';
import Trips from './pages/trips/TripsPage';
import Reservations from './pages/reservations/ReservationsPage';
import Recipes from './pages/recipes/RecipesPage';
import Costs from './pages/costs/CostsPage';
import CostPayments from './pages/cost-payments/CostPaymentsPage';
import SaudiAccounting from './pages/saudi-accounting/SaudiAccountingPage';
import Fund from './pages/fund/FundPage';
import Debts from './pages/debts/DebtsPage';
import RemainingBalances from './pages/balances/RemainingBalancePage';
import Settings from './pages/settings/SettingsPage';
import PasswordScreen from './components/PasswordScreen';
import UpdateNotification from './components/notifications/UpdateNotification';
import UpdateProgressModal from './components/modals/UpdateProgressModal';
import { initializeHijriLibrary } from './utils/hijriYear';
import ReceiptEditor from './pages/receipt-editor/ReceiptEditor';

const App = () => {
  const { t, i18n } = useTranslation();
  const [currentPage, setCurrentPage] = useState(PAGES.HOME);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isActivated, setIsActivated] = useState(true);
  const [isReceiptEditorMode, setIsReceiptEditorMode] = useState(false);

  // Check for receipt editor mode
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'receipt-editor') {
      setIsReceiptEditorMode(true);
      // Skip auth for receipt editor (it's opened from an authenticated state)
      // Or we can rely on existing session/token if implemented.
      // For simplicity, we'll bypass the main auth screen here as the main process prevents opening this window unless authorized.
      setIsAuthenticated(true);
      setIsActivated(true);
      setLoading(false);
    }
  }, []);

  // Initialize app settings
  useEffect(() => {
    const initializeApp = async () => {
      try {
        // Get stored language
        const language = await window.api.settings.getLanguage();
        if (language) {
          i18n.changeLanguage(language);
        }

        // Get stored theme
        const theme = await window.api.settings.getTheme();
        document.documentElement.className = theme || 'light';

        // Load startup page preference
        const startupPage = await window.api.settings.getStartupPage();
        if (startupPage && PAGES[startupPage.toUpperCase()]) {
          setCurrentPage(startupPage);
        }

        // Initialize HijriNow library for accurate Hijri calendar calculations
        setTimeout(() => {
          initializeHijriLibrary();
        }, 100); // Small delay to ensure library is loaded

      } catch (error) {
        console.error('Error initializing app:', error);
      } finally {
        // Simulate a slightly longer loading for smooth animation
        setTimeout(() => {
          setLoading(false);
        }, 800);
      }
    };

    initializeApp();
  }, [i18n]);

  // Listen for lock events
  useEffect(() => {
    const handleLock = () => {
      setIsAuthenticated(false);
    };

    window.api.auth.onLock(handleLock);

    return () => {
      window.api.auth.removeAllListeners('app:lock');
    };
  }, []);

  // Handle page change
  const handleChangePage = (page) => {
    setCurrentPage(page);
  };

  // Handle successful authentication
  const handleAuthenticated = () => {
    setIsAuthenticated(true);
  };

  // Handle successful activation
  const handleActivated = () => {
    setIsActivated(true);
  };

  // Check license activation on authentication
  useEffect(() => {
    if (isAuthenticated) {
      const checkActivation = async () => {
        try {
          if (window.api?.activation?.isLicenseValid) {
            const isValid = await window.api.activation.isLicenseValid();
            setIsActivated(isValid !== false);
          } else {
            setIsActivated(true);
          }
        } catch (error) {
          console.error('Error checking license:', error);
          setIsActivated(true);
        }
      };
      checkActivation();
    }
  }, [isAuthenticated]);

  // Page rendering function
  const renderPage = () => {
    switch (currentPage) {
      case 'ACTIVATION':
        return <ActivationScreen />;
      case PAGES.CUSTOMERS:
        return <Customers />;
      case PAGES.AGENTS:
        return <Agents />;
      case PAGES.TRIPS:
        return <Trips />;
      case PAGES.RESERVATIONS:
        return <Reservations />;
      case PAGES.PAYMENTS:
        return <Recipes />;
      case PAGES.COSTS:
        return <Costs />;
      case PAGES.COST_PAYMENTS:
        return <CostPayments />;
      case PAGES.SAUDI_ACCOUNTING:
        return <SaudiAccounting />;
      case PAGES.FUND:
        return <Fund />;
      case PAGES.DEBTS:
        return <Debts />;
      case PAGES.BALANCES:
        return <RemainingBalances />;
      case PAGES.SETTINGS:
        return <Settings />;
      case PAGES.HOME:
      default:
        return <Home />;
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-gray-50 dark:bg-gray-900">
        <div className="relative">
          <div className="animate-spin rounded-full h-20 w-20 border-4 border-primary-200 dark:border-primary-900"></div>
          <div className="animate-spin rounded-full h-20 w-20 border-t-4 border-primary-600 absolute top-0 left-0"></div>
        </div>
        <div className="mt-6 text-lg font-medium text-gray-700 dark:text-gray-300 animate-pulse">
          {t('app.loading')}
        </div>
      </div>
    );
  }

  // If in Receipt Editor mode, render only that component
  if (isReceiptEditorMode) {
    return <ReceiptEditor />;
  }

  // Show password screen if not authenticated
  if (!isAuthenticated) {
    return (
      <ThemeProvider>
        <PasswordScreen onAuthenticated={handleAuthenticated} />
      </ThemeProvider>
    );
  }

  // Show activation screen if authenticated but not activated
  if (!isActivated) {
    return (
      <ThemeProvider>
        <ActivationScreen onActivated={handleActivated} />
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider>
      <ModalProvider>
        <NotificationProvider>
          <NavigationProvider
            currentPage={currentPage}
            onChangePage={handleChangePage}
          >
            <MainLayout
              currentPage={currentPage}
              onChangePage={handleChangePage}
            >
              {renderPage()}
            </MainLayout>
            <UpdateNotification />
            <UpdateProgressModal />
          </NavigationProvider>
        </NotificationProvider>
      </ModalProvider>
    </ThemeProvider>
  );
};

export default App; 