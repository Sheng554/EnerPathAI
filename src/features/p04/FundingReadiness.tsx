import { ArrowUpRight, Check, Clock3 } from 'lucide-react';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import type { Workspace } from './ui';

export function FundingReadiness({ w, onOpen }: { w: Workspace; onOpen: () => void }) {
  const documents = w.c.finance!.documents;
  const received = documents.filter((d) => w.o.documents.includes(d.name)).length;
  return (
    <Card className="self-start">
      <CardHeader title="Funding readiness" subtitle="Evidence completeness · not approval probability" />
      <CardBody>
        <div className="mb-5 flex items-center gap-5 rounded-lg bg-surface-sunken p-4">
          <div role="img" aria-label={`${received} of ${documents.length} demo references received`}
            className="grid h-28 w-28 shrink-0 place-items-center rounded-full"
            style={{ background: `conic-gradient(#16a085 0% ${received / documents.length * 100}%, #e5ebe7 ${received / documents.length * 100}% 100%)` }}>
            <div className="flex h-[88px] w-[88px] flex-col items-center justify-center rounded-full bg-surface">
              <strong className="text-2xl font-semibold tabular-nums">{received}<span className="text-sm font-normal text-muted"> / {documents.length}</span></strong>
              <span className="text-[10px] text-muted">received</span>
            </div>
          </div>
          <div className="min-w-0 text-sm"><p className="font-semibold">{documents.length - received} references to add</p><p className="mt-1 text-xs leading-5 text-muted">Complete the checklist for a simulated submission.</p></div>
        </div>
        <ul className="divide-y divide-border" aria-label="Evidence readiness summary">
          {documents.map((d) => {
            const ready = w.o.documents.includes(d.name);
            const Icon = ready ? Check : Clock3;
            return <li key={d.name} className="flex items-center gap-2.5 py-2.5 text-[13px]">
              <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${ready ? 'bg-success-soft text-success' : 'bg-warning-soft text-warning'}`}><Icon size={13} aria-hidden="true" /></span>
              <span className="flex-1">{d.name}</span><span className="text-[11px] text-muted">{ready ? 'Received' : 'Missing'}</span>
            </li>;
          })}
        </ul>
        <Button size="sm" variant="primary" className="mt-4 w-full" style={{ borderRadius: 8 }} icon={<ArrowUpRight size={15} />} onClick={onOpen}>Complete application evidence</Button>
        <p className="mt-3 text-[11px] leading-4 text-muted">Demo references only. Lender verification and approval remain separate.</p>
      </CardBody>
    </Card>
  );
}
