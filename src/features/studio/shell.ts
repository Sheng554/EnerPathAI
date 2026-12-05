/** Visual-shell constants for factory-a-v2 (see src/assets/models/manifest.json). */
import manifest from '@/assets/models/manifest.json';
import type { Rect } from './layout';

const entry = manifest.models.find((m) => m.id === 'factory-a-v2')!;

export const FACTORY_A_SHELL = {
  url: entry.file,
  geometryRef: entry.geometryRef,
  /** Mesh roof was removed above this height; the procedural roof deck starts here. */
  cutHeightM: entry.calibration.meshCutHeightM,
  annexRect: entry.calibration.annexRectXZ as unknown as Rect,
  modelTask: entry.provenance.modelTask,
} as const;

/** Parapet above the roof deck (m). */
export const PARAPET_H = 0.6;
export const PARAPET_T = 0.25;
