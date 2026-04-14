'use client';

import { useEffect, useState, useCallback } from 'react';
import Sidebar from '@/components/Sidebar';
import { ShieldAlert, AlertTriangle, RefreshCw, ChevronRight, Building2 } from 'lucide-react';
import Link from 'next/link';

interface VendorAlert {
  id: string;
  alertId: string;
  type: string;
  title: string;
  description: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  status: 'OPEN' | 'UNDER_REVIEW' | 'CONFIRMED' | 'DISMISSED' | 'RESOLVED';
  createdAt: string;
  convertedToRisk: boolean;
  vendor?: { id: string; vendorCode: string; name: string; status: string; category?: string } | null;
}

interface Summary {
  total: number; open: number; critical: number; high: number;
  confirmed: number; dismissed: number; resolved: number;
}

const SEV_COLOR: Record<string, string> = {
  CRITICAL: '#ef4444', HIGH: '#f97316', MEDIUM: '#eab308', LOW: '#22c55e',
};
const STATUS_STYLE: Record<string, { bg: string; color: string; label: string }> = {
  OPEN:         { bg: 'rgba(239,68,68,0.12)',   color: '#ef4444', label: 'Open'         },
  UNDER_REVIEW: { bg: 'rgba(234,179,8,0.12)',   color: '#eab308', label: 'Under Review' },
  CONFIRMED:    { bg: 'rgba(249,115,22,0.15)',  color: '#f97316', label: 'Confirmed'    },
  DISMISSED:    { bg: 'rgba(100,116,139,0.12)', color: '#64748b', label: 'Dismissed'    },
  RESOLVED:     { bg: 'rgba(34,197,94,0.12)',   color: '#22c55e', label: 'Resolved'     },
};
const TYPE_LABEL: Record<string, string> = {
  DUPLICATE_VENDOR_BANK:         'Duplicate Bank Account',
  DUPLICATE_VENDOR_EMAIL:        'Duplicate Email',
  DUPLICATE_VENDOR_PHONE:        'Duplicate Phone',
  DUPLICATE_VENDOR_ADDRESS:      'Duplicate Address',
  EMPLOYEE_CONFLICT_EMAIL:       'Employee–Vendor Conflict',
  BANK_CHANGE_BEFORE_PAYMENT:    'Bank Change Before Payment',
  ADDRESS_CHANGE_BEFORE_PAYMENT: 'Address Change Before Payment',
  FREQUENT_VENDOR_CHANGES:       'Frequent Changes',
};

export default function VendorMonitoringPage() {
  const [alerts,        setAlerts]        = useState<VendorAlert[]>([]);
  const [summary,       setSummary]       = useState<Summary | null>(null);
  const [loading,       setLoading]       = useState(true);
  const [filterStatus,  setFilterStatus]  = useState('');
  const [filterSev,     setFilterSev]     = useState('');
  const [filterType,    setFilterType]    = useState('');

  const fetchAlerts = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (filterStatus) params.set('status', filterStatus);
    if (filterSev)    params.set('severity', filterSev);
    if (filterType)   params.set('type', filterType);
    const res = await fetch(`/api/risk-manager/vendor-monitoring?${params}`);
    if (res.ok) {
      const data = await res.json();
      setAlerts(data.alerts ?? []);
      setSummary(data.summary ?? null);
    }
    setLoading(false);
  }, [filterStatus, filterSev, filterType]);

  useEffect(() => { fetchAlerts(); }, [fetchAlerts]);

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-primary)' }}>
      <Sidebar role="risk-manager" />
      <main style={{ flex: 1, padding: '28px 32px', overflowY: 'auto' }}>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
          <div>
            <h1 style={{ fontSize: '22px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <ShieldAlert size={22} color="#ef4444" /> Vendor Monitoring
            </h1>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
              Automated detection of suspicious vendor activity — duplicates, conflicts, and pre-payment changes.
            </p>
          </div>
          <button onClick={fetchAlerts} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '7px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-muted)', fontSize: '12px', cursor: 'pointer' }}>
            <RefreshCw size={13} /> Refresh
          </button>
        </div>

        {/* Summary cards */}
        {summary && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '12px', marginBottom: '24px' }}>
            {[
              { label: 'Total',     value: summary.total,     color: 'var(--text-primary)' },
              { label: 'Open',      value: summary.open,      color: '#ef4444' },
              { label: 'Critical',  value: summary.critical,  color: '#ef4444' },
              { label: 'High',      value: summary.high,      color: '#f97316' },
              { label: 'Confirmed', value: summary.confirmed, color: '#f97316' },
            ].map(s => (
              <div key={s.label} style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '14px 18px' }}>
                <div style={{ fontSize: '22px', fontWeight: 700, color: s.color }}>{s.value}</div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>{s.label}</div>
              </div>
            ))}
          </div>
        )}

        {/* Filters */}
        <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap' }}>
          {[
            { label: 'All Statuses', value: '', state: filterStatus, set: setFilterStatus },
            { label: 'Open',         value: 'OPEN',         state: filterStatus, set: setFilterStatus },
            { label: 'Under Review', value: 'UNDER_REVIEW', state: filterStatus, set: setFilterStatus },
            { label: 'Confirmed',    value: 'CONFIRMED',    state: filterStatus, set: setFilterStatus },
            { label: 'Resolved',     value: 'RESOLVED',     state: filterStatus, set: setFilterStatus },
          ].map(f => (
            <button key={f.value} onClick={() => f.set(f.value)}
              style={{ padding: '6px 12px', borderRadius: '6px', fontSize: '12px', cursor: 'pointer', border: `1px solid ${f.state === f.value ? '#0C8C87' : 'var(--border-color)'}`, background: f.state === f.value ? 'rgba(12,140,135,0.1)' : 'var(--bg-secondary)', color: f.state === f.value ? '#0C8C87' : 'var(--text-secondary)', fontWeight: f.state === f.value ? 600 : 400 }}
            >
              {f.label}
            </button>
          ))}
          <select value={filterSev} onChange={e => setFilterSev(e.target.value)}
            style={{ padding: '6px 10px', borderRadius: '6px', fontSize: '12px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-secondary)', cursor: 'pointer', outline: 'none' }}>
            <option value="">All Severities</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>
          <select value={filterType} onChange={e => setFilterType(e.target.value)}
            style={{ padding: '6px 10px', borderRadius: '6px', fontSize: '12px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-secondary)', cursor: 'pointer', outline: 'none' }}>
            <option value="">All Types</option>
            {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>

        {/* Alert list */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '60px', color: 'var(--text-muted)', fontSize: '14px' }}>Loading…</div>
        ) : alerts.length === 0 ? (
          <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '60px', textAlign: 'center' }}>
            <ShieldAlert size={36} color="var(--text-muted)" style={{ marginBottom: '12px' }} />
            <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>No alerts found</div>
            <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Vendor fraud checks run automatically when vendors are created, updated, or payments are approved.</div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {alerts.map(alert => {
              const ss = STATUS_STYLE[alert.status] ?? STATUS_STYLE.OPEN;
              return (
                <Link key={alert.id} href={`/risk-manager/vendor-monitoring/${alert.alertId}`} style={{ textDecoration: 'none' }}>
                  <div style={{ background: 'var(--bg-secondary)', border: `1px solid ${alert.severity === 'CRITICAL' ? 'rgba(239,68,68,0.25)' : 'var(--border-color)'}`, borderRadius: '10px', padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '16px', cursor: 'pointer', transition: 'border-color 0.15s' }}>
                    {/* Severity dot */}
                    <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: SEV_COLOR[alert.severity], flexShrink: 0 }} />

                    {/* Main info */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '3px' }}>
                        <span style={{ fontFamily: 'monospace', fontSize: '11px', color: 'var(--text-muted)', fontWeight: 700 }}>{alert.alertId}</span>
                        <span style={{ fontSize: '10px', padding: '2px 8px', borderRadius: '4px', background: `${SEV_COLOR[alert.severity]}15`, color: SEV_COLOR[alert.severity], fontWeight: 700 }}>{alert.severity}</span>
                        <span style={{ fontSize: '10px', padding: '2px 8px', borderRadius: '4px', background: ss.bg, color: ss.color, fontWeight: 600 }}>{ss.label}</span>
                        {alert.convertedToRisk && <span style={{ fontSize: '10px', padding: '2px 8px', borderRadius: '4px', background: 'rgba(99,102,241,0.12)', color: '#6366F1', fontWeight: 600 }}>→ Risk</span>}
                      </div>
                      <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '2px' }}>{alert.title}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        {alert.vendor && <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}><Building2 size={10} />{alert.vendor.vendorCode} — {alert.vendor.name}</span>}
                        <span>·</span>
                        <span>{TYPE_LABEL[alert.type] ?? alert.type}</span>
                        <span>·</span>
                        <span>{new Date(alert.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>

                    <AlertTriangle size={14} color={SEV_COLOR[alert.severity]} style={{ flexShrink: 0, opacity: 0.7 }} />
                    <ChevronRight size={14} color="var(--text-muted)" style={{ flexShrink: 0 }} />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
