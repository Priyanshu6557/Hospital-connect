import { useEffect, useState } from 'react';
import {
  FastForward,
  Megaphone,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  UserPlus,
} from 'lucide-react';
import { apiRequest } from '../services/api';
import { useLang } from '../context/LangContext';
import { pickText } from '../i18n/translations';
import { TokenDisplay } from '../components/TokenDisplay';
import { StatusBadge } from '../components/StatusBadge';

export function ReceptionPage({ queues, onRefresh, notify }) {
  const { lang, t } = useLang();
  const [selectedDoctorId, setSelectedDoctorId] = useState(queues[0]?.doctorId || '');
  const [busy, setBusy] = useState(false);

  // Walk-in form
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [walkInAge, setWalkInAge] = useState('');
  const [walkInReason, setWalkInReason] = useState('');

  // Manual override & announcement
  const [manualToken, setManualToken] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!selectedDoctorId && queues.length > 0) {
      setSelectedDoctorId(queues[0].doctorId);
    }
  }, [queues, selectedDoctorId]);

  const activeQueue = queues.find((q) => q.doctorId === selectedDoctorId) || queues[0] || null;

  async function callAction(endpoint, body = {}, successMsg = '') {
    if (!activeQueue) return;
    setBusy(true);
    try {
      await apiRequest(`/api/queues/${activeQueue.doctorId}${endpoint}`, {
        method: endpoint === '' ? 'PATCH' : 'POST',
        body,
      });
      if (successMsg) notify(successMsg, 'success');
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleAddWalkIn(e) {
    e.preventDefault();
    if (!activeQueue) return;
    setBusy(true);
    try {
      const data = await apiRequest('/api/appointments', {
        method: 'POST',
        body: {
          doctorId: activeQueue.doctorId,
          patientName: walkInName,
          patientPhone: walkInPhone,
          patientAge: walkInAge ? Number(walkInAge) : null,
          reason: walkInReason,
          source: 'walkin',
        },
      });
      notify(`Walk-in Token #${data.appointment.tokenNumber} issued for ${walkInName}`, 'success');
      setWalkInName('');
      setWalkInPhone('');
      setWalkInAge('');
      setWalkInReason('');
      await onRefresh();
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
          <h1>{t.reception.title}</h1>
          <p className="page-subtitle">{t.reception.subtitle}</p>
        </div>
      </div>

      {/* Doctor Picker */}
      <div className="row-wrap">
        {queues.map((q) => (
          <button
            key={q.doctorId}
            className={`btn ${activeQueue?.doctorId === q.doctorId ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setSelectedDoctorId(q.doctorId)}
          >
            <span>{pickText(q.doctorName, q.doctorNameHi, lang)}</span>
            <span className="badge badge-neutral" style={{ marginLeft: 4 }}>
              {q.waitingCount} {t.hero.waiting}
            </span>
          </button>
        ))}
      </div>

      {activeQueue && (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          {/* Left: ONE-TAP Controls + Board */}
          <div className="stack-md">
            <TokenDisplay queue={activeQueue} />

            <div className="card stack-md">
              <button
                id="reception-next-btn"
                className="btn btn-primary btn-xl btn-block"
                disabled={busy}
                onClick={() => callAction('/next', {}, 'Next token called live!')}
              >
                <FastForward size={22} />
                <span>{t.reception.callNext}</span>
              </button>

              <div className="grid-3" style={{ gap: 10 }}>
                <button
                  className="btn btn-secondary"
                  disabled={busy}
                  onClick={() => callAction('/recall', {}, 'Token recalled!')}
                >
                  <RotateCcw size={16} />
                  <span>{t.reception.recallCurrent}</span>
                </button>
                <button
                  className="btn btn-secondary"
                  disabled={busy}
                  onClick={() => callAction('/skip', {}, 'Skipped current token')}
                >
                  <SkipForward size={16} />
                  <span>{t.reception.skipCurrent}</span>
                </button>
                <button
                  className={`btn ${activeQueue.status === 'paused' ? 'btn-soft' : 'btn-secondary'}`}
                  disabled={busy}
                  onClick={() =>
                    callAction(
                      '',
                      { status: activeQueue.status === 'paused' ? 'active' : 'paused' },
                      activeQueue.status === 'paused' ? 'OPD resumed' : 'OPD paused'
                    )
                  }
                >
                  {activeQueue.status === 'paused' ? <Play size={16} /> : <Pause size={16} />}
                  <span>
                    {activeQueue.status === 'paused'
                      ? t.reception.resumeQueue
                      : t.reception.pauseQueue}
                  </span>
                </button>
              </div>
            </div>

            {/* Manual Override + Announcement */}
            <div className="card stack-md">
              <h3>{t.reception.manualOverride}</h3>
              <p style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                {t.reception.manualHint}
              </p>

              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="number"
                  min={0}
                  className="input mono"
                  placeholder={`Current: ${activeQueue.currentToken}`}
                  value={manualToken}
                  onChange={(e) => setManualToken(e.target.value)}
                />
                <button
                  className="btn btn-soft"
                  disabled={busy || manualToken === ''}
                  onClick={() => {
                    callAction('', { currentToken: Number(manualToken) }, `Set token #${manualToken}`);
                    setManualToken('');
                  }}
                >
                  {t.reception.setToken}
                </button>
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  className="input"
                  placeholder={t.reception.noticePlaceholder}
                  value={notice}
                  onChange={(e) => setNotice(e.target.value)}
                />
                <button
                  className="btn btn-secondary"
                  disabled={busy}
                  onClick={() => {
                    callAction('', { manualNote: notice }, 'Notice updated on live board');
                    setNotice('');
                  }}
                >
                  <Megaphone size={15} />
                  <span>{t.reception.saveNotice}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right: Walk-in Form + Queue List */}
          <div className="stack-md">
            <form className="card stack-md" onSubmit={handleAddWalkIn}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <UserPlus size={18} color="var(--primary)" />
                <h3>{t.reception.walkInTitle}</h3>
              </div>

              <div className="grid-2">
                <div className="field">
                  <label htmlFor="walkin-name">{t.reception.patientName}</label>
                  <input
                    id="walkin-name"
                    className="input"
                    required
                    value={walkInName}
                    onChange={(e) => setWalkInName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="walkin-phone">{t.reception.phone}</label>
                  <input
                    id="walkin-phone"
                    className="input mono"
                    type="tel"
                    placeholder="9876543210"
                    value={walkInPhone}
                    onChange={(e) => setWalkInPhone(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid-2">
                <div className="field">
                  <label htmlFor="walkin-age">{t.reception.age}</label>
                  <input
                    id="walkin-age"
                    className="input"
                    type="number"
                    min={0}
                    max={120}
                    value={walkInAge}
                    onChange={(e) => setWalkInAge(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="walkin-reason">{t.reception.reason}</label>
                  <input
                    id="walkin-reason"
                    className="input"
                    value={walkInReason}
                    onChange={(e) => setWalkInReason(e.target.value)}
                  />
                </div>
              </div>

              <button id="walkin-submit-btn" className="btn btn-primary btn-block" disabled={busy}>
                <UserPlus size={16} />
                <span>{t.reception.issueWalkIn}</span>
              </button>
            </form>

            <div className="card stack-sm">
              <h3>{t.reception.queueList}</h3>
              {(!activeQueue.appointments || activeQueue.appointments.length === 0) ? (
                <div className="empty-state">{t.queue.noTokens}</div>
              ) : (
                <div className="stack-sm">
                  {activeQueue.appointments.map((appt) => (
                    <div
                      key={appt._id}
                      className={`queue-row ${appt.status === 'serving' ? 'serving' : ''} ${appt.status === 'completed' ? 'completed' : ''}`}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div className="token-chip">#{String(appt.tokenNumber).padStart(2, '0')}</div>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                            {appt.patientName || 'Walk-in'}
                          </div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                            {appt.source === 'walkin' ? 'Walk-in' : 'Online'}
                            {appt.patientAge ? ` · ${appt.patientAge}y` : ''}
                            {appt.reason ? ` · ${appt.reason}` : ''}
                          </div>
                        </div>
                      </div>
                      <div className="row-wrap" style={{ gap: 6 }}>
                        <StatusBadge status={appt.status} />
                        {appt.status === 'skipped' && (
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={() =>
                              callAction('/recall', { appointmentId: appt._id }, `Recalled #${appt.tokenNumber}`)
                            }
                          >
                            {t.reception.recallCurrent}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
