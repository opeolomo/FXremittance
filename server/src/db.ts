import pg from 'pg';

/**
 * Minimal database abstraction over node-postgres (production) and PGlite
 * (embedded Postgres for local development and tests). Both speak the same
 * SQL dialect, so the repository layer is identical in every environment.
 */
export interface Queryable {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
}

export interface Db extends Queryable {
  tx<T>(fn: (q: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
  kind: 'postgres' | 'pglite';
}

export function postgresDb(connectionString: string): Db {
  const pool = new pg.Pool({
    connectionString,
    max: Number(process.env.DB_POOL_MAX ?? 10),
    // TLS follows the URL's sslmode (Render's internal URL needs none; external URLs
    // use ?sslmode=require). DATABASE_SSL=true forces it on for other providers.
    ...(process.env.DATABASE_SSL === 'true' ? { ssl: { rejectUnauthorized: false } } : {}),
  });
  return {
    kind: 'postgres',
    async query(sql, params) {
      return (await pool.query(sql, params as unknown[])).rows;
    },
    async tx(fn) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await fn({ query: async (sql, params) => (await client.query(sql, params as unknown[])).rows });
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}

export async function pgliteDb(dataDir?: string): Promise<Db> {
  const { PGlite } = await import('@electric-sql/pglite');
  if (dataDir) (await import('node:fs')).mkdirSync(dataDir, { recursive: true });
  const db = new PGlite(dataDir);
  await db.waitReady;
  return {
    kind: 'pglite',
    async query(sql, params) {
      return (await db.query(sql, params)).rows as never;
    },
    tx(fn) {
      return db.transaction((t) => fn({ query: async (sql, params) => (await t.query(sql, params)).rows as never }));
    },
    close: () => db.close(),
  };
}

const MIGRATIONS: { id: string; sql: string }[] = [
  {
    id: '001_init',
    sql: `
      CREATE TABLE quotes (
        id                text PRIMARY KEY,
        customer_id       text NOT NULL,
        send_currency     char(3) NOT NULL,
        receive_currency  char(3) NOT NULL,
        receive_country   char(2) NOT NULL,
        payout_method_id  text NOT NULL,
        funding_method    text NOT NULL CHECK (funding_method IN ('bank', 'card')),
        fixed_side        text NOT NULL CHECK (fixed_side IN ('send', 'receive')),
        send_amount       numeric(20, 6) NOT NULL,
        receive_amount    numeric(20, 6) NOT NULL,
        converted_amount  numeric(20, 6) NOT NULL,
        fee               numeric(20, 6) NOT NULL,
        fee_breakdown     jsonb NOT NULL,
        mid_rate          numeric(30, 12) NOT NULL,
        customer_rate     numeric(30, 12) NOT NULL,
        margin_pct        numeric(10, 6) NOT NULL,
        rate_source       text NOT NULL,
        rate_as_of        timestamptz NOT NULL,
        rate_live         boolean NOT NULL,
        created_at        timestamptz NOT NULL DEFAULT now(),
        expires_at        timestamptz NOT NULL,
        used_at           timestamptz
      );
      CREATE INDEX quotes_customer_idx ON quotes (customer_id, created_at DESC);

      CREATE TABLE recipients (
        id            text PRIMARY KEY,
        customer_id   text NOT NULL,
        full_name     text NOT NULL,
        country       char(2) NOT NULL,
        currency      char(3) NOT NULL,
        method_id     text NOT NULL,
        details       jsonb NOT NULL,
        created_at    timestamptz NOT NULL DEFAULT now(),
        deleted_at    timestamptz
      );
      CREATE INDEX recipients_customer_idx ON recipients (customer_id, created_at DESC);

      CREATE TABLE transfers (
        id                  text PRIMARY KEY,
        reference           text NOT NULL UNIQUE,
        customer_id         text NOT NULL,
        quote_id            text NOT NULL UNIQUE REFERENCES quotes (id),
        recipient_id        text REFERENCES recipients (id),
        recipient_snapshot  jsonb NOT NULL,
        funding             jsonb NOT NULL,
        purpose             text NOT NULL,
        status              text NOT NULL,
        idempotency_key     text NOT NULL,
        created_at          timestamptz NOT NULL DEFAULT now(),
        updated_at          timestamptz NOT NULL DEFAULT now(),
        UNIQUE (customer_id, idempotency_key)
      );
      CREATE INDEX transfers_customer_idx ON transfers (customer_id, created_at DESC);
      CREATE INDEX transfers_open_idx ON transfers (status) WHERE status NOT IN ('paid_out', 'failed', 'cancelled');

      CREATE TABLE transfer_events (
        id           bigserial PRIMARY KEY,
        transfer_id  text NOT NULL REFERENCES transfers (id),
        status       text NOT NULL,
        note         text,
        created_at   timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX transfer_events_transfer_idx ON transfer_events (transfer_id, id);
    `,
  },
  {
    // Accounts, sessions and identity verification. From here on, customer_id
    // columns hold a users.id (rows from the anonymous prototype stay orphaned).
    id: '002_accounts_kyc',
    sql: `
      CREATE TABLE users (
        id              text PRIMARY KEY,
        email           text NOT NULL UNIQUE,
        password_hash   text NOT NULL,
        full_name       text NOT NULL,
        failed_logins   integer NOT NULL DEFAULT 0,
        locked_until    timestamptz,
        last_login_at   timestamptz,
        created_at      timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE sessions (
        id            text PRIMARY KEY,
        user_id       text NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        created_at    timestamptz NOT NULL DEFAULT now(),
        last_seen_at  timestamptz NOT NULL DEFAULT now(),
        expires_at    timestamptz NOT NULL,
        ip            text,
        user_agent    text
      );
      CREATE INDEX sessions_user_idx ON sessions (user_id);

      CREATE TABLE kyc_profiles (
        user_id               text PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
        status                text NOT NULL CHECK (status IN ('pending', 'approved', 'rejected', 'needs_info')),
        reason                text,
        first_name            text NOT NULL,
        last_name             text NOT NULL,
        date_of_birth         date NOT NULL,
        nationality           char(2) NOT NULL,
        country_of_residence  char(2) NOT NULL,
        address_line1         text NOT NULL,
        address_line2         text,
        city                  text NOT NULL,
        postal_code           text NOT NULL,
        phone                 text NOT NULL,
        occupation            text NOT NULL,
        source_of_funds       text NOT NULL,
        document_type         text NOT NULL,
        document_country      char(2) NOT NULL,
        document_last4        text NOT NULL,
        document_expiry       date NOT NULL,
        provider              text NOT NULL,
        provider_reference    text NOT NULL,
        submitted_at          timestamptz NOT NULL,
        reviewed_at           timestamptz,
        updated_at            timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX kyc_pending_idx ON kyc_profiles (submitted_at) WHERE status = 'pending';

      CREATE TABLE kyc_events (
        id          bigserial PRIMARY KEY,
        user_id     text NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        status      text NOT NULL,
        note        text,
        created_at  timestamptz NOT NULL DEFAULT now()
      )
    `,
  },
];

export async function migrate(db: Db): Promise<string[]> {
  await db.query(`CREATE TABLE IF NOT EXISTS schema_migrations (id text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`);
  const done = new Set((await db.query<{ id: string }>('SELECT id FROM schema_migrations')).map((r) => r.id));
  const applied: string[] = [];
  for (const m of MIGRATIONS) {
    if (done.has(m.id)) continue;
    await db.tx(async (q) => {
      for (const stmt of m.sql.split(';').map((s) => s.trim()).filter(Boolean)) await q.query(stmt);
      await q.query('INSERT INTO schema_migrations (id) VALUES ($1)', [m.id]);
    });
    applied.push(m.id);
  }
  return applied;
}
