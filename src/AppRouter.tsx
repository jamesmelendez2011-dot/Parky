import { useCallback, useEffect, useState } from 'react';
import App from './App';
import { WaitlistAdminPage } from './components/waitlist/WaitlistAdminPage';
import { WaitlistPage } from './components/waitlist/WaitlistPage';
import { AppTheme } from './core/types';
import { WaitlistEntry } from './core/waitlist';
import {
  loadWaitlistEntries,
  loadWaitlistTheme,
  saveWaitlistEntries,
  saveWaitlistTheme,
} from './services/waitlistStorage';

function normalizeRoute(pathname: string): 'app' | 'waitlist' | 'admin' {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/waitlist') return 'waitlist';
  if (clean === '/waitlist/admin') return 'admin';
  return 'app';
}

function getThemeColor(theme: AppTheme): string {
  if (theme === 'black') return '#000000';
  if (theme === 'gray') return '#3F3F46';
  return '#FFFFFF';
}

function readMainAppTheme(): AppTheme {
  try {
    const raw = window.localStorage.getItem('parky.appState.v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      const t = parsed?.settings?.theme;
      if (t === 'gray' || t === 'black') return t;
    }
  } catch {
    // Fallback to white
  }
  return 'white';
}

function applyDocumentTheme(theme: AppTheme): void {
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', getThemeColor(theme));
}

export function AppRouter() {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname);
  const [waitlistEntries, setWaitlistEntries] = useState<WaitlistEntry[]>(() =>
    loadWaitlistEntries()
  );
  const [waitlistTheme, setWaitlistTheme] = useState<AppTheme>(() =>
    loadWaitlistTheme()
  );

  const route = normalizeRoute(pathname);

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (route === 'app') {
      document.title = 'Parky — Intentional Time-Boxed Focus';
      applyDocumentTheme(readMainAppTheme());
      return;
    }

    applyDocumentTheme(waitlistTheme);
    document.title =
      route === 'admin'
        ? 'Parky Founding 50 — Owner List'
        : 'Parky — Founding 50 Waitlist';
  }, [route, waitlistTheme]);

  const handleNavigate = useCallback((nextPath: string) => {
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
      setPathname(nextPath);
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const handleEntriesChange = useCallback((next: WaitlistEntry[]) => {
    setWaitlistEntries(next);
    saveWaitlistEntries(next);
  }, []);

  const handleWaitlistThemeChange = useCallback((next: AppTheme) => {
    setWaitlistTheme(next);
    saveWaitlistTheme(next);
  }, []);

  if (route === 'waitlist') {
    return (
      <WaitlistPage
        entries={waitlistEntries}
        onEntriesChange={handleEntriesChange}
        theme={waitlistTheme}
        onThemeChange={handleWaitlistThemeChange}
        onNavigate={handleNavigate}
      />
    );
  }

  if (route === 'admin') {
    return (
      <WaitlistAdminPage
        entries={waitlistEntries}
        onEntriesChange={handleEntriesChange}
        theme={waitlistTheme}
        onThemeChange={handleWaitlistThemeChange}
        onNavigate={handleNavigate}
      />
    );
  }

  return <App />;
}
