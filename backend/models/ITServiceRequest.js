import mongoose from 'mongoose';
import {
  IT_CATEGORY_ENUM,
  IT_SUBCATEGORY_ENUM,
  IT_PRIORITY_ENUM,
  IT_REQUEST_STATUS_ENUM,
  IT_APPROVAL_STATUS_ENUM,
  IT_WAITING_REASON_ENUM,
  IT_SECURITY_CLASSIFICATION_ENUM,
  isValidITCategorySubcategory
} from '../constants/itEnums.js';
import { itAttachmentSubSchema } from './itSubSchemas.js';

const itCommentSubSchema = new mongoose.Schema(
  {
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    body: {
      type: String,
      required: [true, 'Comment body is required'],
      trim: true
    },
    isInternal: {
      type: Boolean,
      default: false
    },
    attachments: [itAttachmentSubSchema]
  },
  {
    _id: true,
    timestamps: true
  }
);

const itStatusHistorySubSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      required: true,
      trim: true
    },
    fromStatus: {
      type: String,
      default: null
    },
    toStatus: {
      type: String,
      default: null
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    note: {
      type: String,
      trim: true,
      default: ''
    },
    timestamp: {
      type: Date,
      default: Date.now
    }
  },
  { _id: true }
);

const itServiceRequestSchema = new mongoose.Schema(
  {
    requestNo: {
      type: String,
      required: [true, 'Request number is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true
    },
    requestDate: {
      type: Date,
      default: Date.now,
      index: true
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: IT_CATEGORY_ENUM,
      index: true
    },
    subcategory: {
      type: String,
      required: [true, 'Subcategory is required'],
      enum: IT_SUBCATEGORY_ENUM,
      index: true,
      validate: {
        validator: function (val) {
          const cat =
            typeof this.get === 'function' ? this.get('category') : this.category;
          if (!cat) return true;
          return isValidITCategorySubcategory(cat, val);
        },
        message: 'Subcategory does not belong to the selected category'
      }
    },
    title: {
      type: String,
      required: [true, 'Request title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters']
    },
    description: {
      type: String,
      required: [true, 'Request description is required'],
      trim: true
    },
    priority: {
      type: String,
      enum: IT_PRIORITY_ENUM,
      default: 'medium',
      index: true
    },
    slaDueAt: {
      type: Date,
      default: null,
      index: true
    },
    isSlaBreached: {
      type: Boolean,
      default: false
    },

    // Requester & Organization
    requestedByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Requester user is required'],
      index: true
    },
    requestedByEmployeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      default: null,
      index: true
    },
    department: {
      type: String,
      required: [true, 'Department is required'],
      trim: true,
      index: true
    },
    branch: {
      type: String,
      trim: true,
      default: ''
    },

    // Confidentiality & Security Scoping
    isConfidential: {
      type: Boolean,
      default: false,
      index: true
    },
    securityClassification: {
      type: String,
      enum: IT_SECURITY_CLASSIFICATION_ENUM,
      default: 'standard'
    },

    // Asset & Cross-Module Links
    assetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ITAsset',
      default: null,
      index: true
    },
    targetEmployeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      default: null
    },
    linkedStaffRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StaffRequest',
      default: null
    },
    linkedPurchaseRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PurchaseRequest',
      default: null
    },

    // Attachments & Notes
    attachments: [itAttachmentSubSchema],
    notes: {
      type: String,
      trim: true,
      default: ''
    },

    // Workflow & Approval State
    status: {
      type: String,
      enum: IT_REQUEST_STATUS_ENUM,
      default: 'submitted',
      index: true
    },
    waitingReason: {
      type: String,
      enum: [...IT_WAITING_REASON_ENUM, null],
      default: null
    },
    approvalRequired: {
      type: Boolean,
      default: false
    },
    approvalStatus: {
      type: String,
      enum: IT_APPROVAL_STATUS_ENUM,
      default: 'not_required',
      index: true
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    approvedAt: {
      type: Date,
      default: null
    },
    approvalComment: {
      type: String,
      trim: true,
      default: ''
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: ''
    },

    // Assignment & Resolution
    assignedToUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true
    },
    assignedToEmployeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      default: null
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    assignedAt: {
      type: Date,
      default: null
    },
    comments: [itCommentSubSchema],
    resolution: {
      type: String,
      trim: true,
      default: ''
    },
    rootCause: {
      type: String,
      trim: true,
      default: ''
    },
    completedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    completedDate: {
      type: Date,
      default: null
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    verifiedDate: {
      type: Date,
      default: null
    },
    verificationFeedback: {
      type: String,
      trim: true,
      default: ''
    },
    closedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    closedDate: {
      type: Date,
      default: null
    },

    // Audit Trail
    statusHistory: [itStatusHistorySubSchema],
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

itServiceRequestSchema.index({ status: 1, priority: 1, requestDate: -1 });
itServiceRequestSchema.index({ category: 1, subcategory: 1, status: 1 });
itServiceRequestSchema.index({ requestedByUserId: 1, createdAt: -1 });
itServiceRequestSchema.index({ assignedToUserId: 1, status: 1 });
itServiceRequestSchema.index({ approvalStatus: 1, status: 1 });
itServiceRequestSchema.index({ isConfidential: 1, status: 1 });
itServiceRequestSchema.index({ requestNo: 'text', title: 'text', description: 'text' });

const ITServiceRequest =
  mongoose.models.ITServiceRequest ||
  mongoose.model('ITServiceRequest', itServiceRequestSchema);

export default ITServiceRequest;
