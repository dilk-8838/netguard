import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, api } from '../api/client';
import type { UserProfile } from '../api/types';

type SessionStatus = 'checking' | 'authenticated' | 'unauthenticated' | 'unavailable';
interface SessionContextValue {
  status: SessionStatus;
  user: UserProfile | null;
  error: string | null;
  refresh: () => Promise<void>;
  signOut: (allSessions?: boolean) => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SessionStatus>('checking');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setStatus('checking');
    setError(null);
    try {
      const profile = await api.getMe();
      setUser(profile);
      setStatus('authenticated');
    } catch (cause) {
      setUser(null);
      if (cause instanceof ApiError && cause.status === 401) {
        setStatus('unauthenticated');
        setError(null);
      } else {
        setStatus('unavailable');
        setError(cause instanceof Error ? cause.message : 'The NetGuard API is unavailable.');
      }
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const signOut = useCallback(async (allSessions = false) => {
    try {
      if (allSessions) await api.logoutAll();
      else await api.logout();
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not confirm sign out with the API.');
    } finally {
      for (let index = sessionStorage.length - 1; index >= 0; index -= 1) {
        const key = sessionStorage.key(index);
        if (key?.startsWith('netguard.')) sessionStorage.removeItem(key);
      }
      setUser(null);
      setStatus('unauthenticated');
    }
  }, []);

  const value = useMemo(() => ({ status, user, error, refresh, signOut }), [status, user, error, refresh, signOut]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used within SessionProvider');
  return value;
}
