import { randomUUID } from 'node:crypto';
import type { KycState, KycStatus, KycSubmission } from '../../src/domain/types';
import type { Db, Queryable } from './db';
import { ApiError } from './repo';

/**
 * Identity verification. Customers submit their details; a KycProvider checks
 * them (document + liveness + sanctions/PEP screening at a real provider such
 * as Onfido, Sumsub, Persona, Veriff or Smile ID) and the decision comes back
 * through applyKycDecision() — today from the sandbox, later from a webhook.
 *
 * Only the last 4 characters of the document number are stored here; the
 * provider holds the full document and images.
 */
export interface KycProvider {
  name: string;
  /** Starts a check; returns the provider's reference for later callbacks. */
  submit(userId: string, s: KycSubmission): Promise<{ reference: string }>;
}

export interface KycDecision {
  status: Extract<KycStatus, 'approved' | 'rejected' | 'needs_info'>;
  reason?: string;
}

/** Sandbox provider: decides from the last name so every outcome can be tested. */
export const sandboxKycProvider: KycProvider = {
  name: 'sandbox',
  submit: async () => ({ reference: `sbx_${randomUUID()}` }),
};

export function sandboxDecision(lastName: string): KycDecision | null {
  const n = lastName.toLowerCase();
  if (n.includes('reject')) return { status: 'rejected', reason: 'Your details didn’t match the records we checked.' };
  if (n.includes('resubmit')) return { status: 'needs_info', reason: 'Your document photo was unreadable. Please submit again.' };
  if (n.includes('review')) return null; // stays pending, as if waiting for manual review
  return { status: 'approved' };
}

const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : new Date(String(v)).toISOString());

function stateFromRow(r: Record<string, unknown> | undefined): KycState {
  if (!r) return { status: 'not_started' };
  return {
    status: r.status as KycStatus,
    ...(r.reason ? { reason: r.reason as string } : {}),
    ...(r.submitted_at ? { submittedAt: iso(r.submitted_at) } : {}),
    ...(r.reviewed_at ? { reviewedAt: iso(r.reviewed_at) } : {}),
    firstName: r.first_name as string,
    lastName: r.last_name as string,
    countryOfResidence: (r.country_of_residence as string).trim(),
    documentType: r.document_type as KycState['documentType'],
    documentLast4: r.document_last4 as string,
  };
}

export async function getKyc(db: Queryable, userId: string): Promise<KycState> {
  const [row] = await db.query('SELECT * FROM kyc_profiles WHERE user_id = $1', [userId]);
  return stateFromRow(row);
}

export async function submitKyc(db: Db, userId: string, s: KycSubmission, provider: KycProvider): Promise<KycState> {
  const current = await getKyc(db, userId);
  if (!['not_started', 'needs_info'].includes(current.status)) {
    throw new ApiError(409, 'kyc_already_submitted',
      current.status === 'approved' ? 'Your identity is already verified.' : current.status === 'pending'
        ? 'Your verification is already being reviewed.' : 'Your verification was not successful. Please contact support.');
  }
  const { reference } = await provider.submit(userId, s);
  const docNumber = s.documentNumber.replace(/[\s-]/g, '').toUpperCase();
  await db.tx(async (q) => {
    await q.query(
      `INSERT INTO kyc_profiles (user_id, status, first_name, last_name, date_of_birth, nationality, country_of_residence,
          address_line1, address_line2, city, postal_code, phone, occupation, source_of_funds,
          document_type, document_country, document_last4, document_expiry, provider, provider_reference, submitted_at, reason, reviewed_at)
       VALUES ($1,'pending',$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19, now(), NULL, NULL)
       ON CONFLICT (user_id) DO UPDATE SET
          status = 'pending', first_name = EXCLUDED.first_name, last_name = EXCLUDED.last_name,
          date_of_birth = EXCLUDED.date_of_birth, nationality = EXCLUDED.nationality,
          country_of_residence = EXCLUDED.country_of_residence, address_line1 = EXCLUDED.address_line1,
          address_line2 = EXCLUDED.address_line2, city = EXCLUDED.city, postal_code = EXCLUDED.postal_code,
          phone = EXCLUDED.phone, occupation = EXCLUDED.occupation, source_of_funds = EXCLUDED.source_of_funds,
          document_type = EXCLUDED.document_type, document_country = EXCLUDED.document_country,
          document_last4 = EXCLUDED.document_last4, document_expiry = EXCLUDED.document_expiry,
          provider = EXCLUDED.provider, provider_reference = EXCLUDED.provider_reference,
          submitted_at = now(), reason = NULL, reviewed_at = NULL, updated_at = now()`,
      [
        userId, s.firstName.trim(), s.lastName.trim(), s.dateOfBirth, s.nationality, s.countryOfResidence,
        s.addressLine1.trim(), s.addressLine2?.trim() || null, s.city.trim(), s.postalCode.trim().toUpperCase(),
        s.phone.replace(/[\s()-]/g, ''), s.occupation, s.sourceOfFunds,
        s.documentType, s.documentCountry, docNumber.slice(-4), s.documentExpiry, provider.name, reference,
      ],
    );
    await q.query(`INSERT INTO kyc_events (user_id, status, note) VALUES ($1, 'pending', $2)`, [userId, `Submitted to ${provider.name}`]);
  });
  return getKyc(db, userId);
}

/** Applies a provider decision. Only a pending check can be decided. */
export async function applyKycDecision(db: Db, userId: string, d: KycDecision): Promise<KycState> {
  await db.tx(async (q) => {
    const [row] = await q.query<{ status: KycStatus }>('SELECT status FROM kyc_profiles WHERE user_id = $1 FOR UPDATE', [userId]);
    if (!row) throw new ApiError(404, 'kyc_not_found', 'No verification found.');
    if (row.status !== 'pending') throw new ApiError(409, 'kyc_not_pending', `Verification is ${row.status}, not pending.`);
    await q.query(
      `UPDATE kyc_profiles SET status = $2, reason = $3, reviewed_at = now(), updated_at = now() WHERE user_id = $1`,
      [userId, d.status, d.reason ?? null],
    );
    await q.query('INSERT INTO kyc_events (user_id, status, note) VALUES ($1, $2, $3)', [userId, d.status, d.reason ?? null]);
  });
  return getKyc(db, userId);
}

/** Sandbox stand-in for provider webhooks: decides pending sandbox checks after a short delay. */
export async function runKycSandboxTick(db: Db, delayMs = 5_000): Promise<number> {
  const rows = await db.query<{ user_id: string; last_name: string }>(
    `SELECT user_id, last_name FROM kyc_profiles
     WHERE status = 'pending' AND provider = 'sandbox' AND submitted_at < now() - make_interval(secs => $1)
     LIMIT 100`,
    [delayMs / 1000],
  );
  let decided = 0;
  for (const r of rows) {
    const d = sandboxDecision(r.last_name);
    if (!d) continue;
    try {
      await applyKycDecision(db, r.user_id, d);
      decided++;
    } catch (err) {
      if (!(err instanceof ApiError)) throw err;
    }
  }
  return decided;
}
