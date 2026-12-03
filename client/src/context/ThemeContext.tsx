import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from '../api';
import { useAuth } from './AuthContext';

export type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'implasverde_theme';

interface ThemeContextValue {
  theme: ThemeMode;
  isDark: boolean;
  setTheme: (next: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyThemeToDom(mode: ThemeMode) {
  const root = document.documentElement;
  if (mode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  try {
    localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // ignore storage quota errors
  }
}

function getInitialTheme(): ThemeMode {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'dark' || stored === 'light') return stored;
  } catch {
    // ignore
  }
  return 'light';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [theme, setThemeState] = useState<ThemeMode>(getInitialTheme);

  // Sync from user's saved preference on login / session restore
  useEffect(() => {
    if (user?.theme_preference === 'dark' || user?.theme_preference === 'light') {
      setThemeState(user.theme_preference);
      applyThemeToDom(user.theme_preference);
    }
  }, [user?.id, user?.theme_preference]);

  useEffect(() => {
    applyThemeToDom(theme);
  }, [theme]);

  function setTheme(next: ThemeMode) {
    setThemeState(next);
    applyThemeToDom(next);
    if (user) {
      api.updatePreferences({ theme_preference: next }).catch(() => {
        // ignore network error; local state + localStorage remain updated
      });
    }
  }

  function toggleTheme() {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }

  return (
    <ThemeContext.Provider value={{ theme, isDark: theme === 'dark', setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme deve ser usado dentro de ThemeProvider');
  }
  return ctx;
}
