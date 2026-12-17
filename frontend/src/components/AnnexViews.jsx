import { measurementBlocks, measurementTotals } from '../utils/annexMeasurements';
import { downloadMeasurementPdf } from '../utils/annexPdf';
import { downloadAnnexPdf } from '../utils/annexPdf';
import React from 'react';

const metricUnits = {
  CFT: ['m³', 0.028316846592],
  'SQ.FT': ['m²', 0.09290304],
  RFT: ['m', 0.3048],
};

export function AnnexView({ project, schedule = [], detailed = false, textOverrides = {}, onTextChange, onSave, saving, status }) {
  const rows = schedule.map((item) => {
    const unit = String(item.unit || '').toUpperCase();
    const [metric, factor] = metricUnits[unit] || [item.unit, 1];
    return { ...item, metric, quantity: Number(item.qty || 0) * factor,
      rate: factor ? Number(item.totalCost || 0) / (Number(item.qty || 0) * factor) : 0 };
  });
  const groups = [...new Set(rows.map((row) => row.category))];
  const number = (v) => Number.isFinite(v) ? v.toLocaleString('en-IN', { maximumFractionDigits: 2 }) : '—';
  return <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 space-y-4">
    <div><h3 className="text-lg font-bold">{detailed ? 'Annex-B (2) — Quantity Breakdown' : 'Annex-B — Civil Works Schedule'}</h3>
      <p className="text-xs text-slate-500">Calculated from the current project BOQ. Metric quantities converted from application units. Commercial building details without matching inputs are not included.</p></div>
    <div className="flex flex-wrap items-center justify-end gap-2">
      <span role="status" className="text-xs text-slate-600">{status}</span>
      <button type="button" disabled={saving} onClick={onSave} className="rounded-lg border border-[#49225B] px-4 py-2 text-xs font-bold text-[#49225B] disabled:opacity-50">{saving ? 'Saving…' : 'Save descriptions'}</button>
      <button type="button" onClick={() => downloadAnnexPdf({ project, schedule, textOverrides })}
        className="rounded-lg bg-[#49225B] px-4 py-2 text-xs font-bold text-white">Download as PDF</button>
    </div>
    <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-xs">
      <thead className="bg-slate-50 text-slate-500"><tr>{['Item', 'Work heading / Description', 'Unit', 'Quantity', 'Rate (₹)', 'Amount (₹)'].map(x => <th key={x} className="px-3 py-3">{x}</th>)}</tr></thead>
      <tbody>{groups.map(group => <React.Fragment key={group}>
        <tr className="bg-purple-50 font-bold"><td colSpan="6" className="px-3 py-2 uppercase">{group || 'Other works'}</td></tr>
        {rows.filter(row => row.category === group).map(row => <tr key={row.sno} className="border-b border-slate-100">
          <td className="px-3 py-3">{row.sno}</td><td className="px-3 py-3 min-w-[240px]">
            <input aria-label={`Heading for ${row.item}`} value={textOverrides[row.sno]?.heading ?? row.item}
              onChange={e => onTextChange(row.sno, 'heading', e.target.value)}
              className="w-full rounded border border-slate-200 bg-white px-2 py-1 font-semibold" />
            <textarea aria-label={`Description for ${row.item}`} rows={2}
              value={textOverrides[row.sno]?.description ?? row.spec ?? ''}
              onChange={e => onTextChange(row.sno, 'description', e.target.value)}
              placeholder="Enter work description"
              className="mt-1 w-full rounded border border-slate-200 bg-white px-2 py-1 text-slate-600" />
          </td>
          <td className="px-3 py-3">{row.metric}</td><td className="px-3 py-3">{number(row.quantity)}</td>
          <td className="px-3 py-3">{row.quantity ? number(row.rate) : '—'}</td><td className="px-3 py-3">{number(row.totalCost)}</td>

        </tr>)}
      </React.Fragment>)}</tbody>
    </table></div>
    <div className="flex flex-wrap items-center justify-end gap-3">
      <span role="status" className="text-xs text-slate-600">{status}</span>
      <button type="button" disabled={saving} onClick={onSave} className="rounded-lg bg-[#49225B] px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save Annex changes'}</button>
    </div>
    <div className="font-bold text-right">Direct works total ₹ {number(rows.reduce((sum, row) => sum + Number(row.totalCost || 0), 0))}</div>
  </div>;
}

export function AnnexMeasurementView({ estimate, textOverrides = {}, onTextChange, onSave, saving, status }) {
  const blocks = measurementBlocks(estimate);
  return <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
    <div><h3 className="text-lg font-bold">Annex-B (2) — Measurement Breakdown</h3>
      <p className="text-xs text-slate-500">Project measurements in the original input units. Edit dimensions in Edit Measurements to update quantities.</p></div>
    <div className="flex flex-wrap justify-end gap-2">
      <span role="status" className="text-xs">{status}</span>
      <button type="button" onClick={onSave} disabled={saving} className="rounded-lg border px-3 py-2 text-xs font-bold">Save remarks</button>
      <button type="button" onClick={() => downloadMeasurementPdf(blocks, textOverrides)} className="rounded-lg bg-[#49225B] px-3 py-2 text-xs font-bold text-white">Download landscape PDF</button>
    </div>
    {blocks.map(block => <section key={block.title} className="rounded-xl border border-slate-200 p-3">
      <h4 className="mb-2 font-bold text-sm">{block.title}</h4>
      <div className="overflow-x-auto"><table className="w-full min-w-[540px] text-left text-xs">
        <thead className="bg-slate-50 text-slate-500"><tr>{[...block.headers, 'Remarks'].map(h => <th key={h} className="px-2 py-2">{h}</th>)}</tr></thead>
        <tbody>{block.rows.map((row,i) => <tr key={i} className="border-b border-slate-100">{row.map((v,j) => <td key={j} className="px-2 py-2">{v}</td>)}
          <td className="px-2 py-2"><input aria-label={`Remarks for ${block.title} row ${i+1}`}
            value={textOverrides[`b2:${block.title}:${i}`]?.remark || ''} placeholder="Add remarks"
            onChange={e => onTextChange(`b2:${block.title}:${i}`, 'remark', e.target.value)}
            className="w-36 rounded border border-slate-200 px-2 py-1" /></td></tr>)}</tbody>
        {measurementTotals(block).length > 0 && <tfoot><tr className="bg-purple-50 font-bold text-[#49225B]">
          <td colSpan={block.headers.length + 1} className="px-2 py-2">Section total · {measurementTotals(block).join('  |  ')}</td>
        </tr></tfoot>}
      </table></div>
    </section>)}
    <p className="text-xs text-slate-500">Other measured works use BOQ quantities where individual dimensions are unavailable.</p>
  </div>;
}
