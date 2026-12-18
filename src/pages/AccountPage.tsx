import { Link, useNavigate } from 'react-router-dom';
import { THEME_OPTIONS } from '../components/Layout';
import { AccountIcon, ChevronRight, LogoutIcon, RecipientsIcon, ShieldIcon, ActivityIcon } from '../components/icons';
import { DOCUMENT_TYPES } from '../domain/kyc';
import type { KycStatus } from '../domain/types';
import { formatDateTime } from '../lib/time';
import { useAuth } from '../state/AuthContext';
import { useTheme } from '../state/ThemeContext';

const KYC_LABEL: Record<KycStatus, { label: string; cls: string }> = {
  not_started: { label: 'Not verified', cls: 'bg-subtle text-fg-2' },
  pending: { label: 'In review', cls: 'bg-warn-soft text-warn' },
  approved: { label: 'Verified', cls: 'bg-ok-soft text-ok' },
  needs_info: { label: 'Action needed', cls: 'bg-warn-soft text-warn' },
  rejected: { label: 'Not approved', cls: 'bg-danger-soft text-danger' },
};

function Appearance() {
  const { pref, setPref } = useTheme();
  return (
    <section className="card p-5">
      <h2 className="font-semibold">Appearance</h2>
      <p className="text-xs text-muted">Choose a theme, or follow your device setting.</p>
      <div role="radiogroup" aria-label="Theme" className="mt-4 grid grid-cols-3 gap-2">
        {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            role="radio"
            aria-checked={pref === value}
            onClick={() => setPref(value)}
            className={`flex flex-col items-center gap-2 rounded-2xl px-2 py-4 text-sm font-semibold ${pref === value ? 'choice-on text-ink' : 'choice text-fg-2'}`}
          >
            <Icon className="size-6" on={pref === value} />
            {label}
          </button>
        ))}
      </div>
    </section>
  );
}

export function AccountPage() {
  const { me, logout } = useAuth();
  const navigate = useNavigate();
  if (!me) return null;
  const { user, kyc } = me;
  const badge = KYC_LABEL[kyc.status];

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 py-6 sm:px-6 sm:py-10">
      <section className="card overflow-hidden">
        <div className="hero flex items-center gap-4 p-6">
          <span className="flex size-14 items-center justify-center rounded-full bg-white/15 text-lg font-bold ring-2 ring-white/25">
            {initials(user.fullName)}
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold">{user.fullName}</h1>
            <p className="truncate text-sm text-brand-100/80">{user.email}</p>
          </div>
        </div>
        <div className="flex items-center gap-4 p-5 text-sm">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-tint text-ink">
            <ShieldIcon className="size-5" on />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Identity verification</p>
            <p className="text-xs text-muted">
              {kyc.status === 'approved' && kyc.reviewedAt
                ? `${DOCUMENT_TYPES.find((d) => d.value === kyc.documentType)?.label} •••• ${kyc.documentLast4} · verified ${formatDateTime(kyc.reviewedAt)}`
                : kyc.reason ?? 'Required before you can send money'}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2 sm:flex-row sm:items-center">
            <span className={`pill ${badge.cls}`}>{badge.label}</span>
            {(kyc.status === 'not_started' || kyc.status === 'needs_info') && (
              <Link to="/verify?next=/account" className="btn-primary px-3 py-2 text-xs">
                Verify
              </Link>
            )}
          </div>
        </div>
      </section>

      <nav className="card divide-y divide-line overflow-hidden text-sm" aria-label="Account shortcuts">
        {[
          { to: '/transfers', icon: ActivityIcon, label: 'Activity', body: 'Your transfers and their status' },
          { to: '/recipients', icon: RecipientsIcon, label: 'Recipients', body: 'People you send money to' },
        ].map(({ to, icon: Icon, label, body }) => (
          <Link key={to} to={to} className="flex items-center gap-4 p-4 transition hover:bg-subtle">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-subtle text-fg-2">
              <Icon className="size-5" />
            </span>
            <span className="flex-1">
              <span className="block font-semibold">{label}</span>
              <span className="block text-xs text-muted">{body}</span>
            </span>
            <ChevronRight className="size-4 text-faint" />
          </Link>
        ))}
      </nav>

      <Appearance />

      <p className="flex items-center justify-center gap-1.5 py-1 text-xs text-muted">
        <AccountIcon className="size-4" /> Member since {formatDateTime(user.createdAt)}
      </p>

      <button
        className="btn-secondary w-full text-danger hover:bg-danger-soft"
        onClick={async () => {
          // Leave this protected page first, so the login guard doesn't redirect to "log in, then back to Account".
          navigate('/', { replace: true });
          await logout();
        }}
      >
        <LogoutIcon className="size-[18px]" /> Log out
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
