import { useSyncExternalStore } from 'react';
import { ArrowRight, Building2, ClipboardCheck, FileCheck2, FileText, Inbox, Landmark, Send, ShieldCheck } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import type { Role } from '@/contracts/domain';
import { homeForRole } from '@/app/navigation';
import { useSession } from '@/stores/session';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { ButtonLink } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { demoGrants, sharedProposal, useShares, workflowGrants, type Recipient } from '@/services/p04/shares';
import { useJourneys } from '@/services/p04/journeys';
import { inputVersion, subscribeInputs } from '@/services/p04/inputs';
import { useWorkflow } from './workflow';
import { FinanceDemoBadge } from './FinanceDemoBadge';
import { businessStatus, scenarioName } from './presentation';

const workspaces = {
  LANDLORD: { title: 'Property consent', icon: Building2, request: 'Consent requests', action: 'Review consent', scope: ['Roof access & permitted use', 'Lease and solar agreement terms', 'Insurance & reinstatement'], steps: ['Receive property proposal', 'Review rights and responsibilities', 'Approve, decline or request changes'] },
  PROVIDER: { title: 'Supplier workspace', icon: FileText, request: 'Quotation requests', action: 'Prepare quotation', scope: ['Equipment & installation scope', 'Maintenance and warranty', 'Pricing & commercial terms'], steps: ['Receive a scoped RFQ', 'Prepare technical and commercial terms', 'Submit quotation or request information'] },
  FINANCE: { title: 'Finance partner', icon: Landmark, request: 'Financing applications', action: 'Review application', scope: ['Requested funding & debt service', 'Indicative amount, tenure and rate', 'Conditions & document requests'], steps: ['Receive submitted application', 'Start lender review', 'Provide indicative terms or request documents'] },
  APPROVER: { title: 'Approval inbox', icon: ShieldCheck, request: 'Internal reviews', action: 'Review decision', scope: ['Saved scenario & investment case', 'Technical and policy blockers', 'Exact-version approval decision'], steps: ['Receive an internal review request', 'Review the saved scenario', 'Approve, decline or request changes'] },
} satisfies Record<Recipient, { title: string; icon: typeof Building2; request: string; action: string; scope: string[]; steps: string[] }>;

function isRecipient(role: Role): role is Recipient { return role in workspaces; }

export default function StakeholderWorkspace() {
  const role = useSession((state) => state.role);
  const proposals = useJourneys((state) => state.proposals);
  const rfqs = useJourneys((state) => state.rfqs);
  const responses = useShares((state) => state.responses);
  const revoked = useShares((state) => state.revoked);
  useWorkflow((state) => state.overlays);
  useSyncExternalStore(subscribeInputs, inputVersion, inputVersion);
  if (!isRecipient(role)) return <Navigate to={homeForRole(role)} replace />;
  const config = workspaces[role], Icon = config.icon;
  const ids = new Set([
    ...Object.entries(demoGrants).filter(([, grant]) => grant.role === role).map(([id]) => id),
    ...(role === 'LANDLORD' ? proposals.filter((record) => record.status !== 'DRAFT').map((record) => record.shareId) : []),
    ...(role === 'PROVIDER' ? rfqs.map((record) => record.shareId) : []),
    ...workflowGrants().filter((grant) => grant.role === role).map((grant) => grant.id),
  ]);
  const records = [...ids].map((id) => {
    const example = !!demoGrants[id];
    try { return { id, example, dto: sharedProposal(id, role), response: responses[id] }; }
    catch { return { id, example, dto: null, response: responses[id] }; }
  }).sort((a, b) => Number(a.example) - Number(b.example));
  const actual = records.filter((record) => !record.example);
  const pending = actual.filter((record) => record.dto?.actionable && !record.response && !revoked.includes(record.id));
  const completed = actual.filter((record) => record.response);
  return <div className="space-y-5">
    <header className="flex flex-wrap items-center gap-3">
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-accent-soft text-accent-strong"><Icon size={23} aria-hidden="true" /></span>
      <h1 className="text-2xl font-semibold tracking-tight">{config.title}</h1><FinanceDemoBadge />
    </header>
    <div className="grid grid-cols-3 gap-3">
      {[{ label: config.request, value: actual.length, icon: Inbox }, { label: 'Action required', value: pending.length, icon: ClipboardCheck }, { label: 'Responded', value: completed.length, icon: FileCheck2 }].map((metric) => <Card key={metric.label}><CardBody className="px-3 py-3 sm:px-5"><metric.icon size={17} className="mb-2 text-accent-strong" aria-hidden="true" /><p className="text-2xl font-semibold">{metric.value}</p><p className="mt-1 text-xs text-muted">{metric.label}</p></CardBody></Card>)}
    </div>
    <Card>
      <CardHeader title={config.request} actions={<Badge tone={pending.length ? 'warning' : 'neutral'}>{pending.length ? `${pending.length} to review` : 'Up to date'}</Badge>} />
      <CardBody className="space-y-3">
        {records.map((record) => <article key={record.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-semibold">{record.dto ? scenarioName(record.dto.scenarioId) : 'Previous request'}</h3><Badge tone={record.example ? 'neutral' : record.response ? 'success' : record.dto?.actionable ? 'warning' : 'neutral'}>{record.example ? 'Example · read only' : record.response ? businessStatus(record.response.decision) : record.dto?.actionable ? 'Awaiting response' : 'Closed / awaiting next step'}</Badge></div>
            <p className="mt-1 text-xs text-muted">{record.dto?.capacityKwp == null ? config.scope[0] : `${record.dto.capacityKwp} kWp · ${config.scope[0]}`}</p>
          </div>
          {record.dto && <ButtonLink size="sm" style={{ borderRadius: 8 }} variant={!record.example && record.dto.actionable && !record.response ? 'primary' : 'secondary'} icon={<ArrowRight size={15} />} to={`/shared/${encodeURIComponent(record.id)}`}>{record.example ? 'View example' : record.response ? 'View response' : config.action}</ButtonLink>}
        </article>)}
        {!actual.length && <div className="rounded-xl bg-surface-sunken p-4"><p className="text-sm font-medium">Ready for your next request</p><p className="mt-1 text-xs leading-5 text-muted">Submitted requests appear here automatically. Explore the example above to preview the information you will review.</p></div>}
      </CardBody>
    </Card>
    <div className="grid gap-4 md:grid-cols-2">
      <Card><CardHeader title="Your review checklist" /><CardBody><ul className="space-y-3">{config.scope.map((item) => <li key={item} className="flex items-center gap-2 text-sm"><ClipboardCheck size={16} className="shrink-0 text-accent-strong" aria-hidden="true" />{item}</li>)}</ul></CardBody></Card>
      <Card><CardHeader title="Request journey" /><CardBody><ol className="space-y-3">{config.steps.map((step, index) => <li key={step} className="flex items-center gap-3 text-sm"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent-strong">{index + 1}</span>{step}</li>)}</ol><p className="mt-4 flex items-center gap-2 text-xs text-muted"><Send size={13} aria-hidden="true" />Actions apply only to the submitted request and its saved version.</p></CardBody></Card>
    </div>
  </div>;
}
