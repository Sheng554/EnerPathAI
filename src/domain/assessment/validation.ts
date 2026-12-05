/**
 * Conditional step validation (FR-010) and numeric range checks (NFR-015).
 * A required field is satisfied by a value OR an explicit "unknown" choice
 * when the field allows it (FR-018) — the engine then keeps conditional
 * pathways instead of fabricating a value.
 */
import type { ProjectMode } from '@/contracts/domain';
import { type Answers, type StepId, FIELD_DEFS, fieldsForStep, isAnswered, isApplicable } from './fields';

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export interface StepContext {
  mode: ProjectMode;
  answers: Answers;
  /** Documents step: does the project have a confirmed bill extraction? */
  billConfirmed: boolean;
  /** Documents step: user chose Quick Scan (estimates without bill). */
  quickScan: boolean;
}

export function validateField(key: string, ctx: StepContext): string | null {
  const def = FIELD_DEFS.find((f) => f.key === key);
  if (!def || !isApplicable(def, ctx.mode, ctx.answers)) return null;
  const a = ctx.answers[key];
  if (def.requiredFor.includes(ctx.mode) && !isAnswered(a)) {
    return def.allowUnknown ? 'Required — enter a value or mark as unknown.' : 'Required.';
  }
  if (a && !a.unknown && a.value !== null && a.value !== '') {
    if (def.kind === 'number') {
      const n = typeof a.value === 'number' ? a.value : Number(a.value);
      if (!Number.isFinite(n)) return 'Enter a number.';
      if (def.min !== undefined && n < def.min) return `Must be at least ${def.min}${def.unit ? ` ${def.unit}` : ''}.`;
      if (def.max !== undefined && n > def.max) return `Must be at most ${def.max}${def.unit ? ` ${def.unit}` : ''}.`;
    }
    if (def.kind === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(String(a.value))) return 'Use YYYY-MM-DD.';
    if (def.kind === 'select' && def.options && !def.options.some((o) => o.value === a.value)) return 'Choose an option.';
  }
  return null;
}

export function validateStep(step: StepId, ctx: StepContext): ValidationResult {
  const errors: Record<string, string> = {};
  for (const def of fieldsForStep(step, ctx.mode, ctx.answers)) {
    const err = validateField(def.key, ctx);
    if (err) errors[def.key] = err;
  }
  // Cross-field: reserve cannot exceed cash when both known.
  if (step === 'finance') {
    const cash = ctx.answers.availableCashRm;
    const reserve = ctx.answers.reserveRm;
    if (cash && reserve && !cash.unknown && !reserve.unknown && typeof cash.value === 'number' && typeof reserve.value === 'number' && reserve.value > cash.value) {
      errors.reserveRm = 'Reserve exceeds available cash — deployable capital will be RM0. Confirm or adjust.';
    }
  }
  // Existing Business needs a confirmed bill OR an explicit Quick Scan choice.
  // Future Development never requires a bill (FR-002, TC-01).
  if (step === 'documents' && ctx.mode === 'EXISTING' && !ctx.billConfirmed && !ctx.quickScan) {
    errors.documents = 'Confirm a bill extraction, enter values manually, or continue as Quick Scan with estimates.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

/** Steps that must be valid before `step` can be completed. */
export function firstInvalidStep(steps: StepId[], ctx: StepContext): StepId | null {
  for (const s of steps) if (!validateStep(s, ctx).valid) return s;
  return null;
}
