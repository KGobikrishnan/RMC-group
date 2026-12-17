export const LABOUR_TRADES = [
  { key: 'mason', label: 'Mason / Kothanar', unit: 'Sq.ft' },
  { key: 'tiler', label: 'Tile mason', unit: 'Sq.ft' },
  { key: 'painter', label: 'Painter', unit: 'Sq.ft' },
  { key: 'electrician', label: 'Electrician', unit: 'Sq.ft' },
  { key: 'plumber', label: 'Plumber', unit: 'Sq.ft' },
  { key: 'carpenter', label: 'Carpenter', unit: 'Piece' },
];

function tradeFor(row) {
  if (row.section === 'Doors & Windows Joinery') return 'carpenter';
  if (row.section === 'Painting Work') return 'painter';
  if (row.category === 'mep') return 'mep';
  if (row.category === 'staircase_tiles' && (
    row.section === 'Tiles & Granite Work' || /^(Tile Work -|Granite -)/.test(row.item)
  ) && !/Paste|Mortar/.test(row.item)) return 'tiler';
  if (['foundation', 'plinth', 'masonry', 'plastering', 'rcc'].includes(row.category)
    || /^Staircase - (Brickwork|Concrete)/.test(row.item)) return 'mason';
  return null;
}

// Square-foot contracts use the project's total built-up area. Allocate each
// trade's contract across its work rows in proportion to existing labour costs.
export function applyTradeLabour(schedule, configured = {}, builtupArea = 0) {
  const rates = Object.fromEntries(LABOUR_TRADES.map(({ key }) => {
    const v = configured?.[key];
    return [key, v !== '' && v != null && Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : null];
  }));
  const active = Object.values(rates).some(rate => rate !== null);
  const rows = schedule.map(row => ({ ...row }));
  if (rates.tiler !== null) {
    // The legacy staircase granite row carries its entire granite rate as labour.
    // Retain that amount as the granite allowance when pricing installation separately.
    for (const row of rows.filter(item => item.item === 'Granite - Steps (Staircase)')) {
      row.materialCost += row.labourCost;
      row.labourCost = 0;
    }
  }
  const groups = Object.fromEntries(LABOUR_TRADES.map(({ key }) => [key, []]));
  for (const row of rows) {
    const trade = tradeFor(row);
    if (trade === 'mep') {
      groups.electrician.push({ row, weight: Number(row.labourCost || 0) / 2 });
      groups.plumber.push({ row, weight: Number(row.labourCost || 0) / 2 });
    } else if (trade) groups[trade].push({ row, weight: Number(row.labourCost || 0),
      areaWeight: Number(row.qty || 0) * (row.unit === 'RFT' ? 4 / 12 : 1) });
  }
  const summary = {};
  const mepTargets = new Map();
  for (const { key } of LABOUR_TRADES) {
    const entries = groups[key].filter(({ row }) => row.qty > 0);
    const base = entries.reduce((sum, entry) => sum + entry.weight, 0);
    const areaWeight = entries.reduce((sum, entry) => sum + (entry.areaWeight || 0), 0);
    const basis = key === 'carpenter'
      ? entries.reduce((sum, { row }) => sum + (Number(row.pieceCount) || 0), 0)
      : builtupArea;
    const suggestedRate = basis > 0 ? base / basis : 0;
    const target = rates[key] === null || !entries.length ? base : basis * rates[key];
    summary[key] = { suggestedRate, basis, labourCost: target, rate: rates[key] };
    if (rates[key] === null || !entries.length) continue;
    for (const entry of entries) {
      const allocation = key === 'carpenter' && basis > 0
        ? (Number(entry.row.pieceCount) || 0) * rates[key]
        : key === 'tiler' && areaWeight > 0 ? target * entry.areaWeight / areaWeight
        : base > 0 ? target * entry.weight / base : target / entries.length;
      if (key === 'electrician' || key === 'plumber') {
        const values = mepTargets.get(entry.row) || { electrician: entry.weight, plumber: entry.weight };
        values[key] = allocation;
        mepTargets.set(entry.row, values);
      } else {
        entry.row.totalCost += allocation - Number(entry.row.labourCost || 0);
        entry.row.labourCost = allocation;
      }
    }
  }
  for (const [row, values] of mepTargets) {
    const labour = values.electrician + values.plumber;
    row.totalCost += labour - row.labourCost;
    row.labourCost = labour;
  }
  return { rows, summary, active };
}
