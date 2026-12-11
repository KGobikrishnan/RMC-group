import express from 'express';
import { requireAuth, requireAdmin } from '../middleware/authMiddleware.js';
import { 
  getAllProjects, 
  getProjectById, 
  saveProject, 
  deleteProject, 
  calculateEstimate 
} from '../controllers/projectController.js';

const router = express.Router();

router.use(requireAuth);

router.get('/', getAllProjects);
router.get('/:id', getProjectById);
router.post('/save', saveProject);
router.delete('/:id', requireAdmin, deleteProject);
router.post('/calculate', calculateEstimate);

export default router;

