'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import { ArrowLeft, Wrench, Upload, CheckCircle, XCircle, Clock, AlertTriangle, Plus, Info } from 'lucide-react';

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
  message: string;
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
  calibrationFrequencyDays: number | null;
  isNonTemporal: boolean;
  cyclesBeforeCalibration: number | null;
  conditionTrigger: string | null;
  recalibrationPrice: number | null;
  oemStandard?: string;
  lastCalibrationDate?: string;
  nextCalibrationDueDate?: string;
  calibrationStatus: string;
  daysUntilDue?: number;
  responsibleUser?: { name: string; department: string } | null;
  vendor?: { vendorCode: string; name: string } | null;
  calibrationRecords: CalibrationRecord[];
  calibrationAlerts: CalibrationAlert[];
}

const RESULT_STYLE = {
  PASS:    { color: '#22c55e', bg: 'rgba(34,197,94,0.12)',  label: 'Pass'    },
  FAIL:    { color: '#ef4444', bg: 'rgba(239,68,68,0.12)',  label: 'Fail'    },
  PENDING: { color: '#eab308', bg: 'rgba(234,179,8,0.12)',  label: 'Pending' },
};

const STATUS_COLOR: Record<string, string> = {
  OVERDUE:          '#ef4444',
  DUE_SOON:         '#eab308',
  COMPLIANT:        '#22c55e',
  NEVER_CALIBRATED: '#f97316',
  NOT_REQUIRED:     '#64748b',
  NON_TEMPORAL:     '#8b5cf6',
};

const ALERT_SEVERITY_COLOR: Record<string, string> = {
  CRITICAL: '#ef4444', HIGH: '#f97316', MEDIUM: '#eab308', LOW: '#22c55e',
};

export default function BOCalibrationDetailPage() {
  const params = useParams();
  const router = useRouter();
  const code   = params.id as string;

  const [equip, setEquip]       = useState<EquipmentDetail | null>(null);
  const [loading, setLoading]   = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm]         = useState({ calibrationDate: new Date().toISOString().split('T')[0], performedBy: '', certificateNumber: '', result: 'PASS', remarks: '' });
  const [certFile, setCertFile] = useState<File | null>(null);
  const [saving, setSaving]     = useState(false);
  const [msg, setMsg]             = useState('');
  const fileRef                   = useRef<HTMLInputElement>(null);
  const [userId, setUserId]       = useState<string | null>(null);
  const [editingPrice, setEditingPrice] = useState(false);
  const [newPrice, setNewPrice]   = useState('');
  const [priceMsg, setPriceMsg]   = useState('');

  const fetchEquip = useCallback(async () => {
    setLoading(true);
    const res = await fetch(`/api/calibration/equipment?code=${code}`);
    if (res.ok) setEquip(await res.json());
    setLoading(false);
  }, [code]);

  useEffect(() => {
    fetchEquip();
    fetch('/api/users?email=sarah.lee@bloomholding.com').then(r => r.json()).then(u => {
      if (u?.id) setUserId(u.id);
    });
  }, [fetchEquip]);

  const handleRecordSubmit = async () => {
    if (!equip || !userId || !form.performedBy) return;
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
        createdById: userId,
      }),
    });

    if (res.ok) {
      const rec = await res.json();
      setMsg(`✓ Record ${rec.recordId} saved. ${form.result === 'PASS' ? (equip!.isNonTemporal ? 'Calibration logged.' : 'Next due date updated.') : 'A FAIL alert has been raised for review.'}`);
      setShowForm(false);
      setForm({ calibrationDate: new Date().toISOString().split('T')[0], performedBy: '', certificateNumber: '', result: 'PASS', remarks: '' });
      setCertFile(null);
      await fetchEquip();
    } else {
      setMsg('Failed to save. Please try again.');
    }
    setSaving(false);
  };

  const handlePriceUpdate = async () => {
    if (!equip || !userId || newPrice === '') return;
    setPriceMsg('');
    const res = await fetch('/api/calibration/equipment', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ equipmentCode: equip.equipmentCode, recalibrationPrice: parseFloat(newPrice), changedById: userId }),
    });
    if (res.ok) { setPriceMsg('Price updated'); setEditingPrice(false); setNewPrice(''); await fetchEquip(); }
    else { setPriceMsg('Failed to update'); }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-primary)' }}>
        <Sidebar role="business-owner" />
        <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ color: 'var(--text-muted)', fontSize: '14px' }}>Loading…</span>
        </main>
      </div>
    );
  }

  if (!equip) return null;

  const statusColor  = STATUS_COLOR[equip.calibrationStatus] || '#64748b';
  const daysAbs      = equip.daysUntilDue != null ? Math.abs(equip.daysUntilDue) : null;
  const isActionable = equip.calibrationStatus === 'OVERDUE' || equip.calibrationStatus === 'DUE_SOON' || equip.calibrationStatus === 'NEVER_CALIBRATED' || equip.calibrationStatus === 'NON_TEMPORAL';

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-primary)' }}>
      <Sidebar role="business-owner" />
      <main style={{ flex: 1, padding: '28px 32px', overflowY: 'auto', maxWidth: '900px' }}>

        <button onClick={() => router.back()} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '13px', cursor: 'pointer', marginBottom: '20px', padding: 0 }}>
          <ArrowLeft size={14} /> Back to My Calibration Duties
        </button>

        {/* Equipment card */}
        <div style={{ background: 'var(--bg-secondary)', border: `1px solid ${statusColor}40`, borderRadius: '14px', padding: '22px 24px', marginBottom: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '16px' }}>
            <div style={{ display: 'flex', gap: '14px' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: `${statusColor}18`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Wrench size={22} color={statusColor} />
              </div>
              <div>
                <div style={{ fontSize: '11px', fontFamily: 'monospace', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '4px' }}>{equip.equipmentCode}</div>
                <h2 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '5px' }}>{equip.name}</h2>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  {equip.location} · {equip.department} · {equip.category}
                  {equip.oemStandard && <> · <span style={{ color: '#4ab0de' }}>{equip.oemStandard}</span></>}
                </div>
                {equip.manufacturer && (
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '3px' }}>
                    {equip.manufacturer}{equip.model ? ` · ${equip.model}` : ''}{equip.serialNumber ? ` · S/N: ${equip.serialNumber}` : ''}
                  </div>
                )}
              </div>
            </div>
            <div style={{ textAlign: 'right', flexShrink: 0 }}>
              <div style={{ padding: '6px 14px', borderRadius: '20px', background: `${statusColor}18`, color: statusColor, fontSize: '12px', fontWeight: 700, marginBottom: '6px' }}>
                {equip.calibrationStatus.replace(/_/g, ' ')}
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

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '12px', marginTop: '18px', paddingTop: '16px', borderTop: '1px solid var(--border-color)' }}>
            <div>
              <div style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '3px' }}>
                {equip.isNonTemporal ? 'Calibration Type' : 'Frequency'}
              </div>
              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                {equip.isNonTemporal
                  ? (equip.cyclesBeforeCalibration ? `${equip.cyclesBeforeCalibration} cycles` : 'Condition-based')
                  : `Every ${equip.calibrationFrequencyDays} days`}
              </div>
              {equip.conditionTrigger && <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>{equip.conditionTrigger}</div>}
            </div>
            <div>
              <div style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '3px' }}>Last Calibrated</div>
              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>{equip.lastCalibrationDate ? new Date(equip.lastCalibrationDate).toLocaleDateString() : 'Never'}</div>
            </div>
            <div>
              <div style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '3px' }}>Next Due</div>
              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                {equip.isNonTemporal ? 'On-demand' : equip.nextCalibrationDueDate ? new Date(equip.nextCalibrationDueDate).toLocaleDateString() : 'Not set'}
              </div>
            </div>
            <div>
              <div style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '3px' }}>Service Vendor</div>
              {equip.vendor ? (
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>{equip.vendor.name}</div>
              ) : (
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', fontStyle: 'italic' }}>Not set</div>
              )}
            </div>
            <div>
              <div style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '3px' }}>Recalibration Price</div>
              {editingPrice ? (
                <div style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
                  <input type="number" min="0" step="0.01" value={newPrice} onChange={e => setNewPrice(e.target.value)} placeholder="AED" autoFocus
                    style={{ width: '80px', padding: '3px 7px', borderRadius: '5px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '12px', outline: 'none' }} />
                  <button onClick={handlePriceUpdate} style={{ padding: '3px 7px', borderRadius: '5px', border: 'none', background: '#4ab0de', color: '#fff', fontSize: '11px', cursor: 'pointer' }}>Save</button>
                  <button onClick={() => { setEditingPrice(false); setNewPrice(''); setPriceMsg(''); }} style={{ padding: '3px 5px', borderRadius: '5px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-muted)', fontSize: '11px', cursor: 'pointer' }}>✕</button>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: equip.recalibrationPrice != null ? '#22c55e' : 'var(--text-muted)', fontStyle: equip.recalibrationPrice != null ? 'normal' : 'italic' }}>
                    {equip.recalibrationPrice != null ? `AED ${equip.recalibrationPrice.toLocaleString()}` : 'Not set'}
                  </div>
                  <button onClick={() => { setEditingPrice(true); setNewPrice(equip.recalibrationPrice?.toString() || ''); }}
                    style={{ fontSize: '10px', color: '#4ab0de', background: 'none', border: 'none', cursor: 'pointer', padding: 0, textDecoration: 'underline' }}>Edit</button>
                </div>
              )}
              {priceMsg && <div style={{ fontSize: '10px', color: priceMsg === 'Price updated' ? '#22c55e' : '#ef4444', marginTop: '2px' }}>{priceMsg}</div>}
            </div>
          </div>
        </div>

        {/* Active alerts */}
        {equip.calibrationAlerts.length > 0 && (
          <div style={{ marginBottom: '20px' }}>
            {equip.calibrationAlerts.map((a) => (
              <div key={a.id} style={{ display: 'flex', gap: '10px', padding: '12px 16px', background: `${ALERT_SEVERITY_COLOR[a.severity]}08`, border: `1px solid ${ALERT_SEVERITY_COLOR[a.severity]}25`, borderRadius: '10px', marginBottom: '6px' }}>
                <AlertTriangle size={14} color={ALERT_SEVERITY_COLOR[a.severity]} style={{ marginTop: '1px', flexShrink: 0 }} />
                <div>
                  <div style={{ fontSize: '12px', fontWeight: 600, color: ALERT_SEVERITY_COLOR[a.severity] }}>{a.alertType.replace(/_/g, ' ')}</div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{a.message}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Guidance for BO */}
        {isActionable && (
          <div style={{ background: equip.isNonTemporal ? 'rgba(139,92,246,0.05)' : 'rgba(74,176,222,0.05)', border: `1px solid ${equip.isNonTemporal ? 'rgba(139,92,246,0.18)' : 'rgba(74,176,222,0.18)'}`, borderRadius: '10px', padding: '12px 16px', marginBottom: '18px', display: 'flex', gap: '10px' }}>
            <Info size={14} color={equip.isNonTemporal ? '#8b5cf6' : '#4ab0de'} style={{ flexShrink: 0, marginTop: '1px' }} />
            <div style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              {equip.isNonTemporal ? (
                <><strong style={{ color: 'var(--text-primary)' }}>Non-temporal equipment:</strong> Recalibration is triggered by {equip.cyclesBeforeCalibration ? `every ${equip.cyclesBeforeCalibration} cycles of use` : 'specific conditions'}{equip.conditionTrigger ? ` — ${equip.conditionTrigger}` : ''}. When conditions are met, contact your service provider and record the calibration below.</>
              ) : (
                <><strong style={{ color: 'var(--text-primary)' }}>Action required:</strong> Contact your approved calibration service provider, have the equipment calibrated, then come back here to record the result and upload the calibration certificate.</>
              )}
            </div>
          </div>
        )}

        {/* Record form */}
        {!showForm ? (
          <button
            onClick={() => setShowForm(true)}
            style={{ display: 'flex', alignItems: 'center', gap: '7px', padding: '10px 18px', borderRadius: '9px', border: 'none', background: 'linear-gradient(135deg, #4ab0de, #8b5cf6)', color: '#fff', fontSize: '13px', fontWeight: 600, cursor: 'pointer', marginBottom: '20px' }}
          >
            <Plus size={15} /> Record Calibration
          </button>
        ) : (
          <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '20px', marginBottom: '20px' }}>
            <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '16px' }}>Record Calibration</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', marginBottom: '12px' }}>
              <div>
                <label style={labelStyle}>Date Calibrated *</label>
                <input type="date" value={form.calibrationDate} onChange={e => setForm(p => ({...p, calibrationDate: e.target.value}))} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Performed By (service provider) *</label>
                <input placeholder="e.g. Al Ghaith Technical Services" value={form.performedBy} onChange={e => setForm(p => ({...p, performedBy: e.target.value}))} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Certificate Number</label>
                <input placeholder="e.g. CERT-2026-001" value={form.certificateNumber} onChange={e => setForm(p => ({...p, certificateNumber: e.target.value}))} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Result *</label>
                <select value={form.result} onChange={e => setForm(p => ({...p, result: e.target.value}))} style={inputStyle}>
                  <option value="PASS">Pass ✓</option>
                  <option value="FAIL">Fail ✗</option>
                  <option value="PENDING">Pending (awaiting report)</option>
                </select>
              </div>
              <div style={{ gridColumn: 'span 2' }}>
                <label style={labelStyle}>Notes / Remarks</label>
                <input placeholder="Any observations from the calibration" value={form.remarks} onChange={e => setForm(p => ({...p, remarks: e.target.value}))} style={inputStyle} />
              </div>
            </div>

            <div style={{ marginBottom: '14px' }}>
              <label style={labelStyle}>Calibration Certificate (PDF or image) *</label>
              <div
                onClick={() => fileRef.current?.click()}
                style={{ border: `2px dashed ${certFile ? '#22c55e' : 'var(--border-color)'}`, borderRadius: '8px', padding: '16px', textAlign: 'center', cursor: 'pointer', background: 'var(--bg-primary)', transition: 'border-color 0.2s' }}
              >
                <Upload size={18} color={certFile ? '#22c55e' : 'var(--text-muted)'} style={{ margin: '0 auto 6px', display: 'block' }} />
                <div style={{ fontSize: '12px', color: certFile ? '#22c55e' : 'var(--text-muted)', fontWeight: certFile ? 600 : 400 }}>
                  {certFile ? `✓ ${certFile.name}` : 'Click to upload the calibration certificate'}
                </div>
                <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '3px' }}>PDF, JPG, PNG accepted</div>
              </div>
              <input ref={fileRef} type="file" accept=".pdf,image/*,.txt" style={{ display: 'none' }} onChange={e => setCertFile(e.target.files?.[0] || null)} />
            </div>

            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <button
                onClick={handleRecordSubmit}
                disabled={saving || !form.performedBy}
                style={{ padding: '9px 20px', borderRadius: '8px', border: 'none', background: 'linear-gradient(135deg, #4ab0de, #8b5cf6)', color: '#fff', fontSize: '13px', fontWeight: 600, cursor: 'pointer', opacity: saving || !form.performedBy ? 0.6 : 1 }}
              >
                {saving ? 'Saving…' : 'Submit Record'}
              </button>
              <button onClick={() => { setShowForm(false); setMsg(''); }} style={{ padding: '9px 14px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-muted)', fontSize: '13px', cursor: 'pointer' }}>
                Cancel
              </button>
            </div>
          </div>
        )}

        {msg && (
          <div style={{ padding: '10px 16px', borderRadius: '8px', background: msg.startsWith('✓') ? 'rgba(34,197,94,0.08)' : 'rgba(239,68,68,0.08)', border: `1px solid ${msg.startsWith('✓') ? 'rgba(34,197,94,0.2)' : 'rgba(239,68,68,0.2)'}`, fontSize: '13px', color: msg.startsWith('✓') ? '#22c55e' : '#ef4444', marginBottom: '16px' }}>
            {msg}
          </div>
        )}

        {/* History */}
        <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', overflow: 'hidden' }}>
          <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>Calibration History</span>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{equip.calibrationRecords.length} record{equip.calibrationRecords.length !== 1 ? 's' : ''}</span>
          </div>

          {equip.calibrationRecords.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center' }}>
              <Clock size={32} color="var(--text-muted)" style={{ margin: '0 auto 10px', display: 'block' }} />
              <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>No calibration records yet. Record the first calibration above.</div>
            </div>
          ) : (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '90px 120px 120px 1fr 100px 1fr', padding: '8px 20px', fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', borderBottom: '1px solid var(--border-color)' }}>
                <span>ID</span><span>Date</span><span>Next Due</span><span>Performed By</span><span>Result</span><span>Certificate</span>
              </div>
              {equip.calibrationRecords.map((rec) => {
                const rs = RESULT_STYLE[rec.result] || RESULT_STYLE.PENDING;
                return (
                  <div key={rec.id} style={{ display: 'grid', gridTemplateColumns: '90px 120px 120px 1fr 100px 1fr', padding: '13px 20px', borderBottom: '1px solid var(--border-color)', alignItems: 'center' }}>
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
                    <div style={{ fontSize: '11px' }}>
                      {rec.certificateNumber
                        ? <span style={{ color: '#4ab0de' }}>{rec.certificateNumber}</span>
                        : <span style={{ color: 'var(--text-muted)' }}>—</span>}
                      {rec.evidenceFileName && <div style={{ color: 'var(--text-muted)', marginTop: '2px' }}>📎 {rec.evidenceFileName}</div>}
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
