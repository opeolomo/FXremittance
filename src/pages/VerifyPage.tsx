import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { SelectField, TextField } from '../components/Field';
import { Flag } from '../components/Flag';
import { AlertIcon, CheckIcon, ClockIcon, ShieldIcon } from '../components/icons';
import { ALL_COUNTRY_CODES, DOCUMENT_TYPES, OCCUPATIONS, RESIDENCE_COUNTRIES, SOURCES_OF_FUNDS, validateKyc } from '../domain/kyc';
import type { KycSubmission } from '../domain/types';
import { useAuth } from '../state/AuthContext';
import { safeNext } from './AuthPage';

const regionNames = (() => {
  try {
    return new Intl.DisplayNames(undefined, { type: 'region' });
  } catch {
    return null;
  }
})();
const countryName = (code: string) => regionNames?.of(code) ?? code;
const countryOptions = (codes: string[]) =>
  codes.map((c) => ({ value: c, label: countryName(c) })).sort((a, b) => a.label.localeCompare(b.label));

function Section({ title, step, children }: { title: string; step: number; children: ReactNode }) {
  return (
    <section className="card p-5 sm:p-6">
      <h2 className="mb-5 flex items-center gap-3 font-semibold">
        <span className="flex size-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-on-primary">{step}</span>
        {title}
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function KycForm({ onSubmitted }: { onSubmitted: () => void }) {
  const { me, submitKyc } = useAuth();
  const [first, ...rest] = (me?.user.fullName ?? '').split(' ');
  const [v, setV] = useState<Partial<KycSubmission>>({
    firstName: me?.kyc.firstName ?? first ?? '',
    lastName: me?.kyc.lastName ?? rest.join(' '),
    countryOfResidence: me?.kyc.countryOfResidence ?? 'GB',
    documentType: 'passport',
  });
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string>();

  const errors = { ...validateKyc(v), ...serverErrors };
  const show = (k: keyof KycSubmission) => (submitted || touched[k] ? errors[k] : undefined);
  const set = (k: keyof KycSubmission) => (val: string) => {
    setV((cur) => ({ ...cur, [k]: val }));
    setServerErrors(({ [k]: _drop, ...others }) => others);
  };
  const blur = (k: keyof KycSubmission) => () => setTouched((t) => ({ ...t, [k]: true }));
  const residence = useMemo(() => countryOptions(RESIDENCE_COUNTRIES), []);
  const everywhere = useMemo(() => countryOptions(ALL_COUNTRY_CODES), []);
  const text = (k: keyof KycSubmission, label: string, extra: Partial<Parameters<typeof TextField>[0]> = {}) => (
    <TextField id={`kyc-${k}`} label={label} value={(v[k] as string) ?? ''} onChange={set(k)} onBlur={blur(k)} error={show(k)} {...extra} />
  );
  const select = (k: keyof KycSubmission, label: string, options: { value: string; label: string }[]) => (
    <SelectField id={`kyc-${k}`} label={label} value={(v[k] as string) ?? ''} onChange={set(k)} options={options} error={show(k)} />
  );

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setError(undefined);
    if (Object.keys(validateKyc(v)).length) {
      setError('Please fix the highlighted fields.');
      return;
    }
    if (!consent) {
      setError('Please confirm the declaration to continue.');
      return;
    }
    setBusy(true);
    try {
      await submitKyc(v as KycSubmission);
      onSubmitted();
    } catch (err) {
      const e2 = err as Error & { details?: { path: string; message: string }[] };
      setServerErrors(Object.fromEntries((e2.details ?? []).map((d) => [d.path, d.message])));
      setError(e2.message);
    } finally {
      setBusy(false);
    }
  };

  const toOptions = (xs: string[]) => xs.map((x) => ({ value: x, label: x }));

  return (
    <form className="space-y-5" onSubmit={submit} noValidate>
      <Section title="About you" step={1}>
        {text('firstName', 'First name(s)', { autoComplete: 'given-name', hint: 'As shown on your ID' })}
        {text('lastName', 'Last name', { autoComplete: 'family-name' })}
        {text('dateOfBirth', 'Date of birth', { type: 'date', autoComplete: 'bday' })}
        {select('nationality', 'Nationality', everywhere)}
        <div className="sm:col-span-2">{text('phone', 'Mobile number', { type: 'tel', inputMode: 'tel', autoComplete: 'tel', placeholder: '+44 7700 900123' })}</div>
      </Section>

      <Section title="Home address" step={2}>
        <div className="sm:col-span-2">{select('countryOfResidence', 'Country of residence', residence)}</div>
        <div className="sm:col-span-2">{text('addressLine1', 'Address line 1', { autoComplete: 'address-line1' })}</div>
        <div className="sm:col-span-2">{text('addressLine2', 'Address line 2', { autoComplete: 'address-line2', optional: true })}</div>
        {text('city', 'Town or city', { autoComplete: 'address-level2' })}
        {text('postalCode', 'Postcode', { autoComplete: 'postal-code' })}
      </Section>

      <Section title="About your money" step={3}>
        {select('occupation', 'Occupation', toOptions(OCCUPATIONS))}
        {select('sourceOfFunds', 'Main source of funds', toOptions(SOURCES_OF_FUNDS))}
      </Section>

      <Section title="Identity document" step={4}>
        {select('documentType', 'Document type', DOCUMENT_TYPES)}
        {select('documentCountry', 'Issuing country', everywhere)}
        {text('documentNumber', 'Document number', { autoComplete: 'off' })}
        {text('documentExpiry', 'Expiry date', { type: 'date' })}
        <p className="flex items-start gap-2 text-xs text-muted sm:col-span-2">
          <ShieldIcon className="mt-0.5 size-4 shrink-0" />
          With a live verification provider you’ll also photograph your document and take a selfie. We keep only the last 4
          characters of your document number.
        </p>
      </Section>

      <label className="flex items-start gap-2 text-sm text-fg-2">
        <input type="checkbox" className="mt-0.5 size-4 accent-brand" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        I confirm these details are true and consent to FXRemit and its verification partner checking them, including against
        sanctions and fraud databases.
      </label>

      {error && (
        <p role="alert" className="rounded-2xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
          {error}
        </p>
      )}
      <button className="btn-primary w-full py-3.5 text-base" disabled={busy}>
        {busy ? 'Submitting…' : 'Submit for verification'}
      </button>

      <p className="rounded-2xl bg-subtle px-3.5 py-2.5 text-xs text-fg-2">
        <strong>Sandbox:</strong> checks are decided automatically. Use the last name <code>Reject</code>,{' '}
        <code>Resubmit</code> or <code>Review</code> to try other outcomes.
      </p>
    </form>
  );
}

export function VerifyPage() {
  const { me } = useAuth();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const navigate = useNavigate();
  if (!me) return null;
  const { kyc } = me;

  const status = (() => {
    switch (kyc.status) {
      case 'pending':
        return (
          <div className="card p-8 text-center">
            <span className="relative mx-auto mb-5 flex size-16 items-center justify-center rounded-3xl bg-tint text-ink">
              <span className="absolute inset-0 animate-ping rounded-3xl bg-tint-strong opacity-60" />
              <ClockIcon className="relative size-8" on />
            </span>
            <h1 className="text-xl font-bold tracking-tight">We’re checking your details</h1>
            <p className="mt-2 text-sm text-muted">This usually takes a few minutes. This page updates automatically.</p>
          </div>
        );
      case 'approved':
        return (
          <div className="card p-8 text-center">
            <span className="mx-auto mb-5 flex size-16 items-center justify-center rounded-3xl bg-ok-soft text-ok">
              <CheckIcon className="size-8" />
            </span>
            <h1 className="text-xl font-bold tracking-tight">You’re verified</h1>
            <p className="mt-2 text-sm text-muted">
              {kyc.firstName} {kyc.lastName} · {kyc.countryOfResidence && <Flag code={kyc.countryOfResidence} size={16} className="inline" />}{' '}
              {DOCUMENT_TYPES.find((d) => d.value === kyc.documentType)?.label} •••• {kyc.documentLast4}
            </p>
            <button className="btn-primary mt-6 w-full" onClick={() => navigate(next)}>
              {next === '/send' ? 'Continue to send money' : 'Continue'}
            </button>
          </div>
        );
      case 'rejected':
        return (
          <div className="card p-8 text-center">
            <span className="mx-auto mb-5 flex size-16 items-center justify-center rounded-3xl bg-danger-soft text-danger">
              <AlertIcon className="size-8" />
            </span>
            <h1 className="text-xl font-bold tracking-tight">We couldn’t verify your identity</h1>
            <p className="mt-2 text-sm text-muted">{kyc.reason}</p>
            <p className="mt-2 text-sm text-muted">If you think this is a mistake, please contact support.</p>
          </div>
        );
      default:
        return null;
    }
  })();

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-10">
      {status ?? (
        <>
          <span className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-tint text-ink">
            <ShieldIcon className="size-6" on />
          </span>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Verify your identity</h1>
          <p className="mt-1 mb-6 text-sm text-muted">
            We’re required by law to confirm who you are before you send money. It takes about 3 minutes.
          </p>
          {kyc.status === 'needs_info' && (
            <p className="mb-5 rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn">
              <strong>We need a bit more from you.</strong> {kyc.reason}
            </p>
          )}
          <KycForm onSubmitted={() => window.scrollTo({ top: 0 })} />
        </>
      )}
      {kyc.status !== 'approved' && (
        <p className="mt-6 text-center text-sm">
          <Link to="/" className="text-muted hover:underline">
            Back to home
          </Link>
        </p>
      )}
    </div>
  );
}
