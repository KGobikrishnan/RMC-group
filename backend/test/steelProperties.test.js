import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { calculateCivilEstimateComplete } from '../src/utils/calculator.js';
import { BLANK_PROJECT_DATA } from '../../frontend/src/data/blankProjectData.js';
import { DEFAULT_RATES } from '../../frontend/src/data/initialData.js';
import { estimatePayloadSchema } from '../src/utils/estimateSchemas.js';

test('fractional footing dimensions preserve steel quantities and BOM totals', () => {
  const dimension = fc.integer({ min: 1, max: 500 }).map((value) => value / 16);
  fc.assert(fc.property(fc.integer({ min: 1, max: 30 }), dimension, dimension, dimension,
    (nos, footingL, footingB, footingD) => {
      const data = structuredClone(BLANK_PROJECT_DATA);
      data.footings = [{ id: 'generated', nos, footingL, footingB, footingD,
        colL: 0.75, colB: 0.75, colD: 5, depth: 5, pccDepth: 0.5 }];
      const result = calculateCivilEstimateComplete(data, DEFAULT_RATES);
      const expected = nos * footingL * footingB * footingD * 0.98;
      assert.ok(Math.abs(result.footingSteelKg - expected) < 1e-8);
      const total = result.bomDetailed.reduce((sum, row) => sum + row.steelKg, 0);
      assert.ok(Math.abs(result.totalSteelKg - total) < 1e-8);
    }), { numRuns: 100, seed: 20261215 });
});

test('API schema rejects invalid rates and retains legacy estimate fields', () => {
  const valid = { title: 'Test', estimateData: { customField: 1.25 }, scheduleRates: { cement: 410 } };
  assert.equal(estimatePayloadSchema.safeParse(valid).success, true);
  for (const bad of [-1, Infinity, NaN, '42']) {
    assert.equal(estimatePayloadSchema.safeParse({ ...valid, scheduleRates: { cement: bad } }).success, false);
  }
});
