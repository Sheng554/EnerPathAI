import { Button, ButtonLink } from '@/components/ui/Button';
import type { Workspace } from './ui';
import { downloadJson } from './RfqInspection';
export function IntegrationRequests({ w }: { w: Workspace }) {
  const requests = w.o.integrationRequests ?? [];
  if (!requests.length) return null;
  return <details className="rounded-lg border border-border bg-surface p-4"><summary className="cursor-pointer text-sm font-medium">Evaluation requests ({requests.length})</summary><ul className="mt-3 divide-y divide-border">{requests.map((request) => <li key={request.id} className="py-3 text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><span>{({ QUOTE_EVALUATION: 'Quotation evaluation', FINANCING_TERMS: 'Financing terms', ALTERNATIVE_PATHWAY: 'Alternative pathway', EXPANSION_REVISION: 'Expansion revision', STAKEHOLDER_SHARING: 'Stakeholder sharing' })[request.detail.kind]}</span><span className="text-xs text-muted">{({ PENDING_EXTERNAL: 'Awaiting evaluation', EVALUATED: 'Saved evaluation received', UNSUPPORTED: 'Evaluation unavailable', STALE: 'Changed evidence · new request required' })[request.status]}</span></div><div className="mt-2 flex flex-wrap gap-2"><Button size="sm" onClick={() => downloadJson(`EnerPath-${request.id}.json`, request)}>Export request</Button>{request.resultSnapshotId && <ButtonLink size="sm" to={`${w.base}/adoption?snapshot=${request.resultSnapshotId}`}>View new scenario</ButtonLink>}</div></li>)}</ul></details>;
}
