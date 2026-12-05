import { useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { subscribeInputs, inputVersion, preferredScenario } from '@/services/p04/inputs';
import type { ProjectSummary } from '@/contracts/domain';
import { useSession } from '@/stores/session';
import { getP04Context } from '@/services/p04/canonical';
import { operationalContext } from '@/services/p04/operationalDemo';
import {
  initialOverlay,
  useWorkflow,
  workflowKey,
  type Overlay,
} from './workflow';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { FinanceDemoBadge } from './FinanceDemoBadge';
import { businessName, businessStatus, scenarioName } from './presentation';
import { ArrowRight, Pencil, Plus, Trash2 } from 'lucide-react';

export const rm = (v: number | null | undefined) =>
  v == null
    ? 'N/A'
    : new Intl.NumberFormat('en-MY', {
        style: 'currency',
        currency: 'MYR',
        minimumFractionDigits: 2,
      }).format(v);
export const num = (v: number | null | undefined, d = 0) =>
  v == null
    ? 'N/A'
    : new Intl.NumberFormat('en-MY', { maximumFractionDigits: d }).format(v);
export const human = businessStatus;
export const date = (s: string) =>
  new Date(s).toLocaleString('en-MY', {
    timeZone: 'Asia/Kuala_Lumpur',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
export function useP04() {
  const project = useOutletContext<ProjectSummary>();
  const role = useSession((s) => s.role);
  const [params] = useSearchParams();
  const version = useSyncExternalStore(subscribeInputs, inputVersion, inputVersion);
  const preferred = preferredScenario(project.id);
  const selectedSnapshot = params.get('snapshot') ?? preferred?.snapshotId;
  const originalContext = useMemo(() => getP04Context(project.id, role, selectedSnapshot), [project.id, role, selectedSnapshot, version]);
  const snapshotId = originalContext.snapshots[0]?.id ?? 'UNSAVED';
  const key = workflowKey(project.id, snapshotId);
  const saved = useWorkflow((s) => s.overlays[key]);
  const fallback = useMemo(() => initialOverlay(project.id, snapshotId), [project.id, snapshotId, version]);
  const c = useMemo(() => operationalContext(originalContext, saved ?? fallback), [originalContext, saved, fallback]);
  const update = useWorkflow((s) => s.update);
  const command = (
    action: string,
    reason: string,
    change: (o: Overlay) => Overlay,
  ) => update(project.id, snapshotId, action, reason, change);
  return {
    project,
    role,
    c,
    o: saved ?? fallback,
    snapshotId,
    preferred: preferred?.snapshotId === snapshotId,
    command,
    base: `/app/projects/${project.id}`,
  };
}
export type Workspace = ReturnType<typeof useP04>;
export function Header({
  w,
  title,
  actions,
  contextScenario,
}: {
  w: Workspace;
  title: string;
  description: string;
  actions?: ReactNode;
  contextScenario?: string;
  contextVersion?: string;
}) {
  return (
    <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="relative flex flex-wrap items-center gap-2">
          <h1>{title}</h1><FinanceDemoBadge />
        </div>
        <p className="mt-2 text-[13px] text-muted">{businessName(w.project.name)} · {scenarioName(contextScenario ?? w.c.project.selectedScenarioId)}</p>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}
export function Action({
  label,
  title,
  description,
  onConfirm,
  disabled = false,
  variant = 'secondary',
  icon,
  iconOnly = false,
}: {
  label: string;
  title?: string;
  description: string;
  onConfirm: (reason: string) => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'danger';
  icon?: ReactNode;
  iconOnly?: boolean;
}) {
  const [open, setOpen] = useState(false),
    [reason, setReason] = useState(''),
    [error, setError] = useState('');
  return (
    <>
      <Button
        size="sm"
        variant={variant}
        disabled={disabled}
        style={iconOnly ? { borderRadius: 8, width: 36, height: 36, padding: 0, flexShrink: 0 } : { borderRadius: 8 }}
        icon={icon ?? (/remove|delete/i.test(label) ? <Trash2 size={15} /> : /edit|revise|update/i.test(label) ? <Pencil size={15} /> : /add|attach|create/i.test(label) ? <Plus size={15} /> : <ArrowRight size={15} />)}
        aria-label={label}
        title={label}
        className={iconOnly ? 'w-8 shrink-0 px-0' : undefined}
        onClick={() => {
          setReason('');
          setError('');
          setOpen(true);
        }}
      >
        {!iconOnly && label}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={title ?? label}
        description={description}
        footer={
          <>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              variant={variant}
              disabled={!reason.trim()}
              onClick={() => {
                try {
                  onConfirm(reason);
                  setOpen(false);
                } catch (e) {
                  setError(
                    e instanceof Error ? e.message : 'Action unavailable.',
                  );
                }
              }}
            >
              Confirm action
            </Button>
          </>
        }
      >
        <label className="block text-sm font-medium">
          Reason / supporting document
          <textarea
            className="mt-2 block min-h-24 w-full rounded-md border border-border bg-surface p-3 font-normal"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={240}
            placeholder="Explain the decision or reference a supporting document"
          />
        </label>
        {error && (
          <p role="alert" className="mt-3 text-sm text-danger">
            {error}
          </p>
        )}
      </Dialog>
    </>
  );
}
export function AuditTrail({ w }: { w: Workspace }) {
  return (
    <div className="divide-y divide-border">
      {w.o.audit.length ? (
        w.o.audit.slice(0, 12).map((a, i) => (
          <div
            className="flex flex-wrap justify-between gap-2 py-3 text-sm"
            key={i}
          >
            <div>
              <strong>{human(a.action)}</strong>
              <p className="mt-1 text-muted">{a.reason}</p>
              <span className="text-xs text-muted">
                {a.actor}
              </span>
            </div>
            <time className="text-xs text-muted">{date(a.at)} MYT</time>
          </div>
        ))
      ) : (
        <p className="py-4 text-sm text-muted">
          No activity recorded yet.
        </p>
      )}
    </div>
  );
}
export function ContextLinks({ w }: { w: Workspace }) {
  return (
    <div className="flex flex-wrap gap-2">
      <ButtonLink size="sm" to={`${w.base}/adoption`}>
        Adoption
      </ButtonLink>
      <ButtonLink size="sm" to={`${w.base}/reports?snapshot=${w.snapshotId}`}>
        Version report
      </ButtonLink>
    </div>
  );
}
export const inputClass =
  'h-10 w-full rounded-md border border-border-strong bg-surface px-3 text-sm';
