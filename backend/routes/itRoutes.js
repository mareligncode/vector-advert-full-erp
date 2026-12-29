import express from 'express';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';
import {
  IT_TEAM_ROLES,
  IT_APPROVER_ROLES,
  IT_SECURITY_ROLES
} from '../constants/roles.js';
import {
  createITRequest,
  getITRequests,
  getITRequestById,
  reviewITRequestApproval,
  assignITRequest,
  updateITRequestStatus,
  verifyITRequest,
  addITRequestComment,
  linkProcurementOrStoreRequest
} from '../controllers/itRequestController.js';
import {
  getITAssets,
  getITAssetById,
  createITAsset,
  updateITAsset,
  transferOrReturnITAsset,
  disposeITAsset,
  getITMaintenanceLogs,
  createITMaintenanceLog,
  updateITMaintenanceLog
} from '../controllers/itAssetController.js';
import {
  getITDashboard,
  getITAuditLogs
} from '../controllers/itDashboardController.js';

const router = express.Router();

router.use(protect);

// Dashboard & Audit Logs
router.get(
  '/dashboard',
  authorizeRoles(...IT_TEAM_ROLES, ...IT_APPROVER_ROLES),
  getITDashboard
);
router.get(
  '/audit-logs',
  authorizeRoles(...IT_APPROVER_ROLES, ...IT_SECURITY_ROLES),
  getITAuditLogs
);

// Service Requests
router.get('/requests', getITRequests);
router.post('/requests', createITRequest);
router.get('/requests/:id', getITRequestById);
router.patch(
  '/requests/:id/approval',
  authorizeRoles(...IT_APPROVER_ROLES, ...IT_SECURITY_ROLES),
  reviewITRequestApproval
);
router.patch(
  '/requests/:id/assign',
  authorizeRoles(...IT_APPROVER_ROLES, ...IT_SECURITY_ROLES),
  assignITRequest
);
router.patch('/requests/:id/status', updateITRequestStatus);
router.patch('/requests/:id/verify', verifyITRequest);
router.post('/requests/:id/comments', addITRequestComment);
router.patch(
  '/requests/:id/link-procurement',
  authorizeRoles(...IT_TEAM_ROLES),
  linkProcurementOrStoreRequest
);

// IT Assets
router.get('/assets', getITAssets);
router.post('/assets', authorizeRoles(...IT_TEAM_ROLES), createITAsset);
router.get('/assets/:id', getITAssetById);
router.put('/assets/:id', authorizeRoles(...IT_TEAM_ROLES), updateITAsset);
router.post('/assets/:id/transfer', authorizeRoles(...IT_TEAM_ROLES), transferOrReturnITAsset);
router.post('/assets/:id/dispose', authorizeRoles(...IT_APPROVER_ROLES), disposeITAsset);

// IT Asset Maintenance & Checkups
router.get('/maintenance', authorizeRoles(...IT_TEAM_ROLES), getITMaintenanceLogs);
router.post('/maintenance', authorizeRoles(...IT_TEAM_ROLES), createITMaintenanceLog);
router.patch('/maintenance/:id', authorizeRoles(...IT_TEAM_ROLES), updateITMaintenanceLog);

export default router;
