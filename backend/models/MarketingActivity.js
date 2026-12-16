import mongoose from 'mongoose';
import {
  chatMessageSchema,
  MARKETING_PRIORITY_ENUM,
  MARKETING_PERIOD_ENUM,
  MARKETING_CHANNEL_ENUM
} from './marketing/sharedSubschemas.js';

const marketingActivitySchema = new mongoose.Schema(
  {
    activityNumber: { type: String, trim: true, unique: true, sparse: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' },
    createdDate: { type: Date, default: Date.now },
    planID: { type: mongoose.Schema.Types.ObjectId, ref: 'MarketingPlan' },
    planKpiId: { type: mongoose.Schema.Types.ObjectId, default: null },
    planType: {
      type: String,
      enum: MARKETING_PERIOD_ENUM
    },
    isOutOfPlan: { type: Boolean, default: false },
    channelType: {
      type: String,
      enum: MARKETING_CHANNEL_ENUM
    },
    mainActivityNumber: { type: Number },
    mainTaskReference: { type: String, trim: true },
    taskDetail: { type: String, trim: true },
    evidenceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Evidence', default: null },
    priority: {
      type: String,
      enum: MARKETING_PRIORITY_ENUM,
      default: 'medium'
    },
    assignedTo: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Employee' }],
    startDate: { type: Date },
    endDate: { type: Date },
    comments: { type: [chatMessageSchema], default: [] },
    status: {
      type: String,
      enum: ['pending', 'started', 'processing', 'in_progress', 'completed', 'cancelled'],
      default: 'pending'
    }
  },
  { timestamps: true }
);

marketingActivitySchema.index({ planID: 1, status: 1, channelType: 1 });
marketingActivitySchema.index({ createdAt: -1 });

export default mongoose.model('MarketingActivity', marketingActivitySchema);
