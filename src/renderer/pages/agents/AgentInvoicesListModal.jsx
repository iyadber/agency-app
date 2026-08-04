import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Printer, Pencil, Trash2, Plus, FileText, X } from 'lucide-react';
import AgentInvoiceEditModal from './AgentInvoiceEditModal';
import AgentInvoiceModal from './AgentInvoiceModal';

// ─── Modal Shell ─────────────────────────────────────────────────────────────
const Modal = ({ open, onClose, title, children }) => {
  if (!open) return null;
  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,.5)', zIndex: 2000,
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16
    }} onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{
        background: 'var(--modal-bg, #fff)', borderRadius: 16, width: '100%', maxWidth: 750,
        maxHeight: '90vh', overflow: 'auto', boxShadow: '0 25px 50px rgba(0,0,0,.3)',
        direction: 'rtl', fontFamily: 'Cairo, Tajawal, sans-serif'
      }}>
        <div style={{ padding: '18px 24px', borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: 'var(--text-primary, #111827)' }}>{title}</h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#6b7280', padding: 4 }}>
            <X size={20} />
          </button>
        </div>
        <div style={{ padding: 24 }}>{children}</div>
      </div>
    </div>
  );
};

// ─── Buttons ─────────────────────────────────────────────────────────────────
const btnPrimary = {
  padding: '8px 16px', background: '#6366f1', color: '#fff', border: 'none',
  borderRadius: 8, cursor: 'pointer', fontSize: 13, fontWeight: 600,
  fontFamily: 'Cairo, Tajawal, sans-serif', display: 'flex', alignItems: 'center', gap: 6
};
const btnGhost = { ...btnPrimary, background: 'transparent', color: '#6366f1', border: '1px solid #6366f1' };
const btnDanger = { ...btnPrimary, background: '#fef2f2', color: '#ef4444', border: '1px solid #fecaca', padding: '6px 12px' };
const btnSuccess = { ...btnPrimary, background: '#10b981', color: '#fff', border: 'none', padding: '6px 12px' };

const AgentInvoicesListModal = ({ open, onClose, agent }) => {
  const { t } = useTranslation();
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);

  // Edit / Create Modals
  const [showEdit, setShowEdit] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState(null);

  // Print Modal
  const [printingInvoiceId, setPrintingInvoiceId] = useState(null);

  const loadInvoices = async () => {
    if (!agent) return;
    setLoading(true);
    try {
      const res = await window.api.agentInvoices.getAllByAgent(agent.id);
      if (res.success) {
        setInvoices(res.data);
      }
    } catch (err) {
      console.error('Failed to load agent invoices:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && agent) {
      loadInvoices();
    }
  }, [open, agent]);

  const handleDelete = async (invoiceId) => {
    if (window.confirm('هل أنت متأكد من حذف هذه الفاتورة؟ لن تتمكن من استعادتها.')) {
      try {
        const res = await window.api.agentInvoices.delete(invoiceId);
        if (res.success) {
          loadInvoices();
        } else {
          alert('فشل في حذف الفاتورة: ' + res.error);
        }
      } catch (err) {
        alert('حدث خطأ غير متوقع: ' + err.message);
      }
    }
  };

  // Generate a unique sequential invoice number
  const suggestedNumber = agent
    ? `INV-${String(agent.id).padStart(4, '0')}-${new Date().getFullYear()}-${invoices.length + 1}`
    : '';

  const fmtDate = (d) => new Date(d).toLocaleDateString('ar-DZ', {
    year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
  });

  return (
    <Modal open={open} onClose={onClose} title={`فواتير العميل: ${agent?.name || ''}`}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div style={{ fontSize: 13, color: '#6b7280' }}>
          عدد الفواتير المسجلة: <strong>{invoices.length}</strong>
        </div>
        <button style={btnPrimary} onClick={() => { setEditingInvoice(null); setShowEdit(true); }}>
          <Plus size={15} />
          <span>{t('agent.newInvoice', 'فاتورة جديدة')}</span>
        </button>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 40, color: '#9ca3af' }}>{t('common.loading')}</div>
      ) : invoices.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '48px 20px', border: '1px dashed #d1d5db', borderRadius: 12, background: '#fafafa' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
            <FileText size={48} style={{ color: '#c7d2fe' }} />
          </div>
          <p style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#6b7280' }}>{t('agent.noInvoices', 'لا توجد فواتير مسجلة لهذا العميل')}</p>
          <button style={{ ...btnPrimary, margin: '14px auto 0' }} onClick={() => { setEditingInvoice(null); setShowEdit(true); }}>
            <Plus size={15} />
            <span>إنشاء أول فاتورة</span>
          </button>
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: '#f9fafb', borderBottom: '1px solid #e5e7eb' }}>
                <th style={{ padding: '12px 10px', textAlign: 'right', fontWeight: 700, color: '#374151' }}>{t('agent.invoiceNumber')}</th>
                <th style={{ padding: '12px 10px', textAlign: 'right', fontWeight: 700, color: '#374151' }}>{t('agent.invoiceDate')}</th>
                <th style={{ padding: '12px 10px', textAlign: 'center', fontWeight: 700, color: '#374151' }}>عدد الزبائن</th>
                <th style={{ padding: '12px 10px', textAlign: 'center', fontWeight: 700, color: '#374151' }}>التخفيض</th>
                <th style={{ padding: '12px 10px', textAlign: 'left', fontWeight: 700, color: '#374151' }}>خيارات</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv) => {
                const count = (inv.customers || []).length;
                const discountText = inv.discount_value > 0
                  ? (inv.discount_type === 'percent' ? `${inv.discount_value}%` : `${inv.discount_value} د.ج`)
                  : '—';
                return (
                  <tr key={inv.id} style={{ borderBottom: '1px solid #f3f4f6', transition: 'background .15s' }}
                      onMouseEnter={e => e.currentTarget.style.background = '#f9fafb'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                    <td style={{ padding: '12px 10px', fontWeight: 700, color: '#1a1a2e' }}>#{inv.invoice_number}</td>
                    <td style={{ padding: '12px 10px', color: '#4b5563', fontSize: 12 }}>{fmtDate(inv.creation_date)}</td>
                    <td style={{ padding: '12px 10px', textAlign: 'center' }}>
                      <span style={{ background: '#eef2ff', color: '#4338ca', padding: '3px 8px', borderRadius: 12, fontSize: 11, fontWeight: 700 }}>
                        {count} مسافر
                      </span>
                    </td>
                    <td style={{ padding: '12px 10px', textAlign: 'center', color: inv.discount_value > 0 ? '#b45309' : '#6b7280', fontWeight: inv.discount_value > 0 ? '700' : 'normal' }}>
                      {discountText}
                    </td>
                    <td style={{ padding: '12px 10px', display: 'flex', gap: 6, justifyContent: 'flex-end', alignItems: 'center' }}>
                      <button style={{ ...btnSuccess, display: 'inline-flex', alignItems: 'center', gap: 6 }} onClick={() => setPrintingInvoiceId(inv.id)}>
                        <Printer size={14} />
                        <span>{t('agent.printInvoice')}</span>
                      </button>
                      <button style={{ ...btnGhost, padding: '6px 10px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }} onClick={() => { setEditingInvoice(inv); setShowEdit(true); }}>
                        <Pencil size={14} />
                      </button>
                      <button style={{ ...btnDanger, padding: '6px 10px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }} onClick={() => handleDelete(inv.id)}>
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Edit / Create Form Modal */}
      <AgentInvoiceEditModal
        open={showEdit}
        onClose={() => setShowEdit(false)}
        agent={agent}
        invoice={editingInvoice}
        suggestedNumber={suggestedNumber}
        onSave={loadInvoices}
      />

      {/* Print Preview Modal */}
      {printingInvoiceId && (
        <AgentInvoiceModal
          invoiceId={printingInvoiceId}
          onClose={() => setPrintingInvoiceId(null)}
        />
      )}
    </Modal>
  );
};

export default AgentInvoicesListModal;
