import mongoose from 'mongoose';
import { ALL_ROLES } from '../constants/roles.js';

const meetingSubmissionSchema = new mongoose.Schema(
  {
    meeting: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Meeting',
      required: true,
      index: true
    },
    role: {
      type: String,
      required: true,
      enum: ALL_ROLES,
      index: true
    },
    title: {
      type: String,
      required: [true, 'Report title is required'],
      trim: true
    },
    summary: {
      type: String,
      trim: true,
      default: ''
    },
    fileUrl: {
      type: String,
      default: null
    },
    fileName: {
      type: String,
      default: null
    },
    fileMimeType: {
      type: String,
      default: null
    },
    fileSize: {
      type: Number,
      default: null
    },
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    submittedByName: {
      type: String,
      trim: true,
      default: ''
    },
    lastEditedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

meetingSubmissionSchema.index({ meeting: 1, role: 1 });

const MeetingSubmission = mongoose.model('MeetingSubmission', meetingSubmissionSchema);
export default MeetingSubmission;
