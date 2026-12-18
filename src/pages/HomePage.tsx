import { Link, useNavigate } from 'react-router-dom';
import { Flag } from '../components/Flag';
import { QuoteCalculator } from '../components/QuoteCalculator';
import {
  ActivityIcon,
  AliasIcon,
  ArrowRight,
  BankIcon,
  BoltIcon,
  CardIcon,
  EyeIcon,
  GlobeIcon,
  RatesIcon,
  RecipientsIcon,
  ShieldIcon,
  WalletIcon,
  type IconProps,
} from '../components/icons';
import { COUNTRIES, REGIONS } from '../data/countries';

type Ic = (p: IconProps) => React.JSX.Element;

const PROMISES: { icon: Ic; title: string }[] = [
  { icon: EyeIcon, title: 'Every fee shown upfront' },
  { icon: BoltIcon, title: 'Instant rails where available' },
  { icon: ShieldIcon, title: 'Verified, protected accounts' },
];

const STEPS: { icon: Ic; title: string; body: string }[] = [
  { icon: RatesIcon, title: 'Get a quote', body: 'Enter what you send or what they should get. We show the mid-market rate, our margin and fees.' },
  { icon: RecipientsIcon, title: 'Add your recipient', body: 'Bank account, mobile wallet or alias — we check the details as you type.' },
  { icon: ActivityIcon, title: 'Pay and track', body: 'Pay by bank or card, lock your rate, then follow every step until it lands.' },
];

const PAY_WITH: { icon: Ic; title: string; body: string }[] = [
  { icon: BankIcon, title: 'Bank account', body: 'Bank transfer or open banking — lowest fee' },
  { icon: CardIcon, title: 'Debit or credit card', body: 'Visa, Mastercard and more — instant' },
];

const RECEIVE_BY: { icon: Ic; title: string; body: string }[] = [
  { icon: BankIcon, title: 'Bank account', body: 'IBAN, sort code, ACH, CLABE, IFSC, NUBAN…' },
  { icon: WalletIcon, title: 'Mobile wallet', body: 'M-Pesa, MTN MoMo, GCash, Wave, Alipay…' },
  { icon: AliasIcon, title: 'Alias', body: 'Pix, UPI, PayNow, Zelle, Interac, FPS, Swish…' },
];

function IconTile({ icon: Icon, tone = 'brand' }: { icon: Ic; tone?: 'brand' | 'plain' }) {
  return (
    <span
      className={`inline-flex size-11 shrink-0 items-center justify-center rounded-2xl ${
        tone === 'brand' ? 'bg-tint text-ink' : 'bg-subtle text-fg-2'
      }`}
    >
      <Icon className="size-[22px]" on={tone === 'brand'} />
    </span>
  );
}

export function HomePage() {
  const navigate = useNavigate();
  return (
    <>
      <section className="hero relative overflow-hidden">
        {/* Faint grid texture */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(to_right,white_1px,transparent_1px),linear-gradient(to_bottom,white_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_70%)]"
        />
        <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-8 px-4 pt-8 pb-10 sm:px-6 md:grid-cols-[minmax(0,1fr)_minmax(0,400px)] md:gap-10 md:py-16 lg:grid-cols-[minmax(0,1fr)_440px] lg:gap-16 lg:py-20">
          <div>
            <p className="pill mb-5 gap-1.5 bg-white/10 py-1 text-brand-100 ring-1 ring-white/15 backdrop-blur">
              <GlobeIcon className="size-4" /> {COUNTRIES.length} countries · 4 continents
            </p>
            <h1 className="text-[2rem] leading-[1.1] font-extrabold tracking-tight text-balance sm:text-5xl lg:text-6xl">
              Send money abroad at the{' '}
              <span className="bg-gradient-to-r from-brand-300 to-accent bg-clip-text text-transparent">real exchange rate</span>.
            </h1>
            <p className="mt-5 max-w-lg text-base text-brand-100/80 sm:text-lg">
              Pay from your bank account or card. Your recipient gets paid to their bank account, mobile wallet or payment
              alias — across Europe, the Americas, Africa and Asia.
            </p>
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-brand-100">
              {PROMISES.map(({ icon: Icon, title }) => (
                <li key={title} className="flex items-center gap-2">
                  <Icon className="size-[18px] text-brand-300" />
                  {title}
                </li>
              ))}
            </ul>
            <div className="mt-8 hidden items-center lg:flex">
              {COUNTRIES.slice(0, 12).map((c, i) => (
                <Flag key={c.code} code={c.code} size={34} className={`ring-[3px] ring-brand-900 ${i ? '-ml-2' : ''}`} />
              ))}
              <span className="ml-3 text-sm text-brand-100/70">+{COUNTRIES.length - 12} more</span>
            </div>
          </div>
          <div className="card p-4 shadow-lift sm:p-6 dark:ring-white/10">
            <QuoteCalculator onContinue={() => navigate('/send')} />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
        <p className="eyebrow">How it works</p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Three steps. No surprises.</h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {STEPS.map(({ icon, title, body }, i) => (
            <li key={title} className="card relative p-6">
              <span className="absolute top-5 right-6 text-5xl font-extrabold text-line select-none">{i + 1}</span>
              <IconTile icon={icon} />
              <h3 className="mt-4 font-bold">{title}</h3>
              <p className="mt-1.5 text-sm text-muted">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-4 pb-14 sm:px-6 md:grid-cols-2 md:pb-20">
        {[
          { title: 'Pay with', items: PAY_WITH },
          { title: 'They receive by', items: RECEIVE_BY },
        ].map((group) => (
          <div key={group.title} className="card p-6">
            <h2 className="text-lg font-bold">{group.title}</h2>
            <ul className="mt-5 space-y-4">
              {group.items.map(({ icon, title, body }) => (
                <li key={title} className="flex items-center gap-3.5">
                  <IconTile icon={icon} tone="plain" />
                  <div>
                    <p className="text-sm font-semibold">{title}</p>
                    <p className="text-xs text-muted">{body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-14 sm:px-6 md:pb-20">
        <p className="eyebrow">Coverage</p>
        <h2 className="mt-2 mb-6 text-2xl font-bold tracking-tight sm:text-3xl">Where you can send</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {REGIONS.map((r) => (
            <div key={r} className="card p-5">
              <h3 className="eyebrow mb-3">{r}</h3>
              <ul className="space-y-2.5">
                {COUNTRIES.filter((c) => c.region === r).map((c) => (
                  <li key={c.code} className="flex items-center gap-2.5 text-sm">
                    <Flag code={c.code} size={22} />
                    <span className="flex-1 font-medium">{c.name}</span>
                    <span className="font-mono text-xs text-faint">{c.currency}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <div className="hero relative flex flex-col items-start justify-between gap-5 overflow-hidden rounded-3xl p-7 sm:flex-row sm:items-center sm:p-10">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Ready when you are.</h2>
            <p className="mt-1 text-brand-100/80">Get a locked-in rate in under a minute.</p>
          </div>
          <Link to="/send" className="btn bg-white text-brand-900 hover:bg-brand-50">
            Start a transfer <ArrowRight className="size-4" />
          </Link>
        </div>
      </section>
    </>
  );
}
