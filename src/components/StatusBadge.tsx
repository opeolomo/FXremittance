import type { TransferStatus } from '../domain/types';

const MAP: Record<TransferStatus, { label: string; cls: string; dot: string; live?: boolean }> = {
  awaiting_funds: { label: 'Awaiting payment', cls: 'bg-warn-soft text-warn', dot: 'bg-warn', live: true },
  funds_received: { label: 'Payment received', cls: 'bg-info-soft text-info', dot: 'bg-info', live: true },
  converting: { label: 'Converting', cls: 'bg-violet-soft text-violet', dot: 'bg-violet', live: true },
  paid_out: { label: 'Completed', cls: 'bg-ok-soft text-ok', dot: 'bg-ok' },
  failed: { label: 'Failed', cls: 'bg-danger-soft text-danger', dot: 'bg-danger' },
  cancelled: { label: 'Cancelled', cls: 'bg-subtle text-muted', dot: 'bg-faint' },
};

/** `onHero` suits the dark brand header of the transfer page. */
export function StatusBadge({ status, onHero = false }: { status: TransferStatus; onHero?: boolean }) {
  const s = onHero ? { ...MAP[status], cls: 'bg-white/15 text-white ring-1 ring-white/25 backdrop-blur', dot: MAP[status].live ? 'bg-brand-300' : 'bg-white' } : MAP[status];
  return (
    <span className={`pill gap-1.5 ${s.cls}`}>
      <span className="relative flex size-1.5">
        {s.live && <span className={`absolute inset-0 animate-ping rounded-full opacity-60 ${s.dot}`} />}
        <span className={`relative size-1.5 rounded-full ${s.dot}`} />
      </span>
      {s.label}
    </span>
  );
}
