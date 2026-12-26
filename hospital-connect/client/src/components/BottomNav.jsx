import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';
import { getRoleNavItems } from './Navbar';

export function BottomNav({ activePage, onNavigate }) {
  const { user } = useAuth();
  const { t } = useLang();
  const items = getRoleNavItems(user?.role, t).slice(0, 5);

  return (
    <nav className="bottom-nav" aria-label="Mobile navigation">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            id={`bottom-nav-${item.id}`}
            className={`bottom-nav-item ${activePage === item.id ? 'active' : ''}`}
            onClick={() => onNavigate(item.id)}
          >
            <Icon size={19} />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
