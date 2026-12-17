const round = n => Math.round((n + Number.EPSILON) * 100) / 100;

export const LABOUR_GROUPS = [
  { key: 'civil', title: 'Foundation & Substructure Works to Staircase Works', unit: 'sq.ft', basis: 'Built-up area' },
  { key: 'mep', title: 'Electrical & Plumbing Works', unit: 'sq.ft', basis: 'Built-up area' },
  { key: 'joinery', title: 'Doors & Windows Joinery', unit: 'piece', basis: 'Joinery pieces' },
  { key: 'tiles', title: 'Tiles & Granite Work', unit: 'sq.ft', basis: 'Measured tile and granite area' },
  { key: 'painting', title: 'Painting Work', unit: 'sq.ft', basis: 'Built-up area' },
  { key: 'additional', title: 'Additional / External Works', unit: 'sq.ft', basis: 'Built-up area' },
];

export function groupKey(row) {
  if (!row.section && ['foundation', 'plinth', 'masonry', 'plastering', 'rcc'].includes(row.category)) return 'civil';
  if (['Foundation & Substructure Works', 'Plinth Beams & Basement Works',
    'Superstructure Brickwork, Plastering & RCC', 'Staircase Works'].includes(row.section)) return 'civil';
  if (row.section === 'Electrical & Plumbing Works' || row.category === 'mep') return 'mep';
  if (row.section === 'Doors & Windows Joinery') return 'joinery';
  if (row.section === 'Painting Work' || row.category === 'painting') return 'painting';
  if (row.category === 'additional' || row.section === 'Additional / External Works') return 'additional';
  if (row.section === 'Tiles & Granite Work' || (row.category === 'staircase_tiles' && !row.section) || /^(Tile Work -|Granite -)/.test(row.item || '')) return 'tiles';
  return null;
}

export function labourActivityBasis(row) {
  return groupKey(row) === 'joinery' && Number(row.pieceCount) > 0
    ? { quantity: Number(row.pieceCount), unit: 'piece' }
    : { quantity: Math.max(0, Number(row.qty) || 0), unit: row.unit || 'unit' };
}

export function applyActivityRates(schedule, settings = {}, overrides = {}) {
  return schedule.map(source => {
    const row = { ...source };
    const key = groupKey(row);
    const enabled = key === 'civil' ? settings.civil?.enabled !== false : Boolean(settings[key]?.enabled);
    const value = overrides[`${row.category}:${row.item}`];
    const basis = labourActivityBasis(row).quantity;
    if (!key || !enabled || basis <= 0 || value == null || value === '' ||
        !Number.isFinite(Number(value)) || Number(value) < 0) return row;
    if (key === 'tiles' && row.item === 'Granite - Steps (Staircase)' && row.materialCost === 0) {
      row.materialCost += Number(row.labourCost) || 0;
      row.labourCost = 0;
    }
    const labour = round(basis * Number(value));
    row.totalCost += labour - (Number(row.labourCost) || 0);
    row.labourCost = labour;
    return row;
  });
}

function tileArea(row) {
  if (/Paste|Mortar/.test(row.item || '')) return 0;
  if (row.unit === 'RFT') return Math.max(0, Number(row.qty) || 0) * 4 / 12;
  return /sq\.?(ft|\.ft)/i.test(row.unit || '') ? Math.max(0, Number(row.qty) || 0) : 0;
}

// A group rate defines a single labour budget, allocated to its measured rows.
export function applyGroupLabour(schedule, settings = {}, builtupArea = 0) {
  const rows = schedule.map(row => ({ ...row }));
  const summary = {};
  for (const group of LABOUR_GROUPS) {
    const members = rows.filter(row => groupKey(row) === group.key);
    if (group.key === 'tiles' && settings.tiles?.enabled &&
        settings.tiles.rate !== '' && settings.tiles.rate != null &&
        Number.isFinite(Number(settings.tiles.rate)) && Number(settings.tiles.rate) >= 0) {
      // The legacy granite steps rate includes the granite supply.
      for (const row of members.filter(item => item.item === 'Granite - Steps (Staircase)')) {
        row.materialCost += Number(row.labourCost) || 0;
        row.labourCost = 0;
      }
    }
    const eligible = members.filter(row => Number(row.qty) > 0);
    const basis = group.key === 'joinery'
      ? eligible.reduce((sum, row) => sum + Math.max(0, Number(row.pieceCount) || 0), 0)
      : group.key === 'tiles' ? eligible.reduce((sum, row) => sum + tileArea(row), 0)
      : Math.max(0, Number(builtupArea) || 0);
    const original = members.reduce((sum, row) => sum + (Number(row.labourCost) || 0), 0);
    const config = settings[group.key] || {};
    const valid = config.rate !== '' && config.rate != null && Number.isFinite(Number(config.rate)) && Number(config.rate) >= 0;
    const enabled = Boolean(config.enabled) && valid;
    const suggestedRate = basis > 0 ? round(original / basis) : 0;
    const rate = valid ? Number(config.rate) : suggestedRate;
    let allocated = 0;
    const target = round(basis * rate);
    if (enabled && basis > 0) {
      const weights = eligible.map(row => group.key === 'joinery' ? Math.max(0, Number(row.pieceCount) || 0)
        : group.key === 'tiles' ? tileArea(row) : Math.max(0, Number(row.labourCost) || 0));
      let remainingWeight = weights.reduce((a, b) => a + b, 0);
      if (!remainingWeight) weights.forEach((_, i) => { weights[i] = Number(eligible[i].qty) || 0; });
      remainingWeight = weights.reduce((a, b) => a + b, 0);
      eligible.forEach((row, i) => {
        const labour = remainingWeight > 0 ? Math.min(round(target - allocated), round((target - allocated) * weights[i] / remainingWeight)) : 0;
        row.totalCost += labour - (Number(row.labourCost) || 0);
        row.labourCost = labour;
        allocated = round(allocated + labour);
        remainingWeight -= weights[i];
      });
    }
    summary[group.key] = { basis, rate, suggestedRate, enabled, labourCost: enabled && basis > 0
      ? allocated : original, target: enabled ? target : original };
  }
  return { rows, summary };
}
