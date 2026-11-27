import React, { useState, useEffect } from 'react';
import {
  Building2,
  Layers,
  Maximize2,
  CheckCircle2,
  MapPin,
  Phone,
  User,
  FileText,
  ArrowUpRight,
  Sliders,
  Hammer,
  Grid,
  Box,
  Paintbrush,
  Compass,
  Plus,
} from 'lucide-react';

export function ProjectMainDashboard({ data, estimate, rates, setActiveTab, scrollToModule, updateProjectInfo }) {
  const [isEditingInfo, setIsEditingInfo] = useState(false);
  const [clientName, setClientName] = useState(data.builtup?.clientName || data.projectInfo?.clientName || '');
  const [siteLocation, setSiteLocation] = useState(data.builtup?.siteLocation || data.projectInfo?.siteLocation || '');
  const [contactNumber, setContactNumber] = useState(data.projectInfo?.contactNumber || '');

  const totalCost = estimate?.grandTotalCost || 0;
  const margin = Number(rates?.contractorMarginPct ?? 12);
  const directCivil = Number(estimate?.totalDirectCost ?? 0);
  const profitMarkup = totalCost - directCivil;
  const gfArea = Number(estimate?.gfArea ?? 0);
  const totalBuiltup = Number(estimate?.totalBuiltupArea ?? 0);
  const ratePerSqft = gfArea > 0 ? totalCost / gfArea : 0;

  const [simMargin, setSimMargin] = useState(margin);
  const [animatedTotal, setAnimatedTotal] = useState(0);

  useEffect(() => {
    setSimMargin(margin);
  }, [margin]);

  useEffect(() => {
    const end = totalCost;
    if (end <= 0) {
      setAnimatedTotal(0);
      return;
    }
    const duration = 600;
    const startTime = performance.now();
    let rafId;
    const tick = (now) => {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimatedTotal(Math.round(end * eased));
      if (progress < 1) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [totalCost]);

  const formatCompactInr = (val) => {
    if (val >= 10000000) return `₹${(val / 10000000).toFixed(2)} Cr`;
    if (val >= 100000) return `₹${(val / 100000).toFixed(2)} L`;
    return `₹${Math.round(val).toLocaleString('en-IN')}`;
  };

  const handleSaveInfo = () => {
    if (updateProjectInfo) {
      updateProjectInfo({ clientName, siteLocation, contactNumber });
    }
    setIsEditingInfo(false);
  };

  const plasterTotalSqft = (estimate?.totalCeilingSqft || 0) + (estimate?.netInnerPlasteringSqft || 0) + (estimate?.totalOuterPlasteringSqft || 0);
  const moduleCards = [
    { id: 'sec1', num: '01', title: 'Built-Up Area', desc: 'Outer-to-outer floors', val: `${Math.round(totalBuiltup)} Sq.ft`, active: totalBuiltup > 0, icon: Maximize2, color: 'text-emerald-700' },
    { id: 'sec2', num: '02', title: 'Footings & Columns', desc: `${data.footings?.length || 0} Footing Groups`, val: `${Math.round(estimate?.totalFootingConcreteCft || 0)} CFT`, active: (estimate?.totalFootingConcreteCft || 0) > 0, icon: Box, color: 'text-blue-600' },
    { id: 'sec3', num: '03', title: 'Plinth Beams', desc: `${Math.round(estimate?.totalPbLength || 0)} RFT Beams`, val: `${Math.round(estimate?.totalPlinthConcreteCft || 0)} CFT`, active: (estimate?.totalPlinthConcreteCft || 0) > 0, icon: Compass, color: 'text-teal-600' },
    { id: 'sec4', num: '04', title: 'Basement & Filling', desc: 'Flyash & gravel', val: `${Math.round(estimate?.basementGravelCft || 0)} CFT`, active: (estimate?.basementGravelCft || 0) > 0, icon: Grid, color: 'text-purple-600' },
    { id: 'sec5', num: '05', title: 'Superstructure', desc: 'Chamber Bricks 9" & 4.5"', val: `${Math.round(estimate?.chamberBricksNos || 0).toLocaleString('en-IN')} Nos`, active: (estimate?.chamberBricksNos || 0) > 0, icon: Hammer, color: 'text-amber-600' },
    { id: 'sec6', num: '06', title: 'Plastering Works', desc: '1:3 Ceiling & 1:6 Walls', val: `${Math.round(plasterTotalSqft)} Sq.ft`, active: plasterTotalSqft > 0, icon: Layers, color: 'text-indigo-600' },
    { id: 'sec7', num: '07', title: 'Sill, Lintel & Lofts', desc: 'Continuous RCC Bands', val: `${Math.round((estimate?.sillSteelKg || 0) + (estimate?.lintelSteelKg || 0) + (estimate?.loftsSteelKg || 0))} kg`, active: ((estimate?.sillSteelKg || 0) + (estimate?.lintelSteelKg || 0) + (estimate?.loftsSteelKg || 0)) > 0, icon: Building2, color: 'text-cyan-600' },
    { id: 'sec8', num: '08', title: 'Tiles & Painting', desc: 'Flooring & Finishes', val: `${(estimate?.totalPaintingCost || 0) > 0 || (estimate?.totalTilesCost || 0) > 0 ? 'Active' : 'Pending'}`, active: (estimate?.totalPaintingCost || 0) > 0 || (estimate?.totalTilesCost || 0) > 0, icon: Paintbrush, color: 'text-rose-600' },
  ];

  const completedCount = moduleCards.filter((m) => m.active).length;
  const completionPct = Math.round((completedCount / moduleCards.length) * 100);

  // Dynamic pill bar chart data from actual phase costs
  const rawPhaseCosts = [
    { label: 'Fdn', cost: (estimate?.footingTotalCost || 0) + (estimate?.colTotalCost || 0) + (estimate?.pccTotalCost || 0) + (estimate?.excavationLabCost || 0) + (estimate?.backfillingLabCost || 0) },
    { label: 'Plinth', cost: (estimate?.plinthConcreteTotalCost || 0) + (estimate?.plinthExcavationLabCost || 0) + (estimate?.basementTotalCost || 0) },
    { label: 'Walls', cost: (estimate?.chamberBrickworkTotalCost || 0) + (estimate?.ceilingPlasterTotalCost || 0) + (estimate?.wallPlasterTotalCost || 0) },
    { label: 'Roof', cost: (estimate?.totalRoofConcreteCost || 0) + (estimate?.sillTotalCost || 0) + (estimate?.lintelTotalCost || 0) + (estimate?.loftsTotalCost || 0) },
    { label: 'Tiles', cost: (estimate?.totalTilesCost || 0) + (estimate?.totalJoineryCost || 0) },
    { label: 'Paint', cost: estimate?.totalPaintingCost || 0 },
    { label: 'Extra', cost: (estimate?.totalStaircaseCost || 0) + (estimate?.totalOthersCost || 0) + (estimate?.totalAdditionalCost || 0) },
  ];
  const maxPhaseCost = Math.max(...rawPhaseCosts.map((p) => p.cost), 1);
  const phaseBars = rawPhaseCosts.map((p) => ({
    label: p.label,
    pct: p.cost > 0 ? Math.max(18, Math.round((p.cost / maxPhaseCost) * 100)) : 12,
    active: p.cost > 0,
    highlight: p.cost > 0 && p.cost === maxPhaseCost,
  }));

  const simTotal = directCivil * (1 + simMargin / 100);
  const simProfit = simTotal - directCivil;
  const simRate = totalBuiltup > 0 ? simTotal / totalBuiltup : 0;

  return (
    <div className="space-y-6 pb-8">
      {/* Top Header + Compact Client Chip Row */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Project Overview
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Plan, estimate, and track civil BOQ & material costs with live Excel precision.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setActiveTab && setActiveTab('quotation')}
              className="flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold shadow-sm transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              Client Quotation
            </button>
            <button
              onClick={() => setActiveTab && setActiveTab('boq')}
              className="flex items-center gap-2 px-4 py-2 rounded-full bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 text-xs font-bold shadow-sm transition-colors"
            >
              <Sliders className="w-3.5 h-3.5" />
              View BOQ
            </button>
          </div>
        </div>

        {/* Slim Client / Site / Contact Chip Row */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-slate-200 text-slate-700 font-semibold">
            <User className="w-3.5 h-3.5 text-emerald-700" />
            {clientName || 'Er. Gobi Krishnan'}
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-slate-200 text-slate-700 font-semibold">
            <MapPin className="w-3.5 h-3.5 text-emerald-700" />
            {siteLocation || 'Kallalagar Nagar, Theni Road'}
          </span>
          {contactNumber ? (
            <button
              onClick={() => setIsEditingInfo(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-slate-200 text-slate-700 font-semibold hover:border-emerald-300"
            >
              <Phone className="w-3.5 h-3.5 text-emerald-700" />
              {contactNumber}
            </button>
          ) : (
            <button
              onClick={() => setIsEditingInfo(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold hover:bg-emerald-100 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add contact
            </button>
          )}
        </div>

        {isEditingInfo && (
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <input
              type="text"
              placeholder="Client Name"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-semibold"
            />
            <input
              type="text"
              placeholder="Site Location"
              value={siteLocation}
              onChange={(e) => setSiteLocation(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-semibold"
            />
            <input
              type="text"
              placeholder="Contact Number"
              value={contactNumber}
              onChange={(e) => setContactNumber(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-semibold"
            />
            <div className="flex items-center gap-2">
              <button
                onClick={handleSaveInfo}
                className="flex-1 py-2 rounded-xl bg-emerald-800 text-white font-bold hover:bg-emerald-900"
              >
                Save
              </button>
              <button
                onClick={() => setIsEditingInfo(false)}
                className="px-3 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold hover:bg-slate-200"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Row 1: 4-Card KPI Strip (Donezo Hero Card + 3 Clean White Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          onClick={() => setActiveTab && setActiveTab('boq')}
          className="p-5 rounded-3xl bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-700 text-white shadow-md cursor-pointer transition-transform hover:-translate-y-0.5 flex flex-col justify-between min-h-[148px]"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-100">Total Project Estimate</span>
            <span className="w-7 h-7 rounded-full bg-white text-emerald-900 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>
          <div className="text-3xl font-black tracking-tight tabular-nums mt-2" title={`₹ ${Math.round(totalCost).toLocaleString('en-IN')}`}>
            {formatCompactInr(animatedTotal)}
          </div>
          <div className="flex items-center gap-2 mt-2 text-[11px] text-emerald-100">
            <span className="px-1.5 py-0.5 rounded bg-white/15 font-bold tabular-nums">
              ₹{Math.round(ratePerSqft).toLocaleString('en-IN')}/sq.ft
            </span>
            <span>{margin}% Markup Incl.</span>
          </div>
        </div>

        <div
          onClick={() => scrollToModule && scrollToModule('sec1')}
          className="p-5 rounded-3xl bg-white border border-slate-200/90 shadow-sm cursor-pointer transition-transform hover:-translate-y-0.5 flex flex-col justify-between min-h-[148px]"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Contract Plinth Area</span>
            <span className="w-7 h-7 rounded-full border border-slate-200 text-slate-700 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>
          <div className="text-3xl font-black text-slate-900 tracking-tight tabular-nums mt-2">
            {gfArea.toLocaleString('en-IN')} <span className="text-base font-bold text-slate-500">Sq.ft</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-2">
            Total Built-Up: <span className="font-bold text-slate-700 tabular-nums">{totalBuiltup.toLocaleString('en-IN')} Sq.ft</span>
          </div>
        </div>

        <div
          onClick={() => setActiveTab && setActiveTab('boq')}
          className="p-5 rounded-3xl bg-white border border-slate-200/90 shadow-sm cursor-pointer transition-transform hover:-translate-y-0.5 flex flex-col justify-between min-h-[148px]"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Direct Construction Cost</span>
            <span className="w-7 h-7 rounded-full border border-slate-200 text-slate-700 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>
          <div className="text-3xl font-black text-slate-900 tracking-tight tabular-nums mt-2" title={`₹ ${Math.round(directCivil).toLocaleString('en-IN')}`}>
            {formatCompactInr(directCivil)}
          </div>
          <div className="text-[11px] text-slate-500 mt-2">
            Base Material + Labour
          </div>
        </div>

        <div
          onClick={() => setActiveTab && setActiveTab('cost')}
          className="p-5 rounded-3xl bg-white border border-slate-200/90 shadow-sm cursor-pointer transition-transform hover:-translate-y-0.5 flex flex-col justify-between min-h-[148px]"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Contractor Profit Yield</span>
            <span className="w-7 h-7 rounded-full border border-slate-200 text-slate-700 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>
          <div className="text-3xl font-black text-emerald-700 tracking-tight tabular-nums mt-2" title={`₹ ${Math.round(profitMarkup).toLocaleString('en-IN')}`}>
            +{formatCompactInr(profitMarkup)}
          </div>
          <div className="text-[11px] text-slate-500 mt-2">
            {margin}% Contractor Margin
          </div>
        </div>
      </div>

      {/* Row 2: Bento Grid (Analytics Pill Chart + Payment Stepper + Specified Materials) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Phase Analytics Pill Chart */}
        <div className="lg:col-span-5 p-5 rounded-3xl bg-white border border-slate-200/90 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-900">Phase Cost Analytics</h3>
            <span className="text-[11px] font-semibold text-slate-500">BOQ Split</span>
          </div>
          <div className="flex items-end justify-between gap-2.5 h-36 px-2">
            {phaseBars.map((bar) => (
              <div key={bar.label} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                <div
                  className={`w-full max-w-[34px] rounded-full transition-all ${
                    bar.highlight
                      ? 'bg-emerald-800'
                      : bar.active
                        ? 'bg-emerald-500/85'
                        : 'bg-slate-200'
                  }`}
                  style={{ height: `${bar.pct}%` }}
                />
                <span className="text-[11px] font-semibold text-slate-500">{bar.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Payment Milestones Horizontal Stepper */}
        <div className="lg:col-span-4 p-5 rounded-3xl bg-white border border-slate-200/90 shadow-sm flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Payment Milestones</h3>
            <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
              4 Stages
            </span>
          </div>
          <div className="space-y-2.5">
            {[
              { name: 'Advance Token', pct: 10 },
              { name: 'Plinth Level', pct: 20 },
              { name: 'Roof Slab', pct: 30 },
              { name: 'Handover', pct: 40 },
            ].map((stage) => (
              <div key={stage.name} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">{stage.name} ({stage.pct}%)</span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {formatCompactInr((totalCost * stage.pct) / 100)}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-700"
                    style={{ width: `${stage.pct * 2.2}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Specified Materials */}
        <div className="lg:col-span-3 p-5 rounded-3xl bg-white border border-slate-200/90 shadow-sm flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Materials</h3>
            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
              BOM
            </span>
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500">Cement</span>
              <span className="font-bold text-slate-900 tabular-nums">{Math.round(estimate?.totalCementBags || 0)} Bags</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500">Steel</span>
              <span className="font-bold text-slate-900 tabular-nums">{(Number(estimate?.totalSteelTons) || 0).toFixed(2)} MT</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500">M-Sand</span>
              <span className="font-bold text-slate-900 tabular-nums">{Math.round(estimate?.totalMsandCft || 0)} CFT</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Bricks</span>
              <span className="font-bold text-slate-900 tabular-nums">{Math.round((estimate?.totalChamberBricksNos || 0) + (estimate?.totalFlyashBricksNos || 0)).toLocaleString('en-IN')} Nos</span>
            </div>
          </div>
          <button
            onClick={() => setActiveTab && setActiveTab('bom')}
            className="w-full py-2 rounded-full bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold transition-colors"
          >
            View Full BOM
          </button>
        </div>
      </div>

      {/* Row 3: Module List + Completion Gauge + Dark Emerald Margin Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Module Shortcuts List */}
        <div className="lg:col-span-5 p-5 rounded-3xl bg-white border border-slate-200/90 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Estimation Modules</h3>
            <span className="text-[11px] font-semibold text-slate-500">
              {completedCount} of {moduleCards.length} active
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {moduleCards.map((m) => {
              const Icon = m.icon;
              return (
                <div
                  key={m.id}
                  onClick={() => scrollToModule && scrollToModule(m.id)}
                  className="p-3 rounded-2xl border border-slate-100 hover:border-emerald-300 bg-slate-50/60 hover:bg-white cursor-pointer transition-all flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`p-2 rounded-xl bg-white border border-slate-200/80 ${m.color} shrink-0`}>
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">{m.title}</div>
                      <div className="text-[10px] text-slate-500 truncate tabular-nums">{m.val}</div>
                    </div>
                  </div>
                  <span
                    className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
                      m.active
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {m.active ? 'Done' : 'Pending'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Estimate Completion Semi-Circle Gauge (Donezo-style) */}
        <div className="lg:col-span-3 p-5 rounded-3xl bg-white border border-slate-200/90 shadow-sm flex flex-col items-center justify-between text-center">
          <div className="w-full flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Estimate Progress</h3>
          </div>
          <div className="relative w-44 h-24 flex items-end justify-center my-2">
            <svg viewBox="0 0 100 55" className="w-full h-full overflow-visible">
              <path
                d="M 10 50 A 40 40 0 0 1 90 50"
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="10"
                strokeLinecap="round"
              />
              <path
                d="M 10 50 A 40 40 0 0 1 90 50"
                fill="none"
                stroke="#065f46"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray="125.6"
                strokeDashoffset={125.6 - (125.6 * completionPct) / 100}
              />
            </svg>
            <div className="absolute bottom-0 text-center">
              <div className="text-2xl font-black text-slate-900 tabular-nums">{completionPct}%</div>
              <div className="text-[10px] font-semibold text-slate-500">Modules Active</div>
            </div>
          </div>
          <div className="flex items-center justify-center gap-4 text-[11px] text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-800" /> Active ({completedCount})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-slate-300" /> Pending ({moduleCards.length - completedCount})
            </span>
          </div>
        </div>

        {/* Dark Emerald Profit Margin Simulator (Donezo Time-Tracker inspired) */}
        <div className="lg:col-span-4 p-5 rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-900 text-white shadow-md flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-white">Profit Margin Simulator</h3>
              <p className="text-[11px] text-emerald-200/80">Slide 5% – 20% to preview live</p>
            </div>
            <span className="text-xs font-black px-2.5 py-1 rounded-full bg-white/15 text-emerald-100 tabular-nums">
              {simMargin}%
            </span>
          </div>

          <div className="text-center py-1">
            <div className="text-3xl font-black tracking-tight tabular-nums" title={`₹ ${Math.round(simTotal).toLocaleString('en-IN')}`}>
              {formatCompactInr(simTotal)}
            </div>
            <div className="text-xs text-emerald-200 mt-1 tabular-nums">
              ₹{Math.round(simRate).toLocaleString('en-IN')}/sq.ft • Profit: +{formatCompactInr(simProfit)}
            </div>
          </div>

          <div className="space-y-1.5">
            <input
              type="range"
              min="5"
              max="20"
              step="1"
              value={simMargin}
              onChange={(e) => setSimMargin(Number(e.target.value))}
              className="w-full accent-emerald-400 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] font-bold text-emerald-200/70 tabular-nums">
              <span>5%</span>
              <span>10%</span>
              <span>15%</span>
              <span>20%</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
