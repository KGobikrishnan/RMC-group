const money = value => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

export function priceBoqRow(row, marginPct = 0) {
  const qty = Number(row.qty) || 0;
  const cost = money(row.unitRateOverride ?? (qty > 0 ? row.totalCost / qty : 0));
  const rate = money(cost * (1 + Number(marginPct) / 100));
  return { cost, costAmount: money(cost * qty), rate, amount: money(rate * qty) };
}
