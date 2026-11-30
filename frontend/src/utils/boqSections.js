export const BOQ_SECTION_ORDER = [
  'Foundation & Substructure Works',
  'Plinth Beams & Basement Works',
  'Superstructure Brickwork, Plastering & RCC',
  'Staircase Works',
  'Electrical & Plumbing Works',
  'Doors & Windows Joinery',
  'Tiles & Granite Work',
  'Painting Work',
  'Additional / External Works',
];

const CATEGORY_TO_SECTION = {
  foundation: 'Foundation & Substructure Works',
  plinth: 'Plinth Beams & Basement Works',
  masonry: 'Superstructure Brickwork, Plastering & RCC',
  plastering: 'Superstructure Brickwork, Plastering & RCC',
  rcc: 'Superstructure Brickwork, Plastering & RCC',
  staircase: 'Staircase Works',
  staircase_tiles: 'Tiles & Granite Work',
  mep: 'Electrical & Plumbing Works',
  joinery: 'Doors & Windows Joinery',
  tiles: 'Tiles & Granite Work',
  painting: 'Painting Work',
  additional: 'Additional / External Works',
};

/**
 * Group flat BOQ rows into ordered sections with precomputed section subtotals.
 */
export function groupBoqBySection(boqItems = []) {
  const buckets = new Map();
  for (const title of BOQ_SECTION_ORDER) {
    buckets.set(title, []);
  }

  for (const item of boqItems) {
    const title = item.section || CATEGORY_TO_SECTION[item.category] || 'Additional / External Works';
    if (!buckets.has(title)) buckets.set(title, []);
    buckets.get(title).push(item);
  }

  const sections = [];
  for (const [title, items] of buckets.entries()) {
    if (items.length === 0) continue;
    const subtotalMaterial = items.reduce((s, r) => s + (Number(r.materialCost) || 0), 0);
    const subtotalLabour = items.reduce((s, r) => s + (Number(r.labourCost) || 0), 0);
    const subtotalTotal = items.reduce((s, r) => s + (Number(r.totalCost) || 0), 0);
    sections.push({
      sectionIndex: sections.length + 1,
      title,
      items,
      subtotalMaterial,
      subtotalLabour,
      subtotalTotal,
    });
  }
  return sections;
}

export const BOM_SECTION_ORDER = [
  'Foundation Works',
  'Plinth & Basement Works',
  'Superstructure Masonry & Plastering',
  'RCC Frame & Slab',
  'Tiles Mortar, Staircase & Terrace',
];

/**
 * Group detailed BOM rows into ordered sections with per-material subtotals.
 */
export function groupBomBySection(bomItems = []) {
  const buckets = new Map();
  for (const title of BOM_SECTION_ORDER) {
    buckets.set(title, []);
  }

  for (const item of bomItems) {
    const title = item.section || 'Other Works';
    if (!buckets.has(title)) buckets.set(title, []);
    buckets.get(title).push(item);
  }

  const sumField = (items, field) => items.reduce((s, r) => s + (Number(r[field]) || 0), 0);
  const sections = [];
  for (const [title, items] of buckets.entries()) {
    if (items.length === 0) continue;
    sections.push({
      sectionIndex: sections.length + 1,
      title,
      items,
      subtotals: {
        cementBags: sumField(items, 'cementBags'),
        steelKg: sumField(items, 'steelKg'),
        brickNos: sumField(items, 'brickNos'),
        msandCft: sumField(items, 'msandCft'),
        psandCft: sumField(items, 'psandCft'),
        aggregateCft: sumField(items, 'aggregateCft'),
        limeBags: sumField(items, 'limeBags'),
        totalPrice: sumField(items, 'totalPrice'),
      },
    });
  }
  return sections;
}
