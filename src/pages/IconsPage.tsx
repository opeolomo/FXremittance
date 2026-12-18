import { useState } from 'react';
import { PageHeader } from '../components/EmptyState';
import { ICON_SET } from '../components/icons';

/** Reference sheet for the FXRemit icon set (not linked from the navigation). */
export function IconsPage() {
  const [on, setOn] = useState(false);
  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
      <PageHeader
        title="Icon set"
        subtitle="24px grid · 1.75px rounded strokes · duo-tone layer that lights up in brand colour when active."
        action={
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" className="size-4 accent-brand" checked={on} onChange={(e) => setOn(e.target.checked)} />
            Show active state
          </label>
        }
      />
      <div className="space-y-8">
        {Object.entries(ICON_SET).map(([group, icons]) => (
          <section key={group}>
            <h2 className="eyebrow mb-3 px-1">{group}</h2>
            <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {Object.entries(icons).map(([name, Icon]) => (
                <li key={name} className={`card flex flex-col items-center gap-3 p-5 ${on ? 'text-ink' : 'text-fg'}`}>
                  <Icon className="size-8" on={on} />
                  <span className="text-xs font-medium text-muted">{name}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
