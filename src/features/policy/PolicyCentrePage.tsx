import { PolicyImpactNotice } from '@/features/policy/PolicyImpactNotice';
import { useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import type { ProjectSummary } from '@/contracts/domain';
import type { ScenarioDraftInput } from '@/services/contracts/ServiceAdapter';
import { services } from '@/services';
import { useAsync } from '@/hooks/useAsync';
import { useP02ScenarioDraft } from '@/hooks/useP02ScenarioDraft';
import { useProjects } from '@/stores/projects';
import { useAssessment } from '@/stores/assessment';
import { useFormat, useT } from '@/i18n';
import { Badge } from '@/components/ui/Badge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Card, CardBody, CardHeader, PageHeader } from '@/components/ui/Card';
import { SelectInput, TextInput } from '@/components/ui/Field';
import { SimulationBanner } from '@/components/evidence/SimulationBanner';
import { EmptyState, ErrorState, LoadingBlock } from '@/components/feedback/States';

const groups = [
  { value: 'ALL', label: 'All programmes' },
  { value: 'Solar ATAP', label: 'Solar ATAP' },
  { value: 'SELCO', label: 'SELCO' },
  { value: 'GET / Greenpath', label: 'GET / Greenpath' },
  { value: 'PPA / Leasing', label: 'PPA / Leasing' },
  { value: 'GITA / GITE', label: 'GITA / GITE' },
];

export default function PolicyCentrePage() {
  const project = useOutletContext<ProjectSummary>();
  const f = useFormat();
  const t = useT();
  const selectedScenarioId = useProjects((state) => state.scenarioSelections[project.id] ?? project.selectedScenarioId);
  const assessmentDraft = useAssessment((state) => state.drafts[project.id]);
  const versions = useAsync((_signal) => services.listPolicyVersions(), [], true);
  const [query, setQuery] = useState('');
  const [program, setProgram] = useState('ALL');
  const [networkCapValue, setNetworkCapValue] = useState('');
  const [networkCapError, setNetworkCapError] = useState('');
  const [override, setOverride] = useState<ScenarioDraftInput>();
  const [revisionBump, setRevisionBump] = useState(0);
  const scenario = useP02ScenarioDraft(project.id, selectedScenarioId, assessmentDraft, override, revisionBump);
  useEffect(() => { setOverride(undefined); setRevisionBump(0); setNetworkCapValue(''); setNetworkCapError(''); }, [project.id, selectedScenarioId]);
  const bundle = scenario.evaluation.response?.evaluation;
  const originalInput = scenario.scenarioInput;
  const selectedIds = override?.policyVersionIds ?? originalInput?.policyVersionIds ?? [];
  const filtered = useMemo(() => {
    if (versions.status !== 'success') return [];
    const text = query.trim().toLowerCase();
    return versions.data.filter((version) => (program === 'ALL' || version.programme === program) && (!text || [version.id, version.programme, version.authority, version.jurisdiction, ...version.ruleSummaries].join(' ').toLowerCase().includes(text)));
  }, [versions.status, versions.status === 'success' ? versions.data : null, query, program]);

  function editPolicySelection(ids: string[]) {
    if (!originalInput) return;
    const next = structuredClone(override ?? originalInput);
    next.policyVersionIds = ids;
    const schemes = ids.map(id => versions.status === 'success' ? versions.data.find(version => version.id === id)?.ruleSetId ?? id : id);
    next.financeInput.energy.exportArrangement = schemes.includes('SELCO-2026') ? 'SELCO' : schemes.includes('ATAP-2026') ? 'ATAP' : 'NO_EXPORT';
    setOverride(next);
    setRevisionBump((value) => value + 1);
  }

  function simulateConsent() {
    if (!originalInput) return;
    const next = structuredClone(override ?? originalInput);
    next.policyInput.consent = 'GRANTED';
    next.policyInput.propertyRightsVerified = true;
    setOverride(next);
    setRevisionBump((value) => value + 1);
  }

  function simulateNetworkCap() {
    if (!originalInput) return;
    const value = networkCapValue.trim() === '' ? null : Number(networkCapValue);
    if (value !== null && (!Number.isFinite(value) || value < 0)) {
      setNetworkCapError('Enter a finite non-negative network capacity, or leave it blank for unknown.');
      return;
    }
    setNetworkCapError('');
    const next = structuredClone(override ?? originalInput);
    next.policyInput.networkCapKwac = value;
    setOverride(next);
    setRevisionBump((revision) => revision + 1);
  }

  if (versions.status === 'loading' || versions.status === 'idle' || scenario.base.status === 'loading' || scenario.base.status === 'idle') return <LoadingBlock rows={6} />;
  if (versions.status === 'error') return <ErrorState error={versions.error} onRetry={versions.reload} />;
  if (scenario.base.status === 'error') return <ErrorState error={scenario.base.error} onRetry={scenario.base.reload} />;
  if (!originalInput) return <EmptyState title="Policy screening unavailable" body="The service adapter has no scenario input for this project." />;

  return (
    <div>
      <PageHeader eyebrow={`${project.name} · ${selectedScenarioId}`} title={t('nav.policy')} description="Explore the supplied policy register, inspect rule traces and see what evidence remains. Screening is preliminary and never records official approval." actions={<ButtonLink to={`/app/projects/${project.id}/finance`}>Finance Hub</ButtonLink>} />
      <PolicyImpactNotice updates={scenario.policyUpdates} onReevaluate={() => { setOverride(undefined); scenario.applyPolicyUpdates(); }} />
      {override && <SimulationBanner kind="warning">This is an isolated policy exploration draft. It does not change the assessment answers, real consent, historical evaluation or any approval record.</SimulationBanner>}
      {scenario.evaluation.status === 'loading' || !bundle ? <div className="my-5"><LoadingBlock rows={4} /></div> : (
        <div className="mb-5 grid gap-3 md:grid-cols-4">
          <Metric label="Screening" value={bundle.result.screening.replaceAll('_', ' ').toLowerCase()} />
          <Metric label="Commit readiness" value={bundle.result.readyToCommit ? 'Prerequisites recorded' : 'Not ready'} />
          <Metric label="Selected policy versions" value={String(selectedIds.length)} />
          <Metric label="Open blockers" value={String(bundle.blockers.length)} />
        </div>
      )}
      <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(360px,0.8fr)]">
        <Card data-tour="policy-register">
          <CardHeader title={t('p02.policyRegister')} subtitle={`${filtered.length} of ${versions.data.length} versioned policy records`} />
          <CardBody className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <TextInput label="Search policies" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Programme, authority or clause summary" />
              <SelectInput label="Programme filter" value={program} onChange={(event) => setProgram(event.target.value)} options={groups} />
            </div>
            <div className="space-y-2">
              {filtered.map((version) => {
                const checked = selectedIds.includes(version.id);
                const checkboxId = `policy-${version.id}`;
                return (
                  <article key={version.id} className={`rounded-lg border p-3 ${checked ? 'border-accent-strong bg-accent/5' : 'border-border'}`}>
                    <div className="flex flex-wrap items-start gap-3">
                      <input id={checkboxId} type="checkbox" checked={checked} onChange={(event) => editPolicySelection(event.target.checked ? [...selectedIds, version.id] : selectedIds.filter((id) => id !== version.id))} className="mt-1 h-4 w-4 accent-[var(--color-accent-strong)]" />
                      <div className="min-w-0 flex-1">
                        <label htmlFor={checkboxId} className="cursor-pointer font-semibold text-ink">{version.programme} <span className="font-normal text-muted">· {version.id}</span></label>
                        <p className="mt-1 text-xs text-muted">{version.authority} · {version.jurisdiction ?? 'Jurisdiction not specified'} · Effective {version.effectiveFrom ?? 'date not supplied'}</p>
                        <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-muted">{version.ruleSummaries.map((rule) => <li key={rule}>{rule}</li>)}</ul>
                        <p className="mt-2 text-xs"><span className="font-medium text-ink">Verification:</span> <span className="text-muted">{version.verificationState.replaceAll('_', ' ').toLowerCase()}</span></p>
                        {version.sourceUrl && <a className="mt-1 inline-block text-xs text-accent-strong underline" href={version.sourceUrl} target="_blank" rel="noreferrer">Open source record</a>}
                      </div>
                      <Badge tone={version.verificationState === 'SOURCE_CHECKED_PARTIAL' ? 'warning' : 'neutral'}>{version.verificationState === 'SOURCE_CHECKED_PARTIAL' ? 'Partial source check' : 'Manual review'}</Badge>
                    </div>
                  </article>
                );
              })}
              {filtered.length === 0 && <p className="rounded-lg bg-surface-sunken p-4 text-sm text-muted">No policy records match the current filters.</p>}
            </div>
            <div className="flex flex-wrap gap-2 border-t border-border pt-4">
              <Button onClick={() => setRevisionBump((value) => value + 1)}>Reevaluate selected policies</Button>
              <Button variant="secondary" disabled={!override} onClick={() => { setOverride(undefined); setRevisionBump((value) => value + 1); }}>{t('p02.resetExploration')}</Button>
              <ButtonLink to="/admin/policies" variant="secondary">Policy administration</ButtonLink>
            </div>
          </CardBody>
        </Card>
        <div className="min-w-0 space-y-5">
          <Card>
            <CardHeader title={t('p02.trace')} subtitle="Actual inputs are shown beside each expected condition." />
            <CardBody>
              {scenario.evaluation.status === 'error' ? <ErrorState error={scenario.evaluation.error} onRetry={() => scenario.base.reload()} /> : !bundle ? <LoadingBlock rows={3} /> : bundle.policy.ruleTrace.length === 0 ? <p className="text-sm text-muted">No programme selected. Select one or more records to run screening.</p> : (
                <div className="space-y-2">{bundle.policy.ruleTrace.map((rule) => <article key={`${rule.versionId}-${rule.ruleId}`} className="rounded-lg border border-border p-3"><div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-sm text-ink">{rule.ruleId}</strong><Badge tone={rule.status === 'PASS' ? 'success' : rule.status === 'FAIL' ? 'danger' : 'warning'}>{rule.status.toLowerCase()}</Badge></div><p className="mt-1 text-xs text-muted">Actual: {rule.actual} · Expected: {rule.expected}</p><p className="mt-1 text-xs text-ink">{rule.explanation}</p>{rule.requiredEvidence.length > 0 && <p className="mt-1 text-xs text-muted">Required evidence: {rule.requiredEvidence.join('; ')}</p>}<p className="mt-1 text-[11px] text-subtle">{rule.authority} · {rule.versionId}</p></article>)}</div>
              )}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title={t('p02.counterfactual')} subtitle="Simulated facts do not update the underlying assessment." />
            <CardBody className="space-y-3">
              <p className="text-sm text-muted">For rented sites, explore the effect of hypothetical written consent and verified property rights. Lease dates, policy evidence, utility study and financing remain independent prerequisites.</p>
              <Button onClick={simulateConsent}>Simulate consent and property evidence</Button>
              <TextInput label="Hypothetical network cap (kWac)" type="number" min={0} step={1} value={networkCapValue} onChange={(event) => setNetworkCapValue(event.target.value)} hint="Leave blank to keep the network cap unknown." error={networkCapError || null} />
              <Button variant="secondary" onClick={simulateNetworkCap}>Apply hypothetical network cap</Button>
              {bundle?.blockers.filter((blocker) => blocker.category.toLowerCase().includes('geometry') || blocker.category.toLowerCase().includes('spatial')).map((blocker) => <p key={blocker.id} className="rounded-lg bg-surface-sunken p-2 text-xs text-muted">Map/Studio reference {blocker.id}: {blocker.reason}</p>)}
              <p className="text-xs text-subtle">Tariff and programme details remain conditional until current source and applicability review is recorded.</p>
            </CardBody>
          </Card>
          {bundle && <Card><CardHeader title="Programme compatibility" /><CardBody className="space-y-2 text-sm"><Badge tone={bundle.compatibility.status === 'INELIGIBLE' ? 'danger' : bundle.compatibility.status === 'ELIGIBLE' ? 'success' : 'warning'}>{bundle.compatibility.status.replaceAll('_', ' ').toLowerCase()}</Badge>{bundle.compatibility.conflicts.map(item => <p key={item.explanation} className="text-danger">{item.explanation}</p>)}{bundle.compatibility.unknowns.map(item => <p key={item} className="text-muted">{item}</p>)}</CardBody></Card>}
          <Card>
            <CardHeader title={t('p02.blockers')} />
            <CardBody className="space-y-2">
              {!bundle ? <LoadingBlock rows={2} /> : bundle.blockers.length === 0 ? <p className="text-sm text-muted">No derived blockers in this result. That does not imply approval.</p> : bundle.blockers.map((blocker) => <div key={blocker.id} className="rounded-lg border border-border p-3"><div className="flex items-center gap-2"><Badge tone={blocker.severity === 'BLOCKING' ? 'danger' : 'warning'}>{blocker.severity.toLowerCase()}</Badge><strong className="text-sm text-ink">{blocker.category}</strong></div><p className="mt-1 text-xs text-muted">{blocker.reason}</p><p className="mt-1 text-xs text-muted">Owner: {blocker.ownerRole} · Next: {blocker.nextActions.join(' ')}</p></div>)}
            </CardBody>
          </Card>
        </div>
      </div>
      {bundle && <p className="mt-4 text-xs text-muted">Annual avoided emissions use physical on-site self-use only: {f.number(bundle.emissions.avoidedLocationBasedTco2e, 2)} tCO₂e (grid factor {f.number(bundle.emissions.gridFactorKgPerKwh, 2)} kg/kWh). GET certificate claims never reduce physical grid import or location-based emissions.</p>}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg border border-border bg-surface p-3"><div className="text-xs text-muted">{label}</div><div className="mt-1 text-sm font-semibold capitalize text-ink">{value}</div></div>;
}
