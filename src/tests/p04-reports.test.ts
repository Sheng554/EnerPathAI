import { mockPreferredScenario } from '@/services/p04/mockInputs';
import { describe, expect, it } from 'vitest';
import { makeReport, reportSources } from '@/services/p04/reports';
import { reportHtml } from '@/features/p04/exportDocument';
import { fingerprint } from '@/features/p04/reportHistory';
import {
  useReportHistory,
  historicalReport,
} from '@/features/p04/reportHistory';
import { useJourneys, emptyProposalTerms } from '@/services/p04/journeys';
import { useSession } from '@/stores/session';
describe('P04 exact-version exports TC-13/23/24', () => {
  it('retains exact allowlisted finance content at export', () => {
    const original = makeReport('PROJ-A', 'SNAP-A-001', 'FINANCE', 'BUSINESS');
    useReportHistory.getState().record(original, 'json');
    const history = useReportHistory.getState().records[0];
    const later = makeReport('PROJ-A', 'SNAP-A-001', 'FINANCE', 'BUSINESS', {
      documents: [],
      loan: 'DECLINED_DEMO',
    });
    expect(later.fields['Demo application state']).toBe('DECLINED_DEMO');
    const rebuilt = makeReport(
      'PROJ-A',
      'SNAP-A-001',
      'FINANCE',
      'BUSINESS',
      history.workflowAtExport,
    );
    expect(fingerprint(rebuilt)).toBe(history.fingerprint);
    expect(historicalReport(history, 'BUSINESS')).toEqual(original);
  });
  it('matches saved finance values and refuses mismatched snapshots', () => {
    const dto = makeReport('PROJ-A', 'SNAP-A-001', 'BRIEF', 'BUSINESS');
    expect(dto.fields['Monthly debt (MYR)']).toBeCloseTo(5091.14, 2);
    expect(dto.sourceId).toBe('SNAP-A-001');
    expect(() =>
      makeReport('PROJ-A', 'SNAP-C-001', 'BRIEF', 'BUSINESS'),
    ).toThrow();
    const first = fingerprint(dto);
    dto.fields['Monthly debt (MYR)'] = 1;
    expect(
      fingerprint(makeReport('PROJ-A', 'SNAP-A-001', 'BRIEF', 'BUSINESS')),
    ).toBe(first);
  });
  it('exports only allowed landlord fields and escapes untrusted text', () => {
    expect(() =>
      makeReport('PROJ-A', 'SNAP-A-001', 'LANDLORD', 'BUSINESS'),
    ).toThrow();
    mockPreferredScenario('PROJ-A', 'P-PPA');
    const source = reportSources('PROJ-A', 'BUSINESS').find(
      (s) => s.scenarioId === 'P-PPA',
    )!;
    useSession.setState({ role: 'BUSINESS' });
    useJourneys.setState({ proposals: [] });
    useJourneys
      .getState()
      .createProposal(emptyProposalTerms, 'synthetic proposed terms');
    const dto = makeReport('PROJ-A', source.id, 'LANDLORD', 'BUSINESS');
    expect(JSON.stringify(dto)).not.toMatch(
      /annualCashflows|cashflows|availableCash|bank statements|611626|5091/,
    );
    dto.purpose = '<script>alert(1)</script>';
    const html = reportHtml(dto);
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });
  it('binds actual RFQs/proposals and preserves correction reports after workflow changes', () => {
    useSession.setState({ role: 'BUSINESS' });
    useJourneys.setState({ rfqs: [], proposals: [], quotations: [] });
    const j = useJourneys.getState();
    mockPreferredScenario('PROJ-A', 'P-PPA');
    const p = j.createProposal(emptyProposalTerms, 'demo proposal');
    mockPreferredScenario();
    const r = j.createRfq(
      'PROJ-A',
      'SNAP-A-001',
      'QUOTE-A',
      '2026-12-31',
      'requested warranty',
      'scope',
    );
    expect(
      makeReport('PROJ-A', 'SNAP-A-001', 'RFQ', 'BUSINESS').workflowRecordId,
    ).toBe(r.id);
    const landlord = makeReport(
      'PROJ-A',
      'DEMO-P04-P-PPA-r1',
      'LANDLORD',
      'BUSINESS',
    );
    expect(landlord.fields['Layout evidence']).toBe(p.terms.layoutEvidence);
    useReportHistory.getState().record(landlord, 'html');
    const captured = useReportHistory.getState().records[0];
    mockPreferredScenario('PROJ-A', 'P-PPA');
    j.submitProposal(p.id, 'submitted');
    expect(historicalReport(captured, 'BUSINESS')).toEqual(landlord);
    const corrected = makeReport(
      'PROJ-C',
      'SNAP-C-001',
      'MONITOR',
      'BUSINESS',
      {
        observationCorrections: {
          '2027-03': {
            generationKwh: 19000,
            coveragePct: 100,
            source: 'DEMO_INVERTER',
            at: '2026-12-05',
            reason: 'demo correction',
          },
        },
      },
      { observationMode: 'CORRECTED' },
    );
    useReportHistory.getState().record(corrected, 'json');
    const old = useReportHistory.getState().records[0];
    expect(corrected.observations![0].actual).toBe(19000);
    expect(
      makeReport('PROJ-C', 'SNAP-C-001', 'MONITOR', 'BUSINESS').observations![0]
        .actual,
    ).toBe(20000);
    corrected.observations![0].actual = 1;
    expect(historicalReport(old, 'BUSINESS').observations![0].actual).toBe(
      19000,
    );
    const html = reportHtml(historicalReport(old, 'BUSINESS'));
    expect(html).toContain('19000');
    expect(html).toContain('@page');
    const esg = makeReport('PROJ-A', 'SNAP-A-001', 'ESG', 'BUSINESS');
    expect(
      esg.fields['Estimated location-based avoided emissions (tCO2e/year)'],
    ).toBe(169.83);
    expect(esg.fields['Gap to renewable target (percentage points)']).toBe(
      20.875,
    );
  });
  it('keeps future no-bill and monitoring null records explicit', () => {
    const future = reportSources('PROJ-B', 'BUSINESS')[0];
    expect(
      makeReport('PROJ-B', future.id, 'TECHNICAL', 'BUSINESS').scenarioId,
    ).toBe('P-FUTURE');
    const dto = makeReport('PROJ-C', 'SNAP-C-001', 'MONITOR', 'BUSINESS');
    expect(dto.observations?.at(-1)?.actual).toBeNull();
    expect(() =>
      makeReport('PROJ-A', 'SNAP-A-001', 'BRIEF', 'REGIONAL'),
    ).toThrow();
  });
});
