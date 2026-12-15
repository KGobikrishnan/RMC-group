import test from 'node:test';
import assert from 'node:assert/strict';
import { MATERIAL_METRICS, summarizePortfolio, getProjectReadiness } from '../../frontend/src/utils/dashboardMetrics.js';

const materials = Object.fromEntries(MATERIAL_METRICS.map(([key], i) => [key, i + 1]));
const project = {
  id: 'one', client_id: 'client', site_address: 'Site', total_builtup_sqft: '600',
  total_cost: '1200000', dashboard_metrics: {
    materials, sectionCosts: { 'Foundation & Substructure Works': 100, 'Painting Work': 20 },
    quantityWarnings: ['Footings steel uses estimate factors. Verify against the approved bar schedule.'],
  },
};

test('portfolio sums saved quantities and BOQ costs without mixing units', () => {
  const result = summarizePortfolio([project, { ...project, id: 'two' }, { id: 'old', total_cost: 10 }]);
  assert.equal(result.totalValue, 2400010);
  assert.equal(result.totalArea, 1200);
  assert.equal(result.covered, 2);
  assert.equal(result.materials.steelKg, 4);
  assert.equal(result.sections[0][1], 200);
  assert.equal(result.sectionCovered, 2);
});

test('readiness distinguishes basic details from incomplete quantity warnings', () => {
  assert.deepEqual(getProjectReadiness(project), []);
  assert.ok(getProjectReadiness({ ...project, dashboard_metrics: { ...project.dashboard_metrics, quantityWarnings: ['Sill beam reinforcement schedule is incomplete.'] } }).includes('Review incomplete quantities'));
  assert.ok(getProjectReadiness({}).includes('Refresh saved calculations'));
});
