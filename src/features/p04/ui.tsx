import { useMemo, useState, type ReactNode } from 'react';
import { useOutletContext } from 'react-router-dom';
import type { ProjectSummary } from '@/contracts/domain';
import { useSession } from '@/stores/session';
import { getP04Context } from '@/services/p04/canonical';
import {
  initialOverlay,
  useWorkflow,
  workflowKey,
  type Overlay,
} from './workflow';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Badge } from '@/components/ui/Badge';
import { PageHeader } from '@/components/ui/Card';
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
export const human = (s: string) => s.replaceAll('_', ' ').toLowerCase();
export const date = (s: string) =>
  new Date(s).toLocaleString('en-MY', {
    timeZone: 'Asia/Kuala_Lumpur',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
export function useP04() {
  const project = useOutletContext<ProjectSummary>();
  const role = useSession((s) => s.role);
  const c = useMemo(() => getP04Context(project.id, role), [project.id, role]);
  const snapshotId = c.snapshots[0]?.id ?? 'UNSAVED';
  const key = workflowKey(project.id, snapshotId);
  const saved = useWorkflow((s) => s.overlays[key]);
  const fallback = useMemo(() => initialOverlay(project.id), [project.id]);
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
    command,
    base: `/app/projects/${project.id}`,
  };
}
export type Workspace = ReturnType<typeof useP04>;
export function Header({
  w,
  title,
  description,
  actions,
  contextScenario,
  contextVersion,
}: {
  w: Workspace;
  title: string;
  description: string;
  actions?: ReactNode;
  contextScenario?: string;
  contextVersion?: string;
}) {
  return (
    <>
      <PageHeader
        eyebrow={
          <span className="inline-flex flex-wrap items-center gap-2">
            Energy operations <Badge tone="sim">DEMO</Badge>
          </span>
        }
        title={title}
        description={description}
        actions={actions}
      />
      <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-md border border-border bg-surface px-4 py-3 text-sm">
        <strong className="min-w-0 truncate">{w.project.name}</strong>
        <span className="text-muted">
          {w.project.id} / {contextScenario ?? w.c.project.selectedScenarioId} ·{' '}
          {contextVersion ?? w.snapshotId}
        </span>
        <span className="ml-auto text-xs text-muted">
          Synthetic evidence · {w.c.asOf}
        </span>
      </div>
    </>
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
        style={{ borderRadius: 8 }}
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
              Confirm demo action
            </Button>
          </>
        }
      >
        <label className="block text-sm font-medium">
          Reason / synthetic evidence reference
          <textarea
            className="mt-2 block min-h-24 w-full rounded-md border border-border bg-surface p-3 font-normal"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={240}
            placeholder="Explain the decision or reference demo evidence"
          />
        </label>
        <p className="mt-2 text-xs text-muted">
          Use synthetic evidence only. No file bytes are stored or transmitted.
        </p>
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
                {a.actor} · {a.snapshotId}
              </span>
            </div>
            <time className="text-xs text-muted">{date(a.at)} MYT</time>
          </div>
        ))
      ) : (
        <p className="py-4 text-sm text-muted">
          No P04 actions yet. Your demo decisions will appear here.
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
