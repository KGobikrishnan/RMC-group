import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateCivilEstimateComplete as calculateFrontend } from '../../frontend/src/utils/calculator.js';
import { calculateCivilEstimateComplete as calculateBackend } from '../src/utils/calculator.js';
import { BLANK_PROJECT_DATA } from '../../frontend/src/data/blankProjectData.js';
import { DEFAULT_RATES } from '../../frontend/src/data/initialData.js';
import { DEFAULT_MATERIALS_CATALOG } from '../../frontend/src/data/materialsData.js';
import { getPagination, paginationMeta } from '../src/utils/pagination.js';
import { requireAdmin } from '../src/middleware/authMiddleware.js';

test('paran slab faces affect area only, with concrete volume based on dimensions', () => {
  const data = structuredClone(BLANK_PROJECT_DATA);
  data.sillAndLintel = { ...data.sillLintel, slabs: [{ id: 'p1', kind: 'paran', name: 'Paran Slab', length: 6.5, breadth: 4, depth: 0.33, faces: 2 }] };
  const estimate = calculateFrontend(data, DEFAULT_RATES);
  assert.equal(estimate.itemizedSlabs[0].areaSqft, 52);
  assert.ok(Math.abs(estimate.totalLoftsVolumeCft - 8.58) < 1e-9);
});

test('paran slab face area automatically contributes to ceiling plaster and BOQ', () => {
  const data = structuredClone(BLANK_PROJECT_DATA);
  data.sillAndLintel = { ...data.sillLintel, slabs: [] };
  const base = calculateFrontend(data, DEFAULT_RATES);
  data.sillAndLintel.slabs = [{ id: 'p1', kind: 'paran', name: 'Paran Slab', length: 6.5, breadth: 4, depth: 0.33, faces: 2 }];
  const updated = calculateFrontend(data, DEFAULT_RATES);
  assert.equal(updated.paranCeilingAreaSqft, 52);
  assert.equal(updated.totalCeilingSqft - base.totalCeilingSqft, 52);
  const ceilingRow = updated.boqSchedule.find(row => row.sno === 14);
  assert.equal(ceilingRow.qty, Math.round(updated.totalCeilingSqft * 10) / 10);
  data.sillAndLintel.slabs[0].faces = 1;
  assert.equal(calculateFrontend(data, DEFAULT_RATES).totalCeilingSqft - base.totalCeilingSqft, 26);
});

test('parapet dimensions contribute to net brickwork and its BOQ quantity', () => {
  const data = structuredClone(BLANK_PROJECT_DATA);
  data.brickwork.walls = [{ id: 'w', length: 20, breadth: 0.75, height: 10 }];
  data.brickwork.openings = [];
  data.brickwork.parapet = { isLengthManual: true, length: 108, breadth: 0.375, height: 3 };
  const estimate = calculateFrontend(data, DEFAULT_RATES);
  assert.equal(estimate.parapetVolumeCft, 121.5);
  assert.equal(estimate.netBrickworkCft, 271.5);
  assert.equal(estimate.boqSchedule.find((row) => row.sno === 13).qty, 271.5);
  assert.equal(estimate.chamberBricksNos, 271.5 * 12);
  assert.deepEqual(estimate, calculateBackend(data, DEFAULT_RATES));
});

test('BOQ rate overrides update amounts and project totals without changing material quantities', () => {
  const data = structuredClone(BLANK_PROJECT_DATA);
  data.footings.items = [{ id: 'f1', count: 2, length: 4, breadth: 4, depth: 1 }];
  const base = calculateFrontend(data, DEFAULT_RATES);
  const row = base.boqSchedule[0];
  const updated = calculateFrontend({ ...data, boqRateOverrides: { [row.rateKey]: 123 } }, DEFAULT_RATES);
  const changed = updated.boqSchedule[0];
  const delta = changed.qty * 123 - row.totalCost;
  assert.equal(changed.totalCost, changed.qty * 123);
  assert.equal(changed.unitRateOverride, 123);
  assert.ok(Math.abs(updated.totalDirectCost - base.totalDirectCost - delta) < 1e-7);
  assert.ok(Math.abs(updated.grandTotalCost - base.grandTotalCost - delta * (1 + DEFAULT_RATES.contractorMarginPct / 100)) < 1e-7);
  assert.equal(updated.totalCementBags, base.totalCementBags);
  assert.deepEqual(updated, calculateBackend({ ...data, boqRateOverrides: { [row.rateKey]: 123 } }, DEFAULT_RATES));
});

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

test('BOM mortar selections recalculate cement and sand in both calculators', () => {
  const data = structuredClone(BLANK_PROJECT_DATA);
  data.builtup.floors = [{ id: 'gf', name: 'Ground Floor', length: 10, breadth: 10 }];
  data.basement = { ...data.basement, flyashLength: 40, isFlyashLengthManual: true, flyashBreadth: 0.75, flyashDepth: 1.25, height: 3 };
  data.brickwork.walls = [{ id: 'wall', length: 20, breadth: 0.75, height: 10 }];
  data.plastering.rooms = [{ id: 'room', name: 'Kitchen', length: 10, breadth: 10, height: 10 }];
  const mixId = 'mortar_ceiling_1_3';
  data.materialSelections = {
    basementMortarMixId: mixId, basementPlasterMixId: mixId,
    brickworkMortarMixId: mixId, wallPlasterMixId: mixId,
    ceilingPlasterMixId: mixId, tileMortarMixId: mixId,
  };
  const estimate = calculateFrontend(data, DEFAULT_RATES, DEFAULT_MATERIALS_CATALOG);
  assert.deepEqual(estimate, calculateBackend(data, DEFAULT_RATES, DEFAULT_MATERIALS_CATALOG));
  const mix = DEFAULT_MATERIALS_CATALOG.find((item) => item.id === mixId);
  const standardMortarFraction = 1 - 12 * 9 * 4.25 * 3 / 1728;
  for (const [sno, thickness] of [[5, standardMortarFraction], [6, 0.05], [10, standardMortarFraction], [11, 0.0625], [12, 0.05], [17, 0.21]]) {
    const row = estimate.bomDetailed.find((item) => item.sno === sno);
    assert.ok(row.qty > 0);
    const volumeM3 = row.qty * thickness / 35.314;
    const expectedCement = sno === 12 ? row.qty * 0.015 : volumeM3 * mix.cementBagsPerM3;
    assert.ok(Math.abs(row.cementBags - expectedCement) < 1e-8);
    assert.ok(Math.abs((row.msandCft + row.psandCft) - volumeM3 * mix.sandCftPerM3) < 1e-8);
  }
});

test('standard basement flyash cement uses the project factor of 0.064 bags per CFT', () => {
  const data = structuredClone(BLANK_PROJECT_DATA);
  data.basement = { ...data.basement, isFlyashLengthManual: true, flyashLength: 137.81, flyashBreadth: 1, flyashDepth: 1 };
  data.materialSelections = { basementBrickId: 'brick_flyash', basementMortarMixId: 'mortar_brick_1_6' };
  const estimate = calculateFrontend(data, DEFAULT_RATES, DEFAULT_MATERIALS_CATALOG);
  const row = estimate.bomDetailed.find(item => item.sno === 5);
  assert.ok(Math.abs(row.cementBags - 137.81 * 0.064) < 1e-9);
  assert.deepEqual(estimate, calculateBackend(data, DEFAULT_RATES, DEFAULT_MATERIALS_CATALOG));
});

test('selecting 1:6 basement mortar preserves the cement factor for chamber bricks', () => {
  const data = structuredClone(BLANK_PROJECT_DATA);
  data.basement = { ...data.basement, isFlyashLengthManual: true, flyashLength: 218.67, flyashBreadth: 1, flyashDepth: 1 };
  data.materialSelections = { basementBrickId: 'brick_chamber', basementMortarMixId: 'mortar_brick_1_6' };
  const estimate = calculateFrontend(data, DEFAULT_RATES, DEFAULT_MATERIALS_CATALOG);
  const row = estimate.bomDetailed.find(item => item.sno === 5);
  assert.ok(Math.abs(row.cementBags - 218.67 * 0.064) < 1e-9);
  assert.deepEqual(estimate, calculateBackend(data, DEFAULT_RATES, DEFAULT_MATERIALS_CATALOG));
});

test('standard basement mortar recovers quantities from an incompatible saved area basis', () => {
  const data = structuredClone(BLANK_PROJECT_DATA);
  data.basement = { ...data.basement, isFlyashLengthManual: true, flyashLength: 218.67, flyashBreadth: 1, flyashDepth: 1 };
  data.materialSelections = { basementBrickId: 'brick_chamber', basementMortarMixId: 'mortar_brick_1_6' };
  const catalog = DEFAULT_MATERIALS_CATALOG.map(m => m.id === 'mortar_brick_1_6' ? { ...m, quantityBasis: 'sqft' } : m);
  const estimate = calculateFrontend(data, DEFAULT_RATES, catalog);
  const row = estimate.bomDetailed.find(item => item.sno === 5);
  assert.ok(Math.abs(row.cementBags - 218.67 * 0.064) < 1e-9);
  assert.ok(row.msandCft > 0);
  assert.ok(!estimate.quantityWarnings.some(w => w.includes('Basement brickwork requires')));
});

test('project cement factors apply to standard plaster, chamber brickwork and flooring PCC', () => {
  const data = structuredClone(BLANK_PROJECT_DATA);
  data.builtup.floors = [{ id: 'gf', length: 20, breadth: 25 }];
  data.basement = { ...data.basement, height: 3 };
  data.brickwork.walls = [{ id: 'w', length: 20, breadth: 0.75, height: 10 }];
  data.plastering.rooms = [{ id: 'r', length: 10, breadth: 10, height: 10 }];
  data.plastering.outerSurfaces = [{ id: 'o', length: 20, height: 10, multiplier: 1 }];
  data.materialSelections = { flooringPccGradeId: 'grade_m20' };
  const estimate = calculateFrontend(data, DEFAULT_RATES, DEFAULT_MATERIALS_CATALOG);
  const row = sno => estimate.bomDetailed.find(item => item.sno === sno);
  for (const [sno, factor] of [[6, 0.013], [10, 0.064], [11.5, 0.013], [12, 0.015]]) {
    assert.ok(row(sno).qty > 0);
    assert.ok(Math.abs(row(sno).cementBags - row(sno).qty * factor) < 1e-8);
  }
  assert.ok(Math.abs(row(9).cementBags - row(9).qty / 35 * 8.064) < 1e-8);
});

test('loft grade and staircase brickwork cement factors follow the project takeoff', () => {
  const data = structuredClone(BLANK_PROJECT_DATA);
  data.sillAndLintel = { ...data.sillLintel, slabs: [{ id: 's1', name: 'Loft', length: 10, breadth: 3, depth: 0.25 }] };
  data.staircase = { ...data.staircase, stepsCount: 10, tread: 1, riser: 0.5, width: 4 };
  data.materialSelections = { loftsGradeId: 'grade_m20' };
  const estimate = calculateFrontend(data, DEFAULT_RATES, DEFAULT_MATERIALS_CATALOG);
  const loft = estimate.bomDetailed.find(row => row.sno === 15);
  const stair = estimate.bomDetailed.find(row => row.sno === 20);
  assert.ok(Math.abs(loft.cementBags - loft.qty / 35.314 * 8.064) < 1e-8);
  assert.ok(Math.abs(stair.cementBags - stair.qty * 0.064) < 1e-8);
});

test('custom material factors use the selected work quantity basis', () => {
  const data = structuredClone(BLANK_PROJECT_DATA);
  data.sillAndLintel = { ...data.sillLintel, slabs: [{ id: 's1', name: 'Loft', length: 10, breadth: 3, depth: 0.25 }] };
  data.brickwork.walls = [{ id: 'w', length: 20, breadth: 0.75, height: 10 }];
  data.plastering.rooms = [{ id: 'r', name: 'Hall', length: 10, breadth: 10, height: 10 }];
  const catalog = [...DEFAULT_MATERIALS_CATALOG,
    { id: 'custom_grade', category: 'concrete_grade', quantityBasis: 'cft', cementBagsPerM3: 0.25, sandCftPerM3: 0.5, aggCftPerM3: 1 },
    { id: 'custom_brick_mix', category: 'mortar_mix', quantityBasis: 'cft', cementBagsPerM3: 0.064, sandCftPerM3: 0.4 },
    { id: 'custom_plaster', category: 'mortar_mix', quantityBasis: 'sqft', cementBagsPerM3: 0.015, sandCftPerM3: 0.06 },
  ];
  data.materialSelections = { loftsGradeId: 'custom_grade', brickworkMortarMixId: 'custom_brick_mix', ceilingPlasterMixId: 'custom_plaster' };
  const estimate = calculateFrontend(data, DEFAULT_RATES, catalog);
  const row = sno => estimate.bomDetailed.find(item => item.sno === sno);
  for (const [sno, factor] of [[15, 0.25], [10, 0.064], [12, 0.015]]) {
    assert.ok(row(sno).qty > 0);
    assert.ok(Math.abs(row(sno).cementBags - row(sno).qty * factor) < 1e-8);
  }
  assert.deepEqual(estimate, calculateBackend(data, DEFAULT_RATES, catalog));
});

test('inner and outer plaster BOM rows use independent mixes', () => {
  const data = structuredClone(BLANK_PROJECT_DATA);
  data.plastering.rooms = [{ id: 'room', name: 'Hall', length: 10, breadth: 10, height: 10 }];
  data.plastering.outerSurfaces = [{ id: 'o1', length: 10, height: 10, multiplier: 1 }];
  data.materialSelections = {
    innerWallPlasterMixId: 'mortar_ceiling_1_3',
    outerWallPlasterMixId: 'mortar_plaster_1_6',
  };
  const estimate = calculateFrontend(data, DEFAULT_RATES, DEFAULT_MATERIALS_CATALOG);
  assert.deepEqual(estimate, calculateBackend(data, DEFAULT_RATES, DEFAULT_MATERIALS_CATALOG));
  const inner = estimate.bomDetailed.find((row) => row.sno === 11);
  const outer = estimate.bomDetailed.find((row) => row.sno === 11.5);
  assert.equal(inner.qty, estimate.netInnerPlasteringSqft);
  assert.equal(outer.qty, estimate.totalOuterPlasteringSqft);
  for (const [row, id] of [[inner, 'mortar_ceiling_1_3'], [outer, 'mortar_plaster_1_6']]) {
    const mix = DEFAULT_MATERIALS_CATALOG.find((item) => item.id === id);
    assert.ok(row.qty > 0);
    const expectedCement = id === 'mortar_plaster_1_6' ? row.qty * 0.013 : row.qty * 0.0625 / 35.314 * mix.cementBagsPerM3;
    assert.ok(Math.abs(row.cementBags - expectedCement) < 1e-8);
    assert.ok(Math.abs(row.psandCft - row.qty * 0.0625 / 35.314 * mix.sandCftPerM3) < 1e-8);
  }
});

test('material summaries reconcile with every BOM row and verified steel drives the quote', () => {
  const data = structuredClone(BLANK_PROJECT_DATA);
  data.builtup.floors = [{ id: 'gf', name: 'Ground Floor', length: 20, breadth: 20 }];
  data.brickwork.walls = [{ id: 'w', length: 20, breadth: 0.75, height: 10 }];
  data.brickwork.mortarVolumePercent = 15;
  data.roofSlab = { ...data.roofSlab, isSlabManual: true, slabArea: 400, slabThickness: 0.5 };
  data.staircase = { ...data.staircase, width: 3, tread: 11, riser: 7, stepsCount: 20, waistSlabLength: 10, waistSlabBreadth: 3, waistSlabDepth: 0.5 };
  data.sillAndLintel = { ...data.sillAndLintel, slabs: [{ id: 's1', name: 'Counter Slab', length: 10, breadth: 3, depth: 0.25 }], steelTakeoff: { roof: 10 } };
  data.materialSelections = { brickworkBrickId: 'brick_aac' };
  const estimate = calculateFrontend(data, DEFAULT_RATES, DEFAULT_MATERIALS_CATALOG);
  assert.deepEqual(estimate, calculateBackend(data, DEFAULT_RATES, DEFAULT_MATERIALS_CATALOG));
  for (const [field, total] of [['cementBags', 'totalCementBags'], ['steelKg', 'totalSteelKg'], ['msandCft', 'totalMsandCft'], ['psandCft', 'totalPsandCft'], ['aggregateCft', 'totalAggregateCft']]) {
    const rowSum = estimate.bomDetailed.reduce((sum, row) => sum + row[field], 0);
    assert.ok(Math.abs(rowSum - estimate[total]) < 1e-7, field);
  }
  const aac = estimate.bomSummary.find((row) => row.name.includes('AAC'));
  assert.equal(aac.rate, 65);
  data.sillAndLintel.steelTakeoff.roof = 20;
  const updated = calculateFrontend(data, DEFAULT_RATES, DEFAULT_MATERIALS_CATALOG);
  const expectedIncrease = 10 * DEFAULT_RATES.steel * (1 + DEFAULT_RATES.contractorMarginPct / 100);
  assert.ok(Math.abs(updated.grandTotalCost - estimate.grandTotalCost - expectedIncrease) < 1e-7);
});

test('beam reinforcement follows bar dimensions and stirrup count', () => {
  const data = structuredClone(BLANK_PROJECT_DATA);
  data.sillAndLintel = {
    ...data.sillAndLintel, isSillManual: true, sillLength: 10, sillB: 0.75, sillD: 0.25,
    sillBarCount: 2, sillBarDiameterMm: 8, sillExtraLengthFt: 1,
    sillStirrupDiameterMm: 6, sillStirrupCount: 10, sillCoverMm: 25, sillHookLengthMm: 60,
  };
  const estimate = calculateFrontend(data, DEFAULT_RATES);
  const stirrupLengthM = (2 * ((0.75 * 304.8 - 50 - 6) + (0.25 * 304.8 - 50 - 6)) + 120) / 1000;
  const expected = 11 * 0.3048 * 2 * 8 ** 2 / 162 + 10 * stirrupLengthM * 6 ** 2 / 162;
  assert.ok(Math.abs(estimate.sillSteelKg - expected) < 1e-8);
  assert.deepEqual(estimate, calculateBackend(data, DEFAULT_RATES));
});

test('default concrete grades match explicit selections', () => {
  const data = structuredClone(BLANK_PROJECT_DATA);
  data.footings = [{ id: 'f', nos: 1, colL: 1, colB: 1, colD: 5, footingL: 3, footingB: 3, footingD: 1, depth: 4, pccDepth: 0.5 }];
  data.sillAndLintel.slabs = [{ id: 's', name: 'Loft', length: 10, breadth: 2, depth: 0.25 }];
  const defaults = calculateFrontend(data, DEFAULT_RATES, DEFAULT_MATERIALS_CATALOG);
  data.materialSelections = { pccGradeId: 'grade_m7_5', footingGradeId: 'grade_m20', columnGradeId: 'grade_m20', loftsGradeId: 'grade_m20' };
  const selected = calculateFrontend(data, DEFAULT_RATES, DEFAULT_MATERIALS_CATALOG);
  for (const sno of [1, 2, 3, 15]) {
    assert.deepEqual(selected.bomDetailed.find((row) => row.sno === sno), defaults.bomDetailed.find((row) => row.sno === sno));
  }
  assert.deepEqual(selected, calculateBackend(data, DEFAULT_RATES, DEFAULT_MATERIALS_CATALOG));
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
  assert.equal(estimate.tileCountertopSqft, 0);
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

test('varied project inputs reconcile across frontend and backend', () => {
  let state = 20261215;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const dimension = () => Math.round(random() * 160) / 4;
  const close = (actual, expected, label) => {
    assert.ok(Math.abs(actual - expected) <= 1e-7 * Math.max(1, Math.abs(expected)), label);
  };
  for (let project = 0; project < 100; project++) {
    const data = structuredClone(BLANK_PROJECT_DATA);
    data.builtup.floors = Array.from({ length: 1 + project % 4 }, (_, i) => ({
      id: String(i), name: i ? 'Upper Floor' : 'Ground Floor',
      length: dimension(), breadth: dimension(),
    }));
    data.brickwork.walls = Array.from({ length: 1 + project % 5 }, (_, i) => ({
      id: String(i), length: dimension(), breadth: i % 2 ? 0.375 : 0.75, height: dimension(),
    }));
    data.brickwork.openings = data.brickwork.openings.map((opening) => ({
      ...opening, nos: Math.floor(random() * 5), width: dimension() / 5,
      height: dimension() / 3, thickness: random() > 0.5 ? 0.75 : 0.375,
    }));
    data.plastering.rooms = Array.from({ length: 1 + project % 6 }, (_, i) => ({
      id: String(i), name: 'Room', length: dimension(), breadth: dimension(), height: dimension(),
    }));
    data.plastering.outerSurfaces = [
      { id: 'custom', name: 'Outer', length: dimension(), height: dimension(), multiplier: 1 + project % 3 },
    ];
    data.brickwork.mortarVolumePercent = 10 + project % 20;
    data.materialSelections = {
      brickworkBrickId: project % 2 ? 'brick_aac' : 'brick_chamber',
      innerWallPlasterMixId: project % 2 ? 'mortar_ceiling_1_3' : 'mortar_plaster_1_6',
      outerWallPlasterMixId: project % 2 ? 'mortar_plaster_1_6' : 'mortar_ceiling_1_3',
    };
    const rates = { ...DEFAULT_RATES, cement: 300 + project, steel: 40 + project / 10 };
    const estimate = calculateFrontend(data, rates, DEFAULT_MATERIALS_CATALOG);
    assert.deepEqual(estimate, calculateBackend(data, rates, DEFAULT_MATERIALS_CATALOG), `project ${project}`);
    close(estimate.totalBuiltupArea, data.builtup.floors.reduce((sum, f) => sum + f.length * f.breadth, 0), 'floor area');
    const openings = data.brickwork.openings.reduce((sum, o) => sum + o.nos * o.width * o.height, 0);
    const grossInner = data.plastering.rooms.reduce((sum, r) => sum + 2 * (r.length + r.breadth) * r.height, 0);
    close(estimate.netInnerPlasteringSqft, Math.max(0, grossInner - openings), 'inner plaster');
    const outer = data.plastering.outerSurfaces[0];
    close(estimate.totalOuterPlasteringSqft, Math.max(0, outer.length * outer.height * outer.multiplier - openings), 'outer plaster');
    for (const [field, total] of [['cementBags', 'totalCementBags'], ['steelKg', 'totalSteelKg'], ['msandCft', 'totalMsandCft'], ['psandCft', 'totalPsandCft'], ['aggregateCft', 'totalAggregateCft']]) {
      close(estimate[total], estimate.bomDetailed.reduce((sum, row) => sum + row[field], 0), total);
    }
    assert.ok(Number.isFinite(estimate.grandTotalCost) && estimate.grandTotalCost >= 0);
  }
});

test('BOM selections apply independent grades and raw rates across all material columns', () => {
  const data = structuredClone(BLANK_PROJECT_DATA);
  data.builtup.floors = [{ id: 'gf', name: 'Ground Floor', length: 20, breadth: 25 }];
  data.brickwork.walls = [{ id: 'w', length: 40, breadth: 0.75, height: 10 }];
  data.plastering.rooms = [{ id: 'r', name: 'Hall', length: 10, breadth: 12, height: 10 }];
  data.plastering.outerSurfaces = [{ id: 'o', length: 30, height: 10, multiplier: 1 }];
  data.sillAndLintel = {
    ...data.sillAndLintel, isSillManual: true, sillLength: 20, sillB: 0.75, sillD: 0.25,
    isLintelManual: true, lintelLength: 30, lintelB: 0.75, lintelD: 0.5,
    steelTakeoff: { sill: 5, lintel: 10, basementBelt: 0 },
  };
  const catalog = structuredClone(DEFAULT_MATERIALS_CATALOG);
  for (const [id, rate] of [['raw_steel', 110], ['raw_msand', 80], ['raw_psand', 90], ['raw_aggregate', 70]]) {
    catalog.find((item) => item.id === id).rate = rate;
  }
  data.materialSelections = {
    cementBrandId: catalog.find((item) => item.category === 'cement_brand').id,
    steelMaterialId: 'raw_steel', msandMaterialId: 'raw_msand', psandMaterialId: 'raw_psand',
    aggregateMaterialId: 'raw_aggregate', sillGradeId: 'grade_m25', lintelGradeId: 'grade_m10',
    basementBeltGradeId: 'grade_m15', brickworkBrickId: 'brick_flyash',
    brickworkMortarMixId: 'mortar_brick_1_6', innerWallPlasterMixId: 'mortar_plaster_1_6',
    outerWallPlasterMixId: 'mortar_ceiling_1_3',
  };
  const estimate = calculateFrontend(data, DEFAULT_RATES, catalog);
  assert.deepEqual(estimate, calculateBackend(data, DEFAULT_RATES, catalog));
  const row = (sno) => estimate.bomDetailed.find((item) => item.sno === sno);
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-7 * Math.max(1, Math.abs(b)));
  for (const [sno, grade] of [[13, 'grade_m25'], [14, 'grade_m10'], [14.5, 'grade_m15']]) {
    const mix = catalog.find((item) => item.id === grade);
    near(row(sno).cementBags, row(sno).qty / 35.314 * mix.cementBagsPerM3);
    near(row(sno).msandCft, row(sno).qty / 35.314 * mix.sandCftPerM3);
    near(row(sno).aggregateCft, row(sno).qty / 35.314 * mix.aggCftPerM3);
  }
  assert.equal(row(13).steelKg, 5);
  assert.equal(row(14).steelKg, 10);
  assert.equal(row(10).brickNos, row(10).qty * 12);
  const cementRate = catalog.find((item) => item.id === data.materialSelections.cementBrandId).rate;
  for (const item of estimate.bomDetailed.filter((r) => [10, 11, 11.5, 13, 14, 14.5].includes(r.sno))) {
    const expected = item.cementBags * cementRate + item.steelKg * 110 + item.msandCft * 80
      + item.psandCft * 90 + item.aggregateCft * 70
      + item.brickNos * (item.sno === 10 ? catalog.find((m) => m.id === 'brick_flyash').rate : 0);
    near(item.totalPrice, expected);
  }
  for (const [name, rate] of [['Fe550D', 110], ['Manufactured Sand', 80], ['Plastering Sand', 90], ['20mm', 70]]) {
    assert.equal(estimate.bomSummary.find((item) => item.name.includes(name)).rate, rate);
  }
  data.materialSelections.sillGradeId = '';
  const reset = calculateFrontend(data, DEFAULT_RATES, catalog);
  near(reset.bomDetailed.find((r) => r.sno === 13).cementBags, row(13).qty / 35.314 * 6.336);
  near(reset.bomDetailed.find((r) => r.sno === 14).cementBags, row(14).cementBags);
});

test('steel factors retain fractional quantities across beams, slabs and BOM', () => {
  const data = structuredClone(BLANK_PROJECT_DATA);
  data.footings = [{ id: 'f', nos: 2, colL: 0.75, colB: 1.25, colD: 5.5, footingL: 3.25, footingB: 3.5, footingD: 1.25, depth: 4, pccDepth: 0.5 }];
  data.plinthBeams = [{ id: 'pb', length: 23.75, concreteB: 0.75, concreteD: 1.25 }];
  data.sillAndLintel = {
    ...data.sillAndLintel, isSillManual: true, sillLength: 21.5,
    isLintelManual: true, lintelLength: 34.25, isBasementBeltManual: true, basementBeltLength: 12.5,
    slabs: [{ id: 's1', name: 'Counter', length: 10.5, breadth: 2.25, depth: 0.25 }],
  };
  data.roofSlab = { isBeamManual: true, beamLength: 20.5, beamBreadth: 0.75, beamDepth: 1.25,
    isSlabManual: true, slabArea: 100.5, slabThickness: 0.4167,
    extraFloors: [{ beamL: 10.25, beamB: 0.75, beamD: 1, slabArea: 50.25, slabD: 0.4 }] };
  data.staircase = { ...data.staircase, waistSlabLength: 12.5, waistSlabBreadth: 3.5, waistSlabDepth: 0.5 };
  const estimate = calculateFrontend(data, DEFAULT_RATES);
  const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`);
  close(estimate.footingSteelKg, 2 * 3.25 * 3.5 * 1.25 * 0.98);
  close(estimate.colSteelKg, 2 * 0.75 * 1.25 * 5.5 * 3.63);
  close(estimate.plinthSteelKg, 23.75 * 0.75 * 1.25 * 5.15);
  close(estimate.sillSteelKg, 21.5 * 0.75 * 0.5 * 3.9);
  close(estimate.lintelSteelKg, 34.25 * 0.75 * 0.5 * 3.9);
  close(estimate.basementBeltSteelKg, 12.5 * 0.75 * 0.5 * 3.9);
  close(estimate.loftsSteelKg, 10.5 * 2.25 * 0.25 * 3.9);
  close(estimate.roofBeamSteelKg, (20.5 * 0.75 * 1.25 + 10.25 * 0.75) * 7.85);
  close(estimate.roofSlabSteelKg, (100.5 + 50.25) * 1.48);
  close(estimate.bomDetailed.find((row) => row.sno === 18).steelKg, 12.5 * 3.5 * 0.5 * 1.9);
  close(estimate.totalSteelKg, estimate.bomDetailed.reduce((sum, row) => sum + row.steelKg, 0));
  assert.deepEqual(estimate, calculateBackend(data, DEFAULT_RATES));
  data.sillAndLintel.steelTakeoff = { roof: 12.345, footings: 0 };
  const overridden = calculateFrontend(data, DEFAULT_RATES);
  close(overridden.roofSteelKg, 12.345);
  close(overridden.footingSteelKg, 0);
  assert.deepEqual(overridden, calculateBackend(data, DEFAULT_RATES));
});

test('granite countertop BOQ follows Section 7 counter slabs without a multiplier', () => {
  const data = structuredClone(BLANK_PROJECT_DATA);
  data.plastering.rooms = [{ id: 'kitchen', name: 'Kitchen', length: 16, breadth: 11.5, height: 10 }];
  data.sillAndLintel.slabs = [
    { id: 's1', name: 'Kitchen Counter Slab', length: 16, breadth: 3, depth: 0.25 },
    { id: 's2', name: 'Bedrooms & Kitchen Lofts', length: 30, breadth: 1.75, depth: 0.25 },
    { id: 's3', name: 'Window Sunshades', length: 22.5, breadth: 2.25, depth: 0.25, isLengthManual: true, isBreadthManual: true },
  ];
  const result = calculateFrontend(data, DEFAULT_RATES);
  assert.equal(result.tileCountertopSqft, 48);
  assert.equal(result.boqSchedule.find((row) => row.item === 'Granite - Countertop').qty, 48);
  data.sillAndLintel.slabs[0].breadth = 4;
  assert.equal(calculateFrontend(data, DEFAULT_RATES).tileCountertopSqft, 64);
  data.tiles.isCountertopManual = true;
  data.tiles.countertopArea = 50;
  assert.equal(calculateFrontend(data, DEFAULT_RATES).tileCountertopSqft, 50);
});

test('roof BOQ separates beam and slab costs and terrace plaster is independently priced', () => {
  const data = structuredClone(BLANK_PROJECT_DATA);
  data.roofSlab = { beamLength: 20, beamBreadth: 1, beamDepth: 2, isBeamManual: true,
    slabArea: 100, slabThickness: 0.5, isSlabManual: true, extraFloors: [] };
  data.others.isTerracePlasterManual = true;
  data.others.terracePlasterArea = 80;
  const rates = { ...DEFAULT_RATES, rateTerracePlasterMaterialPerSqft: 12, rateTerracePlasterLabourPerSqft: 8 };
  const result = calculateFrontend(data, rates);
  const beam = result.boqSchedule.find((row) => row.item === 'Roof Beam Concrete (M20)');
  const slab = result.boqSchedule.find((row) => row.item === 'Roof Slab Concrete (M20)');
  const plaster = result.boqSchedule.find((row) => row.item === 'Terrace Plastering Work');
  assert.equal(beam.qty, 40);
  assert.equal(slab.qty, 50);
  assert.ok(Math.abs(beam.materialCost + slab.materialCost - result.totalRoofConcreteCost * 0.65) < 1e-7);
  assert.ok(Math.abs(beam.totalCost - beam.materialCost - beam.labourCost) < 1e-7);
  assert.ok(Math.abs(slab.totalCost - slab.materialCost - slab.labourCost) < 1e-7);
  assert.equal(plaster.qty, 80);
  assert.equal(plaster.materialCost, 960);
  assert.equal(plaster.totalCost, plaster.materialCost + plaster.labourCost);
  const unpriced = calculateFrontend(data, { ...rates, rateTerracePlasterMaterialPerSqft: 0, rateTerracePlasterLabourPerSqft: 0 });
  assert.equal(result.totalDirectCost - unpriced.totalDirectCost, 960);
  assert.ok(unpriced.quantityWarnings.some((warning) => warning.includes('Terrace plastering')));
});

test('RCC BOM orders basement, sill, lintel and separate roof rows with independent grades', () => {
  const data = structuredClone(BLANK_PROJECT_DATA);
  data.roofSlab = { beamLength: 20, beamBreadth: 1, beamDepth: 2, isBeamManual: true,
    slabArea: 100, slabThickness: 0.5, isSlabManual: true, extraFloors: [] };
  data.sillAndLintel.steelTakeoff = { roof: 123 };
  data.materialSelections = { roofBeamGradeId: 'grade_m15', roofSlabGradeId: 'grade_m20' };
  const result = calculateFrontend(data, DEFAULT_RATES, DEFAULT_MATERIALS_CATALOG);
  const rows = result.bomDetailed.filter((row) => row.section === 'RCC Frame & Slab');
  assert.deepEqual(rows.map((row) => row.description), [
    'Basement Belt Beam M15', 'Sill Beam M15', 'Lintel Beam M15',
    'Loft, Sunshade & Counter Slab (M20)', 'Roof Beam (M20)', 'Roof Slab (M20)',
  ]);
  const [beam, slab] = rows.slice(-2);
  assert.equal(beam.qty, 40);
  assert.equal(slab.qty, 50);
  assert.ok(Math.abs(beam.steelKg + slab.steelKg - 123) < 1e-8);
  assert.ok(Math.abs(beam.cementBags - 40 / 35.314 * 6.336) < 1e-8);
  assert.ok(Math.abs(slab.cementBags - 50 / 35.314 * 8.064) < 1e-8);
  assert.deepEqual(result, calculateBackend(data, DEFAULT_RATES, DEFAULT_MATERIALS_CATALOG));
});
