import React from 'react';
import { groupBomBySection } from '../utils/boqSections';
import { DEFAULT_MATERIALS_CATALOG } from '../data/materialsData';
import { isStandardBrickMortar } from '../../../shared/mortarKinds.js';

const fmtNum = (val, decimals = 2) => {
  const n = Number(val) || 0;
  if (n <= 0) return '-';
  return n.toLocaleString('en-IN', { maximumFractionDigits: decimals });
};

const ROW_MATERIAL_MAP = {
  1: { key: 'pccGradeId', category: 'concrete_grade', defaultLabel: 'M-7.5 (1:4:8)' },
  2: { key: 'footingGradeId', category: 'concrete_grade', defaultLabel: 'M-20 (1:1.5:3)' },
  3: { key: 'columnGradeId', legacyKey: 'footingGradeId', category: 'concrete_grade', defaultLabel: 'M-20 (1:1.5:3)' },
  4: { key: 'plinthGradeId', category: 'concrete_grade', defaultLabel: 'M-20 (1:1.5:3)' },
  5: { key: 'basementBrickId', category: 'brick_type', defaultLabel: 'Flyash Brick (12/CFT)' },
  9: { key: 'flooringPccGradeId', category: 'concrete_grade', defaultLabel: 'M-7.5 (1:4:8)' },
  10: { key: 'brickworkBrickId', category: 'brick_type', defaultLabel: 'Red Chamber (12/CFT)' },
  13: { key: 'sillGradeId', legacyKey: 'sillLintelGradeId', category: 'concrete_grade', defaultLabel: 'M-15 (1:2:4)' },
  14: { key: 'lintelGradeId', legacyKey: 'sillLintelGradeId', category: 'concrete_grade', defaultLabel: 'M-15 (1:2:4)' },
  14.5: { key: 'basementBeltGradeId', legacyKey: 'lintelGradeId', category: 'concrete_grade', defaultLabel: 'M-15 (1:2:4)' },
  15: { key: 'loftsGradeId', category: 'concrete_grade', defaultLabel: 'M-20 (1:1.5:3)' },
  16: { key: 'roofBeamGradeId', legacyKey: 'roofGradeId', category: 'concrete_grade', defaultLabel: 'M-20 (1:1.5:3)' },
  16.5: { key: 'roofSlabGradeId', legacyKey: 'roofGradeId', category: 'concrete_grade', defaultLabel: 'M-20 (1:1.5:3)' },
  18: { key: 'staircaseGradeId', category: 'concrete_grade', defaultLabel: 'M-20 (1:1.5:3)' },
  20: { key: 'staircaseBrickId', category: 'brick_type', defaultLabel: 'Red Chamber (12/CFT)' },
};

const ROW_MORTAR_MAP = {
  5: { key: 'basementMortarMixId', defaultLabel: 'Default brickwork mortar' },
  6: { key: 'basementPlasterMixId', defaultLabel: 'Default plaster 1:6' },
  10: { key: 'brickworkMortarMixId', defaultLabel: 'Default brickwork mortar' },
  11: { key: 'innerWallPlasterMixId', legacyKey: 'wallPlasterMixId', defaultLabel: 'Default inner plaster 1:6' },
  11.5: { key: 'outerWallPlasterMixId', legacyKey: 'wallPlasterMixId', defaultLabel: 'Default outer plaster 1:6' },
  12: { key: 'ceilingPlasterMixId', defaultLabel: 'Default ceiling plaster 1:3' },
  17: { key: 'tileMortarMixId', defaultLabel: 'Default tile mortar' },
  20: { key: 'staircaseMortarMixId', defaultLabel: 'Default brickwork mortar' },
};

const supportsMortarBasis = (mix, rowNumber) => {
  if (rowNumber === 5 && isStandardBrickMortar(mix)) return true;
  if (mix.quantityBasis === 'cft') return [5, 10, 20].includes(rowNumber);
  if (mix.quantityBasis === 'sqft') return ![5, 10, 20].includes(rowNumber);
  return true;
};

const RAW_MATERIAL_SELECTS = [
  { key: 'steelMaterialId', label: 'Steel rate', unit: 'kg', match: /steel|tmt|rebar/i },
  { key: 'msandMaterialId', label: 'M-Sand rate', unit: 'cft', match: /m[ -]?sand|manufactured sand/i },
  { key: 'psandMaterialId', label: 'P-Sand rate', unit: 'cft', match: /p[ -]?sand|plastering sand/i },
  { key: 'aggregateMaterialId', label: 'Aggregate rate', unit: 'cft', match: /aggregate|blue metal/i },
];

export function BomDetailedTable({
  bomDetailed = [],
  materialsCatalog = [],
  materialSelections = {},
  onSelectMaterial,
  disabled = false,
}) {
  const sections = groupBomBySection(bomDetailed);
  const displayNumbers = new Map(sections.flatMap((section) => section.items).map((row, index) => [row.sno, index + 1]));
  const sumAll = (field) => bomDetailed.reduce((s, r) => s + (Number(r[field]) || 0), 0);
  const catalog = Array.isArray(materialsCatalog) && materialsCatalog.length > 0
    ? materialsCatalog
    : DEFAULT_MATERIALS_CATALOG;
  const cementBrands = catalog.filter((m) => m.category === 'cement_brand');
  const mortarMixes = catalog.filter((m) => m.category === 'mortar_mix');

  if (bomDetailed.length === 0) return null;

  return (
    <div className="space-y-3">
      {onSelectMaterial && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#f3e9f8]/70 border border-[#dfcee9] text-xs">
          <span className="font-bold text-[#49225B]">
            Select cement, concrete grades, brick types and mortar mixes to recalculate quantities and material cost.
          </span>
          <div className="flex items-center gap-2 bg-white border border-[#dfcee9] rounded-xl px-3 py-1.5">
            <span className="text-[11px] font-bold text-[#7e578d] uppercase">Cement Brand:</span>
            <select
              disabled={disabled}
              value={materialSelections?.cementBrandId || ''}
              onChange={(e) => onSelectMaterial('cementBrandId', e.target.value)}
              className="bg-transparent font-bold text-[#49225B] text-xs outline-none cursor-pointer"
            >
              <option value="">Default Rate (Dalmia / UltraTech)</option>
              {cementBrands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} — ₹ {b.rate}/Bag
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {onSelectMaterial && (
        <div className="space-y-2 rounded-2xl border border-[#dfcee9] bg-[#faf6fc] p-3.5">
          <p className="text-xs font-bold text-[#49225B]">Raw material rates</p>
          <p className="text-[11px] text-[#7e578d]">Selections update material costs. Quantities follow the concrete, mortar and reinforcement inputs.</p>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {RAW_MATERIAL_SELECTS.map(({ key, label, unit, match }) => (
              <label key={key} className="flex min-w-0 flex-col gap-1 text-[11px] font-bold text-[#7e578d]">
                {label}
                <select disabled={disabled} value={materialSelections?.[key] || ''}
                  onChange={(e) => onSelectMaterial(key, e.target.value)}
                  className="min-w-0 rounded-lg border border-[#e9dfee] bg-white px-2 py-2 text-xs text-[#49225B]">
                  <option value="">Schedule rate</option>
                  {catalog.filter((item) => item.category === 'raw_material'
                    && String(item.unit).toLowerCase() === unit
                    && !/brick.?bat|surkhi/i.test(`${item.id} ${item.name}`)
                    && match.test(`${item.id} ${item.name}`)).map((item) => (
                    <option key={item.id} value={item.id}>{item.name} — ₹ {item.rate}/{item.unit}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </div>
      )}

      <div className="overflow-x-auto text-xs rounded-2xl border border-[#e9dfee]">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-[#e9dfee] text-[#7e578d] font-bold uppercase bg-[#faf6fc] text-[11px]">
              <th className="py-3 px-2.5 text-center">S.No</th>
              <th className="py-3 px-3">Description & Material</th>
              <th className="py-3 px-2.5 text-center">Unit</th>
              <th className="py-3 px-2.5 text-right">Qty.</th>
              <th className="py-3 px-2.5 text-right">Cement (Bags)</th>
              <th className="py-3 px-2.5 text-right">Steel (Kg)</th>
              <th className="py-3 px-2.5 text-right">Brick (Nos.)</th>
              <th className="py-3 px-2.5 text-right">M-Sand (CFT)</th>
              <th className="py-3 px-2.5 text-right">P-Sand (CFT)</th>
              <th className="py-3 px-2.5 text-right">Aggregate (CFT)</th>
              <th className="py-3 px-2.5 text-right">Lime</th>
              <th className="py-3 px-3 text-right">Total Price (₹)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e9dfee] font-semibold">
            {sections.map((section) => (
              <React.Fragment key={section.title}>
                <tr className="bg-[#f3e9f8]/80 border-y border-[#dfcee9]">
                  <td colSpan="4" className="py-2.5 px-3">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-[#49225B] text-white text-[10px] font-black">
                        {section.sectionIndex}
                      </span>
                      <span className="text-xs font-black text-[#49225B] uppercase tracking-wide">
                        {section.title}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white text-[#49225B] border border-[#dfcee9]">
                        {section.items.length} {section.items.length === 1 ? 'item' : 'items'}
                      </span>
                    </div>
                  </td>
                  <td className="py-2.5 px-2.5 text-right font-nums font-bold text-[#49225B]">{fmtNum(section.subtotals.cementBags)}</td>
                  <td className="py-2.5 px-2.5 text-right font-nums font-bold text-[#49225B]">{fmtNum(section.subtotals.steelKg, 4)}</td>
                  <td className="py-2.5 px-2.5 text-right font-nums font-bold text-[#49225B]">{fmtNum(section.subtotals.brickNos, 0)}</td>
                  <td className="py-2.5 px-2.5 text-right font-nums font-bold text-[#49225B]">{fmtNum(section.subtotals.msandCft)}</td>
                  <td className="py-2.5 px-2.5 text-right font-nums font-bold text-[#49225B]">{fmtNum(section.subtotals.psandCft)}</td>
                  <td className="py-2.5 px-2.5 text-right font-nums font-bold text-[#49225B]">{fmtNum(section.subtotals.aggregateCft)}</td>
                  <td className="py-2.5 px-2.5 text-right font-nums font-bold text-[#49225B]">{fmtNum(section.subtotals.limeBags, 1)}</td>
                  <td className="py-2.5 px-3 text-right font-nums font-black text-[#49225B]">
                    ₹ {Math.round(section.subtotals.totalPrice).toLocaleString('en-IN')}
                  </td>
                </tr>
                {section.items.map((row) => {
                  const matCfg = ROW_MATERIAL_MAP[row.sno];
                  const mortarCfg = ROW_MORTAR_MAP[row.sno];
                  const options = matCfg ? catalog.filter((m) => m.category === matCfg.category) : [];
                  return (
                    <tr key={row.sno} className="hover:bg-[#faf6fc]">
                      <td className="py-2.5 px-2.5 text-center font-nums font-bold text-[#7e578d]">{displayNumbers.get(row.sno)}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-[#2c1837]">{row.description}</div>
                        {onSelectMaterial && matCfg && (
                          <select
                            disabled={disabled}
                            value={materialSelections?.[matCfg.key] ?? materialSelections?.[matCfg.legacyKey] ?? ''}
                            onChange={(e) => onSelectMaterial(matCfg.key, e.target.value)}
                            className="mt-1 px-2 py-0.5 rounded-lg bg-[#faf6fc] border border-[#e9dfee] text-[11px] font-bold text-[#49225B] outline-none cursor-pointer"
                          >
                            <option value="">{matCfg.defaultLabel}</option>
                            {options.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                {opt.name}{opt.mixRatio ? ` (${opt.mixRatio})` : ''}
                              </option>
                            ))}
                          </select>
                        )}
                        {onSelectMaterial && mortarCfg && (
                          <label className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#49225B]">
                            <span className="font-bold">Mortar & Plastering Mixes</span>
                            <select
                              disabled={disabled}
                              value={materialSelections?.[mortarCfg.key] ?? materialSelections?.[mortarCfg.legacyKey] ?? ''}
                              onChange={(e) => onSelectMaterial(mortarCfg.key, e.target.value)}
                              className="px-2 py-0.5 rounded-lg bg-[#faf6fc] border border-[#e9dfee] font-bold outline-none cursor-pointer"
                            >
                              <option value="">{mortarCfg.defaultLabel}</option>
                              {mortarMixes.map((mix) => (
                                <option key={mix.id} value={mix.id} disabled={!supportsMortarBasis(mix, row.sno)}>
                                  {mix.name}{mix.mixRatio && !mix.name.includes(mix.mixRatio) ? ` (${mix.mixRatio})` : ''}{row.sno === 5 && isStandardBrickMortar(mix) && mix.quantityBasis === 'sqft' ? ' — 0.064/CFT' : ''}{!supportsMortarBasis(mix, row.sno) ? ' — incompatible unit' : ''}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 text-center uppercase font-bold text-[#7e578d]">{row.unit}</td>
                      <td className="py-2.5 px-2.5 text-right font-nums font-bold text-[#2c1837]">{fmtNum(row.qty)}</td>
                      <td className="py-2.5 px-2.5 text-right font-nums text-[#3c214a]">{fmtNum(row.cementBags)}</td>
                      <td className="py-2.5 px-2.5 text-right font-nums text-[#3c214a]">{fmtNum(row.steelKg, 4)}</td>
                      <td className="py-2.5 px-2.5 text-right font-nums text-[#3c214a]">{fmtNum(row.brickNos, 0)}</td>
                      <td className="py-2.5 px-2.5 text-right font-nums text-[#3c214a]">{fmtNum(row.msandCft)}</td>
                      <td className="py-2.5 px-2.5 text-right font-nums text-[#3c214a]">{fmtNum(row.psandCft)}</td>
                      <td className="py-2.5 px-2.5 text-right font-nums text-[#3c214a]">{fmtNum(row.aggregateCft)}</td>
                      <td className="py-2.5 px-2.5 text-right font-nums text-[#3c214a]">{fmtNum(row.limeBags, 1)}</td>
                      <td className="py-2.5 px-3 text-right font-nums font-black text-[#49225B]">
                        ₹ {Math.round(row.totalPrice || 0).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  );
                })}
              </React.Fragment>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-[#49225B]/30 bg-[#f3e9f8] font-black text-xs">
              <td colSpan="4" className="py-3 px-3 text-right text-[#49225B] uppercase tracking-wider">
                BOM Grand Total:
              </td>
              <td className="py-3 px-2.5 text-right font-nums text-[#2c1837]">{fmtNum(sumAll('cementBags'))}</td>
              <td className="py-3 px-2.5 text-right font-nums text-[#2c1837]">{fmtNum(sumAll('steelKg'), 4)}</td>
              <td className="py-3 px-2.5 text-right font-nums text-[#2c1837]">{fmtNum(sumAll('brickNos'), 0)}</td>
              <td className="py-3 px-2.5 text-right font-nums text-[#2c1837]">{fmtNum(sumAll('msandCft'))}</td>
              <td className="py-3 px-2.5 text-right font-nums text-[#2c1837]">{fmtNum(sumAll('psandCft'))}</td>
              <td className="py-3 px-2.5 text-right font-nums text-[#2c1837]">{fmtNum(sumAll('aggregateCft'))}</td>
              <td className="py-3 px-2.5 text-right font-nums text-[#2c1837]">{fmtNum(sumAll('limeBags'), 1)}</td>
              <td className="py-3 px-3 text-right font-nums text-sm font-black text-[#49225B]">
                ₹ {Math.round(sumAll('totalPrice')).toLocaleString('en-IN')}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
