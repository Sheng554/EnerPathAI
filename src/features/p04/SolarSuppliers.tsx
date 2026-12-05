import { useState } from 'react';
import {
  ArrowDown, ArrowRight, ArrowUpRight, Check, ClipboardCheck, Factory, MapPin, Search, Sun,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { useJourneys } from '@/services/p04/journeys';
import { matchSuppliers, publicSupplier } from '@/services/p04/suppliers';
import { type Workspace, num } from './ui';
import { supplierPlan } from './supplierPlan';

export function SolarSuppliers({ w }: { w: Workspace }) {
  const plan = supplierPlan(w);
  const shortlist = useJourneys((s) => s.supplierShortlists[plan.key]);
  const save = useJourneys((s) => s.saveSupplierShortlist);
  const [query, setQuery] = useState('');
  const [shortlistOnly, setShortlistOnly] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const selected = shortlist ?? [];
  const matches = matchSuppliers(plan);
  const topMatch = matches[0];
  const suggestedId = plan.saved && (topMatch?.close || topMatch?.sedenakEvidence)
    ? topMatch.supplier.id
    : undefined;
  const filtered = matches.filter(({ supplier }) => {
    const search = query.trim().toLowerCase();
    return (!shortlistOnly || selected.includes(supplier.id))
      && (!search || (supplier.name + ' ' + supplier.area).toLowerCase().includes(search));
  });
  const visible = expanded || shortlistOnly || query.trim() ? filtered : filtered.slice(0, 4);

  if (plan.nonSolar || plan.installed) {
    return <Card id="solar-suppliers" className="scroll-mt-4">
      <CardHeader title="Solar suppliers" />
      <CardBody className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">{plan.installed ? 'This installation is tracked in Energy Monitor.' : 'This pathway uses a procurement workflow without a rooftop installation.'}</p>
        <ButtonLink size="sm" to={w.base + (plan.installed ? '/monitor' : '/adoption')}>{plan.installed ? 'Energy Monitor' : 'Open Adoption'}</ButtonLink>
      </CardBody>
    </Card>;
  }

  return (
    <section id="solar-suppliers" aria-labelledby="solar-supplier-title" className="scroll-mt-5 space-y-4">
      <div className="overflow-hidden rounded-xl border border-border bg-surface">
        <div className="grid gap-5 bg-accent-soft/50 px-5 py-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center sm:px-6">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-border bg-surface text-accent-strong"><Sun size={21} aria-hidden="true" /></span>
            <div>
              <h2 id="solar-supplier-title" className="text-xl font-semibold tracking-tight text-ink">Solar suppliers</h2>
              <p className="mt-1 max-w-xl text-sm text-muted">Shortlist suppliers for this solar plan, then prepare their quotation requests in Adoption.</p>
            </div>
          </div>
          <dl className="flex flex-wrap gap-x-6 gap-y-3 rounded-lg border border-border bg-surface px-4 py-3 text-sm">
            <div><dt className="text-xs text-muted">Site</dt><dd className="font-semibold text-ink">{plan.future ? 'Sedenak' : 'Kulai'}</dd></div>
            <div><dt className="text-xs text-muted">Design capacity</dt><dd className="font-semibold text-ink">{plan.capacity == null ? 'Pending assessment' : num(plan.capacity, 2) + ' kWp'}</dd></div>
            <div><dt className="text-xs text-muted">Delivery model</dt><dd className="font-semibold text-ink">{plan.route === 'ppa' ? 'Solar PPA' : 'Supplier installation'}</dd></div>
            <div><dt className="text-xs text-muted">Plan version</dt><dd className="font-semibold text-ink">{plan.saved ? plan.version : 'Planning reference'}</dd></div>
          </dl>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-6">
          <p className="text-xs text-muted">Public company and project references · Pricing and site acceptance require confirmation.</p>
          <a href="#quotation-comparison" className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent-strong underline-offset-4 hover:underline">Compare quotations <ArrowDown size={15} aria-hidden="true" /></a>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-0 flex-1 sm:max-w-sm">
          <span className="sr-only">Search solar suppliers</span>
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-3 text-muted" />
          <input type="search" placeholder="Search company or area" value={query} onChange={(e) => setQuery(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface pl-9 pr-3 text-sm" />
        </label>
        <Button size="sm" aria-pressed={shortlistOnly} variant={shortlistOnly ? 'primary' : 'secondary'} onClick={() => setShortlistOnly(!shortlistOnly)}>Shortlisted ({selected.length})</Button>
      </div>
      {visible.length ? <div className="grid gap-3 md:grid-cols-2">
        {visible.map(({ supplier, closest, close, sedenakEvidence }) => {
          const checked = selected.includes(supplier.id);
          const suggested = supplier.id === suggestedId;
          return <Card key={supplier.id} className={'flex h-full flex-col ' + (suggested ? 'border-accent-strong ring-1 ring-accent-strong/35' : '')}>
            <CardBody className="flex h-full flex-col gap-3">
              <div className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-sunken text-accent-strong"><Factory size={17} aria-hidden="true" /></span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold text-ink">{supplier.name}</h3>
                  <p className="mt-1 flex items-start gap-1.5 text-xs leading-5 text-muted"><MapPin size={13} className="mt-0.5 shrink-0" aria-hidden="true" />{supplier.area}</p>
                  {suggested && <Badge tone="accent" className="mt-2">Suggested for this plan</Badge>}
                </div>
                {supplier.registrationEvidence.length > 0 && <Badge tone="neutral" className="shrink-0">SEDA listed</Badge>}
              </div>
              <div className="space-y-1 rounded-lg bg-surface-sunken px-3 py-2 text-xs leading-5 text-muted">
                <p className="font-medium text-ink">{sedenakEvidence ? 'Sedenak project reference' : close ? 'Comparable project size' : plan.route === 'ppa' ? 'Publicly listed PPA service' : 'Commercial solar installation'}</p>
                <p>{closest == null ? 'Confirm a local reference for this system size.' : num(closest, 2) + ' kWp public Johor reference · confirm capacity and availability.'}</p>
              </div>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
                <a href={supplier.serviceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-strong underline-offset-4 hover:underline">View public source <ArrowUpRight size={13} aria-hidden="true" /></a>
                {plan.canEdit && <Button size="sm" aria-pressed={checked} aria-label={(checked ? 'Remove ' : 'Shortlist ') + supplier.name} onClick={() => save(plan.key, supplier.id)} icon={checked ? <Check size={14} aria-hidden="true" /> : undefined}>
                  {checked ? 'Shortlisted' : 'Shortlist'}
                </Button>}
              </div>
            </CardBody>
          </Card>;
        })}
      </div> : <p className="rounded-lg border border-border bg-surface p-5 text-sm text-muted">{shortlistOnly && !selected.length ? 'Your shortlist is empty. Select Shortlisted again to browse suppliers.' : 'No suppliers match this search.'}</p>}
      {!shortlistOnly && !query.trim() && matches.length > 4 && <Button size="sm" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? 'Show fewer suppliers' : 'Show all ' + matches.length + ' suppliers'}</Button>}
      {selected.length > 0 && <Card className="border-accent-strong/40">
        <CardBody className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2.5"><ClipboardCheck size={18} className="mt-0.5 shrink-0 text-accent-strong" aria-hidden="true" /><div>
            <p className="text-sm font-semibold text-ink" role="status">{selected.length} supplier{selected.length === 1 ? '' : 's'} shortlisted</p>
            <p className="mt-1 text-xs leading-5 text-muted">{selected.map((id) => publicSupplier(id)?.name).filter(Boolean).join(' · ')}</p>
          </div></div>
          <ButtonLink variant="primary" size="sm" to={w.base + '/adoption?step=solar-rfq'} icon={<ArrowRight size={15} aria-hidden="true" />}>Continue to Adoption</ButtonLink>
        </CardBody>
      </Card>}
    </section>
  );
}
