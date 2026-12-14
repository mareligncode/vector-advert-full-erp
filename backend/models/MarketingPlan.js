import mongoose from 'mongoose';
import {
  attachmentSchema,
  chatMessageSchema,
  marketingApprovalHistorySchema,
  MARKETING_PRIORITY_ENUM,
  MARKETING_PERIOD_ENUM,
  MARKETING_CHANNEL_ENUM,
  MARKETING_APPROVAL_STATUS_ENUM
} from './marketing/sharedSubschemas.js';

const subtaskSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, required: true },
    description: { type: String, trim: true },
    attachments: { type: [attachmentSchema], default: [] },
    status: {
      type: String,
      enum: ['pending', 'started', 'in_progress', 'completed'],
      default: 'pending'
    },
    startDate: { type: Date },
    endDate: { type: Date }
  },
  { _id: true }
);

const mainTaskSchema = new mongoose.Schema(
  {
    taskNumber: { type: Number },
    title: { type: String, trim: true, required: true },
    description: { type: String, trim: true },
    attachments: { type: [attachmentSchema], default: [] },
    subtasks: { type: [subtaskSchema], default: [] }
  },
  { _id: true }
);

const goalSchema = new mongoose.Schema(
  {
    goalNumber: { type: Number },
    title: { type: String, trim: true, required: true },
    description: { type: String, trim: true },
    mainTasks: { type: [mainTaskSchema], default: [] }
  },
  { _id: true }
);

const kpiItemSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, required: true },
    measurementUnit: { type: String, trim: true },
    performanceRating: { type: Number, min: 0, max: 5 },
    targetNumber: { type: Number, default: 0 },
    actualNumber: { type: Number, default: 0 },
    planAchieved: { type: Number, default: 0 },
    revenueGenerated: { type: Number, default: 0 }
  },
  { _id: true }
);

const marketingPlanSchema = new mongoose.Schema(
  {
    planNumber: { type: String, trim: true, unique: true, sparse: true },
    planID: { type: String, trim: true },
    planType: {
      type: String,
      enum: MARKETING_CHANNEL_ENUM,
      required: true
    },
    periodType: {
      type: String,
      enum: MARKETING_PERIOD_ENUM,
      required: true
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' },
    createdDate: { type: Date, default: Date.now },
    startDate: { type: Date },
    endDate: { type: Date },
    goal: { type: [goalSchema], default: [] },
    budget: { type: Number, default: 0, min: 0 },
    priority: {
      type: String,
      enum: MARKETING_PRIORITY_ENUM,
      default: 'medium'
    },
    kpi: { type: [kpiItemSchema], default: [] },
    remark: { type: String, trim: true },
    evidenceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Evidence', default: null },
    approvalStatus: {
      type: String,
      enum: MARKETING_APPROVAL_STATUS_ENUM,
      default: 'not_requested'
    },
    planApproval: {
      requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' },
      requestedAt: { type: Date },
      approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' },
      approvedAt: { type: Date },
      approvalHistory: { type: [marketingApprovalHistorySchema], default: [] },
      comments: { type: [chatMessageSchema], default: [] }
    },
    status: {
      type: String,
      enum: ['draft', 'pending', 'started', 'in_progress', 'completed', 'cancelled'],
      default: 'draft'
    },
    isDeleted: { type: Boolean, default: false }
  },
  { timestamps: true }
);

marketingPlanSchema.index({ planType: 1, periodType: 1, status: 1, isDeleted: 1 });
marketingPlanSchema.index({ approvalStatus: 1, createdAt: -1 });

export default mongoose.model('MarketingPlan', marketingPlanSchema);
