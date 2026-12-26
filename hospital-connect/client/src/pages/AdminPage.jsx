import { useEffect, useState } from 'react';
import { Database, Hospital, Plus, ShieldCheck, Stethoscope, Users } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useLang } from '../context/LangContext';

export function AdminPage({ hospitals, doctors, onRefresh, notify }) {
  const { t } = useLang();
  const [tab, setTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);

  // Add hospital form
  const [hName, setHName] = useState('');
  const [hNameHi, setHNameHi] = useState('');
  const [hAddress, setHAddress] = useState('');
  const [hCity, setHCity] = useState('');

  // Add doctor form
  const [dName, setDName] = useState('');
  const [dDept, setDDept] = useState('General Physician');
  const [dHospital, setDHospital] = useState(hospitals[0]?._id || '');
  const [dTiming, setDTiming] = useState('09:00 AM – 02:00 PM');
  const [dFee, setDFee] = useState(300);

  async function loadAdminData() {
    try {
      const [ov, u, l] = await Promise.all([
        apiRequest('/api/admin/overview'),
        apiRequest('/api/admin/users'),
        apiRequest('/api/admin/audit-logs'),
      ]);
      setOverview(ov);
      setUsers(u.users || []);
      setLogs(l.logs || []);
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  useEffect(() => {
    loadAdminData();
  }, []);

  async function handleAddHospital(e) {
    e.preventDefault();
    try {
      await apiRequest('/api/hospitals', {
        method: 'POST',
        body: { name: hName, nameHi: hNameHi, address: hAddress, city: hCity, isOpen24x7: true },
      });
      notify(`Added hospital ${hName}`, 'success');
      setHName('');
      setHNameHi('');
      setHAddress('');
      setHCity('');
      onRefresh();
      loadAdminData();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleAddDoctor(e) {
    e.preventDefault();
    try {
      await apiRequest('/api/doctors', {
        method: 'POST',
        body: {
          name: dName,
          department: dDept,
          hospitalId: dHospital || hospitals[0]?._id,
          timing: dTiming,
          consultationFee: Number(dFee),
        },
      });
      notify(`Added ${dName}`, 'success');
      setDName('');
      onRefresh();
      loadAdminData();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function toggleUserActive(u) {
    try {
      await apiRequest(`/api/admin/users/${u._id}`, {
        method: 'PATCH',
        body: { isActive: u.isActive === false },
      });
      notify(`Updated ${u.name}`, 'success');
      loadAdminData();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1>{t.admin.title}</h1>
          <p className="page-subtitle">{t.admin.subtitle}</p>
        </div>
        {overview && (
          <span className="badge badge-info">
            <Database size={13} />
            DB: {overview.dbMode}
          </span>
        )}
      </div>

      <div className="tabs">
        <button
          className={`tab-btn ${tab === 'overview' ? 'active' : ''}`}
          onClick={() => setTab('overview')}
        >
          {t.admin.overviewTab}
        </button>
        <button
          className={`tab-btn ${tab === 'hospitals' ? 'active' : ''}`}
          onClick={() => setTab('hospitals')}
        >
          {t.admin.hospitalsTab}
        </button>
        <button
          className={`tab-btn ${tab === 'users' ? 'active' : ''}`}
          onClick={() => setTab('users')}
        >
          {t.admin.usersTab} ({users.length})
        </button>
        <button
          className={`tab-btn ${tab === 'logs' ? 'active' : ''}`}
          onClick={() => setTab('logs')}
        >
          {t.admin.logsTab} ({logs.length})
        </button>
      </div>

      {tab === 'overview' && overview && (
        <div className="grid-4">
          <div className="card stack-sm">
            <Hospital size={18} color="var(--primary)" />
            <div className="mono" style={{ fontSize: '1.8rem', fontWeight: 700 }}>
              {overview.stats.hospitals}
            </div>
            <div style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>Hospitals & Clinics</div>
          </div>
          <div className="card stack-sm">
            <Stethoscope size={18} color="var(--primary)" />
            <div className="mono" style={{ fontSize: '1.8rem', fontWeight: 700 }}>
              {overview.stats.doctors}
            </div>
            <div style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>Doctors</div>
          </div>
          <div className="card stack-sm">
            <Users size={18} color="var(--info)" />
            <div className="mono" style={{ fontSize: '1.8rem', fontWeight: 700 }}>
              {overview.stats.todayAppointments}
            </div>
            <div style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
              Today Tokens ({overview.stats.todayWaiting} waiting)
            </div>
          </div>
          <div className="card stack-sm">
            <ShieldCheck size={18} color="var(--success)" />
            <div className="mono" style={{ fontSize: '1.8rem', fontWeight: 700 }}>
              {overview.stats.totalIcuAvailable}
            </div>
            <div style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
              ICU Beds Available ({overview.stats.activeEmergencies} active SOS)
            </div>
          </div>
        </div>
      )}

      {tab === 'hospitals' && (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <form className="card stack-md" onSubmit={handleAddHospital}>
            <h3>
              <Plus size={16} style={{ verticalAlign: '-2px', marginRight: 5 }} />
              {t.admin.addHospital}
            </h3>
            <div className="field">
              <label>Hospital Name (EN)</label>
              <input className="input" required value={hName} onChange={(e) => setHName(e.target.value)} />
            </div>
            <div className="field">
              <label>Hospital Name (Hindi)</label>
              <input className="input" value={hNameHi} onChange={(e) => setHNameHi(e.target.value)} />
            </div>
            <div className="grid-2">
              <div className="field">
                <label>Address</label>
                <input className="input" required value={hAddress} onChange={(e) => setHAddress(e.target.value)} />
              </div>
              <div className="field">
                <label>City / Town</label>
                <input className="input" value={hCity} onChange={(e) => setHCity(e.target.value)} />
              </div>
            </div>
            <button className="btn btn-primary">{t.admin.addHospital}</button>
          </form>

          <form className="card stack-md" onSubmit={handleAddDoctor}>
            <h3>
              <Plus size={16} style={{ verticalAlign: '-2px', marginRight: 5 }} />
              {t.admin.addDoctor}
            </h3>
            <div className="field">
              <label>Doctor Name</label>
              <input className="input" required placeholder="Dr. ..." value={dName} onChange={(e) => setDName(e.target.value)} />
            </div>
            <div className="grid-2">
              <div className="field">
                <label>Department</label>
                <input className="input" required value={dDept} onChange={(e) => setDDept(e.target.value)} />
              </div>
              <div className="field">
                <label>Hospital</label>
                <select className="select" value={dHospital} onChange={(e) => setDHospital(e.target.value)}>
                  {hospitals.map((h) => (
                    <option key={h._id} value={h._id}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid-2">
              <div className="field">
                <label>OPD Timing</label>
                <input className="input" value={dTiming} onChange={(e) => setDTiming(e.target.value)} />
              </div>
              <div className="field">
                <label>Fee (₹)</label>
                <input className="input mono" type="number" value={dFee} onChange={(e) => setDFee(e.target.value)} />
              </div>
            </div>
            <button className="btn btn-primary">{t.admin.addDoctor}</button>
          </form>
        </div>
      )}

      {tab === 'users' && (
        <div className="card table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Phone</th>
                <th>Role</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u._id}>
                  <td style={{ fontWeight: 600 }}>{u.name}</td>
                  <td className="mono">{u.phone}</td>
                  <td>
                    <span className="badge badge-primary">{u.role}</span>
                  </td>
                  <td>
                    <span className={`badge ${u.isActive !== false ? 'badge-success' : 'badge-danger'}`}>
                      {u.isActive !== false ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => toggleUserActive(u)}
                    >
                      {u.isActive !== false ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'logs' && (
        <div className="card table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Actor</th>
                <th>Action</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log._id}>
                  <td className="mono" style={{ fontSize: '0.78rem', whiteSpace: 'nowrap' }}>
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td>
                    <strong>{log.actorName}</strong>{' '}
                    <span className="badge badge-neutral">{log.actorRole}</span>
                  </td>
                  <td className="mono" style={{ fontSize: '0.78rem' }}>
                    {log.action}
                  </td>
                  <td style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                    {log.details}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
