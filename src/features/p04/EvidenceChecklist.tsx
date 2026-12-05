import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Action, type Workspace } from './ui';
import { DocumentDetails } from './DocumentDetails';
import { Check, Clock3, FileCheck2, FileClock, Plus, Trash2 } from 'lucide-react';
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
        className="p04-checklist-header justify-center text-center"
        title="Loan evidence checklist"
      />
      <CardBody className="p-0">
        <ul className="divide-y divide-border">
          {f.documents.map((d) => {
            const received = w.o.documents.includes(d.name);
            return (
              <li
                className="flex flex-wrap items-center gap-3 px-5 py-2.5"
                key={d.name}
              >
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${received ? 'bg-success-soft text-success' : 'bg-warning-soft text-warning'}`}>
                  {received ? <FileCheck2 size={18} aria-hidden="true" /> : <FileClock size={18} aria-hidden="true" />}
                </span>
                <div className="min-w-[140px] flex-1">
                  <p className="text-sm font-medium">{d.name}</p>
                  <p className="mt-1 text-xs text-muted">
                    {received ? 'Verification pending' : 'Required reference'}
                  </p>
                </div>
                <div className="ml-auto grid grid-cols-[100px_36px_36px] items-center gap-2">
                  <div className="flex justify-center">
                  <Badge tone={received ? 'success' : 'danger'}>
                    <span className="inline-flex items-center gap-1">{received ? <Check size={12} /> : <Clock3 size={12} />}{received ? 'Received' : 'Missing'}</span>
                  </Badge>
                  </div>
                  <DocumentDetails w={w} name={d.name} editable={editable} />
                  <Action
                    label={received ? 'Remove document' : 'Add supporting document'}
                    icon={received ? <Trash2 size={15} /> : <Plus size={15} />}
                    iconOnly
                    disabled={!editable}
                    description={`${received ? 'Remove' : 'Attach'} the supporting document for ${d.name}. Verification remains pending.`}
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
