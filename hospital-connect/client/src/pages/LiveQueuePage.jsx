import { useEffect, useState } from 'react';
import { Monitor, RefreshCw } from 'lucide-react';
import { useLang } from '../context/LangContext';
import { pickText } from '../i18n/translations';
import { TokenDisplay } from '../components/TokenDisplay';
import { StatusBadge } from '../components/StatusBadge';

export function LiveQueuePage({ queues, initialDoctorId, onRefresh }) {
  const { lang, t } = useLang();
  const [selectedId, setSelectedId] = useState(initialDoctorId || queues[0]?.doctorId || '');
  const [tvMode, setTvMode] = useState(false);

  useEffect(() => {
    if (initialDoctorId) setSelectedId(initialDoctorId);
    else if (!selectedId && queues.length > 0) setSelectedId(queues[0].doctorId);
  }, [initialDoctorId, queues, selectedId]);

  const activeQueue = queues.find((q) => q.doctorId === selectedId) || queues[0] || null;

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1>{t.queue.title}</h1>
          <p className="page-subtitle">{t.queue.subtitle}</p>
        </div>

        <div className="row-wrap">
          <button className="btn btn-secondary btn-sm" onClick={onRefresh}>
            <RefreshCw size={15} />
            <span>{t.common.refresh}</span>
          </button>
          <button
            id="toggle-tv-mode-btn"
            className={`btn btn-sm ${tvMode ? 'btn-primary' : 'btn-soft'}`}
            onClick={() => setTvMode((v) => !v)}
          >
            <Monitor size={15} />
            <span>{tvMode ? t.queue.exitTv : t.queue.tvMode}</span>
          </button>
        </div>
      </div>

      {/* Doctor Selector */}
      <div className="row-wrap">
        {queues.map((q) => (
          <button
            key={q.doctorId}
            className={`btn ${activeQueue?.doctorId === q.doctorId ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setSelectedId(q.doctorId)}
          >
            <span>{pickText(q.doctorName, q.doctorNameHi, lang)}</span>
            <span className="mono" style={{ opacity: 0.85 }}>
              #{String(q.servingToken || q.currentToken || 0).padStart(2, '0')}
            </span>
          </button>
        ))}
      </div>

      {activeQueue ? (
        <div
          className={tvMode ? 'stack-md' : 'grid-2'}
          style={{ alignItems: tvMode ? 'stretch' : 'start' }}
        >
          <TokenDisplay queue={activeQueue} tvMode={tvMode} />

          <div className="card stack-sm">
            <div className="row-between">
              <h3>{t.queue.queueOrder}</h3>
              <span className="badge badge-neutral">
                {activeQueue.totalCount} {lang === 'hi' ? 'टोकन' : 'tokens'}
              </span>
            </div>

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
                          {appt.patientName || `${lang === 'hi' ? 'मरीज़' : 'Patient'} ${appt.initials || ''}`}
                        </div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                          {appt.source === 'walkin' ? 'Walk-in' : 'Online'}
                        </div>
                      </div>
                    </div>
                    <StatusBadge status={appt.status} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="card empty-state">{t.common.loading}</div>
      )}
    </div>
  );
}
