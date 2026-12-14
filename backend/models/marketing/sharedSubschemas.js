import mongoose from 'mongoose';

export const MARKETING_PRIORITY_ENUM = ['urgent', 'critical', 'high', 'medium', 'low'];
export const MARKETING_PERIOD_ENUM = ['daily', 'weekly', 'monthly', 'quarterly', 'yearly', 'custom'];
export const MARKETING_CHANNEL_ENUM = ['physical', 'digital'];
export const MARKETING_APPROVAL_STATUS_ENUM = [
  'not_requested',
  'requested',
  'pending',
  'approved',
  'rejected',
  'returned_for_revision'
];
export const MARKETING_APPROVAL_ACTION_ENUM = [
  'requested',
  'approved',
  'rejected',
  'returned_for_revision',
  'resubmitted'
];
export const ATTACHMENT_FILE_TYPE_ENUM = [
  'png',
  'jpg',
  'jpeg',
  'webp',
  'gif',
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'other'
];

export const attachmentSchema = new mongoose.Schema(
  {
    fileName: { type: String, trim: true, required: true },
    fileURL: { type: String, trim: true, required: true },
    fileType: {
      type: String,
      enum: ATTACHMENT_FILE_TYPE_ENUM,
      default: 'other'
    },
    fileSize: { type: Number, min: 0 },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' },
    uploadedAt: { type: Date, default: Date.now }
  },
  { _id: true }
);

export const chatMessageSchema = new mongoose.Schema(
  {
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' },
    message: { type: String, trim: true, required: true },
    attachments: { type: [attachmentSchema], default: [] },
    sentAt: { type: Date, default: Date.now },
    isEdited: { type: Boolean, default: false },
    editedAt: { type: Date }
  },
  { _id: true }
);

export const marketingApprovalHistorySchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: MARKETING_APPROVAL_ACTION_ENUM,
      required: true
    },
    actionBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' },
    comment: { type: String, trim: true },
    attachments: { type: [attachmentSchema], default: [] },
    date: { type: Date, default: Date.now }
  },
  { _id: true }
);
