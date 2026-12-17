import test from 'node:test';
import assert from 'node:assert/strict';
import { applyCivilLabour } from '../../shared/civilLabour.js';
import { applyGroupLabour, applyActivityRates } from '../../shared/groupLabour.js';
import { calculateCivilEstimateComplete } from '../../shared/civilCalculator.js';
import { BLANK_PROJECT_DATA } from '../../frontend/src/data/blankProjectData.js';
import { DEFAULT_RATES } from '../../frontend/src/data/initialData.js';

test('civil contract allocates one area-based budget without changing other trades', () => {
  const schedule = [
    { category: 'foundation', item: 'Footing', qty: 10, materialCost: 100, labourCost: 20, totalCost: 120 },
    { category: 'plastering', item: 'Wall plaster', qty: 20, materialCost: 50, labourCost: 30, totalCost: 80 },
    { category: 'staircase_tiles', item: 'Tile Work - Flooring', qty: 30, materialCost: 70, labourCost: 10, totalCost: 80 },
  ];
  const { rows, summary } = applyCivilLabour(schedule, 1000, 450);
  assert.equal(summary.budget, 450000);
  assert.equal(summary.allocated, 450000);
  assert.equal(rows[0].labourCost + rows[1].labourCost, 450000);
  assert.equal(rows[0].totalCost, rows[0].materialCost + rows[0].labourCost);
  assert.deepEqual(rows[2], schedule[2]);
});

test('edited civil rate drives the project BOQ labour budget', () => {
  const data = structuredClone(BLANK_PROJECT_DATA);
  data.builtup.floors = [{ id: 'gf', name: 'Ground Floor', length: 20, breadth: 50 }];
  data.plastering.rooms = [{ id: 'room', name: 'Hall', length: 10, breadth: 10, height: 10 }];
  const estimate = calculateCivilEstimateComplete(data, { ...DEFAULT_RATES, civilLabourPerSqft: 500 });
  assert.equal(estimate.civilLabourSummary.area, 1000);
  assert.equal(estimate.civilLabourSummary.budget, 500000);
  assert.equal(estimate.civilLabourSummary.allocated, 500000);
});

test('combined civil labour includes staircase handrail and excludes other sections', () => {
  const rows = [
    { section: 'Staircase Works', category: 'staircase_tiles', item: 'Staircase - SS Handrail', qty: 10, labourCost: 20, totalCost: 100 },
    { section: 'Electrical & Plumbing Works', category: 'mep', item: 'Electrical', qty: 10, labourCost: 30, totalCost: 130 },
  ];
  const result = applyCivilLabour(rows, 1000, 450);
  assert.equal(result.rows[0].labourCost, 450000);
  assert.deepEqual(result.rows[1], rows[1]);
});

test('group labour switches price independent bases and retain other groups', () => {
  const rows = [
    { section: 'Electrical & Plumbing Works', category: 'mep', qty: 100, labourCost: 20, totalCost: 100 },
    { section: 'Doors & Windows Joinery', pieceCount: 3, qty: 60, labourCost: 30, totalCost: 150 },
    { section: 'Tiles & Granite Work', item: 'Tile Work - Flooring', unit: 'Sq.ft', qty: 100, labourCost: 25, totalCost: 100 },
    { section: 'Tiles & Granite Work', item: 'Tile Work - Skirting', unit: 'RFT', qty: 30, labourCost: 5, totalCost: 20 },
    { category: 'additional', qty: 1, labourCost: 10, totalCost: 40 },
  ];
  const result = applyGroupLabour(rows, {
    mep: { enabled: true, rate: 50 },
    joinery: { enabled: true, rate: 200 },
    tiles: { enabled: true, rate: 10 },
    additional: { enabled: false, rate: 99 },
  }, 1000);
  assert.equal(result.summary.mep.labourCost, 50000);
  assert.equal(result.summary.joinery.labourCost, 600);
  assert.equal(result.summary.tiles.basis, 110);
  assert.equal(result.summary.tiles.labourCost, 1100);
  assert.deepEqual(result.rows[4], rows[4]);
});

test('activity rates apply only while their group is enabled', () => {
  const rows = [
    { category: 'foundation', item: 'Footing', unit: 'CFT', qty: 10, labourCost: 20, totalCost: 120 },
    { category: 'joinery_painting', section: 'Doors & Windows Joinery', item: 'Door', unit: 'Sq.ft', qty: 40, pieceCount: 2, labourCost: 30, totalCost: 150 },
  ];
  const rates = { 'foundation:Footing': 12, 'joinery_painting:Door': 50 };
  const enabled = applyActivityRates(rows, { civil: { enabled: true }, joinery: { enabled: true } }, rates);
  assert.equal(enabled[0].labourCost, 120);
  assert.equal(enabled[0].totalCost, 220);
  assert.equal(enabled[1].labourCost, 100);
  assert.deepEqual(applyActivityRates(rows, { civil: { enabled: false } }, rates), rows);
});

test('overall civil rate is used in OFF mode and activity rate in ON mode', () => {
  const data = structuredClone(BLANK_PROJECT_DATA);
  data.builtup.floors = [{ id: 'gf', name: 'Ground Floor', length: 20, breadth: 50 }];
  data.plastering.rooms = [{ id: 'room', name: 'Hall', length: 10, breadth: 10, height: 10 }];
  const initial = calculateCivilEstimateComplete(data, DEFAULT_RATES);
  const row = initial.boqSchedule.find(item => item.category === 'plastering' && item.qty > 0);
  assert.ok(row);
  data.activityLabourRates = { [`${row.category}:${row.item}`]: 12 };
  data.groupLabourRates = { civil: { enabled: false } };
  const off = calculateCivilEstimateComplete(data, { ...DEFAULT_RATES, civilLabourPerSqft: 500 });
  assert.equal(off.groupLabourSummary.civil.labourCost, 500000);
  assert.notEqual(off.boqSchedule.find(item => item.item === row.item).labourCost, Math.round(row.qty * 12 * 100) / 100);
  data.groupLabourRates.civil.enabled = true;
  const on = calculateCivilEstimateComplete(data, { ...DEFAULT_RATES, civilLabourPerSqft: 500 });
  const updated = on.boqSchedule.find(item => item.item === row.item);
  assert.equal(updated.labourCost, Math.round(updated.qty * 12 * 100) / 100);
});

test('painting and external works have independent overall and activity rates', () => {
  const rows = [
    { category: 'joinery_painting', section: 'Painting Work', item: 'Inner wall', unit: 'Sq.ft', qty: 200, labourCost: 50, totalCost: 100 },
    { category: 'additional', section: 'Additional / External Works', item: 'Granite path', unit: 'Sq.ft', qty: 50, labourCost: 10, totalCost: 40 },
  ];
  const overall = applyGroupLabour(rows, {
    painting: { enabled: true, rate: 20 },
    additional: { enabled: true, rate: 10 },
  }, 1000);
  assert.equal(overall.summary.painting.labourCost, 20000);
  assert.equal(overall.summary.additional.labourCost, 10000);
  const individual = applyActivityRates(overall.rows, {
    painting: { enabled: true }, additional: { enabled: false },
  }, { 'joinery_painting:Inner wall': 3, 'additional:Granite path': 5 });
  assert.equal(individual[0].labourCost, 600);
  assert.equal(individual[1].labourCost, 10000);
});

