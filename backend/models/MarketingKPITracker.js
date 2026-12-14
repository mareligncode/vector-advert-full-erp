import mongoose from 'mongoose';
import { MARKETING_PERIOD_ENUM } from './marketing/sharedSubschemas.js';

const marketingKPITrackerSchema = new mongoose.Schema(
  {
    trackerNumber: { type: String, trim: true, unique: true, sparse: true },
    planID: { type: mongoose.Schema.Types.ObjectId, ref: 'MarketingPlan' },
    planType: {
      type: String,
      enum: MARKETING_PERIOD_ENUM
    },
    customDate: { type: Date },
    recordedDate: { type: Date, default: Date.now },
    mainTask: { type: String, trim: true },
    plannedValue: { type: Number, default: 0 },
    actualValue: { type: Number, default: 0 },
    varianceValue: { type: Number, default: 0 },
    analysisNotes: { type: String, trim: true },
    activityStatus: {
      type: String,
      enum: ['poor', 'fair', 'good', 'very_good', 'excellent']
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' }
  },
  { timestamps: true }
);

marketingKPITrackerSchema.pre('save', function () {
  if (
    this.varianceValue === undefined ||
    this.isModified('plannedValue') ||
    this.isModified('actualValue')
  ) {
    const planned = Number(this.plannedValue || 0);
    const actual = Number(this.actualValue || 0);
    this.varianceValue = actual - planned;
  }
});

marketingKPITrackerSchema.index({ planID: 1, recordedDate: -1 });

export default mongoose.model('MarketingKPITracker', marketingKPITrackerSchema);
