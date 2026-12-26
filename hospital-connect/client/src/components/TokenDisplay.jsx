import { useLang } from '../context/LangContext';
import { pickText } from '../i18n/translations';
import { Megaphone } from 'lucide-react';

function formatToken(num) {
  if (!num || num <= 0) return '—';
  return String(num).padStart(2, '0');
}

export function TokenDisplay({ queue, tvMode = false }) {
  const { lang, t } = useLang();

  if (!queue) return null;

  const doctorName = pickText(queue.doctorName, queue.doctorNameHi, lang);
  const dept = pickText(queue.department, queue.departmentHi, lang);
  const hospital = pickText(queue.hospitalName, queue.hospitalNameHi, lang);

  return (
    <div className={`token-board ${tvMode ? 'tv-mode' : ''}`}>
      <div className="token-board-header">
        <div>
          <div className="token-board-label">{t.queue.nowServing}</div>
          <h3 style={{ color: '#fff', fontSize: tvMode ? '1.8rem' : '1.2rem', marginTop: 4 }}>
            {doctorName}
          </h3>
          <p style={{ color: '#a9cec8', fontSize: tvMode ? '1.05rem' : '0.84rem', marginTop: 2 }}>
            {dept} · {hospital} · {t.doctors.room} {queue.roomNumber}
          </p>
        </div>

        <span
          className="badge"
          style={{
            background:
              queue.status === 'active'
                ? 'rgba(21, 122, 85, 0.35)'
                : queue.status === 'paused'
                  ? 'rgba(181, 97, 20, 0.4)'
                  : 'rgba(255,255,255,0.14)',
            color: queue.status === 'active' ? '#8ef0c7' : '#ffd8a8',
          }}
        >
          {queue.status === 'active'
            ? t.queue.active
            : queue.status === 'paused'
              ? t.queue.paused
              : t.queue.closed}
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 16 }}>
        <div className="token-number-xl">#{formatToken(queue.servingToken || queue.currentToken)}</div>
        <div style={{ textAlign: 'right' }}>
          <div className="token-board-label">{t.queue.upNext}</div>
          <div
            className="mono"
            style={{ fontSize: tvMode ? '2.6rem' : '1.85rem', fontWeight: 700, color: '#9ee6d9' }}
          >
            #{formatToken(queue.nextToken)}
          </div>
        </div>
      </div>

      {queue.manualNote ? (
        <div
          style={{
            marginTop: 16,
            padding: '10px 12px',
            borderRadius: 10,
            background: 'rgba(255, 255, 255, 0.08)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: tvMode ? '1.05rem' : '0.84rem',
            color: '#e5f5f2',
          }}
        >
          <Megaphone size={16} style={{ flexShrink: 0, color: '#9ee6d9' }} />
          <span>{queue.manualNote}</span>
        </div>
      ) : null}

      <div className="token-metrics">
        <div>
          <div className="token-metric-val">{queue.waitingCount ?? 0}</div>
          <div className="token-metric-key">{t.queue.waitingCount}</div>
        </div>
        <div>
          <div className="token-metric-val">{queue.completedCount ?? 0}</div>
          <div className="token-metric-key">{t.queue.completedCount}</div>
        </div>
        <div>
          <div className="token-metric-val">
            {queue.estWaitPerNewPatient ?? 0} {t.hero.min}
          </div>
          <div className="token-metric-key">{t.queue.estWaitNew}</div>
        </div>
      </div>
    </div>
  );
}
