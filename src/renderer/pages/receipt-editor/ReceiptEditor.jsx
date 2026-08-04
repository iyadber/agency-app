import React, { useState, useEffect, useRef } from 'react';
import Draggable from 'react-draggable';
import { useTranslation } from 'react-i18next';

const ReceiptEditor = () => {
    const { t } = useTranslation();
    const [loading, setLoading] = useState(true);
    const [receiptData, setReceiptData] = useState(null);
    const [elements, setElements] = useState([]);
    const [selectedIds, setSelectedIds] = useState([]); // Multi-selection support
    const [scale, setScale] = useState(0.7);
    const [companyLogo, setCompanyLogo] = useState(null);
    const [savedTemplates, setSavedTemplates] = useState([]);
    const [currentTemplateName, setCurrentTemplateName] = useState('');
    const [showSaveDialog, setShowSaveDialog] = useState(false);
    const [showLoadDialog, setShowLoadDialog] = useState(false);

    // Company settings
    const [companySettings, setCompanySettings] = useState({
        name: 'مسيكة تور',
        nameAr: 'مسيكة تور',
        address: 'Algiers, Algeria',
        phone: '+213 123 456 789',
        email: 'contact@algeriantravel.dz',
        showLogo: true,
        primaryColor: '#059669'
    });

    // Helper to calculate remaining balance
    const calculateRemainingBalance = () => {
        if (!receiptData || !receiptData.reservation || !receiptData.reservation.payments) return 0;

        const adjustedPrice = parseFloat(receiptData.reservation.adjusted_price || 0);

        // Get all valid payments for this reservation
        const validPayments = receiptData.reservation.payments.filter(p => p.verification_status !== 'rejected');

        // Sort by payment date to ensure correct order
        validPayments.sort((a, b) => new Date(a.payment_date) - new Date(b.payment_date));

        // Calculate cumulative sum up to AND INCLUDING this payment
        let cumulativeSum = 0;
        for (const p of validPayments) {
            cumulativeSum += parseFloat(p.amount || 0);
            if (p.id === receiptData.id) break;
        }

        return Math.max(0, adjustedPrice - cumulativeSum);
    };

    // Available dynamic parameters
    const availableParameters = [
        { key: '{{customer_name}}', label: 'Customer Name', value: receiptData?.selectedCustomerName || receiptData?.reservation?.customers?.map(c => `${c.customer?.name} ${c.customer?.surname}`).join(', ') || 'N/A' },
        { key: '{{amount}}', label: 'Amount Paid', value: receiptData?.amount || 0 },
        { key: '{{receipt_number}}', label: 'Receipt Number', value: receiptData?.recipe_number || `REC-${receiptData?.id || ''}` },
        { key: '{{date}}', label: 'Date', value: new Date(receiptData?.payment_date || Date.now()).toLocaleDateString('en-GB') },
        { key: '{{payment_method}}', label: 'Payment Method', value: receiptData?.payment_method || 'Cash' },
        { key: '{{trip_location}}', label: 'Trip Destination', value: receiptData?.reservation?.trip?.location || 'N/A' },
        { key: '{{reservation_id}}', label: 'Reservation ID', value: receiptData?.reservation_id || 'N/A' },
        // New parameters requested
        { key: '{{total_due}}', label: 'Total Due', value: receiptData?.reservation?.adjusted_price || 0 },
        { key: '{{remaining_balance}}', label: 'Remaining Balance', value: receiptData?.calculated_remaining_balance ?? calculateRemainingBalance() },
        { key: '{{purpose}}', label: 'Purpose', value: receiptData?.payment_method || '' }, // User mapped Purpose to Recipe Method
        { key: '{{room_type}}', label: 'Room Type', value: receiptData?.reservation?.room_type || 'Double' },
    ];

    const canvasRef = useRef(null);

    // Get selected elements
    const selectedElements = elements.filter(el => selectedIds.includes(el.id));
    const allSelectedAreText = selectedElements.length > 0 && selectedElements.every(el => el.type === 'text');

    // Load saved templates from localStorage
    useEffect(() => {
        const saved = localStorage.getItem('receipt_templates');
        if (saved) {
            try {
                setSavedTemplates(JSON.parse(saved));
            } catch (err) {
                console.error('Error loading templates:', err);
            }
        }
    }, []);

    // Load company logo from settings
    useEffect(() => {
        const loadLogo = async () => {
            if (window.api && window.api.settings) {
                try {
                    const logoPath = await window.api.settings.getLogoPath();
                    if (logoPath) {
                        setCompanyLogo(logoPath);
                    }
                } catch (err) {
                    console.error('Error loading logo:', err);
                }
            }
        };
        loadLogo();
    }, []);

    // Load data from main process
    useEffect(() => {
        const handleData = (data) => {
            console.log('Received receipt data:', data);
            setReceiptData(data);

            const defaultTemplate = savedTemplates.find(t => t.isDefault);
            if (defaultTemplate) {
                loadTemplate(defaultTemplate, data);
            } else {
                initializeDefaultTemplate(data);
            }
            setLoading(false);
        };

        if (window.api && window.api.receipts) {
            window.api.receipts.onData(handleData);
        }

        setTimeout(() => {
            if (loading && !receiptData) {
                setLoading(false);
            }
        }, 2000);

        return () => {
            if (window.api && window.api.receipts) {
                window.api.receipts.removeDataListener();
            }
        };
    }, [savedTemplates]);

    // Keyboard shortcuts
    useEffect(() => {
        const handleKeyDown = (e) => {
            // Delete selected elements
            if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.length > 0) {
                e.preventDefault();
                deleteSelectedElements();
            }
            // Select all (Ctrl/Cmd + A)
            if ((e.ctrlKey || e.metaKey) && e.key === 'a') {
                e.preventDefault();
                setSelectedIds(elements.map(el => el.id));
            }
            // Duplicate (Ctrl/Cmd + D)
            if ((e.ctrlKey || e.metaKey) && e.key === 'd' && selectedIds.length > 0) {
                e.preventDefault();
                duplicateSelectedElements();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [selectedIds, elements]);

    const replaceParameters = (content) => {
        if (typeof content !== 'string') return content;

        let result = content;
        availableParameters.forEach(param => {
            result = result.replace(new RegExp(param.key.replace(/[{}]/g, '\\$&'), 'g'), param.value);
        });
        return result;
    };

    const initializeDefaultTemplate = (data) => {
        if (!data) return;

        const newElements = [
            // === HEADER SECTION ===
            // Company name in Arabic (right side)
            { id: 'company_title', type: 'text', x: 350, y: 25, content: 'وكالة مسيكة تور للسياحة والأسفار', fontSize: 22, fontWeight: 'bold', textAlign: 'right', width: 400, color: '#1a1a1a' },

            // Phone numbers
            { id: 'company_phones', type: 'text', x: 350, y: 55, content: '027 92 35 49 / 0660 428 582 / 0554 099 851', fontSize: 10, textAlign: 'right', width: 400, color: '#333' },

            // Address
            { id: 'company_address', type: 'text', x: 350, y: 72, content: 'شارع الأمير عبد القادر (مقابل الخطوط الجوية الجزائرية) - الجلفة', fontSize: 10, textAlign: 'right', width: 400, color: '#333' },

            // Email
            { id: 'company_email', type: 'text', x: 350, y: 89, content: 'messik.tour@gmail.com', fontSize: 10, textAlign: 'right', width: 400, color: '#333' },

            // Header separator line
            { id: 'header_line', type: 'line', x: 30, y: 110, width: 720, height: 2, color: '#333' },

            // === RECEIPT NUMBER BOX (Left side) ===
            { id: 'receipt_box', type: 'rect', x: 30, y: 125, width: 140, height: 45, color: '#ffffff', borderRadius: 0, border: '2px solid #333' },
            { id: 'receipt_label', type: 'text', x: 100, y: 135, content: 'رقم:', fontSize: 14, fontWeight: 'bold', textAlign: 'right', width: 60, color: '#333' },
            { id: 'receipt_number', type: 'text', x: 40, y: 150, content: '{{receipt_number}}', fontSize: 20, fontWeight: 'bold', textAlign: 'center', width: 120, color: '#333', isDynamic: true },

            // === RECEIPT TITLE (Center-right) ===
            { id: 'receipt_title', type: 'text', x: 450, y: 140, content: 'وصل استلام', fontSize: 24, fontWeight: 'bold', textAlign: 'right', width: 300, color: '#c0392b' },

            // === FORM FIELDS (Arabic RTL) ===
            // Customer name field
            { id: 'customer_label', type: 'text', x: 550, y: 200, content: 'إستلمنا من السيّد(ة):', fontSize: 14, fontWeight: 'bold', textAlign: 'right', width: 200, color: '#333' },
            { id: 'customer_dots', type: 'text', x: 100, y: 200, content: '. . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .', fontSize: 12, textAlign: 'left', width: 430, color: '#999' },
            { id: 'customer_value', type: 'text', x: 110, y: 200, content: '{{customer_name}}', fontSize: 14, textAlign: 'left', width: 420, color: '#333', isDynamic: true },

            // Amount paid field
            { id: 'amount_label', type: 'text', x: 620, y: 245, content: 'مبلغا قـــــدره:', fontSize: 14, fontWeight: 'bold', textAlign: 'right', width: 130, color: '#333' },
            { id: 'amount_dots', type: 'text', x: 150, y: 245, content: '. . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .', fontSize: 12, textAlign: 'left', width: 350, color: '#999' },
            { id: 'amount_currency', type: 'text', x: 100, y: 245, content: 'دج', fontSize: 14, fontWeight: 'bold', textAlign: 'left', width: 40, color: '#333' },
            { id: 'amount_value', type: 'text', x: 160, y: 245, content: '{{amount}}', fontSize: 14, fontWeight: 'bold', textAlign: 'left', width: 200, color: '#333', isDynamic: true },

            // Total due field
            { id: 'total_due_label', type: 'text', x: 580, y: 285, content: 'الـمبلغ المستحق:', fontSize: 14, fontWeight: 'bold', textAlign: 'right', width: 170, color: '#333' },
            { id: 'total_due_dots', type: 'text', x: 150, y: 285, content: '. . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .', fontSize: 12, textAlign: 'left', width: 350, color: '#999' },
            { id: 'total_due_currency', type: 'text', x: 100, y: 285, content: 'دج', fontSize: 14, fontWeight: 'bold', textAlign: 'left', width: 40, color: '#333' },

            // Remaining amount field
            { id: 'remaining_label', type: 'text', x: 575, y: 325, content: 'الـــمبلغ المتبقي:', fontSize: 14, fontWeight: 'bold', textAlign: 'right', width: 175, color: '#333' },
            { id: 'remaining_dots', type: 'text', x: 150, y: 325, content: '. . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .', fontSize: 12, textAlign: 'left', width: 350, color: '#999' },
            { id: 'remaining_currency', type: 'text', x: 100, y: 325, content: 'دج', fontSize: 14, fontWeight: 'bold', textAlign: 'left', width: 40, color: '#333' },

            // Purpose/For field
            { id: 'purpose_label', type: 'text', x: 620, y: 370, content: 'وذلك مـقـابـل:', fontSize: 14, fontWeight: 'bold', textAlign: 'right', width: 130, color: '#333' },
            { id: 'purpose_dots', type: 'text', x: 100, y: 370, content: '. . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .', fontSize: 12, textAlign: 'left', width: 430, color: '#999' },

            // Program field
            { id: 'program_label', type: 'text', x: 660, y: 410, content: 'بــرنـــامـج:', fontSize: 14, fontWeight: 'bold', textAlign: 'right', width: 90, color: '#333' },
            { id: 'program_dots', type: 'text', x: 280, y: 410, content: '. . . . . . . . . . . . . . . . . . . . . . . . . . . .', fontSize: 12, textAlign: 'left', width: 280, color: '#999' },
            { id: 'program_value', type: 'text', x: 290, y: 410, content: '{{trip_location}}', fontSize: 14, textAlign: 'left', width: 260, color: '#333', isDynamic: true },

            // Room type field
            { id: 'room_label', type: 'text', x: 150, y: 410, content: 'نوع الغرفة:', fontSize: 14, fontWeight: 'bold', textAlign: 'right', width: 100, color: '#333' },
            { id: 'room_dots', type: 'text', x: 40, y: 410, content: '. . . . . . .', fontSize: 12, textAlign: 'left', width: 100, color: '#999' },

            // Date/Location issued field
            { id: 'issued_label', type: 'text', x: 580, y: 455, content: 'حــرّر بالجلفة في:', fontSize: 14, fontWeight: 'bold', textAlign: 'right', width: 170, color: '#333' },
            { id: 'issued_dots', type: 'text', x: 200, y: 455, content: '. . . . . . . . . . . . . . . . . . . . . . . . . . . . .', fontSize: 12, textAlign: 'left', width: 300, color: '#999' },
            { id: 'issued_value', type: 'text', x: 210, y: 455, content: '{{date}}', fontSize: 14, textAlign: 'left', width: 280, color: '#333', isDynamic: true },

            // === FOOTER / SIGNATURE ===
            { id: 'signature_box', type: 'rect', x: 30, y: 500, width: 130, height: 60, color: '#f8f8f8', borderRadius: 4, border: '1px solid #ddd' },
            { id: 'signature_label1', type: 'text', x: 40, y: 515, content: 'أمـــين', fontSize: 16, fontWeight: 'bold', textAlign: 'center', width: 110, color: '#333' },
            { id: 'signature_label2', type: 'text', x: 40, y: 538, content: 'الصندوق', fontSize: 16, fontWeight: 'bold', textAlign: 'center', width: 110, color: '#333' },
        ];

        setElements(newElements);
    };

    const saveTemplate = () => {
        if (!currentTemplateName.trim()) {
            alert('Please enter a template name');
            return;
        }

        const newTemplate = {
            id: Date.now(),
            name: currentTemplateName,
            elements: elements,
            createdAt: new Date().toISOString(),
            isDefault: savedTemplates.length === 0
        };

        const updatedTemplates = [...savedTemplates, newTemplate];
        setSavedTemplates(updatedTemplates);
        localStorage.setItem('receipt_templates', JSON.stringify(updatedTemplates));

        setShowSaveDialog(false);
        setCurrentTemplateName('');
        alert(`Template "${currentTemplateName}" saved successfully!`);
    };

    const loadTemplate = (template, data = receiptData) => {
        setElements(template.elements);
        setShowLoadDialog(false);
        setSelectedIds([]);
    };

    const deleteTemplate = (templateId) => {
        if (confirm('Are you sure you want to delete this template?')) {
            const updatedTemplates = savedTemplates.filter(t => t.id !== templateId);
            setSavedTemplates(updatedTemplates);
            localStorage.setItem('receipt_templates', JSON.stringify(updatedTemplates));
        }
    };

    const setDefaultTemplate = (templateId) => {
        const updatedTemplates = savedTemplates.map(t => ({
            ...t,
            isDefault: t.id === templateId
        }));
        setSavedTemplates(updatedTemplates);
        localStorage.setItem('receipt_templates', JSON.stringify(updatedTemplates));
    };

    const duplicateCurrentDesign = () => {
        const duplicatedElements = elements.map(el => ({
            ...el,
            id: `${el.type}_${Date.now()}_${Math.random()}`
        }));
        setElements(duplicatedElements);
        setSelectedIds([]);
        alert('Design duplicated! You can now modify it.');
    };

    // Multi-selection handlers
    const handleElementClick = (elementId, event) => {
        event.stopPropagation();

        if (event.ctrlKey || event.metaKey) {
            // Toggle selection
            setSelectedIds(prev =>
                prev.includes(elementId)
                    ? prev.filter(id => id !== elementId)
                    : [...prev, elementId]
            );
        } else {
            // Single selection
            setSelectedIds([elementId]);
        }
    };

    const clearSelection = () => {
        setSelectedIds([]);
    };

    const deleteSelectedElements = () => {
        if (selectedIds.length === 0) return;
        setElements(elements.filter(el => !selectedIds.includes(el.id)));
        setSelectedIds([]);
    };

    const duplicateSelectedElements = () => {
        if (selectedIds.length === 0) return;

        const selectedElements = elements.filter(el => selectedIds.includes(el.id));
        const duplicates = selectedElements.map(el => ({
            ...el,
            id: `${el.type}_${Date.now()}_${Math.random()}`,
            x: el.x + 20,
            y: el.y + 20
        }));

        setElements([...elements, ...duplicates]);
        setSelectedIds(duplicates.map(el => el.id));
    };

    const moveSelectedElements = (deltaX, deltaY) => {
        setElements(elements.map(el => {
            if (selectedIds.includes(el.id)) {
                return { ...el, x: el.x + deltaX, y: el.y + deltaY };
            }
            return el;
        }));
    };

    const updateSelectedElements = (updates) => {
        setElements(elements.map(el => {
            if (selectedIds.includes(el.id)) {
                return { ...el, ...updates };
            }
            return el;
        }));
    };

    const addTextElement = () => {
        const newId = `text_${Date.now()}`;
        setElements([...elements, {
            id: newId,
            type: 'text',
            x: 100,
            y: 500,
            content: 'New Text',
            fontSize: 12,
            fontWeight: 'normal',
            color: '#000000',
            width: 150,
            textAlign: 'left'
        }]);
        setSelectedIds([newId]);
    };

    const addParameterElement = (parameter) => {
        const newId = `param_${Date.now()}`;
        setElements([...elements, {
            id: newId,
            type: 'text',
            x: 100,
            y: 450,
            content: parameter.key,
            fontSize: 12,
            fontWeight: 'normal',
            color: '#000000',
            width: 200,
            textAlign: 'left',
            isDynamic: true
        }]);
        setSelectedIds([newId]);
    };

    const addImageElement = async () => {
        if (window.api && window.api.settings) {
            try {
                const result = await window.api.settings.uploadLogo();
                if (result.success && result.logoPath) {
                    const newId = `image_${Date.now()}`;
                    setElements([...elements, {
                        id: newId,
                        type: 'image',
                        x: 100,
                        y: 30,
                        content: result.logoPath,
                        width: 80,
                        height: 80
                    }]);
                    setSelectedIds([newId]);
                }
            } catch (err) {
                console.error('Error uploading image:', err);
            }
        }
    };

    const addLineElement = () => {
        const newId = `line_${Date.now()}`;
        setElements([...elements, {
            id: newId,
            type: 'line',
            x: 100,
            y: 400,
            width: 200,
            height: 2,
            color: '#000000'
        }]);
        setSelectedIds([newId]);
    };

    const addRectElement = () => {
        const newId = `rect_${Date.now()}`;
        setElements([...elements, {
            id: newId,
            type: 'rect',
            x: 100,
            y: 400,
            width: 200,
            height: 100,
            color: '#f3f4f6',
            borderRadius: 8
        }]);
        setSelectedIds([newId]);
    };

    const updateElement = (id, updates) => {
        setElements(elements.map(el => el.id === id ? { ...el, ...updates } : el));
    };

    const handleStop = (id, e, data) => {
        // If this element is part of a multi-selection, move all selected elements
        if (selectedIds.includes(id) && selectedIds.length > 1) {
            const element = elements.find(el => el.id === id);
            const deltaX = data.x - element.x;
            const deltaY = data.y - element.y;
            moveSelectedElements(deltaX, deltaY);
        } else {
            updateElement(id, { x: data.x, y: data.y });
        }
    };

    const handlePrint = () => {
        window.print();
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-screen bg-gradient-to-br from-emerald-50 to-teal-50">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-16 w-16 border-4 border-emerald-200 border-t-emerald-600 mx-auto mb-4"></div>
                    <div className="text-xl text-gray-700 font-medium">Loading Receipt Editor...</div>
                </div>
            </div>
        );
    }

    return (
        <div className="flex h-screen bg-gradient-to-br from-slate-100 to-slate-200 overflow-hidden font-sans">
            {/* Sidebar */}
            <div className="w-80 bg-white shadow-2xl z-20 flex flex-col print:hidden border-r border-gray-200 overflow-y-auto">
                <div className="p-5 border-b bg-gradient-to-r from-emerald-600 to-teal-600 text-white">
                    <h2 className="text-xl font-bold">Receipt Editor</h2>
                    <p className="text-xs text-emerald-100 mt-1">
                        {selectedIds.length > 0 ? `${selectedIds.length} selected` : 'Professional Customization'}
                    </p>
                </div>

                <div className="p-5 flex-1 overflow-y-auto">
                    {/* Multi-Selection Actions */}
                    {selectedIds.length > 0 && (
                        <div className="mb-6 pb-6 border-b">
                            <h3 className="text-xs font-bold text-gray-500 mb-3 uppercase tracking-wider">
                                Selection ({selectedIds.length})
                            </h3>
                            <div className="space-y-2">
                                <button
                                    onClick={duplicateSelectedElements}
                                    className="w-full flex items-center px-4 py-2.5 bg-gradient-to-r from-blue-50 to-blue-100 hover:from-blue-100 hover:to-blue-200 rounded-lg border border-blue-200 text-sm text-blue-900 font-medium transition"
                                >
                                    <span className="mr-3">📋</span> Duplicate ({selectedIds.length})
                                </button>
                                <button
                                    onClick={deleteSelectedElements}
                                    className="w-full flex items-center px-4 py-2.5 bg-gradient-to-r from-red-50 to-red-100 hover:from-red-100 hover:to-red-200 rounded-lg border border-red-200 text-sm text-red-900 font-medium transition"
                                >
                                    <span className="mr-3">🗑️</span> Delete ({selectedIds.length})
                                </button>

                                {/* Bulk property changes for text elements */}
                                {allSelectedAreText && (
                                    <>
                                        <div className="pt-3 border-t">
                                            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Bulk Font Size</label>
                                            <input
                                                type="number"
                                                placeholder="Set font size for all"
                                                onChange={(e) => {
                                                    if (e.target.value) {
                                                        updateSelectedElements({ fontSize: parseInt(e.target.value) });
                                                    }
                                                }}
                                                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-emerald-500"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Bulk Color</label>
                                            <input
                                                type="color"
                                                onChange={(e) => updateSelectedElements({ color: e.target.value })}
                                                className="w-full h-10 border border-gray-300 rounded-md cursor-pointer"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Bulk Font Weight</label>
                                            <select
                                                onChange={(e) => {
                                                    if (e.target.value !== '') {
                                                        updateSelectedElements({ fontWeight: e.target.value });
                                                    }
                                                }}
                                                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-emerald-500"
                                                defaultValue=""
                                            >
                                                <option value="">Choose weight...</option>
                                                <option value="normal">Normal</option>
                                                <option value="bold">Bold</option>
                                            </select>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Template Management */}
                    <div className="mb-6">
                        <h3 className="text-xs font-bold text-gray-500 mb-3 uppercase tracking-wider">Templates</h3>
                        <div className="space-y-2">
                            <button
                                onClick={() => setShowSaveDialog(true)}
                                className="w-full flex items-center px-4 py-2.5 bg-gradient-to-r from-green-50 to-green-100 hover:from-green-100 hover:to-green-200 rounded-lg border border-green-200 text-sm text-green-900 font-medium transition"
                            >
                                <span className="mr-3">💾</span> Save Template
                            </button>
                            <button
                                onClick={() => setShowLoadDialog(true)}
                                className="w-full flex items-center px-4 py-2.5 bg-gradient-to-r from-indigo-50 to-indigo-100 hover:from-indigo-100 hover:to-indigo-200 rounded-lg border border-indigo-200 text-sm text-indigo-900 font-medium transition"
                            >
                                <span className="mr-3">📂</span> Load Template ({savedTemplates.length})
                            </button>
                            <button
                                onClick={duplicateCurrentDesign}
                                className="w-full flex items-center px-4 py-2.5 bg-gradient-to-r from-orange-50 to-orange-100 hover:from-orange-100 hover:to-orange-200 rounded-lg border border-orange-200 text-sm text-orange-900 font-medium transition"
                            >
                                <span className="mr-3">📋</span> Duplicate Design
                            </button>
                        </div>
                    </div>

                    {/* Add Elements */}
                    <div className="mb-6">
                        <h3 className="text-xs font-bold text-gray-500 mb-3 uppercase tracking-wider">Add Elements</h3>
                        <div className="space-y-2">
                            <button onClick={addTextElement} className="w-full flex items-center px-4 py-2.5 bg-gradient-to-r from-blue-50 to-blue-100 hover:from-blue-100 hover:to-blue-200 rounded-lg border border-blue-200 text-sm text-blue-900 font-medium transition">
                                <span className="mr-3">📝</span> Add Text
                            </button>
                            <button onClick={addImageElement} className="w-full flex items-center px-4 py-2.5 bg-gradient-to-r from-purple-50 to-purple-100 hover:from-purple-100 hover:to-purple-200 rounded-lg border border-purple-200 text-sm text-purple-900 font-medium transition">
                                <span className="mr-3">🖼️</span> Add Image/Logo
                            </button>
                            <button onClick={addLineElement} className="w-full flex items-center px-4 py-2.5 bg-gradient-to-r from-gray-50 to-gray-100 hover:from-gray-100 hover:to-gray-200 rounded-lg border border-gray-200 text-sm text-gray-900 font-medium transition">
                                <span className="mr-3">➖</span> Add Line
                            </button>
                            <button onClick={addRectElement} className="w-full flex items-center px-4 py-2.5 bg-gradient-to-r from-pink-50 to-pink-100 hover:from-pink-100 hover:to-pink-200 rounded-lg border border-pink-200 text-sm text-pink-900 font-medium transition">
                                <span className="mr-3">▭</span> Add Rectangle
                            </button>
                        </div>
                    </div>

                    {/* Dynamic Parameters */}
                    <div className="mb-6">
                        <h3 className="text-xs font-bold text-gray-500 mb-3 uppercase tracking-wider">Receipt Parameters</h3>
                        <div className="space-y-1 max-h-64 overflow-y-auto">
                            {availableParameters.map(param => (
                                <button
                                    key={param.key}
                                    onClick={() => addParameterElement(param)}
                                    className="w-full flex items-center justify-between px-3 py-2 bg-yellow-50 hover:bg-yellow-100 rounded border border-yellow-200 text-xs text-yellow-900 transition"
                                    title={`Click to add: ${param.value}`}
                                >
                                    <span className="font-medium">{param.label}</span>
                                    <span className="text-yellow-600">+</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Single Element Properties */}
                    {selectedIds.length === 1 && (() => {
                        const selectedElement = elements.find(el => el.id === selectedIds[0]);
                        if (!selectedElement) return null;

                        return (
                            <div className="border-t pt-5">
                                <h3 className="text-xs font-bold text-gray-500 mb-3 uppercase tracking-wider">Properties</h3>
                                <div className="space-y-3 bg-gray-50 p-4 rounded-lg max-h-96 overflow-y-auto">
                                    {selectedElement.type === 'text' && (
                                        <>
                                            <div>
                                                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Content</label>
                                                <textarea
                                                    value={selectedElement.content}
                                                    onChange={(e) => updateElement(selectedElement.id, { content: e.target.value })}
                                                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-emerald-500"
                                                    rows={3}
                                                    placeholder="Use {{parameter_name}} for dynamic values"
                                                />
                                            </div>
                                            <div className="grid grid-cols-2 gap-3">
                                                <div>
                                                    <label className="block text-xs font-semibold text-gray-600 mb-1.5">Font Size</label>
                                                    <input
                                                        type="number"
                                                        value={selectedElement.fontSize}
                                                        onChange={(e) => updateElement(selectedElement.id, { fontSize: parseInt(e.target.value) })}
                                                        className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-semibold text-gray-600 mb-1.5">Weight</label>
                                                    <select
                                                        value={selectedElement.fontWeight || 'normal'}
                                                        onChange={(e) => updateElement(selectedElement.id, { fontWeight: e.target.value })}
                                                        className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                                                    >
                                                        <option value="normal">Normal</option>
                                                        <option value="bold">Bold</option>
                                                    </select>
                                                </div>
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Color</label>
                                                <input
                                                    type="color"
                                                    value={selectedElement.color || '#000000'}
                                                    onChange={(e) => updateElement(selectedElement.id, { color: e.target.value })}
                                                    className="w-full h-10 border border-gray-300 rounded-md cursor-pointer"
                                                />
                                            </div>
                                        </>
                                    )}
                                    {selectedElement.type === 'image' && (
                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Width</label>
                                                <input
                                                    type="number"
                                                    value={selectedElement.width}
                                                    onChange={(e) => updateElement(selectedElement.id, { width: parseInt(e.target.value) })}
                                                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Height</label>
                                                <input
                                                    type="number"
                                                    value={selectedElement.height}
                                                    onChange={(e) => updateElement(selectedElement.id, { height: parseInt(e.target.value) })}
                                                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                                                />
                                            </div>
                                        </div>
                                    )}
                                    {selectedElement.type === 'line' && (
                                        <>
                                            <div>
                                                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Width</label>
                                                <input
                                                    type="number"
                                                    value={selectedElement.width}
                                                    onChange={(e) => updateElement(selectedElement.id, { width: parseInt(e.target.value) })}
                                                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Thickness</label>
                                                <input
                                                    type="number"
                                                    value={selectedElement.height}
                                                    onChange={(e) => updateElement(selectedElement.id, { height: parseInt(e.target.value) })}
                                                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Color</label>
                                                <input
                                                    type="color"
                                                    value={selectedElement.color || '#000000'}
                                                    onChange={(e) => updateElement(selectedElement.id, { color: e.target.value })}
                                                    className="w-full h-10 border border-gray-300 rounded-md cursor-pointer"
                                                />
                                            </div>
                                        </>
                                    )}
                                    {selectedElement.type === 'rect' && (
                                        <>
                                            <div className="grid grid-cols-2 gap-3">
                                                <div>
                                                    <label className="block text-xs font-semibold text-gray-600 mb-1.5">Width</label>
                                                    <input
                                                        type="number"
                                                        value={selectedElement.width}
                                                        onChange={(e) => updateElement(selectedElement.id, { width: parseInt(e.target.value) })}
                                                        className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-semibold text-gray-600 mb-1.5">Height</label>
                                                    <input
                                                        type="number"
                                                        value={selectedElement.height}
                                                        onChange={(e) => updateElement(selectedElement.id, { height: parseInt(e.target.value) })}
                                                        className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                                                    />
                                                </div>
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Color</label>
                                                <input
                                                    type="color"
                                                    value={selectedElement.color || '#f3f4f6'}
                                                    onChange={(e) => updateElement(selectedElement.id, { color: e.target.value })}
                                                    className="w-full h-10 border border-gray-300 rounded-md cursor-pointer"
                                                />
                                            </div>
                                        </>
                                    )}
                                </div>
                            </div>
                        );
                    })()}
                </div>

                {/* Action Buttons */}
                <div className="p-5 border-t bg-gray-50 space-y-2">
                    <button
                        onClick={handlePrint}
                        className="w-full py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-lg font-semibold shadow-lg transition transform hover:scale-105"
                    >
                        💾 Save as PDF / Print
                    </button>
                    <div className="text-xs text-center text-gray-500">
                        Ctrl+A: Select All | Ctrl+D: Duplicate | Del: Delete
                    </div>
                </div>
            </div>

            {/* Main Canvas Area */}
            <div className="flex-1 overflow-auto p-8 flex justify-center items-start bg-gradient-to-br from-slate-100 to-slate-200 print:p-0 print:bg-white print:overflow-visible">
                <div
                    ref={canvasRef}
                    className="bg-white shadow-2xl relative print:shadow-none border border-gray-300"
                    style={{
                        width: '210mm',
                        minHeight: '297mm',
                        transform: `scale(${scale})`,
                        transformOrigin: 'top center',
                        padding: 0
                    }}
                    onClick={clearSelection}
                >
                    {elements.map(el => {
                        const displayContent = el.isDynamic && el.type === 'text' ? replaceParameters(el.content) : el.content;
                        const isSelected = selectedIds.includes(el.id);

                        if (el.type === 'line') {
                            return (
                                <Draggable
                                    key={el.id}
                                    position={{ x: el.x, y: el.y }}
                                    onStop={(e, data) => handleStop(el.id, e, data)}
                                    bounds="parent"
                                >
                                    <div
                                        className={`absolute cursor-move print:cursor-default ${isSelected ? 'ring-2 ring-blue-500' : ''}`}
                                        style={{
                                            width: el.width,
                                            height: el.height,
                                            backgroundColor: el.color,
                                            zIndex: isSelected ? 10 : 1
                                        }}
                                        onClick={(e) => handleElementClick(el.id, e)}
                                    />
                                </Draggable>
                            );
                        }

                        if (el.type === 'rect') {
                            return (
                                <Draggable
                                    key={el.id}
                                    position={{ x: el.x, y: el.y }}
                                    onStop={(e, data) => handleStop(el.id, e, data)}
                                    bounds="parent"
                                >
                                    <div
                                        className={`absolute cursor-move print:cursor-default ${isSelected ? 'ring-2 ring-blue-500' : ''}`}
                                        style={{
                                            width: el.width,
                                            height: el.height,
                                            backgroundColor: el.color,
                                            borderRadius: el.borderRadius || 0,
                                            border: el.border || 'none',
                                            zIndex: isSelected ? 10 : 1
                                        }}
                                        onClick={(e) => handleElementClick(el.id, e)}
                                    />
                                </Draggable>
                            );
                        }

                        if (el.type === 'image') {
                            return (
                                <Draggable
                                    key={el.id}
                                    position={{ x: el.x, y: el.y }}
                                    onStop={(e, data) => handleStop(el.id, e, data)}
                                    bounds="parent"
                                >
                                    <div
                                        className={`absolute cursor-move print:cursor-default ${isSelected ? 'ring-2 ring-blue-500' : ''}`}
                                        style={{
                                            width: el.width,
                                            height: el.height,
                                            zIndex: isSelected ? 10 : 1
                                        }}
                                        onClick={(e) => handleElementClick(el.id, e)}
                                    >
                                        <img src={`file://${el.content}`} alt="Logo" className="w-full h-full object-contain" />
                                    </div>
                                </Draggable>
                            );
                        }

                        // Default: text element
                        return (
                            <Draggable
                                key={el.id}
                                position={{ x: el.x, y: el.y }}
                                onStop={(e, data) => handleStop(el.id, e, data)}
                                bounds="parent"
                            >
                                <div
                                    className={`absolute cursor-move print:cursor-default hover:outline hover:outline-1 hover:outline-blue-300 ${isSelected ? 'outline outline-2 outline-blue-500 bg-blue-50/20' : ''}`}
                                    style={{
                                        fontSize: el.fontSize,
                                        fontWeight: el.fontWeight,
                                        color: el.color || '#000',
                                        width: el.width,
                                        textAlign: el.textAlign || 'left',
                                        zIndex: isSelected ? 10 : 1,
                                        whiteSpace: 'pre-wrap'
                                    }}
                                    onClick={(e) => handleElementClick(el.id, e)}
                                >
                                    {displayContent}
                                </div>
                            </Draggable>
                        );
                    })}
                </div>
            </div>

            {/* Zoom Controls */}
            <div className="fixed bottom-6 right-6 bg-white rounded-xl shadow-lg p-3 flex items-center space-x-3 print:hidden border border-gray-200">
                <button
                    onClick={() => setScale(Math.max(0.3, scale - 0.1))}
                    className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 rounded-lg transition font-bold text-gray-700"
                >
                    −
                </button>
                <span className="text-sm font-semibold text-gray-700 min-w-[50px] text-center">
                    {Math.round(scale * 100)}%
                </span>
                <button
                    onClick={() => setScale(Math.min(1.5, scale + 0.1))}
                    className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 rounded-lg transition font-bold text-gray-700"
                >
                    +
                </button>
            </div>

            {/* Save Template Dialog */}
            {showSaveDialog && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 print:hidden">
                    <div className="bg-white rounded-xl shadow-2xl p-6 w-96">
                        <h3 className="text-lg font-bold text-gray-800 mb-4">Save Template</h3>
                        <input
                            type="text"
                            value={currentTemplateName}
                            onChange={(e) => setCurrentTemplateName(e.target.value)}
                            placeholder="Enter template name..."
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg mb-4 focus:ring-2 focus:ring-emerald-500"
                            autoFocus
                        />
                        <div className="flex space-x-3">
                            <button
                                onClick={saveTemplate}
                                className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-medium transition"
                            >
                                Save
                            </button>
                            <button
                                onClick={() => { setShowSaveDialog(false); setCurrentTemplateName(''); }}
                                className="flex-1 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg font-medium transition"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Load Template Dialog */}
            {showLoadDialog && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 print:hidden">
                    <div className="bg-white rounded-xl shadow-2xl p-6 w-[500px] max-h-[600px] overflow-hidden flex flex-col">
                        <h3 className="text-lg font-bold text-gray-800 mb-4">Load Template</h3>
                        <div className="flex-1 overflow-y-auto space-y-2">
                            {savedTemplates.length === 0 ? (
                                <p className="text-gray-500 text-center py-8">No saved templates yet</p>
                            ) : (
                                savedTemplates.map(template => (
                                    <div key={template.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200">
                                        <div className="flex-1">
                                            <p className="font-medium text-gray-800">{template.name}</p>
                                            <p className="text-xs text-gray-500">{new Date(template.createdAt).toLocaleDateString()}</p>
                                            {template.isDefault && (
                                                <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded mt-1 inline-block">Default</span>
                                            )}
                                        </div>
                                        <div className="flex space-x-2">
                                            <button
                                                onClick={() => loadTemplate(template)}
                                                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm transition"
                                            >
                                                Load
                                            </button>
                                            <button
                                                onClick={() => setDefaultTemplate(template.id)}
                                                className="px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded text-sm transition"
                                                title="Set as default"
                                            >
                                                ⭐
                                            </button>
                                            <button
                                                onClick={() => deleteTemplate(template.id)}
                                                className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded text-sm transition"
                                            >
                                                🗑️
                                            </button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                        <button
                            onClick={() => setShowLoadDialog(false)}
                            className="mt-4 w-full py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg font-medium transition"
                        >
                            Close
                        </button>
                    </div>
                </div>
            )}

            {/* Print Styles */}
            <style>{`
        @media print {
          @page {
            size: A4;
            margin: 0;
          }
          
          body {
            margin: 0;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          
          body > * {
            display: none !important;
          }
          
          body > #root {
            display: block !important;
          }
          
          #root > * {
            display: none !important;
          }
          
          #root > div {
            display: flex !important;
          }
          
          #root > div > div:first-child {
            display: none !important;
          }
          
          #root > div > div.flex-1 {
            display: block !important;
            padding: 0 !important;
            margin: 0 !important;
            background: white !important;
            overflow: visible !important;
            width: 100% !important;
            height: 100% !important;
            position: relative !important;
          }
          
          #root > div > div.flex-1 > div {
            transform: none !important;
            box-shadow: none !important;
            border: none !important;
            margin: 0 !important;
            width: 210mm !important;
            height: 297mm !important;
            position: absolute !important;
            top: 0 !important;
            left: 0 !important;
          }
        }
      `}</style>
        </div>
    );
};

export default ReceiptEditor;
