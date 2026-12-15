import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, FolderGit2, ArrowUpRight } from 'lucide-react';
import { fetchProjects } from '../api/rmcApi';

export function WorkspaceSearch({ pages }) {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [projects, setProjects] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    fetchProjects().then((result) => {
      if (cancelled) return;
      if (!result?.success || !Array.isArray(result.data)) {
        setError('Project search is unavailable.');
        return;
      }
      setProjects(result.data);
      setError('');
    }).catch(() => {
      if (!cancelled) setError('Project search is unavailable.');
    });
    return () => { cancelled = true; };
  }, [open]);

  const term = query.trim().toLowerCase();
  const matchingPages = pages.filter((page) => page.label.toLowerCase().includes(term));
  const matchingProjects = term ? projects.filter((project) =>
    [project.title, project.project_code, project.client_name, project.site_address]
      .some((value) => String(value || '').toLowerCase().includes(term))).slice(0, 5) : [];

  function go(path) {
    setOpen(false);
    setQuery('');
    navigate(path);
  }

  return (
    <div className={'workspace-search' + (open ? ' is-open' : '')}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
      onKeyDown={(event) => { if (event.key === 'Escape') { setOpen(false); inputRef.current?.blur(); } }}>
      <button type="button" className="workspace-search-trigger" aria-label="Search workspace" onClick={() => inputRef.current?.focus()}>
        <Search size={17} aria-hidden="true" />
      </button>
      <input ref={inputRef} className="workspace-search-input" type="search" aria-label="Search workspace" placeholder="Search projects or pages…"
        value={query} onFocus={() => setOpen(true)} onChange={(event) => { setQuery(event.target.value); setOpen(true); }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            if (matchingProjects.length) go('/projects/' + encodeURIComponent(matchingProjects[0].id));
            else if (matchingPages.length) go(matchingPages[0].path);
          }
        }} />
      {open && (
        <div className="workspace-search-results" aria-label="Search results">
          {matchingPages.length > 0 && <div className="search-group-label">Pages</div>}
          {matchingPages.map(({ path, label, icon: Icon }) => (
            <button type="button" key={path} onClick={() => go(path)}><Icon size={16} />{label}<ArrowUpRight size={14} /></button>
          ))}
          {matchingProjects.length > 0 && <div className="search-group-label">Projects</div>}
          {matchingProjects.map((project) => (
            <button type="button" key={project.id} onClick={() => go('/projects/' + encodeURIComponent(project.id))}>
              <FolderGit2 size={16} /><span>{project.title || 'Untitled project'}<small>{project.client_name || 'Unassigned client'}</small></span><ArrowUpRight size={14} />
            </button>
          ))}
          {error && <p className="search-note" role="status">{error}</p>}
          {!matchingPages.length && !matchingProjects.length && !error && <p className="search-note">No matches found.</p>}
        </div>
      )}
    </div>
  );
}
