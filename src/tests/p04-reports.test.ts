import { describe, expect, it } from 'vitest';
import { makeReport, reportSources } from '@/services/p04/reports';
import { reportHtml } from '@/features/p04/exportDocument';
import { fingerprint } from '@/features/p04/reportHistory';
import {useReportHistory} from '@/features/p04/reportHistory';
describe('P04 exact-version exports TC-13/23/24', () => {
  it('retains the finance workflow state at export without persisting report bytes',()=>{
    const original=makeReport('PROJ-A','SNAP-A-001','FINANCE','BUSINESS');
    useReportHistory.getState().record(original,'json');
    const history=useReportHistory.getState().records[0];
    const later=makeReport('PROJ-A','SNAP-A-001','FINANCE','BUSINESS',{documents:[],loan:'DECLINED_DEMO'});
    expect(later.fields['Demo application state']).toBe('DECLINED_DEMO');
    const rebuilt=makeReport('PROJ-A','SNAP-A-001','FINANCE','BUSINESS',history.workflowAtExport);
    expect(fingerprint(rebuilt)).toBe(history.fingerprint);
    expect(JSON.stringify(history)).not.toContain('cashflows');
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
    const source = reportSources('PROJ-A', 'BUSINESS').find(
      (s) => s.scenarioId === 'P-PPA',
    )!;
    const dto = makeReport('PROJ-A', source.id, 'LANDLORD', 'BUSINESS');
    expect(JSON.stringify(dto)).not.toMatch(
      /annualCashflows|cashflows|availableCash|bank statements|611626|5091/,
    );
    dto.purpose = '<script>alert(1)</script>';
    const html = reportHtml(dto);
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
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
