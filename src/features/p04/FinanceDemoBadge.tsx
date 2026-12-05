import { FlaskConical } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { useT } from '@/i18n';

/** Native disclosure supports mouse, keyboard and touch without another modal. */
export function FinanceDemoBadge() {
  const t = useT();
  return (
    <details
      className="no-print shrink-0 text-left"
      onKeyDown={(event) => {
        if (event.key === 'Escape') event.currentTarget.open = false;
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          event.currentTarget.open = false;
      }}
    >
      <summary
        aria-label="Demo mode — view simulation disclaimer"
        className="cursor-pointer list-none rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-strong [&::-webkit-details-marker]:hidden"
      >
        <Badge
          tone="accent"
          icon={<FlaskConical size={12} aria-hidden="true" />}
        >
          Demo mode
        </Badge>
      </summary>
      <div
        role="note"
        aria-label="Prototype disclaimer"
        className="absolute left-0 top-full z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-md border border-border bg-surface p-3 text-xs font-normal leading-relaxed text-muted shadow-[var(--shadow-pop)]"
      >
        {t('demo.banner')}
      </div>
    </details>
  );
}
