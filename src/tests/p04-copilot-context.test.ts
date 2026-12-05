import { describe, expect, it } from 'vitest';
import { getP04Context } from '@/services/p04/canonical';
import { initialOverlay } from '@/features/p04/workflow';
import { answerQuestion } from '@/features/p04/copilotIntents';
import {
  applyCopilotRevision,
  resolveCopilotContext,
} from '@/features/p04/copilotContext';
import { demandGrowthEventId as demand } from '@/domain/monitoring/diagnosis';
import { decideRevision } from '@/domain/monitoring/revisions';
describe('FR-091/092 Copilot contextual and stale actions', () => {
  const c = getP04Context('PROJ-C', 'BUSINESS'),
    base = '/app/projects/PROJ-C';
  it('answers the selected month and uses the same diagnosis thresholds', () => {
    const o = initialOverlay('PROJ-C'),
      ctx = resolveCopilotContext(
        base + '/monitor',
        '?period=OBS-FAULT-2',
        c,
        o,
      );
    const answer = answerQuestion('Why did generation fall?', c, o, ctx);
    expect(answer.answer).toContain('2027-05');
    expect(answer.answer).toContain('17,000');
    expect(answer.answer).toContain('Two consecutive');
    o.alertSettings = { version: 1, threshold: -30, coverage: 90 };
    expect(
      answerQuestion('Why did generation fall?', c, o, ctx).answer,
    ).not.toContain('Two consecutive');
    const missing = resolveCopilotContext(
      base + '/monitor/review/DIAG-OBS-MISSING',
      '',
      c,
      o,
    );
    expect(
      answerQuestion('Why did generation fall?', c, o, missing).answer,
    ).toContain('N/A');
    expect(answerQuestion('Compare expansion', c, o, missing).action).toBe(
      'NAVIGATE',
    );
    const a = getP04Context('PROJ-A', 'BUSINESS');
    const ppa = resolveCopilotContext(
      '/app/projects/PROJ-A/reports',
      '?snapshot=DEMO-P04-P-PPA-r1',
      a,
    );
    expect(ppa.scenarioId).toBe('P-PPA');
    expect(
      answerQuestion('Explain the loan', a, undefined, ppa).answer,
    ).not.toContain('RM480,000');
  });
  it('validates current route/evidence and cannot overwrite a final revision', () => {
    const o = initialOverlay('PROJ-C'),
      ctx = resolveCopilotContext(base + '/monitor/review/' + demand, '', c, o);
    const answer = answerQuestion('Compare expansion', c, o, ctx);
    const action = answer.actionContext!;
    expect(action.eventId).toBe(demand);
    const draft = applyCopilotRevision(
      o,
      c,
      action,
      ctx,
      'BUSINESS',
      'confirmed',
    );
    expect(draft.integrationRequests?.at(-1)).toMatchObject({ status: 'PENDING_EXTERNAL', detail: { kind: 'EXPANSION_REVISION' }, source: { projectId: 'PROJ-C', snapshotId: 'SNAP-C-001' } });
    const declined = decideRevision(
      decideRevision(draft, demand, 'BUSINESS', 'REQUESTED'),
      demand,
      'APPROVER',
      'DECLINED',
    );
    expect(() =>
      applyCopilotRevision(declined, c, action, ctx, 'BUSINESS', 'again'),
    ).toThrow(/overwritten/);
    expect(() =>
      applyCopilotRevision(
        { ...o, alertSettings: { version: 1, threshold: -15, coverage: 90 } },
        c,
        action,
        ctx,
        'BUSINESS',
        'stale',
      ),
    ).toThrow(/changed/);
    expect(() =>
      applyCopilotRevision(
        o,
        c,
        action,
        { ...ctx, route: base + '/monitor' },
        'BUSINESS',
        'wrong route',
      ),
    ).toThrow();
  });
});
