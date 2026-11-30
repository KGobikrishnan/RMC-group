import { pool } from '../config/db.js';
import { DEFAULT_MATERIALS_CATALOG } from '../data/defaultMaterials.js';

export function mapMaterialRow(row) {
  return {
    id: row.id,
    category: row.category,
    name: row.name,
    mixRatio: row.mix_ratio || '',
    unit: row.unit || 'Nos',
    cementBagsPerM3: Number(row.cement_bags_per_m3) || 0,
    sandCftPerM3: Number(row.sand_cft_per_m3) || 0,
    aggCftPerM3: Number(row.agg_cft_per_m3) || 0,
    nosPerCft: Number(row.nos_per_cft) || 0,
    rate: Number(row.rate) || 0,
    spec: row.spec || '',
  };
}

export async function fetchMaterialsCatalogFromDb() {
  const result = await pool.query(`
    SELECT * FROM materials
    ORDER BY category ASC, created_at ASC, name ASC
  `);
  return result.rows.map(mapMaterialRow);
}

export async function seedDefaultMaterialsIfEmpty() {
  const countRes = await pool.query('SELECT COUNT(*)::int AS cnt FROM materials');
  if ((countRes.rows[0]?.cnt || 0) > 0) return;

  for (const m of DEFAULT_MATERIALS_CATALOG) {
    await pool.query(
      `INSERT INTO materials (
        id, category, name, mix_ratio, unit,
        cement_bags_per_m3, sand_cft_per_m3, agg_cft_per_m3, nos_per_cft, rate, spec
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
      ON CONFLICT (id) DO NOTHING`,
      [
        m.id,
        m.category,
        m.name,
        m.mixRatio || '',
        m.unit || 'Nos',
        Number(m.cementBagsPerM3) || 0,
        Number(m.sandCftPerM3) || 0,
        Number(m.aggCftPerM3) || 0,
        Number(m.nosPerCft) || 0,
        Number(m.rate) || 0,
        m.spec || '',
      ]
    );
  }
}

export async function getAllMaterials(req, res) {
  try {
    await seedDefaultMaterialsIfEmpty();
    const rows = await fetchMaterialsCatalogFromDb();
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('Error fetching materials:', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

export async function saveMaterial(req, res) {
  try {
    const {
      id,
      category,
      name,
      mixRatio = '',
      unit = 'Nos',
      cementBagsPerM3 = 0,
      sandCftPerM3 = 0,
      aggCftPerM3 = 0,
      nosPerCft = 0,
      rate = 0,
      spec = '',
    } = req.body;

    if (!category || !name || !String(name).trim()) {
      return res.status(400).json({ success: false, error: 'category and name are required' });
    }

    const matId = id || `mat_${Date.now()}`;
    const result = await pool.query(
      `INSERT INTO materials (
        id, category, name, mix_ratio, unit,
        cement_bags_per_m3, sand_cft_per_m3, agg_cft_per_m3, nos_per_cft, rate, spec, updated_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,CURRENT_TIMESTAMP)
      ON CONFLICT (id) DO UPDATE SET
        category = EXCLUDED.category,
        name = EXCLUDED.name,
        mix_ratio = EXCLUDED.mix_ratio,
        unit = EXCLUDED.unit,
        cement_bags_per_m3 = EXCLUDED.cement_bags_per_m3,
        sand_cft_per_m3 = EXCLUDED.sand_cft_per_m3,
        agg_cft_per_m3 = EXCLUDED.agg_cft_per_m3,
        nos_per_cft = EXCLUDED.nos_per_cft,
        rate = EXCLUDED.rate,
        spec = EXCLUDED.spec,
        updated_at = CURRENT_TIMESTAMP
      RETURNING *`,
      [
        matId,
        category,
        String(name).trim(),
        String(mixRatio || '').trim(),
        String(unit || 'Nos').trim(),
        Number(cementBagsPerM3) || 0,
        Number(sandCftPerM3) || 0,
        Number(aggCftPerM3) || 0,
        Number(nosPerCft) || 0,
        Number(rate) || 0,
        String(spec || '').trim(),
      ]
    );

    res.json({ success: true, data: mapMaterialRow(result.rows[0]) });
  } catch (err) {
    console.error('Error saving material:', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

export async function deleteMaterial(req, res) {
  try {
    const { id } = req.params;
    const result = await pool.query('DELETE FROM materials WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Material not found' });
    }
    res.json({ success: true, deletedId: id });
  } catch (err) {
    console.error('Error deleting material:', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

export async function resetMaterials(req, res) {
  try {
    await pool.query('DELETE FROM materials');
    await seedDefaultMaterialsIfEmpty();
    const rows = await fetchMaterialsCatalogFromDb();
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('Error resetting materials:', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

