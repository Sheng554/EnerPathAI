import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/Button';
import { Action, type Workspace } from './ui';
import { Chart } from './Chart';
import { useShares } from '@/services/p04/shares';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Drawer } from './Drawer';
import { inputClass } from './ui';
import { businessStatus, isBusinessField, businessFieldValue } from './presentation';
import {
  useJourneys,
  emptyProposalTerms,
  proposalFields,
  rentalConsent,
  type ProposalTerms,
} from '@/services/p04/journeys';
export function PropertyConsent({ w }: { w: Workspace }) {
  const l = w.c.landlord;
  const proposals = useJourneys((s) => s.proposals).filter((proposal) => proposal.projectId === w.project.id && proposal.scenarioVersion === (w.o.adoptionContext?.version ?? w.snapshotId)),
    latest = proposals.at(-1);
  const response = useShares((s) => s.responses[latest?.shareId ?? '']);
  const [editing, setEditing] = useState(false),
    [terms, setTerms] = useState<ProposalTerms>({ ...emptyProposalTerms });
  const labels: Record<keyof ProposalTerms, string> = {
    layoutEvidence: 'Authorised installation layout / missing evidence',
    roofAccess: 'Roof access and usage rights',
    maintenance: 'Maintenance responsibilities',
    insurance: 'Insurance responsibilities',
    ownership: 'Asset ownership',
    endOfLease: 'End-of-lease arrangements',
    supportingEvidence: 'Supporting evidence references',
  };
  return (
    <Card>
      <CardHeader
        title="Property rights & consent"
        subtitle={`Site tenure: ${w.c.site.ownership.value.toLowerCase()}`}
      />
      <CardBody>
        {w.o.adoptionContext?.propertyMode === 'RENTED' && (
          <Action
            label="Record lease conflict resolution evidence"
            disabled={w.role === 'APPROVER'}
            description="Record the agreed extension or removal terms for the five-year mismatch. Landlord consent alone does not resolve this condition."
            onConfirm={(reason) =>
              w.command('LEASE_EVIDENCE_RECORDED', reason, (o) => ({
                ...o,
                leaseResolutionEvidence: reason,
              }))
            }
          />
        )}
        <Action
          label="Record owned-site evidence"
          disabled={
            w.role === 'APPROVER' || w.c.site.ownership.value !== 'OWNED'
          }
          description="Record supporting ownership evidence. Applicable installation permissions still require review."
          onConfirm={(reason) =>
            w.command('PROPERTY_EVIDENCE_RECORDED', reason, (o) => ({
              ...o,
              landlord: 'OWNED_VERIFIED_DEMO',
            }))
          }
        />
        {l && w.o.adoptionContext?.propertyMode === 'RENTED' && (
          <details className="mt-5">
            <summary className="cursor-pointer text-sm font-medium">
              Rental / PPA proposal
            </summary>
            <div className="mt-4 space-y-4">
              <p className="text-sm text-muted">
                Rental proposal: {latest ? businessStatus(latest.status) : 'Not created'} · consent
                blocker: {rentalConsent(proposals).consentBlocker}.{' '}
                {response?.decision === 'DECLINED_DEMO'
                  ? 'Consent blocker remains open.'
                  : ''}{' '}
                {response?.reason}
              </p>
              <Badge tone="warning">
                Rental agreement · {l.termGapYears}-year term gap
              </Badge>
              <Chart
                title="Contract term from 2027"
                unit="years"
                categories={['Lease', 'PPA']}
                series={[
                  {
                    label: 'Term duration',
                    color: 'var(--color-accent-strong)',
                    values: [l.leaseYearsFrom2027, l.ppaYears],
                  },
                ]}
                caption={`Lease ends ${l.leaseEnd}; PPA ends ${l.ppaTermEnd}. Renewal or removal terms require agreement before signing.`}
              />
              <ul className="grid gap-2 text-sm text-muted sm:grid-cols-2">
                {l.required.map((r) => (
                  <li key={r}>• {r}</li>
                ))}
              </ul>
              <p className="text-sm text-muted">
                Shared scope: site schematic, capacity, dates and
                responsibilities. Raw bills, bank statements and working capital
                are excluded.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  disabled={
                    w.role === 'APPROVER' ||
                    (!!latest &&
                      ![
                        'CHANGES_REQUESTED',
                        'DECLINED_DEMO',
                        'APPROVED_DEMO',
                      ].includes(latest.status))
                  }
                  onClick={() => {
                    setTerms(
                      latest ? { ...latest.terms } : { ...emptyProposalTerms },
                    );
                    setEditing(true);
                  }}
                >
                  {latest ? 'Revise proposal' : 'Create landlord proposal'}
                </Button>
                {latest?.status === 'DRAFT' && (
                  <Action
                    label="Confirm submission"
                    description="Record a simulated submission of the previewed scope to the assigned landlord. No external delivery takes place."
                    onConfirm={(reason) =>
                      useJourneys.getState().submitProposal(latest.id, reason)
                    }
                  />
                )}
                {latest && latest.status !== 'DRAFT' && (
                  <ButtonLink size="sm" to={`/shared/${latest.shareId}`}>
                    Open submitted proposal
                  </ButtonLink>
                )}
              </div>
              {latest && (
                <details>
                  <summary className="cursor-pointer text-sm font-medium">
                    Shared proposal scope
                  </summary>
                  <dl className="mt-3 space-y-3 text-sm">
                    {Object.entries(proposalFields(latest)).filter(([k]) => isBusinessField(k)).map(([k, v]) => (
                      <div key={k}>
                        <dt className="font-medium">{k}</dt>
                        <dd className="text-muted">{typeof v === 'string' ? businessFieldValue(k, v) : v}</dd>
                      </div>
                    ))}
                  </dl>
                </details>
              )}
              <details>
                <summary className="cursor-pointer text-sm font-medium">
                  Proposal history ({proposals.length})
                </summary>
                {proposals.map((p, index) => (
                  <div
                    key={p.id}
                    className="mt-3 border-t border-border pt-3 text-sm"
                  >
                    <strong>
                      Revision {index + 1} · {businessStatus(p.status)}
                    </strong>
                    {p.history.map((h, i) => (
                      <p key={i} className="mt-2 text-muted">
                        {businessStatus(h.status)}: {h.reason}
                      </p>
                    ))}
                  </div>
                ))}
              </details>
              <p className="text-xs text-muted">
                Only the assigned recipient can respond. Rental consent applies only to this proposal.
              </p>
            </div>
          </details>
        )}
      </CardBody>
      <Drawer
        nested
        open={editing}
        onClose={() => setEditing(false)}
        title="Rental / PPA landlord proposal"
      >
        <p className="text-sm text-muted">
          200 kWp proposed. Lease ends 2031; PPA ends 2036. All terms
          are proposed and require agreement. Missing engineering evidence stays
          explicit.
        </p>
        {Object.entries(labels).map(([key, label]) => (
          <label key={key} className="block text-sm">
            {label}
            <textarea
              className={`${inputClass} mt-2 min-h-20`}
              value={terms[key as keyof ProposalTerms]}
              maxLength={600}
              onChange={(e) => setTerms({ ...terms, [key]: e.target.value })}
            />
          </label>
        ))}
        <Action
          label={latest ? 'Save successor draft' : 'Save proposal draft'}
          disabled={Object.values(terms).some((v) => !v.trim())}
          description="Save proposed terms for exact-scope preview. This does not submit or resolve consent."
          onConfirm={(reason) => {
            useJourneys.getState().createProposal(terms, reason, latest?.id);
            setEditing(false);
          }}
        />
      </Drawer>
    </Card>
  );
}
