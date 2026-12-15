import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

export type ThemeMode = 'light' | 'dark';
export type ThemeScope = 'public' | 'admin';

const PUBLIC_STORAGE_KEY = 'vb-theme';
const ADMIN_STORAGE_KEY = 'vb-admin-theme';

interface ThemeContextValue {
  theme: ThemeMode;
  isDark: boolean;
  scope: ThemeScope;
  setThemeScope: (scope: ThemeScope) => void;
  setTheme: (next: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function detectInitialScope(): ThemeScope {
  if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')) {
    return 'admin';
  }
  return 'public';
}

function readStoredPreference(key: string): ThemeMode | null {
  try {
    const val = window.localStorage.getItem(key);
    if (val === 'light' || val === 'dark') return val;
  } catch {
    // Ignore storage read failures in restricted environments
  }
  return null;
}

function getInitialThemeForScope(scope: ThemeScope): ThemeMode {
  if (typeof window !== 'undefined') {
    const key = scope === 'admin' ? ADMIN_STORAGE_KEY : PUBLIC_STORAGE_KEY;
    const stored = readStoredPreference(key);
    if (stored) return stored;
  }
  return scope === 'admin' ? 'dark' : 'light';
}

function applyThemeToDom(mode: ThemeMode) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', mode === 'dark');
  root.style.colorScheme = mode;
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', mode === 'dark' ? '#161212' : '#FBF7EE');
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [scope, setThemeScope] = useState<ThemeScope>(detectInitialScope);
  const [publicTheme, setPublicTheme] = useState<ThemeMode>(() => getInitialThemeForScope('public'));
  const [adminTheme, setAdminTheme] = useState<ThemeMode>(() => getInitialThemeForScope('admin'));

  const theme: ThemeMode = scope === 'admin' ? adminTheme : publicTheme;

  useEffect(() => {
    applyThemeToDom(theme);
  }, [theme]);

  const setTheme = useCallback(
    (next: ThemeMode) => {
      const storageKey = scope === 'admin' ? ADMIN_STORAGE_KEY : PUBLIC_STORAGE_KEY;
      try {
        window.localStorage.setItem(storageKey, next);
      } catch {
        // Ignore storage write errors
      }
      if (scope === 'admin') {
        setAdminTheme(next);
      } else {
        setPublicTheme(next);
      }
      applyThemeToDom(next);
    },
    [scope]
  );

  const toggleTheme = useCallback(() => {
    if (scope === 'admin') {
      setAdminTheme((prev) => {
        const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
        try {
          window.localStorage.setItem(ADMIN_STORAGE_KEY, next);
        } catch {
          // Ignore storage write errors
        }
        applyThemeToDom(next);
        return next;
      });
    } else {
      setPublicTheme((prev) => {
        const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
        try {
          window.localStorage.setItem(PUBLIC_STORAGE_KEY, next);
        } catch {
          // Ignore storage write errors
        }
        applyThemeToDom(next);
        return next;
      });
    }
  }, [scope]);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark: theme === 'dark',
        scope,
        setThemeScope,
        setTheme,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
