import React from 'react';
import { groupBomBySection } from '../utils/boqSections';
import { DEFAULT_MATERIALS_CATALOG } from '../data/materialsData';

const fmtNum = (val, decimals = 2) => {
  const n = Number(val) || 0;
  if (n <= 0) return '-';
  return n.toLocaleString('en-IN', { maximumFractionDigits: decimals });
};

const ROW_MATERIAL_MAP = {
  1: { key: 'pccGradeId', category: 'concrete_grade', defaultLabel: 'M-7.5 (1:4:8)' },
  2: { key: 'footingGradeId', category: 'concrete_grade', defaultLabel: 'M-20 (1:1.5:3)' },
  3: { key: 'footingGradeId', category: 'concrete_grade', defaultLabel: 'M-20 (1:1.5:3)' },
  4: { key: 'plinthGradeId', category: 'concrete_grade', defaultLabel: 'M-20 (1:1.5:3)' },
  5: { key: 'basementBrickId', category: 'brick_type', defaultLabel: 'Flyash Brick (12/CFT)' },
  10: { key: 'brickworkBrickId', category: 'brick_type', defaultLabel: 'Red Chamber (12/CFT)' },
  13: { key: 'sillLintelGradeId', category: 'concrete_grade', defaultLabel: 'M-15 (1:2:4)' },
  14: { key: 'sillLintelGradeId', category: 'concrete_grade', defaultLabel: 'M-15 (1:2:4)' },
  16: { key: 'roofGradeId', category: 'concrete_grade', defaultLabel: 'M-20 (1:1.5:3)' },
  18: { key: 'staircaseGradeId', category: 'concrete_grade', defaultLabel: 'M-20 (1:1.5:3)' },
};

export function BomDetailedTable({
  bomDetailed = [],
  materialsCatalog = [],
  materialSelections = {},
  onSelectMaterial,
}) {
  const sections = groupBomBySection(bomDetailed);
  const sumAll = (field) => bomDetailed.reduce((s, r) => s + (Number(r[field]) || 0), 0);
  const catalog = Array.isArray(materialsCatalog) && materialsCatalog.length > 0
    ? materialsCatalog
    : DEFAULT_MATERIALS_CATALOG;
  const cementBrands = catalog.filter((m) => m.category === 'cement_brand');

  if (bomDetailed.length === 0) return null;

  return (
    <div className="space-y-3">
      {onSelectMaterial && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#eaf6f4]/70 border border-[#cce7e2] text-xs">
          <span className="font-bold text-[#0f766e]">
            Select Cement Brand, Concrete Grades & Brick Types directly in the BOM below to recalculate quantities & material cost:
          </span>
          <div className="flex items-center gap-2 bg-white border border-[#cce7e2] rounded-xl px-3 py-1.5">
            <span className="text-[11px] font-bold text-[#667772] uppercase">Cement Brand:</span>
            <select
              value={materialSelections?.cementBrandId || ''}
              onChange={(e) => onSelectMaterial('cementBrandId', e.target.value)}
              className="bg-transparent font-bold text-[#0f766e] text-xs outline-none cursor-pointer"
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

      <div className="overflow-x-auto text-xs rounded-2xl border border-[#e2e9e6]">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-[#e2e9e6] text-[#667772] font-bold uppercase bg-[#f8faf9] text-[11px]">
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
          <tbody className="divide-y divide-[#e2e9e6] font-semibold">
            {sections.map((section) => (
              <React.Fragment key={section.title}>
                <tr className="bg-[#eaf6f4]/80 border-y border-[#cce7e2]">
                  <td colSpan="4" className="py-2.5 px-3">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-[#0f766e] text-white text-[10px] font-black">
                        {section.sectionIndex}
                      </span>
                      <span className="text-xs font-black text-[#0f766e] uppercase tracking-wide">
                        {section.title}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white text-[#0f766e] border border-[#cce7e2]">
                        {section.items.length} {section.items.length === 1 ? 'item' : 'items'}
                      </span>
                    </div>
                  </td>
                  <td className="py-2.5 px-2.5 text-right font-mono font-bold text-[#0f766e]">{fmtNum(section.subtotals.cementBags)}</td>
                  <td className="py-2.5 px-2.5 text-right font-mono font-bold text-[#0f766e]">{fmtNum(section.subtotals.steelKg)}</td>
                  <td className="py-2.5 px-2.5 text-right font-mono font-bold text-[#0f766e]">{fmtNum(section.subtotals.brickNos, 0)}</td>
                  <td className="py-2.5 px-2.5 text-right font-mono font-bold text-[#0f766e]">{fmtNum(section.subtotals.msandCft)}</td>
                  <td className="py-2.5 px-2.5 text-right font-mono font-bold text-[#0f766e]">{fmtNum(section.subtotals.psandCft)}</td>
                  <td className="py-2.5 px-2.5 text-right font-mono font-bold text-[#0f766e]">{fmtNum(section.subtotals.aggregateCft)}</td>
                  <td className="py-2.5 px-2.5 text-right font-mono font-bold text-[#0f766e]">{fmtNum(section.subtotals.limeBags, 1)}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-black text-[#0f766e]">
                    ₹ {Math.round(section.subtotals.totalPrice).toLocaleString('en-IN')}
                  </td>
                </tr>
                {section.items.map((row) => {
                  const matCfg = ROW_MATERIAL_MAP[row.sno];
                  const options = matCfg ? catalog.filter((m) => m.category === matCfg.category) : [];
                  return (
                    <tr key={row.sno} className="hover:bg-[#f8faf9]">
                      <td className="py-2.5 px-2.5 text-center font-mono font-bold text-[#667772]">{row.sno}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-[#17211f]">{row.description}</div>
                        {onSelectMaterial && matCfg && (
                          <select
                            value={materialSelections?.[matCfg.key] || ''}
                            onChange={(e) => onSelectMaterial(matCfg.key, e.target.value)}
                            className="mt-1 px-2 py-0.5 rounded-lg bg-[#f8faf9] border border-[#e2e9e6] text-[11px] font-bold text-[#0f766e] outline-none cursor-pointer"
                          >
                            <option value="">{matCfg.defaultLabel}</option>
                            {options.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                {opt.name}{opt.mixRatio ? ` (${opt.mixRatio})` : ''}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 text-center uppercase font-bold text-[#667772]">{row.unit}</td>
                      <td className="py-2.5 px-2.5 text-right font-mono font-bold text-[#17211f]">{fmtNum(row.qty)}</td>
                      <td className="py-2.5 px-2.5 text-right font-mono text-[#293936]">{fmtNum(row.cementBags)}</td>
                      <td className="py-2.5 px-2.5 text-right font-mono text-[#293936]">{fmtNum(row.steelKg)}</td>
                      <td className="py-2.5 px-2.5 text-right font-mono text-[#293936]">{fmtNum(row.brickNos, 0)}</td>
                      <td className="py-2.5 px-2.5 text-right font-mono text-[#293936]">{fmtNum(row.msandCft)}</td>
                      <td className="py-2.5 px-2.5 text-right font-mono text-[#293936]">{fmtNum(row.psandCft)}</td>
                      <td className="py-2.5 px-2.5 text-right font-mono text-[#293936]">{fmtNum(row.aggregateCft)}</td>
                      <td className="py-2.5 px-2.5 text-right font-mono text-[#293936]">{fmtNum(row.limeBags, 1)}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-black text-[#0f766e]">
                        ₹ {Math.round(row.totalPrice || 0).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  );
                })}
              </React.Fragment>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-[#0f766e]/30 bg-[#eaf6f4] font-black text-xs">
              <td colSpan="4" className="py-3 px-3 text-right text-[#0f766e] uppercase tracking-wider">
                BOM Grand Total:
              </td>
              <td className="py-3 px-2.5 text-right font-mono text-[#17211f]">{fmtNum(sumAll('cementBags'))}</td>
              <td className="py-3 px-2.5 text-right font-mono text-[#17211f]">{fmtNum(sumAll('steelKg'))}</td>
              <td className="py-3 px-2.5 text-right font-mono text-[#17211f]">{fmtNum(sumAll('brickNos'), 0)}</td>
              <td className="py-3 px-2.5 text-right font-mono text-[#17211f]">{fmtNum(sumAll('msandCft'))}</td>
              <td className="py-3 px-2.5 text-right font-mono text-[#17211f]">{fmtNum(sumAll('psandCft'))}</td>
              <td className="py-3 px-2.5 text-right font-mono text-[#17211f]">{fmtNum(sumAll('aggregateCft'))}</td>
              <td className="py-3 px-2.5 text-right font-mono text-[#17211f]">{fmtNum(sumAll('limeBags'), 1)}</td>
              <td className="py-3 px-3 text-right font-mono text-sm font-black text-[#0f766e]">
                ₹ {Math.round(sumAll('totalPrice')).toLocaleString('en-IN')}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
