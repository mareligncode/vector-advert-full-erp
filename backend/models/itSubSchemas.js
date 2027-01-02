import mongoose from 'mongoose';

/**
 * Shared attachment subschema matching /api/upload responses and IT requirements.
 */
export const itAttachmentSubSchema = new mongoose.Schema(
  {
    fileName: {
      type: String,
      trim: true,
      default: ''
    },
    originalName: {
      type: String,
      trim: true,
      default: ''
    },
    fileUrl: {
      type: String,
      required: [true, 'Attachment fileUrl is required'],
      trim: true
    },
    fileType: {
      type: String,
      trim: true,
      default: ''
    },
    fileSize: {
      type: Number,
      min: 0,
      default: 0
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  },
  { _id: true }
);
