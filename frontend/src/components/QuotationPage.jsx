import { MetricBars } from './PortfolioShowcase';
import { useState, useEffect, useMemo } from 'react';
import {
  FileText,
  Search,
  Eye,
  Printer,
  Upload,
  ArrowLeft,
  Building2,
  MapPin,
  Image as ImageIcon,
  X,
} from 'lucide-react';
import { fetchProjects, fetchProjectById } from '../api/rmcApi';
import { calculateCivilEstimateComplete } from '../utils/calculator';
import { DEFAULT_RATES } from '../data/initialData';
import rmcLogo from '../assets/logo-rmc.png';

function numberToIndianWords(num) {
  const n = Math.round(Number(num) || 0);
  if (n <= 0) return 'Rupees Zero Only';
  const a = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen',
  ];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const twoDigits = (x) => (x < 20 ? a[x] : `${b[Math.floor(x / 10)]}${x % 10 ? ' ' + a[x % 10] : ''}`);
  const threeDigits = (x) => {
    const h = Math.floor(x / 100);
    const rem = x % 100;
    return `${h ? a[h] + ' Hundred' : ''}${h && rem ? ' ' : ''}${rem ? twoDigits(rem) : ''}`;
  };
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor(n / 100000) % 100;
  const thousand = Math.floor(n / 1000) % 100;
  const rest = n % 1000;
  const parts = [];
  if (crore) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (rest) parts.push(threeDigits(rest));
  return `Rupees ${parts.join(' ')} Only`;
}

export function QuotationPage({ materialsCatalog = [] }) {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedProject, setSelectedProject] = useState(null);
  const [loadingProposal, setLoadingProposal] = useState(false);
  const [elevationImage, setElevationImage] = useState(null);
  const [proposalError, setProposalError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [uploadError, setUploadError] = useState('');

  useEffect(() => {
    fetchProjects()
      .then((res) => {
        if (res?.success && Array.isArray(res.data)) {
          setProjects(res.data);
        }
      })
      .catch((err) => {
        setLoadError(err.message || 'Could not load saved estimates.');
        console.error('Failed to load projects:', err);
      })
      .finally(() => setLoading(false));
  }, []);

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        (p.title || '').toLowerCase().includes(q) ||
        (p.client_name || '').toLowerCase().includes(q) ||
        (p.project_code || '').toLowerCase().includes(q) ||
        (p.site_address || '').toLowerCase().includes(q)
    );
  }, [projects, search]);
  const quotationValue = projects.reduce((sum, project) => sum + (Number(project.total_cost) || 0), 0);
  const quoteArea = projects.reduce((sum, project) => sum + (Number(project.total_builtup_sqft) || 0), 0);
  const quoteAverageRate = quoteArea > 0 ? quotationValue / quoteArea : 0;

  const handleViewProposal = async (proj) => {
    setProposalError('');
    setLoadingProposal(true);
    try {
      const res = await fetchProjectById(proj.id);
      const project = res?.success && res.data ? res.data : null;
      const rawEstimate = project?.estimate_data || project?.estimateData;
      const rawRates = project?.schedule_rates || project?.scheduleRates;
      if (!project || !rawEstimate) throw new Error('Could not load the complete estimate. Please retry before creating a proposal.');
      const estimateData = typeof rawEstimate === 'string' ? JSON.parse(rawEstimate) : rawEstimate;
      const scheduleRates = typeof rawRates === 'string' ? JSON.parse(rawRates) : (rawRates || {});
      if (!estimateData || typeof estimateData !== 'object' || Array.isArray(estimateData) ||
          !scheduleRates || typeof scheduleRates !== 'object' || Array.isArray(scheduleRates)) {
        throw new Error('This project contains invalid estimate data and cannot be quoted.');
      }
      setSelectedProject({ ...project, estimate_data: estimateData, schedule_rates: scheduleRates });
    } catch (error) {
      setProposalError(error instanceof SyntaxError
        ? 'This project contains malformed estimate data and cannot be quoted.'
        : (error.message || 'Could not load the complete estimate. Please retry.'));
    } finally {
      setLoadingProposal(false);
    }
  };

  const handleElevationUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    if (!file.type.startsWith('image/')) {
      setUploadError('Choose an image file for the proposal elevation.');
      e.target.value = '';
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setUploadError('The elevation image must be 8 MB or smaller.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setElevationImage(reader.result);
    };
    reader.onerror = () => setUploadError('Could not read this image. Please choose another file.');
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Proposal View
  if (selectedProject) {
    const rawEst = selectedProject.estimate_data || selectedProject.estimateData || {};
    const estimateData = typeof rawEst === 'string' ? JSON.parse(rawEst) : rawEst;
    const rawRates = selectedProject.schedule_rates || selectedProject.scheduleRates || {};
    const rates = { ...DEFAULT_RATES, ...(typeof rawRates === 'string' ? JSON.parse(rawRates) : rawRates) };
    const estimate = calculateCivilEstimateComplete(estimateData, rates, materialsCatalog);

    const builtupSqft = Math.round(estimate.totalBuiltupArea || selectedProject.total_builtup_sqft || 0);
    const gfLength = estimate.gfLength || 0;
    const gfBreadth = estimate.gfBreadth || 0;
    const buildingSizeText =
      gfLength > 0 && gfBreadth > 0
        ? `${gfLength} ft × ${gfBreadth} ft (${builtupSqft.toLocaleString('en-IN')} sq.ft)`
        : `${builtupSqft.toLocaleString('en-IN')} sq.ft`;

    const buildingAmount = Math.round(estimate.buildingEstimate || 0);
    const additionalAmount = Math.round(estimate.totalAdditionalCost || 0);
    const grandTotal = Math.round(estimate.grandTotalCost || buildingAmount + additionalAmount);
    const buildingRateSqft = builtupSqft > 0 ? Math.round(buildingAmount / builtupSqft) : 0;
    const grandRateSqft = builtupSqft > 0 ? Math.round(grandTotal / builtupSqft) : 0;
    const clientName = selectedProject.client_name || estimateData?.builtup?.clientName || 'Valued Client';
    const siteLocation = selectedProject.site_address || estimateData?.builtup?.siteLocation || 'Site Location';
    const todayStr = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' });
    const additionalItems = estimate.itemizedAdditional || [];

    return (
      <div className="space-y-4 text-left">
        {/* Action Toolbar (hidden on print) */}
        <div className="no-print p-3.5 sm:p-4 rounded-2xl bg-white border border-[#e9dfee] shadow-sm flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => { setSelectedProject(null); setProposalError(''); }}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#f5edf9] hover:bg-[#e9dfee] text-[#2c1837] text-xs font-bold transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Quotations</span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 text-xs font-bold cursor-pointer transition-colors">
              <Upload className="w-4 h-4" />
              <span>{elevationImage ? 'Change Elevation Image' : 'Add Elevation Image'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleElevationUpload}
                className="hidden"
              />
            </label>
            {elevationImage && (
              <button
                type="button"
                onClick={() => setElevationImage(null)}
                className="p-2 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 text-xs"
                title="Remove elevation image"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#49225B] hover:bg-[#6E3482] text-white text-xs font-extrabold shadow-sm transition-all"
            >
              <Printer className="w-4 h-4" />
              <span>Download / Print PDF</span>
            </button>
          </div>
        </div>

        {uploadError && <div role="alert" className="no-print rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{uploadError}</div>}

        {/* Printable Proposal Document */}
        <div className="space-y-6 max-w-4xl mx-auto">
          {/* PAGE 1: COVER & CONCEPT PROPOSAL */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-10 shadow-sm space-y-6 print:border-none print:shadow-none print:p-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <img src={rmcLogo} alt="RMC Groups" className="w-16 h-16 object-contain" />
                <div>
                  <div className="text-lg font-black text-purple-900">RMC Groups</div>
                  <div className="text-[11px] text-slate-500 font-semibold">Master of consistency and quality • ISO 9001 : 2015</div>
                </div>
              </div>
              <div className="sm:text-right">
                <h1 className="text-xl sm:text-2xl font-black text-purple-900 uppercase tracking-tight">
                  {selectedProject.title} PROPOSAL
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  {selectedProject.project_type || 'RCC Concrete Roof Building'} | Architectural Concept & Project Brief
                </p>
                <p className="text-xs font-bold text-slate-700 mt-2">Prepared by: RMC Groups</p>
                <p className="text-xs text-slate-600">Project location: {siteLocation}</p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border border-slate-300">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-bold uppercase">
                    <th className="py-2.5 px-3 border border-slate-300 text-left">Client</th>
                    <th className="py-2.5 px-3 border border-slate-300 text-left">Project</th>
                    <th className="py-2.5 px-3 border border-slate-300 text-left">Building Size</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="font-bold text-slate-900">
                    <td className="py-3 px-3 border border-slate-300">
                      {clientName}
                      <span className="block font-normal text-slate-600">{siteLocation}</span>
                    </td>
                    <td className="py-3 px-3 border border-slate-300">{selectedProject.title}</td>
                    <td className="py-3 px-3 border border-slate-300">{buildingSizeText}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Uploaded Elevation / Concept Image */}
            {elevationImage ? (
              <div className="border-2 border-purple-200 rounded-2xl overflow-hidden bg-slate-50 p-2">
                <img
                  src={elevationImage}
                  alt="Elevation & Architectural Concept"
                  className="w-full max-h-[420px] object-contain mx-auto rounded-xl"
                />
              </div>
            ) : (
              <div className="no-print border-2 border-dashed border-purple-200 rounded-2xl p-8 text-center bg-purple-50/40">
                <ImageIcon className="w-8 h-8 text-purple-400 mx-auto mb-2" />
                <p className="text-xs font-bold text-purple-900">No Elevation Image Attached Yet</p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Click <b>Add Elevation Image</b> above to attach the architectural concept/elevation drawing into this PDF proposal.
                </p>
              </div>
            )}

            <div className="space-y-1.5 pt-2">
              <h2 className="text-xs font-black uppercase text-purple-900 tracking-wider">Project Design Intent</h2>
              <p className="text-xs text-slate-700 leading-relaxed">
                A functional {buildingSizeText} {selectedProject.project_type || 'RCC Framed Structure'} concept prepared for {clientName} at {siteLocation}.
              </p>
              <p className="text-[11px] text-slate-500 pt-1">
                Prepared date: {todayStr} | Status: {selectedProject.status || 'Concept proposal, subject to final drawings and approvals'}
              </p>
            </div>
          </div>

          {/* PAGE 2: PROJECT BRIEF & WORK COMPONENTS */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-10 shadow-sm space-y-6 print:break-before-page print:border-none print:shadow-none print:p-4">
            <div className="space-y-3">
              <h2 className="text-sm font-black text-purple-900 uppercase">01 | Project Brief & Design Basis</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border border-slate-300">
                  <thead>
                    <tr className="bg-purple-950 text-white font-bold uppercase">
                      <th className="py-2 px-3 border border-slate-300 text-left w-1/3">Item</th>
                      <th className="py-2 px-3 border border-slate-300 text-left">Proposed Design Basis</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      ['Building footprint', buildingSizeText],
                      ['Plinth level', `${estimate.bsmHeight || 3} ft above Natural Ground Level (NGL)`],
                      ['Roof', 'RCC flat concrete roof; M20 Grade Concrete'],
                      ['Column arrangement', `${estimate.totalColumnsCount || 0} RCC Isolated Columns as per structural design`],
                      ['Masonry', 'First class burnt clay chamber bricks / Flyash bricks in CM 1:6'],
                    ].map(([k, v]) => (
                      <tr key={k} className="even:bg-slate-50">
                        <td className="py-2 px-3 border border-slate-300 font-bold text-slate-800">{k}</td>
                        <td className="py-2 px-3 border border-slate-300 text-slate-700">{v}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-sm font-black text-purple-900 uppercase">02 | Proposed Work Components</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border border-slate-300">
                  <thead>
                    <tr className="bg-purple-950 text-white font-bold uppercase">
                      <th className="py-2 px-3 border border-slate-300 text-left w-1/3">Work Package</th>
                      <th className="py-2 px-3 border border-slate-300 text-left">Description</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      ['Site & foundation', 'Site setting-out, excavation, PCC 1:4:8, isolated footings & backfilling.'],
                      ['RCC frame', 'Footings, columns, plinth beams, sill/lintel beams, roof beams & slab reinforcement.'],
                      ['Plinth & floor', 'Raised plinth, gravel filling, 4" M-sand bed, flooring PCC & vitrified tile/granite finishes.'],
                      ['Masonry & finishes', 'Wall masonry, internal/external plastering, joinery & painting works.'],
                      ['Roof & rainwater', 'RCC roof slab with terrace surkhi weathering course & waterproofing.'],
                    ].map(([k, v]) => (
                      <tr key={k} className="even:bg-slate-50">
                        <td className="py-2 px-3 border border-slate-300 font-bold text-slate-800">{k}</td>
                        <td className="py-2 px-3 border border-slate-300 text-slate-700">{v}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <h2 className="text-sm font-black text-purple-900 uppercase">03 | Client Review & Approval</h2>
              <table className="w-full text-xs border border-slate-300">
                <thead>
                  <tr className="bg-purple-950 text-white font-bold uppercase">
                    <th className="py-2 px-3 border border-slate-300 text-left w-1/2">For RMC Groups</th>
                    <th className="py-2 px-3 border border-slate-300 text-left w-1/2">Client Acceptance</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="py-6 px-3 border border-slate-300 text-slate-700">
                      Authorized Signatory: _______________________<br /><br />
                      Date: _______________________
                    </td>
                    <td className="py-6 px-3 border border-slate-300 text-slate-700">
                      Name / Signature: _______________________<br /><br />
                      Date: _______________________
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* PAGE 3: APPENDIX A — DETAILED SPECIFICATION & ESTIMATE */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-10 shadow-sm space-y-5 print:break-before-page print:border-none print:shadow-none print:p-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-300 pb-4">
              <div className="text-xs text-slate-800 space-y-0.5">
                <div className="font-black text-sm text-slate-900">Rtn.Er.M.JAHIR HUSSAIN.M.E., (Structural Engg.,)</div>
                <div className="font-bold">RM CONSTRUCTION,</div>
                <div>Building Doctor Complex, L.F Main Road, Opp to Ganipriya Mahal, Uthamapalayam-625533</div>
                <div>Mobile : 9489141122, 9111493336</div>
              </div>
              <img src={rmcLogo} alt="RMC Groups" className="w-16 h-16 object-contain shrink-0" />
            </div>

            <div className="text-xs font-semibold text-slate-800">
              Following is the Quote To Construct <b>{selectedProject.title}</b> for <b>{clientName} — {siteLocation}</b>.
              The Work Details for the quoted Rate is mentioned below as on {todayStr}.
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border border-slate-400">
                <thead>
                  <tr className="bg-sky-200/80 text-slate-900 font-black">
                    <th className="py-2 px-2 border border-slate-400 text-center w-12">S.No</th>
                    <th className="py-2 px-3 border border-slate-400 text-left w-1/4">Nature Of Work</th>
                    <th className="py-2 px-3 border border-slate-400 text-left">Description</th>
                    <th className="py-2 px-3 border border-slate-400 text-right w-36">Price If applicable</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['1', 'Type of Structure', 'Framed Structure As per Structural Design', ''],
                    ['2', 'Foundation', 'Upto 5 ft Depth (Maximum Hard Stratum) — Excavation, M-Sand layer, PCC & Backfill Included', ''],
                    ['3', 'Plinth Beam', 'Bottom Prepared With One Layer Flyash Brick; Beam as per Structural Design', ''],
                    ['4', 'Basement', `Basement raised ${estimate.bsmHeight || 3} ft above existing ground level; Flyash bricks CM 1:6, 2-side plastering, Gravel filling & PCC`, ''],
                    ['5', 'Footing / Column / Beam Concrete', `M20 Grade Concrete; Cement @ ₹${rates.cement}/Bag`, `₹ ${rates.cement}/Bag`],
                    ['6', 'Brick Work', `Chamber / Flyash Bricks @ ₹${rates.brickChamber}/pc in 1:6 Mortar Mix`, `₹ ${rates.brickChamber}/pc`],
                    ['7', 'Sill & Lintel Concrete', 'Continuous Sill band (2 nos 8mm rebar) & Lintel beam (10mm TMT bars)', ''],
                    ['8', 'Slab Concrete', `Min 5" thick M20 Slab; Fe550D ISI Steel @ ₹${rates.steel}/Kg`, `₹ ${rates.steel}/Kg`],
                    ['9', 'Electrical & Plumbing', 'Concealed ISI conduits, Finolex wiring, modular switches & Ashirvad CPVC/UPVC lines', `₹ ${rates.rateElectricalPlumbing}/Sq.ft`],
                    ['10', 'Plastering & Painting', 'P-Sand plastering, 2-coat Birla Putty, Primer & Asian Paints Emulsion/Apex', ''],
                    ['11', 'Tiles & Granite', 'Vitrified flooring, anti-skid bathroom tiles, dadoing & Jet black granite', ''],
                    ['12', 'Staircase & Terrace', 'Brickwork steps, RCC waist slab, granite treads, SS handrail & Terrace Surkhi', ''],
                  ].map(([sno, work, desc, price]) => (
                    <tr key={sno} className="even:bg-sky-50/40">
                      <td className="py-1.5 px-2 border border-slate-400 text-center font-bold">{sno}</td>
                      <td className="py-1.5 px-3 border border-slate-400 font-bold text-slate-900">{work}</td>
                      <td className="py-1.5 px-3 border border-slate-400 text-slate-700">{desc}</td>
                      <td className="py-1.5 px-3 border border-slate-400 text-right font-nums font-semibold">{price}</td>
                    </tr>
                  ))}
                  {additionalItems.map((item, idx) => (
                    <tr key={item.id || idx} className="even:bg-sky-50/40">
                      <td className="py-1.5 px-2 border border-slate-400 text-center font-bold">{13 + idx}</td>
                      <td className="py-1.5 px-3 border border-slate-400 font-bold text-slate-900">{item.name}</td>
                      <td className="py-1.5 px-3 border border-slate-400 text-slate-700">
                        {item.qty > 0 ? `${item.qty} ${item.unit || ''} (Additional work)` : 'Additional external work'}
                      </td>
                      <td className="py-1.5 px-3 border border-slate-400 text-right font-nums font-bold">
                        ₹ {Math.round(item.cost || 0).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Highlighted Yellow Total Bar */}
            <div className="bg-yellow-300 border border-slate-500 p-3 text-center space-y-1">
              <div className="text-sm sm:text-base font-black text-slate-900">
                Estimate for Constructing {selectedProject.title} of {builtupSqft.toLocaleString('en-IN')} Sq.ft = ₹ {grandTotal.toLocaleString('en-IN')}
              </div>
              <div className="text-xs font-bold text-slate-800">
                {numberToIndianWords(grandTotal)}
              </div>
            </div>

            {/* Detailed Project Estimate Summary Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-xs border border-slate-400">
                <thead>
                  <tr className="bg-sky-800 text-white font-bold">
                    <th colSpan="3" className="py-2 px-3 border border-slate-400 text-center uppercase">Detailed Project Estimate</th>
                  </tr>
                  <tr className="bg-sky-100 text-slate-900 font-bold">
                    <th className="py-2 px-3 border border-slate-400 text-left">Work Description</th>
                    <th className="py-2 px-3 border border-slate-400 text-right">Cost Estimate</th>
                    <th className="py-2 px-3 border border-slate-400 text-right">Rate / Sq.ft</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="py-2 px-3 border border-slate-400 font-semibold">Works mentioned in above specification (incl. {rates.contractorMarginPct || 0}% margin)</td>
                    <td className="py-2 px-3 border border-slate-400 text-right font-nums font-bold">₹ {buildingAmount.toLocaleString('en-IN')}</td>
                    <td className="py-2 px-3 border border-slate-400 text-right font-nums">₹ {buildingRateSqft.toLocaleString('en-IN')} /Sq.ft</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 border border-slate-400 font-semibold">Additional external works</td>
                    <td className="py-2 px-3 border border-slate-400 text-right font-nums font-bold">₹ {additionalAmount.toLocaleString('en-IN')}</td>
                    <td className="py-2 px-3 border border-slate-400 text-right font-nums">
                      ₹ {builtupSqft > 0 ? Math.round(additionalAmount / builtupSqft).toLocaleString('en-IN') : 0} /Sq.ft
                    </td>
                  </tr>
                  <tr className="bg-yellow-300 font-black text-slate-900">
                    <td className="py-2.5 px-3 border border-slate-400">Grand Total</td>
                    <td className="py-2.5 px-3 border border-slate-400 text-right font-nums text-sm">₹ {grandTotal.toLocaleString('en-IN')}</td>
                    <td className="py-2.5 px-3 border border-slate-400 text-right font-nums">₹ {grandRateSqft.toLocaleString('en-IN')} /Sq.ft</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Client Estimates List View
  return (
    <div className="directory-page quotations-page space-y-6 text-left">
      <div className="directory-hero quotations-hero p-5 sm:p-6 rounded-3xl bg-white border border-[#e9dfee] shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-[#49225B] text-white rounded-2xl shadow-sm">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-black text-[#2c1837]">Client Quotations & Proposals</h1>
            <p className="text-xs text-[#7e578d] mt-0.5">
              Select any client estimate to view proposal, attach elevation image & download PDF
            </p>
          </div>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#7e578d] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search client or project..."
            style={{ paddingLeft: '2.5rem' }}
            className="w-full pr-3 py-2 rounded-xl bg-[#faf6fc] border border-[#e9dfee] text-xs font-semibold text-[#2c1837]"
          />
        </div>
      </div>

      <div className="page-metrics-grid">
        <div className="page-metric-card"><span className="page-metric-icon"><FileText className="w-4 h-4" /></span><span className="page-metric-label">Ready to review</span><strong>{projects.length}</strong><small>Saved project estimates</small><MetricBars values={projects.map((p) => p.total_builtup_sqft)} label="Quotation portfolio metric distribution" /></div>
        <div className="page-metric-card"><span className="page-metric-icon is-blue"><Building2 className="w-4 h-4" /></span><span className="page-metric-label">Proposal value</span><strong>{quotationValue >= 10000000 ? `₹${(quotationValue / 10000000).toFixed(2)} Cr` : `₹${(quotationValue / 100000).toFixed(2)} L`}</strong><small>Combined estimate value</small><MetricBars values={projects.map((p) => p.total_cost)} label="Quotation portfolio metric distribution" /></div>
        <div className="page-metric-card"><span className="page-metric-icon is-violet"><ArrowLeft className="w-4 h-4 rotate-180" /></span><span className="page-metric-label">Average quote rate</span><strong>₹{Math.round(quoteAverageRate).toLocaleString('en-IN')}</strong><small>Per built-up square foot</small><MetricBars values={projects.map((p) => p.rate_per_sqft)} label="Quotation portfolio metric distribution" /></div>
      </div>

      {loadError && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">{loadError}</div>}

      {loading ? (
        <div className="p-10 text-center text-xs font-bold text-[#7e578d] bg-white rounded-3xl border border-[#e9dfee]">
          Loading client estimates from PostgreSQL...
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="p-10 text-center text-xs font-bold text-[#7e578d] bg-white rounded-3xl border border-[#e9dfee]">
          No client estimates found.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredProjects.map((p) => {
            const projectQuote = Number(p.total_cost) || 0;
            const quoteShare = quotationValue > 0 ? (projectQuote / quotationValue) * 100 : 0;
            return (
            <div
              key={p.id}
              className="quote-card p-5 rounded-3xl bg-white border border-[#e9dfee] shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <span className="text-[10px] font-nums font-bold px-2 py-0.5 rounded-md bg-[#f5edf9] text-[#7e578d]">
                      {p.project_code || 'RMC-EST'}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {p.status || 'In Estimation'}
                    </span>
                  </div>
                  <h3 className="text-base font-black text-[#2c1837] truncate">{p.title}</h3>
                  <p className="text-xs text-[#7e578d] mt-0.5">Client: <b className="text-[#3c214a]">{p.client_name || 'N/A'}</b></p>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-[10px] font-bold text-[#7e578d] uppercase block">Total Quote</span>
                    <span className="text-lg font-black font-nums text-[#49225B]">
                      ₹ {Math.round(projectQuote).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div className="quote-value-viz">
                <div className="quote-value-heading"><span>Proposal share</span><strong>{quoteShare.toFixed(1)}%</strong></div>
                <div className="project-value-track"><span style={{ width: `${Math.max(0, Math.min(100, quoteShare))}%` }} /></div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#f5edf9] text-xs">
                <div className="flex items-center gap-3 text-[#7e578d]">
                  <span className="flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5" />
                    <b>{Math.round(Number(p.total_builtup_sqft) || 0).toLocaleString('en-IN')}</b> Sq.ft
                  </span>
                  {p.site_address && (
                    <span className="flex items-center gap-1 truncate max-w-[160px]">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{p.site_address}</span>
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleViewProposal(p)}
                  disabled={loadingProposal}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#49225B] hover:bg-[#6E3482] text-white font-extrabold text-xs shadow-sm transition-all active:scale-95 disabled:opacity-50"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>View Proposal</span>
                </button>
              </div>
            </div>
            );
          })}
        </div>
      )}
      {proposalError && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
          {proposalError}
        </div>
      )}
    </div>
  );
}

