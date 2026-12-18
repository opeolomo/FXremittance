/**
 * FXRemit icon set.
 *
 * Drawn for this app on a 24px grid: 1.75px rounded strokes, soft 2–3px corners, and a
 * duo-tone layer (`.fx-duo`) that sits behind the line work. The duo layer is a faint tint at
 * rest and lights up in the brand colour when the icon is "on" (e.g. the active tab), so
 * navigation state reads at a glance in light and dark themes. The money-movement icons share
 * the twin-arrow motif of the logo.
 */
import type { ReactNode } from 'react';
import type { PayoutKind } from '../domain/types';

export type IconProps = { className?: string; on?: boolean };

function Svg({ className = 'size-5', on, children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      focusable="false"
      className={`${className}${on ? ' icon-on' : ''}`}
    >
      {children}
    </svg>
  );
}

/** The tinted fill layer. */
const Duo = ({ d }: { d: string }) => <path className="fx-duo" stroke="none" d={d} />;

/* ---------------------------------------------------------------- navigation */

export const HomeIcon = (p: IconProps) => (
  <Svg {...p}>
    <Duo d="M9.75 15.25h4.5V21h-4.5z" />
    <path d="M3.75 10.4 12 3.75l8.25 6.65V18.5a2.5 2.5 0 0 1-2.5 2.5H14.5v-5.25a.5.5 0 0 0-.5-.5h-4a.5.5 0 0 0-.5.5V21H6.25a2.5 2.5 0 0 1-2.5-2.5v-8.1Z" />
  </Svg>
);

/** A coin with money leaving it: the "send" action. */
export const SendIcon = (p: IconProps) => (
  <Svg {...p}>
    <Duo d="M8.5 21a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11Z" />
    <path d="M14 15.5A5.5 5.5 0 1 1 8.5 10" />
    <path d="M10.5 13.5 19.5 4.5M13 4.5h6.5V11" />
  </Svg>
);

export const RatesIcon = (p: IconProps) => (
  <Svg {...p}>
    <Duo d="M3.5 20v-3.25l4.75-4.75 4 3L20.5 7v13Z" />
    <path d="M3.5 16.75 8.25 12l4 3L20.5 6.75" />
    <path d="M15.5 6.5h5.25v5.25M3.5 20.25h17" />
  </Svg>
);

/** A receipt: the history of transfers. */
export const ActivityIcon = (p: IconProps) => (
  <Svg {...p}>
    <Duo d="M5 4.5A1.5 1.5 0 0 1 6.5 3h11A1.5 1.5 0 0 1 19 4.5V21l-2.33-1.5L14.33 21 12 19.5 9.67 21l-2.34-1.5L5 21Z" />
    <path d="M5 4.5A1.5 1.5 0 0 1 6.5 3h11A1.5 1.5 0 0 1 19 4.5V21l-2.33-1.5L14.33 21 12 19.5 9.67 21l-2.34-1.5L5 21Z" />
    <path d="M8.75 8h6.5M8.75 11.5h6.5M8.75 15h3.5" />
  </Svg>
);

export const RecipientsIcon = (p: IconProps) => (
  <Svg {...p}>
    <Duo d="M2.75 20a6.25 6.25 0 0 1 12.5 0Z" />
    <circle cx="9" cy="7.75" r="3.25" />
    <path d="M2.75 20a6.25 6.25 0 0 1 12.5 0M15.75 4.6a3.25 3.25 0 0 1 0 6.3M17.75 14.2A6.25 6.25 0 0 1 21.25 20" />
  </Svg>
);

export const AccountIcon = (p: IconProps) => (
  <Svg {...p}>
    <Duo d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z" />
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="10" r="3" />
    <path d="M6.6 18.2a6.5 6.5 0 0 1 10.8 0" />
  </Svg>
);

/* ------------------------------------------------------------ money & rails */

export const BankIcon = (p: IconProps) => (
  <Svg {...p}>
    <Duo d="M3.5 9.25 12 4l8.5 5.25Z" />
    <path d="M3.5 9.25 12 4l8.5 5.25M3.5 9.25h17M6 12.25v5M10 12.25v5M14 12.25v5M18 12.25v5M3.75 20.25h16.5" />
  </Svg>
);

/** A phone holding a coin: mobile money wallets. */
export const WalletIcon = (p: IconProps) => (
  <Svg {...p}>
    <Duo d="M12 14.25a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
    <rect x="6.25" y="2.75" width="11.5" height="18.5" rx="2.75" />
    <circle cx="12" cy="11.25" r="3" />
    <path d="M10.75 18h2.5" />
  </Svg>
);

/** An @ in a speech bubble: pay to a phone number, email or ID (Pix, UPI, PayNow…). */
export const AliasIcon = (p: IconProps) => (
  <Svg {...p}>
    <Duo d="M5.5 3.75h13a2.25 2.25 0 0 1 2.25 2.25v9a2.25 2.25 0 0 1-2.25 2.25H12l-4.5 3.5v-3.5h-2A2.25 2.25 0 0 1 3.25 15V6A2.25 2.25 0 0 1 5.5 3.75Z" />
    <path d="M5.5 3.75h13a2.25 2.25 0 0 1 2.25 2.25v9a2.25 2.25 0 0 1-2.25 2.25H12l-4.5 3.5v-3.5h-2A2.25 2.25 0 0 1 3.25 15V6A2.25 2.25 0 0 1 5.5 3.75Z" />
    <circle cx="12" cy="10.5" r="1.9" />
    <path d="M13.9 10.5v.75a1.35 1.35 0 0 0 2.7 0v-.75a4.6 4.6 0 1 0-1.8 3.65" />
  </Svg>
);

export const CardIcon = (p: IconProps) => (
  <Svg {...p}>
    <Duo d="M2.75 9h18.5v3H2.75z" />
    <rect x="2.75" y="5" width="18.5" height="14" rx="3" />
    <path d="M2.75 9h18.5M6.5 15.25h3.5" />
  </Svg>
);

/** The logo's twin arrows. */
export const SwapIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 8.5h13.5L15 5M19 15.5H5.5L9 19" />
  </Svg>
);

export const GlobeIcon = (p: IconProps) => (
  <Svg {...p}>
    <Duo d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z" />
    <circle cx="12" cy="12" r="9" />
    <path d="M3.5 9h17M3.5 15h17M12 3c2.3 2.5 3.5 5.5 3.5 9s-1.2 6.5-3.5 9c-2.3-2.5-3.5-5.5-3.5-9S9.7 5.5 12 3Z" />
  </Svg>
);

/* ------------------------------------------------------------------ trust */

export const ShieldIcon = (p: IconProps) => (
  <Svg {...p}>
    <Duo d="M12 3 4.5 5.9v5.6c0 4.4 3.2 8.2 7.5 9.5 4.3-1.3 7.5-5.1 7.5-9.5V5.9Z" />
    <path d="M12 3 4.5 5.9v5.6c0 4.4 3.2 8.2 7.5 9.5 4.3-1.3 7.5-5.1 7.5-9.5V5.9Z" />
    <path d="m9 12 2.1 2.1L15.25 10" />
  </Svg>
);

export const LockIcon = (p: IconProps) => (
  <Svg {...p}>
    <Duo d="M5 12.25A2.25 2.25 0 0 1 7.25 10h9.5A2.25 2.25 0 0 1 19 12.25v6.5A2.25 2.25 0 0 1 16.75 21h-9.5A2.25 2.25 0 0 1 5 18.75Z" />
    <rect x="5" y="10" width="14" height="11" rx="2.25" />
    <path d="M8.25 10V7.25a3.75 3.75 0 0 1 7.5 0V10M12 14.25v2.5" />
  </Svg>
);

export const BoltIcon = (p: IconProps) => (
  <Svg {...p}>
    <Duo d="M13.25 2.75 4.75 13.5h6.5l-.75 7.75 8.75-11h-6.75Z" />
    <path d="M13.25 2.75 4.75 13.5h6.5l-.75 7.75 8.75-11h-6.75Z" />
  </Svg>
);

export const EyeIcon = (p: IconProps) => (
  <Svg {...p}>
    <Duo d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
    <path d="M2.5 12S6 5.25 12 5.25 21.5 12 21.5 12 18 18.75 12 18.75 2.5 12 2.5 12Z" />
    <circle cx="12" cy="12" r="3" />
  </Svg>
);

export const ClockIcon = (p: IconProps) => (
  <Svg {...p}>
    <Duo d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z" />
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7.25V12l3 2" />
  </Svg>
);

/* ------------------------------------------------------------------ theme */

export const SunIcon = (p: IconProps) => (
  <Svg {...p}>
    <Duo d="M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" />
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.75v1.5M12 19.75v1.5M2.75 12h1.5M19.75 12h1.5M5.45 5.45l1.06 1.06M17.49 17.49l1.06 1.06M5.45 18.55l1.06-1.06M17.49 6.51l1.06-1.06" />
  </Svg>
);

export const MoonIcon = (p: IconProps) => (
  <Svg {...p}>
    <Duo d="M20 14.6A8.25 8.25 0 1 1 9.4 4a6.75 6.75 0 0 0 10.6 10.6Z" />
    <path d="M20 14.6A8.25 8.25 0 1 1 9.4 4a6.75 6.75 0 0 0 10.6 10.6Z" />
  </Svg>
);

/** Half-lit screen: follow the device setting. */
export const SystemIcon = (p: IconProps) => (
  <Svg {...p}>
    <Duo d="M3.25 6.25a2.25 2.25 0 0 1 2.25-2.25H12v12H5.5a2.25 2.25 0 0 1-2.25-2.25Z" />
    <rect x="3.25" y="4" width="17.5" height="12" rx="2.25" />
    <path d="M12 4v12M9 20.25h6M12 16v4.25" />
  </Svg>
);

/* ---------------------------------------------------------------- actions */

export const LogoutIcon = (p: IconProps) => (
  <Svg {...p}>
    <Duo d="M4 5.75A1.75 1.75 0 0 1 5.75 4H13v16H5.75A1.75 1.75 0 0 1 4 18.25Z" />
    <path d="M13 4H5.75A1.75 1.75 0 0 0 4 5.75v12.5c0 .97.78 1.75 1.75 1.75H13M16.5 8l4 4-4 4M20.25 12H9.5" />
  </Svg>
);

export const RefreshIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M19.75 11A7.9 7.9 0 0 0 5.3 7.25M4.25 13a7.9 7.9 0 0 0 14.45 3.75" />
    <path d="M4.75 3.75v3.75H8.5M19.25 20.25V16.5H15.5" />
  </Svg>
);

export const SearchIcon = (p: IconProps) => (
  <Svg {...p}>
    <Duo d="M10.75 17.5a6.75 6.75 0 1 0 0-13.5 6.75 6.75 0 0 0 0 13.5Z" />
    <circle cx="10.75" cy="10.75" r="6.75" />
    <path d="m15.75 15.75 4.5 4.5" />
  </Svg>
);

export const PlusIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);

export const CloseIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="m6.5 6.5 11 11M17.5 6.5l-11 11" />
  </Svg>
);

export const TrashIcon = (p: IconProps) => (
  <Svg {...p}>
    <Duo d="M6.25 7.5h11.5l-.85 11.4A2.25 2.25 0 0 1 14.66 21H9.34a2.25 2.25 0 0 1-2.24-2.1Z" />
    <path d="M4.5 7.5h15M6.25 7.5l.85 11.4A2.25 2.25 0 0 0 9.34 21h5.32a2.25 2.25 0 0 0 2.24-2.1l.85-11.4M9.25 7.5V5.25c0-.83.67-1.5 1.5-1.5h2.5c.83 0 1.5.67 1.5 1.5V7.5M10.25 11.25v5.5M13.75 11.25v5.5" />
  </Svg>
);

export const CheckIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Svg>
);

export const InfoIcon = (p: IconProps) => (
  <Svg {...p}>
    <Duo d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z" />
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5.25M12 7.75h.01" />
  </Svg>
);

export const AlertIcon = (p: IconProps) => (
  <Svg {...p}>
    <Duo d="M10.3 4.3a2 2 0 0 1 3.4 0l7.3 12.6a2 2 0 0 1-1.7 3H4.7a2 2 0 0 1-1.7-3Z" />
    <path d="M10.3 4.3a2 2 0 0 1 3.4 0l7.3 12.6a2 2 0 0 1-1.7 3H4.7a2 2 0 0 1-1.7-3ZM12 9.5v4M12 16.5h.01" />
  </Svg>
);

export const ArrowRight = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4.75 12h14.5M13.5 6.25 19.25 12l-5.75 5.75" />
  </Svg>
);

export const ChevronLeft = (p: IconProps) => (
  <Svg {...p}>
    <path d="m14.75 18-6-6 6-6" />
  </Svg>
);

export const ChevronRight = (p: IconProps) => (
  <Svg {...p}>
    <path d="m9.25 18 6-6-6-6" />
  </Svg>
);

export const ChevronDown = (p: IconProps) => (
  <Svg {...p}>
    <path d="m6 9.25 6 6 6-6" />
  </Svg>
);

/* ------------------------------------------------------------------ helpers */

export function PayoutKindIcon({ kind, ...p }: IconProps & { kind: PayoutKind }) {
  if (kind === 'bank') return <BankIcon {...p} />;
  if (kind === 'wallet') return <WalletIcon {...p} />;
  return <AliasIcon {...p} />;
}

export const PAYOUT_KIND_LABEL: Record<PayoutKind, string> = {
  bank: 'Bank account',
  wallet: 'Mobile wallet',
  alias: 'Payment alias',
};

/** Every icon, for the /icons gallery. */
export const ICON_SET = {
  Navigation: { Home: HomeIcon, Send: SendIcon, Rates: RatesIcon, Activity: ActivityIcon, Recipients: RecipientsIcon, Account: AccountIcon },
  'Money & rails': { Bank: BankIcon, Wallet: WalletIcon, Alias: AliasIcon, Card: CardIcon, Swap: SwapIcon, Globe: GlobeIcon },
  Trust: { Shield: ShieldIcon, Lock: LockIcon, Bolt: BoltIcon, Eye: EyeIcon, Clock: ClockIcon },
  Theme: { Light: SunIcon, Dark: MoonIcon, System: SystemIcon },
  Actions: {
    'Log out': LogoutIcon,
    Refresh: RefreshIcon,
    Search: SearchIcon,
    Add: PlusIcon,
    Close: CloseIcon,
    Delete: TrashIcon,
    Done: CheckIcon,
    Info: InfoIcon,
    Alert: AlertIcon,
    Next: ArrowRight,
    Back: ChevronLeft,
    Forward: ChevronRight,
    Expand: ChevronDown,
  },
} as const;
