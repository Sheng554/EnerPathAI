/**
 * Smart Assessment wizard (FR-010–FR-020). Six input steps plus review,
 * Existing / Future mode, save-and-resume, adaptive questions and
 * provenance on every answer. Seeds only from canonical site data.
 */
import { useEffect, useMemo, type CSSProperties } from 'react';
import { Link, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, CircleAlert, ClipboardCheck, ListChecks, Map, Sparkles } from 'lucide-react';
import type { ProjectMode, ProjectSummary } from '@/contracts/domain';
import { FIELD_BY_KEY, STEPS, fieldsForStep, type StepId } from '@/domain/assessment/fields';
import { validateStep, type StepContext } from '@/domain/assessment/validation';
import { openQuestions, questionProgress } from '@/domain/assessment/questions';
import { deployableCapitalRm } from '@/domain/finance/deployable';
import { services } from '@/services';
import { useAsync } from '@/hooks/useAsync';
import { useAssessment, type AssessmentDraft } from '@/stores/assessment';
import { useSession } from '@/stores/session';
import { useFormat, useT, type TKey } from '@/i18n';
import { Badge } from '@/components/ui/Badge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Card, CardBody, CardHeader, PageHeader } from '@/components/ui/Card';
import { SegmentedControl } from '@/components/ui/Field';
import { EvidenceBadge } from '@/components/evidence/EvidenceBadge';
import { ErrorState, LoadingBlock } from '@/components/feedback/States';
import { cn } from '@/components/ui/cn';
import { FieldInput } from './FieldInput';
import { DocumentsStep } from './DocumentsStep';
import { EnrichmentStep } from './EnrichmentStep';
import { seedAnswers } from './seed';

export function stepContext(d: AssessmentDraft): StepContext {
  return { mode: d.mode, answers: d.answers, billConfirmed: !!d.extraction?.confirmed, quickScan: d.quickScan };
}

export default function AssessmentPage() {
  const project = useOutletContext<ProjectSummary>();
  const [params] = useSearchParams();
  const role = useSession((s) => s.role);
  const draft = useAssessment((s) => s.drafts[project.id]);
  const initDraft = useAssessment((s) => s.initDraft);
  const requestedMode = (params.get('mode') as ProjectMode | null) ?? project.mode;
  const needsSeed = !draft && !project.isUserCreated;
  const site = useAsync((_s) => services.getSite(project.siteId, { role }), [project.siteId, role], needsSeed);

  useEffect(() => {
    if (draft) return;
    if (project.isUserCreated) initDraft(project.id, requestedMode, {});
    else if (site.status === 'success') initDraft(project.id, requestedMode, seedAnswers(site.data, requestedMode));
  }, [draft, project, requestedMode, site.status, site.data, initDraft]);

  if (!draft) {
    if (site.status === 'error') return <ErrorState error={site.error} onRetry={site.reload} />;
    return <LoadingBlock rows={5} label="Preparing assessment…" />;
  }
  return <Wizard project={project} draft={draft} />;
}

function Wizard({ project, draft }: { project: ProjectSummary; draft: AssessmentDraft }) {
  const t = useT();
  const f = useFormat();
  const navigate = useNavigate();
  const role = useSession((s) => s.role);
  const readOnly = role === 'APPROVER';
  const { setAnswer, markUnknown, setStep, completeStep, setMode } = useAssessment();
  const pid = project.id;
  const ctx = stepContext(draft);
  const step = draft.currentStep;
  const idx = STEPS.findIndex((s) => s.id === step);
  const validation = useMemo(() => validateStep(step, ctx), [step, ctx]);
  const progress = questionProgress(draft.mode, draft.answers);
  const questions = openQuestions(draft.mode, draft.answers).slice(0, 5);

  const goto = (s: StepId) => setStep(pid, s);
  const next = () => {
    if (!validation.valid) {
      const first = Object.keys(validation.errors)[0];
      document.getElementById(`f-${first}`)?.focus();
      return;
    }
    completeStep(pid, step);
    if (idx < STEPS.length - 1) goto(STEPS[idx + 1].id);
  };

  return (
    <div style={{
      // Assessment-only aliases: shared components keep their behaviour and the global palette.
      '--color-accent': 'var(--color-accent-soft)',
      '--color-accent-hover': 'var(--color-success-soft)',
      '--color-accent-ink': 'var(--color-accent-strong)',
    } as CSSProperties}>
      <PageHeader
        eyebrow={t('nav.assessment')}
        title={project.name}
        description={`${project.siteLabel} · revision ${draft.revision} · saved ${f.date(draft.updatedAt)}`}
        actions={
          <>
            <SegmentedControl<ProjectMode>
              label="Project mode"
              value={draft.mode}
              onChange={(m) => !readOnly && m !== draft.mode && setMode(pid, m)}
              options={[
                { value: 'EXISTING', label: t('mode.EXISTING') },
                { value: 'FUTURE', label: t('mode.FUTURE') },
              ]}
            />
            <ButtonLink to="/app/explore" icon={<Map size={15} />}>
              Map
            </ButtonLink>
          </>
        }
      />
      {readOnly && <p className="mb-4 rounded-lg bg-info-soft px-3 py-2 text-[13px] text-info">Approver view — read only.</p>}

      {/* Stepper */}
      <nav aria-label="Assessment steps" data-tour="stepper" className="mb-5 overflow-x-auto">
        <ol className="flex min-w-max gap-1.5">
          {STEPS.map((s, i) => {
            const done = draft.completedSteps.includes(s.id);
            const current = s.id === step;
            return (
              <li key={s.id}>
                <button
                  type="button"
                  aria-current={current ? 'step' : undefined}
                  onClick={() => goto(s.id)}
                  className={cn(
                    'flex items-center gap-2 rounded-md border px-3 py-1.5 text-[13px] transition-colors',
                    current ? 'border-ink bg-ink text-white' : done ? 'border-accent-strong/30 bg-accent-soft text-accent-strong' : 'border-border bg-surface text-muted hover:text-ink',
                  )}
                >
                  <span className={cn('grid h-5 w-5 place-items-center rounded-full text-[11px] font-semibold', current ? 'bg-accent text-accent-ink' : done ? 'bg-accent-strong text-white' : 'bg-surface-sunken')}>
                    {done ? <Check size={12} /> : i + 1}
                  </span>
                  {t(s.labelKey as TKey)}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <Card>
            <CardHeader title={t(STEPS[idx].labelKey as TKey)} subtitle={stepSubtitle(step, draft.mode)} />
            <CardBody>
              <fieldset disabled={readOnly} className="min-w-0">
                {step === 'documents' ? (
                  <DocumentsStep draft={draft} mode={draft.mode} />
                ) : step === 'enrichment' ? (
                  <EnrichmentStep draft={draft} />
                ) : step === 'review' ? (
                  <ReviewSummary draft={draft} />
                ) : (
                  <>
                    {step === 'operations' && draft.mode === 'FUTURE' && <DemandCases projectId={pid} selected={String(draft.answers.demandCase?.value ?? '')} onPick={(v) => setAnswer(pid, 'demandCase', v)} />}
                    <div className="grid gap-4 md:grid-cols-2">
                      {fieldsForStep(step, draft.mode, draft.answers).map((def) => (
                        <FieldInput
                          key={def.key}
                          def={def}
                          answer={draft.answers[def.key]}
                          required={def.requiredFor.includes(draft.mode)}
                          error={validation.errors[def.key]}
                          onChange={(v) => setAnswer(pid, def.key, v)}
                          onUnknown={() => markUnknown(pid, def.key)}
                        />
                      ))}
                    </div>
                    {step === 'finance' && <Deployable draft={draft} />}
                  </>
                )}
              </fieldset>
              {!validation.valid && Object.keys(validation.errors).length > 0 && step !== 'review' && (
                <p role="alert" className="mt-4 flex items-start gap-2 rounded-lg bg-danger-soft px-3 py-2 text-xs text-danger">
                  <CircleAlert size={14} className="mt-0.5 shrink-0" />
                  {Object.values(validation.errors)[0]}
                  {Object.keys(validation.errors).length > 1 && ` (+${Object.keys(validation.errors).length - 1} more)`}
                </p>
              )}
            </CardBody>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3">
              <Button variant="ghost" icon={<ArrowLeft size={15} />} disabled={idx === 0} onClick={() => goto(STEPS[idx - 1].id)}>
                {t('common.back')}
              </Button>
              <span className="text-xs text-subtle max-sm:order-last max-sm:w-full">Progress saves automatically</span>
              {step === 'review' ? (
                <Button variant="primary" icon={<ClipboardCheck size={15} />} onClick={() => (completeStep(pid, 'review'), navigate(`/app/projects/${pid}/assessment/review`))}>
                  Open evidence review
                </Button>
              ) : (
                <Button variant="primary" onClick={next}>
                  Save & continue <ArrowRight size={15} />
                </Button>
              )}
            </div>
          </Card>
        </div>

        {/* Adaptive questions */}
        <aside className="space-y-4" data-tour="questions">
          <Card>
            <CardHeader title="Next best questions" subtitle="Ranked by impact on pathway decisions" />
            <CardBody className="space-y-3">
              <div>
                <div className="flex justify-between text-xs text-muted">
                  <span>
                    {progress.answered} of {progress.total} answered
                  </span>
                  <span>{progress.unknown} unknown</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-sunken" role="progressbar" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.answered} aria-label="Questions answered">
                  <div className="h-full rounded-full bg-accent-strong" style={{ width: `${progress.total ? (progress.answered / progress.total) * 100 : 0}%` }} />
                </div>
              </div>
              {questions.length === 0 ? (
                <p className="text-[13px] text-muted">All key questions answered.</p>
              ) : (
                <ul className="space-y-2">
                  {questions.map((q) => {
                    const def = FIELD_BY_KEY[q.key];
                    return (
                      <li key={q.key}>
                        <button
                          type="button"
                          className="w-full rounded-xl border border-border p-2.5 text-left hover:border-accent-strong"
                          onClick={() => {
                            if (def) goto(def.step);
                            setTimeout(() => document.getElementById(`f-${q.key}`)?.focus(), 0);
                          }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] font-medium text-ink">{q.label}</span>
                            <Badge tone={q.impact === 'HIGH' ? 'danger' : q.impact === 'MEDIUM' ? 'warning' : 'neutral'}>{q.impact.toLowerCase()}</Badge>
                          </div>
                          <p className="mt-1 text-xs text-muted">{q.reason}</p>
                          {q.unknown && <p className="mt-1 text-[11px] text-warning">Marked unknown — results stay conditional.</p>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardBody>
          </Card>
          {progress.unresolvedHighImpact.length > 0 && (
            <Card>
              <CardBody className="text-xs text-muted">
                <div className="mb-1 flex items-center gap-1.5 font-semibold text-warning">
                  <Sparkles size={13} /> Unresolved high-impact evidence
                </div>
                {progress.unresolvedHighImpact.join(' · ')}
              </CardBody>
            </Card>
          )}
          <Link to={`/app/projects/${pid}/assessment/review`} className="flex items-center gap-2 text-[13px] font-medium text-accent-strong hover:underline">
            <ListChecks size={15} /> Evidence review
          </Link>
        </aside>
      </div>
    </div>
  );
}

function stepSubtitle(step: StepId, mode: ProjectMode) {
  switch (step) {
    case 'site':
      return mode === 'FUTURE' ? 'Plot, stage and permissions for the planned development.' : 'Account, ownership and building facts.';
    case 'documents':
      return mode === 'FUTURE' ? 'No bill required for future developments.' : 'Upload a TNB bill, use a demo bill, or continue with Quick Scan.';
    case 'operations':
      return mode === 'FUTURE' ? 'Projected demand and commissioning.' : 'Operating pattern and electricity demand.';
    case 'finance':
      return 'Cash, reserve and budget — used only for feasibility screening.';
    case 'goals':
      return 'Targets, priorities and existing studies.';
    case 'enrichment':
      return 'Public context gathered for the site.';
    default:
      return 'Summary of evidence before pathway analysis.';
  }
}

function Deployable({ draft }: { draft: AssessmentDraft }) {
  const f = useFormat();
  const num = (k: string) => {
    const a = draft.answers[k];
    return a && !a.unknown && typeof a.value === 'number' ? a.value : null;
  };
  const v = deployableCapitalRm(num('availableCashRm'), num('reserveRm'), num('budgetRm'));
  return (
    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-sunken p-4">
      <div>
        <div className="text-xs text-subtle">Deployable capital</div>
        <div className="text-xl font-semibold text-ink">{v === null ? 'Unknown' : f.rm(v, 0)}</div>
        <div className="text-[11px] text-subtle">min(budget, max(0, cash − reserve)) · unknown inputs keep this unknown</div>
      </div>
      <EvidenceBadge evidence={{ quality: v === null ? 'MISSING' : 'ESTIMATED', origin: 'MODEL', sourceLabel: 'Canonical §6 deployable-capital formula on your inputs' }} />
    </div>
  );
}

function DemandCases({ projectId, selected, onPick }: { projectId: string; selected: string; onPick: (v: string) => void }) {
  const f = useFormat();
  const cases = useAsync((_s) => services.getFutureDemandCases(projectId), [projectId]);
  if (cases.status !== 'success' || cases.data.length === 0) {
    return cases.status === 'success' ? <p className="mb-4 text-[13px] text-muted">No canonical demand cases for this project — enter projected demand manually.</p> : null;
  }
  const labels = ['LOW', 'BASE', 'HIGH'];
  const sorted = [...cases.data].sort((a, b) => a.demandKwh - b.demandKwh);
  return (
    <div className="mb-5">
      <div className="mb-2 text-[13px] font-medium text-ink">Projected demand case</div>
      <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Projected demand case">
        {sorted.map((c, i) => (
          <button
            key={labels[i]}
            type="button"
            role="radio"
            aria-checked={selected === labels[i]}
            onClick={() => onPick(labels[i])}
            className={cn('rounded-xl border p-3 text-left transition-colors', selected === labels[i] ? 'border-accent-strong bg-accent-soft' : 'border-border hover:border-border-strong')}
          >
            <div className="text-xs font-semibold uppercase tracking-wide text-subtle">{labels[i].toLowerCase()}</div>
            <div className="text-lg font-semibold text-ink">{f.kwh(c.demandKwh)}</div>
            <div className="text-[11px] text-muted">per year · MD {f.number(c.declaredMdKwAssumed)} kW (assumed)</div>
            <Badge className="mt-2" tone="warning">
              {c.status.replaceAll('_', ' ').toLowerCase()}
            </Badge>
          </button>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-subtle">Synthetic planning cases for illustration — not a load forecast.</p>
    </div>
  );
}

function ReviewSummary({ draft }: { draft: AssessmentDraft }) {
  const t = useT();
  const ctx = stepContext(draft);
  const rows = STEPS.filter((s) => s.id !== 'review').map((s) => ({ s, v: validateStep(s.id, ctx), done: draft.completedSteps.includes(s.id) }));
  return (
    <div className="space-y-3">
      <ul className="divide-y divide-border rounded-xl border border-border">
        {rows.map(({ s, v, done }) => (
          <li key={s.id} className="flex items-center gap-3 px-4 py-2.5 text-[13px]">
            {v.valid ? <Check size={15} className="text-success" /> : <CircleAlert size={15} className="text-warning" />}
            <span className="flex-1 text-ink">{t(s.labelKey as TKey)}</span>
            <span className="text-xs text-muted">{v.valid ? (done ? 'Complete' : 'Ready') : `${Object.keys(v.errors).length} item(s) need attention`}</span>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted">
        The evidence review shows every input with its source, resolves conflicts between documents and manual answers, and prepares a clean, versioned input set for pathway analysis.
      </p>
    </div>
  );
}
