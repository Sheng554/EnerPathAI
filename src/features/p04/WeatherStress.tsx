import { useState } from 'react';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { rm, type Workspace } from './ui';
export function WeatherStress({ w }: { w: Workspace }) {
  const [show, setShow] = useState(false),
    stress = w.c.weatherStress;
  return (
    <Card>
      <CardHeader
        title="Low-yield sensitivity"
        actions={
          <Button size="sm" onClick={() => setShow(!show)}>
            {show ? 'Hide sensitivity' : 'Compare −20% yield'}
          </Button>
        }
      />
      <CardBody>
        {show && stress ? (
          <div className="grid gap-4 text-sm sm:grid-cols-3">
            <p>
              Year 1 net benefit
              <br />
              <strong>{rm(stress.annualNetRm.value)}</strong>
            </p>
            <p>
              25-year NPV
              <br />
              <strong>{rm(stress.npvRm.value)}</strong>
            </p>
            <p>
              Scenario
              <br />
              <strong>20% lower yield</strong>
            </p>
          </div>
        ) : (
          <p className="text-sm text-muted">
            Compare financing at 20% lower generation.
          </p>
        )}
        <p className="mt-3 text-xs text-muted">
          Sensitivity only, not a measured forecast or revised contract. Tariff, debt and other assumptions remain fixed.
        </p>
      </CardBody>
    </Card>
  );
}
