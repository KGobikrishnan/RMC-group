import express from 'express';
import { requireAuth, requireAdmin } from '../middleware/authMiddleware.js';
import {
  getAllMaterials,
  saveMaterial,
  deleteMaterial,
  resetMaterials,
} from '../controllers/materialController.js';

const router = express.Router();

router.use(requireAuth);

router.get('/', getAllMaterials);
router.post('/save', saveMaterial);
router.post('/reset', requireAdmin, resetMaterials);
router.delete('/:id', requireAdmin, deleteMaterial);

export default router;

