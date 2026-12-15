import mongoose from 'mongoose';
import Employee from '../models/Employee.js';
import Evidence from '../models/Evidence.js';
import { ROLES } from '../constants/roles.js';
import { MARKETING_APPROVAL_ACTION_ENUM } from '../models/marketing/sharedSubschemas.js';

const LEAD_ROLE_SET = new Set([ROLES.SUPER_ADMIN, ROLES.CEO, ROLES.COO, ROLES.MARKETING_HEAD]);

export const isMarketingLeadUser = (user) =>
  Array.isArray(user?.roles) && user.roles.some((r) => LEAD_ROLE_SET.has(r));

export const isDocOwnedByEmployee = (doc, employeeId, fields = ['createdBy', 'requestedBy']) => {
  if (!doc || !employeeId) return false;
  const target = String(employeeId);
  return fields.some((f) => {
    const val = doc[f];
    if (!val) return false;
    if (Array.isArray(val)) return val.some((item) => String(item?._id || item) === target);
    return String(val?._id || val) === target;
  });
};

export const buildStaffOwnFilter = (employeeId, fields = ['createdBy', 'requestedBy']) => {
  if (!employeeId) return { _id: null };
  if (fields.length === 1) return { [fields[0]]: employeeId };
  return { $or: fields.map((f) => ({ [f]: employeeId })) };
};

export const assertStaffOwnership = async (doc, req, res, fields = ['createdBy', 'requestedBy']) => {
  if (isMarketingLeadUser(req.user)) return true;
  const empId = await resolveEmployeeId(req.user);
  if (!isDocOwnedByEmployee(doc, empId, fields)) {
    res.status(403).json({
      success: false,
      message: 'Forbidden: you can only access your own records'
    });
    return false;
  }
  return true;
};

export const resolveEmployeeId = async (user) => {
  if (!user?._id) return null;
  const emp = await Employee.findOne({ user: user._id }).select('_id').lean();
  return emp?._id || null;
};

export const generateMarketingNumber = async (Model, fieldName, prefix) => {
  const year = new Date().getFullYear();
  const fullPrefix = `${prefix}-${year}-`;
  const latest = await Model.findOne({
    [fieldName]: { $regex: `^${fullPrefix}` }
  })
    .sort({ [fieldName]: -1 })
    .select(fieldName)
    .lean();

  let nextSeq = 1;
  if (latest && latest[fieldName]) {
    const parts = String(latest[fieldName]).split('-');
    const lastNum = parseInt(parts[parts.length - 1], 10);
    if (!Number.isNaN(lastNum)) {
      nextSeq = lastNum + 1;
    }
  }
  return `${fullPrefix}${String(nextSeq).padStart(4, '0')}`;
};

export const parsePagination = (query = {}) => {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 100);
  const skip = (page - 1) * limit;
  return { page, limit, skip };
};

export const buildSearchFilter = (search, fields = []) => {
  if (!search || !String(search).trim() || fields.length === 0) return null;
  const regex = new RegExp(String(search).trim(), 'i');
  return { $or: fields.map((f) => ({ [f]: regex })) };
};

export const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

export const handleMarketingError = (res, err, fallback = 'Marketing operation failed') => {
  if (err?.name === 'ValidationError' || err?.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: err.message
    });
  }
  if (err?.code === 11000) {
    return res.status(409).json({
      success: false,
      message: 'Duplicate document number or code'
    });
  }
  console.error(fallback, err);
  return res.status(500).json({
    success: false,
    message: err?.message || fallback
  });
};

const getNestedArray = (doc, path) => {
  return path.split('.').reduce((acc, key) => (acc ? acc[key] : undefined), doc);
};

export const addChatCommentToDoc = async ({ doc, commentsPath = 'comments', req, res }) => {
  const { message, attachments } = req.body || {};
  if (!message || !String(message).trim()) {
    return res.status(400).json({
      success: false,
      message: 'Comment message is required'
    });
  }

  const senderId = await resolveEmployeeId(req.user);
  const arr = getNestedArray(doc, commentsPath);
  if (!Array.isArray(arr)) {
    return res.status(400).json({
      success: false,
      message: 'Comments container not found on document'
    });
  }

  arr.push({
    sender: senderId,
    message: String(message).trim(),
    attachments: Array.isArray(attachments) ? attachments : [],
    sentAt: new Date(),
    isEdited: false
  });

  await doc.save();
  return res.status(201).json({
    success: true,
    data: arr[arr.length - 1],
    comments: arr
  });
};

export const editChatCommentOnDoc = async ({
  doc,
  commentsPath = 'comments',
  commentId,
  req,
  res
}) => {
  const { message, attachments } = req.body || {};
  if (!message || !String(message).trim()) {
    return res.status(400).json({
      success: false,
      message: 'Updated comment message is required'
    });
  }

  const arr = getNestedArray(doc, commentsPath);
  const target = Array.isArray(arr) ? arr.id(commentId) : null;
  if (!target) {
    return res.status(404).json({
      success: false,
      message: 'Comment not found'
    });
  }

  target.message = String(message).trim();
  if (Array.isArray(attachments)) {
    target.attachments = attachments;
  }
  target.isEdited = true;
  target.editedAt = new Date();

  await doc.save();
  return res.json({
    success: true,
    data: target
  });
};

const ACTION_TO_APPROVAL_STATUS = {
  requested: 'requested',
  resubmitted: 'pending',
  approved: 'approved',
  rejected: 'rejected',
  returned_for_revision: 'returned_for_revision'
};

export const applyApprovalAction = ({
  doc,
  action,
  comment,
  attachments,
  actorEmployeeId,
  hasHistory = true,
  isPlan = false
}) => {
  if (!MARKETING_APPROVAL_ACTION_ENUM.includes(action)) {
    return {
      error: `Invalid approval action '${action}'. Allowed: ${MARKETING_APPROVAL_ACTION_ENUM.join(', ')}`
    };
  }

  const nextApprovalStatus = ACTION_TO_APPROVAL_STATUS[action];
  const now = new Date();
  doc.approvalStatus = nextApprovalStatus;

  if (isPlan) {
    if (!doc.planApproval) doc.planApproval = {};
    if (action === 'requested' || action === 'resubmitted') {
      doc.planApproval.requestedBy = doc.planApproval.requestedBy || actorEmployeeId;
      doc.planApproval.requestedAt = now;
      if (doc.status === 'draft') doc.status = 'pending';
    } else if (action === 'approved') {
      doc.planApproval.approvedBy = actorEmployeeId;
      doc.planApproval.approvedAt = now;
      if (doc.status === 'draft' || doc.status === 'pending') doc.status = 'started';
    }
    if (!Array.isArray(doc.planApproval.approvalHistory)) {
      doc.planApproval.approvalHistory = [];
    }
    doc.planApproval.approvalHistory.push({
      action,
      actionBy: actorEmployeeId,
      comment,
      attachments: Array.isArray(attachments) ? attachments : [],
      date: now
    });
  } else {
    if (action === 'requested' || action === 'resubmitted') {
      doc.requestedBy = doc.requestedBy || actorEmployeeId;
      if ('requestedAt' in doc) doc.requestedAt = now;
    } else {
      doc.reviewedBy = actorEmployeeId;
      if ('reviewedAt' in doc) doc.reviewedAt = now;
    }

    if (hasHistory) {
      if (!Array.isArray(doc.approvalHistory)) doc.approvalHistory = [];
      doc.approvalHistory.push({
        action,
        actionBy: actorEmployeeId,
        comment,
        attachments: Array.isArray(attachments) ? attachments : [],
        date: now
      });
    }
  }

  return { error: null };
};

export const syncMarketingEvidence = async ({ entityType, doc, body = {}, user }) => {
  if (!doc?._id) return doc;

  if (body.evidenceId && isValidObjectId(body.evidenceId) && !doc.evidenceId) {
    doc.evidenceId = body.evidenceId;
    await doc.save();
  }

  const rawAttachments = Array.isArray(body.attachments) ? body.attachments : [];
  const rawNotes = [];
  if (typeof body.note === 'string' && body.note.trim()) {
    rawNotes.push(body.note.trim());
  }
  if (Array.isArray(body.notes)) {
    body.notes.forEach((n) => {
      const content = typeof n === 'string' ? n : n?.content;
      if (content && String(content).trim()) rawNotes.push(String(content).trim());
    });
  }

  if (rawAttachments.length === 0 && rawNotes.length === 0) {
    return doc;
  }

  const mappedAttachments = rawAttachments
    .filter((a) => a && (a.fileUrl || a.fileURL))
    .map((a) => ({
      title: a.title || a.fileName || 'Attachment',
      description: a.description || undefined,
      fileUrl: a.fileUrl || a.fileURL,
      fileName: a.fileName || a.title || 'file',
      mimeType: a.mimeType || a.fileType || undefined,
      fileSize: a.fileSize || undefined,
      uploadedBy: user?._id || null
    }));

  const mappedNotes = rawNotes.map((content) => ({
    content,
    author: user?._id
  })).filter((n) => n.author);

  const updateOps = {
    $setOnInsert: {
      entityType,
      entityId: doc._id,
      entityOwner: user?._id || null
    }
  };
  const pushOps = {};
  if (mappedAttachments.length > 0) {
    pushOps.attachments = { $each: mappedAttachments };
  }
  if (mappedNotes.length > 0) {
    pushOps.notes = { $each: mappedNotes };
  }
  if (Object.keys(pushOps).length > 0) {
    updateOps.$push = pushOps;
  }

  const evidence = await Evidence.findOneAndUpdate(
    { entityType, entityId: doc._id },
    updateOps,
    { upsert: true, new: true }
  );

  if (!doc.evidenceId || String(doc.evidenceId) !== String(evidence._id)) {
    doc.evidenceId = evidence._id;
    await doc.save();
  }

  return doc;
};
