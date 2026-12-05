import { useState } from 'react';
import { CheckCircle2, Circle, LockKeyhole } from 'lucide-react';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/feedback/States';
import { useP04, Header, Action, AuditTrail, human } from './ui';
import { completeMilestone } from './workflow';
import { InternalReview } from './InternalReview';
import { PropertyConsent } from './PropertyConsent';
import { RfqInspection } from './RfqInspection';
import { CommitmentGates } from './CommitmentGates';
import { Commissioning } from './Commissioning';
import { Drawer } from './Drawer';
import {
  adoptionVersion,
  milestoneBlockers,
  type Pathway,
} from './adoptionRules';
import { PathwayFunding } from './PathwayFunding';
import { useJourneys } from '@/services/p04/journeys';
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
  'Exact snapshot approval',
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
  const [pathway, setPathway] = useState<Pathway>(
    w.o.adoptionContext?.pathway ?? 'LOAN',
  );
  const proposals = useJourneys((s) => s.proposals);
  if (w.project.id === 'PROJ-C')
    return (
      <div className="space-y-5">
        <Header w={w} title="Simulated installed lifecycle" description="" />
        <Card>
          <CardHeader title="200 kWp installed · SNAP-C-001" />
          <CardBody>
            <p className="mb-4 text-sm text-muted">
              Seeded future lifecycle, commissioned on {w.c.commissioningDate}.
              This installation is separate from Project A adoption evidence;
              new proposals do not change its asset register.
            </p>
            <div className="flex flex-wrap gap-3">
              <ButtonLink to={`${w.base}/monitor`}>Open monitoring</ButtonLink>
              <ButtonLink to={`${w.base}/reports`}>Outcome report</ButtonLink>
            </div>
          </CardBody>
        </Card>
      </div>
    );
  if (!w.c.snapshots.length)
    return (
      <>
        <Header w={w} title="Adoption workspace" description="" />
        <EmptyState
          title="A saved evaluation is required"
          body="Future development does not require an existing bill. Complete the assessment and save a supported scenario first."
          action={
            <ButtonLink to={w.base + '/assessment'}>Open assessment</ButtonLink>
          }
        />
      </>
    );
  const current = w.c.roadmap.findIndex((m) => !w.o.milestones.includes(m.id));
  return (
    <div className="space-y-5">
      <Header
        w={w}
        title="Adoption workspace"
        description=""
        contextScenario={w.o.adoptionContext?.scenarioId}
        contextVersion={w.o.adoptionContext?.version}
        actions={
          <ButtonLink to={w.base + '/reports?snapshot=' + w.snapshotId}>
            Version report
          </ButtonLink>
        }
      />
      {w.project.id === 'PROJ-A' && (
        <details className="rounded border border-border bg-surface p-4">
          <summary className="cursor-pointer text-sm font-medium">
            Adoption pathway · {w.o.adoptionContext?.pathway ?? 'LOAN'}
          </summary>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label className="text-sm">
              Canonical pathway{' '}
              <select
                aria-label="Adoption pathway"
                className="ml-2 rounded border border-border p-2"
                value={pathway}
                onChange={(e) => setPathway(e.target.value as Pathway)}
              >
                <option value="LOAN">Loan</option>
                <option value="PURCHASE">Cash purchase</option>
                <option value="PPA">PPA · rented scenario</option>
                <option value="PROCUREMENT">Procurement</option>
              </select>
            </label>
            <Action
              label="Use pathway for adoption review"
              disabled={w.role === 'APPROVER'}
              description={`${pathway}. Use a labelled canonical scenario projection. Existing snapshot and financial application stay unchanged. Prior milestone evidence requires renewed review.`}
              onConfirm={(reason) =>
                w.command('ADOPTION_PATHWAY_CHANGED', reason, (o) => ({
                  ...o,
                  adoptionContext: {
                    pathway,
                    scenarioId: {
                      LOAN: 'P-LOAN',
                      PURCHASE: 'P-CASH',
                      PPA: 'P-PPA',
                      PROCUREMENT: 'P-GET',
                    }[pathway],
                    version:
                      pathway === 'LOAN'
                        ? w.snapshotId
                        : `DEMO-ADOPTION-${pathway}-r1`,
                    propertyMode: pathway === 'PPA' ? 'RENTED' : 'OWNED',
                  },
                  review: 'REVIEW_REQUIRED',
                  rentalConsent: proposals.at(-1)?.status ?? 'PENDING',
                }))
              }
            />
          </div>
          <p className="mt-3 text-xs text-muted">
            Canonical projection for conditional adoption review; no new
            calculation or installed record is created.
          </p>
        </details>
      )}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader
            title="Adoption roadmap"
            subtitle={
              w.o.milestones.length + ' of ' + w.c.roadmap.length + ' recorded'
            }
            actions={<Badge tone="warning">{human(w.o.review)}</Badge>}
          />
          <CardBody>
            <ol>
              {w.c.roadmap.map((m, i) => {
                const done = w.o.milestones.includes(m.id),
                  Icon = done ? CheckCircle2 : i > 4 ? LockKeyhole : Circle;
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
                      onClick={() => setSelected(i)}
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
                          done
                            ? 'success'
                            : i === current
                              ? 'warning'
                              : 'neutral'
                        }
                      >
                        {done
                          ? w.o.milestoneRecords
                              ?.filter((r) => r.id === m.id)
                              .at(-1)?.status === 'NOT_APPLICABLE'
                            ? 'Not applicable'
                            : 'Recorded'
                          : w.o.milestoneRecords
                                ?.filter((r) => r.id === m.id)
                                .at(-1)?.status === 'REVIEW_REQUIRED'
                            ? 'Review required'
                            : i === current
                              ? 'Next milestone'
                              : 'Pending'}
                      </Badge>
                    </button>
                  </li>
                );
              })}
            </ol>
          </CardBody>
        </Card>
        <div className="space-y-5">
          <Card>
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
                onClick={() => setSelected(current < 0 ? 7 : current)}
              >
                Open milestone
              </Button>
              <div className="mt-4 border-t border-border pt-4 text-sm">
                <strong>Commitment remains conditional</strong>
                <p className="mt-2 text-muted">
                  {w.o.milestones.includes('MILE-06')
                    ? 'Installation prerequisites recorded; proof still required.'
                    : 'External permissions, technical scope and financing must be evidenced before installation.'}
                </p>
              </div>
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Installed lifecycle demo" />
            <CardBody>
              <p className="mb-4 text-sm text-muted">
                PROJ-C is the seeded future of this company: 200 kWp
                commissioned in 2027.
              </p>
              <ButtonLink size="sm" to="/app/projects/PROJ-C/monitor">
                Open simulated lifecycle
              </ButtonLink>
            </CardBody>
          </Card>
        </div>
      </div>
      <details className="rounded-md border border-border bg-surface px-5 py-4">
        <summary className="cursor-pointer text-sm font-medium">
          Activity and decision history ({w.o.audit.length})
        </summary>
        <AuditTrail w={w} />
      </details>
      <Drawer
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected == null ? 'Milestone' : w.c.roadmap[selected].title}
      >
        <div className="rounded-md border border-border bg-surface-sunken p-4 text-sm">
          <p>
            {adoptionVersion(w.o, w.snapshotId)} · {owners[selected ?? 0]}
          </p>
          <p className="mt-2 text-muted">{dependencies[selected ?? 0]}</p>
        </div>
        <div hidden={selected !== 1}>
          <InternalReview w={w} />
        </div>
        <div hidden={selected !== 2}>
          <PropertyConsent w={w} />
        </div>
        <div hidden={selected !== 3}>
          <RfqInspection w={w} />
        </div>
        <div hidden={selected !== 4}>
          <PathwayFunding w={w} />
        </div>
        <div hidden={selected !== 5}>
          <CommitmentGates w={w} />
        </div>
        <div hidden={selected !== 6}>
          {w.o.adoptionContext?.pathway === 'PROCUREMENT' ? (
            <>
              <p className="mb-3 text-sm">
                PV installation and commissioning: NOT_APPLICABLE.
              </p>
              <Action
                label="Record supply activation evidence"
                disabled={w.role === 'APPROVER'}
                description="Record synthetic procurement activation and certificate references; no PV installation is inferred."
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
        <div hidden={selected !== 7}>
          <ButtonLink to="/app/projects/PROJ-C/monitor">
            Open seeded monitoring records
          </ButtonLink>
        </div>
        {selected !== null &&
          selected > 0 &&
          !w.o.milestones.includes(w.c.roadmap[selected].id) && (
            <Action
              label="Record milestone after checking prerequisites"
              disabled={w.role === 'APPROVER'}
              description={
                w.snapshotId +
                ' · ' +
                w.c.roadmap[selected].id +
                '. All prerequisites must pass.'
              }
              onConfirm={(reason) =>
                w.command('MILESTONE_REVIEWED', reason, (o) =>
                  completeMilestone(o, w.c.roadmap[selected].id, reason),
                )
              }
            />
          )}
        {selected != null && selected > 0 && (
          <ul className="space-y-2 text-sm text-muted">
            {milestoneBlockers(w.o, w.c.roadmap[selected].id).map((message) => (
              <li key={message}>Required: {message}</li>
            ))}
          </ul>
        )}
      </Drawer>
    </div>
  );
}
