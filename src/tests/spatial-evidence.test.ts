import { describe, expect, it } from 'vitest';
import { getFixture } from '@/fixtures/loader';
import { generatePanelGrid, validatePanelLayout, type PanelLayoutGeometry } from '@/domain/geometry/layout';
import { evaluateSpatialEvidence, type SpatialEvidenceLayer } from '@/domain/geometry/spatialEvidence';

const geometry = getFixture().geometry as PanelLayoutGeometry;
const validLayout = validatePanelLayout(geometry, generatePanelGrid(geometry, 400));

describe('spatial evidence states (FR-034)', () => {
  it('keeps unavailable land-use and hazard layers unknown, never safe', () => {
    const layers: SpatialEvidenceLayer[] = [
      { id: 'PBT-ZONING', kind: 'LAND_USE', dataState: 'UNKNOWN', quality: 'MISSING', sourceLabel: 'No zoning layer supplied', evidenceIds: [] },
      { id: 'FLOOD', kind: 'FLOOD', dataState: 'UNKNOWN', quality: 'MISSING', sourceLabel: 'No flood layer supplied', evidenceIds: [] },
    ];
    const result = evaluateSpatialEvidence(validLayout, layers);

    expect(result.status).toBe('UNKNOWN');
    expect(result.layers.every((layer) => layer.status === 'UNKNOWN')).toBe(true);
    expect(result.layers.every((layer) => layer.commitmentEffect === 'REVIEW')).toBe(true);
  });

  it('labels assumed shadow conflicts as review-only rather than confirmed site conflicts', () => {
    const result = evaluateSpatialEvidence(validLayout, [{
      id: 'SHADOW-PROPOSED', kind: 'SHADOW', dataState: 'CONFLICT', quality: 'ASSUMED',
      sourceLabel: 'Canonical 0.95 yield multiplier; no ray tracing', evidenceIds: ['E-DEMO'],
    }]);

    expect(result.status).toBe('REVIEW');
    expect(result.layers[0].status).toBe('REVIEW');
    expect(result.layers[0].commitmentEffect).toBe('REVIEW');
    expect(result.layers[0].basis).toBe('ASSUMED');
  });

  it('surfaces verified conflicts and records the contributing evidence', () => {
    const result = evaluateSpatialEvidence(validLayout, [{
      id: 'VERIFIED-ACCESS', kind: 'BUILDING', dataState: 'CONFLICT', quality: 'VERIFIED',
      sourceLabel: 'Surveyed access easement', evidenceIds: ['E-SURVEY-01'],
    }]);

    expect(result.status).toBe('CONFLICT');
    expect(result.layers[0].commitmentEffect).toBe('BLOCK');
    expect(result.layers[0].evidenceIds).toEqual(['E-SURVEY-01']);
  });

  it('only reports no conflict in supplied layers when all are verified clear', () => {
    const result = evaluateSpatialEvidence(validLayout, [{
      id: 'SURVEYED-ROOF', kind: 'LAND_USE', dataState: 'NO_CONFLICT', quality: 'VERIFIED',
      sourceLabel: 'Verified survey', evidenceIds: ['E-SURVEY-02'],
    }]);

    expect(result.status).toBe('NO_CONFLICT_REPORTED');
    expect(result.layers[0].status).toBe('NO_CONFLICT_REPORTED');
    expect(result.limitations[0]).toContain('supplied verified layers');
  });
});
