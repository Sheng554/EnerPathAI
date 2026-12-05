/**
 * Public landing (FR-001): value proposition, Existing vs Future entry,
 * demo + prototype login. White surfaces, lime primary, dark map hero.
 */
import { ArrowRight, Building2, Factory, FileSearch, LandPlot, Map, PlayCircle, ShieldCheck, Sparkles } from 'lucide-react';
import { ButtonLink } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useT } from '@/i18n';
import { SimulationBanner } from '@/components/evidence/SimulationBanner';

export default function LandingPage() {
  const t = useT();
  return (
    <div className="min-h-full bg-canvas">
      <header className="mx-auto flex max-w-[1200px] items-center gap-3 px-5 py-4">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent text-accent-ink">
          <Sparkles size={18} />
        </span>
        <div className="flex-1">
          <div className="text-[15px] font-semibold text-ink">{t('app.name')}</div>
          <div className="text-xs text-muted">{t('app.tagline')}</div>
        </div>
        <ButtonLink to="/demo" variant="ghost" size="sm">
          Demo launcher
        </ButtonLink>
        <ButtonLink to="/app" variant="dark" size="sm">
          Sign in (prototype)
        </ButtonLink>
      </header>

      <section className="mx-auto grid max-w-[1200px] items-center gap-8 px-5 pb-10 pt-6 lg:grid-cols-[1.05fr_1fr]">
        <div>
          <Badge tone="accent">Johor · Kulai–Sedenak pilot</Badge>
          <h1 className="mt-4 text-[40px] font-semibold leading-[1.08] tracking-tight text-ink sm:text-5xl">
            From land to <span className="rounded-lg bg-accent px-2 text-accent-ink">low carbon</span>, with evidence you can trust.
          </h1>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-muted">
            Map your factory or future plot, upload a TNB bill or answer a few questions, and get an evidence-labelled solar and decarbonisation pathway —
            verified, estimated, assumed and missing data always clearly separated.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <ButtonLink to="/demo" variant="primary" size="lg" icon={<PlayCircle size={18} />}>
              Try the guided demo
            </ButtonLink>
            <ButtonLink to="/app/explore" variant="secondary" size="lg" icon={<Map size={18} />}>
              Explore Johor map
            </ButtonLink>
          </div>
        </div>
        <div className="relative overflow-hidden rounded-[22px] bg-map p-5 shadow-pop">
          <svg viewBox="0 0 520 340" className="w-full" aria-hidden="true">
            <defs>
              <pattern id="lg" width="26" height="26" patternUnits="userSpaceOnUse">
                <path d="M26 0H0V26" fill="none" stroke="#1b2420" />
              </pattern>
            </defs>
            <rect width="520" height="340" fill="url(#lg)" />
            <path d="M0 250 C140 210 260 300 520 240" stroke="#16302a" strokeWidth="14" fill="none" />
            {[...Array(18)].map((_, i) => (
              <rect key={i} x={40 + (i % 6) * 70} y={40 + Math.floor(i / 6) * 60} width={34 + (i % 3) * 8} height={26} fill="#2a332e" />
            ))}
            <rect x="300" y="96" width="70" height="48" fill="#7cf04a" fillOpacity=".35" stroke="#7cf04a" strokeWidth="2" />
            <rect x="110" y="170" width="96" height="70" fill="#f5b544" fillOpacity=".25" stroke="#f5b544" strokeDasharray="6 4" strokeWidth="2" />
            <g transform="translate(372 70)">
              <rect width="130" height="38" rx="8" fill="#0c110f" stroke="#7cf04a" />
              <text x="10" y="16" fill="#eaffdf" fontSize="11" fontWeight="600">
                PROJ-A · Existing
              </text>
              <text x="10" y="30" fill="#a9c79c" fontSize="10">
                synthetic factory
              </text>
            </g>
            <g transform="translate(212 196)">
              <rect width="124" height="38" rx="8" fill="#0c110f" stroke="#f5b544" />
              <text x="10" y="16" fill="#fff1d6" fontSize="11" fontWeight="600">
                PROJ-B · Future
              </text>
              <text x="10" y="30" fill="#d9c39c" fontSize="10">
                simulated plot
              </text>
            </g>
          </svg>
          <div className="absolute bottom-4 left-4 rounded-full bg-surface px-3 py-1.5 text-[11px] text-muted">Schematic illustration · synthetic geometry</div>
        </div>
      </section>

      <section className="mx-auto grid max-w-[1200px] gap-4 px-5 pb-10 md:grid-cols-2">
        {[
          {
            icon: Factory,
            title: t('mode.EXISTING'),
            body: 'You already operate a building. Start from your TNB bill (or answer manually), then compare self-consumption, PPA and GET pathways.',
            to: '/demo',
          },
          {
            icon: LandPlot,
            title: t('mode.FUTURE'),
            body: 'You are planning a new plot or factory. No bill needed — use low / base / high demand cases and design solar-ready from day one.',
            to: '/demo',
          },
        ].map(({ icon: Icon, title, body, to }) => (
          <a key={title} href={to} className="group flex gap-4 rounded-[var(--radius-card)] border border-border bg-surface p-5 shadow-card transition-colors hover:border-accent-strong">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-strong">
              <Icon size={20} />
            </span>
            <span className="flex-1">
              <span className="block text-[15px] font-semibold text-ink">{title}</span>
              <span className="mt-1 block text-[13px] leading-relaxed text-muted">{body}</span>
            </span>
            <ArrowRight size={18} className="mt-1 text-subtle transition-transform group-hover:translate-x-1 group-hover:text-accent-strong" />
          </a>
        ))}
      </section>

      <section className="mx-auto grid max-w-[1200px] gap-4 px-5 pb-10 md:grid-cols-3">
        {[
          { icon: Map, title: 'GIS-first', body: '3D map of buildings and development plots with draw-your-own-site.' },
          { icon: FileSearch, title: 'Evidence-labelled', body: 'Every number shows whether it is verified, estimated, assumed or missing.' },
          { icon: ShieldCheck, title: 'Privacy by design', body: 'Documents are never stored by the prototype; regional views are aggregated.' },
        ].map(({ icon: Icon, title, body }) => (
          <div key={title} className="rounded-[var(--radius-card)] border border-border bg-surface p-5">
            <Icon size={20} className="text-accent-strong" />
            <div className="mt-3 text-sm font-semibold text-ink">{title}</div>
            <p className="mt-1 text-[13px] text-muted">{body}</p>
          </div>
        ))}
      </section>

      <section className="mx-auto max-w-[1200px] px-5 pb-12">
        <SimulationBanner kind="demo">
          {t('demo.banner')} Public companies and parks shown (e.g. i-Park@Indahpura, IBTEC Sedenak) are public references only, not participants.
        </SimulationBanner>
        <div className="mt-4 flex items-center gap-2 text-xs text-subtle">
          <Building2 size={14} /> Built for the IRDA Kulai–Sedenak industrial decarbonisation pilot (prototype).
        </div>
      </section>
    </div>
  );
}
