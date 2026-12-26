import { useEffect, useState } from 'react';
import { CheckCircle2, FilePlus2, FolderLock, Pill, Trash2 } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';
import { StatusBadge } from '../components/StatusBadge';

export function DoctorPage({ onRefresh, notify }) {
  const { doctorProfile } = useAuth();
  const { lang, t } = useLang();

  const [appointments, setAppointments] = useState([]);
  const [selected, setSelected] = useState(null);
  const [patientRecords, setPatientRecords] = useState([]);
  const [patientRx, setPatientRx] = useState([]);
  const [consentBlocked, setConsentBlocked] = useState(false);

  // E-Prescription form
  const [diagnosis, setDiagnosis] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [advice, setAdvice] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [medicines, setMedicines] = useState([
    { name: '', dosage: '1 tab', frequency: 'Twice daily', duration: '5 days', notes: '' },
  ]);
  const [busy, setBusy] = useState(false);

  async function loadAppointments() {
    try {
      const data = await apiRequest('/api/appointments');
      setAppointments(data.appointments || []);
      if (!selected && data.appointments?.length) {
        const serving = data.appointments.find((a) => a.status === 'serving') || data.appointments[0];
        setSelected(serving);
      }
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  useEffect(() => {
    loadAppointments();
  }, []);

  useEffect(() => {
    if (!selected?.patientId) {
      setPatientRecords([]);
      setPatientRx([]);
      setConsentBlocked(false);
      return;
    }

    setConsentBlocked(false);
    Promise.all([
      apiRequest(`/api/records/files?patientId=${selected.patientId}`),
      apiRequest(`/api/records/prescriptions?patientId=${selected.patientId}`),
    ])
      .then(([fileData, rxData]) => {
        setPatientRecords(fileData.records || []);
        setPatientRx(rxData.prescriptions || []);
      })
      .catch((err) => {
        if (err.data?.consentRestricted) {
          setConsentBlocked(true);
          setPatientRecords([]);
          setPatientRx([]);
        }
      });
  }, [selected?._id, selected?.patientId]);

  function updateMed(idx, field, val) {
    setMedicines((prev) => prev.map((m, i) => (i === idx ? { ...m, [field]: val } : m)));
  }

  async function handleIssueRx(e) {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    try {
      await apiRequest('/api/records/prescriptions', {
        method: 'POST',
        body: {
          appointmentId: selected._id,
          patientId: selected.patientId || selected._id,
          patientName: selected.patientName,
          diagnosis,
          symptoms,
          advice,
          followUpDate,
          medicines,
        },
      });
      notify(t.doctorDash.rxSaved, 'success');
      setDiagnosis('');
      setSymptoms('');
      setAdvice('');
      setFollowUpDate('');
      setMedicines([{ name: '', dosage: '1 tab', frequency: 'Twice daily', duration: '5 days', notes: '' }]);
      if (selected.patientId) {
        const rxData = await apiRequest(`/api/records/prescriptions?patientId=${selected.patientId}`).catch(
          () => ({ prescriptions: [] })
        );
        setPatientRx(rxData.prescriptions || []);
      }
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleMarkComplete() {
    if (!selected) return;
    setBusy(true);
    try {
      await apiRequest(`/api/appointments/${selected._id}/status`, {
        method: 'PATCH',
        body: { status: 'completed' },
      });
      notify(`Token #${selected.tokenNumber} marked completed`, 'success');
      await loadAppointments();
      onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1>{t.doctorDash.title}</h1>
          <p className="page-subtitle">
            {doctorProfile ? `${doctorProfile.name} · ${doctorProfile.department} · ` : ''}
            {t.doctorDash.subtitle}
          </p>
        </div>
      </div>

      <div className="grid-2" style={{ alignItems: 'start', gridTemplateColumns: '0.85fr 1.15fr' }}>
        {/* Left: Day's Queue */}
        <div className="card stack-sm">
          <div className="row-between">
            <h3>{t.doctorDash.patientsToday}</h3>
            <span className="badge badge-primary">{appointments.length}</span>
          </div>

          {appointments.length === 0 ? (
            <div className="empty-state">{t.queue.noTokens}</div>
          ) : (
            <div className="stack-sm">
              {appointments.map((appt) => (
                <button
                  key={appt._id}
                  type="button"
                  className={`queue-row ${selected?._id === appt._id ? 'serving' : ''}`}
                  style={{ width: '100%', textAlign: 'left' }}
                  onClick={() => setSelected(appt)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div className="token-chip">#{String(appt.tokenNumber).padStart(2, '0')}</div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{appt.patientName}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                        {appt.patientAge ? `${appt.patientAge}y · ` : ''}
                        {appt.reason || appt.source}
                      </div>
                    </div>
                  </div>
                  <StatusBadge status={appt.status} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Consultation & E-Prescription */}
        <div className="stack-md">
          {!selected ? (
            <div className="card empty-state">{t.doctorDash.selectPatient}</div>
          ) : (
            <>
              <div className="card row-between">
                <div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--primary)', fontWeight: 700 }}>
                    TOKEN #{String(selected.tokenNumber).padStart(2, '0')} · {selected.date}
                  </div>
                  <h2 style={{ marginTop: 2 }}>{selected.patientName}</h2>
                  <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                    {selected.reason || (lang === 'hi' ? 'सामान्य परामर्श' : 'General consultation')}
                  </p>
                </div>
                <button
                  className="btn btn-primary btn-sm"
                  disabled={busy || selected.status === 'completed'}
                  onClick={handleMarkComplete}
                >
                  <CheckCircle2 size={15} />
                  <span>{t.doctorDash.markComplete}</span>
                </button>
              </div>

              {/* Medical File & Consent Panel */}
              <div className="card stack-sm">
                <div className="row-between">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <FolderLock size={18} color="var(--info)" />
                    <h3>{t.doctorDash.viewRecords}</h3>
                  </div>
                  <span className="badge badge-info">Audit Logged</span>
                </div>

                {consentBlocked ? (
                  <div className="banner banner-warning">{t.doctorDash.consentBlocked}</div>
                ) : !selected.patientId ? (
                  <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                    Walk-in guest token (no linked patient account yet).
                  </p>
                ) : patientRecords.length === 0 && patientRx.length === 0 ? (
                  <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                    {t.common.noData}
                  </p>
                ) : (
                  <div className="stack-sm">
                    {patientRecords.map((rec) => (
                      <div key={rec._id} className="card-muted">
                        <div className="row-between">
                          <strong style={{ fontSize: '0.88rem' }}>{rec.title}</strong>
                          <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                            {rec.date}
                          </span>
                        </div>
                        <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
                          {rec.summary}
                        </p>
                      </div>
                    ))}
                    {patientRx.map((rx) => (
                      <div key={rx._id} className="card-muted">
                        <div className="row-between">
                          <strong style={{ fontSize: '0.88rem' }}>Rx: {rx.diagnosis}</strong>
                          <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                            {rx.date}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: 2 }}>
                          {rx.medicines.map((m) => `${m.name} (${m.frequency})`).join(' · ')}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Write E-Prescription */}
              <form className="card stack-md" onSubmit={handleIssueRx}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <FilePlus2 size={18} color="var(--primary)" />
                  <h3>{t.doctorDash.writeRx}</h3>
                </div>

                <div className="grid-2">
                  <div className="field">
                    <label htmlFor="rx-diagnosis">{t.doctorDash.diagnosis}</label>
                    <input
                      id="rx-diagnosis"
                      className="input"
                      required
                      placeholder="e.g., Acute Viral Fever"
                      value={diagnosis}
                      onChange={(e) => setDiagnosis(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="rx-symptoms">{t.doctorDash.symptoms}</label>
                    <input
                      id="rx-symptoms"
                      className="input"
                      placeholder="e.g., Body ache, mild throat pain"
                      value={symptoms}
                      onChange={(e) => setSymptoms(e.target.value)}
                    />
                  </div>
                </div>

                <div className="stack-sm">
                  <div className="row-between">
                    <label style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--ink-secondary)' }}>
                      <Pill size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
                      {t.doctorDash.medicines}
                    </label>
                    <button
                      type="button"
                      className="btn btn-soft btn-sm"
                      onClick={() =>
                        setMedicines((prev) => [
                          ...prev,
                          { name: '', dosage: '1 tab', frequency: 'Once daily', duration: '5 days', notes: '' },
                        ])
                      }
                    >
                      {t.doctorDash.addMedicine}
                    </button>
                  </div>

                  {medicines.map((med, idx) => (
                    <div
                      key={idx}
                      style={{ display: 'grid', gridTemplateColumns: '1.4fr 0.8fr 1fr 0.8fr auto', gap: 8 }}
                    >
                      <input
                        className="input"
                        placeholder="Medicine name"
                        value={med.name}
                        onChange={(e) => updateMed(idx, 'name', e.target.value)}
                      />
                      <input
                        className="input"
                        placeholder="Dose"
                        value={med.dosage}
                        onChange={(e) => updateMed(idx, 'dosage', e.target.value)}
                      />
                      <input
                        className="input"
                        placeholder="Frequency"
                        value={med.frequency}
                        onChange={(e) => updateMed(idx, 'frequency', e.target.value)}
                      />
                      <input
                        className="input"
                        placeholder="Duration"
                        value={med.duration}
                        onChange={(e) => updateMed(idx, 'duration', e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setMedicines((prev) => prev.filter((_, i) => i !== idx))}
                        disabled={medicines.length === 1}
                        aria-label="Remove medicine"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="grid-2">
                  <div className="field">
                    <label htmlFor="rx-advice">{t.doctorDash.advice}</label>
                    <textarea
                      id="rx-advice"
                      className="textarea"
                      placeholder="Rest, hydration, dietary advice..."
                      value={advice}
                      onChange={(e) => setAdvice(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="rx-followup">{t.doctorDash.followUp}</label>
                    <input
                      id="rx-followup"
                      type="date"
                      className="input"
                      value={followUpDate}
                      onChange={(e) => setFollowUpDate(e.target.value)}
                    />
                  </div>
                </div>

                <button id="rx-save-btn" className="btn btn-primary btn-lg" disabled={busy}>
                  {busy ? t.common.loading : t.doctorDash.saveRx}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
