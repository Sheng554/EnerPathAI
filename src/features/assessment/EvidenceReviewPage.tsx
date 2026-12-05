/**
 * Evidence review (FR-019/020, TC-21–25): every input with its quality and
 * source, coverage summary, document-vs-manual conflict resolution, bill
 * demand chart, readiness checklist and the shared P02 energy decision panel.
 */
import { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { ArrowLeft, Check, ChevronLeft, ChevronRight, CircleAlert, Scale } from 'lucide-react';
import type { DataQuality, ProjectSummary } from '@/contracts/domain';
import { FIELD_DEFS, STEPS, isApplicable, type EvidenceCategory } from '@/domain/assessment/fields';
import { validateStep } from '@/domain/assessment/validation';
import { summariseBills } from '@/domain/assessment/bills';
import { detectConflicts } from '@/domain/assessment/conflicts';
import { useAssessment, type AssessmentDraft } from '@/stores/assessment';
import { useFormat, useT, type TKey } from '@/i18n';
import { Badge } from '@/components/ui/Badge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Card, CardBody, CardHeader, PageHeader } from '@/components/ui/Card';
import { EvidenceBadge } from '@/components/evidence/EvidenceBadge';
import { ChartWithTable } from '@/components/evidence/ChartWithTable';
import { EmptyState } from '@/components/feedback/States';
import { answerEvidence } from './FieldInput';
import { assessmentColors } from './assessmentColors';
import { stepContext } from './AssessmentPage';
import { AssessmentDecisionPanel } from '@/features/decision/AssessmentDecisionPanel';

const QUALITIES: DataQuality[] = ['VERIFIED', 'ESTIMATED', 'ASSUMED', 'MISSING'];
const CATEGORIES: EvidenceCategory[] = ['SITE', 'OWNERSHIP', 'ENERGY', 'FINANCE', 'GOALS', 'DOCUMENT'];
const EVIDENCE_PAGE_SIZE = 5;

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
          <ButtonLink style={assessmentColors} to={`/app/projects/${project.id}/assessment`} variant="primary">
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
  const [page, setPage] = useState(0);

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
  const pageCount = Math.max(1, Math.ceil(filtered.length / EVIDENCE_PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const pageStart = currentPage * EVIDENCE_PAGE_SIZE;
  const visibleRows = filtered.slice(pageStart, pageStart + EVIDENCE_PAGE_SIZE);

  const billSummary = draft.extraction?.confirmed && draft.billHistory.length ? summariseBills(draft.billHistory) : null;
  const conflicts = detectConflicts(draft.answers, billSummary, draft.conflictResolutions);
  const ctx = stepContext(draft);
  const readiness = STEPS.filter((s) => s.id !== 'review').map((s) => ({ s, ok: validateStep(s.id, ctx).valid }));
  const unresolved = conflicts.filter((c) => !c.resolution).length;

  return (
    <div style={assessmentColors}>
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
              onClick={() => { setQuality(quality === q ? 'ALL' : q); setPage(0); }}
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

      <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card className="min-w-0" data-tour="evidence-table">
          <CardHeader
            title="Evidence table"
            subtitle={`${filtered.length} of ${rows.length} inputs`}
            actions={
              <div className="flex gap-2">
                <label className="text-xs text-muted">
                  <span className="sr-only">Filter by quality</span>
                  <select value={quality} onChange={(e) => { setQuality(e.target.value as typeof quality); setPage(0); }} className="h-8 rounded-lg border border-border bg-surface px-2 text-xs">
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
                  <select value={category} onChange={(e) => { setCategory(e.target.value as typeof category); setPage(0); }} className="h-8 rounded-lg border border-border bg-surface px-2 text-xs">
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
                {visibleRows.map(({ def, answer, quality: q }) => (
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
          {filtered.length > 0 && (
            <nav aria-label="Evidence table pagination" className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3">
              <span role="status" className="text-xs text-muted">
                {pageStart + 1}–{Math.min(pageStart + EVIDENCE_PAGE_SIZE, filtered.length)} of {filtered.length} inputs
              </span>
              <div className="flex items-center gap-2">
                <Button size="sm" icon={<ChevronLeft size={14} />} disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Previous</Button>
                <span className="text-xs text-muted">{currentPage + 1} / {pageCount}</span>
                <Button size="sm" icon={<ChevronRight size={14} />} disabled={currentPage === pageCount - 1} onClick={() => setPage(currentPage + 1)}>Next</Button>
              </div>
            </nav>
          )}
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
        </div>
      </div>

      <div data-tour="decision">
        <AssessmentDecisionPanel project={project} draft={draft} />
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
