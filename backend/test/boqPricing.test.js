import test from 'node:test';
import assert from 'node:assert/strict';
import { priceBoqRow } from '../../shared/boqPricing.js';
import { calculateCivilEstimateComplete } from '../../shared/civilCalculator.js';
import { BLANK_PROJECT_DATA } from '../../frontend/src/data/blankProjectData.js';
import { DEFAULT_RATES } from '../../frontend/src/data/initialData.js';

test('markup produces the displayed rate and quantity amount', () => {
  for (const [pct, rate, amount] of [[5, 105, 315], [8, 108, 324], [10, 110, 330], [12, 112, 336]]) {
    assert.deepEqual(priceBoqRow({ qty: 3, totalCost: 300 }, pct), { cost: 100, costAmount: 300, rate, amount });
  }
  assert.equal(priceBoqRow({ qty: 2.5, totalCost: 0, unitRateOverride: 135 }, 12).amount, 378);
});

test('project total sums marked-up BOQ amounts', () => {
  const data = structuredClone(BLANK_PROJECT_DATA);
  data.builtup.floors = [{ id: 'gf', name: 'Ground Floor', length: 20, breadth: 20 }];
  const estimate = calculateCivilEstimateComplete(data, { ...DEFAULT_RATES, contractorMarginPct: 8 });
  const sum = estimate.boqSchedule.reduce((total, row) => total + row.pricing.amount, 0);
  assert.ok(Math.abs(estimate.grandTotalCost - sum) < 1e-7);
  assert.ok(Math.abs(estimate.totalDirectCost + estimate.contractorMarkup - sum) < 1e-7);
});
