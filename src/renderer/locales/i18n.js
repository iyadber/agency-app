import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import enTranslation from './en/translation.json';
import arTranslation from './ar/translation.json';
import frTranslation from './fr/translation.json';

// Load translations from files
const resources = {
  en: {
    translation: enTranslation
  },
  ar: {
    translation: arTranslation
  },
  fr: {
    translation: frTranslation
  }
};

// Basic logging of translation keys
console.log("English translations loaded:", Object.keys(resources.en.translation).length);
console.log("Settings keys:", Object.keys(resources.en.translation.settings || {}));

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: 'en',
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
    react: {
      useSuspense: false,
    },
    supportedLngs: ['en', 'ar', 'fr'],
    debug: false
  });

export default i18n; 