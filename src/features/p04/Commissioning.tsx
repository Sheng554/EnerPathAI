import { useState } from 'react';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Action, inputClass, type Workspace } from './ui';
import { isMilestoneCurrent } from './adoptionRules';
export function Commissioning({ w }: { w: Workspace }) {
  const [date, setDate] = useState(''),
    [asset, setAsset] = useState('');
  return (
    <Card>
      <CardHeader
        title="Installation & commissioning evidence"
        subtitle="Record synthetic proof separately from proposal approval"
      />
      <CardBody>
        <div className="mb-4 grid gap-4 sm:grid-cols-2">
          <label className="text-sm">
            Evidence date
            <input
              type="date"
              className={`${inputClass} mt-2`}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label className="text-sm">
            Synthetic asset ID
            <input
              className={`${inputClass} mt-2`}
              placeholder="DEMO-ASSET-…"
              value={asset}
              onChange={(e) => setAsset(e.target.value)}
            />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <Action
            label="Record installation proof"
            disabled={
              w.role === 'APPROVER' ||
              !date ||
              !asset.startsWith('DEMO-') ||
              !isMilestoneCurrent(w.o, 'MILE-06')
            }
            description={`${w.snapshotId} · ${asset} · ${w.c.result?.capacityKwp.value} kWp. Evidence is a demo overlay; the frozen asset register is unchanged.`}
            onConfirm={(reason) =>
              w.command('INSTALLATION_EVIDENCE_RECORDED', reason, (o) => {
                if (!isMilestoneCurrent(o, 'MILE-06'))
                  throw new Error('Installation prerequisites required.');
                return {
                  ...o,
                  installationEvidence: {
                    assetId: asset,
                    capacityKwp: w.c.result!.capacityKwp.value!,
                    date,
                    proof: reason,
                  },
                };
              })
            }
          />
          <Action
            label="Record commissioning proof"
            disabled={
              w.role === 'APPROVER' || !date || !w.o.installationEvidence
            }
            description={`${w.snapshotId} · commissioning date ${date}. Record metering / export permission evidence as applicable.`}
            onConfirm={(reason) =>
              w.command('COMMISSIONING_EVIDENCE_RECORDED', reason, (o) => {
                if (
                  !o.installationEvidence ||
                  !isMilestoneCurrent(o, 'MILE-06') ||
                  !Number.isFinite(Date.parse(date)) ||
                  date < o.installationEvidence.date
                )
                  throw new Error('Commissioning cannot precede installation.');
                return { ...o, commissioningEvidence: { date, proof: reason } };
              })
            }
          />
        </div>
        <p className="mt-4 text-xs text-muted">
          Monitoring charts remain available only for the seeded PROJ-C
          readings. New installation evidence does not fabricate observations.
        </p>
      </CardBody>
    </Card>
  );
}
