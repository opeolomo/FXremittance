import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Quote, Transfer } from '../../src/domain/types';
import { FALLBACK_RATES } from '../../src/services/rateProviders';
import { buildApp } from './app';
import { migrate, pgliteDb, postgresDb, type Db } from './db';
import { staticRates } from './rates';
import { runSimulatorTick } from './simulator';

let db: Db;
let app: Awaited<ReturnType<typeof buildApp>>;
const ALICE = 'cus_alice_0000000000000001';
const BOB = 'cus_bob_00000000000000000002';

beforeAll(async () => {
  // In-memory embedded Postgres by default; set TEST_DATABASE_URL to run against a real server.
  db = process.env.TEST_DATABASE_URL ? postgresDb(process.env.TEST_DATABASE_URL) : await pgliteDb();
  if (process.env.TEST_DATABASE_URL) {
    await db.query('DROP SCHEMA public CASCADE');
    await db.query('CREATE SCHEMA public');
  }
  await migrate(db);
  app = await buildApp({ db, rates: staticRates({ ...FALLBACK_RATES, live: true, source: 'test' }), rateLimit: false });
}, 60_000);

afterAll(async () => {
  await app.close();
  await db.close();
});

const call = (method: 'GET' | 'POST' | 'DELETE', url: string, opts: { body?: unknown; customer?: string; headers?: Record<string, string> } = {}) =>
  app.inject({
    method,
    url,
    payload: opts.body as never,
    headers: { ...(opts.customer !== '' ? { 'x-customer-id': opts.customer ?? ALICE } : {}), ...opts.headers },
  });

const quoteBody = {
  sendCurrency: 'GBP',
  receiveCountry: 'KE',
  payoutMethodId: 'wallet',
  amount: 250,
  fixedSide: 'send',
  funding: 'card',
};

const mpesa = { fullName: 'Wanjiku Kamau', country: 'KE', methodId: 'wallet', details: { provider: 'M-Pesa', phone: '+254712345678' } };
const card = { method: 'card', card: { brand: 'Visa', last4: '4242' } };

async function newQuote(overrides: Record<string, unknown> = {}, customer = ALICE): Promise<Quote> {
  const res = await call('POST', '/api/v1/quotes', { body: { ...quoteBody, ...overrides }, customer });
  expect(res.statusCode, res.body).toBe(201);
  return res.json();
}

let keySeq = 0;
const key = () => `test-key-${Date.now()}-${++keySeq}`;

describe('public endpoints', () => {
  it('health reports the database', async () => {
    const res = await call('GET', '/api/health', { customer: '' });
    expect(res.json()).toEqual({ ok: true, db: db.kind });
  });
  it('serves rates without identity, with security headers', async () => {
    const res = await call('GET', '/api/v1/rates', { customer: '' });
    expect(res.statusCode).toBe(200);
    expect(res.json().rates.NGN).toBeGreaterThan(0);
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
  });
  it('unknown API routes return JSON 404', async () => {
    const res = await call('GET', '/api/v1/nope');
    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe('not_found');
  });
});

describe('quotes', () => {
  it('requires a customer identity', async () => {
    const res = await call('POST', '/api/v1/quotes', { body: quoteBody, customer: '' });
    expect(res.statusCode).toBe(401);
  });

  it('prices and persists a quote with a 10 minute expiry', async () => {
    const q = await newQuote();
    expect(q.id).toMatch(/^qt_/);
    expect(q.sendAmount).toBe(250);
    expect(q.receiveCurrency).toBe('KES');
    expect(q.fee).toBeGreaterThan(0);
    expect(Date.parse(q.expiresAt) - Date.parse(q.createdAt)).toBe(10 * 60_000);

    const fetched = await call('GET', `/api/v1/quotes/${q.id}`);
    expect(fetched.json()).toEqual(q);
  });

  it('receive-side quotes deliver the exact amount', async () => {
    const q = await newQuote({ fixedSide: 'receive', amount: 50_000 });
    expect(q.receiveAmount).toBe(50_000);
    expect(q.sendAmount).toBeGreaterThan(q.fee);
  });

  it('rejects invalid input', async () => {
    const cases: [Record<string, unknown>, number, string][] = [
      [{ sendCurrency: 'NGN' }, 400, 'invalid_request'], // not a funding currency
      [{ receiveCountry: 'ZZ' }, 400, 'invalid_request'],
      [{ amount: -5 }, 400, 'invalid_request'],
      [{ extra: 1 }, 400, 'invalid_request'],
      [{ payoutMethodId: 'alias_upi' }, 422, 'invalid_payout_method'], // UPI isn't a Kenyan method
      [{ amount: 1 }, 422, 'quote_rejected'], // below minimum
      [{ amount: 1_000_000 }, 422, 'quote_rejected'], // above maximum
    ];
    for (const [patch, status, code] of cases) {
      const res = await call('POST', '/api/v1/quotes', { body: { ...quoteBody, ...patch } });
      expect(res.statusCode, JSON.stringify(patch)).toBe(status);
      expect(res.json().error.code).toBe(code);
    }
  });

  it('quotes are private to their customer', async () => {
    const q = await newQuote();
    expect((await call('GET', `/api/v1/quotes/${q.id}`, { customer: BOB })).statusCode).toBe(404);
  });
});

describe('recipients', () => {
  it('validates payout details server-side', async () => {
    const bad = await call('POST', '/api/v1/recipients', { body: { ...mpesa, details: { provider: 'M-Pesa', phone: 'abc' } } });
    expect(bad.statusCode).toBe(422);
    expect(bad.json().error.details[0].path).toBe('phone');

    const iban = await call('POST', '/api/v1/recipients', {
      body: { fullName: 'Hans Müller', country: 'DE', methodId: 'bank_iban', details: { iban: 'DE89 3704 0044 0532 0130 01' } },
    });
    expect(iban.statusCode).toBe(422); // bad IBAN checksum

    const extra = await call('POST', '/api/v1/recipients', { body: { ...mpesa, details: { ...mpesa.details, pin: '1234' } } });
    expect(extra.json().error.message).toContain('Unexpected fields');
  });

  it('creates, lists and deletes', async () => {
    const created = await call('POST', '/api/v1/recipients', { body: mpesa, customer: BOB });
    expect(created.statusCode).toBe(201);
    const r = created.json();
    expect(r.currency).toBe('KES');
    expect((await call('GET', '/api/v1/recipients', { customer: BOB })).json().data).toHaveLength(1);
    expect((await call('GET', '/api/v1/recipients', { customer: ALICE })).json().data.some((x: { id: string }) => x.id === r.id)).toBe(false);
    expect((await call('DELETE', `/api/v1/recipients/${r.id}`, { customer: ALICE })).statusCode).toBe(404);
    expect((await call('DELETE', `/api/v1/recipients/${r.id}`, { customer: BOB })).statusCode).toBe(204);
    expect((await call('GET', '/api/v1/recipients', { customer: BOB })).json().data).toHaveLength(0);
  });
});

describe('transfers', () => {
  it('requires an Idempotency-Key', async () => {
    const q = await newQuote();
    const res = await call('POST', '/api/v1/transfers', { body: { quoteId: q.id, recipient: mpesa, funding: card, purpose: 'Gift' } });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('idempotency_key_required');
  });

  it('creates a transfer from a quote, saves the recipient, and is idempotent', async () => {
    const q = await newQuote();
    const k = key();
    const body = { quoteId: q.id, recipient: { ...mpesa, save: true }, funding: card, purpose: 'Family support' };
    const first = await call('POST', '/api/v1/transfers', { body, headers: { 'idempotency-key': k } });
    expect(first.statusCode, first.body).toBe(201);
    const t: Transfer = first.json();
    expect(t.reference).toMatch(/^FXR-[A-Z0-9]{8}$/);
    expect(t.status).toBe('awaiting_funds');
    expect(t.quote).toEqual(q);
    expect(t.recipient.id).toMatch(/^rcp_/);
    expect(t.events).toHaveLength(1);

    const again = await call('POST', '/api/v1/transfers', { body, headers: { 'idempotency-key': k } });
    expect(again.statusCode).toBe(200);
    expect(again.headers['idempotent-replayed']).toBe('true');
    expect(again.json().id).toBe(t.id);

    // A new key can't reuse the quote.
    const reuse = await call('POST', '/api/v1/transfers', { body, headers: { 'idempotency-key': key() } });
    expect(reuse.statusCode).toBe(409);
    expect(reuse.json().error.code).toBe('quote_used');

    // Same key, different quote → conflict.
    const q2 = await newQuote();
    const conflict = await call('POST', '/api/v1/transfers', { body: { ...body, quoteId: q2.id }, headers: { 'idempotency-key': k } });
    expect(conflict.statusCode).toBe(409);

    const list = (await call('GET', '/api/v1/transfers')).json().data as Transfer[];
    expect(list.filter((x) => x.id === t.id)).toHaveLength(1);
    expect((await call('GET', `/api/v1/transfers/${t.id}`, { customer: BOB })).statusCode).toBe(404);
  });

  it('only one of two concurrent requests with the same key creates a transfer', async () => {
    const q = await newQuote();
    const k = key();
    const body = { quoteId: q.id, recipient: mpesa, funding: card, purpose: 'Gift' };
    const [a, b] = await Promise.all([
      call('POST', '/api/v1/transfers', { body, headers: { 'idempotency-key': k } }),
      call('POST', '/api/v1/transfers', { body, headers: { 'idempotency-key': k } }),
    ]);
    expect([a.statusCode, b.statusCode].sort()).toEqual([200, 201]);
    expect(a.json().id).toBe(b.json().id);
  });

  it('uses a saved recipient by id', async () => {
    const r = (await call('POST', '/api/v1/recipients', { body: mpesa })).json();
    const q = await newQuote();
    const res = await call('POST', '/api/v1/transfers', {
      body: { quoteId: q.id, recipientId: r.id, funding: card, purpose: 'Gift' },
      headers: { 'idempotency-key': key() },
    });
    expect(res.statusCode, res.body).toBe(201);
    expect(res.json().recipient.fullName).toBe('Wanjiku Kamau');
  });

  it('rejects mismatches, expired quotes, card numbers and bad purposes', async () => {
    const send = async (body: Record<string, unknown>) =>
      call('POST', '/api/v1/transfers', { body: { recipient: mpesa, funding: card, purpose: 'Gift', ...body }, headers: { 'idempotency-key': key() } });

    const q = await newQuote();
    expect((await send({ quoteId: q.id, funding: { method: 'bank', bankName: 'Barclays' } })).json().error.code).toBe('funding_mismatch');
    const ng = { fullName: 'Ada Obi', country: 'NG', methodId: 'bank_nuban', details: { bankName: 'Access Bank', accountNumber: '0123456789' } };
    expect((await send({ quoteId: q.id, recipient: ng })).json().error.code).toBe('recipient_mismatch');
    expect((await send({ quoteId: q.id, funding: { method: 'card', card: { brand: 'Visa', last4: '4242', number: '4242424242424242' } } })).statusCode).toBe(400);
    expect((await send({ quoteId: q.id, purpose: 'Something else' })).statusCode).toBe(400);
    expect((await send({ quoteId: 'qt_missing' })).statusCode).toBe(404);
    // The failed attempts above must not have consumed the quote.
    expect((await send({ quoteId: q.id })).statusCode).toBe(201);

    const old = await newQuote();
    await db.query(`UPDATE quotes SET expires_at = now() - interval '1 second' WHERE id = $1`, [old.id]);
    expect((await send({ quoteId: old.id })).json().error.code).toBe('quote_expired');
  });

  it('moves through the lifecycle and enforces the state machine', async () => {
    const q = await newQuote();
    const t: Transfer = (
      await call('POST', '/api/v1/transfers', { body: { quoteId: q.id, recipient: mpesa, funding: card, purpose: 'Gift' }, headers: { 'idempotency-key': key() } })
    ).json();

    const zero = { awaiting_funds: 0, funds_received: 0, converting: 0 };
    for (let i = 0; i < 3; i++) await runSimulatorTick(db, zero, Date.now() + 1000);
    const done: Transfer = (await call('GET', `/api/v1/transfers/${t.id}`)).json();
    expect(done.status).toBe('paid_out');
    expect(done.events!.map((e) => e.status)).toEqual(['awaiting_funds', 'funds_received', 'converting', 'paid_out']);

    const cancel = await call('POST', `/api/v1/transfers/${t.id}/cancel`);
    expect(cancel.statusCode).toBe(409);
    expect(cancel.json().error.code).toBe('invalid_transition');
  });

  it('can be cancelled while awaiting funds, and the simulator then leaves it alone', async () => {
    const q = await newQuote();
    const t: Transfer = (
      await call('POST', '/api/v1/transfers', { body: { quoteId: q.id, recipient: mpesa, funding: card, purpose: 'Gift' }, headers: { 'idempotency-key': key() } })
    ).json();
    expect((await call('POST', `/api/v1/transfers/${t.id}/cancel`, { customer: BOB })).statusCode).toBe(404);
    const res = await call('POST', `/api/v1/transfers/${t.id}/cancel`);
    expect(res.statusCode).toBe(200);
    expect(res.json().status).toBe('cancelled');
    await runSimulatorTick(db, { awaiting_funds: 0, funds_received: 0, converting: 0 }, Date.now() + 1000);
    expect((await call('GET', `/api/v1/transfers/${t.id}`)).json().status).toBe('cancelled');
  });
});
