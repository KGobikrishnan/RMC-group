const roundMoney = value => Math.round((value + Number.EPSILON) * 100) / 100;

export function isCivilLabourRow(row) {
  if (row.section) return [
    'Foundation & Substructure Works',
    'Plinth Beams & Basement Works',
    'Superstructure Brickwork, Plastering & RCC',
    'Staircase Works',
  ].includes(row.section);
  return ['foundation', 'plinth', 'masonry', 'plastering', 'rcc'].includes(row.category)
    || /^Staircase - (Brickwork|Concrete)/.test(row.item || '');
}

// Spread the combined civil labour contract over measured work using the
// existing item labour amounts as weights.
export function applyCivilLabour(schedule, builtupArea, rate) {
  const unitRate = Number.isFinite(Number(rate)) && Number(rate) >= 0 ? Number(rate) : 450;
  const budget = roundMoney(Math.max(0, Number(builtupArea) || 0) * unitRate);
  const rows = schedule.map(row => ({ ...row }));
  const eligible = rows.filter(row => isCivilLabourRow(row) && Number(row.qty) > 0);
  const labourWeight = eligible.reduce((sum, row) => sum + Math.max(0, Number(row.labourCost) || 0), 0);
  const weight = row => labourWeight > 0 ? Math.max(0, Number(row.labourCost) || 0) : Number(row.qty);
  const weights = eligible.map(weight);
  const totalWeight = weights.reduce((sum, value) => sum + value, 0);
  let allocated = 0;
  let remainingWeight = totalWeight;
  eligible.forEach((row, index) => {
    const currentWeight = weights[index];
    const remaining = roundMoney(budget - allocated);
    const labour = remainingWeight > 0
      ? Math.min(remaining, roundMoney(remaining * currentWeight / remainingWeight)) : 0;
    row.totalCost += labour - (Number(row.labourCost) || 0);
    row.labourCost = labour;
    allocated = roundMoney(allocated + labour);
    remainingWeight -= currentWeight;
  });
  return { rows, summary: { area: Number(builtupArea) || 0, rate: unitRate, budget, allocated } };
}
