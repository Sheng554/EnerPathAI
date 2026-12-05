import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Action, type Workspace } from './ui';
import { adoptionVersion } from './adoptionRules';
export function InternalReview({ w }: { w: Workspace }) {
  return (
    <Card>
      <CardHeader
        title="Internal decision review"
        subtitle={`Exact version: ${adoptionVersion(w.o, w.snapshotId)} · reviewer: Business Approver`}
      />
      <CardBody>
        <p className="mb-4 text-sm text-muted">
          Review assumptions, technical and policy gaps before authorising a
          decision. Internal approval does not grant external permissions.
        </p>
        <div className="flex flex-wrap gap-2">
          <Action
            label="Request review"
            disabled={w.role === 'APPROVER'}
            description={`Request review of ${w.snapshotId}. ${w.o.quoteDraft ? 'A separate draft exists; review it after evaluation.' : ''}`}
            onConfirm={(reason) =>
              w.command('REVIEW_REQUESTED', reason, (o) => {
                if (o.quoteDraft)
                  throw new Error(
                    'Evaluate and save the new draft before requesting review.',
                  );
                return { ...o, review: 'REQUESTED' };
              })
            }
          />
          {['APPROVED_DEMO', 'DECLINED_DEMO', 'CHANGES_REQUESTED'].map(
            (state) => (
              <Action
                key={state}
                label={
                  state === 'APPROVED_DEMO'
                    ? 'Approve version'
                    : state === 'DECLINED_DEMO'
                      ? 'Decline version'
                      : 'Request changes'
                }
                disabled={w.role !== 'APPROVER' || w.o.review !== 'REQUESTED'}
                description={`${adoptionVersion(w.o, w.snapshotId)} · ${state}. This conditional decision applies only to this version.`}
                onConfirm={(reason) =>
                  w.command('INTERNAL_DECISION', reason, (o) => {
                    if (
                      w.role !== 'APPROVER' ||
                      o.review !== 'REQUESTED' ||
                      o.quoteDraft
                    )
                      throw new Error(
                        'Assigned approver and current review request required.',
                      );
                    return { ...o, review: state };
                  })
                }
              />
            ),
          )}
        </div>
        <p className="mt-4 text-xs text-muted">
          Use the existing demo role menu to act as Business Approver. All
          decisions remain simulated.
        </p>
      </CardBody>
    </Card>
  );
}
