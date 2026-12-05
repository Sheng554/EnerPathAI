import { useParams } from 'react-router-dom';
import { useSession } from '@/stores/session';
import { sharedProposal, useShares } from '@/services/p04/shares';
import { Card, CardHeader, CardBody, PageHeader } from '@/components/ui/Card';
import { EmptyState } from '@/components/feedback/States';
import { Badge } from '@/components/ui/Badge';
import { Action, human, date } from './ui';
import { RecipientFields } from './RecipientFields';
import { useJourneys } from '@/services/p04/journeys';
export default function SharedPage() {
  const { shareId = '' } = useParams(),
    role = useSession((s) => s.role);
  useJourneys((s) => s.proposals);
  const response = useShares((s) => s.responses[shareId]),
    revoked = useShares((s) => s.revoked.includes(shareId));
  let dto;
  try {
    dto = sharedProposal(shareId, role);
  } catch {
    return (
      <EmptyState
        title="Proposal unavailable"
        body="This grant is unknown, revoked or assigned to a different demo role. No private project records are shown."
      />
    );
  }
  const choices =
    dto.role === 'LANDLORD' || dto.role === 'APPROVER'
      ? ['APPROVED_DEMO', 'DECLINED_DEMO', 'CHANGES_REQUESTED']
      : [];
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader
        eyebrow={<Badge tone="sim">Scoped local demo</Badge>}
        title="Shared proposal"
      />
      <Card>
        <CardHeader
          title={`${dto.role.toLowerCase()} review`}
          subtitle={`${dto.projectId} · ${dto.scenarioId} · ${dto.version}`}
        />
        <CardBody>
          <dl className="divide-y divide-border">
            {Object.entries(dto.fields).map(([label, value]) => (
              <div
                className="grid gap-2 py-4 text-sm sm:grid-cols-[1fr_2fr]"
                key={label}
              >
                <dt className="font-medium">{label}</dt>
                <dd className="text-muted">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-xs text-muted">
            Synthetic site {dto.site} · {dto.capacityKwp} kWp DC · as of{' '}
            {dto.asOf}. This local view has no external delivery or production
            authentication.
          </p>
        </CardBody>
      </Card>
      {response ? (
        <Card>
          <CardHeader
            title="Response recorded"
            subtitle="A new revision is needed before another response"
          />
          <CardBody>
            <Badge tone="sim">{human(response.decision)}</Badge>
            <p className="mt-3 text-sm">{response.reason}</p>
            <p className="mt-3 text-xs text-muted">
              {response.role} · {response.version} · {date(response.at)} MYT
            </p>
          </CardBody>
        </Card>
      ) : (
        <Card>
          <CardHeader title="Your response" />
          <CardBody>
            {(dto.role === 'PROVIDER' || dto.role === 'FINANCE') && (
              <RecipientFields
                shareId={shareId}
                version={dto.version}
                recipient={dto.role}
                allowed={role === dto.role && !revoked && dto.actionable}
              />
            )}
            <div className="flex flex-wrap gap-2">
              {choices.map((choice) => (
                <Action
                  key={choice}
                  label={human(choice)}
                  disabled={role !== dto.role || revoked || !dto.actionable}
                  description={`Recipient ${dto.role} · ${dto.version}. Record ${human(choice)} for the allowed scope only.`}
                  onConfirm={(reason) =>
                    useShares
                      .getState()
                      .respond(shareId, dto.version, choice, reason)
                  }
                />
              ))}
            </div>
            {role === 'BUSINESS' && (
              <p className="mt-3 text-sm text-muted">
                Owner preview only. Select the assigned demo recipient role to
                respond.
              </p>
            )}
            {!dto.actionable && (
              <p className="mt-3 text-sm text-muted">
                Read-only seeded example. Create and submit a landlord proposal
                or RFQ in Adoption to receive an actionable version.
              </p>
            )}
          </CardBody>
        </Card>
      )}
      {role === 'BUSINESS' && (
        <Action
          label="Revoke demo grant"
          description={`${shareId} · ${dto.version}. Further local access will be denied.`}
          onConfirm={() => useShares.getState().revoke(shareId)}
        />
      )}
    </div>
  );
}
