import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Flag } from '../components/Flag';
import { COUNTRIES, REGIONS } from '../data/countries';
import { CURRENCIES, CURRENCY_FLAG_COUNTRY, SEND_CURRENCIES } from '../data/currencies';
import { formatRate, marginFor, midRate } from '../domain/pricing';
import { formatDateTime, timeAgo } from '../lib/time';
import { useDraft } from '../state/DraftContext';
import { useRates } from '../state/RatesContext';

const REGION_OF: Record<string, string> = Object.fromEntries(COUNTRIES.map((c) => [c.currency, c.region]));
const COUNTRY_FOR_CURRENCY: Record<string, string> = Object.fromEntries(
  [...COUNTRIES].reverse().map((c) => [c.currency, c.code]),
);

export function RatesPage() {
  const { rates, loading, refresh } = useRates();
  const { update } = useDraft();
  const navigate = useNavigate();
  const [base, setBase] = useState('GBP');
  const [q, setQ] = useState('');

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return CURRENCIES.filter((c) => c.code !== base).filter(
      (c) => !needle || `${c.code} ${c.name}`.toLowerCase().includes(needle),
    );
  }, [base, q]);

  const sendTo = (code: string) => {
    const country = COUNTRY_FOR_CURRENCY[code];
    if (!country) return;
    update({ sendCurrency: base, receiveCountry: country, amount: '100', fixedSide: 'send' });
    navigate('/send');
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Exchange rates</h1>
          <p className="mt-1 text-sm text-slate-500">
            {rates.live ? 'Live' : 'Indicative'} mid-market reference rates from {rates.source}. Published{' '}
            {formatDateTime(rates.asOf)} ({timeAgo(rates.asOf)}).
          </p>
        </div>
        <button className="btn-secondary" onClick={() => void refresh()} disabled={loading}>
          {loading ? 'Refreshing…' : 'Refresh rates'}
        </button>
      </div>

      {!rates.live && (
        <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Live rate feeds are unreachable right now, so you’re seeing a bundled indicative snapshot. Quotes will update
          automatically when a feed is available.
        </p>
      )}

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
          {SEND_CURRENCIES.map((c) => (
            <button
              key={c.code}
              onClick={() => setBase(c.code)}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                base === c.code ? 'bg-white shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Flag code={CURRENCY_FLAG_COUNTRY[c.code]} size={16} />
              {c.code}
            </button>
          ))}
        </div>
        <input
          className="input sm:max-w-xs"
          placeholder="Filter currencies"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Filter currencies"
        />
      </div>

      <div className="mt-6 space-y-8">
        {REGIONS.map((region) => {
          const list = rows.filter((c) => REGION_OF[c.code] === region);
          if (!list.length) return null;
          return (
            <section key={region}>
              <h2 className="mb-3 text-sm font-semibold tracking-wide text-slate-500 uppercase">{region}</h2>
              <div className="card overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="hidden bg-slate-50 text-left text-xs text-slate-500 sm:table-header-group">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Currency</th>
                      <th className="px-4 py-2.5 text-right font-medium">1 {base} =</th>
                      <th className="px-4 py-2.5 text-right font-medium">Our rate</th>
                      <th className="px-4 py-2.5 text-right font-medium">1 unit = {base}</th>
                      <th className="px-4 py-2.5" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {list.map((c) => {
                      const mid = midRate(rates, base, c.code);
                      const ours = mid * (1 - marginFor(base, c.code));
                      return (
                        <tr key={c.code} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <Flag code={CURRENCY_FLAG_COUNTRY[c.code]} size={28} />
                              <div>
                                <p className="font-semibold">{c.code}</p>
                                <p className="text-xs text-slate-500">{c.name}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            {formatRate(mid)}
                            <span className="block text-[11px] text-slate-400 sm:hidden">ours {formatRate(ours)}</span>
                          </td>
                          <td className="hidden px-4 py-3 text-right font-mono text-brand-800 tabular-nums sm:table-cell">
                            {formatRate(ours)}
                          </td>
                          <td className="hidden px-4 py-3 text-right font-mono text-slate-500 tabular-nums sm:table-cell">
                            {formatRate(1 / mid)}
                          </td>
                          <td className="w-px px-4 py-3 text-right">
                            {COUNTRY_FOR_CURRENCY[c.code] && (
                              <button className="btn-ghost py-1.5 text-xs text-brand-700" onClick={() => sendTo(c.code)}>
                                Send
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
