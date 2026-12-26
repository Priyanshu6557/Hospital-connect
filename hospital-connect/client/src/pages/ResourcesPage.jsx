import { useState } from 'react';
import { Ambulance, BedDouble, Droplets, Hospital, MapPin, Phone, Siren } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';
import { pickText } from '../i18n/translations';
import { StatusBadge } from '../components/StatusBadge';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];

export function ResourcesPage({ hospitals, emergencies, onRefresh, notify }) {
  const { user } = useAuth();
  const { lang, t } = useLang();

  const isStaff = user && ['admin', 'receptionist', 'doctor'].includes(user.role);
  const canEditStock = user && ['admin', 'receptionist'].includes(user.role);

  // SOS Form
  const [patientName, setPatientName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [type, setType] = useState('ambulance');
  const [bloodGroupNeeded, setBloodGroupNeeded] = useState('O+');
  const [hospitalId, setHospitalId] = useState(hospitals[0]?._id || '');
  const [location, setLocation] = useState('');
  const [severity, setSeverity] = useState('critical');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  // Stock editor modal
  const [editingHospital, setEditingHospital] = useState(null);
  const [stockDraft, setStockDraft] = useState(null);

  async function handleSendSos(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/api/emergencies', {
        method: 'POST',
        body: {
          patientName,
          phone,
          type,
          bloodGroupNeeded: type === 'blood_urgent' ? bloodGroupNeeded : '',
          hospitalId,
          location,
          severity,
          notes,
        },
      });
      notify('Emergency request broadcast to hospitals!', 'success');
      setLocation('');
      setNotes('');
      onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateEmergency(id, status) {
    try {
      await apiRequest(`/api/emergencies/${id}`, {
        method: 'PATCH',
        body: {
          status,
          ...(status === 'dispatched' ? { assignedUnit: 'AMB-108', etaMinutes: 8 } : {}),
        },
      });
      notify(`Request updated to ${status}`, 'success');
      onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  function openStockEditor(hospital) {
    setEditingHospital(hospital);
    setStockDraft({
      generalBedsAvailable: hospital.resources?.generalBedsAvailable ?? 0,
      icuBedsAvailable: hospital.resources?.icuBedsAvailable ?? 0,
      oxygenBedsAvailable: hospital.resources?.oxygenBedsAvailable ?? 0,
      ventilatorsAvailable: hospital.resources?.ventilatorsAvailable ?? 0,
      ambulancesAvailable: hospital.resources?.ambulancesAvailable ?? 0,
      bloodStock: { ...(hospital.resources?.bloodStock || {}) },
    });
  }

  async function handleSaveStock(e) {
    e.preventDefault();
    if (!editingHospital) return;
    setBusy(true);
    try {
      await apiRequest(`/api/hospitals/${editingHospital._id}/resources`, {
        method: 'PATCH',
        body: stockDraft,
      });
      notify(`Updated stock for ${editingHospital.name}`, 'success');
      setEditingHospital(null);
      setStockDraft(null);
      onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1>{t.resources.title}</h1>
          <p className="page-subtitle">{t.resources.subtitle}</p>
        </div>
        <a href="tel:108" className="btn btn-danger">
          <Phone size={16} />
          <span>108 Ambulance</span>
        </a>
      </div>

      {/* Live Hospital Beds & Blood Bank */}
      <div className="grid-3">
        {hospitals.map((h) => {
          const r = h.resources;
          return (
            <div key={h._id} className="card stack-md">
              <div className="row-between" style={{ alignItems: 'flex-start' }}>
                <div>
                  <h3 style={{ fontSize: '1.02rem' }}>
                    <Hospital size={16} color="var(--primary)" style={{ verticalAlign: '-2px', marginRight: 6 }} />
                    {pickText(h.name, h.nameHi, lang)}
                  </h3>
                  <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: 2 }}>
                    <MapPin size={12} style={{ verticalAlign: '-1px', marginRight: 4 }} />
                    {h.city || h.address}
                  </div>
                </div>
                {canEditStock && (
                  <button
                    className="btn btn-soft btn-sm"
                    onClick={() => openStockEditor(h)}
                  >
                    {t.resources.updateStock}
                  </button>
                )}
              </div>

              {r && (
                <>
                  <div className="grid-2" style={{ gap: 8 }}>
                    <div className="card-muted" style={{ padding: '10px 12px' }}>
                      <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                        <BedDouble size={12} style={{ verticalAlign: '-1px', marginRight: 4 }} />
                        {t.resources.generalBeds}
                      </div>
                      <div className="mono" style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--primary)' }}>
                        {r.generalBedsAvailable} / {r.generalBedsTotal}
                      </div>
                    </div>

                    <div className="card-muted" style={{ padding: '10px 12px' }}>
                      <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                        {t.resources.icuBeds}
                      </div>
                      <div
                        className="mono"
                        style={{
                          fontSize: '1.25rem',
                          fontWeight: 700,
                          color: r.icuBedsAvailable > 0 ? 'var(--info)' : 'var(--danger)',
                        }}
                      >
                        {r.icuBedsAvailable} / {r.icuBedsTotal}
                      </div>
                    </div>

                    <div className="card-muted" style={{ padding: '10px 12px' }}>
                      <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                        {t.resources.oxygenBeds}
                      </div>
                      <div className="mono" style={{ fontSize: '1.1rem', fontWeight: 700 }}>
                        {r.oxygenBedsAvailable}
                      </div>
                    </div>

                    <div className="card-muted" style={{ padding: '10px 12px' }}>
                      <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                        <Ambulance size={12} style={{ verticalAlign: '-1px', marginRight: 4 }} />
                        {t.resources.ambulances}
                      </div>
                      <div className="mono" style={{ fontSize: '1.1rem', fontWeight: 700 }}>
                        {r.ambulancesAvailable}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div
                      style={{
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        color: 'var(--ink-secondary)',
                        marginBottom: 8,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 5,
                      }}
                    >
                      <Droplets size={13} color="var(--danger)" />
                      {t.resources.bloodBank}
                    </div>
                    <div className="blood-grid">
                      {BLOOD_GROUPS.map((bg) => {
                        const count = r.bloodStock?.[bg] ?? 0;
                        const cls = count === 0 ? 'empty' : count <= 2 ? 'low' : '';
                        return (
                          <div key={bg} className={`blood-cell ${cls}`}>
                            <div className="blood-group">{bg}</div>
                            <div className="blood-count">{count}u</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* Emergency SOS Request + Live Dispatch Board */}
      <div className="grid-2" style={{ alignItems: 'start' }}>
        <form className="card stack-md" onSubmit={handleSendSos}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Siren size={20} color="var(--danger)" />
            <h2>{t.resources.sosTitle}</h2>
          </div>

          <div className="grid-2">
            <div className="field">
              <label htmlFor="sos-name">{t.reception.patientName}</label>
              <input
                id="sos-name"
                className="input"
                required
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="sos-phone">{t.reception.phone}</label>
              <input
                id="sos-phone"
                className="input mono"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          </div>

          <div className="grid-2">
            <div className="field">
              <label htmlFor="sos-type">{t.resources.requestType}</label>
              <select
                id="sos-type"
                className="select"
                value={type}
                onChange={(e) => setType(e.target.value)}
              >
                <option value="ambulance">Ambulance Dispatch</option>
                <option value="icu_bed">Urgent ICU Bed</option>
                <option value="blood_urgent">Urgent Blood Units</option>
                <option value="trauma">Trauma / Accident</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="sos-severity">{t.resources.severity}</label>
              <select
                id="sos-severity"
                className="select"
                value={severity}
                onChange={(e) => setSeverity(e.target.value)}
              >
                <option value="critical">Critical</option>
                <option value="urgent">Urgent</option>
                <option value="moderate">Moderate</option>
              </select>
            </div>
          </div>

          {type === 'blood_urgent' && (
            <div className="field">
              <label htmlFor="sos-blood">{t.resources.bloodNeeded}</label>
              <select
                id="sos-blood"
                className="select"
                value={bloodGroupNeeded}
                onChange={(e) => setBloodGroupNeeded(e.target.value)}
              >
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="field">
            <label htmlFor="sos-hospital">Preferred Hospital</label>
            <select
              id="sos-hospital"
              className="select"
              value={hospitalId}
              onChange={(e) => setHospitalId(e.target.value)}
            >
              {hospitals.map((h) => (
                <option key={h._id} value={h._id}>
                  {pickText(h.name, h.nameHi, lang)}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="sos-location">{t.resources.pickupLocation}</label>
            <input
              id="sos-location"
              className="input"
              required
              placeholder="House/street, landmark, town..."
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="sos-notes">{t.reception.reason}</label>
            <textarea
              id="sos-notes"
              className="textarea"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <button id="sos-submit-btn" className="btn btn-danger btn-lg btn-block" disabled={busy}>
            <Siren size={18} />
            <span>{t.resources.sosBtn}</span>
          </button>
        </form>

        <div className="card stack-sm">
          <div className="row-between">
            <h3>{t.resources.activeRequests}</h3>
            <span className="badge badge-danger">{emergencies.length}</span>
          </div>

          {emergencies.length === 0 ? (
            <div className="empty-state">{t.common.noData}</div>
          ) : (
            <div className="stack-sm">
              {emergencies.map((em) => (
                <div key={em._id} className="card-muted stack-sm">
                  <div className="row-between">
                    <div>
                      <strong>{em.patientName}</strong>{' '}
                      <span className="badge badge-neutral">{em.type.replace('_', ' ')}</span>
                      {em.bloodGroupNeeded && (
                        <span className="badge badge-danger" style={{ marginLeft: 4 }}>
                          {em.bloodGroupNeeded}
                        </span>
                      )}
                    </div>
                    <StatusBadge status={em.status} />
                  </div>
                  <div style={{ fontSize: '0.83rem', color: 'var(--ink-secondary)' }}>
                    <MapPin size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                    {em.location}
                  </div>
                  <div className="mono" style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                    {em.phone}
                    {em.assignedUnit ? ` · ${em.assignedUnit}` : ''}
                    {em.etaMinutes ? ` · ETA ${em.etaMinutes} min` : ''}
                  </div>
                  {isStaff && em.status !== 'resolved' && (
                    <div className="row-wrap" style={{ gap: 6 }}>
                      {em.status === 'requested' && (
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() => handleUpdateEmergency(em._id, 'dispatched')}
                        >
                          Dispatch Ambulance
                        </button>
                      )}
                      {em.status === 'dispatched' && (
                        <button
                          className="btn btn-soft btn-sm"
                          onClick={() => handleUpdateEmergency(em._id, 'arrived')}
                        >
                          Mark Arrived
                        </button>
                      )}
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleUpdateEmergency(em._id, 'resolved')}
                      >
                        Resolve
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Stock Editor Modal */}
      {editingHospital && stockDraft && (
        <div className="modal-backdrop" onClick={() => setEditingHospital(null)}>
          <form
            className="modal-panel stack-md"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveStock}
          >
            <h2>{editingHospital.name}</h2>
            <div className="grid-2">
              <div className="field">
                <label>{t.resources.generalBeds}</label>
                <input
                  type="number"
                  min={0}
                  className="input mono"
                  value={stockDraft.generalBedsAvailable}
                  onChange={(e) =>
                    setStockDraft({ ...stockDraft, generalBedsAvailable: Number(e.target.value) })
                  }
                />
              </div>
              <div className="field">
                <label>{t.resources.icuBeds}</label>
                <input
                  type="number"
                  min={0}
                  className="input mono"
                  value={stockDraft.icuBedsAvailable}
                  onChange={(e) =>
                    setStockDraft({ ...stockDraft, icuBedsAvailable: Number(e.target.value) })
                  }
                />
              </div>
              <div className="field">
                <label>{t.resources.oxygenBeds}</label>
                <input
                  type="number"
                  min={0}
                  className="input mono"
                  value={stockDraft.oxygenBedsAvailable}
                  onChange={(e) =>
                    setStockDraft({ ...stockDraft, oxygenBedsAvailable: Number(e.target.value) })
                  }
                />
              </div>
              <div className="field">
                <label>{t.resources.ambulances}</label>
                <input
                  type="number"
                  min={0}
                  className="input mono"
                  value={stockDraft.ambulancesAvailable}
                  onChange={(e) =>
                    setStockDraft({ ...stockDraft, ambulancesAvailable: Number(e.target.value) })
                  }
                />
              </div>
            </div>

            <div className="blood-grid">
              {BLOOD_GROUPS.map((bg) => (
                <div key={bg} className="field">
                  <label>{bg}</label>
                  <input
                    type="number"
                    min={0}
                    className="input mono"
                    value={stockDraft.bloodStock[bg] ?? 0}
                    onChange={(e) =>
                      setStockDraft({
                        ...stockDraft,
                        bloodStock: { ...stockDraft.bloodStock, [bg]: Number(e.target.value) },
                      })
                    }
                  />
                </div>
              ))}
            </div>

            <div className="row-between">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setEditingHospital(null)}
              >
                {t.common.cancel}
              </button>
              <button className="btn btn-primary" disabled={busy}>
                {t.resources.saveStock}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
