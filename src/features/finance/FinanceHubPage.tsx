import { PolicyImpactNotice } from '@/features/policy/PolicyImpactNotice';
import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { useOutletContext } from 'react-router-dom';
import type { ProjectSummary } from '@/contracts/domain';
import type { FinanceInput, FinancingModel } from '@/domain/finance/calculations';
import type { ScenarioDraftInput } from '@/services/contracts/ServiceAdapter';
import { services } from '@/services';
import { useAsync } from '@/hooks/useAsync';
import { useP02ScenarioDraft } from '@/hooks/useP02ScenarioDraft';
import { clearScenarioDraft, saveScenarioDraft } from '@/stores/p02Drafts';
import { useProjects } from '@/stores/projects';
import { useAssessment } from '@/stores/assessment';
import { useFormat } from '@/i18n';
import { Badge } from '@/components/ui/Badge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Card, CardBody, CardHeader, PageHeader } from '@/components/ui/Card';
import { SelectInput, TextInput as SharedTextInput } from '@/components/ui/Field';
import { ChartWithTable } from '@/components/evidence/ChartWithTable';
import { SimulationBanner } from '@/components/evidence/SimulationBanner';
import { EmptyState, ErrorState, LoadingBlock } from '@/components/feedback/States';

const numberValue = (value: string, current: number): number => {
  if (value.trim() === '') return current;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : current;
};

export default function FinanceHubPage() {
  const project = useOutletContext<ProjectSummary>();
  const f = useFormat();
  const selectedScenarioId = useProjects((state) => state.scenarioSelections[project.id] ?? project.selectedScenarioId);
  const selectScenario = useProjects((state) => state.selectScenario);
  const assessmentDraft = useAssessment((state) => state.drafts[project.id]);
  const [revisionBump, setRevisionBump] = useState(0);
  const scenario = useP02ScenarioDraft(project.id, selectedScenarioId, assessmentDraft, undefined, revisionBump);
  const pathways = useAsync((_signal) => services.enumeratePathways(project.id, scenario.scenarioInput?.objective, scenario.scenarioInput ? { scenarioId: selectedScenarioId, input: scenario.scenarioInput } : undefined), [project.id, selectedScenarioId, scenario.request?.inputHash], !!project.id);
  const futureCases = useAsync((_signal) => services.getFutureDemandCases(project.id), [project.id], project.mode === 'FUTURE');
  const currentBundle = scenario.evaluation.response?.evaluation;
  const lastBundle = useRef(currentBundle);
  if (currentBundle) lastBundle.current = currentBundle;
  const bundle = currentBundle ?? (lastBundle.current?.projectId === project.id && lastBundle.current?.scenarioId === selectedScenarioId ? lastBundle.current : undefined);
  const calculating = scenario.evaluation.status === 'loading' || scenario.evaluation.status === 'idle';
  const original = useAsync(() => services.evaluateScenario({ projectId: project.id, scenarioId: selectedScenarioId, revision: 1, inputHash: 'FIXTURE' }), [project.id, selectedScenarioId]);
  const originalEvaluation = original.status === 'success' ? original.data.evaluation : undefined;

  function updateFinance(change: (input: FinanceInput) => void) {
    if (!scenario.scenarioInput) return;
    const next = structuredClone(scenario.scenarioInput);
    change(next.financeInput);
    saveScenarioDraft(project.id, selectedScenarioId, next);
    setRevisionBump((value) => value + 1);
  }

  function updateInput(change: (input: ScenarioDraftInput) => void) {
    if (!scenario.scenarioInput) return;
    const next = structuredClone(scenario.scenarioInput);
    change(next);
    saveScenarioDraft(project.id, selectedScenarioId, next);
    setRevisionBump((value) => value + 1);
  }

  const input = scenario.scenarioInput;
  if (scenario.base.status === 'loading' || scenario.base.status === 'idle') return <LoadingBlock rows={6} />;
  if (scenario.base.status === 'error') return <ErrorState error={scenario.base.error} onRetry={scenario.base.reload} />;
  if (!input) return <EmptyState title="Finance model unavailable" body="The current service adapter has no typed scenario input for this project." />;
  if (!bundle && scenario.evaluation.status === 'error') return <ErrorState error={scenario.evaluation.error} onRetry={() => scenario.base.reload()} />;
  if (!bundle) return <LoadingBlock rows={6} />;

  const finance = bundle.finance;
  const annual = finance.annualCashflows;
  const categories = annual.map((_, index) => `Year ${index}`);
  let cumulative = 0;
  const cumulativeEquity = annual.map((flow) => {
    cumulative = flow === null ? Number.NaN : cumulative + flow;
    return Number.isFinite(cumulative) ? cumulative : null;
  });

  return (
    <div>
      <PageHeader eyebrow={`${project.name} · ${selectedScenarioId}`} title="Finance Hub" description="Compare illustrative financing pathways and recalculate lifecycle cashflows from the shared scenario inputs." actions={<ButtonLink to={`/app/projects/${project.id}/policy`}>Policy Centre</ButtonLink>} />
      {calculating && <p role="status" className="mb-3 text-sm text-muted">Recalculating — displayed results are from the previous accepted revision. Inputs remain editable.</p>}
      {scenario.evaluation.status === 'error' && <div className="mb-4"><ErrorState error={scenario.evaluation.error} onRetry={() => setRevisionBump(value => value + 1)} /></div>}
      <PolicyImpactNotice updates={scenario.policyUpdates} onReevaluate={scenario.applyPolicyUpdates} />
      {scenario.edited && <SimulationBanner kind="warning">Edited financial draft · revision {scenario.request?.revision}. Recalculated values are separate from canonical results and do not constitute a bank offer.</SimulationBanner>}
      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="System CAPEX" value={f.rm(finance.systemCapexRm, 0)} />
        <Metric label="Deployable cash" value={f.rm(finance.deployableCapitalRm, 0)} />
        <Metric label="Upfront equity" value={f.rm(finance.upfrontRm, 0)} />
        <Metric label="Funding gap" value={finance.fundingGapRm === null ? 'Unknown' : f.rm(finance.fundingGapRm, 0)} tone={finance.fundingGapRm && finance.fundingGapRm > 0 ? 'danger' : 'neutral'} />
        <Metric label="Gross energy benefit · year one" value={f.rm(finance.timeline[0]?.avoidedRm, 0)} />
        <Metric label="Net benefit · year one" value={f.rm(finance.yearOneNetBenefitRm, 0)} />
        <Metric label="Monthly debt service" value={f.rm(finance.monthlyDebtRm, 0)} />
        <Metric label="Project NPV" value={f.rm(finance.npvRm, 0)} />
        <Metric label="25-year ROI" value={finance.roi25Pct === null ? 'N/A · requires complete 25-year cashflows' : `${f.number(finance.roi25Pct, 1)}%`} />
        <Metric label="Payback" value={finance.paybackYears === null ? `N/A · ${finance.paybackNotAvailableReason}` : `${f.number(finance.paybackYears, 2)} years`} />
        <Metric label="IRR" value={finance.irrPercent === null ? `N/A · ${finance.irrNotAvailableReason}` : `${f.number(finance.irrPercent, 2)}%`} />
        <Metric label="Project-only DSCR proxy" value={finance.projectOnlyDscrProxy === null ? 'N/A' : `${f.number(finance.projectOnlyDscrProxy, 2)}×`} />
        <Metric label="Affordability" value={finance.budgetFeasible === null ? 'Unknown' : finance.budgetFeasible ? 'Within deployable capital' : 'Budget shortfall'} tone={finance.budgetFeasible === false ? 'danger' : 'neutral'} />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(340px,0.8fr)]">
        <div className="space-y-5">
          <Card>
            <CardHeader title="Interactive financial simulator" subtitle="Edit assumptions to recalculate energy, affordability and lifecycle cashflows. Unknown values stay unknown." actions={<Button size="sm" variant="secondary" onClick={() => { clearScenarioDraft(project.id, selectedScenarioId); setRevisionBump((value) => value + 1); }}>Reset to scenario inputs</Button>} />
            <CardBody className="grid gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
              <TextInput label="PV capacity (kWp DC)" type="number" min={0} step={10} value={input.financeInput.energy.generation.capacityKwp ?? ''} onChange={(event) => updateInput((next) => { const value = numberValue(event.target.value, next.financeInput.energy.generation.capacityKwp ?? 0); const old = next.financeInput.energy.generation.capacityKwp ?? 0; const ratio = old > 0 ? (next.financeInput.energy.inverterCapacityKwac ?? old * 0.9) / old : 0.9; next.financeInput.energy.generation.capacityKwp = value; next.financeInput.energy.inverterCapacityKwac = value * ratio; next.policyInput.acCapacityKw = value * ratio; next.financeInput.systemCapexRm = undefined; next.layoutDraft = undefined; })} />
              <TextInput label="Annual electricity demand (kWh)" type="number" min={0} step={10000} value={input.financeInput.energy.annualDemandKwh ?? ''} onChange={(event) => updateInput((next) => { const value = numberValue(event.target.value, next.financeInput.energy.annualDemandKwh ?? 0); const previous = next.financeInput.energy.annualDemandKwh ?? 0; next.financeInput.energy.annualDemandKwh = value; next.financeInput.energy.monthlyDemandKwh = previous > 0 && next.financeInput.energy.monthlyDemandKwh ? next.financeInput.energy.monthlyDemandKwh.map((month) => month * value / previous) : Array(12).fill(value / 12); })} />
              <TextInput label="Mean/declared demand (kW)" type="number" min={0} step={10} value={input.policyInput.meanOrDeclaredDemandKw ?? ''} onChange={(event) => updateInput((next) => { next.policyInput.meanOrDeclaredDemandKw = numberValue(event.target.value, next.policyInput.meanOrDeclaredDemandKw ?? 0); })} />
              {project.mode === 'FUTURE' && futureCases.status === 'success' && <SelectInput label="Future development demand case" value={String(input.financeInput.energy.annualDemandKwh ?? '')} onChange={(event) => { const selected = futureCases.data.find((item) => String(item.demandKwh) === event.target.value); if (!selected) return; updateInput((next) => { const old = next.financeInput.energy.annualDemandKwh ?? 0; next.financeInput.energy.annualDemandKwh = selected.demandKwh; next.financeInput.energy.monthlyDemandKwh = old > 0 && next.financeInput.energy.monthlyDemandKwh ? next.financeInput.energy.monthlyDemandKwh.map((month) => month * selected.demandKwh / old) : Array(12).fill(selected.demandKwh / 12); next.policyInput.meanOrDeclaredDemandKw = selected.declaredMdKwAssumed; }); }} options={futureCases.data.map((item, index) => ({ value: String(item.demandKwh), label: `${['Low', 'Base', 'High'][index] ?? 'Demand'} · ${f.number(item.demandKwh, 0)} kWh/year · MD ${f.number(item.declaredMdKwAssumed, 0)} kW` }))} />}
              <TextInput label="Available cash (RM)" type="number" min={0} step={10000} value={input.financeInput.financingCashRm ?? ''} onChange={(event) => updateFinance((draft) => { draft.financingCashRm = numberValue(event.target.value, draft.financingCashRm ?? 0); })} />
              <TextInput label="Operating reserve (RM)" type="number" min={0} step={10000} value={input.financeInput.operatingReserveRm ?? ''} onChange={(event) => updateFinance((draft) => { draft.operatingReserveRm = numberValue(event.target.value, draft.operatingReserveRm ?? 0); })} />
              <TextInput label="Approved equity budget (RM)" type="number" min={0} step={10000} value={input.financeInput.approvedEquityBudgetRm ?? ''} onChange={(event) => updateFinance((draft) => { draft.approvedEquityBudgetRm = numberValue(event.target.value, draft.approvedEquityBudgetRm ?? 0); })} />
              <TextInput label="CAPEX (RM/kWp)" type="number" min={0} step={100} value={input.financeInput.assumptions.capexRmPerKwp} onChange={(event) => updateFinance((draft) => { draft.assumptions.capexRmPerKwp = numberValue(event.target.value, draft.assumptions.capexRmPerKwp); draft.systemCapexRm = undefined; })} />
              <TextInput label="Loan interest (% nominal annual)" type="number" min={0} max={100} step={0.1} value={input.financeInput.assumptions.loanAnnualRate * 100} onChange={(event) => updateFinance((draft) => { draft.assumptions.loanAnnualRate = numberValue(event.target.value, draft.assumptions.loanAnnualRate * 100) / 100; })} />
              <TextInput label="Loan fraction (%)" type="number" min={0} max={100} step={1} value={input.financeInput.assumptions.loanFraction * 100} onChange={(event) => updateFinance((draft) => { draft.assumptions.loanFraction = numberValue(event.target.value, draft.assumptions.loanFraction * 100) / 100; })} />
              <TextInput label="Loan term (months)" type="number" min={1} step={12} value={input.financeInput.assumptions.loanMonths} onChange={(event) => updateFinance((draft) => { draft.assumptions.loanMonths = Math.max(1, Math.round(numberValue(event.target.value, draft.assumptions.loanMonths))); })} />
              <TextInput label="Avoidable energy rate (RM/kWh)" type="number" min={0} step={0.01} value={input.financeInput.assumptions.avoidableRateRmPerKwh ?? ''} onChange={(event) => updateFinance((draft) => { draft.assumptions.avoidableRateRmPerKwh = numberValue(event.target.value, draft.assumptions.avoidableRateRmPerKwh ?? 0); })} />
              <TextInput label="PPA price (RM/kWh)" type="number" min={0} step={0.01} value={input.financeInput.assumptions.ppaRateRmPerKwh} onChange={(event) => updateFinance((draft) => { draft.assumptions.ppaRateRmPerKwh = numberValue(event.target.value, draft.assumptions.ppaRateRmPerKwh); })} />
              <TextInput label="GET premium (RM/kWh)" type="number" min={0} step={0.01} value={input.financeInput.assumptions.procurementPremiumRmPerKwh} onChange={(event) => updateFinance((draft) => { draft.assumptions.procurementPremiumRmPerKwh = numberValue(event.target.value, draft.assumptions.procurementPremiumRmPerKwh); })} />
              <SelectInput label="Solar resource case" value={String(input.financeInput.energy.generation.weatherFactor ?? 1)} onChange={(event) => updateFinance((draft) => { draft.energy.generation.weatherFactor = Number(event.target.value); })} options={[{ value: '0.8', label: 'Conservative (0.8×)' }, { value: '1', label: 'Expected (1.0×)' }, { value: '1.1', label: 'Optimistic (1.1×)' }]} />
              <TextInput label="Discount rate (%)" type="number" min={0} max={100} step={0.1} value={input.financeInput.assumptions.discountRate * 100} onChange={(event) => updateFinance((draft) => { draft.assumptions.discountRate = numberValue(event.target.value, draft.assumptions.discountRate * 100) / 100; })} />
              <TextInput label="Annual O&M fraction (%)" type="number" min={0} max={100} step={0.1} value={input.financeInput.assumptions.annualOmFraction * 100} onChange={(event) => updateFinance((draft) => { draft.assumptions.annualOmFraction = numberValue(event.target.value, draft.assumptions.annualOmFraction * 100) / 100; })} />
              <TextInput label="Replacement year" type="number" min={1} step={1} value={input.financeInput.assumptions.replacementYear ?? ''} onChange={(event) => updateFinance((draft) => { draft.assumptions.replacementYear = Math.max(1, Math.round(numberValue(event.target.value, draft.assumptions.replacementYear ?? 13))); })} />
              <TextInput label="Replacement cost (RM/kWp)" type="number" min={0} step={50} value={input.financeInput.assumptions.replacementRmPerKwp} onChange={(event) => updateFinance((draft) => { draft.assumptions.replacementRmPerKwp = numberValue(event.target.value, draft.assumptions.replacementRmPerKwp); })} />
              <label className="flex items-center gap-2 rounded-lg border border-border p-3 text-sm text-ink sm:col-span-2 lg:col-span-3"><input type="checkbox" checked={input.financeInput.includeHypotheticalCredits} onChange={(event) => updateFinance((draft) => { draft.includeHypotheticalCredits = event.target.checked; })} />Include hypothetical ATAP export-credit sensitivity; base-case export credit remains unverified.</label>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Lifecycle forecast" subtitle="Year 0–25 cashflows from the active finance model; export credit and contract expiry follow configured terms." />
            <CardBody className="space-y-5">
              <ChartWithTable title="Annual equity cashflow" unit="RM" categories={categories} series={[{ key: 'annual', label: 'Annual cashflow', color: '#1d8c50', values: annual }]} format={(value) => f.number(value, 0)} caption="Year 0 includes the initial equity outflow; positive annual amounts are modeled net benefits." />
              <ChartWithTable title="Cumulative equity cashflow" unit="RM" categories={categories} series={[{ key: 'cumulative', label: 'Cumulative cashflow', color: '#4a7de8', values: cumulativeEquity }]} format={(value) => f.number(value, 0)} caption={finance.paybackYears === null ? finance.paybackNotAvailableReason ?? 'Payback not available.' : `Break-even occurs at approximately ${f.number(finance.paybackYears, 2)} years.`} />
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full min-w-[940px] text-left text-xs"><thead className="bg-surface-sunken text-muted"><tr>{['Year', 'Generation (kWh)', 'Self-use (kWh)', 'Grid import (kWh)', 'Avoided retail (RM)', 'O&M (RM)', 'Debt (RM)', 'PPA (RM)', 'GET premium (RM)', 'Replacement (RM)', 'Net benefit (RM)', 'Cumulative cashflow (RM)'].map((heading) => <th key={heading} className="px-3 py-2 font-medium">{heading}</th>)}</tr></thead><tbody className="divide-y divide-border"><tr className="bg-surface-sunken"><th scope="row" className="px-3 py-2 font-medium">0 · Initial equity</th>{Array.from({ length: 9 }, (_, index) => <td key={index} className="px-3 py-2 text-muted">—</td>)}<td className="px-3 py-2">{annual[0] === null ? 'Unknown' : f.number(annual[0] ?? 0, 0)}</td><td className="px-3 py-2">{cumulativeEquity[0] === null ? 'Unknown' : f.number(cumulativeEquity[0] ?? 0, 0)}</td></tr>{finance.timeline.map((year) => <tr key={year.year}><td className="px-3 py-2">{year.year}</td><td className="px-3 py-2">{f.number(year.deliveredGenerationKwh, 0)}</td><td className="px-3 py-2">{f.number(year.selfUseKwh, 0)}</td><td className="px-3 py-2">{f.number(year.gridImportKwh, 0)}</td><td className="px-3 py-2">{f.number(year.avoidedRm, 0)}</td><td className="px-3 py-2">{f.number(year.omRm, 0)}</td><td className="px-3 py-2">{f.number(year.debtServiceRm, 0)}</td><td className="px-3 py-2">{f.number(year.ppaPaymentRm, 0)}</td><td className="px-3 py-2">{f.number(year.procurementPremiumRm, 0)}</td><td className="px-3 py-2">{f.number(year.replacementRm, 0)}</td><td className="px-3 py-2">{f.number(year.netBenefitRm, 0)}</td><td className="px-3 py-2">{f.number(year.cumulativeRm, 0)}</td></tr>)}</tbody></table>
              </div>
            </CardBody>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Financing pathway comparison" subtitle="Current assessment and financial assumptions use the same model horizon and explicit quote/evidence limits." />
            <CardBody className="space-y-3">
              {pathways.status === 'loading' || pathways.status === 'idle' ? <LoadingBlock rows={3} /> : pathways.status === 'error' ? <ErrorState error={pathways.error} onRetry={pathways.reload} /> : pathways.data.candidates.filter((candidate) => candidate.kind !== 'BASELINE' && candidate.kind !== 'UNSUPPORTED').map((candidate) => <article key={candidate.scenarioId} className={`rounded-lg border p-3 ${candidate.scenarioId === selectedScenarioId ? 'border-accent-strong bg-accent/5' : 'border-border'}`}><div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-sm text-ink">{candidate.label}</strong><Badge tone={candidate.budgetFeasible === false ? 'danger' : candidate.readyToCommit ? 'success' : 'warning'}>{candidate.budgetFeasible === false ? 'budget blocked' : candidate.screening.toLowerCase().replaceAll('_', ' ')}</Badge></div><div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-muted"><span>Upfront {f.rm(candidate.upfrontRm, 0)}</span><span>Year one net {f.rm(candidate.yearOneNetBenefitRm, 0)}</span><span>NPV {f.rm(candidate.npvRm, 0)}</span><span>{candidate.kind.toLowerCase()}</span></div><p className="mt-2 text-xs text-muted">{pathways.data.otherOptions.find((item) => item.scenarioId === candidate.scenarioId)?.explanation ?? pathways.data.recommendations.find((item) => item.scenarioId === candidate.scenarioId)?.reason ?? 'Comparison pathway.'}</p><Button size="sm" className="mt-2" onClick={() => selectScenario(project.id, candidate.scenarioId)}>{candidate.scenarioId === selectedScenarioId ? 'Active scenario' : 'Load pathway'}</Button></article>)}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Weather/resource sensitivity" subtitle="Recomputed with the canonical factors; it is not a weather forecast." />
            <CardBody className="space-y-2">{bundle.sensitivities.map((item) => <div key={item.label} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3"><div><strong className="text-sm text-ink">{item.label.toLowerCase()}</strong><p className="text-xs text-muted">{item.explanation}</p></div><div className="text-right text-xs text-muted"><div>Year one net {f.rm(item.result.yearOneNetBenefitRm, 0)}</div><div>NPV {f.rm(item.result.npvRm, 0)}</div></div></div>)}</CardBody>
          </Card>
          <Card>
            <CardHeader title="Original versus current draft" />
            <CardBody className="space-y-2 text-sm">{originalEvaluation ? <><Row label="Original CAPEX" value={f.rm(originalEvaluation.finance.systemCapexRm, 0)} /><Row label="Current CAPEX" value={f.rm(finance.systemCapexRm, 0)} /><Row label="Original NPV" value={f.rm(originalEvaluation.finance.npvRm, 0)} /><Row label="Current NPV" value={f.rm(finance.npvRm, 0)} /><Row label="Revision" value={`${scenario.request?.revision ?? 1}`} /></> : <p className="text-muted">The canonical comparison is loading.</p>}{finance.projectOnlyDscrProxy !== null && <p className="border-t border-border pt-2 text-xs text-muted">Project-only DSCR proxy uses modeled avoided energy less modeled O&M and procurement premium over annual debt service. It is not the company’s lender DSCR.</p>}{finance.limitations.map((limitation) => <p key={limitation} className="text-xs text-muted">{limitation}</p>)}</CardBody>
          </Card>
          <Card data-p04-slot="funding-readiness"><CardHeader title="Funding and adoption handoff" /><CardBody><p className="text-sm text-muted">Funding applications, provider quotations and adoption tracking are not connected in this build. Keep the current scenario revision for a future financing review.</p><p className="mt-2 text-xs text-muted">No lender submission or external approval is performed.</p></CardBody></Card>
          <div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={() => updateInput((draft) => { draft.financeInput.financingModel = 'CASH' as FinancingModel; })}>Use cash model</Button><Button variant="secondary" onClick={() => updateInput((draft) => { draft.financeInput.financingModel = 'LOAN' as FinancingModel; })}>Use loan model</Button><Button variant="secondary" onClick={() => updateInput((draft) => { draft.financeInput.financingModel = 'PPA' as FinancingModel; draft.financeInput.energy.exportArrangement = 'SELCO'; draft.policyVersionIds = ['SELCO-2026']; })}>Simulate PPA</Button></div>
        </div>
      </div>
    </div>
  );
}

function Metric({ label, value, tone = 'neutral' }: { label: string; value: string; tone?: 'neutral' | 'danger' }) {
  return <div className="rounded-lg border border-border bg-surface p-3"><div className="text-xs text-muted">{label}</div><div className={`mt-1 text-sm font-semibold ${tone === 'danger' ? 'text-danger' : 'text-ink'}`}>{value}</div></div>;
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between gap-3"><span className="text-muted">{label}</span><strong className="text-ink">{value}</strong></div>;
}

/** Preserve partially typed numeric values and focus while asynchronous results change. */
function TextInput(props: ComponentProps<typeof SharedTextInput>) {
  const [text, setText] = useState(String(props.value ?? ''));
  const focused = useRef(false);
  useEffect(() => { if (!focused.current) setText(String(props.value ?? '')); }, [props.value]);
  return <SharedTextInput {...props} value={text}
    onFocus={event => { focused.current = true; props.onFocus?.(event); }}
    onBlur={event => { focused.current = false; setText(String(props.value ?? '')); props.onBlur?.(event); }}
    onChange={event => { setText(event.target.value); if (event.target.value.trim() !== '') props.onChange?.(event); }} />;
}
