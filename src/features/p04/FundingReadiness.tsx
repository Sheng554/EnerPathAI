import { ArrowUpRight, Check, Clock3, Building2, Zap, ReceiptText, ChartNoAxesCombined, Landmark, FileCheck2, PanelsTopLeft } from 'lucide-react';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import type { Workspace } from './ui';

import { documentReadiness } from '@/services/p04/commands';
export function FundingReadiness({ w, onOpen }: { w: Workspace; onOpen: () => void }) {
  const documents = w.c.finance!.documents;
  const received = documentReadiness(w.o, documents.map((d) => d.name)).completed;
  const icons = [Building2, Zap, ReceiptText, ChartNoAxesCombined, Landmark, FileCheck2, PanelsTopLeft];
  const positions = [[25, 25], [75, 25], [75, 115], [25, 115], [25, 205], [75, 205], [75, 295]];
  return (
    <Card className="flex flex-col">
      <CardHeader className="p04-funding-header" title="Funding readiness" subtitle="" />
      <CardBody className="flex flex-1 flex-col">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div role="img" aria-label={`${received} of ${documents.length} supporting documents received`}>
            <strong className="text-2xl font-semibold tabular-nums text-[#344d78]">{received}<span className="text-sm font-normal text-muted"> / {documents.length} received</span></strong>
          </div>
          <span className="rounded-md bg-danger-soft px-2 py-1 text-[11px] text-danger">{documents.length - received} to add</span>
        </div>
        <div className="relative min-h-[365px] flex-1 overflow-hidden rounded-lg bg-[#f7f8fc]">
          <svg aria-hidden="true" className="absolute inset-0 h-full w-full" viewBox="0 0 400 365" preserveAspectRatio="none">
            <path d="M100 25 H310 C380 25 380 115 310 115 H90 C20 115 20 205 90 205 H310 C380 205 380 295 300 295" fill="none" stroke="#e0e6f0" strokeWidth="25" />
            <path d="M100 25 H310 C380 25 380 115 310 115 H90 C20 115 20 205 90 205 H310 C380 205 380 295 300 295" fill="none" stroke="#344d78" strokeWidth="18" />
            <path d="M100 25 H310 C380 25 380 115 310 115 H90 C20 115 20 205 90 205 H310 C380 205 380 295 300 295" fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="1.5" strokeDasharray="6 8" />
          </svg>
          <ol aria-label="Evidence readiness summary" className="absolute inset-0">
          {documents.map((d, i) => {
            const ready = w.o.documents.includes(d.name);
            const Icon = icons[i] ?? FileCheck2;
            const [left, top] = positions[i] ?? [25, 295];
            return <li key={d.name} className="absolute w-[44%] -translate-x-1/2 text-center" style={{ left: `${left}%`, top: `calc(${top / 365 * 100}% - 18px)` }}>
              <span className={`relative mx-auto grid h-9 w-9 place-items-center rounded-full border-[3px] border-white shadow-sm ${ready ? 'bg-[#d2ece4] text-[#226c58]' : 'bg-danger-soft text-danger'}`}><Icon size={16} aria-hidden="true" /></span>
              <p className="mx-auto mt-1 max-w-[145px] text-[11px] font-semibold leading-[14px] text-ink">{d.name}</p>
              <span className={`mt-0.5 inline-flex items-center gap-1 text-[10px] ${ready ? 'text-[#226c58]' : 'text-danger'}`}>{ready ? <Check size={10} /> : <Clock3 size={10} />}{ready ? 'Received' : 'Missing'}</span>
            </li>;
          })}
          </ol>
          <p className="absolute bottom-5 left-4 max-w-[40%] text-[10px] leading-4 text-muted">Document checkpoints<br />Any order</p>
        </div>
        <Button size="sm" className="mt-4 w-full" style={{ borderRadius: 8, background: '#344d78', color: '#fff', borderColor: '#344d78' }} icon={<ArrowUpRight size={15} />} onClick={onOpen}>Complete application evidence</Button>
        <p className="mt-2 text-[10px] leading-4 text-muted">Received documents still require lender verification.</p>
      </CardBody>
    </Card>
  );
}
