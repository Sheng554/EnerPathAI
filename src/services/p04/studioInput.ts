import type { StudioSnapshot } from '@/features/studio/snapshots';
import type { P04Input } from './contracts';
import type { Snapshot } from './canonical';
import { validateP04Input } from './inputs';

/** P03 saves and P02 evaluates; this boundary maps their records, never recalculates. */
export function inputFromStudioSnapshot(studio: StudioSnapshot, context: Omit<P04Input, 'saved'> & { input: Snapshot['input'] }): P04Input {
  if (studio.projectId !== context.project.id || studio.scenarioId !== context.input.scenarioId || studio.revision !== context.input.revision
    || studio.result.projectId !== studio.projectId || studio.result.scenarioId !== studio.scenarioId || studio.result.revision !== studio.revision
    || studio.calculationVersion !== studio.result.calculationVersion
    || (studio.tariffVersionId ?? undefined) !== context.input.tariffVersionId
    || (studio.horizonYears ?? undefined) !== context.input.horizonYears
    || JSON.stringify([...studio.policyVersionIds].sort()) !== JSON.stringify([...context.input.policyVersionIds].sort())) throw new Error('Studio snapshot and evaluated input must identify the same saved revision.');
  const { input, ...rest } = context;
  const result: P04Input = { ...rest, saved: { id: studio.id, name: studio.name, createdAt: studio.createdAt, status: 'SAVED', input: structuredClone(input), result: structuredClone(studio.result) } };
  validateP04Input(result);
  return result;
}
