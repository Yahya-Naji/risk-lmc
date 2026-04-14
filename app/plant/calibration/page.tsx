'use client';

import { useEffect, useState, useCallback } from 'react';
import Sidebar from '@/components/Sidebar';
import { Wrench, AlertTriangle, CheckCircle, Clock, Plus, RefreshCw, ChevronRight, XCircle } from 'lucide-react';
import Link from 'next/link';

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
  calibrationStatus: 'OVERDUE' | 'DUE_SOON' | 'COMPLIANT' | 'NEVER_CALIBRATED' | 'NOT_REQUIRED';
  responsibleUser?: { name: string } | null;
  oemStandard?: string;
  _count?: { calibrationRecords: number; calibrationAlerts: number };
}

interface Stats {
  total: number; overdue: number; dueSoon: number; compliant: number;
  neverCalibrated: number; complianceRate: number; openAlerts: number;
}

interface ByDept { [dept: string]: { total: number; overdue: number; compliant: number } }

const STATUS_CONFIG = {
  OVERDUE:          { label: 'Overdue',         color: '#ef4444', bg: 'rgba(239,68,68,0.12)',  icon: '🔴' },
  DUE_SOON:         { label: 'Due This Week',    color: '#eab308', bg: 'rgba(234,179,8,0.12)',  icon: '🟡' },
  COMPLIANT:        { label: 'Compliant',        color: '#22c55e', bg: 'rgba(34,197,94,0.12)',  icon: '🟢' },
  NEVER_CALIBRATED: { label: 'Never Calibrated', color: '#f97316', bg: 'rgba(249,115,22,0.12)', icon: '⚠️' },
  NOT_REQUIRED:     { label: 'Not Required',     color: '#64748b', bg: 'rgba(100,116,139,0.1)', icon: '⬜' },
};

interface AddEquipForm {
  name: string; location: string; department: string; category: string;
  calibrationFrequencyDays: string; manufacturer: string; oemStandard: string; serialNumber: string;
  responsibleUserId: string;
}

interface BOUser { id: string; name: string; department: string; }

const FREQ_OPTIONS = [
  { label: 'Monthly (30 days)',       value: '30'  },
  { label: 'Quarterly (90 days)',     value: '90'  },
  { label: 'Semi-annual (180 days)',  value: '180' },
  { label: 'Annual (365 days)',       value: '365' },
];

export default function CalibrationPage() {
  const [stats, setStats]          = useState<Stats | null>(null);
  const [equipment, setEquipment]  = useState<Equipment[]>([]);
  const [byDept, setByDept]        = useState<ByDept>({});
  const [departments, setDepartments] = useState<string[]>([]);
  const [loading, setLoading]      = useState(true);
  const [filterDept, setFilterDept]   = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [checkRunning, setCheckRunning] = useState(false);
  const [checkMsg, setCheckMsg]    = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [addForm, setAddForm]      = useState<AddEquipForm>({ name: '', location: '', department: '', category: '', calibrationFrequencyDays: '365', manufacturer: '', oemStandard: '', serialNumber: '', responsibleUserId: '' });
  const [addLoading, setAddLoading] = useState(false);
  const [addMsg, setAddMsg]        = useState('');
  const [currentUser, setCurrentUser] = useState<{ id: string } | null>(null);
  const [boUsers, setBoUsers]      = useState<BOUser[]>([]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (filterDept)   params.set('department', filterDept);
    if (filterStatus) params.set('status', filterStatus);

    const [dashRes, equipRes] = await Promise.all([
      fetch(`/api/calibration/dashboard?${params}`),
      fetch(`/api/calibration/equipment?${params}`),
    ]);

    if (dashRes.ok) {
      const d = await dashRes.json();
      setStats(d.stats);
      setByDept(d.byDepartment);
      setDepartments(d.departments);
    }
    if (equipRes.ok) {
      const e = await equipRes.json();
      setEquipment(e.equipment || []);
    }
    setLoading(false);
  }, [filterDept, filterStatus]);

  useEffect(() => { fetchData(); }, [fetchData]);

  useEffect(() => {
    fetch('/api/users?email=ahmed.rashid@bloomholding.com').then(r => r.json()).then(u => { if (u?.id) setCurrentUser(u); });
    fetch('/api/users?role=BUSINESS_OWNER').then(r => r.json()).then(d => { if (Array.isArray(d)) setBoUsers(d); });
  }, []);

  const runCheck = async () => {
    setCheckRunning(true);
    setCheckMsg('');
    const res = await fetch('/api/calibration/run-check', { method: 'POST' });
    if (res.ok) {
      const d = await res.json();
      setCheckMsg(d.message);
      await fetchData();
    }
    setCheckRunning(false);
  };

  const handleAddEquipment = async () => {
    if (!addForm.name || !addForm.location || !addForm.department || !addForm.category) return;
    setAddLoading(true);
    const res = await fetch('/api/calibration/equipment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...addForm, responsibleUserId: addForm.responsibleUserId || null }),
    });
    if (res.ok) {
      setAddMsg('Equipment registered successfully');
      setShowAddForm(false);
      setAddForm({ name: '', location: '', department: '', category: '', calibrationFrequencyDays: '365', manufacturer: '', oemStandard: '', serialNumber: '', responsibleUserId: '' });
      await fetchData();
    }
    setAddLoading(false);
  };

  const daysLabel = (equip: Equipment) => {
    if (!equip.nextCalibrationDueDate) return null;
    const diff = Math.ceil((new Date(equip.nextCalibrationDueDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    if (diff < 0)  return `${Math.abs(diff)}d overdue`;
    if (diff === 0) return 'Due today';
    return `Due in ${diff}d`;
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-primary)' }}>
      <Sidebar role="risk-manager" />
      <main style={{ flex: 1, padding: '28px 32px', overflowY: 'auto' }}>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
          <div>
            <h1 style={{ fontSize: '22px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px' }}>Calibration Compliance</h1>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Real-time equipment calibration monitoring per OEM frequency</p>
          </div>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            {checkMsg && <span style={{ fontSize: '12px', color: '#22c55e' }}>{checkMsg}</span>}
            {addMsg && <span style={{ fontSize: '12px', color: '#22c55e' }}>{addMsg}</span>}
            <button
              onClick={() => { setShowAddForm(!showAddForm); setAddMsg(''); }}
              style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: '13px', cursor: 'pointer' }}
            >
              <Plus size={14} /> Add Equipment
            </button>
            <button
              onClick={runCheck}
              disabled={checkRunning}
              style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '8px', border: 'none', background: 'linear-gradient(135deg, #4ab0de, #8b5cf6)', color: '#fff', fontSize: '13px', cursor: 'pointer' }}
            >
              <RefreshCw size={14} className={checkRunning ? 'animate-spin' : ''} />
              {checkRunning ? 'Running Check…' : 'Run Calibration Check'}
            </button>
          </div>
        </div>

        {/* Add Equipment Form */}
        {showAddForm && (
          <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '20px', marginBottom: '24px' }}>
            <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '14px' }}>Register New Equipment</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', marginBottom: '12px' }}>
              <input placeholder="Equipment name *" value={addForm.name} onChange={e => setAddForm(p => ({...p, name: e.target.value}))} style={inputStyle} />
              <input placeholder="Location *" value={addForm.location} onChange={e => setAddForm(p => ({...p, location: e.target.value}))} style={inputStyle} />
              <input placeholder="Department *" value={addForm.department} onChange={e => setAddForm(p => ({...p, department: e.target.value}))} style={inputStyle} />
              <input placeholder="Category (e.g. Pressure, Temperature) *" value={addForm.category} onChange={e => setAddForm(p => ({...p, category: e.target.value}))} style={inputStyle} />
              <select value={addForm.calibrationFrequencyDays} onChange={e => setAddForm(p => ({...p, calibrationFrequencyDays: e.target.value}))} style={inputStyle}>
                {FREQ_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
              <select value={addForm.responsibleUserId} onChange={e => setAddForm(p => ({...p, responsibleUserId: e.target.value}))} style={inputStyle}>
                <option value="">Responsible User (Business Owner)</option>
                {boUsers.map(u => <option key={u.id} value={u.id}>{u.name} — {u.department}</option>)}
              </select>
              <input placeholder="OEM Standard (e.g. ISO 9001)" value={addForm.oemStandard} onChange={e => setAddForm(p => ({...p, oemStandard: e.target.value}))} style={inputStyle} />
              <input placeholder="Manufacturer" value={addForm.manufacturer} onChange={e => setAddForm(p => ({...p, manufacturer: e.target.value}))} style={inputStyle} />
              <input placeholder="Serial number" value={addForm.serialNumber} onChange={e => setAddForm(p => ({...p, serialNumber: e.target.value}))} style={inputStyle} />
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button onClick={handleAddEquipment} disabled={addLoading} style={{ padding: '8px 18px', borderRadius: '8px', border: 'none', background: 'linear-gradient(135deg, #4ab0de, #8b5cf6)', color: '#fff', fontSize: '13px', cursor: 'pointer' }}>
                {addLoading ? 'Saving…' : 'Register Equipment'}
              </button>
              <button onClick={() => setShowAddForm(false)} style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-muted)', fontSize: '13px', cursor: 'pointer' }}>
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Stats */}
        {stats && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '14px', marginBottom: '24px' }}>
            {[
              { label: 'Total Equipment', value: stats.total,          color: '#4ab0de', icon: Wrench },
              { label: 'Overdue',          value: stats.overdue,        color: '#ef4444', icon: AlertTriangle },
              { label: 'Due This Week',    value: stats.dueSoon,        color: '#eab308', icon: Clock },
              { label: 'Compliant',        value: stats.compliant,      color: '#22c55e', icon: CheckCircle },
              { label: 'Open Alerts',      value: stats.openAlerts,     color: '#f97316', icon: AlertTriangle },
            ].map(({ label, value, color, icon: Icon }) => (
              <div key={label} style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '38px', height: '38px', borderRadius: '9px', background: `${color}18`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon size={18} color={color} />
                </div>
                <div>
                  <div style={{ fontSize: '22px', fontWeight: 700, color: 'var(--text-primary)' }}>{value}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{label}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Compliance Rate Bar */}
        {stats && (
          <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '16px 20px', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>Compliance Rate</div>
            <div style={{ flex: 1, height: '10px', background: 'var(--bg-primary)', borderRadius: '10px', overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${stats.complianceRate}%`, background: stats.complianceRate >= 80 ? '#22c55e' : stats.complianceRate >= 60 ? '#eab308' : '#ef4444', borderRadius: '10px', transition: 'width 0.5s ease' }} />
            </div>
            <div style={{ fontSize: '18px', fontWeight: 700, color: stats.complianceRate >= 80 ? '#22c55e' : stats.complianceRate >= 60 ? '#eab308' : '#ef4444', whiteSpace: 'nowrap' }}>
              {stats.complianceRate}%
            </div>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '20px', alignItems: 'start' }}>
          {/* Equipment Table */}
          <div>
            {/* Filters */}
            <div style={{ display: 'flex', gap: '10px', marginBottom: '14px', flexWrap: 'wrap' }}>
              <select value={filterDept} onChange={e => setFilterDept(e.target.value)} style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: '12px', cursor: 'pointer' }}>
                <option value="">All Departments</option>
                {departments.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
              <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: '12px', cursor: 'pointer' }}>
                <option value="">All Statuses</option>
                {Object.entries(STATUS_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </div>

            <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', overflow: 'hidden' }}>
              <div style={{ padding: '12px 18px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>Equipment Register</span>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{equipment.length} item{equipment.length !== 1 ? 's' : ''}</span>
              </div>

              {loading ? (
                <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '14px' }}>Loading…</div>
              ) : equipment.length === 0 ? (
                <div style={{ padding: '50px', textAlign: 'center' }}>
                  <Wrench size={36} color="var(--text-muted)" style={{ margin: '0 auto 12px', display: 'block' }} />
                  <div style={{ fontSize: '14px', color: 'var(--text-muted)' }}>No equipment registered. Click "Add Equipment" to get started.</div>
                </div>
              ) : (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: '90px 1fr 110px 120px 100px 130px 36px', padding: '8px 18px', fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', borderBottom: '1px solid var(--border-color)' }}>
                    <span>Code</span><span>Equipment</span><span>Status</span><span>Next Due</span><span>Frequency</span><span>Responsible</span><span />
                  </div>
                  {equipment.map((e) => {
                    const cfg = STATUS_CONFIG[e.calibrationStatus] || STATUS_CONFIG.NOT_REQUIRED;
                    const dl  = daysLabel(e);
                    return (
                      <Link key={e.id} href={`/plant/calibration/${e.equipmentCode}`} style={{ textDecoration: 'none' }}>
                        <div
                          style={{ display: 'grid', gridTemplateColumns: '90px 1fr 110px 120px 100px 130px 36px', padding: '13px 18px', borderBottom: '1px solid var(--border-color)', alignItems: 'center', cursor: 'pointer' }}
                          onMouseEnter={ev => (ev.currentTarget.style.background = 'rgba(74,176,222,0.04)')}
                          onMouseLeave={ev => (ev.currentTarget.style.background = 'transparent')}
                        >
                          <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', fontFamily: 'monospace' }}>{e.equipmentCode}</span>
                          <div>
                            <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '1px' }}>{e.name}</div>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{e.location} · {e.category}</div>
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
                              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Not set</span>
                            )}
                          </div>
                          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                            {e.calibrationFrequencyDays === 30  ? '30d'  :
                             e.calibrationFrequencyDays === 90  ? '90d'  :
                             e.calibrationFrequencyDays === 180 ? '180d' : `${e.calibrationFrequencyDays}d`}
                          </span>
                          <span style={{ fontSize: '11px', color: e.responsibleUser ? 'var(--text-primary)' : 'var(--text-muted)', fontStyle: e.responsibleUser ? 'normal' : 'italic' }}>
                            {e.responsibleUser?.name || 'Unassigned'}
                          </span>
                          <ChevronRight size={14} color="var(--text-muted)" />
                        </div>
                      </Link>
                    );
                  })}
                </>
              )}
            </div>
          </div>

          {/* Dept breakdown */}
          <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', overflow: 'hidden' }}>
            <div style={{ padding: '12px 18px', borderBottom: '1px solid var(--border-color)', fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>By Department</div>
            {Object.keys(byDept).length === 0 ? (
              <div style={{ padding: '30px', textAlign: 'center', fontSize: '13px', color: 'var(--text-muted)' }}>No data</div>
            ) : (
              Object.entries(byDept).map(([dept, d]) => {
                const rate = d.total > 0 ? Math.round((d.compliant / d.total) * 100) : 0;
                return (
                  <div key={dept} style={{ padding: '12px 18px', borderBottom: '1px solid var(--border-color)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}>{dept}</span>
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{d.total} items</span>
                    </div>
                    <div style={{ height: '6px', background: 'var(--bg-primary)', borderRadius: '6px', overflow: 'hidden', marginBottom: '4px' }}>
                      <div style={{ height: '100%', width: `${rate}%`, background: rate >= 80 ? '#22c55e' : rate >= 60 ? '#eab308' : '#ef4444', borderRadius: '6px' }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'var(--text-muted)' }}>
                      <span style={{ color: '#ef4444' }}>{d.overdue} overdue</span>
                      <span style={{ color: rate >= 80 ? '#22c55e' : rate >= 60 ? '#eab308' : '#ef4444', fontWeight: 600 }}>{rate}%</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Legend */}
        <div style={{ display: 'flex', gap: '16px', marginTop: '16px', flexWrap: 'wrap' }}>
          {Object.entries(STATUS_CONFIG).map(([k, v]) => (
            <div key={k} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text-muted)' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: v.color, display: 'inline-block' }} />
              {v.label}
            </div>
          ))}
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
