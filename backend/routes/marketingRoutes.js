import express from 'express';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';
import { ROLES, STORE_MARKETING_ROLES } from '../constants/roles.js';
import {
  getMarketingStaff,
  getMarketingDashboard,
  createMarketingPlan,
  getMarketingPlans,
  getMarketingPlanById,
  updateMarketingPlan,
  deleteMarketingPlan,
  processMarketingPlanApproval,
  addMarketingPlanComment,
  editMarketingPlanComment,
  createMarketingActivity,
  getMarketingActivities,
  getMarketingActivityById,
  updateMarketingActivity,
  updateMarketingActivityStatus,
  deleteMarketingActivity,
  addMarketingActivityComment,
  editMarketingActivityComment,
  createActivityApprovalRequest,
  getActivityApprovalRequests,
  getActivityApprovalRequestById,
  updateActivityApprovalRequest,
  reviewActivityApprovalRequest,
  deleteActivityApprovalRequest,
  addApprovalRequestComment,
  editApprovalRequestComment,
  createActivityReport,
  getActivityReports,
  getActivityReportById,
  updateActivityReport,
  updateActivityReportStatus,
  deleteActivityReport,
  addActivityReportComment,
  editActivityReportComment
} from '../controllers/marketingPlanController.js';
import {
  createMarketResearch,
  getMarketResearchList,
  getMarketResearchById,
  updateMarketResearch,
  processMarketResearchApproval,
  deleteMarketResearch,
  addMarketResearchComment,
  editMarketResearchComment,
  createMarketingProposal,
  getMarketingProposals,
  getMarketingProposalById,
  updateMarketingProposal,
  processMarketingProposalApproval,
  deleteMarketingProposal,
  addMarketingProposalComment,
  editMarketingProposalComment,
  createKPITracker,
  getKPITrackers,
  getKPIPlanAchievementSummary,
  getKPITrackerById,
  updateKPITracker,
  deleteKPITracker,
  createBudgetRequest,
  getBudgetRequests,
  getBudgetRequestById,
  updateBudgetRequest,
  processBudgetRequestApproval,
  deleteBudgetRequest,
  addBudgetRequestComment,
  editBudgetRequestComment,
  createProductSnapshot,
  getProductSnapshots,
  getProductSnapshotById,
  updateProductSnapshot,
  deleteProductSnapshot,
  createTender,
  getTenders,
  getTenderById,
  updateTender,
  processTenderApproval,
  updateTenderStatus,
  deleteTender,
  addTenderComment,
  editTenderComment,
  createTenderCPO,
  getTenderCPOs,
  getTenderCPOById,
  updateTenderCPO,
  updateTenderCPOStatus,
  deleteTenderCPO
} from '../controllers/marketingOpsController.js';

// Note: CAO never communicates with or accesses Marketing — only CEO, COO, and Marketing roles.
export const MARKETING_ACCESS_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.CEO,
  ROLES.COO,
  ROLES.MARKETING_HEAD,
  ROLES.MARKETING_STAFF
];

export const MARKETING_LEAD_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.CEO,
  ROLES.COO,
  ROLES.MARKETING_HEAD
];

export const MARKETING_EXECUTIVE_APPROVERS = [
  ROLES.SUPER_ADMIN,
  ROLES.CEO,
  ROLES.COO
];

const DECISION_ACTIONS = ['approved', 'rejected', 'returned_for_revision'];

const requireRolesForDecision = (allowedDecisionRoles) => (req, res, next) => {
  const action = req.body?.action;
  if (DECISION_ACTIONS.includes(action)) {
    return authorizeRoles(...allowedDecisionRoles)(req, res, next);
  }
  return next();
};

const router = express.Router();

// All marketing endpoints require authentication
router.use(protect);

// Shared Product Snapshots / Store Marketing Stock
// Viewable by Storekeeper, CEO, CAO, COO, Marketing Head, Marketing Staff.
// Create / Update / Delete restricted to Marketing Head, COO, and CEO only.
router
  .route('/product-snapshots')
  .get(authorizeRoles(...STORE_MARKETING_ROLES), getProductSnapshots)
  .post(authorizeRoles(...MARKETING_LEAD_ROLES), createProductSnapshot);
router
  .route('/product-snapshots/:id')
  .get(authorizeRoles(...STORE_MARKETING_ROLES), getProductSnapshotById)
  .put(authorizeRoles(...MARKETING_LEAD_ROLES), updateProductSnapshot)
  .delete(authorizeRoles(...MARKETING_LEAD_ROLES), deleteProductSnapshot);

// All remaining marketing endpoints require Marketing/COO/CEO access (never CAO or Storekeeper)
router.use(authorizeRoles(...MARKETING_ACCESS_ROLES));

// 0. Dashboard & Marketing Staff Directory
router.get('/dashboard', getMarketingDashboard);
router.get('/staff', authorizeRoles(...MARKETING_LEAD_ROLES), getMarketingStaff);

// 1. Marketing Plans
router
  .route('/plans')
  .get(getMarketingPlans)
  .post(authorizeRoles(...MARKETING_LEAD_ROLES), createMarketingPlan);

router
  .route('/plans/:id')
  .get(getMarketingPlanById)
  .put(authorizeRoles(...MARKETING_LEAD_ROLES), updateMarketingPlan)
  .delete(authorizeRoles(...MARKETING_EXECUTIVE_APPROVERS), deleteMarketingPlan);

router.post(
  '/plans/:id/approval',
  authorizeRoles(...MARKETING_LEAD_ROLES),
  requireRolesForDecision(MARKETING_EXECUTIVE_APPROVERS),
  processMarketingPlanApproval
);
router.post('/plans/:id/comments', authorizeRoles(...MARKETING_LEAD_ROLES), addMarketingPlanComment);
router.patch('/plans/:id/comments/:commentId', authorizeRoles(...MARKETING_LEAD_ROLES), editMarketingPlanComment);

// 2. Marketing Activities
router.route('/activities').get(getMarketingActivities).post(createMarketingActivity);
router
  .route('/activities/:id')
  .get(getMarketingActivityById)
  .put(updateMarketingActivity)
  .delete(authorizeRoles(...MARKETING_LEAD_ROLES), deleteMarketingActivity);
router.patch(
  '/activities/:id/status',
  authorizeRoles(...MARKETING_LEAD_ROLES),
  updateMarketingActivityStatus
);
router.post('/activities/:id/comments', addMarketingActivityComment);
router.patch('/activities/:id/comments/:commentId', editMarketingActivityComment);

// 3. Activity Approval Requests
router
  .route('/activity-approvals')
  .get(getActivityApprovalRequests)
  .post(createActivityApprovalRequest);
router
  .route('/activity-approvals/:id')
  .get(getActivityApprovalRequestById)
  .put(updateActivityApprovalRequest)
  .delete(authorizeRoles(...MARKETING_LEAD_ROLES), deleteActivityApprovalRequest);
router.post(
  '/activity-approvals/:id/review',
  requireRolesForDecision(MARKETING_LEAD_ROLES),
  reviewActivityApprovalRequest
);
router.post('/activity-approvals/:id/comments', addApprovalRequestComment);
router.patch('/activity-approvals/:id/comments/:commentId', editApprovalRequestComment);

// 4. Activity Reports
router.route('/reports').get(getActivityReports).post(createActivityReport);
router
  .route('/reports/:id')
  .get(getActivityReportById)
  .put(updateActivityReport)
  .delete(authorizeRoles(...MARKETING_LEAD_ROLES), deleteActivityReport);
router.patch('/reports/:id/status', updateActivityReportStatus);
router.post('/reports/:id/comments', addActivityReportComment);
router.patch('/reports/:id/comments/:commentId', editActivityReportComment);

// 5. Market Research
router.route('/research').get(getMarketResearchList).post(createMarketResearch);
router
  .route('/research/:id')
  .get(getMarketResearchById)
  .put(updateMarketResearch)
  .delete(authorizeRoles(...MARKETING_LEAD_ROLES), deleteMarketResearch);
router.post(
  '/research/:id/approval',
  requireRolesForDecision(MARKETING_LEAD_ROLES),
  processMarketResearchApproval
);
router.post('/research/:id/comments', addMarketResearchComment);
router.patch('/research/:id/comments/:commentId', editMarketResearchComment);

// 6. Marketing Proposals
router.route('/proposals').get(getMarketingProposals).post(createMarketingProposal);
router
  .route('/proposals/:id')
  .get(getMarketingProposalById)
  .put(updateMarketingProposal)
  .delete(authorizeRoles(...MARKETING_LEAD_ROLES), deleteMarketingProposal);
router.post(
  '/proposals/:id/approval',
  requireRolesForDecision(MARKETING_LEAD_ROLES),
  processMarketingProposalApproval
);
router.post('/proposals/:id/comments', addMarketingProposalComment);
router.patch('/proposals/:id/comments/:commentId', editMarketingProposalComment);

// 7. KPI Trackers (Staff cannot record/edit KPIs manually; auto-generated from Activity Reports)
router
  .route('/kpi-trackers')
  .get(getKPITrackers)
  .post(authorizeRoles(...MARKETING_LEAD_ROLES), createKPITracker);
router.get('/kpi-trackers/summary', getKPIPlanAchievementSummary);
router
  .route('/kpi-trackers/:id')
  .get(getKPITrackerById)
  .put(authorizeRoles(...MARKETING_LEAD_ROLES), updateKPITracker)
  .delete(authorizeRoles(...MARKETING_LEAD_ROLES), deleteKPITracker);

// 8. Budget Requests
router.route('/budget-requests').get(getBudgetRequests).post(createBudgetRequest);
router
  .route('/budget-requests/:id')
  .get(getBudgetRequestById)
  .put(updateBudgetRequest)
  .delete(authorizeRoles(...MARKETING_LEAD_ROLES), deleteBudgetRequest);
router.post(
  '/budget-requests/:id/approval',
  requireRolesForDecision(MARKETING_LEAD_ROLES),
  processBudgetRequestApproval
);
router.post('/budget-requests/:id/comments', addBudgetRequestComment);
router.patch('/budget-requests/:id/comments/:commentId', editBudgetRequestComment);

// 10. Tenders
router.route('/tenders').get(getTenders).post(createTender);
router
  .route('/tenders/:id')
  .get(getTenderById)
  .put(updateTender)
  .delete(authorizeRoles(...MARKETING_LEAD_ROLES), deleteTender);
router.post(
  '/tenders/:id/approval',
  requireRolesForDecision(MARKETING_LEAD_ROLES),
  processTenderApproval
);
router.patch('/tenders/:id/status', authorizeRoles(...MARKETING_LEAD_ROLES), updateTenderStatus);
router.post('/tenders/:id/comments', addTenderComment);
router.patch('/tenders/:id/comments/:commentId', editTenderComment);

// 11. Tender CPO Records
router.route('/cpo-records').get(getTenderCPOs).post(createTenderCPO);
router
  .route('/cpo-records/:id')
  .get(getTenderCPOById)
  .put(updateTenderCPO)
  .delete(authorizeRoles(...MARKETING_LEAD_ROLES), deleteTenderCPO);
router.patch('/cpo-records/:id/status', updateTenderCPOStatus);

export default router;
