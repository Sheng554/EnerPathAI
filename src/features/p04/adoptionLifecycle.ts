import type { Workspace } from './ui';
import { isMilestoneCurrent } from './adoptionRules';

/** Read-only lifecycle projection. Expansion drafts never contribute installed assets. */
export function adoptionLifecycle(w: Workspace) {
  const snapshot = w.c.snapshots[0];
  const assets = snapshot?.input.assets.filter((asset) => asset.kind === 'PV' && asset.state === 'INSTALLED') ?? [];
  const canonicalInstalled = assets.length > 0 && !w.o.revisionParentSnapshotId;
  // The existing context exposes the installed-history date for SITE-C only.
  const canonicalDate = canonicalInstalled ? w.c.commissioningDate : undefined;
  const installation = w.o.installationEvidence;
  const installed = canonicalInstalled || !!installation;
  const recordedCommissioning = !!installation && !!w.o.commissioningEvidence
    && Number.isFinite(Date.parse(w.o.commissioningEvidence.date))
    && w.o.commissioningEvidence.date >= installation.date;
  const validCommissioning = recordedCommissioning && isMilestoneCurrent(w.o, 'MILE-06');
  const commissioningDate = canonicalDate ?? (recordedCommissioning ? w.o.commissioningEvidence?.date : undefined);
  const operational = !!commissioningDate && (canonicalInstalled
    ? w.c.observations.some((record) => record.actualKwh != null)
    : validCommissioning && isMilestoneCurrent(w.o, 'MILE-08'));
  const supplyActive = w.o.adoptionContext?.pathway === 'PROCUREMENT' && !!w.o.procurementActivationEvidence && isMilestoneCurrent(w.o, 'MILE-08');
  const phase = operational || supplyActive ? 'Operational' : installed ? 'Commissioning'
    : isMilestoneCurrent(w.o, 'MILE-06') ? 'Installing' : 'Planning';
  return {
    phase, installed, canonicalInstalled, operational,
    readOnly: canonicalInstalled || operational || supplyActive,
    capacityKwp: canonicalInstalled || (w.o.revisionParentSnapshotId && assets.length && !recordedCommissioning) ? assets.reduce((total, asset) => total + (asset.capacityKwp ?? 0), 0) : installation?.capacityKwp,
    panelCount: canonicalInstalled ? assets.reduce((total, asset) => total + (asset.quantity ?? 0), 0) : installation?.panelCount,
    installationDate: canonicalInstalled ? snapshot?.input.implementationDate : installation?.date,
    commissioningDate,
    commissioningStatus: canonicalDate || validCommissioning ? 'Commissioning completed' : recordedCommissioning ? 'Commissioning recorded · review required' : installed ? 'Commissioning pending' : 'Not started',
    installationStatus: installed ? 'Installation completed' : phase === 'Installing' ? 'In progress' : 'Not started',
  };
}

export function adoptionMilestone(w: Workspace, id: string) {
  if (w.o.adoptionContext?.pathway === 'PROCUREMENT' && ['MILE-03', 'MILE-04', 'MILE-07'].includes(id)) return { recorded: w.o.milestones.includes(id), done: w.o.milestones.includes(id), status: 'Not applicable' };
  const lifecycle = adoptionLifecycle(w);
  const receipts = w.o.milestoneRecords?.filter((record) => record.id === id && (!lifecycle.canonicalInstalled || record.version === w.snapshotId)) ?? [];
  const completed = receipts.some((record) => record.status === 'COMPLETED' || record.status === 'NOT_APPLICABLE');
  const latest = receipts.at(-1);
  if (lifecycle.canonicalInstalled) {
    if (completed) return { recorded: true, done: true, status: latest?.status === 'REVIEW_REQUIRED' ? 'Historical completion · review required' : 'Completed' };
    if (id === 'MILE-06') return { recorded: true, done: false, status: 'Installation recorded' };
    if (id === 'MILE-07' && lifecycle.commissioningDate) return { recorded: true, done: false, status: 'Commissioning recorded' };
    if (id === 'MILE-08' && w.c.observations.length) return { recorded: false, done: false, status: 'Energy records available' };
    return { recorded: false, done: false, status: 'History unavailable' };
  }
  const current = w.o.milestones.includes(id);
  return {
    recorded: current || completed,
    done: current,
    status: current ? latest?.status === 'NOT_APPLICABLE' ? 'Not applicable' : 'Recorded'
      : latest?.status === 'REVIEW_REQUIRED' ? 'Review required' : completed ? 'Historical completion · review required' : 'Pending',
  };
}
