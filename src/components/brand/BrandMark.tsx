import { Leaf } from 'lucide-react';
import { useT } from '@/i18n';
import { cn } from '../ui/cn';

/** Single brand lock-up used by landing, demo launcher and the app shell. */
export function BrandMark({ compact = false, className }: { compact?: boolean; className?: string }) {
  const t = useT();
  return (
    <span className={cn('flex items-center gap-2.5', className)}>
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] bg-ink text-accent">
        <Leaf size={17} strokeWidth={2.4} aria-hidden="true" />
      </span>
      {!compact && (
        <span className="leading-tight">
          <span className="block text-[15px] font-semibold tracking-tight text-ink">{t('app.name')}</span>
          <span className="block text-[11px] text-muted">{t('app.tagline')}</span>
        </span>
      )}
    </span>
  );
}
