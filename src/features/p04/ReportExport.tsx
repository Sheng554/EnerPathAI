import { useState } from 'react';
import type { ReportDTO } from '@/services/p04/reports';
import { Drawer } from './Drawer';
import { Button } from '@/components/ui/Button';
import { Action } from './ui';
import { exportReport, printReport } from './exportDocument';
export function ReportExport({
  dto,
  onExport,
}: {
  dto: ReportDTO;
  onExport?: (format: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="primary" onClick={() => setOpen(true)}>
        Export / print
      </Button>
      <Drawer open={open} onClose={() => setOpen(false)} title="Export report">
        <dl className="space-y-3 text-sm">
          <div>
            <strong>Version</strong>
            <p>
              {dto.sourceId} · {dto.scenarioId} r{dto.revision}
            </p>
          </div>
          <div>
            <strong>Recipient & purpose</strong>
            <p>
              {dto.recipient} · {dto.purpose}
            </p>
          </div>
          <div>
            <strong>Included fields</strong>
            <ul className="mt-2 space-y-1 text-muted">
              {Object.keys(dto.fields).map((k) => (
                <li key={k}>{k}</li>
              ))}
            </ul>
          </div>
        </dl>
        <p className="text-sm text-muted">
          This creates a local file or print preview. No external sharing
          occurs. Static exports cannot be recalled.
        </p>
        <div className="flex flex-wrap gap-2">
          {(['html', 'json', 'print'] as const).map((format) => (
            <Action
              key={format}
              label={
                format === 'print'
                  ? 'Open print preview'
                  : `Download ${format.toUpperCase()}`
              }
              description={`${dto.sourceId} · ${dto.recipient} · ${dto.title}. Export only the previewed fields.`}
              onConfirm={() => {
                if (format === 'print') printReport(structuredClone(dto));
                else exportReport(structuredClone(dto), format);
                onExport?.(format);
              }}
            />
          ))}
        </div>
      </Drawer>
    </>
  );
}
