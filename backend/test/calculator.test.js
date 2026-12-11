import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateCivilEstimateComplete as calculateFrontend } from '../../frontend/src/utils/calculator.js';
import { calculateCivilEstimateComplete as calculateBackend } from '../src/utils/calculator.js';
import { BLANK_PROJECT_DATA } from '../../frontend/src/data/blankProjectData.js';
import { DEFAULT_RATES } from '../../frontend/src/data/initialData.js';
import { getPagination, paginationMeta } from '../src/utils/pagination.js';
import { requireAdmin } from '../src/middleware/authMiddleware.js';

function makeOpeningData() {
  const data = structuredClone(BLANK_PROJECT_DATA);
  const setCount = (id, nos) => {
    data.brickwork.openings.find((opening) => opening.id === id).nos = nos;
  };
  setCount('op1', 1);
  setCount('op2', 2);
  setCount('op3', 1);
  setCount('op4', 2);
  setCount('op6', 1);
  return data;
}

test('joinery rows recalculate from the opening schedule', () => {
  const estimate = calculateFrontend(makeOpeningData(), DEFAULT_RATES);
  assert.deepEqual(
    estimate.itemizedJoinery.map(({ area, nos }) => ({ area, nos })),
    [
      { area: 22.75, nos: 1 },
      { area: 42, nos: 2 },
      { area: 0, nos: 0 },
      { area: 17.5, nos: 1 },
      { area: 27, nos: 3 },
    ],
  );
});

test('manual joinery values override links and both calculators stay in sync', () => {
  const data = makeOpeningData();
  data.joinery.items[0] = { ...data.joinery.items[0], isManual: true, length: 4, height: 7, nos: 2 };
  const frontendEstimate = calculateFrontend(data, DEFAULT_RATES);
  const backendEstimate = calculateBackend(data, DEFAULT_RATES);
  assert.equal(frontendEstimate.itemizedJoinery[0].area, 56);
  assert.deepEqual(frontendEstimate, backendEstimate);
});

test('built-up area sums every floor from its dimensions', () => {
  const data = structuredClone(BLANK_PROJECT_DATA);
  data.builtup.floors = [
    { id: 'gf', name: 'Ground Floor', length: 28, breadth: 36.75 },
    { id: 'ff', name: 'First Floor', length: 20, breadth: 30 },
    { id: 'sf', name: 'Second Floor', length: 10, breadth: 20 },
  ];
  const estimate = calculateFrontend(data, DEFAULT_RATES);
  assert.equal(estimate.totalBuiltupArea, 28 * 36.75 + 20 * 30 + 10 * 20);
  assert.equal(estimate.gfArea, 28 * 36.75);
});

test('pagination validates input, caps page size, and reports totals', () => {
  assert.deepEqual(getPagination({ query: { page: '2', limit: '1000' } }), {
    page: 2,
    limit: 250,
    offset: 250,
  });
  assert.equal(getPagination({ query: { page: '0', limit: '10' } }).error, 'page and limit must be positive whole numbers.');
  assert.deepEqual(paginationMeta(2, 250, 501), { page: 2, limit: 250, total: 501, totalPages: 3 });
});

test('destructive actions require an administrator role', () => {
  let nextCalled = false;
  const next = () => { nextCalled = true; };
  const response = {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };

  requireAdmin({ user: { role: 'estimator' } }, response, next);
  assert.equal(response.statusCode, 403);
  assert.equal(nextCalled, false);

  requireAdmin({ user: { role: 'admin' } }, response, next);
  assert.equal(nextCalled, true);
});
