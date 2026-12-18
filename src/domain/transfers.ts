import type { TransferStatus } from './types';

/** Happy-path lifecycle, in order, with customer-facing labels. */
export const LIFECYCLE: { status: TransferStatus; label: string }[] = [
  { status: 'awaiting_funds', label: 'Transfer created' },
  { status: 'funds_received', label: 'Payment received' },
  { status: 'converting', label: 'Currency converted' },
  { status: 'paid_out', label: 'Paid out to recipient' },
];

/** Allowed status transitions. Provider webhooks and the simulator must go through this. */
export const TRANSITIONS: Record<TransferStatus, TransferStatus[]> = {
  awaiting_funds: ['funds_received', 'cancelled', 'failed'],
  funds_received: ['converting', 'failed'],
  converting: ['paid_out', 'failed'],
  paid_out: [],
  failed: [],
  cancelled: [],
};

export const TERMINAL: TransferStatus[] = ['paid_out', 'failed', 'cancelled'];

export function canTransition(from: TransferStatus, to: TransferStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export function nextHappyStatus(status: TransferStatus): TransferStatus | undefined {
  const i = LIFECYCLE.findIndex((s) => s.status === status);
  return i >= 0 ? LIFECYCLE[i + 1]?.status : undefined;
}
