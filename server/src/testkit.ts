import type { KycSubmission } from '../../src/domain/types';
import { FALLBACK_RATES } from '../../src/services/rateProviders';
import { buildApp } from './app';
import { migrate, pgliteDb, postgresDb, type Db } from './db';
import { runKycSandboxTick } from './kyc';
import { staticRates } from './rates';

/** Spins up the app on an embedded Postgres (or TEST_DATABASE_URL). */
export async function createTestApp() {
  const db: Db = process.env.TEST_DATABASE_URL ? postgresDb(process.env.TEST_DATABASE_URL) : await pgliteDb();
  if (process.env.TEST_DATABASE_URL) {
    await db.query('DROP SCHEMA public CASCADE');
    await db.query('CREATE SCHEMA public');
  }
  await migrate(db);
  const app = await buildApp({ db, rates: staticRates({ ...FALLBACK_RATES, live: true, source: 'test' }), rateLimit: false });
  return { db, app };
}

export type TestApp = Awaited<ReturnType<typeof createTestApp>>;

export const validKyc = (overrides: Partial<KycSubmission> = {}): KycSubmission => ({
  firstName: 'Ada',
  lastName: 'Lovelace',
  dateOfBirth: '1990-04-12',
  nationality: 'GB',
  countryOfResidence: 'GB',
  addressLine1: '10 Downing Street',
  city: 'London',
  postalCode: 'SW1A 2AA',
  phone: '+44 7700 900123',
  occupation: 'Employed',
  sourceOfFunds: 'Salary',
  documentType: 'passport',
  documentNumber: '123456789',
  documentCountry: 'GB',
  documentExpiry: '2032-01-01',
  ...overrides,
});

export const cookieFrom = (setCookie: string | string[] | undefined) =>
  [setCookie].flat().filter(Boolean).map((c) => c!.split(';')[0]).join('; ');

let seq = 0;
/** Signs up a new user and returns their session cookie. */
export async function signup({ app }: TestApp, password = 'correct horse battery') {
  const email = `user${Date.now()}${++seq}@example.com`;
  const res = await app.inject({ method: 'POST', url: '/api/v1/auth/signup', payload: { email, password, fullName: 'Test User' } });
  if (res.statusCode !== 201) throw new Error(res.body);
  return { email, password, cookie: cookieFrom(res.headers['set-cookie']), user: res.json().user };
}

/** Signs up and passes sandbox KYC. */
export async function verifiedUser(t: TestApp) {
  const u = await signup(t);
  const res = await t.app.inject({ method: 'POST', url: '/api/v1/kyc', payload: validKyc(), headers: { cookie: u.cookie } });
  if (res.statusCode !== 200) throw new Error(res.body);
  await runKycSandboxTick(t.db, 0);
  return u;
}
