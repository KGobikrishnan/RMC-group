import test from 'node:test';
import assert from 'node:assert/strict';
import { getOpeningKind, nextOpeningName } from '../../shared/openingKinds.js';
import { calculateCivilEstimateComplete } from '../src/utils/calculator.js';
import { BLANK_PROJECT_DATA } from '../../frontend/src/data/blankProjectData.js';
import { DEFAULT_RATES } from '../../frontend/src/data/initialData.js';

test('opening names are numbered without duplicates', () => {
  const rows = [{ type: 'Window 1' }, { type: 'Window 3' }, { type: 'Ventilator 1' }];
  assert.equal(nextOpeningName('window', rows), 'Window 2');
  assert.equal(nextOpeningName('ventilator', rows), 'Ventilator 2');
});

test('renaming or clearing an opening preserves its group and linked window calculations', () => {
  const data = structuredClone(BLANK_PROJECT_DATA);
  const window = data.brickwork.openings.find((row) => row.id === 'op_win_4x4');
  window.nos = 2;
  const before = calculateCivilEstimateComplete(data, DEFAULT_RATES);
  window.openingKind = getOpeningKind(window);
  window.type = '';
  assert.equal(getOpeningKind(window), 'window');
  const after = calculateCivilEstimateComplete(data, DEFAULT_RATES);
  assert.equal(after.linkedSunshadeLength, before.linkedSunshadeLength);
  assert.equal(after.totalDeductionsVolumeCft, before.totalDeductionsVolumeCft);
  window.type = 'Kitchen opening';
  assert.equal(getOpeningKind(window), 'window');
  assert.equal(getOpeningKind({ id: 'op6', type: '' }), 'ventilator');
});
