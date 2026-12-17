import { DEFAULT_MATERIALS_CATALOG } from '../data/materialsData';
import { format2Dec } from '../utils/formatting';
import { NumberInput } from './NumberInput';
import { getOpeningKind, nextOpeningName } from '../../../shared/openingKinds.js';
import { isParanSlab } from '../../../shared/slabKinds.js';
import { 
  Building2, 
  Layers, 
  PlusCircle, 
  Trash2, 
  Info,
  Maximize2,
  Compass,
  Box,
  Hammer,
  Paintbrush,
} from 'lucide-react';

function MortarVolumeInput({ value, fraction, onChange }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
      <label className="mb-1 block font-semibold text-slate-700">Mortar volume (% of masonry)</label>
      <input type="number" min="0" max="100" step="0.1" value={value ?? ''} onChange={onChange}
        placeholder="Auto from brick size" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2" />
      <span className="mt-1 block text-slate-500">
        {fraction == null ? 'Enter the verified percentage for this block.' : `Effective: ${(fraction * 100).toFixed(2)}%. Leave blank for standard brick dimensions.`}
      </span>
    </div>
  );
}

function createNextLocalId(prefix, rows) {
  let index = rows.length;
  while (rows.some((row) => row.id === `${prefix}-${index}`)) index += 1;
  return `${prefix}-${index}`;
}

function MaterialSelectDropdown({ label, category, value, onChange, materialsCatalog, defaultLabel }) {
  const list = (Array.isArray(materialsCatalog) && materialsCatalog.length > 0 ? materialsCatalog : DEFAULT_MATERIALS_CATALOG)
    .filter((m) => m.category === category);
  if (!onChange) return null;
  return (
    <div className="flex items-center gap-1.5 bg-[#faf6fc] border border-[#e9dfee] rounded-xl px-2.5 py-1.5 text-xs max-w-full">
      <span className="text-[10px] font-bold text-[#7e578d] uppercase whitespace-nowrap shrink-0">{label}:</span>
      <select
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        className="bg-transparent font-bold text-[#49225B] text-xs outline-none cursor-pointer min-w-0 max-w-full sm:max-w-[190px] truncate"
      >
        <option value="">{defaultLabel || 'Excel Default'}</option>
        {list.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}{m.mixRatio ? ` (${m.mixRatio})` : ''}
          </option>
        ))}
      </select>
    </div>
  );
}
/**
 * MODULE 1: Total Built-Up Area
 */
export function TotalAreaModule({ builtup, updateBuiltup }) {
  const handleFloorChange = (idx, field, val) => {
    const newFloors = [...builtup.floors];
    newFloors[idx] = { ...newFloors[idx], [field]: parseFloat(val) || 0 };
    newFloors[idx].area = (newFloors[idx].length || 0) * (newFloors[idx].breadth || 0);
    const totalArea = newFloors.reduce((acc, f) => acc + (f.area || 0), 0);
    updateBuiltup({
      ...builtup,
      floors: newFloors,
      totalContractArea: totalArea,
    });
  };

  const addFloor = () => {
    const nextNum = builtup.floors.length + 1;
    const newFloors = [
      ...builtup.floors,
      { id: String(Date.now()), name: `Floor ${nextNum}`, length: 0, breadth: 0, area: 0 }
    ];
    const totalArea = newFloors.reduce((acc, f) => acc + (f.area || 0), 0);
    updateBuiltup({
      ...builtup,
      floors: newFloors,
      totalContractArea: totalArea
    });
  };

  const removeFloor = (idx) => {
    if (builtup.floors.length <= 1) return;
    const newFloors = builtup.floors.filter((_, i) => i !== idx);
    const totalArea = newFloors.reduce((acc, f) => acc + (f.area || 0), 0);
    updateBuiltup({
      ...builtup,
      floors: newFloors,
      totalContractArea: totalArea
    });
  };

  const totalArea = builtup.floors.reduce((acc, f) => acc + ((f.length || 0) * (f.breadth || 0)), 0);

  return (
    <div className="p-4 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-5 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
            <Maximize2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">1. Total Built-Up Area (AutoCAD Outer-to-Outer)</h3>
            <p className="text-xs text-slate-500">Floor-wise outer length and breadth measurements</p>
          </div>
        </div>
        <button
          onClick={addFloor}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-blue-600 bg-blue-50 hover:bg-blue-100:bg-blue-900/40 rounded-xl transition-colors"
        >
          <PlusCircle className="w-4 h-4" />
          Add Floor
        </button>
      </div>

      {/* Mobile Card View (no horizontal scroll) */}
      <div className="sm:hidden space-y-3">
        {builtup.floors.map((floor, idx) => {
          const floorArea = (floor.length || 0) * (floor.breadth || 0);
          return (
            <div key={floor.id || idx} className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={floor.name}
                  onChange={(e) => {
                    const newFloors = [...builtup.floors];
                    newFloors[idx].name = e.target.value;
                    updateBuiltup({ ...builtup, floors: newFloors });
                  }}
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-bold rounded-lg border border-slate-200 bg-white text-slate-900"
                />
                <span className="font-black text-blue-600 whitespace-nowrap">{format2Dec(floorArea)} Sq.ft</span>
                {builtup.floors.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeFloor(idx)}
                    className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-slate-500 block mb-1">Length (ft)</label>
                  <NumberInput
                    type="number"
                    step="0.5"
                    value={floor.length}
                    onChange={(e) => handleFloorChange(idx, 'length', e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-bold rounded-lg border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500 block mb-1">Breadth (ft)</label>
                  <NumberInput
                    type="number"
                    step="0.5"
                    value={floor.breadth}
                    onChange={(e) => handleFloorChange(idx, 'breadth', e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-bold rounded-lg border border-slate-200 bg-white"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 font-bold text-slate-500 uppercase bg-slate-50/60">
              <th className="py-2.5 px-3">Floor Level</th>
              <th className="py-2.5 px-3">Outer Length (ft)</th>
              <th className="py-2.5 px-3">Outer Breadth (ft)</th>
              <th className="py-2.5 px-3 text-right">Floor Area (Sq.ft)</th>
              <th className="py-2.5 px-3 text-center">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-medium">
            {builtup.floors.map((floor, idx) => {
              const floorArea = (floor.length || 0) * (floor.breadth || 0);
              return (
                <tr key={floor.id || idx} className="hover:bg-slate-50/50:bg-slate-800/30">
                  <td className="py-2 px-3">
                    <input
                      type="text"
                      value={floor.name}
                      onChange={(e) => {
                        const newFloors = [...builtup.floors];
                        newFloors[idx].name = e.target.value;
                        updateBuiltup({ ...builtup, floors: newFloors });
                      }}
                      className="w-36 px-2.5 py-1 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-900"
                    />
                  </td>
                  <td className="py-2 px-3">
                    <NumberInput
                      type="number"
                      step="0.5"
                      value={floor.length}
                      onChange={(e) => handleFloorChange(idx, 'length', e.target.value)}
                      className="w-28 px-2.5 py-1 text-xs font-bold rounded-lg border border-slate-200 bg-white text-slate-900"
                    />
                  </td>
                  <td className="py-2 px-3">
                    <NumberInput
                      type="number"
                      step="0.5"
                      value={floor.breadth}
                      onChange={(e) => handleFloorChange(idx, 'breadth', e.target.value)}
                      className="w-28 px-2.5 py-1 text-xs font-bold rounded-lg border border-slate-200 bg-white text-slate-900"
                    />
                  </td>
                  <td className="py-2 px-3 text-right font-extrabold text-blue-600 text-sm">
                    {format2Dec(floorArea)} sq.ft
                  </td>
                  <td className="py-2 px-3 text-center">
                    <button
                      onClick={() => removeFloor(idx)}
                      disabled={builtup.floors.length <= 1}
                      className="p-1 text-slate-400 hover:text-red-500 disabled:opacity-30 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="p-3.5 rounded-xl bg-gradient-to-r from-blue-500/10 to-indigo-500/10 border border-blue-500/20 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="text-xs text-slate-600 flex items-center gap-2">
          <Info className="w-4 h-4 text-blue-500" />
          <span>Ground floor outer area is used as reference for plinth backfilling.</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-500 uppercase">Total Built-Up Area:</span>
          <span className="text-lg font-black text-blue-600">
            {format2Dec(totalArea)} Sq.ft
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * MODULE 2: Footing & Column Schedule
 */
export function FootingModule({ footings, updateFootings, estimate, materialsCatalog, materialSelections, updateMaterialSelection }) {
  const handleFootingChange = (idx, field, val) => {
    const newFootings = [...footings];
    newFootings[idx] = { 
      ...newFootings[idx], 
      [field]: field === 'id' || field === 'colId' ? val : (val === '' ? '' : (isNaN(val) ? val : parseFloat(val)))
    };
    updateFootings(newFootings);
  };

  const addFootingRow = () => {
    const num = footings.length + 1;
    const newRow = {
      id: `f${num}`,
      colId: `c${num}`,
      nos: 0,
      colL: 0.75,
      colB: 1.25,
      colD: 5.0,
      footingL: 4.5,
      footingB: 4.5,
      footingD: 1.5,
      depth: 5.0,
      pccDepth: 0.5
    };
    updateFootings([...footings, newRow]);
  };

  const removeFootingRow = (idx) => {
    if (footings.length <= 1) return;
    updateFootings(footings.filter((_, i) => i !== idx));
  };

  return (
    <div className="p-5 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-5 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">2. Footing & Column Schedule</h3>
            <p className="text-xs text-slate-500">Nos, Column size (L x B x D), Footing size (L x B x D), Excavation Depth & PCC Bed</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MaterialSelectDropdown
            label="PCC"
            category="concrete_grade"
            value={materialSelections?.pccGradeId}
            onChange={updateMaterialSelection ? (v) => updateMaterialSelection('pccGradeId', v) : null}
            materialsCatalog={materialsCatalog}
            defaultLabel="M-7.5 (1:4:8)"
          />
          <MaterialSelectDropdown
            label="Footing"
            category="concrete_grade"
            value={materialSelections?.footingGradeId}
            onChange={updateMaterialSelection ? (v) => updateMaterialSelection('footingGradeId', v) : null}
            materialsCatalog={materialsCatalog}
            defaultLabel="M-20 (1:1.5:3)"
          />
          <button
            onClick={addFootingRow}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-indigo-600 bg-indigo-50 hover:bg-indigo-100:bg-indigo-900/40 rounded-xl transition-colors"
          >
            <PlusCircle className="w-4 h-4" />
            Add Footing Group
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 font-bold text-slate-500 uppercase bg-slate-50/60">
              <th className="py-2.5 px-2">Footing Type</th>
              <th className="py-2.5 px-2">Col Type</th>
              <th className="py-2.5 px-2">Nos</th>
              <th className="py-2.5 px-2">Col L (ft)</th>
              <th className="py-2.5 px-2">Col B (ft)</th>
              <th className="py-2.5 px-2">Col D (ft)</th>
              <th className="py-2.5 px-2">Footing L</th>
              <th className="py-2.5 px-2">Footing B</th>
              <th className="py-2.5 px-2">Footing D</th>
              <th className="py-2.5 px-2">Excv Depth</th>
              <th className="py-2.5 px-2">PCC D</th>
              <th className="py-2.5 px-2 text-right">Backfilling (CFT)</th>
              <th className="py-2.5 px-2 text-center">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-medium">
            {footings.map((f, idx) => {
              const itemCalculated = estimate?.itemizedFootings?.[idx];
              const rawBackfill = itemCalculated?.backfillingCft !== undefined
                ? itemCalculated.backfillingCft
                : Math.max(
                    0,
                    (f.footingL * f.footingB * f.depth * f.nos) -
                    (
                      (f.footingL * f.footingB * f.pccDepth * f.nos) +
                      (f.footingL * f.footingB * f.footingD * f.nos) +
                      (f.nos * f.colL * f.colB * f.depth)
                    )
                  );
              const rowBackfill = (Number(rawBackfill) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

              return (
              <tr key={f.id || idx} className="hover:bg-slate-50/50:bg-slate-800/30">
                <td className="py-2 px-2">
                  <input
                    type="text"
                    value={f.id}
                    onChange={(e) => handleFootingChange(idx, 'id', e.target.value)}
                    className="w-14 px-2 py-1 rounded border border-slate-200 bg-white font-bold text-blue-600"
                  />
                </td>
                <td className="py-2 px-2">
                  <input
                    type="text"
                    value={f.colId}
                    onChange={(e) => handleFootingChange(idx, 'colId', e.target.value)}
                    className="w-14 px-2 py-1 rounded border border-slate-200 bg-white font-semibold"
                  />
                </td>
                <td className="py-2 px-2">
                  <NumberInput
                    type="number"
                    value={f.nos}
                    onChange={(e) => handleFootingChange(idx, 'nos', e.target.value)}
                    className="w-16 px-2 py-1 rounded border border-slate-200 bg-white font-bold text-slate-900"
                  />
                </td>
                <td className="py-2 px-2">
                  <NumberInput
                    type="number"
                    step="0.05"
                    value={f.colL}
                    onChange={(e) => handleFootingChange(idx, 'colL', e.target.value)}
                    className="w-20 px-2 py-1 rounded border border-slate-200 bg-white"
                  />
                </td>
                <td className="py-2 px-2">
                  <NumberInput
                    type="number"
                    step="0.05"
                    value={f.colB}
                    onChange={(e) => handleFootingChange(idx, 'colB', e.target.value)}
                    className="w-20 px-2 py-1 rounded border border-slate-200 bg-white"
                  />
                </td>
                <td className="py-2 px-2">
                  <NumberInput
                    type="number"
                    step="0.5"
                    value={f.colD}
                    onChange={(e) => handleFootingChange(idx, 'colD', e.target.value)}
                    className="w-20 px-2 py-1 rounded border border-slate-200 bg-white"
                  />
                </td>
                <td className="py-2 px-2">
                  <NumberInput
                    type="number"
                    step="0.5"
                    value={f.footingL}
                    onChange={(e) => handleFootingChange(idx, 'footingL', e.target.value)}
                    className="w-20 px-2 py-1 rounded border border-slate-200 bg-white font-semibold"
                  />
                </td>
                <td className="py-2 px-2">
                  <NumberInput
                    type="number"
                    step="0.5"
                    value={f.footingB}
                    onChange={(e) => handleFootingChange(idx, 'footingB', e.target.value)}
                    className="w-20 px-2 py-1 rounded border border-slate-200 bg-white font-semibold"
                  />
                </td>
                <td className="py-2 px-2">
                  <NumberInput
                    type="number"
                    step="0.25"
                    value={f.footingD}
                    onChange={(e) => handleFootingChange(idx, 'footingD', e.target.value)}
                    className="w-20 px-2 py-1 rounded border border-slate-200 bg-white"
                  />
                </td>
                <td className="py-2 px-2">
                  <NumberInput
                    type="number"
                    step="0.5"
                    value={f.depth}
                    onChange={(e) => handleFootingChange(idx, 'depth', e.target.value)}
                    className="w-20 px-2 py-1 rounded border border-slate-200 bg-white font-bold text-amber-600"
                  />
                </td>
                <td className="py-2 px-2">
                  <NumberInput
                    type="number"
                    step="0.25"
                    value={f.pccDepth}
                    onChange={(e) => handleFootingChange(idx, 'pccDepth', e.target.value)}
                    className="w-20 px-2 py-1 rounded border border-slate-200 bg-white"
                  />
                </td>
                <td className="py-2 px-2 text-right font-extrabold text-amber-600">
                  {rowBackfill} CFT
                </td>
                <td className="py-2 px-2 text-center">
                  <button
                    onClick={() => removeFootingRow(idx)}
                    disabled={footings.length <= 1}
                    className="p-1 text-slate-400 hover:text-red-500 disabled:opacity-30 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Module 2 Results Strip (Footing & Column Totals + Backfilling Volume) */}
      <div className="p-3.5 rounded-xl bg-gradient-to-r from-indigo-500/10 to-blue-500/10 border border-indigo-500/20 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div>
          <span className="text-slate-500 font-medium">Earthwork Excavation: </span>
          <span className="font-extrabold text-amber-600">
            {(estimate?.totalExcavationCft || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} CFT
          </span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">PCC 1:4:8 Bed: </span>
          <span className="font-extrabold text-slate-700">
            {(estimate?.totalPccCft || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} CFT
          </span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">Footing Concrete (M20): </span>
          <span className="font-extrabold text-indigo-600">
            {(estimate?.totalFootingConcreteCft || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} CFT
          </span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">Column Stub (M20): </span>
          <span className="font-extrabold text-blue-600">
            {(estimate?.totalColumnConcreteCft || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} CFT
          </span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">Column Backfilling Vol: </span>
          <span className="font-black text-amber-600">
            {(estimate?.totalFootingBackfillingCft || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} CFT
          </span>
        </div>
        <div className="flex items-center gap-1.5 font-bold">
          <span className="text-slate-500 uppercase text-[11px]">Footing + Col Cost:</span>
          <span className="text-sm font-black text-slate-900">
            ₹ {format2Dec((estimate?.footingTotalCost || 0) + (estimate?.colTotalCost || 0) + (estimate?.pccTotalCost || 0) + (estimate?.excavationLabCost || 0) + (estimate?.backfillingLabCost || 0))}
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * MODULE 3: Plinth Beam Calculation
 */
export function PlinthBeamModule({ plinthBeams, updatePlinthBeams, estimate, materialsCatalog, materialSelections, updateMaterialSelection }) {
  const beams = Array.isArray(plinthBeams) ? plinthBeams : [];

  const handleBeamChange = (idx, field, val) => {
    const newBeams = [...beams];
    const parsedVal = field === 'name' ? val : (val === '' ? '' : (isNaN(val) ? val : parseFloat(val)));
    newBeams[idx] = {
      ...newBeams[idx],
      [field]: parsedVal
    };
    // When length is edited on Excavation side, always keep concreteLength synced unless user specified a distinct concreteLength
    if (field === 'length') {
      newBeams[idx].concreteLength = parsedVal;
    }
    updatePlinthBeams(newBeams);
  };

  const addBeamRow = () => {
    const num = beams.length + 1;
    const newRow = {
      id: `pb${Date.now()}`,
      name: `PB${num}`,
      length: 0,
      excavationB: 1.0,
      excavationD: 0.5,
      concreteLength: 0,
      concreteB: 0.75,
      concreteD: 1.25,
    };
    updatePlinthBeams([...beams, newRow]);
  };

  const removeBeamRow = (idx) => {
    if (beams.length <= 1) return;
    updatePlinthBeams(beams.filter((_, i) => i !== idx));
  };

  return (
    <div className="p-5 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-5 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">3. Plinth Beam Calculation</h3>
            <p className="text-xs text-slate-500">Excel Section 3: Plinth Beam Excavation & Concrete Schedule (Linked to Basement Flyash & Backfilling)</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MaterialSelectDropdown
            label="Grade"
            category="concrete_grade"
            value={materialSelections?.plinthGradeId}
            onChange={updateMaterialSelection ? (v) => updateMaterialSelection('plinthGradeId', v) : null}
            materialsCatalog={materialsCatalog}
            defaultLabel="M-20 (1:1.5:3)"
          />
          <button
            onClick={addBeamRow}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition-colors"
          >
            <PlusCircle className="w-4 h-4" />
            Add Plinth Beam
          </button>
        </div>
      </div>

      {/* Two Column Layout matching Excel Columns C30:E35 and F30:H35 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Table 1: PLINTH BEAM EXCAVATION */}
        <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/30 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
              <span className="text-xs font-black text-amber-800 uppercase tracking-wide">
                Plinth Beam Excavation
              </span>
            </div>
            <span className="text-[11px] font-bold text-amber-700">
              Total: {format2Dec(estimate?.totalPlinthExcavationCft)} CFT
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-amber-200 font-bold text-slate-700 bg-amber-100/60">
                  <th className="py-2 px-2.5">Beam</th>
                  <th className="py-2 px-2">Length (L)</th>
                  <th className="py-2 px-2">Width (B)</th>
                  <th className="py-2 px-2">Depth (D)</th>
                  <th className="py-2 px-2.5 text-right">Exc. CFT</th>
                  <th className="py-2 px-1 text-center"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-100 font-medium">
                {beams.map((b, idx) => {
                  const excL = b.length || 0;
                  const excB = b.excavationB || 0;
                  const excD = b.excavationD || 0;
                  const excCft = excL * excB * excD;

                  return (
                    <tr key={b.id || idx} className="hover:bg-amber-50/50:bg-amber-900/20">
                      <td className="py-1.5 px-2.5">
                        <input
                          type="text"
                          value={b.name}
                          onChange={(e) => handleBeamChange(idx, 'name', e.target.value)}
                          className="w-16 px-1.5 py-1 rounded border border-slate-200 bg-white font-bold text-amber-700 text-xs"
                        />
                      </td>
                      <td className="py-1.5 px-2">
                        <NumberInput
                          type="number"
                          step="0.5"
                          value={b.length}
                          onChange={(e) => handleBeamChange(idx, 'length', e.target.value)}
                          className="w-20 px-1.5 py-1 rounded border border-slate-200 bg-white font-bold text-xs"
                        />
                      </td>
                      <td className="py-1.5 px-2">
                        <NumberInput
                          type="number"
                          step="0.05"
                          value={b.excavationB}
                          onChange={(e) => handleBeamChange(idx, 'excavationB', e.target.value)}
                          className="w-20 px-1.5 py-1 rounded border border-slate-200 bg-white text-slate-900 text-xs"
                        />
                      </td>
                      <td className="py-1.5 px-2">
                        <NumberInput
                          type="number"
                          step="0.05"
                          value={b.excavationD}
                          onChange={(e) => handleBeamChange(idx, 'excavationD', e.target.value)}
                          className="w-20 px-1.5 py-1 rounded border border-slate-200 bg-white text-slate-900 text-xs"
                        />
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-extrabold text-amber-600">
                        {format2Dec(excCft)}
                      </td>
                      <td className="py-1.5 px-1 text-center">
                        <button
                          onClick={() => removeBeamRow(idx)}
                          disabled={beams.length <= 1}
                          className="p-1 text-slate-400 hover:text-red-500 disabled:opacity-20 transition-colors"
                          title="Remove beam"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-amber-300 bg-amber-100/60 font-bold text-xs">
                  <td className="py-2 px-2.5 text-slate-700">Total:</td>
                  <td className="py-2 px-2 text-slate-900 font-black">
                    {Math.round(estimate?.totalPbLength || 0)} RFT
                  </td>
                  <td colSpan="2" className="py-2 px-2 text-right text-slate-600">Total Vol:</td>
                  <td className="py-2 px-2.5 text-right font-black text-amber-700">
                    {format2Dec(estimate?.totalPlinthExcavationCft)} CFT
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Table 2: PLINTH BEAM CONCRETE (M20) */}
        <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/30 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
              <span className="text-xs font-black text-emerald-800 uppercase tracking-wide">
                Plinth Beam Concrete (M20)
              </span>
            </div>
            <span className="text-[11px] font-bold text-emerald-700">
              Total: {format2Dec(estimate?.totalPlinthConcreteCft)} CFT
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-emerald-200 font-bold text-slate-700 bg-emerald-100/60">
                  <th className="py-2 px-2.5">Beam</th>
                  <th className="py-2 px-2">Length (L)</th>
                  <th className="py-2 px-2">Breadth (B)</th>
                  <th className="py-2 px-2">Depth (D)</th>
                  <th className="py-2 px-2.5 text-right">Conc. CFT</th>
                  <th className="py-2 px-1 text-center">Area (Sq.ft)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-100 font-medium">
                {beams.map((b, idx) => {
                  const concL = b.concreteLength !== undefined ? b.concreteLength : (b.length || 0);
                  const concB = b.concreteB || 0.75;
                  const concD = b.concreteD || 1.25;
                  const concCft = concL * concB * concD;
                  const beamArea = concL * concB;

                  return (
                    <tr key={b.id || idx} className="hover:bg-emerald-50/50:bg-emerald-900/20">
                      <td className="py-1.5 px-2.5 font-bold text-emerald-700">
                        {b.name || `PB${idx + 1}`}
                      </td>
                      <td className="py-1.5 px-2">
                        <NumberInput
                          type="number"
                          step="0.5"
                          value={concL}
                          onChange={(e) => handleBeamChange(idx, 'concreteLength', e.target.value)}
                          className="w-20 px-1.5 py-1 rounded border border-slate-200 bg-white font-bold text-xs"
                          title="Auto-linked from Excavation length; can be customized"
                        />
                      </td>
                      <td className="py-1.5 px-2">
                        <NumberInput
                          type="number"
                          step="0.05"
                          value={b.concreteB}
                          onChange={(e) => handleBeamChange(idx, 'concreteB', e.target.value)}
                          className="w-20 px-1.5 py-1 rounded border border-slate-200 bg-white text-slate-900 text-xs"
                        />
                      </td>
                      <td className="py-1.5 px-2">
                        <NumberInput
                          type="number"
                          step="0.05"
                          value={b.concreteD}
                          onChange={(e) => handleBeamChange(idx, 'concreteD', e.target.value)}
                          className="w-20 px-1.5 py-1 rounded border border-slate-200 bg-white text-slate-900 text-xs"
                        />
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-extrabold text-emerald-600">
                        {format2Dec(concCft)}
                      </td>
                      <td className="py-1.5 px-1 text-center font-semibold text-slate-500 text-[11px]">
                        {format2Dec(beamArea)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-emerald-300 bg-emerald-100/60 font-bold text-xs">
                  <td className="py-2 px-2.5 text-slate-700">Total:</td>
                  <td className="py-2 px-2 text-slate-900 font-black">
                    {Math.round(estimate?.totalPbLength || 0)} RFT
                  </td>
                  <td colSpan="2" className="py-2 px-2 text-right text-slate-600">Total Vol:</td>
                  <td className="py-2 px-2.5 text-right font-black text-emerald-700">
                    {format2Dec(estimate?.totalPlinthConcreteCft)} CFT
                  </td>
                  <td className="py-2 px-1 text-center font-bold text-slate-700 text-[11px]">
                    {format2Dec(estimate?.plinthBeamDeductionArea)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>

      {/* Module 3 Results Strip (Plinth Beam Totals & Excel Auto-Link Highlights) */}
      <div className="p-3.5 rounded-xl bg-gradient-to-r from-emerald-500/10 to-teal-500/10 border border-emerald-500/20 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div>
          <span className="text-slate-500 font-medium">Total Beam Length: </span>
          <span className="font-extrabold text-slate-800">
            {format2Dec(estimate?.totalPbLength)} RFT
          </span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">Trench Excavation: </span>
          <span className="font-extrabold text-amber-600">
            {format2Dec(estimate?.totalPlinthExcavationCft)} CFT
          </span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">Plinth Concrete (M20): </span>
          <span className="font-extrabold text-emerald-600">
            {format2Dec(estimate?.totalPlinthConcreteCft)} CFT
          </span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">Beam Area Deduction: </span>
          <span className="font-extrabold text-indigo-600" title="Auto-deducted in Section 4 Basement Gravel & Sand Filling (L42)">
            {format2Dec(estimate?.plinthBeamDeductionArea)} Sq.ft 🔗
          </span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">Steel Rebar: </span>
          <span className="font-extrabold text-blue-600">
            {format2Dec(estimate?.plinthSteelKg)} kg
          </span>
        </div>
        <div className="flex items-center gap-1.5 font-bold">
          <span className="text-slate-500 uppercase text-[11px]">Plinth Total:</span>
          <span className="text-sm font-black text-slate-900">
            ₹ {format2Dec((estimate?.plinthConcreteTotalCost || 0) + (estimate?.plinthExcavationLabCost || 0))}
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * MODULE 4: Basement - Flyash Brickwork Details
 */
export function BasementModule({ basement, updateBasement, estimate, builtup, plinthBeams, materialsCatalog, materialSelections, updateMaterialSelection }) {
  // Ground floor perimeter calculated as 2*(L+B) from Section 1
  const gfFloor = builtup?.floors?.[0];
  const gfLength = gfFloor?.length !== undefined ? Number(gfFloor.length) : 22;
  const gfBreadth = gfFloor?.breadth !== undefined ? Number(gfFloor.breadth) : 39;
  const autoGfPerimeter = Math.round(2 * (gfLength + gfBreadth) * 100) / 100; // e.g. 2*(22+39) = 122

  // Auto-linked plinth beam length from Section 3 (PB1 or Total PB length)
  const pb1Length = Number(plinthBeams?.[0]?.length) || 0;
  const totalPbLength = Number(estimate?.totalPbLength) || 0;
  const autoPbLength = pb1Length > 0 ? pb1Length : totalPbLength;

  const isManualPerimeter = Boolean(basement?.isPerimeterManual);
  const currentPerimeter = isManualPerimeter 
    ? (basement.outerPerimeter ?? autoGfPerimeter)
    : autoGfPerimeter;

  const isManualFlyashLength = Boolean(basement?.isFlyashLengthManual);
  // Auto-fill and auto-react to Plinth Beam length unless user explicitly typed a manual override
  const currentFlyashLength = isManualFlyashLength
    ? (basement.flyashLength ?? autoPbLength)
    : autoPbLength;

  const handleChange = (field, val) => {
    const parsed = val === '' ? '' : (isNaN(val) ? val : parseFloat(val));
    if (field === 'outerPerimeter') {
      updateBasement({
        ...basement,
        outerPerimeter: parsed,
        isPerimeterManual: true
      });
    } else if (field === 'flyashLength') {
      updateBasement({
        ...basement,
        flyashLength: parsed,
        isFlyashLengthManual: true
      });
    } else {
      updateBasement({
        ...basement,
        [field]: parsed
      });
    }
  };

  const handleResetPerimeterToGf = () => {
    updateBasement({
      ...basement,
      outerPerimeter: autoGfPerimeter,
      isPerimeterManual: false
    });
  };

  const handleResetFlyashLengthToPb = () => {
    updateBasement({
      ...basement,
      flyashLength: autoPbLength,
      isFlyashLengthManual: false
    });
  };

  return (
    <div className="p-5 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-5 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-purple-50 text-purple-600 rounded-xl">
            <Box className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">4. Basement - Flyash Brickwork Details</h3>
            <p className="text-xs text-slate-500">Flyash brick masonry, both-side plastering, gravel filling, 4" M-sand bed & flooring PCC</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MaterialSelectDropdown
            label="Brick / Block"
            category="brick_type"
            value={materialSelections?.basementBrickId}
            onChange={updateMaterialSelection ? (v) => updateMaterialSelection('basementBrickId', v) : null}
            materialsCatalog={materialsCatalog}
            defaultLabel="Flyash Brick (12/CFT)"
          />
          <span className="text-xs font-bold text-purple-600 bg-purple-50 px-3 py-1 rounded-lg">
            Flyash Masonry 1:6
          </span>
        </div>
      </div>

      <MortarVolumeInput value={basement.mortarVolumePercent} fraction={estimate?.basementMortarFraction}
        onChange={(e) => handleChange('mortarVolumePercent', e.target.value)} />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
        <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
          <div className="flex items-center justify-between mb-1">
            <label className="text-slate-600 font-semibold block">Masonry Length (ft)</label>
            {!isManualFlyashLength ? (
              <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.2 rounded" title="Auto-linked from Section 3 Plinth Beams">
                Auto 🔗
              </span>
            ) : (
              <button
                type="button"
                onClick={handleResetFlyashLengthToPb}
                className="text-[10px] font-bold text-slate-400 hover:text-emerald-500 underline"
                title="Reset to Section 3 auto-link"
              >
                Reset 🔗
              </button>
            )}
          </div>
          <NumberInput
            type="number"
            value={currentFlyashLength}
            onChange={(e) => handleChange('flyashLength', e.target.value)}
            className={`w-full px-2.5 py-1.5 rounded-lg border font-bold ${
              !isManualFlyashLength
                ? 'border-emerald-300 bg-emerald-50/40 text-emerald-700'
                : 'border-slate-200 bg-white'
            }`}
          />
        </div>

        <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
          <label className="text-slate-600 font-semibold block mb-1">Wall Thickness (ft)</label>
          <NumberInput
            type="number"
            step="0.05"
            value={basement.flyashBreadth}
            onChange={(e) => handleChange('flyashBreadth', e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-900 font-bold"
          />
        </div>

        <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
          <label className="text-slate-600 font-semibold block mb-1">Masonry Depth (ft)</label>
          <NumberInput
            type="number"
            step="0.05"
            value={basement.flyashDepth}
            onChange={(e) => handleChange('flyashDepth', e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-900 font-bold"
          />
        </div>

        <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
          <div className="flex items-center justify-between mb-1">
            <label className="text-slate-600 font-semibold block">Outer Perimeter (ft)</label>
            {!isManualPerimeter ? (
              <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-1.5 py-0.2 rounded" title="Auto-linked from Ground Floor: 2*(Length + Breadth)">
                Auto 🔗
              </span>
            ) : (
              <button
                type="button"
                onClick={handleResetPerimeterToGf}
                className="text-[10px] font-bold text-slate-400 hover:text-blue-500 underline"
                title="Reset to Ground Floor auto-link"
              >
                Reset 🔗
              </button>
            )}
          </div>
          <NumberInput
            type="number"
            step="0.5"
            value={currentPerimeter}
            onChange={(e) => handleChange('outerPerimeter', e.target.value)}
            className={`w-full px-2.5 py-1.5 rounded-lg border font-bold ${
              !isManualPerimeter 
                ? 'border-blue-300 bg-blue-50/40 text-blue-700' 
                : 'border-slate-200 bg-white'
            }`}
          />
        </div>

        <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
          <label className="text-slate-600 font-semibold block mb-1">Basement Height (ft)</label>
          <NumberInput
            type="number"
            step="0.5"
            value={basement.height}
            onChange={(e) => handleChange('height', e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-900 font-bold"
          />
        </div>
      </div>

      {/* Back Filling Details Schedule (Matching Excel DATA SHEET K40:N42 & Sheet 2.BASEMENT) */}
      <div className="p-4 rounded-xl border border-[#e9dfee] bg-[#faf6fc] space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#49225B]"></span>
            <span className="text-xs font-black text-[#2c1837] uppercase tracking-wide">
              Back Filling & Basement Area Deduction Schedule
            </span>
          </div>
          <span className="text-[11px] text-slate-500">
            Excel Ref: <span className="font-mono font-bold text-[#2c1837]">K41:N42</span>
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          {/* Total Plinth Area linked from Section 1 Ground Floor */}
          <div className="p-3 rounded-lg border border-[#e9dfee] bg-white">
            <div className="flex items-center justify-between mb-1">
              <span className="text-slate-600 font-semibold text-[11px]">GF Plinth Area (Ground Floor Only)</span>
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                GF Only 🔗
              </span>
            </div>
            <div className="text-base font-black text-[#2c1837]">
              {format2Dec(estimate?.gfArea ?? (gfLength * gfBreadth))} <span className="text-xs font-semibold text-slate-500">Sq.ft</span>
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">
              Ground Floor ({gfLength} × {gfBreadth}) • Upper floors excluded
            </div>
          </div>

          {/* Plinth Beam Area Deduction linked from Section 3 */}
          <div className="p-3 rounded-lg border border-[#e9dfee] bg-white">
            <div className="flex items-center justify-between mb-1">
              <span className="text-slate-600 font-semibold text-[11px]">Plinth Beam Area</span>
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                Section 3 🔗
              </span>
            </div>
            <div className="text-base font-black text-[#49225B]">
              - {format2Dec(estimate?.plinthBeamDeductionArea)} <span className="text-xs font-semibold text-slate-500">Sq.ft</span>
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">
              Beam Plan Area Deducted (L42)
            </div>
          </div>

          {/* Net Filling Area (K42 - L42) */}
          <div className="p-3 rounded-lg border border-[#e9dfee] bg-white">
            <div className="flex items-center justify-between mb-1">
              <span className="text-slate-600 font-semibold text-[11px]">Net Filling Area</span>
              <span className="text-[10px] font-bold text-slate-600 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded">
                M42 = K42-L42
              </span>
            </div>
            <div className="text-base font-black text-[#49225B]">
              {format2Dec(estimate?.netBasementArea)} <span className="text-xs font-semibold text-slate-500">Sq.ft</span>
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">
              Net Gravel, Sand & PCC Area
            </div>
          </div>

          {/* Filling Depth (N42 = H42) */}
          <div className="p-3 rounded-lg border border-[#e9dfee] bg-white">
            <div className="flex items-center justify-between mb-1">
              <span className="text-slate-600 font-semibold text-[11px]">Filling Depth</span>
              <span className="text-[10px] font-bold text-slate-600 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded">
                N42 = H42
              </span>
            </div>
            <div className="text-base font-black text-amber-700">
              {format2Dec(basement.height ?? 0)} <span className="text-xs font-semibold">ft</span>
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              Gravel Vol: <b>{format2Dec(estimate?.basementGravelCft || 0)} CFT</b>
            </div>
          </div>
        </div>
      </div>

      {/* Module 4 Results Strip (Basement Masonry, Plaster, Gravel, Sand & PCC) */}
      <div className="p-3.5 rounded-xl bg-gradient-to-r from-purple-500/10 to-indigo-500/10 border border-purple-500/20 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div>
          <span className="text-slate-500 font-medium">Flyash Bricks (1:6): </span>
          <span className="font-extrabold text-purple-600">
            {format2Dec(estimate?.basementFlyashBricksNos || 0)}
          </span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">Basement Plaster (2 sides): </span>
          <span className="font-extrabold text-slate-700">
            {format2Dec(estimate?.basementPlasteringSqft || 0)} Sq.ft
          </span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">Gravel Filling: </span>
          <span className="font-extrabold text-amber-600">
            {format2Dec(estimate?.basementGravelCft || 0)} CFT
          </span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">4" M-Sand Bed: </span>
          <span className="font-extrabold text-teal-600">
            {format2Dec(estimate?.basementMsandLayerCft || 0)} CFT
          </span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">Flooring PCC: </span>
          <span className="font-extrabold text-blue-600">
            {format2Dec(estimate?.flooringPccSqft || 0)} Sq.ft
          </span>
        </div>
        <div className="flex items-center gap-1.5 font-bold">
          <span className="text-slate-500 uppercase text-[11px]">Basement Total:</span>
          <span className="text-sm font-black text-slate-900">
            ₹ {format2Dec(estimate?.basementGrandTotalCost || 0)}
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * MODULE 5: Superstructure Brickwork (9" & 4.5" Red Chamber Bricks) & Openings Schedule
 */
export function BrickworkModule({ brickwork, updateBrickwork, estimate, materialsCatalog, materialSelections, updateMaterialSelection }) {
  const walls = Array.isArray(brickwork?.walls) ? brickwork.walls : [];
  const openings = Array.isArray(brickwork?.openings) ? brickwork.openings : [];
  const parapet = brickwork?.parapet || {};

  const handleWallChange = (idx, field, val) => {
    const newWalls = [...walls];
    newWalls[idx] = { ...newWalls[idx], [field]: field === 'name' ? val : (parseFloat(val) || 0) };
    updateBrickwork({ ...brickwork, walls: newWalls });
  };

  const addWall = () => {
    const num = walls.length + 1;
    const newWall = {
      id: `w${Date.now()}`,
      name: `Wall Segment ${num}`,
      length: 0,
      breadth: 0.75,
      height: 9.0
    };
    updateBrickwork({ ...brickwork, walls: [...walls, newWall] });
  };

  const removeWall = (idx) => {
    if (walls.length <= 1) return;
    updateBrickwork({ ...brickwork, walls: walls.filter((_, i) => i !== idx) });
  };

  const handleOpeningChange = (idx, field, val) => {
    const newOps = [...openings];
    newOps[idx] = { ...newOps[idx], openingKind: getOpeningKind(newOps[idx]), [field]: field === 'type' ? val : (parseFloat(val) || 0) };
    newOps[idx].deductionCft = (Number(newOps[idx].nos) || 0) * (Number(newOps[idx].width) || 0) * (Number(newOps[idx].thickness) || 0) * (Number(newOps[idx].height) || 0);
    updateBrickwork({ ...brickwork, openings: newOps });
  };

  const addOpening = (openingKind, width = 0, height = 0, thickness = 0.75) => {
    const newOp = {
      id: createNextLocalId('op-local', openings),
      type: openingKind === 'door' ? 'Door Opening' : openingKind === 'other' ? 'Wall Opening' : nextOpeningName(openingKind, openings),
      openingKind,
      nos: 0,
      width,
      thickness,
      height,
      deductionCft: 0
    };
    updateBrickwork({ ...brickwork, openings: [...openings, newOp] });
  };

  const removeOpening = (idx) => {
    if (openings.length <= 1) return;
    updateBrickwork({ ...brickwork, openings: openings.filter((_, i) => i !== idx) });
  };

  const handleParapetChange = (field, value) => {
    updateBrickwork({
      ...brickwork,
      parapet: {
        ...parapet,
        [field]: field === 'height' ? (parseFloat(value) || 0) : (parseFloat(value) || 0),
        ...(field === 'length' ? { isLengthManual: true } : {}),
      },
    });
  };

  const openingRows = openings.map((op, idx) => ({ op, idx }));
  const doorOpenings = openingRows.filter(({ op }) => getOpeningKind(op) === 'door');
  const windowOpenings = openingRows.filter(({ op }) => ['window', 'ventilator'].includes(getOpeningKind(op)));
  const otherOpenings = openingRows.filter(({ op }) => getOpeningKind(op) === 'other');

  const renderOpeningTable = (rows, title, addLabel, onAdd, emptyText, extraAddAction = null) => (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
        <div>
          <h4 className="text-xs font-extrabold uppercase tracking-wide text-slate-700">{title}</h4>
          <p className="mt-0.5 text-[10px] text-slate-500">{rows.length} {rows.length === 1 ? 'type' : 'types'}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {extraAddAction && (
            <button type="button" onClick={extraAddAction.onClick} className="flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-600 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50">
              <PlusCircle className="h-3.5 w-3.5" /> {extraAddAction.label}
            </button>
          )}
          <button type="button" onClick={onAdd} className="flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-bold text-teal-700 shadow-sm ring-1 ring-slate-200 transition hover:bg-teal-50">
            <PlusCircle className="h-3.5 w-3.5" /> {addLabel}
          </button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-white font-bold uppercase text-slate-500">
              <th className="px-3 py-2">Opening Type</th>
              <th className="px-3 py-2 text-center">Nos</th>
              <th className="px-3 py-2">Width (ft)</th>
              <th className="px-3 py-2">Wall Thk (ft)</th>
              <th className="px-3 py-2">Height (ft)</th>
              <th className="px-3 py-2 text-right">Deduction (CFT)</th>
              <th className="px-3 py-2 text-center">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-medium">
            {rows.length === 0 ? (
              <tr><td colSpan={7} className="px-3 py-5 text-center text-xs text-slate-400">{emptyText}</td></tr>
            ) : rows.map(({ op, idx }) => (
              <tr key={op.id || idx} className="transition-colors hover:bg-slate-50/70">
                <td className="px-3 py-2"><input type="text" aria-label="Opening name" value={op.type} onChange={(e) => handleOpeningChange(idx, 'type', e.target.value)} className="w-48 rounded border border-slate-200 bg-white px-2 py-1 font-semibold" /></td>
                <td className="px-3 py-2 text-center"><NumberInput type="number" min="0" step="1" value={op.nos} onChange={(e) => handleOpeningChange(idx, 'nos', e.target.value)} className="w-14 rounded border border-slate-200 bg-white px-1.5 py-1 text-center font-bold" /></td>
                <td className="px-3 py-2"><NumberInput type="number" min="0" step="0.05" value={op.width} onChange={(e) => handleOpeningChange(idx, 'width', e.target.value)} className="w-20 rounded border border-slate-200 bg-white px-1.5 py-1" /></td>
                <td className="px-3 py-2"><NumberInput type="number" min="0" step="0.05" value={op.thickness} onChange={(e) => handleOpeningChange(idx, 'thickness', e.target.value)} className="w-20 rounded border border-slate-200 bg-white px-1.5 py-1" /></td>
                <td className="px-3 py-2"><NumberInput type="number" min="0" step="0.1" value={op.height} onChange={(e) => handleOpeningChange(idx, 'height', e.target.value)} className="w-20 rounded border border-slate-200 bg-white px-1.5 py-1" /></td>
                <td className="px-3 py-2 text-right font-bold text-amber-600">- {format2Dec((Number(op.nos) || 0) * (Number(op.width) || 0) * (Number(op.thickness) || 0) * (Number(op.height) || 0))} CFT</td>
                <td className="px-3 py-2 text-center"><button type="button" onClick={() => removeOpening(idx)} disabled={openings.length <= 1} className="rounded p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30" aria-label={`Remove ${op.type}`}><Trash2 className="h-3.5 w-3.5" /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );

  return (
    <div className="p-4 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-5 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-2 bg-red-50 text-red-600 rounded-xl">
            <Box className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">5. Superstructure Brickwork (Red Chamber Bricks 9" & 4.5" Walls)</h3>
            <p className="text-xs text-slate-500">Wall runs, openings deductions (Doors, Windows, Ventilators) & Chamber brick count</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MaterialSelectDropdown
            label="Brick / Block"
            category="brick_type"
            value={materialSelections?.brickworkBrickId}
            onChange={updateMaterialSelection ? (v) => updateMaterialSelection('brickworkBrickId', v) : null}
            materialsCatalog={materialsCatalog}
            defaultLabel="Red Chamber (12/CFT)"
          />
          <span className="text-xs font-bold text-red-600 bg-red-50 px-3 py-1 rounded-lg">
            Net Volume: {Math.round(estimate.netBrickworkCft * 10) / 10} CFT
          </span>
        </div>
      </div>

      {/* Wall Runs Table */}
      <MortarVolumeInput value={brickwork.mortarVolumePercent} fraction={estimate?.brickworkMortarFraction}
        onChange={(e) => updateBrickwork({ ...brickwork, mortarVolumePercent: e.target.value === '' ? '' : Number(e.target.value) })} />
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-700 uppercase">Wall Segments Schedule</span>
          <button
            onClick={addWall}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            Add Wall
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 font-bold text-slate-500 uppercase bg-slate-50/60">
                <th className="py-2.5 px-3">Wall Description</th>
                <th className="py-2.5 px-3">Length (ft)</th>
                <th className="py-2.5 px-3">Thickness (ft)</th>
                <th className="py-2.5 px-3">Height (ft)</th>
                <th className="py-2.5 px-3 text-right">Gross CFT</th>
                <th className="py-2.5 px-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {walls.map((w, idx) => {
                const vol = (w.length || 0) * (w.breadth || 0.75) * (w.height || 9);
                return (
                  <tr key={w.id || idx} className="hover:bg-slate-50/50:bg-slate-800/30">
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        value={w.name}
                        onChange={(e) => handleWallChange(idx, 'name', e.target.value)}
                        className="w-52 px-2.5 py-1 rounded border border-slate-200 bg-white font-semibold"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <NumberInput
                        type="number"
                        step="0.5"
                        value={w.length}
                        onChange={(e) => handleWallChange(idx, 'length', e.target.value)}
                        className="w-24 px-2 py-1 rounded border border-slate-200 bg-white font-bold"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <select
                        value={w.breadth}
                        onChange={(e) => handleWallChange(idx, 'breadth', e.target.value)}
                        className="w-28 px-2 py-1 rounded border border-slate-200 bg-white font-semibold"
                      >
                        <option value="0.75">9" Wall (0.75 ft)</option>
                        <option value="0.375">4.5" Wall (0.375 ft)</option>
                      </select>
                    </td>
                    <td className="py-2 px-3">
                      <NumberInput
                        type="number"
                        step="0.5"
                        value={w.height}
                        onChange={(e) => handleWallChange(idx, 'height', e.target.value)}
                        className="w-20 px-2 py-1 rounded border border-slate-200 bg-white font-bold"
                      />
                    </td>
                    <td className="py-2 px-3 text-right font-bold text-slate-800">
                      {Math.round(vol * 10) / 10} CFT
                    </td>
                    <td className="py-2 px-3 text-center">
                      <button
                        onClick={() => removeWall(idx)}
                        disabled={walls.length <= 1}
                        className="p-1 text-slate-400 hover:text-red-500 disabled:opacity-30"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-bold uppercase text-slate-700">Parapet Wall</h4>
            <p className="mt-1 text-[11px] text-slate-500">Length links to floor perimeter + 10 ft. Parapet volume is included in net brickwork.</p>
          </div>
          {parapet.isLengthManual && (
            <button type="button" onClick={() => updateBrickwork({ ...brickwork, parapet: { ...parapet, isLengthManual: false } })} className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-red-600 shadow-sm">Use linked length</button>
          )}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="text-xs font-semibold text-slate-600">Length (ft)
            <NumberInput type="number" min="0" step="0.1" value={parapet.isLengthManual ? (parapet.length ?? 0) : (estimate?.linkedParapetLength ?? 0)} onChange={(e) => handleParapetChange('length', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-800" />
          </label>
          <label className="text-xs font-semibold text-slate-600">Height (ft)
            <NumberInput type="number" min="0" step="0.1" value={parapet.height ?? 0} onChange={(e) => handleParapetChange('height', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-800" />
          </label>
          <label className="text-xs font-semibold text-slate-600">Thickness (ft)
            <NumberInput type="number" min="0" step="0.005" value={parapet.breadth ?? 0.75} onChange={(e) => handleParapetChange('breadth', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-800" />
          </label>
        </div>
      </div>

      {/* Openings are grouped for faster entry; all rows still update the same formula inputs. */}
      <div className="space-y-4 border-t border-slate-100 pt-4">
        <div>
          <h4 className="text-sm font-black text-slate-800">Openings Deductions Schedule</h4>
          <p className="mt-1 text-xs text-slate-500">Doors are listed first, followed by windows and ventilators.</p>
        </div>
        {renderOpeningTable(
          doorOpenings,
          'Doors',
          'Add Door',
          () => addOpening('door', 0, 0, 0.75),
          'No doors yet. Add a door to enter its size and count.',
        )}
        {renderOpeningTable(
          windowOpenings,
          'Windows & Ventilators',
          'Add Window',
          () => addOpening('window', 4, 4, 0.75),
          'No windows or ventilators yet. Add a window to enter its size and count.',
          { label: 'Add Ventilator', onClick: () => addOpening('ventilator', 2, 1.5, 0.75) },
        )}
        {renderOpeningTable(
          otherOpenings,
          'Other Openings',
          'Add Other Opening',
          () => addOpening('other', 3, 7, 0.75),
          'No other openings.',
        )}
      </div>

      {/* Module 5 Results Strip (Gross, Deductions, Net Bricks, Cement, Sand, Cost) */}
      <div className="p-3.5 rounded-xl bg-gradient-to-r from-rose-500/10 to-red-500/10 border border-rose-500/20 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div>
          <span className="text-slate-500 font-medium">Gross Wall Volume: </span>
          <span className="font-extrabold text-slate-800">{format2Dec(estimate?.grossWallVolumeCft || 0)} CFT</span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">Openings Deductions: </span>
          <span className="font-extrabold text-amber-600">- {format2Dec(estimate?.totalDeductionsVolumeCft || 0)} CFT</span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">Parapet Volume: </span>
          <span className="font-extrabold text-slate-800">+ {format2Dec(estimate?.parapetVolumeCft || 0)} CFT</span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">Net Brickwork Volume: </span>
          <span className="font-extrabold text-slate-900">{format2Dec(estimate?.netBrickworkCft || 0)} CFT</span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">Chamber Bricks (Net CFT × 12): </span>
          <span className="font-black text-rose-600 text-sm">{Math.round(estimate?.chamberBricksNos || 0).toLocaleString()} Nos</span>
        </div>
        <div className="flex items-center gap-1.5 font-bold">
          <span className="text-slate-500 uppercase text-[11px]">Superstructure Brickwork Cost:</span>
          <span className="text-sm font-black text-slate-900">
            ₹ {Math.round(estimate?.chamberBrickworkTotalCost || 0).toLocaleString('en-IN')}
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * MODULE 6: Wall & Ceiling Plastering (Inner & Outer)
 */
export function PlasteringModule({ plastering, updatePlastering, estimate, tiles, updateTiles }) {
  const rooms = Array.isArray(plastering?.rooms) ? plastering.rooms : [];
  const outerSurfaces = Array.isArray(plastering?.outerSurfaces) ? plastering.outerSurfaces : [];
  const handleRoomChange = (idx, field, val) => {
    const newRooms = [...rooms];
    newRooms[idx] = { ...newRooms[idx], [field]: field === 'name' ? val : (parseFloat(val) || 0) };
    updatePlastering({ ...plastering, rooms: newRooms });
  };

  const addRoom = (groupKey = 'rooms') => {
    const groupConfig = {
      rooms: { prefix: 'Room', match: (room) => !/toilet|toielt|bath|bathroom|portico|parking|balcony|outdoor/i.test(String(room.name || '')) },
      bathrooms: { prefix: 'Toilet', match: (room) => /toilet|toielt|bath|bathroom/i.test(String(room.name || '')) },
      outdoor: { prefix: 'Portico', match: (room) => /portico|parking|balcony|outdoor/i.test(String(room.name || '')) },
    }[groupKey] || { prefix: 'Room', match: () => true };
    const num = rooms.filter(groupConfig.match).length + 1;
    const newRoom = {
      id: createNextLocalId('room-local', rooms),
      name: `${groupConfig.prefix} ${num}`,
      length: 0,
      breadth: 0,
      height: 0
    };
    updatePlastering({ ...plastering, rooms: [...rooms, newRoom] });
  };

  const removeRoom = (idx) => {
    if (rooms.length <= 1) return;
    updatePlastering({ ...plastering, rooms: rooms.filter((_, i) => i !== idx) });
  };

  const handleOuterSurfaceChange = (idx, field, val) => {
    const next = [...outerSurfaces];
    next[idx] = {
      ...next[idx],
      [field]: field === 'name' ? val : (parseFloat(val) || 0),
      ...(field === 'length' ? { isLengthManual: true } : {}),
      ...(field === 'height' ? { isHeightManual: true } : {}),
      ...(field === 'multiplier' ? { isMultiplierManual: true } : {}),
    };
    updatePlastering({ ...plastering, outerSurfaces: next });
  };

  const addOuterSurface = () => updatePlastering({
    ...plastering,
    outerSurfaces: [...outerSurfaces, {
      id: createNextLocalId('outer-local', outerSurfaces),
      name: '', length: '', height: '', multiplier: 1,
      isLengthManual: true, isHeightManual: true, isMultiplierManual: true,
    }],
  });
  const removeOuterSurface = (idx) => updatePlastering({
    ...plastering, outerSurfaces: outerSurfaces.filter((_, i) => i !== idx),
  });

  const setOuterSurfaceAuto = (idx, field) => {
    const next = [...outerSurfaces];
    next[idx] = {
      ...next[idx],
      [field]: 0,
      [field === 'length' ? 'isLengthManual' : 'isHeightManual']: false,
    };
    updatePlastering({ ...plastering, outerSurfaces: next });
  };

  const isBathroomRoom = (room) => /toilet|toielt|bath|bathroom/i.test(String(room.name || ''));
  const isOutdoorRoom = (room) => /portico|parking|balcony|outdoor/i.test(String(room.name || ''));
  const roomGroups = [
    { key: 'rooms', title: '1. Rooms & Hall', rows: rooms.filter((room) => !isBathroomRoom(room) && !isOutdoorRoom(room)) },
    { key: 'bathrooms', title: '2. Toilet & Bathroom', rows: rooms.filter(isBathroomRoom) },
    { key: 'outdoor', title: '3. Portico & Outdoor', rows: rooms.filter(isOutdoorRoom) },
  ];
  const renderRoomTable = (roomRows, emptyMessage = 'No spaces yet. Use the Add option to add one.') => (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[780px] text-left text-xs">
        <thead><tr className="border-b border-slate-200 bg-slate-50/60 font-bold uppercase text-slate-500">
          <th className="px-3 py-2.5">Room / Space</th><th className="px-3 py-2.5">Length (ft)</th><th className="px-3 py-2.5">Breadth (ft)</th><th className="px-3 py-2.5">Height (ft)</th><th className="px-3 py-2.5 text-right">Ceiling Area</th><th className="px-3 py-2.5 text-right">Wall Area</th><th className="px-3 py-2.5 text-center">Action</th>
        </tr></thead>
        <tbody className="divide-y divide-slate-100 font-medium">
          {roomRows.length ? roomRows.map((room) => {
            const idx = rooms.indexOf(room);
            const length = Number(room.length) || 0;
            const breadth = Number(room.breadth) || 0;
            const height = Number(room.height) || 0;
            return <tr key={room.id || idx}>
              <td className="px-3 py-2"><input value={room.name || ''} onChange={(e) => handleRoomChange(idx, 'name', e.target.value)} className="w-40 rounded border border-slate-200 bg-white px-2 py-1 font-semibold" /></td>
              <td className="px-3 py-2"><NumberInput step="0.5" value={room.length} onChange={(e) => handleRoomChange(idx, 'length', e.target.value)} className="w-20 rounded border border-slate-200 bg-white px-2 py-1 font-bold" /></td>
              <td className="px-3 py-2"><NumberInput step="0.5" value={room.breadth} onChange={(e) => handleRoomChange(idx, 'breadth', e.target.value)} className="w-20 rounded border border-slate-200 bg-white px-2 py-1 font-bold" /></td>
              <td className="px-3 py-2"><NumberInput step="0.5" value={room.height} onChange={(e) => handleRoomChange(idx, 'height', e.target.value)} className="w-20 rounded border border-slate-200 bg-white px-2 py-1" /></td>
              <td className="px-3 py-2 text-right font-bold text-blue-600">{format2Dec(length * breadth)} sq.ft</td>
              <td className="px-3 py-2 text-right font-bold text-slate-800">{format2Dec(2 * (length + breadth) * height)} sq.ft</td>
              <td className="px-3 py-2 text-center"><button type="button" onClick={() => removeRoom(idx)} disabled={rooms.length <= 1} className="p-1 text-slate-400 hover:text-red-500 disabled:opacity-30" aria-label={`Remove ${room.name}`}><Trash2 className="h-3.5 w-3.5" /></button></td>
            </tr>;
          }) : <tr><td colSpan="7" className="px-3 py-5 text-center text-slate-400">{emptyMessage}</td></tr>}
        </tbody>
      </table>
    </div>
  );
  const claddingRows = Array.isArray(estimate?.tileCladdingItems) ? estimate.tileCladdingItems : [];
  const excludedCladdingSourceKeys = Array.isArray(tiles?.excludedCladdingSourceKeys) ? tiles.excludedCladdingSourceKeys : [];
  const updateCladding = (changes) => updateTiles?.({
    ...(tiles || {}), wallCladdingScheduleInitialized: true, ...changes,
  });
  const handleCladdingChange = (idx, field, value) => {
    const next = [...claddingRows];
    next[idx] = {
      ...next[idx],
      [field]: field === 'name' ? value : (value === '' ? '' : (parseFloat(value) || 0)),
      ...(field === 'length' ? { isLengthManual: true } : {}),
      ...(field === 'height' ? { isHeightManual: true } : {}),
    };
    updateCladding({ wallCladdingItems: next });
  };
  const setCladdingDimensionLinked = (idx, field) => {
    const next = [...claddingRows];
    next[idx] = { ...next[idx], [field === 'length' ? 'isLengthManual' : 'isHeightManual']: false };
    updateCladding({ wallCladdingItems: next });
  };
  const addCladdingRow = () => updateCladding({
    wallCladdingItems: [...claddingRows, {
      id: `cladding-${Date.now()}`,
      name: 'Wall cladding',
      kind: 'wall',
      length: 0,
      height: 0,
      isLengthManual: true,
      isHeightManual: true,
    }],
  });
  const removeCladdingRow = (idx) => {
    const row = claddingRows[idx];
    if (!row) return;
    const removedSources = [row.sourceKey, ...(Array.isArray(row.replacesSourceKeys) ? row.replacesSourceKeys : [])].filter(Boolean);
    updateCladding({
      wallCladdingItems: claddingRows.filter((_, rowIndex) => rowIndex !== idx),
      excludedCladdingSourceKeys: [...new Set([...excludedCladdingSourceKeys, ...removedSources])],
    });
  };

  return (
    <div className="p-4 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-5 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
            <Paintbrush className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">6. Plastering (Ceiling 1:3, Wall Inner 1:6 & Outer 1:6)</h3>
            <p className="text-xs text-slate-500">Room-wise dimensions for Ceiling Area, Internal Wall Runs & Outer Surfaces</p>
          </div>
        </div>
      </div>

      {roomGroups.map((group) => (
        <section key={group.key} className="rounded-xl border border-slate-200 bg-slate-50/50">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <h4 className="text-sm font-bold text-slate-800">{group.title}<span className="ml-2 text-xs font-medium text-slate-500">{group.rows.length} spaces</span></h4>
            <button type="button" onClick={() => addRoom(group.key)} className="flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100">
              <PlusCircle className="h-4 w-4" /> {group.key === 'bathrooms' ? 'Add Toilet / Bathroom' : group.key === 'outdoor' ? 'Add Portico / Outdoor' : 'Add Room'}
            </button>
          </div>
          <div className="border-t border-slate-200 p-3">
            {renderRoomTable(group.rows, 'No spaces yet. Use the Add button above to add one.')}
          </div>
        </section>
      ))}

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <h4 className="text-sm font-bold text-slate-800">4. Outer Wall Plastering Surfaces <span className="ml-2 text-xs font-medium text-slate-500">{outerSurfaces.length} surfaces</span></h4>
          <button type="button" onClick={addOuterSurface} className="flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100"><PlusCircle className="h-4 w-4" /> Add Surface</button>
        </div>
        <div className="space-y-3 border-t border-slate-200 p-3">
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[560px] text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase font-bold">
              <tr>
                <th className="px-3 py-2">Surface</th>
                <th className="px-3 py-2">Length (ft)</th>
                <th className="px-3 py-2">Height (ft)</th>
                <th className="px-3 py-2">Faces</th>
                <th className="px-3 py-2 text-right">Area (sq.ft)</th>
                <th className="px-3 py-2 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {outerSurfaces.map((surface, idx) => {
                const calculated = estimate?.itemizedOuterSurfaces?.find((item) => item.id === surface.id) || surface;
                return (
                  <tr key={surface.id || idx}>
                    <td className="px-3 py-2"><input value={surface.name || ''} onChange={(e) => handleOuterSurfaceChange(idx, 'name', e.target.value)} className="w-40 rounded border border-slate-200 px-2 py-1 font-semibold" /></td>
                    <td className="px-3 py-2"><NumberInput type="number" step="0.1" value={calculated.length ?? 0} onChange={(e) => handleOuterSurfaceChange(idx, 'length', e.target.value)} className="w-20 rounded border border-slate-200 px-2 py-1" />{surface.isLengthManual && ['o1', 'o2', 'o3'].includes(surface.id) && <button type="button" onClick={() => setOuterSurfaceAuto(idx, 'length')} className="mt-1 block text-[10px] font-bold text-blue-600">Use linked length</button>}</td>
                    <td className="px-3 py-2"><NumberInput type="number" step="0.1" value={calculated.height ?? 0} onChange={(e) => handleOuterSurfaceChange(idx, 'height', e.target.value)} className="w-20 rounded border border-slate-200 px-2 py-1" />{surface.isHeightManual && ['o1', 'o2', 'o3'].includes(surface.id) && <button type="button" onClick={() => setOuterSurfaceAuto(idx, 'height')} className="mt-1 block text-[10px] font-bold text-blue-600">{surface.id === 'o2' ? 'Use linked height' : 'Use Excel default'}</button>}</td>
                    <td className="px-3 py-2"><NumberInput type="number" min="0" step="1" value={calculated.multiplier ?? 1} onChange={(e) => handleOuterSurfaceChange(idx, 'multiplier', e.target.value)} className={`w-16 rounded border px-2 py-1 ${surface.isMultiplierManual ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-white'}`} aria-label={`${surface.name} faces`} />{surface.isMultiplierManual && <button type="button" onClick={() => { const next = [...outerSurfaces]; next[idx] = { ...next[idx], multiplier: surface.id === 'o3' ? 2 : 1, isMultiplierManual: false }; updatePlastering({ ...plastering, outerSurfaces: next }); }} className="mt-1 block text-[10px] font-bold text-blue-600">Use default faces</button>}</td>
                    <td className="px-3 py-2 text-right font-bold text-indigo-700">{(Number(calculated.area) || 0).toFixed(2)}</td>
                    <td className="px-3 py-2 text-center">{!['o1', 'o2', 'o3'].includes(surface.id) && <button type="button" onClick={() => removeOuterSurface(idx)} aria-label="Remove surface" className="rounded p-1 text-slate-400 hover:text-red-600"><Trash2 className="h-3.5 w-3.5" /></button>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-slate-50/50">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <h4 className="text-sm font-bold text-slate-800">5. Wall cladding & Dado Works</h4>
          <div className="flex flex-wrap items-center gap-2">
            {excludedCladdingSourceKeys.length > 0 && (
              <button type="button" onClick={() => updateCladding({ excludedCladdingSourceKeys: [] })} className="rounded-lg bg-white px-3 py-2 text-xs font-bold text-blue-700 ring-1 ring-slate-200">Restore linked surfaces</button>
            )}
            <button type="button" onClick={addCladdingRow} className="flex items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100">
              <PlusCircle className="h-4 w-4" /> Add Wall Surface
            </button>
          </div>
        </div>
        <div className="border-t border-slate-200 p-3">
          <p className="mb-3 text-xs text-slate-500">Area calculates automatically: Length × Height. Section 8 shows the total.</p>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="bg-slate-50 text-slate-500"><tr className="font-bold uppercase">
                <th className="px-3 py-2.5">Name</th><th className="px-3 py-2.5">Length (ft)</th><th className="px-3 py-2.5">Height (ft)</th><th className="px-3 py-2.5 text-right">Area (sq.ft)</th><th className="px-3 py-2.5 text-center">Action</th>
              </tr></thead>
              <tbody className="divide-y divide-slate-100">
                {claddingRows.length ? claddingRows.map((row, idx) => (
                  <tr key={row.id || idx}>
                    <td className="px-3 py-2"><input value={row.name || ''} onChange={(e) => handleCladdingChange(idx, 'name', e.target.value)} className="w-52 rounded border border-slate-200 bg-white px-2 py-1.5 font-semibold" /></td>
                    <td className="px-3 py-2"><NumberInput min="0" step="0.1" value={row.length} onChange={(e) => handleCladdingChange(idx, 'length', e.target.value)} className={`w-28 rounded border px-2 py-1.5 ${row.isLengthManual ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-white'}`} aria-label={`${row.name} length`} />{row.sourceKey && !row.isLengthManual && <span className="mt-1 block text-[10px] font-semibold text-emerald-700">Auto linked</span>}{row.sourceKey && row.isLengthManual && <button type="button" onClick={() => setCladdingDimensionLinked(idx, 'length')} className="mt-1 block text-[10px] font-bold text-blue-600">Use linked</button>}</td>
                    <td className="px-3 py-2"><NumberInput min="0" step="0.1" value={row.height} onChange={(e) => handleCladdingChange(idx, 'height', e.target.value)} className={`w-28 rounded border px-2 py-1.5 ${row.isHeightManual ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-white'}`} aria-label={`${row.name} height`} />{row.sourceKey && !row.isHeightManual && <span className="mt-1 block text-[10px] font-semibold text-emerald-700">Auto linked</span>}{row.sourceKey && row.isHeightManual && <button type="button" onClick={() => setCladdingDimensionLinked(idx, 'height')} className="mt-1 block text-[10px] font-bold text-blue-600">Use linked</button>}</td>
                    <td className="px-3 py-2 text-right font-extrabold text-indigo-700">{format2Dec(row.area)} sq.ft</td>
                    <td className="px-3 py-2 text-center"><button type="button" onClick={() => removeCladdingRow(idx)} className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label={`Remove ${row.name}`}><Trash2 className="h-3.5 w-3.5" /></button></td>
                  </tr>
                )) : <tr><td colSpan="5" className="px-3 py-6 text-center text-slate-400">No wall surfaces yet. Add one or enter kitchen and bathroom dimensions above.</td></tr>}
              </tbody>
              <tfoot><tr className="border-t-2 border-slate-200 bg-slate-50 font-bold"><td colSpan="3" className="px-3 py-2.5">Total cladding & dado area</td><td className="px-3 py-2.5 text-right text-indigo-700">{format2Dec(claddingRows.reduce((sum, row) => sum + (Number(row.area) || 0), 0))} sq.ft</td><td /></tr></tfoot>
            </table>
          </div>
        </div>
      </section>

      {/* Module 6 Results Strip (Ceiling, Inner Wall, Outer Wall, Total Plaster & Costs) */}
      <div className="p-3.5 rounded-xl bg-gradient-to-r from-amber-500/10 to-orange-500/10 border border-amber-500/20 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div>
          <span className="text-slate-500 font-medium">Ceiling Plaster (1:3): </span>
          <span className="font-extrabold text-blue-600">{format2Dec(estimate?.totalCeilingSqft || 0)} Sq.ft</span>
          {(Number(estimate?.ceilingSlabAreaSqft) || 0) > 0 && (
            <span className="ml-1 text-[11px] font-semibold text-teal-700">
              Includes Section 7 Counter Slab & Lofts: {format2Dec(estimate.counterLoftCeilingAreaSqft || 0)} Sq.ft · Paran Slab: {format2Dec(estimate.paranCeilingAreaSqft || 0)} Sq.ft
            </span>
          )}
        </div>
        <div>
          <span className="text-slate-500 font-medium">Inner Wall Plaster (1:6): </span>
          <span className="font-extrabold text-slate-800">{format2Dec(estimate?.netInnerPlasteringSqft || 0)} Sq.ft</span>
          {(Number(estimate?.innerPlasterDeductionsSqft) || 0) > 0 && (
            <span className="text-[11px] text-slate-500 ml-1">
              ({format2Dec(estimate?.totalInnerWallGrossSqft || 0)} − {format2Dec((Number(estimate?.innerPlasterDeductionsSqft) || 0) / 2)})
            </span>
          )}
        </div>
        <div>
          <span className="text-slate-500 font-medium">Outer Wall Plaster (1:6): </span>
          <span className="font-extrabold text-slate-800">{format2Dec(estimate?.totalOuterPlasteringSqft || 0)} Sq.ft</span>
          {(Number(estimate?.innerPlasterDeductionsSqft) || 0) > 0 && (
            <span className="text-[11px] text-slate-500 ml-1">
              ({format2Dec(estimate?.grossOuterPlasteringSqft || 0)} − {format2Dec((Number(estimate?.innerPlasterDeductionsSqft) || 0) / 2)})
            </span>
          )}
        </div>
        <div>
          <span className="text-slate-500 font-medium">Total Inner Plastering: </span>
          <span className="font-black text-emerald-700">
            {format2Dec((estimate?.totalCeilingSqft || 0) + (estimate?.netInnerPlasteringSqft || 0))} Sq.ft
          </span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">Total Outer Plastering: </span>
          <span className="font-black text-indigo-700">
            {format2Dec(estimate?.totalOuterPlasteringSqft || 0)} Sq.ft
          </span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">Total Plastering: </span>
          <span className="font-black text-amber-600 text-sm">
            {format2Dec((estimate?.totalCeilingSqft || 0) + (estimate?.netInnerPlasteringSqft || 0) + (estimate?.totalOuterPlasteringSqft || 0))} Sq.ft
          </span>
        </div>
        <div className="flex items-center gap-1.5 font-bold">
          <span className="text-slate-500 uppercase text-[11px]">Plastering Total Cost:</span>
          <span className="text-sm font-black text-slate-900">
            ₹ {Math.round((estimate?.ceilingPlasterTotalCost || 0) + (estimate?.wallPlasterTotalCost || 0)).toLocaleString('en-IN')}
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * MODULE 7: Sill Beam, Lintel Beam & Lofts/Sunshades RCC (DATA SHEET 8)
 */
export function SillLintelModule({ sillLintel, sillAndLintel: propSillAndLintel, updateSillLintel, estimate, builtup, brickwork, materialsCatalog, materialSelections, updateMaterialSelection }) {
  const currentData = sillLintel || propSillAndLintel || {};

  // Auto-linked defaults from Section 1 & Section 5:
  const gfFloor = builtup?.floors?.[0];
  const gfLength = gfFloor?.length !== undefined ? Number(gfFloor.length) : 22;
  const gfBreadth = gfFloor?.breadth !== undefined ? Number(gfFloor.breadth) : 39;
  const autoSillLength = 2 * (gfLength + gfBreadth); // 2*(22+39) = 122 RFT

  const totalBrickworkWallLength = (brickwork?.walls || []).reduce((acc, w) => acc + (Number(w.length) || 0), 0);
  const autoLintelLength = totalBrickworkWallLength; // 111+84+0+50 = 245 RFT

  const isManualSill = Boolean(currentData.isSillManual);
  const sillLength = isManualSill ? (currentData.sillLength ?? autoSillLength) : (currentData.sillLength ?? autoSillLength);
  const sillB = currentData.sillB ?? 0.75;
  const sillD = currentData.sillD ?? 0.25;

  const isManualLintel = Boolean(currentData.isLintelManual);
  const lintelLength = isManualLintel ? (currentData.lintelLength ?? autoLintelLength) : (currentData.lintelLength ?? autoLintelLength);
  const lintelB = currentData.lintelB ?? 0.75;
  const lintelD = currentData.lintelD ?? 0.50;
  const isManualBasementBelt = Boolean(currentData.isBasementBeltManual);
  const basementBeltLength = isManualBasementBelt
    ? (currentData.basementBeltLength ?? 0)
    : (estimate?.bsmPerimeter ?? currentData.basementBeltLength ?? 0);
  const basementBeltB = currentData.basementBeltB ?? 0.75;
  const basementBeltD = currentData.basementBeltD ?? 0.5;

  const DEFAULT_SLABS = [
    { id: 's1', name: 'Kitchen Counter Slab', length: 16, breadth: 3.0, depth: 0.25 },
    { id: 's2', name: 'Bedrooms & Kitchen Lofts', length: 30, breadth: 1.75, depth: 0.25 },
    { id: 's3', name: 'Window Sunshades', length: 22.5, breadth: 2.25, depth: 0.25 },
    { id: 's4', name: 'Paran / Cupboard Slab', length: 6.5, breadth: 4.0, depth: 0.333 },
  ];

  const slabs = Array.isArray(currentData.slabs)
    ? currentData.slabs 
    : DEFAULT_SLABS;

  const handleFieldChange = (field, val) => {
    const parsed = val === '' ? '' : (isNaN(val) ? val : parseFloat(val));
    const manualFlag = field === 'sillLength' ? { isSillManual: true }
      : field === 'lintelLength' ? { isLintelManual: true }
        : field === 'basementBeltLength' ? { isBasementBeltManual: true } : {};
    updateSillLintel({
      ...currentData,
      slabs,
      [field]: parsed,
      ...manualFlag
    });
  };

  const handleSlabChange = (idx, field, val) => {
    const newSlabs = [...slabs];
    const isSunshadeSlab = newSlabs[idx]?.id === 's3' || /window sunshade/i.test(String(newSlabs[idx]?.name || ''));
    newSlabs[idx] = { 
      ...newSlabs[idx], 
      ...(isParanSlab(newSlabs[idx]) ? { kind: 'paran' } : {}),
      [field]: field === 'name' ? val : (val === '' ? '' : (isNaN(val) ? val : parseFloat(val))),
      ...(isSunshadeSlab && field === 'length' ? { isLengthManual: true } : {}),
      ...(isSunshadeSlab && field === 'breadth' ? { isBreadthManual: true } : {}),
    };
    updateSillLintel({ ...currentData, slabs: newSlabs });
  };

  const setSunshadeLinked = (idx, field) => {
    const next = [...slabs];
    next[idx] = { ...next[idx], [field === 'length' ? 'isLengthManual' : 'isBreadthManual']: false };
    updateSillLintel({ ...currentData, slabs: next });
  };

  const addSlab = () => {
    const num = slabs.length + 1;
    const newSlab = {
      id: `s${Date.now()}`,
      name: `RCC Slab / Loft ${num}`,
      length: 0,
      breadth: 0,
      depth: 0
    };
    updateSillLintel({ ...currentData, slabs: [...slabs, newSlab] });
  };

  const addParanSlab = () => {
    const count = slabs.filter(isParanSlab).length;
    const newSlab = { id: createNextLocalId('paran', slabs), kind: 'paran', name: `Paran Slab ${count + 1}`, length: 0, breadth: 0, depth: 0.25, faces: 1 };
    updateSillLintel({ ...currentData, slabs: [...slabs, newSlab] });
  };

  const removeSlab = (idx) => {
    updateSillLintel({ ...currentData, slabs: slabs.filter((_, i) => i !== idx) });
  };

  return (
    <div className="p-4 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-5 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
            <Hammer className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">7. Sill, Lintel, Basement Belt & Lofts/Sunshades RCC</h3>
            <p className="text-xs text-slate-500">M15 sill, lintel and basement belt beams, plus RCC lofts and sunshades</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {[
            ['Sill grade', 'sillGradeId', materialSelections?.sillGradeId ?? materialSelections?.sillLintelGradeId],
            ['Lintel grade', 'lintelGradeId', materialSelections?.lintelGradeId ?? materialSelections?.sillLintelGradeId],
            ['Belt grade', 'basementBeltGradeId', materialSelections?.basementBeltGradeId ?? materialSelections?.lintelGradeId ?? materialSelections?.sillLintelGradeId],
          ].map(([label, key, value]) => (
            <MaterialSelectDropdown key={key} label={label} category="concrete_grade" value={value}
              onChange={updateMaterialSelection ? (v) => updateMaterialSelection(key, v) : null}
              materialsCatalog={materialsCatalog} defaultLabel="M-15 (1:2:4)" />
          ))}
        </div>
      </div>

      {/* Sill & Lintel Dimensions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2">
          <div className="flex justify-between items-center text-xs font-bold text-slate-700">
            <span className="flex items-center gap-1.5">
              <span>Sill Concrete Beam (Window Bottom)</span>
              <span className="text-[10px] text-blue-600 bg-blue-100/60 px-1 rounded font-semibold">
                Outer Perimeter 🔗
              </span>
            </span>
            <span className="text-blue-600 font-black">{format2Dec((sillLength || 0) * (sillB || 0.75) * (sillD || 0.25))} CFT</span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div>
              <label className="text-slate-400 block mb-1">Length (RFT)</label>
              <NumberInput
                type="number"
                value={sillLength}
                onChange={(e) => handleFieldChange('sillLength', e.target.value)}
                className="w-full px-2 py-1 rounded border border-slate-200 bg-white font-bold"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Width (ft)</label>
              <NumberInput
                type="number"
                step="0.05"
                value={sillB}
                onChange={(e) => handleFieldChange('sillB', e.target.value)}
                className="w-full px-2 py-1 rounded border border-slate-200 bg-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Depth (ft)</label>
              <NumberInput
                type="number"
                step="0.05"
                value={sillD}
                onChange={(e) => handleFieldChange('sillD', e.target.value)}
                className="w-full px-2 py-1 rounded border border-slate-200 bg-white"
              />
            </div>
          </div>
          <div className="text-[11px] text-slate-500">Steel · {format2Dec(estimate?.sillSteelKg || 0)} kg · length × 0.75 × 0.5 × 3.9 by default</div>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2">
          <div className="flex justify-between items-center text-xs font-bold text-slate-700">
            <span className="flex items-center gap-1.5">
              <span>Lintel Concrete Beam (Throughout)</span>
              <span className="text-[10px] text-indigo-600 bg-indigo-100/60 px-1 rounded font-semibold">
                Superstructure Walls 🔗
              </span>
            </span>
            <span className="text-indigo-600 font-black">{format2Dec((lintelLength || 0) * (lintelB || 0.75) * (lintelD || 0.5))} CFT</span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div>
              <label className="text-slate-400 block mb-1">Length (RFT)</label>
              <NumberInput
                type="number"
                value={lintelLength}
                onChange={(e) => handleFieldChange('lintelLength', e.target.value)}
                className="w-full px-2 py-1 rounded border border-slate-200 bg-white font-bold"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Width (ft)</label>
              <NumberInput
                type="number"
                step="0.05"
                value={lintelB}
                onChange={(e) => handleFieldChange('lintelB', e.target.value)}
                className="w-full px-2 py-1 rounded border border-slate-200 bg-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Depth (ft)</label>
              <NumberInput
                type="number"
                step="0.05"
                value={lintelD}
                onChange={(e) => handleFieldChange('lintelD', e.target.value)}
                className="w-full px-2 py-1 rounded border border-slate-200 bg-white"
              />
            </div>
          </div>
          <div className="text-[11px] text-slate-500">Steel · {format2Dec(estimate?.lintelSteelKg || 0)} kg · length × 0.75 × 0.5 × 3.9 by default</div>
        </div>

        <div className="p-4 rounded-xl border border-teal-200 bg-teal-50/40 space-y-2">
          <div className="flex justify-between items-center text-xs font-bold text-slate-700">
            <span className="flex items-center gap-1.5">
              <span>Basement Belt Beam</span>
              <span className="text-[10px] text-teal-700 bg-teal-100/70 px-1 rounded font-semibold">
                Basement Perimeter
              </span>
            </span>
            <span className="text-teal-700 font-black">
              {format2Dec(basementBeltLength * basementBeltB * basementBeltD)} CFT
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div>
              <label className="text-slate-400 block mb-1">Length (RFT)</label>
              <NumberInput
                type="number"
                value={basementBeltLength}
                onChange={(e) => handleFieldChange('basementBeltLength', e.target.value)}
                className="w-full px-2 py-1 rounded border border-slate-200 bg-white font-bold"
              />
              {!isManualBasementBelt && <span className="mt-1 block text-[10px] font-semibold text-emerald-700">Auto from basement perimeter</span>}
              {isManualBasementBelt && <button type="button" onClick={() => updateSillLintel({ ...currentData, basementBeltLength: 0, isBasementBeltManual: false })} className="mt-1 block text-[10px] font-bold text-blue-600">Use linked perimeter</button>}
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Width (ft)</label>
              <NumberInput type="number" step="0.05" value={basementBeltB} onChange={(e) => handleFieldChange('basementBeltB', e.target.value)} className="w-full px-2 py-1 rounded border border-slate-200 bg-white" />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Depth (ft)</label>
              <NumberInput type="number" step="0.05" value={basementBeltD} onChange={(e) => handleFieldChange('basementBeltD', e.target.value)} className="w-full px-2 py-1 rounded border border-slate-200 bg-white" />
            </div>
          </div>
          <div className="text-[11px] text-slate-400">M15 concrete; calculated separately in BOQ</div>
        </div>
      </div>

      <details className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <summary className="cursor-pointer text-sm font-bold text-slate-700">Beam reinforcement schedule</summary>
        <p className="my-2 text-xs text-slate-500">Entering stirrup diameter, spacing or count switches that beam to its bar schedule. Extra length is per longitudinal bar for laps and anchorage.</p>
        <div className="grid gap-4 lg:grid-cols-3">
          {[
            { prefix: 'sill', label: 'Sill beam', count: 2, diameter: 8 },
            { prefix: 'lintel', label: 'Lintel beam', diameter: 10 },
            { prefix: 'basementBelt', label: 'Basement belt' },
          ].map(({ prefix, label, count, diameter }) => (
            <div key={prefix} className="space-y-2 rounded-lg border border-slate-200 bg-white p-3">
              <h4 className="text-xs font-bold text-slate-700">{label}</h4>
              {[
                ['BarCount', 'Longitudinal bars', count], ['BarDiameterMm', 'Bar diameter (mm)', diameter],
                ['ExtraLengthFt', 'Extra length per bar (ft)'], ['StirrupDiameterMm', 'Stirrup diameter (mm)'],
                ['StirrupSpacingFt', 'Stirrup spacing (ft)'], ['StirrupCount', 'Stirrup count (optional override)'], ['CoverMm', 'Cover (mm)'],
                ['HookLengthMm', 'Hook length per end (mm)'],
              ].map(([suffix, fieldLabel, fallback]) => (
                <label key={suffix} className="block text-[11px] font-semibold text-slate-600">
                  {fieldLabel}
                  <NumberInput min="0" step="any" value={currentData[`${prefix}${suffix}`] ?? fallback ?? ''}
                    onChange={(e) => handleFieldChange(`${prefix}${suffix}`, e.target.value)}
                    className="mt-1 w-full rounded border border-slate-200 bg-white px-2 py-1 text-slate-900" />
                </label>
              ))}
            </div>
          ))}
        </div>
      </details>

      <details className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <summary className="cursor-pointer text-sm font-bold text-slate-700">Verified steel quantities</summary>
        <p className="my-2 text-xs text-slate-500">Enter approved total kg to override the estimate factors. Blank fields use the configured factors. Roof override covers beams and slab together.</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ['footings', 'Footings'], ['columns', 'Columns'], ['plinth', 'Plinth beams'],
            ['sill', 'Sill beam'], ['lintel', 'Lintel beam'], ['basementBelt', 'Basement belt'],
            ['lofts', 'Lofts and sunshades'], ['roof', 'Roof beams and slab'], ['staircase', 'Staircase slab'],
          ].map(([key, label]) => (
            <label key={key} className="text-xs font-semibold text-slate-600">
              {label} (kg)
              <input type="number" min="0" step="any" value={currentData.steelTakeoff?.[key] ?? ''}
                placeholder="Preliminary" className="mt-1 w-full rounded border border-slate-200 bg-white px-2 py-1"
                onChange={(e) => updateSillLintel({ ...currentData, steelTakeoff: { ...(currentData.steelTakeoff || {}), [key]: e.target.value } })} />
            </label>
          ))}
        </div>
      </details>

      {/* Lofts & Sunshades Table */}
      <div className="space-y-2 pt-2 border-t border-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-700 uppercase">Lofts, Sunshades & Counter Slabs</span>
          <button
            type="button"
            onClick={addSlab}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-xl transition-colors"
          >
            <PlusCircle className="w-4 h-4" />
            Add Loft / Sunshade / Slab
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 font-bold text-slate-500 uppercase bg-slate-50/60">
                <th className="py-2 px-3">Description</th>
                <th className="py-2 px-3">Length (ft)</th>
                <th className="py-2 px-3">Breadth / Projection (ft)</th>
                <th className="py-2 px-3">Thickness (ft)</th>
                <th className="py-2 px-3 text-right">Area (Sq.ft)</th>
                <th className="py-2 px-3 text-right">Volume (CFT)</th>
                <th className="py-2 px-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {slabs.map((s, idx) => {
                if (isParanSlab(s)) return null;
                const isSunshadeSlab = s.id === 's3' || /window sunshade/i.test(String(s.name || ''));
                const linkedSunshade = estimate?.itemizedOuterSurfaces?.find((surface) => surface.id === 'o3');
                const length = isSunshadeSlab && !s.isLengthManual ? (linkedSunshade?.length ?? estimate?.linkedSunshadeLength ?? s.length ?? 0) : (Number(s.length) || 0);
                const breadth = isSunshadeSlab && !s.isBreadthManual ? (linkedSunshade?.height ?? s.breadth ?? 0) : (Number(s.breadth) || 0);
                const vol = length * breadth * (Number(s.depth) || 0.25);
                return (
                  <tr key={s.id || idx} className="hover:bg-slate-50/50:bg-slate-800/30">
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        value={s.name}
                        onChange={(e) => handleSlabChange(idx, 'name', e.target.value)}
                        className="w-48 px-2 py-1 rounded border border-slate-200 bg-white font-semibold"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <NumberInput
                        type="number"
                        step="0.5"
                        value={length}
                        onChange={(e) => handleSlabChange(idx, 'length', e.target.value)}
                        className="w-24 px-2 py-1 rounded border border-slate-200 bg-white font-bold"
                      />
                      {isSunshadeSlab && !s.isLengthManual && <span className="mt-1 block text-[10px] font-semibold text-emerald-700">Auto from Section 6</span>}
                      {isSunshadeSlab && s.isLengthManual && <button type="button" onClick={() => setSunshadeLinked(idx, 'length')} className="mt-1 block text-[10px] font-bold text-blue-600">Use linked length</button>}
                    </td>
                    <td className="py-2 px-3">
                      <NumberInput
                        type="number"
                        step="0.05"
                        value={breadth}
                        onChange={(e) => handleSlabChange(idx, 'breadth', e.target.value)}
                        className="w-24 px-2 py-1 rounded border border-slate-200 bg-white"
                      />
                      {isSunshadeSlab && !s.isBreadthManual && <span className="mt-1 block text-[10px] font-semibold text-emerald-700">Auto projection from Section 6</span>}
                      {isSunshadeSlab && s.isBreadthManual && <button type="button" onClick={() => setSunshadeLinked(idx, 'breadth')} className="mt-1 block text-[10px] font-bold text-blue-600">Use linked projection</button>}
                    </td>
                    <td className="py-2 px-3">
                      <NumberInput
                        type="number"
                        step="0.05"
                        value={s.depth || ''}
                        onChange={(e) => handleSlabChange(idx, 'depth', e.target.value)}
                        className="w-24 px-2 py-1 rounded border border-slate-200 bg-white"
                      />
                    </td>
                    <td className="py-2 px-3 text-right font-bold text-teal-700">
                      {format2Dec(length * breadth)} Sq.ft
                    </td>
                    <td className="py-2 px-3 text-right font-bold text-indigo-600">
                      {Math.round(vol * 100) / 100} CFT
                    </td>
                    <td className="py-2 px-3 text-center">
                      <button
                        onClick={() => removeSlab(idx)}
                        className="p-1 text-slate-400 hover:text-red-500 disabled:opacity-30"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-slate-50/80 font-bold text-xs">
                <td colSpan="4" className="py-2 px-3 text-slate-700">Total Slabs/Lofts:</td>
                <td className="py-2 px-3 text-right font-black text-teal-700">
                  {format2Dec((estimate?.itemizedSlabs || []).filter(s => !isParanSlab(s)).reduce((sum, s) => sum + s.areaSqft, 0))} Sq.ft
                </td>
                <td className="py-2 px-3 text-right font-black text-indigo-600">
                  {format2Dec((estimate?.itemizedSlabs || []).filter(s => !isParanSlab(s)).reduce((sum, s) => sum + s.volumeCft, 0))} CFT
                </td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <section className="space-y-2 border-t border-slate-100 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs font-bold uppercase text-slate-700">Paran Slab</h4>
          <button type="button" onClick={addParanSlab} className="flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-600 hover:bg-indigo-100">
            <PlusCircle className="h-4 w-4" /> Add Paran Slab
          </button>
        </div>
        <p className="text-[11px] text-slate-500">Area = Length × Breadth × Faces · Volume = Length × Breadth × Thickness</p>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead><tr className="border-b border-slate-200 bg-slate-50/60 font-bold uppercase text-slate-500">
              {['Description', 'Length (ft)', 'Breadth (ft)', 'Thickness (ft)', 'Faces', 'Area (Sq.ft)', 'Volume (CFT)', 'Action'].map(label => <th key={label} className="px-3 py-2">{label}</th>)}
            </tr></thead>
            <tbody className="divide-y divide-slate-100">
              {slabs.map((s, idx) => {
                if (!isParanSlab(s)) return null;
                const faces = Math.max(0, Math.floor(Number(s.faces ?? 1) || 0));
                const area = (Number(s.length) || 0) * (Number(s.breadth) || 0) * faces;
                return <tr key={s.id || idx}>
                  <td className="px-3 py-2"><input aria-label="Paran slab description" value={s.name ?? ''} onChange={e => handleSlabChange(idx, 'name', e.target.value)} className="w-40 rounded border border-slate-200 bg-white px-2 py-1" /></td>
                  {['length', 'breadth', 'depth', 'faces'].map(field => <td key={field} className="px-3 py-2">
                    <NumberInput type="number" min="0" step={field === 'faces' ? '1' : 'any'} aria-label={`Paran slab ${field}`} value={field === 'faces' ? (s.faces ?? 1) : (s[field] ?? '')} onChange={e => handleSlabChange(idx, field, e.target.value)} className="w-20 rounded border border-slate-200 bg-white px-2 py-1" />
                  </td>)}
                  <td className="px-3 py-2 font-bold text-teal-700">{format2Dec(area)} Sq.ft</td>
                  <td className="px-3 py-2 font-bold text-indigo-600">{format2Dec((Number(s.length) || 0) * (Number(s.breadth) || 0) * (Number(s.depth) || 0))} CFT</td>
                  <td className="px-3 py-2"><button type="button" aria-label="Remove Paran Slab" onClick={() => removeSlab(idx)} className="text-slate-400 hover:text-red-500"><Trash2 className="h-4 w-4" /></button></td>
                </tr>;
              })}
            </tbody>
            <tfoot><tr className="border-t border-slate-200 bg-slate-50 font-bold"><td colSpan="5" className="px-3 py-2">Total Paran Slab</td>
              <td className="px-3 py-2">{format2Dec((estimate?.itemizedSlabs || []).filter(isParanSlab).reduce((sum, s) => sum + s.areaSqft, 0))} Sq.ft</td>
              <td className="px-3 py-2">{format2Dec((estimate?.itemizedSlabs || []).filter(isParanSlab).reduce((sum, s) => sum + s.volumeCft, 0))} CFT</td><td />
            </tr></tfoot>
          </table>
        </div>
      </section>

      {/* Module 7 Results Strip (Sill CFT, Lintel CFT, Lofts CFT, Rebar & Total Cost) */}
      <div className="p-3.5 rounded-xl bg-gradient-to-r from-teal-500/10 to-indigo-500/10 border border-teal-500/20 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div>
          <span className="text-slate-500 font-medium">Sill Concrete Beam: </span>
          <span className="font-extrabold text-blue-600">
            {format2Dec((sillLength || 0) * (sillB || 0.75) * (sillD || 0.25))} CFT ({format2Dec(estimate?.sillSteelKg)} kg steel)
          </span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">Lintel Beam: </span>
          <span className="font-extrabold text-indigo-600">
            {format2Dec((lintelLength || 0) * (lintelB || 0.75) * (lintelD || 0.5))} CFT ({format2Dec(estimate?.lintelSteelKg)} kg steel)
          </span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">Basement Belt: </span>
          <span className="font-extrabold text-teal-700">{format2Dec(estimate?.basementBeltVolCft || 0)} CFT</span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">Sill + Lintel + Belt Total: </span>
          <span className="font-black text-indigo-700">{format2Dec(estimate?.totalBeamConcreteCft || 0)} CFT</span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">Lofts & Sunshades (M20): </span>
          <span className="font-extrabold text-slate-800">
            {format2Dec(estimate?.totalLoftsVolumeCft)} CFT
          </span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">Total Rebar: </span>
          <span className="font-black text-teal-600">
            {format2Dec((estimate?.sillSteelKg || 0) + (estimate?.lintelSteelKg || 0) + (estimate?.basementBeltSteelKg || 0) + (estimate?.loftsSteelKg || 0))} kg
          </span>
        </div>
        <div className="flex items-center gap-1.5 font-bold">
          <span className="text-slate-500 uppercase text-[11px]">Sill, Lintel & Lofts Cost:</span>
          <span className="text-sm font-black text-slate-900">
            ₹ {format2Dec((estimate?.sillTotalCost || 0) + (estimate?.lintelTotalCost || 0) + (estimate?.basementBeltTotalCost || 0) + (estimate?.loftsTotalCost || 0))}
          </span>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// SECTION 8: TILES & GRANITE WORK (Sheet 6.TILES WORK)
// =============================================================================
export function TilesModule({ tiles, updateTiles, estimate }) {
  const currentData = tiles || {};

  const MANUAL_FLAGS = {
    flooringArea: 'isFlooringManual',
    bathroomFloorArea: 'isBathroomFloorManual',
    parkingArea: 'isParkingManual',
    kitchenWallArea: 'isKitchenWallManual',
    bathroomWallArea: 'isBathroomWallManual',
    skirtingLength: 'isSkirtingManual',
    countertopArea: 'isCountertopManual',
  };

  const handleChange = (field, val) => {
    const manualKey = MANUAL_FLAGS[field];
    updateTiles({
      ...currentData,
      [field]: val === '' ? '' : (isNaN(val) ? val : parseFloat(val)),
      ...(manualKey ? { [manualKey]: true } : {}),
    });
  };

  const handleResetAuto = (field) => {
    const manualKey = MANUAL_FLAGS[field];
    updateTiles({
      ...currentData,
      ...(manualKey ? { [manualKey]: false } : {}),
    });
  };

  const getVal = (field, estVal) => {
    const manualKey = MANUAL_FLAGS[field];
    if (manualKey && currentData[manualKey] && currentData[field] !== undefined) {
      return currentData[field];
    }
    return Math.round((Number(estVal) || 0) * 100) / 100;
  };

  return (
    <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-amber-50 text-amber-600 rounded-xl">
              <Layers className="w-5 h-5" />
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-600 uppercase tracking-wider">
              Section 08
            </span>
            <h2 className="text-lg font-bold text-slate-800">
              Tiles & Granite Works
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Vitrified flooring, bathroom anti-skid, wall dadoing, granite countertops, skirting and underbed mortar
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {[
          { field: 'flooringArea', label: 'Flooring', unit: 'Sq.ft', est: estimate?.tileFlooringSqft, note: 'Hall + bedrooms + pooja + kitchen' },
          { field: 'bathroomFloorArea', label: 'Bathroom Flooring', unit: 'Sq.ft', est: estimate?.tileBathroomFloorSqft, note: 'Toilet floor areas' },
          { field: 'parkingArea', label: 'Parking', unit: 'Sq.ft', est: estimate?.tileParkingSqft, note: 'Portico / outdoor areas' },
          { field: 'kitchenWallArea', label: 'Kitchen Wall', unit: 'Sq.ft', est: estimate?.tileKitchenWallSqft, note: 'Linked to Section 6 wall cladding', linked: true },
          { field: 'bathroomWallArea', label: 'Bathroom Wall', unit: 'Sq.ft', est: estimate?.tileBathroomWallSqft, note: 'Linked to Section 6 wall dado', linked: true },
          { field: 'skirtingLength', label: 'Skirting', unit: 'RFT', est: estimate?.tileSkirtingRft, note: 'Room perimeter ÷ 4 × 1.33' },
          { field: 'countertopArea', label: 'Counter Top', unit: 'Sq.ft', est: estimate?.tileCountertopSqft, note: 'Section 7 Kitchen Counter Slab area (length × breadth)' },
        ].map((item, index) => {
          const isManual = Boolean(currentData[MANUAL_FLAGS[item.field]]);
          return (
            <div key={item.field} className="grid grid-cols-[auto_1fr] items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-[auto_1fr_minmax(120px,180px)_100px]">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-xs font-bold text-amber-800">{String(index + 1).padStart(2, '0')}</span>
              <div>
                <label htmlFor={`tile-${item.field}`} className="block text-sm font-bold text-slate-800">{item.label}</label>
                <span className="text-[11px] text-slate-500">{item.note}</span>
              </div>
              <div className="col-start-2 sm:col-start-auto">
                <NumberInput id={`tile-${item.field}`} type="number" min="0" step="any"
                  value={item.linked ? (item.est ?? 0) : getVal(item.field, item.est)}
                  onChange={(e) => handleChange(item.field, e.target.value)} readOnly={Boolean(item.linked)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-800 outline-none focus:ring-2 focus:ring-amber-500" />
              </div>
              <div className="col-start-2 text-xs font-semibold text-slate-500 sm:col-start-auto">
                {item.unit}
                {item.linked ? <span className="block text-blue-700">Section 6</span> : isManual
                  ? <button type="button" onClick={() => handleResetAuto(item.field)} className="block text-blue-700 underline">Reset auto</button>
                  : <span className="block text-emerald-700">Auto</span>}
              </div>
            </div>
          );
        })}
        <details className="rounded-xl border border-slate-200 p-3">
          <summary className="cursor-pointer text-sm font-bold text-slate-700">Calculation settings</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {[
              { field: 'bathroomWallHeight', label: 'Bathroom tile height (ft)', fallback: 10, note: 'Used when a toilet room has no height' },
            ].map((setting) => <div key={setting.field}>
              <label className="mb-1 block text-xs font-semibold text-slate-600">{setting.label}</label>
              <NumberInput type="number" min="0" step="any" value={currentData[setting.field] ?? setting.fallback}
                onChange={(e) => handleChange(setting.field, e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-800" />
              <span className="text-[11px] text-slate-500">{setting.note}</span>
            </div>)}
          </div>
        </details>
      </div>

      {/* Module 8 Results Strip */}
      <div className="p-3.5 rounded-xl bg-gradient-to-r from-amber-500/10 to-orange-500/10 border border-amber-500/20 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div>
          <span className="text-slate-500 font-medium">Total Tiles Flooring: </span>
          <span className="font-extrabold text-amber-600">
            {format2Dec((estimate?.tileFlooringSqft || 0) + (estimate?.tileBathroomFloorSqft || 0) + (estimate?.tileParkingSqft || 0))} Sq.ft
          </span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">Wall Dadoing: </span>
          <span className="font-extrabold text-orange-600">
            {format2Dec((estimate?.tileKitchenWallSqft || 0) + (estimate?.tileBathroomWallSqft || 0))} Sq.ft
          </span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">Araldite Paste Area: </span>
          <span className="font-extrabold text-slate-800">
            {format2Dec(estimate?.tilePasteAreaSqft || 0)} Sq.ft
          </span>
        </div>
        <div className="flex items-center gap-1.5 font-bold">
          <span className="text-slate-500 uppercase text-[11px]">Total Tiles & Granite Cost:</span>
          <span className="text-sm font-black text-slate-900">
            ₹ {format2Dec(estimate?.totalTilesCost)}
          </span>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// SECTION 10: DOORS & WINDOWS JOINERY (Sheet 7.DOOR & WINDOW)
// =============================================================================
export function JoineryModule({ joinery, updateJoinery, estimate }) {
  const items = Array.isArray(joinery?.items) ? joinery.items : [];

  const handleItemChange = (idx, field, val) => {
    const newItems = [...items];
    newItems[idx] = {
      ...newItems[idx],
      [field]: field === 'name' || field === 'spec' ? val : (val === '' ? '' : (isNaN(val) ? val : parseFloat(val))),
      ...(newItems[idx].sourceOpeningIds?.length && ['length', 'height', 'nos'].includes(field) ? { isManual: true } : {}),
    };
    updateJoinery({ items: newItems });
  };

  const setItemLinkMode = (idx, isManual) => {
    const newItems = [...items];
    newItems[idx] = { ...newItems[idx], isManual };
    updateJoinery({ items: newItems });
  };

  const handleAddItem = () => {
    const newItem = {
      id: 'j_' + Date.now(),
      name: '',
      length: 0,
      height: 0,
      nos: 0,
      rate: 0,
      spec: '',
      isManual: true,
    };
    updateJoinery({ items: [...items, newItem] });
  };

  const handleRemoveItem = (idx) => {
    if (items.length <= 1) return;
    const newItems = items.filter((_, i) => i !== idx);
    updateJoinery({ items: newItems });
  };

  return (
    <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-500/10 text-cyan-600 uppercase tracking-wider">
              Section 09
            </span>
            <h2 className="text-lg font-bold text-slate-800">
              Doors & Windows Joinery
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Door and window quantities and sizes link to the opening schedule; edit a row manually when needed.
          </p>
        </div>
        <button
          type="button"
          onClick={handleAddItem}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-cyan-600 hover:bg-cyan-700 text-white transition-colors shadow-sm"
        >
          <span>+ Add Door / Window</span>
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
            <tr>
              <th className="py-2.5 px-3">Joinery Description</th>
              <th className="py-2.5 px-3">Spec / Frame</th>
              <th className="py-2.5 px-2 w-20">Length (ft)</th>
              <th className="py-2.5 px-2 w-20">Height (ft)</th>
              <th className="py-2.5 px-2 w-16">Nos</th>
              <th className="py-2.5 px-2 text-right">Area (Sq.ft)</th>
              <th className="py-2.5 px-2 w-24">Rate (₹/sqft)</th>
              <th className="py-2.5 px-3 text-right">Amount (₹)</th>
              <th className="py-2.5 px-2 text-center w-10"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((item, idx) => {
              const calculated = estimate?.itemizedJoinery?.[idx] || item;
              const isLinked = Array.isArray(item.sourceOpeningIds) && item.sourceOpeningIds.length > 0 && !item.isManual;
              const l = Number(calculated.length) || 0;
              const h = Number(calculated.height) || 0;
              const nos = Number(calculated.nos) || 0;
              const area = Number(calculated.area) || 0;
              const rate = Number(item.rate) || 0;
              const cost = Number(calculated.cost) || area * rate;

              return (
                <tr key={item.id || idx} className="hover:bg-slate-50/50:bg-slate-800/30">
                  <td className="py-2 px-3 font-semibold text-slate-800">
                    <input
                      type="text"
                      aria-label="Joinery Description"
                      value={item.name ?? ''}
                      onChange={(e) => handleItemChange(idx, 'name', e.target.value)}
                      className="w-full px-2 py-1 rounded border border-transparent hover:border-slate-200:border-slate-700 bg-transparent text-xs font-semibold focus:border-cyan-500 focus:bg-white:bg-slate-900 outline-none"
                    />
                  </td>
                  <td className="py-2 px-3 text-slate-500">
                    <input
                      type="text"
                      aria-label="Spec / Frame"
                      value={item.spec || ''}
                      onChange={(e) => handleItemChange(idx, 'spec', e.target.value)}
                      className="w-full px-2 py-1 rounded border border-transparent hover:border-slate-200:border-slate-700 bg-transparent text-[11px] focus:border-cyan-500 focus:bg-white:bg-slate-900 outline-none"
                    />
                  </td>
                  <td className="py-2 px-2">
                    {isLinked && calculated.length === 0 ? (
                      <span className="text-xs text-slate-400">Mixed</span>
                    ) : (
                      <NumberInput
                        type="number"
                        step="0.01"
                        value={isLinked ? l : item.length}
                        disabled={isLinked}
                        onChange={(e) => handleItemChange(idx, 'length', e.target.value)}
                        className="w-full px-2 py-1 rounded border border-slate-200 bg-white text-xs font-bold text-center focus:ring-1 focus:ring-cyan-500 outline-none disabled:bg-slate-100 disabled:text-slate-500"
                      />
                    )}
                  </td>
                  <td className="py-2 px-2">
                    {isLinked && calculated.height === 0 ? (
                      <span className="text-xs text-slate-400">Mixed</span>
                    ) : (
                      <NumberInput
                        type="number"
                        step="0.01"
                        value={isLinked ? h : item.height}
                        disabled={isLinked}
                        onChange={(e) => handleItemChange(idx, 'height', e.target.value)}
                        className="w-full px-2 py-1 rounded border border-slate-200 bg-white text-xs font-bold text-center focus:ring-1 focus:ring-cyan-500 outline-none disabled:bg-slate-100 disabled:text-slate-500"
                      />
                    )}
                  </td>
                  <td className="py-2 px-2">
                    <NumberInput
                      type="number"
                      step="1"
                      value={isLinked ? nos : item.nos}
                      disabled={isLinked}
                      onChange={(e) => handleItemChange(idx, 'nos', e.target.value)}
                      className="w-full px-2 py-1 rounded border border-slate-200 bg-white text-xs font-bold text-center focus:ring-1 focus:ring-cyan-500 outline-none disabled:bg-slate-100 disabled:text-slate-500"
                    />
                  </td>
                  <td className="py-2 px-2 text-right font-black text-cyan-600">
                    {Math.round(area * 100) / 100}
                  </td>
                  <td className="py-2 px-2">
                    <NumberInput
                      type="number"
                      step="1"
                      value={item.rate}
                      onChange={(e) => handleItemChange(idx, 'rate', e.target.value)}
                      className="w-full px-2 py-1 rounded border border-slate-200 bg-white text-xs font-bold text-right focus:ring-1 focus:ring-cyan-500 outline-none"
                    />
                  </td>
                  <td className="py-2 px-3 text-right font-black text-slate-800">
                    ₹ {Math.round(cost).toLocaleString('en-IN')}
                  </td>
                  <td className="py-2 px-2 text-center">
                    {item.sourceOpeningIds?.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setItemLinkMode(idx, !item.isManual)}
                        className="text-[10px] font-bold text-cyan-700 hover:underline"
                        title={isLinked ? 'Use the opening schedule values' : 'Edit this row manually'}
                      >
                        {isLinked ? 'Edit' : 'Relink'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(idx)}
                      disabled={items.length <= 1}
                      className="p-1 rounded text-slate-400 hover:text-red-500 transition-colors disabled:opacity-30"
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Module 10 Results Strip */}
      <div className="p-3.5 rounded-xl bg-gradient-to-r from-cyan-500/10 to-blue-500/10 border border-cyan-500/20 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div>
          <span className="text-slate-500 font-medium">Total Joinery Items: </span>
          <span className="font-extrabold text-cyan-600">
            {items.reduce((acc, it) => acc + (Number(it.nos ?? 0)), 0)} Nos
          </span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">Total Joinery Opening Area: </span>
          <span className="font-extrabold text-blue-600">
            {format2Dec(estimate?.totalJoineryAreaSqft)} Sq.ft
          </span>
        </div>
        <div className="flex items-center gap-1.5 font-bold">
          <span className="text-slate-500 uppercase text-[11px]">Total Doors & Windows Cost:</span>
          <span className="text-sm font-black text-slate-900">
            ₹ {format2Dec(estimate?.totalJoineryCost)}
          </span>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// SECTION 11: ROOF SLAB & ROOF BEAMS CONCRETE (Sheet 8.SLAB CONCRETE)
// =============================================================================
export function RoofSlabModule({ roofSlab, updateRoofSlab, estimate, builtup, plinthBeams, materialsCatalog, materialSelections, updateMaterialSelection }) {
  const currentData = roofSlab || {};

  // Auto-linked plinth beam length from Section 3 (PB1 or total plinth beam length)
  const pb1Length = Number(plinthBeams?.[0]?.length) || 0;
  const totalPbLength = Number(estimate?.totalPbLength) || 0;
  const autoPbLength = pb1Length > 0 ? pb1Length : totalPbLength;
  const isManualBeam = Boolean(currentData?.isBeamManual);
  const currentBeamLength = isManualBeam ? (currentData.beamLength ?? autoPbLength) : autoPbLength;

  // Auto-linked Ground floor area from Section 1
  const gfFloor = builtup?.floors?.[0];
  const gfArea = gfFloor?.area !== undefined && gfFloor?.area > 0 
    ? Number(gfFloor.area) 
    : (gfFloor?.length && gfFloor?.breadth ? Number(gfFloor.length) * Number(gfFloor.breadth) : (estimate?.gfArea ?? 0));
  const isManualSlab = Boolean(currentData?.isSlabManual);
  const currentSlabArea = isManualSlab ? (currentData.slabArea ?? gfArea) : gfArea;

  const handleChange = (field, val) => {
    const parsed = val === '' ? '' : (isNaN(val) ? val : parseFloat(val));
    if (field === 'beamLength') {
      updateRoofSlab({
        ...currentData,
        beamLength: parsed,
        isBeamManual: true
      });
    } else if (field === 'slabArea') {
      updateRoofSlab({
        ...currentData,
        slabArea: parsed,
        isSlabManual: true
      });
    } else {
      updateRoofSlab({
        ...currentData,
        [field]: parsed
      });
    }
  };

  const handleResetBeamLength = () => {
    updateRoofSlab({
      ...currentData,
      beamLength: autoPbLength,
      isBeamManual: false
    });
  };

  const handleResetSlabArea = () => {
    updateRoofSlab({
      ...currentData,
      slabArea: gfArea,
      isSlabManual: false
    });
  };

  const extraFloors = Array.isArray(currentData.extraFloors) && currentData.extraFloors.length > 0
    ? currentData.extraFloors
    : [
        { name: '1st Floor', beamL: 0, beamB: 0.75, beamD: 0.583, slabArea: Number(builtup?.floors?.[1]?.area) || 0, slabD: 0.416 },
        { name: '2nd Floor', beamL: 0, beamB: 0.75, beamD: 0.583, slabArea: Number(builtup?.floors?.[2]?.area) || 0, slabD: 0.416 },
      ];

  const handleExtraFloorChange = (idx, field, val) => {
    const parsed = val === '' ? '' : (isNaN(val) ? val : parseFloat(val));
    const next = extraFloors.map((fl, i) => (i === idx ? { ...fl, [field]: parsed } : fl));
    updateRoofSlab({ ...currentData, extraFloors: next });
  };

  return (
    <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-violet-50 text-violet-600 rounded-xl">
              <Building2 className="w-5 h-5" />
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-violet-500/10 text-violet-600 uppercase tracking-wider">
              Section 10
            </span>
            <h2 className="text-lg font-bold text-slate-800">
              Roof Slab & Roof Beams (M20 Concrete)
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Monolithic roof beams, 5-inch RCC roof slab, shuttering, steel reinforcement and pump placing
          </p>
        </div>
        <MaterialSelectDropdown
          label="Grade"
          category="concrete_grade"
          value={materialSelections?.roofGradeId}
          onChange={updateMaterialSelection ? (v) => updateMaterialSelection('roofGradeId', v) : null}
          materialsCatalog={materialsCatalog}
          defaultLabel="M-20 (1:1.5:3)"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Roof Beams Card */}
        <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-100 space-y-3">
          <h3 className="text-xs font-bold uppercase text-violet-600 flex items-center justify-between">
            <span>Roof Beams Schedule</span>
            {!isManualBeam ? (
              <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded flex items-center gap-1" title="Excel C141 formula =+C32 (Auto-linked to PB1 Length)">
                Auto-linked PB1 🔗
              </span>
            ) : (
              <button
                type="button"
                onClick={handleResetBeamLength}
                className="text-[10px] font-bold text-slate-400 hover:text-emerald-500 underline"
                title="Reset to PB1 length"
              >
                Reset to PB1 🔗
              </button>
            )}
          </h3>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1">Length (RFT)</label>
              <NumberInput
                type="number"
                step="0.1"
                value={currentBeamLength}
                onChange={(e) => handleChange('beamLength', e.target.value)}
                className={`w-full px-2.5 py-1.5 text-xs rounded-lg border font-bold ${
                  !isManualBeam
                    ? 'border-emerald-300 bg-emerald-50/40 text-emerald-700'
                    : 'border-slate-200 bg-white text-slate-800'
                } focus:ring-1 focus:ring-violet-500 outline-none`}
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1">Width (ft)</label>
              <NumberInput
                type="number"
                step="0.01"
                value={currentData.beamBreadth ?? 0.75}
                onChange={(e) => handleChange('beamBreadth', e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white font-bold text-slate-800 focus:ring-1 focus:ring-violet-500 outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1">Depth (ft)</label>
              <NumberInput
                type="number"
                step="0.001"
                value={currentData.beamDepth ?? 0.583}
                onChange={(e) => handleChange('beamDepth', e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white font-bold text-slate-800 focus:ring-1 focus:ring-violet-500 outline-none"
              />
            </div>
          </div>
          <div className="pt-2 border-t border-slate-200 flex justify-between text-xs">
            <span className="text-slate-500">Beam Concrete Volume:</span>
            <span className="font-bold text-violet-600">
              {Math.round((estimate?.roofBeamVolumeCft || 0) * 100) / 100} CFT
            </span>
          </div>
        </div>

        {/* Roof Slab Card */}
        <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-100 space-y-3">
          <h3 className="text-xs font-bold uppercase text-violet-600 flex items-center justify-between">
            <span>Roof Slab Concrete</span>
            {!isManualSlab ? (
              <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded flex items-center gap-1" title="Excel H141 (Auto-linked to Ground Floor Area)">
                Auto-linked GF Area 🔗
              </span>
            ) : (
              <button
                type="button"
                onClick={handleResetSlabArea}
                className="text-[10px] font-bold text-slate-400 hover:text-emerald-500 underline"
                title="Reset to GF Area"
              >
                Reset to GF Area 🔗
              </button>
            )}
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1">Built-Up Area (Sq.ft)</label>
              <NumberInput
                type="number"
                step="0.1"
                value={currentSlabArea}
                onChange={(e) => handleChange('slabArea', e.target.value)}
                className={`w-full px-2.5 py-1.5 text-xs rounded-lg border font-bold ${
                  !isManualSlab
                    ? 'border-emerald-300 bg-emerald-50/40 text-emerald-700'
                    : 'border-slate-200 bg-white text-slate-800'
                } focus:ring-1 focus:ring-violet-500 outline-none`}
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1">Slab Thickness (ft)</label>
              <NumberInput
                type="number"
                step="0.001"
                value={currentData.slabThickness ?? 0.416}
                onChange={(e) => handleChange('slabThickness', e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white font-bold text-slate-800 focus:ring-1 focus:ring-violet-500 outline-none"
              />
              <span className="text-[10px] text-slate-400 block mt-0.5">5 inches = 0.416 ft</span>
            </div>
          </div>
          <div className="pt-2 border-t border-slate-200 flex justify-between text-xs">
            <span className="text-slate-500">Slab Concrete Volume:</span>
            <span className="font-bold text-violet-600">
              {Math.round((estimate?.roofSlabVolumeCft || 0) * 100) / 100} CFT
            </span>
          </div>
        </div>
      </div>

      {/* Upper Floors (1st Floor & 2nd Floor matching Excel 11.Slab concrete) */}
      <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2">
        <div className="text-xs font-bold text-slate-700 uppercase">Upper Floors (1st Floor & 2nd Floor — Optional)</div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                <th className="py-1.5 px-2">Floor</th>
                <th className="py-1.5 px-2">Beam L</th>
                <th className="py-1.5 px-2">Beam B</th>
                <th className="py-1.5 px-2">Beam D</th>
                <th className="py-1.5 px-2 text-right">Beam Vol</th>
                <th className="py-1.5 px-2">Slab Area</th>
                <th className="py-1.5 px-2">Slab D</th>
                <th className="py-1.5 px-2 text-right">Slab Vol</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70">
              {extraFloors.map((fl, idx) => {
                const bVol = (Number(fl.beamL) || 0) * (Number(fl.beamB) || 0) * (Number(fl.beamD) || 0);
                const sVol = (Number(fl.slabArea) || 0) * (Number(fl.slabD) || 0);
                return (
                  <tr key={fl.name}>
                    <td className="py-1.5 px-2 font-bold text-slate-700">{fl.name}</td>
                    <td className="py-1.5 px-2"><NumberInput type="number" step="0.5" value={fl.beamL || ''} onChange={(e) => handleExtraFloorChange(idx, 'beamL', e.target.value)} className="w-20 px-2 py-1 rounded border border-slate-200 bg-white" /></td>
                    <td className="py-1.5 px-2"><NumberInput type="number" step="0.05" value={fl.beamB ?? 0.75} onChange={(e) => handleExtraFloorChange(idx, 'beamB', e.target.value)} className="w-20 px-2 py-1 rounded border border-slate-200 bg-white" /></td>
                    <td className="py-1.5 px-2"><NumberInput type="number" step="0.01" value={fl.beamD ?? 0.583} onChange={(e) => handleExtraFloorChange(idx, 'beamD', e.target.value)} className="w-20 px-2 py-1 rounded border border-slate-200 bg-white" /></td>
                    <td className="py-1.5 px-2 text-right font-bold text-violet-700">{format2Dec(bVol)}</td>
                    <td className="py-1.5 px-2"><NumberInput type="number" step="0.5" value={fl.slabArea || ''} onChange={(e) => handleExtraFloorChange(idx, 'slabArea', e.target.value)} className="w-24 px-2 py-1 rounded border border-slate-200 bg-white" /></td>
                    <td className="py-1.5 px-2"><NumberInput type="number" step="0.01" value={fl.slabD ?? 0.416} onChange={(e) => handleExtraFloorChange(idx, 'slabD', e.target.value)} className="w-20 px-2 py-1 rounded border border-slate-200 bg-white" /></td>
                    <td className="py-1.5 px-2 text-right font-bold text-violet-700">{format2Dec(sVol)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Module 11 Results Strip */}
      <div className="p-3.5 rounded-xl bg-gradient-to-r from-violet-500/10 to-purple-500/10 border border-violet-500/20 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div>
          <span className="text-slate-500 font-medium">Total Slab Concrete Volume: </span>
          <span className="font-extrabold text-violet-600">
            {format2Dec(estimate?.totalRoofConcreteVolumeCft)} CFT
          </span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">Roof Steel Rebar: </span>
          <span className="font-extrabold text-purple-600">
            {format2Dec(estimate?.roofSteelKg)} kg
          </span>
        </div>
        <div className="text-[11px] text-slate-500">
          Calculated basis · Beam {format2Dec(estimate?.roofBeamSteelKg)} kg (CFT × 7.85) · Slab {format2Dec(estimate?.roofSlabSteelKg)} kg (Sq.ft × 1.48)
        </div>
        <div className="flex items-center gap-1.5 font-bold">
          <span className="text-slate-500 uppercase text-[11px]">Total Roof Concrete Cost:</span>
          <span className="text-sm font-black text-slate-900">
            ₹ {format2Dec(estimate?.totalRoofConcreteCost)}
          </span>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// SECTION 12: PAINTING WORK (Sheet 9.PAINTING)
// =============================================================================
export function PaintingModule({ painting, updatePainting, estimate, rates }) {
  const currentData = painting || {};
  const manualFlags = {
    innerWallArea: 'isInnerManual',
    outerWallArea: 'isOuterManual',
    ceilingArea: 'isCeilingManual',
  };

  const handleChange = (field, val) => {
    updatePainting({
      ...currentData,
      [field]: val === '' ? '' : (isNaN(val) ? val : parseFloat(val)),
      [manualFlags[field]]: true,
    });
  };

  const resetLinked = (field) => updatePainting({ ...currentData, [manualFlags[field]]: false });
  const paintAreas = [
    { field: 'innerWallArea', label: 'Internal Wall Area (Sq.ft)', estimateValue: estimate?.paintInnerSqft, rate: rates?.rateInnerWallPainting ?? 0, help: '1 White Cement + 1 Primer + 2 Coats Apex' },
    { field: 'outerWallArea', label: 'External Wall Area (Sq.ft)', estimateValue: estimate?.paintOuterSqft, rate: rates?.rateOuterWallPainting ?? 0, help: '1 White Cement + 2 Putty + 1 Primer + 2 Coats' },
    { field: 'ceilingArea', label: 'Ceiling Area (Sq.ft)', estimateValue: estimate?.paintCeilingSqft, rate: rates?.rateCeilingPainting ?? 0, help: '1 White Cement + 1 Putty + 1 Primer + 2 Coats' },
  ];

  return (
    <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-pink-50 text-pink-600 rounded-xl">
              <Paintbrush className="w-5 h-5" />
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-pink-500/10 text-pink-600 uppercase tracking-wider">
              Section 11
            </span>
            <h2 className="text-lg font-bold text-slate-800">
              Painting & Wall Finishes
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Asian Paints Apex internal emulsion, premium exterior weather-shield, 2 coats putty and ceiling finishes
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {paintAreas.map(({ field, label, estimateValue, rate, help }) => {
          const isManual = Boolean(currentData[manualFlags[field]]);
          const value = isManual ? (currentData[field] ?? 0) : (estimateValue ?? currentData[field] ?? 0);
          return (
            <div key={field} className="p-4 rounded-xl bg-slate-50/70 border border-slate-100">
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="text-xs font-semibold text-slate-600">{label}</label>
                {isManual ? (
                  <button type="button" onClick={() => resetLinked(field)} className="text-[10px] font-bold text-pink-700 underline">Use linked</button>
                ) : (
                  <span className="text-[10px] font-bold text-emerald-700">Auto linked</span>
                )}
              </div>
              <NumberInput
                type="number"
                step="0.1"
                value={value}
                onChange={(e) => handleChange(field, e.target.value)}
                className={`w-full px-3 py-2 text-sm rounded-lg border font-bold text-slate-800 focus:ring-2 focus:ring-pink-500 outline-none ${isManual ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-white'}`}
              />
              <span className="text-[10px] text-slate-400 block mt-1">{help} @ ₹{rate}/sq.ft</span>
            </div>
          );
        })}
      </div>

      {/* Module 12 Results Strip */}
      <div className="p-3.5 rounded-xl bg-gradient-to-r from-pink-500/10 to-rose-500/10 border border-pink-500/20 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div>
          <span className="text-slate-500 font-medium">Total Paint Surface Area: </span>
          <span className="font-extrabold text-pink-600">
            {format2Dec((Number(estimate?.paintInnerSqft) || 0) + (Number(estimate?.paintOuterSqft) || 0) + (Number(estimate?.paintCeilingSqft) || 0))} Sq.ft
          </span>
        </div>
        <div className="flex items-center gap-1.5 font-bold">
          <span className="text-slate-500 uppercase text-[11px]">Total Painting Cost:</span>
          <span className="text-sm font-black text-slate-900">
            ₹ {format2Dec(estimate?.totalPaintingCost)}
          </span>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// SECTION 13: STAIRCASE WORKS (Sheet 10.STAIRCASE)
// =============================================================================
export function StaircaseModule({ staircase, updateStaircase, estimate, materialsCatalog, materialSelections, updateMaterialSelection }) {
  const currentData = staircase || {};
  const stepWidthFt = Number(currentData.width) || 0;
  const rawTreadIn = Number(currentData.tread) || 0;
  const rawRiserIn = Number(currentData.riser) || 0;
  const treadFt = rawTreadIn >= 2 ? rawTreadIn / 12 : rawTreadIn;
  const riserFt = rawRiserIn >= 2 ? rawRiserIn / 12 : rawRiserIn;
  const brickworkVolumePerStep = 0.5 * treadFt * riserFt * stepWidthFt;
  const brickworkTotalVolume = brickworkVolumePerStep * (Number(currentData.stepsCount) || 0);

  const handleChange = (field, val) => {
    updateStaircase({
      ...currentData,
      [field]: val === '' ? '' : (isNaN(val) ? val : parseFloat(val))
    });
  };

  return (
    <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-6">
      <MortarVolumeInput value={currentData.mortarVolumePercent} fraction={estimate?.scMortarFraction}
        onChange={(e) => handleChange('mortarVolumePercent', e.target.value)} />
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
              <Compass className="w-5 h-5" />
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-600 uppercase tracking-wider">
              Section 12
            </span>
            <h2 className="text-lg font-bold text-slate-800">
              Staircase Works & Finishes
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Brick steps masonry, 6-inch RCC waist slab, polished granite treads & SS 304 architectural handrail
          </p>
        </div>
        <MaterialSelectDropdown
          label="Waist Slab"
          category="concrete_grade"
          value={materialSelections?.staircaseGradeId}
          onChange={updateMaterialSelection ? (v) => updateMaterialSelection('staircaseGradeId', v) : null}
          materialsCatalog={materialsCatalog}
          defaultLabel="M-20 (1:1.5:3)"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-100">
          <label className="text-xs font-semibold text-slate-600 block mb-1">
            Step Width (ft)
          </label>
          <NumberInput
            type="number"
            step="0.1"
            value={currentData.width ?? 0}
            onChange={(e) => handleChange('width', e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white font-bold text-slate-800 focus:ring-2 focus:ring-emerald-500 outline-none"
          />
          <span className="text-[10px] text-slate-400 block mt-1">Flight width: 3.5 ft</span>
        </div>

        <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-100">
          <label className="text-xs font-semibold text-slate-600 block mb-1">
            Tread (in) & Riser (in)
          </label>
          <div className="grid grid-cols-2 gap-2">
            <NumberInput
              type="number"
              step="0.5"
              value={currentData.tread ?? 0}
              onChange={(e) => handleChange('tread', e.target.value)}
              className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white font-bold text-slate-800 focus:ring-1 focus:ring-emerald-500 outline-none"
              placeholder="Tread (in)"
            />
            <NumberInput
              type="number"
              step="0.5"
              value={currentData.riser ?? 0}
              onChange={(e) => handleChange('riser', e.target.value)}
              className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white font-bold text-slate-800 focus:ring-1 focus:ring-emerald-500 outline-none"
              placeholder="Riser (in)"
            />
          </div>
          <span className="text-[10px] text-emerald-700 font-semibold block mt-1">
            ½ × {treadFt.toFixed(3)} × {riserFt.toFixed(3)} × {stepWidthFt} = {brickworkVolumePerStep.toFixed(3)} CFT/step
          </span>
        </div>

        <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-100">
          <label className="text-xs font-semibold text-slate-600 block mb-1">
            Number of Steps
          </label>
          <NumberInput
            type="number"
            step="1"
            value={currentData.stepsCount ?? 0}
            onChange={(e) => handleChange('stepsCount', e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white font-bold text-slate-800 focus:ring-2 focus:ring-emerald-500 outline-none"
          />
          <span className="text-[10px] text-slate-400 block mt-1">21 steps brick masonry</span>
        </div>

        <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-100">
          <label className="text-xs font-semibold text-slate-600 block mb-1">
            Total Brickwork Volume (CFT)
          </label>
          <NumberInput
            type="number"
            readOnly
            tabIndex={-1}
            value={brickworkTotalVolume.toFixed(3)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-emerald-200 bg-emerald-50/70 font-bold text-emerald-800 outline-none cursor-default"
          />
          <span className="text-[10px] text-emerald-700 block mt-1">
            {brickworkVolumePerStep.toFixed(3)} CFT/step × {Number(currentData.stepsCount) || 0} steps = {brickworkTotalVolume.toFixed(3)} CFT
          </span>
        </div>

        <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-100">
          <label className="text-xs font-semibold text-slate-600 block mb-1">
            SS Handrail Length (RFT)
          </label>
          <NumberInput
            type="number"
            step="0.1"
            value={currentData.handrailLength ?? 0}
            onChange={(e) => handleChange('handrailLength', e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white font-bold text-slate-800 focus:ring-2 focus:ring-emerald-500 outline-none"
          />
          <span className="text-[10px] text-slate-400 block mt-1">SS 304 Grade @ ₹1,000/rft</span>
        </div>
      </div>

      {/* Granite & Waist Slab Concrete Inputs (matching Excel 13.Staircase) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-100">
          <label className="text-xs font-semibold text-slate-600 block mb-1">
            Granite Step Area (Sq.ft / step)
          </label>
          <NumberInput
            type="number"
            step="0.1"
            value={currentData.stepGraniteArea ?? 0}
            onChange={(e) => handleChange('stepGraniteArea', e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white font-bold text-slate-800 focus:ring-2 focus:ring-emerald-500 outline-none"
          />
          <span className="text-[10px] text-slate-400 block mt-1">Optional override (e.g. 7 sq.ft/step)</span>
        </div>

        <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-100">
          <label className="text-xs font-semibold text-slate-600 block mb-1">
            Landing Granite Area (Sq.ft)
          </label>
          <NumberInput
            type="number"
            step="0.5"
            value={currentData.landingArea ?? 0}
            onChange={(e) => handleChange('landingArea', e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white font-bold text-slate-800 focus:ring-2 focus:ring-emerald-500 outline-none"
          />
          <span className="text-[10px] text-slate-400 block mt-1">Staircase landing granite area</span>
        </div>

        <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-100 sm:col-span-2">
          <label className="text-xs font-semibold text-slate-600 block mb-1">
            Waist Slab Concrete (L × B × D ft)
          </label>
          <div className="grid grid-cols-3 gap-2">
            <NumberInput
              type="number"
              step="0.5"
              value={currentData.waistSlabLength ?? 0}
              onChange={(e) => handleChange('waistSlabLength', e.target.value)}
              className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white font-bold text-slate-800 focus:ring-1 focus:ring-emerald-500 outline-none"
              placeholder="Length (ft)"
            />
            <NumberInput
              type="number"
              step="0.5"
              value={currentData.waistSlabBreadth ?? 0}
              onChange={(e) => handleChange('waistSlabBreadth', e.target.value)}
              className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white font-bold text-slate-800 focus:ring-1 focus:ring-emerald-500 outline-none"
              placeholder="Breadth (ft)"
            />
            <NumberInput
              type="number"
              step="0.05"
              value={currentData.waistSlabDepth ?? 0}
              onChange={(e) => handleChange('waistSlabDepth', e.target.value)}
              className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white font-bold text-slate-800 focus:ring-1 focus:ring-emerald-500 outline-none"
              placeholder="Depth (ft)"
            />
          </div>
          <span className="text-[10px] text-slate-400 block mt-1">M20 Waist Slab RCC (e.g. 21 × 6 × 0.5 = 63 CFT)</span>
        </div>
      </div>

      {/* Module 13 Results Strip */}
      <div className="p-3.5 rounded-xl bg-gradient-to-r from-emerald-500/10 to-teal-500/10 border border-emerald-500/20 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div>
          <span className="text-slate-500 font-medium">Steps Brickwork Volume: </span>
          <span className="font-extrabold text-emerald-600">
            {format2Dec(estimate?.scBrickworkVolumeCft)} CFT
          </span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">Granite Surface Area: </span>
          <span className="font-extrabold text-teal-600">
            {format2Dec(estimate?.scStepGraniteArea)} Sq.ft
          </span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">Waist Slab Concrete: </span>
          <span className="font-extrabold text-slate-800">
            {format2Dec(estimate?.scConcreteVolumeCft)} CFT
          </span>
        </div>
        <div className="flex items-center gap-1.5 font-bold">
          <span className="text-slate-500 uppercase text-[11px]">Total Staircase Cost:</span>
          <span className="text-sm font-black text-slate-900">
            ₹ {format2Dec(estimate?.totalStaircaseCost)}
          </span>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// SECTION 14: OTHERS - ELECTRICAL, PLUMBING & TERRACE SURKHI (DATA SHEET Row 167)
// =============================================================================
export function OthersModule({ others, updateOthers, estimate }) {
  const currentData = others || {};

  const MANUAL_FLAGS = {
    electricalArea: 'isElectricalManual',
    terraceSurkhiArea: 'isSurkhiManual',
  };

  const handleChange = (field, val) => {
    const manualKey = MANUAL_FLAGS[field];
    updateOthers({
      ...currentData,
      [field]: val === '' ? '' : (isNaN(val) ? val : parseFloat(val)),
      ...(manualKey ? { [manualKey]: true } : {}),
    });
  };

  const handleResetAuto = (field) => {
    const manualKey = MANUAL_FLAGS[field];
    updateOthers({
      ...currentData,
      ...(manualKey ? { [manualKey]: false } : {}),
    });
  };

  const elecVal = currentData.isElectricalManual && currentData.electricalArea !== undefined
    ? currentData.electricalArea
    : Math.round((Number(estimate?.electricalSqft) || 0) * 100) / 100;

  const surkhiVal = currentData.isSurkhiManual && currentData.terraceSurkhiArea !== undefined
    ? currentData.terraceSurkhiArea
    : Math.round((Number(estimate?.terraceSurkhiSqft) || 0) * 100) / 100;

  return (
    <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-500/10 text-blue-600 uppercase tracking-wider">
              Section 13
            </span>
            <h2 className="text-lg font-bold text-slate-800">
              Electrical, Plumbing & Terrace Surkhi
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Complete concealed electrical wiring, modular fixtures, CPVC/PVC plumbing lines and terrace brickbat surkhi
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-100">
          <div className="flex items-center justify-between gap-1 mb-1">
            <label className="text-xs font-semibold text-slate-600 block">
              Electrical & Plumbing Area (Sq.ft)
            </label>
            {!currentData.isElectricalManual ? (
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded shrink-0">
                Auto 🔗 (=+A5)
              </span>
            ) : (
              <button
                type="button"
                onClick={() => handleResetAuto('electricalArea')}
                className="text-[10px] font-bold text-slate-500 hover:text-emerald-700 underline shrink-0"
              >
                Reset 🔗
              </button>
            )}
          </div>
          <NumberInput
            type="number"
            step="0.1"
            value={elecVal}
            onChange={(e) => handleChange('electricalArea', e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white font-bold text-slate-800 focus:ring-2 focus:ring-blue-500 outline-none"
          />
          <span className="text-[10px] text-slate-400 block mt-1">
              Linked to ground-floor area (Excel DATA SHEET A5)
          </span>
        </div>

        <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-100">
          <div className="flex items-center justify-between gap-1 mb-1">
            <label className="text-xs font-semibold text-slate-600 block">
              Terrace Surkhi Weathering Area (Sq.ft)
            </label>
            {!currentData.isSurkhiManual ? (
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded shrink-0">
            Auto 🔗 (=A5-G42*0.75)
              </span>
            ) : (
              <button
                type="button"
                onClick={() => handleResetAuto('terraceSurkhiArea')}
                className="text-[10px] font-bold text-slate-500 hover:text-emerald-700 underline shrink-0"
              >
                Reset 🔗
              </button>
            )}
          </div>
          <NumberInput
            type="number"
            step="0.1"
            value={surkhiVal}
            onChange={(e) => handleChange('terraceSurkhiArea', e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white font-bold text-slate-800 focus:ring-2 focus:ring-blue-500 outline-none"
          />
          <span className="text-[10px] text-slate-400 block mt-1">
            Auto-linked to ground-floor area minus outer perimeter footprint (3" chips concrete bed)
          </span>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="mb-1 flex items-center justify-between gap-2">
          <label className="text-xs font-semibold text-slate-600">Terrace Plastering Area (Sq.ft)</label>
          {currentData.isTerracePlasterManual ? (
            <button type="button" onClick={() => updateOthers({ ...currentData, isTerracePlasterManual: false })} className="text-xs font-bold text-blue-700">Reset auto</button>
          ) : <span className="text-xs font-semibold text-emerald-700">Auto linked</span>}
        </div>
        <NumberInput min="0" step="any" value={currentData.isTerracePlasterManual ? (currentData.terracePlasterArea ?? '') : Math.round((Number(estimate?.terracePlasterSqft) || 0) * 100) / 100}
          onChange={(e) => updateOthers({ ...currentData, terracePlasterArea: e.target.value, isTerracePlasterManual: true })}
          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-bold" />
        <p className="mt-1 text-xs text-slate-500">Defaults to terrace weathering area. Set material and labour rates in Rate Master.</p>
      </div>

      {/* Module 14 Results Strip */}
      <div className="p-3.5 rounded-xl bg-gradient-to-r from-blue-500/10 to-indigo-500/10 border border-blue-500/20 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div>
          <span className="text-slate-500 font-medium">Electrical & Plumbing Cost: </span>
          <span className="font-extrabold text-blue-600">
            ₹ {format2Dec(estimate?.electricalTotalCost)}
          </span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">Terrace Surkhi Volume: </span>
          <span className="font-extrabold text-indigo-600">
            {format2Dec(estimate?.terraceSurkhiVolumeCft)} CFT
          </span>
        </div>
        <div className="flex items-center gap-1.5 font-bold">
          <span className="text-slate-500 uppercase text-[11px]">Total MEP & Terrace Cost:</span>
          <span className="text-sm font-black text-slate-900">
            ₹ {format2Dec(estimate?.totalOthersCost)}
          </span>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// SECTION 15: ADDITIONAL WORKS (DATA SHEET Row 173 & Sheet 12.Breakup)
// =============================================================================
export function AdditionalWorksModule({ additionalWorks, updateAdditionalWorks, estimate }) {
  const items = Array.isArray(additionalWorks) ? additionalWorks : [];
  const sump = estimate?.itemizedAdditional?.find((item) => item.id === 'add1');
  const septic = estimate?.itemizedAdditional?.find((item) => item.id === 'add2');

  const handleItemChange = (idx, field, val) => {
    const newItems = [...items];
    newItems[idx] = {
      ...newItems[idx],
      [field]: field === 'name' || field === 'unit' || field === 'spec' ? val : (val === '' ? '' : (isNaN(val) ? val : parseFloat(val)))
    };
    updateAdditionalWorks(newItems);
  };

  const handleAddItem = () => {
    const newItem = {
      id: 'add_' + Date.now(),
      name: 'Custom Site Work',
      unit: 'LS',
      qty: 0,
      rate: 0,
      spec: 'Custom extra site infrastructure item'
    };
    updateAdditionalWorks([...items, newItem]);
  };

  const handleRemoveItem = (idx) => {
    if (items.length <= 1) return;
    const newItems = items.filter((_, i) => i !== idx);
    updateAdditionalWorks(newItems);
  };

  return (
    <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/10 text-rose-600 uppercase tracking-wider">
              Section 14
            </span>
            <h2 className="text-lg font-bold text-slate-800">
              Additional Works & Site Infrastructure
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            UG Sump, septic tank, overhead tank stand, compound wall, rainwater soakpit, car ramp, setback PCC & MS gate
          </p>
        </div>
        <button
          type="button"
          onClick={handleAddItem}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition-colors shadow-sm"
        >
          <span>+ Add Work Item</span>
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
            <tr>
              <th className="py-2.5 px-3">Work Item</th>
              <th className="py-2.5 px-3">Specification / Description</th>
              <th className="py-2.5 px-2 w-20">Unit</th>
              <th className="py-2.5 px-2 w-24">Quantity</th>
              <th className="py-2.5 px-2 w-24">Rate (₹)</th>
              <th className="py-2.5 px-3 text-right">Amount (₹)</th>
              <th className="py-2.5 px-2 text-center w-10"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((item, idx) => {
              const qty = Number(item.qty) || 0;
              const rate = Number(item.rate) || 0;
              const cost = qty * rate;

              return (
                <tr key={item.id || idx} className="hover:bg-slate-50/50:bg-slate-800/30">
                  <td className="py-2 px-3 font-semibold text-slate-800">
                    <input
                      type="text"
                      value={item.name}
                      onChange={(e) => handleItemChange(idx, 'name', e.target.value)}
                      className="w-full px-2 py-1 rounded border border-transparent hover:border-slate-200:border-slate-700 bg-transparent text-xs font-semibold focus:border-rose-500 focus:bg-white:bg-slate-900 outline-none"
                    />
                  </td>
                  <td className="py-2 px-3 text-slate-500">
                    <input
                      type="text"
                      value={item.spec || ''}
                      onChange={(e) => handleItemChange(idx, 'spec', e.target.value)}
                      className="w-full px-2 py-1 rounded border border-transparent hover:border-slate-200:border-slate-700 bg-transparent text-[11px] focus:border-rose-500 focus:bg-white:bg-slate-900 outline-none"
                    />
                  </td>
                  <td className="py-2 px-2 text-slate-500">
                    <input
                      type="text"
                      value={item.unit || ''}
                      onChange={(e) => handleItemChange(idx, 'unit', e.target.value)}
                      className="w-full px-1.5 py-1 rounded border border-slate-200 bg-white text-xs text-center focus:ring-1 focus:ring-rose-500 outline-none"
                    />
                  </td>
                  <td className="py-2 px-2">
                    <NumberInput
                      type="number"
                      step="1"
                      value={item.qty}
                      onChange={(e) => handleItemChange(idx, 'qty', e.target.value)}
                      className="w-full px-2 py-1 rounded border border-slate-200 bg-white text-xs font-bold text-center focus:ring-1 focus:ring-rose-500 outline-none"
                    />
                  </td>
                  <td className="py-2 px-2">
                    <NumberInput
                      type="number"
                      step="1"
                      value={item.rate}
                      onChange={(e) => handleItemChange(idx, 'rate', e.target.value)}
                      className="w-full px-2 py-1 rounded border border-slate-200 bg-white text-xs font-bold text-right focus:ring-1 focus:ring-rose-500 outline-none"
                    />
                  </td>
                  <td className="py-2 px-3 text-right font-black text-slate-800">
                    ₹ {Math.round(cost).toLocaleString('en-IN')}
                  </td>
                  <td className="py-2 px-2 text-center">
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(idx)}
                      disabled={items.length <= 1}
                      className="p-1 rounded text-slate-400 hover:text-red-500 transition-colors disabled:opacity-30"
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Module 15 Results Strip */}
      <div className="p-3.5 rounded-xl bg-gradient-to-r from-rose-500/10 to-pink-500/10 border border-rose-500/20 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div>
          <span className="text-slate-500 font-medium">UG Sump ({format2Dec(sump?.qty)} {sump?.unit || 'Litres'}): </span>
          <span className="font-extrabold text-rose-600">
            ₹ {format2Dec(sump?.cost)}
          </span>
        </div>
        <div>
          <span className="text-slate-500 font-medium">Septic Tank ({format2Dec(septic?.qty)} {septic?.unit || 'Litres'}): </span>
          <span className="font-extrabold text-pink-600">
            ₹ {format2Dec(septic?.cost)}
          </span>
        </div>
        <div className="flex items-center gap-1.5 font-bold">
          <span className="text-slate-500 uppercase text-[11px]">Total Additional Works Cost:</span>
          <span className="text-sm font-black text-slate-900">
            ₹ {format2Dec(estimate?.totalAdditionalCost)}
          </span>
        </div>
      </div>
    </div>
  );
}
