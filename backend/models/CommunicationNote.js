import mongoose from 'mongoose';
import { ALL_ROLES } from '../constants/roles.js';

const checklistItemSubSchema = new mongoose.Schema(
  {
    text: {
      type: String,
      required: [true, 'Checklist item text is required'],
      trim: true,
      maxlength: [300, 'Checklist item cannot exceed 300 characters']
    },
    checked: {
      type: Boolean,
      default: false
    }
  },
  { _id: true }
);

const attachmentSubSchema = new mongoose.Schema(
  {
    fileName: { type: String, trim: true },
    originalName: { type: String, trim: true },
    fileUrl: { type: String, required: true, trim: true },
    fileType: { type: String, trim: true },
    fileSize: { type: Number, min: 0 }
  },
  { _id: true }
);

const acknowledgmentSubSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    acknowledgedAt: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
);

const communicationNoteSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Note title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters']
    },
    content: {
      type: String,
      trim: true,
      default: ''
    },
    checklist: [checklistItemSubSchema],
    kind: {
      type: String,
      enum: ['personal', 'shared', 'announcement'],
      default: 'personal',
      index: true
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    targetScope: {
      type: String,
      enum: ['self', 'users', 'roles', 'department', 'all'],
      default: 'self'
    },
    sharedWithUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      }
    ],
    targetRoles: [
      {
        type: String,
        enum: ALL_ROLES
      }
    ],
    targetDepartment: {
      type: String,
      trim: true,
      default: ''
    },
    pinned: {
      type: Boolean,
      default: false
    },
    acknowledgedBy: [acknowledgmentSubSchema],
    tags: [
      {
        type: String,
        trim: true,
        lowercase: true
      }
    ],
    linkedEntity: {
      entityType: { type: String, trim: true },
      entityId: { type: mongoose.Schema.Types.ObjectId },
      label: { type: String, trim: true },
      targetPath: { type: String, trim: true }
    },
    attachments: [attachmentSubSchema],
    isArchived: {
      type: Boolean,
      default: false,
      index: true
    }
  },
  {
    timestamps: true
  }
);

communicationNoteSchema.pre('validate', function () {
  const hasContent = Boolean(this.content && this.content.trim().length > 0);
  const hasChecklist = Array.isArray(this.checklist) && this.checklist.length > 0;
  if (!hasContent && !hasChecklist) {
    this.invalidate('content', 'Note content or at least one checklist item is required');
  }
});

communicationNoteSchema.index({ author: 1, kind: 1, createdAt: -1 });
communicationNoteSchema.index({ kind: 1, pinned: -1, createdAt: -1 });
communicationNoteSchema.index({ sharedWithUsers: 1, createdAt: -1 });

const CommunicationNote =
  mongoose.models.CommunicationNote ||
  mongoose.model('CommunicationNote', communicationNoteSchema);

export default CommunicationNote;
