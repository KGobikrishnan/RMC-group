import { isParanSlab } from '../../../shared/slabKinds.js';

export function measurementBlocks(estimate) {
  const n = v => (Number(v) || 0).toLocaleString('en-IN', { maximumFractionDigits: 3 });
  return [
    { title: 'Floor areas', headers: ['Floor', 'Length (ft)', 'Breadth (ft)', 'Area (sq.ft)'],
      rows: (estimate.floorItems || []).map(r => [r.name || r.level || r.id, n(r.length), n(r.breadth), n(r.computedArea)]) },
    { title: 'Footing measurements', headers: ['Type', 'Nos', 'Footing L (ft)', 'Footing B (ft)', 'Footing D (ft)', 'Exc. depth (ft)', 'PCC depth (ft)', 'Col L (ft)', 'Col B (ft)', 'Col D (ft)', 'Excavation (CFT)', 'Concrete (CFT)'],
      rows: (estimate.itemizedFootings || []).map(r => [r.name || r.footingType || r.id, n(r.nos), n(r.footingL), n(r.footingB), n(r.footingD), n(r.depth), n(r.pccDepth), n(r.colL), n(r.colB), n(r.colD), n(r.excavationCft), n(r.footingConcreteCft)]) },
    { title: 'Plinth beams', headers: ['Beam', 'Length (ft)', 'Exc. width (ft)', 'Exc. depth (ft)', 'Conc. length (ft)', 'Conc. width (ft)', 'Conc. depth (ft)', 'Excavation (CFT)', 'Concrete (CFT)'],
      rows: (estimate.itemizedPlinthBeams || []).map(r => [r.name || r.id, n(r.length), n(r.excavationB), n(r.excavationD), n(r.concreteLength), n(r.concreteB), n(r.concreteD), n(r.excCft), n(r.concCft)]) },
    { title: 'Brickwork walls', headers: ['Wall', 'Length (ft)', 'Thickness (ft)', 'Height (ft)', 'Volume (CFT)'],
      rows: (estimate.itemizedWalls || []).map(r => [r.name || r.id, n(r.length), n(r.breadth), n(r.height), n(r.volumeCft)]) },
    { title: 'Opening deductions', headers: ['Opening', 'Nos', 'Width (ft)', 'Thickness (ft)', 'Height (ft)', 'Deduction (CFT)'],
      rows: (estimate.itemizedOpenings || []).map(r => [r.name || r.id, n(r.nos), n(r.width), n(r.thickness), n(r.height), n(r.deductionCft)]) },
    { title: 'Room plastering measurements', headers: ['Space', 'Length (ft)', 'Breadth (ft)', 'Height (ft)', 'Ceiling (sq.ft)', 'Wall (sq.ft)'],
      rows: (estimate.itemizedRooms || []).map(r => [r.name, n(r.length), n(r.breadth), n(r.height), n(r.ceilingArea), n(r.wallArea)]) },
    { title: 'Outer plastering surfaces', headers: ['Surface', 'Length (ft)', 'Height (ft)', 'Faces', 'Area (sq.ft)'],
      rows: (estimate.itemizedOuterSurfaces || []).map(r => [r.name, n(r.length), n(r.height), n(r.multiplier), n(r.area)]) },
    { title: 'Lofts, sunshades and counter slabs', headers: ['Description', 'Length (ft)', 'Breadth (ft)', 'Depth (ft)', 'Area (sq.ft)', 'Volume (CFT)'],
      rows: (estimate.itemizedSlabs || []).filter(r => !isParanSlab(r)).map(r => [r.name, n(r.length), n(r.breadth), n(r.depth), n(r.areaSqft), n(r.volumeCft)]) },
    { title: 'Paran slabs', headers: ['Description', 'Length (ft)', 'Breadth (ft)', 'Thickness (ft)', 'Faces', 'Area (sq.ft)', 'Volume (CFT)'],
      rows: (estimate.itemizedSlabs || []).filter(isParanSlab).map(r => [r.name, n(r.length), n(r.breadth), n(r.depth), n(r.faces), n(r.areaSqft), n(r.volumeCft)]) },
    { title: 'Wall cladding and dado', headers: ['Surface', 'Length (ft)', 'Height (ft)', 'Area (sq.ft)'],
      rows: (estimate.tileCladdingItems || []).map(r => [r.name, n(r.length), n(r.height), n(r.area)]) },
    { title: 'Doors and windows', headers: ['Description', 'Nos', 'Length (ft)', 'Height (ft)', 'Area (sq.ft)'],
      rows: (estimate.itemizedJoinery || []).map(r => [r.name || r.description || r.id, n(r.nos), r.linkedOpeningCount && !r.length ? 'Mixed' : n(r.length), r.linkedOpeningCount && !r.height ? 'Mixed' : n(r.height), n(r.area)]) },
    { title: 'Other measured works', headers: ['Work', 'Quantity', 'Unit'],
      rows: (estimate.boqSchedule || []).filter(r => Number(r.qty) > 0 &&
        !(r.category === 'joinery_painting' && (estimate.itemizedJoinery || []).some(j => r.item === (j.name || 'Door / Window Joinery'))))
        .map(r => [r.item, n(r.qty), r.unit]) },
  ];
}

export function measurementTotals(block) {
  const format = n => n.toLocaleString('en-IN', { maximumFractionDigits: 3 });
  const columns = block.headers.map((h,i) => /area|volume|excavation|concrete|deduction|ceiling|wall/i.test(h) && i > 0 ? i : -1).filter(i => i >= 0);
  if (block.title === 'Other measured works') {
    const totals = new Map();
    for (const row of block.rows) {
      const qty = Number(String(row[1]).replace(/,/g,'')) || 0;
      totals.set(row[2], (totals.get(row[2]) || 0) + qty);
    }
    return [...totals].map(([unit, qty]) => `Total ${unit}: ${format(qty)}`);
  }
  return columns.map(i => {
    const total = block.rows.reduce((sum,row) => sum + (Number(String(row[i]).replace(/,/g,'')) || 0), 0);
    return `${block.headers[i]}: ${format(total)}`;
  });
}
