import { pool } from '../config/db.js';
import { randomUUID } from 'crypto';
import { calculateCivilEstimateComplete } from '../utils/calculator.js';
import { fetchMaterialsCatalogFromDb } from './materialController.js';
import { sendInternalError } from '../utils/httpErrors.js';
import { getPagination, paginationMeta } from '../utils/pagination.js';
import { estimatePayloadSchema } from '../utils/estimateSchemas.js';

function findInvalidNumberPath(obj, path = '', depth = 0, budget = { count: 0 }) {
  budget.count += 1;
  if (depth > 24) return `${path} exceeds the supported nesting depth`;
  if (budget.count > 100000) return 'payload exceeds the supported complexity limit';
  if (typeof obj === 'number') {
    if (!Number.isFinite(obj) || obj < 0) return `${path} (${obj})`;
    return null;
  }
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) {
      const bad = findInvalidNumberPath(obj[i], `${path}[${i}]`, depth + 1, budget);
      if (bad) return bad;
    }
    return null;
  }
  if (obj && typeof obj === 'object') {
    for (const [key, val] of Object.entries(obj)) {
      if (key.length > 200) return `${path || 'payload'} contains an excessively long key`;
      if (typeof val === 'string' && val.length > 20000) return `${path}.${key} exceeds the supported text length`;
      const bad = findInvalidNumberPath(val, path ? `${path}.${key}` : key, depth + 1, budget);
      if (bad) return bad;
    }
  }
  return null;
}

function validateEstimatePayload(estimateData, scheduleRates) {
  if (!estimateData || typeof estimateData !== 'object' || Array.isArray(estimateData)) {
    return 'estimateData must be a valid object';
  }
  if (!scheduleRates || typeof scheduleRates !== 'object' || Array.isArray(scheduleRates)) {
    return 'scheduleRates must be a valid object';
  }
  const badEstimate = findInvalidNumberPath(estimateData, 'estimateData');
  if (badEstimate) return `Invalid negative or non-finite number in ${badEstimate}`;
  const badRates = findInvalidNumberPath(scheduleRates, 'scheduleRates');
  if (badRates) return `Invalid negative or non-finite number in ${badRates}`;
  for (const [key, value] of Object.entries(scheduleRates)) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      return `scheduleRates.${key} must be a finite non-negative number`;
    }
  }
  return null;
}

// GET all projects
export async function getAllProjects(req, res) {
  try {
    const pagination = getPagination(req);
    if (pagination.error) return res.status(400).json({ success: false, error: pagination.error });
    const countResult = await pool.query('SELECT COUNT(*)::int AS total FROM projects');
    const result = await pool.query(`
      SELECT 
        p.id, 
        p.client_id, 
        COALESCE(c.name, p.estimate_data->'builtup'->>'clientName', 'Unassigned Client') as client_name,
        p.title, 
        p.project_code, 
        p.project_type,
        p.site_address, 
        p.status,
        p.stage,
        p.total_builtup_sqft, 
        p.gf_plinth_sqft,
        p.floors,
        p.columns_count,
        p.total_cost, 
        p.direct_cost,
        p.rate_per_sqft, 
        p.completion_date,
        p.created_at, 
        p.updated_at,
        CASE WHEN p.calculation_results IS NULL THEN NULL ELSE jsonb_build_object(
          'materials', jsonb_build_object(
            'cementBags', p.calculation_results->'totalCementBags',
            'steelKg', p.calculation_results->'totalSteelKg',
            'flyashBricks', p.calculation_results->'totalFlyashBricksNos',
            'chamberBricks', p.calculation_results->'totalChamberBricksNos',
            'mSandCft', p.calculation_results->'totalMsandCft',
            'pSandCft', p.calculation_results->'totalPsandCft',
            'aggregateCft', p.calculation_results->'totalAggregateCft'
          ),
          'sectionCosts', (
            SELECT COALESCE(jsonb_object_agg(section_name, section_total), '{}'::jsonb)
            FROM (
              SELECT entry->>'section' AS section_name,
                SUM(CASE WHEN jsonb_typeof(entry->'totalCost') = 'number'
                  THEN (entry->>'totalCost')::numeric ELSE 0 END) AS section_total
              FROM jsonb_array_elements(CASE
                WHEN jsonb_typeof(p.calculation_results->'boqSchedule') = 'array'
                THEN p.calculation_results->'boqSchedule' ELSE '[]'::jsonb END) AS entry
              WHERE NULLIF(entry->>'section', '') IS NOT NULL
              GROUP BY entry->>'section'
            ) sections
          ),
          'quantityWarnings', COALESCE(p.calculation_results->'quantityWarnings', '[]'::jsonb)
        ) END AS dashboard_metrics
      FROM projects p
      LEFT JOIN clients c ON p.client_id = c.id
      ORDER BY p.updated_at DESC, p.id DESC
      LIMIT $1 OFFSET $2
    `, [pagination.limit, pagination.offset]);
    res.json({
      success: true,
      data: result.rows,
      pagination: paginationMeta(pagination.page, pagination.limit, countResult.rows[0].total),
    });
  } catch (err) {
    sendInternalError(res, 'Error fetching projects', err, 'Unable to load projects.');
  }
}

// GET single project by ID
export async function getProjectById(req, res) {
  try {
    const { id } = req.params;
    const result = await pool.query(`
      SELECT 
        p.*, 
        c.name as client_name,
        c.phone as client_phone,
        c.email as client_email,
        c.location as client_location
      FROM projects p
      LEFT JOIN clients c ON p.client_id = c.id
      WHERE p.id = $1
    `, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Project not found' });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    sendInternalError(res, 'Error fetching project', err, 'Unable to load this project.');
  }
}

// CREATE or UPDATE a project
export async function saveProject(req, res) {
  try {
    const parsed = estimatePayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return res.status(400).json({ success: false, error: `Invalid ${issue.path.join('.') || 'project'}: ${issue.message}` });
    }
    const {
      id,
      clientId,
      title,
      projectCode,
      projectType,
      siteAddress,
      status,
      stage,
      floors,
      columnsCount,
      completionDate,
      estimateData,
      scheduleRates
    } = req.body;

    if (typeof title !== 'string' || !title.trim() || title.length > 255 || !estimateData || !scheduleRates) {
      return res.status(400).json({ 
        success: false, 
        error: 'A title of up to 255 characters, estimateData, and scheduleRates are required.'
      });
    }
    if (id !== undefined && (typeof id !== 'string' || id.length > 100)) {
      return res.status(400).json({ success: false, error: 'Project id must be a string of up to 100 characters.' });
    }
    for (const [field, value, maxLength] of [
      ['projectCode', projectCode, 100],
      ['projectType', projectType, 100],
      ['siteAddress', siteAddress, 5000],
      ['status', status, 50],
      ['stage', stage, 100],
      ['floors', floors, 100],
      ['completionDate', completionDate, 100],
    ]) {
      if (value !== undefined && value !== null && (typeof value !== 'string' || value.length > maxLength)) {
        return res.status(400).json({ success: false, error: `${field} must be text of up to ${maxLength} characters.` });
      }
    }
    if (columnsCount !== undefined && columnsCount !== null &&
        (!Number.isSafeInteger(columnsCount) || columnsCount < 0 || columnsCount > 2147483647)) {
      return res.status(400).json({ success: false, error: 'columnsCount must be a non-negative whole number within the supported range.' });
    }
    if (clientId !== undefined && clientId !== null && (typeof clientId !== 'string' || clientId.length > 100)) {
      return res.status(400).json({ success: false, error: 'Client id must be a string of up to 100 characters.' });
    }

    const validationError = validateEstimatePayload(estimateData, scheduleRates);
    if (validationError) {
      return res.status(400).json({ success: false, error: validationError });
    }

    const projectId = id || `proj_${randomUUID()}`;
    if (clientId) {
      const clientExists = await pool.query('SELECT 1 FROM clients WHERE id = $1', [clientId]);
      if (clientExists.rowCount === 0) {
        return res.status(400).json({ success: false, error: 'Selected client does not exist.' });
      }
    }
    
    // Server-side calculation verification using audited calculator engine + DB materials catalog
    const materialsCatalog = await fetchMaterialsCatalogFromDb();
    const calcResults = calculateCivilEstimateComplete(estimateData, scheduleRates, materialsCatalog);
    const totalSqft = calcResults?.totalBuiltupArea || 0;
    const gfPlinthSqft = calcResults?.gfArea || 0;
    const totalCost = calcResults?.grandTotalCost || 0;
    const directCost = calcResults?.totalDirectCost || 0;
    const ratePerSqft = totalSqft > 0 ? (totalCost / totalSqft) : 0;
    const floorNames = (estimateData.builtup?.floors || []).map((floor) => floor.name).filter(Boolean);
    const floorSummary = floorNames.join(', ').slice(0, 100);

    const queryText = `
      INSERT INTO projects (
        id, client_id, title, project_code, project_type, site_address, status, stage,
        total_builtup_sqft, gf_plinth_sqft, floors, columns_count,
        total_cost, direct_cost, rate_per_sqft, completion_date,
        estimate_data, schedule_rates, calculation_results, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, CURRENT_TIMESTAMP)
      ON CONFLICT (id) DO UPDATE SET
        client_id = EXCLUDED.client_id,
        title = EXCLUDED.title,
        project_code = EXCLUDED.project_code,
        project_type = EXCLUDED.project_type,
        site_address = EXCLUDED.site_address,
        status = EXCLUDED.status,
        stage = EXCLUDED.stage,
        total_builtup_sqft = EXCLUDED.total_builtup_sqft,
        gf_plinth_sqft = EXCLUDED.gf_plinth_sqft,
        floors = EXCLUDED.floors,
        columns_count = EXCLUDED.columns_count,
        total_cost = EXCLUDED.total_cost,
        direct_cost = EXCLUDED.direct_cost,
        rate_per_sqft = EXCLUDED.rate_per_sqft,
        completion_date = EXCLUDED.completion_date,
        estimate_data = EXCLUDED.estimate_data,
        schedule_rates = EXCLUDED.schedule_rates,
        calculation_results = EXCLUDED.calculation_results,
        updated_at = CURRENT_TIMESTAMP
      RETURNING *;
    `;

    const values = [
      projectId,
      clientId || null,
      title,
      projectCode || `RMC-${randomUUID().slice(0, 8).toUpperCase()}`,
      projectType || 'Residential Villa (Framed RCC)',
      siteAddress || '',
      status || 'In Estimation',
      stage || 'Quotation Ready',
      totalSqft,
      gfPlinthSqft,
      floors || floorSummary,
      columnsCount ?? calcResults.totalColumnsCount ?? 0,
      totalCost,
      directCost,
      ratePerSqft,
      completionDate || '',
      JSON.stringify(estimateData),
      JSON.stringify(scheduleRates),
      JSON.stringify(calcResults)
    ];

    const result = await pool.query(queryText, values);
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    sendInternalError(res, 'Error saving project', err, 'Unable to save project.');
  }
}

// DELETE project
export async function deleteProject(req, res) {
  try {
    const { id } = req.params;
    const result = await pool.query('DELETE FROM projects WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Project not found' });
    }
    res.json({ success: true, message: 'Project deleted successfully', id });
  } catch (err) {
    sendInternalError(res, 'Error deleting project', err, 'Unable to delete project.');
  }
}

// Run civil calculation directly (Calculation API endpoint)
export async function calculateEstimate(req, res) {
  try {
    const { estimateData, scheduleRates } = req.body;
    if (!estimateData || !scheduleRates) {
      return res.status(400).json({ success: false, error: 'estimateData and scheduleRates required' });
    }
    const validationError = validateEstimatePayload(estimateData, scheduleRates);
    if (validationError) {
      return res.status(400).json({ success: false, error: validationError });
    }
    const materialsCatalog = await fetchMaterialsCatalogFromDb();
    const calculation = calculateCivilEstimateComplete(estimateData, scheduleRates, materialsCatalog);
    res.json({ success: true, data: calculation });
  } catch (err) {
    sendInternalError(res, 'Calculation error', err, 'Unable to calculate this estimate.');
  }
}

