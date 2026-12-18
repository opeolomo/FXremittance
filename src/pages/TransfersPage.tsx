import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flag } from '../components/Flag';
import { StatusBadge } from '../components/StatusBadge';
import { ChevronRight, SendIcon } from '../components/icons';
import { formatMoney } from '../domain/pricing';
import type { Transfer } from '../domain/types';
import { formatDateTime } from '../lib/time';
import { gateway } from '../services/payments';

export function TransfersPage() {
  const [items, setItems] = useState<Transfer[]>();

  useEffect(() => {
    const load = () => gateway.listTransfers().then(setItems).catch(() => setItems((cur) => cur ?? []));
    void load();
    const id = setInterval(load, 3000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Activity</h1>
        <Link to="/send" className="btn-primary py-2.5">
          <SendIcon className="size-4" /> New transfer
        </Link>
      </div>

      {items && items.length === 0 && (
        <div className="card p-10 text-center">
          <p className="font-medium">No transfers yet</p>
          <p className="mt-1 text-sm text-slate-500">Your transfers will show up here.</p>
        </div>
      )}

      <ul className="space-y-2">
        {items?.map((t) => (
          <li key={t.id}>
            <Link to={`/transfers/${t.id}`} className="card flex items-center gap-3 p-4 hover:ring-slate-300">
              <Flag code={t.recipient.country} size={36} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{t.recipient.fullName}</p>
                <p className="text-xs text-slate-500">
                  {formatDateTime(t.createdAt)} · {t.reference}
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold">{formatMoney(t.quote.receiveAmount, t.quote.receiveCurrency)}</p>
                <StatusBadge status={t.status} />
              </div>
              <ChevronRight className="size-4 text-slate-400" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
