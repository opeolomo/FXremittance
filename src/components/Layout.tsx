import { useEffect, useId, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { API_ENABLED } from '../services/api';
import { initials } from '../pages/AccountPage';
import { useAuth } from '../state/AuthContext';
import { useRates } from '../state/RatesContext';
import { useTheme, type ThemePref } from '../state/ThemeContext';
import {
  ActivityIcon,
  CheckIcon,
  HomeIcon,
  MoonIcon,
  RatesIcon,
  RecipientsIcon,
  SendIcon,
  SunIcon,
  SystemIcon,
  type IconProps,
} from './icons';

type NavItem = { to: string; label: string; icon: (p: IconProps) => React.JSX.Element; end?: boolean };

const HOME: NavItem = { to: '/', label: 'Home', icon: HomeIcon, end: true };
const SEND: NavItem = { to: '/send', label: 'Send', icon: SendIcon };
const RATES: NavItem = { to: '/rates', label: 'Rates', icon: RatesIcon };
const ACTIVITY: NavItem = { to: '/transfers', label: 'Activity', icon: ActivityIcon };
const RECIPIENTS: NavItem = { to: '/recipients', label: 'Recipients', icon: RecipientsIcon };

const DESKTOP_NAV = [SEND, RATES, ACTIVITY, RECIPIENTS];

/* -------------------------------------------------------------------- brand */

export function LogoMark({ className = 'size-9' }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop stopColor="#14b8a6" />
          <stop offset="1" stopColor="#0b3b36" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="10" fill={`url(#${id}g)`} />
      <path d="M8.5 12.25h14l-3.5-3.5" stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M23.5 19.75h-14l3.5 3.5" stroke="#5eead4" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2.5 rounded-xl" aria-label="FXRemit home">
      <LogoMark />
      <span className="text-lg font-extrabold tracking-tight text-fg">
        FX<span className="text-ink">Remit</span>
      </span>
    </Link>
  );
}

/* ---------------------------------------------------------------- header bits */

function RatesBadge() {
  const { rates } = useRates();
  return (
    <span
      className={`pill gap-1.5 ${rates.live ? 'bg-ok-soft text-ok' : 'bg-warn-soft text-warn'}`}
      title={`${rates.live ? 'Live' : 'Indicative'} rates · ${rates.source}`}
    >
      <span className="relative flex size-1.5">
        {rates.live && <span className="absolute inset-0 animate-ping rounded-full bg-ok opacity-60" />}
        <span className={`relative size-1.5 rounded-full ${rates.live ? 'bg-ok' : 'bg-warn'}`} />
      </span>
      <span className="hidden lg:inline">{rates.live ? 'Live rates' : 'Indicative rates'}</span>
      <span className="lg:hidden">{rates.live ? 'Live' : 'Indicative'}</span>
    </span>
  );
}

export const THEME_OPTIONS: { value: ThemePref; label: string; icon: (p: IconProps) => React.JSX.Element }[] = [
  { value: 'light', label: 'Light', icon: SunIcon },
  { value: 'dark', label: 'Dark', icon: MoonIcon },
  { value: 'system', label: 'System', icon: SystemIcon },
];

function ThemeMenu() {
  const { pref, resolved, setPref } = useTheme();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const Current = resolved === 'dark' ? MoonIcon : SunIcon;
  return (
    <div className="relative" ref={ref}>
      <button
        className="icon-btn"
        aria-label={`Theme: ${pref}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((o) => !o)}
      >
        <Current className="size-5" />
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          className="absolute right-0 z-40 mt-2 w-44 animate-rise rounded-2xl bg-surface p-1.5 shadow-lift ring-1 ring-line"
        >
          {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              role="menuitemradio"
              aria-checked={pref === value}
              onClick={() => {
                setPref(value);
                setOpen(false);
              }}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                pref === value ? 'bg-tint text-ink' : 'text-fg-2 hover:bg-subtle'
              }`}
            >
              <Icon className="size-5" on={pref === value} />
              <span className="flex-1 text-left">{label}</span>
              {pref === value && <CheckIcon className="size-4" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function AccountButton() {
  const { enabled, me, loading } = useAuth();
  if (!enabled) return null;
  if (loading) return <span className="skeleton size-10 rounded-full" />;
  if (!me)
    return (
      <Link to="/login" className="btn-primary px-4 py-2.5">
        Log in
      </Link>
    );
  const needsKyc = me.kyc.status !== 'approved';
  return (
    <NavLink
      to="/account"
      aria-label={`Account: ${me.user.fullName}${needsKyc ? ' (verification needed)' : ''}`}
      className={({ isActive }) =>
        `relative flex size-10 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-brand-700 text-sm font-bold text-white transition hover:brightness-110 ${
          isActive ? 'ring-2 ring-brand ring-offset-2 ring-offset-canvas' : ''
        }`
      }
    >
      {initials(me.user.fullName)}
      {needsKyc && <span className="absolute -top-0.5 -right-0.5 size-3 rounded-full bg-accent ring-2 ring-canvas" />}
    </NavLink>
  );
}

/* ------------------------------------------------------------------- shell */

function DesktopNav() {
  return (
    <nav className="hidden items-center gap-1 rounded-full bg-subtle/70 p-1 ring-1 ring-line md:flex" aria-label="Main">
      {DESKTOP_NAV.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            `flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-semibold transition lg:px-4 ${
              isActive ? 'bg-surface text-fg shadow-soft ring-1 ring-line' : 'text-muted hover:text-fg'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <Icon className="size-[18px]" on={isActive} />
              {label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

function TabLink({ item }: { item: NavItem }) {
  const { to, label, icon: Icon, end } = item;
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `flex flex-col items-center gap-1 pt-2.5 pb-2 text-[11px] font-semibold transition ${isActive ? 'text-ink' : 'text-muted'}`
      }
    >
      {({ isActive }) => (
        <>
          <span className={`flex h-7 w-12 items-center justify-center rounded-full transition ${isActive ? 'bg-tint' : ''}`}>
            <Icon className="size-[22px]" on={isActive} />
          </span>
          {label}
        </>
      )}
    </NavLink>
  );
}

function MobileTabBar() {
  return (
    <nav
      className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/90 backdrop-blur-xl md:hidden"
      aria-label="Main"
    >
      <ul className="mx-auto grid max-w-md grid-cols-5 items-end">
        <li>
          <TabLink item={HOME} />
        </li>
        <li>
          <TabLink item={RATES} />
        </li>
        <li className="flex justify-center">
          <NavLink to="/send" aria-label="Send money" className="group -mt-5 flex flex-col items-center gap-1 pb-2 text-[11px] font-semibold">
            {({ isActive }) => (
              <>
                <span
                  className={`flex size-14 items-center justify-center rounded-full bg-primary text-on-primary shadow-lift ring-4 ring-canvas transition group-active:scale-95 ${
                    isActive ? 'brightness-110' : ''
                  }`}
                >
                  <SendIcon className="size-6" />
                </span>
                <span className={isActive ? 'text-ink' : 'text-muted'}>Send</span>
              </>
            )}
          </NavLink>
        </li>
        <li>
          <TabLink item={ACTIVITY} />
        </li>
        <li>
          <TabLink item={RECIPIENTS} />
        </li>
      </ul>
    </nav>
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
      <div className="bg-warn-soft px-4 py-1.5 text-center text-[11px] font-medium text-warn sm:text-xs">
        {API_ENABLED
          ? 'Prototype — sandbox mode. No real money moves; transfers are processed by a simulator.'
          : 'Prototype — demo mode. No real money moves and no data leaves your browser except rate lookups.'}
      </div>
      <header className="sticky top-0 z-30 border-b border-line/70 bg-canvas/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Logo />
          <DesktopNav />
          <div className="flex items-center gap-1.5 sm:gap-2">
            <RatesBadge />
            <ThemeMenu />
            <AccountButton />
          </div>
        </div>
      </header>

      <main key={pathname} className="flex-1 animate-rise pb-28 md:pb-0">
        <Outlet />
      </main>

      <footer className="hidden border-t border-line md:block">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-8 text-xs text-muted">
          <span className="flex items-center gap-2">
            <LogoMark className="size-5" /> © {new Date().getFullYear()} FXRemit prototype
          </span>
          <span className="max-w-xl text-right">
            Rates are publicly quoted mid-market reference rates and are indicative until a transfer is confirmed.
          </span>
        </div>
      </footer>

      <MobileTabBar />
    </div>
  );
}
