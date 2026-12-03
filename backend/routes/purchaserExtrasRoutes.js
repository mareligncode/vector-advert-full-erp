import express from 'express';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';
import { ROLES } from '../constants/roles.js';
import {
  getCreditEntries,
  createCreditEntry,
  updateCreditEntry,
  recordCreditEntryPayment,
  deleteCreditEntry,
  getTransportCosts,
  createTransportCost,
  updateTransportCost,
  deleteTransportCost
} from '../controllers/purchaserExtrasController.js';

const router = express.Router();

const CREATE_READ_ROLES = [
  ROLES.CEO,
  ROLES.CAO,
  ROLES.COO,
  ROLES.PURCHASING,
  ROLES.FINANCE,
  ROLES.SUPER_ADMIN,
  ROLES.MANAGER,
  ROLES.DEPARTMENT_HEAD
];

// Purchaser can only create & read; CAO has full control (update, pay, delete)
const FULL_CONTROL_ROLES = [ROLES.CAO];

router.use(protect);

// Credit Management
router.get('/credits', authorizeRoles(...CREATE_READ_ROLES), getCreditEntries);
router.post('/credits', authorizeRoles(...CREATE_READ_ROLES), createCreditEntry);
router.put('/credits/:id', authorizeRoles(...FULL_CONTROL_ROLES), updateCreditEntry);
router.post('/credits/:id/pay', authorizeRoles(...FULL_CONTROL_ROLES), recordCreditEntryPayment);
router.delete('/credits/:id', authorizeRoles(...FULL_CONTROL_ROLES), deleteCreditEntry);

// Transport Cost Management
router.get('/transport-costs', authorizeRoles(...CREATE_READ_ROLES), getTransportCosts);
router.post('/transport-costs', authorizeRoles(...CREATE_READ_ROLES), createTransportCost);
router.put('/transport-costs/:id', authorizeRoles(...FULL_CONTROL_ROLES), updateTransportCost);
router.delete('/transport-costs/:id', authorizeRoles(...FULL_CONTROL_ROLES), deleteTransportCost);

export default router;
