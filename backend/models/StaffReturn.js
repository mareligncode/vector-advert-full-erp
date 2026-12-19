import mongoose from 'mongoose';

const staffReturnItemSchema = new mongoose.Schema(
  {
    stockItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StockItem',
      required: true
    },
    sivItemId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null
    },
    returnedQuantity: {
      type: Number,
      required: true,
      min: 0
    },
    returnedTotalQuantity: {
      type: Number,
      default: 0
    },
    acceptedQuantity: {
      type: Number,
      default: 0
    },
    acceptedTotalQuantity: {
      type: Number,
      default: 0
    },
    rejectedQuantity: {
      type: Number,
      default: 0
    },
    rejectedTotalQuantity: {
      type: Number,
      default: 0
    },
    unit: {
      type: String
    },
    baseUnit: {
      type: String
    },
    multiplierNumerator: {
      type: Number,
      default: 1
    },
    multiplierDenominator: {
      type: Number,
      default: 1
    },
    multiplier: {
      type: Number,
      default: 1
    },
    unitCost: {
      type: Number,
      default: 0
    },
    totalCost: {
      type: Number,
      default: 0
    },
    condition: {
      type: String,
      enum: ['good', 'damaged', 'defective'],
      default: 'good'
    },
    reason: {
      type: String,
      trim: true
    },
    notes: {
      type: String,
      trim: true
    }
  },
  {
    _id: true
  }
);

const staffReturnSchema = new mongoose.Schema(
  {
    returnCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      index: true
    },
    jobOrderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'JobOrder',
      default: null,
      index: true
    },
    jobOrderNumber: {
      type: String,
      trim: true,
      uppercase: true
    },
    productionRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductionRequest',
      default: null,
      index: true
    },
    creativeFabricationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CreativeProductFabrication',
      default: null,
      index: true
    },
    sivId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StoreIssueVoucher',
      default: null,
      index: true
    },
    staffRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StaffRequest',
      default: null
    },
    returnedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    returnedByEmployeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      default: null
    },
    returnedByName: {
      type: String,
      trim: true
    },
    reason: {
      type: String,
      trim: true
    },
    receivedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    warehouseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Warehouse',
      required: true
    },
    returnDate: {
      type: Date,
      default: Date.now
    },
    items: [staffReturnItemSchema],
    totalQuantity: {
      type: Number,
      default: 0
    },
    totalTotalQuantity: {
      type: Number,
      default: 0
    },
    status: {
      type: String,
      enum: ['pending_review', 'accepted', 'partially_accepted', 'rejected'],
      default: 'pending_review'
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    approvedAt: {
      type: Date
    },
    rejectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    rejectedAt: {
      type: Date
    },
    rejectionReason: {
      type: String,
      trim: true
    },
    notes: {
      type: String,
      trim: true
    }
  },
  {
    timestamps: true
  }
);

staffReturnSchema.index({ jobOrderId: 1, status: 1 });
staffReturnSchema.index({ productionRequestId: 1, status: 1 });
staffReturnSchema.index({ sivId: 1, warehouseId: 1 });

export default mongoose.models.StaffReturn || mongoose.model('StaffReturn', staffReturnSchema);
