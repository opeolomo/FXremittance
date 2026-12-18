import type { TransferStatus } from '../domain/types';

const MAP: Record<TransferStatus, { label: string; cls: string }> = {
  awaiting_funds: { label: 'Awaiting payment', cls: 'bg-amber-50 text-amber-800' },
  funds_received: { label: 'Payment received', cls: 'bg-sky-50 text-sky-800' },
  converting: { label: 'Converting', cls: 'bg-indigo-50 text-indigo-800' },
  paid_out: { label: 'Completed', cls: 'bg-emerald-50 text-emerald-800' },
  failed: { label: 'Failed', cls: 'bg-rose-50 text-rose-800' },
  cancelled: { label: 'Cancelled', cls: 'bg-slate-100 text-slate-600' },
};

export function StatusBadge({ status }: { status: TransferStatus }) {
  const s = MAP[status];
  return <span className={`pill ${s.cls}`}>{s.label}</span>;
}
