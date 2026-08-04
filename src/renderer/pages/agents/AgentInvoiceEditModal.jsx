import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Search, X } from 'lucide-react';

// ─── Modal Shell ─────────────────────────────────────────────────────────────
const Modal = ({ open, onClose, title, children }) => {
  if (!open) return null;
  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,.5)', zIndex: 3000,
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16
    }} onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{
        background: 'var(--modal-bg, #fff)', borderRadius: 16, width: '100%', maxWidth: 550,
        maxHeight: '90vh', overflow: 'auto', boxShadow: '0 25px 50px rgba(0,0,0,.3)',
        direction: 'rtl', fontFamily: 'Cairo, Tajawal, sans-serif'
      }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--text-primary, #111827)' }}>{title}</h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', fontSize: 22, cursor: 'pointer', color: '#6b7280', lineHeight: 1 }}>×</button>
        </div>
        <div style={{ padding: 20 }}>{children}</div>
      </div>
    </div>
  );
};

// ─── Styles ──────────────────────────────────────────────────────────────────
const inputStyle = {
  width: '100%', padding: '9px 12px', border: '1px solid #d1d5db', borderRadius: 8,
  fontSize: 13, outline: 'none', boxSizing: 'border-box',
  background: 'var(--input-bg, #f9fafb)', color: 'var(--text-primary, #111827)',
  fontFamily: 'Cairo, Tajawal, sans-serif', direction: 'rtl'
};

const labelStyle = {
  display: 'block', fontSize: 12, fontWeight: 600,
  color: 'var(--text-secondary, #4b5563)', marginBottom: 6
};

const fieldStyle = { marginBottom: 14 };

const btnPrimary = {
  padding: '8px 18px', background: '#6366f1', color: '#fff', border: 'none',
  borderRadius: 8, cursor: 'pointer', fontSize: 13, fontWeight: 600,
  fontFamily: 'Cairo, Tajawal, sans-serif'
};
const btnGhost = { ...btnPrimary, background: 'transparent', color: '#6366f1', border: '1px solid #6366f1' };

const AgentInvoiceEditModal = ({ open, onClose, agent, invoice, onSave, suggestedNumber }) => {
  const { t } = useTranslation();
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const savedDiscountType = localStorage.getItem('agent_invoice_discount_type') || 'amount';
  const [discountType, setDiscountType] = useState(savedDiscountType);
  const [discountValue, setDiscountValue] = useState(0);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const handleDiscountTypeChange = (val) => {
    setDiscountType(val);
    localStorage.setItem('agent_invoice_discount_type', val);
  };

  // Fetch all agent invoices to detect customer IDs in OTHER invoices
  const [agentInvoices, setAgentInvoices] = useState([]);

  useEffect(() => {
    if (open && agent?.id) {
      window.api.agentInvoices.getAllByAgent(agent.id)
        .then(res => {
          if (res?.success) {
            setAgentInvoices(res.data || []);
          }
        })
        .catch(err => console.error('Failed to load agent invoices:', err));
    }
  }, [open, agent?.id]);

  // Set of customer IDs attached to OTHER invoices (excluding the currently edited invoice)
  const otherInvoicedCustomerIds = useMemo(() => {
    const otherInvoices = agentInvoices.filter(inv => !invoice || inv.id !== invoice.id);
    return new Set(
      otherInvoices.flatMap(inv => (inv.customers || []).map(ic => ic.customer_id))
    );
  }, [agentInvoices, invoice]);

  // Raw list of agent reservations & legacy customers
  const rawAgentReservations = agent?.reservations || [];
  
  // Available reservations (excluding those in OTHER invoices)
  const availableReservations = useMemo(() => {
    return rawAgentReservations.filter(r => {
      const custIds = (r.customers || []).map(rc => rc.customer_id || rc.customer?.id).filter(Boolean);
      if (custIds.length === 0) return true;
      // Exclude if ANY customer in this reservation is already in another invoice
      return !custIds.some(cid => otherInvoicedCustomerIds.has(cid));
    });
  }, [rawAgentReservations, otherInvoicedCustomerIds]);

  // Available legacy customers (excluding those in OTHER invoices)
  const availableLegacyCustomers = useMemo(() => {
    const rawLegacy = (agent?.customers || [])
      .map(ac => ac.customer)
      .filter(c => c && !rawAgentReservations.some(r => (r.customers || []).some(rc => (rc.customer_id || rc.customer?.id) === c.id)));

    return rawLegacy.filter(c => !otherInvoicedCustomerIds.has(c.id));
  }, [agent, rawAgentReservations, otherInvoicedCustomerIds]);

  const hiddenCount = rawAgentReservations.length - availableReservations.length;

  const [selectedResIds, setSelectedResIds] = useState([]);
  const [selectedLegacyCustIds, setSelectedLegacyCustIds] = useState([]);

  useEffect(() => {
    if (!open) return;
    setSearchQuery('');
    const prefDiscountType = localStorage.getItem('agent_invoice_discount_type') || 'amount';
    if (invoice) {
      setInvoiceNumber(invoice.invoice_number);
      setDiscountType(invoice.discount_type || prefDiscountType);
      setDiscountValue(invoice.discount_value || 0);
      setNotes(invoice.notes || '');

      const invCustIds = new Set((invoice.customers || []).map(ic => ic.customer_id));

      const resToSelect = availableReservations
        .filter(r => (r.customers || []).some(rc => invCustIds.has(rc.customer_id || rc.customer?.id)))
        .map(r => r.id);
      setSelectedResIds(resToSelect);

      const legacyToSelect = availableLegacyCustomers
        .filter(c => invCustIds.has(c.id))
        .map(c => c.id);
      setSelectedLegacyCustIds(legacyToSelect);
    } else {
      setInvoiceNumber(suggestedNumber || '');
      setDiscountType(prefDiscountType);
      setDiscountValue(0);
      setNotes('');
      // By default, select all available reservations for a new invoice
      setSelectedResIds(availableReservations.map(r => r.id));
      setSelectedLegacyCustIds(availableLegacyCustomers.map(c => c.id));
    }
    setError('');
  }, [invoice, open, availableReservations, availableLegacyCustomers, suggestedNumber]);

  // Filtered reservations based on search query
  const filteredReservations = useMemo(() => {
    if (!searchQuery.trim()) return availableReservations;
    const q = searchQuery.trim().toLowerCase();
    return availableReservations.filter(r => {
      const matchId = String(r.id).includes(q) || `#${r.id}`.includes(q);
      const matchTrip = (r.trip?.location || '').toLowerCase().includes(q);
      const matchCustomer = (r.customers || []).some(rc => {
        const fullName = `${rc.customer?.name || ''} ${rc.customer?.surname || ''}`.toLowerCase();
        const passport = (rc.customer?.passport_number || '').toLowerCase();
        return fullName.includes(q) || passport.includes(q);
      });
      return matchId || matchTrip || matchCustomer;
    });
  }, [availableReservations, searchQuery]);

  // Filtered legacy customers based on search query
  const filteredLegacyCustomers = useMemo(() => {
    if (!searchQuery.trim()) return availableLegacyCustomers;
    const q = searchQuery.trim().toLowerCase();
    return availableLegacyCustomers.filter(c => {
      const fullName = `${c.name || ''} ${c.surname || ''}`.toLowerCase();
      const passport = (c.passport_number || '').toLowerCase();
      return fullName.includes(q) || passport.includes(q);
    });
  }, [availableLegacyCustomers, searchQuery]);

  const toggleReservation = (resId) => {
    setSelectedResIds(prev =>
      prev.includes(resId) ? prev.filter(id => id !== resId) : [...prev, resId]
    );
  };

  const handleSelectAll = () => {
    const visResIds = filteredReservations.map(r => r.id);
    const visLegacyIds = filteredLegacyCustomers.map(c => c.id);
    setSelectedResIds(prev => Array.from(new Set([...prev, ...visResIds])));
    setSelectedLegacyCustIds(prev => Array.from(new Set([...prev, ...visLegacyIds])));
  };

  const handleDeselectAll = () => {
    if (searchQuery.trim()) {
      const visResSet = new Set(filteredReservations.map(r => r.id));
      const visLegacySet = new Set(filteredLegacyCustomers.map(c => c.id));
      setSelectedResIds(prev => prev.filter(id => !visResSet.has(id)));
      setSelectedLegacyCustIds(prev => prev.filter(id => !visLegacySet.has(id)));
    } else {
      setSelectedResIds([]);
      setSelectedLegacyCustIds([]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!invoiceNumber.trim()) {
      setError('يرجى إدخال رقم الفاتورة');
      return;
    }

    const selectedCustomersFromRes = availableReservations
      .filter(r => selectedResIds.includes(r.id))
      .flatMap(r => (r.customers || []).map(rc => rc.customer_id || rc.customer?.id))
      .filter(Boolean);

    const allSelectedCustomerIds = Array.from(new Set([...selectedCustomersFromRes, ...selectedLegacyCustIds]));

    if (allSelectedCustomerIds.length === 0) {
      setError('يجب اختيار حجز واحد على الأقل للمتابعة');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const payload = {
        agentId: agent.id,
        invoiceNumber: invoiceNumber.trim(),
        discountType,
        discountValue,
        notes,
        customerIds: allSelectedCustomerIds
      };

      let res;
      if (invoice) {
        res = await window.api.agentInvoices.update(invoice.id, payload);
      } else {
        res = await window.api.agentInvoices.create(payload);
      }

      if (res.success) {
        onSave();
        onClose();
      } else {
        setError(res.error || 'حدث خطأ أثناء حفظ الفاتورة');
      }
    } catch (err) {
      setError(err.message || 'حدث خطأ غير متوقع');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={invoice ? `${t('agent.editInvoice', 'تعديل الفاتورة')} #${invoice.invoice_number}` : t('agent.newInvoice', 'فاتورة جديدة')}>
      <form onSubmit={handleSubmit}>
        {error && (
          <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', color: '#ef4444', padding: '8px 12px', borderRadius: 8, fontSize: 13, marginBottom: 14 }}>
            ⚠️ {error}
          </div>
        )}

        {/* Invoice Number */}
        <div style={fieldStyle}>
          <label style={labelStyle}>{t('agent.invoiceNumber')}</label>
          <input required style={inputStyle} value={invoiceNumber} onChange={e => setInvoiceNumber(e.target.value)} placeholder="INV-0001-2026" />
        </div>

        {/* Discount Settings */}
        <div style={{ background: '#f8faff', border: '1px solid #e0e7ff', borderRadius: 10, padding: 12, marginBottom: 14 }}>
          <label style={{ ...labelStyle, color: '#4338ca', display: 'flex', alignItems: 'center', gap: 6, margin: '0 0 10px' }}>
            🏷️ {t('agent.discountLabel')}
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <div style={{ width: 140 }}>
              <label style={{ ...labelStyle, fontWeight: 500, fontSize: 11 }}>{t('agent.discountType')}</label>
              <select
                value={discountType}
                onChange={e => handleDiscountTypeChange(e.target.value)}
                style={{ ...inputStyle, background: '#fff', padding: '8px 10px' }}
              >
                <option value="amount">{t('agent.discountAmount')}</option>
                <option value="percent">{t('agent.discountPercent')}</option>
              </select>
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ ...labelStyle, fontWeight: 500, fontSize: 11 }}>{t('agent.discountValue')}</label>
              <input
                type="number" min="0" step="0.01"
                value={discountValue}
                onChange={e => setDiscountValue(parseFloat(e.target.value) || 0)}
                style={{ ...inputStyle, padding: '8px 10px' }}
              />
            </div>
          </div>
        </div>

        {/* Notes */}
        <div style={fieldStyle}>
          <label style={labelStyle}>{t('agent.notes')}</label>
          <textarea style={{ ...inputStyle, minHeight: 48, resize: 'vertical' }} value={notes} onChange={e => setNotes(e.target.value)} />
        </div>

        {/* Reservation list section */}
        <div style={fieldStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <label style={{ ...labelStyle, margin: 0, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
              <span>اختر الحجوزات التابعة للوسيط المشمولة بالفاتورة</span>
              {(availableReservations.length > 0 || availableLegacyCustomers.length > 0) && (
                <span style={{ fontSize: 11, background: '#e0e7ff', color: '#4338ca', padding: '2px 7px', borderRadius: 10, fontWeight: 600 }}>
                  {selectedResIds.length + selectedLegacyCustIds.length} / {availableReservations.length + availableLegacyCustomers.length}
                </span>
              )}
            </label>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" onClick={handleSelectAll} style={{ background: 'none', border: 'none', color: '#6366f1', fontSize: 11, cursor: 'pointer', padding: 0, fontWeight: 600 }}>الكل</button>
              <span style={{ color: '#d1d5db', fontSize: 11 }}>|</span>
              <button type="button" onClick={handleDeselectAll} style={{ background: 'none', border: 'none', color: '#6b7280', fontSize: 11, cursor: 'pointer', padding: 0, fontWeight: 600 }}>إلغاء الكل</button>
            </div>
          </div>

          {/* Hidden bookings count notification */}
          {hiddenCount > 0 && (
            <div style={{ fontSize: 11, color: '#4b5563', background: '#f3f4f6', border: '1px solid #e5e7eb', padding: '5px 10px', borderRadius: 6, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
              <span>ℹ️</span>
              <span>تم إخفاء <strong>{hiddenCount}</strong> {hiddenCount === 1 ? 'حجز مدرج' : 'حجوزات مدرجة'} في فواتير أخرى.</span>
            </div>
          )}

          {/* Search field */}
          {(availableReservations.length > 0 || availableLegacyCustomers.length > 0 || searchQuery) && (
            <div style={{ position: 'relative', marginBottom: 8 }}>
              <Search size={15} style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', color: '#9ca3af', pointerEvents: 'none' }} />
              <input
                type="text"
                placeholder="بحث برقم الحجز، اسم المسافر، رقم الجواز، أو الرحلة..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                style={{
                  ...inputStyle,
                  paddingRight: 32,
                  paddingLeft: searchQuery ? 30 : 12,
                  paddingTop: 7,
                  paddingBottom: 7,
                  fontSize: 12,
                  background: '#fff'
                }}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  style={{
                    position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)',
                    background: 'none', border: 'none', cursor: 'pointer', color: '#9ca3af',
                    display: 'flex', alignItems: 'center', padding: 2
                  }}
                >
                  <X size={14} />
                </button>
              )}
            </div>
          )}

          <div style={{ maxHeight: 220, overflowY: 'auto', border: '1px solid #e5e7eb', borderRadius: 8, padding: 8, display: 'flex', flexDirection: 'column', gap: 8, background: '#fff' }}>
            {availableReservations.length === 0 && availableLegacyCustomers.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px 16px', color: '#9ca3af', fontSize: 13, background: '#fafafa', borderRadius: 8, border: '1px dashed #e5e7eb' }}>
                {hiddenCount > 0 ? 'جميع حجوزات هذا الوسيط مدرجة في فواتير أخرى' : 'لا توجد حجوزات متاحة لهذا الوسيط حالياً'}
              </div>
            ) : filteredReservations.length === 0 && filteredLegacyCustomers.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px 16px', color: '#9ca3af', fontSize: 13, background: '#fafafa', borderRadius: 8, border: '1px dashed #e5e7eb' }}>
                🔍 لا توجد نتائج تطابق بحثك "{searchQuery}"
              </div>
            ) : (
              <>
                {filteredReservations.map(r => {
                  const checked = selectedResIds.includes(r.id);
                  const custNames = (r.customers || []).map(rc => `${rc.customer?.name || ''} ${rc.customer?.surname || ''}`).filter(Boolean).join(', ');
                  const deptDate = r.trip?.departure_date ? new Date(r.trip.departure_date).toLocaleDateString('ar-DZ') : '';
                  return (
                    <label key={r.id} style={{
                      display: 'flex', alignItems: 'flex-start', gap: 10, padding: '10px 12px', borderRadius: 8,
                      cursor: 'pointer', background: checked ? '#f5f3ff' : '#f9fafb',
                      border: `1px solid ${checked ? '#c7d2fe' : '#e5e7eb'}`,
                      transition: 'background .15s, border-color .15s'
                    }}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleReservation(r.id)}
                        style={{ cursor: 'pointer', marginTop: 3 }}
                      />
                      <div style={{ flex: 1, fontSize: 12 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 }}>
                          <span style={{ fontWeight: 700, color: checked ? '#3730a3' : '#1f2937', fontSize: 13 }}>
                            ✈️ {r.trip?.location || 'رحلة غير محدودة'} (حجز #{r.id})
                          </span>
                          <span style={{ fontWeight: 700, color: '#059669', fontSize: 12 }}>
                            💰 {r.adjusted_price} د.ج
                          </span>
                        </div>
                        <div style={{ color: '#4b5563', display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 4, fontSize: 11 }}>
                          <span>👥 المسافرون: <strong>{custNames || 'بدون أسماء'}</strong></span>
                          {deptDate && <span>🗓️ الإقلاع: {deptDate}</span>}
                        </div>
                      </div>
                    </label>
                  );
                })}

                {filteredLegacyCustomers.map(c => {
                  const checked = selectedLegacyCustIds.includes(c.id);
                  return (
                    <label key={`legacy-${c.id}`} style={{
                      display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderRadius: 8,
                      cursor: 'pointer', background: checked ? '#f5f3ff' : '#f9fafb',
                      border: `1px solid ${checked ? '#ddd6fe' : '#e5e7eb'}`
                    }}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => setSelectedLegacyCustIds(prev => prev.includes(c.id) ? prev.filter(id => id !== c.id) : [...prev, c.id])}
                        style={{ cursor: 'pointer' }}
                      />
                      <div style={{ display: 'flex', justifyContent: 'space-between', flex: 1, fontSize: 12 }}>
                        <span style={{ fontWeight: 600, color: checked ? '#4338ca' : '#374151' }}>👤 {c.name} {c.surname}</span>
                        <span style={{ color: '#6b7280', fontSize: 11 }}>{c.passport_number}</span>
                      </div>
                    </label>
                  );
                })}
              </>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20, borderTop: '1px solid #e5e7eb', paddingTop: 14 }}>
          <button type="button" onClick={onClose} style={btnGhost}>{t('common.cancel')}</button>
          <button type="submit" disabled={saving} style={btnPrimary}>
            {saving ? t('common.saving') : t('common.save')}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default AgentInvoiceEditModal;

