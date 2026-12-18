import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Flag } from '../components/Flag';
import { PayoutKindIcon, SendIcon, TrashIcon } from '../components/icons';
import { getCountry, getPayoutMethod } from '../data/countries';
import { maskTail, primaryIdentifier } from '../domain/validators';
import type { Recipient } from '../domain/types';
import { recipientStore } from '../services/recipients';
import { useDraft } from '../state/DraftContext';

export function RecipientsPage() {
  const [items, setItems] = useState<Recipient[]>();
  const [error, setError] = useState<string>();
  const reload = () =>
    recipientStore
      .list()
      .then(setItems)
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load recipients'));
  useEffect(() => {
    void reload();
  }, []);
  const { update } = useDraft();
  const navigate = useNavigate();

  const sendTo = (r: Recipient) => {
    update({ receiveCountry: r.country });
    update({ payoutMethodId: r.methodId, recipient: r });
    navigate('/send');
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Recipients</h1>
      {error && <p className="mb-4 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      {!items ? null : items.length === 0 ? (
        <div className="card p-10 text-center">
          <p className="font-medium">No saved recipients</p>
          <p className="mt-1 text-sm text-slate-500">Recipients you save while sending appear here.</p>
          <Link to="/send" className="btn-primary mt-5">
            Send money
          </Link>
        </div>
      ) : (
        <ul className="space-y-2">
          {items.map((r) => {
            const m = getPayoutMethod(r.country, r.methodId);
            const firstVal = primaryIdentifier(r.details);
            return (
              <li key={r.id} className="card flex items-center gap-3 p-4">
                <div className="relative">
                  <span className="flex size-11 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-900">
                    {r.fullName
                      .split(' ')
                      .map((p) => p[0])
                      .slice(0, 2)
                      .join('')}
                  </span>
                  <Flag code={r.country} size={18} className="absolute -right-1 -bottom-1 ring-2 ring-white" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{r.fullName}</p>
                  <p className="flex items-center gap-1 truncate text-xs text-slate-500">
                    {m && <PayoutKindIcon kind={m.kind} className="size-3.5" />}
                    {m?.label} · {r.details.provider ?? r.details.bankName ?? getCountry(r.country).name} {maskTail(firstVal)}
                  </p>
                </div>
                <button className="btn-ghost py-2 text-brand-700" onClick={() => sendTo(r)} aria-label={`Send to ${r.fullName}`}>
                  <SendIcon className="size-4" />
                  <span className="hidden sm:inline">Send</span>
                </button>
                <button
                  className="btn-ghost py-2 text-slate-400 hover:text-rose-600"
                  aria-label={`Delete ${r.fullName}`}
                  onClick={() => {
                    if (confirm(`Delete ${r.fullName}?`)) {
                      recipientStore
                        .remove(r.id)
                        .then(reload)
                        .catch((e) => setError(e instanceof Error ? e.message : 'Could not delete'));
                    }
                  }}
                >
                  <TrashIcon className="size-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
