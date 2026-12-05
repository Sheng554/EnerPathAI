import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Action, rm, type Workspace } from './ui';
export function QuoteDraft({ w }: { w: Workspace }) {
  const result = w.c.alternatives.find((r) => r.scenarioId === 'P-QUOTE-B');
  return (
    <Card>
      <CardHeader
        title="Quote-based scenario draft"
        subtitle="Confirm scope and assumptions before reviewing changed economics"
      />
      <CardBody>
        <p className="mb-4 text-sm text-muted">
          Quote B has no O&M scope. The supported sensitivity assumes 1% annual
          O&M on RM550,000 CAPEX. This assumption is not a provider offer.
        </p>
        <Action
          label="Preview Quote B sensitivity"
          disabled={w.role === 'APPROVER'}
          description={`${w.snapshotId} remains unchanged. Create P-QUOTE-B sensitivity with explicit 1% O&M assumption. Policy, quote scope and financing require review.`}
          onConfirm={(reason) =>
            w.command('QUOTE_CONFIRMED', reason, (o) => ({
              ...o,
              quoteDraft: 'P-QUOTE-B',
              review: 'PENDING',
            }))
          }
        />
        {w.o.quoteDraft === 'P-QUOTE-B' && result && (
          <div
            role="status"
            className="mt-5 grid gap-4 rounded-md border border-border bg-surface-sunken p-4 sm:grid-cols-3"
          >
            <p className="text-sm text-muted">
              Year 1 net benefit
              <br />
              <strong className="text-ink">
                {rm(result.annualNetRm.value)}
              </strong>
            </p>
            <p className="text-sm text-muted">
              25-year NPV
              <br />
              <strong className="text-ink">{rm(result.npvRm.value)}</strong>
            </p>
            <p className="text-sm text-muted">
              P-QUOTE-B · canonical sensitivity
              <br />
              <strong className="text-ink">Draft only · review pending</strong>
            </p>
          </div>
        )}
        <p className="mt-4 text-xs text-muted">
          Arbitrary prices, taxes and other edited inputs are unsupported until
          the P02 evaluation adapter is connected. No stale result is used for
          them.
        </p>
      </CardBody>
    </Card>
  );
}
