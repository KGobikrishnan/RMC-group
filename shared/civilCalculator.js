import { getOpeningKind } from './openingKinds.js';
import { applyTradeLabour } from './tradeLabour.js';
import { applyCivilLabour } from './civilLabour.js';
import { applyGroupLabour, applyActivityRates } from './groupLabour.js';
import { priceBoqRow } from './boqPricing.js';
import { isParanSlab } from './slabKinds.js';
import { isStandardBrickMortar } from './mortarKinds.js';

/**
 * Comprehensive Audited Civil Engine covering Modules 1 to 7:
 * 1. Total Built-Up Area
 * 2. Footings & Column Substructure
 * 3. Plinth Beams (Dynamic Rows)
 * 4. Basement Flyash Brickwork Details
 * 5. Superstructure Brickwork (9" & 4.5" Red Chamber Bricks) & Openings
 * 6. Plastering (Ceiling 1:3, Wall Inner 1:6, Wall Outer 1:6)
 * 7. Sill Beam, Lintel Beam & Lofts/Sunshades RCC
 * 
 * Validated strictly against 03-11-2026_BRICK_ESTIMATE.xlsm
 */

export function calculateCivilEstimateComplete(data, rawRates, materialsCatalog = []) {
  const { 
    builtup, 
    footings, 
    plinthBeams, 
    plinthBeam, 
    basement, 
    brickwork, 
    plastering, 
    sillAndLintel 
  } = data;

  const matSel = data?.materialSelections || {};
  const findMat = (id) => (Array.isArray(materialsCatalog) ? materialsCatalog.find((m) => m.id === id) : null);
  const cementCandidate = matSel.cementBrandId ? findMat(matSel.cementBrandId) : null;
  const selectedCementBrand = cementCandidate?.category === 'cement_brand' ? cementCandidate : null;
  const effectiveCementRate = (selectedCementBrand && Number.isFinite(Number(selectedCementBrand.rate)) && Number(selectedCementBrand.rate) >= 0)
    ? Number(selectedCementBrand.rate)
    : Number(rawRates?.cement ?? 400);
  const selectedRawMaterials = Object.fromEntries([
    ['steel', 'steelMaterialId'], ['msand', 'msandMaterialId'],
    ['psand', 'psandMaterialId'], ['aggregate', 'aggregateMaterialId'],
  ].map(([rateKey, selectionKey]) => {
    const candidate = matSel[selectionKey] ? findMat(matSel[selectionKey]) : null;
    const rules = {
      steel: ['kg', /steel|tmt|rebar/i], msand: ['cft', /m[ -]?sand|manufactured sand/i],
      psand: ['cft', /p[ -]?sand|plastering sand/i], aggregate: ['cft', /aggregate|blue metal/i],
    };
    const [unit, pattern] = rules[rateKey];
    const description = `${candidate?.id || ''} ${candidate?.name || ''}`;
    const material = candidate?.category === 'raw_material' && String(candidate.unit).toLowerCase() === unit
      && pattern.test(description) && !/brick.?bat|surkhi/i.test(description)
      && Number.isFinite(Number(candidate.rate)) && Number(candidate.rate) >= 0 ? candidate : null;
    return [rateKey, material];
  }));
  const rawMaterialRates = Object.fromEntries(Object.entries(selectedRawMaterials)
    .filter(([, material]) => material)
    .map(([key, material]) => [key, Number(material.rate)]));
  const rates = { ...rawRates, ...rawMaterialRates, cement: effectiveCementRate };
  const basisWarnings = new Set();
  const usesDefaultBasis = id => !id || !findMat(id)?.quantityBasis || findMat(id).quantityBasis === 'm3';
  // Coefficient columns retain their original API names for existing catalog entries.
  const materialMultiplier = (material, volumeCft, work) => {
    const basis = material?.quantityBasis || 'm3';
    if (basis === 'm3') return volumeCft / 35.314;
    const unit = basis === 'cft' ? 'CFT' : 'Sq.ft';
    if (work?.unit === unit) return work.qty;
    if (volumeCft > 0) basisWarnings.add(`${material?.name || 'Material'} requires a ${unit} work quantity for its factor.`);
    return 0;
  };
  const concreteDefaults = {
    grade_m7_5: [3.412, 16.733, 33.467], grade_m20: [8.064, 14.832, 29.664],
    grade_m15: [6.336, 15.538, 31.076],
  };
  const calcConcreteMix = (volCft, selId, defaultGrade) => {
    const selected = selId ? findMat(selId) : null;
    const fallback = findMat(defaultGrade);
    const m = selected?.category === 'concrete_grade' && Number(selected.cementBagsPerM3) > 0 ? selected : fallback;
    const [cement, sand, aggregate] = concreteDefaults[defaultGrade];
    const m3 = m?.quantityBasis === 'cft' ? volCft : volCft / 35.314;
    return {
      cementBags: m3 * (Number(m?.cementBagsPerM3) > 0 ? Number(m.cementBagsPerM3) : cement),
      sandCft: m3 * (Number(m?.cementBagsPerM3) > 0 ? (Number(m.sandCftPerM3) || 0) : sand),
      aggCft: m3 * (Number(m?.cementBagsPerM3) > 0 ? (Number(m.aggCftPerM3) || 0) : aggregate),
    };
  };
  const getBrickSpec = (selId, defaultNosPerCft, defaultRate) => {
    const m = selId ? findMat(selId) : null;
    if (m?.category === 'brick_type' && Number(m.nosPerCft) > 0) {
      return {
        nosPerCft: Number(m.nosPerCft),
        rate: Number.isFinite(Number(m.rate)) && Number(m.rate) >= 0 ? Number(m.rate) : defaultRate,
        name: m.name,
      };
    }
    return { nosPerCft: defaultNosPerCft, rate: defaultRate, name: null };
  };
  const calcMortarMix = (volCft, selId, defaultCementBags, defaultSandCft, work) => {
    const mix = selId ? findMat(selId) : null;
    if (mix?.category === 'mortar_mix' && Number(mix.cementBagsPerM3) > 0) {
      const volumeM3 = materialMultiplier(mix, volCft, work);
      return {
        cementBags: volumeM3 * Number(mix.cementBagsPerM3),
        sandCft: volumeM3 * (Number(mix.sandCftPerM3) || 0),
      };
    }
    return { cementBags: defaultCementBags, sandCft: defaultSandCft };
  };
  // Unit dimensions in inches for the built-in masonry products. Custom products
  // can supply a mortar percentage in the project when dimensions are unavailable.
  const brickUnitInches = {
    brick_chamber: [9, 4.25, 3], brick_flyash: [9, 4.25, 3],
    brick_interlock: [8, 6, 4], brick_solid_block: [16, 8, 6], brick_aac: [24, 8, 8],
  };
  const masonryMortarFraction = (brickId, nosPerCft, manualPercent) => {
    if (manualPercent !== undefined && manualPercent !== null && manualPercent !== '') {
      return Math.min(1, Math.max(0, Number(manualPercent) / 100 || 0));
    }
    const dims = brickUnitInches[brickId];
    if (!dims) return null;
    const unitCft = dims.reduce((product, dimension) => product * dimension, 1) / 1728;
    return Math.min(1, Math.max(0, 1 - unitCft * nosPerCft));
  };
  const masonryMortarMix = (volumeCft, mixId, masonryQty) => {
    const volumeM3 = volumeCft / 35.314;
    return calcMortarMix(volumeCft, mixId, volumeM3 * 7.5, volumeM3 * 50, { unit: 'CFT', qty: masonryQty });
  };
  const steelTakeoff = (sillAndLintel || data?.sillLintel || {}).steelTakeoff || {};
  const hasSteelTakeoff = (key) => steelTakeoff[key] !== undefined && steelTakeoff[key] !== null && steelTakeoff[key] !== '' && Number(steelTakeoff[key]) >= 0;
  const steelKgFor = (key, volume, kgPerCft) => volume > 0 ? (hasSteelTakeoff(key) ? Number(steelTakeoff[key]) : volume * kgPerCft) : 0;
  const beamBarSteel = (lengthFt, widthFt, depthFt, prefix, defaults = {}) => {
    if (lengthFt <= 0) return { kg: 0, incomplete: false };
    if (hasSteelTakeoff(prefix)) return { kg: Number(steelTakeoff[prefix]), incomplete: false };
    const beam = sillAndLintel || data?.sillLintel || {};
    const count = Math.floor(Math.max(0, Number(beam[`${prefix}BarCount`] ?? defaults.count) || 0));
    const diameter = Math.max(0, Number(beam[`${prefix}BarDiameterMm`] ?? defaults.diameter) || 0);
    const extraFt = Math.max(0, Number(beam[`${prefix}ExtraLengthFt`]) || 0);
    const stirrupDia = Math.max(0, Number(beam[`${prefix}StirrupDiameterMm`]) || 0);
    const spacing = Math.max(0, Number(beam[`${prefix}StirrupSpacingFt`]) || 0);
    const cover = Math.max(0, Number(beam[`${prefix}CoverMm`]) || 0);
    const hook = Math.max(0, Number(beam[`${prefix}HookLengthMm`]) || 0);
    const longitudinal = Math.max(0, lengthFt + extraFt) * 0.3048 * count * diameter ** 2 / 162;
    const explicitStirrups = beam[`${prefix}StirrupCount`];
    const stirrupCount = explicitStirrups !== undefined && explicitStirrups !== null && explicitStirrups !== ''
      ? Math.floor(Math.max(0, Number(explicitStirrups) || 0))
      : (lengthFt > 0 && spacing > 0 ? Math.ceil(lengthFt / spacing) + 1 : 0);
    const stirrupLengthMm = 2 * (Math.max(0, widthFt * 304.8 - 2 * cover - stirrupDia) + Math.max(0, depthFt * 304.8 - 2 * cover - stirrupDia)) + 2 * hook;
    const stirrups = stirrupCount * (stirrupLengthMm / 1000) * stirrupDia ** 2 / 162;
    return { kg: longitudinal + stirrups, incomplete: lengthFt > 0 && (!count || !diameter || !stirrupDia || !stirrupCount || !cover || !hook) };
  };
  const beamSteelEstimate = (lengthFt, widthFt, depthFt, prefix, defaults) => {
    const beam = sillAndLintel || data?.sillLintel || {};
    const hasSchedule = ['StirrupCount', 'StirrupSpacingFt', 'StirrupDiameterMm']
      .some((suffix) => beam[`${prefix}${suffix}`] !== undefined && beam[`${prefix}${suffix}`] !== null && beam[`${prefix}${suffix}`] !== '');
    if (hasSteelTakeoff(prefix) || hasSchedule) return beamBarSteel(lengthFt, widthFt, depthFt, prefix, defaults);
    // User-specified reference section, with length in RFT and weight in kg.
    return { kg: Math.max(0, lengthFt) * 0.75 * 0.5 * 3.9, incomplete: false };
  };

  // -------------------------------------------------------------
  // 1. BUILT-UP AREA
  // -------------------------------------------------------------
  const floorItems = (builtup?.floors || []).map((f) => {
    const l = Number(f.length) || 0;
    const b = Number(f.breadth) || 0;
    return { ...f, computedArea: l * b };
  });

  const totalBuiltupArea = floorItems.reduce((acc, f) => acc + (f.computedArea || 0), 0);
  // Ground floor outer dimensions & perimeter (DATA SHEET G42 = 2 * (B5 + C5))
  const gfFloor = floorItems[0] || {};
  const gfArea = gfFloor.computedArea !== undefined ? gfFloor.computedArea : 0;
  const gfLength = Number(gfFloor.length) || 0;
  const gfBreadth = Number(gfFloor.breadth) || 0;
  const computedGfPerimeter = (gfLength > 0 && gfBreadth > 0) ? (2 * (gfLength + gfBreadth)) : 0;

  // -------------------------------------------------------------
  // 2. FOOTINGS & COLUMNS SCHEDULE
  // -------------------------------------------------------------
  let totalColumnsCount = 0;
  let totalExcavationCft = 0;
  let totalPccCft = 0;
  let totalFootingConcreteCft = 0;
  let totalColumnConcreteCft = 0;
  let totalFootingBackfillingCft = 0;

  const itemizedFootings = (footings || []).map((row) => {
    const nos = Number(row.nos) || 0;
    const colL = Number(row.colL) || 0;
    const colB = Number(row.colB) || 0;
    const colD = Number(row.colD) || 0;
    const footingL = Number(row.footingL) || 0;
    const footingB = Number(row.footingB) || 0;
    const footingD = Number(row.footingD) || 0;
    const depth = Number(row.depth) || 0;
    const pccDepth = Number(row.pccDepth) || 0;

    const excavationCft = footingL * footingB * depth * nos;
    const pccCft = footingL * footingB * pccDepth * nos;
    const footingConcreteCft = footingL * footingB * footingD * nos;
    const colConcreteCft = colL * colB * colD * nos;
    // Backfilling uses the column shaft through the full excavation depth
    const colInPitCft = colL * colB * depth * nos;
    const backfillingCft = Math.max(0, excavationCft - (pccCft + footingConcreteCft + colInPitCft));

    totalColumnsCount += nos;
    totalExcavationCft += excavationCft;
    totalPccCft += pccCft;
    totalFootingConcreteCft += footingConcreteCft;
    totalColumnConcreteCft += colConcreteCft;
    totalFootingBackfillingCft += backfillingCft;

    return {
      ...row,
      nos,
      excavationCft,
      pccCft,
      footingConcreteCft,
      colConcreteCft,
      backfillingCft,
    };
  });

  const pccMix = calcConcreteMix(totalPccCft, matSel.pccGradeId, 'grade_m7_5');
  const pccCementBags = pccMix.cementBags;
  const pccSandCft = pccMix.sandCft;
  const pccAggCft = pccMix.aggCft;
  const pccMatCost = (pccCementBags * rates.cement) + (pccSandCft * rates.msand) + (pccAggCft * rates.aggregate);
  const pccLabCost = totalPccCft * rates.labourPccPerCft;
  const pccTotalCost = pccMatCost + pccLabCost;

  const footingMix = calcConcreteMix(totalFootingConcreteCft, matSel.footingGradeId, 'grade_m20');
  const footingCementBags = footingMix.cementBags;
  const footingSteelKg = steelKgFor('footings', totalFootingConcreteCft, 0.98);
  const footingSandCft = footingMix.sandCft;
  const footingAggCft = footingMix.aggCft;
  const footingMatCost = (footingCementBags * rates.cement) + (footingSteelKg * rates.steel) + (footingSandCft * rates.msand) + (footingAggCft * rates.aggregate);
  const footingLabCost = totalFootingConcreteCft * rates.labourFootingConcretePerCft;
  const footingTotalCost = footingMatCost + footingLabCost;

  const colMix = calcConcreteMix(totalColumnConcreteCft, matSel.columnGradeId ?? matSel.footingGradeId, 'grade_m20');
  const colCementBags = colMix.cementBags;
  const colSteelKg = steelKgFor('columns', totalColumnConcreteCft, 3.63);
  const colSandCft = colMix.sandCft;
  const colAggCft = colMix.aggCft;
  const colMatCost = (colCementBags * rates.cement) + (colSteelKg * rates.steel) + (colSandCft * rates.msand) + (colAggCft * rates.aggregate);
  const colLabCost = totalColumnConcreteCft * rates.labourColumnStubPerCft;
  const colTotalCost = colMatCost + colLabCost;

  const excavationLabCost = totalExcavationCft * rates.labourExcavationPerCft;
  const backfillingLabCost = totalFootingBackfillingCft * rates.labourBackfillingPerCft;

  // -------------------------------------------------------------
  // 3. PLINTH BEAMS SCHEDULE (DYNAMIC ARRAY)
  // -------------------------------------------------------------
  const rawBeams = Array.isArray(plinthBeams) ? plinthBeams : (plinthBeam ? [plinthBeam] : []);

  let totalPbLength = 0;
  let totalPlinthExcavationCft = 0;
  let totalPlinthConcreteCft = 0;
  let totalPlinthAreaDeduction = 0;

  const itemizedPlinthBeams = rawBeams.map((b) => {
    const l = Number(b.length) || 0;
    const concL = b.concreteLength !== undefined ? Number(b.concreteLength) : l;
    const excB = Number(b.excavationB) || 0;
    const excD = Number(b.excavationD) || 0;
    const concB = Number(b.concreteB) || 0;
    const concD = Number(b.concreteD) || 0;

    const excCft = l * excB * excD;
    const concCft = concL * concB * concD;
    const beamPlanArea = concL * concB;

    totalPbLength += l;
    totalPlinthExcavationCft += excCft;
    totalPlinthConcreteCft += concCft;
    totalPlinthAreaDeduction += beamPlanArea;

    return { 
      ...b, 
      length: l, 
      concreteLength: concL,
      excavationB: excB, 
      excavationD: excD, 
      concreteB: concB, 
      concreteD: concD, 
      excCft, 
      concCft, 
      beamPlanArea 
    };
  });

  const plinthExcavationLabCost = totalPlinthExcavationCft * rates.labourPlinthExcavationPerCft;
  const plinthMix = calcConcreteMix(totalPlinthConcreteCft, matSel.plinthGradeId, 'grade_m20');
  const plinthCementBags = plinthMix.cementBags;
  const plinthSteelKg = steelKgFor('plinth', totalPlinthConcreteCft, 5.15);
  const plinthSandCft = plinthMix.sandCft;
  const plinthAggCft = plinthMix.aggCft;

  const plinthMaterialCost = (plinthCementBags * rates.cement) + (plinthSteelKg * rates.steel) + (plinthSandCft * rates.msand) + (plinthAggCft * rates.aggregate);
  const plinthConcreteLabCost = totalPlinthConcreteCft * rates.labourPlinthConcretePerCft;
  const plinthConcreteTotalCost = plinthMaterialCost + plinthConcreteLabCost;

  // -------------------------------------------------------------
  // 4. BASEMENT - FLYASH BRICKWORK & FILLING
  // -------------------------------------------------------------
  // Outer perimeter:
  // 1. If basement.outerPerimeter is explicitly set and different from default, or marked manual, prioritize it
  // 2. Otherwise auto-link to Ground Floor perimeter 2*(L+B)
  const bsmPerimeter = (basement?.outerPerimeter !== undefined && basement?.outerPerimeter !== null && (basement?.isPerimeterManual || Number(basement.outerPerimeter) > 0))
    ? Number(basement.outerPerimeter)
    : (computedGfPerimeter || Number(basement?.outerPerimeter) || 0);

  // In Excel DATA SHEET C42: =+F32 (links to PB1 length or total plinth beam length).
  // If user explicitly modified flyashLength in basement, use it; otherwise auto-link to PB1 or totalPbLength
  const pb1Length = Number(rawBeams?.[0]?.length) || 0;
  const activePbMasterLength = pb1Length > 0 ? pb1Length : totalPbLength;

  const bsmFlyashL = (basement?.flyashLength !== undefined && basement?.flyashLength !== null && basement?.isFlyashLengthManual)
    ? Number(basement.flyashLength)
    : (activePbMasterLength || Number(basement?.flyashLength) || 0);

  const bsmFlyashB = Number(basement?.flyashBreadth) || 0;
  const bsmFlyashD = Number(basement?.flyashDepth) || 0;
  const bsmHeight = Number(basement?.height) || 0;

  const basementBrickSpec = getBrickSpec(matSel.basementBrickId, 12, rates.brickFlyash);
  const basementBrickworkCft = bsmFlyashL * bsmFlyashB * bsmFlyashD;
  const basementFlyashBricksNos = basementBrickworkCft * basementBrickSpec.nosPerCft;
  const basementMix = findMat(matSel.basementMortarMixId);
  const standardBasementMix = !matSel.basementMortarMixId || isStandardBrickMortar(basementMix, matSel.basementMortarMixId);
  const basementMortarFraction = masonryMortarFraction(matSel.basementBrickId || 'brick_flyash', basementBrickSpec.nosPerCft, basement?.mortarVolumePercent)
    ?? (standardBasementMix ? masonryMortarFraction('brick_flyash', 12, null) : null);
  const basementMortarVolume = basementBrickworkCft * (basementMortarFraction ?? 0);
  const incompatibleStandardBasementMix = standardBasementMix && basementMix?.quantityBasis === 'sqft';
  const basementMortar = masonryMortarMix(basementMortarVolume, incompatibleStandardBasementMix ? '' : matSel.basementMortarMixId, basementBrickworkCft);
  // Standard flyash and chamber basement brickwork share the project takeoff factor.
  const basementUsesBrickFactor = standardBasementMix && (incompatibleStandardBasementMix || usesDefaultBasis(matSel.basementMortarMixId)
    || !(Number(basementMix?.cementBagsPerM3) > 0));
  const basementFlyashCementBags = basementUsesBrickFactor ? basementBrickworkCft * 0.064 : basementMortar.cementBags;
  const basementFlyashSandCft = basementMortar.sandCft;

  const basementBrickworkMatCost = (basementFlyashCementBags * rates.cement) + (basementFlyashBricksNos * basementBrickSpec.rate) + (basementFlyashSandCft * rates.msand);
  const basementBrickworkLabCost = basementBrickworkCft * rates.labourBasementBrickworkPerCft;
  const basementBrickworkTotalCost = basementBrickworkMatCost + basementBrickworkLabCost;

  const basementPlasteringSqft = bsmPerimeter * bsmHeight * 2;
  const defaultBsmPlasterBags = ((basementPlasteringSqft * 0.05) / 35.314) * 7.5;
  const basementPlasterMix = calcMortarMix(basementPlasteringSqft * 0.05, matSel.basementPlasterMixId, defaultBsmPlasterBags, defaultBsmPlasterBags * (20.0 / 3.0), { unit: 'Sq.ft', qty: basementPlasteringSqft });
  const bsmPlasterCementBags = (!matSel.basementPlasterMixId || matSel.basementPlasterMixId === 'mortar_plaster_1_6') && usesDefaultBasis(matSel.basementPlasterMixId)
    ? basementPlasteringSqft * 0.013 : basementPlasterMix.cementBags;
  const bsmPlasterSandCft = basementPlasterMix.sandCft;
  const basementPlasterMatCost = (bsmPlasterCementBags * rates.cement) + (bsmPlasterSandCft * rates.psand);
  const basementPlasterLabCost = basementPlasteringSqft * rates.labourBasementPlasterPerSqft;
  const basementPlasterTotalCost = basementPlasterMatCost + basementPlasterLabCost;

  // In Excel DATA SHEET L42 = SUM(F32:F35)*G32 (Plinth beam deduction area)
  // If user manually changed Masonry Length in Section 4, the deduction area follows bsmFlyashL * bsmFlyashB;
  // otherwise it links directly to Section 3's totalPlinthAreaDeduction
  const plinthBeamDeductionArea = (basement?.flyashLength !== undefined && basement?.flyashLength !== null && basement?.isFlyashLengthManual)
    ? (bsmFlyashL * bsmFlyashB)
    : (totalPlinthAreaDeduction > 0 ? totalPlinthAreaDeduction : (bsmFlyashL * bsmFlyashB));

  const netBasementArea = Math.max(0, gfArea - plinthBeamDeductionArea);
  const basementGravelCft = netBasementArea * bsmHeight;
  const basementGravelMatCost = basementGravelCft * rates.gravel;
  const basementGravelLabCost = basementGravelCft * rates.labourBasementGravelPerCft;
  const basementGravelTotalCost = basementGravelMatCost + basementGravelLabCost;

  const basementMsandLayerCft = netBasementArea * 0.33;
  const basementMsandMatCost = basementMsandLayerCft * rates.msand;

  const flooringPccSqft = netBasementArea;
  const flooringPccMix = calcConcreteMix(flooringPccSqft * 0.375, matSel.flooringPccGradeId, 'grade_m7_5');
  // Flooring PCC schedule quantity is in Sq.ft; use the requested quantity / 35 factor.
  const flooringPccCementBags = flooringPccSqft / 35 * calcConcreteMix(35.314, matSel.flooringPccGradeId, 'grade_m7_5').cementBags;
  const flooringPccSandCft = flooringPccMix.sandCft;
  const flooringPccAggCft = flooringPccMix.aggCft;
  const flooringPccMatCost = (flooringPccCementBags * rates.cement) + (flooringPccSandCft * rates.msand) + (flooringPccAggCft * rates.aggregate);
  const flooringPccLabCost = flooringPccSqft * rates.labourFlooringPccPerSqft;
  const flooringPccTotalCost = flooringPccMatCost + flooringPccLabCost;
  const basementTotalCost = basementBrickworkTotalCost + basementPlasterTotalCost + basementGravelTotalCost + basementMsandMatCost + flooringPccTotalCost;

  // -------------------------------------------------------------
  // 5. SUPERSTRUCTURE BRICKWORK (RED CHAMBER 9" & 4.5" WALLS)
  // -------------------------------------------------------------
  // From DATA SHEET Section 5 & Sheet 3.BRICK WORK
  const rawWalls = brickwork?.walls || [];
  let grossWallVolumeCft = 0;

  const itemizedWalls = rawWalls.map((w) => {
    const l = Number(w.length) || 0;
    const b = Number(w.breadth) || 0;
    const h = Number(w.height) || 0;
    const vol = l * b * h;
    grossWallVolumeCft += vol;
    return { ...w, length: l, breadth: b, height: h, volumeCft: vol };
  });

  const parapetInput = brickwork?.parapet || {};
  const computedParapetLength = parapetInput.isLengthManual
    ? (Number(parapetInput.length) || 0)
    : (computedGfPerimeter > 0 ? computedGfPerimeter + 10 : 0);
  const parapetBreadth = Math.max(0, Number(parapetInput.breadth ?? 0.75) || 0);
  const parapetHeight = Math.max(0, Number(parapetInput.height) || 0);
  const parapetVolumeCft = Math.max(0, computedParapetLength) * parapetBreadth * parapetHeight;

  // Openings Deductions
  const rawOpenings = brickwork?.openings || [];
  let totalDeductionsVolumeCft = 0;

  const itemizedOpenings = rawOpenings.map((op) => {
    const nos = Number(op.nos) || 0;
    const w = Number(op.width) || 0;
    const thk = Number(op.thickness) || 0;
    const h = Number(op.height) || 0;
    // Compute dynamic volume nos * w * thk * h
    const computedVol = nos * w * thk * h;
    // Excel computes every opening deduction from the active dimensions and count.
    // Stored deduction snapshots can be stale after imports or API updates.
    const deduction = computedVol;
    totalDeductionsVolumeCft += deduction;
    return { ...op, nos, width: w, thickness: thk, height: h, deductionCft: deduction };
  });

  const superBrickSpec = getBrickSpec(matSel.brickworkBrickId, 12, rates.brickChamber);
  // Net Brickwork Volume: Gross - Deductions = 1485 - 168.75 = 1316.25 CFT
  const netBrickworkCft = Math.max(0, grossWallVolumeCft - totalDeductionsVolumeCft) + parapetVolumeCft;
  // Bricks Count: Net CFT * nosPerCft (default 12 Nos/CFT)
  const chamberBricksNos = netBrickworkCft * superBrickSpec.nosPerCft;

  // Cement & M-Sand from BOQ Row 12 (V12 formula):
  // Cement = (Net CFT / 35.314) * (1.54/7) * (1440/50) = 73.711 bags
  // M-Sand = Cement * 8.0 = 589.688 CFT
  const brickworkMortarFraction = masonryMortarFraction(matSel.brickworkBrickId || 'brick_chamber', superBrickSpec.nosPerCft, brickwork?.mortarVolumePercent);
  const chamberMortar = masonryMortarMix(netBrickworkCft * (brickworkMortarFraction ?? 0), matSel.brickworkMortarMixId, netBrickworkCft);
  const chamberCementBags = (!matSel.brickworkBrickId || matSel.brickworkBrickId === 'brick_chamber')
    && (!matSel.brickworkMortarMixId || matSel.brickworkMortarMixId === 'mortar_brick_1_6') && usesDefaultBasis(matSel.brickworkMortarMixId)
    ? netBrickworkCft * 0.064 : chamberMortar.cementBags;
  const chamberSandCft = chamberMortar.sandCft;

  const chamberBrickworkMatCost = (chamberCementBags * rates.cement) + 
                                  (chamberBricksNos * superBrickSpec.rate) + 
                                  (chamberSandCft * rates.msand);
  const chamberBrickworkLabCost = netBrickworkCft * rates.labourChamberBrickworkPerCft;
  const chamberBrickworkTotalCost = chamberBrickworkMatCost + chamberBrickworkLabCost;

  // -------------------------------------------------------------
  // 6. PLASTERING (WALLS INNER & OUTER & CEILINGS)
  // -------------------------------------------------------------
  // From DATA SHEET Section 6 & Sheet 4.PLASTERING
  const currentSillLintel = sillAndLintel || data?.sillLintel || {};
  const rawSlabs = Array.isArray(currentSillLintel?.slabs) ? currentSillLintel.slabs : [];
  const paranCeilingAreaSqft = rawSlabs.reduce((sum, slab) => isParanSlab(slab)
    ? sum + (Number(slab.length) || 0) * (Number(slab.breadth) || 0) * Math.max(0, Math.floor(Number(slab.faces ?? 1) || 0))
    : sum, 0);
  const counterLoftCeilingAreaSqft = rawSlabs.reduce((sum, slab) =>
    !isParanSlab(slab) && /counter|loft/i.test(String(slab.name || ''))
      ? sum + (Number(slab.length) || 0) * (Number(slab.breadth) || 0)
      : sum, 0);
  const ceilingSlabAreaSqft = counterLoftCeilingAreaSqft + paranCeilingAreaSqft;
  const rawRooms = plastering?.rooms || [];
  let totalCeilingSqft = 0;
  let totalInnerWallGrossSqft = 0;

  const itemizedRooms = rawRooms.map((r) => {
    const l = Number(r.length) || 0;
    const b = Number(r.breadth) || 0;
    const h = r.height !== undefined && r.height !== null && r.height !== '' ? (Number(r.height) || 0) : 0;
    const ceilingArea = l * b;
    const wallArea = h > 0 ? (2 * (l + b) * h) : 0;
    totalCeilingSqft += ceilingArea;
    totalInnerWallGrossSqft += wallArea;
    return { ...r, length: l, breadth: b, height: h, ceilingArea, wallArea };
  });
  totalCeilingSqft += ceilingSlabAreaSqft;

  const openingAreaSqft = itemizedOpenings.reduce((sum, opening) =>
    sum + (Number(opening.width) || 0) * (Number(opening.height) || 0) * (Number(opening.nos) || 0), 0);
  // Derive plaster deductions from the current opening schedule. A persisted
  // innerDeductionsSqft snapshot can become stale when opening inputs change.
  const innerPlasterDeductionsSqft = openingAreaSqft * 2;

  // Split the opening deduction total equally between inner and outer plaster areas.
  const netInnerPlasteringSqft = Math.max(0, totalInnerWallGrossSqft - (innerPlasterDeductionsSqft / 2));

  // Outer Plastering Surfaces (Building outer 122*13.5 + Parapet 132*4 + Sunshade 22.5*2.25*2) = 2276.25 sq.ft
  const rawOuter = plastering?.outerSurfaces || [];
  const linkedWindowRun = itemizedOpenings
    .filter((opening) => getOpeningKind(opening) === 'window')
    .reduce((sum, opening) => sum + (Number(opening.width) || 0) * (Number(opening.nos) || 0), 0);
  const linkedOuterSurfaceLength = (surface) => {
    if (surface.isLengthManual) return Number(surface.length) || 0;
    if ((Number(surface.length) || 0) > 0) return Number(surface.length);
    if (surface.id === 'o1') return computedGfPerimeter;
    if (surface.id === 'o2') return computedParapetLength;
    if (surface.id === 'o3') return linkedWindowRun * 1.5;
    return Number(surface.length) || 0;
  };
  const linkedOuterSurfaceHeight = (surface) => {
    if (surface.isHeightManual) return Number(surface.height) || 0;
    if ((Number(surface.height) || 0) > 0) return Number(surface.height);
    if (surface.id === 'o1') return 13.5;
    if (surface.id === 'o2') return (Number(parapetInput.height) || 0) + 1;
    if (surface.id === 'o3') return 2.25;
    return Number(surface.height) || 0;
  };
  const itemizedOuterSurfaces = rawOuter.map((o) => {
    const l = linkedOuterSurfaceLength(o);
    const h = linkedOuterSurfaceHeight(o);
    const mult = o.multiplier !== undefined && o.multiplier !== null
      ? (Number(o.multiplier) || 0)
      : (o.id === 'o3' ? 2 : 1);
    const area = l * h * mult;
    return { ...o, length: l, height: h, multiplier: mult, area };
  });

  const linkedSunshadeSurface = itemizedOuterSurfaces.find((surface) => surface.id === 'o3');
  const sunshadeSlabs = rawSlabs.filter((slab) => slab.id === 's3' || /window sunshade/i.test(String(slab.name || '')));
  const windowSunshadeAreaSqft = sunshadeSlabs.reduce((sum, slab) => {
    const length = !slab.isLengthManual
      ? (Number(linkedSunshadeSurface?.length ?? slab.length) || 0)
      : (Number(slab.length) || 0);
    const breadth = !slab.isBreadthManual
      ? (Number(linkedSunshadeSurface?.height ?? slab.breadth) || 0)
      : (Number(slab.breadth) || 0);
    return sum + length * breadth;
  }, 0);
  const grossOuterPlasteringSqft = itemizedOuterSurfaces.reduce((sum, surface) => sum + surface.area, 0);

  const totalOuterPlasteringSqft = Math.max(0, grossOuterPlasteringSqft - (innerPlasterDeductionsSqft / 2));

  // Plastering Materials from BOQ Rows 14, 15, 16:
  // Ceiling Plaster (1:3 Mortar): Cement = ((808 * 0.05)/35.314) * 11.08 = 12.676 bags, P-Sand = Cement * 4.0 = 50.703 CFT
  const defaultCeilingBags = ((totalCeilingSqft * 0.05) / 35.314) * 11.08;
  const ceilingMortar = calcMortarMix(totalCeilingSqft * 0.05, matSel.ceilingPlasterMixId, defaultCeilingBags, defaultCeilingBags * 4.0, { unit: 'Sq.ft', qty: totalCeilingSqft });
  const ceilingCementBags = (!matSel.ceilingPlasterMixId || matSel.ceilingPlasterMixId === 'mortar_ceiling_1_3') && usesDefaultBasis(matSel.ceilingPlasterMixId)
    ? totalCeilingSqft * 0.015 : ceilingMortar.cementBags;
  const ceilingPsandCft = ceilingMortar.sandCft;
  const ceilingPlasterMatCost = (ceilingCementBags * rates.cement) + (ceilingPsandCft * rates.psand);
  const ceilingPlasterLabCost = totalCeilingSqft * (Number(rates.labourCeilingPlasterPerSqft ?? 0));
  const ceilingPlasterTotalCost = ceilingPlasterMatCost + ceilingPlasterLabCost;

  // Wall Inner (1:6) & Outer (1:6) Plaster:
  const calcWallPlasterMix = (area, mixId) => {
    const volume = area * 0.0625;
    const defaultBags = (volume / 35.314) * 7.5;
    return calcMortarMix(volume, mixId, defaultBags, defaultBags * (20.0 / 3.0), { unit: 'Sq.ft', qty: area });
  };
  const innerWallMortar = calcWallPlasterMix(netInnerPlasteringSqft, matSel.innerWallPlasterMixId ?? matSel.wallPlasterMixId);
  const outerWallMixId = matSel.outerWallPlasterMixId ?? matSel.wallPlasterMixId;
  const outerWallMix = calcWallPlasterMix(totalOuterPlasteringSqft, outerWallMixId);
  const outerWallMortar = { ...outerWallMix, cementBags: (!outerWallMixId || outerWallMixId === 'mortar_plaster_1_6') && usesDefaultBasis(outerWallMixId)
    ? totalOuterPlasteringSqft * 0.013 : outerWallMix.cementBags };
  const wallPlasterCementBags = innerWallMortar.cementBags + outerWallMortar.cementBags;
  const wallPlasterPsandCft = innerWallMortar.sandCft + outerWallMortar.sandCft;
  const innerWallPlasterMatCost = innerWallMortar.cementBags * rates.cement + innerWallMortar.sandCft * rates.psand;
  const outerWallPlasterMatCost = outerWallMortar.cementBags * rates.cement + outerWallMortar.sandCft * rates.psand;

  const wallPlasterMatCost = (wallPlasterCementBags * rates.cement) + (wallPlasterPsandCft * rates.psand);
  const innerPlasterLabCost = netInnerPlasteringSqft * rates.labourInnerPlasterPerSqft;
  const outerPlasterLabCost = totalOuterPlasteringSqft * rates.labourOuterPlasterPerSqft;
  const wallPlasterTotalCost = wallPlasterMatCost + innerPlasterLabCost + outerPlasterLabCost;

  // -------------------------------------------------------------
  // 7. SILL BEAM, LINTEL BEAM & LOFTS/SUNSHADES RCC
  // -------------------------------------------------------------
  // From DATA SHEET Section 8 & Sheet 5.SILL & LINTEL
  // Brickwork wall length sum for lintel default (DATA SHEET D116 = +C51+C52+C53+C54 = 245 rft)
  const totalBrickworkWallLength = (brickwork?.walls || []).reduce((acc, w) => acc + (Number(w.length) || 0), 0);

  // Sill length defaults to computed ground floor perimeter (2*(L+B) = 122 RFT) unless isSillManual is true
  const sillLen = (currentSillLintel?.isSillManual && currentSillLintel?.sillLength !== undefined && currentSillLintel?.sillLength !== '')
    ? Number(currentSillLintel.sillLength)
    : (computedGfPerimeter || bsmPerimeter || Number(currentSillLintel?.sillLength) || 0);
  const sillWidth = Number(currentSillLintel?.sillB) || 0;
  const sillThk = Number(currentSillLintel?.sillD) || 0;
  const sillVolCft = sillLen * sillWidth * sillThk;

  const basementBeltLen = currentSillLintel?.isBasementBeltManual
    ? (Number(currentSillLintel.basementBeltLength) || 0)
    : (bsmPerimeter || Number(currentSillLintel?.basementBeltLength) || 0);
  const basementBeltWidth = Number(currentSillLintel?.basementBeltB ?? 0.75) || 0;
  const basementBeltDepth = Number(currentSillLintel?.basementBeltD ?? 0.5) || 0;
  const basementBeltVolCft = basementBeltLen * basementBeltWidth * basementBeltDepth;

  // Lintel length defaults to total superstructure wall runs length (245 RFT) unless isLintelManual is true
  const lintelLen = (currentSillLintel?.isLintelManual && currentSillLintel?.lintelLength !== undefined && currentSillLintel?.lintelLength !== '')
    ? Number(currentSillLintel.lintelLength)
    : (totalBrickworkWallLength || Number(currentSillLintel?.lintelLength) || 0);
  const lintelWidth = Number(currentSillLintel?.lintelB) || 0;
  const lintelThk = Number(currentSillLintel?.lintelD) || 0;
  const lintelVolCft = lintelLen * lintelWidth * lintelThk;

  // Sill M15 Concrete (or selected grade)
  const sillMix = calcConcreteMix(sillVolCft, matSel.sillGradeId ?? matSel.sillLintelGradeId, 'grade_m15');
  const sillCementBags = sillMix.cementBags;
  const sillRebar = beamSteelEstimate(sillLen, sillWidth, sillThk, 'sill', { count: 2, diameter: 8 });
  const sillSteelKg = sillRebar.kg;
  const sillSandCft = sillMix.sandCft;
  const sillAggCft = sillMix.aggCft;
  const sillMatCost = (sillCementBags * rates.cement) + (sillSteelKg * rates.steel) + (sillSandCft * rates.msand) + (sillAggCft * rates.aggregate);
  const sillLabCost = sillLen * rates.labourSillBeamPerRft;
  const sillTotalCost = sillMatCost + sillLabCost;

  // Lintel M15 Concrete (or selected grade)
  const lintelMix = calcConcreteMix(lintelVolCft, matSel.lintelGradeId ?? matSel.sillLintelGradeId, 'grade_m15');
  const lintelCementBags = lintelMix.cementBags;
  const lintelRebar = beamSteelEstimate(lintelLen, lintelWidth, lintelThk, 'lintel', { diameter: 10 });
  const lintelSteelKg = lintelRebar.kg;
  const lintelSandCft = lintelMix.sandCft;
  const lintelAggCft = lintelMix.aggCft;
  const lintelMatCost = (lintelCementBags * rates.cement) + (lintelSteelKg * rates.steel) + (lintelSandCft * rates.msand) + (lintelAggCft * rates.aggregate);
  const lintelLabCost = lintelLen * rates.labourLintelBeamPerRft;
  const lintelTotalCost = lintelMatCost + lintelLabCost;

  // Basement belt is priced as a separate M15 beam using the lintel reinforcement and labour basis.
  const basementBeltMix = calcConcreteMix(basementBeltVolCft, matSel.basementBeltGradeId ?? matSel.lintelGradeId ?? matSel.sillLintelGradeId, 'grade_m15');
  const basementBeltCementBags = basementBeltMix.cementBags;
  const basementBeltRebar = beamSteelEstimate(basementBeltLen, basementBeltWidth, basementBeltDepth, 'basementBelt', {});
  const basementBeltSteelKg = basementBeltRebar.kg;
  const basementBeltSandCft = basementBeltMix.sandCft;
  const basementBeltAggCft = basementBeltMix.aggCft;
  const basementBeltMatCost = (basementBeltCementBags * rates.cement) + (basementBeltSteelKg * rates.steel) + (basementBeltSandCft * rates.msand) + (basementBeltAggCft * rates.aggregate);
  const basementBeltLabCost = basementBeltLen * rates.labourLintelBeamPerRft;
  const basementBeltTotalCost = basementBeltMatCost + basementBeltLabCost;
  const totalBeamConcreteCft = sillVolCft + lintelVolCft + basementBeltVolCft;

  // Lofts, Sunshades & Counter Slabs RCC
  let totalLoftsVolumeCft = 0;
  let totalSlabSurfaceAreaSqft = 0;

  const itemizedSlabs = rawSlabs.map((s) => {
    const isSunshadeSlab = s.id === 's3' || /window sunshade/i.test(String(s.name || ''));
    const l = isSunshadeSlab && !s.isLengthManual
      ? (Number(linkedSunshadeSurface?.length ?? s.length) || 0)
      : (Number(s.length) || 0);
    const b = isSunshadeSlab && !s.isBreadthManual
      ? (Number(linkedSunshadeSurface?.height ?? s.breadth) || 0)
      : (Number(s.breadth) || 0);
    const d = Number(s.depth) || 0;
    const faces = isParanSlab(s) ? Math.max(0, Math.floor(Number(s.faces ?? 1) || 0)) : 1;
    const areaSqft = l * b * faces;
    const vol = l * b * d;
    totalSlabSurfaceAreaSqft += areaSqft;
    totalLoftsVolumeCft += vol;
    return { ...s, length: l, breadth: b, depth: d, faces, areaSqft, volumeCft: vol };
  });

  // Lofts Concrete Material (M20: 8.064 bags/m3, 3.2 kg/cft steel)
  const loftsMix = calcConcreteMix(totalLoftsVolumeCft, matSel.loftsGradeId, 'grade_m20');
  const loftsCementBags = loftsMix.cementBags;
  const loftsSteelKg = steelKgFor('lofts', totalLoftsVolumeCft, 3.9);
  const loftsSandCft = loftsMix.sandCft;
  const loftsAggCft = loftsMix.aggCft;
  const loftsMatCost = (loftsCementBags * rates.cement) + (loftsSteelKg * rates.steel) + (loftsSandCft * rates.msand) + (loftsAggCft * rates.aggregate);
  const loftsLabCost = totalLoftsVolumeCft * rates.labourLoftsSunshadesPerCft;
  const loftsTotalCost = loftsMatCost + loftsLabCost;

    // -------------------------------------------------------------
  // 8. TILES & GRANITE WORK (Sheet 6.TILES WORK & BOQ Items 30-38)
  // -------------------------------------------------------------
  const tilesInput = data?.tiles || {};
  const scInput = data?.staircase || {};
  
  // Calculate dynamic room areas from plastering.rooms if user altered rooms:
  const roomsList = plastering?.rooms || [];
  const hallRooms = roomsList.filter(r => /hall/i.test(r.name));
  const bedRooms = roomsList.filter(r => /bed/i.test(r.name));
  const poojaRooms = roomsList.filter(r => /pooja/i.test(r.name));
  const kitchenRooms = roomsList.filter(r => /kitchen/i.test(r.name));
  const toiletRooms = roomsList.filter(r => /toilet|toielt|bath/i.test(r.name));
  const porticoRooms = roomsList.filter(r => /portico|parking/i.test(r.name));
  const counterRooms = roomsList.filter(r => /counter/i.test(r.name));

  const sumArea = (arr) => arr.reduce((acc, r) => acc + ((Number(r.length) || 0) * (Number(r.breadth) || 0)), 0);

  const dynFlooringSqft = sumArea(hallRooms) + sumArea(bedRooms) + sumArea(poojaRooms) + sumArea(kitchenRooms);
  const flooringRooms = [...hallRooms, ...bedRooms, ...poojaRooms, ...kitchenRooms];
  const skirtingRooms = [...flooringRooms, ...porticoRooms];
  const skirtingPerimeterSum = skirtingRooms.reduce((acc, r) => acc + (2 * ((Number(r.length) || 0) + (Number(r.breadth) || 0))), 0);
  const dynBathroomFloorSqft = sumArea(toiletRooms);
  const dynParkingSqft = sumArea(porticoRooms);
  const bathroomTileWallHeight = Number(tilesInput?.bathroomWallHeight) > 0 ? Number(tilesInput.bathroomWallHeight) : 10;
  const kitchenWallSources = (counterRooms.length ? counterRooms : kitchenRooms).map((room, idx) => ({
    sourceKey: `kitchen:${room.id || idx}`,
    kind: 'kitchen',
    name: 'Kitchen Wall Cladding',
    length: Number(room.length) || 0,
    height: 4,
  }));
  const bathroomWallSources = toiletRooms.map((room, idx) => ({
    sourceKey: `bathroom:${room.id || idx}`,
    kind: 'bathroom',
    name: `${room.name || `Bathroom ${idx + 1}`} Wall Dado`,
    length: 2 * ((Number(room.length) || 0) + (Number(room.breadth) || 0)),
    height: Number(room.height) > 0 ? Number(room.height) : bathroomTileWallHeight,
  }));
  const defaultCladdingRows = [...kitchenWallSources, ...bathroomWallSources].map((row) => ({
    ...row,
    id: `auto-${row.sourceKey}`,
    isLengthManual: false,
    isHeightManual: false,
  }));
  // Preserve saved manual wall-area overrides from estimates created before the wall schedule existed.
  if (!tilesInput.wallCladdingScheduleInitialized && (!Array.isArray(tilesInput.wallCladdingItems) || tilesInput.wallCladdingItems.length === 0)) {
    if (tilesInput.isKitchenWallManual && tilesInput.kitchenWallArea !== undefined && tilesInput.kitchenWallArea !== '') {
      defaultCladdingRows.splice(0, kitchenWallSources.length, {
        id: 'legacy-kitchen-wall-area', kind: 'kitchen', name: 'Kitchen Wall Cladding',
        replacesSourceKeys: kitchenWallSources.map((row) => row.sourceKey),
        length: Number(tilesInput.kitchenWallArea) || 0, height: 1, isLengthManual: true, isHeightManual: true,
      });
    }
    if (tilesInput.isBathroomWallManual && tilesInput.bathroomWallArea !== undefined && tilesInput.bathroomWallArea !== '') {
      const bathroomStart = defaultCladdingRows.findIndex((row) => row.kind === 'bathroom');
      if (bathroomStart >= 0) defaultCladdingRows.splice(bathroomStart, bathroomWallSources.length, {
        id: 'legacy-bathroom-wall-area', kind: 'bathroom', name: 'Bathroom Wall Dado',
        replacesSourceKeys: bathroomWallSources.map((row) => row.sourceKey),
        length: Number(tilesInput.bathroomWallArea) || 0, height: 1, isLengthManual: true, isHeightManual: true,
      });
      else defaultCladdingRows.push({
        id: 'legacy-bathroom-wall-area', kind: 'bathroom', name: 'Bathroom Wall Dado',
        replacesSourceKeys: bathroomWallSources.map((row) => row.sourceKey),
        length: Number(tilesInput.bathroomWallArea) || 0, height: 1, isLengthManual: true, isHeightManual: true,
      });
    }
  }
  const storedCladdingRows = Array.isArray(tilesInput.wallCladdingItems) ? tilesInput.wallCladdingItems : null;
  // Keep manual rows, but always refresh linked rows from the current room inputs.
  // Older saved projects can contain an empty or stale wallCladdingItems array;
  // using it as the whole schedule silently zeroes the bathroom/kitchen BOQ items.
  const excludedSourceKeys = new Set(Array.isArray(tilesInput.excludedCladdingSourceKeys)
    ? tilesInput.excludedCladdingSourceKeys : []);
  // Legacy manual area rows replace their corresponding linked sources.
  for (const row of storedCladdingRows || []) {
    for (const key of Array.isArray(row.replacesSourceKeys) ? row.replacesSourceKeys : []) excludedSourceKeys.add(key);
  }
  const availableSources = defaultCladdingRows.filter((row) => !excludedSourceKeys.has(row.sourceKey));
  const linkedSourceKeys = new Set((storedCladdingRows || []).filter((row) => row.sourceKey).map((row) => row.sourceKey));
  const savedManualRows = (storedCladdingRows || []).filter((row) => !row.sourceKey);
  const savedLinkedRows = (storedCladdingRows || []).filter((row) => row.sourceKey)
    .filter((row) => availableSources.some((source) => source.sourceKey === row.sourceKey));
  const tileCladdingRows = [
    ...savedLinkedRows,
    ...availableSources.filter((row) => !linkedSourceKeys.has(row.sourceKey)),
    ...savedManualRows,
  ];
  const tileCladdingItems = tileCladdingRows.map((row) => {
    const linked = row.sourceKey ? defaultCladdingRows.find((source) => source.sourceKey === row.sourceKey) : null;
    const length = row.isLengthManual ? (Number(row.length) || 0) : (Number(linked?.length ?? row.length) || 0);
    const height = row.isHeightManual ? (Number(row.height) || 0) : (Number(linked?.height ?? row.height) || 0);
    return { ...row, length, height, area: length * height };
  });
  const dynSkirtingRft = skirtingPerimeterSum > 0 ? ((skirtingPerimeterSum / 4) * 1.33) : 0;
  // Granite countertop follows the actual counter slab area in Section 7.
  // Lofts and sunshades are separate RCC surfaces and do not receive countertop granite.
  const dynCountertopSqft = itemizedSlabs
    .filter((slab) => /counter/i.test(String(slab.name || '')) && !/loft|sunshade/i.test(String(slab.name || '')))
    .reduce((sum, slab) => sum + slab.areaSqft, 0);

  const tileFlooringSqft = (tilesInput?.isFlooringManual && tilesInput.flooringArea !== undefined && tilesInput.flooringArea !== '') 
    ? Number(tilesInput.flooringArea) 
    : (dynFlooringSqft > 0 ? dynFlooringSqft : (Number(tilesInput?.flooringArea) || 0));

  const tileBathroomFloorSqft = (tilesInput?.isBathroomFloorManual && tilesInput.bathroomFloorArea !== undefined && tilesInput.bathroomFloorArea !== '') 
    ? Number(tilesInput.bathroomFloorArea) 
    : (dynBathroomFloorSqft > 0 ? dynBathroomFloorSqft : (Number(tilesInput?.bathroomFloorArea) || 0));

  const tileParkingSqft = (tilesInput?.isParkingManual && tilesInput.parkingArea !== undefined && tilesInput.parkingArea !== '') 
    ? Number(tilesInput.parkingArea) 
    : (dynParkingSqft > 0 ? dynParkingSqft : (Number(tilesInput?.parkingArea) || 0));

  const tileKitchenWallSqft = tileCladdingItems.filter((row) => row.kind !== 'bathroom').reduce((sum, row) => sum + row.area, 0);
  const tileBathroomWallSqft = tileCladdingItems.filter((row) => row.kind === 'bathroom').reduce((sum, row) => sum + row.area, 0);

  const tileSkirtingRft = (tilesInput?.isSkirtingManual && tilesInput.skirtingLength !== undefined && tilesInput.skirtingLength !== '') 
    ? Number(tilesInput.skirtingLength) 
    : (dynSkirtingRft > 0 ? dynSkirtingRft : (Number(tilesInput?.skirtingLength) || 0));

  const tileCountertopSqft = (tilesInput?.isCountertopManual && tilesInput.countertopArea !== undefined && tilesInput.countertopArea !== '') 
    ? Number(tilesInput.countertopArea) 
    : dynCountertopSqft;

  // Tile Material Costs (Supply)
  const tileFlooringMatCost = tileFlooringSqft * (rates.rateFlooringTile ?? 60);
  const tileBathroomFloorMatCost = tileBathroomFloorSqft * (rates.rateBathroomFloorTile ?? 50);
  const tileParkingMatCost = tileParkingSqft * (rates.rateParkingTile ?? 50);
  const tileKitchenWallMatCost = tileKitchenWallSqft * (rates.rateKitchenWallTile ?? 50);
  const tileBathroomWallMatCost = tileBathroomWallSqft * (rates.rateBathroomWallTile ?? 50);
  const tileSkirtingMatCost = tileSkirtingRft * (rates.rateSkirtingTile ?? 60);
  const tileCountertopMatCost = tileCountertopSqft * (rates.rateCountertopGranite ?? 160);

  // Tile Laying Labour Costs
  const tileFlooringLabCost = tileFlooringSqft * (rates.tileFlooringLabour ?? 0);
  const tileBathroomFloorLabCost = tileBathroomFloorSqft * (rates.tileBathroomFloorLabour ?? 0);
  const tileParkingLabCost = tileParkingSqft * (rates.tileParkingLabour ?? 0);
  const tileKitchenWallLabCost = tileKitchenWallSqft * (rates.tileKitchenWallLabour ?? 0);
  const tileBathroomWallLabCost = tileBathroomWallSqft * (rates.tileBathroomWallLabour ?? 0);
  const tileSkirtingLabCost = (tileSkirtingRft / 8) * 6 * 4 * (rates.tileSkirtingLabour ?? 0);
  const tileCountertopLabCost = tileCountertopSqft * (rates.graniteCountertopLabour ?? 0);

  // Staircase Granite Area & Cost (shared between Section 9 Tiles & Section 13 Staircase)
  const scWidth = Number(scInput.width) || 0;
  const rawScTread = Number(scInput.tread) || 0;
  const rawScRiser = Number(scInput.riser) || 0;
  // Convert inches to feet when entered in inches (>= 2), preserving legacy ft values
  const scTread = rawScTread >= 2 ? rawScTread / 12 : rawScTread;
  const scRiser = rawScRiser >= 2 ? rawScRiser / 12 : rawScRiser;
  const scStepsCount = Number(scInput.stepsCount) || 0;
  const scLandingArea = Number(scInput.landingArea) || 0;
  const scHandrailLength = Number(scInput.handrailLength) || 0;
  const explicitStepGraniteArea = Number(scInput.stepGraniteArea) || 0;
  const scStepGraniteArea = explicitStepGraniteArea > 0
    ? (explicitStepGraniteArea * scStepsCount) + scLandingArea
    : (((scWidth * scTread) + (scWidth * scRiser)) * scStepsCount + scLandingArea);
  const scGraniteCost = scStepGraniteArea * (rates.rateStaircaseGranite ?? 160);

  // BOQ Araldite & Tile Paste quantity is the sum of the Kitchen Wall,
  // Bathroom Wall and Skirting BOQ quantities.
  const tilePasteAreaSqft = [
    tileKitchenWallSqft,
    tileBathroomWallSqft,
    tileSkirtingRft,
  ].reduce((total, area) => total + (Number(area) || 0), 0);
  const tilePasteCost = tilePasteAreaSqft * (rates.rateTilePasteAraldite ?? 0);

  // Tile Underbed Mortar (2.5" thick mortar bed = 0.21 ft; 7.5 bags/m³ cement & 20/3 cft/bag M-Sand)
  const tileMortarAreaSqft = (tileFlooringSqft + tileBathroomFloorSqft + tileParkingSqft + tileCountertopSqft + scStepGraniteArea > 0)
    ? (tileFlooringSqft + tileBathroomFloorSqft + tileParkingSqft + tileCountertopSqft + scStepGraniteArea)
    : 0;
  const tileMortarVolumeCft = tileMortarAreaSqft * 0.21;
  const defaultTileMortarBags = (tileMortarVolumeCft / 35.314) * 7.5;
  const tileMortar = calcMortarMix(tileMortarVolumeCft, matSel.tileMortarMixId, defaultTileMortarBags, defaultTileMortarBags * (20 / 3), { unit: 'Sq.ft', qty: tileMortarAreaSqft });
  const tileMortarCementBags = tileMortar.cementBags;
  const tileMortarSandCft = tileMortar.sandCft;
  const tileMortarCost = (tileMortarCementBags * rates.cement) + (tileMortarSandCft * rates.msand);

  // Total Tiles & Granite Material & Labour (matching Excel 11.BOQ Items 30-38)
  const totalTilesMatCost = tileFlooringMatCost + tileBathroomFloorMatCost + tileParkingMatCost + 
    tileKitchenWallMatCost + tileBathroomWallMatCost + tileSkirtingMatCost + tileCountertopMatCost + 
    tilePasteCost + tileMortarCost;
  const totalTilesLabCost = tileFlooringLabCost + tileBathroomFloorLabCost + tileParkingLabCost + 
    tileKitchenWallLabCost + tileBathroomWallLabCost + tileSkirtingLabCost + tileCountertopLabCost +
    scGraniteCost;
  const totalTilesCost = totalTilesMatCost + totalTilesLabCost;

  // -------------------------------------------------------------
  // 10. DOORS & WINDOWS JOINERY (Sheet 7.DOOR & WINDOW & BOQ Items 25-29)
  // -------------------------------------------------------------
  const rawJoinery = Array.isArray(data?.joinery?.items) ? data.joinery.items : [];
  const openingRows = Array.isArray(brickwork?.openings) ? brickwork.openings : [];

  let totalJoineryCost = 0;
  let totalJoineryAreaSqft = 0;
  const itemizedJoinery = rawJoinery.map(j => {
    const linkedOpenings = !j.isManual && Array.isArray(j.sourceOpeningIds)
      ? openingRows.filter((opening) => j.sourceOpeningIds.includes(opening.id))
      : [];
    const linkedNos = linkedOpenings.reduce((sum, opening) => sum + (Number(opening.nos) || 0), 0);
    const area = linkedOpenings.length > 0
      ? linkedOpenings.reduce((sum, opening) => sum + (Number(opening.width) || 0) * (Number(opening.height) || 0) * (Number(opening.nos) || 0), 0)
      : (Number(j.length) || 0) * (Number(j.height) || 0) * (Number(j.nos) || 0);
    const dimensionMatches = linkedOpenings.length > 0 && linkedOpenings.every((opening) =>
      Number(opening.width) === Number(linkedOpenings[0].width) && Number(opening.height) === Number(linkedOpenings[0].height)
    );
    const l = linkedOpenings.length > 0 ? (dimensionMatches ? Number(linkedOpenings[0].width) || 0 : 0) : (Number(j.length) || 0);
    const h = linkedOpenings.length > 0 ? (dimensionMatches ? Number(linkedOpenings[0].height) || 0 : 0) : (Number(j.height) || 0);
    const nos = linkedOpenings.length > 0 ? linkedNos : (Number(j.nos) || 0);
    const rate = Number(j.rate) || 0;
    const cost = area * rate;
    totalJoineryCost += cost;
    totalJoineryAreaSqft += area;
    return { ...j, length: l, height: h, nos, area, rate, cost, linkedOpeningCount: linkedOpenings.length };
  });

  // -------------------------------------------------------------
  // 11. ROOF SLAB & ROOF BEAM CONCRETE (Sheet 8.SLAB CONCRETE & BOQ Item 20)
  // -------------------------------------------------------------
  const roofSlabInput = data?.roofSlab || {};
  // If user hasn't explicitly set isBeamManual, auto-link to activePbMasterLength (PB1 or totalPbLength) from Section 3!
  const roofBeamLength = (roofSlabInput?.isBeamManual && roofSlabInput?.beamLength !== undefined && roofSlabInput?.beamLength !== '')
    ? Number(roofSlabInput.beamLength)
    : (activePbMasterLength || Number(roofSlabInput?.beamLength) || 0);
  const roofBeamBreadth = Number(roofSlabInput.beamBreadth) || 0;
  const roofBeamDepth = Number(roofSlabInput.beamDepth) || 0;
  const extraRoofFloors = Array.isArray(roofSlabInput.extraFloors) ? roofSlabInput.extraFloors : [];
  const extraBeamVol = extraRoofFloors.reduce((sum, fl) => sum + ((Number(fl.beamL) || 0) * (Number(fl.beamB) || 0) * (Number(fl.beamD) || 0)), 0);
  const roofBeamVolumeCft = (roofBeamLength * roofBeamBreadth * roofBeamDepth) + extraBeamVol;
  const roofBeamCost = roofBeamVolumeCft * (rates.rateRoofBeamConcretePerCft ?? 0);

  // If user hasn't explicitly set isSlabManual, auto-link to Ground Floor Area (gfArea) from Section 1!
  const roofSlabArea = (roofSlabInput?.isSlabManual && roofSlabInput?.slabArea !== undefined && roofSlabInput?.slabArea !== '')
    ? Number(roofSlabInput.slabArea)
    : (gfArea || Number(roofSlabInput?.slabArea) || 0);
  const roofSlabThickness = Number(roofSlabInput.slabThickness) || 0; // 5 inches
  const extraSlabVol = extraRoofFloors.reduce((sum, fl) => sum + ((Number(fl.slabArea) || 0) * (Number(fl.slabD) || 0)), 0);
  const roofSlabVolumeCft = (roofSlabArea * roofSlabThickness) + extraSlabVol;
  const roofSlabCost = roofSlabVolumeCft * (rates.rateRoofSlabConcretePerCft ?? 0);

  const totalRoofConcreteVolumeCft = roofBeamVolumeCft + roofSlabVolumeCft;
  const totalRoofConcreteCost = roofBeamCost + roofSlabCost;

  // Roof Concrete BOM Breakdown (M20 default or selected grade)
  const roofBeamMix = calcConcreteMix(roofBeamVolumeCft, matSel.roofBeamGradeId ?? matSel.roofGradeId, 'grade_m20');
  const roofSlabMix = calcConcreteMix(roofSlabVolumeCft, matSel.roofSlabGradeId ?? matSel.roofGradeId, 'grade_m20');
  const roofCementBags = roofBeamMix.cementBags + roofSlabMix.cementBags;
  const roofSlabAreaForSteel = (roofSlabThickness > 0 ? roofSlabArea : 0)
    + extraRoofFloors.reduce((sum, floor) => sum + (Number(floor.slabD) > 0 ? (Number(floor.slabArea) || 0) : 0), 0);
  const roofBeamSteelKg = roofBeamVolumeCft * 7.85;
  const roofSlabSteelKg = roofSlabAreaForSteel * 1.48;
  const roofSteelKg = totalRoofConcreteVolumeCft > 0
    ? (hasSteelTakeoff('roof') ? Number(steelTakeoff.roof) : roofBeamSteelKg + roofSlabSteelKg)
    : 0;
  // A verified roof takeoff covers both rows. Allocate it in proportion to the preliminary weights.
  const preliminaryRoofSteelKg = roofBeamSteelKg + roofSlabSteelKg;
  const roofBeamRowSteelKg = preliminaryRoofSteelKg > 0 ? roofSteelKg * roofBeamSteelKg / preliminaryRoofSteelKg : 0;
  const roofSlabRowSteelKg = roofSteelKg - roofBeamRowSteelKg;
  const roofSandCft = roofBeamMix.sandCft + roofSlabMix.sandCft;
  const roofAggCft = roofBeamMix.aggCft + roofSlabMix.aggCft;

  // -------------------------------------------------------------
  // 12. PAINTING WORK (Sheet 9.PAINTING & BOQ Items 39-41)
  // -------------------------------------------------------------
  const paintingInput = data?.painting || {};
  // Dynamically linked to plastering unless isManual
  // Keep inner-wall painting BOQ quantity aligned with the calculated inner plaster output.
  const paintInnerSqft = netInnerPlasteringSqft;

  const paintOuterSqft = (paintingInput?.isOuterManual && paintingInput.outerWallArea !== undefined && paintingInput.outerWallArea !== '')
    ? Number(paintingInput.outerWallArea)
    : (totalOuterPlasteringSqft > 0 ? totalOuterPlasteringSqft : (Number(paintingInput?.outerWallArea) || 0));

  const paintCeilingSqft = (paintingInput?.isCeilingManual && paintingInput.ceilingArea !== undefined && paintingInput.ceilingArea !== '')
    ? Number(paintingInput.ceilingArea)
    : (totalCeilingSqft > 0 ? totalCeilingSqft : (Number(paintingInput?.ceilingArea) || 0));

  const paintInnerCost = paintInnerSqft * (rates.rateInnerWallPainting ?? 0);
  const paintOuterCost = paintOuterSqft * (rates.rateOuterWallPainting ?? 0);
  const paintCeilingCost = paintCeilingSqft * (rates.rateCeilingPainting ?? 0);
  const areaWisePaintingCost = paintInnerCost + paintOuterCost + paintCeilingCost;
  const paintFlatDirectCost = totalBuiltupArea * (Number(rates.paintMaterialRate ?? 50) + Number(rates.paintLabourRate ?? 80));
  const totalPaintingCost = areaWisePaintingCost;

  // -------------------------------------------------------------
  // 13. STAIRCASE WORKS (Sheet 10.STAIRCASE & BOQ Items 21, 23)
  // -------------------------------------------------------------
  // Triangular brickwork volume per step = ½ × tread × riser × step width.
  const scBrickworkVolumePerStep = 0.5 * scTread * scRiser * scWidth;
  const scBrickworkVolumeCft = scStepsCount * scBrickworkVolumePerStep;
  const scBrickSpec = getBrickSpec(matSel.staircaseBrickId, 12, rates.brickChamber);
  const scMortarFraction = masonryMortarFraction(matSel.staircaseBrickId || 'brick_chamber', scBrickSpec.nosPerCft, scInput.mortarVolumePercent);
  const scBrickNos = scBrickworkVolumeCft * scBrickSpec.nosPerCft;
  const scBrickMix = masonryMortarMix(scBrickworkVolumeCft * (scMortarFraction ?? 0), matSel.staircaseMortarMixId, scBrickworkVolumeCft);
  const scUsesBrickFactor = (!matSel.staircaseBrickId || matSel.staircaseBrickId === 'brick_chamber')
    && (!matSel.staircaseMortarMixId || matSel.staircaseMortarMixId === 'mortar_brick_1_6') && usesDefaultBasis(matSel.staircaseMortarMixId);
  const scBrickMortar = { ...scBrickMix, cementBags: scUsesBrickFactor ? scBrickworkVolumeCft * 0.064 : scBrickMix.cementBags };
  const scBrickMatCost = scBrickNos * scBrickSpec.rate + scBrickMortar.cementBags * rates.cement + scBrickMortar.sandCft * rates.msand;
  const defaultScMortar = masonryMortarMix(scBrickworkVolumeCft * (masonryMortarFraction('brick_chamber', 12, null) ?? 0), '');
  const defaultScMaterialCost = scBrickworkVolumeCft * 12 * rates.brickChamber + scBrickworkVolumeCft * 0.064 * rates.cement + defaultScMortar.sandCft * rates.msand;
  const scBrickLabCost = Math.max(0, scBrickworkVolumeCft * (rates.rateStaircaseBrickSteps ?? 0) - defaultScMaterialCost);
  const scBrickworkCost = scBrickMatCost + scBrickLabCost;

  // Handrail
  const scHandrailCost = scHandrailLength * (rates.rateStaircaseHandrail ?? 0);

  // Waist Slab Concrete: L * B * D
  const scWaistL = Number(scInput.waistSlabLength) || 0;
  const scWaistB = Number(scInput.waistSlabBreadth) || 0;
  const scWaistD = Number(scInput.waistSlabDepth) || 0;
  const scConcreteVolumeCft = scWaistL * scWaistB * scWaistD;
  const scConcreteCost = scConcreteVolumeCft * (rates.rateStaircaseConcrete ?? 0);

  const totalStaircaseCost = scBrickworkCost + scGraniteCost + scHandrailCost + scConcreteCost;

  // Staircase Concrete BOM (M20 default or selected grade)
  const scMix = calcConcreteMix(scConcreteVolumeCft, matSel.staircaseGradeId, 'grade_m20');
  const scCementBags = scMix.cementBags;
  const scSteelKg = steelKgFor('staircase', scConcreteVolumeCft, 1.9);
  const scSandCft = scMix.sandCft;
  const scAggCft = scMix.aggCft;

  // -------------------------------------------------------------
  // 14. OTHERS: ELECTRICAL, PLUMBING & TERRACE SURKHI (DATA SHEET Row 167)
  // -------------------------------------------------------------
  const othersInput = data?.others || {};
  // Excel DATA SHEET D169 links Electrical & Plumbing area to ground-floor area A5.
  const electricalSqft = (othersInput?.isElectricalManual && othersInput.electricalArea !== undefined && othersInput.electricalArea !== '')
    ? Number(othersInput.electricalArea)
    : gfArea;

  // Excel DATA SHEET D170 = ground-floor area A5 - outer perimeter G42 * 0.75.
  const dynamicSurkhiArea = Math.max(0, gfArea - (computedGfPerimeter * 0.75));
  const terraceSurkhiSqft = (othersInput?.isSurkhiManual && othersInput.terraceSurkhiArea !== undefined && othersInput.terraceSurkhiArea !== '')
    ? Number(othersInput.terraceSurkhiArea)
    : (dynamicSurkhiArea > 0 ? dynamicSurkhiArea : 0);

  const electricalTotalCost = electricalSqft * (rates.rateElectricalPlumbing ?? 0);
  const surkhiThicknessFt = Number(othersInput?.surkhiThickness) > 0 ? Number(othersInput.surkhiThickness) : 0.25;
  const terraceSurkhiVolumeCft = terraceSurkhiSqft * surkhiThicknessFt;
  const terraceLimeBags = (terraceSurkhiSqft / 100) * 3;
  const terraceSurkhiTotalCost = (terraceSurkhiVolumeCft * (rates.rateTerraceBrickbatPerCft ?? 0)) + (terraceLimeBags * (rates.rateTerraceLimePerBag ?? 0));

  const terracePlasterSqft = othersInput.isTerracePlasterManual && othersInput.terracePlasterArea !== undefined && othersInput.terracePlasterArea !== ''
    ? Math.max(0, Number(othersInput.terracePlasterArea) || 0) : terraceSurkhiSqft;
  const terracePlasterMatCost = terracePlasterSqft * (rates.rateTerracePlasterMaterialPerSqft ?? 0);
  const terracePlasterLabCost = terracePlasterSqft * (rates.rateTerracePlasterLabourPerSqft ?? 0);
  const terracePlasterCost = terracePlasterMatCost + terracePlasterLabCost;

  const totalOthersCost = electricalTotalCost + terraceSurkhiTotalCost + terracePlasterCost;

  // -------------------------------------------------------------
  // 15. ADDITIONAL WORKS (DATA SHEET Row 173 & Sheet 12.Breakup)
  // -------------------------------------------------------------
  const rawAdditional = Array.isArray(data?.additionalWorks) ? data.additionalWorks : [];

  let totalAdditionalCost = 0;
  const itemizedAdditional = rawAdditional.map(item => {
    const qty = Number(item.qty) || 0;
    const rate = Number(item.rate) || 0;
    const cost = qty * rate;
    totalAdditionalCost += cost;
    return { ...item, qty, rate, cost };
  });

// -------------------------------------------------------------
  // TOTAL MATERIAL AGGREGATION (BOM)
  // -------------------------------------------------------------
  const totalCementBags = 
    pccCementBags +
    footingCementBags +
    colCementBags +
    plinthCementBags +
    basementFlyashCementBags +
    bsmPlasterCementBags +
    flooringPccCementBags +
    chamberCementBags +
    scBrickMortar.cementBags +
    ceilingCementBags +
    wallPlasterCementBags +
    sillCementBags +
    lintelCementBags +
    basementBeltCementBags +
    loftsCementBags +
    roofCementBags +
    scCementBags +
    tileMortarCementBags;

  const totalSteelKg = 
    footingSteelKg +
    colSteelKg +
    plinthSteelKg +
    sillSteelKg +
    lintelSteelKg +
    basementBeltSteelKg +
    loftsSteelKg +
    roofSteelKg +
    scSteelKg;

  const totalSteelTons = totalSteelKg / 1000;

  const totalMsandCft = 
    pccSandCft +
    footingSandCft +
    colSandCft +
    plinthSandCft +
    basementFlyashSandCft +
    basementMsandLayerCft +
    flooringPccSandCft +
    chamberSandCft +
    scBrickMortar.sandCft +
    sillSandCft +
    lintelSandCft +
    basementBeltSandCft +
    loftsSandCft + roofSandCft + scSandCft + tileMortarSandCft;

  const totalPsandCft = 
    bsmPlasterSandCft + 
    ceilingPsandCft + 
    wallPlasterPsandCft;

  const totalAggregateCft = 
    pccAggCft +
    footingAggCft +
    colAggCft +
    plinthAggCft +
    flooringPccAggCft +
    sillAggCft +
    lintelAggCft +
    basementBeltAggCft +
    loftsAggCft + roofAggCft + scAggCft;

  const totalGravelCft = basementGravelCft;
  const totalFlyashBricksNos = basementFlyashBricksNos;
  const totalChamberBricksNos = chamberBricksNos;

  // -------------------------------------------------------------
  // FINANCIAL TOTALS (Quote Mode matching Excel 12.Breakup)
  // -------------------------------------------------------------
  const roofBomMatCost = (roofCementBags * rates.cement) + (roofSteelKg * rates.steel) + (roofSandCft * rates.msand) + (roofAggCft * rates.aggregate);
  const scBomMatCost = (scCementBags * rates.cement) + (scSteelKg * rates.steel) + (scSandCft * rates.msand) + (scAggCft * rates.aggregate);

  // Civil Material excludes Loft/Sunshade/Counter slab and Tile Mortar (counted only in Tiles & Granite)
  const civilMaterialCost =
    pccMatCost +
    footingMatCost +
    colMatCost +
    plinthMaterialCost +
    basementBrickworkMatCost +
    basementPlasterMatCost +
    basementGravelMatCost +
    basementMsandMatCost +
    flooringPccMatCost +
    chamberBrickworkMatCost +
    ceilingPlasterMatCost +
    wallPlasterMatCost +
    sillMatCost +
    lintelMatCost +
    basementBeltMatCost +
    loftsMatCost +
    scBrickMatCost +
    roofBomMatCost +
    scBomMatCost +
    terraceSurkhiTotalCost;

  // Quote Mode: Flat Civil Labour = civilLabourPerSqft (default 450) * builtUpArea
  const civilLabourCost = totalBuiltupArea * Number(rates.civilLabourPerSqft ?? 450);
  const civilDirectCost = civilMaterialCost + civilLabourCost;

  // Itemized Civil Labour + Loft Cost (for Cost Check panel only, NOT in Quote total)
  const itemizedCivilLabourCost =
    excavationLabCost +
    pccLabCost +
    footingLabCost +
    colLabCost +
    backfillingLabCost +
    plinthExcavationLabCost +
    plinthConcreteLabCost +
    basementBrickworkLabCost +
    basementPlasterLabCost +
    basementGravelLabCost +
    flooringPccLabCost +
    chamberBrickworkLabCost +
    ceilingPlasterLabCost +
    innerPlasterLabCost +
    outerPlasterLabCost +
    sillLabCost +
    lintelLabCost +
    basementBeltLabCost +
    loftsTotalCost;

  let buildingDirectCost =
    civilDirectCost +
    loftsLabCost +
    scBrickLabCost +
    scHandrailCost +
    totalTilesCost +
    totalJoineryCost +
    electricalTotalCost +
    terracePlasterCost +
    totalPaintingCost;

  let totalDirectCost = buildingDirectCost + totalAdditionalCost;
  const marginPct = Number(rates.contractorMarginPct ?? 0);
  let contractorMarkup = (buildingDirectCost * marginPct) / 100;
  let buildingEstimate = buildingDirectCost + contractorMarkup;
  let grandTotalCost = buildingEstimate + totalAdditionalCost;
  let costPerSqft = totalBuiltupArea > 0 ? (buildingEstimate / totalBuiltupArea) : 0;

  const costCheck = {
    flatCivilLabourCost: civilLabourCost,
    itemizedCivilLabourCost,
    civilLabourDiff: civilLabourCost - itemizedCivilLabourCost,
    loftsIncludedCost: loftsTotalCost,
    flatPaintingCost: paintFlatDirectCost,
    areaWisePaintingCost,
    paintingDiff: paintFlatDirectCost - areaWisePaintingCost,
  };

  // -------------------------------------------------------------
  // ITEMIZED CIVIL BOQ SCHEDULE (Excel 11.BOQ Sheet Items 1 to 19)
  // -------------------------------------------------------------
  const totalPaintAreaSqft = paintInnerSqft + paintCeilingSqft + paintOuterSqft;
  const paintCostShare = (areaSqft) => {
    if (totalPaintAreaSqft > 0) return totalPaintingCost * (areaSqft / totalPaintAreaSqft);
    return totalPaintingCost / 3;
  };

  let boqSchedule = [
    {
      sno: 1,
      category: 'foundation',
      item: 'Earth excavation for footing',
      unit: 'CFT',
      qty: Math.round(totalExcavationCft * 10) / 10,
      materialCost: 0,
      labourCost: excavationLabCost,
      totalCost: excavationLabCost,
      spec: 'Manual/JCB excavation up to hard stratum'
    },
    {
      sno: 2,
      category: 'foundation',
      item: 'PCC 1:4:8 in foundation',
      unit: 'CFT',
      qty: Math.round(totalPccCft * 10) / 10,
      materialCost: pccMatCost,
      labourCost: pccLabCost,
      totalCost: pccTotalCost,
      spec: 'Plain cement concrete bed for footings'
    },
    {
      sno: 3,
      category: 'foundation',
      item: 'Footing Concrete M20 (1:1.5:3)',
      unit: 'CFT',
      qty: Math.round(totalFootingConcreteCft * 10) / 10,
      materialCost: footingMatCost,
      labourCost: footingLabCost,
      totalCost: footingTotalCost,
      spec: 'M20 RCC isolated footing sloped/box concrete'
    },
    {
      sno: 4,
      category: 'foundation',
      item: 'Column Concrete M20 (Stub)',
      unit: 'CFT',
      qty: Math.round(totalColumnConcreteCft * 100) / 100,
      materialCost: colMatCost,
      labourCost: colLabCost,
      totalCost: colTotalCost,
      spec: 'Column stubs from footing bed to plinth beam level'
    },
    {
      sno: 5,
      category: 'foundation',
      item: 'Back-Filling in Foundation',
      unit: 'CFT',
      qty: Math.round(totalFootingBackfillingCft * 10) / 10,
      materialCost: 0,
      labourCost: backfillingLabCost,
      totalCost: backfillingLabCost,
      spec: 'Refilling excavated pits with selected earth'
    },
    {
      sno: 6,
      category: 'plinth',
      item: 'Plinth Beam Excavation',
      unit: 'CFT',
      qty: Math.round(totalPlinthExcavationCft * 10) / 10,
      materialCost: 0,
      labourCost: plinthExcavationLabCost,
      totalCost: plinthExcavationLabCost,
      spec: 'Trench excavation for plinth tie beams'
    },
    {
      sno: 7,
      category: 'plinth',
      item: 'Plinth Beam Concrete M20',
      unit: 'CFT',
      qty: Math.round(totalPlinthConcreteCft * 100) / 100,
      materialCost: plinthMaterialCost,
      labourCost: plinthConcreteLabCost,
      totalCost: plinthConcreteTotalCost,
      spec: 'Reinforced cement concrete for plinth tie beams'
    },
    {
      sno: 8,
      category: 'plinth',
      item: 'Basement Brickwork (Flyash 1:6)',
      unit: 'CFT',
      qty: Math.round(basementBrickworkCft * 10) / 10,
      materialCost: basementBrickworkMatCost,
      labourCost: basementBrickworkLabCost,
      totalCost: basementBrickworkTotalCost,
      spec: 'Flyash brick masonry in CM 1:6 up to basement level'
    },
    {
      sno: 9,
      category: 'plinth',
      item: 'Basement Plastering (1:6 Both Sides)',
      unit: 'Sq.ft',
      qty: Math.round(basementPlasteringSqft * 10) / 10,
      materialCost: basementPlasterMatCost,
      labourCost: basementPlasterLabCost,
      totalCost: basementPlasterTotalCost,
      spec: 'Cement plastering for basement inner & outer faces'
    },
    {
      sno: 10,
      category: 'plinth',
      item: 'Basement Gravel Filling',
      unit: 'CFT',
      qty: Math.round(basementGravelCft * 10) / 10,
      materialCost: basementGravelMatCost,
      labourCost: basementGravelLabCost,
      totalCost: basementGravelTotalCost,
      spec: 'Selected quarry gravel filling in layers and consolidation'
    },
    {
      sno: 11,
      category: 'plinth',
      item: 'M-Sand 4" Cushion Layer above Gravel',
      unit: 'CFT',
      qty: Math.round(basementMsandLayerCft * 10) / 10,
      materialCost: basementMsandMatCost,
      labourCost: 0,
      totalCost: basementMsandMatCost,
      spec: 'Uniform 4 inch M-sand bedding layer'
    },
    {
      sno: 12,
      category: 'plinth',
      item: 'Flooring PCC 1:4:8',
      unit: 'Sq.ft',
      qty: Math.round(flooringPccSqft * 10) / 10,
      materialCost: flooringPccMatCost,
      labourCost: flooringPccLabCost,
      totalCost: flooringPccTotalCost,
      spec: 'PCC bed for ground floor tile/granite underbed'
    },
    {
      sno: 13,
      category: 'masonry',
      item: 'Superstructure Brickwork (Red Chamber 9" & 4.5")',
      unit: 'CFT',
      qty: Math.round(netBrickworkCft * 10) / 10,
      materialCost: chamberBrickworkMatCost,
      labourCost: chamberBrickworkLabCost,
      totalCost: chamberBrickworkTotalCost,
      spec: 'First class red chamber bricks in CM 1:6 after openings deduction'
    },
    {
      sno: 14,
      category: 'plastering',
      item: 'Ceiling Plastering (1:3 mix)',
      unit: 'Sq.ft',
      qty: Math.round(totalCeilingSqft * 10) / 10,
      materialCost: (ceilingPlasterTotalCost * 0.45),
      labourCost: (ceilingPlasterTotalCost * 0.55),
      totalCost: ceilingPlasterTotalCost,
      spec: 'Smooth ceiling plastering with CM 1:3 ratio'
    },
    {
      sno: 15,
      category: 'plastering',
      item: 'Inner Wall Plastering (1:6)',
      unit: 'Sq.ft',
      qty: Math.round(netInnerPlasteringSqft * 10) / 10,
      materialCost: innerWallPlasterMatCost,
      labourCost: innerPlasterLabCost,
      totalCost: innerWallPlasterMatCost + innerPlasterLabCost,
      spec: 'Internal smooth sponge finish plastering (CM 1:6)'
    },
    {
      sno: 16,
      category: 'plastering',
      item: 'Outer Wall Plastering (1:6)',
      unit: 'Sq.ft',
      qty: Math.round(totalOuterPlasteringSqft * 10) / 10,
      materialCost: outerWallPlasterMatCost,
      labourCost: outerPlasterLabCost,
      totalCost: outerWallPlasterMatCost + outerPlasterLabCost,
      spec: 'External weatherproof sand-face plastering (CM 1:6)'
    },
    {
      sno: 17,
      category: 'rcc',
      item: 'Sill Concrete Beam (M15)',
      unit: 'CFT',
      qty: Math.round(sillVolCft * 100) / 100,
      materialCost: sillMatCost,
      labourCost: sillLabCost,
      totalCost: sillTotalCost,
      spec: 'Continuous sill band concrete (L × B × D) with 2 nos 8mm steel bars'
    },
    {
      sno: 18,
      category: 'rcc',
      item: 'Lintel Concrete Beam (M15)',
      unit: 'CFT',
      qty: Math.round(lintelVolCft * 100) / 100,
      materialCost: lintelMatCost,
      labourCost: lintelLabCost,
      totalCost: lintelTotalCost,
      spec: 'Continuous lintel beam (L × B × D) throughout building with 10mm rebar'
    },
    {
      sno: 18.5,
      category: 'rcc',
      section: 'Superstructure Brickwork, Plastering & RCC',
      item: 'Basement Belt Beam (M15)',
      unit: 'CFT',
      qty: Math.round(basementBeltVolCft * 100) / 100,
      materialCost: basementBeltMatCost,
      labourCost: basementBeltLabCost,
      totalCost: basementBeltTotalCost,
      spec: 'Basement belt RCC concrete with lintel beam rate basis'
    },
    {
      sno: 19,
      category: 'rcc',
      item: 'Lofts, Sunshades & RCC Slabs (M20)',
      unit: 'CFT',
      qty: Math.round(totalLoftsVolumeCft * 10) / 10,
      materialCost: (loftsTotalCost * 0.65),
      labourCost: (loftsTotalCost * 0.35),
      totalCost: loftsTotalCost,
      spec: 'Cantilever sunshades, kitchen lofts and cupboard slabs'
    },
    {
      sno: 20,
      category: 'rcc',
      section: 'Superstructure Brickwork, Plastering & RCC',
      item: 'Roof Beam Concrete (M20)',
      unit: 'CFT',
      qty: Math.round(roofBeamVolumeCft * 100) / 100,
      materialCost: roofBeamCost * 0.65 + (roofBeamRowSteelKg - roofBeamSteelKg) * rates.steel,
      labourCost: roofBeamCost * 0.35,
      totalCost: roofBeamCost + (roofBeamRowSteelKg - roofBeamSteelKg) * rates.steel,
      spec: 'Roof beam RCC, reinforcement and shuttering'
    },
    {
      sno: 20.1,
      category: 'rcc',
      section: 'Superstructure Brickwork, Plastering & RCC',
      item: 'Roof Slab Concrete (M20)',
      unit: 'CFT',
      qty: Math.round(roofSlabVolumeCft * 100) / 100,
      materialCost: roofSlabCost * 0.65 + (roofSlabRowSteelKg - roofSlabSteelKg) * rates.steel,
      labourCost: roofSlabCost * 0.35,
      totalCost: roofSlabCost + (roofSlabRowSteelKg - roofSlabSteelKg) * rates.steel,
      spec: 'Roof slab RCC, reinforcement and staging'
    },
    {
      sno: 21,
      category: 'plastering',
      section: 'Superstructure Brickwork, Plastering & RCC',
      item: 'Terrace Surkhi & Weathering Course',
      unit: 'CFT',
      qty: Math.round(terraceSurkhiVolumeCft * 10) / 10,
      materialCost: (terraceSurkhiTotalCost * 0.60),
      labourCost: (terraceSurkhiTotalCost * 0.40),
      totalCost: terraceSurkhiTotalCost,
      spec: 'Brickbat surkhi concrete with terracotta tiles / lime mortar slope'
    },
    {
      sno: 21.1,
      category: 'plastering',
      section: 'Superstructure Brickwork, Plastering & RCC',
      item: 'Terrace Plastering Work',
      unit: 'Sq.ft',
      qty: Math.round(terracePlasterSqft * 100) / 100,
      materialCost: terracePlasterMatCost,
      labourCost: terracePlasterLabCost,
      totalCost: terracePlasterCost,
      spec: 'Terrace surface plastering, priced separately from the surkhi weathering course'
    },
    {
      sno: 22,
      category: 'staircase_tiles',
      section: 'Staircase Works',
      item: 'Staircase - Brickwork (Steps)',
      unit: 'CFT',
      qty: Math.round(scBrickworkVolumeCft * 100) / 100,
      materialCost: scBrickMatCost,
      labourCost: scBrickLabCost,
      totalCost: scBrickworkCost,
      spec: `${scStepsCount} steps triangular brick masonry (½ × Tread × Riser × Width)`
    },
    {
      sno: 23,
      category: 'staircase_tiles',
      section: 'Staircase Works',
      item: 'Staircase - Concrete (Waist Slab M20)',
      unit: 'CFT',
      qty: Math.round(scConcreteVolumeCft * 100) / 100,
      materialCost: (scConcreteCost * 0.65),
      labourCost: (scConcreteCost * 0.35),
      totalCost: scConcreteCost,
      spec: 'RCC M20 waist slab concrete for staircase flight'
    },
    {
      sno: 24,
      category: 'staircase_tiles',
      section: 'Staircase Works',
      item: 'Staircase - SS Handrail (304 Grade)',
      unit: 'RFT',
      qty: Math.round(scHandrailLength * 10) / 10,
      materialCost: (scHandrailCost * 0.75),
      labourCost: (scHandrailCost * 0.25),
      totalCost: scHandrailCost,
      spec: 'Stainless steel 304 grade architectural handrail'
    },
    {
      sno: 25,
      category: 'mep',
      section: 'Electrical & Plumbing Works',
      item: 'Electrical & Plumbing Works',
      unit: 'Sq.ft',
      qty: Math.round(electricalSqft * 10) / 10,
      materialCost: (electricalTotalCost * 0.75),
      labourCost: (electricalTotalCost * 0.25),
      totalCost: electricalTotalCost,
      spec: 'Concealed wiring, modular switches, PVC conduits, CPVC plumbing & sanitary'
    },
    ...itemizedJoinery.map((j) => ({
      category: 'joinery_painting',
      section: 'Doors & Windows Joinery',
      item: j.name || 'Door / Window Joinery',
      pieceCount: j.nos,
      unit: 'Sq.ft',
      qty: Math.round(j.area * 100) / 100,
      materialCost: (j.cost * 0.85),
      labourCost: (j.cost * 0.15),
      totalCost: j.cost,
      spec: j.nos > 0 ? `${j.nos} Nos (${j.length} × ${j.height} ft)` : 'Joinery shutter & frame'
    })),
    {
      category: 'staircase_tiles',
      section: 'Tiles & Granite Work',
      item: 'Tile Work - Flooring',
      unit: 'Sq.ft',
      qty: Math.round(tileFlooringSqft * 100) / 100,
      materialCost: tileFlooringMatCost,
      labourCost: tileFlooringLabCost,
      totalCost: tileFlooringMatCost + tileFlooringLabCost,
      spec: 'Vitrified floor tiles for living, bedrooms, pooja & kitchen'
    },
    {
      category: 'staircase_tiles',
      item: 'Tile Work - Skirting',
      unit: 'RFT',
      qty: Math.round(tileSkirtingRft * 100) / 100,
      materialCost: tileSkirtingMatCost,
      labourCost: tileSkirtingLabCost,
      totalCost: tileSkirtingMatCost + tileSkirtingLabCost,
      spec: '4-inch vitrified wall skirting along room perimeters'
    },
    {
      category: 'staircase_tiles',
      item: 'Tile Work - Bathroom Floor',
      unit: 'Sq.ft',
      qty: Math.round(tileBathroomFloorSqft * 100) / 100,
      materialCost: tileBathroomFloorMatCost,
      labourCost: tileBathroomFloorLabCost,
      totalCost: tileBathroomFloorMatCost + tileBathroomFloorLabCost,
      spec: 'Anti-skid ceramic bathroom floor tiles'
    },
    {
      category: 'staircase_tiles',
      item: 'Tile Work - Bathroom Wall',
      unit: 'Sq.ft',
      qty: Math.round(tileBathroomWallSqft * 100) / 100,
      materialCost: tileBathroomWallMatCost,
      labourCost: tileBathroomWallLabCost,
      totalCost: tileBathroomWallMatCost + tileBathroomWallLabCost,
      spec: 'Glazed ceramic bathroom wall dadoing tiles'
    },
    {
      category: 'staircase_tiles',
      item: 'Tile Work - Kitchen Wall',
      unit: 'Sq.ft',
      qty: Math.round(tileKitchenWallSqft * 100) / 100,
      materialCost: tileKitchenWallMatCost,
      labourCost: tileKitchenWallLabCost,
      totalCost: tileKitchenWallMatCost + tileKitchenWallLabCost,
      spec: 'Kitchen backsplash dado tiles above countertop'
    },
    {
      category: 'staircase_tiles',
      item: 'Tile Work - Parking / Balcony',
      unit: 'Sq.ft',
      qty: Math.round(tileParkingSqft * 100) / 100,
      materialCost: tileParkingMatCost,
      labourCost: tileParkingLabCost,
      totalCost: tileParkingMatCost + tileParkingLabCost,
      spec: 'Heavy-duty exterior parking & portico tiles'
    },
    {
      category: 'staircase_tiles',
      item: 'Granite - Countertop',
      unit: 'Sq.ft',
      qty: Math.round(tileCountertopSqft * 100) / 100,
      materialCost: tileCountertopMatCost,
      labourCost: tileCountertopLabCost,
      totalCost: tileCountertopMatCost + tileCountertopLabCost,
      spec: 'Jet black polished granite kitchen countertop with bullnosing'
    },
    {
      category: 'staircase_tiles',
      item: 'Granite - Steps (Staircase)',
      unit: 'Sq.ft',
      qty: Math.round(scStepGraniteArea * 100) / 100,
      materialCost: 0,
      labourCost: scGraniteCost,
      totalCost: scGraniteCost,
      spec: 'Polished granite treads, risers & landing area'
    },
    {
      category: 'staircase_tiles',
      item: 'Araldite & Tile Paste',
      unit: 'Sq.ft',
      qty: Math.round(tilePasteAreaSqft * 100) / 100,
      materialCost: tilePasteCost,
      labourCost: 0,
      totalCost: tilePasteCost,
      spec: 'Araldite & tile paste for kitchen wall tiles, bathroom wall tiles & skirting'
    },
    {
      category: 'staircase_tiles',
      item: 'Granite & Tile Work - Mortar (2.5")',
      unit: 'Sq.ft',
      qty: Math.round(tileMortarAreaSqft * 100) / 100,
      materialCost: tileMortarCost,
      labourCost: 0,
      totalCost: tileMortarCost,
      spec: '2.5-inch cement & M-sand underbed mortar for flooring & steps'
    },
    {
      category: 'joinery_painting',
      section: 'Painting Work',
      item: 'Painting Work - Inner Wall',
      unit: 'Sq.ft',
      qty: Math.round(paintInnerSqft * 10) / 10,
      materialCost: paintCostShare(paintInnerSqft) * 0.45,
      labourCost: paintCostShare(paintInnerSqft) * 0.55,
      totalCost: paintCostShare(paintInnerSqft),
      spec: '2-coat Birla putty, primer & Asian Paints interior emulsion'
    },
    {
      category: 'joinery_painting',
      section: 'Painting Work',
      item: 'Painting Work - Inner Ceiling',
      unit: 'Sq.ft',
      qty: Math.round(paintCeilingSqft * 10) / 10,
      materialCost: paintCostShare(paintCeilingSqft) * 0.45,
      labourCost: paintCostShare(paintCeilingSqft) * 0.55,
      totalCost: paintCostShare(paintCeilingSqft),
      spec: 'Ceiling putty, primer & interior white emulsion'
    },
    {
      category: 'joinery_painting',
      section: 'Painting Work',
      item: 'Painting Work - Outer Wall',
      unit: 'Sq.ft',
      qty: Math.round(paintOuterSqft * 10) / 10,
      materialCost: paintCostShare(paintOuterSqft) * 0.45,
      labourCost: paintCostShare(paintOuterSqft) * 0.55,
      totalCost: paintCostShare(paintOuterSqft),
      spec: 'Exterior primer & Asian Paints Apex weatherproof emulsion'
    },
    ...itemizedAdditional.map((a) => ({
      category: 'additional',
      section: 'Additional / External Works',
      item: a.name || 'Additional Infrastructure Work',
      unit: a.unit || 'LS',
      qty: a.qty,
      materialCost: (a.cost * 0.70),
      labourCost: (a.cost * 0.30),
      totalCost: a.cost,
      spec: a.spec || (a.rate > 0 ? `@ ₹${a.rate.toLocaleString('en-IN')} / ${a.unit || 'unit'}` : 'External infrastructure work')
    }))
  ];

  const tradePricing = applyTradeLabour(boqSchedule, data.tradeLabourRates, totalBuiltupArea);
  const groupRates = data.groupLabourRates || {};
  const civilLabourPricing = applyCivilLabour(tradePricing.rows, totalBuiltupArea, rates.civilLabourPerSqft ?? 450);
  const civilEnabled = groupRates.civil?.enabled !== false;
  // Overall rates remain the fallback in both modes. Activity overrides are
  // applied only when the corresponding group is switched ON.
  const overallRates = Object.fromEntries(Object.entries(groupRates).map(([key, config]) => [
    key, { ...config, enabled: config.rate !== '' && config.rate != null },
  ]));
  const groupPricing = applyGroupLabour(civilLabourPricing.rows,
    { ...overallRates, civil: { enabled: false } }, totalBuiltupArea);
  groupPricing.summary.civil = {
    ...civilLabourPricing.summary, basis: totalBuiltupArea, enabled: civilEnabled,
    labourCost: civilLabourPricing.summary.allocated,
  };
  boqSchedule = applyActivityRates(groupPricing.rows, groupRates, data.activityLabourRates);

  // Contract unit rates are independent of the underlying material and labour
  // estimates. Keep their difference visible as a rate adjustment.
  for (const row of boqSchedule) {
    const rateKey = `${row.category}:${row.item}`;
    row.rateKey = rateKey;
    const value = data.boqRateOverrides?.[rateKey];
    if (value === undefined || value === null || value === '' ||
        !Number.isFinite(Number(value)) || Number(value) < 0 || !Number.isFinite(row.qty)) continue;
    const unitCost = Math.round((Number(value) + Number.EPSILON) * 100) / 100;
    const adjustedCost = row.qty * unitCost;
    row.rateAdjustment = adjustedCost - row.totalCost;
    row.unitRateOverride = unitCost;
    row.totalCost = adjustedCost;
  }
  // Price every activity from its displayed unit cost and quantity.
  for (const row of boqSchedule) row.pricing = priceBoqRow(row, marginPct);
  totalDirectCost = boqSchedule.reduce((sum, row) => sum + row.pricing.costAmount, 0);
  totalAdditionalCost = boqSchedule.filter(row => row.category === 'additional')
    .reduce((sum, row) => sum + row.pricing.costAmount, 0);
  buildingDirectCost = totalDirectCost - totalAdditionalCost;
  buildingEstimate = boqSchedule.filter(row => row.category !== 'additional')
    .reduce((sum, row) => sum + row.pricing.amount, 0);
  grandTotalCost = boqSchedule.reduce((sum, row) => sum + row.pricing.amount, 0);
  contractorMarkup = grandTotalCost - totalDirectCost;
  costPerSqft = totalBuiltupArea > 0 ? buildingEstimate / totalBuiltupArea : 0;

  const foundationSchedule = boqSchedule.slice(0, 5);
  const totalDirectFoundationCost = foundationSchedule.reduce((a, b) => a + b.pricing.costAmount, 0);
  const grandTotalFoundationCost = foundationSchedule.reduce((a, b) => a + b.pricing.amount, 0);

  // Bill of Materials Summary (All trades raw requirements)
  const brickSummaryMap = new Map();
  for (const [id, spec, qty, label] of [
    [matSel.basementBrickId || 'brick_flyash', basementBrickSpec, basementFlyashBricksNos, 'Flyash Masonry Bricks'],
    [matSel.brickworkBrickId || 'brick_chamber', superBrickSpec, chamberBricksNos, 'First Class Red Chamber Bricks'],
    [matSel.staircaseBrickId || 'brick_chamber', scBrickSpec, scBrickNos, 'First Class Red Chamber Bricks'],
  ]) {
    const existing = brickSummaryMap.get(id);
    if (existing) existing.qty += qty;
    else brickSummaryMap.set(id, { name: spec.name || label, spec: 'Masonry and staircase brickwork', unit: 'Pieces', qty, rate: spec.rate });
  }
  const brickSummary = [...brickSummaryMap.values()].map((row) => ({ ...row, amount: row.qty * row.rate, qty: Math.round(row.qty) }));
  const bomSummary = [
    { name: 'OPC / PPC 53 Grade Cement', spec: selectedCementBrand ? selectedCementBrand.name : 'Dalmia / UltraTech', unit: 'Bags', qty: Math.round(totalCementBags), rate: rates.cement, amount: totalCementBags * rates.cement },
    { name: 'Fe550D TMT Reinforcement Steel', spec: selectedRawMaterials.steel?.name || 'ARS / Tata Tiscon / JSW', unit: 'Kg', qty: Math.round(totalSteelKg), rate: rates.steel, amount: totalSteelKg * rates.steel, subNote: `${totalSteelTons.toFixed(2)} Metric Tons` },
    ...brickSummary,
    { name: 'Terrace Brickbat / Surkhi', spec: 'Terrace filling material', unit: 'CFT', qty: terraceSurkhiVolumeCft, rate: rates.rateTerraceBrickbatPerCft ?? 0, amount: terraceSurkhiVolumeCft * (rates.rateTerraceBrickbatPerCft ?? 0) },
    { name: 'Terrace Lime', spec: 'Lime for terrace surkhi', unit: 'Bags', qty: terraceLimeBags, rate: rates.rateTerraceLimePerBag ?? 0, amount: terraceLimeBags * (rates.rateTerraceLimePerBag ?? 0) },
    { name: 'Manufactured Sand (M-Sand)', spec: selectedRawMaterials.msand?.name || 'Zone II for RCC Concrete & Masonry', unit: 'CFT', qty: Math.round(totalMsandCft), rate: rates.msand, amount: totalMsandCft * rates.msand, subNote: `${(totalMsandCft / 100).toFixed(2)} Units` },
    { name: 'Plastering Sand (P-Sand)', spec: selectedRawMaterials.psand?.name || 'Fine Sifted Sand for Plastering', unit: 'CFT', qty: Math.round(totalPsandCft), rate: rates.psand, amount: totalPsandCft * rates.psand, subNote: `${(totalPsandCft / 100).toFixed(2)} Units` },
    { name: '20mm Graded Blue Metal Aggregate', spec: selectedRawMaterials.aggregate?.name || 'Hard Granite Metal for Concrete', unit: 'CFT', qty: Math.round(totalAggregateCft), rate: rates.aggregate, amount: totalAggregateCft * rates.aggregate, subNote: `${(totalAggregateCft / 100).toFixed(2)} Units` },
    { name: 'Quarry Gravel / Morrum', spec: 'Basement Backfilling & Consolidation', unit: 'CFT', qty: Math.round(totalGravelCft), rate: rates.gravel, amount: totalGravelCft * rates.gravel, subNote: `${(totalGravelCft / 100).toFixed(2)} Units` }
  ];

  // Item-wise Detailed Bill of Materials (Excel 11.BOQ: BOM-BILL OF MATERIALS Items 1-19)
  const bomDetailed = [
    {
      sno: 1,
      section: 'Foundation Works',
      description: 'PCC 1:4:8 in foundation',
      unit: 'CFT',
      qty: totalPccCft,
      cementBags: pccCementBags,
      steelKg: 0,
      brickNos: 0,
      msandCft: pccSandCft,
      psandCft: 0,
      aggregateCft: pccAggCft,
      limeBags: 0,
      totalPrice: pccMatCost,
    },
    {
      sno: 2,
      section: 'Foundation Works',
      description: 'Footing Concrete M20',
      unit: 'CFT',
      qty: totalFootingConcreteCft,
      cementBags: footingCementBags,
      steelKg: footingSteelKg,
      brickNos: 0,
      msandCft: footingSandCft,
      psandCft: 0,
      aggregateCft: footingAggCft,
      limeBags: 0,
      totalPrice: footingMatCost,
    },
    {
      sno: 3,
      section: 'Foundation Works',
      description: 'Column Concrete M20',
      unit: 'CFT',
      qty: totalColumnConcreteCft,
      cementBags: colCementBags,
      steelKg: colSteelKg,
      brickNos: 0,
      msandCft: colSandCft,
      psandCft: 0,
      aggregateCft: colAggCft,
      limeBags: 0,
      totalPrice: colMatCost,
    },
    {
      sno: 4,
      section: 'Plinth & Basement Works',
      description: 'Plinth Beam Concrete M20',
      unit: 'CFT',
      qty: totalPlinthConcreteCft,
      cementBags: plinthCementBags,
      steelKg: plinthSteelKg,
      brickNos: 0,
      msandCft: plinthSandCft,
      psandCft: 0,
      aggregateCft: plinthAggCft,
      limeBags: 0,
      totalPrice: plinthMaterialCost,
    },
    {
      sno: 5,
      section: 'Plinth & Basement Works',
      description: 'Basement Brickwork (Flyash)',
      unit: 'CFT',
      qty: basementBrickworkCft,
      cementBags: basementFlyashCementBags,
      steelKg: 0,
      brickNos: basementFlyashBricksNos,
      msandCft: basementFlyashSandCft,
      psandCft: 0,
      aggregateCft: 0,
      limeBags: 0,
      totalPrice: basementBrickworkMatCost,
    },
    {
      sno: 6,
      section: 'Plinth & Basement Works',
      description: 'Basement Plastering (1:6)',
      unit: 'Sq.ft',
      qty: basementPlasteringSqft,
      cementBags: bsmPlasterCementBags,
      steelKg: 0,
      brickNos: 0,
      msandCft: 0,
      psandCft: bsmPlasterSandCft,
      aggregateCft: 0,
      limeBags: 0,
      totalPrice: basementPlasterMatCost,
    },
    {
      sno: 7,
      section: 'Plinth & Basement Works',
      description: 'Basement Gravel Filling',
      unit: 'CFT',
      qty: basementGravelCft,
      cementBags: 0,
      steelKg: 0,
      brickNos: 0,
      msandCft: 0,
      psandCft: 0,
      aggregateCft: 0,
      limeBags: 0,
      totalPrice: basementGravelMatCost,
    },
    {
      sno: 8,
      section: 'Plinth & Basement Works',
      description: 'M-Sand 4" layer above Gravel',
      unit: 'CFT',
      qty: basementMsandLayerCft,
      cementBags: 0,
      steelKg: 0,
      brickNos: 0,
      msandCft: basementMsandLayerCft,
      psandCft: 0,
      aggregateCft: 0,
      limeBags: 0,
      totalPrice: basementMsandMatCost,
    },
    {
      sno: 9,
      section: 'Plinth & Basement Works',
      description: 'Flooring PCC',
      unit: 'Sq.ft',
      qty: flooringPccSqft,
      cementBags: flooringPccCementBags,
      steelKg: 0,
      brickNos: 0,
      msandCft: flooringPccSandCft,
      psandCft: 0,
      aggregateCft: flooringPccAggCft,
      limeBags: 0,
      totalPrice: flooringPccMatCost,
    },
    {
      sno: 10,
      section: 'Superstructure Masonry & Plastering',
      description: 'Brickwork - Chamber 9" & 4.5"',
      unit: 'CFT',
      qty: netBrickworkCft,
      cementBags: chamberCementBags,
      steelKg: 0,
      brickNos: chamberBricksNos,
      msandCft: chamberSandCft,
      psandCft: 0,
      aggregateCft: 0,
      limeBags: 0,
      totalPrice: chamberBrickworkMatCost,
    },
    {
      sno: 11,
      section: 'Superstructure Masonry & Plastering',
      description: 'Inner Wall Plastering (1:6)',
      unit: 'Sq.ft',
      qty: netInnerPlasteringSqft,
      cementBags: innerWallMortar.cementBags,
      steelKg: 0,
      brickNos: 0,
      msandCft: 0,
      psandCft: innerWallMortar.sandCft,
      aggregateCft: 0,
      limeBags: 0,
      totalPrice: innerWallPlasterMatCost,
    },
    {
      sno: 11.5,
      section: 'Superstructure Masonry & Plastering',
      description: 'Outer Wall Plastering (1:6)',
      unit: 'Sq.ft',
      qty: totalOuterPlasteringSqft,
      cementBags: outerWallMortar.cementBags,
      steelKg: 0,
      brickNos: 0,
      msandCft: 0,
      psandCft: outerWallMortar.sandCft,
      aggregateCft: 0,
      limeBags: 0,
      totalPrice: outerWallPlasterMatCost,
    },
    {
      sno: 12,
      section: 'Superstructure Masonry & Plastering',
      description: 'Ceiling Plastering (1:3)',
      unit: 'Sq.ft',
      qty: totalCeilingSqft,
      cementBags: ceilingCementBags,
      steelKg: 0,
      brickNos: 0,
      msandCft: 0,
      psandCft: ceilingPsandCft,
      aggregateCft: 0,
      limeBags: 0,
      totalPrice: ceilingPlasterMatCost,
    },
    {
      sno: 14.5,
      section: 'RCC Frame & Slab',
      description: 'Basement Belt Beam M15',
      unit: 'CFT',
      qty: basementBeltVolCft,
      cementBags: basementBeltCementBags,
      steelKg: basementBeltSteelKg,
      brickNos: 0,
      msandCft: basementBeltSandCft,
      psandCft: 0,
      aggregateCft: basementBeltAggCft,
      limeBags: 0,
      totalPrice: basementBeltMatCost,
    },
    {
      sno: 13,
      section: 'RCC Frame & Slab',
      description: 'Sill Beam M15',
      unit: 'CFT',
      qty: sillVolCft,
      cementBags: sillCementBags,
      steelKg: sillSteelKg,
      brickNos: 0,
      msandCft: sillSandCft,
      psandCft: 0,
      aggregateCft: sillAggCft,
      limeBags: 0,
      totalPrice: sillMatCost,
    },
    {
      sno: 14,
      section: 'RCC Frame & Slab',
      description: 'Lintel Beam M15',
      unit: 'CFT',
      qty: lintelVolCft,
      cementBags: lintelCementBags,
      steelKg: lintelSteelKg,
      brickNos: 0,
      msandCft: lintelSandCft,
      psandCft: 0,
      aggregateCft: lintelAggCft,
      limeBags: 0,
      totalPrice: lintelMatCost,
    },
    {
      sno: 15,
      section: 'RCC Frame & Slab',
      description: 'Loft, Sunshade & Counter Slab (M20)',
      unit: 'CFT',
      qty: totalLoftsVolumeCft,
      cementBags: loftsCementBags,
      steelKg: loftsSteelKg,
      brickNos: 0,
      msandCft: loftsSandCft,
      psandCft: 0,
      aggregateCft: loftsAggCft,
      limeBags: 0,
      totalPrice: loftsMatCost,
    },
    {
      sno: 16,
      section: 'RCC Frame & Slab',
      description: 'Roof Beam (M20)',
      unit: 'CFT',
      qty: roofBeamVolumeCft,
      cementBags: roofBeamMix.cementBags,
      steelKg: roofBeamRowSteelKg,
      brickNos: 0,
      msandCft: roofBeamMix.sandCft,
      psandCft: 0,
      aggregateCft: roofBeamMix.aggCft,
      limeBags: 0,
      totalPrice: roofBeamMix.cementBags * rates.cement + roofBeamRowSteelKg * rates.steel
        + roofBeamMix.sandCft * rates.msand + roofBeamMix.aggCft * rates.aggregate,
    },
    {
      sno: 16.5,
      section: 'RCC Frame & Slab',
      description: 'Roof Slab (M20)',
      unit: 'CFT',
      qty: roofSlabVolumeCft,
      cementBags: roofSlabMix.cementBags,
      steelKg: roofSlabRowSteelKg,
      brickNos: 0,
      msandCft: roofSlabMix.sandCft,
      psandCft: 0,
      aggregateCft: roofSlabMix.aggCft,
      limeBags: 0,
      totalPrice: roofSlabMix.cementBags * rates.cement + roofSlabRowSteelKg * rates.steel
        + roofSlabMix.sandCft * rates.msand + roofSlabMix.aggCft * rates.aggregate,
    },
    {
      sno: 17,
      section: 'Tiles Mortar, Staircase & Terrace',
      description: 'Granite & Tile Work - Mortar (2.5")',
      unit: 'Sq.ft',
      qty: tileMortarAreaSqft,
      cementBags: tileMortarCementBags,
      steelKg: 0,
      brickNos: 0,
      msandCft: tileMortarSandCft,
      psandCft: 0,
      aggregateCft: 0,
      limeBags: 0,
      totalPrice: tileMortarCost,
    },
    {
      sno: 18,
      section: 'Tiles Mortar, Staircase & Terrace',
      description: 'Staircase Concrete (Waist Slab M20)',
      unit: 'CFT',
      qty: scConcreteVolumeCft,
      cementBags: scCementBags,
      steelKg: scSteelKg,
      brickNos: 0,
      msandCft: scSandCft,
      psandCft: 0,
      aggregateCft: scAggCft,
      limeBags: 0,
      totalPrice: scBomMatCost,
    },
    {
      sno: 19,
      section: 'Tiles Mortar, Staircase & Terrace',
      description: 'Terrace Surkhi',
      unit: 'CFT',
      qty: terraceSurkhiVolumeCft,
      cementBags: 0,
      steelKg: 0,
      brickNos: 0,
      msandCft: 0,
      psandCft: 0,
      aggregateCft: 0,
      limeBags: terraceLimeBags,
      totalPrice: terraceSurkhiTotalCost,
    },
    {
      sno: 20,
      section: 'Tiles Mortar, Staircase & Terrace',
      description: 'Staircase Brickwork (Steps)',
      unit: 'CFT',
      qty: scBrickworkVolumeCft,
      cementBags: scBrickMortar.cementBags,
      steelKg: 0,
      brickNos: scBrickNos,
      msandCft: scBrickMortar.sandCft,
      psandCft: 0,
      aggregateCft: 0,
      limeBags: 0,
      totalPrice: scBrickMatCost,
    },
  ];

  const quantityWarnings = [...basisWarnings];
  if (terracePlasterSqft > 0 && terracePlasterMatCost + terracePlasterLabCost === 0) {
    quantityWarnings.push('Terrace plastering needs material or labour rates.');
  }
  for (const [label, volume, fraction, manual] of [
    ['Basement masonry', basementBrickworkCft, basementMortarFraction, basement?.mortarVolumePercent],
    ['Superstructure masonry', netBrickworkCft, brickworkMortarFraction, brickwork?.mortarVolumePercent],
    ['Staircase masonry', scBrickworkVolumeCft, scMortarFraction, scInput.mortarVolumePercent],
  ]) {
    if (volume > 0 && (fraction === null || (fraction === 0 && (manual === '' || manual == null)))) quantityWarnings.push(`${label} needs a verified mortar volume percentage.`);
  }
  for (const [label, rebar] of [['Sill beam', sillRebar], ['Lintel beam', lintelRebar], ['Basement belt', basementBeltRebar]]) {
    if (rebar.incomplete) quantityWarnings.push(`${label} reinforcement schedule is incomplete.`);
  }
  for (const [key, label, volume] of [
    ['footings', 'Footings', totalFootingConcreteCft], ['columns', 'Columns', totalColumnConcreteCft],
    ['plinth', 'Plinth beams', totalPlinthConcreteCft], ['lofts', 'Lofts and sunshades', totalLoftsVolumeCft],
    ['roof', 'Roof', totalRoofConcreteVolumeCft], ['staircase', 'Staircase slab', scConcreteVolumeCft],
  ]) {
    if (volume > 0 && !hasSteelTakeoff(key)) quantityWarnings.push(`${label} steel uses estimate factors. Verify against the approved bar schedule.`);
  }

  return {
    quantityWarnings,
    basementMortarFraction,
    brickworkMortarFraction,
    scMortarFraction,
    totalBuiltupArea,
    gfArea,
    gfLength,
    gfBreadth,
    floorItems,
    // 2. Footings
    totalColumnsCount,
    totalExcavationCft,
    totalPccCft,
    totalFootingConcreteCft,
    totalColumnConcreteCft,
    footingSteelKg,
    colSteelKg,
    totalFootingBackfillingCft,
    itemizedFootings,
    footingTotalCost,
    colTotalCost,
    pccTotalCost,
    excavationLabCost,
    backfillingLabCost,
    // 3. Plinth Beams
    itemizedPlinthBeams,
    totalPbLength,
    totalPlinthExcavationCft,
    totalPlinthConcreteCft,
    plinthSteelKg,
    plinthMaterialCost,
    plinthConcreteTotalCost,
    // 4. Basement
    bsmFlyashL,
    bsmFlyashB,
    bsmFlyashD,
    bsmPerimeter,
    bsmHeight,
    basementBrickworkCft,
    basementFlyashBricksNos,
    basementPlasteringSqft,
    plinthBeamDeductionArea,
    computedGfPerimeter,
    netBasementArea,
    basementGravelCft,
    basementMsandLayerCft,
    flooringPccSqft,
    basementBrickworkTotalCost,
    basementPlasterTotalCost,
    basementGravelTotalCost,
    basementMsandMatCost,
    flooringPccTotalCost,
    basementTotalCost,
    basementGrandTotalCost: basementTotalCost,
    // 5. Brickwork
    itemizedWalls,
    itemizedOpenings,
    grossWallVolumeCft,
    parapetVolumeCft,
    totalDeductionsVolumeCft,
    netBrickworkCft,
    chamberBricksNos,
    chamberBrickworkMatCost,
    chamberBrickworkLabCost,
    chamberBrickworkTotalCost,
    // 6. Plastering
    itemizedRooms,
    itemizedOuterSurfaces,
    linkedParapetLength: computedParapetLength,
    linkedSunshadeLength: linkedWindowRun * 1.5,
    totalCeilingSqft,
    totalInnerWallGrossSqft,
    grossOuterPlasteringSqft,
    ceilingSlabAreaSqft,
    paranCeilingAreaSqft,
    counterLoftCeilingAreaSqft,
    windowSunshadeAreaSqft,
    totalSlabSurfaceAreaSqft,
    netInnerPlasteringSqft,
    innerPlasterDeductionsSqft,
    totalOuterPlasteringSqft,
    ceilingPlasterTotalCost,
    wallPlasterTotalCost,
    // 7. Sill, Lintel & Lofts
    sillLen,
    lintelLen,
    basementBeltLen,
    basementBeltWidth,
    basementBeltDepth,
    basementBeltVolCft,
    totalBeamConcreteCft,
    itemizedSlabs,
    totalLoftsVolumeCft,
    sillSteelKg,
    lintelSteelKg,
    basementBeltSteelKg,
    loftsSteelKg,
    sillTotalCost,
    lintelTotalCost,
    basementBeltTotalCost,
    loftsTotalCost,
    // 8. Tiles & Granite Work
    tileFlooringSqft,
    tileBathroomFloorSqft,
    tileParkingSqft,
    tileCladdingItems,
    tileKitchenWallSqft,
    tileBathroomWallSqft,
    tileSkirtingRft,
    tileCountertopSqft,
    tilePasteAreaSqft,
    tileMortarAreaSqft,
    totalTilesMatCost,
    totalTilesLabCost,
    totalTilesCost,
    // 10. Doors & Windows Joinery
    itemizedJoinery,
    totalJoineryAreaSqft,
    totalJoineryCost,
    // 11. Roof Slab & Beams Concrete
    roofBeamLength,
    roofBeamBreadth,
    roofBeamDepth,
    roofBeamVolumeCft,
    roofBeamCost,
    roofSlabArea,
    roofSlabThickness,
    roofSlabVolumeCft,
    roofSlabCost,
    totalRoofConcreteVolumeCft,
    totalRoofConcreteCost,
    roofSteelKg,
    roofBeamSteelKg,
    roofSlabSteelKg,
    // 12. Painting Work
    paintInnerSqft,
    paintOuterSqft,
    paintCeilingSqft,
    paintInnerCost,
    paintOuterCost,
    paintCeilingCost,
    totalPaintingCost,
    // 13. Staircase Works
    scWidth,
    scTread,
    scRiser,
    scStepsCount,
    scBrickworkVolumeCft,
    scBrickworkCost,
    scStepGraniteArea,
    scGraniteCost,
    scHandrailLength,
    scHandrailCost,
    scConcreteVolumeCft,
    scConcreteCost,
    totalStaircaseCost,
    // 14. Others (Electrical, Plumbing, Terrace Surkhi)
    electricalSqft,
    electricalTotalCost,
    terraceSurkhiSqft,
    terraceSurkhiVolumeCft,
    terraceSurkhiTotalCost,
    terracePlasterSqft,
    terracePlasterCost,
    totalOthersCost,
    // 15. Additional Works
    itemizedAdditional,
    totalAdditionalCost,
    // BOM & Financials
    totalCementBags,
    totalSteelKg,
    totalSteelTons,
    totalFlyashBricksNos,
    totalChamberBricksNos,
    totalMsandCft,
    totalPsandCft,
    totalAggregateCft,
    totalGravelCft,
    civilMaterialCost,
    civilLabourCost,
    civilDirectCost,
    buildingDirectCost,
    buildingEstimate,
    totalDirectCost,
    contractorMarkup,
    grandTotalCost,
    costPerSqft,
    costCheck,
    tradeLabourSummary: tradePricing.summary,
    civilLabourSummary: civilLabourPricing.summary,
    groupLabourSummary: groupPricing.summary,
    areaWisePaintingCost,
    boqSchedule: boqSchedule.map((row, idx) => ({ ...row, sno: idx + 1 })),
    foundationSchedule,
    totalDirectFoundationCost,
    grandTotalFoundationCost,
    bomSummary,
    bomDetailed,
  };
}
