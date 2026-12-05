import {
  CheckCircle2,
  Circle,
  Clock3,
  MinusCircle,
  RefreshCw,
  ArrowUpRight,
} from 'lucide-react';
import { Button, ButtonLink } from '@/components/ui/Button';
import type {
  ReportAvailability,
  ReportAvailabilityState,
} from '@/services/p04/reportAvailability';
import type { TemplateId } from '@/services/p04/reports';
import { reportIcons } from './ReportVisuals';

const stateIcons = {
  Ready: CheckCircle2,
  Pending: Clock3,
  'Not applicable': MinusCircle,
  'Update required': RefreshCw,
};
export function ReportAvailabilityIcon({
  state,
}: {
  state: ReportAvailabilityState;
}) {
  const Icon = stateIcons[state];
  return (
    <span
      className="report-availability-icon"
      data-availability={state}
      title={state}
    >
      <Icon size={13} aria-hidden="true" />
      <span className="sr-only">{state}</span>
    </span>
  );
}
export function ReportAvailabilityEmpty({
  availability,
  template,
  onGenerate,
}: {
  availability: ReportAvailability;
  template: TemplateId;
  onGenerate?: () => void;
}) {
  const Icon = reportIcons[template];
  return (
    <section
      className="report-availability-empty"
      aria-labelledby="report-prerequisite-title"
      aria-live="polite"
    >
      <div className="report-empty-symbol">
        <Icon size={30} aria-hidden="true" />
      </div>
      <span
        className="report-availability-label"
        data-availability={availability.state}
      >
        <ReportAvailabilityIcon state={availability.state} />
        {availability.state}
      </span>
      <h2 id="report-prerequisite-title">{availability.title}</h2>
      <p>{availability.description}</p>
      {availability.state === 'Not applicable' && <dl aria-label="Not applicable summary" className="mx-auto my-5 grid w-full max-w-2xl gap-3 text-left sm:grid-cols-3">{(availability.facts ?? [{ label: 'Report scope', value: 'Not required for this pathway' }]).map((fact) => <div key={fact.label} className="rounded-xl border border-border bg-surface p-3"><dt className="text-xs text-muted">{fact.label}</dt><dd className="mt-2 text-sm font-medium text-ink">{fact.value}</dd></div>)}</dl>}
      {availability.state !== 'Not applicable' && !!availability.prerequisites.length && (
        <ul className="report-prerequisites" aria-label="Report prerequisites">
          {availability.prerequisites.map((requirement) => (
            <li key={requirement.label} data-complete={requirement.complete}>
              {requirement.complete ? (
                <CheckCircle2 size={16} aria-hidden="true" />
              ) : (
                <Circle size={16} aria-hidden="true" />
              )}
              <span>{requirement.label}</span>
              <span className="sr-only">
                {requirement.complete ? 'Complete' : 'Required'}
              </span>
            </li>
          ))}
        </ul>
      )}
      {onGenerate ? (
        <Button
          variant="primary"
          style={{ borderRadius: 8 }}
          onClick={onGenerate}
          icon={<RefreshCw size={15} />}
        >
          Generate current report
        </Button>
      ) : (
        <ButtonLink
          to={availability.to}
          variant="primary"
          style={{ borderRadius: 8 }}
          icon={<ArrowUpRight size={15} />}
        >
          {availability.action}
        </ButtonLink>
      )}
    </section>
  );
}
