import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

// ─── Utility: number to Arabic words ──────────────────────────────────────────
const ones = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة',
  'عشرة', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر',
  'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
const tens = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];

const convertHundreds = (n) => {
  if (n === 0) return '';
  if (n < 20) return ones[n];
  if (n < 100) {
    const t = tens[Math.floor(n / 10)];
    const o = ones[n % 10];
    return o ? `${o} و${t}` : t;
  }
  const h = Math.floor(n / 100);
  const rem = n % 100;
  const prefix = h === 1 ? 'مئة' : h === 2 ? 'مئتان' : `${ones[h]} مئة`;
  return rem ? `${prefix} و${convertHundreds(rem)}` : prefix;
};

const numberToArabicWords = (amount) => {
  const n = Math.round(amount);
  if (n === 0) return 'صفر دينار جزائري';
  let result = '';
  const millions = Math.floor(n / 1_000_000);
  const thousands = Math.floor((n % 1_000_000) / 1_000);
  const remainder = n % 1_000;
  if (millions) result += `${convertHundreds(millions)} مليون `;
  if (thousands) {
    result += thousands === 1 ? 'ألف ' : thousands === 2 ? 'ألفان ' : `${convertHundreds(thousands)} آلاف `;
  }
  if (remainder) result += convertHundreds(remainder) + ' ';
  return result.trim() + ' دينار جزائري';
};

// ─── Invoice print styles (injected) ─────────────────────────────────────────
const PRINT_STYLE = `
@import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap');
@media print {
  html, body {
    margin: 0 !important;
    padding: 0 !important;
    background: #fff !important;
    width: 100% !important;
    height: auto !important;
    overflow: visible !important;
    direction: rtl !important;
  }

  /* Hide all non-printable elements */
  body * {
    visibility: hidden !important;
  }

  /* Show only the invoice container */
  #agent-invoice-print, #agent-invoice-print * {
    visibility: visible !important;
    box-sizing: border-box !important;
  }

  #agent-invoice-print {
    position: absolute !important;
    left: 0 !important;
    top: 0 !important;
    width: 100% !important;
    max-width: 100% !important;
    min-width: 100% !important;
    height: auto !important;
    z-index: 99999 !important;
    background: #fff !important;
    padding: 0 !important;
    margin: 0 !important;
    box-shadow: none !important;
    font-size: 11px !important;
  }

  /* Define A4 page dimensions and appropriate margins */
  @page {
    size: A4 portrait;
    margin: 10mm 10mm 10mm 10mm;
  }

  /* High-contrast color print overrides */
  .print-header {
    border-bottom: 2px solid #000 !important;
    padding-bottom: 8px !important;
    margin-bottom: 12px !important;
  }
  .print-header-title {
    color: #000 !important;
    font-size: 20px !important;
  }
  .print-badge {
    background: #f3f4f6 !important;
    border: 1px solid #000 !important;
    color: #000 !important;
    font-size: 14px !important;
    padding: 2px 12px !important;
  }
  .print-agent-info {
    background: #fafafa !important;
    border: 1px solid #000 !important;
    color: #000 !important;
    padding: 8px 12px !important;
    margin-bottom: 12px !important;
  }
  .print-trip-header {
    background: #e5e7eb !important;
    color: #000 !important;
    border: 1px solid #000 !important;
    padding: 6px 10px !important;
  }
  .print-table {
    width: 100% !important;
    border-collapse: collapse !important;
    table-layout: fixed !important;
  }
  .print-table th {
    background: #f3f4f6 !important;
    color: #000 !important;
    border: 1px solid #000 !important;
    padding: 5px 3px !important;
    font-size: 10.5px !important;
  }
  .print-table td {
    border: 1px solid #000 !important;
    color: #000 !important;
    padding: 5px 3px !important;
    font-size: 10.5px !important;
  }
  .print-table tr {
    background: #fff !important;
  }
  .print-total-row {
    background: #f3f4f6 !important;
    color: #000 !important;
    border: 1px solid #000 !important;
  }
  .print-amount-words {
    background: #fafafa !important;
    border: 1px solid #000 !important;
    color: #000 !important;
    padding: 8px 12px !important;
    margin-top: 10px !important;
  }
}
`;

// ─── Modal shell ─────────────────────────────────────────────────────────────
const Modal = ({ open, onClose, children }) => {
  if (!open) return null;
  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,.55)', zIndex: 2000,
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16
    }} onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{
        background: '#fff', borderRadius: 16, width: '100%', maxWidth: 700,
        maxHeight: '95vh', overflow: 'auto', boxShadow: '0 30px 60px rgba(0,0,0,.35)',
        fontFamily: 'Cairo, Tajawal, sans-serif', direction: 'rtl'
      }}>
        {children}
      </div>
    </div>
  );
};

// ─── Discount settings panel ──────────────────────────────────────────────────
const DiscountPanel = ({ discountType, setDiscountType, discountValue, setDiscountValue, t }) => (
  <div style={{ background: '#f8faff', border: '1px solid #e0e7ff', borderRadius: 12, padding: 18, marginBottom: 20 }}>
    <h4 style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 700, color: '#4338ca' }}>
      🏷️ {t('agent.discountLabel')}
    </h4>
    <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
      <div>
        <label style={{ display: 'block', fontSize: 12, color: '#6b7280', marginBottom: 4 }}>{t('agent.discountType')}</label>
        <select
          value={discountType}
          onChange={e => setDiscountType(e.target.value)}
          style={{ padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 13, background: '#fff', cursor: 'pointer', fontFamily: 'Cairo, Tajawal, sans-serif' }}
        >
          <option value="amount">{t('agent.discountAmount')}</option>
          <option value="percent">{t('agent.discountPercent')}</option>
        </select>
      </div>
      <div style={{ flex: 1, minWidth: 120 }}>
        <label style={{ display: 'block', fontSize: 12, color: '#6b7280', marginBottom: 4 }}>{t('agent.discountValue')}</label>
        <input
          type="number" min="0" step="0.01"
          value={discountValue}
          onChange={e => setDiscountValue(parseFloat(e.target.value) || 0)}
          style={{ width: '100%', padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 14, fontFamily: 'Cairo, Tajawal, sans-serif', boxSizing: 'border-box' }}
        />
      </div>
    </div>
  </div>
);

// ─── Invoice document ─────────────────────────────────────────────────────────
const InvoiceDoc = ({ invoiceData, discountType, discountValue, invoiceNumber, t }) => {
  if (!invoiceData) return null;
  const { agent, lines } = invoiceData;

  // ── Group lines by trip ──────────────────────────────────────────────────
  // Group by trip first, then by unit price so they appear in one table
  const tripsMap = lines.reduce((acc, line) => {
    const tripId = line.trip_id || 'no-trip';
    if (!acc[tripId]) {
      acc[tripId] = {
        trip_id: tripId,
        trip_location: line.trip_location,
        departure_date: line.departure_date,
        return_date: line.return_date,
        priceGroups: {}
      };
    }
    const unitPrice = line.unit_price || 0;
    if (!acc[tripId].priceGroups[unitPrice]) {
      acc[tripId].priceGroups[unitPrice] = {
        unitPrice,
        passengers: []
      };
    }
    acc[tripId].priceGroups[unitPrice].passengers.push(line);
    return acc;
  }, {});
  const groupedTrips = Object.values(tripsMap);

  const subtotal = lines.reduce((s, line) => s + (line.total || 0), 0);
  const safeDiscountVal = Math.max(0, discountValue || 0);
  const discountAmt = discountType === 'percent'
    ? (subtotal * Math.min(100, safeDiscountVal) / 100)
    : Math.min(safeDiscountVal, subtotal);
  const total = Math.max(0, subtotal - discountAmt);

  const fmt = (n) => n.toLocaleString('ar-DZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtDate = (d) => d ? new Date(d).toLocaleDateString('ar-DZ') : '—';
  const today = new Date().toLocaleDateString('ar-DZ');

  // Trip color palette for headers
  const tripColors = [
    { bg: '#4f46e5', light: '#eef2ff', border: '#a5b4fc' },
    { bg: '#059669', light: '#ecfdf5', border: '#6ee7b7' },
    { bg: '#d97706', light: '#fffbeb', border: '#fcd34d' },
    { bg: '#dc2626', light: '#fef2f2', border: '#fca5a5' },
    { bg: '#7c3aed', light: '#f5f3ff', border: '#c4b5fd' },
    { bg: '#0284c7', light: '#f0f9ff', border: '#7dd3fc' },
  ];

  // Running row counter for serial numbers across all groups
  let rowCounter = 0;

  return (
    <div id="agent-invoice-print" style={{
      background: '#ffffff', padding: '32px 36px', fontFamily: 'Cairo, Tajawal, sans-serif',
      direction: 'rtl', color: '#0f172a', fontSize: 13, lineHeight: 1.6, boxSizing: 'border-box'
    }}>
      {/* Top Accent Line */}
      <div style={{ height: 4, background: '#0f172a', marginBottom: 20, borderRadius: 2 }} />

      {/* ── Official Administrative Header ── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, paddingBottom: 16, borderBottom: '2px solid #0f172a' }}>
        {/* Right side: Agency Name & Legal Subtitle */}
        <div>
          <div style={{ fontSize: 24, fontWeight: 900, color: '#0f172a', letterSpacing: -0.5 }}>
            وكالة السفر الجزائرية
          </div>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#475569', marginTop: 2 }}>
            وكالة السياحة والأسفار (معتمدة رسمياً)
          </div>
          <div style={{ fontSize: 11, color: '#64748b', marginTop: 6, display: 'flex', flexColumn: 'column', gap: 2 }}>
            <span>الجزائر العاصمة — الهاتف: 0550000000</span>
          </div>
        </div>

        {/* Left side: Formal Document Badge */}
        <div style={{
          border: '2px solid #0f172a', borderRadius: 6, overflow: 'hidden', minWidth: 220, textAlign: 'center', background: '#f8fafc'
        }}>
          <div style={{ background: '#0f172a', color: '#ffffff', padding: '6px 12px', fontSize: 15, fontWeight: 800, letterSpacing: 1 }}>
            فاتورة حجز / INVOICE
          </div>
          <div style={{ padding: '8px 12px', fontSize: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#475569', fontWeight: 600 }}>الرقم:</span>
              <span style={{ fontWeight: 800, color: '#0f172a', fontFamily: 'monospace' }}>{invoiceNumber}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#475569', fontWeight: 600 }}>التاريخ:</span>
              <span style={{ fontWeight: 700, color: '#0f172a' }}>{today}</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Recipient / Agent Information Block ── */}
      <div style={{
        border: '1px solid #cbd5e1', borderRadius: 6, background: '#f8fafc', padding: '12px 16px', marginBottom: 20
      }}>
        <div style={{ fontSize: 11, fontWeight: 800, color: '#64748b', textTransform: 'uppercase', marginBottom: 4, letterSpacing: 0.5 }}>
          بيانات العميل / الوسيط (المستفيد)
        </div>
        <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a', marginBottom: 6 }}>
          السيد / السيدة: <span style={{ color: '#1e40af' }}>{agent.name}</span>
        </div>
        <div style={{ display: 'flex', gap: 24, fontSize: 12, color: '#334155', flexWrap: 'wrap' }}>
          {agent.phone && <span><strong>رقم الهاتف:</strong> {agent.phone}</span>}
          {agent.email && <span><strong>البريد الإلكتروني:</strong> {agent.email}</span>}
          {agent.address && <span><strong>العنوان:</strong> {agent.address}</span>}
        </div>
      </div>

      {/* ── Grouped Trip Lines & Tables ── */}
      {lines.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 32, color: '#94a3b8', border: '1px dashed #cbd5e1', borderRadius: 6, marginBottom: 20 }}>
          {t('agent.noReservations', 'لا توجد حجوزات مشمولة بالفاتورة')}
        </div>
      ) : (
        <div style={{ marginBottom: 20 }}>
          {groupedTrips.map((group) => (
            <div key={group.trip_id} style={{ marginBottom: 20, border: '1px solid #cbd5e1', borderRadius: 6, overflow: 'hidden' }}>

              {/* Trip Section Banner */}
              <div style={{
                background: '#1e293b', color: '#ffffff', padding: '8px 14px',
                display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13
              }}>
                <div style={{ fontWeight: 800 }}>
                  ✈️ الرحلة: {group.trip_location}
                </div>
                <div style={{ fontSize: 11, color: '#cbd5e1' }}>
                  <span>تاريخ الانطلاق: {fmtDate(group.departure_date)}</span>
                  {group.return_date && <span>  |  تاريخ العودة: {fmtDate(group.return_date)}</span>}
                </div>
              </div>

              {/* Table Grid */}
              <table className="print-table" style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', fontSize: 12 }}>
                <thead>
                  <tr style={{ background: '#f1f5f9' }}>
                    {(() => {
                      const columnWidths = ['6%', '26%', '16%', '7%', '16%', '15%', '14%'];
                      return ['ت', 'اسم المسافر', 'رقم جواز السفر', 'العدد', 'سعر الفرد', 'الإجمالي', 'حالة الدفع'].map((h, i) => (
                        <th key={i} style={{
                          width: columnWidths[i], padding: '7px 4px', textAlign: 'center', fontWeight: 800,
                          border: '1px solid #cbd5e1', fontSize: 11, color: '#0f172a'
                        }}>{h}</th>
                      ));
                    })()}
                  </tr>
                </thead>
                <tbody>
                  {Object.values(group.priceGroups).map((priceGroup) => {
                    rowCounter++;
                    const passengersCount = priceGroup.passengers.length;
                    const unitPrice = priceGroup.unitPrice;
                    const groupLineTotal = passengersCount * unitPrice;

                    return (
                      <tr key={unitPrice} style={{ background: '#ffffff' }}>
                        <td style={{ padding: '8px 4px', textAlign: 'center', border: '1px solid #cbd5e1', color: '#64748b', fontSize: 11 }}>
                          {rowCounter}
                        </td>
                        
                        {/* Stacked Passenger Names */}
                        <td style={{ padding: '8px 6px', textAlign: 'center', border: '1px solid #cbd5e1', fontWeight: 700, color: '#0f172a' }}>
                          {priceGroup.passengers.map((p, idx) => (
                            <div key={idx} style={{ marginBottom: idx < passengersCount - 1 ? 4 : 0 }}>
                              {p.customer_name}
                            </div>
                          ))}
                        </td>
                        
                        {/* Stacked Passport Numbers */}
                        <td style={{ padding: '8px 6px', textAlign: 'center', border: '1px solid #cbd5e1', fontFamily: 'monospace', fontSize: 11, color: '#334155' }}>
                          {priceGroup.passengers.map((p, idx) => (
                            <div key={idx} style={{ marginBottom: idx < passengersCount - 1 ? 4 : 0 }}>
                              {p.passport_number || '—'}
                            </div>
                          ))}
                        </td>
                        
                        {/* Qty */}
                        <td style={{ padding: '8px 4px', textAlign: 'center', border: '1px solid #cbd5e1', fontWeight: 700 }}>
                          {passengersCount}
                        </td>
                        
                        {/* Unit Price */}
                        <td style={{ padding: '8px 4px', textAlign: 'center', border: '1px solid #cbd5e1' }}>
                          {unitPrice === 0 ? '—' : `${fmt(unitPrice)} د.ج`}
                        </td>
                        
                        {/* Line Total */}
                        <td style={{ padding: '8px 4px', textAlign: 'center', border: '1px solid #cbd5e1', fontWeight: 800, color: '#0f172a' }}>
                          {groupLineTotal === 0 ? '—' : `${fmt(groupLineTotal)} د.ج`}
                        </td>
                        
                        {/* Payment Statuses */}
                        <td style={{ padding: '8px 4px', textAlign: 'center', border: '1px solid #cbd5e1' }}>
                          {priceGroup.passengers.map((p, idx) => {
                            const noRes = !p.reservation_id;
                            const statusLabel = noRes ? '—' :
                              p.payment_status === 'completed' ? 'مكتمل' :
                              p.payment_status === 'partial' ? 'جزئي' : 'معلّق';
                            return (
                              <div key={idx} style={{ fontWeight: 700, fontSize: 11, color: '#334155', marginBottom: idx < passengersCount - 1 ? 4 : 0 }}>
                                {statusLabel}
                              </div>
                            );
                          })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}

      {/* ── Financial Calculations & Totals Block ── */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 20 }}>
        <table style={{ borderCollapse: 'collapse', fontSize: 12, minWidth: 340, border: '1px solid #0f172a' }}>
          <tbody>
            {/* Per-trip breakdown */}
            {groupedTrips.map((group) => {
              const gt = Object.values(group.priceGroups).reduce((sum, pg) => sum + (pg.passengers.length * pg.unitPrice), 0);
              return (
                <tr key={group.trip_id} style={{ background: '#f8fafc' }}>
                  <td style={{ padding: '6px 14px', border: '1px solid #cbd5e1', color: '#334155', fontWeight: 600 }}>
                    مجموع رحلة {group.trip_location}:
                  </td>
                  <td style={{ padding: '6px 14px', textAlign: 'center', border: '1px solid #cbd5e1', fontWeight: 700 }}>
                    {fmt(gt)} د.ج
                  </td>
                </tr>
              );
            })}
            {/* Subtotal */}
            <tr style={{ background: '#f1f5f9' }}>
              <td style={{ padding: '8px 14px', border: '1px solid #cbd5e1', fontWeight: 700, color: '#0f172a' }}>المجموع الفرعي الإجمالي:</td>
              <td style={{ padding: '8px 14px', textAlign: 'center', border: '1px solid #cbd5e1', fontWeight: 800 }}>{fmt(subtotal)} د.ج</td>
            </tr>
            {/* Discount if present */}
            {discountAmt > 0 && (
              <tr style={{ background: '#ffffff' }}>
                <td style={{ padding: '8px 14px', border: '1px solid #cbd5e1', fontWeight: 700, color: '#b45309' }}>
                  مبلغ التخفيض الممنوح {discountType === 'percent' ? `(${discountValue}%)` : ''}:
                </td>
                <td style={{ padding: '8px 14px', textAlign: 'center', border: '1px solid #cbd5e1', fontWeight: 800, color: '#b45309' }}>
                  - {fmt(discountAmt)} د.ج
                </td>
              </tr>
            )}
            {/* Grand Total */}
            <tr style={{ background: '#0f172a', color: '#ffffff' }}>
              <td style={{ padding: '10px 14px', border: '1px solid #0f172a', fontWeight: 900, fontSize: 14 }}>المجموع الصافي النهائي:</td>
              <td style={{ padding: '10px 14px', textAlign: 'center', border: '1px solid #0f172a', fontWeight: 900, fontSize: 15, letterSpacing: 0.5 }}>{fmt(total)} د.ج</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* ── Amount in Words (Formal Administrative Box) ── */}
      <div style={{ border: '1px solid #94a3b8', borderRadius: 4, background: '#f8fafc', padding: '10px 14px', fontSize: 12, marginBottom: 36 }}>
        <strong style={{ color: '#0f172a' }}>المبلغ الصافي بالحروف:</strong>{' '}
        <span style={{ fontWeight: 800, color: '#1e40af' }}>فقط {numberToArabicWords(total)} لا غير.</span>
      </div>

      {/* ── Official Stamp and Signature Block ── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '0 20px', marginBottom: 20 }}>
        <div style={{ textAlign: 'center', width: 200 }}>
          <div style={{ fontSize: 12, fontWeight: 800, color: '#0f172a', marginBottom: 45 }}>توقيع المتعامل / الوسيط</div>
          <div style={{ borderTop: '1px dashed #94a3b8', paddingTop: 4, fontSize: 11, color: '#64748b' }}>الاسم والتاريخ</div>
        </div>

        <div style={{ textAlign: 'center', width: 220 }}>
          <div style={{ fontSize: 12, fontWeight: 800, color: '#0f172a', marginBottom: 45 }}>توقيع وختم الوكالة (المدير)</div>
          <div style={{ borderTop: '1px solid #0f172a', paddingTop: 4, fontSize: 11, color: '#0f172a', fontWeight: 700 }}>الختم الرسمي للمؤسسة</div>
        </div>
      </div>

      {/* ── Formal Footer ── */}
      <div style={{ marginTop: 24, borderTop: '1px solid #cbd5e1', paddingTop: 10, textAlign: 'center', fontSize: 10, color: '#64748b' }}>
        وثيقة إدارية رسمية صادرة عن وكالة السفر الجزائرية — شكراً لتعاملكم معنا
      </div>
    </div>
  );
};

// ─── Main Modal Component ─────────────────────────────────────────────────────
const AgentInvoiceModal = ({ invoiceId, onClose }) => {
  const { t } = useTranslation();
  const [invoiceData, setInvoiceData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const savedDiscountType = localStorage.getItem('agent_invoice_discount_type') || 'amount';
  const [discountType, setDiscountType] = useState(savedDiscountType);
  const [discountValue, setDiscountValue] = useState(0);
  const styleRef = useRef(null);

  // Inject print CSS
  useEffect(() => {
    const style = document.createElement('style');
    style.textContent = PRINT_STYLE;
    document.head.appendChild(style);
    styleRef.current = style;
    return () => { if (styleRef.current) document.head.removeChild(styleRef.current); };
  }, []);

  // Load invoice data
  useEffect(() => {
    if (!invoiceId) return;
    setLoading(true);
    window.api.agentInvoices.getPrintData(invoiceId).then(res => {
      if (res.success) {
        setInvoiceData(res.data);
        const pref = localStorage.getItem('agent_invoice_discount_type') || 'amount';
        setDiscountType(res.data.discount_type || pref);
        setDiscountValue(res.data.discount_value || 0);
      } else {
        setError(res.error);
      }
      setLoading(false);
    });
  }, [invoiceId]);

  const invoiceNumber = invoiceData ? invoiceData.invoice_number : '';
  const agentName = invoiceData && invoiceData.agent ? invoiceData.agent.name : '';

  const handlePrint = () => {
    const printContent = document.getElementById('agent-invoice-print');
    if (!printContent) return;

    // Create an isolated invisible iframe for 100% full-page A4 printing without modal overflow clipping
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html dir="rtl" lang="ar">
      <head>
        <meta charset="utf-8">
        <title>فاتورة - ${invoiceNumber}</title>
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap" rel="stylesheet">
        <style>
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body {
            font-family: 'Cairo', Tajawal, sans-serif;
            direction: rtl;
            background: #fff;
            color: #0f172a;
            padding: 8mm;
            width: 100%;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          @page {
            size: A4 portrait;
            margin: 8mm;
          }
          table { width: 100%; border-collapse: collapse; table-layout: fixed; }
          th, td { border: 1px solid #64748b !important; padding: 6px 4px; font-size: 11px; text-align: center; word-break: break-word; }
          th { background: #f1f5f9 !important; color: #0f172a !important; font-weight: 800; }
        </style>
      </head>
      <body>
        ${printContent.innerHTML}
      </body>
      </html>
    `);
    doc.close();

    iframe.contentWindow.focus();
    setTimeout(() => {
      iframe.contentWindow.print();
      setTimeout(() => {
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
      }, 1000);
    }, 300);
  };

  const handleUpdateDiscountType = (newType) => {
    setDiscountType(newType);
    localStorage.setItem('agent_invoice_discount_type', newType);
    if (invoiceId) {
      window.api.agentInvoices.updateDiscount({
        invoiceId,
        discountType: newType,
        discountValue
      });
    }
  };

  const handleUpdateDiscountValue = (newVal) => {
    setDiscountValue(newVal);
    if (invoiceId) {
      window.api.agentInvoices.updateDiscount({
        invoiceId,
        discountType,
        discountValue: newVal
      });
    }
  };

  const getSubtotal = () => {
    if (!invoiceData) return 0;
    return invoiceData.lines.reduce((s, line) => s + (line.total || 0), 0);
  };
  const subtotal = getSubtotal();
  const safeDiscountVal = Math.max(0, discountValue || 0);
  const discountAmt = discountType === 'percent'
    ? (subtotal * Math.min(100, safeDiscountVal) / 100)
    : Math.min(safeDiscountVal, subtotal);
  const total = Math.max(0, subtotal - discountAmt);
  const fmt = n => n.toLocaleString('ar-DZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const btnPrimary = { padding: '10px 22px', background: '#6366f1', color: '#fff', border: 'none', borderRadius: 10, cursor: 'pointer', fontSize: 14, fontWeight: 700, fontFamily: 'Cairo, Tajawal, sans-serif', display: 'flex', alignItems: 'center', gap: 6 };
  const btnGhost = { ...btnPrimary, background: 'transparent', color: '#6366f1', border: '1px solid #6366f1' };

  return (
    <Modal open={true} onClose={onClose}>
      {/* Modal header */}
      <div style={{ padding: '18px 24px', borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: '#1a1a2e' }}>
          🖨️ {t('agent.printInvoice')} — {agentName}
        </h3>
        <button onClick={onClose} style={{ background: 'none', border: 'none', fontSize: 24, cursor: 'pointer', color: '#6b7280', lineHeight: 1 }}>×</button>
      </div>

      <div style={{ padding: 24 }}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: 40, color: '#9ca3af' }}>{t('common.loading')}</div>
        ) : error ? (
          <div style={{ textAlign: 'center', padding: 40, color: '#ef4444' }}>{error}</div>
        ) : (
          <>
            {/* Discount panel */}
            <DiscountPanel
              discountType={discountType} setDiscountType={handleUpdateDiscountType}
              discountValue={discountValue} setDiscountValue={handleUpdateDiscountValue}
              t={t}
            />

            {/* Summary badge */}
            <div style={{ display: 'flex', gap: 16, marginBottom: 16, flexWrap: 'wrap' }}>
              {[
                { label: t('agent.subtotal'), val: fmt(subtotal) + ' د.ج', color: '#6366f1' },
                { label: t('agent.discountRow'), val: fmt(discountAmt) + ' د.ج', color: '#f59e0b' },
                { label: t('agent.total'), val: fmt(total) + ' د.ج', color: '#10b981' },
              ].map(({ label, val, color }, i) => (
                <div key={i} style={{ flex: 1, minWidth: 140, background: '#f9fafb', borderRadius: 10, padding: '10px 14px', border: `2px solid ${color}20` }}>
                  <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 2 }}>{label}</div>
                  <div style={{ fontSize: 16, fontWeight: 800, color }}>{val}</div>
                </div>
              ))}
            </div>

            {/* Invoice preview */}
            <div style={{ border: '1px solid #e5e7eb', borderRadius: 10, overflow: 'hidden', marginBottom: 20, maxHeight: 380, overflowY: 'auto' }}>
              <InvoiceDoc
                invoiceData={invoiceData}
                discountType={discountType}
                discountValue={discountValue}
                invoiceNumber={invoiceNumber}
                t={t}
              />
            </div>

            {/* Action buttons */}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button style={btnGhost} onClick={onClose}>{t('common.cancel')}</button>
              <button id="confirm-print-invoice" style={{ ...btnPrimary, background: '#10b981' }} onClick={handlePrint}>
                🖨️ {t('agent.printInvoice')}
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
};

export default AgentInvoiceModal;
