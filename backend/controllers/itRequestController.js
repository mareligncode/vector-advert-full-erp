import ITServiceRequest from '../models/ITServiceRequest.js';
import ITAsset from '../models/ITAsset.js';
import Employee from '../models/Employee.js';
import User from '../models/User.js';
import StaffRequest from '../models/StaffRequest.js';
import PurchaseRequest from '../models/PurchaseRequest.js';
import { ROLES, IT_APPROVER_ROLES, IT_SECURITY_ROLES, IT_TEAM_ROLES } from '../constants/roles.js';
import { IT_CATEGORY_ENUM, IT_PRIORITY_ENUM, IT_REQUEST_STATUS_ENUM } from '../constants/itEnums.js';
import { notifyRoles, notifyUser } from '../utils/notificationHub.js';
import {
  escapeRegex,
  isValidObjectId,
  isITTeamMember,
  isITApprover,
  canViewConfidentialIT,
  sanitizeITAttachments,
  generateRequestNo,
  resolveRequestDefaults,
  buildRequestVisibilityFilter,
  canUserAccessRequest,
  sanitizeRequestForUser,
  assertValidStatusTransition,
  syncAssetFromCompletedRequest,
  recordITAuditLog
} from '../services/itService.js';

const populateRequestQuery = (query) =>
  query
    .populate('requestedByUserId', 'email roles')
    .populate('requestedByEmployeeId', 'name employeeNumber department')
    .populate('assignedToUserId', 'email roles')
    .populate('assignedToEmployeeId', 'name employeeNumber department')
    .populate('approvedBy', 'email roles')
    .populate('verifiedBy', 'email roles')
    .populate('assetId', 'assetTag name assetType serialNumber status')
    .populate('targetEmployeeId', 'name employeeNumber department')
    .populate('linkedStaffRequestId', 'requestCode status')
    .populate('linkedPurchaseRequestId', 'requestCode status')
    .populate('comments.author', 'email roles')
    .populate('statusHistory.performedBy', 'email roles');

/**
 * @desc    Submit a new IT Service Request
 * @route   POST /api/it/requests
 * @access  Private (Authenticated)
 */
export const createITRequest = async (req, res) => {
  try {
    const {
      category,
      subcategory,
      title,
      description,
      priority = 'medium',
      department,
      branch = '',
      isConfidential = false,
      assetId = null,
      targetEmployeeId = null,
      attachments = [],
      notes = ''
    } = req.body;

    if (!category || !subcategory || !title || !description) {
      return res.status(400).json({
        success: false,
        message: 'category, subcategory, title, and description are required'
      });
    }

    const employee = await Employee.findOne({ user: req.user._id })
      .select('_id department branch')
      .lean();

    const resolvedDepartment = String(department || employee?.department || '').trim();
    if (!resolvedDepartment) {
      return res.status(400).json({
        success: false,
        message: 'Department is required'
      });
    }

    if (assetId && !isValidObjectId(assetId)) {
      return res.status(400).json({ success: false, message: 'Invalid assetId' });
    }
    if (assetId) {
      const assetExists = await ITAsset.exists({ _id: assetId });
      if (!assetExists) {
        return res.status(404).json({ success: false, message: 'Referenced IT asset not found' });
      }
    }

    if (targetEmployeeId && !isValidObjectId(targetEmployeeId)) {
      return res.status(400).json({ success: false, message: 'Invalid targetEmployeeId' });
    }

    const defaults = resolveRequestDefaults({
      category,
      subcategory,
      priority,
      isConfidential
    });

    const requestNo = await generateRequestNo();
    const requestDoc = await ITServiceRequest.create({
      requestNo,
      requestDate: new Date(),
      category,
      subcategory,
      title: String(title).trim(),
      description: String(description).trim(),
      priority: defaults.priority,
      slaDueAt: defaults.slaDueAt,
      requestedByUserId: req.user._id,
      requestedByEmployeeId: employee?._id || null,
      department: resolvedDepartment,
      branch: String(branch || employee?.branch || '').trim(),
      isConfidential: defaults.isConfidential,
      securityClassification: defaults.securityClassification,
      assetId: assetId || null,
      targetEmployeeId: targetEmployeeId || null,
      attachments: sanitizeITAttachments(attachments, req.user._id),
      notes: String(notes || '').trim(),
      status: 'submitted',
      approvalRequired: defaults.approvalRequired,
      approvalStatus: defaults.approvalStatus,
      statusHistory: [
        {
          action: 'created',
          fromStatus: null,
          toStatus: 'submitted',
          performedBy: req.user._id,
          note: `Submitted (${category} / ${subcategory})`
        }
      ],
      createdBy: req.user._id
    });

    await recordITAuditLog({
      entityType: 'ITServiceRequest',
      entityId: requestDoc._id,
      entityCode: requestDoc.requestNo,
      action: defaults.isConfidential ? 'security_request_created' : 'request_created',
      actorId: req.user._id,
      isSecuritySensitive: defaults.isConfidential,
      newValues: {
        category: requestDoc.category,
        subcategory: requestDoc.subcategory,
        priority: requestDoc.priority,
        approvalRequired: requestDoc.approvalRequired
      },
      req,
      summary: `${requestDoc.requestNo}: ${requestDoc.title}`
    });

    const notifyRoleList = defaults.isConfidential
      ? [ROLES.IT_MANAGER, ROLES.SECURITY_OFFICER]
      : defaults.approvalRequired
      ? [ROLES.IT_MANAGER, ROLES.CAO]
      : [ROLES.IT_MANAGER, ROLES.IT_STAFF];

    await notifyRoles(notifyRoleList, {
      subject: `New IT Request ${requestDoc.requestNo}: ${requestDoc.title}`,
      message: `${req.user.email} (${resolvedDepartment}) submitted a ${defaults.priority} priority ${category}/${subcategory} request.`,
      channels: ['in_app', 'telegram'],
      category: 'it',
      priority: defaults.priority === 'critical' ? 'urgent' : defaults.priority === 'high' ? 'high' : 'normal',
      targetPath: defaults.approvalRequired ? '/it/approvals' : '/it/queue',
      buttonText: 'View IT Request',
      linkedEntity: { entityType: 'ITServiceRequest', entityId: requestDoc._id },
      actorId: req.user._id
    });

    const populated = await populateRequestQuery(ITServiceRequest.findById(requestDoc._id));
    return res.status(201).json({
      success: true,
      message: 'IT request submitted successfully',
      data: sanitizeRequestForUser(populated, req.user)
    });
  } catch (error) {
    return res.status(error.statusCode || 400).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * @desc    List IT Service Requests (scoped by role & security confidentiality)
 * @route   GET /api/it/requests
 * @access  Private (Authenticated)
 */
export const getITRequests = async (req, res) => {
  try {
    const {
      category,
      subcategory,
      status,
      priority,
      approvalStatus,
      mine,
      assignedToMe,
      slaBreached,
      search,
      page = 1,
      limit = 25
    } = req.query;

    const visibilityFilter = buildRequestVisibilityFilter(req.user, {
      mineOnly: mine === 'true'
    });

    const andConditions = [visibilityFilter];

    if (category && IT_CATEGORY_ENUM.includes(category)) {
      andConditions.push({ category });
    }
    if (subcategory) {
      andConditions.push({ subcategory });
    }
    if (status && IT_REQUEST_STATUS_ENUM.includes(status)) {
      andConditions.push({ status });
    }
    if (priority && IT_PRIORITY_ENUM.includes(priority)) {
      andConditions.push({ priority });
    }
    if (approvalStatus) {
      andConditions.push({ approvalStatus });
    }
    if (assignedToMe === 'true') {
      andConditions.push({ assignedToUserId: req.user._id });
    }
    if (slaBreached === 'true') {
      andConditions.push({
        $or: [
          { isSlaBreached: true },
          {
            slaDueAt: { $lt: new Date() },
            status: { $nin: ['completed', 'verified', 'closed', 'rejected', 'cancelled'] }
          }
        ]
      });
    }
    if (search && String(search).trim()) {
      const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
      andConditions.push({
        $or: [
          { requestNo: regex },
          { title: regex },
          { description: regex },
          { department: regex }
        ]
      });
    }

    const query = andConditions.length === 1 ? andConditions[0] : { $and: andConditions };
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 25));

    const [total, docs] = await Promise.all([
      ITServiceRequest.countDocuments(query),
      populateRequestQuery(
        ITServiceRequest.find(query)
          .sort({ requestDate: -1, createdAt: -1 })
          .skip((pageNum - 1) * limitNum)
          .limit(limitNum)
      ).lean()
    ]);

    const data = docs.map((doc) => sanitizeRequestForUser(doc, req.user));

    return res.status(200).json({
      success: true,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      data
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Get single IT Service Request by ID
 * @route   GET /api/it/requests/:id
 * @access  Private (Requester, IT Team, Approvers; Security-restricted if confidential)
 */
export const getITRequestById = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid IT request ID' });
    }

    const doc = await populateRequestQuery(ITServiceRequest.findById(req.params.id));
    if (!doc) {
      return res.status(404).json({ success: false, message: 'IT request not found' });
    }

    if (!canUserAccessRequest(req.user, doc)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view this IT service request'
      });
    }

    return res.status(200).json({
      success: true,
      data: sanitizeRequestForUser(doc, req.user)
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Approve or reject an IT Service Request
 * @route   PATCH /api/it/requests/:id/approval
 * @access  Private (IT_APPROVER_ROLES; IT_SECURITY_ROLES for confidential tickets)
 */
export const reviewITRequestApproval = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid IT request ID' });
    }

    const { action, comment = '' } = req.body;
    if (!['approved', 'rejected'].includes(action)) {
      return res.status(400).json({
        success: false,
        message: "action must be either 'approved' or 'rejected'"
      });
    }

    if (action === 'rejected' && !String(comment).trim()) {
      return res.status(400).json({
        success: false,
        message: 'A rejection reason comment is required when rejecting a request'
      });
    }

    const doc = await ITServiceRequest.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ success: false, message: 'IT request not found' });
    }

    if (doc.isConfidential && !canViewConfidentialIT(req.user)) {
      return res.status(403).json({
        success: false,
        message: 'Only authorized IT security leadership can approve confidential security requests'
      });
    }

    if (!isITApprover(req.user) && !canViewConfidentialIT(req.user)) {
      return res.status(403).json({ success: false, message: 'Not authorized to approve IT requests' });
    }

    if (!['submitted', 'under_review', 'approved'].includes(doc.status) || doc.approvalStatus === 'rejected') {
      return res.status(400).json({
        success: false,
        message: `Cannot review approval while request is in status '${doc.status}'`
      });
    }

    const prevStatus = doc.status;
    doc.approvalStatus = action;
    doc.approvedBy = req.user._id;
    doc.approvedAt = new Date();
    doc.approvalComment = String(comment || '').trim();
    if (action === 'rejected') {
      doc.rejectionReason = String(comment).trim();
    }
    doc.status = action;
    doc.updatedBy = req.user._id;
    doc.statusHistory.push({
      action: action === 'approved' ? 'approved' : 'rejected',
      fromStatus: prevStatus,
      toStatus: action,
      performedBy: req.user._id,
      note: String(comment || '').trim()
    });

    await doc.save();

    await recordITAuditLog({
      entityType: 'ITServiceRequest',
      entityId: doc._id,
      entityCode: doc.requestNo,
      action: `request_${action}`,
      actorId: req.user._id,
      isSecuritySensitive: doc.isConfidential,
      previousValues: { status: prevStatus },
      newValues: { status: doc.status, approvalStatus: doc.approvalStatus },
      req,
      summary: `${doc.requestNo} ${action} by ${req.user.email}`
    });

    await notifyUser({
      recipient: doc.requestedByUserId,
      subject: `IT Request ${doc.requestNo} ${action === 'approved' ? 'Approved' : 'Rejected'}`,
      message:
        action === 'approved'
          ? `Your IT request "${doc.title}" has been approved and queued for assignment.`
          : `Your IT request "${doc.title}" was rejected: ${doc.rejectionReason}`,
      channels: ['in_app', 'telegram'],
      category: 'it',
      targetPath: '/it/requests',
      buttonText: 'View Request',
      linkedEntity: { entityType: 'ITServiceRequest', entityId: doc._id },
      actorId: req.user._id
    });

    const populated = await populateRequestQuery(ITServiceRequest.findById(doc._id));
    return res.status(200).json({
      success: true,
      message: `IT request ${action}`,
      data: sanitizeRequestForUser(populated, req.user)
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Assign an IT Service Request to an IT technician/officer
 * @route   PATCH /api/it/requests/:id/assign
 * @access  Private (IT_APPROVER_ROLES or IT_SECURITY_ROLES)
 */
export const assignITRequest = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid IT request ID' });
    }

    const { assignedToUserId, note = '' } = req.body;
    if (!assignedToUserId || !isValidObjectId(assignedToUserId)) {
      return res.status(400).json({ success: false, message: 'Valid assignedToUserId is required' });
    }

    const [doc, assigneeUser] = await Promise.all([
      ITServiceRequest.findById(req.params.id),
      User.findById(assignedToUserId).select('_id email roles accountStatus').lean()
    ]);

    if (!doc) {
      return res.status(404).json({ success: false, message: 'IT request not found' });
    }
    if (!assigneeUser || assigneeUser.accountStatus !== 'active') {
      return res.status(404).json({ success: false, message: 'Active assignee user not found' });
    }
    if (!isITTeamMember(assigneeUser)) {
      return res.status(400).json({
        success: false,
        message: 'Assignee must hold an IT or executive role'
      });
    }

    if (doc.isConfidential && !canViewConfidentialIT(req.user)) {
      return res.status(403).json({
        success: false,
        message: 'Only security-authorized leadership can assign confidential requests'
      });
    }
    if (doc.isConfidential && !canViewConfidentialIT(assigneeUser)) {
      return res.status(400).json({
        success: false,
        message: 'Confidential security requests can only be assigned to security-authorized IT personnel'
      });
    }

    if (doc.approvalRequired && doc.approvalStatus === 'pending') {
      return res.status(400).json({
        success: false,
        message: 'Request must be approved before assignment'
      });
    }
    if (doc.approvalStatus === 'rejected' || ['rejected', 'cancelled', 'closed'].includes(doc.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot assign a request in status '${doc.status}'`
      });
    }

    const assigneeEmployee = await Employee.findOne({ user: assigneeUser._id })
      .select('_id')
      .lean();

    const prevAssignee = doc.assignedToUserId;
    const prevStatus = doc.status;

    doc.assignedToUserId = assigneeUser._id;
    doc.assignedToEmployeeId = assigneeEmployee?._id || null;
    doc.assignedBy = req.user._id;
    doc.assignedAt = new Date();
    if (['submitted', 'under_review', 'approved'].includes(doc.status)) {
      doc.status = 'assigned';
    }
    doc.updatedBy = req.user._id;
    doc.statusHistory.push({
      action: 'assigned',
      fromStatus: prevStatus,
      toStatus: doc.status,
      performedBy: req.user._id,
      note: note ? `${assigneeUser.email} — ${note}` : `Assigned to ${assigneeUser.email}`
    });

    await doc.save();

    await recordITAuditLog({
      entityType: 'ITServiceRequest',
      entityId: doc._id,
      entityCode: doc.requestNo,
      action: 'request_assigned',
      actorId: req.user._id,
      isSecuritySensitive: doc.isConfidential,
      previousValues: { assignedToUserId: prevAssignee, status: prevStatus },
      newValues: { assignedToUserId: doc.assignedToUserId, status: doc.status },
      req,
      summary: `${doc.requestNo} assigned to ${assigneeUser.email}`
    });

    await Promise.allSettled([
      notifyUser({
        recipient: assigneeUser._id,
        subject: `IT Task Assigned: ${doc.requestNo}`,
        message: `You have been assigned "${doc.title}" (${doc.category}/${doc.subcategory}, ${doc.priority} priority).`,
        channels: ['in_app', 'telegram'],
        category: 'it',
        priority: doc.priority === 'critical' ? 'urgent' : 'normal',
        targetPath: '/it/queue',
        buttonText: 'Open IT Queue',
        linkedEntity: { entityType: 'ITServiceRequest', entityId: doc._id },
        actorId: req.user._id
      }),
      notifyUser({
        recipient: doc.requestedByUserId,
        subject: `IT Request ${doc.requestNo} Assigned`,
        message: `Your IT request "${doc.title}" has been assigned to ${assigneeUser.email}.`,
        channels: ['in_app', 'telegram'],
        category: 'it',
        targetPath: '/it/requests',
        buttonText: 'Track Request',
        linkedEntity: { entityType: 'ITServiceRequest', entityId: doc._id },
        actorId: req.user._id
      })
    ]);

    const populated = await populateRequestQuery(ITServiceRequest.findById(doc._id));
    return res.status(200).json({
      success: true,
      message: 'IT request assigned successfully',
      data: sanitizeRequestForUser(populated, req.user)
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Update IT request execution status (under_review, in_progress, waiting, completed, closed, cancelled)
 * @route   PATCH /api/it/requests/:id/status
 * @access  Private (IT_TEAM_ROLES, or Requester for cancellation)
 */
export const updateITRequestStatus = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid IT request ID' });
    }

    const { status: nextStatus, waitingReason = null, resolution = '', rootCause = '', note = '' } =
      req.body;

    if (!nextStatus) {
      return res.status(400).json({ success: false, message: 'Target status is required' });
    }

    const doc = await ITServiceRequest.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ success: false, message: 'IT request not found' });
    }

    if (!canUserAccessRequest(req.user, doc)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to modify this IT request'
      });
    }

    const isRequesterOnly =
      !isITTeamMember(req.user) &&
      String(doc.requestedByUserId) === String(req.user._id);
    if (isRequesterOnly && nextStatus !== 'cancelled') {
      return res.status(403).json({
        success: false,
        message: 'Requesters can only cancel requests or verify completed requests'
      });
    }

    assertValidStatusTransition(doc, nextStatus, {
      user: req.user,
      waitingReason,
      resolution
    });

    const prevStatus = doc.status;
    doc.status = nextStatus;
    doc.waitingReason = nextStatus === 'waiting' ? waitingReason : null;
    doc.updatedBy = req.user._id;

    if (nextStatus === 'completed') {
      const now = new Date();
      doc.resolution = String(resolution || doc.resolution).trim();
      if (rootCause) doc.rootCause = String(rootCause).trim();
      doc.completedBy = req.user._id;
      doc.completedDate = now;
      if (doc.slaDueAt && now > doc.slaDueAt) {
        doc.isSlaBreached = true;
      }
      await syncAssetFromCompletedRequest(doc, req.user._id);
    }

    if (nextStatus === 'closed') {
      doc.closedBy = req.user._id;
      doc.closedDate = new Date();
    }

    doc.statusHistory.push({
      action: 'status_changed',
      fromStatus: prevStatus,
      toStatus: nextStatus,
      performedBy: req.user._id,
      note: String(note || waitingReason || resolution || '').trim()
    });

    await doc.save();

    await recordITAuditLog({
      entityType: 'ITServiceRequest',
      entityId: doc._id,
      entityCode: doc.requestNo,
      action: `status_${nextStatus}`,
      actorId: req.user._id,
      isSecuritySensitive: doc.isConfidential,
      previousValues: { status: prevStatus },
      newValues: { status: nextStatus, waitingReason: doc.waitingReason },
      req,
      summary: `${doc.requestNo} moved from ${prevStatus} to ${nextStatus}`
    });

    if (['waiting', 'completed', 'closed'].includes(nextStatus)) {
      const msgMap = {
        waiting: `Your IT request "${doc.title}" is waiting (${waitingReason}). ${note}`.trim(),
        completed: `Your IT request "${doc.title}" has been completed. Please verify the resolution: ${doc.resolution}`,
        closed: `Your IT request "${doc.title}" is now closed.`
      };
      await notifyUser({
        recipient: doc.requestedByUserId,
        subject: `IT Request ${doc.requestNo}: ${nextStatus.replace('_', ' ')}`,
        message: msgMap[nextStatus],
        channels: ['in_app', 'telegram'],
        category: 'it',
        targetPath: '/it/requests',
        buttonText: nextStatus === 'completed' ? 'Verify & Close' : 'View Request',
        linkedEntity: { entityType: 'ITServiceRequest', entityId: doc._id },
        actorId: req.user._id
      });
    }

    const populated = await populateRequestQuery(ITServiceRequest.findById(doc._id));
    return res.status(200).json({
      success: true,
      message: `IT request updated to ${nextStatus}`,
      data: sanitizeRequestForUser(populated, req.user)
    });
  } catch (error) {
    return res.status(error.statusCode || 400).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * @desc    Verify a completed IT Service Request (or reopen if unresolved)
 * @route   PATCH /api/it/requests/:id/verify
 * @access  Private (Requester or IT_MANAGER/CEO/SUPER_ADMIN)
 */
export const verifyITRequest = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid IT request ID' });
    }

    const { verified = true, feedback = '', closeImmediately = true } = req.body || {};
    const doc = await ITServiceRequest.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ success: false, message: 'IT request not found' });
    }

    const targetStatus = verified ? 'verified' : 'in_progress';
    assertValidStatusTransition(doc, targetStatus, { user: req.user });

    const prevStatus = doc.status;
    doc.updatedBy = req.user._id;

    if (verified) {
      const now = new Date();
      doc.verifiedBy = req.user._id;
      doc.verifiedDate = now;
      doc.verificationFeedback = String(feedback || '').trim();
      doc.statusHistory.push({
        action: 'verified',
        fromStatus: prevStatus,
        toStatus: 'verified',
        performedBy: req.user._id,
        note: doc.verificationFeedback || 'Resolution verified'
      });

      if (closeImmediately) {
        doc.status = 'closed';
        doc.closedBy = req.user._id;
        doc.closedDate = now;
        doc.statusHistory.push({
          action: 'closed',
          fromStatus: 'verified',
          toStatus: 'closed',
          performedBy: req.user._id,
          note: 'Closed after verification'
        });
      } else {
        doc.status = 'verified';
      }
    } else {
      doc.status = 'in_progress';
      doc.verificationFeedback = String(feedback || '').trim();
      doc.statusHistory.push({
        action: 'reopened',
        fromStatus: prevStatus,
        toStatus: 'in_progress',
        performedBy: req.user._id,
        note: doc.verificationFeedback || 'Reopened by requester'
      });
    }

    await doc.save();

    await recordITAuditLog({
      entityType: 'ITServiceRequest',
      entityId: doc._id,
      entityCode: doc.requestNo,
      action: verified ? 'request_verified' : 'request_reopened',
      actorId: req.user._id,
      isSecuritySensitive: doc.isConfidential,
      previousValues: { status: prevStatus },
      newValues: { status: doc.status },
      req,
      summary: `${doc.requestNo} ${verified ? 'verified' : 'reopened'} by ${req.user.email}`
    });

    if (doc.assignedToUserId) {
      await notifyUser({
        recipient: doc.assignedToUserId,
        subject: `IT Request ${doc.requestNo} ${verified ? 'Verified' : 'Reopened'}`,
        message: verified
          ? `${req.user.email} verified completion of "${doc.title}".`
          : `${req.user.email} reopened "${doc.title}": ${doc.verificationFeedback || 'Issue persists'}`,
        channels: ['in_app', 'telegram'],
        category: 'it',
        targetPath: '/it/queue',
        buttonText: 'Open IT Queue',
        linkedEntity: { entityType: 'ITServiceRequest', entityId: doc._id },
        actorId: req.user._id
      });
    }

    const populated = await populateRequestQuery(ITServiceRequest.findById(doc._id));
    return res.status(200).json({
      success: true,
      message: verified ? 'IT request verified' : 'IT request reopened',
      data: sanitizeRequestForUser(populated, req.user)
    });
  } catch (error) {
    return res.status(error.statusCode || 400).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * @desc    Add a public or internal comment to an IT Service Request
 * @route   POST /api/it/requests/:id/comments
 * @access  Private (Requester or IT Team)
 */
export const addITRequestComment = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid IT request ID' });
    }

    const { body, isInternal = false, attachments = [] } = req.body;
    if (!body || !String(body).trim()) {
      return res.status(400).json({ success: false, message: 'Comment body is required' });
    }

    const doc = await ITServiceRequest.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ success: false, message: 'IT request not found' });
    }

    if (!canUserAccessRequest(req.user, doc)) {
      return res.status(403).json({ success: false, message: 'Not authorized to comment on this request' });
    }

    const internalFlag = Boolean(isInternal);
    if (internalFlag && !isITTeamMember(req.user)) {
      return res.status(403).json({
        success: false,
        message: 'Only IT personnel can post internal comments'
      });
    }

    doc.comments.push({
      author: req.user._id,
      body: String(body).trim(),
      isInternal: internalFlag,
      attachments: sanitizeITAttachments(attachments, req.user._id)
    });
    doc.updatedBy = req.user._id;
    await doc.save();

    if (!internalFlag) {
      const targetRecipient =
        String(req.user._id) === String(doc.requestedByUserId)
          ? doc.assignedToUserId
          : doc.requestedByUserId;

      if (targetRecipient && String(targetRecipient) !== String(req.user._id)) {
        await notifyUser({
          recipient: targetRecipient,
          subject: `New Comment on ${doc.requestNo}`,
          message: `${req.user.email}: ${String(body).trim().slice(0, 180)}`,
          channels: ['in_app', 'telegram'],
          category: 'it',
          targetPath: String(targetRecipient) === String(doc.requestedByUserId) ? '/it/requests' : '/it/queue',
          buttonText: 'Open Request',
          linkedEntity: { entityType: 'ITServiceRequest', entityId: doc._id },
          actorId: req.user._id
        });
      }
    }

    const populated = await populateRequestQuery(ITServiceRequest.findById(doc._id));
    return res.status(201).json({
      success: true,
      message: 'Comment added',
      data: sanitizeRequestForUser(populated, req.user)
    });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Link an approved IT Service Request to a Store StaffRequest or PurchaseRequest
 * @route   PATCH /api/it/requests/:id/link-procurement
 * @access  Private (IT_TEAM_ROLES)
 */
export const linkProcurementOrStoreRequest = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid IT request ID' });
    }

    const { linkedStaffRequestId = null, linkedPurchaseRequestId = null } = req.body;
    const doc = await ITServiceRequest.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ success: false, message: 'IT request not found' });
    }

    if (doc.isConfidential && !canViewConfidentialIT(req.user)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to modify confidential IT requests'
      });
    }

    if (linkedStaffRequestId) {
      if (!isValidObjectId(linkedStaffRequestId)) {
        return res.status(400).json({ success: false, message: 'Invalid linkedStaffRequestId' });
      }
      const exists = await StaffRequest.exists({ _id: linkedStaffRequestId });
      if (!exists) {
        return res.status(404).json({ success: false, message: 'StaffRequest not found' });
      }
      doc.linkedStaffRequestId = linkedStaffRequestId;
    }

    if (linkedPurchaseRequestId) {
      if (!isValidObjectId(linkedPurchaseRequestId)) {
        return res.status(400).json({ success: false, message: 'Invalid linkedPurchaseRequestId' });
      }
      const exists = await PurchaseRequest.exists({ _id: linkedPurchaseRequestId });
      if (!exists) {
        return res.status(404).json({ success: false, message: 'PurchaseRequest not found' });
      }
      doc.linkedPurchaseRequestId = linkedPurchaseRequestId;
    }

    doc.updatedBy = req.user._id;
    await doc.save();

    await recordITAuditLog({
      entityType: 'ITServiceRequest',
      entityId: doc._id,
      entityCode: doc.requestNo,
      action: 'procurement_linked',
      actorId: req.user._id,
      isSecuritySensitive: doc.isConfidential,
      newValues: {
        linkedStaffRequestId: doc.linkedStaffRequestId,
        linkedPurchaseRequestId: doc.linkedPurchaseRequestId
      },
      req,
      summary: `${doc.requestNo} linked to Store/Procurement`
    });

    const populated = await populateRequestQuery(ITServiceRequest.findById(doc._id));
    return res.status(200).json({
      success: true,
      message: 'Store/Procurement linkage updated',
      data: sanitizeRequestForUser(populated, req.user)
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
