import { CostBreakdownBoq } from './CostBreakdownBoq';
import { AnnexView, AnnexMeasurementView } from './AnnexViews';
import React, { useRef, useState } from 'react';
import { groupBoqBySection } from '../utils/boqSections';
import { BomDetailedTable } from './BomDetailedTable';
import { loadMaterialsCatalog } from '../data/materialsData';
import { 
  Building2, 
  MapPin, 
  User, 
  Maximize2, 
  CheckCircle2, 
  ArrowLeft, 
  FileText, 
  DollarSign, 
  Box, 
  Grid, 
  Sliders, 
  ChevronRight,
  ChevronDown,
  PackageCheck,
  ListOrdered,
  ChevronUp,
  Info,
} from 'lucide-react';
import { calculateCivilEstimateComplete } from '../utils/calculator';
import { priceBoqRow } from '../../../shared/boqPricing.js';
import { downloadBoqPdf } from '../utils/boqPdf';
import { downloadLabourBoqPdf } from '../utils/labourBoqPdf';
import { DEFAULT_RATES } from '../data/initialData';
import { FoundationQuotationView } from './DeliverablesViews';
import { saveProjectToBackend } from '../api/rmcApi';

export function ProjectDetailView({ project, onBack, onOpenQuotation, onEditProject, materialsCatalog: propMaterialsCatalog, onProjectUpdated, routeTab, onTabChange }) {
  const rawEstimateData = project?.estimate_data || project?.estimateData || {};
  const [localTab, setLocalTab] = useState('overview');
  const activeTab = routeTab || localTab;
  const setActiveTab = (tab) => onTabChange ? onTabChange(tab) : setLocalTab(tab);
  const [openSections, setOpenSections] = useState({
    'sec-1': true,
    'sec-2': false,
    'sec-3': false,
    'sec-4': false,
    'sec-5': false,
    'sec-6': false,
    'sec-7': false,
    'sec-8': false,
    'sec-9': false,
    'sec-10': false,
    'sec-11': false,
    'sec-12': false,
    'sec-13': false,
    'sec-14': false,
    'sec-15': false,
  });

  const [bomMatState, setBomMatState] = useState(() => ({
    projectId: project?.id,
    selections: rawEstimateData.materialSelections || {},
  }));
  const [remarks] = useState(rawEstimateData.annexRemarks || {});
  const draftKey = `rmc-annex-draft:${project?.id}`;
  const [annexText, setAnnexText] = useState(() => {
    try {
      const draft = sessionStorage.getItem(draftKey);
      return draft ? JSON.parse(draft) : (rawEstimateData.annexText || {});
    } catch { return rawEstimateData.annexText || {}; }
  });
  const [remarksStatus, setRemarksStatus] = useState('');
  const [remarksSaving, setRemarksSaving] = useState(false);
  const bomSaveLock = useRef(false);
  const [bomSaving, setBomSaving] = useState(false);
  const [bomSaveError, setBomSaveError] = useState('');
  const [rateDraft, setRateDraft] = useState(() => rawEstimateData.boqRateOverrides || {});
  const [rateDirty, setRateDirty] = useState(false);
  const [rateSaving, setRateSaving] = useState(false);
  const [rateStatus, setRateStatus] = useState('');
  const [civilRateDraft, setCivilRateDraft] = useState(() =>
    String(project?.schedule_rates?.civilLabourPerSqft ?? project?.scheduleRates?.civilLabourPerSqft ?? DEFAULT_RATES.civilLabourPerSqft ?? 450));
  const [civilRateDirty, setCivilRateDirty] = useState(false);
  const [civilRateSaving, setCivilRateSaving] = useState(false);
  const [civilRateStatus, setCivilRateStatus] = useState('');
  const [groupLabourRates, setGroupLabourRates] = useState(() => rawEstimateData.groupLabourRates || {});
  const [activityLabourRates, setActivityLabourRates] = useState(() => rawEstimateData.activityLabourRates || {});
  const [marginDraft, setMarginDraft] = useState(() => Number(
    project?.schedule_rates?.contractorMarginPct ?? project?.scheduleRates?.contractorMarginPct ?? DEFAULT_RATES.contractorMarginPct ?? 0
  ));
  const [marginDirty, setMarginDirty] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const [labourPdfBusy, setLabourPdfBusy] = useState(false);
  const [labourPdfError, setLabourPdfError] = useState('');
  const bomMatSel = bomMatState.projectId === project?.id
    ? bomMatState.selections
    : (rawEstimateData.materialSelections || {});
  const setBomMatSel = (selections) => setBomMatState({ projectId: project?.id, selections });

  if (!project) return null;

  const materialsCatalog = Array.isArray(propMaterialsCatalog) && propMaterialsCatalog.length > 0
    ? propMaterialsCatalog
    : loadMaterialsCatalog();
  const estimateData = { ...rawEstimateData, materialSelections: bomMatSel, boqRateOverrides: rateDraft, groupLabourRates, activityLabourRates };
  const savedRates = { ...DEFAULT_RATES, ...(project.schedule_rates || project.scheduleRates || {}) };
  const validCivilRate = civilRateDraft !== '' && Number.isFinite(Number(civilRateDraft)) && Number(civilRateDraft) >= 0;
  const rates = { ...savedRates, contractorMarginPct: marginDraft,
    civilLabourPerSqft: validCivilRate ? Number(civilRateDraft) : savedRates.civilLabourPerSqft ?? 450 };
  
  // Recalculate using audited engine to ensure 100% precision
  const estimate = calculateCivilEstimateComplete(estimateData, rates, materialsCatalog);

  const handleDownloadBoq = async () => {
    setPdfBusy(true);
    setPdfError('');
    try {
      await downloadBoqPdf({ project, schedule: estimate.boqSchedule });
    } catch {
      setPdfError('Could not generate the BOQ PDF. Please try again.');
    } finally {
      setPdfBusy(false);
    }
  };

  const handleDownloadLabourBoq = async () => {
    setLabourPdfBusy(true);
    setLabourPdfError('');
    try {
      await downloadLabourBoqPdf({
        project, schedule: estimate.boqSchedule, marginPct: marginDraft, builtupArea: estimate.totalBuiltupArea,
      });
    } catch {
      setLabourPdfError('Could not generate the Material & Labour BOQ PDF. Please try again.');
    } finally {
      setLabourPdfBusy(false);
    }
  };

  const changeBoqRate = (key, value) => {
    setRateDraft(prev => {
      const next = { ...prev };
      next[key] = value;
      return next;
    });
    setRateDirty(true);
    setRateStatus('');
  };

  const changeCivilRate = value => {
    setCivilRateDraft(value);
    setCivilRateDirty(true);
    setCivilRateStatus('');
  };

  const changeGroupLabour = (key, update) => {
    setGroupLabourRates(prev => ({ ...prev, [key]: { ...prev[key], ...update } }));
    setCivilRateDirty(true);
    setCivilRateStatus('');
  };

  const changeActivityLabourRate = (key, value) => {
    setActivityLabourRates(prev => {
      const next = { ...prev };
      if (value === null) delete next[key];
      else next[key] = value;
      return next;
    });
    setCivilRateDirty(true);
    setCivilRateStatus('');
  };

  const saveCivilRate = async () => {
    if (!validCivilRate) {
      setCivilRateStatus('Enter a valid non-negative rate.');
      return;
    }
    if (Object.values(activityLabourRates).some(value => value !== '' && (!Number.isFinite(Number(value)) || Number(value) < 0))) {
      setCivilRateStatus('Enter valid non-negative activity labour rates.');
      return;
    }
    if (Object.values(groupLabourRates).some(config => config.rate != null &&
      (config.rate === '' || !Number.isFinite(Number(config.rate)) || Number(config.rate) < 0))) {
      setCivilRateStatus('Enter valid non-negative overall labour rates.');
      return;
    }
    setCivilRateSaving(true);
    setCivilRateStatus('');
    try {
      const result = await saveProjectToBackend({
        id: project.id, clientId: project.client_id || null, title: project.title,
        projectCode: project.project_code, projectType: project.project_type,
        siteAddress: project.site_address, status: project.status, stage: project.stage,
        completionDate: project.completion_date,
        estimateData: { ...rawEstimateData, materialSelections: bomMatSel, groupLabourRates, activityLabourRates },
        scheduleRates: { ...savedRates, civilLabourPerSqft: Number(civilRateDraft), contractorMarginPct: marginDraft },
      });
      if (!result?.success) throw new Error('Civil labour rate could not be saved.');
      setCivilRateDirty(false);
      setMarginDirty(false);
      setCivilRateStatus('Labour and margin inputs saved.');
      onProjectUpdated?.();
    } catch (err) {
      setCivilRateStatus(err.message || 'Civil labour rate could not be saved.');
    } finally {
      setCivilRateSaving(false);
    }
  };

  const resetBoqRate = (key) => {
    setRateDraft(prev => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setRateDirty(true);
    setRateStatus('');
  };

  const saveBoqRates = async () => {
    if (!validCivilRate) {
      setRateStatus('Enter a valid civil labour rate in Material & Labour BOQ.');
      return;
    }
    if (Object.values(activityLabourRates).some(value => value !== '' && (!Number.isFinite(Number(value)) || Number(value) < 0))) {
      setRateStatus('Enter valid non-negative activity labour rates.');
      return;
    }
    if (Object.values(groupLabourRates).some(config => config.rate != null &&
      (config.rate === '' || !Number.isFinite(Number(config.rate)) || Number(config.rate) < 0))) {
      setRateStatus('Enter valid non-negative overall labour rates.');
      return;
    }
    if (Object.values(rateDraft).some(value => !Number.isFinite(Number(value)) || Number(value) < 0)) {
      setRateStatus('Enter valid non-negative rates.');
      return;
    }
    setRateSaving(true);
    setRateStatus('');
    try {
      const result = await saveProjectToBackend({
        id: project.id, clientId: project.client_id || null, title: project.title,
        projectCode: project.project_code, projectType: project.project_type,
        siteAddress: project.site_address, status: project.status, stage: project.stage,
        completionDate: project.completion_date,
        estimateData: { ...rawEstimateData, materialSelections: bomMatSel, groupLabourRates, activityLabourRates,
          boqRateOverrides: Object.fromEntries(Object.entries(rateDraft).filter(([, value]) => value !== '')) },
        scheduleRates: rates,
      });
      if (!result?.success) throw new Error('Rates could not be saved.');
      setRateDirty(false);
      setMarginDirty(false);
      setCivilRateDirty(false);
      setRateStatus('BOQ rates saved.');
      onProjectUpdated?.();
    } catch (err) {
      setRateStatus(err.message || 'Rates could not be saved.');
    } finally {
      setRateSaving(false);
    }
  };

  const updateAnnexText = (key, field, value) => {
    setAnnexText(prev => {
      const next = { ...prev, [key]: { ...prev[key], [field]: value } };
      try { sessionStorage.setItem(draftKey, JSON.stringify(next)); } catch { /* storage unavailable */ }
      return next;
    });
    setRemarksStatus('');
  };

  const saveRemarks = async () => {
    setRemarksSaving(true);
    setRemarksStatus('');
    try {
      const result = await saveProjectToBackend({
        id: project.id, clientId: project.client_id || null, title: project.title,
        projectCode: project.project_code, projectType: project.project_type,
        siteAddress: project.site_address, status: project.status, stage: project.stage,
        completionDate: project.completion_date,
        estimateData: { ...rawEstimateData, materialSelections: bomMatSel, annexRemarks: remarks, annexText },
        scheduleRates: savedRates,
      });
      if (!result?.success) throw new Error('Remarks could not be saved.');
      try { sessionStorage.removeItem(draftKey); } catch { /* storage unavailable */ }
      setRemarksStatus('Annex changes saved.');
      onProjectUpdated?.();
    } catch (err) {
      setRemarksStatus(err.message || 'Remarks could not be saved.');
    } finally {
      setRemarksSaving(false);
    }
  };

  const handleBomMaterialSelect = async (key, val) => {
    if (bomSaveLock.current) return;
    bomSaveLock.current = true;
    setBomSaveError('');
    setBomSaving(true);
    const nextSel = { ...bomMatSel, [key]: val };
    setBomMatSel(nextSel);
    try {
      if (project?.id) {
        const result = await saveProjectToBackend({
          id: project.id,
          clientId: project.client_id || null,
          title: project.title,
          projectCode: project.project_code,
          projectType: project.project_type,
          siteAddress: project.site_address,
          status: project.status,
          stage: project.stage,
          completionDate: project.completion_date,
          estimateData: { ...rawEstimateData, materialSelections: nextSel },
          scheduleRates: savedRates,
        });
        if (!result?.success) throw new Error('The server did not confirm the material selection.');
        onProjectUpdated?.();
      }
    } catch (err) {
      setBomMatSel(bomMatSel);
      setBomSaveError(err.message || 'Could not save the material selection. Please try again.');
    } finally {
      bomSaveLock.current = false;
      setBomSaving(false);
    }
  };

  const toggleSection = (id) => {
    setOpenSections(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const expandAllSections = (expand) => {
    const newState = {};
    for (let i = 1; i <= 15; i++) {
      newState[`sec-${i}`] = expand;
    }
    setOpenSections(newState);
  };

  const clientName = project.client_name || estimateData.builtup?.clientName || 'Valued Client';
  const siteAddress = project.site_address || estimateData.builtup?.siteLocation || 'Site Location';
  const projectCode = project.project_code || 'RMC-EST';
  const projectTitle = project.title || 'Civil Estimate Project';
  const totalCost = estimate.grandTotalCost ?? 0;
  const directCost = estimate.totalDirectCost ?? 0;
  const builtupSqft = estimate.totalBuiltupArea ?? 0;
  const gfArea = estimate.gfArea ?? 0;
  const ratePerSqft = builtupSqft > 0 ? (totalCost / builtupSqft) : 0;
  const marginPct = rates.contractorMarginPct ?? 10;
  const marginAmount = totalCost - directCost;

  // 15 Stage modules summarized
  const modulesList = [
    {
      id: 'sec-1',
      no: '01',
      title: 'Built-Up Area & Plinth Footprint',
      category: 'Planning & Footprint',
      cost: null,
      summary: `${Math.round(builtupSqft).toLocaleString('en-IN')} Sq.ft Total`,
      highlight: `GF: ${Math.round(gfArea).toLocaleString('en-IN')} Sq.ft`,
      desc: 'Outer-to-outer AutoCAD measurements floor by floor'
    },
    {
      id: 'sec-2',
      no: '02',
      title: 'Footings & Column Substructure',
      category: 'Foundation',
      cost: Math.round((estimate.footingTotalCost || 0) + (estimate.colTotalCost || 0) + (estimate.pccTotalCost || 0) + (estimate.excavationLabCost || 0) + (estimate.backfillingLabCost || 0)),
      summary: `${estimate.totalColumnsCount ?? 0} Columns (${(estimate.totalFootingConcreteCft || 0).toFixed(1)} CFT M20)`,
      highlight: `${((estimate.footingSteelKg || 0) + (estimate.colSteelKg || 0)).toFixed(0)} kg Rebar`,
      desc: 'Excavation, PCC 1:4:8 bed, trapezoidal footings & column stubs'
    },
    {
      id: 'sec-3',
      no: '03',
      title: 'Plinth Ring & Tie Beams',
      category: 'Foundation',
      cost: Math.round((estimate.plinthConcreteTotalCost || 0) + (estimate.plinthExcavationLabCost || 0)),
      summary: `${estimate.totalPbLength || 0} RFT Beam Length`,
      highlight: `${(estimate.totalPlinthConcreteCft || 0).toFixed(1)} CFT Concrete`,
      desc: 'Trench excavation, M20 beam concrete and continuous steel cage'
    },
    {
      id: 'sec-4',
      no: '04',
      title: 'Basement Masonry & Plinth Filling',
      category: 'Substructure',
      cost: Math.round((estimate.basementBrickworkTotalCost || 0) + (estimate.basementPlasterTotalCost || 0) + (estimate.basementGravelTotalCost || 0) + (estimate.basementMsandMatCost || 0) + (estimate.flooringPccTotalCost || 0)),
      summary: `${(estimate.basementFlyashBricksNos || 0).toLocaleString('en-IN')} Flyash Bricks`,
      highlight: `${(estimate.basementGravelCft || 0).toFixed(0)} CFT Gravel`,
      desc: 'Flyash brick masonry, both side plastering, morrum/gravel filling & flooring PCC'
    },
    {
      id: 'sec-5',
      no: '05',
      title: 'Superstructure Brickwork (9" & 4.5")',
      category: 'Masonry',
      cost: Math.round(estimate.chamberBrickworkTotalCost || 0),
      summary: `${(estimate.chamberBricksNos || 0).toLocaleString('en-IN')} Chamber Bricks`,
      highlight: `${(estimate.netBrickworkCft || 0).toFixed(1)} CFT Masonry`,
      desc: 'First class red chamber bricks in CM 1:6 after openings deduction'
    },
    {
      id: 'sec-6',
      no: '06',
      title: 'Plastering Work (Ceiling & Walls)',
      category: 'Finishes',
      cost: Math.round((estimate.ceilingPlasterTotalCost || 0) + (estimate.wallPlasterTotalCost || 0)),
      summary: `${Math.round((estimate.totalCeilingSqft || 0) + (estimate.netInnerPlasteringSqft || 0) + (estimate.totalOuterPlasteringSqft || 0)).toLocaleString('en-IN')} Sq.ft Total`,
      highlight: `Ceiling 1:3 + Walls 1:6`,
      desc: 'Internal smooth sponge finish & external weatherproof sand face'
    },
    {
      id: 'sec-7',
      no: '07',
      title: 'Sill Beam, Lintel Beam & Lofts',
      category: 'RCC Elements',
      cost: Math.round((estimate.sillTotalCost || 0) + (estimate.lintelTotalCost || 0) + (estimate.basementBeltTotalCost || 0) + (estimate.loftsTotalCost || 0)),
      summary: `${estimate.lintelLen || 0} RFT Lintel + ${estimate.sillLen || 0} RFT Sill`,
      highlight: `${((estimate.sillSteelKg || 0) + (estimate.lintelSteelKg || 0) + (estimate.basementBeltSteelKg || 0) + (estimate.loftsSteelKg || 0)).toFixed(0)} kg Steel`,
      desc: 'Continuous sill band, full perimeter lintel beam and kitchen/room lofts'
    },
    {
      id: 'sec-8',
      no: '08',
      title: 'Tiles & Granite Work',
      category: 'Flooring & Wall',
      cost: Math.round(estimate.totalTilesCost || 0),
      summary: `${Math.round(estimate.tileFlooringSqft || 0)} Sq.ft Flooring`,
      highlight: `Granite + Dadoing`,
      desc: 'Vitrified living/bed tiles, anti-skid toilet tiles, 7ft dadoing & kitchen granite'
    },
    {
      id: 'sec-9',
      no: '09',
      title: 'Doors & Windows Joinery',
      category: 'Carpentry & UPVC',
      cost: Math.round(estimate.totalJoineryCost || 0),
      summary: `${estimate.itemizedJoinery?.length ?? 0} Fixture Types`,
      highlight: `Teak + UPVC`,
      desc: 'Main Teak door, flush doors, waterproof PVC bathroom doors & UPVC sliding windows'
    },
    {
      id: 'sec-10',
      no: '10',
      title: 'Roof Slab & Roof Beams (M20)',
      category: 'RCC Structure',
      cost: Math.round(estimate.totalRoofConcreteCost || 0),
      summary: `${(estimate.totalRoofConcreteVolumeCft || 0).toFixed(1)} CFT Concrete`,
      highlight: `${(estimate.roofSteelKg || 0).toFixed(0)} kg Rebar`,
      desc: '5" RCC monolithic roof slab and roof beams with ARS Fe550D TMT reinforcement'
    },
    {
      id: 'sec-11',
      no: '11',
      title: 'Painting Work',
      category: 'Finishes',
      cost: Math.round(estimate.totalPaintingCost || 0),
      summary: `Inner, Outer & Ceiling`,
      highlight: `Apex Weatherproof`,
      desc: '2 coats interior putty, primer, emulsion and exterior weatherproof Apex'
    },
    {
      id: 'sec-12',
      no: '12',
      title: 'Staircase Works',
      category: 'Circulation',
      cost: Math.round(estimate.totalStaircaseCost || 0),
      summary: `${estimate.scStepsCount ?? 0} Steps + Handrail`,
      highlight: `Black Granite + SS`,
      desc: 'Brickwork steps, 6" RCC waist slab, granite cladding and SS 304 safety railing'
    },
    {
      id: 'sec-13',
      no: '13',
      title: 'Electrical & Plumbing MEP',
      category: 'Services',
      cost: Math.round(estimate.electricalTotalCost || 0),
      summary: `Turnkey Concealed MEP`,
      highlight: `₹${rates.rateElectricalPlumbing ?? 0}/sq.ft`,
      desc: 'Concealed wiring, modular switches, CPVC water distribution & sanitary fittings'
    },
    {
      id: 'sec-14',
      no: '14',
      title: 'Terrace Weathering & Surkhi',
      category: 'Roof Finishes',
      cost: Math.round(estimate.terraceSurkhiTotalCost || 0),
      summary: `${(estimate.terraceSurkhiSqft || 0).toFixed(0)} Sq.ft Slab Area`,
      highlight: `3" Chips Bed`,
      desc: 'Brickbat surkhi concrete bed with waterproofing slope and rainwater drains'
    },
    {
      id: 'sec-15',
      no: '15',
      title: 'Site Infrastructure & External',
      category: 'External Works',
      cost: Math.round(estimate.totalAdditionalCost || 0),
      summary: `${estimate.itemizedAdditional?.length ?? 0} Site Items`,
      highlight: `Sump, Tank, Wall`,
      desc: 'UG Sump, Septic tank, overhead tank stand, compound wall, soakpit, ramp & gate'
    }
  ];

  return (
    <div className="space-y-6 text-left animate-in fade-in duration-200">
      {estimate.quantityWarnings?.length > 0 && (
        <details className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
          <summary className="cursor-pointer font-bold">Estimate quantities need review ({estimate.quantityWarnings.length})</summary>
          <ul className="mt-1 list-disc pl-4">{estimate.quantityWarnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
          <p className="mt-1">Enter verified masonry and steel details in the project editor.</p>
        </details>
      )}
      
      {/* 1. TOP HEADER & BREADCRUMB */}
      <div className="p-6 rounded-3xl bg-white border border-[#e9dfee] shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <button
            onClick={onBack}
            className="p-2.5 rounded-2xl bg-[#f5edf9] hover:bg-[#e9dfee] text-[#3c214a] transition-colors shrink-0 mt-0.5"
            title="Back to Project Directory"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs font-black px-2.5 py-0.5 rounded-lg bg-[#f3e9f8] text-[#49225B] border border-[#decbe8]">
                {projectCode}
              </span>
              <span className="text-xs px-2.5 py-0.5 rounded-lg bg-[#f5edf9] text-[#3c214a] font-semibold border border-[#e9dfee]">
                {project.project_type || 'Residential Villa'}
              </span>
              <span className="text-xs px-2.5 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 font-bold border border-emerald-200 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Audited Excel Formulas
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-[#2c1837] tracking-tight">
              {projectTitle}
            </h1>
            <div className="flex items-center gap-4 text-xs text-[#7e578d] pt-0.5 flex-wrap">
              <span className="flex items-center gap-1">
                <User className="w-3.5 h-3.5 text-[#49225B]" />
                <b>{clientName}</b>
              </span>
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#49225B]" />
                <span>{siteAddress}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Primary Action Buttons */}
        <div className="flex items-center gap-2.5 self-start md:self-center shrink-0">
          {onEditProject && (
            <button
              onClick={() => onEditProject(project)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#f5edf9] hover:bg-[#e9dfee] text-[#2c1837] border border-[#e9dfee] text-xs font-bold transition-all shadow-sm"
              title="Open the 15-module modal to edit measurements"
            >
              <Sliders className="w-4 h-4 text-[#49225B]" />
              <span>Edit Measurements</span>
            </button>
          )}
          <button
            onClick={() => onOpenQuotation && onOpenQuotation(project)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#49225B] hover:bg-[#6E3482] text-white text-xs font-extrabold shadow-md shadow-[#49225B]/20 transition-all"
            title="Generate Client PDF Quotation"
          >
            <FileText className="w-4 h-4" />
            <span>Generate Official Quote</span>
          </button>
        </div>
      </div>

      {/* 2. EXECUTIVE METRICS DASHBOARD (4 Key Pillars) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        
        {/* Total Cost Card */}
        <div className="p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#49225B] to-[#49225B] text-white shadow-lg space-y-2 relative overflow-hidden">
          <div className="flex items-center justify-between text-[10px] sm:text-xs text-white/80 font-bold uppercase tracking-wider">
            <span>Total Estimated Budget</span>
            <DollarSign className="w-4 h-4 text-emerald-300 shrink-0" />
          </div>
          <div className="text-lg sm:text-3xl font-black font-nums tracking-tight text-white">
            ₹ {Math.round(totalCost).toLocaleString('en-IN')}
          </div>
          <div className="pt-2 border-t border-white/20 flex items-center justify-between text-xs text-white/90">
            <span>Direct Works Cost:</span>
            <span className="font-nums font-bold">₹ {Math.round(directCost).toLocaleString('en-IN')}</span>
          </div>
          <div className="flex items-center justify-between text-xs text-white/90">
            <span>Contractor Margin:</span>
            <span className="font-nums font-bold text-amber-200">+{marginPct}% (₹ {Math.round(marginAmount).toLocaleString('en-IN')})</span>
          </div>
        </div>

        {/* Built-up & Square Foot Rate */}
        <div className="p-5 rounded-3xl bg-white border border-[#e9dfee] shadow-sm space-y-2">
          <div className="flex items-center justify-between text-xs text-[#7e578d] font-bold uppercase tracking-wider">
            <span>Built-Up Area & Rate</span>
            <Maximize2 className="w-4 h-4 text-[#49225B]" />
          </div>
          <div className="text-2xl font-black text-[#2c1837] font-nums">
            {Math.round(builtupSqft).toLocaleString('en-IN')} <span className="text-sm font-semibold text-[#7e578d]">Sq.ft</span>
          </div>
          <div className="pt-2 border-t border-[#e9dfee] flex items-center justify-between text-xs text-[#7e578d]">
            <span>Average Rate:</span>
            <b className="text-[#49225B] font-nums">₹ {Math.round(ratePerSqft).toLocaleString('en-IN')} / sq.ft</b>
          </div>
          <div className="flex items-center justify-between text-xs text-[#7e578d]">
            <span>Ground Floor:</span>
            <span className="font-nums font-bold text-[#3c214a]">{Math.round(gfArea).toLocaleString('en-IN')} Sq.ft plinth</span>
          </div>
        </div>

        {/* Steel & Cement Materials Highlights */}
        <div className="p-5 rounded-3xl bg-white border border-[#e9dfee] shadow-sm space-y-2">
          <div className="flex items-center justify-between text-xs text-[#7e578d] font-bold uppercase tracking-wider">
            <span>Major Structural Materials</span>
            <Box className="w-4 h-4 text-[#49225B]" />
          </div>
          <div className="text-2xl font-black text-[#49225B] font-nums">
            {(estimate.totalSteelTons || 0).toFixed(2)} <span className="text-sm font-semibold text-[#7e578d]">Tons Steel</span>
          </div>
          <div className="pt-2 border-t border-[#e9dfee] flex items-center justify-between text-xs text-[#7e578d]">
            <span>Cement Bags:</span>
            <b className="text-[#2c1837] font-nums">{Math.round(estimate.totalCementBags || 0).toLocaleString('en-IN')} Bags</b>
          </div>
          <div className="flex items-center justify-between text-xs text-[#7e578d]">
            <span>Chamber Bricks:</span>
            <b className="text-[#2c1837] font-nums">{(estimate.totalChamberBricksNos || 0).toLocaleString('en-IN')} Nos</b>
          </div>
        </div>

        {/* Column & Structural Layout */}
        <div className="p-5 rounded-3xl bg-white border border-[#e9dfee] shadow-sm space-y-2">
          <div className="flex items-center justify-between text-xs text-[#7e578d] font-bold uppercase tracking-wider">
            <span>Structure & Schedule</span>
            <Building2 className="w-4 h-4 text-[#49225B]" />
          </div>
          <div className="text-2xl font-black text-[#2c1837] font-nums">
            {estimate.totalColumnsCount ?? 0} <span className="text-sm font-semibold text-[#7e578d]">Columns</span>
          </div>
          <div className="pt-2 border-t border-[#e9dfee] flex items-center justify-between text-xs text-[#7e578d]">
            <span>Floors:</span>
            <b className="text-[#3c214a]">{project.floors || 'G + 1 Floors'}</b>
          </div>
          <div className="flex items-center justify-between text-xs text-[#7e578d]">
            <span>Plinth Ring Beam:</span>
            <b className="text-[#49225B] font-nums">{estimate.totalPbLength || 0} RFT</b>
          </div>
        </div>

      </div>

      {/* 3. CLEAN USER NAVIGATION TABS */}
      <div className="p-2 bg-white border border-[#e9dfee] rounded-2xl flex items-center gap-1.5 overflow-x-auto text-xs font-bold shadow-sm">
        <div className="flex items-center gap-1.5 flex-nowrap">
          <button
            onClick={() => setActiveTab('overview')}
            className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl whitespace-nowrap shrink-0 transition-all ${
              activeTab === 'overview'
                ? 'bg-[#49225B] text-white shadow-sm font-black'
                : 'text-[#7e578d] hover:text-[#2c1837] hover:bg-[#f5edf9]'
            }`}
          >
            <Grid className="w-4 h-4 shrink-0" />
            <span>15-Stage Summary</span>
          </button>

          <button
            onClick={() => setActiveTab('sections')}
            className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl whitespace-nowrap shrink-0 transition-all ${
              activeTab === 'sections'
                ? 'bg-[#49225B] text-white shadow-sm font-black'
                : 'text-[#7e578d] hover:text-[#2c1837] hover:bg-[#f5edf9]'
            }`}
          >
            <ListOrdered className="w-4 h-4 shrink-0" />
            <span>Sections (1–15)</span>
          </button>

          <button
            onClick={() => setActiveTab('boq')}
            className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl whitespace-nowrap shrink-0 transition-all ${
              activeTab === 'boq'
                ? 'bg-[#49225B] text-white shadow-sm font-black'
                : 'text-[#7e578d] hover:text-[#2c1837] hover:bg-[#f5edf9]'
            }`}
          >
            <FileText className="w-4 h-4 shrink-0" />
            <span>Full Civil BOQ ({estimate.boqSchedule?.length || 26})</span>
          </button>

          <button type="button" onClick={() => setActiveTab('cost-boq')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl whitespace-nowrap ${activeTab === 'cost-boq' ? 'bg-[#49225B] text-white' : 'text-[#7e578d] hover:bg-[#f5edf9]'}`}>
            <DollarSign className="w-4 h-4" /> Material & Labour BOQ
          </button>

          <button
            onClick={() => setActiveTab('materials')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all ${
              activeTab === 'materials'
                ? 'bg-[#49225B] text-white shadow-sm font-black'
                : 'text-[#7e578d] hover:text-[#2c1837] hover:bg-[#f5edf9]'
            }`}
          >
            <PackageCheck className="w-4 h-4" />
            <span>Materials Takeoff (BOM)</span>
          </button>

          {['annex-b', 'annex-b-2'].map((tab) => (
            <button key={tab} type="button" onClick={() => setActiveTab(tab)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl whitespace-nowrap transition-all ${activeTab === tab ? 'bg-[#49225B] text-white' : 'text-[#7e578d] hover:bg-[#f5edf9]'}`}>
              <FileText className="w-4 h-4" /> {tab === 'annex-b' ? 'Annex-B · Civil Schedule' : 'Annex-B (2) · Quantity Breakdown'}
            </button>
          ))}

          <button
            onClick={() => setActiveTab('quotation')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all ${
              activeTab === 'quotation'
                ? 'bg-[#49225B] text-white shadow-sm font-black'
                : 'text-[#7e578d] hover:text-[#2c1837] hover:bg-[#f5edf9]'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Client Quotation</span>
          </button>
        </div>

        {activeTab === 'sections' && (
          <div className="hidden sm:flex items-center gap-2 pr-2">
            <button
              onClick={() => expandAllSections(true)}
              className="text-[11px] px-2.5 py-1 rounded-lg bg-[#f5edf9] hover:bg-[#e9dfee] text-[#3c214a] transition-colors"
            >
              Expand All
            </button>
            <button
              onClick={() => expandAllSections(false)}
              className="text-[11px] px-2.5 py-1 rounded-lg bg-[#f5edf9] hover:bg-[#e9dfee] text-[#3c214a] transition-colors"
            >
              Collapse All
            </button>
          </div>
        )}
      </div>

      {/* ============================================================== */}
      {/* TAB 1: EXECUTIVE 15-STAGE OVERVIEW CARDS (EASY & INTUITIVE) */}
      {/* ============================================================== */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-[#f3e9f8] border border-[#decbe8] flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-[#49225B]">
              <Info className="w-4 h-4 shrink-0" />
              <span>
                Click on any module to inspect detailed measurements, formulas, and material breakups.
              </span>
            </div>
            <button
              onClick={() => setActiveTab('sections')}
              className="font-bold text-[#49225B] hover:underline flex items-center gap-1"
            >
              <span>View full technical breakdown</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {modulesList.map((m) => (
              <div
                key={m.id}
                onClick={() => {
                  setActiveTab('sections');
                  setOpenSections(prev => ({ ...prev, [m.id]: true }));
                  setTimeout(() => {
                    const el = document.getElementById(m.id);
                    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }, 100);
                }}
                className="p-5 rounded-3xl bg-white border border-[#e9dfee] shadow-sm hover:shadow-md hover:border-[#49225B]/40 transition-all cursor-pointer space-y-3 group"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-nums text-xs font-black px-2 py-0.5 rounded-lg bg-[#f5edf9] text-[#49225B] group-hover:bg-[#49225B] group-hover:text-white transition-colors">
                    Stage #{m.no}
                  </span>
                  <span className="text-[11px] font-semibold text-[#7e578d]">
                    {m.category}
                  </span>
                </div>

                <div>
                  <h4 className="font-extrabold text-sm text-[#2c1837] group-hover:text-[#49225B] transition-colors">
                    {m.title}
                  </h4>
                  <p className="text-xs text-[#7e578d] mt-0.5 line-clamp-1">
                    {m.desc}
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-[#faf6fc] border border-[#e9dfee] flex items-center justify-between text-xs">
                  <div>
                    <span className="text-[10px] text-[#7e578d] uppercase block font-bold">Quantity</span>
                    <span className="font-nums font-bold text-[#2c1837]">{m.summary}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-[#7e578d] uppercase block font-bold">Key Spec</span>
                    <span className="font-nums font-bold text-[#49225B]">{m.highlight}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#f5edf9] flex items-center justify-between text-xs">
                  <span className="text-xs text-[#7e578d]">Stage Cost:</span>
                  <span className="font-nums font-black text-sm text-[#2c1837]">
                    {m.cost !== null ? `₹ ${m.cost.toLocaleString('en-IN')}` : 'Base Reference'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 2: DETAILED SECTION ACCORDIONS (COLLAPSIBLE & INTUITIVE) */}
      {/* ============================================================== */}
      {activeTab === 'sections' && (
        <div className="space-y-3">
          
          {/* SECTION 1: BUILT-UP AREA */}
          <div id="sec-1" className="rounded-3xl bg-white border border-[#e9dfee] shadow-sm overflow-hidden">
            <button
              onClick={() => toggleSection('sec-1')}
              className="w-full p-5 flex items-center justify-between bg-white hover:bg-[#faf6fc] transition-colors text-left"
            >
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs font-black px-2.5 py-1 rounded-xl bg-[#f3e9f8] text-[#49225B] border border-[#decbe8]">
                  01
                </span>
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-[#2c1837]">
                    1. Total Built-Up Area (AutoCAD Outer-to-Outer)
                  </h3>
                  <p className="text-xs text-[#7e578d]">
                    Floor-wise outer length & breadth measurements
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <span className="font-nums font-bold text-sm text-[#49225B]">
                  {Math.round(builtupSqft).toLocaleString('en-IN')} Sq.ft
                </span>
                {openSections['sec-1'] ? <ChevronUp className="w-5 h-5 text-[#7e578d]" /> : <ChevronDown className="w-5 h-5 text-[#7e578d]" />}
              </div>
            </button>

            {openSections['sec-1'] && (
              <div className="p-5 pt-0 border-t border-[#e9dfee] space-y-3 text-xs bg-[#faf6fc]">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-[#e9dfee] text-[#7e578d] font-bold uppercase">
                      <th className="py-2 px-3">Floor Level</th>
                      <th className="py-2 px-3 text-right">Length (ft)</th>
                      <th className="py-2 px-3 text-right">Breadth (ft)</th>
                      <th className="py-2 px-3 text-right">Area (Sq.ft)</th>
                      <th className="py-2 px-3">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e9dfee] font-semibold">
                    {(estimateData.builtup?.floors || []).map((f, i) => (
                      <tr key={i} className="hover:bg-white">
                        <td className="py-2 px-3 font-bold text-[#2c1837]">{f.name || `Floor ${i+1}`}</td>
                        <td className="py-2 px-3 text-right font-nums">{f.length} ft</td>
                        <td className="py-2 px-3 text-right font-nums">{f.breadth} ft</td>
                        <td className="py-2 px-3 text-right font-nums font-bold text-[#49225B]">
                          {Math.round((Number(f.length) || 0) * (Number(f.breadth) || 0)).toLocaleString('en-IN')} Sq.ft
                        </td>
                        <td className="py-2 px-3 text-[#7e578d] text-[11px]">
                          {i === 0 ? 'Ground Floor Plinth Footprint' : `Upper Storey Superstructure (${f.name})`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* SECTION 2: FOOTINGS & COLUMNS */}
          <div id="sec-2" className="rounded-3xl bg-white border border-[#e9dfee] shadow-sm overflow-hidden">
            <button
              onClick={() => toggleSection('sec-2')}
              className="w-full p-5 flex items-center justify-between bg-white hover:bg-[#faf6fc] transition-colors text-left"
            >
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs font-black px-2.5 py-1 rounded-xl bg-[#f3e9f8] text-[#49225B] border border-[#decbe8]">
                  02
                </span>
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-[#2c1837]">
                    2. Footing & Column Substructure Schedule
                  </h3>
                  <p className="text-xs text-[#7e578d]">
                    Excavation, PCC bed, M20 footings & column stubs
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <span className="font-nums font-bold text-sm text-[#49225B]">
                  ₹ {Math.round((estimate.footingTotalCost || 0) + (estimate.colTotalCost || 0) + (estimate.pccTotalCost || 0) + (estimate.excavationLabCost || 0) + (estimate.backfillingLabCost || 0)).toLocaleString('en-IN')}
                </span>
                {openSections['sec-2'] ? <ChevronUp className="w-5 h-5 text-[#7e578d]" /> : <ChevronDown className="w-5 h-5 text-[#7e578d]" />}
              </div>
            </button>

            {openSections['sec-2'] && (
              <div className="p-5 pt-0 border-t border-[#e9dfee] space-y-4 text-xs bg-[#faf6fc]">
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b border-[#e9dfee] text-[#7e578d] font-bold uppercase">
                        <th className="py-2 px-3">Type</th>
                        <th className="py-2 px-3 text-center">Nos</th>
                        <th className="py-2 px-3 text-center">Col Size</th>
                        <th className="py-2 px-3 text-center">Footing Size</th>
                        <th className="py-2 px-3 text-right">Excavation</th>
                        <th className="py-2 px-3 text-right">PCC 1:4:8</th>
                        <th className="py-2 px-3 text-right">Footing M20</th>
                        <th className="py-2 px-3 text-right">Backfill</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e9dfee] font-semibold">
                      {(estimate.itemizedFootings || []).map((row, i) => (
                        <tr key={i} className="hover:bg-white">
                          <td className="py-2 px-3 font-bold text-[#2c1837]">
                            {row.type || `F${i+1}`} / {row.colType || `C${i+1}`}
                          </td>
                          <td className="py-2 px-3 text-center font-nums font-bold">{row.nos}</td>
                          <td className="py-2 px-3 text-center font-nums text-[#7e578d]">{row.colL}' × {row.colB}' × {row.colD}'</td>
                          <td className="py-2 px-3 text-center font-nums text-[#7e578d]">{row.footingL}' × {row.footingB}' × {row.footingD}'</td>
                          <td className="py-2 px-3 text-right font-nums font-bold text-[#2c1837]">{(row.excavationCft || 0).toFixed(1)} CFT</td>
                          <td className="py-2 px-3 text-right font-nums text-[#7e578d]">{(row.pccCft || 0).toFixed(1)} CFT</td>
                          <td className="py-2 px-3 text-right font-nums font-bold text-[#49225B]">{(row.footingConcreteCft || 0).toFixed(1)} CFT</td>
                          <td className="py-2 px-3 text-right font-nums text-[#7e578d]">{(row.backfillingCft || 0).toFixed(1)} CFT</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-2xl bg-white border border-[#e9dfee]">
                  <div>
                    <span className="text-[10px] text-[#7e578d] uppercase block font-bold">Total Excavation</span>
                    <span className="font-nums font-bold text-[#2c1837]">{(estimate.totalExcavationCft || 0).toFixed(1)} CFT</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#7e578d] uppercase block font-bold">Footing Concrete</span>
                    <span className="font-nums font-bold text-[#49225B]">{(estimate.totalFootingConcreteCft || 0).toFixed(1)} CFT</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#7e578d] uppercase block font-bold">Footing Steel</span>
                    <span className="font-nums font-bold text-[#2c1837]">{(estimate.footingRebarKg || 0).toFixed(0)} kg Rebar</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#7e578d] uppercase block font-bold">Column Stubs</span>
                    <span className="font-nums font-bold text-[#49225B]">{(estimate.totalColumnConcreteCft || 0).toFixed(1)} CFT M20</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* SECTION 3: PLINTH BEAMS */}
          <div id="sec-3" className="rounded-3xl bg-white border border-[#e9dfee] shadow-sm overflow-hidden">
            <button
              onClick={() => toggleSection('sec-3')}
              className="w-full p-5 flex items-center justify-between bg-white hover:bg-[#faf6fc] transition-colors text-left"
            >
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs font-black px-2.5 py-1 rounded-xl bg-[#f3e9f8] text-[#49225B] border border-[#decbe8]">
                  03
                </span>
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-[#2c1837]">
                    3. Plinth Beams (Ring & Tie Beams)
                  </h3>
                  <p className="text-xs text-[#7e578d]">
                    Total length: {estimate.totalPbLength || 0} RFT • Master-linked to Basement & Roof Beams
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <span className="font-nums font-bold text-sm text-[#49225B]">
                  ₹ {Math.round((estimate.plinthConcreteTotalCost || 0) + (estimate.plinthExcavationLabCost || 0)).toLocaleString('en-IN')}
                </span>
                {openSections['sec-3'] ? <ChevronUp className="w-5 h-5 text-[#7e578d]" /> : <ChevronDown className="w-5 h-5 text-[#7e578d]" />}
              </div>
            </button>

            {openSections['sec-3'] && (
              <div className="p-5 pt-0 border-t border-[#e9dfee] space-y-3 text-xs bg-[#faf6fc]">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-[#e9dfee] text-[#7e578d] font-bold uppercase">
                      <th className="py-2 px-3">Beam</th>
                      <th className="py-2 px-3 text-right">Length (RFT)</th>
                      <th className="py-2 px-3 text-right">Breadth (ft)</th>
                      <th className="py-2 px-3 text-right">Depth (ft)</th>
                      <th className="py-2 px-3 text-right">Concrete (CFT)</th>
                      <th className="py-2 px-3 text-right">Steel (kg)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e9dfee] font-semibold">
                    {(estimate.itemizedPlinthBeams || []).map((pb, i) => (
                      <tr key={i} className="hover:bg-white">
                        <td className="py-2 px-3 font-bold text-[#2c1837]">
                          {pb.name || `PB${i+1}`}
                          {pb.name === 'PB1' && <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-[#f3e9f8] text-[#49225B] font-normal">Auto Linked</span>}
                        </td>
                        <td className="py-2 px-3 text-right font-nums font-bold text-[#2c1837]">{pb.length} RFT</td>
                        <td className="py-2 px-3 text-right font-nums">{pb.breadth} ft</td>
                        <td className="py-2 px-3 text-right font-nums">{pb.depth} ft</td>
                        <td className="py-2 px-3 text-right font-nums font-bold text-[#49225B]">{(pb.concreteCft || 0).toFixed(2)} CFT</td>
                        <td className="py-2 px-3 text-right font-nums text-[#2c1837]">{(pb.steelKg || 0).toFixed(1)} kg</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* SECTION 4: BASEMENT FLYASH & FILLING */}
          <div id="sec-4" className="rounded-3xl bg-white border border-[#e9dfee] shadow-sm overflow-hidden">
            <button
              onClick={() => toggleSection('sec-4')}
              className="w-full p-5 flex items-center justify-between bg-white hover:bg-[#faf6fc] transition-colors text-left"
            >
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs font-black px-2.5 py-1 rounded-xl bg-[#f3e9f8] text-[#49225B] border border-[#decbe8]">
                  04
                </span>
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-[#2c1837]">
                    4. Basement Masonry & Plinth Filling
                  </h3>
                  <p className="text-xs text-[#7e578d]">
                    Flyash bricks, 2-side plastering, gravel filling & flooring PCC
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <span className="font-nums font-bold text-sm text-[#49225B]">
                  ₹ {Math.round((estimate.basementBrickworkTotalCost || 0) + (estimate.basementPlasterTotalCost || 0) + (estimate.basementGravelTotalCost || 0) + (estimate.basementMsandMatCost || 0) + (estimate.flooringPccTotalCost || 0)).toLocaleString('en-IN')}
                </span>
                {openSections['sec-4'] ? <ChevronUp className="w-5 h-5 text-[#7e578d]" /> : <ChevronDown className="w-5 h-5 text-[#7e578d]" />}
              </div>
            </button>

            {openSections['sec-4'] && (
              <div className="p-5 pt-0 border-t border-[#e9dfee] space-y-3 text-xs bg-[#faf6fc]">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-2xl bg-white border border-[#e9dfee] space-y-1">
                    <span className="text-[10px] text-[#7e578d] uppercase font-bold block">Flyash Bricks</span>
                    <span className="text-base font-black font-nums text-[#49225B]">{(estimate.basementFlyashBricksNos || 0).toLocaleString('en-IN')} Nos</span>
                    <span className="text-[11px] text-[#7e578d] block">Vol: {(estimate.basementBrickworkCft || 0).toFixed(1)} CFT</span>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-white border border-[#e9dfee] space-y-1">
                    <span className="text-[10px] text-[#7e578d] uppercase font-bold block">Basement Plastering</span>
                    <span className="text-base font-black font-nums text-[#2c1837]">{(estimate.basementPlasteringSqft || 0).toFixed(1)} Sq.ft</span>
                    <span className="text-[11px] text-[#7e578d] block">Both Sides in CM 1:6</span>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-white border border-[#e9dfee] space-y-1">
                    <span className="text-[10px] text-[#7e578d] uppercase font-bold block">Gravel Filling</span>
                    <span className="text-base font-black font-nums text-[#49225B]">{(estimate.basementGravelCft || 0).toFixed(1)} CFT</span>
                    <span className="text-[11px] text-[#7e578d] block">Net Area: {Math.round(estimate.netBasementArea || 0)} Sq.ft</span>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-white border border-[#e9dfee] space-y-1">
                    <span className="text-[10px] text-[#7e578d] uppercase font-bold block">Flooring PCC (1:4:8)</span>
                    <span className="text-base font-black font-nums text-[#2c1837]">{(estimate.flooringPccSqft || 0).toFixed(1)} Sq.ft</span>
                    <span className="text-[11px] text-[#7e578d] block">Underbed for Tiles</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* SECTION 5: SUPERSTRUCTURE BRICKWORK */}
          <div id="sec-5" className="rounded-3xl bg-white border border-[#e9dfee] shadow-sm overflow-hidden">
            <button
              onClick={() => toggleSection('sec-5')}
              className="w-full p-5 flex items-center justify-between bg-white hover:bg-[#faf6fc] transition-colors text-left"
            >
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs font-black px-2.5 py-1 rounded-xl bg-[#f3e9f8] text-[#49225B] border border-[#decbe8]">
                  05
                </span>
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-[#2c1837]">
                    5. Superstructure Brickwork (Red Chamber 9" & 4.5")
                  </h3>
                  <p className="text-xs text-[#7e578d]">
                    {(estimate.chamberBricksNos || 0).toLocaleString('en-IN')} Chamber Bricks • Openings deducted automatically
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <span className="font-nums font-bold text-sm text-[#49225B]">
                  ₹ {Math.round(estimate.chamberBrickworkTotalCost || 0).toLocaleString('en-IN')}
                </span>
                {openSections['sec-5'] ? <ChevronUp className="w-5 h-5 text-[#7e578d]" /> : <ChevronDown className="w-5 h-5 text-[#7e578d]" />}
              </div>
            </button>

            {openSections['sec-5'] && (
              <div className="p-5 pt-0 border-t border-[#e9dfee] space-y-3 text-xs bg-[#faf6fc]">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-2xl bg-white border border-[#e9dfee]">
                  <div>
                    <span className="text-[10px] text-[#7e578d] uppercase block font-bold">Gross Wall Vol</span>
                    <span className="font-nums font-bold text-[#2c1837]">{(estimate.grossWallVolumeCft || 0).toFixed(1)} CFT</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#7e578d] uppercase block font-bold">Openings Deduction</span>
                    <span className="font-nums font-bold text-red-600">-{(estimate.totalDeductionsVolumeCft || 0).toFixed(1)} CFT</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#7e578d] uppercase block font-bold">Net Masonry Vol</span>
                    <span className="font-nums font-bold text-[#49225B]">{(estimate.netBrickworkCft || 0).toFixed(1)} CFT</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#7e578d] uppercase block font-bold">Total Red Bricks</span>
                    <span className="font-nums font-bold text-[#2c1837]">{(estimate.chamberBricksNos || 0).toLocaleString('en-IN')} Nos</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* SECTIONS 6 to 15 (Streamlined Collapsible Accordions) */}
          {[
            { id: 'sec-6', no: '06', title: '6. Plastering Work (Ceiling & Walls)', cost: Math.round((estimate.ceilingPlasterTotalCost || 0) + (estimate.wallPlasterTotalCost || 0)), desc: `Ceiling ${(estimate.totalCeilingSqft || 0).toFixed(0)} Sq.ft + Inner/Outer Walls` },
            { id: 'sec-7', no: '07', title: '7. Sill Beam, Lintel, Basement Belt & Lofts RCC', cost: Math.round((estimate.sillTotalCost || 0) + (estimate.lintelTotalCost || 0) + (estimate.basementBeltTotalCost || 0) + (estimate.loftsTotalCost || 0)), desc: `Lintel ${estimate.lintelLen || 0} RFT • Sill ${estimate.sillLen || 0} RFT • Basement belt ${estimate.basementBeltLen || 0} RFT` },
            { id: 'sec-8', no: '08', title: '8. Tiles & Granite Work', cost: Math.round(estimate.totalTilesCost || 0), desc: `Living/Bed ${Math.round(estimate.tileFlooringSqft || 0)} Sq.ft, Dadoing & Kitchen Counter` },
            { id: 'sec-9', no: '09', title: '9. Doors & Windows Joinery', cost: Math.round(estimate.totalJoineryCost || 0), desc: `${estimate.itemizedJoinery?.length || 5} Fixture types (Main Teak, Room, UPVC)` },
            { id: 'sec-10', no: '10', title: '10. Roof Slab & Roof Beams Concrete (M20)', cost: Math.round(estimate.totalRoofConcreteCost || 0), desc: `5" Slab ${estimate.roofSlabArea || 0} Sq.ft • Concrete ${(estimate.totalRoofConcreteVolumeCft || 0).toFixed(1)} CFT` },
            { id: 'sec-11', no: '11', title: '11. Painting Work (Inner, Outer, Ceiling)', cost: Math.round(estimate.totalPaintingCost || 0), desc: `Apex Weatherproof Exterior + Interior Premium Emulsion` },
            { id: 'sec-12', no: '12', title: '12. Staircase Works (Brick Steps & Granite)', cost: Math.round(estimate.totalStaircaseCost || 0), desc: `${estimate.scStepsCount || 18} Steps, 6" Waist slab & SS 304 handrail` },
            { id: 'sec-13', no: '13', title: '13. Electrical & Plumbing Works', cost: Math.round(estimate.electricalTotalCost || 0), desc: `Turnkey MEP @ ₹${rates.electricalPlumbingRate || 200}/sq.ft` },
            { id: 'sec-14', no: '14', title: '14. Terrace Weathering & Surkhi Course', cost: Math.round(estimate.terraceSurkhiTotalCost || 0), desc: `3" Chips concrete bed ${(estimate.terraceSurkhiSqft || 0).toFixed(0)} Sq.ft` },
            { id: 'sec-15', no: '15', title: '15. Additional External Infrastructure', cost: Math.round(estimate.totalAdditionalCost || 0), desc: `UG Sump, Septic tank, Compound wall, Ramp, Gate & Setback PCC` },
          ].map((sec) => (
            <div key={sec.id} id={sec.id} className="rounded-3xl bg-white border border-[#e9dfee] shadow-sm overflow-hidden">
              <button
                onClick={() => toggleSection(sec.id)}
                className="w-full p-5 flex items-center justify-between bg-white hover:bg-[#faf6fc] transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs font-black px-2.5 py-1 rounded-xl bg-[#f3e9f8] text-[#49225B] border border-[#decbe8]">
                    {sec.no}
                  </span>
                  <div>
                    <h3 className="font-bold text-sm sm:text-base text-[#2c1837]">
                      {sec.title}
                    </h3>
                    <p className="text-xs text-[#7e578d]">
                      {sec.desc}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-nums font-bold text-sm text-[#49225B]">
                    ₹ {sec.cost.toLocaleString('en-IN')}
                  </span>
                  {openSections[sec.id] ? <ChevronUp className="w-5 h-5 text-[#7e578d]" /> : <ChevronDown className="w-5 h-5 text-[#7e578d]" />}
                </div>
              </button>

              {openSections[sec.id] && (
                <div className="p-5 pt-0 border-t border-[#e9dfee] space-y-3 text-xs bg-[#faf6fc]">
                  <div className="p-4 rounded-2xl bg-white border border-[#e9dfee] flex items-center justify-between">
                    <div>
                      <span className="font-bold text-[#2c1837] block text-sm">{sec.title}</span>
                      <span className="text-[#7e578d]">{sec.desc}</span>
                    </div>
                    <div className="text-right font-nums font-bold text-base text-[#49225B]">
                      ₹ {sec.cost.toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}

        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 3: ITEMIZED CIVIL BOQ (PROFESSIONAL & CLEAN) */}
      {/* ============================================================== */}
      {activeTab === 'boq' && (
        <div className="p-6 rounded-3xl bg-white border border-[#e9dfee] shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#e9dfee]">
            <div>
              <h3 className="text-base font-black text-[#2c1837]">
                Itemized Bill of Quantities (Civil BOQ) & Margin Breakup
              </h3>
              <p className="text-xs text-[#7e578d]">
                Enter unit costs and select a markup. Rate = Cost + markup, Amount = Rate × Quantity.
              </p>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" onClick={handleDownloadBoq} disabled={pdfBusy}
                className="rounded-xl border border-[#49225B] px-4 py-2 text-xs font-bold text-[#49225B] disabled:opacity-50">
                {pdfBusy ? 'Preparing PDF…' : 'Download PDF'}
              </button>
              <button type="button" onClick={saveBoqRates} disabled={(!rateDirty && !marginDirty) || rateSaving}
                className="rounded-xl bg-[#49225B] px-4 py-2 text-xs font-bold text-white disabled:opacity-50">
                {rateSaving ? 'Saving…' : 'Save BOQ rates'}
              </button>
            </div>
          </div>
          {rateStatus && <p role="status" className="text-xs text-[#49225B]">{rateStatus}</p>}
          {pdfError && <p role="alert" className="text-xs text-red-700">{pdfError}</p>}

          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3 text-xs">
            {[5, 8, 10, 12, 20, 25].map((pct) => {
              const simTotal = (estimate.boqSchedule || []).reduce((sum, row) => sum + priceBoqRow(row, pct).amount, 0);
              const simRate = builtupSqft > 0 ? simTotal / builtupSqft : 0;
              const isCurrent = marginPct === pct;
              return (
                <button type="button" aria-pressed={isCurrent} disabled={rateSaving}
                  key={pct}
                  onClick={() => { setMarginDraft(pct); setMarginDirty(true); setRateStatus(''); }}
                  className={`p-3 rounded-2xl border text-left ${
                    isCurrent ? 'bg-emerald-50 border-emerald-300' : 'bg-[#faf6fc] border-[#e9dfee]'
                  }`}
                >
                  <div className="text-[#7e578d] font-bold">{pct}% Margin {isCurrent ? '(Active)' : ''}</div>
                  <div className="text-sm font-black text-[#2c1837] font-nums mt-0.5">
                    ₹ {Math.round(simTotal).toLocaleString('en-IN')}
                  </div>
                  <div className="text-[10px] text-[#49225B] font-semibold mt-0.5">
                    ₹ {Math.round(simRate).toLocaleString('en-IN')} / sq.ft
                  </div>
                </button>
              );
            })}
          </div>

          <div className="overflow-x-auto text-xs">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-[#e9dfee] text-[#7e578d] font-bold uppercase bg-[#faf6fc]">
                  <th className="py-3 px-3">Item #</th>
                  <th className="py-3 px-3">Description of Work</th>
                  <th className="py-3 px-3 text-center">Unit</th>
                  <th className="py-3 px-3 text-right">Quantity</th>
                  <th className="py-3 px-3 text-right">Cost (₹/unit)</th>
                  <th className="py-3 px-3 text-right">Rate (₹)</th>
                  <th className="py-3 px-3 text-right">Amount (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e9dfee] font-semibold">
                {groupBoqBySection(estimate.boqSchedule || []).map((section) => (
                  <React.Fragment key={section.title}>
                    <tr className="bg-[#f3e9f8]/80 border-y border-[#dfcee9]">
                      <td colSpan="6" className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-[#49225B] text-white text-[10px] font-black">
                            {section.sectionIndex}
                          </span>
                          <span className="text-xs font-black text-[#49225B] uppercase tracking-wide">
                            {section.title}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white text-[#49225B] border border-[#dfcee9]">
                            {section.items.length} {section.items.length === 1 ? 'item' : 'items'}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-nums text-xs font-black text-[#49225B]">
                        ₹ {section.items.reduce((sum, row) => sum + row.pricing.amount, 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                      </td>
                    </tr>
                    {section.items.map((item, idx) => (
                      <tr key={`${section.sectionIndex}-${item.sno || idx}`} className="hover:bg-[#faf6fc]">
                        <td className="py-2.5 px-3 font-nums font-bold text-[#7e578d]">{item.sno || idx + 1}</td>
                        <td className="py-2.5 px-3 font-bold text-[#2c1837]">
                          {item.item}
                          {item.spec && <span className="block text-[11px] font-normal text-[#7e578d]">{item.spec}</span>}
                        </td>
                        <td className="py-2.5 px-3 text-center uppercase font-bold text-[#7e578d]">{item.unit}</td>
                        <td className="py-2.5 px-3 text-right font-nums font-bold text-[#2c1837]">
                          {typeof item.qty === 'number' ? item.qty.toLocaleString('en-IN', { maximumFractionDigits: 2 }) : item.qty}
                        </td>
                        <td className="py-2.5 px-3 text-right font-nums text-[#7e578d]">
                          <div className="flex items-center justify-end gap-1">
                            <span>₹</span>
                            <input type="number" min="0" step="0.01" aria-label={`Cost for ${item.item}`}
                              disabled={rateSaving}
                              value={rateDraft[item.rateKey] ?? item.pricing.cost}
                              placeholder="0"
                              onChange={event => changeBoqRate(item.rateKey, event.target.value)}
                              onBlur={() => { if (rateDraft[item.rateKey] === '') resetBoqRate(item.rateKey); }}
                              className="w-24 rounded-lg border border-[#dfcee9] bg-white px-2 py-1.5 text-right text-[#49225B] focus:border-[#6e3482] focus:outline-none" />
                            {rateDraft[item.rateKey] !== undefined && <button type="button" disabled={rateSaving}
                              aria-label={`Reset cost for ${item.item}`} title="Reset to calculated cost"
                              onClick={() => resetBoqRate(item.rateKey)} className="px-1 text-sm">↺</button>}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-nums text-[#7e578d]">
                          ₹ {item.pricing.rate.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-2.5 px-3 text-right font-nums font-black text-[#49225B]">
                          ₹ {item.pricing.amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}
                  </React.Fragment>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-[#e9dfee] bg-[#faf6fc] font-bold">
                  <td colSpan="6" className="py-3 px-3 text-right text-[#7e578d]">Total Direct Works Cost:</td>
                  <td className="py-3 px-3 text-right font-nums text-base font-black text-[#2c1837]">
                    ₹ {(estimate.totalDirectCost || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
                <tr className="bg-[#faf6fc] font-bold">
                  <td colSpan="6" className="py-2 px-3 text-right text-[#49225B]">Contractor Markup ({marginPct}%, included in rates):</td>
                  <td className="py-2 px-3 text-right font-nums text-sm font-black text-[#49225B]">
                    ₹ {(estimate.contractorMarkup || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
                <tr className="border-t border-[#e9dfee] bg-[#f3e9f8] font-black">
                  <td colSpan="6" className="py-3 px-3 text-right text-[#49225B] uppercase tracking-wider">Grand Project BOQ Total:</td>
                  <td className="py-3 px-3 text-right font-nums text-lg font-black text-[#49225B]">
                    ₹ {totalCost.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 4: MATERIALS BILL OF MATERIALS (BOM) */}
      {/* ============================================================== */}
      {activeTab === 'cost-boq' && <CostBreakdownBoq schedule={estimate.boqSchedule || []}
        onDownloadPdf={handleDownloadLabourBoq} pdfBusy={labourPdfBusy} pdfError={labourPdfError}
        civilSummary={estimate.civilLabourSummary} civilRate={civilRateDraft} onCivilRateChange={changeCivilRate}
        marginPct={marginDraft} builtupArea={builtupSqft} marginDirty={marginDirty}
        onMarginChange={pct => { setMarginDraft(pct); setMarginDirty(true); setRateStatus(''); }}
        groupSummary={estimate.groupLabourSummary} groupRates={groupLabourRates} onGroupChange={changeGroupLabour}
        activityRates={activityLabourRates} onActivityRateChange={changeActivityLabourRate}
        onSaveCivilRate={saveCivilRate} civilDirty={civilRateDirty} civilSaving={civilRateSaving} civilStatus={civilRateStatus} />}

      {activeTab === 'materials' && (
        <div className="p-6 rounded-3xl bg-white border border-[#e9dfee] shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#e9dfee]">
            <div>
              <h3 className="text-base font-black text-[#2c1837]">
                Materials Requisition & Takeoff (BOM)
              </h3>
              <p className="text-xs text-[#7e578d]">
                Cement, M-Sand, P-Sand, 20mm Blue Metal, and Rebar steel takeoff
              </p>
            </div>
          </div>

          {/* Section-wise Itemized BOM (Excel 11.BOQ: BOM-BILL OF MATERIALS) */}
          <div className="space-y-2">
            <h4 className="text-xs font-black uppercase tracking-wider text-[#49225B]">
              Item-Wise Bill of Materials (Section-Wise)
            </h4>
            {bomSaving && <p role="status" className="text-xs text-[#49225B]">Saving material selection…</p>}
            {bomSaveError && <p role="alert" className="text-xs text-red-700">{bomSaveError} Selection was reverted.</p>}
            <BomDetailedTable
              bomDetailed={estimate.bomDetailed || []}
              materialsCatalog={materialsCatalog}
              materialSelections={bomMatSel}
              onSelectMaterial={handleBomMaterialSelect}
              disabled={bomSaving}
            />
          </div>

          <div className="space-y-2 pt-2">
            <h4 className="text-xs font-black uppercase tracking-wider text-[#7e578d]">
              Consolidated Raw Material Summary
            </h4>
            <div className="overflow-x-auto text-xs">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-[#e9dfee] text-[#7e578d] font-bold uppercase bg-[#faf6fc]">
                  <th className="py-3 px-3">Material Name & Specification</th>
                  <th className="py-3 px-3 text-center">Unit</th>
                  <th className="py-3 px-3 text-right">Computed Quantity</th>
                  <th className="py-3 px-3 text-right">Unit Rate (₹)</th>
                  <th className="py-3 px-3 text-right">Total Material Cost (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e9dfee] font-semibold">
                {(estimate.bomSummary || []).map((item, idx) => (
                  <tr key={idx} className="hover:bg-[#faf6fc]">
                    <td className="py-2.5 px-3 font-bold text-[#2c1837]">
                      {item.name}
                      {item.spec && <span className="block text-[11px] font-normal text-[#7e578d]">{item.spec}</span>}
                      {item.subNote && <span className="block text-[11px] font-normal text-[#49225B]">{item.subNote}</span>}
                    </td>
                    <td className="py-2.5 px-3 text-center uppercase font-bold text-[#7e578d]">{item.unit}</td>
                    <td className="py-2.5 px-3 text-right font-nums font-bold text-[#2c1837]">
                      {typeof item.qty === 'number' ? item.qty.toLocaleString('en-IN', { maximumFractionDigits: 1 }) : item.qty}
                    </td>
                    <td className="py-2.5 px-3 text-right font-nums text-[#7e578d]">
                      ₹ {item.rate}
                    </td>
                    <td className="py-2.5 px-3 text-right font-nums font-black text-[#49225B]">
                      ₹ {Math.round(item.amount || 0).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 5: CLIENT QUOTATION (PRINT / PDF READY)                    */}
      {/* ============================================================== */}
      {activeTab === 'annex-b-2' && <AnnexMeasurementView estimate={estimate} textOverrides={annexText} onTextChange={updateAnnexText}
        onSave={saveRemarks} saving={remarksSaving} status={remarksStatus} />}
      {activeTab === 'annex-b' && (
        <AnnexView project={project} schedule={estimate.boqSchedule || []} detailed={activeTab === 'annex-b-2'}
          textOverrides={annexText} onTextChange={updateAnnexText}
          onSave={saveRemarks} saving={remarksSaving} status={remarksStatus} />
      )}

      {activeTab === 'quotation' && (
        <FoundationQuotationView
          estimate={estimate}
          rates={rates}
          projectInfo={{
            projectCode: project.project_code || project.projectCode || 'RMC/PRJ-01',
            clientName: project.client_name || estimateData?.builtup?.clientName || 'Client',
            siteLocation: project.site_address || estimateData?.builtup?.siteLocation || '',
            quoteDate: new Date().toLocaleDateString('en-IN'),
          }}
        />
      )}
    </div>
  );
}
