import { useState } from 'react';
import { ShieldCheck, Undo2 } from 'lucide-react';
import { Card, CardBody, CardHeader, PageHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Dialog } from '@/components/ui/Dialog';
import { SimulationBanner } from '@/components/evidence/SimulationBanner';
import { getFixture } from '@/fixtures/loader';
import { demoGrants, useShares } from '@/services/p04/shares';
import { aggregate } from '@/domain/regional';
import { regionalCohort, usePrivacy } from '@/stores/privacy';
import { useSession } from '@/stores/session';

const FIELD_LABEL: Record<string, string> = {
  zoneId: 'Zone (≥5 orgs)',
  period: 'Reporting period',
  stage: 'Adoption stage',
  capacityKwp: 'Candidate capacity (rounded)',
  barrierCategory: 'Barrier category',
  companyName: 'Company name',
  bill: 'Electricity bills',
  accountId: 'Utility account',
  exactLocation: 'Exact location',
  financials: 'Financials',
  contracts: 'Contracts',
};

export default function PrivacyPage() {
  const consent = (getFixture() as unknown as { consent: { allowedFields: string[]; disallowedFields: string[]; minGroupSize: number } }).consent;
  const { shareRegional, contributionFields, audit, grantRegional, revokeRegional } = usePrivacy();
  const { revoked, revoke } = useShares();
  const role = useSession((s) => s.role);
  const [preview, setPreview] = useState(false);
  const [picked, setPicked] = useState<string[]>(consent.allowedFields);
  const [error, setError] = useState<string | null>(null);
  const cohort = regionalCohort();
  const before = aggregate(cohort, { zoneId: 'ALL', segment: 'ALL' }, ['REG-01']);
  const after = aggregate(cohort, { zoneId: 'ALL', segment: 'ALL' }, []);

  const doRevokeGrant = (id: string) => {
    try {
      revoke(id);
      usePrivacy.getState().log({ action: 'SHARE_REVOKED', objectId: id, version: demoGrants[id]?.version ?? '—', reason: 'Scoped stakeholder access revoked' });
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to revoke');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <PageHeader eyebrow="Private Energy Intelligence" title="Privacy & consent" description="Your enterprise data is private by default. Regional contribution and stakeholder sharing are separate, optional and revocable." />
      <SimulationBanner kind="demo" className="mb-5">
        Prototype: consent, sharing and audit are simulated in this browser. Production integrity needs server-side, append-only controls.
      </SimulationBanner>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Private enterprise data" subtitle="Bills, finance, contracts and exact location stay in your workspace." actions={<Badge tone="success" icon={<ShieldCheck size={12} />}>Private</Badge>} />
          <CardBody>
            <ul className="flex flex-wrap gap-1.5">
              {consent.disallowedFields.map((f) => <li key={f}><Badge>{FIELD_LABEL[f] ?? f}</Badge></li>)}
            </ul>
            <p className="mt-3 text-xs text-muted">Never included in any regional aggregate or export.</p>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Regional aggregate contribution"
            subtitle="Optional opt-in to IRDA synthetic aggregates."
            actions={shareRegional ? <Badge tone="accent">Contributing</Badge> : <Badge>Not contributing</Badge>}
          />
          <CardBody className="space-y-3">
            {shareRegional ? (
              <>
                <p className="text-[13px] text-muted">Sharing: {contributionFields.map((f) => FIELD_LABEL[f] ?? f).join(', ')}.</p>
                <Button variant="danger" icon={<Undo2 size={15} />} onClick={() => revokeRegional()}>Revoke regional sharing</Button>
                <p className="text-xs text-muted">Revoking stops future contributions. Aggregates already exported cannot be recalled.</p>
              </>
            ) : (
              <>
                <p className="text-[13px] text-muted">Nothing is shared. Preview exactly what would be contributed before opting in.</p>
                <Button variant="primary" onClick={() => setPreview(true)} disabled={role !== 'BUSINESS' && role !== 'DEVELOPER'}>Preview & opt in</Button>
              </>
            )}
          </CardBody>
        </Card>
      </div>

      <Card className="mt-5">
        <CardHeader title="Scoped stakeholder shares" subtitle="Independent of regional consent." />
        <CardBody className="overflow-x-auto">
          {error && <p role="alert" className="mb-2 text-[13px] text-danger">{error}</p>}
          <table className="w-full min-w-[30rem] text-[13px]">
            <thead>
              <tr className="border-b border-border text-left text-muted">
                <th className="py-2 pr-3 font-medium">Share</th>
                <th className="py-2 pr-3 font-medium">Recipient</th>
                <th className="py-2 pr-3 font-medium">Version</th>
                <th className="py-2 pr-3 font-medium">Status</th>
                <th className="py-2 text-right font-medium"><span className="sr-only">Action</span></th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(demoGrants).map(([id, g]) => {
                const isRevoked = revoked.includes(id);
                return (
                  <tr key={id} className="border-b border-border last:border-0">
                    <td className="break-all py-2 pr-3 font-mono text-xs">{id}</td>
                    <td className="py-2 pr-3">{g.role[0] + g.role.slice(1).toLowerCase()}</td>
                    <td className="py-2 pr-3">{g.version}</td>
                    <td className="py-2 pr-3">{isRevoked ? <Badge tone="danger">Revoked</Badge> : <Badge tone="success">Active</Badge>}</td>
                    <td className="py-2 text-right">{!isRevoked && <Button size="sm" variant="secondary" onClick={() => doRevokeGrant(id)}>Revoke</Button>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardBody>
      </Card>

      <Card className="mt-5">
        <CardHeader title="Audit log" subtitle="Decisions, changes and sharing actions (no document contents)." />
        <CardBody className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-[13px]" aria-label="Audit log">
            <thead>
              <tr className="border-b border-border text-left text-muted">
                <th className="py-2 pr-3 font-medium">Time</th>
                <th className="py-2 pr-3 font-medium">Actor</th>
                <th className="py-2 pr-3 font-medium">Action</th>
                <th className="py-2 pr-3 font-medium">Object</th>
                <th className="py-2 pr-3 font-medium">Version</th>
                <th className="py-2 font-medium">Reason</th>
              </tr>
            </thead>
            <tbody>
              {audit.map((a) => (
                <tr key={a.id} className="border-b border-border last:border-0 align-top">
                  <td className="whitespace-nowrap py-2 pr-3 tabular-nums">{new Date(a.at).toLocaleString('en-MY', { timeZone: 'Asia/Kuala_Lumpur' })}</td>
                  <td className="py-2 pr-3">{a.actorRole}</td>
                  <td className="py-2 pr-3 font-medium">{a.action}</td>
                  <td className="break-all py-2 pr-3">{a.objectId}</td>
                  <td className="py-2 pr-3">{a.version}</td>
                  <td className="py-2 text-muted">{a.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardBody>
      </Card>

      <Dialog
        open={preview}
        onClose={() => setPreview(false)}
        title="Regional contribution preview"
        description="Recipient: IRDA regional dashboard (synthetic demo). Purpose: aggregate regional planning."
        footer={
          <>
            <Button variant="ghost" onClick={() => setPreview(false)}>Cancel</Button>
            <Button variant="primary" disabled={picked.length === 0} onClick={() => { grantRegional(picked); setPreview(false); }}>I consent — contribute</Button>
          </>
        }
      >
        <fieldset className="space-y-2">
          <legend className="mb-1 text-[13px] font-medium text-ink">Categories to contribute (minimise as needed)</legend>
          {consent.allowedFields.map((f) => (
            <label key={f} className="flex items-center gap-2 text-[13px]">
              <input type="checkbox" checked={picked.includes(f)} onChange={(e) => setPicked(e.target.checked ? [...picked, f] : picked.filter((x) => x !== f))} />
              {FIELD_LABEL[f] ?? f}
            </label>
          ))}
        </fieldset>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-muted">
          <li>No company name, bill, account, exact location, financials or contracts.</li>
          <li>Groups with fewer than {consent.minGroupSize} organisations are suppressed; capacity is rounded.</li>
          <li>Effect on demo aggregate: {before.groupCount} → {after.groupCount} organisations.</li>
        </ul>
      </Dialog>
    </div>
  );
}
