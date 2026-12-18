import { existsSync } from 'node:fs';
import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify';
import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import { z } from 'zod';
import { COUNTRY_BY_CODE, getPayoutMethod, PURPOSES } from '../../src/data/countries';
import { CURRENCY_BY_CODE } from '../../src/data/currencies';
import { buildQuote } from '../../src/domain/pricing';
import type { Quote, Recipient } from '../../src/domain/types';
import { validateKyc } from '../../src/domain/kyc';
import type { KycSubmission } from '../../src/domain/types';
import { validateFields } from '../../src/domain/validators';
import * as auth from './auth';
import { getKyc, sandboxKycProvider, submitKyc, type KycProvider } from './kyc';
import type { Db, Queryable } from './db';
import type { RateSource } from './rates';
import * as repo from './repo';
import { ApiError } from './repo';

export interface AppOptions {
  db: Db;
  rates: RateSource;
  /** Directory of the built front end to serve, if any. */
  staticDir?: string;
  logger?: boolean;
  rateLimit?: { max: number; timeWindow: string } | false;
  kycProvider?: KycProvider;
}

/* ------------------------------------------------------------------ */
/* Request schemas                                                     */
/* ------------------------------------------------------------------ */

const currency = z.string().refine((c) => c in CURRENCY_BY_CODE, 'Unsupported currency');
const country = z.string().refine((c) => c in COUNTRY_BY_CODE, 'Unsupported country');

const QuoteBody = z
  .object({
    sendCurrency: currency.refine((c) => CURRENCY_BY_CODE[c]?.canSend, 'This currency cannot be used to fund a transfer'),
    receiveCountry: country,
    payoutMethodId: z.string().min(1),
    amount: z.number().positive().finite(),
    fixedSide: z.enum(['send', 'receive']),
    funding: z.enum(['bank', 'card']),
  })
  .strict();

const RecipientBody = z
  .object({
    fullName: z.string().trim().min(3).max(140),
    country,
    methodId: z.string().min(1),
    details: z.record(z.string(), z.string().max(140)),
  })
  .strict();

const TransferBody = z
  .object({
    quoteId: z.string().min(1),
    recipientId: z.string().optional(),
    recipient: RecipientBody.extend({ save: z.boolean().optional() }).optional(),
    funding: z
      .object({
        method: z.enum(['bank', 'card']),
        // Only a display summary is accepted — never a card number or CVC.
        card: z.object({ brand: z.string().max(20), last4: z.string().regex(/^\d{4}$/) }).strict().optional(),
        bankName: z.string().max(80).optional(),
      })
      .strict(),
    purpose: z.string().refine((p) => PURPOSES.includes(p), 'Choose a reason from the list'),
  })
  .strict()
  .refine((b) => Boolean(b.recipientId) !== Boolean(b.recipient), 'Provide either recipientId or recipient')
  .refine((b) => (b.funding.method === 'card' ? !!b.funding.card : !!b.funding.bankName), 'Funding details are incomplete');

const parse = <T extends z.ZodType>(schema: T, data: unknown): z.infer<T> => {
  const r = schema.safeParse(data);
  if (!r.success) {
    throw new ApiError(400, 'invalid_request', 'Request validation failed.', r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })));
  }
  return r.data;
};

/** Checks a recipient against the destination's payout rules. */
function validateRecipient(r: z.infer<typeof RecipientBody>) {
  const method = getPayoutMethod(r.country, r.methodId);
  if (!method) throw new ApiError(422, 'invalid_payout_method', `${r.methodId} is not available in ${r.country}.`);
  if (r.fullName.split(/\s+/).length < 2) throw new ApiError(422, 'invalid_recipient', 'Enter the recipient’s first and last name.');
  const allowed = new Set(method.fields.map((f) => f.name));
  const unknown = Object.keys(r.details).filter((k) => !allowed.has(k));
  if (unknown.length) throw new ApiError(422, 'invalid_recipient', `Unexpected fields: ${unknown.join(', ')}`);
  const errors = validateFields(method.fields, r.details);
  if (Object.keys(errors).length)
    throw new ApiError(422, 'invalid_recipient', 'Some recipient details are invalid.', Object.entries(errors).map(([path, message]) => ({ path, message })));
}

/* ------------------------------------------------------------------ */
/* Accounts                                                            */
/* ------------------------------------------------------------------ */

const SignupBody = z
  .object({
    email: z.string().trim().max(254).email('Enter a valid email'),
    password: z.string().max(128),
    fullName: z.string().trim().min(2, 'Enter your name').max(100),
  })
  .strict();

const LoginBody = z.object({ email: z.string().trim().max(254), password: z.string().max(128) }).strict();

const KycBody = z
  .object({
    firstName: z.string().max(60),
    lastName: z.string().max(60),
    dateOfBirth: z.string().max(10),
    nationality: z.string().length(2),
    countryOfResidence: z.string().length(2),
    addressLine1: z.string().max(100),
    addressLine2: z.string().max(100).optional(),
    city: z.string().max(100),
    postalCode: z.string().max(12),
    phone: z.string().max(24),
    occupation: z.string().max(40),
    sourceOfFunds: z.string().max(40),
    documentType: z.enum(['passport', 'national_id', 'driving_licence']),
    documentNumber: z.string().max(24),
    documentCountry: z.string().length(2),
    documentExpiry: z.string().max(10),
  })
  .strict();

const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://flagcdn.com; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
};

/* ------------------------------------------------------------------ */
/* App                                                                 */
/* ------------------------------------------------------------------ */

export async function buildApp(opts: AppOptions) {
  const { db, rates } = opts;
  const app = Fastify({
    logger: opts.logger ?? false,
    trustProxy: true, // Render terminates TLS in front of the app.
    bodyLimit: 64 * 1024,
  });

  app.addHook('onSend', async (_req, reply) => {
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) reply.header(k, v);
  });

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof ApiError) {
      return reply.status(err.status).send({ error: { code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) } });
    }
    const status = (err as { statusCode?: number }).statusCode ?? 500;
    if (status >= 500) req.log.error(err);
    const message = status >= 500 ? 'Something went wrong. Please try again.' : (err as Error).message;
    return reply.status(status).send({ error: { code: status === 429 ? 'rate_limited' : status >= 500 ? 'internal' : 'bad_request', message } });
  });

  if (opts.rateLimit !== false) {
    await app.register(rateLimit, { max: opts.rateLimit?.max ?? 300, timeWindow: opts.rateLimit?.timeWindow ?? '1 minute' });
  }

  await app.register(cookie);

  // Cross-site request protection: session cookies are SameSite=Lax, and any
  // state-changing API call that carries an Origin must come from this site.
  app.addHook('onRequest', async (req) => {
    if (!req.url.startsWith('/api/') || ['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return;
    const origin = req.headers.origin;
    if (origin && origin !== 'null') {
      let host = '';
      try {
        host = new URL(origin).host;
      } catch {
        /* malformed */
      }
      if (host !== req.headers.host) throw new ApiError(403, 'cross_site_request', 'Cross-site requests are not allowed.');
    } else if (origin === 'null') {
      throw new ApiError(403, 'cross_site_request', 'Cross-site requests are not allowed.');
    }
  });

  const userCache = new WeakMap<FastifyRequest, auth.User | null>();
  async function optionalUser(req: FastifyRequest): Promise<auth.User | null> {
    if (!userCache.has(req)) userCache.set(req, await auth.sessionUser(db, req.cookies[auth.SESSION_COOKIE]));
    return userCache.get(req)!;
  }
  async function requireUser(req: FastifyRequest): Promise<auth.User> {
    const user = await optionalUser(req);
    if (!user) throw new ApiError(401, 'unauthenticated', 'Please log in to continue.');
    return user;
  }

  function setSessionCookie(req: FastifyRequest, reply: FastifyReply, token: string) {
    reply.setCookie(auth.SESSION_COOKIE, token, {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: req.protocol === 'https',
      maxAge: auth.SESSION.absoluteHours * 3600,
    });
  }

  const authLimit = opts.rateLimit === false ? {} : { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } };
  const kycProvider = opts.kycProvider ?? sandboxKycProvider;
  const meFor = async (user: auth.User) => ({ user, kyc: await getKyc(db, user.id) });

  /* ---------- auth ---------- */

  app.post('/api/v1/auth/signup', authLimit, async (req, reply) => {
    const body = parse(SignupBody, req.body);
    const problem = auth.passwordProblem(body.password, body.email);
    if (problem) throw new ApiError(422, 'weak_password', problem, [{ path: 'password', message: problem }]);
    const user = await auth.createUser(db, body.email, body.password, body.fullName);
    setSessionCookie(req, reply, await auth.createSession(db, user.id, { ip: req.ip, userAgent: req.headers['user-agent'] }));
    return reply.status(201).send(await meFor(user));
  });

  app.post('/api/v1/auth/login', authLimit, async (req, reply) => {
    const body = parse(LoginBody, req.body);
    const user = await auth.authenticate(db, body.email, body.password);
    // A fresh token on every login (no session fixation); the old one is dropped.
    await auth.destroySession(db, req.cookies[auth.SESSION_COOKIE]);
    setSessionCookie(req, reply, await auth.createSession(db, user.id, { ip: req.ip, userAgent: req.headers['user-agent'] }));
    return meFor(user);
  });

  app.post('/api/v1/auth/logout', async (req, reply) => {
    await auth.destroySession(db, req.cookies[auth.SESSION_COOKIE]);
    reply.clearCookie(auth.SESSION_COOKIE, { path: '/' });
    return reply.status(204).send();
  });

  app.get('/api/v1/me', async (req) => meFor(await requireUser(req)));

  /* ---------- KYC ---------- */

  app.get('/api/v1/kyc', async (req) => getKyc(db, (await requireUser(req)).id));

  app.post('/api/v1/kyc', async (req) => {
    const user = await requireUser(req);
    const body = parse(KycBody, req.body) as KycSubmission;
    const errors = validateKyc(body);
    if (Object.keys(errors).length)
      throw new ApiError(422, 'invalid_kyc', 'Some details need fixing.', Object.entries(errors).map(([path, message]) => ({ path, message })));
    return submitKyc(db, user.id, body, kycProvider);
  });

  /* ---------- public ---------- */

  app.get('/api/health', async () => {
    await db.query('SELECT 1');
    return { ok: true, db: db.kind };
  });

  app.get('/api/v1/rates', async (_req, reply) => {
    reply.header('Cache-Control', 'public, max-age=60');
    return rates.get();
  });

  /* ---------- quotes ---------- */

  async function priceQuote(body: z.infer<typeof QuoteBody>): Promise<{ quote: Quote; live: boolean }> {
    const method = getPayoutMethod(body.receiveCountry, body.payoutMethodId);
    if (!method) throw new ApiError(422, 'invalid_payout_method', `${body.payoutMethodId} is not available in ${body.receiveCountry}.`);
    const snapshot = await rates.get();
    const result = buildQuote({
      rates: snapshot,
      sendCurrency: body.sendCurrency,
      receiveCurrency: COUNTRY_BY_CODE[body.receiveCountry].currency,
      amount: body.amount,
      fixedSide: body.fixedSide,
      funding: body.funding,
      payoutKind: method.kind,
    });
    if (!result.ok) throw new ApiError(422, 'quote_rejected', result.error);
    return { quote: result.quote, live: snapshot.live };
  }

  app.post('/api/v1/quotes', async (req, reply) => {
    const cid = (await requireUser(req)).id;
    const body = parse(QuoteBody, req.body);
    const { quote, live } = await priceQuote(body);
    const saved = await repo.insertQuote(db, cid, { ...quote, ...body }, live);
    return reply.status(201).send(saved);
  });

  app.get<{ Params: { id: string } }>('/api/v1/quotes/:id', async (req) => {
    const q = await repo.getQuote(db, (await requireUser(req)).id, req.params.id);
    if (!q) throw new ApiError(404, 'quote_not_found', 'Quote not found.');
    return repo.publicQuote(q);
  });

  /* ---------- recipients ---------- */

  app.get('/api/v1/recipients', async (req) => ({ data: await repo.listRecipients(db, (await requireUser(req)).id) }));

  app.post('/api/v1/recipients', async (req, reply) => {
    const cid = (await requireUser(req)).id;
    const body = parse(RecipientBody, req.body);
    validateRecipient(body);
    return reply.status(201).send(await repo.insertRecipient(db, cid, body));
  });

  app.delete<{ Params: { id: string } }>('/api/v1/recipients/:id', async (req, reply) => {
    if (!(await repo.deleteRecipient(db, (await requireUser(req)).id, req.params.id))) throw new ApiError(404, 'recipient_not_found', 'Recipient not found.');
    return reply.status(204).send();
  });

  /* ---------- transfers ---------- */

  app.post('/api/v1/transfers', async (req, reply) => {
    const cid = (await requireUser(req)).id;
    const key = req.headers['idempotency-key'];
    if (typeof key !== 'string' || !/^[A-Za-z0-9_-]{8,64}$/.test(key))
      throw new ApiError(400, 'idempotency_key_required', 'Send a unique Idempotency-Key header (8–64 characters) with each new transfer.');
    const body = parse(TransferBody, req.body);
    if (body.recipient) validateRecipient(body.recipient);
    const kyc = await getKyc(db, cid);
    if (kyc.status !== 'approved')
      throw new ApiError(403, 'kyc_required', 'Please verify your identity before sending money.', [{ path: 'kyc', message: kyc.status }]);

    const resolveRecipient = async (q: Queryable, quote: Quote) => {
      let recipient: Recipient;
      let recipientId: string | null = null;
      if (body.recipientId) {
        const found = await repo.getRecipient(q, cid, body.recipientId);
        if (!found) throw new ApiError(404, 'recipient_not_found', 'Recipient not found.');
        recipient = found;
        recipientId = found.id;
      } else {
        const { save, ...r } = body.recipient!;
        if (save) {
          recipient = await repo.insertRecipient(q, cid, r);
          recipientId = recipient.id;
        } else {
          recipient = { ...r, id: 'unsaved', currency: COUNTRY_BY_CODE[r.country].currency, createdAt: new Date().toISOString() };
        }
      }
      if (recipient.country !== quote.receiveCountry || recipient.methodId !== quote.payoutMethodId)
        throw new ApiError(422, 'recipient_mismatch', 'The recipient’s country or payout method does not match the quote.');
      return { recipient, recipientId };
    };

    const { transfer, replayed } = await repo.createTransfer(db, cid, { ...body, idempotencyKey: key }, resolveRecipient);
    if (replayed) reply.header('Idempotent-Replayed', 'true');
    return reply.status(replayed ? 200 : 201).send(transfer);
  });

  app.get('/api/v1/transfers', async (req) => ({ data: await repo.listTransfers(db, (await requireUser(req)).id) }));

  app.get<{ Params: { id: string } }>('/api/v1/transfers/:id', async (req) => {
    const t = await repo.getTransfer(db, (await requireUser(req)).id, req.params.id);
    if (!t) throw new ApiError(404, 'transfer_not_found', 'Transfer not found.');
    return t;
  });

  app.post<{ Params: { id: string } }>('/api/v1/transfers/:id/cancel', async (req) =>
    repo.transitionTransfer(db, req.params.id, 'cancelled', 'Cancelled by customer', (await requireUser(req)).id),
  );

  app.all('/api/*', async () => {
    throw new ApiError(404, 'not_found', 'No such endpoint.');
  });

  /* ---------- front end ---------- */

  if (opts.staticDir && existsSync(opts.staticDir)) {
    await app.register(fastifyStatic, {
      root: opts.staticDir,
      setHeaders(reply, path) {
        reply.header('Cache-Control', /[\\/]assets[\\/]/.test(path) ? 'public, max-age=31536000, immutable' : 'no-cache');
      },
    });
    // Hash routing means every page is index.html.
    app.setNotFoundHandler((_req, reply: FastifyReply) => reply.header('Cache-Control', 'no-cache').sendFile('index.html'));
  }

  return app;
}
