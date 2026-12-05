import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Action, type Workspace } from './ui';
import { DocumentDetails } from './DocumentDetails';
export function EvidenceChecklist({ w }: { w: Workspace }) {
  const f = w.c.finance;
  if (!f) return null;
  const editable =
    ['BUSINESS', 'DEVELOPER'].includes(w.role) &&
    [
      'MISSING_DOCUMENTS',
      'READY_FOR_SUBMISSION',
      'ADDITIONAL_DOCUMENTS_REQUESTED',
    ].includes(w.o.loan);
  return (
    <Card id="evidence-checklist">
      <CardHeader
        title="Loan evidence checklist"
        subtitle={`${w.o.documents.length} of ${f.documents.length} synthetic references received · owner: Business`}
      />
      <CardBody className="p-0">
        <ul className="divide-y divide-border">
          {f.documents.map((d) => {
            const received = w.o.documents.includes(d.name);
            return (
              <li
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
                key={d.name}
              >
                <div>
                  <p className="text-sm font-medium">{d.name}</p>
                  <p className="mt-1 text-xs text-muted">
                    {received
                      ? 'Synthetic reference received; verification pending'
                      : 'Required for this illustrative lender pack'}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <DocumentDetails w={w} name={d.name} editable={editable} />
                  <Badge tone={received ? 'success' : 'warning'}>
                    {received ? 'Received · demo' : 'Missing'}
                  </Badge>
                  <Action
                    label={received ? 'Remove reference' : 'Add demo evidence'}
                    disabled={!editable}
                    description={`${w.project.id} · ${w.snapshotId}. ${received ? 'Remove' : 'Attach'} a synthetic ${d.name} reference. Actual documents are not uploaded.`}
                    onConfirm={(reason) =>
                      w.command('EVIDENCE_CHANGED', reason, (o) => ({
                        ...o,
                        documents: received
                          ? o.documents.filter((n) => n !== d.name)
                          : [...new Set([...o.documents, d.name])],
                        loan: 'MISSING_DOCUMENTS',
                      }))
                    }
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </CardBody>
    </Card>
  );
}
