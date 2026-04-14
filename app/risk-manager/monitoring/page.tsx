'use client';

import { useEffect, useState, useCallback } from 'react';
import Sidebar from '@/components/Sidebar';
import { AlertTriangle, Shield, CheckCircle, XCircle, Eye, RefreshCw, Plus, ChevronRight } from 'lucide-react';
import Link from 'next/link';

interface MonitoringAlert {
  id: string;
  alertId: string;
  type: string;
  title: string;
  description: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  status: 'OPEN' | 'UNDER_REVIEW' | 'CONFIRMED' | 'DISMISSED' | 'RESOLVED';
  entityType: string;
  entityRef: string;
  metadata: Record<string, unknown>;
  createdAt: string;
  reviewedAt?: string;
  assignedTo?: { name: string } | null;
}

interface Summary {
  total: number;
  open: number;
  critical: number;
  confirmed: number;
  dismissed: number;
}

interface User { id: string; name: string; }

// ────────────────────────────────────────────────────────────────────────────
const SEVERITY_COLOR: Record<string, string> = {
  CRITICAL: '#ef4444',
  HIGH:     '#f97316',
  MEDIUM:   '#eab308',
  LOW:      '#22c55e',
};

const STATUS_STYLE: Record<string, { bg: string; color: string; label: string }> = {
  OPEN:         { bg: 'rgba(239,68,68,0.12)',  color: '#ef4444',  label: 'Open'         },
  UNDER_REVIEW: { bg: 'rgba(234,179,8,0.12)',  color: '#eab308',  label: 'Under Review' },
  CONFIRMED:    { bg: 'rgba(249,115,22,0.15)', color: '#f97316',  label: 'Confirmed'    },
  DISMISSED:    { bg: 'rgba(100,116,139,0.12)',color: '#64748b',  label: 'Dismissed'    },
  RESOLVED:     { bg: 'rgba(34,197,94,0.12)',  color: '#22c55e',  label: 'Resolved'     },
};

// Demo transaction form types
type DemoStep = 'vendor' | 'invoice' | 'payment' | null;

export default function MonitoringPage() {
  const [alerts, setAlerts]   = useState<MonitoringAlert[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('');
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // Demo transaction state
  const [demoStep, setDemoStep]   = useState<DemoStep>(null);
  const [vendors, setVendors]     = useState<{ id: string; vendorCode: string; name: string }[]>([]);
  const [invoices, setInvoices]   = useState<{ id: string; invoiceNumber: string; amount: number; vendorId: string }[]>([]);
  const [demoForm, setDemoForm]   = useState<Record<string, string>>({});
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoMsg, setDemoMsg]     = useState('');

  const fetchAlerts = useCallback(async () => {
    setLoading(true);
    const url = filterStatus ? `/api/risk-manager/monitoring?status=${filterStatus}` : '/api/risk-manager/monitoring';
    const res  = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      setAlerts(data.alerts);
      setSummary(data.summary);
    }
    setLoading(false);
  }, [filterStatus]);

  useEffect(() => {
    fetchAlerts();
  }, [fetchAlerts]);

  useEffect(() => {
    fetch('/api/users?email=ahmed.rashid@bloomholding.com')
      .then(r => r.json())
      .then(u => { if (u?.id) setCurrentUser(u); });
    fetch('/api/vendors').then(r => r.json()).then(data => {
      if (Array.isArray(data)) setVendors(data);
    });
    fetch('/api/invoices').then(r => r.json()).then(data => {
      if (Array.isArray(data)) setInvoices(data);
    });
  }, []);

  const handleDemoSubmit = async () => {
    if (!currentUser) return;
    setDemoLoading(true);
    setDemoMsg('');
    try {
      if (demoStep === 'vendor') {
        const res = await fetch('/api/vendors', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: demoForm.name, category: demoForm.category, createdById: currentUser.id }),
        });
        if (res.ok) {
          const v = await res.json();
          setVendors(prev => [...prev, v]);
          setDemoMsg(`✓ Vendor ${v.vendorCode} created`);
          setDemoForm({});
          setDemoStep(null);
        }
      } else if (demoStep === 'invoice') {
        const res = await fetch('/api/invoices', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ vendorId: demoForm.vendorId, amount: demoForm.amount, postedById: currentUser.id }),
        });
        if (res.ok) {
          const inv = await res.json();
          setInvoices(prev => [...prev, inv]);
          setDemoMsg(`✓ Invoice ${inv.invoiceNumber} posted`);
          setDemoForm({});
          setDemoStep(null);
        }
      } else if (demoStep === 'payment') {
        const res = await fetch('/api/payments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ invoiceId: demoForm.invoiceId, amount: demoForm.amount, approvedById: currentUser.id }),
        });
        if (res.ok) {
          setDemoMsg('✓ Payment approved — SoD check running…');
          setDemoForm({});
          setDemoStep(null);
          setTimeout(() => { fetchAlerts(); }, 1500);
        }
      }
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-primary)' }}>
      <Sidebar role="risk-manager" />
      <main style={{ flex: 1, padding: '28px 32px', overflowY: 'auto' }}>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
          <div>
            <h1 style={{ fontSize: '22px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px' }}>
              Approval Monitoring
            </h1>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
              Segregation of Duties (SoD) violation detection across the payment chain
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              onClick={() => { setDemoStep('vendor'); setDemoMsg(''); }}
              style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: '13px', cursor: 'pointer' }}
            >
              <Plus size={14} /> Log Transaction
            </button>
            <button
              onClick={fetchAlerts}
              style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '8px', border: 'none', background: 'linear-gradient(135deg, #4ab0de, #8b5cf6)', color: '#fff', fontSize: '13px', cursor: 'pointer' }}
            >
              <RefreshCw size={14} /> Refresh
            </button>
          </div>
        </div>

        {/* Demo transaction panel */}
        {demoStep && (
          <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '20px', marginBottom: '24px' }}>
            <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '14px' }}>
              {demoStep === 'vendor'  && '📋 Log New Vendor'}
              {demoStep === 'invoice' && '🧾 Post Invoice'}
              {demoStep === 'payment' && '💳 Approve Payment'}
            </div>
            {currentUser && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px', padding: '8px 12px', background: 'rgba(74,176,222,0.07)', borderRadius: '8px', border: '1px solid rgba(74,176,222,0.15)' }}>
                <Shield size={13} color="#4ab0de" />
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  Logging as <strong style={{ color: 'var(--text-primary)' }}>{currentUser.name}</strong> — transactions are recorded under your identity
                </span>
              </div>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              {demoStep === 'vendor' && (
                <>
                  <input placeholder="Vendor name *" value={demoForm.name || ''} onChange={e => setDemoForm(p => ({...p, name: e.target.value}))} style={inputStyle} />
                  <input placeholder="Category" value={demoForm.category || ''} onChange={e => setDemoForm(p => ({...p, category: e.target.value}))} style={inputStyle} />
                </>
              )}
              {demoStep === 'invoice' && (
                <>
                  <select value={demoForm.vendorId || ''} onChange={e => setDemoForm(p => ({...p, vendorId: e.target.value}))} style={inputStyle}>
                    <option value="">Select vendor *</option>
                    {vendors.map(v => <option key={v.id} value={v.id}>{v.vendorCode} – {v.name}</option>)}
                  </select>
                  <input type="number" placeholder="Amount (AED) *" value={demoForm.amount || ''} onChange={e => setDemoForm(p => ({...p, amount: e.target.value}))} style={inputStyle} />
                </>
              )}
              {demoStep === 'payment' && (
                <>
                  <select value={demoForm.invoiceId || ''} onChange={e => setDemoForm(p => ({...p, invoiceId: e.target.value, amount: String(invoices.find(i=>i.id===e.target.value)?.amount || '')}))} style={inputStyle}>
                    <option value="">Select invoice *</option>
                    {invoices.map(i => <option key={i.id} value={i.id}>{i.invoiceNumber} – AED {i.amount?.toLocaleString()}</option>)}
                  </select>
                  <input type="number" placeholder="Amount (AED) *" value={demoForm.amount || ''} onChange={e => setDemoForm(p => ({...p, amount: e.target.value}))} style={inputStyle} />
                </>
              )}
            </div>
            <div style={{ display: 'flex', gap: '8px', marginTop: '12px', alignItems: 'center' }}>
              <button onClick={handleDemoSubmit} disabled={demoLoading} style={{ padding: '7px 16px', borderRadius: '7px', border: 'none', background: 'linear-gradient(135deg, #4ab0de, #8b5cf6)', color: '#fff', fontSize: '13px', cursor: 'pointer' }}>
                {demoLoading ? 'Saving…' : 'Submit'}
              </button>
              {demoStep !== 'invoice' && demoStep !== 'payment' && (
                <button onClick={() => setDemoStep('invoice')} style={{ padding: '7px 14px', borderRadius: '7px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-secondary)', fontSize: '13px', cursor: 'pointer' }}>
                  Next: Post Invoice
                </button>
              )}
              {demoStep !== 'payment' && demoStep === 'invoice' && (
                <button onClick={() => setDemoStep('payment')} style={{ padding: '7px 14px', borderRadius: '7px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-secondary)', fontSize: '13px', cursor: 'pointer' }}>
                  Next: Approve Payment
                </button>
              )}
              <button onClick={() => { setDemoStep(null); setDemoForm({}); }} style={{ padding: '7px 12px', borderRadius: '7px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-muted)', fontSize: '13px', cursor: 'pointer' }}>
                Cancel
              </button>
              {demoMsg && <span style={{ fontSize: '13px', color: '#22c55e', marginLeft: '8px' }}>{demoMsg}</span>}
            </div>
            <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '10px' }}>
              Tip: Create a vendor, post an invoice, and approve a payment all as the same user to trigger a CRITICAL SoD violation.
            </p>
          </div>
        )}
        {demoMsg && !demoStep && (
          <div style={{ background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.2)', borderRadius: '8px', padding: '10px 16px', marginBottom: '16px', fontSize: '13px', color: '#22c55e' }}>
            {demoMsg}
          </div>
        )}

        {/* Summary Cards */}
        {summary && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '24px' }}>
            {[
              { label: 'Open Alerts',     value: summary.open,      icon: AlertTriangle, color: '#ef4444' },
              { label: 'Critical',         value: summary.critical,  icon: Shield,        color: '#ef4444' },
              { label: 'Confirmed',        value: summary.confirmed, icon: CheckCircle,   color: '#f97316' },
              { label: 'Total Detected',   value: summary.total,     icon: Eye,           color: '#4ab0de' },
            ].map(({ label, value, icon: Icon, color }) => (
              <div key={label} style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '18px', display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: `${color}18`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon size={20} color={color} />
                </div>
                <div>
                  <div style={{ fontSize: '24px', fontWeight: 700, color: 'var(--text-primary)' }}>{value}</div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{label}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Filters */}
        <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' }}>
          {['', 'OPEN', 'UNDER_REVIEW', 'CONFIRMED', 'DISMISSED', 'RESOLVED'].map((s) => (
            <button
              key={s}
              onClick={() => setFilterStatus(s)}
              style={{
                padding: '6px 14px', borderRadius: '20px', fontSize: '12px', cursor: 'pointer', fontWeight: filterStatus === s ? 600 : 400,
                border: `1px solid ${filterStatus === s ? '#4ab0de' : 'var(--border-color)'}`,
                background: filterStatus === s ? 'rgba(74,176,222,0.12)' : 'var(--bg-secondary)',
                color: filterStatus === s ? '#4ab0de' : 'var(--text-secondary)',
              }}
            >
              {s === '' ? 'All' : STATUS_STYLE[s]?.label ?? s}
            </button>
          ))}
        </div>

        {/* Alert Table */}
        <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', overflow: 'hidden' }}>
          <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border-color)', fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>SoD Violation Alerts</span>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 400 }}>{alerts.length} record{alerts.length !== 1 ? 's' : ''}</span>
          </div>

          {loading ? (
            <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '14px' }}>Loading alerts…</div>
          ) : alerts.length === 0 ? (
            <div style={{ padding: '60px 40px', textAlign: 'center' }}>
              <XCircle size={40} color="var(--text-muted)" style={{ margin: '0 auto 12px', display: 'block' }} />
              <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>No alerts detected</div>
              <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Use the Log Transaction panel to simulate transactions and trigger SoD checks.</div>
            </div>
          ) : (
            <div>
              {/* Table header */}
              <div style={{ display: 'grid', gridTemplateColumns: '90px 1fr 100px 120px 130px 40px', padding: '8px 20px', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', borderBottom: '1px solid var(--border-color)' }}>
                <span>Alert ID</span><span>Title</span><span>Severity</span><span>Status</span><span>Detected</span><span />
              </div>
              {alerts.map((alert) => (
                <Link key={alert.id} href={`/risk-manager/monitoring/${alert.alertId}`} style={{ textDecoration: 'none' }}>
                  <div
                    style={{ display: 'grid', gridTemplateColumns: '90px 1fr 100px 120px 130px 40px', padding: '14px 20px', borderBottom: '1px solid var(--border-color)', alignItems: 'center', cursor: 'pointer', transition: 'background 0.15s' }}
                    onMouseEnter={e => (e.currentTarget.style.background = 'rgba(74,176,222,0.04)')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                  >
                    <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', fontFamily: 'monospace' }}>{alert.alertId}</span>
                    <div>
                      <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '2px' }}>{alert.title}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        {String(alert.metadata?.vendorName || '')} · {String(alert.metadata?.invoiceNumber || '')} · {String(alert.metadata?.paymentNumber || '')}
                      </div>
                    </div>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 9px', borderRadius: '12px', fontSize: '11px', fontWeight: 700, background: `${SEVERITY_COLOR[alert.severity]}18`, color: SEVERITY_COLOR[alert.severity] }}>
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: SEVERITY_COLOR[alert.severity], display: 'inline-block' }} />
                      {alert.severity}
                    </span>
                    <span style={{ display: 'inline-block', padding: '3px 9px', borderRadius: '12px', fontSize: '11px', fontWeight: 600, background: STATUS_STYLE[alert.status]?.bg, color: STATUS_STYLE[alert.status]?.color }}>
                      {STATUS_STYLE[alert.status]?.label}
                    </span>
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{new Date(alert.createdAt).toLocaleDateString()}</span>
                    <ChevronRight size={16} color="var(--text-muted)" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* How it works */}
        <div style={{ background: 'rgba(74,176,222,0.04)', border: '1px solid rgba(74,176,222,0.15)', borderRadius: '12px', padding: '16px 20px', marginTop: '20px' }}>
          <div style={{ fontSize: '12px', fontWeight: 700, color: '#4ab0de', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>How SoD Detection Works</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 2fr', gap: '16px' }}>
            <div>
              <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '4px' }}>Monitored Steps</div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.6 }}>
                1. Vendor creation<br/>2. Invoice posting<br/>3. Payment approval
              </div>
            </div>
            <div>
              <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '4px' }}>Severity Grading</div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.6 }}>
                CRITICAL — all 3 steps same user<br/>CRITICAL — creator approves payment<br/>HIGH — poster approves payment<br/>MEDIUM — creator posts invoice
              </div>
            </div>
            <div>
              <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '4px' }}>Review Workflow</div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.6 }}>
                Alerts auto-generate when a payment is recorded. Risk Manager clicks into the alert to see the full chain, confirms or dismisses, adds review notes. Serious violations can be escalated to a formal risk in the main register.
              </div>
            </div>
          </div>
        </div>

      </main>
    </div>
  );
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
