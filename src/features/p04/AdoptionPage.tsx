import { useSnapshots } from '@/features/studio/snapshots';
import { IntegrationRequests } from './IntegrationRequests';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Circle, LockKeyhole } from 'lucide-react';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/feedback/States';
import { useP04, Header, Action, AuditTrail, human } from './ui';
import { completeMilestone, useWorkflow } from './workflow';
import { InternalReview } from './InternalReview';
import { PropertyConsent } from './PropertyConsent';
import { RfqInspection } from './RfqInspection';
import { CommitmentGates } from './CommitmentGates';
import { Commissioning } from './Commissioning';
import { Drawer } from './Drawer';
import {
  milestoneBlockers,
} from './adoptionRules';
import { PathwayFunding } from './PathwayFunding';
import { adoptionLifecycle, adoptionMilestone } from './adoptionLifecycle';
import { AdoptionHistory } from './AdoptionHistory';
import { InstalledSystemOverview } from './InstalledSystemOverview';
import { demandGrowthEventId } from '@/domain/monitoring/diagnosis';
import { SupplierAdoption } from './SupplierAdoption';
import { supplierPlan } from './supplierPlan';
import { FastTrackAdoption, FastTrackProgress, OperationalDemoAction } from './FastTrackAdoption';
const owners = [
  'Business',
  'Approver',
  'Business / Landlord',
  'EPC / Business',
  'Finance / Business',
  'Business / EPC',
  'EPC / Utility',
  'Energy manager',
];
const dependencies = [
  'Validated assessment',
  'Approval of the current plan',
  'Ownership evidence or written consent',
  'RFQ scope and passed inspection',
  'Accepted financing; disbursement separate',
  'Internal, property, technical, finance and contract evidence',
  'Installation proof and applicable permissions',
  'Commissioned asset evidence',
];
export default function AdoptionPage() {
  const w = useP04(),
    [selected, setSelected] = useState<number | null>(null);
  const [params, setParams] = useSearchParams();
  const requestedMilestone = params.get('milestone');
  const plan = supplierPlan(w);
  const activeMilestone = params.get('step') === 'solar-rfq' && plan.saved && !plan.nonSolar && !plan.installed ? 3 : selected;
  function changeMilestone(next: number | null) {
    setSelected(next);
    if (params.has('step')) {
      const updated = new URLSearchParams(params);
      updated.delete('step');
      setParams(updated, { replace: true });
    }
  }
  useEffect(() => {
    const index = w.c.roadmap.findIndex((milestone) => milestone.id === requestedMilestone);
    if (index >= 0) setSelected(index);
  }, [requestedMilestone, w.c.roadmap]);
  const studioSaved = useSnapshots((s) => s.snapshots.some((snapshot) => snapshot.projectId === w.project.id));
  const lifecycle = adoptionLifecycle(w);
  const histories = useWorkflow((state) => state.overlays);
  const previousWorkflows = Object.entries(histories).filter(([key, overlay]) => key.startsWith(w.project.id + ':') && key !== `${w.project.id}:${w.snapshotId}` && overlay.preferredSelection);
  const historical = !w.preferred && !!w.o.preferredSelection;
  const readOnlyMilestone = !w.preferred || lifecycle.readOnly || (lifecycle.installed && activeMilestone !== 6 && activeMilestone !== 7);
  if (!w.c.snapshots.length || (!w.preferred && !lifecycle.installed && !historical))
    return (
      <>
        <Header w={w} title="Adoption Workspace" description="" actions={<FastTrackAdoption w={w} />} />
        <EmptyState
          title={studioSaved ? "Select a saved scenario for implementation" : "Choose a preferred scenario"}
          body="Evaluate and save a scenario, then select it as preferred in Energy Studio to prepare implementation."
          action={
            <ButtonLink to={w.base + '/studio'}>Energy Studio</ButtonLink>
          }
        />
      </>
    );
  const current = w.c.roadmap.findIndex((m) => !w.o.milestones.includes(m.id));
  return (
    <div className="space-y-5">
      <Header
        w={w}
        title="Adoption Workspace"
        description=""
        contextScenario={w.o.adoptionContext?.scenarioId}
        contextVersion={w.o.adoptionContext?.version}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={lifecycle.operational ? 'success' : 'info'} className="rounded-full" title="Current lifecycle status">{historical ? 'Historical workflow' : lifecycle.phase}</Badge>
            <FastTrackAdoption w={w} />
            <OperationalDemoAction w={w} />
            {!lifecycle.installed && <ButtonLink size="sm" style={{ borderRadius: 8 }} to={w.base + '/reports?snapshot=' + w.snapshotId}>Version report</ButtonLink>}
          </div>
        }
      />
      {w.preferred && <div className="flex flex-wrap items-center gap-2 text-xs text-muted"><Badge tone="success">Evaluated</Badge><Badge tone="neutral">Saved</Badge><Badge tone="info">Preferred</Badge><Badge tone={w.o.review === 'APPROVED_DEMO' ? 'success' : 'warning'}>{w.o.review === 'APPROVED_DEMO' ? 'Approved' : 'Approval required'}</Badge></div>}
      <FastTrackProgress w={w} />
      {w.o.revisionParentSnapshotId && <Card><CardBody><p className="text-sm">This proposal has a separate implementation workflow. The original installation and approvals remain in its history.</p><ButtonLink size="sm" className="mt-3" to={`${w.base}/adoption?snapshot=${w.o.revisionParentSnapshotId}`}>Original installation history</ButtonLink></CardBody></Card>}
      <SupplierAdoption w={w} openRequests={() => changeMilestone(3)} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
        <Card data-tour="adoption-roadmap">
          <CardHeader
            title="Adoption roadmap"
            subtitle={
              (lifecycle.canonicalInstalled ? w.c.roadmap.filter((m) => adoptionMilestone(w, m.id).recorded).length : w.o.milestones.length) + ' of ' + w.c.roadmap.length + ' stages documented'
            }
            actions={<Badge tone={lifecycle.readOnly || historical ? 'neutral' : 'warning'}>{lifecycle.readOnly || historical ? 'Implementation history' : human(w.o.review)}</Badge>}
          />
          <CardBody>
            <ol>
              {w.c.roadmap.map((m, i) => {
                const milestone = adoptionMilestone(w, m.id);
                const done = milestone.done,
                  Icon = done ? CheckCircle2 : !lifecycle.readOnly && i > 4 ? LockKeyhole : Circle;
                return (
                  <li
                    key={m.id}
                    className="relative border-l border-border pb-4 pl-5 last:border-transparent last:pb-0"
                  >
                    <Icon
                      className={
                        'absolute -left-2.5 top-1 bg-surface ' +
                        (done ? 'text-accent-strong' : 'text-subtle')
                      }
                      size={20}
                    />
                    <button
                      onClick={() => changeMilestone(i)}
                      type="button"
                      className="flex w-full flex-wrap items-center justify-between gap-2 rounded-md px-2 py-1 text-left hover:bg-surface-sunken"
                    >
                      <span>
                        <strong className="text-sm">{m.title}</strong>
                        <span className="mt-1 block text-xs text-muted">
                          {owners[i]}
                        </span>
                      </span>
                      <Badge
                        tone={
                          milestone.status.includes('review required') ? 'warning' : done
                            ? 'success'
                            : !lifecycle.readOnly && i === current
                              ? 'warning'
                              : 'neutral'
                        }
                      >
                        {lifecycle.canonicalInstalled ? milestone.status : done || milestone.status !== 'Pending' ? milestone.status : i === current ? 'Next milestone' : 'Pending'}
                      </Badge>
                    </button>
                  </li>
                );
              })}
            </ol>
          </CardBody>
        </Card>
        <div className="space-y-5">
          {lifecycle.installed && <InstalledSystemOverview w={w} />}
          {w.preferred && !lifecycle.readOnly && <Card>
            <CardHeader
              title="Next action"
              subtitle={w.c.roadmap[current]?.title ?? 'Milestones recorded'}
            />
            <CardBody>
              <p className="mb-4 text-sm text-muted">
                {dependencies[current] ??
                  'Continue monitoring against the approved baseline.'}
              </p>
              <Button
                size="sm"
                variant="primary"
                onClick={() => changeMilestone(current < 0 ? 7 : current)}
              >
                Open milestone
              </Button>
              <div className="mt-4 border-t border-border pt-4 text-sm">
                <strong>{lifecycle.installed ? lifecycle.commissioningDate ? 'Monitoring readiness' : 'Commissioning required' : 'Commitment remains conditional'}</strong>
                <p className="mt-2 text-muted">
                  {lifecycle.commissioningDate ? 'Commissioning is recorded; complete monitoring readiness.' : lifecycle.installed ? 'Installation is recorded; commissioning is still required.' : w.o.milestones.includes('MILE-06')
                    ? 'Installation prerequisites recorded; proof still required.'
                    : 'External permissions, technical scope and financing must be evidenced before installation.'}
                </p>
              </div>
            </CardBody>
          </Card>}
          {lifecycle.readOnly && <details className="rounded-lg border border-border bg-surface p-4">
            <summary className="cursor-pointer text-sm font-medium">Implementation records</summary>
            <Button size="sm" className="mt-3" style={{ borderRadius: 8 }} onClick={() => changeMilestone(5)}>View installation history</Button>
          </details>}
          {lifecycle.canonicalInstalled && <details className="rounded-lg border border-border bg-surface p-4">
            <summary className="cursor-pointer text-sm font-medium">Expansion proposal{w.o.revisionDraft ? ` · ${human(w.o.revisionDraft.status)}` : ''}</summary>
            {w.o.revisionDraft ? <p className="mt-3 text-[13px] text-muted">{w.o.revisionDraft.additionalKwp} kWp additional · {(lifecycle.capacityKwp ?? 0) + w.o.revisionDraft.additionalKwp} kWp proposed. The installed system is unchanged.</p> : <p className="mt-3 text-[13px] text-muted">No expansion proposal has been created.</p>}
            <ButtonLink size="sm" className="mt-3" style={{ borderRadius: 8 }} to={`${w.base}/monitor/review/${demandGrowthEventId}`}>Review expansion</ButtonLink>
          </details>}
          {!lifecycle.installed && <details className="rounded-lg border border-border bg-surface p-4">
            <summary className="cursor-pointer text-sm font-medium">Explore future operational lifecycle</summary>
            <p className="mt-3 text-xs text-muted">Open the separately selected future lifecycle; this does not complete the current installation.</p>
            <ButtonLink size="sm" className="mt-3" style={{ borderRadius: 8 }} to="/app/projects/PROJ-C/adoption">Open future lifecycle</ButtonLink>
          </details>}
        </div>
      </div>
      <IntegrationRequests w={w} />
      {previousWorkflows.length > 0 && <details className="rounded-lg border border-border bg-surface p-4"><summary className="cursor-pointer text-sm font-medium">Scenario workflow history ({previousWorkflows.length})</summary><ul className="mt-3 space-y-2">{previousWorkflows.map(([key, overlay]) => <li key={key}><ButtonLink size="sm" to={`${w.base}/adoption?snapshot=${key.slice(w.project.id.length + 1)}`}>{overlay.adoptionContext?.scenarioId ?? 'Saved scenario'} · {human(overlay.review)}</ButtonLink></li>)}</ul></details>}
      <details className="rounded-md border border-border bg-surface px-5 py-4">
        <summary className="cursor-pointer text-sm font-medium">
          Activity and decision history ({w.o.audit.length})
        </summary>
        <AuditTrail w={w} />
      </details>
      <Drawer
        open={activeMilestone !== null}
        onClose={() => changeMilestone(null)}
        title={activeMilestone == null ? 'Milestone' : w.c.roadmap[activeMilestone].title}
      >
        <div className="rounded-md border border-border bg-surface-sunken p-4 text-sm">
          <p>
            Responsible team: {owners[activeMilestone ?? 0]}
          </p>
          <p className="mt-2 text-muted">{dependencies[activeMilestone ?? 0]}</p>
        </div>
        {readOnlyMilestone ? <AdoptionHistory w={w} index={activeMilestone ?? 0} /> : <>
        <div hidden={activeMilestone !== 1}>
          <InternalReview w={w} />
        </div>
        <div hidden={activeMilestone !== 2}>
          <PropertyConsent w={w} />
        </div>
        <div hidden={activeMilestone !== 3}>
          <RfqInspection w={w} />
        </div>
        <div hidden={activeMilestone !== 4}>
          <PathwayFunding w={w} />
        </div>
        <div hidden={activeMilestone !== 5}>
          <CommitmentGates w={w} />
        </div>
        <div hidden={activeMilestone !== 6}>
          {w.o.adoptionContext?.pathway === 'PROCUREMENT' ? (
            <>
              <p className="mb-3 text-sm">
                PV installation and commissioning: NOT_APPLICABLE.
              </p>
              <Action
                label="Record supply activation evidence"
                disabled={w.role === 'APPROVER'}
                description="Record supply activation and certificate evidence. This does not record a solar installation."
                onConfirm={(reason) =>
                  w.command('PROCUREMENT_ACTIVATED', reason, (o) => ({
                    ...o,
                    procurementActivationEvidence: reason,
                  }))
                }
              />
            </>
          ) : (
            <Commissioning w={w} />
          )}
        </div>
        <div hidden={activeMilestone !== 7}>
          <ButtonLink to={`${w.base}/monitor`}>
            Energy Monitor
          </ButtonLink>
        </div>
        {activeMilestone !== null &&
          activeMilestone > 0 &&
          !w.o.milestones.includes(w.c.roadmap[activeMilestone].id) && (
            <Action
              label="Record milestone after checking prerequisites"
              disabled={w.role === 'APPROVER'}
              description="Record this milestone after checking every prerequisite."
              onConfirm={(reason) =>
                w.command('MILESTONE_REVIEWED', reason, (o) =>
                  completeMilestone(o, w.c.roadmap[activeMilestone].id, reason),
                )
              }
            />
          )}
        {activeMilestone != null && activeMilestone > 0 && (
          <ul className="space-y-2 text-sm text-muted">
            {milestoneBlockers(w.o, w.c.roadmap[activeMilestone].id).map((message) => (
              <li key={message}>Required: {message}</li>
            ))}
          </ul>
        )}
        </>}
      </Drawer>
    </div>
  );
}
