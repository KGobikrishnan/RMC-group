import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Building2, FileText, Layers3 } from 'lucide-react';

const money = (value) => `₹ ${Math.round(Number(value) || 0).toLocaleString('en-IN')}`;

export function PortfolioShowcase({ projects = [] }) {
  const [selectedId, setSelectedId] = useState(null);
  const visible = projects.slice(0, 5);
  const selected = visible.find((project) => project.id === selectedId) || visible[0];
  const total = projects.reduce((sum, project) => sum + (Number(project.total_cost) || 0), 0);
  const share = selected && total > 0 ? Math.min(100, Math.max(0, (Number(selected.total_cost) || 0) / total * 100)) : 0;
  return (
    <section className="portfolio-showcase" aria-label="Project portfolio highlights">
      <div className="showcase-heading">
        <div><span className="showcase-eyebrow">Portfolio workspace</span><h2>Project highlights</h2></div>
        <Link to="/projects" className="showcase-all">All projects <ArrowUpRight size={15} /></Link>
      </div>
      {selected ? (
        <div className="showcase-layout">
          <div className="showcase-list" aria-label="Select a project">
            {visible.map((project) => (
              <button type="button" key={project.id} onClick={() => setSelectedId(project.id)}
                aria-pressed={selected.id === project.id} className="showcase-project">
                <span className="showcase-project-icon"><Building2 size={17} /></span>
                <span className="showcase-project-copy"><strong>{project.title || 'Untitled project'}</strong>
                  <small>{project.client_name || 'Unassigned client'}</small></span>
                <span className="showcase-project-arrow"><ArrowUpRight size={15} /></span>
              </button>
            ))}
          </div>
          <div className="showcase-feature">
            <div className="showcase-feature-top">
              <span className="showcase-status"><i /> {selected.status || 'Unspecified'}</span>
              <span className="showcase-code">{selected.project_code || 'Project estimate'}</span>
            </div>
            <h3>{selected.title || 'Untitled project'}</h3>
            <p>{selected.site_address || 'Site location not set'}</p>
            <div className="showcase-stats">
              <div><span>Estimate value</span><strong>{money(selected.total_cost)}</strong></div>
              <div><span>Built-up area</span><strong>{Math.round(Number(selected.total_builtup_sqft) || 0).toLocaleString('en-IN')} Sq.ft</strong></div>
              <div><span>Rate / Sq.ft</span><strong>{money(selected.rate_per_sqft)}</strong></div>
            </div>
            <div className="showcase-share">
              <div><span>Share of portfolio value</span><strong>{share.toFixed(1)}%</strong></div>
              <div className="showcase-track"><span style={{ width: `${share}%` }} /></div>
            </div>
            <div className="showcase-actions">
              <Link to={`/projects/${encodeURIComponent(selected.id)}`}><Building2 size={15} /> View project</Link>
              <Link to={`/projects/${encodeURIComponent(selected.id)}/boq`}><FileText size={15} /> BOQ</Link>
            </div>
          </div>
        </div>
      ) : (
        <div className="showcase-empty"><Layers3 size={22} /><span>Saved projects will appear here.</span><Link to="/projects">Go to projects <ArrowUpRight size={14} /></Link></div>
      )}
    </section>
  );
}

export function MetricBars({ values, label }) {
  const numbers = values.slice(0, 12).map((value) => Math.max(0, Number(value) || 0));
  const max = Math.max(...numbers, 1);
  if (!numbers.some(Boolean)) return <div className="metric-bars-empty" aria-hidden="true" />;
  return (
    <div className="metric-bars" role="img" aria-label={label}>
      {numbers.map((value, index) => <span key={index} style={{ height: `${Math.max(7, value / max * 100)}%` }} />)}
    </div>
  );
}
