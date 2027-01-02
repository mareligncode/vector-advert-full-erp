import mongoose from 'mongoose';
import { ALL_ROLES } from '../constants/roles.js';

const roleDeadlineSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      required: true,
      enum: ALL_ROLES
    },
    deadline: {
      type: Date,
      required: true
    },
    notes: {
      type: String,
      trim: true,
      default: ''
    }
  },
  { _id: true }
);

const meetingSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Meeting title is required'],
      trim: true
    },
    description: {
      type: String,
      trim: true,
      default: ''
    },
    meetingDate: {
      type: Date,
      required: [true, 'Meeting date and time is required']
    },
    submissionDeadline: {
      type: Date,
      required: [true, 'Submission deadline is required']
    },
    requiredRoles: {
      type: [String],
      enum: ALL_ROLES,
      default: []
    },
    location: {
      type: String,
      trim: true,
      default: ''
    },
    agenda: {
      type: String,
      trim: true,
      default: ''
    },
    status: {
      type: String,
      enum: ['scheduled', 'completed', 'cancelled'],
      default: 'scheduled'
    },
    roleDeadlines: {
      type: [roleDeadlineSchema],
      default: []
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  {
    timestamps: true
  }
);

meetingSchema.index({ meetingDate: -1 });
meetingSchema.index({ status: 1 });

const Meeting = mongoose.model('Meeting', meetingSchema);
export default Meeting;
