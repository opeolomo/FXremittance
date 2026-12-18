import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { validateKyc } from '../../src/domain/kyc';
import { hashPassword, LOCKOUT, verifyPassword } from './auth';
import { runKycSandboxTick } from './kyc';
import { cookieFrom, createTestApp, signup, validKyc, type TestApp } from './testkit';

let t: TestApp;
beforeAll(async () => {
  t = await createTestApp();
}, 60_000);
afterAll(async () => {
  await t.app.close();
  await t.db.close();
});

const req = (method: 'GET' | 'POST', url: string, opts: { body?: unknown; cookie?: string; headers?: Record<string, string> } = {}) =>
  t.app.inject({ method, url, payload: opts.body as never, headers: { ...(opts.cookie ? { cookie: opts.cookie } : {}), ...opts.headers } });

describe('passwords', () => {
  it('hashes with a random salt and verifies', async () => {
    const a = await hashPassword('correct horse battery');
    const b = await hashPassword('correct horse battery');
    expect(a).not.toBe(b);
    expect(a.startsWith('scrypt$')).toBe(true);
    expect(await verifyPassword('correct horse battery', a)).toBe(true);
    expect(await verifyPassword('correct horse batterY', a)).toBe(false);
  });
});

describe('signup and login', () => {
  it('signs up, sets a secure session cookie, and returns the account', async () => {
    const res = await req('POST', '/api/v1/auth/signup', {
      body: { email: '  New.Person@Example.com ', password: 'a long passphrase', fullName: 'New Person' },
    });
    expect(res.statusCode, res.body).toBe(201);
    const setCookie = String(res.headers['set-cookie']);
    expect(setCookie).toMatch(/fxr_session=[\w-]{40,}/);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);
    const me = res.json();
    expect(me.user.email).toBe('new.person@example.com');
    expect(me.user).not.toHaveProperty('passwordHash');
    expect(me.kyc).toEqual({ status: 'not_started' });

    const meRes = await req('GET', '/api/v1/me', { cookie: cookieFrom(res.headers['set-cookie']) });
    expect(meRes.json().user.email).toBe('new.person@example.com');
  });

  it('rejects weak passwords, bad emails and duplicate accounts', async () => {
    const weak = await req('POST', '/api/v1/auth/signup', { body: { email: 'a@example.com', password: 'short', fullName: 'A B' } });
    expect(weak.json().error.code).toBe('weak_password');
    const common = await req('POST', '/api/v1/auth/signup', { body: { email: 'a@example.com', password: 'password123', fullName: 'A B' } });
    expect(common.json().error.code).toBe('weak_password');
    const email = await req('POST', '/api/v1/auth/signup', { body: { email: 'nope', password: 'a long passphrase', fullName: 'A B' } });
    expect(email.statusCode).toBe(400);
    const u = await signup(t);
    const dup = await req('POST', '/api/v1/auth/signup', { body: { email: u.email.toUpperCase(), password: 'another long one', fullName: 'A B' } });
    expect(dup.statusCode).toBe(409);
  });

  it('logs in with the right password only, with the same error for unknown emails', async () => {
    const u = await signup(t);
    const ok = await req('POST', '/api/v1/auth/login', { body: { email: u.email, password: u.password } });
    expect(ok.statusCode).toBe(200);
    expect(cookieFrom(ok.headers['set-cookie'])).not.toBe(u.cookie); // fresh session token
    const wrong = await req('POST', '/api/v1/auth/login', { body: { email: u.email, password: 'wrong password!' } });
    const unknown = await req('POST', '/api/v1/auth/login', { body: { email: 'ghost@example.com', password: 'wrong password!' } });
    expect(wrong.statusCode).toBe(401);
    expect(unknown.statusCode).toBe(401);
    expect(wrong.json()).toEqual(unknown.json());
  });

  it('locks the account after repeated failures', async () => {
    const u = await signup(t);
    for (let i = 0; i < LOCKOUT.maxFailures; i++)
      expect((await req('POST', '/api/v1/auth/login', { body: { email: u.email, password: 'bad password ' + i } })).statusCode).toBe(401);
    const locked = await req('POST', '/api/v1/auth/login', { body: { email: u.email, password: u.password } });
    expect(locked.statusCode).toBe(429);
    expect(locked.json().error.code).toBe('account_locked');
  });

  it('logout ends the session server-side', async () => {
    const u = await signup(t);
    expect((await req('GET', '/api/v1/me', { cookie: u.cookie })).statusCode).toBe(200);
    expect((await req('POST', '/api/v1/auth/logout', { cookie: u.cookie })).statusCode).toBe(204);
    expect((await req('GET', '/api/v1/me', { cookie: u.cookie })).statusCode).toBe(401);
  });

  it('rejects forged, expired and idle sessions', async () => {
    expect((await req('GET', '/api/v1/me', { cookie: 'fxr_session=forged-token' })).statusCode).toBe(401);
    const u = await signup(t);
    await t.db.query(`UPDATE sessions SET last_seen_at = now() - interval '13 hours' WHERE user_id = $1`, [u.user.id]);
    expect((await req('GET', '/api/v1/me', { cookie: u.cookie })).statusCode).toBe(401);
    const v = await signup(t);
    await t.db.query(`UPDATE sessions SET expires_at = now() - interval '1 second' WHERE user_id = $1`, [v.user.id]);
    expect((await req('GET', '/api/v1/me', { cookie: v.cookie })).statusCode).toBe(401);
  });

  it('stores only a hash of the session token', async () => {
    const u = await signup(t);
    const token = u.cookie.split('=')[1];
    const rows = await t.db.query<{ id: string }>('SELECT id FROM sessions WHERE user_id = $1', [u.user.id]);
    expect(rows[0].id).not.toBe(token);
    expect(rows[0].id).toMatch(/^[0-9a-f]{64}$/);
  });

  it('blocks cross-site state-changing requests', async () => {
    const u = await signup(t);
    const evil = await req('POST', '/api/v1/auth/logout', { cookie: u.cookie, headers: { origin: 'https://evil.example', host: 'app.example' } });
    expect(evil.statusCode).toBe(403);
    const same = await req('POST', '/api/v1/auth/logout', { cookie: u.cookie, headers: { origin: 'https://app.example', host: 'app.example' } });
    expect(same.statusCode).toBe(204);
  });

  it('protects every customer endpoint', async () => {
    for (const [method, url] of [
      ['GET', '/api/v1/me'], ['GET', '/api/v1/kyc'], ['POST', '/api/v1/kyc'], ['POST', '/api/v1/quotes'],
      ['GET', '/api/v1/recipients'], ['GET', '/api/v1/transfers'], ['POST', '/api/v1/transfers'],
    ] as const) {
      expect((await req(method, url, { body: {} })).statusCode, `${method} ${url}`).toBe(401);
    }
    expect((await req('GET', '/api/v1/rates')).statusCode).toBe(200);
  });
});

describe('KYC', () => {
  it('validates details (age, residence, document expiry, formats)', () => {
    const now = new Date('2026-12-18');
    expect(validateKyc(validKyc(), now)).toEqual({});
    expect(validateKyc(validKyc({ dateOfBirth: '2010-01-01' }), now).dateOfBirth).toMatch(/at least 18/);
    expect(validateKyc(validKyc({ countryOfResidence: 'NG' }), now).countryOfResidence).toBeDefined();
    expect(validateKyc(validKyc({ documentExpiry: '2026-12-17' }), now).documentExpiry).toMatch(/expired/);
    expect(validateKyc(validKyc({ phone: '07700 900123' }), now).phone).toBeDefined();
    expect(validateKyc(validKyc({ firstName: 'R2-D2' }), now).firstName).toBeDefined();
    expect(validateKyc({}, now).firstName).toBe('Required');
  });

  it('submit → pending → approved, then sending is allowed', async () => {
    const u = await signup(t);
    const quote = async () =>
      (await req('POST', '/api/v1/quotes', {
        cookie: u.cookie,
        body: { sendCurrency: 'GBP', receiveCountry: 'KE', payoutMethodId: 'wallet', amount: 100, fixedSide: 'send', funding: 'bank' },
      })).json();
    const transfer = async (quoteId: string) =>
      req('POST', '/api/v1/transfers', {
        cookie: u.cookie,
        headers: { 'idempotency-key': `kyc-test-${quoteId}` },
        body: {
          quoteId,
          recipient: { fullName: 'Wanjiku Kamau', country: 'KE', methodId: 'wallet', details: { provider: 'M-Pesa', phone: '+254712345678' } },
          funding: { method: 'bank', bankName: 'Monzo' },
          purpose: 'Gift',
        },
      });

    // Quotes are allowed before verification; transfers are not.
    const blocked = await transfer((await quote()).id);
    expect(blocked.statusCode).toBe(403);
    expect(blocked.json().error.code).toBe('kyc_required');

    const submitted = await req('POST', '/api/v1/kyc', { cookie: u.cookie, body: validKyc({ documentNumber: 'AB 123 456 789' }) });
    expect(submitted.statusCode, submitted.body).toBe(200);
    expect(submitted.json()).toMatchObject({ status: 'pending', documentLast4: '6789', firstName: 'Ada' });
    expect(submitted.json()).not.toHaveProperty('documentNumber');

    expect((await req('POST', '/api/v1/kyc', { cookie: u.cookie, body: validKyc() })).json().error.code).toBe('kyc_already_submitted');

    await runKycSandboxTick(t.db, 0);
    const me = (await req('GET', '/api/v1/me', { cookie: u.cookie })).json();
    expect(me.kyc.status).toBe('approved');
    expect(me.kyc.reviewedAt).toBeDefined();

    expect((await transfer((await quote()).id)).statusCode).toBe(201);
  });

  it('server rejects invalid submissions and unknown fields', async () => {
    const u = await signup(t);
    const young = await req('POST', '/api/v1/kyc', { cookie: u.cookie, body: validKyc({ dateOfBirth: '2015-01-01' }) });
    expect(young.statusCode).toBe(422);
    expect(young.json().error.details[0].path).toBe('dateOfBirth');
    const extra = await req('POST', '/api/v1/kyc', { cookie: u.cookie, body: { ...validKyc(), ssn: '123' } });
    expect(extra.statusCode).toBe(400);
  });

  it('sandbox outcomes: rejected, needs_info (can resubmit), manual review', async () => {
    const outcome = async (lastName: string) => {
      const u = await signup(t);
      await req('POST', '/api/v1/kyc', { cookie: u.cookie, body: validKyc({ lastName }) });
      await runKycSandboxTick(t.db, 0);
      return { u, kyc: (await req('GET', '/api/v1/kyc', { cookie: u.cookie })).json() };
    };
    const rejected = await outcome('Reject');
    expect(rejected.kyc.status).toBe('rejected');
    expect((await req('POST', '/api/v1/kyc', { cookie: rejected.u.cookie, body: validKyc() })).statusCode).toBe(409);

    const resubmit = await outcome('Resubmit');
    expect(resubmit.kyc).toMatchObject({ status: 'needs_info', reason: expect.stringContaining('unreadable') });
    const again = await req('POST', '/api/v1/kyc', { cookie: resubmit.u.cookie, body: validKyc({ lastName: 'Okafor' }) });
    expect(again.json()).toMatchObject({ status: 'pending', lastName: 'Okafor' });
    expect(again.json()).not.toHaveProperty('reason');

    expect((await outcome('Review')).kyc.status).toBe('pending');
  });
});
