import type { P04Identity } from './contracts';
import type { Pathway } from '@/features/p04/adoptionRules';

export interface DemoBusinessRecord extends P04Identity {
  id: string;
  operation: string;
  simulated: true;
  pathway: Pathway;
  actor: string;
  at: string;
  details: Record<string, string | number | boolean | null>;
}
export interface DemoFastTrackRun {
  source: P04Identity;
  id: string;
  status: 'RUNNING' | 'BLOCKED' | 'COMPLETED';
  step: string;
  completed: string[];
  blocker?: string;
  startedAt: string;
  completedAt?: string;
}
export interface DemoOperationalReview {
  source: P04Identity;
  simulated: true;
  scenario: 'COMPATIBLE_CANONICAL_MONITORING';
  advancedTo: string;
  baselineCapacityKwp: number;
  baselineForecastKwh: number;
  compatibleExpansions: boolean;
  observationIds: string[];
}
