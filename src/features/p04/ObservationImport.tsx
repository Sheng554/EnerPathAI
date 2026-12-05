import { useState } from 'react';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Action, type Workspace } from './ui';
import { parseObservations } from '@/domain/monitoring/import';
import {
  validateUpload,
  UPLOAD_REJECTION_MESSAGE,
} from '@/domain/documents/upload';
const sample =
  'period,generationKwh,coveragePct,source,unit,timezone\n2027-03,20000,100,DEMO_INVERTER,kWh,Asia/Kuala_Lumpur';
export function ObservationImport({ w }: { w: Workspace }) {
  const [csv, setCsv] = useState(sample),
    [correction, setCorrection] = useState(false),
    [preview, setPreview] = useState<ReturnType<typeof parseObservations>>([]),
    [error, setError] = useState('');
  const validate = () => {
    try {
      setPreview(
        parseObservations(
          csv,
          w.c.observations.map((r) => r.periodStart.slice(0, 7)),
          correction,
        ),
      );
      setError('');
    } catch (e) {
      setError((e as Error).message);
      setPreview([]);
    }
  };
  return (
    <Card>
      <CardHeader
        title="Import & validate monthly observations"
        subtitle="Synthetic CSV only · corrections preserve original records"
      />
      <CardBody>
        <details>
          <summary className="cursor-pointer text-sm font-medium">
            Open import preview
          </summary>
          <label className="mt-4 block text-sm">
            Synthetic inverter / generation-meter CSV file
            <input
              type="file"
              accept=".csv,text/csv"
              className="my-3 block w-full text-sm"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                const rejection = validateUpload(file);
                if (rejection || !file.name.toLowerCase().endsWith('.csv')) {
                  setError(
                    rejection
                      ? UPLOAD_REJECTION_MESSAGE[rejection]
                      : 'Use a CSV file.',
                  );
                  return;
                }
                try {
                  setCsv(await file.text());
                  setPreview([]);
                  setError('');
                } catch {
                  setError(
                    'Unable to read file. Paste the mapped CSV instead.',
                  );
                }
              }}
            />
          </label>
          <label className="mt-4 block text-sm">
            Mapped CSV
            <textarea
              className="mt-2 min-h-32 w-full rounded-md border border-border p-3 font-mono text-xs"
              value={csv}
              onChange={(e) => {
                setCsv(e.target.value);
                setPreview([]);
              }}
            />
          </label>
          <label className="my-3 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={correction}
              onChange={(e) => {
                setCorrection(e.target.checked);
                setPreview([]);
              }}
            />
            Explicit correction version of an existing demo observation
          </label>
          <div className="flex flex-wrap gap-3">
            <Button size="sm" onClick={validate}>
              Validate preview
            </Button>
            <Action
              label="Commit valid correction"
              disabled={
                !preview.length ||
                preview.some((r) => r.error !== '') ||
                !correction ||
                w.role === 'APPROVER'
              }
              description={`${w.snapshotId}. Save a versioned synthetic correction overlay. Original observations and approved predictions remain immutable.`}
              onConfirm={(reason) =>
                w.command('OBSERVATION_IMPORTED', reason, (o) => {
                  const corrections = { ...o.observationCorrections };
                  for (const { row } of preview)
                    corrections[row.period] = {
                      generationKwh: row.generationKwh,
                      coveragePct: row.coveragePct,
                      source: row.source,
                      reason,
                      at: new Date().toISOString(),
                    };
                  return { ...o, observationCorrections: corrections };
                })
              }
            />
          </div>
          {error && (
            <p className="mt-3 text-sm text-danger" role="alert">
              {error}
            </p>
          )}
          <ul className="mt-4 space-y-2 text-sm">
            {preview.map((p) => (
              <li
                key={p.line}
                className={p.error ? 'text-danger' : 'text-success'}
              >
                Row {p.line} · {p.row.period} ·{' '}
                {p.error || 'Valid correction; missing generation stays N/A'}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-muted">
            Supported mapping validates units, timezone, impossible values,
            duplicates and coverage. Unknown months and bill-to-generation
            conversion need an external adapter; no interpolation is performed.
          </p>
        </details>
      </CardBody>
    </Card>
  );
}
