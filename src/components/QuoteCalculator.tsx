import { useEffect, useState, type ReactNode } from 'react';
import { getCountry } from '../data/countries';
import { getCurrency } from '../data/currencies';
import { formatMoney, formatRate } from '../domain/pricing';
import { timeAgo } from '../lib/time';
import { useDraft } from '../state/DraftContext';
import { useRates } from '../state/RatesContext';
import { DestinationPicker, SendCurrencyPicker } from './Pickers';
import { PayoutKindIcon } from './icons';

function AmountRow({
  id,
  label,
  value,
  onChange,
  picker,
  decimals,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  picker: ReactNode;
  decimals: number;
}) {
  return (
    <div className="rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200 focus-within:ring-2 focus-within:ring-brand-500">
      <label htmlFor={id} className="block text-xs font-medium text-slate-500">
        {label}
      </label>
      <div className="mt-1 flex items-center gap-3">
        <input
          id={id}
          inputMode={decimals ? 'decimal' : 'numeric'}
          autoComplete="off"
          size={1}
          className="w-full min-w-0 flex-1 bg-transparent text-2xl font-semibold tracking-tight text-slate-900 outline-none sm:text-3xl"
          value={value}
          onChange={(e) => {
            const v = e.target.value.replace(/[^\d.,]/g, '');
            onChange(v);
          }}
        />
        {picker}
      </div>
    </div>
  );
}

const fmtInput = (n: number, decimals: number) =>
  new Intl.NumberFormat('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: true }).format(n);

export function QuoteCalculator({ onContinue, compact = false }: { onContinue?: () => void; compact?: boolean }) {
  const { draft, update, quote } = useDraft();
  const { rates, loading, refresh } = useRates();
  const country = getCountry(draft.receiveCountry);
  const method = country.payoutMethods.find((m) => m.id === draft.payoutMethodId) ?? country.payoutMethods[0];
  const sendCur = getCurrency(draft.sendCurrency);
  const recvCur = getCurrency(country.currency);
  const q = quote.quote;

  // Local text so the active field isn't reformatted mid-typing.
  const [sendText, setSendText] = useState(draft.fixedSide === 'send' ? draft.amount : '');
  const [recvText, setRecvText] = useState(draft.fixedSide === 'receive' ? draft.amount : '');

  useEffect(() => {
    if (draft.fixedSide === 'send') setRecvText(q ? fmtInput(q.receiveAmount, recvCur.decimals) : '');
    else setSendText(q ? fmtInput(q.sendAmount, sendCur.decimals) : '');
  }, [q?.receiveAmount, q?.sendAmount, draft.fixedSide, recvCur.decimals, sendCur.decimals, q]);

  return (
    <div className="space-y-3">
      <AmountRow
        id="send-amount"
        label="You send"
        value={sendText}
        decimals={sendCur.decimals}
        onChange={(v) => {
          setSendText(v);
          update({ amount: v, fixedSide: 'send' });
        }}
        picker={<SendCurrencyPicker value={draft.sendCurrency} onChange={(c) => update({ sendCurrency: c })} />}
      />

      <div className="relative pl-6">
        <div className="absolute top-0 bottom-0 left-[11px] w-px bg-slate-200" />
        <dl className="space-y-1.5 py-1 text-sm">
          <div className="flex items-center justify-between gap-2">
            <dt className="flex items-center gap-2 text-slate-500">
              <span className="relative -ml-[19px] size-2 rounded-full bg-slate-300 ring-4 ring-slate-50" />
              Fees
            </dt>
            <dd className="font-medium text-slate-700">{q ? `− ${formatMoney(q.fee, q.sendCurrency)}` : '—'}</dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="flex items-center gap-2 text-slate-500">
              <span className="relative -ml-[19px] size-2 rounded-full bg-slate-300 ring-4 ring-slate-50" />
              We convert
            </dt>
            <dd className="font-medium text-slate-700">{q ? formatMoney(q.convertedAmount, q.sendCurrency) : '—'}</dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="flex items-center gap-2 text-slate-500">
              <span className="relative -ml-[19px] size-2 rounded-full bg-brand-500 ring-4 ring-slate-50" />
              Our rate
            </dt>
            <dd className="font-semibold text-brand-800">
              {q ? `1 ${q.sendCurrency} = ${formatRate(q.customerRate)} ${q.receiveCurrency}` : '—'}
            </dd>
          </div>
        </dl>
      </div>

      <AmountRow
        id="receive-amount"
        label={`Recipient gets in ${country.name}`}
        value={recvText}
        decimals={recvCur.decimals}
        onChange={(v) => {
          setRecvText(v);
          update({ amount: v, fixedSide: 'receive' });
        }}
        picker={<DestinationPicker value={draft.receiveCountry} onChange={(c) => update({ receiveCountry: c })} />}
      />

      {!compact && (
        <div>
          <p className="mb-2 text-xs font-medium text-slate-500">Receive by</p>
          <div className="flex flex-wrap gap-2">
            {country.payoutMethods.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => update({ payoutMethodId: m.id })}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition ${
                  m.id === method.id
                    ? 'bg-brand-900 text-white ring-brand-900'
                    : 'bg-white text-slate-700 ring-slate-300 hover:bg-slate-50'
                }`}
              >
                <PayoutKindIcon kind={m.kind} className="size-3.5" />
                {m.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {!quote.ok && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{quote.error}</p>}

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-slate-500">
        <span className="flex items-center gap-1.5">
          <span className={`size-1.5 rounded-full ${rates.live ? 'bg-emerald-500' : 'bg-amber-500'}`} />
          {q && (
            <>
              Mid-market {formatRate(q.midRate)} · {(q.marginPct * 100).toFixed(1)}% FX margin
            </>
          )}
        </span>
        <span>
          Arrives: <strong className="font-medium text-slate-700">{method.eta}</strong>
        </span>
      </div>
      <p className="flex items-center justify-between text-[11px] text-slate-400">
        <span>
          {rates.live ? 'Live' : 'Indicative'} rate · {rates.source} · {timeAgo(rates.asOf)}
        </span>
        <button onClick={() => void refresh()} className="font-medium text-brand-700 hover:underline" disabled={loading}>
          {loading ? 'Updating…' : 'Refresh'}
        </button>
      </p>

      {onContinue && (
        <button className="btn-primary w-full py-3.5 text-base" disabled={!quote.ok} onClick={onContinue}>
          Continue
        </button>
      )}
    </div>
  );
}
