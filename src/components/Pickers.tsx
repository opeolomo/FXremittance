import { useMemo, useState } from 'react';
import { COUNTRIES, REGIONS } from '../data/countries';
import { CURRENCY_BY_CODE, CURRENCY_FLAG_COUNTRY, SEND_CURRENCIES } from '../data/currencies';
import { Flag } from './Flag';
import { Sheet } from './Sheet';

interface Item {
  key: string;
  flag: string;
  title: string;
  subtitle: string;
  group: string;
  search: string;
}

function PickerList({
  items,
  selected,
  onPick,
  groups,
}: {
  items: Item[];
  selected: string;
  onPick: (key: string) => void;
  groups: string[];
}) {
  const [q, setQ] = useState('');
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return needle ? items.filter((i) => i.search.includes(needle)) : items;
  }, [q, items]);

  return (
    <div>
      <div className="sticky top-0 z-10 bg-white px-5 pt-4 pb-3">
        <input
          autoFocus
          className="input"
          placeholder="Search country or currency"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search"
        />
      </div>
      {groups.map((g) => {
        const rows = filtered.filter((i) => i.group === g);
        if (!rows.length) return null;
        return (
          <section key={g} className="pb-2">
            <h3 className="px-5 py-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">{g}</h3>
            <ul>
              {rows.map((i) => (
                <li key={i.key}>
                  <button
                    onClick={() => onPick(i.key)}
                    className={`flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-slate-50 ${
                      i.key === selected ? 'bg-brand-50' : ''
                    }`}
                  >
                    <Flag code={i.flag} size={28} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{i.title}</span>
                      <span className="block truncate text-xs text-slate-500">{i.subtitle}</span>
                    </span>
                    {i.key === selected && (
                      <svg viewBox="0 0 20 20" className="size-5 text-brand-700" fill="currentColor">
                        <path
                          fillRule="evenodd"
                          d="M16.7 5.3a1 1 0 0 1 0 1.4l-8 8a1 1 0 0 1-1.4 0l-4-4a1 1 0 1 1 1.4-1.4L8 12.58l7.3-7.3a1 1 0 0 1 1.4 0Z"
                        />
                      </svg>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {!filtered.length && <p className="px-5 py-8 text-center text-sm text-slate-500">No matches for “{q}”.</p>}
    </div>
  );
}

const REGION_OF_CURRENCY: Record<string, string> = Object.fromEntries(
  COUNTRIES.map((c) => [c.currency, c.region]),
);

function TriggerButton({ flag, label, onClick, ariaLabel }: { flag: string; label: string; onClick: () => void; ariaLabel: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className="flex shrink-0 items-center gap-2 rounded-full bg-slate-100 py-1.5 pr-3 pl-1.5 text-sm font-semibold text-slate-900 hover:bg-slate-200"
    >
      <Flag code={flag} size={26} />
      {label}
      <svg viewBox="0 0 20 20" className="size-4 text-slate-500" fill="currentColor">
        <path d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.06l3.71-3.83a.75.75 0 1 1 1.08 1.04l-4.25 4.39a.75.75 0 0 1-1.08 0L5.21 8.27a.75.75 0 0 1 .02-1.06Z" />
      </svg>
    </button>
  );
}

export function SendCurrencyPicker({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  const [open, setOpen] = useState(false);
  const items: Item[] = SEND_CURRENCIES.map((c) => ({
    key: c.code,
    flag: CURRENCY_FLAG_COUNTRY[c.code],
    title: c.code,
    subtitle: c.name,
    group: REGION_OF_CURRENCY[c.code] ?? 'Other',
    search: `${c.code} ${c.name}`.toLowerCase(),
  }));
  return (
    <>
      <TriggerButton flag={CURRENCY_FLAG_COUNTRY[value]} label={value} onClick={() => setOpen(true)} ariaLabel={`Send currency: ${value}`} />
      <Sheet open={open} onClose={() => setOpen(false)} title="You pay with">
        <PickerList
          items={items}
          groups={REGIONS}
          selected={value}
          onPick={(k) => {
            onChange(k);
            setOpen(false);
          }}
        />
      </Sheet>
    </>
  );
}

export function DestinationPicker({ value, onChange }: { value: string; onChange: (countryCode: string) => void }) {
  const [open, setOpen] = useState(false);
  const country = COUNTRIES.find((c) => c.code === value)!;
  const items: Item[] = COUNTRIES.map((c) => ({
    key: c.code,
    flag: c.code,
    title: c.name,
    subtitle: `${c.currency} · ${CURRENCY_BY_CODE[c.currency].name}`,
    group: c.region,
    search: `${c.name} ${c.currency} ${CURRENCY_BY_CODE[c.currency].name} ${c.code}`.toLowerCase(),
  }));
  return (
    <>
      <TriggerButton flag={country.code} label={country.currency} onClick={() => setOpen(true)} ariaLabel={`Destination: ${country.name}`} />
      <Sheet open={open} onClose={() => setOpen(false)} title="Send to">
        <PickerList
          items={items}
          groups={REGIONS}
          selected={value}
          onPick={(k) => {
            onChange(k);
            setOpen(false);
          }}
        />
      </Sheet>
    </>
  );
}
