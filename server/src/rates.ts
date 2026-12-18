import type { RatesSnapshot } from '../../src/domain/types';
import { FALLBACK_RATES, fetchFirstAvailable, PROVIDERS, type RateProvider } from '../../src/services/rateProviders';

export interface RateSource {
  get(): Promise<RatesSnapshot>;
}

/**
 * Server-side rate cache. Refreshes from the public feeds at most once per TTL
 * (single-flight), keeps the last live snapshot if feeds fail, and only falls
 * back to the bundled indicative snapshot when it has never had live rates.
 */
export class RateService implements RateSource {
  private snapshot: RatesSnapshot | null = null;
  private inflight: Promise<RatesSnapshot> | null = null;
  private lastAttempt = 0;

  constructor(
    private readonly providers: RateProvider[] = PROVIDERS,
    private readonly ttlMs = 10 * 60_000,
    /** After a failed refresh, wait this long before trying the feeds again. */
    private readonly retryMs = 60_000,
  ) {}

  async get(): Promise<RatesSnapshot> {
    const fresh = this.snapshot?.live && Date.now() - Date.parse(this.snapshot.fetchedAt) < this.ttlMs;
    if (fresh) return this.snapshot!;
    if (this.inflight) return this.inflight;
    // Don't make every request wait on feeds that just failed.
    if (Date.now() - this.lastAttempt < this.retryMs) return this.snapshot ?? FALLBACK_RATES;
    return (this.inflight = this.refresh().finally(() => (this.inflight = null)));
  }

  private async refresh(): Promise<RatesSnapshot> {
    this.lastAttempt = Date.now();
    const live = await fetchFirstAvailable(this.providers);
    if (live) this.snapshot = live;
    return this.snapshot ?? FALLBACK_RATES;
  }
}

/** Fixed rates, for tests. */
export const staticRates = (snapshot: RatesSnapshot): RateSource => ({ get: async () => snapshot });
