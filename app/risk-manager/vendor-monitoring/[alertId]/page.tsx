'use client';

import { useEffect, useState, use } from 'react';
import Sidebar from '@/components/Sidebar';
import { ShieldAlert, Building2, User, Clock, AlertTriangle, CheckCircle, XCircle, Eye, TrendingUp, ArrowLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';

interface ChangeLog {
  id: string; fieldName: string; oldValue: string | null; newValue: string | null; changedAt: string;
  changedBy: { name: string };
}

interface VendorDetail {
  id: string; vendorCode: string; name: string; legalName?: string; category?: string;
  bankAccountNumber?: string; iban?: string; swiftCode?: string; taxNumber?: string;
  addressLine?: string; city?: string; country?: string; email?: string; phone?: string;
  status: string; createdAt: string;
  createdBy?: { name: string; department: string };
  changeLogs?: ChangeLog[];
}

interface LinkedVendor {
  id: string; vendorCode: string; name: string; email?: string; phone?: string;
  bankAccountNumber?: string; iban?: string; city?: string;
}

interface LinkedUser {
  id: string; name: string; email: string; role: string; department: string;
}

interface AlertDetail {
  id: string; alertId: string; type: string; title: string; description: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  status: 'OPEN' | 'UNDER_REVIEW' | 'CONFIRMED' | 'DISMISSED' | 'RESOLVED';
  createdAt: string; reviewedAt?: string; reviewNotes?: string;
  convertedToRisk: boolean; riskId?: string;
  vendor?: VendorDetail | null;
  linkedVendor?: LinkedVendor | null;
  linkedUser?: LinkedUser | null;
  assignedTo?: { name: string } | null;
  reviewedBy?: { name: string } | null;
}

interface RMUser { id: string; name: string; }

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

function VendorCard({ vendor, label, color }: { vendor: VendorDetail | LinkedVendor; label: string; color: string }) {
  return (
    <div style={{ background: 'var(--bg-primary)', border: `1px solid ${color}25`, borderRadius: '10px', padding: '16px' }}>
      <div style={{ fontSize: '10px', fontWeight: 700, color, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '10px' }}>{label}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
        <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: `${color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <Building2 size={16} color={color} />
        </div>
        <div>
          <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>{vendor.name}</div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{vendor.vendorCode}</div>
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 16px' }}>
        {[
          { label: 'Email',        value: (vendor as VendorDetail).email ?? (vendor as LinkedVendor).email },
          { label: 'Phone',        value: (vendor as VendorDetail).phone },
          { label: 'Bank Account', value: (vendor as VendorDetail).bankAccountNumber ?? (vendor as LinkedVendor).bankAccountNumber },
          { label: 'IBAN',         value: (vendor as VendorDetail).iban ?? (vendor as LinkedVendor).iban },
          { label: 'City',         value: (vendor as VendorDetail).city ?? (vendor as LinkedVendor).city },
        ].map(({ label: l, value }) =>
          value ? (
            <div key={l}>
              <div style={{ fontSize: '9px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{l}</div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{value}</div>
            </div>
          ) : null
        )}
      </div>
    </div>
  );
}

export default function VendorAlertDetailPage({ params }: { params: Promise<{ alertId: string }> }) {
  const { alertId } = use(params);
  const [alert, setAlert]       = useState<AlertDetail | null>(null);
  const [rmUser, setRmUser]     = useState<RMUser | null>(null);
  const [loading, setLoading]   = useState(true);
  const [saving,  setSaving]    = useState(false);
  const [notes,   setNotes]     = useState('');
  const [msg,     setMsg]       = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [converting, setConverting] = useState(false);

  useEffect(() => {
    fetch('/api/users?email=ahmed.rashid@bloomholding.com')
      .then(r => r.json()).then(u => { if (u?.id) setRmUser(u); });
  }, []);

  const loadAlert = async () => {
    setLoading(true);
    // Fetch from vendor monitoring route with alertId param
    const res = await fetch(`/api/risk-manager/vendor-monitoring?alertId=${alertId}`);
    if (res.ok) {
      const data = await res.json();
      const found = data.alerts?.find((a: AlertDetail) => a.alertId === alertId);
      if (found) {
        // Also fetch vendor detail for change logs
        if (found.vendor?.id) {
          const vRes = await fetch(`/api/vendors/${found.vendor.id}`);
          if (vRes.ok) {
            const vData = await vRes.json();
            found.vendor = { ...found.vendor, ...vData };
          }
        }
        // Fetch linked vendor/user if IDs exist
        if (found.linkedVendorId) {
          const lvRes = await fetch(`/api/vendors/${found.linkedVendorId}`);
          if (lvRes.ok) found.linkedVendor = await lvRes.json();
        }
        if (found.linkedUserId) {
          const luRes = await fetch(`/api/users?id=${found.linkedUserId}`);
          if (luRes.ok) found.linkedUser = await luRes.json();
        }
        setAlert(found);
        setNotes(found.reviewNotes || '');
      }
    }
    setLoading(false);
  };

  useEffect(() => { loadAlert(); }, [alertId]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateStatus = async (status: string) => {
    if (!rmUser) return;
    setSaving(true);
    const res = await fetch('/api/risk-manager/vendor-monitoring', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ alertId, status, reviewNotes: notes, reviewedById: rmUser.id }),
    });
    if (res.ok) {
      setMsg({ text: `Alert status updated to ${status.replace('_', ' ')}.`, type: 'success' });
      loadAlert();
    } else {
      setMsg({ text: 'Failed to update status.', type: 'error' });
    }
    setSaving(false);
  };

  const convertToRisk = async () => {
    if (!rmUser) return;
    setConverting(true);
    const res = await fetch('/api/risk-manager/vendor-monitoring/convert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ alertId, reportedById: rmUser.id }),
    });
    if (res.ok) {
      const data = await res.json();
      setMsg({ text: `Risk ${data.riskId} created successfully from this alert.`, type: 'success' });
      loadAlert();
    } else {
      const err = await res.json();
      setMsg({ text: err.error ?? 'Failed to convert to risk.', type: 'error' });
    }
    setConverting(false);
  };

  if (loading) return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-primary)' }}>
      <Sidebar role="risk-manager" />
      <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ color: 'var(--text-muted)', fontSize: '14px' }}>Loading alert…</div>
      </main>
    </div>
  );

  if (!alert) return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-primary)' }}>
      <Sidebar role="risk-manager" />
      <main style={{ flex: 1, padding: '40px', textAlign: 'center' }}>
        <div style={{ fontSize: '14px', color: 'var(--text-muted)' }}>Alert not found.</div>
        <Link href="/risk-manager/vendor-monitoring" style={{ color: '#0C8C87', fontSize: '13px' }}>← Back to list</Link>
      </main>
    </div>
  );

  const ss = STATUS_STYLE[alert.status] ?? STATUS_STYLE.OPEN;
  const sevColor = SEV_COLOR[alert.severity];
  const isTerminal = ['CONFIRMED', 'DISMISSED', 'RESOLVED'].includes(alert.status);

  // AI-generated summary
  const aiSummary = (() => {
    const flags: string[] = [];
    if (alert.type === 'DUPLICATE_VENDOR_BANK') flags.push('shares a bank account with another vendor');
    if (alert.type === 'DUPLICATE_VENDOR_EMAIL') flags.push('shares an email address with another vendor');
    if (alert.type === 'DUPLICATE_VENDOR_PHONE') flags.push('shares a phone number with another vendor');
    if (alert.type === 'DUPLICATE_VENDOR_ADDRESS') flags.push('shares a physical address with another vendor');
    if (alert.type === 'EMPLOYEE_CONFLICT_EMAIL') flags.push('shares contact information with an internal employee');
    if (alert.type === 'BANK_CHANGE_BEFORE_PAYMENT') flags.push('had banking details changed immediately before a payment was approved');
    if (alert.type === 'ADDRESS_CHANGE_BEFORE_PAYMENT') flags.push('had address details changed before a payment was approved');
    if (alert.type === 'FREQUENT_VENDOR_CHANGES') flags.push('has been modified frequently in a short period');
    const base = `This vendor ${flags.join(' and ')}. This pattern is consistent with ${alert.severity === 'CRITICAL' ? 'high-risk fraud schemes such as ghost vendor creation or payment redirection' : 'potentially suspicious vendor management practices'}.`;
    return base;
  })();

  const aiSuggestions = [
    'Verify vendor registration documents and legal identity.',
    'Review the full payment trail associated with this vendor.',
    'Cross-check vendor bank account with other vendor records.',
    alert.linkedUser ? `Interview or review activity of employee "${alert.linkedUser.name}".` : null,
    'Check if any payments were approved by the vendor creator.',
    'Escalate to Compliance if documents cannot be verified within 5 business days.',
  ].filter(Boolean) as string[];

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-primary)' }}>
      <Sidebar role="risk-manager" />
      <main style={{ flex: 1, padding: '28px 32px', overflowY: 'auto' }}>

        {/* Breadcrumb */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '20px', fontSize: '12px', color: 'var(--text-muted)' }}>
          <Link href="/risk-manager/vendor-monitoring" style={{ color: 'var(--text-muted)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <ArrowLeft size={12} /> Vendor Monitoring
          </Link>
          <ChevronRight size={11} />
          <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{alertId}</span>
        </div>

        {/* Alert header */}
        <div style={{ background: 'var(--bg-secondary)', border: `1px solid ${sevColor}30`, borderRadius: '12px', padding: '20px 24px', marginBottom: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '16px' }}>
            <div style={{ width: '44px', height: '44px', borderRadius: '10px', background: `${sevColor}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <ShieldAlert size={20} color={sevColor} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px', flexWrap: 'wrap' }}>
                <span style={{ fontFamily: 'monospace', fontSize: '12px', color: 'var(--text-muted)', fontWeight: 700 }}>{alert.alertId}</span>
                <span style={{ fontSize: '11px', padding: '3px 10px', borderRadius: '9999px', background: `${sevColor}15`, color: sevColor, fontWeight: 700 }}>{alert.severity}</span>
                <span style={{ fontSize: '11px', padding: '3px 10px', borderRadius: '9999px', background: ss.bg, color: ss.color, fontWeight: 600 }}>{ss.label}</span>
                <span style={{ fontSize: '11px', padding: '3px 10px', borderRadius: '9999px', background: 'rgba(99,102,241,0.1)', color: '#8b5cf6' }}>{TYPE_LABEL[alert.type] ?? alert.type}</span>
                {alert.convertedToRisk && <span style={{ fontSize: '11px', padding: '3px 10px', borderRadius: '9999px', background: 'rgba(34,197,94,0.1)', color: '#22c55e', fontWeight: 600 }}>✓ Converted to Risk</span>}
              </div>
              <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '6px' }}>{alert.title}</div>
              <div style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>{alert.description}</div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '8px' }}>
                Detected {new Date(alert.createdAt).toLocaleString()}
                {alert.reviewedBy && ` · Reviewed by ${alert.reviewedBy.name}`}
              </div>
            </div>
          </div>
        </div>

        {/* Message */}
        {msg && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 16px', borderRadius: '8px', marginBottom: '16px', background: msg.type === 'success' ? 'rgba(34,197,94,0.08)' : 'rgba(239,68,68,0.08)', border: `1px solid ${msg.type === 'success' ? 'rgba(34,197,94,0.2)' : 'rgba(239,68,68,0.2)'}` }}>
            {msg.type === 'success' ? <CheckCircle size={14} color="#22c55e" /> : <AlertTriangle size={14} color="#ef4444" />}
            <span style={{ fontSize: '13px', color: msg.type === 'success' ? '#22c55e' : '#ef4444' }}>{msg.text}</span>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: '20px' }}>
          {/* Left column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

            {/* Vendor cards */}
            <div>
              <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '10px' }}>Vendor Information</div>
              <div style={{ display: 'grid', gridTemplateColumns: alert.linkedVendor ? '1fr 1fr' : '1fr', gap: '12px' }}>
                {alert.vendor && <VendorCard vendor={alert.vendor} label="Flagged Vendor" color={sevColor} />}
                {alert.linkedVendor && <VendorCard vendor={alert.linkedVendor} label="Matched Vendor" color="#8b5cf6" />}
              </div>
            </div>

            {/* Employee conflict */}
            {alert.linkedUser && (
              <div style={{ background: 'var(--bg-secondary)', border: '1px solid rgba(249,115,22,0.2)', borderRadius: '10px', padding: '16px' }}>
                <div style={{ fontSize: '10px', fontWeight: 700, color: '#f97316', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '10px' }}>Matched Employee</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'rgba(249,115,22,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <User size={16} color="#f97316" />
                  </div>
                  <div>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>{alert.linkedUser.name}</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{alert.linkedUser.role.replace(/_/g, ' ')} · {alert.linkedUser.department}</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px' }}>{alert.linkedUser.email}</div>
                  </div>
                </div>
              </div>
            )}

            {/* Change history */}
            {alert.vendor?.changeLogs && alert.vendor.changeLogs.length > 0 && (
              <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '10px', overflow: 'hidden' }}>
                <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-color)', fontSize: '12px', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Clock size={13} color="var(--text-muted)" /> Change History
                </div>
                {alert.vendor.changeLogs.map((log, i) => (
                  <div key={log.id} style={{ padding: '10px 16px', borderBottom: i < (alert.vendor?.changeLogs?.length ?? 0) - 1 ? '1px solid var(--border-color)' : 'none', display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                    <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--text-muted)', marginTop: '5px', flexShrink: 0 }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '12px', color: 'var(--text-primary)' }}>
                        <strong>{log.fieldName}</strong> changed by <strong>{log.changedBy.name}</strong>
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                        {log.oldValue ?? '(empty)'} → {log.newValue ?? '(empty)'}
                      </div>
                      <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '1px' }}>{new Date(log.changedAt).toLocaleString()}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* AI Summary */}
            <div style={{ background: 'linear-gradient(135deg, rgba(12,140,135,0.04), rgba(67,56,202,0.04))', border: '1px solid rgba(12,140,135,0.15)', borderRadius: '10px', padding: '16px' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <div style={{ width: '18px', height: '18px', borderRadius: '50%', background: 'linear-gradient(135deg, #0C8C87, #4338CA)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <span style={{ fontSize: '9px', color: '#fff', fontWeight: 700 }}>AI</span>
                </div>
                AI Analysis
              </div>
              <p style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.7, marginBottom: '12px' }}>{aiSummary}</p>
              <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Suggested Actions</div>
              <ul style={{ margin: 0, padding: '0 0 0 16px' }}>
                {aiSuggestions.map((s, i) => <li key={i} style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: '3px' }}>{s}</li>)}
              </ul>
            </div>

          </div>

          {/* Right column — Actions */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>

            {/* Status actions */}
            {!isTerminal && !alert.convertedToRisk && (
              <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '16px' }}>
                <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '12px' }}>Update Status</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {alert.status !== 'UNDER_REVIEW' && (
                    <button onClick={() => updateStatus('UNDER_REVIEW')} disabled={saving}
                      style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '9px 14px', borderRadius: '7px', border: '1px solid rgba(234,179,8,0.3)', background: 'rgba(234,179,8,0.06)', color: '#ca8a04', fontSize: '12px', fontWeight: 600, cursor: 'pointer', width: '100%' }}>
                      <Eye size={13} /> Mark Under Review
                    </button>
                  )}
                  <button onClick={() => updateStatus('CONFIRMED')} disabled={saving}
                    style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '9px 14px', borderRadius: '7px', border: '1px solid rgba(249,115,22,0.3)', background: 'rgba(249,115,22,0.06)', color: '#f97316', fontSize: '12px', fontWeight: 600, cursor: 'pointer', width: '100%' }}>
                    <AlertTriangle size={13} /> Confirm Alert
                  </button>
                  <button onClick={() => updateStatus('DISMISSED')} disabled={saving}
                    style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '9px 14px', borderRadius: '7px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-muted)', fontSize: '12px', fontWeight: 500, cursor: 'pointer', width: '100%' }}>
                    <XCircle size={13} /> Dismiss
                  </button>
                  <button onClick={() => updateStatus('RESOLVED')} disabled={saving}
                    style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '9px 14px', borderRadius: '7px', border: '1px solid rgba(34,197,94,0.3)', background: 'rgba(34,197,94,0.06)', color: '#22c55e', fontSize: '12px', fontWeight: 600, cursor: 'pointer', width: '100%' }}>
                    <CheckCircle size={13} /> Resolve
                  </button>
                </div>
              </div>
            )}

            {/* Convert to Risk */}
            {!alert.convertedToRisk && !['DISMISSED', 'RESOLVED'].includes(alert.status) && (
              <div style={{ background: 'linear-gradient(135deg, rgba(99,102,241,0.04), rgba(67,56,202,0.06))', border: '1px solid rgba(99,102,241,0.2)', borderRadius: '10px', padding: '16px' }}>
                <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <TrendingUp size={13} color="#6366F1" /> Escalate to Risk
                </div>
                <p style={{ fontSize: '11px', color: 'var(--text-muted)', lineHeight: 1.6, marginBottom: '12px' }}>
                  Convert this alert into a formal risk entry — automatically categorised as Financial / Fraud Risk with HIGH severity.
                </p>
                <button onClick={convertToRisk} disabled={converting}
                  style={{ width: '100%', padding: '9px 14px', borderRadius: '7px', border: 'none', background: 'linear-gradient(135deg, #4338CA, #6366F1)', color: '#fff', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}>
                  {converting ? 'Creating Risk…' : '→ Convert to Risk'}
                </button>
              </div>
            )}

            {alert.convertedToRisk && (
              <div style={{ background: 'rgba(34,197,94,0.06)', border: '1px solid rgba(34,197,94,0.2)', borderRadius: '10px', padding: '16px', textAlign: 'center' }}>
                <CheckCircle size={22} color="#22c55e" style={{ marginBottom: '6px' }} />
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#22c55e', marginBottom: '4px' }}>Converted to Risk</div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>This alert has been escalated and a formal risk entry was created.</div>
              </div>
            )}

            {/* Review notes */}
            <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '16px' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '8px' }}>Review Notes</div>
              <textarea
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Add investigation notes…"
                disabled={isTerminal || alert.convertedToRisk}
                style={{ width: '100%', minHeight: '90px', padding: '8px 10px', borderRadius: '7px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '12px', resize: 'vertical', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }}
              />
              {!isTerminal && !alert.convertedToRisk && (
                <button onClick={async () => {
                  if (!rmUser) return;
                  setSaving(true);
                  await fetch('/api/risk-manager/vendor-monitoring', {
                    method: 'PATCH', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ alertId, reviewNotes: notes, reviewedById: rmUser.id }),
                  });
                  setSaving(false);
                  setMsg({ text: 'Notes saved.', type: 'success' });
                }} style={{ marginTop: '8px', padding: '7px 14px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-muted)', fontSize: '12px', cursor: 'pointer' }}>
                  Save Notes
                </button>
              )}
            </div>

            {/* Back link */}
            <Link href="/risk-manager/vendor-monitoring" style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-muted)', textDecoration: 'none', padding: '8px 0' }}>
              <ArrowLeft size={12} /> Back to Vendor Monitoring
            </Link>

          </div>
        </div>
      </main>
    </div>
  );
}
