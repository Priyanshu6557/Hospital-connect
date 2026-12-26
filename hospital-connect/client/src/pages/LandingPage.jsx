import {
  Activity,
  ArrowRight,
  BedDouble,
  Clock,
  Droplets,
  FileText,
  Hospital,
  MapPin,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { useLang } from '../context/LangContext';
import { pickText } from '../i18n/translations';

export function LandingPage({ queues, hospitals, onNavigate }) {
  const { lang, t } = useLang();
  const featuredQueue = queues[0] || null;

  const totalBeds = hospitals.reduce((s, h) => s + (h.resources?.generalBedsAvailable || 0), 0);
  const totalIcu = hospitals.reduce((s, h) => s + (h.resources?.icuBedsAvailable || 0), 0);
  const totalAmb = hospitals.reduce((s, h) => s + (h.resources?.ambulancesAvailable || 0), 0);

  return (
    <div className="stack-lg">
      {/* Hero */}
      <section className="hero-grid">
        <div>
          <h1 className="hero-title">{t.hero.title}</h1>
          <p className="hero-lead">{t.hero.subtitle}</p>

          <div className="hero-cta-row">
            <button
              id="hero-book-btn"
              className="btn btn-primary btn-lg"
              onClick={() => onNavigate('doctors')}
            >
              <Stethoscope size={19} />
              <span>{t.hero.bookBtn}</span>
              <ArrowRight size={18} />
            </button>

            <button
              id="hero-queue-btn"
              className="btn btn-secondary btn-lg"
              onClick={() => onNavigate('queue')}
            >
              <Activity size={18} />
              <span>{t.hero.trackBtn}</span>
            </button>

            <button
              id="hero-emergency-btn"
              className="btn btn-danger-soft btn-lg"
              onClick={() => onNavigate('resources')}
            >
              <BedDouble size={18} />
              <span>{t.hero.emergencyBtn}</span>
            </button>
          </div>

          <div
            className="grid-3"
            style={{ marginTop: 28, gap: 12, maxWidth: 520 }}
          >
            <div className="card-muted">
              <div className="mono" style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--primary)' }}>
                {totalBeds}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>{t.resources.generalBeds}</div>
            </div>
            <div className="card-muted">
              <div className="mono" style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--info)' }}>
                {totalIcu}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>{t.resources.icuBeds}</div>
            </div>
            <div className="card-muted">
              <div className="mono" style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--danger)' }}>
                {totalAmb}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>{t.resources.ambulances}</div>
            </div>
          </div>
        </div>

        <div className="hero-visual">
          <img
            src="/clinic-hero.jpg"
            alt="Clean modern Indian community clinic reception and waiting area"
          />
          {featuredQueue && (
            <div className="hero-overlay-card">
              <div>
                <div
                  style={{
                    fontSize: '0.72rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    color: 'var(--primary)',
                    fontWeight: 700,
                  }}
                >
                  {t.hero.nowServing} · {featuredQueue.roomNumber}
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.96rem', marginTop: 2 }}>
                  {pickText(featuredQueue.doctorName, featuredQueue.doctorNameHi, lang)}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                  {featuredQueue.waitingCount} {t.hero.waiting} · ~{featuredQueue.estWaitPerNewPatient}{' '}
                  {t.hero.min}
                </div>
              </div>
              <div
                className="mono"
                style={{
                  background: '#0d2a26',
                  color: '#fff',
                  borderRadius: 12,
                  padding: '8px 14px',
                  fontSize: '1.55rem',
                  fontWeight: 700,
                }}
              >
                #{String(featuredQueue.servingToken || featuredQueue.currentToken || 0).padStart(2, '0')}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Core Capabilities */}
      <section className="grid-4">
        <div className="card stack-sm">
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              background: 'var(--primary-soft)',
              color: 'var(--primary)',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <Clock size={19} />
          </div>
          <h3>{t.quickFeatures.f1Title}</h3>
          <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
            {t.quickFeatures.f1Desc}
          </p>
        </div>

        <div className="card stack-sm">
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              background: 'var(--success-soft)',
              color: 'var(--success)',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <Activity size={19} />
          </div>
          <h3>{t.quickFeatures.f2Title}</h3>
          <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
            {t.quickFeatures.f2Desc}
          </p>
        </div>

        <div className="card stack-sm">
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              background: 'var(--info-soft)',
              color: 'var(--info)',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <FileText size={19} />
          </div>
          <h3>{t.quickFeatures.f3Title}</h3>
          <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
            {t.quickFeatures.f3Desc}
          </p>
        </div>

        <div className="card stack-sm">
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              background: 'var(--danger-soft)',
              color: 'var(--danger)',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <Droplets size={19} />
          </div>
          <h3>{t.quickFeatures.f4Title}</h3>
          <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
            {t.quickFeatures.f4Desc}
          </p>
        </div>
      </section>

      {/* Connected Hospitals Live Snapshot */}
      <section className="stack-md">
        <div className="row-between">
          <h2>{lang === 'hi' ? 'जुड़े हुए अस्पताल और क्लिनिक' : 'Connected Clinics & Hospitals'}</h2>
          <button className="btn btn-soft btn-sm" onClick={() => onNavigate('resources')}>
            <span>{t.resources.bloodBank}</span>
            <ArrowRight size={14} />
          </button>
        </div>

        <div className="grid-3">
          {hospitals.map((h) => (
            <div key={h._id} className="card card-interactive stack-sm">
              <div className="row-between">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Hospital size={18} color="var(--primary)" />
                  <h3 style={{ fontSize: '1rem' }}>{pickText(h.name, h.nameHi, lang)}</h3>
                </div>
                {h.isOpen24x7 && <span className="badge badge-success">24×7</span>}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.83rem', color: 'var(--ink-muted)' }}>
                <MapPin size={14} />
                <span>{pickText(h.address, h.addressHi, lang)}</span>
              </div>

              {h.resources && (
                <div className="row-wrap" style={{ marginTop: 6 }}>
                  <span className="badge badge-primary">
                    {t.resources.generalBeds}: {h.resources.generalBedsAvailable}/{h.resources.generalBedsTotal}
                  </span>
                  <span
                    className={`badge ${h.resources.icuBedsAvailable > 0 ? 'badge-info' : 'badge-danger'}`}
                  >
                    ICU: {h.resources.icuBedsAvailable}/{h.resources.icuBedsTotal}
                  </span>
                </div>
              )}

              <div className="row-between" style={{ marginTop: 'auto', paddingTop: 10 }}>
                <span style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                  <ShieldCheck size={14} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                  {h.doctorCount} {lang === 'hi' ? 'डॉक्टर' : 'doctors'}
                </span>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => onNavigate('doctors')}
                >
                  {t.doctors.bookToken}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
