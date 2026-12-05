import { useState } from 'react';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Drawer } from './Drawer';
import { Badge } from '@/components/ui/Badge';
import { AlertTriangle, Banknote, Settings2, ShieldCheck, FileText, Info } from 'lucide-react';
import type { ReactNode } from 'react';
import { businessName } from './presentation';
import { QuotationEvaluation } from './QuotationEvaluation';
import type { Quote } from '@/services/p04/canonical';
import { rm, type Workspace } from './ui';
import { useJourneys } from '@/services/p04/journeys';
import { comparableQuoteCost } from '@/services/p04/quoteEvaluation';
import type { DemoQuotation } from '@/services/p04/journeys';
import { publicSupplier } from '@/services/p04/suppliers';
const providerName = businessName;

function DetailSection({ title, icon, fields }: { title: string; icon: ReactNode; fields: Record<string, ReactNode> }) {
  return <section>
    <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">{icon}{title}</h3>
    <dl className="divide-y divide-border rounded-lg border border-border bg-surface-sunken px-3">
      {Object.entries(fields).map(([label, value]) => <div key={label} className="flex justify-between gap-4 py-2.5 text-[13px]">
        <dt className="text-muted">{label}</dt><dd className="max-w-[60%] text-right font-medium">{value}</dd>
      </div>)}
    </dl>
  </section>;
}
export function Quotes({ w }: { w: Workspace }) {
  const [selected, setSelected] = useState<Quote | null>(null);
  const [receivedSelected, setReceivedSelected] = useState<DemoQuotation | null>(null);
  const received = useJourneys((s) => s.quotations).filter(
    (q) => q.projectId === w.project.id && q.scenarioVersion === w.snapshotId,
  );
  const receivedProvider = (id: string) => publicSupplier(id)?.name ?? businessName(w.c.quotes.find((q) => q.id === id)?.provider ?? id);
  return (
    <Card id="quotation-comparison" className="scroll-mt-5">
      <CardHeader
        title="Supplier quotations"
        subtitle="200 kWp DC"
        actions={<Badge tone="sim">Sample quotations</Badge>}
      />
      <CardBody>
        <figure aria-label="10-year nominal CAPEX + O&M comparison" className="rounded-lg border border-border bg-surface-sunken p-4">
          <figcaption className="mb-4 text-sm font-medium">10-year nominal CAPEX + O&M <span className="font-normal text-muted">(MYR)</span></figcaption>
          <div className="space-y-3">
            {w.c.quotes.map((q, index) => {
              const cost = q.tenYearNominalCapexPlusOmRm;
              const maximum = Math.max(1, ...w.c.quotes.map((quote) => quote.tenYearNominalCapexPlusOmRm ?? 0));
              return <button key={q.id} type="button" onClick={() => setSelected(q)} aria-label={`Open ${q.id} cost details`}
                className="grid w-full grid-cols-[62px_minmax(0,1fr)] items-center gap-3 rounded-lg text-left hover:bg-surface sm:grid-cols-[70px_minmax(0,1fr)_135px]">
                <span className="text-xs font-medium text-muted">{q.id}</span>
                {cost == null ? <span className="flex min-h-8 items-center gap-2 rounded-md border border-dashed border-warning/40 bg-warning-soft px-3 text-xs text-warning"><AlertTriangle size={13} aria-hidden="true" />Not comparable · missing O&M</span>
                  : <span className="block h-8 rounded-md bg-border/40"><span data-quote-cost={q.id} className="block h-full rounded-md" style={{ width: `${cost / maximum * 100}%`, background: index === 0 ? 'linear-gradient(90deg,#52ba83,#218b58)' : 'linear-gradient(90deg,#55c7b5,#13877e)' }} /></span>}
                <span className="col-start-2 text-xs font-semibold tabular-nums sm:col-start-auto sm:text-right">{cost == null ? 'Not ranked' : rm(cost)}</span>
              </button>;
            })}
          </div>
          <p className="mt-4 text-[11px] leading-4 text-muted">Nominal costs, not discounted. Quotes with missing maintenance are excluded from ranking.</p>
        </figure>
        <div className="mt-4 overflow-x-auto">
          <table className="p04-quote-table w-full min-w-[690px] text-left text-[13px]">
            <thead className="bg-surface-sunken text-muted">
              <tr>
                <th>Provider</th><th className="text-right">CAPEX</th><th className="text-right">Paid O&M / year</th>
                <th>Included maintenance</th><th>Warranty</th><th className="hidden text-right xl:table-cell">10-year total</th><th><span className="sr-only">Details</span></th>
              </tr>
            </thead>
            <tbody>
              {w.c.quotes.map((q) => (
                <tr className="cursor-pointer border-t border-border hover:bg-accent-soft/50" key={q.id} onClick={() => setSelected(q)}>
                  <td>
                    <span className="font-medium">{providerName(q.provider)}</span>
                    <p className="text-[11px] text-muted">
                      {q.capacityKwp} kWp DC · {q.id}
                    </p>
                  </td>
                  <td className="text-right tabular-nums whitespace-nowrap">{rm(q.capexRm)}</td>
                  <td className="text-right tabular-nums whitespace-nowrap">{q.annualOmAfterIncludedRm == null ? <span className="font-medium text-warning">Missing</span> : <>{rm(q.annualOmAfterIncludedRm)}{q.includedOmYears > 0 && <span className="block text-[10px] text-muted">From year {q.includedOmYears + 1}</span>}</>}</td>
                  <td>{q.includedOmYears ? `${q.includedOmYears} years included` : 'None included'}</td>
                  <td>{q.workmanshipYears} years</td>
                  <td className="hidden text-right tabular-nums whitespace-nowrap xl:table-cell">{q.tenYearNominalCapexPlusOmRm == null ? <span className="text-warning">Not comparable</span> : rm(q.tenYearNominalCapexPlusOmRm)}</td>
                  <td>
                    <Button size="sm" variant="ghost" style={{ borderRadius: 8, width: 32, height: 32, padding: 0 }} className="shrink-0" aria-label={`Details for ${providerName(q.provider)}`} title="Quotation details" onClick={(e) => { e.stopPropagation(); setSelected(q); }}>
                      <Info size={16} aria-hidden="true" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <details className="mt-5" open={received.length > 0}>
          <summary className="cursor-pointer text-sm font-medium">
            Received quotations ({received.length})
          </summary>
          {received.map((q) => <button key={q.id} type="button" aria-label={`Details for received quotation from ${receivedProvider(q.provider)}`}
            className="mt-3 flex w-full items-center justify-between gap-3 rounded-lg border border-border p-3 text-left text-sm hover:bg-surface-sunken" onClick={() => setReceivedSelected(q)}>
            <span><span className="font-medium">{receivedProvider(q.provider)}</span>{q.simulation && <Badge tone="sim" className="ml-2">Simulated</Badge>}<span className="mt-1 block text-xs text-muted">{q.capacityKwp} kWp DC</span></span>
            <span className="ml-auto font-medium tabular-nums">{q.capexRm == null ? 'Price missing' : rm(q.capexRm)}</span><Info size={16} aria-hidden="true" />
          </button>)}
        </details>
        {w.o.quoteEvaluations?.at(-1) && (
          <p className="mt-4 text-sm text-muted">
            Awaiting financial evaluation. No
            recalculated savings, NPV or approval is available.
          </p>
        )}
        <Drawer
          open={!!selected}
          onClose={() => setSelected(null)}
          title={selected ? providerName(selected.provider) : 'Quotation'}
        >
          {selected && <>
            <div className="flex items-center justify-between gap-3"><Badge tone="sim">Sample quotation</Badge><Badge tone={selected.status === 'MISSING_SCOPE' ? 'warning' : 'info'}>{selected.status.replaceAll('_', ' ').toLowerCase()}</Badge></div>
            <DetailSection title="Cost summary" icon={<Banknote size={16} />} fields={{ CAPEX: rm(selected.capexRm), '10-year nominal CAPEX + O&M': selected.tenYearNominalCapexPlusOmRm == null ? 'Not comparable · missing O&M' : rm(selected.tenYearNominalCapexPlusOmRm), 'Tax treatment': 'Not supplied' }} />
            <QuotationEvaluation key={selected.id} w={w} quote={selected} />
            <DetailSection title="Maintenance and warranty" icon={<ShieldCheck size={16} />} fields={{ 'Included maintenance': selected.includedOmYears ? `${selected.includedOmYears} years` : 'None included', 'Paid annual maintenance': selected.annualOmAfterIncludedRm == null ? 'Missing' : `${rm(selected.annualOmAfterIncludedRm)}${selected.includedOmYears ? ` from year ${selected.includedOmYears + 1}` : ' from year 1'}`, 'Workmanship warranty': `${selected.workmanshipYears} years`, 'Maintenance scope': 'Not supplied' }} />
            <DetailSection title="Equipment and technical specifications" icon={<Settings2 size={16} />} fields={{ 'System capacity': `${selected.capacityKwp} kWp DC`, 'Equipment model': 'Not supplied', 'Yield guarantee': 'Not supplied' }} />
            <DetailSection title="Commercial terms" icon={<FileText size={16} />} fields={{ Exclusions: 'Not supplied', 'Delivery schedule': 'Not supplied', 'Payment schedule': 'Not supplied', 'Expiry date': 'Not supplied' }} />
            <p role="note" className="flex gap-2 rounded-lg bg-warning-soft p-3 text-xs leading-5 text-warning"><AlertTriangle size={16} className="mt-0.5 shrink-0" />Confirm missing scope with the supplier before commitment.</p>
          </>}
        </Drawer>
        <Drawer open={!!receivedSelected} onClose={() => setReceivedSelected(null)} title={receivedSelected ? receivedProvider(receivedSelected.provider) : 'Received quotation'}>
          {receivedSelected && <>
            <Badge tone="info">Received quotation · pending evaluation</Badge>
            <DetailSection title="Cost summary" icon={<Banknote size={16} />} fields={{ CAPEX: receivedSelected.capexRm == null ? 'Missing' : rm(receivedSelected.capexRm), '10-year nominal CAPEX + O&M': comparableQuoteCost(receivedSelected) == null ? 'Not comparable · incomplete maintenance terms' : rm(comparableQuoteCost(receivedSelected)) }} />
            <QuotationEvaluation key={receivedSelected.id} w={w} quote={receivedSelected} />
            <DetailSection title="Maintenance and warranty" icon={<ShieldCheck size={16} />} fields={{ 'Annual maintenance': receivedSelected.annualOmRm == null ? 'Missing' : rm(receivedSelected.annualOmRm), 'Included maintenance': receivedSelected.includedOmYears == null ? 'Missing' : `${receivedSelected.includedOmYears} years`, Scope: receivedSelected.maintenance, Warranty: receivedSelected.warranty }} />
            <DetailSection title="Equipment and technical specifications" icon={<Settings2 size={16} />} fields={{ Capacity: `${receivedSelected.capacityKwp} kWp DC`, Equipment: receivedSelected.equipment }} />
            <DetailSection title="Commercial terms" icon={<FileText size={16} />} fields={{ Exclusions: receivedSelected.exclusions, 'Missing scope': receivedSelected.missingScope, Payment: receivedSelected.payment }} />
          </>}
        </Drawer>
      </CardBody>
    </Card>
  );
}
