import { useCallback, useEffect, useRef, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LangProvider, useLang } from './context/LangContext';
import { apiRequest } from './services/api';
import { getSocket } from './services/socket';

import { Navbar } from './components/Navbar';
import { BottomNav } from './components/BottomNav';
import { ToastHost } from './components/ToastHost';

import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { DoctorsPage } from './pages/DoctorsPage';
import { LiveQueuePage } from './pages/LiveQueuePage';
import { ReceptionPage } from './pages/ReceptionPage';
import { DoctorPage } from './pages/DoctorPage';
import { MyVisitsPage } from './pages/MyVisitsPage';
import { ResourcesPage } from './pages/ResourcesPage';
import { AdminPage } from './pages/AdminPage';

function AppShell() {
  const { user, loading: authLoading } = useAuth();
  const { lang } = useLang();

  const [activePage, setActivePage] = useState('home');
  const [navParam, setNavParam] = useState({});
  const [isLive, setIsLive] = useState(false);

  const [hospitals, setHospitals] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [queues, setQueues] = useState([]);
  const [emergencies, setEmergencies] = useState([]);
  const [toasts, setToasts] = useState([]);

  const toastSeq = useRef(0);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((message, type = 'info') => {
    const id = ++toastSeq.current;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const fetchSharedData = useCallback(async () => {
    try {
      const [hData, dData, qData, eData] = await Promise.all([
        apiRequest('/api/hospitals'),
        apiRequest('/api/doctors'),
        apiRequest('/api/queues'),
        apiRequest('/api/emergencies'),
      ]);
      setHospitals(hData.hospitals || []);
      setDoctors(dData.doctors || []);
      setQueues(qData.queues || []);
      setEmergencies(eData.emergencies || []);
    } catch (err) {
      console.warn('Data fetch warning:', err.message);
    }
  }, []);

  // Re-fetch when auth changes (so staff see full queue patient names)
  useEffect(() => {
    if (!authLoading) {
      fetchSharedData();
    }
  }, [authLoading, user?._id, fetchSharedData]);

  // Real-time Socket.IO listeners
  useEffect(() => {
    const socket = getSocket();

    const onConnect = () => setIsLive(true);
    const onDisconnect = () => setIsLive(false);

    const onQueueUpdated = () => {
      fetchSharedData();
    };

    const onTokenCalled = (payload) => {
      if (!payload) return;
      const docName = lang === 'hi' && payload.doctorNameHi ? payload.doctorNameHi : payload.doctorName;
      notify(
        `${docName} · Token #${String(payload.tokenNumber).padStart(2, '0')} (${payload.roomNumber})`,
        'success'
      );
    };

    const onResourcesUpdated = () => {
      fetchSharedData();
    };

    const onEmergencyUpdated = (payload) => {
      fetchSharedData();
      if (payload?.action === 'created') {
        notify(`Emergency alert: ${payload.emergency?.type?.replace('_', ' ')} requested`, 'warning');
      }
    };

    setIsLive(socket.connected);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('queue:updated', onQueueUpdated);
    socket.on('token:called', onTokenCalled);
    socket.on('resources:updated', onResourcesUpdated);
    socket.on('emergency:updated', onEmergencyUpdated);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('queue:updated', onQueueUpdated);
      socket.off('token:called', onTokenCalled);
      socket.off('resources:updated', onResourcesUpdated);
      socket.off('emergency:updated', onEmergencyUpdated);
    };
  }, [fetchSharedData, notify, lang]);

  const navigate = useCallback((page, param = {}) => {
    setActivePage(page);
    setNavParam(param);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  function renderPage() {
    switch (activePage) {
      case 'login':
        return <LoginPage onSuccess={(dest) => navigate(dest)} notify={notify} />;

      case 'doctors':
        return (
          <DoctorsPage
            doctors={doctors}
            hospitals={hospitals}
            onNavigate={navigate}
            onRefresh={fetchSharedData}
            notify={notify}
          />
        );

      case 'queue':
        return (
          <LiveQueuePage
            queues={queues}
            initialDoctorId={navParam?.doctorId}
            onRefresh={fetchSharedData}
          />
        );

      case 'visits':
        if (!user) return <LoginPage onSuccess={(dest) => navigate(dest)} notify={notify} />;
        return <MyVisitsPage onNavigate={navigate} onRefresh={fetchSharedData} notify={notify} />;

      case 'reception':
        if (!user || !['receptionist', 'admin'].includes(user.role)) {
          return <LoginPage onSuccess={(dest) => navigate(dest)} notify={notify} />;
        }
        return <ReceptionPage queues={queues} onRefresh={fetchSharedData} notify={notify} />;

      case 'doctor':
        if (!user || !['doctor', 'admin'].includes(user.role)) {
          return <LoginPage onSuccess={(dest) => navigate(dest)} notify={notify} />;
        }
        return <DoctorPage onRefresh={fetchSharedData} notify={notify} />;

      case 'resources':
        return (
          <ResourcesPage
            hospitals={hospitals}
            emergencies={emergencies}
            onRefresh={fetchSharedData}
            notify={notify}
          />
        );

      case 'admin':
        if (!user || user.role !== 'admin') {
          return <LoginPage onSuccess={(dest) => navigate(dest)} notify={notify} />;
        }
        return (
          <AdminPage
            hospitals={hospitals}
            doctors={doctors}
            onRefresh={fetchSharedData}
            notify={notify}
          />
        );

      case 'home':
      default:
        return (
          <LandingPage queues={queues} hospitals={hospitals} onNavigate={navigate} />
        );
    }
  }

  return (
    <div className="app-shell">
      <Navbar activePage={activePage} onNavigate={navigate} isLive={isLive} />
      <main className="main-content">{renderPage()}</main>
      <footer className="footer">
        <div className="footer-inner">
          <span>
            <strong>Hospital Connect</strong> · Live OPD Queue, E-Prescriptions, Medical File &amp;
            Bed/Blood Status (Phases 1–3)
          </span>
          <span>Prepared from Project Report · December 2026 · EN / हिन्दी</span>
        </div>
      </footer>
      <BottomNav activePage={activePage} onNavigate={navigate} />
      <ToastHost toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default function App() {
  return (
    <LangProvider>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </LangProvider>
  );
}
