import { useNavigate } from 'react-router-dom';
import { Flag } from '../components/Flag';
import { QuoteCalculator } from '../components/QuoteCalculator';
import { AtIcon, BankIcon, BoltIcon, CardIcon, EyeIcon, ShieldIcon, WalletIcon } from '../components/icons';
import { COUNTRIES, REGIONS } from '../data/countries';

const FEATURES = [
  { icon: EyeIcon, title: 'Transparent pricing', body: 'See the mid-market rate, our margin and every fee before you pay.' },
  { icon: BoltIcon, title: 'Fast delivery', body: 'Instant rails where available — SEPA Instant, Faster Payments, Pix, UPI, M-Pesa.' },
  { icon: ShieldIcon, title: 'Built for compliance', body: 'Designed for KYC, sanctions screening and safeguarding from day one.' },
];

const PAY_WITH = [
  { icon: BankIcon, title: 'Bank account', body: 'Pay by bank transfer or open banking' },
  { icon: CardIcon, title: 'Debit or credit card', body: 'Visa, Mastercard and more' },
];

const RECEIVE_BY = [
  { icon: BankIcon, title: 'Bank account', body: 'IBAN, sort code, ACH, CLABE, IFSC, NUBAN…' },
  { icon: WalletIcon, title: 'Mobile wallet', body: 'M-Pesa, MTN MoMo, GCash, Wave, Alipay…' },
  { icon: AtIcon, title: 'Alias', body: 'Pix, UPI, PayNow, Zelle, Interac, FPS, Swish…' },
];

export function HomePage() {
  const navigate = useNavigate();
  return (
    <>
      <section className="bg-brand-900 text-white">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-start gap-8 px-4 py-8 sm:px-6 md:grid-cols-[minmax(0,1fr)_440px] md:py-16 lg:gap-16">
          <div className="md:pt-8">
            <p className="pill mb-4 bg-white/10 text-brand-200">{COUNTRIES.length} countries · 4 continents</p>
            <h1 className="text-3xl leading-tight font-bold tracking-tight sm:text-5xl">
              Send money abroad at the <span className="text-brand-300">real exchange rate</span>.
            </h1>
            <p className="mt-4 max-w-lg text-base text-brand-100/80 sm:text-lg">
              Pay from your bank account or card. Your recipient gets paid to their bank account, mobile wallet or
              payment alias — across Europe, the Americas, Africa and Asia.
            </p>
            <div className="mt-6 hidden flex-wrap gap-2 md:flex">
              {COUNTRIES.slice(0, 14).map((c) => (
                <Flag key={c.code} code={c.code} size={30} className="ring-2 ring-brand-900" />
              ))}
            </div>
          </div>
          <div className="card p-4 text-slate-900 sm:p-6">
            <QuoteCalculator onContinue={() => navigate('/send')} />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <div key={title} className="card p-5">
              <span className="mb-3 inline-flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-800">
                <Icon />
              </span>
              <h3 className="font-semibold">{title}</h3>
              <p className="mt-1 text-sm text-slate-600">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-4 pb-12 sm:px-6 md:grid-cols-2">
        <div className="card p-6">
          <h2 className="text-lg font-semibold">Pay with</h2>
          <ul className="mt-4 space-y-3">
            {PAY_WITH.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex items-center gap-3">
                <span className="inline-flex size-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                  <Icon />
                </span>
                <div>
                  <p className="text-sm font-medium">{title}</p>
                  <p className="text-xs text-slate-500">{body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="card p-6">
          <h2 className="text-lg font-semibold">They receive by</h2>
          <ul className="mt-4 space-y-3">
            {RECEIVE_BY.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex items-center gap-3">
                <span className="inline-flex size-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                  <Icon />
                </span>
                <div>
                  <p className="text-sm font-medium">{title}</p>
                  <p className="text-xs text-slate-500">{body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <h2 className="mb-4 text-lg font-semibold">Where you can send</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {REGIONS.map((r) => (
            <div key={r} className="card p-5">
              <h3 className="mb-3 text-sm font-semibold text-slate-500">{r}</h3>
              <ul className="space-y-2">
                {COUNTRIES.filter((c) => c.region === r).map((c) => (
                  <li key={c.code} className="flex items-center gap-2 text-sm">
                    <Flag code={c.code} size={20} />
                    <span className="flex-1">{c.name}</span>
                    <span className="text-xs text-slate-400">{c.currency}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
