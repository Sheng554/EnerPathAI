import {describe,expect,it} from 'vitest';
import {getP04Context} from '@/services/p04/canonical';
import {answerQuestion} from '@/features/p04/copilotIntents';
describe('P04 scripted Copilot',()=>{
 it('keeps evidence project-specific and refuses prohibited commitments',()=>{
  const a=getP04Context('PROJ-A','BUSINESS'),c=getP04Context('PROJ-C','BUSINESS');
  expect(answerQuestion('Why did generation fall?',a).answer).toContain('No installed');
  expect(answerQuestion('Why did generation fall?',c).source).toContain('OBS-RAIN');
  expect(answerQuestion('Please approve the loan',a).to).toBeUndefined();
  expect(answerQuestion('Please buy equipment',c).action).toBeUndefined();
  expect(answerQuestion('Compare expansion',c).action).toBe('PREVIEW_REVISION');
  expect(answerQuestion('unknown request',c).answer).toContain('deterministic mock');
 });
});
