import { useMemo, useState } from 'react';
import { Download, Save } from 'lucide-react';
import { Card, CardBody, CardHeader, PageHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { TextInput } from '@/components/ui/Field';
import { MetricCard } from '@/components/evidence/MetricCard';
import { SimulationBanner } from '@/components/evidence/SimulationBanner';
import { BARRIERS, DEFAULT_CONTROLS, simulateIntervention, type InterventionControls } from '@/domain/regional';
import { excludedCohortIds, regionalCohort, usePrivacy } from '@/stores/privacy';
import { BARRIER_LABEL, downloadText, fmt, SyntheticBanner } from './shared';

function Toggle({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 hover:bg-surface-sunken">
      <input type="checkbox" className="mt-0.5 size-4 accent-[var(--color-accent)]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="min-w-0">
        <span className="block text-[13px] font-medium text-ink">{label}</span>
        <span className="block text-xs text-muted">{hint}</span>
      </span>
    </label>
  );
}

export default function InterventionLabPage() {
  const [c, setC] = useState<InterventionControls>(DEFAULT_CONTROLS);
  const [name, setName] = useState('');
  const shareRegional = usePrivacy((s) => s.shareRegional);
  const saved = usePrivacy((s) => s.savedInterventions);
  const save = usePrivacy((s) => s.saveIntervention);
  const cohort = regionalCohort();
  const excluded = excludedCohortIds(shareRegional);
  const base = useMemo(() => simulateIntervention(cohort, DEFAULT_CONTROLS, undefined, excluded), [cohort, excluded.join()]);
  const r = useMemo(() => simulateIntervention(cohort, c, undefined, excluded), [cohort, c, excluded.join()]);
  const num = (k: keyof InterventionControls) => (e: React.ChangeEvent<HTMLInputElement>) => setC({ ...c, [k]: Math.max(0, Number(e.target.value) || 0) });

  const exportBrief = () => {
    const lines = [
      'EnerPath AI — Intervention brief (SYNTHETIC, aggregate only)',
      `Financing fund RM ${c.fundRm} (cap RM ${c.perProjectCapRm}/project); landlord mediation ${c.landlordMediation}; policy advisory ${c.policyAdvisory}; inspections ${c.technicalInspections}`,
      `Unique businesses touched: ${r.uniqueBusinessesTouched}`,
      `Newly decision-ready (not adopted): ${r.newlyDecisionReady} (+${r.additionalReadyCapacityKwp} kWp potential)`,
      `Still blocked after help: ${r.partiallyUnblocked}`,
      `Remaining barriers: ${BARRIERS.map((b) => `${b} ${r.remainingBarrierCounts[b]}`).join(', ')}`,
      'Limitations: readiness improvement only; no causal effect, contract or installation is implied.',
    ];
    downloadText('intervention-brief-synthetic.txt', lines.join('\n'), 'text/plain');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <PageHeader eyebrow="IRDA Regional Intelligence" title="Intervention lab" description="Test hypothetical support programmes against the same blocker model used for enterprises. Results show readiness improvement, not adoption." actions={<Button icon={<Download size={15} />} onClick={exportBrief}>Export brief</Button>} />
      <SyntheticBanner />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,22rem)_1fr]">
        <Card className="h-fit">
          <CardHeader title="Intervention controls" subtitle="Declared assumptions — edit to compare." />
          <CardBody className="space-y-3">
            <TextInput label="Financing assistance budget (RM)" type="number" min={0} step={25000} placeholder="0" value={c.fundRm === 0 ? '' : c.fundRm} onChange={num('fundRm')} />
            <TextInput label="Per-project support cap (RM)" type="number" min={1000} step={5000} value={c.perProjectCapRm} onChange={num('perProjectCapRm')} hint="Each finance-blocked candidate needs one cap's worth of support." />
            <Toggle label="Landlord mediation" hint="Resolves landlord-consent blockers for covered tenants." checked={c.landlordMediation} onChange={(v) => setC({ ...c, landlordMediation: v })} />
            <Toggle label="Policy advisory" hint="Resolves eligibility-clarification blockers." checked={c.policyAdvisory} onChange={(v) => setC({ ...c, policyAdvisory: v })} />
            <TextInput label="Technical inspections (capacity)" type="number" min={0} value={c.technicalInspections} onChange={num('technicalInspections')} />
            <Button variant="ghost" size="sm" onClick={() => setC(DEFAULT_CONTROLS)}>Reset to baseline</Button>
          </CardBody>
        </Card>

        <div className="min-w-0 space-y-5">
          <section aria-label="Intervention outcome" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard label="Unique businesses touched" value={fmt(r.uniqueBusinessesTouched)} footnote="Overlaps counted once" />
            <MetricCard label="Newly decision-ready" value={fmt(r.newlyDecisionReady)} footnote={`Baseline ready: ${base.readyTotal} → ${r.readyTotal}`} />
            <MetricCard label="Still blocked after help" value={fmt(r.partiallyUnblocked)} footnote="One blocker resolved ≠ ready" />
            <MetricCard label="Funding allocated" value={`RM ${fmt(r.allocatedFundingRm)}`} footnote={`+${fmt(r.additionalReadyCapacityKwp)} kWp potential`} />
          </section>

          <SimulationBanner kind="conditional">
            Readiness improvement only — this does not mean any contract is signed or system installed. No causal effect is claimed without validation.
          </SimulationBanner>

          <Card>
            <CardHeader title="Baseline vs intervention — remaining blockers" />
            <CardBody className="overflow-x-auto">
              <table className="w-full min-w-[22rem] text-[13px]">
                <thead>
                  <tr className="border-b border-border text-left text-muted">
                    <th className="py-2 pr-3 font-medium">Barrier</th>
                    <th className="py-2 pr-3 text-right font-medium">Baseline</th>
                    <th className="py-2 pr-3 text-right font-medium">With intervention</th>
                    <th className="py-2 text-right font-medium">Change</th>
                  </tr>
                </thead>
                <tbody>
                  {BARRIERS.map((b) => (
                    <tr key={b} className="border-b border-border last:border-0">
                      <td className="py-2 pr-3">{BARRIER_LABEL[b]}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{r.baselineBarrierCounts[b]}</td>
                      <td className="py-2 pr-3 text-right tabular-nums font-medium">{r.remainingBarrierCounts[b]}</td>
                      <td className="py-2 text-right tabular-nums text-success">{r.remainingBarrierCounts[b] - r.baselineBarrierCounts[b] || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Save scenario" />
            <CardBody className="space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="flex-1"><TextInput label="Scenario name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Fund + landlord mediation" /></div>
                <Button variant="primary" icon={<Save size={15} />} disabled={!name.trim()} onClick={() => { save({ name: name.trim(), controls: c, savedAt: new Date().toISOString() }); setName(''); }}>Save</Button>
              </div>
              {saved.length > 0 && (
                <ul className="divide-y divide-border text-[13px]">
                  {saved.map((s) => (
                    <li key={s.name} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <span className="font-medium text-ink">{s.name}</span>
                      <Button size="sm" variant="ghost" onClick={() => setC(s.controls)}>Load</Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
