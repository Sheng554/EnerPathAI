import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Drawer } from './Drawer';
import { Action, type Workspace } from './ui';
import { Info } from 'lucide-react';
import {
  validateUpload,
  UPLOAD_REJECTION_MESSAGE,
} from '@/domain/documents/upload';
export function DocumentDetails({
  w,
  name,
  editable,
}: {
  w: Workspace;
  name: string;
  editable: boolean;
}) {
  const [open, setOpen] = useState(false),
    [file, setFile] = useState<{ type: string; size: number } | null>(null),
    [error, setError] = useState('');
  return (
    <>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => setOpen(true)}
        aria-label={`Details for ${name}`}
        title={`Details for ${name}`}
        className="w-8 shrink-0 px-0"
        style={{ borderRadius: 8, width: 36, height: 36, padding: 0, flexShrink: 0 }}
      >
        <Info size={17} aria-hidden="true" />
      </Button>
      <Drawer open={open} onClose={() => setOpen(false)} title={name}>
        <dl className="space-y-3 text-sm">
          <div>
            <dt className="text-muted">Document status</dt>
            <dd>{w.o.documents.includes(name) ? 'Received' : 'Missing'}</dd>
          </div>
          <div>
            <dt className="text-muted">Evidence owner</dt>
            <dd>Business owner</dd>
          </div>
          <div>
            <dt className="text-muted">Verification</dt>
            <dd>Not verified by the lender</dd>
          </div>
        </dl>
        <label className="block text-sm">
          Supporting document
          <input
            className="mt-2 block w-full text-sm"
            type="file"
            accept="application/pdf,image/png,image/jpeg,text/csv"
            disabled={!editable}
            onChange={(e) => {
              const selected = e.target.files?.[0];
              if (!selected) return;
              const rejection = validateUpload(selected);
              setError(rejection ? UPLOAD_REJECTION_MESSAGE[rejection] : '');
              setFile(
                rejection ? null : { type: selected.type, size: selected.size },
              );
              e.target.value = '';
            }}
          />
        </label>
        <p className="text-xs text-muted">
          PDF, PNG, JPEG or CSV · maximum 10 MB. This environment checks file type and size only; the document is not uploaded.
        </p>
        {error && (
          <p className="text-sm text-danger" role="alert">
            {error}
          </p>
        )}
        {file && (
          <p role="status" className="text-sm text-success">
            File validated · {(file.size / 1024).toFixed(1)} KB ·{' '}
            {file.type || 'CSV'}
          </p>
        )}
        <Action
          label="Attach supporting document"
          disabled={!editable || !file || w.o.documents.includes(name)}
          description={`Attach the supporting document for ${name}. Lender verification is still required.`}
          onConfirm={(reason) => {
            w.command('EVIDENCE_CHANGED', reason, (o) => ({
              ...o,
              documents: [...new Set([...o.documents, name])],
              loan: 'MISSING_DOCUMENTS',
            }));
            setFile(null);
          }}
        />
      </Drawer>
    </>
  );
}
