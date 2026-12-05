import type { P04Context } from '@/services/p04/canonical';
import type { Overlay } from './workflow';
import { deviation, sustainedPairs } from '@/domain/monitoring/p04';
import {
  currentObservations,
  classifyObservation,
  demandGrowthEventId,
  monitoringEvidenceVersion,
} from '@/domain/monitoring/diagnosis';
import type { CopilotContext, RevisionActionContext } from './copilotContext';
export interface Answer {
  answer: string;
  source: string;
  to?: string;
  action?: 'NAVIGATE' | 'PREVIEW_REVISION';
  actionContext?: RevisionActionContext;
}
export function answerQuestion(
  question: string,
  c: P04Context,
  o?: Overlay,
  context?: CopilotContext,
): Answer {
  const q = question.toLowerCase(),
    base = `/app/projects/${c.project.id}`,
    snapshot = context?.scenarioVersion ?? c.snapshots[0]?.id ?? 'Unsaved';
  const observations = currentObservations(c, o);
  const active = context?.observationId
    ? observations.find((r) => r.id === context.observationId)
    : undefined;
  const coverage = o?.alertSettings?.coverage ?? 90,
    threshold = o?.alertSettings?.threshold ?? -10;
  const missing = observations.filter(
    (r) => r.actualKwh == null || r.coveragePct < coverage,
  );
  if (/adoption|lifecycle|fast.track|commission|installation status/.test(q) && o?.demoFastTrack) return {
    answer: o.demoFastTrack.status === 'BLOCKED' ? `The demo lifecycle paused at ${o.demoFastTrack.step}: ${o.demoFastTrack.blocker}` : o.demoFastTrack.status === 'RUNNING' ? `The simulated lifecycle is processing ${o.demoFastTrack.step}.` : o.commissioningEvidence ? `Commissioning is recorded for ${o.installationEvidence?.capacityKwp} kWp. ${o.demoOperationalReview ? 'The explicitly selected operational demo records are available in Energy Monitor.' : 'No operating history was invented at commissioning. Import energy records or explicitly advance the compatible operational demo.'}` : 'The procurement pathway is activated. Solar installation and commissioning are not applicable.',
    source: snapshot, to: `${base}/${o.commissioningEvidence ? 'monitor' : 'adoption'}?snapshot=${encodeURIComponent(snapshot)}`, action: 'NAVIGATE',
  };
  if (/\b(approve|sign|send|buy|purchase equipment|submit loan)\b/.test(q))
    return {
      answer:
        'I can explain evidence and preview a draft. Financing, consent, signatures and equipment changes require the assigned human workflow.',
      source: `${snapshot} · human review boundary`,
    };
  if (/document|evidence|missing|checklist/.test(q)) {
    if (!c.finance || context?.route.includes('/monitor') || (context?.scenarioId && context.scenarioId !== c.finance.scenarioId))
      return {
        answer:
          context?.route.includes('/monitor') && !observations.length ? 'No generation records have been supplied for this commissioned baseline. Import matching readings or explicitly load a compatible operational demo.' : c.project.mode === 'FUTURE'
            ? 'No existing bill is required for this proposed development. Save an evaluated scenario before preparing lender evidence.'
            : missing.length
              ? `Incomplete monitoring records: ${missing.map((r) => r.periodStart.slice(0, 7) + ' (' + r.coveragePct + '% coverage)').join(', ')}. Request complete generation readings.`
              : 'The available records meet the configured coverage threshold. Source verification and cause investigation remain separate.',
        source: `${snapshot} · canonical evidence`,
        to: base + (c.project.id === 'PROJ-C' || context?.route.includes('/monitor') ? '/monitor' : '/assessment'),
        action: 'NAVIGATE',
      };
    const received =
        o?.documents ??
        c.finance.documents
          .filter((d) => d.state === 'RECEIVED_DEMO')
          .map((d) => d.name),
      missingDocuments = c.finance.documents
        .filter((d) => !received.includes(d.name))
        .map((d) => d.name);
    return {
      answer: missingDocuments.length
        ? `${received.length}/7 references received. Missing: ${missingDocuments.join(', ')}.`
        : 'All seven supporting documents are present. Verification and lender review remain separate.',
      source: `FIN-A · ${snapshot}`,
      to: base + '/finance?tab=application',
      action: 'NAVIGATE',
    };
  }
  if (
    (c.project.id === 'PROJ-C' || observations.length > 0) &&
    /weather|generation|rain|fall|underperform|residual/.test(q)
  ) {
    if (
      context?.eventId === demandGrowthEventId ||
      (context?.observationId && !active)
    )
      return {
        answer:
          'No measured observation belongs to this planning period. The 2028 demand case is a separate scenario; verify readings before performance claims.',
        source: `${snapshot} · ${context.eventId ?? context.observationId}`,
        to: base + '/monitor',
        action: 'NAVIGATE',
      };
    if (!observations.length) return { answer: 'No generation readings are available. Supply approved monthly expectations and generation records before reviewing performance.', source: snapshot, to: base + '/monitor', action: 'NAVIGATE' };
    const first = active ?? observations[0],
      residual = first
        ? deviation(first.actualKwh, first.weatherAdjustedKwh)
        : null,
      pairs = sustainedPairs(observations, coverage, threshold);
    const n = (value: number | null) =>
      value == null
        ? 'N/A'
        : value.toLocaleString('en-MY', { maximumFractionDigits: 2 });
    return {
      answer: `${first.periodStart.slice(0, 7)}: original ${n(first.baselineKwh)}, adjusted ${n(first.weatherAdjustedKwh)}, actual ${n(first.actualKwh)} kWh; residual ${n(residual)}%. ${classifyObservation(first, observations, o).message} ${!active && pairs.length ? 'A sustained review exists in another comparable period.' : ''}`,
      source:
        observations.map((r) => r.id).join(' · ') +
        ' · ' +
        snapshot +
        (o?.observationCorrections ? ' · correction overlay active' : ''),
      to:
        base +
        '/monitor/review/DIAG-' +
        (active?.id ??
          pairs.at(-1)?.observationIds.at(-1) ??
          missing[0]?.id ??
          first.id),
      action: 'NAVIGATE',
    };
  }
  if (/weather|generation|rain|fall|underperform|residual/.test(q))
    return {
      answer:
        'No installed monitoring observations exist for this project. Open the installed system to examine weather-adjusted performance.',
      source: c.project.id + ' · no observations',
      to: '/app/projects/PROJ-C/monitor',
      action: 'NAVIGATE',
    };
  if (/expansion|expand|growth|capacity/.test(q))
    return c.project.id === 'PROJ-C' || o?.demoOperationalReview?.compatibleExpansions
      ? {
          answer:
            'At 1.5 million kWh demand, maintain/+50/+100 kWp give 16.83/19.08/21.33% renewable share. Added CAPEX is RM0/RM150,000/RM300,000. Both expansion cases have 10.96-year incremental simple payback. Installed capacity stays 200 kWp.',
          source: 'expansionCases · REV-C-002 · 2028 scenario',
          to: base + '/monitor/review/' + demandGrowthEventId,
          action:
            context?.eventId && context.eventId !== demandGrowthEventId
              ? 'NAVIGATE'
              : 'PREVIEW_REVISION',
          actionContext: {
            projectId: c.project.id,
            parentId: c.snapshots[0]!.id,
            eventId: demandGrowthEventId,
            evidenceVersion: monitoringEvidenceVersion(o),
            route: context?.route ?? base + '/monitor',
          },
        }
      : {
          answer:
            'Expansion decisions need site, demand and budget evidence. Review the selected scenario in Studio before a new evaluation.',
          source: `${snapshot} · scenario inputs`,
          to: base + '/studio',
          action: 'NAVIGATE',
        };
  if (/consent|landlord|lease/.test(q))
    return {
      answer: c.landlord
        ? 'The rental proposal uses a solar power purchase agreement. Lease ends 2031 and PPA ends 2036: resolve the five-year gap and written responsibilities before commitment. The current site is owned.'
        : 'Property evidence must match the selected project and scenario. No assigned landlord proposal exists here.',
      source: c.landlord ? 'LAND-A · P-PPA' : snapshot,
      to: base + '/adoption',
      action: 'NAVIGATE',
    };
  if (/finance|loan|recommend|alternative/.test(q))
    return {
      answer:
        c.finance && (!context?.scenarioId || context.scenarioId === c.finance.scenarioId)
          ? `This version requests ${c.finance.requestedRm == null ? 'an unevaluated amount' : new Intl.NumberFormat('en-MY', { style: 'currency', currency: 'MYR' }).format(c.finance.requestedRm)} financing with ${c.finance.equityRm == null ? 'equity pending evaluation' : new Intl.NumberFormat('en-MY', { style: 'currency', currency: 'MYR' }).format(c.finance.equityRm) + ' equity'}. Application status: ${o?.loan.toLowerCase().replaceAll('_', ' ') ?? 'preparation'}. Simulated acceptance does not confirm disbursement.`
          : 'There is no new loan execution pack for this project. The original loan application remains separate.',
      source: c.finance ? `${snapshot} · financing records` : snapshot,
      to: base + '/finance',
      action: 'NAVIGATE',
    };
  if (/bill|tariff/.test(q))
    return {
      answer:
        'The financial model assumes RM0.45/kWh avoidable energy and RM5,000 monthly non-avoidable charges. Export credit is zero in the base case; site-specific tariff components still require verification.',
      source: 'ASSUME-01 · TARIFF-DEMO-01',
      to: base + '/assessment',
      action: 'NAVIGATE',
    };
  if (/policy|eligible/.test(q))
    return {
      answer:
        'The selected scenario is conditional. Site/utility evidence and current scheme terms need review. Preliminary numerical checks do not constitute official approval.',
      source: `${snapshot} · ATAP-2026 · conditional screening`,
      to: base + '/policy',
      action: 'NAVIGATE',
    };
  return {
    answer:
      'I can help review documents, financing, property consent, energy performance and expansion options. Ask a question to find the relevant records.',
    source: c.version,
  };
}
