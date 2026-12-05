import {
  ArrowUpRight,
  Check,
  Clock3,
  Building2,
  Zap,
  ReceiptText,
  ChartNoAxesCombined,
  Landmark,
  FileCheck2,
  PanelsTopLeft,
} from 'lucide-react';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import type { Workspace } from './ui';

import { documentReadiness } from '@/services/p04/commands';
export function FundingReadiness({
  w,
  onOpen,
}: {
  w: Workspace;
  onOpen: () => void;
}) {
  const documents = w.c.finance!.documents;
  const received = documentReadiness(
    w.o,
    documents.map((d) => d.name),
  ).completed;
  const icons = [
    Building2,
    Zap,
    ReceiptText,
    ChartNoAxesCombined,
    Landmark,
    FileCheck2,
    PanelsTopLeft,
  ];
  return (
    <Card className="flex flex-col">
      <CardHeader
        className="p04-funding-header"
        title="Funding readiness"
        subtitle=""
      />
      <CardBody className="flex flex-1 flex-col">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div
            role="img"
            aria-label={`${received} of ${documents.length} supporting documents received`}
          >
            <strong className="text-2xl font-semibold tabular-nums text-[#344d78]">
              {received}
              <span className="text-sm font-normal text-muted">
                {' '}
                / {documents.length} received
              </span>
            </strong>
          </div>
          <span className="rounded-md bg-danger-soft px-2 py-1 text-[11px] text-danger">
            {documents.length - received} to add
          </span>
        </div>
        <div className="relative flex flex-1 rounded-lg bg-surface-sunken">
          <div
            aria-hidden="true"
            className="absolute bottom-[34px] left-[33px] top-[34px] w-px bg-border-strong"
          />
          <ol
            aria-label="Evidence readiness summary"
            className="relative flex w-full flex-col justify-between gap-3 p-4"
          >
            {documents.map((d, i) => {
              const ready = w.o.documents.includes(d.name);
              const Icon = icons[i] ?? FileCheck2;
              return (
                <li key={d.name} className="flex min-h-10 items-center gap-3">
                  <span
                    className={`relative grid h-9 w-9 shrink-0 place-items-center rounded-full border-[3px] border-surface ${ready ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger'}`}
                  >
                    <Icon size={16} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1 text-xs font-semibold leading-5 text-ink">
                    {d.name}
                  </span>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[10px] ${ready ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger'}`}
                  >
                    {ready ? (
                      <Check size={11} aria-hidden="true" />
                    ) : (
                      <Clock3 size={11} aria-hidden="true" />
                    )}
                    {ready ? 'Received' : 'Missing'}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
        <Button
          size="sm"
          className="mt-4 w-full"
          style={{
            borderRadius: 8,
            background: '#344d78',
            color: '#fff',
            borderColor: '#344d78',
          }}
          icon={<ArrowUpRight size={15} />}
          onClick={onOpen}
        >
          Complete application evidence
        </Button>
        <p className="mt-2 text-[10px] leading-4 text-muted">
          Received documents still require lender verification.
        </p>
      </CardBody>
    </Card>
  );
}
