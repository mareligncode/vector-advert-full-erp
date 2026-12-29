import mongoose from 'mongoose';
import ITServiceRequest from '../models/ITServiceRequest.js';
import ITAsset from '../models/ITAsset.js';
import ITAssetMaintenance from '../models/ITAssetMaintenance.js';
import ITAuditLog from '../models/ITAuditLog.js';
import Employee from '../models/Employee.js';
import {
  ROLES,
  IT_TEAM_ROLES,
  IT_APPROVER_ROLES,
  IT_SECURITY_ROLES
} from '../constants/roles.js';
import {
  IT_SLA_HOURS_BY_PRIORITY,
  IT_PRIORITY_ENUM,
  IT_APPROVAL_REQUIRED_SUBCATEGORIES,
  IT_CONFIDENTIAL_SUBCATEGORIES,
  IT_ALLOWED_TRANSITIONS,
  IT_WAITING_REASON_ENUM,
  IT_ASSET_CONDITION_ENUM,
  isValidITCategorySubcategory
} from '../constants/itEnums.js';

export const escapeRegex = (value) =>
  String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

export const hasAnyRole = (user, allowedRoles) => {
  if (!user) return false;
  const userRoles = (
    Array.isArray(user.roles) ? user.roles : user.role ? [user.role] : []
  ).map((r) => String(r).toLowerCase().trim());

  const allowed = (Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles])
    .flat(Infinity)
    .map((r) => String(r).toLowerCase().trim());

  return userRoles.some((r) => allowed.includes(r));
};

export const isITTeamMember = (user) => hasAnyRole(user, IT_TEAM_ROLES);
export const isITApprover = (user) => hasAnyRole(user, IT_APPROVER_ROLES);
export const canViewConfidentialIT = (user) => hasAnyRole(user, IT_SECURITY_ROLES);
export const isITManagerOrExec = (user) =>
  hasAnyRole(user, [ROLES.CEO, ROLES.CAO, ROLES.IT_MANAGER, ROLES.SUPER_ADMIN]);

/**
 * Sanitize attachment payload arrays for IT requests, comments, assets, and maintenance logs.
 */
export const sanitizeITAttachments = (raw, uploadedBy = null) => {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && typeof item.fileUrl === 'string' && item.fileUrl.trim().length > 0)
    .map((item) => ({
      ...(isValidObjectId(item._id) ? { _id: item._id } : {}),
      fileName: typeof item.fileName === 'string' ? item.fileName.trim() : '',
      originalName: typeof item.originalName === 'string' ? item.originalName.trim() : '',
      fileUrl: item.fileUrl.trim(),
      fileType: typeof item.fileType === 'string' ? item.fileType.trim() : '',
      fileSize:
        Number.isFinite(Number(item.fileSize)) && Number(item.fileSize) >= 0
          ? Number(item.fileSize)
          : 0,
      uploadedBy: isValidObjectId(item.uploadedBy) ? item.uploadedBy : uploadedBy
    }));
};

/**
 * Generate sequential business code with prefix, e.g. IT-REQ-2026-0001 or IT-AST-0001.
 */
const generateSequentialCode = async (Model, fieldName, prefix, padLength = 4) => {
  const escapedPrefix = escapeRegex(prefix);
  const pattern = new RegExp(`^${escapedPrefix}(\\d+)$`, 'i');
  const latest = await Model.findOne({ [fieldName]: pattern })
    .sort({ [fieldName]: -1 })
    .select(fieldName)
    .lean();

  let nextNumber = 1;
  if (latest && latest[fieldName]) {
    const match = String(latest[fieldName]).match(pattern);
    if (match) {
      nextNumber = parseInt(match[1], 10) + 1;
    }
  }
  return `${prefix}${String(nextNumber).padStart(padLength, '0')}`;
};

export const generateRequestNo = async (date = new Date()) => {
  const year = new Date(date).getUTCFullYear();
  return generateSequentialCode(ITServiceRequest, 'requestNo', `IT-REQ-${year}-`);
};

export const generateAssetTag = async () =>
  generateSequentialCode(ITAsset, 'assetTag', 'IT-AST-');

export const generateMaintenanceNo = async (date = new Date()) => {
  const year = new Date(date).getUTCFullYear();
  return generateSequentialCode(ITAssetMaintenance, 'maintenanceNo', `IT-MNT-${year}-`);
};

/**
 * Compute approval defaults, security confidentiality, and SLA target from request metadata.
 */
export const resolveRequestDefaults = ({
  category,
  subcategory,
  priority = 'medium',
  isConfidential = false,
  now = new Date()
}) => {
  if (!isValidITCategorySubcategory(category, subcategory)) {
    const err = new Error(`Invalid subcategory '${subcategory}' for category '${category}'`);
    err.statusCode = 400;
    throw err;
  }

  const normalizedPriority = IT_PRIORITY_ENUM.includes(priority) ? priority : 'medium';
  const slaHours = IT_SLA_HOURS_BY_PRIORITY[normalizedPriority] || 24;
  const slaDueAt = new Date(new Date(now).getTime() + slaHours * 3600_000);

  const approvalRequired = IT_APPROVAL_REQUIRED_SUBCATEGORIES.has(subcategory);
  const approvalStatus = approvalRequired ? 'pending' : 'not_required';

  const confidential =
    Boolean(isConfidential) || IT_CONFIDENTIAL_SUBCATEGORIES.has(subcategory);
  const securityClassification =
    subcategory === 'security_incident'
      ? 'critical_incident'
      : confidential
      ? 'restricted'
      : 'standard';

  return {
    priority: normalizedPriority,
    slaDueAt,
    approvalRequired,
    approvalStatus,
    isConfidential: confidential,
    securityClassification
  };
};

/**
 * Build MongoDB query filter enforcing requester & confidential security access boundaries.
 */
export const buildRequestVisibilityFilter = (user, { mineOnly = false } = {}) => {
  const userId = user?._id;
  if (!userId) return { _id: null };

  if (mineOnly || (!isITTeamMember(user) && !isITApprover(user))) {
    return { requestedByUserId: userId };
  }

  if (canViewConfidentialIT(user)) {
    return {};
  }

  return {
    $or: [
      { isConfidential: false },
      { requestedByUserId: userId },
      { assignedToUserId: userId }
    ]
  };
};

/**
 * Check whether an authenticated user may view a specific ITServiceRequest document.
 */
export const canUserAccessRequest = (user, request) => {
  if (!user || !request) return false;
  const userId = String(user._id);
  const requesterId = String(request.requestedByUserId?._id || request.requestedByUserId || '');
  const assigneeId = String(request.assignedToUserId?._id || request.assignedToUserId || '');

  if (requesterId === userId || assigneeId === userId) return true;
  if (request.isConfidential) return canViewConfidentialIT(user);
  return isITTeamMember(user) || isITApprover(user);
};

/**
 * Strip internal IT comments when returning a ticket to a non-IT requester.
 */
export const sanitizeRequestForUser = (requestDoc, user) => {
  const obj = typeof requestDoc?.toObject === 'function' ? requestDoc.toObject() : { ...requestDoc };
  if (!isITTeamMember(user) && Array.isArray(obj.comments)) {
    obj.comments = obj.comments.filter((c) => !c.isInternal);
  }
  return obj;
};

/**
 * Validate state machine transition and required accompanying fields.
 */
export const assertValidStatusTransition = (
  request,
  nextStatus,
  { user, waitingReason = null, resolution = '' } = {}
) => {
  const current = request.status;
  const allowedNext = IT_ALLOWED_TRANSITIONS[current] || [];

  if (!allowedNext.includes(nextStatus)) {
    const err = new Error(`Invalid status transition from '${current}' to '${nextStatus}'`);
    err.statusCode = 400;
    throw err;
  }

  if (
    request.approvalRequired &&
    request.approvalStatus === 'pending' &&
    ['assigned', 'in_progress', 'completed'].includes(nextStatus)
  ) {
    const err = new Error('Request requires approval before execution');
    err.statusCode = 400;
    throw err;
  }

  if (request.approvalStatus === 'rejected' && nextStatus !== 'cancelled') {
    const err = new Error('Rejected requests cannot be moved into execution');
    err.statusCode = 400;
    throw err;
  }

  if (nextStatus === 'waiting') {
    if (!waitingReason || !IT_WAITING_REASON_ENUM.includes(waitingReason)) {
      const err = new Error(
        `Valid waitingReason (${IT_WAITING_REASON_ENUM.join(', ')}) is required when status is waiting`
      );
      err.statusCode = 400;
      throw err;
    }
  }

  if (nextStatus === 'completed') {
    const finalResolution = String(resolution || request.resolution || '').trim();
    if (!finalResolution) {
      const err = new Error('Resolution summary is required when completing a request');
      err.statusCode = 400;
      throw err;
    }
  }

  if (nextStatus === 'verified' || (['completed', 'verified'].includes(current) && nextStatus === 'in_progress')) {
    const isRequester =
      String(request.requestedByUserId?._id || request.requestedByUserId) === String(user?._id);
    if (!isRequester && !isITManagerOrExec(user)) {
      const err = new Error('Only the requester or IT Manager can verify or reopen a completed request');
      err.statusCode = 403;
      throw err;
    }
  }

  if (nextStatus === 'cancelled') {
    const isRequester =
      String(request.requestedByUserId?._id || request.requestedByUserId) === String(user?._id);
    if (!isRequester && !isITManagerOrExec(user)) {
      const err = new Error('Only the requester or IT Manager can cancel this request');
      err.statusCode = 403;
      throw err;
    }
  }
};

/**
 * Synchronize linked ITAsset state when a hardware/lifecycle request completes.
 */
export const syncAssetFromCompletedRequest = async (request, actorUserId) => {
  if (!request?.assetId) return null;

  const asset = await ITAsset.findById(request.assetId);
  if (!asset) return null;

  const now = new Date();
  let updated = false;

  if (
    ['assignment', 'transfer'].includes(request.subcategory) &&
    request.targetEmployeeId
  ) {
    const targetEmp = await Employee.findById(request.targetEmployeeId)
      .select('department')
      .lean();

    const prevEmployee = asset.assignedToEmployeeId || null;
    const prevDept = asset.assignedDepartment || '';
    const nextDept = targetEmp?.department || request.department || prevDept;

    asset.assignmentHistory.push({
      action: prevEmployee ? 'transferred' : 'assigned',
      fromEmployeeId: prevEmployee,
      toEmployeeId: request.targetEmployeeId,
      fromDepartment: prevDept,
      toDepartment: nextDept,
      conditionAtHandover: IT_ASSET_CONDITION_ENUM.includes(asset.condition)
        ? asset.condition
        : 'good',
      relatedRequestId: request._id,
      performedBy: actorUserId,
      notes: `Auto-updated from ${request.requestNo}`,
      actionDate: now
    });

    asset.assignedToEmployeeId = request.targetEmployeeId;
    asset.assignedDepartment = nextDept;
    asset.assignedAt = now;
    asset.status = 'in_use';
    updated = true;
  } else if (request.subcategory === 'return_device') {
    asset.assignmentHistory.push({
      action: 'returned',
      fromEmployeeId: asset.assignedToEmployeeId || null,
      toEmployeeId: null,
      fromDepartment: asset.assignedDepartment || '',
      toDepartment: 'IT Inventory',
      conditionAtHandover: asset.condition || 'good',
      relatedRequestId: request._id,
      performedBy: actorUserId,
      notes: `Returned via ${request.requestNo}`,
      actionDate: now
    });

    asset.assignedToEmployeeId = null;
    asset.assignedDepartment = '';
    asset.assignedAt = null;
    asset.status = 'returned';
    updated = true;
  } else if (request.subcategory === 'disposal' && request.approvalStatus === 'approved') {
    asset.assignmentHistory.push({
      action: 'disposed',
      fromEmployeeId: asset.assignedToEmployeeId || null,
      toEmployeeId: null,
      fromDepartment: asset.assignedDepartment || '',
      toDepartment: '',
      conditionAtHandover: 'obsolete',
      relatedRequestId: request._id,
      performedBy: actorUserId,
      notes: `Disposed via ${request.requestNo}`,
      actionDate: now
    });

    asset.assignedToEmployeeId = null;
    asset.assignedDepartment = '';
    asset.status = 'disposed';
    asset.condition = 'obsolete';
    asset.disposal = {
      isDisposed: true,
      disposedDate: now,
      method: 'scrapped',
      reason: request.resolution || request.description,
      approvedBy: request.approvedBy || actorUserId,
      requestId: request._id
    };
    updated = true;
  } else if (
    ['maintenance', 'warranty', 'regular_checkup'].includes(request.subcategory) &&
    asset.status === 'maintenance'
  ) {
    asset.status = asset.assignedToEmployeeId ? 'in_use' : 'in_stock';
    updated = true;
  }

  if (updated) {
    asset.updatedBy = actorUserId;
    await asset.save();
  }

  return asset;
};

/**
 * Extract client IP cleanly from Express request headers.
 */
export const getRequestIp = (req) => {
  if (!req) return '';
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || '';
};

/**
 * Persist an immutable ITAuditLog entry.
 */
export const recordITAuditLog = async ({
  entityType,
  entityId,
  entityCode = '',
  action,
  actorId,
  isSecuritySensitive = false,
  previousValues = null,
  newValues = null,
  req = null,
  summary = ''
}) => {
  try {
    return await ITAuditLog.create({
      entityType,
      entityId,
      entityCode,
      action,
      actorId,
      isSecuritySensitive: Boolean(isSecuritySensitive),
      previousValues,
      newValues,
      ipAddress: getRequestIp(req),
      summary
    });
  } catch (err) {
    console.error('[IT Audit Log] Failed to record audit entry:', err.message);
    return null;
  }
};
