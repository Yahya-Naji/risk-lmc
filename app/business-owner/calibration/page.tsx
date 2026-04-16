'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import Sidebar from '@/components/Sidebar';
import { Wrench, AlertTriangle, CheckCircle, Clock, ChevronRight, Info, Plus, DollarSign } from 'lucide-react';

interface Equipment {
  id: string;
  equipmentCode: string;
  name: string;
  location: string;
  department: string;
  category: string;
  calibrationFrequencyDays: number | null;
  isNonTemporal: boolean;
  cyclesBeforeCalibration: number | null;
  conditionTrigger: string | null;
  recalibrationPrice: number | null;
  lastCalibrationDate: string | null;
  nextCalibrationDueDate: string | null;
  calibrationStatus: string;
  oemStandard?: string;
  vendor?: { name: string } | null;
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
  nonTemporal: number;
  openAlerts: number;
}

interface Vendor { id: string; vendorCode: string; name: string; }

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  OVERDUE:          { label: 'Overdue',          color: '#ef4444', bg: 'rgba(239,68,68,0.12)'  },
  DUE_SOON:         { label: 'Due This Week',     color: '#eab308', bg: 'rgba(234,179,8,0.12)'  },
  COMPLIANT:        { label: 'Compliant',         color: '#22c55e', bg: 'rgba(34,197,94,0.12)'  },
  NEVER_CALIBRATED: { label: 'Initial Due',       color: '#f97316', bg: 'rgba(249,115,22,0.12)' },
  NOT_REQUIRED:     { label: 'Not Required',      color: '#64748b', bg: 'rgba(100,116,139,0.1)' },
  NON_TEMPORAL:     { label: 'Non-Temporal',      color: '#8b5cf6', bg: 'rgba(139,92,246,0.12)' },
};

const SEVERITY_COLOR: Record<string, string> = {
  CRITICAL: '#ef4444', HIGH: '#f97316', MEDIUM: '#eab308', LOW: '#22c55e',
};

const FREQ_OPTIONS = [
  { label: 'Monthly (30 days)',      value: '30'  },
  { label: 'Quarterly (90 days)',    value: '90'  },
  { label: 'Semi-annual (180 days)', value: '180' },
  { label: 'Annual (365 days)',      value: '365' },
];

interface AddEquipForm {
  name: string; location: string; department: string; category: string;
  calibrationFrequencyDays: string;
  isNonTemporal: boolean;
  cyclesBeforeCalibration: string;
  conditionTrigger: string;
  manufacturer: string; oemStandard: string; serialNumber: string;
  vendorId: string;
  recalibrationPrice: string;
  invoiceNote: string;
}

const EMPTY_FORM: AddEquipForm = {
  name: '', location: '', department: '', category: '',
  calibrationFrequencyDays: '365',
  isNonTemporal: false,
  cyclesBeforeCalibration: '', conditionTrigger: '',
  manufacturer: '', oemStandard: '', serialNumber: '',
  vendorId: '', recalibrationPrice: '',
  invoiceNote: '',
};

export default function BOCalibrationPage() {
  const [equipment, setEquipment]     = useState<Equipment[]>([]);
  const [alerts, setAlerts]           = useState<CalibrationAlert[]>([]);
  const [stats, setStats]             = useState<Stats | null>(null);
  const [loading, setLoading]         = useState(true);
  const [userId, setUserId]           = useState<string | null>(null);
  const [userName, setUserName]       = useState('');
  const [vendors, setVendors]         = useState<Vendor[]>([]);

  // Add equipment form
  const [showAddForm, setShowAddForm] = useState(false);
  const [addForm, setAddForm]         = useState<AddEquipForm>(EMPTY_FORM);
  const [addLoading, setAddLoading]   = useState(false);
  const [addResult, setAddResult]     = useState<{ msg: string; invoiceNumber?: string; amount?: number; isError?: boolean } | null>(null);

  useEffect(() => {
    fetch('/api/users?email=sarah.lee@bloomholding.com')
      .then(r => r.json())
      .then(u => {
        if (u?.id) { setUserId(u.id); setUserName(u.name); }
      });
    fetch('/api/vendors').then(r => r.json()).then(d => { if (Array.isArray(d)) setVendors(d); });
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

  const handleAddEquipment = async () => {
    if (!addForm.name || !addForm.location || !addForm.department || !addForm.category) {
      setAddResult({ msg: 'Please fill in all required fields (name, location, department, category).', isError: true });
      return;
    }
    if (!addForm.vendorId) {
      setAddResult({ msg: 'Please select a vendor — required to generate the invoice.', isError: true });
      return;
    }
    if (!addForm.recalibrationPrice || parseFloat(addForm.recalibrationPrice) <= 0) {
      setAddResult({ msg: 'Recalibration price is required and must be greater than 0.', isError: true });
      return;
    }
    if (!addForm.invoiceNote.trim()) {
      setAddResult({ msg: 'Invoice note is required — explain why this invoice is being created.', isError: true });
      return;
    }
    if (!addForm.isNonTemporal && !addForm.calibrationFrequencyDays) {
      setAddResult({ msg: 'Calibration frequency is required for time-based equipment.', isError: true });
      return;
    }
    if (!userId) return;

    setAddLoading(true);
    setAddResult(null);

    const res = await fetch('/api/calibration/equipment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name:                    addForm.name,
        location:                addForm.location,
        department:              addForm.department,
        category:                addForm.category,
        calibrationFrequencyDays: addForm.isNonTemporal ? null : addForm.calibrationFrequencyDays,
        isNonTemporal:           addForm.isNonTemporal,
        cyclesBeforeCalibration: addForm.cyclesBeforeCalibration || null,
        conditionTrigger:        addForm.conditionTrigger        || null,
        manufacturer:            addForm.manufacturer            || null,
        oemStandard:             addForm.oemStandard             || null,
        serialNumber:            addForm.serialNumber            || null,
        responsibleUserId:       userId,                         // always assigned to self
        vendorId:                addForm.vendorId,
        recalibrationPrice:      parseFloat(addForm.recalibrationPrice),
        invoiceNote:             addForm.invoiceNote.trim(),
      }),
    });

    const data = await res.json();
    if (res.ok) {
      const inv = data.invoice;
      setAddResult({
        msg: `Equipment ${data.equipmentCode} registered.${inv ? ` Invoice ${inv.invoiceNumber} auto-created for AED ${inv.amount.toLocaleString()}.` : ''}`,
        invoiceNumber: inv?.invoiceNumber,
        amount: inv?.amount,
      });
      setShowAddForm(false);
      setAddForm(EMPTY_FORM);
      await fetchCalibration(userId);
    } else {
      setAddResult({ msg: data.error || 'Failed to register equipment.', isError: true });
    }
    setAddLoading(false);
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-primary)' }}>
      <Sidebar role="business-owner" />
      <main style={{ flex: 1, padding: '28px 32px', overflowY: 'auto' }}>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h1 style={{ fontSize: '22px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px' }}>
              My Calibration Duties
            </h1>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
              Equipment you are responsible for. Register new equipment or record completed calibrations.
            </p>
          </div>
          <button
            onClick={() => { setShowAddForm(v => !v); setAddResult(null); }}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '9px 16px', borderRadius: '9px', border: 'none', background: 'linear-gradient(135deg, #4ab0de, #8b5cf6)', color: '#fff', fontSize: '13px', fontWeight: 600, cursor: 'pointer', flexShrink: 0 }}
          >
            <Plus size={14} /> Register Equipment
          </button>
        </div>

        {/* Add result banner */}
        {addResult && (
          <div style={{ padding: '11px 16px', borderRadius: '9px', marginBottom: '16px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '10px', background: addResult.isError ? 'rgba(239,68,68,0.07)' : 'rgba(34,197,94,0.07)', border: `1px solid ${addResult.isError ? 'rgba(239,68,68,0.2)' : 'rgba(34,197,94,0.2)'}`, color: addResult.isError ? '#ef4444' : '#22c55e' }}>
            {!addResult.isError && <DollarSign size={14} />}
            {addResult.msg}
          </div>
        )}

        {/* Add Equipment Form */}
        {showAddForm && (
          <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '20px', marginBottom: '24px' }}>
            <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px' }}>Register New Equipment</div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '16px' }}>
              Vendor and price are required — an invoice will be auto-created immediately on registration.
            </div>

            {/* Non-temporal toggle */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px', padding: '10px 14px', background: addForm.isNonTemporal ? 'rgba(139,92,246,0.08)' : 'var(--bg-primary)', borderRadius: '8px', border: `1px solid ${addForm.isNonTemporal ? 'rgba(139,92,246,0.3)' : 'var(--border-color)'}` }}>
              <div
                onClick={() => setAddForm(p => ({ ...p, isNonTemporal: !p.isNonTemporal }))}
                style={{ width: '38px', height: '20px', borderRadius: '10px', position: 'relative', cursor: 'pointer', background: addForm.isNonTemporal ? '#8b5cf6' : 'var(--border-color)', transition: 'background 0.2s', flexShrink: 0 }}
              >
                <div style={{ position: 'absolute', top: '2px', left: addForm.isNonTemporal ? '20px' : '2px', width: '16px', height: '16px', borderRadius: '50%', background: '#fff', transition: 'left 0.2s' }} />
              </div>
              <div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>Non-Temporal OEM</div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  {addForm.isNonTemporal ? 'Calibration triggered by cycles or conditions, not a fixed time interval' : 'Calibration triggered by a time interval (default)'}
                </div>
              </div>
            </div>

            {/* Core fields */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', marginBottom: '12px' }}>
              <div><label style={labelStyle}>Equipment Name *</label><input placeholder="e.g. Pressure Gauge A" value={addForm.name} onChange={e => setAddForm(p => ({...p, name: e.target.value}))} style={inputStyle} /></div>
              <div><label style={labelStyle}>Location *</label><input placeholder="e.g. Lab 3, Floor 2" value={addForm.location} onChange={e => setAddForm(p => ({...p, location: e.target.value}))} style={inputStyle} /></div>
              <div><label style={labelStyle}>Department *</label><input placeholder="e.g. Quality Assurance" value={addForm.department} onChange={e => setAddForm(p => ({...p, department: e.target.value}))} style={inputStyle} /></div>
              <div><label style={labelStyle}>Category *</label><input placeholder="e.g. Pressure, Temperature" value={addForm.category} onChange={e => setAddForm(p => ({...p, category: e.target.value}))} style={inputStyle} /></div>

              {!addForm.isNonTemporal ? (
                <div>
                  <label style={labelStyle}>Calibration Frequency *</label>
                  <select value={addForm.calibrationFrequencyDays} onChange={e => setAddForm(p => ({...p, calibrationFrequencyDays: e.target.value}))} style={inputStyle}>
                    {FREQ_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
              ) : (
                <div>
                  <label style={labelStyle}>Cycles Before Recalibration</label>
                  <input placeholder="e.g. 500" type="number" min="1" value={addForm.cyclesBeforeCalibration} onChange={e => setAddForm(p => ({...p, cyclesBeforeCalibration: e.target.value}))} style={inputStyle} />
                </div>
              )}

              <div><label style={labelStyle}>OEM Standard</label><input placeholder="e.g. ISO 9001" value={addForm.oemStandard} onChange={e => setAddForm(p => ({...p, oemStandard: e.target.value}))} style={inputStyle} /></div>

              {addForm.isNonTemporal && (
                <div style={{ gridColumn: 'span 3' }}>
                  <label style={labelStyle}>Condition Trigger</label>
                  <input placeholder="e.g. After every 500 hours of operation" value={addForm.conditionTrigger} onChange={e => setAddForm(p => ({...p, conditionTrigger: e.target.value}))} style={inputStyle} />
                </div>
              )}

              <div><label style={labelStyle}>Manufacturer</label><input placeholder="e.g. Fluke" value={addForm.manufacturer} onChange={e => setAddForm(p => ({...p, manufacturer: e.target.value}))} style={inputStyle} /></div>
              <div><label style={labelStyle}>Serial Number</label><input placeholder="e.g. SN-00123" value={addForm.serialNumber} onChange={e => setAddForm(p => ({...p, serialNumber: e.target.value}))} style={inputStyle} /></div>
            </div>

            {/* Vendor & Price — REQUIRED */}
            <div style={{ background: 'rgba(34,197,94,0.05)', border: '1px solid rgba(34,197,94,0.2)', borderRadius: '10px', padding: '14px 16px', marginBottom: '14px' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#22c55e', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <DollarSign size={13} /> Vendor & Recalibration Price — Required
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={labelStyle}>Service Vendor *</label>
                  <select value={addForm.vendorId} onChange={e => setAddForm(p => ({...p, vendorId: e.target.value}))} style={{ ...inputStyle, borderColor: !addForm.vendorId ? '#ef4444' : undefined }}>
                    <option value="">— Select vendor —</option>
                    {vendors.map(v => <option key={v.id} value={v.id}>{v.name} ({v.vendorCode})</option>)}
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Recalibration Price (AED) *</label>
                  <input
                    placeholder="e.g. 1500"
                    type="number" min="0.01" step="0.01"
                    value={addForm.recalibrationPrice}
                    onChange={e => setAddForm(p => ({...p, recalibrationPrice: e.target.value}))}
                    style={{ ...inputStyle, borderColor: !addForm.recalibrationPrice ? '#ef4444' : undefined }}
                  />
                </div>
              </div>
              <div style={{ marginTop: '12px' }}>
                <label style={labelStyle}>Invoice Note / Reason *</label>
                <textarea
                  rows={3}
                  placeholder="e.g. Initial calibration invoice for newly registered pressure gauge. Vendor engaged for first-time calibration per ISO 9001 requirements."
                  value={addForm.invoiceNote}
                  onChange={e => setAddForm(p => ({...p, invoiceNote: e.target.value}))}
                  style={{ ...inputStyle, resize: 'vertical', borderColor: !addForm.invoiceNote.trim() ? '#ef4444' : undefined }}
                />
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
                  This note will be attached to the auto-created invoice. Explain the purpose — e.g. why this vendor, what this calibration covers.
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <button
                onClick={handleAddEquipment}
                disabled={addLoading}
                style={{ padding: '9px 20px', borderRadius: '8px', border: 'none', background: 'linear-gradient(135deg, #4ab0de, #8b5cf6)', color: '#fff', fontSize: '13px', fontWeight: 600, cursor: 'pointer', opacity: addLoading ? 0.7 : 1 }}
              >
                {addLoading ? 'Registering…' : 'Register & Create Invoice'}
              </button>
              <button onClick={() => { setShowAddForm(false); setAddResult(null); }} style={{ padding: '9px 14px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-muted)', fontSize: '13px', cursor: 'pointer' }}>
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Info banner */}
        <div style={{ background: 'rgba(74,176,222,0.05)', border: '1px solid rgba(74,176,222,0.18)', borderRadius: '10px', padding: '13px 16px', marginBottom: '22px', display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
          <Info size={15} color="#4ab0de" style={{ marginTop: '1px', flexShrink: 0 }} />
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            <strong style={{ color: 'var(--text-primary)' }}>Your responsibility:</strong> Each piece of equipment must be calibrated at its stated frequency. Time-based equipment has a fixed schedule; <strong style={{ color: '#8b5cf6' }}>non-temporal</strong> equipment is triggered by usage cycles or conditions — you must record calibration manually when those conditions are met. Overdue items affect the company&apos;s ISO compliance score.
          </div>
        </div>

        {/* Stats */}
        {stats && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '12px', marginBottom: '24px' }}>
            {[
              { label: 'Assigned to Me',  value: stats.total,        color: '#4ab0de', icon: Wrench        },
              { label: 'Overdue',          value: stats.overdue,      color: '#ef4444', icon: AlertTriangle },
              { label: 'Due This Week',    value: stats.dueSoon,      color: '#eab308', icon: Clock         },
              { label: 'Compliant',        value: stats.compliant,    color: '#22c55e', icon: CheckCircle   },
              { label: 'Non-Temporal',     value: stats.nonTemporal,  color: '#8b5cf6', icon: Wrench        },
            ].map(({ label, value, color, icon: Icon }) => (
              <div key={label} style={{ background: 'var(--bg-secondary)', border: `1px solid ${value > 0 && color !== '#22c55e' && color !== '#4ab0de' && color !== '#8b5cf6' ? color + '30' : 'var(--border-color)'}`, borderRadius: '12px', padding: '14px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '34px', height: '34px', borderRadius: '8px', background: `${color}18`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon size={16} color={color} />
                </div>
                <div>
                  <div style={{ fontSize: '22px', fontWeight: 700, color: value > 0 && (label === 'Overdue' || label === 'Due This Week') ? color : 'var(--text-primary)' }}>{value}</div>
                  <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{label}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Active alerts */}
        {alerts.length > 0 && (
          <div style={{ marginBottom: '20px' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '10px' }}>Action Required</div>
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
                  <span style={{ fontSize: '10px', fontWeight: 700, padding: '2px 7px', borderRadius: '10px', background: `${SEVERITY_COLOR[a.severity]}18`, color: SEVERITY_COLOR[a.severity], flexShrink: 0 }}>{a.severity}</span>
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
              <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>No equipment yet</div>
              <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                Click <strong>Register Equipment</strong> above to add your first piece of equipment.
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
                        <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '2px' }}>
                          {e.name}
                          {e.isNonTemporal && <span style={{ fontSize: '9px', fontWeight: 700, marginLeft: '6px', padding: '1px 5px', borderRadius: '8px', background: 'rgba(139,92,246,0.12)', color: '#8b5cf6' }}>NON-TEMPORAL</span>}
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{e.location} · {e.category}</div>
                        {e.vendor && <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '1px' }}>🏢 {e.vendor.name}</div>}
                        {e.recalibrationPrice != null && <div style={{ fontSize: '10px', color: '#22c55e', marginTop: '1px' }}>AED {e.recalibrationPrice.toLocaleString()}</div>}
                      </div>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 9px', borderRadius: '12px', fontSize: '11px', fontWeight: 600, background: cfg.bg, color: cfg.color }}>
                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: cfg.color, display: 'inline-block' }} />
                        {cfg.label}
                      </span>
                      <div>
                        {e.isNonTemporal ? (
                          <span style={{ fontSize: '11px', color: '#8b5cf6', fontStyle: 'italic' }}>On-demand</span>
                        ) : e.nextCalibrationDueDate ? (
                          <>
                            <div style={{ fontSize: '12px', color: 'var(--text-primary)' }}>{new Date(e.nextCalibrationDueDate).toLocaleDateString()}</div>
                            {dl && <div style={{ fontSize: '10px', color: cfg.color, fontWeight: 600 }}>{dl}</div>}
                          </>
                        ) : (
                          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Not calibrated</span>
                        )}
                      </div>
                      <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                        {e.isNonTemporal
                          ? (e.cyclesBeforeCalibration ? `${e.cyclesBeforeCalibration} cycles` : 'Condition')
                          : e.calibrationFrequencyDays ? `Every ${e.calibrationFrequencyDays}d` : '—'}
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

const inputStyle: React.CSSProperties = {
  padding: '8px 12px', borderRadius: '7px', border: '1px solid var(--border-color)',
  background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '13px',
  outline: 'none', width: '100%',
};
const labelStyle: React.CSSProperties = {
  fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '5px',
};
