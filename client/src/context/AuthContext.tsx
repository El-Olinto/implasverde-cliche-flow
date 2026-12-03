import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, getStoredToken, setStoredToken } from '../api';
import type { RegisterResponse, Role, User } from '../types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    company_name?: string;
    requested_role?: Role;
  }) => Promise<RegisterResponse>;
  logout: () => Promise<void>;
  updateUser: (nextUser: User) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .me()
      .then((res) => setUser(res.user))
      .catch(() => {
        setStoredToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(email: string, password: string): Promise<User> {
    const res = await api.login(email, password);
    setStoredToken(res.token);
    setUser(res.user);
    return res.user;
  }

  async function register(payload: {
    name: string;
    email: string;
    password: string;
    company_name?: string;
    requested_role?: Role;
  }): Promise<RegisterResponse> {
    return api.register(payload);
  }

  async function logout(): Promise<void> {
    try {
      if (getStoredToken()) {
        await api.logout();
      }
    } catch {
      // ignore logout error if token already expired
    } finally {
      setStoredToken(null);
      setUser(null);
    }
  }

  function updateUser(nextUser: User) {
    setUser(nextUser);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider');
  }
  return ctx;
}
