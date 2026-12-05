/**
 * Projects portfolio (FR-003): search, filter, sort, create, archive.
 * Archiving demo projects is reversible and confirmed.
 */
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Archive, ArchiveRestore, ArrowUpDown, Map as MapIcon, Plus, Search } from 'lucide-react';
import type { ProjectMode, ProjectSummary } from '@/contracts/domain';
import { useProjects } from '@/stores/projects';
import { useSession } from '@/stores/session';
import { useFormat, useT } from '@/i18n';
import { Badge } from '@/components/ui/Badge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Card, PageHeader } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { SegmentedControl, TextInput } from '@/components/ui/Field';
import { EmptyState, ErrorState, LoadingBlock } from '@/components/feedback/States';
import { useProjectList } from './useProjectList';

type SortKey = 'name' | 'lastUpdated' | 'blockerCount';

export default function ProjectsPage() {
  const t = useT();
  const f = useFormat();
  const navigate = useNavigate();
  const role = useSession((s) => s.role);
  const canEdit = role === 'BUSINESS' || role === 'DEVELOPER';
  const { projects, status, error, reload } = useProjectList(true);
  const { setActive, archive, unarchive, createProject } = useProjects();
  const [q, setQ] = useState('');
  const [mode, setMode] = useState<'ALL' | ProjectMode>('ALL');
  const [showArchived, setShowArchived] = useState(false);
  const [sort, setSort] = useState<SortKey>('name');
  const [confirm, setConfirm] = useState<ProjectSummary | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newMode, setNewMode] = useState<ProjectMode>('EXISTING');
  const [nameError, setNameError] = useState<string | null>(null);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return projects
      .filter((p) => (showArchived ? p.archived : !p.archived))
      .filter((p) => mode === 'ALL' || p.mode === mode)
      .filter((p) => !needle || `${p.id} ${p.name} ${p.siteLabel}`.toLowerCase().includes(needle))
      .sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : sort === 'lastUpdated' ? b.lastUpdated.localeCompare(a.lastUpdated) : b.blockerCount - a.blockerCount));
  }, [projects, q, mode, showArchived, sort]);

  const open = (p: ProjectSummary) => {
    setActive(p.id);
    navigate(p.status === 'SIMULATED_INSTALLED' ? `/app/projects/${p.id}/monitor` : `/app/projects/${p.id}/assessment`);
  };

  return (
    <div>
      <PageHeader
        eyebrow={t('nav.projects')}
        title="Project portfolio"
        description="Canonical demo projects (synthetic) and projects you create in this browser."
        actions={
          <div className="flex flex-wrap gap-2">
            <ButtonLink to="/app/explore" variant="ghost" icon={<MapIcon size={15} />}>
              {t('nav.explore')}
            </ButtonLink>
            {canEdit && (
              <Button variant="primary" icon={<Plus size={15} />} onClick={() => setCreating(true)}>
                New project
              </Button>
            )}
          </div>
        }
      />

      <Card className="mb-4 flex flex-wrap items-center gap-3 p-3">
        <label className="relative min-w-[220px] flex-1">
          <span className="sr-only">Search projects</span>
          <Search size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-subtle" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, ID or site" className="h-9 w-full rounded-[10px] border border-border bg-surface-sunken pl-8 pr-3 text-[13px] outline-none focus:border-accent-strong" />
        </label>
        <SegmentedControl
          label="Mode filter"
          size="sm"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'ALL', label: 'All' },
            { value: 'EXISTING', label: 'Existing' },
            { value: 'FUTURE', label: 'Future' },
          ]}
        />
        <label className="flex items-center gap-2 text-[13px] text-muted">
          <ArrowUpDown size={14} />
          <span className="sr-only">Sort by</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="h-9 rounded-[10px] border border-border bg-surface px-2 text-[13px]">
            <option value="name">Name</option>
            <option value="lastUpdated">Last updated</option>
            <option value="blockerCount">Blockers</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-[13px] text-muted">
          <input type="checkbox" className="accent-[#2c7a14]" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
          Show archived
        </label>
      </Card>

      {status === 'error' && error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : status === 'loading' ? (
        <LoadingBlock rows={4} />
      ) : rows.length === 0 ? (
        <EmptyState title={showArchived ? 'No archived projects' : 'No matching projects'} body="Adjust the filters or create a new project." />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[760px] text-[13px]">
            <thead className="border-b border-border bg-surface-sunken text-left text-xs text-subtle">
              <tr>
                <th className="px-4 py-2.5 font-medium">Project</th>
                <th className="px-4 py-2.5 font-medium">Mode</th>
                <th className="px-4 py-2.5 font-medium">Stage</th>
                <th className="px-4 py-2.5 font-medium">Evidence</th>
                <th className="px-4 py-2.5 font-medium">Blockers</th>
                <th className="px-4 py-2.5 font-medium">Updated</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((p) => (
                <tr key={p.id} className="hover:bg-surface-sunken/60">
                  <td className="px-4 py-3">
                    <button type="button" className="text-left" onClick={() => open(p)}>
                      <div className="font-semibold text-ink hover:text-accent-strong">{p.name}</div>
                      <div className="text-xs text-subtle">
                        {p.siteLabel} {p.isUserCreated && <Badge className="ml-1">Your draft</Badge>}
                      </div>
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={p.mode === 'FUTURE' ? 'info' : 'accent'}>{t(`mode.${p.mode}` as const)}</Badge>
                  </td>
                  <td className="px-4 py-3 text-muted">{p.lifecycleStage}</td>
                  <td className="px-4 py-3">{f.number(p.evidenceCount)}</td>
                  <td className="px-4 py-3">{p.blockerCount ? <Badge tone="warning">{p.blockerCount}</Badge> : '0'}</td>
                  <td className="px-4 py-3 text-muted">{f.date(p.lastUpdated)}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="secondary" onClick={() => open(p)}>
                        {t('common.openProject')}
                      </Button>
                      {canEdit &&
                        (p.archived ? (
                          <Button size="sm" variant="ghost" icon={<ArchiveRestore size={14} />} onClick={() => unarchive(p.id)}>
                            Restore
                          </Button>
                        ) : (
                          <Button size="sm" variant="ghost" aria-label={`Archive ${p.name}`} icon={<Archive size={14} />} onClick={() => setConfirm(p)} />
                        ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Dialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        size="sm"
        title="Archive project?"
        description={confirm ? `${confirm.name} (${confirm.id}) will be hidden from lists. You can restore it from “Show archived”.` : undefined}
        footer={
          <>
            <Button onClick={() => setConfirm(null)}>{t('common.cancel')}</Button>
            <Button
              variant="danger"
              onClick={() => {
                if (confirm) archive(confirm.id);
                setConfirm(null);
              }}
            >
              Archive
            </Button>
          </>
        }
      />

      <Dialog
        open={creating}
        onClose={() => setCreating(false)}
        title="New project"
        description="Starts with every field unknown — nothing is pre-filled or invented."
        footer={
          <>
            <Button onClick={() => setCreating(false)}>{t('common.cancel')}</Button>
            <Button
              variant="primary"
              onClick={() => {
                if (newName.trim().length < 3) return setNameError('Enter at least 3 characters.');
                const p = createProject({ name: newName, mode: newMode, siteLabel: 'Site not yet mapped' });
                setCreating(false);
                setNewName('');
                setNameError(null);
                navigate(`/app/projects/${p.id}/assessment`);
              }}
            >
              Create
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <TextInput label="Project name" required value={newName} onChange={(e) => setNewName(e.target.value)} error={nameError} />
          <SegmentedControl
            label="Project mode"
            value={newMode}
            onChange={setNewMode}
            options={[
              { value: 'EXISTING', label: t('mode.EXISTING') },
              { value: 'FUTURE', label: t('mode.FUTURE') },
            ]}
          />
        </div>
      </Dialog>
    </div>
  );
}
