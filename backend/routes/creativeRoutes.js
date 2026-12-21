import express from 'express';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';
import { ROLES } from '../constants/roles.js';
import * as creativeController from '../controllers/creativeController.js';
import {
  validateObjectIdParam,
  validateIdeaInput,
  validateDesignInput,
  validateDesignVersionInput,
  validatePrototypeInput,
  validateFabricationInput,
  validateFabricationTaskInput,
  validateFabricationUsagesInput,
  validateReviewActionInput
} from '../middleware/creativeValidationMiddleware.js';
import {
  CREATIVE_IDEA_STATUS_ENUM,
  CREATIVE_VERSION_STATUS_ENUM,
  CREATIVE_PROTOTYPE_STATUS_ENUM,
  CREATIVE_FABRICATION_STATUS_ENUM
} from '../constants/creativeEnums.js';

// Note: CAO is excluded from Creative Department routes (aligned with frontend/src/utils/rbac.js)
export const CREATIVE_ACCESS_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.CEO,
  ROLES.COO,
  ROLES.MANAGER,
  ROLES.DEPARTMENT_HEAD,
  ROLES.DESIGNER,
  ROLES.EMPLOYEE,
  ROLES.STOREKEEPER,
  ROLES.PURCHASING
];

export const CREATIVE_MAKER_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.CEO,
  ROLES.COO,
  ROLES.MANAGER,
  ROLES.DEPARTMENT_HEAD,
  ROLES.DESIGNER
];

export const CREATIVE_REVIEW_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.CEO,
  ROLES.COO,
  ROLES.MANAGER,
  ROLES.DEPARTMENT_HEAD
];

export const CREATIVE_STOCK_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.CEO,
  ROLES.COO,
  ROLES.MANAGER,
  ROLES.DEPARTMENT_HEAD,
  ROLES.DESIGNER,
  ROLES.STOREKEEPER,
  ROLES.PURCHASING
];

export const CREATIVE_TASK_WORKER_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.CEO,
  ROLES.COO,
  ROLES.MANAGER,
  ROLES.DEPARTMENT_HEAD,
  ROLES.DESIGNER,
  ROLES.EMPLOYEE
];

const router = express.Router();

router.use(protect, authorizeRoles(...CREATIVE_ACCESS_ROLES));

// 0. Dashboard
router.get('/dashboard', creativeController.getCreativeDashboard);

// 1. Creative Product Ideas
router
  .route('/ideas')
  .get(creativeController.getIdeas)
  .post(validateIdeaInput, creativeController.createIdea);

router
  .route('/ideas/:id')
  .get(validateObjectIdParam('id'), creativeController.getIdeaById)
  .put(validateObjectIdParam('id'), validateIdeaInput, creativeController.updateIdea)
  .delete(
    validateObjectIdParam('id'),
    authorizeRoles(...CREATIVE_MAKER_ROLES),
    creativeController.deleteIdea
  );

router.post(
  '/ideas/:id/review',
  validateObjectIdParam('id'),
  authorizeRoles(...CREATIVE_REVIEW_ROLES),
  validateReviewActionInput(CREATIVE_IDEA_STATUS_ENUM.filter((s) => s !== 'draft')),
  creativeController.reviewIdea
);

// 2. Creative Product Designs
router
  .route('/designs')
  .get(creativeController.getDesigns)
  .post(
    authorizeRoles(...CREATIVE_MAKER_ROLES),
    validateDesignInput,
    creativeController.createDesign
  );

router
  .route('/designs/:id')
  .get(validateObjectIdParam('id'), creativeController.getDesignById)
  .put(
    validateObjectIdParam('id'),
    authorizeRoles(...CREATIVE_MAKER_ROLES),
    validateDesignInput,
    creativeController.updateDesign
  )
  .delete(
    validateObjectIdParam('id'),
    authorizeRoles(...CREATIVE_MAKER_ROLES),
    creativeController.deleteDesign
  );

router.patch(
  '/designs/:id/status',
  validateObjectIdParam('id'),
  authorizeRoles(...CREATIVE_MAKER_ROLES),
  creativeController.updateDesignStatus
);

router.patch(
  '/designs/:id/checklists/:checklistId',
  validateObjectIdParam('id'),
  validateObjectIdParam('checklistId'),
  authorizeRoles(...CREATIVE_MAKER_ROLES),
  creativeController.toggleFinishingChecklistItem
);

router.post(
  '/designs/:id/versions',
  validateObjectIdParam('id'),
  authorizeRoles(...CREATIVE_MAKER_ROLES),
  validateDesignVersionInput,
  creativeController.addDesignVersion
);

router.post(
  '/designs/:id/versions/:versionNo/review',
  validateObjectIdParam('id'),
  authorizeRoles(...CREATIVE_REVIEW_ROLES),
  validateReviewActionInput(CREATIVE_VERSION_STATUS_ENUM),
  creativeController.reviewDesignVersion
);

// 3. Creative Product Prototypes
router
  .route('/prototypes')
  .get(creativeController.getPrototypes)
  .post(
    authorizeRoles(...CREATIVE_MAKER_ROLES),
    validatePrototypeInput,
    creativeController.createPrototype
  );

router
  .route('/prototypes/:id')
  .get(validateObjectIdParam('id'), creativeController.getPrototypeById)
  .put(
    validateObjectIdParam('id'),
    authorizeRoles(...CREATIVE_MAKER_ROLES),
    validatePrototypeInput,
    creativeController.updatePrototype
  )
  .delete(
    validateObjectIdParam('id'),
    authorizeRoles(...CREATIVE_MAKER_ROLES),
    creativeController.deletePrototype
  );

router.post(
  '/prototypes/:id/check-stock',
  validateObjectIdParam('id'),
  authorizeRoles(...CREATIVE_STOCK_ROLES),
  creativeController.checkPrototypeStockAvailability
);

router.post(
  '/prototypes/:id/request-materials',
  validateObjectIdParam('id'),
  authorizeRoles(...CREATIVE_STOCK_ROLES),
  creativeController.requestPrototypeMaterials
);

router.post(
  '/prototypes/:id/review',
  validateObjectIdParam('id'),
  authorizeRoles(...CREATIVE_REVIEW_ROLES),
  validateReviewActionInput(CREATIVE_PROTOTYPE_STATUS_ENUM),
  creativeController.reviewPrototype
);

// 4. Creative Product Fabrications
router
  .route('/fabrications')
  .get(creativeController.getFabrications)
  .post(
    authorizeRoles(...CREATIVE_MAKER_ROLES),
    validateFabricationInput,
    creativeController.createFabrication
  );

router
  .route('/fabrications/:id')
  .get(validateObjectIdParam('id'), creativeController.getFabricationById)
  .put(
    validateObjectIdParam('id'),
    authorizeRoles(...CREATIVE_MAKER_ROLES),
    validateFabricationInput,
    creativeController.updateFabrication
  )
  .delete(
    validateObjectIdParam('id'),
    authorizeRoles(...CREATIVE_MAKER_ROLES),
    creativeController.deleteFabrication
  );

router.patch(
  '/fabrications/:id/status',
  validateObjectIdParam('id'),
  authorizeRoles(...CREATIVE_MAKER_ROLES),
  creativeController.updateFabricationStatus
);

router.post(
  '/fabrications/:id/tasks',
  validateObjectIdParam('id'),
  authorizeRoles(...CREATIVE_MAKER_ROLES),
  validateFabricationTaskInput,
  creativeController.addFabricationTask
);

router.patch(
  '/fabrications/:id/tasks/:taskId',
  validateObjectIdParam('id'),
  validateObjectIdParam('taskId'),
  authorizeRoles(...CREATIVE_TASK_WORKER_ROLES),
  validateFabricationTaskInput,
  creativeController.updateFabricationTask
);

router.put(
  '/fabrications/:id/usages',
  validateObjectIdParam('id'),
  authorizeRoles(...CREATIVE_MAKER_ROLES),
  validateFabricationUsagesInput,
  creativeController.upsertFabricationUsages
);

router.post(
  '/fabrications/:id/review',
  validateObjectIdParam('id'),
  authorizeRoles(...CREATIVE_REVIEW_ROLES),
  validateReviewActionInput(CREATIVE_FABRICATION_STATUS_ENUM),
  creativeController.reviewFabrication
);

export default router;
