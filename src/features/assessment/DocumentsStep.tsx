/**
 * Documents step (FR-011/012/013/016). Existing mode: demo TNB bill or
 * upload → extracted fields table with original/corrected/confirm, or Quick
 * Scan. Future mode never requires a bill. Uploaded files stay in memory only.
 */
import { useMemo, useRef, useState, type DragEvent } from 'react';
import { Camera, CheckCircle2, FileText, ImageIcon, Loader2, RefreshCw, ScanLine, Trash2, Upload, X, Zap } from 'lucide-react';
import type { ProjectMode } from '@/contracts/domain';
import { services } from '@/services';
import { useAsync } from '@/hooks/useAsync';
import { useAssessment, type AssessmentDraft } from '@/stores/assessment';
import { useDocuments, type UploadEntry } from '@/stores/documents';
import { UPLOAD_REJECTION_MESSAGE, validateUpload } from '@/domain/documents/upload';
import { toServiceError } from '@/services/errors';
import { useFormat, useT } from '@/i18n';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { SimulationBanner } from '@/components/evidence/SimulationBanner';
import { cn } from '@/components/ui/cn';

let uploadSeq = 0;

export function DocumentsStep({ draft, mode }: { draft: AssessmentDraft; mode: ProjectMode }) {
  const t = useT();
  const f = useFormat();
  const pid = draft.projectId;
  const { setExtraction, correctField, confirmExtraction, setQuickScan } = useAssessment();
  const allUploads = useDocuments((s) => s.uploads);
  const uploads = useMemo(() => allUploads.filter((u) => u.projectId === pid), [allUploads, pid]);
  const { add, patch, remove } = useDocuments();
  const demoDocs = useAsync((_s) => services.listDemoDocuments(pid), [pid]);
  const [busyDemo, setBusyDemo] = useState<string | null>(null);
  const [demoError, setDemoError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [camera, setCamera] = useState<'idle' | 'requesting' | 'denied' | 'granted'>('idle');
  const controllers = useRef(new Map<string, AbortController>());
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);

  const runExtraction = async (entry: UploadEntry) => {
    const c = new AbortController();
    controllers.current.set(entry.id, c);
    patch(entry.id, { status: 'EXTRACTING', error: undefined });
    try {
      const res = await services.extractDocument({ fileName: entry.name, mimeType: entry.mimeType, sizeBytes: entry.sizeBytes }, c.signal);
      patch(entry.id, { status: res.status === 'NO_EXTRACTION' ? 'NO_EXTRACTION' : 'REVIEW', extraction: { adapter: res.adapter, label: res.label, fields: res.fields } });
    } catch (e) {
      const err = toServiceError(e);
      patch(entry.id, { status: c.signal.aborted ? 'CANCELLED' : 'FAILED', error: err.message });
    } finally {
      controllers.current.delete(entry.id);
    }
  };

  const addFiles = (files: FileList | File[]) => {
    for (const file of Array.from(files)) {
      const id = `UPL-${++uploadSeq}`;
      const rejection = validateUpload(file);
      const entry: UploadEntry = {
        id,
        projectId: pid,
        name: file.name,
        kind: 'OTHER',
        sizeBytes: file.size,
        mimeType: file.type || 'application/octet-stream',
        isDemo: false,
        status: rejection ? 'FAILED' : 'QUEUED',
        error: rejection ? UPLOAD_REJECTION_MESSAGE[rejection] : undefined,
        previewUrl: !rejection && file.type.startsWith('image/') && typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : undefined,
      };
      add(entry);
      if (!rejection) void runExtraction(entry);
    }
  };

  const pickDemo = async (docId: string) => {
    setBusyDemo(docId);
    setDemoError(null);
    try {
      const res = await services.extractDocument({ demoDocumentId: docId });
      setExtraction(pid, { documentId: res.documentId, label: res.label, adapter: res.adapter, fields: res.fields, confirmed: false }, res.bills);
    } catch (e) {
      setDemoError(toServiceError(e).message);
    } finally {
      setBusyDemo(null);
    }
  };

  const requestCamera = async () => {
    setCamera('requesting');
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('unsupported');
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach((tr) => tr.stop());
      setCamera('granted');
      cameraInput.current?.click();
    } catch {
      setCamera('denied');
    }
  };

  if (mode === 'FUTURE') {
    return (
      <div className="space-y-4">
        <SimulationBanner kind="conditional">
          Future development mode does not need an electricity bill. Demand is planned with low / base / high cases in the next step. You may optionally attach a masterplan.
        </SimulationBanner>
        <UploadZone drag={drag} setDrag={setDrag} onFiles={addFiles} fileInput={fileInput} label="Optional: masterplan or site plan (PDF, PNG, JPEG)" />
        <UploadList uploads={uploads} onCancel={(id) => controllers.current.get(id)?.abort()} onRetry={(u) => void runExtraction(u)} onRemove={remove} />
      </div>
    );
  }

  const ex = draft.extraction;
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader title="Demo TNB bills" subtitle="Synthetic documents from the canonical fixture — watermarked, not real customer records." />
        <CardBody className="space-y-2">
          {demoDocs.status === 'success' && demoDocs.data.length === 0 && <p className="text-[13px] text-muted">No demo documents for this project. Upload your own or use Quick Scan.</p>}
          {demoDocs.data?.map((d) => (
            <div key={d.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-border p-3">
              <FileText size={18} className="text-accent-strong" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-medium text-ink">{d.name}</div>
                <div className="text-xs text-muted">
                  {d.description} · <span className="text-sim">{d.watermark}</span>
                </div>
              </div>
              <Button size="sm" variant={ex?.documentId === d.id ? 'secondary' : 'primary'} disabled={!!busyDemo} icon={busyDemo === d.id ? <Loader2 size={14} className="animate-spin" /> : <Zap size={14} />} onClick={() => void pickDemo(d.id)}>
                {ex?.documentId === d.id ? 'Extract again' : 'Use this bill'}
              </Button>
            </div>
          ))}
          {demoError && (
            <p role="alert" className="text-xs text-danger">
              {demoError}
            </p>
          )}
        </CardBody>
      </Card>

      {ex && (
        <Card>
          <CardHeader
            title="Extracted bill fields"
            subtitle={ex.label}
            actions={ex.confirmed ? <Badge tone="success" icon={<CheckCircle2 size={12} />}>Confirmed</Badge> : <Badge tone="warning">Review required</Badge>}
          />
          <CardBody className="overflow-x-auto p-0">
            <table className="w-full min-w-[620px] text-[13px]">
              <thead className="bg-surface-sunken text-left text-xs text-subtle">
                <tr>
                  <th className="px-4 py-2 font-medium">Field</th>
                  <th className="px-4 py-2 font-medium">Extracted (original)</th>
                  <th className="px-4 py-2 font-medium">Your correction</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                  <th className="px-4 py-2 font-medium">Confidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {ex.fields.map((fl) => (
                  <tr key={fl.key}>
                    <td className="px-4 py-2 text-ink">
                      {fl.label}
                      <div className="text-[11px] text-subtle">{fl.sourcePage}</div>
                    </td>
                    <td className="px-4 py-2 font-mono text-xs">{fl.originalValue === null ? t('common.unknown') : `${fl.originalValue}${fl.unit ? ` ${fl.unit}` : ''}`}</td>
                    <td className="px-4 py-2">
                      <input
                        aria-label={`Correct ${fl.label}`}
                        defaultValue={fl.correctedValue === undefined || fl.correctedValue === null ? '' : String(fl.correctedValue)}
                        placeholder="—"
                        className="h-8 w-36 rounded-lg border border-border px-2 text-xs"
                        onBlur={(e) => {
                          const v = e.target.value.trim();
                          const cur = fl.correctedValue === undefined || fl.correctedValue === null ? '' : String(fl.correctedValue);
                          if (v === cur) return;
                          if (v === '') return;
                          const n = Number(v.replace(/,/g, ''));
                          correctField(pid, fl.key, typeof fl.originalValue === 'number' && Number.isFinite(n) ? n : v);
                        }}
                      />
                    </td>
                    <td className="px-4 py-2">
                      <Badge tone={fl.status === 'CONFIRMED' ? 'success' : fl.status === 'CORRECTED' ? 'info' : fl.status === 'UNKNOWN' ? 'danger' : 'warning'}>{fl.status.replace('_', ' ').toLowerCase()}</Badge>
                    </td>
                    <td className="px-4 py-2 text-xs text-muted">{fl.confidence === null ? 'Not reported' : f.pct(fl.confidence * 100, 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardBody>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3">
            <p className="text-xs text-muted">Mock extraction (no real OCR). Corrections keep the original value for audit. {draft.billHistory.length} months of synthetic bill history attached.</p>
            <Button variant="primary" size="sm" disabled={ex.confirmed} icon={<CheckCircle2 size={14} />} onClick={() => confirmExtraction(pid)}>
              Confirm extracted values
            </Button>
          </div>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-[1fr_auto]">
        <UploadZone drag={drag} setDrag={setDrag} onFiles={addFiles} fileInput={fileInput} label="Upload your own bill (PDF, PNG, JPEG, CSV · max 10 MB)" />
        <div className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-border bg-surface p-4 md:w-60">
          <Button icon={<Camera size={15} />} onClick={() => void requestCamera()} disabled={camera === 'requesting'}>
            Scan with camera
          </Button>
          <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => e.target.files && addFiles(e.target.files)} />
          {camera === 'denied' && (
            <p role="alert" className="text-xs text-warning">
              Camera unavailable or permission denied. Upload a photo or PDF instead.
            </p>
          )}
          <label className="mt-1 flex items-start gap-2 text-[13px] text-ink">
            <input type="checkbox" className="mt-0.5 accent-[#2c7a14]" checked={draft.quickScan} onChange={(e) => setQuickScan(pid, e.target.checked)} />
            <span>
              <span className="flex items-center gap-1 font-medium">
                <ScanLine size={14} /> Quick Scan without a bill
              </span>
              <span className="text-xs text-muted">Results will be estimates; you can add a bill later.</span>
            </span>
          </label>
        </div>
      </div>
      <UploadList uploads={uploads} onCancel={(id) => controllers.current.get(id)?.abort()} onRetry={(u) => void runExtraction(u)} onRemove={remove} />
      <p className="text-[11px] text-subtle">Uploaded files stay in this browser tab only and are never saved by the prototype.</p>
    </div>
  );
}

function UploadZone({ drag, setDrag, onFiles, fileInput, label }: { drag: boolean; setDrag: (v: boolean) => void; onFiles: (f: FileList) => void; fileInput: React.RefObject<HTMLInputElement>; label: string }) {
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDrag(false);
    if (e.dataTransfer.files.length) onFiles(e.dataTransfer.files);
  };
  return (
    <div
      onDragOver={(e) => (e.preventDefault(), setDrag(true))}
      onDragLeave={() => setDrag(false)}
      onDrop={onDrop}
      className={cn('flex flex-col items-center justify-center gap-2 rounded-[var(--radius-card)] border-2 border-dashed p-6 text-center', drag ? 'border-accent-strong bg-accent-soft' : 'border-border-strong bg-surface')}
    >
      <Upload size={22} className="text-accent-strong" />
      <p className="text-[13px] text-ink">{label}</p>
      <p className="text-xs text-muted">Drag and drop, or</p>
      <Button size="sm" onClick={() => fileInput.current?.click()}>
        Choose files
      </Button>
      <input ref={fileInput} data-testid="file-input" type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.csv" className="hidden" onChange={(e) => (e.target.files && onFiles(e.target.files), (e.target.value = ''))} />
    </div>
  );
}

function UploadList({ uploads, onCancel, onRetry, onRemove }: { uploads: UploadEntry[]; onCancel: (id: string) => void; onRetry: (u: UploadEntry) => void; onRemove: (id: string) => void }) {
  const f = useFormat();
  if (!uploads.length) return null;
  return (
    <ul className="space-y-2" aria-label="Uploaded files">
      {uploads.map((u) => (
        <li key={u.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface p-3">
          {u.previewUrl ? <img src={u.previewUrl} alt="" className="h-10 w-10 rounded-lg object-cover" /> : u.mimeType.startsWith('image/') ? <ImageIcon size={18} /> : <FileText size={18} className="text-muted" />}
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-medium text-ink">{u.name}</div>
            <div className="text-xs text-muted">
              {f.number(u.sizeBytes / 1024, 0)} KB ·{' '}
              {u.status === 'NO_EXTRACTION'
                ? 'Uploaded — no automatic extraction available for this file; enter values manually.'
                : u.status === 'EXTRACTING'
                  ? 'Extracting…'
                  : u.status === 'REVIEW'
                    ? 'Fields ready for review'
                    : u.status === 'CANCELLED'
                      ? 'Cancelled'
                      : u.error ?? u.status.toLowerCase()}
            </div>
          </div>
          <Badge tone={u.status === 'FAILED' ? 'danger' : u.status === 'NO_EXTRACTION' ? 'warning' : u.status === 'EXTRACTING' ? 'info' : 'neutral'}>{u.status.replace('_', ' ').toLowerCase()}</Badge>
          {u.status === 'EXTRACTING' && (
            <Button size="sm" variant="ghost" icon={<X size={14} />} onClick={() => onCancel(u.id)}>
              Cancel
            </Button>
          )}
          {(u.status === 'FAILED' || u.status === 'CANCELLED') && !u.error?.startsWith('Unsupported') && !u.error?.startsWith('File is') && (
            <Button size="sm" variant="ghost" icon={<RefreshCw size={14} />} onClick={() => onRetry(u)}>
              Retry
            </Button>
          )}
          <Button size="sm" variant="ghost" aria-label={`Delete ${u.name}`} icon={<Trash2 size={14} />} onClick={() => onRemove(u.id)} />
        </li>
      ))}
    </ul>
  );
}
