import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Flag } from '../components/Flag';
import { StatusBadge } from '../components/StatusBadge';
import { CheckIcon, ChevronLeft } from '../components/icons';
import { getCountry, getPayoutMethod } from '../data/countries';
import { formatMoney, formatRate } from '../domain/pricing';
import type { Transfer } from '../domain/types';
import { formatDateTime } from '../lib/time';
import { MOCK_TIMELINE, gateway } from '../services/payments';

export function TransferDetailPage() {
  const { id } = useParams();
  const [t, setT] = useState<Transfer | null>();

  useEffect(() => {
    const load = () => gateway.getTransfer(id!).then((x) => setT(x ?? null));
    void load();
    const iv = setInterval(load, 1000);
    return () => clearInterval(iv);
  }, [id]);

  if (t === undefined) return null;
  if (t === null)
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <p className="font-medium">Transfer not found</p>
        <Link to="/transfers" className="btn-secondary mt-4">
          Back to activity
        </Link>
      </div>
    );

  const country = getCountry(t.recipient.country);
  const method = getPayoutMethod(t.recipient.country, t.recipient.methodId);
  const currentIdx = MOCK_TIMELINE.findIndex((s) => s.status === t.status);

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
      <Link to="/transfers" className="btn-ghost -ml-3 mb-4 py-2 text-sm">
        <ChevronLeft className="size-4" /> Activity
      </Link>

      <div className="card overflow-hidden">
        <div className="bg-brand-900 px-5 py-6 text-white sm:px-8">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-brand-200">{t.reference}</p>
            <StatusBadge status={t.status} />
          </div>
          <p className="mt-4 text-sm text-brand-200">
            {t.status === 'paid_out' ? `${t.recipient.fullName} received` : `${t.recipient.fullName} will receive`}
          </p>
          <p className="text-3xl font-bold tracking-tight sm:text-4xl">
            {formatMoney(t.quote.receiveAmount, t.quote.receiveCurrency)}
          </p>
          <p className="mt-2 flex items-center gap-2 text-sm text-brand-100/80">
            <Flag code={country.code} size={18} /> {country.name} · {method?.label} · {method?.eta}
          </p>
        </div>

        <div className="grid gap-8 p-5 sm:grid-cols-2 sm:p-8">
          <section>
            <h2 className="mb-4 text-sm font-semibold">Tracking</h2>
            <ol className="relative space-y-5">
              {MOCK_TIMELINE.map((s, i) => {
                const done = i <= currentIdx;
                const active = i === currentIdx + 1;
                return (
                  <li key={s.status} className="relative flex gap-3">
                    {i < MOCK_TIMELINE.length - 1 && (
                      <span className={`absolute top-7 left-[13px] h-[calc(100%-4px)] w-0.5 ${i < currentIdx ? 'bg-brand-600' : 'bg-slate-200'}`} />
                    )}
                    <span
                      className={`relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full ${
                        done ? 'bg-brand-600 text-white' : active ? 'bg-white ring-2 ring-brand-600' : 'bg-slate-100'
                      }`}
                    >
                      {done ? <CheckIcon className="size-4" /> : active ? <span className="size-2 animate-pulse rounded-full bg-brand-600" /> : null}
                    </span>
                    <div className="pt-0.5">
                      <p className={`text-sm font-medium ${done ? 'text-slate-900' : 'text-slate-400'}`}>{s.label}</p>
                      {i === 0 && <p className="text-xs text-slate-500">{formatDateTime(t.createdAt)}</p>}
                    </div>
                  </li>
                );
              })}
            </ol>
            <p className="mt-4 text-xs text-slate-400">Status progression is simulated in this prototype.</p>
          </section>

          <section className="space-y-2.5 text-sm">
            <h2 className="mb-4 text-sm font-semibold">Details</h2>
            <D label="You sent" value={formatMoney(t.quote.sendAmount, t.quote.sendCurrency)} />
            <D label="Fees" value={formatMoney(t.quote.fee, t.quote.sendCurrency)} />
            <D label="Rate" value={`1 ${t.quote.sendCurrency} = ${formatRate(t.quote.customerRate)} ${t.quote.receiveCurrency}`} />
            <D label="Rate source" value={t.quote.rateSource} />
            <D
              label="Paid with"
              value={t.funding.method === 'card' ? `${t.funding.card?.brand} •••• ${t.funding.card?.last4}` : `Bank · ${t.funding.bankName}`}
            />
            <D label="Reason" value={t.purpose} />
            <div className="border-t border-slate-100 pt-2.5" />
            {method?.fields.map((f) => (t.recipient.details[f.name] ? <D key={f.name} label={f.label} value={t.recipient.details[f.name]} /> : null))}
          </section>
        </div>
      </div>
    </div>
  );
}

function D({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-medium break-all">{value}</span>
    </div>
  );
}
