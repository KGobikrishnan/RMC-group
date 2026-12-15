import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowUpRight, Boxes, CheckCircle2, ClipboardList, FolderGit2, Layers3, Ruler, Users, Wallet } from 'lucide-react';
import { fetchClients, fetchProjects } from '../api/rmcApi';
import { MATERIAL_METRICS, summarizePortfolio } from '../utils/dashboardMetrics';

const number = (value) => (Number(value) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const money = (value) => `₹ ${number(Math.round(Number(value) || 0))}`;
const projectUrl = (id) => `/projects/${encodeURIComponent(id)}`;
const panel = 'rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5';

export function ProjectMainDashboard() {
  const [projects, setProjects] = useState([]);
  const [clients, setClients] = useState([]);
  const [clientsLoading, setClientsLoading] = useState(true);
  const [clientsError, setClientsError] = useState('');
  const [clientsAttempt, setClientsAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let mounted = true;
    fetchProjects().then((response) => {
      if (!response?.success || !Array.isArray(response.data)) throw new Error('Invalid portfolio response.');
      if (mounted) { setProjects(response.data); setError(''); }
    }).catch((err) => {
      if (mounted) setError(err.message || 'Portfolio could not be loaded.');
    }).finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [attempt]);

  useEffect(() => {
    let mounted = true;
    fetchClients().then((response) => {
      if (!response?.success || !Array.isArray(response.data)) throw new Error('Invalid client response.');
      if (mounted) { setClients(response.data); setClientsError(''); }
    }).catch((err) => {
      if (mounted) setClientsError(err.message || 'Clients could not be loaded.');
    }).finally(() => { if (mounted) setClientsLoading(false); });
    return () => { mounted = false; };
  }, [clientsAttempt]);

  const summary = useMemo(() => summarizePortfolio(projects), [projects]);
  const recent = useMemo(() => [...projects].sort((a, b) =>
    (Date.parse(b.updated_at) || 0) - (Date.parse(a.updated_at) || 0)).slice(0, 5), [projects]);
  const needsReview = summary.readiness.filter(({ issues }) => issues.length);
  const readyCount = projects.length - needsReview.length;
  const maxCost = Math.max(...summary.sections.map(([, cost]) => cost), 1);
  const unavailable = loading || Boolean(error);

  return (
    <div className="dashboard-page space-y-5 pb-8 pt-2">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="dashboard-heading">
          <span className="dashboard-eyebrow">RMC GROUP · ESTIMATION WORKSPACE</span>
          <h1 className="text-2xl font-black tracking-tight text-slate-900">Business Overview</h1>
          <p className="mt-1 text-xs text-slate-500">Saved project estimates across your portfolio.</p>
        </div>
        <Link to="/projects" className="inline-flex items-center gap-2 rounded-full bg-emerald-800 px-4 py-2 text-xs font-bold text-white">
          Open projects <ArrowUpRight size={15} />
        </Link>
      </header>

      {error && <div role="alert" className="flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
        <AlertTriangle size={18} /> <span>Portfolio unavailable. {error}</span>
        <button type="button" className="font-bold underline" onClick={() => { setLoading(true); setAttempt((n) => n + 1); }}>Retry</button>
      </div>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Total Estimation Value', value: money(summary.totalValue), note: 'Saved estimates including margin', icon: Wallet, unavailable },
          { label: 'Total Projects', value: number(projects.length), note: 'Saved projects', icon: FolderGit2, unavailable },
          { label: 'Total Clients', value: number(clients.length), note: clientsError ? 'Client data unavailable' : 'Client directory', icon: Users, unavailable: clientsLoading || Boolean(clientsError) },
          { label: 'Total Built-Up Area', value: `${number(summary.totalArea)} sq.ft`, note: 'Across saved projects', icon: Ruler, unavailable },
        ].map(({ label, value, note, icon: Icon, unavailable: cardUnavailable }, index) => (
          <section key={label} className={`dashboard-kpi rounded-2xl border p-5 shadow-sm ${index === 0 ? 'dashboard-kpi-primary border-emerald-900 bg-emerald-900 text-white' : 'border-slate-200 bg-white text-slate-900'}`}>
            <div className="flex items-center justify-between gap-2"><h2 className="text-sm font-bold">{label}</h2><Icon size={20} /></div>
            <strong className="mt-3 block text-3xl font-black tabular-nums">{cardUnavailable ? '—' : value}</strong>
            <p className={`mt-1 text-xs ${index === 0 ? 'text-emerald-100' : 'text-slate-500'}`}>{note}</p>
          </section>
        ))}
      </div>

      {clientsError && <div role="alert" className="flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
        <AlertTriangle size={18} /> <span>Client data unavailable. {clientsError}</span>
        <button type="button" className="font-bold underline" onClick={() => { setClientsLoading(true); setClientsAttempt((n) => n + 1); }}>Retry clients</button>
      </div>}

      <div className="grid gap-4 xl:grid-cols-2">
        <section className={panel}>
          <div className="flex items-center gap-2 text-slate-900"><Boxes size={19} /><h2 className="font-bold">Material Requirements</h2></div>
          <p className="mb-4 mt-1 text-xs text-slate-500">Saved BOM quantities across the portfolio.</p>
          {unavailable ? <p className="text-sm text-slate-500">Data unavailable.</p> : <>
            {summary.covered < projects.length && <p className="mb-3 text-xs text-amber-700">Includes {summary.covered} of {projects.length} projects with material totals.</p>}
            {summary.covered ? <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {MATERIAL_METRICS.map(([key, label, unit]) => <div key={key} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                <span className="block text-xs text-slate-500">{label}</span>
                <strong className="mt-1 block text-lg text-slate-900">{number(summary.materials[key])} <small className="text-xs font-medium">{unit}</small></strong>
              </div>)}
            </div> : <p className="text-sm text-slate-500">No saved material calculations yet.</p>}
          </>}
        </section>

        <section className={panel}>
          <div className="flex items-center gap-2 text-slate-900"><Layers3 size={19} /><h2 className="font-bold">Construction Cost Breakdown</h2></div>
          <p className="mb-4 mt-1 text-xs text-slate-500">Itemized BOQ section costs before margin.</p>
          {unavailable ? <p className="text-sm text-slate-500">Data unavailable.</p> : <>
            {summary.sectionCovered < projects.length && <p className="mb-3 text-xs text-amber-700">Includes {summary.sectionCovered} of {projects.length} projects with BOQ sections.</p>}
            {summary.sections.length ? <div className="space-y-3">
              {summary.sections.map(([label, cost]) => <div key={label}>
                <div className="mb-1 flex justify-between gap-3 text-xs"><span className="text-slate-600">{label}</span><strong className="shrink-0 text-slate-800">{money(cost)}</strong></div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-purple-600" style={{ width: `${cost / maxCost * 100}%` }} /></div>
              </div>)}
            </div> : <p className="text-sm text-slate-500">No saved BOQ breakdowns yet.</p>}
          </>}
        </section>

        <section className={panel}>
          <div className="flex items-center gap-2 text-slate-900"><FolderGit2 size={19} /><h2 className="font-bold">Recent Projects</h2></div>
          <p className="mb-3 mt-1 text-xs text-slate-500">Most recently updated estimates.</p>
          {unavailable ? <p className="text-sm text-slate-500">Data unavailable.</p> : recent.length ? <div className="divide-y divide-slate-100">
            {recent.map((project) => <Link key={project.id} to={projectUrl(project.id)} className="flex items-center justify-between gap-3 py-3">
              <span className="min-w-0"><strong className="block truncate text-sm text-slate-800">{project.title || 'Untitled project'}</strong>
                <small className="text-slate-500">{project.client_name || 'Unassigned client'} · {project.updated_at ? new Date(project.updated_at).toLocaleDateString('en-IN') : 'Date unavailable'}</small></span>
              <span className="flex shrink-0 items-center gap-1 text-xs font-bold text-purple-800">{money(project.total_cost)} <ArrowUpRight size={14} /></span>
            </Link>)}
          </div> : <p className="text-sm text-slate-500">No saved projects yet.</p>}
        </section>

        <section className={panel}>
          <div className="flex items-center gap-2 text-slate-900"><ClipboardList size={19} /><h2 className="font-bold">Estimate Readiness</h2></div>
          <p className="mb-3 mt-1 text-xs text-slate-500">Checks basic project details and incomplete quantity warnings.</p>
          {unavailable ? <p className="text-sm text-slate-500">Data unavailable.</p> : projects.length ? <>
            <div className="mb-3 flex gap-3 text-xs font-bold">
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-800">{readyCount} basic checks passed</span>
              <span className="rounded-full bg-amber-50 px-3 py-1 text-amber-800">{needsReview.length} need review</span>
            </div>
            {needsReview.length ? <div className="divide-y divide-slate-100">
              {needsReview.slice(0, 5).map(({ project, issues }) => <Link key={project.id} to={projectUrl(project.id)} className="flex items-center justify-between gap-2 py-2">
                <span><strong className="block text-sm text-slate-800">{project.title || 'Untitled project'}</strong><small className="text-slate-500">{issues.join(' · ')}</small></span>
                <ArrowUpRight size={15} className="shrink-0 text-slate-500" />
              </Link>)}
              {needsReview.length > 5 && <Link to="/projects" className="text-xs font-bold text-purple-700">View all projects</Link>}
            </div> : <p className="flex items-center gap-2 text-sm text-emerald-700"><CheckCircle2 size={16} /> All saved projects pass these checks.</p>}
          </> : <p className="text-sm text-slate-500">No saved projects to check.</p>}
        </section>
      </div>
    </div>
  );
}
