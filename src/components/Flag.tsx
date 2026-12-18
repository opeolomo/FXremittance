import { useState } from 'react';
import { flagEmoji } from '../data/countries';

/** Renders a flag image, falling back to the emoji flag if the CDN is unreachable. */
export function Flag({ code, size = 24, className = '' }: { code: string; size?: number; className?: string }) {
  const [failed, setFailed] = useState(false);
  const style = { width: size, height: size };
  if (failed) {
    return (
      <span
        aria-hidden
        className={`inline-flex shrink-0 items-center justify-center rounded-full bg-subtle leading-none ${className}`}
        style={{ ...style, fontSize: size * 0.7 }}
      >
        {flagEmoji(code)}
      </span>
    );
  }
  return (
    <img
      src={`https://flagcdn.com/${code.toLowerCase()}.svg`}
      alt=""
      aria-hidden
      loading="lazy"
      onError={() => setFailed(true)}
      className={`shrink-0 rounded-full object-cover ring-1 ring-black/5 dark:ring-white/10 ${className}`}
      style={style}
    />
  );
}
