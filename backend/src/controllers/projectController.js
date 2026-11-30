import { pool } from '../config/db.js';
import { calculateCivilEstimateComplete } from '../utils/calculator.js';
import { fetchMaterialsCatalogFromDb } from './materialController.js';

function findInvalidNumberPath(obj, path = '') {
  if (typeof obj === 'number') {
    if (!Number.isFinite(obj) || obj < 0) return `${path} (${obj})`;
    return null;
  }
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) {
      const bad = findInvalidNumberPath(obj[i], `${path}[${i}]`);
      if (bad) return bad;
    }
    return null;
  }
  if (obj && typeof obj === 'object') {
    for (const [key, val] of Object.entries(obj)) {
      const bad = findInvalidNumberPath(val, path ? `${path}.${key}` : key);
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
  return null;
}

// GET all projects
export async function getAllProjects(req, res) {
  try {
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
        p.updated_at
      FROM projects p
      LEFT JOIN clients c ON p.client_id = c.id
      ORDER BY p.updated_at DESC
    `);
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Error fetching projects:', err);
    res.status(500).json({ success: false, error: err.message });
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
    console.error('Error fetching project:', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

// CREATE or UPDATE a project
export async function saveProject(req, res) {
  try {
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

    if (!title || !estimateData || !scheduleRates) {
      return res.status(400).json({ 
        success: false, 
        error: 'title, estimateData, and scheduleRates are required fields' 
      });
    }

    const validationError = validateEstimatePayload(estimateData, scheduleRates);
    if (validationError) {
      return res.status(400).json({ success: false, error: validationError });
    }

    const projectId = id || `proj_${Date.now()}`;
    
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
      projectCode || `RMC-${Date.now().toString().slice(-4)}`,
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
    console.error('Error saving project:', err);
    res.status(500).json({ success: false, error: err.message });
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
    console.error('Error deleting project:', err);
    res.status(500).json({ success: false, error: err.message });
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
    console.error('Calculation error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

