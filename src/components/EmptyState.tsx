import type { ReactNode } from 'react';
import type { IconProps } from './icons';

/** Friendly placeholder for empty lists, built around one of the app's icons. */
export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
}: {
  icon: (p: IconProps) => React.JSX.Element;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="card flex flex-col items-center px-6 py-12 text-center">
      <span className="relative mb-5 flex size-16 items-center justify-center rounded-3xl bg-tint text-ink">
        <span aria-hidden className="absolute inset-0 scale-125 rounded-[2rem] bg-tint opacity-60" />
        <Icon className="relative size-8" on />
      </span>
      <p className="text-base font-bold">{title}</p>
      <p className="mt-1 max-w-xs text-sm text-muted">{body}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

/** Placeholder rows while a list loads. */
export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <ul className="space-y-2" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="card flex items-center gap-3 p-4">
          <span className="skeleton size-11 rounded-full" />
          <span className="flex-1 space-y-2">
            <span className="skeleton block h-3.5 w-2/5" />
            <span className="skeleton block h-3 w-3/5" />
          </span>
          <span className="skeleton h-6 w-20 rounded-full" />
        </li>
      ))}
    </ul>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 sm:mb-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1.5 text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
