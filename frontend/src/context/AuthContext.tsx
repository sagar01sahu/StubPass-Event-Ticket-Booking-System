import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api } from '../lib/api.ts';
import type { User } from '../types/api.ts';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isRestoring: boolean;
  needsAdminSetup: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string) => Promise<User>;
  setupAdmin: (name: string, email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  // Hold the JWT token strictly in React memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);

  useEffect(() => {
    let active = true;
    async function hydrate() {
      try {
        const [sessionRes, adminRes] = await Promise.all([
          api.restoreSession().catch(() => ({ authenticated: false, token: null, user: null })),
          api.getAdminStatus().catch(() => ({ needsAdminSetup: false })),
        ]);
        if (!active) return;
        if (sessionRes.authenticated && sessionRes.token && sessionRes.user) {
          setToken(sessionRes.token);
          setUser(sessionRes.user);
        }
        setNeedsAdminSetup(adminRes.needsAdminSetup);
      } finally {
        if (active) {
          setIsRestoring(false);
        }
      }
    }
    void hydrate();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.login({ email, password });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    const res = await api.register({ name, email, password });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const setupAdmin = useCallback(async (name: string, email: string, password: string) => {
    const res = await api.setupAdmin({ name, email, password });
    setToken(res.token);
    setUser(res.user);
    setNeedsAdminSetup(false);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // Clear local session state even if network call fails
    }
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      isRestoring,
      needsAdminSetup,
      login,
      register,
      setupAdmin,
      logout,
    }),
    [user, token, isRestoring, needsAdminSetup, login, register, setupAdmin, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
