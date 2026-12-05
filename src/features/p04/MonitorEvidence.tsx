import { useState, type ReactNode } from 'react';
import {
  Activity,
  ArrowUpRight,
  BellRing,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Gauge,
  Handshake,
  Leaf,
  PanelTop,
  Settings2,
  ShieldCheck,
  Sun,
  Wrench,
  Zap,
} from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { getP04Context } from '@/services/p04/canonical';
import { num, type Workspace } from './ui';
import { adoptionLifecycle } from './adoptionLifecycle';
import { useWorkflow, workflowKey } from './workflow';
import { AlertSettings } from './AlertSettings';
import { Drawer } from './Drawer';
import './installedSystem.css';

function SummaryCard({
  icon,
  label,
  children,
  unit,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
  unit?: string;
}) {
  return (
    <div className="system-kpi">
      <span className="system-icon">{icon}</span>
      <div>
        <span className="system-label">{label}</span>
        <strong>
          {children}
          {unit && <small> {unit}</small>}
        </strong>
      </div>
    </div>
  );
}
function StatusCard({
  icon,
  label,
  value,
  recorded = false,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  recorded?: boolean;
}) {
  return (
    <div className="system-status-card">
      <span className="system-icon">{icon}</span>
      <span className="system-label">{label}</span>
      <Badge tone={recorded ? 'success' : 'neutral'}>{value}</Badge>
    </div>
  );
}
function Rule({
  value,
  percent,
  label,
  detail,
  icon,
}: {
  value: string;
  percent?: number;
  label: string;
  detail?: string;
  icon?: ReactNode;
}) {
  return (
    <div className="system-rule">
      {percent == null ? (
        <div className="system-rule-calendar">
          {icon}
          <strong>{value}</strong>
        </div>
      ) : (
        <div className="system-rule-ring">
          <svg viewBox="0 0 80 80" aria-hidden="true">
            <circle
              cx="40"
              cy="40"
              r="32"
              fill="none"
              stroke="#e2eadd"
              strokeWidth="7"
            />
            <circle
              cx="40"
              cy="40"
              r="32"
              fill="none"
              stroke="currentColor"
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={`${Math.max(0, Math.min(100, percent)) * 2.0106} 201.06`}
              transform="rotate(-90 40 40)"
            />
          </svg>
          <strong>{value}</strong>
        </div>
      )}
      <div>
        <strong>{label}</strong>
        {detail && <span>{detail}</span>}
      </div>
    </div>
  );
}
/** Read-only installed summary. Proposed design values never stand in for installed equipment. */
export function MonitorEvidence({ w }: { w: Workspace }) {
  const installed = adoptionLifecycle(w);
  const [settingsOpen, setSettingsOpen] = useState(false);
  let systemContext = w.c;
  let sourceAvailable = true;
  const currentInstallation =
    !!w.o.installationEvidence &&
    installed.capacityKwp === w.c.result?.capacityKwp.value &&
    !!installed.commissioningDate &&
    installed.commissioningDate === w.o.commissioningEvidence?.date;
  if (w.o.revisionParentSnapshotId && !currentInstallation) {
    try {
      systemContext = getP04Context(
        w.project.id,
        w.role,
        w.o.revisionParentSnapshotId,
      );
    } catch {
      sourceAvailable = false;
    }
  }
  const sourceId = sourceAvailable ? systemContext.snapshots[0]?.id : undefined;
  const savedHistory = useWorkflow((state) =>
    sourceId ? state.overlays[workflowKey(w.project.id, sourceId)] : undefined,
  );
  const history = sourceAvailable
    ? sourceId === w.snapshotId
      ? w.o
      : savedHistory
    : undefined;
  const allAssets =
    (sourceAvailable
      ? systemContext.snapshots[0]?.input.assets
      : undefined
    )?.filter((asset) => asset.state === 'INSTALLED' && asset.kind === 'PV') ??
    [];
  const matchesInstalled =
    allAssets.length > 0 &&
    allAssets.every((asset) => asset.capacityKwp != null) &&
    allAssets.reduce((sum, asset) => sum + asset.capacityKwp!, 0) ===
      installed.capacityKwp;
  const assets = matchesInstalled ? allAssets : [];
  const panelCount =
    installed.panelCount ??
    (assets.length && assets.every((asset) => asset.quantity != null)
      ? assets.reduce((sum, asset) => sum + asset.quantity!, 0)
      : null);
  const panelSetup =
    assets.length &&
    assets.every((asset) => asset.quantity != null && asset.unitRatingW != null)
      ? assets
          .map(
            (asset) => `${num(asset.quantity)} × ${num(asset.unitRatingW)} W`,
          )
          .join(' + ')
      : currentInstallation && history?.installationEvidence?.panelCount && history.installationEvidence.moduleW ? `${num(history.installationEvidence.panelCount)} × ${num(history.installationEvidence.moduleW)} W` : 'Not recorded';
  const acCapacity =
    assets.length && assets.every((asset) => asset.acCapacityKw != null)
      ? `${num(assets.reduce((sum, asset) => sum + asset.acCapacityKw!, 0))} kW`
      : currentInstallation && history?.installationEvidence?.acCapacityKw != null ? `${num(history.installationEvidence.acCapacityKw)} kW` : 'Not recorded';
  const forecast =
    (matchesInstalled || currentInstallation) &&
    systemContext.result?.capacityKwp.value === installed.capacityKwp
      ? systemContext.result.annualGenerationKwh.value
      : null;
  const commissioned = installed.commissioningDate
    ? new Date(
        `${installed.commissioningDate.slice(0, 10)}T00:00:00Z`,
      ).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : 'Not recorded';
  const coverage =
    w.o.alertSettings?.coverage ?? w.c.settings.coverageThresholdPct;
  const threshold =
    w.o.alertSettings?.threshold ?? w.c.settings.weatherAdjustedAlarmPct;
  const reviewWindow = w.c.settings.consecutivePeriodsForPersistentAlert;
  return (
    <div className="installed-system">
      <section
        className="system-snapshot"
        aria-labelledby="system-snapshot-title"
      >
        <div className="system-banner">
          <div className="system-banner-art" aria-hidden="true">
            <img
              src="/images/solar-panels-cutout.png"
              alt=""
              width="2172"
              height="724"
              decoding="async"
            />
          </div>
          <div className="system-banner-title">
            <span className="system-eyebrow">
              <Leaf size={14} /> SYSTEM SNAPSHOT
            </span>
            <div>
              <h2 id="system-snapshot-title">Your solar system</h2>
              <Badge
                tone={installed.operational ? 'success' : 'info'}
                className="system-operating-badge"
              >
                {installed.operational ? (
                  <CheckCircle2 size={14} />
                ) : (
                  <Activity size={14} />
                )}{' '}
                {installed.phase}
              </Badge>
            </div>
          </div>
        </div>
        <div className="system-kpis">
          <SummaryCard
            icon={<Zap size={22} />}
            label="Installed capacity"
            unit={installed.capacityKwp == null ? undefined : 'kWp'}
          >
            {installed.capacityKwp == null
              ? 'Not recorded'
              : num(installed.capacityKwp)}
          </SummaryCard>
          <SummaryCard icon={<PanelTop size={22} />} label="Solar panels">
            {panelCount == null ? 'Not recorded' : num(panelCount)}
          </SummaryCard>
          <SummaryCard icon={<CalendarDays size={22} />} label="Commissioned">
            {commissioned}
          </SummaryCard>
          <SummaryCard
            icon={<Sun size={22} />}
            label="Annual forecast"
            unit={forecast == null ? undefined : 'kWh'}
          >
            {forecast == null ? 'Not recorded' : num(forecast)}
          </SummaryCard>
        </div>
      </section>
      <div className="system-main-grid">
        <Card className="system-card">
          <CardHeader
            title={
              <span className="system-section-title">
                <Settings2 size={17} />
                System configuration
              </span>
            }
          />
          <CardBody>
            <div className="system-configuration">
              <dl className="system-config-values">
                {[
                  { label: 'Panel setup', value: panelSetup, icon: PanelTop },
                  { label: 'AC capacity', value: acCapacity, icon: Gauge },
                  {
                    label: 'Equipment models',
                    value: 'Not recorded',
                    icon: Settings2,
                  },
                  {
                    label: 'Warranty',
                    value: 'Unavailable',
                    icon: ShieldCheck,
                  },
                ].map(({ label, value, icon: Icon }) => (
                  <div key={label}>
                    <dt>
                      <Icon size={16} />
                      {label}
                    </dt>
                    <dd
                      className={
                        value === 'Not recorded' || value === 'Unavailable'
                          ? 'is-unknown'
                          : ''
                      }
                    >
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </CardBody>
        </Card>
        <Card className="system-card">
          <CardHeader
            title={
              <span className="system-section-title">
                <Handshake size={17} />
                Service & coverage
              </span>
            }
            actions={
              <ButtonLink
                variant="ghost"
                size="sm"
                title="View implementation history"
                aria-label="View implementation history"
                to={`${w.base}/adoption?snapshot=${sourceId ?? w.snapshotId}`}
              >
                <ArrowUpRight size={16} />
              </ButtonLink>
            }
          />
          <CardBody>
            <div className="system-service-grid">
              <StatusCard
                icon={<Wrench size={23} />}
                label="Maintenance coverage"
                value="Not recorded"
              />
              <StatusCard
                icon={<ClipboardCheck size={23} />}
                label="Contract status"
                value={history?.contract ? 'Evidence recorded' : 'Not recorded'}
                recorded={!!history?.contract}
              />
              <StatusCard
                icon={<BellRing size={23} />}
                label="Alarm / service records"
                value="Not recorded"
              />
            </div>
          </CardBody>
        </Card>
      </div>
      <Card className="system-card system-rules-card">
        <CardHeader
          title={
            <span className="system-section-title">
              <Activity size={17} />
              Monitoring rules
            </span>
          }
          actions={
            <Button
              size="sm"
              style={{ borderRadius: 8 }}
              onClick={() => setSettingsOpen(true)}
              icon={<Settings2 size={15} />}
            >
              Monitoring settings
            </Button>
          }
        />
        <CardBody>
          <div className="system-rules">
            <Rule
              value={`${num(coverage)}%`}
              percent={coverage}
              label="Minimum data coverage"
            />
            <Rule
              value={`${num(threshold)}%`}
              percent={Math.abs(threshold)}
              label="Alert threshold"
              detail="Below adjusted expectation"
            />
            <Rule
              value={String(reviewWindow)}
              label="Review window"
              detail="Consecutive comparable months"
              icon={<CalendarDays size={21} />}
            />
          </div>
        </CardBody>
      </Card>
      <Drawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Monitoring settings"
      >
        <AlertSettings
          key={`${w.snapshotId}:${w.o.alertSettings?.version ?? 1}`}
          w={w}
        />
      </Drawer>
    </div>
  );
}
