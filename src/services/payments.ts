import { getCountry } from '../data/countries';
import { buildQuote } from '../domain/pricing';
import { LIFECYCLE } from '../domain/transfers';
import type {
  CardSummary,
  FundingMethod,
  Quote,
  QuoteRequest,
  RatesSnapshot,
  Recipient,
  Transfer,
  TransferStatus,
} from '../domain/types';
import { API_ENABLED, apiGet, apiPost } from './api';
import { recipientStore } from './recipients';
import { readJson, uid, writeJson } from './storage';

/**
 * Payment gateway boundary used by the UI. With VITE_API_URL set it talks to
 * the FXRemit API; otherwise a browser-only mock keeps the demo working.
 */
export interface CreateTransferRequest {
  quote: Quote;
  /** A saved recipient (has a real id) or a new one to create with the transfer. */
  recipient: Recipient;
  saveRecipient: boolean;
  funding: { method: FundingMethod; card?: CardSummary; bankName?: string };
  purpose: string;
  /** Same key for retries of the same submission, so a retry can't double-send. */
  idempotencyKey: string;
}

export interface PaymentGateway {
  /** Prices and locks a quote. `rates` is used only by the offline mock. */
  lockQuote(req: QuoteRequest, rates: RatesSnapshot): Promise<Quote>;
  createTransfer(req: CreateTransferRequest): Promise<Transfer>;
  listTransfers(): Promise<Transfer[]>;
  getTransfer(id: string): Promise<Transfer | undefined>;
  cancelTransfer(id: string): Promise<Transfer>;
}

export const isSavedRecipient = (r: Recipient) => r.id.startsWith('rcp_');

/* ------------------------------------------------------------------ */
/* HTTP                                                                */
/* ------------------------------------------------------------------ */

export const httpGateway: PaymentGateway = {
  lockQuote: (req) => apiPost<Quote>('/v1/quotes', req),
  createTransfer({ quote, recipient, saveRecipient, funding, purpose, idempotencyKey }) {
    const { fullName, country, methodId, details } = recipient;
    return apiPost<Transfer>(
      '/v1/transfers',
      {
        quoteId: quote.id,
        ...(isSavedRecipient(recipient)
          ? { recipientId: recipient.id }
          : { recipient: { fullName, country, methodId, details, save: saveRecipient } }),
        funding,
        purpose,
      },
      { 'Idempotency-Key': idempotencyKey },
    );
  },
  listTransfers: async () => (await apiGet<{ data: Transfer[] }>('/v1/transfers')).data,
  async getTransfer(id) {
    try {
      return await apiGet<Transfer>(`/v1/transfers/${encodeURIComponent(id)}`);
    } catch (e) {
      if ((e as { status?: number }).status === 404) return undefined;
      throw e;
    }
  },
  cancelTransfer: (id) => apiPost<Transfer>(`/v1/transfers/${encodeURIComponent(id)}/cancel`),
};

/* ------------------------------------------------------------------ */
/* Browser-only mock                                                   */
/* ------------------------------------------------------------------ */

const KEY = 'fxr.transfers.v1';
/** Seconds after creation at which the mock reaches each lifecycle status. */
const MOCK_OFFSETS = [0, 8, 16, 30];

function withDerivedStatus(t: Transfer, now = Date.now()): Transfer {
  if (t.status === 'cancelled' || t.status === 'failed') return t;
  const elapsed = (now - Date.parse(t.createdAt)) / 1000;
  const events = LIFECYCLE.map((s, i) => ({ status: s.status, at: new Date(Date.parse(t.createdAt) + MOCK_OFFSETS[i] * 1000).toISOString() }))
    .filter((_, i) => elapsed >= MOCK_OFFSETS[i]);
  return { ...t, status: events[events.length - 1].status as TransferStatus, events };
}

const reference = () =>
  'FXR-' + Array.from({ length: 8 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');

export const mockGateway: PaymentGateway = {
  async lockQuote(req, rates) {
    const country = getCountry(req.receiveCountry);
    const method = country.payoutMethods.find((m) => m.id === req.payoutMethodId) ?? country.payoutMethods[0];
    const r = buildQuote({ ...req, rates, receiveCurrency: country.currency, payoutKind: method.kind });
    if (!r.ok) throw new Error(r.error);
    return { ...r.quote, id: uid('qt'), receiveCountry: req.receiveCountry, payoutMethodId: method.id, funding: req.funding, fixedSide: req.fixedSide };
  },
  async createTransfer(req) {
    await new Promise((r) => setTimeout(r, 600));
    const all = readJson<Transfer[]>(KEY, []);
    const existing = all.find((t) => (t as Transfer & { idempotencyKey?: string }).idempotencyKey === req.idempotencyKey);
    if (existing) return withDerivedStatus(existing);
    if (Date.now() > Date.parse(req.quote.expiresAt)) throw new Error('Your rate has expired. Please get a new quote.');
    let recipient = req.recipient;
    if (!isSavedRecipient(recipient) && req.saveRecipient) recipient = await recipientStore.save(recipient);
    const transfer = {
      id: uid('tr'),
      reference: reference(),
      quote: req.quote,
      recipient,
      funding: req.funding,
      purpose: req.purpose,
      createdAt: new Date().toISOString(),
      status: 'awaiting_funds' as TransferStatus,
      idempotencyKey: req.idempotencyKey,
    };
    writeJson(KEY, [transfer, ...all]);
    return withDerivedStatus(transfer);
  },
  async listTransfers() {
    return readJson<Transfer[]>(KEY, []).map((t) => withDerivedStatus(t));
  },
  async getTransfer(id) {
    const t = readJson<Transfer[]>(KEY, []).find((x) => x.id === id);
    return t && withDerivedStatus(t);
  },
  async cancelTransfer(id) {
    const all = readJson<Transfer[]>(KEY, []);
    const t = all.find((x) => x.id === id);
    if (!t || withDerivedStatus(t).status !== 'awaiting_funds') throw new Error('This transfer can no longer be cancelled.');
    const cancelled: Transfer = {
      ...t,
      status: 'cancelled',
      events: [...(withDerivedStatus(t).events ?? []), { status: 'cancelled', at: new Date().toISOString() }],
    };
    writeJson(KEY, all.map((x) => (x.id === id ? cancelled : x)));
    return cancelled;
  },
};

export const gateway: PaymentGateway = API_ENABLED ? httpGateway : mockGateway;
