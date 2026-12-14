import mongoose from 'mongoose';
import {
  chatMessageSchema,
  marketingApprovalHistorySchema,
  MARKETING_PRIORITY_ENUM,
  MARKETING_PERIOD_ENUM,
  MARKETING_CHANNEL_ENUM
} from './marketing/sharedSubschemas.js';

const REQUEST_STATUS_ENUM = [
  'requested',
  'pending',
  'approved',
  'rejected',
  'returned_for_revision'
];

const marketingActivityApprovalRequestSchema = new mongoose.Schema(
  {
    approvalRequestNumber: { type: String, trim: true, unique: true, sparse: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' },
    createdDate: { type: Date, default: Date.now },
    planID: { type: mongoose.Schema.Types.ObjectId, ref: 'MarketingPlan' },
    activityID: { type: mongoose.Schema.Types.ObjectId, ref: 'MarketingActivity' },
    planType: {
      type: String,
      enum: MARKETING_PERIOD_ENUM
    },
    channelType: {
      type: String,
      enum: MARKETING_CHANNEL_ENUM
    },
    isOutOfPlan: { type: Boolean, default: false },
    activityNumber: { type: String, trim: true },
    taskDetail: { type: String, trim: true },
    priority: {
      type: String,
      enum: MARKETING_PRIORITY_ENUM,
      default: 'medium'
    },
    remark: { type: String, trim: true },
    evidenceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Evidence', default: null },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' },
    requestedAt: { type: Date, default: Date.now },
    reviewedAt: { type: Date },
    approvalStatus: {
      type: String,
      enum: REQUEST_STATUS_ENUM,
      default: 'requested'
    },
    approvalHistory: { type: [marketingApprovalHistorySchema], default: [] },
    comments: { type: [chatMessageSchema], default: [] },
    status: {
      type: String,
      enum: REQUEST_STATUS_ENUM,
      default: 'requested'
    }
  },
  { timestamps: true }
);

marketingActivityApprovalRequestSchema.index({ approvalStatus: 1, createdAt: -1 });
marketingActivityApprovalRequestSchema.index({ activityID: 1 });

export default mongoose.model(
  'MarketingActivityApprovalRequest',
  marketingActivityApprovalRequestSchema
);
