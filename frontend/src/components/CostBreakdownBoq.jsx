import React from 'react';
import { groupBoqBySection } from '../utils/boqSections';
import { LABOUR_TRADES } from '../../../shared/tradeLabour.js';

const money = value => Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
const quantity = value => Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 3 });

export function CostBreakdownBoq({ schedule = [], tradeRates = {}, tradeSummary = {}, onRateChange, onSave, saving, dirty, status }) {
  const sections = groupBoqBySection(schedule);
  const hasAdjustments = schedule.some(row => row.unitRateOverride !== undefined);
  const sum = rows => rows.reduce((a,r) => ({
    material: a.material + Number(r.materialCost || 0),
    labour: a.labour + Number(r.labourCost || 0),
    adjustment: a.adjustment + Number(r.rateAdjustment || 0),
    total: a.total + Number(r.totalCost || 0),
  }), { material: 0, labour: 0, adjustment: 0, total: 0 });
  const grand = sum(schedule);
  return <div className="space-y-4 rounded-3xl border border-[#e9dfee] bg-white p-4 sm:p-6">
    <div>
      <h3 className="text-lg font-bold text-[#49225B]">Material & Labour Cost BOQ</h3>
      <p className="text-xs text-slate-500">Set trade contracts to recalculate the labour amounts below.</p>
    </div>
    <section className="space-y-3 rounded-2xl border border-[#dfcee9] bg-[#faf6fc] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-bold text-[#49225B]">Trade labour rates</h4>
        <button type="button" onClick={onSave} disabled={!dirty || saving}
          className="rounded-xl bg-[#49225B] px-4 py-2 text-xs font-bold text-white disabled:opacity-50">
          {saving ? 'Saving…' : 'Save labour rates'}
        </button>
      </div>
      <p className="text-xs text-slate-600">Sq.ft rates use total built-up area. Carpenter uses the number of joinery pieces. Leave blank to retain the existing item labour costs. Trade costs are distributed across the relevant BOQ rows.</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {LABOUR_TRADES.map(({ key, label, unit }) => {
          const summary = tradeSummary[key] || {};
          return <label key={key} className="space-y-1 rounded-xl border border-[#e9dfee] bg-white p-3 text-xs">
            <span className="block font-bold text-[#49225B]">{label} · ₹/{unit}</span>
            <input type="number" min="0" step="any" disabled={saving} value={tradeRates[key] ?? ''}
              onChange={event => onRateChange(key, event.target.value)}
              placeholder={Number(summary.suggestedRate || 0).toFixed(2)}
              className="w-full rounded-lg border border-[#dfcee9] bg-white px-3 py-2 text-sm text-[#2c1837]" />
            <span className="block text-slate-500">Basis: {quantity(summary.basis)} {unit === 'Piece' ? 'pieces' : 'sq.ft'} · Labour ₹{money(summary.labourCost)}</span>
          </label>;
        })}
      </div>
      <p className="text-xs text-slate-600">Electrical and plumbing currently share one BOQ row. When only one rate is set, the other keeps half of the original combined labour cost. With trade rates, project totals use the itemized BOQ. Full Civil BOQ rate overrides still take precedence.</p>
      <p className="text-xs text-slate-600">For tile contracts, skirting is treated as 4 inches high for allocation. Stair granite's existing rate is retained as a material allowance when the tiler rate is set.</p>
      {status && <p role="status" className="text-xs font-semibold text-[#49225B]">{status}</p>}
    </section>
    <div className="overflow-x-auto rounded-xl border border-[#e9dfee]">
      <table className="w-full min-w-[920px] text-left text-xs">
        <thead className="bg-[#f3e9f8] text-[#49225B]">
          <tr>{['Item', 'Description', 'Unit', 'Qty', 'Material rate ₹', 'Material amount ₹', 'Labour rate ₹', 'Labour amount ₹', ...(hasAdjustments ? ['Rate adjustment ₹'] : []), 'Total ₹'].map(h =>
            <th key={h} className="border-r border-[#e1d5e7] px-3 py-3">{h}</th>)}</tr>
        </thead>
        <tbody>{sections.map(section => {
          const sub = sum(section.items);
          return <React.Fragment key={section.title}>
            <tr className="bg-[#f3e9f8] font-bold text-[#49225B]"><td colSpan={hasAdjustments ? 10 : 9} className="px-3 py-2">{section.title}</td></tr>
            {section.items.map(row => <tr key={row.sno} className="border-b border-[#e9dfee]">
              <td className="px-3 py-3">{row.sno}</td><td className="px-3 py-3 font-semibold">{row.item}</td>
              <td className="px-3 py-3">{row.unit}</td><td className="px-3 py-3 text-right">{quantity(row.qty)}</td>
              <td className="px-3 py-3 text-right">{row.qty ? money(row.materialCost / row.qty) : '—'}</td>
              <td className="px-3 py-3 text-right">{money(row.materialCost)}</td>
              <td className="px-3 py-3 text-right">{row.qty ? money(row.labourCost / row.qty) : '—'}</td>
              <td className="px-3 py-3 text-right">{money(row.labourCost)}</td>
              {hasAdjustments && <td className="px-3 py-3 text-right">{money(row.rateAdjustment)}</td>}
              <td className="px-3 py-3 text-right font-bold">{money(row.totalCost)}</td>
            </tr>)}
            <tr className="bg-[#faf6fc] font-bold"><td colSpan="5" className="px-3 py-2">Section subtotal</td>
              <td className="px-3 py-2 text-right">{money(sub.material)}</td><td></td>
              <td className="px-3 py-2 text-right">{money(sub.labour)}</td>{hasAdjustments && <td className="px-3 py-2 text-right">{money(sub.adjustment)}</td>}<td className="px-3 py-2 text-right">{money(sub.total)}</td></tr>
          </React.Fragment>;
        })}</tbody>
        <tfoot><tr className="bg-[#49225B] font-bold text-white"><td colSpan="5" className="px-3 py-3">Direct works total</td>
          <td className="px-3 py-3 text-right">{money(grand.material)}</td><td></td>
          <td className="px-3 py-3 text-right">{money(grand.labour)}</td>{hasAdjustments && <td className="px-3 py-3 text-right">{money(grand.adjustment)}</td>}<td className="px-3 py-3 text-right">{money(grand.total)}</td></tr></tfoot>
      </table>
    </div>
  </div>;
}
