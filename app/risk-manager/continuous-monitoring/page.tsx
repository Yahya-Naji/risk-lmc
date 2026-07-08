'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import {
  Activity, AlertTriangle, ShieldAlert, DollarSign, Building2, Radio,
  ArrowUpRight, Loader2, CheckCircle2, Clock,
} from 'lucide-react';

// ── Types ──────────────────────────────────────────────────────────────────────
interface Kri { key: string; label: string; value: number; area: string; severity: string; sub: string; drill: string; }
interface FeedItem { alertId: string; type: string; title: string; severity: string; status: string; entityType: string; createdAt: string; }
interface Sev { severity: string; count: number; }
interface DupInvoice { vendor?: string; vendorCode?: string; amount: number; invoices: string[]; }
interface Segment { label: string; value: number; color: string; }
interface Exposure { total: number; totalPaymentsValue: number; pct: number; segments: Segment[]; }
interface Data {
  headline: { totalOpen: number; criticalOpen: number; flaggedExposure: number; vendorsUnderReview: number; totalVendors: number; totalPayments: number };
  exposure: Exposure;
  kris: Kri[]; feed: FeedItem[]; sevBreakdown: Sev[]; dupInvoiceGroups: DupInvoice[]; generatedAt: string;
}

const SEV: Record<string, string> = { CRITICAL: '#ef4444', HIGH: '#f97316', MEDIUM: '#eab308', LOW: '#22c55e', OK: '#22c55e' };
const AED = (n: number) => `AED ${n.toLocaleString()}`;

// LMC's 10 monitoring areas → coverage status for the roadmap strip
const COVERAGE = [
  { area: 'Vendor Master Monitoring', status: 'LIVE' },
  { area: 'Payment Monitoring', status: 'LIVE' },
  { area: 'Approval / SoD Monitoring', status: 'LIVE' },
  { area: 'Invoice Processing', status: 'LIVE' },
  { area: 'Continuous Payment Runs', status: 'PARTIAL' },
  { area: 'Purchase Order Monitoring', status: 'ROADMAP' },
  { area: 'Goods Receipt Monitoring', status: 'ROADMAP' },
  { area: 'Predictive Anomaly Detection', status: 'PARTIAL' },
  { area: 'Manual Journal Entry Monitoring', status: 'ROADMAP' },
  { area: 'Calibration OEM-Frequency Control', status: 'PARTIAL' },
];
const COV_COLOR: Record<string, string> = { LIVE: '#22c55e', PARTIAL: '#eab308', ROADMAP: '#64748b' };

export default function ContinuousMonitoringPage() {
  const router = useRouter();
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const res = await fetch('/api/risk-manager/continuous-monitoring');
    if (res.ok) setData(await res.json());
    setLoading(false);
  };
  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t); }, []);

  const card: React.CSSProperties = { background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px' };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-primary)' }}>
      <Sidebar role="risk-manager" />
      <main style={{ flex: 1, padding: '28px 32px', overflowY: 'auto' }}>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', marginBottom: '22px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
              <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'linear-gradient(135deg, #0C8C87 0%, #4338CA 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Activity size={18} color="#fff" />
              </div>
              <h1 style={{ fontSize: '22px', fontWeight: 700, color: 'var(--text-primary)' }}>Continuous Control Monitoring</h1>
            </div>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginLeft: '46px' }}>
              Real-time key risk indicators across the procure-to-pay lifecycle · Lucky Motor Corporation
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', padding: '7px 12px', borderRadius: '999px', background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.3)' }}>
            <Radio size={13} color="#22c55e" style={{ animation: 'pulse 2s infinite' }} />
            <span style={{ fontSize: '11px', fontWeight: 700, color: '#22c55e' }}>LIVE · auto-refresh 20s</span>
          </div>
        </div>

        {loading && !data ? (
          <div style={{ textAlign: 'center', padding: '80px', color: 'var(--text-muted)' }}>
            <Loader2 size={28} style={{ animation: 'spin 1s linear infinite' }} />
          </div>
        ) : data && (
          <>
            {/* Headline stat cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', marginBottom: '22px' }}>
              {[
                { label: 'Open Risk Alerts', value: String(data.headline.totalOpen), icon: AlertTriangle, color: '#f97316' },
                { label: 'Critical Alerts', value: String(data.headline.criticalOpen), icon: ShieldAlert, color: '#ef4444' },
                { label: 'Flagged Payment Value', value: AED(data.headline.flaggedExposure), icon: DollarSign, color: '#8b5cf6' },
                { label: 'Vendors Under Review', value: `${data.headline.vendorsUnderReview} / ${data.headline.totalVendors}`, icon: Building2, color: '#0C8C87' },
              ].map(({ label, value, icon: Icon, color }) => (
                <div key={label} style={{ ...card, padding: '16px 18px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700 }}>{label}</span>
                    <div style={{ width: '30px', height: '30px', borderRadius: '8px', background: `${color}18`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Icon size={15} color={color} />
                    </div>
                  </div>
                  <div style={{ fontSize: '24px', fontWeight: 700, color: 'var(--text-primary)' }}>{value}</div>
                </div>
              ))}
            </div>

            {/* Value at Risk — segmented exposure breakdown */}
            {data.exposure.total > 0 && (
              <div style={{ ...card, padding: '18px 20px', marginBottom: '22px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
                  <div>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '6px' }}>
                      Value at Risk · flagged payments under review
                    </div>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px' }}>
                      <span style={{ fontSize: '28px', fontWeight: 800, color: 'var(--text-primary)' }}>{AED(data.exposure.total)}</span>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                        {data.exposure.pct}% of {AED(data.exposure.totalPaymentsValue)} payments monitored
                      </span>
                    </div>
                  </div>
                </div>
                {/* Segmented bar */}
                <div style={{ display: 'flex', height: '18px', borderRadius: '6px', overflow: 'hidden', gap: '2px', background: 'var(--bg-primary)' }}>
                  {data.exposure.segments.map((s) => (
                    <div key={s.label} title={`${s.label}: ${AED(s.value)}`}
                      style={{ width: `${(s.value / data.exposure.total) * 100}%`, background: s.color, minWidth: '3px' }} />
                  ))}
                </div>
                {/* Legend */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', marginTop: '14px' }}>
                  {data.exposure.segments.map((s) => (
                    <div key={s.label} style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                      <span style={{ width: '10px', height: '10px', borderRadius: '3px', background: s.color, flexShrink: 0 }} />
                      <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>{s.label}</span>
                      <span style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--text-primary)' }}>{AED(s.value)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* KRI tile grid */}
            <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '12px' }}>
              Key Risk Indicators
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '14px', marginBottom: '26px' }}>
              {data.kris.map((k) => {
                const color = SEV[k.severity] ?? '#64748b';
                const lit = k.value > 0 && k.severity !== 'OK';
                return (
                  <div key={k.key} onClick={() => router.push(k.drill)}
                    style={{ ...card, padding: '16px', cursor: 'pointer', borderLeft: `3px solid ${lit ? color : 'var(--border-color)'}`, transition: 'transform 0.12s, border-color 0.12s' }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLDivElement).style.transform = 'translateY(-2px)'; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLDivElement).style.transform = 'translateY(0)'; }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                      <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', lineHeight: 1.3 }}>{k.label}</div>
                      <ArrowUpRight size={14} color="var(--text-muted)" style={{ flexShrink: 0 }} />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '10px' }}>
                      <span style={{ fontSize: '30px', fontWeight: 800, color: lit ? color : 'var(--text-primary)', lineHeight: 1 }}>{k.value}</span>
                      {lit
                        ? <span style={{ fontSize: '10px', fontWeight: 700, color, background: `${color}18`, padding: '2px 7px', borderRadius: '8px' }}>{k.severity}</span>
                        : <span style={{ fontSize: '10px', fontWeight: 700, color: '#22c55e', background: 'rgba(34,197,94,0.12)', padding: '2px 7px', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '3px' }}><CheckCircle2 size={10} /> CLEAR</span>}
                    </div>
                    <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '8px' }}>{k.sub}</div>
                    <div style={{ fontSize: '9px', color: 'var(--text-muted)', marginTop: '6px', textTransform: 'uppercase', letterSpacing: '0.05em', opacity: 0.7 }}>{k.area}</div>
                  </div>
                );
              })}
            </div>

            {/* Two-column: feed + side panels */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: '20px', alignItems: 'start' }}>

              {/* Live alert feed */}
              <div style={{ ...card, overflow: 'hidden' }}>
                <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Clock size={14} color="var(--text-muted)" />
                  <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>Live Alert Feed</span>
                </div>
                {data.feed.length === 0 ? (
                  <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>No alerts.</div>
                ) : data.feed.map((f) => {
                  const color = SEV[f.severity] ?? '#64748b';
                  const href = f.entityType === 'VENDOR' ? '/risk-manager/vendor-monitoring' : '/risk-manager/monitoring';
                  return (
                    <div key={f.alertId} onClick={() => router.push(href)}
                      style={{ padding: '12px 18px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}
                      onMouseEnter={(e) => { (e.currentTarget as HTMLDivElement).style.background = 'var(--bg-card-hover)'; }}
                      onMouseLeave={(e) => { (e.currentTarget as HTMLDivElement).style.background = 'transparent'; }}>
                      <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: color, flexShrink: 0 }} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.title}</div>
                        <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '2px' }}>
                          {f.alertId} · {f.entityType} · {f.type.replace(/_/g, ' ').toLowerCase()}
                        </div>
                      </div>
                      <span style={{ fontSize: '9px', fontWeight: 700, color, background: `${color}18`, padding: '2px 7px', borderRadius: '8px', flexShrink: 0 }}>{f.severity}</span>
                      <span style={{ fontSize: '9px', fontWeight: 700, color: f.status === 'OPEN' ? '#f97316' : 'var(--text-muted)', flexShrink: 0 }}>{f.status}</span>
                    </div>
                  );
                })}
              </div>

              {/* Side column */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

                {/* Severity breakdown */}
                <div style={{ ...card, padding: '16px 18px' }}>
                  <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '14px' }}>Open Alerts by Severity</div>
                  {(() => {
                    const max = Math.max(1, ...data.sevBreakdown.map((s) => s.count));
                    return data.sevBreakdown.map((s) => (
                      <div key={s.severity} style={{ marginBottom: '10px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginBottom: '4px' }}>
                          <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>{s.severity}</span>
                          <span style={{ color: 'var(--text-muted)' }}>{s.count}</span>
                        </div>
                        <div style={{ height: '6px', borderRadius: '4px', background: 'var(--bg-primary)', overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${(s.count / max) * 100}%`, background: SEV[s.severity], borderRadius: '4px', transition: 'width 0.4s' }} />
                        </div>
                      </div>
                    ));
                  })()}
                </div>

                {/* Coverage map */}
                <div style={{ ...card, padding: '16px 18px' }}>
                  <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '14px' }}>Monitoring Coverage</div>
                  {COVERAGE.map((c) => (
                    <div key={c.area} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--border-color)' }}>
                      <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>{c.area}</span>
                      <span style={{ fontSize: '9px', fontWeight: 700, color: COV_COLOR[c.status], background: `${COV_COLOR[c.status]}18`, padding: '2px 7px', borderRadius: '8px', flexShrink: 0 }}>{c.status}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
      </main>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } } @keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.35; } }`}</style>
    </div>
  );
}
