import type { Role } from '@/contracts/domain';
import type { Overlay } from '@/features/p04/workflow';
import { getP04Context } from '@/services/p04/canonical';
import { monitoringEvidenceVersion, resolveDiagnosis } from './diagnosis';
export type RevisionStatus =
  | 'DRAFT'
  | 'REQUESTED'
  | 'APPROVED_INTERNAL_DEMO'
  | 'DECLINED'
  | 'EVIDENCE_REQUESTED'
  | 'REEVALUATION_REQUIRED';
export interface RevisionDraft {
  id: string;
  projectId: string;
  parentId: string;
  eventId: string;
  version: number;
  predecessorId?: string;
  additionalKwp: 50 | 100;
  evidenceVersion: string;
  status: RevisionStatus;
  requiresReevaluation?: boolean;
  decisions: { action: string; actor: Role; reason: string; at: string }[];
}
export interface RevisionHandoff {
  contractVersion: 'P04-REVISION-1';
  projectId: string;
  draftId: string;
  revision: number;
  parentSnapshotId: string;
  diagnosisEventId: string;
  evidenceVersion: string;
  changes: { additionalKwp: 50 | 100; proposedTotalKwp: number };
  installedKwp: 200;
  studioStatus: 'PENDING_P03';
  evaluationStatus: 'PENDING_P02';
}
export function createRevision(
  o: Overlay,
  projectId: string,
  parentId: string,
  eventId: string,
  additionalKwp: 50 | 100,
  role: Role,
  reason: string,
  predecessorId?: string,
): Overlay {
  const old = o.revisionDraft;
  if (
    !['BUSINESS', 'DEVELOPER', 'APPROVER'].includes(role) ||
    (role === 'APPROVER' && !predecessorId)
  )
    throw new Error(
      'A business editor creates the initial draft; reviewers modify an existing proposal.',
    );
  if (!reason.trim() || ![50, 100].includes(additionalKwp))
    throw new Error('Supported proposed capacity and reason required.');
  const c = getP04Context(projectId, role, parentId);
  const compatibleDemo = o.demoOperationalReview?.compatibleExpansions && o.demoOperationalReview.source.projectId === projectId && o.demoOperationalReview.source.snapshotId === parentId && o.installationEvidence?.capacityKwp === 200 && !!o.commissioningEvidence;
  if ((projectId !== 'PROJ-C' && !compatibleDemo) || !c.snapshots.some((s) => s.id === parentId))
    throw new Error('Matching installed parent snapshot required.');
  const event = resolveDiagnosis(c, o, eventId);
  if (event?.kind !== 'DEMAND_GROWTH')
    throw new Error(
      'Expansion drafts require the separate demand-growth review; verify performance or missing readings first.',
    );
  if (old && old.id !== predecessorId)
    throw new Error(
      'An existing revision cannot be overwritten. Explicitly create a successor.',
    );
  if (!old && predecessorId) throw new Error('Unknown predecessor revision.');
  const version =
    Math.max(
      old?.version ?? 0,
      ...(o.revisionHistory ?? []).map((r) => r.version),
      0,
    ) + 1;
  const draft: RevisionDraft = {
    id: projectId === 'PROJ-C' ? `DEMO-REV-C-v${version}` : `DEMO-REV-${projectId}-${parentId}-v${version}`,
    projectId,
    parentId,
    eventId,
    version,
    predecessorId,
    additionalKwp,
    evidenceVersion: event.evidenceVersion,
    status: 'DRAFT',
    decisions: [
      {
        action: predecessorId ? 'MODIFIED_SUCCESSOR' : 'CREATED',
        actor: role,
        reason,
        at: new Date().toISOString(),
      },
    ],
  };
  return {
    ...o,
    revisionDraft: draft,
    revisionHistory: old
      ? [...(o.revisionHistory ?? []), structuredClone(old)]
      : (o.revisionHistory ?? []),
  };
}
export function revisionHandoff(draft: RevisionDraft): RevisionHandoff {
  return {
    contractVersion: 'P04-REVISION-1',
    projectId: draft.projectId,
    draftId: draft.id,
    revision: draft.version,
    parentSnapshotId: draft.parentId,
    diagnosisEventId: draft.eventId,
    evidenceVersion: draft.evidenceVersion,
    changes: {
      additionalKwp: draft.additionalKwp,
      proposedTotalKwp: 200 + draft.additionalKwp,
    },
    installedKwp: 200,
    studioStatus: 'PENDING_P03',
    evaluationStatus: 'PENDING_P02',
  };
}
export function decideRevision(
  o: Overlay,
  eventId: string,
  role: Role,
  decision:
    | 'REQUESTED'
    | 'APPROVED_INTERNAL_DEMO'
    | 'DECLINED'
    | 'EVIDENCE_REQUESTED',
  reviewed = false,
  reason = 'Synthetic review decision',
): Overlay {
  const d = o.revisionDraft;
  if (!d || d.eventId !== eventId)
    throw new Error('Prepare a matching event draft first.');
  if (
    d.evidenceVersion !== monitoringEvidenceVersion(o) ||
    d.requiresReevaluation ||
    d.status === 'REEVALUATION_REQUIRED'
  )
    throw new Error('Evidence changed. Create and evaluate a successor draft.');
  if (['APPROVED_INTERNAL_DEMO', 'DECLINED'].includes(d.status))
    throw new Error(
      'A final revision cannot be overwritten; create an explicit successor.',
    );
  if (decision === 'REQUESTED') {
    if (!['BUSINESS', 'DEVELOPER'].includes(role) || d.status !== 'DRAFT')
      throw new Error(
        'Business editor and current draft required to request review.',
      );
  } else if (
    role !== 'APPROVER' ||
    d.status !== 'REQUESTED' ||
    (decision === 'APPROVED_INTERNAL_DEMO' && !reviewed)
  )
    throw new Error('Assigned approver and current reviewed request required.');
  if (!reason.trim()) throw new Error('Decision reason required.');
  const next = {
    ...d,
    status: decision,
    decisions: [
      ...d.decisions,
      { action: decision, actor: role, reason, at: new Date().toISOString() },
    ],
  };
  return {
    ...o,
    revisionDraft: next,
    ...(decision === 'APPROVED_INTERNAL_DEMO'
      ? {
          decisionSnapshots: [
            ...(o.decisionSnapshots ?? []),
            {
              id: `DEMO-DECISION-${d.id}`,
              parentId: d.parentId,
              eventId,
              additionalKwp: d.additionalKwp,
              proposedTotalKwp: 200 + d.additionalKwp,
              installedKwp: 200 as const,
              createdAt: new Date().toISOString(),
              status: 'APPROVED_INTERNAL_DEMO' as const,
            },
          ],
        }
      : {}),
  };
}
