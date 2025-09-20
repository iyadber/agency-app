import React, { createContext, useState, useEffect, useContext } from 'react';
import { useTranslation } from 'react-i18next';

// Create a context for theme management
const ThemeContext = createContext();

export const useTheme = () => {
  return useContext(ThemeContext);
};

// Available primary colors
export const availablePrimaryColors = [
  { id: 'blue', name: 'Blue', class: 'primary-blue' },
  { id: 'green', name: 'Green', class: 'primary-green' },
  { id: 'purple', name: 'Purple', class: 'primary-purple' },
  { id: 'orange', name: 'Orange', class: 'primary-orange' },
  { id: 'red', name: 'Red', class: 'primary-red' },
];

// Available font families
export const availableFontFamilies = [
  { id: 'Inter', name: 'Inter', value: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Tahoma, Arial, sans-serif" },
  { id: 'System', name: 'System Default', value: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Tahoma, Arial, sans-serif" },
  { id: 'Arial', name: 'Arial', value: "Arial, Tahoma, sans-serif" },
  { id: 'Georgia', name: 'Georgia', value: "Georgia, 'Times New Roman', serif" },
  { id: 'Times', name: 'Times New Roman', value: "'Times New Roman', Georgia, serif" },
];

// Available font sizes
export const availableFontSizes = [
  { id: 'small', name: 'Small', value: '14px', scale: 0.875 },
  { id: 'medium', name: 'Medium', value: '16px', scale: 1 },
  { id: 'large', name: 'Large', value: '18px', scale: 1.125 },
  { id: 'xlarge', name: 'Extra Large', value: '20px', scale: 1.25 },
];

const ThemeProvider = ({ children }) => {
  const [theme, setTheme] = useState('light');
  const [primaryColor, setPrimaryColor] = useState('blue');
  const [fontFamily, setFontFamily] = useState('Inter');
  const [fontSize, setFontSize] = useState('medium');
  const { i18n } = useTranslation();
  const [direction, setDirection] = useState('ltr');

  useEffect(() => {
    // Load theme, primary color, and font settings from settings on component mount
    const getInitialSettings = async () => {
      try {
        const savedTheme = await window.api.settings.getTheme();
        if (savedTheme) {
          setTheme(savedTheme);
          applyTheme(savedTheme);
        }
        
        const savedPrimaryColor = await window.api.settings.getPrimaryColor();
        if (savedPrimaryColor) {
          setPrimaryColor(savedPrimaryColor);
          applyPrimaryColor(savedPrimaryColor);
        }

        const savedFontFamily = await window.api.settings.getFontFamily();
        if (savedFontFamily) {
          setFontFamily(savedFontFamily);
          applyFontFamily(savedFontFamily);
        }

        const savedFontSize = await window.api.settings.getFontSize();
        if (savedFontSize) {
          setFontSize(savedFontSize);
          applyFontSize(savedFontSize);
        }
      } catch (error) {
        console.error('Error getting theme settings:', error);
      }
    };

    getInitialSettings();
  }, []);

  // Update direction when language changes
  useEffect(() => {
    const newDirection = i18n.language === 'ar' ? 'rtl' : 'ltr';
    setDirection(newDirection);
    document.documentElement.dir = newDirection;
    document.documentElement.lang = i18n.language;
  }, [i18n.language]);

  // Apply theme to document element
  const applyTheme = (newTheme) => {
    document.documentElement.classList.remove('light', 'dark');
    document.documentElement.classList.add(newTheme);
  };
  
  // Apply primary color to document element
  const applyPrimaryColor = (newColor) => {
    // Remove all primary color classes
    availablePrimaryColors.forEach(color => {
      document.documentElement.classList.remove(color.class);
    });
    
    // Add the new primary color class
    const colorClass = availablePrimaryColors.find(c => c.id === newColor)?.class || 'primary-blue';
    document.documentElement.classList.add(colorClass);
  };

  // Apply font family to document element
  const applyFontFamily = (newFontFamily) => {
    const fontData = availableFontFamilies.find(f => f.id === newFontFamily);
    if (fontData) {
      document.documentElement.style.setProperty('--font-family', fontData.value);
    }
  };

  // Apply font size to document element
  const applyFontSize = (newFontSize) => {
    const sizeData = availableFontSizes.find(s => s.id === newFontSize);
    if (sizeData) {
      document.documentElement.style.setProperty('--font-size-base', sizeData.value);
      document.documentElement.style.setProperty('--font-scale', sizeData.scale.toString());
    }
  };

  // Toggle between light and dark themes
  const toggleTheme = async () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
    applyTheme(newTheme);
    
    // Save the new theme setting
    try {
      await window.api.settings.setTheme(newTheme);
    } catch (error) {
      console.error('Error saving theme:', error);
    }
  };

  // Set a specific theme
  const setThemeMode = async (newTheme) => {
    setTheme(newTheme);
    applyTheme(newTheme);
    
    // Save the theme setting
    try {
      await window.api.settings.setTheme(newTheme);
    } catch (error) {
      console.error('Error saving theme:', error);
    }
  };
  
  // Set primary color
  const setPrimaryColorValue = async (newColor) => {
    setPrimaryColor(newColor);
    applyPrimaryColor(newColor);
    
    // Save the primary color setting
    try {
      await window.api.settings.setPrimaryColor(newColor);
    } catch (error) {
      console.error('Error saving primary color:', error);
    }
  };

  // Set font family
  const setFontFamilyValue = async (newFontFamily) => {
    setFontFamily(newFontFamily);
    applyFontFamily(newFontFamily);
    
    // Save the font family setting
    try {
      await window.api.settings.setFontFamily(newFontFamily);
    } catch (error) {
      console.error('Error saving font family:', error);
    }
  };

  // Set font size
  const setFontSizeValue = async (newFontSize) => {
    setFontSize(newFontSize);
    applyFontSize(newFontSize);
    
    // Save the font size setting
    try {
      await window.api.settings.setFontSize(newFontSize);
    } catch (error) {
      console.error('Error saving font size:', error);
    }
  };

  const value = {
    theme,
    toggleTheme,
    setTheme: setThemeMode,
    primaryColor,
    setPrimaryColor: setPrimaryColorValue,
    availableColors: availablePrimaryColors,
    fontFamily,
    setFontFamily: setFontFamilyValue,
    availableFontFamilies,
    fontSize,
    setFontSize: setFontSizeValue,
    availableFontSizes,
    direction
  };

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
};

export default ThemeProvider; 