import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Action, type Workspace } from './ui';
import { DocumentDetails } from './DocumentDetails';
import { CircleCheck, CircleAlert, FileText, Plus, Trash2 } from 'lucide-react';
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
    <Card id="evidence-checklist" role="region" aria-label="Application documents" style={{ borderRadius: 12 }}>
      <CardHeader
        className="p04-checklist-header items-center"
        title="Application documents"
        actions={<div className="text-right"><span className="text-xs font-medium text-muted">{w.o.documents.length} of {f.documents.length} prepared</span><progress aria-label="Document preparation" className="mt-1 block h-1.5 w-24 accent-success" value={w.o.documents.length} max={f.documents.length} /></div>}
      />
      <CardBody>
        <ul className="space-y-1">
          {f.documents.map((d) => {
            const received = w.o.documents.includes(d.name);
            return (
              <li
                className="grid grid-cols-[32px_minmax(0,1fr)_112px] items-center gap-2 rounded-lg px-1 py-2.5 transition-colors hover:bg-surface-sunken sm:gap-3 sm:px-2"
                key={d.name}
              >
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-surface-sunken text-muted">
                  <FileText size={17} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium">{d.name}</p>
                  <p className="mt-1 text-xs text-muted">
                    {received ? 'Verification pending' : 'Required reference'}
                  </p>
                </div>
                <div className="grid grid-cols-[28px_36px_36px] items-center gap-1.5">
                  <span role="img" tabIndex={0} aria-label={`${d.name}: ${received ? 'Received, verification pending' : 'Missing'}`} title={received ? 'Received · verification pending' : 'Missing · supporting document required'} className={`grid h-7 w-7 place-items-center rounded-full ${received ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger'}`}>
                    {received ? <CircleCheck size={16} aria-hidden="true" /> : <CircleAlert size={16} aria-hidden="true" />}
                  </span>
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
