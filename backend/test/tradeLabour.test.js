import test from 'node:test';
import assert from 'node:assert/strict';
import { applyTradeLabour } from '../../shared/tradeLabour.js';
import { calculateCivilEstimateComplete } from '../../shared/civilCalculator.js';
import { BLANK_PROJECT_DATA } from '../../frontend/src/data/blankProjectData.js';
import { DEFAULT_RATES } from '../../frontend/src/data/initialData.js';

test('trade contracts use built-up area and individual carpenter piece counts', () => {
  const rows = [
    { category: 'masonry', item: 'Brickwork', qty: 10, materialCost: 100, labourCost: 20, totalCost: 120 },
    { category: 'staircase_tiles', item: 'Tile Work - Flooring', qty: 20, materialCost: 100, labourCost: 30, totalCost: 130 },
    { category: 'joinery_painting', section: 'Painting Work', item: 'Paint', qty: 20, materialCost: 10, labourCost: 10, totalCost: 20 },
    { category: 'mep', item: 'Electrical & Plumbing Works', qty: 100, materialCost: 75, labourCost: 25, totalCost: 100 },
    { category: 'joinery_painting', section: 'Doors & Windows Joinery', item: 'Door', qty: 20, pieceCount: 2, materialCost: 20, labourCost: 10, totalCost: 30 },
    { category: 'joinery_painting', section: 'Doors & Windows Joinery', item: 'Window', qty: 10, pieceCount: 1, materialCost: 20, labourCost: 5, totalCost: 25 },
  ];
  const result = applyTradeLabour(rows, { mason: 2, tiler: 3, painter: 4, electrician: 5, plumber: 6, carpenter: 7 }, 100);
  assert.deepEqual(result.rows.map(r => r.labourCost), [200, 300, 400, 1100, 14, 7]);
  assert.equal(result.rows[4].totalCost, 34);
  assert.equal(rows[0].labourCost, 20);
  assert.equal(applyTradeLabour(rows, { electrician: 5 }, 100).rows[3].labourCost, 512.5);
});

test('itemized project totals include trade rates and BOQ overrides', () => {
  const data = structuredClone(BLANK_PROJECT_DATA);
  data.builtup.floors = [{ id: 'gf', name: 'Ground Floor', length: 20, breadth: 20 }];
  data.plastering.rooms = [{ id: 'r1', name: 'Hall', length: 10, breadth: 10, height: 10 }];
  data.tradeLabourRates = { mason: 100, painter: 12 };
  const estimate = calculateCivilEstimateComplete(data, DEFAULT_RATES);
  const sum = estimate.boqSchedule.reduce((total, row) => total + row.pricing.costAmount, 0);
  assert.ok(Math.abs(sum - estimate.totalDirectCost) < 1e-7);
  assert.equal(estimate.tradeLabourSummary.mason.labourCost, estimate.totalBuiltupArea * 100);
  assert.ok(Math.abs(estimate.grandTotalCost - sum - estimate.contractorMarkup) < 1e-7);
  const first = estimate.boqSchedule[0];
  data.boqRateOverrides = { [first.rateKey]: 25 };
  const overridden = calculateCivilEstimateComplete(data, DEFAULT_RATES);
  assert.equal(overridden.boqSchedule[0].totalCost, first.qty * 25);
  assert.ok(Math.abs(overridden.totalDirectCost - overridden.boqSchedule.reduce((sum, row) => sum + row.pricing.costAmount, 0)) < 1e-7);
});
