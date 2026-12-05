/**
 * Evidence review (FR-019/020, TC-21–25): every input with its quality and
 * source, coverage summary, document-vs-manual conflict resolution, bill
 * demand chart, readiness checklist and the P02 result slot. Fixture KPIs
 * are shown only for unedited golden inputs; edits are reported honestly
 * as awaiting P02's calculation engine.
 */
import { useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { ArrowLeft, Check, CircleAlert, FileWarning, Scale } from 'lucide-react';
import type { DataQuality, ProjectSummary } from '@/contracts/domain';
import { FIELD_DEFS, STEPS, isApplicable, type EvidenceCategory } from '@/domain/assessment/fields';
import { validateStep } from '@/domain/assessment/validation';
import { summariseBills } from '@/domain/assessment/bills';
import { detectConflicts } from '@/domain/assessment/conflicts';
import { GOLDEN_INPUT_HASH } from '@/services/contracts/ServiceAdapter';
import { services } from '@/services';
import { useAsync } from '@/hooks/useAsync';
import { useAssessment, type AssessmentDraft } from '@/stores/assessment';
import { useFormat, useT, type TKey } from '@/i18n';
import { Badge } from '@/components/ui/Badge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Card, CardBody, CardHeader, PageHeader } from '@/components/ui/Card';
import { EvidenceBadge } from '@/components/evidence/EvidenceBadge';
import { datumInfo } from '@/components/evidence/evidenceInfo';
import { MetricCard } from '@/components/evidence/MetricCard';
import { ChartWithTable } from '@/components/evidence/ChartWithTable';
import { SimulationBanner } from '@/components/evidence/SimulationBanner';
import { EmptyState, ErrorState, LoadingBlock } from '@/components/feedback/States';
import { answerEvidence } from './FieldInput';
import { stepContext } from './AssessmentPage';

const QUALITIES: DataQuality[] = ['VERIFIED', 'ESTIMATED', 'ASSUMED', 'MISSING'];
const CATEGORIES: EvidenceCategory[] = ['SITE', 'OWNERSHIP', 'ENERGY', 'FINANCE', 'GOALS', 'DOCUMENT'];

/** Inputs differ from the canonical golden set if the user edited anything. */
export function isEdited(d: AssessmentDraft): boolean {
  return (
    Object.values(d.answers).some((a) => a.origin === 'USER' || a.original !== undefined) ||
    !!d.extraction?.fields.some((f) => f.correctedValue !== undefined) ||
    d.tasks.some((t) => !!t.override) ||
    d.quickScan
  );
}

export default function EvidenceReviewPage() {
  const project = useOutletContext<ProjectSummary>();
  const draft = useAssessment((s) => s.drafts[project.id]);
  if (!draft) {
    return (
      <EmptyState
        title="No assessment yet"
        body="Start the assessment to collect evidence for this project."
        action={
          <ButtonLink to={`/app/projects/${project.id}/assessment`} variant="primary">
            Start assessment
          </ButtonLink>
        }
      />
    );
  }
  return <Review project={project} draft={draft} />;
}

function Review({ project, draft }: { project: ProjectSummary; draft: AssessmentDraft }) {
  const t = useT();
  const f = useFormat();
  const resolveConflict = useAssessment((s) => s.resolveConflict);
  const [quality, setQuality] = useState<'ALL' | DataQuality>('ALL');
  const [category, setCategory] = useState<'ALL' | EvidenceCategory>('ALL');

  const rows = useMemo(
    () =>
      FIELD_DEFS.filter((d) => isApplicable(d, draft.mode, draft.answers)).map((d) => {
        const a = draft.answers[d.key];
        const q: DataQuality = !a || (a.value === null && !a.unknown) ? 'MISSING' : a.quality;
        return { def: d, answer: a, quality: q };
      }),
    [draft.mode, draft.answers],
  );
  const coverage = QUALITIES.map((q) => ({ q, n: rows.filter((r) => r.quality === q).length }));
  const filtered = rows.filter((r) => (quality === 'ALL' || r.quality === quality) && (category === 'ALL' || r.def.category === category));

  const billSummary = draft.extraction?.confirmed && draft.billHistory.length ? summariseBills(draft.billHistory) : null;
  const conflicts = detectConflicts(draft.answers, billSummary, draft.conflictResolutions);
  const ctx = stepContext(draft);
  const readiness = STEPS.filter((s) => s.id !== 'review').map((s) => ({ s, ok: validateStep(s.id, ctx).valid }));
  const unresolved = conflicts.filter((c) => !c.resolution).length;

  return (
    <div>
      <PageHeader
        eyebrow={project.name}
        title="Evidence review"
        description="Every input with its source and quality. Resolve conflicts before relying on pathway results."
        actions={
          <ButtonLink to={`/app/projects/${project.id}/assessment`} icon={<ArrowLeft size={15} />}>
            Back to assessment
          </ButtonLink>
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {coverage.map(({ q, n }) => (
          <div key={q} className="relative">
            <button
              type="button"
              onClick={() => setQuality(quality === q ? 'ALL' : q)}
              aria-label={`Filter by ${t(`quality.${q}` as TKey)}`}
              aria-pressed={quality === q}
              className="w-full rounded-[var(--radius-card)] border border-border bg-surface p-4 text-left shadow-card hover:border-border-strong aria-pressed:border-accent-strong"
            >
              <span className="block pr-8 text-[13px] text-muted">{t(`quality.${q}` as TKey)}</span>
              <span className="mt-1 block text-2xl font-semibold text-ink">{n}</span>
              <span className="block text-[11px] text-subtle">of {rows.length} inputs</span>
            </button>
            <div className="absolute right-4 top-4">
              <EvidenceBadge compact evidence={{ quality: q, sourceLabel: `${n} input(s) with ${q.toLowerCase()} evidence` }} />
            </div>
          </div>
        ))}
      </div>

      {conflicts.length > 0 && (
        <Card className="mb-5 border-[#f6dd98]">
          <CardHeader title={`Conflicts (${unresolved} unresolved)`} subtitle="Document values differ from manual answers by more than 0.5%. Pick which value to use." />
          <CardBody className="space-y-3">
            {conflicts.map((c) => (
              <div key={c.key} className="flex flex-wrap items-center gap-3 rounded-xl border border-border p-3">
                <Scale size={16} className="text-warning" />
                <div className="min-w-0 flex-1 text-[13px]">
                  <div className="font-medium text-ink">{c.label}</div>
                  <div className="text-xs text-muted">
                    Document: <strong>{f.number(c.documentValue)} {c.unit}</strong> ({c.documentSource}) · Manual: <strong>{f.number(c.manualValue)} {c.unit}</strong> ({c.manualSource})
                  </div>
                </div>
                {c.resolution ? (
                  <Badge tone="success" icon={<Check size={11} />}>
                    Using {c.resolution === 'DOCUMENT' ? 'document' : 'manual'} value
                  </Badge>
                ) : (
                  <>
                    <Button size="sm" variant="primary" onClick={() => resolveConflict(project.id, c.key, 'DOCUMENT', c.documentValue, c.documentSource)}>
                      Use document
                    </Button>
                    <Button size="sm" onClick={() => resolveConflict(project.id, c.key, 'MANUAL', c.documentValue, c.documentSource)}>
                      Keep manual
                    </Button>
                  </>
                )}
              </div>
            ))}
          </CardBody>
        </Card>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card data-tour="evidence-table">
          <CardHeader
            title="Evidence table"
            subtitle={`${filtered.length} of ${rows.length} inputs`}
            actions={
              <div className="flex gap-2">
                <label className="text-xs text-muted">
                  <span className="sr-only">Filter by quality</span>
                  <select value={quality} onChange={(e) => setQuality(e.target.value as typeof quality)} className="h-8 rounded-lg border border-border bg-surface px-2 text-xs">
                    <option value="ALL">All qualities</option>
                    {QUALITIES.map((q) => (
                      <option key={q} value={q}>
                        {t(`quality.${q}` as TKey)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs text-muted">
                  <span className="sr-only">Filter by category</span>
                  <select value={category} onChange={(e) => setCategory(e.target.value as typeof category)} className="h-8 rounded-lg border border-border bg-surface px-2 text-xs">
                    <option value="ALL">All categories</option>
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c.toLowerCase()}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            }
          />
          <CardBody className="overflow-x-auto p-0">
            <table className="w-full min-w-[640px] text-[13px]">
              <thead className="bg-surface-sunken text-left text-xs text-subtle">
                <tr>
                  <th className="px-4 py-2 font-medium">Input</th>
                  <th className="px-4 py-2 font-medium">Value</th>
                  <th className="px-4 py-2 font-medium">Evidence</th>
                  <th className="px-4 py-2 font-medium">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map(({ def, answer, quality: q }) => (
                  <tr key={def.key}>
                    <td className="px-4 py-2">
                      <div className="font-medium text-ink">{def.label}</div>
                      <div className="text-[11px] text-subtle">
                        {def.category.toLowerCase()} · {def.impact.toLowerCase()} impact
                      </div>
                    </td>
                    <td className="px-4 py-2 text-ink">
                      {!answer || (answer.value === null && !answer.unknown) ? (
                        <span className="text-subtle">Not provided</span>
                      ) : answer.unknown ? (
                        <span className="text-warning">{t('common.unknown')}</span>
                      ) : typeof answer.value === 'number' ? (
                        `${f.number(answer.value, 2)}${def.unit ? ` ${def.unit}` : ''}`
                      ) : (
                        String(answer.value)
                      )}
                      {answer?.original && <div className="text-[11px] text-subtle">was {answer.original.value === null ? 'unknown' : String(answer.original.value)}</div>}
                    </td>
                    <td className="px-4 py-2">{answer ? <EvidenceBadge evidence={answerEvidence(answer)} /> : <EvidenceBadge evidence={{ quality: q, sourceLabel: 'No answer yet' }} />}</td>
                    <td className="max-w-[220px] px-4 py-2 text-xs text-muted">{answer?.sourceLabel ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtered.length === 0 && <p className="px-4 py-6 text-center text-[13px] text-muted">No inputs match these filters.</p>}
          </CardBody>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Readiness checklist" />
            <CardBody className="space-y-1.5">
              {readiness.map(({ s, ok }) => (
                <div key={s.id} className="flex items-center gap-2 text-[13px]">
                  {ok ? <Check size={15} className="text-success" /> : <CircleAlert size={15} className="text-warning" />}
                  <span className="flex-1 text-ink">{t(s.labelKey as TKey)}</span>
                  <span className="text-xs text-muted">{ok ? 'Ready' : 'Needs input'}</span>
                </div>
              ))}
              <div className="flex items-center gap-2 text-[13px]">
                {unresolved === 0 ? <Check size={15} className="text-success" /> : <CircleAlert size={15} className="text-warning" />}
                <span className="flex-1 text-ink">Conflicts resolved</span>
                <span className="text-xs text-muted">{unresolved === 0 ? 'Ready' : `${unresolved} open`}</span>
              </div>
            </CardBody>
          </Card>
          <ResultSlot project={project} draft={draft} />
        </div>
      </div>

      {draft.billHistory.length > 0 && (
        <Card className="mt-5">
          <CardHeader title="Bill history" subtitle={billSummary ? `${billSummary.count} confirmed bills · ${f.kwh(billSummary.annualImportKwh)} per year · mean MD ${f.number(billSummary.meanMaximumDemandKw)} kW` : 'Confirm the extracted bill to use this history as evidence.'} />
          <CardBody>
            <ChartWithTable
              title="Monthly electricity import"
              unit="kWh"
              categories={draft.billHistory.map((b) => b.period)}
              series={[
                { key: 'kwh', label: 'Import (kWh)', color: '#7cf04a', values: draft.billHistory.map((b) => b.importKwh), kind: 'bar' },
              ]}
              format={(v) => f.number(v)}
              caption="Synthetic sample bills."
            />
          </CardBody>
        </Card>
      )}
    </div>
  );
}

function ResultSlot({ project, draft }: { project: ProjectSummary; draft: AssessmentDraft }) {
  const f = useFormat();
  const edited = isEdited(draft);
  const scenarioId = project.selectedScenarioId;
  const res = useAsync(
    (signal) => services.evaluateScenario({ projectId: project.id, scenarioId, revision: draft.revision, inputHash: edited ? `REV-${draft.revision}` : GOLDEN_INPUT_HASH }, signal),
    [project.id, scenarioId, draft.revision, edited],
    !!scenarioId,
  );
  return (
    <Card>
      <CardHeader title="Pathway preview" subtitle="Indicative result for the recommended pathway" />
      <CardBody className="space-y-3">
        {!scenarioId ? (
          <p className="text-[13px] text-muted">Pathway results for this project will appear here once the analysis is available.</p>
        ) : res.status === 'loading' || res.status === 'idle' ? (
          <LoadingBlock rows={2} />
        ) : res.status === 'error' ? (
          <ErrorState error={res.error} onRetry={res.reload} />
        ) : res.data.source === 'UNSUPPORTED' || !res.data.result ? (
          <SimulationBanner kind="warning">
            <span className="flex items-start gap-1.5">
              <FileWarning size={14} className="mt-0.5 shrink-0" />
              Your inputs have changed. Updated pathway results will be available once recalculation is supported — previous figures are not shown to avoid stale numbers.
            </span>
          </SimulationBanner>
        ) : (
          <>
            <SimulationBanner kind="demo">Indicative result based on synthetic sample data. Not a quote, bank offer or engineering design.</SimulationBanner>
            <div className="grid grid-cols-2 gap-2">
              <MetricCard label="Capacity" value={f.number(res.data.result.capacityKwp.value)} unit="kWp" evidence={datumInfo(res.data.result.capacityKwp)} />
              <MetricCard label="Renewable share" value={f.pct(res.data.result.renewableSharePct.value)} evidence={datumInfo(res.data.result.renewableSharePct)} />
              <MetricCard label="Upfront" value={f.rm(res.data.result.upfrontRm.value, 0)} evidence={datumInfo(res.data.result.upfrontRm)} />
              <MetricCard label="Payback" value={f.number(res.data.result.paybackYears.value, 1)} unit="years" evidence={datumInfo(res.data.result.paybackYears)} />
            </div>
            <div className="flex items-center gap-2 text-xs text-muted">
              Screening: <Badge tone={res.data.result.screening === 'ELIGIBLE' ? 'success' : 'warning'}>{res.data.result.screening.replaceAll('_', ' ').toLowerCase()}</Badge>
            </div>
          </>
        )}
        <Link to={`/app/projects/${project.id}/finance`} className="block text-[13px] font-medium text-accent-strong hover:underline">
          Open Finance Hub →
        </Link>
      </CardBody>
    </Card>
  );
}
