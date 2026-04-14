'use client';

import { useEffect, useState, useCallback } from 'react';
import Sidebar from '@/components/Sidebar';
import { DollarSign, Building2, FileText, CheckCircle, Plus, ChevronDown, ChevronUp, AlertTriangle, Info } from 'lucide-react';

interface Vendor  { id: string; vendorCode: string; name: string; category?: string; createdAt: string }
interface Invoice { id: string; invoiceNumber: string; amount: number; status: string; vendor: { vendorCode: string; name: string }; postedAt: string }
interface Payment { id: string; paymentNumber: string; amount: number; invoice: { invoiceNumber: string; vendor: { name: string } }; approvedAt: string }

type ActivePanel = 'vendor' | 'invoice' | 'payment' | null;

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

const STATUS_COLOR: Record<string, string> = {
  PENDING: '#eab308',
  PAID:    '#22c55e',
  OVERDUE: '#ef4444',
};

export default function BOTransactionsPage() {
  const [userId,  setUserId]  = useState<string | null>(null);
  const [userName, setUserName] = useState('');
  const [vendors,  setVendors]  = useState<Vendor[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading,  setLoading]  = useState(true);

  const [activePanel, setActivePanel] = useState<ActivePanel>(null);
  const [form,        setForm]        = useState<Record<string, string>>({});
  const [submitting,  setSubmitting]  = useState(false);
  const [msg,         setMsg]         = useState<{ text: string; type: 'success' | 'warn' } | null>(null);

  // ─── Load current user ───────────────────────────────────────────────────
  useEffect(() => {
    fetch('/api/users?email=sarah.lee@bloomholding.com')
      .then(r => r.json())
      .then(u => { if (u?.id) { setUserId(u.id); setUserName(u.name); } });
  }, []);

  // ─── Load transactions belonging to this user ────────────────────────────
  const loadData = useCallback(async (uid: string) => {
    setLoading(true);
    const [vRes, iRes, pRes] = await Promise.all([
      fetch('/api/vendors'),
      fetch('/api/invoices'),
      fetch('/api/payments'),
    ]);
    const [allVendors, allInvoices, allPayments] = await Promise.all([
      vRes.json(), iRes.json(), pRes.json(),
    ]);

    // Filter to only this user's records (APIs include nested createdBy/postedBy/approvedBy objects)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    setVendors(Array.isArray(allVendors)  ? allVendors.filter((v: any) => v.createdBy?.id === uid || v.createdById === uid) : []);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    setInvoices(Array.isArray(allInvoices) ? allInvoices.filter((i: any) => i.postedBy?.id === uid || i.postedById === uid) : []);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    setPayments(Array.isArray(allPayments) ? allPayments.filter((p: any) => p.approvedBy?.id === uid || p.approvedById === uid) : []);
    setLoading(false);
  }, []);

  useEffect(() => { if (userId) loadData(userId); }, [userId, loadData]);

  // ─── All vendors for invoice/payment selectors ───────────────────────────
  const [allVendors,  setAllVendors]  = useState<Vendor[]>([]);
  const [allInvoices, setAllInvoices] = useState<Invoice[]>([]);

  useEffect(() => {
    fetch('/api/vendors').then(r => r.json()).then(d => { if (Array.isArray(d)) setAllVendors(d); });
    fetch('/api/invoices').then(r => r.json()).then(d => { if (Array.isArray(d)) setAllInvoices(d); });
  }, []);

  // Refresh allInvoices after creating vendor or invoice
  const refreshSelectors = () => {
    fetch('/api/vendors').then(r => r.json()).then(d => { if (Array.isArray(d)) setAllVendors(d); });
    fetch('/api/invoices').then(r => r.json()).then(d => { if (Array.isArray(d)) setAllInvoices(d); });
  };

  // ─── Submit handlers ─────────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (!userId) return;
    setSubmitting(true);
    setMsg(null);

    try {
      if (activePanel === 'vendor') {
        if (!form.name) { setMsg({ text: 'Vendor name is required.', type: 'warn' }); return; }
        const res = await fetch('/api/vendors', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: form.name, category: form.category, createdById: userId }),
        });
        if (res.ok) {
          const v = await res.json();
          setMsg({ text: `Vendor ${v.vendorCode} — "${v.name}" created successfully.`, type: 'success' });
          setForm({});
          setActivePanel(null);
          loadData(userId);
          refreshSelectors();
        }

      } else if (activePanel === 'invoice') {
        if (!form.vendorId || !form.amount) { setMsg({ text: 'Vendor and amount are required.', type: 'warn' }); return; }
        const res = await fetch('/api/invoices', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ vendorId: form.vendorId, amount: form.amount, postedById: userId }),
        });
        if (res.ok) {
          const inv = await res.json();
          setMsg({ text: `Invoice ${inv.invoiceNumber} posted for AED ${Number(inv.amount).toLocaleString()}.`, type: 'success' });
          setForm({});
          setActivePanel(null);
          loadData(userId);
          refreshSelectors();
        }

      } else if (activePanel === 'payment') {
        if (!form.invoiceId || !form.amount) { setMsg({ text: 'Invoice and amount are required.', type: 'warn' }); return; }
        const res = await fetch('/api/payments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ invoiceId: form.invoiceId, amount: form.amount, approvedById: userId }),
        });
        if (res.ok) {
          const pay = await res.json();
          setMsg({ text: `Payment ${pay.paymentNumber} approved for AED ${Number(pay.amount).toLocaleString()}. SoD check is running in the background.`, type: 'success' });
          setForm({});
          setActivePanel(null);
          loadData(userId);
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const openPanel = (panel: ActivePanel) => {
    setActivePanel(prev => prev === panel ? null : panel);
    setForm({});
    setMsg(null);
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-primary)' }}>
      <Sidebar role="business-owner" />
      <main style={{ flex: 1, padding: '28px 32px', overflowY: 'auto' }}>

        {/* Header */}
        <div style={{ marginBottom: '24px' }}>
          <h1 style={{ fontSize: '22px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px' }}>My Transactions</h1>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
            Log vendors, invoices, and payments. All entries are recorded under your identity and monitored for compliance.
          </p>
        </div>

        {/* Info banner */}
        <div style={{ background: 'rgba(74,176,222,0.05)', border: '1px solid rgba(74,176,222,0.18)', borderRadius: '10px', padding: '12px 16px', marginBottom: '22px', display: 'flex', gap: '10px' }}>
          <Info size={14} color="#4ab0de" style={{ flexShrink: 0, marginTop: '1px' }} />
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            <strong style={{ color: 'var(--text-primary)' }}>Segregation of Duties:</strong> For compliance, vendor creation, invoice posting, and payment approval should ideally be performed by different people. If you perform multiple steps in the same payment chain, the system will flag it automatically and notify the Risk Manager.
          </div>
        </div>

        {/* Action buttons */}
        <div style={{ display: 'flex', gap: '10px', marginBottom: '24px', flexWrap: 'wrap' }}>
          {([
            { panel: 'vendor'  as ActivePanel, label: 'New Vendor',       icon: Building2,   color: '#4ab0de' },
            { panel: 'invoice' as ActivePanel, label: 'Post Invoice',      icon: FileText,    color: '#8b5cf6' },
            { panel: 'payment' as ActivePanel, label: 'Approve Payment',   icon: DollarSign,  color: '#22c55e' },
          ]).map(({ panel, label, icon: Icon, color }) => (
            <button
              key={panel}
              onClick={() => openPanel(panel)}
              style={{
                display: 'flex', alignItems: 'center', gap: '7px',
                padding: '9px 16px', borderRadius: '8px', fontSize: '13px', cursor: 'pointer', fontWeight: 500,
                border: `1px solid ${activePanel === panel ? color : 'var(--border-color)'}`,
                background: activePanel === panel ? `${color}15` : 'var(--bg-secondary)',
                color: activePanel === panel ? color : 'var(--text-primary)',
                transition: 'all 0.15s',
              }}
            >
              <Icon size={14} />
              {label}
              {activePanel === panel ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
          ))}
        </div>

        {/* Inline form panel */}
        {activePanel && (
          <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '20px', marginBottom: '24px' }}>
            <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
              {activePanel === 'vendor'  && 'Create New Vendor'}
              {activePanel === 'invoice' && 'Post New Invoice'}
              {activePanel === 'payment' && 'Approve Payment'}
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '14px' }}>
              Logged as <strong style={{ color: 'var(--text-primary)' }}>{userName}</strong>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              {activePanel === 'vendor' && (
                <>
                  <input
                    placeholder="Vendor name *"
                    value={form.name || ''}
                    onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                    style={inputStyle}
                  />
                  <input
                    placeholder="Category (e.g. IT, Facilities)"
                    value={form.category || ''}
                    onChange={e => setForm(p => ({ ...p, category: e.target.value }))}
                    style={inputStyle}
                  />
                </>
              )}
              {activePanel === 'invoice' && (
                <>
                  <select
                    value={form.vendorId || ''}
                    onChange={e => setForm(p => ({ ...p, vendorId: e.target.value }))}
                    style={inputStyle}
                  >
                    <option value="">Select vendor *</option>
                    {allVendors.map(v => (
                      <option key={v.id} value={v.id}>{v.vendorCode} — {v.name}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    placeholder="Amount (AED) *"
                    value={form.amount || ''}
                    onChange={e => setForm(p => ({ ...p, amount: e.target.value }))}
                    style={inputStyle}
                  />
                </>
              )}
              {activePanel === 'payment' && (
                <>
                  <select
                    value={form.invoiceId || ''}
                    onChange={e => {
                      const inv = allInvoices.find(i => i.id === e.target.value);
                      setForm(p => ({ ...p, invoiceId: e.target.value, amount: String(inv?.amount || '') }));
                    }}
                    style={inputStyle}
                  >
                    <option value="">Select invoice *</option>
                    {allInvoices.filter(i => i.status !== 'PAID').map(i => (
                      <option key={i.id} value={i.id}>
                        {i.invoiceNumber} — {i.vendor.name} — AED {i.amount?.toLocaleString()}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    placeholder="Amount (AED) *"
                    value={form.amount || ''}
                    onChange={e => setForm(p => ({ ...p, amount: e.target.value }))}
                    style={inputStyle}
                  />
                </>
              )}
            </div>

            <div style={{ display: 'flex', gap: '8px', marginTop: '14px', alignItems: 'center' }}>
              <button
                onClick={handleSubmit}
                disabled={submitting}
                style={{ padding: '8px 18px', borderRadius: '7px', border: 'none', background: 'linear-gradient(135deg, #4ab0de, #8b5cf6)', color: '#fff', fontSize: '13px', cursor: 'pointer', fontWeight: 600 }}
              >
                {submitting ? 'Saving…' : activePanel === 'vendor' ? 'Create Vendor' : activePanel === 'invoice' ? 'Post Invoice' : 'Approve Payment'}
              </button>
              <button
                onClick={() => { setActivePanel(null); setForm({}); setMsg(null); }}
                style={{ padding: '8px 14px', borderRadius: '7px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-muted)', fontSize: '13px', cursor: 'pointer' }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Result message */}
        {msg && (
          <div style={{
            display: 'flex', gap: '8px', alignItems: 'flex-start',
            background: msg.type === 'success' ? 'rgba(34,197,94,0.07)' : 'rgba(234,179,8,0.08)',
            border: `1px solid ${msg.type === 'success' ? 'rgba(34,197,94,0.2)' : 'rgba(234,179,8,0.2)'}`,
            borderRadius: '8px', padding: '10px 14px', marginBottom: '20px', fontSize: '13px',
            color: msg.type === 'success' ? '#22c55e' : '#ca8a04',
          }}>
            {msg.type === 'success' ? <CheckCircle size={14} style={{ marginTop: '1px', flexShrink: 0 }} /> : <AlertTriangle size={14} style={{ marginTop: '1px', flexShrink: 0 }} />}
            {msg.text}
          </div>
        )}

        {/* Stats row */}
        {!loading && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '14px', marginBottom: '28px' }}>
            {[
              { label: 'Vendors Created',    value: vendors.length,  icon: Building2,  color: '#4ab0de' },
              { label: 'Invoices Posted',    value: invoices.length, icon: FileText,   color: '#8b5cf6' },
              { label: 'Payments Approved',  value: payments.length, icon: DollarSign, color: '#22c55e' },
            ].map(({ label, value, icon: Icon, color }) => (
              <div key={label} style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: `${color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon size={18} color={color} />
                </div>
                <div>
                  <div style={{ fontSize: '26px', fontWeight: 700, color: 'var(--text-primary)' }}>{value}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{label}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {loading ? (
          <div style={{ textAlign: 'center', padding: '60px', color: 'var(--text-muted)', fontSize: '14px' }}>Loading…</div>
        ) : (
          <div style={{ display: 'grid', gap: '20px' }}>

            {/* Vendors */}
            <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', overflow: 'hidden' }}>
              <div style={{ padding: '13px 20px', borderBottom: '1px solid var(--border-color)', fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Building2 size={15} color="#4ab0de" /> Vendors I Created
                <span style={{ marginLeft: 'auto', fontSize: '11px', color: 'var(--text-muted)', fontWeight: 400 }}>{vendors.length} record{vendors.length !== 1 ? 's' : ''}</span>
              </div>
              {vendors.length === 0 ? (
                <div style={{ padding: '28px', textAlign: 'center', fontSize: '13px', color: 'var(--text-muted)' }}>No vendors created yet.</div>
              ) : (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: '100px 1fr 140px 130px', padding: '8px 20px', fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', borderBottom: '1px solid var(--border-color)' }}>
                    <span>Code</span><span>Name</span><span>Category</span><span>Created</span>
                  </div>
                  {vendors.map(v => (
                    <div key={v.id} style={{ display: 'grid', gridTemplateColumns: '100px 1fr 140px 130px', padding: '12px 20px', borderBottom: '1px solid var(--border-color)', alignItems: 'center' }}>
                      <span style={{ fontFamily: 'monospace', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)' }}>{v.vendorCode}</span>
                      <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>{v.name}</span>
                      <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{v.category || '—'}</span>
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{new Date(v.createdAt).toLocaleDateString()}</span>
                    </div>
                  ))}
                </>
              )}
            </div>

            {/* Invoices */}
            <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', overflow: 'hidden' }}>
              <div style={{ padding: '13px 20px', borderBottom: '1px solid var(--border-color)', fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FileText size={15} color="#8b5cf6" /> Invoices I Posted
                <span style={{ marginLeft: 'auto', fontSize: '11px', color: 'var(--text-muted)', fontWeight: 400 }}>{invoices.length} record{invoices.length !== 1 ? 's' : ''}</span>
              </div>
              {invoices.length === 0 ? (
                <div style={{ padding: '28px', textAlign: 'center', fontSize: '13px', color: 'var(--text-muted)' }}>No invoices posted yet.</div>
              ) : (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: '110px 1fr 140px 100px 130px', padding: '8px 20px', fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', borderBottom: '1px solid var(--border-color)' }}>
                    <span>Invoice #</span><span>Vendor</span><span>Amount</span><span>Status</span><span>Posted</span>
                  </div>
                  {invoices.map(i => (
                    <div key={i.id} style={{ display: 'grid', gridTemplateColumns: '110px 1fr 140px 100px 130px', padding: '12px 20px', borderBottom: '1px solid var(--border-color)', alignItems: 'center' }}>
                      <span style={{ fontFamily: 'monospace', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)' }}>{i.invoiceNumber}</span>
                      <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>{i.vendor.name}</span>
                      <span style={{ fontSize: '13px', color: 'var(--text-primary)', fontWeight: 500 }}>AED {i.amount?.toLocaleString()}</span>
                      <span style={{ fontSize: '11px', fontWeight: 600, color: STATUS_COLOR[i.status] || 'var(--text-muted)' }}>{i.status}</span>
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{new Date(i.postedAt).toLocaleDateString()}</span>
                    </div>
                  ))}
                </>
              )}
            </div>

            {/* Payments */}
            <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', overflow: 'hidden' }}>
              <div style={{ padding: '13px 20px', borderBottom: '1px solid var(--border-color)', fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <DollarSign size={15} color="#22c55e" /> Payments I Approved
                <span style={{ marginLeft: 'auto', fontSize: '11px', color: 'var(--text-muted)', fontWeight: 400 }}>{payments.length} record{payments.length !== 1 ? 's' : ''}</span>
              </div>
              {payments.length === 0 ? (
                <div style={{ padding: '28px', textAlign: 'center', fontSize: '13px', color: 'var(--text-muted)' }}>No payments approved yet.</div>
              ) : (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: '110px 1fr 140px 110px 130px', padding: '8px 20px', fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', borderBottom: '1px solid var(--border-color)' }}>
                    <span>Payment #</span><span>Invoice / Vendor</span><span>Amount</span><span>Ref</span><span>Approved</span>
                  </div>
                  {payments.map(p => (
                    <div key={p.id} style={{ display: 'grid', gridTemplateColumns: '110px 1fr 140px 110px 130px', padding: '12px 20px', borderBottom: '1px solid var(--border-color)', alignItems: 'center' }}>
                      <span style={{ fontFamily: 'monospace', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)' }}>{p.paymentNumber}</span>
                      <div>
                        <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>{p.invoice.invoiceNumber}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{p.invoice.vendor.name}</div>
                      </div>
                      <span style={{ fontSize: '13px', color: 'var(--text-primary)', fontWeight: 500 }}>AED {p.amount?.toLocaleString()}</span>
                      <span style={{ fontSize: '11px', color: '#22c55e', fontWeight: 600 }}>APPROVED</span>
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{new Date(p.approvedAt).toLocaleDateString()}</span>
                    </div>
                  ))}
                </>
              )}
            </div>

          </div>
        )}
      </main>
    </div>
  );
}
