'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import Sidebar from '@/components/Sidebar';
import { Wrench, AlertTriangle, CheckCircle, Clock, ChevronRight, Info } from 'lucide-react';

interface Equipment {
  id: string;
  equipmentCode: string;
  name: string;
  location: string;
  department: string;
  category: string;
  calibrationFrequencyDays: number;
  lastCalibrationDate: string | null;
  nextCalibrationDueDate: string | null;
  calibrationStatus: string;
  oemStandard?: string;
  calibrationAlerts: { id: string; severity: string; alertType: string; message: string }[];
  _count: { calibrationRecords: number };
}

interface CalibrationAlert {
  id: string;
  alertId: string;
  alertType: string;
  severity: string;
  message: string;
  equipment: { equipmentCode: string; name: string; department: string; location: string };
}

interface Stats {
  total: number;
  overdue: number;
  dueSoon: number;
  compliant: number;
  neverCalibrated: number;
  openAlerts: number;
}

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  OVERDUE:          { label: 'Overdue',          color: '#ef4444', bg: 'rgba(239,68,68,0.12)'  },
  DUE_SOON:         { label: 'Due This Week',     color: '#eab308', bg: 'rgba(234,179,8,0.12)'  },
  COMPLIANT:        { label: 'Compliant',         color: '#22c55e', bg: 'rgba(34,197,94,0.12)'  },
  NEVER_CALIBRATED: { label: 'Initial Due',       color: '#f97316', bg: 'rgba(249,115,22,0.12)' },
  NOT_REQUIRED:     { label: 'Not Required',      color: '#64748b', bg: 'rgba(100,116,139,0.1)' },
};

const SEVERITY_COLOR: Record<string, string> = {
  CRITICAL: '#ef4444', HIGH: '#f97316', MEDIUM: '#eab308', LOW: '#22c55e',
};

export default function BOCalibrationPage() {
  const [equipment, setEquipment]     = useState<Equipment[]>([]);
  const [alerts, setAlerts]           = useState<CalibrationAlert[]>([]);
  const [stats, setStats]             = useState<Stats | null>(null);
  const [loading, setLoading]         = useState(true);
  const [userId, setUserId]           = useState<string | null>(null);
  const [userName, setUserName]       = useState('');

  // Load user then equipment
  useEffect(() => {
    fetch('/api/users?email=sarah.lee@bloomholding.com')
      .then(r => r.json())
      .then(u => {
        if (u?.id) {
          setUserId(u.id);
          setUserName(u.name);
        }
      });
  }, []);

  const fetchCalibration = useCallback(async (uid: string) => {
    setLoading(true);
    const res = await fetch(`/api/business-owner/calibration?userId=${uid}`);
    if (res.ok) {
      const data = await res.json();
      setEquipment(data.equipment || []);
      setAlerts(data.assignedAlerts || []);
      setStats(data.stats);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (userId) fetchCalibration(userId);
  }, [userId, fetchCalibration]);

  const daysLabel = (e: Equipment) => {
    if (!e.nextCalibrationDueDate) return null;
    const diff = Math.ceil((new Date(e.nextCalibrationDueDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    if (diff < 0)  return `${Math.abs(diff)}d overdue`;
    if (diff === 0) return 'Due today';
    return `Due in ${diff}d`;
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-primary)' }}>
      <Sidebar role="business-owner" />
      <main style={{ flex: 1, padding: '28px 32px', overflowY: 'auto' }}>

        {/* Header */}
        <div style={{ marginBottom: '24px' }}>
          <h1 style={{ fontSize: '22px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px' }}>
            My Calibration Duties
          </h1>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
            Equipment assigned to you for calibration. Record each calibration on time and upload your certificate as proof.
          </p>
        </div>

        {/* What does this mean — info panel */}
        <div style={{ background: 'rgba(74,176,222,0.05)', border: '1px solid rgba(74,176,222,0.18)', borderRadius: '10px', padding: '13px 16px', marginBottom: '22px', display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
          <Info size={15} color="#4ab0de" style={{ marginTop: '1px', flexShrink: 0 }} />
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            <strong style={{ color: 'var(--text-primary)' }}>Your responsibility:</strong> Each piece of equipment below must be calibrated at its stated frequency. When calibration is done, click the equipment, fill in the form, and upload the calibration certificate from the service provider. Overdue items affect the company&apos;s ISO compliance score.
          </div>
        </div>

        {/* Stats */}
        {stats && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '14px', marginBottom: '24px' }}>
            {[
              { label: 'Assigned to Me',  value: stats.total,       color: '#4ab0de', icon: Wrench        },
              { label: 'Overdue',          value: stats.overdue,     color: '#ef4444', icon: AlertTriangle },
              { label: 'Due This Week',    value: stats.dueSoon,     color: '#eab308', icon: Clock         },
              { label: 'Compliant',        value: stats.compliant,   color: '#22c55e', icon: CheckCircle   },
            ].map(({ label, value, color, icon: Icon }) => (
              <div key={label} style={{ background: 'var(--bg-secondary)', border: `1px solid ${value > 0 && color !== '#22c55e' && color !== '#4ab0de' ? color + '30' : 'var(--border-color)'}`, borderRadius: '12px', padding: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '38px', height: '38px', borderRadius: '9px', background: `${color}18`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon size={18} color={color} />
                </div>
                <div>
                  <div style={{ fontSize: '24px', fontWeight: 700, color: value > 0 && (label === 'Overdue' || label === 'Due This Week') ? color : 'var(--text-primary)' }}>{value}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{label}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Active alerts assigned to me */}
        {alerts.length > 0 && (
          <div style={{ marginBottom: '20px' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '10px' }}>
              Action Required
            </div>
            {alerts.map((a) => (
              <Link key={a.id} href={`/business-owner/calibration/${a.equipment.equipmentCode}`} style={{ textDecoration: 'none' }}>
                <div
                  style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 16px', background: `${SEVERITY_COLOR[a.severity]}08`, border: `1px solid ${SEVERITY_COLOR[a.severity]}25`, borderRadius: '10px', marginBottom: '6px', cursor: 'pointer' }}
                  onMouseEnter={e => (e.currentTarget.style.background = `${SEVERITY_COLOR[a.severity]}12`)}
                  onMouseLeave={e => (e.currentTarget.style.background = `${SEVERITY_COLOR[a.severity]}08`)}
                >
                  <AlertTriangle size={15} color={SEVERITY_COLOR[a.severity]} style={{ flexShrink: 0 }} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '12px', fontWeight: 600, color: SEVERITY_COLOR[a.severity] }}>
                      {a.equipment.name} ({a.equipment.equipmentCode}) — {a.alertType.replace(/_/g, ' ')}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{a.message}</div>
                  </div>
                  <span style={{ fontSize: '10px', fontWeight: 700, padding: '2px 7px', borderRadius: '10px', background: `${SEVERITY_COLOR[a.severity]}18`, color: SEVERITY_COLOR[a.severity], flexShrink: 0 }}>
                    {a.severity}
                  </span>
                  <ChevronRight size={14} color="var(--text-muted)" />
                </div>
              </Link>
            ))}
          </div>
        )}

        {/* Equipment list */}
        <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', overflow: 'hidden' }}>
          <div style={{ padding: '13px 20px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>My Equipment</span>
            {userName && <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Assigned to {userName}</span>}
          </div>

          {loading ? (
            <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '14px' }}>Loading…</div>
          ) : equipment.length === 0 ? (
            <div style={{ padding: '60px 40px', textAlign: 'center' }}>
              <Wrench size={36} color="var(--text-muted)" style={{ margin: '0 auto 12px', display: 'block' }} />
              <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>No equipment assigned</div>
              <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                Equipment will appear here once your Risk Manager assigns you as the responsible person. Contact your Risk Manager if you believe you should have equipment listed here.
              </div>
            </div>
          ) : (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '90px 1fr 120px 130px 110px 100px 36px', padding: '8px 20px', fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', borderBottom: '1px solid var(--border-color)' }}>
                <span>Code</span><span>Equipment</span><span>Status</span><span>Next Due</span><span>Frequency</span><span>Records</span><span />
              </div>
              {equipment.map((e) => {
                const cfg = STATUS_CONFIG[e.calibrationStatus] || STATUS_CONFIG.NOT_REQUIRED;
                const dl  = daysLabel(e);
                const hasAlert = e.calibrationAlerts.length > 0;
                return (
                  <Link key={e.id} href={`/business-owner/calibration/${e.equipmentCode}`} style={{ textDecoration: 'none' }}>
                    <div
                      style={{ display: 'grid', gridTemplateColumns: '90px 1fr 120px 130px 110px 100px 36px', padding: '14px 20px', borderBottom: '1px solid var(--border-color)', alignItems: 'center', cursor: 'pointer', borderLeft: hasAlert ? `3px solid ${cfg.color}` : '3px solid transparent' }}
                      onMouseEnter={ev => (ev.currentTarget.style.background = 'rgba(74,176,222,0.04)')}
                      onMouseLeave={ev => (ev.currentTarget.style.background = 'transparent')}
                    >
                      <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', fontFamily: 'monospace' }}>{e.equipmentCode}</span>
                      <div>
                        <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '2px' }}>{e.name}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{e.location} · {e.category}</div>
                        {e.oemStandard && <div style={{ fontSize: '10px', color: '#4ab0de', marginTop: '1px' }}>{e.oemStandard}</div>}
                      </div>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 9px', borderRadius: '12px', fontSize: '11px', fontWeight: 600, background: cfg.bg, color: cfg.color }}>
                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: cfg.color, display: 'inline-block' }} />
                        {cfg.label}
                      </span>
                      <div>
                        {e.nextCalibrationDueDate ? (
                          <>
                            <div style={{ fontSize: '12px', color: 'var(--text-primary)' }}>{new Date(e.nextCalibrationDueDate).toLocaleDateString()}</div>
                            {dl && <div style={{ fontSize: '10px', color: cfg.color, fontWeight: 600 }}>{dl}</div>}
                          </>
                        ) : (
                          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Not calibrated</span>
                        )}
                      </div>
                      <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                        Every {e.calibrationFrequencyDays}d
                      </span>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                        {e._count.calibrationRecords} record{e._count.calibrationRecords !== 1 ? 's' : ''}
                      </span>
                      <ChevronRight size={14} color="var(--text-muted)" />
                    </div>
                  </Link>
                );
              })}
            </>
          )}
        </div>

      </main>
    </div>
  );
}
