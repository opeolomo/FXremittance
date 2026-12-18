import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { CloseIcon } from './icons';

/** Bottom sheet on mobile, centered dialog on larger screens. */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal aria-label={title}>
      <button aria-label="Close" className="absolute inset-0 animate-fade bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative flex max-h-[88dvh] w-full animate-rise flex-col overflow-hidden rounded-t-[28px] bg-surface shadow-2xl ring-1 ring-line sm:max-w-md sm:rounded-3xl">
        <span aria-hidden className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-line-strong sm:hidden" />
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="text-base font-bold">{title}</h2>
          <button onClick={onClose} className="icon-btn -mr-2" aria-label="Close">
            <CloseIcon className="size-5" />
          </button>
        </div>
        <div className="pb-safe overflow-y-auto">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
