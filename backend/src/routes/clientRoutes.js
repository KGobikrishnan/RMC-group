import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { 
  getAllClients, 
  saveClient, 
  deleteClient 
} from '../controllers/clientController.js';

const router = express.Router();

router.use(requireAuth);

router.get('/', getAllClients);
router.post('/save', saveClient);
router.delete('/:id', deleteClient);

export default router;

