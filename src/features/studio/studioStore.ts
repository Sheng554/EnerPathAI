/** P03 presentation draft; supported edits use the shared typed P02 engine and memory-only draft contract. */
import { create } from 'zustand';
import type { ConsentState, Ownership, ScenarioResult } from '@/contracts/domain';
import type { SceneModel } from '@/features/gis/buildingModel';
import { services } from '@/services';
import { GOLDEN_INPUT_HASH, type ScenarioDraftInput, type ScenarioEvaluationBundle } from '@/services/contracts/ServiceAdapter';
import { applyAssessmentDraft } from '@/services/p02/assessmentMapping';
import { useAssessment } from '@/stores/assessment';
import { useProjects } from '@/stores/projects';
import { clearScenarioDraft, readScenarioDraft, saveScenarioDraft } from '@/stores/p02Drafts';
import { evaluateSharedScenario, hashScenarioInputs } from '@/stores/p02Evaluation';
import { currentResetGeneration, registerReset } from '@/stores/reset';
import { canonicalLayout, checkLayout, sameLayout, panelCentre, capacityKwp, type ArrayLayout } from './layout';

export type PathwayKind = 'BASELINE' | 'ROOFTOP_OWNED' | 'ROOFTOP_PPA' | 'PROCUREMENT';

export interface StudioPathway {
  id: string;
  kind: PathwayKind;
  label: string;
  /** Canonical panel count for this pathway's fixture scenario. */
  canonicalPanels: number;
}

/**
 * FR-059 ownership what-if. RECORDED uses the project's recorded ownership and
 * consent. The rented modes are Studio-only hypotheticals: they change the
 * evaluated input but never the saved draft or the actual consent record (FR-045).
 */
export type TenureMode = 'RECORDED' | 'RENTED_NO_CONSENT' | 'RENTED_SIMULATED_CONSENT';

/** Apply a tenure what-if to a copy of the scenario input. Returns the input unchanged for RECORDED. */
export function applyTenure(input: ScenarioDraftInput, tenure: TenureMode): ScenarioDraftInput {
  if (tenure === 'RECORDED') return input;
  const next = structuredClone(input);
  next.policyInput.ownership = 'RENTED';
  // "No consent" = not yet given (PENDING), which screens as conditional, not as a universal exclusion.
  next.policyInput.consent = tenure === 'RENTED_SIMULATED_CONSENT' ? 'GRANTED' : 'PENDING';
  // A simulated grant is never verified property-rights evidence.
  next.policyInput.propertyRightsVerified = false;
  next.inputLimitations = [...(next.inputLimitations ?? []), tenure === 'RENTED_SIMULATED_CONSENT'
    ? 'Hypothetical: rented site with simulated owner consent. The actual consent record is unchanged.'
    : 'Hypothetical: rented site without owner consent.'];
  return next;
}

export type EvalStatus = 'idle' | 'pending' | 'computed' | 'fixture' | 'unsupported' | 'error';

export interface EvalState {
  status: EvalStatus;
  /** Revision this state belongs to. */
  revision: number;
  result: ScenarioResult | null;
  note: string;
  /** Full typed evaluation (policy traces, finance, blockers) when the engine computed one. */
  bundle?: ScenarioEvaluationBundle;
  /** Tenure what-if this evaluation was run under. */
  tenure?: TenureMode;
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
  tenure: TenureMode;
  /** Ownership and consent as recorded on the project, before any what-if. */
  recorded: { ownership: Ownership; consent: ConsentState } | null;
  setTenure: (t: TenureMode) => void;
  init: (projectId: string, model: SceneModel, moduleW: number) => void;
  selectPathway: (p: StudioPathway | null) => void;
  setDragPreview: (l: ArrayLayout | null) => void;
  /** Commit a layout edit if valid. Returns false and keeps the last valid layout otherwise. */
  commitLayout: (l: ArrayLayout, reason?: string) => boolean;
  select: (s: 'array' | null) => void;
  resetDraft: () => void;
  evaluate: () => Promise<void>;
}

let evaluationSequence = 0;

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
  tenure: 'RECORDED',
  recorded: null,

  setTenure: (tenure) => {
    if (get().tenure === tenure) return;
    set((s) => ({ tenure, revision: s.revision + 1 }));
    void get().evaluate();
  },

  init: (projectId, model, moduleW) => {
    if (get().projectId === projectId && get().model) { get().selectPathway(get().pathway); return; }
    set({ projectId, model, moduleW, pathway: null, layout: null, revision: 1, evaluation: idleEval, selected: null, dragPreview: null, rejection: null, tenure: 'RECORDED', recorded: null });
    void get().evaluate();
  },

  selectPathway: (p) => {
    const { model } = get();
    if (!model) return;
    if (get().projectId) useProjects.getState().selectScenario(get().projectId!, scenarioIdFor(p));
    const saved = get().projectId && p ? readScenarioDraft(get().projectId!, p.id)?.input : undefined;
    const count = saved?.financeInput.energy.generation.capacityKwp;
    const panels = typeof count === 'number' ? Math.round(count * 1000 / get().moduleW) : p?.canonicalPanels;
    const layout = p && (p.kind === 'ROOFTOP_OWNED' || p.kind === 'ROOFTOP_PPA') ? canonicalLayout(model, panels) : null;
    const first = saved?.layoutDraft?.panels[0];
    if (layout && first) { layout.originX = first.x - model.pitchX / 2; layout.originZ = first.z - model.pitchZ / 2; }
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
    const { pathway, projectId } = get();
    if (projectId) clearScenarioDraft(projectId, scenarioIdFor(pathway));
    set({ tenure: 'RECORDED' });
    get().selectPathway(pathway);
  },

  evaluate: async () => {
    const s = get();
    if (!s.projectId || !s.model) return;
    const requestId = ++evaluationSequence;
    const generation = currentResetGeneration();
    const scenarioId = scenarioIdFor(s.pathway);
    const tenure = s.tenure;
    let revision = s.revision;
    const current = () => requestId === evaluationSequence && generation === currentResetGeneration() && get().projectId === s.projectId && get().revision === revision && scenarioIdFor(get().pathway) === scenarioId;
    set({ evaluation: { status: 'pending', revision, result: null, note: '' } });
    try {
      const base = await services.getScenarioDraft(s.projectId, scenarioId);
      const assessment = useAssessment.getState().drafts[s.projectId];
      const futureCases = await services.getFutureDemandCases(s.projectId);
      if (!current()) return;
      const shared = readScenarioDraft(s.projectId, scenarioId);
      const mapped = base && assessment ? applyAssessmentDraft(base, assessment, futureCases) : base;
      const input = shared?.input ?? mapped;
      const assessmentEdited = !!assessment && (Object.values(assessment.answers).some(a => a.origin === 'USER' || a.original) || assessment.tasks.some(t => t.override));
      if (input) set({ recorded: { ownership: input.policyInput.ownership, consent: input.policyInput.consent } });
      // `edited` drafts are saved for other screens; a tenure what-if is evaluated but never saved.
      const edited = !isGoldenDraft(s) || !!shared || assessmentEdited;
      const computed = edited || tenure !== 'RECORDED';
      if (edited && input && s.layout) {
        const capacity = capacityKwp(s.layout.panelCount, s.moduleW);
        const old = input.financeInput.energy.generation.capacityKwp ?? 0;
        const ratio = old > 0 ? (input.financeInput.energy.inverterCapacityKwac ?? old * 0.9) / old : 0.9;
        input.financeInput.energy.generation.capacityKwp = capacity;
        input.financeInput.energy.inverterCapacityKwac = capacity * ratio;
        input.policyInput.acCapacityKw = capacity * ratio;
        if (old !== capacity) input.financeInput.systemCapexRm = undefined;
        input.layoutDraft = { geometryId: s.model.geometryId, moduleW: s.moduleW, panels: Array.from({ length: s.layout.panelCount }, (_, index) => {
          const [x, y, z] = panelCentre(s.model!, s.layout!, index);
          return { id: `PV-STUDIO-${index + 1}`, x, y, z };
        }) };
      }
      if (edited && input) {
        const record = saveScenarioDraft(s.projectId, scenarioId, input, revision);
        revision = record.revision;
        set({ revision, evaluation: { status: 'pending', revision, result: null, note: '' } });
      }
      const evalInput = computed && input ? applyTenure(input, tenure) : undefined;
      const res = await evaluateSharedScenario({ projectId: s.projectId, scenarioId, revision,
        inputHash: evalInput ? hashScenarioInputs(evalInput) : GOLDEN_INPUT_HASH,
        scenarioInput: evalInput,
      });
      if (!current()) return;
      if (!res) throw new Error('Evaluation could not be accepted. Retry the current draft.');
      set({ evaluation: { status: res.source === 'COMPUTED' ? 'computed' : res.source === 'FIXTURE' ? 'fixture' : 'unsupported', revision, result: res.result, note: res.note, bundle: res.evaluation, tenure } });
    } catch (e) {
      if (!current()) return;
      set({ evaluation: { status: 'error', revision, result: null, note: e instanceof Error ? e.message : 'Evaluation failed.' } });
    }
  },
}));


registerReset('studio', () =>
  useStudio.setState({ projectId: null, model: null, pathway: null, layout: null, revision: 0, evaluation: idleEval, selected: null, dragPreview: null, rejection: null, tenure: 'RECORDED', recorded: null }),
);
