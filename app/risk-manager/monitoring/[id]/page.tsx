'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import { ArrowLeft, AlertTriangle, User, ChevronRight, CheckCircle, XCircle, Clock, ExternalLink } from 'lucide-react';

interface ChainUser { id: string; name: string; department: string; }

interface AlertDetail {
  id: string;
  alertId: string;
  type: string;
  title: string;
  description: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  status: 'OPEN' | 'UNDER_REVIEW' | 'CONFIRMED' | 'DISMISSED' | 'RESOLVED';
  entityType: string;
  metadata: Record<string, unknown>;
  reviewNotes?: string;
  createdAt: string;
  reviewedAt?: string;
  assignedTo?: { name: string } | null;
  reviewedBy?: { name: string } | null;
  chain: {
    vendor: { code: string; name: string; category?: string; createdBy: ChainUser; createdAt: string };
    invoice: { number: string; amount: number; currency: string; postedBy: ChainUser; postedAt: string };
    payment: { number: string; amount: number; currency: string; approvedBy: ChainUser; approvedAt: string };
  } | null;
}

const SEVERITY_COLOR: Record<string, string> = {
  CRITICAL: '#ef4444', HIGH: '#f97316', MEDIUM: '#eab308', LOW: '#22c55e',
};

const STATUS_OPTS = [
  { value: 'OPEN',         label: 'Mark Open',        color: '#ef4444'  },
  { value: 'UNDER_REVIEW', label: 'Under Review',     color: '#eab308'  },
  { value: 'CONFIRMED',    label: 'Confirm Violation', color: '#f97316'  },
  { value: 'DISMISSED',    label: 'Dismiss',           color: '#64748b'  },
  { value: 'RESOLVED',     label: 'Mark Resolved',    color: '#22c55e'  },
];

export default function MonitoringDetailPage() {
  const params = useParams();
  const router = useRouter();
  const alertId = params.id as string;

  const [alert, setAlert] = useState<AlertDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [reviewNotes, setReviewNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [reviewer, setReviewer] = useState<{ id: string } | null>(null);

  const fetchAlert = useCallback(async () => {
    setLoading(true);
    const res = await fetch(`/api/risk-manager/monitoring?alertId=${alertId}`);
    if (res.ok) {
      const data = await res.json();
      setAlert(data);
      setReviewNotes(data.reviewNotes || '');
    }
    setLoading(false);
  }, [alertId]);

  useEffect(() => {
    fetchAlert();
    fetch('/api/users?email=ahmed.rashid@bloomholding.com').then(r => r.json()).then(u => { if (u?.id) setReviewer(u); });
  }, [fetchAlert]);

  const handleStatusUpdate = async (newStatus: string) => {
    if (!alert) return;
    setSaving(true);
    const res = await fetch('/api/risk-manager/monitoring', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ alertId: alert.alertId, status: newStatus, reviewNotes, reviewedById: reviewer?.id }),
    });
    if (res.ok) {
      setMsg(`Status updated to ${newStatus}`);
      await fetchAlert();
    }
    setSaving(false);
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-primary)' }}>
        <Sidebar role="risk-manager" />
        <main style={{ flex: 1, padding: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ color: 'var(--text-muted)', fontSize: '14px' }}>Loading alert…</span>
        </main>
      </div>
    );
  }

  if (!alert) return null;

  const chain = alert.chain;
  const meta  = alert.metadata;

  // Determine which users are the same (for highlighting conflicts)
  const creatorId  = String(meta.vendorCreatorId  || '');
  const posterId   = String(meta.invoicePosterId  || '');
  const approverId = String(meta.paymentApproverId || '');

  const isFullChain   = creatorId === posterId && posterId === approverId;
  const creatorApproves = creatorId === approverId && creatorId !== posterId;
  const posterApproves  = posterId === approverId && posterId !== creatorId;
  const creatorPosts    = creatorId === posterId && posterId !== approverId;

  const conflictColor = '#ef4444';
  const normalColor   = 'var(--text-primary)';

  function userColor(userId: string) {
    if (isFullChain)     return conflictColor;
    if (creatorApproves && (userId === creatorId || userId === approverId)) return conflictColor;
    if (posterApproves  && (userId === posterId  || userId === approverId)) return '#f97316';
    if (creatorPosts    && (userId === creatorId || userId === posterId))   return '#eab308';
    return normalColor;
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-primary)' }}>
      <Sidebar role="risk-manager" />
      <main style={{ flex: 1, padding: '28px 32px', overflowY: 'auto', maxWidth: '960px' }}>

        {/* Back */}
        <button onClick={() => router.back()} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '13px', cursor: 'pointer', marginBottom: '20px', padding: 0 }}>
          <ArrowLeft size={14} /> Back to Monitoring
        </button>

        {/* Alert header */}
        <div style={{ background: 'var(--bg-secondary)', border: `1px solid ${SEVERITY_COLOR[alert.severity]}40`, borderRadius: '14px', padding: '22px 24px', marginBottom: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: `${SEVERITY_COLOR[alert.severity]}18`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <AlertTriangle size={22} color={SEVERITY_COLOR[alert.severity]} />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                  <span style={{ fontSize: '11px', fontFamily: 'monospace', fontWeight: 700, color: 'var(--text-muted)' }}>{alert.alertId}</span>
                  <span style={{ padding: '2px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: 700, background: `${SEVERITY_COLOR[alert.severity]}18`, color: SEVERITY_COLOR[alert.severity] }}>{alert.severity}</span>
                  <span style={{ padding: '2px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: 600, background: 'rgba(74,176,222,0.1)', color: '#4ab0de' }}>SoD Violation</span>
                </div>
                <h2 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '8px' }}>{alert.title}</h2>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>{alert.description}</p>
              </div>
            </div>
            <div style={{ textAlign: 'right', flexShrink: 0 }}>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '4px' }}>Detected</div>
              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>{new Date(alert.createdAt).toLocaleDateString()}</div>
              {alert.reviewedAt && (
                <>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '8px', marginBottom: '2px' }}>Reviewed</div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{new Date(alert.reviewedAt).toLocaleDateString()}</div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Transaction Chain Visualisation */}
        {chain && (
          <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '14px', padding: '22px 24px', marginBottom: '20px' }}>
            <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '18px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Payment Chain Analysis
            </div>
            <div style={{ display: 'flex', alignItems: 'stretch', gap: '0' }}>
              {/* Step 1: Vendor */}
              <ChainStep
                step="1"
                label="Vendor Created"
                title={chain.vendor.name}
                subtitle={chain.vendor.code}
                user={chain.vendor.createdBy}
                userColor={userColor(chain.vendor.createdBy.id)}
                date={chain.vendor.createdAt}
                conflictLabel={isFullChain || creatorApproves || creatorPosts ? 'SAME USER' : undefined}
              />
              <div style={{ display: 'flex', alignItems: 'center', padding: '0 4px' }}>
                <ChevronRight size={20} color="var(--text-muted)" />
              </div>
              {/* Step 2: Invoice */}
              <ChainStep
                step="2"
                label="Invoice Posted"
                title={chain.invoice.number}
                subtitle={`AED ${chain.invoice.amount.toLocaleString()}`}
                user={chain.invoice.postedBy}
                userColor={userColor(chain.invoice.postedBy.id)}
                date={chain.invoice.postedAt}
                conflictLabel={isFullChain || posterApproves || creatorPosts ? 'SAME USER' : undefined}
              />
              <div style={{ display: 'flex', alignItems: 'center', padding: '0 4px' }}>
                <ChevronRight size={20} color="var(--text-muted)" />
              </div>
              {/* Step 3: Payment */}
              <ChainStep
                step="3"
                label="Payment Approved"
                title={chain.payment.number}
                subtitle={`AED ${chain.payment.amount.toLocaleString()}`}
                user={chain.payment.approvedBy}
                userColor={userColor(chain.payment.approvedBy.id)}
                date={chain.payment.approvedAt}
                conflictLabel={isFullChain || creatorApproves || posterApproves ? 'SAME USER' : undefined}
              />
            </div>
            {/* Legend */}
            <div style={{ marginTop: '16px', padding: '10px 14px', background: 'rgba(239,68,68,0.06)', borderRadius: '8px', border: '1px solid rgba(239,68,68,0.15)' }}>
              <div style={{ fontSize: '12px', fontWeight: 600, color: '#ef4444', marginBottom: '4px' }}>Conflict Detected</div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                Red-highlighted names indicate the same person performed multiple steps. In a healthy control environment, these steps should be performed by different individuals.
              </div>
            </div>
          </div>
        )}

        {/* Review Panel */}
        <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '14px', padding: '22px 24px', marginBottom: '20px' }}>
          <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '14px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Review & Decision
          </div>

          <div style={{ marginBottom: '16px' }}>
            <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>Review Notes</label>
            <textarea
              value={reviewNotes}
              onChange={e => setReviewNotes(e.target.value)}
              rows={4}
              placeholder="Add investigation notes, justification for decision, or remediation steps…"
              style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '13px', resize: 'vertical', outline: 'none', boxSizing: 'border-box' }}
            />
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            {STATUS_OPTS.filter(o => o.value !== alert.status).map((opt) => (
              <button
                key={opt.value}
                onClick={() => handleStatusUpdate(opt.value)}
                disabled={saving}
                style={{ padding: '8px 16px', borderRadius: '8px', border: `1px solid ${opt.color}40`, background: `${opt.color}10`, color: opt.color, fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}
              >
                {opt.label}
              </button>
            ))}
            {msg && <span style={{ fontSize: '12px', color: '#22c55e', marginLeft: '8px' }}>✓ {msg}</span>}
          </div>

          {/* Escalate to Risk */}
          <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--border-color)' }}>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '8px' }}>
              If this violation represents a material control failure, escalate it to the Risk Register.
            </div>
            <a
              href={`/business-owner/report-risk`}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '8px', border: '1px solid rgba(139,92,246,0.3)', background: 'rgba(139,92,246,0.08)', color: '#8b5cf6', fontSize: '13px', fontWeight: 600, textDecoration: 'none' }}
            >
              <ExternalLink size={13} /> Escalate to Risk Register
            </a>
          </div>
        </div>

        {/* Current Status */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 16px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '10px' }}>
          {alert.status === 'OPEN'         && <AlertTriangle size={15} color="#ef4444" />}
          {alert.status === 'UNDER_REVIEW' && <Clock size={15} color="#eab308" />}
          {alert.status === 'CONFIRMED'    && <AlertTriangle size={15} color="#f97316" />}
          {alert.status === 'DISMISSED'    && <XCircle size={15} color="#64748b" />}
          {alert.status === 'RESOLVED'     && <CheckCircle size={15} color="#22c55e" />}
          <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
            Current status: <strong style={{ color: 'var(--text-primary)' }}>{alert.status.replace('_', ' ')}</strong>
            {alert.reviewedBy && <> · Reviewed by <strong>{alert.reviewedBy.name}</strong></>}
          </span>
        </div>

      </main>
    </div>
  );
}

// Chain step sub-component
function ChainStep({ step, label, title, subtitle, user, userColor, date, conflictLabel }: {
  step: string; label: string; title: string; subtitle: string;
  user: { name: string; department: string }; userColor: string;
  date: string; conflictLabel?: string;
}) {
  return (
    <div style={{ flex: 1, padding: '16px', background: 'var(--bg-primary)', borderRadius: '10px', border: `1px solid ${userColor === 'var(--text-primary)' ? 'var(--border-color)' : `${userColor}30`}` }}>
      <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '8px' }}>
        Step {step} · {label}
      </div>
      <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '2px' }}>{title}</div>
      <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '10px' }}>{subtitle}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <div style={{ width: '26px', height: '26px', borderRadius: '50%', background: `${userColor}20`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <User size={13} color={userColor} />
        </div>
        <div>
          <div style={{ fontSize: '12px', fontWeight: 600, color: userColor }}>{user.name}</div>
          <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{user.department}</div>
        </div>
        {conflictLabel && (
          <span style={{ marginLeft: 'auto', padding: '2px 6px', borderRadius: '6px', fontSize: '9px', fontWeight: 800, background: `${userColor}20`, color: userColor, letterSpacing: '0.5px' }}>
            {conflictLabel}
          </span>
        )}
      </div>
      <div style={{ marginTop: '8px', fontSize: '10px', color: 'var(--text-muted)' }}>
        {new Date(date).toLocaleDateString()}
      </div>
    </div>
  );
}
