/**
 * Adaptive questioning (FR-017, FR-018). Ranks missing high-impact inputs in
 * the canonical order (§3.2): existing vs future → account / existing solar →
 * ownership & permission → cash / reserve → implementation date → operating
 * pattern → target → technical study / quote. No arbitrary confidence score:
 * we report completion and unresolved high-impact evidence instead.
 */
import type { ProjectMode } from '@/contracts/domain';
import { type Answers, type FieldDef, FIELD_DEFS, isAnswered, isApplicable } from './fields';

export interface AdaptiveQuestion {
  key: string;
  label: string;
  reason: string;
  impact: FieldDef['impact'];
  affectedPathways: string[];
  answered: boolean;
  unknown: boolean;
  order: number;
}

const IMPACT_RANK = { HIGH: 0, MEDIUM: 1, LOW: 2 } as const;

export function adaptiveQuestions(mode: ProjectMode, answers: Answers): AdaptiveQuestion[] {
  return FIELD_DEFS.filter((f) => f.questionOrder !== undefined && isApplicable(f, mode, answers))
    .map((f) => ({
      key: f.key,
      label: f.label,
      reason: f.questionReason ?? '',
      impact: f.impact,
      affectedPathways: f.affectedPathways ?? [],
      answered: isAnswered(answers[f.key]) && !answers[f.key]?.unknown,
      unknown: Boolean(answers[f.key]?.unknown),
      order: f.questionOrder as number,
    }))
    .sort((a, b) => a.order - b.order || IMPACT_RANK[a.impact] - IMPACT_RANK[b.impact] || a.key.localeCompare(b.key));
}

/** Open questions only, ranked (unanswered first, then those marked unknown). */
export function openQuestions(mode: ProjectMode, answers: Answers): AdaptiveQuestion[] {
  const qs = adaptiveQuestions(mode, answers).filter((q) => !q.answered);
  return [...qs.filter((q) => !q.unknown), ...qs.filter((q) => q.unknown)];
}

export interface QuestionProgress {
  total: number;
  answered: number;
  unknown: number;
  unresolvedHighImpact: string[];
}

export function questionProgress(mode: ProjectMode, answers: Answers): QuestionProgress {
  const qs = adaptiveQuestions(mode, answers);
  return {
    total: qs.length,
    answered: qs.filter((q) => q.answered).length,
    unknown: qs.filter((q) => q.unknown).length,
    unresolvedHighImpact: qs.filter((q) => !q.answered && q.impact === 'HIGH').map((q) => q.label),
  };
}
