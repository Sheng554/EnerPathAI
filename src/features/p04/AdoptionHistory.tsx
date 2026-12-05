import { Badge } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/Button';
import { useJourneys } from '@/services/p04/journeys';
import { adoptionLifecycle } from './adoptionLifecycle';
import { human, date, num, rm, type Workspace } from './ui';

function completionEvidence(evidence: string): Record<string, string> {
  try {
    const saved = JSON.parse(evidence) as Record<string, unknown>;
    const labels: Record<string, string> = { reason: 'Supporting evidence', review: 'Internal decision', property: 'Property evidence', rfq: 'Quotation request', inspection: 'Inspection', loan: 'Financing', contract: 'Contract evidence', regulatory: 'Applicable permissions' };
    return Object.fromEntries(Object.entries(labels).filter(([key]) => saved[key] != null).map(([key, label]) => [label, typeof saved[key] === 'boolean' ? saved[key] ? 'Recorded' : 'Not recorded' : key === 'reason' ? String(saved[key]) : human(String(saved[key]))]));
  } catch { return { 'Supporting evidence': evidence }; }
}

/** Historical evidence only; no editable workstream forms are mounted here. */
export function AdoptionHistory({ w, index }: { w: Workspace; index: number }) {
  const lifecycle = adoptionLifecycle(w);
  const rfqs = useJourneys((s) => s.rfqs).filter((record) => record.projectId === w.project.id && record.scenarioVersion === w.snapshotId);
  const proposals = useJourneys((s) => s.proposals).filter((record) => record.projectId === w.project.id && record.scenarioVersion === w.snapshotId);
  const receipts = w.o.milestoneRecords?.filter((record) => record.id === w.c.roadmap[index].id && (!lifecycle.canonicalInstalled || record.version === w.snapshotId)) ?? [];
  const approvals = w.o.approvalHistory?.filter((record) => !lifecycle.canonicalInstalled || record.version === w.snapshotId) ?? [];
  const loanPathway = (w.o.adoptionContext?.pathway ?? 'LOAN') === 'LOAN';
  const fields: Record<string, string | number>[] = [
    { 'Assessment history': receipts.length ? 'Supporting records below' : 'Historical assessment record not available' },
    { 'Internal decision': approvals.length ? 'Recorded decisions below' : 'Historical approval record not available' },
    { 'Site tenure': w.c.site.ownership.value.toLowerCase(), 'Ownership evidence': w.o.landlord === 'OWNED_VERIFIED_DEMO' ? 'Recorded (simulated)' : 'Historical ownership evidence not available', 'Landlord proposal': proposals.length ? `${proposals.length} recorded` : 'Historical consent record not available', ...(w.o.leaseResolutionEvidence ? { 'Lease conflict resolution': w.o.leaseResolutionEvidence } : {}) },
    { 'Quotation requests': rfqs.length ? `${rfqs.length} recorded` : 'Historical technical request not available', Inspection: w.o.inspection !== 'NOT_STARTED' ? human(w.o.inspection) : 'Historical inspection record not available' },
    { Financing: loanPathway ? w.c.finance || w.o.loan !== 'MISSING_DOCUMENTS' ? human(w.o.loan) : 'Historical financing record not available' : human(w.o.adoptionContext!.pathway), ...(loanPathway && w.c.finance ? { 'Requested financing': rm(w.c.finance.requestedRm), 'Equity commitment': rm(w.c.finance.equityRm), 'Monthly debt service': rm(w.c.finance.monthlyPaymentRm) } : {}), ...(w.o.purchaseFundingEvidence ? { 'Purchase funding': w.o.purchaseFundingEvidence } : {}), ...(w.o.ppaEvidence ? { 'PPA terms': w.o.ppaEvidence } : {}), ...(w.o.procurementEvidence ? { 'Procurement terms': w.o.procurementEvidence } : {}) },
    { 'Installed capacity': lifecycle.installed ? `${num(lifecycle.capacityKwp)} kWp DC` : 'Not recorded', 'Solar panels': lifecycle.panelCount == null ? 'Panel count not recorded' : `${num(lifecycle.panelCount)} panels`, 'Installation date': lifecycle.installationDate ?? 'Not recorded', 'Contract reference': w.o.contract ? 'Recorded' : 'Historical contract record not available', 'Applicable permissions': w.o.regulatoryEvidence ? 'Supporting evidence recorded' : 'Historical approval records not available' },
    { Commissioning: lifecycle.commissioningStatus, 'Commissioning date': lifecycle.commissioningDate ?? 'Not recorded', 'Metering / export permissions': w.o.regulatoryEvidence ? 'Supporting evidence recorded; confirm scope' : 'Historical permission records not available' },
    { 'Generation records': w.c.observations.length ? `${w.c.observations.filter((record) => record.actualKwh != null).length} of ${w.c.observations.length} periods have readings` : 'No generation records available', 'Verification history': receipts.length ? 'Supporting records below' : 'Historical verification record not available' },
  ];
  return <div className="space-y-4">
    <Badge tone="neutral">Read-only history</Badge>
    <dl className="divide-y divide-border rounded-lg border border-border px-3">
      {Object.entries(fields[index] ?? {}).map(([label, value]) => <div key={label} className="grid gap-1 py-3 text-[13px] sm:grid-cols-2"><dt className="text-muted">{label}</dt><dd className="font-medium">{value}</dd></div>)}
    </dl>
    {receipts.map((record, i) => <details key={i} className="rounded-lg bg-surface-sunken p-3 text-sm"><summary className="cursor-pointer font-medium">{human(record.status)} · {date(record.at)} MYT</summary><dl className="mt-3 space-y-3">{Object.entries(completionEvidence(record.evidence)).map(([label, value]) => <div key={label}><dt className="text-xs text-muted">{label}</dt><dd className="mt-1">{value}</dd></div>)}</dl></details>)}
    {index === 1 && approvals.map((record, i) => <div key={i} className="rounded-lg bg-surface-sunken p-3 text-sm"><strong>{human(record.decision)}</strong><p className="mt-1">{record.reason}</p><time className="mt-2 block text-xs text-muted">{date(record.at)} MYT</time></div>)}
    {index === 2 && proposals.map((record) => <div key={record.id} className="rounded-lg bg-surface-sunken p-3 text-sm"><strong>{human(record.status)}</strong><p className="mt-1">{record.terms.supportingEvidence}</p></div>)}
    {index === 3 && rfqs.map((record) => <p key={record.id} className="text-sm">Request due {record.deadline} · {record.warranty}</p>)}
    {index === 5 && w.o.installationEvidence && <p className="text-sm">{w.o.installationEvidence.proof}</p>}
    {index === 6 && w.o.commissioningEvidence && <p className="text-sm">{w.o.commissioningEvidence.proof}</p>}
    {index === 7 && <ButtonLink size="sm" style={{ borderRadius: 8 }} to={`${w.base}/monitor`}>Energy Monitor</ButtonLink>}
  </div>;
}
