/**
 * Enrichment step (FR-016): public-data acquisition tasks with truthful
 * statuses, retry where supported, and manual override with a reason
 * (override is labelled ASSUMED, user-sourced).
 */
import { useState } from 'react';
import { CheckCircle2, CircleSlash, Clock, Loader2, PencilLine, RefreshCw, TriangleAlert } from 'lucide-react';
import type { AcquisitionTask } from '@/contracts/domain';
import { services } from '@/services';
import { toServiceError } from '@/services/errors';
import { currentResetGeneration } from '@/stores/reset';
import { useAssessment, type AssessmentDraft } from '@/stores/assessment';
import { Badge, type Tone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { TextInput } from '@/components/ui/Field';
import { EmptyState } from '@/components/feedback/States';

const STATUS: Record<AcquisitionTask['status'], { tone: Tone; Icon: typeof Clock; label: string }> = {
  QUEUED: { tone: 'neutral', Icon: Clock, label: 'Queued' },
  RUNNING: { tone: 'info', Icon: Loader2, label: 'Running' },
  COMPLETE: { tone: 'success', Icon: CheckCircle2, label: 'Complete' },
  FAILED: { tone: 'danger', Icon: TriangleAlert, label: 'Failed' },
  NOT_AVAILABLE: { tone: 'warning', Icon: CircleSlash, label: 'Not available' },
  NEEDS_REVIEW: { tone: 'info', Icon: PencilLine, label: 'Needs review' },
};

export function EnrichmentStep({ draft }: { draft: AssessmentDraft }) {
  const pid = draft.projectId;
  const { setTasks, upsertTask, overrideTask } = useAssessment();
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState<string | null>(null);
  const [override, setOverride] = useState<AcquisitionTask | null>(null);
  const [value, setValue] = useState('');
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const run = async () => {
    setRunning(true);
    setError(null);
    const gen = currentResetGeneration();
    try {
      const tasks = await services.enrichAssessment(pid, draft.mode);
      if (gen === currentResetGeneration()) setTasks(pid, tasks);
    } catch (e) {
      setError(toServiceError(e).message);
    } finally {
      setRunning(false);
    }
  };

  const retry = async (task: AcquisitionTask) => {
    setRetrying(task.id);
    try {
      upsertTask(pid, await services.retryAcquisitionTask(pid, task.id));
    } catch (e) {
      upsertTask(pid, { ...task, detail: `${task.detail} · Retry failed: ${toServiceError(e).message}` });
    } finally {
      setRetrying(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-[13px] text-muted">
          We look up public context for the site — solar resource, zoning, grid and tariff references. Unavailable sources are reported honestly; nothing is filled with guesses.
        </p>
        <Button variant="primary" icon={running ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />} disabled={running} onClick={() => void run()}>
          {draft.tasks.length ? 'Run enrichment again' : 'Run enrichment'}
        </Button>
      </div>
      {error && (
        <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-xs text-danger">
          {error}
        </p>
      )}
      {draft.tasks.length === 0 && !running ? (
        <EmptyState title="Enrichment not run yet" body="Run enrichment to gather public context. You can continue without it." />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {draft.tasks.map((task) => {
            const s = STATUS[task.status];
            return (
              <li key={task.id} className="flex flex-col rounded-[var(--radius-card)] border border-border bg-surface p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[13px] font-semibold text-ink">{task.label}</div>
                    <div className="text-xs text-subtle">
                      {task.source} · {task.method}
                    </div>
                  </div>
                  <Badge tone={s.tone} icon={<s.Icon size={11} />}>
                    {s.label}
                  </Badge>
                </div>
                <p className="mt-2 flex-1 text-xs text-muted">{task.detail}</p>
                {task.override && (
                  <p className="mt-2 rounded-lg bg-warning-soft px-2 py-1.5 text-xs text-ink">
                    Manual value: <strong>{task.override.value}</strong> — “{task.override.reason}” (assumed, user-entered)
                  </p>
                )}
                <div className="mt-3 flex gap-2">
                  {task.status === 'FAILED' && (
                    <Button size="sm" icon={retrying === task.id ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />} disabled={!!retrying} onClick={() => void retry(task)}>
                      Retry
                    </Button>
                  )}
                  {(task.status === 'FAILED' || task.status === 'NOT_AVAILABLE' || task.status === 'NEEDS_REVIEW') && (
                    <Button size="sm" variant="ghost" icon={<PencilLine size={13} />} onClick={() => (setOverride(task), setValue(task.override?.value ?? ''), setReason(task.override?.reason ?? ''), setFormError(null))}>
                      Enter manually
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog
        open={!!override}
        onClose={() => setOverride(null)}
        title={`Manual value · ${override?.label ?? ''}`}
        description="Manual values are labelled as assumed and user-entered. A reason is required for the audit trail."
        footer={
          <>
            <Button onClick={() => setOverride(null)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                if (!value.trim() || reason.trim().length < 5) return setFormError('Enter a value and a reason of at least 5 characters.');
                overrideTask(pid, override!.id, value.trim(), reason.trim());
                setOverride(null);
              }}
            >
              Save manual value
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <TextInput label="Value" value={value} onChange={(e) => setValue(e.target.value)} />
          <TextInput label="Reason / source" value={reason} onChange={(e) => setReason(e.target.value)} error={formError} />
        </div>
      </Dialog>
    </div>
  );
}
