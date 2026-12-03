import mongoose from 'mongoose';

const storeConfigSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      unique: true,
      default: 'default'
    },
    autoPurchaseRequestEnabled: {
      type: Boolean,
      default: false
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  {
    timestamps: true
  }
);

export default mongoose.models.StoreConfig ||
  mongoose.model('StoreConfig', storeConfigSchema);
