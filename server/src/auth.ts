import { createHash, randomBytes, randomUUID, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { Queryable } from './db';
import { ApiError } from './repo';

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, keylen: number, opts: object) => Promise<Buffer>;

/* ------------------------------------------------------------------ */
/* Passwords                                                           */
/* ------------------------------------------------------------------ */

// scrypt parameters (N=2^15, r=8, p=1) ≈ 32 MiB and ~50–100 ms per hash.
const SCRYPT = { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const KEYLEN = 32;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password.normalize('NFKC'), salt, KEYLEN, SCRYPT);
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [alg, n, r, p, saltB64, keyB64] = stored.split('$');
  if (alg !== 'scrypt') return false;
  const expected = Buffer.from(keyB64, 'base64');
  const key = await scrypt(password.normalize('NFKC'), Buffer.from(saltB64, 'base64'), expected.length, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
    maxmem: SCRYPT.maxmem,
  });
  return key.length === expected.length && timingSafeEqual(key, expected);
}

// Compared against when the email is unknown, so response time doesn't reveal which emails exist.
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hashPassword(randomUUID()));

const COMMON = new Set([
  'password', 'password1', 'password123', '1234567890', '12345678910', 'qwertyuiop', '1q2w3e4r5t',
  'iloveyou123', 'letmein123', 'welcome123', 'abc1234567', 'passw0rd123', 'qwerty12345',
]);

export function passwordProblem(password: string, email: string): string | null {
  if (password.length < 10) return 'Use at least 10 characters.';
  if (password.length > 128) return 'Use at most 128 characters.';
  if (COMMON.has(password.toLowerCase())) return 'This password is too common.';
  if (password.toLowerCase().includes(email.split('@')[0].toLowerCase()) && email.split('@')[0].length >= 4)
    return 'Don’t include your email name in the password.';
  return null;
}

/* ------------------------------------------------------------------ */
/* Users                                                               */
/* ------------------------------------------------------------------ */

export interface User {
  id: string;
  email: string;
  fullName: string;
  createdAt: string;
}

const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : new Date(String(v)).toISOString());
const userFromRow = (r: Record<string, unknown>): User => ({
  id: r.id as string,
  email: r.email as string,
  fullName: r.full_name as string,
  createdAt: iso(r.created_at),
});

export const normalizeEmail = (e: string) => e.trim().toLowerCase();

export async function createUser(db: Queryable, email: string, password: string, fullName: string): Promise<User> {
  const hash = await hashPassword(password);
  try {
    const [row] = await db.query(
      `INSERT INTO users (id, email, password_hash, full_name) VALUES ($1, $2, $3, $4) RETURNING *`,
      [`usr_${randomUUID().replace(/-/g, '').slice(0, 20)}`, normalizeEmail(email), hash, fullName.trim()],
    );
    return userFromRow(row);
  } catch (err) {
    if (err instanceof Error && /unique|duplicate/i.test(err.message))
      throw new ApiError(409, 'email_taken', 'An account with this email already exists. Try logging in.');
    throw err;
  }
}

export const LOCKOUT = { maxFailures: 5, minutes: 15 };

/** Checks credentials, with per-account lockout after repeated failures. */
export async function authenticate(db: Queryable, email: string, password: string): Promise<User> {
  const [row] = await db.query('SELECT * FROM users WHERE email = $1', [normalizeEmail(email)]);
  const invalid = new ApiError(401, 'invalid_credentials', 'Incorrect email or password.');
  if (!row) {
    await verifyPassword(password, await getDummyHash());
    throw invalid;
  }
  if (row.locked_until && Date.parse(iso(row.locked_until)) > Date.now()) {
    throw new ApiError(429, 'account_locked', `Too many failed attempts. Try again in ${LOCKOUT.minutes} minutes.`);
  }
  if (!(await verifyPassword(password, row.password_hash as string))) {
    await db.query(
      `UPDATE users SET failed_logins = failed_logins + 1,
         locked_until = CASE WHEN failed_logins + 1 >= $2 THEN now() + make_interval(mins => $3) ELSE NULL END
       WHERE id = $1`,
      [row.id, LOCKOUT.maxFailures, LOCKOUT.minutes],
    );
    throw invalid;
  }
  await db.query('UPDATE users SET failed_logins = 0, locked_until = NULL, last_login_at = now() WHERE id = $1', [row.id]);
  return userFromRow(row);
}

/* ------------------------------------------------------------------ */
/* Sessions                                                            */
/* ------------------------------------------------------------------ */

export const SESSION_COOKIE = 'fxr_session';
export const SESSION = { absoluteHours: 24 * 7, idleHours: 12 };

// Only a SHA-256 of the token is stored, so a database leak doesn't expose live sessions.
const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex');

export async function createSession(db: Queryable, userId: string, meta: { ip?: string; userAgent?: string }): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await db.query(
    `INSERT INTO sessions (id, user_id, expires_at, ip, user_agent)
     VALUES ($1, $2, now() + make_interval(hours => $3), $4, $5)`,
    [tokenHash(token), userId, SESSION.absoluteHours, meta.ip ?? null, meta.userAgent?.slice(0, 300) ?? null],
  );
  return token;
}

export async function sessionUser(db: Queryable, token: string | undefined): Promise<User | null> {
  if (!token || token.length > 100) return null;
  const rows = await db.query(
    `UPDATE sessions s SET last_seen_at = now()
     FROM users u
     WHERE s.id = $1 AND u.id = s.user_id AND s.expires_at > now()
       AND s.last_seen_at > now() - make_interval(hours => $2)
     RETURNING u.*`,
    [tokenHash(token), SESSION.idleHours],
  );
  return rows[0] ? userFromRow(rows[0]) : null;
}

export async function destroySession(db: Queryable, token: string | undefined): Promise<void> {
  if (token) await db.query('DELETE FROM sessions WHERE id = $1', [tokenHash(token)]);
}

export async function purgeExpiredSessions(db: Queryable): Promise<void> {
  await db.query(
    `DELETE FROM sessions WHERE expires_at < now() OR last_seen_at < now() - make_interval(hours => $1)`,
    [SESSION.idleHours],
  );
}
