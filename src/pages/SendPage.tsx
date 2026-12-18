import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DynamicField, SelectField, TextField } from '../components/Field';
import { Flag } from '../components/Flag';
import { QuoteCalculator } from '../components/QuoteCalculator';
import { ArrowRight, BankIcon, CardIcon, CheckIcon, ChevronLeft, LockIcon, PayoutKindIcon, ShieldIcon } from '../components/icons';
import { getCountry, getPayoutMethod, PURPOSES } from '../data/countries';
import { formatMoney, formatRate, PRICING } from '../domain/pricing';
import type { Quote, Recipient } from '../domain/types';
import { cardBrand, isValidExpiry, isValidLuhn, maskTail, primaryIdentifier, validateFields } from '../domain/validators';
import { gateway } from '../services/payments';
import { recipientStore } from '../services/recipients';
import { useRates } from '../state/RatesContext';
import { useSendReadiness } from '../state/AuthContext';
import { useDraft } from '../state/DraftContext';

const STEPS = ['Amount', 'Recipient', 'Payment', 'Review'] as const;

function Stepper({ step }: { step: number }) {
  return (
    <ol className="flex items-center" aria-label="Progress">
      {STEPS.map((label, i) => (
        <li key={label} className={`flex items-center ${i < STEPS.length - 1 ? 'flex-1' : ''}`}>
          <span className="flex items-center gap-2" aria-current={i === step ? 'step' : undefined}>
            <span
              className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition ${
                i < step ? 'bg-brand text-on-primary' : i === step ? 'bg-primary text-on-primary ring-4 ring-tint-strong' : 'bg-subtle text-faint ring-1 ring-line'
              }`}
            >
              {i < step ? <CheckIcon className="size-4" /> : i + 1}
            </span>
            <span className={`hidden text-sm font-semibold sm:inline ${i === step ? 'text-fg' : i < step ? 'text-fg-2' : 'text-faint'}`}>{label}</span>
          </span>
          {i < STEPS.length - 1 && (
            <span className="mx-2 h-0.5 flex-1 overflow-hidden rounded-full bg-line sm:mx-3">
              <span className={`block h-full rounded-full bg-brand transition-all duration-500 ${i < step ? 'w-full' : 'w-0'}`} />
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}

/* ------------------------------------------------------------------ */
/* Summary sidebar                                                     */
/* ------------------------------------------------------------------ */

function SummaryCard({ quote }: { quote?: Quote }) {
  const { draft } = useDraft();
  const country = getCountry(draft.receiveCountry);
  const method = getPayoutMethod(country.code, draft.payoutMethodId);
  if (!quote) return null;
  return (
    <aside className="card space-y-3 p-5 text-sm">
      <h2 className="eyebrow">Transfer summary</h2>
      <Row label="You send" value={formatMoney(quote.sendAmount, quote.sendCurrency)} strong />
      <Row label="Fees" value={formatMoney(quote.fee, quote.sendCurrency)} />
      <Row label="Rate" value={`1 ${quote.sendCurrency} = ${formatRate(quote.customerRate)} ${quote.receiveCurrency}`} />
      <div className="border-t border-line pt-3">
        <Row label="Recipient gets" value={formatMoney(quote.receiveAmount, quote.receiveCurrency)} strong />
      </div>
      <div className="flex items-center gap-2 rounded-2xl bg-subtle p-3 text-xs text-fg-2">
        <Flag code={country.code} size={20} />
        <span className="flex-1">
          {draft.recipient?.fullName ?? country.name} · {method?.label}
        </span>
        <span>{method?.eta}</span>
      </div>
    </aside>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-muted">{label}</span>
      <span className={`text-right ${strong ? 'text-base font-semibold text-fg' : 'font-medium text-fg-2'}`}>{value}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Step 2 — Recipient                                                  */
/* ------------------------------------------------------------------ */

function RecipientStep({ onNext }: { onNext: () => void }) {
  const { draft, update } = useDraft();
  const country = getCountry(draft.receiveCountry);
  const [saved, setSaved] = useState<Recipient[]>([]);
  const [mode, setMode] = useState<'pick' | 'new'>('new');
  useEffect(() => {
    let live = true;
    recipientStore
      .list()
      .then((all) => {
        if (!live) return;
        const mine = all.filter((r) => r.country === country.code);
        setSaved(mine);
        if (mine.length) setMode('pick');
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [country.code]);
  const [fullName, setFullName] = useState('');
  const [details, setDetails] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [save, setSave] = useState(true);

  const method = country.payoutMethods.find((m) => m.id === draft.payoutMethodId) ?? country.payoutMethods[0];
  const errors = validateFields(method.fields, details);
  const nameError = fullName.trim().split(/\s+/).length >= 2 ? undefined : 'Enter first and last name as on their account';
  const purposeError = draft.purpose ? undefined : 'Required';
  const show = (k: string) => submitted || touched[k];

  const submitNew = () => {
    setSubmitted(true);
    if (Object.keys(errors).length || nameError || purposeError) return;
    const data = { fullName: fullName.trim(), country: country.code, currency: country.currency, methodId: method.id, details };
    // Saved together with the transfer, so an abandoned flow leaves nothing behind.
    const recipient: Recipient = { ...data, id: 'new', createdAt: new Date().toISOString() };
    update({ recipient, saveRecipient: save });
    onNext();
  };

  const pickSaved = (r: Recipient) => update({ recipient: r, payoutMethodId: r.methodId });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Who are you sending to?</h1>
        <p className="mt-1 flex items-center gap-2 text-sm text-muted">
          <Flag code={country.code} size={18} /> Recipient in {country.name} receives {country.currency}
        </p>
      </div>

      {saved.length > 0 && (
        <div className="flex gap-1 rounded-2xl bg-subtle p-1 text-sm font-semibold ring-1 ring-line">
          {(['pick', 'new'] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`flex-1 rounded-xl py-2 transition ${mode === m ? 'bg-surface text-fg shadow-sm' : 'text-muted hover:text-fg'}`}
            >
              {m === 'pick' ? `Saved (${saved.length})` : 'New recipient'}
            </button>
          ))}
        </div>
      )}

      {mode === 'pick' ? (
        <div className="space-y-4">
          <ul className="space-y-2">
            {saved.map((r) => {
              const m = getPayoutMethod(r.country, r.methodId);
              const firstVal = primaryIdentifier(r.details);
              const active = draft.recipient?.id === r.id;
              return (
                <li key={r.id}>
                  <button
                    onClick={() => pickSaved(r)}
                    className={`flex w-full items-center gap-3 rounded-2xl p-4 text-left ${
                      active ? 'choice-on' : 'choice'
                    }`}
                  >
                    <span className="flex size-10 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-brand-700 text-sm font-bold text-white">
                      {r.fullName.split(' ').map((p) => p[0]).slice(0, 2).join('')}
                    </span>
                    <span className="flex-1">
                      <span className="block text-sm font-medium">{r.fullName}</span>
                      <span className="block text-xs text-muted">
                        {m?.label} · {r.details.provider ?? r.details.bankName ?? ''} {maskTail(firstVal)}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <PurposeSelect error={submitted ? purposeError : undefined} />
          <button
            className="btn-primary w-full"
            disabled={!draft.recipient || draft.recipient.country !== country.code}
            onClick={() => {
              setSubmitted(true);
              if (!purposeError) onNext();
            }}
          >
            Continue
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          <fieldset>
            <legend className="field-label">How should they receive it?</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {country.payoutMethods.map((m) => (
                <label
                  key={m.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-2xl p-4 ${
                    m.id === method.id ? 'choice-on' : 'choice'
                  }`}
                >
                  <input
                    type="radio"
                    name="payout"
                    className="sr-only"
                    checked={m.id === method.id}
                    onChange={() => {
                      update({ payoutMethodId: m.id });
                      setDetails({});
                      setTouched({});
                      setSubmitted(false);
                    }}
                  />
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-tint text-ink">
                    <PayoutKindIcon kind={m.kind} />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold">{m.label}</span>
                    <span className="block text-xs text-muted">{m.description}</span>
                    <span className="mt-1 block text-xs font-medium text-ink">{m.eta}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <TextField
            id="recipient-name"
            label="Recipient’s full name"
            value={fullName}
            onChange={setFullName}
            onBlur={() => setTouched((t) => ({ ...t, fullName: true }))}
            error={show('fullName') ? nameError : undefined}
            placeholder="As shown on their account"
            autoComplete="off"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            {method.fields.map((f) => (
              <div key={f.name} className={method.fields.length === 1 ? 'sm:col-span-2' : ''}>
                <DynamicField
                  field={f}
                  value={details[f.name] ?? ''}
                  onChange={(v) => setDetails((d) => ({ ...d, [f.name]: v }))}
                  onBlur={() => setTouched((t) => ({ ...t, [f.name]: true }))}
                  error={show(f.name) ? errors[f.name] : undefined}
                />
              </div>
            ))}
          </div>
          <PurposeSelect error={submitted ? purposeError : undefined} />
          <label className="flex items-center gap-2 text-sm text-fg-2">
            <input type="checkbox" className="size-4 accent-brand" checked={save} onChange={(e) => setSave(e.target.checked)} />
            Save recipient for next time
          </label>
          <button className="btn-primary w-full" onClick={submitNew}>
            Continue
          </button>
        </div>
      )}
    </div>
  );
}

function PurposeSelect({ error }: { error?: string }) {
  const { draft, update } = useDraft();
  return (
    <SelectField
      id="purpose"
      label="Reason for transfer"
      value={draft.purpose}
      onChange={(v) => update({ purpose: v })}
      options={PURPOSES.map((p) => ({ value: p, label: p }))}
      error={error}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Step 3 — Payment                                                    */
/* ------------------------------------------------------------------ */

const DEMO_BANKS: Record<string, string[]> = {
  GBP: ['Barclays', 'HSBC UK', 'Lloyds', 'NatWest', 'Monzo', 'Revolut', 'Starling'],
  EUR: ['BNP Paribas', 'Deutsche Bank', 'ING', 'Santander', 'UniCredit', 'N26', 'Revolut'],
  USD: ['Bank of America', 'Chase', 'Citi', 'Wells Fargo', 'Capital One'],
};

function PaymentStep({ onNext, busy }: { onNext: () => void; busy: boolean }) {
  const { draft, update, quote } = useDraft();
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [nameOnCard, setNameOnCard] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const banks = DEMO_BANKS[draft.sendCurrency] ?? ['Select your bank via open banking'];
  const [bank, setBank] = useState(draft.bankName ?? '');

  const cardErrors = {
    cardNumber: isValidLuhn(cardNumber) ? undefined : 'Enter a valid card number',
    expiry: isValidExpiry(expiry) ? undefined : 'Use MM/YY, not expired',
    cvc: /^\d{3,4}$/.test(cvc) ? undefined : '3 or 4 digits',
    nameOnCard: nameOnCard.trim() ? undefined : 'Required',
  };
  const bankError = bank ? undefined : 'Choose your bank';

  const submit = () => {
    setSubmitted(true);
    if (draft.funding === 'card') {
      if (Object.values(cardErrors).some(Boolean)) return;
      const d = cardNumber.replace(/\D/g, '');
      update({ card: { brand: cardBrand(d), last4: d.slice(-4) }, bankName: undefined });
    } else {
      if (bankError) return;
      update({ bankName: bank, card: undefined });
    }
    onNext();
  };

  const formatCard = (v: string) => v.replace(/\D/g, '').slice(0, 19).replace(/(.{4})/g, '$1 ').trim();
  const formatExpiry = (v: string) => {
    const d = v.replace(/\D/g, '').slice(0, 4);
    return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
  };

  const cardPct = (PRICING.funding.card.pct * 100).toFixed(1);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">How would you like to pay?</h1>
        <p className="mt-1 text-sm text-muted">
          You’ll pay {quote.quote ? formatMoney(quote.quote.sendAmount, draft.sendCurrency) : '—'}.
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {(
          [
            { id: 'bank', icon: BankIcon, title: 'Bank transfer', body: 'Lowest fee · open banking or push payment' },
            { id: 'card', icon: CardIcon, title: 'Debit or credit card', body: `Instant · ${cardPct}% card fee` },
          ] as const
        ).map(({ id, icon: Icon, title, body }) => (
          <button
            key={id}
            onClick={() => update({ funding: id })}
            className={`flex items-start gap-3 rounded-2xl p-4 text-left ${
              draft.funding === id ? 'choice-on' : 'choice'
            }`}
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-tint text-ink">
              <Icon />
            </span>
            <span>
              <span className="block text-sm font-semibold">{title}</span>
              <span className="block text-xs text-muted">{body}</span>
            </span>
          </button>
        ))}
      </div>

      {draft.funding === 'bank' ? (
        <div className="space-y-4">
          <SelectField
            id="sender-bank"
            label="Your bank"
            value={bank}
            onChange={setBank}
            options={banks.map((b) => ({ value: b, label: b }))}
            error={submitted ? bankError : undefined}
          />
          <p className="text-xs text-muted">
            You’ll be redirected to your bank to approve the payment (simulated in this prototype).
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <TextField
              id="card-number"
              label="Card number"
              value={cardNumber}
              onChange={(v) => setCardNumber(formatCard(v))}
              inputMode="numeric"
              autoComplete="cc-number"
              placeholder="4242 4242 4242 4242"
              error={submitted ? cardErrors.cardNumber : undefined}
              hint={cardNumber ? cardBrand(cardNumber) : 'Test card: 4242 4242 4242 4242'}
            />
          </div>
          <TextField
            id="card-exp"
            label="Expiry"
            value={expiry}
            onChange={(v) => setExpiry(formatExpiry(v))}
            inputMode="numeric"
            autoComplete="cc-exp"
            placeholder="MM/YY"
            error={submitted ? cardErrors.expiry : undefined}
          />
          <TextField
            id="card-cvc"
            label="CVC"
            value={cvc}
            onChange={(v) => setCvc(v.replace(/\D/g, '').slice(0, 4))}
            inputMode="numeric"
            autoComplete="cc-csc"
            placeholder="123"
            error={submitted ? cardErrors.cvc : undefined}
          />
          <div className="col-span-2">
            <TextField
              id="card-name"
              label="Name on card"
              value={nameOnCard}
              onChange={setNameOnCard}
              autoComplete="cc-name"
              error={submitted ? cardErrors.nameOnCard : undefined}
            />
          </div>
          <p className="col-span-2 flex items-center gap-2 text-xs text-muted">
            <ShieldIcon className="size-4" /> Card data is never stored — only brand and last 4 digits are kept.
          </p>
        </div>
      )}

      <button className="btn-primary w-full" onClick={submit} disabled={!quote.ok || busy}>
        {busy ? 'Locking your rate…' : 'Review transfer'}
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Step 4 — Review                                                     */
/* ------------------------------------------------------------------ */

function useCountdown(expiresAt?: string) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const left = expiresAt ? Math.max(0, Date.parse(expiresAt) - now) : 0;
  const mm = String(Math.floor(left / 60000)).padStart(2, '0');
  const ss = String(Math.floor((left % 60000) / 1000)).padStart(2, '0');
  return { left, label: `${mm}:${ss}` };
}

function ReviewStep({ locked, relock, relocking }: { locked: Quote; relock: () => void; relocking: boolean }) {
  const { draft, reset } = useDraft();
  const navigate = useNavigate();
  const { left, label } = useCountdown(locked.expiresAt);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [agree, setAgree] = useState(false);
  // One key per locked quote: retrying after a network error can't create a second transfer.
  const idempotencyKey = useRef('');
  if (!idempotencyKey.current || !idempotencyKey.current.endsWith(locked.id ?? '')) {
    idempotencyKey.current = `${crypto.randomUUID()}_${locked.id ?? ''}`.slice(0, 64);
  }
  const recipient = draft.recipient!;
  const method = getPayoutMethod(recipient.country, recipient.methodId);
  const country = getCountry(recipient.country);

  const confirm = async () => {
    setBusy(true);
    setError(undefined);
    try {
      const t = await gateway.createTransfer({
        quote: locked,
        recipient,
        saveRecipient: draft.saveRecipient,
        idempotencyKey: idempotencyKey.current,
        purpose: draft.purpose,
        funding: { method: draft.funding, card: draft.card, bankName: draft.bankName },
      });
      reset();
      navigate(`/transfers/${t.id}`, { replace: true });
    } catch (e) {
      const err = e as Error & { code?: string; details?: { message: string }[] };
      setError([err.message ?? 'Something went wrong', ...(err.details?.map((d) => d.message) ?? [])].join(' '));
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Review and send</h1>
          <p className="mt-1 text-sm text-muted">Check everything before you confirm.</p>
        </div>
        <span className={`pill shrink-0 gap-1.5 py-1 tabular-nums ${left > 60_000 ? 'bg-tint text-ink' : 'bg-warn-soft text-warn'}`}>
          <LockIcon className="size-3.5" /> <span className="sr-only sm:not-sr-only">Rate locked ·</span> {label}
        </span>
      </div>

      <section className="card divide-y divide-line overflow-hidden text-sm">
        <div className="space-y-2 p-4">
          <Row label="You send" value={formatMoney(locked.sendAmount, locked.sendCurrency)} strong />
          {locked.feeBreakdown.map((f) => (
            <Row key={f.label} label={f.label} value={formatMoney(f.amount, locked.sendCurrency)} />
          ))}
          <Row label="Amount converted" value={formatMoney(locked.convertedAmount, locked.sendCurrency)} />
          <Row label="Exchange rate" value={`1 ${locked.sendCurrency} = ${formatRate(locked.customerRate)} ${locked.receiveCurrency}`} />
          <Row label="Mid-market rate" value={`${formatRate(locked.midRate)} (${(locked.marginPct * 100).toFixed(1)}% margin)`} />
          <Row label="Recipient gets" value={formatMoney(locked.receiveAmount, locked.receiveCurrency)} strong />
        </div>
        <div className="space-y-2 p-4">
          <Row label="Recipient" value={recipient.fullName} />
          <Row label="Country" value={country.name} />
          <Row label="Receive by" value={method?.label ?? ''} />
          {method?.fields.map((f) =>
            recipient.details[f.name] ? <Row key={f.name} label={f.label} value={recipient.details[f.name]} /> : null,
          )}
          <Row label="Arrives" value={method?.eta ?? ''} />
          <Row label="Reason" value={draft.purpose} />
        </div>
        <div className="space-y-2 p-4">
          <Row
            label="Pay with"
            value={draft.funding === 'card' ? `${draft.card?.brand} •••• ${draft.card?.last4}` : `Bank transfer · ${draft.bankName}`}
          />
        </div>
      </section>

      <label className="flex items-start gap-2 text-sm text-fg-2">
        <input type="checkbox" className="mt-0.5 size-4 accent-brand" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
        I confirm the recipient details are correct and accept the terms. Transfers to the wrong account may not be recoverable.
      </label>

      {error && <p className="rounded-2xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">{error}</p>}

      {left === 0 ? (
        <button className="btn-secondary w-full" onClick={relock} disabled={relocking}>
          {relocking ? 'Getting a new rate…' : 'Rate expired — get a new rate'}
        </button>
      ) : (
        <button className="btn-primary w-full py-3.5 text-base" disabled={!agree || busy} onClick={confirm}>
          {busy ? 'Sending…' : `Send ${formatMoney(locked.sendAmount, locked.sendCurrency)}`}
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export function SendPage() {
  const [step, setStep] = useState(0);
  const { draft, quote } = useDraft();
  const { rates } = useRates();
  const readiness = useSendReadiness();
  const navigate = useNavigate();
  const [locked, setLocked] = useState<Quote>();
  const [locking, setLocking] = useState(false);
  const [lockError, setLockError] = useState<string>();

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [step]);

  /** Asks the server to price and lock the quote before showing the review step. */
  const lockAndReview = async () => {
    setLocking(true);
    setLockError(undefined);
    try {
      const q = await gateway.lockQuote(
        {
          sendCurrency: draft.sendCurrency,
          receiveCountry: draft.receiveCountry,
          payoutMethodId: draft.payoutMethodId,
          amount: Number(draft.amount.replace(/,/g, '')),
          fixedSide: draft.fixedSide,
          funding: draft.funding,
        },
        rates,
      );
      setLocked(q);
      setStep(3);
    } catch (e) {
      setLockError(e instanceof Error ? e.message : 'Could not get a rate. Please try again.');
    } finally {
      setLocking(false);
    }
  };

  const go = (s: number) => {
    // With accounts on, customers log in and verify before entering recipient details.
    // The draft lives in context, so their amount is still here when they come back.
    if (s > 0 && readiness === 'login') return navigate('/login?next=/send');
    if (s > 0 && readiness === 'verify') return navigate('/verify?next=/send');
    if (s === 3) return void lockAndReview();
    setStep(s);
  };

  const summaryQuote = step === 3 ? locked : quote.quote;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="mb-8 flex items-center gap-3">
        {step > 0 && (
          <button className="icon-btn -ml-2 shrink-0 ring-1 ring-line" onClick={() => setStep(step - 1)} aria-label="Back">
            <ChevronLeft />
          </button>
        )}
        <div className="flex-1">
          <Stepper step={step} />
        </div>
      </div>

      {step > 0 && step < 3 && summaryQuote && (
        <div className="card mb-5 flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm md:hidden">
          <span className="font-semibold">{formatMoney(summaryQuote.sendAmount, summaryQuote.sendCurrency)}</span>
          <ArrowRight className="size-4 text-faint" />
          <span className="font-semibold text-ink">{formatMoney(summaryQuote.receiveAmount, summaryQuote.receiveCurrency)}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,1fr)_320px] md:gap-10">
        <div className="min-w-0">
          {step === 0 && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold tracking-tight">How much are you sending?</h1>
                <p className="mt-1 text-sm text-muted">Enter either amount — we’ll work out the other.</p>
              </div>
              <div className="card p-4 sm:p-6">
                <QuoteCalculator onContinue={() => go(1)} />
              </div>
            </div>
          )}
          {step === 1 && <RecipientStep onNext={() => go(2)} />}
          {step === 2 && (
            <>
              <PaymentStep onNext={() => go(3)} busy={locking} />
              {lockError && <p className="mt-4 rounded-2xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">{lockError}</p>}
            </>
          )}
          {step === 3 && locked && draft.recipient && <ReviewStep locked={locked} relock={() => go(3)} relocking={locking} />}
        </div>
        <div className="hidden md:block">
          <div className="sticky top-24 space-y-4">
            <SummaryCard quote={summaryQuote} />
            <p className="flex items-start gap-2 px-1 text-xs text-muted">
              <ShieldIcon className="mt-0.5 size-4 shrink-0" />
              Recipient names are checked against the account holder where the payout rail supports it.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
