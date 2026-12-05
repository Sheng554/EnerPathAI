import { useState } from 'react';
import { AlertTriangle, Calculator, ArrowUpRight } from 'lucide-react';
import { Button, ButtonLink } from '@/components/ui/Button';
import { useP02ScenarioEvaluation } from '@/hooks/useP02ScenarioEvaluation';
import { GOLDEN_INPUT_HASH } from '@/services/contracts/ServiceAdapter';
import type { Quote } from '@/services/p04/canonical';
import type { DemoQuotation } from '@/services/p04/journeys';
import { selectReceivedQuote } from '@/services/p04/quoteEvaluation';
import { Action, rm, type Workspace } from './ui';
import { identityFor, requestEvaluation } from '@/services/p04/integration';
import { workflowEvidenceVersion } from '@/services/p04/evidenceVersion';

export function QuotationEvaluation({ w, quote }: { w: Workspace; quote: Quote | DemoQuotation }) {
  const [open, setOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const sample = 'annualOmAfterIncludedRm' in quote;
  const supported = sample && quote.id === 'QUOTE-B';
  const snapshot = w.c.snapshots[0];
  const original = useP02ScenarioEvaluation(open && snapshot ? {
    projectId: w.project.id, scenarioId: snapshot.input.scenarioId,
    revision: snapshot.input.revision, inputHash: GOLDEN_INPUT_HASH,
  } : null);
  const proposed = useP02ScenarioEvaluation(open && supported && snapshot ? {
    projectId: w.project.id, scenarioId: 'P-QUOTE-B',
    revision: snapshot.input.revision, inputHash: GOLDEN_INPUT_HASH,
  } : null);
  const base = !original.stale && original.status === 'success' ? original.response?.evaluation?.finance : undefined;
  const next = !proposed.stale && proposed.status === 'success' ? proposed.response?.evaluation?.finance : undefined;
  const annualOm = sample ? quote.annualOmAfterIncludedRm : quote.annualOmRm;
  const rows = [
    { label: 'CAPEX', original: base?.systemCapexRm, proposed: quote.capexRm },
    { label: 'Upfront equity', original: base?.upfrontRm, proposed: next?.upfrontRm },
    { label: 'Required financing', original: base?.loanPrincipalRm, proposed: next?.loanPrincipalRm },
    { label: 'Annual maintenance', original: base?.timeline[0]?.omRm, proposed: supported ? next?.timeline[0]?.omRm : annualOm },
    { label: 'Annual net benefit', original: base?.yearOneNetBenefitRm, proposed: next?.yearOneNetBenefitRm, higherIsBetter: true },
  ];
  const received = !sample ? quote : undefined;
  const canCreate = confirmed && w.role !== 'APPROVER' && (supported ? !!next && !!base : true);
  const matching = w.o.integrationRequests?.filter((entry) => entry.detail.kind === 'QUOTE_EVALUATION' && entry.detail.quoteId === quote.id) ?? [];
  const created = (supported && w.o.quoteDraft === 'P-QUOTE-B' && !matching.length) || matching.some((entry) => ['PENDING_EXTERNAL', 'EVALUATED'].includes(entry.status) && entry.evidenceVersion === workflowEvidenceVersion(w.o));
  const evaluated = matching.some((entry) => entry.status === 'EVALUATED' && entry.evidenceVersion === workflowEvidenceVersion(w.o));
  return <section className="border-t border-border pt-4" aria-label="Quotation evaluation">
    <Button size="sm" variant="primary" style={{ borderRadius: 8 }} icon={<Calculator size={15} />} aria-expanded={open} onClick={() => setOpen(!open)}>Evaluate quotation</Button>
    {open && <div className="mt-4 space-y-4">
      <h3 className="text-sm font-semibold">Original plan vs quotation</h3>
      {supported && <p role="note" className="flex gap-2 rounded-lg bg-warning-soft p-3 text-xs text-warning"><AlertTriangle size={15} className="shrink-0" />Maintenance scope is missing. This comparison assumes annual O&M at 1% of CAPEX.</p>}
      {(original.status === 'loading' || (supported && proposed.status === 'loading')) && <p role="status" className="text-xs text-muted">Evaluating financial comparison…</p>}
      {(original.status === 'error' || proposed.status === 'error') && <p role="alert" className="text-xs text-danger">Financial evaluation is unavailable. The saved plan is unchanged.</p>}
      <div className="overflow-x-auto rounded-lg border border-border">
        <table aria-label="Quotation financial comparison" className="w-full min-w-[340px] text-left text-xs">
          <thead className="bg-surface-sunken text-muted"><tr><th className="p-2">Financial measure</th><th className="p-2 text-right">Original plan</th><th className="p-2 text-right">Quotation</th></tr></thead>
          <tbody>{rows.map((row) => {
            const sameMaintenancePeriod = row.label !== 'Annual maintenance' || !quote.includedOmYears;
            const difference = sameMaintenancePeriod && row.original != null && row.proposed != null ? row.proposed - row.original : null;
            const favorable = difference != null && (row.higherIsBetter ? difference > 0 : difference < 0);
            return <tr key={row.label} className="border-t border-border">
              <th className="p-2 font-medium">{row.label}{row.label === 'Annual maintenance' && !!quote.includedOmYears && <span className="mt-1 block text-[10px] font-normal text-muted">{quote.includedOmYears} years included; paid rate thereafter</span>}</th>
              <td className="p-2 text-right tabular-nums">{row.original == null ? 'Awaiting evaluation' : rm(row.original)}</td>
              <td className="p-2 text-right tabular-nums">{row.proposed == null ? 'Requires evaluation' : rm(row.proposed)}
                {difference != null && <span className={`mt-1 block text-[10px] ${difference === 0 ? 'text-muted' : favorable ? 'text-success' : 'text-danger'}`}>{difference === 0 ? 'No change' : `${difference > 0 ? '+' : '−'}${rm(Math.abs(difference))}`}</span>}
              </td>
            </tr>;
          })}</tbody>
        </table>
      </div>
      {!supported && <p role="note" className="text-xs leading-5 text-muted">Full financial evaluation is required. Quoted prices are shown; savings, equity and financing are not inferred.</p>}
      <>
        <label className="flex items-start gap-2 text-xs leading-5"><input type="checkbox" className="mt-1 accent-accent-strong" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />{supported ? 'I confirm the 1% annual O&M assumption for this draft.' : 'I reviewed the quotation scope and any missing terms.'}</label>
        <Action label={supported ? 'Create scenario draft' : 'Create evaluation draft'} variant="primary" disabled={!canCreate || !!created}
          description={supported ? 'Create a separate scenario draft using the confirmed maintenance assumption. The original plan remains unchanged; technical, policy and financing review are still required.' : 'Create a separate draft for financial evaluation. The original plan remains unchanged.'}
          onConfirm={(reason) => w.command('QUOTE_CONFIRMED', reason, (overlay) => {
            if (received) return selectReceivedQuote(overlay, received, w.snapshotId);
            const requested = requestEvaluation(overlay, identityFor(w.project.id, w.snapshotId), { kind: 'QUOTE_EVALUATION', quoteId: quote.id, capexRm: quote.capexRm, annualOmRm: supported ? quote.capexRm * 0.01 : annualOm, includedOmYears: quote.includedOmYears, confirmedAssumptions: [supported ? 'Annual O&M assumed at 1% of CAPEX' : 'Quotation scope reviewed; missing values remain unknown'] }, reason);
            return { ...requested, quoteDraft: supported ? 'P-QUOTE-B' : requested.integrationRequests!.at(-1)!.id, review: 'PENDING' };
          })} />
      </>
      {!supported && !received && <ButtonLink size="sm" style={{ borderRadius: 8 }} icon={<ArrowUpRight size={14} />} to={`${w.base}/studio`} state={{ financeContext: { projectId: w.project.id, scenarioId: snapshot?.input.scenarioId, revision: snapshot?.input.revision, snapshotId: w.snapshotId } }}>Review in Energy Studio</ButtonLink>}
      {created && <p role="status" className="text-xs text-success">Draft created. The original plan remains unchanged.{evaluated ? ' Saved evaluation received.' : !supported && ' Financial evaluation is pending.'}</p>}
    </div>}
  </section>;
}
