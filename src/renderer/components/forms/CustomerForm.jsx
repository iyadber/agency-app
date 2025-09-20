import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import PassportScanModal from '../modals/PassportScanModal';

const CustomerForm = ({ customer = null, onSubmit, isSubmitting = false }) => {
  const { t } = useTranslation();
  const formRef = useRef(null);
  const fileInputRef = useRef(null);
  
  const [errors, setErrors] = useState({});
  const [isPassportChecking, setIsPassportChecking] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(customer?.image_path || null);
  const [isPassportScanModalOpen, setIsPassportScanModalOpen] = useState(false);

  // Initialize form data if customer is provided (edit mode)
  useEffect(() => {
    if (customer) {
      // Set input values directly using DOM
      if (formRef.current) {
        const form = formRef.current;
        form.name.value = customer.name || '';
        form.surname.value = customer.surname || '';
        form.passport_number.value = customer.passport_number || '';
        form.phone_number.value = customer.phone_number || '';
        form.email.value = customer.email || '';
      }
      // Set image preview if customer has an image
      if (customer.image_path) {
        setImagePreview(customer.image_path);
      }
    }
  }, [customer]);

  // Handle image file selection
  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      // Validate file type
      if (!file.type.startsWith('image/')) {
        setErrors(prev => ({
          ...prev,
          image: t('validation.invalidImageType')
        }));
        return;
      }

      // Validate file size (5MB max)
      if (file.size > 5 * 1024 * 1024) {
        setErrors(prev => ({
          ...prev,
          image: t('validation.imageTooLarge')
        }));
        return;
      }

      // Clear any previous image errors
      if (errors.image) {
        setErrors(prev => ({
          ...prev,
          image: null
        }));
      }

      setSelectedImage(file);

      // Create preview
      const reader = new FileReader();
      reader.onload = (e) => {
        setImagePreview(e.target.result);
      };
      reader.readAsDataURL(file);
    }
  };

  // Remove selected image
  const handleRemoveImage = () => {
    setSelectedImage(null);
    setImagePreview(customer?.image_path || null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    // Clear image errors
    if (errors.image) {
      setErrors(prev => ({
        ...prev,
        image: null
      }));
    }
  };

  // Handle passport scan data
  const handlePassportDataExtracted = (passportData) => {
    // Fill the form with extracted data
    if (formRef.current) {
      const form = formRef.current;
      if (passportData.name) form.name.value = passportData.name;
      if (passportData.surname) form.surname.value = passportData.surname;
      if (passportData.passport_number) form.passport_number.value = passportData.passport_number;
    }

    // Set the image
    if (passportData.image_data) {
      setImagePreview(passportData.image_data);
      // Convert base64 back to File object for consistency
      if (passportData.image_data.startsWith('data:')) {
        fetch(passportData.image_data)
          .then(res => res.blob())
          .then(blob => {
            const file = new File([blob], passportData.image_name || 'passport.jpg', {
              type: blob.type
            });
            setSelectedImage(file);
          })
          .catch(err => console.error('Error converting image:', err));
      }
    }

    // Clear any previous errors
    setErrors({});
  };

  // Form input change handler to clear errors
  const handleChange = (e) => {
    const { name } = e.target;
    
    // Clear errors when user types
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: null
      }));
    }
  };

  // Check if passport number is unique
  const checkPassportUniqueness = async (passportNumber) => {
    if (!passportNumber || (customer && customer.passport_number === passportNumber)) {
      return true;
    }
    
    try {
      setIsPassportChecking(true);
      // Call API to check if passport exists
      const result = await window.api.customers.checkPassport(passportNumber);
      setIsPassportChecking(false);
      return !result.exists;
    } catch (error) {
      console.error('Error checking passport uniqueness:', error);
      setIsPassportChecking(false);
      return true; // Assume unique if check fails
    }
  };

  // Form validation
  const validateForm = async (formData) => {
    const newErrors = {};
    
    // Name validation
    if (!formData.name.trim()) {
      newErrors.name = t('validation.required');
    }
    
    // Surname validation
    if (!formData.surname.trim()) {
      newErrors.surname = t('validation.required');
    }
    
    // Passport number validation
    if (!formData.passport_number.trim()) {
      newErrors.passport_number = t('validation.required');
    } else {
      // Check passport uniqueness
      const isUnique = await checkPassportUniqueness(formData.passport_number);
      if (!isUnique) {
        newErrors.passport_number = t('validation.uniquePassport');
      }
    }
    
    // Phone number validation
    if (formData.phone_number && !/^[\d\s\+\-\(\)]{8,20}$/.test(formData.phone_number)) {
      newErrors.phone_number = t('validation.phone');
    }
    
    // Email validation
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = t('validation.email');
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Form submission handler
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Get form data directly from the form
    const formData = {
      name: formRef.current.name.value,
      surname: formRef.current.surname.value,
      passport_number: formRef.current.passport_number.value,
      phone_number: formRef.current.phone_number.value,
      email: formRef.current.email.value
    };

    // Handle image upload if a new image was selected
    if (selectedImage) {
      try {
        // Convert image to base64 or save to file system
        const reader = new FileReader();
        const imageDataPromise = new Promise((resolve, reject) => {
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(selectedImage);
        });
        
        const imageData = await imageDataPromise;
        formData.image_data = imageData;
        formData.image_name = selectedImage.name;
      } catch (error) {
        console.error('Error processing image:', error);
        setErrors(prev => ({
          ...prev,
          image: t('validation.imageProcessingError')
        }));
        return;
      }
    } else if (!selectedImage && customer?.image_path) {
      // Keep existing image if no new image selected
      formData.image_path = customer.image_path;
    }
    
    // Validate form
    const isValid = await validateForm(formData);
    
    if (isValid) {
      onSubmit(formData);
    }
  };

  // Input field component for consistent styling
  const InputField = ({ id, name, defaultValue = "", label, type = "text", required = false, error, disabled = false, icon = null, placeholder = null, rightElement = null }) => (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
        {label} {required && <span className="text-primary-500">*</span>}
      </label>
      <div className="relative">
        {icon && (
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            {icon}
          </div>
        )}
        <input
          type={type}
          id={id}
          name={name}
          defaultValue={defaultValue}
          onChange={handleChange}
          className={`
            block w-full ${icon ? 'pl-10' : 'px-4'} py-2.5 
            bg-white dark:bg-gray-800 
            border ${error ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'} 
            rounded-lg
            shadow-sm
            placeholder-gray-400
            focus:outline-none
            focus:ring-2
            focus:ring-primary-500/50
            focus:border-primary-500
            dark:text-white
            dark:focus:ring-primary-500/30
            transition-all duration-200
          `}
          disabled={disabled}
          placeholder={placeholder}
        />
        {rightElement}
        {error && (
          <p className="mt-1 text-sm text-red-500 flex items-center">
            <svg className="w-3.5 h-3.5 mr-1 inline" fill="currentColor" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2h2a1 1 0 000-2H9z" clipRule="evenodd" />
            </svg>
            {error}
          </p>
        )}
      </div>
    </div>
  );

  return (
    <>
    <form id="customerForm" ref={formRef} onSubmit={handleSubmit} className="space-y-6">
      {/* Customer Image Upload Section */}
      <div className="border-b border-gray-200 dark:border-gray-700 pb-6">
        <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
          {t('customer.imagePreview')}
        </h3>
        <div className="flex items-start space-x-6">
          {/* Image Preview */}
          <div className="flex-shrink-0">
            <div className="relative w-24 h-24 rounded-full overflow-hidden bg-gray-100 dark:bg-gray-800 border-2 border-gray-300 dark:border-gray-600">
              {imagePreview ? (
                <img
                  src={imagePreview}
                  alt={t('customer.imagePreview')}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.target.onerror = null;
                    setImagePreview(null);
                  }}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </div>
              )}
            </div>
          </div>

          {/* Image Upload Controls */}
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isSubmitting}
                className="inline-flex items-center px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                {imagePreview ? t('customer.changeImage') : t('customer.selectImage')}
              </button>

              <button
                type="button"
                onClick={() => setIsPassportScanModalOpen(true)}
                disabled={isSubmitting}
                className="inline-flex items-center px-4 py-2 border border-blue-300 dark:border-blue-600 rounded-md shadow-sm text-sm font-medium text-blue-700 dark:text-blue-300 bg-white dark:bg-gray-800 hover:bg-blue-50 dark:hover:bg-blue-900/20 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                {t('customer.scanPassport')}
              </button>

              {imagePreview && (
                <button
                  type="button"
                  onClick={handleRemoveImage}
                  disabled={isSubmitting}
                  className="inline-flex items-center px-4 py-2 border border-red-300 dark:border-red-600 rounded-md shadow-sm text-sm font-medium text-red-700 dark:text-red-300 bg-white dark:bg-gray-800 hover:bg-red-50 dark:hover:bg-red-900/20 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                  {t('customer.removeImage')}
                </button>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              className="hidden"
              disabled={isSubmitting}
            />

            <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
              {t('validation.imageFormats')} (JPG, PNG, GIF) - Max 5MB
            </p>

            {errors.image && (
              <p className="mt-1 text-sm text-red-500 flex items-center">
                <svg className="w-3.5 h-3.5 mr-1 inline" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2h2a1 1 0 000-2H9z" clipRule="evenodd" />
                </svg>
                {errors.image}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Name */}
        <InputField
          id="name"
          name="name"
          defaultValue={customer?.name || ""}
          label={t('customer.name')}
          required={true}
          error={errors.name}
          disabled={isSubmitting}
        />

        {/* Surname */}
        <InputField
          id="surname"
          name="surname"
          defaultValue={customer?.surname || ""}
          label={t('customer.surname')}
          required={true}
          error={errors.surname}
          disabled={isSubmitting}
        />

        {/* Passport Number */}
        <InputField
          id="passport_number"
          name="passport_number"
          defaultValue={customer?.passport_number || ""}
          label={t('customer.passportNumber')}
          required={true}
          error={errors.passport_number}
          disabled={isSubmitting || isPassportChecking}
          rightElement={isPassportChecking ? (
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              <div className="animate-spin rounded-full h-5 w-5 border-2 border-primary-500 border-t-transparent"></div>
            </div>
          ) : null}
        />

        {/* Phone Number */}
        <InputField
          id="phone_number"
          name="phone_number"
          defaultValue={customer?.phone_number || ""}
          label={t('customer.phoneNumber')}
          error={errors.phone_number}
          disabled={isSubmitting}
        />

        {/* Email */}
        <div className="md:col-span-2">
          <InputField
            id="email"
            name="email"
            defaultValue={customer?.email || ""}
            label={t('customer.email')}
            type="email"
            error={errors.email}
            disabled={isSubmitting}
            placeholder="example@email.com"
            icon={
              <svg className="h-5 w-5 text-gray-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                <path d="M2.003 5.884L10 9.882l7.997-3.998A2 2 0 0016 4H4a2 2 0 00-1.997 1.884z" />
                <path d="M18 8.118l-8 4-8-4V14a2 2 0 002 2h12a2 2 0 002-2V8.118z" />
              </svg>
            }
          />
        </div>
      </div>
    </form>

    {/* Passport Scan Modal */}
    <PassportScanModal
      isOpen={isPassportScanModalOpen}
      onClose={() => setIsPassportScanModalOpen(false)}
      onDataExtracted={handlePassportDataExtracted}
    />
    </>
  );
};

export default React.memo(CustomerForm); 