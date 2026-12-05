import { useParams } from 'react-router-dom';
import { useSession } from '@/stores/session';
import { sharedProposal, useShares } from '@/services/p04/shares';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { EmptyState } from '@/components/feedback/States';
import { Badge } from '@/components/ui/Badge';
import { Action, human, date } from './ui';
import { RecipientFields } from './RecipientFields';
import { useJourneys } from '@/services/p04/journeys';
import { FinanceDemoBadge } from './FinanceDemoBadge';
import { scenarioName, isBusinessField, businessFieldValue } from './presentation';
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
        body="This link is unavailable, revoked or assigned to a different recipient."
      />
    );
  }
  const choices =
    dto.role === 'LANDLORD' || dto.role === 'APPROVER'
      ? ['APPROVED_DEMO', 'DECLINED_DEMO', 'CHANGES_REQUESTED']
      : [];
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header className="relative flex flex-wrap items-center gap-2"><h1>Shared proposal</h1><FinanceDemoBadge /></header>
      <Card>
        <CardHeader
          title={`${dto.role.toLowerCase()} review`}
          subtitle={scenarioName(dto.scenarioId)}
        />
        <CardBody>
          <dl className="divide-y divide-border">
            {Object.entries(dto.fields).filter(([label]) => isBusinessField(label)).map(([label, value]) => (
              <div
                className="grid gap-2 py-4 text-sm sm:grid-cols-[1fr_2fr]"
                key={label}
              >
                <dt className="font-medium">{label}</dt>
                <dd className="text-muted">{typeof value === 'string' ? businessFieldValue(label, value) : value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-xs text-muted">
            Solar site · {dto.capacityKwp} kWp DC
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
              {response.role} · {date(response.at)} MYT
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
                  description={`Record a simulated response as ${dto.role.toLowerCase()}. This applies only to the proposal shown.`}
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
                Owner preview. Only the assigned recipient can respond.
              </p>
            )}
            {!dto.actionable && (
              <p className="mt-3 text-sm text-muted">
                Read-only proposal. Submit a current landlord proposal or quotation request before requesting a response.
              </p>
            )}
          </CardBody>
        </Card>
      )}
      {role === 'BUSINESS' && (
        <Action
          label="Revoke access"
          description="Revoke access to this shared proposal."
          onConfirm={() => useShares.getState().revoke(shareId)}
        />
      )}
    </div>
  );
}
