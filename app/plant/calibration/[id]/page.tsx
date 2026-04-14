'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import { ArrowLeft, Wrench, Upload, CheckCircle, XCircle, Clock, AlertTriangle, Plus } from 'lucide-react';

interface CalibrationRecord {
  id: string;
  recordId: string;
  calibrationDate: string;
  dueDate: string;
  performedBy: string;
  certificateNumber?: string;
  result: 'PASS' | 'FAIL' | 'PENDING';
  remarks?: string;
  evidenceFileName?: string;
  createdBy: { name: string };
  createdAt: string;
}

interface CalibrationAlert {
  id: string;
  alertId: string;
  alertType: string;
  severity: string;
  status: string;
  message: string;
  daysOverdue?: number;
  createdAt: string;
}

interface EquipmentDetail {
  id: string;
  equipmentCode: string;
  name: string;
  location: string;
  department: string;
  category: string;
  manufacturer?: string;
  model?: string;
  serialNumber?: string;
  calibrationFrequencyDays: number;
  oemStandard?: string;
  lastCalibrationDate?: string;
  nextCalibrationDueDate?: string;
  calibrationStatus: string;
  daysUntilDue?: number;
  responsibleUser?: { name: string; department: string } | null;
  calibrationRecords: CalibrationRecord[];
  calibrationAlerts: CalibrationAlert[];
}

const RESULT_STYLE = {
  PASS:    { color: '#22c55e', bg: 'rgba(34,197,94,0.12)',   label: 'Pass'    },
  FAIL:    { color: '#ef4444', bg: 'rgba(239,68,68,0.12)',   label: 'Fail'    },
  PENDING: { color: '#eab308', bg: 'rgba(234,179,8,0.12)',   label: 'Pending' },
};

const STATUS_COLOR: Record<string, string> = {
  OVERDUE:          '#ef4444',
  DUE_SOON:         '#eab308',
  COMPLIANT:        '#22c55e',
  NEVER_CALIBRATED: '#f97316',
  NOT_REQUIRED:     '#64748b',
};

const ALERT_SEVERITY_COLOR: Record<string, string> = {
  CRITICAL: '#ef4444', HIGH: '#f97316', MEDIUM: '#eab308', LOW: '#22c55e',
};

interface RecordForm {
  calibrationDate: string; performedBy: string; certificateNumber: string;
  result: string; remarks: string;
}

export default function CalibrationDetailPage() {
  const params  = useParams();
  const router  = useRouter();
  const code    = params.id as string;

  const [equip, setEquip]       = useState<EquipmentDetail | null>(null);
  const [loading, setLoading]   = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm]         = useState<RecordForm>({ calibrationDate: new Date().toISOString().split('T')[0], performedBy: '', certificateNumber: '', result: 'PASS', remarks: '' });
  const [certFile, setCertFile] = useState<File | null>(null);
  const [saving, setSaving]     = useState(false);
  const [msg, setMsg]           = useState('');
  const fileRef                 = useRef<HTMLInputElement>(null);
  const [currentUser, setCurrentUser] = useState<{ id: string } | null>(null);
  const [boUsers, setBoUsers]         = useState<{ id: string; name: string; department: string }[]>([]);
  const [reassigning, setReassigning] = useState(false);
  const [newResponsibleId, setNewResponsibleId] = useState('');

  const fetchEquip = useCallback(async () => {
    setLoading(true);
    const res = await fetch(`/api/calibration/equipment?code=${code}`);
    if (res.ok) setEquip(await res.json());
    setLoading(false);
  }, [code]);

  useEffect(() => {
    fetchEquip();
    fetch('/api/users?email=ahmed.rashid@bloomholding.com').then(r => r.json()).then(u => { if (u?.id) setCurrentUser(u); });
    fetch('/api/users?role=BUSINESS_OWNER').then(r => r.json()).then(d => { if (Array.isArray(d)) setBoUsers(d); });
  }, [fetchEquip]);

  const handleRecordSubmit = async () => {
    if (!equip || !currentUser || !form.performedBy) return;
    setSaving(true);
    setMsg('');

    let evidenceFile: string | undefined;
    let evidenceFileName: string | undefined;

    if (certFile) {
      evidenceFileName = certFile.name;
      evidenceFile = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target?.result as string);
        reader.readAsDataURL(certFile);
      });
    }

    const res = await fetch('/api/calibration/records', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        equipmentId:      equip.id,
        calibrationDate:  form.calibrationDate,
        performedBy:      form.performedBy,
        certificateNumber: form.certificateNumber || null,
        result:           form.result,
        remarks:          form.remarks || null,
        evidenceFile,
        evidenceFileName,
        createdById: currentUser.id,
      }),
    });

    if (res.ok) {
      const rec = await res.json();
      setMsg(`Calibration record ${rec.recordId} saved`);
      setShowForm(false);
      setForm({ calibrationDate: new Date().toISOString().split('T')[0], performedBy: '', certificateNumber: '', result: 'PASS', remarks: '' });
      setCertFile(null);
      await fetchEquip();
    } else {
      setMsg('Failed to save record');
    }
    setSaving(false);
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-primary)' }}>
        <Sidebar role="risk-manager" />
        <main style={{ flex: 1, padding: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ color: 'var(--text-muted)', fontSize: '14px' }}>Loading equipment…</span>
        </main>
      </div>
    );
  }

  if (!equip) return null;

  const statusColor = STATUS_COLOR[equip.calibrationStatus] || '#64748b';

  const handleReassign = async () => {
    if (!newResponsibleId) return;
    const res = await fetch('/api/calibration/equipment', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ equipmentCode: equip.equipmentCode, responsibleUserId: newResponsibleId }),
    });
    if (res.ok) {
      setReassigning(false);
      setNewResponsibleId('');
      await fetchEquip();
    }
  };
  const daysAbs     = equip.daysUntilDue != null ? Math.abs(equip.daysUntilDue) : null;

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-primary)' }}>
      <Sidebar role="risk-manager" />
      <main style={{ flex: 1, padding: '28px 32px', overflowY: 'auto', maxWidth: '1000px' }}>

        <button onClick={() => router.back()} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '13px', cursor: 'pointer', marginBottom: '20px', padding: 0 }}>
          <ArrowLeft size={14} /> Back to Calibration
        </button>

        {/* Equipment Header */}
        <div style={{ background: 'var(--bg-secondary)', border: `1px solid ${statusColor}40`, borderRadius: '14px', padding: '22px 24px', marginBottom: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '16px' }}>
            <div style={{ display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
              <div style={{ width: '50px', height: '50px', borderRadius: '12px', background: `${statusColor}18`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Wrench size={24} color={statusColor} />
              </div>
              <div>
                <div style={{ fontSize: '11px', fontFamily: 'monospace', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '4px' }}>{equip.equipmentCode}</div>
                <h2 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '6px' }}>{equip.name}</h2>
                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{equip.location}</span>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>·</span>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{equip.department}</span>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>·</span>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{equip.category}</span>
                  {equip.oemStandard && <><span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>·</span><span style={{ fontSize: '12px', color: '#4ab0de' }}>{equip.oemStandard}</span></>}
                </div>
              </div>
            </div>
            <div style={{ textAlign: 'right', flexShrink: 0 }}>
              <div style={{ padding: '6px 14px', borderRadius: '20px', background: `${statusColor}18`, color: statusColor, fontSize: '12px', fontWeight: 700, marginBottom: '6px' }}>
                {equip.calibrationStatus.replace('_', ' ')}
              </div>
              {equip.daysUntilDue != null && (
                <div style={{ fontSize: '13px', fontWeight: 700, color: statusColor }}>
                  {equip.daysUntilDue < 0
                    ? `${daysAbs} day${daysAbs !== 1 ? 's' : ''} overdue`
                    : equip.daysUntilDue === 0
                    ? 'Due today'
                    : `Due in ${equip.daysUntilDue} day${equip.daysUntilDue !== 1 ? 's' : ''}`}
                </div>
              )}
            </div>
          </div>

          {/* Equipment meta */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px', marginTop: '18px', paddingTop: '16px', borderTop: '1px solid var(--border-color)' }}>
            {[
              { label: 'Frequency', value: `Every ${equip.calibrationFrequencyDays} days` },
              { label: 'Last Calibrated', value: equip.lastCalibrationDate ? new Date(equip.lastCalibrationDate).toLocaleDateString() : 'Never' },
              { label: 'Next Due', value: equip.nextCalibrationDueDate ? new Date(equip.nextCalibrationDueDate).toLocaleDateString() : 'Not set' },
            ].map(({ label, value }) => (
              <div key={label}>
                <div style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '3px' }}>{label}</div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>{value}</div>
              </div>
            ))}
            {/* Responsible user — editable */}
            <div>
              <div style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '3px' }}>Responsible</div>
              {reassigning ? (
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                  <select
                    value={newResponsibleId}
                    onChange={e => setNewResponsibleId(e.target.value)}
                    style={{ flex: 1, padding: '4px 8px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '12px', outline: 'none' }}
                  >
                    <option value="">— Select user —</option>
                    {boUsers.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                  </select>
                  <button onClick={handleReassign} style={{ padding: '4px 8px', borderRadius: '5px', border: 'none', background: '#4ab0de', color: '#fff', fontSize: '11px', cursor: 'pointer' }}>Save</button>
                  <button onClick={() => { setReassigning(false); setNewResponsibleId(''); }} style={{ padding: '4px 6px', borderRadius: '5px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-muted)', fontSize: '11px', cursor: 'pointer' }}>✕</button>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '13px', fontWeight: 600, color: equip.responsibleUser ? 'var(--text-primary)' : 'var(--text-muted)', fontStyle: equip.responsibleUser ? 'normal' : 'italic' }}>
                    {equip.responsibleUser?.name || 'Unassigned'}
                  </span>
                  <button
                    onClick={() => { setReassigning(true); setNewResponsibleId(equip.responsibleUser ? '' : ''); }}
                    style={{ fontSize: '10px', color: '#4ab0de', background: 'none', border: 'none', cursor: 'pointer', padding: 0, textDecoration: 'underline' }}
                  >
                    {equip.responsibleUser ? 'Reassign' : 'Assign'}
                  </button>
                </div>
              )}
            </div>
          </div>
          {equip.manufacturer && (
            <div style={{ marginTop: '10px', fontSize: '12px', color: 'var(--text-muted)' }}>
              {equip.manufacturer}{equip.model ? ` · ${equip.model}` : ''}{equip.serialNumber ? ` · S/N: ${equip.serialNumber}` : ''}
            </div>
          )}
        </div>

        {/* Active Alerts */}
        {equip.calibrationAlerts.length > 0 && (
          <div style={{ marginBottom: '20px' }}>
            {equip.calibrationAlerts.map((a) => (
              <div key={a.id} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', padding: '12px 16px', background: `${ALERT_SEVERITY_COLOR[a.severity]}08`, border: `1px solid ${ALERT_SEVERITY_COLOR[a.severity]}25`, borderRadius: '10px', marginBottom: '8px' }}>
                <AlertTriangle size={15} color={ALERT_SEVERITY_COLOR[a.severity]} style={{ marginTop: '1px', flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '12px', fontWeight: 600, color: ALERT_SEVERITY_COLOR[a.severity], marginBottom: '2px' }}>{a.alertType.replace('_', ' ')}</div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{a.message}</div>
                </div>
                <span style={{ fontSize: '10px', fontWeight: 700, padding: '2px 7px', borderRadius: '10px', background: `${ALERT_SEVERITY_COLOR[a.severity]}15`, color: ALERT_SEVERITY_COLOR[a.severity], flexShrink: 0 }}>
                  {a.severity}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Add Record Button + Form */}
        <div style={{ marginBottom: '20px' }}>
          {!showForm ? (
            <button
              onClick={() => setShowForm(true)}
              style={{ display: 'flex', alignItems: 'center', gap: '7px', padding: '10px 18px', borderRadius: '9px', border: 'none', background: 'linear-gradient(135deg, #4ab0de, #8b5cf6)', color: '#fff', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}
            >
              <Plus size={15} /> Record New Calibration
            </button>
          ) : (
            <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '20px' }}>
              <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '16px' }}>Record Calibration</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                <div>
                  <label style={labelStyle}>Calibration Date *</label>
                  <input type="date" value={form.calibrationDate} onChange={e => setForm(p => ({...p, calibrationDate: e.target.value}))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Performed By *</label>
                  <input placeholder="Technician / vendor name" value={form.performedBy} onChange={e => setForm(p => ({...p, performedBy: e.target.value}))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Certificate Number</label>
                  <input placeholder="e.g. CERT-2024-001" value={form.certificateNumber} onChange={e => setForm(p => ({...p, certificateNumber: e.target.value}))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Result *</label>
                  <select value={form.result} onChange={e => setForm(p => ({...p, result: e.target.value}))} style={inputStyle}>
                    <option value="PASS">Pass</option>
                    <option value="FAIL">Fail</option>
                    <option value="PENDING">Pending</option>
                  </select>
                </div>
                <div style={{ gridColumn: 'span 2' }}>
                  <label style={labelStyle}>Remarks</label>
                  <input placeholder="Optional notes about the calibration" value={form.remarks} onChange={e => setForm(p => ({...p, remarks: e.target.value}))} style={inputStyle} />
                </div>
              </div>

              {/* File upload */}
              <div style={{ marginBottom: '14px' }}>
                <label style={labelStyle}>Calibration Certificate (PDF/Image)</label>
                <div
                  onClick={() => fileRef.current?.click()}
                  style={{ border: '2px dashed var(--border-color)', borderRadius: '8px', padding: '14px', textAlign: 'center', cursor: 'pointer', background: 'var(--bg-primary)' }}
                >
                  <Upload size={18} color="var(--text-muted)" style={{ margin: '0 auto 6px', display: 'block' }} />
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    {certFile ? certFile.name : 'Click to upload certificate'}
                  </div>
                </div>
                <input ref={fileRef} type="file" accept=".pdf,image/*" style={{ display: 'none' }} onChange={e => setCertFile(e.target.files?.[0] || null)} />
              </div>

              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <button onClick={handleRecordSubmit} disabled={saving || !form.performedBy} style={{ padding: '9px 20px', borderRadius: '8px', border: 'none', background: 'linear-gradient(135deg, #4ab0de, #8b5cf6)', color: '#fff', fontSize: '13px', fontWeight: 600, cursor: 'pointer', opacity: saving || !form.performedBy ? 0.6 : 1 }}>
                  {saving ? 'Saving…' : 'Save Record'}
                </button>
                <button onClick={() => { setShowForm(false); setMsg(''); }} style={{ padding: '9px 14px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-muted)', fontSize: '13px', cursor: 'pointer' }}>
                  Cancel
                </button>
                {msg && <span style={{ fontSize: '12px', color: msg.startsWith('✓') ? '#22c55e' : '#ef4444', marginLeft: '8px' }}>{msg}</span>}
              </div>
            </div>
          )}
          {msg && !showForm && <div style={{ marginTop: '10px', fontSize: '13px', color: '#22c55e' }}>{msg}</div>}
        </div>

        {/* Calibration History */}
        <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', overflow: 'hidden' }}>
          <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>Calibration History</span>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{equip.calibrationRecords.length} record{equip.calibrationRecords.length !== 1 ? 's' : ''}</span>
          </div>

          {equip.calibrationRecords.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center' }}>
              <Clock size={32} color="var(--text-muted)" style={{ margin: '0 auto 10px', display: 'block' }} />
              <div style={{ fontSize: '14px', color: 'var(--text-muted)' }}>No calibration records yet. Record the first calibration above.</div>
            </div>
          ) : (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '90px 120px 120px 1fr 100px 100px', padding: '8px 20px', fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', borderBottom: '1px solid var(--border-color)' }}>
                <span>Record ID</span><span>Cal. Date</span><span>Next Due</span><span>Performed By</span><span>Result</span><span>Certificate</span>
              </div>
              {equip.calibrationRecords.map((rec) => {
                const rs = RESULT_STYLE[rec.result] || RESULT_STYLE.PENDING;
                return (
                  <div key={rec.id} style={{ display: 'grid', gridTemplateColumns: '90px 120px 120px 1fr 100px 100px', padding: '13px 20px', borderBottom: '1px solid var(--border-color)', alignItems: 'center' }}>
                    <span style={{ fontSize: '11px', fontFamily: 'monospace', fontWeight: 700, color: 'var(--text-muted)' }}>{rec.recordId}</span>
                    <span style={{ fontSize: '12px', color: 'var(--text-primary)' }}>{new Date(rec.calibrationDate).toLocaleDateString()}</span>
                    <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{new Date(rec.dueDate).toLocaleDateString()}</span>
                    <div>
                      <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}>{rec.performedBy}</div>
                      {rec.remarks && <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{rec.remarks}</div>}
                    </div>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 9px', borderRadius: '12px', fontSize: '11px', fontWeight: 700, background: rs.bg, color: rs.color }}>
                      {rec.result === 'PASS'    && <CheckCircle size={10} />}
                      {rec.result === 'FAIL'    && <XCircle size={10} />}
                      {rec.result === 'PENDING' && <Clock size={10} />}
                      {rs.label}
                    </span>
                    <div>
                      {rec.certificateNumber
                        ? <span style={{ fontSize: '11px', color: '#4ab0de' }}>{rec.certificateNumber}</span>
                        : <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>—</span>}
                      {rec.evidenceFileName && (
                        <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '2px' }}>
                          📎 {rec.evidenceFileName}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>

      </main>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  padding: '8px 12px', borderRadius: '7px', border: '1px solid var(--border-color)',
  background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '13px',
  outline: 'none', width: '100%',
};
const labelStyle: React.CSSProperties = {
  fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '5px',
};
