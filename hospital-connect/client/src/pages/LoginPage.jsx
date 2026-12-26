import { useEffect, useState } from 'react';
import { KeyRound, Shield, Smartphone, UserPlus } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';
import { pickText } from '../i18n/translations';

const FALLBACK_DEMO_ROLES = [
  { role: 'patient', name: 'Ramesh Kumar', nameHi: 'रमेश कुमार', phone: '9000000004' },
  { role: 'receptionist', name: 'Sunita Verma', nameHi: 'सुनीता वर्मा', phone: '9000000002' },
  { role: 'doctor', name: 'Dr. Rajesh Sharma', nameHi: 'डॉ. राजेश शर्मा', phone: '9000000003' },
  { role: 'admin', name: 'Priyanshu Sonker', nameHi: 'प्रियांशु सोनकर', phone: '9000000001' },
];

export function LoginPage({ onSuccess, notify }) {
  const { setSession } = useAuth();
  const { lang, t } = useLang();

  const [mode, setMode] = useState('password'); // password | otp | register
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [bloodGroup, setBloodGroup] = useState('B+');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [demoOtpHint, setDemoOtpHint] = useState('');
  const [demoAccounts, setDemoAccounts] = useState(FALLBACK_DEMO_ROLES);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/api/auth/quick-roles')
      .then((d) => {
        if (Array.isArray(d.accounts) && d.accounts.length > 0) {
          setDemoAccounts(d.accounts);
        }
      })
      .catch(() => {});
  }, []);

  function redirectByRole(user) {
    if (user.role === 'receptionist') onSuccess('reception');
    else if (user.role === 'doctor') onSuccess('doctor');
    else if (user.role === 'admin') onSuccess('admin');
    else onSuccess('doctors');
  }

  async function handlePasswordLogin(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: { phone, password },
      });
      setSession(data.token, data.user);
      notify(`Welcome, ${data.user.name}!`, 'success');
      redirectByRole(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleRequestOtp() {
    setError('');
    setBusy(true);
    try {
      const data = await apiRequest('/api/auth/otp/request', {
        method: 'POST',
        body: { phone },
      });
      setOtpSent(true);
      if (data.demoOtp) {
        setDemoOtpHint(data.demoOtp);
        setOtp(data.demoOtp);
        notify(`Demo OTP: ${data.demoOtp}`, 'info');
      } else {
        notify('OTP sent to your mobile number', 'success');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const data = await apiRequest('/api/auth/otp/verify', {
        method: 'POST',
        body: { phone, otp, name, preferredLang: lang },
      });
      setSession(data.token, data.user);
      notify(`Welcome, ${data.user.name}!`, 'success');
      redirectByRole(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const data = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: {
          name,
          phone,
          password,
          age: age ? Number(age) : null,
          bloodGroup,
          preferredLang: lang,
        },
      });
      setSession(data.token, data.user);
      notify(`Account created for ${data.user.name}`, 'success');
      onSuccess('doctors');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleQuickDemo(account) {
    setError('');
    setBusy(true);
    try {
      const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: { phone: account.phone, password: 'password123' },
      });
      setSession(data.token, data.user);
      notify(`Signed in as ${data.user.name} (${account.role})`, 'success');
      redirectByRole(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid-2" style={{ alignItems: 'start', maxWidth: 920, margin: '12px auto' }}>
      <div className="card stack-md">
        <div>
          <h1 style={{ fontSize: '1.55rem' }}>{t.auth.title}</h1>
          <p className="page-subtitle">{t.auth.subtitle}</p>
        </div>

        <div className="tabs">
          <button
            type="button"
            className={`tab-btn ${mode === 'password' ? 'active' : ''}`}
            onClick={() => {
              setMode('password');
              setError('');
            }}
          >
            <KeyRound size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
            {t.auth.passwordTab}
          </button>
          <button
            type="button"
            className={`tab-btn ${mode === 'otp' ? 'active' : ''}`}
            onClick={() => {
              setMode('otp');
              setError('');
            }}
          >
            <Smartphone size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
            {t.auth.otpTab}
          </button>
          <button
            type="button"
            className={`tab-btn ${mode === 'register' ? 'active' : ''}`}
            onClick={() => {
              setMode('register');
              setError('');
            }}
          >
            <UserPlus size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
            {t.auth.registerTab}
          </button>
        </div>

        {error && <div className="banner banner-danger">{error}</div>}

        {mode === 'password' && (
          <form className="stack-md" onSubmit={handlePasswordLogin}>
            <div className="field">
              <label htmlFor="login-phone">{t.auth.phone}</label>
              <input
                id="login-phone"
                className="input mono"
                type="tel"
                placeholder="9000000004"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="login-password">{t.auth.password}</label>
              <input
                id="login-password"
                className="input"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <button id="login-submit-btn" className="btn btn-primary btn-lg btn-block" disabled={busy}>
              {busy ? t.common.loading : t.login}
            </button>
          </form>
        )}

        {mode === 'otp' && (
          <form className="stack-md" onSubmit={handleVerifyOtp}>
            <div className="field">
              <label htmlFor="otp-phone">{t.auth.phone}</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  id="otp-phone"
                  className="input mono"
                  type="tel"
                  placeholder="9000000004"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
                <button
                  type="button"
                  id="otp-send-btn"
                  className="btn btn-soft"
                  onClick={handleRequestOtp}
                  disabled={busy || phone.replace(/\D/g, '').length < 10}
                >
                  {t.auth.sendOtp}
                </button>
              </div>
            </div>

            {otpSent && (
              <>
                {demoOtpHint && (
                  <div className="banner banner-info">
                    <span>
                      Demo OTP generated: <strong className="mono">{demoOtpHint}</strong> (auto-filled for quick testing)
                    </span>
                  </div>
                )}
                <div className="field">
                  <label htmlFor="otp-code">{t.auth.enterOtp}</label>
                  <input
                    id="otp-code"
                    className="input mono"
                    type="text"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="otp-name">
                    {t.auth.name} ({lang === 'hi' ? 'नए यूज़र के लिए' : 'for new users'})
                  </label>
                  <input
                    id="otp-name"
                    className="input"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <button id="otp-verify-btn" className="btn btn-primary btn-lg btn-block" disabled={busy}>
                  {busy ? t.common.loading : t.auth.verifyOtp}
                </button>
              </>
            )}
          </form>
        )}

        {mode === 'register' && (
          <form className="stack-md" onSubmit={handleRegister}>
            <div className="field">
              <label htmlFor="reg-name">{t.auth.name}</label>
              <input
                id="reg-name"
                className="input"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="grid-2">
              <div className="field">
                <label htmlFor="reg-phone">{t.auth.phone}</label>
                <input
                  id="reg-phone"
                  className="input mono"
                  type="tel"
                  placeholder="9876543210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="reg-age">{t.reception.age}</label>
                <input
                  id="reg-age"
                  className="input"
                  type="number"
                  min={0}
                  max={120}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                />
              </div>
            </div>
            <div className="grid-2">
              <div className="field">
                <label htmlFor="reg-blood">{t.resources.bloodNeeded}</label>
                <select
                  id="reg-blood"
                  className="select"
                  value={bloodGroup}
                  onChange={(e) => setBloodGroup(e.target.value)}
                >
                  {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="reg-password">{t.auth.password}</label>
                <input
                  id="reg-password"
                  className="input"
                  type="password"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </div>
            <button id="reg-submit-btn" className="btn btn-primary btn-lg btn-block" disabled={busy}>
              {busy ? t.common.loading : t.auth.registerTab}
            </button>
          </form>
        )}
      </div>

      {/* Demo role switcher */}
      <div className="card stack-md">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Shield size={18} color="var(--primary)" />
          <h3>{t.auth.demoTitle}</h3>
        </div>
        <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>{t.auth.demoNote}</p>

        <div className="stack-sm">
          {demoAccounts.map((acc) => (
            <button
              key={acc.phone}
              type="button"
              id={`demo-login-${acc.role}`}
              className="queue-row card-interactive"
              style={{ width: '100%', textAlign: 'left', cursor: 'pointer' }}
              disabled={busy}
              onClick={() => handleQuickDemo(acc)}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>
                  {pickText(acc.name, acc.nameHi, lang)}
                </div>
                <div className="mono" style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                  {acc.phone}
                </div>
              </div>
              <span className="badge badge-primary">{t.common.role[acc.role] || acc.role}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
