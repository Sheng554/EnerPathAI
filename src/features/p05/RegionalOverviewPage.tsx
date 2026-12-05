import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { Card, CardBody, CardHeader, PageHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { SelectInput } from '@/components/ui/Field';
import { MetricCard } from '@/components/evidence/MetricCard';
import { aggregate, overlappingBarrierCount, regionalExportCsv, BARRIERS, type RegionalFilter } from '@/domain/regional';
import { excludedCohortIds, regionalCohort, usePrivacy } from '@/stores/privacy';
import { BarList, BARRIER_LABEL, downloadText, fmt, SEGMENTS, SuppressedBadge, SyntheticBanner, ZONES } from './shared';

export default function RegionalOverviewPage() {
  const [filter, setFilter] = useState<RegionalFilter>({ zoneId: 'ALL', segment: 'ALL' });
  const shareRegional = usePrivacy((s) => s.shareRegional);
  const cohort = regionalCohort();
  const excluded = excludedCohortIds(shareRegional);
  const agg = useMemo(() => aggregate(cohort, filter, excluded), [cohort, filter, excluded.join()]);
  const overlap = overlappingBarrierCount(cohort, filter, excluded);
  const funnel = [
    { key: 'assessed', label: 'Assessed', value: agg.assessed },
    { key: 'feasible', label: 'Feasible pathway', value: agg.feasible },
    { key: 'rfq', label: 'RFQ issued', value: agg.rfq },
    { key: 'fin', label: 'Financing arranged', value: agg.financingArranged },
    { key: 'signed', label: 'Signed', value: agg.signed },
    { key: 'impl', label: 'Implemented / verified', value: agg.implemented },
  ].map((r) => ({ ...r, denom: agg.assessed }));

  const exportCsv = () => {
    const rows = ZONES.map((z) => aggregate(cohort, { zoneId: z.value, segment: filter.segment }, excluded));
    downloadText('regional-aggregate-synthetic.csv', regionalExportCsv(rows));
    usePrivacy.getState().log({ action: 'REGIONAL_EXPORT', objectId: 'regional-aggregate', version: agg.period, reason: 'Aggregate-only export; suppressed cells omitted' });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <PageHeader
        eyebrow="IRDA Regional Intelligence"
        title="Regional overview"
        description="Privacy-safe adoption indicators aggregated across consenting organisations. Potential metrics are shown separately from measured outcomes."
        actions={<Button icon={<Download size={15} />} onClick={exportCsv}>Export aggregate CSV</Button>}
      />
      <SyntheticBanner>{!shareRegional && 'The demo enterprise has not opted in, so its record is excluded.'}</SyntheticBanner>

      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:max-w-2xl">
        <SelectInput label="Geography" value={filter.zoneId} options={ZONES} onChange={(e) => setFilter({ ...filter, zoneId: e.target.value })} />
        <SelectInput label="Industry group" value={filter.segment} options={SEGMENTS} onChange={(e) => setFilter({ ...filter, segment: e.target.value })} />
      </div>

      {agg.suppressed && (
        <div role="status" className="mb-5 rounded-xl border border-[#f6dd98] bg-warning-soft px-4 py-3 text-[13px] text-warning">
          <strong>Suppressed:</strong> fewer than 5 contributing organisations match this filter, so sensitive metrics are hidden. Widen the geography or industry group.
        </div>
      )}

      <section aria-label="Key indicators" className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Assessed organisations" value={fmt(agg.groupCount)} period={agg.period} footnote={agg.suppressed ? <SuppressedBadge /> : 'Consenting, synthetic'} />
        <MetricCard label="Candidate capacity (potential)" value={fmt(agg.potentialCapacityKwp)} unit="kWp" period="Modelled potential" />
        <MetricCard label="Verified capacity (measured)" value={fmt(agg.verifiedCapacityKwp)} unit="kWp" period="Implemented only" />
        <MetricCard label="Overlapping barriers" value={fmt(overlap)} period="Orgs with ≥2 barriers" footnote="Each organisation counted once" />
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Adoption funnel" subtitle={`Denominator: ${fmt(agg.assessed)} assessed · ${agg.period}`} />
          <CardBody>
            <BarList label="Adoption funnel" rows={funnel} max={agg.assessed ?? 0} />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Barrier categories" subtitle="An organisation may face several barriers; counts overlap." />
          <CardBody>
            <BarList label="Barrier categories" rows={BARRIERS.map((b) => ({ key: b, label: BARRIER_LABEL[b], value: agg.barrierCounts[b], denom: agg.assessed }))} max={agg.assessed ?? 0} />
          </CardBody>
        </Card>
      </div>

      <Card className="mt-5">
        <CardHeader title="Data coverage and consent scope" />
        <CardBody className="grid gap-3 text-[13px] text-muted sm:grid-cols-3">
          <p><span className="font-medium text-ink">Scope:</span> consented organisations only, aggregate fields (zone, period, stage, capacity, barrier category).</p>
          <p><span className="font-medium text-ink">Suppression:</span> minimum group size 5; suppressed cells are omitted from exports.</p>
          <p><span className="font-medium text-ink">Limits:</span> no causal or adoption claim; synthetic prototype counts, not IMAC data.</p>
        </CardBody>
      </Card>
    </div>
  );
}
