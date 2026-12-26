import { useEffect, useState } from 'react';
import { FileText, History, Lock, Pill, Plus, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';
import { pickText } from '../i18n/translations';
import { StatusBadge } from '../components/StatusBadge';

export function MyVisitsPage({ onNavigate, onRefresh, notify }) {
  const { user, updatePreferences } = useAuth();
  const { lang, t } = useLang();

  const [tab, setTab] = useState('appointments'); // appointments | rx | records | audit
  const [appointments, setAppointments] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [records, setRecords] = useState([]);
  const [logs, setLogs] = useState([]);
  const [showAddRecord, setShowAddRecord] = useState(false);

  const [recTitle, setRecTitle] = useState('');
  const [recCategory, setRecCategory] = useState('lab_report');
  const [recHospital, setRecHospital] = useState('');
  const [recSummary, setRecSummary] = useState('');

  async function loadAll() {
    try {
      const [aData, rxData, fData, lData] = await Promise.all([
        apiRequest('/api/appointments'),
        apiRequest('/api/records/prescriptions'),
        apiRequest('/api/records/files'),
        apiRequest('/api/records/audit-logs'),
      ]);
      setAppointments(aData.appointments || []);
      setPrescriptions(rxData.prescriptions || []);
      setRecords(fData.records || []);
      setLogs(lData.logs || []);
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleToggleConsent() {
    try {
      const next = !(user?.recordsConsent !== false);
      await updatePreferences({ recordsConsent: next });
      notify(
        next
          ? 'Record sharing enabled for doctors'
          : 'Record sharing restricted — doctors cannot view your files',
        'success'
      );
      loadAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleCancel(id) {
    try {
      await apiRequest(`/api/appointments/${id}/status`, {
        method: 'PATCH',
        body: { status: 'cancelled' },
      });
      notify('Appointment cancelled', 'info');
      loadAll();
      onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleAddRecord(e) {
    e.preventDefault();
    try {
      await apiRequest('/api/records/files', {
        method: 'POST',
        body: {
          title: recTitle,
          category: recCategory,
          hospitalName: recHospital,
          summary: recSummary,
        },
      });
      notify('Medical record added', 'success');
      setRecTitle('');
      setRecHospital('');
      setRecSummary('');
      setShowAddRecord(false);
      loadAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1>{t.visits.title}</h1>
          <p className="page-subtitle">{t.visits.subtitle}</p>
        </div>
      </div>

      {/* Privacy & Consent Control Banner */}
      <div className="card row-between" style={{ flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 10,
              background: user?.recordsConsent !== false ? 'var(--success-soft)' : 'var(--warning-soft)',
              color: user?.recordsConsent !== false ? 'var(--success)' : 'var(--warning)',
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0,
            }}
          >
            {user?.recordsConsent !== false ? <ShieldCheck size={20} /> : <Lock size={20} />}
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>{t.visits.consentLabel}</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>{t.visits.consentHint}</div>
          </div>
        </div>
        <button
          id="toggle-consent-btn"
          className={`btn ${user?.recordsConsent !== false ? 'btn-primary' : 'btn-secondary'}`}
          onClick={handleToggleConsent}
        >
          {user?.recordsConsent !== false ? 'Allowed' : 'Restricted'}
        </button>
      </div>

      <div className="tabs">
        <button
          className={`tab-btn ${tab === 'appointments' ? 'active' : ''}`}
          onClick={() => setTab('appointments')}
        >
          {t.visits.appointmentsTab} ({appointments.length})
        </button>
        <button className={`tab-btn ${tab === 'rx' ? 'active' : ''}`} onClick={() => setTab('rx')}>
          <Pill size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
          {t.visits.rxTab} ({prescriptions.length})
        </button>
        <button
          className={`tab-btn ${tab === 'records' ? 'active' : ''}`}
          onClick={() => setTab('records')}
        >
          <FileText size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
          {t.visits.recordsTab} ({records.length})
        </button>
        <button
          className={`tab-btn ${tab === 'audit' ? 'active' : ''}`}
          onClick={() => setTab('audit')}
        >
          <History size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
          {t.visits.auditTab} ({logs.length})
        </button>
      </div>

      {tab === 'appointments' && (
        <div className="stack-sm">
          {appointments.length === 0 ? (
            <div className="card empty-state">{t.common.noData}</div>
          ) : (
            appointments.map((appt) => (
              <div key={appt._id} className="card row-between" style={{ flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div
                    className="mono"
                    style={{
                      width: 62,
                      height: 62,
                      borderRadius: 14,
                      background: '#0d2a26',
                      color: '#fff',
                      display: 'grid',
                      placeItems: 'center',
                      fontSize: '1.35rem',
                      fontWeight: 700,
                      flexShrink: 0,
                    }}
                  >
                    #{String(appt.tokenNumber).padStart(2, '0')}
                  </div>
                  <div>
                    <h3 style={{ fontSize: '1.02rem' }}>
                      {pickText(appt.doctorName, appt.doctorNameHi, lang)}
                    </h3>
                    <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                      {pickText(appt.hospitalName, appt.hospitalNameHi, lang)} · {t.doctors.room}{' '}
                      {appt.roomNumber} · {appt.date}
                    </div>
                    {appt.status === 'waiting' && (
                      <div style={{ fontSize: '0.8rem', color: 'var(--primary)', fontWeight: 600, marginTop: 3 }}>
                        {t.doctors.currentToken}: #{String(appt.currentToken).padStart(2, '0')} ·{' '}
                        {appt.tokensAhead} {t.visits.tokensAhead} (~{appt.estWaitMinutes} {t.hero.min})
                      </div>
                    )}
                  </div>
                </div>

                <div className="row-wrap">
                  <StatusBadge status={appt.status} />
                  <button
                    className="btn btn-soft btn-sm"
                    onClick={() => onNavigate('queue', { doctorId: appt.doctorId })}
                  >
                    {t.nav.queue}
                  </button>
                  {appt.status === 'waiting' && (
                    <button
                      className="btn btn-danger-soft btn-sm"
                      onClick={() => handleCancel(appt._id)}
                    >
                      {t.visits.cancelBtn}
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'rx' && (
        <div className="stack-md">
          {prescriptions.length === 0 ? (
            <div className="card empty-state">{t.common.noData}</div>
          ) : (
            prescriptions.map((rx) => (
              <div key={rx._id} className="card stack-sm">
                <div className="row-between">
                  <div>
                    <h3>{rx.diagnosis}</h3>
                    <div style={{ fontSize: '0.83rem', color: 'var(--ink-muted)' }}>
                      {rx.doctorName} · {rx.hospitalName} · {rx.date}
                    </div>
                  </div>
                  <span className="badge badge-primary">E-Rx</span>
                </div>

                {rx.symptoms && (
                  <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
                    <strong>{t.doctorDash.symptoms}:</strong> {rx.symptoms}
                  </p>
                )}

                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Medicine</th>
                        <th>Dosage</th>
                        <th>Frequency</th>
                        <th>Duration</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rx.medicines.map((m, idx) => (
                        <tr key={idx}>
                          <td style={{ fontWeight: 600 }}>{m.name}</td>
                          <td>{m.dosage}</td>
                          <td>{m.frequency}</td>
                          <td>{m.duration}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {rx.advice && (
                  <div className="banner banner-info">
                    <span>
                      <strong>{t.doctorDash.advice}:</strong> {rx.advice}
                    </span>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'records' && (
        <div className="stack-md">
          <div>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => setShowAddRecord((v) => !v)}
            >
              <Plus size={15} />
              <span>{t.visits.uploadRecord}</span>
            </button>
          </div>

          {showAddRecord && (
            <form className="card stack-md" onSubmit={handleAddRecord}>
              <div className="grid-2">
                <div className="field">
                  <label>Report Title</label>
                  <input
                    className="input"
                    required
                    placeholder="e.g., Blood Sugar Fasting Report"
                    value={recTitle}
                    onChange={(e) => setRecTitle(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Category</label>
                  <select
                    className="select"
                    value={recCategory}
                    onChange={(e) => setRecCategory(e.target.value)}
                  >
                    <option value="lab_report">Lab Report</option>
                    <option value="prescription">Prescription Scan</option>
                    <option value="scan">X-Ray / Ultrasound / MRI</option>
                    <option value="discharge">Discharge Summary</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label>Hospital / Lab Name</label>
                <input
                  className="input"
                  value={recHospital}
                  onChange={(e) => setRecHospital(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Key Values / Summary</label>
                <textarea
                  className="textarea"
                  value={recSummary}
                  onChange={(e) => setRecSummary(e.target.value)}
                />
              </div>
              <button className="btn btn-primary">{t.common.save}</button>
            </form>
          )}

          <div className="grid-2">
            {records.length === 0 ? (
              <div className="card empty-state">{t.common.noData}</div>
            ) : (
              records.map((rec) => (
                <div key={rec._id} className="card stack-sm">
                  <div className="row-between">
                    <h3 style={{ fontSize: '0.98rem' }}>{rec.title}</h3>
                    <span className="badge badge-info">{rec.category.replace('_', ' ')}</span>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                    {rec.hospitalName || 'Self uploaded'} · {rec.date}
                  </div>
                  {rec.summary && (
                    <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
                      {rec.summary}
                    </p>
                  )}
                  <div className="mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                    {rec.fileRef}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'audit' && (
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
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
                    {t.common.noData}
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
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
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
