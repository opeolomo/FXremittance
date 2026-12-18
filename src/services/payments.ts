import type { CardSummary, FundingMethod, Quote, Recipient, Transfer, TransferStatus } from '../domain/types';
import { readJson, uid, writeJson } from './storage';

/**
 * Payment gateway boundary. The MVP ships a mock implementation that stores
 * transfers locally and simulates status progression. Replace with real
 * integrations (pay-in acquirer / open banking, FX execution, payout rails).
 */
export interface CreateTransferRequest {
  quote: Quote;
  recipient: Recipient;
  funding: { method: FundingMethod; card?: CardSummary; bankName?: string };
  purpose: string;
}

export interface PaymentGateway {
  createTransfer(req: CreateTransferRequest): Promise<Transfer>;
  listTransfers(): Promise<Transfer[]>;
  getTransfer(id: string): Promise<Transfer | undefined>;
}

const KEY = 'fxr.transfers.v1';

/** Mock timeline: seconds after creation at which each status is reached. */
export const MOCK_TIMELINE: { status: TransferStatus; afterSec: number; label: string }[] = [
  { status: 'awaiting_funds', afterSec: 0, label: 'Transfer created' },
  { status: 'funds_received', afterSec: 8, label: 'Payment received' },
  { status: 'converting', afterSec: 16, label: 'Currency converted' },
  { status: 'paid_out', afterSec: 30, label: 'Paid out to recipient' },
];

export function deriveStatus(t: Transfer, now = Date.now()): TransferStatus {
  if (t.status === 'failed') return 'failed';
  const elapsed = (now - Date.parse(t.createdAt)) / 1000;
  let current: TransferStatus = 'awaiting_funds';
  for (const step of MOCK_TIMELINE) if (elapsed >= step.afterSec) current = step.status;
  return current;
}

const reference = () =>
  'FXR-' + Array.from({ length: 8 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');

export const mockGateway: PaymentGateway = {
  async createTransfer(req) {
    await new Promise((r) => setTimeout(r, 900));
    if (Date.now() > Date.parse(req.quote.expiresAt)) throw new Error('Your rate has expired. Please refresh the quote.');
    const transfer: Transfer = {
      id: uid('tr'),
      reference: reference(),
      ...req,
      createdAt: new Date().toISOString(),
      status: 'awaiting_funds',
    };
    const all = readJson<Transfer[]>(KEY, []);
    writeJson(KEY, [transfer, ...all]);
    return transfer;
  },
  async listTransfers() {
    return readJson<Transfer[]>(KEY, []).map((t) => ({ ...t, status: deriveStatus(t) }));
  },
  async getTransfer(id) {
    const t = readJson<Transfer[]>(KEY, []).find((x) => x.id === id);
    return t && { ...t, status: deriveStatus(t) };
  },
};

export const gateway: PaymentGateway = mockGateway;
