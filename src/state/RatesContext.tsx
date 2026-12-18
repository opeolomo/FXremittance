import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { RatesSnapshot } from '../domain/types';
import { CACHE_TTL_MS, FALLBACK_RATES, loadRates } from '../services/rates';

interface RatesState {
  rates: RatesSnapshot;
  loading: boolean;
  refresh: () => Promise<void>;
}

const Ctx = createContext<RatesState | null>(null);

export function RatesProvider({ children }: { children: ReactNode }) {
  const [rates, setRates] = useState<RatesSnapshot>(FALLBACK_RATES);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async (force = true) => {
    setLoading(true);
    try {
      setRates(await loadRates({ force }));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh(false);
    const id = setInterval(() => void refresh(true), CACHE_TTL_MS);
    return () => clearInterval(id);
  }, [refresh]);

  return <Ctx.Provider value={{ rates, loading, refresh: () => refresh(true) }}>{children}</Ctx.Provider>;
}

export function useRates() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useRates must be used inside RatesProvider');
  return ctx;
}
