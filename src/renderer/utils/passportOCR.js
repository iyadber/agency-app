import Tesseract from 'tesseract.js';

/**
 * Extract customer information from passport image using OCR
 * @param {File|string} imageSource - Image file or base64 data URL
 * @returns {Promise<Object>} Extracted customer data
 */
export const extractPassportData = async (imageSource) => {
  try {
    console.log('Starting passport OCR processing...');
    
    // Configure Tesseract options for better accuracy with passports
    const options = {
      logger: m => console.log(m), // Log progress
      tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<>/', // Common passport characters
      tessedit_pageseg_mode: Tesseract.PSM.AUTO, // Automatic page segmentation
    };

    // Run OCR on the image
    const { data: { text } } = await Tesseract.recognize(imageSource, 'eng', options);
    
    console.log('OCR Text extracted:', text);
    
    // Parse the extracted text to find passport information
    const extractedData = parsePassportText(text);
    
    return {
      success: true,
      data: extractedData,
      rawText: text
    };
    
  } catch (error) {
    console.error('OCR Error:', error);
    return {
      success: false,
      error: error.message || 'Failed to process passport image',
      data: null
    };
  }
};

/**
 * Parse OCR text to extract structured passport data
 * @param {string} text - Raw OCR text
 * @returns {Object} Parsed customer data
 */
const parsePassportText = (text) => {
  const lines = text.split('\n').map(line => line.trim()).filter(line => line.length > 0);
  const extractedData = {
    name: '',
    surname: '',
    passport_number: '',
    nationality: '',
    date_of_birth: '',
    place_of_birth: '',
    date_of_issue: '',
    date_of_expiry: '',
    sex: '',
    confidence: 0
  };

  let confidence = 0;
  const confidenceWeights = {
    passport_number: 30,
    name: 20,
    surname: 20,
    nationality: 15,
    date_of_birth: 10,
    sex: 5
  };

  // Look for passport number patterns
  const passportPatterns = [
    /([A-Z]{1,2}\d{6,9})/g, // Common passport format (e.g., DZ1234567, A1234567)
    /(\d{8,9})/g, // Numeric passport
    /P<([A-Z]{3})([A-Z0-9<]+)/g // MRZ format
  ];

  for (const pattern of passportPatterns) {
    const matches = text.match(pattern);
    if (matches && matches.length > 0) {
      extractedData.passport_number = matches[0].replace(/[<>]/g, '');
      confidence += confidenceWeights.passport_number;
      break;
    }
  }

  // Extract nationality (common passport keywords)
  const nationalityPatterns = [
    /NATIONALITY[:\s]*([A-Z]+)/i,
    /NATIONALITE[:\s]*([A-Z]+)/i,
    /CITIZEN[:\s]*OF[:\s]*([A-Z\s]+)/i,
    /DZA|ALGERIA|ALGERIAN/i,
    /P<([A-Z]{3})/g // MRZ country code
  ];

  for (const pattern of nationalityPatterns) {
    const match = text.match(pattern);
    if (match) {
      if (pattern.source.includes('DZA|ALGERIA|ALGERIAN')) {
        extractedData.nationality = 'ALGERIAN';
      } else {
        extractedData.nationality = match[1]?.trim() || '';
      }
      confidence += confidenceWeights.nationality;
      break;
    }
  }

  // Extract names - look for common passport name patterns
  const namePatterns = [
    /(?:SURNAME|NOM)[:\s]*([A-Z\s]+)/i,
    /(?:GIVEN\s*NAMES?|PRENOMS?)[:\s]*([A-Z\s]+)/i,
    /([A-Z]{2,})\s+([A-Z]{2,})/g // Two consecutive capitalized words
  ];

  // Try to extract surname
  const surnameMatch = text.match(/(?:SURNAME|NOM)[:\s]*([A-Z\s]+)/i);
  if (surnameMatch) {
    extractedData.surname = surnameMatch[1].trim();
    confidence += confidenceWeights.surname;
  }

  // Try to extract given names
  const givenNameMatch = text.match(/(?:GIVEN\s*NAMES?|PRENOMS?)[:\s]*([A-Z\s]+)/i);
  if (givenNameMatch) {
    extractedData.name = givenNameMatch[1].trim();
    confidence += confidenceWeights.name;
  }

  // If specific patterns didn't work, try to extract from MRZ or general patterns
  if (!extractedData.name || !extractedData.surname) {
    // Look for MRZ format: P<COUNTRY_CODE<<SURNAME<<GIVEN_NAMES
    const mrzMatch = text.match(/P<[A-Z]{3}([A-Z<]+)<<([A-Z<]+)/);
    if (mrzMatch) {
      extractedData.surname = mrzMatch[1].replace(/</g, ' ').trim();
      extractedData.name = mrzMatch[2].replace(/</g, ' ').trim();
      confidence += confidenceWeights.surname + confidenceWeights.name;
    }
  }

  // Extract dates (birth, issue, expiry)
  const datePatterns = [
    /(\d{2}[\/-]\d{2}[\/-]\d{4})/g,
    /(\d{2}\s[A-Z]{3}\s\d{4})/g,
    /(\d{4}[\/-]\d{2}[\/-]\d{2})/g
  ];

  const foundDates = [];
  for (const pattern of datePatterns) {
    const matches = text.match(pattern);
    if (matches) {
      foundDates.push(...matches);
    }
  }

  // Try to assign dates based on context
  lines.forEach(line => {
    const upperLine = line.toUpperCase();
    
    if ((upperLine.includes('BIRTH') || upperLine.includes('NAISSANCE')) && foundDates.length > 0) {
      const dateMatch = line.match(/(\d{2}[\/-]\d{2}[\/-]\d{4}|\d{2}\s[A-Z]{3}\s\d{4})/);
      if (dateMatch) {
        extractedData.date_of_birth = dateMatch[1];
        confidence += confidenceWeights.date_of_birth;
      }
    }
    
    if ((upperLine.includes('ISSUE') || upperLine.includes('DELIVRANCE')) && foundDates.length > 1) {
      const dateMatch = line.match(/(\d{2}[\/-]\d{2}[\/-]\d{4}|\d{2}\s[A-Z]{3}\s\d{4})/);
      if (dateMatch) {
        extractedData.date_of_issue = dateMatch[1];
      }
    }
    
    if ((upperLine.includes('EXPIR') || upperLine.includes('EXPIRATION')) && foundDates.length > 2) {
      const dateMatch = line.match(/(\d{2}[\/-]\d{2}[\/-]\d{4}|\d{2}\s[A-Z]{3}\s\d{4})/);
      if (dateMatch) {
        extractedData.date_of_expiry = dateMatch[1];
      }
    }
  });

  // Extract sex/gender
  const sexMatch = text.match(/(?:SEX|SEXE)[:\s]*([MF])/i);
  if (sexMatch) {
    extractedData.sex = sexMatch[1].toUpperCase();
    confidence += confidenceWeights.sex;
  }

  // Extract place of birth
  const birthPlaceMatch = text.match(/(?:PLACE\s*OF\s*BIRTH|LIEU\s*DE\s*NAISSANCE)[:\s]*([A-Z\s]+)/i);
  if (birthPlaceMatch) {
    extractedData.place_of_birth = birthPlaceMatch[1].trim();
  }

  // Calculate overall confidence percentage
  extractedData.confidence = Math.min(100, (confidence / 100) * 100);

  // Clean up extracted data
  Object.keys(extractedData).forEach(key => {
    if (typeof extractedData[key] === 'string') {
      extractedData[key] = extractedData[key].replace(/[<>]/g, '').trim();
    }
  });

  return extractedData;
};

/**
 * Validate and format extracted passport data
 * @param {Object} data - Extracted passport data
 * @returns {Object} Validated and formatted data
 */
export const validatePassportData = (data) => {
  const validated = { ...data };
  
  // Format passport number
  if (validated.passport_number) {
    validated.passport_number = validated.passport_number.replace(/[^A-Z0-9]/g, '');
  }
  
  // Format names
  if (validated.name) {
    validated.name = validated.name.split(' ').map(word => 
      word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    ).join(' ');
  }
  
  if (validated.surname) {
    validated.surname = validated.surname.split(' ').map(word => 
      word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    ).join(' ');
  }
  
  // Format nationality
  if (validated.nationality) {
    validated.nationality = validated.nationality.charAt(0).toUpperCase() + 
                           validated.nationality.slice(1).toLowerCase();
  }
  
  return validated;
};

/**
 * Check if image appears to be a passport
 * @param {File|string} imageSource - Image file or base64 data URL
 * @returns {Promise<boolean>} Whether image appears to be a passport
 */
export const isPassportImage = async (imageSource) => {
  try {
    const { data: { text } } = await Tesseract.recognize(imageSource, 'eng', {
      logger: () => {}, // Silent processing for quick check
    });
    
    const passportKeywords = [
      'PASSPORT', 'PASSEPORT', 'NATIONALITY', 'NATIONALITE',
      'PLACE OF BIRTH', 'LIEU DE NAISSANCE', 'DATE OF BIRTH',
      'DATE DE NAISSANCE', 'P<', 'REPUBLIC', 'REPUBLIQUE'
    ];
    
    const upperText = text.toUpperCase();
    const keywordCount = passportKeywords.filter(keyword => 
      upperText.includes(keyword)
    ).length;
    
    return keywordCount >= 2; // At least 2 passport-related keywords found
    
  } catch (error) {
    console.error('Error checking if image is passport:', error);
    return false;
  }
}; 