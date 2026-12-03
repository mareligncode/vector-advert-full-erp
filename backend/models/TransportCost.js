import mongoose from 'mongoose';

const transportCostSchema = new mongoose.Schema(
  {
    date: {
      type: Date,
      required: true,
      default: Date.now
    },
    item: {
      type: String,
      required: [true, 'Item name is required'],
      trim: true
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: 0
    },
    location: {
      type: String,
      required: [true, 'Location is required'],
      trim: true
    },
    paymentAmount: {
      type: Number,
      required: [true, 'Payment amount is required'],
      min: 0
    },
    description: {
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

transportCostSchema.index({ date: -1 });

export default mongoose.models.TransportCost ||
  mongoose.model('TransportCost', transportCostSchema);
