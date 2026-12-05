import { useT } from '@/i18n';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { comparePolicyVersions, type PolicyDraft } from '@/domain/policy/versions';
import type { PolicyVersionRecord } from '@/domain/policy/evaluation';
import { services } from '@/services';
import { useAsync } from '@/hooks/useAsync';
import { useSession } from '@/stores/session';
import { Badge } from '@/components/ui/Badge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Card, CardBody, CardHeader, PageHeader } from '@/components/ui/Card';
import { SelectInput, TextInput } from '@/components/ui/Field';
import { ErrorState, LoadingBlock } from '@/components/feedback/States';

function versionStateLabel(state: PolicyDraft['status']): string {
  return state.replaceAll('_', ' ').toLowerCase();
}

export function PolicyAdminListPage() {
  const t = useT();
  const role = useSession((state) => state.role);
  const navigate = useNavigate();
  const versions = useAsync((_signal) => services.listPolicyVersions(), [], true);
  const drafts = useAsync((_signal) => services.listPolicyAdminDrafts({ role }), [role], role === 'POLICY_ADMIN');
  const [baseVersionId, setBaseVersionId] = useState('ATAP-2026');
  const [versionId, setVersionId] = useState('ATAP-2026-DEMO-2');
  const [authorId, setAuthorId] = useState('policy-author-demo');
  const [ruleSummaries, setRuleSummaries] = useState('Source and clause summary pending reviewer confirmation');
  const [error, setError] = useState<string | null>(null);

  if (versions.status === 'loading' || versions.status === 'idle' || drafts.status === 'loading' || drafts.status === 'idle') return <LoadingBlock rows={5} />;
  if (versions.status === 'error') return <ErrorState error={versions.error} onRetry={versions.reload} />;
  if (drafts.status === 'error') return <ErrorState error={drafts.error} onRetry={drafts.reload} />;

  async function createDraft() {
    try {
      setError(null);
      const draft = await services.createPolicyAdminDraft({ baseVersionId, versionId: versionId.trim(), authorId: authorId.trim(), ruleSummaries: ruleSummaries.split('\n').map((line) => line.trim()).filter(Boolean) }, { role });
      navigate(`/admin/policies/${encodeURIComponent(draft.draftId)}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Policy draft could not be created.');
    }
  }

  return (
    <div>
      <PageHeader eyebrow="P02 · demo-only administration" title={t('nav.policyAdmin')} description="Review versioned source records and build a gated prototype policy draft. Publishing changes this demo register only; it does not publish to an authority." actions={<ButtonLink to="/app/projects/PROJ-A/policy">Policy Centre</ButtonLink>} />
      <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-[minmax(340px,0.8fr)_minmax(0,1.2fr)]">
        <Card>
          <CardHeader title="Create a version draft" subtitle="The new record stays in DRAFT until its required tests and separate reviewer gate pass." />
          <CardBody className="space-y-3">
            <SelectInput label="Base policy version" value={baseVersionId} onChange={(event) => { setBaseVersionId(event.target.value); const base = versions.data.find((item) => item.id === event.target.value); if (base) setVersionId(`${base.id}-DEMO-NEXT`); }} options={versions.data.map((version) => ({ value: version.id, label: `${version.programme} · ${version.id}` }))} />
            <TextInput label="New successor version ID" value={versionId} onChange={(event) => setVersionId(event.target.value)} />
            <TextInput label="Demo author ID" value={authorId} onChange={(event) => setAuthorId(event.target.value)} />
            <label className="block text-[13px] font-medium text-ink" htmlFor="rule-summaries">Rule/clause summaries</label>
            <textarea id="rule-summaries" value={ruleSummaries} onChange={(event) => setRuleSummaries(event.target.value)} rows={4} className="w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-sm text-ink focus:border-accent-strong focus:outline-none focus:ring-2 focus:ring-accent/50" />
            <p className="text-xs text-muted">Summaries describe the change. They do not become executable legal rules or override current source verification.</p>
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            <Button variant="primary" onClick={() => void createDraft()}>Create review draft</Button>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Canonical policy register" subtitle={`${versions.data.length} records · source and verification state retained`} />
          <CardBody className="divide-y divide-border p-0">
            {versions.data.map((version) => <PolicyVersionRow key={version.id} version={version} />)}
          </CardBody>
        </Card>
      </div>
      <Card className="mt-5">
        <CardHeader title="Review queue and history" subtitle={`${drafts.data.length} demo draft(s)`} />
        <CardBody className="divide-y divide-border p-0">
          {drafts.data.length ? drafts.data.map((draft) => <div key={draft.draftId} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"><div><Link className="font-semibold text-accent-strong hover:underline" to={`/admin/policies/${encodeURIComponent(draft.draftId)}`}>{draft.version.programme} · {draft.version.id}</Link><p className="mt-1 text-xs text-muted">Based on {draft.baseVersionId} · author {draft.authorId} · {draft.testOutcomes.filter((item) => item.passed).length}/{draft.requiredTestIds.length} tests passed</p></div><Badge tone={draft.status === 'PUBLISHED_DEMO' ? 'success' : draft.status === 'REJECTED' ? 'danger' : 'warning'}>{versionStateLabel(draft.status)}</Badge></div>) : <p className="px-5 py-6 text-sm text-muted">No policy drafts yet.</p>}
        </CardBody>
      </Card>
    </div>
  );
}

export function PolicyAdminDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const role = useSession((state) => state.role);
  const versions = useAsync((_signal) => services.listPolicyVersions(), [], true);
  const drafts = useAsync((_signal) => services.listPolicyAdminDrafts({ role }), [role], role === 'POLICY_ADMIN');
  const [testerId, setTesterId] = useState('policy-reviewer-demo');
  const [reviewerId, setReviewerId] = useState('policy-reviewer-demo');
  const [notes, setNotes] = useState('Reviewed demo source notes and test outcomes; current authority applicability still needs qualified confirmation.');
  const [rollbackId, setRollbackId] = useState('');
  const [rollbackTarget, setRollbackTarget] = useState('ATAP-2026');
  const [error, setError] = useState<string | null>(null);
  const draftId = decodeURIComponent(id);
  const draft = drafts.status === 'success' ? drafts.data.find((item) => item.draftId === draftId) : undefined;
  const canonical = versions.status === 'success' ? versions.data.find((item) => item.id === draftId) : undefined;
  const base = draft && versions.status === 'success' ? versions.data.find((item) => item.id === draft.baseVersionId) : undefined;
  const selectedVersion = draft?.version ?? canonical;
  const differences = draft && base ? comparePolicyVersions(base, draft.version) : [];
  const impactVersionId = draft?.baseVersionId ?? canonical?.id ?? '';
  const impacts = useAsync(() => services.getPolicyImpact(impactVersionId, { role }), [impactVersionId, role], !!impactVersionId && role === 'POLICY_ADMIN');
  const affected = impacts.status === 'success' ? impacts.data : [];

  if (versions.status === 'loading' || versions.status === 'idle' || drafts.status === 'loading' || drafts.status === 'idle') return <LoadingBlock rows={5} />;
  if (versions.status === 'error') return <ErrorState error={versions.error} onRetry={versions.reload} />;
  if (drafts.status === 'error') return <ErrorState error={drafts.error} onRetry={drafts.reload} />;
  if (!selectedVersion) return <div><PageHeader title="Policy version not found" /><ButtonLink to="/admin/policies">Return to policy administration</ButtonLink></div>;
  const versionForActions = selectedVersion;

  async function act(action: () => Promise<unknown>) {
    try { setError(null); await action(); await drafts.reload(); await versions.reload(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Policy action failed.'); }
  }

  async function runTests() {
    await act(() => services.runPolicyAdminTests(draft!.draftId, testerId.trim(), { role }));
  }

  async function createRollback() {
    try {
      setError(null);
      const created = await services.rollbackPolicyAdminVersion(versionForActions.id, rollbackTarget, rollbackId.trim(), testerId.trim(), { role });
      navigate(`/admin/policies/${encodeURIComponent(created.draftId)}`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Rollback successor draft could not be created.'); }
  }

  return (
    <div>
      <PageHeader eyebrow="Policy administration · demo role" title={selectedVersion.programme} description={`${selectedVersion.id} · ${selectedVersion.verificationState.replaceAll('_', ' ').toLowerCase()}`} actions={<ButtonLink to="/admin/policies">Policy register</ButtonLink>} />
      {error && <p role="alert" className="mb-4 rounded-lg border border-danger/40 bg-danger/5 p-3 text-sm text-danger">{error}</p>}
      {draft && <div className="mb-4 flex flex-wrap items-center gap-2"><Badge tone={draft.status === 'PUBLISHED_DEMO' ? 'success' : draft.status === 'REJECTED' ? 'danger' : 'warning'}>{versionStateLabel(draft.status)}</Badge><span className="text-sm text-muted">Author {draft.authorId} · base {draft.baseVersionId}</span></div>}
      {draft?.status === 'PUBLISHED_DEMO' && <p className="mb-4"><Badge tone="warning">Prototype register only · no government or utility publication</Badge></p>}
      <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader title="Source and applicability" subtitle="Canonical source content is descriptive; only explicitly implemented rules are executable." />
          <CardBody className="space-y-3 text-sm">
            <Row label="Authority" value={selectedVersion.authority} /><Row label="Jurisdiction" value={selectedVersion.jurisdiction ?? 'Not specified'} /><Row label="Effective from" value={selectedVersion.effectiveFrom ?? 'Not specified'} /><Row label="Effective to" value={selectedVersion.effectiveTo ?? 'No end date supplied'} /><Row label="Published date" value={selectedVersion.published ?? 'Not supplied'} />
            {selectedVersion.sourceUrl && <a className="inline-block text-accent-strong underline" href={selectedVersion.sourceUrl} target="_blank" rel="noreferrer">Open source</a>}
            <ul className="list-disc space-y-1 border-t border-border pt-3 pl-5 text-xs text-muted">{selectedVersion.ruleSummaries.map((summary, index) => <li key={`${index}-${summary}`}>{summary}</li>)}</ul>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Structured version comparison" subtitle={draft ? `Compared with ${draft.baseVersionId}` : 'Canonical version record'} />
          <CardBody>
            {differences.length ? <div className="space-y-3">{differences.map((difference) => <div key={difference.field} className="rounded-lg border border-border p-3"><strong className="text-sm text-ink">{difference.field}</strong><div className="mt-2 grid gap-2 sm:grid-cols-2"><div className="text-xs text-muted"><div className="mb-1 font-medium text-subtle">Before</div><pre className="whitespace-pre-wrap font-sans">{difference.before}</pre></div><div className="text-xs text-muted"><div className="mb-1 font-medium text-subtle">After</div><pre className="whitespace-pre-wrap font-sans">{difference.after}</pre></div></div></div>)}</div> : <p className="text-sm text-muted">No draft differences recorded. Canonical historical versions are not edited in place.</p>}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Required test outcomes" subtitle="Tests check source fields, trace output and deterministic repeatability; they do not certify legal interpretation." />
          <CardBody className="space-y-3">
            {draft ? <>
              <label className="block text-[13px] font-medium text-ink" htmlFor="tester-id">Demo tester/reviewer ID</label><input id="tester-id" className="h-10 w-full rounded-md border border-border-strong bg-surface px-3 text-sm" value={testerId} onChange={(event) => setTesterId(event.target.value)} />
              <div className="space-y-2">{draft.requiredTestIds.map((id) => { const outcome = draft.testOutcomes.find((item) => item.testId === id); return <div key={id} className="rounded-lg border border-border p-3"><div className="flex items-center justify-between gap-2"><strong className="text-sm text-ink">{id.replaceAll('_', ' ')}</strong><Badge tone={outcome?.passed ? 'success' : outcome ? 'danger' : 'neutral'}>{outcome ? outcome.passed ? 'passed' : 'failed' : 'not run'}</Badge></div>{outcome && <p className="mt-1 text-xs text-muted">{outcome.detail} · {outcome.testedBy} · {outcome.at}</p>}</div>; })}</div>
              <Button onClick={() => void runTests()} disabled={draft.status !== 'DRAFT'}>Run required tests</Button>
              <Button onClick={() => void act(() => services.submitPolicyAdminDraft(draft.draftId, testerId.trim(), { role }))} disabled={draft.status !== 'DRAFT' || !draft.requiredTestIds.every((testId) => draft.testOutcomes.find((item) => item.testId === testId)?.passed)}>Submit for review</Button>
              {draft.status === 'IN_REVIEW' && <><TextInput label="Reviewer ID (must differ from author)" value={reviewerId} onChange={(event) => setReviewerId(event.target.value)} /><label className="block text-[13px] font-medium text-ink" htmlFor="review-notes">Reviewer notes</label><textarea id="review-notes" value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} className="w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-sm" /><div className="flex gap-2"><Button onClick={() => void act(() => services.reviewPolicyAdminDraft(draft.draftId, 'ACCEPT', reviewerId.trim(), notes, { role }))}>Accept draft</Button><Button variant="danger" onClick={() => void act(() => services.reviewPolicyAdminDraft(draft.draftId, 'REJECT', reviewerId.trim(), notes, { role }))}>Reject</Button></div></>}
              {draft.status === 'ACCEPTED' && <Button variant="primary" onClick={() => void act(() => services.publishPolicyAdminDraft(draft.draftId, testerId.trim(), { role }))}>Publish to demo register</Button>}
            </> : <p className="text-sm text-muted">This canonical record is historical and immutable. Create a successor draft before review or publication.</p>}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Affected scenarios and history" subtitle="Impacted saved scenario references stay immutable and require a new evaluation." />
          <CardBody className="space-y-3">
            {impacts.status === 'loading' || impacts.status === 'idle' ? <LoadingBlock rows={2} /> : impacts.status === 'error' ? <ErrorState error={impacts.error} onRetry={impacts.reload} /> : affected.length ? <ul className="space-y-1 text-sm text-muted">{affected.map((item) => <li key={`${item.projectId}-${item.scenarioId}-${item.snapshotId ?? 'draft'}`}>{item.projectId} / {item.scenarioId} · revision {item.revision}{item.snapshotId ? ` · ${item.snapshotId}` : ' · comparison input'} · historical evaluation preserved</li>)}</ul> : <p className="text-sm text-muted">No canonical scenario or saved snapshot references this version.</p>}
            {draft && <div className="space-y-2 border-t border-border pt-3">{draft.history.map((entry, index) => <div key={`${entry.action}-${index}`} className="rounded-lg bg-surface-sunken p-2 text-xs"><strong className="text-ink">{entry.action.replaceAll('_', ' ').toLowerCase()}</strong><p className="mt-1 text-muted">{entry.detail}</p><p className="mt-1 text-subtle">{entry.actorId} · {entry.at}</p></div>)}</div>}
            {draft?.status === 'PUBLISHED_DEMO' && <div className="grid gap-2 sm:grid-cols-2"><SelectInput label="Historical rule content" value={rollbackTarget} onChange={(event) => setRollbackTarget(event.target.value)} options={versions.data.map((version) => ({ value: version.id, label: version.id }))} /><TextInput label="Successor version ID" value={rollbackId} onChange={(event) => setRollbackId(event.target.value)} /><Button onClick={() => void createRollback()} disabled={!rollbackId.trim()}>Create rollback successor draft</Button></div>}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

function PolicyVersionRow({ version }: { version: PolicyVersionRecord }) {
  return <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"><div><Link to={`/admin/policies/${encodeURIComponent(version.id)}`} className="font-semibold text-accent-strong hover:underline">{version.programme} · {version.id}</Link><p className="mt-1 text-xs text-muted">{version.authority} · {version.jurisdiction ?? 'Jurisdiction not specified'} · {version.effectiveFrom ?? 'Effective date missing'}</p></div><Badge tone={version.verificationState === 'SOURCE_CHECKED_PARTIAL' ? 'warning' : 'neutral'}>{version.verificationState.replaceAll('_', ' ').toLowerCase()}</Badge></div>;
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between gap-3"><span className="text-muted">{label}</span><strong className="text-right text-ink">{value}</strong></div>;
}
