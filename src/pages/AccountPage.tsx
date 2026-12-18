import { Link, useNavigate } from 'react-router-dom';
import { DOCUMENT_TYPES } from '../domain/kyc';
import type { KycStatus } from '../domain/types';
import { formatDateTime } from '../lib/time';
import { useAuth } from '../state/AuthContext';

const KYC_LABEL: Record<KycStatus, { label: string; cls: string }> = {
  not_started: { label: 'Not verified', cls: 'bg-slate-100 text-slate-700' },
  pending: { label: 'In review', cls: 'bg-amber-50 text-amber-800' },
  approved: { label: 'Verified', cls: 'bg-emerald-50 text-emerald-800' },
  needs_info: { label: 'Action needed', cls: 'bg-amber-50 text-amber-800' },
  rejected: { label: 'Not approved', cls: 'bg-rose-50 text-rose-800' },
};

export function AccountPage() {
  const { me, logout } = useAuth();
  const navigate = useNavigate();
  if (!me) return null;
  const { user, kyc } = me;
  const badge = KYC_LABEL[kyc.status];

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 py-6 sm:px-6 sm:py-10">
      <h1 className="text-2xl font-semibold tracking-tight">Account</h1>

      <section className="card divide-y divide-slate-100 text-sm">
        <div className="flex items-center gap-4 p-5">
          <span className="flex size-12 items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-900">
            {initials(user.fullName)}
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold">{user.fullName}</p>
            <p className="truncate text-slate-500">{user.email}</p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 p-5">
          <div>
            <p className="font-medium">Identity verification</p>
            <p className="text-xs text-slate-500">
              {kyc.status === 'approved' && kyc.reviewedAt
                ? `${DOCUMENT_TYPES.find((d) => d.value === kyc.documentType)?.label} •••• ${kyc.documentLast4} · verified ${formatDateTime(kyc.reviewedAt)}`
                : kyc.reason ?? 'Required before you can send money'}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className={`pill ${badge.cls}`}>{badge.label}</span>
            {(kyc.status === 'not_started' || kyc.status === 'needs_info') && (
              <Link to="/verify?next=/account" className="btn-primary px-3 py-2 text-xs">
                Verify
              </Link>
            )}
          </div>
        </div>
        <div className="p-5 text-slate-500">Member since {formatDateTime(user.createdAt)}</div>
      </section>

      <button
        className="btn-secondary w-full"
        onClick={async () => {
          // Leave this protected page first, so the login guard doesn't redirect to "log in, then back to Account".
          navigate('/', { replace: true });
          await logout();
        }}
      >
        Log out
      </button>
    </div>
  );
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0]!.toUpperCase())
    .slice(0, 2)
    .join('');
