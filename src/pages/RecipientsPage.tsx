import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { EmptyState, ListSkeleton, PageHeader } from '../components/EmptyState';
import { Flag } from '../components/Flag';
import { PayoutKindIcon, RecipientsIcon, SendIcon, TrashIcon } from '../components/icons';
import { getCountry, getPayoutMethod } from '../data/countries';
import { maskTail, primaryIdentifier } from '../domain/validators';
import type { Recipient } from '../domain/types';
import { recipientStore } from '../services/recipients';
import { useDraft } from '../state/DraftContext';
import { initials } from './AccountPage';

export function RecipientsPage() {
  const [items, setItems] = useState<Recipient[]>();
  const [error, setError] = useState<string>();
  const reload = () =>
    recipientStore
      .list()
      .then(setItems)
      .catch((e) => {
        setError(e instanceof Error ? e.message : 'Could not load recipients');
        setItems((cur) => cur ?? []);
      });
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
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
      <PageHeader title="Recipients" subtitle="People you’ve sent to before. Tap send to start a new transfer to them." />
      {error && <p className="mb-4 rounded-2xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">{error}</p>}
      {!items ? (
        <ListSkeleton />
      ) : items.length === 0 ? (
        <EmptyState
          icon={RecipientsIcon}
          title="No saved recipients"
          body="Recipients you save while sending appear here, ready for next time."
          action={
            <Link to="/send" className="btn-primary">
              <SendIcon className="size-[18px]" /> Send money
            </Link>
          }
        />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {items.map((r) => {
            const m = getPayoutMethod(r.country, r.methodId);
            const firstVal = primaryIdentifier(r.details);
            return (
              <li key={r.id} className="card flex items-center gap-3 p-4">
                <div className="relative shrink-0">
                  <span className="flex size-12 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-brand-700 text-sm font-bold text-white">
                    {initials(r.fullName)}
                  </span>
                  <Flag code={r.country} size={20} className="absolute -right-1 -bottom-1 ring-2 ring-surface" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{r.fullName}</p>
                  <p className="flex items-center gap-1.5 truncate text-xs text-muted">
                    {m && <PayoutKindIcon kind={m.kind} className="size-3.5 shrink-0" />}
                    <span className="truncate">
                      {m?.label} · {r.details.provider ?? r.details.bankName ?? getCountry(r.country).name} {maskTail(firstVal)}
                    </span>
                  </p>
                </div>
                <button className="btn-primary px-3.5 py-2" onClick={() => sendTo(r)} aria-label={`Send to ${r.fullName}`}>
                  <SendIcon className="size-4" />
                  <span className="hidden sm:inline">Send</span>
                </button>
                <button
                  className="icon-btn text-faint hover:bg-danger-soft hover:text-danger"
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
                  <TrashIcon className="size-[18px]" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
