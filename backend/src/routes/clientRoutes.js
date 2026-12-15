import express from 'express';
import { requireAuth, requireAdmin } from '../middleware/authMiddleware.js';
import { 
  getAllClients, 
  getClientById,
  saveClient, 
  deleteClient 
} from '../controllers/clientController.js';

const router = express.Router();

router.use(requireAuth);

router.get('/', getAllClients);
router.get('/:id', getClientById);
router.post('/save', saveClient);
router.delete('/:id', requireAdmin, deleteClient);

export default router;

