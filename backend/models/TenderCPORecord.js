import mongoose from 'mongoose';

const tenderCPORecordSchema = new mongoose.Schema(
  {
    recordNumber: { type: String, trim: true, unique: true, sparse: true },
    tenderID: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tender',
      required: true
    },
    recordDate: { type: Date, default: Date.now },
    submissionDate: { type: Date },
    tenderReferenceNumber: { type: String, trim: true },
    organizationName: { type: String, trim: true },
    organizationAddress: { type: String, trim: true },
    cpoNumber: { type: String, trim: true },
    cpoAmountBirr: { type: Number, default: 0, min: 0 },
    bankName: { type: String, trim: true },
    status: {
      type: String,
      enum: ['collected', 'submitted', 'returned', 'cancelled'],
      default: 'collected'
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' }
  },
  { timestamps: true }
);

tenderCPORecordSchema.index({ tenderID: 1, status: 1 });

export default mongoose.model('TenderCPORecord', tenderCPORecordSchema);
