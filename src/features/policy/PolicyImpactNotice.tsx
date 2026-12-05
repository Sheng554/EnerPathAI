import { Button } from '@/components/ui/Button';
import { SimulationBanner } from '@/components/evidence/SimulationBanner';
import type { PolicyDraft } from '@/domain/policy/versions';

export function PolicyImpactNotice({ updates, onReevaluate }: { updates: PolicyDraft[]; onReevaluate: () => void }) {
  if (!updates.length) return null;
  return <SimulationBanner kind="warning"><div className="flex flex-wrap items-center justify-between gap-3"><div><strong>Policy version review required</strong><p className="mt-1">This scenario references superseded demo policy versions: {updates.map(draft => `${draft.baseVersionId} → ${draft.version.id}`).join('; ')}. Current results retain their original assumptions. Reevaluate a draft to review impact; saved and installed snapshots remain unchanged.</p></div><Button size="sm" onClick={onReevaluate}>Reevaluate with published versions</Button></div></SimulationBanner>;
}
