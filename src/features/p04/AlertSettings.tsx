import { useState } from 'react';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Action, inputClass, type Workspace } from './ui';
export function AlertSettings({ w }: { w: Workspace }) {
  const current = w.o.alertSettings ?? {
    version: 1,
    coverage: w.c.settings.coverageThresholdPct,
    threshold: w.c.settings.weatherAdjustedAlarmPct,
  };
  const [coverage, setCoverage] = useState(String(current.coverage)),
    [threshold, setThreshold] = useState(String(current.threshold));
  const valid =
    coverage !== '' &&
    threshold !== '' &&
    Number.isFinite(Number(coverage)) &&
    Number(coverage) >= 50 &&
    Number(coverage) <= 100 &&
    Number.isFinite(Number(threshold)) &&
    Number(threshold) < 0 &&
    Number(threshold) >= -50;
  return (
    <Card>
      <CardHeader
        title="Review trigger policy"
        subtitle={`Prototype assumptions · version ${current.version}`}
      />
      <CardBody>
        <p className="mb-4 text-sm text-muted">
          Two consecutive comparable calendar months are required. Missing or
          low-coverage data breaks the sequence.
        </p>
        <div className="mb-4 grid gap-4 sm:grid-cols-2">
          <label className="text-sm">
            Minimum coverage (%)
            <input
              type="number"
              min="50"
              max="100"
              className={`${inputClass} mt-2`}
              value={coverage}
              onChange={(e) => setCoverage(e.target.value)}
            />
          </label>
          <label className="text-sm">
            Residual below (%)
            <input
              type="number"
              min="-50"
              max="-1"
              className={`${inputClass} mt-2`}
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
            />
          </label>
        </div>
        <Action
          label="Save policy version"
          disabled={!valid || w.role === 'APPROVER'}
          description={`${w.snapshotId}. Change the illustrative review trigger to coverage ≥${coverage}% and residual <${threshold}% for two consecutive months. This is not an engineering standard.`}
          onConfirm={(reason) =>
            w.command('ALERT_POLICY_CHANGED', reason, (o) => ({
              ...o,
              alertSettings: {
                version: (o.alertSettings?.version ?? 1) + 1,
                coverage: Number(coverage),
                threshold: Number(threshold),
              },
            }))
          }
        />
      </CardBody>
    </Card>
  );
}
