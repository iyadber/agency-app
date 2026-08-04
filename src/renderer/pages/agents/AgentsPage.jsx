import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { UserPlus, FileText, Pencil, Trash2, Phone, Mail, MapPin, Search, Plus, Users, X, BookmarkPlus } from 'lucide-react';
import AgentInvoicesListModal from './AgentInvoicesListModal';

// ─── Notification helper ─────────────────────────────────────────────────────
const useToast = () => {
  const [toasts, setToasts] = useState([]);
  const add = useCallback((msg, type = 'success') => {
    const id = Date.now();
    setToasts(p => [...p, { id, msg, type }]);
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), 3500);
  }, []);
  return { toasts, add };
};

const ToastContainer = ({ toasts }) => (
  <div style={{ position: 'fixed', top: 20, left: '50%', transform: 'translateX(-50%)', zIndex: 9999, display: 'flex', flexDirection: 'column', gap: 8 }}>
    {toasts.map(t => (
      <div key={t.id} style={{
        padding: '10px 20px', borderRadius: 10, color: '#fff', fontFamily: 'Cairo, Tajawal, sans-serif',
        background: t.type === 'success' ? '#22c55e' : '#ef4444',
        boxShadow: '0 4px 20px rgba(0,0,0,.2)', animation: 'fadeIn .3s ease'
      }}>{t.msg}</div>
    ))}
  </div>
);

// ─── Modal ───────────────────────────────────────────────────────────────────
const Modal = ({ open, onClose, title, children }) => {
  if (!open) return null;
  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,.5)', zIndex: 1000,
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16
    }} onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{
        background: 'var(--modal-bg, #fff)', borderRadius: 16, width: '100%', maxWidth: 600,
        maxHeight: '90vh', overflow: 'auto', boxShadow: '0 25px 50px rgba(0,0,0,.3)',
        direction: 'rtl', fontFamily: 'Cairo, Tajawal, sans-serif'
      }}>
        <div style={{ padding: '20px 24px', borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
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

// ─── Input helper ─────────────────────────────────────────────────────────────
const Field = ({ label, children }) => (
  <div style={{ marginBottom: 16 }}>
    <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-secondary, #4b5563)', marginBottom: 6 }}>{label}</label>
    {children}
  </div>
);

const inputStyle = {
  width: '100%', padding: '10px 12px', border: '1px solid #d1d5db', borderRadius: 8,
  fontSize: 14, outline: 'none', boxSizing: 'border-box',
  background: 'var(--input-bg, #f9fafb)', color: 'var(--text-primary, #111827)',
  fontFamily: 'Cairo, Tajawal, sans-serif', direction: 'rtl'
};

// ─── Agent Form ──────────────────────────────────────────────────────────────
const AgentForm = ({ initial = {}, onSave, onCancel, saving }) => {
  const { t } = useTranslation();
  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '', notes: '', ...initial });
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  return (
    <form onSubmit={e => { e.preventDefault(); onSave(form); }}>
      <Field label={`${t('agent.name')} *`}>
        <input required style={inputStyle} value={form.name} onChange={set('name')} placeholder={t('agent.name')} />
      </Field>
      <Field label={t('agent.phone')}>
        <input style={inputStyle} value={form.phone || ''} onChange={set('phone')} placeholder="0555 000 000" />
      </Field>
      <Field label={t('agent.email')}>
        <input style={inputStyle} type="email" value={form.email || ''} onChange={set('email')} placeholder="email@example.com" />
      </Field>
      <Field label={t('agent.address')}>
        <input style={inputStyle} value={form.address || ''} onChange={set('address')} />
      </Field>
      <Field label={t('agent.notes')}>
        <textarea style={{ ...inputStyle, minHeight: 72, resize: 'vertical' }} value={form.notes || ''} onChange={set('notes')} />
      </Field>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 8 }}>
        <button type="button" onClick={onCancel} style={{ padding: '10px 20px', border: '1px solid #d1d5db', borderRadius: 8, background: 'transparent', cursor: 'pointer', fontFamily: 'inherit', fontSize: 14 }}>
          {t('common.cancel')}
        </button>
        <button type="submit" disabled={saving} style={{ padding: '10px 24px', border: 'none', borderRadius: 8, background: '#6366f1', color: '#fff', cursor: 'pointer', fontFamily: 'inherit', fontSize: 14, fontWeight: 600 }}>
          {saving ? t('common.saving') : t('common.save')}
        </button>
      </div>
    </form>
  );
};

// ─── Link Reservation Modal ──────────────────────────────────────────────────
const LinkReservationModal = ({ open, onClose, agent, allReservations, onLinkReservation, onUnlinkReservation }) => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState('linked'); // 'linked' | 'unlinked'
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 8; // Paginate items for maximum performance with 1000+ items

  useEffect(() => {
    setSearch('');
    setPage(1);
  }, [activeTab, open, agent]);

  if (!open || !agent) return null;

  // 1. Linked reservations (agent_id === agent.id)
  const linkedAll = allReservations.filter(r => r.agent_id === agent.id);
  const linkedFiltered = linkedAll.filter(r => {
    if (!search.trim()) return true;
    const tripLocation = r.trip?.location || '';
    const custNames = (r.customers || []).map(rc => `${rc.customer?.name || ''} ${rc.customer?.surname || ''}`).join(' ');
    const query = `${tripLocation} ${custNames} #${r.id}`.toLowerCase();
    return query.includes(search.toLowerCase());
  });

  // 2. Unlinked reservations: ONLY those where agent_id is null/empty (not assigned to ANY agent!)
  const unlinkedAll = allReservations.filter(r => !r.agent_id);
  const unlinkedFiltered = unlinkedAll.filter(r => {
    if (!search.trim()) return true;
    const tripLocation = r.trip?.location || '';
    const custNames = (r.customers || []).map(rc => `${rc.customer?.name || ''} ${rc.customer?.surname || ''}`).join(' ');
    const query = `${tripLocation} ${custNames} #${r.id}`.toLowerCase();
    return query.includes(search.toLowerCase());
  });

  const activeList = activeTab === 'linked' ? linkedFiltered : unlinkedFiltered;
  const totalPages = Math.ceil(activeList.length / pageSize) || 1;
  const paginatedList = activeList.slice((page - 1) * pageSize, page * pageSize);

  return (
    <Modal open={open} onClose={onClose} title={`إدارة حجوزات الوسيط — ${agent.name}`}>
      {/* Tab Controls */}
      <div style={{ display: 'flex', gap: 6, borderBottom: '1px solid #e5e7eb', paddingBottom: 10, marginBottom: 16 }}>
        <button
          type="button"
          onClick={() => { setActiveTab('linked'); setPage(1); }}
          style={{
            flex: 1, padding: '9px 14px', borderRadius: 8, fontSize: 13, fontWeight: 700,
            cursor: 'pointer', border: 'none', transition: 'all 0.15s',
            background: activeTab === 'linked' ? '#eef2ff' : '#f9fafb',
            color: activeTab === 'linked' ? '#4338ca' : '#6b7280',
            borderBottom: activeTab === 'linked' ? '2px solid #6366f1' : '2px solid transparent',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
          }}
        >
          <span>الحجوزات المرتبطة حالياً</span>
          <span style={{
            background: activeTab === 'linked' ? '#4338ca' : '#e5e7eb',
            color: activeTab === 'linked' ? '#fff' : '#4b5563',
            fontSize: 11, padding: '2px 8px', borderRadius: 12
          }}>
            {linkedAll.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => { setActiveTab('unlinked'); setPage(1); }}
          style={{
            flex: 1, padding: '9px 14px', borderRadius: 8, fontSize: 13, fontWeight: 700,
            cursor: 'pointer', border: 'none', transition: 'all 0.15s',
            background: activeTab === 'unlinked' ? '#eef2ff' : '#f9fafb',
            color: activeTab === 'unlinked' ? '#4338ca' : '#6b7280',
            borderBottom: activeTab === 'unlinked' ? '2px solid #6366f1' : '2px solid transparent',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
          }}
        >
          <span>ربط حجز جديد</span>
          <span style={{
            background: activeTab === 'unlinked' ? '#6366f1' : '#e5e7eb',
            color: activeTab === 'unlinked' ? '#fff' : '#4b5563',
            fontSize: 11, padding: '2px 8px', borderRadius: 12
          }}>
            {unlinkedAll.length}
          </span>
        </button>
      </div>

      {/* Search Bar */}
      <div style={{ marginBottom: 14 }}>
        <input
          style={inputStyle}
          placeholder="🔍 ابحث برقم الحجز (#123)، الوجهة، أو اسم المسافر..."
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
        />
      </div>

      {/* List Container */}
      <div style={{ minHeight: 260, maxHeight: 340, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, paddingLeft: 4 }}>
        {paginatedList.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '36px 16px', color: '#9ca3af', background: '#fafafa', borderRadius: 12, border: '1px dashed #e5e7eb' }}>
            <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>
              {activeTab === 'linked'
                ? 'لا توجد حجوزات مرتبطة بهذا الوسيط حالياً'
                : 'لا توجد حجوزات غير مرتبطة (متاحة للربط)'}
            </p>
            {search && <p style={{ margin: '6px 0 0', fontSize: 12, color: '#9ca3af' }}>جرب البحث بكلمات أخرى</p>}
          </div>
        ) : paginatedList.map(r => {
          const custNames = (r.customers || []).map(rc => `${rc.customer?.name || ''} ${rc.customer?.surname || ''}`).filter(Boolean).join(', ');
          const deptDate = r.trip?.departure_date ? new Date(r.trip.departure_date).toLocaleDateString('ar-DZ') : '';
          const isLinked = activeTab === 'linked';

          return (
            <div
              key={r.id}
              style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '12px 14px', borderRadius: 12,
                background: isLinked ? '#f5f3ff' : '#ffffff',
                border: `1px solid ${isLinked ? '#ddd6fe' : '#e5e7eb'}`,
                boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
                transition: 'border-color 0.15s ease'
              }}
            >
              <div style={{ flex: 1, minWidth: 0, paddingLeft: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{
                    fontSize: 11, fontWeight: 800, padding: '2px 8px', borderRadius: 6,
                    background: isLinked ? '#4338ca' : '#4b5563', color: '#fff'
                  }}>
                    حجز #{r.id}
                  </span>
                  <span style={{ fontWeight: 700, fontSize: 13, color: '#1f2937' }}>
                    ✈️ {r.trip?.location || 'رحلة غير محدودة'}
                  </span>
                  {deptDate && (
                    <span style={{ fontSize: 11, color: '#6b7280', background: '#f3f4f6', padding: '2px 6px', borderRadius: 4 }}>
                      🗓️ {deptDate}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 12, color: '#4b5563', marginTop: 4, display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span>👥 {custNames || 'بدون مسافرين'}</span>
                  <span style={{ color: '#059669', fontWeight: 700 }}>💰 {r.adjusted_price} د.ج</span>
                </div>
              </div>

              <div>
                {isLinked ? (
                  <button
                    type="button"
                    onClick={() => onUnlinkReservation(r.id)}
                    style={{
                      padding: '6px 14px', background: '#fef2f2', color: '#ef4444',
                      border: '1px solid #fecaca', borderRadius: 8, cursor: 'pointer',
                      fontSize: 12, fontWeight: 700, fontFamily: 'inherit',
                      transition: 'background 0.15s'
                    }}
                  >
                    إلغاء الربط
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onLinkReservation(r.id)}
                    style={{
                      padding: '7px 14px', background: '#6366f1', color: '#fff',
                      border: 'none', borderRadius: 8, cursor: 'pointer',
                      fontSize: 12, fontWeight: 700, fontFamily: 'inherit',
                      display: 'inline-flex', alignItems: 'center', gap: 6,
                      boxShadow: '0 2px 4px rgba(99,102,241,0.2)'
                    }}
                  >
                    <BookmarkPlus size={15} />
                    <span>ربط الحجز</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, paddingTop: 10, borderTop: '1px solid #f3f4f6' }}>
          <span style={{ fontSize: 12, color: '#6b7280' }}>
            عرض الصفحة <strong>{page}</strong> من <strong>{totalPages}</strong> (إجمالي {activeList.length} حجز)
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage(p => Math.max(1, p - 1))}
              style={{
                padding: '4px 12px', fontSize: 12, borderRadius: 6, border: '1px solid #d1d5db',
                background: page <= 1 ? '#f3f4f6' : '#fff', color: page <= 1 ? '#9ca3af' : '#374151',
                cursor: page <= 1 ? 'not-allowed' : 'pointer'
              }}
            >
              السابق
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              style={{
                padding: '4px 12px', fontSize: 12, borderRadius: 6, border: '1px solid #d1d5db',
                background: page >= totalPages ? '#f3f4f6' : '#fff', color: page >= totalPages ? '#9ca3af' : '#374151',
                cursor: page >= totalPages ? 'not-allowed' : 'pointer'
              }}
            >
              التالي
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
};

// ─── Main Page ────────────────────────────────────────────────────────────────
const AgentsPage = () => {
  const { t } = useTranslation();
  const { toasts, add: notify } = useToast();

  const [agents, setAgents] = useState([]);
  const [allReservations, setAllReservations] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modal states
  const [showForm, setShowForm] = useState(false);
  const [editAgent, setEditAgent] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleteAgent, setDeleteAgent] = useState(null);
  const [linkAgent, setLinkAgent] = useState(null);
  const [invoiceAgent, setInvoiceAgent] = useState(null);

  const [search, setSearch] = useState('');

  const loadAgents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await window.api.agents.getAll();
      if (res.success) setAgents(res.data);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadReservations = useCallback(async () => {
    const res = await window.api.reservations.getAll();
    if (res.success) setAllReservations(res.data);
  }, []);

  useEffect(() => { loadAgents(); loadReservations(); }, [loadAgents, loadReservations]);

  // ── CRUD ──────────────────────────────────────────────────────────────────
  const handleCreate = async (form) => {
    setSaving(true);
    const res = await window.api.agents.create(form);
    setSaving(false);
    if (res.success) { notify(t('agent.createSuccess')); setShowForm(false); loadAgents(); }
    else notify(res.error, 'error');
  };

  const handleUpdate = async (form) => {
    setSaving(true);
    const res = await window.api.agents.update(editAgent.id, form);
    setSaving(false);
    if (res.success) { notify(t('agent.updateSuccess')); setEditAgent(null); loadAgents(); }
    else notify(res.error, 'error');
  };

  const handleDelete = async () => {
    const res = await window.api.agents.delete(deleteAgent.id);
    if (res.success) { notify(t('agent.deleteSuccess')); setDeleteAgent(null); loadAgents(); }
    else notify(res.error, 'error');
  };

  const handleLinkReservation = async (reservationId) => {
    const res = await window.api.reservations.update(reservationId, { agent_id: linkAgent.id });
    if (res.success) {
      notify('تم ربط الحجز بالوسيط بنجاح');
      loadAgents();
      loadReservations();
    } else notify(res.error, 'error');
  };

  const handleUnlinkReservation = async (reservationId) => {
    const res = await window.api.reservations.update(reservationId, { agent_id: null });
    if (res.success) {
      notify('تم إلغاء ربط الحجز بنجاح');
      loadAgents();
      loadReservations();
    } else notify(res.error, 'error');
  };

  // ── Filter ─────────────────────────────────────────────────────────────────
  const filtered = agents.filter(a =>
    (a.name + ' ' + (a.phone || '') + ' ' + (a.email || '')).toLowerCase().includes(search.toLowerCase())
  );

  // ── Styles ─────────────────────────────────────────────────────────────────
  const cardStyle = {
    background: 'var(--card-bg, #fff)', borderRadius: 16, boxShadow: '0 2px 12px rgba(0,0,0,.08)',
    border: '1px solid var(--border, #e5e7eb)', overflow: 'hidden',
    transition: 'transform .2s, box-shadow .2s', cursor: 'pointer',
    direction: 'rtl', fontFamily: 'Cairo, Tajawal, sans-serif'
  };

  const btnPrimary = { padding: '10px 20px', background: '#6366f1', color: '#fff', border: 'none', borderRadius: 10, cursor: 'pointer', fontSize: 14, fontWeight: 600, fontFamily: 'Cairo, Tajawal, sans-serif', display: 'flex', alignItems: 'center', gap: 6 };
  const btnGhost = { ...btnPrimary, background: 'transparent', color: '#6366f1', border: '1px solid #6366f1' };
  const btnDanger = { ...btnPrimary, background: '#fef2f2', color: '#ef4444', border: '1px solid #fecaca' };

  return (
    <div style={{ fontFamily: 'Cairo, Tajawal, sans-serif', direction: 'rtl', padding: '0 4px' }}>
      <ToastContainer toasts={toasts} />

      {/* ── Header ── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, color: 'var(--text-primary, #111827)', display: 'flex', alignItems: 'center', gap: 10 }}>
            <Users size={28} style={{ color: '#6366f1' }} />
            <span>{t('agent.title')}</span>
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 14, color: '#6b7280' }}>{filtered.length} {t('agent.title')}</p>
        </div>
        <button id="add-agent-btn" style={btnPrimary} onClick={() => setShowForm(true)}>
          <Plus size={18} /> {t('agent.addNew')}
        </button>
      </div>

      {/* ── Search bar ── */}
      <div style={{ marginBottom: 20, position: 'relative', maxWidth: 400 }}>
        <Search size={18} style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', color: '#9ca3af', pointerEvents: 'none' }} />
        <input
          style={{ ...inputStyle, paddingRight: 42, paddingLeft: 16, fontSize: 14 }}
          placeholder={`${t('common.search')}...`}
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {/* ── Table ── */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: 60, color: '#9ca3af', fontSize: 16 }}>
          {t('common.loading')}
        </div>
      ) : filtered.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 60, color: '#9ca3af' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
            <Users size={56} style={{ color: '#c7d2fe' }} />
          </div>
          <p style={{ fontSize: 16, fontWeight: 600 }}>{t('common.noData')}</p>
          <button style={{ ...btnPrimary, margin: '12px auto', display: 'flex' }} onClick={() => setShowForm(true)}>
            <Plus size={18} /> {t('agent.addNew')}
          </button>
        </div>
      ) : (
        <div style={{
          background: 'var(--card-bg, #fff)',
          borderRadius: 16,
          boxShadow: '0 2px 12px rgba(0,0,0,.06)',
          border: '1px solid var(--border, #e5e7eb)',
          overflow: 'hidden'
        }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'right', fontSize: 14 }}>
              <thead>
                <tr style={{
                  background: 'var(--table-header-bg, #f9fafb)',
                  borderBottom: '1px solid var(--border, #e5e7eb)',
                  color: 'var(--text-secondary, #4b5563)',
                  fontSize: 13,
                  fontWeight: 700
                }}>
                  <th style={{ padding: '14px 16px', width: 50, textAlign: 'center' }}>#</th>
                  <th style={{ padding: '14px 16px' }}>{t('agent.name')}</th>
                  <th style={{ padding: '14px 16px' }}>{t('agent.phone')}</th>
                  <th style={{ padding: '14px 16px' }}>{t('agent.email')}</th>
                  <th style={{ padding: '14px 16px' }}>{t('agent.address')}</th>
                  <th style={{ padding: '14px 16px', textAlign: 'center' }}>{t('agent.totalCustomers')}</th>
                  <th style={{ padding: '14px 16px', textAlign: 'center' }}>{t('common.actions', 'الإجراءات')}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((agent, index) => {
                  const resCustomers = (agent.reservations || []).flatMap(r => (r.customers || []).map(rc => rc.customer_id || rc.customer?.id));
                  const legacyCustomers = (agent.customers || []).map(ac => ac.customer_id || ac.customer?.id);
                  const custCount = new Set([...resCustomers, ...legacyCustomers].filter(Boolean)).size;
                  return (
                    <tr
                      key={agent.id}
                      style={{
                        borderBottom: '1px solid var(--border, #f3f4f6)',
                        transition: 'background-color 0.15s ease',
                      }}
                      onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--table-hover-bg, #f9fafb)'}
                      onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
                    >
                      <td style={{ padding: '14px 16px', textAlign: 'center', color: '#9ca3af', fontWeight: 600 }}>
                        {index + 1}
                      </td>
                      <td style={{ padding: '14px 16px', fontWeight: 700, color: 'var(--text-primary, #111827)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span style={{
                            width: 34,
                            height: 34,
                            borderRadius: '50%',
                            background: '#eef2ff',
                            color: '#6366f1',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: 14,
                            fontWeight: 700,
                            flexShrink: 0
                          }}>
                            {agent.name ? agent.name.charAt(0).toUpperCase() : <Users size={16} />}
                          </span>
                          <span>{agent.name}</span>
                        </div>
                      </td>
                      <td style={{ padding: '14px 16px', color: 'var(--text-secondary, #4b5563)' }}>
                        {agent.phone ? (
                          <span style={{ direction: 'ltr', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <Phone size={14} style={{ color: '#9ca3af' }} />
                            <span>{agent.phone}</span>
                          </span>
                        ) : (
                          <span style={{ color: '#d1d5db' }}>—</span>
                        )}
                      </td>
                      <td style={{ padding: '14px 16px', color: 'var(--text-secondary, #4b5563)' }}>
                        {agent.email ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <Mail size={14} style={{ color: '#9ca3af' }} />
                            <span>{agent.email}</span>
                          </span>
                        ) : (
                          <span style={{ color: '#d1d5db' }}>—</span>
                        )}
                      </td>
                      <td style={{ padding: '14px 16px', color: 'var(--text-secondary, #4b5563)' }}>
                        {agent.address ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <MapPin size={14} style={{ color: '#9ca3af' }} />
                            <span>{agent.address}</span>
                          </span>
                        ) : (
                          <span style={{ color: '#d1d5db' }}>—</span>
                        )}
                      </td>
                      <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          padding: '4px 12px',
                          borderRadius: 20,
                          background: '#eef2ff',
                          color: '#4338ca',
                          fontSize: 13,
                          fontWeight: 700
                        }}>
                          {custCount}
                        </span>
                      </td>
                      <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                        <div style={{ display: 'flex', gap: 6, justifyContent: 'center', flexWrap: 'nowrap', alignItems: 'center' }}>
                          <button
                            id={`link-reservation-${agent.id}`}
                            style={{ ...btnGhost, fontSize: 12, padding: '6px 12px', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                            onClick={() => setLinkAgent(agent)}
                            title={t('agent.linkReservation', 'ربط حجز')}
                          >
                            <BookmarkPlus size={15} />
                            <span>{t('agent.linkReservation', 'ربط حجز')}</span>
                          </button>
                          <button
                            id={`manage-invoices-${agent.id}`}
                            style={{ ...btnPrimary, fontSize: 12, padding: '6px 12px', background: '#10b981', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                            onClick={() => setInvoiceAgent(agent)}
                            title={t('agent.invoices', 'الفواتير')}
                          >
                            <FileText size={15} />
                            <span>{t('agent.invoices', 'الفواتير')}</span>
                          </button>
                          <button
                            id={`edit-agent-${agent.id}`}
                            style={{ ...btnGhost, fontSize: 12, padding: '6px 10px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                            onClick={() => setEditAgent(agent)}
                            title={t('agent.edit')}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            id={`delete-agent-${agent.id}`}
                            style={{ ...btnDanger, fontSize: 12, padding: '6px 10px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                            onClick={() => setDeleteAgent(agent)}
                            title={t('agent.delete')}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Add Agent Modal ── */}
      <Modal open={showForm} onClose={() => setShowForm(false)} title={t('agent.addNew')}>
        <AgentForm onSave={handleCreate} onCancel={() => setShowForm(false)} saving={saving} />
      </Modal>

      {/* ── Edit Agent Modal ── */}
      <Modal open={!!editAgent} onClose={() => setEditAgent(null)} title={t('agent.edit')}>
        {editAgent && <AgentForm initial={editAgent} onSave={handleUpdate} onCancel={() => setEditAgent(null)} saving={saving} />}
      </Modal>

      {/* ── Delete Confirm Modal ── */}
      <Modal open={!!deleteAgent} onClose={() => setDeleteAgent(null)} title={t('agent.delete')}>
        {deleteAgent && (
          <div style={{ textAlign: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
              <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#fef2f2', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Trash2 size={32} color="#ef4444" />
              </div>
            </div>
            <p style={{ fontSize: 15, color: '#374151', marginBottom: 24 }}>{t('agent.deleteConfirm')}</p>
            <p style={{ fontWeight: 700, fontSize: 16, color: '#6366f1', marginBottom: 24 }}>{deleteAgent.name}</p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button style={btnGhost} onClick={() => setDeleteAgent(null)}>{t('common.cancel')}</button>
              <button style={{ ...btnPrimary, background: '#ef4444' }} onClick={handleDelete}>{t('common.delete')}</button>
            </div>
          </div>
        )}
      </Modal>

      {/* ── Link Reservations Modal ── */}
      <LinkReservationModal
        open={!!linkAgent}
        onClose={() => setLinkAgent(null)}
        agent={linkAgent}
        allReservations={allReservations}
        onLinkReservation={handleLinkReservation}
        onUnlinkReservation={handleUnlinkReservation}
      />

      {/* ── Agent Invoices Management Modal ── */}
      {invoiceAgent && (
        <AgentInvoicesListModal agent={invoiceAgent} open={true} onClose={() => setInvoiceAgent(null)} />
      )}
    </div>
  );
};

export default AgentsPage;
