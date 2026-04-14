'use client';

import { useEffect, useState, useCallback } from 'react';
import Sidebar from '@/components/Sidebar';
import { Building2, Plus, Edit2, Search, ChevronDown, ChevronUp, CheckCircle, AlertTriangle } from 'lucide-react';

interface Vendor {
  id: string;
  vendorCode: string;
  name: string;
  legalName?: string;
  category?: string;
  bankAccountNumber?: string;
  iban?: string;
  swiftCode?: string;
  taxNumber?: string;
  addressLine?: string;
  city?: string;
  country?: string;
  email?: string;
  phone?: string;
  status: string;
  createdAt: string;
  createdBy?: { id: string; name: string };
  _count?: { invoices: number };
}

const inputStyle: React.CSSProperties = {
  padding: '8px 12px',
  borderRadius: '7px',
  border: '1px solid var(--border-color)',
  background: 'var(--bg-primary)',
  color: 'var(--text-primary)',
  fontSize: '13px',
  outline: 'none',
  width: '100%',
};

const STATUS_STYLE: Record<string, { bg: string; color: string }> = {
  ACTIVE:   { bg: 'rgba(34,197,94,0.1)',   color: '#22c55e' },
  INACTIVE: { bg: 'rgba(100,116,139,0.1)', color: '#94a3b8' },
  FLAGGED:  { bg: 'rgba(239,68,68,0.1)',   color: '#ef4444' },
};

const emptyForm = {
  name: '', legalName: '', category: '',
  bankAccountNumber: '', iban: '', swiftCode: '', taxNumber: '',
  addressLine: '', city: '', country: '',
  email: '', phone: '',
};

export default function BOVendorsPage() {
  const [userId,   setUserId]   = useState<string | null>(null);
  const [userName, setUserName] = useState('');
  const [vendors,  setVendors]  = useState<Vendor[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [search,   setSearch]   = useState('');

  const [showForm,    setShowForm]    = useState(false);
  const [editingId,   setEditingId]   = useState<string | null>(null);
  const [form,        setForm]        = useState<Record<string, string>>(emptyForm);
  const [submitting,  setSubmitting]  = useState(false);
  const [msg,         setMsg]         = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [expandedId,  setExpandedId]  = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/users?email=sarah.lee@bloomholding.com')
      .then(r => r.json())
      .then(u => { if (u?.id) { setUserId(u.id); setUserName(u.name); } });
  }, []);

  const loadVendors = useCallback(async () => {
    setLoading(true);
    const res = await fetch('/api/vendors');
    if (res.ok) {
      const data = await res.json();
      setVendors(Array.isArray(data) ? data : []);
    }
    setLoading(false);
  }, []);

  useEffect(() => { loadVendors(); }, [loadVendors]);

  const myVendors = vendors.filter(v => v.createdBy?.id === userId);
  const filtered  = myVendors.filter(v =>
    v.name.toLowerCase().includes(search.toLowerCase()) ||
    v.vendorCode.toLowerCase().includes(search.toLowerCase()) ||
    (v.email || '').toLowerCase().includes(search.toLowerCase())
  );

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
    setMsg(null);
  };

  const openEdit = (v: Vendor) => {
    setEditingId(v.id);
    setForm({
      name: v.name || '',
      legalName: v.legalName || '',
      category: v.category || '',
      bankAccountNumber: v.bankAccountNumber || '',
      iban: v.iban || '',
      swiftCode: v.swiftCode || '',
      taxNumber: v.taxNumber || '',
      addressLine: v.addressLine || '',
      city: v.city || '',
      country: v.country || '',
      email: v.email || '',
      phone: v.phone || '',
    });
    setShowForm(true);
    setMsg(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async () => {
    if (!userId || !form.name) {
      setMsg({ text: 'Vendor name is required.', type: 'error' });
      return;
    }
    setSubmitting(true);
    setMsg(null);

    try {
      if (editingId) {
        const res = await fetch(`/api/vendors/${editingId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...form, changedById: userId }),
        });
        if (res.ok) {
          setMsg({ text: 'Vendor updated. Fraud checks are running in background.', type: 'success' });
          setShowForm(false);
          setEditingId(null);
          loadVendors();
        } else {
          setMsg({ text: 'Failed to update vendor.', type: 'error' });
        }
      } else {
        const res = await fetch('/api/vendors', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...form, createdById: userId }),
        });
        if (res.ok) {
          const v = await res.json();
          setMsg({ text: `Vendor ${v.vendorCode} — "${v.name}" registered. Fraud checks running.`, type: 'success' });
          setShowForm(false);
          loadVendors();
        } else {
          setMsg({ text: 'Failed to register vendor.', type: 'error' });
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const f = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm(p => ({ ...p, [k]: e.target.value }));

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-primary)' }}>
      <Sidebar role="business-owner" />
      <main style={{ flex: 1, padding: '28px 32px', overflowY: 'auto' }}>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h1 style={{ fontSize: '22px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px' }}>Vendor Management</h1>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
              Register and manage vendors under your name — {userName || '…'}
            </p>
          </div>
          <button
            onClick={openCreate}
            style={{ display: 'flex', alignItems: 'center', gap: '7px', padding: '9px 18px', borderRadius: '8px', border: 'none', background: 'linear-gradient(135deg, #0C8C87, #4338CA)', color: '#fff', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}
          >
            <Plus size={15} /> Register Vendor
          </button>
        </div>

        {/* Stats */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '14px', marginBottom: '24px' }}>
          {[
            { label: 'Total Vendors', value: myVendors.length, color: '#4ab0de' },
            { label: 'Active',        value: myVendors.filter(v => v.status === 'ACTIVE').length,   color: '#22c55e' },
            { label: 'Flagged',       value: myVendors.filter(v => v.status === 'FLAGGED').length,  color: '#ef4444' },
          ].map(s => (
            <div key={s.label} style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '16px 20px' }}>
              <div style={{ fontSize: '24px', fontWeight: 700, color: s.color }}>{s.value}</div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* Message */}
        {msg && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 16px', borderRadius: '8px', marginBottom: '18px', background: msg.type === 'success' ? 'rgba(34,197,94,0.08)' : 'rgba(239,68,68,0.08)', border: `1px solid ${msg.type === 'success' ? 'rgba(34,197,94,0.2)' : 'rgba(239,68,68,0.2)'}` }}>
            {msg.type === 'success' ? <CheckCircle size={14} color="#22c55e" /> : <AlertTriangle size={14} color="#ef4444" />}
            <span style={{ fontSize: '13px', color: msg.type === 'success' ? '#22c55e' : '#ef4444' }}>{msg.text}</span>
          </div>
        )}

        {/* Create / Edit Form */}
        {showForm && (
          <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '24px', marginBottom: '24px' }}>
            <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '18px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Building2 size={16} style={{ color: '#0C8C87' }} />
              {editingId ? 'Edit Vendor' : 'Register New Vendor'}
            </div>

            {/* Basic Info */}
            <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '10px' }}>Basic Information</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '16px' }}>
              <input placeholder="Vendor name *" value={form.name} onChange={f('name')} style={inputStyle} />
              <input placeholder="Legal name" value={form.legalName} onChange={f('legalName')} style={inputStyle} />
              <input placeholder="Category (e.g. IT, Facilities)" value={form.category} onChange={f('category')} style={inputStyle} />
              <input placeholder="Tax number" value={form.taxNumber} onChange={f('taxNumber')} style={inputStyle} />
            </div>

            {/* Contact */}
            <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '10px' }}>Contact Details</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '16px' }}>
              <input placeholder="Email" type="email" value={form.email} onChange={f('email')} style={inputStyle} />
              <input placeholder="Phone" value={form.phone} onChange={f('phone')} style={inputStyle} />
            </div>

            {/* Address */}
            <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '10px' }}>Address</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', marginBottom: '16px' }}>
              <input placeholder="Address line" value={form.addressLine} onChange={f('addressLine')} style={{ ...inputStyle, gridColumn: '1 / -1' }} />
              <input placeholder="City" value={form.city} onChange={f('city')} style={inputStyle} />
              <input placeholder="Country" value={form.country} onChange={f('country')} style={inputStyle} />
            </div>

            {/* Banking */}
            <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '10px' }}>Banking Information</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', marginBottom: '20px' }}>
              <input placeholder="Bank account number" value={form.bankAccountNumber} onChange={f('bankAccountNumber')} style={inputStyle} />
              <input placeholder="IBAN" value={form.iban} onChange={f('iban')} style={inputStyle} />
              <input placeholder="SWIFT code" value={form.swiftCode} onChange={f('swiftCode')} style={inputStyle} />
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              <button onClick={handleSubmit} disabled={submitting} style={{ padding: '9px 20px', borderRadius: '7px', border: 'none', background: 'linear-gradient(135deg, #0C8C87, #4338CA)', color: '#fff', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}>
                {submitting ? 'Saving…' : editingId ? 'Save Changes' : 'Register Vendor'}
              </button>
              <button onClick={() => { setShowForm(false); setEditingId(null); setMsg(null); }} style={{ padding: '9px 16px', borderRadius: '7px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-muted)', fontSize: '13px', cursor: 'pointer' }}>
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Search */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '8px 12px', marginBottom: '16px', maxWidth: '360px' }}>
          <Search size={14} color="var(--text-muted)" />
          <input
            placeholder="Search vendors…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: '13px', color: 'var(--text-primary)', flex: 1 }}
          />
        </div>

        {/* Vendor List */}
        {loading ? (
          <div style={{ color: 'var(--text-muted)', fontSize: '13px', padding: '20px' }}>Loading…</div>
        ) : filtered.length === 0 ? (
          <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '40px', textAlign: 'center' }}>
            <Building2 size={32} color="var(--text-muted)" style={{ marginBottom: '10px' }} />
            <div style={{ fontSize: '14px', color: 'var(--text-muted)' }}>No vendors found. Register your first vendor above.</div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {filtered.map(v => {
              const isExpanded = expandedId === v.id;
              const ss = STATUS_STYLE[v.status] ?? STATUS_STYLE.ACTIVE;
              return (
                <div key={v.id} style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '10px', overflow: 'hidden' }}>
                  {/* Row */}
                  <div
                    style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '14px 18px', cursor: 'pointer' }}
                    onClick={() => setExpandedId(isExpanded ? null : v.id)}
                  >
                    <div style={{ width: '34px', height: '34px', borderRadius: '8px', background: 'rgba(12,140,135,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Building2 size={16} color="#0C8C87" />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>{v.name}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{v.vendorCode}{v.category ? ` · ${v.category}` : ''}</div>
                    </div>
                    <span style={{ fontSize: '10px', fontWeight: 700, padding: '3px 10px', borderRadius: '9999px', background: ss.bg, color: ss.color, flexShrink: 0 }}>
                      {v.status}
                    </span>
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)', flexShrink: 0 }}>{v._count?.invoices ?? 0} invoices</span>
                    <button
                      onClick={e => { e.stopPropagation(); openEdit(v); }}
                      style={{ padding: '5px 10px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', flexShrink: 0 }}
                    >
                      <Edit2 size={11} /> Edit
                    </button>
                    {isExpanded ? <ChevronUp size={14} color="var(--text-muted)" /> : <ChevronDown size={14} color="var(--text-muted)" />}
                  </div>

                  {/* Expanded detail */}
                  {isExpanded && (
                    <div style={{ borderTop: '1px solid var(--border-color)', padding: '16px 18px', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px 24px', background: 'var(--bg-primary)' }}>
                      {[
                        { label: 'Legal Name',   value: v.legalName },
                        { label: 'Email',        value: v.email },
                        { label: 'Phone',        value: v.phone },
                        { label: 'Address',      value: [v.addressLine, v.city, v.country].filter(Boolean).join(', ') },
                        { label: 'Bank Account', value: v.bankAccountNumber },
                        { label: 'IBAN',         value: v.iban },
                        { label: 'SWIFT',        value: v.swiftCode },
                        { label: 'Tax Number',   value: v.taxNumber },
                      ].map(({ label, value }) =>
                        value ? (
                          <div key={label}>
                            <div style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '2px' }}>{label}</div>
                            <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{value}</div>
                          </div>
                        ) : null
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
