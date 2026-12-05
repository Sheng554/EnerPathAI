import { PolicyImpactNotice } from '@/features/policy/PolicyImpactNotice';
import { useEffect, useState } from 'react';
import type { ProjectSummary } from '@/contracts/domain';
import type { AssessmentDraft } from '@/stores/assessment';
import type { ScenarioDraftInput } from '@/services/contracts/ServiceAdapter';
import { services } from '@/services';
import { useAsync } from '@/hooks/useAsync';
import { useP02ScenarioDraft } from '@/hooks/useP02ScenarioDraft';
import { useProjects } from '@/stores/projects';
import { useFormat } from '@/i18n';
import { Badge } from '@/components/ui/Badge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { SelectInput } from '@/components/ui/Field';
import { MetricCard } from '@/components/evidence/MetricCard';
import { ChartWithTable } from '@/components/evidence/ChartWithTable';
import { SimulationBanner } from '@/components/evidence/SimulationBanner';
import { datumInfo } from '@/components/evidence/evidenceInfo';
import { EmptyState, ErrorState, LoadingBlock } from '@/components/feedback/States';

function title(value: string): string {
  return value.replaceAll('_', ' ').toLowerCase().replace(/^./, (char) => char.toUpperCase());
}

export function AssessmentDecisionPanel({ project, draft }: { project: ProjectSummary; draft: AssessmentDraft }) {
  const f = useFormat();
  const selectedScenarioId = useProjects((state) => state.scenarioSelections[project.id] ?? project.selectedScenarioId);
  const selectScenario = useProjects((state) => state.selectScenario);
  const [override, setOverride] = useState<ScenarioDraftInput>();
  const [revisionBump, setRevisionBump] = useState(0);
  const scenario = useP02ScenarioDraft(project.id, selectedScenarioId, draft, override, revisionBump);
  const futureCases = useAsync((_signal) => services.getFutureDemandCases(project.id), [project.id], project.mode === 'FUTURE');
  const pathways = useAsync((_signal) => services.enumeratePathways(project.id, scenario.scenarioInput?.objective, scenario.scenarioInput ? { scenarioId: selectedScenarioId, input: scenario.scenarioInput } : undefined), [project.id, selectedScenarioId, scenario.request?.inputHash], !!project.id);
  const response = scenario.evaluation.response;
  const result = response?.evaluation?.result;
  const bundle = response?.evaluation;

  useEffect(() => {
    setOverride(undefined);
    setRevisionBump(0);
  }, [selectedScenarioId]);

  function selectFutureDemand(value: string) {
    const selected = futureCases.status === 'success' ? futureCases.data.find((item) => String(item.demandKwh) === value) : undefined;
    if (!selected || !scenario.scenarioInput) return;
    const next = structuredClone(override ?? scenario.scenarioInput);
    const previous = next.financeInput.energy.annualDemandKwh ?? 0;
    next.financeInput.energy.annualDemandKwh = selected.demandKwh;
    next.financeInput.energy.monthlyDemandKwh = previous > 0 && next.financeInput.energy.monthlyDemandKwh
      ? next.financeInput.energy.monthlyDemandKwh.map((month) => month * selected.demandKwh / previous)
      : Array(12).fill(selected.demandKwh / 12);
    next.policyInput.meanOrDeclaredDemandKw = selected.declaredMdKwAssumed;
    next.inputEvidence = { ...next.inputEvidence, futureDemandCase: { value: selected.demandKwh, unknown: false, origin: 'DEMO', quality: 'ASSUMED', sourceLabel: 'Canonical future-demand case; synthetic planning assumption' } };
    setOverride(next);
    setRevisionBump((value) => value + 1);
  }

  if (scenario.base.status === 'loading' || scenario.base.status === 'idle') return <LoadingBlock rows={5} />;
  if (scenario.base.status === 'error') return <ErrorState error={scenario.base.error} onRetry={scenario.base.reload} />;
  if (!scenario.scenarioInput) return <EmptyState title="No scenario input" body="This project has no supported scenario input in the current service adapter." />;

  return (
    <section className="mt-6 space-y-5" aria-labelledby="decision-results-title">
      <PolicyImpactNotice updates={scenario.policyUpdates} onReevaluate={scenario.applyPolicyUpdates} />
      <Card>
        <CardHeader
          title={<span id="decision-results-title">Energy and decision results</span>}
          subtitle={`${project.mode === 'FUTURE' ? 'Future development' : 'Existing site'} · ${selectedScenarioId} · revision ${scenario.request?.revision ?? 1}`}
          actions={<Button size="sm" onClick={() => scenario.base.reload()}>Re-run assessment</Button>}
        />
        <CardBody>
          {!response || scenario.evaluation.status === 'loading' ? <LoadingBlock rows={3} /> : scenario.evaluation.status === 'error' ? (
            <ErrorState error={scenario.evaluation.error} onRetry={() => scenario.base.reload()} />
          ) : response.source === 'UNSUPPORTED' || !result || !bundle ? (
            <SimulationBanner kind="warning">The current scenario input is unsupported or incomplete. Previous fixture figures are not shown as recalculated. {response.note}</SimulationBanner>
          ) : (
            <div className="space-y-5">
              <SimulationBanner kind={response.source === 'FIXTURE' ? 'demo' : 'warning'}>
                {response.source === 'FIXTURE' ? 'Canonical synthetic demo inputs.' : 'Computed from the current edited draft.'} Results are planning estimates, not an engineering design, bank offer, utility approval or government decision.
              </SimulationBanner>
              {bundle.historicalSnapshot && <SimulationBanner kind="warning">Historical snapshot {bundle.historicalSnapshot.snapshotId}: {bundle.historicalSnapshot.status.toLowerCase()}{bundle.historicalSnapshot.simulated ? ' · simulated history' : ''}; {bundle.historicalSnapshot.installedAssetCount} installed asset(s) recorded in the snapshot. This history is separate from current readiness above.</SimulationBanner>}
              {project.mode === 'FUTURE' && futureCases.status === 'success' && <div className="max-w-xl rounded-lg border border-border p-3"><SelectInput label="Future demand case" value={String(scenario.scenarioInput?.financeInput.energy.annualDemandKwh ?? '')} onChange={(event) => selectFutureDemand(event.target.value)} options={futureCases.data.map((item, index) => ({ value: String(item.demandKwh), label: `${['Low', 'Base', 'High'][index] ?? 'Demand'} · ${f.number(item.demandKwh, 0)} kWh/year · assumed MD ${f.number(item.declaredMdKwAssumed, 0)} kW` }))} /><p className="mt-2 text-xs text-muted">Demand cases are planning assumptions for a future development, not measured consumption.</p></div>}
              {scenario.evaluation.stale && <SimulationBanner kind="warning">Assessment inputs changed. Re-run the assessment to refresh this shared result.</SimulationBanner>}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <MetricCard label="PV capacity" value={f.number(result.capacityKwp.value)} unit="kWp" evidence={datumInfo(result.capacityKwp)} />
                <MetricCard label="Potential generation" value={f.kwh(bundle.energy.annualPotentialGenerationKwh)} evidence={datumInfo(result.potentialGenerationKwh ?? result.annualGenerationKwh)} />
                <MetricCard label="On-site self-use" value={f.kwh(bundle.energy.annualSelfUseKwh)} evidence={datumInfo(result.selfUseKwh)} />
                <MetricCard label="Grid import after PV" value={f.kwh(bundle.energy.annualGridImportKwh)} evidence={datumInfo(result.gridImportKwh)} />
                <MetricCard label="Physical renewable share" value={f.pct(bundle.energy.physicalOnsiteSharePct)} evidence={datumInfo(result.renewableSharePct)} />
                <MetricCard label="Upfront requirement" value={f.rm(bundle.finance.upfrontRm, 0)} evidence={datumInfo(result.upfrontRm)} />
                <MetricCard label="Year one net benefit" value={f.rm(bundle.finance.yearOneNetBenefitRm, 0)} evidence={datumInfo(result.annualNetRm)} />
                <MetricCard label="Lifecycle NPV" value={f.rm(bundle.finance.npvRm, 0)} evidence={datumInfo(result.npvRm)} />
              </div>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-muted">Preliminary screening</span>
                <Badge tone={result.screening === 'ELIGIBLE' ? 'success' : result.screening === 'INELIGIBLE' ? 'danger' : 'warning'}>{title(result.screening)}</Badge>
                <Badge tone={result.readyToCommit ? 'success' : 'warning'}>{result.readyToCommit ? 'Commitment prerequisites recorded' : 'Not ready to commit'}</Badge>
                <span className="text-xs text-muted">Policy version: {bundle.policy.policyId}</span>
              </div>
              <div className="grid gap-5 xl:grid-cols-2">
                <ChartWithTable
                  title="Monthly energy balance"
                  unit="kWh"
                  categories={bundle.energy.months.map((month) => month.label)}
                  series={[
                    { key: 'demand', label: 'Demand', color: '#a7b5aa', values: bundle.energy.months.map((month) => month.demandKwh) },
                    { key: 'generation', label: 'Potential PV', color: '#7cf04a', values: bundle.energy.months.map((month) => month.potentialGenerationKwh) },
                    { key: 'self-use', label: 'Self-use', color: '#1d8c50', values: bundle.energy.months.map((month) => month.selfUseKwh) },
                    { key: 'import', label: 'Grid import', color: '#ed9c42', values: bundle.energy.months.map((month) => month.gridImportKwh) },
                  ]}
                  format={(value) => f.number(value, 0)}
                  caption={bundle.energy.loadProfileAssumed ? 'Four-block daily load profile is synthetic and assumed; measured interval data was not supplied.' : 'Monthly demand follows the supplied scenario input.'}
                />
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-ink">Illustrative bill and tariff model</h3>
                  <dl className="divide-y divide-border rounded-lg border border-border text-sm">
                    <div className="flex justify-between gap-3 px-3 py-2"><dt>Baseline annual bill</dt><dd className="font-medium tabular-nums">{f.rm(bundle.tariff.annualBaselineBillRm, 0)}</dd></div>
                    <div className="flex justify-between gap-3 px-3 py-2"><dt>Post-solar model bill</dt><dd className="font-medium tabular-nums">{f.rm(bundle.tariff.annualModelBillRm, 0)}</dd></div>
                    <div className="flex justify-between gap-3 px-3 py-2"><dt>Avoided retail energy</dt><dd className="font-medium tabular-nums">{f.rm(bundle.tariff.annualAvoidedRetailRm, 0)}</dd></div>
                    <div className="flex justify-between gap-3 px-3 py-2"><dt>Export credit</dt><dd className="font-medium tabular-nums">{f.rm(bundle.tariff.annualExportCreditRm, 0)}</dd></div>
                  </dl>
                  <p className="mt-2 text-xs text-muted">{bundle.tariff.creditMode === 'HYPOTHETICAL_SENSITIVITY' ? 'Hypothetical credit sensitivity; excluded from base returns.' : 'Base case applies no unverified export credit.'} Tariff is an illustrative energy-only model; non-avoidable charges remain.</p>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-lg bg-surface-sunken p-3"><span className="text-muted">Layout panels checked</span><p className="mt-1 font-semibold text-ink">{bundle.layout?.checkedPanels ?? 'Not applicable'}</p></div>
                    <div className="rounded-lg bg-surface-sunken p-3"><span className="text-muted">Geometry validation</span><p className="mt-1 font-semibold text-ink">{bundle.layout ? bundle.layout.valid ? 'No local conflicts' : `${bundle.layout.conflicts.length} conflict(s)` : 'No installation proposed'}</p></div>
                  </div>
                </div>
              </div>
              {pathways.status === 'error' ? <ErrorState error={pathways.error} onRetry={pathways.reload} /> : (
                <div>
                  <div className="mb-2 flex items-baseline justify-between gap-3"><h3 className="text-sm font-semibold text-ink">Recommended pathways</h3><span className="text-xs text-muted">Diverse deterministic lanes; conditions remain visible</span></div>
                  {pathways.status === 'loading' || pathways.status === 'idle' ? <LoadingBlock rows={2} /> : pathways.data.recommendations.length === 0 ? <p className="rounded-lg bg-surface-sunken p-3 text-sm text-muted">No comparable pathway currently meets the ranking constraints. Review the other options and blockers.</p> : (
                    <div className="space-y-3">
                      {pathways.data.baseline && <article className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface-sunken p-3"><div><strong className="text-sm text-ink">Baseline comparison · {pathways.data.baseline.scenarioId}</strong><p className="mt-1 text-xs text-muted">No proposed solar installation. Annual net {f.rm(pathways.data.baseline.yearOneNetBenefitRm, 0)} · NPV {f.rm(pathways.data.baseline.npvRm, 0)}.</p></div><Button size="sm" variant="secondary" onClick={() => selectScenario(project.id, pathways.data.baseline!.scenarioId)}>Compare baseline</Button></article>}
                      <div className="grid gap-3 md:grid-cols-3">
                        {pathways.data.recommendations.map((pathway) => (
                          <article key={pathway.scenarioId} className={`rounded-lg border p-3 ${pathway.scenarioId === selectedScenarioId ? 'border-accent-strong bg-accent/5' : 'border-border'}`}>
                            <div className="flex items-center justify-between gap-2"><h4 className="font-semibold text-ink">{pathway.label}</h4><Badge tone="neutral">#{pathway.rank}</Badge></div>
                            <p className="mt-1 text-xs text-muted">{pathway.reason}</p>
                            <dl className="mt-3 space-y-1 text-xs"><div className="flex justify-between gap-2"><dt>Upfront</dt><dd>{f.rm(pathway.upfrontRm, 0)}</dd></div><div className="flex justify-between gap-2"><dt>Year one net</dt><dd>{f.rm(pathway.yearOneNetBenefitRm, 0)}</dd></div><div className="flex justify-between gap-2"><dt>NPV</dt><dd>{f.rm(pathway.npvRm, 0)}</dd></div></dl>
                            <Button size="sm" className="mt-3 w-full" variant={pathway.scenarioId === selectedScenarioId ? 'primary' : 'secondary'} onClick={() => selectScenario(project.id, pathway.scenarioId)}>{pathway.scenarioId === selectedScenarioId ? 'Selected pathway' : 'Explore pathway'}</Button>
                          </article>
                        ))}
                      </div>
                    </div>
                  )}
                  {pathways.status === 'success' && pathways.data.otherOptions.length > 0 && (
                    <details className="mt-3 rounded-lg border border-border px-3 py-2"><summary className="cursor-pointer text-sm font-medium text-ink">Other options and feasibility matrix ({pathways.data.otherOptions.length})</summary><div className="mt-2 overflow-x-auto"><table className="w-full min-w-[760px] text-left text-xs" aria-label="Technology, policy, funding, procurement and incentive feasibility matrix"><thead className="bg-surface-sunken text-muted"><tr>{['Option', 'Technology', 'Regulation', 'Funding', 'Procurement', 'Incentives', 'Disposition'].map((heading) => <th key={heading} className="px-2 py-2 font-medium">{heading}</th>)}</tr></thead><tbody className="divide-y divide-border">{pathways.data.otherOptions.map((item) => <tr key={item.scenarioId}><th scope="row" className="px-2 py-2 font-medium text-ink">{item.label}<p className="max-w-64 font-normal text-muted">{item.explanation}</p></th>{(['technology', 'regulation', 'funding', 'procurement', 'incentives'] as const).map((axis) => <td key={axis} className="px-2 py-2 align-top"><span className="font-medium text-ink">{title(item.dimensions[axis].status)}</span><p className="mt-1 max-w-48 text-muted">{item.dimensions[axis].summary}</p></td>)}<td className="px-2 py-2">{item.status.toLowerCase()}</td></tr>)}</tbody></table></div></details>
                  )}
                </div>
              )}
              <div className="grid gap-4 xl:grid-cols-2">
                <div><h3 className="mb-2 text-sm font-semibold text-ink">Current blockers and evidence</h3>{bundle.blockers.length ? <ul className="space-y-2">{bundle.blockers.map((blocker) => <li key={blocker.id} className="rounded-lg border border-border p-3"><div className="flex flex-wrap items-center gap-2"><Badge tone={blocker.severity === 'BLOCKING' ? 'danger' : 'warning'}>{blocker.severity.toLowerCase()}</Badge><strong className="text-sm text-ink">{blocker.category}</strong><span className="text-xs text-muted">Owner: {blocker.ownerRole}</span></div><p className="mt-1 text-xs text-muted">{'reason' in blocker ? blocker.reason : 'Evidence or review is required before commitment.'}</p><p className="mt-1 text-xs text-muted">Evidence: {blocker.requiredEvidence.join('; ')}</p><p className="mt-1 text-xs text-ink">Next: {blocker.nextActions.join(' ')}</p></li>)}</ul> : <p className="text-sm text-muted">No derived blockers for this scenario. This does not imply official approval.</p>}</div>
                <div><h3 className="mb-2 text-sm font-semibold text-ink">What the model still needs</h3><ul className="space-y-1 text-sm text-muted">{bundle.limitations.slice(0, 7).map((limitation) => <li key={limitation} className="list-disc pl-1">{limitation}</li>)}</ul></div>
              </div>
              <div className="flex flex-wrap gap-2 border-t border-border pt-4"><ButtonLink to={`/app/projects/${project.id}/studio`} variant="secondary">Open Studio</ButtonLink><ButtonLink to={`/app/projects/${project.id}/policy`} variant="secondary">Policy Centre</ButtonLink><ButtonLink to={`/app/projects/${project.id}/finance`} variant="primary">Finance Hub</ButtonLink></div>
            </div>
          )}
        </CardBody>
      </Card>
    </section>
  );
}
