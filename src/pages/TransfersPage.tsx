import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ListSkeleton, PageHeader } from '../components/EmptyState';
import { Flag } from '../components/Flag';
import { StatusBadge } from '../components/StatusBadge';
import { ActivityIcon, ChevronRight, SendIcon } from '../components/icons';
import { formatMoney } from '../domain/pricing';
import type { Transfer } from '../domain/types';
import { formatDateTime } from '../lib/time';
import { gateway } from '../services/payments';

const dayLabel = (iso: string) => {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86_400_000);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' });
};

export function TransfersPage() {
  const [items, setItems] = useState<Transfer[]>();

  useEffect(() => {
    const load = () => gateway.listTransfers().then(setItems).catch(() => setItems((cur) => cur ?? []));
    void load();
    const id = setInterval(load, 3000);
    return () => clearInterval(id);
  }, []);

  const groups: { day: string; items: Transfer[] }[] = [];
  for (const t of items ?? []) {
    const day = dayLabel(t.createdAt);
    const g = groups.at(-1);
    if (g?.day === day) g.items.push(t);
    else groups.push({ day, items: [t] });
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
      <PageHeader
        title="Activity"
        subtitle="Track every transfer from payment to payout."
        action={
          <Link to="/send" className="btn-primary hidden py-2.5 sm:inline-flex">
            <SendIcon className="size-[18px]" /> New transfer
          </Link>
        }
      />

      {!items && <ListSkeleton />}
      {items && items.length === 0 && (
        <EmptyState
          icon={ActivityIcon}
          title="No transfers yet"
          body="When you send money, you can follow each step here until it lands."
          action={
            <Link to="/send" className="btn-primary">
              <SendIcon className="size-[18px]" /> Send money
            </Link>
          }
        />
      )}

      <div className="space-y-6">
        {groups.map((g) => (
          <section key={g.day}>
            <h2 className="eyebrow mb-2 px-1">{g.day}</h2>
            <ul className="card divide-y divide-line overflow-hidden">
              {g.items.map((t) => (
                <li key={t.id}>
                  <Link to={`/transfers/${t.id}`} className="flex items-center gap-3 p-4 transition hover:bg-subtle sm:gap-4">
                    <Flag code={t.recipient.country} size={40} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{t.recipient.fullName}</p>
                      <p className="truncate text-xs text-muted">
                        <span className="sm:hidden">{new Date(t.createdAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</span>
                        <span className="hidden sm:inline">{formatDateTime(t.createdAt)}</span> · {t.reference}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <p className="text-sm font-bold tabular-nums">{formatMoney(t.quote.receiveAmount, t.quote.receiveCurrency)}</p>
                      <StatusBadge status={t.status} />
                    </div>
                    <ChevronRight className="hidden size-4 text-faint sm:block" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
