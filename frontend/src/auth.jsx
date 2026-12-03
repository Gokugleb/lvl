import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from './api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [me, setMe] = useState(null); // { user, isCaptain, captainOf }
  const [loading, setLoading] = useState(Boolean(getToken()));

  const refresh = useCallback(async () => {
    if (!getToken()) {
      setMe(null);
      setLoading(false);
      return;
    }
    try {
      setMe(await api('/auth/me'));
    } catch {
      setToken(null);
      setMe(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = async (email, password) => {
    const r = await api('/auth/login', { method: 'POST', body: { email, password } });
    setToken(r.token);
    await refresh();
  };
  const register = async (data) => {
    const r = await api('/auth/register', { method: 'POST', body: data });
    setToken(r.token);
    await refresh();
  };
  const logout = () => {
    setToken(null);
    setMe(null);
  };

  return (
    <AuthContext.Provider value={{ me, user: me?.user, loading, login, register, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}
