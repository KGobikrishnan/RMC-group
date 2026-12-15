import { pool } from '../config/db.js';
import { randomUUID } from 'crypto';
import { sendInternalError } from '../utils/httpErrors.js';
import { getPagination, paginationMeta } from '../utils/pagination.js';

// GET all clients
export async function getAllClients(req, res) {
  try {
    const pagination = getPagination(req);
    if (pagination.error) return res.status(400).json({ success: false, error: pagination.error });
    const countResult = await pool.query('SELECT COUNT(*)::int AS total FROM clients');
    const result = await pool.query(`
      SELECT 
        c.*,
        COUNT(p.id) as project_count,
        COALESCE(SUM(p.total_cost), 0) as total_portfolio_value
      FROM clients c
      LEFT JOIN projects p ON c.id = p.client_id
      GROUP BY c.id
      ORDER BY c.created_at DESC, c.id DESC
      LIMIT $1 OFFSET $2
    `, [pagination.limit, pagination.offset]);
    res.json({
      success: true,
      data: result.rows,
      pagination: paginationMeta(pagination.page, pagination.limit, countResult.rows[0].total),
    });
  } catch (err) {
    sendInternalError(res, 'Error fetching clients', err, 'Unable to load clients.');
  }
}

// Client profile and its linked project summaries.
export async function getClientById(req, res) {
  try {
    const clientResult = await pool.query(`
      SELECT c.*, COUNT(p.id) AS project_count,
        COALESCE(SUM(p.total_cost), 0) AS total_portfolio_value
      FROM clients c LEFT JOIN projects p ON c.id = p.client_id
      WHERE c.id = $1 GROUP BY c.id
    `, [req.params.id]);
    if (!clientResult.rows.length) {
      return res.status(404).json({ success: false, error: 'Client not found' });
    }
    const projects = await pool.query(`
      SELECT id, title, project_code, project_type, site_address, status,
        total_builtup_sqft, total_cost, rate_per_sqft, updated_at
      FROM projects WHERE client_id = $1 ORDER BY updated_at DESC, id DESC
    `, [req.params.id]);
    return res.json({ success: true, data: { ...clientResult.rows[0], projects: projects.rows } });
  } catch (err) {
    return sendInternalError(res, 'Error fetching client profile', err, 'Unable to load client details.');
  }
}

// CREATE or UPDATE client
export async function saveClient(req, res) {
  try {
    const { 
      id, 
      name, 
      company, 
      role, 
      phone, 
      altPhone, 
      email, 
      location, 
      city, 
      status, 
      address,
      basicInfo,
      siteAssessment 
    } = req.body;

    if (typeof name !== 'string' || !name.trim() || name.length > 255) {
      return res.status(400).json({ success: false, error: 'Client name is required' });
    }
    if (address !== undefined && address !== null && (typeof address !== 'string' || address.length > 5000)) {
      return res.status(400).json({ success: false, error: 'Address must be text of up to 5000 characters.' });
    }
    if (id !== undefined && (typeof id !== 'string' || id.length > 100)) {
      return res.status(400).json({ success: false, error: 'Client id must be a string of up to 100 characters.' });
    }
    for (const [field, value, max] of [
      ['company', company, 255], ['role', role, 255], ['phone', phone, 50], ['altPhone', altPhone, 50],
      ['email', email, 255], ['location', location, 255], ['city', city, 255], ['status', status, 50],
    ]) {
      if (value !== undefined && value !== null && (typeof value !== 'string' || value.length > max)) {
        return res.status(400).json({ success: false, error: `${field} must be text of up to ${max} characters.` });
      }
    }
    for (const [field, value] of [['basicInfo', basicInfo], ['siteAssessment', siteAssessment]]) {
      if (value !== undefined && value !== null && (typeof value !== 'object' || Array.isArray(value))) {
        return res.status(400).json({ success: false, error: `${field} must be a JSON object.` });
      }
      if (value && JSON.stringify(value).length > 100000) {
        return res.status(400).json({ success: false, error: `${field} is too large.` });
      }
    }

    const clientId = id || `client_${randomUUID()}`;
    const queryText = `
      INSERT INTO clients (
        id, name, company, role, phone, alt_phone, email, location, city, status, address, 
        basic_info, site_assessment, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, CURRENT_TIMESTAMP)
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        company = EXCLUDED.company,
        role = EXCLUDED.role,
        phone = EXCLUDED.phone,
        alt_phone = EXCLUDED.alt_phone,
        email = EXCLUDED.email,
        location = EXCLUDED.location,
        city = EXCLUDED.city,
        status = EXCLUDED.status,
        address = EXCLUDED.address,
        basic_info = COALESCE(EXCLUDED.basic_info, clients.basic_info),
        site_assessment = COALESCE(EXCLUDED.site_assessment, clients.site_assessment),
        updated_at = CURRENT_TIMESTAMP
      RETURNING *;
    `;

    const result = await pool.query(queryText, [
      clientId, 
      name, 
      company || '',
      role || '',
      phone || '', 
      altPhone || '',
      email || '', 
      location || '', 
      city || '',
      status || 'Active',
      address || '',
      basicInfo !== undefined && basicInfo !== null ? JSON.stringify(basicInfo) : null,
      siteAssessment !== undefined && siteAssessment !== null ? JSON.stringify(siteAssessment) : null
    ]);

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    sendInternalError(res, 'Error saving client', err, 'Unable to save client.');
  }
}

// DELETE client
export async function deleteClient(req, res) {
  try {
    const { id } = req.params;
    const result = await pool.query('DELETE FROM clients WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Client not found' });
    }
    res.json({ success: true, message: 'Client deleted successfully', id });
  } catch (err) {
    sendInternalError(res, 'Error deleting client', err, 'Unable to delete client.');
  }
}

