import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Building2, Mail, MapPin, Phone, Users } from 'lucide-react';
import { fetchClientById } from '../api/rmcApi';

const currency = (value) => `₹ ${(Number(value) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const phoneLink = (value) => 'tel:' + String(value).replace(/[^+\d]/g, '');

export function ClientDetailPage() {
  const { clientId } = useParams();
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchClientById(clientId).then((response) => {
      if (!response?.success || !response.data) throw new Error('Client details could not be loaded.');
      if (!cancelled) setResult({ id: clientId, attempt, client: response.data });
    }).catch((error) => {
      if (!cancelled) setResult({ id: clientId, attempt, error: error.message || 'Client details could not be loaded.' });
    });
    return () => { cancelled = true; };
  }, [clientId, attempt]);

  const current = result?.id === clientId && result.attempt === attempt ? result : null;
  const client = current?.client;
  const projects = client?.projects || [];

  return (
    <div className="directory-page space-y-6 text-left">
      <Link to="/clients" className="inline-flex items-center gap-2 text-sm font-bold text-purple-700 dark:text-purple-300">
        <ArrowLeft size={16} /> Back to clients
      </Link>
      {!current ? (
        <div role="status" className="rounded-2xl bg-white dark:bg-slate-900 p-6 text-sm">Loading client details…</div>
      ) : current.error ? (
        <div role="alert" className="rounded-2xl bg-white dark:bg-slate-900 p-6 space-y-3">
          <p>{current.error}</p>
          <button type="button" onClick={() => setAttempt((n) => n + 1)} className="font-bold text-purple-700 dark:text-purple-300">Try again</button>
        </div>
      ) : (
        <>
          <section className="directory-hero p-6 rounded-3xl border border-purple-200 bg-white dark:bg-slate-900">
            <div className="flex flex-wrap items-center gap-4">
              <span className="grid place-items-center w-14 h-14 rounded-2xl bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-200"><Users size={25} /></span>
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-widest text-purple-700 dark:text-purple-300">Client profile</p>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight">{client.name}</h1>
                <p className="text-sm text-slate-600 dark:text-slate-300">{[client.company, client.role].filter(Boolean).join(' · ') || 'Client / Owner'}</p>
              </div>
              <span className="ml-auto rounded-full bg-purple-100 px-3 py-1 text-xs font-bold text-purple-800 dark:bg-purple-950 dark:text-purple-200">{client.status || 'Active'}</span>
            </div>
          </section>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="page-metric-card"><span className="page-metric-label">Linked projects</span><strong>{projects.length}</strong></div>
            <div className="page-metric-card"><span className="page-metric-label">Total portfolio value</span><strong>{currency(client.total_portfolio_value)}</strong></div>
          </div>
          <section className="rounded-3xl border border-purple-200 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
            <h2 className="text-lg font-bold">Contact details</h2>
            <div className="grid gap-4 sm:grid-cols-2 text-sm">
              <div className="flex items-start gap-3"><Phone size={17} className="shrink-0 text-purple-600" /><div><p className="text-xs text-slate-500">Phone</p>{client.phone ? <a href={phoneLink(client.phone)} className="font-semibold">{client.phone}</a> : 'Not provided'}{client.alt_phone && <div><a href={phoneLink(client.alt_phone)}>{client.alt_phone}</a></div>}</div></div>
              <div className="flex items-start gap-3"><Mail size={17} className="shrink-0 text-purple-600" /><div><p className="text-xs text-slate-500">Email</p>{client.email ? <a href={'mailto:' + client.email} className="font-semibold break-all">{client.email}</a> : 'Not provided'}</div></div>
              <div className="flex items-start gap-3"><MapPin size={17} className="shrink-0 text-purple-600" /><div><p className="text-xs text-slate-500">Location and address</p><p className="font-semibold">{[client.location, client.city, client.address].filter(Boolean).join(', ') || 'Not provided'}</p></div></div>
            </div>
          </section>
          <section className="rounded-3xl border border-purple-200 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
            <h2 className="text-lg font-bold">Linked projects</h2>
            {projects.length ? projects.map((project) => (
              <Link key={project.id} to={'/projects/' + encodeURIComponent(project.id)}
                className="flex flex-wrap items-center gap-3 rounded-2xl border border-purple-200 dark:border-purple-900 p-4 hover:bg-purple-50 dark:hover:bg-purple-950">
                <Building2 size={20} className="text-purple-700 dark:text-purple-300" />
                <div className="min-w-0 flex-1"><strong className="block">{project.title || 'Untitled project'}</strong><span className="text-xs text-slate-500">{[project.project_code, project.status, project.site_address].filter(Boolean).join(' · ')}</span></div>
                <strong className="text-sm text-purple-700 dark:text-purple-300">{currency(project.total_cost)}</strong>
                <ArrowUpRight size={16} />
              </Link>
            )) : <p className="text-sm text-slate-500">No projects linked to this client yet.</p>}
          </section>
        </>
      )}
    </div>
  );
}
