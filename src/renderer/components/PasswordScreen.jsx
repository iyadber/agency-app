import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

const PasswordScreen = ({ onAuthenticated }) => {
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isFirstTime, setIsFirstTime] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const checkPasswordStatus = async () => {
      try {
        const hasPassword = await window.api.auth.hasPassword();
        setIsFirstTime(!hasPassword);
      } catch (error) {
        console.error('Error checking password status:', error);
        setError(t('auth.failedToCheckPassword'));
      } finally {
        setLoading(false);
      }
    };

    checkPasswordStatus();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      if (isFirstTime) {
        // Password setup
        if (!password) {
          setError(t('auth.pleaseEnterPassword'));
          return;
        }
        if (password.length < 6) {
          setError(t('auth.passwordTooShort'));
          return;
        }
        if (password !== confirmPassword) {
          setError(t('auth.passwordsDoNotMatch'));
          return;
        }

        const result = await window.api.auth.setPassword(password);
        if (result.success) {
          onAuthenticated();
        } else {
          setError(result.error || t('auth.failedToSetPassword'));
        }
      } else {
        // Password verification
        if (!password) {
          setError(t('auth.pleaseEnterYourPassword'));
          return;
        }

        const result = await window.api.auth.verifyPassword(password);
        if (result.success) {
          onAuthenticated();
        } else {
          setError(t('auth.incorrectPassword'));
          setPassword('');
        }
      }
    } catch (error) {
      console.error('Authentication error:', error);
      setError(t('auth.authenticationError'));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
        <div className="relative">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-blue-200 dark:border-blue-900"></div>
          <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-blue-600 absolute top-0 left-0"></div>
        </div>
        <div className="mt-4 text-lg font-medium text-gray-700 dark:text-gray-300 animate-pulse">
          {t('app.loading')}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
      <div className="bg-white dark:bg-gray-800 p-8 rounded-2xl shadow-2xl w-full max-w-md border border-gray-200 dark:border-gray-700">
        {/* Logo/Icon */}
        <div className="flex justify-center mb-8">
          <div className="bg-blue-600 dark:bg-blue-500 p-4 rounded-full">
            <svg 
              className="w-8 h-8 text-white" 
              fill="none" 
              stroke="currentColor" 
              viewBox="0 0 24 24"
            >
              <path 
                strokeLinecap="round" 
                strokeLinejoin="round" 
                strokeWidth={2} 
                d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" 
              />
            </svg>
          </div>
        </div>

        {/* Title */}
        <h1 className="text-2xl font-bold text-center text-gray-800 dark:text-white mb-2">
          {isFirstTime ? t('auth.setupPassword') : t('auth.enterPassword')}
        </h1>
        
        <p className="text-center text-gray-600 dark:text-gray-400 mb-8">
          {isFirstTime 
            ? t('auth.setupDescription') 
            : t('auth.loginDescription')
          }
        </p>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Password Input */}
          <div>
            <label 
              htmlFor="password" 
              className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
            >
              {isFirstTime ? t('auth.newPassword') : t('auth.password')}
            </label>
            <input
              type="password"
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg 
                       focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400
                       bg-white dark:bg-gray-700 text-gray-900 dark:text-white
                       placeholder-gray-500 dark:placeholder-gray-400"
              placeholder={isFirstTime ? t('auth.enterSecurePassword') : t('auth.enterYourPassword')}
              autoFocus
              disabled={isSubmitting}
            />
          </div>

          {/* Confirm Password Input (only for first time) */}
          {isFirstTime && (
            <div>
              <label 
                htmlFor="confirmPassword" 
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
              >
                {t('auth.confirmPassword')}
              </label>
              <input
                type="password"
                id="confirmPassword"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg 
                         focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400
                         bg-white dark:bg-gray-700 text-gray-900 dark:text-white
                         placeholder-gray-500 dark:placeholder-gray-400"
                placeholder={t('auth.confirmYourPassword')}
                disabled={isSubmitting}
              />
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
              <p className="text-sm text-red-600 dark:text-red-400 text-center">
                {error}
              </p>
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSubmitting || !password || (isFirstTime && !confirmPassword)}
            className="w-full bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600
                     text-white font-medium py-3 px-4 rounded-lg transition-colors duration-200
                     disabled:opacity-50 disabled:cursor-not-allowed
                     focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400"
          >
            {isSubmitting ? (
              <div className="flex items-center justify-center">
                <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent mr-2"></div>
                {isFirstTime ? t('auth.settingPassword') : t('auth.verifying')}
              </div>
            ) : (
              isFirstTime ? t('auth.setPassword') : t('auth.unlock')
            )}
          </button>
        </form>

        {/* Password Requirements (only for first time) */}
        {isFirstTime && (
          <div className="mt-6 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
            <p className="text-sm text-blue-800 dark:text-blue-300 font-medium mb-2">
              {t('auth.passwordRequirements')}
            </p>
            <ul className="text-sm text-blue-700 dark:text-blue-400 space-y-1">
              <li>• {t('auth.minLength')}</li>
              <li>• {t('auth.useStrong')}</li>
              <li>• {t('auth.keepSafe')}</li>
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};

export default PasswordScreen; 