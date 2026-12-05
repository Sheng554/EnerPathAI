import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
const activeDrawers: HTMLDivElement[] = [];
/** Context sheet retains mounted forms; short confirmation dialogs use the shared higher modal layer. */
export function Drawer({
  open,
  onClose,
  title,
  children,
  nested = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  nested?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null),
    previous = useRef<HTMLElement | null>(null),
    close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open) return;
    previous.current = document.activeElement as HTMLElement;
    const current = ref.current;
    if (current) activeDrawers.push(current);
    const focusables = () =>
      Array.from(
        ref.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled),a[href],input:not(:disabled),select,textarea,[tabindex="0"]',
        ) ?? [],
      ).filter((el) => el.getClientRects().length > 0);
    (focusables()[0] ?? ref.current)?.focus();
    const key = (e: KeyboardEvent) => {
      if (activeDrawers.at(-1) !== current) return;
      if (document.querySelector('[role="dialog"]:not([data-p04-drawer])'))
        return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        close.current();
      }
      if (e.key === 'Tab') {
        const f = focusables(),
          first = f[0],
          last = f.at(-1);
        if (!first) {
          e.preventDefault();
          return;
        }
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('keydown', key);
      if (current) {
        const index = activeDrawers.indexOf(current);
        if (index >= 0) activeDrawers.splice(index, 1);
      }
      previous.current?.focus();
    };
  }, [open]);
  return createPortal(
    <div
      hidden={!open}
      className={
        open
          ? `p04-drawer fixed inset-0 ${nested ? 'z-[90]' : 'z-[80]'}`
          : 'p04-drawer hidden'
      }
    >
      <div
        className="absolute inset-0 bg-ink/35"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={ref}
        data-p04-drawer
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="absolute inset-y-0 right-0 flex w-full max-w-xl flex-col border-l border-border bg-surface text-ink shadow-[var(--shadow-pop)]"
      >
        <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button
            type="button"
            aria-label="Close details"
            onClick={onClose}
            className="rounded-md p-2 hover:bg-surface-sunken"
          >
            <X size={18} />
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}
