/**
 * One assessment field with provenance (FR-014/015/020): input by kind,
 * explicit "I don't know", evidence badge, and original-value disclosure.
 */
import { useEffect, useState } from 'react';
import { CircleHelp } from 'lucide-react';
import type { Answer, AnswerValue, FieldDef } from '@/domain/assessment/fields';
import { useT } from '@/i18n';
import { EvidenceBadge } from '@/components/evidence/EvidenceBadge';
import { inputClass } from '@/components/ui/Field';
import { cn } from '@/components/ui/cn';

export function answerEvidence(a: Answer) {
  return {
    quality: a.quality,
    origin: a.origin,
    sourceLabel: a.sourceLabel,
    sourceUrl: a.sourceUrl,
    date: a.updatedAt,
    original: a.original ? { value: a.original.value, sourceLabel: a.original.sourceLabel } : null,
  };
}

export function FieldInput({
  def,
  answer,
  error,
  required,
  onChange,
  onUnknown,
}: {
  def: FieldDef;
  answer: Answer | undefined;
  error?: string;
  required?: boolean;
  onChange: (v: AnswerValue) => void;
  onUnknown: () => void;
}) {
  const t = useT();
  const id = `f-${def.key}`;
  const raw = answer && !answer.unknown && answer.value !== null ? String(answer.value) : '';
  const [text, setText] = useState(raw);
  useEffect(() => setText(raw), [raw]);

  const commit = (v: string) => {
    if (def.kind === 'number') {
      if (v.trim() === '') return onChange(null);
      const n = Number(v.replace(/,/g, ''));
      onChange(Number.isFinite(n) ? n : null);
    } else onChange(v === '' ? null : v);
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-[13px] font-medium text-ink">
          {def.label}
          {def.unit && <span className="ml-1 text-subtle">({def.unit})</span>}
          {required && <span className="ml-0.5 text-danger" aria-hidden="true">*</span>}
        </label>
        {answer && (answer.value !== null || answer.unknown) && <EvidenceBadge compact evidence={answerEvidence(answer)} />}
      </div>
      <div className="flex gap-2">
        {def.kind === 'select' ? (
          <select
            id={id}
            className={cn(inputClass, 'flex-1', error && 'border-danger')}
            value={answer?.unknown ? '' : raw}
            aria-invalid={!!error}
            aria-describedby={error ? `${id}-err` : undefined}
            onChange={(e) => commit(e.target.value)}
          >
            <option value="">{answer?.unknown ? t('common.unknown') : 'Select…'}</option>
            {def.options?.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        ) : (
          <input
            id={id}
            type={def.kind === 'date' ? 'date' : 'text'}
            inputMode={def.kind === 'number' ? 'decimal' : undefined}
            className={cn(inputClass, 'flex-1', error && 'border-danger')}
            value={text}
            placeholder={answer?.unknown ? t('common.unknown') : undefined}
            aria-invalid={!!error}
            aria-describedby={error ? `${id}-err` : undefined}
            onChange={(e) => {
              setText(e.target.value);
              if (def.kind === 'date') commit(e.target.value);
            }}
            onBlur={(e) => def.kind !== 'date' && e.target.value !== raw && commit(e.target.value)}
          />
        )}
        {def.allowUnknown && (
          <button
            type="button"
            onClick={onUnknown}
            aria-pressed={!!answer?.unknown}
            className={cn(
              'inline-flex h-10 shrink-0 items-center gap-1 rounded-[10px] border px-2.5 text-xs font-medium',
              answer?.unknown ? 'border-warning bg-warning-soft text-warning' : 'border-border text-muted hover:bg-surface-sunken',
            )}
          >
            <CircleHelp size={13} /> {t('common.markUnknown')}
          </button>
        )}
      </div>
      {error && (
        <p id={`${id}-err`} role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
      {answer?.original && (
        <p className="text-[11px] text-subtle">
          Original: {answer.original.value === null ? t('common.unknown') : String(answer.original.value)} · {answer.original.sourceLabel}
        </p>
      )}
      {def.help && <p className="text-[11px] text-subtle">{def.help}</p>}
    </div>
  );
}
