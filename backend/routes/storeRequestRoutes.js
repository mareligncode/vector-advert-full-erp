import express from 'express';
import {
  getStaffRequests,
  getStaffRequestById,
  createStaffRequest,
  approveStaffRequest,
  rejectStaffRequest,
  deleteStaffRequest,
  getStoreIssueVouchers,
  getStoreIssueVoucherById,
  createStoreIssueVoucher,
  deleteStoreIssueVoucher,
  getStaffReturns,
  createStaffReturn,
  approveStaffReturn,
  rejectStaffReturn,
  deleteStaffReturn,
  getGRVReturns,
  createGRVReturn,
  deleteGRVReturn,
  getSIVWastes,
  createSIVWaste,
  approveSIVWaste,
  rejectSIVWaste,
  deleteSIVWaste
} from '../controllers/storeRequestController.js';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';
import { ROLES, MANAGEMENT_ROLES } from '../constants/roles.js';

const router = express.Router();

router.use(protect);

// Staff Requisitions (Office & Workshop)
router.get('/requests', getStaffRequests);
router.get('/requests/:id', getStaffRequestById);
router.post('/requests', createStaffRequest);
router.put(
  '/requests/:id/approve',
  authorizeRoles(...MANAGEMENT_ROLES),
  approveStaffRequest
);
router.put(
  '/requests/:id/reject',
  authorizeRoles(...MANAGEMENT_ROLES),
  rejectStaffRequest
);
router.delete('/requests/:id', authorizeRoles(...MANAGEMENT_ROLES), deleteStaffRequest);

// Store Issue Vouchers (SIV)
router.get('/siv', getStoreIssueVouchers);
router.get('/siv/:id', getStoreIssueVoucherById);
router.post(
  '/siv',
  authorizeRoles(ROLES.STOREKEEPER, ...MANAGEMENT_ROLES),
  createStoreIssueVoucher
);
router.delete('/siv/:id', authorizeRoles(...MANAGEMENT_ROLES), deleteStoreIssueVoucher);

// Staff Returns
router.get('/returns', getStaffReturns);
router.post(
  '/returns',
  authorizeRoles(ROLES.STOREKEEPER, ...MANAGEMENT_ROLES),
  createStaffReturn
);
router.put(
  '/returns/:id/approve',
  authorizeRoles(...MANAGEMENT_ROLES),
  approveStaffReturn
);
router.put(
  '/returns/:id/reject',
  authorizeRoles(...MANAGEMENT_ROLES),
  rejectStaffReturn
);
router.delete('/returns/:id', authorizeRoles(...MANAGEMENT_ROLES), deleteStaffReturn);

// Supplier Returns (GRV Returns)
router.get('/supplier-returns', getGRVReturns);
router.post(
  '/supplier-returns',
  authorizeRoles(ROLES.STOREKEEPER, ROLES.PURCHASING, ...MANAGEMENT_ROLES),
  createGRVReturn
);
router.delete('/supplier-returns/:id', authorizeRoles(...MANAGEMENT_ROLES), deleteGRVReturn);

// Scrap & Waste Write-Offs
router.get('/waste', getSIVWastes);
router.post(
  '/waste',
  authorizeRoles(ROLES.STOREKEEPER, ...MANAGEMENT_ROLES),
  createSIVWaste
);
router.put(
  '/waste/:id/approve',
  authorizeRoles(...MANAGEMENT_ROLES),
  approveSIVWaste
);
router.put(
  '/waste/:id/reject',
  authorizeRoles(...MANAGEMENT_ROLES),
  rejectSIVWaste
);
router.delete('/waste/:id', authorizeRoles(...MANAGEMENT_ROLES), deleteSIVWaste);

export default router;
