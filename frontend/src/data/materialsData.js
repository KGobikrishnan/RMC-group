// Materials, Concrete Grades, Bricks/Interlock & Mortar Mixes audited from 03-11-2026_BRICK_ESTIMATE_(1).xlsm

export const MATERIALS_STORAGE_KEY = 'rmc_materials_catalog_v1';

export const MATERIAL_CATEGORIES = [
  { id: 'concrete_grade', label: 'Concrete Grades', badge: 'Mix Ratio (C:S:A)' },
  { id: 'cement_brand', label: 'Cement Brands', badge: '50 Kg Bag' },
  { id: 'brick_type', label: 'Bricks & Interlock Blocks', badge: 'Masonry Units' },
  { id: 'mortar_mix', label: 'Mortar & Plastering Mixes', badge: 'CM Ratios' },
  { id: 'raw_material', label: 'Raw Materials & Others', badge: 'Supply Rates' },
];

export const DEFAULT_MATERIALS_CATALOG = [
  // 1. Concrete Grades (Excel 11.BOQ Rows 88-95)
  {
    id: 'grade_m25',
    category: 'concrete_grade',
    name: 'M-25',
    mixRatio: '1:1:2',
    unit: 'm³',
    cementBagsPerM3: 11.088,
    sandCftPerM3: 13.596,
    aggCftPerM3: 27.192,
    rate: 0,
    spec: 'High-strength RCC columns & heavy beams (1:1:2)',
  },
  {
    id: 'grade_m20',
    category: 'concrete_grade',
    name: 'M-20',
    mixRatio: '1:1.5:3',
    unit: 'm³',
    cementBagsPerM3: 8.064,
    sandCftPerM3: 14.832,
    aggCftPerM3: 29.664,
    rate: 0,
    spec: 'Standard RCC footings, plinth beams, roof slab & staircase (1:1.5:3)',
  },
  {
    id: 'grade_m15',
    category: 'concrete_grade',
    name: 'M-15',
    mixRatio: '1:2:4',
    unit: 'm³',
    cementBagsPerM3: 6.336,
    sandCftPerM3: 15.538,
    aggCftPerM3: 31.076,
    rate: 0,
    spec: 'Sill band & lintel concrete beams (1:2:4)',
  },
  {
    id: 'grade_m10',
    category: 'concrete_grade',
    name: 'M-10',
    mixRatio: '1:3:6',
    unit: 'm³',
    cementBagsPerM3: 4.435,
    sandCftPerM3: 16.315,
    aggCftPerM3: 32.63,
    rate: 0,
    spec: 'Sub-base & leveling concrete (1:3:6)',
  },
  {
    id: 'grade_m7_5',
    category: 'concrete_grade',
    name: 'M-7.5',
    mixRatio: '1:4:8',
    unit: 'm³',
    cementBagsPerM3: 3.412,
    sandCftPerM3: 16.733,
    aggCftPerM3: 33.467,
    rate: 0,
    spec: 'Foundation PCC & flooring underbed PCC (1:4:8)',
  },
  {
    id: 'grade_m5',
    category: 'concrete_grade',
    name: 'M-5',
    mixRatio: '1:5:10',
    unit: 'm³',
    cementBagsPerM3: 2.772,
    sandCftPerM3: 16.995,
    aggCftPerM3: 33.99,
    rate: 0,
    spec: 'Lean PCC mud-mat bed (1:5:10)',
  },

  // 2. Cement Brands (50 Kg Bag)
  {
    id: 'cement_dalmia',
    category: 'cement_brand',
    name: 'Dalmia Cement (OPC 53 / PPC)',
    mixRatio: 'OPC 53 / PPC',
    unit: 'Bags',
    rate: 400,
    spec: 'Dalmia Bharat 50 Kg structural cement bag (Excel default ₹400)',
  },
  {
    id: 'cement_ultratech',
    category: 'cement_brand',
    name: 'UltraTech Cement (OPC 53 / PPC)',
    mixRatio: 'OPC 53 / PPC',
    unit: 'Bags',
    rate: 415,
    spec: 'UltraTech 50 Kg high-strength cement bag',
  },
  {
    id: 'cement_ramco',
    category: 'cement_brand',
    name: 'Ramco Supergrade (PPC / OPC 53)',
    mixRatio: 'PPC / OPC 53',
    unit: 'Bags',
    rate: 395,
    spec: 'Ramco Cements 50 Kg bag for RCC & plastering',
  },
  {
    id: 'cement_chettinad',
    category: 'cement_brand',
    name: 'Chettinad Cement (OPC 53 / PPC)',
    mixRatio: 'OPC 53 / PPC',
    unit: 'Bags',
    rate: 390,
    spec: 'Chettinad 50 Kg bag for masonry & structural RCC',
  },
  {
    id: 'cement_coromandel',
    category: 'cement_brand',
    name: 'Coromandel King (PPC / OPC 53)',
    mixRatio: 'PPC / OPC 53',
    unit: 'Bags',
    rate: 395,
    spec: 'India Cements Coromandel King 50 Kg bag',
  },
  {
    id: 'cement_acc',
    category: 'cement_brand',
    name: 'ACC Cement (OPC 53 / Suraksha)',
    mixRatio: 'OPC 53 / PPC',
    unit: 'Bags',
    rate: 410,
    spec: 'ACC 50 Kg structural & plastering cement bag',
  },
  {
    id: 'cement_ambuja',
    category: 'cement_brand',
    name: 'Ambuja Cement (PPC)',
    mixRatio: 'PPC',
    unit: 'Bags',
    rate: 405,
    spec: 'Ambuja Plus / Kawach 50 Kg bag',
  },
  {
    id: 'cement_jsw',
    category: 'cement_brand',
    name: 'JSW Cement (PSC / OPC 53)',
    mixRatio: 'PSC / OPC 53',
    unit: 'Bags',
    rate: 385,
    spec: 'JSW Green / Concreel HD 50 Kg bag',
  },
  {
    id: 'cement_sankar',
    category: 'cement_brand',
    name: 'Sankar Sakthi Cement (PPC)',
    mixRatio: 'PPC',
    unit: 'Bags',
    rate: 385,
    spec: 'India Cements Sankar Sakthi 50 Kg bag',
  },

  // 3. Bricks & Interlock Blocks (Excel 11.BOQ & DATA SHEET)
  {
    id: 'brick_chamber',
    category: 'brick_type',
    name: 'Red Chamber Brick (9" × 4.25" × 3")',
    mixRatio: '12 Nos/CFT',
    unit: 'Nos',
    nosPerCft: 12,
    rate: 7,
    spec: 'First class burnt clay chamber bricks for 9" & 4.5" superstructure walls',
  },
  {
    id: 'brick_flyash',
    category: 'brick_type',
    name: 'Flyash Brick (9" × 4.25" × 3")',
    mixRatio: '12 Nos/CFT',
    unit: 'Nos',
    nosPerCft: 12,
    rate: 7,
    spec: 'High-compressive flyash bricks for basement & plinth masonry',
  },
  {
    id: 'brick_interlock',
    category: 'brick_type',
    name: 'Interlock Brick (8" × 6" × 4")',
    mixRatio: '9 Nos/CFT',
    unit: 'Nos',
    nosPerCft: 9,
    rate: 28,
    spec: 'Compressed soil-cement interlocking blocks for mortarless/low-mortar walls',
  },
  {
    id: 'brick_solid_block',
    category: 'brick_type',
    name: 'Solid Concrete Block (16" × 8" × 6")',
    mixRatio: '2.25 Nos/CFT',
    unit: 'Nos',
    nosPerCft: 2.25,
    rate: 45,
    spec: 'Heavy-duty solid concrete blocks for compound & load-bearing walls',
  },
  {
    id: 'brick_aac',
    category: 'brick_type',
    name: 'AAC Lightweight Block (24" × 8" × 8")',
    mixRatio: '1.125 Nos/CFT',
    unit: 'Nos',
    nosPerCft: 1.125,
    rate: 65,
    spec: 'Autoclaved aerated concrete thermal-insulated partition blocks',
  },

  // 3. Mortar & Plastering Mixes (Excel 11.BOQ)
  {
    id: 'mortar_brick_1_6',
    category: 'mortar_mix',
    name: 'Brickwork Mortar (1:6)',
    mixRatio: '1:6',
    unit: 'm³',
    cementBagsPerM3: 7.5,
    sandCftPerM3: 50,
    rate: 0,
    spec: 'Cement & M-Sand mortar for brickwork and 2.5" tile underbed',
  },
  {
    id: 'mortar_plaster_1_6',
    category: 'mortar_mix',
    name: 'Wall Plastering Mortar (1:6)',
    mixRatio: '1:6',
    unit: 'm³',
    cementBagsPerM3: 7.5,
    sandCftPerM3: 50,
    rate: 0,
    spec: 'Cement & P-Sand mortar for internal & external wall plastering',
  },
  {
    id: 'mortar_ceiling_1_3',
    category: 'mortar_mix',
    name: 'Ceiling Plastering Mortar (1:3)',
    mixRatio: '1:3',
    unit: 'm³',
    cementBagsPerM3: 11.08,
    sandCftPerM3: 40.79,
    rate: 0,
    spec: 'Rich CM 1:3 P-Sand mortar for ceiling plastering',
  },

  // 4. Raw Materials & Others (Excel DATA SHEET & 11.BOQ)
  {
    id: 'raw_cement',
    category: 'raw_material',
    name: 'OPC / PPC 53 Grade Cement',
    mixRatio: '50 Kg Bag',
    unit: 'Bags',
    rate: 400,
    spec: 'Dalmia / UltraTech 53 Grade structural cement',
  },
  {
    id: 'raw_steel',
    category: 'raw_material',
    name: 'Fe550D TMT Reinforcement Steel',
    mixRatio: 'ISI TMT',
    unit: 'Kg',
    rate: 90,
    spec: 'ARS / Tata Tiscon / JSW Fe550D ductile rebar',
  },
  {
    id: 'raw_msand',
    category: 'raw_material',
    name: 'Manufactured Sand (M-Sand)',
    mixRatio: 'Zone II',
    unit: 'CFT',
    rate: 63,
    spec: 'Double-washed M-Sand for concrete & brick masonry',
  },
  {
    id: 'raw_psand',
    category: 'raw_material',
    name: 'Plastering Sand (P-Sand)',
    mixRatio: 'Fine Sifted',
    unit: 'CFT',
    rate: 73,
    spec: 'Fine graded P-Sand for smooth wall & ceiling plastering',
  },
  {
    id: 'raw_aggregate',
    category: 'raw_material',
    name: '20mm Blue Metal Aggregate',
    mixRatio: 'Crushed Granite',
    unit: 'CFT',
    rate: 58,
    spec: 'Hard 20mm graded blue metal for PCC & RCC',
  },
  {
    id: 'raw_gravel',
    category: 'raw_material',
    name: 'Quarry Gravel / Morrum',
    mixRatio: 'Filling',
    unit: 'CFT',
    rate: 22,
    spec: 'Selected quarry gravel for basement filling & consolidation',
  },
  {
    id: 'raw_lime',
    category: 'raw_material',
    name: 'Slaked Lime (Terrace Surkhi)',
    mixRatio: 'Weathering',
    unit: 'Bags',
    rate: 180,
    spec: 'Shell/hydrated lime for terrace weathering course',
  },
  {
    id: 'raw_brickbat',
    category: 'raw_material',
    name: 'Brickbat Aggregate (Terrace Surkhi)',
    mixRatio: 'Surkhi',
    unit: 'CFT',
    rate: 74,
    spec: 'Broken burnt clay brickbat for terrace waterproofing slope',
  },
  {
    id: 'raw_tile_paste',
    category: 'raw_material',
    name: 'Araldite & Tile Adhesive Paste',
    mixRatio: 'Adhesive',
    unit: 'Sq.ft',
    rate: 15,
    spec: 'Polymer tile adhesive & epoxy for wall dadoing, skirting & granite',
  },
];

export function loadMaterialsCatalog() {
  try {
    const raw = localStorage.getItem(MATERIALS_STORAGE_KEY);
    if (!raw) return DEFAULT_MATERIALS_CATALOG;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_MATERIALS_CATALOG;
    // Merge any newly added default cement brands if missing from older saved catalog
    const hasCementBrand = parsed.some((m) => m.category === 'cement_brand');
    if (!hasCementBrand) {
      const defaultBrands = DEFAULT_MATERIALS_CATALOG.filter((m) => m.category === 'cement_brand');
      return [...parsed, ...defaultBrands];
    }
    return parsed;
  } catch {
    return DEFAULT_MATERIALS_CATALOG;
  }
}

export function saveMaterialsCatalog(list) {
  try {
    localStorage.setItem(MATERIALS_STORAGE_KEY, JSON.stringify(list));
  } catch (err) {
    console.error('Failed to save materials catalog:', err);
  }
}

