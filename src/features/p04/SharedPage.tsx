import { Navigate, useParams } from 'react-router-dom';
import { homeForRole } from '@/app/navigation';
import { ButtonLink } from '@/components/ui/Button';
import { useSession } from '@/stores/session';
import { sharedProposal, useShares } from '@/services/p04/shares';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Action, human, date } from './ui';
import { RecipientFields } from './RecipientFields';
import { useJourneys } from '@/services/p04/journeys';
import { FinanceDemoBadge } from './FinanceDemoBadge';
import { scenarioName, isBusinessField, businessFieldValue } from './presentation';
import { useWorkflow } from './workflow';
import { inputVersion, subscribeInputs } from '@/services/p04/inputs';
import { useSyncExternalStore } from 'react';
export default function SharedPage() {
  const { shareId = '' } = useParams(),
    role = useSession((s) => s.role);
  useJourneys((s) => s.proposals);
  useJourneys((s) => s.rfqs);
  useWorkflow((s) => s.overlays);
  useSyncExternalStore(subscribeInputs, inputVersion, inputVersion);
  const response = useShares((s) => s.responses[shareId]),
    revoked = useShares((s) => s.revoked.includes(shareId));
  let dto;
  try {
    dto = sharedProposal(shareId, role);
  } catch {
    return <Navigate to={['LANDLORD', 'PROVIDER', 'FINANCE', 'APPROVER'].includes(role) ? '/shared' : homeForRole(role)} replace />;
  }
  const choices =
    dto.role === 'LANDLORD' || dto.role === 'APPROVER'
      ? ['APPROVED_DEMO', 'DECLINED_DEMO', 'CHANGES_REQUESTED']
      : [];
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header className="relative flex flex-wrap items-center gap-2"><h1>{({ LANDLORD: 'Property consent review', PROVIDER: 'Quotation request', FINANCE: 'Financing review', APPROVER: 'Internal approval' })[dto.role]}</h1><FinanceDemoBadge /><ButtonLink className="ml-auto" size="sm" to={role === 'BUSINESS' ? homeForRole(role) : '/shared'}>Back to workspace</ButtonLink></header>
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
            {dto.role === 'FINANCE' && dto.loanState === 'SUBMITTED_DEMO' && <div className="mb-4"><Action label="Start lender review" disabled={!dto.actionable || role !== 'FINANCE'} description="Start the simulated lender review for this submitted application version." onConfirm={(reason) => useShares.getState().respond(shareId, dto.version, 'UNDER_REVIEW_DEMO', reason)} /></div>}
            {(dto.role === 'PROVIDER' || dto.role === 'FINANCE') && (
              <RecipientFields
                shareId={shareId}
                version={dto.version}
                recipient={dto.role}
                allowed={role === dto.role && !revoked && dto.actionable && (dto.role !== 'FINANCE' || dto.loanState === 'UNDER_REVIEW_DEMO')}
              />
            )}
            <div className="flex flex-wrap gap-2">
              {choices.map((choice) => (
                <Action
                  key={choice}
                  label={choice === 'APPROVED_DEMO' ? 'Approve request' : choice === 'DECLINED_DEMO' ? 'Decline request' : 'Request changes'}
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
                {dto.role === 'LANDLORD' ? 'Review preview. Response actions open when the business submits a current property consent request.' : dto.role === 'PROVIDER' ? 'Review preview. Quotation actions open when the business sends a scoped RFQ.' : dto.role === 'FINANCE' ? 'Response actions open for a submitted application and its selected saved version.' : 'Approval actions open when the business requests internal review of the selected saved version.'}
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
