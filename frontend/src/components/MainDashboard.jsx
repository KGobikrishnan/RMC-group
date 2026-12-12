import { useState, useEffect } from 'react';
import {
  MapPin,
  Phone,
  User,
  FileText,
  ArrowUpRight,
  Check,
  Sliders,
  Plus,
  Users,
  FolderGit2,
  AlertTriangle,
} from 'lucide-react';
import { fetchProjects, fetchClients } from '../api/rmcApi';

export function ProjectMainDashboard({ data, estimate, rates, activeProject, setActiveTab, updateProjectInfo }) {
  const [isEditingInfo, setIsEditingInfo] = useState(false);
  const [clientName, setClientName] = useState(data.builtup?.clientName || data.projectInfo?.clientName || '');
  const [siteLocation, setSiteLocation] = useState(data.builtup?.siteLocation || data.projectInfo?.siteLocation || '');
  const [contactNumber, setContactNumber] = useState(data.projectInfo?.contactNumber || '');
  const [dbProjects, setDbProjects] = useState([]);
  const [dbClients, setDbClients] = useState([]);
  const [portfolioLoadError, setPortfolioLoadError] = useState('');

  useEffect(() => {
    let mounted = true;
    Promise.all([fetchProjects(), fetchClients()])
      .then(([projRes, clientRes]) => {
        if (!mounted) return;
        setPortfolioLoadError('');
        if (projRes?.success && Array.isArray(projRes.data)) setDbProjects(projRes.data);
        if (clientRes?.success && Array.isArray(clientRes.data)) setDbClients(clientRes.data);
      })
      .catch((error) => {
        if (mounted) setPortfolioLoadError(error.message || 'Portfolio data could not be loaded.');
      });
    return () => { mounted = false; };
  }, []);

  const totalCost = estimate?.grandTotalCost || 0;
  const margin = Number(rates?.contractorMarginPct ?? 12);
  const directCivil = Number(estimate?.totalDirectCost ?? 0);
  const totalBuiltup = Number(estimate?.totalBuiltupArea ?? 0);

  const [simMarginState, setSimMarginState] = useState({ source: margin, value: margin });
  const simMargin = simMarginState.source === margin ? simMarginState.value : margin;
  const setSimMargin = (value) => setSimMarginState({ source: margin, value });
  const [animatedTotal, setAnimatedTotal] = useState(0);

  useEffect(() => {
    const end = totalCost;
    if (end <= 0) return undefined;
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

  const statusColors = ['#087f72', '#4f86c6', '#ec9f46', '#9a83c7', '#c4ccd5'];
  const statusCounts = Object.entries(dbProjects.reduce((counts, project) => {
    const label = project.status || 'Unspecified';
    counts[label] = (counts[label] || 0) + 1;
    return counts;
  }, {})).sort((a, b) => b[1] - a[1]);
  const portfolioClients = dbClients
    .map((client) => ({ ...client, portfolioValue: Number(client.total_portfolio_value) || 0 }))
    .sort((a, b) => b.portfolioValue - a.portfolioValue)
    .slice(0, 3);
  const maxClientValue = Math.max(...portfolioClients.map((client) => client.portfolioValue), 1);
  const attentionProjectsAll = dbProjects.map((project) => {
    const issues = [];
    if (!project.client_id || project.client_name === 'Unassigned Client') issues.push('Link a client');
    if (!project.site_address) issues.push('Add site address');
    if (!(Number(project.total_builtup_sqft) > 0)) issues.push('Enter floor area');
    if (!(Number(project.total_cost) > 0)) issues.push('Complete estimate');
    return { ...project, issues };
  }).filter((project) => project.issues.length > 0);
  const attentionProjects = attentionProjectsAll.slice(0, 3);

  // Dynamic pill bar chart data from actual phase costs
  const rawPhaseCosts = [
    { label: 'Fdn', cost: (estimate?.footingTotalCost || 0) + (estimate?.colTotalCost || 0) + (estimate?.pccTotalCost || 0) + (estimate?.excavationLabCost || 0) + (estimate?.backfillingLabCost || 0) },
    { label: 'Plinth', cost: (estimate?.plinthConcreteTotalCost || 0) + (estimate?.plinthExcavationLabCost || 0) + (estimate?.basementTotalCost || 0) },
    { label: 'Walls', cost: (estimate?.chamberBrickworkTotalCost || 0) + (estimate?.ceilingPlasterTotalCost || 0) + (estimate?.wallPlasterTotalCost || 0) },
    { label: 'Roof', cost: (estimate?.totalRoofConcreteCost || 0) + (estimate?.sillTotalCost || 0) + (estimate?.lintelTotalCost || 0) + (estimate?.basementBeltTotalCost || 0) + (estimate?.loftsTotalCost || 0) },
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

  const portfolioTotalValue = dbProjects.reduce((sum, p) => sum + (Number(p.total_cost) || 0), 0);
  const portfolioTotalSqft = dbProjects.reduce((sum, p) => sum + (Number(p.total_builtup_sqft) || 0), 0);
  const portfolioAvgRate = portfolioTotalSqft > 0 ? portfolioTotalValue / portfolioTotalSqft : 0;

  const hasActiveEstimate = totalCost > 0;
  const effectiveDirectCost = hasActiveEstimate ? directCivil : portfolioTotalValue / (1 + margin / 100);
  const effectiveBuiltup = hasActiveEstimate ? totalBuiltup : portfolioTotalSqft;

  const simTotal = effectiveDirectCost * (1 + simMargin / 100);
  const simProfit = simTotal - effectiveDirectCost;
  const simRate = effectiveBuiltup > 0 ? simTotal / effectiveBuiltup : 0;

  const projectBars = dbProjects.slice(0, 6).map((p, idx) => {
    const val = Number(p.total_cost) || 0;
    const maxVal = Math.max(...dbProjects.map((x) => Number(x.total_cost) || 0), 1);
    return {
      label: (p.title || `P${idx + 1}`).split(' ').slice(0, 2).join(' '),
      pct: val > 0 ? Math.max(20, Math.round((val / maxVal) * 100)) : 12,
      active: val > 0,
      highlight: val > 0 && val === maxVal,
      amount: formatCompactInr(val),
    };
  });
  const displayBars = hasActiveEstimate ? phaseBars : (projectBars.length > 0 ? projectBars : phaseBars);

  return (
    <div className="dashboard-page space-y-6 pt-2 pb-8">
      {/* Top Header + Compact Client Chip Row */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="dashboard-heading">
            <span className="dashboard-eyebrow">RMC GROUP · ESTIMATION WORKSPACE</span>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Business Overview
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Live portfolio metrics from PostgreSQL along with active estimate analytics.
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
            {clientName || 'Active Workspace'}
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-slate-200 text-slate-700 font-semibold">
            <MapPin className="w-3.5 h-3.5 text-emerald-700" />
            {siteLocation || 'Site not set'}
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

      {portfolioLoadError && (
        <div role="alert" className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Live portfolio data is unavailable. The figures below may be incomplete. {portfolioLoadError}</span>
        </div>
      )}

      {/* Row 1: 4-Card Business KPI Strip (Live from PostgreSQL) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div
          onClick={() => setActiveTab && setActiveTab('projects')}
          className="dashboard-kpi dashboard-kpi-primary p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-700 text-white shadow-md cursor-pointer transition-transform hover:-translate-y-0.5 flex flex-col justify-between min-h-[124px] sm:min-h-[148px]"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] sm:text-xs font-semibold text-emerald-100 leading-tight">Total Estimation Value</span>
            <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-white text-emerald-900 flex items-center justify-center shrink-0">
              <ArrowUpRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </span>
          </div>
          <div className="text-xl sm:text-3xl font-black tracking-tight tabular-nums mt-2" title={`₹ ${Math.round(portfolioTotalValue).toLocaleString('en-IN')}`}>
            {formatCompactInr(portfolioTotalValue)}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mt-2 text-[10px] sm:text-[11px] text-emerald-100">
            <span className="px-1.5 py-0.5 rounded bg-white/15 font-bold tabular-nums">
              Avg ₹{Math.round(portfolioAvgRate).toLocaleString('en-IN')}/sq.ft
            </span>
            <span>Across {dbProjects.length} Projects</span>
          </div>
        </div>

        <div
          onClick={() => setActiveTab && setActiveTab('projects')}
          className="dashboard-kpi p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl bg-white border border-slate-200/90 shadow-sm cursor-pointer transition-transform hover:-translate-y-0.5 flex flex-col justify-between min-h-[124px] sm:min-h-[148px]"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-600 leading-tight">Total Projects</span>
            <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full border border-slate-200 text-emerald-700 flex items-center justify-center shrink-0">
              <FolderGit2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </span>
          </div>
          <div className="text-xl sm:text-3xl font-black text-slate-900 tracking-tight tabular-nums mt-2">
            {dbProjects.length} <span className="text-xs sm:text-base font-bold text-slate-500">Projects</span>
          </div>
          <div className="text-[10px] sm:text-[11px] text-slate-500 mt-2">
            Total Area: <span className="font-bold text-slate-700 tabular-nums">{Math.round(portfolioTotalSqft).toLocaleString('en-IN')} Sq.ft</span>
          </div>
        </div>

        <div
          onClick={() => setActiveTab && setActiveTab('clients')}
          className="dashboard-kpi p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl bg-white border border-slate-200/90 shadow-sm cursor-pointer transition-transform hover:-translate-y-0.5 flex flex-col justify-between min-h-[124px] sm:min-h-[148px]"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-600 leading-tight">Total Clients</span>
            <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full border border-slate-200 text-emerald-700 flex items-center justify-center shrink-0">
              <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </span>
          </div>
          <div className="text-xl sm:text-3xl font-black text-slate-900 tracking-tight tabular-nums mt-2">
            {dbClients.length} <span className="text-xs sm:text-base font-bold text-slate-500">Clients</span>
          </div>
          <div className="text-[10px] sm:text-[11px] text-slate-500 mt-2">
            Active CRM Directory
          </div>
        </div>

        <div
          onClick={() => setActiveTab && setActiveTab('boq')}
          className="dashboard-kpi p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl bg-white border border-slate-200/90 shadow-sm cursor-pointer transition-transform hover:-translate-y-0.5 flex flex-col justify-between min-h-[124px] sm:min-h-[148px]"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-600 leading-tight">Active Workspace</span>
            <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
              <ArrowUpRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </span>
          </div>
          <div className="text-xl sm:text-3xl font-black text-emerald-700 tracking-tight tabular-nums mt-2" title={`₹ ${Math.round(totalCost).toLocaleString('en-IN')}`}>
            {formatCompactInr(totalCost > 0 ? animatedTotal : 0)}
          </div>
          <div className="text-[10px] sm:text-[11px] text-slate-500 mt-2">
            {totalBuiltup.toLocaleString('en-IN')} Sq.ft • {margin}% Margin
          </div>
        </div>
      </div>

      {/* Recent Projects Strip (Live from PostgreSQL) */}
      {dbProjects.length > 0 && (
        <div className="p-5 rounded-3xl bg-white border border-slate-200/90 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Recent Estimates (PostgreSQL)</h3>
            <button
              onClick={() => setActiveTab && setActiveTab('projects')}
              className="text-xs font-bold text-emerald-700 hover:underline"
            >
              View All Projects →
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {dbProjects.slice(0, 3).map((proj) => (
              <div
                key={proj.id}
                onClick={() => setActiveTab && setActiveTab('projects')}
                className="p-3.5 rounded-2xl bg-slate-50/80 hover:bg-emerald-50/50 border border-slate-200/80 hover:border-emerald-300 cursor-pointer transition-all flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 truncate">{proj.title}</div>
                  <div className="text-[11px] text-slate-500 truncate">{proj.client_name || 'Client'} • {Math.round(Number(proj.total_builtup_sqft) || 0)} Sq.ft</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-black text-emerald-700 tabular-nums">{formatCompactInr(Number(proj.total_cost) || 0)}</div>
                  <div className="text-[10px] text-slate-400 tabular-nums">₹{Math.round(Number(proj.rate_per_sqft) || 0)}/sq.ft</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Portfolio insights: cost profile, project status, and client concentration */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Phase / Project Analytics Pill Chart */}
        <div className="lg:col-span-5 p-5 rounded-3xl bg-white border border-slate-200/90 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-900">
              {hasActiveEstimate ? 'Phase Cost Analytics' : 'Project Value Comparison'}
            </h3>
            <span className="text-[11px] font-semibold text-slate-500">
              {hasActiveEstimate ? 'BOQ Split' : 'PostgreSQL Live'}
            </span>
          </div>
          <div className="flex items-end justify-between gap-2.5 h-36 px-2">
            {displayBars.map((bar) => (
              <div key={bar.label} className="flex-1 flex flex-col items-center gap-2 h-full justify-end min-w-0" title={bar.amount || ''}>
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
                <span className="text-[10px] font-semibold text-slate-500 truncate w-full text-center">{bar.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Real project status mix */}
        <div className="portfolio-insight lg:col-span-4 p-5 rounded-3xl bg-white border border-slate-200/90 shadow-sm flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Project Status
            </h3>
            <span className="text-[11px] font-semibold text-slate-500">
              Live portfolio
            </span>
          </div>
          <div className="status-chart-wrap">
            <div className="status-donut" role="img" aria-label={`${dbProjects.length} projects grouped by status`}>
              <svg viewBox="0 0 120 120" aria-hidden="true">
                <circle className="status-donut-track" cx="60" cy="60" r="44" />
                {statusCounts.reduce((segments, [label, count], index) => {
                  const circumference = 2 * Math.PI * 44;
                  const segmentLength = dbProjects.length ? (count / dbProjects.length) * circumference : 0;
                  const offset = segments.offset;
                  segments.nodes.push(
                    <circle
                      key={label}
                      className="status-donut-segment"
                      cx="60"
                      cy="60"
                      r="44"
                      stroke={statusColors[index % statusColors.length]}
                      strokeDasharray={`${segmentLength} ${circumference - segmentLength}`}
                      strokeDashoffset={-offset}
                    />
                  );
                  segments.offset += segmentLength;
                  return segments;
                }, { nodes: [], offset: 0 }).nodes}
              </svg>
              <div className="status-donut-total">
                <strong>{dbProjects.length}</strong>
                <span>projects</span>
              </div>
            </div>
            <div className="status-legend">
              {statusCounts.length ? statusCounts.slice(0, 4).map(([label, count], index) => (
                <div className="status-legend-row" key={label}>
                  <span className="status-legend-dot" style={{ backgroundColor: statusColors[index % statusColors.length] }} />
                  <span className="truncate">{label}</span>
                  <strong>{count}</strong>
                </div>
              )) : <p className="text-xs text-slate-500">Project status appears here when estimates are saved.</p>}
            </div>
          </div>
        </div>

        {/* Highest value client relationships */}
        <div className="portfolio-insight lg:col-span-3 p-5 rounded-3xl bg-white border border-slate-200/90 shadow-sm flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Top Clients</h3>
            <span className="text-[10px] font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full">
              By estimate value
            </span>
          </div>
          <div className="top-clients-list">
            {portfolioClients.length ? portfolioClients.map((client, index) => (
              <div className="top-client" key={client.id}>
                <div className="top-client-heading">
                  <span className="top-client-rank">0{index + 1}</span>
                  <span className="truncate font-semibold text-slate-800">{client.name}</span>
                  <strong>{formatCompactInr(client.portfolioValue)}</strong>
                </div>
                <div className="top-client-track"><span style={{ width: `${client.portfolioValue > 0 ? Math.max(4, (client.portfolioValue / maxClientValue) * 100) : 0}%` }} /></div>
                <span className="top-client-meta">{client.project_count || 0} linked {Number(client.project_count) === 1 ? 'project' : 'projects'}</span>
              </div>
            )) : <p className="text-xs text-slate-500">Client portfolio values appear after estimates are linked to clients.</p>}
          </div>
          <button
            onClick={() => setActiveTab && setActiveTab('clients')}
            className="w-full py-2 rounded-full bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold transition-colors"
          >
            Open Client Directory
          </button>
        </div>
      </div>

      {/* Actionable portfolio queue, current estimate snapshot, and margin scenario */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Project records that need follow-up */}
        <div className="portfolio-insight lg:col-span-5 p-5 rounded-3xl bg-white border border-slate-200/90 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Needs Attention</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">Projects missing key estimate details</p>
            </div>
            <span className="attention-count">
              {attentionProjectsAll.length}
            </span>
          </div>
          <div className="attention-list">
            {attentionProjects.length ? attentionProjects.map((project) => (
              <button className="attention-project" type="button" key={project.id} onClick={() => setActiveTab && setActiveTab('projects')}>
                <span className="attention-project-icon"><FolderGit2 className="w-4 h-4" /></span>
                <span className="attention-project-copy">
                  <strong className="truncate">{project.title}</strong>
                  <span>{project.issues.slice(0, 2).join(' · ')}</span>
                </span>
                <ArrowUpRight className="w-4 h-4 shrink-0 text-slate-400" />
              </button>
            )) : (
              <div className="attention-empty">
                <span className="attention-check"><Check className="w-4 h-4" /></span>
                <span>All saved projects have a client, site, area and estimate value.</span>
              </div>
            )}
          </div>
          <button type="button" onClick={() => setActiveTab && setActiveTab('projects')} className="text-xs font-bold text-teal-700 hover:text-teal-900 self-start">
            Review project portfolio <ArrowUpRight className="inline w-3.5 h-3.5 ml-1" />
          </button>
        </div>

        {/* Current estimate facts, not a guessed progress score */}
        <div className="portfolio-insight lg:col-span-3 p-5 rounded-3xl bg-white border border-slate-200/90 shadow-sm flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Active Estimate</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">Current workspace snapshot</p>
            </div>
            <span className={`estimate-state ${activeProject ? 'is-saved' : 'is-draft'}`}>
              <span /> {activeProject ? 'Saved' : 'Draft'}
            </span>
          </div>
          <div className="estimate-snapshot-value">
            <span>Estimated total</span>
            <strong>{formatCompactInr(totalCost)}</strong>
          </div>
          <div className="estimate-snapshot-grid">
            <div><span>Built-up area</span><strong>{Math.round(totalBuiltup).toLocaleString('en-IN')} sq.ft</strong></div>
            <div><span>Rate / sq.ft</span><strong>₹{Math.round(estimate?.costPerSqft || 0).toLocaleString('en-IN')}</strong></div>
            <div><span>Client</span><strong className="truncate">{clientName || 'Not linked'}</strong></div>
            <div><span>Project code</span><strong className="truncate">{activeProject?.project_code || data.builtup?.projectCode || 'Not assigned'}</strong></div>
          </div>
          <button type="button" onClick={() => setActiveTab && setActiveTab(activeProject ? 'projects' : 'inputs')} className="w-full py-2.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors">
            {activeProject ? 'Open saved project' : 'Continue estimate'}
          </button>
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
