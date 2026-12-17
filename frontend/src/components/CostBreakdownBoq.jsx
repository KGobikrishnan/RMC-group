import React from 'react';
import { groupLabourBoq } from '../utils/labourBoqSections';
import { LABOUR_GROUPS, labourActivityBasis } from '../../../shared/groupLabour.js';
import { priceBoqRow } from '../../../shared/boqPricing.js';

const money = value => Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
const quantity = value => Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 3 });

export function CostBreakdownBoq({ schedule = [], civilSummary = {}, onSaveCivilRate, civilDirty, civilSaving, civilStatus,
  groupSummary = {}, groupRates = {}, onGroupChange, activityRates = {}, onActivityRateChange, civilRate, onCivilRateChange,
  marginPct = 0, builtupArea = 0, marginDirty, onMarginChange, onDownloadPdf, pdfBusy, pdfError }) {
  const displaySections = groupLabourBoq(schedule);
  const hasAdjustments = schedule.some(row => row.unitRateOverride !== undefined);
  const sum = rows => rows.reduce((a,r) => {
    const pricing = priceBoqRow(r, marginPct);
    return {
    material: a.material + Number(r.materialCost || 0),
    labour: a.labour + Number(r.labourCost || 0),
    adjustment: a.adjustment + Number(r.rateAdjustment || 0),
    direct: a.direct + pricing.costAmount,
    margin: a.margin + pricing.amount - pricing.costAmount,
    total: a.total + pricing.amount,
  }; }, { material: 0, labour: 0, adjustment: 0, direct: 0, margin: 0, total: 0 });
  const grand = sum(schedule);
  const columnCount = hasAdjustments ? 12 : 11;
  return <div className="space-y-4 rounded-3xl border border-[#e9dfee] bg-white p-4 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h3 className="text-lg font-bold text-[#49225B]">Material & Labour Cost BOQ</h3>
      <button type="button" onClick={onDownloadPdf} disabled={pdfBusy}
        className="rounded-xl bg-[#49225B] px-4 py-2 text-xs font-bold text-white disabled:opacity-50">
        {pdfBusy ? 'Preparing PDF…' : 'Download PDF'}
      </button>
    </div>
    {pdfError && <p role="alert" className="text-xs text-red-700">{pdfError}</p>}
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      {[5, 8, 10, 12, 20, 25].map(pct => {
        const total = schedule.reduce((sum, row) => sum + priceBoqRow(row, pct).amount, 0);
        const active = marginPct === pct;
        return <button key={pct} type="button" aria-pressed={active} disabled={civilSaving}
          onClick={() => onMarginChange(pct)}
          className={`rounded-2xl border p-3 text-left text-xs ${active ? 'border-[#a56abd] bg-[#f3e9f8]' : 'border-[#e9dfee] bg-[#faf6fc]'}`}>
          <span className="block font-bold text-[#7e578d]">{pct}% Margin {active && '(Active)'}</span>
          <strong className="block text-sm text-[#2c1837]">₹ {Math.round(total).toLocaleString('en-IN')}</strong>
          <span className="text-[10px] font-semibold text-[#49225B]">₹ {Math.round(builtupArea > 0 ? total / builtupArea : 0).toLocaleString('en-IN')} / sq.ft</span>
        </button>;
      })}
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-xs text-slate-600">ON enables individual activity rates. OFF uses the overall rate in the section subtotal.</p>
      <button type="button" onClick={onSaveCivilRate} disabled={(!civilDirty && !marginDirty) || civilSaving}
        className="rounded-xl bg-[#49225B] px-4 py-2 text-xs font-bold text-white disabled:opacity-50">
        {civilSaving ? 'Saving…' : 'Save labour & margin'}
      </button>
    </div>
    {civilStatus && <p role="status" className="text-xs font-semibold text-[#49225B]">{civilStatus}</p>}
    <div className="overflow-x-auto rounded-xl border border-[#e9dfee]">
      <table className="w-full min-w-[920px] text-left text-xs">
        <thead className="bg-[#f3e9f8] text-[#49225B]">
          <tr>{['Item', 'Description', 'Unit', 'Qty', 'Material rate ₹', 'Material amount ₹', 'Labour rate ₹', 'Labour amount ₹', ...(hasAdjustments ? ['Rate adjustment ₹'] : []), 'Direct total ₹', 'Margin ₹', 'Total ₹'].map(h =>
            <th key={h} className="border-r border-[#e1d5e7] px-3 py-3">{h}</th>)}</tr>
        </thead>
        <tbody>{displaySections.map(section => {
          const sub = sum(section.items);
          const group = LABOUR_GROUPS.find(entry => entry.title === section.title);
          const summary = group ? groupSummary[group.key] : null;
          const enabled = group?.key === 'civil' ? groupRates.civil?.enabled !== false : Boolean(groupRates[group?.key]?.enabled);
          const toggleGroup = () => {
            const initialRate = group.key !== 'civil' && groupRates[group.key]?.rate == null && enabled
              ? { rate: summary?.suggestedRate ?? 0 } : {};
            onGroupChange(group.key, { ...initialRate, enabled: !enabled });
          };
          return <React.Fragment key={section.title}>
            <tr className="bg-[#f3e9f8] font-bold text-[#49225B]"><td colSpan={columnCount} className="px-3 py-2">{section.title}</td></tr>
            {section.items.length === 0 && <tr><td colSpan={columnCount} className="px-3 py-3 text-slate-600">
              {section.title === 'Additional / External Works' ? 'No external works yet. Add them in project measurements.' : 'No painting quantities yet. Add the relevant room and wall measurements.'}
            </td></tr>}
            {section.items.map(row => {
              const key = `${row.category}:${row.item}`;
              const basis = labourActivityBasis(row);
              const calculatedRate = basis.quantity ? Number(row.labourCost || 0) / basis.quantity : 0;
              const value = activityRates[key] ?? Number(calculatedRate.toFixed(2));
              return <tr key={row.sno} className="border-b border-[#e9dfee]">
              <td className="px-3 py-3">{row.sno}</td><td className="px-3 py-3 font-semibold">{row.item}</td>
              <td className="px-3 py-3">{row.unit}</td><td className="px-3 py-3 text-right">{quantity(row.qty)}</td>
              <td className="px-3 py-3 text-right">{row.qty ? money(row.materialCost / row.qty) : '—'}</td>
              <td className="px-3 py-3 text-right">{money(row.materialCost)}</td>
              <td className="px-3 py-3 text-right">{group && enabled && basis.quantity > 0 ?
                <div className="inline-flex flex-col items-end gap-1">
                  <span className="text-[10px] text-slate-600">₹ / {basis.unit}</span>
                  <input type="number" min="0" step="any" value={value} disabled={civilSaving}
                    aria-label={`${row.item} labour rate`}
                    onChange={event => onActivityRateChange(key, event.target.value)}
                    className="w-24 rounded-lg border border-[#dfcee9] bg-white px-2 py-1.5 text-right" />
                  {activityRates[key] != null && <button type="button" onClick={() => onActivityRateChange(key, null)}
                    className="text-[10px] text-[#6e3482]">Reset</button>}
                </div> : basis.quantity ? money(calculatedRate) : '—'}</td>
              <td className="px-3 py-3 text-right">{money(row.labourCost)}</td>
              {hasAdjustments && <td className="px-3 py-3 text-right">{money(row.rateAdjustment)}</td>}
              <td className="px-3 py-3 text-right">{money(priceBoqRow(row, marginPct).costAmount)}</td>
              <td className="px-3 py-3 text-right">{money(priceBoqRow(row, marginPct).amount - priceBoqRow(row, marginPct).costAmount)}</td>
              <td className="px-3 py-3 text-right font-bold">{money(priceBoqRow(row, marginPct).amount)}</td>
            </tr>;
            })}
            <tr className="bg-[#faf6fc] font-bold">
              {group ? <>
                <td colSpan="3" className="px-3 py-2">Section subtotal</td>
                <td className="px-3 py-2 text-right text-[#49225B]">
                  <span className="block text-[10px] font-semibold">{group.basis}</span>
                  <span className="whitespace-nowrap text-sm">{quantity(summary?.basis ?? (group.key === 'civil' ? civilSummary.area : 0))} {group.unit}</span>
                </td>
                <td></td>
              </> : <td colSpan="5" className="px-3 py-2">Section subtotal</td>}
              <td className="px-3 py-2 text-right">{money(sub.material)}</td>
              <td className="px-3 py-2 text-right">{group ?
                <div className="inline-flex flex-col items-end gap-1">
                  <button type="button" role="switch" aria-checked={enabled} aria-label={`${group.title} manual labour rate`}
                    disabled={civilSaving} onClick={toggleGroup}
                    className={`rounded-full px-3 py-1 text-[10px] font-bold ${enabled ? 'bg-[#49225B] text-white' : 'bg-[#e7dbef] text-[#49225B]'}`}>
                    Activity rates {enabled ? 'ON' : 'OFF'}
                  </button>
                  {!enabled && <label className="flex flex-col items-end gap-1">
                    <span className="text-[10px] text-[#49225B]">Overall ₹ / {group.unit}</span>
                    <input type="number" min="0" step="any"
                      aria-label={`${group.title} overall labour rate`}
                      value={group.key === 'civil' ? civilRate : groupRates[group.key]?.rate ?? summary?.suggestedRate ?? 0}
                      disabled={civilSaving}
                      onChange={event => group.key === 'civil' ? onCivilRateChange(event.target.value) : onGroupChange(group.key, { rate: event.target.value })}
                      className="w-24 rounded-lg border border-[#dfcee9] bg-white px-2 py-1.5 text-right" />
                  </label>}
                </div> : null}</td>
              <td className="px-3 py-2 text-right">{money(sub.labour)}</td>{hasAdjustments && <td className="px-3 py-2 text-right">{money(sub.adjustment)}</td>}
              <td className="px-3 py-2 text-right">{money(sub.direct)}</td><td className="px-3 py-2 text-right">{money(sub.margin)}</td><td className="px-3 py-2 text-right">{money(sub.total)}</td></tr>
          </React.Fragment>;
        })}</tbody>
        <tfoot><tr className="bg-[#49225B] font-bold text-white"><td colSpan="5" className="px-3 py-3">Project total</td>
          <td className="px-3 py-3 text-right">{money(grand.material)}</td><td></td>
          <td className="px-3 py-3 text-right">{money(grand.labour)}</td>{hasAdjustments && <td className="px-3 py-3 text-right">{money(grand.adjustment)}</td>}
          <td className="px-3 py-3 text-right">{money(grand.direct)}</td><td className="px-3 py-3 text-right">{money(grand.margin)}</td><td className="px-3 py-3 text-right">{money(grand.total)}</td></tr></tfoot>
      </table>
    </div>
  </div>;
}
