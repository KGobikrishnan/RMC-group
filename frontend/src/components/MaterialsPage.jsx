import { useState, useMemo } from 'react';
import { NumberInput } from './NumberInput';
import {
  Layers,
  Plus,
  Search,
  Edit2,
  Trash2,
  RotateCcw,
  X,
  Check,
} from 'lucide-react';
import {
  MATERIAL_CATEGORIES,
} from '../data/materialsData';
import {
  saveMaterialToBackend,
  deleteMaterialFromBackend,
  resetMaterialsInBackend,
} from '../api/rmcApi';

const EMPTY_FORM = {
  id: '',
  category: 'brick_type',
  name: '',
  mixRatio: '',
  unit: 'Nos',
  quantityBasis: 'm3',
  cementBagsPerM3: '',
  sandCftPerM3: '',
  aggCftPerM3: '',
  nosPerCft: '',
  rate: '',
  spec: '',
};

export function MaterialsPage({ materials = [], setMaterials }) {
  const [activeCategory, setActiveCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [operationError, setOperationError] = useState('');

  const filtered = useMemo(() => {
    return materials.filter((m) => {
      const matchCat = activeCategory === 'all' || m.category === activeCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchSearch =
        !q ||
        (m.name || '').toLowerCase().includes(q) ||
        (m.mixRatio || '').toLowerCase().includes(q) ||
        (m.spec || '').toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [materials, activeCategory, searchQuery]);

  const categoryCounts = useMemo(() => {
    const counts = { all: materials.length };
    for (const c of MATERIAL_CATEGORIES) {
      counts[c.id] = materials.filter((m) => m.category === c.id).length;
    }
    return counts;
  }, [materials]);
  const categoryDonut = useMemo(() => {
    const colors = ['#6E3482', '#4d84bd', '#d89738', '#a065b7', '#547e96'];
    const distribution = MATERIAL_CATEGORIES.reduce((result, category, index) => {
      const share = materials.length ? ((categoryCounts[category.id] || 0) / materials.length) * 100 : 0;
      const stop = share > 0 ? `${colors[index % colors.length]} ${result.cursor}% ${result.cursor + share}%` : null;
      return {
        cursor: result.cursor + share,
        stops: stop ? [...result.stops, stop] : result.stops,
      };
    }, { cursor: 0, stops: [] });
    return distribution.stops.length
      ? `conic-gradient(${distribution.stops.join(', ')})`
      : 'conic-gradient(#efe6f4 0% 100%)';
  }, [categoryCounts, materials.length]);

  const openAdd = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      category: activeCategory === 'all' ? 'brick_type' : activeCategory,
      unit: activeCategory === 'concrete_grade' || activeCategory === 'mortar_mix' ? 'm³' : activeCategory === 'cement_brand' ? 'Bags' : 'Nos',
    });
    setShowModal(true);
  };

  const openEdit = (item) => {
    setEditingId(item.id);
    setForm({
      id: item.id,
      category: item.category || 'raw_material',
      name: item.name || '',
      mixRatio: item.mixRatio || '',
      unit: item.unit || '',
      quantityBasis: item.quantityBasis || 'm3',
      cementBagsPerM3: item.cementBagsPerM3 ?? '',
      sandCftPerM3: item.sandCftPerM3 ?? '',
      aggCftPerM3: item.aggCftPerM3 ?? '',
      nosPerCft: item.nosPerCft ?? '',
      rate: item.rate ?? '',
      spec: item.spec || '',
    });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setOperationError('');
    if (!form.name.trim()) return;

    const cleanNum = (v) => (v === '' || v === null || v === undefined ? 0 : Number(v) || 0);
    const entry = {
      id: editingId || `mat_${crypto.randomUUID()}`,
      category: form.category,
      name: form.name.trim(),
      mixRatio: form.mixRatio.trim(),
      unit: form.unit.trim() || 'Nos',
      quantityBasis: ['concrete_grade', 'mortar_mix'].includes(form.category) ? form.quantityBasis : 'm3',
      cementBagsPerM3: cleanNum(form.cementBagsPerM3),
      sandCftPerM3: cleanNum(form.sandCftPerM3),
      aggCftPerM3: cleanNum(form.aggCftPerM3),
      nosPerCft: cleanNum(form.nosPerCft),
      rate: cleanNum(form.rate),
      spec: form.spec.trim(),
    };

    try {
      const res = await saveMaterialToBackend(entry);
      if (!res?.success || !res.data) throw new Error('The server did not confirm the material save.');
      const saved = res.data;
      if (editingId) {
        setMaterials(materials.map((m) => (m.id === editingId ? saved : m)));
      } else {
        setMaterials([...materials, saved]);
      }
    } catch (error) {
      setOperationError(error.message || 'Could not save the material to the server.');
      return;
    }
    setShowModal(false);
    setEditingId(null);
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete "${item.name}" from Materials Master?`)) return;
    setOperationError('');
    try {
      await deleteMaterialFromBackend(item.id);
      setMaterials(materials.filter((m) => m.id !== item.id));
    } catch (error) {
      setOperationError(error.message || 'Could not delete the material from the server.');
    }
  };

  const handleResetDefaults = async () => {
    if (!window.confirm('Reset Materials Master to Excel (03-11-2026_BRICK_ESTIMATE) defaults?')) return;
    setOperationError('');
    try {
      const res = await resetMaterialsInBackend();
      if (res?.success && Array.isArray(res.data)) {
        setMaterials(res.data);
        return;
      }
      throw new Error('The server did not confirm the materials reset.');
    } catch (error) {
      setOperationError(error.message || 'Could not reset materials on the server.');
    }
  };

  const getCategoryLabel = (catId) =>
    MATERIAL_CATEGORIES.find((c) => c.id === catId)?.label || catId;
  const basisLabel = (item) => ({ m3: 'm³', cft: 'CFT of work', sqft: 'Sq.ft of work' }[item.quantityBasis] || 'm³');

  return (
    <div className="directory-page materials-page space-y-6 text-left">
      {/* Header */}
      <div className="directory-hero materials-hero p-6 rounded-3xl bg-white border border-[#e9dfee] shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-[#49225B] text-white rounded-2xl shadow-sm">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-black text-[#2c1837]">
              Materials, Concrete Grades & Bricks Master
            </h1>
            <p className="text-xs text-[#7e578d] mt-0.5">
              Add, edit or delete Concrete Grades (M-25, M-20, M-15), Bricks / Interlock Blocks & Materials — selectable directly in Project Estimates
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#f5edf9] hover:bg-[#e9dfee] text-[#3c214a] text-xs font-bold transition-colors"
            title="Restore Excel default grades, bricks & materials"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Excel Defaults</span>
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#49225B] hover:bg-[#6E3482] text-white text-xs font-extrabold shadow-sm transition-all active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Add Material / Grade</span>
          </button>
        </div>
      </div>

      <div className="materials-insight-panel" aria-label="Materials category distribution">
        <div className="materials-donut-wrap">
          <div className="materials-donut" role="img" aria-label={`${materials.length} materials across ${MATERIAL_CATEGORIES.filter((category) => (categoryCounts[category.id] || 0) > 0).length} categories`} style={{ background: categoryDonut }}>
            <div><strong>{materials.length}</strong><span>materials</span></div>
          </div>
          <div className="materials-donut-copy"><span>Materials mix</span><strong>Catalog overview</strong><small>Distribution across your saved categories</small></div>
        </div>
        <div className="material-category-visual">
        {MATERIAL_CATEGORIES.map((category, index) => {
          const count = categoryCounts[category.id] || 0;
          const share = materials.length ? (count / materials.length) * 100 : 0;
          return (
            <div className="material-category-item" key={category.id}>
              <div className="material-category-heading"><span>{category.label}</span><strong>{count}</strong></div>
              <div className="material-category-track"><span className={`category-tone-${index}`} style={{ width: `${share}%` }} /></div>
            </div>
          );
        })}
        </div>
      </div>

      {operationError && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
          {operationError}
        </div>
      )}

      {/* Category Filter & Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-nowrap sm:flex-wrap gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setActiveCategory('all')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
              activeCategory === 'all'
                ? 'bg-[#49225B] text-white shadow-sm'
                : 'bg-white border border-[#e9dfee] text-[#7e578d] hover:text-[#2c1837]'
            }`}
          >
            All ({categoryCounts.all})
          </button>
          {MATERIAL_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                activeCategory === cat.id
                  ? 'bg-[#49225B] text-white shadow-sm'
                  : 'bg-white border border-[#e9dfee] text-[#7e578d] hover:text-[#2c1837]'
              }`}
            >
              {cat.label} ({categoryCounts[cat.id] || 0})
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-[#7e578d] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search grade, brick, interlock..."
            style={{ paddingLeft: '2.5rem' }}
            className="w-full pr-3 py-2 rounded-xl bg-white border border-[#e9dfee] text-xs font-semibold text-[#2c1837] outline-none focus:ring-2 focus:ring-[#49225B]/30"
          />
        </div>
      </div>

      {/* Mobile Cards View */}
      <div className="materials-mobile-list sm:hidden">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-xs font-semibold text-[#7e578d] bg-white rounded-2xl border border-[#e9dfee]">
            No materials found. Click "Add Material / Grade" to create one.
          </div>
        ) : (
          filtered.map((item) => (
            <div key={item.id} className="material-card p-4 rounded-2xl bg-white border border-[#e9dfee] shadow-sm space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#f3e9f8] text-[#49225B] border border-[#dfcee9] mb-1">
                    {getCategoryLabel(item.category)}
                  </span>
                  <div className="font-bold text-sm text-[#2c1837]">{item.name}</div>
                  {item.spec && <div className="text-[11px] text-[#7e578d] mt-0.5">{item.spec}</div>}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="p-1.5 rounded-lg text-[#49225B] bg-[#f3e9f8]"
                    title="Edit"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    className="p-1.5 rounded-lg text-rose-600 bg-rose-50"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#f5edf9] text-[11px]">
                {item.mixRatio && (
                  <span className="px-2 py-0.5 rounded bg-[#faf6fc] border border-[#e9dfee] font-nums font-bold text-[#3c214a]">
                    {item.mixRatio}
                  </span>
                )}
                {item.cementBagsPerM3 > 0 && (
                  <span className="px-2 py-0.5 rounded bg-[#faf6fc] border border-[#e9dfee] font-nums">
                    Cement: <b>{item.cementBagsPerM3}</b> Bags/{basisLabel(item)}
                  </span>
                )}
                {item.sandCftPerM3 > 0 && (
                  <span className="px-2 py-0.5 rounded bg-[#faf6fc] border border-[#e9dfee] font-nums">
                    Sand: <b>{item.sandCftPerM3}</b> CFT/{basisLabel(item)}
                  </span>
                )}
                {item.aggCftPerM3 > 0 && (
                  <span className="px-2 py-0.5 rounded bg-[#faf6fc] border border-[#e9dfee] font-nums">
                    Agg: <b>{item.aggCftPerM3}</b> CFT/{basisLabel(item)}
                  </span>
                )}
                {item.nosPerCft > 0 && (
                  <span className="px-2 py-0.5 rounded bg-[#f3e9f8] text-[#49225B] font-nums font-bold">
                    {item.nosPerCft} Nos/CFT
                  </span>
                )}
                {item.rate > 0 && (
                  <span className="ml-auto font-nums font-black text-[#2c1837]">
                    ₹ {item.rate.toLocaleString('en-IN')} / {item.unit}
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Materials Table (Desktop) */}
      <div className="hidden sm:block bg-white rounded-3xl border border-[#e9dfee] shadow-sm overflow-hidden">
        <div className="overflow-x-auto text-xs">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-[#e9dfee] bg-[#faf6fc] text-[#7e578d] font-bold uppercase text-[11px]">
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Material / Grade Name</th>
                <th className="py-3.5 px-3 text-center">Ratio / Spec</th>
                <th className="py-3.5 px-3 text-right">Cement factor</th>
                <th className="py-3.5 px-3 text-right">Sand factor</th>
                <th className="py-3.5 px-3 text-right">Agg. factor</th>
                <th className="py-3.5 px-3 text-right">Nos / CFT</th>
                <th className="py-3.5 px-3 text-right">Rate (₹)</th>
                <th className="py-3.5 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e9dfee]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan="9" className="py-10 text-center text-[#7e578d] font-semibold">
                    No materials found. Click "Add Material / Grade" to create one.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-[#faf6fc] transition-colors">
                    <td className="py-3 px-4">
                      <span className="inline-block px-2.5 py-1 rounded-lg text-[10px] font-bold bg-[#f3e9f8] text-[#49225B] border border-[#dfcee9] whitespace-nowrap">
                        {getCategoryLabel(item.category)}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-[#2c1837]">{item.name}</div>
                      {item.spec && <div className="text-[11px] text-[#7e578d]">{item.spec}</div>}
                    </td>
                    <td className="py-3 px-3 text-center font-nums font-bold text-[#3c214a]">
                      {item.mixRatio || '-'}
                    </td>
                    <td className="py-3 px-3 text-right font-nums text-[#3c214a]">
                      {item.cementBagsPerM3 > 0 ? <>{item.cementBagsPerM3} <small>Bags/{basisLabel(item)}</small></> : '-'}
                    </td>
                    <td className="py-3 px-3 text-right font-nums text-[#3c214a]">
                      {item.sandCftPerM3 > 0 ? <>{item.sandCftPerM3} <small>CFT/{basisLabel(item)}</small></> : '-'}
                    </td>
                    <td className="py-3 px-3 text-right font-nums text-[#3c214a]">
                      {item.aggCftPerM3 > 0 ? <>{item.aggCftPerM3} <small>CFT/{basisLabel(item)}</small></> : '-'}
                    </td>
                    <td className="py-3 px-3 text-right font-nums font-bold text-[#49225B]">
                      {item.nosPerCft > 0 ? item.nosPerCft : '-'}
                    </td>
                    <td className="py-3 px-3 text-right font-nums font-black text-[#2c1837]">
                      {item.rate > 0 ? `₹ ${item.rate.toLocaleString('en-IN')} / ${item.unit}` : '-'}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="p-1.5 rounded-lg text-[#49225B] hover:bg-[#f3e9f8] transition-colors"
                          title="Edit"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto bg-white rounded-2xl sm:rounded-3xl border border-[#e9dfee] shadow-2xl">
            <div className="px-6 py-4 bg-[#faf6fc] border-b border-[#e9dfee] flex items-center justify-between">
              <h3 className="text-base font-black text-[#2c1837]">
                {editingId ? 'Edit Material / Grade' : 'Add New Material / Grade'}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-lg text-[#7e578d] hover:bg-[#e9dfee]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-[#7e578d] block mb-1">Category *</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value, quantityBasis: 'm3' })}
                    className="w-full px-3 py-2 rounded-xl bg-[#faf6fc] border border-[#e9dfee] font-bold text-[#2c1837]"
                  >
                    {MATERIAL_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-[#7e578d] block mb-1">Material / Grade Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. M-30, Interlock Brick, AAC Block"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#faf6fc] border border-[#e9dfee] font-bold text-[#2c1837]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-[#7e578d] block mb-1">Mix Ratio / Size</label>
                  <input
                    type="text"
                    placeholder="e.g. 1:1.5:3 or 8×6×4"
                    value={form.mixRatio}
                    onChange={(e) => setForm({ ...form, mixRatio: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#faf6fc] border border-[#e9dfee] font-nums"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#7e578d] block mb-1">Unit</label>
                  <input
                    type="text"
                    placeholder="e.g. Nos, Bags, CFT, m³"
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#faf6fc] border border-[#e9dfee] font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#7e578d] block mb-1">Unit Rate (₹)</label>
                  <NumberInput
                    type="number"
                    step="0.01"
                    placeholder="e.g. 28"
                    value={form.rate}
                    onChange={(e) => setForm({ ...form, rate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#faf6fc] border border-[#e9dfee] font-nums font-bold"
                  />
                </div>
              </div>

              {(form.category === 'concrete_grade' || form.category === 'mortar_mix') && (
                <div className="space-y-3 p-3.5 rounded-2xl bg-[#f3e9f8]/60 border border-[#dfcee9]">
                  <label className="block font-bold text-[#49225B]">Calculation basis
                    <select value={form.quantityBasis} onChange={e => setForm({ ...form, quantityBasis: e.target.value })} className="mt-1 block w-full rounded-xl border border-[#dfcee9] bg-white px-3 py-2">
                      <option value="m3">Per m³</option>
                      <option value="cft">Factor per CFT of work</option>
                      {form.category === 'mortar_mix' && <option value="sqft">Factor per Sq.ft of work</option>}
                    </select>
                  </label>
                  <p className="text-[11px] text-[#7e578d]">Per m³ uses the calculated material volume. Factors multiply the matching BOQ work quantity.</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="font-bold text-[#49225B] block mb-1">Cement (Bags / {basisLabel(form)})</label>
                    <NumberInput
                      type="number"
                      step="any"
                      value={form.cementBagsPerM3}
                      onChange={(e) => setForm({ ...form, cementBagsPerM3: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#dfcee9] font-nums font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-[#49225B] block mb-1">Sand (CFT / {basisLabel(form)})</label>
                    <NumberInput
                      type="number"
                      step="0.001"
                      value={form.sandCftPerM3}
                      onChange={(e) => setForm({ ...form, sandCftPerM3: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#dfcee9] font-nums font-bold"
                    />
                  </div>
                  {form.category === 'concrete_grade' && (
                    <div>
                        <label className="font-bold text-[#49225B] block mb-1">Aggregate (CFT / {basisLabel(form)})</label>
                      <NumberInput
                        type="number"
                        step="0.001"
                        value={form.aggCftPerM3}
                        onChange={(e) => setForm({ ...form, aggCftPerM3: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#dfcee9] font-nums font-bold"
                      />
                    </div>
                  )}
                  </div>
                </div>
              )}

              {form.category === 'brick_type' && (
                <div className="p-3.5 rounded-2xl bg-[#f3e9f8]/60 border border-[#dfcee9]">
                  <label className="font-bold text-[#49225B] block mb-1">
                    Bricks / Blocks per CFT (e.g. 12 for 9" brick, 9 for Interlock)
                  </label>
                  <NumberInput
                    type="number"
                    step="0.001"
                    value={form.nosPerCft}
                    onChange={(e) => setForm({ ...form, nosPerCft: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#dfcee9] font-nums font-bold"
                  />
                </div>
              )}

              <div>
                <label className="font-bold text-[#7e578d] block mb-1">Specification / Notes</label>
                <input
                  type="text"
                  placeholder="Optional technical specification..."
                  value={form.spec}
                  onChange={(e) => setForm({ ...form, spec: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#faf6fc] border border-[#e9dfee]"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2.5 border-t border-[#e9dfee]">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl bg-[#f5edf9] text-[#7e578d] font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#49225B] hover:bg-[#6E3482] text-white font-extrabold shadow-sm"
                >
                  <Check className="w-4 h-4" />
                  <span>{editingId ? 'Save Changes' : 'Add Material'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

