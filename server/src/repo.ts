import { randomBytes, randomUUID } from 'node:crypto';
import { getCountry } from '../../src/data/countries';
import { canTransition, TERMINAL } from '../../src/domain/transfers';
import type {
  CardSummary,
  FundingMethod,
  Quote,
  Recipient,
  Transfer,
  TransferEvent,
  TransferStatus,
} from '../../src/domain/types';
import type { Db, Queryable } from './db';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

const iso = (v: unknown): string => (v instanceof Date ? v.toISOString() : new Date(String(v)).toISOString());
const num = (v: unknown): number => Number(v);
const id = (prefix: string) => `${prefix}_${randomUUID().replace(/-/g, '').slice(0, 20)}`;
const REF_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newReference = () =>
  'FXR-' + Array.from(randomBytes(8), (b) => REF_ALPHABET[b % REF_ALPHABET.length]).join('');

/* ------------------------------------------------------------------ */
/* Quotes                                                              */
/* ------------------------------------------------------------------ */

type QuoteRow = Record<string, unknown>;

function quoteFromRow(r: QuoteRow): Quote & { usedAt: string | null; rateLive: boolean } {
  return {
    id: r.id as string,
    receiveCountry: (r.receive_country as string).trim(),
    payoutMethodId: r.payout_method_id as string,
    funding: r.funding_method as FundingMethod,
    fixedSide: r.fixed_side as 'send' | 'receive',
    sendCurrency: (r.send_currency as string).trim(),
    receiveCurrency: (r.receive_currency as string).trim(),
    sendAmount: num(r.send_amount),
    receiveAmount: num(r.receive_amount),
    convertedAmount: num(r.converted_amount),
    fee: num(r.fee),
    feeBreakdown: r.fee_breakdown as Quote['feeBreakdown'],
    midRate: num(r.mid_rate),
    customerRate: num(r.customer_rate),
    marginPct: num(r.margin_pct),
    rateSource: r.rate_source as string,
    rateAsOf: iso(r.rate_as_of),
    createdAt: iso(r.created_at),
    expiresAt: iso(r.expires_at),
    usedAt: r.used_at ? iso(r.used_at) : null,
    rateLive: Boolean(r.rate_live),
  };
}

export const publicQuote = ({ usedAt: _u, rateLive: _l, ...q }: ReturnType<typeof quoteFromRow>): Quote => q;

export async function insertQuote(
  db: Queryable,
  customerId: string,
  q: Quote & { receiveCountry: string; payoutMethodId: string; funding: FundingMethod; fixedSide: 'send' | 'receive' },
  rateLive: boolean,
): Promise<Quote> {
  const [row] = await db.query(
    `INSERT INTO quotes (id, customer_id, send_currency, receive_currency, receive_country, payout_method_id,
        funding_method, fixed_side, send_amount, receive_amount, converted_amount, fee, fee_breakdown,
        mid_rate, customer_rate, margin_pct, rate_source, rate_as_of, rate_live, created_at, expires_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)
     RETURNING *`,
    [
      id('qt'), customerId, q.sendCurrency, q.receiveCurrency, q.receiveCountry, q.payoutMethodId,
      q.funding, q.fixedSide, q.sendAmount, q.receiveAmount, q.convertedAmount, q.fee, JSON.stringify(q.feeBreakdown),
      q.midRate, q.customerRate, q.marginPct, q.rateSource, q.rateAsOf, rateLive, q.createdAt, q.expiresAt,
    ],
  );
  return publicQuote(quoteFromRow(row));
}

export async function getQuote(db: Queryable, customerId: string, quoteId: string, forUpdate = false) {
  const [row] = await db.query(
    `SELECT * FROM quotes WHERE id = $1 AND customer_id = $2 ${forUpdate ? 'FOR UPDATE' : ''}`,
    [quoteId, customerId],
  );
  return row ? quoteFromRow(row) : undefined;
}

/* ------------------------------------------------------------------ */
/* Recipients                                                          */
/* ------------------------------------------------------------------ */

function recipientFromRow(r: Record<string, unknown>): Recipient {
  return {
    id: r.id as string,
    fullName: r.full_name as string,
    country: (r.country as string).trim(),
    currency: (r.currency as string).trim(),
    methodId: r.method_id as string,
    details: r.details as Record<string, string>,
    createdAt: iso(r.created_at),
  };
}

export type NewRecipient = Omit<Recipient, 'id' | 'createdAt' | 'currency'>;

export async function insertRecipient(db: Queryable, customerId: string, r: NewRecipient): Promise<Recipient> {
  const [row] = await db.query(
    `INSERT INTO recipients (id, customer_id, full_name, country, currency, method_id, details)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [id('rcp'), customerId, r.fullName, r.country, getCountry(r.country).currency, r.methodId, JSON.stringify(r.details)],
  );
  return recipientFromRow(row);
}

export async function listRecipients(db: Queryable, customerId: string): Promise<Recipient[]> {
  const rows = await db.query(
    'SELECT * FROM recipients WHERE customer_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 200',
    [customerId],
  );
  return rows.map(recipientFromRow);
}

export async function getRecipient(db: Queryable, customerId: string, recipientId: string) {
  const [row] = await db.query('SELECT * FROM recipients WHERE id = $1 AND customer_id = $2 AND deleted_at IS NULL', [
    recipientId,
    customerId,
  ]);
  return row ? recipientFromRow(row) : undefined;
}

export async function deleteRecipient(db: Queryable, customerId: string, recipientId: string): Promise<boolean> {
  const rows = await db.query(
    'UPDATE recipients SET deleted_at = now() WHERE id = $1 AND customer_id = $2 AND deleted_at IS NULL RETURNING id',
    [recipientId, customerId],
  );
  return rows.length > 0;
}

/* ------------------------------------------------------------------ */
/* Transfers                                                           */
/* ------------------------------------------------------------------ */

export interface CreateTransferInput {
  quoteId: string;
  recipientId?: string;
  recipient?: NewRecipient & { save?: boolean };
  funding: { method: FundingMethod; card?: CardSummary; bankName?: string };
  purpose: string;
  idempotencyKey: string;
}

async function loadTransfer(db: Queryable, where: string, params: unknown[]): Promise<Transfer | undefined> {
  const [t] = await db.query(
    `SELECT t.*, row_to_json(q.*) AS quote_row FROM transfers t JOIN quotes q ON q.id = t.quote_id WHERE ${where}`,
    params,
  );
  if (!t) return undefined;
  const events = await db.query('SELECT status, note, created_at FROM transfer_events WHERE transfer_id = $1 ORDER BY id', [t.id]);
  return transferFromRow(t, events);
}

function transferFromRow(t: Record<string, unknown>, events: Record<string, unknown>[]): Transfer {
  return {
    id: t.id as string,
    reference: t.reference as string,
    quote: publicQuote(quoteFromRow(t.quote_row as QuoteRow)),
    recipient: t.recipient_snapshot as Recipient,
    funding: t.funding as Transfer['funding'],
    purpose: t.purpose as string,
    status: t.status as TransferStatus,
    createdAt: iso(t.created_at),
    events: events.map(
      (e): TransferEvent => ({ status: e.status as TransferStatus, at: iso(e.created_at), ...(e.note ? { note: e.note as string } : {}) }),
    ),
  };
}

export const getTransfer = (db: Queryable, customerId: string, transferId: string) =>
  loadTransfer(db, 't.id = $1 AND t.customer_id = $2', [transferId, customerId]);

export async function listTransfers(db: Queryable, customerId: string): Promise<Transfer[]> {
  const rows = await db.query(
    `SELECT t.*, row_to_json(q.*) AS quote_row FROM transfers t JOIN quotes q ON q.id = t.quote_id
     WHERE t.customer_id = $1 ORDER BY t.created_at DESC LIMIT 100`,
    [customerId],
  );
  return rows.map((r) => transferFromRow(r, []));
}

/**
 * Creates a transfer from a locked quote. Runs in one transaction: the quote
 * row is locked, checked (owner, expiry, single use) and marked used; the
 * transfer and its first event are written. Repeating a request with the same
 * Idempotency-Key returns the original transfer instead of creating another.
 */
export async function createTransfer(
  db: Db,
  customerId: string,
  input: CreateTransferInput,
  resolveRecipient: (q: Queryable, quote: Quote) => Promise<{ recipient: Recipient; recipientId: string | null }>,
): Promise<{ transfer: Transfer; replayed: boolean }> {
  const existing = await loadTransfer(db, 't.customer_id = $1 AND t.idempotency_key = $2', [customerId, input.idempotencyKey]);
  if (existing) {
    if (existing.quote.id !== input.quoteId)
      throw new ApiError(409, 'idempotency_conflict', 'This Idempotency-Key was already used for a different transfer.');
    return { transfer: existing, replayed: true };
  }

  try {
    const transferId = await db.tx(async (q) => {
      const quote = await getQuote(q, customerId, input.quoteId, true);
      if (!quote) throw new ApiError(404, 'quote_not_found', 'Quote not found.');
      if (quote.usedAt) throw new ApiError(409, 'quote_used', 'This quote has already been used for a transfer.');
      if (Date.parse(quote.expiresAt) <= Date.now())
        throw new ApiError(409, 'quote_expired', 'Your rate has expired. Please get a new quote.');
      if (quote.funding !== input.funding.method)
        throw new ApiError(422, 'funding_mismatch', `This quote was priced for ${quote.funding} funding.`);

      const { recipient, recipientId } = await resolveRecipient(q, publicQuote(quote));
      const tid = id('tr');
      await q.query('UPDATE quotes SET used_at = now() WHERE id = $1', [quote.id]);
      await q.query(
        `INSERT INTO transfers (id, reference, customer_id, quote_id, recipient_id, recipient_snapshot, funding, purpose, status, idempotency_key)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'awaiting_funds',$9)`,
        [tid, newReference(), customerId, quote.id, recipientId, JSON.stringify(recipient), JSON.stringify(input.funding), input.purpose, input.idempotencyKey],
      );
      await q.query(`INSERT INTO transfer_events (transfer_id, status) VALUES ($1, 'awaiting_funds')`, [tid]);
      return tid;
    });
    return { transfer: (await getTransfer(db, customerId, transferId))!, replayed: false };
  } catch (err) {
    // Two concurrent requests with the same key: the loser hits the unique constraint.
    if (err instanceof Error && /idempotency_key|unique/i.test(err.message) && !(err instanceof ApiError)) {
      const winner = await loadTransfer(db, 't.customer_id = $1 AND t.idempotency_key = $2', [customerId, input.idempotencyKey]);
      if (winner) return { transfer: winner, replayed: true };
    }
    throw err;
  }
}

/**
 * Moves a transfer to a new status if the state machine allows it. This is the
 * single entry point for status changes (simulator today, provider webhooks later).
 */
export async function transitionTransfer(
  db: Db,
  transferId: string,
  to: TransferStatus,
  note?: string,
  customerId?: string,
): Promise<Transfer | undefined> {
  const owner = await db.tx(async (q) => {
    const [row] = await q.query<{ status: TransferStatus; customer_id: string }>(
      'SELECT status, customer_id FROM transfers WHERE id = $1 FOR UPDATE',
      [transferId],
    );
    if (!row || (customerId && row.customer_id !== customerId)) throw new ApiError(404, 'transfer_not_found', 'Transfer not found.');
    if (!canTransition(row.status, to))
      throw new ApiError(409, 'invalid_transition', `A transfer that is ${row.status.replace('_', ' ')} can't move to ${to.replace('_', ' ')}.`);
    await q.query('UPDATE transfers SET status = $2, updated_at = now() WHERE id = $1', [transferId, to]);
    await q.query('INSERT INTO transfer_events (transfer_id, status, note) VALUES ($1, $2, $3)', [transferId, to, note ?? null]);
    return row.customer_id;
  });
  return getTransfer(db, owner, transferId);
}

export async function openTransfers(db: Queryable): Promise<{ id: string; status: TransferStatus; updated_at: unknown }[]> {
  return db.query(
    `SELECT id, status, updated_at FROM transfers WHERE status NOT IN (${TERMINAL.map((s) => `'${s}'`).join(',')}) ORDER BY updated_at LIMIT 500`,
  );
}
