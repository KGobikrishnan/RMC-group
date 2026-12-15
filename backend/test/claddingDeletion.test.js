import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateCivilEstimateComplete } from '../src/utils/calculator.js';
import { BLANK_PROJECT_DATA } from '../../frontend/src/data/blankProjectData.js';
import { DEFAULT_RATES } from '../../frontend/src/data/initialData.js';

function fixture() {
  const data = structuredClone(BLANK_PROJECT_DATA);
  data.plastering.rooms = [
    { id: 'k', name: 'Kitchen', length: 16, breadth: 8, height: 10 },
    { id: 'b1', name: 'Toilet 1', length: 9, breadth: 6, height: 10 },
    { id: 'b2', name: 'Toilet 2', length: 6, breadth: 4.5, height: 10 },
  ];
  return data;
}

const calculate = (data) => calculateCivilEstimateComplete(data, DEFAULT_RATES);

function removeRow(data, id) {
  const rows = calculate(data).tileCladdingItems;
  const row = rows.find((item) => item.id === id);
  assert.ok(row);
  data.tiles = {
    ...data.tiles,
    wallCladdingScheduleInitialized: true,
    wallCladdingItems: rows.filter((item) => item.id !== id),
    excludedCladdingSourceKeys: [...new Set([
      ...(data.tiles.excludedCladdingSourceKeys || []),
      ...[row.sourceKey, ...(row.replacesSourceKeys || [])].filter(Boolean),
    ])],
  };
}

test('linked surfaces stay deleted after recalculation and serialization', () => {
  let data = fixture();
  assert.equal(calculate(data).tileBathroomWallSqft, 510);
  removeRow(data, 'auto-bathroom:b1');
  data = JSON.parse(JSON.stringify(data));
  let result = calculate(data);
  assert.equal(result.tileBathroomWallSqft, 210);
  assert.equal(result.tileCladdingItems.some((row) => row.id === 'auto-bathroom:b1'), false);
  assert.equal(result.boqSchedule.find((row) => row.item === 'Tile Work - Bathroom Wall').qty, 210);
  removeRow(data, 'auto-kitchen:k');
  removeRow(data, 'auto-bathroom:b2');
  result = calculate(data);
  assert.deepEqual(result.tileCladdingItems, []);
  assert.equal(result.tileKitchenWallSqft, 0);
  assert.equal(result.tileBathroomWallSqft, 0);
  data.plastering.rooms.push({ id: 'b3', name: 'Toilet 3', length: 5, breadth: 5, height: 8 });
  assert.equal(calculate(data).tileBathroomWallSqft, 160);
  data.tiles.excludedCladdingSourceKeys = [];
  assert.equal(calculate(data).tileBathroomWallSqft, 670);
});

test('deleting a legacy manual area does not recreate its linked surfaces', () => {
  const data = fixture();
  data.tiles.isKitchenWallManual = true;
  data.tiles.kitchenWallArea = 50;
  assert.equal(calculate(data).tileKitchenWallSqft, 50);
  removeRow(data, 'legacy-kitchen-wall-area');
  assert.equal(calculate(data).tileKitchenWallSqft, 0);
});
