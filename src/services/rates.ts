import { CURRENCIES } from '../data/currencies';
import type { RatesSnapshot } from '../domain/types';

/**
 * FX rates for the MVP come from publicly quoted, free reference-rate feeds.
 * Each provider normalises to "units per 1 USD". Providers are tried in order;
 * the first one that returns every currency we support wins. When all fail we
 * fall back to a bundled indicative snapshot so the UI keeps working offline.
 *
 * To plug in a commercial/liquidity provider later, implement RateProvider and
 * put it first in PROVIDERS.
 */
export interface RateProvider {
  name: string;
  fetch(signal?: AbortSignal): Promise<Omit<RatesSnapshot, 'fetchedAt' | 'live'>>;
}

const REQUIRED = CURRENCIES.map((c) => c.code);

const pick = (all: Record<string, number>): Record<string, number> => {
  const out: Record<string, number> = { USD: 1 };
  for (const code of REQUIRED) {
    const v = all[code] ?? all[code.toLowerCase()];
    if (typeof v === 'number' && v > 0) out[code] = v;
  }
  return out;
};

const getJson = async (url: string, signal?: AbortSignal) => {
  const res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  return res.json();
};

/** ExchangeRate-API open access endpoint (no key, daily update, 160+ currencies). */
export const erApiProvider: RateProvider = {
  name: 'ExchangeRate-API (open access)',
  async fetch(signal) {
    const data = await getJson('https://open.er-api.com/v6/latest/USD', signal);
    if (data.result !== 'success') throw new Error('er-api returned an error');
    return {
      base: 'USD',
      rates: pick(data.rates),
      source: this.name,
      asOf: new Date(data.time_last_update_unix * 1000).toISOString(),
    };
  },
};

/** fawazahmed0/exchange-api: free, open-source, daily, served from jsDelivr / Cloudflare Pages. */
const currencyApiProvider = (url: string, name: string): RateProvider => ({
  name,
  async fetch(signal) {
    const data = await getJson(url, signal);
    return {
      base: 'USD',
      rates: pick(data.usd),
      source: name,
      asOf: new Date(`${data.date}T00:00:00Z`).toISOString(),
    };
  },
});

export const PROVIDERS: RateProvider[] = [
  erApiProvider,
  currencyApiProvider(
    'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json',
    'Exchange API (jsDelivr)',
  ),
  currencyApiProvider('https://latest.currency-api.pages.dev/v1/currencies/usd.json', 'Exchange API (Cloudflare)'),
];

/**
 * Indicative fallback (units per USD). Used only when every live provider is
 * unreachable; the UI flags these rates as indicative.
 */
export const FALLBACK_RATES: RatesSnapshot = {
  base: 'USD',
  rates: {
    USD: 1, EUR: 0.853, GBP: 0.748, CHF: 0.797, SEK: 9.38, NOK: 10.12, DKK: 6.37, PLN: 3.61,
    CAD: 1.379, MXN: 18.05, BRL: 5.42,
    NGN: 1452, GHS: 11.2, KES: 129.3, ZAR: 17.02, EGP: 47.6, MAD: 9.18, XOF: 559.5,
    CNY: 7.05, JPY: 155.2, INR: 89.9, PKR: 280.6, PHP: 58.9, SGD: 1.294, HKD: 7.78, AED: 3.6725,
  },
  source: 'Indicative snapshot (offline)',
  asOf: '2026-12-01T00:00:00.000Z',
  fetchedAt: '2026-12-01T00:00:00.000Z',
  live: false,
};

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

const isComplete = (rates: Record<string, number>) => REQUIRED.every((c) => rates[c] > 0);

export async function loadRates(opts: { force?: boolean; providers?: RateProvider[] } = {}): Promise<RatesSnapshot> {
  const cached = readCache();
  if (!opts.force && cached?.live && Date.now() - Date.parse(cached.fetchedAt) < CACHE_TTL_MS) return cached;

  for (const provider of opts.providers ?? PROVIDERS) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);
    try {
      const snap = await provider.fetch(ctrl.signal);
      if (!isComplete(snap.rates)) throw new Error(`${provider.name} missing currencies`);
      const full: RatesSnapshot = { ...snap, fetchedAt: new Date().toISOString(), live: true };
      writeCache(full);
      return full;
    } catch (err) {
      console.warn(`[rates] ${provider.name} failed:`, err);
    } finally {
      clearTimeout(timer);
    }
  }
  // Prefer stale live rates over the static snapshot.
  if (cached?.live) return cached;
  return FALLBACK_RATES;
}
