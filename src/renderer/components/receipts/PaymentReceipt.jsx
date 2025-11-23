import React, { forwardRef } from 'react';
import { useTranslation } from 'react-i18next';
import logo from '../../assets/logo.png';

const PaymentReceipt = forwardRef(({ payment, allPayments = [], companyInfo, template = 'standard', preferences = {}, customSettings = null }, ref) => {
  const { t } = useTranslation();
  const [logoPath, setLogoPath] = React.useState(null);
  
  // Load logo path on mount
  React.useEffect(() => {
    const loadLogoPath = async () => {
      try {
        const path = await window.api?.settings?.getLogoPath();
        setLogoPath(path || logo);
      } catch (error) {
        console.error('Error loading logo path:', error);
        setLogoPath(logo);
      }
    };
    loadLogoPath();
  }, []);
  
  // Make sure we have valid data
  if (!payment || !payment.reservation) {
    return (
      <div ref={ref} className="bg-white p-8 text-center">
        <p>{t('common.noData')}</p>
      </div>
    );
  }
  
  // Format date for Arabic
  const formatDate = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('ar-DZ');
  };
  
  // Format currency in DZD (Algerian Dinar)
  const formatCurrency = (amount) => {
    if (!amount) return '0.00 د.ج';
    return `${amount.toFixed(2)} د.ج`;
  };
  
  // Get customers from reservation
  const getCustomers = () => {
    if (!payment.reservation?.customers || payment.reservation.customers.length === 0) {
      return [{ name: 'غير محدد', surname: '' }];
    }
    
    return payment.reservation.customers.map(({ customer }) => customer);
  };
  
  // Calculate total paid so far - Updated to use same logic as RecipesPage
  const calculateTotalPaid = () => {
    if (!payment.reservation || !allPayments.length) {
      return payment.amount || 0;
    }
    
    // Use same logic as RecipesPage: filter all payments by reservation_id and verification_status
    const reservationPayments = allPayments.filter(p => 
      p.reservation_id === payment.reservation.id && 
      p.verification_status !== 'rejected'
    );
    
    // Sort by payment date
    const sortedPayments = reservationPayments.sort((a, b) => 
      new Date(a.payment_date) - new Date(b.payment_date)
    );
    
    // Find cumulative sum up to and including this payment
    let cumulativeSum = 0;
    for (const p of sortedPayments) {
      cumulativeSum += parseFloat(p.amount) || 0;
      if (p.id === payment.id) break;
    }
    
    return cumulativeSum;
  };
  
  // Get remaining balance from reservation data
  const getRemainingBalance = () => {
    if (!payment.reservation) {
      return 0;
    }
    
    // Use the pre-calculated remaining_balance field if available
    if (payment.reservation.remaining_balance !== undefined) {
      return payment.reservation.remaining_balance;
    }
    
    // Calculate using cumulative logic: adjusted_price - total paid up to this payment
    const totalPaidUpToThisPayment = calculateTotalPaid();
    return Math.max(0, (payment.reservation.adjusted_price || 0) - totalPaidUpToThisPayment);
  };
  
  // Get receipt number from payment data
  const getReceiptNumber = () => {
    // Use the recipe number from payment, or fallback to payment ID
    return payment.recipe_number || `#${payment.id}`;
  };
  
  // Get room type in Arabic
  const getRoomTypeArabic = (roomType) => {
    if (!roomType) return '-';
    const roomTypes = {
      1: 'غرفة مفردة',
      2: 'غرفة مزدوجة', 
      3: 'غرفة ثلاثية',
      4: 'غرفة رباعية',
      5: 'غرفة عائلية'
    };
    return roomTypes[roomType] || `غرفة نوع ${roomType}`;
  };
  
  // Get food option in Arabic
  const getFoodOptionArabic = (foodOption) => {
    if (!foodOption) return '-';
    const foodOptions = {
      'breakfast': 'الإفطار فقط',
      'halfBoard': 'نصف إقامة',
      'fullBoard': 'إقامة كاملة',
      'allInclusive': 'شامل كليًا'
    };
    return foodOptions[foodOption] || foodOption;
  };
  
  const customers = getCustomers();
  const totalPaid = calculateTotalPaid();
  const remainingBalance = getRemainingBalance();
  const customerName = customers.map(c => `${c.name || ''} ${c.surname || ''}`).join(', ');

  // Get template-specific styles and layout
  const getTemplateConfig = () => {
    switch (template) {
      case 'compact':
        return {
          fontSize: '12px',
          padding: '5mm',
          lineHeight: '1.3',
          width: '120mm',
          minHeight: '80mm',
          showLogo: true,
          showDetails: false,
          showQR: false,
          headerPadding: '5px',
          sectionSpacing: '8px'
        };
      case 'detailed':
        return {
          fontSize: '13px',
          padding: '20mm',
          lineHeight: '1.6',
          width: '210mm',
          minHeight: '250mm',
          showLogo: true,
          showDetails: true,
          showQR: true,
          headerPadding: '15px',
          sectionSpacing: '20px'
        };
      case 'custom':
        return customSettings ? {
          fontSize: customSettings.layout.fontSize,
          padding: customSettings.layout.padding,
          lineHeight: customSettings.layout.lineHeight,
          width: customSettings.layout.width,
          minHeight: customSettings.layout.height === 'auto' ? '200mm' : customSettings.layout.height,
          fontFamily: customSettings.layout.fontFamily,
          backgroundColor: customSettings.layout.backgroundColor,
          showLogo: customSettings.logo.visible,
          showDetails: true,
          showQR: customSettings.content.qrCode.visible,
          headerPadding: customSettings.spacing.elementMargin,
          sectionSpacing: customSettings.spacing.sectionMargin,
          customSettings // Pass the entire custom settings for detailed control
        } : {
          fontSize: '12px',
          padding: '15mm',
          lineHeight: '1.4',
          width: '210mm',
          minHeight: '200mm',
          showLogo: true,
          showDetails: true,
          showQR: false,
          headerPadding: '15px',
          sectionSpacing: '15px'
        };
      default: // standard
        return {
          fontSize: '12px',
          padding: '15mm',
          lineHeight: '1.4',
          width: '210mm',
          minHeight: '200mm',
          showLogo: true,
          showDetails: true,
          showQR: preferences.includeQRCode,
          headerPadding: '15px',
          sectionSpacing: '15px'
        };
    }
  };

  const templateConfig = getTemplateConfig();

  // Helper function to get logo size for custom template
  const getLogoSize = () => {
    if (template === 'custom' && templateConfig.customSettings) {
      const logoSettings = templateConfig.customSettings.logo;
      switch (logoSettings.size) {
        case 'small': return { width: '40px', height: '40px' };
        case 'medium': return { width: '60px', height: '60px' };
        case 'large': return { width: '80px', height: '80px' };
        case 'custom': return { width: logoSettings.customWidth, height: logoSettings.customHeight };
        default: return { width: '60px', height: '60px' };
      }
    }
    return { width: '60px', height: '60px' };
  };

  // Helper function to get alignment styles
  const getAlignmentStyle = (alignment) => {
    switch (alignment) {
      case 'left': return 'flex-start';
      case 'center': return 'center';
      case 'right': return 'flex-end';
      default: return 'flex-start';
    }
  };

  // Generate QR code data
  const generateQRData = () => {
    const receiptData = {
      type: 'PAYMENT_RECEIPT',
      receiptNo: getReceiptNumber(),
      paymentId: payment.id,
      amount: `${payment.amount} DZD`,
      date: formatDate(payment.payment_date),
      customer: customerName,
      company: companyInfo?.name || 'وكالة مسيكة تور للسياحة والأسفار',
      trip: payment.reservation?.trip?.location || '',
      method: payment.payment_method,
      email: companyInfo?.email || '',
      phone: companyInfo?.phone || '',
      verified: true,
      timestamp: new Date().toISOString()
    };
    
         // Create a more readable format for QR code
     const qrText = `Receipt Verification
Receipt No: ${receiptData.receiptNo}
Amount: ${receiptData.amount}
Date: ${receiptData.date}
Customer: ${receiptData.customer}
Trip: ${receiptData.trip}
Method: ${receiptData.method}
Company: ${receiptData.company}
Contact: ${receiptData.phone}${receiptData.email ? `
Email: ${receiptData.email}` : ''}${companyInfo?.website ? `
Website: ${companyInfo.website}` : ''}
Verified: ${receiptData.timestamp}`;
    
    return qrText;
  };

  // Generate QR code URL using an online API
  const getQRCodeURL = () => {
    const qrData = encodeURIComponent(generateQRData());
    // Using QR Server API - free and reliable
    // Size 120x120 for better readability, with error correction level M
    return `https://api.qrserver.com/v1/create-qr-code/?size=120x120&ecc=M&data=${qrData}`;
  };
  
  return (
        <div ref={ref} className="bg-white" style={{ 
      width: template === 'custom' && templateConfig.customSettings ? templateConfig.customSettings.layout.width : templateConfig.width, 
      minHeight: template === 'custom' && templateConfig.customSettings ? 
        (templateConfig.customSettings.layout.height === 'auto' ? 'auto' : templateConfig.customSettings.layout.height) : templateConfig.minHeight, 
      margin: '0 auto',
      padding: template === 'custom' && templateConfig.customSettings ? templateConfig.customSettings.layout.padding : templateConfig.padding,
      fontFamily: template === 'custom' && templateConfig.customSettings ? templateConfig.customSettings.layout.fontFamily : 'Arial, sans-serif',
      fontSize: template === 'custom' && templateConfig.customSettings ? templateConfig.customSettings.layout.fontSize : templateConfig.fontSize,
      lineHeight: template === 'custom' && templateConfig.customSettings ? templateConfig.customSettings.layout.lineHeight : templateConfig.lineHeight,
      direction: 'rtl',
      backgroundColor: template === 'custom' && templateConfig.customSettings ? templateConfig.customSettings.layout.backgroundColor : '#ffffff',
      border: template === 'custom' && templateConfig.customSettings ? 
        `${templateConfig.customSettings.layout.borderWidth} ${templateConfig.customSettings.layout.borderStyle} ${templateConfig.customSettings.layout.borderColor}` : 'none'
    }}>
      {/* Custom Header - Only for custom template */}
      {template === 'custom' && templateConfig.customSettings?.header.visible && templateConfig.customSettings.header.customText && (
        <div style={{
          backgroundColor: templateConfig.customSettings.header.backgroundColor,
          padding: templateConfig.customSettings.header.padding,
          borderBottom: templateConfig.customSettings.header.borderBottom,
          marginBottom: templateConfig.customSettings.spacing.sectionMargin,
          textAlign: templateConfig.customSettings.header.alignment,
          fontSize: templateConfig.customSettings.header.fontSize,
          fontWeight: templateConfig.customSettings.header.fontWeight,
          color: templateConfig.customSettings.header.color
        }}>
          {templateConfig.customSettings.header.customText}
        </div>
      )}

      {/* Header with company info and logo placeholder */}
      <div style={{ 
        display: 'flex', 
        justifyContent: template === 'compact' ? 'space-between' : 'space-between', 
        alignItems: 'flex-start',
        marginBottom: template === 'custom' && templateConfig.customSettings ? 
          templateConfig.customSettings.spacing.sectionMargin : templateConfig.sectionSpacing, 
        borderBottom: template === 'compact' ? '1px solid #000' : '2px solid #000', 
        paddingBottom: template === 'custom' && templateConfig.customSettings ? 
          templateConfig.customSettings.spacing.elementMargin : templateConfig.headerPadding
      }}>
        {/* Company Logo - Responsive to template */}
        {templateConfig.showLogo && (
          <div style={{ 
            ...getLogoSize(),
            borderRadius: template === 'compact' ? '4px' : '8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#f0f8ff',
            flexShrink: 0,
            overflow: 'hidden',
            marginBottom: template === 'custom' && templateConfig.customSettings ? templateConfig.customSettings.logo.marginBottom : '0px',
            alignSelf: template === 'custom' && templateConfig.customSettings ? getAlignmentStyle(templateConfig.customSettings.logo.alignment) : 'flex-start'
          }}>
            <img 
              src={logoPath}
              alt="Company Logo"
              style={{ 
                ...getLogoSize(),
                objectFit: 'contain'
              }}
              onError={(e) => {
                // Fallback to text if logo fails to load
              e.target.style.display = 'none';
              e.target.nextSibling.style.display = 'flex';
            }}
          />
          <div style={{ 
            display: 'none',
            alignItems: 'center',
            justifyContent: 'center',
            width: '100%',
            height: '100%',
            fontSize: template === 'compact' ? '6px' : '8px', 
            fontWeight: 'bold',
            border: template === 'compact' ? '1px solid #333' : '2px solid #333',
            borderRadius: template === 'compact' ? '4px' : '8px',
            backgroundColor: '#f8f9fa',
            color: '#333',
            textAlign: 'center',
            lineHeight: '1.2'
          }}>
            {companyInfo?.name?.split(' ').map(word => word[0]).join('').toUpperCase().slice(0, 3) || 'LOGO'}
          </div>
        </div>
        )}
        
        {/* Company details - Right side */}
        <div style={{ 
          textAlign: template === 'compact' ? 'right' : 'right', 
          flex: 1, 
          marginRight: template === 'compact' ? '8px' : '15px' 
        }}>
          {/* Company name */}
          {(template !== 'custom' || (template === 'custom' && templateConfig.customSettings?.companyName.visible)) && (
            <h1 style={{ 
              fontSize: template === 'custom' && templateConfig.customSettings ? 
                templateConfig.customSettings.companyName.fontSize : 
                (template === 'compact' ? '12px' : (template === 'detailed' ? '20px' : '18px')), 
              fontWeight: template === 'custom' && templateConfig.customSettings ? 
                templateConfig.customSettings.companyName.fontWeight : 'bold', 
              margin: template === 'custom' && templateConfig.customSettings ? 
                `0 0 ${templateConfig.customSettings.companyName.marginBottom} 0` : 
                (template === 'compact' ? '0 0 4px 0' : '0 0 8px 0'),
              color: template === 'custom' && templateConfig.customSettings ? 
                templateConfig.customSettings.companyName.color : '#000',
              textAlign: template === 'custom' && templateConfig.customSettings ? 
                templateConfig.customSettings.companyName.alignment : 'right',
              textTransform: template === 'custom' && templateConfig.customSettings ? 
                templateConfig.customSettings.companyName.textTransform : 'none'
            }}>
              {template === 'compact' ? (companyInfo?.compactName || 'مسيكة تور') : (companyInfo?.name || 'وكالة مسيكة تور للسياحة والأسفار')}
            </h1>
          )}
          
          {template !== 'compact' && (
            <>
              <p style={{ 
                fontSize: template === 'detailed' ? '16px' : '14px', 
                margin: '0 0 10px 0', 
                fontWeight: 'bold' 
              }}>
                MESSIKA TOUR
              </p>
              
              {/* Contact information */}
              <div style={{ 
                fontSize: template === 'detailed' ? '12px' : '10px', 
                lineHeight: '1.4' 
              }}>
                <p style={{ margin: '2px 0' }}>
                  الهاتف - {companyInfo?.phone || '027 92 35 49/0660 428 582/0554 099 851'}
                </p>
                <p style={{ margin: '2px 0' }}>
                  {companyInfo?.address || 'الجلفة - شارع الأمير عبد القادر (مقابل الخطوط الجوية الجزائرية)'}
                </p>
                {companyInfo?.email && (
                  <p style={{ margin: '2px 0' }}>
                    {companyInfo.email}
                  </p>
                )}
                {companyInfo?.website && (
                  <p style={{ margin: '2px 0' }}>
                    {companyInfo.website}
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </div>
      
      {/* Receipt number and title */}
      <div style={{ 
        display: 'flex', 
        justifyContent: template === 'compact' ? 'center' : 'space-between', 
        alignItems: 'center', 
        marginBottom: template === 'custom' && templateConfig.customSettings ? 
          templateConfig.customSettings.spacing.sectionMargin : templateConfig.sectionSpacing,
        flexDirection: template === 'compact' ? 'column' : 'row',
        gap: template === 'compact' ? '5px' : '0'
      }}>
        {/* Receipt Number */}
        {(template !== 'custom' || (template === 'custom' && templateConfig.customSettings?.content.receiptNumber.visible)) && (
          <div style={{ 
            border: template === 'compact' ? '1px solid #000' : '2px solid #000', 
            padding: template === 'compact' ? '3px 8px' : '6px 12px',
            fontSize: template === 'custom' && templateConfig.customSettings ? 
              templateConfig.customSettings.content.receiptNumber.fontSize :
              (template === 'compact' ? '9px' : (template === 'detailed' ? '16px' : '14px')),
            fontWeight: template === 'custom' && templateConfig.customSettings ? 
              templateConfig.customSettings.content.receiptNumber.fontWeight : 'bold',
            color: template === 'custom' && templateConfig.customSettings ? 
              templateConfig.customSettings.content.receiptNumber.color : '#000',
            order: template === 'compact' ? 2 : 1
          }}>
            رقم: {getReceiptNumber()}
          </div>
        )}
        <h2 style={{ 
          fontSize: template === 'compact' ? '11px' : (template === 'detailed' ? '20px' : '18px'), 
          fontWeight: 'bold',
          margin: 0,
          textDecoration: 'underline',
          order: template === 'compact' ? 1 : 2
        }}>
          وصل استلام
        </h2>
      </div>

      {/* Date Section */}
      {(template !== 'custom' || (template === 'custom' && templateConfig.customSettings?.content.date.visible)) && (
        <div style={{ 
          marginBottom: template === 'custom' && templateConfig.customSettings ? 
            templateConfig.customSettings.spacing.sectionMargin : templateConfig.sectionSpacing, 
          textAlign: 'right',
          fontSize: template === 'custom' && templateConfig.customSettings ? 
            templateConfig.customSettings.content.date.fontSize : 
            (template === 'compact' ? '8px' : '12px'),
          fontWeight: template === 'custom' && templateConfig.customSettings ? 
            templateConfig.customSettings.content.date.fontWeight : 'normal',
          color: template === 'custom' && templateConfig.customSettings ? 
            templateConfig.customSettings.content.date.color : '#000'
        }}>
          التاريخ: {formatDate(payment.payment_date)}
        </div>
      )}
      
      {/* Receipt content */}
      <div style={{ 
        marginBottom: template === 'custom' && templateConfig.customSettings ? 
          templateConfig.customSettings.spacing.sectionMargin : templateConfig.sectionSpacing, 
        fontSize: template === 'custom' && templateConfig.customSettings ? 
          templateConfig.customSettings.layout.fontSize : 
          (template === 'compact' ? '8px' : (template === 'detailed' ? '14px' : '13px')), 
        lineHeight: template === 'custom' && templateConfig.customSettings ? 
          templateConfig.customSettings.layout.lineHeight : 
          (template === 'compact' ? '1.3' : '1.6')
      }}>
        {/* Customer Information */}
        {(template !== 'custom' || (template === 'custom' && templateConfig.customSettings?.content.customerInfo.visible)) && (
          <div style={{ 
            marginBottom: template === 'custom' && templateConfig.customSettings ? 
              templateConfig.customSettings.spacing.elementMargin : 
              (template === 'compact' ? '6px' : '12px'), 
            display: 'flex', 
            alignItems: 'center',
            fontSize: template === 'custom' && templateConfig.customSettings ? 
              templateConfig.customSettings.content.customerInfo.fontSize : 'inherit',
            fontWeight: template === 'custom' && templateConfig.customSettings ? 
              templateConfig.customSettings.content.customerInfo.fontWeight : 'normal',
            color: template === 'custom' && templateConfig.customSettings ? 
              templateConfig.customSettings.content.customerInfo.color : '#000'
          }}>
            <span style={{ 
              minWidth: template === 'compact' ? '60px' : '100px',
              fontSize: template === 'compact' ? '7px' : 'inherit'
            }}>
              {template === 'compact' ? 'من:' : 'استلمنا من السيدة:'}
            </span>
            <div style={{ 
              flex: 1, 
              borderBottom: '1px dotted #000', 
              paddingBottom: '2px',
              marginLeft: template === 'compact' ? '4px' : '8px',
              marginRight: template === 'compact' ? '4px' : '8px',
              fontWeight: 'bold'
            }}>
              {customerName}
            </div>
          </div>
        )}
        
        {/* Payment Information */}
        {(template !== 'custom' || (template === 'custom' && templateConfig.customSettings?.content.paymentInfo.visible)) && (
          <div style={{ 
            marginBottom: template === 'custom' && templateConfig.customSettings ? 
              templateConfig.customSettings.spacing.elementMargin : 
              (template === 'compact' ? '6px' : '12px'), 
            display: 'flex', 
            alignItems: 'center',
            fontSize: template === 'custom' && templateConfig.customSettings ? 
              templateConfig.customSettings.content.paymentInfo.fontSize : 'inherit',
            fontWeight: template === 'custom' && templateConfig.customSettings ? 
              templateConfig.customSettings.content.paymentInfo.fontWeight : 'normal',
            color: template === 'custom' && templateConfig.customSettings ? 
              templateConfig.customSettings.content.paymentInfo.color : '#000'
          }}>
            <span style={{ 
              minWidth: template === 'compact' ? '60px' : '100px',
              fontSize: template === 'compact' ? '7px' : 'inherit'
            }}>
              {template === 'compact' ? 'المبلغ:' : 'مبلغ قدره:'}
            </span>
            <div style={{ 
              flex: 1, 
              borderBottom: '1px dotted #000', 
              paddingBottom: '2px',
              marginLeft: template === 'compact' ? '4px' : '8px',
              marginRight: template === 'compact' ? '4px' : '8px',
              fontWeight: 'bold',
              textAlign: 'center'
            }}>
              {formatCurrency(payment.amount)}
            </div>
            <span style={{ marginLeft: template === 'compact' ? '4px' : '8px' }}>دج</span>
          </div>
        )}
        
        {/* Balance Information */}
        {(template !== 'custom' || (template === 'custom' && templateConfig.customSettings?.content.balanceInfo.visible)) && template !== 'compact' && (
          <>
            {/* Due amount */}
            <div style={{ 
              marginBottom: '12px', 
              display: 'flex', 
              alignItems: 'center',
              fontSize: template === 'custom' && templateConfig.customSettings ? 
                templateConfig.customSettings.content.balanceInfo.fontSize : 'inherit',
              fontWeight: template === 'custom' && templateConfig.customSettings ? 
                templateConfig.customSettings.content.balanceInfo.fontWeight : 'normal',
              color: template === 'custom' && templateConfig.customSettings ? 
                templateConfig.customSettings.content.balanceInfo.color : '#000'
            }}>
              <span style={{ minWidth: '100px' }}>المبلغ المستحق:</span>
              <div style={{ 
                flex: 1, 
                borderBottom: '1px dotted #000', 
                paddingBottom: '2px',
                marginLeft: '8px',
                marginRight: '8px',
                fontWeight: 'bold',
                textAlign: 'center'
              }}>
                {formatCurrency(payment.reservation.adjusted_price)}
              </div>
              <span style={{ marginLeft: '8px' }}>دج</span>
            </div>
            
            {/* Remaining amount */}
            <div style={{ 
              marginBottom: '12px', 
              display: 'flex', 
              alignItems: 'center',
              fontSize: template === 'custom' && templateConfig.customSettings ? 
                templateConfig.customSettings.content.balanceInfo.fontSize : 'inherit',
              fontWeight: template === 'custom' && templateConfig.customSettings ? 
                templateConfig.customSettings.content.balanceInfo.fontWeight : 'normal',
              color: template === 'custom' && templateConfig.customSettings ? 
                templateConfig.customSettings.content.balanceInfo.color : '#000'
            }}>
              <span style={{ minWidth: '100px' }}>المبلغ المتبقي:</span>
              <div style={{ 
                flex: 1, 
                borderBottom: '1px dotted #000', 
                paddingBottom: '2px',
                marginLeft: '8px',
                marginRight: '8px',
                fontWeight: 'bold',
                textAlign: 'center'
              }}>
                {formatCurrency(remainingBalance)}
              </div>
              <span style={{ marginLeft: '8px' }}>دج</span>
            </div>
          </>
        )}
        
        {/* Trip Details */}
        {(template !== 'custom' || (template === 'custom' && templateConfig.customSettings?.content.tripDetails.visible)) && (
          <div style={{ 
            marginBottom: template === 'custom' && templateConfig.customSettings ? 
              templateConfig.customSettings.spacing.elementMargin : 
              (template === 'compact' ? '6px' : '12px'), 
            display: 'flex', 
            alignItems: 'center',
            fontSize: template === 'custom' && templateConfig.customSettings ? 
              templateConfig.customSettings.content.tripDetails.fontSize : 'inherit',
            fontWeight: template === 'custom' && templateConfig.customSettings ? 
              templateConfig.customSettings.content.tripDetails.fontWeight : 'normal',
            color: template === 'custom' && templateConfig.customSettings ? 
              templateConfig.customSettings.content.tripDetails.color : '#000'
          }}>
            <span style={{ 
              minWidth: template === 'compact' ? '60px' : '100px',
              fontSize: template === 'compact' ? '7px' : 'inherit'
            }}>
              {template === 'compact' ? 'رحلة:' : 'وذلك مقابل:'}
            </span>
            <div style={{ 
              flex: 1, 
              borderBottom: '1px dotted #000', 
              paddingBottom: '2px',
              marginLeft: template === 'compact' ? '4px' : '8px',
              marginRight: template === 'compact' ? '4px' : '8px',
              fontWeight: 'bold'
            }}>
              {template === 'compact' ? payment.reservation.trip?.location || '-' : `رحلة إلى ${payment.reservation.trip?.location || '-'}`}
            </div>
          </div>
        )}
        
        {/* Room type - Hide in compact mode unless detailed */}
        {templateConfig.showDetails && (
          <div style={{ 
            marginBottom: template === 'custom' && templateConfig.customSettings ? 
              templateConfig.customSettings.spacing.elementMargin : 
              (template === 'compact' ? '6px' : '12px'), 
            display: 'flex', 
            alignItems: 'center' 
          }}>
            <span style={{ 
              minWidth: template === 'compact' ? '60px' : '100px',
              fontSize: template === 'compact' ? '7px' : 'inherit'
            }}>
              نوع الغرفة:
            </span>
            <div style={{ 
              flex: 1, 
              borderBottom: '1px dotted #000', 
              paddingBottom: '2px',
              marginLeft: template === 'compact' ? '4px' : '8px',
              marginRight: template === 'compact' ? '4px' : '8px',
              fontWeight: 'bold'
            }}>
              {getRoomTypeArabic(payment.reservation.room_type)}
            </div>
          </div>
        )}
        
        {/* Program - Hide in compact mode unless detailed */}
        {templateConfig.showDetails && (
          <div style={{ 
            marginBottom: template === 'custom' && templateConfig.customSettings ? 
              templateConfig.customSettings.spacing.elementMargin : 
              (template === 'compact' ? '6px' : '12px'), 
            display: 'flex', 
            alignItems: 'center' 
          }}>
            <span style={{ 
              minWidth: template === 'compact' ? '60px' : '100px',
              fontSize: template === 'compact' ? '7px' : 'inherit'
            }}>
              برنامج:
            </span>
            <div style={{ 
              flex: 1, 
              borderBottom: '1px dotted #000', 
              paddingBottom: '2px',
              marginLeft: template === 'compact' ? '4px' : '8px',
              marginRight: template === 'compact' ? '4px' : '8px',
              fontWeight: 'bold'
            }}>
              {getFoodOptionArabic(payment.reservation.food_option)}
            </div>
          </div>
        )}
        
        {/* Date */}
        <div style={{ 
          marginBottom: template === 'custom' && templateConfig.customSettings ? 
            templateConfig.customSettings.spacing.elementMargin : 
            (template === 'compact' ? '6px' : '12px'), 
          display: 'flex', 
          alignItems: 'center' 
        }}>
          <span style={{ 
            minWidth: template === 'compact' ? '60px' : '100px',
            fontSize: template === 'compact' ? '7px' : 'inherit'
          }}>
            {template === 'compact' ? 'التاريخ:' : 'حجز بالجملة في:'}
          </span>
          <div style={{ 
            flex: 1, 
            borderBottom: '1px dotted #000', 
            paddingBottom: '2px',
            marginLeft: template === 'compact' ? '4px' : '8px',
            marginRight: template === 'compact' ? '4px' : '8px',
            fontWeight: 'bold'
          }}>
            {formatDate(payment.reservation.trip?.departure_date)}
          </div>
        </div>
      </div>
      
      {/* Payment Method Details */}
      {(template !== 'custom' || (template === 'custom' && templateConfig.customSettings?.content.paymentMethod.visible)) && templateConfig.showDetails ? (
        <div style={{ 
          marginBottom: template === 'custom' && templateConfig.customSettings ? 
            templateConfig.customSettings.spacing.sectionMargin : templateConfig.sectionSpacing, 
          fontSize: template === 'custom' && templateConfig.customSettings ? 
            templateConfig.customSettings.content.paymentMethod.fontSize : 
            (template === 'detailed' ? '12px' : '11px'), 
          backgroundColor: '#f9f9f9', 
          padding: template === 'detailed' ? '15px' : '10px', 
          border: '1px solid #ddd',
          fontWeight: template === 'custom' && templateConfig.customSettings ? 
            templateConfig.customSettings.content.paymentMethod.fontWeight : 'normal',
          color: template === 'custom' && templateConfig.customSettings ? 
            templateConfig.customSettings.content.paymentMethod.color : '#000'
        }}>
          <h3 style={{ 
            margin: '0 0 10px 0', 
            fontSize: template === 'detailed' ? '16px' : '14px', 
            fontWeight: 'bold' 
          }}>
            تفاصيل الدفع:
          </h3>
          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: template === 'detailed' ? '1fr 1fr' : '1fr', 
            gap: '8px' 
          }}>
            <div><strong>تاريخ الدفع:</strong> {formatDate(payment.payment_date)}</div>
            <div><strong>طريقة الدفع:</strong> {payment.payment_method === 'CCP' ? 'CCP' : payment.payment_method === 'gold' ? 'ذهب' : 'نقدًا'}</div>
            {payment.reference_number && (
              <div style={{ gridColumn: '1 / -1' }}><strong>رقم المرجع:</strong> {payment.reference_number}</div>
            )}
            {payment.notes && (
              <div style={{ gridColumn: '1 / -1' }}><strong>ملاحظات:</strong> {payment.notes}</div>
            )}
          </div>
        </div>
      ) : (template !== 'custom' || (template === 'custom' && templateConfig.customSettings?.content.paymentMethod.visible)) && (
        // Compact payment method only
        <div style={{ 
          marginBottom: template === 'custom' && templateConfig.customSettings ? 
            templateConfig.customSettings.spacing.sectionMargin : templateConfig.sectionSpacing, 
          fontSize: template === 'custom' && templateConfig.customSettings ? 
            templateConfig.customSettings.content.paymentMethod.fontSize : '8px', 
          textAlign: 'center',
          fontWeight: template === 'custom' && templateConfig.customSettings ? 
            templateConfig.customSettings.content.paymentMethod.fontWeight : 'normal',
          color: template === 'custom' && templateConfig.customSettings ? 
            templateConfig.customSettings.content.paymentMethod.color : '#000',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <span><strong>التاريخ:</strong> {formatDate(payment.payment_date)}</span>
          <span><strong>الطريقة:</strong> {payment.payment_method === 'CCP' ? 'CCP' : payment.payment_method === 'gold' ? 'ذهب' : 'نقدًا'}</span>
        </div>
      )}

      {/* QR Code section - if enabled and not compact */}
      {(template !== 'custom' ? templateConfig.showQR : (templateConfig.customSettings?.content.qrCode.visible)) && (
        <div style={{ 
          marginTop: template === 'detailed' ? '20px' : '15px',
          textAlign: template === 'custom' && templateConfig.customSettings ? 
            templateConfig.customSettings.content.qrCode.alignment : 'center',
          padding: template === 'detailed' ? '15px' : '10px',
          border: '1px dashed #999',
          backgroundColor: '#fafafa'
        }}>
          <h4 style={{ 
            margin: '0 0 10px 0', 
            fontSize: template === 'detailed' ? '12px' : '11px', 
            fontWeight: 'bold',
            color: '#333'
          }}>
            رمز التحقق الرقمي
          </h4>
          <img 
            src={getQRCodeURL()}
            alt="Receipt Verification QR Code"
            style={{ 
              width: template === 'custom' && templateConfig.customSettings ? 
                templateConfig.customSettings.content.qrCode.size : 
                (template === 'detailed' ? '120px' : '100px'), 
              height: template === 'custom' && templateConfig.customSettings ? 
                templateConfig.customSettings.content.qrCode.size : 
                (template === 'detailed' ? '120px' : '100px'), 
              margin: '0 auto 8px',
              display: 'block',
              border: '1px solid #ddd'
            }}
            onError={(e) => {
              // Fallback to text if QR code fails to load
              e.target.style.display = 'none';
              e.target.nextSibling.style.display = 'flex';
            }}
          />
          <div style={{ 
            width: template === 'custom' && templateConfig.customSettings ? 
              templateConfig.customSettings.content.qrCode.size : 
              (template === 'detailed' ? '120px' : '100px'), 
            height: template === 'custom' && templateConfig.customSettings ? 
              templateConfig.customSettings.content.qrCode.size : 
              (template === 'detailed' ? '120px' : '100px'), 
            border: '2px solid #000',
            margin: '0 auto 8px',
            display: 'none',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '10px',
            fontWeight: 'bold'
          }}>
            QR CODE
          </div>
          <p style={{ 
            margin: 0, 
            fontSize: template === 'detailed' ? '9px' : '8px', 
            color: '#666',
            lineHeight: '1.2'
          }}>
            امسح الرمز للتحقق من صحة الإيصال<br/>
            Scan to verify receipt authenticity
          </p>
        </div>
      )}

      {/* Payment Terms - if enabled and not compact */}
      {preferences.showPaymentTerms && template !== 'compact' && (
        <div style={{ 
          marginTop: template === 'detailed' ? '20px' : '15px',
          padding: template === 'detailed' ? '12px' : '10px',
          backgroundColor: '#f9f9f9',
          border: '1px solid #ddd',
          fontSize: template === 'detailed' ? '11px' : '10px'
        }}>
          <h4 style={{ 
            margin: '0 0 8px 0', 
            fontSize: template === 'detailed' ? '13px' : '11px', 
            fontWeight: 'bold' 
          }}>
            شروط وأحكام الدفع:
          </h4>
          <ul style={{ margin: 0, paddingRight: '15px', lineHeight: '1.4' }}>
            <li>جميع المدفوعات نهائية وغير قابلة للاسترداد</li>
            <li>يجب تسديد كامل المبلغ قبل تاريخ السفر</li>
            <li>في حالة الإلغاء، يتم الاحتفاظ بـ 20% من المبلغ كرسوم إدارية</li>
            <li>تطبق الشروط والأحكام العامة للوكالة</li>
          </ul>
        </div>
      )}
      
      {/* Custom Footer - Only for custom template */}
      {template === 'custom' && templateConfig.customSettings?.footer.visible && (
        <div style={{
          marginTop: templateConfig.customSettings.spacing.sectionMargin,
          backgroundColor: templateConfig.customSettings.footer.backgroundColor,
          padding: templateConfig.customSettings.footer.padding,
          borderTop: templateConfig.customSettings.footer.borderTop,
          textAlign: templateConfig.customSettings.footer.alignment,
          fontSize: templateConfig.customSettings.footer.fontSize,
          fontWeight: templateConfig.customSettings.footer.fontWeight,
          color: templateConfig.customSettings.footer.color
        }}>
          {templateConfig.customSettings.footer.customText}
        </div>
      )}

      {/* Custom Signature - Only for custom template */}
      {template === 'custom' && templateConfig.customSettings?.signature.visible ? (
        <div style={{
          marginTop: templateConfig.customSettings.signature.marginTop,
          textAlign: templateConfig.customSettings.signature.alignment,
          fontSize: templateConfig.customSettings.signature.fontSize,
          color: templateConfig.customSettings.signature.color
        }}>
          {templateConfig.customSettings.signature.showLine && (
            <div style={{
              width: templateConfig.customSettings.signature.lineWidth,
              borderTop: '1px solid #000',
              marginBottom: '5px',
              margin: '0 auto'
            }}></div>
          )}
          <p style={{ margin: 0 }}>
            {templateConfig.customSettings.signature.text}
          </p>
        </div>
      ) : (
        /* Default Signature area for other templates */
        <div style={{ 
          marginTop: template === 'compact' ? '10px' : (template === 'detailed' ? '30px' : '20px'),
          display: 'flex', 
          justifyContent: template === 'compact' ? 'center' : 'space-between',
          alignItems: 'flex-end',
          gap: template === 'compact' ? '20px' : '0'
        }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ 
              width: template === 'compact' ? '60px' : (template === 'detailed' ? '140px' : '120px'), 
              borderTop: '1px solid #000',
              marginBottom: template === 'compact' ? '3px' : '5px'
            }}></div>
            <p style={{ 
              margin: 0, 
              fontSize: template === 'compact' ? '7px' : (template === 'detailed' ? '13px' : '12px') 
            }}>
              {template === 'compact' ? 'المستلم' : 'امضاء المستلم'}
            </p>
          </div>
          
          <div style={{ textAlign: 'center' }}>
            <div style={{ 
              width: template === 'compact' ? '60px' : (template === 'detailed' ? '140px' : '120px'), 
              borderTop: '1px solid #000',
              marginBottom: template === 'compact' ? '3px' : '5px'
            }}></div>
            <p style={{ 
              margin: 0, 
              fontSize: template === 'compact' ? '7px' : (template === 'detailed' ? '13px' : '12px') 
            }}>
              {template === 'compact' ? 'المدير' : 'امضاء المدير'}
            </p>
          </div>
        </div>
      )}
      
      
    </div>
  );
});

PaymentReceipt.displayName = 'PaymentReceipt';

export default PaymentReceipt; 