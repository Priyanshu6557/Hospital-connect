import {
  Activity,
  BedDouble,
  ClipboardList,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  ShieldCheck,
  Stethoscope,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';

export function getRoleNavItems(role, t) {
  const base = [
    { id: 'home', label: t.nav.home, icon: Home },
    { id: 'doctors', label: t.nav.doctors, icon: Stethoscope },
    { id: 'queue', label: t.nav.queue, icon: Activity },
    { id: 'resources', label: t.nav.resources, icon: BedDouble },
  ];

  if (role === 'patient') {
    base.push({ id: 'visits', label: t.nav.visits, icon: ClipboardList });
  } else if (role === 'receptionist') {
    base.push({ id: 'reception', label: t.nav.reception, icon: Users });
  } else if (role === 'doctor') {
    base.push({ id: 'doctor', label: t.nav.doctorDash, icon: LayoutDashboard });
  } else if (role === 'admin') {
    base.push({ id: 'reception', label: t.nav.reception, icon: Users });
    base.push({ id: 'admin', label: t.nav.admin, icon: ShieldCheck });
  }

  return base;
}

export function Navbar({ activePage, onNavigate, isLive }) {
  const { user, logout } = useAuth();
  const { lang, setLang, t } = useLang();
  const items = getRoleNavItems(user?.role, t);

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <button className="brand" onClick={() => onNavigate('home')} id="nav-brand-btn">
          <div className="brand-mark">
            <Activity size={20} strokeWidth={2.5} />
          </div>
          <div>
            <div className="brand-name">{t.brandName}</div>
            <div className="brand-sub">{t.brandSub}</div>
          </div>
        </button>

        <nav className="nav-links" aria-label="Main navigation">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                id={`nav-link-${item.id}`}
                className={`nav-link ${activePage === item.id ? 'active' : ''}`}
                onClick={() => onNavigate(item.id)}
              >
                <Icon size={16} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="nav-actions">
          <span
            className={`live-indicator ${isLive ? '' : 'offline'}`}
            title={isLive ? 'Socket.IO real-time connected' : 'Reconnecting...'}
          >
            <span className="live-dot" />
            <span className="live-label">{isLive ? t.live : t.reconnecting}</span>
          </span>

          <div className="lang-toggle" role="group" aria-label="Language switcher">
            <button
              id="lang-en-btn"
              className={`lang-btn ${lang === 'en' ? 'active' : ''}`}
              onClick={() => setLang('en')}
            >
              EN
            </button>
            <button
              id="lang-hi-btn"
              className={`lang-btn ${lang === 'hi' ? 'active' : ''}`}
              onClick={() => setLang('hi')}
            >
              हिं
            </button>
          </div>

          {user ? (
            <button
              id="nav-logout-btn"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                logout();
                onNavigate('home');
              }}
              title={`${user.name} (${t.common.role[user.role] || user.role})`}
            >
              <LogOut size={15} />
              <span className="hide-mobile">{t.logout}</span>
            </button>
          ) : (
            <button
              id="nav-login-btn"
              className="btn btn-primary btn-sm"
              onClick={() => onNavigate('login')}
            >
              <LogIn size={15} />
              <span>{t.login}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
