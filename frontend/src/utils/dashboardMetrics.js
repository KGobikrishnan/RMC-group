const nonnegative = (value) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
};

export const MATERIAL_METRICS = [
  ['cementBags', 'Cement', 'Bags'],
  ['steelKg', 'Steel', 'Kg'],
  ['flyashBricks', 'Flyash bricks', 'Nos.'],
  ['chamberBricks', 'Chamber bricks', 'Nos.'],
  ['mSandCft', 'M-Sand', 'CFT'],
  ['pSandCft', 'P-Sand', 'CFT'],
  ['aggregateCft', 'Aggregate', 'CFT'],
];

export function getProjectReadiness(project) {
  const issues = [];
  if (!project.client_id) issues.push('Link a client');
  if (!String(project.site_address || '').trim()) issues.push('Add site address');
  if (!nonnegative(project.total_builtup_sqft)) issues.push('Enter built-up area');
  if (!nonnegative(project.total_cost)) issues.push('Complete estimate');
  if (!project.dashboard_metrics) issues.push('Refresh saved calculations');
  const warnings = project.dashboard_metrics?.quantityWarnings;
  if (Array.isArray(warnings) && warnings.some((warning) => /incomplete|needs a verified|needs material or labour rates/i.test(String(warning)))) {
    issues.push('Review incomplete quantities');
  }
  return issues;
}

export function summarizePortfolio(projects) {
  const materials = Object.fromEntries(MATERIAL_METRICS.map(([key]) => [key, 0]));
  const sections = new Map();
  let covered = 0;
  let sectionCovered = 0;
  let totalValue = 0;
  let totalArea = 0;
  const readiness = [];
  for (const project of projects) {
    totalValue += nonnegative(project.total_cost);
    totalArea += nonnegative(project.total_builtup_sqft);
    const metrics = project.dashboard_metrics;
    if (metrics?.materials && MATERIAL_METRICS.every(([key]) => metrics.materials[key] != null)) {
      covered += 1;
      for (const [key] of MATERIAL_METRICS) materials[key] += nonnegative(metrics.materials[key]);
    }
    if (metrics?.sectionCosts && Object.keys(metrics.sectionCosts).length) {
      sectionCovered += 1;
      for (const [name, value] of Object.entries(metrics.sectionCosts)) {
        sections.set(name, (sections.get(name) || 0) + nonnegative(value));
      }
    }
    const issues = getProjectReadiness(project);
    readiness.push({ project, issues });
  }
  return {
    totalValue, totalArea, materials, covered, sectionCovered, readiness,
    sections: [...sections.entries()].sort((a, b) => b[1] - a[1]),
  };
}
