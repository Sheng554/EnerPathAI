import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { num, type Workspace } from './ui';
import { ButtonLink } from '@/components/ui/Button';
import { demandGrowthEventId } from '@/domain/monitoring/diagnosis';
export function MonitorEvidence({ w }: { w: Workspace }) {
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <Card>
        <CardHeader
          title="Weather evidence"
          subtitle="Synthetic model adjustment"
        />
        <CardBody>
          <strong className="text-2xl font-semibold">0.832</strong>
          <p className="mt-2 text-sm text-muted">
            March illustrative irradiance factor. Original 25,000 → adjusted
            20,800 kWh.
          </p>
          <p className="mt-3 text-xs text-muted">
            Source OBS-RAIN. No measured rainfall or verified fault cause is
            supplied.
          </p>
        </CardBody>
      </Card>
      <Card>
        <CardHeader
          title="Demand growth"
          subtitle="2028 planning scenario · not a measured trend"
        />
        <CardBody>
          <strong className="text-2xl font-semibold">
            {num(w.c.expansions[0]?.annualDemandKwh)}{' '}
            <span className="text-sm font-normal text-muted">kWh / yr</span>
          </strong>
          <p className="mt-2 text-sm text-muted">
            25% growth from the original 1,200,000 kWh. A separate scenario from
            the 2027 observations.
          </p>
          <Badge tone="warning">Expansion budget / MD unverified</Badge>
          <div className="mt-3">
            <ButtonLink
              size="sm"
              to={`${w.base}/monitor/review/${demandGrowthEventId}`}
            >
              Review demand-growth scenario
            </ButtonLink>
          </div>
        </CardBody>
      </Card>
      <Card>
        <CardHeader
          title="Asset lifecycle"
          subtitle="Original installed system · simulated"
        />
        <CardBody>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt>PV modules</dt>
              <dd>400 × 500 W</dd>
            </div>
            <div className="flex justify-between">
              <dt>Installed DC</dt>
              <dd>200 kWp</dd>
            </div>
            <div className="flex justify-between">
              <dt>Commissioned</dt>
              <dd>{w.c.commissioningDate}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Alarm / maintenance log</dt>
              <dd className="text-muted">Not supplied</dd>
            </div>
          </dl>
        </CardBody>
      </Card>
    </div>
  );
}
