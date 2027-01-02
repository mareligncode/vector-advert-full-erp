import express from 'express';
import {
  createMeeting,
  getMeetings,
  getMeetingById,
  updateMeeting,
  deleteMeeting,
  createSubmission,
  updateSubmission,
  deleteSubmission
} from '../controllers/meetingController.js';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';
import { HR_ADMIN_ROLES } from '../constants/roles.js';
import { upload, setUploadCategory } from '../middleware/uploadMiddleware.js';

const router = express.Router();

// All meeting routes require authentication
router.use(protect);

// Meetings CRUD (read: all roles; write: HR/CEO/CAO)
router
  .route('/')
  .get(getMeetings)
  .post(authorizeRoles(...HR_ADMIN_ROLES), createMeeting);

router
  .route('/:id')
  .get(getMeetingById)
  .put(authorizeRoles(...HR_ADMIN_ROLES), updateMeeting)
  .delete(authorizeRoles(...HR_ADMIN_ROLES), deleteMeeting);

// Per-role meeting document submissions
// (Strictly checked inside controller: owner + matching role + BEFORE deadline)
router.post(
  '/:id/submissions',
  setUploadCategory('meetings'),
  upload.single('file'),
  createSubmission
);

router.put(
  '/:id/submissions/:submissionId',
  setUploadCategory('meetings'),
  upload.single('file'),
  updateSubmission
);

router.delete(
  '/:id/submissions/:submissionId',
  deleteSubmission
);

export default router;
