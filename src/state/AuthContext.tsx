import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { KycState, KycSubmission, Me } from '../domain/types';
import { API_ENABLED, apiGet, apiPost, UNAUTHENTICATED_EVENT } from '../services/api';

interface AuthState {
  /** Accounts exist only when the app runs against the API. */
  enabled: boolean;
  me: Me | null;
  loading: boolean;
  signup(email: string, password: string, fullName: string): Promise<void>;
  login(email: string, password: string): Promise<void>;
  logout(): Promise<void>;
  refresh(): Promise<void>;
  submitKyc(s: KycSubmission): Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(API_ENABLED);

  const refresh = useCallback(async () => {
    if (!API_ENABLED) return;
    try {
      setMe(await apiGet<Me>('/v1/me'));
    } catch {
      setMe(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const onUnauth = () => setMe(null);
    window.addEventListener(UNAUTHENTICATED_EVENT, onUnauth);
    return () => window.removeEventListener(UNAUTHENTICATED_EVENT, onUnauth);
  }, [refresh]);

  // While a verification is being reviewed, check for the decision.
  useEffect(() => {
    if (me?.kyc.status !== 'pending') return;
    const id = setInterval(() => void refresh(), 4000);
    return () => clearInterval(id);
  }, [me?.kyc.status, refresh]);

  const value: AuthState = {
    enabled: API_ENABLED,
    me,
    loading,
    async signup(email, password, fullName) {
      setMe(await apiPost<Me>('/v1/auth/signup', { email, password, fullName }));
    },
    async login(email, password) {
      setMe(await apiPost<Me>('/v1/auth/login', { email, password }));
    },
    async logout() {
      await apiPost('/v1/auth/logout').catch(() => {});
      setMe(null);
    },
    refresh,
    async submitKyc(s) {
      const kyc = await apiPost<KycState>('/v1/kyc', s);
      setMe((cur) => (cur ? { ...cur, kyc } : cur));
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

/** In API mode, what stands between the customer and sending money. */
export function useSendReadiness(): 'ready' | 'login' | 'verify' | 'loading' {
  const { enabled, me, loading } = useAuth();
  if (!enabled) return 'ready';
  if (loading) return 'loading';
  if (!me) return 'login';
  return me.kyc.status === 'approved' ? 'ready' : 'verify';
}
