import { useEffect } from 'react';
import { NavLink, Outlet, Link, useLocation } from 'react-router-dom';
import { API_ENABLED } from '../services/api';
import { initials } from '../pages/AccountPage';
import { useAuth } from '../state/AuthContext';
import { useRates } from '../state/RatesContext';
import { ChartIcon, ListIcon, SendIcon, UsersIcon } from './icons';

const NAV = [
  { to: '/send', label: 'Send', icon: SendIcon },
  { to: '/rates', label: 'Rates', icon: ChartIcon },
  { to: '/transfers', label: 'Activity', icon: ListIcon },
  { to: '/recipients', label: 'Recipients', icon: UsersIcon },
];

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2" aria-label="FXRemit home">
      <svg viewBox="0 0 32 32" className="size-8">
        <rect width="32" height="32" rx="9" fill={light ? '#fff' : '#0b3b36'} />
        <path
          d="M9 12h12l-3-3M23 20H11l3 3"
          stroke={light ? '#0b3b36' : '#5eead4'}
          strokeWidth="2.5"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className={`text-lg font-bold tracking-tight ${light ? 'text-white' : 'text-brand-900'}`}>FXRemit</span>
    </Link>
  );
}

function RatesBadge() {
  const { rates } = useRates();
  return (
    <span
      className={`pill ${rates.live ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}
      title={`${rates.source}`}
    >
      <span className={`size-1.5 rounded-full ${rates.live ? 'bg-emerald-500' : 'bg-amber-500'}`} />
      {rates.live ? 'Live rates' : 'Indicative rates'}
    </span>
  );
}

function AccountButton() {
  const { enabled, me, loading } = useAuth();
  if (!enabled || loading) return null;
  if (!me)
    return (
      <Link to="/login" className="btn-secondary px-3.5 py-2">
        Log in
      </Link>
    );
  const needsKyc = me.kyc.status !== 'approved';
  return (
    <Link
      to="/account"
      aria-label={`Account: ${me.user.fullName}${needsKyc ? ' (verification needed)' : ''}`}
      className="relative flex size-9 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-900 hover:bg-brand-200"
    >
      {initials(me.user.fullName)}
      {needsKyc && <span className="absolute -top-0.5 -right-0.5 size-3 rounded-full bg-amber-500 ring-2 ring-white" />}
    </Link>
  );
}

export function Layout() {
  // Start each page at the top (the router keeps the previous page's scroll position).
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <div className="flex min-h-dvh flex-col">
      <div className="bg-amber-100 px-4 py-1.5 text-center text-xs font-medium text-amber-900">
        {API_ENABLED
          ? 'Prototype — sandbox mode. No real money moves; transfers are processed by a simulator.'
          : 'Prototype — demo mode. No real money moves and no data leaves your browser except rate lookups.'}
      </div>
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {NAV.map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-brand-50 text-brand-900' : 'text-slate-600 hover:text-slate-900'}`
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <RatesBadge />
            <AccountButton />
          </div>
        </div>
      </header>

      <main className="flex-1 pb-24 md:pb-0">
        <Outlet />
      </main>

      <footer className="hidden border-t border-slate-200 bg-white md:block">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-6 py-6 text-xs text-slate-500">
          <span>© {new Date().getFullYear()} FXRemit prototype</span>
          <span>Rates are publicly quoted mid-market reference rates and are indicative until a transfer is confirmed.</span>
        </div>
      </footer>

      <nav
        className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur md:hidden"
        aria-label="Main"
      >
        <ul className="grid grid-cols-4">
          {NAV.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                className={({ isActive }) =>
                  `flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${isActive ? 'text-brand-800' : 'text-slate-500'}`
                }
              >
                <Icon className="size-6" />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
