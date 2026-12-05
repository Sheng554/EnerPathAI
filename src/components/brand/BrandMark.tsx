import { useT } from '@/i18n';
import { cn } from '../ui/cn';
import logoUrl from '@/assets/brand/enerpath-logo.webp';

/**
 * Logo artwork sits inside a wide transparent canvas (1536×1024). Show only
 * the square around the mark (716 px at 413,150) so it fills its box.
 */
const CROP = { size: 716, x: 413, y: 150, w: 1536, h: 1024 };

export function LogoMark({ className }: { className?: string }) {
  return (
    <span className={cn('relative block shrink-0 overflow-hidden', className)} aria-hidden="true">
      <img
        src={logoUrl}
        alt=""
        draggable={false}
        className="absolute max-w-none select-none"
        style={{
          width: `${(CROP.w / CROP.size) * 100}%`,
          left: `${(-CROP.x / CROP.size) * 100}%`,
          top: `${(-CROP.y / CROP.size) * 100}%`,
        }}
      />
    </span>
  );
}

/** Single brand lock-up used by landing, demo launcher and the app shell. */
export function BrandMark({ compact = false, className }: { compact?: boolean; className?: string }) {
  const t = useT();
  return (
    <span className={cn('flex items-center gap-2.5', className)}>
      <LogoMark className={compact ? 'h-9 w-9' : 'h-11 w-11'} />
      {!compact && (
        <span className="leading-tight">
          <span className="block text-[15px] font-semibold tracking-tight text-ink">{t('app.name')}</span>
          <span className="block text-[11px] text-muted">{t('app.tagline')}</span>
        </span>
      )}
    </span>
  );
}
