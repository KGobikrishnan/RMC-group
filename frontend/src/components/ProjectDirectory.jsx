import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { groupBoqBySection } from '../utils/boqSections';
import { 
  FolderGit2, 
  Search, 
  Plus, 
  MapPin, 
  FileText, 
  ArrowUpRight, 
  Eye, 
  Edit3,
  Trash2,
  Loader2,
  Check,
  X
} from 'lucide-react';
import { fetchProjects, fetchClients, fetchProjectById, saveProjectToBackend, deleteProjectFromBackend } from '../api/rmcApi';
import { DEFAULT_RATES } from '../data/initialData';
import { BLANK_PROJECT_DATA } from '../data/blankProjectData';
import { calculateCivilEstimateComplete } from '../utils/calculator';
import { ProjectDetailView } from './ProjectDetailView';
import { 
  TotalAreaModule, 
  FootingModule, 
  PlinthBeamModule, 
  BasementModule,
  BrickworkModule,
  PlasteringModule,
  SillLintelModule,
  TilesModule,
  JoineryModule,
  RoofSlabModule,
  PaintingModule,
  StaircaseModule,
  OthersModule,
  AdditionalWorksModule
} from './StepperForms';

export function ProjectDirectoryPage({ setActiveTab, onSelectProject, appRates, materialsCatalog = [] }) {
  const [projects, setProjects] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [showAddModal, setShowAddModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState(null);
  const [operationError, setOperationError] = useState('');

  // Selected project for comprehensive single-page details view
  const [viewingProject, setViewingProject] = useState(null);

  // New Project State with integrated complete 15-module estimate inputs (Defaults to clean Blank template)
  const [newProject, setNewProject] = useState({
    title: '',
    clientId: '',
    clientName: '',
    projectCode: '',
    projectType: 'Residential Villa (Framed RCC)',
    siteAddress: '',
    status: 'In Estimation',
    stage: 'Quotation Ready',
    completionDate: '',
    estimateData: JSON.parse(JSON.stringify(BLANK_PROJECT_DATA))
  });

  const handleResetToBlank = () => {
    setNewProject(prev => ({
      ...prev,
      estimateData: JSON.parse(JSON.stringify(BLANK_PROJECT_DATA))
    }));
  };

  // Rates for this modal calculation
  const rates = appRates || DEFAULT_RATES;

  // Real-time calculation engine within the modal
  const liveEstimate = useMemo(() => {
    return calculateCivilEstimateComplete(newProject.estimateData, rates, materialsCatalog);
  }, [newProject.estimateData, rates, materialsCatalog]);

  const [boqModalProject, setBoqModalProject] = useState(null);
  const [boqLoading, setBoqLoading] = useState(false);

  const handleOpenBoqModal = async (proj, e) => {
    if (e) e.stopPropagation();
    setOperationError('');
    setBoqLoading(true);
    try {
      const res = await fetchProjectById(proj.id);
      if (res?.success && res.data) {
        const fullProj = res.data;
        const estData = typeof fullProj.estimate_data === 'string'
          ? JSON.parse(fullProj.estimate_data)
          : (fullProj.estimate_data || {});
        const schedRates = typeof fullProj.schedule_rates === 'string'
          ? JSON.parse(fullProj.schedule_rates)
          : (fullProj.schedule_rates || {});
        const mergedRates = { ...DEFAULT_RATES, ...schedRates };
        const calc = calculateCivilEstimateComplete(estData, mergedRates, materialsCatalog);
        setBoqModalProject({
          project: fullProj,
          rates: mergedRates,
          calc,
        });
      } else throw new Error('Could not load the full project estimate for the BOQ.');
    } catch (err) {
      setOperationError(err.message || 'Could not load this project BOQ.');
      console.error('Error loading BOQ for project:', err);
    } finally {
      setBoqLoading(false);
    }
  };

  // Load real projects & clients from PostgreSQL database RMC
  const loadData = async () => {
    try {
      setLoading(true);
      const [resProjects, resClients] = await Promise.all([
        fetchProjects(),
        fetchClients()
      ]);
      if (resProjects.success) {
        setProjects(resProjects.data || []);
      }
      if (resClients.success) {
        setClients(resClients.data || []);
      }
    } catch (err) {
      setOperationError(err.message || 'Could not load project and client data.');
      console.error('Error fetching data from PostgreSQL:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([fetchProjects(), fetchClients()])
      .then(([resProjects, resClients]) => {
        if (!active) return;
        if (resProjects?.success) setProjects(resProjects.data || []);
        if (resClients?.success) setClients(resClients.data || []);
      })
      .catch((err) => {
        if (active) setOperationError(err.message || 'Could not load projects and clients.');
        console.error('Error fetching data from PostgreSQL:', err);
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const handleClientSelectChange = (clientId) => {
    const selected = clients.find(c => c.id === clientId);
    if (selected) {
      setNewProject(prev => {
        const updatedEstimate = {
          ...prev.estimateData,
          builtup: {
            ...prev.estimateData.builtup,
            clientName: selected.name,
            siteLocation: selected.location || selected.address || ''
          }
        };
        return {
          ...prev,
          clientId: selected.id,
          clientName: selected.name,
          siteAddress: selected.location || selected.address || prev.siteAddress,
          title: prev.title || `${selected.name} Residence`,
          estimateData: updatedEstimate
        };
      });
    } else {
      setNewProject(prev => ({ ...prev, clientId: '', clientName: '' }));
    }
  };

  // Updaters for the 15 modules inside the modal
  const updateBuiltup = (newBuiltup) => {
    setNewProject(prev => ({
      ...prev,
      estimateData: { ...prev.estimateData, builtup: newBuiltup }
    }));
  };

  const updateMaterialSelection = (key, val) => {
    setNewProject((prev) => ({
      ...prev,
      estimateData: {
        ...prev.estimateData,
        materialSelections: {
          ...(prev.estimateData.materialSelections || {}),
          [key]: val,
        },
      },
    }));
  };

  const updateFootings = (newFootings) => {
    setNewProject(prev => ({
      ...prev,
      estimateData: { ...prev.estimateData, footings: newFootings }
    }));
  };

  const updatePlinthBeams = (newPlinthBeams) => {
    setNewProject(prev => ({
      ...prev,
      estimateData: { 
        ...prev.estimateData, 
        plinthBeams: newPlinthBeams,
        plinthBeam: newPlinthBeams[0] || prev.estimateData.plinthBeam
      }
    }));
  };

  const updateBasement = (newBasement) => {
    setNewProject(prev => ({
      ...prev,
      estimateData: { ...prev.estimateData, basement: newBasement }
    }));
  };

  const updateBrickwork = (newBrickwork) => {
    setNewProject(prev => ({
      ...prev,
      estimateData: { ...prev.estimateData, brickwork: newBrickwork }
    }));
  };

  const updatePlastering = (newPlastering) => {
    setNewProject(prev => ({
      ...prev,
      estimateData: { ...prev.estimateData, plastering: newPlastering }
    }));
  };

  const updateSillLintel = (newSillLintel) => {
    setNewProject(prev => ({
      ...prev,
      estimateData: { 
        ...prev.estimateData, 
        sillLintel: newSillLintel, 
        sillAndLintel: newSillLintel 
      }
    }));
  };

  const updateTiles = (newTiles) => {
    setNewProject(prev => ({
      ...prev,
      estimateData: { ...prev.estimateData, tiles: newTiles }
    }));
  };

  const updateJoinery = (newJoinery) => {
    setNewProject(prev => ({
      ...prev,
      estimateData: { ...prev.estimateData, joinery: newJoinery }
    }));
  };

  const updateRoofSlab = (newRoofSlab) => {
    setNewProject(prev => ({
      ...prev,
      estimateData: { ...prev.estimateData, roofSlab: newRoofSlab }
    }));
  };

  const updatePainting = (newPainting) => {
    setNewProject(prev => ({
      ...prev,
      estimateData: { ...prev.estimateData, painting: newPainting }
    }));
  };

  const updateStaircase = (newStaircase) => {
    setNewProject(prev => ({
      ...prev,
      estimateData: { ...prev.estimateData, staircase: newStaircase }
    }));
  };

  const updateOthers = (newOthers) => {
    setNewProject(prev => ({
      ...prev,
      estimateData: { ...prev.estimateData, others: newOthers }
    }));
  };

  const updateAdditionalWorks = (newAdditionalWorks) => {
    setNewProject(prev => ({
      ...prev,
      estimateData: { ...prev.estimateData, additionalWorks: newAdditionalWorks }
    }));
  };

  const filteredProjects = projects.filter(p => {
    const title = p.title || '';
    const client = p.client_name || '';
    const site = p.site_address || '';
    const code = p.project_code || '';
    const pType = p.project_type || '';

    const matchesSearch = title.toLowerCase().includes(search.toLowerCase()) ||
      client.toLowerCase().includes(search.toLowerCase()) ||
      site.toLowerCase().includes(search.toLowerCase()) ||
      code.toLowerCase().includes(search.toLowerCase());
    const matchesType = typeFilter === 'ALL' || pType.toLowerCase().includes(typeFilter.toLowerCase());
    return matchesSearch && matchesType;
  });
  const portfolioEstimateValue = projects.reduce((sum, project) => sum + (Number(project.total_cost) || 0), 0);
  const portfolioBuiltupArea = projects.reduce((sum, project) => sum + (Number(project.total_builtup_sqft) || 0), 0);
  const averagePortfolioRate = portfolioBuiltupArea > 0 ? portfolioEstimateValue / portfolioBuiltupArea : 0;
  const maxProjectValue = Math.max(...projects.map((project) => Number(project.total_cost) || 0), 1);

  // Handle open project in edit mode inside the full 15-module modal
  const handleEditProject = async (proj, e) => {
    if (e) e.stopPropagation();
    setOperationError('');
    try {
      const res = await fetchProjectById(proj.id);
      const fullProj = res?.success && res.data ? res.data : null;
      if (!fullProj) throw new Error('Could not load the full project estimate for editing.');

      const loadedEstimateData = fullProj.estimate_data 
        ? (typeof fullProj.estimate_data === 'string' ? JSON.parse(fullProj.estimate_data) : fullProj.estimate_data)
        : null;
      if (!loadedEstimateData || typeof loadedEstimateData !== 'object') throw new Error('This project has no valid saved estimate to edit.');

      setEditingProjectId(fullProj.id);
      setNewProject({
        id: fullProj.id,
        title: fullProj.title || '',
        clientId: fullProj.client_id || '',
        clientName: fullProj.client_name || '',
        projectCode: fullProj.project_code || '',
        projectType: fullProj.project_type || 'Residential Villa (Framed RCC)',
        siteAddress: fullProj.site_address || '',
        status: fullProj.status || 'In Estimation',
        stage: fullProj.stage || 'Quotation Ready',
        completionDate: fullProj.completion_date || '',
        estimateData: loadedEstimateData
      });
      setShowAddModal(true);
    } catch (err) {
      setOperationError(err.message || 'Could not load this project for editing.');
      console.error('Error loading project for edit:', err);
    }
  };

  const handleOpenNewProject = () => {
    setEditingProjectId(null);
    setNewProject({
      title: '',
      clientId: '',
      clientName: '',
      projectCode: '',
      projectType: 'Residential Villa (Framed RCC)',
      siteAddress: '',
      status: 'In Estimation',
      stage: 'Quotation Ready',
      completionDate: '',
      estimateData: JSON.parse(JSON.stringify(BLANK_PROJECT_DATA))
    });
    setShowAddModal(true);
  };

  const handleAddProject = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setOperationError('');
    if (!newProject.title) {
      alert('Please enter a Project Title');
      return;
    }
    try {
      setIsSubmitting(true);
      const generatedCode = newProject.projectCode || `RMC/${new Date().getFullYear()}/PRJ-${Date.now().toString().slice(-4)}`;
      
      const syncedEstimateData = {
        ...newProject.estimateData,
        builtup: {
          ...newProject.estimateData.builtup,
          clientName: newProject.clientName || '',
          siteLocation: newProject.siteAddress || ''
        }
      };

      const payload = {
        id: editingProjectId || undefined,
        title: newProject.title,
        clientId: newProject.clientId || null,
        projectCode: generatedCode,
        projectType: newProject.projectType,
        siteAddress: newProject.siteAddress,
        status: newProject.status,
        stage: newProject.stage,
        completionDate: newProject.completionDate,
        estimateData: syncedEstimateData,
        scheduleRates: rates
      };

      const isEditing = Boolean(editingProjectId);
      const res = await saveProjectToBackend(payload);
      if (res?.success && res.data) {
        await loadData();
        setShowAddModal(false);
        setEditingProjectId(null);
        
        // Pass to active calculation engine; only jump to quotation for newly created projects
        if (onSelectProject) {
          onSelectProject({
            id: res.data?.id,
            projectCode: generatedCode,
            projectType: newProject.projectType,
            clientId: newProject.clientId,
            clientName: newProject.clientName,
            siteLocation: newProject.siteAddress,
            title: newProject.title,
            scheduleRates: rates,
            estimateData: syncedEstimateData
          });
        }
        if (!isEditing && setActiveTab) {
          setActiveTab('quotation');
        }

        setNewProject({
          title: '',
          clientId: '',
          clientName: '',
          projectCode: '',
          projectType: 'Residential Villa (Framed RCC)',
          siteAddress: '',
          status: 'In Estimation',
          stage: 'Quotation Ready',
          completionDate: '',
          estimateData: JSON.parse(JSON.stringify(BLANK_PROJECT_DATA))
        });
      } else throw new Error('The server did not confirm the project save.');
    } catch (err) {
      setOperationError(err.message || 'Could not save the project.');
      console.error('Failed to save project:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteProject = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm('Delete this project from database?')) return;
    setOperationError('');
    try {
      const res = await deleteProjectFromBackend(id);
      if (res.success) {
        setProjects(projects.filter(p => p.id !== id));
      } else throw new Error('The server did not confirm the project deletion.');
    } catch (err) {
      setOperationError(err.message || 'Could not delete the project.');
      console.error('Failed to delete project:', err);
    }
  };

  // Handle open project details in single clean page view
  const handleViewProjectDetails = async (proj) => {
    setOperationError('');
    try {
      // Fetch full project payload with estimate_data & schedule_rates from DB
      const res = await fetchProjectById(proj.id);
      if (!res?.success || !res.data) throw new Error('Could not load complete project details.');
      setViewingProject(res.data);
    } catch (err) {
      setOperationError(err.message || 'Could not load project details.');
      console.error('Error fetching project full details:', err);
    }
  };

  const handleSelectProjectForQuotation = async (project) => {
    setOperationError('');
    try {
      const result = await fetchProjectById(project.id);
      const fullProject = result?.success && result.data ? result.data : null;
      if (!fullProject) throw new Error('Could not load the full estimate for the quotation.');
      const rawEstimate = fullProject.estimate_data || fullProject.estimateData;
      const estimateData = typeof rawEstimate === 'string' ? JSON.parse(rawEstimate) : rawEstimate;
      if (!estimateData || typeof estimateData !== 'object') throw new Error('This project has no valid saved estimate for a quotation.');
      onSelectProject?.({
        id: fullProject.id,
        title: fullProject.title,
        projectCode: fullProject.project_code,
        projectType: fullProject.project_type,
        clientId: fullProject.client_id,
        clientName: fullProject.client_name,
        siteLocation: fullProject.site_address,
        scheduleRates: fullProject.schedule_rates || fullProject.scheduleRates,
        estimateData
      });
      setActiveTab?.('quotation');
    } catch (err) {
      setOperationError(err.message || 'Could not load this estimate for a quotation.');
      console.error('Could not load project for quotation:', err);
    }
  };

  // If a project is selected for single page detailed viewing, render ProjectDetailView
  if (viewingProject) {
    return (
      <ProjectDetailView
        project={viewingProject}
        materialsCatalog={materialsCatalog}
        onProjectUpdated={loadData}
        onBack={() => setViewingProject(null)}
        onEditProject={(p) => {
          setViewingProject(null);
          handleEditProject(p);
        }}
        onOpenQuotation={(p) => {
          if (onSelectProject) {
            onSelectProject({
              id: p.id,
              clientId: p.client_id,
              clientName: p.client_name,
              siteLocation: p.site_address,
              title: p.title,
              estimateData: p.estimate_data || p.estimateData,
              scheduleRates: p.schedule_rates || p.scheduleRates
            });
          }
          if (setActiveTab) setActiveTab('quotation');
        }}
      />
    );
  }

  return (
    <div className="directory-page projects-page space-y-6 text-left">
      {/* Top Banner */}
      <div className="directory-hero projects-hero p-6 rounded-3xl bg-white text-slate-900 shadow-sm border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-2 bg-teal-50 text-teal-700 rounded-xl">
              <FolderGit2 className="w-5 h-5" />
            </span>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight">Project Portfolio Directory</h2>
          </div>
          <p className="text-xs text-slate-500">
            Track project estimates, clients and construction details in one place.
          </p>
        </div>

        <button
          onClick={handleOpenNewProject}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-sm transition-all active:scale-95 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>New Project Estimate</span>
        </button>
      </div>

      {operationError && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
          {operationError}
        </div>
      )}

      <div className="page-metrics-grid">
        <div className="page-metric-card"><span className="page-metric-icon"><FolderGit2 className="w-4 h-4" /></span><span className="page-metric-label">Saved projects</span><strong>{projects.length}</strong><small>Across all project types</small></div>
        <div className="page-metric-card"><span className="page-metric-icon is-blue"><ArrowUpRight className="w-4 h-4" /></span><span className="page-metric-label">Portfolio estimate</span><strong>{portfolioEstimateValue >= 10000000 ? `₹${(portfolioEstimateValue / 10000000).toFixed(2)} Cr` : `₹${(portfolioEstimateValue / 100000).toFixed(2)} L`}</strong><small>Combined saved estimate value</small></div>
        <div className="page-metric-card"><span className="page-metric-icon is-violet"><MapPin className="w-4 h-4" /></span><span className="page-metric-label">Average rate</span><strong>₹{Math.round(averagePortfolioRate).toLocaleString('en-IN')}</strong><small>Per built-up square foot</small></div>
      </div>

      {/* Search & Category Filter */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-96">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by project title, code, client, site..."
            style={{ paddingLeft: '2.5rem' }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 font-medium outline-none focus:border-blue-500 transition-colors"
          />
        </div>

        {/* Filter Badges */}
        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0 text-xs font-bold">
          <span className="text-slate-400 text-[11px] mr-1 hidden md:inline">Category:</span>
          {['ALL', 'Residential', 'Commercial', 'Duplex', 'Independent'].map((cat) => (
            <button
              key={cat}
              onClick={() => setTypeFilter(cat)}
              className={`px-3 py-1.5 rounded-xl transition-all whitespace-nowrap text-[11px] ${
                typeFilter === cat
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Loading State */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center text-slate-400 space-y-3">
          <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
          <p className="text-xs font-semibold">Loading projects from PostgreSQL database RMC...</p>
        </div>
      ) : filteredProjects.length === 0 ? (
        /* Empty State */
        <div className="py-16 px-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 flex items-center justify-center text-indigo-500">
            <FolderGit2 className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">No Projects Found in Database</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              All static mock projects have been removed. Create a new estimate or click "Save" on any active model to store it in PostgreSQL.
            </p>
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow transition-all active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Create New Estimate</span>
          </button>
        </div>
      ) : (
        /* Project Cards Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredProjects.map((p) => {
            const totalCost = Number(p.total_cost) || 0;
            const rateSqft = Number(p.rate_per_sqft) || 0;
            const builtupSqft = Number(p.total_builtup_sqft) || 0;
            const gfPlinth = Number(p.gf_plinth_sqft) || 0;

            return (
              <div
                key={p.id}
                className="project-card p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-all space-y-4 relative group"
              >
                {/* Header Strip */}
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {p.project_code || 'RMC-EST'}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        p.status === 'Completed'
                          ? 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300'
                          : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                      }`}>
                        {p.status || 'Active'}
                      </span>
                    </div>

                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                      {p.title}
                    </h3>
                    <p className="text-xs font-medium text-slate-500">
                      Client: <span className="font-semibold text-slate-700 dark:text-slate-300">{p.client_name || 'Client Project'}</span>
                    </p>
                  </div>

                  {/* Budget Badge */}
                  <div className="text-right shrink-0">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Total Budget</span>
                    <span className="text-base font-black text-blue-600 dark:text-blue-400">
                      ₹ {totalCost.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                    </span>
                    <span className="text-[10px] text-slate-500 block">
                      ₹ {Math.round(rateSqft).toLocaleString('en-IN')} / sq.ft
                    </span>
                  </div>
                </div>

                <div className="project-value-viz" aria-label={`${Math.round((totalCost / (portfolioEstimateValue || 1)) * 100)} percent of saved estimate value`}>
                  <div className="project-value-viz-head">
                    <span>Estimate size</span>
                    <strong>{portfolioEstimateValue > 0 ? `${((totalCost / portfolioEstimateValue) * 100).toFixed(1)}% of portfolio` : 'No value yet'}</strong>
                  </div>
                  <div className="project-value-track"><span style={{ width: `${Math.max(0, Math.min(100, (totalCost / maxProjectValue) * 100))}%` }} /></div>
                  <div className="project-value-axis"><span>Saved estimate</span><span>Relative project value</span></div>
                </div>

                {/* Specs Matrix */}
                <div className="project-spec-grid grid grid-cols-2 gap-2 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 block font-semibold">Built-Up Area</span>
                    <span className="font-black text-slate-800 dark:text-slate-200">
                      {builtupSqft.toLocaleString()} Sq.ft
                    </span>
                    {gfPlinth > 0 && <span className="text-[10px] text-slate-400 block">GF: {gfPlinth} Sq.ft</span>}
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block font-semibold">Structure & Floors</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">
                      {p.floors || 'Not set'}
                    </span>
                    <span className="text-[10px] text-slate-400 block">{p.columns_count || 8} Columns Isolated</span>
                  </div>
                </div>

                {/* Location */}
                {p.site_address && (
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{p.site_address}</span>
                  </div>
                )}

                {/* Milestone & Load Actions */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                  <div className="space-y-0.5">
                    <span className="text-[10px] text-slate-400 block">Current Milestone:</span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 text-xs">
                      {p.stage || 'Quotation Ready'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={(e) => handleDeleteProject(p.id, e)}
                      className="p-1.5 text-slate-400 hover:text-red-500 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors"
                      title="Delete Project"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => handleEditProject(p, e)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold text-xs bg-amber-500/10 hover:bg-amber-500/20 text-amber-500 dark:text-amber-400 border border-amber-500/30 transition-all shadow-sm"
                      title="Edit project inputs in the 15-module estimation calculator"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit Project</span>
                    </button>
                    <button
                      onClick={(e) => handleOpenBoqModal(p, e)}
                      disabled={boqLoading}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold text-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition-all shadow-sm disabled:opacity-50"
                      title="Open itemized BOQ (11.BOQ) popup"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>BOQ</span>
                    </button>
                    <button
                      onClick={() => handleViewProjectDetails(p)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold text-xs bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-all shadow-sm"
                      title="View all inputs & computed outputs in a clean page"
                    >
                      <Eye className="w-3.5 h-3.5 text-blue-500" />
                      <span>View Details</span>
                    </button>
                    <button
                      onClick={() => handleSelectProjectForQuotation(p)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold text-xs bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all"
                    >
                      <span>Quotation</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add New Project Modal - Complete 15 Modules Estimation Engine Pop-Up */}
      {showAddModal && createPortal(
        <div className="workspace-modal-overlay bg-slate-900/60 backdrop-blur-sm">
          <div className="workspace-modal-panel bg-white border border-[#e2e9e6] shadow-2xl flex flex-col text-left">
            {/* Modal Header */}
            <div className="px-3.5 sm:px-6 py-3 sm:py-4 border-b border-[#e2e9e6] flex items-center justify-between gap-2 bg-[#f8faf9] shrink-0">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <span className="p-2 sm:p-2.5 bg-[#0f766e] text-white rounded-xl sm:rounded-2xl shadow-sm shrink-0">
                  <FolderGit2 className="w-4 h-4 sm:w-5 sm:h-5" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm sm:text-lg font-black text-[#17211f] truncate">
                      {editingProjectId ? 'Edit Project Estimate' : 'Create Project Estimate'}
                    </h3>
                    <span className="hidden sm:inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                      PostgreSQL: RMC
                    </span>
                  </div>
                  <p className="text-[11px] sm:text-xs text-[#667772] truncate">Enter measurements in order. Totals update automatically.</p>
                </div>
              </div>

              {/* Live Cost Summary Pill & Mode Toggle in Header */}
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 p-1 bg-[#e2e9e6]/60 rounded-xl">
                  <button
                    type="button"
                    onClick={handleResetToBlank}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-[#293936] hover:bg-white hover:shadow-xs transition-all"
                    title="Clear all fields to start fresh with custom site measurements"
                  >
                    Clear to Blank
                  </button>
                </div>

                <div className="hidden sm:block text-right px-3 py-1.5 bg-[#eaf6f4] border border-[#c8e7e2] rounded-2xl">
                  <span className="text-[10px] font-bold text-[#667772] block uppercase">Estimate Total</span>
                  <span className="text-sm font-black text-[#0f766e] font-mono">
                    ₹ {Math.round(liveEstimate.grandTotalCost || 0).toLocaleString('en-IN')}
                  </span>
                </div>
                <button
                  onClick={() => setShowAddModal(false)}
                  className="p-2 rounded-xl text-[#667772] hover:text-[#17211f] hover:bg-[#e2e9e6] transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Body with Scroll (Single-page full estimate) */}
            <div className="p-2.5 sm:p-6 overflow-y-auto overflow-x-hidden flex-1 min-h-0 space-y-4 sm:space-y-6 bg-[#f5f7f6]">
              {operationError && (
                <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
                  {operationError}
                </div>
              )}
              {/* Project Metadata & Client Linking */}
              <div className="p-5 rounded-2xl bg-white border border-[#e2e9e6] shadow-sm space-y-4">
                <div className="p-4 rounded-2xl bg-blue-50/50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60">
                  <h4 className="text-xs font-black uppercase text-blue-600 dark:text-blue-400 tracking-wider mb-1">
                    Project and client details
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                    Choose a saved client, or leave it empty and enter the client name below. Dimensions are in feet unless specified.
                  </p>

                  <div>
                    <label className="text-slate-600 dark:text-slate-300 font-bold block mb-1 text-xs">
                      Select Existing Client (from PostgreSQL Database)
                    </label>
                    <select
                      value={newProject.clientId || ''}
                      onChange={(e) => handleClientSelectChange(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-bold text-xs text-slate-800 dark:text-slate-100 shadow-sm"
                    >
                      <option value="">Choose a saved client (optional)</option>
                      {clients.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.name} {c.company ? `(${c.company})` : ''} - {c.phone}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="text-slate-500 font-semibold block mb-1">Project Title *</label>
                    <input
                      type="text"
                      required
                      placeholder="Example: Kumar residence"
                      value={newProject.title}
                      onChange={(e) => setNewProject({ ...newProject, title: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-slate-500 font-semibold block mb-1">Client Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="Enter the client name"
                      value={newProject.clientName}
                      onChange={(e) => setNewProject({ ...newProject, clientName: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="text-slate-500 font-semibold block mb-1">Project Code</label>
                    <input
                      type="text"
                      placeholder="Auto-generated (e.g. RMC/2026/PRJ-01)"
                      value={newProject.projectCode}
                      onChange={(e) => setNewProject({ ...newProject, projectCode: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-slate-500 font-semibold block mb-1">Project Type</label>
                    <select
                      value={newProject.projectType}
                      onChange={(e) => setNewProject({ ...newProject, projectType: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold"
                    >
                      <option value="Residential Villa (Framed RCC)">Residential Villa (Framed RCC)</option>
                      <option value="Commercial Clinic & Residence">Commercial Clinic & Residence</option>
                      <option value="Luxury Duplex Villa">Luxury Duplex Villa</option>
                      <option value="Independent House">Independent House</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="text-slate-500 font-semibold block mb-1">Site Location & Dimensions</label>
                    <input
                      type="text"
                      placeholder="e.g. East 60ft x North 40ft, Anna Nagar, Theni"
                      value={newProject.siteAddress}
                      onChange={(e) => setNewProject({ ...newProject, siteAddress: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="text-slate-500 font-semibold block mb-1">Project Status</label>
                    <select
                      value={newProject.status || 'In Estimation'}
                      onChange={(e) => setNewProject({ ...newProject, status: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold text-emerald-800"
                    >
                      <option value="In Estimation">In Estimation</option>
                      <option value="Quoted">Quoted</option>
                      <option value="Payment Received">Payment Received</option>
                      <option value="Work Started">Work Started</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Completed">Completed</option>
                    </select>
                  </div>
                </div>

                <div className="text-xs">
                  <label className="text-slate-500 font-semibold block mb-1">Cement Brand (50 Kg Bag — from Materials Master)</label>
                  <select
                    value={newProject.estimateData?.materialSelections?.cementBrandId || ''}
                    onChange={(e) => updateMaterialSelection('cementBrandId', e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-emerald-50/50 border border-emerald-200 font-bold text-[#0f766e]"
                  >
                    <option value="">Default Rate (₹ {rates.cement}/Bag — Dalmia / UltraTech)</option>
                    {(materialsCatalog || [])
                      .filter((m) => m.category === 'cement_brand')
                      .map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} — ₹ {b.rate}/Bag
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="estimate-section" data-section="1"><TotalAreaModule
                builtup={newProject.estimateData.builtup} 
                updateBuiltup={updateBuiltup} 
                estimate={liveEstimate} 
              /></div>
              <div className="estimate-section" data-section="2"><FootingModule
                footings={newProject.estimateData.footings} 
                updateFootings={updateFootings} 
                estimate={liveEstimate}
                materialsCatalog={materialsCatalog}
                materialSelections={newProject.estimateData.materialSelections}
                updateMaterialSelection={updateMaterialSelection}
              /></div>
              <div className="estimate-section" data-section="3"><PlinthBeamModule
                plinthBeams={newProject.estimateData.plinthBeams || [newProject.estimateData.plinthBeam]} 
                updatePlinthBeams={updatePlinthBeams} 
                estimate={liveEstimate}
                materialsCatalog={materialsCatalog}
                materialSelections={newProject.estimateData.materialSelections}
                updateMaterialSelection={updateMaterialSelection}
              /></div>
              <div className="estimate-section" data-section="4"><BasementModule
                basement={newProject.estimateData.basement} 
                updateBasement={updateBasement} 
                estimate={liveEstimate} 
                builtup={newProject.estimateData.builtup}
                materialsCatalog={materialsCatalog}
                materialSelections={newProject.estimateData.materialSelections}
                updateMaterialSelection={updateMaterialSelection}
              /></div>
              <div className="estimate-section" data-section="5"><BrickworkModule
                brickwork={newProject.estimateData.brickwork} 
                updateBrickwork={updateBrickwork} 
                estimate={liveEstimate}
                materialsCatalog={materialsCatalog}
                materialSelections={newProject.estimateData.materialSelections}
                updateMaterialSelection={updateMaterialSelection}
              /></div>
              <div className="estimate-section" data-section="6"><PlasteringModule
                plastering={newProject.estimateData.plastering} 
                updatePlastering={updatePlastering} 
                estimate={liveEstimate} 
                tiles={newProject.estimateData.tiles}
                updateTiles={updateTiles}
              /></div>
              <div className="estimate-section" data-section="7"><SillLintelModule
                sillLintel={newProject.estimateData.sillAndLintel || newProject.estimateData.sillLintel} 
                sillAndLintel={newProject.estimateData.sillAndLintel || newProject.estimateData.sillLintel} 
                updateSillLintel={updateSillLintel} 
                estimate={liveEstimate} 
                builtup={newProject.estimateData.builtup} 
                brickwork={newProject.estimateData.brickwork}
                materialsCatalog={materialsCatalog}
                materialSelections={newProject.estimateData.materialSelections}
                updateMaterialSelection={updateMaterialSelection}
              /></div>
              <div id="sec8" className="estimate-section" data-section="8">
                <TilesModule
                  tiles={newProject.estimateData.tiles}
                  updateTiles={updateTiles}
                  estimate={liveEstimate}
                />
              </div>
              <div className="estimate-section" data-section="9"><JoineryModule
                joinery={newProject.estimateData.joinery} 
                updateJoinery={updateJoinery} 
                estimate={liveEstimate} 
              /></div>
              <div className="estimate-section" data-section="10"><RoofSlabModule
                roofSlab={newProject.estimateData.roofSlab} 
                updateRoofSlab={updateRoofSlab} 
                estimate={liveEstimate} 
                builtup={newProject.estimateData.builtup} 
                plinthBeams={newProject.estimateData.plinthBeams}
                materialsCatalog={materialsCatalog}
                materialSelections={newProject.estimateData.materialSelections}
                updateMaterialSelection={updateMaterialSelection}
              /></div>
              <div className="estimate-section" data-section="11"><PaintingModule
                painting={newProject.estimateData.painting} 
                updatePainting={updatePainting} 
                estimate={liveEstimate} 
              /></div>
              <div className="estimate-section" data-section="12"><StaircaseModule
                staircase={newProject.estimateData.staircase} 
                updateStaircase={updateStaircase} 
                estimate={liveEstimate}
                materialsCatalog={materialsCatalog}
                materialSelections={newProject.estimateData.materialSelections}
                updateMaterialSelection={updateMaterialSelection}
              /></div>
              <div className="estimate-section" data-section="13"><OthersModule
                others={newProject.estimateData.others} 
                updateOthers={updateOthers} 
                estimate={liveEstimate} 
              /></div>
              <div className="estimate-section" data-section="14"><AdditionalWorksModule
                additionalWorks={newProject.estimateData.additionalWorks} 
                updateAdditionalWorks={updateAdditionalWorks} 
                estimate={liveEstimate} 
              /></div>
            </div>

            {/* Modal Sticky Footer with Live Cost & Submit */}
            <div className="px-6 py-4 border-t border-[#e2e9e6] bg-[#f8faf9] flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-5 text-xs">
                <div>
                  <span className="text-[#667772] block font-semibold text-[11px]">Built-Up Area:</span>
                  <span className="font-extrabold text-[#17211f] font-mono">
                    {Math.round(liveEstimate.totalBuiltupArea || 0).toLocaleString('en-IN')} Sq.ft
                  </span>
                </div>
                <div className="h-6 w-px bg-[#e2e9e6]" />
                <div>
                  <span className="text-[#667772] block font-semibold text-[11px]">Total Steel:</span>
                  <span className="font-extrabold text-[#0f766e] font-mono">
                    {(liveEstimate.totalSteelTons || 0).toFixed(2)} MT
                  </span>
                </div>
                <div className="h-6 w-px bg-[#e2e9e6]" />
                <div>
                  <span className="text-[#667772] block font-semibold text-[11px]">Grand Estimate Total:</span>
                  <span className="text-base font-black text-[#0f766e] font-mono">
                    ₹ {Math.round(liveEstimate.grandTotalCost || 0).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 self-stretch sm:self-auto justify-end">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2.5 rounded-xl text-[#667772] hover:bg-[#e2e9e6] font-bold text-xs transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleAddProject}
                  disabled={isSubmitting}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white font-extrabold text-xs shadow-md shadow-[#0f766e]/20 transition-all active:scale-95 disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  <span>{isSubmitting ? 'Saving to Database...' : (editingProjectId ? 'Update Project & Recalculate' : 'Save Estimate & Open Quotation')}</span>
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Itemized BOQ Popup Window (Excel 11.BOQ) */}
      {boqModalProject && (() => {
        const { project: bp, rates: br, calc: bc } = boqModalProject;
        const marginPct = Number(br?.contractorMarginPct ?? 0);
        const marginMult = 1 + marginPct / 100;
        const boqItems = bc?.boqSchedule || [];
        return createPortal(
          <div className="workspace-modal-overlay bg-slate-900/60 backdrop-blur-sm">
            <div className="workspace-modal-panel bg-white border border-[#e2e9e6] shadow-2xl flex flex-col text-left">
              {/* Header */}
              <div className="px-6 py-4 border-b border-[#e2e9e6] flex items-center justify-between bg-[#f8faf9] shrink-0">
                <div className="flex items-center gap-3">
                  <span className="p-2.5 bg-[#0f766e] text-white rounded-2xl shadow-sm">
                    <FileText className="w-5 h-5" />
                  </span>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base sm:text-lg font-black text-[#17211f]">
                        Bill of Quantities (BOQ) — {bp.title}
                      </h3>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {bp.project_code || '11.BOQ'}
                      </span>
                    </div>
                    <p className="text-xs text-[#667772]">
                      Client: {bp.client_name || 'N/A'} • Built-Up Area: {Math.round(bc?.totalBuiltupArea || 0).toLocaleString('en-IN')} Sq.ft • Margin: {marginPct}%
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setBoqModalProject(null)}
                  className="p-2 rounded-xl text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 transition-colors"
                  title="Close BOQ"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* BOQ Table Body */}
              <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6">
                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-100/80 border-b border-slate-200 text-slate-600 font-bold uppercase text-[11px]">
                        <th className="py-3 px-3 text-center">S.No</th>
                        <th className="py-3 px-3">Description</th>
                        <th className="py-3 px-3 text-center">Unit</th>
                        <th className="py-3 px-3 text-right">Quantity</th>
                        <th className="py-3 px-3 text-right">Material (₹)</th>
                        <th className="py-3 px-3 text-right">Labour (₹)</th>
                        <th className="py-3 px-3 text-right">Amount (₹)</th>
                        <th className="py-3 px-3 text-right">T.Amount (+{marginPct}%)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {groupBoqBySection(boqItems).map((section) => (
                        <React.Fragment key={section.title}>
                          <tr className="bg-emerald-50/70 border-y border-emerald-200/80">
                            <td colSpan="4" className="py-2.5 px-3">
                              <div className="flex items-center gap-2">
                                <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-[#0f766e] text-white text-[10px] font-black">
                                  {section.sectionIndex}
                                </span>
                                <span className="text-xs font-black text-emerald-900 uppercase tracking-wide">
                                  {section.title}
                                </span>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white text-emerald-700 border border-emerald-200">
                                  {section.items.length} {section.items.length === 1 ? 'item' : 'items'}
                                </span>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-slate-700 tabular-nums">
                              ₹ {Math.round(section.subtotalMaterial).toLocaleString('en-IN')}
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-slate-700 tabular-nums">
                              ₹ {Math.round(section.subtotalLabour).toLocaleString('en-IN')}
                            </td>
                            <td className="py-2.5 px-3 text-right font-black text-slate-900 tabular-nums">
                              ₹ {Math.round(section.subtotalTotal).toLocaleString('en-IN')}
                            </td>
                            <td className="py-2.5 px-3 text-right font-black text-emerald-800 tabular-nums">
                              ₹ {Math.round(section.subtotalTotal * marginMult).toLocaleString('en-IN')}
                            </td>
                          </tr>
                          {section.items.map((row) => {
                            const mat = Number(row.materialCost) || 0;
                            const lab = Number(row.labourCost) || 0;
                            const amt = Number(row.totalCost) || 0;
                            const withMargin = amt * marginMult;
                            return (
                              <tr key={row.sno} className="hover:bg-emerald-50/30 transition-colors">
                                <td className="py-2.5 px-3 text-center font-bold text-slate-500 tabular-nums">{row.sno}</td>
                                <td className="py-2.5 px-3">
                                  <div className="font-bold text-slate-900">{row.item}</div>
                                  {row.spec && <div className="text-[10px] text-slate-500">{row.spec}</div>}
                                </td>
                                <td className="py-2.5 px-3 text-center font-semibold text-slate-600">{row.unit}</td>
                                <td className="py-2.5 px-3 text-right font-bold text-slate-800 tabular-nums">
                                  {(Number(row.qty) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                                </td>
                                <td className="py-2.5 px-3 text-right text-slate-700 tabular-nums">
                                  ₹ {Math.round(mat).toLocaleString('en-IN')}
                                </td>
                                <td className="py-2.5 px-3 text-right text-slate-700 tabular-nums">
                                  ₹ {Math.round(lab).toLocaleString('en-IN')}
                                </td>
                                <td className="py-2.5 px-3 text-right font-bold text-slate-900 tabular-nums">
                                  ₹ {Math.round(amt).toLocaleString('en-IN')}
                                </td>
                                <td className="py-2.5 px-3 text-right font-black text-emerald-700 tabular-nums">
                                  ₹ {Math.round(withMargin).toLocaleString('en-IN')}
                                </td>
                              </tr>
                            );
                          })}
                        </React.Fragment>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-emerald-50/80 border-t-2 border-emerald-200 font-black text-xs">
                        <td colSpan="6" className="py-3 px-3 text-right text-slate-700 uppercase">
                          Total Project BOQ Summary:
                        </td>
                        <td className="py-3 px-3 text-right text-slate-900 tabular-nums">
                          ₹ {Math.round(bc?.totalDirectCost || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3 text-right text-emerald-800 text-sm tabular-nums">
                          ₹ {Math.round(bc?.grandTotalCost || 0).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* Footer */}
              <div className="px-6 py-3.5 border-t border-[#e2e9e6] bg-[#f8faf9] flex flex-wrap items-center justify-between gap-3 shrink-0 text-xs">
                <div className="flex flex-wrap items-center gap-4">
                  <span>
                    <span className="text-slate-500">Direct Cost: </span>
                    <b className="text-slate-900 tabular-nums">₹ {Math.round(bc?.totalDirectCost || 0).toLocaleString('en-IN')}</b>
                  </span>
                  <span>
                    <span className="text-slate-500">Margin ({marginPct}%): </span>
                    <b className="text-emerald-700 tabular-nums">+ ₹ {Math.round(bc?.contractorMarkup || 0).toLocaleString('en-IN')}</b>
                  </span>
                  <span>
                    <span className="text-slate-500">Grand Total: </span>
                    <b className="text-emerald-800 text-sm tabular-nums">₹ {Math.round(bc?.grandTotalCost || 0).toLocaleString('en-IN')}</b>
                  </span>
                  <span>
                    <span className="text-slate-500">Rate / Sq.ft: </span>
                    <b className="text-slate-900 tabular-nums">₹ {Math.round(bc?.costPerSqft || 0).toLocaleString('en-IN')}</b>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setBoqModalProject(null)}
                  className="px-5 py-2 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white font-bold text-xs transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        );
      })()}
    </div>
  );
}
