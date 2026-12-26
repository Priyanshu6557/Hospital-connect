import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [doctorProfile, setDoctorProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshMe = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setDoctorProfile(null);
      setLoading(false);
      return;
    }
    try {
      const data = await apiRequest('/api/auth/me');
      setUser(data.user);
      setDoctorProfile(data.doctorProfile || null);
    } catch {
      setStoredToken('');
      setUser(null);
      setDoctorProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const setSession = useCallback((token, nextUser) => {
    setStoredToken(token);
    setUser(nextUser);
    // Refresh doctor profile in background if doctor role
    if (nextUser?.role === 'doctor') {
      apiRequest('/api/auth/me')
        .then((d) => setDoctorProfile(d.doctorProfile || null))
        .catch(() => {});
    } else {
      setDoctorProfile(null);
    }
  }, []);

  const logout = useCallback(() => {
    setStoredToken('');
    setUser(null);
    setDoctorProfile(null);
  }, []);

  const updatePreferences = useCallback(async (patch) => {
    const data = await apiRequest('/api/auth/me/preferences', {
      method: 'PATCH',
      body: patch,
    });
    setUser(data.user);
    return data.user;
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, doctorProfile, loading, setSession, logout, refreshMe, updatePreferences }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
