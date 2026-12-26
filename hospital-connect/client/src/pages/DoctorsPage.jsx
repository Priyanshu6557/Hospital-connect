import { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Clock, Hospital, MapPin, Search, X } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';
import { pickText } from '../i18n/translations';

function getToday() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function DoctorsPage({ doctors, hospitals, onNavigate, onRefresh, notify }) {
  const { user } = useAuth();
  const { lang, t } = useLang();

  const [search, setSearch] = useState('');
  const [hospitalFilter, setHospitalFilter] = useState('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [availableOnly, setAvailableOnly] = useState(false);

  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [bookingDate, setBookingDate] = useState(getToday());
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedAppt, setConfirmedAppt] = useState(null);

  const departments = useMemo(() => {
    const set = new Set(doctors.map((d) => d.department));
    return Array.from(set).sort();
  }, [doctors]);

  const filtered = useMemo(() => {
    return doctors.filter((doc) => {
      if (hospitalFilter !== 'all' && doc.hospitalId !== hospitalFilter) return false;
      if (deptFilter !== 'all' && doc.department !== deptFilter) return false;
      if (availableOnly && !doc.isAvailableToday) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${doc.name} ${doc.nameHi || ''} ${doc.department} ${doc.departmentHi || ''} ${doc.hospital?.name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [doctors, hospitalFilter, deptFilter, availableOnly, search]);

  async function handleConfirmBooking(e) {
    e.preventDefault();
    if (!user) {
      notify(t.doctors.loginToBook, 'warning');
      onNavigate('login');
      return;
    }
    setSubmitting(true);
    try {
      const data = await apiRequest('/api/appointments', {
        method: 'POST',
        body: {
          doctorId: selectedDoctor._id,
          date: bookingDate,
          reason,
        },
      });
      setConfirmedAppt(data.appointment);
      notify(`${t.doctors.bookingSuccess} Token #${data.appointment.tokenNumber}`, 'success');
      onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1>{t.doctors.title}</h1>
          <p className="page-subtitle">{t.doctors.subtitle}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="card" style={{ padding: 16 }}>
        <div className="filter-bar" style={{ marginBottom: 0 }}>
          <div className="field">
            <label htmlFor="doc-search">{lang === 'hi' ? 'खोजें' : 'Search'}</label>
            <div style={{ position: 'relative' }}>
              <Search
                size={16}
                style={{
                  position: 'absolute',
                  left: 11,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--ink-muted)',
                }}
              />
              <input
                id="doc-search"
                className="input"
                style={{ paddingLeft: 34 }}
                placeholder={t.doctors.searchPlaceholder}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="doc-hospital">{t.doctors.allHospitals}</label>
            <select
              id="doc-hospital"
              className="select"
              value={hospitalFilter}
              onChange={(e) => setHospitalFilter(e.target.value)}
            >
              <option value="all">{t.doctors.allHospitals}</option>
              {hospitals.map((h) => (
                <option key={h._id} value={h._id}>
                  {pickText(h.name, h.nameHi, lang)}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="doc-dept">{t.doctors.allDepartments}</label>
            <select
              id="doc-dept"
              className="select"
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
            >
              <option value="all">{t.doctors.allDepartments}</option>
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className={`btn ${availableOnly ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setAvailableOnly((v) => !v)}
          >
            {t.doctors.availableOnly}
          </button>
        </div>
      </div>

      {/* Doctor Cards */}
      {filtered.length === 0 ? (
        <div className="card empty-state">{t.common.noData}</div>
      ) : (
        <div className="grid-3">
          {filtered.map((doc) => (
            <div key={doc._id} className="card card-interactive stack-sm" style={{ display: 'flex' }}>
              <div className="row-between" style={{ alignItems: 'flex-start' }}>
                <div>
                  <h3 style={{ fontSize: '1.05rem' }}>{pickText(doc.name, doc.nameHi, lang)}</h3>
                  <div style={{ color: 'var(--primary)', fontWeight: 600, fontSize: '0.84rem', marginTop: 2 }}>
                    {pickText(doc.department, doc.departmentHi, lang)}
                  </div>
                </div>
                <span className={`badge ${doc.isAvailableToday ? 'badge-success' : 'badge-neutral'}`}>
                  {doc.isAvailableToday ? t.doctors.availableOnly : t.doctors.unavailable}
                </span>
              </div>

              <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                {doc.qualification} · {doc.experienceYears} {t.doctors.exp}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.83rem', color: 'var(--ink-secondary)' }}>
                <Hospital size={14} color="var(--primary)" />
                <span>{pickText(doc.hospital?.name, doc.hospital?.nameHi, lang)}</span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Clock size={13} />
                  {doc.timing}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <MapPin size={13} />
                  {doc.roomNumber}
                </span>
              </div>

              <div className="card-muted row-between" style={{ padding: '10px 12px', marginTop: 6 }}>
                <div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
                    {t.doctors.currentToken}
                  </div>
                  <div className="mono" style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--primary)' }}>
                    #{String(doc.queue?.currentToken || 0).padStart(2, '0')}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--ink-secondary)' }}>
                    {doc.queue?.waitingCount || 0} {t.doctors.waitingNow}
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                    ~{doc.queue?.estWaitMinutes || 0} {t.hero.min} · ₹{doc.consultationFee}
                  </div>
                </div>
              </div>

              <div className="row-between" style={{ marginTop: 'auto', paddingTop: 8 }}>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => onNavigate('queue', { doctorId: doc._id })}
                >
                  {t.nav.queue}
                </button>
                <button
                  id={`book-doc-${doc._id}`}
                  className="btn btn-primary btn-sm"
                  disabled={!doc.isAvailableToday}
                  onClick={() => {
                    if (!user) {
                      notify(t.doctors.loginToBook, 'warning');
                      onNavigate('login');
                      return;
                    }
                    setConfirmedAppt(null);
                    setReason('');
                    setBookingDate(getToday());
                    setSelectedDoctor(doc);
                  }}
                >
                  {t.doctors.bookToken}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Booking Modal */}
      {selectedDoctor && (
        <div className="modal-backdrop" onClick={() => setSelectedDoctor(null)}>
          <div className="modal-panel stack-md" onClick={(e) => e.stopPropagation()}>
            <div className="row-between">
              <div>
                <h2 style={{ fontSize: '1.25rem' }}>{t.doctors.confirmBooking}</h2>
                <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                  {pickText(selectedDoctor.name, selectedDoctor.nameHi, lang)} ·{' '}
                  {pickText(selectedDoctor.department, selectedDoctor.departmentHi, lang)}
                </p>
              </div>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setSelectedDoctor(null)}
                aria-label={t.common.close}
              >
                <X size={16} />
              </button>
            </div>

            {confirmedAppt ? (
              <div className="stack-md" style={{ textAlign: 'center', padding: '12px 0' }}>
                <CheckCircle2 size={44} color="var(--success)" style={{ margin: '0 auto' }} />
                <h3>{t.doctors.bookingSuccess}</h3>
                <div
                  className="mono"
                  style={{
                    fontSize: '3rem',
                    fontWeight: 800,
                    color: '#fff',
                    background: '#0d2a26',
                    borderRadius: 16,
                    padding: '14px 28px',
                    display: 'inline-block',
                    margin: '0 auto',
                  }}
                >
                  #{String(confirmedAppt.tokenNumber).padStart(2, '0')}
                </div>
                <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                  {confirmedAppt.hospitalName} · {t.doctors.room} {confirmedAppt.roomNumber} ·{' '}
                  {confirmedAppt.date}
                </p>
                <div className="row-wrap" style={{ justifyContent: 'center' }}>
                  <button
                    className="btn btn-primary"
                    onClick={() => {
                      const docId = selectedDoctor._id;
                      setSelectedDoctor(null);
                      onNavigate('queue', { doctorId: docId });
                    }}
                  >
                    {t.hero.trackBtn}
                  </button>
                  <button
                    className="btn btn-secondary"
                    onClick={() => {
                      setSelectedDoctor(null);
                      onNavigate('visits');
                    }}
                  >
                    {t.nav.visits}
                  </button>
                </div>
              </div>
            ) : (
              <form className="stack-md" onSubmit={handleConfirmBooking}>
                <div className="card-muted row-between">
                  <div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                      {t.doctors.currentToken}
                    </div>
                    <div className="mono" style={{ fontWeight: 700, fontSize: '1.1rem' }}>
                      #{String(selectedDoctor.queue?.currentToken || 0).padStart(2, '0')}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>{t.doctors.fee}</div>
                    <div className="mono" style={{ fontWeight: 700, fontSize: '1.1rem' }}>
                      ₹{selectedDoctor.consultationFee}
                    </div>
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="book-date">
                    <Calendar size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
                    {t.doctors.dateLabel}
                  </label>
                  <input
                    id="book-date"
                    type="date"
                    className="input"
                    value={bookingDate}
                    min={getToday()}
                    onChange={(e) => setBookingDate(e.target.value)}
                    required
                  />
                </div>

                <div className="field">
                  <label htmlFor="book-reason">{t.doctors.reasonLabel}</label>
                  <textarea
                    id="book-reason"
                    className="textarea"
                    placeholder={t.doctors.reasonPlaceholder}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </div>

                <div className="row-between">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setSelectedDoctor(null)}
                  >
                    {t.common.cancel}
                  </button>
                  <button
                    id="confirm-booking-btn"
                    type="submit"
                    className="btn btn-primary btn-lg"
                    disabled={submitting}
                  >
                    {submitting ? t.common.loading : t.doctors.confirmBooking}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
