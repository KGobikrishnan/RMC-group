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
  setCount('op_win_4x4', 2);
  setCount('op6', 1);
  return data;
}

test('joinery rows recalculate from the opening schedule', () => {
  const estimate = calculateFrontend(makeOpeningData(), DEFAULT_RATES);
  assert.deepEqual(
    estimate.itemizedJoinery.map(({ area, nos }) => ({ area, nos })),
    [
      { area: 28, nos: 1 },
      { area: 42, nos: 2 },
      { area: 0, nos: 0 },
      { area: 17.5, nos: 1 },
      { area: 35, nos: 3 },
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

test('client-entered surface dimensions and faces drive outer plaster area', () => {
  const data = structuredClone(BLANK_PROJECT_DATA);
  data.builtup.floors = [
    { id: 'gf', name: 'Ground Floor', length: 10, breadth: 12 },
    { id: 'ff', name: 'First Floor', length: 20, breadth: 30 },
  ];
  data.plastering.outerSurfaces = [
    { id: 'o1', name: 'Outer', length: 13, height: 8, multiplier: 3, openings: {} },
  ];
  data.brickwork.openings[0] = {
    ...data.brickwork.openings[0], nos: 2, width: 4, thickness: 0.75, height: 7, deductionCft: 0,
  };
  data.others.isElectricalManual = false;
  data.others.isSurkhiManual = false;
  data.roofSlab.slabArea = 999;
  data.roofSlab.isSlabManual = true;
  data.painting = {
    innerWallArea: 11,
    outerWallArea: 22,
    ceilingArea: 33,
    isInnerManual: true,
    isOuterManual: true,
    isCeilingManual: true,
  };
  data.plastering.rooms = [
    { id: 'kitchen', name: 'Kitchen', length: 10, breadth: 10, height: 10 },
  ];

  const estimate = calculateFrontend(data, DEFAULT_RATES);
  assert.equal(estimate.totalOuterPlasteringSqft,
    13 * 8 * 3 - estimate.innerPlasterDeductionsSqft / 2);
  assert.equal(estimate.totalDeductionsVolumeCft, 2 * 4 * 0.75 * 7);
  assert.equal(estimate.netInnerPlasteringSqft,
    estimate.totalInnerWallGrossSqft - estimate.innerPlasterDeductionsSqft / 2);
  assert.equal(estimate.electricalSqft, 10 * 12);
  assert.equal(estimate.terraceSurkhiSqft, 10 * 12 - (2 * (10 + 12)) * 0.75);
  assert.equal(estimate.tileCountertopSqft, 10 * 10 * 1.5);
  assert.equal(estimate.paintInnerSqft, estimate.netInnerPlasteringSqft);
  assert.equal(estimate.paintOuterSqft, 22);
  assert.equal(estimate.paintCeilingSqft, 33);
  assert.equal(estimate.totalPaintingCost,
    estimate.netInnerPlasteringSqft * DEFAULT_RATES.rateInnerWallPainting
    + 22 * DEFAULT_RATES.rateOuterWallPainting
    + 33 * DEFAULT_RATES.rateCeilingPainting);
  assert.deepEqual(estimate, calculateBackend(data, DEFAULT_RATES));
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
