/**
 * Energy Studio draft store (P03). One draft per open project.
 *
 * Contract (FR-061/062, §3.5): every committed edit increments `revision`
 * and requests evaluation. A response is applied only if its revision equals
 * the current revision, so a slow earlier response can never overwrite a
 * newer draft. Edited drafts are evaluated with a non-golden input hash; the
 * mock adapter answers UNSUPPORTED until P02's engine lands, and the UI must
 * then show "Unsupported / awaiting evaluation", never the old KPI values.
 */
import { create } from 'zustand';
import type { ScenarioResult } from '@/contracts/domain';
import type { SceneModel } from '@/features/gis/buildingModel';
import { services } from '@/services';
import { GOLDEN_INPUT_HASH } from '@/services/contracts/ServiceAdapter';
import { registerReset } from '@/stores/reset';
import { canonicalLayout, checkLayout, sameLayout, type ArrayLayout } from './layout';

export type PathwayKind = 'BASELINE' | 'ROOFTOP_OWNED' | 'ROOFTOP_PPA' | 'PROCUREMENT';

export interface StudioPathway {
  id: string;
  kind: PathwayKind;
  label: string;
  /** Canonical panel count for this pathway's fixture scenario. */
  canonicalPanels: number;
}

export type EvalStatus = 'idle' | 'pending' | 'fixture' | 'unsupported' | 'error';

export interface EvalState {
  status: EvalStatus;
  /** Revision this state belongs to. */
  revision: number;
  result: ScenarioResult | null;
  note: string;
}

interface StudioState {
  projectId: string | null;
  model: SceneModel | null;
  moduleW: number;
  pathway: StudioPathway | null;
  layout: ArrayLayout | null;
  revision: number;
  evaluation: EvalState;
  selected: 'array' | null;
  /** Layout being dragged (preview only, not committed). */
  dragPreview: ArrayLayout | null;
  /** Last rejected edit, for user feedback. */
  rejection: string | null;
  init: (projectId: string, model: SceneModel, moduleW: number) => void;
  selectPathway: (p: StudioPathway | null) => void;
  setDragPreview: (l: ArrayLayout | null) => void;
  /** Commit a layout edit if valid. Returns false and keeps the last valid layout otherwise. */
  commitLayout: (l: ArrayLayout, reason?: string) => boolean;
  select: (s: 'array' | null) => void;
  resetDraft: () => void;
  evaluate: () => Promise<void>;
}

const idleEval: EvalState = { status: 'idle', revision: 0, result: null, note: '' };

export function isGoldenDraft(s: Pick<StudioState, 'pathway' | 'layout' | 'model'>): boolean {
  if (!s.model) return false;
  if (!s.pathway || s.pathway.kind === 'BASELINE' || s.pathway.kind === 'PROCUREMENT') return s.layout === null;
  return !!s.layout && sameLayout(s.layout, canonicalLayout(s.model, s.pathway.canonicalPanels));
}

export function scenarioIdFor(p: StudioPathway | null): string {
  return p?.id ?? 'P-BASE';
}

export const useStudio = create<StudioState>((set, get) => ({
  projectId: null,
  model: null,
  moduleW: 500,
  pathway: null,
  layout: null,
  revision: 0,
  evaluation: idleEval,
  selected: null,
  dragPreview: null,
  rejection: null,

  init: (projectId, model, moduleW) => {
    if (get().projectId === projectId && get().model) return;
    set({ projectId, model, moduleW, pathway: null, layout: null, revision: 1, evaluation: idleEval, selected: null, dragPreview: null, rejection: null });
    void get().evaluate();
  },

  selectPathway: (p) => {
    const { model } = get();
    if (!model) return;
    const layout = p && (p.kind === 'ROOFTOP_OWNED' || p.kind === 'ROOFTOP_PPA') ? canonicalLayout(model, p.canonicalPanels) : null;
    set((s) => ({ pathway: p, layout, revision: s.revision + 1, selected: layout ? 'array' : null, dragPreview: null, rejection: null }));
    void get().evaluate();
  },

  setDragPreview: (l) => set({ dragPreview: l }),

  commitLayout: (l, reason) => {
    const { model, layout } = get();
    if (!model) return false;
    const check = checkLayout(model, l);
    if (!check.valid) {
      set({ dragPreview: null, rejection: reason ?? 'Placement rejected: part of the array is outside the usable roof or over an obstacle. The last valid layout was kept.' });
      return false;
    }
    if (layout && sameLayout(layout, l)) {
      set({ dragPreview: null });
      return true;
    }
    set((s) => ({ layout: l, revision: s.revision + 1, dragPreview: null, rejection: null }));
    void get().evaluate();
    return true;
  },

  select: (selected) => set({ selected }),

  resetDraft: () => {
    const { pathway } = get();
    get().selectPathway(pathway);
  },

  evaluate: async () => {
    const s = get();
    if (!s.projectId) return;
    const revision = s.revision;
    const golden = isGoldenDraft(s);
    set({ evaluation: { status: 'pending', revision, result: null, note: '' } });
    try {
      const res = await services.evaluateScenario({
        projectId: s.projectId,
        scenarioId: scenarioIdFor(s.pathway),
        revision,
        inputHash: golden ? GOLDEN_INPUT_HASH : `draft:${scenarioIdFor(s.pathway)}:r${revision}`,
      });
      if (res.revision !== get().revision) return; // stale response: a newer draft exists
      set({
        evaluation: {
          status: res.source === 'UNSUPPORTED' ? 'unsupported' : 'fixture',
          revision: res.revision,
          result: res.source === 'UNSUPPORTED' ? null : res.result,
          note: res.note,
        },
      });
    } catch (e) {
      if (revision !== get().revision) return;
      set({ evaluation: { status: 'error', revision, result: null, note: e instanceof Error ? e.message : 'Evaluation failed.' } });
    }
  },
}));


registerReset('studio', () =>
  useStudio.setState({ projectId: null, model: null, pathway: null, layout: null, revision: 0, evaluation: idleEval, selected: null, dragPreview: null, rejection: null }),
);
