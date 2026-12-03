import mongoose from 'mongoose';

const purchaserCreditEntrySchema = new mongoose.Schema(
  {
    date: {
      type: Date,
      required: true,
      default: Date.now
    },
    creditorName: {
      type: String,
      required: [true, 'Creditor name is required'],
      trim: true
    },
    creditorContact: {
      type: String,
      trim: true,
      default: ''
    },
    productName: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: 0
    },
    unitPrice: {
      type: Number,
      required: [true, 'Unit price is required'],
      min: 0
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0
    },
    transactionType: {
      type: String,
      enum: ['credit_given', 'buy_product', 'credit_received'],
      default: 'credit_given'
    },
    status: {
      type: String,
      enum: ['unpaid', 'partial', 'paid'],
      default: 'unpaid',
      index: true
    },
    paidAmount: {
      type: Number,
      default: 0,
      min: 0
    },
    dueDate: {
      type: Date
    },
    notes: {
      type: String,
      trim: true,
      default: ''
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  {
    timestamps: true
  }
);

purchaserCreditEntrySchema.index({ date: -1 });
purchaserCreditEntrySchema.index({ creditorName: 1 });

export default mongoose.models.PurchaserCreditEntry ||
  mongoose.model('PurchaserCreditEntry', purchaserCreditEntrySchema);
