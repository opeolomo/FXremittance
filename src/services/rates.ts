import type { RatesSnapshot } from '../domain/types';
import { apiGet, API_ENABLED } from './api';
import { FALLBACK_RATES, fetchFirstAvailable, type RateProvider } from './rateProviders';

export { FALLBACK_RATES, PROVIDERS, type RateProvider } from './rateProviders';

/**
 * Browser-side rate loading. With a backend configured, rates come from the
 * API so previews match server quotes exactly. Without one (static demo),
 * the browser calls the public feeds directly.
 */
const CACHE_KEY = 'fxr.rates.v1';
export const CACHE_TTL_MS = 10 * 60_000;

function readCache(): RatesSnapshot | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as RatesSnapshot) : null;
  } catch {
    return null;
  }
}

function writeCache(snapshot: RatesSnapshot) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    /* storage unavailable — ignore */
  }
}

export async function loadRates(opts: { force?: boolean; providers?: RateProvider[] } = {}): Promise<RatesSnapshot> {
  if (API_ENABLED) {
    try {
      return await apiGet<RatesSnapshot>('/v1/rates');
    } catch (err) {
      console.warn('[rates] API unavailable:', err);
      return readCache() ?? FALLBACK_RATES;
    }
  }

  const cached = readCache();
  if (!opts.force && cached?.live && Date.now() - Date.parse(cached.fetchedAt) < CACHE_TTL_MS) return cached;
  const fresh = await fetchFirstAvailable(opts.providers);
  if (fresh) {
    writeCache(fresh);
    return fresh;
  }
  // Prefer stale live rates over the static snapshot.
  return cached?.live ? cached : FALLBACK_RATES;
}
