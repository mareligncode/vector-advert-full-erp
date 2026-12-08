import express from 'express';
import {
  createPlan,
  getPlans,
  getPlanById,
  updatePlan,
  updatePlanApproval,
  addTask,
  updateTask,
  addDocument,
  deletePlan
} from '../controllers/planController.js';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';
import { MANAGEMENT_ROLES, EXECUTIVE_ROLES, ROLES } from '../constants/roles.js';

const PLAN_AUTHOR_ROLES = [
  ...MANAGEMENT_ROLES,
  ROLES.FRONTDESK,
  ROLES.DESIGNER,
  ROLES.STOREKEEPER,
  ROLES.PURCHASING,
  ROLES.FINANCE,
  ROLES.EMPLOYEE
];

const router = express.Router();

router.use(protect);

router
  .route('/')
  .post(authorizeRoles(...PLAN_AUTHOR_ROLES), createPlan)
  .get(getPlans);

router
  .route('/:id')
  .get(getPlanById)
  .patch(authorizeRoles(...PLAN_AUTHOR_ROLES), updatePlan)
  .delete(authorizeRoles(...EXECUTIVE_ROLES), deletePlan);

router.patch('/:id/approval', authorizeRoles(...EXECUTIVE_ROLES), updatePlanApproval);

router.post('/:id/tasks', authorizeRoles(...PLAN_AUTHOR_ROLES), addTask);
router.patch('/:id/tasks/:taskId', updateTask);

router.post('/:id/documents', authorizeRoles(...PLAN_AUTHOR_ROLES), addDocument);

export default router;
