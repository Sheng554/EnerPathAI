import type { ReactNode } from 'react';
import {
  ArrowRight,
  Banknote,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  CircleAlert,
  ClipboardCheck,
  FileCheck2,
  Flag,
  Leaf,
  LockKeyhole,
  PanelTop,
  ShieldCheck,
  Sun,
  TrendingUp,
  Wallet,
  Wrench,
  Zap,
} from 'lucide-react';
import type { ReportDTO } from '@/services/p04/reports';
import type { Snapshot } from '@/services/p04/canonical';
import type { Overlay } from './workflow';
import { isMilestoneCurrent } from './adoptionRules';
import {
  businessFieldValue,
  businessStatus,
  isBusinessField,
} from './presentation';
import { num, rm } from './ui';
import { ReportCharts } from './ReportCharts';
export const reportIcons = {
  BRIEF: FileCheck2,
  TECHNICAL: Wrench,
  RFQ: ClipboardCheck,
  LANDLORD: Building2,
  FINANCE: Wallet,
  COMPLIANCE: ShieldCheck,
  ESG: Flag,
  MONITOR: TrendingUp,
};
const headings = {
  BRIEF: 'Decision Brief',
  TECHNICAL: 'Technical Feasibility',
  RFQ: 'Request for Quotation',
  LANDLORD: 'Property Consent',
  FINANCE: 'Financing Readiness',
  COMPLIANCE: 'Compliance Checklist',
  ESG: 'Projected Transition Plan',
  MONITOR: 'Outcome Verification',
};
const subtitles = {
  BRIEF: 'Investment at a glance',
  TECHNICAL: 'Design & site readiness',
  RFQ: 'Supplier scope & response',
  LANDLORD: 'Property rights & proposed terms',
  FINANCE: 'Funding & application progress',
  COMPLIANCE: 'Requirements & outstanding actions',
  ESG: 'Renewable goals & implementation',
  MONITOR: 'Installed performance & follow-up',
};
function value(dto: ReportDTO, key: string) {
  const v = dto.fields[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}
function Panel({
  title,
  icon,
  children,
  className = '',
}: {
  title: string;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`report-panel ${className}`}>
      <h3>
        {icon}
        {title}
      </h3>
      {children}
    </section>
  );
}
function Metric({
  label,
  amount,
  unit,
  money,
  icon,
}: {
  label: string;
  amount: number | null;
  unit?: string;
  money?: boolean;
  icon?: ReactNode;
}) {
  return (
    <div className="report-metric">
      <span className="report-metric-icon">{icon ?? <Zap size={18} />}</span>
      <div>
        <span className="report-label">{label}</span>
        <strong>
          {amount == null
            ? 'Not supplied'
            : money
              ? rm(amount).replace(/\.00$/, '')
              : num(amount, 2)}
          {amount != null && unit && <small> {unit}</small>}
        </strong>
      </div>
    </div>
  );
}
function Ring({
  percent,
  label,
  detail,
}: {
  percent: number | null;
  label: string;
  detail?: string;
}) {
  const bounded = percent == null ? 0 : Math.max(0, Math.min(100, percent));
  return (
    <div className="report-ring-row">
      <div className="report-ring">
        <svg
          viewBox="0 0 120 120"
          role="img"
          aria-label={`${label}: ${percent == null ? 'not supplied' : num(percent, 1) + '%'}`}
        >
          <circle
            cx="60"
            cy="60"
            r="49"
            fill="none"
            stroke="var(--color-border)"
            strokeWidth="12"
          />
          <circle
            cx="60"
            cy="60"
            r="49"
            fill="none"
            stroke="currentColor"
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={`${bounded * 3.0788} 307.88`}
            transform="rotate(-90 60 60)"
          />
        </svg>
        <strong>{percent == null ? '—' : `${num(percent, 1)}%`}</strong>
      </div>
      <div>
        <strong>{label}</strong>
        {detail && <p className="report-note">{detail}</p>}
      </div>
    </div>
  );
}
function DetailPairs({ dto, keys }: { dto: ReportDTO; keys: string[] }) {
  return (
    <dl className="report-pairs">
      {keys
        .filter((key) => key in dto.fields)
        .map((key) => (
          <div key={key}>
            <dt>{key}</dt>
            <dd>
              {dto.fields[key] == null
                ? 'Not supplied'
                : typeof dto.fields[key] === 'number'
                  ? /reference year/i.test(key)
                    ? String(dto.fields[key])
                    : num(dto.fields[key] as number, 2)
                  : businessFieldValue(key, String(dto.fields[key]))}
            </dd>
          </div>
        ))}
    </dl>
  );
}
function NextAction({ children }: { children: ReactNode }) {
  return (
    <section className="report-next">
      <span className="report-next-icon">
        <ArrowRight size={20} />
      </span>
      <div>
        <h3>Next step</h3>
        <p>{children}</p>
      </div>
    </section>
  );
}
function Hero({ dto }: { dto: ReportDTO }) {
  const Icon = reportIcons[dto.template];
  return (
    <div className="report-hero">
      <div className="report-hero-copy">
        <span className="report-eyebrow">
          <Icon size={15} /> {subtitles[dto.template]}
        </span>
        <h2>{headings[dto.template]}</h2>
        <span className="report-hero-status">
          <span />
          {businessStatus(dto.status).replace(/^./, (letter) =>
            letter.toUpperCase(),
          )}{' '}
          · Revision {dto.revision}
        </span>
      </div>
      <svg
        className="report-solar-art"
        viewBox="0 0 320 150"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="259" cy="38" r="24" fill="#e8edb2" />
        <path d="M30 114 149 66l140 40-114 40Z" fill="#c6ddce" />
        <path d="M58 79 165 32l117 35-104 48Z" fill="#799f8f" />
        <path
          d="M58 79v20l120 36v-20M178 115l104-48v21l-104 47"
          fill="#e5efe8"
        />
        {Array.from({ length: 12 }, (_, i) => {
          const x = 85 + (i % 4) * 26 + Math.floor(i / 4) * 14,
            y = 76 + (i % 4) * -10 + Math.floor(i / 4) * 10;
          return (
            <path
              key={i}
              d={`M${x} ${y}l23-10 18 5-23 11Z`}
              fill={i % 3 === 0 ? '#527c9a' : '#315d75'}
              stroke="#b6d6d8"
              strokeWidth="1"
            />
          );
        })}
        <path
          d="M29 98v20m0-33v2M293 107v18"
          stroke="#739b7d"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <circle cx="29" cy="97" r="13" fill="#9cc3a1" />
        <circle cx="293" cy="102" r="16" fill="#accba4" />
      </svg>
    </div>
  );
}
function Funding({ dto, snapshot }: { dto: ReportDTO; snapshot?: Snapshot }) {
  const equity = value(dto, 'Upfront equity (MYR)'),
    capex = snapshot?.input.overrides.systemCapexRm;
  const valid =
    equity != null &&
    capex != null &&
    capex > 0 &&
    equity >= 0 &&
    equity <= capex;
  return (
    <Panel title="Funding structure" icon={<Wallet size={17} />}>
      {valid ? (
        <>
          <Ring
            percent={(equity / capex) * 100}
            label="Upfront equity"
            detail={`${rm(equity)} of ${rm(capex)} project CAPEX`}
          />
          <div className="report-funding-key">
            <span>
              <i />
              Equity <strong>{rm(equity)}</strong>
            </span>
            <span>
              <i />
              Remaining CAPEX <strong>{rm(capex - equity)}</strong>
            </span>
          </div>
          <p className="report-note">
            Remaining CAPEX is a funding requirement, not an approved offer.
          </p>
        </>
      ) : (
        <>
          <div className="report-big-number">
            {equity == null ? 'Not supplied' : rm(equity)}
          </div>
          <p className="report-note">
            Upfront equity · total CAPEX breakdown not captured in this report.
          </p>
        </>
      )}
    </Panel>
  );
}
function Roadmap({ workflow }: { workflow?: Overlay }) {
  const stages = [
    ['MILE-02', 'Internal review'],
    ['MILE-05', 'Funding'],
    ['MILE-06', 'Installation'],
    ['MILE-07', 'Commissioning'],
  ];
  return (
    <Panel title="Implementation roadmap" icon={<Flag size={17} />}>
      <ol className="report-stepper">
        {stages.map(([id, title], i) => {
          const completed = workflow && isMilestoneCurrent(workflow, id);
          return (
            <li key={id} className={completed ? 'is-complete' : ''}>
              <span>{completed ? <Check size={14} /> : i + 1}</span>
              <strong>{title}</strong>
              <small>
                {workflow
                  ? completed
                    ? 'Completed'
                    : 'Pending'
                  : 'Target stage'}
              </small>
            </li>
          );
        })}
      </ol>
      {!workflow && (
        <p className="report-note">
          Implementation dates and completion records are not captured in this
          report.
        </p>
      )}
    </Panel>
  );
}
export function ReportVisuals({
  dto,
  snapshot,
  workflow,
}: {
  dto: ReportDTO;
  snapshot?: Snapshot;
  workflow?: Overlay;
}) {
  const financial = dto.template === 'BRIEF' || dto.template === 'FINANCE';
  const share =
    value(dto, 'Renewable share (%)') ??
    value(dto, 'On-site renewable share (%)');
  const received = String(
    dto.fields['Evidence references received'] ?? '',
  ).match(/^(\d+)\/(\d+)$/);
  const missing = String(dto.fields['Missing references'] ?? '')
    .split('; ')
    .filter((v) => v && !v.startsWith('None'));
  const rules = String(dto.fields['Policy review'] ?? '')
    .split(/;\s*(?=[A-Za-z0-9_-]+:\s*(?:PASS|FAIL|UNKNOWN|CONDITIONAL|NA)\b)/)
    .filter(Boolean)
    .map((rule) => ({
      text: rule.replace(
        /^[^:]+:\s*(?:PASS|FAIL|UNKNOWN|CONDITIONAL|NA)\s*[—-]\s*/,
        '',
      ),
      state:
        rule.match(/:\s*(PASS|FAIL|UNKNOWN|CONDITIONAL|NA)\b/)?.[1] ??
        'UNKNOWN',
    }));
  const passed = rules.filter((r) => r.state === 'PASS').length,
    blocked = rules.filter((r) => r.state === 'FAIL').length;
  return (
    <div className="report-visual">
      <Hero dto={dto} />
      {financial && (
        <>
          <div className="report-metrics">
            <Metric
              label="Capacity"
              amount={value(dto, 'Capacity (kWp DC)')}
              unit="kWp"
              icon={<PanelTop size={18} />}
            />
            <Metric
              label="Annual generation"
              amount={value(dto, 'Annual generation (kWh)')}
              unit="kWh"
              icon={<Sun size={18} />}
            />
            <Metric
              label="Renewable share"
              amount={share}
              unit="%"
              icon={<Leaf size={18} />}
            />
            <Metric
              label="Upfront equity"
              amount={value(dto, 'Upfront equity (MYR)')}
              money
              icon={<Wallet size={18} />}
            />
            <Metric
              label="Monthly debt"
              amount={value(dto, 'Monthly debt (MYR)')}
              money
              icon={<Banknote size={18} />}
            />
            <Metric
              label="25-year NPV"
              amount={value(dto, '25-year NPV (MYR)')}
              money
              icon={<TrendingUp size={18} />}
            />
          </div>
          {dto.template === 'FINANCE' && (
            <div className="report-grid">
              <Panel
                title="Document readiness"
                icon={<ClipboardCheck size={17} />}
              >
                {received && +received[2] > 0 ? (
                  <Ring
                    percent={(+received[1] / +received[2]) * 100}
                    label={`${received[1]} of ${received[2]} documents received`}
                    detail="Document completeness · verification remains required"
                  />
                ) : (
                  <p className="report-note">
                    {String(
                      dto.fields['Loan application'] ??
                        'Document checklist not supplied for this version.',
                    )}
                  </p>
                )}
                <div className="report-document-tags">
                  {missing.map((item) => (
                    <span key={item}>
                      <CircleAlert size={14} />
                      {item}
                    </span>
                  ))}
                </div>
              </Panel>
              <Panel title="Application journey" icon={<Flag size={17} />}>
                <div className="report-state">
                  <ClipboardCheck size={21} />
                  <strong>
                    {businessStatus(
                      String(
                        dto.fields['Demo application state'] ?? 'Not supplied',
                      ),
                    )}
                  </strong>
                </div>
                <ol className="report-mini-stages">
                  {['Documents', 'Submission', 'Review', 'Decision'].map(
                    (stage, i) => (
                      <li key={stage}>
                        <span>{i + 1}</span>
                        {stage}
                      </li>
                    ),
                  )}
                </ol>
                <p className="report-note">
                  An accepted offer does not confirm disbursement.
                </p>
              </Panel>
            </div>
          )}
          <div className="report-grid report-financial-grid">
            <Funding dto={dto} snapshot={snapshot} />
            <Panel title="Financial outlook" icon={<TrendingUp size={17} />}>
              <ReportCharts dto={dto} />
            </Panel>
            <Panel title="Value summary" icon={<Leaf size={17} />}>
              <div className="report-benefit">
                <span className="report-label">Year 1 net equity benefit</span>
                <strong>
                  {rm(value(dto, 'Year 1 net equity benefit (MYR)'))}
                </strong>
              </div>
              <Ring percent={share} label="On-site renewable share" />
              <div className="report-screening">
                <ShieldCheck size={17} />
                <span>Screening</span>
                <strong>
                  {businessStatus(
                    String(dto.fields.Screening ?? 'Not supplied'),
                  )}
                </strong>
              </div>
            </Panel>
          </div>
          <Roadmap workflow={workflow} />
          <NextAction>
            {dto.template === 'FINANCE'
              ? received && +received[1] < +received[2]
                ? 'Complete the outstanding documents before submitting the application.'
                : 'Review the application status and confirm lender requirements before proceeding.'
              : 'Review outstanding requirements and the saved scenario before confirming implementation.'}
          </NextAction>
        </>
      )}
      {dto.template === 'TECHNICAL' && (
        <>
          <div className="report-metrics report-four">
            <Metric
              label="Proposed capacity"
              amount={value(dto, 'Proposed capacity (kWp DC)')}
              unit="kWp"
              icon={<PanelTop size={18} />}
            />
            <Metric
              label="Panel count"
              amount={
                snapshot?.studioCapture?.edit.layout?.panelCount ??
                (snapshot?.input.assets.some((a) => a.kind === 'PV') &&
                snapshot.input.assets
                  .filter((a) => a.kind === 'PV')
                  .every((a) => a.quantity != null)
                  ? snapshot.input.assets
                      .filter((a) => a.kind === 'PV')
                      .reduce((n, a) => n + (a.quantity ?? 0), 0)
                  : null)
              }
              icon={<PanelTop size={18} />}
            />
            <Metric
              label="Annual generation"
              amount={value(dto, 'Annual generation model (kWh)')}
              unit="kWh"
              icon={<Sun size={18} />}
            />
            <Metric
              label="Annual self-use"
              amount={value(dto, 'Self-use (kWh)')}
              unit="kWh"
              icon={<Zap size={18} />}
            />
          </div>
          <div className="report-grid">
            <Panel title="Energy utilisation" icon={<Leaf size={17} />}>
              <Ring
                percent={
                  value(dto, 'Self-use (kWh)') != null &&
                  (value(dto, 'Annual generation model (kWh)') ?? 0) > 0
                    ? (value(dto, 'Self-use (kWh)')! /
                        value(dto, 'Annual generation model (kWh)')!) *
                      100
                    : null
                }
                label="Generation used on site"
              />
              <p className="report-note">
                Roof coverage and usable roof area are not supplied in this
                report.
              </p>
            </Panel>
            <Panel title="Technical readiness" icon={<Wrench size={17} />}>
              <ul className="report-checklist">
                {[
                  'Structural assessment',
                  'Electrical design',
                  'Utility requirements',
                  'Site verification',
                ].map((label) => (
                  <li key={label}>
                    <CircleAlert size={17} />
                    <strong>{label}</strong>
                    <span>Review required</span>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>
          <NextAction>
            {String(
              dto.fields['Technical verification'] ??
                'Confirm technical constraints before implementation.',
            )}
          </NextAction>
        </>
      )}
      {dto.template === 'RFQ' && (
        <>
          <div className="report-metrics report-four">
            <Metric
              label="Requested capacity"
              amount={value(dto, 'Capacity (kWp DC)')}
              unit="kWp"
              icon={<PanelTop size={18} />}
            />
            <Metric
              label="Modelled generation"
              amount={value(dto, 'Modelled generation (kWh/year)')}
              unit="kWh/yr"
              icon={<Sun size={18} />}
            />
            <div className="report-metric">
              <Building2 size={19} />
              <div>
                <span className="report-label">Requested provider</span>
                <strong>
                  {businessFieldValue(
                    'Recipient',
                    String(dto.fields.Recipient ?? 'Not supplied'),
                  )}
                </strong>
              </div>
            </div>
            <div className="report-metric">
              <CalendarDays size={19} />
              <div>
                <span className="report-label">Response deadline</span>
                <strong>{String(dto.fields.Deadline ?? 'Not supplied')}</strong>
              </div>
            </div>
          </div>
          <div className="report-grid">
            <Panel title="Scope of supply" icon={<ClipboardCheck size={17} />}>
              <DetailPairs
                dto={dto}
                keys={['Equipment', 'Warranty requested', 'Site']}
              />
            </Panel>
            <Panel title="Provider response" icon={<Building2 size={17} />}>
              <div className="report-state">
                <LockKeyhole size={22} />
                <strong>Response status not captured</strong>
              </div>
              <p className="report-note">
                Quotation response counts are not included in this saved report.
                Review supplier responses in Financing execution.
              </p>
            </Panel>
          </div>
          <NextAction>
            Confirm scope, equipment and warranty requirements with the selected
            supplier.
          </NextAction>
        </>
      )}
      {dto.template === 'LANDLORD' && (
        <>
          <div className="report-grid">
            <Panel title="Property & consent" icon={<Building2 size={17} />}>
              <DetailPairs
                dto={dto}
                keys={[
                  'Asset ownership',
                  'Proposal status',
                  'Roof access / usage rights',
                ]}
              />
            </Panel>
            <Panel
              title="Lease & agreement timeline"
              icon={<CalendarDays size={17} />}
            >
              <div className="report-date-range">
                <CalendarDays size={20} />
                <div>
                  <strong>Lease</strong>
                  <span>
                    {String(dto.fields['Lease start'] ?? 'Not supplied')} →{' '}
                    {String(dto.fields['Lease end'] ?? 'Not supplied')}
                  </span>
                </div>
              </div>
              <div className="report-date-range">
                <Zap size={20} />
                <div>
                  <strong>Power purchase agreement</strong>
                  <span>
                    {String(dto.fields['PPA start'] ?? 'Not supplied')} →{' '}
                    {String(dto.fields['PPA end'] ?? 'Not supplied')}
                  </span>
                </div>
              </div>
              {value(dto, 'Contract gap (years)') != null && (
                <div
                  className={`report-callout ${value(dto, 'Contract gap (years)')! > 0 ? 'is-warning' : ''}`}
                >
                  <CircleAlert size={17} />
                  {num(value(dto, 'Contract gap (years)'), 1)} year contract gap
                </div>
              )}
            </Panel>
            <Panel title="Responsibilities" icon={<ClipboardCheck size={17} />}>
              <DetailPairs
                dto={dto}
                keys={['Maintenance', 'Insurance', 'End-of-lease arrangements']}
              />
            </Panel>
            <Panel title="Action status" icon={<FileCheck2 size={17} />}>
              <DetailPairs
                dto={dto}
                keys={['Terms status', 'Supporting evidence']}
              />
            </Panel>
          </div>
          <NextAction>
            Confirm written property consent and resolve any lease mismatch
            before commitment.
          </NextAction>
        </>
      )}
      {dto.template === 'COMPLIANCE' && (
        <>
          <div className="report-metrics report-three">
            {[
              [passed, 'Passed', 'success'],
              [
                rules.filter(
                  (r) => r.state === 'UNKNOWN' || r.state === 'CONDITIONAL',
                ).length,
                'Pending review',
                'pending',
              ],
              [blocked, 'Blocked', 'blocked'],
            ].map(([count, label, state]) => (
              <div className={`report-status-count ${state}`} key={label}>
                <ShieldCheck size={20} />
                <strong>{count}</strong>
                <span>{label}</span>
              </div>
            ))}
          </div>
          <div className="report-grid">
            <Panel
              title="Requirement checklist"
              icon={<ClipboardCheck size={17} />}
            >
              <ul className="report-checklist">
                {rules.map((rule, i) => (
                  <li
                    key={i}
                    className={
                      rule.state === 'PASS'
                        ? 'is-complete'
                        : rule.state === 'FAIL'
                          ? 'is-blocked'
                          : ''
                    }
                  >
                    {rule.state === 'PASS' ? (
                      <CheckCircle2 size={18} />
                    ) : (
                      <CircleAlert size={18} />
                    )}
                    <strong>
                      {businessFieldValue('Policy review', rule.text)}
                    </strong>
                    <span>{businessStatus(rule.state)}</span>
                  </li>
                ))}
              </ul>
            </Panel>
            <Panel
              title="Commitment readiness"
              icon={<ShieldCheck size={17} />}
            >
              <div className="report-state">
                <ShieldCheck size={23} />
                <strong>
                  {dto.fields['Ready to commit'] === 'Yes'
                    ? 'Ready to commit'
                    : 'Further review required'}
                </strong>
              </div>
              <DetailPairs dto={dto} keys={['Screening']} />
              {rules
                .filter((rule) => rule.state === 'FAIL')
                .map((rule, i) => (
                  <p className="report-callout is-warning" key={i}>
                    {businessFieldValue('Policy review', rule.text)}
                  </p>
                ))}
            </Panel>
          </div>
          <NextAction>
            {blocked
              ? 'Resolve the blocked requirements before proceeding.'
              : 'Confirm pending evidence and review requirements before commitment.'}
          </NextAction>
        </>
      )}
      {dto.template === 'ESG' && (
        <>
          <div className="report-metrics report-four">
            <Metric
              label="Renewable contribution"
              amount={share}
              unit="%"
              icon={<Leaf size={18} />}
            />
            <Metric
              label="Annual self-use"
              amount={value(dto, 'Physical self-use (kWh/year)')}
              unit="kWh"
              icon={<Zap size={18} />}
            />
            <Metric
              label="Estimated avoided emissions"
              amount={value(
                dto,
                'Estimated location-based avoided emissions (tCO2e/year)',
              )}
              unit="tCO₂e/yr"
              icon={<Leaf size={18} />}
            />
            <Metric
              label="Renewable target"
              amount={value(dto, 'Renewable target (%)')}
              unit="%"
              icon={<Flag size={18} />}
            />
          </div>
          <div className="report-grid">
            <Panel title="Renewable transition" icon={<Leaf size={17} />}>
              <Ring percent={share} label="Projected on-site renewable share" />
              <DetailPairs
                dto={dto}
                keys={[
                  'Gap to renewable target (percentage points)',
                  'Contractual certificates',
                ]}
              />
            </Panel>
            <Panel title="Projection basis" icon={<ShieldCheck size={17} />}>
              <DetailPairs
                dto={dto}
                keys={[
                  'Provisional grid factor (kgCO2e/kWh)',
                  'Factor reference year',
                  'Renewable claim',
                  'Emissions basis',
                ]}
              />
            </Panel>
          </div>
          <Roadmap workflow={workflow} />
          <NextAction>
            Confirm the implementation stages and evidence needed to progress
            toward the renewable target.
          </NextAction>
        </>
      )}
      {dto.template === 'MONITOR' && (
        <>
          <div className="report-metrics report-four">
            <Metric
              label="Installed capacity"
              amount={value(dto, 'Installed capacity (kWp DC)')}
              unit="kWp"
              icon={<PanelTop size={18} />}
            />
            <Metric
              label="Recorded periods"
              amount={
                dto.observations?.filter((o) => o.actual != null).length ?? null
              }
              icon={<CalendarDays size={18} />}
            />
            <Metric
              label="Periods without readings"
              amount={
                dto.observations?.filter((o) => o.actual == null).length ?? null
              }
              icon={<CircleAlert size={18} />}
            />
            <Metric
              label="Observation periods"
              amount={dto.observations?.length ?? null}
              icon={<ClipboardCheck size={18} />}
            />
          </div>
          <div className="report-grid report-monitor-grid">
            <Panel
              title="Generation performance"
              icon={<TrendingUp size={17} />}
            >
              <ReportCharts dto={dto} />
            </Panel>
            <Panel title="Data coverage" icon={<ShieldCheck size={17} />}>
              <ul className="report-coverage">
                {dto.observations?.map((o) => (
                  <li key={o.period}>
                    <div>
                      <strong>{o.period}</strong>
                      <span>{num(o.coverage, 1)}%</span>
                    </div>
                    <progress
                      max="100"
                      value={o.coverage}
                      aria-label={`${o.period} data coverage`}
                    />
                    <small>
                      {o.actual == null
                        ? 'Generation unavailable'
                        : o.adjusted == null || o.adjusted <= 0
                          ? 'Adjusted comparison unavailable'
                          : `${num(((o.actual - o.adjusted) / o.adjusted) * 100, 1)}% vs adjusted expectation`}
                    </small>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>
          <NextAction>
            Review sustained deviations and incomplete coverage in Energy
            Monitor. Weather and missing readings do not confirm an equipment
            fault.
          </NextAction>
        </>
      )}
      <details className="report-supporting">
        <summary>Supporting details</summary>
        <dl className="report-pairs report-details-grid">
          {Object.entries(dto.fields)
            .filter(([key]) => isBusinessField(key))
            .map(([key, v]) => (
              <div key={key}>
                <dt>
                  {key === 'Demo application state'
                    ? 'Application status'
                    : key}
                </dt>
                <dd>
                  {v == null
                    ? 'Not supplied'
                    : typeof v === 'number'
                      ? key.includes('MYR')
                        ? rm(v)
                        : num(v, 2)
                      : businessFieldValue(key, v)}
                </dd>
              </div>
            ))}
        </dl>
      </details>
    </div>
  );
}
